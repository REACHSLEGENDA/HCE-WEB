// Visor de PDF del aula (lecciones tipo PDF y archivos de la biblioteca).
//
// En computadora el PDF se ve dentro del aula, ajustado al ancho. En el
// celular los navegadores no dibujan un PDF dentro de la página, así que se
// dibuja página por página con PDF.js (PdfEnPagina), ajustado al ancho y con
// zoom: se lee ahí mismo, sin abrir otra pantalla. "Descargar PDF" siempre está
// a la vista.
import { useEffect, useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { conAjusteAncho } from '../../lib/visorAula';
import PdfEnPagina from './PdfEnPagina';
import './aula.css';

const CELULAR = '(max-width: 768px) and (pointer: coarse)';
const esCelular = () => {
  try { return typeof window !== 'undefined' && !!window.matchMedia?.(CELULAR).matches; } catch { return false; }
};

export default function VisorPdf({ url, titulo, obtenerDescarga, children }) {
  const [celular, setCelular] = useState(esCelular);
  const [descarga, setDescarga] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const media = window.matchMedia(CELULAR);
    const cambia = () => setCelular(media.matches);
    media.addEventListener?.('change', cambia);
    return () => media.removeEventListener?.('change', cambia);
  }, []);

  // Enlace de descarga (otro enlace temporal que el navegador guarda como archivo).
  useEffect(() => {
    setDescarga('');
    if (!obtenerDescarga || !url) return undefined;
    let vigente = true;
    Promise.resolve(obtenerDescarga())
      .then((enlace) => { if (vigente && enlace) setDescarga(enlace); })
      .catch(() => { /* queda el botón con el enlace normal */ });
    return () => { vigente = false; };
    // Solo al cambiar de documento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  if (!url) return null;

  return (
    <div className="visor-pdf">
      <div className="visor-pdf-acciones">
        <a className="visor-pdf-btn visor-pdf-btn--principal" href={descarga || url} download={descarga ? undefined : ''} target={descarga ? undefined : '_blank'} rel="noopener noreferrer">
          <Download size={16} aria-hidden="true" /> Descargar PDF
        </a>
        <a className="visor-pdf-btn" href={url} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={16} aria-hidden="true" /> {celular ? 'Pantalla completa' : 'Abrir en otra pestaña'}
        </a>
        {children}
      </div>

      {celular
        ? <PdfEnPagina url={url} titulo={titulo} />
        : <iframe src={conAjusteAncho(url)} title={titulo} className="leccion-pdf visor-pdf-marco" />}
    </div>
  );
}
