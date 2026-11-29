// Marca sola una lectura, PDF o página web después de un rato en la lección
// con la pestaña visible (ver segundosParaCompletar en src/lib/aulaAvance.js).
// Cuenta por su cuenta para no redibujar el aula cada segundo; solo muestra
// cuánto falta.
import { useEffect, useRef, useState } from 'react';
import { formatoCuenta } from '../../lib/aulaAvance';

export default function AutoCompletarLeccion({ segundos, onCompletar }) {
  const [transcurridos, setTranscurridos] = useState(0);
  const onCompletarRef = useRef(onCompletar);
  useEffect(() => { onCompletarRef.current = onCompletar; }, [onCompletar]);

  useEffect(() => {
    let cuenta = 0;
    let listo = false;
    const t = setInterval(() => {
      if (listo || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return;
      cuenta += 1;
      setTranscurridos(cuenta);
      if (cuenta >= segundos) {
        listo = true;
        clearInterval(t);
        onCompletarRef.current?.();
      }
    }, 1000);
    return () => clearInterval(t);
  }, [segundos]);

  const faltan = segundos - transcurridos;
  if (faltan <= 0) return null;
  return (
    <span className="progress-label aula-auto-completar" title="Cuenta solo mientras tienes la lección a la vista">
      · se marcará como completada en {formatoCuenta(faltan)}
    </span>
  );
}
