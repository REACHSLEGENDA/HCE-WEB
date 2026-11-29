import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronRight, RotateCcw, X } from 'lucide-react';
import { esRespuestaCorrecta, textoRespuesta } from '../../lib/analisisEvaluacion';
import { restablecerIntentos } from '../../lib/evaluaciones';
import './IntentosAlumno.css';

// Intentos de un alumno en un examen o encuesta: cada intento con su fecha,
// calificación y lo que respondió en cada pregunta (como en TalentLMS).
//
// Con `leccionId`, "Restablecer intentos" borra en el servidor los intentos y
// el avance del alumno en esa lección (se le cayó el internet y se le contó el
// intento). Queda en la bitácora. `onRestablecido(userId)` avisa al análisis.

const fecha = (iso) => (iso ? new Date(iso).toLocaleString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

export default function IntentosAlumno({ intentos, preguntas, perfiles, esExamen, leccionId = null, onRestablecido }) {
  const nombres = useMemo(() => new Map(perfiles.map((p) => [p.id, p.nombre_completo || p.email || 'Alumno'])), [perfiles]);
  const alumnos = useMemo(() => {
    const ids = [...new Set(intentos.map((i) => i.user_id))];
    return ids.map((id) => ({ id, nombre: nombres.get(id) || 'Alumno', intentos: intentos.filter((i) => i.user_id === id).length }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [intentos, nombres]);
  const [alumnoId, setAlumnoId] = useState('');
  const [abiertos, setAbiertos] = useState({});
  const [restableciendo, setRestableciendo] = useState(false);
  const [aviso, setAviso] = useState(null);

  const suyos = useMemo(
    () => intentos.filter((i) => i.user_id === alumnoId).sort((a, b) => (a.numero || 0) - (b.numero || 0)),
    [intentos, alumnoId]
  );

  const restablecer = async () => {
    const nombre = nombres.get(alumnoId) || 'este alumno';
    const cuantos = suyos.length === 1 ? 'su intento' : `sus ${suyos.length} intentos`;
    if (!window.confirm(`¿Restablecer los intentos de ${nombre}? Se borran ${cuantos} y su avance en ${esExamen ? 'este examen' : 'esta encuesta'}, y podrá presentarlo de nuevo como si fuera la primera vez. No se puede deshacer.`)) return;
    setRestableciendo(true);
    setAviso(null);
    try {
      await restablecerIntentos(alumnoId, leccionId);
      setAviso({ tipo: 'ok', texto: `Listo: ${nombre} puede presentarlo de nuevo.` });
      onRestablecido?.(alumnoId);
      setAlumnoId('');
      setAbiertos({});
    } catch (err) {
      setAviso({ tipo: 'error', texto: `No se pudo restablecer: ${err.message}` });
    } finally {
      setRestableciendo(false);
    }
  };

  if (!alumnos.length) return aviso ? <p className={aviso.tipo === 'ok' ? 'm-ok' : 'm-error'} role="status">{aviso.texto}</p> : null;

  return (
    <section className="m-intentos" aria-labelledby="m-intentos-titulo">
      <h4 id="m-intentos-titulo">Intentos por alumno</h4>
      <p className="m-analisis-sub">Elige un alumno para ver cada uno de sus intentos y lo que respondió.</p>
      <div className="m-intentos-barra">
        <select className="m-select" value={alumnoId} onChange={(e) => { setAlumnoId(e.target.value); setAbiertos({}); setAviso(null); }} aria-label="Alumno">
          <option value="">Elige un alumno…</option>
          {alumnos.map((a) => <option key={a.id} value={a.id}>{a.nombre} · {a.intentos} {a.intentos === 1 ? 'intento' : 'intentos'}</option>)}
        </select>
        {alumnoId && leccionId && (
          <button type="button" className="m-boton" disabled={restableciendo} onClick={restablecer} title="Borra sus intentos y su avance en esta lección para que la presente de nuevo">
            <RotateCcw size={15} /> {restableciendo ? 'Restableciendo…' : 'Restablecer intentos'}
          </button>
        )}
      </div>
      {aviso && <p className={aviso.tipo === 'ok' ? 'm-ok' : 'm-error'} role="status">{aviso.texto}</p>}

      {alumnoId && (
        <ol className="m-intentos-lista">
          {suyos.map((intento) => {
            const abierto = abiertos[intento.id] ?? suyos.length === 1;
            return (
              <li key={intento.id} className="m-intento">
                <button type="button" className="m-intento-cabeza" aria-expanded={abierto} onClick={() => setAbiertos((a) => ({ ...a, [intento.id]: !abierto }))}>
                  {abierto ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  <strong>Intento {intento.numero}</strong>
                  <span>{fecha(intento.enviado_en)}</span>
                  {esExamen && intento.calificacion != null && (
                    <span className={`m-intento-nota${intento.aprobado ? ' ok' : ''}`}>
                      {Math.round(Number(intento.calificacion))}% · {intento.aprobado ? 'Aprobado' : 'No aprobado'}
                    </span>
                  )}
                </button>
                {abierto && (
                  <ol className="m-intento-respuestas">
                    {preguntas.map((p, i) => {
                      const r = intento.respuestas?.[p.id];
                      const texto = textoRespuesta(p, r);
                      const correcta = esExamen ? esRespuestaCorrecta(p, r) : null;
                      return (
                        <li key={p.id}>
                          <p className="m-intento-pregunta"><span>{i + 1}.</span> {p.texto}</p>
                          <p className={`m-intento-respuesta${correcta === true ? ' bien' : correcta === false ? ' mal' : ''}`}>
                            {correcta === true && <Check size={14} aria-label="Correcta" />}
                            {correcta === false && <X size={14} aria-label="Incorrecta" />}
                            {texto || <em>Sin contestar</em>}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
