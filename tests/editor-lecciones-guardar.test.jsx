// Pedido 39 (b) de Jen: al guardar una lección el panel se cerraba solo. Ahora
// se queda abierto con lo guardado (y el id real), dice "Guardado · Sin
// cambios", y Cerrar sigue funcionando. Solo un examen o encuesta nuevo pasa
// directo a sus preguntas, como antes.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { simulado, sesionComo, ADMIN, fetchSimulado } from './simulador';
import EditorLecciones from '../src/components/admin/EditorLecciones';

const montar = () => render(
  <div className="admin-layout">
    <EditorLecciones courseId={7} cursos={[]} notificar={() => {}} confirmar={async () => true} />
  </div>,
);

// La base simulada no guarda lo que se escribe: una lección nueva recibe aquí
// su id y queda en la tabla, como en Supabase.
function guardarAltasEnLaTabla(idNuevo) {
  globalThis.fetch.mockImplementation(async (entrada, init = {}) => {
    const url = typeof entrada === 'string' ? entrada : entrada.url;
    if ((init.method || 'GET').toUpperCase() === 'POST' && url.includes('/rest/v1/curso_lecciones')) {
      const [fila] = JSON.parse(init.body);
      simulado.tablas.curso_lecciones.push({ ...fila, id: idNuevo });
      return new Response(JSON.stringify({ id: idNuevo }), { status: 201, headers: { 'Content-Type': 'application/json' } });
    }
    return fetchSimulado(entrada, init);
  });
}

describe('Editor de lecciones: guardar sin cerrar', () => {
  it('al actualizar una lección el panel sigue abierto y marca Guardado', async () => {
    sesionComo(ADMIN);
    montar();
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Lectura de apoyo' }));
    const panel = await screen.findByRole('dialog');
    fireEvent.change(within(panel).getByLabelText('Título *'), { target: { value: 'Lectura de apoyo (nueva)' } });
    expect(within(panel).getByText('Cambios sin guardar')).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: 'Guardar' }));

    expect(await within(panel).findByText(/Guardado · Sin cambios/)).toBeTruthy();
    expect(screen.getByRole('dialog')).toBe(panel);
    expect(within(panel).getByRole('heading', { name: 'Editar lección' })).toBeTruthy();
    expect(within(panel).getByRole('button', { name: /Guardado/ }).disabled).toBe(true);
    expect(within(panel).queryByText('Cambios sin guardar')).toBeNull();

    // Al volver a escribir se puede guardar otra vez.
    fireEvent.change(within(panel).getByLabelText('Título *'), { target: { value: 'Otra vez' } });
    expect(within(panel).getByRole('button', { name: 'Guardar' }).disabled).toBe(false);
    expect(within(panel).queryByText(/Guardado · Sin cambios/)).toBeNull();
  });

  it('una lección nueva queda abierta con su id real y Cerrar la cierra', async () => {
    sesionComo(ADMIN);
    guardarAltasEnLaTabla(555);
    montar();
    fireEvent.click((await screen.findAllByRole('button', { name: /Agregar lección/ }))[0]);
    // El tipo "Lectura" de la lista de tipos (la fila "Lectura de apoyo" y su
    // asa de arrastre también dicen "Lectura").
    fireEvent.click((await screen.findAllByRole('button', { name: /Lectura/ })).find((b) => b.classList.contains('tipo-leccion')));
    const panel = await screen.findByRole('dialog');
    expect(within(panel).getByRole('heading', { name: 'Nueva lección' })).toBeTruthy();
    fireEvent.change(within(panel).getByLabelText('Título *'), { target: { value: 'Lectura nueva' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Guardar' }));

    expect(await within(panel).findByText(/Guardado · Sin cambios/)).toBeTruthy();
    expect(within(panel).getByRole('heading', { name: 'Editar lección' })).toBeTruthy();
    expect(within(panel).getByLabelText('Título *').value).toBe('Lectura nueva');

    // Guardar otra vez actualiza esa misma lección, no crea otra.
    const altasAntes = simulado.peticiones.filter((p) => p.metodo === 'POST' && p.url.startsWith('/rest/v1/curso_lecciones')).length;
    fireEvent.change(within(panel).getByLabelText('Título *'), { target: { value: 'Lectura nueva 2' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Guardar' }));
    await within(panel).findByText(/Guardado · Sin cambios/);
    expect(simulado.peticiones.filter((p) => p.metodo === 'POST' && p.url.startsWith('/rest/v1/curso_lecciones')).length).toBe(altasAntes);
    expect(simulado.peticiones.some((p) => p.metodo === 'PATCH' && p.url.includes('curso_lecciones') && p.url.includes('id=eq.555'))).toBe(true);

    // Hay dos "Cerrar" (la X del encabezado y el botón del pie); los dos cierran.
    fireEvent.click(within(panel).getAllByRole('button', { name: 'Cerrar' })[0]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('un examen nuevo pasa directo a sus preguntas', async () => {
    sesionComo(ADMIN);
    guardarAltasEnLaTabla(556);
    montar();
    fireEvent.click((await screen.findAllByRole('button', { name: /Agregar lección/ }))[0]);
    fireEvent.click(await screen.findByRole('button', { name: /Examen/ }));
    const panel = await screen.findByRole('dialog');
    fireEvent.change(within(panel).getByLabelText('Título *'), { target: { value: 'Examen diagnóstico' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: /Nueva lección|Editar lección/ })).toBeNull());
    expect(vi.isMockFunction(globalThis.fetch)).toBe(true);
  });
});
