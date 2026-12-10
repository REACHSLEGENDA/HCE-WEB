// "¿Qué me falta?" (9 dic, Dra. Trejo): al tocar la barra de avance del aula,
// además de las lecciones pendientes se le dice al alumno qué le falta para su
// certificado (encuestas, exámenes, calificación), con la misma revisión que
// hace el servidor al emitirlo.
import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Loader2 } from 'lucide-react';
import { llamarCertificado } from '../../lib/certificados';
import './aula.css';

// Títulos entre comillas de un mensaje del servidor (“A”, “B” y “C”).
const titulosDe = (mensaje) => [...String(mensaje || '').matchAll(/“([^”]+)”/g)].map((m) => m[1].trim());

/**
 * `pendientes`: títulos de las lecciones que el panel ya lista; lo que el
 * certificado pide sobre esas mismas lecciones no se repite.
 */
export default function RequisitosCertificadoAula({ courseId, pendientes = [], onCertificado }) {
  const [estado, setEstado] = useState({ cargando: true });

  useEffect(() => {
    let vigente = true;
    llamarCertificado('requisitos', { courseId })
      .then((r) => { if (vigente) setEstado({ cargando: false, ...r }); })
      .catch(() => { if (vigente) setEstado({ cargando: false, error: true }); });
    return () => { vigente = false; };
  }, [courseId]);

  if (estado.cargando) {
    return (
      <div className="aula-req-cert aula-req-cert--cargando" role="status">
        <Loader2 size={16} className="aula-req-cert-giro" aria-hidden="true" /> Revisando tu certificado…
      </div>
    );
  }
  if (estado.error || !estado.entrega_certificado) return null;

  if (estado.tiene_certificado) {
    return (
      <div className="aula-req-cert aula-req-cert--listo">
        <CheckCircle2 size={18} aria-hidden="true" />
        <span>Tu certificado ya está emitido.</span>
        {onCertificado && <button type="button" className="aula-req-cert-btn" onClick={onCertificado}>Ver mi certificado</button>}
      </div>
    );
  }
  if (estado.cumplido) {
    return (
      <div className="aula-req-cert aula-req-cert--listo">
        <CheckCircle2 size={18} aria-hidden="true" />
        <span>Ya cumples todo para tu certificado. Se genera en unos segundos.</span>
      </div>
    );
  }

  const yaListadas = new Set(pendientes.map((t) => String(t).trim()));
  const faltantes = (estado.faltantes || []).filter((f) => {
    if (!yaListadas.size) return true;
    if (f.estado === 'lecciones-pendientes') return false;
    const titulos = titulosDe(f.mensaje);
    return !(titulos.length && titulos.every((t) => yaListadas.has(t)));
  });
  if (!faltantes.length) return null;
  return (
    <div className="aula-req-cert">
      <strong className="aula-req-cert-titulo"><Award size={16} aria-hidden="true" /> Para tu certificado</strong>
      <ul>
        {faltantes.map((f, i) => <li key={`${f.estado}-${i}`}>{f.mensaje}</li>)}
      </ul>
    </div>
  );
}
