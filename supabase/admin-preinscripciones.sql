-- ============================================================================
-- Pre-inscripción por correo (pedido 7 de Jen, 29 nov 2026).
--
-- Cuando el equipo pega una lista de correos en un curso (Editar curso ->
-- Alumnos -> Inscribir) y alguno todavía no tiene cuenta, el correo queda
-- guardado aquí. En cuanto esa persona se registra en el portal con ese
-- correo, queda inscrita sola en el curso y le llega el aviso de curso
-- asignado. Antes esos correos se reportaban "sin cuenta" y se perdían.
--
-- Supabase -> SQL Editor (proyecto mxpxvtklkyvonbhqjdmq) -> pegar todo -> Run.
-- Se puede correr varias veces. Mientras no se corra, la lista funciona igual
-- que antes (solo reporta quién no tiene cuenta).
-- ============================================================================

create table if not exists public.preinscripciones (
  id bigserial primary key,
  email text not null,
  course_id bigint not null references public.courses(id) on delete cascade,
  creado_por uuid references auth.users(id) on delete set null,
  creado_en timestamptz not null default now(),
  -- Se llena cuando la persona se registra y queda inscrita.
  usado_en timestamptz,
  user_id uuid references auth.users(id) on delete set null,
  unique (email, course_id)
);

create index if not exists preinscripciones_pendientes
  on public.preinscripciones (email)
  where usado_en is null;

alter table public.preinscripciones enable row level security;
drop policy if exists "preinscripciones: admin" on public.preinscripciones;
create policy "preinscripciones: admin" on public.preinscripciones
  for all using (public.es_admin()) with check (public.es_admin());

notify pgrst, 'reload schema';
