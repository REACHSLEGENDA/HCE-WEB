// Texto con formato (el mismo de las lecciones y los mensajes del portal) a
// HTML para un correo. Formato: # Título, ## Subtítulo, - viñeta, 1. lista,
// **negritas**, *cursiva*, [texto](https://…), direcciones sueltas y
// {rojo}…{/rojo} (azul, verde, naranja, morado). Todo se escapa: nada de lo que
// escriba el administrador se interpreta como HTML.
//
// En los mensajes cada línea es su propio párrafo (una firma "Saludos,\nEquipo
// HCE" no se junta en una sola línea), igual que en el portal
// (src/lib/mensajeFormato.js).

const COLORES = { rojo: '#c81e1e', azul: '#2563eb', verde: '#15803d', naranja: '#c2410c', morado: '#7e22ce' };
const COLOR = '(?:rojo|azul|verde|naranja|morado)';
const PATRON = new RegExp([
  String.raw`\{(${COLOR})\}([\s\S]*?)\{\/\1\}`,
  String.raw`\{(${COLOR})\}([\s\S]*?)\{\/${COLOR}\}`,
  String.raw`\*\*([^*]+)\*\*`,
  String.raw`\*([^*]+)\*`,
  String.raw`\[([^\]]+)\]\(([^)\s]+)\)`,
  String.raw`https?:\/\/[^\s<>(){}]+`,
  String.raw`\{(\/?)(${COLOR})\}`,
].join('|'), 'g');

const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ENLACE = 'color:#0ea5e9;text-decoration:underline;font-weight:600;';

function enLinea(texto, enEnlace = false) {
  let salida = '';
  const patron = new RegExp(PATRON.source, 'g');
  let ultimo = 0;
  let m;
  while ((m = patron.exec(texto)) !== null) {
    salida += escapar(texto.slice(ultimo, m.index));
    const token = m[0];
    ultimo = m.index + token.length;
    if (m[1] || m[3]) {
      const color = m[1] || m[3];
      salida += `<span style="color:${COLORES[color]};">${enLinea(m[1] ? m[2] : m[4], enEnlace)}</span>`;
    } else if (m[10]) {
      // Marca sin pareja: la apertura pinta hasta el final; el cierre se quita.
      if (!m[9]) {
        salida += `<span style="color:${COLORES[m[10]]};">${enLinea(texto.slice(ultimo), enEnlace)}</span>`;
        ultimo = texto.length;
        break;
      }
    } else if (m[5] !== undefined) {
      salida += `<strong>${enLinea(m[5], enEnlace)}</strong>`;
    } else if (m[6] !== undefined) {
      salida += `<em>${enLinea(m[6], enEnlace)}</em>`;
    } else if (enEnlace) {
      salida += escapar(m[7] !== undefined ? m[7] : token);
    } else if (m[7] !== undefined) {
      salida += /^https?:\/\//i.test(m[8])
        ? `<a href="${escapar(m[8])}" style="${ENLACE}">${enLinea(m[7], true)}</a>`
        : escapar(m[7]);
    } else {
      const url = token.replace(/[.,;:!?]+$/, '');
      salida += `<a href="${escapar(url)}" style="${ENLACE}">${escapar(url)}</a>${escapar(token.slice(url.length))}`;
    }
  }
  return salida + escapar(texto.slice(ultimo));
}

const P = 'margin:0 0 14px;line-height:1.7;color:#334155;font-size:15px;';

/** HTML de correo para un texto con formato. Cada línea es un párrafo. */
export function formatoAHtmlCorreo(texto) {
  const lineas = String(texto || '').replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let lista = null;
  const cerrar = () => {
    if (lista) html += `<${lista.tipo} style="margin:0 0 14px;padding-left:22px;color:#334155;font-size:15px;line-height:1.7;">${lista.items.join('')}</${lista.tipo}>`;
    lista = null;
  };
  for (const cruda of lineas) {
    const l = cruda.trim();
    if (!l) { cerrar(); continue; }
    const vineta = l.match(/^[-*]\s+(.*)$/);
    const numero = l.match(/^\d+[.)]\s+(.*)$/);
    if (vineta || numero) {
      const tipo = vineta ? 'ul' : 'ol';
      if (!lista || lista.tipo !== tipo) { cerrar(); lista = { tipo, items: [] }; }
      lista.items.push(`<li style="margin:0 0 4px;">${enLinea((vineta || numero)[1])}</li>`);
      continue;
    }
    cerrar();
    if (l.startsWith('## ')) html += `<h3 style="margin:18px 0 8px;font-size:16px;color:#0f172a;">${enLinea(l.slice(3))}</h3>`;
    else if (l.startsWith('# ')) html += `<h2 style="margin:20px 0 10px;font-size:19px;color:#0f172a;">${enLinea(l.slice(2))}</h2>`;
    else html += `<p style="${P}">${enLinea(l)}</p>`;
  }
  cerrar();
  return html;
}
