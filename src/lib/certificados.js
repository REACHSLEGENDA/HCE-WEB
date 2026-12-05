// Certificados de los cursos.
//
// El certificado (folio, calificación, vigencia) lo emite el servidor
// (netlify/functions/certificado-emitir.js): el navegador ya no puede escribir
// en `certificates`. La imagen sí se sigue dibujando aquí, con el nombre del
// alumno sobre la plantilla del curso, y se sube a su carpeta del bucket
// 'certificates'; después el servidor la liga al certificado.

import { supabase } from './supabase';
import { cargarReglasCurso } from './reglas';
import { estiloNombreCertificado, cargarFuenteCertificado, fuenteCanvas } from './certificadoTipografia';

export const PLANTILLA_POR_DEFECTO =
  'https://raw.githubusercontent.com/HCEDEV/imagenes/refs/heads/main/Picsart_26-04-22_16-25-51-449.png';

/** Llama a la función de certificados con la sesión del usuario. */
export async function llamarCertificado(accion, cuerpo = {}) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/.netlify/functions/certificado-emitir', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session?.access_token || ''}`,
    },
    body: JSON.stringify({ accion, ...cuerpo }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'No se pudo emitir el certificado. Intenta de nuevo.');
    error.status = res.status;
    error.estado = data.estado;
    throw error;
  }
  return data;
}

/** Pide al servidor el certificado del curso: `{ certificado, nuevo }`. */
export const emitirCertificado = (courseId) => llamarCertificado('emitir', { courseId });

/**
 * Dibuja el nombre del alumno sobre la plantilla del curso.
 * `curso` usa los campos de `courses` (certificado_template_url, _x, _y,
 * _font_size y, si ya existen, _fuente, _color y _peso; ver
 * src/lib/certificadoTipografia.js). Devuelve un Blob PNG.
 */
export async function dibujarCertificado({ curso, nombre }) {
  const fontSize = curso?.certificado_font_size || 40;
  const texto = nombre || 'Alumno';
  const estilo = estiloNombreCertificado(curso);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  // La tipografía se carga mientras baja la plantilla: el canvas no espera a
  // una fuente web y, si no está lista, dibuja con la de respaldo.
  const [, fuenteLista] = await Promise.all([
    new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('No se pudo cargar la plantilla del certificado.'));
      img.src = curso?.certificado_template_url || PLANTILLA_POR_DEFECTO;
    }),
    cargarFuenteCertificado(estilo, fontSize, texto),
  ]);
  if (!fuenteLista) {
    console.warn(`No se pudo cargar la tipografía "${estilo.familia}" del certificado; se usa una parecida (${estilo.fuente.respaldo}).`);
  }

  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('El navegador no pudo dibujar el certificado.');
  ctx.drawImage(img, 0, 0);

  const x = curso?.certificado_x ?? (canvas.width / 2);
  const y = curso?.certificado_y ?? (canvas.height / 2);

  ctx.font = fuenteCanvas(estilo, fontSize);
  ctx.fillStyle = estilo.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(texto, x, y);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('No se pudo generar la imagen del certificado.');
  return blob;
}

/**
 * Sube la imagen a `${userId}/${courseId}_${folio}.png` del bucket
 * 'certificates' y le pide al servidor que la ligue al certificado.
 * Devuelve el certificado actualizado (con `pdf_url`).
 */
export async function subirImagenCertificado({ certificado, blob }) {
  const ruta = `${certificado.user_id}/${certificado.course_id}_${certificado.folio}.png`;
  const { error } = await supabase.storage
    .from('certificates')
    .upload(ruta, blob, { upsert: true, contentType: 'image/png' });
  if (error) throw error;

  const { certificado: actualizado } = await llamarCertificado('imagen', {
    certificadoId: certificado.id,
    ruta,
  });
  return actualizado || certificado;
}

/** Dibuja, sube y liga la imagen de un certificado ya emitido. */
export async function generarImagenCertificado({ certificado, curso, nombre }) {
  const blob = await dibujarCertificado({ curso, nombre });
  return subirImagenCertificado({ certificado, blob });
}

// ---------------------------------------------------------------------------
// Certificado en PDF, verificable con QR.
//
// El PDF lleva la imagen del certificado (plantilla + nombre) al tamaño de la
// plantilla y, en la esquina inferior derecha, un recuadro con un QR a la
// página pública /verificar/<folio>: un hospital puede escanearlo y comprobar
// que el certificado existe en nuestro registro.
// ---------------------------------------------------------------------------

const SITIO = 'https://healthcareexp.com';

// Folios de cursos: `FOL-` + dígitos (los genera certificado-emitir.js). Mismo
// criterio que netlify/functions/certificado-verificar.js.
const FORMATO_FOLIO = /^FOL-\d{4,10}$/;

/** "fol 123456", "#FOL-123456" o "123456" → "FOL-123456". */
export function normalizarFolio(valor) {
  const limpio = String(valor ?? '').trim().toUpperCase().replace(/^#/, '').replace(/\s+/g, '');
  if (/^\d{4,10}$/.test(limpio)) return `FOL-${limpio}`;
  const conPrefijo = limpio.match(/^FOL-?(\d{4,10})$/);
  return conPrefijo ? `FOL-${conPrefijo[1]}` : limpio;
}

export const folioValido = (folio) => FORMATO_FOLIO.test(String(folio || ''));

/** Dirección pública donde cualquiera puede comprobar un folio. */
export function urlVerificacion(folio) {
  return `${SITIO}/verificar/${encodeURIComponent(String(folio || '').trim())}`;
}

const POSICIONES_QR = ['abajo-derecha', 'abajo-izquierda', 'arriba-derecha', 'arriba-izquierda'];

/**
 * Esquina del QR (Reglas -> Certificado, `cert_qr_posicion`). Si el curso no
 * la trae o no se puede leer, abajo a la derecha, como siempre.
 */
export async function posicionQrDe(curso, courseId) {
  if (POSICIONES_QR.includes(curso?.cert_qr_posicion)) return curso.cert_qr_posicion;
  try {
    const reglas = courseId ? await cargarReglasCurso(courseId) : null;
    if (POSICIONES_QR.includes(reglas?.cert_qr_posicion)) return reglas.cert_qr_posicion;
  } catch { /* sin reglas: la de siempre */ }
  return 'abajo-derecha';
}

/** Esquina superior izquierda del recuadro del QR dentro de la página. */
export function lugarRecuadroQr(posicion, { W, H, anchoCaja, altoCaja, margen }) {
  const izquierda = String(posicion || '').endsWith('izquierda');
  const arriba = String(posicion || '').startsWith('arriba');
  return {
    x: izquierda ? margen : W - anchoCaja - margen,
    y: arriba ? margen : H - altoCaja - margen,
  };
}

export const TITULO_RECUADRO_QR = 'Verifica este certificado';
export const SITIO_RECUADRO_QR = 'healthcareexp.com/verificar';

/**
 * Medidas del recuadro del QR para una página de W x H. Todo se mide con `u`
 * (1% del lado corto) para verse igual en cualquier plantilla; da lo mismo
 * medir en puntos (PDF) que en píxeles de la plantilla (vista previa).
 */
export function medidasRecuadroQr(W, H) {
  const u = Math.min(W, H) / 100;
  const m = {
    u,
    pad: 1.3 * u,
    lado: 12.5 * u,
    tamTitulo: 1.25 * u,
    tamFolio: 1.25 * u,
    tamSitio: 0.95 * u,
    margen: 2.5 * u,
    radio: 1.2 * u,
  };
  m.altoCaja = m.pad + m.lado + 0.9 * u + m.tamTitulo + 0.45 * u + m.tamSitio + 0.55 * u + m.tamFolio + m.pad;
  return m;
}

/** Ancho del recuadro: lo más ancho entre el QR, el título y el folio, más el relleno. */
export const anchoRecuadroQr = (m, anchoTitulo, anchoFolio) => Math.max(m.lado, anchoTitulo, anchoFolio) + m.pad * 2;

/**
 * Recuadro del QR de muestra para la vista previa del editor, en píxeles de
 * la plantilla: `{ x, y, ancho, alto, ...medidas }`. Sin jsPDF a la mano, los
 * anchos del texto salen de las métricas de las fuentes del PDF: el título
 * en Helvetica negrita mide 11.16 veces su tamaño y "Folio: FOL-000000"
 * (17 letras de Courier, 0.6 cada una) 10.2 veces.
 */
export function recuadroQrMuestra(posicion, W, H) {
  const m = medidasRecuadroQr(W, H);
  const ancho = anchoRecuadroQr(m, 11.16 * m.tamTitulo, 10.2 * m.tamFolio);
  const { x, y } = lugarRecuadroQr(posicion, { W, H, anchoCaja: ancho, altoCaja: m.altoCaja, margen: m.margen });
  return { ...m, x, y, ancho, alto: m.altoCaja };
}

/** Lee un Blob de imagen y devuelve `{ img, ancho, alto }` ya cargada. */
async function imagenDesdeBlob(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('La imagen del certificado está dañada.'));
      img.src = url;
    });
    return { img, ancho: img.naturalWidth || img.width, alto: img.naturalHeight || img.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Pasa la imagen a JPEG sobre fondo blanco: pesa mucho menos que el PNG
 * dentro del PDF y las plantillas con transparencia no salen en negro.
 */
function imagenAJpeg({ img, ancho, alto }) {
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('El navegador no pudo preparar el certificado.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, ancho, alto);
  ctx.drawImage(img, 0, 0, ancho, alto);
  return canvas.toDataURL('image/jpeg', 0.92);
}

/** Descarga un Blob ya generado; si el navegador no lo permite, lo abre. */
export function guardarBlob(blob, nombreArchivo) {
  const blobUrl = window.URL.createObjectURL(blob);
  // Se libera después: en iPhone la descarga lee la URL un momento después
  // del clic y revocarla de inmediato deja el archivo vacío.
  const liberar = () => setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60_000);
  try {
    const a = document.createElement('a');
    if (!('download' in a)) throw new Error('Sin descarga directa');
    a.href = blobUrl;
    a.download = nombreArchivo;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    liberar();
  } catch (err) {
    console.warn('No se pudo descargar directo; se abre en otra pestaña:', err);
    const ventana = window.open(blobUrl, '_blank');
    liberar();
    if (!ventana) throw new Error('Tu navegador bloqueó la descarga. Intenta de nuevo.');
  }
}

/**
 * Arma el certificado en PDF sin descargarlo. Devuelve
 * `{ blob, nombreArchivo, certificado }`.
 *
 * - `certificado`: fila de `certificates` (id, folio, user_id, course_id, pdf_url).
 * - `curso`: campos de `courses` para dibujar la plantilla si aún no hay imagen.
 * - `nombre`: nombre del alumno, solo para dibujar la imagen si falta.
 * - `subirImagen`: si la imagen se tuvo que dibujar, la sube y la liga al
 *   certificado (lo normal para el alumno). El respaldo en ZIP del admin la
 *   apaga: arma decenas de PDF seguidos y no debe escribir en la carpeta de
 *   cada alumno ni llamar al servidor por cada uno.
 *
 * Si la subida falla, el PDF se entrega de todos modos. `certificado` viene
 * actualizado con `pdf_url` si se generó y guardó la imagen.
 */
export async function generarCertificadoPdfBlob({ certificado, curso, nombre, subirImagen = true }) {
  if (!certificado?.folio) throw new Error('Este certificado no tiene folio.');
  const folio = String(certificado.folio).trim();

  // 1. La imagen del certificado.
  let actualizado = certificado;
  let blob = null;
  const tieneImagen = certificado.pdf_url && certificado.pdf_url !== 'local-simulated';
  if (tieneImagen) {
    try {
      const res = await fetch(certificado.pdf_url, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      blob = await res.blob();
    } catch (err) {
      // Imagen borrada o inaccesible: se vuelve a dibujar con la plantilla.
      console.warn('No se pudo leer la imagen guardada; se dibuja de nuevo:', err);
    }
  }
  if (!blob) {
    blob = await dibujarCertificado({ curso, nombre });
    if (subirImagen) {
      try {
        actualizado = await subirImagenCertificado({ certificado, blob });
      } catch (err) {
        console.warn('No se pudo guardar la imagen del certificado; el PDF sale igual:', err);
      }
    }
  }

  // 2. Librerías pesadas solo cuando hacen falta (no engordan el portal).
  const [{ jsPDF }, QR, posicion] = await Promise.all([
    import('jspdf'),
    import('qrcode'),
    posicionQrDe(curso, certificado.course_id ?? curso?.id),
  ]);
  const QRCode = QR.default || QR;

  const imagen = await imagenDesdeBlob(blob);
  const jpeg = imagenAJpeg(imagen);
  const enlace = urlVerificacion(folio);
  const qr = await QRCode.toDataURL(enlace, {
    errorCorrectionLevel: 'M',
    margin: 1, // con el relleno del recuadro, la zona blanca que pide el QR
    width: 600,
    color: { dark: '#0f172a', light: '#ffffff' },
  });

  // 3. La página mide lo mismo que la plantilla (1 px = 0.75 pt, a 96 ppp).
  const W = imagen.ancho * 0.75;
  const H = imagen.alto * 0.75;
  const doc = new jsPDF({
    orientation: W >= H ? 'landscape' : 'portrait',
    unit: 'pt',
    format: [W, H],
    compress: true,
  });
  doc.setProperties({
    title: `Certificado ${folio}`,
    subject: `Verificable en ${enlace}`,
    author: 'HCE Healthcare Training Experience',
    creator: 'Portal HCE',
  });
  doc.addImage(jpeg, 'JPEG', 0, 0, W, H, undefined, 'FAST');

  // 4. Recuadro de verificación (abajo a la derecha, o la esquina elegida en
  // Reglas -> Certificado). Mismas medidas que la muestra del editor
  // (medidasRecuadroQr / recuadroQrMuestra).
  const { u, pad, lado, tamTitulo, tamFolio, tamSitio, margen, radio, altoCaja } = medidasRecuadroQr(W, H);
  const titulo = TITULO_RECUADRO_QR;
  const textoFolio = `Folio: ${folio}`;

  doc.setFont('helvetica', 'bold').setFontSize(tamTitulo);
  const anchoTitulo = doc.getTextWidth(titulo);
  doc.setFont('courier', 'bold').setFontSize(tamFolio);
  const anchoFolio = doc.getTextWidth(textoFolio);

  const anchoCaja = anchoRecuadroQr({ lado, pad }, anchoTitulo, anchoFolio);
  const { x, y } = lugarRecuadroQr(posicion, { W, H, anchoCaja, altoCaja, margen });
  const centro = x + anchoCaja / 2;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(14, 116, 144);
  doc.setLineWidth(Math.max(0.6, 0.18 * u));
  doc.roundedRect(x, y, anchoCaja, altoCaja, radio, radio, 'FD');

  const qrX = centro - lado / 2;
  const qrY = y + pad;
  doc.addImage(qr, 'PNG', qrX, qrY, lado, lado);
  doc.link(qrX, qrY, lado, lado, { url: enlace });

  let renglon = qrY + lado + 0.9 * u + tamTitulo * 0.8;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold').setFontSize(tamTitulo);
  doc.text(titulo, centro, renglon, { align: 'center' });

  renglon += 0.45 * u + tamSitio;
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal').setFontSize(tamSitio);
  doc.text(SITIO_RECUADRO_QR, centro, renglon, { align: 'center' });

  renglon += 0.55 * u + tamFolio;
  doc.setTextColor(14, 116, 144);
  doc.setFont('courier', 'bold').setFontSize(tamFolio);
  doc.text(textoFolio, centro, renglon, { align: 'center' });

  return {
    blob: doc.output('blob'),
    nombreArchivo: `Certificado_${folio.replace(/[^\w-]+/g, '_')}.pdf`,
    certificado: actualizado,
  };
}

/**
 * Genera y descarga el certificado en PDF (`Certificado_<folio>.pdf`).
 * Mismos datos que generarCertificadoPdfBlob; si falta la imagen, la dibuja,
 * la sube y la liga. Devuelve el certificado (actualizado con `pdf_url` si se
 * generó la imagen), para que la pantalla pueda refrescar su lista.
 */
// `subirImagen: false`: la página pública del QR (/verificar) no guarda la
// imagen dibujada; no tiene id ni user_id del certificado para ligarla.
export async function descargarCertificadoPdf({ certificado, curso, nombre, subirImagen = true }) {
  const { blob, nombreArchivo, certificado: actualizado } = await generarCertificadoPdfBlob({ certificado, curso, nombre, subirImagen });
  // Descarga (o se abre si el navegador no deja descargar).
  guardarBlob(blob, nombreArchivo);
  return actualizado;
}

/** Descarga un archivo por URL; si el navegador no lo permite, lo abre. */
export async function descargarArchivo(url, nombreArchivo) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = nombreArchivo;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(blobUrl);
  } catch (err) {
    console.warn('No se pudo descargar directo; se abre en otra pestaña:', err);
    // Tras varios await el navegador puede bloquear la ventana: se avisa.
    const ventana = window.open(url, '_blank');
    if (!ventana) throw new Error('Tu navegador bloqueó la descarga. Intenta de nuevo.');
  }
}

// ---------------------------------------------------------------------------
// Respaldo en ZIP de los certificados de un curso (panel de admin).
//
// La directora guarda los certificados emitidos en Dropbox al cerrar cada
// curso o grupo. El ZIP lleva un PDF por certificado (el mismo, con QR, que
// descarga el alumno) y un indice.csv para encontrarlos sin abrir cada uno.
// Todo se arma en el navegador: los PDF ya se generan aquí y así el servidor
// no carga con decenas de imágenes.
// ---------------------------------------------------------------------------

/**
 * Webinar = la categoría o el título dicen "webinar", sin importar
 * mayúsculas (misma regla que el panel de administración). Sus constancias
 * no entran al respaldo de cursos.
 */
export const esCursoWebinar = (curso, nombreCategoria = '') =>
  /webinar/i.test(`${nombreCategoria || ''} ${curso?.title || ''}`);

// Palabras que forman parte del apellido ("de la Torre", "del Valle").
const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'san', 'santa', 'van', 'von']);

/**
 * "María Fernanda Acevedo López" → "Acevedo López María Fernanda".
 * El perfil solo guarda el nombre completo; se supone el orden mexicano
 * (nombres y luego dos apellidos): con tres o más palabras, las dos últimas
 * son los apellidos; con dos, la última. Así el ZIP queda ordenado por
 * apellido, como las listas de asistencia.
 */
export function apellidoPrimero(nombreCompleto) {
  const palabras = String(nombreCompleto ?? '').trim().split(/\s+/).filter(Boolean);
  if (palabras.length < 2) return palabras.join(' ');
  let inicio = palabras.length - (palabras.length >= 3 ? 2 : 1);
  while (inicio > 1 && PARTICULAS.has(palabras[inicio - 1].toLowerCase())) inicio -= 1;
  return [...palabras.slice(inicio), ...palabras.slice(0, inicio)].join(' ');
}

/**
 * Texto apto para nombre de archivo en Windows, Mac y Dropbox: sin acentos,
 * solo letras, números y guiones; lo demás se vuelve "_".
 */
export function nombreArchivoSeguro(texto, max = 80) {
  const limpio = String(texto ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, max)
    .replace(/_+$/g, '');
  return limpio || 'Sin_nombre';
}

/** Fecha AAAA-MM-DD en la hora del centro de México ('' si no hay). */
export function fechaCorta(valor) {
  if (!valor) return '';
  // Las fechas sin hora (vigente_hasta) se dejan tal cual: convertirlas de
  // zona las recorrería un día hacia atrás.
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(valor))) return String(valor);
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return '';
  return fecha.toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
}

/** `Certificados_<curso>_<grupo>_<AAAA-MM-DD>.zip` */
export function nombreZipRespaldo({ curso, grupo, fecha = new Date() }) {
  const titulo = nombreArchivoSeguro(curso?.title || `Curso_${curso?.id ?? ''}`, 60);
  const quien = nombreArchivoSeguro(grupo || 'Todos', 40);
  return `Certificados_${titulo}_${quien}_${fechaCorta(fecha)}.zip`;
}

// Una celda de CSV. Lo que empieza con = + - @ se antecede con un apóstrofo
// para que Excel no lo tome como fórmula.
function celdaCsv(valor) {
  let texto = String(valor ?? '');
  if (/^[=+@]/.test(texto) || /^-\D/.test(texto)) texto = `'${texto}`;
  return /[",\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/**
 * CSV con BOM y renglones CRLF: Excel en Windows lo abre con acentos y en
 * columnas sin preguntar nada.
 */
export function armarCsv(filas) {
  return `\uFEFF${filas.map((fila) => fila.map(celdaCsv).join(',')).join('\r\n')}\r\n`;
}

export const COLUMNAS_INDICE = [
  'Nombre', 'Correo', 'Folio', 'Fecha de emisión', 'Vigencia', 'Calificación',
  'Enlace de verificación', 'Archivo', 'Estado',
];

async function bytesDe(blob) {
  const buffer = blob.arrayBuffer ? await blob.arrayBuffer() : await new Response(blob).arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Arma el ZIP de respaldo de un curso. Devuelve
 * `{ blob, total, incluidos, fallidos: [{ nombre, folio, error }] }`.
 *
 * - `certificados`: filas de `certificates` del curso (ya filtradas por grupo).
 * - `curso`: fila de `courses`, para dibujar las imágenes que falten.
 * - `perfiles`: Map user_id → { nombre_completo, email }.
 * - `alProgresar(hechos, total)`: para la barra "12 de 40".
 *
 * Si un certificado falla se sigue con los demás y queda anotado en el
 * índice: un respaldo con 39 de 40 sirve más que ninguno. Los PDF van sin
 * comprimir (ya vienen comprimidos y así el ZIP se arma rápido) y se van
 * soltando al agregarlos, para no tener todo dos veces en memoria.
 */
export async function armarZipCertificados({
  certificados = [],
  curso,
  perfiles = new Map(),
  alProgresar = () => {},
  generarPdf = generarCertificadoPdfBlob,
}) {
  const fflate = await import('fflate');
  const partes = [];
  let errorZip = null;
  const zip = new fflate.Zip((err, dato) => {
    if (err) errorZip = err;
    else partes.push(dato);
  });
  const agregar = (nombre, datos, comprimir = false) => {
    const archivo = comprimir ? new fflate.ZipDeflate(nombre, { level: 6 }) : new fflate.ZipPassThrough(nombre);
    zip.add(archivo);
    archivo.push(datos, true);
    if (errorZip) throw errorZip;
  };

  const lista = certificados
    .map((certificado) => {
      const perfil = perfiles.get(certificado.user_id) || {};
      const nombre = String(perfil.nombre_completo || '').trim();
      return { certificado, nombre, correo: perfil.email || '', orden: apellidoPrimero(nombre || 'Sin nombre') };
    })
    .sort((a, b) => a.orden.localeCompare(b.orden, 'es', { sensitivity: 'base' }));

  const filas = [COLUMNAS_INDICE];
  const fallidos = [];
  const usados = new Set();
  let incluidos = 0;

  for (let i = 0; i < lista.length; i += 1) {
    const { certificado, nombre, correo, orden } = lista[i];
    const folio = String(certificado.folio || '').trim();
    let archivo = '';
    let estado = 'Incluido';
    try {
      const { blob } = await generarPdf({ certificado, curso, nombre, subirImagen: false });
      let base = `${nombreArchivoSeguro(nombre ? orden : 'Sin nombre')}_${nombreArchivoSeguro(folio || certificado.id, 30)}`;
      // Dos certificados con el mismo folio no deberían existir; por si acaso,
      // no se pisan dentro del ZIP.
      for (let n = 2; usados.has(base); n += 1) base = `${base}_${n}`;
      usados.add(base);
      archivo = `${base}.pdf`;
      agregar(archivo, await bytesDe(blob));
      incluidos += 1;
    } catch (err) {
      archivo = '';
      estado = `No se pudo generar: ${err?.message || 'error desconocido'}`;
      fallidos.push({ nombre: nombre || 'Sin nombre', folio, error: err?.message || 'error desconocido' });
    }
    filas.push([
      nombre || 'Sin nombre',
      correo,
      folio,
      fechaCorta(certificado.created_at),
      certificado.vigente_hasta ? fechaCorta(certificado.vigente_hasta) : 'Sin vencimiento',
      certificado.score ?? '',
      folio ? urlVerificacion(folio) : '',
      archivo,
      estado,
    ]);
    alProgresar(i + 1, lista.length);
  }

  agregar('indice.csv', fflate.strToU8(armarCsv(filas)), true);
  zip.end();
  if (errorZip) throw errorZip;

  return {
    blob: new Blob(partes, { type: 'application/zip' }),
    total: lista.length,
    incluidos,
    fallidos,
  };
}
