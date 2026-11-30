// Aviso amable al pasar a la siguiente lección sin haber marcado la actual.
// Con el curso "en orden" la siguiente solo se abre al marcarla, así que ahí
// no se ofrece "Seguir sin marcar".
import { useEffect, useRef } from 'react';
import { CheckCircle, X } from 'lucide-react';
import './aula.css';

export default function AvisoMarcarLeccion({ soloMarcar = false, onMarcar, onSeguir, onCerrar }) {
  const principalRef = useRef(null);
  const onCerrarRef = useRef(onCerrar);
  useEffect(() => { onCerrarRef.current = onCerrar; }, [onCerrar]);

  useEffect(() => {
    const previo = document.activeElement;
    principalRef.current?.focus();
    const alTeclear = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onCerrarRef.current?.(); } };
    window.addEventListener('keydown', alTeclear, true);
    return () => {
      window.removeEventListener('keydown', alTeclear, true);
      if (document.contains(previo)) previo?.focus?.();
    };
  }, []);

  return (
    <div className="aviso-marcar-fondo" onClick={onCerrar}>
      <div className="aviso-marcar" role="dialog" aria-modal="true" aria-labelledby="aviso-marcar-titulo" aria-describedby="aviso-marcar-texto" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="aviso-marcar-cerrar" onClick={onCerrar} aria-label="Cerrar"><X size={18} /></button>
        <CheckCircle size={30} className="aviso-marcar-icono" aria-hidden="true" />
        <h2 id="aviso-marcar-titulo">¿Ya terminaste esta lección?</h2>
        <p id="aviso-marcar-texto">
          {soloMarcar
            ? 'Para pasar a la siguiente lección, márcala como completada. Así cuenta en tu avance.'
            : 'Márcala como completada para que cuente en tu avance.'}
        </p>
        <div className="aviso-marcar-acciones">
          <button ref={principalRef} type="button" className="aviso-marcar-btn aviso-marcar-btn--principal" onClick={onMarcar}>
            <CheckCircle size={16} aria-hidden="true" /> Marcar y seguir
          </button>
          {soloMarcar ? (
            <button type="button" className="aviso-marcar-btn" onClick={onCerrar}>Todavía no</button>
          ) : (
            <button type="button" className="aviso-marcar-btn" onClick={onSeguir}>Seguir sin marcar</button>
          )}
        </div>
      </div>
    </div>
  );
}
