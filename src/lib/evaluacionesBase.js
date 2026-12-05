// Constantes de exámenes y encuestas, sin dependencias (se usan también en
// cálculos que se prueban fuera del navegador).

export const TIPOS_PREGUNTA = {
  opcion: 'Opción única',
  multiple: 'Varias correctas',
  escala: 'Escala 1 a 5',
  escala10: 'Escala 0 a 10',
  abierta: 'Respuesta abierta',
};

export const ESCALA_BASE = ['Muy mal', 'Mal', 'Neutral', 'Bien', 'Muy bien'];

// Escala 0 a 10 (tipo NPS). En `opciones` se guardan solo las etiquetas de los
// dos extremos: [la del 0, la del 10]. Una vacía no se muestra.
export const ESCALA10_BASE = ['Nada probable', 'Totalmente probable'];
export const ESCALA10_MAX_ETIQUETA = 60;

/** [etiqueta del 0, etiqueta del 10]. Sin las dos guardadas, las de siempre. */
export function etiquetasEscala10(opciones) {
  if (!Array.isArray(opciones) || opciones.length !== 2) return [...ESCALA10_BASE];
  return opciones.map((o) => String(o ?? '').trim());
}

/** Si `valor` es una respuesta válida de la escala 0 a 10 (entero de 0 a 10). */
export const esValorEscala10 = (valor) => Number.isInteger(valor) && valor >= 0 && valor <= 10;
