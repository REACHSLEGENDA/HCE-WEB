// Correo de bienvenida de un curso (solo administradores). Lo usa el panel
// Editar curso -> Alumnos -> Correo de bienvenida
// (src/components/admin/CorreoBienvenidaCurso.jsx). Acciones:
//   cargar         lo guardado y los textos por omisión
//   vista-previa   el HTML con los campos que se están editando
//   guardar        guarda los campos y si sale solo al inscribir
//   enviar-prueba  una prueba al correo de quien la pide
//   enviar         a los inscritos elegidos (o correos sueltos)
// El armado y el envío están en _correoBienvenida.js.

import { adminDesdeToken, json, admin, isConfigured as supabaseListo } from './_supabase.js';
import {
  leerConfig, tituloCurso, limpiarCampos, valoresEfectivos, camposPorDefecto, htmlVistaPrevia,
  enviarBienvenida, enviarPrueba, CAMPOS,
} from './_correoBienvenida.js';

const FALTA_TABLA = 'Falta correr supabase/correo-bienvenida.sql en Supabase para guardar y mandar este correo.';
// Más de esto en un envío a mano es un error de dedo.
const MAX_ENVIO = 3000;
// Programas que se cobran fuera del portal y pueden inscribir a un curso.
const PROGRAMAS = ['nursing'];

const sinBrevo = 'Falta la llave de Brevo en Netlify: el correo no salió.';

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method Not Allowed' };
  if (!supabaseListo()) return json(500, { error: 'El servidor no está configurado.' });

  const administrador = await adminDesdeToken(event.headers);
  if (!administrador) return json(403, { error: 'Solo un administrador puede hacer esto.' });

  try {
    const cuerpo = JSON.parse(event.body || '{}');
    const { accion } = cuerpo;
    const courseId = Number(cuerpo.courseId);
    if (!courseId) return json(400, { error: 'Falta el curso.' });
    const db = admin();
    const curso = await tituloCurso(db, courseId);
    if (!curso) return json(404, { error: 'Ese curso ya no existe.' });

    if (accion === 'vista-previa') {
      const campos = limpiarCampos(cuerpo.campos);
      return json(200, {
        html: htmlVistaPrevia(campos, { curso, nombre: cuerpo.nombre || '' }),
        asunto: valoresEfectivos(campos, curso).asunto,
        porDefecto: camposPorDefecto({ curso, titulo: campos.titulo, sede: campos.sede }),
      });
    }

    if (accion === 'cargar') {
      const { config, faltaTabla } = await leerConfig(db, courseId);
      const campos = limpiarCampos(config || {});
      return json(200, {
        faltaTabla,
        curso,
        campos,
        activo: Boolean(config?.activo),
        programa: config?.programa || '',
        actualizadoEn: config?.actualizado_en || null,
        porDefecto: camposPorDefecto({ curso, titulo: campos.titulo, sede: campos.sede }),
      });
    }

    if (accion === 'guardar') {
      const campos = limpiarCampos(cuerpo.campos);
      const programa = PROGRAMAS.includes(cuerpo.programa) ? cuerpo.programa : null;
      // Un programa inscribe a un solo curso: si estaba en otro, se le quita.
      if (programa) {
        const { error: errOtro } = await db.from('correos_bienvenida').update({ programa: null })
          .eq('programa', programa).neq('course_id', courseId);
        if (errOtro && ['42P01', 'PGRST205'].includes(errOtro.code)) return json(409, { error: FALTA_TABLA, faltaTabla: true });
      }
      const fila = {
        course_id: courseId,
        activo: Boolean(cuerpo.activo),
        ...Object.fromEntries(Object.keys(CAMPOS).map((c) => [c, campos[c] || null])),
        programa,
        actualizado_en: new Date().toISOString(),
        actualizado_por: administrador.id,
      };
      const { error } = await db.from('correos_bienvenida').upsert([fila], { onConflict: 'course_id' });
      if (error) {
        if (['42P01', 'PGRST205', '42703', 'PGRST204'].includes(error.code)) return json(409, { error: FALTA_TABLA, faltaTabla: true });
        throw new Error(error.message);
      }
      return json(200, { ok: true, actualizadoEn: fila.actualizado_en });
    }

    if (accion === 'enviar-prueba') {
      if (!administrador.email) return json(400, { error: 'Tu cuenta no tiene correo.' });
      const r = await enviarPrueba(db, {
        courseId, campos: limpiarCampos(cuerpo.campos), email: administrador.email, nombre: administrador.perfil?.nombre_completo || '',
      });
      if (r.motivo === 'sin-brevo') return json(400, { error: sinBrevo });
      return json(200, { ok: true, email: administrador.email });
    }

    if (accion === 'enviar') {
      const userIds = Array.isArray(cuerpo.userIds) ? cuerpo.userIds.filter((id) => typeof id === 'string') : [];
      const emails = Array.isArray(cuerpo.emails) ? cuerpo.emails.filter((e) => typeof e === 'string') : [];
      if (!userIds.length && !emails.length) return json(400, { error: 'Elige al menos a un alumno.' });
      if (userIds.length + emails.length > MAX_ENVIO) return json(400, { error: `Son demasiados para un solo envío (máximo ${MAX_ENVIO}).` });
      const r = await enviarBienvenida(db, { courseId, userIds, emails, forzar: Boolean(cuerpo.forzar), origen: 'manual' });
      if (r.motivo === 'falta-tabla') return json(409, { error: FALTA_TABLA, faltaTabla: true });
      if (r.motivo === 'sin-brevo') return json(400, { error: sinBrevo });
      if (r.error) return json(502, { error: `Brevo no aceptó el envío: ${r.error}` });
      return json(200, { ok: true, enviados: r.enviados, yaRecibido: r.yaRecibido, sinCorreo: r.sinCorreo });
    }

    return json(400, { error: 'Acción desconocida.' });
  } catch (err) {
    console.error('Correo de bienvenida:', err.message);
    return json(500, { error: err.message });
  }
};
