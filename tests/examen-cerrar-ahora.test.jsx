// "Cerrar ahora" en las fechas del examen (1 dic, Dra. Trejo): cierra el
// examen en este momento y le quita "Obligatoria" a la lección, para que a
// quien no lo presentó no le bloquee el curso. El alumno ve un aviso neutro.
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { simulado, sesionComo, ALUMNO, ADMIN } from './simulador';
import EvaluacionLeccion from '../src/components/EvaluacionLeccion';
import EditorEvaluacion from '../src/components/admin/EditorEvaluacion';

const EXAMEN = { id: 910, tipo: 'examen', titulo: 'Examen diagnóstico', obligatoria: true, contenido: {} };

function preparar(config = {}) {
  simulado.tablas.evaluacion_config = [{
    leccion_id: 910, min_aprobacion: 80, intentos_max: null, mostrar_respuestas: true, aleatorio: false, cuenta_calificacion: true,
    mostrar_correctas: 'al_terminar', mostrar_marcas: true, aleatorio_opciones: false,
    mensaje_aprobado: null, mensaje_reprobado: null, abre_en: null, cierra_en: null, testimonio_categoria: null, ...config,
  }];
  simulado.tablas.evaluacion_preguntas = [
    { id: 1, leccion_id: 910, orden: 1, tipo: 'opcion', texto: '¿Qué es ECMO?', opciones: ['A', 'B'], puntos: 1, obligatoria: true },
  ];
  simulado.tablas.evaluacion_claves = [];
  simulado.tablas.evaluacion_intentos = [];
  simulado.tablas.curso_lecciones = [{ id: 910, course_id: 1, tipo: 'examen', titulo: 'Examen diagnóstico', obligatoria: true }];
}

describe('Cerrar ahora un examen', () => {
  it('guarda el cierre y quita "Obligatoria" a la lección', async () => {
    sesionComo(ADMIN);
    preparar();
    const notificar = vi.fn();
    const confirmar = vi.fn(async () => true);
    render(<EditorEvaluacion leccion={EXAMEN} notificar={notificar} confirmar={confirmar} onCerrar={() => {}} />);

    const antes = Date.now();
    fireEvent.click(await screen.findByRole('button', { name: /Cerrar ahora/ }));
    await waitFor(() => expect(notificar).toHaveBeenCalledWith(expect.stringMatching(/^Examen cerrado/), 'success'));
    expect(confirmar).toHaveBeenCalledWith(expect.stringMatching(/deja de ser obligatorio/), 'Cerrar examen');

    const upsert = globalThis.fetch.mock.calls.find(([url, init]) => String(url).includes('/evaluacion_config') && init?.method === 'POST');
    const cierra = new Date(JSON.parse(upsert[1].body)[0].cierra_en).getTime();
    expect(cierra).toBeGreaterThanOrEqual(antes - 1000);
    const parche = globalThis.fetch.mock.calls.find(([url, init]) => String(url).includes('/curso_lecciones') && init?.method === 'PATCH');
    expect(JSON.parse(parche[1].body)).toEqual({ obligatoria: false });

    expect(await screen.findByText(/Cerrado desde el/)).toBeTruthy();
    expect(screen.getByText(/No es obligatorio: no bloquea/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Cerrar ahora/ })).toBeNull();
  });

  it('si se cancela, no cambia nada', async () => {
    sesionComo(ADMIN);
    preparar();
    render(<EditorEvaluacion leccion={EXAMEN} notificar={() => {}} confirmar={async () => false} onCerrar={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: /Cerrar ahora/ }));
    await new Promise((r) => setTimeout(r, 30));
    expect(globalThis.fetch.mock.calls.some(([url, init]) => String(url).includes('/curso_lecciones') && init?.method === 'PATCH')).toBe(false);
    expect(screen.getByRole('button', { name: /Cerrar ahora/ })).toBeTruthy();
  });

  it('al alumno que no lo presentó le sale un aviso neutro', async () => {
    sesionComo(ALUMNO);
    preparar({ cierra_en: new Date(Date.now() - 60_000).toISOString() });
    render(<EvaluacionLeccion leccion={{ ...EXAMEN, obligatoria: false }} userId={ALUMNO.id} esAdmin={false} notificar={() => {}} />);
    const aviso = await screen.findByText(/no afecta tu avance del curso/);
    expect(aviso.closest('p').className).toContain('espera');
  });
});
