-- =====================================================================
-- Textos del sitio editables desde el panel — 2026-12-10
-- =====================================================================
-- Etapa 1 del contenido editable (decisión del usuario, 2026-12-10). Antes cada texto de la
-- portada estaba fijo en index.html y para cambiarlo había que tocar el código. Ahora:
--   * Cada bloque de texto editable tiene una fila en public.textos (el catálogo va abajo).
--   * Cualquier líder activo (asistente o más) guarda un BORRADOR desde /panel → Textos.
--   * Solo administrador, principal o root lo PUBLICAN (regla 9: los textos de identidad salen
--     solo con autorización de los líderes) o vuelven al texto original del sitio.
--   * El público lee solo lo publicado (clave y texto), nunca los borradores ni quién los hizo.
--     Mientras un bloque no tenga texto publicado, la página muestra el que trae index.html.
--   * Todo se escribe con funciones que validan dentro quién llama; nada se escribe directo.
--   * Cada guardado, publicación o retiro queda en registro_cambios.
-- El texto se pinta en la página con textContent (nunca como HTML), así que no se puede
-- inyectar código; aquí además se limita el largo y el formato.
-- Requiere 20261210150000 (es_lider), 20261210170000 (registro_cambios), 20261210190000 (es_admin)
-- y 20261210220000 (agenda, por la lista de acciones del registro).

-- ===================================================== 1) Tabla
create table public.textos (
  clave           text primary key check (clave ~ '^[a-z][a-z_]{2,40}$'),
  seccion         text not null,
  etiqueta        text not null,
  -- linea: una sola línea · parrafos: párrafos separados por una línea en blanco
  -- lista: un punto por línea · numero: solo dígitos (las cifras de la portada)
  formato         text not null check (formato in ('linea', 'parrafos', 'lista', 'numero')),
  max_caracteres  integer not null check (max_caracteres between 1 and 5000),
  orden           integer not null default 0,
  ayuda           text,
  borrador        text,
  borrador_por    uuid references auth.users (id) on delete set null,
  borrador_en     timestamptz,
  publicado       text,
  publicado_por   uuid references auth.users (id) on delete set null,
  publicado_en    timestamptz
);

-- ===================================================== 2) Permisos (nada por defecto)
revoke all on public.textos from anon, authenticated;

-- Visitante: solo la clave y el texto publicado
grant select (clave, publicado) on public.textos to anon;
-- Líderes: todo (para el panel); la política de abajo deja fuera a quien no es líder
grant select on public.textos to authenticated;

alter table public.textos enable row level security;

create policy "publico ve lo publicado" on public.textos
  for select to anon using (publicado is not null);

-- Con sesión solo los líderes (la portada siempre lee como visitante, con la clave pública)
create policy "lideres ven los textos" on public.textos
  for select to authenticated using ((select public.es_lider()));

-- ===================================================== 3) Registro de cambios
alter table public.registro_cambios drop constraint if exists registro_cambios_accion_check;
alter table public.registro_cambios add constraint registro_cambios_accion_check
  check (accion in ('actualizar_inscripcion', 'descargar_inscripciones', 'designar', 'quitar_rol',
                    'anular_codigo', 'rol_con_cuenta_externa', 'agenda', 'texto'));

-- ===================================================== 4) Guardar borrador (cualquier líder)
create function public.guardar_texto(p_clave text, p_contenido text) returns jsonb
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

  -- Normaliza: saltos de línea de Windows, espacios sobrantes y líneas en blanco repetidas
  v_texto := replace(coalesce(p_contenido, ''), E'\r', '');
  v_texto := regexp_replace(v_texto, '[ \t]+\n', E'\n', 'g');
  v_texto := regexp_replace(v_texto, '\n{3,}', E'\n\n', 'g');
  v_texto := btrim(v_texto, E' \t\n');

  if v_texto = '' then
    -- Vacío = descartar el borrador (lo publicado sigue igual)
    update public.textos set borrador = null, borrador_por = auth.uid(), borrador_en = now()
     where clave = p_clave;
    insert into public.registro_cambios (usuario_id, accion, detalle)
    values (auth.uid(), 'texto', jsonb_build_object('operacion', 'descartar', 'clave', p_clave));
    return jsonb_build_object('ok', true, 'borrador', null);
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

  update public.textos set borrador = v_texto, borrador_por = auth.uid(), borrador_en = now()
   where clave = p_clave;
  insert into public.registro_cambios (usuario_id, accion, detalle)
  values (auth.uid(), 'texto', jsonb_build_object('operacion', 'guardar', 'clave', p_clave));
  return jsonb_build_object('ok', true, 'borrador', v_texto);
end $$;

-- ===================================================== 5) Publicar (solo administradores)
create function public.publicar_texto(p_clave text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_t public.textos;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede publicar textos en el sitio.';
  end if;
  select * into v_t from public.textos where clave = p_clave;
  if not found then
    raise exception 'Ese texto no existe.';
  end if;
  if v_t.borrador is null then
    raise exception 'No hay un borrador guardado para publicar en «%».', v_t.etiqueta;
  end if;
  update public.textos
     set publicado = v_t.borrador, publicado_por = auth.uid(), publicado_en = now(),
         borrador = null, borrador_por = null, borrador_en = null
   where clave = p_clave;
  insert into public.registro_cambios (usuario_id, accion, detalle)
  values (auth.uid(), 'texto', jsonb_build_object(
    'operacion', 'publicar', 'clave', p_clave, 'anterior', v_t.publicado, 'nuevo', v_t.borrador));
  return jsonb_build_object('ok', true, 'publicado', v_t.borrador);
end $$;

-- ===================================================== 6) Volver al texto original (solo administradores)
create function public.retirar_texto(p_clave text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_t public.textos;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede cambiar lo que se publica en el sitio.';
  end if;
  select * into v_t from public.textos where clave = p_clave;
  if not found then
    raise exception 'Ese texto no existe.';
  end if;
  update public.textos set publicado = null, publicado_por = auth.uid(), publicado_en = now()
   where clave = p_clave;
  insert into public.registro_cambios (usuario_id, accion, detalle)
  values (auth.uid(), 'texto', jsonb_build_object('operacion', 'retirar', 'clave', p_clave, 'anterior', v_t.publicado));
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.guardar_texto(text, text) from public, anon;
revoke all on function public.publicar_texto(text) from public, anon;
revoke all on function public.retirar_texto(text) from public, anon;
grant execute on function public.guardar_texto(text, text) to authenticated;
grant execute on function public.publicar_texto(text) to authenticated;
grant execute on function public.retirar_texto(text) to authenticated;

-- ===================================================== 7) Catálogo de bloques editables
-- La clave es la misma del atributo data-texto en index.html. Si se agrega un bloque a la
-- página, se agrega aquí con una migración nueva.
insert into public.textos (clave, seccion, etiqueta, formato, max_caracteres, orden, ayuda) values
  ('portada_lema',          'Portada',        'Lema de la portada',                      'linea',    300,  10, 'La frase grande bajo el nombre del grupo.'),
  ('mosaico_agenda',        'Accesos',        'Cuadro «Agenda de salidas»',              'linea',    250,  20, null),
  ('mosaico_niveles',       'Accesos',        'Cuadro «Niveles de rodada»',              'linea',    250,  21, null),
  ('mosaico_seguridad',     'Accesos',        'Cuadro «Rueda seguro»',                   'linea',    250,  22, null),
  ('banda_titulo',          'Banda',          'Título de la banda de colores',           'linea',     80,  30, null),
  ('banda_texto',           'Banda',          'Texto de la banda de colores',            'linea',    300,  31, null),
  ('jersey_texto',          'Jersey',         'Texto del jersey',                        'parrafos', 800,  40, 'Precios, tallas y forma de pedido van aquí cuando estén definidos.'),
  ('nosotros_titulo',       'Nosotros',       'Título de Nosotros',                      'linea',     80,  50, null),
  ('nosotros_historia',     'Nosotros',       'Historia',                                'parrafos', 3000, 51, 'Texto de identidad: publícalo solo con la autorización de Leonel y Pablo.'),
  ('nosotros_mision',       'Nosotros',       'Misión',                                  'parrafos', 800,  52, 'Texto de identidad: publícalo solo con la autorización de Leonel y Pablo.'),
  ('nosotros_vision',       'Nosotros',       'Visión',                                  'parrafos', 800,  53, 'Texto de identidad: publícalo solo con la autorización de Leonel y Pablo.'),
  ('nosotros_valores',      'Nosotros',       'Valores',                                 'lista',    1500, 54, 'Texto de identidad: publícalo solo con la autorización de Leonel y Pablo.'),
  ('cifra_integrantes',     'Cifras',         'Número de integrantes',                   'numero',     6,  60, 'Solo el número real, sin puntos (por ejemplo 255).'),
  ('nivel_basico_frase',    'Niveles',        'Básico: frase',                           'linea',    150,  70, null),
  ('nivel_basico_lista',    'Niveles',        'Básico: requisitos',                      'lista',    800,  71, null),
  ('nivel_intermedio_frase','Niveles',        'Intermedio: frase',                       'linea',    150,  72, null),
  ('nivel_intermedio_lista','Niveles',        'Intermedio: requisitos',                  'lista',    800,  73, null),
  ('nivel_avanzado_frase',  'Niveles',        'Avanzado: frase',                         'linea',    150,  74, null),
  ('nivel_avanzado_lista',  'Niveles',        'Avanzado: requisitos',                    'lista',    800,  75, null),
  ('equipo_casco',          'Seguridad',      'Equipo: casco',                           'linea',    200,  80, null),
  ('equipo_luces',          'Seguridad',      'Equipo: luces',                           'linea',    200,  81, null),
  ('equipo_hidratacion',    'Seguridad',      'Equipo: hidratación',                     'linea',    200,  82, null),
  ('equipo_despinche',      'Seguridad',      'Equipo: kit de despinche',                'linea',    200,  83, null),
  ('seguridad_normas',      'Seguridad',      'Normas de rodada',                        'lista',    2500, 84, 'Un punto por línea. Nunca direcciones de casas ni ubicación en vivo.'),
  ('seguridad_paramo',      'Seguridad',      'Cuidado del páramo',                      'linea',    300,  85, null),
  ('unete_texto',           'Únete',          'Texto de «Únete al grupo»',               'linea',    400,  90, null),
  ('aliados_texto',         'Pie de página',  'Texto de aliados',                        'linea',    300, 100, null);

-- ===================================================== 8) Limpieza general (se puede repetir)
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;
