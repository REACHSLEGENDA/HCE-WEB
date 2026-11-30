-- ============================================================================
-- Solicitudes de inscripción de alumnos que ya están inscritos (30 nov 2026).
-- Las marca como aprobadas para que dejen de salir en Alumnos. Desde ahora el
-- servidor lo hace solo al inscribir a alguien por cualquier vía.
-- Supabase -> SQL Editor (proyecto mxpxvtklkyvonbhqjdmq) -> pegar todo -> Run.
-- Se puede correr varias veces.
-- ============================================================================

update public.solicitudes_inscripcion s
   set estado = 'aprobada', resuelta_en = now()
 where s.estado = 'pendiente'
   and exists (select 1 from public.inscripciones i
               where i.user_id = s.user_id and i.course_id = s.course_id);
