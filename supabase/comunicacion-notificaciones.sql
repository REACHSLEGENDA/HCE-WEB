-- ============================================================================
-- Notificaciones por correo: menos correos al alumno y un solo aviso al admin
-- por cada registro (pedidos 8 y 16 de Jen, 29 nov 2026).
--
-- Supabase -> SQL Editor (proyecto mxpxvtklkyvonbhqjdmq) -> pegar todo -> Run.
-- Se puede correr varias veces. No borra nada: solo pone activo = false, y
-- cada una se vuelve a encender desde Admin -> Notificaciones.
--
-- Apagar una notificación solo detiene el CORREO. El aviso dentro del portal
-- (la campana) se sigue guardando igual.
-- ============================================================================

-- 1. Registro nuevo: al admin le llegaban dos correos. El que se queda es el
--    que manda el sitio directo ("Nueva cuenta en el portal", con nombre,
--    correo, institución y país). Se apaga la plantilla vieja "Nueva cuenta por
--    activar", que decía que los cursos quedan cerrados (ya no es así).
update public.notificaciones
set activo = false, actualizado_en = now()
where evento = 'registro_nuevo'
  and destinatario = 'admins'
  and activo = true;

-- 2. Correos al alumno que se apagan para no saturarlo. Se quedan encendidos:
--      cuenta_activada      su cuenta ya tiene acceso
--      inscrito_curso       lo inscribieron a un curso (curso asignado)
--      curso_abierto        su curso por generación ya inició
--      sesion_recordatorio  1 hora antes de una sesión en vivo
--      mensaje_nuevo        le escribieron un mensaje en el portal
--    El recordatorio de avance por curso es el de "recordatorios-diarios"
--    (Brevo): si lleva una semana sin entrar a un curso, máximo 3 avisos por curso.
update public.notificaciones
set activo = false, actualizado_en = now()
where destinatario = 'alumno'
  and activo = true
  and evento in (
    'sesion_registro',          -- se registró a una sesión en vivo
    'sesion_recordatorio_dia',  -- 1 día antes de una sesión (ya va el de 1 hora)
    'examen_aprobado',          -- aprobó un examen (ya lo ve en el aula)
    'tarea_revisada',           -- su tarea fue revisada (le queda el aviso del portal)
    'curso_completado',         -- terminó un curso (le queda el aviso del portal)
    'comentario_respondido',    -- respondieron su pregunta (le queda el aviso del portal)
    'avance_semanal',           -- resumen de los lunes
    'curso_casi',               -- va en 80% y lleva días sin entrar
    'encuesta_curso'            -- encuesta un día después de terminar
  );

-- Cómo quedan (revisa la columna "activo").
select evento, destinatario, nombre, activo, course_id
from public.notificaciones
order by activo desc, evento, destinatario;
