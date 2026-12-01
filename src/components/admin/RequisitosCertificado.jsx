import React from 'react';
import { describirRequisitos, POSICIONES_QR } from '../../lib/reglas';
import { TIPOS_LECCION } from '../../lib/lecciones';
import './RequisitosCertificado.css';

// Qué pide el certificado de un curso (tarjeta "Certificado" de Reglas).
// Solo edita los campos cert_* / entrega_certificado de las reglas; quien lo
// usa guarda todo junto con el botón "Guardar reglas".

const ids = (lista) => (Array.isArray(lista) ? lista.map(Number) : []);

function ListaLecciones({ lecciones, elegidas, onAlternar, vacio, etiqueta }) {
  if (!lecciones.length) return <small className="lms-ayuda rc-vacio">{vacio}</small>;
  return (
    <div className="reglas-lista rc-lista" role="group" aria-label={etiqueta}>
      {lecciones.map((l) => (
        <label key={l.id} className="lms-check rc-leccion">
          <input type="checkbox" checked={elegidas.includes(Number(l.id))} onChange={() => onAlternar(Number(l.id))} />
          <span className="rc-leccion-texto">
            <span className="rc-leccion-titulo">{l.titulo || 'Sin título'}</span>
            <small>
              {TIPOS_LECCION[l.tipo] || l.tipo}
              {l.obligatoria === false ? ' · opcional' : ''}
              {l.publicada === false ? ' · borrador (no cuenta)' : ''}
            </small>
          </span>
        </label>
      ))}
    </div>
  );
}

export default function RequisitosCertificado({ courseId, reglas, onCambio, lecciones, preguntas, errores = {} }) {
  const entrega = reglas.entrega_certificado !== false;
  const listaLecciones = Array.isArray(reglas.cert_lecciones);
  const reales = (lecciones || []).filter((l) => l.tipo !== 'seccion');
  const encuestas = reales.filter((l) => l.tipo === 'encuesta');
  const examenes = reales.filter((l) => l.tipo === 'examen');
  const elegidosExamenes = ids(reglas.cert_examenes);
  const conVideo = reglas.cert_video_min !== '' && reglas.cert_video_min != null;

  const alternar = (campo) => (id) => {
    const lista = ids(reglas[campo]);
    onCambio({ [campo]: lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id] });
  };

  const resumen = describirRequisitos(reglas, { lecciones: lecciones || [], preguntas: preguntas || 0 });

  return (
    <div className="rc">
      <div className="reglas-modos" role="radiogroup" aria-label="¿Este curso entrega certificado?">
        <label className={`reglas-modo${entrega ? ' activo' : ''}`}>
          <input type="radio" name={`cert-entrega-${courseId}`} checked={entrega} onChange={() => onCambio({ entrega_certificado: true })} />
          <span><strong>Sí, entrega certificado</strong> al cumplir los requisitos de abajo.</span>
        </label>
        <label className={`reglas-modo${!entrega ? ' activo' : ''}`}>
          <input type="radio" name={`cert-entrega-${courseId}`} checked={!entrega} onChange={() => onCambio({ entrega_certificado: false })} />
          <span><strong>No entrega certificado</strong> (por ejemplo, un diplomado presencial).</span>
        </label>
      </div>

      {!entrega ? (
        <small className="lms-ayuda rc-ayuda">El aula no lo ofrece y el servidor no lo genera. Quien ya lo había obtenido lo conserva. La revisión antes de publicar deja de pedir plantilla.</small>
      ) : (
        <>
          {lecciones == null && <p className="lms-cargando">Cargando lecciones…</p>}

          <section className="rc-bloque" aria-labelledby={`rc-lecciones-${courseId}`}>
            <h6 id={`rc-lecciones-${courseId}`}>Lecciones</h6>
            <div className="reglas-modos" role="radiogroup" aria-label="Lecciones que pide el certificado">
              <label className={`reglas-modo${!listaLecciones ? ' activo' : ''}`}>
                <input type="radio" name={`cert-lecciones-${courseId}`} checked={!listaLecciones} onChange={() => onCambio({ cert_lecciones: null })} />
                <span>Las de la regla de finalización (por defecto, todas las obligatorias)</span>
              </label>
              <label className={`reglas-modo${listaLecciones ? ' activo' : ''}`}>
                <input
                  type="radio"
                  name={`cert-lecciones-${courseId}`}
                  checked={listaLecciones}
                  onChange={() => onCambio({ cert_lecciones: reales.filter((l) => l.obligatoria !== false && l.tipo !== 'encuesta').map((l) => Number(l.id)) })}
                />
                <span>Solo las que yo elija</span>
              </label>
            </div>
            {listaLecciones && (
              <ListaLecciones
                etiqueta="Lecciones que hay que completar"
                lecciones={reales}
                elegidas={ids(reglas.cert_lecciones)}
                onAlternar={alternar('cert_lecciones')}
                vacio="El curso todavía no tiene lecciones."
              />
            )}
            {listaLecciones && !ids(reglas.cert_lecciones).length && reales.length > 0 && (
              <small className="lms-alerta reglas-error">Sin ninguna lección marcada, el certificado no pide lecciones.</small>
            )}
          </section>

          <section className="rc-bloque" aria-labelledby={`rc-encuestas-${courseId}`}>
            <h6 id={`rc-encuestas-${courseId}`}>Encuestas que hay que contestar</h6>
            <ListaLecciones
              etiqueta="Encuestas que hay que contestar"
              lecciones={encuestas}
              elegidas={ids(reglas.cert_encuestas)}
              onAlternar={alternar('cert_encuestas')}
              vacio="El curso no tiene encuestas. Agrega una lección de tipo Encuesta (por ejemplo, Encuesta de satisfacción) en Lecciones."
            />
          </section>

          <section className="rc-bloque" aria-labelledby={`rc-examenes-${courseId}`}>
            <h6 id={`rc-examenes-${courseId}`}>Exámenes de lección</h6>
            <ListaLecciones
              etiqueta="Exámenes que cuentan para el certificado"
              lecciones={examenes}
              elegidas={elegidosExamenes}
              onAlternar={alternar('cert_examenes')}
              vacio="El curso no tiene exámenes como lección."
            />
            {elegidosExamenes.length > 0 && examenes.length > 0 && (
              <div className="rc-fila">
                <label className="crm-input-group reglas-campo">
                  <span>Calificación mínima (%)</span>
                  <input
                    type="number" min="1" max="100" inputMode="numeric" placeholder="Aprobar cada uno"
                    value={reglas.cert_promedio_min ?? ''}
                    aria-invalid={errores.promedio ? true : undefined}
                    onChange={(e) => onCambio({ cert_promedio_min: e.target.value })}
                  />
                </label>
                {reglas.cert_promedio_min !== '' && reglas.cert_promedio_min != null && (
                  <label className="crm-input-group reglas-campo">
                    <span>Se mide</span>
                    <select value={reglas.cert_promedio_modo || 'promedio'} onChange={(e) => onCambio({ cert_promedio_modo: e.target.value })}>
                      <option value="promedio">En el promedio de los elegidos</option>
                      <option value="cada_uno">En cada examen</option>
                    </select>
                  </label>
                )}
              </div>
            )}
            {errores.promedio && <small className="lms-alerta reglas-error">{errores.promedio}</small>}
            {elegidosExamenes.length > 0 && (
              <small className="lms-ayuda rc-ayuda">Vacío: hay que aprobar cada examen con el mínimo que tiene en sus propias reglas. Cuenta la mejor calificación de sus intentos.</small>
            )}
          </section>

          {(preguntas == null || preguntas > 0) && (
            <section className="rc-bloque" aria-labelledby={`rc-final-${courseId}`}>
              <h6 id={`rc-final-${courseId}`}>Examen final (antiguo)</h6>
              <label className="lms-check">
                <input type="checkbox" checked={reglas.cert_examen_final !== false} onChange={(e) => onCambio({ cert_examen_final: e.target.checked })} />
                Pedir aprobar el examen final antiguo (pestaña Examen final (antiguo){preguntas ? `, ${preguntas} ${preguntas === 1 ? 'pregunta' : 'preguntas'}` : ''})
              </label>
            </section>
          )}

          <section className="rc-bloque" aria-labelledby={`rc-video-${courseId}`}>
            <h6 id={`rc-video-${courseId}`}>Video (webinars)</h6>
            <div className="rc-fila rc-fila--video">
              <label className="lms-check">
                <input type="checkbox" checked={conVideo} onChange={(e) => onCambio({ cert_video_min: e.target.checked ? 50 : '' })} />
                Pedir ver al menos el
              </label>
              <label className="crm-input-group reglas-campo rc-numero">
                <span className="rc-oculto">Porcentaje del video</span>
                <input
                  type="number" min="1" max="100" inputMode="numeric" disabled={!conVideo}
                  value={reglas.cert_video_min ?? ''}
                  aria-invalid={errores.video ? true : undefined}
                  aria-label="Porcentaje del video que hay que ver"
                  onChange={(e) => onCambio({ cert_video_min: e.target.value })}
                />
              </label>
              <span className="rc-sufijo">% del video</span>
            </div>
            {errores.video && <small className="lms-alerta reglas-error">{errores.video}</small>}
            <small className="lms-ayuda rc-ayuda">Se mide en las lecciones de video (en promedio) o, si el curso no tiene lecciones, en su video. Con esta opción una lección de video cuenta como vista al llegar a este porcentaje.</small>
          </section>

          <section className="rc-bloque" aria-labelledby={`rc-qr-${courseId}`}>
            <h6 id={`rc-qr-${courseId}`}>QR de verificación en el PDF</h6>
            <label className="crm-input-group reglas-campo">
              <span>Posición del QR y el folio</span>
              <select value={reglas.cert_qr_posicion || 'abajo-derecha'} onChange={(e) => onCambio({ cert_qr_posicion: e.target.value })}>
                {Object.entries(POSICIONES_QR).map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
              </select>
            </label>
            <small className="lms-ayuda rc-ayuda">Al escanearlo se abre healthcareexp.com/verificar con el nombre, el curso y la fecha.</small>
          </section>

          <div className="rc-resumen" aria-live="polite">
            <strong>Para obtener el certificado, el alumno debe:</strong>
            {resumen.length ? (
              <ul>{resumen.map((r) => <li key={r}>{r}</li>)}</ul>
            ) : (
              <p>Nada más: cualquier alumno inscrito puede obtenerlo.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
