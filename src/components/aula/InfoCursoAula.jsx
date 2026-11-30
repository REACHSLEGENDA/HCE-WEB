// Franja con el nombre y la información del curso, arriba del contenido del
// aula. En computadora se ve completa (la descripción larga se abre con "Ver
// más"); en el celular solo el nombre y "Ver información del curso".
import { useState } from 'react';
import { ChevronDown, Clock, Info, MonitorPlay, ListChecks } from 'lucide-react';
import './aula.css';

const LARGO_DESCRIPCION = 220;

export default function InfoCursoAula({ curso, children }) {
  const [abierta, setAbierta] = useState(false);
  const descripcion = String(curso?.description || '').trim();
  const larga = descripcion.length > LARGO_DESCRIPCION;
  const datos = [
    curso?.duracion && { clave: 'duracion', etiqueta: 'Duración', valor: curso.duracion, Icono: Clock },
    curso?.modalidad && { clave: 'modalidad', etiqueta: 'Modalidad', valor: curso.modalidad, Icono: MonitorPlay },
    curso?.requisitos && { clave: 'requisitos', etiqueta: 'Requisitos', valor: curso.requisitos, Icono: ListChecks },
  ].filter(Boolean);
  const conInfo = !!descripcion || datos.length > 0;
  const portada = curso?.image || curso?.image_url || '';

  return (
    <section className={`aula-info-curso${abierta ? ' abierta' : ''}`} aria-labelledby="aula-info-titulo">
      <div className="aula-info-cabeza">
        {portada && <img className="aula-info-portada" src={portada} alt="" loading="lazy" />}
        <div className="aula-info-nombre">
          <span className="aula-info-etiqueta">Curso</span>
          <h1 id="aula-info-titulo">{curso?.title}</h1>
        </div>
        {children && <div className="aula-info-acciones">{children}</div>}
      </div>

      {conInfo && (
        <button
          type="button"
          className="aula-info-plegar"
          aria-expanded={abierta}
          aria-controls="aula-info-cuerpo"
          onClick={() => setAbierta((a) => !a)}
        >
          <Info size={15} aria-hidden="true" />
          {abierta ? 'Ocultar información del curso' : 'Ver información del curso'}
          <ChevronDown size={15} className="aula-info-flecha" aria-hidden="true" />
        </button>
      )}

      {conInfo && (
        <div className="aula-info-cuerpo" id="aula-info-cuerpo">
          {datos.length > 0 && (
            <dl className="aula-info-datos">
              {datos.map((dato) => {
                const Icono = dato.Icono;
                return (
                  <div key={dato.clave} className={`aula-info-dato aula-info-dato--${dato.clave}`}>
                    <dt><Icono size={14} aria-hidden="true" /> {dato.etiqueta}</dt>
                    <dd>{dato.valor}</dd>
                  </div>
                );
              })}
            </dl>
          )}
          {descripcion && (
            <div className={`aula-info-descripcion${larga ? ' larga' : ''}`}>
              <p>{descripcion}</p>
              {larga && (
                <button type="button" className="aula-info-mas" aria-expanded={abierta} onClick={() => setAbierta((a) => !a)}>
                  {abierta ? 'Ver menos' : 'Ver más'}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
