// Tutoriales del portal: cada video con su título, y en el celular la versión vertical.
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import TutorialesPortal from '../src/components/TutorialesPortal';

const pantalla = (celular) => vi.spyOn(window, 'matchMedia').mockImplementation((q) => ({
  matches: celular, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
}));

afterEach(() => { window.matchMedia.mockRestore?.(); });

describe('Tutoriales del portal', () => {
  it('en computadora muestra los videos horizontales', () => {
    pantalla(false);
    render(<TutorialesPortal />);
    expect(screen.getByText(/Cómo entrar al portal e instalarlo como app/)).toBeTruthy();
    const video = screen.getByLabelText('Cómo dejar tu testimonio');
    expect(video.getAttribute('src')).toBe('/tutoriales/dejar-testimonio.mp4');
  });

  it('en el celular usa la versión vertical', () => {
    pantalla(true);
    render(<TutorialesPortal />);
    expect(screen.getByLabelText('Cómo dejar tu testimonio').getAttribute('src')).toBe('/tutoriales/dejar-testimonio-celular.mp4');
  });
});
