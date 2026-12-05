// 5 dic 2026: curso con la regla "examen final" pero sin preguntas del examen
// antiguo. Se termina con las lecciones (antes nunca salía el certificado).
import { describe, expect, it } from 'vitest';
import { cursoTerminado, reglasEfectivas } from '../src/lib/reglas.js';

describe('Regla "examen final" sin preguntas', () => {
  it('se trata como "lecciones" y el curso se puede terminar', () => {
    const reglas = reglasEfectivas({ regla_finalizacion: 'examen_final' }, 0);
    expect(reglas.regla_finalizacion).toBe('lecciones');
    expect(cursoTerminado(reglas, { leccionesCompletas: true, porcentajeLecciones: 100 })).toBe(true);
  });

  it('con preguntas del examen antiguo se queda como estaba', () => {
    const reglas = reglasEfectivas({ regla_finalizacion: 'examen_final' }, 5);
    expect(reglas.regla_finalizacion).toBe('examen_final');
    expect(cursoTerminado(reglas, { leccionesCompletas: true, porcentajeLecciones: 100 })).toBe(false);
  });

  it('las otras reglas no cambian', () => {
    expect(reglasEfectivas({ regla_finalizacion: 'porcentaje', porcentaje_finalizacion: 80 }, 0).regla_finalizacion).toBe('porcentaje');
  });
});
