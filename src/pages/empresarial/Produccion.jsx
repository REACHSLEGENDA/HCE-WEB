import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSEO } from '../../hooks/useSEO';
import { TIPOS_EVENTO, FOTOS_EVENTO, FORMATOS, SERVICIOS_PRODUCCION, FORO, AREAS } from '../../data/empresarial';
import { CabezaPagina, Encabezado2, Lista, Cta } from './comunes';

function ServiciosProduccion() {
  const [activo, setActivo] = useState('eventos');
  const s = SERVICIOS_PRODUCCION.find((x) => x.id === activo);
  return (
    <section className="ee-servprod" aria-labelledby="ee-servprod-t">
      <Encabezado2 id="ee-servprod-t" titulo="Nuestros servicios" texto="Equipo propio y soluciones integrales para que no tengas que coordinar a diez proveedores.">
        <div className="ee-segmento" role="tablist" aria-label="Tipo de servicio">
          {SERVICIOS_PRODUCCION.map((x) => (
            <button key={x.id} type="button" role="tab" id={`ee-sp-${x.id}`} aria-selected={x.id === activo} aria-controls="ee-sp-panel" className={x.id === activo ? 'activo' : ''} onClick={() => setActivo(x.id)}>{x.titulo}</button>
          ))}
        </div>
      </Encabezado2>
      <div className="ee-caja ee-servprod-panel" role="tabpanel" id="ee-sp-panel" aria-labelledby={`ee-sp-${s.id}`} key={s.id}>
        <div className="ee-servprod-texto">
          <p className="ee-servprod-intro">{s.texto}</p>
          <div className="ee-grupos">
            {s.grupos.map((g) => (
              <div key={g.titulo}>
                <h3>{g.titulo}</h3>
                <Lista items={g.puntos} />
              </div>
            ))}
          </div>
        </div>
        <div className="ee-servprod-fotos">
          {s.fotos.map((f) => <img key={f} src={f} alt="" loading="lazy" decoding="async" />)}
        </div>
      </div>
    </section>
  );
}

export default function Produccion() {
  useSEO({ title: 'Producción de eventos y contenidos | HCE Empresarial', description: 'Producimos congresos, simposios, lanzamientos y contenidos médicos: video lectures, podcast, documentales, animación y streaming, con foro estudio propio.' });
  return (
    <>
      <CabezaPagina
        color="rojo"
        marca="Soluciones In-House"
        titulo="Producimos tu evento y tu contenido"
        texto="Congresos, simposios y lanzamientos en tu sede, y contenidos médicos grabados en nuestro foro o donde los necesites: de la producción a la postproducción."
        fotos={['/brochure-instituciones/img/congreso-escenario.webp', '/brochure-instituciones/img/camaras.webp', '/brochure-instituciones/img/set-podcast.webp']}
        acciones={<><Link className="ee-boton ee-boton--claro" to="/empresarial/contacto?servicio=produccion">Cotizar una producción</Link><a className="ee-boton ee-boton--oscuro" href="#formatos">Ver formatos</a></>}
      />

      <section className="ee-eventos" aria-labelledby="ee-eventos-t">
        <Encabezado2 id="ee-eventos-t" titulo="Producción de eventos" texto="Tenemos experiencia realizando:" />
        <div className="ee-caja">
          <ul className="ee-nube ee-nube--chica">{TIPOS_EVENTO.map((t) => <li key={t}>{t}</li>)}</ul>
          <ul className="ee-bento">
            {FOTOS_EVENTO.map((f) => <li key={f.foto}><img src={f.foto} alt="" loading="lazy" decoding="async" /><b>{f.texto}</b></li>)}
          </ul>
        </div>
      </section>

      <section className="ee-formatos" id="formatos" aria-labelledby="ee-formatos-t">
        <Encabezado2 id="ee-formatos-t" titulo="Producción de contenidos" texto="Quince formatos para enseñar, comunicar y lanzar, con revisión médica en cada pieza." />
        <ul className="ee-caja ee-formatos-rejilla">
          {FORMATOS.map((f) => <li key={f.texto}><img src={f.foto} alt="" loading="lazy" decoding="async" /><b>{f.texto}</b></li>)}
        </ul>
      </section>

      <ServiciosProduccion />

      <section className="ee-foro" aria-labelledby="ee-foro-t">
        <Encabezado2 id="ee-foro-t" titulo="Foro estudio y cabina de audio" texto="Grabamos en nuestras instalaciones o llevamos el equipo a tu sede." />
        <ul className="ee-caja ee-foro-rejilla">
          {FORO.map((f) => <li key={f.texto}><img src={f.foto} alt="" loading="lazy" decoding="async" /><b>{f.texto}</b></li>)}
        </ul>
      </section>

      <section className="ee-areas-seccion" aria-labelledby="ee-areas-t">
        <Encabezado2 id="ee-areas-t" titulo="Contamos con 4 áreas estratégicas in-house" />
        <ul className="ee-caja ee-areas">
          {AREAS.map((a) => (
            <li key={a.titulo} className={`ee-area ee-area--${a.color}`}>
              <img src={a.foto} alt="" loading="lazy" decoding="async" />
              <h3>{a.titulo}</h3>
              <p>{a.texto}</p>
            </li>
          ))}
        </ul>
      </section>

      <Cta titulo="Hagamos juntos tu próxima producción" />
    </>
  );
}
