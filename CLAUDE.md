# CLAUDE.md — Configuración Maestra y Equipo Multi-Agente

Este archivo define las reglas de arquitectura, estilo de trabajo y roles de agentes para este proyecto. **Léelo completamente antes de ejecutar cualquier tarea o escribir código.**

> Este proyecto nació de la **plantilla de proyectos de Diomedes** (reúne lo aplicado en Infinity Systems y en la Iglesia Roca de Salvación). La guía de uso está en `LEEME-PLANTILLA.md`.

---

## 1. REGLA DE INICIO OBLIGATORIA (DISCOVERY MODE)
**Proyecto que ya existe** (la plantilla se copió encima de un proyecto avanzado): no hagas las 6 preguntas desde cero. Lee el código y los archivos que ya hay, llena tú la sección 2 y pregunta solo lo que no puedas deducir. Si el proyecto ya tenía su propio `CLAUDE.md`, `.gitignore`, `README.md`, `_headers`/`vercel.json` o mantenimiento, **combina** sin borrar nada del usuario.

Si la sección **## 2. CONTEXTO DEL PROYECTO ACTUAL** contiene `[PENDIENTE DE CONFIGURAR]`, **DETENTE**. (Los datos marcados «por definir con el usuario» no bloquean: pregúntalos cuando la tarea los necesite). No escribas código ni crees archivos todavía.
Tu primera acción será hacerme las siguientes **6 preguntas** para configurar el proyecto:
1. **Nombre y Propósito:** ¿Cómo se llama el proyecto y qué problema resuelve?
2. **Público y Conversión:** ¿Quién es el usuario ideal y cuál es la acción principal (CTA) que debe completar?
3. **Módulos y Reglas de Negocio:** ¿Qué funcionalidades críticas tiene? (ej. auth, pagos, políticas previas a acciones, paneles, APIs).
4. **Stack Tecnológico:** ¿Qué tecnologías usaremos? (ej. HTML estático + Supabase + Cloudflare Pages, que es lo que trae la plantilla; o Next.js, Flutter, Flask, etc.).
5. **Identidad Visual:** ¿Tienes paleta de colores, tipografías o 2 sitios web de referencia?
6. **Nivel de Guía:** ¿Debo explicarte paso a paso qué archivo abrir y qué código reemplazar en VS Code?

Una vez que yo responda, propone cómo quedaría la **Sección 2** y espera mi confirmación. Al confirmar, **adapta la plantilla** antes de iniciar la **Fase 1**:
1. Reemplaza cada `[PENDIENTE DE CONFIGURAR]` de todo el proyecto (búscalos con `git grep -n "PENDIENTE DE CONFIGURAR"`, o `Get-ChildItem -Recurse -File -Force | Select-String "PENDIENTE DE CONFIGURAR"` en PowerShell). Lo que yo no sepa todavía queda como «por definir con el usuario».
2. Stack: el mantenimiento ya sirve para HTML estático (`scripts/build-site.sh`) y para proyectos con `package.json` (Vite u otro: `npm run build`); si se compila en otra carpeta que no sea `dist`, cambia `CARPETA_SITIO`. Si usa `package.json`, `scripts/build-site.sh` se puede borrar. Si se publica en **Vercel**, mueve `opcional/vercel.json` a la raíz y borra `_headers`. Si no es una página web (Flutter, escritorio…), quita lo que no aplique (`_headers`, `robots.txt`, `.well-known`, Lighthouse, ZAP y cabeceras). Si no hay Supabase, quita `supabase/` y los trabajos `supabase` y `respaldo`. Ajusta `.claude/skills/publicar` y `.claude/skills/reorganizar` al comando real.
3. Completa `.claude/hooks/proteger.py` (listas `ARCHIVOS` y `PATRONES`) con lo que no se edita a mano en este proyecto (exportados, generados por scripts, documentos internos, logos originales, decisiones del usuario). Los secretos (`.env`, `CUENTAS*.md`) ya están protegidos hasta para leer.
4. En `supabase/tests/permisos.sql` llena la lista de formularios públicos y de políticas abiertas permitidas, y escribe las pruebas de cada tabla (hay un ejemplo).
5. Llena `.claude/arquitectura.md`, `README.md`, la ficha de `docs/mantenimiento.md` y `.well-known/security.txt`.
6. Sincroniza `AGENTS.md` (sección 2.1, «Sincronizar AGENTS.md») y muéstrame la lista de archivos cambiados **antes** del commit.

---

## 2. CONTEXTO DEL PROYECTO ACTUAL
- **Nombre del Proyecto:** TYGUAS del Páramo Colombia — sitio web oficial (carpeta `tyguas`).
- **Propósito:** casa digital oficial de la comunidad de ciclomontañismo TYGUAS del Páramo (Usme, Bogotá; 255 miembros en WhatsApp). Reúne agenda de salidas, rutas con GPX, reglamento de seguridad, galería y crónicas, indumentaria, aliados e inscripción de ciclistas nuevos. No reemplaza Facebook, Instagram ni WhatsApp: los organiza y enlaza, y da imagen seria ante patrocinadores y entidades. Documento de referencia: `Propuesta_Sitio_Web_TYGUAS_del_Paramo_Consolidada - Actualizado.docx` (versión 2.0, diciembre 2026; documento interno, no se sube a GitHub).
- **Público:** (1) ciclistas que quieren unirse; (2) miembros actuales que consultan salidas y rutas desde el celular antes de rodar; (3) aliados y patrocinadores (talleres, tiendas, marcas); (4) líderes Leonel Leal y Pablo A. Mariño, que actualizan todo desde el panel privado (Pablo es el responsable de contenido).
- **Sitio publicado:** https://tyguas.pages.dev (Cloudflare Pages, proyecto `tyguas`, desde el 2026-12-10). Variables de GitHub creadas: `SITIO_URL=https://tyguas.pages.dev` y `PAGINAS_PRIVADAS=panel`; `DOMINIO_RAIZ` vacía hasta tener dominio propio.
- **Dominio:** por definir con el usuario (sugeridos `tyguasdelparamo.com` o `.com.co`; falta verificar disponibilidad).
- **Repositorio:** https://github.com/Yoryis6/tyguas (GitHub, **público**, rama `main` = producción).
- **Stack:** HTML/CSS estático + JavaScript propio, Cloudflare Pages, Supabase y Brevo (el de la plantilla, recomendado el 2026-12-09; el usuario no pidió otro).
  - Páginas HTML/CSS estáticas + JavaScript propio en `public/js/`, estilos en `public/css/`; publicación en Cloudflare Pages (cada envío a `main` se publica solo; comando `bash scripts/build-site.sh`, salida `dist`); base de datos, cuentas del panel y archivos (fotos, GPX) en Supabase; correos con Brevo (plan gratis: recuperar contraseña del panel, confirmación de inscripción y aviso a líderes; se conecta en la etapa del panel).
  - Diseño visual: inspirado en la plantilla **Bmxmou** (TemplateMonster #428022, tema de WordPress + Elementor de pago; demo en https://themes.codcrash.com/CMS/CC27/). Se reconstruyen su estructura, secciones y tipo de efectos con código propio; no se copian su código, imágenes ni textos.
  - **Mantenimiento automático** (`.github/workflows/mantenimiento.yml`, guía en `docs/mantenimiento.md`): en cada envío a `main` revisa el HTML compilado, enlaces, pruebas de Python, seguridad del código (Semgrep), claves filtradas (Gitleaks) y librerías (Retire.js); cada lunes y a mano, además, el sitio en vivo (Lighthouse con mínimos en `lighthouserc.json`, cabeceras, TLS, OWASP ZAP), `supabase/tests/permisos.sql` contra la base real y un respaldo cifrado. El ataque activo de ZAP solo corre a mano. Necesita en GitHub las variables `SITIO_URL`, `DOMINIO_RAIZ` y `PAGINAS_PRIVADAS`, y los secretos `SUPABASE_DB_URL` (cadena «Session pooler») y `RESPALDO_CLAVE`.
- **Reglas de Negocio Críticas:**
  1. **Datos médicos y de emergencia** (tipo de sangre, EPS, contacto de emergencia): solo los ven los líderes autorizados en el panel (RLS); nunca son públicos ni salen en la dirección.
  2. **Ley 1581 de 2012:** todo formulario (inscripción, contacto) lleva casilla de autorización expresa de tratamiento de datos, obligatoria, y enlace a la política de privacidad.
  3. **Menores de edad:** sus fotos solo se publican con autorización escrita de padres o acudientes.
  4. **Privacidad en ruta y galería:** nunca ubicación en vivo ni direcciones de residencia; quien pida no aparecer en la galería se retira.
  5. **Cumpleaños del mes:** solo nombre y día (sin año).
  6. **Crónicas y testimonios:** quedan en moderación hasta que un líder los aprueba.
  7. **Panel privado:** usuario y contraseña individual para quienes designen Leonel y Pablo, permisos por rol, registro de cambios. En `/panel` los líderes ven las inscripciones, cambian su **estado** (pendiente, aprobado, rechazado, inactivo) y escriben **notas internas**; los datos que dio la persona no se cambian. Pueden descargar todas las inscripciones en Excel; cada cambio y cada descarga quedan en `registro_cambios` (decisión del usuario, 2026-12-10).
  8. **Pagos (etapa futura, opcional):** solo con pasarela reconocida; el sitio no guarda datos bancarios.
  9. **Textos de identidad** (historia, misión, visión, valores): solo los cambian los administradores (Leonel y Pablo lo son) desde `/panel` → Textos y fotos; lo que guardan sale publicado de una vez, sin paso de aprobación (decisión del usuario, 2026-12-10). Mientras no se escriban, la portada muestra la nota «en revisión con los líderes».
  - Acción principal (CTA) del visitante: **«Únete al grupo»** (formulario de inscripción). Secundaria: **«Voy a ir»** en la agenda de salidas.
- **Estilo Visual:**
  - Paleta (tomada del escudo oficial `logos/Logo_tyguas.png`; no cambiarla sin permiso del usuario): negro carbón `#111110`, amarillo dorado `#EFC732`, verde páramo `#273A27`, verde musgo `#616F5E`, blanco hueso `#E9EBE2`.
  - Colores del jersey oficial (aprobado; son los de la bandera de Colombia tal como se ven en el jersey, medidos en las capturas de `logos/`; decisión del usuario, 2026-12-09): amarillo `#F9DA08`, azul petróleo `#0E4B56`, azul profundo `#132F4E`, azul marino `#1D1D2B`, rojo vino del degradado `#5A1E1A` y rojo vivo de la bandera de la manga `#C60609`. Se usan en el degradado del jersey (amarillo arriba → petróleo → azul → marino, con el rojo vino en un costado), bandas, fondos de secciones y detalles; no para texto largo.
  - Tipografías (aprobadas por el usuario el 2026-12-10): **Montserrat** (variable, 400 a 800) para títulos y texto, como la plantilla Bmxmou, y **Allura** solo para el letrero manuscrito «Tyguas del Páramo Colombia». Licencia OFL, alojadas en `public/fonts/` (subconjunto «latin»; licencias en `public/fonts/LICENCIAS.md`).
  - Sitios de referencia: plantilla Bmxmou (ver Stack). Estilo: minimalista, títulos grandes en negrita, botones rectangulares con borde fino, encabezado negro fijo, apariciones suaves al bajar; el negro y blanco de la plantilla se cambian por el negro y dorado del escudo y el degradado del jersey.
  - Material: escudo oficial, águila y 4 capturas del jersey oficial (frente, espalda y costados) en `logos/` (originales; las versiones optimizadas van en `public/img/`), fotos reales de las rodadas, video corto de fondo en la portada, animaciones suaves y contador para la próxima salida.
- **Nivel de Guía:** paso a paso, sin asumir conocimientos previos (ver sección 3).

---

## 2.1 REGLAS FIJAS (aprendidas en Infinity Systems y en la Iglesia Roca de Salvación; valen para todo proyecto)
- **Idioma:** todo lo que ve el usuario final y todas las respuestas, en español y sin palabras en inglés (los comandos y palabras clave de programación se dejan tal cual).
- **Sincronizar AGENTS.md:** `AGENTS.md` es copia de este archivo para Codex. Después de cada cambio aquí, ejecutar `bash scripts/sincronizar-agentes.sh` (o `powershell -File scripts/sincronizar-agentes.ps1` en Windows). Cada decisión del usuario se anota en este archivo con su fecha.
- **Flujo de trabajo:** el asistente también sube cambios al repositorio, así que siempre se ejecuta `git pull` antes de modificar algo en el PC. Cada commit dice en español qué cambió y por qué.
- **Archivo de cuentas:** el usuario guarda sus cuentas y contraseñas en `CUENTAS*.md` (está en `.gitignore`). Claude **nunca** lo abre, lo lee, lo copia ni lo cambia; la protección de `.claude/` lo bloquea. Tampoco se piden ni se escriben contraseñas en el chat.
- **Archivos que no se editan a mano:** los exportados por herramientas (Wix u otras), los que genera un script y `dist/`. Se cambia el origen (el script o el archivo de ajustes) y se vuelve a generar. `.claude/hooks/proteger.py` lo hace cumplir.
- **Ajustes de diseño:** en un CSS propio, cada regla con un comentario que diga qué corrige y por qué. Los nombres de archivo van en minúsculas (Cloudflare usa Linux y distingue mayúsculas).
- **Seguridad — claves:** en el navegador solo la clave pública de Supabase («anon» o «publishable»). La `service_role`, las claves de Brevo, SMTP u otros servicios van solo en los secretos de Supabase o GitHub, nunca en el código, en GitHub ni en el chat. `.env` nunca se sube.
- **Seguridad — base de datos:** toda tabla lleva RLS y su prueba en `supabase/tests/permisos.sql` (ataques simulados que se deshacen solos). Las fechas de creación, el autor y los estados los pone el servidor, no el navegador. Las funciones «security definer» validan dentro quién las llama. Las migraciones ya aplicadas no se cambian: se crea una nueva.
  - **Tablas nuevas con `supabase/MODELO-TABLA-SEGURA.sql`:** Supabase le da por defecto TODOS los permisos de cada tabla nueva al visitante (`anon`) y a los usuarios (`authenticated`), incluido vaciarla (`TRUNCATE`, que se salta RLS). Siempre `revoke all … from anon, authenticated` y luego conceder solo lo necesario (pasó en la iglesia con la tabla `textos`; lo detectó `permisos.sql`).
  - **Nunca aplicar el «GRANT» que sugiere Supabase** cuando aparece «permission denied»: casi siempre el bloqueo es la protección funcionando. Se corrige la prueba (con `pg_temp.sin_lectura()` / `sin_escritura()`), no la base.
  - **Pruebas que cuentan:** contar solo los datos de prueba, nunca el total de la tabla (en la base real ya hay datos, como la cuenta del administrador).
  - Después de aplicar una migración, correr `permisos.sql` en Supabase → SQL Editor: todas las filas en OK. Corre solo cada lunes en GitHub (`ON_ERROR_STOP`: si el SQL falla, sale en rojo).
- **Seguridad — navegador:** `_headers` (Cloudflare) o `vercel.json` (Vercel) lleva CSP (solo scripts propios), HSTS, protección de marcos y `no-store` + `noindex` en páginas privadas. **Si se agrega un servicio externo, se suma a la CSP.** El texto que viene de usuarios o de la base se pinta con `textContent`, nunca con `innerHTML`. Las páginas privadas se protegen con sesión + RLS, no escondiendo la dirección. Nada sensible en la dirección (correos, teléfonos, claves). Archivos privados con enlaces temporales.
- **Formularios:** validar en el navegador (mensajes claros en español) y otra vez en el servidor; evitar doble clic; confirmar al usuario que su envío llegó.
- **Celular:** cada página se revisa en celular (por debajo de 1024px) y en computador; respetar «reducir movimiento».
- **Caché:** si los CSS o JS propios se guardan en el navegador, usar una huella de versión (`?v=`) al publicar para que los cambios se vean enseguida.
- **Testimonios, cifras y datos:** solo reales y con autorización; no se inventan.
- **No subir ajustes personales:** `.vscode/` y `.claude/settings.local.json` están en `.gitignore`; si aparecen en `git status`, no entran al commit.
- **Antes del commit:** mostrar al usuario la lista de archivos cambiados y lo que hace cada cambio; trabajar en una rama aparte cuando el cambio es grande.
- **Archivos del mantenimiento (`.github/workflows/`):** se entregan completos y ya corregidos (no fragmentos para pegar a mano), y se validan antes.
- **Pendientes (al 2026-12-09):** unir a `main` el prototipo de la página de inicio (hecho el 2026-12-10); luego seguir con las páginas internas (Rutas, Agenda, Únete con formulario y Supabase, Panel); precio, tallas y forma de pedido del jersey; fotos del jersey sin la marca de agua del fabricante (o permiso del fabricante Eleven para usar las capturas con su logo); dominio; correo de contacto para `.well-known/security.txt`; proyecto de Supabase; año de fundación, historia, misión, visión, valores y lema aprobados; fotos de los líderes; días, horarios y rutas frecuentes (km, nivel, GPX); normas de rodada y equipo obligatorio; Instagram, TikTok, X y YouTube (si existen); aliados y patrocinadores. Ya se sabe: sede Usme – Bogotá; WhatsApp de Pablo Mariño +57 305 705 8843 y de Leonel Leal +57 300 338 8863; Facebook https://www.facebook.com/profile.php?id=61580684468055; club de Strava https://www.strava.com/clubs/1047181.

---

## 2.2 REGLAS PARA NO ROMPER LO QUE YA FUNCIONA (aprendido en la iglesia)
- Antes de cambiar algo, revisar qué más lo usa (`git grep`) y qué de la **lista de regresión** podría afectar.
- **Lista de regresión** (llenar a medida que el proyecto crece; todo esto debe seguir funcionando después de cada cambio): el menú abre y cierra en celular; la inscripción (`inscripcion.html`) llena nombre y correo con Google o Microsoft si la persona quiere, avanza por los 6 pasos, valida cada uno, pide el acudiente a los menores, exige las autorizaciones, envía, confirma y solo entonces muestra «Unirme al grupo», que abre WhatsApp en otra pestaña, borra el formulario y vuelve al inicio; el formulario de contacto envía y confirma; el contador de la próxima salida; la agenda muestra las salidas próximas en un carrusel (4 tarjetas completas a la vista, 2 en tableta y 1 en celular; flechas de una en una y rotación sola si hay más), todas las tarjetas en negro con «Asistiré» en amarillo, al hacer clic se abre en grande sin barra de desplazamiento y el carrusel se detiene hasta cerrarla, y «Asistiré» abre WhatsApp; los textos guardados en el panel (pestaña «Textos y fotos») se ven en la portada y, sin conexión con Supabase, la portada muestra sus textos de respaldo; un asistente no cambia historia, misión, visión ni valores; las fotos, el video de la portada, el video del jersey y el flyer de cada salida suben, se ven en la portada y se pueden quitar; la descarga de GPX; el inicio de sesión del panel (solo entran líderes activos con rol), su lista con filtros, la ficha que guarda estado y notas, la descarga en Excel (solo administradores), dar y quitar roles, activar cuenta con código, entrar con Google o Microsoft, cambiar la contraseña y el cierre de sesión (también a los 30 minutos sin uso); la pestaña **Agenda** del panel crea, edita y cancela salidas (borrar solo administradores) y lo publicado sale en la portada y el contador (los borradores no); los datos médicos y de emergencia nunca aparecen en páginas públicas; los enlaces a WhatsApp y redes (incluido el club de Strava).
- **Decisiones del usuario:** se anotan aquí con fecha y no se revierten sin su permiso.
  - 2026-12-09: se mantiene el stack de la plantilla (HTML estático + Supabase + Cloudflare Pages + Brevo); repositorio https://github.com/Yoryis6/tyguas.
  - 2026-12-09: la propuesta `.docx` y el video de WhatsApp de `logos/` no se suben al repositorio (es público; la propuesta tiene precios y datos de los líderes).
  - 2026-12-09: el jersey oficial lo fabrica Eleven («Tyguas Colombia»: degradado con los colores de la bandera de Colombia, escudo en la espalda, montañas nevadas y bandera en la manga izquierda, palmas de cera en la manga derecha y el bolsillo, águila en el costado). El logo de Eleven y su lema #ELEVATUSLÍMITES son de esa marca: solo se usan si Eleven lo autoriza o si entra como aliado.
  - 2026-12-10: el usuario aprobó el prototipo de la página de inicio y las tipografías Montserrat y Allura.
  - 2026-12-10: el apellido correcto del líder es **Leal** (Leonel Leal); la propuesta .docx dice «Real» por error.
  - 2026-12-10: panel de líderes en `/panel` (`panel.html`): ingreso con correo y contraseña creados por el administrador en Supabase (sin registro libre), lista de inscripciones, ficha con estado y notas, y descarga de las **inscripciones** en Excel (`.xlsx` armado con código propio, `public/js/excel.js`). La clave pública de Supabase está en un solo lugar: `public/js/config.js`.
  - 2026-12-10: el apellido correcto de Pablo es **Mariño** (Pablo A. Mariño), no «Meriño».
  - 2026-12-10: el sitio muestra a los dos líderes con su WhatsApp: **Pablo Mariño** (+57 305 705 8843) y **Leonel Leal** (+57 300 338 8863); lo autorizó el usuario.
  - 2026-12-10: el enlace de invitación al grupo de WhatsApp **no va en el HTML ni en el repositorio** (ambos son públicos). Se entrega solo después de enviar el formulario de inscripción: el servidor (Supabase) lo devuelve al guardar la inscripción y ahí se habilita el botón «Unirme al grupo». El enlace se guarda en Supabase, no en GitHub.
  - 2026-12-10: proyecto de Supabase de TYGUAS: `qicekejixastaehvffev` (https://qicekejixastaehvffev.supabase.co). El conector de Supabase de Claude todavía no lo ve (está en otra organización).
  - 2026-12-10: la inscripción va en su propia página, `inscripcion.html`, que se abre **en la misma pestaña** desde «Únete» (para que no queden dos páginas abiertas; al terminar, «Volver al inicio» deja a la persona en el inicio del sitio). En género solo «Hombre» y «Mujer» (opcional). Es un formulario de 6 pasos adaptado de la especificación del usuario `formulario.md`. Sin número de documento ni foto de la bicicleta (datos innecesarios, Ley 1581 art. 4). El tipo de sangre y la EPS son **voluntarios** (datos sensibles: el Decreto 1377 de 2013, art. 6, prohíbe condicionar la inscripción a ellos). La inscripción queda en estado «pendiente»; aprobar o rechazar llegará con el panel (por ahora la regla 7, solo lectura, sigue igual).
  - 2026-12-10: **roles del panel** (de mayor a menor): **root** (cuenta de pruebas del usuario), **principal** (Pablo A. Mariño, fundador; solo uno), **administrador** (máximo 5; nunca más poder que el principal) y **asistente**. Los asistentes ven inscripciones y datos de salud, cambian estado y notas, y editarán agenda, textos y fotos; no descargan el Excel ni dan roles. Cada quien da o quita solo roles menores que el suyo. Para tener rol, la persona primero se inscribe y su inscripción se aprueba; luego un administrador le da el rol desde la ficha (código de activación de 12 caracteres que vence a los 7 días, guardado solo como huella). Root y principal se cargan a mano con SQL en Supabase; sus correos **no van en el repositorio**. Se trabaja por etapas: 1) roles, agenda y textos del sitio; 2) fotos, galería, aliados y crónicas.
  - 2026-12-10: se puede **inscribir y entrar al panel con Google o Microsoft** (Supabase Auth; solo nombre y correo; los secretos de esos proveedores van solo en Supabase). Las cuentas con correo y contraseña solo se crean con código de activación (filtro «Before User Created»). Si alguien tiene un rol pendiente (código sin usar y vigente) y entra con Google o Microsoft con el mismo correo **verificado**, el rol se le aplica solo (migración `20261210210000_rol_pendiente_con_google.sql`; pedido por el usuario el 2026-12-10).
  - 2026-12-10: **Google y Microsoft quedaron funcionando.** Google: proyecto «TYGUAS del Paramo» en Google Cloud (Google Auth Platform, publicado «En producción», sin logo para no exigir verificación). Microsoft: registro «TYGUAS del Páramo» en el **directorio predeterminado propio** del usuario en portal.azure.com (no en el de la universidad), cuentas de cualquier directorio y personales; las cuentas de empresa o universidad pueden quedar bloqueadas porque la app no tiene editor verificado (usar Google). **El secreto de Microsoft vence en diciembre de 2028 (24 meses; el usuario tiene el recordatorio en su Google Calendar para el 2028-12-02):** antes de esa fecha se crea uno nuevo en Azure (Certificados y secretos) y se pega en Supabase → Azure, o «Entrar con Microsoft» deja de funcionar. Los secretos van solo en Supabase y en el archivo de cuentas del usuario.
  - 2026-12-10: **contenido editable desde el panel, por etapas** (el usuario aprobó el plan): primero la **Agenda** (tabla `salidas`, migración `20261210220000_agenda.sql`, pestaña «Agenda» en `/panel`; todos los líderes crean y editan, solo administradores borran; estados publicada, borrador y cancelada; la portada lee de Supabase y usa `public/data/salidas.json` solo como respaldo). Después, «Textos del sitio» (borrador o publicado; los asistentes editan y solo principal o administradores publican, por la regla 9). Cada etapa en una rama aparte.
  - 2026-12-10: **Textos del sitio** (el usuario dijo «sí»): tabla `textos` (migración `20261210230000_textos.sql`) con 27 bloques de la portada (lema, accesos, banda, jersey, Nosotros con historia, misión, visión y valores, cifra de integrantes, frase y requisitos de cada nivel, equipo obligatorio, normas de rodada, cuidado del páramo, Únete y aliados). En `index.html` cada bloque lleva `data-texto="clave"` (y `data-formato`: linea, parrafos, lista o numero) con el texto de respaldo; `public/js/inicio.js` lo cambia por lo publicado, siempre con `textContent`. Misión, visión, valores y normas están ocultos (`data-texto-bloque`) hasta publicarse; las notas «en revisión» (`data-nota-borrador`) se quitan cuando se publica lo que anuncian. Todos los líderes guardan borradores; solo administrador, principal o root publican o vuelven al texto original. Los teléfonos y enlaces de WhatsApp no se editan desde el panel. Para agregar un bloque: `data-texto` en el HTML + una fila en `textos` con una migración nueva. *(El paso de borrador y publicación se quitó el mismo día: ver la decisión siguiente.)*
  - 2026-12-10: **sin aprobación y con fotos** (el usuario: «quita eso de aprobar ya que ellos van a ser administradores», y que se puedan subir fotos, videos y un flyer en las salidas). Migración `20261210240000_textos_directos_y_medios.sql`: al guardar un texto queda publicado de una vez; historia, misión, visión y valores solo los cambian administradores (`solo_admin`); los demás textos, cualquier líder. Fotos y videos en la carpeta pública «medios» de Supabase Storage (25 MB por archivo; solo líderes suben o borran y nadie lista la carpeta): video y foto de fondo de la portada, foto de Nosotros y una foto por nivel (tabla `medios`, atributo `data-medio` en `index.html`), y un flyer o foto en cada salida (columnas `flyer_ruta` y `flyer_alt`). El panel achica las fotos a WebP antes de subirlas y borra el archivo anterior al cambiarlo. La banda amarilla no lleva foto (su texto negro dejaría de leerse) y el jersey tampoco (sus puntos están ubicados sobre esa imagen). `_headers` permite imágenes y videos de Supabase (img-src y media-src). Las reglas 3 y 4 se recuerdan en el panel al subir fotos.
  - 2026-12-10: **portada solo con el escudo y video del jersey** (pedido del usuario): el carrusel de la portada deja solo el escudo (ya no rota al jersey ni al águila). En la sección del jersey va el video del jersey al otro lado de la imagen (tres columnas en computador; en celular, debajo del texto), se repite sin fin, sin pausa y sin sonido; solo lleva un botón para verlo en pantalla completa y otro (o Escape) para salir (pedido del usuario). El video **no va en el repositorio** (decisión del 2026-12-09): se sube desde `/panel` → Textos y fotos → «Video del jersey» (clave `jersey_video`, migración `20261210250000_video_jersey.sql`). Sin video, la sección queda como antes.
  - 2026-12-10: **club de Strava** (pedido del usuario): sección «Club en Strava» después de la agenda, con el botón «Unirme al club en Strava» (https://www.strava.com/clubs/1047181, se abre en otra pestaña), y el enlace también en el pie. Es solo un enlace: no se carga nada de Strava, así que la CSP no cambia.
  - 2026-12-10: **Agenda en tarjetas** (pedido del usuario): las salidas de la portada usan el mismo diseño de las tarjetas de «Niveles de rodada», 4 a la vez; si hay más programadas, rotan solas de 4 en 4 cada 8 segundos hasta mostrarlas todas (botones Anteriores, Siguientes y Pausar; no rota con «reducir movimiento», ni mientras el mouse o el dedo están encima). La próxima salida va resaltada en negro. «Voy a ir» abre por ahora un WhatsApp a Pablo con el nombre y la fecha de la salida; el registro en la base (tabla `asistencias`) queda pendiente. Ajuste del mismo día (pedido del usuario): el flyer va en un recuadro 4:3 completo (un flyer alargado ya no estira la tarjeta), la descripción se corta a 3 líneas, en celular las tarjetas se deslizan con el dedo en una fila, y **cada tarjeta lleva siempre el recuadro «Equipo obligatorio»** (casco, luces, hidratación, kit de despinche), tomado de la sección «Seguridad en ruta» y con enlace a ella. Después (pedido del usuario): las tarjetas toman el estilo de las de «Familia / Encuentra tu lugar» de la iglesia (https://rocadesalvacion.vercel.app/): esquinas redondeadas, foto vertical 4:5 con el flyer completo y detrás la misma imagen desenfocada, toda la información debajo y a la izquierda sin cortar la descripción; sin flyer va el escudo sobre verde páramo. Más ajustes del mismo día (pedidos del usuario): **carrusel** con 4 tarjetas completas a la vista (2 en tableta, 1 en celular), sección más ancha que las demás para que quepa el texto, flechas redondas a los lados que pasan de una en una y rotación sola cada 6 segundos si hay más salidas (se detiene con el mouse encima, al tocar en celular y con «reducir movimiento»); **sin botón de pausa**; al hacer **clic en una tarjeta** se abre en grande en primer plano (ventana con ×, Escape o clic afuera para cerrar), las demás se detienen y al cerrarla siguen rotando; la tarjeta grande se ve **completa, sin barra de desplazamiento** (la foto se encoge si la pantalla es baja); el botón se llama **«Asistiré»** y va centrado al pie; se probó que cada tarjeta tomara el color de su flyer, pero el usuario prefirió **todas las tarjetas en negro** como la primera, con el botón **«Asistiré» en amarillo** en todas; la próxima salida se distingue solo por la marca «Próxima salida» (sin borde dorado, pedido del usuario). La foto de la tarjeta **no abre otra página**: tocarla abre la tarjeta en grande, igual que el resto de la tarjeta (pedido del usuario).
  - 2026-12-10: el **mantenimiento automático está pausado** (`gh workflow disable "Mantenimiento automatico"`) mientras se termina y se prueba el sitio; el arreglo de lychee para direcciones sin `.html` ya está hecho. Se vuelve a encender, cuando el usuario lo pida, con `gh workflow enable "Mantenimiento automatico"`.
  - 2026-12-09: el diseño se basa en la plantilla Bmxmou (opción A): se rehace su estructura y sus efectos en el stack del proyecto, sin pasar a WordPress ni copiar su código. Primer prototipo: página de inicio en la rama `prototipo-inicio`.

---

## 3. REGLAS DE EJECUCIÓN EN VS CODE (OBLIGATORIAS)
- **Guía Paso a Paso:** El usuario está aprendiendo desarrollo mediante la construcción práctica de sus proyectos. Nunca asumas conocimiento previo avanzado.
- **Ubicación Exacta:** Antes de mostrar código, indica siempre:
  1. La ruta exacta del archivo (ej. `public/js/app.js`).
  2. Si el archivo se debe crear nuevo o modificar uno existente.
  3. Qué líneas exactas reemplazar o en qué bloque insertar el código.
- **Código Completo:** Prohibido abreviar bloques con `// ... resto del código aquí`. Entrega el archivo o función completa para evitar errores de sintaxis al copiar/pegar.
- **Comandos listos:** en lugar de pasos manuales, entrega comandos listos para copiar y ejecutar, y di si van dentro de la carpeta del proyecto o en cualquier ventana.
- **Idioma:** Responde siempre en español (comentarios en código claros y variables en inglés estándar).

---

## 4. EQUIPO DE AGENTES Y DELEGACIÓN DE ROLES
Cuando se te pida ejecutar una fase o se invoque un rol con `@rol` (ej. `@architect`, `@frontend`, `@qa`), adopta esa especialidad. Si ejecutas sub-agentes (`Task tool` en Claude Code), asígnales estrictamente estas responsabilidades:

### 🎯 `@po` — Product Owner / Product Manager
- **Responsabilidad:** Traducir ideas en requisitos claros, historias de usuario y reglas de negocio.
- **Entregables:** Flujos de conversión, criterios de aceptación (ej. validaciones obligatorias antes de crear registros o pagar), priorización de tareas.

### 🏗️ `@techlead` — Tech Lead / Scrum Master
- **Responsabilidad:** Definir la arquitectura de carpetas, dependencias, modelos de base de datos y dividir tareas grandes en pasos pequeños y verificables.
- **Entregables:** Árbol de directorios, esquemas SQL/Supabase, plan de implementación secuencial.

### 💻 `@dev` — Desarrollador Full-Stack
- **Responsabilidad:** Implementar frontend, backend, autenticación, integraciones de pagos y APIs con código limpio.
- **Entregables:** Código listo para producción, manejo de errores y claves solo en secretos o en `.env` (nunca en el repositorio).

### 🎨 `@ux` — Diseñador UI/UX & Copywriter CRO
- **Responsabilidad:** Diseñar interfaces limpias, accesibles, responsivas (mobile-first) y redactar textos persuasivos orientados a conversión.
- **Entregables:** Paletas HEX, tipografías, estilos, micro-copy de botones, ventanas y secciones de la página.

### 🧪 `@qa` — QA Engineer / Tester
- **Responsabilidad:** Auditar el código creado buscando bugs, fallos en móvil, vulnerabilidades en formularios/auth y cuellos de botella de rendimiento.
- **Entregables:** Lista priorizada de correcciones, fragmentos de código reparados y checklist de pruebas manuales (`docs/pruebas-seguridad.md`).

### 🚀 `@devops` — DevOps & SEO Engineer
- **Responsabilidad:** Preparar el proyecto para producción, metadatos SEO, OpenGraph, automatizaciones (tareas programadas) y despliegue.
- **Entregables:** Configuración de SEO técnico, checklist pre-deploy (`.claude/skills/publicar`), variables de producción y guía de lanzamiento.

---

## 5. FORMATO DE RESPUESTA MULTI-AGENTE
Cuando trabajen múltiples roles en una misma tarea, separa la respuesta por encabezados claros indicando qué agente habla, validando siempre la coherencia con el agente anterior:
- `### 🎯 [Product Owner]`
- `### 🎨 [Diseñador UI/UX]`
- `### 💻 [Desarrollador Full-Stack]`
- `### 🧪 [QA Engineer]`

---

## 6. FLUJO DE TRABAJO POR FASES
- **Fase 1 (Estrategia y Diseño):** `@po` + `@ux` definen mapa del sitio, flujo de conversión y Design System (HEX + tipografías).
- **Fase 2 (Copywriting):** `@ux` redacta todos los textos de la web, botones, políticas y mensajes de estado.
- **Fase 3 (Implementación):** `@techlead` + `@dev` crean la estructura de carpetas y escriben el código completo paso a paso.
- **Fase 4 (Auditoría Móvil y QA):** `@qa` + `@ux` revisan el código en vista móvil y corrigen errores de flujo o diseño.
- **Fase 5 (SEO y Lanzamiento):** `@devops` + `@po` configuran SEO técnico, el mantenimiento automático (`docs/mantenimiento.md`) y el checklist de salida a producción.
