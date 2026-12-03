// Trabajo largo de la IA (función de fondo de Netlify: el sufijo -background le
// da hasta 15 minutos). Solo la lanza ia-pdf.js, con la firma de la fila.
// Traduce o resume el PDF y guarda el resultado en ia_resultados.
import { admin, isConfigured as supabaseListo } from './_supabase.js';
import { iaActiva, firmaValida, procesarFila } from './_ia.js';

export const handler = async (event) => {
  if (event.httpMethod !== 'POST' || !iaActiva() || !supabaseListo()) return { statusCode: 204 };
  let cuerpo = {};
  try { cuerpo = JSON.parse(event.body || '{}'); } catch { return { statusCode: 400 }; }
  if (!firmaValida(cuerpo.id, cuerpo.firma)) return { statusCode: 403 };
  await procesarFila(admin(), cuerpo.id);
  return { statusCode: 200 };
};
