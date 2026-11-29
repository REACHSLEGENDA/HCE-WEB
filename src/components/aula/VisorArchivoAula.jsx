// Ver un archivo de la biblioteca del curso dentro del aula, como si fuera
// una lección: los PDF y las imágenes se abren aquí mismo; lo demás se
// descarga. Siempre queda el botón de descargar.
import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Download, X } from 'lucide-react';
import { BUCKET_BIBLIOTECA, enlaceTemporal, enlaceTemporalDescarga } from '../../lib/lecciones';
import { registrarDescarga } from '../../lib/actividad';
import { esImagen, esPdf } from '../../lib/visorAula';
import VisorPdf from './VisorPdf';
import './aula.css';

export default function VisorArchivoAula({ archivo, onCerrar }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const cerrarRef = useRef(null);

  useEffect(() => {
    let vigente = true;
    enlaceTemporal(BUCKET_BIBLIOTECA, archivo.ruta)
      .then((enlace) => {
        if (!vigente) return;
        setUrl(enlace || '');
        void registrarDescarga(archivo);
      })
      .catch((err) => { if (vigente) setError(err.message || 'No se pudo abrir el archivo.'); });
    return () => { vigente = false; };
  }, [archivo]);

  // Escape cierra; el foco entra al visor y regresa al cerrar.
  const onCerrarRef = useRef(onCerrar);
  useEffect(() => { onCerrarRef.current = onCerrar; }, [onCerrar]);
  useEffect(() => {
    const previo = document.activeElement;
    cerrarRef.current?.focus();
    const alTeclear = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onCerrarRef.current?.(); }
    };
    window.addEventListener('keydown', alTeclear, true);
    return () => {
      window.removeEventListener('keydown', alTeclear, true);
      if (document.contains(previo)) previo?.focus?.();
    };
  }, []);

  const obtenerDescarga = () => enlaceTemporalDescarga(BUCKET_BIBLIOTECA, archivo.ruta, archivo.nombre);

  return (
    <div className="visor-archivo-fondo" onClick={onCerrar}>
      <div className="visor-archivo" role="dialog" aria-modal="true" aria-label={archivo.nombre} onClick={(e) => e.stopPropagation()}>
        <header className="visor-archivo-cabeza">
          <strong title={archivo.nombre}>{archivo.nombre}</strong>
          <button ref={cerrarRef} type="button" className="visor-archivo-cerrar" onClick={onCerrar} aria-label="Cerrar el archivo">
            <X size={18} />
          </button>
        </header>
        <div className="visor-archivo-cuerpo">
          {error ? (
            <p className="visor-archivo-aviso" role="alert"><AlertCircle size={18} aria-hidden="true" /> {error}</p>
          ) : !url ? (
            <p className="visor-archivo-aviso">Abriendo el archivo…</p>
          ) : esPdf(archivo) ? (
            <VisorPdf url={url} titulo={archivo.nombre} obtenerDescarga={obtenerDescarga} />
          ) : (
            <>
              {esImagen(archivo) && <img src={url} alt={archivo.nombre} className="visor-archivo-imagen" />}
              <div className="visor-pdf-acciones">
                <BotonDescarga obtener={obtenerDescarga} />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function BotonDescarga({ obtener }) {
  const [enlace, setEnlace] = useState('');
  useEffect(() => {
    let vigente = true;
    obtener().then((e) => { if (vigente) setEnlace(e || ''); }).catch(() => {});
    return () => { vigente = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!enlace) return null;
  return (
    <a className="visor-pdf-btn visor-pdf-btn--principal" href={enlace}>
      <Download size={16} aria-hidden="true" /> Descargar
    </a>
  );
}
