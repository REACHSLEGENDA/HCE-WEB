# Instrucciones para el segundo Claude (trabajo en paralelo) — 29 nov 2026

Trabajas en el portal HCE, en el repo `C:\Users\Christian Gonzalez\Desktop\hce express` (React 19 + Vite + Supabase +
Netlify Functions, sitio https://healthcareexp.com). Es un reemplazo de TalentLMS. Christian es el desarrollador y la
Dra. Jenifer Trejo ("Jen") es la directora, la que pide los cambios. **Otro Claude trabaja al mismo tiempo en el mismo
repo** (aula, exámenes, certificados y editor de lecciones), así que respeta la lista de archivos de abajo.

Contexto obligatorio antes de empezar: `CONTINUACION-CODEX.md` (secciones 20 a 24), `PENDIENTES-JEN-29NOV.md` (todos
los pedidos, numerados) y `PENDIENTES-PARA-CLAUDE.md`.

## Reglas
- Español de México en todo el texto del sitio. Sin emojis.
- Todo debe verse bien en celular (375 px): es una PWA. Revisa a 375 px.
- No cambies lo que ya funciona. Cambios quirúrgicos; no reformatees archivos grandes.
- **No hagas commit ni push hasta que Christian te diga "sube".** Cuando te lo diga, haz `git add` SOLO de tus archivos
  (nunca `git add -A`) y antes corre `npm run verificar`. Si ves cambios ajenos sin subir, no los incluyas.
- Llaves solo en variables de entorno de Netlify. Stripe está en modo real: nada de compras de prueba.
- No inicies sesión en producción ni crees cuentas.
- Migraciones SQL: archivos nuevos en `supabase/`, idempotentes, con encabezado "Supabase -> SQL Editor (proyecto
  mxpxvtklkyvonbhqjdmq) -> pegar todo -> Run". El sitio debe seguir funcionando mientras no se corran
  (detecta 42703/PGRST204 y usa el comportamiento anterior).
- El heredoc de Bash se come las diagonales invertidas: para regex usa Edit o scripts escritos con Write.
- Al terminar cada bloque, agrega una sección "25. (otro Claude) …" en `CONTINUACION-CODEX.md`.

## TUS pedidos (números de PENDIENTES-JEN-29NOV.md)
**Sitio público**
- **1.** "Campus Virtual" pasa a "Portal HCE" en TODO el sitio.
  - Quita el botón o enlace al campus viejo (TalentLMS) y toda mención a TalentLMS en páginas, asistente, FAQ y llms.txt.
  - En el Home, la sección del Campus NO se elimina: reescríbela como "Portal HCE" y agrega capturas del portal. Puedes
    tomar capturas reales de las pantallas públicas (`/login`) con el servidor local (preview `hce-dev`); para las que
    requieren sesión, usa las maquetas que ya existen en `entregables/bolivia/videos/fuente` o haz otras parecidas.
- **34.** Home, sección "Programas de alta especialidad":
  - Las imágenes de Nursing y París salen rotas.
  - La fecha de París está vieja: debe decir "Inicio: 8 de noviembre de 2027".
  - Cambia el título a "Programas especializados".
- **35.** Tipo de cambio del dólar de **17.5 a 18** en todo el sitio. Busca `USD_RATE` y `17.5` en checkouts,
  `_inscripciones.js`, páginas de inscripción, catálogo y textos. Que los precios de la página y los del cobro coincidan.
- **36.** Catálogo del portal:
  - "Cursos en línea" pasa a "Cursos Virtuales".
  - Un curso de pago del portal que corresponde a un programa con página propia (ECMO Nursing Care) debe mandar a su
    página de inscripción (`/inscripciones-ecmo-nursing`) en lugar del cobro genérico, para que se inscriban igual
    que todos. Propón la integración y pregúntale a Christian antes de tocar cobros.
- **41.** Correo de carrito abandonado (`netlify/functions/cobros-seguimiento.js`): enlace directo de WhatsApp
  (`https://wa.me/525659271906`) en el texto y como botón, no solo el número.

**Comunicación y notificaciones**
- **8.** Al registrarse un alumno, al admin le llegan dos correos: uno viejo que dice "sus cursos quedan cerrados hasta
  que des acceso" (ya no es cierto) y uno nuevo. Deja solo el nuevo. Busca en `portal-register.js` y
  `notificaciones` / `registro_nuevo`; puede ser una notificación guardada en la base. Si es así, da el SQL para desactivarla.
- **16.** Notificaciones automáticas (Admin → Notificaciones):
  - Explícale a Christian cuáles se mandan solas y cuándo.
  - Propón dejar activas solo las importantes: cuenta activada, curso asignado y un recordatorio de avance por curso.
  - Las demás se apagan con un SQL que tú preparas, sin borrarlas.
- **11.** Recordatorios programables: el admin elige curso o grupo, el mensaje y la fecha y hora (por ejemplo "haz tu
  examen diagnóstico a más tardar mañana"), y se mandan solos por correo y al portal.
- **12.** Los mensajes del portal (Mensajes → Nuevo mensaje) usan el editor con formato que ya existe:
  `src/components/admin/EditorTextoFormato.jsx` (negritas, viñetas, colores, enlaces). Úsalo, no lo modifiques. Que el
  alumno lo vea con `TextoLeccion`.
- **13.** Que cada mensaje del portal también llegue al correo del alumno, enviado por Brevo con el remitente de
  academia@healthcareexp.com.
- **14.** Comunicados dirigidos a un grupo específico, además de los generales.
- **30.** Los mensajes enviados desde el panel salen hoy como "Jenifer Trejo Guerra (HCE)". Deben salir como
  "Academia HCE" o "Equipo HCE", tanto en el portal como en el correo.

**Panel de administración**
- **9.** Métricas tipo informes de TalentLMS:
  - Vistas por curso, por grupo y por alumno: si ya empezó, % de avance, horas dedicadas, estado (completado, en
    curso, sin empezar, no aprobado) y fecha de finalización.
  - Que el grupo de Bolivia muestre solo los cursos de ese grupo; hoy le aparece también VV Summit.
- **10.** En Métricas salen filas "Alumno sin perfil". Investiga y corrige: perfiles sin `nombre_completo` o
  inscripciones de usuarios sin perfil. Muestra el correo como respaldo.
- **22.** En Alumnos, mostrar la fecha de la última vez que cada alumno inició sesión. En el registro (`Login.jsx`,
  pestaña Crear cuenta), Especialidad solo acepta letras, espacios y acentos: nada de correos ni símbolos. Respeta la
  lógica del registro.
- **27.** En Admin → Cursos, separar **Cursos** y **Webinars** (filtro o pestañas, por tipo o categoría).
- **31.** Botón en Admin → Cursos para ver el catálogo como lo ve el alumno.
- **32.** Campo "Dirigido a" en la información del curso, además de "Requisitos". Se muestra en el catálogo.
- **7.** Pre-inscripción por correo: si Jen pega una lista de correos en un curso y alguno todavía no tiene cuenta,
  guarda esa invitación. Cuando esa persona se registre con ese correo, queda inscrita sola en el curso y le llega el
  aviso de curso asignado. Hoy esos correos se reportan como "sin cuenta" y se pierden. Archivos:
  `netlify/functions/curso-inscripcion.js` (acción `admin-inscribir-correos`) y el registro (`portal-register.js` o un
  trigger en SQL).
- **4 (admin).** En celular, el editor de cursos del panel (encabezado, pestañas y tarjetas) se ve con tamaños
  desproporcionados. Ajusta solo el CSS del panel.

## Archivos que SÍ puedes tocar
`src/pages/Home.jsx` y los componentes del Home (`Campus*`, `Hero`, `Experiences`, `Webinars`, etc.),
`src/components/FAQSection.jsx`, `src/data/*` (excepto `src/data/nursing.js`: solo su texto, no los precios),
`public/llms.txt`, `src/data/seo.js`, `src/pages/Inscripciones*.jsx` (solo USD_RATE y textos),
`netlify/functions/create-*-checkout.js` y `_inscripciones.js` (solo USD_RATE), `netlify/functions/cobros-seguimiento.js`,
`portal-register.js`, `register.js`, `_notificaciones.js`, `notificaciones-programadas.js`, `avisos-alumnos.js`,
`recordatorios-diarios.js`, `mensajes-enviar.js`, `curso-inscripcion.js`, los componentes de Mensajes, Comunicados y
Notificaciones (`src/components/Mensajes*`, `Comunicados*`, `src/components/admin/NotificacionesAdmin.jsx`,
`GruposAdmin.jsx`), `src/components/admin/MetricasCursos.jsx` y `.css`, `src/lib/metricas.js`,
`src/pages/AdminDashboard.jsx` (solo las secciones Alumnos, Cursos (lista e información), Mensajes y Métricas),
`src/pages/AdminDashboard.css`, `src/pages/admin/VistaCursos.jsx` (lista de cursos y pestaña Información),
`src/pages/Login.jsx` (solo la validación de Especialidad), `src/pages/Dashboard.jsx` (solo catálogo y textos), y
migraciones nuevas en `supabase/` con prefijo `admin-` o `comunicacion-`.

## Archivos que NO debes tocar (son del otro Claude)
`src/pages/Classroom.jsx` y `.css`, `src/components/EvaluacionLeccion*`, `src/components/admin/EditorEvaluacion*`,
`EditorLecciones*`, `EditorTextoFormato*` (solo usarlo), `src/components/TextoLeccion*`, `RepasoLeccion*`,
`src/lib/lecciones.js`, `src/lib/reglas.js`, `src/lib/evaluaciones*.js`, `src/lib/borradorEvaluacion.js`,
`src/components/admin/ReglasCurso.jsx`, `ChecklistPublicar.jsx`, `EditorCursoPestanas.jsx`, `editorCurso.js`,
`InscritosCurso.jsx`, `BibliotecaCurso.jsx`, `AnalisisEvaluaciones.jsx`, `IntentosAlumno.jsx`,
`netlify/functions/evaluacion-*.js`, `examen-calificar.js`, `certificado-*.js`, `src/lib/certificados*`,
`src/pages/VerificarCertificado.jsx`, `src/components/CalendarioAlumno.jsx`, `BotonSinConexion*`, `SinConexion*`.
Si necesitas algo de ahí, anótalo en `CONTINUACION-CODEX.md` y avísale a Christian.

## Cómo verificar
- Pruebas: `npx vitest run tests/<tuyas>` y `npx eslint <tus archivos>` mientras trabajas.
- Al terminar: `npm run verificar`, que debe pasar. Si falla por archivos del otro Claude, avísale a Christian.
- Para ver la página: preview `hce-dev` (`.claude/launch.json`), a 1280 y a 375 px.

## Al terminar
Dale a Christian:
- Una lista de lo hecho.
- Los archivos que tocaste.
- El SQL que hay que correr.
- Un mensaje sin emojis para Jen.
