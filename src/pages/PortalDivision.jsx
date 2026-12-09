// Página de inicio de una división en su propia dirección
// (hospitalx.healthcareexp.com o su dominio): su logo, su color y su
// bienvenida, con la entrada al portal. Como la portada de un portal de
// TalentLMS: el alumno no ve el sitio de HCE, solo el de su institución.
import { Link } from 'react-router-dom';
import { BookOpen, Video, Award, ArrowRight } from 'lucide-react';
import { useMarca } from '../context/MarcaContext';
import { useAuth } from '../context/AuthContext';
import './PortalDivision.css';

const VENTAJAS = [
  { Icono: BookOpen, titulo: 'Cursos en línea', texto: 'Videos, lecturas y exámenes a tu ritmo, desde la computadora o el celular.' },
  { Icono: Video, titulo: 'Clases en vivo', texto: 'Entra a las sesiones por Zoom desde el portal; tu asistencia se registra sola.' },
  { Icono: Award, titulo: 'Certificados con QR', texto: 'Al terminar, descarga tu certificado con código para verificarlo.' },
];

export default function PortalDivision() {
  const { marca, slugRegistro } = useMarca();
  const { user } = useAuth() || {};
  const nombre = marca?.nombre || 'tu institución';
  const color = marca?.color || '#0ea5e9';

  return (
    <div className="pd" style={{ '--pd-color': color }}>
      <header className="pd-barra">
        <div className="pd-marca">
          {marca?.logo_url ? <img src={marca.logo_url} alt={marca.nombre || 'Logo'} /> : <span>{marca?.nombre || 'Portal'}</span>}
        </div>
        <Link className="pd-btn pd-btn--suave" to={user ? '/dashboard' : '/login'}>{user ? 'Mis cursos' : 'Iniciar sesión'}</Link>
      </header>

      <main>
        <section className="pd-hero">
          <h1>Bienvenido al Portal de {nombre}</h1>
          <p>{marca?.bienvenida || 'Tus cursos, clases en vivo y certificados en un solo lugar.'}</p>
          <div className="pd-acciones">
            {user ? (
              <Link className="pd-btn" to="/dashboard">Ir a mis cursos <ArrowRight size={18} /></Link>
            ) : (
              <>
                <Link className="pd-btn" to="/login">Iniciar sesión <ArrowRight size={18} /></Link>
                {slugRegistro && <Link className="pd-btn pd-btn--borde" to={`/login?division=${encodeURIComponent(slugRegistro)}&registro=1`}>Crear mi cuenta</Link>}
              </>
            )}
          </div>
        </section>

        <section className="pd-ventajas" aria-label="Qué encuentras en el portal">
          {VENTAJAS.map((v) => {
            const Icono = v.Icono;
            return (
              <article key={v.titulo} className="pd-ventaja">
                <Icono size={26} aria-hidden="true" />
                <h2>{v.titulo}</h2>
                <p>{v.texto}</p>
              </article>
            );
          })}
        </section>
      </main>

      <footer className="pd-pie">Portal de {nombre} · Con tecnología de HCE</footer>
    </div>
  );
}
