// Mensajes del portal con formato (mismo formato que las lecciones; ver
// src/components/TextoLeccion.jsx). En una lectura las líneas seguidas forman
// un párrafo; en un mensaje cada línea cuenta ("Saludos,\nEquipo HCE"). Esto
// separa cada línea con una línea en blanco, salvo dentro de una lista, para
// que TextoLeccion la dibuje como párrafo propio. El correo hace lo mismo
// (netlify/functions/_formatoCorreo.js).

const ES_LISTA = /^\s*(?:[-*]|\d+[.)])\s+/;

export function conSaltosDeLinea(texto) {
  const lineas = String(texto || '').replace(/\r\n/g, '\n').split('\n');
  const salida = [];
  lineas.forEach((linea, i) => {
    salida.push(linea);
    const siguiente = lineas[i + 1];
    if (siguiente === undefined || !linea.trim() || !siguiente.trim()) return;
    if (ES_LISTA.test(linea) && ES_LISTA.test(siguiente)) return;
    salida.push('');
  });
  return salida.join('\n');
}

/** Texto sin marcas de formato, para el extracto de la bandeja. */
export function sinFormato(texto) {
  return String(texto || '')
    .replace(/\{\/?(?:rojo|azul|verde|naranja|morado)\}/g, '')
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^\s*(?:#{1,2}\s+|[-*]\s+|\d+[.)]\s+)/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}
