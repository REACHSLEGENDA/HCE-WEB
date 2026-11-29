// Una pregunta que se agrega mientras el alumno contesta no lo bloquea.
import { describe, expect, it } from 'vitest';
import { preguntasDelIntento } from '../netlify/functions/evaluacion-enviar.js';

const ahora = Date.parse('2026-11-28T22:00:00Z');
const inicio = '2026-11-28T21:30:00Z';
const preguntas = [
  { id: 1, creada_en: '2026-11-20T10:00:00Z' },
  { id: 2, creada_en: '2026-11-20T10:00:00Z' },
  { id: 32, creada_en: '2026-11-28T21:45:00Z' }, // agregada a mitad del intento
];

describe('Preguntas del intento', () => {
  it('no exige las que se agregaron después de empezar', () => {
    expect(preguntasDelIntento(preguntas, inicio, ahora).map((p) => p.id)).toEqual([1, 2]);
  });
  it('sin inicio, con un inicio futuro o de hace más de un día, cuentan todas', () => {
    expect(preguntasDelIntento(preguntas, null, ahora)).toHaveLength(3);
    expect(preguntasDelIntento(preguntas, '2026-11-29T00:00:00Z', ahora)).toHaveLength(3);
    expect(preguntasDelIntento(preguntas, '2026-11-01T00:00:00Z', ahora)).toHaveLength(3);
  });
  it('nunca deja el examen sin preguntas', () => {
    expect(preguntasDelIntento([{ id: 9, creada_en: '2026-11-28T21:50:00Z' }], inicio, ahora)).toHaveLength(1);
  });
});
