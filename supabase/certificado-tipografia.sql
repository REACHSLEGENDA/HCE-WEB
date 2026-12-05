-- ============================================================================
-- Tipografía del nombre del alumno en el certificado de cada curso.
-- Se elige en Admin -> Cursos -> Editar -> Certificado -> "Nombre del alumno":
--   certificado_fuente  familia tipográfica ('Georgia', 'Playfair Display',
--                       'Great Vibes', ...; la lista está en
--                       src/lib/certificadoTipografia.js)
--   certificado_color   color del nombre en hexadecimal ('#1B2B3C')
--   certificado_peso    'normal' o 'bold'
-- Vacías = como siempre (Georgia, negrita, azul marino #1B2B3C). Mientras no
-- se corra, el curso se guarda igual (posición y tamaño) y el certificado sale
-- con el estilo de siempre.
--
-- Supabase -> SQL Editor (proyecto mxpxvtklkyvonbhqjdmq) -> pegar todo -> Run.
-- Se puede correr varias veces.
-- ============================================================================

alter table public.courses add column if not exists certificado_fuente text;
alter table public.courses add column if not exists certificado_color text;
alter table public.courses add column if not exists certificado_peso text;

-- Solo valores que el portal sabe dibujar (los vacíos valen: estilo de siempre).
alter table public.courses drop constraint if exists courses_certificado_color_hex;
alter table public.courses add constraint courses_certificado_color_hex
  check (certificado_color is null or certificado_color ~ '^#[0-9A-Fa-f]{6}$');

alter table public.courses drop constraint if exists courses_certificado_peso_valido;
alter table public.courses add constraint courses_certificado_peso_valido
  check (certificado_peso is null or certificado_peso in ('normal', 'bold'));

notify pgrst, 'reload schema';
