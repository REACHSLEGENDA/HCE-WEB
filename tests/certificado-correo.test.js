// Correo de respaldo del certificado (pedido de la directora, 1 dic 2026): al
// emitirse un certificado NUEVO de un curso (no webinar) el alumno lo recibe
// por correo con un botón a /verificar/<folio>. Una sola vez por certificado y
// sin estorbar la emisión si Brevo falla.
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---- Base de datos en memoria ----------------------------------------------
const estado = { tablas: {}, usuario: { id: 'alumno', email: 'sesion@prueba.test' }, administrador: null };

const valor = (fila, col) => (col.includes('->>') ? fila[col.split('->>')[0]]?.[col.split('->>')[1]] : fila[col]);

let siguienteId = 500;
function database() {
  return {
    from(tabla) {
      let operacion = 'select'; let valores; let individual = false; let opciones = {}; let tope = Infinity;
      const filtros = [];
      const q = {
        select(_c, o = {}) { if (operacion === 'select') opciones = o; return q; },
        insert(v) { operacion = 'insert'; valores = v; return q; },
        update(v) { operacion = 'update'; valores = v; return q; },
        eq(k, v) { filtros.push((r) => String(valor(r, k)) === String(v)); return q; },
        order() { return q; },
        range() { return q; },
        limit(n) { tope = n; return q; },
        maybeSingle() { individual = true; return q; },
        single() { individual = true; return q; },
        then(resolve, reject) {
          const todos = (estado.tablas[tabla] ||= []);
          let filas = todos.filter((r) => filtros.every((f) => f(r)));
          if (operacion === 'insert') {
            filas = (Array.isArray(valores) ? valores : [valores]).map((v) => {
              const fila = { id: ++siguienteId, created_at: new Date().toISOString(), ...v };
              todos.push(fila);
              return fila;
            });
          } else if (operacion === 'update') filas.forEach((r) => Object.assign(r, valores));
          const count = filas.length;
          filas = filas.slice(0, tope);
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

// Brevo falso: nunca sale un correo real.
const brevo = vi.hoisted(() => ({ configurado: true, enviar: null }));
vi.mock('../netlify/functions/_brevo.js', () => ({
  isConfigured: () => brevo.configurado,
  enviarCorreoLote: (...args) => brevo.enviar(...args),
  enviarCorreo: async () => { throw new Error('no se usa'); },
}));

const { handler } = await import('../netlify/functions/certificado-emitir.js');
const { esWebinar, htmlCorreoCertificado, asuntoCertificado, enlaceVerificar } = await import('../netlify/functions/_correoCertificado.js');

const pedir = (cuerpo) => handler({ httpMethod: 'POST', headers: { authorization: 'Bearer qa' }, body: JSON.stringify(cuerpo) });
const leer = (r) => JSON.parse(r.body);

function escenario({ titulo = 'Ventilación mecánica', categoria = 'Cursos', vigencia = 24 } = {}) {
  estado.usuario = { id: 'alumno', email: 'sesion@prueba.test' };
  estado.administrador = null;
  brevo.configurado = true;
  brevo.enviar = vi.fn(async () => ({ enviados: 1 }));
  estado.tablas = {
    profiles: [
      { id: 'alumno', rol: 'estudiante', email: 'ana@prueba.test', nombre_completo: 'Ana María López' },
      { id: 'jefa', rol: 'admin', email: 'jefa@prueba.test', nombre_completo: 'Jen Admin' },
    ],
    categories: [{ id: 3, name: categoria }],
    // Curso de un solo video, ya visto: cumple sin examen.
    courses: [{ id: 11, title: titulo, vigencia_meses: vigencia, category_id: 3 }],
    inscripciones: [{ id: 1, user_id: 'alumno', course_id: 11 }],
    curso_reglas: [],
    curso_lecciones: [],
    leccion_progreso: [],
    student_progress: [{ user_id: 'alumno', course_id: 11, watch_percent: 100 }],
    questions: [],
    curso_eventos: [],
    certificates: [],
    evaluacion_intentos: [],
  };
}

describe('Cuándo sale el correo del certificado', () => {
  beforeEach(() => escenario());

  it('certificado nuevo de un curso: un correo al alumno desde Academia HCE', async () => {
    const r = await pedir({ accion: 'emitir', courseId: 11 });
    expect(r.statusCode).toBe(200);
    const { folio } = leer(r).certificado;
    expect(brevo.enviar).toHaveBeenCalledTimes(1);
    const correo = brevo.enviar.mock.calls[0][0];
    expect(correo).toMatchObject({
      de: 'academia@healthcareexp.com',
      nombre: 'Academia HCE',
      para: ['ana@prueba.test'],
      asunto: `Tu certificado de Ventilación mecánica (folio ${folio})`,
    });
    expect(correo.html).toContain('Hola, Ana:');
    expect(correo.html).toContain(`https://healthcareexp.com/verificar/${folio}`);
    expect(correo.html).toContain('Vigencia');
  });

  it('pedirlo otra vez devuelve el mismo certificado y no repite el correo', async () => {
    await pedir({ accion: 'emitir', courseId: 11 });
    const otra = await pedir({ accion: 'emitir', courseId: 11 });
    expect(leer(otra).nuevo).toBe(false);
    expect(estado.tablas.certificates).toHaveLength(1);
    expect(brevo.enviar).toHaveBeenCalledTimes(1);
  });

  it('webinar por título o por categoría: sin correo', async () => {
    escenario({ titulo: 'WEBINAR: Sepsis en urgencias' });
    expect((await pedir({ accion: 'emitir', courseId: 11 })).statusCode).toBe(200);
    escenario({ titulo: 'Sepsis en urgencias', categoria: 'Webinars gratuitos' });
    expect((await pedir({ accion: 'emitir', courseId: 11 })).statusCode).toBe(200);
    expect(brevo.enviar).not.toHaveBeenCalled();
  });

  it('si Brevo falla, el certificado se emite igual', async () => {
    brevo.enviar = vi.fn(async () => { throw new Error('Brevo 500'); });
    const errores = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await pedir({ accion: 'emitir', courseId: 11 });
    expect(r.statusCode).toBe(200);
    expect(leer(r).nuevo).toBe(true);
    expect(estado.tablas.certificates).toHaveLength(1);
    expect(errores).toHaveBeenCalled();
    errores.mockRestore();
  });

  it('sin Brevo configurado no intenta mandar nada', async () => {
    brevo.configurado = false;
    expect((await pedir({ accion: 'emitir', courseId: 11 })).statusCode).toBe(200);
    expect(brevo.enviar).not.toHaveBeenCalled();
  });

  it('emitido a mano por un administrador: le llega al alumno', async () => {
    estado.usuario = { id: 'jefa' };
    estado.administrador = { id: 'jefa' };
    const r = await pedir({ accion: 'emitir', courseId: 11, userId: 'alumno', score: 95 });
    expect(r.statusCode).toBe(200);
    expect(brevo.enviar).toHaveBeenCalledTimes(1);
    expect(brevo.enviar.mock.calls[0][0].para).toEqual(['ana@prueba.test']);
  });

  it('un administrador que saca su propio certificado (revisando el curso) no recibe correo', async () => {
    estado.usuario = { id: 'jefa' };
    expect((await pedir({ accion: 'emitir', courseId: 11 })).statusCode).toBe(200);
    expect(brevo.enviar).not.toHaveBeenCalled();
  });

  it('sin correo en el perfil usa el de la sesión', async () => {
    estado.tablas.profiles[0].email = null;
    await pedir({ accion: 'emitir', courseId: 11 });
    expect(brevo.enviar.mock.calls[0][0].para).toEqual(['sesion@prueba.test']);
  });
});

describe('Contenido del correo', () => {
  it('webinar: misma regla que el filtro del panel', () => {
    expect(esWebinar({ titulo: 'Webinar de ECMO' })).toBe(true);
    expect(esWebinar({ categoria: 'WEBINARS' })).toBe(true);
    expect(esWebinar({ titulo: 'Curso ECMO', categoria: 'Cursos' })).toBe(false);
    expect(esWebinar({})).toBe(false);
  });

  it('asunto, datos en hora del centro de México, botón y nota de respaldo', () => {
    const html = htmlCorreoCertificado({
      nombre: 'Luis', curso: 'ECMO <básico>', folio: 'FOL-123456',
      emitidoEn: '2026-12-01T18:30:00Z', vigenteHasta: '2028-12-01T18:30:00Z',
    });
    expect(asuntoCertificado({ curso: 'ECMO', folio: 'FOL-123456' })).toBe('Tu certificado de ECMO (folio FOL-123456)');
    expect(html).toContain('Hola, Luis:');
    expect(html).toContain('ECMO &lt;básico&gt;');
    expect(html).not.toContain('<básico>');
    expect(html).toContain('FOL-123456');
    // 18:30 UTC = 12:30 en el centro de México.
    expect(html).toMatch(/1 de diciembre de 2026.*12:30/);
    expect(html).toContain('(hora del centro de México)');
    expect(html).toContain('Hasta el 1 de diciembre de 2028');
    expect(html).toContain('Ver y descargar mi certificado');
    expect(html).toContain(`href="${enlaceVerificar('FOL-123456')}"`);
    expect(enlaceVerificar('FOL-123456')).toBe('https://healthcareexp.com/verificar/FOL-123456');
    expect(html).toContain('Guarda este correo: con este enlace puedes descargar tu certificado cuando lo necesites, también desde tu portal en <strong>Certificados</strong>.');
  });

  it('sin vigencia no hay renglón de vigencia; sin nombre saluda "Hola:"', () => {
    const html = htmlCorreoCertificado({ curso: 'ECMO', folio: 'FOL-1', emitidoEn: new Date() });
    expect(html).not.toContain('Vigencia');
    expect(html).toContain('>Hola:<');
  });
});
