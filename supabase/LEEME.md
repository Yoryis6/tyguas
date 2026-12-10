# Base de datos (Supabase)

| Archivo o carpeta | Para qué sirve |
|---|---|
| `migrations/` | Cada cambio de la base, en orden (un archivo nuevo por cambio). Las que ya se aplicaron **no se modifican**: se crea otra. |
| `MODELO-TABLA-SEGURA.sql` | Modelo para crear tablas nuevas sin dejar puertas abiertas (copiar a `migrations/`, ajustar y aplicar). |
| `tests/permisos.sql` | Ataques simulados: comprueba qué puede y qué NO puede hacer cada tipo de usuario. Corre solo cada lunes y se puede correr a mano. Se deshace solo. |
| `functions/` | Funciones del servidor (Edge Functions), si el proyecto las usa. Sus claves van en los secretos de Supabase. |

## Cómo aplicar una migración
1. Supabase → tu proyecto → **SQL Editor** → **New query**.
2. Pega el archivo completo de la migración y pulsa **Run**.
3. Pega `tests/permisos.sql` completo y pulsa **Run**: todas las filas deben decir **OK**.

## Si una prueba sale en FALLA o con error
- **FALLA** en una regla general (permisos o RLS): la base tiene una puerta abierta; se corrige con una migración nueva.
- **Error «permission denied»**: casi siempre es la protección funcionando y la prueba no lo esperaba. Se corrige la prueba usando `pg_temp.sin_lectura()` o `pg_temp.sin_escritura()`. **No** se aplica el `GRANT` que sugiere Supabase.
- **Cuenta distinta a la esperada**: revisa que la prueba cuente solo sus datos de prueba (en la base real ya hay datos).

## Enlace del grupo de WhatsApp (TYGUAS)
El enlace **no va en el código ni en GitHub** (el repositorio es público). Se guarda solo en la base,
en la tabla privada `ajustes_privados`, y la función `inscribirse` lo entrega después de cada
inscripción exitosa. Para cargarlo o cambiarlo (por ejemplo, si se restablece el enlace del grupo),
en Supabase → SQL Editor:

```sql
insert into public.ajustes_privados (clave, valor)
values ('enlace_grupo_whatsapp', 'PEGA-AQUÍ-EL-ENLACE')
on conflict (clave) do update set valor = excluded.valor, actualizado_en = now();
```

El enlace debe empezar por `https://chat.whatsapp.com/`; si no, el sitio no muestra el botón y la
persona ve el mensaje «uno de los líderes te escribirá».

## Cuentas del panel de líderes (`/panel`)
Nadie se puede registrar solo: el administrador crea cada cuenta. Dos pasos:

1. Supabase → **Authentication** → **Users** → **Add user** → **Create new user**: escribe el correo
   del líder, una contraseña (la persona la guarda en su gestor de contraseñas; nunca se manda por
   chat ni se escribe en el código) y deja marcado **Auto Confirm User**.
2. Supabase → **SQL Editor**: dale permiso de líder (cambia el correo y el nombre):

```sql
insert into public.lideres (usuario_id, nombre, rol)
select id, 'Nombre del líder', 'administrador' from auth.users where email = 'correo@del-lider.com';
```

Para quitarle el acceso a alguien sin borrar su historial en el registro de cambios:

```sql
update public.lideres set activo = false
where usuario_id = (select id from auth.users where email = 'correo@del-lider.com');
```
