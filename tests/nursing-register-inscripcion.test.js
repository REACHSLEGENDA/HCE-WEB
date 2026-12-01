// nursing-register es público: solo inscribe al curso de Nursing del portal si
// Stripe confirma que esa sesión está pagada, es de Nursing y es del mismo correo.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const falso = vi.hoisted(() => ({ estado: vi.fn(), inscribir: vi.fn() }));
vi.mock('../netlify/functions/_brevo.js', () => ({
  LISTS: { INSCRITOS_NURSING: 1, CARRITO_NURSING: 2 }, isConfigured: () => true, buildAttributes: () => ({}),
  upsertContact: async () => {}, addToList: async () => {}, removeFromList: async () => {},
}));
vi.mock('../netlify/functions/_pagos.js', () => ({ estadoPago: falso.estado }));
vi.mock('../netlify/functions/_supabase.js', () => ({ isConfigured: () => true, admin: () => ({}) }));
vi.mock('../netlify/functions/_inscripciones.js', () => ({ inscribirPorPago: falso.inscribir }));

import { handler } from '../netlify/functions/nursing-register.js';

const llamar = (cuerpo) => handler({ httpMethod: 'POST', body: JSON.stringify(cuerpo) });
const SID = 'cs_live_a1b2c3';

beforeEach(() => {
  falso.estado.mockReset();
  falso.inscribir.mockReset();
  falso.inscribir.mockResolvedValue({ inscrito: true });
});

describe('Registro de Nursing e inscripción al curso del portal', () => {
  it('inscribe con el correo de Stripe si la sesión está pagada y coincide', async () => {
    falso.estado.mockResolvedValue({ programa: 'nursing', email: 'ana@prueba.test', pagado: true, pendiente: false });
    const r = await llamar({ email: 'Ana@Prueba.test', sid: SID, nombres: 'Ana', apellidos: 'Rojas' });
    expect(r.statusCode).toBe(200);
    expect(falso.inscribir).toHaveBeenCalledWith({}, { programa: 'nursing', email: 'ana@prueba.test', nombre: 'Ana Rojas' });
  });

  it('no inscribe sin sesión de pago, con otro correo, sin pagar o de otro programa', async () => {
    await llamar({ email: 'ana@prueba.test' });
    falso.estado.mockResolvedValue({ programa: 'nursing', email: 'otra@prueba.test', pagado: true });
    await llamar({ email: 'ana@prueba.test', sid: SID });
    falso.estado.mockResolvedValue({ programa: 'nursing', email: 'ana@prueba.test', pagado: false, pendiente: false });
    await llamar({ email: 'ana@prueba.test', sid: SID });
    falso.estado.mockResolvedValue({ programa: 'step1', email: 'ana@prueba.test', pagado: true });
    await llamar({ email: 'ana@prueba.test', sid: SID });
    expect(falso.inscribir).not.toHaveBeenCalled();
  });
});
