-- =====================================================================
-- Agenda: tipo de evento (rodada o informativo) — 2026-12-11
-- =====================================================================
-- Pedido del usuario: en /panel → Agenda se elige en una lista si la salida es una RODADA (con
-- punto de encuentro, nivel, distancia, líder y el recuadro «Equipo obligatorio» en la tarjeta) o
-- un EVENTO INFORMATIVO (sin rodada: sin nivel, distancia, líder ni equipo obligatorio). Todo lo
-- demás sigue siendo opcional; el nombre y la fecha siguen siendo obligatorios (la agenda y el
-- contador se ordenan por fecha). Las salidas que ya existen quedan como «rodada».

alter table public.salidas
  add column if not exists tipo text not null default 'rodada'
  check (tipo in ('rodada', 'informativo'));

-- El visitante lo lee (para armar la tarjeta); los líderes lo eligen al crear o editar
grant select (tipo) on public.salidas to anon, authenticated;
grant insert (tipo), update (tipo) on public.salidas to authenticated;

-- Un evento informativo no lleva datos de rodada: el servidor los limpia aunque lleguen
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
drop trigger if exists salidas_tipo_al_guardar on public.salidas;
create trigger salidas_tipo_al_guardar before insert or update on public.salidas
  for each row execute function public.salidas_tipo_al_guardar();
