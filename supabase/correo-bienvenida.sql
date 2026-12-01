-- ============================================================================
-- Correo de bienvenida por curso (pedido de la directora, 1 dic 2026).
--
-- Lo que antes se armaba a mano en Brevo (encabezado HCE, "Acceso al Campus
-- Virtual", fechas y sede, "¿Qué sigue para ti?", pasos para entrar al portal
-- y contacto) ahora se edita en el portal: Editar curso -> Alumnos -> Correo de
-- bienvenida. Si está activo, sale solo a cada alumno nuevo del curso (una sola
-- vez por persona y curso) y reemplaza al aviso general "Inscrito a un curso".
--
-- Supabase -> SQL Editor (proyecto mxpxvtklkyvonbhqjdmq) -> pegar todo -> Run.
-- Se puede correr varias veces. Requiere endurecimiento.sql (función es_admin).
-- Mientras no se corra, el panel avisa que falta y nada cambia al inscribir.
-- ============================================================================

create table if not exists public.correos_bienvenida (
  course_id bigint primary key references public.courses(id) on delete cascade,
  -- Apagado: solo se manda a mano desde la lista de inscritos.
  activo boolean not null default false,
  asunto text,
  -- Vacíos = valores por omisión (título = nombre del curso).
  titulo text,
  sede text,
  fechas text,
  -- Texto con el formato del portal (**negritas**, listas con "-", enlaces).
  mensaje text,
  pasos text,
  boton_texto text,
  -- 'nursing': quien pague ECMO Nursing en la página de inscripción queda
  -- inscrito en este curso y recibe este correo (un solo curso por programa).
  programa text,
  actualizado_en timestamptz not null default now(),
  actualizado_por uuid references auth.users(id) on delete set null
);

alter table public.correos_bienvenida add column if not exists programa text;

create unique index if not exists correos_bienvenida_programa_unico
  on public.correos_bienvenida (programa)
  where programa is not null;

-- A quién ya le llegó, para no repetirlo (una vez por correo y curso). Se
-- guarda por correo porque también se manda a quien aún no tiene cuenta.
create table if not exists public.correos_bienvenida_enviados (
  id bigserial primary key,
  course_id bigint not null references public.courses(id) on delete cascade,
  email text not null,
  user_id uuid references auth.users(id) on delete set null,
  -- 'inscripcion' (al inscribir), 'manual' (desde la lista), 'pago' (Nursing).
  origen text,
  enviado_en timestamptz not null default now(),
  unique (course_id, email)
);

create index if not exists correos_bienvenida_enviados_curso
  on public.correos_bienvenida_enviados (course_id, enviado_en desc);

-- Solo los administradores las ven y las editan; el envío lo hace el servidor.
alter table public.correos_bienvenida enable row level security;
drop policy if exists "correos bienvenida: admin" on public.correos_bienvenida;
create policy "correos bienvenida: admin" on public.correos_bienvenida
  for all using (public.es_admin()) with check (public.es_admin());

alter table public.correos_bienvenida_enviados enable row level security;
drop policy if exists "correos bienvenida enviados: admin" on public.correos_bienvenida_enviados;
create policy "correos bienvenida enviados: admin" on public.correos_bienvenida_enviados
  for select using (public.es_admin());

notify pgrst, 'reload schema';
