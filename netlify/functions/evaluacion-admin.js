// Acciones del administrador sobre las evaluaciones de un alumno.
//
//   reiniciar    { userId, leccionId }  borra sus intentos de ese examen o
//                encuesta y reabre la lección, para que la vuelva a presentar
//                (el botón ↻ del reporte del alumno en TalentLMS).
//   restablecer  { userId, leccionId }  "Restablecer intentos" de Análisis ->
//                Intentos por alumno: borra sus intentos y su avance de esa
//                lección, como si nunca la hubiera presentado. Es el caso del
//                alumno al que se le cayó el internet y se le contó el intento.
//
// Las dos quedan en la bitácora (actividad_portal) con lo que se borró:
// número, calificación y fecha de cada intento.

import { admin, adminDesdeToken, registrarAccionAdmin, json, isConfigured as supabaseListo } from './_supabase.js';

const ACCIONES = ['reiniciar', 'restablecer'];

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }
  if (!supabaseListo()) {
    return json(500, { error: 'Las evaluaciones no están configuradas en el servidor.' });
  }

  try {
    const administrador = await adminDesdeToken(event.headers);
    if (!administrador) return json(403, { error: 'Solo un administrador puede hacer esto.' });

    const { accion, userId, leccionId } = JSON.parse(event.body || '{}');
    if (!ACCIONES.includes(accion)) return json(400, { error: 'Acción no reconocida.' });
    if (!userId || !leccionId) return json(400, { error: 'Falta el alumno o la evaluación.' });

    const db = admin();
    const { data: leccion, error: errLeccion } = await db.from('curso_lecciones')
      .select('course_id, tipo, titulo').eq('id', Number(leccionId)).maybeSingle();
    if (errLeccion) throw new Error(errLeccion.message);
    if (!leccion || !['examen', 'encuesta'].includes(leccion.tipo)) return json(404, { error: 'Esa evaluación ya no existe.' });

    const { data: borrados, error: errBorrar } = await db
      .from('evaluacion_intentos')
      .delete()
      .eq('user_id', userId)
      .eq('leccion_id', Number(leccionId))
      .select('numero, calificacion, aprobado, enviado_en');
    if (errBorrar) throw new Error(errBorrar.message);

    if (accion === 'restablecer') {
      // Sin fila de avance, la lección vuelve a estar como nueva.
      const { error: errAvance } = await db
        .from('leccion_progreso')
        .delete()
        .eq('user_id', userId)
        .eq('leccion_id', Number(leccionId));
      if (errAvance) throw new Error(errAvance.message);
    } else {
      const { error: errAvance } = await db
        .from('leccion_progreso')
        .update({ completada: false, porcentaje: 0 })
        .eq('user_id', userId)
        .eq('leccion_id', Number(leccionId));
      if (errAvance) throw new Error(errAvance.message);
    }

    await registrarAccionAdmin({
      adminId: administrador.id,
      accion: accion === 'restablecer' ? 'evaluacion_restablecida' : 'evaluacion_reiniciada',
      objetivoUserId: userId,
      courseId: leccion.course_id,
      detalle: { leccion_id: Number(leccionId), leccion: leccion.titulo || null, intentos_borrados: borrados || [] },
    });

    return json(200, { ok: true, borrados: (borrados || []).length });
  } catch (err) {
    console.error('Evaluacion admin error:', err.message);
    return json(500, { error: err.message });
  }
};
