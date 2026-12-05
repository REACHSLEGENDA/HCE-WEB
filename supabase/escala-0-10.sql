-- ============================================================================
-- Exámenes y encuestas: pregunta "Escala 0 a 10" (tipo NPS) (5 dic 2026).
--
-- "En una escala del 0 al 10, ¿qué tan probable es que recomiendes este curso
-- a un colega?". El alumno elige un número del 0 al 10; en el análisis se ve
-- el promedio y el NPS (% de 9 y 10 menos % de 0 a 6). No se califica.
-- En evaluacion_preguntas.opciones se guardan las etiquetas de los extremos:
-- ["Nada probable", "Totalmente probable"]. La respuesta (0 a 10) se guarda en
-- evaluacion_intentos.respuestas, como las demás.
--
-- Solo amplía el check del tipo de pregunta con 'escala10'.
-- Requiere lms-evaluaciones.sql y evaluaciones-mejoras.sql (ya corridas).
-- Supabase -> SQL Editor (proyecto mxpxvtklkyvonbhqjdmq) -> pegar todo -> Run.
-- Es idempotente: se puede correr varias veces. No borra datos.
-- Mientras no se corra, al guardar una pregunta "Escala 0 a 10" el editor
-- avisa que falta esta migración; lo demás sigue igual.
-- ============================================================================

alter table public.evaluacion_preguntas drop constraint if exists evaluacion_preguntas_tipo_check;
alter table public.evaluacion_preguntas
  add constraint evaluacion_preguntas_tipo_check
  check (tipo in ('opcion', 'multiple', 'escala', 'escala10', 'abierta', 'emparejar'));

notify pgrst, 'reload schema';
