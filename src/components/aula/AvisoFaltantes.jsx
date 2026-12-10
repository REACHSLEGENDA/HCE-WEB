// "Lo que te falta" (5 dic, Dra. Trejo): cuando el alumno toca una lección
// bloqueada o el examen final que todavía no se abre, en lugar de un botón
// desactivado sin explicación le decimos qué le falta y lo llevamos ahí.
import { useEffect, useRef } from 'react';
import { ArrowRight, Lock, X } from 'lucide-react';
import { TIPOS_LECCION } from '../../lib/lecciones';
import './aula.css';

const MAX_VISIBLES = 6;

export default function AvisoFaltantes({ titulo, pendientes = [], onIr, onCerrar, icono = Lock, texto, children }) {
  const Icono = icono;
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

  const visibles = pendientes.slice(0, MAX_VISIBLES);
  const resto = pendientes.length - visibles.length;
  const cuantas = pendientes.length === 1 ? 'Te falta 1 lección' : `Te faltan ${pendientes.length} lecciones`;

  return (
    <div className="aviso-marcar-fondo" onClick={onCerrar}>
      <div className="aviso-marcar aviso-faltantes" role="dialog" aria-modal="true" aria-labelledby="aviso-faltantes-titulo" aria-describedby="aviso-faltantes-texto" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="aviso-marcar-cerrar" onClick={onCerrar} aria-label="Cerrar"><X size={18} /></button>
        <Icono size={28} className="aviso-marcar-icono" aria-hidden="true" />
        <h2 id="aviso-faltantes-titulo">{titulo}</h2>
        <p id="aviso-faltantes-texto">
          {texto || (pendientes.length
            ? `${cuantas} por completar. Ábrela, termínala y márcala como completada:`
            : 'Termina y marca como completadas las lecciones anteriores.')}
        </p>
        {visibles.length > 0 && (
          <ol className="aviso-faltantes-lista">
            {visibles.map((l, i) => (
              <li key={l.id}>
                <button
                  ref={i === 0 ? principalRef : undefined}
                  type="button"
                  className="aviso-faltantes-item"
                  onClick={() => onIr(l.id)}
                >
                  <span>
                    <strong>{l.titulo}</strong>
                    <small>{TIPOS_LECCION[l.tipo] || 'Lección'}</small>
                  </span>
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        )}
        {resto > 0 && <p className="aviso-faltantes-resto">Y {resto} más.</p>}
        {children}
        <div className="aviso-marcar-acciones">
          <button ref={visibles.length ? undefined : principalRef} type="button" className="aviso-marcar-btn" onClick={onCerrar}>Entendido</button>
        </div>
      </div>
    </div>
  );
}
