// Pedido 23 de Jen: renombrar los archivos de la biblioteca del curso (solo el
// nombre visible; el archivo no se mueve en el storage).
import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { simulado, sesionComo, ADMIN } from './simulador';
import BibliotecaCurso from '../src/components/admin/BibliotecaCurso';

function preparar() {
  sesionComo(ADMIN);
  simulado.tablas.curso_archivos = [{
    id: 9, course_id: 7, leccion_id: null, nombre: 'elso_guidelines_2024_final.pdf', ruta: '7/123_elso_guidelines_2024_final.pdf',
    tamano: 2048000, tipo: 'application/pdf', etiquetas: [], compartido: true, subido_en: '2026-11-20T10:00:00Z',
  }];
}

const pedidosDeCambio = () => simulado.peticiones.filter((p) => p.metodo === 'PATCH' && p.url.startsWith('/rest/v1/curso_archivos'));

describe('Biblioteca: renombrar archivo', () => {
  it('cambia solo el nombre visible y conserva la extensión', async () => {
    preparar();
    const avisos = [];
    render(<BibliotecaCurso courseId={7} notificar={(m, t) => avisos.push([m, t])} />);
    fireEvent.click(await screen.findByRole('button', { name: /Cambiar el nombre de elso_guidelines/ }));

    const campo = screen.getByRole('textbox', { name: /Nuevo nombre/ });
    expect(campo.value).toBe('elso_guidelines_2024_final');
    expect(screen.getByText('.pdf')).toBeTruthy();
    fireEvent.change(campo, { target: { value: '  Guías ELSO   2024 ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nombre' }));

    await screen.findByText('Guías ELSO 2024.pdf');
    const [cambio] = pedidosDeCambio();
    expect(cambio.url).toContain('id=eq.9');
    // No se sube ni se mueve nada en el storage.
    expect(simulado.peticiones.some((p) => p.url.startsWith('/storage/v1/object/move') || (p.metodo === 'POST' && p.url.startsWith('/storage/')))).toBe(false);
    expect(avisos.at(-1)).toEqual(['Ahora se llama "Guías ELSO 2024.pdf".', 'success']);
  });

  it('Cancelar (o Esc) deja el nombre como estaba y un nombre vacío no se guarda', async () => {
    preparar();
    const avisos = [];
    render(<BibliotecaCurso courseId={7} notificar={(m, t) => avisos.push([m, t])} />);
    fireEvent.click(await screen.findByRole('button', { name: /Cambiar el nombre de/ }));
    fireEvent.change(screen.getByRole('textbox', { name: /Nuevo nombre/ }), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nombre' }));
    expect(avisos.at(-1)).toEqual(['Escribe el nombre del archivo.', 'error']);

    fireEvent.keyDown(screen.getByRole('textbox', { name: /Nuevo nombre/ }), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('textbox', { name: /Nuevo nombre/ })).toBeNull());
    expect(screen.getByText('elso_guidelines_2024_final.pdf')).toBeTruthy();
    expect(pedidosDeCambio()).toHaveLength(0);
  });
});
