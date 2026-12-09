// Jen: "si aprobó no debería tener 0%, debería tener el % de su examen final".
// En cursos sin examen final antiguo, la última lección de examen cuenta como final.
import { describe, it, expect } from 'vitest';
import { examenesFinales, porAlumno, resumenPorCurso } from '../src/lib/metricas.js';

const lecciones = [
  { id: 30, course_id: 3, orden: 1, tipo: 'examen', titulo: 'Test diagnóstico inicial' },
  { id: 35, course_id: 3, orden: 5, tipo: 'video', titulo: 'Clase' },
  { id: 36, course_id: 3, orden: 9, tipo: 'examen', titulo: 'Test Diagnóstico Final' },
];
const intentosEval = [
  { id: 1, course_id: 3, leccion_id: 30, user_id: 'a', calificacion: 40, aprobado: false, enviado_en: '2026-12-01' },
  { id: 2, course_id: 3, leccion_id: 36, user_id: 'a', calificacion: 60, aprobado: false, enviado_en: '2026-12-02' },
  { id: 3, course_id: 3, leccion_id: 36, user_id: 'a', calificacion: 90, aprobado: true, enviado_en: '2026-12-03' },
  { id: 4, course_id: 3, leccion_id: 36, user_id: 'b', calificacion: 50, aprobado: false, enviado_en: '2026-12-03' },
];
const inscripciones = [{ user_id: 'a', course_id: 3 }, { user_id: 'b', course_id: 3 }];

describe('Aprobó y calificación con la última lección de examen', () => {
  it('toma solo la última lección de examen del curso', () => {
    const ev = examenesFinales({ examenes: [], intentosEval, lecciones });
    expect(ev.map((e) => e.datos.calificacion)).toEqual([60, 90, 50]);
  });

  it('el alumno que aprobó sale como aprobado con su mejor calificación', () => {
    const eventos = examenesFinales({ examenes: [], intentosEval, lecciones });
    const filas = porAlumno({ sesiones: [], eventos, inscripciones, perfiles: [], certificados: [] });
    const a = filas.find((f) => f.userId === 'a');
    const b = filas.find((f) => f.userId === 'b');
    expect(a).toMatchObject({ aprobado: true, mejorCalificacion: 90, intentos: 2 });
    expect(b).toMatchObject({ aprobado: false, mejorCalificacion: 50, intentos: 1 });
  });

  it('el resumen del curso cuenta presentaron y aprobaron', () => {
    const examenes = examenesFinales({ examenes: [], intentosEval, lecciones });
    const [r] = resumenPorCurso({ cursos: [{ id: 3 }], sesiones: [], examenes, inscripciones, certificados: [] });
    expect(r).toMatchObject({ presentaron: 2, aprobaron: 1 });
  });

  it('un curso con examen final antiguo se queda igual', () => {
    const antiguo = [{ user_id: 'a', course_id: 3, tipo: 'examen_enviado', datos: { calificacion: 80, aprobado: true } }];
    expect(examenesFinales({ examenes: antiguo, intentosEval, lecciones })).toBe(antiguo);
  });
});
