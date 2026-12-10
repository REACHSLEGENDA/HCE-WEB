import { descargarCertificadoAlumno, rutaVerificacion } from '../lib/certificadoAlumno';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useMarca } from '../context/MarcaContext';
import { supabase } from '../lib/supabase';
import { getSafeAvatarUrl } from '../lib/avatar';
import { getYouTubeEmbedUrl, getYouTubePlayerError, getYouTubeVideoId } from '../lib/youtube';
import {
  puedeEntrar,
  cargarVideoCurso,
  llamarInscripcion,
  esCursoDePago,
  formatoPrecio,
} from '../lib/cursos';
import useSesionCurso from '../hooks/useSesionCurso';
import {
  leccionImplicita,
  cargarLecciones,
  cargarProgresoLecciones,
  guardarProgresoLeccion,
  avanceDelCurso,
  leccionesCompletas,
  enlaceTemporal,
  BUCKET_BIBLIOTECA,
  cargarEntregas,
  entregarTarea,
  UMBRAL_VIDEO,
  TIPOS_LECCION,
  videoDeLeccion,
  cargarBiblioteca,
  abrirArchivoBiblioteca,
  formatoTamano,
  formatoArchivo,
  leccionesConContenido,
  leccionesBloqueadas,
  pendientesAntes,
  TIPOS_DEL_SERVIDOR,
  enlaceTemporalDescarga,
  nombreDescarga,
} from '../lib/lecciones';
import EvaluacionLeccion from '../components/EvaluacionLeccion';
import SesionEnVivo from '../components/SesionEnVivo';
import { cargarReglasCurso, cargarMiApertura, venceAcceso, cursoTerminado, reglasEfectivas, REGLAS_BASE } from '../lib/reglas';
import { leerVistaAlumno, fijarVistaAlumno } from '../lib/vista';
import { FranjaVistaAlumno } from '../components/CambioVista';
import { detectarVideo, detectarPagina, midePorcentaje, crearReproductorVimeo, adaptarVideoHtml } from '../lib/videos';
import TextoLeccion, { FuentesLeccion } from '../components/TextoLeccion';
import RepasoLeccion from '../components/RepasoLeccion';
import NotasLeccion from '../components/NotasLeccion';
import BotonSinConexion from '../components/BotonSinConexion';
import { listarMateriales, leccionesGuardadas } from '../lib/sinConexion';
import { TIPOS_AUTOCOMPLETAR, segundosParaCompletar, accionAlAvanzar, llevaNotasYDudas } from '../lib/aulaAvance';
import InfoCursoAula from '../components/aula/InfoCursoAula';
import GuardarCursoSinConexion from '../components/aula/GuardarCursoSinConexion';
import NavegacionLecciones from '../components/aula/NavegacionLecciones';
import AutoCompletarLeccion from '../components/aula/AutoCompletarLeccion';
import AvisoMarcarLeccion from '../components/aula/AvisoMarcarLeccion';
import AvisoFaltantes from '../components/aula/AvisoFaltantes';
import RequisitosCertificadoAula from '../components/aula/RequisitosCertificadoAula';
import VisorPdf from '../components/aula/VisorPdf';
import IaPdfLeccion from '../components/aula/IaPdfLeccion';
import VisorArchivoAula from '../components/aula/VisorArchivoAula';
import { seVeEnAula } from '../lib/visorAula';
import { emitirCertificado, generarImagenCertificado, descargarArchivo } from '../lib/certificados';
import {
  ArrowLeft,
  Clock,
  BookOpen,
  Award,
  CheckCircle,
  AlertCircle,
  PlayCircle,
  Sparkles,
  MessageSquare,
  CornerDownRight,
  Send,
  Trash2,
  FileText,
  ClipboardList,
  Lock,
  ChevronRight,
  ExternalLink,
  Upload,
  Globe,
  FolderOpen,
  Download,
  Search,
  X,
  Eye,
  FileCheck,
  MessageSquareText,
  Video,
  ChevronLeft,
  ChevronDown,
  ListOrdered,
  Maximize2,
  Minimize2,
  PartyPopper,
  CloudCheck,
  ListChecks
} from 'lucide-react';
import { useNotification } from '../context/NotificationContext';
import './Classroom.css';

const ICONO_LECCION = { video: PlayCircle, pdf: FileText, texto: BookOpen, tarea: ClipboardList, web: Globe, examen: FileCheck, encuesta: MessageSquareText, sesion: Video };

// Enlace para abrir el video fuera del aula cuando no se puede insertar.
const enlaceExterno = (video) => {
  if (!video) return null;
  if (video.proveedor === 'youtube') return `https://www.youtube.com/watch?v=${video.id}`;
  if (video.proveedor === 'vimeo') return `https://vimeo.com/${video.id}${video.hash ? `/${video.hash}` : ''}`;
  return video.url;
};

async function calificarEnServidor(courseId, respuestas) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/.netlify/functions/examen-calificar', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session?.access_token || ''}`,
    },
    body: JSON.stringify({ courseId, respuestas }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'No se pudo calificar el examen. Intenta de nuevo.');
  return data;
}

const safeNewDate = (dateStr) => {
  if (!dateStr) return new Date();
  if (typeof dateStr === 'string') {
    const formatted = dateStr.trim().replace(/\s+/, 'T');
    const d = new Date(formatted);
    return isNaN(d.getTime()) ? new Date() : d;
  }
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? new Date() : d;
};

const formatDateSafeShort = (dateStr) => {
  if (!dateStr) return '';
  try {
    const d = safeNewDate(dateStr);
    return d.toLocaleDateString('es-MX', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    console.error('Error formatting date:', e);
    return '';
  }
};

const Classroom = () => {
  const [temaAula, setTemaAula] = useState(() => {
    try {
      const modo = localStorage.getItem('studentTheme') || 'light';
      return modo === 'system' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : modo;
    } catch { return 'light'; }
  });
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const actualizar = () => {
      try {
        const modo = localStorage.getItem('studentTheme') || 'light';
        setTemaAula(modo === 'system' ? (media.matches ? 'dark' : 'light') : modo);
      } catch { /* conserva el tema */ }
    };
    window.addEventListener('storage', actualizar);
    media.addEventListener('change', actualizar);
    return () => { window.removeEventListener('storage', actualizar); media.removeEventListener('change', actualizar); };
  }, []);
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, profile, refetchProfile } = useAuth();
  const { marca } = useMarca();
  const { showToast, showAlert, showConfirm } = useNotification();
  const currentUserAvatarUrl = getSafeAvatarUrl(profile?.avatar_url, user?.user_metadata?.avatar_url);

  const playerRef = useRef(null);
  const evaluacionRef = useRef(null);
  const vimeoRef = useRef(null);
  const progressIntervalRef = useRef(null);
  const maxTimeWatchedRef = useRef(0);
  const retomarVideoRef = useRef(true);

  // Event-driven tracking refs to avoid 24/7 database heartbeats
  const initialTimeSpentRef = useRef(0);
  const accumulatedTimeSpentRef = useRef(0);
  const initialSessionDurationRef = useRef(0);
  const accumulatedSessionDurationRef = useRef(0);
  const activeSessionStartRef = useRef(null);

  // States
  const [course, setCourse] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [catalogCourses, setCatalogCourses] = useState([]);
  // Reglas del curso (finalización, días de acceso) y si ya tiene certificado.
  const [reglasCurso, setReglasCurso] = useState(REGLAS_BASE);
  const [tieneCertificado, setTieneCertificado] = useState(false);

  // Biblioteca del curso: archivos compartidos, generales o ligados a una clase.
  const [biblioteca, setBiblioteca] = useState([]);
  const [bibliotecaAbierta, setBibliotecaAbierta] = useState(false);
  const [busquedaBiblioteca, setBusquedaBiblioteca] = useState('');
  // Archivo de la biblioteca abierto en el visor del aula (PDF o imagen).
  const [archivoVisto, setArchivoVisto] = useState(null);
  const cerrarArchivoVisto = useCallback(() => setArchivoVisto(null), []);
  // Lecciones con su lectura o PDF guardados en este dispositivo (marca en el temario).
  const [materialesSinConexion, setMaterialesSinConexion] = useState([]);
  const refrescarSinConexion = useCallback(() => {
    listarMateriales().then(setMaterialesSinConexion).catch(() => setMaterialesSinConexion([]));
  }, []);

  // Un administrador puede ver el aula como alumno: sin botones de admin y con
  // los candados puestos. Su avance nunca se guarda en ninguna de las dos vistas.
  const [vistaAlumno, setVistaAlumno] = useState(leerVistaAlumno);

  // Control de acceso: null mientras se verifica; { permitido: false, curso }
  // cuando el alumno no está inscrito. En ese caso `course` se queda vacío a
  // propósito, para que no arranquen el reproductor ni el registro de avance.
  const [acceso, setAcceso] = useState(null);
  const [inscribiendo, setInscribiendo] = useState(false);
  const [solicitudEnviada, setSolicitudEnviada] = useState(false);
  const [verificandoCuenta, setVerificandoCuenta] = useState(false);

  // Lecciones del curso. Un curso sin lecciones registradas trae una sola,
  // implícita: su video de siempre.
  const [lecciones, setLecciones] = useState([]);
  const [progresoLec, setProgresoLec] = useState({});
  const [leccionActualId, setLeccionActualId] = useState(null);
  const [materialUrl, setMaterialUrl] = useState(null);
  const [entregas, setEntregas] = useState([]);
  const [textoEntrega, setTextoEntrega] = useState('');
  const [archivoEntrega, setArchivoEntrega] = useState(null);
  const [entregando, setEntregando] = useState(false);
  const [calificando, setCalificando] = useState(false);
  const calificandoRef = useRef(false);
  // Último porcentaje guardado de la lección de video, para no escribir en la
  // base en cada segundo de reproducción.
  const ultimoGuardadoRef = useRef({});
  const avanceCursoRef = useRef(0);

  // Registro de la visita para las métricas. No mide a los administradores
  // (revisar un curso no es tomarlo) y espera al perfil para saber quién es.
  useSesionCurso({
    userId: user?.id,
    courseId: course?.id,
    activo: !!course && acceso?.permitido === true && !!profile && profile.rol !== 'admin',
    playerRef,
  });

  // Classroom Comments/Doubts States
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [replyTexts, setReplyTexts] = useState({});
  const [loadingComments, setLoadingComments] = useState(false);
  const [activeReplyBox, setActiveReplyBox] = useState(null);
  const [submittingComment, setSubmittingComment] = useState(false);

  // Player progress & exam states
  const [watchPercent, setWatchPercent] = useState(0);
  const watchPercentRef = useRef(0);
  const [ytApiFailed, setYtApiFailed] = useState(false);
  const [youtubeError, setYoutubeError] = useState(null);
  
  const [showExam, setShowExam] = useState(false);
  const [examAnswers, setExamAnswers] = useState({});
  const [preguntaFinalActual, setPreguntaFinalActual] = useState(0);
  const [revisandoFinal, setRevisandoFinal] = useState(false);
  const [examScore, setExamScore] = useState(null);

  // Load from localStorage when user or course id changes
  useEffect(() => {
    if (!user?.id) return;
    
    const wpKey = `watchPercent_${user.id}_${id}`;
    const seKey = `showExam_${user.id}_${id}`;
    const eaKey = `examAnswers_${user.id}_${id}`;
    const esKey = `examScore_${user.id}_${id}`;
    
    const savedWp = localStorage.getItem(wpKey);
    const initialWp = savedWp ? parseInt(savedWp) : 0;
    setWatchPercent(initialWp);
    watchPercentRef.current = initialWp;
    
    const savedSe = localStorage.getItem(seKey);
    setShowExam(savedSe === 'true');
    
    const savedEa = localStorage.getItem(eaKey);
    setExamAnswers(savedEa ? JSON.parse(savedEa) : {});
    
    const savedEs = localStorage.getItem(esKey);
    setExamScore(savedEs && savedEs !== 'null' ? parseInt(savedEs) : null);
  }, [user?.id, id]);

  useEffect(() => {
    watchPercentRef.current = watchPercent;
  }, [watchPercent]);

  // ---- Lecciones ------------------------------------------------------------
  const esAdminReal = profile?.rol === 'admin';
  const esAdmin = esAdminReal && !vistaAlumno;
  const cambiarVista = (alumno) => {
    fijarVistaAlumno(alumno);
    setVistaAlumno(alumno);
    if (alumno) setShowExam(false);
  };
  const abrirArchivo = async (archivo, descargar = false) => {
    try {
      await abrirArchivoBiblioteca(archivo, { descargar });
    } catch (err) {
      showToast(`No se pudo abrir el archivo: ${err.message}`, 'error');
    }
  };
  // Los PDF y las imágenes se ven dentro del aula; lo demás se abre como antes.
  const verArchivo = (archivo) => (seVeEnAula(archivo) ? setArchivoVisto(archivo) : abrirArchivo(archivo));
  const leccionActual = lecciones.find((l) => l.id === leccionActualId) || null;
  const archivosDeLeccion = leccionActual && !leccionActual.implicita
    ? biblioteca.filter((a) => a.leccion_id === leccionActual.id)
    : [];
  const videoActual = leccionActual?.tipo === 'video' ? videoDeLeccion(leccionActual.contenido) : '';
  // YouTube, Vimeo, un archivo de video o cualquier otra plataforma.
  const fuenteVideo = detectarVideo(videoActual);
  const proveedorVideo = fuenteVideo?.proveedor || null;
  const videoYoutube = proveedorVideo === 'youtube' ? videoActual : '';
  const videoMedible = !leccionActual || (leccionActual.tipo === 'video' && midePorcentaje(fuenteVideo));
  // Video de YouTube que se ve con el reproductor compatible: no mide avance.
  const videoSinMedir = !!leccionActual && leccionActual.tipo === 'video' && proveedorVideo === 'youtube' && ytApiFailed && !youtubeError?.fatal;
  const paginaActual = leccionActual?.tipo === 'web' ? detectarPagina(leccionActual.contenido?.enlace) : null;
  const avanceCurso = avanceDelCurso(lecciones, progresoLec, watchPercent);
  const examenDisponible = lecciones.length > 0 && leccionesCompletas(lecciones, progresoLec, watchPercent);
  // Solo hay "Examen final" (el antiguo) si el curso tiene sus preguntas; si no,
  // la regla "examen final" se trata como "lecciones" (reglasEfectivas).
  const sinExamenFinal = questions.length === 0;
  const reglasFinales = reglasEfectivas(reglasCurso, questions.length);
  const conContenidoCurso = leccionesConContenido(lecciones);
  const porcentajeLecciones = conContenidoCurso.length
    ? (conContenidoCurso.filter((l) => (l.implicita ? watchPercent >= UMBRAL_VIDEO : progresoLec[l.id]?.completada)).length / conContenidoCurso.length) * 100
    : 0;
  const cursoCumplido = sinExamenFinal && lecciones.length > 0
    && cursoTerminado(reglasFinales, { leccionesCompletas: examenDisponible, porcentajeLecciones: porcentajeLecciones });

  // Sin internet: qué lecciones ya están guardadas en este dispositivo.
  const guardadasSinConexion = leccionesGuardadas(materialesSinConexion, course?.id, lecciones);
  useEffect(() => {
    if (course?.id) refrescarSinConexion();
  }, [course?.id, refrescarSinConexion]);

  const progresoLecRef = useRef({});
  useEffect(() => { progresoLecRef.current = progresoLec; }, [progresoLec]);
  useEffect(() => { avanceCursoRef.current = avanceCurso; }, [avanceCurso]);

  // Al cambiar de lección: el video retoma su propio avance y se preparan el
  // PDF o las entregas según el tipo.
  useEffect(() => {
    if (!leccionActual || !user?.id) return undefined;
    let vigente = true;

    maxTimeWatchedRef.current = 0;
    retomarVideoRef.current = true;
    setYoutubeError(null);
    setMaterialUrl(null);
    setEntregas([]);

    if (!leccionActual.implicita && leccionActual.tipo === 'video') {
      const inicial = progresoLecRef.current[leccionActual.id]?.porcentaje || 0;
      setWatchPercent(inicial);
      watchPercentRef.current = inicial;
    }

    if (leccionActual.tipo === 'tarea') {
      cargarEntregas(user.id, leccionActual.id)
        .then((lista) => { if (vigente) setEntregas(lista); })
        .catch((err) => console.warn('No se pudieron cargar las entregas:', err.message));
    }

    return () => { vigente = false; };
    // Solo al cambiar de lección; el avance se lee por ref a propósito.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leccionActualId, user?.id]);

  // Documento PDF de la lección: enlace temporal. Si falla, se muestra el
  // error con "Reintentar" en lugar de quedarse en "Abriendo…".
  const [materialError, setMaterialError] = useState('');
  const [intentoMaterial, setIntentoMaterial] = useState(0);
  const rutaMaterial = leccionActual?.tipo === 'pdf' ? leccionActual.contenido?.archivo_path || '' : '';
  useEffect(() => {
    setMaterialError('');
    if (!rutaMaterial) return undefined;
    let vigente = true;
    enlaceTemporal('curso-materiales', rutaMaterial)
      .then((url) => { if (vigente) setMaterialUrl(url); })
      .catch((err) => {
        console.warn('No se pudo abrir el material:', err.message);
        if (vigente) setMaterialError(err.message || 'No se pudo abrir el documento.');
      });
    return () => { vigente = false; };
  }, [leccionActualId, rutaMaterial, intentoMaterial]);

  const marcarProgreso = useCallback(async (leccion, porcentaje, completada) => {
    if (!leccion || leccion.implicita || !user?.id || !course?.id) return;
    const previo = progresoLecRef.current[leccion.id] || {};
    const nuevo = {
      porcentaje: Math.max(previo.porcentaje || 0, porcentaje),
      completada: !!(previo.completada || completada),
    };
    setProgresoLec((p) => ({ ...p, [leccion.id]: nuevo }));
    ultimoGuardadoRef.current[leccion.id] = nuevo.porcentaje;
    try {
      await guardarProgresoLeccion({
        userId: user.id,
        courseId: course.id,
        leccionId: leccion.id,
        porcentaje: nuevo.porcentaje,
        completada: nuevo.completada,
      });
    } catch (err) {
      console.warn('No se pudo guardar el avance de la lección:', err.message);
    }
  }, [user?.id, course?.id]);

  // Avance del video de la lección: se guarda cada 5 puntos y al llegar al
  // umbral, que es cuando la lección cuenta como vista.
  useEffect(() => {
    if (!leccionActual || leccionActual.implicita || leccionActual.tipo !== 'video' || esAdminReal) return;
    const guardado = ultimoGuardadoRef.current[leccionActual.id] ?? progresoLecRef.current[leccionActual.id]?.porcentaje ?? 0;
    const yaCompleta = progresoLecRef.current[leccionActual.id]?.completada;
    const cruzaUmbral = watchPercent >= UMBRAL_VIDEO && !yaCompleta;
    if (watchPercent - guardado >= 5 || cruzaUmbral) {
      void marcarProgreso(leccionActual, watchPercent, watchPercent >= UMBRAL_VIDEO);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchPercent]);

  // Si quedó abierto el examen de una visita anterior pero ahora faltan
  // lecciones (por ejemplo, se agregó una), se regresa a las lecciones.
  useEffect(() => {
    if (showExam && lecciones.length && !examenDisponible && !esAdmin) setShowExam(false);
  }, [showExam, lecciones.length, examenDisponible, esAdmin]);

  const navegables = leccionesConContenido(lecciones);
  const indiceActual = navegables.findIndex((l) => l.id === leccionActualId);
  const siguienteLeccion = indiceActual >= 0 ? navegables[indiceActual + 1] || null : null;
  const anteriorLeccion = indiceActual > 0 ? navegables[indiceActual - 1] : null;
  const numeroDe = (leccionId) => navegables.findIndex((l) => l.id === leccionId) + 1;
  // Con más de una lección hay temario, navegación Anterior/Siguiente y atajos.
  const conNavegacion = navegables.length > 1;
  const leccionesHechas = navegables.filter((l) => (l.implicita ? watchPercent >= UMBRAL_VIDEO : progresoLec[l.id]?.completada)).length;
  // Curso "en orden": las lecciones que aún no se pueden abrir. El
  // administrador (fuera de la vista de alumno) las abre todas.
  const bloqueadas = esAdmin ? new Set() : leccionesBloqueadas(lecciones, progresoLec, reglasCurso.orden_avance, watchPercent);
  const siguienteBloqueada = !!siguienteLeccion && bloqueadas.has(siguienteLeccion.id);
  const bloqueadaActual = !!leccionActualId && bloqueadas.has(leccionActualId);
  const avisoSiguienteBloqueada = leccionActual && !bloqueadaActual && !(leccionActual.implicita ? watchPercent >= UMBRAL_VIDEO : progresoLec[leccionActual.id]?.completada)
    ? 'Termina esta lección para pasar a la siguiente.'
    : 'Termina las lecciones anteriores para abrir la siguiente.';

  // ---- Interfaz del aula: temario en cajón (celular), modo enfoque y avisos --
  const [temarioAbierto, setTemarioAbierto] = useState(false);
  const cajonRef = useRef(null);
  const [seccionesPlegadas, setSeccionesPlegadas] = useState({});
  const [modoEnfoque, setModoEnfoque] = useState(() => {
    try { return localStorage.getItem('aulaModoEnfoque') === '1'; } catch { return false; }
  });
  const alternarEnfoque = () => {
    setModoEnfoque((activo) => {
      try { localStorage.setItem('aulaModoEnfoque', activo ? '0' : '1'); } catch { /* sin almacenamiento */ }
      return !activo;
    });
  };
  // Aviso breve al completar una lección o terminar todas: { tipo, ... }.
  const [avisoAula, setAvisoAula] = useState(null);
  // "Lo que te falta" (5 dic): { titulo, pendientes } al tocar algo que todavía no se abre.
  const [faltantes, setFaltantes] = useState(null);

  // Sección ("Módulo I") a la que pertenece cada lección, para el temario.
  const seccionDe = {};
  lecciones.reduce((seccion, l) => {
    if (l.tipo === 'seccion') return l.id;
    if (seccion != null) seccionDe[l.id] = seccion;
    return seccion;
  }, null);

  const permitirNavegacionAula = () => {
    const estado = evaluacionRef.current?.estadoSalida();
    if (estado?.enviando || calificandoRef.current || isGeneratingCert) {
      showToast(isGeneratingCert ? 'Espera a que termine la generación de tu certificado.' : 'Espera a que termine el envío de tu evaluación.', 'info');
      return false;
    }
    if (estado?.sinGuardar) return window.confirm('No se pudo guardar el borrador de tu evaluación. ¿Salir y perder esas respuestas?');
    // Contestó algo pero no envió: se avisa que no quedará guardada.
    if (estado?.sinEnviar) return window.confirm(`Aún no has enviado tu ${estado.tipo || 'evaluación'}. Si sales ahora, no se guardará. ¿Quieres salir de todos modos?`);
    return true;
  };
  const irAlPortal = (ruta = '/dashboard') => {
    if (permitirNavegacionAula()) navigate(ruta);
  };
  // "¿Qué me falta?" (9 dic): la barra de avance y el botón del certificado
  // abren la lista de lecciones pendientes y lo que pide el certificado.
  const abrirAvance = () => {
    setFaltantes({ avance: true, titulo: `Llevas ${avanceCurso}% del curso`, pendientes: pendientesAntes(lecciones, progresoLec, null, watchPercent) });
  };
  const abrirExamenFinal = () => {
    if (!examenDisponible && !esAdmin) {
      setFaltantes({ titulo: 'Para presentar el examen final', pendientes: pendientesAntes(lecciones, progresoLec, null, watchPercent) });
      return;
    }
    if (!permitirNavegacionAula()) return;
    setShowExam(true);
    setTemarioAbierto(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  // `desbloqueada`: la lección se acaba de abrir al marcar la actual (el
  // conjunto `bloqueadas` de este render todavía no lo sabe).
  const irALeccion = (leccionId, { desbloqueada = false } = {}) => {
    if (!desbloqueada && bloqueadas.has(leccionId)) {
      const destino = lecciones.find((l) => l.id === leccionId);
      setFaltantes({
        titulo: destino ? `Para abrir "${destino.titulo}"` : 'Para abrir esta lección',
        pendientes: pendientesAntes(lecciones, progresoLec, leccionId, watchPercent),
      });
      return;
    }
    if (!permitirNavegacionAula()) return;
    setShowExam(false);
    setLeccionActualId(leccionId);
    setTemarioAbierto(false);
    setAvisoAula(null);
    // Si la lección está en una sección plegada, se despliega.
    const seccion = seccionDe[leccionId];
    setSeccionesPlegadas((prev) => {
      if (seccion == null || !prev[seccion]) return prev;
      const siguiente = { ...prev };
      delete siguiente[seccion];
      return siguiente;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const completarLeccion = async (leccion) => {
    // Clase única de un curso sin lecciones: su avance es el del video.
    // El aviso "¡Lección completada!" lo muestra el aula al detectar el cambio.
    if (leccion?.implicita) {
      setWatchPercent(100);
      watchPercentRef.current = 100;
      return;
    }
    if (leccion?.tipo === 'video' && leccion.id === leccionActualId) {
      setWatchPercent(100);
      watchPercentRef.current = 100;
    }
    await marcarProgreso(leccion, 100, true);
  };

  // "Siguiente" (botones y flecha →): si la lección actual no está marcada,
  // pregunta antes de pasar (ver accionAlAvanzar). Se asigna más abajo.
  const avanzarRef = useRef(null);

  // Atajos: ← y → cambian de lección cuando no se está escribiendo ni
  // contestando una evaluación (ahí las flechas mueven entre opciones).
  useEffect(() => {
    if (!course || showExam) return undefined;
    const alTeclear = (e) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const el = e.target;
      if (el?.isContentEditable || /^(INPUT|TEXTAREA|SELECT|VIDEO|AUDIO|IFRAME)$/.test(el?.tagName || '')) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"], form.eval-paso') || el?.closest?.('.eval-alumno, [role="slider"]')) return;
      const destino = e.key === 'ArrowRight' ? siguienteLeccion : anteriorLeccion;
      if (!destino) return;
      e.preventDefault();
      if (e.key === 'ArrowRight' && avanzarRef.current) {
        avanzarRef.current();
        return;
      }
      if (e.key === 'ArrowRight' && siguienteBloqueada) {
        showToast(avisoSiguienteBloqueada, 'info');
        return;
      }
      setLeccionActualId(destino.id);
      setAvisoAula(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [course, showExam, siguienteLeccion, anteriorLeccion, siguienteBloqueada, avisoSiguienteBloqueada, showToast]);

  // Curso en orden: si la lección abierta quedó bloqueada (por ejemplo, el
  // administrador pasó a la vista de alumno), se va a la primera pendiente.
  useEffect(() => {
    if (!bloqueadaActual) return;
    const destino = navegables.find((l) => !bloqueadas.has(l.id) && !progresoLec[l.id]?.completada) || navegables[0];
    if (destino) setLeccionActualId(destino.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloqueadaActual]);

  // El cajón de lecciones se cierra con Escape.
  useEffect(() => {
    if (!temarioAbierto) return undefined;
    const previo = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    cajonRef.current?.focus();
    const alTeclear = (e) => {
      if (e.key === 'Escape') setTemarioAbierto(false);
      if (e.key !== 'Tab') return;
      const lista = [...(cajonRef.current?.querySelectorAll('button:not([disabled]), a[href]') || [])].filter(el => el.offsetParent !== null);
      const primero = lista[0]; const ultimo = lista[lista.length - 1];
      if (!primero) return;
      if (e.shiftKey && (document.activeElement === primero || document.activeElement === cajonRef.current)) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && (document.activeElement === ultimo || document.activeElement === cajonRef.current)) { e.preventDefault(); primero.focus(); }
    };
    window.addEventListener('keydown', alTeclear);
    return () => {
      window.removeEventListener('keydown', alTeclear);
      document.body.style.overflow = overflow;
      if (document.contains(previo)) previo?.focus();
    };
  }, [temarioAbierto]);

  // La lección actual queda visible en el temario lateral.
  useEffect(() => {
    if (!leccionActualId) return;
    document.querySelector('.temario--escritorio .temario-item--actual')?.scrollIntoView({ block: 'nearest' });
  }, [leccionActualId]);

  // Detecta cuándo se completa la lección abierta (o todas) para avisar y
  // sugerir lo siguiente. Al cambiar de lección solo se toma el estado inicial.
  const leccionHecha = leccionActual
    ? (leccionActual.implicita ? watchPercent >= UMBRAL_VIDEO : !!progresoLec[leccionActual.id]?.completada)
    : false;
  const estadoVistoRef = useRef({ id: null, hecha: false, todo: false });
  useEffect(() => {
    const previo = estadoVistoRef.current;
    estadoVistoRef.current = { id: leccionActualId, hecha: leccionHecha, todo: examenDisponible };
    if (!leccionActualId || previo.id !== leccionActualId) return;
    if (!previo.todo && examenDisponible) {
      setAvisoAula({ tipo: 'curso' });
    } else if (!previo.hecha && leccionHecha) {
      setAvisoAula({ tipo: 'leccion', leccionId: leccionActualId });
    }
  }, [leccionActualId, leccionHecha, examenDisponible]);

  // El aviso de lección se va solo; la celebración del curso se queda más.
  useEffect(() => {
    if (!avisoAula) return undefined;
    const t = setTimeout(() => setAvisoAula(null), avisoAula.tipo === 'curso' ? 20000 : 9000);
    return () => clearTimeout(t);
  }, [avisoAula]);

  // ---- Avance sin "Marcar como completada" ----------------------------------
  // La lección abierta la puede marcar el propio alumno (lectura, PDF, web o
  // un video que no mide su avance). El administrador nunca: su avance no cuenta.
  const marcableActual = !!leccionActual && !esAdminReal && !bloqueadaActual && !showExam && (
    (!leccionActual.implicita && !videoMedible && leccionActual.tipo !== 'tarea' && !TIPOS_DEL_SERVIDOR.includes(leccionActual.tipo))
    || videoSinMedir
  );
  // Lectura, PDF y web se marcan solas tras un rato con la pestaña visible.
  const segundosAuto = segundosParaCompletar(leccionActual);
  const contenidoAutoListo = leccionActual?.tipo === 'pdf'
    ? !!materialUrl
    : !!paginaActual || !!String(leccionActual?.contenido?.texto || '').trim();
  const autoCompletarActivo = !!segundosAuto && marcableActual && !leccionHecha && contenidoAutoListo
    && TIPOS_AUTOCOMPLETAR.includes(leccionActual?.tipo);

  // Aviso "¿Ya terminaste esta lección?" al pasar a la siguiente sin marcarla.
  const [avisoMarcar, setAvisoMarcar] = useState(null); // { soloMarcar, destinoId }
  const avanzar = () => {
    if (!siguienteLeccion) return;
    let seAbreAlMarcar = false;
    if (siguienteBloqueada && marcableActual) {
      const conActual = { ...progresoLec, [leccionActual.id]: { porcentaje: 100, completada: true } };
      seAbreAlMarcar = !leccionesBloqueadas(lecciones, conActual, reglasCurso.orden_avance, watchPercent).has(siguienteLeccion.id);
    }
    const accion = accionAlAvanzar({ hecha: leccionHecha, marcable: marcableActual, siguienteBloqueada, seAbreAlMarcar });
    if (accion === 'ir') irALeccion(siguienteLeccion.id);
    else if (accion === 'bloqueada') showToast(avisoSiguienteBloqueada, 'info');
    // Para avanzar hay que marcarla (30 nov): ya no se ofrece "Seguir sin marcar".
    else setAvisoMarcar({ soloMarcar: true, destinoId: siguienteLeccion.id });
  };
  useEffect(() => { avanzarRef.current = avanzar; });
  const marcarYSeguir = () => {
    const aviso = avisoMarcar;
    setAvisoMarcar(null);
    if (!aviso || !leccionActual) return;
    // Sin esperar al guardado: el avance local cambia ya y se pasa a la siguiente.
    void completarLeccion(leccionActual);
    irALeccion(aviso.destinoId, { desbloqueada: true });
  };
  const seguirSinMarcar = () => {
    const aviso = avisoMarcar;
    setAvisoMarcar(null);
    if (aviso) irALeccion(aviso.destinoId);
  };

  const handleEntregarTarea = async (e) => {
    e.preventDefault();
    if (!leccionActual || (!textoEntrega.trim() && !archivoEntrega)) return;
    if (archivoEntrega && archivoEntrega.size > 20 * 1024 * 1024) {
      showToast('El archivo supera los 20 MB permitidos.', 'error');
      return;
    }
    setEntregando(true);
    try {
      await entregarTarea({
        userId: user.id,
        courseId: course.id,
        leccionId: leccionActual.id,
        texto: textoEntrega,
        archivo: archivoEntrega,
      });
      // La tarea entregada cuenta como completada; si el administrador la
      // rechaza, la lección se reabre.
      await marcarProgreso(leccionActual, 100, true);
      setTextoEntrega('');
      setArchivoEntrega(null);
      setEntregas(await cargarEntregas(user.id, leccionActual.id));
      showToast('Tarea entregada. Te avisaremos cuando esté revisada.', 'success');
    } catch (err) {
      showToast(`No se pudo entregar la tarea: ${err.message}`, 'error');
    } finally {
      setEntregando(false);
    }
  };

  const [isGeneratingCert, setIsGeneratingCert] = useState(false);
  useEffect(() => {
    const salir = (e) => {
      if (calificandoRef.current || isGeneratingCert) { e.preventDefault(); e.returnValue = ''; }
    };
    window.addEventListener('beforeunload', salir);
    return () => window.removeEventListener('beforeunload', salir);
  }, [isGeneratingCert]);
  const [generatedCertUrl, setGeneratedCertUrl] = useState('');
  // Certificado que devolvió el servidor (aunque su imagen aún no exista).
  const [certificadoEmitido, setCertificadoEmitido] = useState(null);

  // Reset maxTimeWatchedRef when course changes
  useEffect(() => {
    maxTimeWatchedRef.current = 0;
  }, [id]);

  // Define tracking callbacks first so they can be safely referenced by players
  const startTrackingProgress = useCallback(() => {
    if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    progressIntervalRef.current = setInterval(() => {
      if (playerRef.current && playerRef.current.getCurrentTime && playerRef.current.getDuration) {
        const currentTime = playerRef.current.getCurrentTime();
        const duration = playerRef.current.getDuration();
        if (duration > 0) {
          // Los reproductores medibles pueden retomar el avance guardado.
          if (retomarVideoRef.current) {
            retomarVideoRef.current = false;
            const guardado = watchPercentRef.current;
            if (guardado > 0 && guardado < 100) {
              const segundo = Math.floor((guardado / 100) * duration);
              maxTimeWatchedRef.current = segundo;
              playerRef.current.seekTo(segundo, true);
              return;
            }
          }
          // Initialize maxTimeWatchedRef if it is 0 but we have saved progress
          if (maxTimeWatchedRef.current === 0 && watchPercentRef.current > 0) {
            maxTimeWatchedRef.current = (watchPercentRef.current / 100) * duration;
          }

          // Anti-cheat: prevent scrubbing past maxTimeWatched + 3s
          if (currentTime > maxTimeWatchedRef.current + 3) {
            playerRef.current.seekTo(maxTimeWatchedRef.current, true);
          } else {
            maxTimeWatchedRef.current = Math.max(maxTimeWatchedRef.current, currentTime);
            const percent = Math.floor((maxTimeWatchedRef.current / duration) * 100);
            setWatchPercent(prev => Math.max(prev, percent));
          }
        }
      }
    }, 1000);
  }, []);

  const stopTrackingProgress = useCallback(() => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
  }, []);

  // Fetch course, questions, and all courses for recommendations
  useEffect(() => {
    const loadClassroomData = async () => {
      setLoading(true);
      let cursoCargado = null;
      let preguntasCargadas = [];
      try {
        // Fetch specific course
        const { data: c, error: cError } = await supabase
          .from('courses')
          .select('*')
          .eq('id', Number(id))
          .single();
        if (cError) throw cError;

        // Fetch questions
        // Sin la respuesta correcta: esa nunca sale del servidor, que es quien
        // califica (ver netlify/functions/examen-calificar.js).
        const { data: dbQuestions, error: questionsError } = await supabase
          .from('questions')
          .select('id, course_id, question_text, options')
          .eq('course_id', c.id)
          .order('id', { ascending: true });
        if (questionsError) throw questionsError;

        const courseData = {
          id: c.id,
          title: c.title,
          description: c.description,
          duracion: c.duracion,
          modalidad: c.modalidad,
          requisitos: c.requisitos,
          image: c.image_url,
          link: c.link || '',
          youtube_video_id: c.youtube_video_id,
          certificado_template_url: c.certificado_template_url,
          certificado_x: c.certificado_x,
          certificado_y: c.certificado_y,
          certificado_font_size: c.certificado_font_size,
          // Letra del nombre (certificado-tipografia.sql); sin la migración, la de siempre.
          certificado_fuente: c.certificado_fuente,
          certificado_color: c.certificado_color,
          certificado_peso: c.certificado_peso,
          minAprobacion: c.min_aprobacion,
          activo: c.activo,
          category_id: c.category_id,
          tipo: c.tipo || 'gratis',
          precio_mxn: c.precio_mxn,
          vigencia_meses: c.vigencia_meses || null,
          questions: dbQuestions || []
        };

        cursoCargado = courseData;
        preguntasCargadas = dbQuestions || [];
      } catch (err) {
        console.warn('Supabase fetch failed, trying local fallback:', err.message);
        const saved = localStorage.getItem('courses');
        if (saved) {
          const coursesList = JSON.parse(saved);
          const found = coursesList.find(c => Number(c.id) === Number(id));
          if (found) {
            cursoCargado = found;
            preguntasCargadas = found.questions || [];
          }
        }
      }

      // Solo entra quien está inscrito (o es administrador). La verificación
      // corre también sobre el curso que venga del respaldo local, para que no
      // sea una forma de brincarse el control.
      if (cursoCargado) {
        let permitido = false;
        let errorVerificando = false;
        try {
          permitido = await puedeEntrar(user.id, cursoCargado.id, profile?.rol === 'admin');
        } catch (errAcceso) {
          console.warn('No se pudo verificar la inscripción:', errAcceso.message);
          errorVerificando = true;
        }

        // Una cuenta nueva puede inscribirse o comprar, pero sus cursos se
        // abren hasta que un administrador le da acceso (y le asigna grupo).
        const enRevision = permitido && profile?.rol !== 'admin' && profile?.aprobado === false;

        // Reglas del curso y certificado previo: deciden si el acceso ya venció
        // y cómo se termina el curso.
        const reglas = (await cargarReglasCurso(cursoCargado.id).catch(() => null)) || REGLAS_BASE;
        const { data: certPrevio } = await supabase
          .from('certificates')
          .select('id, user_id, course_id, folio, score, pdf_url, created_at')
          .eq('user_id', user.id)
          .eq('course_id', cursoCargado.id)
          .limit(1);
        const yaCertificado = !!certPrevio?.length;
        setReglasCurso(reglas);
        setTieneCertificado(yaCertificado);
        setCertificadoEmitido(certPrevio?.[0] || null);
        setGeneratedCertUrl(certPrevio?.[0]?.pdf_url || '');
        if (certPrevio?.[0]?.score != null) setExamScore(Number(certPrevio[0].score));

        // Curso por generación: se abre cuando el alumno está en un grupo y
        // llega la fecha de inicio (acceso-por-grupo.sql).
        let esperandoGrupo = null;
        let abiertoDesde = null;
        if (permitido && !enRevision && profile?.rol !== 'admin' && reglas.modo_acceso === 'grupo') {
          const apertura = await cargarMiApertura(cursoCargado.id);
          if (!apertura.abierto) esperandoGrupo = { abreEn: apertura.abreEn, conGrupo: apertura.conGrupo };
          abiertoDesde = apertura.abiertoDesde;
        }

        let vencido = null;
        if (permitido && !enRevision && !esperandoGrupo && profile?.rol !== 'admin' && reglas.dias_acceso) {
          const { data: inscripcion } = await supabase
            .from('inscripciones')
            .select('created_at')
            .eq('user_id', user.id)
            .eq('course_id', cursoCargado.id)
            .maybeSingle();
          // En cursos por generación los días cuentan desde que abrió su grupo.
          const desde = abiertoDesde && inscripcion?.created_at && abiertoDesde > new Date(inscripcion.created_at)
            ? abiertoDesde.toISOString() : inscripcion?.created_at;
          const vence = venceAcceso(reglas, desde);
          if (vence && vence < new Date() && !(reglas.conservar_acceso && yaCertificado)) vencido = vence;
        }

        if (permitido && !enRevision && !vencido && !esperandoGrupo) {
          const video = await cargarVideoCurso(cursoCargado.id, cursoCargado.youtube_video_id);

          // Lecciones y avance. Si falla la carga, el curso sigue funcionando
          // como una sola clase con su video.
          let listaLecciones = null;
          let progreso = {};
          try {
            listaLecciones = await cargarLecciones(cursoCargado.id, { incluirNoPublicadas: esAdmin });
            if (listaLecciones?.length) progreso = await cargarProgresoLecciones(user.id, cursoCargado.id);
          } catch (errLecciones) {
            console.warn('No se pudieron cargar las lecciones:', errLecciones.message);
          }
          const lista = listaLecciones?.length ? listaLecciones : [leccionImplicita(cursoCargado, video)];

          // En un curso de una sola clase el avance vive en student_progress;
          // se toma el mayor entre la base y este navegador para no perderlo.
          if (lista[0].implicita) {
            const { data: prog } = await supabase
              .from('student_progress')
              .select('watch_percent')
              .eq('user_id', user.id)
              .eq('course_id', cursoCargado.id)
              .maybeSingle();
            const local = parseInt(localStorage.getItem(`watchPercent_${user.id}_${cursoCargado.id}`) || '0', 10);
            const inicial = Math.max(prog?.watch_percent || 0, local || 0);
            setWatchPercent(inicial);
            watchPercentRef.current = inicial;
          }

          setLecciones(lista);
          setProgresoLec(progreso);
          // Se abre la primera lección pendiente: el alumno retoma donde se quedó.
          const conContenido = leccionesConContenido(lista);
          const pendiente = conContenido.find((l) => !l.implicita && !progreso[l.id]?.completada);
          // Desde el inicio del portal se puede abrir una lección concreta
          // (?leccion=ID: una tarea pendiente, una sesión en vivo).
          const pedida = new URLSearchParams(window.location.search).get('leccion');
          if (pedida) {
            const u = new URL(window.location.href);
            u.searchParams.delete('leccion');
            window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash);
          }
          // En un curso "en orden" no se entra a una lección bloqueada: se
          // abre la primera pendiente.
          const cerradas = profile?.rol === 'admin' && !leerVistaAlumno()
            ? new Set()
            : leccionesBloqueadas(lista, progreso, reglas.orden_avance);
          const elegida = pedida ? conContenido.find((l) => String(l.id) === pedida && !cerradas.has(l.id)) : null;
          setLeccionActualId((elegida || pendiente || conContenido[0] || lista[0]).id);

          setCourse({ ...cursoCargado, youtube_video_id: video });
          setQuestions(preguntasCargadas);
          setAcceso({ permitido: true });
          cargarBiblioteca(cursoCargado.id)
            .then((lista) => setBiblioteca(lista || []))
            .catch((err) => console.warn('No se pudo cargar la biblioteca:', err.message));
        } else {
          setCourse(null);
          // Una solicitud pendiente sigue vigente aunque se recargue la página.
          if (user?.id) {
            supabase
              .from('solicitudes_inscripcion')
              .select('estado')
              .eq('user_id', user.id)
              .eq('course_id', cursoCargado.id)
              .maybeSingle()
              .then(({ data }) => setSolicitudEnviada(data?.estado === 'pendiente'), () => {});
          }
          setAcceso({
            permitido: false,
            errorVerificando,
            enRevision,
            vencido,
            esperandoGrupo,
            curso: {
              id: cursoCargado.id,
              title: cursoCargado.title,
              description: cursoCargado.description,
              image: cursoCargado.image,
              tipo: cursoCargado.tipo,
              precio_mxn: cursoCargado.precio_mxn,
            },
          });
        }
      }

      // Fetch all courses for recommendations
      try {
        const { data: dbCourses, error: catalogError } = await supabase
          .from('courses')
          .select('*')
          .order('id', { ascending: true });
        if (catalogError) throw catalogError;
        if (dbCourses) {
          setCatalogCourses(dbCourses.filter(c => c.activo !== false));
        } else {
          const saved = localStorage.getItem('courses');
          setCatalogCourses(saved ? JSON.parse(saved) : []);
        }
      } catch {
        const saved = localStorage.getItem('courses');
        setCatalogCourses(saved ? JSON.parse(saved) : []);
      } finally {
        setLoading(false);
      }
    };

    // Se espera a tener al usuario: sin él no hay contra qué verificar la
    // inscripción. Se repite cuando llega el perfil por si resulta ser admin.
    if (id && user?.id) {
      loadClassroomData();
    }
  }, [id, user?.id, profile?.rol, profile?.aprobado, esAdmin]);

  // Classroom Comments/Doubts Logic
  // Nombre, foto y rol de los autores: la función perfiles_publicos los da
  // aunque las reglas de `profiles` no dejen leer el perfil de otros. Si
  // todavía no existe (antes de endurecimiento.sql), se queda lo que trajo la
  // consulta, como antes.
  const completarAutores = async (lista) => {
    const ids = [...new Set(lista.map((c) => c.user_id).filter(Boolean))];
    if (!ids.length) return lista;
    const { data, error } = await supabase.rpc('perfiles_publicos', { p_ids: ids });
    if (error) {
      if (!['PGRST202', '42883'].includes(error.code)) console.warn('No se pudieron leer los autores:', error.message);
      return lista;
    }
    const porId = new Map((data || []).map((p) => [p.id, p]));
    return lista.map((c) => {
      const pub = porId.get(c.user_id);
      if (!pub) return c;
      return {
        ...c,
        profiles: {
          ...(c.profiles || {}),
          nombre_completo: pub.nombre || c.profiles?.nombre_completo,
          avatar_url: pub.avatar_url ?? c.profiles?.avatar_url,
          rol: pub.rol || c.profiles?.rol,
        },
      };
    });
  };

  const [commentsError, setCommentsError] = useState('');
  const [commentFormError, setCommentFormError] = useState('');
  const [replyErrors, setReplyErrors] = useState({});

  const fetchComments = useCallback(async () => {
    if (!course?.id) return;
    setLoadingComments(true);
    setCommentsError('');
    try {
      const { data, error } = await supabase
        .from('classroom_comments')
        .select(`
          id,
          course_id,
          user_id,
          content,
          parent_id,
          created_at,
          profiles:user_id (
            nombre_completo,
            avatar_url,
            rol,
            grado,
            pais
          )
        `)
        .eq('course_id', course.id)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setComments(await completarAutores(data || []));
    } catch (err) {
      console.warn('No se pudieron cargar las dudas del curso:', err.message);
      setCommentsError(err.message || 'No se pudieron cargar las dudas.');
    } finally {
      setLoadingComments(false);
    }
  }, [course?.id]);

  useEffect(() => {
    if (course?.id) {
      fetchComments();
    }
  }, [course?.id, fetchComments]);

  // Si falla, se muestra el error y el texto se conserva para reintentar.
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !user || !course) return;
    setSubmittingComment(true);
    setCommentFormError('');

    try {
      const { error } = await supabase
        .from('classroom_comments')
        .insert([{
          course_id: course.id,
          user_id: user.id,
          content: newComment,
          parent_id: null
        }]);

      if (error) throw error;
      showToast('Pregunta publicada con éxito', 'success');
      setNewComment('');
      fetchComments();
    } catch (err) {
      console.warn('No se pudo publicar la pregunta:', err.message);
      setCommentFormError(`No se pudo publicar tu pregunta: ${err.message}. Tu texto sigue aquí; intenta de nuevo.`);
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleAddReply = async (e, parentId) => {
    e.preventDefault();
    if (!course || !user) return;
    const replyText = replyTexts[parentId] || '';
    if (!replyText.trim()) return;
    setSubmittingComment(true);
    setReplyErrors((prev) => ({ ...prev, [parentId]: '' }));

    try {
      const { error } = await supabase
        .from('classroom_comments')
        .insert([{
          course_id: course.id,
          user_id: user.id,
          content: replyText,
          parent_id: parentId
        }]);

      if (error) throw error;
      showToast('Respuesta publicada con éxito', 'success');
      setReplyTexts(prev => ({ ...prev, [parentId]: '' }));
      setActiveReplyBox(null);
      fetchComments();
    } catch (err) {
      console.warn('No se pudo publicar la respuesta:', err.message);
      setReplyErrors((prev) => ({ ...prev, [parentId]: `No se pudo publicar tu respuesta: ${err.message}. Tu texto sigue aquí; intenta de nuevo.` }));
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!course) return;
    
    const comment = comments.find(c => c.id === commentId);
    if (comment) {
      const isOwnComment = user && comment.user_id === user.id;
      const isAdmin = profile && profile.rol === 'admin';
      const isWithin5Minutes = comment.created_at ? (new Date().getTime() - safeNewDate(comment.created_at).getTime()) / (1000 * 60) <= 5 : true;
      
      if (!isAdmin && (!isOwnComment || !isWithin5Minutes)) {
        showToast('Solo puedes eliminar comentarios creados en los últimos 5 minutos', 'error');
        return;
      }
    }

    const confirmed = await showConfirm('¿Estás seguro de que deseas eliminar este comentario?', 'Confirmar Eliminación');
    if (!confirmed) return;

    try {
      const { error } = await supabase
        .from('classroom_comments')
        .delete()
        .eq('id', commentId);

      if (error) throw error;
      showToast('Comentario eliminado con éxito', 'success');
      fetchComments();
    } catch (err) {
      console.error('Error deleting comment:', err);
      showToast('No se pudo eliminar el comentario', 'error');
    }
  };

  // YouTube API Script loading
  useEffect(() => {
    if (!window.YT && !document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.onerror = () => {
        console.warn('No se pudo cargar la API de YouTube; se usará el reproductor compatible.');
        setYtApiFailed(true);
      };
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    }
  }, []);

  const initYoutubePlayer = useCallback((videoId) => {
    if (playerRef.current) {
      playerRef.current.destroy();
    }

    const cleanVideoId = getYouTubeVideoId(videoId);
    if (!cleanVideoId) {
      setYoutubeError({ code: 2, fatal: true, message: getYouTubePlayerError(2) });
      return;
    }

    try {
      playerRef.current = new window.YT.Player('youtube-classroom-player', {
        height: '100%',
        width: '100%',
        videoId: cleanVideoId,
        playerVars: {
          playsinline: 1,
          rel: 0,
          controls: 1,
          origin: window.location.origin,
          widget_referrer: window.location.href
        },
        events: {
          onReady: () => {
            setYoutubeError(null);
          },
          onStateChange: (event) => {
            if (event.data === window.YT.PlayerState.PLAYING) {
              startTrackingProgress();
            } else {
              stopTrackingProgress();
            }
          },
          onError: (event) => {
            const code = Number(event.data);
            const fatal = [2, 100, 101, 150].includes(code);
            console.error(`YouTube Player error ${code}:`, getYouTubePlayerError(code));
            stopTrackingProgress();
            setYoutubeError({ code, fatal, message: getYouTubePlayerError(code) });

            if (!fatal) {
              // Error 5/153 can recover through a regular iframe with an explicit referrer/origin.
              setYtApiFailed(true);
            }
          }
        }
      });
    } catch (err) {
      console.error('Error initializing YouTube Player:', err);
      setYoutubeError({ fatal: false, message: 'No se pudo iniciar la API de YouTube.' });
      setYtApiFailed(true);
    }
  }, [startTrackingProgress, stopTrackingProgress]);

  useEffect(() => {
    let checkYoutubeAPI;
    let fallbackTimeout;

    if (course && videoYoutube && !showExam) {
      setYtApiFailed(false);
      setYoutubeError(null);

      checkYoutubeAPI = setInterval(() => {
        if (window.YT && window.YT.Player) {
          initYoutubePlayer(videoYoutube);
          clearInterval(checkYoutubeAPI);
          clearTimeout(fallbackTimeout);
        }
      }, 500);

      // Si después de 3 segundos la API de YT no cargó (por adblockers o red lenta), usamos un iframe estándar
      fallbackTimeout = setTimeout(() => {
        if (!window.YT || !window.YT.Player) {
          clearInterval(checkYoutubeAPI);
          setYtApiFailed(true);
        }
      }, 3000);
    }
    return () => {
      if (checkYoutubeAPI) clearInterval(checkYoutubeAPI);
      if (fallbackTimeout) clearTimeout(fallbackTimeout);
      stopTrackingProgress();
      // Solo se desmonta el reproductor de YouTube: el de Vimeo o el de un
      // archivo se limpian solos.
      if (videoYoutube && playerRef.current) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    };
  }, [course, videoYoutube, showExam, initYoutubePlayer, stopTrackingProgress]);

  // Vimeo: mismo registro de avance que YouTube, con su propio reproductor.
  useEffect(() => {
    const fuente = detectarVideo(videoActual);
    if (!course || showExam || fuente?.proveedor !== 'vimeo' || !vimeoRef.current) return undefined;
    let cancelado = false;
    let reproductor = null;

    crearReproductorVimeo(vimeoRef.current, fuente, {
      alReproducir: startTrackingProgress,
      alDetener: stopTrackingProgress,
      alFallar: (message) => {
        stopTrackingProgress();
        setYoutubeError({ fatal: true, message });
      },
    })
      .then((r) => {
        if (cancelado) { r.destroy(); return; }
        reproductor = r;
        playerRef.current = r;
      })
      .catch(() => setYoutubeError({ fatal: true, message: 'No se pudo cargar el reproductor de Vimeo.' }));

    return () => {
      cancelado = true;
      stopTrackingProgress();
      if (reproductor) {
        reproductor.destroy();
        if (playerRef.current === reproductor) playerRef.current = null;
      }
    };
  }, [course, videoActual, showExam, startTrackingProgress, stopTrackingProgress]);

  // Archivo de video (.mp4): el <video> del navegador, con el mismo registro.
  const conectarVideoHtml = useCallback((elemento) => {
    if (!elemento) return undefined;
    const adaptador = adaptarVideoHtml(elemento);
    playerRef.current = adaptador;
    return () => {
      if (playerRef.current === adaptador) playerRef.current = null;
    };
  }, []);

  // Persist local player states
  useEffect(() => {
    if (!user?.id) return;
    localStorage.setItem(`watchPercent_${user.id}_${id}`, avanceCurso);
  }, [avanceCurso, id, user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    localStorage.setItem(`showExam_${user.id}_${id}`, showExam);
  }, [showExam, id, user?.id]);

  // Un solo ciclo sincroniza actividad y progreso para evitar escrituras duplicadas.
  useEffect(() => {
    if (!user?.id || !course?.id || !course?.title) return;

    // Reset session track refs for this course
    activeSessionStartRef.current = Date.now();
    accumulatedTimeSpentRef.current = 0;
    accumulatedSessionDurationRef.current = 0;
    initialTimeSpentRef.current = 0;
    initialSessionDurationRef.current = 0;

    const getActionText = () => {
      if (showExam) {
        return `Realizando examen de: ${course.title}`;
      }
      return `Estudiando curso: ${course.title}`;
    };

    const loadInitialDurations = async () => {
      let initTimeSpent = 0;
      try {
        const progressKey = `${user.id}_${course.id}`;
        const allProgKey = 'backup_all_student_progress';
        const savedProg = localStorage.getItem(allProgKey);
        if (savedProg) {
          const allProgress = JSON.parse(savedProg);
          if (allProgress[progressKey]) {
            initTimeSpent = allProgress[progressKey].time_spent || 0;
          }
        }
      } catch (error) {
        console.warn('No se pudo leer el respaldo local de progreso:', error.message);
      }

      try {
        const { data: dbProg, error: progressError } = await supabase
          .from('student_progress')
          .select('time_spent')
          .eq('user_id', user.id)
          .eq('course_id', course.id)
          .maybeSingle();
        if (progressError) throw progressError;
        if (dbProg && dbProg.time_spent > initTimeSpent) {
          initTimeSpent = dbProg.time_spent;
        }
      } catch (error) {
        console.warn('No se pudo cargar el tiempo inicial del curso:', error.message);
      }
      initialTimeSpentRef.current = initTimeSpent;

      let initSessionDuration = 0;
      try {
        const allKey = 'backup_all_student_activities';
        const savedAll = localStorage.getItem(allKey);
        if (savedAll) {
          const allActs = JSON.parse(savedAll);
          if (allActs[user.id]) {
            initSessionDuration = allActs[user.id].session_duration || 0;
          }
        }
      } catch (error) {
        console.warn('No se pudo leer el respaldo local de actividad:', error.message);
      }

      try {
        const { data: dbAct, error: activityError } = await supabase
          .from('student_activity')
          .select('session_duration')
          .eq('user_id', user.id)
          .maybeSingle();
        if (activityError) throw activityError;
        if (dbAct && dbAct.session_duration > initSessionDuration) {
          initSessionDuration = dbAct.session_duration;
        }
      } catch (error) {
        console.warn('No se pudo cargar la duración inicial de la sesión:', error.message);
      }
      initialSessionDurationRef.current = initSessionDuration;
    };

    // Calculate elapsed time, add to accumulated totals, and sync both tables to DB
    const syncProgressAndActivity = async (isOnlineState) => {
      let elapsedSeconds = 0;
      if (activeSessionStartRef.current !== null) {
        elapsedSeconds = Math.round((Date.now() - activeSessionStartRef.current) / 1000);
        if (elapsedSeconds > 0) {
          accumulatedTimeSpentRef.current += elapsedSeconds;
          accumulatedSessionDurationRef.current += elapsedSeconds;
        }
        activeSessionStartRef.current = isOnlineState ? Date.now() : null;
      }

      const totalTimeSpent = initialTimeSpentRef.current + accumulatedTimeSpentRef.current;
      const totalSessionDuration = initialSessionDurationRef.current + accumulatedSessionDurationRef.current;
      
      const action = isOnlineState ? getActionText() : 'Desconectado';
      const lastActive = isOnlineState ? new Date().toISOString() : new Date(Date.now() - 15 * 60 * 1000).toISOString();

      try {
        const allKey = 'backup_all_student_activities';
        const savedAll = localStorage.getItem(allKey);
        const allActivities = savedAll ? JSON.parse(savedAll) : {};
        
        allActivities[user.id] = {
          user_id: user.id,
          session_duration: totalSessionDuration,
          last_active_at: lastActive,
          current_action: action,
          updated_at: new Date().toISOString()
        };
        localStorage.setItem(allKey, JSON.stringify(allActivities));
      } catch (err) {
        console.warn('Error saving local activity:', err);
      }

      try {
        const { error: activityError } = await supabase
          .from('student_activity')
          .upsert({
            user_id: user.id,
            session_duration: totalSessionDuration,
            last_active_at: lastActive,
            current_action: action,
            updated_at: new Date().toISOString()
          }, { onConflict: 'user_id' });
        if (activityError) throw activityError;
      } catch (error) {
        console.warn('No se pudo sincronizar la actividad del alumno:', error.message);
      }

      try {
        const progressKey = `${user.id}_${course.id}`;
        const allProgKey = 'backup_all_student_progress';
        const savedProg = localStorage.getItem(allProgKey);
        const allProgress = savedProg ? JSON.parse(savedProg) : {};
        
        allProgress[progressKey] = {
          user_id: user.id,
          course_id: course.id,
          watch_percent: avanceCursoRef.current,
          time_spent: totalTimeSpent,
          updated_at: new Date().toISOString()
        };
        localStorage.setItem(allProgKey, JSON.stringify(allProgress));
      } catch (err) {
        console.warn('Error saving local progress:', err);
      }

      try {
        const { error: progressError } = await supabase
          .from('student_progress')
          .upsert({
            user_id: user.id,
            course_id: course.id,
            watch_percent: avanceCursoRef.current,
            time_spent: totalTimeSpent,
            updated_at: new Date().toISOString()
          }, { onConflict: 'user_id,course_id' });
        if (progressError) throw progressError;
      } catch (error) {
        console.warn('No se pudo sincronizar el progreso del alumno:', error.message);
      }
    };

    let initialized = false;
    let finished = false;
    let disposed = false;

    void loadInitialDurations().then(() => {
      if (disposed) return;
      initialized = true;
      return syncProgressAndActivity(true);
    });

    const timer = setInterval(() => {
      if (initialized && !finished) {
        void syncProgressAndActivity(true);
      }
    }, 15000);

    const finishTracking = () => {
      if (!initialized || finished) return;
      finished = true;
      void syncProgressAndActivity(false);
    };

    window.addEventListener('pagehide', finishTracking);

    return () => {
      clearInterval(timer);
      finishTracking();
      disposed = true;
      window.removeEventListener('pagehide', finishTracking);
    };
  }, [user?.id, course?.id, course?.title, showExam]);

  useEffect(() => {
    if (!user?.id) return;
    localStorage.setItem(`examAnswers_${user.id}_${id}`, JSON.stringify(examAnswers));
    // Las respuestas van por número de pregunta: se guarda qué preguntas eran.
    if (questions?.length) {
      try { localStorage.setItem(`examAnswersFirma_${user.id}_${id}`, questions.map((q) => q.id).join(',')); } catch { /* sin almacenamiento */ }
    }
  }, [examAnswers, id, user?.id, questions]);

  // Si el administrador editó el examen, las respuestas guardadas ya no
  // corresponden a las preguntas: se descartan en vez de enviarlas.
  useEffect(() => {
    if (!user?.id || !questions?.length) return;
    let firma = null;
    try { firma = localStorage.getItem(`examAnswersFirma_${user.id}_${id}`); } catch { /* sin almacenamiento */ }
    if (firma && firma !== questions.map((q) => q.id).join(',')) setExamAnswers({});
  }, [questions, id, user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    const esKey = `examScore_${user.id}_${id}`;
    if (examScore !== null) {
      localStorage.setItem(esKey, examScore);
    } else {
      localStorage.removeItem(esKey);
    }
  }, [examScore, id, user?.id]);

  // El navegador ya no conoce las respuestas: manda lo que eligió el alumno y
  // el servidor devuelve la calificación (y registra el intento).
  const handleEvaluateExam = async () => {
    if (!course || calificandoRef.current) return;
    calificandoRef.current = true;
    setCalificando(true);
    try {
      const respuestas = {};
      (questions || []).forEach((q, i) => {
        if (examAnswers[i] != null) respuestas[q.id ?? i] = examAnswers[i];
      });

      const resultado = await calificarEnServidor(course.id, respuestas);
      setExamScore(resultado.calificacion);

      if (resultado.aprobado) {
        await generateCertificate();
      } else {
        showAlert(
          `Tu calificación fue de ${resultado.calificacion}% (${resultado.correctas} de ${resultado.total}). Necesitas un mínimo de ${resultado.minimo}% para aprobar. Vuelve a intentarlo.`,
          'Examen no aprobado'
        );
        setExamAnswers({});
        setPreguntaFinalActual(0);
        setRevisandoFinal(false);
      }
    } catch (err) {
      showAlert(err.message, 'No se pudo calificar');
    } finally {
      calificandoRef.current = false;
      setCalificando(false);
    }
  };

  // Sin examen final el servidor calcula la calificación (promedio de la mejor
  // calificación de cada examen de lección, o 100) al emitir el certificado.
  const obtenerCertificadoPorRegla = async () => {
    if (!course || !user || isGeneratingCert) return;
    const certificado = await generateCertificate();
    if (certificado) setShowExam(true);
  };

  const nombreAlumno = () => profile?.nombre_completo || user?.user_metadata?.nombre_completo || user?.email;

  // El certificado lo emite el servidor (verifica lecciones, examen y acceso);
  // aquí solo se dibuja la imagen con el nombre del alumno y se sube. Si la
  // imagen falla, el certificado igual queda emitido.
  const generateCertificate = async ({ silencioso = false } = {}) => {
    if (!course || !user) return null;
    setIsGeneratingCert(true);
    try {
      const { certificado, nuevo } = await emitirCertificado(course.id);
      setTieneCertificado(true);
      setCertificadoEmitido(certificado);
      if (certificado?.score != null) setExamScore(Number(certificado.score));

      if (certificado?.pdf_url) {
        setGeneratedCertUrl(certificado.pdf_url);
      } else {
        try {
          const actualizado = await generarImagenCertificado({ certificado, curso: course, nombre: nombreAlumno() });
          setCertificadoEmitido(actualizado);
          setGeneratedCertUrl(actualizado?.pdf_url || '');
        } catch (errImagen) {
          console.warn('No se pudo generar la imagen del certificado:', errImagen.message);
          showToast(`Tu certificado quedó emitido (folio ${certificado.folio}). La imagen se generará cuando lo descargues.`, 'warning');
          return certificado;
        }
      }
      showToast(nuevo === false ? 'Ya tenías este certificado; lo encuentras en la pestaña Certificados.' : '¡Certificado emitido y guardado en tu perfil!', 'success');
      return certificado;
    } catch (err) {
      console.error('Error al emitir el certificado:', err.message);
      // Al emitirlo solo, un faltante (encuesta, examen…) no interrumpe: el
      // botón sigue ahí y al tocarlo dice qué falta.
      if (silencioso) return null;
      showAlert(err.message, err.status === 409 ? 'Aún no puedes obtener tu certificado' : 'No se pudo emitir el certificado');
      return null;
    } finally {
      setIsGeneratingCert(false);
    }
  };

  // Si el alumno ya cumplió todo, el certificado sale solo al entrar al curso
  // (o al completar la última lección), sin tener que tocar el botón.
  const autoCertificadoRef = useRef(null);
  useEffect(() => {
    if (!cursoCumplido || tieneCertificado || esAdmin || isGeneratingCert || !course?.id) return;
    if (autoCertificadoRef.current === course.id) return;
    autoCertificadoRef.current = course.id;
    generateCertificate({ silencioso: true }).then((certificado) => { if (certificado) setShowExam(true); });
    // generateCertificate cambia en cada render; basta con reaccionar al curso cumplido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursoCumplido, tieneCertificado, esAdmin, course?.id]);

  const descargaCertificadoRef = useRef(false);
  const handleDownloadCertificate = async () => {
    if (descargaCertificadoRef.current) return;
    descargaCertificadoRef.current = true;
    setIsGeneratingCert(true);
    try {
      if (certificadoEmitido?.folio) {
        const actualizado = await descargarCertificadoAlumno({ certificado: certificadoEmitido, curso: course, nombre: nombreAlumno() });
        setCertificadoEmitido(actualizado);
        if (actualizado.pdf_url) setGeneratedCertUrl(actualizado.pdf_url);
      } else if (generatedCertUrl) {
        await descargarArchivo(generatedCertUrl, `Certificado_${course.id}.png`);
      } else {
        throw new Error('Primero completa el curso para emitir tu certificado.');
      }
    } catch (err) {
      showAlert(err.message || 'No se pudo descargar el certificado. Intenta de nuevo.', 'Descarga');
    } finally {
      descargaCertificadoRef.current = false;
      setIsGeneratingCert(false);
    }
  };

  const getFirstName = () => {
    if (!profile?.nombre_completo) return 'Alumno';
    return profile.nombre_completo.split(' ')[0];
  };

  // Desde la puerta del curso: gratis inscribe y recarga; de pago manda a Stripe.
  const handleObtenerAcceso = async () => {
    if (!acceso?.curso) return;
    setInscribiendo(true);
    try {
      if (esCursoDePago(acceso.curso)) {
        const { url } = await llamarInscripcion('checkout', { courseId: acceso.curso.id });
        window.location.href = url;
        return;
      }
      const respuesta = await llamarInscripcion('gratis', { courseId: acceso.curso.id });
      // Curso con solicitud: queda pendiente hasta que un administrador la apruebe.
      if (respuesta?.estado === 'solicitud-enviada') {
        setSolicitudEnviada(true);
        setInscribiendo(false);
        showToast('Enviamos tu solicitud. Te avisaremos cuando un administrador la apruebe.', 'success');
        return;
      }
      showToast('¡Listo! Ya estás inscrito.', 'success');
      window.location.reload();
    } catch (err) {
      showToast(err.message, 'error');
      setInscribiendo(false);
    }
  };

  // Cuenta en revisión: vuelve a leer el perfil; si ya la aprobaron, el aula
  // se recarga sola (depende de profile.aprobado).
  const verificarCuenta = async () => {
    setVerificandoCuenta(true);
    try {
      const perfil = await refetchProfile?.();
      if (perfil && perfil.aprobado !== false) {
        showToast('¡Tu cuenta ya está activa! Abriendo el curso…', 'success');
      } else if (perfil) {
        showToast('Tu cuenta sigue en revisión. Te avisaremos en cuanto esté lista.', 'info');
      } else {
        showToast('No pudimos verificar tu cuenta. Revisa tu conexión e intenta de nuevo.', 'error');
      }
    } finally {
      setVerificandoCuenta(false);
    }
  };


  if (loading) {
    return (
      <div className="classroom-layout" data-theme={temaAula} style={{ justifyContent: 'center', alignItems: 'center' }}>
        <p style={{ color: '#00bcd4', fontWeight: 'bold', fontSize: '1.2rem' }}>Cargando Aula de Aprendizaje HCE...</p>
      </div>
    );
  }

  if (acceso && !acceso.permitido) {
    const cursoBloqueado = acceso.curso;
    const dePago = esCursoDePago(cursoBloqueado);

    return (
      <div className="classroom-layout aula-puerta" data-theme={temaAula}>
        <div className="aula-puerta-tarjeta">
          {cursoBloqueado.image && (
            <div className="aula-puerta-imagen">
              <img src={cursoBloqueado.image} alt="" />
            </div>
          )}

          <div className="aula-puerta-cuerpo">
            <span className={`aula-puerta-etiqueta ${dePago ? 'pago' : 'gratis'}`}>
              {dePago ? 'Curso de pago' : 'Curso gratuito'}
            </span>
            <h1>{cursoBloqueado.title}</h1>

            {acceso.vencido ? (
              <>
                <p className="aula-puerta-revision"><Clock size={16} /> Tu acceso a este curso terminó</p>
                <p>El acceso duraba hasta el {acceso.vencido.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })}. Si necesitas más tiempo, escríbenos y lo revisamos contigo.</p>
              </>
            ) : acceso.esperandoGrupo ? (
              <>
                <p className="aula-puerta-revision"><Clock size={16} /> Tu lugar está apartado</p>
                <p>
                  {acceso.esperandoGrupo.abreEn
                    ? `Tu grupo inicia el ${acceso.esperandoGrupo.abreEn.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })}: ese día se abre el curso y te avisaremos por correo.`
                    : 'Este curso se toma con tu grupo. En cuanto te asignemos a uno y llegue su fecha de inicio, el curso se abrirá y te avisaremos por correo.'}
                </p>
              </>
            ) : acceso.enRevision ? (
              <>
                <p className="aula-puerta-revision"><Clock size={16} /> Tu acceso está en revisión</p>
                <p>Ya estás inscrito en este curso. Un administrador revisará tu cuenta, te asignará tu grupo y abrirá el curso. Te avisaremos cuando esté listo.</p>
              </>
            ) : solicitudEnviada ? (
              <>
                <p className="aula-puerta-revision"><Clock size={16} /> Solicitud enviada</p>
                <p>Un administrador revisará tu solicitud. Te avisaremos cuando se apruebe y el curso se abra.</p>
              </>
            ) : acceso.errorVerificando ? (
              <p>No pudimos verificar tu inscripción. Revisa tu conexión e intenta de nuevo.</p>
            ) : dePago ? (
              <p>Para entrar al aula necesitas inscribirte. El acceso se activa en cuanto se confirma tu pago.</p>
            ) : (
              <p>Este curso no tiene costo. Inscríbete para entrar al aula y guardar tu avance.</p>
            )}

            <div className="aula-puerta-acciones">
              {acceso.vencido ? (
                <a className="aula-puerta-btn" href="https://wa.me/5215659271906" target="_blank" rel="noopener noreferrer">
                  Escríbenos por WhatsApp
                </a>
              ) : acceso.esperandoGrupo ? (
                <button className="aula-puerta-btn" onClick={() => window.location.reload()}>
                  Verificar de nuevo
                </button>
              ) : acceso.enRevision ? (
                <button className="aula-puerta-btn" onClick={verificarCuenta} disabled={verificandoCuenta}>
                  {verificandoCuenta ? 'Verificando…' : 'Verificar de nuevo'}
                </button>
              ) : solicitudEnviada ? null : acceso.errorVerificando ? (
                <button className="aula-puerta-btn" onClick={() => window.location.reload()}>
                  Reintentar
                </button>
              ) : (
                <button className="aula-puerta-btn" onClick={handleObtenerAcceso} disabled={inscribiendo}>
                  {inscribiendo
                    ? 'Un momento…'
                    : dePago
                      ? `Comprar por ${formatoPrecio(cursoBloqueado.precio_mxn)}`
                      : 'Inscribirme gratis'}
                </button>
              )}
              <button onClick={() => navigate('/dashboard')} className="back-btn">
                <ArrowLeft size={16} /> Volver al Portal
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="classroom-layout" data-theme={temaAula} style={{ justifyContent: 'center', alignItems: 'center', padding: '40px', textAlign: 'center' }}>
        <h2 style={{ color: '#ef4444' }}>Curso no encontrado</h2>
        <p style={{ color: 'var(--aula-muted, #64748b)', marginTop: '10px', marginBottom: '20px' }}>El programa seleccionado no existe o no se encuentra disponible.</p>
        <button onClick={() => navigate('/dashboard')} className="back-btn">
          <ArrowLeft size={16} /> Volver al Portal
        </button>
      </div>
    );
  }

  // Temario: se ve en qué lección va, cuáles terminó y cuánto le falta. Las
  // secciones ("Módulo I") se pliegan. En escritorio vive en la columna
  // lateral; en celular y tableta, en un cajón que abre el botón "Lecciones".
  const renderLeccionTemario = (l) => {
    const Icono = ICONO_LECCION[l.tipo] || PlayCircle;
    const hecha = progresoLec[l.id]?.completada;
    const actual = !showExam && l.id === leccionActualId;
    const porcentaje = !hecha && l.tipo === 'video' ? progresoLec[l.id]?.porcentaje || 0 : 0;
    const bloqueada = bloqueadas.has(l.id);
    return (
      <li key={l.id}>
        <button
          type="button"
          className={`temario-item${actual ? ' temario-item--actual' : ''}${hecha ? ' temario-item--hecha' : ''}${bloqueada ? ' temario-item--bloqueada' : ''}`}
          aria-current={actual ? 'step' : undefined}
          aria-disabled={bloqueada || undefined}
          onClick={() => irALeccion(l.id)}
        >
          <span className="temario-icono">
            {hecha ? <CheckCircle size={16} aria-label="Completada" /> : bloqueada ? <Lock size={16} aria-label="Bloqueada" /> : <Icono size={16} aria-hidden="true" />}
          </span>
          <span className="temario-texto">
            <span className="temario-titulo">{numeroDe(l.id)}. {l.titulo}</span>
            {bloqueada && <span className="temario-meta temario-meta--bloqueada">Toca para ver qué te falta</span>}
            <span className="temario-meta">
              {actual ? <strong className="temario-aqui">Estás aquí · </strong> : null}
              {TIPOS_LECCION[l.tipo]}
              {l.duracion_min ? ` · ${l.duracion_min} min` : ''}
              {l.obligatoria === false ? ' · opcional' : ''}
              {porcentaje ? ` · ${porcentaje}%` : ''}
              {guardadasSinConexion.has(l.id) && (
                <> · <span className="temario-sin-conexion" title="Disponible sin internet en este dispositivo">
                  <CloudCheck size={13} aria-hidden="true" /> Disponible sin internet
                </span></>
              )}
            </span>
            {porcentaje > 0 && <span className="temario-mini-barra" aria-hidden="true"><span style={{ width: `${porcentaje}%` }} /></span>}
          </span>
        </button>
      </li>
    );
  };

  const renderTemario = (clase) => {
    if (lecciones.length <= 1) return null;
    // Grupos: lo que va antes de la primera sección, y luego cada sección.
    const grupos = [];
    lecciones.forEach((l) => {
      if (l.tipo === 'seccion') grupos.push({ seccion: l, items: [] });
      else if (grupos.length) grupos[grupos.length - 1].items.push(l);
      else grupos.push({ seccion: null, items: [l] });
    });
    return (
      <nav className={`classroom-card temario ${clase}`} aria-label="Lecciones del curso">
        <div className="temario-cabecera">
          <h2>Contenido del curso</h2>
          <span>{avanceCurso}%</span>
        </div>
        <div className="temario-barra" aria-hidden="true"><span style={{ width: `${avanceCurso}%` }} /></div>
        <p className="temario-resumen">{leccionesHechas} de {navegables.length} lecciones completadas</p>
        {/* Guardar todo el curso sin conexión: junto al temario (30 nov). */}
        <div className="temario-sin-conexion">
          <GuardarCursoSinConexion
            cursoId={course.id}
            curso={course.title}
            lecciones={lecciones}
            guardadas={guardadasSinConexion}
            obtenerUrl={(l) => enlaceTemporal('curso-materiales', l.contenido?.archivo_path)}
            notificar={showToast}
            onCambio={refrescarSinConexion}
          />
        </div>

        <ol className="temario-lista">
          {grupos.map((g, i) => {
            if (!g.seccion) return <React.Fragment key={`suelto-${i}`}>{g.items.map(renderLeccionTemario)}</React.Fragment>;
            const plegada = !!seccionesPlegadas[g.seccion.id];
            const hechas = g.items.filter((l) => progresoLec[l.id]?.completada).length;
            const conActual = !showExam && g.items.some((l) => l.id === leccionActualId);
            const idLista = `temario-${clase}-${g.seccion.id}`;
            return (
              <li key={g.seccion.id} className={`temario-grupo${conActual ? ' temario-grupo--actual' : ''}`}>
                <button
                  type="button"
                  className="temario-seccion"
                  aria-expanded={!plegada}
                  aria-controls={idLista}
                  onClick={() => setSeccionesPlegadas((prev) => ({ ...prev, [g.seccion.id]: !plegada }))}
                >
                  <ChevronDown size={15} className="temario-seccion-flecha" aria-hidden="true" />
                  <span className="temario-seccion-titulo">{g.seccion.titulo}</span>
                  {g.items.length > 0 && (
                    <span className={`temario-seccion-cuenta${hechas === g.items.length ? ' completa' : ''}`}>{hechas}/{g.items.length}</span>
                  )}
                </button>
                {!plegada && g.items.length > 0 && (
                  <ol className="temario-lista temario-sublista" id={idLista}>
                    {g.items.map(renderLeccionTemario)}
                  </ol>
                )}
              </li>
            );
          })}
          {!sinExamenFinal && <li>
            <button
              type="button"
              className={`temario-item temario-item--examen${showExam ? ' temario-item--actual' : ''}`}
              aria-disabled={(!examenDisponible && !esAdmin) || undefined}
              onClick={abrirExamenFinal}
            >
              <span className="temario-icono">{examenDisponible ? <Award size={16} /> : <Lock size={16} />}</span>
              <span className="temario-texto">
                <span className="temario-titulo">Examen final</span>
                <span className="temario-meta">
                  {examenDisponible ? 'Disponible' : 'Toca para ver qué te falta'}
                </span>
              </span>
            </button>
          </li>}
        </ol>
      </nav>
    );
  };

  // Lo que toca al terminar la última lección: examen final o certificado.
  const renderAccionFinal = (clase = '') => (certificadoEmitido?.folio ? (
    <button type="button" className={`back-btn ${clase}`} onClick={handleDownloadCertificate} disabled={isGeneratingCert}>
      <Award size={15} /> {isGeneratingCert ? 'Preparando PDF…' : 'Descargar PDF'}
    </button>
  ) : sinExamenFinal ? (
    tieneCertificado ? (
      <button type="button" className={`back-btn ${clase}`} onClick={() => irAlPortal('/dashboard?tab=certificates')}>
        <Award size={15} /> Ver mis certificados
      </button>
    ) : (
      <button
        type="button"
        className={`back-btn leccion-btn-principal ${clase}`}
        disabled={isGeneratingCert || esAdmin}
        aria-disabled={!cursoCumplido || undefined}
        onClick={cursoCumplido ? obtenerCertificadoPorRegla : abrirAvance}
        title={cursoCumplido ? '' : 'Toca para ver qué te falta'}
      >
        <Award size={15} /> {isGeneratingCert ? 'Generando…' : 'Obtener mi certificado'}
      </button>
    )
  ) : (
    <button
      type="button"
      aria-disabled={!examenDisponible || undefined}
      onClick={abrirExamenFinal}
      className={`back-btn leccion-btn-principal ${clase}`}
      title={examenDisponible ? '' : 'Completa las lecciones para presentar el examen'}
    >
      <Award size={15} /> Tomar examen final
    </button>
  ));

  // Aviso flotante: "¡Lección completada!" o la celebración del curso.
  const renderAvisoAula = () => {
    if (!avisoAula || showExam) return null;
    if (avisoAula.tipo === 'curso') {
      return (
        <div className="aula-aviso aula-aviso--curso" role="status" aria-live="polite">
          <div className="aula-confeti" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <span key={i} />)}</div>
          <PartyPopper size={30} className="aula-aviso-icono" aria-hidden="true" />
          <div className="aula-aviso-texto">
            <strong>¡Terminaste todas las lecciones!</strong>
            <span>
              {!sinExamenFinal
                ? 'Solo te falta el examen final para obtener tu certificado.'
                : tieneCertificado ? 'Tu certificado ya está en tu portal.' : 'Ya puedes obtener tu certificado.'}
            </span>
          </div>
          <div className="aula-aviso-acciones">
            {renderAccionFinal()}
            <button type="button" className="aula-aviso-cerrar" onClick={() => setAvisoAula(null)} aria-label="Cerrar aviso"><X size={16} /></button>
          </div>
        </div>
      );
    }
    const pendiente = (siguienteBloqueada ? null : siguienteLeccion)
      || navegables.find((l) => l.obligatoria !== false && !progresoLec[l.id]?.completada && l.id !== avisoAula.leccionId && !bloqueadas.has(l.id))
      || null;
    return (
      <div className="aula-aviso" role="status" aria-live="polite">
        <CheckCircle size={26} className="aula-aviso-icono" aria-hidden="true" />
        <div className="aula-aviso-texto">
          <strong>¡Lección completada!</strong>
          {pendiente && <span>{pendiente === siguienteLeccion ? 'Sigue' : 'Te falta'}: {pendiente.titulo}</span>}
        </div>
        <div className="aula-aviso-acciones">
          {pendiente && (
            <button type="button" className="back-btn leccion-btn-principal" onClick={() => irALeccion(pendiente.id)}>
              {pendiente === siguienteLeccion ? 'Siguiente lección' : 'Ir a la lección'} <ChevronRight size={15} />
            </button>
          )}
          <button type="button" className="aula-aviso-cerrar" onClick={() => setAvisoAula(null)} aria-label="Cerrar aviso"><X size={16} /></button>
        </div>
      </div>
    );
  };

  // Examen final: cuántas lleva contestadas y cuáles faltan, antes de enviar.
  const contestadasExamen = questions.filter((_, i) => examAnswers[i] != null).length;
  const faltanExamen = questions.length - contestadasExamen;
  const indicePreguntaFinal = Math.min(preguntaFinalActual, Math.max(0, questions.length - 1));
  const irAPreguntaFinal = (indice) => {
    setPreguntaFinalActual(indice);
    setRevisandoFinal(false);
    document.querySelector('.exam-container-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  // Filter recommended courses sharing same category ID
  const recommendedCourses = catalogCourses.filter(
    c => c.category_id === course.category_id && c.id !== course.id && c.activo !== false
  );

  return (
    <div className="classroom-layout" data-theme={temaAula} onClickCapture={(e) => {
      const enlace = e.target.closest?.('a[href]');
      if (enlace && enlace.target !== '_blank' && !permitirNavegacionAula()) { e.preventDefault(); e.stopPropagation(); }
    }}>
      {/* Navbar Header */}
      <header className="classroom-header">
        <div className="header-left">
          <button onClick={() => irAlPortal()} className="back-btn" aria-label="Volver al Portal">
            <ArrowLeft size={16} /> <span className="aula-btn-texto">Volver al Portal</span>
          </button>
          {marca?.logo_url
            ? <img src={marca.logo_url} alt={marca.nombre} className="header-logo header-logo--division" />
            : <img src="/assets/componentes/firma-hce.png" alt="HCE Logo" className="header-logo" />}
        </div>
        {/* Curso y avance siempre a la vista, sin ocupar la pantalla. */}
        <div className="aula-cabecera-curso">
          <span className="aula-cabecera-titulo" title={course.title}>{course.title}</span>
          <button
            type="button"
            className="aula-cabecera-avance"
            onClick={abrirAvance}
            aria-label={`Avance del curso: ${avanceCurso}%. Ver qué me falta`}
            title="Ver qué me falta"
          >
            <span
              className="aula-cabecera-barra"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={avanceCurso}
              aria-hidden="true"
            >
              <span style={{ width: `${avanceCurso}%` }} />
            </span>
            <span className="aula-cabecera-pct">{avanceCurso}%</span>
            <span className="aula-cabecera-falta">{avanceCurso >= 100 ? 'Ver detalle' : '¿Qué me falta?'}</span>
          </button>
        </div>
        <div className="header-right">
          {conNavegacion && (
            <button
              type="button"
              className={`back-btn aula-enfoque-btn${modoEnfoque ? ' activo' : ''}`}
              onClick={alternarEnfoque}
              aria-pressed={modoEnfoque}
              title={modoEnfoque ? 'Mostrar el temario' : 'Modo enfoque: ocultar el temario'}
            >
              {modoEnfoque ? <Minimize2 size={16} /> : <Maximize2 size={16} />} <span className="aula-btn-texto">{modoEnfoque ? 'Salir de enfoque' : 'Modo enfoque'}</span>
            </button>
          )}
          {biblioteca.length > 0 && (
            <button type="button" className="back-btn aula-biblioteca-btn" onClick={() => setBibliotecaAbierta(true)} aria-label={`Biblioteca del curso (${biblioteca.length} archivos)`}>
              <FolderOpen size={16} /> <span className="aula-btn-texto">Biblioteca</span> <span className="aula-biblioteca-num">{biblioteca.length}</span>
            </button>
          )}
          {esAdminReal && !vistaAlumno && (
            <button type="button" className="back-btn" onClick={() => cambiarVista(true)} title="Ver el aula como la ve un alumno" aria-label="Vista de alumno">
              <Eye size={16} /> <span className="aula-btn-texto">Vista de alumno</span>
            </button>
          )}
          <div className="classroom-user-profile">
            <span style={{ fontSize: '0.9rem' }}>Estás cursando como <strong>{getFirstName()}</strong></span>
            <div className="classroom-user-avatar" style={{ overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {currentUserAvatarUrl ? (
                <img 
                  src={currentUserAvatarUrl}
                  alt="Avatar" 
                  style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} 
                />
              ) : (
                profile?.nombre_completo ? profile.nombre_completo.charAt(0).toUpperCase() : 'U'
              )}
            </div>
          </div>
        </div>
      </header>

      {esAdminReal && vistaAlumno && (
        <FranjaVistaAlumno
          texto="Estás viendo el aula como alumno. Tu avance no se guarda."
          onVolver={() => cambiarVista(false)}
        />
      )}

      {bibliotecaAbierta && (
        <div className="aula-biblioteca-fondo" onClick={() => setBibliotecaAbierta(false)}>
          <aside className="aula-biblioteca" role="dialog" aria-modal="true" aria-label="Biblioteca del curso" onClick={(e) => e.stopPropagation()}>
            <header>
              <h2><FolderOpen size={18} /> Biblioteca del curso</h2>
              <button type="button" className="aula-biblioteca-cerrar" onClick={() => setBibliotecaAbierta(false)} aria-label="Cerrar"><X size={18} /></button>
            </header>
            <label className="aula-biblioteca-buscar">
              <Search size={15} />
              <input type="search" placeholder="Buscar archivo" value={busquedaBiblioteca} onChange={(e) => setBusquedaBiblioteca(e.target.value)} autoFocus />
            </label>
            {(() => {
              const q = busquedaBiblioteca.trim().toLowerCase();
              const filtrados = biblioteca.filter((a) => !q || a.nombre.toLowerCase().includes(q));
              const grupos = [
                { clave: 'general', titulo: 'Material general', archivos: filtrados.filter((a) => !a.leccion_id || !lecciones.some((l) => l.id === a.leccion_id)) },
                ...navegables.map((l, i) => ({ clave: l.id, titulo: `${i + 1}. ${l.titulo}`, leccionId: l.id, archivos: filtrados.filter((a) => a.leccion_id === l.id) })),
              ].filter((g) => g.archivos.length);
              if (!grupos.length) return <p className="aula-biblioteca-vacia">Ningún archivo coincide con la búsqueda.</p>;
              return grupos.map((g) => (
                <section key={g.clave} className="aula-biblioteca-grupo">
                  <h3>
                    {g.leccionId ? (
                      <button type="button" onClick={() => { setBibliotecaAbierta(false); irALeccion(g.leccionId); }} title="Ir a la clase">{g.titulo}</button>
                    ) : g.titulo}
                  </h3>
                  <ul>
                    {g.archivos.map((a) => (
                      <li key={a.id}>
                        {/* PDF e imágenes se ven aquí mismo, como una lección. */}
                        <button type="button" className="leccion-archivo" onClick={() => verArchivo(a)} title={seVeEnAula(a) ? 'Ver aquí' : 'Abrir'}>
                          <span className="leccion-archivo-formato">{formatoArchivo(a)}</span>
                          <span className="leccion-archivo-nombre">{a.nombre}</span>
                          <span className="leccion-archivo-tamano">{formatoTamano(a.tamano)}</span>
                        </button>
                        {seVeEnAula(a) && (
                          <button type="button" className="leccion-archivo-descargar" onClick={() => setArchivoVisto(a)} title="Ver aquí" aria-label={`Ver ${a.nombre}`}>
                            <Eye size={15} />
                          </button>
                        )}
                        <button type="button" className="leccion-archivo-descargar" onClick={() => abrirArchivo(a, true)} title="Descargar" aria-label={`Descargar ${a.nombre}`}>
                          <Download size={15} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ));
            })()}
          </aside>
        </div>
      )}

      {archivoVisto && <VisorArchivoAula archivo={archivoVisto} onCerrar={cerrarArchivoVisto} />}

      {faltantes && (
        <AvisoFaltantes
          titulo={faltantes.titulo}
          pendientes={faltantes.pendientes}
          icono={faltantes.avance ? ListChecks : undefined}
          texto={faltantes.avance && !faltantes.pendientes.length ? 'Ya completaste todas las lecciones obligatorias.' : undefined}
          onIr={(id) => { setFaltantes(null); irALeccion(id); }}
          onCerrar={() => setFaltantes(null)}
        >
          {faltantes.avance && course?.id && (
            <RequisitosCertificadoAula
              courseId={course.id}
              pendientes={faltantes.pendientes.map((l) => l.titulo)}
              onCertificado={() => { setFaltantes(null); irAlPortal('/dashboard?tab=certificates'); }}
            />
          )}
        </AvisoFaltantes>
      )}

      {avisoMarcar && (
        <AvisoMarcarLeccion
          soloMarcar={avisoMarcar.soloMarcar}
          onMarcar={marcarYSeguir}
          onSeguir={seguirSinMarcar}
          onCerrar={() => setAvisoMarcar(null)}
        />
      )}

      {/* Main Content Area */}
      <main className={`classroom-container${modoEnfoque && conNavegacion ? ' aula-enfoque' : ''}`}>
        {/* Nombre e información del curso arriba, sobre el contenido. */}
        <InfoCursoAula curso={course} />
        {/* Sin temario ni cursos relacionados, la lección ocupa todo el ancho. */}
        <div className={`classroom-grid${lecciones.length <= 1 && !recommendedCourses.length ? ' classroom-grid--sola' : ''}`}>
          
          {/* Main Column: Player / Exam / Congratulations */}
          <div className="classroom-player-section">
            
            {!showExam ? (
              // La lección actual: video, PDF, lectura o tarea
              <div className="classroom-video-card">
                {/* Anterior / Siguiente solo al final (30 nov, Dra. Trejo): para
                    llegar al botón hay que recorrer la lección completa. */}
                {lecciones.length > 1 && leccionActual && (
                  <div className="leccion-cabecera">
                    <span className="leccion-numero">
                      Lección {indiceActual + 1} de {navegables.length} · {TIPOS_LECCION[leccionActual.tipo]}
                    </span>
                    <h2>{leccionActual.titulo}</h2>
                    {leccionActual.descripcion && <p>{leccionActual.descripcion}</p>}
                  </div>
                )}

                {(!leccionActual || leccionActual.tipo === 'video') && (
                  <div className="video-container-wrapper">
                    {videoActual ? (
                      youtubeError?.fatal || !fuenteVideo ? (
                        <div className="video-player-error" role="alert">
                          <AlertCircle size={36} />
                          <strong>No se pudo cargar el video</strong>
                          <span>{youtubeError?.message || 'El enlace del video configurado no es válido.'}</span>
                          {enlaceExterno(fuenteVideo) && (
                            <a href={enlaceExterno(fuenteVideo)} target="_blank" rel="noopener">
                              {proveedorVideo === 'youtube' ? 'Abrir directamente en YouTube' : 'Abrir el video en otra pestaña'}
                            </a>
                          )}
                        </div>
                      ) : proveedorVideo === 'vimeo' ? (
                        <div ref={vimeoRef} className="video-iframe-target video-vimeo"></div>
                      ) : proveedorVideo === 'archivo' ? (
                        <video
                          ref={conectarVideoHtml}
                          src={fuenteVideo.url}
                          controls
                          playsInline
                          preload="metadata"
                          controlsList="nodownload"
                          onContextMenu={(e) => e.preventDefault()}
                          onPlay={startTrackingProgress}
                          onPause={stopTrackingProgress}
                          onEnded={stopTrackingProgress}
                          onError={() => setYoutubeError({ fatal: true, message: 'No se pudo reproducir el archivo de video.' })}
                          className="video-iframe-target"
                        />
                      ) : proveedorVideo === 'otro' ? (
                        <iframe
                          src={fuenteVideo.url}
                          title={leccionActual?.titulo || course.title}
                          allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write"
                          allowFullScreen
                          referrerPolicy="strict-origin-when-cross-origin"
                          className="video-iframe-target"
                        ></iframe>
                      ) : ytApiFailed ? (
                        <iframe
                          width="100%"
                          height="100%"
                          src={getYouTubeEmbedUrl(videoYoutube)}
                          title={leccionActual?.titulo || course.title}
                          frameBorder="0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          referrerPolicy="strict-origin-when-cross-origin"
                          className="video-iframe-target"
                        ></iframe>
                      ) : (
                        <div id="youtube-classroom-player" className="video-iframe-target"></div>
                      )
                    ) : (
                      <div className="video-loading-placeholder">
                        {leccionActual ? 'Esta lección todavía no tiene video.' : 'Cargando reproductor de video...'}
                      </div>
                    )}
                  </div>
                )}

                {leccionActual?.tipo === 'pdf' && (
                  <div className="leccion-material">
                    {materialUrl ? (
                      // Visor ajustado al ancho, con "Descargar PDF" siempre a la vista.
                      <VisorPdf
                        url={materialUrl}
                        titulo={leccionActual.titulo}
                        obtenerDescarga={() => enlaceTemporalDescarga('curso-materiales', rutaMaterial, nombreDescarga(leccionActual.titulo))}
                      >
                        <BotonSinConexion
                          key={`pdf-${leccionActual.id}-${guardadasSinConexion.has(leccionActual.id)}`}
                          id={`${course.id}:${leccionActual.id}:pdf`}
                          cursoId={course.id} curso={course.title} leccionId={leccionActual.id}
                          titulo={leccionActual.titulo} tipo="pdf" nombre={`${leccionActual.titulo}.pdf`}
                          obtenerUrl={() => enlaceTemporal('curso-materiales', rutaMaterial)}
                          notificar={showToast}
                          onCambio={refrescarSinConexion}
                        />
                      </VisorPdf>
                    ) : materialError ? (
                      <div className="video-player-error" role="alert">
                        <AlertCircle size={36} />
                        <strong>No se pudo abrir el documento</strong>
                        <span>{materialError}</span>
                        <button type="button" className="back-btn" onClick={() => setIntentoMaterial((n) => n + 1)}>
                          Reintentar
                        </button>
                      </div>
                    ) : (
                      <div className="video-loading-placeholder">
                        {leccionActual.contenido?.archivo_path ? 'Abriendo el documento…' : 'Esta lección todavía no tiene documento.'}
                      </div>
                    )}
                    {/* IA: traducir y resumir el PDF (solo si la IA está activada). */}
                    {materialUrl && <IaPdfLeccion key={`ia-${leccionActual.id}`} leccionId={leccionActual.id} />}
                    {/* Artículos: referencia y preguntas de repaso, igual que en la lectura. */}
                    <FuentesLeccion fuentes={leccionActual.contenido?.fuentes} />
                    <RepasoLeccion key={leccionActual.id} preguntas={leccionActual.contenido?.repaso} />
                  </div>
                )}

                {leccionActual?.tipo === 'web' && (
                  <div className="leccion-material leccion-web">
                    {leccionActual.contenido?.texto && <TextoLeccion texto={leccionActual.contenido.texto} />}
                    {paginaActual ? (
                      <>
                        <iframe
                          src={paginaActual}
                          title={leccionActual.titulo}
                          className="leccion-pdf leccion-pagina"
                          allow="fullscreen; autoplay; clipboard-write; encrypted-media; picture-in-picture"
                          allowFullScreen
                          referrerPolicy="strict-origin-when-cross-origin"
                          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation allow-downloads"
                        />
                        <a href={paginaActual} target="_blank" rel="noopener noreferrer" className="leccion-enlace">
                          <ExternalLink size={14} /> ¿No se ve? Abrir la página en otra pestaña
                        </a>
                      </>
                    ) : (
                      <div className="video-loading-placeholder">Esta lección todavía no tiene página.</div>
                    )}
                    <FuentesLeccion fuentes={leccionActual.contenido?.fuentes} />
                    <RepasoLeccion key={leccionActual.id} preguntas={leccionActual.contenido?.repaso} />
                  </div>
                )}

                {leccionActual?.tipo === 'texto' && (
                  <div className="leccion-material leccion-lectura">
                    {leccionActual.contenido?.texto
                      ? <TextoLeccion texto={leccionActual.contenido.texto} />
                      : <p className="leccion-vacia">Esta lección todavía no tiene contenido.</p>}
                    <FuentesLeccion fuentes={leccionActual.contenido?.fuentes} />
                    {leccionActual.contenido?.texto && (
                      <BotonSinConexion
                        key={`texto-${leccionActual.id}-${guardadasSinConexion.has(leccionActual.id)}`}
                        id={`${course.id}:${leccionActual.id}:texto`}
                        cursoId={course.id} curso={course.title} leccionId={leccionActual.id}
                        titulo={leccionActual.titulo} tipo="texto" texto={leccionActual.contenido.texto}
                        notificar={showToast}
                        onCambio={refrescarSinConexion}
                      />
                    )}
                    <RepasoLeccion key={leccionActual.id} preguntas={leccionActual.contenido?.repaso} />
                  </div>
                )}

                {(leccionActual?.tipo === 'examen' || leccionActual?.tipo === 'encuesta') && (
                  <div className="leccion-material">
                    <EvaluacionLeccion
                      ref={evaluacionRef}
                      key={`${user?.id}:${leccionActual.id}:${esAdminReal}`}
                      leccion={leccionActual}
                      userId={user?.id}
                      esAdmin={esAdminReal}
                      notificar={showToast}
                      onCompletada={() => setProgresoLec((prev) => ({ ...prev, [leccionActual.id]: { porcentaje: 100, completada: true } }))}
                    />
                  </div>
                )}

                {leccionActual?.tipo === 'sesion' && (
                  <div className="leccion-material">
                    <SesionEnVivo
                      key={leccionActual.id}
                      leccion={leccionActual}
                      curso={course.title}
                      esAdmin={esAdminReal}
                      notificar={showToast}
                      onCompletada={() => setProgresoLec((prev) => ({ ...prev, [leccionActual.id]: { porcentaje: 100, completada: true } }))}
                    />
                  </div>
                )}

                {leccionActual?.tipo === 'tarea' && (
                  <div className="leccion-material leccion-tarea">
                    <h3>Instrucciones</h3>
                    {leccionActual.contenido?.texto
                      ? <TextoLeccion texto={leccionActual.contenido.texto} />
                      : <p className="leccion-vacia">Sin instrucciones.</p>}

                    {entregas.length > 0 && (
                      <div className="tarea-entregas">
                        <h3>Tus entregas</h3>
                        <ul>
                          {entregas.map((en) => (
                            <li key={en.id} className={`tarea-entrega tarea-entrega--${en.estado}`}>
                              <span className="tarea-estado">
                                {en.estado === 'aprobada' ? '✓ Aprobada' : en.estado === 'rechazada' ? 'Por corregir' : 'En revisión'}
                              </span>
                              <span className="tarea-fecha">{formatDateSafeShort(en.creada_en)}</span>
                              {en.comentario && <p className="tarea-comentario"><strong>Comentario:</strong> {en.comentario}</p>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Se puede volver a entregar si no hay una aprobada ni una en revisión. */}
                    {!entregas.some((en) => en.estado !== 'rechazada') && (
                      <form onSubmit={handleEntregarTarea} className="tarea-formulario">
                        <label htmlFor="tarea-texto">Tu respuesta</label>
                        <textarea
                          id="tarea-texto"
                          rows="6"
                          value={textoEntrega}
                          onChange={(e) => setTextoEntrega(e.target.value)}
                          placeholder="Escribe aquí tu respuesta, o adjunta un archivo."
                        />
                        <div className="tarea-acciones">
                          <label className="tarea-archivo">
                            <Upload size={15} />
                            <span>{archivoEntrega ? archivoEntrega.name : 'Adjuntar archivo (máx. 20 MB)'}</span>
                            <input type="file" onChange={(e) => setArchivoEntrega(e.target.files?.[0] || null)} />
                          </label>
                          <button
                            type="submit"
                            className="back-btn leccion-btn-principal"
                            disabled={entregando || (!textoEntrega.trim() && !archivoEntrega)}
                          >
                            {entregando ? 'Entregando…' : 'Entregar tarea'}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {archivosDeLeccion.length > 0 && (
                  <div className="leccion-archivos">
                    <h3><FolderOpen size={16} /> Archivos de esta clase</h3>
                    <ul>
                      {archivosDeLeccion.map((a) => (
                        <li key={a.id}>
                          <button type="button" className="leccion-archivo" onClick={() => verArchivo(a)} title={seVeEnAula(a) ? 'Ver aquí' : 'Abrir'}>
                            <span className="leccion-archivo-formato">{formatoArchivo(a)}</span>
                            <span className="leccion-archivo-nombre">{a.nombre}</span>
                            <span className="leccion-archivo-tamano">{formatoTamano(a.tamano)}</span>
                          </button>
                          <button type="button" className="leccion-archivo-descargar" onClick={() => abrirArchivo(a, true)} title="Descargar" aria-label={`Descargar ${a.nombre}`}>
                            <Download size={15} />
                          </button>
                          <BotonSinConexion
                            compacto
                            id={`${course.id}:${leccionActual.id}:archivo-${a.id}`}
                            cursoId={course.id} curso={course.title} leccionId={leccionActual.id}
                            titulo={a.nombre} tipo="archivo" nombre={a.nombre}
                            obtenerUrl={() => enlaceTemporal(BUCKET_BIBLIOTECA, a.ruta)}
                            notificar={showToast}
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Notas solo en lecciones de contenido (no en exámenes ni encuestas). */}
                {!esAdminReal && llevaNotasYDudas(leccionActual) && (
                  <NotasLeccion
                    key={leccionActual.id}
                    userId={user?.id}
                    alumno={profile?.nombre_completo || ''}
                    curso={course}
                    leccion={leccionActual}
                    lecciones={lecciones}
                    obtenerSegundo={proveedorVideo === 'youtube' ? () => playerRef.current?.getCurrentTime?.() || 0 : undefined}
                    irASegundo={(segundo) => {
                      const p = playerRef.current;
                      if (!p?.seekTo) return;
                      // No deja adelantarse más allá de lo ya visto (igual que el reproductor).
                      p.seekTo(Math.min(segundo, maxTimeWatchedRef.current || segundo), true);
                      p.playVideo?.();
                      document.getElementById('youtube-classroom-player')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    notificar={showToast}
                  />
                )}

                <div className="classroom-player-controls">
                  <div className="classroom-progress-info">
                    {videoMedible ? (
                      <>
                        <span className="progress-label">Avance del video:</span>
                        <span className="progress-value">{watchPercent}%</span>
                        {videoSinMedir && watchPercent < UMBRAL_VIDEO && (
                          <span className="progress-label">· este reproductor no mide el avance; márcala al terminar</span>
                        )}
                      </>
                    ) : (
                      <span className="progress-label">
                        {progresoLec[leccionActual.id]?.completada ? '✓ Lección completada' : 'Lección pendiente'}
                      </span>
                    )}
                    {autoCompletarActivo && (
                      <AutoCompletarLeccion
                        key={leccionActual.id}
                        segundos={segundosAuto}
                        onCompletar={() => completarLeccion(leccionActual)}
                      />
                    )}
                    {lecciones.length > 1 && (
                      <span className="progress-label leccion-avance-curso">· Curso: {avanceCurso}%</span>
                    )}
                  </div>

                  <div className="classroom-btn-actions">
                    {esAdmin && (
                      <button
                        type="button"
                        onClick={abrirExamenFinal}
                        className="back-btn"
                        style={{ background: 'transparent', color: 'var(--aula-muted, #64748b)', borderColor: '#cbd5e1' }}
                        title="Solo lo ven los administradores, para revisar el examen"
                      >
                        Ver examen (admin)
                      </button>
                    )}

                    {leccionActual && !leccionActual.implicita && !videoMedible && leccionActual.tipo !== 'tarea' && !TIPOS_DEL_SERVIDOR.includes(leccionActual.tipo) && !progresoLec[leccionActual.id]?.completada && (
                      <button type="button" className="back-btn leccion-btn-principal" onClick={() => completarLeccion(leccionActual)}>
                        <CheckCircle size={15} /> Marcar como completada
                      </button>
                    )}

                    {/* YouTube bloqueado (bloqueador de anuncios, red): el
                        reproductor compatible no deja medir el avance, así que
                        el alumno puede marcar la clase al terminar de verla. */}
                    {videoSinMedir && !esAdminReal && (leccionActual.implicita ? watchPercent < UMBRAL_VIDEO : !progresoLec[leccionActual.id]?.completada) && (
                      <button type="button" className="back-btn leccion-btn-principal" onClick={() => completarLeccion(leccionActual)}>
                        <CheckCircle size={15} /> Marcar como completada
                      </button>
                    )}

                    {/* Con varias lecciones, el paso final va en la navegación de abajo. */}
                    {!conNavegacion && renderAccionFinal()}
                  </div>
                </div>

                {/* Anterior / Siguiente al final: grande y claro. */}
                {conNavegacion && (
                  <NavegacionLecciones
                    variante="abajo"
                    anterior={anteriorLeccion}
                    siguiente={siguienteLeccion}
                    siguienteBloqueada={siguienteBloqueada}
                    avisoBloqueada={avisoSiguienteBloqueada}
                    onAnterior={() => anteriorLeccion && irALeccion(anteriorLeccion.id)}
                    onSiguiente={avanzar}
                    accionFinal={renderAccionFinal()}
                  />
                )}
                {conNavegacion && (
                  <p className="aula-atajos">Atajo: usa las flechas <kbd>←</kbd> <kbd>→</kbd> del teclado para cambiar de lección.</p>
                )}
              </div>
            ) : (
              // Exam / Congratulations View
              <div>
                {!generatedCertUrl && !certificadoEmitido ? (
                  // Exam sheet card
                  <div className="exam-container-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid #e2e8f0', paddingBottom: '15px' }}>
                      <h3 style={{ fontSize: '1.25rem', color: 'var(--aula-texto, #0f172a)', margin: 0, fontWeight: '700', fontFamily: 'Sora, sans-serif' }}>
                        Examen de Acreditación (Mínimo: {course.minAprobacion ?? course.min_aprobacion ?? 80}%)
                      </h3>
                      <button disabled={calificando || isGeneratingCert} onClick={() => setShowExam(false)} className="back-btn" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                        Volver a las lecciones
                      </button>
                    </div>

                    {questions.length > 0 ? (
                      <fieldset className="eval-controles" disabled={calificando || isGeneratingCert} aria-busy={calificando || isGeneratingCert}>
                        <div className="examen-progreso" aria-live="polite">
                          <span>{revisandoFinal ? 'Revisión de respuestas' : `Pregunta ${indicePreguntaFinal + 1} de ${questions.length}`} · {contestadasExamen} contestadas</span>
                          <div className="examen-progreso-barra" aria-hidden="true"><span style={{ width: `${(contestadasExamen / questions.length) * 100}%` }} /></div>
                        </div>
                        <ol className="eval-mapa" aria-label="Preguntas del examen final">
                          {questions.map((q, i) => <li key={q.id ?? i}><button type="button" className={`eval-mapa-punto${examAnswers[i] != null ? ' hecha' : ''}${!revisandoFinal && indicePreguntaFinal === i ? ' actual' : ''}`} aria-label={`Pregunta ${i + 1}, ${examAnswers[i] != null ? 'contestada' : 'sin contestar'}`} aria-current={!revisandoFinal && indicePreguntaFinal === i ? 'step' : undefined} onClick={() => irAPreguntaFinal(i)}>{i + 1}</button></li>)}
                        </ol>
                        {revisandoFinal ? <div className="eval-revision-envio">
                          <h3>Revisa antes de enviar</h3>
                          <ol className="eval-revision-lista">{questions.map((q, i) => <li key={q.id ?? i}><button type="button" className={`eval-revision-fila${examAnswers[i] != null ? ' hecha' : ''}`} onClick={() => irAPreguntaFinal(i)}><span className="eval-numero-pregunta">{i + 1}</span><span className="eval-revision-texto">{q.question_text}<small className="examen-respuesta">{examAnswers[i] != null ? q.options[examAnswers[i]] : 'Sin respuesta'}</small></span><span className="eval-revision-estado">{examAnswers[i] != null ? 'Contestada' : 'Sin contestar'}</span></button></li>)}</ol>
                        </div> : questions.map((q, qIndex) => qIndex === indicePreguntaFinal && (
                          <div key={q.id || qIndex} className={`question-block${examAnswers[qIndex] != null ? ' question-block--contestada' : ''}`}>
                            <p className="question-text">{qIndex + 1}. {q.question_text}</p>
                            <div className="options-grid">
                              {q.options.map((opt, optIndex) => (
                                <label key={optIndex} className="option-label">
                                  <input 
                                    type="radio" 
                                    name={`q-${qIndex}`}
                                    checked={examAnswers[qIndex] === optIndex}
                                    onChange={() => setExamAnswers({...examAnswers, [qIndex]: optIndex})}
                                  />
                                  <span>{opt}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        ))}

                        <div className="eval-nav">
                          <button type="button" className="back-btn eval-nav-btn" disabled={!revisandoFinal && indicePreguntaFinal === 0} onClick={() => irAPreguntaFinal(revisandoFinal ? indicePreguntaFinal : indicePreguntaFinal - 1)}><ChevronLeft size={16} /> {revisandoFinal ? 'Volver a las preguntas' : 'Anterior'}</button>
                          {!revisandoFinal && <button type="button" className="back-btn leccion-btn-principal eval-nav-btn" onClick={() => indicePreguntaFinal === questions.length - 1 ? setRevisandoFinal(true) : irAPreguntaFinal(indicePreguntaFinal + 1)}>{indicePreguntaFinal === questions.length - 1 ? 'Revisar respuestas' : 'Siguiente'} <ChevronRight size={16} /></button>}
                        </div>
                        {revisandoFinal && faltanExamen > 0 && (
                          <p className="examen-faltan" role="status">
                            Te {faltanExamen === 1 ? 'falta 1 pregunta' : `faltan ${faltanExamen} preguntas`} por contestar
                            {' '}(la{faltanExamen === 1 ? '' : 's'} {questions.map((_, i) => (examAnswers[i] == null ? i + 1 : null)).filter(Boolean).slice(0, 8).join(', ')}{faltanExamen > 8 ? '…' : ''}).
                            {' '}Las que dejes sin contestar cuentan como incorrectas.
                          </p>
                        )}
                        {revisandoFinal && <button
                          type="button" 
                          className="back-btn"
                          style={{ width: '100%', background: '#00bcd4', borderColor: '#00bcd4', color: '#fff', padding: '14px', fontSize: '1rem', justifyContent: 'center' }}
                          onClick={handleEvaluateExam}
                          disabled={isGeneratingCert || calificando}
                        >
                          {calificando ? 'Calificando…' : isGeneratingCert ? 'Generando tu certificado…' : 'Enviar Respuestas'}
                        </button>}
                      </fieldset>
                    ) : (
                      <div style={{ textAlign: 'center', padding: '40px' }}>
                        <p style={{ color: 'var(--aula-muted, #64748b)', marginBottom: '20px' }}>Este curso no tiene examen definido por el administrador. Puedes generar tu certificado directamente.</p>
                        <button 
                          type="button" 
                          className="back-btn"
                          style={{ background: '#00bcd4', borderColor: '#00bcd4', color: '#fff', padding: '12px 24px' }}
                          onClick={handleEvaluateExam}
                          disabled={isGeneratingCert || calificando}
                        >
                          {isGeneratingCert ? 'Generando...' : 'Obtener Certificado'}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  // Congratulations & recommended courses card
                  <div className="exam-container-card aula-felicidades" style={{ textAlign: 'center', padding: '40px' }}>
                    <div className="aula-confeti" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <span key={i} />)}</div>
                    <div className="aula-felicidades-icono" aria-hidden="true"><PartyPopper size={44} /></div>
                    <h3 style={{ fontFamily: 'Sora, sans-serif', fontSize: '1.5rem', fontWeight: '800', margin: '0 0 10px 0' }}>¡Felicitaciones! Has completado el curso</h3>
                    <p style={{ color: 'var(--aula-muted, #64748b)', fontSize: '0.95rem', maxWidth: '500px', margin: '0 auto 30px auto', lineHeight: '1.5' }}>
                      Tu calificación fue de <strong>{examScore}%</strong>. Tu certificado ha sido emitido con éxito{certificadoEmitido?.folio ? ` (folio ${certificadoEmitido.folio})` : ''}{course.vigencia_meses ? ` y es válido por ${course.vigencia_meses} ${Number(course.vigencia_meses) === 1 ? 'mes' : 'meses'}` : ''}. También queda guardado en la pestaña Certificados de tu portal.
                    </p>

                    <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', flexWrap: 'wrap' }}>
                      <button 
                        type="button" 
                        className="back-btn"
                        style={{ background: '#00bcd4', borderColor: '#00bcd4', color: '#fff', cursor: 'pointer' }}
                        onClick={handleDownloadCertificate}
                        disabled={isGeneratingCert}
                      >
                        {isGeneratingCert ? 'Preparando PDF…' : 'Descargar PDF'}
                      </button>
                      
                      {certificadoEmitido?.folio && <Link to={rutaVerificacion(certificadoEmitido.folio)} className="back-btn" target="_blank" rel="noreferrer">Verificar certificado</Link>}
                      <button onClick={() => navigate('/dashboard')} className="back-btn">
                        Volver al Dashboard
                      </button>
                    </div>

                    {/* Recommendations in stand-alone classroom */}
                    {recommendedCourses.length > 0 && (
                      <div className="classroom-recs-wrapper" style={{ textAlign: 'left' }}>
                        <h4 style={{ fontSize: '1.05rem', color: 'var(--aula-texto, #0f172a)', display: 'flex', alignItems: 'center', gap: '8px', fontFamily: 'Sora, sans-serif', fontWeight: '700', margin: '0 0 16px 0' }}>
                          <Sparkles size={18} style={{ color: '#00bcd4' }} />
                          Sigue aprendiendo: Cursos recomendados para ti
                        </h4>
                        <div className="recs-grid">
                          {recommendedCourses.map(rec => (
                            <Link 
                              key={rec.id}
                              to={`/classroom/${rec.id}`}
                              onClick={() => {
                                // Reset states on click
                                setWatchPercent(0);
                                setShowExam(false);
                                setExamAnswers({});
                                setExamScore(null);
                                setGeneratedCertUrl('');
                                setCertificadoEmitido(null);
                                maxTimeWatchedRef.current = 0;
                              }}
                              className="classroom-rec-card"
                            >
                              <img 
                                src={rec.image_url || rec.image || 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=300&q=80'} 
                                alt={rec.title} 
                                className="classroom-rec-img" 
                              />
                              <div className="classroom-rec-info">
                                <h5 className="classroom-rec-title">{rec.title}</h5>
                                <span className="classroom-rec-meta">{rec.duracion || 'Sin duración'} • {rec.modalidad || 'Online'}</span>
                              </div>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Classroom Doubts and Feedback Section: solo en lecciones de
                contenido (no en exámenes, encuestas ni el examen final). */}
            {!showExam && llevaNotasYDudas(leccionActual) && (
            <div className="classroom-doubts-card">
              <div className="doubts-header">
                <MessageSquare size={20} className="doubts-icon" style={{ color: '#00bcd4' }} />
                <h3>Dudas y Retroalimentación</h3>
              </div>
              <p className="doubts-intro">
                ¿Tienes alguna pregunta sobre este tema? Escríbela aquí y los docentes u otros alumnos te responderán.
              </p>

              {/* Form to submit a new question */}
              <form onSubmit={handleAddComment} className="doubts-form">
                <textarea
                  rows="3"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Escribe tu pregunta o duda..."
                  required
                ></textarea>
                <div className="doubts-form-footer">
                  <button
                    type="submit"
                    disabled={submittingComment || !newComment.trim()}
                    className="back-btn doubts-submit-btn"
                  >
                    <Send size={14} />
                    {submittingComment ? 'Publicando...' : 'Hacer Pregunta'}
                  </button>
                </div>
                {commentFormError && <p className="doubts-error" role="alert">{commentFormError}</p>}
              </form>

              {/* List of comments */}
              {loadingComments ? (
                <div className="doubts-loading">
                  <div className="spinner-mini"></div>
                  <span>Cargando comentarios...</span>
                </div>
              ) : commentsError ? (
                <div className="doubts-empty" role="alert">
                  <AlertCircle size={32} />
                  <p>No se pudieron cargar las dudas: {commentsError}</p>
                  <button type="button" className="back-btn" onClick={fetchComments}>Reintentar</button>
                </div>
              ) : comments.length === 0 ? (
                <div className="doubts-empty">
                  <MessageSquare size={32} />
                  <p>No hay preguntas aún. ¡Sé el primero en preguntar!</p>
                </div>
              ) : (
                <div className="doubts-list">
                  {comments
                    .filter(c => c.parent_id === null)
                    .map(q => {
                      const qAuthor = q.profiles || {};
                      const qAuthorName = qAuthor.nombre_completo || 'Usuario HCE';
                      const qAuthorAvatar = getSafeAvatarUrl(qAuthor.avatar_url);
                      const qAuthorRol = qAuthor.rol || 'estudiante';
                      const qAuthorGrado = qAuthor.grado;
                      const qAuthorPais = qAuthor.pais;
                      
                      const isQAuthorAdmin = qAuthorRol === 'admin';
                      const isQAuthorInstructor = qAuthorRol === 'instructor';
                      
                      const isWithin5MinutesQ = q.created_at ? (safeNewDate().getTime() - safeNewDate(q.created_at).getTime()) / (1000 * 60) <= 5 : true;
                      const canDeleteQ = user && ((q.user_id === user.id && isWithin5MinutesQ) || (profile && profile.rol === 'admin'));

                      // Get replies for this comment
                      const qReplies = comments.filter(c => c.parent_id === q.id);

                      return (
                        <div key={q.id} className="doubt-thread">
                          {/* Main Question Card */}
                          <div className="doubt-comment-card main-question">
                            <div className="comment-meta">
                              <div className="comment-avatar">
                                {qAuthorAvatar ? (
                                  <img src={qAuthorAvatar} alt="Avatar" />
                                ) : (
                                  qAuthorName.charAt(0).toUpperCase()
                                )}
                              </div>
                              <div className="comment-author-details">
                                <div className="comment-author-name-row">
                                  <span className="comment-author-name">{qAuthorName}</span>
                                  {isQAuthorAdmin && <span className="comment-role-badge admin">Admin</span>}
                                  {isQAuthorInstructor && <span className="comment-role-badge instructor">Docente</span>}
                                  {qAuthorPais && <span className="comment-country">({qAuthorPais})</span>}
                                </div>
                                <span className="comment-author-subtitle">
                                  {qAuthorGrado || 'Alumno'}
                                </span>
                              </div>
                              
                              {canDeleteQ && (
                                <button 
                                  onClick={() => handleDeleteComment(q.id)} 
                                  className="comment-delete-btn"
                                  title="Eliminar duda"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                            <div className="comment-content">
                              {q.content}
                            </div>
                            <div className="comment-footer">
                              <span className="comment-date">
                                {formatDateSafeShort(q.created_at)}
                              </span>
                              <button 
                                onClick={() => setActiveReplyBox(activeReplyBox === q.id ? null : q.id)}
                                className="comment-reply-toggle-btn"
                              >
                                Responder
                              </button>
                            </div>
                          </div>

                          {/* Replies List */}
                          {qReplies.length > 0 && (
                            <div className="replies-container">
                              {qReplies.map(r => {
                                const rAuthor = r.profiles || {};
                                const rAuthorName = rAuthor.nombre_completo || 'Usuario HCE';
                                const rAuthorAvatar = getSafeAvatarUrl(rAuthor.avatar_url);
                                const rAuthorRol = rAuthor.rol || 'estudiante';
                                const rAuthorGrado = rAuthor.grado;
                                const rAuthorPais = rAuthor.pais;
                                
                                const isRAuthorAdmin = rAuthorRol === 'admin';
                                const isRAuthorInstructor = rAuthorRol === 'instructor';
                                
                                const isWithin5MinutesR = r.created_at ? (new Date().getTime() - safeNewDate(r.created_at).getTime()) / (1000 * 60) <= 5 : true;
                                const canDeleteR = user && ((r.user_id === user.id && isWithin5MinutesR) || (profile && profile.rol === 'admin'));

                                return (
                                  <div key={r.id} className="reply-item">
                                    <CornerDownRight className="reply-arrow" size={16} />
                                    <div className="doubt-comment-card reply-card">
                                      <div className="comment-meta">
                                        <div className="comment-avatar mini">
                                          {rAuthorAvatar ? (
                                            <img src={rAuthorAvatar} alt="Avatar" />
                                          ) : (
                                            rAuthorName.charAt(0).toUpperCase()
                                          )}
                                        </div>
                                        <div className="comment-author-details">
                                          <div className="comment-author-name-row">
                                            <span className="comment-author-name">{rAuthorName}</span>
                                            {isRAuthorAdmin && <span className="comment-role-badge admin">Admin</span>}
                                            {isRAuthorInstructor && <span className="comment-role-badge instructor">Docente</span>}
                                            {rAuthorPais && <span className="comment-country">({rAuthorPais})</span>}
                                          </div>
                                          <span className="comment-author-subtitle">
                                            {rAuthorGrado || 'Alumno'}
                                          </span>
                                        </div>
                                        
                                        {canDeleteR && (
                                          <button 
                                            onClick={() => handleDeleteComment(r.id)} 
                                            className="comment-delete-btn"
                                            title="Eliminar respuesta"
                                          >
                                            <Trash2 size={14} />
                                          </button>
                                        )}
                                      </div>
                                      <div className="comment-content">
                                        {r.content}
                                      </div>
                                      <div className="comment-footer">
                                        <span className="comment-date">
                                          {formatDateSafeShort(r.created_at)}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Reply Box */}
                          {activeReplyBox === q.id && (
                            <form onSubmit={(e) => handleAddReply(e, q.id)} className="reply-form">
                              <CornerDownRight className="reply-arrow" size={16} />
                              <div className="reply-textarea-wrapper">
                                <textarea
                                  rows="2"
                                  value={replyTexts[q.id] || ''}
                                  onChange={(e) => setReplyTexts({ ...replyTexts, [q.id]: e.target.value })}
                                  placeholder="Escribe tu respuesta..."
                                  required
                                ></textarea>
                                <button
                                  type="submit"
                                  disabled={submittingComment || !(replyTexts[q.id] || '').trim()}
                                  className="back-btn reply-submit-btn"
                                >
                                  <Send size={12} />
                                </button>
                              </div>
                              {replyErrors[q.id] && <p className="doubts-error" role="alert">{replyErrors[q.id]}</p>}
                            </form>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
            )}

          </div>

          {/* Right Column: temario y cursos relacionados. La información del
              curso va arriba, en la franja de InfoCursoAula. */}
          <div className="classroom-info-sidebar">
            {renderTemario('temario--escritorio')}

            {/* Sidebar recommendations */}
            {recommendedCourses.length > 0 && (
              <div className="classroom-card">
                <h2 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Sparkles size={16} style={{ color: '#00bcd4' }} />
                  Cursos relacionados
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {recommendedCourses.map(rec => (
                    <Link
                      key={rec.id}
                      to={`/classroom/${rec.id}`}
                      onClick={() => {
                        setWatchPercent(0);
                        setShowExam(false);
                        setExamAnswers({});
                        setExamScore(null);
                        setGeneratedCertUrl('');
                        setCertificadoEmitido(null);
                        maxTimeWatchedRef.current = 0;
                      }}
                      className="classroom-rec-card"
                      style={{ flexDirection: 'row' }}
                    >
                      <img
                        src={rec.image_url || rec.image || 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=300&q=80'}
                        alt={rec.title}
                        className="classroom-rec-img"
                      />
                      <div className="classroom-rec-info">
                        <h5 className="classroom-rec-title">{rec.title}</h5>
                        <span className="classroom-rec-meta">{rec.duracion || 'Sin duración'} • {rec.modalidad || 'Online'}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

        </div>
      </main>

      {/* Celular y tableta: el temario va en un cajón con botón fijo. */}
      {lecciones.length > 1 && (
        <button
          type="button"
          className="aula-lecciones-btn"
          onClick={() => setTemarioAbierto(true)}
          aria-haspopup="dialog"
          aria-expanded={temarioAbierto}
        >
          <ListOrdered size={18} aria-hidden="true" />
          <span>Lecciones</span>
          <span className="aula-lecciones-num">{leccionesHechas}/{navegables.length}</span>
        </button>
      )}
      {temarioAbierto && (
        <div className="aula-cajon-fondo" onClick={() => setTemarioAbierto(false)}>
          <div
            ref={cajonRef}
            tabIndex={-1}
            className="aula-cajon"
            role="dialog"
            aria-modal="true"
            aria-label="Lecciones del curso"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="aula-cajon-cerrar" onClick={() => setTemarioAbierto(false)} aria-label="Cerrar lecciones" autoFocus>
              <X size={18} />
            </button>
            {renderTemario('temario--cajon')}
          </div>
        </div>
      )}

      {renderAvisoAula()}
    </div>
  );
};

export default Classroom;
