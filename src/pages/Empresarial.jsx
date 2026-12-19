import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { CLAVE_CRUCE, cruzar, retirarTelon } from '../lib/cruceDivision';
import { PESTANAS, WHATSAPP_ACADEMIA, CORREO_FINANZAS } from '../data/empresarial';
import { LogoCapas } from './empresarial/comunes';
import Inicio from './empresarial/Inicio';

// Las demás pestañas se piden al abrirlas.
const Cursos = lazy(() => import('./empresarial/Cursos'));
const Produccion = lazy(() => import('./empresarial/Produccion'));
const Nosotros = lazy(() => import('./empresarial/Nosotros'));
const Contacto = lazy(() => import('./empresarial/Contacto'));
import './Empresarial.css';

/* ---------------------------------------------------------------------------
 * HCE Empresarial (/empresarial/*). Datos en src/data/empresarial.js; cada
 * pestaña vive en src/pages/empresarial/ (Inicio, Cursos, Produccion,
 * Nosotros, Contacto) y las piezas comunes en comunes.jsx.
 *
 * Es otra interfaz: no usa el encabezado, el pie ni el asistente de HCE.
 * Se entra desde el botón "HCE Empresarial" con un telón negro
 * (src/lib/cruceDivision.js) y aquí sigue la entrada: el logo se arma por
 * capas desde la profundidad, lo cruza un destello, se escribe "EMPRESARIAL" y
 * la pantalla se abre como telón de cine hacia la portada.
 *
 * Las animaciones al hacer scroll son CSS nativo (animation-timeline: scroll()
 * y view()), sin librerías y solo donde el navegador las tiene; si no, todo se
 * ve completo y quieto. Con "reducir movimiento" no hay entrada ni animaciones.
 * ------------------------------------------------------------------------ */

const FUENTES = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Unbounded:wght@300;500;700;800&display=swap';
const CLAVE_VISTO = 'hce-empresarial-visto';
const DURACION_ENTRADA = 3300;

const sinMovimiento = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const LETRAS = 'EMPRESARIAL'.split('');

function Entrada({ alTerminar, alSaltar }) {
  // El final lo marca la última animación; el temporizador es por si no llega.
  useEffect(() => {
    const t = setTimeout(alTerminar, DURACION_ENTRADA + 400);
    const saltar = (e) => { if (e.key === 'Escape') alSaltar(); };
    window.addEventListener('keydown', saltar);
    return () => { clearTimeout(t); window.removeEventListener('keydown', saltar); };
  }, [alTerminar, alSaltar]);

  return (
    <div className="ee-entrada" aria-hidden="true" onAnimationEnd={(e) => { if (e.animationName === 'ee-entrada-fin') alTerminar(); }}>
      <div className="ee-telon ee-telon--arriba" />
      <div className="ee-telon ee-telon--abajo" />
      <div className="ee-escena">
        <span className="ee-resplandor" />
        <div className="ee-marca">
          <LogoCapas className="ee-logo--entrada" />
          <span className="ee-destello" />
        </div>
        <p className="ee-palabra">{LETRAS.map((l, i) => <span key={i} style={{ '--i': i }}>{l}</span>)}</p>
      </div>
      <button type="button" className="ee-saltar" onClick={alSaltar} tabIndex={-1}>Saltar</button>
    </div>
  );
}

function Encabezado({ alVolver }) {
  // En celular las pestañas se deslizan: la activa se centra al cambiar.
  const nav = useRef(null);
  const { pathname } = useLocation();
  useEffect(() => {
    const n = nav.current; const a = n?.querySelector('.activa');
    if (n && a && n.scrollWidth > n.clientWidth) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2;
  }, [pathname]);
  return (
    <header className="ee-cabecera">
      <Link className="ee-cabecera-marca" to="/empresarial" aria-label="HCE Empresarial, inicio">
        <LogoCapas className="ee-logo--cabecera" />
        <span>Empresarial</span>
      </Link>
      {/* En compu va al centro; en celular baja a una segunda fila deslizable. */}
      <nav className="ee-pestanas" aria-label="HCE Empresarial" ref={nav}>
        {PESTANAS.map((p) => (
          <NavLink key={p.ruta} to={p.ruta} end={p.fin} className={({ isActive }) => (isActive ? 'activa' : undefined)}>{p.texto}</NavLink>
        ))}
      </nav>
      <div className="ee-cabecera-acciones">
        <a className="ee-volver" href="/" onClick={alVolver}>
          <ArrowLeft size={16} aria-hidden="true" /><span>HCE<span className="ee-solo-ancho"> cursos</span></span>
        </a>
        <Link className="ee-boton ee-boton--claro ee-boton--chico ee-cotizar-boton" to="/empresarial/contacto">Cotizar</Link>
      </div>
    </header>
  );
}

function Pie({ alVolver }) {
  return (
    <footer className="ee-pie">
      <div className="ee-caja ee-pie-rejilla">
        <div className="ee-pie-marca">
          <LogoCapas className="ee-logo--pie" />
          <span>Empresarial</span>
        </div>
        <ul className="ee-pie-enlaces">
          {PESTANAS.slice(1).map((p) => <li key={p.ruta}><Link to={p.ruta}>{p.texto}</Link></li>)}
          <li><a href={WHATSAPP_ACADEMIA} target="_blank" rel="noopener noreferrer">WhatsApp +52 56 5927 1906</a></li>
          <li><a href={`mailto:${CORREO_FINANZAS}`}>{CORREO_FINANZAS}</a></li>
          <li><a href="/aviso-de-privacidad">Aviso de privacidad</a></li>
          <li><a href="/" onClick={alVolver}>Ir a HCE cursos</a></li>
        </ul>
      </div>
      <div className="ee-caja ee-pie-legal">
        <p>&copy; {new Date().getFullYear()} Healthcare Training Experience, S.C. Todos los derechos reservados.</p>
        <p>Queda prohibida la reproducción total o parcial de los contenidos, imágenes y materiales de este sitio, por cualquier medio, sin la autorización previa y por escrito de sus titulares.</p>
      </div>
    </footer>
  );
}

const Empresarial = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // Entrada completa si se llegó con el botón o es la primera vez en la sesión.
  // `cine` se queda para siempre (las animaciones de la portada esperan al
  // telón); `entrada` solo controla la capa de la entrada.
  const [cine] = useState(() => {
    if (sinMovimiento()) return false;
    try { return sessionStorage.getItem(CLAVE_CRUCE) === '1' || !sessionStorage.getItem(CLAVE_VISTO); } catch { return true; }
  });
  const [entrada, setEntrada] = useState(cine);
  const [saltada, setSaltada] = useState(false);
  const terminar = useCallback(() => setEntrada(false), []);
  // Si se salta, la portada entra de inmediato.
  const saltar = useCallback(() => { setSaltada(true); setEntrada(false); }, []);

  useEffect(() => {
    try { sessionStorage.removeItem(CLAVE_CRUCE); sessionStorage.setItem(CLAVE_VISTO, '1'); } catch { /* sin sessionStorage */ }
    // La entrada ya pintó su fondo negro: se retira el telón del cruce.
    retirarTelon();
    if (!document.querySelector(`link[href="${FUENTES}"]`)) {
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = FUENTES;
      document.head.appendChild(l);
    }
  }, []);

  // Sin scroll mientras corre la entrada.
  useEffect(() => {
    if (!entrada) return undefined;
    const antes = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = antes; };
  }, [entrada]);

  const volver = (e) => cruzar(e, navigate, '/', 'claro');
  // La entrada de cine es solo para la primera pestaña que se ve.
  const [primera] = useState(pathname);
  const clases = ['ee', cine && pathname === primera && 'ee--cine', saltada && 'ee--saltada'].filter(Boolean).join(' ');

  return (
    <div className={clases}>
      <div className="ee-avance" aria-hidden="true" />
      {entrada && <Entrada alTerminar={terminar} alSaltar={saltar} />}
      <Encabezado alVolver={volver} />
      <main className="ee-vista" key={pathname}>
        <Suspense fallback={<div className="ee-cargando" />}>
          <Routes>
            <Route index element={<Inicio />} />
            <Route path="cursos" element={<Cursos />} />
            <Route path="produccion" element={<Produccion />} />
            <Route path="nosotros" element={<Nosotros />} />
            <Route path="contacto" element={<Contacto />} />
            <Route path="*" element={<Navigate to="/empresarial" replace />} />
          </Routes>
        </Suspense>
      </main>
      <Pie alVolver={volver} />
    </div>
  );
};

export default Empresarial;
