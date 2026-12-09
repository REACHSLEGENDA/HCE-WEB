// Requisitos del certificado (pedidos 2, 24, 25 y 26 de Jen): por defecto todo
// igual que antes; encuestas, promedio de exámenes, % del video y cursos sin
// certificado cuando Jen los elige en Reglas -> Certificado.
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---- Base de datos en memoria para el handler ------------------------------
const estado = { tablas: {}, usuario: { id: 'alumno' }, administrador: null, fallos: {} };

function database() {
  let siguienteId = 900;
  const valor = (fila, col) => (col.includes('->>') ? fila[col.split('->>')[0]]?.[col.split('->>')[1]] : fila[col]);
  return {
    from(tabla) {
      let operacion = 'select'; let valores; let individual = false; let desde = 0; let hasta = Infinity; let opciones = {};
      const filtros = []; const orden = [];
      const q = {
        select(_c, o = {}) { if (operacion === 'select') opciones = o; return q; },
        insert(v) { operacion = 'insert'; valores = v; return q; },
        update(v) { operacion = 'update'; valores = v; return q; },
        delete() { operacion = 'delete'; return q; },
        eq(k, v) { filtros.push((r) => String(valor(r, k)) === String(v)); return q; },
        neq(k, v) { filtros.push((r) => valor(r, k) !== v); return q; },
        in(k, v) { filtros.push((r) => v.includes(valor(r, k))); return q; },
        not(k, _op, v) { filtros.push((r) => valor(r, k) !== v); return q; },
        gte(k, v) { filtros.push((r) => valor(r, k) >= v); return q; },
        order(k, o = {}) { orden.push([k, o.ascending !== false]); return q; },
        range(a, b) { desde = a; hasta = b; return q; },
        limit(n) { hasta = n - 1; return q; },
        maybeSingle() { individual = true; return q; },
        single() { individual = true; return q; },
        then(resolve, reject) {
          const fallo = estado.fallos[`${tabla}:${operacion}`];
          if (fallo) return Promise.resolve({ data: null, error: { code: fallo, message: 'Falla simulada' } }).then(resolve, reject);
          const todos = (estado.tablas[tabla] ||= []);
          let filas = todos.filter((r) => filtros.every((f) => f(r)));
          if (operacion === 'insert') {
            filas = (Array.isArray(valores) ? valores : [valores]).map((v) => {
              const fila = { id: ++siguienteId, created_at: new Date().toISOString(), ...v };
              todos.push(fila);
              return fila;
            });
          } else if (operacion === 'update') filas.forEach((r) => Object.assign(r, valores));
          for (const [col, asc] of orden.slice().reverse()) filas.sort((a, b) => ((valor(a, col) > valor(b, col) ? 1 : valor(a, col) < valor(b, col) ? -1 : 0) * (asc ? 1 : -1)));
          const count = filas.length;
          filas = filas.slice(desde, hasta + 1);
          return Promise.resolve({ data: opciones.head ? null : individual ? (filas[0] || null) : filas, error: null, count }).then(resolve, reject);
        },
      };
      return q;
    },
  };
}

vi.mock('../netlify/functions/_supabase.js', () => ({
  admin: () => database(),
  isConfigured: () => true,
  usuarioDesdeToken: async () => estado.usuario,
  adminDesdeToken: async () => estado.administrador,
  cuentaHabilitada: async () => ({ habilitada: true }),
  accesoVigente: async () => ({ vigente: true }),
  esEsquemaFaltante: (e) => ['42P01', '42703', 'PGRST205', 'PGRST204'].includes(e?.code),
  registrarAccionAdmin: async () => {},
  json: (statusCode, body) => ({ statusCode, body: JSON.stringify(body) }),
}));

const {
  handler, evaluarRequisitos, normalizarReglasCertificado, describirRequisitos: describirServidor,
} = await import('../netlify/functions/certificado-emitir.js');
const { describirRequisitos, filaCertificado, certificadoPorDefecto, REGLAS_BASE, CERT_BASE } = await import('../src/lib/reglas.js');
const { reglasTrasConvertir, preguntasConvertibles } = await import('../src/lib/certificadosExamenFinal.js');
const { lugarRecuadroQr } = await import('../src/lib/certificados.js');

const pedir = (cuerpo) => handler({ httpMethod: 'POST', headers: { authorization: 'Bearer qa' }, body: JSON.stringify(cuerpo) });
const leer = (r) => JSON.parse(r.body);

// Curso como el VV Summit: fila de reglas VIEJA (sin columnas cert_*), video y examen final heredado.
function cursoBase() {
  estado.usuario = { id: 'alumno' };
  estado.administrador = null;
  estado.fallos = {};
  estado.tablas = {
    profiles: [{ id: 'alumno', rol: 'estudiante' }],
    courses: [{ id: 11, title: 'ECMO V-V Summit', vigencia_meses: null }],
    inscripciones: [{ id: 1, user_id: 'alumno', course_id: 11 }],
    curso_reglas: [{ course_id: 11, regla_finalizacion: 'examen_final', porcentaje_finalizacion: 100 }],
    curso_lecciones: [],
    leccion_progreso: [],
    student_progress: [{ user_id: 'alumno', course_id: 11, watch_percent: 40 }],
    questions: [{ id: 1, course_id: 11 }, { id: 2, course_id: 11 }],
    curso_eventos: [],
    certificates: [],
    evaluacion_intentos: [],
  };
}

// Curso por lecciones con encuesta y dos exámenes.
const LECCIONES = [
  { id: 201, course_id: 12, orden: 1, titulo: 'Bienvenida', tipo: 'video', obligatoria: true },
  { id: 202, course_id: 12, orden: 2, titulo: 'Examen módulo 1', tipo: 'examen', obligatoria: true },
  { id: 203, course_id: 12, orden: 3, titulo: 'Examen módulo 2', tipo: 'examen', obligatoria: true },
  { id: 204, course_id: 12, orden: 4, titulo: 'Encuesta de satisfacción', tipo: 'encuesta', obligatoria: false },
  { id: 205, course_id: 12, orden: 5, titulo: 'Módulo II', tipo: 'seccion', obligatoria: false },
];
const reglas = (fila = {}) => normalizarReglasCertificado({ regla_finalizacion: 'lecciones', ...fila });
const reales = LECCIONES.filter((l) => l.tipo !== 'seccion');
const progresoDe = (obj) => new Map(Object.entries(obj).map(([k, v]) => [Number(k), v]));
const todoCompleto = progresoDe({ 201: { completada: true, porcentaje: 100 }, 202: { completada: true }, 203: { completada: true } });

describe('Comportamiento por defecto (igual que antes)', () => {
  beforeEach(cursoBase);

  it('una fila vieja de reglas se lee con los valores de siempre', () => {
    const r = normalizarReglasCertificado({ regla_finalizacion: 'examen_final', porcentaje_finalizacion: 100 });
    expect(r).toMatchObject({ entrega: true, lecciones: null, encuestas: [], examenes: [], promedioMin: null, examenFinal: true, videoMin: null, posicionQr: 'abajo-derecha' });
    expect(normalizarReglasCertificado(null).regla).toBe('examen_final');
  });

  it('VV Summit sin convertir: pide el examen final heredado y no mira el video', async () => {
    const r = await pedir({ accion: 'emitir', courseId: 11 });
    expect(r.statusCode).toBe(409);
    expect(leer(r)).toMatchObject({ estado: 'examen-pendiente', error: 'Primero aprueba el examen final del curso.' });

    estado.tablas.curso_eventos.push({ user_id: 'alumno', course_id: 11, tipo: 'examen_enviado', datos: { aprobado: true, calificacion: 92, origen: 'servidor' } });
    const ok = await pedir({ accion: 'emitir', courseId: 11 });
    expect(ok.statusCode).toBe(200);
    expect(leer(ok).certificado.score).toBe(92);
    expect(estado.tablas.certificates).toHaveLength(1);
  });

  it('un examen aprobado que no calificó el servidor no cuenta', async () => {
    estado.tablas.curso_eventos.push({ user_id: 'alumno', course_id: 11, tipo: 'examen_enviado', datos: { aprobado: true, calificacion: 100, origen: 'navegador' } });
    expect((await pedir({ accion: 'emitir', courseId: 11 })).statusCode).toBe(409);
  });

  it('lecciones obligatorias pendientes: mismo mensaje de antes', () => {
    const { faltantes } = evaluarRequisitos({ reglas: reglas(), lecciones: reales, progreso: progresoDe({ 201: { completada: true } }) });
    expect(faltantes).toEqual([{ estado: 'lecciones-pendientes', mensaje: 'Te faltan 2 lecciones por completar antes del certificado.' }]);
  });

  it('regla por porcentaje: mismo cálculo y mensaje', () => {
    const { faltantes } = evaluarRequisitos({ reglas: reglas({ regla_finalizacion: 'porcentaje', porcentaje_finalizacion: 75 }), lecciones: reales, progreso: progresoDe({ 201: { completada: true }, 202: { completada: true } }) });
    expect(faltantes[0].mensaje).toBe('Para el certificado necesitas completar al menos el 75% de las lecciones (llevas 50%).');
  });

  it('curso de un solo video sin examen: pide el 90% del video', () => {
    const base = { reglas: reglas({ regla_finalizacion: 'examen_final' }), lecciones: [], preguntas: 0 };
    expect(evaluarRequisitos({ ...base, videoCurso: 89 }).faltantes[0].mensaje).toBe('Termina de ver el video del curso para obtener tu certificado.');
    expect(evaluarRequisitos({ ...base, videoCurso: 90 })).toEqual({ faltantes: [], score: 100 });
  });

  it('calificación: promedio de la mejor nota de cada examen de lección, o 100', () => {
    const intentos = [
      { leccion_id: 202, calificacion: 60, aprobado: false }, { leccion_id: 202, calificacion: 90, aprobado: true },
      { leccion_id: 203, calificacion: 70, aprobado: true }, { leccion_id: 204, calificacion: null, aprobado: null },
    ];
    expect(evaluarRequisitos({ reglas: reglas(), lecciones: reales, progreso: todoCompleto, intentos }).score).toBe(80);
    expect(evaluarRequisitos({ reglas: reglas(), lecciones: reales, progreso: todoCompleto }).score).toBe(100);
  });

  it('sin la migración (sin columnas nuevas) el aula y el checklist describen lo de siempre', () => {
    expect(describirRequisitos(REGLAS_BASE, { lecciones: LECCIONES, preguntas: 0 })).toEqual(['Completar las lecciones obligatorias']);
    expect(describirRequisitos(null, { lecciones: [], preguntas: 3 })).toEqual(['Aprobar el examen final']);
    expect(describirServidor(normalizarReglasCertificado(null), { lecciones: [], preguntas: 3 })).toEqual(['Aprobar el examen final']);
    expect(certificadoPorDefecto(filaCertificado(REGLAS_BASE))).toBe(true);
    expect(certificadoPorDefecto(filaCertificado({ ...REGLAS_BASE, cert_promedio_min: '', cert_video_min: '' }))).toBe(true);
    expect(Object.keys(CERT_BASE)).toContain('entrega_certificado');
  });

  it('una lista de lecciones copiada de otro curso se ignora (vuelve la regla de siempre)', () => {
    const { faltantes } = evaluarRequisitos({ reglas: reglas({ cert_lecciones: [9991, 9992] }), lecciones: reales, progreso: new Map() });
    expect(faltantes[0].mensaje).toBe('Te faltan 3 lecciones por completar antes del certificado.');
  });

  it('si falla una consulta, nunca se omiten requisitos', async () => {
    estado.fallos['curso_lecciones:select'] = 'XX000';
    expect((await pedir({ accion: 'emitir', courseId: 11 })).statusCode).toBe(500);
  });
});

describe('Encuestas requeridas', () => {
  it('pide contestar la encuesta elegida, con su nombre', () => {
    const { faltantes } = evaluarRequisitos({ reglas: reglas({ cert_encuestas: [204] }), lecciones: reales, progreso: todoCompleto });
    expect(faltantes).toEqual([{ estado: 'encuestas-pendientes', mensaje: 'Te falta contestar la encuesta “Encuesta de satisfacción”.' }]);
  });

  it('contestada (con intento o lección completada) ya no falta', () => {
    const r = reglas({ cert_encuestas: [204] });
    expect(evaluarRequisitos({ reglas: r, lecciones: reales, progreso: todoCompleto, intentos: [{ leccion_id: 204, calificacion: null, aprobado: null }] }).faltantes).toEqual([]);
    const conEncuesta = new Map(todoCompleto); conEncuesta.set(204, { completada: true });
    expect(evaluarRequisitos({ reglas: r, lecciones: reales, progreso: conEncuesta }).faltantes).toEqual([]);
  });

  it('dice todo lo que falta junto y el servidor lo devuelve en faltantes', async () => {
    cursoBase();
    estado.tablas.curso_reglas = [{ course_id: 11, regla_finalizacion: 'lecciones', cert_encuestas: [204], cert_examen_final: false }];
    estado.tablas.questions = [];
    estado.tablas.curso_lecciones = LECCIONES.map((l) => ({ ...l, course_id: 11 }));
    estado.tablas.leccion_progreso = [201, 202, 203].map((id) => ({ user_id: 'alumno', course_id: 11, leccion_id: id, completada: true, porcentaje: 100 }));
    const r = await pedir({ accion: 'emitir', courseId: 11 });
    expect(r.statusCode).toBe(409);
    expect(leer(r)).toMatchObject({ estado: 'encuestas-pendientes', error: 'Te falta contestar la encuesta “Encuesta de satisfacción”.' });
    expect(leer(r).faltantes).toHaveLength(1);

    const req = leer(await pedir({ accion: 'requisitos', courseId: 11 }));
    expect(req).toMatchObject({ entrega_certificado: true, cumplido: false, tiene_certificado: false });
    expect(req.requisitos).toEqual(['Completar las lecciones obligatorias', 'Contestar la encuesta “Encuesta de satisfacción”']);

    estado.tablas.evaluacion_intentos.push({ id: 1, user_id: 'alumno', course_id: 11, leccion_id: 204, calificacion: null, aprobado: null });
    expect((await pedir({ accion: 'emitir', courseId: 11 })).statusCode).toBe(200);
  });
});

describe('Promedio mínimo en exámenes de lección', () => {
  const intentos = [{ leccion_id: 202, calificacion: 60, aprobado: true }, { leccion_id: 203, calificacion: 70, aprobado: true }];

  it('promedio de los elegidos', () => {
    const r = reglas({ cert_examenes: [202, 203], cert_promedio_min: 70 });
    const { faltantes, score } = evaluarRequisitos({ reglas: r, lecciones: reales, progreso: todoCompleto, intentos });
    expect(faltantes).toEqual([{ estado: 'examenes-pendientes', mensaje: 'Tu promedio en los exámenes es 65%; se requiere 70%.' }]);
    expect(score).toBe(65);
    const mejor = [...intentos, { leccion_id: 202, calificacion: 80, aprobado: true }];
    expect(evaluarRequisitos({ reglas: r, lecciones: reales, progreso: todoCompleto, intentos: mejor })).toEqual({ faltantes: [], score: 75 });
  });

  it('mínimo en cada examen', () => {
    const r = reglas({ cert_examenes: [202, 203], cert_promedio_min: 65, cert_promedio_modo: 'cada_uno' });
    const { faltantes } = evaluarRequisitos({ reglas: r, lecciones: reales, progreso: todoCompleto, intentos });
    expect(faltantes.map((f) => f.mensaje)).toEqual(['En el examen “Examen módulo 1” tienes 60%; se requiere al menos 65%.']);
  });

  it('examen sin presentar y examen sin aprobar (sin mínimo propio)', () => {
    const r = reglas({ cert_lecciones: [201], cert_examenes: [202, 203] });
    const { faltantes } = evaluarRequisitos({ reglas: r, lecciones: reales, progreso: progresoDe({ 201: { completada: true } }), intentos: [{ leccion_id: 202, calificacion: 50, aprobado: false }] });
    expect(faltantes.map((f) => f.mensaje)).toEqual([
      'Te falta presentar el examen “Examen módulo 2”.',
      'Te falta aprobar el examen “Examen módulo 1”.',
    ]);
  });

  it('lecciones elegidas por Jen: solo esas, con su nombre', () => {
    const { faltantes } = evaluarRequisitos({ reglas: reglas({ cert_lecciones: [201, 202] }), lecciones: reales, progreso: progresoDe({ 201: { completada: true } }) });
    expect(faltantes).toEqual([{ estado: 'lecciones-pendientes', mensaje: 'Te falta completar la lección “Examen módulo 1”.' }]);
  });
});

describe('Porcentaje del video (webinars)', () => {
  it('curso sin lecciones: mide el video del curso con el % elegido', () => {
    const base = { reglas: reglas({ regla_finalizacion: 'examen_final', cert_video_min: 50, cert_examen_final: false }), lecciones: [], preguntas: 2 };
    expect(evaluarRequisitos({ ...base, videoCurso: 35 }).faltantes).toEqual([{ estado: 'video-pendiente', mensaje: 'Has visto el 35% del video; para el certificado se requiere al menos el 50%.' }]);
    expect(evaluarRequisitos({ ...base, videoCurso: 50 }).faltantes).toEqual([]);
  });

  it('VV Summit con 50%: pide el video y el examen final', async () => {
    cursoBase();
    estado.tablas.curso_reglas[0].cert_video_min = 50;
    estado.tablas.curso_eventos.push({ user_id: 'alumno', course_id: 11, tipo: 'examen_enviado', datos: { aprobado: true, calificacion: 88, origen: 'servidor' } });
    const r = await pedir({ accion: 'emitir', courseId: 11 });
    expect(leer(r)).toMatchObject({ estado: 'video-pendiente' });
    estado.tablas.student_progress[0].watch_percent = 55;
    const ok = await pedir({ accion: 'emitir', courseId: 11 });
    expect(ok.statusCode).toBe(200);
    expect(leer(ok).certificado.score).toBe(88);
  });

  it('una lección de video obligatoria cuenta como vista al llegar al %', () => {
    const r = reglas({ cert_video_min: 50 });
    const progreso = progresoDe({ 201: { completada: false, porcentaje: 55 }, 202: { completada: true }, 203: { completada: true } });
    expect(evaluarRequisitos({ reglas: r, lecciones: reales, progreso }).faltantes).toEqual([]);
    progreso.set(201, { completada: false, porcentaje: 20 });
    expect(evaluarRequisitos({ reglas: r, lecciones: reales, progreso }).faltantes.map((f) => f.estado)).toEqual(['lecciones-pendientes', 'video-pendiente']);
  });
});

describe('Curso sin certificado', () => {
  beforeEach(cursoBase);

  it('no se genera, ni para el alumno ni a mano', async () => {
    estado.tablas.curso_reglas[0].entrega_certificado = false;
    estado.tablas.curso_eventos.push({ user_id: 'alumno', course_id: 11, tipo: 'examen_enviado', datos: { aprobado: true, calificacion: 100, origen: 'servidor' } });
    const r = await pedir({ accion: 'emitir', courseId: 11 });
    expect(r.statusCode).toBe(409);
    expect(leer(r)).toMatchObject({ estado: 'sin-certificado', error: 'Este curso no entrega certificado.' });

    estado.administrador = { id: 'admin' };
    const aMano = await pedir({ accion: 'emitir', courseId: 11, userId: 'alumno' });
    expect(leer(aMano).estado).toBe('sin-certificado');
    expect(estado.tablas.certificates).toHaveLength(0);

    const req = leer(await pedir({ accion: 'requisitos', courseId: 11 }));
    expect(req).toMatchObject({ entrega_certificado: false, cumplido: false, faltantes: [], requisitos: [] });
  });

  it('quien ya lo tenía lo conserva', async () => {
    estado.tablas.curso_reglas[0].entrega_certificado = false;
    estado.tablas.certificates.push({ id: 5, user_id: 'alumno', course_id: 11, folio: 'FOL-123456', score: 90, pdf_url: '' });
    const r = await pedir({ accion: 'emitir', courseId: 11 });
    expect(r.statusCode).toBe(200);
    expect(leer(r)).toMatchObject({ nuevo: false, certificado: { folio: 'FOL-123456' } });
  });

  it('el checklist y el aula no describen requisitos', () => {
    expect(describirRequisitos({ entrega_certificado: false }, { lecciones: LECCIONES, preguntas: 3 })).toEqual([]);
  });
});

describe('Guardar requisitos y convertir el examen final', () => {
  it('valida y limpia los campos del certificado', () => {
    expect(filaCertificado({ cert_lecciones: ['3', 3, 'x'], cert_promedio_min: '70', cert_video_min: '', cert_qr_posicion: 'centro' }))
      .toMatchObject({ cert_lecciones: [3], cert_promedio_min: 70, cert_video_min: null, cert_qr_posicion: 'abajo-derecha', entrega_certificado: true });
    expect(() => filaCertificado({ cert_promedio_min: 120 })).toThrow('entre 1 y 100');
    expect(certificadoPorDefecto(filaCertificado({ entrega_certificado: false }))).toBe(false);
  });

  it('convertir: copia preguntas válidas y la regla pasa a lecciones', () => {
    expect(preguntasConvertibles([{ question_text: ' ¿ECMO? ', options: ['Sí', 'No'], correct_option_index: 1 }, { question_text: '', options: ['a'] }]))
      .toEqual([{ orden: 1, tipo: 'opcion', texto: '¿ECMO?', opciones: ['Sí', 'No'], correctas: [1], puntos: 1, obligatoria: true }, null]);
    expect(reglasTrasConvertir({ regla_finalizacion: 'examen_final', cert_lecciones: null, cert_examenes: [] }, 77))
      .toMatchObject({ regla_finalizacion: 'lecciones', cert_lecciones: null, cert_examenes: [77] });
    expect(reglasTrasConvertir({ regla_finalizacion: 'porcentaje', cert_lecciones: [1], cert_examenes: [5] }, 77))
      .toMatchObject({ regla_finalizacion: 'porcentaje', cert_lecciones: [1, 77], cert_examenes: [5] });
  });

  it('el QR va abajo a la derecha salvo que se elija otra esquina', () => {
    const medidas = { W: 1000, H: 700, anchoCaja: 100, altoCaja: 120, margen: 10 };
    expect(lugarRecuadroQr('abajo-derecha', medidas)).toEqual({ x: 890, y: 570 });
    expect(lugarRecuadroQr(undefined, medidas)).toEqual({ x: 890, y: 570 });
    expect(lugarRecuadroQr('arriba-izquierda', medidas)).toEqual({ x: 10, y: 10 });
  });
});

describe('Pendientes de emisión en Reportes: qué le falta a cada alumno', () => {
  const cursoConEncuesta = () => {
    cursoBase();
    estado.tablas.curso_reglas = [{ course_id: 11, regla_finalizacion: 'lecciones', cert_encuestas: [204], cert_examen_final: false }];
    estado.tablas.questions = [];
    estado.tablas.curso_lecciones = LECCIONES.map((l) => ({ ...l, course_id: 11 }));
    estado.tablas.leccion_progreso = [201, 202, 203].map((id) => ({ user_id: 'alumno', course_id: 11, leccion_id: id, completada: true, porcentaje: 100 }));
  };

  it('un administrador ve los faltantes del alumno, no los suyos', async () => {
    cursoConEncuesta();
    estado.usuario = { id: 'jen' };
    estado.tablas.profiles.push({ id: 'jen', rol: 'admin' });
    const req = leer(await pedir({ accion: 'requisitos', courseId: 11, userId: 'alumno' }));
    expect(req.cumplido).toBe(false);
    expect(req.faltantes.map((f) => f.estado)).toEqual(['encuestas-pendientes']);
  });

  it('un alumno no puede revisar a otro: siempre ve lo suyo', async () => {
    cursoConEncuesta();
    estado.tablas.profiles.push({ id: 'otro', rol: 'estudiante' });
    estado.tablas.inscripciones.push({ id: 2, user_id: 'otro', course_id: 11 });
    estado.usuario = { id: 'otro' };
    const req = leer(await pedir({ accion: 'requisitos', courseId: 11, userId: 'alumno' }));
    expect(req.faltantes.map((f) => f.estado)).toContain('lecciones-pendientes');
  });

  it('los mensajes se leen en tercera persona', async () => {
    const { enTerceraPersona } = await import('../src/lib/faltantesCertificado.js');
    expect(enTerceraPersona('Te falta contestar la encuesta “Final”.')).toBe('Le falta contestar la encuesta “Final”.');
    expect(enTerceraPersona('Primero aprueba el examen final del curso.')).toBe('Le falta aprobar el examen final del curso.');
    expect(enTerceraPersona('Para el certificado necesitas completar al menos el 80% de las lecciones (llevas 50%).'))
      .toBe('Para el certificado necesita completar al menos el 80% de las lecciones (lleva 50%).');
  });

  it('México, Mexico y "méxico " cuentan como un solo país', async () => {
    const { normalizarPais } = await import('../src/lib/paises.js');
    const variantes = ['México', 'Mexico', 'méxico ', 'México', 'MEXICO', 'Argentina ', 'argentina', 'Peru', 'Perú'];
    expect(new Set(variantes.map(normalizarPais))).toEqual(new Set(['México', 'Argentina', 'Perú']));
  });
});
