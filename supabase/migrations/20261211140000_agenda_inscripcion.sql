-- =====================================================================
-- Agenda: enlace al formulario de inscripción de una rodada — 2026-12-11
-- =====================================================================
-- Pedido del usuario: cuando una RODADA tenga su propio formulario de inscripción (por ejemplo un
-- formulario de Google o la página del organizador), en /panel → Agenda se pega ese enlace y la
-- tarjeta de la portada muestra el botón «Inscríbete», que abre ese enlace en otra pestaña.
-- Es opcional. Solo direcciones seguras (https) y sin espacios; el largo se mide con char_length
-- (PostgreSQL no acepta repeticiones de más de 255 en una expresión). Los eventos informativos
-- no lo llevan: el servidor lo limpia, igual que el nivel, la distancia y el líder.

alter table public.salidas
  add column if not exists enlace_inscripcion text
  check (enlace_inscripcion is null
         or (char_length(enlace_inscripcion) between 12 and 500
             and enlace_inscripcion ~ '^https://[^\s<>"]+$'));

-- El visitante lo lee (para el botón de la tarjeta); los líderes lo ponen al crear o editar
grant select (enlace_inscripcion) on public.salidas to anon, authenticated;
grant insert (enlace_inscripcion), update (enlace_inscripcion) on public.salidas to authenticated;

-- Reemplaza la función de 20261211130000_agenda_tipo.sql: ahora también limpia el enlace
create or replace function public.salidas_tipo_al_guardar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.tipo = 'informativo' then
    new.nivel := null;
    new.distancia_km := null;
    new.lider := null;
    new.enlace_inscripcion := null;
  end if;
  return new;
end $$;

revoke all on function public.salidas_tipo_al_guardar() from public, anon, authenticated;
