-- =====================================================================
-- Aliados: corrige la regla del enlace — 2026-12-10
-- =====================================================================
-- La migración 20261210260000_aliados.sql validaba el enlace con la expresión
-- '^https://[^\s<>"]{4,300}$', pero PostgreSQL no acepta repeticiones de más de 255 y daba el
-- error «invalid regular expression: invalid repetition count(s)» al guardar cualquier aliado
-- con enlace (lo detectó tests/permisos.sql). Ahora el largo se mide aparte, con char_length.
-- La migración ya aplicada no se cambia: esta la reemplaza.

alter table public.aliados drop constraint if exists aliados_enlace_check;
alter table public.aliados add constraint aliados_enlace_check
  check (enlace is null or (char_length(enlace) between 12 and 300 and enlace ~ '^https://[^\s<>"]+$'));
