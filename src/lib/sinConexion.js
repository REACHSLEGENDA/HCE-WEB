// Materiales guardados en el dispositivo para verlos sin internet (IndexedDB).
// Solo viven en ese navegador; se ven en /classroom/sin-conexion.

const BASE = 'hce-sin-conexion';
const TABLA = 'materiales';

function abrir() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('Este navegador no permite guardar materiales.')); return; }
    const pedido = indexedDB.open(BASE, 1);
    pedido.onupgradeneeded = () => {
      const db = pedido.result;
      if (!db.objectStoreNames.contains(TABLA)) db.createObjectStore(TABLA, { keyPath: 'id' });
    };
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error || new Error('No se pudo abrir el almacenamiento.'));
  });
}

async function operar(modo, accion) {
  const db = await abrir();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(TABLA, modo);
      const pedido = accion(tx.objectStore(TABLA));
      tx.oncomplete = () => resolve(pedido?.result);
      tx.onerror = () => reject(tx.error || new Error('No se pudo guardar.'));
      tx.onabort = () => reject(tx.error || new Error('Sin espacio suficiente en el dispositivo.'));
    });
  } finally {
    db.close();
  }
}

export const idMaterial = (cursoId, leccionId, extra = '') => `${cursoId}:${leccionId}:${extra}`;

/** Guarda un PDF/archivo (desde un enlace) o una lectura (texto HTML). */
export async function guardarMaterial({ id, cursoId, curso, leccionId, titulo, tipo, url = '', texto = '', nombre = '' }) {
  let blob = null;
  if (url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('No se pudo descargar el material.');
    blob = await res.blob();
  }
  const registro = {
    id, cursoId, curso, leccionId, titulo, tipo, nombre: nombre || titulo,
    texto: texto || '', blob, tamano: blob?.size || new Blob([texto || '']).size,
    guardadoEn: new Date().toISOString(),
  };
  await operar('readwrite', (t) => t.put(registro));
  // Pide al navegador que no borre lo guardado cuando falte espacio.
  try { await navigator.storage?.persist?.(); } catch { /* opcional */ }
  return registro;
}

export const listarMateriales = async () => (await operar('readonly', (t) => t.getAll())) || [];
export const borrarMaterial = (id) => operar('readwrite', (t) => t.delete(id));
export const tieneMaterial = async (id) => Boolean(await operar('readonly', (t) => t.get(id)));

// ---- Curso completo ---------------------------------------------------------

/** La lección se puede guardar para verla sin internet: lectura con texto o PDF con archivo. */
export const guardableSinConexion = (leccion) => (leccion?.tipo === 'texto' && !!String(leccion.contenido?.texto || '').trim())
  || (leccion?.tipo === 'pdf' && !!leccion.contenido?.archivo_path);

/** Id del material principal de una lección (el mismo que usa su botón "Guardar sin conexión"). */
export const idMaterialLeccion = (cursoId, leccion) => idMaterial(cursoId, leccion.id, leccion.tipo === 'pdf' ? 'pdf' : 'texto');

/** Ids de las lecciones del curso cuyo material principal ya está en este dispositivo. */
export function leccionesGuardadas(materiales, cursoId, lecciones) {
  const ids = new Set((materiales || []).map((m) => m.id));
  return new Set((lecciones || [])
    .filter((l) => guardableSinConexion(l) && ids.has(idMaterialLeccion(cursoId, l)))
    .map((l) => l.id));
}

/**
 * Guarda, una por una, las lecciones del curso que todavía no están en el
 * dispositivo. `obtenerUrl(leccion)` da el enlace temporal del PDF.
 * `alAvanzar({ hechas, total })` se llama tras cada lección.
 * Devuelve { guardadas: [ids], fallidas: [{ leccion, error }] }.
 */
export async function guardarCursoSinConexion({ cursoId, curso, lecciones, yaGuardadas = new Set(), obtenerUrl, alAvanzar, guardar = guardarMaterial }) {
  const pendientes = (lecciones || []).filter((l) => guardableSinConexion(l) && !yaGuardadas.has(l.id));
  const guardadas = [];
  const fallidas = [];
  for (const [i, l] of pendientes.entries()) {
    try {
      const esPdf = l.tipo === 'pdf';
      await guardar({
        id: idMaterialLeccion(cursoId, l),
        cursoId, curso, leccionId: l.id, titulo: l.titulo,
        tipo: esPdf ? 'pdf' : 'texto',
        url: esPdf ? await obtenerUrl(l) : '',
        texto: esPdf ? '' : l.contenido.texto,
        nombre: esPdf ? `${l.titulo}.pdf` : '',
      });
      guardadas.push(l.id);
    } catch (error) {
      fallidas.push({ leccion: l, error });
      // Sin espacio no tiene caso seguir intentando con las demás.
      if (/espacio|quota/i.test(error?.message || '') || error?.name === 'QuotaExceededError') break;
    }
    alAvanzar?.({ hechas: i + 1, total: pendientes.length });
  }
  return { guardadas, fallidas, total: pendientes.length };
}

export function formatoTamano(bytes) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
