-- ============================================================================
-- Exámenes y encuestas de lección: explicación por pregunta, mensajes al
-- aprobar y al no aprobar, fechas de apertura y cierre, y testimonios desde
-- la encuesta de satisfacción (29 nov 2026).
--
-- Qué hace:
--   1. evaluacion_claves.explicacion: explicación opcional de cada pregunta.
--      Va junto a la respuesta correcta porque casi siempre la revela: solo la
--      leen los administradores y el servidor (evaluacion-enviar), que se la
--      da al alumno con las mismas reglas que las respuestas correctas.
--   2. evaluacion_config.mensaje_aprobado / mensaje_reprobado: texto que ve el
--      alumno en la pantalla de resultado (por ejemplo "Las respuestas no
--      estarán visibles hasta la finalización del curso").
--   3. evaluacion_config.abre_en / cierra_en: fechas de apertura y cierre. El
--      servidor rechaza los envíos fuera de ellas.
--   4. evaluacion_preguntas.rol y evaluacion_config.testimonio_categoria: las
--      dos preguntas de "Pedir permiso para publicar como testimonio" y la
--      categoría del foro de la Comunidad donde se publica.
--
-- Es idempotente: se puede correr varias veces. No borra datos.
-- Mientras no se corra, el portal sigue funcionando sin estas opciones.
--
-- Supabase -> SQL Editor (proyecto mxpxvtklkyvonbhqjdmq) -> pegar todo -> Run
-- Requiere lms-evaluaciones.sql y evaluaciones-mejoras.sql.
-- ============================================================================

-- 1. Explicación por pregunta (solo administradores y servidor) -----------------

alter table public.evaluacion_claves
  add column if not exists explicacion text;


-- 2. Mensajes al aprobar y al no aprobar ----------------------------------------

alter table public.evaluacion_config
  add column if not exists mensaje_aprobado text;
alter table public.evaluacion_config
  add column if not exists mensaje_reprobado text;


-- 3. Fechas de apertura y cierre ------------------------------------------------

alter table public.evaluacion_config
  add column if not exists abre_en timestamptz;
alter table public.evaluacion_config
  add column if not exists cierra_en timestamptz;

alter table public.evaluacion_config drop constraint if exists evaluacion_config_fechas_check;
alter table public.evaluacion_config
  add constraint evaluacion_config_fechas_check
  check (abre_en is null or cierra_en is null or cierra_en > abre_en);


-- 4. Testimonios desde la encuesta ----------------------------------------------

alter table public.evaluacion_config
  add column if not exists testimonio_categoria text;

-- rol marca las preguntas que el servidor usa para crear el testimonio. Se
-- copia junto con la pregunta al clonar un curso, así que sigue funcionando.
alter table public.evaluacion_preguntas
  add column if not exists rol text;

alter table public.evaluacion_preguntas drop constraint if exists evaluacion_preguntas_rol_check;
alter table public.evaluacion_preguntas
  add constraint evaluacion_preguntas_rol_check
  check (rol is null or rol in ('testimonio_comentario', 'testimonio_permiso'));

-- Una de cada una por encuesta.
create unique index if not exists evaluacion_preguntas_rol_idx
  on public.evaluacion_preguntas (leccion_id, rol)
  where rol is not null;

notify pgrst, 'reload schema';
