// "Tutoriales" en el portal del alumno (1 dic, Dra. Trejo): los videos de
// ayuda en un solo lugar. Los archivos están en public/tutoriales; en el
// celular se usa la versión vertical. Para agregar uno: súbelo a
// public/tutoriales y agrégalo a TUTORIALES.
import { useState } from 'react';
import { PlayCircle } from 'lucide-react';
import './TutorialesPortal.css';

const TUTORIALES = [
  {
    id: 'primer-acceso',
    titulo: 'Cómo entrar al portal e instalarlo como app',
    detalle: 'Crear tu cuenta, entrar a tu curso y llevar el portal en tu celular como app.',
    video: '/tutoriales/primer-acceso-portal.mp4',
    poster: '/tutoriales/primer-acceso-portal.jpg',
    videoCelular: '/tutoriales/primer-acceso-portal-celular.mp4',
    posterCelular: '/tutoriales/primer-acceso-portal-celular.jpg',
  },
  {
    id: 'testimonio',
    titulo: 'Cómo dejar tu testimonio',
    detalle: 'Dónde está, qué entrenamiento elegir y cómo publicarlo en la Comunidad.',
    video: '/tutoriales/dejar-testimonio.mp4',
    poster: '/tutoriales/dejar-testimonio.jpg',
    videoCelular: '/tutoriales/dejar-testimonio-celular.mp4',
    posterCelular: '/tutoriales/dejar-testimonio-celular.jpg',
  },
];

const esCelular = () => {
  try { return window.matchMedia('(max-width: 640px)').matches; } catch { return false; }
};

export default function TutorialesPortal() {
  const [celular] = useState(esCelular);

  return (
    <ul className="tuto-lista">
      {TUTORIALES.map((t) => (
        <li key={t.id} className={`tuto-tarjeta${celular ? ' vertical' : ''}`}>
          <video
            className="tuto-video"
            controls
            playsInline
            preload="none"
            src={celular ? t.videoCelular : t.video}
            poster={celular ? t.posterCelular : t.poster}
            aria-label={t.titulo}
          />
          <div className="tuto-texto">
            <h3><PlayCircle size={18} aria-hidden="true" /> {t.titulo}</h3>
            <p>{t.detalle}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
