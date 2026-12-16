// 20% automático para todos en ECMO Nursing + 3 meses sin intereses en pesos
// (16 dic 2026 al 21 feb 2027, Dra. Trejo). El servidor cobra (_promos.js) y la
// página solo lo pinta (src/data/nursing.js): los dos deben decir lo mismo.
import { describe, it, expect } from 'vitest';
import { promoAutomatica, precioConPromo, porcentajePromo, habilitaMeses } from '../netlify/functions/_promos.js';
import { precioNursing, promoNursing, descuentoNursing, NURSING } from '../src/data/nursing.js';

const dentro = new Date('2027-01-10T12:00:00-06:00');
const primerDia = new Date('2026-12-16T00:00:00-06:00');
const ultimoMinuto = new Date('2027-02-21T23:59:00-06:00');
const despues = new Date('2027-02-22T00:00:01-06:00');
const antes = new Date('2026-12-15T23:59:00-06:00');

describe('20% automático de Nursing (diciembre 2026)', () => {
  it('cobra $4,000 MXN y USD 200 sin código, con meses sin intereses', () => {
    expect(promoAutomatica('nursing', dentro).etiqueta).toBe('NURSING20MSI');
    expect(precioConPromo(5000, null, 'nursing', dentro)).toBe(4000);
    expect(Math.floor(250 * (1 - porcentajePromo(null, 'nursing', dentro)))).toBe(200);
    expect(habilitaMeses(null, 'nursing', dentro)).toBe(true);
  });

  it('empieza el 16 de diciembre y termina el 21 de febrero', () => {
    expect(promoAutomatica('nursing', primerDia)?.etiqueta).toBe('NURSING20MSI');
    expect(promoAutomatica('nursing', ultimoMinuto)?.etiqueta).toBe('NURSING20MSI');
    expect(promoAutomatica('nursing', antes)).toBeNull();
    expect(promoAutomatica('nursing', despues)).toBeNull();
    expect(precioConPromo(5000, null, 'nursing', despues)).toBe(5000);
    expect(habilitaMeses(null, 'nursing', despues)).toBe(false);
  });

  it('el código de grupos no se suma al 20% automático', () => {
    expect(precioConPromo(5000, 'GRUPONURSING', 'nursing', dentro)).toBe(4000);
    expect(porcentajePromo('GRUPONURSING', 'nursing', dentro)).toBe(0.2);
  });

  it('no toca otros programas', () => {
    expect(promoAutomatica('paris', dentro)).toBeNull();
    expect(habilitaMeses(null, 'step1', dentro)).toBe(false);
  });

  it('la página muestra el mismo precio y el aviso', () => {
    expect(precioNursing(dentro)).toEqual({ mxn: 4000, usd: 200 });
    expect(precioNursing(despues)).toEqual(NURSING.regular);
    expect(descuentoNursing(antes)).toBeNull();
    expect(promoNursing(dentro).insignia).toBe('20% DE DESCUENTO + 3 MESES SIN INTERESES');
    expect(promoNursing(despues)).toBeNull();
  });

  it('las fechas de la página y del servidor coinciden', () => {
    const { desde, hasta } = NURSING.diciembre;
    expect(promoAutomatica('nursing', new Date(desde))?.etiqueta).toBe('NURSING20MSI');
    expect(promoAutomatica('nursing', new Date(hasta))?.etiqueta).toBe('NURSING20MSI');
    expect(promoAutomatica('nursing', new Date(new Date(hasta).getTime() + 1000))).toBeNull();
  });
});
