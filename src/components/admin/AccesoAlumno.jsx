// "Acceso al portal" en la ficha del alumno (Alumnos → Detalle / Matrícula):
// si un alumno no logra entrar, el administrador ve si confirmó su correo y
// cuándo entró por última vez, le pone una contraseña nueva o le corrige el
// correo. Al guardar, la cuenta queda confirmada (ya no pide el correo de
// confirmación). Lo hace netlify/functions/cuenta-admin.js (acceso-*).
import { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, KeyRound, Loader2, RefreshCw, Copy } from 'lucide-react';
import { llamarCuenta } from '../../lib/cursos';
import './AccesoAlumno.css';

const fecha = (iso) => (iso ? new Date(iso).toLocaleString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Nunca');

// Fácil de dictar por WhatsApp: sin letras que se confunden (0/O, 1/l).
function contrasenaSugerida() {
  const letras = 'abcdefghjkmnpqrstuvwxyz';
  const numeros = '23456789';
  const azar = (cadena, n) => Array.from({ length: n }, () => cadena[Math.floor(Math.random() * cadena.length)]).join('');
  return `Hce-${azar(letras, 4)}${azar(numeros, 4)}`;
}

export default function AccesoAlumno({ alumno, notificar }) {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [listo, setListo] = useState(null);

  useEffect(() => {
    let vigente = true;
    llamarCuenta('acceso-info', { userId: alumno.id })
      .then((r) => { if (vigente) { setInfo(r); setEmail(r.email || ''); } })
      .catch((err) => { if (vigente) setError(err.message); });
    return () => { vigente = false; };
  }, [alumno.id]);

  const guardar = async (e) => {
    e.preventDefault();
    const correoNuevo = email.trim().toLowerCase();
    const cambiaCorreo = info && correoNuevo && correoNuevo !== String(info.email || '').toLowerCase();
    if (!password && !cambiaCorreo) { notificar('Escribe la contraseña nueva o corrige el correo.', 'error'); return; }
    setGuardando(true);
    try {
      const r = await llamarCuenta('acceso-cambiar', { userId: alumno.id, password: password || undefined, email: cambiaCorreo ? correoNuevo : undefined });
      setListo({ email: r.email, password });
      setInfo((i) => ({ ...i, email: r.email, confirmado: true }));
      setPassword('');
      notificar('Listo: el alumno ya puede entrar con sus datos nuevos.', 'success');
    } catch (err) {
      notificar(err.message, 'error');
    } finally {
      setGuardando(false);
    }
  };

  const mensaje = listo
    ? `Hola, ya quedó tu acceso al Portal HCE.\nEntra en https://healthcareexp.com/login\nCorreo: ${listo.email}${listo.password ? `\nContraseña: ${listo.password}\nTe recomendamos cambiarla desde tu perfil.` : ''}`
    : '';
  const copiar = async () => {
    try { await navigator.clipboard.writeText(mensaje); notificar('Mensaje copiado: pégalo en WhatsApp.', 'success'); }
    catch { notificar('No se pudo copiar; selecciónalo y cópialo a mano.', 'error'); }
  };

  return (
    <section className="acceso-alumno" aria-labelledby="acceso-alumno-titulo">
      <h4 id="acceso-alumno-titulo"><KeyRound size={16} aria-hidden="true" /> Acceso al portal</h4>
      {error ? <p className="acceso-error" role="alert">{error}</p> : !info ? (
        <p className="acceso-cargando"><Loader2 size={15} className="lms-girando" /> Revisando su cuenta…</p>
      ) : (
        <>
          <ul className="acceso-estado">
            <li className={info.confirmado ? 'ok' : 'alerta'}>
              {info.confirmado ? <CheckCircle2 size={15} aria-hidden="true" /> : <AlertTriangle size={15} aria-hidden="true" />}
              {info.confirmado ? 'Correo confirmado' : 'No ha confirmado su correo (por eso no puede entrar). Al guardar abajo queda confirmado.'}
            </li>
            <li>Último acceso: <strong>{fecha(info.ultimoAcceso)}</strong></li>
          </ul>

          <form className="acceso-form" onSubmit={guardar}>
            <label htmlFor={`acceso-pass-${alumno.id}`}>Contraseña nueva</label>
            <div className="acceso-fila">
              <input id={`acceso-pass-${alumno.id}`} type="text" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" />
              <button type="button" className="btn-crm-action outlined" onClick={() => setPassword(contrasenaSugerida())}>
                <RefreshCw size={14} aria-hidden="true" /> Sugerir
              </button>
            </div>
            <label htmlFor={`acceso-correo-${alumno.id}`}>Correo para entrar</label>
            <input id={`acceso-correo-${alumno.id}`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <small>Corrígelo solo si el alumno lo escribió mal al registrarse.</small>
            <button type="submit" className="btn-crm-action solid" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar acceso'}
            </button>
          </form>

          {listo && (
            <div className="acceso-listo" role="status">
              <p>Mándale esto al alumno:</p>
              <pre>{mensaje}</pre>
              <button type="button" className="btn-crm-action outlined" onClick={copiar}><Copy size={14} aria-hidden="true" /> Copiar mensaje</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
