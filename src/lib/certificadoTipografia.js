// Tipografía del nombre del alumno en el certificado.
//
// La elige el admin en Cursos -> Editar -> Certificado -> "Nombre del alumno"
// y se guarda en courses.certificado_fuente / _color / _peso
// (supabase/certificado-tipografia.sql). La usan la vista previa del editor y
// dibujarCertificado (src/lib/certificados.js), que pinta el nombre en un
// canvas: ahí la fuente tiene que estar CARGADA antes de dibujar o el canvas
// usa la de respaldo sin avisar.

/**
 * Tipografías elegibles. `google`: familia y pesos para la hoja de Google
 * Fonts (null = fuente del sistema). `soloNormal`: la fuente no trae negrita
 * (una caligráfica engrosada a la fuerza se ve mal), así que siempre va normal.
 */
export const FUENTES_CERTIFICADO = [
  { familia: 'Georgia', etiqueta: 'Georgia (clásica)', respaldo: 'serif', google: null },
  { familia: 'Playfair Display', etiqueta: 'Playfair Display (elegante)', respaldo: 'serif', google: 'Playfair+Display:wght@400;700' },
  { familia: 'Cormorant Garamond', etiqueta: 'Cormorant Garamond (fina)', respaldo: 'serif', google: 'Cormorant+Garamond:wght@400;700' },
  { familia: 'Lora', etiqueta: 'Lora (serif suave)', respaldo: 'serif', google: 'Lora:wght@400;700' },
  { familia: 'Libre Baskerville', etiqueta: 'Libre Baskerville (tradicional)', respaldo: 'serif', google: 'Libre+Baskerville:wght@400;700' },
  { familia: 'Cinzel', etiqueta: 'Cinzel (mayúsculas romanas)', respaldo: 'serif', google: 'Cinzel:wght@400;700' },
  { familia: 'Montserrat', etiqueta: 'Montserrat (moderna)', respaldo: 'sans-serif', google: 'Montserrat:wght@400;700' },
  { familia: 'Great Vibes', etiqueta: 'Great Vibes (caligráfica)', respaldo: 'cursive', google: 'Great+Vibes', soloNormal: true },
];

export const COLORES_SUGERIDOS = [
  { valor: '#1B2B3C', nombre: 'Azul marino' },
  { valor: '#000000', nombre: 'Negro' },
  { valor: '#B08D57', nombre: 'Dorado' },
  { valor: '#005FE6', nombre: 'Azul HCE' },
];

/** Lo de siempre: Georgia, negrita, azul marino. */
export const ESTILO_NOMBRE_POR_DEFECTO = { fuente: 'Georgia', color: '#1B2B3C', peso: 'bold' };

/** Hoja de Google Fonts con todas las familias (solo se descargan las que se usan). */
export const URL_FUENTES_CERTIFICADO = `https://fonts.googleapis.com/css2?${FUENTES_CERTIFICADO
  .filter((f) => f.google)
  .map((f) => `family=${f.google}`)
  .join('&')}&display=swap`;

const ID_HOJA = 'hce-fuentes-certificado';

/** "#abc" o "#AABBCC" → "#AABBCC"; cualquier otra cosa → null. */
export function colorHex(valor) {
  const texto = String(valor ?? '').trim();
  if (/^#[0-9a-f]{6}$/i.test(texto)) return texto.toUpperCase();
  const corto = texto.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i);
  return corto ? `#${corto[1]}${corto[1]}${corto[2]}${corto[2]}${corto[3]}${corto[3]}`.toUpperCase() : null;
}

/** La tipografía del catálogo con ese nombre (sin importar mayúsculas), o Georgia. */
export function fuenteDe(familia) {
  const buscada = String(familia ?? '').trim().toLowerCase();
  return FUENTES_CERTIFICADO.find((f) => f.familia.toLowerCase() === buscada) || FUENTES_CERTIFICADO[0];
}

/**
 * Estilo del nombre a partir de un curso (`certificado_fuente`, `_color`,
 * `_peso`). Lo que falte o no sea válido toma el valor de siempre, así un
 * curso sin la migración se dibuja igual que antes.
 */
export function estiloNombreCertificado(curso) {
  const fuente = fuenteDe(curso?.certificado_fuente || ESTILO_NOMBRE_POR_DEFECTO.fuente);
  const pesoPedido = ['normal', 'bold'].includes(curso?.certificado_peso) ? curso.certificado_peso : ESTILO_NOMBRE_POR_DEFECTO.peso;
  return {
    fuente,
    familia: fuente.familia,
    color: colorHex(curso?.certificado_color) || ESTILO_NOMBRE_POR_DEFECTO.color,
    peso: fuente.soloNormal ? 'normal' : pesoPedido,
    // Para CSS y para ctx.font: la familia entre comillas y su respaldo.
    cssFamilia: `"${fuente.familia}", ${fuente.respaldo}`,
  };
}

/**
 * Las tres columnas tal como se guardan en `courses` (null = estilo de
 * siempre). Solo valores que el portal sabe dibujar; el SQL los exige igual.
 */
export function columnasTipografia(curso) {
  const familia = String(curso?.certificado_fuente ?? '').trim();
  return {
    certificado_fuente: familia ? fuenteDe(familia).familia : null,
    certificado_color: colorHex(curso?.certificado_color),
    certificado_peso: ['normal', 'bold'].includes(curso?.certificado_peso) ? curso.certificado_peso : null,
  };
}

/** ¿El error de Supabase es porque aún no existen las columnas (falta el SQL)? */
export const faltanColumnasTipografia = (error) => Boolean(error && (
  ['42703', 'PGRST204'].includes(error.code) || /certificado_(fuente|color|peso)/.test(error.message || '')
));

export const AVISO_FALTA_SQL_TIPOGRAFIA = 'El curso se guardó, pero la letra y el color del nombre en el certificado no: falta correr supabase/certificado-tipografia.sql en Supabase.';

/** Valor de `ctx.font` para el nombre: "bold 40px \"Lora\", serif". */
export const fuenteCanvas = (estilo, tam) => `${estilo.peso} ${tam}px ${estilo.cssFamilia}`;

/** Espera una promesa como mucho `ms`; si se pasa, resuelve con `siVence`. */
function conLimite(promesa, ms, siVence = null) {
  let reloj;
  return Promise.race([
    Promise.resolve(promesa).finally(() => clearTimeout(reloj)),
    new Promise((resolve) => { reloj = setTimeout(() => resolve(siVence), ms); }),
  ]);
}

let hojaCargando = null;

/**
 * Pone (una sola vez) la hoja de Google Fonts en el documento. Resuelve true
 * cuando cargó y false si falló (sin red, bloqueada); nunca rechaza.
 */
export function asegurarHojaFuentes(doc = typeof document === 'undefined' ? null : document) {
  if (!doc?.head) return Promise.resolve(false);
  const existente = doc.getElementById(ID_HOJA);
  // `sheet` existe cuando la hoja ya cargó (aunque la haya puesto otra copia
  // del módulo, p. ej. tras recargar en desarrollo).
  if (existente && (existente.dataset.estado === 'lista' || existente.sheet)) {
    existente.dataset.estado = 'lista';
    return Promise.resolve(true);
  }
  if (hojaCargando && existente) return hojaCargando;

  const link = existente || doc.createElement('link');
  hojaCargando = new Promise((resolve) => {
    link.addEventListener('load', () => { link.dataset.estado = 'lista'; resolve(true); }, { once: true });
    link.addEventListener('error', () => {
      // Se quita para que el siguiente intento la vuelva a pedir.
      link.remove();
      hojaCargando = null;
      resolve(false);
    }, { once: true });
  });
  if (!existente) {
    link.id = ID_HOJA;
    link.rel = 'stylesheet';
    link.href = URL_FUENTES_CERTIFICADO;
    doc.head.appendChild(link);
  }
  return hojaCargando;
}

/**
 * Carga la tipografía del estilo antes de dibujar en canvas. Devuelve true si
 * quedó lista (o es del sistema) y false si no se pudo: en ese caso el canvas
 * usa la de respaldo (serif / sans-serif / cursive) y el certificado sale de
 * todos modos. `espera` es el máximo por paso, para no colgar la descarga.
 */
export async function cargarFuenteCertificado(estilo, tam = 40, texto = '', { espera = 5000 } = {}) {
  if (!estilo?.fuente?.google) return true;
  const fuentes = typeof document === 'undefined' ? null : document.fonts;
  if (!fuentes?.load) return false;
  try {
    if (!(await conLimite(asegurarHojaFuentes(), espera, false))) return false;
    // Con el texto, el navegador baja también los caracteres con acento o ñ.
    // load() devuelve las caras que cargó: vacío = la familia no se encontró.
    // (document.fonts.check no sirve aquí: con una familia desconocida dice true.)
    const caras = await conLimite(fuentes.load(`${estilo.peso} ${tam}px "${estilo.familia}"`, texto || 'Nombre del Alumno'), espera, null);
    return Array.isArray(caras) && caras.length > 0;
  } catch {
    return false;
  }
}
