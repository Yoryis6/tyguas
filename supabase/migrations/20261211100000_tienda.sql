-- =====================================================================
-- Tienda oficial de TYGUAS: catálogo de productos — 2026-12-11
-- =====================================================================
-- Pedido de Pablo Mariño (por el usuario): un apartado de la tienda oficial de TYGUAS.
-- Decisión del usuario (2026-12-11): la compra es por WhatsApp a Pablo (el sitio no cobra ni
-- guarda datos de pago, regla 8) y la tienda va en su propia página, tienda.html.
--   1. Tabla «productos»: nombre, descripción, precio en pesos (vacío = «precio por confirmar»),
--      tallas, foto (carpeta pública «medios», subcarpeta tienda/), disponibilidad, orden y si
--      se muestra o no. No guarda pedidos ni datos de compradores.
--   2. El visitante solo ve los productos visibles (sin autor ni fechas).
--   3. Todos los líderes agregan, editan y ocultan productos; solo los administradores los
--      borran (como la agenda y los aliados). Cada cambio queda en registro_cambios.
--   4. La carpeta «medios» acepta ahora también la subcarpeta tienda/.
-- Requiere 20261210150000 (es_lider), 20261210190000 (es_admin), 20261210240000 (carpeta
-- medios) y 20261210260000 (aliados: subcarpeta aliados/ y acción 'aliado').

-- ===================================================== 1) Tabla
create table public.productos (
  id              bigint generated always as identity primary key,
  nombre          text not null check (char_length(trim(nombre)) between 2 and 80),
  descripcion     text not null default '' check (char_length(descripcion) <= 600),
  categoria       text not null default 'ropa' check (categoria in ('jersey', 'ropa', 'accesorios', 'otros')),
  -- Pesos colombianos, sin decimales. Vacío: el sitio muestra «Precio por confirmar».
  precio          integer check (precio is null or precio between 0 and 99999999),
  -- Tallas que se pueden pedir; vacío si el producto no tiene talla (gorra, termo…)
  tallas          text[] not null default '{}'
                  check (tallas <@ array['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '4', '6', '8', '10', '12', '14', '16', 'Única']::text[]
                         and cardinality(tallas) <= 15),
  foto_ruta       text check (foto_ruta is null or foto_ruta ~ '^tienda/[a-z0-9_-]{3,80}\.(webp|jpg|jpeg|png)$'),
  foto_alt        text not null default '' check (char_length(foto_alt) <= 200),
  disponibilidad  text not null default 'disponible' check (disponibilidad in ('disponible', 'encargo', 'agotado')),
  orden           integer not null default 0 check (orden between 0 and 999),
  visible         boolean not null default true,
  creado_por      uuid references auth.users (id) on delete set null,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  -- Una foto siempre lleva su descripción (para quien no puede verla y para los buscadores)
  constraint productos_foto_con_descripcion check (foto_ruta is null or char_length(trim(foto_alt)) >= 5)
);

-- Supabase da todos los permisos por defecto: se quitan y se concede solo lo necesario
revoke all on public.productos from anon, authenticated;
grant select (id, nombre, descripcion, categoria, precio, tallas, foto_ruta, foto_alt, disponibilidad, orden)
  on public.productos to anon;
grant select (id, nombre, descripcion, categoria, precio, tallas, foto_ruta, foto_alt, disponibilidad, orden,
              visible, actualizado_en)
  on public.productos to authenticated;
grant insert (nombre, descripcion, categoria, precio, tallas, foto_ruta, foto_alt, disponibilidad, orden, visible)
  on public.productos to authenticated;
grant update (nombre, descripcion, categoria, precio, tallas, foto_ruta, foto_alt, disponibilidad, orden, visible)
  on public.productos to authenticated;
grant delete on public.productos to authenticated;

alter table public.productos enable row level security;

create policy "publico ve los productos visibles" on public.productos
  for select to anon using (visible);
create policy "con sesion ve los productos" on public.productos
  for select to authenticated using (visible or (select public.es_lider()));
create policy "lideres agregan productos" on public.productos
  for insert to authenticated with check ((select public.es_lider()));
create policy "lideres editan productos" on public.productos
  for update to authenticated using ((select public.es_lider())) with check ((select public.es_lider()));
create policy "administradores borran productos" on public.productos
  for delete to authenticated using ((select public.es_admin()));

-- Lo que pone el servidor: autor y fechas; la foto, si la hay, debe existir en la carpeta
create function public.productos_al_guardar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.nombre := trim(new.nombre);
  new.descripcion := trim(coalesce(new.descripcion, ''));
  new.foto_alt := trim(coalesce(new.foto_alt, ''));
  -- Tallas sin repetir y en un orden fijo (de la más pequeña a la más grande)
  new.tallas := array(
    select t from unnest(array['4', '6', '8', '10', '12', '14', '16', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'Única']::text[])
      with ordinality as o(t, n)
    where t = any (new.tallas) order by n);
  if tg_op = 'INSERT' then
    new.creado_por := auth.uid();
    new.creado_en := now();
  else
    new.creado_por := old.creado_por;
    new.creado_en := old.creado_en;
  end if;
  if new.foto_ruta is not null
     and (tg_op = 'INSERT' or new.foto_ruta is distinct from old.foto_ruta)
     and not exists (select 1 from storage.objects where bucket_id = 'medios' and name = new.foto_ruta) then
    raise exception 'No encontramos la foto subida. Intenta subirla de nuevo.';
  end if;
  new.actualizado_en := now();
  return new;
end $$;

revoke all on function public.productos_al_guardar() from public, anon, authenticated;
create trigger productos_al_guardar before insert or update on public.productos
  for each row execute function public.productos_al_guardar();

-- ===================================================== 2) Registro de cambios
alter table public.registro_cambios drop constraint if exists registro_cambios_accion_check;
alter table public.registro_cambios add constraint registro_cambios_accion_check
  check (accion in ('actualizar_inscripcion', 'descargar_inscripciones', 'designar', 'quitar_rol',
                    'anular_codigo', 'rol_con_cuenta_externa', 'agenda', 'texto', 'medio', 'aliado',
                    'producto'));

create function public.productos_registro() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_fila public.productos := case when tg_op = 'DELETE' then old else new end;
begin
  insert into public.registro_cambios (usuario_id, accion, registro_id, detalle)
  values (auth.uid(), 'producto', v_fila.id, jsonb_build_object(
    'operacion', lower(tg_op), 'nombre', v_fila.nombre, 'precio', v_fila.precio,
    'disponibilidad', v_fila.disponibilidad, 'visible', v_fila.visible));
  return null;
end $$;

revoke all on function public.productos_registro() from public, anon, authenticated;
create trigger productos_registro after insert or update or delete on public.productos
  for each row execute function public.productos_registro();

-- ===================================================== 3) Carpeta de archivos: subcarpeta tienda/
drop policy if exists "lideres suben medios" on storage.objects;
create policy "lideres suben medios" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'medios' and (select public.es_lider())
              and (storage.foldername(name))[1] in ('secciones', 'salidas', 'aliados', 'tienda'));

-- ===================================================== 4) Limpieza general (se puede repetir)
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;
