// Respaldo mensual de certificados, a pedido de un admin (botón "Respaldo del
// mes" en la pestaña Certificado del curso).
//
// Es la misma tarea que respaldo-certificados.js hace sola el día 1, pero
// para el mes que se elija. Vive aparte porque Netlify no deja llamar por URL
// a una función programada en producción.
//
// Una función normal tiene ~10 s: cada llamada avanza lo que puede y responde
// `pendiente`; la pantalla vuelve a llamar hasta que llega `completo`, con los
// enlaces de descarga (firmados, 7 días). Si el mes ya estaba respaldado solo
// devuelve los enlaces.

import { admin, adminDesdeToken, isConfigured as supabaseListo, json, registrarAccionAdmin } from './_supabase.js';
import { generarRespaldoMes, mesAnteriorA, mesValido } from './respaldo-certificados.js';

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Método no permitido.' });
  if (!supabaseListo()) return json(500, { error: 'El servidor no está configurado.' });

  const quien = await adminDesdeToken(event.headers);
  if (!quien) return json(403, { error: 'Solo un administrador puede preparar el respaldo.' });

  let cuerpo = {};
  try {
    cuerpo = JSON.parse(event.body || '{}');
  } catch {
    return json(400, { error: 'Solicitud inválida.' });
  }
  const mes = String(cuerpo.mes || '');
  // Solo meses ya terminados: el respaldo de un mes en curso quedaría
  // incompleto y, por ser idempotente, ya no se rehará.
  if (!mesValido(mes) || mes > mesAnteriorA(new Date())) {
    return json(400, { error: 'Elige un mes que ya haya terminado.' });
  }

  try {
    const r = await generarRespaldoMes(admin(), { mes, limiteMs: 8000, reservaMs: 2500, conEnlaces: true });
    if (r.estado === 'completo' && !r.yaExistia) {
      await registrarAccionAdmin({ adminId: quien.id, accion: 'respaldo_certificados', detalle: { mes, total: r.total } });
    }
    return json(200, r);
  } catch (err) {
    console.error(`Respaldo manual de certificados ${mes}:`, err.message);
    return json(500, { error: err.message || 'No se pudo preparar el respaldo.' });
  }
};
