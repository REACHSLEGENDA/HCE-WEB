// Panel del correo de bienvenida (Editar curso -> Alumnos): se abre, se edita
// con vista previa, se guarda con "Mandarlo automáticamente" y se manda a
// mano a los inscritos elegidos. Netlify y Supabase simulados: no sale nada.
import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { simulado, sesionComo, ADMIN } from './simulador';
import InscritosCurso from '../src/components/admin/InscritosCurso';

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function preparar({ conTabla = true } = {}) {
  sesionComo(ADMIN);
  const t = simulado.tablas;
  t.profiles = [
    { id: A, nombre_completo: 'Ana Bienvenida', email: 'ana@x.test' },
    { id: B, nombre_completo: 'Beto Nuevo', email: 'beto@x.test' },
  ];
  t.inscripciones = [A, B].map((u, i) => ({ id: i + 1, user_id: u, course_id: 7, origen: 'admin', created_at: `2026-11-0${i + 1}` }));
  t.curso_lecciones = [];
  t.leccion_progreso = [];
  t.certificates = [];
  if (conTabla) {
    t.correos_bienvenida = [{ course_id: 7, activo: false }];
    t.correos_bienvenida_enviados = [{ id: 1, course_id: 7, email: 'ana@x.test', enviado_en: '2026-11-30T10:00:00Z' }];
  }
  const llamadas = [];
  simulado.netlify['correo-bienvenida'] = ({ cuerpo }) => {
    llamadas.push(cuerpo);
    if (cuerpo.accion === 'cargar') {
      return {
        faltaTabla: !conTabla, curso: 'ECMO básico de prueba', campos: {}, activo: false, programa: '',
        porDefecto: { asunto: 'Tu acceso al Campus Virtual HCE: ECMO básico de prueba', mensaje: 'Te damos la más cordial bienvenida', pasos: '1. Entra', boton_texto: 'Ir al Campus Virtual' },
      };
    }
    if (cuerpo.accion === 'vista-previa') return { html: '<p>Vista previa del correo</p>', asunto: 'Tu acceso al Campus Virtual HCE: ECMO básico de prueba', porDefecto: {} };
    if (cuerpo.accion === 'guardar') return { ok: true, actualizadoEn: '2026-12-01T10:00:00Z' };
    if (cuerpo.accion === 'enviar') return { ok: true, enviados: (cuerpo.userIds || []).length, yaRecibido: 0 };
    return { ok: true };
  };
  return llamadas;
}

const montar = (avisos = []) => render(
  <InscritosCurso courseId={7} perfiles={simulado.tablas.profiles} notificar={(m, t) => avisos.push([m, t])} confirmar={async () => true} />,
);

describe('Correo de bienvenida en Alumnos inscritos', () => {
  it('se edita con vista previa y se guarda para que salga solo', async () => {
    const llamadas = preparar();
    const avisos = [];
    montar(avisos);
    fireEvent.click(await screen.findByRole('button', { name: /Correo de bienvenida/ }));
    const interruptor = await screen.findByLabelText('Mandarlo automáticamente al inscribir a alguien');
    await waitFor(() => expect(screen.getByTitle('Vista previa del correo de bienvenida')).toBeTruthy(), { timeout: 2000 });

    fireEvent.change(screen.getByLabelText('Sede (opcional)'), { target: { value: 'Hospital Obrero, Bolivia' } });
    fireEvent.click(interruptor);
    fireEvent.click(screen.getByRole('button', { name: /Guardar/ }));

    await waitFor(() => expect(llamadas.some((c) => c.accion === 'guardar')).toBe(true));
    const guardar = llamadas.find((c) => c.accion === 'guardar');
    expect(guardar).toMatchObject({ courseId: 7, activo: true, programa: null });
    expect(guardar.campos.sede).toBe('Hospital Obrero, Bolivia');
    await waitFor(() => expect(avisos.some(([m]) => /Saldrá solo/.test(m))).toBe(true));
  });

  it('marca a quien ya lo recibió y lo manda a los elegidos sin repetir', async () => {
    const llamadas = preparar();
    montar();
    const ana = (await screen.findByText('Ana Bienvenida')).closest('tr');
    expect(await within(ana).findByText('Bienvenida enviada')).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Elegir a todos los de la lista'));
    fireEvent.click(await screen.findByRole('button', { name: 'Mandar correo de bienvenida' }));

    await waitFor(() => expect(llamadas.some((c) => c.accion === 'enviar')).toBe(true));
    // Ana ya lo tenía: solo va a Beto.
    expect(llamadas.find((c) => c.accion === 'enviar')).toMatchObject({ courseId: 7, userIds: [B], forzar: false });
  });

  it('sin la tabla, la lista queda como antes y el panel avisa qué SQL falta', async () => {
    preparar({ conTabla: false });
    montar();
    await screen.findByText('Ana Bienvenida');
    expect(screen.queryByLabelText('Elegir a todos los de la lista')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Correo de bienvenida/ }));
    expect(await screen.findByText(/supabase\/correo-bienvenida\.sql/)).toBeTruthy();
  });
});
