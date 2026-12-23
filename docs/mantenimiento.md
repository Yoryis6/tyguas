# Plan de mantenimiento

Este documento dice qué se revisa en el sitio, cada cuánto y cómo. Lo automático lo hace
GitHub Actions con `.github/workflows/mantenimiento.yml`; lo manual se anota en la bitácora del final.

## 1. Ficha del sitio

| Parte | Dónde está |
|---|---|
| Dominio | `tyguas.com`, comprado en Cloudflare (2026-12-20). Dirección oficial sin www: https://tyguas.com; `www.tyguas.com` y `tyguas.pages.dev` redirigen a ella. Renovación automática a cargo de Infinity Systems mientras el soporte esté activo |
| Código | https://github.com/Yoryis6/tyguas (público). Rama `main` = producción |
| Publicación | Cloudflare Pages, proyecto `tyguas` (cuenta de Diomedes), con `bash scripts/build-site.sh` → carpeta `dist`. En línea desde el 2026-12-10 en https://tyguas.pages.dev y desde el 2026-12-20 en https://tyguas.com |
| Base de datos y cuentas | Supabase (proyecto por crear; plan gratis) |
| Correos | Brevo, plan gratis (por conectar en la etapa del panel) |
| Responsable | Soporte técnico: Ing. Diomedes Padilla (Infinity Systems). Contenido: Pablo A. Mariño (TYGUAS) |

## 2. Reglas

1. Para cambios grandes: rama nueva → solicitud de cambio → revisión → unir a `main`.
2. Cada commit dice en español qué cambió y por qué.
3. Antes de una migración en la base de datos, ejecutar el respaldo a mano (sección 5).
4. Claves solo en los secretos de Supabase, del servicio de correo y de GitHub. En el HTML solo la clave pública.
5. Toda tabla nueva lleva RLS y se agrega su prueba en `supabase/tests/permisos.sql`.
6. Si se agrega un servicio externo, se suma a la CSP de `_headers`.
7. Si una publicación falla, se vuelve a la anterior: Cloudflare Pages (Deployments → la anterior → Rollback) o Vercel (Deployments → la anterior → Promote to Production).
8. Todo cambio respeta `CLAUDE.md`.

## 3. Qué hace el proceso automático

| Revisión | Cuándo | Qué hace |
|---|---|---|
| HTML y enlaces | Cada envío a `main` | Compila el sitio (`npm run build` si hay `package.json`; si no, `scripts/build-site.sh`), valida las páginas y busca enlaces rotos. Rojo si dentro de lo que se publica hay respaldos, bases de datos, claves o documentos internos |
| Pruebas de Python | Cada envío | Ejecuta `tests/` (si hay pruebas) |
| Código (sombrero blanco) | Cada envío | Semgrep: OWASP Top 10, JavaScript, Python y secretos |
| Claves filtradas | Cada envío | Gitleaks revisa todo el historial |
| Librerías | Cada envío | Retire.js revisa el sitio compilado y `npm audit` las dependencias (si hay `package-lock.json`) |
| Rendimiento | Lunes | Lighthouse en Inicio y en `PAGINAS_LIGHTHOUSE`, 3 veces cada una. Mínimos en `lighthouserc.json` |
| Cabeceras (sombrero gris) | Lunes | CSP, HSTS, marcos, `no-store` y `noindex` de `PAGINAS_PRIVADAS`, security.txt, redirecciones a `SITIO_URL`. Además intenta descargar respaldos, `.git`, `.env` y documentos internos (deben dar error), y pide la nota de Mozilla Observatory: rojo por debajo de A, aviso si no es A+ |
| TLS | Lunes | Informe del cifrado (no bloquea) |
| Intrusión pasiva | Lunes | OWASP ZAP observa el sitio sin atacarlo; detienen el proceso solo las reglas marcadas FAIL en `.zap/reglas.tsv` |
| Base de datos (sombrero negro) | Lunes | Revisión rápida de RLS y permisos de visitantes, y luego `supabase/tests/permisos.sql` contra la base real (se deshace solo). Si el SQL falla o alguna prueba sale en FALLA, sale en rojo |
| Respaldo | Lunes | Esquema y datos de Supabase, cifrados, guardados 30 días |
| Intrusión activa | Solo a mano | OWASP ZAP ataca una **copia de pruebas** (entrada `objetivo_activo`, por ejemplo una vista previa del sitio); si se deja vacía ataca el sitio en vivo y avisa. Llena formularios con datos de prueba |
| Auditoría | Siempre | Resumen de todo; si algo falla en lunes o a mano, abre una incidencia |

Dependabot (`.github/dependabot.yml`) propone cada mes versiones nuevas de las acciones de GitHub.

## 4. Configuración (una sola vez)

En PowerShell, dentro de la carpeta del proyecto (cambia los valores de ejemplo):

```powershell
winget install --id GitHub.cli -e
gh auth login
gh variable set SITIO_URL --body "https://www.midominio.com"
gh variable set DOMINIO_RAIZ --body "midominio.com"
gh variable set PAGINAS_PRIVADAS --body "panel"
gh variable set PAGINAS_LIGHTHOUSE --body "rutas agenda unete"
gh secret set SUPABASE_DB_URL
gh secret set RESPALDO_CLAVE
```

- `SUPABASE_DB_URL`: en Supabase → botón **Connect** → cadena **Session pooler** (no la directa:
  los servidores de GitHub no tienen IPv6). Reemplaza `[YOUR-PASSWORD]` por la contraseña de la base.
- `RESPALDO_CLAVE`: una frase larga inventada por ti. Guárdala en tu gestor de contraseñas:
  sin ella no se pueden abrir los respaldos.
- Mientras el sitio no esté publicado, no crees `SITIO_URL`: las revisiones del sitio en vivo se saltan solas.

## 5. Comandos del día a día

```powershell
# Ejecutar todo ahora (incluye sitio en vivo, permisos y respaldo)
gh workflow run "Mantenimiento automatico"

# Ataque simulado completo (mensual, en horas de poco tráfico)
gh workflow run "Mantenimiento automatico" -f escaneo_activo=true
# Mejor contra una copia de pruebas (cambia la dirección por la de la vista previa):
gh workflow run "Mantenimiento automatico" -f escaneo_activo=true -f objetivo_activo=https://direccion-de-la-copia

# Ver las últimas ejecuciones y abrir la más reciente
gh run list --workflow "Mantenimiento automatico" --limit 5
gh run view --web

# Ver incidencias abiertas por la auditoría
gh issue list

# Descargar y abrir un respaldo (pide la RESPALDO_CLAVE)
gh run download --name respaldo-NUMERO
gpg -d respaldo.tar.gz.gpg > respaldo.tar.gz
tar -xzf respaldo.tar.gz
```

Después de un ataque simulado, borra en la base de datos los registros de prueba que haya creado ZAP.

## 6. Tareas manuales

| Frecuencia | Tarea |
|---|---|
| Semanal | Revisar incidencias abiertas por la auditoría y corregirlas |
| Mensual | Ataque simulado completo (sección 5) y limpieza de datos de prueba |
| Mensual | Supabase → Advisors → Security y Performance |
| Mensual | Unir las solicitudes de cambio de Dependabot |
| Mensual | Descargar un respaldo y guardarlo fuera de GitHub (disco externo o nube personal) |
| Mensual | Autenticación en dos pasos activa en GitHub, Cloudflare, Supabase, registrador del dominio, correo |
| Trimestral | Pruebas manuales de `docs/pruebas-seguridad.md` |
| Trimestral | Restaurar un respaldo en un proyecto de prueba para confirmar que sirve |
| Trimestral | Revisar colaboradores y miembros de cada cuenta; cambiar contraseñas críticas |
| Anual | Confirmar la renovación del dominio |
| Anual | Cambiar la fecha `Expires` de `.well-known/security.txt` |
| Anual | Revisar la política de privacidad y tratamiento de datos (Ley 1581 de 2012 en Colombia) |

## 7. Falsos positivos revisados

Una revisión estricta también marca cosas que no son problemas. Cada excepción se revisa a mano,
se anota aquí y se configura en el archivo indicado. **Nunca se agrega una excepción sin revisarla.**

| Herramienta | Qué marca | Por qué no es un problema | Dónde se excluye |
|---|---|---|---|
| Gitleaks | `sb_publishable_…` | Es la clave **pública** de Supabase, hecha para el navegador. La secreta sí se detecta | `.gitleaks.toml` |
| Semgrep | `missing-integrity` en `<link rel="canonical">` | La dirección canónica solo le dice a los buscadores cuál es la dirección oficial; el navegador no descarga nada de ella, así que no lleva `integrity` | Comentario `nosemgrep` en esa línea de cada página |
| pa11y-ci | 35 «errores» de contraste, subtítulos y `aria-roledescription` en la portada y la tienda | Eran resultados «por revisar» de axe (texto sobre foto o video, donde no puede medir el contraste); pa11y los convierte en error según su gravedad. axe directo da 0 violaciones | Se cambió pa11y por `scripts/accesibilidad.cjs` (axe-core, solo violaciones cuentan; más estricto: WCAG 2.2 AA completo). Lo «por revisar» se mira a mano cada trimestre |
| Semgrep | `puppeteer-goto-injection` en `scripts/accesibilidad.cjs` | La regla marca todo `goto` con una dirección que no esté escrita fija. Ese script solo corre en GitHub contra el servidor local de la prueba, y antes de abrir cada dirección la compara con una lista cerrada (`http://localhost:8099/<página>.html`); cualquier otra la rechaza | Comentario `nosemgrep` en esa única línea (2026-12-20, mostrado al usuario) |
| OWASP ZAP | «Cross-Origin-Embedder-Policy Header Missing or Invalid» (COEP) | COEP `require-corp` haría que el navegador bloquee toda imagen o video de otro dominio que no envíe `Cross-Origin-Resource-Policy`: las fotos, flyers, logos de aliados y videos que suben los líderes vienen de Supabase Storage (`qicekejixastaehvffev.supabase.co`) y se dejarían de ver. El sitio no usa nada que exija aislamiento entre orígenes (SharedArrayBuffer), así que COEP no aporta protección aquí | No se agrega COEP (decisión del usuario, 2026-12-20). Sí va `Cross-Origin-Opener-Policy: same-origin` |
| Cloudflare | Script de «detecciones de JavaScript» (`window.__CF$cv$params`) en las respuestas **404**, que la CSP bloquea (error en la consola) | En el plan gratis no se puede apagar. En las páginas reales se evita con `Cache-Control: … no-transform` (`_headers`), pero a las respuestas 404 Cloudflare Pages les pone su propio `Cache-Control: no-store` y no toma el de `_headers`. Solo lo ve quien escribe mal una dirección; la página 404 se muestra bien y conserva CSP, HSTS y protección de marcos | Excepción revisada (decisión del usuario, 2026-12-20): se deja así |
| Lighthouse | «Habilitar la compresión de texto» en el HTML | `no-transform` (ver la fila anterior) también impide que Cloudflare comprima el HTML: cada página llega sin comprimir (unos 29 KB en vez de unos 8 KB). CSS, JavaScript, fuentes e imágenes sí se comprimen. Es el precio de no tener el script de Cloudflare en las páginas | Revisado el 2026-12-20; no resta puntaje por sí solo (el puntaje sale de los tiempos medidos) |

## 8. Bitácora

| Fecha | Tarea | Resultado | Acción tomada |
|---|---|---|---|
| 2026-12-20 | Primera revisión completa con el dominio `tyguas.com` (mantenimiento encendido de nuevo) | TLS A+ (solo TLS 1.2 y 1.3), DNSSEC activo, Gitleaks, Retire.js, HTML y enlaces en verde. Fallaron Semgrep (falso positivo), cabeceras, Lighthouse (buenas prácticas 0,93) y ZAP vio alertas falsas | Semgrep: `nosemgrep` en la canónica. Las otras tres: el «Bot Fight Mode» de Cloudflare inyecta un script en línea que la CSP bloquea y le muestra un desafío al revisor de GitHub (página sin nuestras cabeceras); se apaga en Cloudflare → Seguridad → Configuración. Se agregó `404.html` (antes toda dirección inventada daba la portada con código 200). Faltan los secretos `SUPABASE_DB_URL` y `RESPALDO_CLAVE` para la prueba de la base y el respaldo |
| 2026-12-20 | Los dos flujos completos a mano, tras apagar Bot Fight Mode y Web Analytics, agregar SPF y DMARC, y `no-transform` en `_headers` | **Todo en verde.** Lighthouse: rendimiento 94, accesibilidad 99, buenas prácticas 100, SEO 100. TLS A+. axe: 0 violaciones. Certificado vence en 59 días (Cloudflare lo renueva solo); dominio en 364. Consola sin errores en `/`, `/tienda`, `/inscripcion`, `/privacidad` y `/panel` | Avisos pendientes: sin registro CAA (recomendado); ZAP sin fallas, solo avisos (`style-src 'unsafe-inline'`, COEP/COOP). Las respuestas 404 siguen con el script de Cloudflare: Pages les pone `Cache-Control: no-store` y no toma el de `_headers`. La base y el respaldo se saltaron: faltan los secretos `SUPABASE_DB_URL` y `RESPALDO_CLAVE` |
| 2026-12-20 | Avisos que no bloquean (rama `avisos-no-bloqueantes`): CSP sin `'unsafe-inline'` en estilos, COOP `same-origin`, accesibilidad y rendimiento | CSP y COOP publicadas, consola sin errores, capturas iguales en celular y computador. Lighthouse en celular (3 mediciones sobre la vista previa): accesibilidad **100**; rendimiento 99 / 95 / 93 (antes en tyguas.com 88 / 90 / 91); peso de la portada de 3,6 MB a 0,56 MB | Hecho: escudo en tres tamaños (`srcset`), conexión previa a Supabase, fotos y logos diferidos, video del jersey al acercarse, comentarios fuera de `dist/`. **No llega a 100 fijo en celular:** la portada va sin comprimir por el `no-transform` (decisión del 2026-12-20), `estilos.css` y `ajuste-pantalla.js` deben llegar antes del primer pintado y la portada es muy alta para el celular simulado. Subirlo más exigiría CSS esencial en línea con hashes en la CSP, quitar `no-transform` o `content-visibility` (puede romper las fotos de fondo fijas); quedan a decisión del usuario. El mínimo de `lighthouserc.json` no se tocó |
| 2026-12-20 | Primera corrida con los secretos `SUPABASE_DB_URL` (Session pooler) y `RESPALDO_CLAVE` | **Todo en verde, incluida la base:** revisión rápida sin tablas sin RLS ni permisos peligrosos para visitantes; `permisos.sql` completo sin fallas; respaldo cifrado generado (`respaldo-22`, 30 KB, se guarda como artefacto del flujo) | Ninguna. Desde ahora la prueba de la base y el respaldo corren solos cada lunes |
| 2026-12-20 | Registro CAA en Cloudflare (`0 issue` y `0 issuewild` para `pki.goog`, Google Trust Services, que emite el certificado actual) | Responde en el DNS; Cloudflare agregó solo los de las demás entidades que usa (Let's Encrypt, SSL.com, DigiCert, Comodo). El informe TLS ya lo marca como disponible y el flujo completo salió en verde | Ninguna. El aviso «sin registro CAA» quedó resuelto |
| 2026-12-20 | Flujos unificados con la plantilla | Permisos por trabajo (solo «auditoria» y «aviso» crean incidencias), herramientas en versión fija (Semgrep 1.189.0, Retire 6.1.2, html-validate 11.29.0, Supabase CLI 3.6.0, http-server 14.1.1), setup-node 7.2.0 en el complementario, la revisión del dominio omite direcciones provisionales y la de buscadores salta las páginas con `noindex` | Ninguna |
