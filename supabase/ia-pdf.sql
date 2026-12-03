-- IA, fase 1 (aprobada por la Dra. Trejo el 29 nov 2026): "Traducir al español"
-- y "Ver resumen" en las lecciones con PDF. Cada resultado se genera UNA sola
-- vez por PDF y se guarda aquí; los demás alumnos lo leen sin volver a pagar.
-- Si cambian el PDF de la lección (otra ruta), se genera de nuevo.
--
-- Solo la usan las funciones de Netlify (ia-pdf.js e ia-pdf-background.js)
-- con la llave de servicio: no lleva políticas para alumnos ni para la llave
-- pública. Se puede correr más de una vez.

create table if not exists public.ia_resultados (
  id bigserial primary key,
  leccion_id bigint not null references public.curso_lecciones(id) on delete cascade,
  tipo text not null check (tipo in ('traduccion', 'resumen')),
  archivo_path text not null,
  estado text not null default 'procesando' check (estado in ('procesando', 'listo', 'error')),
  contenido text,
  error text,
  modelo text,
  tokens_entrada integer,
  tokens_salida integer,
  costo_usd numeric(10, 4),
  pedido_por uuid references auth.users(id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (leccion_id, tipo, archivo_path)
);

create index if not exists ia_resultados_mes on public.ia_resultados (creado_en);

alter table public.ia_resultados enable row level security;

notify pgrst, 'reload schema';
