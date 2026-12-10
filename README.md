# TYGUAS del Páramo Colombia — sitio web oficial

Casa digital de la comunidad de ciclomontañismo TYGUAS del Páramo (Usme, Bogotá): agenda de salidas, rutas con GPX, reglamento de seguridad, galería y crónicas, aliados, indumentaria e inscripción de ciclistas nuevos, con un panel privado para los líderes.

«Más que un grupo de ciclistas, somos una familia que pedalea unida, conquista montañas y deja huellas imborrables en cada camino.»

## Estructura

| Carpeta o archivo | Para qué sirve |
|---|---|
| `*.html` (raíz) | Páginas del sitio |
| `public/js/`, `public/css/`, `public/img/`, `public/data/` | Código, estilos, imágenes y datos públicos |
| `logos/` | Originales del escudo y del águila (no se publican; las versiones optimizadas van en `public/img/`) |
| `scripts/build-site.sh` | Arma la carpeta `dist/` que publica Cloudflare Pages |
| `supabase/migrations/` | Cambios de la base de datos, en orden |
| `supabase/tests/permisos.sql` | Ataques simulados a la base de datos |
| `tests/` | Pruebas automáticas de Python |
| `docs/` | Mantenimiento y pruebas de seguridad |
| `_headers`, `_redirects`, `robots.txt` | Seguridad, redirecciones y buscadores |
| `CLAUDE.md` / `AGENTS.md` | Reglas para Claude Code y Codex |
| `.claude/` | Protecciones y habilidades de Claude Code |
| `.github/` | Mantenimiento automático y Dependabot |

Desarrollo y soporte: Infinity Systems.
