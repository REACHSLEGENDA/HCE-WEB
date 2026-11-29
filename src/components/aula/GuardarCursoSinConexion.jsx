// "Guardar todo el curso para verlo sin internet": guarda en este dispositivo
// todas las lecturas y PDF del curso, con la misma lógica que el botón de cada
// lección (src/lib/sinConexion.js).
import { useState } from 'react';
import { CloudCheck, CloudDownload } from 'lucide-react';
import { guardableSinConexion, guardarCursoSinConexion } from '../../lib/sinConexion';
import './aula.css';

export default function GuardarCursoSinConexion({ cursoId, curso, lecciones, guardadas, obtenerUrl, notificar, onCambio }) {
  const [avance, setAvance] = useState(null); // { hechas, total } mientras guarda

  const guardables = (lecciones || []).filter(guardableSinConexion);
  if (typeof indexedDB === 'undefined' || !guardables.length) return null;
  const faltan = guardables.filter((l) => !guardadas?.has(l.id));

  if (!faltan.length && !avance) {
    return (
      <span className="aula-guardar-curso aula-guardar-curso--listo">
        <CloudCheck size={16} aria-hidden="true" />
        <span>Curso guardado sin conexión</span>
        <a href="/classroom/sin-conexion">Ver</a>
      </span>
    );
  }

  const guardar = async () => {
    setAvance({ hechas: 0, total: faltan.length });
    try {
      const { guardadas: nuevas, fallidas, total } = await guardarCursoSinConexion({
        cursoId, curso, lecciones: guardables, yaGuardadas: guardadas || new Set(), obtenerUrl,
        alAvanzar: (a) => setAvance(a),
      });
      // Deja lista la página sin conexión para cuando no haya internet.
      import('../../pages/SinConexion').catch(() => {});
      onCambio?.();
      if (!fallidas.length) {
        notificar?.(`Listo: ${total === 1 ? 'la lección quedó guardada' : `las ${total} lecciones quedaron guardadas`} en este dispositivo. Ábrelas sin internet desde «Materiales sin conexión».`, 'success');
      } else {
        notificar?.(`Se guardaron ${nuevas.length} de ${total} lecciones. No se pudo guardar «${fallidas[0].leccion.titulo}»: ${fallidas[0].error?.message || 'error desconocido'}.`, nuevas.length ? 'warning' : 'error');
      }
    } finally {
      setAvance(null);
    }
  };

  return (
    <button
      type="button"
      className="aula-guardar-curso"
      onClick={guardar}
      disabled={!!avance}
      title={`Guarda ${faltan.length === 1 ? 'la lectura o PDF que falta' : `las ${faltan.length} lecturas y PDF que faltan`} en este dispositivo`}
    >
      <CloudDownload size={16} aria-hidden="true" />
      <span>
        {avance
          ? `Guardando ${Math.min(avance.hechas + 1, avance.total)} de ${avance.total}…`
          : 'Guardar todo el curso para verlo sin internet'}
      </span>
    </button>
  );
}
