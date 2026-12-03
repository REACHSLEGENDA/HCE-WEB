// Botones de IA en el aula: sin IA activa no aparece nada; con IA, muestran
// el resultado guardado.
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('../src/lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } } }));

const respuestas = (activa) => vi.fn(async (_url, init) => {
  const cuerpo = JSON.parse(init.body);
  if (cuerpo.accion === 'estado') return { ok: true, json: async () => ({ activa }) };
  return { ok: true, json: async () => ({ estado: 'listo', contenido: '## De qué trata\nEl artículo revisa la canulación.' }) };
});

beforeEach(() => { vi.resetModules(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('IA en las lecciones con PDF', () => {
  it('sin IA activa no muestra nada', async () => {
    vi.stubGlobal('fetch', respuestas(false));
    const { default: IaPdfLeccion } = await import('../src/components/aula/IaPdfLeccion');
    const { container } = render(<IaPdfLeccion leccionId={5} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(container.textContent).toBe('');
  });

  it('con IA activa muestra los botones y el resumen', async () => {
    vi.stubGlobal('fetch', respuestas(true));
    const { default: IaPdfLeccion } = await import('../src/components/aula/IaPdfLeccion');
    render(<IaPdfLeccion leccionId={5} />);
    fireEvent.click(await screen.findByRole('button', { name: /Ver resumen/ }));
    expect(await screen.findByText(/El artículo revisa la canulación/)).toBeTruthy();
    expect(screen.getByText(/Hecho con inteligencia artificial/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Traducir al español/ })).toBeTruthy();
  });
});
