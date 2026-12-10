-- =====================================================================
-- Rol pendiente que se aplica solo al entrar con Google o Microsoft — 2026-12-10
-- =====================================================================
-- Pedido por el usuario el 2026-12-10. Antes: si un administrador le daba un rol a alguien
-- que todavía no tenía cuenta, el panel creaba un código de activación (para cuenta con
-- correo y contraseña). Si esa persona entraba después con Google o Microsoft en lugar de usar
-- el código, quedaba sin rol y había que pulsar «Dar rol» otra vez.
-- Ahora: cuando se crea (o se confirma) una cuenta de Google o Microsoft con el MISMO correo
-- de un nombramiento pendiente y vigente, el rol se aplica solo y el nombramiento queda usado.
--
-- Seguridad:
--   * Solo con el correo VERIFICADO por el proveedor (email_confirmed_at). Microsoft puede
--     entregar correos sin verificar; en ese caso no se aplica nada y se usa «Dar rol».
--   * Solo nombramientos que creó un administrador con designar() (inscripción aprobada,
--     límites de 1 principal y 5 administradores ya revisados ahí), sin anular y sin vencer.
--   * Si algo falla al aplicar el rol, la cuenta se crea igual, sin rol: nunca se bloquea el
--     ingreso por esto.
-- Requiere 20261210190000_roles.sql y 20261210200000_cuentas_externas.sql.

-- ===================================================== 1) Registro: acción nueva
alter table public.registro_cambios drop constraint if exists registro_cambios_accion_check;
alter table public.registro_cambios add constraint registro_cambios_accion_check
  check (accion in ('actualizar_inscripcion', 'descargar_inscripciones', 'designar', 'quitar_rol',
                    'anular_codigo', 'rol_con_cuenta_externa'));

-- ===================================================== 2) Aplicar el rol pendiente
create function public.rol_pendiente_cuenta_externa() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_proveedor  text := coalesce(new.raw_app_meta_data->>'provider', '');
  v_correo     text := lower(coalesce(new.email, ''));
  v_n          record;
begin
  -- Solo Google o Microsoft, con correo verificado, y solo la primera vez que queda verificado
  if v_proveedor not in ('google', 'azure') or v_correo = '' or new.email_confirmed_at is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.email_confirmed_at is not null then
    return new;
  end if;

  select * into v_n from public.nombramientos
   where correo = v_correo and usado_en is null and not anulado and expira_en > now()
   order by creado_en desc limit 1;
  if not found then
    return new;
  end if;

  begin
    insert into public.lideres (usuario_id, nombre, correo, rol, inscripcion_id)
    values (new.id, v_n.nombre, v_n.correo, v_n.rol, v_n.inscripcion_id)
    on conflict (usuario_id) do update
      set rol = excluded.rol, activo = true, correo = excluded.correo,
          inscripcion_id = excluded.inscripcion_id, actualizado_en = now();
    update public.nombramientos set usado_en = now() where id = v_n.id;
    insert into public.registro_cambios (usuario_id, accion, registro_id, detalle)
    values (new.id, 'rol_con_cuenta_externa', v_n.inscripcion_id,
            jsonb_build_object('rol', v_n.rol, 'proveedor', v_proveedor, 'nombramiento', v_n.id));
  exception when others then
    -- Por ejemplo, si ya hay otro principal activo: la cuenta se crea igual, sin rol.
    null;
  end;
  return new;
end $$;

revoke all on function public.rol_pendiente_cuenta_externa() from public, anon, authenticated;

create trigger rol_pendiente_cuenta_externa
  after insert or update of email_confirmed_at on auth.users
  for each row execute function public.rol_pendiente_cuenta_externa();
