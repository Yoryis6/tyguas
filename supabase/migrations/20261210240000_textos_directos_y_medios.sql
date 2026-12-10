-- =====================================================================
-- Textos sin aprobación, fotos y videos del sitio, y flyer de cada salida — 2026-12-10
-- =====================================================================
-- Decisión del usuario (2026-12-10): «quita eso de aprobar ya que ellos van a ser
-- administradores y ellos pueden editar esos textos», y que se puedan subir fotos o videos en
-- algunos apartados y un flyer o foto en cada salida.
--   1. Textos: al guardar quedan publicados de una vez (ya no hay borrador ni «publicar»).
--      Historia, misión, visión y valores (textos de identidad, regla 9) solo los cambian
--      administrador, principal o root; los demás textos, cualquier líder.
--   2. Fotos y videos de secciones (tabla medios): portada (video y foto de fondo), foto de
--      Nosotros y una foto por nivel. Cualquier líder los cambia.
--   3. Flyer o foto de cada salida (columnas nuevas en salidas).
--   4. Archivos en Supabase Storage, carpeta pública «medios»: el sitio los muestra a todos,
--      pero solo los líderes suben o borran, y nadie puede listar la carpeta.
-- Privacidad (reglas 3 y 4): el panel recuerda que las fotos de menores necesitan
-- autorización escrita de sus padres o acudientes y que quien pida no aparecer se retira.
-- Requiere 20261210150000 (es_lider), 20261210190000 (es_admin), 20261210220000 (salidas)
-- y 20261210230000 (textos).

-- ===================================================== 1) Textos: guardar = publicar
alter table public.textos add column solo_admin boolean not null default false;
update public.textos set solo_admin = true
 where clave in ('nosotros_historia', 'nosotros_mision', 'nosotros_vision', 'nosotros_valores');
update public.textos set ayuda = 'Texto de identidad: solo lo cambian los administradores.'
 where solo_admin;

drop function public.publicar_texto(text);
alter table public.textos drop column borrador, drop column borrador_por, drop column borrador_en;

create or replace function public.guardar_texto(p_clave text, p_contenido text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_t       public.textos;
  v_texto   text;
  v_linea   text;
  v_lineas  integer := 0;
begin
  if not public.es_lider() then
    raise exception 'Solo el equipo de líderes puede editar los textos del sitio.';
  end if;
  select * into v_t from public.textos where clave = p_clave;
  if not found then
    raise exception 'Ese texto no existe.';
  end if;
  if v_t.solo_admin and not public.es_admin() then
    raise exception 'El texto «%» solo lo cambian los administradores.', v_t.etiqueta;
  end if;

  -- Normaliza: saltos de línea de Windows, espacios sobrantes y líneas en blanco repetidas
  v_texto := replace(coalesce(p_contenido, ''), E'\r', '');
  v_texto := regexp_replace(v_texto, '[ \t]+\n', E'\n', 'g');
  v_texto := regexp_replace(v_texto, '\n{3,}', E'\n\n', 'g');
  v_texto := btrim(v_texto, E' \t\n');

  if v_texto = '' then
    -- Vacío = volver al texto original que trae la página
    update public.textos set publicado = null, publicado_por = auth.uid(), publicado_en = now()
     where clave = p_clave;
    insert into public.registro_cambios (usuario_id, accion, detalle)
    values (auth.uid(), 'texto', jsonb_build_object('operacion', 'original', 'clave', p_clave, 'anterior', v_t.publicado));
    return jsonb_build_object('ok', true, 'publicado', null);
  end if;

  if char_length(v_texto) > v_t.max_caracteres then
    raise exception 'El texto «%» admite máximo % caracteres y tiene %.', v_t.etiqueta, v_t.max_caracteres, char_length(v_texto);
  end if;
  if v_t.formato in ('linea', 'numero') and position(E'\n' in v_texto) > 0 then
    raise exception 'El texto «%» va en una sola línea.', v_t.etiqueta;
  end if;
  if v_t.formato = 'numero' and v_texto !~ '^[0-9]{1,6}$' then
    raise exception 'La cifra «%» debe ser solo un número, sin puntos ni letras.', v_t.etiqueta;
  end if;
  if v_t.formato = 'lista' then
    v_texto := regexp_replace(v_texto, '\n+', E'\n', 'g'); -- en una lista no hay líneas en blanco
    foreach v_linea in array string_to_array(v_texto, E'\n') loop
      v_lineas := v_lineas + 1;
      if char_length(btrim(v_linea)) > 200 then
        raise exception 'Cada punto de «%» admite máximo 200 caracteres.', v_t.etiqueta;
      end if;
    end loop;
    if v_lineas > 15 then
      raise exception '«%» admite máximo 15 puntos y tiene %.', v_t.etiqueta, v_lineas;
    end if;
  end if;

  update public.textos set publicado = v_texto, publicado_por = auth.uid(), publicado_en = now()
   where clave = p_clave;
  insert into public.registro_cambios (usuario_id, accion, detalle)
  values (auth.uid(), 'texto', jsonb_build_object(
    'operacion', 'guardar', 'clave', p_clave, 'anterior', v_t.publicado, 'nuevo', v_texto));
  return jsonb_build_object('ok', true, 'publicado', v_texto);
end $$;

create or replace function public.retirar_texto(p_clave text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_t public.textos;
begin
  if not public.es_lider() then
    raise exception 'Solo el equipo de líderes puede editar los textos del sitio.';
  end if;
  select * into v_t from public.textos where clave = p_clave;
  if not found then
    raise exception 'Ese texto no existe.';
  end if;
  if v_t.solo_admin and not public.es_admin() then
    raise exception 'El texto «%» solo lo cambian los administradores.', v_t.etiqueta;
  end if;
  update public.textos set publicado = null, publicado_por = auth.uid(), publicado_en = now()
   where clave = p_clave;
  insert into public.registro_cambios (usuario_id, accion, detalle)
  values (auth.uid(), 'texto', jsonb_build_object('operacion', 'original', 'clave', p_clave, 'anterior', v_t.publicado));
  return jsonb_build_object('ok', true);
end $$;

-- ===================================================== 2) Carpeta de archivos (Storage)
-- Pública para ver (el sitio muestra las fotos a todos); 25 MB por archivo (videos cortos);
-- solo fotos y videos. Las fotos el panel las achica a WebP antes de subirlas.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('medios', 'medios', true, 26214400,
        array['image/webp', 'image/jpeg', 'image/png', 'video/mp4', 'video/webm'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Solo líderes suben, ven el listado y borran; solo en las carpetas secciones/ y salidas/.
-- No hay política de cambio (update): cada archivo nuevo lleva un nombre nuevo.
create policy "lideres suben medios" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'medios' and (select public.es_lider())
              and (storage.foldername(name))[1] in ('secciones', 'salidas'));
create policy "lideres ven medios" on storage.objects
  for select to authenticated
  using (bucket_id = 'medios' and (select public.es_lider()));
create policy "lideres borran medios" on storage.objects
  for delete to authenticated
  using (bucket_id = 'medios' and (select public.es_lider()));

-- ===================================================== 3) Fotos y videos de las secciones
create table public.medios (
  clave           text primary key check (clave ~ '^[a-z][a-z_]{2,40}$'),
  seccion         text not null,
  etiqueta        text not null,
  tipo            text not null check (tipo in ('imagen', 'video')),
  orden           integer not null default 0,
  ayuda           text,
  ruta            text check (ruta is null or ruta ~ '^secciones/[a-z0-9_-]{3,80}\.(webp|jpg|jpeg|png|mp4|webm)$'),
  alt             text check (alt is null or char_length(alt) <= 200),
  actualizado_por uuid references auth.users (id) on delete set null,
  actualizado_en  timestamptz
);

revoke all on public.medios from anon, authenticated;
grant select (clave, ruta, alt) on public.medios to anon;
grant select on public.medios to authenticated;
alter table public.medios enable row level security;

create policy "publico ve los medios puestos" on public.medios
  for select to anon using (ruta is not null);
create policy "lideres ven los medios" on public.medios
  for select to authenticated using ((select public.es_lider()));

alter table public.registro_cambios drop constraint if exists registro_cambios_accion_check;
alter table public.registro_cambios add constraint registro_cambios_accion_check
  check (accion in ('actualizar_inscripcion', 'descargar_inscripciones', 'designar', 'quitar_rol',
                    'anular_codigo', 'rol_con_cuenta_externa', 'agenda', 'texto', 'medio'));

-- Pone en una sección un archivo que el panel ya subió a la carpeta. Devuelve la ruta anterior
-- para que el panel borre el archivo viejo.
create function public.guardar_medio(p_clave text, p_ruta text, p_alt text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_m    public.medios;
  v_alt  text := btrim(coalesce(p_alt, ''));
begin
  if not public.es_lider() then
    raise exception 'Solo el equipo de líderes puede cambiar las fotos del sitio.';
  end if;
  select * into v_m from public.medios where clave = p_clave;
  if not found then
    raise exception 'Ese espacio para foto o video no existe.';
  end if;
  if p_ruta is null or p_ruta !~ '^secciones/[a-z0-9_-]{3,80}\.(webp|jpg|jpeg|png|mp4|webm)$' then
    raise exception 'El archivo no tiene un nombre válido.';
  end if;
  if (v_m.tipo = 'video') <> (p_ruta ~ '\.(mp4|webm)$') then
    raise exception 'En «%» va %.', v_m.etiqueta, case v_m.tipo when 'video' then 'un video' else 'una foto' end;
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'medios' and name = p_ruta) then
    raise exception 'No encontramos el archivo subido. Intenta subirlo de nuevo.';
  end if;
  if v_m.tipo = 'imagen' and char_length(v_alt) < 5 then
    raise exception 'Describe la foto en pocas palabras (para quienes no pueden verla).';
  end if;
  if char_length(v_alt) > 200 then
    raise exception 'La descripción de la foto admite máximo 200 caracteres.';
  end if;
  update public.medios
     set ruta = p_ruta, alt = nullif(v_alt, ''), actualizado_por = auth.uid(), actualizado_en = now()
   where clave = p_clave;
  insert into public.registro_cambios (usuario_id, accion, detalle)
  values (auth.uid(), 'medio', jsonb_build_object('operacion', 'poner', 'clave', p_clave, 'ruta', p_ruta, 'anterior', v_m.ruta));
  return jsonb_build_object('ok', true, 'anterior', v_m.ruta);
end $$;

create function public.quitar_medio(p_clave text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_m public.medios;
begin
  if not public.es_lider() then
    raise exception 'Solo el equipo de líderes puede cambiar las fotos del sitio.';
  end if;
  select * into v_m from public.medios where clave = p_clave;
  if not found then
    raise exception 'Ese espacio para foto o video no existe.';
  end if;
  update public.medios set ruta = null, alt = null, actualizado_por = auth.uid(), actualizado_en = now()
   where clave = p_clave;
  insert into public.registro_cambios (usuario_id, accion, detalle)
  values (auth.uid(), 'medio', jsonb_build_object('operacion', 'quitar', 'clave', p_clave, 'anterior', v_m.ruta));
  return jsonb_build_object('ok', true, 'anterior', v_m.ruta);
end $$;

revoke all on function public.guardar_medio(text, text, text) from public, anon;
revoke all on function public.quitar_medio(text) from public, anon;
grant execute on function public.guardar_medio(text, text, text) to authenticated;
grant execute on function public.quitar_medio(text) to authenticated;

-- La clave es la misma del atributo data-medio en index.html
insert into public.medios (clave, seccion, etiqueta, tipo, orden, ayuda) values
  ('portada_video',          'Portada',  'Video de fondo de la portada',  'video',  10, 'Video corto (10 a 30 segundos), sin sonido, MP4 o WebM, máximo 25 MB. Se ve detrás del nombre del grupo.'),
  ('portada_foto',           'Portada',  'Foto de fondo de la portada',   'imagen', 11, 'Se ve detrás del nombre del grupo; si también hay video, es la imagen mientras el video carga.'),
  ('nosotros_foto',          'Nosotros', 'Foto de Nosotros',              'imagen', 20, 'Reemplaza la imagen del águila. Ideal: el grupo en una rodada.'),
  ('nivel_basico_foto',      'Niveles',  'Foto del nivel Básico',         'imagen', 30, 'Aparece arriba de la tarjeta del nivel.'),
  ('nivel_intermedio_foto',  'Niveles',  'Foto del nivel Intermedio',     'imagen', 31, 'Aparece arriba de la tarjeta del nivel.'),
  ('nivel_avanzado_foto',    'Niveles',  'Foto del nivel Avanzado',       'imagen', 32, 'Aparece arriba de la tarjeta del nivel.');

-- ===================================================== 4) Flyer o foto de cada salida
alter table public.salidas
  add column flyer_ruta text check (flyer_ruta is null or flyer_ruta ~ '^salidas/[a-z0-9_-]{3,80}\.(webp|jpg|jpeg|png)$'),
  add column flyer_alt  text check (flyer_alt is null or char_length(flyer_alt) <= 200);

grant select (flyer_ruta, flyer_alt) on public.salidas to anon, authenticated;
grant insert (flyer_ruta, flyer_alt), update (flyer_ruta, flyer_alt) on public.salidas to authenticated;

-- Lo que pone el servidor (se agrega: el flyer debe existir en la carpeta de archivos)
create or replace function public.salidas_al_guardar() returns trigger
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
  if new.flyer_ruta is not null
     and (tg_op = 'INSERT' or new.flyer_ruta is distinct from old.flyer_ruta)
     and not exists (select 1 from storage.objects where bucket_id = 'medios' and name = new.flyer_ruta) then
    raise exception 'No encontramos el flyer subido. Intenta subirlo de nuevo.';
  end if;
  if new.flyer_ruta is null then
    new.flyer_alt := null;
  end if;
  new.actualizado_en := now();
  return new;
end $$;

-- ===================================================== 5) Limpieza general (se puede repetir)
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;
