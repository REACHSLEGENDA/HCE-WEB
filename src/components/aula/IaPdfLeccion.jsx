// IA, fase 1, en el aula: "Traducir al español" y "Ver resumen" debajo del PDF
// de una lección. Lo hace netlify/functions/ia-pdf.js con Claude. Si la IA no
// está activada (falta ANTHROPIC_API_KEY en Netlify), no se muestra nada.
// El resultado se genera una vez por PDF y queda guardado para todos.
import { useEffect, useRef, useState } from 'react';
import { Languages, FileText, Loader2, Sparkles, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import TextoLeccion from '../TextoLeccion';
import './IaPdfLeccion.css';

const URL_IA = '/.netlify/functions/ia-pdf';
const CADA_MS = 6000;
const MAX_ESPERA_MS = 16 * 60 * 1000;
const TITULOS = { traduccion: 'Traducción al español', resumen: 'Resumen' };

// Si la IA está activa se pregunta una sola vez por visita.
let activaPromesa = null;
function iaActivaEnServidor() {
  if (!activaPromesa) {
    activaPromesa = fetch(URL_IA, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accion: 'estado' }) })
      .then((r) => (r.ok ? r.json() : { activa: false }))
      .then((d) => Boolean(d.activa))
      .catch(() => false);
  }
  return activaPromesa;
}

async function pedir(leccionId, tipo, consultar = false) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(URL_IA, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` },
    body: JSON.stringify({ leccionId, tipo, consultar }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && !data.estado) throw new Error(data.error || 'No se pudo usar la IA en este momento.');
  return data;
}

export default function IaPdfLeccion({ leccionId }) {
  const [activa, setActiva] = useState(false);
  const [tipo, setTipo] = useState(null);
  const [estado, setEstado] = useState(null); // { fase: 'procesando'|'listo'|'error', contenido?, error? }
  const vigente = useRef(0);

  useEffect(() => {
    let sigue = true;
    iaActivaEnServidor().then((a) => { if (sigue) setActiva(a); });
    return () => { sigue = false; };
  }, []);

  // Al cambiar de lección se cierra lo abierto y se dejan de consultar resultados.
  useEffect(() => () => { vigente.current += 1; }, [leccionId]);

  if (!activa || !leccionId) return null;

  const abrir = async (nuevo) => {
    const turno = ++vigente.current;
    setTipo(nuevo);
    setEstado({ fase: 'procesando' });
    const inicio = Date.now();
    try {
      let r = await pedir(leccionId, nuevo);
      while (r.estado === 'procesando' && turno === vigente.current && Date.now() - inicio < MAX_ESPERA_MS) {
        await new Promise((ok) => setTimeout(ok, CADA_MS));
        if (turno !== vigente.current) return;
        r = await pedir(leccionId, nuevo, true);
      }
      if (turno !== vigente.current) return;
      if (r.estado === 'listo') setEstado({ fase: 'listo', contenido: r.contenido });
      else if (r.estado === 'procesando') setEstado({ fase: 'error', error: 'Está tardando más de lo normal. Vuelve a intentarlo en unos minutos.' });
      else setEstado({ fase: 'error', error: r.error || 'No se pudo procesar el documento.' });
    } catch (err) {
      if (turno === vigente.current) setEstado({ fase: 'error', error: err.message });
    }
  };

  const cerrar = () => { vigente.current += 1; setTipo(null); setEstado(null); };

  return (
    <section className="ia-pdf" aria-label="Ayuda de IA con este PDF">
      <div className="ia-pdf-botones">
        <span className="ia-pdf-etiqueta"><Sparkles size={15} aria-hidden="true" /> Con IA</span>
        <button type="button" onClick={() => void abrir('traduccion')} aria-pressed={tipo === 'traduccion'} disabled={estado?.fase === 'procesando'}>
          <Languages size={16} aria-hidden="true" /> Traducir al español
        </button>
        <button type="button" onClick={() => void abrir('resumen')} aria-pressed={tipo === 'resumen'} disabled={estado?.fase === 'procesando'}>
          <FileText size={16} aria-hidden="true" /> Ver resumen
        </button>
      </div>

      {tipo && estado && (
        <div className="ia-pdf-panel" role="region" aria-live="polite" aria-label={TITULOS[tipo]}>
          <div className="ia-pdf-cabeza">
            <h3>{TITULOS[tipo]}</h3>
            <button type="button" className="ia-pdf-cerrar" onClick={cerrar} aria-label="Cerrar"><X size={16} /></button>
          </div>
          {estado.fase === 'procesando' && (
            <p className="ia-pdf-espera">
              <Loader2 size={18} className="ia-pdf-girando" aria-hidden="true" />
              {tipo === 'traduccion'
                ? 'Traduciendo el documento. La primera vez puede tardar unos minutos; después queda guardado para todos.'
                : 'Preparando el resumen. La primera vez puede tardar un minuto; después queda guardado para todos.'}
            </p>
          )}
          {estado.fase === 'error' && <p className="ia-pdf-error" role="alert">{estado.error}</p>}
          {estado.fase === 'listo' && (
            <>
              <div className="ia-pdf-texto"><TextoLeccion texto={estado.contenido} /></div>
              <p className="ia-pdf-aviso">Hecho con inteligencia artificial: puede tener errores. El documento original es el PDF de la lección.</p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
