import React from 'react';
import { Link } from 'react-router-dom';
import { useSEO } from '../../hooks/useSEO';
import { useCerca } from '../../hooks/useCerca';
import { SERVICIOS, GALERIA, PORTADA, PARA_QUIEN, ESPECIALIDADES, PROCESO } from '../../data/empresarial';
import { Logos, CifrasBanda, Cta, Encabezado2, Lista } from './comunes';

const ABANICO = [
  { foto: '/brochure-curso/img/portal-ipad.webp', chip: 'Portal con app' },
  { foto: '/brochure/img/sede-inc-4.webp', chip: 'Simulación clínica' },
  { foto: PORTADA.congreso.foto, chip: 'En vivo', vivo: true },
  { foto: PORTADA.podcast.foto, chip: 'Podcast' },
  { foto: '/brochure-instituciones/img/foro-camara.webp', chip: 'Foro estudio' },
];

const RUTA_SERVICIO = { curso: '/empresarial/cursos', produccion: '/empresarial/produccion' };

function Portada() {
  return (
    <section className="ee-portada" aria-labelledby="ee-titulo">
      <div className="ee-portada-luz" aria-hidden="true" />
      <div className="ee-portada-centro">
        <p className="ee-sello">Para sociedades médicas, hospitales, universidades e industria</p>
        <h1 id="ee-titulo">
          <span className="ee-h1-ligera">Tu institución pone la ciencia.</span>
          <span className="ee-h1-fuerte">Nosotros, todo lo demás.</span>
        </h1>
        <p className="ee-bajada">Creamos cursos desde cero y producimos congresos, simposios y contenidos médicos, con equipo médico, creativo y de producción propio.</p>
        <div className="ee-acciones">
          <Link className="ee-boton ee-boton--claro" to="/empresarial/contacto">Solicitar cotización</Link>
          <a className="ee-boton ee-boton--oscuro" href="#servicios">Ver servicios</a>
        </div>
      </div>
      {/* Abanico de fotos: va en el flujo (nada se corta) y al bajar se abre. */}
      <ul className="ee-abanico" aria-hidden="true">
        {ABANICO.map((f, i) => (
          <li key={f.foto} className={`ee-hoja ee-hoja--${i + 1}`}>
            <img src={f.foto} alt="" decoding="async" fetchPriority={i === 2 ? 'high' : 'auto'} />
            {f.chip && <span className={`ee-hoja-chip${f.vivo ? ' ee-hoja-chip--vivo' : ''}`}>{f.vivo && <i />}{f.chip}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function DosFormas() {
  return (
    <section className="ee-dos" id="servicios" aria-labelledby="ee-dos-t">
      <Encabezado2 id="ee-dos-t" titulo="Dos formas de trabajar con tu institución" texto="Elige por dónde empezar: un programa educativo completo o la producción de tu evento y tus contenidos." />
      <div className="ee-caja ee-dos-rejilla">
        {SERVICIOS.map((s) => (
          <article key={s.id} className={`ee-dos-tarjeta ee-dos-tarjeta--${s.id}`} aria-labelledby={`ee-dos-${s.id}`}>
            <div className="ee-dos-foto">
              <img src={s.foto} alt={s.fotoAlt} loading="lazy" decoding="async" />
              <img className="ee-dos-detalle" src={s.detalle} alt="" loading="lazy" decoding="async" />
            </div>
            <div className="ee-dos-texto">
              <p className="ee-marca-chip">{s.marca}</p>
              <h3 id={`ee-dos-${s.id}`}>{s.titulo}</h3>
              <p>{s.texto}</p>
              <Lista items={s.incluye} />
              <div className="ee-acciones ee-acciones--izq">
                <Link className="ee-boton ee-boton--claro" to={RUTA_SERVICIO[s.id]}>Conocer más</Link>
                <Link className="ee-boton ee-boton--oscuro" to={`/empresarial/contacto?servicio=${s.id}`}>{s.boton}</Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

// En compu la sección se queda fija y las tarjetas corren de lado al bajar.
function Galeria() {
  const [ref, cerca] = useCerca();
  return (
    <section className="ee-galeria" aria-labelledby="ee-galeria-t" ref={ref}>
      <div className="ee-galeria-fija">
        <Encabezado2 id="ee-galeria-t" titulo="Todo lo que podemos hacer por tu institución">
          <p className="ee-leyenda-tipos"><span className="ee-tipo ee-tipo--academico">Académico</span><span className="ee-tipo ee-tipo--produccion">Producción</span></p>
        </Encabezado2>
        <ul className="ee-galeria-pista">
          {GALERIA.map((g) => (
            <li key={g.texto} className="ee-pieza">
              <img src={g.foto} alt="" loading={cerca ? 'eager' : 'lazy'} decoding="async" />
              <span className={`ee-tipo ee-tipo--${g.tipo === 'Académico' ? 'academico' : 'produccion'}`}>{g.tipo}</span>
              <b>{g.texto}</b>
            </li>
          ))}
        </ul>
        <div className="ee-galeria-avance" aria-hidden="true"><i /></div>
      </div>
    </section>
  );
}

function Proceso() {
  return (
    <section className="ee-proceso" aria-labelledby="ee-proceso-t">
      <Encabezado2 id="ee-proceso-t" titulo="Un proceso claro, de principio a fin" texto="Desde la primera llamada hasta las constancias, sabes en qué etapa va tu proyecto." />
      <div className="ee-caja">
        <div className="ee-linea" aria-hidden="true"><i /></div>
        <ol className="ee-pasos">
          {PROCESO.map((p, i) => (
            <li key={p.titulo}>
              <span className="ee-paso-n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <h3>{p.titulo}</h3>
              <p>{p.texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Especialidades() {
  return (
    <section className="ee-especialidades" aria-labelledby="ee-esp-t">
      <div className="ee-caja">
        <h2 id="ee-esp-t" className="ee-titulo-seccion">Ya hicimos experiencias en estas áreas</h2>
        <ul className="ee-nube">{ESPECIALIDADES.map((e) => <li key={e}>{e}</li>)}</ul>
        <p className="ee-nube-cierre">La tuya puede ser la siguiente.</p>
      </div>
    </section>
  );
}

function ParaQuien() {
  return (
    <section className="ee-para" aria-labelledby="ee-para-t">
      <Encabezado2 id="ee-para-t" titulo="Experiencias educativas para" />
      <ul className="ee-caja ee-para-rejilla">
        {PARA_QUIEN.map((p, i) => (
          <li key={p.titulo} className={`ee-para-tarjeta ee-para-tarjeta--${i + 1}`}>
            <h3>{p.titulo}</h3>
            <p>{p.texto}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Inicio() {
  useSEO({ title: 'HCE Empresarial', description: 'Creamos cursos médicos desde cero y producimos congresos, simposios y contenidos para sociedades médicas, hospitales, universidades e industria farmacéutica.' });
  return (
    <>
      <Portada />
      <Logos />
      <DosFormas />
      <CifrasBanda />
      <Galeria />
      <Proceso />
      <ParaQuien />
      <Especialidades />
      <Cta />
    </>
  );
}
