import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check } from 'lucide-react';
import { SERVICIOS, LOGOS, CIFRAS_HCE, WHATSAPP_ACADEMIA, CORREO_FINANZAS } from '../../data/empresarial';

// Piezas que comparten las pestañas de HCE Empresarial.

const CAPAS = ['cian', 'azul-tallo', 'tealoscuro', 'azul-cuerpo', 'verde', 'rojo', 'naranja'];

export const LogoCapas = ({ className = '', etiqueta = 'hce' }) => (
  <span className={`ee-logo ${className}`} role="img" aria-label={etiqueta}>
    {CAPAS.map((c) => (
      <img key={c} className={`ee-capa ee-capa--${c}`} src={`/assets/componentes/marca/${c}.webp`} alt="" aria-hidden="true" width="500" height="286" decoding="async" />
    ))}
  </span>
);

export const Lista = ({ items, className = '' }) => (
  <ul className={`ee-lista ${className}`}>
    {items.map((x) => <li key={x}><Check size={15} aria-hidden="true" />{x}</li>)}
  </ul>
);

// Cabeza de cada pestaña: texto a la izquierda y un mosaico de tres fotos.
export function CabezaPagina({ marca, titulo, texto, fotos, acciones, color = 'cian' }) {
  return (
    <section className={`ee-cabeza ee-cabeza--${color}`}>
      <div className="ee-caja ee-cabeza-rejilla">
        <div className="ee-cabeza-texto">
          {marca && <p className="ee-marca-chip">{marca}</p>}
          <h1>{titulo}</h1>
          <p className="ee-cabeza-bajada">{texto}</p>
          {acciones && <div className="ee-acciones ee-acciones--izq">{acciones}</div>}
        </div>
        {fotos && (
          <div className="ee-mosaico" aria-hidden="true">
            {fotos.map((f, i) => <img key={f} className={`ee-mosaico-${i + 1}`} src={f} alt="" decoding="async" fetchPriority={i === 0 ? 'high' : 'auto'} />)}
          </div>
        )}
      </div>
    </section>
  );
}

export const Encabezado2 = ({ titulo, texto, id, children }) => (
  <div className="ee-caja ee-encabezado">
    <div>
      <h2 id={id} className="ee-titulo-seccion">{titulo}</h2>
      {texto && <p className="ee-intro">{texto}</p>}
    </div>
    {children}
  </div>
);

export function Logos({ titulo = 'Han confiado en nosotros' }) {
  return (
    <section className="ee-logos" aria-label="Instituciones que han confiado en nosotros">
      <p>{titulo}</p>
      <div className="ee-logos-cinta">
        <ul>
          {[...LOGOS, ...LOGOS].map(([src, alt], i) => (
            <li key={`${src}-${i}`} aria-hidden={i >= LOGOS.length ? 'true' : undefined}>
              <img src={src} alt={i >= LOGOS.length ? '' : alt} loading="lazy" decoding="async" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// Cifras del brochure. El número real va en el texto (lo leen buscadores y
// lectores de pantalla); el que cuenta al hacer scroll es solo visual.
export function CifrasBanda({ titulo = 'Nuestra experiencia respalda tus resultados' }) {
  return (
    <section className="ee-cifras-banda" aria-labelledby="ee-cifras-t">
      <div className="ee-caja">
        <h2 id="ee-cifras-t" className="ee-titulo-seccion">{titulo}</h2>
        <dl className="ee-cifras">
          {CIFRAS_HCE.map((c) => (
            <div key={c.texto} style={{ '--meta': c.n }}>
              <dt>
                <span className="ee-cifra-mas" aria-hidden="true">+</span>
                <span className="ee-cifra-texto">{c.n}</span>
                <span className="ee-cifra-cuenta" aria-hidden="true" />
                {c.sufijo}
              </dt>
              <dd>{c.texto}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function Cta({ titulo = 'Hagamos juntos tu próxima experiencia', texto = 'Cuéntanos qué necesita tu institución y te preparamos una propuesta con tiempos y costos.' }) {
  return (
    <section className="ee-cta">
      <div className="ee-caja ee-cta-caja">
        <span className="ee-cta-luz" aria-hidden="true" />
        <LogoCapas className="ee-logo--cta" />
        <h2>{titulo}</h2>
        <p>{texto}</p>
        <div className="ee-acciones">
          <Link className="ee-boton ee-boton--claro" to="/empresarial/contacto">Solicitar cotización</Link>
          <a className="ee-boton ee-boton--oscuro" href={WHATSAPP_ACADEMIA} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp <ArrowUpRight size={16} aria-hidden="true" /></a>
        </div>
      </div>
    </section>
  );
}

const ESTADO_INICIAL = { enviando: false, error: '', listo: false };

export function Formulario({ inicial = '' }) {
  const [servicio, setServicio] = useState(inicial);
  const [reunion, setReunion] = useState('');
  const [estado, setEstado] = useState(ESTADO_INICIAL);
  const listo = useRef(null);
  const aviso = useRef(null);

  useEffect(() => { if (estado.listo) listo.current?.focus(); }, [estado.listo]);
  useEffect(() => { if (estado.error) aviso.current?.focus(); }, [estado.error]);

  const enviar = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const datos = {
      servicio,
      nombre: f.get('nombre'), institucion: f.get('institucion'), correo: f.get('correo'), telefono: f.get('telefono'),
      reunion, ciudad: f.get('ciudad') || '', mensaje: f.get('mensaje') || '', sitio: f.get('sitio') || '',
      acepta: f.get('acepta') === 'on',
    };
    if (!servicio) { setEstado({ ...ESTADO_INICIAL, error: 'Elige qué servicio te interesa.' }); return; }
    setEstado({ ...ESTADO_INICIAL, enviando: true });
    try {
      const r = await fetch('/.netlify/functions/cotizacion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) });
      const cuerpo = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(cuerpo.error || 'No pudimos enviar tu solicitud.');
      setEstado({ ...ESTADO_INICIAL, listo: true });
    } catch (err) {
      setEstado({ ...ESTADO_INICIAL, error: `${err.message} También puedes escribirnos por WhatsApp.` });
    }
  };

  if (estado.listo) {
    return (
      <div className="ee-listo" ref={listo} tabIndex={-1}>
        <LogoCapas className="ee-logo--listo" />
        <h3>Recibimos tu solicitud</h3>
        <p>Te escribiremos en breve para agendar la cita. Si es urgente, mándanos un WhatsApp.</p>
      </div>
    );
  }

  return (
    <form className="ee-form" onSubmit={enviar} noValidate>
      <fieldset className="ee-elegir">
        <legend>¿Qué te interesa?</legend>
        {SERVICIOS.map((s) => (
          <label key={s.id} className={`ee-opcion ee-opcion--${s.id}`}>
            <input type="radio" name="servicio" value={s.id} checked={servicio === s.id} onChange={() => setServicio(s.id)} />
            <span><b>{s.titulo}</b>{s.marca}</span>
          </label>
        ))}
      </fieldset>
      <div className="ee-campos">
        <label>Nombre<input name="nombre" autoComplete="name" maxLength={120} required /></label>
        <label>Institución o empresa<input name="institucion" autoComplete="organization" maxLength={160} required /></label>
        <label>Correo<input name="correo" type="email" autoComplete="email" maxLength={160} required /></label>
        <label>WhatsApp<input name="telefono" type="tel" autoComplete="tel" maxLength={40} required /></label>
      </div>
      <fieldset className="ee-cita">
        <legend>La cita la prefiero</legend>
        <div className="ee-chips">
          {[['virtual', 'Virtual'], ['presencial', 'Presencial']].map(([v, t]) => (
            <label key={v} className="ee-chip">
              <input type="radio" name="reunion" value={v} checked={reunion === v} onChange={() => setReunion(v)} />
              <span>{t}</span>
            </label>
          ))}
        </div>
        {reunion === 'presencial' && (
          <label className="ee-ciudad">¿En qué ciudad?<input name="ciudad" autoComplete="address-level2" maxLength={120} /></label>
        )}
      </fieldset>
      <label>Cuéntanos un poco más (opcional)<textarea name="mensaje" rows={4} maxLength={1500} placeholder="Tema, fechas, número de asistentes…" /></label>
      <label className="ee-trampa" aria-hidden="true">Sitio<input name="sitio" tabIndex={-1} autoComplete="off" /></label>
      <label className="ee-acepta"><input type="checkbox" name="acepta" /><span>Acepto el <a href="/aviso-de-privacidad" target="_blank" rel="noopener noreferrer">aviso de privacidad</a>.</span></label>
      {estado.error && <p className="ee-error" role="alert" tabIndex={-1} ref={aviso}>{estado.error}</p>}
      <button className="ee-boton ee-boton--claro ee-enviar" type="submit" disabled={estado.enviando}>
        {estado.enviando ? 'Enviando…' : 'Solicitar cotización'}
      </button>
    </form>
  );
}

export const ContactoDirecto = () => (
  <ul className="ee-contacto">
    <li><a href={WHATSAPP_ACADEMIA} target="_blank" rel="noopener noreferrer">WhatsApp +52 56 5927 1906 <ArrowUpRight size={16} aria-hidden="true" /></a></li>
    <li><a href={`mailto:${CORREO_FINANZAS}`}>{CORREO_FINANZAS}</a></li>
  </ul>
);
