// Cliente compartido de Brevo para las funciones de Netlify.
// Reemplaza a la integración anterior con Mailchimp (merge fields MMERGE* y tags).

const BREVO_API = 'https://api.brevo.com/v3';

// IDs de las listas en la cuenta de HCE. Cada lista de "Inscritos"/"Compradores"
// dispara su automatización de bienvenida; cada lista de "Carrito abandonado"
// dispara la automatización de recuperación a la hora.
export const LISTS = {
  CARRITO_PARIS:      9,
  CARRITO_NURSING:   10,
  CARRITO_SIM:       11,
  INSCRITOS_PARIS:    8,
  INSCRITOS_NURSING: 12,
  COMPRADORES_SIM:   13,
  PORTAL:            14,
  STEP1_PARIS:       15,
  // Una sola lista para todos los webinars: dispara el flujo "zoom" con la
  // confirmación y el enlace personal de cada quien.
  WEBINARS:          16,
  // Avisos del portal que salen por Brevo (recordatorio de curso y
  // recertificación): una lista, un flujo y una plantilla universal.
  PORTAL_GENERAL:    19,
  ALUMNI_PASS:       20,
};

export const isConfigured = () => Boolean(process.env.BREVO_API_KEY);

async function brevoFetch(path, { method = 'POST', body, signal } = {}) {
  const res = await fetch(`${BREVO_API}${path}`, {
    method,
    headers: {
      'api-key': process.env.BREVO_API_KEY,
      'Content-Type': 'application/json',
      accept: 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });

  // 204 No Content (actualizaciones y altas/bajas de lista) no traen cuerpo.
  const text = res.status === 204 ? '' : await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const detail = data?.message || text || `HTTP ${res.status}`;
    const err = new Error(`Brevo ${res.status} ${path}: ${detail}`);
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }

  return data;
}

// Mapea el payload de los formularios de HCE a los atributos reales de Brevo.
// Los valores vacíos se omiten a propósito: enviarlos borraría el dato que el
// contacto ya tuviera de un registro anterior.
export function buildAttributes({
  nombres, apellidos, telefono, pais, estado,
  grado, profesion, especialidad, institucion, cargo,
} = {}) {
  const attributes = {
    FIRSTNAME:    nombres,
    LASTNAME:     apellidos,
    TELEFONO:     telefono,
    PAIS:         pais,
    ESTADO:       estado,
    PROFESION:    grado || profesion,
    ESPECIALIDAD: especialidad,
    INSTITUCION:  institucion,
    JOB_TITLE:    cargo,
  };

  return Object.fromEntries(
    Object.entries(attributes).filter(([, value]) => value !== undefined && value !== null && value !== '')
  );
}

// Crea el contacto o actualiza sus atributos si ya existe.
// Siempre se llama ANTES de moverlo de lista, para que la automatización
// encuentre los atributos poblados al renderizar el correo.
export async function upsertContact(email, attributes = {}, opciones = {}) {
  return brevoFetch('/contacts', {
    signal: opciones.signal,
    body: { email, attributes, updateEnabled: true },
  });
}

// Añadir a una lista es lo que dispara las automatizaciones.
// Brevo responde 400 —no 200— cuando el contacto YA estaba en la lista, con el
// mensaje "Contact already in list and/or does not exist". Es el caso normal de
// quien vuelve a inscribirse o de una segunda prueba con el mismo correo, y
// tratarlo como error tumbaba la función entera con un 500: el alumno veía
// "Registro completado" y en Brevo no pasaba nada.
//
// El "does not exist" del mensaje no aplica aquí: todos los que llaman a esta
// función hacen upsertContact antes, así que el contacto siempre existe.
//
// Ojo: si ya estaba en la lista, Brevo NO vuelve a disparar la automatización.
// Para repetir una prueba hay que sacar antes al contacto de la lista.
export async function addToList(email, listId, opciones = {}) {
  try {
    return await brevoFetch(`/contacts/lists/${listId}/contacts/add`, {
      signal: opciones.signal,
      body: { emails: [email] },
    });
  } catch (err) {
    if (err.status === 400 && /already in list/i.test(err.message)) return null;
    throw err;
  }
}

// Carrito abandonado: alta del contacto y entrada a la lista de recuperación.
// Se ESPERA antes de responder al navegador (18 dic 2026): antes se lanzaba sin
// esperar y Netlify congelaba la función al responder, así que casi nadie
// llegaba a las listas de carrito y sus automatizaciones de Brevo no arrancaban.
// Con tope de tiempo para que un Brevo lento no retrase el pago; si falla, el
// pago sigue (el carrito de la plataforma, cobros-seguimiento.js, no depende de esto).
export async function registrarCarrito(email, listId, { ms = 4000 } = {}) {
  if (!isConfigured() || !email) return;
  const signal = AbortSignal.timeout(ms);
  await upsertContact(email, {}, { signal });
  await addToList(email, listId, { signal });
}

// Sacar de una lista no es un error si el contacto no estaba en ella:
// pasa siempre que alguien paga sin haber abandonado el carrito antes.
export async function removeFromList(email, listId, opciones = {}) {
  try {
    return await brevoFetch(`/contacts/lists/${listId}/contacts/remove`, {
      signal: opciones.signal,
      body: { emails: [email] },
    });
  } catch (err) {
    if (err.status === 400 || err.status === 404) return null;
    throw err;
  }
}

// Remitente de los correos del portal: CORREO_REMITENTE si está configurado;
// si no, el primer remitente activo que ya tiene la cuenta de Brevo (el mismo
// que usan los flujos). Así no hace falta configurar nada más.
let remitenteEnCache = null;
export async function remitentePorDefecto() {
  const configurado = process.env.CORREO_REMITENTE || process.env.AVISO_REGISTROS_DE;
  if (configurado) return configurado;
  if (remitenteEnCache) return remitenteEnCache;
  try {
    const data = await brevoFetch('/senders', { method: 'GET' });
    const lista = data?.senders || [];
    remitenteEnCache = (lista.find((s) => s.active) || lista[0])?.email || null;
  } catch (err) {
    console.error('No se pudo leer el remitente de Brevo:', err.message);
  }
  return remitenteEnCache;
}

// Correo suelto (transaccional), fuera de las automatizaciones. Sin `de`, usa
// el remitente de la cuenta de Brevo.
export async function enviarCorreo({ de, para, asunto, html, claveIdempotencia, responderA }) {
  const remitente = de || await remitentePorDefecto();
  if (!remitente) throw new Error('La cuenta de Brevo no tiene un remitente verificado.');
  return brevoFetch('/smtp/email', {
    body: {
      sender: { email: remitente, name: 'Portal HCE' },
      to: para.map((email) => ({ email })),
      subject: asunto,
      htmlContent: html,
      ...(responderA ? { replyTo: { email: responderA } } : {}),
      ...(claveIdempotencia ? { headers: { 'Idempotency-Key': claveIdempotencia } } : {}),
    },
  });
}

// El mismo correo a muchas personas, cada una en su propio mensaje (nadie ve a
// los demás). Brevo acepta hasta 2,000 destinatarios por llamada con
// messageVersions; se mandan tandas de 1,000. `nombre` es el nombre visible
// del remitente (p. ej. "Academia HCE"). Si `de` no es un remitente
// verificado en Brevo, se reintenta con el remitente por defecto de la cuenta.
// `para` acepta correos o { email, params }: con params, el html puede usar
// {{ params.NOMBRE }} y Brevo lo llena para cada destinatario.
export async function enviarCorreoLote({ de, nombre = 'Portal HCE', para, asunto, html }) {
  const vistos = new Set();
  const correos = [];
  for (const item of para || []) {
    const email = String((typeof item === 'string' ? item : item?.email) || '').trim().toLowerCase();
    if (!email || vistos.has(email)) continue;
    vistos.add(email);
    correos.push({ email, params: typeof item === 'object' ? item.params : undefined });
  }
  let remitente = de || await remitentePorDefecto();
  if (!remitente) throw new Error('La cuenta de Brevo no tiene un remitente verificado.');
  let enviados = 0;
  for (let i = 0; i < correos.length; i += 1000) {
    const tanda = correos.slice(i, i + 1000);
    const cuerpo = (desde) => ({
      sender: { email: desde, name: nombre },
      subject: asunto,
      htmlContent: html,
      messageVersions: tanda.map(({ email, params }) => (params ? { to: [{ email }], params } : { to: [{ email }] })),
    });
    try {
      await brevoFetch('/smtp/email', { body: cuerpo(remitente) });
    } catch (err) {
      const otro = await remitentePorDefecto();
      if (err.status !== 400 || !otro || otro === remitente) throw err;
      console.error(`Remitente ${remitente} rechazado por Brevo; se usa ${otro}:`, err.message);
      remitente = otro;
      await brevoFetch('/smtp/email', { body: cuerpo(remitente) });
    }
    enviados += tanda.length;
  }
  return { enviados };
}
