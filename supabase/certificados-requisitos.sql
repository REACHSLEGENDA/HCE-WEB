-- ============================================================================
-- Requisitos del certificado de cada curso (Reglas -> tarjeta "Certificado"):
--   - entrega_certificado: el curso da certificado o no (diplomados
--     presenciales que no lo llevan).
--   - cert_lecciones: lecciones que hay que completar. null = como siempre
--     (las obligatorias, o el porcentaje de la regla de finalización).
--   - cert_encuestas: encuestas (lecciones) que hay que contestar.
--   - cert_examenes: exámenes de lección que cuentan para el certificado.
--   - cert_promedio_min: calificación mínima en esos exámenes. null = basta
--     con aprobar cada uno con su propio mínimo.
--   - cert_promedio_modo: 'promedio' (el promedio de los elegidos) o
--     'cada_uno' (el mínimo en cada examen).
--   - cert_examen_final: si el curso tiene examen final heredado (pestaña
--     "Examen final"), pedir que se apruebe. true = como siempre.
--   - cert_video_min: porcentaje del video que hay que ver (webinars).
--     null = como siempre (curso de un solo video: 90%).
--   - cert_qr_posicion: esquina del PDF donde va el QR de verificación.
--
-- Los valores por defecto repiten EXACTAMENTE lo de antes: mientras nadie
-- cambie la tarjeta, todos los cursos (también el VV Summit con su examen
-- final) se comportan igual. Sin correr esto, el sitio funciona como antes.
--
-- Supabase -> SQL Editor (proyecto mxpxvtklkyvonbhqjdmq) -> pegar todo -> Run.
-- Es idempotente y solo agrega. Requiere lms-reglas.sql.
-- ============================================================================

alter table public.curso_reglas add column if not exists entrega_certificado boolean not null default true;
alter table public.curso_reglas add column if not exists cert_lecciones jsonb;
alter table public.curso_reglas add column if not exists cert_encuestas jsonb not null default '[]'::jsonb;
alter table public.curso_reglas add column if not exists cert_examenes jsonb not null default '[]'::jsonb;
alter table public.curso_reglas add column if not exists cert_promedio_min integer;
alter table public.curso_reglas add column if not exists cert_promedio_modo text not null default 'promedio';
alter table public.curso_reglas add column if not exists cert_examen_final boolean not null default true;
alter table public.curso_reglas add column if not exists cert_video_min integer;
alter table public.curso_reglas add column if not exists cert_qr_posicion text not null default 'abajo-derecha';

alter table public.curso_reglas drop constraint if exists curso_reglas_cert_listas_check;
alter table public.curso_reglas
  add constraint curso_reglas_cert_listas_check check (
    (cert_lecciones is null or jsonb_typeof(cert_lecciones) = 'array')
    and jsonb_typeof(cert_encuestas) = 'array'
    and jsonb_typeof(cert_examenes) = 'array'
  );

alter table public.curso_reglas drop constraint if exists curso_reglas_cert_promedio_check;
alter table public.curso_reglas
  add constraint curso_reglas_cert_promedio_check check (cert_promedio_min is null or cert_promedio_min between 1 and 100);

alter table public.curso_reglas drop constraint if exists curso_reglas_cert_modo_check;
alter table public.curso_reglas
  add constraint curso_reglas_cert_modo_check check (cert_promedio_modo in ('promedio', 'cada_uno'));

alter table public.curso_reglas drop constraint if exists curso_reglas_cert_video_check;
alter table public.curso_reglas
  add constraint curso_reglas_cert_video_check check (cert_video_min is null or cert_video_min between 1 and 100);

alter table public.curso_reglas drop constraint if exists curso_reglas_cert_qr_check;
alter table public.curso_reglas
  add constraint curso_reglas_cert_qr_check
  check (cert_qr_posicion in ('abajo-derecha', 'abajo-izquierda', 'arriba-derecha', 'arriba-izquierda'));

-- Que PostgREST vea las columnas nuevas sin esperar.
notify pgrst, 'reload schema';
