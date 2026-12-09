import { useEffect, useState } from 'react';
import { llamarCertificado } from '../../lib/certificados';
import { enTerceraPersona } from '../../lib/faltantesCertificado';

/**
 * Qué le falta de verdad a un alumno para su certificado, con todas las reglas
 * del curso (encuestas, exámenes, promedio, video). La lista de pendientes solo
 * mira lecciones y examen final, así que sin esto no se sabe por qué no salió.
 */
export default function EstadoCertificadoPendiente({ studentId, courseId }) {
  const [estado, setEstado] = useState({ cargando: true });

  useEffect(() => {
    let vigente = true;
    llamarCertificado('requisitos', { courseId: Number(courseId), userId: studentId })
      .then((r) => { if (vigente) setEstado({ cumplido: !!r.cumplido, faltantes: r.faltantes || [], entrega: r.entrega_certificado !== false }); })
      .catch(() => { if (vigente) setEstado({ error: true }); });
    return () => { vigente = false; };
  }, [studentId, courseId]);

  if (estado.cargando) return <span className="badge-hce">Revisando…</span>;
  if (estado.error) return <span className="badge-hce">No se pudo revisar</span>;
  if (!estado.entrega) return <span className="badge-hce orange">El curso no entrega certificado</span>;
  if (estado.cumplido) {
    return (
      <div className="estado-cert-pendiente">
        <span className="badge-hce green">Cumple todo</span>
        <small>Se emitirá solo la próxima vez que entre al curso. Puedes emitirlo tú desde aquí.</small>
      </div>
    );
  }
  return (
    <div className="estado-cert-pendiente">
      <span className="badge-hce orange">Le falta</span>
      <ul>
        {estado.faltantes.map((f) => <li key={f.mensaje}>{enTerceraPersona(f.mensaje)}</li>)}
      </ul>
    </div>
  );
}
