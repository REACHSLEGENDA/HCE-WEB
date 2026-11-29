-- ============================================================================
-- Recordatorios programados (pedido 11 de Jen, 29 nov 2026).
--
-- El equipo escribe un mensaje (Admin -> Mensajes -> Nuevo mensaje), elige a
-- quién (persona, grupo, inscritos de un curso o todos) y "Programar envío"
-- con fecha y hora. La tarea notificaciones-programadas (cada 10 minutos) lo
-- manda a esa hora: queda en la bandeja del alumno, le llega por correo desde
-- academia@healthcareexp.com y le aparece en la campana del portal.
--
-- Supabase -> SQL Editor (proyecto mxpxvtklkyvonbhqjdmq) -> pegar todo -> Run.
-- Se puede correr varias veces.
-- ============================================================================

create table if not exists public.mensajes_programados (
  id bigserial primary key,
  creado_por uuid not null references auth.users(id) on delete cascade,
  destino_tipo text not null check (destino_tipo in ('usuario', 'grupo', 'curso', 'todos', 'admins')),
  destino_id text,
  asunto text not null,
  cuerpo text not null,
  adjunto_path text,
  adjunto_nombre text,
  enviar_en timestamptz not null,
  -- Se llena al tomarlo para enviar (así dos ejecuciones no lo mandan doble).
  enviado_en timestamptz,
  mensaje_id bigint references public.mensajes(id) on delete set null,
  destinatarios integer,
  error text,
  cancelado boolean not null default false,
  creado_en timestamptz not null default now()
);

create index if not exists mensajes_programados_pendientes
  on public.mensajes_programados (enviar_en)
  where enviado_en is null and not cancelado;

alter table public.mensajes_programados enable row level security;
drop policy if exists "mensajes programados: admin" on public.mensajes_programados;
create policy "mensajes programados: admin" on public.mensajes_programados
  for all using (public.es_admin()) with check (public.es_admin());

notify pgrst, 'reload schema';
