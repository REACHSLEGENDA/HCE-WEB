// Jen (9 dic): al tocar la barra de avance ("97%") el alumno ve qué le falta,
// incluido lo que pide el certificado.
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

let respuesta;
vi.mock('../src/lib/certificados', () => ({
  llamarCertificado: vi.fn(async () => respuesta),
}));
const { default: RequisitosCertificadoAula } = await import('../src/components/aula/RequisitosCertificadoAula');
const { default: AvisoFaltantes } = await import('../src/components/aula/AvisoFaltantes');

beforeEach(() => {
  respuesta = { entrega_certificado: true, cumplido: false, tiene_certificado: false, faltantes: [] };
});

describe('¿Qué me falta? en el aula', () => {
  it('muestra lo que pide el certificado, sin repetir las lecciones ya listadas', async () => {
    respuesta.faltantes = [
      { estado: 'lecciones-pendientes', mensaje: 'Te falta completar la lección “Encuesta”.' },
      { estado: 'encuestas-pendientes', mensaje: 'Te falta contestar la encuesta “Encuesta”.' },
      { estado: 'examenes-pendientes', mensaje: 'Te falta aprobar el examen “Test Final”.' },
    ];
    render(<RequisitosCertificadoAula courseId={3} pendientes={['Encuesta']} />);
    expect(await screen.findByText(/Para tu certificado/)).toBeTruthy();
    expect(screen.getByText(/Test Final/)).toBeTruthy();
    expect(screen.queryByText(/completar la lección/)).toBeNull();
    expect(screen.queryByText(/contestar la encuesta/)).toBeNull();
  });

  it('avisa cuando el certificado ya está emitido y lleva a verlo', async () => {
    respuesta.tiene_certificado = true;
    const ver = vi.fn();
    render(<RequisitosCertificadoAula courseId={3} onCertificado={ver} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ver mi certificado' }));
    expect(ver).toHaveBeenCalled();
  });

  it('no muestra nada si el curso no entrega certificado', async () => {
    respuesta.entrega_certificado = false;
    const { container } = render(<RequisitosCertificadoAula courseId={3} />);
    await screen.findByText(/Revisando/).catch(() => null);
    await new Promise((r) => setTimeout(r, 0));
    expect(container.textContent).toBe('');
  });

  it('el panel lista la lección pendiente y lleva a ella', () => {
    const ir = vi.fn();
    render(
      <AvisoFaltantes titulo="Llevas 97% del curso" pendientes={[{ id: 31, titulo: 'Encuesta de Satisfacción', tipo: 'encuesta' }]} onIr={ir} onCerrar={() => {}} />,
    );
    expect(screen.getByText('Llevas 97% del curso')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Encuesta de Satisfacción/ }));
    expect(ir).toHaveBeenCalledWith(31);
  });
});
