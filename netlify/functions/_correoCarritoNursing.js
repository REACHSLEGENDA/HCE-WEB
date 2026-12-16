// Carrito abandonado de ECMO Nursing Care (16 dic 2026, Dra. Trejo): diseño de
// la plantilla de Brevo que eligió Jen (cabecera con la foto de Nursing, botón
// rojo, tarjeta gris de beneficios, botón verde de WhatsApp, pie azul oscuro)
// con su texto ("Nursing Carrito Abandonado.docx").
//
// Lo usan dos lados, para que sean idénticos:
//   - cobros-seguimiento.js (portal): con el nombre real del alumno.
//   - scripts/correo-carrito-nursing.mjs: genera el HTML para pegar en Brevo,
//     con {{ contact.FIRSTNAME }} en lugar del nombre.
//
// El texto promete "20% de descuento + 3 meses sin intereses": debe coincidir
// con lo que cobra la página de inscripción de Nursing.

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const ENLACE_CARRITO_NURSING = 'https://healthcareexp.com/inscripciones-ecmo-nursing?utm_source=brevo&utm_medium=email&utm_campaign=carrito_abandonado_ecmo_nursing';
export const VISTA_PREVIA_CARRITO_NURSING = 'Completa tu registro y asegura tu lugar con descuento';
const WHATSAPP = 'https://wa.me/525659271906';
const IMAGEN = 'https://raw.githubusercontent.com/HCEDEV/imagenes/refs/heads/main/nursing.png';

export const asuntoCarritoNursing = (nombre) => (nombre
  ? `${nombre}, estás a un solo paso de ECMO Nursing Care`
  : 'Estás a un solo paso de ECMO Nursing Care');

const BENEFICIOS = [
  ['Criterio clínico en cabecera:', 'Protocolos prácticos de monitoreo, prevención y resolución de complicaciones en ECMO.'],
  ['100% a tu ritmo (24/7):', 'Clases grabadas disponibles en cualquier momento para adaptarse a tus turnos hospitalarios.'],
  ['Respaldo internacional:', 'Formación diseñada e impartida por referentes clínicos en soporte vital extracorpóreo.'],
];

/**
 * HTML completo del correo. `nombre` va tal cual (se escapa); sin nombre, el
 * saludo queda "Hola,". Para Brevo se pasa '{{ contact.FIRSTNAME }}'.
 */
export function htmlCarritoNursing({ nombre = '', enlace = ENLACE_CARRITO_NURSING } = {}) {
  const saludo = nombre
    ? `Hola <strong>${esc(nombre)}</strong>,`
    : 'Hola,';
  const beneficios = BENEFICIOS.map(([titulo, texto], i) => `
                              <p style="margin:${i === BENEFICIOS.length - 1 ? '0' : '0 0 6px'};line-height:1.6;mso-line-height-alt:160%;color:#475569;font-size:14px;">&bull; <strong>${esc(titulo)}</strong> ${esc(texto)}</p>`).join('');
  // Relleno invisible tras la vista previa: evita que el cliente de correo
  // complete el resumen con el texto del cuerpo.
  const relleno = '&nbsp;&zwnj;'.repeat(60);
  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ECMO Nursing Care - Retoma tu inscripción</title>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;display=swap" />
    <style>
      * { font-family: 'Inter', Arial, sans-serif; }
      a { text-decoration: none !important; color: inherit; }
      .btn-table { margin: 0 auto !important; }
      .main-btn { display: inline-block !important; text-align: center !important; box-sizing: border-box !important; }
      @media only screen and (max-width: 600px) {
        .email-wrapper  { padding: 12px 8px !important; }
        .email-card     { border-radius: 12px !important; }
        /* En celular el logo de la foto queda a la derecha: el texto no pasa por encima. */
        .header-cell    { padding: 28px 150px 24px 20px !important; }
        .header-title   { font-size: 22px !important; }
        .body-cell      { padding: 24px 16px 24px !important; }
        .data-card-cell { padding: 16px 14px !important; }
        .footer-cell    { padding: 22px 16px !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;">
    <div style="display:none;max-height:0;max-width:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#f1f5f9;opacity:0;">${esc(VISTA_PREVIA_CARRITO_NURSING)}${relleno}</div>
    <table style="background:#f1f5f9;padding:32px 16px;" width="100%" cellspacing="0" cellpadding="0" class="email-wrapper">
      <tbody>
        <tr>
          <td>
            <table style="max-width:600px;border-radius:16px;overflow:hidden;margin:0 auto;" width="100%" cellspacing="0" cellpadding="0" class="email-card">
              <tbody>
                <tr>
                  <td style="background:#0c2146 url('${IMAGEN}') no-repeat right center / cover;padding:50px 40px;text-align:left;height:160px;vertical-align:middle;" class="header-cell">
                    <p style="margin:0;text-transform:uppercase;letter-spacing:2px;text-align:left;color:#e31837;font-size:13px;font-weight:700;">¡Retoma tu inscripción!</p>
                    <h1 style="margin:4px 0 0;text-align:left;color:#ffffff;font-size:28px;font-weight:700;font-family:Outfit, Inter, Arial, sans-serif;" class="header-title">ECMO Nursing Care</h1>
                  </td>
                </tr>
                <tr>
                  <td style="background:#ffffff;padding:40px 40px 36px;text-align:left;" class="body-cell">
                    <p style="margin:0 0 16px;line-height:1.7;mso-line-height-alt:170%;color:#1e293b;font-size:16px;">${saludo}</p>
                    <p style="margin:0 0 14px;line-height:1.75;mso-line-height-alt:175%;color:#334155;font-size:15px;">Notamos que iniciaste tu registro para el <strong>ECMO Nursing Care Course</strong>, pero el pago quedó pendiente. Sabemos que entre guardias y turnos en la UCI es fácil interrumpir el proceso, por eso guardamos tu lugar para que lo retomes sin empezar desde cero.</p>
                    <p style="margin:0 0 28px;line-height:1.75;mso-line-height-alt:175%;color:#334155;font-size:15px;">Al completar tu <strong>inscripción hoy, obtienes 20% de descuento + 3 meses sin intereses.</strong> Asegura tu lugar en este curso de alta especialización y domina el cuidado y monitorización clínica del paciente bajo soporte vital extracorpóreo.</p>
                    <table style="margin:0 0 28px;" width="100%" cellspacing="0" cellpadding="0">
                      <tbody>
                        <tr>
                          <td>
                            <table cellspacing="0" cellpadding="0" class="btn-table" align="center">
                              <tbody>
                                <tr>
                                  <td style="background:#e31837;border-radius:100px;text-align:center;">
                                    <a href="${esc(enlace)}" class="main-btn" style="display:inline-block;padding:14px 44px;font-size:15px;font-weight:700;color:#ffffff;border-radius:100px;text-decoration:none;">RETOMAR INSCRIPCIÓN</a>
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    <table style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin:0 0 28px;" width="100%" cellspacing="0" cellpadding="0">
                      <tbody>
                        <tr>
                          <td style="padding:22px 24px;" class="data-card-cell">
                            <p style="margin:0 0 14px;text-transform:uppercase;letter-spacing:0.1em;color:#e31837;font-size:11px;font-weight:700;">Asegura tu lugar y obtén</p>${beneficios}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    <p style="margin:0 0 16px;line-height:1.75;mso-line-height-alt:175%;text-align:center;color:#334155;font-size:15px;">¿Tienes dudas o necesitas asistencia con tu proceso de pago?<br />Escríbenos y lo resolvemos en minutos:</p>
                    <table style="margin:0 0 28px;" width="100%" cellspacing="0" cellpadding="0">
                      <tbody>
                        <tr>
                          <td>
                            <table cellspacing="0" cellpadding="0" class="btn-table" align="center">
                              <tbody>
                                <tr>
                                  <td style="background:#25d366;border-radius:100px;text-align:center;">
                                    <a href="${WHATSAPP}" class="main-btn" style="display:inline-block;padding:13px 36px;font-size:14px;font-weight:700;color:#ffffff;border-radius:100px;text-decoration:none;">&#9993; WhatsApp 56 5927 1906</a>
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    <p style="margin:0;line-height:1.6;mso-line-height-alt:160%;color:#334155;font-size:15px;">Nos vemos en el aula,<br /><strong>Equipo de Admisiones · HCE</strong></p>
                  </td>
                </tr>
                <tr>
                  <td style="background:#0f172a;padding:28px 40px;text-align:center;" class="footer-cell">
                    <p style="margin:0 0 6px;"><span style="color:rgba(255,255,255,0.5);font-size:13px;">Healthcare Training Experience · </span><a href="mailto:academia@healthcareexp.com" style="color:rgba(255,255,255,0.5);font-size:13px;text-decoration:none;">academia@healthcareexp.com</a></p>
                    <p style="margin:0;"><a href="https://healthcareexp.com" target="_blank" style="color:#ffffff;font-size:12px;text-decoration:none;">www.healthcareexp.com</a></p>
                  </td>
                </tr>
              </tbody>
            </table>
          </td>
        </tr>
      </tbody>
    </table>
  </body>
</html>
`;
}

/** Asunto y HTML para el envío del portal (nombre real del alumno). */
export function correoCarritoNursing({ nombre = '', enlace = ENLACE_CARRITO_NURSING } = {}) {
  return { asunto: asuntoCarritoNursing(nombre), html: htmlCarritoNursing({ nombre, enlace }) };
}
