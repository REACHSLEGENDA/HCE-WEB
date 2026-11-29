import React, { useEffect, useMemo, useState } from 'react';
import { Library, Loader2, Search } from 'lucide-react';
import PanelLateral from './PanelLateral';
import { listarEvaluaciones } from '../../lib/evaluaciones';
import './AdminLms.css';
import './EditorEvaluacion.css';

// Biblioteca de evaluaciones: lista los exámenes (o las encuestas) de todos
// los cursos y webinars para copiar uno a la lección actual con sus preguntas,
// respuestas correctas, explicaciones y reglas.
// Props: leccion (la que se edita), hayPreguntas, confirmar, onCopiar(origen)
// async (lanza un error si falla), onCerrar().

const normal = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('es');

export default function CopiarEvaluacion({ leccion, hayPreguntas, confirmar, onCopiar, onCerrar }) {
  const esExamen = leccion.tipo === 'examen';
  const [lista, setLista] = useState(null);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [copiando, setCopiando] = useState(null);

  useEffect(() => {
    let vigente = true;
    listarEvaluaciones(leccion.tipo, leccion.id)
      .then((r) => { if (vigente) setLista(r); })
      .catch((err) => { if (vigente) setError(`No se pudo cargar la lista: ${err.message}`); });
    return () => { vigente = false; };
  }, [leccion.tipo, leccion.id]);

  const visibles = useMemo(() => {
    const q = normal(busqueda.trim());
    return (lista || []).filter((l) => !q || normal(`${l.titulo} ${l.curso}`).includes(q));
  }, [lista, busqueda]);

  const copiar = async (origen) => {
    if (copiando) return;
    const nombre = esExamen ? 'este examen' : 'esta encuesta';
    const mensaje = `Se agregarán al final de ${nombre} las ${origen.preguntas} preguntas de "${origen.titulo}" (${origen.curso}), con sus respuestas correctas y explicaciones. `
      + `Las reglas de ${nombre} se reemplazan por las de la otra, menos las fechas.${hayPreguntas ? ' Las preguntas que ya tienes se quedan.' : ''} ¿Continuar?`;
    if (!(await confirmar(mensaje, 'Copiar evaluación'))) return;
    setCopiando(origen.id);
    setError('');
    try {
      await onCopiar(origen);
      onCerrar();
    } catch (err) {
      setError(err.message || 'No se pudo copiar. Intenta de nuevo.');
    } finally {
      setCopiando(null);
    }
  };

  return (
    <PanelLateral
      titulo="Copiar desde otra evaluación"
      subtitulo={esExamen ? 'Exámenes de todos los cursos y webinars' : 'Encuestas de todos los cursos y webinars'}
      onCerrar={onCerrar}
      ocupado={!!copiando}
      ancho={600}
      pie={<button type="button" className="btn-crm-action outlined" disabled={!!copiando} onClick={onCerrar}>Cerrar</button>}
    >
      <div className="copiar-eval">
        <p className="lms-ayuda">
          Elige {esExamen ? 'el examen' : 'la encuesta'} que quieres usar como plantilla. Se copia tal cual: preguntas, respuestas
          correctas, explicaciones y reglas. La original no cambia.
        </p>
        <label className="copiar-eval-buscar">
          <Search size={15} aria-hidden="true" />
          <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre o curso" aria-label="Buscar evaluación" />
        </label>
        {error && <p className="lms-aviso lms-aviso--error" role="alert">{error}</p>}
        {lista === null && !error && <p className="lms-cargando">Cargando…</p>}
        {lista !== null && visibles.length === 0 && (
          <p className="lms-vacio">{lista.length ? 'Ninguna coincide con la búsqueda.' : `No hay otros ${esExamen ? 'exámenes' : 'encuestas'} con preguntas.`}</p>
        )}
        {visibles.length > 0 && (
          <ul className="copiar-eval-lista">
            {visibles.map((l) => (
              <li key={l.id}>
                <div className="copiar-eval-texto">
                  <strong>{l.titulo}</strong>
                  <small>{l.curso} · {l.preguntas} {l.preguntas === 1 ? 'pregunta' : 'preguntas'}</small>
                </div>
                <button type="button" className="btn-crm-action outlined mini" disabled={!!copiando} onClick={() => copiar(l)} aria-label={`Copiar ${l.titulo} de ${l.curso}`}>
                  {copiando === l.id ? <><Loader2 size={13} className="lms-girando" /> Copiando…</> : <><Library size={13} /> Copiar</>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PanelLateral>
  );
}
