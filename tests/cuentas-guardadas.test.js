// "Cambiar de cuenta": al cambiar se guarda primero la sesión actual (con sus
// tokens más nuevos) y luego se activa la otra; si la guardada ya no sirve,
// se quita de la lista y no se cambia nada.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const auth = vi.hoisted(() => ({ getSession: vi.fn(), setSession: vi.fn() }));
vi.mock('../src/lib/supabase', () => ({ supabase: { auth } }));

import { leerCuentas, guardarSesion, quitarCuenta, cambiarACuenta } from '../src/lib/cuentasGuardadas';

const sesion = (id, token) => ({
  user: { id, email: `${id}@ejemplo.com`, user_metadata: { full_name: `Nombre ${id}` } },
  access_token: `acc-${token}`, refresh_token: `ref-${token}`,
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  auth.getSession.mockReset();
  auth.setSession.mockReset();
});

describe('Cuentas guardadas', () => {
  it('guarda, actualiza y quita cuentas', () => {
    guardarSesion(sesion('admin', 1), { rol: 'admin' });
    guardarSesion(sesion('alumno', 1));
    guardarSesion(sesion('admin', 2));
    const lista = leerCuentas();
    expect(lista.map((c) => c.userId)).toEqual(['admin', 'alumno']);
    expect(lista[0]).toMatchObject({ refresh_token: 'ref-2', rol: 'admin', nombre: 'Nombre admin' });
    quitarCuenta('alumno');
    expect(leerCuentas().map((c) => c.userId)).toEqual(['admin']);
  });

  it('al cambiar guarda la sesión actual y activa la otra', async () => {
    guardarSesion(sesion('alumno', 1));
    sessionStorage.setItem('hce_vista_alumno', '1');
    auth.getSession.mockResolvedValue({ data: { session: sesion('admin', 7) } });
    auth.setSession.mockResolvedValue({ data: {}, error: null });

    await cambiarACuenta('alumno', { rolActual: 'admin' });

    expect(auth.setSession).toHaveBeenCalledWith({ access_token: 'acc-1', refresh_token: 'ref-1' });
    expect(leerCuentas().find((c) => c.userId === 'admin')).toMatchObject({ refresh_token: 'ref-7', rol: 'admin' });
    expect(sessionStorage.getItem('hce_vista_alumno')).toBeNull();
  });

  it('si la sesión guardada ya no sirve, la quita y avisa', async () => {
    guardarSesion(sesion('alumno', 1));
    auth.getSession.mockResolvedValue({ data: { session: sesion('admin', 7) } });
    auth.setSession.mockResolvedValue({ data: {}, error: { message: 'Invalid Refresh Token' } });

    await expect(cambiarACuenta('alumno')).rejects.toThrow(/Agrégala otra vez/);
    expect(leerCuentas().map((c) => c.userId)).toEqual(['admin']);
  });
});
