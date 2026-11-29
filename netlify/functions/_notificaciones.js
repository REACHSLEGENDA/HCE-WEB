// Envío de las notificaciones automáticas (ver supabase/notificaciones.sql).
//
// Cada función del servidor que provoca un evento llama a `notificar`. Nunca
// lanza error: si Brevo falla, el evento (inscribir, aprobar, calificar) sigue
// adelante y el fallo queda en el historial.

import { enviarCorreo, isConfigured as brevoListo } from './_brevo.js';
import { CORREO_ACADEMIA } from './_admins.js';

export const EVENTOS = {
  registro_nuevo: 'Registro nuevo en el portal',
  cuenta_activada: 'Cuenta activada (acceso y grupo asignados)',
  inscrito_curso: 'Inscrito a un curso',
  sesion_registro: 'Se registró a una sesión en vivo',
  sesion_recordatorio: '1 hora antes de una sesión en vivo',
  examen_aprobado: 'Aprobó un examen',
  tarea_revisada: 'Su tarea fue revisada',
  curso_completado: 'Terminó un curso (certificado emitido)',
  mensaje_nuevo: 'Recibió un mensaje en el portal',
  curso_abierto: 'Su curso por generación se abrió (inició su grupo)',
  sesion_recordatorio_dia: '1 día antes de una sesión en vivo',
  comentario_respondido: 'Respondieron su pregunta en el aula',
  avance_semanal: 'Resumen semanal de su avance (lunes)',
  curso_casi: 'Va en 80% o más y lleva días sin entrar',
  encuesta_curso: 'Encuesta un día después de terminar un curso',
};

const PORTAL = 'https://healthcareexp.com';

const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Reemplaza {variable} por su valor. Las que no existen se dejan vacías. */
export function llenarPlantilla(texto, variables) {
  return String(texto || '')
    .replace(/\{(\w+)\}/g, (_, clave) => (variables[clave] ?? ''))
    // Sin nombre: "¡Hola, !" o "Hola :" quedan en "¡Hola!" y "Hola:".
    .replace(/(Hola),?\s+([!:])/g, '$1$2');
}

/**
 * Envuelve el contenido en el diseño de los correos de HCE (el mismo de los
 * flujos de Brevo): encabezado oscuro con el logo, cuerpo blanco, botón
 * redondo y pie con el contacto.
 */
// `despues`: HTML opcional que va debajo del botón principal (p. ej. un segundo botón).
export function plantillaHce(contenido, { boton, enlace, despues = '' } = {}) {
  const botonHtml = boton && enlace ? `
      <table style="margin:8px auto 4px;" cellspacing="0" cellpadding="0" align="center"><tr>
        <td style="background:#0f172a;border-radius:100px;text-align:center;">
          <a href="${escapar(enlace)}" style="display:inline-block;padding:14px 44px;font-size:15px;font-weight:700;color:#ffffff;border-radius:100px;text-decoration:none;">${escapar(boton)}</a>
        </td>
      </tr></table>` : '';
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  * { font-family: 'Inter', Arial, sans-serif; }
  @media only screen and (max-width: 600px) {
    .email-wrapper { padding: 12px 8px !important; }
    .email-card { border-radius: 12px !important; }
    .header-cell { padding: 28px 20px 24px !important; }
    .body-cell { padding: 24px 16px 24px !important; }
    .footer-cell { padding: 22px 16px !important; }
  }
</style></head>
<body style="margin:0;padding:0;">
<table style="background:#f1f5f9;padding:32px 16px;" width="100%" cellspacing="0" cellpadding="0" class="email-wrapper"><tr><td align="center">
  <table style="max-width:600px;border-radius:16px;overflow:hidden;margin:0 auto;box-shadow:0 4px 6px -1px rgba(0,0,0,0.05);" width="100%" cellspacing="0" cellpadding="0" class="email-card">
    <tr><td style="background:#0f172a;padding:40px 40px 36px;text-align:center;" class="header-cell">
      <img src="${PORTAL}/assets/componentes/firma-hce.png" alt="Healthcare Training Experience" style="height:65px;width:auto;display:inline-block;border:0;">
    </td></tr>
    <tr><td style="background:#ffffff;padding:40px 40px 36px;text-align:left;color:#334155;font-size:15px;" class="body-cell">
      ${contenido}${botonHtml}${despues}
    </td></tr>
    <tr><td style="background:#0f172a;padding:28px 40px;text-align:center;" class="footer-cell">
      <p style="margin:0 0 6px;"><span style="color:rgba(255,255,255,0.5);font-size:13px;">Healthcare Training Experience · </span><a href="mailto:academia@healthcareexp.com" style="color:rgba(255,255,255,0.5);font-size:13px;text-decoration:none;">academia@healthcareexp.com</a></p>
      <p style="margin:0;"><a href="${PORTAL}" style="color:rgba(255,255,255,0.3);font-size:12px;text-decoration:none;">www.healthcareexp.com</a></p>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

// Los enlaces largos (calendario, encuesta) se muestran con un texto corto.
function textoEnlace(url) {
  if (url.includes('calendar.google.com')) return '📅 Agregar a mi calendario';
  if (url.includes('/retroalimentacion')) return 'Contestar la encuesta';
  return url.length > 70 ? 'Abrir enlace' : url;
}

/**
 * El texto del admin (con saltos de línea) en el diseño de HCE. Si lleva
 * botón, se quita el renglón que solo repetía su enlace.
 */
export function aHtml(texto, { boton, enlace } = {}) {
  const lineas = String(texto || '').split('\n');
  const limpio = (boton && enlace ? lineas.filter((l) => l.trim() !== enlace) : lineas).join('\n');
  const parrafos = escapar(limpio)
    .split(/\n{2,}/)
    .filter((p) => p.trim())
    .map((p, i) => `<p style="margin:0 0 16px;line-height:1.7;color:${i === 0 ? '#1e293b;font-size:16px' : '#475569;font-size:15px'};">${p.replace(/\n/g, '<br>')
      .replace(/(https?:\/\/[^\s<]+)/g, (url) => `<a href="${url}" style="color:#0ea5e9;text-decoration:underline;font-weight:600;">${textoEnlace(url)}</a>`)}</p>`)
    .join('');
  return plantillaHce(parrafos, { boton, enlace });
}

/** El botón de cada correo: al aula, al portal o al panel de admin. */
export function botonPara(destinatario, enlace, evento = '') {
  if (destinatario === 'admins') return { boton: 'Abrir el panel', enlace: `${PORTAL}/admin` };
  // Al inscribirse o abrirse el curso, apenas empieza.
  const alCurso = ['inscrito_curso', 'curso_abierto', 'cuenta_activada'].includes(evento) ? 'Comenzar mi curso' : 'Ir a mi curso';
  return { boton: /\/classroom\//.test(enlace) ? alCurso : 'Entrar al portal', enlace };
}

async function destinatarios(db, notificacion, userId) {
  if (notificacion.destinatario === 'admins') {
    const { data } = await db.from('profiles').select('id, email, nombre_completo').eq('rol', 'admin');
    const admins = (data || []).filter((p) => p.email);
    // La academia siempre recibe los avisos del equipo.
    if (!admins.some((p) => p.email.toLowerCase() === CORREO_ACADEMIA)) {
      admins.push({ id: 'academia', email: CORREO_ACADEMIA, nombre_completo: 'Academia HCE' });
    }
    return admins;
  }
  if (!userId) return [];
  const { data } = await db.from('profiles').select('id, email, nombre_completo').eq('id', userId).maybeSingle();
  return data?.email ? [data] : [];
}

// ---------------------------------------------------------------------------
// Avisos dentro del portal (campanita del alumno, ver supabase/portal-alumno.sql)
//
// Cada evento del alumno deja también un aviso en `notificaciones_portal`,
// aunque el correo de ese evento esté apagado o Brevo no esté configurado. Se
// guarda una sola vez por alumno y hecho (índice único user_id + clave).
// ---------------------------------------------------------------------------

const corta = (texto, max) => {
  const t = String(texto ?? '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

// El id de la lección viaja en la clave de algunos eventos
// ("examen:12", "sesion-registro:12", "sesion-recordatorio:12:<fecha>").
const leccionDeClave = (clave) => {
  const m = /^(?:examen|sesion-registro|sesion-recordatorio|sesion-dia):(\d+)/.exec(String(clave || ''));
  return m ? m[1] : null;
};

const aula = (courseId, leccionId) => (courseId
  ? `/classroom/${Number(courseId)}${leccionId ? `?leccion=${leccionId}` : ''}`
  : '/dashboard?tab=courses');

/** Título, cuerpo y enlace (dentro del portal) del aviso de cada evento. */
export function avisoPortal(evento, { courseId = null, clave = '', variables = {}, curso = '' } = {}) {
  const v = variables;
  const enCurso = curso ? ` en ${curso}` : '';
  switch (evento) {
    case 'cuenta_activada':
      return { titulo: 'Tu cuenta ya está activa', cuerpo: v.acceso || 'Ya puedes entrar a tus cursos.', enlace: '/dashboard?tab=courses' };
    case 'inscrito_curso':
      return { titulo: curso ? `Inscrito en ${curso}` : 'Te inscribimos a un curso', cuerpo: v.acceso || 'El curso ya aparece en Mis cursos.', enlace: aula(courseId) };
    case 'curso_abierto':
      return { titulo: curso ? `${curso} ya está abierto` : 'Tu curso ya está abierto', cuerpo: 'Tu grupo inició: ya puedes entrar al aula y empezar.', enlace: aula(courseId) };
    case 'examen_aprobado':
      return { titulo: `Aprobaste ${v.examen || 'tu examen'}`, cuerpo: `Calificación: ${v.calificacion || '—'}${enCurso}.`, enlace: aula(courseId, leccionDeClave(clave)) };
    case 'tarea_revisada':
      return {
        titulo: `Tu tarea ${v.tarea ? `«${v.tarea}» ` : ''}fue revisada`,
        cuerpo: `Quedó ${v.estado || 'revisada'}${enCurso}.${v.comentario ? ` Comentario: ${v.comentario}` : ''}`,
        enlace: aula(courseId),
      };
    case 'curso_completado':
      return { titulo: curso ? `Terminaste ${curso}` : '¡Terminaste tu curso!', cuerpo: `Tu certificado${v.folio ? ` (folio ${v.folio})` : ''} ya está listo para descargar.`, enlace: `/dashboard?tab=certificates${courseId ? `&curso=${Number(courseId)}` : ''}` };
    case 'mensaje_nuevo':
      return { titulo: `Mensaje de ${v.remitente || 'HCE'}`, cuerpo: v.asunto || 'Tienes un mensaje nuevo en tu bandeja.', enlace: '/dashboard?tab=mensajes' };
    case 'sesion_registro':
      return { titulo: `Registrado a ${v.sesion || 'la sesión en vivo'}`, cuerpo: v.fecha ? `Es el ${v.fecha}. El botón "Unirse" se activa 15 minutos antes.` : 'El botón "Unirse" se activa 15 minutos antes.', enlace: aula(courseId, leccionDeClave(clave)) };
    case 'sesion_recordatorio':
      return { titulo: `En 1 hora: ${v.sesion || 'tu sesión en vivo'}`, cuerpo: v.fecha ? `Empieza el ${v.fecha}. Entra desde tu aula.` : 'Entra desde tu aula con el botón "Unirse".', enlace: aula(courseId, leccionDeClave(clave)) };
    case 'sesion_recordatorio_dia':
      return { titulo: `Mañana: ${v.sesion || 'tu sesión en vivo'}`, cuerpo: v.fecha ? `Es el ${v.fecha}. Agrégala a tu calendario.` : 'Agrégala a tu calendario.', enlace: aula(courseId, leccionDeClave(clave)) };
    case 'comentario_respondido':
      return { titulo: `${v.autor || 'Alguien'} respondió tu pregunta`, cuerpo: v.respuesta ? `«${String(v.respuesta).slice(0, 140)}»` : `Tienes una respuesta${enCurso}.`, enlace: aula(courseId) };
    case 'curso_casi':
      return { titulo: curso ? `Te falta poco para terminar ${curso}` : 'Te falta poco para terminar tu curso', cuerpo: `Llevas ${v.porcentaje || 'más del 80%'}. ¡Tu certificado está cerca!`, enlace: aula(courseId) };
    case 'encuesta_curso':
      return { titulo: curso ? `¿Cómo te fue en ${curso}?` : '¿Cómo te fue en tu curso?', cuerpo: 'Contesta la encuesta: toma 3 minutos.', enlace: v.encuesta ? v.encuesta.replace(PORTAL, '') : '/retroalimentacion' };
    // avance_semanal solo va por correo: el inicio del portal ya muestra el avance.
    default:
      return null;
  }
}

/**
 * Guarda el aviso del portal para el alumno del evento. Nunca lanza error; si
 * la tabla aún no existe (migración pendiente), no hace nada.
 */
export async function avisarEnPortal(db, evento, { userId = null, courseId = null, clave, variables = {}, curso = '' } = {}) {
  if (!userId) return { guardado: false };
  const aviso = avisoPortal(evento, { courseId, clave, variables, curso });
  if (!aviso) return { guardado: false };
  try {
    const { error } = await db.from('notificaciones_portal').upsert([{
      user_id: userId,
      tipo: evento,
      titulo: corta(aviso.titulo, 140),
      cuerpo: corta(aviso.cuerpo, 400),
      enlace: aviso.enlace,
      clave: `${evento}:${clave || evento}`,
    }], { onConflict: 'user_id,clave', ignoreDuplicates: true });
    if (error) {
      if (!['42P01', 'PGRST205', '42703', 'PGRST204'].includes(error.code)) console.error(`Aviso del portal ${evento}:`, error.message);
      return { guardado: false };
    }
    return { guardado: true };
  } catch (err) {
    console.error(`Aviso del portal ${evento}:`, err.message);
    return { guardado: false };
  }
}

/**
 * Manda las notificaciones activas de un evento.
 *   userId     el alumno que provocó el evento
 *   courseId   el curso, si aplica (filtra las notificaciones por curso)
 *   clave      identifica el hecho, para no avisarlo dos veces
 *   variables  valores para la plantilla (curso, grupo, fecha, calificacion…)
 */
export async function notificar(db, evento, { userId = null, courseId = null, clave, variables = {} } = {}) {
  try {
    // Primero el aviso del portal: no depende de Brevo ni de que el correo
    // del evento esté activo. El registro nuevo solo avisa a los admins.
    if (userId && evento !== 'registro_nuevo') {
      let cursoAviso = variables.curso || '';
      if (!cursoAviso && courseId) {
        const { data } = await db.from('courses').select('title').eq('id', Number(courseId)).maybeSingle();
        cursoAviso = data?.title || '';
        if (cursoAviso) variables = { ...variables, curso: cursoAviso };
      }
      await avisarEnPortal(db, evento, { userId, courseId, clave, variables, curso: cursoAviso });
    }

    if (!brevoListo()) return { enviadas: 0, motivo: 'sin-configurar' };

    let consulta = db.from('notificaciones').select('*').eq('evento', evento).eq('activo', true);
    consulta = courseId ? consulta.or(`course_id.is.null,course_id.eq.${Number(courseId)}`) : consulta.is('course_id', null);
    const { data: todas, error } = await consulta;
    if (error || !todas?.length) return { enviadas: 0 };
    // Si el curso tiene su propio aviso, ese reemplaza al general (para el
    // mismo destinatario): así no le llegan dos correos del mismo hecho.
    const conPropio = new Set(todas.filter((n) => n.course_id).map((n) => n.destinatario));
    const lista = todas.filter((n) => n.course_id || !conPropio.has(n.destinatario));

    let curso = variables.curso;
    if (!curso && courseId) {
      const { data } = await db.from('courses').select('title').eq('id', Number(courseId)).maybeSingle();
      curso = data?.title || '';
    }

    let enviadas = 0;
    for (const n of lista) {
      for (const persona of await destinatarios(db, n, userId)) {
        // Primero se aparta el envío: si ya existía, otra ejecución lo mandó.
        // La clave lleva al alumno del hecho: sin él, a un admin solo le
        // llegaba el primer aviso de cada tipo (p. ej. "registro" de la
        // primera cuenta nueva) y los demás se daban por enviados.
        const claveEnvio = `${clave || evento}:${userId ?? '-'}:${persona.id}`;
        // Avisos enviados antes de este cambio quedaron con la clave vieja.
        const { data: previo } = await db
          .from('notificaciones_enviadas')
          .select('id')
          .eq('notificacion_id', n.id)
          .eq('clave', `${clave || evento}:${persona.id}`)
          .maybeSingle();
        if (previo) continue;
        const { data: apartado, error: errApartado } = await db
          .from('notificaciones_enviadas')
          .insert([{ notificacion_id: n.id, clave: claveEnvio, user_id: persona.id === 'academia' ? null : persona.id, email: persona.email }])
          .select('id')
          .maybeSingle();
        if (errApartado || !apartado) continue;

        const alumno = userId && persona.id !== userId
          ? (await db.from('profiles').select('nombre_completo, email').eq('id', userId).maybeSingle()).data
          : persona;
        const valores = {
          nombre: String(persona.nombre_completo || '').split(/\s+/)[0] || '',
          nombre_completo: persona.nombre_completo || '',
          alumno: alumno?.nombre_completo || alumno?.email || '',
          correo_alumno: alumno?.email || '',
          curso: curso || '',
          enlace: courseId ? `${PORTAL}/classroom/${courseId}` : `${PORTAL}/dashboard`,
          portal: `${PORTAL}/dashboard`,
          ...variables,
        };

        // Las sesiones llevan "Agregar a mi calendario" aunque la plantilla
        // guardada (anterior a esta opción) no tenga {calendario}.
        const cuerpo = valores.calendario && !String(n.cuerpo).includes('{calendario}')
          ? `${n.cuerpo}\n\nAgrégala a tu calendario:\n{calendario}`
          : n.cuerpo;

        try {
          await enviarCorreo({
            para: [persona.email],
            asunto: llenarPlantilla(n.asunto, valores),
            html: aHtml(llenarPlantilla(cuerpo, valores), botonPara(n.destinatario, valores.enlace, evento)),
          });
          enviadas += 1;
        } catch (err) {
          await db.from('notificaciones_enviadas').update({ error: err.message.slice(0, 500) }).eq('id', apartado.id);
        }
      }
    }
    return { enviadas };
  } catch (err) {
    console.error(`Notificación ${evento}:`, err.message);
    return { enviadas: 0, error: err.message };
  }
}
