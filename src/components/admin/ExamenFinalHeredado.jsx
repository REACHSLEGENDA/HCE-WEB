import React, { useState } from 'react';
import { Info, Loader2, Repeat2 } from 'lucide-react';
import { convertirExamenFinal } from '../../lib/certificadosExamenFinal';
import { recordarPestanaCurso } from './editorCurso';
import './RequisitosCertificado.css';

/**
 * Aviso de la pestaña "Examen final" (el examen heredado del curso).
 * - Sin preguntas: recomienda poner el examen como lección (más reglas).
 * - Con preguntas: ofrece convertirlo en una lección de examen.
 */
export default function ExamenFinalHeredado({ courseId, preguntas = [], minimo, sucio, confirmar, notificar, onIrLecciones, onConvertido }) {
  const [convirtiendo, setConvirtiendo] = useState(false);
  const total = preguntas.length;

  if (!total) {
    return (
      <div className="ef-aviso" role="note">
        <p><Info size={15} aria-hidden="true" /> <strong>Recomendado: pon el examen como una lección.</strong></p>
        <p>Los exámenes de lección tienen intentos, preguntas y respuestas en orden aleatorio, instrucciones y mensajes para el alumno. Este examen final heredado es opcional: déjalo vacío si el curso no lo usa. Qué pide el certificado se elige en Reglas → Certificado.</p>
        {onIrLecciones && (
          <div className="ef-aviso-acciones">
            <button type="button" className="btn-crm-action outlined mini" onClick={onIrLecciones} disabled={!courseId} title={courseId ? undefined : 'Guarda el curso primero'}>
              Ir a Lecciones
            </button>
          </div>
        )}
      </div>
    );
  }

  const convertir = async () => {
    const mensaje = `Se creará la lección “Examen final” al final del temario con ${total === 1 ? 'la pregunta' : `las ${total} preguntas`}, sus respuestas correctas y el mínimo de ${Number.isFinite(minimo) ? minimo : 80}% para aprobar. El curso se terminará con las lecciones (incluida esta) y las preguntas se quitarán de esta pestaña. Quien ya tiene su certificado lo conserva; quien aprobó este examen pero todavía no obtiene su certificado tendrá que presentar la nueva lección. ¿Convertir?`;
    const ok = confirmar ? await confirmar(mensaje, 'Convertir en lección de examen') : window.confirm(mensaje);
    if (!ok) return;
    setConvirtiendo(true);
    try {
      const { avisos } = await convertirExamenFinal({ courseId, preguntas, minimo });
      recordarPestanaCurso('lecciones');
      notificar?.(avisos.length ? avisos.join(' ') : 'Listo: el examen final ahora es una lección. Revisa sus reglas (intentos, orden aleatorio, instrucciones) en Lecciones.', avisos.length ? 'warning' : 'success');
      onConvertido?.();
    } catch (err) {
      notificar?.(err.message || 'No se pudo convertir el examen.', 'error');
    } finally {
      setConvirtiendo(false);
    }
  };

  return (
    <div className="ef-aviso" role="note">
      <p><Info size={15} aria-hidden="true" /> <strong>¿Quieres intentos, orden aleatorio e instrucciones en este examen?</strong></p>
      <p>Conviértelo en una lección de examen al final del temario, con las mismas preguntas, respuestas correctas y mínimo para aprobar. Si no lo conviertes, sigue funcionando igual que siempre.</p>
      <div className="ef-aviso-acciones">
        <button
          type="button"
          className="btn-crm-action outlined mini"
          onClick={convertir}
          disabled={convirtiendo || sucio || !courseId}
          title={sucio ? 'Guarda los cambios del curso antes de convertir' : !courseId ? 'Guarda el curso primero' : undefined}
        >
          {convirtiendo ? <><Loader2 size={14} className="lms-girando" /> Convirtiendo…</> : <><Repeat2 size={14} /> Convertir en lección de examen</>}
        </button>
      </div>
      {sucio && <small>Guarda los cambios del curso antes de convertir.</small>}
    </div>
  );
}
