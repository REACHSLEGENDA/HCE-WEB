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

// Copia por correo de un mensaje del equipo: el texto completo, con su formato,
// desde academia@healthcareexp.com. Va a cada destinatario por separado.
async function copiaPorCorreo(db, ids, { asunto, texto, conAdjunto }) {
  if (!ids.length) return { enviados: 0 };
  if (!brevoListo()) return { enviados: 0, motivo: 'falta configurar Brevo en Netlify' };
  const correos = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from('profiles').select('email').in('id', ids.slice(i, i + 200));
    if (error) throw new Error(error.message);
    correos.push(...(data || []).map((f) => f.email).filter(Boolean));
  }
  if (!correos.length) return { enviados: 0, motivo: 'el destinatario no tiene correo en su perfil' };
  const contenido = `<p style="margin:0 0 6px;color:#64748b;font-size:13px;">Mensaje de ${NOMBRE_ACADEMIA}</p>`
    + `<h2 style="margin:0 0 18px;font-size:20px;line-height:1.35;color:#0f172a;">${escaparHtml(asunto)}</h2>`
    + formatoAHtmlCorreo(texto)
    + (conAdjunto ? '<p style="margin:0 0 14px;color:#64748b;font-size:14px;">Este mensaje incluye un archivo adjunto: ábrelo en tu portal.</p>' : '');
  const html = plantillaHce(contenido, { boton: 'Ver en mi portal', enlace: `${PORTAL}/dashboard?tab=mensajes` });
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

  const { data: mensaje, error } = await db.from('mensajes').insert([{
    remitente_id: remitenteId,
    remitente_nombre: esAdmin ? NOMBRE_ACADEMIA : remitenteNombre,
    asunto,
    cuerpo: texto,
    adjunto_path: adjuntoPath,
    adjunto_nombre: adjuntoNombre,
    destino_tipo: destinoTipo,
    destino_id: destinoId,
    destino_nombre: await nombreDestino(db, destinoTipo, destinoId),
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
      ({ enviados: porCorreo, motivo } = await copiaPorCorreo(db, destinatarios, { asunto, texto, conAdjunto: Boolean(adjuntoPath) }));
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
