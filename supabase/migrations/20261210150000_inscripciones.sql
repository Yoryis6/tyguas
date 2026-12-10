-- =====================================================================
-- Inscripciones de ciclistas nuevos («Únete al grupo») — 2026-12-10
-- =====================================================================
-- Aprobado por el usuario el 2026-12-10 y ampliado ese mismo día con su especificación
-- formulario.md (formulario por pasos, en la página inscripcion.html). Crea:
--   1. lideres            → quién puede entrar al panel (Leonel, Pablo y quienes ellos designen).
--   2. es_lider()         → «¿la persona con sesión es líder activo?» (la usan las políticas).
--   3. ajustes_privados   → valores que nunca salen del servidor (enlace del grupo de WhatsApp).
--   4. inscripciones      → la inscripción completa, con datos de salud y de emergencia.
--   5. inscribirse(datos) → única puerta de entrada del formulario público: valida, guarda y
--                           SOLO entonces devuelve el enlace del grupo.
-- Reglas que cumple (CLAUDE.md): datos médicos solo para líderes (regla 1), autorización de
-- la Ley 1581 obligatoria (regla 2), fotos de menores con autorización (regla 3), sin dirección
-- de residencia (regla 4), inscripciones en solo lectura para el panel (regla 7) y enlace del
-- grupo fuera del HTML y de GitHub.
-- Diferencias con formulario.md (para no pedir datos innecesarios, Ley 1581 art. 4 «finalidad»):
-- sin número de documento ni foto de la bicicleta; ciudad sin departamento ni país.
-- Esta migración NO guarda el enlace del grupo: se carga aparte en Supabase (ver supabase/LEEME.md).

-- ===================================================== 1) Líderes del panel
create table public.lideres (
  usuario_id  uuid primary key references auth.users (id) on delete cascade,
  nombre      text not null check (char_length(nombre) between 2 and 80),
  rol         text not null default 'lider' check (rol in ('lider', 'administrador')),
  activo      boolean not null default true,
  creado_en   timestamptz not null default now()
);

revoke all on public.lideres from anon, authenticated;
grant select on public.lideres to authenticated;
alter table public.lideres enable row level security;

-- Cada líder solo ve su propia fila (para saber su rol en el panel). Nadie la cambia desde
-- la API: los líderes se agregan como dueño en Supabase → SQL Editor.
create policy "lider ve su fila" on public.lideres
  for select to authenticated using (usuario_id = (select auth.uid()));

-- ===================================================== 2) ¿Es líder activo?
create function public.es_lider() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lideres
    where usuario_id = (select auth.uid()) and activo
  );
$$;

revoke all on function public.es_lider() from public, anon;
grant execute on function public.es_lider() to authenticated;

-- ===================================================== 3) Ajustes privados
-- Sin permisos ni políticas para nadie de la API: solo lo leen las funciones del servidor.
create table public.ajustes_privados (
  clave           text primary key check (char_length(clave) between 2 and 60),
  valor           text not null,
  actualizado_en  timestamptz not null default now()
);

revoke all on public.ajustes_privados from anon, authenticated;
alter table public.ajustes_privados enable row level security;

-- ===================================================== 4) Inscripciones
create table public.inscripciones (
  id                     bigint generated always as identity primary key,
  -- Número de inscripción que se le muestra a la persona (no revela cuántos inscritos hay)
  codigo                 uuid not null default gen_random_uuid() unique,

  -- Paso 1. Datos personales
  nombres                text not null check (char_length(nombres) between 2 and 60),
  apellidos              text not null check (char_length(apellidos) between 2 and 60),
  fecha_nacimiento       date not null check (fecha_nacimiento >= date '1920-01-01'),
  genero                 text check (genero is null or genero in ('masculino', 'femenino', 'no_especifica')),
  ciudad                 text not null check (char_length(ciudad) between 2 and 60),
  -- Barrio o localidad, nunca la dirección de residencia (regla 4)
  barrio                 text check (barrio is null or char_length(barrio) <= 80),

  -- Paso 2. Contacto
  celular                text not null check (celular ~ '^3[0-9]{9}$'),
  correo                 text not null check (char_length(correo) <= 160
                                              and correo ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  instagram              text check (instagram is null or instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  contacto_preferido     text not null check (contacto_preferido in ('whatsapp', 'llamada', 'correo')),

  -- Paso 3. Emergencia y salud (solo los ven los líderes)
  emergencia_nombre      text not null check (char_length(emergencia_nombre) between 3 and 120),
  emergencia_parentesco  text not null check (char_length(emergencia_parentesco) between 2 and 40),
  emergencia_celular     text not null check (emergencia_celular ~ '^(3[0-9]{9}|60[0-9]{8})$'),
  emergencia_alterno     text check (emergencia_alterno is null or emergencia_alterno ~ '^(3[0-9]{9}|60[0-9]{8})$'),
  -- Datos sensibles (Ley 1581 art. 5): voluntarios, porque el Decreto 1377 de 2013 (art. 6)
  -- prohíbe condicionar una actividad a entregarlos.
  tipo_sangre            text check (tipo_sangre is null or tipo_sangre in ('O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-')),
  eps                    text check (eps is null or char_length(eps) between 2 and 80),
  salud_consideracion    text not null check (salud_consideracion in ('si', 'no', 'prefiero_no')),
  salud_detalle          text check (salud_detalle is null or char_length(salud_detalle) <= 500),

  -- Menores de edad: padre, madre o acudiente (lo exige la función inscribirse)
  acudiente_nombre       text check (acudiente_nombre is null or char_length(acudiente_nombre) between 3 and 120),
  acudiente_relacion     text check (acudiente_relacion is null or char_length(acudiente_relacion) between 2 and 40),
  acudiente_celular      text check (acudiente_celular is null or acudiente_celular ~ '^(3[0-9]{9}|60[0-9]{8})$'),
  acudiente_correo       text check (acudiente_correo is null or (char_length(acudiente_correo) <= 160
                                     and acudiente_correo ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  acudiente_autoriza     boolean,

  -- Paso 4. Experiencia en MTB
  practica_actualmente   boolean not null,
  tiempo_practica        text not null check (tiempo_practica in ('comenzando', 'menos_6m', '6m_1a', '1a_3a', 'mas_3a')),
  nivel                  text not null check (nivel in ('principiante', 'intermedio', 'avanzado', 'competitivo')),
  frecuencia             text not null check (frecuencia in ('1_semana', '2_semana', '3_4_semana', 'mas_4_semana', 'ocasional')),
  distancia_habitual     text check (distancia_habitual is null or distancia_habitual in ('menos_15', '15_30', '30_50', '50_80', 'mas_80', 'depende')),
  terrenos               text[] not null check (cardinality(terrenos) between 1 and 7 and terrenos <@
                           array['senderos', 'montana', 'rurales', 'trochas', 'descensos', 'ascensos', 'mixtas']),
  ha_competido           boolean not null,
  rutas_montana          boolean not null,

  -- Paso 5. Bicicleta y equipo
  bici_marca             text not null check (char_length(bici_marca) between 2 and 40),
  bici_modelo            text check (bici_modelo is null or char_length(bici_modelo) <= 60),
  bici_tipo              text not null check (bici_tipo in ('rigida', 'doble', 'xc', 'trail', 'enduro', 'downhill', 'electrica', 'otra')),
  bici_rodada            text not null check (bici_rodada in ('26', '27.5', '29', 'otra')),
  bici_material          text check (bici_material is null or bici_material in ('aluminio', 'carbono', 'acero', 'otro', 'no_se')),
  bici_frenos            text not null check (bici_frenos in ('disco_hidraulico', 'disco_mecanico', 'v_brake', 'otro')),
  bici_suspension        text not null check (bici_suspension in ('rigida', 'delantera', 'doble')),
  tiene_casco            boolean not null,
  tiene_hidratacion      boolean not null,
  tiene_guantes          boolean,
  tiene_herramientas     boolean,
  tiene_luces            boolean,

  -- Paso 6. Disponibilidad y preferencias
  dias                   text[] not null check (cardinality(dias) between 1 and 7 and dias <@
                           array['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo']),
  horario                text not null check (horario in ('madrugada', 'manana', 'tarde', 'noche')),
  distancia_preferida    text not null check (distancia_preferida in ('menos_15', '15_30', '30_50', '50_80', 'mas_80', 'depende')),
  actividades            text[] not null check (cardinality(actividades) between 1 and 6 and actividades <@
                           array['recreativas', 'entrenamientos', 'montana', 'competencias', 'eventos', 'integracion']),
  quiere_competir        text check (quiere_competir is null or quiere_competir in ('si', 'no', 'tal_vez')),
  como_conocio           text check (como_conocio is null or como_conocio in ('whatsapp', 'facebook', 'instagram', 'amigo', 'en_ruta', 'otro')),

  -- Autorizaciones (se guarda cuándo se dieron, para poder demostrarlas)
  acepta_datos           boolean not null check (acepta_datos),
  acepta_normas          boolean not null check (acepta_normas),
  acepta_riesgos         boolean not null check (acepta_riesgos),
  confirma_informacion   boolean not null check (confirma_informacion),
  acepta_fotos           boolean not null default false,
  autorizaciones_en      timestamptz not null default now(),

  -- Lo pone el servidor, no el navegador
  estado                 text not null default 'pendiente'
                           check (estado in ('pendiente', 'aprobado', 'rechazado', 'inactivo')),
  creada_en              timestamptz not null default now(),
  actualizada_en         timestamptz not null default now()
);

create index inscripciones_celular on public.inscripciones (celular);
create index inscripciones_correo on public.inscripciones (correo);
create index inscripciones_creada_en on public.inscripciones (creada_en);

-- Nadie escribe directo en la tabla: el formulario entra por la función inscribirse().
-- Los líderes con sesión la leen en solo lectura (regla 7). Cambiar el estado (aprobar,
-- rechazar) llegará con el panel, en otra migración.
revoke all on public.inscripciones from anon, authenticated;
grant select on public.inscripciones to authenticated;
alter table public.inscripciones enable row level security;

create policy "lideres leen inscripciones" on public.inscripciones
  for select to authenticated using ((select public.es_lider()));

-- ===================================================== 5) Formulario público
-- Recibe todo el formulario en un solo objeto JSON («datos»).
-- security definer: corre con permisos del dueño para poder guardar y leer el enlace, por eso
-- valida adentro y no devuelve nada más que el número de inscripción y el enlace del grupo.
-- Los mensajes con «raise exception» son para la persona (en español); el navegador los muestra.
create function public.inscribirse(datos jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_celular     text;
  v_emergencia  text;
  v_alterno     text;
  v_acudiente   text;
  v_correo      text := lower(trim(coalesce(datos->>'correo', '')));
  v_nacimiento  date;
  v_edad        integer;
  v_menor       boolean;
  v_codigo      uuid;
  v_enlace      text;
begin
  if datos is null or jsonb_typeof(datos) <> 'object' or length(datos::text) > 20000 then
    raise exception 'No pudimos leer el formulario. Recarga la página e intenta de nuevo.';
  end if;

  -- Campo trampa invisible: solo lo llenan los robots. Se responde «ok» sin guardar nada.
  if coalesce(datos->>'sitio_web', '') <> '' then
    return jsonb_build_object('ok', true);
  end if;

  -- Autorizaciones obligatorias
  if (datos->'acepta_datos') is distinct from 'true'::jsonb then
    raise exception 'Debes autorizar el tratamiento de tus datos personales para inscribirte.';
  end if;
  if (datos->'acepta_normas') is distinct from 'true'::jsonb
     or (datos->'acepta_riesgos') is distinct from 'true'::jsonb
     or (datos->'confirma_informacion') is distinct from 'true'::jsonb then
    raise exception 'Debes aceptar las normas, el reconocimiento de riesgos y confirmar tu información.';
  end if;

  -- Teléfonos: solo dígitos y sin el indicativo +57
  v_celular    := regexp_replace(coalesce(datos->>'celular', ''), '[^0-9]', '', 'g');
  v_emergencia := regexp_replace(coalesce(datos->>'emergencia_celular', ''), '[^0-9]', '', 'g');
  v_alterno    := nullif(regexp_replace(coalesce(datos->>'emergencia_alterno', ''), '[^0-9]', '', 'g'), '');
  v_acudiente  := nullif(regexp_replace(coalesce(datos->>'acudiente_celular', ''), '[^0-9]', '', 'g'), '');
  if length(v_celular) = 12 and left(v_celular, 2) = '57' then v_celular := substr(v_celular, 3); end if;
  if length(v_emergencia) = 12 and left(v_emergencia, 2) = '57' then v_emergencia := substr(v_emergencia, 3); end if;
  if length(v_alterno) = 12 and left(v_alterno, 2) = '57' then v_alterno := substr(v_alterno, 3); end if;
  if length(v_acudiente) = 12 and left(v_acudiente, 2) = '57' then v_acudiente := substr(v_acudiente, 3); end if;

  if v_celular !~ '^3[0-9]{9}$' then
    raise exception 'Escribe tu celular de 10 dígitos (empieza por 3).';
  end if;
  if v_correo !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Revisa tu correo electrónico.';
  end if;
  if v_emergencia !~ '^(3[0-9]{9}|60[0-9]{8})$' then
    raise exception 'Escribe el número del contacto de emergencia (10 dígitos).';
  end if;
  if v_emergencia = v_celular then
    raise exception 'El contacto de emergencia debe tener un número distinto al tuyo.';
  end if;

  -- Fecha de nacimiento y edad
  begin
    v_nacimiento := (datos->>'fecha_nacimiento')::date;
  exception when others then
    v_nacimiento := null;
  end;
  if v_nacimiento is null or v_nacimiento > current_date
     or v_nacimiento < (current_date - interval '100 years') then
    raise exception 'Revisa tu fecha de nacimiento.';
  end if;
  v_edad := extract(year from age(current_date, v_nacimiento));
  v_menor := v_edad < 18;

  -- Menores de edad: datos y autorización del padre, madre o acudiente
  if v_menor then
    if coalesce(trim(datos->>'acudiente_nombre'), '') = ''
       or coalesce(trim(datos->>'acudiente_relacion'), '') = ''
       or coalesce(v_acudiente, '') !~ '^(3[0-9]{9}|60[0-9]{8})$'
       or coalesce(trim(datos->>'acudiente_correo'), '') = '' then
      raise exception 'Como eres menor de edad, escribe el nombre, la relación, el celular y el correo de tu padre, madre o acudiente.';
    end if;
    if (datos->'acudiente_autoriza') is distinct from 'true'::jsonb then
      raise exception 'Tu padre, madre o acudiente debe autorizar tu participación y el tratamiento de tus datos.';
    end if;
  end if;

  -- Registros repetidos y envíos masivos
  if exists (select 1 from public.inscripciones
             where (celular = v_celular or correo = v_correo)
               and estado in ('pendiente', 'aprobado')) then
    raise exception 'Ya hay una inscripción con este celular o este correo. Si necesitas corregir algo, escríbele a uno de los líderes.';
  end if;
  if (select count(*) from public.inscripciones where creada_en > now() - interval '1 hour') >= 30 then
    raise exception 'Estamos recibiendo muchas inscripciones en este momento. Intenta de nuevo en un rato.';
  end if;

  -- Guardar. Si algún valor no es válido (una opción que no existe, un texto muy largo),
  -- las reglas de la tabla lo rechazan y se responde con un mensaje general.
  begin
    insert into public.inscripciones (
      nombres, apellidos, fecha_nacimiento, genero, ciudad, barrio,
      celular, correo, instagram, contacto_preferido,
      emergencia_nombre, emergencia_parentesco, emergencia_celular, emergencia_alterno,
      tipo_sangre, eps, salud_consideracion, salud_detalle,
      acudiente_nombre, acudiente_relacion, acudiente_celular, acudiente_correo, acudiente_autoriza,
      practica_actualmente, tiempo_practica, nivel, frecuencia, distancia_habitual, terrenos,
      ha_competido, rutas_montana,
      bici_marca, bici_modelo, bici_tipo, bici_rodada, bici_material, bici_frenos, bici_suspension,
      tiene_casco, tiene_hidratacion, tiene_guantes, tiene_herramientas, tiene_luces,
      dias, horario, distancia_preferida, actividades, quiere_competir, como_conocio,
      acepta_datos, acepta_normas, acepta_riesgos, confirma_informacion, acepta_fotos
    ) values (
      trim(datos->>'nombres'), trim(datos->>'apellidos'), v_nacimiento,
      nullif(datos->>'genero', ''), trim(datos->>'ciudad'), nullif(trim(datos->>'barrio'), ''),
      v_celular, v_correo, nullif(ltrim(trim(datos->>'instagram'), '@'), ''), datos->>'contacto_preferido',
      trim(datos->>'emergencia_nombre'), trim(datos->>'emergencia_parentesco'), v_emergencia, v_alterno,
      nullif(datos->>'tipo_sangre', ''), nullif(trim(datos->>'eps'), ''),
      datos->>'salud_consideracion', nullif(trim(datos->>'salud_detalle'), ''),
      case when v_menor then trim(datos->>'acudiente_nombre') end,
      case when v_menor then trim(datos->>'acudiente_relacion') end,
      case when v_menor then v_acudiente end,
      case when v_menor then lower(trim(datos->>'acudiente_correo')) end,
      case when v_menor then true end,
      (datos->>'practica_actualmente')::boolean, datos->>'tiempo_practica', datos->>'nivel',
      datos->>'frecuencia', nullif(datos->>'distancia_habitual', ''),
      array(select jsonb_array_elements_text(datos->'terrenos')),
      (datos->>'ha_competido')::boolean, (datos->>'rutas_montana')::boolean,
      trim(datos->>'bici_marca'), nullif(trim(datos->>'bici_modelo'), ''), datos->>'bici_tipo',
      datos->>'bici_rodada', nullif(datos->>'bici_material', ''), datos->>'bici_frenos',
      datos->>'bici_suspension',
      (datos->>'tiene_casco')::boolean, (datos->>'tiene_hidratacion')::boolean,
      (nullif(datos->>'tiene_guantes', ''))::boolean, (nullif(datos->>'tiene_herramientas', ''))::boolean,
      (nullif(datos->>'tiene_luces', ''))::boolean,
      array(select jsonb_array_elements_text(datos->'dias')), datos->>'horario',
      datos->>'distancia_preferida', array(select jsonb_array_elements_text(datos->'actividades')),
      nullif(datos->>'quiere_competir', ''), nullif(datos->>'como_conocio', ''),
      true, true, true, true, coalesce((datos->'acepta_fotos') = 'true'::jsonb, false)
    )
    returning codigo into v_codigo;
  exception when data_exception or integrity_constraint_violation then
    raise exception 'Revisa el formulario: hay una respuesta que falta o no es válida.';
  end;

  select valor into v_enlace from public.ajustes_privados where clave = 'enlace_grupo_whatsapp';

  return jsonb_build_object(
    'ok', true,
    'codigo', upper(left(v_codigo::text, 8)),
    'enlace_grupo', v_enlace
  );
end $$;

revoke all on function public.inscribirse(jsonb) from public;
grant execute on function public.inscribirse(jsonb) to anon, authenticated;

-- ===================================================== 6) Limpieza general (se puede repetir)
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;
