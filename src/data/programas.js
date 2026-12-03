// Programas de HCE para el hub /programas, la página Para hospitales y el SEO.
// Solo datos confirmados en el sitio; lo que falta se dice como "consulta".
// `imagen`: foto del programa; `poster`: la tarjeta con su logo (la misma del inicio).

// Definición más amplia (2 dic, revisión de SEO): nombra a todo el público
// (residentes, enfermería, perfusión, equipos e instituciones) y todas las
// formas de aprender, para no limitar el posicionamiento a pocas palabras.
export const DEFINICION_HCE = 'HCE – Healthcare Training Experience es una organización mexicana de educación médica continua especializada en ECMO (oxigenación por membrana extracorpórea), cuidados críticos, perfusión y simulación clínica. Forma a médicos especialistas, residentes, enfermería, perfusionistas y equipos multidisciplinarios de hospitales, clínicas, universidades e instituciones de salud de México y Latinoamérica, con diplomados internacionales, cursos en línea, el simulador ECMO SIM y entrenamientos en sitio.';

// Encabezado y texto de /programas y /entrenamiento-en-sitio (los usan la página y el
// HTML estático de src/data/seo.js, así no se desfasan).
export const PROGRAMAS_H1 = 'Líderes en Cursos de ECMO y Alianzas Académicas en México y Latinoamérica';
export const PROGRAMAS_TEXTO = 'En HCE – Healthcare Training Experience desarrollamos programas propios de alta especialización en ECMO, cuidados críticos y simulación clínica. Como academia comprometida con la vanguardia médica, unimos fuerzas mediante colaboraciones científicas en salud cardiovascular, neumología, procuración y donación de órganos y tejidos, entre otras, junto a reconocidas instituciones, colegios y sociedades médicas de la región.';
// "Para hospitales" pasó a "Entrenamiento en sitio" (2 dic): el nombre anterior
// dejaba fuera a clínicas, universidades y equipos que no son de un hospital.
export const HOSPITALES_H1 = 'Entrenamiento en ECMO en sitio para hospitales e instituciones';
export const HOSPITALES_TEXTO = 'Llevamos el entrenamiento en ECMO a tu hospital, clínica, universidad o institución de salud: de la teoría a la simulación clínica, capacitación práctica en el equipo de ECMO que usa tu unidad, contrapulsación y conferencias institucionales. Llevamos nuestro simulador ECMO SIM y creamos un portal para tu entrenamiento con bibliografía científica y seguimiento de avance.';

export const PROGRAMAS = [
  {
    id: 'paris',
    nombre: 'Paris International Diploma in ECMO',
    ruta: '/paris-diploma-ecmo',
    inscripcion: '/inscripciones-step1',
    publico: 'Médicos especialistas, residentes, enfermería y otros profesionales de la salud',
    modalidad: 'Presencial: Step 1 (teórico) y Step 2 (práctico con simulación clínica de alta fidelidad)',
    inicio: 'Próximamente inscripciones 2027',
    distintivo: 'Profesores Alain Combes y Matthieu Schmidt, del Hospital Pitié-Salpêtrière de París',
    resumen: 'Formación avanzada en ECMO con el equipo del Hospital Pitié-Salpêtrière de París. Se divide en Step 1 (teórico) y Step 2 (práctico con simulación clínica de alta fidelidad). La próxima generación será del 8 al 11 de noviembre de 2027; las inscripciones abren próximamente.',
    imagen: '/consultas/certificacion-ecmo.webp',
    poster: '/assets/componentes/expparis.webp',
    consultas: ['que-es-ecmo', 'ecmo-vv-vs-va', 'canulacion-ecmo', 'destete-ecmo', 'ecpr', 'certificacion-ecmo'],
  },
  {
    id: 'nursing',
    nombre: 'ECMO Nursing Care Course',
    ruta: '/ecmo-nursing-care',
    inscripcion: '/inscripciones-ecmo-nursing',
    publico: 'Enfermería en cuidados intensivos',
    modalidad: 'Fase virtual de 2 meses (aprendizaje sincrónico y asincrónico) y fase presencial de simulación clínica',
    inicio: '22 de febrero de 2027 (3.ª edición, inscripciones abiertas)',
    distintivo: 'El primer curso de ECMO diseñado por y para enfermería',
    resumen: 'Programa de alta especialidad en ECMO para enfermería en cuidados intensivos: vigilancia del circuito, monitoreo del paciente, cuidado de las cánulas, protocolos y respuesta a emergencias. Fase virtual de 2 meses con 19 expertos internacionales y fase práctica de simulación, con aval de la FLECI.',
    imagen: '/consultas/cuidados-enfermeria-ecmo.webp',
    poster: '/assets/componentes/expnur.webp',
    consultas: ['cuidados-enfermeria-ecmo', 'monitoreo-enfermeria-ecmo', 'sitio-canulacion-ecmo', 'anticoagulacion-ecmo', 'movilizacion-prono-ecmo', 'traslado-paciente-ecmo'],
  },
  {
    id: 'sim',
    nombre: 'ECMO SIM',
    ruta: '/simulador-ecmo-sim',
    inscripcion: '/simulador-ecmo-sim',
    publico: 'Profesionales y equipos multidisciplinarios interesados en entrenarse en ECMO',
    modalidad: 'Simulador virtual',
    inicio: 'Disponible',
    distintivo: 'Simulador clínico virtual en 3D con un paciente en ECMO cuyas constantes reaccionan a cada decisión',
    resumen: 'Simulador clínico 100% virtual que recrea una terapia intensiva en 3D con un paciente en ECMO cuyas constantes reaccionan a cada decisión, para practicar decisiones y emergencias del circuito.',
    imagen: '/consultas/simulacion-ecmo.webp',
    poster: '/assets/componentes/expsim.webp',
    consultas: ['simulacion-ecmo', 'emergencias-circuito-ecmo', 'circuito-ecmo', 'ecmo-vv-vs-va'],
  },
  // Insuficiencia cardiaca: el diplomado se retiró del sitio el 25 ago 2026
  // ("no está listo para publicarse"). Se vuelve a agregar cuando se publique.

];
