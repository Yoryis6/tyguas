-- =====================================================================
-- Aliados y patrocinadores: logos que rotan en el pie de la portada — 2026-12-10
-- =====================================================================
-- Pedido del usuario: «encima de los derechos reservados deja un banner para subir los logos de
-- los aliados y patrocinadores que se vayan rotando como las letras de las noticias».
--   1. Tabla «aliados»: nombre, logo (en la carpeta pública «medios», subcarpeta aliados/),
--      enlace opcional a su página, orden y si se muestra o no.
--   2. El visitante solo ve los aliados activos (nombre, logo, enlace y orden).
--   3. Todos los líderes agregan, editan y ocultan aliados; solo los administradores los borran
--      (como la agenda). Cada cambio queda en registro_cambios.
--   4. La carpeta «medios» acepta ahora también la subcarpeta aliados/.
-- Requiere 20261210150000 (es_lider), 20261210190000 (es_admin) y 20261210240000 (carpeta medios).

-- ===================================================== 1) Tabla
create table public.aliados (
  id              bigint generated always as identity primary key,
  nombre          text not null check (char_length(trim(nombre)) between 2 and 80),
  logo_ruta       text not null check (logo_ruta ~ '^aliados/[a-z0-9_-]{3,80}\.(webp|jpg|jpeg|png)$'),
  enlace          text check (enlace is null or (enlace ~ '^https://[^\s<>"]{4,300}$')),
  orden           integer not null default 0 check (orden between 0 and 999),
  activo          boolean not null default true,
  creado_por      uuid references auth.users (id) on delete set null,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);

-- Supabase da todos los permisos por defecto: se quitan y se concede solo lo necesario
revoke all on public.aliados from anon, authenticated;
grant select (id, nombre, logo_ruta, enlace, orden) on public.aliados to anon;
grant select (id, nombre, logo_ruta, enlace, orden, activo, actualizado_en) on public.aliados to authenticated;
grant insert (nombre, logo_ruta, enlace, orden, activo) on public.aliados to authenticated;
grant update (nombre, logo_ruta, enlace, orden, activo) on public.aliados to authenticated;
grant delete on public.aliados to authenticated;

alter table public.aliados enable row level security;

create policy "publico ve los aliados activos" on public.aliados
  for select to anon using (activo);
create policy "con sesion ve los aliados" on public.aliados
  for select to authenticated using (activo or (select public.es_lider()));
create policy "lideres agregan aliados" on public.aliados
  for insert to authenticated with check ((select public.es_lider()));
create policy "lideres editan aliados" on public.aliados
  for update to authenticated using ((select public.es_lider())) with check ((select public.es_lider()));
create policy "administradores borran aliados" on public.aliados
  for delete to authenticated using ((select public.es_admin()));

-- Lo que pone el servidor: autor y fechas; el logo debe existir en la carpeta de archivos
create function public.aliados_al_guardar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.nombre := trim(new.nombre);
  new.enlace := nullif(trim(coalesce(new.enlace, '')), '');
  if tg_op = 'INSERT' then
    new.creado_por := auth.uid();
    new.creado_en := now();
  else
    new.creado_por := old.creado_por;
    new.creado_en := old.creado_en;
  end if;
  if (tg_op = 'INSERT' or new.logo_ruta is distinct from old.logo_ruta)
     and not exists (select 1 from storage.objects where bucket_id = 'medios' and name = new.logo_ruta) then
    raise exception 'No encontramos el logo subido. Intenta subirlo de nuevo.';
  end if;
  new.actualizado_en := now();
  return new;
end $$;

revoke all on function public.aliados_al_guardar() from public, anon, authenticated;
create trigger aliados_al_guardar before insert or update on public.aliados
  for each row execute function public.aliados_al_guardar();

-- ===================================================== 2) Registro de cambios
alter table public.registro_cambios drop constraint if exists registro_cambios_accion_check;
alter table public.registro_cambios add constraint registro_cambios_accion_check
  check (accion in ('actualizar_inscripcion', 'descargar_inscripciones', 'designar', 'quitar_rol',
                    'anular_codigo', 'rol_con_cuenta_externa', 'agenda', 'texto', 'medio', 'aliado'));

create function public.aliados_registro() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_fila public.aliados := case when tg_op = 'DELETE' then old else new end;
begin
  insert into public.registro_cambios (usuario_id, accion, registro_id, detalle)
  values (auth.uid(), 'aliado', v_fila.id, jsonb_build_object(
    'operacion', lower(tg_op), 'nombre', v_fila.nombre, 'logo', v_fila.logo_ruta, 'activo', v_fila.activo));
  return null;
end $$;

revoke all on function public.aliados_registro() from public, anon, authenticated;
create trigger aliados_registro after insert or update or delete on public.aliados
  for each row execute function public.aliados_registro();

-- ===================================================== 3) Carpeta de archivos: subcarpeta aliados/
drop policy if exists "lideres suben medios" on storage.objects;
create policy "lideres suben medios" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'medios' and (select public.es_lider())
              and (storage.foldername(name))[1] in ('secciones', 'salidas', 'aliados'));

-- ===================================================== 4) Limpieza general (se puede repetir)
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;
