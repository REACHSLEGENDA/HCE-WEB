// Presentación de HCE: navegación por diapositivas (flechas, rueda, deslizar,
// botones, índice y #número en la dirección), tubo de progreso, cifras que
// cuentan, galería con recuadros, sedes, visor de fotos, profundidad con el mouse,
// pantalla completa y PDF.
(() => {
  'use strict';

  const body = document.body;
  const diapos = [...document.querySelectorAll('.diapo')];
  const total = diapos.length;
  const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $actual = document.querySelector('[data-actual]');
  document.querySelector('[data-total]').textContent = String(total);
  const tuboSangre = document.querySelector('.tubo-sangre');
  const btnAnterior = document.querySelector('.controles [data-anterior]');
  const btnSiguiente = document.querySelector('.controles [data-siguiente]');
  let actual = -1;
  let bloqueado = false;

  // Orden de entrada de cada elemento y de cada línea de título.
  diapos.forEach((d) => {
    d.querySelectorAll('[data-e]').forEach((el, i) => el.style.setProperty('--i', String(i)));
    d.querySelectorAll('.titulo').forEach((t) => t.querySelectorAll('.l > span').forEach((s, i) => s.style.setProperty('--li', String(i))));
    d.querySelectorAll('[data-prof]').forEach((el) => el.style.setProperty('--p', el.dataset.prof));
  });

  // El cambio de venosa a arterial queda en la diapositiva con data-oxigenador.
  const iOxi = diapos.findIndex((d) => d.hasAttribute('data-oxigenador'));
  tuboSangre.style.setProperty('--corte', `${((iOxi >= 0 ? iOxi : total / 2) / (total - 1)) * 100}%`);

  // ---- Ir a una diapositiva -------------------------------------------------
  function ir(n, { historial = true } = {}) {
    n = Math.max(0, Math.min(total - 1, n));
    if (n === actual) return;
    const previa = diapos[actual];
    body.classList.toggle('atras', n < actual);
    if (previa) {
      previa.classList.remove('activa');
      previa.classList.add('saliendo');
      previa.setAttribute('aria-hidden', 'true');
      previa.inert = true;
      setTimeout(() => previa.classList.remove('saliendo'), 1200);
    }
    const nueva = diapos[n];
    nueva.classList.remove('saliendo');
    nueva.classList.add('activa');
    nueva.removeAttribute('aria-hidden');
    nueva.inert = false;
    nueva.scrollTop = 0;
    actual = n;

    // Fuera de la portada se quita el telón y aparecen los controles.
    if (n > 0) body.classList.remove('intro');
    body.classList.add('listo');
    body.classList.toggle('tono-claro', nueva.classList.contains('diapo-clara'));
    $actual.textContent = String(n + 1);
    tuboSangre.style.setProperty('--avance', `${(n / (total - 1)) * 100}%`);
    btnAnterior.disabled = n === 0;
    btnSiguiente.disabled = n === total - 1;
    if (historial) history.replaceState(null, '', n ? `#${n + 1}` : location.pathname);
    marcarIndice();

    if (nueva.querySelector('[data-contar]')) contar(nueva);
  }
  const siguiente = () => ir(actual + 1);
  const anterior = () => ir(actual - 1);

  // Un paso a la vez: evita que la rueda del touchpad salte varias.
  const conPausa = (fn) => () => {
    if (bloqueado) return;
    bloqueado = true;
    fn();
    setTimeout(() => { bloqueado = false; }, 850);
  };

  document.querySelectorAll('[data-siguiente]').forEach((b) => b.addEventListener('click', siguiente));
  // En la portada, un clic en cualquier parte empieza la presentación.
  diapos[0].addEventListener('click', (e) => {
    if (e.target.closest('a, [data-siguiente]') || actual !== 0) return;
    siguiente();
  });
  btnAnterior.addEventListener('click', anterior);
  // data-ir="4": botón que lleva a esa diapositiva (mapa del brochure de cursos).
  document.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => ir(Number(b.dataset.ir) - 1)));

  // data-acordeon: fila de bloques donde solo uno está abierto (clic o ratón encima).
  document.querySelectorAll('[data-acordeon]').forEach((fila) => {
    const bloques = [...fila.children];
    const abrir = (bloque) => bloques.forEach((b) => {
      b.classList.toggle('desplegado', b === bloque);
      b.querySelector('button').setAttribute('aria-expanded', String(b === bloque));
    });
    bloques.forEach((b) => {
      b.querySelector('button').addEventListener('click', () => abrir(b));
      if (window.matchMedia('(hover: hover)').matches) b.addEventListener('mouseenter', () => abrir(b));
    });
  });

  // ---- Teclado --------------------------------------------------------------
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!document.querySelector('.indice').hidden || document.querySelector('.visor').open) return;
    const t = e.target;
    if (t.closest('.ruta, .tira') && ['ArrowLeft', 'ArrowRight'].includes(e.key) && t.matches('button')) return;
    if (['ArrowRight', 'PageDown'].includes(e.key) || (e.key === ' ' && !t.matches('button, a'))) { e.preventDefault(); siguiente(); }
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); anterior(); }
    else if (e.key === 'Home') { e.preventDefault(); ir(0); }
    else if (e.key === 'End') { e.preventDefault(); ir(total - 1); }
  });

  // ---- Rueda: avanza solo si la diapositiva no tiene más que mostrar --------
  const pasoRueda = { siguiente: conPausa(siguiente), anterior: conPausa(anterior) };
  window.addEventListener('wheel', (e) => {
    if (!document.querySelector('.indice').hidden) return;
    const d = diapos[actual];
    const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(delta) < 18) return;
    const puedeBajar = d.scrollTop + d.clientHeight < d.scrollHeight - 2;
    const puedeSubir = d.scrollTop > 2;
    if (delta > 0 && !puedeBajar) pasoRueda.siguiente();
    else if (delta < 0 && !puedeSubir) pasoRueda.anterior();
  }, { passive: true });

  // ---- Deslizar en el celular (solo gestos horizontales) --------------------
  let toque = null;
  window.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || e.target.closest('.tira')) { toque = null; return; }
    toque = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  window.addEventListener('touchend', (e) => {
    if (!toque) return;
    const dx = e.changedTouches[0].clientX - toque.x;
    const dy = e.changedTouches[0].clientY - toque.y;
    toque = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    if (dx < 0) siguiente(); else anterior();
  }, { passive: true });

  // ---- Índice ---------------------------------------------------------------
  const indice = document.querySelector('.indice');
  const lista = indice.querySelector('.indice-lista');
  const btnIndice = document.querySelector('[data-abrir-indice]');
  diapos.forEach((d, i) => {
    d.setAttribute('aria-label', `${i + 1} de ${total}: ${d.dataset.titulo}`);
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = d.dataset.titulo;
    b.addEventListener('click', () => { cerrarIndice(); ir(i); });
    li.append(b);
    lista.append(li);
  });
  function marcarIndice() {
    lista.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-current', String(i === actual)));
  }
  function abrirIndice() {
    indice.hidden = false;
    btnIndice.setAttribute('aria-expanded', 'true');
    (lista.querySelector('[aria-current="true"]') || lista.querySelector('button'))?.focus();
  }
  function cerrarIndice() {
    indice.hidden = true;
    btnIndice.setAttribute('aria-expanded', 'false');
    btnIndice.focus();
  }
  btnIndice.addEventListener('click', () => (indice.hidden ? abrirIndice() : cerrarIndice()));
  indice.querySelector('[data-cerrar-indice]').addEventListener('click', cerrarIndice);
  indice.addEventListener('click', (e) => { if (e.target === indice) cerrarIndice(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !indice.hidden) cerrarIndice(); });

  // ---- Pantalla completa y PDF ----------------------------------------------
  const btnPantalla = document.querySelector('[data-pantalla-completa]');
  if (!document.documentElement.requestFullscreen) btnPantalla.hidden = true;
  btnPantalla.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => {
    btnPantalla.textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa';
  });
  // "Descargar PDF" baja el PDF ya hecho (HCE-Presentacion.pdf: una hoja
  // horizontal por diapositiva, tomada a 1920x1080). Imprimir desde el
  // navegador lo dejaba vertical, con el diseño de celular y sin fondos.
  // Si cambia el brochure, hay que volver a generar el PDF (CONTINUACION-CODEX.md).
  document.querySelectorAll('[data-imprimir]').forEach((b) => b.addEventListener('click', () => {
    const a = document.createElement('a');
    // Cada brochure indica su PDF en data-imprimir; el de ECMO es el de siempre.
    a.href = b.dataset.imprimir || '/brochure/HCE-Presentacion.pdf';
    a.download = a.href.split('/').pop();
    document.body.appendChild(a);
    a.click();
    a.remove();
  }));

  // ---- Cifras que cuentan ---------------------------------------------------
  function contar(diapo) {
    diapo.querySelectorAll('[data-contar]').forEach((el, i) => {
      const meta = Number(el.dataset.contar);
      if (reducido) { el.textContent = String(meta); return; }
      const inicio = performance.now() + 450 + i * 120;
      const dura = 1500;
      el.textContent = '0';
      const paso = (ahora) => {
        const t = Math.min(1, Math.max(0, (ahora - inicio) / dura));
        el.textContent = String(Math.round(meta * (1 - (1 - t) ** 3)));
        if (t < 1) requestAnimationFrame(paso);
      };
      requestAnimationFrame(paso);
    });
  }

  // ---- Galería: un recuadro por foto; cambia solo al elegirlo ---------------
  // Con data-nombre en el cuadro, el recuadro lleva ese texto debajo.
  document.querySelectorAll('.diapo-galeria').forEach((d) => {
    const cuadros = [...d.querySelectorAll('.cuadro')];
    const menu = document.createElement('div');
    menu.className = 'galeria-menu';
    menu.setAttribute('role', 'group');
    menu.setAttribute('aria-label', 'Elegir foto');
    menu.classList.toggle('con-nombre', cuadros.some((c) => c.dataset.nombre));
    cuadros.forEach((c, i) => {
      const foto = c.querySelector('.cuadro-foto');
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(i === 0));
      const mini = document.createElement('img');
      mini.src = foto.getAttribute('src');
      mini.alt = c.dataset.nombre ? '' : foto.alt;
      b.append(mini);
      if (c.dataset.nombre) {
        const nombre = document.createElement('span');
        nombre.textContent = c.dataset.nombre;
        b.append(nombre);
      }
      b.addEventListener('click', () => {
        cuadros.forEach((x) => x.classList.toggle('activo', x === c));
        menu.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      });
      menu.append(b);
    });
    d.querySelector('.galeria-texto').append(menu);
  });

  // ---- Vitrinas: pantallas reales que se cambian solas o con los botones ---
  // Puede haber varias en la página (portal, CNADOT…): cada una con sus botones.
  document.querySelectorAll('.vitrina').forEach((vitrina) => {
    const pantallas = [...vitrina.querySelectorAll('.pantalla')];
    const botonesPantalla = [...vitrina.querySelectorAll('.vitrina-botones button')];
    const diapoPortal = vitrina.closest('.diapo');
    let relojPortal = null;
    function verPantalla(nombre) {
      pantallas.forEach((p) => p.classList.toggle('activa', p.dataset.pantalla === nombre));
      botonesPantalla.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ver === nombre)));
    }
    botonesPantalla.forEach((b) => b.addEventListener('click', () => {
      // Quien elige una pantalla la quiere ver: se detiene el cambio automático.
      clearInterval(relojPortal);
      relojPortal = null;
      verPantalla(b.dataset.ver);
    }));
    if (diapoPortal && !reducido && pantallas.length > 1) {
      new MutationObserver(() => {
        const activa = diapoPortal.classList.contains('activa');
        if (activa && !relojPortal) {
          relojPortal = setInterval(() => {
            const i = pantallas.findIndex((p) => p.classList.contains('activa'));
            verPantalla(pantallas[(i + 1) % pantallas.length].dataset.pantalla);
          }, 3800);
        } else if (!activa && relojPortal) {
          clearInterval(relojPortal);
          relojPortal = null;
        }
      }).observe(diapoPortal, { attributes: true, attributeFilter: ['class'] });
    }
  });

  // ---- Sedes ----------------------------------------------------------------
  const botonesSede = [...document.querySelectorAll('.ruta button')];
  botonesSede.forEach((boton) => boton.addEventListener('click', () => {
    botonesSede.forEach((b) => b.setAttribute('aria-pressed', String(b === boton)));
    document.querySelectorAll('.sede').forEach((s) => { s.hidden = s.dataset.sede !== boton.dataset.sede; });
  }));

  // ---- Visor de fotos -------------------------------------------------------
  const visor = document.querySelector('.visor');
  const visorImg = visor.querySelector('img');
  const visorPie = visor.querySelector('.visor-pie');
  document.querySelectorAll('.foto').forEach((foto) => foto.addEventListener('click', () => {
    const img = foto.querySelector('img');
    visorImg.src = img.currentSrc || img.src;
    visorImg.alt = img.alt;
    visorPie.textContent = img.alt;
    if (typeof visor.showModal === 'function') visor.showModal();
  }));
  visor.querySelector('.visor-cerrar').addEventListener('click', () => visor.close());
  visor.addEventListener('click', (e) => { if (e.target === visor) visor.close(); });

  // ---- Profundidad con el mouse ---------------------------------------------
  if (!reducido && window.matchMedia('(hover: hover)').matches) {
    let pendiente = false;
    window.addEventListener('pointermove', (e) => {
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(() => {
        pendiente = false;
        body.style.setProperty('--mx', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
        body.style.setProperty('--my', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
      });
    });
  }

  // ---- Arranque: telón, firma y la diapositiva de la dirección --------------
  diapos.forEach((d) => { d.inert = true; d.setAttribute('aria-hidden', 'true'); });
  const desdeHash = Number(location.hash.slice(1)) - 1;
  ir(Number.isInteger(desdeHash) && desdeHash > 0 ? desdeHash : 0, { historial: false });
  // Al venir de /universos (o con #2, #3…) se entra sin el telón: sin espera.
  if (/^#([2-9]|\d\d)$/.test(location.hash)) body.classList.add('sin-telon');
  requestAnimationFrame(() => requestAnimationFrame(() => body.classList.add('abierto')));
  // En la portada los controles aparecen cuando termina la firma.
  if (actual === 0) {
    body.classList.remove('listo');
    setTimeout(() => body.classList.add('listo'), reducido ? 0 : 4600);
  }
})();
