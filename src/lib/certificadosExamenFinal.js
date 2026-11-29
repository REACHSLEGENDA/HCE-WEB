// Convertir el examen final heredado de un curso (tabla `questions`, pestaña
// "Examen final") en una lección de tipo examen al final del temario.
//
// La lección gana lo de los exámenes de lección: intentos, orden aleatorio,
// instrucciones, mensajes y análisis. Se copian las preguntas con sus
// respuestas correctas y el mínimo para aprobar; luego se ajustan las reglas
// del certificado para que la pida y se quitan las preguntas heredadas (si
// quedaran, el aula seguiría mostrando el examen viejo además del nuevo).
//
// Nada de esto corre solo: un curso que nadie convierte (p. ej. el VV Summit)
// sigue con su examen final de siempre.

import { supabase } from './supabase';
import { CONFIG_BASE, guardarConfigEvaluacion, guardarPregunta } from './evaluaciones';
import { cargarReglasCurso, guardarReglasCurso, FALTA_MIGRACION_CERT } from './reglas';

/** Preguntas heredadas válidas para copiar: texto, 2+ opciones y la correcta. */
export function preguntasConvertibles(preguntas = []) {
  return (preguntas || []).map((q, i) => {
    const opciones = (Array.isArray(q.options) ? q.options : []).map((o) => String(o ?? '').trim());
    const correcta = Number(q.correct_option_index);
    const texto = String(q.question_text ?? '').trim();
    const valida = !!texto && opciones.length >= 2 && opciones.every(Boolean)
      && Number.isInteger(correcta) && correcta >= 0 && correcta < opciones.length;
    return valida
      ? { orden: i + 1, tipo: 'opcion', texto, opciones, correctas: [correcta], puntos: 1, obligatoria: true }
      : null;
  });
}

/**
 * Cambios a las reglas para que el certificado pida la lección nueva:
 * - la regla "examen final" pasa a "lecciones" (ya no habrá preguntas heredadas);
 * - si el certificado pide solo ciertas lecciones, se agrega la nueva;
 * - si no hay exámenes elegidos, la nueva cuenta como examen del certificado
 *   (así la calificación del certificado es la de este examen, como antes).
 */
export function reglasTrasConvertir(reglas, leccionId) {
  const id = Number(leccionId);
  const cambios = {};
  if ((reglas.regla_finalizacion || 'examen_final') === 'examen_final') cambios.regla_finalizacion = 'lecciones';
  if (Array.isArray(reglas.cert_lecciones)) cambios.cert_lecciones = [...new Set([...reglas.cert_lecciones.map(Number), id])];
  if (!(reglas.cert_examenes || []).length) cambios.cert_examenes = [id];
  return { ...reglas, ...cambios };
}

/**
 * Hace la conversión. `preguntas` y `minimo` son los ya guardados del curso
 * (quien llama exige que no haya cambios sin guardar). Devuelve
 * { leccionId, avisos } con lo que no se pudo dejar listo.
 */
export async function convertirExamenFinal({ courseId, preguntas, minimo, titulo = 'Examen final' }) {
  const idCurso = Number(courseId);
  if (!idCurso) throw new Error('Guarda el curso antes de convertir su examen.');
  const copias = preguntasConvertibles(preguntas);
  if (!copias.length) throw new Error('El examen final no tiene preguntas para convertir.');
  const malas = copias.map((c, i) => (c ? null : i + 1)).filter(Boolean);
  if (malas.length) throw new Error(`Corrige ${malas.length === 1 ? 'la pregunta' : 'las preguntas'} ${malas.join(', ')} (texto, opciones y respuesta correcta) antes de convertir.`);
  const min = Number.isFinite(Number(minimo)) ? Math.max(0, Math.min(100, Number(minimo))) : 80;

  // 1. La lección, al final del temario.
  const { data: actuales, error: errOrden } = await supabase
    .from('curso_lecciones').select('orden').eq('course_id', idCurso);
  if (errOrden) throw errOrden;
  const orden = (actuales || []).reduce((m, l) => Math.max(m, Number(l.orden) || 0), 0) + 1;
  const { data: leccion, error: errLeccion } = await supabase
    .from('curso_lecciones')
    .insert([{
      course_id: idCurso,
      orden,
      titulo: String(titulo || 'Examen final').trim() || 'Examen final',
      tipo: 'examen',
      descripcion: `Examen final del curso: ${copias.length} ${copias.length === 1 ? 'pregunta' : 'preguntas'}; se aprueba con ${min}%.`,
      obligatoria: true,
    }])
    .select('id')
    .single();
  if (errLeccion) throw errLeccion;
  const leccionId = leccion.id;

  // 2. Reglas del examen y preguntas. Si algo falla, se borra la lección
  // (sus preguntas y reglas se van con ella) y el examen heredado queda igual.
  try {
    await guardarConfigEvaluacion(leccionId, { ...CONFIG_BASE, min_aprobacion: min });
    for (const pregunta of copias) {
      await guardarPregunta(leccionId, pregunta);
    }
  } catch (err) {
    await supabase.from('curso_lecciones').delete().eq('id', leccionId);
    throw new Error(`No se pudo crear el examen como lección: ${err.message}. El examen final quedó como estaba.`);
  }

  const avisos = [];

  // 3. Reglas del curso y del certificado.
  try {
    const reglas = await cargarReglasCurso(idCurso);
    if (reglas) {
      const nuevas = reglasTrasConvertir(reglas, leccionId);
      try {
        await guardarReglasCurso(idCurso, nuevas);
      } catch (err) {
        // Sin certificados-requisitos.sql: basta con la regla por lecciones
        // (la lección es obligatoria, así que hay que aprobarla).
        if (err.message !== FALTA_MIGRACION_CERT) throw err;
        await guardarReglasCurso(idCurso, { ...nuevas, cert_lecciones: reglas.cert_lecciones, cert_examenes: reglas.cert_examenes });
      }
    }
  } catch (err) {
    avisos.push(`Revisa en Reglas cómo se termina el curso: no se pudo ajustar (${err.message}).`);
  }

  // 4. Quitar las preguntas heredadas.
  const { data: borradas, error: errBorrar } = await supabase
    .from('questions').delete().eq('course_id', idCurso).select('id');
  if (errBorrar) avisos.push(`La lección quedó lista, pero no se quitaron las preguntas de la pestaña Examen final: ${errBorrar.message}. Bórralas a mano para que el aula no muestre los dos exámenes.`);
  else if ((borradas || []).length < copias.length) avisos.push('La lección quedó lista, pero algunas preguntas de la pestaña Examen final no se pudieron quitar. Bórralas a mano.');

  return { leccionId, avisos };
}
