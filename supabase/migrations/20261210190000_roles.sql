-- =====================================================================
-- Roles del panel y activación de cuentas con código — 2026-12-10
-- =====================================================================
-- Decisión del usuario (2026-12-10):
--   root          → cuenta de pruebas del desarrollador: todo.
--   principal     → Pablo, fundador: todo; nombra hasta 5 administradores y los asistentes.
--   administrador → todo, salvo nombrar administradores; nunca más poder que el principal.
--   asistente     → inscripciones (con salud), estados y notas, agenda, textos y fotos;
--                   NO descarga el Excel ni designa a nadie.
-- Regla general: solo se da o se quita un rol MENOR que el propio, y no se toca a nadie de
-- nivel igual o mayor. Solo puede haber un principal activo y 5 administradores.
-- Cómo se entrega un rol: la persona debe estar inscrita y APROBADA. Si ya tiene cuenta, el rol
-- se aplica de una vez. Si no, se genera un código de activación (un solo uso, 7 días) que el
-- administrador le entrega; con él la persona crea su contraseña en /panel («Activar mi cuenta»).
-- Los correos del root y del principal NO van aquí (el repositorio es público): se cargan a mano
-- en Supabase (ver supabase/LEEME.md).
-- Requiere 20261210150000_inscripciones.sql y 20261210170000_panel.sql.

-- ===================================================== 1) Roles en «lideres»
update public.lideres set rol = 'asistente' where rol = 'lider';
alter table public.lideres drop constraint if exists lideres_rol_check;
alter table public.lideres
  add constraint lideres_rol_check check (rol in ('root', 'principal', 'administrador', 'asistente')),
  alter column rol set default 'asistente',
  add column correo text check (correo is null or char_length(correo) <= 160),
  add column inscripcion_id bigint references public.inscripciones (id) on delete set null,
  add column actualizado_en timestamptz not null default now();

-- Solo un principal activo
create unique index lideres_un_principal on public.lideres (rol) where rol = 'principal' and activo;

-- Nivel de cada rol: sirve para «solo das roles menores que el tuyo»
create function public.nivel_rol(p_rol text) returns integer
language sql immutable set search_path = '' as $$
  select case p_rol when 'root' then 4 when 'principal' then 3
                    when 'administrador' then 2 when 'asistente' then 1 else 0 end;
$$;

-- Rol de quien tiene la sesión (null si no es líder activo)
create function public.mi_rol() returns text
language sql stable security definer set search_path = '' as $$
  select rol from public.lideres where usuario_id = (select auth.uid()) and activo;
$$;

create function public.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.nivel_rol(public.mi_rol()) >= 2;
$$;

revoke all on function public.nivel_rol(text) from public, anon;
revoke all on function public.mi_rol() from public, anon;
revoke all on function public.es_admin() from public, anon;
grant execute on function public.nivel_rol(text) to authenticated;
grant execute on function public.mi_rol() to authenticated;
grant execute on function public.es_admin() to authenticated;

-- Los administradores ven a todo el equipo (los demás, solo su propia fila)
create policy "admins ven el equipo" on public.lideres
  for select to authenticated using ((select public.es_admin()));

-- ===================================================== 2) Registro: acciones nuevas
alter table public.registro_cambios drop constraint if exists registro_cambios_accion_check;
alter table public.registro_cambios add constraint registro_cambios_accion_check
  check (accion in ('actualizar_inscripcion', 'descargar_inscripciones', 'designar', 'quitar_rol', 'anular_codigo'));

-- ===================================================== 3) Descargar el Excel: solo administradores
create or replace function public.registrar_descarga(p_cantidad integer)
returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.es_admin() then
    raise exception 'Solo los administradores pueden descargar las inscripciones.';
  end if;
  insert into public.registro_cambios (usuario_id, accion, detalle)
  values (auth.uid(), 'descargar_inscripciones',
          jsonb_build_object('cantidad', greatest(coalesce(p_cantidad, 0), 0)));
end $$;

-- ===================================================== 4) Códigos de activación
create table public.nombramientos (
  id              bigint generated always as identity primary key,
  inscripcion_id  bigint references public.inscripciones (id) on delete cascade,
  correo          text not null,
  nombre          text not null,
  rol             text not null check (rol in ('principal', 'administrador', 'asistente')),
  -- Solo se guarda la huella del código (sha256), nunca el código
  codigo_hash     text not null,
  expira_en       timestamptz not null,
  usado_en        timestamptz,
  anulado         boolean not null default false,
  creado_por      uuid default auth.uid() references auth.users (id) on delete set null,
  creado_en       timestamptz not null default now()
);

create index nombramientos_correo on public.nombramientos (correo);

revoke all on public.nombramientos from anon, authenticated;
-- Los administradores ven los códigos pendientes (sin la huella del código)
grant select (id, inscripcion_id, correo, nombre, rol, expira_en, usado_en, anulado, creado_en)
  on public.nombramientos to authenticated;
alter table public.nombramientos enable row level security;
create policy "admins ven los nombramientos" on public.nombramientos
  for select to authenticated using ((select public.es_admin()));

-- ===================================================== 5) Designar un rol
create function public.designar(p_inscripcion_id bigint, p_rol text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_mi       text := public.mi_rol();
  v_ins      record;
  v_usuario  uuid;
  v_actual   text;
  v_codigo   text;
  v_expira   timestamptz := now() + interval '7 days';
begin
  if public.nivel_rol(v_mi) < 2 then
    raise exception 'Solo los administradores pueden designar roles.';
  end if;
  if p_rol is null or p_rol not in ('principal', 'administrador', 'asistente') then
    raise exception 'Rol no válido.';
  end if;
  if public.nivel_rol(p_rol) >= public.nivel_rol(v_mi) then
    raise exception 'Solo puedes dar roles menores que el tuyo.';
  end if;

  select id, nombres, apellidos, correo, estado into v_ins
    from public.inscripciones where id = p_inscripcion_id;
  if not found then
    raise exception 'No encontramos esa inscripción.';
  end if;
  if v_ins.estado <> 'aprobado' then
    raise exception 'Primero aprueba la inscripción de esta persona.';
  end if;

  select id into v_usuario from auth.users where lower(email) = v_ins.correo;
  if v_usuario is not null then
    select rol into v_actual from public.lideres where usuario_id = v_usuario and activo;
    if v_actual is not null and public.nivel_rol(v_actual) >= public.nivel_rol(v_mi) then
      raise exception 'No puedes cambiar el rol de alguien con tu mismo nivel o mayor.';
    end if;
  end if;

  -- Límites: 1 principal y 5 administradores (contando códigos pendientes)
  if p_rol = 'principal' and exists (
       select 1 from public.lideres where rol = 'principal' and activo and usuario_id is distinct from v_usuario) then
    raise exception 'Ya hay un administrador principal. Primero quítale ese rol.';
  end if;
  if p_rol = 'administrador' and (
       (select count(*) from public.lideres
         where rol = 'administrador' and activo and usuario_id is distinct from v_usuario)
     + (select count(*) from public.nombramientos
         where rol = 'administrador' and usado_en is null and not anulado and expira_en > now()
           and correo <> v_ins.correo)) >= 5 then
    raise exception 'Ya hay 5 administradores. Para nombrar otro, primero quítale el rol a uno.';
  end if;

  -- Cualquier código anterior sin usar de esta persona deja de servir
  update public.nombramientos set anulado = true
   where correo = v_ins.correo and usado_en is null and not anulado;

  if v_usuario is not null then
    -- Ya tiene cuenta: el rol se aplica de una vez
    insert into public.lideres (usuario_id, nombre, correo, rol, inscripcion_id, activo)
    values (v_usuario, v_ins.nombres || ' ' || v_ins.apellidos, v_ins.correo, p_rol, v_ins.id, true)
    on conflict (usuario_id) do update
      set rol = excluded.rol, activo = true, correo = excluded.correo,
          inscripcion_id = excluded.inscripcion_id, actualizado_en = now();
    insert into public.registro_cambios (usuario_id, accion, registro_id, detalle)
    values (auth.uid(), 'designar', v_ins.id, jsonb_build_object('rol', p_rol, 'modo', 'directo'));
    return jsonb_build_object('ok', true, 'modo', 'directo', 'rol', p_rol);
  end if;

  -- No tiene cuenta: código de activación de un solo uso
  v_codigo := upper(encode(extensions.gen_random_bytes(6), 'hex'));
  insert into public.nombramientos (inscripcion_id, correo, nombre, rol, codigo_hash, expira_en)
  values (v_ins.id, v_ins.correo, v_ins.nombres || ' ' || v_ins.apellidos, p_rol,
          encode(extensions.digest(v_codigo, 'sha256'), 'hex'), v_expira);
  insert into public.registro_cambios (usuario_id, accion, registro_id, detalle)
  values (auth.uid(), 'designar', v_ins.id, jsonb_build_object('rol', p_rol, 'modo', 'codigo'));
  return jsonb_build_object('ok', true, 'modo', 'codigo', 'rol', p_rol,
                            'codigo', v_codigo, 'correo', v_ins.correo, 'expira_en', v_expira);
end $$;

revoke all on function public.designar(bigint, text) from public, anon;
grant execute on function public.designar(bigint, text) to authenticated;

-- ===================================================== 6) Quitar un rol y anular un código
create function public.quitar_rol(p_usuario_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_mi      text := public.mi_rol();
  v_actual  text;
begin
  if public.nivel_rol(v_mi) < 2 then
    raise exception 'Solo los administradores pueden quitar roles.';
  end if;
  select rol into v_actual from public.lideres where usuario_id = p_usuario_id and activo;
  if v_actual is null then
    raise exception 'Esa persona no tiene un rol activo.';
  end if;
  if public.nivel_rol(v_actual) >= public.nivel_rol(v_mi) then
    raise exception 'No puedes quitarle el rol a alguien con tu mismo nivel o mayor.';
  end if;
  update public.lideres set activo = false, actualizado_en = now() where usuario_id = p_usuario_id;
  insert into public.registro_cambios (usuario_id, accion, detalle)
  values (auth.uid(), 'quitar_rol', jsonb_build_object('rol', v_actual, 'usuario', p_usuario_id));
  return jsonb_build_object('ok', true);
end $$;

create function public.anular_codigo(p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_rol text;
begin
  if not public.es_admin() then
    raise exception 'Solo los administradores pueden anular códigos.';
  end if;
  select rol into v_rol from public.nombramientos where id = p_id and usado_en is null and not anulado;
  if v_rol is null then
    raise exception 'Ese código ya no está pendiente.';
  end if;
  if public.nivel_rol(v_rol) >= public.nivel_rol(public.mi_rol()) then
    raise exception 'No puedes anular un código de un rol igual o mayor que el tuyo.';
  end if;
  update public.nombramientos set anulado = true where id = p_id;
  insert into public.registro_cambios (usuario_id, accion, registro_id, detalle)
  values (auth.uid(), 'anular_codigo', p_id, jsonb_build_object('rol', v_rol));
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.quitar_rol(uuid) from public, anon;
revoke all on function public.anular_codigo(bigint) from public, anon;
grant execute on function public.quitar_rol(uuid) to authenticated;
grant execute on function public.anular_codigo(bigint) to authenticated;

-- ===================================================== 7) Activación de la cuenta
-- a) Filtro ANTES de crear la cuenta («Before User Created» hook de Supabase Auth):
--    solo deja crear cuentas con un código de activación vigente para ese correo.
--    Se activa en Supabase → Authentication → Hooks (ver supabase/LEEME.md).
create function public.hook_antes_de_crear_usuario(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_correo  text := lower(coalesce(event->'user'->>'email', ''));
  v_codigo  text := upper(trim(coalesce(event->'user'->'user_metadata'->>'codigo',
                                        event->'user'->'raw_user_meta_data'->>'codigo', '')));
begin
  if v_codigo <> '' and exists (
       select 1 from public.nombramientos
        where correo = v_correo and usado_en is null and not anulado and expira_en > now()
          and codigo_hash = encode(extensions.digest(v_codigo, 'sha256'), 'hex')) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Para crear una cuenta necesitas el código de activación que te dio el administrador.'));
end $$;

revoke all on function public.hook_antes_de_crear_usuario(jsonb) from public, anon, authenticated;
grant execute on function public.hook_antes_de_crear_usuario(jsonb) to supabase_auth_admin;

-- b) DESPUÉS de crear la cuenta: si traía un código válido, le da su rol y gasta el código.
--    Aunque el filtro (a) no estuviera activado, sin código válido nadie recibe un rol.
create function public.al_crear_usuario() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_codigo  text := upper(trim(coalesce(new.raw_user_meta_data->>'codigo', '')));
  v_n       record;
begin
  if v_codigo = '' then
    return new;
  end if;
  select * into v_n from public.nombramientos
   where correo = lower(new.email) and usado_en is null and not anulado and expira_en > now()
     and codigo_hash = encode(extensions.digest(v_codigo, 'sha256'), 'hex')
   order by creado_en desc limit 1;
  if found then
    insert into public.lideres (usuario_id, nombre, correo, rol, inscripcion_id)
    values (new.id, v_n.nombre, v_n.correo, v_n.rol, v_n.inscripcion_id)
    on conflict (usuario_id) do update set rol = excluded.rol, activo = true, actualizado_en = now();
    update public.nombramientos set usado_en = now() where id = v_n.id;
  end if;
  -- El código no se queda guardado en la cuenta
  update auth.users set raw_user_meta_data = raw_user_meta_data - 'codigo' where id = new.id;
  return new;
end $$;

revoke all on function public.al_crear_usuario() from public, anon, authenticated;
create trigger al_crear_usuario after insert on auth.users
  for each row execute function public.al_crear_usuario();

-- ===================================================== 8) Limpieza general (se puede repetir)
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;
