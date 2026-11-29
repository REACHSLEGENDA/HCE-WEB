// Visor de PDF del aula (lecciones tipo PDF y archivos de la biblioteca).
//
// En computadora el PDF se ve dentro del aula, ajustado al ancho. En el
// celular los navegadores no dibujan bien un PDF dentro de la página (Android
// lo deja en gris, iPhone muestra solo una parte), así que se ofrece abrirlo a
// pantalla completa con el visor del teléfono, que sí lo ajusta al ancho, o
// verlo aquí de todos modos. "Descargar PDF" siempre está a la vista.
import { useEffect, useState } from 'react';
import { Download, ExternalLink, Eye, FileText } from 'lucide-react';
import { conAjusteAncho } from '../../lib/visorAula';
import './aula.css';

const CELULAR = '(max-width: 768px) and (pointer: coarse)';
const esCelular = () => {
  try { return typeof window !== 'undefined' && !!window.matchMedia?.(CELULAR).matches; } catch { return false; }
};

export default function VisorPdf({ url, titulo, obtenerDescarga, children }) {
  const [celular, setCelular] = useState(esCelular);
  const [verAqui, setVerAqui] = useState(false);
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
  const mostrarAqui = !celular || verAqui;

  return (
    <div className="visor-pdf">
      <div className="visor-pdf-acciones">
        <a className="visor-pdf-btn visor-pdf-btn--principal" href={descarga || url} download={descarga ? undefined : ''} target={descarga ? undefined : '_blank'} rel="noopener noreferrer">
          <Download size={16} aria-hidden="true" /> Descargar PDF
        </a>
        <a className="visor-pdf-btn" href={url} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={16} aria-hidden="true" /> {celular ? 'Abrir a pantalla completa' : 'Abrir en otra pestaña'}
        </a>
        {children}
      </div>

      {mostrarAqui ? (
        <iframe src={conAjusteAncho(url)} title={titulo} className="leccion-pdf visor-pdf-marco" />
      ) : (
        <div className="visor-pdf-celular">
          <FileText size={40} aria-hidden="true" />
          <strong>{titulo}</strong>
          <p>En el celular el documento se lee mejor a pantalla completa: se ajusta al ancho y puedes hacer zoom.</p>
          <a className="visor-pdf-btn visor-pdf-btn--principal" href={url} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={16} aria-hidden="true" /> Leer el PDF
          </a>
          <button type="button" className="visor-pdf-enlace" onClick={() => setVerAqui(true)}>
            <Eye size={15} aria-hidden="true" /> Verlo aquí de todos modos
          </button>
        </div>
      )}
    </div>
  );
}
