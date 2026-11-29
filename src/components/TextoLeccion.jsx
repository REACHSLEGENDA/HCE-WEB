import React from 'react';
import './TextoLeccion.css';

// Muestra la lectura de una lección (o las instrucciones de una tarea) con un
// formato sencillo, sin interpretar HTML: el texto lo escribe el administrador
// pero se dibuja como texto, así que nada de lo que se pegue ahí puede
// ejecutarse en el navegador del alumno.
//
// Formato que entiende:
//   # Título, ## Subtítulo
//   - viñeta   /   1. lista numerada
//   **negritas**, *cursivas* y [texto del enlace](https://…)
//   Una dirección https://… suelta también se vuelve enlace.
//   {rojo}texto{/rojo} (también azul, verde, naranja, morado): letra de color.
//   Una línea en blanco separa párrafos.

const ENLACE_SEGURO = /^https?:\/\//i;
const COLOR = '(?:rojo|azul|verde|naranja|morado)';

// Un solo recorrido por la línea. El orden importa: a la misma altura gana el
// color, luego negritas, cursiva, enlaces y direcciones sueltas. Todo lo que
// tiene texto por dentro (color, negritas, cursiva, etiqueta del enlace) se
// vuelve a leer, así que el color funciona dentro de negritas y al revés.
//  1-2  {rojo}…{/rojo}           (mismo color al cerrar)
//  3-4  {rojo}…{/azul}           (cierre de otro color: se acepta igual)
//  5    **negritas**
//  6    *cursiva*
//  7-8  [texto](https://…)
//  —    https://… suelta
//  9-10 marca suelta {rojo} o {/rojo} (sin pareja en esta línea)
const PATRON = new RegExp([
  String.raw`\{(${COLOR})\}([\s\S]*?)\{\/\1\}`,
  String.raw`\{(${COLOR})\}([\s\S]*?)\{\/${COLOR}\}`,
  String.raw`\*\*([^*]+)\*\*`,
  String.raw`\*([^*]+)\*`,
  String.raw`\[([^\]]+)\]\(([^)\s]+)\)`,
  String.raw`https?:\/\/[^\s<>(){}]+`,
  String.raw`\{(\/?)(${COLOR})\}`,
].join('|'), 'g');

function enLinea(texto, claveBase, enEnlace = false) {
  const partes = [];
  const patron = new RegExp(PATRON.source, 'g');
  let ultimo = 0;
  let m;
  let i = 0;

  while ((m = patron.exec(texto)) !== null) {
    if (m.index > ultimo) partes.push(texto.slice(ultimo, m.index));
    const token = m[0];
    const clave = `${claveBase}-${i++}`;
    ultimo = m.index + token.length;

    if (m[1] || m[3]) {
      const color = m[1] || m[3];
      partes.push(<span key={clave} className={`tl-color tl-color--${color}`}>{enLinea(m[1] ? m[2] : m[4], clave, enEnlace)}</span>);
    } else if (m[10]) {
      // Marca sin pareja: la apertura pinta hasta el final de la línea y el
      // cierre suelto se quita. Así nunca se ven las llaves en el aula.
      if (!m[9]) {
        partes.push(<span key={clave} className={`tl-color tl-color--${m[10]}`}>{enLinea(texto.slice(ultimo), clave, enEnlace)}</span>);
        ultimo = texto.length;
        break;
      }
    } else if (m[5] !== undefined) {
      partes.push(<strong key={clave}>{enLinea(m[5], clave, enEnlace)}</strong>);
    } else if (m[6] !== undefined) {
      partes.push(<em key={clave}>{enLinea(m[6], clave, enEnlace)}</em>);
    } else if (enEnlace) {
      // Dentro de la etiqueta de un enlace no se anidan otros enlaces.
      partes.push(m[7] !== undefined ? m[7] : token);
    } else if (m[7] !== undefined) {
      const url = m[8];
      partes.push(ENLACE_SEGURO.test(url)
        ? <a key={clave} href={url} target="_blank" rel="noopener noreferrer">{enLinea(m[7], clave, true)}</a>
        : m[7]);
    } else {
      // Dirección suelta: el punto o la coma final no son parte del enlace.
      const url = token.replace(/[.,;:!?]+$/, '');
      partes.push(<a key={clave} href={url} target="_blank" rel="noopener noreferrer">{url}</a>);
      if (url.length < token.length) partes.push(token.slice(url.length));
    }
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo));
  return partes;
}

// El color puede abarcar varias líneas (se seleccionaron dos párrafos o varias
// viñetas): se cierra al final de cada línea y se vuelve a abrir en la
// siguiente. Si la marca quedó antes de la viñeta o del número ("{rojo}- uno")
// se pasa después, para que la lista se siga reconociendo.
const MARCA = new RegExp(String.raw`\{(\/?)(${COLOR})\}`, 'g');
const MARCAS_AL_INICIO = new RegExp(String.raw`^((?:\{${COLOR}\})+)\s*(#{1,2}\s+|[-*]\s+|\d+[.)]\s+)`);

function repartirColores(lineas) {
  let abiertos = [];
  return lineas.map((linea, n) => {
    let l = linea.trim();
    if (!l) return l;
    l = abiertos.map((c) => `{${c}}`).join('') + l;
    l = l.replace(MARCAS_AL_INICIO, '$2$1');
    const pila = [];
    for (const marca of l.matchAll(MARCA)) {
      if (marca[1]) pila.pop();
      else pila.push(marca[2]);
    }
    // Solo se arrastra si más abajo hay un cierre; si no, pinta esta línea.
    const hayCierre = pila.length && lineas.slice(n + 1).some((x) => /\{\/(?:rojo|azul|verde|naranja|morado)\}/.test(x));
    abiertos = hayCierre ? pila : [];
    return abiertos.length ? l + [...abiertos].reverse().map((c) => `{/${c}}`).join('') : l;
  });
}

/**
 * Fuentes al final de una lectura: una por línea. Las ligas se vuelven enlace
 * solas y se puede poner el nombre antes ("ELSO Guidelines https://…").
 */
export function FuentesLeccion({ fuentes }) {
  const lineas = String(fuentes || '').replace(/\r\n/g, '\n').split('\n').map((l) => l.trim().replace(/^[-*]\s+/, '')).filter(Boolean);
  if (!lineas.length) return null;
  return (
    <aside className="fuentes-leccion" aria-label="Fuentes">
      <h4>{lineas.length === 1 ? 'Fuente' : 'Fuentes'}</h4>
      <ul>{lineas.map((l, i) => <li key={i}>{enLinea(l, `f${i}`)}</li>)}</ul>
    </aside>
  );
}

export default function TextoLeccion({ texto }) {
  if (!texto?.trim()) return null;

  const bloques = [];
  let lista = null;

  const cerrarLista = () => {
    if (lista) bloques.push(lista);
    lista = null;
  };

  repartirColores(texto.replace(/\r\n/g, '\n').split('\n')).forEach((l, n) => {

    if (!l) {
      cerrarLista();
      // La línea en blanco cierra el párrafo: lo que siga empieza uno nuevo.
      const previo = bloques[bloques.length - 1];
      if (previo?.tipo === 'p') previo.cerrado = true;
      return;
    }

    const vineta = l.match(/^[-*]\s+(.*)$/);
    const numero = l.match(/^\d+[.)]\s+(.*)$/);
    if (vineta || numero) {
      const tipo = vineta ? 'ul' : 'ol';
      if (!lista || lista.tipo !== tipo) {
        cerrarLista();
        // La numerada empieza en el número escrito: si se separó con líneas en
        // blanco, sigue 2, 3… en lugar de volver a 1.
        lista = { tipo, items: [], clave: `l${n}`, inicio: numero ? Number(l.match(/^(\d+)/)[1]) : 1 };
      }
      lista.items.push(enLinea((vineta || numero)[1], `i${n}`));
      return;
    }

    cerrarLista();
    if (l.startsWith('## ')) bloques.push({ tipo: 'h4', contenido: enLinea(l.slice(3), `h${n}`), clave: `h${n}` });
    else if (l.startsWith('# ')) bloques.push({ tipo: 'h3', contenido: enLinea(l.slice(2), `h${n}`), clave: `h${n}` });
    else {
      // Líneas seguidas forman un mismo párrafo.
      const previo = bloques[bloques.length - 1];
      if (previo?.tipo === 'p' && !previo.cerrado) previo.contenido.push(' ', ...enLinea(l, `p${n}`));
      else bloques.push({ tipo: 'p', contenido: enLinea(l, `p${n}`), clave: `p${n}` });
    }
  });
  cerrarLista();

  return (
    <div className="texto-leccion">
      {bloques.map((b) => {
        if (b.tipo === 'ul' || b.tipo === 'ol') {
          const Lista = b.tipo;
          return <Lista key={b.clave} start={b.tipo === 'ol' && b.inicio > 1 ? b.inicio : undefined}>{b.items.map((it, i) => <li key={i}>{it}</li>)}</Lista>;
        }
        const Etiqueta = b.tipo;
        return <Etiqueta key={b.clave}>{b.contenido}</Etiqueta>;
      })}
    </div>
  );
}
