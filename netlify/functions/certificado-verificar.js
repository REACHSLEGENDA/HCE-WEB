// Verificación pública de certificados (GET ?folio=FOL-123456).
//
// La usa la página /verificar/:folio, a la que lleva el QR del PDF: cualquier
// persona (un hospital, un empleador) puede comprobar que un certificado
// existe en nuestro registro, sin iniciar sesión.
//
// Lee con la llave de servicio, pero responde SOLO lo mínimo para verificar:
// titular, curso, fecha de emisión, vigencia y folio. Nunca el correo, la
// calificación, el user_id ni otros datos del alumno.
//
// Además devuelve `diploma`: la imagen del certificado (si ya existe) y la
// plantilla del curso para dibujarla si no. Así el QR "localiza el diploma
// siempre en el portal": quien lo escanea ve el diploma y puede descargarlo
// en PDF. La imagen solo lleva el nombre que ya mostramos, nada más privado.

import { admin, json, isConfigured as supabaseListo, esEsquemaFaltante } from './_supabase.js';

// Los folios de cursos los genera certificado-emitir.js como `FOL-` + 6
// dígitos (antes los generaba el aula con el mismo formato). Se acepta un
// poco de holgura en la cantidad de dígitos por si el formato crece.
// Mismo criterio que src/pages/VerificarCertificado.jsx.
const FORMATO_FOLIO = /^FOL-\d{4,10}$/;

/** "fol 123456", "#FOL-123456" o "123456" → "FOL-123456". */
export function normalizarFolio(valor) {
  const limpio = String(valor ?? '').trim().toUpperCase().replace(/^#/, '').replace(/\s+/g, '');
  if (/^\d{4,10}$/.test(limpio)) return `FOL-${limpio}`;
  const conPrefijo = limpio.match(/^FOL-?(\d{4,10})$/);
  return conPrefijo ? `FOL-${conPrefijo[1]}` : limpio;
}

export const folioValido = (folio) => FORMATO_FOLIO.test(folio);

// `pdf_url` y `course_id` existen desde siempre en `certificates`; se leen
// para armar `diploma`, pero NO se devuelven tal cual (ver imagenPublica).
const CON_VIGENCIA = 'folio, created_at, vigente_hasta, pdf_url, course_id, profiles:user_id (nombre_completo), courses:course_id (title)';
const SIN_VIGENCIA = 'folio, created_at, pdf_url, course_id, profiles:user_id (nombre_completo), courses:course_id (title)';

// Plantilla del curso para dibujar el diploma (mismas columnas que usa
// dibujarCertificado de src/lib/certificados.js).
const COLUMNAS_PLANTILLA = 'certificado_template_url, certificado_x, certificado_y, certificado_font_size';
// Letra, color y grosor del nombre (supabase/certificado-tipografia.sql). Si
// aún no existen, se lee solo lo anterior y el diploma sale con la de siempre.
const COLUMNAS_TIPOGRAFIA = 'certificado_fuente, certificado_color, certificado_peso';

/** Texto corto o null: la página solo acepta valores que sabe dibujar. */
const textoCorto = (valor, max = 60) => {
  const texto = String(valor ?? '').trim();
  return texto && texto.length <= max ? texto : null;
};

const POSICIONES_QR = ['abajo-derecha', 'abajo-izquierda', 'arriba-derecha', 'arriba-izquierda'];

/**
 * URL de la imagen del diploma, o null si no hay una que mostrar. `pdf_url`
 * queda vacía hasta que se dibuja la imagen y el aula viejo guardaba
 * 'local-simulated'; solo se acepta una dirección http(s) real para que la
 * página nunca pinte (ni descargue) algo que no es una imagen.
 * Ojo: la ruta del bucket es `<user_id>/<curso>_<folio>.png`, así que la URL
 * pública lleva el identificador interno del alumno (no su correo ni datos
 * de contacto). Es la misma URL que ya era pública en el bucket.
 */
export function imagenPublica(pdfUrl) {
  const valor = String(pdfUrl ?? '').trim();
  if (!/^https?:\/\//i.test(valor)) return null;
  try {
    return new URL(valor).href;
  } catch {
    return null;
  }
}

/** Número finito o null (las coordenadas pueden venir vacías). */
const numero = (valor) => {
  if (valor === '' || valor == null) return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
};

/**
 * Plantilla del curso y esquina del QR. Nunca hace fallar la verificación:
 * si falta una columna o la tabla (migraciones viejas) o hay un error, se
 * usan los valores de siempre (plantilla por defecto, QR abajo a la derecha).
 */
async function plantillaDelCurso(db, courseId) {
  const plantilla = {
    certificado_template_url: null,
    certificado_x: null,
    certificado_y: null,
    certificado_font_size: null,
    certificado_fuente: null,
    certificado_color: null,
    certificado_peso: null,
    cert_qr_posicion: 'abajo-derecha',
  };
  if (courseId == null) return plantilla;

  const leerCurso = (columnas) => db.from('courses').select(columnas).eq('id', courseId).maybeSingle()
    .then((r) => r, (err) => ({ error: err }));
  const [curso, reglas] = await Promise.all([
    leerCurso(`${COLUMNAS_PLANTILLA}, ${COLUMNAS_TIPOGRAFIA}`)
      .then((r) => (esEsquemaFaltante(r.error) ? leerCurso(COLUMNAS_PLANTILLA) : r)),
    // La esquina del QR vive en curso_reglas (certificados-requisitos.sql).
    db.from('curso_reglas').select('cert_qr_posicion').eq('course_id', courseId).maybeSingle()
      .then((r) => r, (err) => ({ error: err })),
  ]);

  if (curso.error) {
    if (!esEsquemaFaltante(curso.error)) console.warn('Verificar: no se leyó la plantilla del curso:', curso.error.message);
  } else if (curso.data) {
    plantilla.certificado_template_url = imagenPublica(curso.data.certificado_template_url);
    plantilla.certificado_x = numero(curso.data.certificado_x);
    plantilla.certificado_y = numero(curso.data.certificado_y);
    plantilla.certificado_font_size = numero(curso.data.certificado_font_size);
    plantilla.certificado_fuente = textoCorto(curso.data.certificado_fuente);
    plantilla.certificado_color = /^#[0-9a-f]{6}$/i.test(curso.data.certificado_color || '') ? curso.data.certificado_color : null;
    plantilla.certificado_peso = ['normal', 'bold'].includes(curso.data.certificado_peso) ? curso.data.certificado_peso : null;
  }

  if (reglas.error) {
    if (!esEsquemaFaltante(reglas.error)) console.warn('Verificar: no se leyó la esquina del QR:', reglas.error.message);
  } else if (POSICIONES_QR.includes(reglas.data?.cert_qr_posicion)) {
    plantilla.cert_qr_posicion = reglas.data.cert_qr_posicion;
  }
  return plantilla;
}

const cabeceras = (cache) => ({
  'Content-Type': 'application/json',
  'Cache-Control': cache,
  'X-Robots-Tag': 'noindex',
});

const responder = (statusCode, body, cache = 'no-store') => ({
  ...json(statusCode, body),
  headers: cabeceras(cache),
});

/** Vigencia del certificado: permanente, vigente (hasta) o vencido (el). */
export function estadoVigencia(vigenteHasta, ahora = new Date()) {
  if (!vigenteHasta) return { estado: 'permanente', hasta: null };
  const fecha = new Date(vigenteHasta);
  if (Number.isNaN(fecha.getTime())) return { estado: 'permanente', hasta: null };
  return { estado: fecha > ahora ? 'vigente' : 'vencido', hasta: fecha.toISOString() };
}

/** Busca el folio y arma la respuesta pública, o `null` si no existe. */
export async function consultarFolio(db, folio) {
  const buscar = (columnas) => db.from('certificates').select(columnas)
    .eq('folio', folio).order('created_at', { ascending: false }).limit(1);

  let res = await buscar(CON_VIGENCIA);
  // Antes de lms-estructura.sql no existe `vigente_hasta`: todo es permanente.
  if (res.error && (res.error.code === '42703' || /vigente_hasta/.test(res.error.message || ''))) {
    res = await buscar(SIN_VIGENCIA);
  }
  if (res.error) throw new Error(res.error.message);

  const fila = res.data?.[0];
  if (!fila) return null;
  const perfil = Array.isArray(fila.profiles) ? fila.profiles[0] : fila.profiles;
  const curso = Array.isArray(fila.courses) ? fila.courses[0] : fila.courses;

  const plantilla = await plantillaDelCurso(db, fila.course_id);

  return {
    folio: fila.folio,
    titular: perfil?.nombre_completo?.trim() || null,
    curso: curso?.title || null,
    emitido_en: fila.created_at || null,
    vigencia: estadoVigencia(fila.vigente_hasta),
    diploma: {
      imagen: imagenPublica(fila.pdf_url),
      course_id: fila.course_id ?? null,
      ...plantilla,
    },
  };
}

export const handler = async (event) => {
  if (event.httpMethod !== 'GET' && event.httpMethod !== 'HEAD') {
    return { statusCode: 405, headers: { Allow: 'GET' }, body: 'Method Not Allowed' };
  }

  const folio = normalizarFolio(event.queryStringParameters?.folio);
  if (!folioValido(folio)) {
    return responder(400, {
      error: 'El folio no tiene un formato válido. Escríbelo como aparece en el certificado, por ejemplo FOL-123456.',
      estado: 'formato-invalido',
    }, 'public, max-age=3600');
  }

  if (!supabaseListo()) {
    return responder(500, { error: 'La verificación no está disponible en este momento.' });
  }

  try {
    const certificado = await consultarFolio(admin(), folio);
    if (!certificado) {
      // Caché corta: un certificado recién emitido debe verse pronto.
      return responder(404, {
        error: 'No encontramos un certificado con ese folio.',
        estado: 'no-encontrado',
        folio,
      }, 'public, max-age=60');
    }
    return responder(200, { verificado: true, certificado }, 'public, max-age=300');
  } catch (err) {
    console.error('Certificado verificar error:', err.message);
    return responder(500, { error: 'No pudimos consultar el folio. Intenta de nuevo en un momento.' });
  }
};
