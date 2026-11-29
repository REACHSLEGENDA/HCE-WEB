// Lógica de exámenes y encuestas sin dependencias (se prueba fuera del
// navegador): preguntas de emparejar, orden aleatorio de las respuestas y qué
// ve el alumno al terminar.
//
// La calificación vive en netlify/functions/evaluacion-enviar.js. Lo que aquí
// se repite de ella (finalizacionDe) debe quedar igual en los dos lados.

export const TIPOS_CON_CLAVE = ['opcion', 'multiple', 'emparejar'];
export const MIN_PARES = 2;
export const MAX_PARES = 10;
export const MOSTRAR_CORRECTAS = ['nunca', 'siempre', 'al_aprobar'];

/** Mezcla una copia (Fisher-Yates). `azar` se puede fijar en las pruebas. */
export function barajar(lista, azar = Math.random) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// ---- Emparejar ----------------------------------------------------------------

/** Columnas guardadas en `opciones`: { izquierda: [...], derecha: [...] }. */
export function columnasEmparejar(opciones) {
  const o = opciones && typeof opciones === 'object' && !Array.isArray(opciones) ? opciones : {};
  return {
    izquierda: Array.isArray(o.izquierda) ? o.izquierda.map(String) : [],
    derecha: Array.isArray(o.derecha) ? o.derecha.map(String) : [],
  };
}

/** Pares que ve el administrador, a partir de lo guardado y su clave. */
export function paresDesdeGuardado(opciones, correctas = []) {
  const { izquierda, derecha } = columnasEmparejar(opciones);
  return izquierda.map((texto, i) => ({ izquierda: texto, derecha: derecha[Number(correctas[i])] ?? '' }));
}

const normal = (t) => String(t ?? '').trim().toLocaleLowerCase('es');

/** Texto del error si los pares no se pueden guardar; '' si están bien. */
export function validarPares(pares) {
  const lista = Array.isArray(pares) ? pares : [];
  if (lista.length < MIN_PARES) return `Pon al menos ${MIN_PARES} pares.`;
  if (lista.length > MAX_PARES) return `Son ${MAX_PARES} pares como máximo.`;
  if (lista.some((p) => !String(p.izquierda ?? '').trim() || !String(p.derecha ?? '').trim())) return 'Hay pares incompletos: llena las dos columnas o quita el par.';
  if (new Set(lista.map((p) => normal(p.izquierda))).size !== lista.length) return 'Hay elementos repetidos en la columna izquierda.';
  if (new Set(lista.map((p) => normal(p.derecha))).size !== lista.length) return 'Hay elementos repetidos en la columna derecha.';
  return '';
}

/**
 * Lo que se guarda de una pregunta de emparejar: la columna derecha revuelta
 * (para no revelar la respuesta) y la clave, donde correctas[i] es el índice
 * en `derecha` que corresponde a izquierda[i].
 *
 * Si la columna derecha tiene los mismos textos que antes, se conserva su
 * orden: así no cambia la pregunta (ni se pierden borradores) al editar solo
 * el texto o los puntos.
 */
export function prepararEmparejar(pares, derechaAnterior = null, azar = Math.random) {
  const izquierda = pares.map((p) => String(p.izquierda).trim());
  const textos = pares.map((p) => String(p.derecha).trim());
  const ordenados = (l) => [...l].sort().join('\u0000');
  let derecha = Array.isArray(derechaAnterior) && derechaAnterior.length === textos.length && ordenados(derechaAnterior) === ordenados(textos)
    ? [...derechaAnterior]
    : barajar(textos, azar);
  // En el mismo orden que la izquierda regalaría la respuesta.
  if (textos.length > 1 && derecha.every((t, i) => t === textos[i])) derecha = [...derecha.slice(1), derecha[0]];
  return { opciones: { izquierda, derecha }, correctas: textos.map((t) => derecha.indexOf(t)) };
}

// ---- Respuestas en orden aleatorio -----------------------------------------------

/** Cuántas opciones se pueden revolver en la pregunta (0 si ninguna). */
export function opcionesRevolvibles(pregunta) {
  if (['opcion', 'multiple'].includes(pregunta.tipo)) return Array.isArray(pregunta.opciones) ? pregunta.opciones.length : 0;
  if (pregunta.tipo === 'emparejar') return columnasEmparejar(pregunta.opciones).derecha.length;
  return 0;
}

/**
 * Orden en que se muestran las opciones de cada pregunta en un intento:
 * { [preguntaId]: [índice original en la posición 0, en la 1, ...] }.
 * Las respuestas se siguen guardando y enviando con el índice ORIGINAL.
 */
export function ordenarOpciones(preguntas, azar = Math.random) {
  const orden = {};
  for (const p of preguntas) {
    const n = opcionesRevolvibles(p);
    if (n > 1) orden[p.id] = barajar([...Array(n).keys()], azar);
  }
  return orden;
}

/** Índices originales en el orden en que se muestran. */
export function indicesVisibles(pregunta, ordenOpciones) {
  const n = opcionesRevolvibles(pregunta) || (Array.isArray(pregunta.opciones) ? pregunta.opciones.length : 0);
  const orden = ordenOpciones?.[pregunta.id];
  return esPermutacion(orden, n) ? orden : [...Array(n).keys()];
}

export function esPermutacion(lista, n) {
  return Array.isArray(lista) && lista.length === n && new Set(lista).size === n
    && lista.every((x) => Number.isInteger(x) && x >= 0 && x < n);
}

// ---- Qué ve el alumno al terminar -------------------------------------------------

/**
 * Opciones de finalización de una fila de evaluacion_config. Antes de
 * evaluaciones-mejoras.sql no existen las columnas nuevas: "mostrar qué
 * contestó bien" (mostrar_respuestas) equivale a marcas = sí y correctas =
 * siempre.
 */
export function finalizacionDe(fila = {}) {
  const f = fila || {};
  const legado = f.mostrar_respuestas === true;
  return {
    mostrar_calificacion: typeof f.mostrar_calificacion === 'boolean' ? f.mostrar_calificacion : true,
    // Cuántas contestó bien ("17 de 20"). Antes de evaluaciones-aciertos.sql iba
    // junto con la calificación.
    mostrar_aciertos: typeof f.mostrar_aciertos === 'boolean' ? f.mostrar_aciertos
      : (typeof f.mostrar_calificacion === 'boolean' ? f.mostrar_calificacion : true),
    mostrar_marcas: typeof f.mostrar_marcas === 'boolean' ? f.mostrar_marcas : legado,
    mostrar_correctas: MOSTRAR_CORRECTAS.includes(f.mostrar_correctas) ? f.mostrar_correctas : (legado ? 'siempre' : 'nunca'),
    aleatorio_opciones: f.aleatorio_opciones === true,
  };
}

/** Si la fila ya tiene las columnas de evaluaciones-mejoras.sql (null si no hay fila). */
export const tieneMejoras = (fila) => (fila ? 'mostrar_marcas' in fila : null);

/** Si la fila ya tiene las columnas de evaluaciones-extras.sql (null si no hay fila). */
export const tieneExtras = (fila) => (fila ? 'mensaje_aprobado' in fila : null);

export const esColumnaFaltante = (error) => ['42703', 'PGRST204'].includes(error?.code);

// ---- Reacomodar las opciones de respuesta ----------------------------------------

/** Copia de `lista` con el elemento de `desde` movido a `hasta`. */
export function moverEnLista(lista, desde, hasta) {
  const copia = [...lista];
  if (desde < 0 || desde >= copia.length || hasta < 0 || hasta >= copia.length || desde === hasta) return copia;
  const [movido] = copia.splice(desde, 1);
  copia.splice(hasta, 0, movido);
  return copia;
}

/**
 * Mueve una opción de lugar y recorre los índices de las respuestas correctas
 * para que sigan apuntando a la MISMA opción (no al mismo lugar).
 */
export function moverOpcion(opciones, correctas, desde, hasta) {
  const n = Array.isArray(opciones) ? opciones.length : 0;
  const posiciones = moverEnLista([...Array(n).keys()], desde, hasta);
  // posiciones[nuevo] = índice anterior; se invierte para traducir la clave.
  const nuevoDe = new Map(posiciones.map((anterior, nuevo) => [anterior, nuevo]));
  return {
    opciones: posiciones.map((anterior) => opciones[anterior]),
    correctas: (correctas || []).map((c) => (nuevoDe.has(c) ? nuevoDe.get(c) : c)),
  };
}

/** Lo mismo para una pregunta de repaso, que guarda una sola `correcta`. */
export function moverOpcionRepaso(pregunta, desde, hasta) {
  const { opciones, correctas } = moverOpcion(pregunta.opciones || [], [Number(pregunta.correcta) || 0], desde, hasta);
  return { ...pregunta, opciones, correcta: correctas[0] };
}

// ---- Fechas de apertura y cierre (igual que evaluacion-enviar.js) -----------------

// Quien empezó antes del cierre tiene estos minutos para enviar (se le cae el
// internet, termina la última pregunta…).
export const GRACIA_CIERRE_MIN = 10;

const instante = (v) => {
  if (!v) return null;
  const t = new Date(v).getTime();
  return Number.isFinite(t) ? t : null;
};

/**
 * 'por-abrir' antes de abre_en, 'cerrada' después de cierra_en, 'abierta' en
 * medio o sin fechas. Sin las columnas (migración sin correr) siempre está abierta.
 */
export function estadoFechas(config, ahora = Date.now()) {
  const abre = instante(config?.abre_en);
  const cierra = instante(config?.cierra_en);
  const estado = abre != null && ahora < abre ? 'por-abrir' : cierra != null && ahora >= cierra ? 'cerrada' : 'abierta';
  return { estado, abre: abre != null ? new Date(abre) : null, cierra: cierra != null ? new Date(cierra) : null };
}

/** "1 de diciembre de 2026, 08:00" en la zona del navegador. */
export const textoFechaHora = (fecha) => new Date(fecha).toLocaleString('es-MX', {
  day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

/** ISO -> valor de <input type="datetime-local"> en la hora local. */
export function aFechaLocal(iso) {
  const t = instante(iso);
  if (t == null) return '';
  const d = new Date(t);
  const dos = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

/** Valor de <input type="datetime-local"> (hora local) -> ISO, o null. */
export function deFechaLocal(valor) {
  if (!valor) return null;
  const t = new Date(valor).getTime();
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

// ---- Testimonios desde la encuesta de satisfacción --------------------------------

// Copia de los ids de FORUM_CATEGORIES (src/pages/Comunidad.jsx) que se
// muestran en el foro. Si allá se agrega o archiva una, actualizar aquí.
export const CATEGORIAS_TESTIMONIO = [
  { id: 'Paris Diploma ECMO', etiqueta: 'Paris International Diploma in ECMO' },
  { id: 'ECMO Nursing Care', etiqueta: 'ECMO Nursing Care' },
  { id: 'ECMO SIM', etiqueta: 'Simulador ECMO SIM' },
  { id: 'Experiencia Docente', etiqueta: 'Docentes, Conferencias y Entrenamiento In Situ' },
  { id: 'Webinars portal', etiqueta: 'Webinars portal' },
];

export const ROLES_TESTIMONIO = ['testimonio_comentario', 'testimonio_permiso'];

/** Las dos preguntas que se agregan al final de la encuesta. */
export const PREGUNTAS_TESTIMONIO = [
  { rol: 'testimonio_comentario', tipo: 'abierta', texto: 'Tu comentario sobre el curso', opciones: [], correctas: [], puntos: 1, obligatoria: false, explicacion: '' },
  { rol: 'testimonio_permiso', tipo: 'opcion', texto: '¿Nos permites publicarlo en la Comunidad de HCE?', opciones: ['Sí', 'No'], correctas: [], puntos: 1, obligatoria: false, explicacion: '' },
];

/** Si el texto de una opción es un "sí" (con o sin acento). */
export const esSi = (texto) => /^s[ií](?![\p{L}\p{N}])/iu.test(String(texto ?? '').trim());
