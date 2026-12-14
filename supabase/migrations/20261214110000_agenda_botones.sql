-- =====================================================================
-- Agenda: elegir qué botones lleva la tarjeta de cada evento — 2026-12-14
-- =====================================================================
-- Pedido del usuario: no todas las rodadas tienen enlace de inscripción, así que en /panel → Agenda
-- se elige qué botones salen en la tarjeta de la portada:
--   asistire   → solo «Asistiré» (WhatsApp a Pablo). Es lo de siempre y el valor por defecto.
--   inscribete → solo «Inscríbete» (abre el enlace de inscripción).
--   ambos      → «Asistiré» e «Inscríbete».
--   ninguno    → la tarjeta no lleva botones.
-- «Inscríbete» (solo o con «Asistiré») exige que el evento tenga su enlace de inscripción: lo revisa
-- la base, no solo el navegador.

alter table public.salidas
  add column if not exists botones text not null default 'asistire'
  check (botones in ('asistire', 'inscribete', 'ambos', 'ninguno'));

-- Hasta hoy, una salida con enlace mostraba los dos botones: se conserva así
update public.salidas set botones = 'ambos'
where enlace_inscripcion is not null and botones = 'asistire';

alter table public.salidas drop constraint if exists salidas_inscribete_con_enlace;
alter table public.salidas
  add constraint salidas_inscribete_con_enlace
  check (botones in ('asistire', 'ninguno') or enlace_inscripcion is not null);

-- El visitante lo lee (para pintar la tarjeta); los líderes lo eligen al crear o editar
grant select (botones) on public.salidas to anon, authenticated;
grant insert (botones), update (botones) on public.salidas to authenticated;
