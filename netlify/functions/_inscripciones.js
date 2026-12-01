// Lógica compartida de inscripciones a cursos del portal.
//
// La usan dos caminos que tienen que terminar exactamente igual: la función
// que confirma el pago cuando el alumno regresa de Stripe, y el webhook que
// Stripe manda por su cuenta aunque el alumno haya cerrado la pestaña. Con
// cualquiera de los dos basta; si llegan los dos, el segundo no duplica nada.

import { notificar } from './_notificaciones.js';
import { cuentaHabilitada, accesoVigente } from './_supabase.js';
import { enviarBienvenida, cursoDePrograma } from './_correoBienvenida.js';

/**
 * La frase del correo de "inscrito" según si el curso ya se le abrió:
 * cuenta en revisión, curso por generación que abre con su grupo, o abierto.
 * Si no se puede saber, una frase neutra: el correo no debe prometer de más.
 */
export async function textoAcceso(userId, courseId) {
  try {
    const { habilitada } = await cuentaHabilitada(userId, { exigirAprobacion: true });
    if (!habilitada) {
      return 'Tu lugar quedó apartado. En cuanto activemos tu cuenta y te asignemos tu grupo, tu curso se abrirá y te avisaremos por correo.';
    }
    const acceso = await accesoVigente(userId, courseId);
    if (acceso.porGrupo) {
      return 'Tu lugar quedó apartado. Te asignaremos a tu grupo y el curso se abrirá en su fecha de inicio; te avisaremos por correo.';
    }
    return 'El contenido ya está disponible en tu portal para que puedas comenzar tu formación y avanzar a tu propio ritmo.';
  } catch (err) {
    console.error('No se pudo revisar el acceso para el aviso:', err.message);
    return 'Encontrarás el curso en tu portal.';
  }
}

// Debe coincidir con el tipo de cambio que anuncian las páginas de inscripción.
export const USD_RATE = 18;

// Marca que distingue un cobro de curso del portal de los demás cobros que
// pasan por la misma cuenta de Stripe (París, Nursing, simulador).
export const TIPO_COBRO = 'curso_portal';

export function importeEnMoneda(precioMXN, moneda) {
  // En dólares se cobra el dólar entero hacia arriba, igual que en los
  // formularios de inscripción, para que lo que se ve sea lo que se paga.
  return moneda === 'usd' ? Math.ceil(precioMXN / USD_RATE) : precioMXN;
}

export async function inscribir(db, { userId, courseId, origen, stripeSessionId = null, monto = null, moneda = null, avisar = true }) {
  const { data: previa } = await db
    .from('inscripciones')
    .select('id')
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .maybeSingle();

  const { error } = await db.from('inscripciones').upsert(
    [{
      user_id: userId,
      course_id: courseId,
      origen,
      stripe_session_id: stripeSessionId,
      monto,
      moneda,
    }],
    // Si ya estaba inscrito se deja la fila original: conserva de dónde vino.
    { onConflict: 'user_id,course_id', ignoreDuplicates: true }
  );

  if (error) throw new Error(error.message);

  // Si había pedido entrar ("solicitud de inscripción"), ya no queda pendiente:
  // se da por aprobada al inscribirlo por cualquier vía (lista, grupo, pago…).
  // Sin la tabla (migración pendiente) no pasa nada.
  await db.from('solicitudes_inscripcion')
    .update({ estado: 'aprobada', resuelta_en: new Date().toISOString() })
    .eq('user_id', userId).eq('course_id', courseId).eq('estado', 'pendiente')
    .then(() => {}, () => {});

  // Aviso "inscrito a un curso", solo la primera vez. Al activar una cuenta
  // no se manda: el correo de cuenta activada ya lista sus cursos.
  if (!previa && avisar) {
    // Si el curso tiene su correo de bienvenida activo, ese sale primero y
    // reemplaza al correo general: enviarBienvenida da el aviso general por
    // mandado a este alumno, así notificar() solo deja el aviso en la
    // campanita (y los avisos para administradores, si hay). Si la
    // bienvenida falla, el correo general sale como siempre.
    await bienvenidaAlInscribir(db, { userId, courseId });
    const acceso = await textoAcceso(userId, courseId);
    await notificar(db, 'inscrito_curso', {
      userId, courseId, clave: `inscripcion:${courseId}`, variables: { acceso },
    });
  }
  return { nueva: !previa };
}

// Nunca lanza error: un fallo del correo no debe impedir la inscripción.
async function bienvenidaAlInscribir(db, { userId, courseId }) {
  try {
    return await enviarBienvenida(db, { courseId, userIds: [userId], soloActivo: true, origen: 'inscripcion' });
  } catch (err) {
    console.error('Correo de bienvenida al inscribir:', err.message);
    return { enviados: 0, error: err.message };
  }
}

/**
 * Programas que se cobran fuera del portal (ECMO Nursing): quien paga queda
 * inscrito en el curso marcado para ese programa en su correo de bienvenida
 * (Editar curso -> Alumnos -> Correo de bienvenida) y recibe ese correo.
 *   - con cuenta en el portal: se inscribe (y la bienvenida sale al inscribir);
 *   - sin cuenta: queda pre-inscrito (entra solo al registrarse con ese correo,
 *     ver portal-register.js) y la bienvenida sale ya, con los pasos para
 *     crear su cuenta. Al registrarse no se repite.
 * Si ningún curso está marcado para el programa, no hace nada. Nunca lanza
 * error: el registro del pago sigue aunque esto falle.
 */
export async function inscribirPorPago(db, { programa, email, nombre = '' }) {
  try {
    const correo = String(email || '').trim().toLowerCase();
    if (!correo) return { inscrito: false, motivo: 'sin-correo' };
    const courseId = await cursoDePrograma(db, programa);
    if (!courseId) return { inscrito: false, motivo: 'sin-curso' };

    // eq y no ilike: en ilike el "_" de un correo es comodín.
    const { data: perfiles } = await db.from('profiles').select('id').eq('email', correo).limit(1);
    const perfil = perfiles?.[0];
    if (perfil?.id) {
      await inscribir(db, { userId: perfil.id, courseId, origen: 'pago' });
      return { inscrito: true, courseId };
    }
    const { error } = await db.from('preinscripciones').upsert(
      [{ email: correo, course_id: courseId }],
      { onConflict: 'email,course_id', ignoreDuplicates: true },
    );
    if (error) console.error('Pre-inscripción por pago:', error.message);
    const r = await enviarBienvenida(db, { courseId, emails: [{ email: correo, nombre }], origen: 'pago' });
    return { inscrito: false, preinscrito: !error, courseId, bienvenida: r };
  } catch (err) {
    console.error('Inscripción por pago', programa, err.message);
    return { inscrito: false, error: err.message };
  }
}

// Un cobro solo inscribe si de verdad está pagado y es de este curso. Sirve
// igual para la sesión que llega en el webhook que para la que se consulta a
// Stripe al volver del pago.
export function sesionPagaCurso(session) {
  return (
    session?.metadata?.tipo === TIPO_COBRO &&
    session.payment_status === 'paid' &&
    session.metadata.user_id &&
    session.metadata.course_id
  );
}

export async function inscribirDesdeSesion(db, session) {
  if (!sesionPagaCurso(session)) return false;

  await inscribir(db, {
    userId: session.metadata.user_id,
    courseId: Number(session.metadata.course_id),
    origen: 'pago',
    stripeSessionId: session.id,
    monto: session.amount_total != null ? session.amount_total / 100 : null,
    moneda: session.currency || null,
  });

  return true;
}
