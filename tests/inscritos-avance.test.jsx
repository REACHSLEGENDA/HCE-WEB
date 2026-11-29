// Pedido 17 de Jen: en Editar curso → Alumnos inscritos todos salían en
// "0/27 · 0%" aunque en Métricas ya habían avanzado. El avance se calcula
// como en Métricas ("Avance del curso"): lecciones obligatorias completadas
// (las complete el aula o el servidor), 100% con certificado, sin contar las
// lecciones en borrador, y las opcionales hechas se ven aparte.
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { simulado, sesionComo, ADMIN } from './simulador';
import InscritosCurso from '../src/components/admin/InscritosCurso';

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function preparar() {
  sesionComo(ADMIN);
  const t = simulado.tablas;
  t.profiles = [
    { id: A, nombre_completo: 'Ana Avance', email: 'ana@x.test' },
    { id: B, nombre_completo: 'Beto Certificado', email: 'beto@x.test' },
    { id: C, nombre_completo: 'Caro Nueva', email: 'caro@x.test' },
  ];
  t.inscripciones = [A, B, C].map((u, i) => ({ id: i + 1, user_id: u, course_id: 7, origen: 'admin', created_at: '2026-11-0' + (i + 1) }));
  t.curso_lecciones = [
    { id: 201, course_id: 7, orden: 1, titulo: 'Módulo I', tipo: 'seccion', obligatoria: false },
    { id: 202, course_id: 7, orden: 2, titulo: 'Video', tipo: 'video', obligatoria: true },
    { id: 203, course_id: 7, orden: 3, titulo: 'Examen diagnóstico', tipo: 'examen', obligatoria: true },
    { id: 204, course_id: 7, orden: 4, titulo: 'Encuesta de satisfacción', tipo: 'encuesta', obligatoria: false },
    { id: 205, course_id: 7, orden: 5, titulo: 'Lectura en borrador', tipo: 'texto', obligatoria: true, publicada: false },
  ];
  // Más de 1,000 filas de avance de otros alumnos antes de las de Ana: si no se
  // pidiera en tandas, su avance se perdería.
  const relleno = Array.from({ length: 1100 }, (_, i) => ({
    user_id: `ffffffff-ffff-4fff-8fff-${String(i).padStart(12, '0')}`, course_id: 7, leccion_id: 202, porcentaje: 100, completada: true,
  }));
  t.leccion_progreso = [
    ...relleno,
    // Ana: el examen lo completó el servidor; la encuesta (opcional) también.
    { user_id: A, course_id: 7, leccion_id: 203, porcentaje: 100, completada: true },
    { user_id: A, course_id: 7, leccion_id: 204, porcentaje: 100, completada: true },
    // Lección en borrador: no cuenta.
    { user_id: A, course_id: 7, leccion_id: 205, porcentaje: 100, completada: true },
    // Video a medias: todavía no es una lección completada.
    { user_id: C, course_id: 7, leccion_id: 202, porcentaje: 40, completada: false },
  ];
  t.certificates = [{ id: 1, user_id: B, course_id: 7 }];
}

const filaDe = async (nombre) => (await screen.findByText(nombre)).closest('tr');

describe('Avance en Alumnos inscritos', () => {
  it('cuenta lo completado por el servidor, deja fuera los borradores y muestra las opcionales', async () => {
    preparar();
    render(<InscritosCurso courseId={7} perfiles={simulado.tablas.profiles} notificar={() => {}} confirmar={async () => true} />);

    const ana = await filaDe('Ana Avance');
    expect(within(ana).getByText(/1\/2 · 50%/)).toBeTruthy();
    expect(within(ana).getByText('+1 opcional')).toBeTruthy();

    const beto = await filaDe('Beto Certificado');
    expect(within(beto).getByText(/0\/2 · 100%/)).toBeTruthy();

    const caro = await filaDe('Caro Nueva');
    expect(within(caro).getByText(/0\/2 · 0%/)).toBeTruthy();
  });

  it('si ninguna lección es obligatoria, cuentan todas (como en Métricas)', async () => {
    preparar();
    simulado.tablas.curso_lecciones = simulado.tablas.curso_lecciones.map((l) => ({ ...l, obligatoria: false }));
    render(<InscritosCurso courseId={7} perfiles={simulado.tablas.profiles} notificar={() => {}} confirmar={async () => true} />);
    const ana = await filaDe('Ana Avance');
    expect(within(ana).getByText(/2\/3 · 67%/)).toBeTruthy();
  });
});
