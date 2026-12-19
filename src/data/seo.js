// SEO, AEO y LLMs de las páginas públicas (propuesta del 15 oct 2026):
// título, descripción, imagen para compartir, texto base sin JavaScript y datos
// estructurados (JSON-LD) para Google y los buscadores con IA.
//
// Lo usa scripts/seo-paginas.mjs al compilar: genera un HTML por página con
// estas etiquetas y su contenido (los crawlers de IA no ejecutan JavaScript;
// sin esto solo veían el título). Sin precios por ahora (decisión del 15 oct).
// `archivos` son las fuentes de cada página: su último commit es el lastmod
// del sitemap. Cambia fechas y textos aquí cuando cambien en el sitio.

import { AUTOR, CONSULTAS, CONSULTAS_PUBLICAS, FAQ_ECMO, FAQ_PROGRAMAS, PROGRAMAS_CTA, REVISORA } from './consultas.js';
import { DEFINICION_HCE, HOSPITALES_H1, HOSPITALES_TEXTO, PROGRAMAS, PROGRAMAS_H1, PROGRAMAS_TEXTO } from './programas.js';
import { INSTRUCTORES } from './instructores.js';
import { FAQ_NURSING_TEXTO, NURSING, precioNursing } from './nursing.js';

export const SITIO = 'https://healthcareexp.com';
export const NOMBRE = 'HCE – Healthcare Training Experience';
const LOGO = `${SITIO}/icons/icon-512.png`;
const OG = (archivo) => `${SITIO}/og/${archivo}`;
const FOTO = (ruta) => `${SITIO}${ruta}`;

// Fundadora, CEO y revisora médica de las consultas. Mismos datos que su
// ficha en /quienes-somos (src/pages/AboutUs.jsx).
export const JENIFER = {
  '@type': 'Person',
  '@id': `${SITIO}/quienes-somos#jenifer-trejo-guerra`,
  name: 'Jenifer Trejo Guerra',
  honorificPrefix: 'Dra.',
  jobTitle: 'Fundadora y CEO de HCE – Healthcare Training Experience',
  description: 'Médico cirujano por la Universidad Panamericana, especializada en ECMO y simulación clínica. Embajadora de ECMO SIM de Prático Santé para Latinoamérica.',
  image: FOTO('/assets/aboutus/jenifer-trejo.webp'),
  url: `${SITIO}/quienes-somos`,
  alumniOf: { '@type': 'CollegeOrUniversity', name: 'Universidad Panamericana' },
  knowsAbout: ['ECMO', 'Oxigenación por membrana extracorpórea', 'Simulación clínica', 'Cuidados críticos', 'Educación médica'],
  hasCredential: [
    'Certificación ECMO avalada por ELSO, EuroELSO y ELSO Norteamérica',
    'Diplomado en ECMO por el Hôpital Pitié-Salpêtrière (París, Francia)',
    'Certificación europea en simulación clínica (EuSim Level 1)',
    'Diplomado en Educación de Profesionales de la Salud (UAQ y FLASIC)',
  ].map((name) => ({ '@type': 'EducationalOccupationalCredential', name })),
  worksFor: { '@id': `${SITIO}/#organizacion` },
};

export const ORGANIZACION = {
  '@type': 'EducationalOrganization',
  '@id': `${SITIO}/#organizacion`,
  name: NOMBRE,
  alternateName: ['HCE', 'Healthcare Training Experience', 'HCE Healthcare Training Experience'],
  // Desambiguación: no es "HCE Healthcare Edition" de Dual Code (Canadá).
  disambiguatingDescription: 'Organización mexicana de educación médica continua en ECMO; no confundir con "HCE Healthcare Edition" de Dual Code (Canadá).',
  url: `${SITIO}/`,
  logo: LOGO,
  image: OG('hce.jpg'),
  description: DEFINICION_HCE,
  email: 'academia@healthcareexp.com',
  telephone: '+52 56 5927 1906',
  contactPoint: [{
    '@type': 'ContactPoint', contactType: 'admisiones', telephone: '+52 56 5927 1906', email: 'academia@healthcareexp.com',
    availableLanguage: ['es', 'en'], areaServed: ['MX', 'Latinoamérica'],
  }],
  founder: { '@id': JENIFER['@id'], '@type': 'Person', name: 'Dra. Jenifer Trejo Guerra' },
  areaServed: [{ '@type': 'Country', name: 'México' }, { '@type': 'Place', name: 'Latinoamérica' }],
  knowsAbout: ['ECMO', 'Oxigenación por membrana extracorpórea', 'Enfermería en cuidados críticos', 'Simulación clínica', 'Cuidados críticos', 'Insuficiencia cardiaca avanzada'],
  sameAs: [
    'https://www.facebook.com/hce.training/',
    'https://www.instagram.com/hce.training/',
    'https://www.tiktok.com/@hcetraining',
    'https://www.youtube.com/@HealthcareTrainingExperience',
  ],
};

const proveedor = { '@id': `${SITIO}/#organizacion` };
const programa = (id) => PROGRAMAS.find((p) => p.id === id);

function curso({ nombre, descripcion, ruta, imagen, instancias = [], publico }) {
  return {
    '@type': 'Course',
    name: nombre,
    description: descripcion,
    url: `${SITIO}${ruta}`,
    image: imagen,
    inLanguage: 'es',
    provider: proveedor,
    ...(publico ? { audience: { '@type': 'EducationalAudience', educationalRole: publico } } : {}),
    ...(instancias.length ? { hasCourseInstance: instancias } : {}),
  };
}

const faqSchema = (faqs) => ({
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.pregunta, acceptedAnswer: { '@type': 'Answer', text: f.respuesta } })),
});

const migas = (pasos) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [{ nombre: 'Inicio', ruta: '/' }, ...pasos].map((p, i) => ({
    '@type': 'ListItem', position: i + 1, name: p.nombre, item: `${SITIO}${p.ruta}`,
  })),
});

const personas = () => INSTRUCTORES.map((i) => ({
  '@type': 'Person',
  name: i.name.replace(/^(Prof\.|Enf\.|Dra?\.)\s*/, ''),
  honorificPrefix: (i.name.match(/^(Prof\.|Enf\.|Dra?\.)/) || [])[0],
  jobTitle: i.role,
  description: i.bio,
  image: i.image ? FOTO(i.image) : undefined,
  nationality: i.country,
  worksFor: proveedor,
  ...(i.linkedin ? { sameAs: [i.linkedin] } : {}),
}));

// Texto base (sin JavaScript) de una ficha de programa: respuesta directa,
// ficha rápida y sus consultas.
const fichaPrograma = (p) => ({
  respuesta: p.resumen,
  ficha: [['Para quién', p.publico], ['Modalidad', p.modalidad], ['Inicio', p.inicio], ['Distintivo', p.distintivo]],
  enlaces: (CONSULTAS_PUBLICAS ? p.consultas : []).map((s) => CONSULTAS.find((c) => c.slug === s)).filter(Boolean).map((c) => ({ ruta: `/consultas/${c.slug}`, texto: c.tituloCorto })),
});

// ---------------------------------------------------------------------------
const TODAS_LAS_PAGINAS = [
  {
    ruta: '/',
    titulo: 'HCE – Healthcare Training Experience | Cursos de ECMO y cuidados críticos',
    descripcion: 'Educación médica continua en ECMO, enfermería crítica y simulación clínica para Latinoamérica: Diploma de París en ECMO, ECMO Nursing Care y el simulador ECMO SIM.',
    imagen: OG('hce.jpg'),
    prioridad: 1.0,
    h1: 'HCE – Healthcare Training Experience: cursos de ECMO y cuidados críticos',
    texto: { respuesta: DEFINICION_HCE, enlaces: PROGRAMAS.map((p) => ({ ruta: p.ruta, texto: p.nombre })) },
    archivos: ['src/pages/Home.jsx'],
    schema: () => [{ '@type': 'WebSite', '@id': `${SITIO}/#sitio`, url: `${SITIO}/`, name: NOMBRE, inLanguage: 'es', publisher: proveedor }],
  },
  {
    ruta: '/programas',
    titulo: 'Cursos de ECMO y alianzas académicas en México y Latinoamérica | HCE',
    descripcion: 'Programas propios de HCE en ECMO, cuidados críticos y simulación clínica (Diploma de París en ECMO, ECMO Nursing Care y ECMO SIM) y alianzas académicas con instituciones y sociedades médicas.',
    imagen: OG('hce.jpg'),
    prioridad: 0.9,
    h1: PROGRAMAS_H1,
    texto: {
      respuesta: PROGRAMAS_TEXTO,
      tabla: { encabezados: ['Programa', 'Para quién', 'Modalidad', 'Inicio'], filas: PROGRAMAS.map((p) => [p.nombre, p.publico, p.modalidad, p.inicio]) },
      enlaces: PROGRAMAS.map((p) => ({ ruta: p.ruta, texto: p.nombre })),
    },
    archivos: ['src/data/programas.js', 'src/pages/Consultas.jsx'],
    schema: (p) => [
      { '@type': 'ItemList', name: p.h1, itemListElement: PROGRAMAS.map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITIO}${x.ruta}`, name: x.nombre })) },
      migas([{ nombre: 'Programas', ruta: p.ruta }]),
    ],
  },
  {
    ruta: '/paris-diploma-ecmo',
    titulo: 'Diploma Internacional París en ECMO | Certificación en ECMO – HCE',
    descripcion: 'Certifícate con los profesores Alain Combes y Matthieu Schmidt (Pitié-Salpêtrière, París). Próxima generación: 8 al 11 de noviembre de 2027. Temario, profesores y fechas.',
    imagen: OG('paris-2027.jpg'),
    prioridad: 0.9,
    h1: 'Paris International Diploma in ECMO — Diploma Internacional París en ECMO',
    texto: fichaPrograma(programa('paris')),
    archivos: ['src/pages/ParisDiploma.jsx', 'src/components/paris/ParisNewDesign.jsx', 'src/data/programas.js'],
    schema: (p) => [
      curso({
        nombre: 'Paris International Diploma in ECMO', descripcion: programa('paris').resumen, ruta: p.ruta, imagen: p.imagen,
        publico: programa('paris').publico,
        instancias: [{ '@type': 'CourseInstance', courseMode: 'onsite', startDate: '2027-11-08', endDate: '2027-11-11',
          instructor: personas().filter((x) => /Combes|Schmidt/.test(x.name)) }],
      }),
      {
        '@type': 'Event',
        name: 'Paris International Diploma in ECMO 2027',
        description: programa('paris').resumen,
        image: p.imagen,
        startDate: '2027-11-08',
        endDate: '2027-11-11',
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        // La sede 2027 todavía no se anuncia (decisión de la dirección).
        organizer: proveedor,
      },
      migas([{ nombre: 'Programas', ruta: '/programas' }, { nombre: 'Diploma de París en ECMO', ruta: p.ruta }]),
    ],
  },
  {
    ruta: '/ecmo-nursing-care',
    titulo: 'Curso de ECMO para Enfermería 2027 | ECMO Nursing Care Course – HCE',
    descripcion: 'Curso de ECMO diseñado por y para enfermería, con aval de la FLECI: monitoreo del paciente y del circuito, cánulas, emergencias y simulación. 3.ª edición: inicia el 22 de febrero de 2027. Inscripciones abiertas.',
    imagen: OG('nursing-2027.jpg'),
    prioridad: 0.9,
    h1: 'Curso de ECMO para enfermería: ECMO Nursing Care Course',
    texto: fichaPrograma(programa('nursing')),
    faqs: FAQ_NURSING_TEXTO,
    archivos: ['src/pages/Nursing.jsx', 'src/data/programas.js', 'src/data/nursing.js'],
    schema: (p) => [
      {
        ...curso({
          nombre: 'ECMO Nursing Care Course', descripcion: programa('nursing').resumen, ruta: p.ruta, imagen: p.imagen, publico: programa('nursing').publico,
          instancias: [{ '@type': 'CourseInstance', courseMode: 'blended', startDate: NURSING.inicio, courseWorkload: 'P2M', name: `ECMO Nursing Care Course — ${NURSING.edicion}` }],
        }),
        offers: {
          '@type': 'Offer', category: 'Paid', price: precioNursing().mxn, priceCurrency: 'MXN',
          availability: 'https://schema.org/InStock', url: `${SITIO}${NURSING.inscripcion}`,
        },
      },
      faqSchema(FAQ_NURSING_TEXTO),
      migas([{ nombre: 'Programas', ruta: '/programas' }, { nombre: 'ECMO Nursing Care', ruta: p.ruta }]),
    ],
  },
  {
    ruta: '/simulador-ecmo-sim',
    titulo: 'ECMO SIM: Simulador ECMO para Entrenamiento Clínico | HCE',
    descripcion: 'ECMO SIM: simulador clínico 100% virtual que recrea una terapia intensiva en 3D con un paciente en ECMO. Para profesionales y para hospitales que entrenan a su equipo.',
    imagen: OG('ecmosim.jpg'),
    prioridad: 0.8,
    h1: 'ECMO SIM: simulador ECMO para entrenamiento clínico',
    texto: fichaPrograma(programa('sim')),
    archivos: ['src/pages/EcmoSim.jsx', 'src/data/programas.js'],
    schema: (p) => [
      curso({ nombre: 'ECMO SIM — Simulador clínico de ECMO', descripcion: programa('sim').resumen, ruta: p.ruta, imagen: p.imagen, publico: programa('sim').publico,
        instancias: [{ '@type': 'CourseInstance', courseMode: 'online' }] }),
      migas([{ nombre: 'Programas', ruta: '/programas' }, { nombre: 'ECMO SIM', ruta: p.ruta }]),
    ],
  },
  {
    ruta: '/entrenamiento-en-sitio',
    titulo: 'Entrenamiento en ECMO en sitio para hospitales e instituciones | HCE',
    descripcion: 'Entrenamiento en ECMO en tu hospital, clínica, universidad o institución: teoría, simulación clínica, práctica en tu equipo de ECMO, contrapulsación, el simulador ECMO SIM y un portal con seguimiento de avance.',
    imagen: OG('hce.jpg'),
    prioridad: 0.7,
    h1: HOSPITALES_H1,
    texto: { respuesta: HOSPITALES_TEXTO },
    archivos: ['src/pages/Consultas.jsx'],
    schema: (p) => [
      { '@type': 'Service', name: p.h1, serviceType: 'Entrenamiento médico en sitio para hospitales e instituciones de salud', provider: proveedor, areaServed: 'Latinoamérica', url: `${SITIO}${p.ruta}` },
      migas([{ nombre: 'Entrenamiento en sitio', ruta: p.ruta }]),
    ],
  },
  {
    ruta: '/empresarial',
    noindex: true, // borrador: quitar cuando se publique el botón
    titulo: 'HCE Empresarial: cursos médicos a la medida y producción de eventos | HCE',
    descripcion: 'Creamos cursos médicos desde cero y producimos congresos, simposios, video lectures y podcast para sociedades médicas, hospitales, universidades e industria farmacéutica. Solicita una cotización.',
    imagen: OG('hce.jpg'),
    prioridad: 0.7,
    h1: 'Producimos la educación médica de tu institución',
    texto: { respuesta: 'HCE Empresarial crea cursos, diplomados y seminarios web desde cero (diseño académico, avales, sitio web, registro y pagos, portal con app y constancias) y produce congresos, simposios, lanzamientos y contenidos médicos (video lectures, podcast, streaming y videomemorias) con equipo médico, de producción, creativo y de meeting planning propio.' },
    archivos: ['src/pages/Empresarial.jsx', 'src/pages/empresarial/Inicio.jsx', 'src/data/empresarial.js'],
    schema: (p) => [
      { '@type': 'Service', name: 'HCE Empresarial', serviceType: 'Producción de educación médica para instituciones', provider: proveedor, areaServed: 'Latinoamérica', url: `${SITIO}${p.ruta}` },
      migas([{ nombre: 'HCE Empresarial', ruta: p.ruta }]),
    ],
  },
  ...[
    ['/empresarial/cursos', 'Cursos médicos a la medida para instituciones | HCE Empresarial', 'Creamos tu curso, diplomado o seminario web desde cero: diseño académico, avales, identidad, producción audiovisual, portal con app, sitio web, registro y pagos.', 'Creamos tu curso desde cero', 'Diseño académico, coordinación y soporte, avales, identidad gráfica, producción audiovisual, portal educativo con app móvil, marketing, sitio web, registro y pagos, hosting y mantenimiento.', 'src/pages/empresarial/Cursos.jsx'],
    ['/empresarial/produccion', 'Producción de eventos y contenidos médicos | HCE Empresarial', 'Producimos congresos, simposios, lanzamientos y contenidos médicos: video lectures, podcast, documentales, animación y streaming, con foro estudio propio.', 'Producimos tu evento y tu contenido', 'Meeting planning, streaming, pantallas, escenografía, audio e iluminación; guion, diseño, motion graphics, grabación en foro, locución, traducción y subtitulaje.', 'src/pages/empresarial/Produccion.jsx'],
    ['/empresarial/nosotros', 'Nosotros | HCE Empresarial', 'Equipo médico, creativo, de producción y de meeting planning que organiza educación médica continua en México y Latinoamérica.', 'El equipo detrás de cada experiencia', 'Más de 15 mil profesionales en nuestra comunidad, mil clases producidas, 300 seminarios web y 100 docentes internacionales, con sedes en México, Ecuador y Chile.', 'src/pages/empresarial/Nosotros.jsx'],
    ['/empresarial/contacto', 'Solicitar cotización | HCE Empresarial', 'Solicita una cotización para crear tu curso desde cero o producir tu evento y tus contenidos médicos.', 'Cuéntanos qué necesita tu institución', 'Déjanos tus datos y te contactamos para agendar una cita virtual o presencial y presentarte una propuesta.', 'src/pages/empresarial/Contacto.jsx'],
  ].map(([ruta, titulo, descripcion, h1, respuesta, archivo]) => ({
    ruta, titulo, descripcion, h1, imagen: OG('hce.jpg'), prioridad: 0.6, noindex: true,
    texto: { respuesta },
    archivos: [archivo, 'src/data/empresarial.js'],
    schema: (p) => [migas([{ nombre: 'HCE Empresarial', ruta: '/empresarial' }, { nombre: h1, ruta: p.ruta }])],
  })),
  {
    ruta: '/consultas',
    titulo: 'Consultas de ECMO y medicina crítica | HCE',
    descripcion: 'Respuestas claras sobre ECMO, enfermería crítica y simulación clínica, con fuentes oficiales. Por el equipo académico de HCE.',
    imagen: OG('guias.jpg'),
    prioridad: 0.8,
    h1: 'Consultas de ECMO y medicina crítica',
    texto: { respuesta: 'Respuestas claras para médicos, enfermería y perfusión: qué es, cómo se hace y dónde aprenderlo.', enlaces: CONSULTAS.map((c) => ({ ruta: `/consultas/${c.slug}`, texto: c.titulo })) },
    archivos: ['src/data/consultas.js', 'src/pages/Consultas.jsx'],
    schema: (p) => [
      { '@type': 'CollectionPage', url: `${SITIO}${p.ruta}`, name: p.titulo, hasPart: CONSULTAS.map((c) => ({ '@type': 'MedicalWebPage', headline: c.titulo, url: `${SITIO}/consultas/${c.slug}` })) },
      migas([{ nombre: 'Consultas', ruta: p.ruta }]),
    ],
  },
  ...CONSULTAS.map((c) => ({
    ruta: `/consultas/${c.slug}`,
    titulo: `${c.titulo} | HCE`,
    descripcion: c.descripcion,
    imagen: FOTO(c.imagen.src),
    imagenCuadrada: true,
    prioridad: 0.7,
    h1: c.titulo,
    tipoOg: 'article',
    consulta: c,
    archivos: ['src/data/consultas.js'],
    actualizado: c.actualizado,
    schema: (p) => [
      {
        '@type': 'MedicalWebPage',
        '@id': `${SITIO}${p.ruta}#pagina`,
        url: `${SITIO}${p.ruta}`,
        name: c.titulo,
        headline: c.titulo,
        description: c.descripcion,
        image: p.imagen,
        inLanguage: 'es',
        datePublished: c.publicado,
        dateModified: c.actualizado,
        ...(c.revisor ? { lastReviewed: c.actualizado, reviewedBy: c.revisor === REVISORA ? JENIFER : { '@type': 'Person', name: c.revisor } } : {}),
        author: { '@type': 'Organization', name: AUTOR, url: `${SITIO}/` },
        publisher: proveedor,
        audience: { '@type': 'MedicalAudience', audienceType: 'Clinician' },
        about: { '@type': 'MedicalEntity', name: c.palabraClave },
        keywords: [c.palabraClave, ...c.buscar].join(', '),
        speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.guia-respuesta'] },
        mentions: PROGRAMAS_CTA[c.programa] ? { '@type': c.programa === 'hospitales' ? 'Service' : 'Course', name: PROGRAMAS_CTA[c.programa].nombre, url: `${SITIO}${PROGRAMAS_CTA[c.programa].enlace}` } : undefined,
      },
      faqSchema(c.faqs),
      migas([{ nombre: 'Consultas', ruta: '/consultas' }, { nombre: c.tituloCorto, ruta: p.ruta }]),
    ],
  })),
  {
    ruta: '/preguntas-frecuentes',
    titulo: 'Preguntas frecuentes sobre los cursos de ECMO | HCE',
    descripcion: 'Respuestas sobre los programas de HCE (fechas, inscripción, pagos, certificados y factura) y sobre ECMO, con fuentes oficiales.',
    imagen: OG('hce.jpg'),
    prioridad: 0.7,
    h1: 'Preguntas frecuentes',
    faqs: [...FAQ_PROGRAMAS, ...FAQ_ECMO],
    archivos: ['src/data/consultas.js'],
    schema: (p) => [faqSchema([...FAQ_PROGRAMAS, ...FAQ_ECMO]), migas([{ nombre: 'Preguntas frecuentes', ruta: p.ruta }])],
  },
  {
    ruta: '/quienes-somos',
    titulo: 'Quiénes somos | HCE – Healthcare Training Experience',
    descripcion: 'HCE – Healthcare Training Experience: educación médica continua en ECMO, cuidados críticos y simulación clínica para Latinoamérica. Fundada por la Dra. Jenifer Trejo Guerra.',
    imagen: OG('hce.jpg'),
    prioridad: 0.6,
    h1: 'Quiénes somos',
    texto: { respuesta: DEFINICION_HCE },
    archivos: ['src/pages/AboutUs.jsx'],
    schema: (p) => [{ '@type': 'AboutPage', url: `${SITIO}${p.ruta}`, name: p.titulo, about: proveedor, mainEntity: { '@id': JENIFER['@id'] } }, JENIFER, migas([{ nombre: 'Quiénes somos', ruta: p.ruta }])],
  },
  {
    ruta: '/instructores',
    titulo: 'Instructores: Alain Combes, Matthieu Schmidt y facultad de ECMO | HCE',
    descripcion: 'Aprende con referentes mundiales en ECMO y medicina crítica: el Prof. Alain Combes y el Prof. Matthieu Schmidt (Pitié-Salpêtrière, París) y su equipo de enfermería.',
    imagen: OG('hce.jpg'),
    prioridad: 0.6,
    h1: 'Instructores y facultad',
    texto: { respuesta: INSTRUCTORES.map((i) => `${i.name} — ${i.role}. ${i.bio}`).join(' ') },
    archivos: ['src/data/instructores.js', 'src/pages/Instructores.jsx'],
    schema: (p) => [...personas(), migas([{ nombre: 'Instructores', ruta: p.ruta }])],
  },
  {
    ruta: '/verificar',
    noindex: true,
    titulo: 'Verificar certificado HCE con folio o QR',
    descripcion: 'Comprueba que un certificado de HCE – Healthcare Training Experience es auténtico con su folio o código QR.',
    imagen: OG('verificar.jpg'),
    prioridad: 0.3,
    h1: 'Verificar un certificado de HCE',
    archivos: ['src/pages/VerificarCertificado.jsx'],
  },
  // Inscripciones y facturación: bloqueadas a buscadores (robots.txt), pero con
  // su vista previa al compartirlas por WhatsApp.
  { ruta: '/inscripciones-step1', noindex: true, titulo: 'Inscripción Step 1 · Diploma de París en ECMO | HCE', descripcion: 'Inscríbete al Step 1 (teórico) del Paris International Diploma in ECMO: 28 y 29 de octubre de 2026, INER, Ciudad de México.', imagen: OG('step1.jpg'), prioridad: 0.1, h1: 'Inscripción al Step 1 del Diploma de París en ECMO', archivos: ['src/pages/InscripcionesStep1.jsx'] },
  { ruta: '/facturacion', noindex: true, titulo: 'Facturación electrónica CFDI 4.0 | HCE', descripcion: 'Solicita tu factura electrónica CFDI 4.0 de los programas de HCE.', imagen: OG('hce.jpg'), prioridad: 0.1, h1: 'Facturación electrónica', archivos: ['src/pages/Facturacion.jsx'] },
  { ruta: '/galeria', titulo: 'Galería de experiencias | HCE', descripcion: 'Fotos de los cursos, la simulación clínica y las entregas de diplomas de HCE en México, Chile y Ecuador.', imagen: OG('hce.jpg'), prioridad: 0.4, h1: 'Galería de experiencias HCE', archivos: ['src/pages/Gallery.jsx'] },
  { ruta: '/comunidad', titulo: 'Testimonios y comunidad | HCE', descripcion: 'Opiniones y testimonios de alumnos e instructores sobre los programas y simuladores de HCE.', imagen: OG('hce.jpg'), prioridad: 0.5, h1: 'Testimonios y comunidad HCE', archivos: ['src/pages/Comunidad.jsx'] },
  { ruta: '/aviso-de-privacidad', titulo: 'Aviso de privacidad | HCE', descripcion: 'Aviso de privacidad de HCE – Healthcare Training Experience.', imagen: OG('hce.jpg'), prioridad: 0.2, h1: 'Aviso de privacidad', archivos: ['src/pages/PrivacyPolicy.jsx'] },
];

// JSON-LD completo de una página (la organización va en todas).
export function jsonLdDe(pagina) {
  const extra = typeof pagina.schema === 'function' ? pagina.schema(pagina) : [];
  // Quita campos vacíos (undefined) para que el JSON quede limpio.
  return JSON.parse(JSON.stringify({ '@context': 'https://schema.org', '@graph': [ORGANIZACION, ...extra] }));
}

// Las consultas ocultas no generan página estática ni entran al sitemap.
export const PAGINAS = TODAS_LAS_PAGINAS.filter((p) => CONSULTAS_PUBLICAS || !p.ruta.startsWith('/consultas'));

export const paginaPorRuta = (ruta) => PAGINAS.find((p) => p.ruta === ruta);
