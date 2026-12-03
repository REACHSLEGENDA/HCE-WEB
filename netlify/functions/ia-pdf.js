// "Traducir al español" y "Ver resumen" de los PDF de las lecciones (IA, fase 1).
//
//   { accion: 'estado' }                         -> { activa } (sin sesión)
//   { leccionId, tipo, consultar? }              -> { estado, contenido?, error? }
//     tipo: 'traduccion' | 'resumen'
//     estado: 'listo' (con contenido) | 'procesando' | 'error' | 'tope'
//
// Si ya existe el resultado para ese PDF, se devuelve de inmediato. Si no, se
// aparta la fila y se lanza ia-pdf-background.js (hasta 15 min); el aula
// vuelve a preguntar con `consultar: true` hasta que esté listo. Con
// `consultar` nunca se lanza un trabajo nuevo: solo se informa.
import { admin, usuarioDesdeToken, cuentaHabilitada, accesoVigente, esEsquemaFaltante, json, isConfigured as supabaseListo } from './_supabase.js';
import { iaActiva, topeMensual, gastoDelMes, firmar, MINUTOS_ATASCO } from './_ia.js';

const TIPOS = ['traduccion', 'resumen'];
const FALTA_SQL = 'Falta correr supabase/ia-pdf.sql en Supabase.';

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Método no permitido.' });
  let cuerpo = {};
  try { cuerpo = JSON.parse(event.body || '{}'); } catch { return json(400, { error: 'Solicitud inválida.' }); }

  if (cuerpo.accion === 'estado') return json(200, { activa: iaActiva() && supabaseListo() });
  if (!iaActiva()) return json(503, { estado: 'inactiva', error: 'La IA todavía no está activada.' });
  if (!supabaseListo()) return json(500, { error: 'El servidor no está configurado.' });

  const user = await usuarioDesdeToken(event.headers);
  if (!user) return json(401, { error: 'Vuelve a iniciar sesión.' });

  const leccionId = Number(cuerpo.leccionId);
  const tipo = String(cuerpo.tipo || '');
  if (!Number.isInteger(leccionId) || leccionId <= 0 || !TIPOS.includes(tipo)) return json(400, { error: 'Solicitud inválida.' });

  const db = admin();
  try {
    const { data: leccion } = await db.from('curso_lecciones').select('id, course_id, tipo').eq('id', leccionId).maybeSingle();
    if (!leccion || leccion.tipo !== 'pdf') return json(404, { error: 'Esta lección no tiene un PDF.' });
    const { data: material } = await db.from('leccion_contenido').select('archivo_path').eq('leccion_id', leccionId).maybeSingle();
    const archivoPath = material?.archivo_path;
    if (!archivoPath) return json(404, { error: 'Esta lección todavía no tiene un PDF.' });

    // Solo quien puede ver la lección: administradores o inscritos con acceso vigente.
    const { data: perfil } = await db.from('profiles').select('rol').eq('id', user.id).maybeSingle();
    if (perfil?.rol !== 'admin') {
      const cuenta = await cuentaHabilitada(user.id, { exigirAprobacion: true });
      if (!cuenta.habilitada) return json(403, { error: cuenta.error });
      const { data: inscripcion } = await db.from('inscripciones').select('id').eq('user_id', user.id).eq('course_id', leccion.course_id).maybeSingle();
      if (!inscripcion) return json(403, { error: 'No estás inscrito en este curso.' });
      const acceso = await accesoVigente(user.id, leccion.course_id);
      if (!acceso.vigente) return json(403, { error: acceso.error || 'Tu acceso a este curso ya venció.' });
    }

    const { data: previa, error: errPrevia } = await db.from('ia_resultados')
      .select('id, estado, contenido, error, actualizado_en')
      .eq('leccion_id', leccionId).eq('tipo', tipo).eq('archivo_path', archivoPath)
      .maybeSingle();
    if (errPrevia) {
      if (esEsquemaFaltante(errPrevia)) return json(503, { estado: 'inactiva', error: FALTA_SQL });
      throw new Error(errPrevia.message);
    }

    if (previa?.estado === 'listo') return json(200, { estado: 'listo', contenido: previa.contenido });
    const atascada = previa?.estado === 'procesando'
      && Date.now() - new Date(previa.actualizado_en).getTime() > MINUTOS_ATASCO * 60 * 1000;
    if (previa?.estado === 'procesando' && !atascada) return json(200, { estado: 'procesando' });
    if (cuerpo.consultar) {
      return json(200, previa?.estado === 'error'
        ? { estado: 'error', error: previa.error }
        : { estado: 'error', error: 'El proceso se interrumpió. Intenta de nuevo.' });
    }

    // Tope mensual de gasto aprobado.
    if ((await gastoDelMes(db)) >= topeMensual()) {
      return json(429, { estado: 'tope', error: 'Este mes ya se usó el límite de IA del portal. Vuelve a intentarlo el próximo mes.' });
    }

    // Aparta la fila (o la reinicia si falló o se atascó).
    let id = previa?.id;
    const ahora = new Date().toISOString();
    if (id) {
      const { error: errAct } = await db.from('ia_resultados')
        .update({ estado: 'procesando', error: null, pedido_por: user.id, actualizado_en: ahora })
        .eq('id', id);
      if (errAct) throw new Error(errAct.message);
    } else {
      const { data: nueva, error: errNueva } = await db.from('ia_resultados')
        .insert([{ leccion_id: leccionId, tipo, archivo_path: archivoPath, estado: 'procesando', pedido_por: user.id }])
        .select('id').single();
      // Alguien más lo pidió al mismo tiempo: ya está en proceso.
      if (errNueva?.code === '23505') return json(200, { estado: 'procesando' });
      if (errNueva) throw new Error(errNueva.message);
      id = nueva.id;
    }

    // Lanza el trabajo largo. Netlify responde 202 de inmediato.
    const base = process.env.URL || `https://${event.headers.host}`;
    const res = await fetch(`${base}/.netlify/functions/ia-pdf-background`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, firma: firmar(id) }),
    }).catch((err) => ({ ok: false, status: 0, statusText: err.message }));
    if (!res.ok && res.status !== 202) {
      await db.from('ia_resultados').update({ estado: 'error', error: 'No se pudo iniciar el proceso.', actualizado_en: new Date().toISOString() }).eq('id', id);
      return json(502, { estado: 'error', error: 'No se pudo iniciar el proceso. Intenta de nuevo en un momento.' });
    }
    return json(202, { estado: 'procesando' });
  } catch (err) {
    console.error('IA PDF:', err.message);
    return json(500, { error: 'No se pudo procesar la solicitud. Intenta de nuevo.' });
  }
};
