// "Cambiar de cuenta" (1 dic, Dra. Trejo): quien tiene dos cuentas (p. ej. su
// cuenta de administrador y una de alumno para ver el portal 100% como alumno)
// cambia entre ellas sin volver a escribir la contraseña.
//
// Se guardan en este navegador las sesiones de Supabase de las cuentas que la
// persona agregó a propósito (como Supabase ya guarda la sesión actual). Al
// cambiar, primero se guarda la sesión vigente con sus tokens más nuevos y
// luego se activa la otra con setSession; así nunca se reusa un refresh token
// viejo (Supabase cerraría esa sesión si se reusara).
import { createClient } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { fijarVistaAlumno } from './vista';

const CLAVE = 'hce-cuentas-guardadas';
const MAXIMO = 5;

export function leerCuentas() {
  try {
    const lista = JSON.parse(localStorage.getItem(CLAVE) || '[]');
    return Array.isArray(lista) ? lista.filter((c) => c?.userId && c?.refresh_token) : [];
  } catch {
    return [];
  }
}

function escribir(lista) {
  try { localStorage.setItem(CLAVE, JSON.stringify(lista.slice(0, MAXIMO))); } catch { /* sin almacenamiento */ }
}

const nombreDe = (usuario) => {
  const m = usuario?.user_metadata || {};
  return String(m.full_name || [m.nombres, m.apellidos].filter(Boolean).join(' ') || '').trim();
};

/** Guarda (o actualiza) la sesión de una cuenta en la lista. */
export function guardarSesion(session, extra = {}) {
  if (!session?.user?.id || !session.refresh_token) return;
  const previa = leerCuentas().find((c) => c.userId === session.user.id);
  const cuenta = {
    userId: session.user.id,
    email: session.user.email || previa?.email || '',
    nombre: extra.nombre || previa?.nombre || nombreDe(session.user),
    rol: extra.rol || previa?.rol || null,
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  };
  escribir([cuenta, ...leerCuentas().filter((c) => c.userId !== cuenta.userId)]);
}

export function quitarCuenta(userId) {
  escribir(leerCuentas().filter((c) => c.userId !== userId));
}

/**
 * Inicia sesión con otra cuenta SIN tocar la sesión actual (cliente aparte que
 * no guarda nada) y la agrega a la lista. Devuelve la cuenta agregada.
 */
export async function agregarCuenta(email, password, { userIdActual } = {}) {
  const aparte = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
    auth: { storageKey: 'hce-agregar-cuenta', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await aparte.auth.signInWithPassword({ email: String(email || '').trim(), password });
  if (error) throw error;
  if (!data?.session) throw new Error('No se pudo iniciar sesión con esa cuenta.');
  if (data.session.user.id === userIdActual) throw new Error('Ya estás dentro de esa cuenta.');
  let rol = null;
  try {
    const { data: perfil } = await aparte.from('profiles').select('rol').eq('id', data.session.user.id).maybeSingle();
    rol = perfil?.rol || null;
  } catch { /* el rol solo es para mostrarlo */ }
  guardarSesion(data.session, { rol });
  return leerCuentas().find((c) => c.userId === data.session.user.id);
}

/**
 * Cambia a una cuenta guardada. Guarda antes la sesión actual para poder
 * regresar. Si la sesión guardada ya no sirve, la quita y avisa.
 */
export async function cambiarACuenta(userId, { rolActual } = {}) {
  const destino = leerCuentas().find((c) => c.userId === userId);
  if (!destino) throw new Error('Esa cuenta ya no está guardada en este dispositivo.');
  const { data: { session: actual } } = await supabase.auth.getSession();
  if (actual?.user?.id === userId) return;
  if (actual) guardarSesion(actual, { rol: rolActual || undefined });
  const { error } = await supabase.auth.setSession({ access_token: destino.access_token, refresh_token: destino.refresh_token });
  if (error) {
    quitarCuenta(userId);
    throw new Error('La sesión guardada de esa cuenta ya no es válida. Agrégala otra vez con su contraseña.');
  }
  // La "vista de alumno" del administrador no se lleva a la otra cuenta.
  fijarVistaAlumno(false);
}
