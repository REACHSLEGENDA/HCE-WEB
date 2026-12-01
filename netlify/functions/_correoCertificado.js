// Correo de respaldo del certificado (pedido de la directora, 1 dic 2026):
// "que cuando alguien logre un diploma el sistema se lo envíe directo a su
// correo para que tengan un respaldo siempre".
//
// Solo cursos: los webinars no llevan correo porque se pueden volver a ver y
// descargar en cualquier momento y su constancia tiene poco valor.
//
// No adjunta el PDF: el PDF se arma en el navegador (src/lib/certificados.js).
// El correo lleva los datos y un botón a la página pública de verificación
// (/verificar/<folio>), donde se ve el diploma y se descarga de nuevo.
//
// Sale una sola vez por certificado porque solo lo llama crearCertificado()
// (certificado-emitir.js) justo después de INSERTAR el certificado nuevo. Si el
// alumno ya lo tenía y solo se le devuelve el mismo, o si otra petición
// simultánea lo creó primero (índice único usuario + curso), no se llama.

import { plantillaHce } from './_notificaciones.js';
import { enviarCorreoLote, isConfigured as brevoListo } from './_brevo.js';
import { CORREO_ACADEMIA } from './_admins.js';

const PORTAL = 'https://healthcareexp.com';
const NOMBRE_ACADEMIA = 'Academia HCE';
const ZONA = 'America/Mexico_City';

const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Igual que el filtro "Cursos / Webinars" del panel (AdminDashboard.jsx): es
// webinar si su categoría o su título dicen "webinar".
export const esWebinar = ({ titulo = '', categoria = '' } = {}) => /webinar/i.test(`${categoria || ''} ${titulo || ''}`);

/** Nombre de la categoría del curso, o '' si no tiene o no se pudo leer. */
async function categoriaDelCurso(db, courseId) {
  const { data: curso, error } = await db.from('courses').select('category_id').eq('id', courseId).maybeSingle();
  if (error || curso?.category_id == null) return '';
  const { data: categoria } = await db.from('categories').select('name').eq('id', curso.category_id).maybeSingle();
  return categoria?.name || '';
}

const fechaHora = (fecha) => `${new Date(fecha).toLocaleString('es-MX', {
  timeZone: ZONA, day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit',
})} (hora del centro de México)`;

const soloFecha = (fecha) => new Date(fecha).toLocaleDateString('es-MX', {
  timeZone: ZONA, day: 'numeric', month: 'long', year: 'numeric',
});

export const enlaceVerificar = (folio) => `${PORTAL}/verificar/${encodeURIComponent(String(folio || '').trim())}`;

export const asuntoCertificado = ({ curso, folio }) => `Tu certificado de ${String(curso || 'tu curso').trim()} (folio ${folio})`;

/**
 * HTML del correo con la plantilla de HCE.
 *   nombre       primer nombre del alumno ('' = "Hola:")
 *   curso        título del curso
 *   folio        folio del certificado
 *   emitidoEn    fecha de emisión (Date o ISO)
 *   vigenteHasta vigencia del certificado, si el curso la tiene
 */
export function htmlCorreoCertificado({ nombre = '', curso, folio, emitidoEn = new Date(), vigenteHasta = null }) {
  const limpio = String(nombre || '').trim();
  const filas = [
    ['Curso', String(curso || '').trim() || 'Curso'],
    ['Folio', folio],
    ['Fecha de emisión', fechaHora(emitidoEn)],
    ...(vigenteHasta ? [['Vigencia', `Hasta el ${soloFecha(vigenteHasta)}`]] : []),
  ];
  const celda = (i) => `${i ? 6 : 12}px 16px ${i === filas.length - 1 ? 12 : 6}px`;
  const tabla = '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">'
    + filas.map(([etiqueta, valor], i) => `<tr><td style="padding:${celda(i)};font-size:13px;color:#64748b;width:130px;vertical-align:top;">${escapar(etiqueta)}</td>`
      + `<td style="padding:${celda(i)} 0;font-size:14px;color:#0f172a;font-weight:600;">${escapar(valor)}</td></tr>`).join('')
    + '</table>';
  const contenido = `<p style="margin:0 0 16px;font-size:16px;line-height:1.7;color:#1e293b;">${escapar(limpio ? `Hola, ${limpio}:` : 'Hola:')}</p>`
    + `<p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#475569;">¡Felicidades! Terminaste <strong>${escapar(String(curso || '').trim() || 'tu curso')}</strong> y tu certificado ya está listo. Estos son sus datos:</p>`
    + tabla;
  const despues = '<p style="margin:22px 0 0;padding-top:16px;border-top:1px solid #e2e8f0;color:#64748b;font-size:13px;line-height:1.5;">'
    + 'Guarda este correo: con este enlace puedes descargar tu certificado cuando lo necesites, también desde tu portal en <strong>Certificados</strong>.</p>';
  return plantillaHce(contenido, { boton: 'Ver y descargar mi certificado', enlace: enlaceVerificar(folio), despues });
}

/**
 * Manda el correo del certificado recién emitido. Nunca lanza error: emitir el
 * certificado no puede fallar por el correo. Devuelve { enviado, motivo? }.
 *   curso         { id, title }
 *   certificado   { folio, vigente_hasta }
 *   correoRespaldo  correo de la sesión, por si el perfil no lo tiene
 */
export async function enviarCorreoCertificado(db, { userId, curso, certificado, emitidoEn = new Date(), correoRespaldo = null }) {
  try {
    if (!certificado?.folio || !curso) return { enviado: false, motivo: 'sin-datos' };
    // Primero el título (sin consultas); la categoría solo si hace falta.
    if (esWebinar({ titulo: curso.title })) return { enviado: false, motivo: 'webinar' };
    if (esWebinar({ categoria: await categoriaDelCurso(db, curso.id) })) return { enviado: false, motivo: 'webinar' };
    if (!brevoListo()) return { enviado: false, motivo: 'sin-configurar' };

    const { data: perfil } = await db.from('profiles').select('email, nombre_completo').eq('id', userId).maybeSingle();
    const email = String(perfil?.email || correoRespaldo || '').trim();
    if (!email) return { enviado: false, motivo: 'sin-correo' };

    await enviarCorreoLote({
      de: CORREO_ACADEMIA,
      nombre: NOMBRE_ACADEMIA,
      para: [email],
      asunto: asuntoCertificado({ curso: curso.title, folio: certificado.folio }),
      html: htmlCorreoCertificado({
        nombre: String(perfil?.nombre_completo || '').trim().split(/\s+/)[0] || '',
        curso: curso.title,
        folio: certificado.folio,
        emitidoEn,
        vigenteHasta: certificado.vigente_hasta || null,
      }),
    });
    return { enviado: true };
  } catch (err) {
    console.error('Correo del certificado', certificado?.folio, err.message);
    return { enviado: false, motivo: 'error', error: err.message };
  }
}
