// Pedido de la directora: en cada lección elegir si es "Obligatoria" (avance y
// terminar el curso) y, aparte, si es "Requisito para el certificado". La
// segunda casilla escribe en curso_reglas (cert_examenes, cert_encuestas o
// cert_lecciones) al guardar la lección, sin pisar las demás reglas.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { simulado, sesionComo, ADMIN, fetchSimulado } from './simulador';
import EditorLecciones from '../src/components/admin/EditorLecciones';
import { certificadoPideLeccion, cambioRequisitoCertificado } from '../src/lib/reglas';

const REGLAS = {
  course_id: 7, cupo: 30, orden_avance: 'secuencial', regla_finalizacion: 'lecciones', porcentaje_finalizacion: 100,
  prerrequisitos: [], entrega_certificado: true, cert_lecciones: null, cert_encuestas: [], cert_examenes: [],
  cert_promedio_min: 80, cert_promedio_modo: 'promedio', cert_examen_final: false, cert_video_min: null, cert_qr_posicion: 'arriba-izquierda',
};

let guardadas;
let fallarReglas;

beforeEach(() => {
  sesionComo(ADMIN);
  simulado.tablas.curso_lecciones.push(
    { id: 105, course_id: 7, orden: 5, titulo: 'Examen del módulo', tipo: 'examen', descripcion: '', duracion_min: 20, obligatoria: true },
    { id: 106, course_id: 7, orden: 6, titulo: 'Encuesta de satisfacción', tipo: 'encuesta', descripcion: '', duracion_min: 5, obligatoria: true },
  );
  simulado.tablas.curso_reglas = [{ ...REGLAS }];
  guardadas = [];
  fallarReglas = false;
  // Se guarda lo que se manda a curso_reglas para revisarlo.
  globalThis.fetch.mockImplementation(async (entrada, init = {}) => {
    const url = typeof entrada === 'string' ? entrada : entrada.url;
    if ((init.method || 'GET').toUpperCase() === 'POST' && url.includes('/rest/v1/curso_reglas')) {
      if (fallarReglas) return new Response(JSON.stringify({ code: '42501', message: 'permiso denegado' }), { status: 403, headers: { 'Content-Type': 'application/json' } });
      guardadas.push(JSON.parse(init.body)[0]);
    }
    return fetchSimulado(entrada, init);
  });
});

afterEach(() => {
  globalThis.fetch.mockImplementation(fetchSimulado);
});

const montar = (notificar = () => {}) => render(
  <div className="admin-layout">
    <EditorLecciones courseId={7} cursos={[]} notificar={notificar} confirmar={async () => true} />
  </div>,
);

async function abrir(titulo) {
  fireEvent.click(await screen.findByRole('button', { name: `Editar ${titulo}` }));
  const panel = await screen.findByRole('dialog');
  const casilla = await within(panel).findByRole('checkbox', { name: /Requisito para el certificado/ });
  return { panel, casilla };
}

async function guardar(panel) {
  fireEvent.click(within(panel).getByRole('button', { name: 'Guardar' }));
  await within(panel).findByText(/Guardado · Sin cambios/);
}

describe('Editor de lecciones: requisito para el certificado', () => {
  it('"Obligatoria" ya no habla del examen final', async () => {
    montar();
    const { panel } = await abrir('Lectura de apoyo');
    expect(within(panel).getByText(/Cuenta para el avance y para terminar el curso/)).toBeTruthy();
    expect(within(panel).queryByText(/presentar el examen final/)).toBeNull();
    expect(within(panel).getByText(/Lo que pide el certificado se ve completo en Reglas → Certificado/)).toBeTruthy();
  });

  it('marca un examen: lo agrega a cert_examenes sin pisar las demás reglas', async () => {
    montar();
    const { panel, casilla } = await abrir('Examen del módulo');
    expect(casilla.checked).toBe(false);
    fireEvent.click(casilla);
    expect(within(panel).getByText('Cambios sin guardar')).toBeTruthy();
    await guardar(panel);
    expect(guardadas).toHaveLength(1);
    expect(guardadas[0]).toMatchObject({
      course_id: 7, cert_examenes: [105], cert_encuestas: [], cert_lecciones: null,
      cupo: 30, orden_avance: 'secuencial', regla_finalizacion: 'lecciones',
      cert_promedio_min: 80, cert_examen_final: false, cert_qr_posicion: 'arriba-izquierda',
    });
    expect(within(panel).getByRole('checkbox', { name: /Requisito para el certificado/ }).checked).toBe(true);
  });

  it('desmarca un examen: lo quita de cert_examenes', async () => {
    simulado.tablas.curso_reglas = [{ ...REGLAS, cert_examenes: [105, 999] }];
    montar();
    const { panel, casilla } = await abrir('Examen del módulo');
    expect(casilla.checked).toBe(true);
    fireEvent.click(casilla);
    await guardar(panel);
    expect(guardadas[0].cert_examenes).toEqual([999]);
  });

  it('marca una encuesta: la agrega a cert_encuestas', async () => {
    montar();
    const { panel, casilla } = await abrir('Encuesta de satisfacción');
    expect(casilla.checked).toBe(false);
    fireEvent.click(casilla);
    await guardar(panel);
    expect(guardadas[0].cert_encuestas).toEqual([106]);
    expect(guardadas[0].cert_examenes).toEqual([]);
  });

  it('desmarca una encuesta ya pedida', async () => {
    simulado.tablas.curso_reglas = [{ ...REGLAS, cert_encuestas: [106] }];
    montar();
    const { panel, casilla } = await abrir('Encuesta de satisfacción');
    expect(casilla.checked).toBe(true);
    fireEvent.click(casilla);
    await guardar(panel);
    expect(guardadas[0].cert_encuestas).toEqual([]);
  });

  it('con "las obligatorias" (null) sigue a Obligatoria y, al cambiarla, la vuelve lista explícita', async () => {
    montar();
    const { panel, casilla } = await abrir('Lectura de apoyo');
    expect(casilla.checked).toBe(true);
    expect(within(panel).getByText(/pasa a pedir una lista fija/)).toBeTruthy();
    // Sin tocarla, sigue a "Obligatoria".
    fireEvent.click(within(panel).getByRole('checkbox', { name: /Obligatoria/ }));
    expect(within(panel).getByRole('checkbox', { name: /Requisito para el certificado/ }).checked).toBe(false);
    fireEvent.click(within(panel).getByRole('checkbox', { name: /Obligatoria/ }));
    // Desmarcarla: las obligatorias de hoy (sin secciones ni encuestas) menos esta.
    fireEvent.click(within(panel).getByRole('checkbox', { name: /Requisito para el certificado/ }));
    await guardar(panel);
    expect(guardadas[0].cert_lecciones).toEqual([102, 104, 105]);
    expect(within(panel).getByRole('checkbox', { name: /Requisito para el certificado/ }).checked).toBe(false);
    expect(within(panel).queryByText(/pasa a pedir una lista fija/)).toBeNull();
  });

  it('una lección opcional marcada para el certificado vuelve la lista explícita con ella', async () => {
    simulado.tablas.curso_lecciones.find((l) => l.id === 104).obligatoria = false;
    montar();
    const { panel, casilla } = await abrir('Tarea final');
    expect(casilla.checked).toBe(false);
    fireEvent.click(casilla);
    await guardar(panel);
    expect(guardadas[0].cert_lecciones).toEqual([102, 103, 105, 104]);
  });

  it('con lista explícita agrega y quita la lección', async () => {
    simulado.tablas.curso_reglas = [{ ...REGLAS, cert_lecciones: [102] }];
    montar();
    let { panel, casilla } = await abrir('Lectura de apoyo');
    expect(casilla.checked).toBe(false);
    fireEvent.click(casilla);
    await guardar(panel);
    expect(guardadas[0].cert_lecciones).toEqual([102, 103]);

    fireEvent.click(within(panel).getAllByRole('button', { name: 'Cerrar' })[0]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    ({ panel, casilla } = await abrir('Introducción en video'));
    expect(casilla.checked).toBe(true);
    fireEvent.click(casilla);
    await guardar(panel);
    expect(guardadas[1].cert_lecciones).toEqual([]);
  });

  it('sin tocar la casilla no escribe en curso_reglas', async () => {
    montar();
    const { panel } = await abrir('Lectura de apoyo');
    fireEvent.change(within(panel).getByLabelText('Título *'), { target: { value: 'Lectura de apoyo 2' } });
    await guardar(panel);
    expect(guardadas).toHaveLength(0);
  });

  it('si falla guardar el requisito avisa y deja la casilla para reintentar', async () => {
    fallarReglas = true;
    const notificar = vi.fn();
    montar(notificar);
    const { panel, casilla } = await abrir('Examen del módulo');
    fireEvent.click(casilla);
    fireEvent.click(within(panel).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(notificar).toHaveBeenCalledWith(expect.stringMatching(/Lección actualizada, pero no se pudo cambiar el requisito del certificado: permiso denegado/), 'error'));
    expect(within(panel).getByRole('checkbox', { name: /Requisito para el certificado/ }).checked).toBe(true);
    expect(within(panel).getByRole('button', { name: 'Guardar' }).disabled).toBe(false);
  });

  it('sin la tabla curso_reglas no muestra la casilla', async () => {
    delete simulado.tablas.curso_reglas;
    montar();
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Lectura de apoyo' }));
    const panel = await screen.findByRole('dialog');
    await waitFor(() => expect(within(panel).queryByText(/Revisando lo que pide el certificado/)).toBeNull());
    expect(within(panel).queryByRole('checkbox', { name: /Requisito para el certificado/ })).toBeNull();
    expect(within(panel).getByRole('checkbox', { name: /Obligatoria/ })).toBeTruthy();
  });

  it('las secciones no la llevan', async () => {
    montar();
    fireEvent.click(await screen.findByRole('button', { name: 'Editar sección Módulo I' }));
    const panel = await screen.findByRole('dialog');
    await waitFor(() => expect(within(panel).queryByText(/Revisando lo que pide el certificado/)).toBeNull());
    expect(within(panel).queryByRole('checkbox', { name: /Requisito para el certificado/ })).toBeNull();
  });
});

describe('reglas: requisito del certificado por lección', () => {
  it('con "porcentaje" y lista null ninguna lección es requisito en particular', () => {
    const reglas = { ...REGLAS, regla_finalizacion: 'porcentaje' };
    expect(certificadoPideLeccion(reglas, { id: 1, tipo: 'texto', obligatoria: true })).toBe(false);
    expect(cambioRequisitoCertificado(reglas, { id: 1, tipo: 'texto', obligatoria: true }, false, [])).toBeNull();
    expect(cambioRequisitoCertificado(reglas, { id: 1, tipo: 'texto', obligatoria: true }, true, [{ id: 2, tipo: 'video', obligatoria: true }]))
      .toEqual({ cert_lecciones: [2, 1] });
  });

  it('las secciones no cuentan', () => {
    expect(certificadoPideLeccion(REGLAS, { id: 101, tipo: 'seccion' })).toBe(false);
    expect(cambioRequisitoCertificado(REGLAS, { id: 101, tipo: 'seccion' }, true)).toBeNull();
  });
});
