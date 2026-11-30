// PDF dibujado dentro del aula, página por página, ajustado al ancho de la
// pantalla (con PDF.js). Los navegadores del celular no muestran un PDF dentro
// de la página; así el alumno lo lee ahí mismo, sin abrir otra pantalla.
// Las páginas se dibujan conforme se acercan a la vista, para no gastar datos
// ni memoria en un artículo largo. PDF.js se carga solo cuando hace falta.
import { useEffect, useRef, useState } from 'react';
import { Loader2, Minus, Plus } from 'lucide-react';
import './aula.css';

let pdfjsPromesa = null;
async function cargarPdfjs() {
  if (!pdfjsPromesa) {
    pdfjsPromesa = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]).then(([pdfjs, worker]) => {
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      return pdfjs;
    });
  }
  return pdfjsPromesa;
}

function Pagina({ pdf, numero, ancho, zoom }) {
  const lienzo = useRef(null);
  const caja = useRef(null);
  // Sin IntersectionObserver (navegador viejo) se dibujan todas de una vez.
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');
  const [proporcion, setProporcion] = useState(1.3);

  useEffect(() => {
    const el = caja.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVisible(true); }, { rootMargin: '600px 0px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !ancho) return undefined;
    let tarea = null;
    let vigente = true;
    pdf.getPage(numero).then((pagina) => {
      if (!vigente) return;
      const base = pagina.getViewport({ scale: 1 });
      setProporcion(base.height / base.width);
      const anchoCss = ancho * zoom;
      const escala = (anchoCss / base.width) * Math.min(window.devicePixelRatio || 1, 2);
      const vista = pagina.getViewport({ scale: escala });
      const c = lienzo.current;
      if (!c) return;
      c.width = Math.floor(vista.width);
      c.height = Math.floor(vista.height);
      c.style.width = `${anchoCss}px`;
      c.style.height = `${(anchoCss * base.height) / base.width}px`;
      tarea = pagina.render({ canvasContext: c.getContext('2d'), viewport: vista });
      tarea.promise.catch(() => {});
    });
    return () => { vigente = false; tarea?.cancel?.(); };
  }, [visible, pdf, numero, ancho, zoom]);

  return (
    <div ref={caja} className="pdf-pagina" style={{ minHeight: visible ? undefined : `${Math.round((ancho || 320) * zoom * proporcion)}px` }}>
      <canvas ref={lienzo} aria-label={`Página ${numero}`} role="img" />
    </div>
  );
}

export default function PdfEnPagina({ url, titulo }) {
  const contenedor = useRef(null);
  // El documento y el error se guardan junto con su url: al cambiar de PDF,
  // los del anterior dejan de valer sin tener que limpiarlos.
  const [cargado, setCargado] = useState({ url: null, pdf: null, error: '' });
  const pdf = cargado.url === url ? cargado.pdf : null;
  const error = cargado.url === url ? cargado.error : '';
  const [ancho, setAncho] = useState(0);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let vigente = true;
    let documento = null;
    cargarPdfjs()
      .then((pdfjs) => pdfjs.getDocument({ url }).promise)
      .then((doc) => { documento = doc; if (vigente) setCargado({ url, pdf: doc, error: '' }); else doc.destroy(); })
      .catch((err) => { if (vigente) setCargado({ url, pdf: null, error: err?.message || 'No se pudo abrir el documento.' }); });
    return () => { vigente = false; documento?.destroy?.(); };
  }, [url]);

  useEffect(() => {
    const el = contenedor.current;
    if (!el) return undefined;
    const medir = () => setAncho(Math.max(240, el.clientWidth - 2));
    medir();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div className="pdf-en-pagina" ref={contenedor}>
      <div className="pdf-en-pagina-barra">
        <span>{pdf ? `${pdf.numPages} ${pdf.numPages === 1 ? 'página' : 'páginas'}` : 'Cargando documento…'}</span>
        <span className="pdf-en-pagina-zoom">
          <button type="button" onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))} disabled={zoom <= 1} aria-label="Alejar"><Minus size={16} /></button>
          <span aria-live="polite">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))} disabled={zoom >= 3} aria-label="Acercar"><Plus size={16} /></button>
        </span>
      </div>
      <div className="pdf-en-pagina-hojas" aria-label={titulo}>
        {error && <p className="pdf-en-pagina-error" role="alert">No se pudo mostrar el documento aquí ({error}). Usa "Descargar PDF".</p>}
        {!pdf && !error && <p className="pdf-en-pagina-cargando"><Loader2 size={18} className="lms-girando" /> Cargando…</p>}
        {pdf && Array.from({ length: pdf.numPages }, (_, i) => (
          <Pagina key={i + 1} pdf={pdf} numero={i + 1} ancho={ancho} zoom={zoom} />
        ))}
      </div>
    </div>
  );
}
