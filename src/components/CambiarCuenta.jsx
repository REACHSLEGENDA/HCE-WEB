// Ventana "Cambiar de cuenta" (1 dic, Dra. Trejo). Lista las cuentas guardadas
// en este dispositivo, cambia a otra con un toque y permite agregar una con
// su correo y contraseña. La lógica está en src/lib/cuentasGuardadas.js.
// Se pinta en la raíz del panel (no dentro del menú lateral), para que en el
// celular no quede dentro del cajón.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Loader2, LogIn, Trash2, UserPlus, X } from 'lucide-react';
import { leerCuentas, quitarCuenta, agregarCuenta, cambiarACuenta } from '../lib/cuentasGuardadas';
import './CambiarCuenta.css';

const etiquetaRol = (rol) => (rol === 'admin' ? 'Administrador' : rol ? 'Alumno' : '');

export default function CambiarCuenta({ abierto, onCerrar, userId, email, rol }) {
  const [cuentas, setCuentas] = useState(leerCuentas);
  const [agregando, setAgregando] = useState(false);
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');
  const cerrarRef = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;
    cerrarRef.current?.focus();
    const alTeclear = (e) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [abierto, onCerrar]);

  if (!abierto) return null;

  const otras = cuentas.filter((c) => c.userId !== userId);

  // Después de cambiar se recarga desde /login, que manda a /admin o a
  // /dashboard según el rol de la cuenta nueva.
  const irA = async (id) => {
    setOcupado(id);
    setError('');
    try {
      await cambiarACuenta(id, { rolActual: rol });
      window.location.assign('/login');
    } catch (err) {
      setCuentas(leerCuentas());
      setError(err.message);
      setOcupado('');
    }
  };

  const agregar = async (e) => {
    e.preventDefault();
    if (!correo.trim() || !password) { setError('Escribe el correo y la contraseña de la otra cuenta.'); return; }
    setOcupado('agregar');
    setError('');
    try {
      const cuenta = await agregarCuenta(correo, password, { userIdActual: userId });
      setPassword('');
      await irA(cuenta.userId);
    } catch (err) {
      setError(/invalid login/i.test(err.message || '') ? 'Correo o contraseña incorrectos.' : err.message);
      setOcupado('');
    }
  };

  const quitar = (id) => {
    quitarCuenta(id);
    setCuentas(leerCuentas());
  };

  return (
    <div className="cc-fondo" onClick={onCerrar}>
      <div className="cc-ventana" role="dialog" aria-modal="true" aria-labelledby="cc-titulo" onClick={(e) => e.stopPropagation()}>
        <div className="cc-cabeza">
          <h2 id="cc-titulo"><ArrowLeftRight size={18} aria-hidden="true" /> Cambiar de cuenta</h2>
          <button ref={cerrarRef} type="button" className="cc-cerrar" onClick={onCerrar} aria-label="Cerrar"><X size={18} /></button>
        </div>

        <p className="cc-actual">Estás en <strong>{email}</strong>{rol ? ` (${etiquetaRol(rol)})` : ''}.</p>

        {otras.length > 0 && (
          <ul className="cc-lista">
            {otras.map((c) => (
              <li key={c.userId}>
                <button type="button" className="cc-cuenta" onClick={() => void irA(c.userId)} disabled={!!ocupado}>
                  {ocupado === c.userId ? <Loader2 size={18} className="cc-girando" aria-hidden="true" /> : <LogIn size={18} aria-hidden="true" />}
                  <span>
                    <strong>{c.nombre || c.email}</strong>
                    <small>{c.email}{c.rol ? ` · ${etiquetaRol(c.rol)}` : ''}</small>
                  </span>
                </button>
                <button type="button" className="cc-quitar" onClick={() => quitar(c.userId)} disabled={!!ocupado} aria-label={`Quitar ${c.email} de este dispositivo`} title="Quitar de este dispositivo">
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}

        {agregando || otras.length === 0 ? (
          <form className="cc-agregar" onSubmit={agregar}>
            <p className="cc-subtitulo"><UserPlus size={16} aria-hidden="true" /> Agregar otra cuenta</p>
            <label htmlFor="cc-correo">Correo</label>
            <input id="cc-correo" type="email" autoComplete="username" value={correo} onChange={(e) => setCorreo(e.target.value)} disabled={!!ocupado} />
            <label htmlFor="cc-password">Contraseña</label>
            <input id="cc-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={!!ocupado} />
            <button type="submit" className="cc-boton" disabled={!!ocupado}>
              {ocupado === 'agregar' ? 'Entrando…' : 'Agregar y entrar'}
            </button>
          </form>
        ) : (
          <button type="button" className="cc-boton secundario" onClick={() => setAgregando(true)}>
            <UserPlus size={16} aria-hidden="true" /> Agregar otra cuenta
          </button>
        )}

        {error && <p className="cc-error" role="alert">{error}</p>}

        <small className="cc-nota">Las cuentas quedan guardadas solo en este dispositivo, para cambiar sin escribir la contraseña. No lo uses en una computadora compartida.</small>
      </div>
    </div>
  );
}
