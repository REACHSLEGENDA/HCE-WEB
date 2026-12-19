import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSEO } from '../../hooks/useSEO';
import { SERVICIOS_CURSO, TIPOS_EXPERIENCIA, MODALIDADES, ETAPAS } from '../../data/empresarial';
import { CabezaPagina, Encabezado2, Lista, Cta } from './comunes';

// Los 10 servicios en pestañas: lista a la izquierda (arriba en celular) y el
// detalle a la derecha. Teclado: flechas para moverse entre pestañas.
function ServiciosTabs() {
  const [activo, setActivo] = useState(SERVICIOS_CURSO[0].id);
  const botones = useRef({});
  const s = SERVICIOS_CURSO.find((x) => x.id === activo);
  const i = SERVICIOS_CURSO.indexOf(s);

  const teclas = (e) => {
    const paso = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!paso) return;
    e.preventDefault();
    const sig = SERVICIOS_CURSO[(i + paso + SERVICIOS_CURSO.length) % SERVICIOS_CURSO.length];
    setActivo(sig.id);
    botones.current[sig.id]?.focus();
  };

  return (
    <section className="ee-tabs-seccion" aria-labelledby="ee-tabs-t">
      <Encabezado2 id="ee-tabs-t" titulo="Todo lo que necesita tu experiencia educativa" texto="Puedes contratar el paquete completo o solo las piezas que te hagan falta." />
      <div className="ee-caja ee-tabs">
        <div className="ee-tabs-lista" role="tablist" aria-label="Servicios" aria-orientation="vertical" onKeyDown={teclas}>
          {SERVICIOS_CURSO.map((x, k) => (
            <button
              key={x.id}
              ref={(el) => { botones.current[x.id] = el; }}
              type="button"
              role="tab"
              id={`ee-tab-${x.id}`}
              aria-selected={x.id === activo}
              aria-controls="ee-tab-panel"
              tabIndex={x.id === activo ? 0 : -1}
              className={x.id === activo ? 'activo' : ''}
              onClick={() => setActivo(x.id)}
            >
              <span>{String(k + 1).padStart(2, '0')}</span>{x.titulo}
            </button>
          ))}
        </div>
        <div className="ee-tabs-panel" role="tabpanel" id="ee-tab-panel" aria-labelledby={`ee-tab-${s.id}`} key={s.id}>
          <div className="ee-tabs-texto">
            <p className="ee-marca-chip">{String(i + 1).padStart(2, '0')} · {s.titulo}</p>
            <h3>{s.pregunta}</h3>
            <p>{s.intro}</p>
            <Lista items={s.puntos} />
            {s.dato && <p className="ee-dato"><b>{s.dato.valor}</b>{s.dato.texto}</p>}
            {s.programas && (
              <div className="ee-programas">
                <p>Programas con aval que hemos gestionado:</p>
                <ul>{s.programas.map((p) => <li key={p}>{p}</li>)}</ul>
              </div>
            )}
            {s.logos && <ul className="ee-mini-logos">{s.logos.map((l) => <li key={l}><img src={l} alt="" loading="lazy" /></li>)}</ul>}
            {s.nota && <p className="ee-nota">{s.nota}</p>}
          </div>
          <div className={`ee-tabs-fotos ee-tabs-fotos--${Math.min(s.fotos.length, 4)}`}>
            {s.fotos.slice(0, 4).map((f) => <img key={f} src={f} alt="" loading="lazy" decoding="async" />)}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Cursos() {
  useSEO({ title: 'Cursos a la medida | HCE Empresarial', description: 'Creamos tu curso, diplomado o seminario web desde cero: diseño académico, avales, identidad, producción, portal con app, sitio web, registro y pagos.' });
  return (
    <>
      <CabezaPagina
        marca="Experiencias Académicas a la Medida"
        titulo="Creamos tu curso desde cero"
        texto="Tu equipo se concentra en la ciencia; nosotros, en la experiencia. Diseñamos, coordinamos, producimos y operamos tu programa, de la idea al certificado."
        fotos={['/brochure/img/sede-inc-4.webp', '/brochure-curso/img/web-cnadot-inic.webp', '/brochure-curso/img/portal-celular.webp']}
        acciones={<><Link className="ee-boton ee-boton--claro" to="/empresarial/contacto?servicio=curso">Cotizar un curso</Link><a className="ee-boton ee-boton--oscuro" href="#servicios-curso">Ver servicios</a></>}
      />

      <section className="ee-tipos" aria-labelledby="ee-tipos-t">
        <div className="ee-caja ee-tipos-rejilla">
          <div>
            <h2 id="ee-tipos-t" className="ee-titulo-seccion">Tipo de experiencias</h2>
            <ul className="ee-nube ee-nube--chica">{TIPOS_EXPERIENCIA.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
          <div>
            <h3 className="ee-subtitulo">Modalidad</h3>
            <ul className="ee-modalidades">
              {MODALIDADES.map((m) => (
                <li key={m.texto}><img src={m.foto} alt="" loading="lazy" decoding="async" /><b>{m.texto}</b></li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div id="servicios-curso"><ServiciosTabs /></div>

      <section className="ee-etapas-seccion" aria-labelledby="ee-etapas-t">
        <Encabezado2 id="ee-etapas-t" titulo="De la idea al certificado" texto="Cuatro etapas, un solo equipo." />
        <ol className="ee-caja ee-etapas">
          {ETAPAS.map((e, k) => (
            <li key={e.titulo}>
              <span className="ee-etapa-n" aria-hidden="true">{k + 1}</span>
              <h3>{e.titulo}</h3>
              <ul>{e.items.map((x) => <li key={x}>{x}</li>)}</ul>
            </li>
          ))}
        </ol>
      </section>

      <Cta titulo="Hagamos juntos tu próximo curso" />
    </>
  );
}
