/* ---------------------------------------------------------------------------
 * Flujos con botones del asistente (sitio público y temas generales del portal).
 *
 * Cada flujo: { text, buttons: [{ label, next } | { label, action }] }.
 * `next` apunta a otra clave de este objeto (o a "home_portal", que el chat
 * resuelve según la pantalla). `action` debe estar en ACCIONES_FLUJO.
 * scripts/verificar-asistente.mjs revisa que no haya botones rotos ni flujos
 * huérfanos: córrelo si agregas o quitas uno.
 * ------------------------------------------------------------------------ */

export const FLUJOS = {

  // ── Bienvenida General ──────────────────────────────────────────────────────
  welcome: {
    text: '¡Hola! Soy el asistente de HCE.\n\n¿En qué puedo ayudarte?',
    buttons: [
      { label: '¿Qué es HCE?',            next: 'que_es_hce' },
      { label: 'Ver programas',            next: 'programas' },
      { label: 'Webinars gratuitos',       next: 'webinars' },
      { label: '¿Qué es el Portal HCE?',  next: 'info_portal' },
      { label: 'Experiencias abiertas',    next: 'disponibles' },
      { label: 'Hablar con un asesor',     next: 'contacto' },
    ],
  },

  info_portal: {
    text: 'El **Portal Académico HCE** es nuestra plataforma digital de educación continua:\n\n**¿Para qué sirve?**\nPara tomar cursos especializados en cuidados críticos, resolver sus evaluaciones (se aprueba con 80%) y descargar los certificados oficiales.\n\nTambién es donde te registras a los **webinars gratuitos**: ahí recibes tu enlace de Zoom y, al terminar la sesión, se desbloquea tu constancia de asistencia.\n\n**¿Cómo accedo?**\nCon la opción de "Acceso Alumnos". Si es tu primera vez, puedes crear tu cuenta ahí mismo.',
    buttons: [
      { label: 'Ingresar al Portal',      action: 'login' },
      { label: 'Webinars gratuitos',      next: 'webinars' },
      { label: 'Volver',                 next: 'home_portal' },
    ],
  },

  // ── Bienvenida Estudiante ───────────────────────────────────────────────────
  welcome_student: {
    text: "¡Hola! Soy tu asistente de HCE.\n\nVeo que estás en el portal de estudiantes. ¿En qué puedo apoyarte hoy?",
    buttons: [
      { label: "¿Cómo tomo mis cursos?", next: "estudiante_clases" },
      { label: "Exámenes y encuestas", next: "estudiante_evaluaciones" },
      { label: "Sesiones en vivo (Zoom)", next: "estudiante_sesiones" },
      { label: "¿Cómo obtengo certificados?", next: "estudiante_certificados" },
      { label: "Tareas", next: "estudiante_tareas" },
      { label: "Calendario, mensajes y archivos", next: "estudiante_herramientas" },
      { label: "Puntos, niveles e insignias", next: "estudiante_logros" },
      { label: "Webinars y constancias", next: "estudiante_webinars" },
      { label: "Problemas con un video", next: "estudiante_video_problemas" },
      { label: "Mi curso está en revisión", next: "estudiante_revision" },
      { label: "Otros temas (General)", next: "welcome" },
    ],
  },

  // ── Bienvenida Administrador ────────────────────────────────────────────────
  welcome_admin: {
    text: "¡Hola! Soy tu asistente de control HCE.\n\nVeo que estás en el portal de administración. ¿En qué proceso de gestión puedo apoyarte hoy?",
    buttons: [
      { label: "Crear un curso y sus lecciones", next: "admin_gestion_cursos" },
      { label: "Exámenes, encuestas y sesiones", next: "admin_evaluaciones" },
      { label: "Reglas del curso", next: "admin_reglas" },
      { label: "Revisar tareas", next: "admin_tareas" },
      { label: "Grupos y divisiones", next: "admin_grupos" },
      { label: "Informes y métricas", next: "admin_metricas" },
      { label: "Notificaciones y mensajes", next: "admin_comunicacion" },
      { label: "Gestionar Webinars", next: "admin_webinars" },
      { label: "Matricular alumnos", next: "admin_matricula" },
      { label: "Cuentas por activar", next: "admin_cuentas" },
      { label: "Seguridad y accesos", next: "admin_seguridad" },
      { label: "Otros temas (General)", next: "welcome" },
    ],
  },

  // ── FLUJOS ESTUDIANTE ───────────────────────────────────────────────────────
  estudiante_clases: {
    text: "Así funcionan los cursos del portal:\n\n1. En **Explorar Cursos** eliges uno. Si es **gratis**, te inscribes con un clic (algunos piden **solicitud**, que aprueba un administrador); si es **de pago**, pagas con tarjeta (en pesos también en efectivo en **OXXO**).\n2. Cada curso tiene **lecciones** agrupadas por módulos: videos, PDF, lecturas, páginas, tareas, exámenes, encuestas y sesiones en vivo. Arriba ves el nombre y la información del curso, y con los botones **Anterior** y **Siguiente** pasas de una lección a otra.\n3. Los videos cuentan como vistos al **90%**. Las lecturas, PDF y páginas se completan **solas** después de un rato de lectura (también puedes tocar **Marcar como completada**). Si quieres avanzar sin terminarla, el portal te pregunta si ya acabaste.\n4. Algunos cursos van **en orden**: la siguiente lección se abre al terminar la anterior.\n5. Los PDF se ajustan a la pantalla del celular y tienen botón **Descargar**. Con **Guardar el curso sin conexión** te lo llevas completo; el temario marca qué lecciones ya tienes guardadas.\n\nAlgunos cursos tienen **días de acceso** o piden terminar antes otro curso.",
    buttons: [
      { label: "Exámenes y encuestas", next: "estudiante_evaluaciones" },
      { label: "¿Cómo obtengo certificados?", next: "estudiante_certificados" },
      { label: "¿Cuánto duran?", next: "estudiante_duracion" },
      { label: "Volver a estudiante", next: "welcome_student" },
    ],
  },

  estudiante_certificados: {
    text: "Depende de si es un **curso** o un **webinar**:\n\n**Cursos.** Cada curso dice qué necesitas: terminar ciertas lecciones, contestar la encuesta de satisfacción y sacar la calificación mínima en sus exámenes (normalmente **80%**). Al cumplirlo se genera tu certificado con tu nombre y folio, y te queda en la pestaña **Certificados**. Algunos diplomados presenciales no entregan certificado en el portal.\n\n**Webinars.** La constancia se desbloquea al terminar la sesión; en algunos hay que ver un porcentaje mínimo del video. También aparece en **Certificados**.\n\nCada certificado lleva un **código QR**: al escanearlo se abre la página de verificación de HCE y confirma que es válido.",
    buttons: [
      { label: "¿Tienen vigencia?", next: "estudiante_certificados_vigencia" },
      { label: "Constancia de webinar", next: "estudiante_webinar_constancia" },
      { label: "Volver a estudiante", next: "welcome_student" },
    ],
  },

  estudiante_certificados_vigencia: {
    text: "Casi todos los certificados son **permanentes**. Algunos cursos tienen **vigencia** (por ejemplo, 12 meses): en la pestaña Certificados, la columna **Vigencia** te dice hasta cuándo vale el tuyo.\n\nTe avisamos por correo **30 días antes** de que venza. Para recertificarte pulsas **\"Recertificarme\"** y vuelves a presentar el examen.\n\nAparte, el **archivo** se queda en el portal 30 días después de emitido: descárgalo y guárdalo.",
    buttons: [
      { label: "Volver a estudiante", next: "welcome_student" },
    ],
  },

  // ── Webinars (estudiante) ───────────────────────────────────────────────────
  estudiante_webinars: {
    text: 'Los webinars de HCE son **gratuitos** y todo se maneja desde aquí, en la pestaña **Webinars** de tu menú:\n\n1. Abre la tarjeta del webinar y pulsa **"Registrar mi asistencia"**.\n2. Zoom te manda a tu correo tu **enlace personal** de entrada. También te queda a la mano en el botón "Entrar al Zoom" de esa misma tarjeta.\n3. Conéctate el día de la sesión con ese enlace.\n4. Al terminar, en la misma tarjeta se desbloquea tu constancia.\n\nUsa siempre tu enlace, no el de un compañero: es lo que nos permite acreditarte la asistencia a ti.',
    buttons: [
      { label: 'Ir a mis webinars',        action: 'portal_webinars' },
      { label: '¿Cómo bajo mi constancia?', next: 'estudiante_webinar_constancia' },
      { label: 'Volver a estudiante',      next: 'welcome_student' },
    ],
  },

  estudiante_webinar_constancia: {
    text: 'En la pestaña **Webinars**, dentro de la tarjeta de la sesión, pulsa **"Desbloquear constancia"**.\n\nLo que pasa después es automático: consultamos el reporte de Zoom y, si apareces con los minutos requeridos, **tu constancia se descarga sola**, con tu nombre y su folio. No tienes que escribir nada ni pedírnosla.\n\nSolo si Zoom no te reconoce —suele pasar cuando entraste con otro correo o desde el equipo de alguien más— te pediremos el **código que el ponente dijo al cerrar la clase**.\n\nY si no alcanzaste a conectarte, espera: liberamos la grabación más adelante.',
    buttons: [
      { label: 'Ir a mis webinars',        action: 'portal_webinars' },
      { label: 'Volver a estudiante',      next: 'welcome_student' },
    ],
  },

  estudiante_evaluaciones: {
    text: "Dentro del curso puede haber **exámenes** (diagnóstico, evaluaciones por módulo) y **encuestas** de satisfacción.\n\n**Exámenes:** pulsas \"Comenzar\", contestas y los califica el portal al momento. Ves tu calificación, cuántos intentos te quedan y, si el examen lo permite, qué contestaste bien.\n\n**Encuestas:** se responden una vez; no tienen calificación.\n\nSi un examen es obligatorio, hay que aprobarlo para completar la lección.",
    buttons: [
      { label: "Volver a estudiante", next: "welcome_student" },
    ],
  },

  estudiante_sesiones: {
    text: "Las **sesiones en vivo** son clases por Zoom dentro de tu curso:\n\n1. Abre la lección y pulsa **\"Registrarme a la sesión\"**.\n2. El día de la clase, el botón **\"Unirse a la clase\"** se activa **15 minutos antes** y te lleva directo a Zoom. Tu enlace es personal: entra siempre desde ahí.\n3. Con **\"Agregar a mi calendario\"** te llega un recordatorio.\n4. Tu **asistencia se confirma sola** con el reporte de Zoom (puede tardar unas horas).\n\nLas horas se muestran en **tu zona horaria**; puedes cambiarla en Configuración.",
    buttons: [
      { label: "Calendario, mensajes y archivos", next: "estudiante_herramientas" },
      { label: "Volver a estudiante", next: "welcome_student" },
    ],
  },

  estudiante_herramientas: {
    text: "**Calendario:** en el menú ves tus sesiones en vivo y los webinars, en tu hora.\n\n**Mensajes:** escríbele al equipo de HCE (con archivo si hace falta) y lee lo que te mandan. El número rojo son los que no has leído.\n\n**Biblioteca del curso:** en el aula, el botón **Biblioteca** tiene los archivos del curso, y cada clase muestra abajo sus propios archivos.\n\n**Zona horaria:** en Configuración eliges en qué hora quieres ver todo.",
    buttons: [
      { label: "Volver a estudiante", next: "welcome_student" },
    ],
  },

  estudiante_tareas: {
    text: "Algunas lecciones son **tareas**: lees las instrucciones y entregas tu respuesta escrita, un archivo, o ambos.\n\nAl entregarla, la lección cuenta como completada. Un profesor la revisa:\n\n**Aprobada** — listo.\n**Por corregir** — verás su comentario en la misma lección y podrás volver a entregarla. Mientras tanto, esa lección queda pendiente.",
    buttons: [
      { label: "Volver a estudiante", next: "welcome_student" },
    ],
  },

  estudiante_logros: {
    text: "En tu **Dashboard** ves tus puntos, tu **nivel**, tus **insignias** y la tabla de posiciones.\n\n**Puntos:** lección completada +10, examen de lección aprobado +15, examen final a la primera +20, tarea +10, encuesta +5, sesión en vivo o webinar +15, día de estudio +5, día que entras +2, curso certificado +50.\n\n**Insignias:** 8 categorías con 8 niveles cada una (de Novato a Gran maestro).\n\n**Recompensas:** si el portal las tiene activas, al llegar a cierto nivel obtienes un **descuento que se aplica solo** al pagar un curso.\n\nSi prefieres no aparecer en la tabla, usa **\"Ocultarme de la tabla\"**.",
    buttons: [
      { label: "Volver a estudiante", next: "welcome_student" },
    ],
  },

  estudiante_revision: {
    text: "Si tu curso dice **\"Tu acceso está en revisión\"**, es normal en cuentas nuevas: un administrador revisa tu registro, te asigna tu grupo y abre tus cursos.\n\nMientras tanto puedes explorar el portal e inscribirte o comprar; lo que ya tengas se abrirá solo cuando te den acceso.",
    buttons: [
      { label: "Hablar con un asesor", next: "contacto" },
      { label: "Volver a estudiante", next: "welcome_student" },
    ],
  },

  estudiante_video_problemas: {
    text: "Si un video no carga o se traba:\n\n1. Revisa tu conexión y recarga la página.\n2. Si ves un aviso de error, usa el enlace **\"Abrir directamente en YouTube\"** que aparece en el reproductor.\n3. El reproductor no deja **adelantar** más allá de lo que ya viste: es para que el avance cuente. Puedes regresar y volver a ver lo que quieras.\n\nSi sigue fallando, escríbenos y lo revisamos.",
    buttons: [
      { label: "Hablar con un asesor", next: "contacto" },
      { label: "Volver a estudiante", next: "welcome_student" },
    ],
  },

  estudiante_duracion: {
    text: "La duración depende de cada curso. En el aula, el temario de la derecha muestra cuánto dura cada lección y tu avance total del curso.",
    buttons: [
      { label: "Volver a estudiante", next: "welcome_student" },
    ],
  },

  // ── FLUJOS ADMINISTRADOR ────────────────────────────────────────────────────
  admin_gestion_cursos: {
    text: "En **Gestión de Cursos**:\n\n1. **Datos del curso**, **acceso** (gratis o de pago) y **vigencia** del certificado.\n2. Al guardar el borrador se habilitan las pestañas **Lecciones**, **Reglas**, **Biblioteca** y **Alumnos**; la **Revisión antes de publicar** te dice qué falta para activarlo.\n3. En lecciones agregas videos (YouTube, Vimeo u otra plataforma), PDF, lecturas, páginas web, tareas, exámenes, encuestas y sesiones en vivo; con **Sección** agrupas por módulos. También puedes **copiar una lección de otro curso**.\n4. En la lista de cursos, el botón de **copiar** clona un curso completo (queda inactivo para revisarlo).\n5. Un curso en **Borrador** no lo ve nadie, aunque esté inscrito: actívalo con **Activar curso** en el editor.\n6. En **Información** puedes llenar **Requisitos** y **Dirigido a**; los dos se ven en el catálogo.\n\nArriba de la lista puedes separar **Cursos** y **Webinars**, y con **Ver catálogo como alumno** ves el catálogo tal como lo ve un alumno.",
    buttons: [
      { label: "¿Qué tipo de lección uso?", next: "admin_lecciones" },
      { label: "Exámenes, encuestas y sesiones", next: "admin_evaluaciones" },
      { label: "Volver a admin", next: "welcome_admin" },
    ],
  },

  admin_lecciones: {
    text: "**Video** — pega el enlace de YouTube. Súbelo como \"no listado\": solo lo ven los inscritos. Cuenta como visto al 90%.\n\n**Documento PDF** — sube el archivo (con la X lo quitas y subes otro). Queda privado, con enlaces que caducan en una hora. Puede llevar **preguntas de repaso** y la **fuente** del artículo.\n\n**Lectura** — escribe el texto con la barra de formato: títulos, viñetas, negritas, enlaces y **color de letra**. Al guardar, el editor se queda abierto.\n\nLas lecturas, PDF y páginas se completan solas después de un tiempo de lectura.\n\n**Tarea** — escribe las instrucciones. El alumno entrega texto o archivo y tú la revisas en **Tareas**.\n\nCada lección puede ser **obligatoria** (necesaria para el examen) u opcional.",
    buttons: [
      { label: "Revisar tareas", next: "admin_tareas" },
      { label: "Volver a admin", next: "welcome_admin" },
    ],
  },

  admin_tareas: {
    text: "En la pestaña **Tareas** están las entregas de los alumnos. El número rojo del menú son las pendientes.\n\nAbre una entrega para leerla o ver su archivo, y elige:\n\n**Aprobar** — la lección queda completa.\n**Pedir corrección** — escribe qué tiene que corregir (es obligatorio). El alumno lo ve en su lección y esa lección se reabre hasta que vuelva a entregar.",
    buttons: [
      { label: "Volver a admin", next: "welcome_admin" },
    ],
  },

  admin_grupos: {
    text: "**Grupos** — reúne alumnos (un hospital, una generación) y asígnales cursos: todos quedan inscritos. Puedes pegar una lista de correos de Excel.\n\n**Inscripción masiva** — en el curso, pestaña **Alumnos** → **Inscribir**, pega correos. Hasta 10 reciben el aviso al momento; más, en unos minutos. Los que todavía no tienen cuenta quedan **pre-inscritos**: al registrarse con ese correo entran solos al curso y les llega el aviso.\n\n**Divisiones** — para otras asociaciones: cada división tiene sus alumnos, sus cursos y sus grupos. En Informes y en el directorio de Alumnos puedes filtrar por división.\n\nQuitar un curso de un grupo no le quita el acceso a nadie: las bajas son alumno por alumno.",
    buttons: [
      { label: "Informes y métricas", next: "admin_metricas" },
      { label: "Volver a admin", next: "welcome_admin" },
    ],
  },

  admin_metricas: {
    text: "En **Informes** hay tres pestañas:\n\n**Cursos** — por curso: visitas, tiempo, abandono del video, la **matriz de unidades** (cada alumno contra cada lección, exportable a Excel con colores) y el **análisis de exámenes y encuestas**. Si filtras por un **grupo**, solo salen sus alumnos y los cursos asignados a ese grupo.\n\n**Analíticas** — toda la plataforma: progreso, tasa de finalización, certificados vigentes y por vencer, biblioteca y horas de formación.\n\n**Línea de tiempo** — quién entró, qué aprobó, qué descargó y qué hicieron los administradores.\n\nEn **Alumnos → Reporte completo** está la ficha de cada alumno, con el botón para **reiniciar** un examen.",
    buttons: [
      { label: "Reportes en Excel y PDF", next: "admin_reportes" },
      { label: "Volver a admin", next: "welcome_admin" },
    ],
  },

  admin_cuentas: {
    text: "Quien se registra **ya tiene su cuenta activa**: puede tomar los cursos gratuitos y comprar. Te llega un correo con sus datos y no hace falta activarla. En **Alumnos** ves su **último acceso** y si todavía no confirma su correo (\"Correo sin confirmar\").\n\nSolo algunas cuentas (por ejemplo, de una división con aprobación) aparecen en **Alumnos → Cuentas por activar**. En cada una:\n\n1. Pulsa **Dar acceso**.\n2. Elige su **grupo**: queda inscrito en los cursos del grupo.\n3. Si hace falta, marca **cursos adicionales**.\n4. **Activar cuenta**.\n\nSi la cuenta no procede, **Rechazar** la suspende. Los alumnos que tú das de alta con \"Agregar alumno\" ya nacen con acceso.",
    buttons: [
      { label: "Grupos e inscripción masiva", next: "admin_grupos" },
      { label: "Volver a admin", next: "welcome_admin" },
    ],
  },

  admin_evaluaciones: {
    text: "**Examen o encuesta:** agrega la lección y pasas a escribir las preguntas: opción única, varias correctas, escala 1 a 5 (encuestas) o respuesta abierta. En el examen marcas la correcta y defines el mínimo para aprobar, los intentos y qué ve el alumno al terminar. Las respuestas correctas nunca llegan al navegador del alumno.\n\n**Más opciones:** emparejar columnas, opciones en orden aleatorio, reacomodar opciones arrastrándolas, **explicación** por pregunta, **mensaje** al aprobar y al no aprobar, **fechas de apertura y cierre** (salen en el calendario del alumno), **Importar desde Excel** y **copiar** un examen o encuesta de otro curso. En la encuesta de satisfacción puedes pedir permiso para publicar el comentario del alumno en la **Comunidad**.\n\nSi un alumno necesita otra oportunidad, **restablece su intento** desde su reporte.\n\n**Sesión en vivo:** pon el ID de la reunión de Zoom y pulsa **\"Traer fecha y duración de Zoom\"**. El alumno se registra desde la lección, entra con \"Unirse\" (15 min antes) y la asistencia se confirma sola; con el botón de personas ves los registrados.\n\nEl análisis pregunta por pregunta está en **Informes → Cursos**, al abrir el curso.",
    buttons: [
      { label: "Informes y métricas", next: "admin_metricas" },
      { label: "Volver a admin", next: "welcome_admin" },
    ],
  },

  admin_reglas: {
    text: "En la tarjeta **Reglas del curso** (dentro del curso):\n\n**Disponibilidad:** mostrar u ocultar del catálogo, **cupo** máximo y **solicitud de inscripción** (las solicitudes aparecen en Alumnos).\n\n**Límites:** **días de acceso** después de inscribirse (y si quien terminó conserva el acceso) y **cursos prerrequisito**.\n\n**Avance:** libre o **en orden** (cada lección se abre al terminar la anterior; una sesión en vivo obligatoria detiene el avance hasta registrar la asistencia).\n\n**Finalización:** al completar las lecciones obligatorias o con un porcentaje de lecciones.\n\n**Certificado:** si el curso **entrega certificado** o no, y qué pide: las lecciones que elijas, las **encuestas** que hay que contestar y la **calificación mínima** en los exámenes que elijas (en el promedio o en cada uno). En webinars, el **porcentaje del video** visto. También el **QR de verificación** en el PDF.",
    buttons: [
      { label: "Volver a admin", next: "welcome_admin" },
    ],
  },

  admin_comunicacion: {
    text: "**Notificaciones** — correos automáticos por evento. Encendidos: cuenta activada, inscripción a un curso, inicio del curso por generación, recordatorio 1 hora antes de una sesión en vivo y mensaje nuevo. Los demás están apagados para no saturar al alumno (el aviso le sigue llegando a la campana del portal). Los activas o apagas, editas el texto con variables como {nombre} o {curso} y puedes mandarte una prueba.\n\n**Mensajes** — escribe a una persona, un grupo, los inscritos de un curso o a todos, con archivo adjunto y la barra de formato (negritas, viñetas, colores). Salen como **Academia HCE** y también llegan completos al correo del alumno. Con **Programar envío** eliges fecha y hora (por ejemplo, \"haz tu examen diagnóstico a más tardar mañana\"); los ves o cancelas en **Programados**.\n\n**Comunicados** — avisos arriba del portal del alumno (internos), para todos o para **un grupo**, o en la página de inicio (externos), con fechas.",
    buttons: [
      { label: "Volver a admin", next: "welcome_admin" },
    ],
  },

  admin_webinars: {
    text: 'En la pestaña **Webinars**, con "+ Crear Webinar" o el lápiz para editar.\n\n**Lo de siempre:** título, fecha y horario en texto, imagen (URL o "Subir Archivo", máx. 2 MB) y el enlace de la reunión. Las **fechas de inicio y fin** marcan el webinar como 🔴 EN VIVO solo en ese rango. La casilla **Activo** lo hace visible en la web.\n\n**Si además quieres registro, asistencia y constancia**, palomea **"Registro por el portal"**. Ahí el botón de la landing deja de mandar al enlace externo y lleva al portal.',
    buttons: [
      { label: 'Configurar Zoom',          next: 'admin_webinar_zoom' },
      { label: 'Configurar la constancia', next: 'admin_webinar_constancia' },
      { label: 'Volver a admin',           next: 'welcome_admin' },
    ],
  },

  admin_webinar_zoom: {
    text: '**Antes, en Zoom.** Programa el seminario y deja activado **"Requerir registro"**. Sin eso Zoom rechaza las altas y todos acaban con el enlace genérico, sin asistencia verificable.\n\n**Después, en el panel** (paso 1 del formulario):\n\n1. **Enlace o ID:** pega la URL completa del seminario; el ID se extrae solo.\n2. **Tipo:** "Seminario web" si lo diste como webinar; "Reunión normal" si fue una reunión.\n3. **Minutos mínimos:** cuántos minutos hay que haber estado para acreditar. En 0 basta con aparecer en el reporte.\n\nEl **correo de confirmación** (paso 2) sale solo: la lista de Brevo ya viene puesta y la plantilla inserta el enlace personal de cada quien.',
    buttons: [
      { label: 'Configurar la constancia', next: 'admin_webinar_constancia' },
      { label: 'Ver asistencia',           next: 'admin_webinar_asistencia' },
      { label: 'Volver a admin',           next: 'welcome_admin' },
    ],
  },

  admin_webinar_constancia: {
    text: 'En el paso 3 del formulario decides **quién puede descargarla**:\n\n**Nadie todavía** — el alumno la ve bloqueada. Déjalo así hasta que termine la sesión.\n**Solo quien asistió** — Zoom confirma solo; a quien no aparezca se le pide el código. Es el que usarás al cerrar la clase.\n**Todo el que se registró** — abierta para todos, útil al liberar la grabación.\n\nEl **código** es el que dice el ponente al despedirse, y solo entra en juego cuando Zoom no reconoce a la persona.\n\nLa **plantilla** puedes pegarla como URL o subirla (máx. 5 MB). Debajo aparece la imagen real: haz clic encima para colocar el nombre y ajusta el tamaño con el deslizador.',
    buttons: [
      { label: 'Ver asistencia',           next: 'admin_webinar_asistencia' },
      { label: 'Volver a Webinars',        next: 'admin_webinars' },
      { label: 'Volver a admin',           next: 'welcome_admin' },
    ],
  },

  admin_webinar_asistencia: {
    text: 'En la fila del webinar, el icono de **personas** abre el listado: quién se registró, quién asistió, cuántos minutos estuvo, cómo se verificó y quién ya descargó su constancia.\n\nAhí mismo tienes dos botones:\n\n**Sincronizar con Zoom** — vuelve a pedir el reporte de asistencia. Ojo: Zoom tarda unos minutos en generarlo después de que cierras la sesión, así que si lo pides de inmediato te dirá que aún no hay datos. Espera y vuelve a darle.\n\n**Exportar** — baja el listado en CSV para abrirlo en Excel.\n\nAunque no toques nada, la asistencia también se consulta sola cuando un alumno intenta desbloquear su constancia.',
    buttons: [
      { label: 'Volver a Webinars',        next: 'admin_webinars' },
      { label: 'Volver a admin',           next: 'welcome_admin' },
    ],
  },

  admin_matricula: {
    text: "Para dar acceso a un alumno a mano (becas, casos especiales):\n\n1. Ve a **Alumnos** y abre su expediente.\n2. En **Cursos inscritos** ves sus cursos y de dónde viene su acceso (pagó, gratis, grupo, beca).\n3. Elige un curso y pulsa **Inscribir alumno**. Funciona aunque el curso sea de pago.\n4. Con el botón de la papelera le quitas el acceso.\n\nPara inscribir a muchos de golpe usa **Grupos**.",
    buttons: [
      { label: "Grupos e inscripción masiva", next: "admin_grupos" },
      { label: "Bloquear alumnos", next: "admin_bloquear" },
      { label: "Volver a admin", next: "welcome_admin" },
    ],
  },

  admin_bloquear: {
    text: "En **Alumnos**, el candado de la columna de acciones **bloquea** la cuenta: el alumno no puede entrar al portal ni a sus cursos. Con el mismo botón la reactivas.\n\nLas cuentas nuevas no se bloquean: nacen activas.",
    buttons: [
      { label: "Cuentas por activar", next: "admin_cuentas" },
      { label: "Volver a admin", next: "welcome_admin" },
    ],
  },

  admin_reportes: {
    text: 'En la sección **Reportes** puedes obtener las métricas y exportaciones:\n\n1. **EXCEL:** Descarga una base de datos en formato CSV con el listado de alumnos, su profesión, hospital, cursos inscritos y fecha de registro.\n2. **PDF:** Genera y abre un reporte ejecutivo imprimible con los KPIs de finalización, retención de cursos y certificados emitidos.\n\nLos registrados de cada webinar se exportan aparte, desde la propia pestaña de Webinars.',
    buttons: [
      { label: 'Ver asistencia',           next: 'admin_webinar_asistencia' },
      { label: 'Volver a admin',           next: 'welcome_admin' },
    ],
  },

  admin_seguridad: {
    text: 'En la sección de **Administradores** puedes crear cuentas para otros colaboradores del portal.\n\nRecuerda asignar contraseñas seguras. Solo los administradores tienen permiso para editar la base de datos de Supabase y dar de alta cursos o preguntas.',
    buttons: [
      { label: 'Volver a admin',           next: 'welcome_admin' },
    ],
  },

  // ── Experiencias abiertas ────────────────────────────────────────────────────
  disponibles: {
    text: 'Esto es lo que está abierto ahora mismo:\n\n**ECMO Nursing Care Course** — 3.ª edición, inscripciones abiertas. La fase virtual inicia el **22 de febrero de 2027**.\n\n**ECMO Sim** — simulador virtual, disponible todo el año.\n\n**Webinars gratuitos** — sesiones en vivo con expertos.\n\nEl **Paris International Diploma in ECMO** ya cerró la generación 2026; la próxima es del **8 al 11 de noviembre de 2027** y las inscripciones se abren próximamente.',
    buttons: [
      { label: 'ECMO Nursing Care',      next: 'nursing' },
      { label: 'Diploma de París 2027',  next: 'paris' },
      { label: 'Webinars gratuitos',     next: 'webinars' },
      { label: 'Hablar con un asesor',   next: 'contacto' },
      { label: 'Inicio',                 next: 'home_portal' },
    ],
  },

  // ── Qué es HCE ──────────────────────────────────────────────────────────────
  que_es_hce: {
    text: 'HCE (Healthcare Training Experience) es una institución educativa especializada en el entrenamiento de alta complejidad para el manejo del paciente crítico cardiovascular.\n\nNo somos una universidad convencional. Fusionamos simulación clínica, tecnología y experiencia internacional para preparar a los mejores profesionales de Latinoamérica.\n\nMás de **2,000 alumnos** formados en más de **15 países**.',
    buttons: [
      { label: '¿Quién la fundó?',   next: 'fundadora' },
      { label: 'Ver programas',      next: 'programas' },
      { label: 'Inicio',             next: 'home_portal' },
    ],
  },

  // ── Fundadora ────────────────────────────────────────────────────────────────
  fundadora: {
    text: 'HCE fue fundada en 2024 por la **Dra. Jenifer Trejo Guerra**, Médico con entrenamiento especializado en ECMO y tecnologías avanzadas de soporte circulatorio.\n\nCuenta con más de 5 años de experiencia como especialista clínico y formadora en Latinoamérica, con certificaciones internacionales por ELSO y formación en el Hôpital Pitié-Salpêtrière de París.',
    buttons: [
      { label: 'Ver programas',   next: 'programas' },
      { label: 'Inicio',          next: 'home_portal' },
    ],
  },

  // ── Programas ────────────────────────────────────────────────────────────────
  programas: {
    text: 'HCE ofrece estas experiencias de formación:\n\n**Diploma Paris ECMO** — Certificación internacional presencial. Próxima generación: 8 al 11 de noviembre de 2027; inscripciones próximamente.\n\n**ECMO Sim** — Simulador clínico 100% virtual, disponible todo el año.\n\n**ECMO Nursing Care** — Formación para enfermería en UCI. 3.ª edición con inscripciones abiertas: inicia el 22 de febrero de 2027.\n\n**Webinars gratuitos** — Sesiones en vivo con expertos, con constancia de asistencia.\n\n¿Sobre cuál te gustaría saber más?',
    buttons: [
      { label: 'Diploma Paris ECMO',   next: 'paris' },
      { label: 'ECMO Sim',             next: 'ecmo_sim' },
      { label: 'ECMO Nursing Care',    next: 'nursing' },
      { label: 'Webinars gratuitos',   next: 'webinars' },
      { label: 'Inicio',               next: 'home_portal' },
    ],
  },

  // ── Paris ────────────────────────────────────────────────────────────────────
  paris: {
    text: '**Paris International Diploma in ECMO**\n\nEl programa de formación en ECMO más completo de Latinoamérica, desarrollado en colaboración con el Hospital Pitié-Salpêtrière de París — centro de referencia mundial.\n\nAbarca desde los fundamentos del circuito hasta el manejo clínico avanzado: destete, anticoagulación, ventilación en paciente crítico, manejo de complicaciones y casos clínicos reales.\n\nIncluye el **Step 1 y el Step 2**.\n\nPróxima generación: **8 al 11 de noviembre de 2027**. Las inscripciones se abren próximamente.',
    buttons: [
      { label: 'Ver temario completo',  next: 'temario' },
      { label: 'Quiénes lo imparten',   next: 'instructores' },
      { label: 'Avísenme al abrir',     next: 'contacto' },
      { label: 'Inicio',                next: 'home_portal' },
    ],
  },

  // ── Step 1 ───────────────────────────────────────────────────────────────────
  step1: {
    text: '**Step 1 Teórico**\n\nEs la fase teórica del Paris International Diploma in ECMO. Las inscripciones de la generación 2026 ya cerraron; la próxima generación es del **8 al 11 de noviembre de 2027**.',
    buttons: [
      { label: 'Ver el diploma completo', next: 'paris' },
      { label: 'Hablar con un asesor',   next: 'contacto' },
      { label: 'Inicio',                 next: 'home_portal' },
    ],
  },

  // ── Temario ──────────────────────────────────────────────────────────────────
  temario: {
    text: 'El programa cubre **23 temas** en **5 módulos**:\n\n**Fundamentos** — Circuito ECMO, canulación V-V, transferencia de gases, anticoagulación\n\n**Indicaciones** — Shock cardiogénico, SDRA, embolia pulmonar, E-RCP, shock séptico, vía aérea crítica\n\n**Manejo Clínico Avanzado** — Ventilación mecánica en ECMO, manejo de hipoxemia, decúbito prono, destete V-A y V-V, farmacocinética\n\n**Complicaciones** — Neurológicas, edema pulmonar V-A, infecciones\n\n**Práctica Clínica** — Implementación de programa ECMO, cuidados de enfermería, casos clínicos',
    buttons: [
      { label: 'Quiénes lo imparten',  next: 'instructores' },
      { label: 'Volver',               next: 'paris' },
    ],
  },

  // ── Instructores ─────────────────────────────────────────────────────────────
  instructores: {
    text: 'El programa es impartido por referentes mundiales en ECMO:\n\n**Prof. Alain Combes** — Director del Programa. Hosp. Pitié-Salpêtrière, Francia\n\n**Prof. Matthieu Schmidt** — Presidente Científico. Hosp. Pitié-Salpêtrière, Francia\n\n**Enf. Hugo Guillou** — CEO Pratico Santé, Francia\n\n**Enf. Emric Besnard** — Presidente Pratico Santé, Francia\n\nHCE también cuenta con docentes nacionales e internacionales especializados.',
    buttons: [
      { label: 'Volver a Paris',      next: 'paris' },
      { label: 'Inicio',              next: 'home_portal' },
    ],
  },

  // ── Inscripción Paris ────────────────────────────────────────────────────────
  inscripcion_paris: {
    text: 'Las inscripciones de la generación 2026 ya cerraron. La próxima generación es del **8 al 11 de noviembre de 2027** y las inscripciones se abren próximamente.\n\nSi quieres que te avisemos, escríbenos y un asesor te avisa en cuanto abran.',
    buttons: [
      { label: 'Hablar con un asesor',   next: 'contacto' },
      { label: 'Inicio',                 next: 'home_portal' },
    ],
  },

  // ── ECMO Sim ─────────────────────────────────────────────────────────────────
  ecmo_sim: {
    text: '**ECMO Sim** — Simulador clínico virtual para profesionales de la salud.\n\nRecrea una terapia intensiva en 3D con un paciente en ECMO cuyas constantes reaccionan en tiempo real a cada decisión. Aprende a manejar escenarios críticos sin riesgo para el paciente.\n\n100% virtual: accede desde tu computadora.\n\n**4 meses — $250 USD**\n**12 meses — $700 USD**\n\nAcceso ilimitado a todos los escenarios durante tu suscripción.',
    buttons: [
      { label: 'Acceder al simulador',   action: 'ecmo_sim_buy' },
      { label: 'Ver otros programas',    next: 'programas' },
      { label: 'Inicio',                 next: 'home_portal' },
    ],
  },

  // ── Nursing Care ─────────────────────────────────────────────────────────────
  nursing: {
    text: '**ECMO Nursing Care Course**\n\nFormación especializada para enfermeros/as y profesionales de cuidados intensivos. Cubre los protocolos, monitoreo y cuidados específicos del paciente bajo soporte ECMO desde la perspectiva de enfermería en UCI.\n\n**Inscripciones abiertas** para la **3.ª edición**: la fase virtual inicia el **22 de febrero de 2027**.',
    buttons: [
      { label: 'Inscribirme',            action: 'nursing_buy' },
      { label: 'Ver el curso',           action: 'nursing_page' },
      { label: 'Ver otros programas',    next: 'programas' },
      { label: 'Inicio',                 next: 'home_portal' },
    ],
  },

  // ── Webinars (público) ───────────────────────────────────────────────────────
  webinars: {
    text: 'Los **webinars de HCE son gratuitos**: sesiones en vivo por Zoom con especialistas nacionales e internacionales en cuidados críticos y ECMO.\n\nAl terminar cada sesión recibes una **constancia de asistencia** con tu nombre y folio, que descargas tú mismo desde el portal.\n\n**Cómo funciona:**\n1. Te registras en el Portal HCE (crear cuenta es gratis).\n2. Zoom te manda tu enlace personal por correo.\n3. Te conectas el día de la sesión.\n4. Al cerrar, se desbloquea tu constancia.\n\nSi no alcanzas a conectarte, liberamos la grabación más adelante.',
    buttons: [
      { label: 'Ver webinars abiertos',  action: 'webinars_landing' },
      { label: 'Ingresar al Portal',     action: 'login' },
      { label: 'Ver programas',          next: 'programas' },
      { label: 'Inicio',                 next: 'home_portal' },
    ],
  },

  // ── Contacto ─────────────────────────────────────────────────────────────────
  contacto: {
    text: 'Un asesor de HCE puede orientarte sobre programas, fechas, proceso de inscripción o cualquier duda.\n\n¿Cómo prefieres que te contactemos?',
    buttons: [
      { label: 'WhatsApp',            action: 'whatsapp' },
      { label: 'Correo electrónico',  action: 'email' },
      { label: 'Inicio',              next: 'home_portal' },
    ],
  },

};

// Acciones que entiende el chat (ver ChatBot.jsx → ejecutarAccion).
export const ACCIONES_FLUJO = [
  'inscribirse', 'login', 'ecmo_sim_buy', 'step1_buy', 'nursing_buy', 'nursing_page',
  'portal_webinars', 'webinars_landing', 'whatsapp', 'email',
];

// Inicios de cada portal: desde aquí se llega a todos los demás flujos.
export const FLUJOS_RAIZ = ['welcome', 'welcome_student', 'welcome_admin'];
