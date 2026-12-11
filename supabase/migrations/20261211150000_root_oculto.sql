-- =====================================================================
-- Equipo: la cuenta root solo la ve el root — 2026-12-11
-- =====================================================================
-- Decisión del usuario: la cuenta «Super root» es su cuenta de pruebas. Cuando Pablo (principal)
-- o cualquier administrador abre /panel → Equipo, NO debe verla: solo ven a los administradores y
-- asistentes. Quien entra como root sí ve a todo el equipo (y a todos los inscritos, como antes).
-- Reemplaza la política «admins ven el equipo» de 20261210190000_roles.sql. La política
-- «lider ve su fila» sigue igual: cada líder ve siempre su propia fila.

drop policy if exists "admins ven el equipo" on public.lideres;
create policy "admins ven el equipo" on public.lideres
  for select to authenticated
  using ((select public.es_admin()) and (rol <> 'root' or (select public.mi_rol()) = 'root'));
