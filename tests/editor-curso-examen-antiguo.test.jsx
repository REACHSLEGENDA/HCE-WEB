// La pestaña "Examen final (antiguo)" solo aparece en los cursos que todavía
// tienen preguntas del examen anterior (1 dic, Dra. Trejo: "que solo sea lección").
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import EditorCursoPestanas from '../src/components/admin/EditorCursoPestanas';

const base = { titulo: 'Curso', courseId: 5, activo: true, onPestana: () => {}, onCerrar: () => {} };

describe('Pestaña del examen final antiguo', () => {
  it('no aparece si el curso no tiene esas preguntas', () => {
    render(<EditorCursoPestanas {...base} pestana="info" ocultas={['examen']}><p>contenido</p></EditorCursoPestanas>);
    expect(screen.queryByRole('tab', { name: /Examen final/ })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Lecciones' })).toBeTruthy();
  });

  it('aparece, con "(antiguo)", si el curso todavía las tiene', () => {
    render(<EditorCursoPestanas {...base} pestana="info" ocultas={[]}><p>contenido</p></EditorCursoPestanas>);
    expect(screen.getByRole('tab', { name: 'Examen final (antiguo)' })).toBeTruthy();
  });
});
