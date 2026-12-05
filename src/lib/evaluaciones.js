// Exámenes y encuestas de lección (ver supabase/lms-evaluaciones.sql).
//
// El alumno carga las preguntas sin la respuesta correcta y envía lo que
// contestó a la función evaluacion-enviar, que califica. El administrador lee
// y escribe también las respuestas correctas (tabla evaluacion_claves).

import { supabase } from './supabase';
import { esTablaFaltante } from './cursos';
import { TIPOS_PREGUNTA as TIPOS_BASE, ESCALA10_MAX_ETIQUETA, etiquetasEscala10 } from './evaluacionesBase';
import {
  barajar as barajarLista,
  columnasEmparejar,
  paresDesdeGuardado,
  prepararEmparejar,
  finalizacionDe,
  tieneMejoras,
  tieneExtras,
  esColumnaFaltante,
} from './evaluacionesLogica';

export { ESCALA_BASE, ESCALA10_BASE, ESCALA10_MAX_ETIQUETA, etiquetasEscala10 } from './evaluacionesBase';

export const TIPOS_PREGUNTA = { ...TIPOS_BASE, emparejar: 'Emparejar' };

export const CONFIG_BASE = {
  min_aprobacion: 80,
  intentos_max: null,
  mostrar_respuestas: false,
  aleatorio: false,
  cuenta_calificacion: true,
  aleatorio_opciones: false,
  mostrar_calificacion: true,
  mostrar_aciertos: true,
  mostrar_marcas: false,
  mostrar_correctas: 'nunca',
  // evaluaciones-extras.sql
  mensaje_aprobado: '',
  mensaje_reprobado: '',
  abre_en: null,
  cierra_en: null,
  testimonio_categoria: null,
};

// Columnas de evaluaciones-extras.sql.
const COLUMNAS_EXTRAS = ['mensaje_aprobado', 'mensaje_reprobado', 'abre_en', 'cierra_en', 'testimonio_categoria'];
const mencionaExtras = (error) => COLUMNAS_EXTRAS.some((c) => (error?.message || '').includes(c));

/** Mensaje cuando se intenta usar algo nuevo sin correr la migración. */
export const FALTA_MEJORAS = 'Falta correr en Supabase la migración evaluaciones-mejoras.sql.';
export const FALTA_EXTRAS = 'Falta correr en Supabase la migración evaluaciones-extras.sql.';
export const FALTA_ESCALA10 = 'Para usar la escala del 0 al 10 falta correr en Supabase la migración escala-0-10.sql.';

async function token() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token || '';
}

async function llamar(funcion, cuerpo) {
  const res = await fetch(`/.netlify/functions/${funcion}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` },
    body: JSON.stringify(cuerpo),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'No se pudo completar. Intenta de nuevo.');
    error.estado = data.estado;
    error.faltan = data.faltan;
    throw error;
  }
  return data;
}

/** Configuración y preguntas (sin respuestas) de una evaluación. `null` antes de la migración. */
export async function cargarEvaluacion(leccionId) {
  const [config, preguntas] = await Promise.all([
    supabase.from('evaluacion_config').select('*').eq('leccion_id', leccionId).maybeSingle(),
    // select('*'): `rol` (evaluaciones-extras.sql) puede no existir todavía. Aquí
    // no hay nada secreto: claves y explicaciones viven en evaluacion_claves.
    supabase.from('evaluacion_preguntas').select('*').eq('leccion_id', leccionId).order('orden').order('id'),
  ]);
  const error = config.error || preguntas.error;
  if (error) {
    if (esTablaFaltante(error)) return null;
    throw error;
  }
  const fila = config.data || {};
  return {
    config: { ...CONFIG_BASE, ...fila, ...finalizacionDe(fila) },
    preguntas: preguntas.data || [],
    // false: falta evaluaciones-mejoras.sql; null: aún no hay reglas guardadas.
    mejoras: tieneMejoras(config.data),
    // false: falta evaluaciones-extras.sql (mensajes, fechas, testimonio).
    extras: tieneExtras(config.data),
  };
}

export async function cargarMisIntentos(userId, leccionId) {
  const { data, error } = await supabase
    .from('evaluacion_intentos')
    .select('id, numero, calificacion, aprobado, enviado_en, duracion_seg')
    .eq('user_id', userId)
    .eq('leccion_id', leccionId)
    .order('numero', { ascending: false });
  if (error) {
    if (esTablaFaltante(error)) return [];
    throw error;
  }
  return data || [];
}

export const enviarEvaluacion = (leccionId, respuestas, iniciadoEn) =>
  llamar('evaluacion-enviar', { leccionId, respuestas, iniciadoEn });

export const reiniciarIntentos = (userId, leccionId) =>
  llamar('evaluacion-admin', { accion: 'reiniciar', userId, leccionId });

/** Borra los intentos y el avance de un alumno en esa lección (Análisis -> Intentos por alumno). */
export const restablecerIntentos = (userId, leccionId) =>
  llamar('evaluacion-admin', { accion: 'restablecer', userId, leccionId });

/**
 * Exámenes o encuestas (`tipo`) con preguntas, de todos los cursos y webinars,
 * para "Copiar desde otra evaluación". Sin la de `excluirId`.
 */
export async function listarEvaluaciones(tipo, excluirId = null) {
  const { data: lecciones, error } = await supabase
    .from('curso_lecciones')
    .select('id, titulo, tipo, course_id, orden')
    .eq('tipo', tipo)
    .order('course_id')
    .order('orden');
  if (error) throw error;
  const lista = (lecciones || []).filter((l) => l.id !== excluirId);
  const ids = [...new Set(lista.map((l) => l.course_id))];
  const [cursos, preguntas] = await Promise.all([
    ids.length ? supabase.from('courses').select('id, title').in('id', ids) : Promise.resolve({ data: [] }),
    lista.length ? supabase.from('evaluacion_preguntas').select('leccion_id').in('leccion_id', lista.map((l) => l.id)) : Promise.resolve({ data: [] }),
  ]);
  if (cursos.error) throw cursos.error;
  if (preguntas.error && !esTablaFaltante(preguntas.error)) throw preguntas.error;
  const titulo = new Map((cursos.data || []).map((c) => [c.id, c.title]));
  const cuenta = new Map();
  (preguntas.data || []).forEach((p) => cuenta.set(p.leccion_id, (cuenta.get(p.leccion_id) || 0) + 1));
  return lista
    .map((l) => ({ ...l, curso: titulo.get(l.course_id) || 'Curso sin nombre', preguntas: cuenta.get(l.id) || 0 }))
    .filter((l) => l.preguntas > 0)
    .sort((a, b) => a.curso.localeCompare(b.curso, 'es') || (a.orden || 0) - (b.orden || 0));
}

/** Mezcla una copia (para preguntas en orden aleatorio). */
export const barajar = (lista) => barajarLista(lista);

// ---- Administrador -------------------------------------------------------------

/** Evaluación completa, con las respuestas correctas de cada pregunta. */
export async function cargarEvaluacionAdmin(leccionId) {
  const base = await cargarEvaluacion(leccionId);
  if (!base) return null;
  const ids = base.preguntas.map((p) => p.id);
  // select('*'): `explicacion` (evaluaciones-extras.sql) puede no existir todavía.
  const { data: claves, error } = ids.length
    ? await supabase.from('evaluacion_claves').select('*').in('pregunta_id', ids)
    : { data: [], error: null };
  if (error && !esTablaFaltante(error)) throw error;
  const porPregunta = new Map((claves || []).map((c) => [c.pregunta_id, c]));
  return {
    config: base.config,
    mejoras: base.mejoras,
    extras: base.extras,
    preguntas: base.preguntas.map((p) => {
      const clave = porPregunta.get(p.id);
      const correctas = clave?.correctas || [];
      const explicacion = clave?.explicacion || '';
      if (p.tipo !== 'emparejar') return { ...p, correctas, explicacion };
      // Emparejar: `opciones` queda como lista (la columna derecha) para que
      // las pantallas que esperan una lista (análisis, vista previa) no fallen;
      // las dos columnas y los pares van aparte.
      const columnas = columnasEmparejar(p.opciones);
      return { ...p, opciones: columnas.derecha, columnas, pares: paresDesdeGuardado(columnas, correctas), correctas, explicacion };
    }),
  };
}

/**
 * Guarda las reglas. Sin evaluaciones-mejoras.sql guarda solo las de antes y
 * devuelve { sinMejoras: true }.
 */
export async function guardarConfigEvaluacion(leccionId, config) {
  const minimo = Number(config.min_aprobacion ?? 80);
  if (!Number.isFinite(minimo) || minimo < 0 || minimo > 100 || config.min_aprobacion === '') throw new Error('El mínimo para aprobar debe estar entre 0 y 100.');
  const intentos = config.intentos_max === '' || config.intentos_max == null ? null : Number(config.intentos_max);
  if (intentos != null && (!Number.isInteger(intentos) || intentos < 1)) throw new Error('Los intentos permitidos deben ser un entero mayor a cero.');
  const final = finalizacionDe(config);
  const abre = config.abre_en ? new Date(config.abre_en) : null;
  const cierra = config.cierra_en ? new Date(config.cierra_en) : null;
  if ((abre && Number.isNaN(abre.getTime())) || (cierra && Number.isNaN(cierra.getTime()))) throw new Error('Revisa las fechas de apertura y cierre.');
  if (abre && cierra && cierra <= abre) throw new Error('La fecha de cierre debe ser posterior a la de apertura.');
  const texto = (v) => (String(v ?? '').trim() ? String(v).trim().slice(0, 2000) : null);
  const extras = {
    mensaje_aprobado: texto(config.mensaje_aprobado),
    mensaje_reprobado: texto(config.mensaje_reprobado),
    abre_en: abre ? abre.toISOString() : null,
    cierra_en: cierra ? cierra.toISOString() : null,
    testimonio_categoria: config.testimonio_categoria || null,
  };
  const usaExtras = Object.values(extras).some((v) => v != null);
  const base = {
    leccion_id: leccionId,
    min_aprobacion: minimo,
    intentos_max: intentos,
    // Se sigue llenando para el código y los reportes que aún la leen.
    mostrar_respuestas: final.mostrar_marcas || final.mostrar_correctas !== 'nunca',
    aleatorio: !!config.aleatorio,
    cuenta_calificacion: config.cuenta_calificacion !== false,
    actualizado_en: new Date().toISOString(),
  };
  const guardar = (fila) => supabase.from('evaluacion_config').upsert([fila], { onConflict: 'leccion_id' });
  let sinExtras = false;
  let { error } = await guardar({ ...base, ...final, ...extras });
  // Sin evaluaciones-extras.sql: se guarda todo menos esas columnas.
  if (error && esColumnaFaltante(error) && mencionaExtras(error)) {
    sinExtras = usaExtras;
    ({ error } = await guardar({ ...base, ...final }));
  }
  // Sin evaluaciones-aciertos.sql: se guarda todo menos esa columna.
  if (error && esColumnaFaltante(error) && /mostrar_aciertos/.test(error.message || '')) {
    const { mostrar_aciertos: _omitida, ...sinAciertos } = final;
    ({ error } = await guardar({ ...base, ...sinAciertos }));
  }
  if (error && esColumnaFaltante(error)) {
    ({ error } = await guardar(base));
    if (!error) return { sinMejoras: true, sinExtras: usaExtras };
  }
  if (error) throw error;
  return { sinMejoras: false, sinExtras };
}

/** Crea o actualiza una pregunta y su respuesta correcta. Devuelve su id. */
export async function guardarPregunta(leccionId, pregunta) {
  // Emparejar: la columna derecha se guarda revuelta y la clave aparte.
  const emparejar = pregunta.tipo === 'emparejar'
    ? prepararEmparejar(pregunta.pares || [], pregunta.columnas?.derecha)
    : null;
  const datos = {
    leccion_id: leccionId,
    orden: pregunta.orden ?? 0,
    tipo: pregunta.tipo,
    texto: pregunta.texto.trim(),
    opciones: emparejar ? emparejar.opciones : pregunta.tipo === 'abierta' ? []
      : pregunta.tipo === 'escala10' ? etiquetasEscala10(pregunta.opciones).map((o) => o.slice(0, ESCALA10_MAX_ETIQUETA))
        : pregunta.opciones.map((o) => String(o).trim()),
    puntos: Math.max(1, Number(pregunta.puntos) || 1),
    obligatoria: pregunta.obligatoria !== false,
  };
  // Preguntas del testimonio: el rol se pone al crearlas y no cambia después.
  if (!pregunta.id && pregunta.rol) datos.rol = pregunta.rol;

  // 23514: el tipo 'emparejar' o 'escala10' todavía no está permitido en la base.
  const sinTipo = (error) => {
    if (emparejar && error?.code === '23514') return new Error('Para usar preguntas de emparejar falta correr en Supabase la migración evaluaciones-mejoras.sql.');
    if (pregunta.tipo === 'escala10' && error?.code === '23514') return Object.assign(new Error(FALTA_ESCALA10), { code: error.code });
    if (datos.rol && esColumnaFaltante(error)) return new Error(`Para pedir testimonios: ${FALTA_EXTRAS}`);
    if (datos.rol && error?.code === '23505') return new Error('Esta encuesta ya tiene las preguntas del testimonio.');
    return error;
  };
  let id = pregunta.id;
  if (id) {
    const { error } = await supabase.from('evaluacion_preguntas').update(datos).eq('id', id);
    if (error) throw sinTipo(error);
  } else {
    const { data, error } = await supabase.from('evaluacion_preguntas').insert([datos]).select('id').single();
    if (error) throw sinTipo(error);
    id = data.id;
  }

  const correctas = emparejar ? emparejar.correctas
    : ['opcion', 'multiple'].includes(pregunta.tipo) ? (pregunta.correctas || []).map(Number) : [];
  // La explicación va junto a la clave: solo la leen el administrador y el servidor.
  const explicacion = String(pregunta.explicacion ?? '').trim().slice(0, 3000) || null;
  const guardarClave = (fila) => supabase.from('evaluacion_claves').upsert([fila], { onConflict: 'pregunta_id' });
  let { error: errClave } = await guardarClave({ pregunta_id: id, correctas, explicacion });
  if (errClave && esColumnaFaltante(errClave)) {
    // Sin evaluaciones-extras.sql: sin explicación se guarda igual.
    if (explicacion) errClave = Object.assign(new Error(`La pregunta se guardó sin su explicación. ${FALTA_EXTRAS}`), { code: errClave.code });
    else ({ error: errClave } = await guardarClave({ pregunta_id: id, correctas }));
  }
  if (errClave) { errClave.preguntaId = id; errClave.preguntaOrden = datos.orden; throw errClave; }
  return id;
}

export async function borrarPregunta(id) {
  const { error } = await supabase.from('evaluacion_preguntas').delete().eq('id', id);
  if (error) throw error;
}

export async function reordenarPreguntas(ids) {
  const resultados = await Promise.all(ids.map((id, i) => supabase.from('evaluacion_preguntas').update({ orden: i + 1 }).eq('id', id).select('id')));
  const fallo = resultados.find((r) => r.error);
  if (fallo) throw fallo.error;
  if (resultados.some((r) => !r.data?.length)) throw new Error('No tienes permiso para cambiar el orden de las preguntas.');
}
