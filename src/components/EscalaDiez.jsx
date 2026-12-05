import React from 'react';
import { etiquetasEscala10 } from '../lib/evaluacionesBase';
import './EscalaDiez.css';

// Escala del 0 al 10 (tipo NPS) de exámenes y encuestas: 11 botones en una
// fila (dos filas si no caben, como en celular) con las etiquetas de los
// extremos debajo. Son radios nativos: Tab entra al grupo y las flechas
// cambian el número. La usan el alumno (EvaluacionLeccion) y la vista previa
// del administrador (VistaAlumnoEvaluacion).

const NUMEROS = Array.from({ length: 11 }, (_, n) => n);

export default function EscalaDiez({ nombre, valor, opciones, onElegir, etiqueta }) {
  const [cero, diez] = etiquetasEscala10(opciones);
  return (
    <div className="escala10">
      <div className="escala10-numeros" role="radiogroup" aria-label={etiqueta}>
        {NUMEROS.map((n) => {
          const elegida = valor === n;
          const extremo = n === 0 ? cero : n === 10 ? diez : '';
          return (
            <label key={n} className={elegida ? 'elegida' : ''}>
              <input
                type="radio"
                name={nombre}
                value={n}
                checked={elegida}
                onChange={() => onElegir(n)}
                aria-label={extremo ? `${n}, ${extremo}` : String(n)}
              />
              <span aria-hidden="true">{n}</span>
            </label>
          );
        })}
      </div>
      {(cero || diez) && (
        // Los radios del 0 y el 10 ya dicen su etiqueta al lector de pantalla.
        <div className="escala10-extremos" aria-hidden="true">
          <span>{cero ? `0 = ${cero}` : ''}</span>
          <span>{diez ? `10 = ${diez}` : ''}</span>
        </div>
      )}
    </div>
  );
}
