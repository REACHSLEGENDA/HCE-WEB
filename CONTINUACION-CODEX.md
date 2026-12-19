# Instrucciones para continuar (Codex u otro asistente)

Fecha: 13 de octubre de 2026. Proyecto: portal HCE (React 19 + Vite, Supabase, Netlify).
Este documento deja todo para terminar la **mejora de interfaz de la escuela** que
estaba en curso. Léelo completo antes de tocar código.

## 1. Qué pidió el dueño

> "Que la interfaz de la escuela sea mejor, no todo en una sola pantalla, súper
> interactiva y fácil de usar para administradores y alumnos."

## 0. EN CURSO (15 oct) — Claude con 5 agentes. Codex: NO editar estos archivos

Pedido de Christian: certificado PDF con QR + verificación pública; campanita de
avisos en el portal; perfil completo (foto, cédula, datos fiscales); aviso automático
de errores; pruebas automáticas antes de publicar; dividir AdminDashboard.jsx; pulir
la interfaz de alumno y admin; asistente (bot) que ayude en cada pantalla.
Ya se instalaron jspdf, qrcode, vitest, jsdom, @testing-library/react.

- Certificados: src/lib/certificados.js, src/pages/VerificarCertificado.*, App.jsx
  (solo la ruta), netlify/functions/certificado-verificar.js, certificado-emitir.js.
- Alumno: Dashboard.*, Classroom.*, InicioAlumno.*, NavegacionMovil.*, AuthContext,
  componentes nuevos del alumno, netlify/functions/_notificaciones.js,
  supabase/portal-alumno.sql.
- Monitoreo y pruebas: ErrorBoundary.jsx, main.jsx, src/lib/reporteErrores.js,
  netlify/functions/reportar-error.js, supabase/errores.sql, tests/, configuración
  de vitest, scripts de package.json, src/components/admin/ErroresAdmin.jsx.
- Admin: AdminDashboard.jsx/.css y src/pages/admin/* (división en módulos + pulido).
- Asistente: ChatBot.jsx/.css, src/data/guiaUso.js, src/data/asistente*.js.
- Además, en este momento: Comunicados, Mensajes, CalendarioAlumno, EvaluacionLeccion,
  SesionEnVivo, LogrosAlumno, src/components/admin/*, src/lib/avisosPortal.js,
  CampanitaAvisos.jsx y cualquier archivo nuevo que aparezca sin commit.

### TAREA PARA CODEX (15 oct) — no choca con los agentes

**Dirección visual nueva (pedida por el cliente):** la escuela debe verse limpia y
pulida como https://zutech.mx/workshop-artrodesis-ensenada/ — ábrela y estúdiala. Se
toma el estilo, NO sus colores (se usan los de HCE):
fondo gris muy claro y cálido (#ECEEED aprox.), texto casi negro, mucho aire;
secciones separadas por líneas finas; títulos grandes peso 800 con interletrado
negativo; etiqueta pequeña en MAYÚSCULAS espaciadas con una rayita antes del título;
Plus Jakarta Sans (títulos) + Inter/DM Sans (texto); botones píldora (uno oscuro
sólido, los demás con contorno); tarjetas con esquinas grandes y casi sin sombra; un
solo detalle de color vivo (degradado suave en el encabezado). El agente "Alumno" de
Claude ya lo está aplicando al portal; tú haz la entrada a la escuela:

1. **Login y recuperación de contraseña** con ese estilo: `src/pages/Login.jsx/.css`
   y `src/pages/RestablecerPassword.jsx`. Sin cambiar la lógica de sesión (NO tocar
   AuthContext). Errores claros en español ("Correo o contraseña incorrectos",
   "Revisa tu correo"), mostrar/ocultar contraseña, estados de carga, 375px y
   modo oscuro. Si cambias la fuente global, hazlo solo cargándola en `index.html`
   (no toques los CSS de otros) y avísalo aquí.
2. **Página 404** (`src/pages/NotFound.*`) con el mismo estilo y botones a Inicio y
   a Mi portal.
3. **Revisión de apen web** (`C:\Users\Christian Gonzalez\Desktop\apen web`, repo
   aparte): que compile (`npm run build` y `npm run verify:static`), que todas las
   páginas abran, que se vea bien en celular (375px) y SEO básico (títulos,
   descripciones, OG, sitemap, robots). Corrige lo que encuentres y deja un
   resumen corto al final de este documento.

Reglas: no commit/push sin que Christian lo pida; `npm run lint` y `npm run build`
deben pasar; no edites ningún archivo de la lista de arriba. Al terminar escribe
aquí qué hiciste (archivos + qué ve el usuario).

### SI CLAUDE SE QUEDA SIN CRÉDITOS — Codex termina la ronda

Señal: Christian te dice "Claude se quedó sin créditos" o aquí abajo no aparece
"RONDA 15 OCT CERRADA POR CLAUDE". En ese caso la lista "EN CURSO" queda liberada y
tú cierras el trabajo así:

1. **Inventario:** `git status` y `git diff --stat`. Los cambios sin commit son de los
   5 agentes. Borra los arneses temporales (`arnes-*.html`, `src/arnes-*.jsx` y
   cualquier archivo con "ARNÉS TEMPORAL").
2. **Que compile y no truene:** `npm run lint`, `npm run build`, `npm run check:lms`,
   `npm run check:alumni`, `node scripts/verificar-borradores.mjs` y, si existe,
   `npm run test`. Arregla lo que falle con el cambio mínimo.
3. **Revisar cada frente contra el pedido** (lo que falte, complétalo):
   - Certificados: botón "Descargar PDF" con QR en Dashboard (pestaña Certificados) y
     en el aula; `/verificar/:folio` abre sin sesión y muestra solo titular, curso,
     fecha, vigencia y folio.
   - Alumno: campanita con contador y "Marcar todo como leído"; perfil con foto,
     cédula y datos fiscales (RFC, razón social, régimen, CP, uso de CFDI); estilo
     limpio tipo Zutech en todas las pantallas; Dashboard escucha el evento `hce:ir`.
   - Errores: `reportar-error.js` guarda y manda correo a admins; Admin → Sistema →
     "Errores" lista los errores.
   - Admin: AdminDashboard.jsx dividido en `src/pages/admin/*` sin cambiar el
     comportamiento; todas las pestañas abren; escucha `hce:ir`.
   - Asistente: el chat sabe en qué pantalla está, busca dudas y tiene "Llévame ahí".
4. **Prueba visual** a 375px y escritorio, claro y oscuro, del portal del alumno,
   el aula, el admin (todas las pestañas) y `/verificar/FOL-000000` (debe decir "no
   encontrado" sin tronar). Revisa que la consola no tenga errores.
5. **SQL para Christian** (sin correrlo tú): `supabase/portal-alumno.sql` y
   `supabase/errores.sql`. Pásaselo con el paso "Supabase → SQL Editor → pegar todo
   → Run". El código debe funcionar aunque aún no se corran.
6. **Reporte corto a Christian** (sin muros de texto): qué quedó, qué SQL correr y qué
   probar. Publica (commit + push) **solo cuando él diga "súbelo"**.
7. Escribe aquí "RONDA 15 OCT CERRADA POR CODEX" y lo que hiciste.

## 2. ACTUALIZACIÓN 14 de octubre

### 14 oct, continuación de Codex tras el límite de Claude: Alumni Pass

Actualización durante las pruebas por enlace: nombre(s), apellido paterno y
materno separados (materno opcional), 28 países y opción Otro país, y edición
del diploma antes de subir el archivo: Septiembre 2024 INC, Marzo 2025 INER,
Chile 2025 INT. Se quitó el contador público de lugares y la frase de firmas.
Se preservan nombre completo para correos/pase y compatibilidad con formularios
anteriores. Brevo recibe nombres compuestos en FIRSTNAME y apellidos en LASTNAME;
el panel, CSV, aviso al equipo y Formspree incluyen la edición.
La migración `supabase/alumni-pass-datos-diploma.sql` ya se aplicó y verificó
en producción (cuatro columnas text nuevas; total 45). Consulta:
https://supabase.com/dashboard/project/mxpxvtklkyvonbhqjdmq/sql/0159f46a-1d28-4965-b507-9b0e45a56fd0
Pruebas actuales: 18 regresiones servidor, migraciones idempotentes y 11 grupos
UI a 375/1280 px; sin envíos externos ni cobros durante QA.

**Publicación autorizada por Christian:** publicar todos los cambios y ocultar
temporalmente el botón Alumni Pass de París para probar por enlace directo.
El enlace `/alumni-pass-step1` se conserva y la página sigue marcada noindex.
El botón se retiró del JSX público; sus estilos se conservan para restaurarlo.
Previo a subir: lint/build correctos, 16 regresiones Alumni, 12 de servidor y
9 de borradores aprobadas. No se hicieron compras ni solicitudes reales de prueba.

**Supabase aplicado y verificado el 14 de octubre de 2026:** por autorización
directa de Christian se ejecutó todo `supabase/alumni-pass.sql` en el proyecto
`webinars` de `hce` (`mxpxvtklkyvonbhqjdmq`, main/PRODUCTION). El editor confirmó
`Success. No rows returned`. Verificación posterior de solo lectura: 41 columnas,
RLS activo, dos políticas de revisión, bucket `alumni-diplomas` privado, cuatro
índices y ambas funciones de reserva/liberación existentes y ejecutables solo
por `service_role` (sin EXECUTE para anon/authenticated). El servidor tiene
SELECT/INSERT/UPDATE en `form_submissions`. Se conservaron los 63 formularios;
Alumni sigue con cero solicitudes, pagos y archivos. No se enviaron solicitudes,
correos ni cobros de prueba. La web y las funciones Netlify siguen sin publicar.
Consulta de migración: https://supabase.com/dashboard/project/mxpxvtklkyvonbhqjdmq/sql/82f88900-a2b7-4b82-901c-4cb82e86e52c
Consulta de verificación: https://supabase.com/dashboard/project/mxpxvtklkyvonbhqjdmq/sql/1dfcd417-668a-4fed-9a2f-254ae03828df

Ampliación posterior solicitada por Christian: solicitudes también en **Ventas →
Formularios** (`form_submissions`, filtro `xdeapenv`), Formspree
`https://formspree.io/f/xdeapenv` y contacto de Brevo desde la solicitud. El diploma
permanece privado y no se envían enlaces personales de pago al registro externo.
Los dos paneles muestran estados y reintentan solo lo pendiente. Un envío de
Formspree con recepción incierta exige revisar su buzón antes del reintento manual;
no se repite automáticamente. El alta en la lista que envía el pase sigue ocurriendo
solo después del pago. Requiere nuevamente el SQL actualizado para las columnas de
seguimiento y la referencia de formulario generada por el servidor. Pruebas de
servidor ahora 16 casos; UI 11 casos, incluido el panel general de Formularios.
No se han enviado datos reales al endpoint.

Estado más reciente: **solicitud → revisión → enlace personal → pago → pase**.
Claude alcanzó a guardar formulario, servidor, panel, SQL e invitación antes de
agotar el límite. Codex terminó y pulió los pendientes, sin commit/push:

- Confirmación compartida `_alumni-pass.js` desde regreso de Checkout y webhook
  firmado. Verifica sesión asociada, importe y moneda; conserva folio y reintenta
  Brevo si hubo un fallo después de registrar el pago.
- Reserva de cupos mediante funciones SQL exclusivas del servidor; Checkout con
  clave de idempotencia, reutilización del cobro abierto y cierre del anterior
  al cambiar opciones o rechazar. Total USD coincide con las líneas de Stripe.
- El panel distingue aprobación y envío real del enlace. Muestra envío pendiente,
  permite copiar/reintentar y usa un formulario de rechazo con motivo y Cancelar.
- Solicitud con clave para reintentos sin duplicados; controles bloqueados al
  enviar, errores accesibles y estados visibles de correo pendiente.
- Correo de confirmación corregido en fuente y HTML exportado de `cnadot-email`:
  el diploma ya fue validado antes del pago. El ajuste previo de los tres botones
  de París se conserva.
- QA repetible: `npm run check:alumni` (12 casos de servidor),
  `scripts/verificar-alumni-sql.mjs` (migración idempotente, cupo y permisos),
  `scripts/verificar-alumni-ui.mjs` (formulario/pago/panel con red simulada,
  375/1280 px y panel claro/oscuro). Los arneses temporales se eliminan al terminar.

La lista Alumni Pass Step 1 (#20), confirmada en captura de Christian, quedó
definida en `LISTS.ALUMNI_PASS` dentro de `_brevo.js`, igual que las demás.
Ya no se requiere `BREVO_LISTA_ALUMNI_PASS` en Netlify. La prueba de confirmación
usa la constante real, sin esa variable, y comprueba el destino #20 tras el pago.

**Antes de activar:** SQL actualizado ya aplicado en Supabase; falta
reemplazar el HTML de confirmación ya
configurado y revisar endpoint/eventos/secretos de Stripe en ambas cuentas.
Instrucciones completas en `marketing/alumni-pass/LEEME.md`. No se han hecho pagos
ni envíos reales. Las secciones históricas de abajo conservan
el contexto de la sesión anterior y no sustituyen este estado.

Los tres frentes (A, B y C) se terminaron y se publicaron en el commit `a8b4e9f`
("portal más ordenado, editor de cursos por pestañas y guía de uso"), que ya está en
producción. Verificado el 14 oct: lint limpio, build OK, `check:lms` 12/12,
`scripts/verificar-borradores.mjs` 5/5, pruebas SQL 25/25, sin arneses sueltos.
Lo que sigue es la **revisión en uso real** (montar Dashboard, Classroom y AdminDashboard
con datos de prueba y recorrer todo a 375/1280 px, claro y oscuro) y corregir lo que
salga. Las secciones 3 y 4 quedan como referencia de lo que se pidió.

### Coordinación Claude ↔ Codex (14 oct, respuesta a la consulta de Codex)
- **Claude no está editando nada en este momento.** Todo lo de abajo está terminado,
  probado (lint, build, check:lms, borradores) y **sin commit**, esperando el "súbelo".
- **No tocar sin avisar** (cambios sin commit de Claude): public/robots.txt, src/App.jsx,
  src/components/{CalendarioAlumno.css, ChatBot.css, ChatBot.jsx, EvaluacionLeccion.jsx,
  InicioAlumno.css, InicioAlumno.jsx}, src/components/admin/{AdminLms.css,
  ChecklistPublicar.jsx, EditorEvaluacion.jsx, PanelLateral.jsx, ReglasCurso.jsx,
  AlumniPassAdmin.jsx}, src/components/paris/ParisNewDesign.jsx, src/data/guiaUso.js,
  src/lib/{evaluaciones.js, inicioAlumno.js}, src/pages/{AdminDashboard.css,
  AdminDashboard.jsx, Classroom.css, Classroom.jsx, Dashboard.jsx, AlumniPass.jsx,
  AlumniPass.css}, netlify/functions/alumni-pass.js, supabase/alumni-pass.sql, marketing/.
- **Tarea que Codex puede tomar sin pisar nada:** la revisión del proyecto **apen web**
  (`C:\Users\Christian Gonzalez\Desktop\apen web`, Next.js, repo aparte). Christian pidió:
  diseño, que compile sin errores (build, lint, tipos), que las páginas funcionen (recorrer
  y buscar errores/enlaces rotos), celular a 375 px y SEO (hay un `seo-aeo-audit-apen.md`
  en esa carpeta). Reportar hallazgos a Christian antes de cambiar cosas grandes; no hacer
  commit/push sin su "súbelo".
- **Si Codex quiere algo de HCE:** el pago del Alumni Pass solo se puede probar ya
  publicado, y producción usa llaves reales de Stripe (las tarjetas de prueba no
  funcionan ahí): cualquier compra de prueba la decide y la hace Christian.

### 14 oct (tarde): revisión hecha + Alumni Pass (SIN publicar)
- Dos revisores probaron alumno y admin con arnés: sin CRÍTICOS/ALTOS; se corrigieron
  los medios/bajos (Inicio esperando a reglas/certificados/aperturas, ?leccion, barra del
  examen, guía, filtros, contraste, robot del chat tapando "Guardar", "Revisión antes de
  publicar", recarga del checklist, reordenar preguntas con RLS, etc.).
- NUEVO Alumni Pass (Step 1 Refresher, 28-29 oct): `src/pages/AlumniPass.jsx/.css`
  (ruta `/alumni-pass-step1`, noindex), `netlify/functions/alumni-pass.js` (precios:
  presencial 7000, virtual 4000, grabaciones +1299; cupo presencial 30; diploma antes de
  pagar a bucket privado), `src/components/admin/AlumniPassAdmin.jsx` (Ventas → Alumni
  Pass), botón dorado en la portada de París, `supabase/alumni-pass.sql`.
  Correos en el proyecto cnadot-email (`hce-alumni-pass-invitacion`, `-confirmacion`) y
  piezas en `marketing/alumni-pass/`.
- Para publicar: 1) correr `supabase/alumni-pass.sql`; 2) en Brevo crear atributos
  ALUMNI_MODALIDAD, ALUMNI_GRABACIONES, ALUMNI_FOLIO (Text) y la lista "Alumni Pass
  Step 1" con flujo → correo de confirmación; 3) lista #20 definida ahora en
  `LISTS.ALUMNI_PASS` (sin variable adicional); 4) commit + push con el "súbelo" del dueño.

## 2.1 Estado al dejarlo (13 oct, ya superado)

- Producción está estable. Último commit publicado: `1748fb9` (y antes `db517b4`).
- La continuación quedó **terminada y verificada el 13 de octubre de 2026**.
  Los cambios siguen **SIN commit/push**; todavía no se publicaron en producción.
  Los tres frentes se revisaron juntos y se corrigieron los fallos encontrados.
- Se instaló `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` (package.json).
- Se eliminaron los siguientes archivos temporales de prueba después de verificar:
  `arnes-*.html`, `arnes-*.vite.config.js`, `harness-*.html`, `src/arnes-*/`,
  `src/harness*`, cualquier `*.html` de prueba en la raíz.

## 3. Reglas (obligatorias)

1. Español de México en toda la interfaz. Todo debe verse bien a **375 px** (celular,
   es PWA) y en escritorio, en **tema claro y oscuro**
   (`.admin-layout[data-theme="dark"]` en el panel; `.crm-layout[data-theme="dark"]` en el alumno).
2. **No cambiar lógica de negocio**: cobros (`netlify/functions/_promos.js`,
   `create-*-checkout.js`), permisos/RLS, funciones de Netlify, contratos de props.
3. Nada de éxitos falsos ni cargas infinitas: errores visibles con "Reintentar".
4. **Error que ya tumbó el aula en producción**: usar una `const` antes de declararla en
   el cuerpo del render (TDZ). Hooks siempre antes de cualquier `return` temprano.
5. Al editar con scripts: en `String.replace` el texto `$$` se convierte en `$`
   (rompió un SQL). Usa `split/join` o edición directa.
6. Solo hacer `git commit`/`push` cuando el dueño lo pida.
7. Verificación mínima antes de entregar:
   ```
   npm run lint        # sin errores
   npm run build       # incluye la revisión de códigos de descuento
   npm run check:lms   # 12 pruebas de servidor
   npm run check:ui    # 9 regresiones de borradores
   ```
   Y prueba visual con un arnés temporal (página con datos falsos y `fetch` simulado de
   `/rest/v1/<tabla>`), a 375 y 1280 px, claro y oscuro. Borra el arnés al terminar.

## 4. Trabajo por terminar (tres frentes)

Guía de diseño completa: principios = una cosa a la vez (pestañas/pasos), saber qué
falta y qué sigue (checklists, contadores, estados vacíos con acción), validación al
escribir, "Cambios sin guardar" + confirmación al salir, consistencia con las clases
existentes (`.settings-card`, `.btn-crm-action`, `.crm-input-group`, variables
`--primary-cyan`, `--text-dark`, `--text-muted`, `--border-color`, `--bg-main`), iconos
de `lucide-react`, accesibilidad (role="tablist"/"tab", aria-selected, foco visible).

### A. Panel del administrador — ✅ TERMINADO (13 oct), falta solo la revisión final
Hecho y probado con arnés (build OK): editor por pestañas (`EditorCursoPestanas.jsx`,
`editorCurso.js`), `ChecklistPublicar.jsx`, `PendientesHoy.jsx`, lista de cursos con
buscador/filtros/tarjetas, menú agrupado con insignias. Nota: `handleSaveCourse` ahora
devuelve `true` y al actualizar ya NO cierra el editor (se queda en la pestaña con
"Guardado"). `.admin-layout` usa `overflow-x: clip` para que funcione `position: sticky`.
No se probó contra Supabase real. Lo de abajo queda como referencia de lo que se pidió.

Archivos: `src/pages/AdminDashboard.jsx` y `.css`
Nuevos (pueden existir a medias): `src/components/admin/EditorCursoPestanas.jsx`,
`ChecklistPublicar.jsx`, quizá `PendientesHoy.jsx`.
1. **Editor de curso por pestañas**: Información · Precio y acceso · Certificado ·
   Examen final · Lecciones · Reglas · Biblioteca · Alumnos. Encabezado con nombre,
   estado (Borrador/Activo), "Ver aula", "Cerrar". Barra fija "Guardar cambios" para las
   pestañas de formulario, con "Cambios sin guardar" y aviso al salir. Validación por
   campo; al guardar con errores, saltar a la pestaña y enfocar el campo (sin `required`
   ocultos que bloqueen el envío en silencio). Curso nuevo: Lecciones/Reglas/Biblioteca/
   Alumnos deshabilitadas con "Guarda el curso primero". Recordar la última pestaña.
2. **Listo para publicar**: checklist (descripción y portada; precio si es de pago; al
   menos una lección con contenido; examen final con preguntas o regla de finalización;
   plantilla de certificado; si `curso_reglas.modo_acceso = 'grupo'`, al menos un grupo
   en `grupo_cursos`). Cada punto lleva a su pestaña. Botón "Activar curso" (usa el
   `handleToggleCourseStatus` existente).
3. Lista de cursos con buscador, filtros (Activos/Borradores, Gratis/De pago) y tarjetas
   en móvil; mantener acciones (Editar, Métricas, Ver aula, Clonar, Eliminar).
4. Menú lateral agrupado (Escuela · Personas · Comunicación · Reportes · Ventas ·
   Sistema) con insignias de pendientes (cuentas por activar, solicitudes, tareas por
   revisar) por `count` con `head: true`, que fallen en silencio.
5. Inicio: "Pendientes de hoy" (cuentas por activar, tareas por revisar, solicitudes,
   sesiones en vivo de los próximos 7 días, cursos en borrador) con acceso directo.

### B. Contenido de los cursos — ✅ terminado y verificado (13 oct)
`EditorLecciones.jsx`, `EditorEvaluacion.jsx`, `ReglasCurso.jsx`, `BibliotecaCurso.jsx`,
`InscritosCurso.jsx`, `AsistenciaSesion.jsx`, `AdminLms.css`, `src/lib/videos.js`.
**No cambiar sus props públicas** (AdminDashboard los usa). `src/lib/lecciones.js` lo
usa el aula del alumno: solo agregar exportaciones.
1. Reordenar lecciones **arrastrando** con @dnd-kit (asa, teclado y táctil), mínimo de
   escrituras, revertir y avisar si falla. Secciones como encabezados plegables.
2. "Agregar lección" con tarjetas de tipo (icono + para qué sirve) y "Copiar de otro curso".
3. Editar lección en **panel lateral/modal** (pantalla completa en móvil), con aviso de
   cambios sin guardar y Esc para cerrar.
4. Validación en vivo del enlace de video con `detectarVideo` ("Vimeo detectado ✓",
   "YouTube detectado ✓", o "Este enlace no se puede reproducir…"); miniatura de
   YouTube (`img.youtube.com/vi/ID/hqdefault.jpg`); aviso si una página web no es https.
5. Estado por lección: "Sin contenido" (ámbar), obligatoria/opcional, icono de tipo.
6. Reglas en tarjetas plegables con resumen arriba ("Visible en catálogo · Cupo 30 ·
   Acceso por grupo · Termina con examen final").
7. Biblioteca: subir arrastrando archivos a una zona, con progreso y errores.
8. Evaluaciones: preguntas reordenables, marcar la correcta con un clic, vista previa
   "como la ve el alumno".

### C. Portal del alumno — ✅ terminado y verificado (13 oct)
`src/pages/Dashboard.jsx/.css`, `src/pages/Classroom.jsx/.css`,
`src/components/EvaluacionLeccion`, `SesionEnVivo`, `CalendarioAlumno`, `Mensajes`,
`Comunicados`, `LogrosAlumno`, `CambioVista`. Nuevos (pueden existir a medias):
`src/components/InicioAlumno.jsx/.css`, `NavegacionMovil.jsx/.css`.
No romper: cuentas en revisión (cursos cerrados), cursos "por grupo" ("Lugar apartado /
Abre el …", `cargarMiApertura`), certificados por servidor (`src/lib/certificados.js`),
regreso de Stripe (`curso_pago=ok&session_id`), bienvenida desde `portal_config`.
1. Inicio "Mi aprendizaje": "Continuar donde te quedaste", próximas clases en vivo (7
   días), pendientes (tareas/exámenes), avisos y mis cursos con progreso.
2. Barra inferior fija en celular (Inicio, Mis cursos, Catálogo, Calendario, Mensajes
   con no leídos) y "Más"; menú lateral agrupado en escritorio.
3. Aula: barra de avance del curso, "Anterior"/"Siguiente lección" y atajos ←/→, temario
   con secciones plegables y la lección actual resaltada, cajón deslizable en móvil,
   aviso "¡Lección completada!", celebración al terminar el curso con botón al
   certificado, modo enfoque.
4. Catálogo con buscador y filtros, y estados claros (Inscrito, En revisión, Lugar
   apartado, Cupo lleno, Requiere solicitud).
5. Exámenes de una pregunta a la vez, con progreso y revisión antes de enviar.

## 5. Cierre

1. `npm run lint`, `npm run build`, `npm run check:lms` en verde.
2. Prueba visual de: lista y editor de cursos (cada pestaña), arrastrar lecciones,
   inicio del alumno, aula (anterior/siguiente, temario móvil) y un examen.
3. Borrar arneses temporales.
4. Avisar al dueño qué quedó y esperar su "súbelo" para hacer commit y push a `main`
   (Netlify publica solo).

## 6. Pendientes fuera de la interfaz (no urgentes)

- Stripe: webhook `https://healthcareexp.com/.netlify/functions/stripe-webhook` en las 2
  cuentas (eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`)
  y secretos en Netlify `STRIPE_WEBHOOK_SECRET` (pesos) y `STRIPE_WEBHOOK_SECRET_2`
  (dólares). Los consigue Jen.
- La página de París (`src/components/paris/ParisNewDesign.jsx`) aún dice que los
  enfermeros suman ECMO Nursing "con un 20% de descuento"; preguntar si se quita (los
  descuentos están desactivados).
- Descuento por nivel de la gamificación del portal: sigue activo; se apaga en
  Configuración → Gamificación si el dueño lo pide.
- Step 1 a $7,000 vence solo el 15 de octubre de 2026 (vuelve a $10,000).

## 7. Resultado de la continuación (13 de octubre de 2026)

- Se revisaron las ocho pestañas del editor, lista y filtros de cursos,
  guardado con cambios pendientes, contenido por panel lateral, reglas plegables,
  biblioteca y vista previa de evaluaciones.
- Se verificaron arrastre con teclado y ratón, escrituras parciales fallidas con
  restauración del orden y recuperación de subidas sin duplicar archivos.
- Se verificaron inicio del alumno, navegación móvil, foco dentro de los cajones,
  Anterior/Siguiente y atajos del aula. Las cuentas en revisión conservan sus
  cursos cerrados y los cursos por grupo siguen mostrando su apertura.
- Se completó el tema oscuro del aula, incluidos evaluaciones, tareas y sesiones.
  Tanto los exámenes de lección como el examen final muestran una pregunta por
  pantalla y permiten revisar antes de enviar. La vista previa del administrador
  también usa pasos. El servidor sigue recibiendo los mismos identificadores y
  respuestas que antes; no se cambió la forma de calificar.
- Se corrigieron cargas infinitas, errores de consultas ocultos y falta de
  reintento en lecciones, reglas y evaluaciones. Los datos que no se pudieron
  consultar ya no se presentan como resultados confirmados o pendientes vacíos.
- Los cuadros de confirmación, paneles y menús móviles administran y devuelven
  el foco, admiten Escape y evitan que Tab se salga mientras están abiertos.
- Pruebas con datos simulados: 375 y 1280 px, claro y oscuro, ocho pestañas,
  evaluaciones de lección/final, reintentos, registro de archivos y navegación.
  También orientación horizontal, texto aumentado y movimiento reducido.
  Sin errores de renderizado ni desbordamiento horizontal en esas pruebas.
- Verificación final después de eliminar los arneses: `npm run lint` sin
  errores ni advertencias, `npm run build` correcto (incluye comprobación de
  descuentos), `npm run check:lms` con las 12 pruebas aprobadas y `git diff
  --check` sin problemas. La compilación conserva los avisos existentes sobre
  Browserslist y tamaño de paquetes.
- No se modificaron funciones de Netlify, SQL/RLS, cobros ni códigos de descuento.
  No se hicieron pagos, envíos ni escrituras contra Supabase real.

Los arneses se eliminaron al cerrar la verificación. Queda publicar cuando el
dueño indique «súbelo» y comprobar los servicios reales después del despliegue.
Los pendientes externos de la sección 6 conservan su estado.

## 8. Mejoras adicionales autorizadas (13 de octubre de 2026)

- Las evaluaciones de lección guardan un borrador por usuario, lección y vista
  (alumno o administrador) en este navegador. Al volver o recargar se pueden
  reanudar con sus respuestas, orden de preguntas y paso de revisión.
- Un cambio en preguntas, opciones, configuración, tipo de evaluación o número
  de intentos invalida el borrador. Se elimina después de una respuesta aceptada
  por el servidor o cuando el alumno confirma que quiere descartarlo.
- Si el navegador no permite guardar, se muestra el error y se confirma la
  salida desde los controles del aula. La recarga/cierre avisa también cuando
  hay respuestas sin guardar o un envío en curso.
- Durante el envío se bloquean preguntas, revisión y salida del aula. Una guarda
  inmediata evita envíos duplicados. Los fallos conservan respuestas y borrador
  para reintentar; el examen final también bloquea controles durante la calificación.
- El panel carga alumnos y webinars en paralelo con los cursos. Las categorías
  esperan solo a los cursos para conservar sus conteos correctos.
- `npm run check:ui` prueba 9 regresiones: aislamiento por usuario/vista,
  recuperación de respuestas y orden, invalidez tras cambios o nuevos intentos,
  respuestas fuera de rango y manejo de almacenamiento bloqueado.
- QA en Chrome con datos simulados a 375 y 1280 px, claro y oscuro: cambiar de
  lección y recargar sin perder respuestas, envío demorado/fallido, reintento,
  controles y salida bloqueados, eliminación del borrador al aceptar el envío,
  examen modificado y cursos disponibles mientras alumnos sigue cargando.
  Sin errores de renderizado ni desbordamiento horizontal en esas pruebas.

Se eliminaron nuevamente los archivos temporales de QA. Las modificaciones
siguen locales y pendientes de autorización para commit/push y publicación.
Verificación final: lint y compilación correctos, las 12 pruebas de servidor y
las 9 de borradores aprobadas, y revisión de espacios de Git sin errores.

## 9. Resultado de TAREA PARA CODEX (15 oct de 2026)

**Trabajo de Codex terminado en sus archivos; validación global HCE pendiente
por un archivo del frente EN CURSO. Sin commit, push ni publicación.**

### Entrada a la escuela

Se abrió y estudió la referencia Zutech. Login, registro, recuperación y 404 usan
ahora fondo gris cálido, tipografía de peso 800, líneas finas, espacio amplio,
botones píldora oscuros/contorno y un degradado discreto con colores HCE.

Archivos de HCE editados por Codex en esta tarea:
- `src/pages/Login.jsx` y `src/pages/Login.css`: encabezado HCE con vuelta al sitio,
  presentación de la escuela y formulario separado; mensajes en español para
  credenciales incorrectas, red, límites de intentos y confirmación de correo;
  etiquetas asociadas a campos, foco en avisos, mostrar/ocultar contraseñas con
  teclado y lector de pantalla, bloqueo durante envío y guarda contra duplicados.
  Se conservan firma/argumentos de login, registro y recuperación y los destinos
  de alumno/admin, incluidos búsqueda de pago, lección y fragmento de URL.
  El selector de lada es nativo y accesible. El mensaje de registro permanece al
  volver a Iniciar sesión; los temporizadores se limpian al salir.
- `src/pages/RestablecerPassword.jsx`: mismo acabado, comprobación del enlace,
  estados de espera, errores legibles, contraseñas visibles/ocultas y confirmación
  antes de volver al login. No se cambió AuthContext ni el método updateUser.
- `src/pages/NotFound.jsx` y `src/pages/NotFound.css`: nueva 404 con Inicio,
  Mi portal, Volver atrás, enlaces útiles y contacto.
- `index.html`: solo se agregó la carga de Plus Jakarta Sans (600/700/800).
  Los estilos usan esa fuente en títulos y las fuentes Inter/DM Sans existentes
  en el texto. No se modificó la fuente global ni CSS de otros componentes.

Verificación HCE:
- `npm run lint`: correcto al cierre.
- `npm run check:lms`: 12 regresiones aprobadas.
- `npm run check:ui`: 9 regresiones de borradores aprobadas.
- Arnés propio fuera del repositorio: 7 grupos aprobados con los componentes
  reales y sesión/red simuladas. Incluyó 20 capturas: login, registro,
  recuperación, reset y 404 a 375/1280 px en claro/oscuro; doble envío, errores,
  argumentos del registro, redirecciones, recuperación, enlace vencido,
  contraseña distinta, éxito simulado, horizontal, texto al 125% y movimiento
  reducido. Sin errores de consola ni desbordamiento horizontal.
- **Bloqueo ajeno a estos cambios:** `npm run build` se ejecutó dos veces y falla
  porque `src/components/PerfilAlumno.jsx` importa `./PerfilAlumno.css`, que aún
  no existe. PerfilAlumno pertenece al frente EN CURSO. Codex respetó la orden
  directa de Christian y no creó/modificó ese archivo ni otros de esa lista.
  Claude debe completar ese CSS y volver a ejecutar la compilación completa.
- `git diff --check` de los archivos de Codex: correcto. No se borraron ni
  editaron arneses, pruebas o archivos nuevos de los otros agentes.

### Revisión de APEN (repositorio aparte)

Ruta: `C:\Users\Christian Gonzalez\Desktop\apen web`.
Se comprobó la compilación antes y después de corregir y se ejecutó
`npm run verify:static`: ambos correctos (incluye tipos/lint de Next, catálogo
con 125 servicios, navegación, temas y 50 verificaciones del asistente).
La compilación conserva avisos previos sobre etiquetas img y Browserslist.

Se abrieron las 183 páginas del sitemap: todas respondieron 200 con título,
descripción, h1 y metadatos. Se revisaron los enlaces internos y assets locales
referenciados: sin rotos. Sitemap y robots responden 200 y robots anuncia sitemap.
La URL inexistente responde 404. Revisión real del navegador a 375 px en páginas
principales y muestras de las plantillas de servicio/artículo: sin desbordamiento
ni errores de JavaScript; se inspeccionaron capturas de inicio, sector eléctrico
y contacto.

Correcciones únicamente en:
- `src/app/politica-de-privacidad/page.tsx`.
- `src/app/terminos-y-condiciones/page.tsx`.
Ambas heredaban el canonical del inicio y no tenían imagen Open Graph. Ahora
cada una declara su propia URL canónica, imagen OG y tarjeta Twitter con título,
descripción e imagen. Segunda auditoría de las 183 páginas: cero hallazgos de
los checks de SEO y cero enlaces rotos. No se enviaron formularios reales.
No se alteró el directorio `output/` que ya existía sin seguimiento.

Evidencias locales: carpeta
`C:\Users\Christian Gonzalez\.codex\visualizations\2026\10\02\01a0fa79-0931-72f2-9bb8-a69d9177e7d5\escuela-15oct`.
Incluye capturas HCE/APEN y `apen-auditoria.json` / `apen-visual.json`.
Los HTML/JSX del arnés de Codex se eliminaron de la carpeta temporal al terminar.
No se usaron cuentas reales para iniciar sesión, enviar recuperación ni cambiar
contraseñas. Ningún cambio de esta tarea se publicó.

## 10. RONDA 15 OCT CERRADA POR CODEX

Christian autorizó continuar la sección «SI CLAUDE SE QUEDA SIN CRÉDITOS».
Se completaron los frentes liberados de EN CURSO. El bloqueo de compilación de
la sección 9 quedó resuelto. **Sin commit, push, publicación ni SQL en producción.**

### Trabajo terminado

- **Certificados:** Dashboard y aula descargan PDF con QR; el aula recupera también
  los certificados ya emitidos, sin pedir volver a presentar el examen. Se conserva
  la imagen PNG. `/verificar/:folio` es pública, noindex y devuelve únicamente
  titular, curso, emisión, vigencia y folio. No expone correo, RFC ni calificación.
- **Alumno:** se completó `PerfilAlumno.css`, el perfil personal/profesional/fiscal
  y la foto. Guarda contra doble envío, validaciones, cambios pendientes y aviso
  claro si aún faltan columnas. Campanita con contador, marcar todo, recuperación
  del estado si falla la escritura y avisos calculados cuando todavía no existe
  `notificaciones_portal`.
- **Admin:** `AdminDashboard.jsx` quedó como coordinador de estado/operaciones;
  19 vistas están en `src/pages/admin/Vista*.jsx` y las utilidades compartidas se
  importan de `utilidades.js`. Mensajes conserva su componente independiente.
  Las 20 pestañas del menú abren, incluida Sistema → Errores. Se preservaron las
  operaciones del editor y los avisos de cambios sin guardar.
- **Errores:** reporte desde ErrorBoundary/errores globales, agrupación por huella,
  límite de tasa, correo a admins y listado/resolución en administración. Se
  verificaron el envío simulado, HTML escapado, usuario obtenido del token y
  manejo de fallos de base/correo. Sin SQL, queda en logs y usa avisos limitados.
- **Asistente:** conectado al motor de búsqueda y flujos existentes, identifica
  pantalla/pestaña/rol, responde preguntas, ofrece sugerencias y «Llévame ahí».
  Dashboard y Admin escuchan `hce:ir`, conservando sus guardas de salida. Se
  corrigieron dos búsquedas que fallaban y la clave de navegación al portal.
- **Interfaz:** acabado HCE limpio en alumno, aula y admin, claro/oscuro; tarjetas
  y encabezados coherentes, certificados legibles, botones adaptables y selector
  de tema sin recortes en celular. Verificación pública también admite oscuro.
- **Antes de publicar:** `npm run verificar` reúne lint, pruebas y compilación;
  `netlify.toml` usa ese comando. Vitest reemplaza red/servicios y elimina las
  llaves del servidor del entorno de pruebas, también al ejecutarse en Netlify.
  Instrucciones de mantenimiento en `tests/LEEME.md`.

### Verificación realizada

- `npm run verificar`: aprobado. Lint sin errores; Vitest **33/33**, LMS **12/12**,
  Alumni **18/18**, borradores **9/9**, asistente **39/39** y build correcto.
  Tras aislar las variables del servidor se repitió Vitest: **33/33**.
  La compilación conserva avisos de Browserslist y tamaño del vendor.
- Chrome con datos ficticios: **132 capturas** a 375/1280 px, claro/oscuro,
  11 pestañas del alumno, aula, 20 pestañas admin y `/verificar/FOL-000000`.
  Sin errores de consola/renderizado ni desbordamiento horizontal. Se comprobaron
  marcar avisos, guardar perfil y navegación del asistente a Certificados.
- Descarga PDF real desde Certificados y desde el aula; también regeneración
  desde una plantilla sin imagen guardada. Se comprobó una página, nombre,
  imagen, QR y enlace público. El QR extraído del PDF y el de la página renderizada
  se decodificaron a `https://healthcareexp.com/verificar/FOL-123456`.
- Ambos SQL se ejecutaron **solo en PostgreSQL en memoria**, dos veces: correctos
  e idempotentes. Verificados permisos por alumno/admin, actualización limitada
  a leído, RPC exclusivo del servidor, contador, reapertura y límite por IP.
  Se agregaron permisos explícitos de tablas/secuencias para `service_role`.
- Se retiraron los cuatro arneses temporales de Claude. Los propios HTML/JSX de
  QA se crearon fuera del repositorio y se eliminaron al terminar. Se conservaron
  las pruebas reales. `git diff --check` correcto.

Evidencias: `C:\Users\Christian Gonzalez\.codex\visualizations\2026\10\02\01a0fa79-0931-72f2-9bb8-a69d9177e7d5\ronda15`
(capturas, `qa.json`, `sql-local.json`, `qr-lectura.json` y PDFs ficticios de QA).
No se enviaron correos, pagos, formularios ni archivos a servicios reales.

### Pendiente para Christian

Ejecutar cada archivo completo, por separado:

1. `supabase/portal-alumno.sql`.
2. `supabase/errores.sql`.

Paso: **Supabase → SQL Editor → pegar todo → Run**. Codex no los aplicó.
Antes de eso el portal funciona con los fallbacks descritos; los campos nuevos
del perfil y el historial persistente requieren esas migraciones.

Al revisar: subir foto/guardar cédula y facturación, marcar avisos, descargar PDF
desde portal/aula y abrir su QR sin sesión; probar el asistente y Sistema → Errores.
La recepción real de correo y los servicios se comprobarán tras publicar.
Los pendientes externos de la sección 6 conservan su estado. Publicar únicamente
cuando Christian autorice commit y push.

### Autorización de publicación (15 oct)

Christian indicó «sube ya corrí supabase»: confirma que ejecutó los SQL y autoriza
commit y push de la ronda completa a `main`. Se vuelven a ejecutar las verificaciones
antes de subir. La aplicación de esos SQL fue realizada por Christian; Codex no
volvió a ejecutar migraciones en producción.

## 11. Colores HCE (15 oct, noche) — Claude

Christian aclaró que el estilo Zutech se veía "solo negro". Se terminó el cambio que
Codex dejó a medias (botones azules): la escuela usa ahora la paleta HCE en vez de
grises/verdes oscuros. Claro: fondo #eef3f8, tarjetas blancas, texto azul marino
#0a192f, cian #00838f, botón principal azul (`--hce-azul` #005fe6) y naranja
(`--hce-naranja` #ff8a00) en las rayitas de las etiquetas. Oscuro: azul marino
(#0b1526 / #13203a), no negro. Degradado cian→azul→naranja en el encabezado de
inicio del alumno y del admin. Archivos: Dashboard.css, AdminDashboard.css,
Classroom.css, ChatBot.css, NotFound.css, VerificarCertificado.css, Login.css,
PerfilAlumno.css. `npm run verificar` correcto (Vitest 33/33, Alumni 18/18, build).

## 12. Avisos a academia + borrador de SEO (15 oct, noche) — Claude

- **academia@healthcareexp.com** recibe siempre los avisos del equipo:
  `netlify/functions/_admins.js` (`correosAvisoAdmin`, `CORREO_ACADEMIA`) usado en
  alumni-pass, _alumni-pass, reportar-error, portal-register y en
  `_notificaciones.js` (destinatario "admins"; su registro va con user_id null).
  Sin publicar todavía.
- **SEO: Christian pidió primero una PROPUESTA.** El borrador completo (guías,
  páginas con etiquetas propias, imágenes OG, robots/llms, sin precios) está
  guardado en `git stash` con el nombre "propuesta-seo-15oct". NO aplicarlo ni
  publicarlo hasta que Christian apruebe la propuesta (`git stash list`, luego
  `git stash apply` con ese nombre). Nada de precios en datos estructurados.

## 13. Correos de pagos, clases y aula (15 oct, noche) — Claude, SIN publicar aún

SQL nuevo: `supabase/correos-mejoras.sql` (avisos nuevos + tabla `cobros_avisos`).
El código no manda nada de esto hasta que se corra (degrada solo).

- **cobros-seguimiento.js** (cada hora, min 15): lee Stripe directo (ambas
  cuentas, sin webhook ni automatización de Brevo). Recibo de pago con folio
  `HCE-xxxxxxxx` y botón "Solicitar factura" (prellena concepto/monto/folio en
  /facturacion, sin datos personales en la URL); carrito abandonado (1 h, una vez
  por persona+programa cada 7 días); pago rechazado (last_payment_error); fin de
  precio especial (`promoPorTerminar` en _promos.js, 48 h antes); resumen al
  equipo (admins + academia@). Solo cobros con `metadata.programa` (agregado a
  create-*-checkout y curso-inscripcion). Prueba: tests/cobros-seguimiento.test.js.
- **Aula** (editables en Admin → Notificaciones): `sesion_recordatorio_dia` (con
  "Agregar a mi calendario", `enlaceCalendario` en _sesiones.js; también se agrega
  al registro de sesión), `comentario_respondido` (respuestas en el aula),
  en notificaciones-programadas.js; `avance_semanal` (lunes), `curso_casi` (≥80%,
  5–60 días sin entrar) y `encuesta_curso` (1 día después del certificado →
  /retroalimentacion?taller=…) en **avisos-alumnos.js** (cada hora, min 35, por
  tandas de 40). Campanita: casos nuevos en `avisoPortal`.
- Las listas de carrito de Brevo (#9, #10, #11) siguen recibiendo contactos pero
  no tienen automatización; el carrito real ahora es cobros-seguimiento.

## 14. Estado al 19 oct — Claude

Publicado: reporte de ventas (src/lib/ventas.js + ReporteVentas), divisiones por
servidor (cuenta-admin `division`), línea de tiempo separada (Aprendizaje / Accesos /
Equipo), botón dorado Alumni Pass desde 17 oct 10:00, factura + invitación al portal
después de pagar (`invitarAlPortal` en _alumni-pass.js; SQL alumni-pass-portal.sql
YA corrido; Redirect URL `https://healthcareexp.com/**` YA agregada), recarga sola
con versión vieja (src/lib/versionNueva.js). SEO sigue en `git stash`
"propuesta-seo-15oct" esperando aprobación. Siguiente propuesta pendiente de OK:
Divisiones como TalentLMS (subdominio, logo, catálogo propio, registro por enlace).

## 15. EN CURSO (19 oct) — Claude: Divisiones como TalentLMS + notas y materiales sin internet

Si Claude se queda sin créditos, Codex termina esto. Revisa `git status`/`git diff`
para ver hasta dónde llegó; abajo cada punto se marca ✅ cuando quedó hecho.

### A. Divisiones como TalentLMS (cada institución = mini portal) — ✅ HECHO (sin publicar)
Archivos: supabase/divisiones-marca.sql (probado en PGlite), netlify/functions/_divisiones.js,
cuenta-admin (division-sincronizar), curso-inscripcion (bloqueo), portal-register (unirADivision),
src/context/MarcaContext.jsx, Login/Dashboard/Classroom, src/components/admin/DivisionMarca.jsx,
tests/divisiones.test.js.
SQL nuevo `supabase/divisiones-marca.sql` (idempotente): columnas en `divisiones`:
`slug` (único, para `slug.healthcareexp.com` y `/login?division=slug`), `dominio`
(propio, opcional), `logo_url`, `color`, `bienvenida`, `catalogo` ('propio' |
'propio_y_hce'), `inscripcion_auto` (bool), `registro_abierto` (bool),
`aprobacion_auto` (bool). RPC pública `division_publica(p_host text, p_slug text)`
SECURITY DEFINER que devuelve solo datos de marca. Bucket público `divisiones` para logos.
1. Marca: `src/lib/marcaDivision.js` + contexto; se resuelve por host (dominio o
   subdominio) o `?division=slug`, o por `profiles.division_id` con sesión. Logo/nombre/
   color en Login, barra del portal y aula; "con tecnología de HCE" al pie. En un host
   de división, `/` lleva a `/login`.
2. Registro por enlace: `signUp` manda `division` en metadata y a portal-register; el
   servidor valida contra user_metadata, asigna `division_id`, aprueba si
   `aprobacion_auto` e inscribe a los cursos de la división si `inscripcion_auto`.
3. Catálogo exclusivo: curso asignado a divisiones solo lo ven sus alumnos; división
   con `catalogo='propio'` solo ve sus cursos. Se oculta en Dashboard y se bloquea en
   curso-inscripcion (gratis/checkout).
4. Inscripción automática: al asignar curso a la división o agregar alumnos (cuenta-
   admin `division`) se inscriben si `inscripcion_auto`.
5. Admin: pestaña "Marca y acceso" en DivisionesAdmin (slug, dominio, logo, color,
   catálogo, opciones, enlace de registro para copiar e instrucciones de subdominio).
Para cada subdominio Christian agrega el dominio en Netlify (Domain management → Add
domain alias), el CNAME en su DNS y `https://*.healthcareexp.com/**` en Supabase.

### B. Aula: notas por lección y materiales sin internet — ✅ HECHO (sin publicar)
Archivos: supabase/aula-notas.sql (probado en PGlite), src/lib/notas.js, src/components/NotasLeccion.*,
src/lib/sinConexion.js, src/components/BotonSinConexion.jsx, src/pages/SinConexion.*, ruta en App.jsx,
aviso sin internet en Dashboard, tests/notas.test.js. Falta: Christian corre los 2 SQL y aprueba publicar.
SQL `supabase/aula-notas.sql`: tabla `leccion_notas` (user_id, course_id, leccion_id,
texto, segundo, creada_en, actualizada_en) con RLS de dueño.
1. Notas en el aula: panel "Mis notas" por lección; si es video, guarda el minuto y
   al tocarlo salta ahí; editar/borrar; descargar todas las notas del curso en PDF.
2. Sin conexión: botón "Guardar sin conexión" en PDFs/lecturas → IndexedDB del
   dispositivo; página `/classroom/sin-conexion` (dentro del alcance del service
   worker, sin pedir sesión) que lista y abre lo guardado.

## 16. SEO, AEO y LLMs aplicado (20 oct) — Claude

Basado en "Propuesta SEO, AEO y LLMs — healthcareexp.com" (APEN DEV, 15 oct).
- Datos: src/data/seo.js (títulos, descripciones, JSON-LD: EducationalOrganization con
  desambiguación de Dual Code, Course/CourseInstance/Event, MedicalWebPage, FAQPage,
  BreadcrumbList, Person por instructor, Service, ItemList), src/data/consultas.js (6
  consultas + FAQ), src/data/programas.js (DEFINICION_HCE, programas), src/data/instructores.js.
- Páginas: /consultas y /consultas/:slug (diseño como apen.mx), /preguntas-frecuentes,
  /programas (hub), /para-hospitales — todo en src/pages/Consultas.jsx/.css.
- scripts/seo-paginas.mjs (postbuild): HTML por página con contenido sin JS, sitemap con
  lastmod real (git), app.html genérico. netlify.toml: 301 de URLs viejas, rutas de la app
  a /app.html (200) y 404 real para lo demás. robots.txt y llms.txt nuevos. Sin meta keywords.
- Decisiones: Diploma de París = presencial INER (la propuesta decía "en línea"); el diplomado
  de insuficiencia cardiaca NO se publica (se retiró el 25 ago) → /insuficiencia-cardiaca 302 a
  /programas. Sin aviso de "pendiente de revisión" (decisión de Christian); `revisor` opcional.

## 17. Más consultas, pósters de programas y nuevas preguntas frecuentes (20 oct) — Claude

- 8 consultas nuevas en src/data/consultas.js (14 en total): complicaciones-ecmo, circuito-ecmo,
  anticoagulacion-ecmo (sin dosis), canulacion-ecmo, destete-ecmo, ecpr, emergencias-circuito-ecmo,
  programa-ecmo-hospital (programa `hospitales` → /para-hospitales; en JSON-LD sale como Service).
  Fotos en public/consultas/*.webp (galería INER 2025).
- Pósters con logo (los del inicio: /assets/componentes/expparis|expnur|expsim.webp) en
  `PROGRAMAS[].poster`. Componente `TarjetaPrograma` en Consultas.jsx: índice de consultas,
  lateral y CTA de cada consulta, hub /programas, /para-hospitales y lateral de FAQ.
- /preguntas-frecuentes rediseñada: buscador, pestañas por tema (`tema` en FAQ_PROGRAMAS:
  'programas' | 'pagos'), tarjetas numeradas, enlace "Leer la consulta" (`consulta` en cada FAQ),
  lateral de contacto y programas. Índice de consultas con filtros por tema.
- llms.txt con las 14 consultas agrupadas. Sitemap: 27 URLs.


## 18. LISTA DE CAMBIOS PEDIDOS (13 nov 2026) — Claude. Marcar [x] al terminar

Pedido de Christian/Jenifer. Prioridad 1 = Nursing (lanzan el viernes). Si Claude se queda
sin créditos, Codex sigue esta lista. Casi todo el texto clínico vive en src/data/consultas.js.

### P1. ECMO Nursing Care Course — reabrir inscripciones (igual que la edición pasada) — HECHO 13 nov (falta subir)
- [x] Mismos precios y flujo de siempre (InscripcionesNursing.jsx + create-nursing-checkout + nursing-register).
- [x] Nursing.jsx: quitar "SOLD OUT / Próximamente 3.ª edición" y "Fecha de la 3.ª edición por confirmar";
      poner inicio **22 de febrero de 2027** (la fase virtual inicia en febrero) y botón de inscripción.
- [x] Mismo flujo que París: página de inscripción → Stripe → formulario de registro → correos Brevo,
      Formspree, recibo, aviso a academia. Revisar que todo funcione (lanzan el viernes).
- [x] programas.js / seo.js / llms.txt / FAQ: Nursing con inicio 22 feb 2027 e inscripciones abiertas.

### P2. Reporte de inscritos por entrenamiento (admin, descargable) — HECHO 17 nov: Admin → Pagos y formularios → Reporte de inscritos (src/lib/inscritos.js + ReporteInscritos.jsx)
- [x] Basado en "MARZO 2025 CONSOLIDADO - Ok (4).xlsx" (Downloads). Por cada inscrito: si compró
      también simulador o nursing, si obtuvo descuento y qué %, si solicitó factura. Descarga Excel.

### P3. Textos de páginas — HECHO 16 nov (verificar pasa; SIN subir)
- [x] Tarjetas de instructores: "Imparte: Diplomado de París ECMO" → "Certificación en ECMO".
- [x] /programas tabla, París: modalidad "Presencial: Step 1 (teórico) y Step 2 (práctico con simulación
      clínica de alta fidelidad)"; inicio "Próximamente inscripciones 2027".
- [x] /para-hospitales tarjeta "Simulación con ECMO SIM": "Nuestro simulador virtual ECMO SIM permite un
      entrenamiento inmersivo, adaptable a sesiones individuales o dinámicas de equipo. Con una capacidad
      técnica probada, hemos realizado simulaciones masivas y coordinadas con hasta 200 profesionales en
      tiempo real."
- [x] En todo el sitio: ECMO SIM ya no "con ventilador y consola ECMO" → "un paciente en ECMO cuyas
      constantes reaccionan a cada decisión"; "en línea" → "virtual" para ECMO SIM.

### P4. Consultas (src/data/consultas.js) — HECHO 16 nov (verificar pasa; SIN subir)
- [x] Índice: orden → Qué es ECMO, Partes del circuito, ECMO V-V vs V-A, Complicaciones; luego
      Simulación, Cuidados de enfermería, Certificación; después el resto.
- [x] Ocultar por ahora la consulta Insuficiencia cardiaca avanzada (ic-avanzada) (sin borrar).
- [x] Tarjeta Simulación: ícono de control de videojuego; "en línea" → "virtual".
- [x] **que-es-ecmo**: ficha "Quién la maneja" → "Equipo ECMO"; intro de pacientes: "Se considera ECMO para
  pacientes con insuficiencia respiratoria o cardiaca grave que no responden al tratamiento convencional
  optimizado."; coma en "Por eso, la formación del equipo…".
- [x] **ecmo-vv-vs-va**: Apoyo = "Total o parcial en ECMO V-V (los pulmones pueden no funcionar en su
  totalidad y ECMO puede soportar el 100% de la función respiratoria del paciente); parcial en ECMO V-A (el
  corazón nativo debe conservar un % de funcionalidad mínimo para poder conectar un ECMO V-A al paciente)";
  "¿Necesita que el corazón funcione?" V-A = "Sí; soporta su función pero no la sustituye por completo."
  (sin "en parte"); tras "…distinta entre la parte alta y la baja" agregar "(Oxigenación diferencial entre
  el hemicuerpo superior e inferior del paciente)"; CTA → "Inscríbete al Step 1 y Step 2 del Diploma
  Internacional de París en ECMO".
- [x] **certificacion-ecmo**: borrar bloque 3 "¿Qué es la certificación CES-A?", la fuente/enlace de AmSECT
  (es de EUA) y "La visión del equipo académico" (redundante).
- [x] **cuidados-enfermeria-ecmo** (y donde aplique):
  - Emergencias del circuito: "Fallo de la bomba o de energía eléctrica, embolia aérea masiva en el circuito,
    fallo agudo o trombosis del oxigenador de membrana, rotura o desconexión de tubuladuras, falla en el
    suministro de gas, isquemia de extremidad inferior (en ECMO V-A periférico), síndrome de arlequín,
    sangrado o trombosis del circuito y/o paciente, decanulación accidental, entre otros."
  - "Flujo, revoluciones, presiones…" → "Integridad del circuito, flujo, revoluciones, presiones, color de
    las líneas, coágulos, fibrina, aire."
  - "Fijación, sitio de inserción…" → sitio de inserción primero; después de sangrado, trombosis.
  - "Pinzas a la mano, consola cargada, plan de emergencia" → "algoritmos de respuesta ante una emergencia".
  - Competencias: Revisión sistemática del circuito; Interpretar gasometrías y pruebas de coagulación;
    Interpretar alarmas de la consola de ECMO; Pedir ayuda y responder ante emergencias en ECMO (ej. de la
    lista de emergencias); Movilización…; Comunicación clara con el equipo (quitar "y con la familia").
  - Visión → "La visión de HCE para enfermería": "HCE creó el ECMO Nursing Care Course con la visión de que
    enfermería es quien más tiempo está junto a la cama del paciente, turno a turno." (quitar lo de la
    oferta en español).
  - Siempre que se mencione un curso, hipervínculo (ej. "¿Cómo me formo en ECMO si soy enfermera?" → Nursing).
  - FAQ "¿Hay cursos solo para enfermería?": "…centrado en monitoreo, protocolos y cuidados de enfermería en
    ECMO" (quitar destete).
  - FAQ "¿Enfermería puede ser especialista en ECMO?": "Sí, ya que enfermería forma parte crucial del equipo
    multidisciplinario en ECMO." (quitar AmSECT / ECMO Specialist – Adult).
- [x] **simulacion-ecmo**: respuesta rápida "…practicarlas sin poner en riesgo al paciente…" y "Lo ideal es
  combinar simulación presencial con consola real y práctica frecuente apoyado con un simulador como ECMO
  SIM para reforzar como educación continua."; "Entrena las manos y el trabajo…" → "Domina las habilidades
  y el trabajo en equipo con un circuito y consola reales."; "Permite repetir decisiones… en línea" →
  "Simulador ECMO SIM"; título "¿Simulación presencial o virtual?", "manos" → "habilidades", "ECMO SIM
  recrea una terapia intensiva en 3D con un paciente en ECMO cuyas constantes reaccionan a cada decisión.";
  visión "…el primer contacto con una emergencia en ECMO no debería ser con un paciente real."; FAQ
  "¿Existe un simulador de ECMO virtual?" → "Sí. ECMO SIM es un simulador clínico 100% virtual que HCE trae
  a Latinoamérica."; FAQ certificación: quitar lo de pedir al organizador, dejar hasta "revisa con ELSO…";
  FAQ hospitales: hipervínculo a /para-hospitales.
- [x] **circuito-ecmo**: extracto "Cánulas, bomba, oxigenador, mezclador de gases, termorregulador y consola:
  qué hace cada elemento."; ficha "Mezclador de gases (FmO₂ y flujo de gas de barrido)" y "Termorregulador"
  (no intercambiador de calor); tabla: "Extrae/drena" en lugar de "saca" (en todo el sitio); "chattering"
  o balanceo de las líneas; bomba revisa "Revoluciones, flujo, temperatura y ruidos"; oxigenador revisa
  "Presiones, color de la sangre antes y después, coágulos"; mezclador: "Regula la mezcla de gases y flujo
  de gas de barrido de CO₂", revisa "FmO₂ y flujo de gas de barrido" (FmO₂ en lugar de FiO₂ en todo);
  termorregulador revisa "Temperatura programada, temperatura sensada y nivel de agua"; cánulas revisan
  "Sitio de canulación, fijación, sangrado, trombosis y datos de infección"; borrar la sección "¿Qué
  controla el flujo y qué controla el gas?"; FAQ oxigenador: "…cuando su desempeño cae o aparecen signos de
  falla o trombosis del mismo. Debe existir un protocolo de cambio de oxigenador en el hospital."
- [x] **complicaciones-ecmo**: ficha "Del circuito": "Falla o trombosis del oxigenador, falla de la bomba,
  falla de la electricidad, falla del suministro de aire, embolismo aéreo masivo, decanulación, etc.";
  "Cómo se previenen": "Revisión sistemática del circuito, protocolos del equipo, entrenamiento continuo del
  equipo a través de simulación, anticoagulación vigilada y revisión de tendencias de los parámetros del
  circuito." Tabla: Sangrado "Sitio de canulación, mucosas, drenajes, accesos vasculares, caída de
  hemoglobina"; Hemólisis "Color de la orina/efluente, marcadores de laboratorio como hemoglobina libre,
  ruidos en la bomba centrífuga, etc."; Infección "…resultado en cultivos"; Isquemia "Pulsos, coloración
  de la extremidad, llenado capilar, temperatura, dolor"; Falla del circuito "Alarmas, cambios de flujo,
  cambios en las presiones, ruidos de la bomba y desempeño del oxigenador". FAQ más común: "manejo de la
  anticoagulación" (no "equilibrio"); FAQ pierna V-A: "Porque la cánula en la arteria femoral puede
  disminuir el flujo distal hacia la pierna canulada; …".

### Estado al cortar (16 nov) — límite de uso de Claude
- P1 Nursing publicado (incluye precio Buen Fin: $4,000 MXN / USD 200; interruptor BUEN_FIN en InscripcionesNursing.jsx y create-nursing-checkout.js).
- P3 y P4 hechos en el working tree, SIN commit ni push (Christian debe decir "sube"). Extra: nombres de programas se enlazan solos en las consultas (conEnlaces en Consultas.jsx); ic-avanzada con oculta:true; París 2027 (8-12 nov, sin sede) en programas.js, seo.js, FAQ y llms.txt.
- Redirección 302 /consultas/ic-avanzada -> /consultas: HECHA.
- P2 (reporte de inscritos) HECHO el 17 nov. Plan: src/lib/inscritos.js + componente en Admin -> Pagos y formularios. Fuentes: pagos de get-stripe-payments (agregar perfil y total_mxn de metadata), form_submissions (registro por programa, se cruza por correo) y facturacion_requests (factura: cruzar por correo). Columnas: entrenamiento, fecha, nombre, correo, país, institución, perfil, compró simulador, compró nursing, descuento sí/no, % (contra precio regular), código, pidió factura, monto, moneda. Excel con hoja Resumen + una hoja por entrenamiento (exceljs, como ReporteVentas).

## 19. SEO y contenido de ECMO Nursing (17 nov 2026) — Claude, SIN subir aún
- src/data/nursing.js: datos únicos de Nursing (inicio 22 feb 2027, precio Buen Fin/regular, FAQ en texto).
  Lo usan InscripcionesNursing.jsx, FAQSection (FAQ de la página), consultas.js (FAQ general) y seo.js.
  El cobro sigue en create-nursing-checkout.js (interruptor BUEN_FIN propio) y llms.txt tiene el precio fijo.
- seo.js /ecmo-nursing-care: título 2027, Course + CourseInstance (blended, 2027-02-22) + Offer + FAQPage;
  imagen social nueva public/og/nursing-2027.jpg (sin "destete", con fecha).
- 4 consultas nuevas de enfermería: monitoreo-enfermeria-ecmo, sitio-canulacion-ecmo,
  movilizacion-prono-ecmo, traslado-paciente-ecmo (fotos del taller de Guayaquil). Total: 17.
- FAQ de pagos de Nursing sin "parcialidades" (no hay meses sin intereses activos).
- llms.txt con Nursing completo y las consultas nuevas.

## 20. Pedido del 24 nov 2026 — Claude, SIN subir aún
- Prueba de cobro de Nursing en producción: create-nursing-checkout crea sesión en MXN y USD; Stripe
  cobra $4,000 + $3,500 (SIM). Solo acepta tarjeta (payment_method_types ['card']).
- supabase/mover-comentarios-in-situ.sql: mueve 4 testimonios (Ester Abrego, María Javiera García
  Inostroza, Mariela Cecilia Castro, Lucas Zelada) a 'Experiencia Docente'. Lo corre Christian.
- EditorEvaluacion.jsx: selector "Una / Varias respuestas" para cambiar el tipo sin borrar la pregunta.
- EvaluacionLeccion.jsx: sin pastilla "Revisar" en el mapa; al contestar todo con un clic pasa solo a la
  pantalla de envío; aviso al salir sin enviar (beforeunload y navegación del aula en Classroom.jsx).
  Prueba: tests/encuesta-alumno.test.jsx.
- (24 nov, 2.ª parte) Revisora de todas las consultas: Dra. Jenifer Trejo Guerra (REVISORA en consultas.js);
  "Revisado por" con enlace a /quienes-somos; JSON-LD Person JENIFER en seo.js (reviewedBy, founder,
  /quienes-somos). París: sección de sede = "Sede por anunciar · 2027" (8–12 nov 2027), sin INER.
  ECMO SIM: "100% virtual" y "un paciente en ECMO" en EcmoSim.jsx y asistente. Nursing: una sola
  sección de FAQ (FAQNursing, la completa); se quitó la repetida de Nursing.jsx.

## 21. Editor de lecturas más fácil + fuentes + preguntas de repaso (24 nov 2026, noche) — Claude, SUBIDO
- Barra de formato para lecturas, tareas e instrucciones: src/components/admin/EditorTextoFormato.jsx (+ .css)
  con Título, Subtítulo, Negritas, Cursiva, Viñetas, Numerada, Enlace (Ctrl+B / Ctrl+I / Ctrl+K) y pestaña
  "Vista previa". Al pegar desde Word / Google Docs / web convierte el HTML al formato del aula
  (src/lib/formatoTexto.js: htmlAFormato, envolver, prefijarLineas, insertarEnlace).
- TextoLeccion.jsx: las direcciones https://… se vuelven enlace solas; las listas numeradas siguen la
  numeración aunque haya líneas en blanco entre puntos (<ol start>).
- Aula: .texto-leccion y la descripción de la lección ya ocupan todo el ancho (antes max-width 70ch).
- Preguntas de repaso al final de una Lectura (no califican): columna leccion_contenido.repaso jsonb
  (supabase/leccion-repaso-fuentes.sql, la corre Christian). Editor: src/components/admin/EditorRepaso.jsx;
  alumno: src/components/RepasoLeccion.jsx ("Comprueba lo que aprendiste"). Validación en
  src/lib/lecciones.js (repasoValido, problemaRepaso, faltaRepaso). cargarContenidos pide `repaso` y, si la
  columna no existe, cae a las columnas de antes. Al guardar sin la migración solo falla si hay preguntas.
- Pruebas: tests/formatoTexto.test.js, tests/texto-leccion.test.jsx, tests/repaso-leccion.test.jsx.
- (misma noche) Campo "Fuentes" (leccion_contenido.fuentes text, misma migración) y preguntas de repaso
  también en lecciones de Página web: TIPOS_CON_REPASO = ['texto', 'web'] en src/lib/lecciones.js.
  En el aula: FuentesLeccion (export de TextoLeccion.jsx) debajo del texto / de la página, y luego RepasoLeccion.

## 22. OXXO y SPEI en Nursing + París 8–11 nov 2027 (24 nov 2026) — Claude, SUBIDO
- netlify/functions/_pagos.js: conPagosDiferidos / crearSesionConPagosDiferidos (card + oxxo + customer_balance
  mx_bank_transfer, ficha de 3 días, customer_creation 'always'; si Stripe rechaza, reintenta solo con tarjeta),
  sesionPendiente / sesionPagada / metodoDeSesion / estadoPago(sid).
- create-nursing-checkout: en MXN usa crearSesionConPagosDiferidos; success_url lleva sid={CHECKOUT_SESSION_ID}.
- pago-estado.js (nuevo): la página pregunta si el pago quedó pendiente y muestra aviso + liga a la ficha/datos SPEI.
- nursing-register: si el pago está pendiente (verificado en Stripe con el sid) guarda atributos pero NO agrega
  a INSCRITOS_NURSING (bienvenida). cobros-seguimiento la agrega al mandar el recibo cuando se acredita
  (bienvenidaNursingDiferida, solo si ya llenó su registro en form_submissions xpqenabk).
- cobros-seguimiento: revisa 7 días (recibos de pagos que tardan), carritos solo de las últimas 72 h, sin carrito
  para pagos pendientes; el recibo dice el método (tarjeta, OXXO o SPEI).
- París: "8 al 11 de noviembre de 2027" (endDate 2027-11-11) en ParisNewDesign, asistente, consultas, programas,
  seo.js y llms.txt; imagen social nueva public/og/paris-2027.jpg.
- Pruebas: tests/pagos-diferidos.test.js.

## 23. Pedidos de Jen del 27 nov 2026 — Claude (con subagentes), SIN subir aún
- Curso en Borrador = invisible para alumnos aunque estén inscritos. Botón "Activar curso" en el encabezado del
  editor (EditorCursoPestanas, prop onActivar desde VistaCursos); ChecklistPublicar ya no bloquea si faltan
  puntos (solo avisa). curso-inscripcion devuelve `borrador` y el admin ve aviso al inscribir en un borrador.
- Inscripción por lista de correos: hasta 10 avisa al momento (AVISO_INMEDIATO_MAX); más, en la tarea de cada hora.
- Correo inscrito_curso con texto de Jen (supabase/correo-inscripcion.sql), botón "Comenzar mi curso"
  (botonPara(destinatario, enlace, evento)); llenarPlantilla quita "¡Hola, !" sin nombre; textoAcceso inmediato
  = "El contenido ya está disponible en tu portal…".
- Reset de contraseña sin ** : supabase/plantillas-correo/restablecer-contrasena.html (se pega en Supabase Auth).
- Comunidad: categoría 'Insuficiencia Cardiaca' con `archivada: true` (no se muestra).
- Login rediseñado (Login.jsx/.css): una columna, "Bienvenido al Portal de HCE", sin panel de marketing; lógica intacta.
- Orden de las lecciones (curso_reglas.orden_avance 'libre'|'secuencial', supabase/curso-avance.sql):
  ReglasCurso tarjeta "Avance"; leccionesBloqueadas() en lecciones.js; candados en Classroom (solo cliente).
- Exámenes (supabase/evaluaciones-mejoras.sql): tipo 'emparejar' (opciones {izquierda, derecha revuelta},
  clave correctas[i] = índice derecha), aleatorio_opciones, mostrar_calificacion / mostrar_marcas /
  mostrar_correctas ('nunca'|'siempre' = "Al terminar sus intentos"|'al_aprobar'). Las correctas NUNCA salen
  mientras el alumno pueda reintentar (resultadoVisible(..., puedeReintentar)). Lógica cliente en
  src/lib/evaluacionesLogica.js; servidor duplica en evaluacion-enviar.js (verificar-lms solo permite 2 imports).
- Importar preguntas: src/lib/importarPreguntas.js + ImportarPreguntas.jsx (plantilla HCE .xlsx/.csv, formatos
  tipo TalentLMS, AIKEN); botón "Importar desde Excel" en EditorEvaluacion -> agregarPreguntas(lista).
  TalentLMS no exporta preguntas, solo el reporte del test: probar con un archivo real de Jen.
- entregables/bolivia/: correo Brevo de primer acceso (html/txt), guía para Jen, guiones y videos tutoriales.

## 24. Continuación de la sección 23 (27 nov 2026, mañana) — Claude, SIN subir aún
- Plantilla Supabase Auth "Confirm signup": supabase/plantillas-correo/confirmar-cuenta.html (mismo diseño que la
  de contraseña). El portal no usa Magic Link. SMTP propio en Supabase: Christian confirmó que ya está.
- "Ocultar calificación" también en Dashboard > Mis calificaciones: lee evaluacion_config (select '*', así no
  falla si aún no se corre evaluaciones-mejoras.sql) y muestra "—" en vez del % (el estado Aprobado sí sale).
- Países: src/lib/paises.js (PAISES con lada/dígitos, normalizarPais, paisPorIso, paisPorLada).
  Login: lada y país preseleccionados con geo.js (solo si el alumno no los tocó), placeholder de dígitos según la
  lada, datalist de países y normalizarPais al guardar. AdminDashboard: filtro de País agrupa con normalizarPais
  (los datos viejos no se tocan) y el alta manual normaliza. Pruebas: tests/paises.test.js.
- Alumnos (admin): etiqueta "Correo sin confirmar" en Estado y "(sin confirmar)" en el detalle. cuenta-admin
  acción 'correos-sin-confirmar' (auth.admin.listUsers, sin email_confirmed_at); se carga al abrir la pestaña.
- ReglasCurso, ayuda de "En orden": aclara que una sesión en vivo obligatoria detiene el avance hasta registrar
  asistencia.
- Videos de Bolivia: video B tenía comillas anidadas en selectores (no compilaba) y el A horizontal encimaba el
  subtítulo con el título en portada y cierre; corregido en los index.html y en build.mjs. MP4 en
  entregables/bolivia/videos/ (video-a-alumnos-celular, video-a-alumnos-computadora, video-b-jen-asignar-curso).
- SUBIDO en a73ce33 todo lo anterior. Prueba de cobro Nursing (MXN): aparecen Tarjeta, Google Pay, Apple Pay, Link y
  OXXO; SPEI todavía no (activar "Bank transfers" en Stripe, cuenta de pesos). FAQ de Nursing y llms.txt ya dicen OXXO.
- Resumen de carritos al equipo (cobros-seguimiento): el programa muestra sus extras ("ECMO Nursing Care Course +
  ECMO SIM"). Un carrito de USD 400 de Nursing = curso USD 200 (Buen Fin) + ECMO SIM USD 200; no era error de precio.
- Fin del precio Buen Fin de Nursing (27 nov 2026): buenFin false en src/data/nursing.js y BUEN_FIN false en
  create-nursing-checkout.js. Vuelve a $5,000 MXN / USD 250 y reaparece la inscripción para grupos
  (MOSTRAR_GRUPOS = !BUEN_FIN). llms.txt actualizado.

## 24. 27 nov (tarde) — Claude, SIN subir aún
- Código BLACKFRIDAY (Nursing, 10% MXN y USD + meses sin intereses en pesos, 27–30 nov 2026): _promos.js
  (porcentajeCodigo), create-nursing-checkout (USD con %), InscripcionesNursing (CODIGO_BLACK_FRIDAY).
- Exámenes: botón "Duplicar" por pregunta (abre copia sin id); Análisis -> "Intentos por alumno"
  (IntentosAlumno.jsx): cada intento con respuestas y aciertos.
- public/tutoriales/: video "primer acceso al portal" (horizontal y vertical) + portada para correos.
- entregables/bolivia/correo-hospital-obrero.html: plantilla Brevo (bienvenida + acceso al campus + video).
- (27 nov, tarde, 2.ª parte, SIN subir) "Cuántas contestó bien" separado de "Su calificación"
  (evaluacion_config.mostrar_aciertos, supabase/evaluaciones-aciertos.sql; sin la columna sigue a la calificación).
- Color de letra en el editor: {rojo|azul|verde|naranja|morado}texto{/color}; COLORES_TEXTO y colorear() en
  formatoTexto.js; TextoLeccion lo dibuja (TextoLeccion.css con variantes de modo oscuro).
- Lecciones en borrador (publicar/despublicar como TalentLMS): curso_lecciones.publicada
  (supabase/lecciones-publicar.sql). Ícono de ojo y pastilla "Borrador" en EditorLecciones; cargarLecciones
  filtra las despublicadas salvo { incluirNoPublicadas } (admin fuera de vista alumno); certificado-emitir,
  examen-calificar, avisos-alumnos no las cuentan; evaluacion-enviar las rechaza para alumnos.
  Pendiente: RLS (hoy un alumno técnico podría leer el contenido de una despublicada vía API).
- (27 nov, SUBIDO) Black Friday de Nursing AUTOMÁTICO (sin código; el código BLACKFRIDAY se quitó):
  AUTOMATICAS 'blackfriday26' en _promos.js hasta 2 dic 2026 23:59 (10% MXN/USD + meses sin intereses en pesos;
  porcentajePromo, habilitaMeses con la automática); NURSING.blackFriday + blackFridayNursing()/precioNursing(ahora)
  en src/data/nursing.js; PromoPopup.jsx (póster public/promos/black-friday-nursing.webp) en Home y Nursing.

## 25. (otro Claude, "Claude B") Pedidos de Jen del 29 nov — SIN subir
Ver INSTRUCCIONES-OTRO-CLAUDE.md y PENDIENTES-JEN-29NOV.md (números).
- 1: "Campus Virtual" -> "Portal HCE": sin enlaces a campus.healthcareexp.com (Navbar, Hero, Campus.jsx). La sección
  del Home (Campus.jsx) habla del Portal HCE con capturas nuevas (public/assets/componentes/portal-login.webp y
  portal-aula-celular.webp). Alumni Pass: "Portal HCE". Los comentarios del código que citan TalentLMS se dejaron.
- 34: París "Inicio: 8 de noviembre de 2027" (Experiences.jsx y Dashboard.jsx); título "Programas especializados".
  Las imágenes de Nursing/París existen y se sirven bien (200): falta una captura de Jen para ver por qué salen rotas.
- 35: USD_RATE 17.5 -> 18 en checkouts, _inscripciones, _alumni-pass, inscritos.js, páginas de inscripción,
  AlumniPass y textos de VistaCursos. scripts/verificar-alumni.mjs ajustado (USD 462 / 389).
- 36: catálogo "Cursos Virtuales". La liga de Nursing del portal a /inscripciones-ecmo-nursing: falta decidir.
- 41: correo de carrito con enlace y botón de WhatsApp (wa.me/525659271906); plantillaHce acepta `despues`.
- 8 y 16: supabase/comunicacion-notificaciones.sql (apaga la plantilla vieja de registro a admins y los correos
  al alumno que no son importantes; la campana del portal sigue).
- 11, 12, 13, 14, 30: mensajes. netlify/functions/_mensajes.js (entregarMensaje), _formatoCorreo.js,
  _brevo.enviarCorreoLote (messageVersions, tandas de 1,000). Mensajes del equipo salen como "Academia HCE",
  con copia completa por correo desde academia@healthcareexp.com; editor con formato (EditorTextoFormato) y
  lectura con TextoLeccion (src/lib/mensajeFormato.js: cada línea es párrafo). Programar envío
  (mensajes_programados, supabase/comunicacion-recordatorios.sql; lo manda notificaciones-programadas) y
  pestaña "Programados". Comunicados por grupo (grupo_id, supabase/comunicacion-mensajes-y-comunicados.sql).
- 7: pre-inscripción por correo (supabase/admin-preinscripciones.sql; curso-inscripcion guarda, portal-register
  aplica al registrarse; InscritosCurso avisa "quedaron pre-inscritos").
- 10: supabase/admin-perfiles-faltantes.sql (crea perfiles que faltan y llena nombres vacíos).
- 22: Alumnos con "Último acceso" (cuenta-admin correos-sin-confirmar devuelve ultimoAcceso); Especialidad solo
  letras y espacios en el registro.
- 27, 31, 32: Admin -> Cursos con filtro Cursos/Webinars (por nombre de categoría o título), botón "Ver catálogo
  como alumno" y campo "Dirigido a" (supabase/admin-curso-dirigido-a.sql; se ve en la tarjeta del catálogo).
- Arreglo del examen (pedido 45, del otro Claude) preparado en el índice de git SOLO con evaluacion-enviar.js,
  EvaluacionLeccion.jsx y tests/pregunta-agregada.test.js (versión mínima sobre lo publicado); falta el "sube".
- tests/editor-lecciones-guardar.test.jsx: la prueba buscaba "Lectura" y "Cerrar" y ahora hay dos de cada uno.
- Falta: 9 (métricas tipo TalentLMS) y 4 (CSS del editor de cursos en celular).
- 29 nov (tarde): Christian corrió TODOS los SQL de la sección 25 y los del otro Claude
  (certificados-requisitos.sql, evaluaciones-extras.sql). admin-perfiles-faltantes.sql dio 0/0/0: "Alumno sin
  perfil" no viene de la base. MetricasCursos ahora pide al servidor (cuenta-admin 'cuentas-por-id', service role)
  las cuentas que no vengan en la lista del panel; si ya no existen dice "Cuenta eliminada".
- 9: Métricas con filtro de grupo muestra solo los cursos del grupo (grupo_cursos), no todos los de sus alumnos.
- Trabajo del otro Claude (subagentes cortados por créditos): revisado por evidencia en código y pruebas; todo
  pasa npm run verificar (269 pruebas). Falta revisarlo en el navegador con sesión de admin.

## 26. 30 nov 2026 — Claude, SUBIDO
- Solicitudes de inscripción: inscribir() (_inscripciones.js) marca como aprobada la solicitud pendiente del
  mismo alumno y curso; cargarSolicitudesPendientes() oculta las de alumnos ya inscritos;
  supabase/solicitudes-ya-inscritos.sql limpia las viejas.
- Análisis de exámenes: tabla "Todas las actividades" (Completado, No presentado, No aprobado, Aprobado) y
  resumen en el orden de Jen (presentaron, faltan, tasa, no aprobaron, puntuación media).
- Aula: navegación "Siguiente" solo abajo; para avanzar hay que marcar la lección (sin "Seguir sin marcar").
  Portada del curso en InfoCursoAula; "Guardar todo el curso" pasó al temario.
- PDF en celular dibujado con PDF.js (pdfjs-dist 4.10.38, PdfEnPagina.jsx, carga diferida, zoom).
- CambioVista: la franja "Volver a vista de admin" queda encima de la barra de navegación móvil (antes la tapaba).

## 27. 1 dic 2026 — Claude, SUBIDO
- Alumnos → Detalle / Matrícula → "Acceso al portal" (AccesoAlumno.jsx): ver si confirmó su correo y último
  acceso; poner contraseña nueva o corregir el correo (cuenta-admin.js: acciones acceso-info / acceso-cambiar,
  confirma la cuenta y registra la acción; no toca administradores).
- "Deja tu testimonio" dentro del portal (TestimonioPortal.jsx, pestaña `testimonio` en MENU_ALUMNO y tarjeta
  en InicioAlumno): elegir entrenamiento (in situ primero), estrellas y texto -> testimonials.
  Entrada del asistente f-dejar-testimonio.
- supabase/mover-testimonio-in-situ-30nov.sql (ya corrido: id 60 -> Experiencia Docente).

## 28. 1 dic 2026 — Claude, SUBIDO
- Testimonio en el portal: textos de las opciones según Jen ("Entrenamientos Hospitalarios In Situ" con ECMO,
  Contrapulsación y conferencias; "Webinars" en vivo u on demand; sin el ejemplo de hospitales).
- Login: el correo usa autocomplete="username" y, al entrar, guardarEnNavegador() llama a
  navigator.credentials.store(PasswordCredential) para que Chrome/Android ofrezcan guardar la contraseña.
  La sesión ya se mantiene abierta (Supabase la guarda en localStorage y la renueva sola).

## 29. 1 dic 2026 — Claude, SUBIDO
- Exámenes → Fechas → botón "Cerrar ahora" (EditorEvaluacion.cerrarAhora): guarda cierra_en = ahora y pone
  curso_lecciones.obligatoria = false, para que a quien no lo presentó no le bloquee el orden ni le baje el
  avance. El alumno que no lo presentó ve un aviso neutro ("no afecta tu avance") en vez del rojo.
- Pestaña "Examen final" del editor de cursos: ahora "Examen final (antiguo)" y solo aparece si el curso
  todavía tiene preguntas en courses.questions (para convertirlas en lección). EditorCursoPestanas recibe
  `ocultas`; prepararEditorCurso no abre esa pestaña si el curso no tiene esas preguntas.

## 30. 1 dic 2026 — Claude, SUBIDO
- Portal del alumno → "Tutoriales" (Mi cuenta; en el celular, en "Más"): TutorialesPortal.jsx con los videos
  de public/tutoriales (primer acceso + instalar como app, y dejar testimonio). En el celular usa la versión
  vertical. Para agregar otro: subir el MP4 y su portada a public/tutoriales y sumarlo a TUTORIALES.
  Entrada del asistente f-ver-tutoriales.

## 31. 1 dic 2026 — Claude, SUBIDO
- "Cambiar de cuenta" (menú lateral del alumno y del admin, y "Más" en el celular): CambiarCuenta.jsx +
  src/lib/cuentasGuardadas.js. Guarda en localStorage (hce-cuentas-guardadas, máx. 5) las sesiones de las
  cuentas que la persona agrega con su contraseña (cliente Supabase aparte, sin tocar la sesión actual). Al
  cambiar: guarda la sesión vigente con sus tokens nuevos, setSession de la otra y recarga en /login (que manda
  a /admin o /dashboard). Cerrar sesión quita esa cuenta de la lista (AuthContext.logout).
- Correo de contacto: info@healthcareexp.com -> academia@healthcareexp.com en todo el sitio (pie, FAQ, 404,
  privacidad, consentimiento, verificar certificado, chatbot, guía de uso).
- Mensajes del equipo: entregarMensaje devuelve errorCorreo (Brevo falló, falta configurar o el destinatario
  no tiene correo) y el aviso al enviar dice si salió la copia por correo o por qué no.

## 32. 1 dic 2026 — Claude, SUBIDO
- Copia por correo de los mensajes del equipo (htmlCopiaMensaje en _mensajes.js): "Hola, <nombre>:" por
  destinatario (params.SALUDO de Brevo; enviarCorreoLote acepta { email, params }), tabla De / Curso o Grupo o
  Para / Enviado (hora del centro de México) / Adjunto, botón "Ver y responder en mi portal" y cómo responder.

## 33. 1 dic 2026 — Claude, SUBIDO (SQL corridos: correo-bienvenida y respaldos-certificados)
- Consultas ocultas: src/data/consultasVisibles.js (CONSULTAS_PUBLICAS = false). Sin enlaces en menú, pie,
  fichas de programa ni preguntas frecuentes; fuera de PAGINAS (sin HTML estático ni sitemap: 15 páginas);
  /consultas y /consultas/:slug solo para admin con sesión (ConsultasBorrador en App.jsx, franja "Borrador").
- cobros-seguimiento.js: AVISO_FIN_PROMO = false (ya no sale "el precio especial termina pronto").
- avisos-alumnos.js: resumen de los lunes solo a quien entró o se inscribió en los últimos 30 días (antes 60),
  sin webinars (categoría o título con "webinar"; tampoco "te falta poco") y no a quien recibió recordatorio de
  inactividad en los últimos 7 días.
- Certificados (multiagente, 1 dic):
  - /verificar/<folio> muestra el diploma y "Descargar certificado (PDF)" (certificado-verificar.js devuelve
    `diploma` con imagen y plantilla; la página llama descargarCertificadoPdf con subirImagen: false).
  - Copia por correo al emitirse un certificado NUEVO de curso (no webinars ni admins): _correoCertificado.js,
    llamado desde crearCertificado en certificado-emitir.js; botón a /verificar/<folio>.
  - ZIP por curso o grupo en la pestaña Certificado (RespaldoCertificados.jsx; generarCertificadoPdfBlob y
    armarZipCertificados en src/lib/certificados.js; fflate). Respaldo mensual: respaldo-certificados.js (días
    1 y 2, mes anterior, bucket privado 'respaldos', correo a academia@ con enlaces firmados de 7 días) y
    respaldo-certificados-manual.js (botón "Respaldo del mes"). SQL: supabase/respaldos-certificados.sql.
- Correo de bienvenida por curso (Alumnos -> "Correo de bienvenida"): CorreoBienvenidaCurso.jsx,
  correo-bienvenida.js, _correoBienvenida.js; sale solo al inscribir si está activo (reemplaza el aviso general
  de inscripción), una vez por curso y correo. SQL: supabase/correo-bienvenida.sql. Nursing: casilla "Este es el
  curso de ECMO Nursing" + inscribirPorPago (nursing-register.js solo si Stripe confirma sesión pagada de Nursing
  y del mismo correo; cobros-seguimiento.js al acreditarse OXXO/SPEI).

## 34. 1 dic 2026 — Claude, falta subir
- Brochure interactivo como PRESENTACIÓN: public/brochure (index.html, brochure.css, brochure.js, img/),
  página estática fuera de la app en healthcareexp.com/brochure. 16 diapositivas: portada con la firma animada
  del home (capas de /assets/componentes/marca) y telón, manifiesto, quiénes somos, qué hacemos, cifras,
  Diploma de París, ECMO Nursing, ECMO SIM, in situ, facultad, fundadora, sedes, galería, Portal, aliados y
  contacto (QR a WhatsApp: img/qr-whatsapp.svg). Navegación: flechas, rueda, deslizar, índice, #n en la URL.
  El tubo de abajo se llena de sangre (venosa hasta data-oxigenador). PDF = window.print, una diapositiva por
  hoja horizontal. Textos de src/data/programas.js y seo.js: si cambian allá, cambiarlos aquí.
- 1 dic (noche): telón que se abre completo (no tapa Índice/PDF), fotos de sedes con alto según la pantalla
  y aliados sin tarjetas: logos grandes que flotan, con paralaje (data-prof) y multiply sobre fondo claro.
- PDF del brochure: public/brochure/HCE-Presentacion.pdf (16 hojas 1920x1080, capturas reales). "Descargar PDF"
  lo baja (antes window.print lo dejaba vertical, con diseño de celular y sin fondos). Si cambia el brochure:
  regenerarlo con scripts/brochure-pdf.mjs (instrucciones dentro) y revisar las JPG con DIAPOS=<carpeta>.
- Brochure: títulos sin la versión expandida de Archivo (Jen: "está como aplastado el texto"): wdth 100,
  peso 800, interlineado 1.08.

## 35. 2 dic 2026 — Claude, SUBIDO
- IA fase 1 (traducir y resumir PDF de lecciones), APAGADA hasta que exista ANTHROPIC_API_KEY en Netlify:
  _ia.js (Claude Opus 5.5, streaming, PDF en base64, fallbacks: 'default' con beta
  server-side-fallback-2026-07-01, tope mensual IA_TOPE_MENSUAL_USD = 20), ia-pdf.js (estado, permisos,
  caché y lanza la función de fondo firmada con HMAC de la llave de servicio), ia-pdf-background.js (hasta
  15 min), IaPdfLeccion.jsx en Classroom (lecciones tipo pdf). SQL: supabase/ia-pdf.sql (tabla
  ia_resultados, una fila por lección + tipo + PDF). Dependencia nueva: @anthropic-ai/sdk.
- Para encenderla: correr supabase/ia-pdf.sql, guardar ANTHROPIC_API_KEY en Netlify (y opcional
  IA_TOPE_MENSUAL_USD) y volver a publicar. Poner también el límite de gasto en console.anthropic.com.

## 36. 3 dic 2026 — Claude, SUBIDO (revisión de la web)
- "Para hospitales" -> "Entrenamiento en sitio": ruta /entrenamiento-en-sitio (301 desde /para-hospitales en
  netlify.toml y Navigate en App.jsx), H1/texto en programas.js, SEO en seo.js, menú, pie, llms.txt, asistente.
  Cuarta tarjeta "Entrenamiento en tu equipo de ECMO" (ENTRENAMIENTO_EQUIPO en Consultas.jsx, va a WhatsApp).
- Sin "sin compromiso" ni la etiqueta "Equipo académico HCE"; BandaFinal acepta `texto` y su título ya no va
  en mayúsculas. Cierre de entrenamiento en sitio: "Recibe una propuesta para entrenar a tu equipo".
- DEFINICION_HCE más amplia (público e instituciones) en programas.js, llms.txt y la FAQ "¿Qué es HCE?".
- ECMO SIM en celular (EcmoSim.css): logo del hero completo, cifras sin desbordar (columnas minmax(0,1fr)),
  espacios y títulos ajustados; sin scroll horizontal de 320 a 768 px.
- Testimonios con nombre real: supabase/testimonios-nombres.sql (función security definer
  testimonios_publicos: nombre, país, profesión y especialidad; sin correo ni ids) + src/lib/testimonios.js
  con respaldo a la lectura de antes; "Alumno de HCE" si el perfil no tiene nombre. El paso 2 del SQL
  (quitar la lectura pública de testimonials) va comentado: correrlo solo después de publicar.
- Testimonios: también el hospital o institución (profiles.institucion) en testimonios_publicos; el SQL hace
  drop function antes de crearla porque cambió lo que devuelve.
- 3 dic: testimonios también con foto de perfil (autor_foto en testimonios_publicos, solo https; Jen la pidió
  pública). SUBIDO; volver a correr supabase/testimonios-nombres.sql.

## 37. 4 dic 2026 — Claude, SUBIDO
- Código de grupos de Nursing: GRUPONURSING (20% sobre el curso, MXN y USD, sin vencimiento, sin meses sin
  intereses) en CODIGOS de _promos.js y en applyPromo de InscripcionesNursing.jsx. tests/codigo-grupo-nursing.

## 38. 5 dic 2026 — Claude, SUBIDO (URGENTE)
- Curso 3 (Entrenamiento Introductorio, Bolivia) tenía regla_finalizacion = 'examen_final' sin preguntas del
  examen antiguo: el aula mostraba "Examen final" con candado y "Tomar examen final" en vez de "Obtener mi
  certificado" (cursoTerminado devolvía false). reglasEfectivas() en src/lib/reglas.js trata esa regla como
  'lecciones' cuando no hay preguntas; Classroom.jsx ya no muestra el examen antiguo vacío. El servidor ya
  ignoraba el examen antiguo sin preguntas. tests/regla-examen-final-vacio.test.js.

## 39. 5 dic 2026 — Claude (multiagente), SUBIDO
- Escala 0 a 10 (tipo escala10): EscalaDiez.jsx, editor, alumno, vista previa, servidor (0..10, no califica),
  análisis con promedio y NPS (calcularNps en analisisEvaluacion.js). SQL: supabase/escala-0-10.sql (amplía el
  check de evaluacion_preguntas.tipo; evaluaciones-mejoras.sql ya lo incluye).
- Certificado: tipografía, peso y color del nombre (NombreCertificado.jsx, certificadoTipografia.js; columnas
  courses.certificado_fuente/_color/_peso en supabase/certificado-tipografia.sql) usados en dibujarCertificado,
  aula, ZIP y /verificar. La vista previa muestra el QR de ejemplo en la esquina de Reglas. Los PNG ya emitidos
  conservan el estilo viejo (pdf_url).
- Lecciones: "Obligatoria" con texto nuevo y casilla "Requisito para el certificado" (escribe cert_examenes /
  cert_encuestas / cert_lecciones; null -> lista explícita de las obligatorias).

## 40. 5 dic 2026 — Claude, SUBIDO
- "Lo que te falta" (AvisoFaltantes.jsx + pendientesAntes en lecciones.js): en el aula, tocar una lección
  bloqueada (curso en orden), el examen final antiguo o "Tomar examen final" sin haber terminado abre una
  ventana con las lecciones obligatorias pendientes y botón para ir a cada una (antes: botón desactivado).

## 41. 5 dic 2026 — Claude, SUBIDO
- Galerías de la más nueva a la más antigua: FECHA_GALERIA en src/pages/Gallery.jsx ordena galleryData
  (la primera es la que abre); el menú (Navbar) en el mismo orden. Pendiente confirmar si Guayaquil fue
  ago 2024 (como dice la web) o ago 2025 (como dicen los archivos de las fotos y las consultas).

## 42. 9 dic 2026 — Claude, SUBIDO
- Reportes → Uso de plataforma: países agrupados con normalizarPais (México/Mexico/"México " = uno solo).
- Reportes → Certificaciones pendientes: columna "¿Qué le falta?" (EstadoCertificadoPendiente.jsx) que pide
  al servidor los faltantes reales del alumno; certificado-emitir `requisitos` acepta userId si quien pide es
  admin. Mensajes en tercera persona con enTerceraPersona (src/lib/faltantesCertificado.js).
- Aula: si el curso no tiene examen final y el alumno ya cumple, el certificado se emite solo al entrar
  (silencioso si el servidor dice que falta algo; el botón sigue).
- Métricas "¿En qué va cada alumno?": estados exclusivos; "Aprobó" pasa a "Aprobó, sin certificado" y el
  texto explica que quien se certificó cuenta solo en Certificado.

## 43. 9 dic 2026 — Claude, SUBIDO
- Métricas: "Aprobó" y la calificación ahora también salen de la última lección de examen del curso
  (examenesFinales en src/lib/metricas.js) cuando el curso no usa el examen final antiguo; antes salía 0%.
- Sesión en vivo: "Unirse a la clase" registra y manda a Zoom en un clic a quien no se registró antes,
  mientras la sala está abierta (15 min antes hasta 60 min después del fin). Al cerrar: "Reunión
  finalizada. Ya no es posible registrarse ni entrar." (SesionEnVivo.jsx, sesion-clase.js).
- Video tutorial de Zoom para Jen (pantallas de ejemplo): entregables/tutorial-zoom-portal-hce.mp4;
  proyecto HyperFrames en entregables/video-zoom (no se sube).

## 44. 9 dic 2026 — Claude, SUBIDO
- Divisiones: portada propia en el subdominio (src/pages/PortalDivision.jsx/.css). En la dirección de una
  división, "/" ya no salta a /login: muestra logo, color, bienvenida, "Iniciar sesión" y "Crear mi cuenta"
  (si registro_abierto; abre /login con ?registro=1 en la pestaña de registro). Vista previa en
  /portal-division?division=slug. Para activar cada subdominio: Netlify → Domain management → alias
  slug.healthcareexp.com, CNAME en el DNS y https://*.healthcareexp.com/** en Supabase (Redirect URLs).

## 45. 9 dic 2026 — Claude, SUBIDO
- Aula: la barra de avance de la cabecera ahora es un botón más grande (12px, % más visible y el texto
  "¿Qué me falta?"). Al tocarla abre "Llevas X% del curso" (AvisoFaltantes con icono/texto/children) con las
  lecciones obligatorias pendientes y, abajo, lo que pide el certificado según el servidor
  (RequisitosCertificadoAula.jsx → certificado-emitir `requisitos`), sin repetir lo que ya está en la lista.
  Si ya tiene certificado: "Ver mi certificado".
- El botón "Obtener mi certificado" ya no queda gris sin explicación: si falta algo, abre el mismo panel.
- Prueba: tests/que-me-falta.test.jsx.

## 46. 10 dic 2026 — Claude, SUBIDO
- Brochure (public/brochure) con la lista de cambios de la Dra. Trejo ("Brouchure Digital.docx"):
  portada sin la raya roja; manifiesto "Entrenamos equipos de alta especialidad."; Quiénes somos con foto
  nueva (Santiago 2025) y sus textos; Qué hacemos "De la teoría a la práctica clínica." con Programas
  internacionales, Simulación clínica, Capacitación en hospitales y Programas a la medida (sin Portal);
  "Entrenamientos de ECMO en toda la región" con 4 ideas en vez de cifras (.cifras-texto); Diploma de París
  con perfusionistas y Aval ELSO; Facultad movida justo después del diploma; textos nuevos de ECMO Nursing,
  ECMO SIM e in situ; Fundadora con "Formación en ECMO" (5) y "Simulación clínica" (3).
- "Dónde hemos entrenado": sin fechas, 8 sedes con bandera (entrenamiento, ciudad y país) y 6 fotos chicas
  por programa (img/sede-*.webp). Mendoza, Bolivia (CNS), San Salvador (Hospital Bloom) y Panamá (Caja de
  Seguro Social) sin fotos ni nombre exacto del entrenamiento: CONFIRMAR con Jen y agregar fotos.
- Galería con fotos 2025 (img/gal-*.webp). Portal: "Nuestro Portal Educativo", sin healthcareexp.com.
  Instituciones: "Instituciones que han confiado en nosotros", sin ECMO SIM, en el orden de Jen; logos
  recortados en img/logos/. INC, Clínica Guayaquil, CNS Bolivia y Caja de Seguro Social van con su nombre
  en texto (.logo-texto) hasta tener el logo. Contacto: "Llevamos la educación médica continua a tu hospital."
- Fotos sacadas de las galerías sin la franja de logos; a las de Santiago también se les quitó el "hce"
  blanco de arriba. HCE-Presentacion.pdf regenerado con scripts/brochure-pdf.mjs contra localhost.

## 47. 16 dic 2026 — Claude, EN REVISIÓN DE JEN (nada de código todavía)
- Brochure nuevo "HCE para instituciones" (B2B: sociedades, administrativos): por ahora solo estructura y texto
  en entregables/brochure-instituciones/HCE-para-instituciones-texto.docx (15 páginas: portada, quiénes somos,
  lo que hacemos, diseño académico, producción de contenido, webinars, congresos virtuales, portal, registro y
  pago caso CNADOT, web y difusión, proyectos, cómo trabajamos, formas de colaborar, logos, contacto).
- Clientes para logos: SMNyCT, CENATRA, ALAT, SPI, Phase in Medical, Pratico Santé.
- Referencias de Jen: PROFOT_Carta Presentación 2023_ONLINE.pdf y Lecture HCE.pdf (en Descargas; ProFot es su
  socio, se pueden usar ideas y fotos). Pendiente: respuestas de Jen (marcadas en amarillo en el docx).
- Cuando lo apruebe: montarlo como página estática igual que public/brochure (con su PDF).

## 48. 16 dic 2026 — Claude, SUBIDO
- Carrito abandonado de ECMO Nursing con el diseño de Brevo que eligió Jen (cabecera con la foto de Nursing,
  botón rojo, tarjeta de beneficios, botón de WhatsApp) y su texto ("Nursing Carrito Abandonado.docx"):
  netlify/functions/_correoCarritoNursing.js (asunto "(Nombre), estás a un solo paso de ECMO Nursing Care",
  vista previa oculta, botón a /inscripciones-ecmo-nursing con los utm de Jen, pie con www.healthcareexp.com
  bien escrito, en celular el texto de la cabecera ya no queda debajo del logo).
- cobros-seguimiento: Nursing usa ese correo con el nombre real del alumno (el rechazo de tarjeta sigue con el
  correo general). El carrito de TODOS los programas sale ahora 8 h después del último intento de pago (antes
  1 h): ESPERA_CARRITO; si vuelve a intentar, cuentan las 8 h desde el intento nuevo. Con la tarea cada 15 min
  llega entre 8 h y 8 h 15; sigue la ventana de 72 h y una vez por persona y programa cada 7 días
  (cobros_avisos). El resumen al equipo también llega a las 8 h.
- El texto promete "20% de descuento + 3 meses sin intereses": subir junto con (o después de) el 20%
  automático y los MSI en la página/checkout de Nursing.
- Para Brevo: `node scripts/correo-carrito-nursing.mjs` genera
  entregables/correos/nursing-carrito-abandonado-brevo.html (con {{ contact.FIRSTNAME }}); asunto, vista previa
  y cómo pegarlo en nursing-carrito-abandonado-LEEME.txt; vistas vista-escritorio.png y vista-celular.png.
  Si se activa también en Brevo para la lista #10, la persona recibiría dos correos iguales.
- Pruebas: tests/cobros-seguimiento.test.js (8 h, intento nuevo, diseño de Nursing, rechazo en Nursing).

## 49. 16 dic 2026 — Claude, SUBIDO
- Brochure nuevo para instituciones (B2B: sociedades, administrativos) como página estática igual que /brochure:
  public/brochure-instituciones/ (index.html, instituciones.css, img/, HCE-Instituciones.pdf), en
  healthcareexp.com/brochure-instituciones. Usa /brochure/brochure.css y /brochure/brochure.js. 17 diapositivas:
  portada, manifiesto, quiénes somos, cifras (las de la sección Impacto de la página principal + 8 sedes), lo que
  hacemos, diseño académico, producción de contenido (vitrina de formatos), galería de producción, webinars,
  congresos, portal (con captura de /portal-division), caso CNADOT (capturas reales; registro y pago tomados de una
  copia local temporal con REGISTRO_ABIERTO=true, ya borrada), web y difusión, cómo trabajamos, formas de colaborar,
  logos (SMNyCT, CENATRA, ALAT, SPI, Phase in Medical en texto, Prático Santé) y contacto.
- brochure.js: las vitrinas ahora funcionan por separado (puede haber varias en una página) y data-imprimir puede
  indicar el PDF de cada brochure (vacío = /brochure/HCE-Presentacion.pdf, el de siempre).
- Fotos de producción sacadas de los PDF de ProFot ("PROFOT_Carta Presentación 2023_ONLINE.pdf" y "Lecture HCE.pdf"),
  sin marcas comerciales ni playeras de ProFot; no se menciona a ProFot. Confirmar con Jen.
- El docx de estructura (entregables/brochure-instituciones/HCE-para-instituciones-texto.docx, sección 47) queda
  como referencia; Christian pidió hacerlo directo como página.
- PDF: PUPPETEER_CORE=... node scripts/brochure-pdf.mjs <url>/brochure-instituciones/index.html
  public/brochure-instituciones/HCE-Instituciones.pdf 17

## 50. 16 dic 2026 — Claude, SUBIDO
- ECMO Nursing con 20% AUTOMÁTICO para todos + 3 meses sin intereses con tarjeta en pesos (Dra. Trejo: "en la web a
  todos por ahora"; lo promete el correo de carrito abandonado de la sección 48). $4,000 MXN / USD 200 en lugar de
  $5,000 / USD 250. Vigencia 16 dic 2026 – 21 feb 2027 (un día antes del inicio): promoción 'nursingdic26' /
  'NURSING20MSI' en netlify/functions/_promos.js (cobra) y NURSING.diciembre en src/data/nursing.js (pinta; las
  fechas deben coincidir). Para quitarlo antes: cambiar la fecha "hasta" en los dos.
- src/data/nursing.js: promoNursing() (Black Friday o el 20%, con sus textos) y descuentoNursing(); la página de
  inscripción usa promoNursing para la insignia y la nota. Un código (GRUPONURSING) se calcula sobre el precio regular
  y no se suma al automático (gana el más bajo, igual que el servidor).
- public/llms.txt actualizado con el precio con descuento. Pruebas: tests/nursing-descuento-dic.test.js.

## 51. 16 dic 2026 — Claude, SUBIDO
- Carrito abandonado: el correo del portal ahora sale a las 5 h (antes 8 h) en todos los programas
  (ESPERA_CARRITO en cobros-seguimiento.js; pruebas ajustadas). El correo de Nursing también se pega en Brevo
  (entregables/correos/nursing-carrito-abandonado-brevo.html) con su propio tiempo, más tarde, para que no lleguen juntos.

## 52. 16 dic 2026 — Claude, SUBIDO
- Pedido de la Dra. Trejo (audio): una sola liga con el logo y 3 universos, cada uno abre su brochure, y un tercer
  brochure corto de cómo se desarrolla un curso desde cero.
- public/universos (healthcareexp.com/universos): el logo se arma, sube y aparecen los 3 universos. Cada uno abre su
  brochure en #2 (el logo ya se vio). /universos/#ver entra sin la animación; ahí lleva el botón "Universos" que se
  agregó arriba en los tres brochures.
- public/brochure-curso (healthcareexp.com/brochure-curso): 12 diapositivas, ocho pasos (programa, docentes, avales,
  modalidad, portal, en vivo, inscripciones y cobro, imagen y difusión), áreas y contacto. Usa brochure.css,
  brochure.js e instituciones.css; lo propio en curso.css. Nuevo en brochure.js: data-ir="N" lleva a la diapositiva N.
- PDF: HCE-Tu-curso-desde-cero.pdf (scripts/brochure-pdf.mjs, 12). Vite en local no abre /brochure-curso/ sin
  index.html (da 404 de la app); servir public con `python -m http.server` para probarlo como en Netlify.
- Por confirmar con la Dra. Trejo: 300 alumnos por curso, +15,000 contactos, y qué incluye la parte de IA.

## 53. 16 dic 2026 — Claude, SUBIDO
- Brochure de instituciones, galería "En foro o a distancia": se quitó streaming-control.webp (se leían pantallas de un
  canal deportivo) y va mesa-control.webp, recorte de foro-control. El PDF no cambia: esa hoja muestra la primera foto.

## 54. 17 dic 2026 — Claude, SUBIDO
- Correcciones de la Dra. Trejo (CORRECCIONES.docx y WhatsApp). Universos con nombre, orden y color nuevos:
  Soluciones In-House (azul, /brochure-instituciones), Experiencias Académicas a la Medida (verde, /brochure-curso) y
  Experiencias HCE (naranja, /brochure). Las direcciones no cambian. Imagen del verde: public/universos/portal.webp.
- /brochure-curso rehecho con sus textos: 19 diapositivas (idea, tipos y modalidad, los 10 servicios en secuencia, una
  por servicio, cifras, línea del tiempo, cursos e instituciones, áreas y contacto). PDF HCE-Experiencias-Academicas.pdf.
- /brochure-instituciones queda SOLO con eventos y contenidos: 9 diapositivas. PDF HCE-Soluciones-In-House.pdf. No
  mezclar ahí lo académico. Ella manda más correcciones de este.
- Color por brochure: variables --profundo, --venosa, --arterial, --arterial-2, --arterial-suave, --brillo y
  --fondo-luz (azul en instituciones.css, verde en curso.css). brochure.js: data-acordeon (bloques que se abren).
- Capturas del portal (portal-*.webp): portal local con sesión y cursos de ejemplo, sin datos de alumnos.
- Fotos de ProFot recortadas para que no se lean marcas de clientes. Logos nuevos: cardiologia, clinica-guayaquil y
  phase-in-medical (de sus sitios oficiales).
- PENDIENTE de la Dra. Trejo: correo de finanzas (va debajo del de academia; hay una nota en el HTML), confirmar
  +300 Seminarios Web (en el documento también venía +1k) y que Phase in Medical sea la empresa de phaseinmedical.com.
- La página principal y /brochure siguen con las cifras anteriores (+2,000 alumnos, 50 clases, 8 sedes).

## 55. 17 dic 2026 — Claude, SUBIDO
- /brochure-curso, diapositiva 2 ("De la idea al certificado"): imágenes 3D propias en los cuatro bloques
  (img/3d-*.webp, clase .verbo-3d en curso.css). Se modelaron con three.js solo para generar la imagen; la página no
  carga three.js. Fuente y PNG grandes en entregables/iconos-3d (fuera de git). PDF regenerado.

## 56. 17 dic 2026 — Claude, SUBIDOS LOS TRES BROCHURES (/universos se subió en la 58)
- SIN SUBIR (solo en la computadora, a petición de Christian): cambios de public/universos, public/soluciones-borrador,
  netlify/functions/cotizacion.js con su prueba y responderA en _brevo.js.
- Correcciones de la Dra. Trejo (WhatsApp del 17 dic) a los tres brochures. Desde aquí se editan los index.html directo.
- /brochure-curso: "De la idea al certificado" formal (cuatro columnas con foto y lista, sin 3D ni acordeón; se borraron
  los 3d-*.webp), programa del CNADOT en Diseño Académico, webinar en Coordinación, avales por programa (CIE: ALAT,
  SMNyCT, SOLAFIRE y CNN; CNADOT: UNAM, Facultad de Medicina y TecSalud), NeuroSono y Espirometría en Identidad, sitio
  web y registro con capturas del CNADOT (web-cnadot-*, cnadot-registro/plan/fases), solo logos y áreas en tarjetas.
- Instituciones: la MISMA lista en /brochure, /brochure-curso y /soluciones-borrador (.logos-todos): cambiar en los tres.
- Galerías (brochure.js, .galeria-menu): recuadros para elegir la foto; ya no cambian solas y el título va fuera de la
  foto. Con data-nombre en el .cuadro, el recuadro lleva texto. El índice ya no lleva numeración extra.
- Marca de agua de HCE en las fotos que no la tenían. Las fotos nuevas deben llevarla (originales: versión 567becd).
- Contacto en los tres: foto de la Dra. Trejo, WhatsApp, academia@ y finanzas@healthcareexp.com.
- /universos: abre cada brochure en ~0.4 s (antes ~3 s con red de prueba). El script de los brochures va en el <head>,
  las fotos desde la diapositiva 3 son lazy, sin telón al entrar con #2 (body.sin-telon) y hay speculationrules.
- NUEVO /soluciones-borrador (estático, noindex, sin enlaces): extracto de los tres universos con más fotos que texto y
  formulario de cotización al final de cada uno (cita virtual o presencial con ciudad). Envía a
  netlify/functions/cotizacion.js: correo a admins, academia y finanzas, con respuesta directa a quien escribe; no
  guarda en la base. Al aprobarse: pasar a /soluciones, quitar noindex y el aviso, enlazar y sumar a seo.js.
- scripts/brochure-pdf.mjs: las vitrinas salen en su primera pantalla. Tres PDF regenerados.
- PENDIENTE: número y foto de WhatsApp de la Dra. Trejo (mientras, +52 56 5927 1906 y su foto del sitio), fotos de
  Mendoza y Bolivia (Dropbox), El Salvador y Panamá; logos de AMPROS y Hospital Central en mejor calidad; confirmar que
  TecSalud sea aval (en el programa del CNADOT aparece como sede).

## 57. 17 dic 2026 — Claude, SUBIDO (menos lo de /soluciones-borrador)
- Segunda ronda de la Dra. Trejo. /brochure-curso: "De la idea al certificado" sin fotos (encabezados en verde) y
  Marketing y difusión pasa a Operamos, arriba del portal; Modalidad sin Flipped Aula (quedan 4).
- Logo del Hospital Central de Mendoza completo, redibujado de la imagen que mandó (también en /soluciones-borrador).
- /brochure, Cardiología: salen sede-inc-3 y sede-inc-6 (sede-inc-3 sigue en In-House) y entran sede-inc-7 y 8, de la
  galería INC 2024. Botón "PDF" visible en celular en los tres.
- Contacto en los tres: tarjeta de la Dra. Trejo (+52 55 3707 8393 y jenifer.trejo@healthcareexp.com) y debajo la de
  la academia (+52 56 5927 1906 y academia@healthcareexp.com), finanzas@ y la página.

## 58. 18 dic 2026 — Claude, SUBIDO (con /universos; sin /soluciones-borrador ni cotizacion.js)
- Leyenda de derechos (pedido de la Dra. Trejo): en TODAS las diapositivas de los tres brochures (.leyenda, fija abajo,
  también sale en los PDF; en celular solo "© 2026 HCE. Todos los derechos reservados."), en /universos (.derechos) y
  en el pie del sitio (Footer.jsx, año automático, con la cláusula de no reproducción).
- Marca de agua de HCE a las tres fotos que no la tenían: gal-3, jen-sim y sede-inc-2 (de /brochure/img). Las
  fotos de retrato (Dra. Trejo, Alain Combes) no la llevan.
- Al subir /universos se suben también sus cambios de velocidad (sección 56).

## 59. 18 dic 2026 — Claude, SUBIDO
- Listas de carrito de Brevo (#9 París, #10 Nursing, #11 SIM) casi vacías y sus flujos con 0 iniciados: los
  create-*-checkout lanzaban el alta a Brevo SIN esperar y Netlify congelaba la función al responder, así que la
  llamada casi nunca terminaba. Ahora esperan con tope de 4 s (_brevo.registrarCarrito); si Brevo falla, el pago
  sigue. Prueba: tests/brevo-carrito.test.js. El carrito de la plataforma (cobros-seguimiento.js) no cambia.
- Ojo: Brevo no vuelve a disparar el flujo a quien YA está en la lista (quien abandonó antes y nunca pagó se
  queda ahí). Si se quiere que reciba el correo en cada abandono, hay que sacarlo de la lista al terminar el flujo
  (paso final "remove from list" en Brevo) o desde el código.
- Revisado en Brevo (conector, solo lectura): última entrada a una lista de carrito el 21 oct; el flujo de Nursing (#4)
  espera 2 días, revisa la lista #10 y manda el diseño de Jen; reentrada permitida. Lista #12 (inscritos Nursing) en 0
  porque del 19 sep al 18 dic no hubo ningún pago de Nursing (sí 29 correos de carrito de la plataforma).

## 60. 18 dic 2026 — Claude, SUBIDO
- Leyenda de derechos más grande y legible (Dra. Trejo: "muy en la orilla", "casi no se ve"): en pantalla 11.5 px y más
  contraste, sigue debajo de los controles; en el PDF (scripts/brochure-pdf.mjs) 19 px y 34 px arriba de la orilla.
  Tres PDF regenerados.

## 61. 18 dic 2026 — Claude, SUBIDO COMO BORRADOR
- HCE Empresarial (audio de la Dra. Trejo + Christian: "interfaz nueva, entrada de cine"): dos botones junto al
  logo, "HCE" y "HCE Empresarial" (Navbar.jsx, .division-switch; en celular el logo queda solo en marca,
  /assets/componentes/hce-marca.webp, y a 320 px se oculta).
- Al picar Empresarial: telón negro que crece en círculo desde el botón y tapa todo, encabezado incluido
  (src/lib/cruceDivision.js + .telon-cruce en index.css); /empresarial lo retira cuando su entrada ya pintó. Volver
  a HCE usa el mismo telón en blanco.
- /empresarial (src/pages/Empresarial.jsx + .css, datos en src/data/empresarial.js) es OTRA interfaz: sin Navbar, sin
  Footer de HCE, sin asistente ni invitación a instalar (App.jsx, Asistentes). Oscura (referencias: Astryx, Linear y
  Raycast vía refero), Unbounded + Figtree, colores del logo solo como luz. Entrada: el logo se arma por capas desde
  la profundidad, destello recortado con la forma del logo, "EMPRESARIAL" letra por letra y la pantalla se abre como
  telón; solo al llegar con el botón o la primera vez por sesión; botón Saltar y Esc.
- Pestañas (Christian: "multitag, más llenadora, scroll solo en ciertas partes"): /empresarial/* con rutas
  internas en Empresarial.jsx; cada pestaña en src/pages/empresarial/ (Inicio, Cursos, Produccion, Nosotros,
  Contacto) y piezas comunes en comunes.jsx. En celular las pestañas bajan a una segunda fila deslizable y la
  activa se centra. Contenido sacado de los brochures (sin enlazarlos): Cursos = tipos y modalidades + los 10
  servicios en pestañas con fotos + 4 etapas; Producción = tipos de evento, 15 formatos, servicios Eventos/Contenidos,
  foro y 4 áreas; Nosotros = cifras (+15k, +1k, +300, +100, +10), áreas, sedes, 19 logos y especialidades;
  Contacto = formulario (?servicio=curso|produccion lo preselecciona) y qué sigue.
- Scroll solo en ciertos momentos y nada escondido antes de bajar: barra de avance, abanico de fotos de la portada
  que se abre, galería fija que corre de lado (≥900 px), línea del proceso, cifras que cuentan y mosaico de cada
  pestaña. Animaciones CSS nativas (scroll()/view()) dentro de @supports; con "reducir movimiento" nada se mueve.
  Sin enlaces a los brochures. SEO: las cuatro pestañas nuevas en seo.js (prioridad 0.6) y en el sitemap.
- Cotización: netlify/functions/cotizacion.js ahora recibe `servicio` (curso | produccion) en vez de `universo`;
  llega a finanzas@, academia@ y administradores, responder va a quien la pidió; límite 5 cada 10 min por IP y campo
  trampa `sitio`. tests/cotizacion.test.js actualizado. SEO: /empresarial en seo.js y sitemap.
- BORRADOR (Christian: "súbelo sin el botón, aún le falta mucho"): en Navbar.jsx `MOSTRAR_EMPRESARIAL = false`
  oculta el botón (y el logo de celular y los estilos ligados usan .hce-header--division, así que el encabezado
  de HCE queda igual que antes). /empresarial y sus pestañas funcionan por enlace directo y llevan noindex en
  seo.js (fuera del sitemap). Para publicar: poner la constante en true y quitar los dos `noindex` de empresarial.
- public/soluciones-borrador/ queda obsoleto (mandaba `universo`): no subirlo; se puede borrar.
