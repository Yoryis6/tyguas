-- =====================================================================
-- Agenda de salidas editable desde el panel — 2026-12-10
-- =====================================================================
-- Etapa 1 del contenido editable (decisión del usuario, 2026-12-10). Antes la agenda salía de
-- public/data/salidas.json y para cambiarla había que tocar el código. Ahora:
--   * Cualquier líder activo (asistente o más) crea y edita salidas desde /panel → Agenda.
--   * Solo los administradores (administrador, principal, root) las borran; los demás las
--     cancelan (estado «cancelada»), así queda el historial.
--   * El público (portada y contador) ve solo las salidas «publicada» y «cancelada», nunca
--     los borradores, y solo las columnas públicas (sin quién la creó).
--   * Fechas de creación, autor y fecha de cambio los pone el servidor.
--   * Cada creación, cambio o borrado queda en registro_cambios.
-- Privacidad (regla 4): el punto de encuentro es un lugar público; nunca direcciones de
-- residencia ni ubicación en vivo. El panel lo recuerda al llenar el formulario.
-- Requiere 20261210150000 (es_lider), 20261210170000 (registro_cambios) y 20261210190000 (es_admin).

-- ===================================================== 1) Tabla
create table public.salidas (
  id               bigint generated always as identity primary key,
  titulo           text not null check (char_length(trim(titulo)) between 3 and 120),
  fecha            timestamptz not null,
  punto_encuentro  text check (punto_encuentro is null or char_length(punto_encuentro) <= 160),
  nivel            text check (nivel is null or nivel in ('basico', 'intermedio', 'avanzado', 'todos')),
  distancia_km     numeric(5, 1) check (distancia_km is null or (distancia_km > 0 and distancia_km <= 500)),
  lider            text check (lider is null or char_length(lider) <= 80),
  descripcion      text check (descripcion is null or char_length(descripcion) <= 1000),
  estado           text not null default 'publicada' check (estado in ('borrador', 'publicada', 'cancelada')),
  creada_por       uuid default auth.uid() references auth.users (id) on delete set null,
  creada_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now()
);

create index salidas_fecha on public.salidas (fecha);

-- ===================================================== 2) Permisos (nada por defecto)
revoke all on public.salidas from anon, authenticated;

-- Lectura: solo columnas públicas (creada_por no sale por la API)
grant select (id, titulo, fecha, punto_encuentro, nivel, distancia_km, lider, descripcion, estado, actualizado_en)
  on public.salidas to anon, authenticated;
-- Escritura: solo lo que se llena en el formulario; lo demás lo pone el servidor
grant insert (titulo, fecha, punto_encuentro, nivel, distancia_km, lider, descripcion, estado)
  on public.salidas to authenticated;
grant update (titulo, fecha, punto_encuentro, nivel, distancia_km, lider, descripcion, estado)
  on public.salidas to authenticated;
grant delete on public.salidas to authenticated;

alter table public.salidas enable row level security;

-- Visitante sin sesión: solo lo publicado o cancelado (no llama funciones de líderes)
create policy "publico ve la agenda" on public.salidas
  for select to anon using (estado in ('publicada', 'cancelada'));

-- Con sesión: lo publicado o cancelado; los líderes ven también los borradores
create policy "con sesion ve la agenda" on public.salidas
  for select to authenticated using (estado in ('publicada', 'cancelada') or (select public.es_lider()));

create policy "lideres crean salidas" on public.salidas
  for insert to authenticated with check ((select public.es_lider()));

create policy "lideres editan salidas" on public.salidas
  for update to authenticated using ((select public.es_lider())) with check ((select public.es_lider()));

create policy "administradores borran salidas" on public.salidas
  for delete to authenticated using ((select public.es_admin()));

-- ===================================================== 3) Lo que pone el servidor
create function public.salidas_al_guardar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.titulo := trim(new.titulo);
  if tg_op = 'INSERT' then
    new.creada_por := auth.uid();
    new.creada_en := now();
  else
    new.creada_por := old.creada_por;
    new.creada_en := old.creada_en;
  end if;
  new.actualizado_en := now();
  return new;
end $$;

revoke all on function public.salidas_al_guardar() from public, anon, authenticated;
create trigger salidas_al_guardar before insert or update on public.salidas
  for each row execute function public.salidas_al_guardar();

-- ===================================================== 4) Registro de cambios
alter table public.registro_cambios drop constraint if exists registro_cambios_accion_check;
alter table public.registro_cambios add constraint registro_cambios_accion_check
  check (accion in ('actualizar_inscripcion', 'descargar_inscripciones', 'designar', 'quitar_rol',
                    'anular_codigo', 'rol_con_cuenta_externa', 'agenda'));

create function public.salidas_registro() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_fila public.salidas := case when tg_op = 'DELETE' then old else new end;
begin
  insert into public.registro_cambios (usuario_id, accion, registro_id, detalle)
  values (auth.uid(), 'agenda', v_fila.id, jsonb_build_object(
    'operacion', lower(tg_op), 'titulo', v_fila.titulo, 'fecha', v_fila.fecha, 'estado', v_fila.estado));
  return null;
end $$;

revoke all on function public.salidas_registro() from public, anon, authenticated;
create trigger salidas_registro after insert or update or delete on public.salidas
  for each row execute function public.salidas_registro();

-- ===================================================== 5) Limpieza general (se puede repetir)
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;
