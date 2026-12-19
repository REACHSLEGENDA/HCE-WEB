// Solicitud de cotización de HCE Empresarial (/empresarial, pedido de la
// Dra. Trejo del 18 dic 2026): curso desde cero o producción de eventos y
// contenidos. Manda un correo a finanzas, academia y los administradores, con
// respuesta directa a quien lo pide; no guarda nada en la base.
//
// Es público, así que limita el tamaño, la tasa por IP (en memoria), recorta
// cada campo, escapa todo y descarta a los robots que llenan el campo oculto.
import { admin, isConfigured as supabaseListo, json } from './_supabase.js';
import { enviarCorreo, isConfigured as brevoListo } from './_brevo.js';
import { plantillaHce } from './_notificaciones.js';
import { correosAvisoAdmin } from './_admins.js';

export const CORREO_FINANZAS = 'finanzas@healthcareexp.com';
export const SERVICIOS = {
  curso: 'Curso desde cero (Experiencias Académicas a la Medida)',
  produccion: 'Producción de eventos y contenidos (Soluciones In-House)',
};
const REUNIONES = { virtual: 'Virtual', presencial: 'Presencial' };
const MAX_CUERPO = 12 * 1024;
const LIMITE_IP = 5; // solicitudes por IP cada 10 minutos (por instancia)
const VENTANA_MS = 10 * 60 * 1000;

const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Una sola línea y con tope: nada de saltos que alteren el asunto.
const linea = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

// Devuelve { datos } o { error } con el texto que ve la persona.
export function validarSolicitud(d) {
  const datos = {
    servicio: Object.hasOwn(SERVICIOS, d?.servicio) ? d.servicio : '',
    nombre: linea(d?.nombre, 120),
    institucion: linea(d?.institucion, 160),
    correo: linea(d?.correo, 160).toLowerCase(),
    telefono: linea(d?.telefono, 40),
    reunion: Object.hasOwn(REUNIONES, d?.reunion) ? d.reunion : '',
    ciudad: linea(d?.ciudad, 120),
    necesidades: (Array.isArray(d?.necesidades) ? d.necesidades : []).slice(0, 12).map((x) => linea(x, 60)).filter(Boolean),
    mensaje: typeof d?.mensaje === 'string' ? d.mensaje.trim().slice(0, 1500) : '',
  };
  if (!datos.servicio) return { error: 'Elige qué servicio te interesa.' };
  if (!datos.nombre) return { error: 'Escribe tu nombre.' };
  if (!datos.institucion) return { error: 'Escribe tu institución o empresa.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(datos.correo)) return { error: 'Revisa tu correo electrónico.' };
  if (datos.telefono.replace(/\D/g, '').length < 8) return { error: 'Revisa tu número de WhatsApp.' };
  if (!datos.reunion) return { error: 'Elige si la cita será virtual o presencial.' };
  if (datos.reunion === 'virtual') datos.ciudad = '';
  else if (!datos.ciudad) return { error: 'Escribe la ciudad para la cita presencial.' };
  if (d?.acepta !== true) return { error: 'Acepta el aviso de privacidad para continuar.' };
  return { datos };
}

const porIp = new Map();
function excedeIp(ip, ahora = Date.now()) {
  const actual = porIp.get(ip);
  if (!actual || ahora - actual.desde > VENTANA_MS) {
    if (porIp.size > 5000) porIp.clear();
    porIp.set(ip, { desde: ahora, conteo: 1 });
    return false;
  }
  actual.conteo += 1;
  return actual.conteo > LIMITE_IP;
}

const ipDe = (h = {}) => h['x-nf-client-connection-ip'] || String(h['x-forwarded-for'] || '').split(',')[0].trim() || 'desconocida';

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Método no permitido' });
  const bruto = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '');
  if (bruto.length > MAX_CUERPO) return json(413, { error: 'El mensaje es demasiado largo.' });
  let cuerpo;
  try { cuerpo = JSON.parse(bruto || '{}'); } catch { return json(400, { error: 'No pudimos leer el formulario.' }); }
  if (cuerpo?.sitio) return json(200, { ok: true }); // campo oculto: es un robot

  const { datos, error } = validarSolicitud(cuerpo);
  if (error) return json(400, { error });
  if (excedeIp(ipDe(event.headers))) return json(429, { error: 'Ya recibimos varias solicitudes. Intenta de nuevo en unos minutos.' });
  if (!brevoListo()) return json(503, { error: 'No pudimos enviar tu solicitud.' });

  const fila = (k, v) => (v ? `<tr><td style="padding:6px 14px 6px 0;color:#64748b;font-size:14px;vertical-align:top;white-space:nowrap;">${k}</td><td style="padding:6px 0;color:#0f172a;font-size:14px;overflow-wrap:anywhere;">${escapar(v)}</td></tr>` : '');
  const contenido = `
    <p style="margin:0 0 14px;font-size:16px;color:#1e293b;"><strong>Nueva solicitud de cotización</strong></p>
    <table style="margin:0 0 16px;border-collapse:collapse;">
      ${fila('Servicio', SERVICIOS[datos.servicio])}
      ${fila('Nombre', datos.nombre)}
      ${fila('Institución', datos.institucion)}
      ${fila('Correo', datos.correo)}
      ${fila('WhatsApp', datos.telefono)}
      ${fila('Cita', REUNIONES[datos.reunion] + (datos.ciudad ? ` en ${datos.ciudad}` : ''))}
      ${fila('Necesita', datos.necesidades.join(', '))}
    </table>
    ${datos.mensaje ? `<p style="margin:0 0 6px;color:#64748b;font-size:14px;">Mensaje:</p><p style="margin:0 0 16px;color:#0f172a;line-height:1.6;white-space:pre-wrap;">${escapar(datos.mensaje)}</p>` : ''}
    <p style="margin:0;color:#475569;font-size:14px;">Si respondes este correo, le llega directo a ${escapar(datos.nombre)}.</p>`;
  try {
    const equipo = await correosAvisoAdmin(supabaseListo() ? admin() : null);
    await enviarCorreo({
      para: [...equipo.filter((c) => c.toLowerCase() !== CORREO_FINANZAS), CORREO_FINANZAS],
      responderA: datos.correo,
      asunto: `Cotización HCE Empresarial: ${datos.servicio === 'curso' ? 'curso desde cero' : 'producción'} · ${datos.institucion}`,
      html: plantillaHce(contenido),
    });
    return json(200, { ok: true });
  } catch (err) {
    console.error('cotizacion: no se pudo enviar:', err.message);
    return json(502, { error: 'No pudimos enviar tu solicitud.' });
  }
};
