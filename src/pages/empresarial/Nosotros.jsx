import React from 'react';
import { Link } from 'react-router-dom';
import { useSEO } from '../../hooks/useSEO';
import { AREAS, SEDES, PAISES, LOGOS, ESPECIALIDADES } from '../../data/empresarial';
import { CabezaPagina, Encabezado2, CifrasBanda, Cta } from './comunes';

export default function Nosotros() {
  useSEO({ title: 'Nosotros | HCE Empresarial', description: 'Healthcare Training Experience: equipo médico, creativo, de producción y de meeting planning que organiza educación médica continua en México y Latinoamérica.' });
  return (
    <>
      <CabezaPagina
        color="verde"
        marca="Healthcare Training Experience"
        titulo="El equipo detrás de cada experiencia"
        texto="Desde México organizamos y producimos educación médica continua para Latinoamérica: diplomados internacionales, cursos, simulación clínica, congresos y contenidos. Ahora ponemos ese mismo equipo al servicio de tu institución."
        fotos={['/brochure/img/gal-1.webp', '/brochure/img/sede-scl-1.webp', '/brochure-instituciones/img/foro-camara.webp']}
        acciones={<Link className="ee-boton ee-boton--claro" to="/empresarial/contacto">Trabajemos juntos</Link>}
      />

      <CifrasBanda titulo="Lo que hemos construido" />

      <section className="ee-areas-seccion" aria-labelledby="ee-n-areas-t">
        <Encabezado2 id="ee-n-areas-t" titulo="Todo en casa, con un solo equipo" texto="Cuatro áreas propias que trabajan juntas en cada proyecto." />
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

      <section className="ee-sedes" aria-labelledby="ee-sedes-t">
        <Encabezado2 id="ee-sedes-t" titulo="Presencia en la región" texto={`Hemos llevado nuestros programas a ${PAISES.slice(0, -1).join(', ')} y ${PAISES.at(-1)}.`}>
          <ul className="ee-paises">{PAISES.map((p) => <li key={p}>{p}</li>)}</ul>
        </Encabezado2>
        <ul className="ee-caja ee-sedes-rejilla">
          {SEDES.map((s) => (
            <li key={s.ciudad}>
              <img src={s.foto} alt="" loading="lazy" decoding="async" />
              <div><b>{s.ciudad}, {s.pais}</b><span>{s.texto}</span></div>
            </li>
          ))}
        </ul>
      </section>

      <section className="ee-instituciones" aria-labelledby="ee-inst-t">
        <Encabezado2 id="ee-inst-t" titulo="Instituciones que han confiado en nosotros" />
        <ul className="ee-caja ee-inst-rejilla">
          {LOGOS.map(([src, alt]) => <li key={src}><img src={src} alt={alt} loading="lazy" decoding="async" /></li>)}
        </ul>
      </section>

      <section className="ee-especialidades" aria-labelledby="ee-n-esp-t">
        <div className="ee-caja">
          <h2 id="ee-n-esp-t" className="ee-titulo-seccion">Áreas en las que ya trabajamos</h2>
          <ul className="ee-nube">{ESPECIALIDADES.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      </section>

      <Cta />
    </>
  );
}
