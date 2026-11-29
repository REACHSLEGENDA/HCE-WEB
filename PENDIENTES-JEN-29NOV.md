# Pedidos de Jen (29 nov 2026) — lista para trabajar cuando Christian diga "ya"

No empezar hasta que Christian lo indique. Se siguen agregando pedidos.

## Ya hechos y publicados (solo avisar a Jen)
- X para quitar el PDF de una lección y arrastrar otro.
- "Ver aula" reutiliza la misma pestaña del curso, en vez de abrir una nueva cada vez.
- Black Friday de Nursing automático, hasta el 2 de diciembre a las 23:59.
- Orden de las lecciones (en orden o libre): ya existe en Reglas → tarjeta "Avance".

## Decisiones ya tomadas
- IA (traducir y resumir artículos): aprobada, con Claude Opus 5.5 y tope de 20 USD al mes. Falta que Christian cree la cuenta en console.anthropic.com y guarde `ANTHROPIC_API_KEY` en Netlify.
- Nombre de la plataforma: **"Portal HCE"** en todo el sitio. Ya no se llama "Campus Virtual".

## Por hacer
1. **Campus Virtual → Portal HCE en todo el sitio.**
   - Cambiar todos los textos de "Campus Virtual" por "Portal HCE".
   - Quitar el botón que lleva al campus viejo y cualquier mención de TalentLMS.
   - La sección "Campus" del Home NO se elimina: se modifica para hablar del Portal HCE y se le agregan capturas del portal.
2. **Certificado opcional por curso.** Una opción para que el curso dé o no dé certificado. Algunos diplomados son presenciales y no lo llevan; otros, virtuales, sí.
3. **Navegación del aula.**
   - Que avanzar a la lección siguiente o anterior se vea más claro; hoy "se pierde con lo de arriba".
   - "Mis notas" y "Dudas / comentarios" solo en lecturas, artículos y lecciones; quitarlos de encuestas y exámenes.
4. **Responsive en celular.**
   - El editor del curso en el panel admin (tamaños).
   - En el aula, en celular no se ve el nombre del curso arriba.
   - Revisar en general que todo se ajuste en la app móvil.
5. **PDFs en el celular.** Que se ajusten al ancho de la pantalla y que tengan un botón de "Descargar" visible. Hoy solo aparece al abrir el PDF en otra pestaña.
6. **Guardar sin conexión.**
   - Botón al inicio del curso para guardar todo el curso, además del de cada lección.
   - En el temario, una marca que indique qué lecciones ya están disponibles sin internet.
7. **Inscripción automática por correo.** Si Jen pegó antes una lista de correos, que al registrarse el alumno le active solo el curso (pre-inscripción). También que se pueda activar rápido desde el celular.
8. **Dos correos al admin por cada registro.** Hoy llegan dos: uno viejo que dice "sus cursos quedan cerrados hasta que des acceso" (ya no es cierto) y uno nuevo. Dejar solo el nuevo.
9. **Métricas como los informes de TalentLMS.**
   - Ver por curso, por grupo y por alumno: si ya empezaron, cuánto llevan, horas dedicadas, completado, en curso, no aprobado, etc.
   - El grupo de Bolivia muestra cursos que no le tocan (VV Summit): cada grupo debe mostrar solo sus cursos.
10. **"Alumno sin perfil" en Métricas.** Hay filas sin nombre. Investigar: perfiles sin `nombre_completo` o perfiles que faltan.
11. **Recordatorios automáticos.** Programar avisos como "no has avanzado en tu curso" o "haz tu examen diagnóstico a más tardar mañana", por curso o grupo y con fecha.
12. **Mensajes con formato.** Que los mensajes del portal tengan la misma barra que las lecciones: negritas, viñetas, colores, etc.
13. **Copia de los mensajes al correo.** Que los mensajes del portal también lleguen al correo del alumno, desde academia@healthcareexp.com.
14. **Comunicados por grupo.** Poder dirigir un comunicado a un grupo específico.
15. **IA, fase 1** (cuando esté la llave): botones "Traducir al español" y "Ver resumen" en las lecciones con PDF, guardando el resultado una sola vez.

## Segunda tanda (capturas del 28–29 nov)
16. **Notificaciones automáticas.**
    - Revisar cuáles salen solas y no bombardear a los alumnos.
    - Las importantes son: cuenta activada, curso asignado y un recordatorio para avanzar en un curso específico.
    - Proponer cuáles apagar por defecto y explicárselo a Jen.
17. **Avance inconsistente.** En Editar curso → Alumnos inscritos todos salen en "0/27 · 0%", pero en Métricas algunos ya avanzaron (9%, encuestas contestadas). Unificar el cálculo.
18. **"Ver aula" sigue abriendo muchas pestañas.** Revisar todos los enlaces al aula (vista de alumno, ojo de vista previa, "Ver como alumno", etc.) y la caché vieja.
19. **Encabezado del curso en el aula, también en escritorio.**
    - El nombre del curso arriba.
    - La información del curso (descripción, duración, modalidad) hasta arriba, en una franja horizontal sobre el contenido. Hoy está en la columna de la derecha, abajo.
20. **QR en los certificados.**
    - Que el PDF descargado lleve un QR ligado al folio.
    - Al escanearlo abre la página de verificación del sitio (ya existe VerificarCertificado) y dice que es válido.
21. **Examen final de webinar / curso** (pestaña "Examen final"):
    - El texto de la pregunta no se ve completo: usar textarea.
    - Faltan intentos y preguntas y respuestas en orden aleatorio, igual que en los exámenes de lección.
    - Al alumno: instrucciones, cantidad de preguntas y % para aprobar, igual que en el examen del curso.
    - El título del curso o webinar siempre arriba.
22. **Alumnos (admin).**
    - Mostrar la fecha de la última vez que inició sesión.
    - En el registro, Especialidad solo acepta letras; nada de correos ni símbolos.
23. **Biblioteca del curso.**
    - Poder renombrar los artículos; opcionalmente, que la IA sugiera el título o acrónimo del artículo.
    - Poder abrir el archivo ahí mismo, como si fuera una lección, además de descargarlo.
24. **Certificado de webinar:** solo se descarga si vio al menos el 50% del video.
25. **Reglas para obtener el certificado** (Jen elige qué es obligatorio):
    - Quitar la pestaña "Examen final" y usar los exámenes de las lecciones, que tienen más reglas.
    - Reglas configurables: terminar las lecciones que ella elija, contestar las encuestas que elija, y sacar un promedio mínimo (ej. 70%) en los exámenes que elija.
    - Si no se cumplen, no se descarga el certificado.
    - El checklist "Cómo se termina" se adapta a esto.
26. **Encuesta de satisfacción obligatoria** para descargar el certificado (configurable).
27. **Separar Cursos y Webinars** en el panel: por tipo o categoría, solo de nombre.
28. **Encuesta de satisfacción → testimonios.** Preguntar al alumno si permite publicar su comentario y, si acepta, publicarlo solo en Comunidad, en el foro del curso o webinar.
29. **Biblioteca de evaluaciones del admin.**
    - Guardar exámenes y encuestas para clonarlos tal cual en otro curso o webinar.
    - Poder subir encuestas o exámenes ya hechos.
30. **Mensajes enviados como "Academia HCE".** Hoy dicen "Jenifer Trejo Guerra (HCE)"; deben salir como del equipo o la academia.
31. **Ver el catálogo como alumno** desde el panel, por ejemplo con un botón en Cursos.
32. **Campo "Dirigido a"** en la información del curso, además de "Requisitos".
33. **Zoom para clases en vivo.** Confirmar y explicar a Jen: ya existe la lección tipo "Sesión en vivo" con Zoom (zoom_id).
34. **Home "Programas de alta especialidad".**
    - Las imágenes de Nursing y París salen rotas.
    - París dice "Inicio: 28 de octubre, 2026"; debe decir 8 de noviembre de 2027.
    - Cambiar el título a "Programas especializados".
35. **Tipo de cambio del dólar: de 17.5 a 18** en todo el sitio. USD_RATE aparece en varios archivos: checkouts, _inscripciones y las páginas de inscripción.
36. **Catálogo del portal.**
    - "Cursos en línea" → "Cursos Virtuales".
    - Los cursos de pago del portal (Nursing) deben ligarse a la inscripción de la página web para que se inscriban igual que todos.
    - Jen quiere migrar Nursing al portal y que se vea en el catálogo para captar gente. Por ahora ella lo deja en borrador hasta que quede la integración.
37. **Reordenar las opciones de respuesta** (arrastrar) en el editor de preguntas de exámenes, encuestas y preguntas de repaso.
38. **Explicación opcional por pregunta** (como en el repaso), también en los exámenes de lecciones, cursos y webinars.
39. **Bug de colores.**
    - Naranja y azul no funcionan, y el rojo a veces sí y a veces no.
    - Revisar el texto guardado (por ejemplo `{naranja}ECMO SIM {/naranja}` dentro de párrafos con negritas) y el render en el aula y en la vista previa.
    - Además, al guardar la lección el editor se cierra solo y Jen no quiere eso: debe quedarse abierto.
40. **Lecciones PDF (artículos)** también con preguntas de repaso y campo "Fuente" con la referencia del artículo. Hoy solo existen en Lectura y Página web.
41. **Correo de carrito abandonado:** agregar un enlace directo de WhatsApp (wa.me/525659271906) en el texto y en el botón.

## Tercera tanda
42. **Zoom:** explicarle a Jen que la lección "Sesión en vivo" ya existe, con Zoom, registro y asistencia.
43. **Exámenes con fecha de apertura y cierre:** que aparezcan en el calendario del alumno y en sus recordatorios (para Nursing).
44. **Avance en 0%:** los alumnos no tocan "Marcar como completada". Las lecciones se completan solas después de un tiempo y, si el alumno intenta avanzar sin marcarla, le aparece un aviso.
45. **(HECHO 29 nov, falta subir)** Un alumno quedó bloqueado con "falta contestar la pregunta 32" porque Jen agregó una pregunta mientras él contestaba. Las preguntas agregadas después de que el alumno empezó ya no se le exigen en ese intento, y si el examen cambia le sale un aviso para recargar.
46. **Mensaje personalizado** al aprobar y al no aprobar cada examen. Ejemplo: "las respuestas no estarán visibles hasta finalizar el curso".
47. **Restablecer el intento** de un alumno en un examen o encuesta, desde el panel.
48. **Apple Pay y PayPal.** Apple Pay ya aparece solo en el cobro de Stripe. PayPal depende de que la cuenta de Stripe de México lo ofrezca; hay que revisarlo.

## Reparto (29 nov)
- **Claude A** (esta sesión, con 4 agentes): 2, 3, 4 (aula), 5, 6, 17, 18, 19, 20, 21, 23, 24, 25, 26, 28, 29, 37, 38, 39, 40, 43, 44, 45, 46, 47.
- **Claude B** (otro chat, ver `INSTRUCCIONES-OTRO-CLAUDE.md`): 1, 4 (admin), 7, 8, 9, 10, 11, 12, 13, 14, 16, 22, 27, 30, 31, 32, 34, 35, 36, 41.
- **Pendiente de la llave de Anthropic:** 15 (IA).
