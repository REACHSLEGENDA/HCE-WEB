// /comunidad: cada testimonio muestra el nombre real de quien lo escribió
// (vía testimonios_publicos), no "Usuario HCE · Estudiante".
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  AUTOR_SIN_NOMBRE, autorDeTestimonio, cargarTestimonios, detalleProfesional, esTestimonioPropio, nombrePublico,
} from '../src/lib/testimonios';

const estado = vi.hoisted(() => ({ rpc: null, tabla: null, sesion: { user: null, profile: null } }));

const consultaTabla = () => {
  const q = {};
  ['select', 'in', 'insert', 'delete', 'eq'].forEach((m) => { q[m] = vi.fn(() => q); });
  q.order = vi.fn(() => Promise.resolve(estado.tabla));
  return q;
};
const supabaseFalso = vi.hoisted(() => ({ rpc: null, from: null }));
supabaseFalso.rpc = vi.fn(() => Promise.resolve(estado.rpc));
supabaseFalso.from = vi.fn(() => consultaTabla());

vi.mock('../src/lib/supabase', () => ({ supabase: supabaseFalso }));
vi.mock('../src/components/Navbar', () => ({ default: () => null }));
vi.mock('../src/components/Footer', () => ({ default: () => null }));
vi.mock('../src/hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../src/context/AuthContext', () => ({ useAuth: () => estado.sesion }));
vi.mock('../src/context/NotificationContext', () => ({
  useNotification: () => ({ showToast: vi.fn(), showConfirm: vi.fn(() => Promise.resolve(false)) }),
}));

const { default: Comunidad } = await import('../src/pages/Comunidad');

const fila = (extra) => ({
  id: '1', experience: 'Paris Diploma ECMO', content: 'Excelente diplomado.', rating: 5,
  image_url: null, created_at: '2026-11-20T10:00:00Z', autor_nombre: null, autor_pais: null,
  autor_profesion: null, autor_especialidad: null, es_mio: false, ...extra,
});

const pintar = () => render(<MemoryRouter><Comunidad /></MemoryRouter>);

beforeEach(() => {
  estado.sesion = { user: null, profile: null };
  estado.tabla = { data: [], error: null };
  supabaseFalso.rpc.mockClear();
  supabaseFalso.from.mockClear();
  localStorage.clear();
});

describe('autor de un testimonio', () => {
  it('usa el nombre completo tal como lo escribió la persona', () => {
    expect(nombrePublico('  Ana   María  López Pérez ')).toBe('Ana María López Pérez');
    expect(nombrePublico('Madelyn')).toBe('Madelyn');
    expect(nombrePublico('MARIA JAVIERA GARCÍA DE LA CRUZ')).toBe('Maria Javiera García de la Cruz');
    expect(nombrePublico('lucas zelada')).toBe('Lucas Zelada');
    expect(nombrePublico('')).toBe('');
  });

  it('arma profesión y especialidad sin repetir ni inventar', () => {
    expect(detalleProfesional('Médico Especialista', 'Cardiología')).toBe('Médico Especialista · Cardiología');
    expect(detalleProfesional('Enfermero/a', '')).toBe('Enfermero/a');
    expect(detalleProfesional('Otro', 'Perfusión')).toBe('Perfusión');
    expect(detalleProfesional('', '')).toBe('');
  });

  it('sin nombre se atribuye a "Alumno de HCE" y no inventa "Estudiante"', () => {
    const autor = autorDeTestimonio(fila());
    expect(autor.nombre).toBe(AUTOR_SIN_NOMBRE);
    expect(autor.detalle).toBe('');
  });

  it('entiende la fila vieja con profiles embebido', () => {
    const autor = autorDeTestimonio({ profiles: { nombre_completo: 'Ester Abrego', pais: 'Panamá', grado: 'Enfermero/a' } });
    expect(autor).toMatchObject({ nombre: 'Ester Abrego', pais: 'Panamá', detalle: 'Enfermero/a' });
    expect(esTestimonioPropio({ user_id: 'u1' }, 'u1')).toBe(true);
    expect(esTestimonioPropio({ es_mio: false, user_id: 'u1' }, 'u1')).toBe(false);
  });

  it('si testimonios_publicos no existe aún, lee la tabla como antes', async () => {
    estado.rpc = { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } };
    estado.tabla = { data: [{ id: 9, content: 'Hola' }], error: null };
    const datos = await cargarTestimonios(supabaseFalso, ['ECMO SIM']);
    expect(datos).toEqual([{ id: 9, content: 'Hola' }]);
    expect(supabaseFalso.from).toHaveBeenCalledWith('testimonials');
  });
});

describe('Comentarios de la Comunidad', () => {
  it('muestra nombre real, país y profesión de cada autor', async () => {
    estado.rpc = {
      data: [
        fila({ id: '1', autor_nombre: 'María Javiera García Inostrosa', autor_pais: 'Chile', autor_profesion: 'Enfermero/a', autor_especialidad: 'Cuidados intensivos' }),
        fila({ id: '2', autor_nombre: 'Lucas Zelada', autor_pais: 'Argentina', autor_institucion: 'Hospital de Clínicas', autor_profesion: 'Médico Especialista', autor_foto: 'https://foto.test/lucas.webp' }),
        fila({ id: '3' }),
      ],
      error: null,
    };
    pintar();

    expect(await screen.findByText('María Javiera García Inostrosa')).toBeTruthy();
    expect(screen.getByText('Enfermero/a · Cuidados intensivos')).toBeTruthy();
    expect(screen.getByText('Lucas Zelada')).toBeTruthy();
    expect(screen.getByText('Hospital de Clínicas')).toBeTruthy();
    expect(screen.getByAltText('Foto de Lucas Zelada').getAttribute('src')).toBe('https://foto.test/lucas.webp');
    expect(screen.getByText('Chile')).toBeTruthy();
    expect(screen.getByText(AUTOR_SIN_NOMBRE)).toBeTruthy();
    expect(screen.queryByText('Usuario HCE')).toBeNull();
    expect(screen.queryByText('Estudiante')).toBeNull();
    expect(supabaseFalso.rpc).toHaveBeenCalledWith('testimonios_publicos', { p_experiencias: ['Paris Diploma ECMO'] });
    // Lo público no pasa por la tabla (ahí está el user_id).
    expect(supabaseFalso.from).not.toHaveBeenCalled();
  });

  it('solo quien escribió el testimonio ve el botón para borrarlo', async () => {
    estado.sesion = { user: { id: 'u1', user_metadata: {} }, profile: { nombre_completo: 'Ana López', rol: 'estudiante' } };
    estado.rpc = {
      data: [
        fila({ id: '1', autor_nombre: 'Ana López', es_mio: true, created_at: new Date().toISOString() }),
        fila({ id: '2', autor_nombre: 'Lucas Zelada' }),
      ],
      error: null,
    };
    pintar();
    await screen.findByText('Lucas Zelada');
    expect(screen.getAllByTitle('Eliminar comentario')).toHaveLength(1);
    expect(screen.getByText(/Publicarás como/).textContent).toContain('Ana López');
  });
});
