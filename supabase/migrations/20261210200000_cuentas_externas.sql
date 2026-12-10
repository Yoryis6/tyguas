-- =====================================================================
-- Inscribirse y entrar al panel con Google o Microsoft — 2026-12-10
-- =====================================================================
-- Pedido por el usuario el 2026-12-10. Con Google o Microsoft (en Supabase el proveedor de
-- Microsoft se llama «azure») la persona no inventa contraseña y su correo queda verificado.
-- Ventaja con los roles: si se inscribió con su cuenta, cuando un administrador le da un rol se
-- aplica de una vez (designar() la encuentra por el correo) y no necesita código de activación.
-- Una cuenta sin rol no ve nada del panel (RLS), así que dejar entrar cuentas de Google o
-- Microsoft no abre ninguna puerta. Las cuentas con correo y contraseña siguen necesitando el
-- código de activación.
-- Requiere 20261210190000_roles.sql. Los proveedores se activan en Supabase → Authentication →
-- Sign In / Providers (ver supabase/LEEME.md); sus claves secretas solo van allí.

-- ===================================================== 1) Inscripción ligada a la cuenta
alter table public.inscripciones
  add column usuario_id uuid references auth.users (id) on delete set null;

create index inscripciones_usuario on public.inscripciones (usuario_id);

-- Antes de guardar una inscripción: si llegó con sesión (Google o Microsoft), se liga a esa
-- cuenta y el correo es el de la cuenta (verificado), no el que se haya escrito.
-- Lo pone el servidor: el navegador no puede elegir a qué cuenta se liga.
create function public.inscripcion_con_cuenta() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_uid     uuid := auth.uid();
  v_correo  text;
begin
  new.usuario_id := null;
  if v_uid is not null then
    select lower(email) into v_correo from auth.users where id = v_uid;
    if v_correo is not null and v_correo <> '' then
      new.usuario_id := v_uid;
      new.correo := v_correo;
    end if;
  end if;
  return new;
end $$;

revoke all on function public.inscripcion_con_cuenta() from public, anon, authenticated;
create trigger inscripcion_con_cuenta before insert on public.inscripciones
  for each row execute function public.inscripcion_con_cuenta();

-- ===================================================== 2) Filtro de cuentas nuevas
-- Deja crear cuentas de Google y Microsoft; las de correo y contraseña solo con un código de
-- activación vigente para ese correo (igual que antes).
create or replace function public.hook_antes_de_crear_usuario(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_proveedor  text := coalesce(event->'user'->'app_metadata'->>'provider', '');
  v_correo     text := lower(coalesce(event->'user'->>'email', ''));
  v_codigo     text := upper(trim(coalesce(event->'user'->'user_metadata'->>'codigo', '')));
begin
  if v_proveedor in ('google', 'azure') then
    return '{}'::jsonb;
  end if;
  if v_codigo <> '' and exists (
       select 1 from public.nombramientos
        where correo = v_correo and usado_en is null and not anulado and expira_en > now()
          and codigo_hash = encode(extensions.digest(v_codigo, 'sha256'), 'hex')) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Para crear una cuenta con correo y contraseña necesitas el código de activación que te dio el administrador. También puedes entrar con Google o Microsoft.'));
end $$;
