-- ============================================================================
-- Campo "Dirigido a" de cada curso (pedido 32 de Jen, 29 nov 2026).
-- Se llena en Admin -> Cursos -> Editar -> Información y se muestra en la
-- tarjeta del catálogo del alumno. Mientras no se corra, el curso se guarda
-- igual (sin este dato).
--
-- Supabase -> SQL Editor (proyecto mxpxvtklkyvonbhqjdmq) -> pegar todo -> Run.
-- Se puede correr varias veces.
-- ============================================================================

alter table public.courses add column if not exists dirigido_a text;

notify pgrst, 'reload schema';
