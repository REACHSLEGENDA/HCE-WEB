// Cruce entre HCE y HCE Empresarial (pedido de la Dra. Trejo, 18 dic 2026).
// Al picar el botón, un telón cubre toda la pantalla (también el encabezado):
// negro al entrar a Empresarial, blanco al volver a HCE. Luego se cambia de
// página. Empresarial retira el telón negro cuando su propia entrada ya está
// pintada; el blanco se retira solo. Todo el movimiento es CSS (index.css,
// .telon-cruce): con JavaScript esperando frames, en una pestaña de fondo el
// telón podría quedarse a medias.

export const CLAVE_CRUCE = 'hce-empresarial-cruce';
const ID = 'telon-cruce';
const sinMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export const precargarEmpresarial = () => import('../pages/Empresarial').catch(() => {});

export function retirarTelon() {
  const t = document.getElementById(ID);
  if (!t) return;
  t.classList.add('telon-cruce--sale');
  setTimeout(() => t.remove(), 500);
}

// Clic normal: telón y luego navegar. Ctrl/cmd o rueda: se deja al navegador.
export function cruzar(evento, navigate, ruta, tono) {
  if (evento && (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey || evento.button > 0)) return;
  evento?.preventDefault();
  if (sinMovimiento()) { navigate(ruta); return; }
  document.getElementById(ID)?.remove();
  const t = document.createElement('div');
  t.id = ID;
  t.className = `telon-cruce telon-cruce--${tono}`;
  t.setAttribute('aria-hidden', 'true');
  if (evento?.clientX) { t.style.setProperty('--x', `${evento.clientX}px`); t.style.setProperty('--y', `${evento.clientY}px`); }
  document.body.appendChild(t);
  if (tono === 'oscuro') {
    try { sessionStorage.setItem(CLAVE_CRUCE, '1'); } catch { /* sin sessionStorage */ }
    precargarEmpresarial();
  }
  setTimeout(() => {
    navigate(ruta);
    // El blanco se va solo; el negro lo retira Empresarial (y por si no llega, a los 5 s).
    setTimeout(retirarTelon, tono === 'claro' ? 250 : 5000);
  }, 480);
}
