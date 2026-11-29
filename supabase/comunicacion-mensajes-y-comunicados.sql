-- ============================================================================
-- Mensajes a nombre de "Academia HCE" y comunicados por grupo
-- (pedidos 14 y 30 de Jen, 29 nov 2026).
--
-- Supabase -> SQL Editor (proyecto mxpxvtklkyvonbhqjdmq) -> pegar todo -> Run.
-- Se puede correr varias veces.
-- ============================================================================

-- 1. Los mensajes que ya mandó el equipo salían como "Nombre (HCE)". Desde
--    ahora el sitio los guarda como "Academia HCE"; esto cambia los anteriores.
update public.mensajes
set remitente_nombre = 'Academia HCE'
where remitente_nombre like '% (HCE)';

-- 2. Comunicados para un grupo: si grupo_id tiene valor, solo lo ven los
--    alumnos de ese grupo. Vacío = todos (como hasta ahora).
alter table public.comunicados
  add column if not exists grupo_id bigint references public.grupos(id) on delete cascade;

-- ¿La persona que consulta es del grupo? (security definer: no depende de los
-- permisos de grupo_miembros para el alumno).
create or replace function public.es_de_grupo(g bigint)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.grupo_miembros where grupo_id = g and user_id = auth.uid());
$$;

drop policy if exists "comunicados: leer vigentes" on public.comunicados;
create policy "comunicados: leer vigentes" on public.comunicados
  for select using (
    public.es_admin()
    or (
      activo
      and (desde is null or desde <= now())
      and (hasta is null or hasta >= now())
      and (tipo = 'externo' or auth.uid() is not null)
      and (grupo_id is null or public.es_de_grupo(grupo_id))
    )
  );

-- Que PostgREST vea la columna nueva sin esperar.
notify pgrst, 'reload schema';
