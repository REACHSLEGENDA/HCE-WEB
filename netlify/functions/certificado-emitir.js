// Emisión de certificados, del lado del servidor.
//
// Antes el navegador del alumno escribía su propio certificado en la tabla
// `certificates` (folio, calificación, vigencia): bastaba con editar una
// petición para tener el certificado de un curso sin terminarlo. Ahora solo
// esta función lo crea, después de revisar que el alumno cumplió el curso.
//
// La imagen la sigue dibujando el navegador (canvas con el nombre del alumno)
// y la sube a su carpeta del bucket 'certificates'; luego llama a `imagen`
// para ligarla al certificado.
//
// Acciones:
//   emitir  { courseId }                     el alumno pide su certificado
//   emitir  { courseId, userId, score? }     un administrador lo emite a mano
//   imagen  { certificadoId, ruta }          liga la imagen subida al certificado
//   requisitos { courseId }                  qué pide el certificado y qué le falta al alumno
//
// Si el alumno no cumple, `emitir` responde 409 con `error` (todo lo que le
// falta, en frases), `estado` (el primero) y `faltantes` [{ estado, mensaje }].
// Un curso que no entrega certificado responde 409 con estado 'sin-certificado'.

import { admin, usuarioDesdeToken, adminDesdeToken, cuentaHabilitada, accesoVigente, esEsquemaFaltante, registrarAccionAdmin, json, isConfigured as supabaseListo } from './_supabase.js';
import { traerTodo } from './_consultas.js';
import { enviarCorreoCertificado } from './_correoCertificado.js';

const BUCKET = 'certificates';
// Igual que UMBRAL_VIDEO de src/lib/lecciones.js.
const UMBRAL_VIDEO = 90;
const COLUMNAS = 'id, folio, score, vigente_hasta, pdf_url, course_id, user_id';
const COLUMNAS_SIN_VIGENCIA = 'id, folio, score, pdf_url, course_id, user_id';

// Antes de lms-estructura.sql no existe `vigente_hasta`: se trabaja sin ella.
const faltaVigencia = (error) => error && (error.code === '42703' || /vigente_hasta/.test(error.message || ''));

async function certificadoExistente(db, userId, courseId) {
  let res = await db.from('certificates').select(COLUMNAS)
    .eq('user_id', userId).eq('course_id', courseId)
    .order('created_at', { ascending: false }).limit(1);
  if (faltaVigencia(res.error)) {
    res = await db.from('certificates').select(COLUMNAS_SIN_VIGENCIA)
      .eq('user_id', userId).eq('course_id', courseId)
      .order('created_at', { ascending: false }).limit(1);
  }
  if (res.error) throw new Error(res.error.message);
  const fila = res.data?.[0];
  return fila ? { vigente_hasta: null, ...fila } : null;
}

async function cargarCurso(db, courseId) {
  let res = await db.from('courses').select('id, title, vigencia_meses').eq('id', courseId).maybeSingle();
  if (res.error && res.error.code === '42703') {
    res = await db.from('courses').select('id, title').eq('id', courseId).maybeSingle();
  }
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

const folioAlAzar = () => `FOL-${Math.floor(100000 + Math.random() * 900000)}`;

// Folio que todavía nadie tiene.
async function folioLibre(db) {
  for (let i = 0; i < 10; i++) {
    const folio = folioAlAzar();
    const { data, error } = await db.from('certificates').select('id').eq('folio', folio).limit(1);
    if (error) throw new Error(error.message);
    if (!data?.length) return folio;
  }
  throw new Error('No se pudo generar un folio. Intenta de nuevo.');
}

// Mismo cálculo que hacía el aula: hoy más los meses de vigencia del curso.
function vigenciaDesdeHoy(meses) {
  if (!meses) return null;
  const fecha = new Date();
  fecha.setMonth(fecha.getMonth() + Number(meses));
  return fecha.toISOString();
}

/**
 * Crea el certificado (folio único, vigencia del curso, imagen pendiente) y
 * deja el evento para las métricas. Si otro proceso alcanza a tomar el mismo
 * folio entre la revisión y la inserción, se intenta con otro.
 *
 * Con `avisarPorCorreo`, el alumno recibe su certificado por correo como
 * respaldo (_correoCertificado.js; los webinars no). Solo cuando esta llamada
 * insertó el certificado: si ya existía, no se repite.
 */
async function crearCertificado(db, { userId, curso, score, registrarEvento, emitidoPor, avisarPorCorreo = false, correoRespaldo = null }) {
  const vigenteHasta = vigenciaDesdeHoy(curso.vigencia_meses);
  let ultimoError = null;

  for (let intento = 0; intento < 3; intento++) {
    const folio = await folioLibre(db);
    // `pdf_url` es obligatoria en la tabla: queda vacía hasta que el
    // navegador sube la imagen y llama a `imagen`.
    const registro = { user_id: userId, course_id: curso.id, pdf_url: '', folio, score };

    let res = await db.from('certificates')
      .insert([vigenteHasta ? { ...registro, vigente_hasta: vigenteHasta } : registro])
      .select(COLUMNAS).single();
    if (faltaVigencia(res.error)) {
      res = await db.from('certificates').insert([registro]).select(COLUMNAS_SIN_VIGENCIA).single();
    }
    if (res.error) {
      ultimoError = res.error;
      if (res.error.code === '23505') {
        const existente = await certificadoExistente(db, userId, curso.id);
        if (existente) return existente;
        continue; // folio repetido
      }
      throw new Error(res.error.message);
    }

    const certificado = { vigente_hasta: null, ...res.data };
    if (registrarEvento) {
      const { error: errEvento } = await db.from('curso_eventos').insert([{
        user_id: userId,
        course_id: curso.id,
        tipo: 'certificado_emitido',
        datos: { folio: certificado.folio, calificacion: score, origen: 'servidor', ...(emitidoPor ? { emitido_por: emitidoPor } : {}) },
      }]);
      if (errEvento) console.error('No se pudo registrar el certificado en las métricas:', errEvento.message);
    }
    if (avisarPorCorreo) {
      // El certificado ya quedó guardado: un fallo del correo solo se registra.
      try {
        await enviarCorreoCertificado(db, { userId, curso, certificado, correoRespaldo });
      } catch (err) {
        console.error('No se pudo mandar el certificado por correo:', err.message);
      }
    }
    return certificado;
  }
  throw new Error(ultimoError?.message || 'No se pudo emitir el certificado.');
}

// ---------------------------------------------------------------------------
// Requisitos del certificado (supabase/certificados-requisitos.sql).
//
// Sin la migración, o sin cambiar la tarjeta "Certificado" de Reglas, todo
// queda como antes: lecciones obligatorias (o el porcentaje de la regla), el
// examen final heredado si el curso tiene preguntas y, en un curso de un solo
// video sin examen, el 90% del video. Misma lógica que describirRequisitos()
// de src/lib/reglas.js (aquí no se puede importar de src/).
// ---------------------------------------------------------------------------

const POSICIONES_QR = ['abajo-derecha', 'abajo-izquierda', 'arriba-derecha', 'arriba-izquierda'];

const listaIds = (valor) => (Array.isArray(valor)
  ? [...new Set(valor.map(Number).filter((n) => Number.isInteger(n) && n > 0))]
  : null);

const enteroEntre = (valor, min, max) => {
  if (valor === '' || valor == null) return null;
  const n = Number(valor);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

/** La fila de `curso_reglas` (o null) con los valores de siempre donde falten. */
export function normalizarReglasCertificado(fila) {
  const f = fila || {};
  return {
    regla: f.regla_finalizacion || 'examen_final',
    porcentaje: f.porcentaje_finalizacion ?? 100,
    entrega: f.entrega_certificado !== false,
    lecciones: listaIds(f.cert_lecciones),
    encuestas: listaIds(f.cert_encuestas) || [],
    examenes: listaIds(f.cert_examenes) || [],
    promedioMin: enteroEntre(f.cert_promedio_min, 1, 100),
    modo: f.cert_promedio_modo === 'cada_uno' ? 'cada_uno' : 'promedio',
    examenFinal: f.cert_examen_final !== false,
    videoMin: enteroEntre(f.cert_video_min, 1, 100),
    posicionQr: POSICIONES_QR.includes(f.cert_qr_posicion) ? f.cert_qr_posicion : 'abajo-derecha',
  };
}

const comillas = (texto) => `“${String(texto || 'Sin título').trim()}”`;

/** “A”, “B” y “C” (con "y N más" si son muchas). */
function nombres(lista, max = 3) {
  const textos = lista.slice(0, max).map((l) => comillas(l.titulo));
  if (lista.length > max) return `${textos.join(', ')} y ${lista.length - max} más`;
  if (textos.length < 2) return textos[0] || '';
  return `${textos.slice(0, -1).join(', ')} y ${textos[textos.length - 1]}`;
}

const pct = (n) => `${Math.floor(Number(n) || 0)}%`;

/**
 * Qué lecciones, encuestas y exámenes del curso pide el certificado. Una
 * lista guardada que no coincide con ninguna lección (p. ej. copiada de otro
 * curso) se ignora y vuelve la regla de siempre.
 */
export function leccionesRequeridas(reglas, lecciones) {
  const delCurso = (ids, tipo) => lecciones.filter((l) => ids.includes(Number(l.id)) && (!tipo || l.tipo === tipo));
  const elegidas = reglas.lecciones?.length ? delCurso(reglas.lecciones) : [];
  const porLista = reglas.lecciones != null && (reglas.lecciones.length === 0 || elegidas.length > 0);
  return {
    porLista,
    lecciones: porLista ? elegidas : null,
    encuestas: delCurso(reglas.encuestas, 'encuesta'),
    examenes: delCurso(reglas.examenes, 'examen'),
  };
}

/**
 * Revisa los requisitos con los datos ya cargados. Puro (sin base de datos)
 * para poder probarlo. Devuelve { faltantes: [{ estado, mensaje }], score }.
 *
 *   reglas        normalizarReglasCertificado(fila)
 *   lecciones     publicadas, sin secciones: [{ id, titulo, tipo, obligatoria }]
 *   progreso      Map leccion_id -> { completada, porcentaje }
 *   preguntas     cuántas preguntas tiene el examen final heredado
 *   videoCurso    watch_percent del video del curso (student_progress)
 *   examenFinal   mejor calificación aprobada del examen heredado, o null
 *   intentos      [{ leccion_id, calificacion, aprobado }] de exámenes y encuestas
 */
export function evaluarRequisitos({ reglas, lecciones = [], progreso = new Map(), preguntas = 0, videoCurso = 0, examenFinal = null, intentos = [] }) {
  const faltantes = [];
  const falta = (estado, mensaje) => faltantes.push({ estado, mensaje });
  const avance = (l) => progreso.get(Number(l.id)) || {};
  // Con "ver al menos X% del video", un video cuenta como visto al llegar a X.
  const hecha = (l) => !!avance(l).completada
    || (reglas.videoMin != null && l.tipo === 'video' && (Number(avance(l).porcentaje) || 0) >= reglas.videoMin);
  const requeridas = leccionesRequeridas(reglas, lecciones);

  // 1. Lecciones.
  if (requeridas.porLista) {
    const pendientes = requeridas.lecciones.filter((l) => !hecha(l));
    if (pendientes.length === 1) falta('lecciones-pendientes', `Te falta completar la lección ${comillas(pendientes[0].titulo)}.`);
    else if (pendientes.length) falta('lecciones-pendientes', `Te faltan ${pendientes.length} lecciones por completar: ${nombres(pendientes)}.`);
  } else if (lecciones.length) {
    if (reglas.regla === 'porcentaje') {
      const porcentaje = (lecciones.filter(hecha).length / lecciones.length) * 100;
      const meta = reglas.porcentaje ?? 100;
      if (porcentaje < meta) {
        falta('lecciones-pendientes', `Para el certificado necesitas completar al menos el ${meta}% de las lecciones (llevas ${Math.floor(porcentaje)}%).`);
      }
    } else {
      const faltan = lecciones.filter((l) => l.obligatoria !== false && !hecha(l)).length;
      if (faltan) falta('lecciones-pendientes', `Te ${faltan === 1 ? 'falta 1 lección' : `faltan ${faltan} lecciones`} por completar antes del certificado.`);
    }
  }

  // 2. Video. Por defecto, solo el curso de un solo video sin examen (90%).
  const videos = lecciones.filter((l) => l.tipo === 'video');
  // Se mide en las lecciones de video o, en un curso sin lecciones, en el
  // video del curso. Un curso con lecciones y sin videos no tiene qué medir.
  if (reglas.videoMin != null && (videos.length || !lecciones.length)) {
    const visto = videos.length
      ? videos.reduce((t, l) => t + (avance(l).completada ? 100 : Math.min(100, Number(avance(l).porcentaje) || 0)), 0) / videos.length
      : Math.min(100, Number(videoCurso) || 0);
    if (visto < reglas.videoMin) {
      const cual = videos.length > 1 ? 'en promedio el' : 'el';
      falta('video-pendiente', `Has visto ${cual} ${pct(visto)} del video; para el certificado se requiere al menos el ${reglas.videoMin}%.`);
    }
  } else if (!lecciones.length && !preguntas && (Number(videoCurso) || 0) < UMBRAL_VIDEO) {
    falta('lecciones-pendientes', 'Termina de ver el video del curso para obtener tu certificado.');
  }

  // 3. Encuestas.
  const contestadas = new Set(intentos.map((i) => Number(i.leccion_id)));
  const sinContestar = requeridas.encuestas.filter((l) => !avance(l).completada && !contestadas.has(Number(l.id)));
  if (sinContestar.length === 1) falta('encuestas-pendientes', `Te falta contestar la encuesta ${comillas(sinContestar[0].titulo)}.`);
  else if (sinContestar.length) falta('encuestas-pendientes', `Te falta contestar las encuestas ${nombres(sinContestar)}.`);

  // 4. Examen final heredado (pestaña "Examen final" del curso).
  const pideExamenFinal = preguntas > 0 && reglas.examenFinal;
  if (pideExamenFinal && examenFinal == null) falta('examen-pendiente', 'Primero aprueba el examen final del curso.');

  // 5. Exámenes de lección elegidos.
  const mejores = new Map();
  const aprobados = new Set();
  intentos.forEach((i) => {
    const id = Number(i.leccion_id);
    if (i.aprobado === true) aprobados.add(id);
    const c = Number(i.calificacion);
    if (i.calificacion != null && Number.isFinite(c)) mejores.set(id, Math.max(mejores.get(id) ?? 0, c));
  });
  const examenes = requeridas.examenes;
  if (examenes.length) {
    const sinPresentar = examenes.filter((l) => !mejores.has(Number(l.id)) && !avance(l).completada);
    if (sinPresentar.length === 1) falta('examenes-pendientes', `Te falta presentar el examen ${comillas(sinPresentar[0].titulo)}.`);
    else if (sinPresentar.length) falta('examenes-pendientes', `Te falta presentar los exámenes ${nombres(sinPresentar)}.`);
    const presentados = examenes.filter((l) => !sinPresentar.includes(l));
    const nota = (l) => mejores.get(Number(l.id)) ?? 100; // completado sin intento: aprobado por el administrador
    if (reglas.promedioMin == null) {
      const reprobados = presentados.filter((l) => !aprobados.has(Number(l.id)) && !avance(l).completada);
      if (reprobados.length === 1) falta('examenes-pendientes', `Te falta aprobar el examen ${comillas(reprobados[0].titulo)}.`);
      else if (reprobados.length) falta('examenes-pendientes', `Te falta aprobar los exámenes ${nombres(reprobados)}.`);
    } else if (reglas.modo === 'cada_uno') {
      presentados.filter((l) => nota(l) < reglas.promedioMin).forEach((l) => {
        falta('examenes-pendientes', `En el examen ${comillas(l.titulo)} tienes ${pct(nota(l))}; se requiere al menos ${reglas.promedioMin}%.`);
      });
    } else if (!sinPresentar.length) {
      const promedio = presentados.reduce((t, l) => t + nota(l), 0) / presentados.length;
      if (promedio < reglas.promedioMin) {
        falta('examenes-pendientes', `Tu promedio en los exámenes es ${pct(promedio)}; se requiere ${reglas.promedioMin}%.`);
      }
    }
  }

  // Calificación del certificado.
  let score;
  if (pideExamenFinal && examenFinal != null) score = examenFinal;
  else if (examenes.length) {
    const notas = examenes.map((l) => mejores.get(Number(l.id))).filter((n) => n != null);
    score = notas.length ? notas.reduce((t, n) => t + n, 0) / notas.length : 100;
  } else if (mejores.size) {
    // Como siempre: el promedio de la mejor calificación de cada examen de
    // lección, o 100 si el curso no tiene exámenes.
    score = [...mejores.values()].reduce((t, c) => t + c, 0) / mejores.size;
  } else score = 100;

  return { faltantes, score };
}

/** Respuesta 409 con todo lo que falta (el primero da el `estado`). */
export function respuestaFaltantes(faltantes) {
  return json(409, {
    error: faltantes.map((f) => f.mensaje).join(' '),
    estado: faltantes[0].estado,
    faltantes,
  });
}

/** Lista legible de lo que pide el certificado (para el aula). */
export function describirRequisitos(reglas, { lecciones = [], preguntas = 0 } = {}) {
  if (!reglas.entrega) return [];
  const requeridas = leccionesRequeridas(reglas, lecciones);
  const lista = [];
  if (requeridas.porLista) {
    if (requeridas.lecciones.length) lista.push(requeridas.lecciones.length === 1 ? `Completar la lección ${comillas(requeridas.lecciones[0].titulo)}` : `Completar ${requeridas.lecciones.length} lecciones: ${nombres(requeridas.lecciones)}`);
  } else if (lecciones.length) {
    lista.push(reglas.regla === 'porcentaje' ? `Completar al menos el ${reglas.porcentaje}% de las lecciones` : 'Completar las lecciones obligatorias');
  }
  if (reglas.videoMin != null) {
    if (!lecciones.length || lecciones.some((l) => l.tipo === 'video')) lista.push(`Ver al menos el ${reglas.videoMin}% del video`);
  }
  else if (!lecciones.length && !preguntas) lista.push('Ver el video del curso completo');
  if (requeridas.encuestas.length) lista.push(requeridas.encuestas.length === 1 ? `Contestar la encuesta ${comillas(requeridas.encuestas[0].titulo)}` : `Contestar las encuestas ${nombres(requeridas.encuestas)}`);
  if (preguntas > 0 && reglas.examenFinal) lista.push('Aprobar el examen final');
  if (requeridas.examenes.length) {
    const cuales = requeridas.examenes.length === 1 ? `el examen ${comillas(requeridas.examenes[0].titulo)}` : `los exámenes ${nombres(requeridas.examenes)}`;
    if (reglas.promedioMin == null) lista.push(`Aprobar ${cuales}`);
    else if (reglas.modo === 'cada_uno' || requeridas.examenes.length === 1) lista.push(`Sacar al menos ${reglas.promedioMin}% en ${cuales}`);
    else lista.push(`Promedio mínimo de ${reglas.promedioMin}% en ${cuales}`);
  }
  return lista;
}

/** ¿El curso entrega certificado? Sin la migración o sin fila, sí. */
async function entregaCertificado(db, courseId) {
  const { data, error } = await db.from('curso_reglas').select('*').eq('course_id', courseId).maybeSingle();
  if (error && !esEsquemaFaltante(error)) throw new Error(error.message);
  return normalizarReglasCertificado(error ? null : data).entrega;
}

/** Carga lo necesario de la base y revisa los requisitos del alumno. */
async function revisarRequisitos(db, userId, courseId) {
  const { data: fila, error: errReglas } = await db
    .from('curso_reglas')
    .select('*')
    .eq('course_id', courseId)
    .maybeSingle();
  if (errReglas && !esEsquemaFaltante(errReglas)) throw new Error(errReglas.message);
  // Sin la migración o sin fila, la regla de siempre: examen final.
  const reglas = normalizarReglasCertificado(errReglas ? null : fila);

  // Lecciones (sin contar las secciones, que solo agrupan).
  const { data: todas, error: errLecciones } = await db
    .from('curso_lecciones')
    .select('*')
    .eq('course_id', courseId);
  if (errLecciones && !esEsquemaFaltante(errLecciones)) throw new Error(errLecciones.message);
  // Las despublicadas (lecciones-publicar.sql) no cuentan.
  const lecciones = errLecciones ? [] : (todas || [])
    .filter((l) => l.tipo !== 'seccion' && l.publicada !== false)
    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0) || Number(a.id) - Number(b.id));

  const progreso = new Map();
  if (lecciones.length) {
    const { data: filas, error: errProgreso } = await db
      .from('leccion_progreso')
      .select('leccion_id, porcentaje, completada')
      .eq('user_id', userId)
      .eq('course_id', courseId);
    if (errProgreso) throw new Error(errProgreso.message);
    (filas || []).forEach((f) => progreso.set(Number(f.leccion_id), { completada: f.completada === true, porcentaje: f.porcentaje }));
  }

  // Examen final heredado: solo cuenta el que calificó este servidor (examen-calificar).
  const { count, error: errPreguntas } = await db
    .from('questions')
    .select('id', { count: 'exact', head: true })
    .eq('course_id', courseId);
  if (errPreguntas) throw new Error(errPreguntas.message);
  const preguntas = count || 0;

  // El video del curso solo se mide sin lecciones (su clase única).
  let videoCurso = 0;
  if (!lecciones.length && (reglas.videoMin != null || !preguntas)) {
    const { data: avance, error: errAvance } = await db
      .from('student_progress')
      .select('watch_percent')
      .eq('user_id', userId)
      .eq('course_id', courseId)
      .maybeSingle();
    if (errAvance && !esEsquemaFaltante(errAvance)) throw new Error(errAvance.message);
    videoCurso = Number(avance?.watch_percent) || 0;
  }

  let examenFinal = null;
  if (preguntas && reglas.examenFinal) {
    const { data: aprobados, error: errExamen } = await db
      .from('curso_eventos')
      .select('datos')
      .eq('user_id', userId)
      .eq('course_id', courseId)
      .eq('tipo', 'examen_enviado')
      .eq('datos->>aprobado', 'true')
      .eq('datos->>origen', 'servidor');
    if (errExamen) throw new Error(errExamen.message);
    const calificaciones = (aprobados || [])
      .map((e) => Number(e.datos?.calificacion))
      .filter((n) => Number.isFinite(n));
    if (calificaciones.length) examenFinal = Math.max(...calificaciones);
  }

  // Intentos de exámenes y encuestas de lección.
  let intentos = [];
  try {
    intentos = await traerTodo(() => db.from('evaluacion_intentos')
      .select('leccion_id, calificacion, aprobado').eq('user_id', userId).eq('course_id', courseId)
      .order('id'));
  } catch (err) {
    // Solo se tolera que la tabla aún no exista (antes de lms-evaluaciones.sql).
    if (!/evaluacion_intentos|does not exist|schema cache/i.test(err.message || '')) throw err;
  }

  const revision = evaluarRequisitos({ reglas, lecciones, progreso, preguntas, videoCurso, examenFinal, intentos });
  return { ...revision, reglas, lecciones, preguntas };
}

const calificacionEntera = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }
  if (!supabaseListo()) {
    return json(500, { error: 'Los certificados no están configurados en el servidor.' });
  }

  try {
    const cuerpo = JSON.parse(event.body || '{}');
    const { accion } = cuerpo;
    const db = admin();

    const user = await usuarioDesdeToken(event.headers);
    if (!user) return json(401, { error: 'Tu sesión expiró. Vuelve a entrar al portal.' });

    // ---- Ligar la imagen al certificado -------------------------------------
    if (accion === 'imagen') {
      const { certificadoId, ruta } = cuerpo;
      if (!certificadoId || !ruta) return json(400, { error: 'Falta el certificado o la imagen.' });

      const { data: cert, error: errCert } = await db
        .from('certificates').select('id, user_id').eq('id', certificadoId).maybeSingle();
      if (errCert) throw new Error(errCert.message);
      if (!cert) return json(404, { error: 'Ese certificado ya no existe.' });

      if (cert.user_id !== user.id) {
        const administrador = await adminDesdeToken(event.headers);
        if (!administrador) return json(403, { error: 'Ese certificado no es tuyo.' });
      }

      // La imagen tiene que estar en la carpeta del dueño del certificado.
      const limpia = String(ruta);
      if (!limpia.startsWith(`${cert.user_id}/`) || limpia.includes('..') || limpia.includes('//')) {
        return json(400, { error: 'La imagen no corresponde a este certificado.' });
      }
      const carpeta = limpia.slice(0, limpia.lastIndexOf('/'));
      const archivo = limpia.slice(limpia.lastIndexOf('/') + 1);
      const { data: encontrados, error: errLista } = await db.storage.from(BUCKET).list(carpeta, { search: archivo, limit: 100 });
      if (errLista) throw new Error(errLista.message);
      if (!(encontrados || []).some((f) => f.name === archivo)) {
        return json(404, { error: 'No se encontró la imagen del certificado. Intenta generarla de nuevo.' });
      }

      const { data: { publicUrl } } = db.storage.from(BUCKET).getPublicUrl(limpia);
      let res = await db.from('certificates').update({ pdf_url: publicUrl }).eq('id', cert.id).select(COLUMNAS).single();
      if (faltaVigencia(res.error)) {
        res = await db.from('certificates').update({ pdf_url: publicUrl }).eq('id', cert.id).select(COLUMNAS_SIN_VIGENCIA).single();
      }
      if (res.error) throw new Error(res.error.message);
      return json(200, { certificado: { vigente_hasta: null, ...res.data } });
    }

    if (accion !== 'emitir' && accion !== 'requisitos') return json(400, { error: 'Acción no reconocida.' });

    const idCurso = Number(cuerpo.courseId);
    if (!idCurso) return json(400, { error: 'Falta el curso.' });

    // ---- Qué pide el certificado (para que el aula lo muestre) --------------
    if (accion === 'requisitos') {
      const curso = await cargarCurso(db, idCurso);
      if (!curso) return json(404, { error: 'Ese curso ya no existe.' });
      const { data: perfil } = await db.from('profiles').select('rol').eq('id', user.id).maybeSingle();
      if (perfil?.rol !== 'admin') {
        const { data: inscripcion } = await db.from('inscripciones').select('id')
          .eq('user_id', user.id).eq('course_id', curso.id).maybeSingle();
        if (!inscripcion) return json(403, { error: 'No estás inscrito en este curso.' });
      }
      // Un administrador puede revisar qué le falta a un alumno (reportes).
      const objetivo = perfil?.rol === 'admin' && cuerpo.userId ? String(cuerpo.userId) : user.id;
      const revision = await revisarRequisitos(db, objetivo, curso.id);
      const previo = await certificadoExistente(db, objetivo, curso.id);
      return json(200, {
        entrega_certificado: revision.reglas.entrega,
        requisitos: describirRequisitos(revision.reglas, { lecciones: revision.lecciones, preguntas: revision.preguntas }),
        cumplido: revision.reglas.entrega && !revision.faltantes.length,
        faltantes: revision.reglas.entrega ? revision.faltantes : [],
        qr_posicion: revision.reglas.posicionQr,
        tiene_certificado: !!previo,
      });
    }

    // ---- Emisión a mano (administrador) -------------------------------------
    if (cuerpo.userId) {
      const administrador = await adminDesdeToken(event.headers);
      if (!administrador) return json(403, { error: 'Solo un administrador puede emitir certificados a otros.' });

      const curso = await cargarCurso(db, idCurso);
      if (!curso) return json(404, { error: 'Ese curso ya no existe.' });
      const { data: alumno } = await db.from('profiles').select('id, rol').eq('id', cuerpo.userId).maybeSingle();
      if (!alumno) return json(404, { error: 'Esa cuenta ya no existe.' });

      const previo = await certificadoExistente(db, alumno.id, curso.id);
      if (previo) return json(200, { certificado: previo, nuevo: false });
      if (!(await entregaCertificado(db, curso.id))) {
        return json(409, { error: 'Este curso no entrega certificado. Actívalo en Reglas → Certificado si quieres emitirlo.', estado: 'sin-certificado' });
      }

      const score = calificacionEntera(cuerpo.score ?? 100);
      const certificado = await crearCertificado(db, {
        userId: alumno.id,
        curso,
        score,
        registrarEvento: alumno.rol !== 'admin',
        emitidoPor: 'admin',
        // También cuando lo emite un administrador a mano: es el diploma del alumno.
        avisarPorCorreo: alumno.rol !== 'admin',
      });
      await registrarAccionAdmin({
        adminId: administrador.id,
        accion: 'certificado_emitido',
        objetivoUserId: alumno.id,
        courseId: curso.id,
        detalle: { folio: certificado.folio, score },
      });
      return json(200, { certificado, nuevo: true });
    }

    // ---- El alumno pide su certificado --------------------------------------
    const cuenta = await cuentaHabilitada(user.id, { exigirAprobacion: true });
    if (!cuenta.habilitada) return json(403, { error: cuenta.error, estado: 'cuenta-no-habilitada' });

    const curso = await cargarCurso(db, idCurso);
    if (!curso) return json(404, { error: 'Ese curso ya no existe.' });

    // Si ya lo tiene, se le devuelve el mismo (pedirlo dos veces no duplica).
    const previo = await certificadoExistente(db, user.id, curso.id);
    if (previo) return json(200, { certificado: previo, nuevo: false });

    // Cursos sin certificado (p. ej. diplomados presenciales): no se genera.
    if (!(await entregaCertificado(db, curso.id))) {
      return json(409, { error: 'Este curso no entrega certificado.', estado: 'sin-certificado' });
    }

    const { data: perfil } = await db.from('profiles').select('rol').eq('id', user.id).maybeSingle();
    const esAdmin = perfil?.rol === 'admin';

    let score = 100;
    // Un administrador revisando el curso no tiene que cumplir requisitos
    // (igual que en examen-calificar).
    if (!esAdmin) {
      const { data: inscripcion } = await db
        .from('inscripciones')
        .select('id')
        .eq('user_id', user.id)
        .eq('course_id', curso.id)
        .maybeSingle();
      if (!inscripcion) return json(403, { error: 'No estás inscrito en este curso.' });

      const acceso = await accesoVigente(user.id, curso.id);
      if (!acceso.vigente) return json(403, { error: acceso.error, estado: acceso.porGrupo ? 'esperando-grupo' : 'acceso-vencido' });

      const revision = await revisarRequisitos(db, user.id, curso.id);
      if (revision.faltantes.length) return respuestaFaltantes(revision.faltantes);
      score = revision.score;
    }

    const certificado = await crearCertificado(db, {
      userId: user.id,
      curso,
      score: calificacionEntera(score),
      // Los administradores no cuentan en las métricas ni reciben el correo
      // (suelen estar revisando el curso).
      registrarEvento: !esAdmin,
      avisarPorCorreo: !esAdmin,
      correoRespaldo: user.email || null,
    });
    return json(200, { certificado, nuevo: true });
  } catch (err) {
    console.error('Certificado emitir error:', err.message);
    return json(500, { error: err.message });
  }
};
