// HCE Empresarial (/empresarial): la parte "business to business" del sitio.
// Pedido de la Dra. Trejo (audio del 18 dic 2026): dos botones arriba, HCE y
// HCE Empresarial; en Empresarial cambia todo. Muy breve: las dos opciones
// (curso desde cero y producción), lo que hacemos con fotos, las fortalezas y
// un formulario de cotización que llega a finanzas@ y academia@.
// Los brochures NO se enlazan aquí: la Dra. los presenta en la cita.
// Los textos salen de los brochures (Experiencias Académicas a la Medida y
// Soluciones In-House); si cambian allá, conviene cambiarlos aquí también.

const B = '/brochure/img';
const BC = '/brochure-curso/img';
const BI = '/brochure-instituciones/img';

export const SERVICIOS = [
  {
    id: 'curso',
    titulo: 'Creamos tu curso desde cero',
    marca: 'Experiencias Académicas a la Medida',
    texto: 'Tu institución pone la ciencia y nosotros armamos todo lo demás, de la idea al certificado: programa, avales, sitio web, registro y pagos, portal con app y constancias.',
    incluye: ['Cursos y diplomados', 'Seminarios web', 'Congresos académicos', 'Virtual, on demand, presencial o híbrido'],
    foto: `${B}/sede-inc-4.webp`,
    fotoAlt: 'Profesores y alumnos alrededor de un simulador durante un diplomado',
    detalle: `${BC}/web-cnadot-inic.webp`,
    detalleAlt: 'Sitio web de un programa académico hecho por HCE',
    boton: 'Cotizar un curso',
  },
  {
    id: 'produccion',
    titulo: 'Producimos tu evento y tu contenido',
    marca: 'Soluciones In-House',
    texto: 'Congresos, simposios y lanzamientos en tu sede, y contenidos médicos grabados en nuestro foro o donde los necesites: de la producción a la postproducción.',
    incluye: ['Congresos y simposios', 'Video lectures y cápsulas', 'Podcast', 'Streaming y videomemorias'],
    foto: `${BI}/congreso-escenario.webp`,
    fotoAlt: 'Escenario de un congreso médico con pantallas e iluminación',
    detalle: `${BI}/foro-control.webp`,
    detalleAlt: 'Mesa de control para una transmisión en vivo',
    boton: 'Cotizar una producción',
  },
];

// Galería horizontal: lo académico y la producción, intercalados.
const ACADEMICO = 'Académico';
const PRODUCCION = 'Producción';
export const GALERIA = [
  { texto: 'Congresos', tipo: PRODUCCION, foto: `${BI}/congreso-auditorio.webp` },
  { texto: 'Diseño académico', tipo: ACADEMICO, foto: `${BC}/programa-cnadot-objetivos.webp` },
  { texto: 'Video lectures', tipo: PRODUCCION, foto: `${BI}/fmt-videoclase.webp` },
  { texto: 'Identidad gráfica', tipo: ACADEMICO, foto: `${BC}/id-neurosono.webp` },
  { texto: 'Podcast', tipo: PRODUCCION, foto: `${BI}/set-podcast.webp` },
  { texto: 'Sitio web del programa', tipo: ACADEMICO, foto: `${BC}/web-cnadot-esce.webp` },
  { texto: 'Foro con pantalla verde', tipo: PRODUCCION, foto: `${BI}/foro-camara.webp` },
  { texto: 'Seminarios web', tipo: ACADEMICO, foto: `${BC}/webinar-latice.webp` },
  { texto: 'Town halls', tipo: PRODUCCION, foto: `${BI}/ev-townhall.webp` },
  { texto: 'Avales académicos', tipo: ACADEMICO, foto: `${BC}/aval-ishlt.webp` },
  { texto: 'Entrevistas', tipo: PRODUCCION, foto: `${BI}/grabacion-entrevista.webp` },
  { texto: 'Portal con app móvil', tipo: ACADEMICO, foto: `${BC}/portal-ipad.webp` },
  { texto: 'Animación', tipo: PRODUCCION, foto: `${BI}/fmt-animacion.webp` },
  { texto: 'Registro y pagos', tipo: ACADEMICO, foto: `${BC}/cnadot-registro.webp` },
  { texto: 'Documentales', tipo: PRODUCCION, foto: `${BI}/fmt-documental.webp` },
  { texto: 'Simulación clínica', tipo: ACADEMICO, foto: `${B}/gal-5.webp` },
  { texto: 'Postproducción', tipo: PRODUCCION, foto: `${BI}/postproduccion.webp` },
  { texto: 'Constancias', tipo: ACADEMICO, foto: `${B}/gye-1.webp` },
];

// "De la idea al certificado" (brochure de Experiencias a la Medida).
export const ETAPAS = [
  { titulo: 'Diseñamos', items: ['Diseño académico', 'Identidad gráfica', 'Sitio web de tu experiencia'] },
  { titulo: 'Coordinamos', items: ['Coordinación académica y soporte técnico', 'Avales académicos'] },
  { titulo: 'Producimos', items: ['Producción audiovisual', 'Grabación en foro o en tu sede'] },
  { titulo: 'Operamos', items: ['Marketing y difusión', 'Portal con app móvil', 'Registro, pagos y facturación', 'Hosting y mantenimiento'] },
];

// "Contamos con 4 áreas estratégicas in-house" (brochure In-House).
export const AREAS = [
  { titulo: 'Médica', color: 'cian', foto: `${B}/sede-inc-3.webp`, texto: 'Médicos y enfermeras especialistas revisan cada contenido para que el rigor científico no se pierda.' },
  { titulo: 'Producción', color: 'rojo', foto: `${BI}/foro-control.webp`, texto: 'Foro estudio, cabina de audio, streaming y equipo propio para grabar y transmitir.' },
  { titulo: 'Creativa', color: 'naranja', foto: `${BI}/fmt-videojournal.webp`, texto: 'Guion, concepto, diseño gráfico, motion graphics, 3D e ilustración.' },
  { titulo: 'Meeting planning', color: 'verde', foto: `${BI}/ev-minimeeting.webp`, texto: 'Sede, hospedaje, traslados y catering para que tu evento salga completo.' },
];

export const PAISES = ['México', 'Ecuador', 'Chile', 'Argentina', 'Bolivia', 'El Salvador', 'Panamá'];

// La misma lista de instituciones que los brochures (.logos-todos).
export const LOGOS = [
  ['/assets/logo-cenatra.svg', 'CENATRA: Centro Nacional de Trasplantes'],
  [`${B}/logos/smnyct.webp`, 'Sociedad Mexicana de Neumología y Cirugía de Tórax'],
  [`${B}/logos/iner.webp`, 'Instituto Nacional de Enfermedades Respiratorias Ismael Cosío Villegas'],
  [`${B}/logos/cardiologia.webp`, 'Instituto Nacional de Cardiología Ignacio Chávez'],
  [`${B}/logos/alat.webp`, 'ALAT: Asociación Latinoamericana de Tórax'],
  [`${B}/logos/cns-bolivia.webp`, 'Caja Nacional de Salud, Bolivia'],
  [`${B}/logos/hospital-central-mendoza.webp`, 'Hospital Central de Mendoza'],
  [`${B}/logos/ampros.webp`, 'AMPROS: Asociación Mendocina de Profesionales de la Salud'],
  [`${B}/logos/latice.webp`, 'LATICE: Liderazgo Académico en Terapia Intensiva y Cuidados Especializados'],
  [`${B}/logos/elso.webp`, 'ELSO: Extracorporeal Life Support Organization'],
  [`${B}/logos/ishlt.webp`, 'ISHLT: International Society for Heart and Lung Transplantation'],
  [`${B}/logos/fleci.webp`, 'FLECI: Federación Latinoamericana de Enfermería en Cuidado Intensivo'],
  [`${B}/logos/pitie-salpetriere.webp`, 'Hôpital Pitié-Salpêtrière AP-HP'],
  [`${B}/logos/clinica-guayaquil.webp`, 'Clínica Guayaquil'],
  [`${B}/logos/hospital-bloom.webp`, 'Hospital Nacional de Niños Benjamín Bloom, El Salvador'],
  [`${B}/logos/css-panama.webp`, 'Caja de Seguro Social, Panamá'],
  [`${B}/logos/spi.webp`, 'SPI'],
  [`${B}/logos/pratico-sante.webp`, 'Prático Santé'],
  [`${B}/logos/phase-in-medical.webp`, 'Phase in Medical'],
];

// Cifras del brochure de Experiencias a la Medida ("Nuestra experiencia").
export const CIFRAS_HCE = [
  { n: 15, sufijo: 'k', texto: 'profesionales médicos en nuestra comunidad' },
  { n: 1, sufijo: 'k', texto: 'clases producidas' },
  { n: 300, sufijo: '', texto: 'seminarios web organizados' },
  { n: 100, sufijo: '', texto: 'docentes internacionales, líderes en EUA, Latinoamérica y Europa' },
  { n: 10, sufijo: '', texto: 'sedes en la región' },
];

// Cifras que salen de las listas de arriba.
export const CIFRAS = [
  { n: LOGOS.length, texto: 'instituciones y sociedades han trabajado con nosotros' },
  { n: PAISES.length, texto: `países: ${PAISES.slice(0, -1).join(', ')} y ${PAISES.at(-1)}` },
  { n: AREAS.length, texto: 'áreas propias: médica, producción, creativa y meeting planning' },
];

// Tarjetas flotantes de la portada.
export const PORTADA = {
  congreso: { foto: `${BI}/congreso-auditorio.webp`, alt: 'Auditorio lleno durante un congreso médico' },
  podcast: { foto: `${BI}/set-podcast.webp`, alt: 'Set de podcast médico con micrófonos y cámaras' },
};

// Pestañas de HCE Empresarial (rutas bajo /empresarial).
export const PESTANAS = [
  { ruta: '/empresarial', texto: 'Inicio', fin: true },
  { ruta: '/empresarial/cursos', texto: 'Cursos a la medida' },
  { ruta: '/empresarial/produccion', texto: 'Producción' },
  { ruta: '/empresarial/nosotros', texto: 'Nosotros' },
  { ruta: '/empresarial/contacto', texto: 'Contacto' },
];

export const PARA_QUIEN = [
  { titulo: 'Sociedades médicas', texto: 'Congresos, cursos de la sociedad y educación continua para sus miembros.' },
  { titulo: 'Colegios médicos', texto: 'Programas con aval, recertificación y seminarios para sus agremiados.' },
  { titulo: 'Instituciones de salud', texto: 'Hospitales públicos y privados que capacitan a sus equipos clínicos.' },
  { titulo: 'Industria farmacéutica', texto: 'Lanzamientos, advisory boards, simposios y contenidos médicos.' },
];

// "Ya hicimos experiencias en estas áreas".
export const ESPECIALIDADES = ['Cuidados intensivos', 'Cardiología', 'Neumología', 'Donación de órganos y tejidos', 'Trasplante', 'Enfermería', 'Emergencias', 'Simulación clínica', 'Educación', 'Investigación'];

// "Un proceso claro, de principio a fin".
export const PROCESO = [
  { titulo: 'Diagnóstico', texto: 'Nos alineamos a la necesidad de tu equipo, a quién va dirigida tu experiencia y al presupuesto disponible.' },
  { titulo: 'Diseño', texto: 'Definimos el programa y el calendario.' },
  { titulo: 'Producción', texto: 'Desarrollamos los contenidos necesarios para montar tu experiencia.' },
  { titulo: 'Lanzamiento', texto: 'Difusión en web, redes y correo para abrir inscripciones.' },
  { titulo: 'Operación', texto: 'Experiencia de usuario cuidada hasta el último minuto.' },
  { titulo: 'Cierre', texto: 'Emisión de constancias y reportes finales.' },
];

// ---------- Cursos a la medida ----------
export const TIPOS_EXPERIENCIA = ['Cursos', 'Entrenamientos', 'Diplomados', 'Seminarios web', 'Congresos', 'Simposios', 'Encuentros', 'Summits', 'Convenciones', 'Lanzamientos'];
export const MODALIDADES = [
  { texto: 'Virtuales', foto: `${BI}/fmt-videoclase.webp` },
  { texto: 'On demand', foto: `${BC}/portal-esc-cursos.webp` },
  { texto: 'Presenciales', foto: `${B}/sede-scl-6.webp` },
  { texto: 'Híbridos', foto: `${BI}/grabacion-remota.webp` },
];

// Los 10 servicios de "Todo lo que necesita tu experiencia educativa".
export const SERVICIOS_CURSO = [
  {
    id: 'diseno', titulo: 'Diseño académico', pregunta: '¿Qué sabrá hacer tu alumno al terminar? Ahí empieza todo.',
    intro: 'Para asegurar un aprendizaje real y medible, definimos junto a tu comité académico:',
    puntos: ['Nombre de la experiencia', 'Objetivos de aprendizaje generales y específicos por curso, módulo y lección', 'Perfil y requisitos de ingreso', 'Metodología y evaluación', 'Requisitos de aprobación para certificación', 'Docentes nacionales e internacionales'],
    fotos: [`${BC}/programa-cnadot-objetivos.webp`, `${BC}/programa-cnadot-dirigido.webp`, `${BC}/programa-cnadot-fase3.webp`],
  },
  {
    id: 'coordinacion', titulo: 'Coordinación académica y soporte técnico', pregunta: '¿Quién te respalda con tus docentes y alumnos en el día a día?',
    intro: 'Para que tú te enfoques en lo importante y nadie se quede sin respuesta, gestionamos contigo la operación completa:',
    puntos: ['Comunicación y seguimiento con profesores para entregas y calendario', 'Inducción y acompañamiento continuo a los participantes', 'Soporte técnico en tiempo real antes, durante y después de cada sesión', 'Control de asistencia, reporte de avance académico y resolución de incidencias'],
    fotos: [`${B}/sede-inc-4.webp`, `${BC}/webinar-latice.webp`, `${BI}/grabacion-remota.webp`],
  },
  {
    id: 'avales', titulo: 'Avales académicos', pregunta: '¿Cómo le damos respaldo y peso curricular a tu programa?',
    intro: 'Para elevar el prestigio de tu experiencia y atraer a más profesionales de la salud, te acompañamos en:',
    puntos: ['Identificación de sociedades médicas, universidades o consejos afines', 'Armado y entrega de expedientes académicos y cartas descriptivas', 'Seguimiento administrativo como tus aliados o representantes'],
    programas: ['Paris International Diploma in ECMO', 'ECMO Nursing Care Course', 'Curso Integral de Espirometría', 'CNADOT: Donación de Órganos y Tejidos', 'Manejo Avanzado en Insuficiencia Cardiaca'],
    logos: [`${B}/logos/elso.webp`, `${B}/logos/fleci.webp`, `${B}/logos/alat.webp`, `${B}/logos/smnyct.webp`, `${B}/logos/ishlt.webp`],
    fotos: [`${BC}/aval-ishlt.webp`],
  },
  {
    id: 'identidad', titulo: 'Identidad gráfica', pregunta: '¿Cómo hacemos que tu programa se vea tan sólido como su contenido?',
    intro: 'Para proyectar profesionalismo y diferenciarte desde el primer vistazo, diseñamos:',
    puntos: ['Línea visual, paleta de color y logotipo propios', 'Plantillas para las presentaciones de tus ponentes', 'Programa académico atractivo gráficamente', 'Piezas para difusión, encabezados y materiales descargables', 'Diplomas, constancias y certificados'],
    fotos: [`${BC}/id-paris.webp`, `${BC}/id-nursing.webp`, `${BC}/id-neurosono.webp`, `${BC}/id-espirometria.webp`, `${BC}/id-insuficiencia.webp`, `${BI}/cnadot-convocatoria.webp`],
  },
  {
    id: 'audiovisual', titulo: 'Producción audiovisual', pregunta: '¿Cómo convertimos el conocimiento clínico en contenido de alto impacto?',
    intro: 'Para retener la atención del alumno sin sacrificar el rigor científico, producimos:',
    puntos: ['Grabación profesional en nuestro foro, en tu hospital o consultorio, o de forma remota', 'Edición básica o dinámica con cortinillas, gráficos médicos, subtítulos y animaciones', 'Cápsulas, videoclases, video journal, animación, podcast, entrevistas, testimonios y más', 'Revisión editorial y control de calidad con precisión científica'],
    fotos: [`${BI}/fmt-capsula.webp`, `${BI}/fmt-videoclase.webp`, `${BI}/fmt-animacion.webp`, `${BI}/fmt-podcast.webp`],
  },
  {
    id: 'portal', titulo: 'Portal educativo con app móvil', pregunta: '¿Dónde y cómo vivirán la experiencia tus alumnos?',
    intro: 'Para ofrecer un entorno de estudio cómodo, moderno y accesible desde cualquier dispositivo, implementamos:',
    puntos: ['Renta de portal listo para usar o desarrollo a la medida, con tu imagen', 'Acceso web y app móvil, con descarga de contenidos para estudiar sin conexión', 'Encuestas, exámenes, tareas, foros, sesiones y reportes por alumno, grupo o curso', 'Constancias automáticas con código QR'],
    dato: { valor: '24/7', texto: 'apoyo técnico a más de 300 alumnos al mismo tiempo' },
    fotos: [`${BC}/portal-esc-inicio.webp`, `${BC}/portal-ipad.webp`, `${BC}/portal-celular.webp`],
  },
  {
    id: 'marketing', titulo: 'Marketing y difusión', pregunta: '¿Cómo logramos que los profesionales indicados se inscriban?',
    intro: 'Para aumentar tu alcance, ejecutamos:',
    puntos: ['Estrategia de comunicación y calendario de contenidos en redes sociales', 'Campañas de pauta pagada segmentadas', 'Alcance por medio de email marketing', 'Monitoreo de métricas y optimización del presupuesto que nos indiques'],
    fotos: [`${BI}/cnadot-convocatoria.webp`, `${BC}/correo-nursing.webp`],
  },
  {
    id: 'web', titulo: 'Sitio web de tu experiencia', pregunta: '¿Dónde consultan los interesados toda la información en segundos?',
    intro: 'Para convertir visitas en alumnos inscritos, desarrollamos un sitio con:',
    puntos: ['Presentación clara del programa, temario, fechas y avales', 'Semblanzas del comité académico y profesores invitados', 'Preguntas frecuentes y canales directos de contacto', 'Botones conectados al proceso de inscripción y facturación'],
    fotos: [`${BC}/web-cnadot-inic.webp`, `${BC}/web-cnadot-prog.webp`, `${BC}/web-cnadot-expe.webp`, `${BC}/web-cnadot-logos.webp`],
  },
  {
    id: 'registro', titulo: 'Registro, pagos y facturación', pregunta: '¿Cómo cobras y administras inscripciones sin carga operativa?',
    intro: 'Podemos operar por ti:',
    puntos: ['Formularios de registro y base de datos organizada de participantes', 'Pasarela de pagos con tarjeta, transferencia y meses sin intereses', 'Emisión y envío de facturas a tus alumnos', 'Control de cupos, becas, códigos de descuento y reportes de ingresos'],
    nota: 'Se considera una comisión por gestión financiera.',
    fotos: [`${BC}/cnadot-registro.webp`, `${BC}/cnadot-plan.webp`, `${BC}/web-facturacion.webp`],
  },
  {
    id: 'hosting', titulo: 'Hosting y mantenimiento', pregunta: '¿Tu plataforma seguirá lista para la próxima generación?',
    intro: 'Para proteger tu inversión y escalar tu programa año con año sin empezar de cero, garantizamos:',
    puntos: ['Alojamiento seguro en servidores de alta disponibilidad y respaldos periódicos', 'Actualizaciones técnicas, de seguridad y de compatibilidad en web y app', 'Resguardo del contenido, historiales y bases de datos de alumnos', 'Puesta a punto rápida para nuevas ediciones o versiones on demand'],
    fotos: [`${BC}/portal-esc-cursos.webp`, `${BI}/portal-institucion.webp`],
  },
];

// ---------- Producción ----------
export const TIPOS_EVENTO = ['Convenciones', 'Lanzamientos', 'Kick offs', 'Town halls', 'Advisory boards', 'Mini meetings', 'Summits', 'Stand alones', 'Simposios', 'TV juegos'];
export const FOTOS_EVENTO = [
  { foto: `${BI}/congreso-auditorio.webp`, texto: 'Congresos y convenciones' },
  { foto: `${BI}/ev-townhall.webp`, texto: 'Town halls' },
  { foto: `${BI}/ev-minimeeting.webp`, texto: 'Mini meetings y advisory boards' },
  { foto: `${BI}/congreso-sala.webp`, texto: 'Simposios' },
];
export const FORMATOS = [
  { texto: 'Video lectures', foto: `${BI}/fmt-videoclase.webp` },
  { texto: 'Cápsulas', foto: `${BI}/fmt-capsula.webp` },
  { texto: 'Podcast', foto: `${BI}/fmt-podcast.webp` },
  { texto: 'Documentales', foto: `${BI}/fmt-documental.webp` },
  { texto: 'Video journal', foto: `${BI}/fmt-videojournal.webp` },
  { texto: 'Animación', foto: `${BI}/fmt-animacion.webp` },
  { texto: 'Entrevistas', foto: `${BI}/fmt-entrevista.webp` },
  { texto: 'Testimoniales', foto: `${BI}/fmt-testimonio.webp` },
  { texto: 'Comerciales', foto: `${BI}/fmt-comercial.webp` },
  { texto: 'Corporativos', foto: `${BI}/fmt-corporativo.webp` },
  { texto: 'Reportajes', foto: `${BI}/fmt-reportaje.webp` },
  { texto: 'Infográficos', foto: `${BI}/fmt-infografia.webp` },
  { texto: 'Demostrativos y role plays', foto: `${BI}/fmt-demostrativo.webp` },
  { texto: 'Teasers y eye catchers', foto: `${BI}/fmt-teaser.webp` },
  { texto: 'Ilustración', foto: `${BI}/fmt-ilustracion.webp` },
];
export const SERVICIOS_PRODUCCION = [
  {
    id: 'eventos', titulo: 'Eventos', texto: 'Contamos con una amplia oferta de equipo y soluciones integrales.',
    grupos: [
      { titulo: 'Meeting planning', puntos: ['Venue y hospedaje', 'Traslados', 'Catering'] },
      { titulo: 'Producción', puntos: ['Streaming y circuito cerrado de TV', 'Pantalla LED, proyección y mapping', 'Escenografía, audio e iluminación', 'Photo opportunities y videomemorias'] },
    ],
    fotos: [`${BI}/congreso-escenario.webp`, `${BI}/ev-traslado.webp`, `${BI}/ev-catering.webp`],
  },
  {
    id: 'contenidos', titulo: 'Contenidos', texto: 'Producción y postproducción integral, de la idea a la pieza final.',
    grupos: [
      { titulo: 'Idea y diseño', puntos: ['Guion, dirección y concepto creativo', 'Diseño gráfico', 'Motion graphics, 3D y diseño web', 'Ilustración a mano y digital'] },
      { titulo: 'Grabación y edición', puntos: ['Fotografía, video, dron y product shot', 'Foro estudio y cabina de audio', 'Locución y diseño de audio', 'Traducción, doblaje y subtitulaje'] },
    ],
    fotos: [`${BI}/postproduccion.webp`, `${BI}/storyboard.webp`, `${BI}/camaras.webp`],
  },
];
export const FORO = [
  { texto: 'Foro de grabación con pantalla verde', foto: `${BI}/foro-camara.webp` },
  { texto: 'Set de podcast', foto: `${BI}/set-podcast.webp` },
  { texto: 'Entrevistas y testimoniales', foto: `${BI}/grabacion-entrevista.webp` },
  { texto: 'Set para paneles y mesas de discusión', foto: `${BI}/foro-sala.webp` },
  { texto: 'Conducción en foro', foto: `${BI}/ev-set.webp` },
  { texto: 'Mesa de control para transmisiones en vivo', foto: `${BI}/mesa-control.webp` },
];

// ---------- Nosotros ----------
export const SEDES = [
  { ciudad: 'Ciudad de México', pais: 'México', foto: `${B}/sede-iner-2.webp`, texto: 'INER e Instituto Nacional de Cardiología' },
  { ciudad: 'Guayaquil', pais: 'Ecuador', foto: `${B}/sede-gye-2.webp`, texto: 'Clínica Guayaquil' },
  { ciudad: 'Santiago', pais: 'Chile', foto: `${B}/sede-scl-2.webp`, texto: 'Diplomado de ECMO' },
];

export const WHATSAPP_ACADEMIA = 'https://wa.me/525659271906?text=Hola%2C%20quiero%20cotizar%20con%20HCE%20Empresarial';
export const CORREO_FINANZAS = 'finanzas@healthcareexp.com';
