// Anterior / Siguiente del aula. Arriba va una barra compacta (con el título
// de la siguiente lección) y al final de la lección una grande y clara.
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import './aula.css';

export default function NavegacionLecciones({
  variante = 'abajo', anterior, siguiente, siguienteBloqueada, avisoBloqueada, onAnterior, onSiguiente, accionFinal = null,
}) {
  const arriba = variante === 'arriba';

  const botonAnterior = (
    <button
      type="button"
      className="aula-nav-btn aula-nav-btn--anterior"
      disabled={!anterior}
      onClick={onAnterior}
      aria-label={arriba ? (anterior ? `Lección anterior: ${anterior.titulo}` : 'Lección anterior') : undefined}
    >
      <ChevronLeft size={arriba ? 18 : 22} aria-hidden="true" />
      <span className="aula-nav-texto">
        <small>Anterior</small>
        {!arriba && <strong>{anterior ? anterior.titulo : 'Es la primera lección'}</strong>}
      </span>
    </button>
  );

  let botonSiguiente;
  if (siguiente) {
    botonSiguiente = (
      <button
        type="button"
        className={`aula-nav-btn aula-nav-btn--siguiente${siguienteBloqueada ? ' aula-nav-btn--bloqueada' : ''}`}
        aria-disabled={siguienteBloqueada ? 'true' : undefined}
        title={siguienteBloqueada ? avisoBloqueada : undefined}
        onClick={onSiguiente}
      >
        <span className="aula-nav-texto">
          <small>{siguienteBloqueada ? 'Siguiente · bloqueada' : arriba ? 'Siguiente' : 'Siguiente lección'}</small>
          <strong>{siguiente.titulo}</strong>
        </span>
        {siguienteBloqueada ? <Lock size={arriba ? 16 : 20} aria-hidden="true" /> : <ChevronRight size={arriba ? 18 : 22} aria-hidden="true" />}
      </button>
    );
  } else if (arriba) {
    botonSiguiente = <span className="aula-nav-ultima">Última lección</span>;
  } else {
    botonSiguiente = (
      <div className="aula-nav-final">
        <small>Última lección</small>
        {accionFinal}
      </div>
    );
  }

  return (
    <nav className={`aula-nav-lecciones aula-nav-lecciones--${variante}`} aria-label={arriba ? 'Cambiar de lección (arriba)' : 'Cambiar de lección'}>
      {botonAnterior}
      {botonSiguiente}
    </nav>
  );
}
