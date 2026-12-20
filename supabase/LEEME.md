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

## Orden de las migraciones de TYGUAS
Se aplican una por una, en este orden, y después de cada una se corre `tests/permisos.sql`:

1. `20261210150000_inscripciones.sql` (inscripciones y enlace del grupo)
2. `20261210170000_panel.sql` (estado, notas y registro de cambios)
3. `20261210190000_roles.sql` (roles y códigos de activación)
4. `20261210200000_cuentas_externas.sql` (inscribirse con Google o Microsoft)
5. `20261210210000_rol_pendiente_con_google.sql` (el rol pendiente se aplica solo al entrar con Google o Microsoft)
6. `20261210220000_agenda.sql` (agenda de salidas editable desde el panel)
7. `20261210230000_textos.sql` (textos del sitio editables desde el panel)
8. `20261210240000_textos_directos_y_medios.sql` (textos sin aprobación, fotos y videos del sitio y flyer de cada salida; crea la carpeta «medios» en Storage)
9. `20261210250000_video_jersey.sql` (espacio para el video del jersey, que se sube desde el panel)
10. `20261210260000_aliados.sql` (logos de aliados y patrocinadores que corren en el pie de la portada)
11. `20261210270000_aliados_enlace.sql` (corrige la regla del enlace de los aliados: con la anterior no se guardaba ninguno con enlace)
12. `20261211100000_tienda.sql` (tienda oficial: productos con foto, precio, tallas y disponibilidad; los pedidos llegan por WhatsApp)
13. `20261211110000_fondos_secciones.sql` (espacios para fotos de fondo en cifras, agenda, jersey (fija), Strava, seguridad, Únete y tienda)
14. `20261211120000_tienda_tallas.sql` (la base rechaza tallas que no existen; corrige dos pruebas de la tienda)
15. `20261211130000_agenda_tipo.sql` (tipo de evento en la agenda: rodada o informativo; el informativo no lleva nivel, distancia, líder ni equipo obligatorio)
16. `20261211140000_agenda_inscripcion.sql` (enlace opcional al formulario de inscripción de una rodada; la tarjeta muestra «Inscríbete»)
17. `20261211150000_root_oculto.sql` (la cuenta root solo la ve el root; principal y administradores no la ven en Equipo)
18. `20261214100000_inscripcion_informativos.sql` (los eventos informativos también conservan su enlace de inscripción)
19. `20261214110000_agenda_botones.sql` (en cada evento se elige qué botones lleva la tarjeta: «Asistiré», «Inscríbete», los dos o ninguno; «Inscríbete» exige enlace)

## Ajustes de Authentication (una sola vez)
1. **Authentication → Sign In / Providers → Email**: deja **Allow new users to sign up** ACTIVADO y
   **Confirm email** APAGADO. Es seguro: el filtro del paso 2 rechaza toda cuenta de correo que no
   traiga un código de activación válido, y una cuenta de Google o Microsoft sin rol no ve nada.
2. **Authentication → Hooks → Add hook → Before User Created** → tipo **Postgres** → función
   `public.hook_antes_de_crear_usuario` → **Create**. Sin este filtro cualquiera podría crear cuentas.
3. **Authentication → URL Configuration**: *Site URL* `https://tyguas.com` (dominio oficial desde
   el 2026-12-20); en *Redirect URLs* van `https://tyguas.com/panel` y `https://tyguas.com/inscripcion`.
   Las de `https://tyguas.pages.dev/…` se pueden dejar mientras alguien entre por esa dirección.

## Entrar e inscribirse con Google o Microsoft
Las claves secretas de Google y Microsoft se pegan **solo en Supabase** (nunca en el código ni en el chat).
La dirección de regreso que piden las dos es:
`https://qicekejixastaehvffev.supabase.co/auth/v1/callback`

**Google**
1. https://console.cloud.google.com → crea un proyecto «TYGUAS» → **APIs y servicios → Pantalla de
   consentimiento de OAuth**: tipo *Externo*, nombre «TYGUAS del Páramo», tu correo de soporte; publícala.
2. **Credenciales → Crear credenciales → ID de cliente de OAuth** → *Aplicación web* → en
   *URI de redireccionamiento autorizados* pega la dirección de regreso → **Crear**.
3. Supabase → **Authentication → Sign In / Providers → Google**: activa, pega el *Client ID* y el
   *Client Secret* → **Save**.

**Microsoft**
1. https://portal.azure.com → revisa arriba a la derecha que estés en **tu** directorio
   («Directorio predeterminado»), no en el de una empresa o universidad donde seas invitado
   (engranaje → *Directorios + suscripciones* para cambiar). No hace falta suscripción ni tarjeta.
2. **Registros de aplicaciones → Nuevo registro** → nombre «TYGUAS del Páramo», tipo *Cuentas en
   cualquier directorio organizativo y cuentas personales de Microsoft*, URI de redirección *Web* =
   la dirección de regreso → **Registrar**.
3. **Certificados y secretos → Nuevo secreto de cliente** (24 meses) → copia el *Valor*, no el
   *Id. de secreto* (el valor solo se ve una vez). **Vence en 24 meses: anotar la fecha y renovarlo.**
4. **Configuración de token → Agregar notificación opcional → Id.** → `email` y `xms_edov`.
5. Supabase → **Authentication → Sign In / Providers → Azure**: activa, pega el *Id. de aplicación
   (cliente)* (de *Información general*; si Microsoft dice «the client does not exist», ahí quedó otro
   número) y el *Valor* del secreto; *Azure Tenant URL* vacío → **Save**.

## Cuentas del panel de líderes (`/panel`)
Roles, de mayor a menor: **root** (cuenta de pruebas del dueño del sitio), **principal** (fundador;
solo uno), **administrador** (máximo 5) y **asistente**. Cada quien da o quita solo roles menores que el suyo.

**Root y principal (una sola vez, a mano):** la persona crea su cuenta entrando a `/panel` con
**Google** (verá «tu cuenta no tiene rol»; es normal). Luego, en **SQL Editor** (cambia el correo, el
nombre y el rol `root` o `principal`):

```sql
insert into public.lideres (usuario_id, nombre, correo, rol)
select id, 'Nombre', lower(email), 'principal' from auth.users
where lower(email) = 'correo@de-la-persona.com'
on conflict (usuario_id) do update set rol = excluded.rol, activo = true;
```

**Todos los demás, desde el panel:** la persona se inscribe en `/inscripcion`; un administrador
aprueba la inscripción, abre su ficha y usa **Dar rol**. Si la persona ya entró antes con Google o
Microsoft, el rol se aplica de una vez. Si no, el panel muestra un **código de activación** (vence a
los 7 días) y un mensaje para enviarle; ella entra a `/panel` → «Activar mi cuenta» con ese código.
Si la persona prefiere Google o Microsoft, no necesita el código: basta con que entre a `/panel` con
esa cuenta y el **mismo correo** de la inscripción (antes de que el código venza) y el rol le queda
puesto solo. Solo pasa si el proveedor confirma que el correo es de ella; si no, el administrador
vuelve a pulsar **Dar rol** y se aplica de una vez.

Para quitar un rol se usa el botón **Quitar** en la pestaña **Equipo**. El historial queda en el
registro de cambios.
