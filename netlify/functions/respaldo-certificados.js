// Respaldo automático mensual de los certificados de CURSOS.
//
// La directora quiere tener en Dropbox todos los certificados que emitió el
// portal. Además del ZIP que el admin descarga por curso o grupo (pestaña
// Certificado), el día 1 de cada mes esta función arma, sola, un ZIP con las
// imágenes guardadas de los certificados emitidos el mes anterior, en una
// carpeta por curso y con un indice.csv; lo guarda en el bucket PRIVADO
// 'respaldos' (supabase/respaldos-certificados.sql) y manda a la academia un
// enlace de descarga que dura 7 días.
//
//   respaldos/certificados/AAAA-MM.zip            el respaldo (primera parte)
//   respaldos/certificados/AAAA-MM-parte-N.zip    si no cupo en uno
//   respaldos/certificados/AAAA-MM-indice.csv     todos los certificados del mes
//   respaldos/certificados/AAAA-MM.json           el avance (para continuar)
//
// Los webinars no entran (categoría o título con "webinar", la misma regla del
// panel). Los certificados sin imagen guardada van solo en el CSV con su
// enlace de verificación: dibujarlos requiere el navegador.
//
// Límites de Netlify: una función programada tiene 30 s y poca memoria, y
// Supabase acepta archivos de hasta 50 MB. Por eso se trabaja por partes: cada
// corrida descarga imágenes por tandas mientras le alcanza el tiempo, cierra
// una parte de máximo ~35 MB, la sube y anota hasta dónde llegó en el .json.
// La siguiente corrida (cada hora los días 1 y 2) continúa desde ahí. Cuando
// todas las imágenes están respaldadas se sube el índice completo y se manda
// el correo, una sola vez. Si el mes ya está completo no se rehace nada.
//
// La llamada manual de un admin está en respaldo-certificados-manual.js:
// Netlify no deja llamar por URL a una función programada en producción.

import { Zip, ZipDeflate, ZipPassThrough, strToU8 } from 'fflate';
import { admin, isConfigured as supabaseListo } from './_supabase.js';
import { enviarCorreo, isConfigured as brevoListo } from './_brevo.js';
import { plantillaHce } from './_notificaciones.js';
import { CORREO_ACADEMIA } from './_admins.js';

export const BUCKET = 'respaldos';
const CARPETA = 'certificados';
const SITIO = 'https://healthcareexp.com';
// Supabase rechaza archivos de más de 50 MB (plan gratuito): se deja margen
// porque la última tanda puede pasarse un poco del tope.
const MAX_BYTES_PARTE = 35 * 1024 * 1024;
const MAX_IMAGENES_PARTE = 150;
const DESCARGAS_A_LA_VEZ = 6;
// Tiempo que se aparta para comprimir y subir la parte antes del límite.
const RESERVA_SUBIDA_MS = 4000;
const SIETE_DIAS = 7 * 24 * 60 * 60;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// ---------------------------------------------------------------------------
// Ayudantes (exportados para las pruebas)
// ---------------------------------------------------------------------------

export const mesValido = (mes) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(mes || ''));

// México (centro) dejó el horario de verano en 2022: siempre UTC-6. Los meses
// se cortan a la medianoche de la Ciudad de México, como los ve la academia.
const DESFASE_MX_MS = 6 * 60 * 60 * 1000;

/** Mes anterior al de `fecha` en la Ciudad de México, "AAAA-MM". */
export function mesAnteriorA(fecha = new Date()) {
  const local = new Date(new Date(fecha).getTime() - DESFASE_MX_MS);
  const d = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - 1, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Inicio (incluido) y fin (excluido) del mes en UTC, como ISO. */
export function rangoDelMes(mes) {
  const [anio, numero] = mes.split('-').map(Number);
  const desde = new Date(Date.UTC(anio, numero - 1, 1) + DESFASE_MX_MS);
  const hasta = new Date(Date.UTC(anio, numero, 1) + DESFASE_MX_MS);
  return { desde: desde.toISOString(), hasta: hasta.toISOString() };
}

export const nombreMes = (mes) => {
  const [anio, numero] = mes.split('-').map(Number);
  return `${MESES[numero - 1]} de ${anio}`;
};

export const rutaParte = (mes, n) => (n === 1 ? `${CARPETA}/${mes}.zip` : `${CARPETA}/${mes}-parte-${n}.zip`);
export const rutaEstado = (mes) => `${CARPETA}/${mes}.json`;
export const rutaIndice = (mes) => `${CARPETA}/${mes}-indice.csv`;

/** Misma regla que el panel: categoría o título con "webinar". */
export const esWebinar = (curso, categoria = '') => /webinar/i.test(`${categoria || ''} ${curso?.title || ''}`);

/** Ruta dentro del bucket 'certificates' a partir de la URL pública guardada. */
export function rutaImagenCertificado(pdfUrl) {
  const m = String(pdfUrl || '').match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/certificates\/([^?#]+)/);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return null;
  }
}

const tieneImagen = (c) => Boolean(c.pdf_url && c.pdf_url !== 'local-simulated' && rutaImagenCertificado(c.pdf_url));

// Los tres que siguen repiten lo de src/lib/certificados.js: ese archivo usa
// el cliente del navegador y no se puede importar aquí.

/** Sin acentos, solo letras, números y guiones (Windows, Mac y Dropbox). */
export function nombreArchivoSeguro(texto, max = 80) {
  const limpio = String(texto ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, max)
    .replace(/_+$/g, '');
  return limpio || 'Sin_nombre';
}

const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'san', 'santa', 'van', 'von']);

/** "María Acevedo López" → "Acevedo López María" (orden mexicano). */
export function apellidoPrimero(nombreCompleto) {
  const palabras = String(nombreCompleto ?? '').trim().split(/\s+/).filter(Boolean);
  if (palabras.length < 2) return palabras.join(' ');
  let inicio = palabras.length - (palabras.length >= 3 ? 2 : 1);
  while (inicio > 1 && PARTICULAS.has(palabras[inicio - 1].toLowerCase())) inicio -= 1;
  return [...palabras.slice(inicio), ...palabras.slice(0, inicio)].join(' ');
}

function celdaCsv(valor) {
  let texto = String(valor ?? '');
  if (/^[=+@]/.test(texto) || /^-\D/.test(texto)) texto = `'${texto}`;
  return /[",\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/** CSV con BOM y CRLF: Excel lo abre con acentos y en columnas. */
export const armarCsv = (filas) => `\uFEFF${filas.map((f) => f.map(celdaCsv).join(',')).join('\r\n')}\r\n`;

const fechaCorta = (valor) => {
  if (!valor) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(valor))) return String(valor);
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
};

export const COLUMNAS_INDICE = [
  'Curso', 'Nombre', 'Correo', 'Folio', 'Fecha de emisión', 'Vigencia', 'Calificación',
  'Enlace de verificación', 'Archivo', 'Estado',
];

const filaIndice = (item, archivo, estado) => [
  item.curso,
  item.nombre || 'Sin nombre',
  item.correo,
  item.folio,
  fechaCorta(item.certificado.created_at),
  item.certificado.vigente_hasta ? fechaCorta(item.certificado.vigente_hasta) : 'Sin vencimiento',
  item.certificado.score ?? '',
  item.folio ? `${SITIO}/verificar/${encodeURIComponent(item.folio)}` : '',
  archivo,
  estado,
];

/**
 * ZIP en memoria: las imágenes van sin comprimir (un PNG ya está comprimido y
 * así se arma rápido); el CSV sí se comprime.
 */
export function armarZip(archivos) {
  const partes = [];
  let error = null;
  const zip = new Zip((err, dato) => {
    if (err) error = err;
    else partes.push(dato);
  });
  for (const { ruta, datos, comprimir } of archivos) {
    const archivo = comprimir ? new ZipDeflate(ruta, { level: 6 }) : new ZipPassThrough(ruta);
    zip.add(archivo);
    archivo.push(datos, true);
    if (error) throw error;
  }
  zip.end();
  if (error) throw error;
  const total = partes.reduce((suma, p) => suma + p.length, 0);
  const salida = new Uint8Array(total);
  let pos = 0;
  for (const p of partes) {
    salida.set(p, pos);
    pos += p.length;
  }
  return salida;
}

// ---------------------------------------------------------------------------
// Datos
// ---------------------------------------------------------------------------

async function traerPaginas(consultar) {
  const filas = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await consultar().range(desde, desde + 999);
    if (error) throw new Error(error.message);
    filas.push(...(data || []));
    if ((data || []).length < 1000) break;
  }
  return filas;
}

async function traerPorIds(db, tabla, columnas, ids) {
  const filas = [];
  for (let i = 0; i < ids.length; i += 150) {
    const { data, error } = await db.from(tabla).select(columnas).in('id', ids.slice(i, i + 150));
    if (error) throw new Error(`${tabla}: ${error.message}`);
    filas.push(...(data || []));
  }
  return filas;
}

/**
 * Los certificados de cursos emitidos en el mes, en un orden fijo (fecha e
 * id): el avance guardado es una posición en esta lista, así que debe salir
 * igual en cada corrida.
 */
export async function certificadosDelMes(db, mes) {
  const { desde, hasta } = rangoDelMes(mes);
  // select('*'): antes de la migración de vigencias no existe vigente_hasta.
  const certificados = await traerPaginas(() => db.from('certificates').select('*')
    .gte('created_at', desde).lt('created_at', hasta)
    .order('created_at').order('id'));
  if (!certificados.length) return [];

  const idsCursos = [...new Set(certificados.map((c) => c.course_id).filter((id) => id != null))];
  const cursos = idsCursos.length ? await traerPorIds(db, 'courses', 'id, title, category_id', idsCursos) : [];
  const idsCategorias = [...new Set(cursos.map((c) => c.category_id).filter((id) => id != null))];
  const categorias = idsCategorias.length ? await traerPorIds(db, 'categories', 'id, name', idsCategorias) : [];
  const idsAlumnos = [...new Set(certificados.map((c) => c.user_id).filter(Boolean))];
  const perfiles = idsAlumnos.length ? await traerPorIds(db, 'profiles', 'id, nombre_completo, email', idsAlumnos) : [];

  const cursoDe = new Map(cursos.map((c) => [String(c.id), c]));
  const categoriaDe = new Map(categorias.map((c) => [String(c.id), c.name]));
  const perfilDe = new Map(perfiles.map((p) => [p.id, p]));

  return certificados
    .filter((c) => {
      const curso = cursoDe.get(String(c.course_id));
      return !esWebinar(curso, categoriaDe.get(String(curso?.category_id)));
    })
    .map((c) => {
      const curso = cursoDe.get(String(c.course_id));
      const perfil = perfilDe.get(c.user_id) || {};
      const nombre = String(perfil.nombre_completo || '').trim();
      return {
        certificado: c,
        curso: curso?.title || `Curso ${c.course_id}`,
        nombre,
        correo: perfil.email || '',
        folio: String(c.folio || '').trim(),
      };
    });
}

/** Ruta de la imagen dentro del ZIP: una carpeta por curso. */
export function rutaEnZip(item) {
  const persona = nombreArchivoSeguro(item.nombre ? apellidoPrimero(item.nombre) : 'Sin nombre');
  const folio = nombreArchivoSeguro(item.folio || item.certificado.id, 30);
  return `${nombreArchivoSeguro(item.curso, 60)}/${persona}_${folio}.png`;
}

// ---------------------------------------------------------------------------
// Almacenamiento
// ---------------------------------------------------------------------------

async function leerEstado(db, mes) {
  const { data, error } = await db.storage.from(BUCKET).download(rutaEstado(mes));
  if (error || !data) return null;
  try {
    return JSON.parse(await data.text());
  } catch {
    return null;
  }
}

async function subir(db, ruta, datos, contentType) {
  const { error } = await db.storage.from(BUCKET).upload(ruta, datos, { upsert: true, contentType });
  if (error) throw new Error(`No se pudo guardar ${ruta}: ${error.message}`);
}

const guardarEstado = (db, estado) =>
  subir(db, rutaEstado(estado.mes), strToU8(JSON.stringify(estado, null, 2)), 'application/json');

async function descargarImagen(db, item) {
  const ruta = rutaImagenCertificado(item.certificado.pdf_url);
  const { data, error } = await db.storage.from('certificates').download(ruta);
  if (error || !data) throw new Error(error?.message || 'imagen no encontrada');
  return new Uint8Array(await data.arrayBuffer());
}

async function enlacesFirmados(db, estado) {
  const archivos = [
    ...estado.partes.map((p, i) => ({
      archivo: p.archivo,
      nombre: estado.partes.length > 1 ? `ZIP parte ${i + 1} de ${estado.partes.length}` : 'ZIP del mes',
    })),
    ...(estado.indice ? [{ archivo: estado.indice, nombre: 'Índice de todos los certificados (CSV)' }] : []),
  ];
  const enlaces = [];
  for (const a of archivos) {
    const { data, error } = await db.storage.from(BUCKET).createSignedUrl(a.archivo, SIETE_DIAS);
    if (error || !data?.signedUrl) throw new Error(`No se pudo crear el enlace de ${a.archivo}: ${error?.message || 'sin URL'}`);
    enlaces.push({ ...a, url: data.signedUrl });
  }
  return enlaces;
}

// ---------------------------------------------------------------------------
// Correo
// ---------------------------------------------------------------------------

const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function correoRespaldo(estado, enlaces) {
  const mes = nombreMes(estado.mes);
  if (!estado.total) {
    return {
      asunto: `Respaldo de certificados: ${mes}`,
      html: plantillaHce(`<p>Hola,</p><p>En ${escapar(mes)} no se emitieron certificados de cursos, así que no hay respaldo que guardar este mes.</p>`),
    };
  }
  const filas = Object.entries(estado.porCurso || {})
    .sort(([a], [b]) => a.localeCompare(b, 'es'))
    .map(([curso, n]) => `<tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${escapar(curso)}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">${n}</td></tr>`)
    .join('');
  const sinImagen = estado.sinImagen
    ? `<p>${estado.sinImagen} ${estado.sinImagen === 1 ? 'certificado no tiene' : 'certificados no tienen'} imagen guardada: ${estado.sinImagen === 1 ? 'va' : 'van'} solo en el índice, con su enlace de verificación. Si necesitas el PDF, descárgalo desde la pestaña Certificado del curso.</p>`
    : '';
  const fallidos = estado.fallidos?.length
    ? `<p>${estado.fallidos.length} ${estado.fallidos.length === 1 ? 'imagen no se pudo leer' : 'imágenes no se pudieron leer'}; ${estado.fallidos.length === 1 ? 'está anotada' : 'están anotadas'} en el índice.</p>`
    : '';
  const lista = enlaces.length > 1
    ? `<ul style="padding-left:20px;">${enlaces.map((e) => `<li><a href="${escapar(e.url)}">${escapar(e.nombre)}</a></li>`).join('')}</ul>`
    : '';
  const contenido = `<p>Hola,</p>
<p>Ya está listo el respaldo de los <strong>${estado.total}</strong> certificados de cursos emitidos en ${escapar(mes)}. Descárgalo y guárdalo en Dropbox: los enlaces vencen en 7 días.</p>
<table style="width:100%;border-collapse:collapse;font-size:14px;margin:12px 0;"><thead><tr><th style="text-align:left;padding:6px 8px;border-bottom:2px solid #cbd5e1;">Curso</th><th style="text-align:right;padding:6px 8px;border-bottom:2px solid #cbd5e1;">Certificados</th></tr></thead><tbody>${filas}</tbody></table>
${sinImagen}${fallidos}${lista}`;
  return {
    asunto: `Respaldo de certificados: ${mes}`,
    html: plantillaHce(contenido, { boton: enlaces.length > 1 ? null : 'Descargar respaldo', enlace: enlaces[0]?.url }),
  };
}

// ---------------------------------------------------------------------------
// El respaldo
// ---------------------------------------------------------------------------

/**
 * Avanza (o termina) el respaldo de `mes`. `limiteMs` es cuánto puede tardar
 * esta corrida. Devuelve `{ estado: 'completo' | 'pendiente' | 'ocupado', ... }`;
 * con `conEnlaces`, también los enlaces firmados de lo ya terminado.
 */
export async function generarRespaldoMes(db, { mes, limiteMs = 20000, reservaMs = RESERVA_SUBIDA_MS, conEnlaces = false, ahora = Date.now } = {}) {
  if (!mesValido(mes)) throw new Error('Mes inválido.');
  const inicio = ahora();
  const quedaTiempo = (reserva = 0) => ahora() - inicio < limiteMs - reserva;

  const { error: errBucket } = await db.storage.getBucket(BUCKET);
  if (errBucket) throw new Error(`No existe el bucket '${BUCKET}'. Corre supabase/respaldos-certificados.sql.`);

  let estado = await leerEstado(db, mes);
  if (estado?.completo) return { ...(await resumen(db, estado, conEnlaces)), yaExistia: true };
  // Otra corrida está trabajando en este mes: no se pisan las partes.
  if (estado?.ocupadoHasta && estado.ocupadoHasta > ahora()) {
    return { estado: 'ocupado', mes, procesados: estado.siguiente || 0, conImagen: estado.conImagen || 0, mensaje: 'El respaldo de este mes se está preparando. Intenta en un minuto.' };
  }

  const lista = await certificadosDelMes(db, mes);
  const conImagen = lista.filter((item) => tieneImagen(item.certificado));
  const sinImagen = lista.filter((item) => !tieneImagen(item.certificado));
  estado = {
    mes,
    version: 1,
    creado: new Date(inicio).toISOString(),
    siguiente: 0,
    partes: [],
    fallidos: [],
    completo: false,
    correoEnviado: false,
    ...(estado || {}),
    total: lista.length,
    conImagen: conImagen.length,
    sinImagen: sinImagen.length,
    ocupadoHasta: inicio + limiteMs + 5000,
  };
  await guardarEstado(db, estado);

  const fallidos = new Set(estado.fallidos);

  // 1. Partes con imágenes, mientras alcance el tiempo.
  while (estado.siguiente < conImagen.length && quedaTiempo(reservaMs)) {
    const numero = estado.partes.length + 1;
    const desde = estado.siguiente;
    const archivos = [];
    const filas = [COLUMNAS_INDICE];
    let bytes = 0;
    let i = desde;
    while (i < conImagen.length && archivos.length < MAX_IMAGENES_PARTE && bytes < MAX_BYTES_PARTE && quedaTiempo(reservaMs)) {
      const tanda = conImagen.slice(i, i + Math.min(DESCARGAS_A_LA_VEZ, MAX_IMAGENES_PARTE - archivos.length));
      const resultados = await Promise.allSettled(tanda.map((item) => descargarImagen(db, item)));
      resultados.forEach((r, k) => {
        const item = tanda[k];
        if (r.status === 'fulfilled') {
          const ruta = rutaEnZip(item);
          archivos.push({ ruta, datos: r.value });
          bytes += r.value.length;
          filas.push(filaIndice(item, ruta, 'Incluido'));
        } else {
          fallidos.add(item.certificado.id);
          filas.push(filaIndice(item, '', `No se pudo leer la imagen: ${r.reason?.message || 'error'}`));
        }
      });
      i += tanda.length;
    }
    if (i === desde) break; // Sin tiempo ni para una tanda: sigue la próxima corrida.

    // Los que no tienen imagen van en el índice de la primera parte, para que
    // un solo ZIP ya documente todo el mes.
    if (numero === 1) sinImagen.forEach((item) => filas.push(filaIndice(item, '', 'Sin imagen guardada (solo enlace de verificación)')));
    archivos.push({ ruta: 'indice.csv', datos: strToU8(armarCsv(filas)), comprimir: true });

    const zip = armarZip(archivos);
    archivos.length = 0; // Se sueltan las imágenes antes de subir.
    const ruta = rutaParte(mes, numero);
    await subir(db, ruta, zip, 'application/zip');
    estado.partes.push({ archivo: ruta, desde, hasta: i, imagenes: i - desde, bytes: zip.length });
    estado.siguiente = i;
    estado.fallidos = [...fallidos];
    await guardarEstado(db, estado);
  }

  // Mes con certificados pero ninguno con imagen: el ZIP lleva solo el índice.
  if (!conImagen.length && sinImagen.length && !estado.partes.length) {
    const filas = [COLUMNAS_INDICE, ...sinImagen.map((item) => filaIndice(item, '', 'Sin imagen guardada (solo enlace de verificación)'))];
    const zip = armarZip([{ ruta: 'indice.csv', datos: strToU8(armarCsv(filas)), comprimir: true }]);
    await subir(db, rutaParte(mes, 1), zip, 'application/zip');
    estado.partes.push({ archivo: rutaParte(mes, 1), desde: 0, hasta: 0, imagenes: 0, bytes: zip.length });
  }

  // 2. ¿Terminó? Índice completo del mes y resumen por curso.
  if (estado.siguiente >= conImagen.length) {
    if (lista.length) {
      const parteDe = (posicion) => estado.partes.find((p) => posicion >= p.desde && posicion < p.hasta);
      const filas = [COLUMNAS_INDICE];
      conImagen.forEach((item, posicion) => {
        const parte = parteDe(posicion);
        const zip = parte?.archivo.split('/').pop() || '';
        filas.push(fallidos.has(item.certificado.id)
          ? filaIndice(item, '', 'No se pudo leer la imagen')
          : filaIndice(item, `${zip} > ${rutaEnZip(item)}`, 'Incluido'));
      });
      sinImagen.forEach((item) => filas.push(filaIndice(item, '', 'Sin imagen guardada (solo enlace de verificación)')));
      await subir(db, rutaIndice(mes), strToU8(armarCsv(filas)), 'text/csv; charset=utf-8');
      estado.indice = rutaIndice(mes);
    }
    estado.porCurso = {};
    for (const item of lista) estado.porCurso[item.curso] = (estado.porCurso[item.curso] || 0) + 1;
    estado.completo = true;
    estado.terminado = new Date(ahora()).toISOString();
  }
  estado.ocupadoHasta = 0;
  await guardarEstado(db, estado);

  if (!estado.completo) {
    return {
      estado: 'pendiente',
      mes,
      total: estado.total,
      conImagen: estado.conImagen,
      procesados: estado.siguiente,
      mensaje: `Van ${estado.siguiente} de ${estado.conImagen} imágenes; continúa en la siguiente corrida.`,
    };
  }
  return resumen(db, estado, conEnlaces);
}

/**
 * Datos para la pantalla y, si falta, el correo a la academia (una sola vez
 * por mes: queda anotado en el .json; si Brevo falla, se reintenta en la
 * siguiente corrida).
 */
async function resumen(db, estado, conEnlaces) {
  let enlaces = [];
  if (estado.partes?.length && (conEnlaces || (!estado.correoEnviado && brevoListo()))) enlaces = await enlacesFirmados(db, estado);

  if (!estado.correoEnviado && brevoListo()) {
    try {
      const { asunto, html } = correoRespaldo(estado, enlaces);
      await enviarCorreo({ para: [CORREO_ACADEMIA], asunto, html, claveIdempotencia: `respaldo-certificados-${estado.mes}` });
      estado.correoEnviado = true;
      await guardarEstado(db, estado);
    } catch (err) {
      console.error(`Respaldo ${estado.mes}: no se pudo mandar el correo:`, err.message);
    }
  }

  const mes = nombreMes(estado.mes);
  return {
    estado: 'completo',
    mes: estado.mes,
    total: estado.total,
    conImagen: estado.conImagen,
    procesados: estado.siguiente,
    sinImagen: estado.sinImagen,
    fallidos: estado.fallidos?.length || 0,
    porCurso: estado.porCurso || {},
    correoEnviado: estado.correoEnviado,
    enlaces: conEnlaces ? enlaces : [],
    mensaje: estado.total
      ? `Respaldo de ${mes}: ${estado.total} ${estado.total === 1 ? 'certificado' : 'certificados'} de cursos${estado.partes.length > 1 ? ` en ${estado.partes.length} partes` : ''}. Los enlaces duran 7 días.`
      : `En ${mes} no se emitieron certificados de cursos.`,
  };
}

// ---------------------------------------------------------------------------
// Corrida programada
// ---------------------------------------------------------------------------

export default async () => {
  if (!supabaseListo()) {
    console.log('Respaldo de certificados: falta configurar Supabase.');
    return new Response('Sin configurar', { status: 200 });
  }
  const mes = mesAnteriorA(new Date());
  try {
    const r = await generarRespaldoMes(admin(), { mes, limiteMs: 22000 });
    console.log(`Respaldo de certificados ${mes}: ${r.estado}`, JSON.stringify({ total: r.total, procesados: r.procesados, correo: r.correoEnviado }));
    return new Response(r.estado, { status: 200 });
  } catch (err) {
    console.error(`Respaldo de certificados ${mes}:`, err.message);
    return new Response('Error', { status: 500 });
  }
};

// Cada hora, los días 1 y 2 del mes (hora UTC): la primera corrida suele
// bastar; las demás continúan si hubo muchas imágenes o reintentan el correo,
// y cuando el mes ya está completo terminan de inmediato.
export const config = { schedule: '10 * 1,2 * *' };
