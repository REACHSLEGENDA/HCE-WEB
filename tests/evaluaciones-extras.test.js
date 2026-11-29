// Exámenes y encuestas (29 nov 2026): reacomodar opciones, explicación por
// pregunta, fechas de apertura y cierre, testimonios desde la encuesta y
// "Restablecer intentos". Sin red ni Supabase real: base simulada en memoria.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const falso = vi.hoisted(() => ({ tablas: {}, usuario: { id: 'alumno-1' }, administrador: null, bitacora: [] }));

function consulta(tabla) {
  const filtros = [];
  let operacion = 'select';
  let valores = null;
  let uno = false;
  let tope = Infinity;
  const q = {
    select: () => q,
    eq: (k, v) => { filtros.push((r) => String(r[k]) === String(v)); return q; },
    in: (k, lista) => { filtros.push((r) => lista.map(String).includes(String(r[k]))); return q; },
    order: () => q,
    limit: (n) => { tope = n; return q; },
    maybeSingle: () => { uno = true; return q; },
    single: () => { uno = true; return q; },
    insert: (v) => { operacion = 'insert'; valores = v; return q; },
    upsert: (v) => { operacion = 'upsert'; valores = v; return q; },
    update: (v) => { operacion = 'update'; valores = v; return q; },
    delete: () => { operacion = 'delete'; return q; },
    then: (resolve, reject) => {
      const filas = (falso.tablas[tabla] ||= []);
      const elegidas = filas.filter((r) => filtros.every((f) => f(r)));
      let data = null;
      if (operacion === 'insert' || operacion === 'upsert') filas.push(...(Array.isArray(valores) ? valores : [valores]));
      else if (operacion === 'update') elegidas.forEach((r) => Object.assign(r, valores));
      else if (operacion === 'delete') { falso.tablas[tabla] = filas.filter((r) => !elegidas.includes(r)); data = elegidas; }
      else data = uno ? (elegidas[0] ?? null) : elegidas.slice(0, tope);
      return Promise.resolve({ data, error: null }).then(resolve, reject);
    },
  };
  return q;
}

vi.mock('../netlify/functions/_supabase.js', () => ({
  admin: () => ({ from: consulta }),
  usuarioDesdeToken: async () => falso.usuario,
  adminDesdeToken: async () => falso.administrador,
  registrarAccionAdmin: async (datos) => { falso.bitacora.push(datos); },
  cuentaHabilitada: async () => ({ habilitada: true }),
  accesoVigente: async () => ({ vigente: true }),
  isConfigured: () => true,
  json: (statusCode, cuerpo) => ({ statusCode, body: JSON.stringify(cuerpo) }),
}));
vi.mock('../netlify/functions/_notificaciones.js', () => ({ notificar: async () => ({ enviadas: 0 }) }));

import { handler, resultadoVisible, ventanaEvaluacion, testimonioDe, GRACIA_CIERRE_MIN } from '../netlify/functions/evaluacion-enviar.js';
import { handler as handlerAdmin } from '../netlify/functions/evaluacion-admin.js';
import {
  moverOpcion, moverOpcionRepaso, estadoFechas, esSi, aFechaLocal, deFechaLocal,
  GRACIA_CIERRE_MIN as GRACIA_CLIENTE,
} from '../src/lib/evaluacionesLogica.js';
import { firmaEvaluacion } from '../src/lib/borradorEvaluacion.js';

const evento = (cuerpo) => ({ httpMethod: 'POST', headers: { authorization: 'Bearer x' }, body: JSON.stringify(cuerpo) });
const cuerpoDe = (r) => JSON.parse(r.body);
const HORA = 3600 * 1000;

// ---- 37. Reacomodar las opciones ---------------------------------------------------

describe('Reacomodar opciones de respuesta', () => {
  it('la respuesta correcta sigue a su opción al subirla o bajarla', () => {
    const opciones = ['Heparina', 'Oxígeno', 'Bomba centrífuga', 'Oxigenador'];
    // Correcta: "Bomba centrífuga" (índice 2). Se sube al primer lugar.
    const r = moverOpcion(opciones, [2], 2, 0);
    expect(r.opciones).toEqual(['Bomba centrífuga', 'Heparina', 'Oxígeno', 'Oxigenador']);
    expect(r.correctas).toEqual([0]);
    expect(r.opciones[r.correctas[0]]).toBe('Bomba centrífuga');
    // Se baja otra opción que no es la correcta: la correcta se recorre.
    const r2 = moverOpcion(r.opciones, r.correctas, 1, 3);
    expect(r2.opciones[r2.correctas[0]]).toBe('Bomba centrífuga');
  });

  it('con varias correctas, todas siguen a sus opciones', () => {
    const opciones = ['A', 'B', 'C', 'D'];
    const r = moverOpcion(opciones, [0, 3], 3, 1);
    expect(r.opciones).toEqual(['A', 'D', 'B', 'C']);
    expect(r.correctas.map((c) => r.opciones[c]).sort()).toEqual(['A', 'D']);
  });

  it('fuera de rango no cambia nada', () => {
    expect(moverOpcion(['A', 'B'], [1], 0, 5)).toEqual({ opciones: ['A', 'B'], correctas: [1] });
  });

  it('en el repaso la única correcta también sigue a su opción', () => {
    const p = { pregunta: '¿Qué es ECMO?', opciones: ['Un fármaco', 'Soporte extracorpóreo', 'Un ventilador'], correcta: 1, explicacion: 'x' };
    const r = moverOpcionRepaso(p, 1, 2);
    expect(r.opciones).toEqual(['Un fármaco', 'Un ventilador', 'Soporte extracorpóreo']);
    expect(r.opciones[r.correcta]).toBe('Soporte extracorpóreo');
    expect(r.explicacion).toBe('x');
  });
});

// ---- Servidor: examen de base ------------------------------------------------------

const PREGUNTA = { id: 1, leccion_id: 900, tipo: 'opcion', texto: '¿Qué mide el ACT?', opciones: ['Coagulación', 'Saturación'], puntos: 1, obligatoria: true };

function examen(config = {}) {
  falso.usuario = { id: 'alumno-1' };
  falso.administrador = null;
  falso.bitacora = [];
  falso.tablas = {
    profiles: [{ id: 'alumno-1', rol: 'estudiante' }, { id: 'admin-1', rol: 'admin' }],
    curso_lecciones: [{ id: 900, course_id: 7, tipo: 'examen', titulo: 'Diagnóstico' }],
    inscripciones: [{ id: 1, user_id: 'alumno-1', course_id: 7 }],
    evaluacion_config: [{ leccion_id: 900, min_aprobacion: 80, mostrar_marcas: true, mostrar_correctas: 'siempre', ...config }],
    evaluacion_preguntas: [{ ...PREGUNTA }],
    evaluacion_claves: [{ pregunta_id: 1, correctas: [0], explicacion: 'El ACT mide el tiempo de coagulación activado.' }],
    evaluacion_intentos: [],
    leccion_progreso: [],
    testimonials: [],
  };
}

// ---- 38. Explicación por pregunta --------------------------------------------------

describe('Explicación por pregunta', () => {
  beforeEach(() => examen());

  it('no sale mientras le queden intentos, aunque las correctas sean "Siempre"', async () => {
    falso.tablas.evaluacion_config[0].intentos_max = 3;
    const r = cuerpoDe(await handler(evento({ leccionId: 900, respuestas: { 1: 1 } })));
    expect(r.aprobado).toBe(false);
    expect(r.intentosRestantes).toBe(2);
    expect(r.explicaciones).toBeNull();
    expect(JSON.stringify(r)).not.toContain('coagulación activado');
    expect(r.detalle).toEqual({ 1: { correcta: false } });
  });

  it('sin límite de intentos y reprobado tampoco sale', async () => {
    const r = cuerpoDe(await handler(evento({ leccionId: 900, respuestas: { 1: 1 } })));
    expect(r.explicaciones).toBeNull();
  });

  it('sale con las correctas en el último intento', async () => {
    falso.tablas.evaluacion_config[0].intentos_max = 1;
    const r = cuerpoDe(await handler(evento({ leccionId: 900, respuestas: { 1: 1 } })));
    expect(r.intentosRestantes).toBe(0);
    expect(r.explicaciones).toEqual({ 1: 'El ACT mide el tiempo de coagulación activado.' });
    expect(r.detalle[1].correctas).toEqual([0]);
  });

  it('con "Nunca" no sale ni al aprobar', async () => {
    falso.tablas.evaluacion_config[0].mostrar_correctas = 'nunca';
    const r = cuerpoDe(await handler(evento({ leccionId: 900, respuestas: { 1: 0 } })));
    expect(r.aprobado).toBe(true);
    expect(r.explicaciones).toBeNull();
  });

  it('con "Solo si aprueba" sale al aprobar y no al reprobar sin intentos', () => {
    const base = { esExamen: true, calificacion: 0, correctas: 0, calificables: 1, detalle: { 1: { correcta: false, correctas: [0] } }, explicaciones: [[1, 'Porque sí.']] };
    const config = { mostrar_correctas: 'al_aprobar' };
    expect(resultadoVisible({ ...base, config, aprobado: true }).explicaciones).toEqual({ 1: 'Porque sí.' });
    expect(resultadoVisible({ ...base, config, aprobado: false }).explicaciones).toBeNull();
    expect(resultadoVisible({ ...base, config: { mostrar_correctas: 'siempre' }, aprobado: false, puedeReintentar: true }).explicaciones).toBeNull();
  });

  it('en una encuesta se muestra al enviarla (no hay nada que regalar)', () => {
    const r = resultadoVisible({ config: {}, esExamen: false, explicaciones: [[5, 'Gracias: esto nos ayuda a mejorar.'], [6, '  ']] });
    expect(r.explicaciones).toEqual({ 5: 'Gracias: esto nos ayuda a mejorar.' });
  });

  it('sin la columna (migración sin correr) no pasa nada', async () => {
    falso.tablas.evaluacion_config[0].intentos_max = 1;
    delete falso.tablas.evaluacion_claves[0].explicacion;
    const r = await handler(evento({ leccionId: 900, respuestas: { 1: 1 } }));
    expect(r.statusCode).toBe(200);
    expect(cuerpoDe(r).explicaciones).toBeNull();
  });
});

// ---- 46. Mensaje al aprobar y al no aprobar ----------------------------------------

describe('Mensaje en la pantalla de resultado', () => {
  beforeEach(() => examen({ mensaje_aprobado: '¡Muy bien!', mensaje_reprobado: 'Las respuestas no estarán visibles hasta la finalización del curso' }));

  it('devuelve el de no aprobar o el de aprobar', async () => {
    expect(cuerpoDe(await handler(evento({ leccionId: 900, respuestas: { 1: 1 } }))).mensaje)
      .toBe('Las respuestas no estarán visibles hasta la finalización del curso');
    expect(cuerpoDe(await handler(evento({ leccionId: 900, respuestas: { 1: 0 } }))).mensaje).toBe('¡Muy bien!');
  });
});

// ---- 43. Fechas de apertura y cierre -----------------------------------------------

describe('Fechas de apertura y cierre en el servidor', () => {
  const ahora = Date.parse('2026-12-01T18:00:00Z');

  it('sin fechas (o sin las columnas) siempre está abierta', () => {
    expect(ventanaEvaluacion({}, { ahora }).abierta).toBe(true);
    expect(ventanaEvaluacion({ abre_en: null, cierra_en: null }, { ahora }).abierta).toBe(true);
  });

  it('antes de abrir y después de cerrar no se recibe', () => {
    const antes = ventanaEvaluacion({ abre_en: '2026-12-02T14:00:00Z' }, { ahora });
    expect(antes).toMatchObject({ abierta: false, estado: 'por-abrir' });
    expect(antes.error).toMatch(/se abre el 2 de diciembre de 2026/);
    const despues = ventanaEvaluacion({ cierra_en: '2026-12-01T05:59:00Z' }, { ahora });
    expect(despues).toMatchObject({ abierta: false, estado: 'cerrada' });
    expect(despues.error).toMatch(/cerró el 30 de noviembre de 2026/);
  });

  it('quien empezó antes del cierre tiene unos minutos de gracia, y nada más', () => {
    const config = { cierra_en: new Date(ahora - 5 * 60 * 1000).toISOString() };
    const empezo = new Date(ahora - 40 * 60 * 1000).toISOString();
    expect(ventanaEvaluacion(config, { ahora, iniciadoEn: empezo }).abierta).toBe(true);
    expect(ventanaEvaluacion(config, { ahora: ahora + GRACIA_CIERRE_MIN * 60 * 1000, iniciadoEn: empezo }).abierta).toBe(false);
    // Sin inicio, o con un inicio después del cierre, no hay gracia.
    expect(ventanaEvaluacion(config, { ahora }).abierta).toBe(false);
    expect(ventanaEvaluacion(config, { ahora, iniciadoEn: new Date(ahora).toISOString() }).abierta).toBe(false);
    expect(GRACIA_CLIENTE).toBe(GRACIA_CIERRE_MIN);
  });

  it('el alumno ve lo mismo que decide el servidor', () => {
    expect(estadoFechas({ abre_en: '2026-12-02T14:00:00Z' }, ahora).estado).toBe('por-abrir');
    expect(estadoFechas({ abre_en: '2026-11-30T14:00:00Z', cierra_en: '2026-12-02T14:00:00Z' }, ahora).estado).toBe('abierta');
    expect(estadoFechas({ cierra_en: '2026-12-01T17:00:00Z' }, ahora).estado).toBe('cerrada');
    expect(estadoFechas(null, ahora).estado).toBe('abierta');
  });

  it('las fechas del editor van y vuelven sin moverse', () => {
    const iso = deFechaLocal('2026-12-05T08:30');
    expect(aFechaLocal(iso)).toBe('2026-12-05T08:30');
    expect(deFechaLocal('')).toBeNull();
  });

  it('rechaza el envío fuera de fechas y no guarda el intento', async () => {
    examen({ abre_en: new Date(Date.now() + 2 * HORA).toISOString() });
    let r = await handler(evento({ leccionId: 900, respuestas: { 1: 0 } }));
    expect(r.statusCode).toBe(409);
    expect(cuerpoDe(r).estado).toBe('por-abrir');

    examen({ cierra_en: new Date(Date.now() - HORA).toISOString() });
    r = await handler(evento({ leccionId: 900, respuestas: { 1: 0 } }));
    expect(r.statusCode).toBe(409);
    expect(cuerpoDe(r).estado).toBe('cerrada');
    expect(falso.tablas.evaluacion_intentos).toHaveLength(0);
  });

  it('dentro de fechas se recibe; el administrador lo prueba siempre', async () => {
    examen({ abre_en: new Date(Date.now() - HORA).toISOString(), cierra_en: new Date(Date.now() + HORA).toISOString() });
    expect((await handler(evento({ leccionId: 900, respuestas: { 1: 0 } }))).statusCode).toBe(200);

    examen({ cierra_en: new Date(Date.now() - HORA).toISOString() });
    falso.usuario = { id: 'admin-1' };
    const r = await handler(evento({ leccionId: 900, respuestas: { 1: 0 } }));
    expect(r.statusCode).toBe(200);
    expect(cuerpoDe(r).simulado).toBe(true);
  });
});

// ---- 28. Testimonio desde la encuesta ----------------------------------------------

function encuesta({ permiso = ['Sí', 'No'], categoria = 'ECMO Nursing Care' } = {}) {
  examen();
  falso.tablas.curso_lecciones = [{ id: 950, course_id: 7, tipo: 'encuesta', titulo: 'Satisfacción' }];
  falso.tablas.evaluacion_config = [{ leccion_id: 950, testimonio_categoria: categoria }];
  falso.tablas.evaluacion_preguntas = [
    { id: 11, leccion_id: 950, tipo: 'escala', texto: '¿Qué te pareció?', opciones: ['1', '2', '3', '4', '5'], obligatoria: true },
    { id: 12, leccion_id: 950, tipo: 'abierta', texto: 'Tu comentario sobre el curso', opciones: [], obligatoria: false, rol: 'testimonio_comentario' },
    { id: 13, leccion_id: 950, tipo: 'opcion', texto: '¿Nos permites publicarlo en la Comunidad de HCE?', opciones: permiso, obligatoria: false, rol: 'testimonio_permiso' },
  ];
  falso.tablas.evaluacion_claves = [];
}

describe('Testimonio desde la encuesta de satisfacción', () => {
  it('si dice que sí y hay comentario, se publica en la Comunidad', async () => {
    encuesta();
    const r = await handler(evento({ leccionId: 950, respuestas: { 11: 4, 12: '  Excelente curso, muy práctico.  ', 13: 0 } }));
    expect(r.statusCode).toBe(200);
    expect(cuerpoDe(r).testimonio).toBe(true);
    expect(falso.tablas.testimonials).toEqual([
      { user_id: 'alumno-1', experience: 'ECMO Nursing Care', content: 'Excelente curso, muy práctico.', rating: 4 },
    ]);
    expect(falso.tablas.leccion_progreso[0]).toMatchObject({ leccion_id: 950, completada: true });
  });

  it('si dice que no, o no escribe comentario, no se publica', async () => {
    encuesta();
    await handler(evento({ leccionId: 950, respuestas: { 11: 5, 12: 'Muy bueno', 13: 1 } }));
    expect(falso.tablas.testimonials).toHaveLength(0);
    encuesta();
    const r = await handler(evento({ leccionId: 950, respuestas: { 11: 5, 13: 0 } }));
    expect(cuerpoDe(r).testimonio).toBe(false);
    expect(falso.tablas.testimonials).toHaveLength(0);
  });

  it('reconoce el "Sí" por el texto aunque se hayan reacomodado las opciones', () => {
    const preguntas = [
      { id: 12, tipo: 'abierta', rol: 'testimonio_comentario' },
      { id: 13, tipo: 'opcion', rol: 'testimonio_permiso', opciones: ['No', 'Sí, con gusto'] },
    ];
    expect(testimonioDe({ preguntas, limpias: { 12: 'Gracias', 13: 1 }, config: { testimonio_categoria: 'ECMO SIM' } }))
      .toEqual({ experience: 'ECMO SIM', content: 'Gracias', rating: 5 });
    expect(testimonioDe({ preguntas, limpias: { 12: 'Gracias', 13: 0 }, config: { testimonio_categoria: 'ECMO SIM' } })).toBeNull();
    expect(esSi('Si')).toBe(true);
    expect(esSi('Siempre')).toBe(false);
  });

  it('sin categoría del foro no se publica', async () => {
    encuesta({ categoria: null });
    await handler(evento({ leccionId: 950, respuestas: { 11: 5, 12: 'Muy bueno', 13: 0 } }));
    expect(falso.tablas.testimonials).toHaveLength(0);
  });

  it('no repite el mismo comentario si se restableció la encuesta', async () => {
    encuesta();
    await handler(evento({ leccionId: 950, respuestas: { 11: 5, 12: 'Muy bueno', 13: 0 } }));
    falso.tablas.evaluacion_intentos = [];
    await handler(evento({ leccionId: 950, respuestas: { 11: 5, 12: 'Muy bueno', 13: 0 } }));
    expect(falso.tablas.testimonials).toHaveLength(1);
  });
});

// ---- 47. Restablecer intentos ------------------------------------------------------

describe('Restablecer intentos', () => {
  beforeEach(() => {
    examen();
    falso.tablas.evaluacion_intentos = [
      { id: 1, leccion_id: 900, user_id: 'alumno-1', numero: 1, calificacion: 0, aprobado: false, enviado_en: '2026-11-28T10:00:00Z' },
      { id: 2, leccion_id: 900, user_id: 'otro', numero: 1, calificacion: 100, aprobado: true },
    ];
    falso.tablas.leccion_progreso = [
      { user_id: 'alumno-1', leccion_id: 900, completada: false, porcentaje: 0 },
      { user_id: 'alumno-1', leccion_id: 101, completada: true, porcentaje: 100 },
    ];
  });

  it('solo un administrador puede hacerlo', async () => {
    const r = await handlerAdmin(evento({ accion: 'restablecer', userId: 'alumno-1', leccionId: 900 }));
    expect(r.statusCode).toBe(403);
    expect(falso.tablas.evaluacion_intentos).toHaveLength(2);
  });

  it('borra los intentos y el avance de esa lección, y lo deja en la bitácora', async () => {
    falso.administrador = { id: 'admin-1' };
    const r = await handlerAdmin(evento({ accion: 'restablecer', userId: 'alumno-1', leccionId: 900 }));
    expect(r.statusCode).toBe(200);
    expect(cuerpoDe(r).borrados).toBe(1);
    expect(falso.tablas.evaluacion_intentos.map((i) => i.user_id)).toEqual(['otro']);
    expect(falso.tablas.leccion_progreso).toEqual([{ user_id: 'alumno-1', leccion_id: 101, completada: true, porcentaje: 100 }]);
    expect(falso.bitacora[0]).toMatchObject({ adminId: 'admin-1', accion: 'evaluacion_restablecida', objetivoUserId: 'alumno-1', courseId: 7 });
    expect(falso.bitacora[0].detalle.intentos_borrados).toHaveLength(1);
  });
});

// ---- Borrador del alumno -------------------------------------------------------------

describe('Borrador del examen', () => {
  it('cambiar mensajes, fechas o la categoría del testimonio no invalida el borrador', () => {
    const datos = { config: { min_aprobacion: 80 }, preguntas: [PREGUNTA] };
    const otra = { ...datos, config: { ...datos.config, mensaje_aprobado: 'Hola', abre_en: '2026-12-01T00:00:00Z', cierra_en: null, testimonio_categoria: 'ECMO SIM' } };
    expect(firmaEvaluacion(otra, 'examen')).toBe(firmaEvaluacion(datos, 'examen'));
  });
});
