// Jen (9 dic): los alumnos que no se registraban antes no podían entrar.
// Ahora "Unirse a la clase" los registra y los manda a Zoom en un clic mientras
// la reunión no termine; al terminar ven "Reunión finalizada".
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const llamadas = [];
let estadoServidor;
vi.mock('../src/lib/sesiones', () => ({
  llamarSesion: vi.fn(async (accion) => {
    llamadas.push(accion);
    if (accion === 'registrar') { estadoServidor = { ...estadoServidor, registrado: true }; return estadoServidor; }
    if (accion === 'unirse') return { url: 'https://zoom.us/w/123' };
    return estadoServidor;
  }),
  fechaSesion: () => 'jueves 14 de enero, 19:00',
  descargarIcs: vi.fn(),
}));
const { default: SesionEnVivo } = await import('../src/components/SesionEnVivo');

const sesionDesde = (minutosDesdeInicio, extra = {}) => {
  const inicio = Date.now() - minutosDesdeInicio * 60000;
  return {
    iniciaEn: new Date(inicio).toISOString(),
    abreEn: new Date(inicio - 15 * 60000).toISOString(),
    cierraEn: new Date(inicio + 120 * 60000).toISOString(),
    duracionMin: 60,
    registrado: false,
    asistio: false,
    terminada: minutosDesdeInicio > 60,
    ...extra,
  };
};
const montar = () => render(<SesionEnVivo leccion={{ id: 7, titulo: 'Clase' }} curso={{ title: 'Curso' }} esAdmin={false} notificar={vi.fn()} onCompletada={vi.fn()} />);

describe('Sesión en vivo: registro libre hasta que acaba la reunión', () => {
  beforeEach(() => { llamadas.length = 0; });

  it('sin registro y con la clase en curso: un clic registra y abre Zoom', async () => {
    estadoServidor = sesionDesde(20);
    const pestana = { location: {}, opener: 'x', close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(pestana);
    montar();
    fireEvent.click(await screen.findByRole('button', { name: /Unirse a la clase/ }));
    await waitFor(() => expect(llamadas).toEqual(['estado', 'registrar', 'unirse']));
    expect(pestana.location.href).toBe('https://zoom.us/w/123');
  });

  it('antes de abrir la sala puede registrarse', async () => {
    estadoServidor = sesionDesde(-120);
    montar();
    expect(await screen.findByRole('button', { name: /Registrarme a la sesión/ })).toBeTruthy();
  });

  it('al terminar la reunión dice "Reunión finalizada" y no hay botones', async () => {
    estadoServidor = sesionDesde(200, { terminada: true });
    montar();
    expect(await screen.findByText(/Reunión finalizada/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
