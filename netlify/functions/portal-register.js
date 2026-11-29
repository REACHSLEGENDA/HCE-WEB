import { LISTS, isConfigured, buildAttributes, upsertContact, addToList, enviarCorreo } from './_brevo.js';
import { admin, isConfigured as supabaseListo } from './_supabase.js';
import { notificar } from './_notificaciones.js';
import { CORREO_ACADEMIA, correosExtra } from './_admins.js';
import { inscribirEnDivision } from './_divisiones.js';
import { inscribir } from './_inscripciones.js';

// Alta en el Portal Académico. Se llama desde AuthContext.signUp, justo después
// de que Supabase crea la cuenta. Entrar a la lista dispara en Brevo el correo
// de bienvenida con la ficha de perfil del alumno.
//
// Además avisa a los administradores de la cuenta nueva. Desde el 29 oct 2026
// la cuenta queda activa al registrarse (supabase/cuentas-sin-aprobacion.sql):
// abre los cursos gratuitos de inmediato y los de pago al pagarlos.

const escapar = (texto) => String(texto || '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

// Solo se avisa de cuentas reales y recién creadas (15 minutos): esta función
// es pública y así nadie la usa para llenar de correos a los admins.
async function cuentaNueva(email) {
  if (!supabaseListo()) return null;
  const { data, error } = await admin()
    .from('profiles')
    .select('id, nombre_completo, email, telefono, institucion, pais, especialidad, cargo, created_at, aprobado')
    .eq('email', email.trim().toLowerCase())
    .maybeSingle();
  if (error || !data) return null;
  const minutos = (Date.now() - new Date(data.created_at).getTime()) / 60000;
  return minutos >= 0 && minutos <= 15 ? data : null;
}

async function avisarAdministradores(email) {
  const para = [...new Set([...correosExtra(), CORREO_ACADEMIA])];

  // El perfil lo crea Supabase al registrarse; se le da un momento.
  let cuenta = await cuentaNueva(email);
  if (!cuenta) {
    await new Promise((r) => setTimeout(r, 2000));
    cuenta = await cuentaNueva(email);
  }
  if (!cuenta) return;

  const fila = (etiqueta, valor) => (valor ? `<p style="margin:4px 0"><strong>${etiqueta}:</strong> ${escapar(valor)}</p>` : '');
  await enviarCorreo({
    para,
    asunto: `Nueva cuenta en el portal: ${cuenta.nombre_completo || cuenta.email}`,
    html: `
      <p>Una persona nueva se registró en el portal. Su cuenta ya está activa y puede tomar los cursos gratuitos. Si compra un curso de pago, te llegará el aviso del pago; si ese curso es por generación, asígnale su grupo.</p>
      ${fila('Nombre', cuenta.nombre_completo)}
      ${fila('Correo', cuenta.email)}
      ${fila('Institución', cuenta.institucion)}
      ${fila('País', cuenta.pais)}
      <p style="margin-top:18px"><a href="https://healthcareexp.com/admin">Ver en el panel</a> (Alumnos). No hace falta activarla.</p>
    `,
  });
}

// Cursos a los que el equipo pre-inscribió este correo antes de que tuviera
// cuenta (supabase/admin-preinscripciones.sql). Sin la tabla no hace nada.
async function aplicarPreinscripciones(perfil) {
  const db = admin();
  const email = String(perfil.email || '').trim().toLowerCase();
  if (!email) return;
  const { data, error } = await db.from('preinscripciones').select('id, course_id').eq('email', email).is('usado_en', null);
  if (error) {
    if (!['42P01', 'PGRST205'].includes(error.code)) throw new Error(error.message);
    return;
  }
  for (const pre of data || []) {
    await inscribir(db, { userId: perfil.id, courseId: pre.course_id, origen: 'admin', avisar: true });
    await db.from('preinscripciones').update({ usado_en: new Date().toISOString(), user_id: perfil.id }).eq('id', pre.id);
  }
}

// Registro por el enlace (o la dirección) de una división: queda dentro de
// ella, aprobado si la división así lo tiene, e inscrito a sus cursos. Solo
// vale si la propia cuenta se registró con esa división (user_metadata), para
// que nadie pueda meter a otra persona en una división desde fuera.
async function unirADivision(perfil, slug) {
  const db = admin();
  const limpio = String(slug || '').trim().toLowerCase();
  if (!/^[a-z0-9-]{1,40}$/.test(limpio)) return;
  const { data: usuario } = await db.auth.admin.getUserById(perfil.id);
  if (String(usuario?.user?.user_metadata?.division || '').toLowerCase() !== limpio) return;
  const { data: division, error } = await db.from('divisiones')
    .select('id, registro_abierto, aprobacion_auto').eq('slug', limpio).maybeSingle();
  if (error || !division?.registro_abierto) return;
  const cambios = { division_id: division.id };
  if (division.aprobacion_auto) Object.assign(cambios, { aprobado: true, aprobado_en: new Date().toISOString() });
  const { error: errPerfil } = await db.from('profiles').update(cambios).eq('id', perfil.id);
  if (errPerfil) throw new Error(errPerfil.message);
  await inscribirEnDivision(db, division.id, { userIds: [perfil.id] });
}

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const payload = JSON.parse(event.body);
    const email = String(payload.email || '').trim().toLowerCase();

    if (!email) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Email requerido' }) };
    }

    if (!isConfigured()) {
      return { statusCode: 500, body: JSON.stringify({ error: 'Missing env vars' }) };
    }

    // Esta ruta es pública (el registro puede exigir confirmar el correo).
    // Solo una cuenta real recién creada puede disparar la bienvenida. Los
    // atributos salen de su perfil; el cuerpo no puede pisar otro contacto.
    let perfil = await cuentaNueva(email);
    if (!perfil) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      perfil = await cuentaNueva(email);
    }
    if (!perfil) return { statusCode: 200, body: JSON.stringify({ ok: true }) };

    if (payload.division) {
      try {
        await unirADivision(perfil, payload.division);
      } catch (err) {
        console.error('Registro por división:', err.message);
      }
    }
    // Pre-inscripciones: si el equipo ya había pegado este correo en algún
    // curso, queda inscrito y le llega el aviso de curso asignado.
    try {
      await aplicarPreinscripciones(perfil);
    } catch (err) {
      console.error('Pre-inscripciones al registrarse:', err.message);
    }
    const partes = String(perfil.nombre_completo || '').trim().split(/\s+/);
    await upsertContact(email, buildAttributes({
      ...perfil,
      nombres: partes[0],
      apellidos: partes.slice(1).join(' '),
      // Estado y grado no están en el perfil: son del propio registro recién creado.
      estado: typeof payload.estado === 'string' ? payload.estado.slice(0, 80) : undefined,
      grado: typeof payload.grado === 'string' ? payload.grado.slice(0, 80) : undefined,
    }));
    await addToList(email, LISTS.PORTAL);

    try {
      await avisarAdministradores(String(email).trim());
      // Notificación configurable "registro nuevo" (bienvenida o aviso a admins).
      await notificar(admin(), 'registro_nuevo', { userId: perfil.id, clave: `registro:${perfil.id}` });
    } catch (err) {
      // El alta en Brevo ya se hizo; el aviso a los admins es secundario.
      console.error('Aviso de registro a administradores:', err.message);
    }

    return { statusCode: 200, body: JSON.stringify({ ok: true }) };

  } catch (err) {
    console.error('Portal register error:', err.message);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
