-- =====================================================================
-- Agenda: los eventos informativos también llevan enlace de inscripción — 2026-12-14
-- =====================================================================
-- Pedido del usuario: tanto la RODADA como el EVENTO INFORMATIVO pueden tener un enlace a su
-- formulario de inscripción (o al sitio donde uno se inscribe); la tarjeta muestra «Inscríbete».
-- Reemplaza la función de 20261211140000_agenda_inscripcion.sql: el servidor ya no borra el enlace
-- en los informativos (sigue limpiando nivel, distancia y líder, que solo son de rodadas).
-- La regla del enlace (solo https, sin espacios, 12 a 500 caracteres) no cambia.

create or replace function public.salidas_tipo_al_guardar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.tipo = 'informativo' then
    new.nivel := null;
    new.distancia_km := null;
    new.lider := null;
  end if;
  return new;
end $$;

revoke all on function public.salidas_tipo_al_guardar() from public, anon, authenticated;
