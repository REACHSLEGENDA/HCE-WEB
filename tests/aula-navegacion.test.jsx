// Aula (29 nov): franja del curso arriba, navegación arriba y abajo, aviso al
// pasar sin marcar, PDF con descarga, fuentes y repaso, y sin notas ni dudas
// en encuestas. Monta el aula real con Supabase simulado.
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { NotificationProvider } from '../src/context/NotificationContext';
import { ALUMNO, sesionComo, simulado } from './simulador.js';
import AutoCompletarLeccion from '../src/components/aula/AutoCompletarLeccion';

vi.mock('../src/context/AuthContext', async () => {
  const { authSimulado } = await import('./simulador.js');
  return { useAuth: () => authSimulado.valor, AuthProvider: ({ children }) => children };
});

async function esperar(vueltas = 8) {
  for (let i = 0; i < vueltas; i += 1) {
    await act(async () => { await new Promise((r) => setTimeout(r, 25)); });
  }
}

async function montarAula() {
  const { default: Classroom } = await import('../src/pages/Classroom');
  let r;
  await act(async () => {
    r = render(
      <MemoryRouter initialEntries={['/classroom/7']}>
        <NotificationProvider>
          <Routes><Route path="/classroom/:id" element={<Classroom />} /></Routes>
        </NotificationProvider>
      </MemoryRouter>,
    );
  });
  await esperar();
  return r;
}

const clic = async (el) => { await act(async () => { fireEvent.click(el); }); await esperar(4); };
const tituloLeccion = (c) => c.querySelector('.leccion-cabecera h2')?.textContent;
const navAbajo = (c) => c.querySelector('.aula-nav-lecciones--abajo');

beforeEach(() => {
  simulado.tablas.curso_lecciones.push(
    { id: 105, course_id: 7, orden: 5, titulo: 'Artículo de revisión', tipo: 'pdf', descripcion: '', duracion_min: 10, obligatoria: true },
    { id: 106, course_id: 7, orden: 6, titulo: 'Encuesta final', tipo: 'encuesta', descripcion: '', duracion_min: 5, obligatoria: true },
  );
  simulado.tablas.leccion_contenido.push(
    {
      leccion_id: 105, youtube_video_id: null, archivo_path: '7/105/articulo.pdf', texto: null, enlace: null,
      fuentes: 'Smith J. ECMO en adultos. 2024.',
      repaso: [{ pregunta: '¿Qué es ECMO?', opciones: ['Oxigenación extracorpórea', 'Un fármaco'], correcta: 0, explicacion: '' }],
    },
    { leccion_id: 106, youtube_video_id: null, archivo_path: null, texto: null, enlace: null },
  );
  simulado.tablas.leccion_notas = [];
  sesionComo(ALUMNO);
});

describe('Aula: encabezado, navegación y avance', () => {
  it('muestra el curso arriba y la navegación arriba y abajo', async () => {
    const { container } = await montarAula();
    const franja = container.querySelector('.aula-info-curso');
    expect(franja, 'falta la franja del curso').toBeTruthy();
    expect(within(franja).getByRole('heading', { level: 1 }).textContent).toBe('ECMO básico de prueba');
    expect(franja.textContent).toContain('10 horas');
    expect(within(franja).getByRole('button', { name: /Ver información del curso/ })).toBeTruthy();
    // La información ya no está abajo en la columna derecha.
    expect(container.querySelector('.classroom-info-sidebar h1')).toBeNull();

    expect(tituloLeccion(container)).toBe('Lectura de apoyo');
    const arriba = container.querySelector('.aula-nav-lecciones--arriba');
    expect(arriba?.textContent).toContain('Tarea final');
    expect(navAbajo(container)?.textContent).toContain('Siguiente lección');
  });

  it('avisa al pasar sin marcar: "Seguir sin marcar" y "Marcar y seguir"', async () => {
    const r = await montarAula();
    const { container } = r;
    await clic(navAbajo(container).querySelector('.aula-nav-btn--siguiente'));
    const dialogo = r.getByRole('dialog', { name: /Ya terminaste esta lección/ });
    expect(dialogo.textContent).toContain('Márcala como completada para que cuente en tu avance');
    await clic(within(dialogo).getByRole('button', { name: 'Seguir sin marcar' }));
    expect(r.queryByRole('dialog')).toBeNull();
    expect(tituloLeccion(container)).toBe('Tarea final');

    // Regresa y ahora la marca al seguir: se guarda el avance de la lectura.
    await clic(navAbajo(container).querySelector('.aula-nav-btn--anterior'));
    expect(tituloLeccion(container)).toBe('Lectura de apoyo');
    simulado.peticiones = [];
    await clic(container.querySelector('.aula-nav-lecciones--arriba .aula-nav-btn--siguiente'));
    await clic(within(r.getByRole('dialog')).getByRole('button', { name: /Marcar y seguir/ }));
    expect(tituloLeccion(container)).toBe('Tarea final');
    expect(simulado.peticiones.some((p) => p.metodo === 'POST' && p.url.startsWith('/rest/v1/leccion_progreso'))).toBe(true);

    // Ya marcada: pasa sin preguntar.
    await clic(navAbajo(container).querySelector('.aula-nav-btn--anterior'));
    await clic(navAbajo(container).querySelector('.aula-nav-btn--siguiente'));
    expect(r.queryByRole('dialog')).toBeNull();
    expect(tituloLeccion(container)).toBe('Tarea final');
  });

  it('PDF: descarga visible, fuentes y repaso; encuesta sin notas ni dudas', async () => {
    const r = await montarAula();
    const { container } = r;
    const irA = async (titulo) => {
      const boton = [...container.querySelectorAll('.temario--escritorio .temario-item')].find((b) => b.textContent.includes(titulo));
      await clic(boton);
      expect(tituloLeccion(container)).toBe(titulo);
    };

    await irA('Artículo de revisión');
    expect(r.getByRole('link', { name: /Descargar PDF/ })).toBeTruthy();
    expect(container.querySelector('iframe.visor-pdf-marco')?.getAttribute('src')).toContain('#view=FitH');
    expect(container.textContent).toContain('Smith J. ECMO en adultos');
    expect(container.textContent).toContain('Comprueba lo que aprendiste');
    expect(container.querySelector('.notas-leccion')).toBeTruthy();
    expect(container.querySelector('.classroom-doubts-card')).toBeTruthy();

    await irA('Encuesta final');
    expect(container.querySelector('.notas-leccion')).toBeNull();
    expect(container.querySelector('.classroom-doubts-card')).toBeNull();
  });
});

describe('Aula: biblioteca del curso', () => {
  it('abre el PDF dentro del aula, además de poder descargarlo', async () => {
    simulado.tablas.curso_archivos = [{
      id: 9, course_id: 7, leccion_id: null, nombre: 'Guía ELSO.pdf', ruta: '7/guia.pdf', tamano: 2048,
      tipo: 'application/pdf', etiquetas: [], compartido: true, subido_en: new Date().toISOString(),
    }];
    const r = await montarAula();
    await clic(r.getByRole('button', { name: /Biblioteca del curso/ }));
    const biblioteca = r.getByRole('dialog', { name: 'Biblioteca del curso' });
    expect(within(biblioteca).getByRole('button', { name: 'Descargar Guía ELSO.pdf' })).toBeTruthy();
    await clic(within(biblioteca).getByRole('button', { name: 'Ver Guía ELSO.pdf' }));
    const visor = r.getByRole('dialog', { name: 'Guía ELSO.pdf' });
    expect(visor.querySelector('iframe.visor-pdf-marco')).toBeTruthy();
    expect(within(visor).getByRole('link', { name: /Descargar PDF/ })).toBeTruthy();
    await clic(within(visor).getByRole('button', { name: 'Cerrar el archivo' }));
    expect(r.queryByRole('dialog', { name: 'Guía ELSO.pdf' })).toBeNull();
  });
});

describe('AutoCompletarLeccion', () => {
  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });

  it('marca la lección al cumplir el tiempo con la pestaña visible', async () => {
    vi.useFakeTimers();
    const completar = vi.fn();
    const { container } = render(<AutoCompletarLeccion segundos={3} onCompletar={completar} />);
    expect(container.textContent).toContain('0:03');
    await act(async () => { vi.advanceTimersByTime(2000); });
    expect(completar).not.toHaveBeenCalled();
    expect(container.textContent).toContain('0:01');
    await act(async () => { vi.advanceTimersByTime(1000); });
    expect(completar).toHaveBeenCalledTimes(1);
    await act(async () => { vi.advanceTimersByTime(5000); });
    expect(completar).toHaveBeenCalledTimes(1);
  });

  it('no cuenta con la pestaña oculta', async () => {
    vi.useFakeTimers();
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    const completar = vi.fn();
    render(<AutoCompletarLeccion segundos={2} onCompletar={completar} />);
    await act(async () => { vi.advanceTimersByTime(5000); });
    expect(completar).not.toHaveBeenCalled();
  });
});
