// Correo de bienvenida por curso (ver supabase/correo-bienvenida.sql).
//
// Reemplaza al correo que se armaba a mano en Brevo para cada entrenamiento
// (p. ej. entregables/bolivia/correo-hospital-obrero.html): "Acceso al Campus
// Virtual", título y sede, saludo, bienvenida, fechas y sede, "¿Qué sigue para
// ti?" con los pasos para entrar al portal, botón y contacto. La directora lo
// edita en Editar curso -> Alumnos -> Correo de bienvenida.
//
// Sale de dos formas:
//   - solo, al inscribir a alguien nuevo si está activo (_inscripciones.js);
//   - a mano, desde la lista de inscritos (correo-bienvenida.js).
// Cada persona lo recibe una sola vez por curso (correos_bienvenida_enviados),
// salvo que el administrador pida mandarlo otra vez.

import { enviarCorreoLote, isConfigured as brevoListo } from './_brevo.js';
import { plantillaHce } from './_notificaciones.js';
import { formatoAHtmlCorreo } from './_formatoCorreo.js';
import { CORREO_ACADEMIA } from './_admins.js';

export const NOMBRE_REMITENTE = 'Academia HCE';
const PORTAL = 'https://healthcareexp.com';
export const ENLACE_ENTRAR = `${PORTAL}/login`;
const WHATSAPP = '+52 56 5927 1906';
const WHATSAPP_ENLACE = 'https://wa.me/525659271906';
export const SALUDO_GENERAL = 'Estimado(a) Profesional de la Salud:';
// Lo que llena Brevo para cada destinatario (messageVersions -> params).
const MARCA_SALUDO = '{{ params.SALUDO }}';

// Campos que edita el administrador y su largo máximo (un error de dedo no
// debe guardar un libro entero).
export const CAMPOS = {
  asunto: 200,
  titulo: 200,
  sede: 200,
  fechas: 1000,
  mensaje: 6000,
  pasos: 6000,
  boton_texto: 60,
};

const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Brevo interpreta {{ … }} y {% … %} como su propio lenguaje de plantillas:
// si el texto del administrador los trae, el envío fallaría. Se separan.
const sinMarcasBrevo = (t) => String(t ?? '').replace(/\{(?=[{%])/g, '{ ').replace(/([}%])\}/g, '$1 }');

/** Los campos tal como se guardan: recortados, con su largo máximo y sin marcas de Brevo. */
export function limpiarCampos(campos = {}) {
  const limpio = {};
  for (const [campo, maximo] of Object.entries(CAMPOS)) {
    limpio[campo] = sinMarcasBrevo(String(campos[campo] ?? '').replace(/\r\n/g, '\n').trim()).slice(0, maximo);
  }
  return limpio;
}

/**
 * Lo que dice el correo cuando un campo queda vacío. Se muestra también como
 * ejemplo en el panel, así la directora ve qué saldrá sin escribir nada.
 */
export function camposPorDefecto({ curso = '', titulo = '', sede = '' } = {}) {
  const nombre = String(titulo || curso || 'tu curso').trim();
  const lugar = String(sede || '').trim();
  return {
    asunto: `Tu acceso al Campus Virtual HCE: ${nombre}`,
    titulo: nombre,
    sede: '',
    fechas: '',
    mensaje: `Te damos la más cordial bienvenida a **${nombre}** de Healthcare Training Experience (HCE)${lugar ? `, que se realizará en **${lugar}**` : ''}.\n`
      + 'Nos entusiasma contar con tu participación en esta experiencia de formación de alto nivel.',
    pasos: `1. Entra a ${ENLACE_ENTRAR} desde tu celular o tu computadora.\n`
      + '2. Si es tu primera vez, toca **Crear cuenta** y regístrate con **este mismo correo**. Si ya tienes cuenta, solo inicia sesión.\n'
      + '3. Si te acabas de registrar, confirma tu correo con el enlace que te llegará (revisa spam o promociones).\n'
      + `4. Entra a **Mis cursos** y abre **${nombre}**. Ahí encontrarás tu material.`,
    boton_texto: 'Ir al Campus Virtual',
  };
}

/** Los campos guardados con los valores por omisión en los que están vacíos. */
export function valoresEfectivos(campos = {}, curso = '') {
  const limpio = limpiarCampos(campos);
  const base = camposPorDefecto({ curso, titulo: limpio.titulo, sede: limpio.sede });
  return Object.fromEntries(Object.keys(CAMPOS).map((c) => [c, limpio[c] || base[c]]));
}

/** "Estimado(a) Ana López:" con nombre; sin nombre, el saludo general. */
export function saludoPara(nombre) {
  const limpio = String(nombre || '').replace(/\s+/g, ' ').trim();
  return escapar(limpio ? `Estimado(a) ${limpio}:` : SALUDO_GENERAL);
}

const franjaHce = '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 26px;"><tr>'
  + '<td width="34%" height="5" style="background-color:#0ecbe3;font-size:0;line-height:0;">&nbsp;</td>'
  + '<td width="22%" height="5" style="background-color:#009eba;font-size:0;line-height:0;">&nbsp;</td>'
  + '<td width="16%" height="5" style="background-color:#05b805;font-size:0;line-height:0;">&nbsp;</td>'
  + '<td width="28%" height="5" style="background-color:#ff8800;font-size:0;line-height:0;">&nbsp;</td>'
  + '</tr></table>';

function recuadroFechas(fechas, sede) {
  if (!fechas && !sede) return '';
  const titulo = fechas && sede
    ? 'Fechas y sede del entrenamiento presencial'
    : fechas ? 'Fechas importantes' : 'Sede del entrenamiento presencial';
  const sedeHtml = sede ? `<p style="margin:0;line-height:1.7;color:#1e3a4a;font-size:15px;">Sede: <strong>${escapar(sede)}</strong></p>` : '';
  return '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:6px 0 22px;background-color:#eef7fa;border-radius:12px;"><tr>'
    + '<td style="padding:18px 20px;font-size:15px;line-height:24px;color:#1e3a4a;">'
    + `<p style="margin:0 0 6px;font-size:16px;font-weight:bold;color:#0f172a;">${titulo}</p>`
    + (fechas ? formatoAHtmlCorreo(fechas).replace(/margin:0 0 14px;/g, 'margin:0 0 4px;') : '')
    + sedeHtml
    + '</td></tr></table>';
}

const avisoMismoCorreo = '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px;background-color:#fff4e5;border-left:4px solid #ff8800;border-radius:8px;"><tr>'
  + '<td style="padding:14px 16px;font-size:14px;line-height:22px;color:#5b3a00;"><strong>Importante:</strong> entra al portal con <strong>este mismo correo</strong>, el que recibió este mensaje. Con él te damos acceso a tu curso.</td>'
  + '</tr></table>';

const ayuda = `<p style="margin:4px 0 0;text-align:center;font-size:13px;line-height:20px;color:#64748b;">O escribe: <a href="${ENLACE_ENTRAR}" style="color:#007c99;text-decoration:underline;">healthcareexp.com/login</a></p>`
  + '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:28px 0 0;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;"><tr>'
  + '<td style="padding:18px 20px;font-size:14px;line-height:22px;color:#334155;">'
  + '<p style="margin:0 0 4px;font-size:17px;line-height:24px;font-weight:bold;color:#0f172a;">¿Necesitas ayuda?</p>'
  + '<p style="margin:0 0 12px;color:#475569;">Escríbenos y te ayudamos a entrar.</p>'
  + `<p style="margin:0 0 8px;"><strong style="color:#0f172a;">WhatsApp:</strong> <a href="${WHATSAPP_ENLACE}" style="color:#007c99;text-decoration:underline;font-weight:bold;">${WHATSAPP}</a></p>`
  + `<p style="margin:0;"><strong style="color:#0f172a;">Correo:</strong> <a href="mailto:${CORREO_ACADEMIA}" style="color:#007c99;text-decoration:underline;font-weight:bold;">${CORREO_ACADEMIA}</a></p>`
  + '</td></tr></table>'
  + '<p style="margin:24px 0 0;font-size:15px;line-height:24px;color:#334155;">¡Te esperamos!<br><strong style="color:#0f172a;">Aprende. Entrena. Transforma.</strong><br>Equipo académico HCE</p>';

/**
 * HTML del correo, con el diseño general de HCE (plantillaHce). El saludo
 * queda como {{ params.SALUDO }} para que Brevo ponga el nombre de cada quien.
 */
export function htmlBienvenida(campos = {}, { curso = '' } = {}) {
  const v = valoresEfectivos(campos, curso);
  const preencabezado = `<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:#ffffff;opacity:0;">Te damos la bienvenida. Así entras a ${escapar(v.titulo)} en el Campus Virtual HCE.</div>`;
  const contenido = preencabezado
    + '<p style="margin:0 0 8px;font-size:12px;line-height:16px;letter-spacing:2px;text-transform:uppercase;color:#007c99;font-weight:bold;">Acceso al Campus Virtual</p>'
    + `<h1 style="margin:0 0 ${v.sede ? 4 : 16}px;font-size:24px;line-height:31px;color:#0f172a;">${escapar(v.titulo)}</h1>`
    + (v.sede ? `<p style="margin:0 0 16px;font-size:15px;color:#475569;">${escapar(v.sede)}</p>` : '')
    + franjaHce
    + `<p style="margin:0 0 14px;font-size:16px;line-height:26px;"><strong style="color:#0f172a;">${MARCA_SALUDO}</strong></p>`
    + formatoAHtmlCorreo(v.mensaje)
    + recuadroFechas(v.fechas, v.sede)
    + '<h2 style="margin:10px 0 10px;font-size:19px;line-height:26px;color:#0f172a;">¿Qué sigue para ti?</h2>'
    + avisoMismoCorreo
    + formatoAHtmlCorreo(v.pasos);
  return plantillaHce(contenido, { boton: v.boton_texto, enlace: ENLACE_ENTRAR, despues: ayuda });
}

/** La vista previa del panel: el mismo HTML con un saludo de ejemplo. */
export function htmlVistaPrevia(campos = {}, { curso = '', nombre = '' } = {}) {
  return htmlBienvenida(campos, { curso }).replace(MARCA_SALUDO, saludoPara(nombre));
}

const esTablaFaltante = (error) => Boolean(error && ['42P01', 'PGRST205', '42703', 'PGRST204'].includes(error.code));

/** La configuración guardada del curso. `faltaTabla` si no se ha corrido el SQL. */
export async function leerConfig(db, courseId) {
  const { data, error } = await db.from('correos_bienvenida').select('*').eq('course_id', Number(courseId)).maybeSingle();
  if (error) {
    if (esTablaFaltante(error)) return { config: null, faltaTabla: true };
    throw new Error(error.message);
  }
  return { config: data || null, faltaTabla: false };
}

/**
 * El curso marcado para un programa que se cobra fuera del portal (p. ej.
 * 'nursing'), si su correo de bienvenida está activo. null si no hay.
 */
export async function cursoDePrograma(db, programa) {
  if (!programa) return null;
  const { data, error } = await db.from('correos_bienvenida').select('course_id')
    .eq('programa', String(programa)).eq('activo', true).maybeSingle();
  if (error) {
    if (!esTablaFaltante(error)) console.error('Bienvenida por programa:', error.message);
    return null;
  }
  return data?.course_id ? Number(data.course_id) : null;
}

export async function tituloCurso(db, courseId) {
  const { data } = await db.from('courses').select('title').eq('id', Number(courseId)).maybeSingle();
  return data?.title || '';
}

const normalizar = (email) => String(email || '').trim().toLowerCase();

// Personas a las que va el correo: { email, nombre, userId }. Los correos
// sueltos (p. ej. quien pagó Nursing) se buscan en los perfiles para tener su
// nombre y su cuenta, si ya la tiene.
async function destinatarios(db, { userIds = [], emails = [] }) {
  const porCorreo = new Map();
  const agregar = (email, nombre, userId) => {
    const correo = normalizar(email);
    if (!correo || !correo.includes('@')) return;
    const previo = porCorreo.get(correo);
    porCorreo.set(correo, { email: correo, nombre: nombre || previo?.nombre || '', userId: userId || previo?.userId || null });
  };

  const ids = [...new Set(userIds.filter(Boolean))];
  let sinCorreo = 0;
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from('profiles').select('id, email, nombre_completo').in('id', ids.slice(i, i + 200));
    if (error) throw new Error(error.message);
    for (const p of data || []) {
      if (p.email) agregar(p.email, p.nombre_completo, p.id);
      else sinCorreo += 1;
    }
  }

  const sueltos = emails
    .map((e) => (typeof e === 'string' ? { email: e } : e || {}))
    .filter((e) => normalizar(e.email));
  const correos = [...new Set(sueltos.map((e) => normalizar(e.email)))];
  const perfiles = new Map();
  for (let i = 0; i < correos.length; i += 200) {
    const { data } = await db.from('profiles').select('id, email, nombre_completo').in('email', correos.slice(i, i + 200));
    (data || []).forEach((p) => perfiles.set(normalizar(p.email), p));
  }
  for (const e of sueltos) {
    const p = perfiles.get(normalizar(e.email));
    agregar(e.email, p?.nombre_completo || e.nombre, p?.id);
  }
  return { personas: [...porCorreo.values()], sinCorreo };
}

/**
 * El aviso general "Inscrito a un curso" (Admin -> Notificaciones) se da por
 * mandado a quien ya recibió la bienvenida, para que no le lleguen dos correos
 * del mismo hecho. Se usa la misma clave que arma notificar() en
 * _notificaciones.js ("inscripcion:<curso>:<alumno>:<alumno>"): notificar ve
 * el envío apartado y no manda el correo, pero sí deja el aviso en la
 * campanita del portal. Las notificaciones para los administradores no se
 * tocan (su clave lleva el id del administrador).
 */
export async function marcarAvisoReemplazado(db, courseId, personas) {
  const conCuenta = personas.filter((p) => p.userId);
  if (!conCuenta.length) return;
  const id = Number(courseId);
  try {
    const { data: avisos, error } = await db.from('notificaciones').select('id')
      .eq('evento', 'inscrito_curso').eq('destinatario', 'alumno').eq('activo', true)
      .or(`course_id.is.null,course_id.eq.${id}`);
    if (error || !avisos?.length) return;
    const filas = avisos.flatMap((n) => conCuenta.map((p) => ({
      notificacion_id: n.id,
      clave: `inscripcion:${id}:${p.userId}:${p.userId}`,
      user_id: p.userId,
      // El historial de Notificaciones lo muestra como enviado: lo que le
      // llegó fue el correo de bienvenida del curso.
      email: `${p.email} (correo de bienvenida del curso)`,
    })));
    const { error: errMarca } = await db.from('notificaciones_enviadas')
      .upsert(filas, { onConflict: 'notificacion_id,clave', ignoreDuplicates: true });
    if (errMarca) console.error('Bienvenida: no se pudo marcar el aviso general:', errMarca.message);
  } catch (err) {
    console.error('Bienvenida: no se pudo marcar el aviso general:', err.message);
  }
}

/**
 * Manda el correo de bienvenida del curso.
 *   courseId    el curso
 *   userIds     alumnos con cuenta
 *   emails      correos sueltos (texto o { email, nombre }), p. ej. quien pagó
 *   forzar      mandarlo aunque ya le haya llegado antes
 *   soloActivo  solo si el curso lo tiene activo (el envío automático)
 *   origen      'inscripcion', 'manual' o 'pago' (queda en el registro)
 * Devuelve { activo, enviados, yaRecibido, sinCorreo, motivo?, error? }. No
 * lanza error por Brevo: quien inscribe nunca debe fallar por el correo.
 */
export async function enviarBienvenida(db, {
  courseId, userIds = [], emails = [], forzar = false, soloActivo = false, origen = 'manual',
} = {}) {
  const id = Number(courseId);
  const resultado = { activo: false, enviados: 0, yaRecibido: 0, sinCorreo: 0 };
  const { config, faltaTabla } = await leerConfig(db, id);
  if (faltaTabla) return { ...resultado, motivo: 'falta-tabla' };
  resultado.activo = Boolean(config?.activo);
  if (soloActivo && !resultado.activo) return { ...resultado, motivo: 'apagado' };
  if (!brevoListo()) return { ...resultado, motivo: 'sin-brevo' };

  const { personas, sinCorreo } = await destinatarios(db, { userIds, emails });
  resultado.sinCorreo = sinCorreo;
  if (!personas.length) return { ...resultado, motivo: 'sin-destinatarios' };

  const curso = await tituloCurso(db, id);
  const ahora = new Date().toISOString();
  const filas = (lista) => lista.map((p) => ({ course_id: id, email: p.email, user_id: p.userId, origen, enviado_en: ahora }));

  // Se aparta el envío antes de mandarlo: si dos inscripciones llegan a la
  // vez (pago y webhook), solo una lo manda.
  let aMandar = personas;
  let yaRecibido = [];
  let registrar = true;
  if (!forzar) {
    const { data, error } = await db.from('correos_bienvenida_enviados')
      .upsert(filas(personas), { onConflict: 'course_id,email', ignoreDuplicates: true })
      .select('email');
    if (error) {
      if (!esTablaFaltante(error)) return { ...resultado, error: error.message };
      registrar = false;
    } else {
      const apartados = new Set((data || []).map((f) => normalizar(f.email)));
      aMandar = personas.filter((p) => apartados.has(p.email));
      yaRecibido = personas.filter((p) => !apartados.has(p.email));
    }
  }

  if (aMandar.length) {
    try {
      await enviarCorreoLote({
        de: CORREO_ACADEMIA,
        nombre: NOMBRE_REMITENTE,
        para: aMandar.map((p) => ({ email: p.email, params: { SALUDO: saludoPara(p.nombre) } })),
        asunto: valoresEfectivos(config || {}, curso).asunto,
        html: htmlBienvenida(config || {}, { curso }),
      });
    } catch (err) {
      console.error('Correo de bienvenida', id, err.message);
      // Se libera lo apartado: que un reintento (a mano) sí lo mande.
      if (!forzar && registrar) {
        await db.from('correos_bienvenida_enviados').delete().eq('course_id', id)
          .in('email', aMandar.map((p) => p.email)).then(() => {}, () => {});
      }
      return { ...resultado, yaRecibido: yaRecibido.length, error: err.message || 'error de Brevo' };
    }
    if (forzar) {
      await db.from('correos_bienvenida_enviados').upsert(filas(aMandar), { onConflict: 'course_id,email' })
        .then(() => {}, () => {});
    }
  }

  await marcarAvisoReemplazado(db, id, [...aMandar, ...yaRecibido]);
  return { ...resultado, enviados: aMandar.length, yaRecibido: yaRecibido.length };
}

/** Prueba al correo de quien la pide, con los campos que está editando. */
export async function enviarPrueba(db, { courseId, campos = {}, email, nombre = '' }) {
  if (!brevoListo()) return { enviados: 0, motivo: 'sin-brevo' };
  const curso = await tituloCurso(db, courseId);
  await enviarCorreoLote({
    de: CORREO_ACADEMIA,
    nombre: NOMBRE_REMITENTE,
    para: [{ email, params: { SALUDO: saludoPara(nombre) } }],
    asunto: `[Prueba] ${valoresEfectivos(campos, curso).asunto}`,
    html: htmlBienvenida(campos, { curso }),
  });
  return { enviados: 1, email };
}
