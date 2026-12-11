-- =====================================================================
-- Fotos de fondo para más secciones — 2026-12-11
-- =====================================================================
-- Pedido del usuario: poner fotos de fondo en algunas secciones para que el sitio se vea más
-- variado. Se agregan siete espacios a la tabla «medios» (la misma de la portada y Nosotros):
-- los líderes suben la foto desde /panel → Textos y fotos y sale detrás de la sección con una
-- capa oscura para que el texto se siga leyendo. Sin foto, la sección queda como antes.
-- Solo fotos propias o con licencia (no se publican fotos de terceros sin permiso); reglas 3 y
-- 4: menores solo con autorización escrita y nunca ubicaciones de residencia.
-- Requiere 20261210240000 (tabla medios y función guardar_medio).

insert into public.medios (clave, seccion, etiqueta, tipo, orden, ayuda) values
  ('fondo_cifras',    'Cifras',    'Foto de fondo de las cifras',            'imagen', 40, 'Se ve alrededor del recuadro blanco de las cifras, con una capa oscura. Ideal: un paisaje de páramo.'),
  ('fondo_agenda',    'Agenda',    'Foto de fondo de la agenda',             'imagen', 41, 'Se ve detrás de las tarjetas de las salidas, con una capa oscura. Usa una foto propia o con licencia.'),
  ('fondo_strava',    'Strava',    'Foto de fondo del club en Strava',       'imagen', 42, 'Se ve detrás del texto del club, con una capa oscura. Ideal: el grupo rodando.'),
  ('fondo_seguridad', 'Seguridad', 'Foto de fondo de Seguridad en ruta',     'imagen', 43, 'Se ve detrás del equipo obligatorio, con una capa oscura.'),
  ('fondo_unete',     'Únete',     'Foto de fondo de «Únete al grupo»',      'imagen', 44, 'Se ve detrás de la invitación a inscribirse, con una capa oscura. Ideal: el grupo en la cima.'),
  ('fondo_jersey',    'Jersey',    'Foto de fondo fija del jersey',          'imagen', 46, 'Queda quieta detrás de la sección del jersey mientras se baja (no se difumina), con una capa oscura.'),
  ('fondo_tienda',    'Tienda',    'Foto de fondo de la tienda',             'imagen', 45, 'Se ve detrás del título de la página de la tienda, con una capa oscura.')
on conflict (clave) do nothing;
