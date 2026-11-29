// Envío de mensajes internos (ver supabase/mensajes.sql).
//
// El administrador puede escribir a una persona, a un grupo, a los inscritos de
// un curso, a todos los alumnos o a los administradores, y también programar el
// envío para una fecha y hora (supabase/comunicacion-recordatorios.sql; lo manda
// notificaciones-programadas). Un alumno solo puede escribir a los
// administradores o responder un mensaje en el que participa.
// La entrega (destinatarios, correo y avisos) vive en _mensajes.js.

import { admin, usuarioDesdeToken, cuentaHabilitada, json, isConfigured as supabaseListo } from './_supabase.js';
import { entregarMensaje } from './_mensajes.js';

const MAX_ASUNTO = 200;
const MAX_CUERPO = 20000;
// Un envío programado puede ir hasta un año adelante.
const MAX_PROGRAMAR_DIAS = 366;

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method Not Allowed' };
  if (!supabaseListo()) return json(500, { error: 'Los mensajes no están configurados en el servidor.' });

  try {
    const user = await usuarioDesdeToken(event.headers);
    if (!user) return json(401, { error: 'Tu sesión expiró. Vuelve a entrar al portal.' });
    const cuenta = await cuentaHabilitada(user.id);
    if (!cuenta.habilitada) return json(403, { error: cuenta.error });

    const db = admin();
    const { data: perfil } = await db.from('profiles').select('rol, nombre_completo, email').eq('id', user.id).single();
    const esAdmin = perfil?.rol === 'admin';

    const cuerpo = JSON.parse(event.body || '{}');
    const asunto = String(cuerpo.asunto || '').trim().slice(0, MAX_ASUNTO);
    const texto = String(cuerpo.cuerpo || '').trim().slice(0, MAX_CUERPO);
    const adjuntoPath = cuerpo.adjuntoPath ? String(cuerpo.adjuntoPath) : null;
    const adjuntoNombre = cuerpo.adjuntoNombre ? String(cuerpo.adjuntoNombre).slice(0, 200) : null;
    if (!texto) return json(400, { error: 'Escribe el mensaje.' });
    // El adjunto tiene que estar en la carpeta de quien envía.
    if (adjuntoPath && !adjuntoPath.startsWith(`${user.id}/`)) return json(400, { error: 'Adjunto no válido.' });

    let destinoTipo = cuerpo.destinoTipo;
    let destinoId = cuerpo.destinoId ? String(cuerpo.destinoId) : null;
    let hiloId = null;
    let asuntoFinal = asunto;

    // Respuesta: va a quien mandó el mensaje que se responde.
    if (cuerpo.respondeA) {
      const { data: original } = await db.from('mensajes').select('id, remitente_id, asunto, hilo_id').eq('id', Number(cuerpo.respondeA)).maybeSingle();
      if (!original) return json(404, { error: 'Ese mensaje ya no existe.' });
      const { data: participa } = await db.from('mensaje_destinatarios').select('user_id').eq('mensaje_id', original.id).eq('user_id', user.id).maybeSingle();
      if (!participa && original.remitente_id !== user.id && !esAdmin) return json(403, { error: 'No puedes responder ese mensaje.' });
      hiloId = original.hilo_id || original.id;
      destinoTipo = 'usuario';
      destinoId = original.remitente_id === user.id ? null : original.remitente_id;
      if (!destinoId) {
        // Responder a un mensaje propio: al último que le escribió en el hilo.
        const { data: ultimo } = await db.from('mensajes').select('remitente_id')
          .eq('hilo_id', hiloId).neq('remitente_id', user.id).order('creado_en', { ascending: false }).limit(1).maybeSingle();
        destinoId = ultimo?.remitente_id || null;
      }
      if (!destinoId) return json(400, { error: 'Nadie ha respondido todavía en esta conversación.' });
      asuntoFinal = /^re:/i.test(original.asunto) ? original.asunto : `RE: ${original.asunto}`;
    } else {
      if (!asunto) return json(400, { error: 'Pon el asunto.' });
      if (!esAdmin) {
        // Un alumno solo escribe a los administradores.
        destinoTipo = 'admins';
        destinoId = null;
      }
      if (!['usuario', 'grupo', 'curso', 'todos', 'admins'].includes(destinoTipo)) return json(400, { error: 'Elige a quién va el mensaje.' });
      if (['usuario', 'grupo', 'curso'].includes(destinoTipo) && !destinoId) return json(400, { error: 'Elige a quién va el mensaje.' });
    }

    // Envío programado (solo el equipo y solo mensajes nuevos).
    if (esAdmin && !cuerpo.respondeA && cuerpo.programarPara) {
      const cuando = new Date(cuerpo.programarPara);
      if (Number.isNaN(cuando.getTime())) return json(400, { error: 'La fecha del envío no es válida.' });
      if (cuando.getTime() < Date.now() + 60 * 1000) return json(400, { error: 'Elige una fecha y hora en el futuro.' });
      if (cuando.getTime() > Date.now() + MAX_PROGRAMAR_DIAS * 24 * 60 * 60 * 1000) return json(400, { error: 'Solo se puede programar hasta un año adelante.' });
      const { data: programado, error } = await db.from('mensajes_programados').insert([{
        creado_por: user.id,
        destino_tipo: destinoTipo,
        destino_id: destinoId,
        asunto: asuntoFinal,
        cuerpo: texto,
        adjunto_path: adjuntoPath,
        adjunto_nombre: adjuntoNombre,
        enviar_en: cuando.toISOString(),
      }]).select('id').single();
      if (error) {
        if (['42P01', 'PGRST205'].includes(error.code)) return json(400, { error: 'Para programar mensajes falta correr en Supabase comunicacion-recordatorios.sql.' });
        throw new Error(error.message);
      }
      return json(200, { ok: true, programado: programado.id, enviarEn: cuando.toISOString() });
    }

    const resultado = await entregarMensaje(db, {
      remitenteId: user.id,
      remitenteNombre: perfil?.nombre_completo || perfil?.email || 'Alumno',
      esAdmin,
      destinoTipo,
      destinoId,
      asunto: asuntoFinal,
      texto,
      adjuntoPath,
      adjuntoNombre,
      hiloId,
    });
    return json(200, { ok: true, ...resultado });
  } catch (err) {
    if (err.status === 400) return json(400, { error: err.message });
    console.error('Mensajes enviar:', err.message);
    return json(500, { error: err.message });
  }
};
