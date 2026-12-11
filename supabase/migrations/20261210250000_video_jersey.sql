-- Video del jersey — 2026-12-10
-- Pedido del usuario: «que el video del jersey se reproduzca en el inicio, al lado del jersey».
-- El video no se sube al repositorio (es público; decisión del 2026-12-09): lo suben los líderes
-- desde /panel → Textos y fotos a la carpeta «medios» de Supabase, como el video de la portada.
-- Solo agrega un espacio nuevo en la tabla «medios»; los permisos y funciones ya existen
-- (20261210240000_textos_directos_y_medios.sql). La clave es la misma del atributo
-- data-medio="jersey_video" en index.html.

insert into public.medios (clave, seccion, etiqueta, tipo, orden, ayuda) values
  ('jersey_video', 'Jersey', 'Video del jersey', 'video', 15,
   'Se ve al lado del jersey oficial, con botones para pausar y activar el sonido. MP4 o WebM, máximo 25 MB.')
on conflict (clave) do nothing;
