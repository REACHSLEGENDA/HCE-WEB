// "Deja tu testimonio" en el portal: elegir entrenamiento, calificar y publicar.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const insert = vi.fn(() => Promise.resolve({ error: null }));
vi.mock('../src/lib/supabase', () => ({ supabase: { from: () => ({ insert }) } }));
const { default: TestimonioPortal } = await import('../src/components/TestimonioPortal');

describe('Deja tu testimonio', () => {
  it('pide elegir el entrenamiento y lo publica en esa categoría', async () => {
    const notificar = vi.fn();
    render(<TestimonioPortal userId="u1" notificar={notificar} />);
    const publicar = screen.getByRole('button', { name: 'Publicar mi testimonio' });
    expect(publicar.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/Entrenamientos Hospitalarios In Situ/));
    fireEvent.click(screen.getByRole('radio', { name: '4 de 5' }));
    fireEvent.change(screen.getByLabelText('Tu comentario'), { target: { value: 'Excelente entrenamiento, muy práctico.' } });
    fireEvent.click(publicar);
    await waitFor(() => expect(insert).toHaveBeenCalled());
    expect(insert.mock.calls[0][0][0]).toMatchObject({ user_id: 'u1', experience: 'Experiencia Docente', rating: 4 });
    expect(await screen.findByText('¡Gracias por tu testimonio!')).toBeTruthy();
  });
});
