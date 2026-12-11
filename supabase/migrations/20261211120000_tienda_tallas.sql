-- =====================================================================
-- Tienda: rechazar tallas que no existen — 2026-12-11
-- =====================================================================
-- Lo detectó supabase/tests/permisos.sql (pruebas «NO se acepta una talla que no existe» y
-- «Agregar, cambiar y borrar productos quedó en el registro»): el disparador de
-- 20261211100000_tienda.sql ordenaba las tallas quitando en silencio las que no están en la
-- lista, así que una talla inventada (por ejemplo «<script>») no daba error y el producto se
-- guardaba. Ahora la base la rechaza con un mensaje claro, igual que el panel.
-- Solo se reemplaza la función; el disparador, la tabla y la carpeta de archivos no cambian.

create or replace function public.productos_al_guardar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_lista constant text[] := array['4', '6', '8', '10', '12', '14', '16', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'Única'];
  v_mala text;
begin
  new.nombre := trim(new.nombre);
  new.descripcion := trim(coalesce(new.descripcion, ''));
  new.foto_alt := trim(coalesce(new.foto_alt, ''));
  -- Una talla que no está en la lista se rechaza (antes se quitaba sin avisar)
  select t into v_mala from unnest(coalesce(new.tallas, '{}'::text[])) as t
   where t is null or not (t = any (v_lista)) limit 1;
  if found then
    raise exception 'La talla «%» no existe. Elige tallas de la lista.', coalesce(v_mala, '(vacía)');
  end if;
  -- Tallas sin repetir y en un orden fijo (de la más pequeña a la más grande)
  new.tallas := array(
    select t from unnest(v_lista) with ordinality as o(t, n)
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
