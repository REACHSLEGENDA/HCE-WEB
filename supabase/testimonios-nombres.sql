-- ============================================================================
-- /comunidad: los testimonios muestran el nombre real de quien los escribió.
--
-- Por qué salía "Usuario HCE · Estudiante": la página pedía el autor con un
-- join a public.profiles, pero la política de profiles solo deja leer el
-- perfil propio (o todos, al admin). Para un visitante (llave pública) el
-- join llegaba vacío y la página ponía los textos de relleno.
--
-- Solución: una función security definer que devuelve los testimonios con
-- SOLO lo que se publica de su autor: nombre completo, país, hospital o
-- institución, profesión, especialidad y foto de perfil (3 dic: la Dra. Trejo
-- pidió que el hospital y la foto sean públicos; la dirección de la foto lleva
-- el id de la cuenta, que no permite entrar a ella). No devuelve correo,
-- teléfono ni el id como campo. Solo fotos subidas (https), no las viejas en
-- base64. `es_mio` solo dice si el
-- testimonio es de quien está mirando, para que pueda borrarlo.
--
-- Se eligió la función y no copiar el nombre en cada testimonio porque así no
-- se duplican datos personales: si alguien corrige su nombre o profesión, se
-- ve corregido en todos sus testimonios, y no hay que rellenar filas viejas
-- ni tocar los tres lugares que publican testimonios (Comunidad, el portal y
-- la encuesta de satisfacción).
--
-- El front ya funciona sin esto (lee la tabla como antes). Idempotente.
-- Supabase -> SQL Editor (proyecto mxpxvtklkyvonbhqjdmq) -> pegar todo -> Run.
-- ============================================================================

-- 1) La función que lee /comunidad -------------------------------------------
-- Se borra antes porque cambió lo que devuelve (create or replace no deja).
drop function if exists public.testimonios_publicos(text[]);
create or replace function public.testimonios_publicos(p_experiencias text[] default null)
returns table (
  id text,
  experience text,
  content text,
  rating integer,
  image_url text,
  created_at timestamptz,
  autor_nombre text,
  autor_pais text,
  autor_institucion text,
  autor_profesion text,
  autor_especialidad text,
  autor_foto text,
  es_mio boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    t.id::text,
    t.experience,
    t.content,
    t.rating::integer,
    t.image_url,
    t.created_at::timestamptz,
    nullif(btrim(regexp_replace(coalesce(p.nombre_completo, ''), '\s+', ' ', 'g')), ''),
    nullif(btrim(p.pais), ''),
    nullif(btrim(p.institucion), ''),
    nullif(btrim(p.grado), ''),
    nullif(btrim(p.especialidad), ''),
    case when p.avatar_url ~ '^https://' then p.avatar_url end,
    coalesce(t.user_id = auth.uid(), false)
  from public.testimonials t
  left join public.profiles p on p.id = t.user_id
  where p_experiencias is null or t.experience = any(p_experiencias)
  order by t.created_at desc;
$$;

revoke all on function public.testimonios_publicos(text[]) from public;
grant execute on function public.testimonios_publicos(text[]) to anon, authenticated, service_role;

-- Comprobación (opcional): deben salir nombres, no vacíos.
-- select autor_nombre, autor_pais, autor_profesion, experience
-- from public.testimonios_publicos(null) limit 20;


-- 2) OPCIONAL, SOLO DESPUÉS de publicar el front nuevo -----------------------
-- Hoy cualquiera puede leer la tabla testimonials completa, incluido el
-- user_id de cada autor. Con la función de arriba la página ya no la necesita.
-- Si esto se corre ANTES de publicar el front nuevo, los visitantes verían
-- /comunidad vacío; por eso va comentado. Para aplicarlo, quita los "-- ".
--
-- drop policy if exists "Lectura pública de testimonios" on public.testimonials;
-- drop policy if exists "testimonios: leer los propios o admin" on public.testimonials;
-- create policy "testimonios: leer los propios o admin" on public.testimonials
--   for select using (auth.uid() = user_id or public.is_admin());
