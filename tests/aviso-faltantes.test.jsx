// "Lo que te falta" (5 dic): al tocar una lección bloqueada o el examen final
// que aún no se abre, el alumno ve qué lecciones le faltan y puede ir a ellas.
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AvisoFaltantes from '../src/components/aula/AvisoFaltantes';
import { pendientesAntes } from '../src/lib/lecciones';

const LECCIONES = [
  { id: 1, tipo: 'seccion', titulo: 'Módulo 1' },
  { id: 2, tipo: 'video', titulo: 'Introducción', obligatoria: true },
  { id: 3, tipo: 'pdf', titulo: 'Artículo opcional', obligatoria: false },
  { id: 4, tipo: 'encuesta', titulo: 'Encuesta de satisfacción', obligatoria: true },
  { id: 5, tipo: 'examen', titulo: 'Test final', obligatoria: true },
];

describe('Lo que te falta', () => {
  it('lista las obligatorias sin completar antes de la lección (sin secciones ni opcionales)', () => {
    const progreso = { 2: { completada: true } };
    expect(pendientesAntes(LECCIONES, progreso, 5).map((l) => l.id)).toEqual([4]);
    expect(pendientesAntes(LECCIONES, {}, 5).map((l) => l.id)).toEqual([2, 4]);
    // Sin lección de destino (examen final): todas las pendientes.
    expect(pendientesAntes(LECCIONES, progreso).map((l) => l.id)).toEqual([4, 5]);
  });

  it('muestra cuántas faltan y lleva a la lección al tocarla', () => {
    const onIr = vi.fn();
    const onCerrar = vi.fn();
    render(<AvisoFaltantes titulo='Para abrir "Test final"' pendientes={[LECCIONES[1], LECCIONES[3]]} onIr={onIr} onCerrar={onCerrar} />);
    expect(screen.getByRole('dialog', { name: 'Para abrir "Test final"' })).toBeTruthy();
    expect(screen.getByText(/Te faltan 2 lecciones/)).toBeTruthy();
    expect(screen.getByText('Encuesta')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Encuesta de satisfacción/ }));
    expect(onIr).toHaveBeenCalledWith(4);
    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(onCerrar).toHaveBeenCalled();
  });
});
