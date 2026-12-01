// Aprobación y bloqueo de cuentas del portal (solo administradores).
//
// Quien se registra entra al portal, pero sus cursos quedan cerrados hasta que
// se le da acceso (ver supabase/cuentas-aprobacion.sql). Aquí el administrador
// lo activa y, en el mismo paso, lo mete a un grupo y lo inscribe a cursos. Si
// está configurada BREVO_LISTA_ACCESO, entra a esa lista, que puede disparar
// en Brevo un correo de "ya tienes acceso".
//
// Acciones:
//   aprobar   { userId, grupoId?, courseIds? }
//   rechazar  { userId }   la solicitud queda cerrada; no puede entrar
//   bloquear  { userId }   suspende una cuenta activa
//   activar   { userId }   quita la suspensión
//   correos-sin-confirmar {}  ids de cuentas que no han confirmado su correo y
//             la fecha del último inicio de sesión de cada cuenta
//   division-sincronizar { divisionId }  inscribe a todos sus alumnos en sus
//             cursos (si la división tiene inscripción automática)
//   division  { userIds, divisionId }  mete (o saca, con divisionId null) a
//             alumnos de una división. Va por aquí porque desde el navegador
//             Supabase no deja editar el perfil de otra persona (no daba error:
//             simplemente no se guardaba).

import { admin, adminDesdeToken, registrarAccionAdmin, json, isConfigured as supabaseListo } from './_supabase.js';
import { inscribir } from './_inscripciones.js';
import { inscribirEnDivision } from './_divisiones.js';
import { notificar } from './_notificaciones.js';
import { isConfigured as brevoListo, upsertContact, addToList } from './_brevo.js';

const FALTA_MIGRACION = 'Falta correr en Supabase la migración cuentas-aprobacion.sql.';

async function actualizarPerfil(db, userId, cambios) {
  const { data, error } = await db
    .from('profiles')
    .update(cambios)
    .eq('id', userId)
    .select('id, email, nombre_completo, rol')
    .maybeSingle();
  if (error) throw new Error(error.code === '42703' ? FALTA_MIGRACION : error.message);
  if (!data) throw new Error('Esa cuenta ya no existe.');
  return data;
}

async function avisoBrevo(perfil) {
  const lista = Number(process.env.BREVO_LISTA_ACCESO);
  if (!lista || !brevoListo() || !perfil.email) return;
  const [nombre, ...resto] = String(perfil.nombre_completo || '').trim().split(/\s+/);
  try {
    await upsertContact(perfil.email, {
      ...(nombre ? { FIRSTNAME: nombre } : {}),
      ...(resto.length ? { LASTNAME: resto.join(' ') } : {}),
    });
    await addToList(perfil.email, lista);
  } catch (err) {
    // La cuenta ya quedó activa; que falle el correo no deshace la aprobación.
    console.error('Brevo al aprobar cuenta:', err.message);
  }
}

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }
  if (!supabaseListo()) {
    return json(500, { error: 'Las cuentas no están configuradas en el servidor.' });
  }

  try {
    const administrador = await adminDesdeToken(event.headers);
    if (!administrador) return json(403, { error: 'Solo un administrador puede hacer esto.' });

    const { accion, userId, grupoId = null, courseIds = [], userIds = [], divisionId = null } = JSON.parse(event.body || '{}');

    if (accion === 'division') {
      const ids = [...new Set((Array.isArray(userIds) ? userIds : []).map(String))].filter(Boolean).slice(0, 2000);
      if (!ids.length) return json(400, { error: 'No elegiste alumnos.' });
      const db = admin();
      if (divisionId !== null) {
        const { data: division, error: errDivision } = await db.from('divisiones').select('id').eq('id', Number(divisionId)).maybeSingle();
        if (errDivision) throw new Error(errDivision.message);
        if (!division) return json(404, { error: 'Esa división ya no existe.' });
      }
      const { data, error } = await db.from('profiles')
        .update({ division_id: divisionId === null ? null : Number(divisionId) })
        .in('id', ids)
        .select('id');
      if (error) throw new Error(error.message);
      await registrarAccionAdmin({ adminId: administrador.id, accion: divisionId === null ? 'division_quitar' : 'division_asignar', detalle: { divisionId, alumnos: (data || []).length } });
      // Al entrar a la división, quedan inscritos a sus cursos (si así está configurada).
      const { inscritos } = divisionId === null ? { inscritos: 0 } : await inscribirEnDivision(db, divisionId, { userIds: (data || []).map((x) => x.id) });
      return json(200, { ok: true, actualizados: (data || []).length, inscritos });
    }

    if (accion === 'division-sincronizar') {
      if (!divisionId) return json(400, { error: 'Falta la división.' });
      const { inscritos } = await inscribirEnDivision(admin(), divisionId);
      return json(200, { ok: true, inscritos });
    }

    if (accion === 'cuentas-por-id') {
      // Nombre y correo de cuentas que el panel no encontró en su lista de
      // perfiles (Métricas mostraba "Alumno sin perfil"). Con service role:
      // primero profiles; si no hay fila, auth.users; si tampoco, ya no existe.
      const ids = [...new Set((Array.isArray(userIds) ? userIds : []).map(String))].filter(Boolean).slice(0, 300);
      const db = admin();
      const cuentas = {};
      for (let i = 0; i < ids.length; i += 100) {
        const { data, error } = await db.from('profiles').select('id, nombre_completo, email').in('id', ids.slice(i, i + 100));
        if (error) throw new Error(error.message);
        (data || []).forEach((p) => { cuentas[p.id] = { nombre: p.nombre_completo || p.email || '', email: p.email || '' }; });
      }
      for (const id of ids.filter((x) => !cuentas[x])) {
        const { data } = await db.auth.admin.getUserById(id).catch(() => ({ data: null }));
        const u = data?.user;
        cuentas[id] = u
          ? { nombre: u.user_metadata?.nombre_completo || u.email || '', email: u.email || '' }
          : { nombre: 'Cuenta eliminada', email: '', eliminada: true };
      }
      return json(200, { ok: true, cuentas });
    }

    if (accion === 'correos-sin-confirmar') {
      // Cuentas que aún no abren el enlace de confirmación (auth.users.email_confirmed_at).
      // Solo se ve con service role; el panel lo usa para avisar en Alumnos.
      const db = admin();
      const sinConfirmar = [];
      const ultimoAcceso = {};
      for (let pagina = 1; pagina <= 50; pagina += 1) {
        const { data, error } = await db.auth.admin.listUsers({ page: pagina, perPage: 1000 });
        if (error) throw new Error(error.message);
        const usuarios = data?.users || [];
        usuarios.forEach((u) => {
          if (!u.email_confirmed_at) sinConfirmar.push(u.id);
          if (u.last_sign_in_at) ultimoAcceso[u.id] = u.last_sign_in_at;
        });
        if (usuarios.length < 1000) break;
      }
      return json(200, { ok: true, sinConfirmar, ultimoAcceso });
    }

    if (!userId) return json(400, { error: 'Falta la cuenta.' });
    if (userId === administrador.id && accion !== 'aprobar') {
      return json(400, { error: 'No puedes suspender tu propia cuenta.' });
    }

    const db = admin();

    if (accion === 'aprobar') {
      const perfil = await actualizarPerfil(db, userId, {
        aprobado: true,
        activo: true,
        aprobado_en: new Date().toISOString(),
      });

      // Los cursos del grupo quedan con origen "grupo"; los elegidos a mano, "admin".
      const deGrupo = new Set();
      let abreEn = null;
      if (grupoId) {
        const { error: errGrupo } = await db
          .from('grupo_miembros')
          .upsert([{ grupo_id: Number(grupoId), user_id: userId }], { onConflict: 'grupo_id,user_id', ignoreDuplicates: true });
        if (errGrupo) throw new Error(errGrupo.message);

        const { data: delGrupo, error: errCursos } = await db
          .from('grupo_cursos')
          .select('*') // abre_en llega con acceso-por-grupo.sql
          .eq('grupo_id', Number(grupoId));
        if (errCursos) throw new Error(errCursos.message);
        (delGrupo || []).forEach((c) => deGrupo.add(c.course_id));
        // Próxima fecha de inicio del grupo, para decírsela en el correo.
        const futuras = (delGrupo || []).map((c) => c.abre_en && new Date(c.abre_en)).filter((f) => f && f > new Date());
        if (futuras.length) abreEn = new Date(Math.min(...futuras));
      }

      const aMano = (courseIds || []).map(Number).filter((id) => id && !deGrupo.has(id));
      for (const courseId of deGrupo) await inscribir(db, { userId, courseId, origen: 'grupo', avisar: false });
      for (const courseId of new Set(aMano)) await inscribir(db, { userId, courseId, origen: 'admin', avisar: false });

      await avisoBrevo(perfil);

      let grupo = '';
      if (grupoId) {
        const { data: g } = await db.from('grupos').select('nombre').eq('id', Number(grupoId)).maybeSingle();
        grupo = g?.nombre || '';
      }
      const idsCursos = [...deGrupo, ...new Set(aMano)];
      const { data: nombresCursos } = idsCursos.length
        ? await db.from('courses').select('title').in('id', idsCursos)
        : { data: [] };
      const cursos = (nombresCursos || []).map((c) => c.title).join(', ');
      // La frase ya armada, para que el correo no quede con huecos si no hay
      // grupo o cursos.
      const acceso = grupo && cursos ? `Te asignamos al grupo ${grupo} con estos cursos: ${cursos}.`
        : cursos ? `Ya tienes acceso a: ${cursos}.`
          : grupo ? `Te asignamos al grupo ${grupo}.` : '';
      const inicio = abreEn
        ? ` Tu grupo inicia el ${abreEn.toLocaleDateString('es-MX', { timeZone: 'America/Mexico_City', day: 'numeric', month: 'long', year: 'numeric' })}: ese día se abren tus cursos y te avisaremos por correo.`
        : '';
      await registrarAccionAdmin({ adminId: administrador.id, accion: 'cuenta_activada', objetivoUserId: userId, detalle: { grupo } });
      await notificar(db, 'cuenta_activada', {
        userId,
        clave: 'cuenta-activada',
        variables: { grupo, cursos, acceso: `${acceso}${inicio}`.trim() },
      });
      return json(200, { ok: true, cursos: deGrupo.size + new Set(aMano).size });
    }

    if (accion === 'rechazar' || accion === 'bloquear') {
      await actualizarPerfil(db, userId, { activo: false });
      await registrarAccionAdmin({ adminId: administrador.id, accion: accion === 'rechazar' ? 'cuenta_rechazada' : 'cuenta_bloqueada', objetivoUserId: userId });
      return json(200, { ok: true });
    }

    if (accion === 'activar') {
      await actualizarPerfil(db, userId, { activo: true });
      await registrarAccionAdmin({ adminId: administrador.id, accion: 'cuenta_reactivada', objetivoUserId: userId });
      return json(200, { ok: true });
    }

    // ---- Acceso del alumno: ver si confirmó su correo, cambiarle la
    // contraseña o corregir su correo (cuando no logra entrar). Solo cuentas de
    // alumnos: la contraseña de otro administrador no se toca desde aquí.
    if (accion === 'acceso-info' || accion === 'acceso-cambiar') {
      const { data: perfilObjetivo } = await db.from('profiles').select('id, rol, email').eq('id', userId).maybeSingle();
      if (!perfilObjetivo) return json(404, { error: 'Ese alumno ya no existe.' });
      const { data: usuario, error: errUsuario } = await db.auth.admin.getUserById(userId);
      if (errUsuario || !usuario?.user) return json(404, { error: 'No se encontró la cuenta de acceso de este alumno.' });

      if (accion === 'acceso-info') {
        const u = usuario.user;
        return json(200, {
          ok: true,
          email: u.email,
          confirmado: !!u.email_confirmed_at,
          ultimoAcceso: u.last_sign_in_at || null,
          creado: u.created_at || null,
        });
      }

      if (perfilObjetivo.rol === 'admin') return json(403, { error: 'La contraseña de un administrador no se cambia desde aquí.' });
      const cuerpo = JSON.parse(event.body || '{}');
      const password = typeof cuerpo.password === 'string' ? cuerpo.password : '';
      const email = typeof cuerpo.email === 'string' ? cuerpo.email.trim().toLowerCase() : '';
      if (password && password.length < 6) return json(400, { error: 'La contraseña debe tener al menos 6 caracteres.' });
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: 'Ese correo no es válido.' });
      if (!password && !email) return json(400, { error: 'Escribe la contraseña nueva o el correo corregido.' });

      const cambios = { email_confirm: true };
      if (password) cambios.password = password;
      if (email && email !== String(usuario.user.email || '').toLowerCase()) cambios.email = email;
      const { error: errCambio } = await db.auth.admin.updateUserById(userId, cambios);
      if (errCambio) {
        const msg = /already|registered|exists/i.test(errCambio.message) ? 'Ese correo ya lo usa otra cuenta.' : errCambio.message;
        return json(400, { error: msg });
      }
      if (cambios.email) await actualizarPerfil(db, userId, { email: cambios.email });
      await registrarAccionAdmin({
        adminId: administrador.id,
        accion: cambios.email && password ? 'acceso_correo_y_contrasena' : cambios.email ? 'acceso_correo' : 'acceso_contrasena',
        objetivoUserId: userId,
      });
      return json(200, { ok: true, email: cambios.email || usuario.user.email });
    }

    return json(400, { error: 'Acción no reconocida.' });
  } catch (err) {
    console.error('Cuenta admin error:', err.message);
    return json(500, { error: err.message });
  }
};
