// IA, fase 1: traducir al español y resumir los PDF de las lecciones con Claude.
//
// Se enciende sola: mientras no exista ANTHROPIC_API_KEY en Netlify, iaActiva()
// es false, el aula no muestra los botones y nada llama a la API. Al guardar la
// llave en Netlify (Site configuration > Environment variables) y volver a
// publicar, los botones aparecen.
//
// Gasto: cada PDF se procesa una sola vez (supabase/ia-pdf.sql guarda el
// resultado). Además hay un tope mensual en dólares (IA_TOPE_MENSUAL_USD,
// 20 por omisión, lo que aprobó la Dra. Trejo); al llegar a él ya no se
// generan nuevos hasta el mes siguiente. Conviene poner también el límite de
// gasto en console.anthropic.com como segunda barrera.
import crypto from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';

export const MODELO = 'claude-opus-5-5';
// Precio de Claude Opus 5.5 por millón de tokens (USD), para el tope mensual.
const PRECIO_ENTRADA = 4;
const PRECIO_SALIDA = 20;
export const BUCKET_MATERIALES = 'curso-materiales';
// Límite de la API para un PDF: 32 MB por petición, y el base64 pesa ~33% más.
export const MAX_PDF_BYTES = 22 * 1024 * 1024;
// Una tarea "procesando" que lleva más de esto se dio por perdida y se rehace.
export const MINUTOS_ATASCO = 16;

export const iaActiva = () => Boolean(process.env.ANTHROPIC_API_KEY);
export const topeMensual = () => {
  const n = Number(process.env.IA_TOPE_MENSUAL_USD);
  return Number.isFinite(n) && n > 0 ? n : 20;
};

export const costoUsd = (usage = {}) => {
  const entrada = (usage.input_tokens || 0) + (usage.cache_creation_input_tokens || 0) * 1.25 + (usage.cache_read_input_tokens || 0) * 0.1;
  return Number(((entrada * PRECIO_ENTRADA + (usage.output_tokens || 0) * PRECIO_SALIDA) / 1e6).toFixed(4));
};

/** Lo gastado en el mes en curso (UTC), en dólares. */
export async function gastoDelMes(db, ahora = new Date()) {
  const inicio = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), 1)).toISOString();
  const { data, error } = await db.from('ia_resultados').select('costo_usd').gte('actualizado_en', inicio);
  if (error) throw new Error(error.message);
  return (data || []).reduce((t, f) => t + (Number(f.costo_usd) || 0), 0);
}

// La función de fondo es una URL pública: solo acepta llamadas firmadas con
// la llave de servicio (que nunca sale del servidor).
export const firmar = (id) => crypto.createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY || 'sin-llave').update(String(id)).digest('hex');
export const firmaValida = (id, firma) => {
  const esperada = Buffer.from(firmar(id));
  const recibida = Buffer.from(String(firma || ''));
  return esperada.length === recibida.length && crypto.timingSafeEqual(esperada, recibida);
};

// ---- Instrucciones ---------------------------------------------------------
// El resultado se muestra con TextoLeccion del aula, así que se pide solo el
// formato que ese componente entiende.
const SISTEMA = [
  'Eres el asistente académico de HCE – Healthcare Training Experience, una academia de educación médica continua en ECMO, cuidados críticos y simulación clínica.',
  'Tus lectores son médicos, enfermería y perfusionistas de Latinoamérica que estudian el material de su curso.',
  'Escribe en español de México, claro y profesional. Usa la terminología médica habitual en español y conserva las siglas de uso internacional (ECMO, VV, VA, ECPR, ELSO, etc.).',
  'Formato permitido, y ningún otro: "# " y "## " para títulos, "- " para viñetas, "1. " para listas numeradas, **negritas** y párrafos separados por una línea en blanco. No uses tablas, HTML ni bloques de código; si el documento trae una tabla, pásala a viñetas.',
  'Trabaja solo con lo que dice el documento: no agregues datos, cifras, dosis ni recomendaciones que no estén en él.',
].join('\n');

const PEDIDOS = {
  traduccion: {
    effort: 'medium',
    max_tokens: 64000,
    texto: [
      'Traduce al español este documento completo, en el mismo orden y sin resumir ni omitir partes.',
      'Respeta los títulos y subtítulos del original como "# " y "## ".',
      'Deja en su idioma original los nombres propios, los títulos de las referencias bibliográficas y los nombres de revistas.',
      'Omite encabezados y pies de página repetidos, números de página y avisos de derechos de autor.',
      'Si el documento ya está en español, responde únicamente: "Este documento ya está en español."',
    ].join('\n'),
  },
  resumen: {
    effort: 'medium',
    max_tokens: 8000,
    texto: [
      'Escribe un resumen de este documento para quien lo estudia en su curso. Usa exactamente estas secciones:',
      '## De qué trata',
      '(dos o tres frases)',
      '## Puntos clave',
      '(de 5 a 8 viñetas)',
      '## Qué significa para la práctica',
      '(de 3 a 5 viñetas)',
      '## Datos del documento',
      '(título, autores, revista o institución y año, solo los que aparezcan)',
      'Máximo 500 palabras.',
    ].join('\n'),
  },
};

/**
 * Manda el PDF a Claude y devuelve { contenido, usage, modelo, incompleto }.
 * Usa streaming porque una traducción larga tarda minutos.
 */
export async function procesarConClaude(pdfBytes, tipo, { cliente = null } = {}) {
  const pedido = PEDIDOS[tipo];
  if (!pedido) throw new Error(`Tipo de IA desconocido: ${tipo}`);
  const client = cliente || new Anthropic();
  const stream = client.beta.messages.stream({
    model: MODELO,
    max_tokens: pedido.max_tokens,
    // Si Claude declina la petición, la API la reintenta sola con el modelo
    // de respaldo que corresponda (server-side fallback).
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: pedido.effort },
    system: SISTEMA,
    messages: [{
      role: 'user',
      content: [
        { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: Buffer.from(pdfBytes).toString('base64') } },
        { type: 'text', text: pedido.texto },
      ],
    }],
  });
  const mensaje = await stream.finalMessage();
  if (mensaje.stop_reason === 'refusal') {
    throw new Error('La IA no pudo procesar este documento.');
  }
  const contenido = mensaje.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
  if (!contenido) throw new Error('La IA no devolvió texto para este documento.');
  return {
    contenido,
    usage: mensaje.usage || {},
    modelo: mensaje.model || MODELO,
    incompleto: mensaje.stop_reason === 'max_tokens',
  };
}

/**
 * Procesa una fila de ia_resultados: baja el PDF del bucket, llama a Claude y
 * guarda el resultado (o el error). La usa ia-pdf-background.js.
 */
export async function procesarFila(db, id, opciones = {}) {
  const { data: fila, error } = await db.from('ia_resultados').select('*').eq('id', Number(id)).maybeSingle();
  if (error) throw new Error(error.message);
  if (!fila || fila.estado !== 'procesando') return { omitido: true };

  const guardar = (cambios) => db.from('ia_resultados')
    .update({ ...cambios, actualizado_en: new Date().toISOString() })
    .eq('id', fila.id);

  try {
    const { data: archivo, error: errArchivo } = await db.storage.from(BUCKET_MATERIALES).download(fila.archivo_path);
    if (errArchivo || !archivo) throw new Error('No se pudo leer el PDF de la lección.');
    const bytes = Buffer.from(await archivo.arrayBuffer());
    if (bytes.length > MAX_PDF_BYTES) throw new Error('El PDF es demasiado grande para la IA (más de 22 MB).');

    const r = await procesarConClaude(bytes, fila.tipo, opciones);
    const nota = r.incompleto
      ? '\n\n**Nota:** el documento es muy largo y la traducción llegó hasta aquí. Consulta el PDF original para el resto.'
      : '';
    await guardar({
      estado: 'listo',
      contenido: r.contenido + nota,
      error: null,
      modelo: r.modelo,
      tokens_entrada: r.usage.input_tokens || 0,
      tokens_salida: r.usage.output_tokens || 0,
      costo_usd: (Number(fila.costo_usd) || 0) + costoUsd(r.usage),
    });
    return { listo: true };
  } catch (err) {
    console.error('IA PDF', fila.id, err.message);
    await guardar({ estado: 'error', error: err.message || 'No se pudo procesar el documento.' });
    return { error: err.message };
  }
}
