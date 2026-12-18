// Carrito abandonado en Brevo: la función de pago ESPERA a que el contacto entre
// a la lista (antes se lanzaba sin esperar y Netlify la cortaba al responder),
// con tope de tiempo para no frenar el pago si Brevo tarda.
import process from 'node:process';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { registrarCarrito, LISTS } from '../netlify/functions/_brevo.js';

const ok = () => Promise.resolve(new Response(JSON.stringify({ id: 1 }), { status: 201 }));

describe('registrarCarrito', () => {
  beforeEach(() => { process.env.BREVO_API_KEY = 'prueba'; });
  afterEach(() => { delete process.env.BREVO_API_KEY; vi.unstubAllGlobals(); });

  it('crea el contacto y lo agrega a la lista del carrito, en ese orden', async () => {
    const fetch = vi.fn(ok); vi.stubGlobal('fetch', fetch);
    await registrarCarrito('ana@ejemplo.com', LISTS.CARRITO_NURSING);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0][0]).toMatch(/\/contacts$/);
    expect(fetch.mock.calls[1][0]).toMatch(new RegExp(`/contacts/lists/${LISTS.CARRITO_NURSING}/contacts/add$`));
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ emails: ['ana@ejemplo.com'] });
  });

  it('si ya estaba en la lista no truena', async () => {
    const fetch = vi.fn()
      .mockImplementationOnce(ok)
      .mockImplementationOnce(() => Promise.resolve(new Response(JSON.stringify({ message: 'Contact already in list and/or does not exist' }), { status: 400 })));
    vi.stubGlobal('fetch', fetch);
    await expect(registrarCarrito('ana@ejemplo.com', LISTS.CARRITO_PARIS)).resolves.toBeUndefined();
  });

  it('se rinde al llegar al tope de tiempo', async () => {
    vi.stubGlobal('fetch', vi.fn((url, { signal }) => new Promise((_, mal) => signal.addEventListener('abort', () => mal(signal.reason)))));
    const inicio = Date.now();
    await expect(registrarCarrito('ana@ejemplo.com', LISTS.CARRITO_SIM, { ms: 50 })).rejects.toThrow();
    expect(Date.now() - inicio).toBeLessThan(1000);
  });

  it('sin correo o sin Brevo configurado no llama a nadie', async () => {
    const fetch = vi.fn(ok); vi.stubGlobal('fetch', fetch);
    await registrarCarrito('', LISTS.CARRITO_SIM);
    delete process.env.BREVO_API_KEY;
    await registrarCarrito('ana@ejemplo.com', LISTS.CARRITO_SIM);
    expect(fetch).not.toHaveBeenCalled();
  });
});
