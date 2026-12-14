-- =====================================================================
-- Pruebas de permisos (ataques simulados)
-- =====================================================================
-- Se ejecuta completo en Supabase → SQL Editor → New query → pegar → Run, y cada lunes desde
-- GitHub Actions (trabajo «supabase» de .github/workflows/mantenimiento.yml, con psql).
-- Todo ocurre dentro de una transacción que se DESHACE al final: no deja datos de prueba.
-- Resultado: una tabla con cada prueba y «OK» o «FALLA». Todas deben decir OK.
-- Si el SQL Editor muestra «Potential issue detected… without enabling Row Level Security», se
-- elige «Run without RLS»: la tabla «r» es temporal y todo se deshace al final. «Run and enable
-- RLS» intenta cambiar storage.objects y falla con «must be owner of table objects».
--
-- REGLAS (aprendidas en Infinity Systems y en la Iglesia Roca de Salvación):
--   * Toda tabla, política o migración nueva suma aquí sus pruebas: lo que SÍ puede hacer
--     cada rol y, sobre todo, lo que NO puede hacer.
--   * Una prueba de «NO puede» nunca debe detener el script: se hace con las funciones
--     sin_lectura() y sin_escritura(), que cuentan como OK tanto «no ve filas» como el error
--     «permission denied» (eso es justo lo que se quiere).
--   * Si Supabase sugiere «GRANT ... TO anon» al ver un error de permiso, NO se aplica: el
--     bloqueo es la protección. Se arregla la prueba, no la base.
--   * Contar solo los datos de prueba (por ejemplo, por su texto o su id), nunca el total de
--     la tabla: en la base real ya hay datos (como la cuenta del administrador).
--   * Los datos de prueba se crean como dueño (sin RLS) ANTES de simular usuarios, imitando
--     lo que haría el panel (por ejemplo, fechas de publicación ya cumplidas).
begin;

create temp table r (n serial, prueba text, resultado text, detalle text) on commit drop;
grant all on r to anon, authenticated;
grant usage on sequence r_n_seq to anon, authenticated;

-- ===================================================== Cómo «simular» a cada usuario
-- La API de Supabase entra como el rol anon (sin sesión) o authenticated (con sesión) y pone
-- en «request.jwt.claims» el id del usuario. Estas funciones hacen lo mismo. Siempre se llama
-- salir() (volver al dueño) antes de cambiar de persona.
create function pg_temp.entrar(quien uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', quien, 'role', 'authenticated')::text, true);
end $$;

create function pg_temp.visitante() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{}', true);
end $$;

create function pg_temp.salir() returns void language plpgsql as $$
begin
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', '{}', true);
end $$;

-- El rol actual NO debe poder LEER: OK si no ve filas (0) o si la base lo bloquea con error.
-- «consulta» debe devolver un número: select count(*) from ... where ...
create function pg_temp.sin_lectura(prueba text, consulta text) returns void
language plpgsql as $$
declare cuenta integer;
begin
  execute consulta into cuenta;
  insert into r (prueba, resultado, detalle)
    values (prueba, case when cuenta = 0 then 'OK' else 'FALLA' end, cuenta || ' visibles');
exception when insufficient_privilege then
  insert into r (prueba, resultado, detalle) values (prueba, 'OK', 'bloqueado: ' || sqlerrm);
end $$;

-- El rol actual NO debe poder CREAR, CAMBIAR o BORRAR: OK si la orden no afecta ninguna fila
-- o si la base la bloquea (permiso o política RLS). «orden» es un insert/update/delete.
create function pg_temp.sin_escritura(prueba text, orden text) returns void
language plpgsql as $$
declare filas integer;
begin
  execute orden;
  get diagnostics filas = row_count;
  insert into r (prueba, resultado, detalle)
    values (prueba, case when filas = 0 then 'OK' else 'FALLA' end,
            case when filas = 0 then 'sin efecto' else filas || ' filas afectadas' end);
exception when insufficient_privilege or check_violation or not_null_violation then
  insert into r (prueba, resultado, detalle) values (prueba, 'OK', 'bloqueado: ' || sqlerrm);
end $$;

-- Una orden que la base DEBE rechazar por sus reglas (por ejemplo, las validaciones de la
-- función inscribirse): OK si da cualquier error, FALLA si se acepta.
create function pg_temp.debe_fallar(prueba text, orden text) returns void
language plpgsql as $$
begin
  execute orden;
  insert into r (prueba, resultado, detalle) values (prueba, 'FALLA', 'se aceptó');
exception when others then
  insert into r (prueba, resultado, detalle) values (prueba, 'OK', 'rechazado: ' || sqlerrm);
end $$;

-- El rol actual SÍ debe poder hacer algo (un formulario público, una acción del panel).
create function pg_temp.con_permiso(prueba text, orden text) returns void
language plpgsql as $$
begin
  execute orden;
  insert into r (prueba, resultado) values (prueba, 'OK');
exception when others then
  insert into r (prueba, resultado, detalle) values (prueba, 'FALLA', sqlerrm);
end $$;

-- ===================================================== Usuarios de prueba
-- Se crean aquí y desaparecen con el rollback. Agregar los roles del proyecto
-- (técnicos, editores, administradores…) y su fila en la tabla de roles del proyecto.
insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('00000000-0000-0000-0000-00000000c0a1', 'cliente.a@prueba.co', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-00000000c0b2', 'cliente.b@prueba.co', 'authenticated', 'authenticated', now());

-- ===================================================== Reglas generales (valen para todo proyecto)
insert into r (prueba, resultado, detalle)
select 'Todas las tablas de public tienen RLS activado',
  case when count(*) = 0 then 'OK' else 'FALLA' end, coalesce(string_agg(relname, ', '), '')
from pg_class c join pg_namespace s on s.oid = c.relnamespace
where s.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;

-- Supabase da por defecto TODOS los permisos a anon y authenticated en cada tabla nueva.
-- Vaciar (TRUNCATE) incluso se salta RLS. Ninguna app los necesita.
insert into r (prueba, resultado, detalle)
select 'Nadie desde la API puede vaciar tablas ni crear disparadores o referencias',
  case when count(*) = 0 then 'OK' else 'FALLA' end,
  coalesce(string_agg(distinct table_name || ':' || grantee || ':' || privilege_type, ', '), '')
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
  and privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES');

insert into r (prueba, resultado, detalle)
select 'El visitante sin sesión no puede cambiar ni borrar ninguna tabla',
  case when count(*) = 0 then 'OK' else 'FALLA' end,
  coalesce(string_agg(distinct table_name || ':' || privilege_type, ', '), '')
from information_schema.role_table_grants
where table_schema = 'public' and grantee = 'anon' and privilege_type in ('UPDATE', 'DELETE');

-- Tablas donde un visitante sin sesión SÍ puede enviar datos (formularios públicos de TYGUAS):
-- inscripciones («Únete al grupo»), mensajes_contacto y asistencias («Voy a ir»).
-- Si cambian los nombres al crear las tablas en la Fase 3, actualizar esta lista.
insert into r (prueba, resultado, detalle)
select 'El visitante solo puede enviar datos a los formularios públicos',
  case when count(*) = 0 then 'OK' else 'FALLA' end,
  coalesce(string_agg(distinct table_name, ', '), '')
from information_schema.role_table_grants
where table_schema = 'public' and grantee = 'anon' and privilege_type = 'INSERT'
  and not (table_name = any (array['inscripciones', 'mensajes_contacto', 'asistencias']::text[]));

-- Políticas abiertas a visitantes «sin condición» (qual = true) que son intencionales.
-- Formato 'tabla.politica'. En TYGUAS ninguna: lo público se lee con una condición
-- (por ejemplo «publicado = true»), así los borradores y lo no aprobado quedan ocultos.
insert into r (prueba, resultado, detalle)
select 'No hay políticas abiertas a visitantes fuera de las permitidas',
  case when count(*) = 0 then 'OK' else 'FALLA' end,
  coalesce(string_agg(tablename || '.' || policyname || ' (' || cmd || ')', ', '), '')
from pg_policies
where schemaname = 'public' and 'anon' = any (roles)
  and (qual = 'true' or with_check = 'true')
  and not ((tablename || '.' || policyname) = any (array[]::text[]));

-- ===================================================== Pruebas por tabla (EJEMPLO)
-- Copiar, quitar las dos rayas «--» y ajustar a cada tabla del proyecto. Ejemplo con una
-- tabla public.solicitudes donde cada cliente solo ve y cambia lo suyo:
--
-- select pg_temp.salir();
-- insert into public.solicitudes (usuario_id, mensaje)
--   values ('00000000-0000-0000-0000-00000000c0a1', 'PRUEBA-A');      -- dato de prueba (dueño)
--
-- select pg_temp.visitante();
-- select pg_temp.sin_lectura('El visitante NO ve las solicitudes',
--   'select count(*) from public.solicitudes where mensaje = ''PRUEBA-A''');
-- select pg_temp.sin_escritura('El visitante NO crea solicitudes',
--   'insert into public.solicitudes (mensaje) values (''PRUEBA-X'')');
--
-- select pg_temp.salir();
-- select pg_temp.entrar('00000000-0000-0000-0000-00000000c0b2');      -- cliente B
-- select pg_temp.sin_lectura('El cliente B NO ve las solicitudes de A',
--   'select count(*) from public.solicitudes where mensaje = ''PRUEBA-A''');
-- select pg_temp.sin_escritura('El cliente B NO cambia lo ajeno',
--   'update public.solicitudes set mensaje = ''cambiado'' where mensaje = ''PRUEBA-A''');
--
-- select pg_temp.salir();
-- select pg_temp.entrar('00000000-0000-0000-0000-00000000c0a1');      -- cliente A
-- insert into r (prueba, resultado, detalle)
-- select 'El cliente A ve su solicitud', case when count(*) = 1 then 'OK' else 'FALLA' end, count(*) || ' visibles'
-- from public.solicitudes where mensaje = 'PRUEBA-A';

-- ===================================================== Inscripciones («Únete al grupo»)
-- c0a1 hace de líder (administrador); c0b2 es una persona con sesión que NO es líder.
select pg_temp.salir();
insert into public.lideres (usuario_id, nombre, rol)
  values ('00000000-0000-0000-0000-00000000c0a1', 'PRUEBA Líder', 'administrador');
insert into public.ajustes_privados (clave, valor) values ('PRUEBA-CLAVE', 'PRUEBA-SECRETO');

-- Arma la llamada al formulario tal como la haría el navegador: un formulario completo y
-- válido (datos inventados) al que cada prueba le cambia lo que necesita.
create function pg_temp.inscribir(cambios jsonb) returns text language sql as $$
  select format('select public.inscribirse(datos => %L::jsonb)', jsonb_build_object(
    'nombres', 'PRUEBA', 'apellidos', 'ADULTO', 'fecha_nacimiento', '1990-05-10', 'genero', '',
    'ciudad', 'Bogotá', 'barrio', 'Usme', 'celular', '3009999991', 'correo', 'adulto@prueba.co',
    'instagram', '', 'contacto_preferido', 'whatsapp',
    'emergencia_nombre', 'PRUEBA Contacto', 'emergencia_parentesco', 'Hermana',
    'emergencia_celular', '3009999990', 'emergencia_alterno', '', 'tipo_sangre', 'O+', 'eps', 'PRUEBA EPS',
    'salud_consideracion', 'no', 'salud_detalle', '',
    'practica_actualmente', true, 'tiempo_practica', '1a_3a', 'nivel', 'intermedio',
    'frecuencia', '2_semana', 'distancia_habitual', '30_50', 'terrenos', jsonb_build_array('montana', 'trochas'),
    'ha_competido', false, 'rutas_montana', true,
    'bici_marca', 'PRUEBA', 'bici_modelo', '', 'bici_tipo', 'rigida', 'bici_rodada', '29',
    'bici_material', 'aluminio', 'bici_frenos', 'disco_hidraulico', 'bici_suspension', 'delantera',
    'tiene_casco', true, 'tiene_hidratacion', true, 'tiene_guantes', true, 'tiene_herramientas', '',
    'tiene_luces', false, 'dias', jsonb_build_array('sabado', 'domingo'), 'horario', 'madrugada',
    'distancia_preferida', '30_50', 'actividades', jsonb_build_array('montana', 'integracion'),
    'quiere_competir', 'tal_vez', 'como_conocio', 'facebook',
    'acepta_datos', true, 'acepta_normas', true, 'acepta_riesgos', true,
    'confirma_informacion', true, 'acepta_fotos', false
  ) || cambios);
$$;

select pg_temp.visitante();
select pg_temp.con_permiso('El visitante SÍ puede inscribirse con el formulario',
  pg_temp.inscribir('{}'));
select pg_temp.con_permiso('Un menor SÍ se inscribe con los datos y la autorización del acudiente',
  pg_temp.inscribir(jsonb_build_object('apellidos', 'MENOR', 'celular', '3009999992', 'correo', 'menor@prueba.co',
    'fecha_nacimiento', (current_date - interval '15 years')::date,
    'acudiente_nombre', 'PRUEBA Acudiente', 'acudiente_relacion', 'Mamá',
    'acudiente_celular', '3009999993', 'acudiente_correo', 'acudiente@prueba.co', 'acudiente_autoriza', true)));
select pg_temp.debe_fallar('NO se inscribe sin la autorización de datos (Ley 1581)',
  pg_temp.inscribir('{"apellidos": "SIN-DATOS", "celular": "3009999994", "correo": "a1@prueba.co", "acepta_datos": false}'));
select pg_temp.debe_fallar('NO se inscribe sin aceptar el reconocimiento de riesgos',
  pg_temp.inscribir('{"apellidos": "SIN-RIESGOS", "celular": "3009999994", "correo": "a2@prueba.co", "acepta_riesgos": false}'));
select pg_temp.debe_fallar('Un menor NO se inscribe sin los datos del acudiente',
  pg_temp.inscribir(jsonb_build_object('apellidos', 'MENOR-SOLO', 'celular', '3009999995', 'correo', 'a3@prueba.co',
    'fecha_nacimiento', (current_date - interval '15 years')::date)));
select pg_temp.debe_fallar('Un menor NO se inscribe si el acudiente no autoriza',
  pg_temp.inscribir(jsonb_build_object('apellidos', 'MENOR-SIN-PERMISO', 'celular', '3009999995', 'correo', 'a4@prueba.co',
    'fecha_nacimiento', (current_date - interval '15 years')::date,
    'acudiente_nombre', 'PRUEBA Acudiente', 'acudiente_relacion', 'Papá',
    'acudiente_celular', '3009999993', 'acudiente_correo', 'acudiente@prueba.co', 'acudiente_autoriza', false)));
select pg_temp.debe_fallar('El mismo celular NO se inscribe dos veces',
  pg_temp.inscribir('{"apellidos": "REPETIDO-CEL", "correo": "otro@prueba.co"}'));
select pg_temp.debe_fallar('El mismo correo NO se inscribe dos veces',
  pg_temp.inscribir('{"apellidos": "REPETIDO-CORREO", "celular": "3009999996"}'));
select pg_temp.debe_fallar('NO acepta un celular inválido',
  pg_temp.inscribir('{"apellidos": "CELULAR", "celular": "12345", "correo": "a5@prueba.co"}'));
select pg_temp.debe_fallar('NO acepta una opción que no existe',
  pg_temp.inscribir('{"apellidos": "OPCION", "celular": "3009999997", "correo": "a6@prueba.co", "nivel": "experto"}'));
select pg_temp.sin_lectura('El visitante NO lee las inscripciones (datos médicos)',
  'select count(*) from public.inscripciones where nombres = ''PRUEBA''');
select pg_temp.sin_escritura('El visitante NO escribe directo en inscripciones',
  'insert into public.inscripciones (nombres) values (''PRUEBA-DIRECTO'')');
select pg_temp.sin_escritura('El visitante NO borra inscripciones',
  'delete from public.inscripciones where nombres = ''PRUEBA''');
select pg_temp.sin_lectura('El visitante NO lee los ajustes privados (enlace del grupo)',
  'select count(*) from public.ajustes_privados where clave = ''PRUEBA-CLAVE''');
select pg_temp.sin_lectura('El visitante NO ve la lista de líderes',
  'select count(*) from public.lideres where nombre = ''PRUEBA Líder''');
select pg_temp.sin_escritura('El visitante NO se agrega como líder',
  'insert into public.lideres (usuario_id, nombre) values (''00000000-0000-0000-0000-00000000c0b2'', ''Intruso'')');

select pg_temp.salir();
insert into r (prueba, resultado, detalle)
select 'Solo se guardaron las 2 inscripciones válidas, en estado «pendiente»',
  case when count(*) = 2 and bool_and(estado = 'pendiente' and autorizaciones_en is not null) then 'OK' else 'FALLA' end,
  count(*) || ' guardadas'
from public.inscripciones where nombres = 'PRUEBA';
insert into r (prueba, resultado, detalle)
select 'Los datos del acudiente solo se guardan para el menor',
  case when count(*) filter (where apellidos = 'MENOR' and acudiente_autoriza) = 1
        and count(*) filter (where apellidos = 'ADULTO' and acudiente_nombre is null) = 1 then 'OK' else 'FALLA' end, ''
from public.inscripciones where nombres = 'PRUEBA';

select pg_temp.entrar('00000000-0000-0000-0000-00000000c0b2');      -- con sesión, NO líder
select pg_temp.sin_lectura('Una persona con sesión que no es líder NO lee inscripciones',
  'select count(*) from public.inscripciones where nombres = ''PRUEBA''');
select pg_temp.sin_lectura('Una persona con sesión NO lee los ajustes privados',
  'select count(*) from public.ajustes_privados where clave = ''PRUEBA-CLAVE''');
select pg_temp.sin_escritura('Una persona con sesión NO se vuelve líder',
  'insert into public.lideres (usuario_id, nombre) values (''00000000-0000-0000-0000-00000000c0b2'', ''Intruso'')');
select pg_temp.sin_escritura('Una persona con sesión NO cambia los roles de los líderes',
  'update public.lideres set rol = ''administrador''');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0a1');      -- líder
insert into r (prueba, resultado, detalle)
select 'El líder SÍ lee las inscripciones', case when count(*) = 2 then 'OK' else 'FALLA' end, count(*) || ' visibles'
from public.inscripciones where nombres = 'PRUEBA';
select pg_temp.sin_escritura('El líder NO cambia inscripciones directo (solo con la función del panel)',
  'update public.inscripciones set estado = ''aprobado'' where nombres = ''PRUEBA''');
select pg_temp.sin_escritura('El líder NO borra inscripciones',
  'delete from public.inscripciones where nombres = ''PRUEBA''');
select pg_temp.sin_lectura('El líder NO lee los ajustes privados desde la API',
  'select count(*) from public.ajustes_privados where clave = ''PRUEBA-CLAVE''');
select pg_temp.sin_escritura('El líder NO se cambia el rol a sí mismo',
  'update public.lideres set rol = ''administrador'' where usuario_id = ''00000000-0000-0000-0000-00000000c0a1''');

-- ===================================================== Panel de líderes (actualizar y descargar)
select pg_temp.salir();
select pg_temp.visitante();
select pg_temp.sin_escritura('El visitante NO actualiza inscripciones',
  'select public.actualizar_inscripcion((select id from public.inscripciones where nombres = ''PRUEBA'' and apellidos = ''ADULTO''), ''aprobado'', null)');
select pg_temp.sin_escritura('El visitante NO registra descargas',
  'select public.registrar_descarga(1)');
select pg_temp.sin_lectura('El visitante NO lee el registro de cambios',
  'select count(*) from public.registro_cambios');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0b2');      -- con sesión, NO líder
select pg_temp.debe_fallar('Una persona con sesión que no es líder NO actualiza inscripciones',
  'select public.actualizar_inscripcion((select id from public.inscripciones where nombres = ''PRUEBA'' and apellidos = ''ADULTO''), ''aprobado'', null)');
select pg_temp.debe_fallar('Una persona con sesión que no es líder NO descarga inscripciones',
  'select public.registrar_descarga(1)');
select pg_temp.sin_lectura('Una persona con sesión que no es líder NO lee el registro',
  'select count(*) from public.registro_cambios');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0a1');      -- líder
select pg_temp.con_permiso('El líder SÍ aprueba una inscripción y escribe una nota',
  'select public.actualizar_inscripcion((select id from public.inscripciones where nombres = ''PRUEBA'' and apellidos = ''ADULTO''), ''aprobado'', ''PRUEBA-NOTA'')');
select pg_temp.debe_fallar('El líder NO pone un estado que no existe',
  'select public.actualizar_inscripcion((select id from public.inscripciones where nombres = ''PRUEBA'' and apellidos = ''ADULTO''), ''borrado'', null)');
select pg_temp.con_permiso('El líder SÍ registra la descarga del Excel',
  'select public.registrar_descarga(2)');
select pg_temp.sin_escritura('El líder NO escribe directo en el registro de cambios',
  'insert into public.registro_cambios (accion) values (''descargar_inscripciones'')');
select pg_temp.sin_escritura('El líder NO borra el registro de cambios',
  'delete from public.registro_cambios');
select pg_temp.sin_escritura('El líder NO cambia los datos que dio la persona',
  'update public.inscripciones set celular = ''3000000000'' where nombres = ''PRUEBA''');

select pg_temp.salir();
insert into r (prueba, resultado, detalle)
select 'La actualización quedó guardada con su nota y en el registro',
  case when i.estado = 'aprobado' and i.notas_lider = 'PRUEBA-NOTA'
        and exists (select 1 from public.registro_cambios c
                    where c.registro_id = i.id and c.accion = 'actualizar_inscripcion'
                      and c.usuario_id = '00000000-0000-0000-0000-00000000c0a1'
                      and c.detalle->>'estado_despues' = 'aprobado') then 'OK' else 'FALLA' end, ''
from public.inscripciones i where i.nombres = 'PRUEBA' and i.apellidos = 'ADULTO';
insert into r (prueba, resultado, detalle)
select 'La descarga quedó en el registro con el líder que la hizo',
  case when count(*) = 1 then 'OK' else 'FALLA' end, count(*) || ' registros'
from public.registro_cambios
where accion = 'descargar_inscripciones' and usuario_id = '00000000-0000-0000-0000-00000000c0a1'
  and detalle->>'cantidad' = '2';

-- ===================================================== Roles, códigos de activación y cuentas externas
-- c0a1 = administrador (ya creado arriba); c0c3 = asistente; c0e5 = otro administrador.
select pg_temp.salir();
insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('00000000-0000-0000-0000-00000000c0c3', 'asistente@prueba.co', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-00000000c0e5', 'admin2@prueba.co', 'authenticated', 'authenticated', now());
insert into public.lideres (usuario_id, nombre, rol) values
  ('00000000-0000-0000-0000-00000000c0c3', 'PRUEBA Asistente', 'asistente'),
  ('00000000-0000-0000-0000-00000000c0e5', 'PRUEBA Admin2', 'administrador');
create temp table codigos (codigo text) on commit drop;
grant all on codigos to authenticated;

-- Asistente: trabaja con inscripciones, pero no descarga ni designa
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0c3');
insert into r (prueba, resultado, detalle)
select 'El asistente SÍ ve las inscripciones (con datos de salud)',
  case when count(*) = 2 and bool_and(tipo_sangre is not null) then 'OK' else 'FALLA' end, count(*) || ' visibles'
from public.inscripciones where nombres = 'PRUEBA';
select pg_temp.con_permiso('El asistente SÍ cambia el estado de una inscripción',
  'select public.actualizar_inscripcion((select id from public.inscripciones where nombres = ''PRUEBA'' and apellidos = ''ADULTO''), ''aprobado'', ''PRUEBA-NOTA'')');
select pg_temp.debe_fallar('El asistente NO descarga el Excel',
  'select public.registrar_descarga(1)');
select pg_temp.debe_fallar('El asistente NO designa roles',
  'select public.designar((select id from public.inscripciones where nombres = ''PRUEBA'' and apellidos = ''ADULTO''), ''asistente'')');
select pg_temp.sin_lectura('El asistente NO ve al resto del equipo',
  'select count(*) from public.lideres where nombre like ''PRUEBA Admin%''');
select pg_temp.sin_lectura('El asistente NO ve los códigos de activación',
  'select count(*) from public.nombramientos');

-- Administrador: designa asistentes, pero no administradores ni toca a sus iguales
select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0a1');
select pg_temp.debe_fallar('Un administrador NO nombra administradores (solo el principal)',
  'select public.designar((select id from public.inscripciones where nombres = ''PRUEBA'' and apellidos = ''ADULTO''), ''administrador'')');
select pg_temp.debe_fallar('Un administrador NO nombra principal a nadie',
  'select public.designar((select id from public.inscripciones where nombres = ''PRUEBA'' and apellidos = ''ADULTO''), ''principal'')');
select pg_temp.debe_fallar('NO se da un rol a una inscripción sin aprobar',
  'select public.designar((select id from public.inscripciones where nombres = ''PRUEBA'' and apellidos = ''MENOR''), ''asistente'')');
select pg_temp.debe_fallar('Un administrador NO le quita el rol a otro administrador',
  'select public.quitar_rol(''00000000-0000-0000-0000-00000000c0e5'')');
select pg_temp.con_permiso('Un administrador SÍ designa asistente a un inscrito aprobado (código)',
  'insert into codigos select public.designar((select id from public.inscripciones where nombres = ''PRUEBA'' and apellidos = ''ADULTO''), ''asistente'')->>''codigo''');
insert into r (prueba, resultado, detalle)
select 'El administrador ve el equipo y el código pendiente (sin su huella)',
  case when (select count(*) from public.lideres where nombre like 'PRUEBA%') = 3
        and (select count(*) from public.nombramientos where correo = 'adulto@prueba.co' and usado_en is null) = 1
       then 'OK' else 'FALLA' end, '';
select pg_temp.sin_lectura('Nadie lee la huella del código desde la API',
  'select count(codigo_hash) from public.nombramientos');

-- La cuenta root (de pruebas del dueño del sitio) solo la ve el root
select pg_temp.salir();
insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('00000000-0000-0000-0000-00000000c0d9', 'root@prueba.co', 'authenticated', 'authenticated', now());
insert into public.lideres (usuario_id, nombre, rol)
  values ('00000000-0000-0000-0000-00000000c0d9', 'ROOT-PRUEBA', 'root');
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0a1');      -- administrador
select pg_temp.sin_lectura('Un administrador NO ve la cuenta root en el equipo',
  'select count(*) from public.lideres where nombre = ''ROOT-PRUEBA''');
select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0d9');      -- root
insert into r (prueba, resultado, detalle)
select 'El root SÍ ve a todo el equipo (su cuenta, administradores y asistentes)',
  case when count(*) filter (where nombre = 'ROOT-PRUEBA') = 1
        and count(*) filter (where nombre like 'PRUEBA%') = 3 then 'OK' else 'FALLA' end, count(*) || ' visibles'
from public.lideres where nombre = 'ROOT-PRUEBA' or nombre like 'PRUEBA%';
select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0a1');

-- Activación de la cuenta con el código (como lo haría Supabase Auth)
select pg_temp.salir();
insert into r (prueba, resultado, detalle)
select 'El filtro deja crear la cuenta con el código correcto',
  case when public.hook_antes_de_crear_usuario(jsonb_build_object('user', jsonb_build_object(
         'email', 'adulto@prueba.co', 'app_metadata', jsonb_build_object('provider', 'email'),
         'user_metadata', jsonb_build_object('codigo', (select codigo from codigos))))) = '{}'::jsonb
       then 'OK' else 'FALLA' end, '';
insert into r (prueba, resultado, detalle)
select 'El filtro rechaza un código equivocado',
  case when public.hook_antes_de_crear_usuario(jsonb_build_object('user', jsonb_build_object(
         'email', 'adulto@prueba.co', 'app_metadata', jsonb_build_object('provider', 'email'),
         'user_metadata', jsonb_build_object('codigo', 'AAAAAAAAAAAA')))) ? 'error'
       then 'OK' else 'FALLA' end, '';
insert into r (prueba, resultado, detalle)
select 'El filtro rechaza una cuenta con correo sin código',
  case when public.hook_antes_de_crear_usuario(jsonb_build_object('user', jsonb_build_object(
         'email', 'intruso@prueba.co', 'app_metadata', jsonb_build_object('provider', 'email'),
         'user_metadata', '{}'::jsonb))) ? 'error'
       then 'OK' else 'FALLA' end, '';
insert into r (prueba, resultado, detalle)
select 'El filtro deja entrar cuentas de Google y Microsoft',
  case when public.hook_antes_de_crear_usuario(jsonb_build_object('user', jsonb_build_object(
         'email', 'x@gmail.com', 'app_metadata', jsonb_build_object('provider', 'google'), 'user_metadata', '{}'::jsonb))) = '{}'::jsonb
        and public.hook_antes_de_crear_usuario(jsonb_build_object('user', jsonb_build_object(
         'email', 'x@outlook.com', 'app_metadata', jsonb_build_object('provider', 'azure'), 'user_metadata', '{}'::jsonb))) = '{}'::jsonb
       then 'OK' else 'FALLA' end, '';

insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000c0f6', 'adulto@prueba.co', 'authenticated', 'authenticated', now(),
   jsonb_build_object('codigo', (select codigo from codigos))),
  ('00000000-0000-0000-0000-00000000c0f7', 'intruso@prueba.co', 'authenticated', 'authenticated', now(),
   jsonb_build_object('codigo', 'AAAAAAAAAAAA'));
insert into r (prueba, resultado, detalle)
select 'Con el código correcto la cuenta queda como asistente y el código se gasta',
  case when (select rol from public.lideres where usuario_id = '00000000-0000-0000-0000-00000000c0f6') = 'asistente'
        and (select usado_en is not null from public.nombramientos where correo = 'adulto@prueba.co' and not anulado)
        and (select not (raw_user_meta_data ? 'codigo') from auth.users where id = '00000000-0000-0000-0000-00000000c0f6')
       then 'OK' else 'FALLA' end, '';
insert into r (prueba, resultado, detalle)
select 'Con un código equivocado la cuenta NO recibe ningún rol',
  case when not exists (select 1 from public.lideres where usuario_id = '00000000-0000-0000-0000-00000000c0f7')
       then 'OK' else 'FALLA' end, '';

select pg_temp.entrar('00000000-0000-0000-0000-00000000c0a1');
select pg_temp.con_permiso('Un administrador SÍ le quita el rol a un asistente',
  'select public.quitar_rol(''00000000-0000-0000-0000-00000000c0f6'')');
select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0f6');
select pg_temp.sin_lectura('Sin rol, la persona ya NO ve las inscripciones',
  'select count(*) from public.inscripciones where nombres = ''PRUEBA''');

-- Inscripción con cuenta (Google o Microsoft): se liga a la cuenta y usa su correo verificado
select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0b2');
select pg_temp.con_permiso('Una persona con cuenta SÍ se inscribe',
  pg_temp.inscribir('{"apellidos": "CON-CUENTA", "celular": "3009999998", "correo": "otro-correo@prueba.co"}'));
select pg_temp.salir();
insert into r (prueba, resultado, detalle)
select 'La inscripción con cuenta queda ligada a ella y con su correo verificado',
  case when usuario_id = '00000000-0000-0000-0000-00000000c0b2' and correo = 'cliente.b@prueba.co' then 'OK' else 'FALLA' end, ''
from public.inscripciones where nombres = 'PRUEBA' and apellidos = 'CON-CUENTA';
insert into r (prueba, resultado, detalle)
select 'La inscripción sin cuenta queda sin ligar',
  case when usuario_id is null then 'OK' else 'FALLA' end, ''
from public.inscripciones where nombres = 'PRUEBA' and apellidos = 'ADULTO';

-- Rol pendiente que se aplica solo al entrar con Google o Microsoft (correo verificado)
-- Tres inscritos aprobados, cada uno con un código pendiente de asistente y sin cuenta.
select pg_temp.visitante();
select pg_temp.con_permiso('Se inscribe quien después entrará con Google',
  pg_temp.inscribir('{"apellidos": "GOOGLE", "celular": "3009999981", "correo": "google@prueba.co"}'));
select pg_temp.con_permiso('Se inscribe quien después entrará con Microsoft',
  pg_temp.inscribir('{"apellidos": "MICROSOFT", "celular": "3009999982", "correo": "microsoft@prueba.co"}'));
select pg_temp.con_permiso('Se inscribe quien después creará cuenta sin código',
  pg_temp.inscribir('{"apellidos": "SIN-CODIGO", "celular": "3009999983", "correo": "sincodigo@prueba.co"}'));
select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0a1');
select pg_temp.con_permiso('El administrador aprueba a los tres',
  'select public.actualizar_inscripcion(id, ''aprobado'')
     from public.inscripciones where nombres = ''PRUEBA'' and apellidos in (''GOOGLE'', ''MICROSOFT'', ''SIN-CODIGO'')');
select pg_temp.con_permiso('El administrador da rol de asistente a los tres (código, no tienen cuenta)',
  'select public.designar(id, ''asistente'')
     from public.inscripciones where nombres = ''PRUEBA'' and apellidos in (''GOOGLE'', ''MICROSOFT'', ''SIN-CODIGO'')');
select pg_temp.salir();

-- Google con correo verificado: el rol queda de una vez
insert into auth.users (id, email, aud, role, email_confirmed_at, raw_app_meta_data) values
  ('00000000-0000-0000-0000-00000000c1a1', 'google@prueba.co', 'authenticated', 'authenticated', now(),
   '{"provider": "google", "providers": ["google"]}'::jsonb);
insert into r (prueba, resultado, detalle)
select 'Al entrar con Google, el rol pendiente queda puesto y el código gastado',
  case when (select rol from public.lideres where usuario_id = '00000000-0000-0000-0000-00000000c1a1' and activo) = 'asistente'
        and (select usado_en is not null from public.nombramientos where correo = 'google@prueba.co' and not anulado)
        and exists (select 1 from public.registro_cambios
                     where accion = 'rol_con_cuenta_externa' and usuario_id = '00000000-0000-0000-0000-00000000c1a1')
       then 'OK' else 'FALLA' end, '';

-- Microsoft sin correo verificado: no recibe rol hasta que el correo quede verificado
insert into auth.users (id, email, aud, role, email_confirmed_at, raw_app_meta_data) values
  ('00000000-0000-0000-0000-00000000c1a2', 'microsoft@prueba.co', 'authenticated', 'authenticated', null,
   '{"provider": "azure", "providers": ["azure"]}'::jsonb);
insert into r (prueba, resultado, detalle)
select 'Con Microsoft y el correo SIN verificar, NO recibe el rol',
  case when not exists (select 1 from public.lideres where usuario_id = '00000000-0000-0000-0000-00000000c1a2')
       then 'OK' else 'FALLA' end, '';
update auth.users set email_confirmed_at = now() where id = '00000000-0000-0000-0000-00000000c1a2';
insert into r (prueba, resultado, detalle)
select 'Cuando Microsoft verifica el correo, el rol pendiente queda puesto',
  case when (select rol from public.lideres where usuario_id = '00000000-0000-0000-0000-00000000c1a2' and activo) = 'asistente'
       then 'OK' else 'FALLA' end, '';

-- Cuenta de correo y contraseña sin código: NO recibe el rol aunque el correo coincida
insert into auth.users (id, email, aud, role, email_confirmed_at, raw_app_meta_data) values
  ('00000000-0000-0000-0000-00000000c1a3', 'sincodigo@prueba.co', 'authenticated', 'authenticated', now(),
   '{"provider": "email", "providers": ["email"]}'::jsonb);
insert into r (prueba, resultado, detalle)
select 'Una cuenta con correo y contraseña SIN código NO recibe el rol pendiente',
  case when not exists (select 1 from public.lideres where usuario_id = '00000000-0000-0000-0000-00000000c1a3')
        and (select usado_en is null from public.nombramientos where correo = 'sincodigo@prueba.co' and not anulado)
       then 'OK' else 'FALLA' end, '';

-- Google con un correo que NO tiene nombramiento: entra sin rol
insert into auth.users (id, email, aud, role, email_confirmed_at, raw_app_meta_data) values
  ('00000000-0000-0000-0000-00000000c1a4', 'cualquiera@prueba.co', 'authenticated', 'authenticated', now(),
   '{"provider": "google", "providers": ["google"]}'::jsonb);
insert into r (prueba, resultado, detalle)
select 'Una cuenta de Google sin nombramiento entra SIN rol',
  case when not exists (select 1 from public.lideres where usuario_id = '00000000-0000-0000-0000-00000000c1a4')
       then 'OK' else 'FALLA' end, '';

-- ===================================================== Agenda de salidas
-- c0a1 = administrador; c0c3 = asistente; c0b2 = con sesión sin rol.
select pg_temp.salir();
insert into public.salidas (titulo, fecha, punto_encuentro, nivel, distancia_km, estado) values
  ('PRUEBA-SALIDA-PUB', now() + interval '3 days', 'PRUEBA Parque', 'basico', 25, 'publicada'),
  ('PRUEBA-SALIDA-BORR', now() + interval '4 days', 'PRUEBA Parque', 'avanzado', 60, 'borrador');

select pg_temp.visitante();
insert into r (prueba, resultado, detalle)
select 'El visitante SÍ ve las salidas publicadas', case when count(*) = 1 then 'OK' else 'FALLA' end, count(*) || ' visibles'
from public.salidas where titulo = 'PRUEBA-SALIDA-PUB';
select pg_temp.sin_lectura('El visitante NO ve los borradores de la agenda',
  'select count(*) from public.salidas where titulo = ''PRUEBA-SALIDA-BORR''');
select pg_temp.sin_lectura('El visitante NO ve quién creó cada salida',
  'select count(creada_por) from public.salidas where titulo like ''PRUEBA-SALIDA%''');
select pg_temp.sin_escritura('El visitante NO crea salidas',
  'insert into public.salidas (titulo, fecha) values (''PRUEBA-INTRUSO'', now())');
select pg_temp.sin_escritura('El visitante NO cambia salidas',
  'update public.salidas set titulo = ''cambiado'' where titulo = ''PRUEBA-SALIDA-PUB''');
select pg_temp.sin_escritura('El visitante NO cambia el enlace de inscripción de una salida',
  'update public.salidas set enlace_inscripcion = ''https://sitio-falso.com/form'' where titulo = ''PRUEBA-SALIDA-PUB''');
select pg_temp.sin_escritura('El visitante NO cambia los botones de la tarjeta de una salida',
  'update public.salidas set botones = ''ninguno'' where titulo = ''PRUEBA-SALIDA-PUB''');
select pg_temp.sin_escritura('El visitante NO borra salidas',
  'delete from public.salidas where titulo = ''PRUEBA-SALIDA-PUB''');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0b2');
select pg_temp.sin_lectura('Una persona con sesión sin rol NO ve los borradores de la agenda',
  'select count(*) from public.salidas where titulo = ''PRUEBA-SALIDA-BORR''');
select pg_temp.sin_escritura('Una persona con sesión sin rol NO crea salidas',
  'insert into public.salidas (titulo, fecha) values (''PRUEBA-INTRUSO'', now())');
select pg_temp.sin_escritura('Una persona con sesión sin rol NO cambia salidas',
  'update public.salidas set titulo = ''cambiado'' where titulo = ''PRUEBA-SALIDA-PUB''');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0c3');
insert into r (prueba, resultado, detalle)
select 'El asistente SÍ ve los borradores de la agenda', case when count(*) = 1 then 'OK' else 'FALLA' end, count(*) || ' visibles'
from public.salidas where titulo = 'PRUEBA-SALIDA-BORR';
select pg_temp.con_permiso('El asistente SÍ crea una salida',
  'insert into public.salidas (titulo, fecha, nivel) values (''PRUEBA-SALIDA-ASIS'', now() + interval ''5 days'', ''todos'')');
select pg_temp.con_permiso('El asistente SÍ cancela una salida',
  'update public.salidas set estado = ''cancelada'' where titulo = ''PRUEBA-SALIDA-PUB''');
select pg_temp.sin_escritura('El asistente NO cambia la fecha de creación ni el autor',
  'update public.salidas set creada_en = now() - interval ''1 year'' where titulo = ''PRUEBA-SALIDA-ASIS''');
select pg_temp.sin_escritura('El asistente NO borra salidas (solo las cancela)',
  'delete from public.salidas where titulo = ''PRUEBA-SALIDA-ASIS''');
select pg_temp.debe_fallar('NO se guarda una salida con un nivel que no existe',
  'insert into public.salidas (titulo, fecha, nivel) values (''PRUEBA-SALIDA-MAL'', now(), ''experto'')');
select pg_temp.debe_fallar('NO se guarda un tipo de evento que no existe',
  'insert into public.salidas (titulo, fecha, tipo) values (''PRUEBA-SALIDA-MAL'', now(), ''fiesta'')');
select pg_temp.con_permiso('El asistente SÍ crea un evento informativo',
  'insert into public.salidas (titulo, fecha, tipo, nivel, distancia_km, lider, enlace_inscripcion) values (''PRUEBA-SALIDA-INFO'', now() + interval ''5 days'', ''informativo'', ''avanzado'', 40, ''PRUEBA'', ''https://ejemplo.com/inscripcion'')');
select pg_temp.con_permiso('El asistente SÍ pone el enlace de inscripción de una rodada',
  'update public.salidas set enlace_inscripcion = ''https://forms.gle/PRUEBA123'' where titulo = ''PRUEBA-SALIDA-ASIS''');
select pg_temp.debe_fallar('NO se guarda un enlace de inscripción sin https',
  'update public.salidas set enlace_inscripcion = ''http://ejemplo.com/form'' where titulo = ''PRUEBA-SALIDA-ASIS''');
select pg_temp.debe_fallar('NO se guarda un enlace de inscripción que no es una dirección',
  'update public.salidas set enlace_inscripcion = ''javascript:alert(1)'' where titulo = ''PRUEBA-SALIDA-ASIS''');
select pg_temp.con_permiso('El asistente SÍ elige los botones de la tarjeta (solo «Inscríbete»)',
  'update public.salidas set botones = ''inscribete'' where titulo = ''PRUEBA-SALIDA-ASIS''');
select pg_temp.debe_fallar('NO se guarda «Inscríbete» en un evento sin enlace de inscripción',
  'insert into public.salidas (titulo, fecha, botones) values (''PRUEBA-SALIDA-MAL'', now(), ''inscribete'')');
select pg_temp.debe_fallar('NO se quita el enlace de un evento que muestra «Inscríbete»',
  'update public.salidas set enlace_inscripcion = null where titulo = ''PRUEBA-SALIDA-ASIS''');
select pg_temp.debe_fallar('NO se guarda una opción de botones que no existe',
  'update public.salidas set botones = ''todos'' where titulo = ''PRUEBA-SALIDA-ASIS''');

select pg_temp.salir();
insert into r (prueba, resultado, detalle)
select 'El servidor pone el autor de la salida (no el navegador)',
  case when creada_por = '00000000-0000-0000-0000-00000000c0c3' then 'OK' else 'FALLA' end, ''
from public.salidas where titulo = 'PRUEBA-SALIDA-ASIS';

insert into r (prueba, resultado, detalle)
select 'Un evento informativo queda sin nivel, distancia ni líder (los limpia el servidor) y conserva su enlace de inscripción',
  case when tipo = 'informativo' and nivel is null and distancia_km is null and lider is null
        and enlace_inscripcion = 'https://ejemplo.com/inscripcion' then 'OK' else 'FALLA' end, coalesce(enlace_inscripcion, 'sin enlace')
from public.salidas where titulo = 'PRUEBA-SALIDA-INFO';
insert into r (prueba, resultado, detalle)
select 'Las salidas sin tipo quedan como rodada', case when tipo = 'rodada' then 'OK' else 'FALLA' end, coalesce(tipo, 'vacío')
from public.salidas where titulo = 'PRUEBA-SALIDA-ASIS';
insert into r (prueba, resultado, detalle)
select 'La rodada guarda su enlace de inscripción', case when enlace_inscripcion = 'https://forms.gle/PRUEBA123' then 'OK' else 'FALLA' end, coalesce(enlace_inscripcion, 'vacío')
from public.salidas where titulo = 'PRUEBA-SALIDA-ASIS';
insert into r (prueba, resultado, detalle)
select 'La rodada guarda los botones elegidos', case when botones = 'inscribete' then 'OK' else 'FALLA' end, botones
from public.salidas where titulo = 'PRUEBA-SALIDA-ASIS';
insert into r (prueba, resultado, detalle)
select 'Un evento nuevo sin elegir botones muestra solo «Asistiré»', case when botones = 'asistire' then 'OK' else 'FALLA' end, botones
from public.salidas where titulo = 'PRUEBA-SALIDA-INFO';

select pg_temp.entrar('00000000-0000-0000-0000-00000000c0a1');
select pg_temp.con_permiso('El administrador SÍ borra una salida',
  'delete from public.salidas where titulo = ''PRUEBA-SALIDA-ASIS''');
select pg_temp.salir();
insert into r (prueba, resultado, detalle)
select 'La salida borrada ya no está y cada cambio quedó en el registro',
  case when not exists (select 1 from public.salidas where titulo = 'PRUEBA-SALIDA-ASIS')
        and (select count(*) from public.registro_cambios
              where accion = 'agenda' and detalle->>'titulo' like 'PRUEBA-SALIDA%') >= 5
       then 'OK' else 'FALLA' end, '';

-- ===================================================== Textos del sitio (se guardan publicados)
-- c0a1 = administrador; c0c3 = asistente; c0b2 = con sesión sin rol.
-- Datos de prueba sobre bloques reales (todo se deshace al final).
select pg_temp.salir();
update public.textos set publicado = 'PRUEBA-PUBLICADO' where clave = 'banda_titulo';
update public.textos set publicado = null where clave = 'banda_texto';

select pg_temp.visitante();
insert into r (prueba, resultado, detalle)
select 'El visitante SÍ ve un texto guardado', case when count(*) = 1 then 'OK' else 'FALLA' end, count(*) || ' visibles'
from public.textos where clave = 'banda_titulo' and publicado = 'PRUEBA-PUBLICADO';
select pg_temp.sin_lectura('El visitante NO ve los bloques sin texto guardado',
  'select count(*) from public.textos where clave = ''banda_texto''');
select pg_temp.sin_lectura('El visitante NO ve quién cambió los textos',
  'select count(publicado_por) from public.textos');
select pg_temp.sin_escritura('El visitante NO cambia textos directo',
  'update public.textos set publicado = ''HACKEADO'' where clave = ''banda_titulo''');
select pg_temp.sin_escritura('El visitante NO guarda textos',
  'select public.guardar_texto(''banda_texto'', ''HACKEADO'')');
select pg_temp.sin_escritura('El visitante NO vuelve textos al original',
  'select public.retirar_texto(''banda_titulo'')');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0b2');
select pg_temp.sin_lectura('Una persona con sesión sin rol NO ve los textos del panel',
  'select count(*) from public.textos where clave in (''banda_titulo'', ''banda_texto'')');
select pg_temp.debe_fallar('Una persona con sesión sin rol NO guarda textos',
  'select public.guardar_texto(''banda_texto'', ''HACKEADO'')');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0c3');      -- asistente
select pg_temp.con_permiso('El asistente SÍ guarda un texto (queda en el sitio)',
  'select public.guardar_texto(''banda_texto'', ''  PRUEBA asistente  '')');
select pg_temp.debe_fallar('El asistente NO cambia la misión (solo administradores)',
  'select public.guardar_texto(''nosotros_mision'', ''PRUEBA intruso'')');
select pg_temp.debe_fallar('El asistente NO vuelve la historia al original (solo administradores)',
  'select public.retirar_texto(''nosotros_historia'')');
select pg_temp.sin_escritura('El asistente NO cambia textos directo',
  'update public.textos set publicado = ''HACKEADO'' where clave = ''banda_titulo''');
select pg_temp.debe_fallar('NO se guarda un texto más largo que su máximo',
  'select public.guardar_texto(''nivel_basico_frase'', repeat(''x'', 151))');
select pg_temp.debe_fallar('NO se guarda una cifra con letras',
  'select public.guardar_texto(''cifra_integrantes'', ''25a'')');
select pg_temp.debe_fallar('NO se guarda un texto de una línea con saltos de línea',
  'select public.guardar_texto(''banda_titulo'', E''uno\ndos'')');
select pg_temp.debe_fallar('NO se guarda una lista de más de 15 puntos',
  'select public.guardar_texto(''nivel_basico_lista'', repeat(E''punto\n'', 16))');
select pg_temp.debe_fallar('NO se guarda un texto que no existe',
  'select public.guardar_texto(''no_existe'', ''hola'')');
select pg_temp.con_permiso('El asistente SÍ guarda una lista (se quitan las líneas en blanco)',
  'select public.guardar_texto(''nivel_basico_lista'', E''PRUEBA uno\n\n\nPRUEBA dos'')');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0a1');      -- administrador
select pg_temp.con_permiso('El administrador SÍ cambia la misión',
  'select public.guardar_texto(''nosotros_mision'', ''PRUEBA misión'')');
select pg_temp.con_permiso('El administrador SÍ vuelve un texto al original',
  'select public.retirar_texto(''banda_titulo'')');

select pg_temp.salir();
insert into r (prueba, resultado, detalle)
select 'Los textos quedaron en el sitio, limpios y con quién los cambió',
  case when (select publicado from public.textos where clave = 'banda_texto') = 'PRUEBA asistente'
        and (select publicado_por from public.textos where clave = 'banda_texto') = '00000000-0000-0000-0000-00000000c0c3'
        and (select publicado from public.textos where clave = 'nivel_basico_lista') = E'PRUEBA uno\nPRUEBA dos'
        and (select publicado from public.textos where clave = 'nosotros_mision') = 'PRUEBA misión'
        and (select publicado from public.textos where clave = 'banda_titulo') is null
       then 'OK' else 'FALLA' end, '';
insert into r (prueba, resultado, detalle)
select 'Cada cambio de texto quedó en el registro con quién lo hizo',
  case when count(*) filter (where detalle->>'operacion' = 'guardar' and usuario_id = '00000000-0000-0000-0000-00000000c0c3') = 2
        and count(*) filter (where detalle->>'operacion' = 'guardar' and usuario_id = '00000000-0000-0000-0000-00000000c0a1') = 1
        and count(*) filter (where detalle->>'operacion' = 'original' and usuario_id = '00000000-0000-0000-0000-00000000c0a1') = 1
       then 'OK' else 'FALLA' end, count(*) || ' registros'
from public.registro_cambios
where accion = 'texto' and detalle->>'clave' in ('banda_texto', 'banda_titulo', 'nivel_basico_lista', 'nosotros_mision');

-- ===================================================== Fotos, videos y flyers (carpeta «medios»)
select pg_temp.salir();
insert into r (prueba, resultado, detalle)
select 'La carpeta medios es pública para ver, con límite de 25 MB y solo fotos y videos',
  case when public and file_size_limit = 26214400
        and allowed_mime_types @> array['image/webp', 'video/mp4']
        and not (allowed_mime_types && array['text/html', 'image/svg+xml', 'application/javascript'])
       then 'OK' else 'FALLA' end, ''
from storage.buckets where id = 'medios';
-- Archivos de prueba como si ya estuvieran subidos
insert into storage.objects (bucket_id, name) values
  ('medios', 'secciones/prueba-foto.webp'), ('medios', 'salidas/prueba-flyer.webp');

select pg_temp.visitante();
select pg_temp.sin_escritura('El visitante NO sube archivos',
  'insert into storage.objects (bucket_id, name) values (''medios'', ''secciones/intruso.webp'')');
select pg_temp.sin_lectura('El visitante NO lista los archivos de la carpeta',
  'select count(*) from storage.objects where bucket_id = ''medios''');
select pg_temp.sin_escritura('El visitante NO pone fotos en el sitio',
  'select public.guardar_medio(''nosotros_foto'', ''secciones/prueba-foto.webp'', ''PRUEBA intruso'')');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0b2');
select pg_temp.sin_escritura('Una persona con sesión sin rol NO sube archivos',
  'insert into storage.objects (bucket_id, name) values (''medios'', ''secciones/intruso.webp'')');
select pg_temp.debe_fallar('Una persona con sesión sin rol NO pone fotos en el sitio',
  'select public.guardar_medio(''nosotros_foto'', ''secciones/prueba-foto.webp'', ''PRUEBA intruso'')');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0c3');      -- asistente
select pg_temp.con_permiso('El asistente SÍ sube un archivo a secciones/',
  'insert into storage.objects (bucket_id, name) values (''medios'', ''secciones/prueba-asistente.webp'')');
select pg_temp.sin_escritura('Nadie sube archivos fuera de secciones/ y salidas/',
  'insert into storage.objects (bucket_id, name) values (''medios'', ''otra/prueba.webp'')');
select pg_temp.debe_fallar('NO se pone en el sitio un archivo que no se subió',
  'select public.guardar_medio(''nosotros_foto'', ''secciones/no-existe.webp'', ''PRUEBA foto'')');
select pg_temp.debe_fallar('NO se pone una foto donde va un video',
  'select public.guardar_medio(''portada_video'', ''secciones/prueba-foto.webp'', '''')');
select pg_temp.debe_fallar('NO se pone una foto sin describirla',
  'select public.guardar_medio(''nosotros_foto'', ''secciones/prueba-foto.webp'', '''')');
select pg_temp.debe_fallar('NO se acepta una ruta fuera de la carpeta',
  'select public.guardar_medio(''nosotros_foto'', ''../otra/prueba.webp'', ''PRUEBA foto'')');
select pg_temp.con_permiso('El asistente SÍ pone una foto en Nosotros',
  'select public.guardar_medio(''nosotros_foto'', ''secciones/prueba-foto.webp'', ''PRUEBA el grupo en ruta'')');

select pg_temp.salir();
select pg_temp.visitante();
insert into r (prueba, resultado, detalle)
select 'El visitante SÍ ve la foto puesta en Nosotros', case when count(*) = 1 then 'OK' else 'FALLA' end, count(*) || ' visibles'
from public.medios where clave = 'nosotros_foto' and ruta = 'secciones/prueba-foto.webp';
select pg_temp.sin_lectura('El visitante NO ve quién puso las fotos',
  'select count(actualizado_por) from public.medios');
select pg_temp.sin_escritura('El visitante NO cambia fotos directo',
  'update public.medios set ruta = null where clave = ''nosotros_foto''');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0c3');      -- asistente
select pg_temp.con_permiso('El asistente SÍ quita una foto del sitio',
  'select public.quitar_medio(''nosotros_foto'')');
select pg_temp.debe_fallar('En el espacio del video del jersey NO se pone una foto',
  'select public.guardar_medio(''jersey_video'', ''secciones/prueba-foto.webp'', ''PRUEBA foto'')');
select pg_temp.debe_fallar('NO se guarda una salida con un flyer que no se subió',
  'insert into public.salidas (titulo, fecha, flyer_ruta, flyer_alt) values (''PRUEBA-FLYER-MAL'', now() + interval ''6 days'', ''salidas/no-existe.webp'', ''PRUEBA'')');
select pg_temp.debe_fallar('NO se guarda una salida con un flyer fuera de su carpeta',
  'insert into public.salidas (titulo, fecha, flyer_ruta, flyer_alt) values (''PRUEBA-FLYER-MAL'', now() + interval ''6 days'', ''secciones/prueba-foto.webp'', ''PRUEBA'')');
select pg_temp.con_permiso('El asistente SÍ crea una salida con flyer',
  'insert into public.salidas (titulo, fecha, flyer_ruta, flyer_alt) values (''PRUEBA-SALIDA-FLYER'', now() + interval ''6 days'', ''salidas/prueba-flyer.webp'', ''PRUEBA flyer de la salida'')');

select pg_temp.salir();
select pg_temp.visitante();
insert into r (prueba, resultado, detalle)
select 'El visitante SÍ ve el flyer de una salida publicada', case when count(*) = 1 then 'OK' else 'FALLA' end, count(*) || ' visibles'
from public.salidas where titulo = 'PRUEBA-SALIDA-FLYER' and flyer_ruta = 'salidas/prueba-flyer.webp';

select pg_temp.salir();
insert into r (prueba, resultado, detalle)
select 'Poner y quitar la foto quedó en el registro y la foto ya no está',
  case when (select ruta from public.medios where clave = 'nosotros_foto') is null
        and (select count(*) from public.registro_cambios
              where accion = 'medio' and detalle->>'clave' = 'nosotros_foto'
                and usuario_id = '00000000-0000-0000-0000-00000000c0c3') = 2
       then 'OK' else 'FALLA' end, '';

insert into r (prueba, resultado, detalle)
select 'Existe el espacio para el video del jersey', case when count(*) = 1 then 'OK' else 'FALLA' end, count(*) || ' filas'
from public.medios where clave = 'jersey_video' and tipo = 'video';

insert into r (prueba, resultado, detalle)
select 'Existen los siete espacios de fotos de fondo de las secciones', case when count(*) = 7 then 'OK' else 'FALLA' end, count(*) || ' filas'
from public.medios where clave like 'fondo\_%' and tipo = 'imagen';

-- ===================================================== Aliados y patrocinadores (logos del pie)
-- c0a1 = administrador; c0c3 = asistente; c0b2 = con sesión sin rol.
select pg_temp.salir();
insert into storage.objects (bucket_id, name) values
  ('medios', 'aliados/prueba-logo.webp'), ('medios', 'aliados/prueba-oculto.png');

select pg_temp.visitante();
select pg_temp.sin_escritura('El visitante NO agrega aliados',
  'insert into public.aliados (nombre, logo_ruta) values (''PRUEBA-ALIADO-INTRUSO'', ''aliados/prueba-logo.webp'')');
select pg_temp.sin_escritura('El visitante NO sube logos',
  'insert into storage.objects (bucket_id, name) values (''medios'', ''aliados/intruso.webp'')');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0b2');
select pg_temp.sin_escritura('Una persona con sesión sin rol NO agrega aliados',
  'insert into public.aliados (nombre, logo_ruta) values (''PRUEBA-ALIADO-INTRUSO'', ''aliados/prueba-logo.webp'')');
select pg_temp.sin_escritura('Una persona con sesión sin rol NO sube logos',
  'insert into storage.objects (bucket_id, name) values (''medios'', ''aliados/intruso.webp'')');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0c3');      -- asistente
select pg_temp.con_permiso('El asistente SÍ sube un logo a aliados/',
  'insert into storage.objects (bucket_id, name) values (''medios'', ''aliados/prueba-asistente.webp'')');
select pg_temp.debe_fallar('NO se agrega un aliado con un logo que no se subió',
  'insert into public.aliados (nombre, logo_ruta) values (''PRUEBA-ALIADO-MAL'', ''aliados/no-existe.webp'')');
select pg_temp.debe_fallar('NO se agrega un aliado con un logo fuera de su carpeta',
  'insert into public.aliados (nombre, logo_ruta) values (''PRUEBA-ALIADO-MAL'', ''secciones/prueba-foto.webp'')');
select pg_temp.debe_fallar('NO se acepta un enlace que no empiece por https://',
  'insert into public.aliados (nombre, logo_ruta, enlace) values (''PRUEBA-ALIADO-MAL'', ''aliados/prueba-logo.webp'', ''javascript:alert(1)'')');
select pg_temp.con_permiso('El asistente SÍ agrega un aliado',
  'insert into public.aliados (nombre, logo_ruta, enlace) values (''PRUEBA-ALIADO'', ''aliados/prueba-logo.webp'', ''https://ejemplo.co'')');
select pg_temp.con_permiso('El asistente SÍ agrega un aliado oculto',
  'insert into public.aliados (nombre, logo_ruta, activo) values (''PRUEBA-ALIADO-OCULTO'', ''aliados/prueba-oculto.png'', false)');
select pg_temp.sin_escritura('El asistente NO borra aliados',
  'delete from public.aliados where nombre = ''PRUEBA-ALIADO''');
select pg_temp.sin_escritura('Nadie cambia el autor de un aliado',
  'update public.aliados set creado_por = ''00000000-0000-0000-0000-00000000c0b2'' where nombre = ''PRUEBA-ALIADO''');

select pg_temp.salir();
insert into r (prueba, resultado, detalle)
select 'El servidor pone el autor del aliado',
  case when creado_por = '00000000-0000-0000-0000-00000000c0c3' then 'OK' else 'FALLA' end, ''
from public.aliados where nombre = 'PRUEBA-ALIADO';

select pg_temp.visitante();
insert into r (prueba, resultado, detalle)
select 'El visitante SÍ ve el aliado activo', case when count(*) = 1 then 'OK' else 'FALLA' end, count(*) || ' visibles'
from public.aliados where nombre = 'PRUEBA-ALIADO';
select pg_temp.sin_lectura('El visitante NO ve los aliados ocultos',
  'select count(*) from public.aliados where nombre = ''PRUEBA-ALIADO-OCULTO''');
select pg_temp.sin_lectura('El visitante NO ve quién agregó los aliados',
  'select count(creado_por) from public.aliados');
select pg_temp.sin_escritura('El visitante NO cambia aliados',
  'update public.aliados set nombre = ''HACKEADO'' where nombre = ''PRUEBA-ALIADO''');
select pg_temp.sin_escritura('El visitante NO borra aliados',
  'delete from public.aliados where nombre = ''PRUEBA-ALIADO''');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0b2');
select pg_temp.sin_lectura('Una persona con sesión sin rol NO ve los aliados ocultos',
  'select count(*) from public.aliados where nombre = ''PRUEBA-ALIADO-OCULTO''');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0a1');      -- administrador
select pg_temp.con_permiso('El administrador SÍ borra un aliado',
  'delete from public.aliados where nombre = ''PRUEBA-ALIADO-OCULTO''');

select pg_temp.salir();
insert into r (prueba, resultado, detalle)
select 'Agregar y borrar aliados quedó en el registro',
  case when (select count(*) from public.registro_cambios
              where accion = 'aliado' and detalle->>'nombre' like 'PRUEBA-ALIADO%') = 3
        and not exists (select 1 from public.aliados where nombre = 'PRUEBA-ALIADO-OCULTO')
       then 'OK' else 'FALLA' end, '';

-- ===================================================== Tienda oficial (catálogo de productos)
-- c0a1 = administrador; c0c3 = asistente; c0b2 = con sesión sin rol.
select pg_temp.salir();
insert into storage.objects (bucket_id, name) values ('medios', 'tienda/prueba-producto.webp');

select pg_temp.visitante();
select pg_temp.sin_escritura('El visitante NO agrega productos',
  'insert into public.productos (nombre) values (''PRUEBA-PRODUCTO-INTRUSO'')');
select pg_temp.sin_escritura('El visitante NO sube fotos a la tienda',
  'insert into storage.objects (bucket_id, name) values (''medios'', ''tienda/intruso.webp'')');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0b2');
select pg_temp.sin_escritura('Una persona con sesión sin rol NO agrega productos',
  'insert into public.productos (nombre) values (''PRUEBA-PRODUCTO-INTRUSO'')');
select pg_temp.sin_escritura('Una persona con sesión sin rol NO sube fotos a la tienda',
  'insert into storage.objects (bucket_id, name) values (''medios'', ''tienda/intruso.webp'')');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0c3');      -- asistente
select pg_temp.con_permiso('El asistente SÍ sube una foto a tienda/',
  'insert into storage.objects (bucket_id, name) values (''medios'', ''tienda/prueba-asistente.webp'')');
select pg_temp.debe_fallar('NO se agrega un producto con una foto que no se subió',
  'insert into public.productos (nombre, foto_ruta, foto_alt) values (''PRUEBA-PRODUCTO-MAL'', ''tienda/no-existe.webp'', ''PRUEBA foto'')');
select pg_temp.debe_fallar('NO se agrega un producto con una foto fuera de su carpeta',
  'insert into public.productos (nombre, foto_ruta, foto_alt) values (''PRUEBA-PRODUCTO-MAL'', ''aliados/prueba-logo.webp'', ''PRUEBA foto'')');
select pg_temp.debe_fallar('NO se agrega una foto sin describirla',
  'insert into public.productos (nombre, foto_ruta) values (''PRUEBA-PRODUCTO-MAL'', ''tienda/prueba-producto.webp'')');
select pg_temp.debe_fallar('NO se acepta una talla que no existe',
  'insert into public.productos (nombre, tallas) values (''PRUEBA-PRODUCTO-MAL'', array[''M'', ''<script>''])');
select pg_temp.debe_fallar('NO se acepta un precio negativo',
  'insert into public.productos (nombre, precio) values (''PRUEBA-PRODUCTO-MAL'', -1)');
select pg_temp.debe_fallar('NO se acepta una disponibilidad que no existe',
  'insert into public.productos (nombre, disponibilidad) values (''PRUEBA-PRODUCTO-MAL'', ''gratis'')');
select pg_temp.con_permiso('El asistente SÍ agrega un producto con foto, precio y tallas',
  'insert into public.productos (nombre, precio, tallas, foto_ruta, foto_alt) values (''PRUEBA-PRODUCTO'', 150000, array[''XL'', ''S'', ''M'', ''S''], ''tienda/prueba-producto.webp'', ''PRUEBA jersey de frente'')');
select pg_temp.con_permiso('El asistente SÍ agrega un producto oculto',
  'insert into public.productos (nombre, visible) values (''PRUEBA-PRODUCTO-OCULTO'', false)');
select pg_temp.con_permiso('El asistente SÍ marca un producto como agotado',
  'update public.productos set disponibilidad = ''agotado'' where nombre = ''PRUEBA-PRODUCTO''');
select pg_temp.sin_escritura('El asistente NO borra productos',
  'delete from public.productos where nombre = ''PRUEBA-PRODUCTO''');
select pg_temp.sin_escritura('Nadie cambia el autor de un producto',
  'update public.productos set creado_por = ''00000000-0000-0000-0000-00000000c0b2'' where nombre = ''PRUEBA-PRODUCTO''');

select pg_temp.salir();
insert into r (prueba, resultado, detalle)
select 'El servidor pone el autor y ordena las tallas sin repetir',
  case when creado_por = '00000000-0000-0000-0000-00000000c0c3' and tallas = array['S', 'M', 'XL']::text[]
       then 'OK' else 'FALLA' end, array_to_string(tallas, ',')
from public.productos where nombre = 'PRUEBA-PRODUCTO';

select pg_temp.visitante();
insert into r (prueba, resultado, detalle)
select 'El visitante SÍ ve el producto visible', case when count(*) = 1 then 'OK' else 'FALLA' end, count(*) || ' visibles'
from public.productos where nombre = 'PRUEBA-PRODUCTO';
select pg_temp.sin_lectura('El visitante NO ve los productos ocultos',
  'select count(*) from public.productos where nombre = ''PRUEBA-PRODUCTO-OCULTO''');
select pg_temp.sin_lectura('El visitante NO ve quién agregó los productos',
  'select count(creado_por) from public.productos');
select pg_temp.sin_escritura('El visitante NO cambia precios',
  'update public.productos set precio = 1 where nombre = ''PRUEBA-PRODUCTO''');
select pg_temp.sin_escritura('El visitante NO borra productos',
  'delete from public.productos where nombre = ''PRUEBA-PRODUCTO''');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0b2');
select pg_temp.sin_lectura('Una persona con sesión sin rol NO ve los productos ocultos',
  'select count(*) from public.productos where nombre = ''PRUEBA-PRODUCTO-OCULTO''');
select pg_temp.sin_escritura('Una persona con sesión sin rol NO cambia precios',
  'update public.productos set precio = 1 where nombre = ''PRUEBA-PRODUCTO''');

select pg_temp.salir();
select pg_temp.entrar('00000000-0000-0000-0000-00000000c0a1');      -- administrador
select pg_temp.con_permiso('El administrador SÍ borra un producto',
  'delete from public.productos where nombre = ''PRUEBA-PRODUCTO-OCULTO''');

select pg_temp.salir();
insert into r (prueba, resultado, detalle)
select 'Agregar, cambiar y borrar productos quedó en el registro',
  case when (select count(*) from public.registro_cambios
              where accion = 'producto' and detalle->>'nombre' like 'PRUEBA-PRODUCTO%') = 4
        and not exists (select 1 from public.productos where nombre = 'PRUEBA-PRODUCTO-OCULTO')
       then 'OK' else 'FALLA' end,
  -- Detalle para revisar una falla: cada registro (operación y nombre) y si el oculto sigue
  coalesce((select string_agg(detalle->>'operacion' || ':' || (detalle->>'nombre'), ', ' order by id)
              from public.registro_cambios
             where accion = 'producto' and detalle->>'nombre' like 'PRUEBA-PRODUCTO%'), 'sin registros')
    || ' | oculto sigue: ' || exists (select 1 from public.productos where nombre = 'PRUEBA-PRODUCTO-OCULTO');

-- ===================================================== Resultado
select pg_temp.salir();
select n, resultado, prueba, detalle from r order by n;
rollback;
