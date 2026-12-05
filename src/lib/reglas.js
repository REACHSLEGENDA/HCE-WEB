// Reglas de los cursos (ver supabase/lms-reglas.sql).

import { supabase } from './supabase';
import { esTablaFaltante } from './cursos';
import { traerTodo } from './traerTodo';

export const REGLAS_BASE = {
  oculto_catalogo: false,
  cupo: null,
  requiere_solicitud: false,
  dias_acceso: null,
  conservar_acceso: true,
  prerrequisitos: [],
  regla_finalizacion: 'examen_final',
  porcentaje_finalizacion: 100,
  // 'grupo': el curso se abre cuando el alumno está en un grupo y llega la
  // fecha de inicio de ese grupo (supabase/acceso-por-grupo.sql).
  modo_acceso: 'inmediato',
  // 'secuencial': cada lección se abre al terminar las obligatorias anteriores
  // (supabase/curso-avance.sql). 'libre': en el orden que quiera el alumno.
  orden_avance: 'libre',
  // Requisitos del certificado (supabase/certificados-requisitos.sql). Estos
  // valores repiten lo de siempre: lecciones según la regla de finalización,
  // examen final heredado si el curso tiene preguntas y nada más.
  entrega_certificado: true,
  // null: las lecciones de la regla de finalización. Lista: solo esas.
  cert_lecciones: null,
  cert_encuestas: [],
  cert_examenes: [],
  // null: basta con aprobar cada examen elegido con su propio mínimo.
  cert_promedio_min: null,
  cert_promedio_modo: 'promedio',
  cert_examen_final: true,
  // null: un curso de un solo video pide verlo completo (90%).
  cert_video_min: null,
  cert_qr_posicion: 'abajo-derecha',
};

/** Columnas de los requisitos del certificado, con su valor de siempre. */
export const CERT_BASE = {
  entrega_certificado: true,
  cert_lecciones: null,
  cert_encuestas: [],
  cert_examenes: [],
  cert_promedio_min: null,
  cert_promedio_modo: 'promedio',
  cert_examen_final: true,
  cert_video_min: null,
  cert_qr_posicion: 'abajo-derecha',
};

export const POSICIONES_QR = {
  'abajo-derecha': 'Abajo a la derecha',
  'abajo-izquierda': 'Abajo a la izquierda',
  'arriba-derecha': 'Arriba a la derecha',
  'arriba-izquierda': 'Arriba a la izquierda',
};

export const FALTA_MIGRACION_CERT = 'Para los requisitos del certificado falta correr en Supabase la migración certificados-requisitos.sql.';

const idsValidos = (valor) => (Array.isArray(valor)
  ? [...new Set(valor.map(Number).filter((n) => Number.isInteger(n) && n > 0))]
  : null);

const enteroOpcional = (valor, mensaje) => {
  if (valor === '' || valor == null) return null;
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 1 || n > 100) throw new Error(mensaje);
  return n;
};

/** Los requisitos del certificado listos para guardar (valida y limpia). */
export function filaCertificado(reglas = {}) {
  return {
    entrega_certificado: reglas.entrega_certificado !== false,
    cert_lecciones: idsValidos(reglas.cert_lecciones),
    cert_encuestas: idsValidos(reglas.cert_encuestas) || [],
    cert_examenes: idsValidos(reglas.cert_examenes) || [],
    cert_promedio_min: enteroOpcional(reglas.cert_promedio_min, 'La calificación mínima de los exámenes debe estar entre 1 y 100.'),
    cert_promedio_modo: reglas.cert_promedio_modo === 'cada_uno' ? 'cada_uno' : 'promedio',
    cert_examen_final: reglas.cert_examen_final !== false,
    cert_video_min: enteroOpcional(reglas.cert_video_min, 'El porcentaje del video debe estar entre 1 y 100.'),
    cert_qr_posicion: POSICIONES_QR[reglas.cert_qr_posicion] ? reglas.cert_qr_posicion : 'abajo-derecha',
  };
}

/** ¿Los requisitos son los de siempre? (así se pueden guardar sin la migración). */
export const certificadoPorDefecto = (fila) => Object.keys(CERT_BASE)
  .every((k) => JSON.stringify(fila[k]) === JSON.stringify(CERT_BASE[k]));

const comillas = (texto) => `“${String(texto || 'Sin título').trim()}”`;
function nombres(lista, max = 3) {
  const textos = lista.slice(0, max).map((l) => comillas(l.titulo));
  if (lista.length > max) return `${textos.join(', ')} y ${lista.length - max} más`;
  if (textos.length < 2) return textos[0] || '';
  return `${textos.slice(0, -1).join(', ')} y ${textos[textos.length - 1]}`;
}

/**
 * Lo que pide el certificado, en frases cortas. Misma lógica que
 * describirRequisitos() de netlify/functions/certificado-emitir.js.
 * `lecciones`: las del curso (se ignoran secciones y borradores);
 * `preguntas`: cuántas tiene el examen final heredado.
 */
export function describirRequisitos(reglas, { lecciones = [], preguntas = 0 } = {}) {
  const r = { ...REGLAS_BASE, ...(reglas || {}) };
  if (r.entrega_certificado === false) return [];
  const reales = lecciones.filter((l) => l.tipo !== 'seccion' && l.publicada !== false);
  const delCurso = (ids, tipo) => reales.filter((l) => (idsValidos(ids) || []).includes(Number(l.id)) && (!tipo || l.tipo === tipo));
  const listaLecciones = idsValidos(r.cert_lecciones);
  const elegidas = listaLecciones?.length ? delCurso(listaLecciones) : [];
  const porLista = listaLecciones != null && (listaLecciones.length === 0 || elegidas.length > 0);
  const encuestas = delCurso(r.cert_encuestas, 'encuesta');
  const examenes = delCurso(r.cert_examenes, 'examen');
  const video = r.cert_video_min === '' || r.cert_video_min == null ? null : Number(r.cert_video_min);
  const minimo = r.cert_promedio_min === '' || r.cert_promedio_min == null ? null : Number(r.cert_promedio_min);

  const lista = [];
  if (porLista) {
    if (elegidas.length) lista.push(elegidas.length === 1 ? `Completar la lección ${comillas(elegidas[0].titulo)}` : `Completar ${elegidas.length} lecciones: ${nombres(elegidas)}`);
  } else if (reales.length) {
    lista.push(r.regla_finalizacion === 'porcentaje' ? `Completar al menos el ${r.porcentaje_finalizacion ?? 100}% de las lecciones` : 'Completar las lecciones obligatorias');
  }
  if (video != null) {
    if (!reales.length || reales.some((l) => l.tipo === 'video')) lista.push(`Ver al menos el ${video}% del video`);
  } else if (!reales.length && !preguntas) lista.push('Ver el video del curso completo');
  if (encuestas.length) lista.push(encuestas.length === 1 ? `Contestar la encuesta ${comillas(encuestas[0].titulo)}` : `Contestar las encuestas ${nombres(encuestas)}`);
  if (preguntas > 0 && r.cert_examen_final !== false) lista.push('Aprobar el examen final');
  if (examenes.length) {
    const cuales = examenes.length === 1 ? `el examen ${comillas(examenes[0].titulo)}` : `los exámenes ${nombres(examenes)}`;
    if (minimo == null) lista.push(`Aprobar ${cuales}`);
    else if (r.cert_promedio_modo === 'cada_uno' || examenes.length === 1) lista.push(`Sacar al menos ${minimo}% en ${cuales}`);
    else lista.push(`Promedio mínimo de ${minimo}% en ${cuales}`);
  }
  return lista;
}

/**
 * Dónde cuenta una lección como requisito del certificado: los exámenes en
 * cert_examenes, las encuestas en cert_encuestas y las demás en cert_lecciones.
 * Una sección no cuenta (null).
 */
export function campoCertificado(tipo) {
  if (tipo === 'seccion') return null;
  if (tipo === 'examen') return 'cert_examenes';
  if (tipo === 'encuesta') return 'cert_encuestas';
  return 'cert_lecciones';
}

/**
 * ¿El certificado pide esta lección? Con cert_lecciones en null cuenta la regla
 * de finalización: las obligatorias (con "porcentaje", ninguna en particular).
 */
export function certificadoPideLeccion(reglas, leccion) {
  const campo = campoCertificado(leccion?.tipo);
  if (!campo) return false;
  const lista = idsValidos(reglas?.[campo]);
  if (campo === 'cert_lecciones' && lista == null) {
    return (reglas?.regla_finalizacion || 'examen_final') !== 'porcentaje' && leccion.obligatoria !== false;
  }
  return (lista || []).includes(Number(leccion.id));
}

/**
 * Lo que cambia en las reglas para que el certificado pida (`pedir`) o deje de
 * pedir esta lección: { [campo]: lista }, o null si ya está así. Si
 * cert_lecciones es null ("las obligatorias"), se vuelve la lista de las
 * obligatorias de hoy (de `otras`, las demás lecciones del curso) con o sin
 * esta, igual que "Solo las que yo elija" en Reglas → Certificado.
 */
export function cambioRequisitoCertificado(reglas, leccion, pedir, otras = []) {
  const campo = campoCertificado(leccion?.tipo);
  if (!campo || leccion.id == null || certificadoPideLeccion(reglas, leccion) === !!pedir) return null;
  const id = Number(leccion.id);
  let lista = idsValidos(reglas?.[campo]);
  if (lista == null) {
    lista = campo === 'cert_lecciones'
      ? otras.filter((l) => l.tipo !== 'seccion' && l.tipo !== 'encuesta' && l.obligatoria !== false).map((l) => Number(l.id))
      : [];
  }
  lista = lista.filter((x) => x !== id);
  return { [campo]: pedir ? [...lista, id] : lista };
}

export const ORDENES_AVANCE = {
  libre: 'Libre: el alumno avanza en el orden que quiera',
  secuencial: 'En orden: cada lección se abre al terminar la anterior',
};

/** Texto corto del orden de avance para resúmenes y chips. */
export const textoOrdenAvance = (orden) => (orden === 'secuencial' ? 'Lecciones en orden' : 'Avance libre');

export const MODOS_ACCESO = {
  inmediato: 'Inmediato: al inscribirse o pagar entra al curso',
  grupo: 'Por grupo (generación): paga y aparta su lugar; el curso se abre en la fecha de inicio de su grupo',
};

export const REGLAS_FINALIZACION = {
  examen_final: 'Al aprobar el examen final (y completar las lecciones obligatorias)',
  lecciones: 'Al completar todas las lecciones obligatorias (sin examen final)',
  porcentaje: 'Al completar cierto porcentaje de las lecciones',
};

/** Reglas de todos los cursos: { [courseId]: reglas }. Vacío antes de la migración. */
export async function cargarReglasCursos() {
  try {
    const data = await traerTodo('curso_reglas', '*');
    return Object.fromEntries((data || []).map((r) => [Number(r.course_id), { ...REGLAS_BASE, ...r }]));
  } catch (error) {
    console.warn('No se pudieron cargar las reglas:', error.message);
    return {};
  }
}

export const reglasDe = (mapa, courseId) => mapa?.[Number(courseId)] || REGLAS_BASE;

export async function cargarReglasCurso(courseId) {
  const { data, error } = await supabase.from('curso_reglas').select('*').eq('course_id', Number(courseId)).maybeSingle();
  if (error) {
    if (esTablaFaltante(error)) return null;
    throw error;
  }
  return { ...REGLAS_BASE, ...(data || {}) };
}

export async function guardarReglasCurso(courseId, reglas) {
  const numero = (v) => {
    if (v === '' || v == null) return null;
    if (!Number.isInteger(Number(v)) || Number(v) < 1) throw new Error('El cupo y los días de acceso deben ser enteros mayores a cero.');
    return Number(v);
  };
  const porcentaje = Number(reglas.porcentaje_finalizacion ?? 100);
  if (!Number.isInteger(porcentaje) || porcentaje < 1 || porcentaje > 100) throw new Error('El porcentaje de finalización debe estar entre 1 y 100.');
  const prerrequisitos = [...new Set((reglas.prerrequisitos || []).map(Number))];
  const todas = await traerTodo('curso_reglas', 'course_id, prerrequisitos');
  const mapa = Object.fromEntries(todas.map((r) => [Number(r.course_id), r]));
  const llegaAlCurso = (id, visitados = new Set()) => {
    if (id === Number(courseId)) return true;
    if (visitados.has(id)) return false;
    visitados.add(id);
    return (mapa[id]?.prerrequisitos || []).some((otro) => llegaAlCurso(Number(otro), visitados));
  };
  if (prerrequisitos.some((id) => !Number.isFinite(id) || llegaAlCurso(id))) throw new Error('Los prerrequisitos crearían un ciclo entre cursos.');
  const fila = {
    course_id: Number(courseId),
    oculto_catalogo: !!reglas.oculto_catalogo,
    cupo: numero(reglas.cupo),
    requiere_solicitud: !!reglas.requiere_solicitud,
    dias_acceso: numero(reglas.dias_acceso),
    conservar_acceso: reglas.conservar_acceso !== false,
    prerrequisitos,
    regla_finalizacion: reglas.regla_finalizacion || 'examen_final',
    porcentaje_finalizacion: porcentaje,
    modo_acceso: reglas.modo_acceso === 'grupo' ? 'grupo' : 'inmediato',
    orden_avance: reglas.orden_avance === 'secuencial' ? 'secuencial' : 'libre',
    ...filaCertificado(reglas),
    actualizado_en: new Date().toISOString(),
  };
  // Columnas que llegan con migraciones posteriores. Si todavía no existen, el
  // valor por defecto se guarda sin ellas; otro valor necesita la migración.
  const opcionales = [
    { columnas: ['modo_acceso'], base: { modo_acceso: 'inmediato' }, aviso: 'Para el acceso por grupo falta correr en Supabase la migración acceso-por-grupo.sql.' },
    { columnas: ['orden_avance'], base: { orden_avance: 'libre' }, aviso: 'Para el avance en orden falta correr en Supabase la migración curso-avance.sql.' },
    // Los requisitos del certificado llegan juntos (certificados-requisitos.sql).
    { columnas: Object.keys(CERT_BASE), base: CERT_BASE, aviso: FALTA_MIGRACION_CERT },
  ];
  let { error } = await supabase.from('curso_reglas').upsert([fila], { onConflict: 'course_id' });
  for (let intento = 0; error && intento < opcionales.length; intento += 1) {
    const faltante = opcionales.find((o) => o.columnas.some((c) => c in fila && new RegExp(c).test(error.message || '')));
    // 42703 / PGRST204: la columna no existe (el mensaje la nombra).
    if (!faltante) break;
    if (faltante.columnas.some((c) => JSON.stringify(fila[c]) !== JSON.stringify(faltante.base[c]))) throw new Error(faltante.aviso);
    faltante.columnas.forEach((c) => { delete fila[c]; });
    ({ error } = await supabase.from('curso_reglas').upsert([fila], { onConflict: 'course_id' }));
  }
  if (error) throw error;
}

/**
 * Apertura del curso para el alumno (cursos por generación): { modo,
 * conGrupo, abreEn, abierto }. Sin la migración, como si fuera inmediato.
 */
export async function cargarMiApertura(courseId) {
  const { data, error } = await supabase.rpc('mi_apertura', { p_course: Number(courseId) });
  if (error || !data?.length) return { modo: 'inmediato', conGrupo: false, abreEn: null, abierto: true, abiertoDesde: null };
  const f = data[0];
  return {
    modo: f.modo,
    conGrupo: !!f.con_grupo,
    abreEn: f.abre_en ? new Date(f.abre_en) : null,
    abierto: f.abierto !== false,
    abiertoDesde: f.abierto_desde ? new Date(f.abierto_desde) : null,
  };
}

/** Lugares ocupados de los cursos con cupo: { [courseId]: inscritos }. */
export async function cargarLugaresOcupados() {
  const { data, error } = await supabase.rpc('lugares_ocupados');
  if (error) return {};
  return Object.fromEntries((data || []).map((f) => [Number(f.course_id), f.inscritos]));
}

/** Solicitudes de inscripción del alumno: { [courseId]: estado }. */
export async function cargarMisSolicitudes(userId) {
  const { data, error } = await supabase.from('solicitudes_inscripcion').select('course_id, estado').eq('user_id', userId);
  if (error) return {};
  return Object.fromEntries((data || []).map((s) => [Number(s.course_id), s.estado]));
}

export async function cargarSolicitudesPendientes() {
  const { data, error } = await supabase
    .from('solicitudes_inscripcion')
    .select('id, user_id, course_id, creada_en')
    .eq('estado', 'pendiente')
    .order('creada_en', { ascending: true });
  if (error) {
    if (esTablaFaltante(error)) return [];
    throw error;
  }
  // Las de alumnos que ya quedaron inscritos por otra vía no se muestran
  // (el servidor ya las marca como aprobadas al inscribir; esto cubre las viejas).
  const pendientes = data || [];
  if (!pendientes.length) return pendientes;
  const { data: inscritas, error: errInscritas } = await supabase
    .from('inscripciones')
    .select('user_id, course_id')
    .in('user_id', [...new Set(pendientes.map((s) => s.user_id))]);
  if (errInscritas) return pendientes;
  const ya = new Set((inscritas || []).map((i) => `${i.user_id}:${Number(i.course_id)}`));
  return pendientes.filter((s) => !ya.has(`${s.user_id}:${Number(s.course_id)}`));
}

/** Fecha en que vence el acceso de una inscripción, o null si no vence. */
export function venceAcceso(reglas, inscritoEn) {
  if (!reglas?.dias_acceso || !inscritoEn) return null;
  const fecha = new Date(inscritoEn);
  fecha.setDate(fecha.getDate() + Number(reglas.dias_acceso));
  return fecha;
}

/**
 * Si el curso ya está terminado según su regla. `avance` es el % de lecciones
 * completadas; `leccionesCompletas` si están todas las obligatorias.
 */
// Un curso con la regla "examen final" pero SIN preguntas del examen antiguo
// (5 dic: Entrenamiento Introductorio de Bolivia) se termina con las lecciones:
// si no, el alumno veía un "Examen final" vacío con candado y nunca le salía
// "Obtener mi certificado". Lo mismo hace el servidor (certificado-emitir.js).
export function reglasEfectivas(reglas, preguntasExamenFinal = 0) {
  if (preguntasExamenFinal > 0 || (reglas?.regla_finalizacion || 'examen_final') !== 'examen_final') return reglas;
  return { ...reglas, regla_finalizacion: 'lecciones' };
}

export function cursoTerminado(reglas, { leccionesCompletas, porcentajeLecciones }) {
  if (reglas.regla_finalizacion === 'lecciones') return leccionesCompletas;
  if (reglas.regla_finalizacion === 'porcentaje') return porcentajeLecciones >= (reglas.porcentaje_finalizacion ?? 100);
  return false;
}
