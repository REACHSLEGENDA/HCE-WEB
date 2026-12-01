// "Deja tu testimonio" dentro del portal del alumno. Antes había que salir a la
// página de Comunidad y muchos lo dejaban en Mensajes o en el foro equivocado.
// Aquí: 1) eliges el entrenamiento con opciones claras, 2) calificas y
// escribes, 3) se publica en la Comunidad de healthcareexp.com.
// Las categorías son las mismas ids de FORUM_CATEGORIES (src/pages/Comunidad.jsx).
import { useState } from 'react';
import { CheckCircle2, ExternalLink, Hospital, Star, Award, HeartPulse, Gamepad2, Video } from 'lucide-react';
import { supabase } from '../lib/supabase';
import './TestimonioPortal.css';

const OPCIONES = [
  {
    id: 'Experiencia Docente',
    titulo: 'Entrenamiento en mi hospital o institución',
    detalle: 'Entrenamiento ECMO presencial (in situ), por ejemplo en el Hospital Obrero o con AMPROS, o una conferencia para tu institución.',
    Icono: Hospital,
  },
  { id: 'Paris Diploma ECMO', titulo: 'Paris International Diploma in ECMO', detalle: 'El diploma internacional (Step 1 y Step 2).', Icono: Award },
  { id: 'ECMO Nursing Care', titulo: 'ECMO Nursing Care Course', detalle: 'El curso de enfermería en ECMO.', Icono: HeartPulse },
  { id: 'ECMO SIM', titulo: 'Simulador ECMO SIM', detalle: 'El simulador virtual de ECMO.', Icono: Gamepad2 },
  { id: 'Webinars portal', titulo: 'Un webinar', detalle: 'Webinars en vivo o grabados del portal.', Icono: Video },
];

export default function TestimonioPortal({ userId, notificar }) {
  const [categoria, setCategoria] = useState('');
  const [rating, setRating] = useState(5);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [publicado, setPublicado] = useState(null);

  const elegida = OPCIONES.find((o) => o.id === categoria);

  const enviar = async (e) => {
    e.preventDefault();
    if (!categoria) { notificar('Elige primero el entrenamiento.', 'error'); return; }
    if (texto.trim().length < 15) { notificar('Escribe tu comentario (al menos unas palabras).', 'error'); return; }
    setEnviando(true);
    try {
      const { error } = await supabase.from('testimonials').insert([{ user_id: userId, experience: categoria, content: texto.trim(), rating }]);
      if (error) throw error;
      setPublicado(elegida);
      setTexto('');
      notificar('¡Gracias! Tu testimonio ya está publicado.', 'success');
    } catch (err) {
      notificar(`No se pudo publicar: ${err.message}`, 'error');
    } finally {
      setEnviando(false);
    }
  };

  if (publicado) {
    return (
      <div className="testi-listo">
        <CheckCircle2 size={44} aria-hidden="true" />
        <h3>¡Gracias por tu testimonio!</h3>
        <p>Quedó publicado en la Comunidad de HCE, en <strong>{publicado.titulo}</strong>.</p>
        <div className="testi-listo-acciones">
          <a className="testi-boton" href="/comunidad" target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /> Verlo en la Comunidad</a>
          <button type="button" className="testi-boton secundario" onClick={() => { setPublicado(null); setCategoria(''); setRating(5); }}>Dejar otro</button>
        </div>
      </div>
    );
  }

  return (
    <form className="testi" onSubmit={enviar}>
      <fieldset className="testi-paso">
        <legend><span className="testi-num">1</span> ¿Sobre qué entrenamiento es tu comentario?</legend>
        <div className="testi-opciones">
          {OPCIONES.map((o) => {
            const Icono = o.Icono;
            return (
              <label key={o.id} className={`testi-opcion${categoria === o.id ? ' activa' : ''}`}>
                <input type="radio" name="testi-categoria" value={o.id} checked={categoria === o.id} onChange={() => setCategoria(o.id)} />
                <Icono size={22} aria-hidden="true" />
                <span><strong>{o.titulo}</strong><small>{o.detalle}</small></span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="testi-paso" disabled={!categoria}>
        <legend><span className="testi-num">2</span> Califica y cuéntanos tu experiencia</legend>
        <div className="testi-estrellas" role="radiogroup" aria-label="Calificación">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} de 5`} className={n <= rating ? 'llena' : ''} onClick={() => setRating(n)}>
              <Star size={28} aria-hidden="true" />
            </button>
          ))}
        </div>
        <textarea rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={categoria ? '¿Qué fue lo que más te sirvió? ¿Cómo fue tu experiencia con los instructores?' : 'Primero elige el entrenamiento arriba.'} aria-label="Tu comentario" />
        <small>Se publica en la Comunidad de HCE con tu nombre y tus datos de perfil (país y profesión).</small>
      </fieldset>

      <button type="submit" className="testi-boton" disabled={enviando || !categoria || !texto.trim()}>
        {enviando ? 'Publicando…' : 'Publicar mi testimonio'}
      </button>
    </form>
  );
}
