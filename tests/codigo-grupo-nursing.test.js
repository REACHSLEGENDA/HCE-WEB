// Código de grupos de ECMO Nursing (4 dic 2026): GRUPONURSING da 20% sobre el
// curso, en pesos y en dólares, sin fecha de vencimiento y solo en Nursing.
import { describe, expect, it } from 'vitest';
import { habilitaMeses, porcentajePromo, precioConPromo } from '../netlify/functions/_promos.js';

const hoy = new Date('2026-12-04T12:00:00-06:00');

describe('Código GRUPONURSING', () => {
  it('baja el curso de $5,000 a $4,000 y de USD 250 a USD 200', () => {
    expect(precioConPromo(5000, 'GRUPONURSING', 'nursing', hoy)).toBe(4000);
    expect(precioConPromo(5000, ' gruponursing ', 'nursing', hoy)).toBe(4000);
    expect(Math.floor(250 * (1 - porcentajePromo('GRUPONURSING', 'nursing', hoy)))).toBe(200);
  });

  it('no aplica en otros programas ni da meses sin intereses', () => {
    expect(precioConPromo(10000, 'GRUPONURSING', 'step1', hoy)).toBe(10000);
    expect(habilitaMeses('GRUPONURSING', 'nursing', hoy)).toBe(false);
  });

  it('sigue valiendo más adelante', () => {
    expect(precioConPromo(5000, 'GRUPONURSING', 'nursing', new Date('2027-02-01T12:00:00-06:00'))).toBe(4000);
  });
});
