// IA, fase 1: traducir y resumir PDF con Claude. Sin la llave no hace nada;
// con ella, cada PDF se procesa una vez y se respeta el tope mensual.
import process from 'node:process';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const falso = vi.hoisted(() => ({ tablas: {}, usuario: null, fetch: vi.fn(), actualizaciones: [], inserciones: [] }));

function consulta(tabla) {
  let filas = [...(falso.tablas[tabla] || [])];
  const q = {
    select: () => q,
    eq: (c, v) => { filas = filas.filter((f) => f[c] === v); return q; },
    gte: () => q,
    maybeSingle: () => Promise.resolve({ data: filas[0] || null, error: falso.tablas[`${tabla}:error`] || null }),
    single: () => Promise.resolve({ data: filas[0] || null, error: null }),
    then: (ok, mal) => Promise.resolve({ data: filas, error: null }).then(ok, mal),
    update: (cambios) => ({ eq: (c, v) => { falso.actualizaciones.push({ tabla, cambios, [c]: v }); return Promise.resolve({ error: null }); } }),
    insert: (nuevas) => {
      falso.inserciones.push({ tabla, nuevas });
      const fila = { id: 99, ...nuevas[0] };
      (falso.tablas[tabla] ||= []).push(fila);
      return { select: () => ({ single: () => Promise.resolve({ data: fila, error: null }) }) };
    },
  };
  return q;
}

vi.mock('../netlify/functions/_supabase.js', () => ({
  isConfigured: () => true,
  admin: () => ({
    from: consulta,
    storage: { from: () => ({ download: async () => ({ data: new Blob([new Uint8Array([37, 80, 68, 70])]), error: null }) }) },
  }),
  usuarioDesdeToken: async () => falso.usuario,
  cuentaHabilitada: async () => ({ habilitada: true }),
  accesoVigente: async () => ({ vigente: true }),
  esEsquemaFaltante: (e) => ['42P01', 'PGRST205'].includes(e?.code),
  json: (statusCode, cuerpo) => ({ statusCode, body: JSON.stringify(cuerpo) }),
}));

import { handler } from '../netlify/functions/ia-pdf.js';
import { procesarFila, costoUsd, firmar, firmaValida } from '../netlify/functions/_ia.js';

const llamar = (cuerpo) => handler({ httpMethod: 'POST', headers: { host: 'healthcareexp.com' }, body: JSON.stringify(cuerpo) }).then((r) => ({ ...r, datos: JSON.parse(r.body) }));

beforeEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'llave-de-prueba';
  falso.usuario = { id: 'alumna' };
  falso.actualizaciones = [];
  falso.inserciones = [];
  falso.fetch.mockReset();
  falso.fetch.mockResolvedValue({ ok: false, status: 202 });
  vi.stubGlobal('fetch', falso.fetch);
  falso.tablas = {
    curso_lecciones: [{ id: 5, course_id: 3, tipo: 'pdf' }],
    leccion_contenido: [{ leccion_id: 5, archivo_path: 'cursos/3/articulo.pdf' }],
    profiles: [{ id: 'alumna', rol: 'alumno' }],
    inscripciones: [{ id: 1, user_id: 'alumna', course_id: 3 }],
    ia_resultados: [],
  };
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('IA de los PDF: apagada sin llave', () => {
  it('dice que no está activa y no hace nada', async () => {
    expect((await llamar({ accion: 'estado' })).datos).toEqual({ activa: false });
    const r = await llamar({ leccionId: 5, tipo: 'resumen' });
    expect(r.statusCode).toBe(503);
    expect(falso.fetch).not.toHaveBeenCalled();
  });
});

describe('IA de los PDF: con llave', () => {
  beforeEach(() => { process.env.ANTHROPIC_API_KEY = 'sk-prueba'; });

  it('devuelve lo ya guardado sin volver a llamar a Claude', async () => {
    falso.tablas.ia_resultados = [{ id: 1, leccion_id: 5, tipo: 'resumen', archivo_path: 'cursos/3/articulo.pdf', estado: 'listo', contenido: '## De qué trata\nAlgo.' }];
    const r = await llamar({ leccionId: 5, tipo: 'resumen' });
    expect(r.datos).toEqual({ estado: 'listo', contenido: '## De qué trata\nAlgo.' });
    expect(falso.fetch).not.toHaveBeenCalled();
  });

  it('aparta la fila y lanza la función de fondo firmada', async () => {
    const r = await llamar({ leccionId: 5, tipo: 'traduccion' });
    expect(r.statusCode).toBe(202);
    expect(falso.inserciones[0].nuevas[0]).toMatchObject({ leccion_id: 5, tipo: 'traduccion', estado: 'procesando' });
    const [url, init] = falso.fetch.mock.calls[0];
    expect(url).toBe('https://healthcareexp.com/.netlify/functions/ia-pdf-background');
    const cuerpo = JSON.parse(init.body);
    expect(firmaValida(cuerpo.id, cuerpo.firma)).toBe(true);
    expect(firmaValida(cuerpo.id, 'falsa')).toBe(false);
  });

  it('no deja usarla a quien no está inscrito', async () => {
    falso.tablas.inscripciones = [];
    expect((await llamar({ leccionId: 5, tipo: 'resumen' })).statusCode).toBe(403);
  });

  it('respeta el tope mensual', async () => {
    falso.tablas.ia_resultados = [{ id: 7, leccion_id: 9, tipo: 'resumen', archivo_path: 'x.pdf', estado: 'listo', costo_usd: 20.5 }];
    const r = await llamar({ leccionId: 5, tipo: 'resumen' });
    expect(r.statusCode).toBe(429);
    expect(r.datos.estado).toBe('tope');
  });

  it('al consultar no lanza trabajos nuevos', async () => {
    falso.tablas.ia_resultados = [{ id: 1, leccion_id: 5, tipo: 'resumen', archivo_path: 'cursos/3/articulo.pdf', estado: 'error', error: 'PDF dañado' }];
    const r = await llamar({ leccionId: 5, tipo: 'resumen', consultar: true });
    expect(r.datos).toEqual({ estado: 'error', error: 'PDF dañado' });
    expect(falso.fetch).not.toHaveBeenCalled();
  });
});

describe('Procesar con Claude', () => {
  it('manda el PDF a Claude Opus 5.5 y guarda el resultado con su costo', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-prueba';
    falso.tablas.ia_resultados = [{ id: 1, leccion_id: 5, tipo: 'resumen', archivo_path: 'cursos/3/articulo.pdf', estado: 'procesando', costo_usd: 0 }];
    const peticiones = [];
    const cliente = { beta: { messages: { stream: (p) => { peticiones.push(p); return { finalMessage: async () => ({ model: 'claude-opus-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: '## De qué trata\nUn resumen.' }], usage: { input_tokens: 10000, output_tokens: 1000 } }) }; } } } };
    const { admin } = await import('../netlify/functions/_supabase.js');
    await procesarFila(admin(), 1, { cliente });
    expect(peticiones[0]).toMatchObject({ model: 'claude-opus-5-5', fallbacks: 'default', betas: ['server-side-fallback-2026-07-01'] });
    expect(peticiones[0].messages[0].content[0]).toMatchObject({ type: 'document', source: { media_type: 'application/pdf' } });
    const guardado = falso.actualizaciones.at(-1).cambios;
    expect(guardado).toMatchObject({ estado: 'listo', contenido: '## De qué trata\nUn resumen.', tokens_entrada: 10000, tokens_salida: 1000 });
    expect(guardado.costo_usd).toBeCloseTo(costoUsd({ input_tokens: 10000, output_tokens: 1000 }));
    expect(costoUsd({ input_tokens: 1e6, output_tokens: 1e6 })).toBe(24);
  });

  it('si Claude declina, la fila queda con error', async () => {
    falso.tablas.ia_resultados = [{ id: 2, leccion_id: 5, tipo: 'traduccion', archivo_path: 'cursos/3/articulo.pdf', estado: 'procesando' }];
    const cliente = { beta: { messages: { stream: () => ({ finalMessage: async () => ({ stop_reason: 'refusal', content: [], usage: {} }) }) } } };
    const { admin } = await import('../netlify/functions/_supabase.js');
    await procesarFila(admin(), 2, { cliente });
    expect(falso.actualizaciones.at(-1).cambios).toMatchObject({ estado: 'error' });
    expect(firmar(2)).toHaveLength(64);
  });
});
