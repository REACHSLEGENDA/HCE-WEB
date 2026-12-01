// Entrega de mensajes del portal (ver supabase/mensajes.sql). La usan el envío
// inmediato (mensajes-enviar.js) y los mensajes programados
// (notificaciones-programadas.js, supabase/comunicacion-recordatorios.sql).

import { notificar, avisarEnPortal, plantillaHce } from './_notificaciones.js';
import { enviarCorreoLote, isConfigured as brevoListo } from './_brevo.js';
import { formatoAHtmlCorreo } from './_formatoCorreo.js';

// Los mensajes del equipo salen a nombre de la academia, no de quien los escribe.
export const NOMBRE_ACADEMIA = 'Academia HCE';
const CORREO_ACADEMIA = 'academia@healthcareexp.com';
const PORTAL = 'https://healthcareexp.com';
// Más de esto en un solo envío es un error de dedo, no un mensaje.
export const MAX_DESTINATARIOS = 5000;
// Avisos uno por uno (campana del portal o notificación): solo en envíos chicos.
const AVISO_MAXIMO = 25;

const escaparHtml = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function idsPaginados(consulta, columna) {
  const ids = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await consulta().range(desde, desde + 999);
    if (error) throw new Error(error.message);
    ids.push(...(data || []).map((fila) => fila[columna]));
    if (ids.length > MAX_DESTINATARIOS || !data || data.length < 1000) break;
  }
  return ids;
}

export async function idsDe(db, tipo, id) {
  if (tipo === 'usuario') return [id];
  if (tipo === 'admins') {
    return idsPaginados(() => db.from('profiles').select('id').eq('rol', 'admin').neq('activo', false).order('id'), 'id');
  }
  if (tipo === 'todos') {
    return idsPaginados(() => db.from('profiles').select('id').neq('rol', 'admin')
      .eq('activo', true).eq('aprobado', true).order('id'), 'id');
  }
  if (tipo === 'grupo') {
    return idsPaginados(() => db.from('grupo_miembros').select('user_id').eq('grupo_id', Number(id)).order('user_id'), 'user_id');
  }
  if (tipo === 'curso') {
    return idsPaginados(() => db.from('inscripciones').select('user_id').eq('course_id', Number(id)).order('id'), 'user_id');
  }
  return [];
}

export async function nombreDestino(db, tipo, id) {
  if (tipo === 'todos') return 'Todos los alumnos';
  if (tipo === 'admins') return 'Administradores';
  if (tipo === 'grupo') return `Grupo: ${(await db.from('grupos').select('nombre').eq('id', Number(id)).maybeSingle()).data?.nombre || id}`;
  if (tipo === 'curso') return `Curso: ${(await db.from('courses').select('title').eq('id', Number(id)).maybeSingle()).data?.title || id}`;
  const { data } = await db.from('profiles').select('nombre_completo, email').eq('id', id).maybeSingle();
  return data?.nombre_completo || data?.email || 'Usuario';
}

// Fecha y hora del envío en la hora del centro de México.
const fechaEnvio = (fecha = new Date()) => `${fecha.toLocaleString('es-MX', {
  timeZone: 'America/Mexico_City', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit',
})} (hora del centro de México)`;

// "Curso: X" -> fila "Curso" con X; un mensaje personal no lleva fila.
function filaDestino(destinoTipo, destinoNombre) {
  const sinPrefijo = String(destinoNombre || '').replace(/^(Curso|Grupo):\s*/, '');
  if (destinoTipo === 'curso') return ['Curso', sinPrefijo];
  if (destinoTipo === 'grupo') return ['Grupo', sinPrefijo];
  if (destinoTipo === 'todos') return ['Para', 'Todos los alumnos del portal'];
  if (destinoTipo === 'admins') return ['Para', 'Administradores'];
  return ['Para', 'Mensaje personal para ti'];
}

/**
 * HTML de la copia por correo (1 dic: con saludo, de quién, de qué curso o
 * grupo, fecha y cómo responder). {{ params.SALUDO }} lo llena Brevo para
 * cada destinatario.
 */
export function htmlCopiaMensaje({ asunto, texto, adjuntoNombre = null, destinoTipo, destinoNombre, enviadoEn = new Date() }) {
  const filas = [
    ['De', `${NOMBRE_ACADEMIA} (${CORREO_ACADEMIA})`],
    filaDestino(destinoTipo, destinoNombre),
    ['Enviado', fechaEnvio(enviadoEn)],
    ...(adjuntoNombre ? [['Adjunto', `${adjuntoNombre} (ábrelo en tu portal)`]] : []),
  ];
  const tabla = '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">'
    + filas.map(([etiqueta, valor], i) => `<tr><td style="padding:${i ? 6 : 12}px 16px ${i === filas.length - 1 ? 12 : 6}px;font-size:13px;color:#64748b;width:72px;vertical-align:top;">${escaparHtml(etiqueta)}</td>`
      + `<td style="padding:${i ? 6 : 12}px 16px ${i === filas.length - 1 ? 12 : 6}px 0;font-size:14px;color:#0f172a;font-weight:600;">${escaparHtml(valor)}</td></tr>`).join('')
    + '</table>';
  const contenido = `<p style="margin:0 0 6px;color:#64748b;font-size:13px;">Mensaje de ${NOMBRE_ACADEMIA}</p>`
    + '<p style="margin:0 0 10px;font-size:15px;color:#334155;">{{ params.SALUDO }}</p>'
    + `<h2 style="margin:0 0 16px;font-size:20px;line-height:1.35;color:#0f172a;">${escaparHtml(asunto)}</h2>`
    + tabla
    + formatoAHtmlCorreo(texto);
  const despues = '<p style="margin:22px 0 0;padding-top:16px;border-top:1px solid #e2e8f0;color:#64748b;font-size:13px;line-height:1.5;">'
    + 'Para responder, abre el mensaje en tu portal (sección <strong>Mensajes</strong>) o escríbenos a '
    + `<a href="mailto:${CORREO_ACADEMIA}" style="color:#005fe6;">${CORREO_ACADEMIA}</a>.</p>`;
  return plantillaHce(contenido, { boton: 'Ver y responder en mi portal', enlace: `${PORTAL}/dashboard?tab=mensajes`, despues });
}

const saludoPara = (nombre) => {
  const limpio = String(nombre || '').trim();
  return escaparHtml(limpio ? `Hola, ${limpio}:` : 'Hola:');
};

// Copia por correo de un mensaje del equipo: el texto completo, con su formato,
// desde academia@healthcareexp.com. Va a cada destinatario por separado.
async function copiaPorCorreo(db, ids, { asunto, texto, adjuntoNombre, destinoTipo, destinoNombre }) {
  if (!ids.length) return { enviados: 0 };
  if (!brevoListo()) return { enviados: 0, motivo: 'falta configurar Brevo en Netlify' };
  const correos = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from('profiles').select('email, nombre_completo').in('id', ids.slice(i, i + 200));
    if (error) throw new Error(error.message);
    correos.push(...(data || []).filter((f) => f.email).map((f) => ({ email: f.email, params: { SALUDO: saludoPara(f.nombre_completo) } })));
  }
  if (!correos.length) return { enviados: 0, motivo: 'el destinatario no tiene correo en su perfil' };
  const html = htmlCopiaMensaje({ asunto, texto, adjuntoNombre, destinoTipo, destinoNombre });
  return enviarCorreoLote({ de: CORREO_ACADEMIA, nombre: NOMBRE_ACADEMIA, para: correos, asunto, html });
}

/**
 * Guarda el mensaje, sus destinatarios y avisa.
 *  - Del equipo (esAdmin): sale como "Academia HCE", copia completa por correo
 *    a todos y aviso en la campana del portal en envíos chicos.
 *  - De un alumno: notificación "mensaje nuevo" a los administradores.
 * Devuelve { id, destinatarios, porCorreo, errorCorreo }. Lanza un Error con `status` 400
 * si no hay a quién mandarlo.
 */
export async function entregarMensaje(db, {
  remitenteId, remitenteNombre, esAdmin, destinoTipo, destinoId, asunto, texto,
  adjuntoPath = null, adjuntoNombre = null, hiloId = null,
}) {
  const destinatarios = [...new Set(await idsDe(db, destinoTipo, destinoId))].filter((id) => id && id !== remitenteId);
  const fallo = (mensaje) => Object.assign(new Error(mensaje), { status: 400 });
  if (!destinatarios.length) throw fallo('Ese envío no tiene destinatarios.');
  if (destinatarios.length > MAX_DESTINATARIOS) throw fallo('Demasiados destinatarios para un solo envío.');

  const destinoNombre = await nombreDestino(db, destinoTipo, destinoId);
  const { data: mensaje, error } = await db.from('mensajes').insert([{
    remitente_id: remitenteId,
    remitente_nombre: esAdmin ? NOMBRE_ACADEMIA : remitenteNombre,
    asunto,
    cuerpo: texto,
    adjunto_path: adjuntoPath,
    adjunto_nombre: adjuntoNombre,
    destino_tipo: destinoTipo,
    destino_id: destinoId,
    destino_nombre: destinoNombre,
    hilo_id: hiloId,
  }]).select('id').single();
  if (error) throw new Error(error.message);

  try {
    for (let i = 0; i < destinatarios.length; i += 500) {
      const { error: errDest } = await db.from('mensaje_destinatarios')
        .insert(destinatarios.slice(i, i + 500).map((id) => ({ mensaje_id: mensaje.id, user_id: id })));
      if (errDest) throw new Error(errDest.message);
    }
  } catch (err) {
    // Sin destinatarios completos no se conserva un envío a medias.
    const { error: errLimpiar } = await db.from('mensajes').delete().eq('id', mensaje.id);
    if (errLimpiar) console.error('No se pudo deshacer el mensaje incompleto:', errLimpiar.message);
    throw err;
  }

  const chicos = destinatarios.length <= AVISO_MAXIMO ? destinatarios : [];
  if (esAdmin) {
    // No se usa además la notificación "mensaje nuevo": serían dos correos.
    let porCorreo = 0;
    let errorCorreo = null;
    try {
      let motivo;
      ({ enviados: porCorreo, motivo } = await copiaPorCorreo(db, destinatarios, { asunto, texto, adjuntoNombre: adjuntoPath ? (adjuntoNombre || 'archivo') : null, destinoTipo, destinoNombre }));
      if (motivo) errorCorreo = motivo;
    } catch (err) {
      // El mensaje ya quedó en el portal; que falle el correo no lo deshace,
      // pero se le dice al administrador (antes solo quedaba en el registro).
      console.error('Copia por correo del mensaje', mensaje.id, err.message);
      errorCorreo = err.message || 'error de Brevo';
    }
    for (const id of chicos) {
      await avisarEnPortal(db, 'mensaje_nuevo', { userId: id, clave: `mensaje:${mensaje.id}`, variables: { remitente: NOMBRE_ACADEMIA, asunto } });
    }
    return { id: mensaje.id, destinatarios: destinatarios.length, porCorreo, errorCorreo };
  }

  for (const id of chicos) {
    await notificar(db, 'mensaje_nuevo', { userId: id, clave: `mensaje:${mensaje.id}`, variables: { remitente: remitenteNombre || 'Alguien', asunto } });
  }
  return { id: mensaje.id, destinatarios: destinatarios.length, porCorreo: 0 };
}
