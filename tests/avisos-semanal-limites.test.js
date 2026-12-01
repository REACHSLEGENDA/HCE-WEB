// Resumen de avance de los lunes con menos correos (1 dic): solo a quien entró
// o se inscribió en los últimos 30 días, sin webinars, y no la semana de su
// recordatorio de inactividad.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const falso = vi.hoisted(() => ({ tablas: {}, notificar: vi.fn() }));

// Consulta falsa: cualquier cadena de filtros devuelve las filas de la tabla;
// solo `eq('tipo', …)` y `eq('evento', …)` filtran de verdad.
function consulta(tabla) {
  let filas = [...(falso.tablas[tabla] || [])];
  const q = {
    select: () => q,
    eq: (col, val) => { if (['tipo', 'evento'].includes(col)) filas = filas.filter((f) => f[col] === val); return q; },
    gte: () => q, lte: () => q, like: () => q, order: () => q, limit: () => q,
    range: (desde) => Promise.resolve({ data: desde === 0 ? filas : [], error: null }),
    maybeSingle: () => Promise.resolve({ data: filas[0] || null, error: null }),
    then: (ok, mal) => Promise.resolve({ data: filas, error: null }).then(ok, mal),
  };
  return q;
}

vi.mock('../netlify/functions/_supabase.js', () => ({ isConfigured: () => true, admin: () => ({ from: consulta }) }));
vi.mock('../netlify/functions/_notificaciones.js', () => ({ notificar: falso.notificar }));

import tarea from '../netlify/functions/avisos-alumnos.js';

const DIA = 24 * 60 * 60 * 1000;
// Lunes 7 de diciembre de 2026, 10:00 en la Ciudad de México.
const LUNES = new Date('2026-12-07T16:00:00Z').getTime();
const hace = (dias) => new Date(LUNES - dias * DIA).toISOString();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(LUNES);
  falso.notificar.mockReset();
  falso.notificar.mockResolvedValue({ enviadas: 1 });
  falso.tablas = {
    notificaciones: [{ id: 1, evento: 'avance_semanal', activo: true }],
    notificaciones_enviadas: [],
    courses: [
      { id: 1, title: 'Curso de ECMO', activo: true, category_id: 10 },
      { id: 2, title: 'Charla de los jueves', activo: true, category_id: 20 },
    ],
    categories: [{ id: 10, name: 'Cursos' }, { id: 20, name: 'Webinars' }],
    curso_lecciones: [
      { id: 101, course_id: 1, tipo: 'texto', obligatoria: true },
      { id: 201, course_id: 2, tipo: 'texto', obligatoria: true },
    ],
    inscripciones: [
      { user_id: 'activa', course_id: 1, created_at: hace(10) },
      { user_id: 'vieja', course_id: 1, created_at: hace(45) },
      { user_id: 'con-recordatorio', course_id: 1, created_at: hace(10) },
      { user_id: 'solo-webinar', course_id: 2, created_at: hace(5) },
    ],
    leccion_progreso: [],
    student_progress: [],
    certificates: [],
    recordatorios: [{ user_id: 'con-recordatorio', tipo: 'inactividad', enviado_en: hace(2) }],
  };
});
afterEach(() => { vi.useRealTimers(); });

describe('Resumen de los lunes', () => {
  it('solo le llega a quien estuvo activo en 30 días, sin webinars ni recordatorio esa semana', async () => {
    await tarea();
    const destinatarios = falso.notificar.mock.calls.filter(([, evento]) => evento === 'avance_semanal').map(([, , datos]) => datos.userId);
    expect(destinatarios).toEqual(['activa']);
  });
});
