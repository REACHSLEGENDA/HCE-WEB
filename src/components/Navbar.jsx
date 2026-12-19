import React, { useState, useEffect } from 'react';
import { X, Users, Heart, Activity, Award, Gamepad2, PlayCircle, Hospital, Home as HomeIcon, Image, Camera, LogIn, User, LogOut, MessageSquare, Building2, BookOpen, HelpCircle } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cruzar, precargarEmpresarial } from '../lib/cruceDivision';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';

// HCE Empresarial sigue en borrador (18 dic 2026): /empresarial funciona por enlace
// directo, pero el botón junto al logo se muestra hasta que la Dra. Trejo lo apruebe.
const MOSTRAR_EMPRESARIAL = false;
import { CONSULTAS_PUBLICAS } from '../data/consultasVisibles';

const NurseCap = ({ size = 24, ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <path d="m0 8.853 2.886 10.115c2.738-.403 5.899-.633 9.113-.633s6.375.23 9.467.675l-.353-.042 2.886-10.115c-9.502-4.225-15.141-4.448-23.999 0zm14.918 4.276h-2.071v2.071h-1.686v-2.071h-2.071v-1.686h2.071v-2.072h1.686v2.072h2.071z" />
  </svg>
);

const Navbar = () => {
  // En la portada el logo del navbar espera a que termine la firma animada del
  // hero: si aparece antes, se ve el mismo logo dos veces mientras se arma.
  const { pathname } = useLocation();
  const enPortada = pathname === '/';
  const navigate = useNavigate();

  const { user, logout } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (navOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [navOpen]);

  const toggleNav = (open) => {
    setNavOpen(open);
  };

  return (
    <>
      <header className={`hce-header ${scrolled ? 'scrolled' : ''}${MOSTRAR_EMPRESARIAL ? ' hce-header--division' : ''}`}>
        <div 
          className={`menu-toggle ${navOpen ? 'active' : ''}`} 
          id="menuToggle"
          onClick={() => toggleNav(true)}
        >
          <span></span>
          <span></span>
          <span></span>
        </div>

        <div className={`logo-wrap ${enPortada ? 'logo-wrap--espera' : ''}`}>
          <Link to="/">
            {/* En celular solo la marca: junto a los botones HCE / Empresarial no cabe el nombre. */}
            {MOSTRAR_EMPRESARIAL ? (
              <picture>
                <source media="(max-width: 480px)" srcSet="/assets/componentes/hce-marca.webp" />
                <img src="/assets/componentes/ghghg-scaled.png" alt="HCE Logo" />
              </picture>
            ) : (
              <img src="/assets/componentes/ghghg-scaled.png" alt="HCE Logo" />
            )}
          </Link>
        </div>

        {/* HCE / HCE Empresarial (pedido de la Dra. Trejo, 18 dic 2026). Empresarial es
            otra interfaz (/empresarial, sin este encabezado): se entra con un telón negro. */}
        {MOSTRAR_EMPRESARIAL && (
        <nav className="division-switch" aria-label="Sitio">
          <Link to="/" className="activo" aria-current={enPortada ? 'page' : undefined}>HCE</Link>
          <Link
            to="/empresarial"
            onClick={(e) => cruzar(e, navigate, '/empresarial', 'oscuro')}
            onMouseEnter={precargarEmpresarial}
            onFocus={precargarEmpresarial}
            onTouchStart={precargarEmpresarial}
          >
            <span className="division-switch-largo">HCE&nbsp;</span>Empresarial
          </Link>
        </nav>
        )}

        <div className="header-user-action">
          {user ? (
            <Link to="/dashboard" className="btn-portal">
              <User size={16} />
              <span className="btn-portal-text">Mi Portal</span>
            </Link>
          ) : (
            <Link to="/login" className="btn-portal login-style">
              <LogIn size={16} />
              <span className="btn-portal-text">Portal HCE</span>
            </Link>
          )}
        </div>
      </header>
 
      {/* Overlay Navigation */}
      <nav className={`nav-overlay ${navOpen ? 'open' : ''}`} id="navOverlay">
        {/* Botón de Cerrar dentro del menú */}
        <div className="close-menu" id="closeMenu" title="Cerrar Menú" onClick={() => toggleNav(false)}>
          <X size={24} />
        </div>
 
        <div className="nav-grid">
           
          {/* Home Link dentro del menú */}
          <div className="nav-logo-overlay">
            <Link to="/" onClick={() => toggleNav(false)} className="nav-logo-link">
              <img src="/assets/componentes/ghghg-scaled.png" alt="HCE Logo" />
            </Link>
            <div className="nav-home-wrapper" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
               <Link to="/" onClick={() => toggleNav(false)} className="nav-home-item">
                  <HomeIcon size={20} /> Inicio
               </Link>
               {user ? (
                 <Link to="/dashboard" onClick={() => toggleNav(false)} className="nav-home-item">
                   <User size={20} /> Mi Portal
                 </Link>
               ) : (
                 <Link to="/login" onClick={() => toggleNav(false)} className="nav-home-item">
                   <LogIn size={20} /> Portal HCE
                 </Link>
               )}
               {user && (
                 <a href="#" onClick={(e) => { e.preventDefault(); logout(); toggleNav(false); }} className="nav-home-item" style={{ color: '#ff7675' }}>
                   <LogOut size={20} /> Cerrar Sesión
                 </a>
               )}
            </div>
          </div>
 
          {/* Nosotros */}
          <div className="menu-section">
            <h3>Nosotros</h3>
            <ul className="menu-list">
              <li><Link to="/quienes-somos" onClick={() => toggleNav(false)}><Users size={18} /> Quiénes Somos</Link></li>
              <li><Link to="/instructores" onClick={() => toggleNav(false)}><Users size={18} /> Instructores</Link></li>
              <li><Link to="/comunidad" onClick={() => toggleNav(false)}><MessageSquare size={18} /> Testimonios y Foro</Link></li>
            </ul>
          </div>
 
          {/* Experiencias */}
          <div className="menu-section">
            <h3>Experiencias</h3>
            <ul className="menu-list">
              <li><Link to="/programas" onClick={() => toggleNav(false)}><Award size={18} /> Todos los programas</Link></li>
              <li><Link to="/ecmo-nursing-care" onClick={() => toggleNav(false)}><NurseCap size={18} /> ECMO Nursing Care</Link></li>
              <li><Link to="/paris-diploma-ecmo" onClick={() => toggleNav(false)}><Award size={18} /> Paris Diploma ECMO</Link></li>
              <li><Link to="/entrenamiento-en-sitio" onClick={() => toggleNav(false)}><Building2 size={18} /> Entrenamiento en sitio</Link></li>
            </ul>
          </div>

          {/* Consultas */}
          <div className="menu-section">
            <h3>Aprende</h3>
            <ul className="menu-list">
              {CONSULTAS_PUBLICAS && <li><Link to="/consultas" onClick={() => toggleNav(false)}><BookOpen size={18} /> Consultas de ECMO</Link></li>}
              <li><Link to="/preguntas-frecuentes" onClick={() => toggleNav(false)}><HelpCircle size={18} /> Preguntas frecuentes</Link></li>
            </ul>
          </div>
 
          {/* Simulador */}
          <div className="menu-section">
            <h3>Simulador</h3>
            <ul className="menu-list">
              <li><Link to="/simulador-ecmo-sim" onClick={() => toggleNav(false)}><Gamepad2 size={18} /> ECMO SIM</Link></li>
            </ul>
          </div>

          {/* Webinars */}
          {/* <div className="menu-section">
            <h3>Webinars</h3>
            <ul className="menu-list">
              <li><a href="#" onClick={() => toggleNav(false)}><PlayCircle size={18} /> Biblioteca Científica</a></li>
            </ul>
          </div> */}

          {/* Galerías */}
          <div className="menu-section">
            <h3>Galerías</h3>
            <ul className="menu-list">
              <li><Link to="/galeria" onClick={() => toggleNav(false)}><Image size={18} /> Ver Todas</Link></li>
              {/* De la más nueva a la más antigua (mismo orden que src/pages/Gallery.jsx). */}
              <li><Link to="/galeria?tab=santiago-chile-2025" onClick={() => toggleNav(false)}><Camera size={18} /> Santiago de Chile (Octubre 2025)</Link></li>
              <li><Link to="/galeria?tab=cdmx-iner-2025" onClick={() => toggleNav(false)}><Camera size={18} /> CDMX INER (Marzo 2025)</Link></li>
              <li><Link to="/galeria?tab=cdmx-inc-2024" onClick={() => toggleNav(false)}><Camera size={18} /> CDMX INC (Septiembre 2024)</Link></li>
              <li><Link to="/galeria?tab=ecuador-2024" onClick={() => toggleNav(false)}><Camera size={18} /> ECMO Nursing Guayaquil (Agosto 2024)</Link></li>
            </ul>
          </div>

          {/* Alumnos / Mi Portal moved to the left sidebar */}

        </div>
      </nav>
    </>
  );
};

export default Navbar;
