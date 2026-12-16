// Datos del ECMO Nursing Care Course en un solo lugar: los usan la página de
// inscripción, las preguntas frecuentes, el SEO (src/data/seo.js) y llms.txt.
// El cobro lo decide el servidor (netlify/functions/create-nursing-checkout.js),
// que tiene su propio interruptor BUEN_FIN: si cambias el precio aquí, cámbialo
// también allá y en public/llms.txt (texto fijo).

export const NURSING = {
  edicion: '3.ª edición',
  inicio: '2027-02-22',
  inicioTexto: '22 de febrero de 2027',
  // Precio Buen Fin (13 nov 2026, sin fecha de fin).
  buenFin: false, // terminó el 27 nov 2026
  regular: { mxn: 5000, usd: 250 },
  promo: { mxn: 4000, usd: 200 },
  // Black Friday automático (sin código): 10% y meses sin intereses en pesos.
  // Debe coincidir con la promoción 'blackfriday26' de netlify/functions/_promos.js.
  blackFriday: {
    desde: '2026-11-27T00:00:00-06:00',
    hasta: '2026-12-02T23:59:59-06:00',
    porcentaje: 0.10,
    precio: { mxn: 4500, usd: 225 },
    poster: '/promos/black-friday-nursing.webp',
  },
  // 20% automático para todos + 3 meses sin intereses en pesos (16 dic 2026,
  // Dra. Trejo). Debe coincidir con la promoción 'nursingdic26' de
  // netlify/functions/_promos.js, que es la que cobra.
  diciembre: {
    desde: '2026-12-16T00:00:00-06:00',
    hasta: '2027-02-21T23:59:59-06:00',
    porcentaje: 0.20,
    precio: { mxn: 4000, usd: 200 },
  },
  simMxn: 3500,
  inscripcion: '/inscripciones-ecmo-nursing',
};

/** Black Friday vigente ahora (null fuera de fechas). */
export const blackFridayNursing = (ahora = new Date()) => {
  const bf = NURSING.blackFriday;
  return bf && ahora >= new Date(bf.desde) && ahora <= new Date(bf.hasta) ? bf : null;
};

/** 20% de diciembre vigente ahora (null fuera de fechas). */
export const descuentoNursing = (ahora = new Date()) => {
  const d = NURSING.diciembre;
  return d && ahora >= new Date(d.desde) && ahora <= new Date(d.hasta) ? d : null;
};

/**
 * Promoción automática que se ve en la página, con sus textos. Black Friday
 * gana si coincidieran (no coinciden en fechas).
 */
export const promoNursing = (ahora = new Date()) => {
  const bf = blackFridayNursing(ahora);
  if (bf) return { ...bf, insignia: 'BLACK FRIDAY · 10% MENOS + 3 MESES SIN INTERESES', nota: 'Black Friday −10%' };
  const d = descuentoNursing(ahora);
  if (d) return { ...d, insignia: '20% DE DESCUENTO + 3 MESES SIN INTERESES', nota: 'Descuento −20%' };
  return null;
};

export const precioNursing = (ahora = new Date()) => {
  if (NURSING.buenFin) return NURSING.promo;
  return promoNursing(ahora)?.precio || NURSING.regular;
};

const dinero = (n) => n.toLocaleString('es-MX');
const textoPrecio = () => {
  const p = precioNursing();
  if (blackFridayNursing()) {
    return `Con el descuento de Black Friday (hasta el 2 de diciembre) cuesta ${dinero(p.mxn)} MXN o USD ${p.usd}, con 3 meses sin intereses en pesos (precio regular: ${dinero(NURSING.regular.mxn)} MXN o USD ${NURSING.regular.usd}).`;
  }
  if (descuentoNursing()) {
    return `Con el 20% de descuento cuesta $${dinero(p.mxn)} MXN o USD ${p.usd}, con 3 meses sin intereses con tarjeta en pesos (precio regular: $${dinero(NURSING.regular.mxn)} MXN o USD ${NURSING.regular.usd}).`;
  }
  return NURSING.buenFin
    ? `Con el precio Buen Fin cuesta $${dinero(p.mxn)} MXN o USD ${p.usd} (precio regular: $${dinero(NURSING.regular.mxn)} MXN o USD ${NURSING.regular.usd}).`
    : `Cuesta $${dinero(p.mxn)} MXN o USD ${p.usd}.`;
};

// Preguntas frecuentes en texto plano (las que agrega la página y las que lee
// Google en el JSON-LD FAQPage). Solo datos confirmados en el sitio.
export const FAQ_NURSING_TEXTO = [
  {
    pregunta: '¿Cuándo inicia la 3.ª edición del ECMO Nursing Care Course?',
    respuesta: `La fase virtual inicia el ${NURSING.inicioTexto} y dura 2 meses, con clases sincrónicas (en vivo) y asincrónicas (a tu ritmo). La fase práctica presencial de simulación se anuncia por separado.`,
  },
  {
    pregunta: '¿Cuánto cuesta el ECMO Nursing Care Course?',
    respuesta: `${textoPrecio()} Puedes agregar el simulador ECMO SIM por 4 meses por $${dinero(NURSING.simMxn)} MXN.`,
  },
  {
    pregunta: '¿Puedo pagar en dólares desde otro país?',
    respuesta: 'Sí. Al inscribirte eliges pesos (MXN) o dólares (USD) y pagas en línea con tarjeta de crédito o débito. En pesos también puedes pagar en efectivo en OXXO. Si prefieres transferencia, escríbenos por WhatsApp.',
  },
  {
    pregunta: '¿Las clases quedan grabadas?',
    respuesta: 'Sí. En la fase virtual tienes acceso 24/7 a las clases grabadas, a la literatura científica y a las guías de ELSO en la plataforma de HCE, además de las sesiones en vivo con los profesores.',
  },
  {
    pregunta: '¿Quiénes son los profesores?',
    respuesta: 'Un claustro de 19 expertos en ECMO de Latinoamérica y España: enfermeras y enfermeros especialistas en cuidados intensivos y perfusionistas clínicos que trabajan con pacientes en ECMO.',
  },
  {
    pregunta: '¿Necesito haber trabajado con ECMO antes?',
    respuesta: 'No es indispensable. Se pide título o cédula de enfermería (o equivalente) y experiencia en áreas críticas, intermedias, urgencias o quirófano. El curso parte de las bases del circuito hasta el manejo de emergencias.',
  },
  {
    pregunta: '¿Qué documento recibo al terminar?',
    respuesta: 'Al aprobar todas las evaluaciones recibes la certificación de Healthcare Training Experience con aval de la FLECI (Federación Latinoamericana de Enfermería de Cuidados Intensivos), con folio verificable en healthcareexp.com/verificar.',
  },
  {
    pregunta: '¿Emiten factura?',
    respuesta: 'Sí, factura CFDI 4.0. Se solicita en healthcareexp.com/facturacion; tu recibo de pago trae un botón con los datos ya llenos.',
  },
];
