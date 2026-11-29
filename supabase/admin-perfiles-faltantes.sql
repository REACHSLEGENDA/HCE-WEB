-- ============================================================================
-- "Alumno sin perfil" en Métricas (pedido 10 de Jen, 29 nov 2026).
--
-- Salen así las cuentas que tienen inscripciones o actividad pero no tienen
-- fila en profiles, o la tienen sin nombre. Esto:
--   1. muestra cuántas hay (para saber de qué tamaño es),
--   2. crea el perfil que falta con los datos que la persona dio al registrarse,
--   3. llena el nombre vacío con el del registro (o el correo, si no hay).
-- Las inscripciones de cuentas que ya se borraron no se tocan: se listan al
-- final para revisarlas.
--
-- Supabase -> SQL Editor (proyecto mxpxvtklkyvonbhqjdmq) -> pegar todo -> Run.
-- Se puede correr varias veces.
-- ============================================================================

-- 1. Diagnóstico (antes de corregir).
select
  (select count(*) from auth.users u where not exists (select 1 from public.profiles p where p.id = u.id)) as cuentas_sin_perfil,
  (select count(*) from public.profiles where coalesce(trim(nombre_completo), '') = '') as perfiles_sin_nombre,
  (select count(distinct i.user_id) from public.inscripciones i where not exists (select 1 from auth.users u where u.id = i.user_id)) as inscripciones_de_cuentas_borradas;

-- 2. Perfiles que faltan, con el nombre y el rol del registro.
insert into public.profiles (id, email, nombre_completo, rol)
select
  u.id,
  u.email,
  coalesce(
    nullif(trim(u.raw_user_meta_data->>'nombre_completo'), ''),
    nullif(trim(concat_ws(' ', u.raw_user_meta_data->>'nombres', u.raw_user_meta_data->>'apellidos')), ''),
    u.email
  ),
  'estudiante'
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

-- 3. Nombre y correo vacíos en perfiles que sí existen.
update public.profiles p
set nombre_completo = coalesce(
      nullif(trim(u.raw_user_meta_data->>'nombre_completo'), ''),
      nullif(trim(concat_ws(' ', u.raw_user_meta_data->>'nombres', u.raw_user_meta_data->>'apellidos')), ''),
      u.email
    ),
    email = coalesce(nullif(trim(p.email), ''), u.email)
from auth.users u
where u.id = p.id
  and (coalesce(trim(p.nombre_completo), '') = '' or coalesce(trim(p.email), '') = '');

-- 4. Inscripciones de cuentas que ya no existen (para revisar a mano).
select i.user_id, i.course_id, c.title as curso, i.created_at
from public.inscripciones i
left join public.courses c on c.id = i.course_id
where not exists (select 1 from auth.users u where u.id = i.user_id)
order by i.created_at desc;
