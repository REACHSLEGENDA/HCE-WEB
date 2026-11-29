// Reglas del aula que no dependen de React: qué lecciones se marcan solas,
// cuánto tiempo hace falta, cuándo preguntar antes de pasar a la siguiente y
// en qué lecciones van "Mis notas" y "Dudas / comentarios".

/** Lecciones que se marcan completadas solas tras un rato en ellas. */
export const TIPOS_AUTOCOMPLETAR = ['texto', 'pdf', 'web'];

/** Lecciones de contenido: llevan "Mis notas" y "Dudas / comentarios". */
export const TIPOS_CON_NOTAS = ['video', 'texto', 'pdf', 'web', 'tarea', 'sesion'];

/** Las notas y dudas no van en exámenes ni encuestas (sí en la clase única de video). */
export const llevaNotasYDudas = (leccion) => !leccion || !!leccion.implicita || TIPOS_CON_NOTAS.includes(leccion.tipo);

// Palabras por minuto al leer un texto médico con calma.
const PALABRAS_POR_MINUTO = 200;
export const MINIMO_LECTURA = 30;
export const MAXIMO_LECTURA = 180;
export const TIEMPO_PDF_WEB = 60;

/** Palabras de una lectura, sin las marcas del editor (**, #, {rojo}, enlaces). */
export function contarPalabras(texto) {
  const limpio = String(texto || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{\/?[a-z]+\}/gi, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#*_>`-]+/g, ' ');
  return (limpio.match(/[\p{L}\p{N}]+/gu) || []).length;
}

/**
 * Segundos que el alumno debe pasar en la lección (con la pestaña visible)
 * para que cuente como completada. `null` si la lección no se marca sola.
 * Lectura: según el largo (mínimo 30 s, máximo 3 min). PDF y web: 60 s.
 */
export function segundosParaCompletar(leccion) {
  if (!leccion || leccion.implicita) return null;
  if (leccion.tipo === 'texto') {
    const segundos = Math.round((contarPalabras(leccion.contenido?.texto) / PALABRAS_POR_MINUTO) * 60);
    return Math.min(MAXIMO_LECTURA, Math.max(MINIMO_LECTURA, segundos));
  }
  if (leccion.tipo === 'pdf' || leccion.tipo === 'web') return TIEMPO_PDF_WEB;
  return null;
}

/** "1:05" para mostrar cuánto falta. */
export function formatoCuenta(segundos) {
  const s = Math.max(0, Math.ceil(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Qué pasa al tocar "Siguiente":
 *  - 'ir': se pasa sin preguntar.
 *  - 'preguntar': la lección actual se puede marcar y no está completada;
 *    se ofrece "Marcar y seguir" o "Seguir sin marcar".
 *  - 'marcar': curso en orden y la siguiente se abre al marcar la actual;
 *    solo se ofrece "Marcar y seguir".
 *  - 'bloqueada': la siguiente sigue cerrada por otra lección pendiente.
 * El administrador (o quien no puede marcar la lección) nunca ve la pregunta.
 */
export function accionAlAvanzar({ hecha, marcable, siguienteBloqueada = false, seAbreAlMarcar = false }) {
  const puedePreguntar = marcable && !hecha;
  if (siguienteBloqueada) return puedePreguntar && seAbreAlMarcar ? 'marcar' : 'bloqueada';
  return puedePreguntar ? 'preguntar' : 'ir';
}
