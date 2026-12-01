// Correo de bienvenida por curso (pedido de la directora, 1 dic): se edita en
// el portal, sale solo al inscribir (una vez por persona y curso) en lugar
// del aviso general, y también a quien paga Nursing. Brevo y Supabase son
// simulados: no sale ningún correo.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const brevo = vi.hoisted(() => ({ lote: vi.fn(), suelto: vi.fn() }));
vi.mock('../netlify/functions/_brevo.js', () => ({
  isConfigured: () => true,
  enviarCorreoLote: brevo.lote,
  enviarCorreo: brevo.suelto,
}));
vi.mock('../netlify/functions/_supabase.js', () => ({
  cuentaHabilitada: async () => ({ habilitada: true }),
  accesoVigente: async () => ({ porGrupo: false }),
}));

const {
  htmlBienvenida, htmlVistaPrevia, limpiarCampos, saludoPara, valoresEfectivos, enviarBienvenida,
} = await import('../netlify/functions/_correoBienvenida.js');
const { inscribir, inscribirPorPago } = await import('../netlify/functions/_inscripciones.js');

// ---------------------------------------------------------------------------
// Supabase en memoria: lo justo para estas consultas (eq, in, or, upsert con
// onConflict/ignoreDuplicates, insert con llaves únicas, update y delete).
// ---------------------------------------------------------------------------
const UNICOS = {
  inscripciones: ['user_id', 'course_id'],
  notificaciones_enviadas: ['notificacion_id', 'clave'],
  notificaciones_portal: ['user_id', 'clave'],
  correos_bienvenida_enviados: ['course_id', 'email'],
  preinscripciones: ['email', 'course_id'],
};

function crearDb(tablas) {
  let siguienteId = 1000;
  const from = (tabla) => {
    const e = { op: 'select', filtros: [], filas: [], opciones: {}, cambios: null, limite: null };
    const coincide = (f) => e.filtros.every((fn) => fn(f));
    const ejecutar = async () => {
      const datos = tablas[tabla];
      if (!datos) return { data: null, error: { code: '42P01', message: `relation "${tabla}" does not exist` } };
      if (e.op === 'select') {
        const lista = datos.filter(coincide);
        return { data: e.limite ? lista.slice(0, e.limite) : lista, error: null };
      }
      if (e.op === 'update') {
        datos.filter(coincide).forEach((f) => Object.assign(f, e.cambios));
        return { data: null, error: null };
      }
      if (e.op === 'delete') {
        tablas[tabla] = datos.filter((f) => !coincide(f));
        return { data: null, error: null };
      }
      const llave = e.opciones.onConflict ? e.opciones.onConflict.split(',') : UNICOS[tabla] || [];
      const tocadas = [];
      for (const fila of e.filas) {
        const previa = llave.length ? datos.find((d) => llave.every((c) => d[c] === fila[c])) : null;
        if (previa) {
          if (e.op === 'insert') return { data: null, error: { code: '23505', message: 'duplicate key' } };
          if (!e.opciones.ignoreDuplicates) { Object.assign(previa, fila); tocadas.push(previa); }
          continue;
        }
        const nueva = { id: siguienteId++, ...fila };
        datos.push(nueva);
        tocadas.push(nueva);
      }
      return { data: tocadas, error: null };
    };
    const q = {
      select: () => q,
      eq: (c, v) => { e.filtros.push((f) => f[c] === v); return q; },
      neq: (c, v) => { e.filtros.push((f) => f[c] !== v); return q; },
      is: (c, v) => { e.filtros.push((f) => (f[c] ?? null) === v); return q; },
      in: (c, vs) => { e.filtros.push((f) => vs.includes(f[c])); return q; },
      or: (expr) => {
        const n = Number(/course_id\.eq\.(\d+)/.exec(expr)[1]);
        e.filtros.push((f) => f.course_id == null || f.course_id === n);
        return q;
      },
      order: () => q,
      limit: (n) => { e.limite = n; return q; },
      range: () => q,
      insert: (filas) => { e.op = 'insert'; e.filas = filas; return q; },
      upsert: (filas, opciones = {}) => { e.op = 'upsert'; e.filas = filas; e.opciones = opciones; return q; },
      update: (cambios) => { e.op = 'update'; e.cambios = cambios; return q; },
      delete: () => { e.op = 'delete'; return q; },
      maybeSingle: () => ejecutar().then((r) => ({ data: r.data?.[0] ?? null, error: r.error })),
      single: () => ejecutar().then((r) => ({ data: r.data?.[0] ?? null, error: r.error })),
      then: (ok, mal) => ejecutar().then(ok, mal),
    };
    return q;
  };
  return { from, tablas };
}

const ANA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function base({ activo = true, programa = null } = {}) {
  return crearDb({
    courses: [{ id: 7, title: 'Entrenamiento ECMO HCE' }],
    profiles: [{ id: ANA, email: 'ana@hospital.test', nombre_completo: 'Ana López' }],
    inscripciones: [],
    correos_bienvenida: [{ course_id: 7, activo, asunto: null, titulo: null, sede: 'Hospital Obrero, Bolivia', fechas: 'Del 30 de noviembre al 3 de diciembre', mensaje: null, pasos: null, boton_texto: null, programa }],
    correos_bienvenida_enviados: [],
    notificaciones: [{ id: 1, evento: 'inscrito_curso', destinatario: 'alumno', activo: true, course_id: null, asunto: 'Inscrito en {curso}', cuerpo: 'Hola {nombre}' }],
    notificaciones_enviadas: [],
    notificaciones_portal: [],
    preinscripciones: [],
  });
}

beforeEach(() => {
  brevo.lote.mockReset().mockResolvedValue({ enviados: 1 });
  brevo.suelto.mockReset().mockResolvedValue({});
});

describe('HTML del correo de bienvenida', () => {
  it('con los campos vacíos usa el nombre del curso y los pasos para entrar', () => {
    const html = htmlBienvenida({}, { curso: 'Entrenamiento Introductorio en ECMO' });
    expect(html).toContain('Acceso al Campus Virtual');
    expect(html).toContain('Entrenamiento Introductorio en ECMO');
    expect(html).toContain('{{ params.SALUDO }}');
    expect(html).toContain('¿Qué sigue para ti?');
    expect(html).toContain('href="https://healthcareexp.com/login"');
    expect(html).toContain('Ir al Campus Virtual');
    expect(html).toContain('+52 56 5927 1906');
    expect(html).toContain('academia@healthcareexp.com');
    expect(html).toContain('<strong>Mis cursos</strong>');
    // Sin fechas ni sede no hay recuadro.
    expect(html).not.toContain('Fechas y sede');
  });

  it('pone fechas y sede en su recuadro y escapa lo que escribe el administrador', () => {
    const html = htmlBienvenida({ titulo: 'ECMO <b>HCE</b>', sede: 'Hospital Obrero', fechas: 'Del **30 de noviembre** al 3 de diciembre' }, { curso: 'X' });
    expect(html).toContain('Fechas y sede del entrenamiento presencial');
    expect(html).toContain('<strong>30 de noviembre</strong>');
    expect(html).toContain('ECMO &lt;b&gt;HCE&lt;/b&gt;');
    expect(html).not.toContain('<b>HCE</b>');
    expect(valoresEfectivos({ titulo: 'ECMO', sede: 'Hospital Obrero' }).mensaje).toContain('que se realizará en **Hospital Obrero**');
  });

  it('la vista previa lleva el saludo general o el nombre', () => {
    expect(htmlVistaPrevia({}, { curso: 'X' })).toContain('Estimado(a) Profesional de la Salud:');
    expect(saludoPara('  Ana   López ')).toBe('Estimado(a) Ana López:');
  });

  it('separa las marcas de plantilla de Brevo para que el envío no falle', () => {
    const limpio = limpiarCampos({ mensaje: 'Hola {{ contact.FIRSTNAME }} {% if %}', asunto: '  Hola  ' });
    expect(limpio.mensaje).not.toMatch(/\{\{|\{%|%\}|\}\}/);
    expect(limpio.asunto).toBe('Hola');
  });
});

describe('Envío del correo de bienvenida', () => {
  it('sale una sola vez por persona y curso, a nombre de la Academia y con su nombre', async () => {
    const db = base();
    const r1 = await enviarBienvenida(db, { courseId: 7, userIds: [ANA], soloActivo: true, origen: 'inscripcion' });
    expect(r1).toMatchObject({ activo: true, enviados: 1, yaRecibido: 0 });
    expect(brevo.lote).toHaveBeenCalledTimes(1);
    const envio = brevo.lote.mock.calls[0][0];
    expect(envio.de).toBe('academia@healthcareexp.com');
    expect(envio.nombre).toBe('Academia HCE');
    expect(envio.para).toEqual([{ email: 'ana@hospital.test', params: { SALUDO: 'Estimado(a) Ana López:' } }]);
    expect(envio.asunto).toBe('Tu acceso al Campus Virtual HCE: Entrenamiento ECMO HCE');
    expect(envio.html).toContain('Hospital Obrero, Bolivia');

    const r2 = await enviarBienvenida(db, { courseId: 7, userIds: [ANA], soloActivo: true });
    expect(r2).toMatchObject({ enviados: 0, yaRecibido: 1 });
    expect(brevo.lote).toHaveBeenCalledTimes(1);

    // Mandarlo otra vez a mano sí sale.
    const r3 = await enviarBienvenida(db, { courseId: 7, userIds: [ANA], forzar: true });
    expect(r3.enviados).toBe(1);
    expect(brevo.lote).toHaveBeenCalledTimes(2);
    expect(db.tablas.correos_bienvenida_enviados).toHaveLength(1);
  });

  it('apagado no sale solo; si Brevo falla, se libera para reintentar', async () => {
    const apagado = base({ activo: false });
    expect(await enviarBienvenida(apagado, { courseId: 7, userIds: [ANA], soloActivo: true })).toMatchObject({ enviados: 0, motivo: 'apagado' });
    expect(brevo.lote).not.toHaveBeenCalled();

    const db = base();
    brevo.lote.mockRejectedValueOnce(new Error('Brevo 500'));
    const r = await enviarBienvenida(db, { courseId: 7, userIds: [ANA], soloActivo: true });
    expect(r.error).toBe('Brevo 500');
    expect(db.tablas.correos_bienvenida_enviados).toHaveLength(0);
  });

  it('sin la tabla (SQL sin correr) no hace nada', async () => {
    const db = base();
    delete db.tablas.correos_bienvenida;
    expect(await enviarBienvenida(db, { courseId: 7, userIds: [ANA], soloActivo: true })).toMatchObject({ motivo: 'falta-tabla', enviados: 0 });
    expect(brevo.lote).not.toHaveBeenCalled();
  });
});

describe('Al inscribir', () => {
  it('con la bienvenida activa, llega solo ella (no el aviso general) y queda el aviso en la campanita', async () => {
    const db = base();
    const r = await inscribir(db, { userId: ANA, courseId: 7, origen: 'admin' });
    expect(r.nueva).toBe(true);
    expect(brevo.lote).toHaveBeenCalledTimes(1);
    expect(brevo.suelto).not.toHaveBeenCalled();
    expect(db.tablas.notificaciones_portal).toHaveLength(1);
    expect(db.tablas.notificaciones_enviadas[0]).toMatchObject({ notificacion_id: 1, clave: `inscripcion:7:${ANA}:${ANA}` });

    // Inscribirlo otra vez no manda nada.
    await inscribir(db, { userId: ANA, courseId: 7, origen: 'admin' });
    expect(brevo.lote).toHaveBeenCalledTimes(1);
  });

  it('con la bienvenida apagada sale el aviso general, como antes', async () => {
    const db = base({ activo: false });
    await inscribir(db, { userId: ANA, courseId: 7, origen: 'pago' });
    expect(brevo.lote).not.toHaveBeenCalled();
    expect(brevo.suelto).toHaveBeenCalledTimes(1);
  });

  it('si la bienvenida falla, la inscripción sigue y sale el aviso general', async () => {
    const db = base();
    brevo.lote.mockRejectedValueOnce(new Error('Brevo caído'));
    const r = await inscribir(db, { userId: ANA, courseId: 7, origen: 'admin' });
    expect(r.nueva).toBe(true);
    expect(db.tablas.inscripciones).toHaveLength(1);
    expect(brevo.suelto).toHaveBeenCalledTimes(1);
  });

  it('sin avisar (activar cuenta, grupos, listas largas) no sale', async () => {
    const db = base();
    await inscribir(db, { userId: ANA, courseId: 7, origen: 'grupo', avisar: false });
    expect(brevo.lote).not.toHaveBeenCalled();
    expect(brevo.suelto).not.toHaveBeenCalled();
  });
});

describe('Pago de Nursing', () => {
  it('sin cuenta: queda pre-inscrito y le llega la bienvenida con su nombre', async () => {
    const db = base({ programa: 'nursing' });
    const r = await inscribirPorPago(db, { programa: 'nursing', email: 'Luis@Hospital.test', nombre: 'Luis Pérez' });
    expect(r).toMatchObject({ inscrito: false, preinscrito: true, courseId: 7 });
    expect(db.tablas.preinscripciones).toEqual([expect.objectContaining({ email: 'luis@hospital.test', course_id: 7 })]);
    expect(brevo.lote.mock.calls[0][0].para).toEqual([{ email: 'luis@hospital.test', params: { SALUDO: 'Estimado(a) Luis Pérez:' } }]);
  });

  it('con cuenta: queda inscrito y la bienvenida sale al inscribir', async () => {
    const db = base({ programa: 'nursing' });
    const r = await inscribirPorPago(db, { programa: 'nursing', email: 'ana@hospital.test' });
    expect(r).toMatchObject({ inscrito: true, courseId: 7 });
    expect(db.tablas.inscripciones[0]).toMatchObject({ user_id: ANA, course_id: 7, origen: 'pago' });
    expect(brevo.lote).toHaveBeenCalledTimes(1);
  });

  it('si ningún curso está marcado para Nursing, no hace nada', async () => {
    const db = base();
    expect(await inscribirPorPago(db, { programa: 'nursing', email: 'luis@hospital.test' })).toMatchObject({ motivo: 'sin-curso' });
    expect(brevo.lote).not.toHaveBeenCalled();
  });
});
