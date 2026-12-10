-- =====================================================================
-- Panel de líderes: actualizar inscripciones y registro de cambios — 2026-12-10
-- =====================================================================
-- Pedido por el usuario el 2026-12-10: un panel aparte (/panel) donde los líderes actualizan
-- las inscripciones y descargan la base en Excel. Cambia la regla 7 de CLAUDE.md: los líderes
-- ya no solo leen; pueden cambiar el ESTADO de una inscripción y escribir NOTAS internas.
-- Nada más se puede cambiar (los datos que dio la persona quedan como los envió).
-- Crea:
--   1. inscripciones.notas_lider       → notas internas de los líderes.
--   2. registro_cambios                → quién hizo qué y cuándo (regla 7: registro de cambios).
--   3. actualizar_inscripcion(...)     → única forma de cambiar estado y notas; deja registro.
--   4. registrar_descarga(cantidad)    → deja registro de cada descarga del Excel.
-- Requiere la migración 20261210150000_inscripciones.sql.

-- ===================================================== 1) Notas internas
alter table public.inscripciones
  add column notas_lider text check (notas_lider is null or char_length(notas_lider) <= 1000);

-- ===================================================== 2) Registro de cambios
create table public.registro_cambios (
  id           bigint generated always as identity primary key,
  -- Lo pone el servidor: quién estaba con sesión. Si después se borra esa cuenta, el
  -- registro se conserva y queda sin autor (por eso puede quedar vacío).
  usuario_id   uuid default auth.uid() references auth.users (id) on delete set null,
  accion       text not null check (accion in ('actualizar_inscripcion', 'descargar_inscripciones')),
  registro_id  bigint,
  detalle      jsonb not null default '{}'::jsonb,
  creado_en    timestamptz not null default now()
);

create index registro_cambios_creado_en on public.registro_cambios (creado_en desc);

-- Nadie escribe directo: solo las funciones de abajo. Los líderes pueden leerlo.
revoke all on public.registro_cambios from anon, authenticated;
grant select on public.registro_cambios to authenticated;
alter table public.registro_cambios enable row level security;

create policy "lideres leen el registro" on public.registro_cambios
  for select to authenticated using ((select public.es_lider()));

-- ===================================================== 3) Actualizar una inscripción
create function public.actualizar_inscripcion(p_id bigint, p_estado text, p_notas text default null)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_antes  text;
  v_notas  text := nullif(trim(coalesce(p_notas, '')), '');
begin
  -- security definer: se valida adentro quién llama
  if not public.es_lider() then
    raise exception 'Solo los líderes pueden actualizar inscripciones.';
  end if;
  if p_estado is null or p_estado not in ('pendiente', 'aprobado', 'rechazado', 'inactivo') then
    raise exception 'Estado no válido.';
  end if;
  if char_length(v_notas) > 1000 then
    raise exception 'Las notas no pueden pasar de 1000 caracteres.';
  end if;

  select estado into v_antes from public.inscripciones where id = p_id for update;
  if not found then
    raise exception 'No encontramos esa inscripción.';
  end if;

  update public.inscripciones
     set estado = p_estado, notas_lider = v_notas, actualizada_en = now()
   where id = p_id;

  insert into public.registro_cambios (usuario_id, accion, registro_id, detalle)
  values (auth.uid(), 'actualizar_inscripcion', p_id,
          jsonb_build_object('estado_antes', v_antes, 'estado_despues', p_estado,
                             'con_notas', v_notas is not null));

  return jsonb_build_object('ok', true, 'estado', p_estado, 'actualizada_en', now());
end $$;

revoke all on function public.actualizar_inscripcion(bigint, text, text) from public, anon;
grant execute on function public.actualizar_inscripcion(bigint, text, text) to authenticated;

-- ===================================================== 4) Registrar descargas del Excel
-- El archivo tiene datos de salud y de emergencia: queda constancia de quién lo descargó.
create function public.registrar_descarga(p_cantidad integer)
returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.es_lider() then
    raise exception 'Solo los líderes pueden descargar las inscripciones.';
  end if;
  insert into public.registro_cambios (usuario_id, accion, detalle)
  values (auth.uid(), 'descargar_inscripciones',
          jsonb_build_object('cantidad', greatest(coalesce(p_cantidad, 0), 0)));
end $$;

revoke all on function public.registrar_descarga(integer) from public, anon;
grant execute on function public.registrar_descarga(integer) to authenticated;

-- ===================================================== 5) Limpieza general (se puede repetir)
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;
