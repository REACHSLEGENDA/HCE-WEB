// Lecciones de los cursos: carga, avance y archivos privados.
//
// Un curso sin lecciones registradas (o antes de correr la migración) se sigue
// tomando como antes: una sola clase con el video del curso. Así ningún curso
// deja de funcionar mientras se le arman sus lecciones.

import { supabase } from './supabase';
import { esTablaFaltante } from './cursos';
import { registrarDescarga } from './actividad';

export const TIPOS_LECCION = {
  video: 'Video',
  pdf: 'Documento PDF',
  texto: 'Lectura',
  tarea: 'Tarea',
  web: 'Página web',
  examen: 'Examen',
  encuesta: 'Encuesta',
  sesion: 'Sesión en vivo',
  seccion: 'Sección',
};

// Una sección es solo un título que agrupa lecciones en el temario ("Módulo I").
// No tiene contenido ni avance: no cuenta en el progreso ni en los reportes.
export const esSeccion = (leccion) => leccion?.tipo === 'seccion';
export const leccionesConContenido = (lista) => lista.filter((l) => !esSeccion(l));

// Exámenes, encuestas y sesiones en vivo solo los completa el servidor.
export const TIPOS_DEL_SERVIDOR = ['examen', 'encuesta', 'sesion'];

// `enlace` llega con lms-enlaces.sql (videos de Vimeo u otras plataformas y
// páginas web). Antes de correrla se cargan las columnas de siempre.
const COLUMNAS_CONTENIDO = 'leccion_id, youtube_video_id, archivo_path, texto';

export const falta = (error, codigo) => error?.code === codigo || (codigo === '42703' && /enlace/.test(error?.message || ''));

export async function cargarContenidos(ids) {
  if (!ids.length) return { data: [], error: null };
  const consulta = (columnas) => supabase.from('leccion_contenido').select(columnas).in('leccion_id', ids);
  // `fuentes` y `repaso` (preguntas al final) llegan con leccion-repaso-fuentes.sql.
  const completa = await consulta(`${COLUMNAS_CONTENIDO}, enlace, fuentes, repaso`);
  if (!completa.error || !(falta(completa.error, '42703') || faltaRepaso(completa.error))) return completa;
  const res = await consulta(`${COLUMNAS_CONTENIDO}, enlace`);
  return falta(res.error, '42703') ? consulta(COLUMNAS_CONTENIDO) : res;
}

/** Las columnas `fuentes` / `repaso` todavía no existen (falta correr leccion-repaso-fuentes.sql). */
export const faltaRepaso = (error) => ['42703', 'PGRST204'].includes(error?.code) && /repaso|fuentes/.test(error?.message || '');

/** Lecciones que llevan fuentes y preguntas de repaso al final (los PDF son artículos). */
export const TIPOS_CON_REPASO = ['texto', 'web', 'pdf'];

/** Preguntas de repaso válidas: con texto, al menos dos opciones y una correcta. */
export const repasoValido = (lista) => (Array.isArray(lista) ? lista : [])
  .map((p) => {
    // Las opciones vacías se quitan; la correcta se recorre con ellas.
    const crudas = (Array.isArray(p?.opciones) ? p.opciones : []).map((o) => String(o || '').trim());
    const correcta = Number(p?.correcta) || 0;
    return {
      pregunta: String(p?.pregunta || '').trim(),
      opciones: crudas.filter(Boolean),
      correcta: crudas[correcta] ? crudas.slice(0, correcta).filter(Boolean).length : -1,
      explicacion: String(p?.explicacion || '').trim(),
    };
  })
  .filter((p) => p.pregunta && p.opciones.length >= 2 && p.correcta >= 0);

/** Qué le falta a una pregunta de repaso escrita a medias ('' si todo está bien). */
export function problemaRepaso(lista) {
  const preguntas = Array.isArray(lista) ? lista : [];
  for (let i = 0; i < preguntas.length; i += 1) {
    const p = preguntas[i] || {};
    const opciones = (p.opciones || []).map((o) => String(o || '').trim());
    const tieneAlgo = String(p.pregunta || '').trim() || opciones.some(Boolean) || String(p.explicacion || '').trim();
    if (!tieneAlgo) continue;
    const n = i + 1;
    if (!String(p.pregunta || '').trim()) return `Escribe el texto de la pregunta de repaso ${n} (o quítala).`;
    if (opciones.filter(Boolean).length < 2) return `La pregunta de repaso ${n} necesita al menos dos opciones.`;
    if (!opciones[p.correcta]) return `Marca cuál es la respuesta correcta de la pregunta de repaso ${n}.`;
  }
  return '';
}

/** El video de una lección: YouTube va en su columna de siempre; lo demás, en `enlace`. */
export const videoDeLeccion = (contenido) => contenido?.enlace || contenido?.youtube_video_id || '';

// Se considera vista una lección de video a partir de aquí, igual que el curso
// completo antes de las lecciones.
export const UMBRAL_VIDEO = 90;

/** La clase única de un curso sin lecciones: su video de siempre. */
export function leccionImplicita(curso, video) {
  return {
    id: 'unica',
    implicita: true,
    course_id: curso.id,
    orden: 1,
    titulo: curso.title,
    tipo: 'video',
    obligatoria: true,
    contenido: { youtube_video_id: video || '' },
  };
}

/**
 * Lecciones del curso con su contenido. `null` si la tabla aún no existe.
 * El contenido solo llega si el alumno está inscrito (lo filtra la base).
 */
/** La lección está publicada (las que no tienen la columna, también). */
export const estaPublicada = (leccion) => leccion?.publicada !== false;

export async function cargarLecciones(courseId, { incluirNoPublicadas = false } = {}) {
  // `*` para no depender de lecciones-publicar.sql: sin la columna, todas cuentan como publicadas.
  const { data: todas, error } = await supabase
    .from('curso_lecciones')
    .select('*')
    .eq('course_id', Number(courseId))
    .order('orden', { ascending: true })
    .order('id', { ascending: true });

  if (error) {
    if (esTablaFaltante(error)) return null;
    throw error;
  }
  // Las despublicadas no las ve el alumno (el administrador sí, marcadas).
  const data = (todas || []).filter((l) => incluirNoPublicadas || estaPublicada(l));
  if (!data.length) return [];

  const { data: contenidos, error: errContenido } = await cargarContenidos(data.map((l) => l.id));
  if (errContenido && !esTablaFaltante(errContenido)) throw errContenido;

  const porLeccion = new Map((contenidos || []).map((c) => [c.leccion_id, c]));
  return data.map((l) => ({ ...l, contenido: porLeccion.get(l.id) || {} }));
}

/** Avance del alumno en cada lección: { [leccion_id]: { porcentaje, completada } } */
export async function cargarProgresoLecciones(userId, courseId) {
  const { data, error } = await supabase
    .from('leccion_progreso')
    .select('leccion_id, porcentaje, completada')
    .eq('user_id', userId)
    .eq('course_id', Number(courseId));
  if (error) {
    if (esTablaFaltante(error)) return {};
    throw error;
  }
  return Object.fromEntries((data || []).map((f) => [f.leccion_id, { porcentaje: f.porcentaje, completada: f.completada }]));
}

export async function guardarProgresoLeccion({ userId, courseId, leccionId, porcentaje, completada }) {
  const { error } = await supabase.from('leccion_progreso').upsert(
    [{ user_id: userId, course_id: Number(courseId), leccion_id: leccionId, porcentaje, completada }],
    { onConflict: 'user_id,leccion_id' }
  );
  if (error && !esTablaFaltante(error)) throw error;
}

/**
 * Avance del curso completo, de 0 a 100: el promedio de sus lecciones
 * obligatorias. Un video cuenta por lo que se ha visto; el resto, entero o
 * nada. Con una sola clase de video equivale al avance del video, como antes.
 */
export function avanceDelCurso(lecciones, progreso, porcentajeImplicito = 0) {
  const obligatorias = leccionesConContenido(lecciones).filter((l) => l.obligatoria !== false);
  if (!obligatorias.length) return 0;

  const suma = obligatorias.reduce((total, l) => {
    if (l.implicita) return total + Math.min(100, porcentajeImplicito);
    const p = progreso[l.id];
    if (p?.completada) return total + 100;
    return total + (l.tipo === 'video' ? Math.min(100, p?.porcentaje || 0) : 0);
  }, 0);
  return Math.round(suma / obligatorias.length);
}

export function leccionesCompletas(lecciones, progreso, porcentajeImplicito = 0) {
  return leccionesConContenido(lecciones)
    .filter((l) => l.obligatoria !== false)
    .every((l) => (l.implicita ? porcentajeImplicito >= UMBRAL_VIDEO : progreso[l.id]?.completada));
}

/**
 * Lecciones que el alumno todavía no puede abrir: Set de ids. Solo aplica con
 * el orden 'secuencial' (regla orden_avance, supabase/curso-avance.sql): una
 * lección se abre al terminar las lecciones obligatorias anteriores. Las
 * secciones son solo títulos y no cuentan; una lección opcional puede quedar
 * bloqueada, pero no bloquea a las que siguen. Con 'libre' no bloquea nada.
 */
export function leccionesBloqueadas(lecciones, progreso, ordenAvance, porcentajeImplicito = 0) {
  const bloqueadas = new Set();
  if (ordenAvance !== 'secuencial') return bloqueadas;
  let faltaAlgo = false;
  leccionesConContenido(lecciones || []).forEach((l) => {
    if (faltaAlgo) bloqueadas.add(l.id);
    const hecha = l.implicita ? porcentajeImplicito >= UMBRAL_VIDEO : !!progreso?.[l.id]?.completada;
    if (l.obligatoria !== false && !hecha) faltaAlgo = true;
  });
  return bloqueadas;
}

/**
 * Lecciones obligatorias sin completar que van antes de hastaId (o todas, si
 * no se da): lo que el alumno tiene que terminar para abrirla. Para el aviso
 * "Lo que te falta" del aula (AvisoFaltantes.jsx).
 */
export function pendientesAntes(lecciones, progreso, hastaId = null, porcentajeImplicito = 0) {
  const pendientes = [];
  for (const l of leccionesConContenido(lecciones || [])) {
    if (hastaId != null && l.id === hastaId) break;
    const hecha = l.implicita ? porcentajeImplicito >= UMBRAL_VIDEO : !!progreso?.[l.id]?.completada;
    if (l.obligatoria !== false && !hecha) pendientes.push(l);
  }
  return pendientes;
}

// Enlace temporal (una hora) a un archivo privado. Solo lo obtiene quien tiene
// permiso según las políticas del bucket.
export async function enlaceTemporal(bucket, ruta) {
  if (!ruta) return null;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(ruta, 60 * 60);
  if (error) throw error;
  return data?.signedUrl || null;
}

/** Nombre de archivo seguro para descargar ("Artículo: ECMO/VA" -> "Artículo ECMO VA.pdf"). */
export const nombreDescarga = (titulo, extension = 'pdf') => {
  const base = String(titulo || 'documento').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'documento';
  return new RegExp(`\\.${extension}$`, 'i').test(base) ? base : `${base}.${extension}`;
};

// Igual que enlaceTemporal, pero el navegador lo descarga en vez de abrirlo.
export async function enlaceTemporalDescarga(bucket, ruta, nombre) {
  if (!ruta) return null;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(ruta, 60 * 60, { download: nombre || true });
  if (error) throw error;
  return data?.signedUrl || null;
}

// ---- Tareas -------------------------------------------------------------------

export async function cargarEntregas(userId, leccionId) {
  const { data, error } = await supabase
    .from('tarea_entregas')
    .select('id, texto, archivo_path, estado, comentario, revisada_en, creada_en')
    .eq('user_id', userId)
    .eq('leccion_id', leccionId)
    .order('creada_en', { ascending: false });
  if (error) {
    if (esTablaFaltante(error)) return [];
    throw error;
  }
  return data || [];
}

export async function entregarTarea({ userId, courseId, leccionId, texto, archivo }) {
  let archivoPath = null;
  if (archivo) {
    const limpio = archivo.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    archivoPath = `${courseId}/${userId}/${leccionId}_${Date.now()}_${limpio}`;
    const { error: errSubida } = await supabase.storage.from('tareas').upload(archivoPath, archivo);
    if (errSubida) throw errSubida;
  }

  const { error } = await supabase.from('tarea_entregas').insert([{
    user_id: userId,
    course_id: Number(courseId),
    leccion_id: leccionId,
    texto: texto?.trim() || null,
    archivo_path: archivoPath,
  }]);
  if (error) throw error;
}

// ---- Biblioteca del curso -------------------------------------------------------

export const BUCKET_BIBLIOTECA = 'curso-biblioteca';

/** Archivos del curso que ve el usuario (al alumno solo le llegan los compartidos). */
export async function cargarBiblioteca(courseId) {
  const { data, error } = await supabase
    .from('curso_archivos')
    .select('id, course_id, leccion_id, nombre, ruta, tamano, tipo, etiquetas, compartido, subido_en')
    .eq('course_id', Number(courseId))
    .order('subido_en', { ascending: false });
  if (error) {
    if (esTablaFaltante(error)) return null;
    throw error;
  }
  return data || [];
}

export function formatoTamano(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatoArchivo(archivo) {
  const ext = String(archivo.nombre || '').split('.').pop();
  return ext && ext !== archivo.nombre ? ext.toUpperCase().slice(0, 5) : 'ARCHIVO';
}

/** Abre (o descarga) un archivo de la biblioteca con un enlace que caduca en una hora. */
export async function abrirArchivoBiblioteca(archivo, { descargar = false } = {}) {
  // La pestaña se abre en el mismo clic: si se abriera después de esperar el
  // enlace, el navegador la bloquearía como ventana emergente.
  const pestana = window.open('', '_blank');
  if (pestana) pestana.opener = null;
  try {
    const { data, error } = await supabase.storage
      .from(BUCKET_BIBLIOTECA)
      .createSignedUrl(archivo.ruta, 60 * 60, descargar ? { download: archivo.nombre } : undefined);
    if (error) throw error;
    if (pestana) pestana.location.href = data.signedUrl;
    else window.location.href = data.signedUrl;
    void registrarDescarga(archivo);
  } catch (err) {
    pestana?.close();
    throw err;
  }
}
