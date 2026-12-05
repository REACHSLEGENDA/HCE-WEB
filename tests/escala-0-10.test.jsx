// Pregunta "Escala 0 a 10" (tipo NPS, 5 dic 2026): el editor la agrega con
// las etiquetas de los extremos, el alumno elige del 0 al 10 (el 0 cuenta como
// respuesta), el servidor la valida sin calificarla y el análisis muestra el
// promedio y el NPS (% de 9 y 10 menos % de 0 a 6).
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { simulado, sesionComo, fetchSimulado, ALUMNO, ADMIN } from './simulador';
import EvaluacionLeccion from '../src/components/EvaluacionLeccion';
import EditorEvaluacion from '../src/components/admin/EditorEvaluacion';
import VistaAlumnoEvaluacion from '../src/components/admin/VistaAlumnoEvaluacion';
import AnalisisEvaluaciones from '../src/components/admin/AnalisisEvaluaciones';
import { calcularNps, analizarPreguntas, textoRespuesta } from '../src/lib/analisisEvaluacion';
import { etiquetasEscala10 } from '../src/lib/evaluacionesBase';
import { firmaEvaluacion, validarBorradorEvaluacion } from '../src/lib/borradorEvaluacion';
import { limpiarRespuesta, calificar, testimonioDe } from '../netlify/functions/evaluacion-enviar.js';

const ENCUESTA = { id: 900, tipo: 'encuesta', titulo: 'Encuesta de satisfacción', contenido: {} };
const EXAMEN = { id: 901, tipo: 'examen', titulo: 'Examen ECMO', contenido: {} };
const NPS_TEXTO = 'En una escala del 0 al 10, ¿qué tan probable es que recomiendes este curso a un colega?';
const PREGUNTA_NPS = { id: 5, leccion_id: 900, orden: 1, tipo: 'escala10', texto: NPS_TEXTO, opciones: ['Nada probable', 'Totalmente probable'], puntos: 1, obligatoria: true };

const llamadas = (parte, metodo = 'POST') => globalThis.fetch.mock.calls
  .filter(([url, init]) => String(url).includes(parte) && (init?.method || 'GET') === metodo);

describe('Cálculo del NPS', () => {
  it('promotores (9-10) menos detractores (0-6), con promedio y conteos', () => {
    expect(calcularNps([10, 9, 9, 7, 3])).toEqual({ total: 5, promotores: 3, pasivos: 1, detractores: 1, promedio: 7.6, nps: 40 });
    // El 0 es una respuesta válida (detractor); lo que no es 0..10 se ignora.
    expect(calcularNps([0, 6, 8, 11, -1, 2.5, null])).toEqual({ total: 3, promotores: 0, pasivos: 1, detractores: 2, promedio: 14 / 3, nps: -67 });
    expect(calcularNps([10, 10])).toMatchObject({ nps: 100, promedio: 10 });
    expect(calcularNps([])).toEqual({ total: 0, promotores: 0, pasivos: 0, detractores: 0, promedio: null, nps: null });
  });

  it('el análisis por pregunta cuenta cada número y da el NPS; el Excel y los intentos lo leen bien', () => {
    const intentos = [10, 9, 0, 7].map((v, i) => ({ user_id: `u${i}`, numero: 1, respuestas: { 5: v } }));
    const [q] = analizarPreguntas({ preguntas: [PREGUNTA_NPS], intentos });
    expect(q.contestada).toBe(4);
    expect(q.calificable).toBe(false);
    expect(q.opciones).toHaveLength(11);
    expect(q.opciones[0]).toMatchObject({ texto: '0 · Nada probable', veces: 1 });
    expect(q.opciones[7]).toMatchObject({ texto: '7', veces: 1 });
    expect(q.opciones[10]).toMatchObject({ texto: '10 · Totalmente probable', veces: 1, porcentaje: 25 });
    expect(q.promedioEscala).toBe(6.5);
    expect(q.nps).toMatchObject({ total: 4, promotores: 2, pasivos: 1, detractores: 1, nps: 25 });

    expect(textoRespuesta(PREGUNTA_NPS, 0)).toBe('0 · Nada probable');
    expect(textoRespuesta(PREGUNTA_NPS, 8)).toBe('8');
    expect(textoRespuesta(PREGUNTA_NPS, null)).toBe('');
  });

  it('las etiquetas vacías no se muestran; sin etiquetas guardadas salen las de siempre', () => {
    expect(etiquetasEscala10([])).toEqual(['Nada probable', 'Totalmente probable']);
    expect(etiquetasEscala10(['', ' Muy probable '])).toEqual(['', 'Muy probable']);
    expect(textoRespuesta({ ...PREGUNTA_NPS, opciones: ['', ''] }, 0)).toBe('0');
  });
});

describe('Servidor y borrador', () => {
  it('acepta del 0 al 10 y rechaza lo demás', () => {
    const p = { id: 5, tipo: 'escala10', opciones: ['Nada probable', 'Totalmente probable'] };
    expect(limpiarRespuesta(p, 0)).toBe(0);
    expect(limpiarRespuesta(p, 10)).toBe(10);
    expect(limpiarRespuesta(p, '7')).toBe(7);
    [11, -1, 2.5, '', ' ', 'diez', true, false, [3], null].forEach((v) => expect(limpiarRespuesta(p, v)).toBeNull());
  });

  it('no cuenta para la calificación del examen', () => {
    const preguntas = [{ id: 1, tipo: 'opcion', opciones: ['A', 'B'], puntos: 1 }, { id: 5, tipo: 'escala10', opciones: [], puntos: 5 }];
    const r = calificar(preguntas, { 1: 0, 5: 3 }, new Map([[1, [0]], [5, [3]]]));
    expect(r).toMatchObject({ puntosPosibles: 1, puntosObtenidos: 1, calificables: 1 });
    expect(r.detalle[5]).toBeUndefined();
  });

  it('las estrellas del testimonio toman la escala 0 a 10 llevada a 5', () => {
    const preguntas = [
      { id: 5, tipo: 'escala10', opciones: [] },
      { id: 6, tipo: 'abierta', rol: 'testimonio_comentario' },
      { id: 7, tipo: 'opcion', opciones: ['Sí', 'No'], rol: 'testimonio_permiso' },
    ];
    const t = testimonioDe({ preguntas, limpias: { 5: 8, 6: 'Muy bueno', 7: 0 }, config: { testimonio_categoria: 'ECMO SIM' } });
    expect(t).toEqual({ experience: 'ECMO SIM', content: 'Muy bueno', rating: 4 });
  });

  it('el borrador local guarda el 0 y descarta un número fuera de rango', () => {
    const datos = { config: {}, preguntas: [PREGUNTA_NPS] };
    const base = { version: 1, firma: firmaEvaluacion(datos, 'encuesta'), intentosPrevios: 0, iniciadoEn: new Date().toISOString(), orden: [] };
    expect(validarBorradorEvaluacion({ ...base, respuestas: { 5: 0 } }, datos, 0, 'encuesta').respuestas).toEqual({ 5: 0 });
    expect(validarBorradorEvaluacion({ ...base, respuestas: { 5: 11 } }, datos, 0, 'encuesta')).toBeNull();
  });
});

describe('El alumno contesta la escala 0 a 10', () => {
  it('11 opciones del 0 al 10 en un radiogroup, con los extremos; el 0 cuenta y se envía', async () => {
    sesionComo(ALUMNO);
    simulado.tablas.evaluacion_config = [{ leccion_id: 900, aleatorio: false }];
    simulado.tablas.evaluacion_preguntas = [PREGUNTA_NPS];
    simulado.tablas.evaluacion_intentos = [];
    simulado.netlify['evaluacion-enviar'] = { ok: true, tipo: 'encuesta', aprobado: null, calificacion: null, mostrarCalificacion: false };
    render(<EvaluacionLeccion leccion={ENCUESTA} userId={ALUMNO.id} esAdmin={false} notificar={() => {}} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Responder encuesta' }));
    const grupo = screen.getByRole('radiogroup', { name: /del 0 al 10/ });
    const radios = within(grupo).getAllByRole('radio');
    expect(radios.map((r) => r.value)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(screen.getByText('0 = Nada probable')).toBeTruthy();
    expect(screen.getByText('10 = Totalmente probable')).toBeTruthy();
    // Radios nativos con el mismo name: el teclado (flechas) los recorre.
    expect(new Set(radios.map((r) => r.name)).size).toBe(1);

    fireEvent.click(within(grupo).getByRole('radio', { name: '0, Nada probable' }));
    expect(within(grupo).getByRole('radio', { name: '0, Nada probable' }).checked).toBe(true);
    const clave = Object.keys(localStorage).find((k) => k.startsWith('hce:evaluacion:borrador'));
    expect(JSON.parse(localStorage.getItem(clave)).respuestas).toEqual({ 5: 0 });

    // Contestada (aunque sea 0): pasa sola al envío.
    fireEvent.click(await screen.findByRole('button', { name: 'Enviar encuesta' }));
    await waitFor(() => expect(llamadas('/.netlify/functions/evaluacion-enviar')).toHaveLength(1));
    expect(JSON.parse(llamadas('/.netlify/functions/evaluacion-enviar')[0][1].body).respuestas).toEqual({ 5: 0 });
    expect(await screen.findByText('¡Gracias por tus respuestas!')).toBeTruthy();
  });

  it('la vista "Como la ve el alumno" muestra la misma escala y se puede probar', () => {
    render(<VistaAlumnoEvaluacion esExamen={false} config={{}} preguntas={[{ ...PREGUNTA_NPS, opciones: ['Nunca', ''] }]} />);
    const grupo = screen.getByRole('radiogroup', { name: /del 0 al 10/ });
    expect(within(grupo).getAllByRole('radio')).toHaveLength(11);
    expect(screen.getByText('0 = Nunca')).toBeTruthy();
    expect(screen.queryByText(/^10 =/)).toBeNull();
    fireEvent.click(within(grupo).getByRole('radio', { name: '9' }));
    expect(screen.getByText(/1 contestadas/)).toBeTruthy();
  });
});

describe('Editor: "+ Escala 0 a 10"', () => {
  function prepararEditor(leccionId) {
    sesionComo(ADMIN);
    simulado.tablas.evaluacion_config = [{ leccion_id: leccionId, min_aprobacion: 80 }];
    simulado.tablas.evaluacion_preguntas = [];
    simulado.tablas.evaluacion_claves = [];
  }

  it('en una encuesta la agrega con sus etiquetas y la marca como obligatoria', async () => {
    prepararEditor(900);
    const notificar = vi.fn();
    render(<EditorEvaluacion leccion={ENCUESTA} notificar={notificar} confirmar={async () => true} onCerrar={() => {}} />);

    fireEvent.click(await screen.findByRole('button', { name: /Escala 0 a 10/ }));
    fireEvent.change(await screen.findByLabelText('Pregunta *'), { target: { value: NPS_TEXTO } });
    expect(screen.getByLabelText('Etiqueta del 0').value).toBe('Nada probable');
    expect(screen.getByLabelText('Etiqueta del 10').value).toBe('Totalmente probable');
    // Se puede escribir con espacios (no se recortan al teclear).
    fireEvent.change(screen.getByLabelText('Etiqueta del 10'), { target: { value: 'Muy probable ' } });
    expect(screen.getByLabelText('Etiqueta del 10').value).toBe('Muy probable ');
    expect(screen.getByRole('checkbox', { name: 'Obligatoria' }).checked).toBe(true);
    expect(screen.queryByRole('button', { name: /Agregar opción/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Guardar pregunta' }));
    await waitFor(() => expect(llamadas('/evaluacion_claves').length).toBeGreaterThan(0));
    const pregunta = JSON.parse(llamadas('/evaluacion_preguntas').at(-1)[1].body)[0];
    expect(pregunta).toMatchObject({ tipo: 'escala10', texto: NPS_TEXTO, opciones: ['Nada probable', 'Muy probable'], obligatoria: true });
    expect(JSON.parse(llamadas('/evaluacion_claves').at(-1)[1].body)[0].correctas).toEqual([]);
    expect(notificar).not.toHaveBeenCalledWith(expect.stringMatching(/No se pudo/), 'error');
  });

  it('en un examen también está y avisa que no cuenta para la calificación', async () => {
    prepararEditor(901);
    render(<EditorEvaluacion leccion={EXAMEN} notificar={() => {}} confirmar={async () => true} onCerrar={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: /Escala 0 a 10/ }));
    expect(await screen.findByText(/No cuenta para la calificación/)).toBeTruthy();
    // Sin puntos: no se califica.
    expect(screen.queryByRole('spinbutton', { name: 'Puntos' })).toBeNull();
  });

  it('si falta escala-0-10.sql (error 23514), avisa qué migración correr', async () => {
    prepararEditor(900);
    const notificar = vi.fn();
    globalThis.fetch.mockImplementation(async (url, init = {}) => {
      if (String(url).includes('/rest/v1/evaluacion_preguntas') && init.method === 'POST') {
        return new Response(JSON.stringify({ code: '23514', message: 'new row violates check constraint "evaluacion_preguntas_tipo_check"' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
      }
      return fetchSimulado(url, init);
    });
    try {
      render(<EditorEvaluacion leccion={ENCUESTA} notificar={notificar} confirmar={async () => true} onCerrar={() => {}} />);
      fireEvent.click(await screen.findByRole('button', { name: /Escala 0 a 10/ }));
      fireEvent.change(await screen.findByLabelText('Pregunta *'), { target: { value: NPS_TEXTO } });
      fireEvent.click(screen.getByRole('button', { name: 'Guardar pregunta' }));
      await waitFor(() => expect(notificar).toHaveBeenCalledWith(expect.stringMatching(/escala-0-10\.sql/), 'error'));
    } finally {
      globalThis.fetch.mockImplementation(fetchSimulado);
    }
  });
});

describe('Análisis de la encuesta', () => {
  it('muestra el promedio y el NPS con promotores, pasivos y detractores', async () => {
    sesionComo(ADMIN);
    simulado.tablas.evaluacion_config = [{ leccion_id: 900 }];
    simulado.tablas.evaluacion_preguntas = [PREGUNTA_NPS];
    simulado.tablas.evaluacion_claves = [];
    const intentos = [10, 9, 9, 7, 3].map((v, i) => ({
      id: i + 1, leccion_id: 900, user_id: `u${i}`, numero: 1, respuestas: { 5: v }, enviado_en: new Date().toISOString(), duracion_seg: 60,
    }));
    render(<AnalisisEvaluaciones tituloCurso="ECMO" lecciones={[{ ...ENCUESTA, orden: 1 }]} intentos={intentos} perfiles={[]} inscritos={5} />);

    expect(await screen.findByText('Promedio 7.6 de 10 · 5 respuestas')).toBeTruthy();
    const nps = screen.getByLabelText('NPS de la pregunta 1');
    expect(within(nps).getByText('+40')).toBeTruthy();
    expect(within(nps).getByText('3 · 60%')).toBeTruthy();
    expect(within(nps).getAllByText('1 · 20%')).toHaveLength(2);
    expect(screen.getByText('10 · Totalmente probable')).toBeTruthy();
  });
});
