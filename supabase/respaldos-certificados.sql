-- Bucket PRIVADO 'respaldos' para el respaldo mensual de certificados
-- (netlify/functions/respaldo-certificados.js).
--
-- Ahí se guardan certificados/AAAA-MM.zip (y sus partes), el índice CSV del
-- mes y el .json de avance. Solo el servidor lo usa, con la llave de
-- servicio (service_role), que no pasa por las políticas de storage.objects:
-- por eso NO se crea ninguna política. Nadie con la llave pública ni ningún
-- alumno puede listar ni leer estos archivos; la academia los descarga con el
-- enlace firmado (7 días) que llega por correo o desde el panel.
--
-- Se puede correr más de una vez.

insert into storage.buckets (id, name, public)
values ('respaldos', 'respaldos', false)
on conflict (id) do update set public = false;
