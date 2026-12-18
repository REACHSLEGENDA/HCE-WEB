// Los 3 universos de HCE: estrellas, entrada del logo y viaje al brochure.
(() => {
  'use strict';
  const body = document.body;
  const raiz = document.documentElement;
  const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const firma = document.querySelector('.firma');
  const enlaces = [...document.querySelectorAll('.universos a')];

  // ---- Estrellas ------------------------------------------------------------
  const lienzo = document.querySelector('.estrellas');
  const ctx = lienzo.getContext('2d');
  let estrellas = [];
  let ancho = 0;
  let alto = 0;
  function medir() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ancho = window.innerWidth;
    alto = window.innerHeight;
    lienzo.width = ancho * dpr;
    lienzo.height = alto * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    estrellas = Array.from({ length: Math.min(260, Math.round((ancho * alto) / 5200)) }, () => ({
      x: Math.random() * ancho, y: Math.random() * alto, z: Math.random() ** 2 * 0.9 + 0.1, f: Math.random() * 6.28,
    }));
    if (reducido) pintar(0);
  }
  function pintar(t) {
    ctx.clearRect(0, 0, ancho, alto);
    ctx.fillStyle = '#dbe9f5';
    estrellas.forEach((e) => {
      ctx.globalAlpha = 0.25 + 0.55 * e.z * (0.75 + 0.25 * Math.sin(t / 1100 + e.f));
      ctx.beginPath();
      ctx.arc((e.x + (t / 1000) * 5 * e.z) % ancho, e.y, 0.4 + e.z * 1.2, 0, 6.2832);
      ctx.fill();
    });
    if (!reducido) requestAnimationFrame(pintar);
  }
  window.addEventListener('resize', medir);
  medir();
  if (!reducido) requestAnimationFrame(pintar);

  // ---- Entrada: logo al centro, sube y aparecen los universos ---------------
  body.classList.add('js');
  const abrir = () => body.classList.add('listo');
  if (reducido || location.hash === '#ver') {
    body.classList.add('directo');
    abrir();
  } else {
    const centro = window.innerHeight / 2 - (firma.offsetTop + firma.offsetHeight / 2);
    body.style.setProperty('--centro', `${Math.round(centro)}px`);
    setTimeout(abrir, 3200);
    // Quien no quiera esperar, toca la pantalla o cualquier tecla.
    window.addEventListener('pointerdown', abrir, { once: true });
    window.addEventListener('keydown', abrir, { once: true });
  }

  // ---- Viaje: el mundo elegido crece hasta cubrir la pantalla ---------------
  enlaces.forEach((a) => {
    a.addEventListener('click', (e) => {
      if (reducido || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      if (body.classList.contains('viaje')) return;
      const r = a.querySelector('.orbe').getBoundingClientRect();
      const mundo = a.querySelector('.mundo');
      mundo.style.setProperty('--vx', `${window.innerWidth / 2 - (r.left + r.width / 2)}px`);
      mundo.style.setProperty('--vy', `${window.innerHeight / 2 - (r.top + r.height / 2)}px`);
      mundo.style.setProperty('--ve', String((Math.hypot(window.innerWidth, window.innerHeight) / r.width) * 1.15));
      a.closest('li').classList.add('elegido');
      body.classList.add('viaje');
      setTimeout(() => { location.href = a.href; }, 220);
    });
  });
  // Al volver con el botón "atrás" la página vuelve a mostrar los tres.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    body.classList.remove('viaje');
    document.querySelectorAll('.elegido').forEach((li) => li.classList.remove('elegido'));
  });

  // ---- Profundidad con el mouse ---------------------------------------------
  if (!reducido && window.matchMedia('(hover: hover)').matches) {
    window.addEventListener('pointermove', (e) => {
      raiz.style.setProperty('--mx', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
      raiz.style.setProperty('--my', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
    }, { passive: true });
  }
})();
