# Arquitectura del sistema — TYGUAS del Páramo Colombia

Resumen corto para orientarse. La fuente completa y obligatoria es `CLAUDE.md` (y su copia `AGENTS.md`); si algo de aquí no coincide, manda `CLAUDE.md`.

## Qué es
Sitio web oficial de la comunidad de ciclomontañismo TYGUAS del Páramo (Usme, Bogotá). Muestra la agenda de salidas, rutas con GPX, reglamento, galería, aliados e indumentaria, recibe inscripciones de ciclistas nuevos y tiene un panel privado para que los líderes actualicen el contenido sin programar.

## Cómo está hecho
- Stack: HTML/CSS estático + JavaScript propio, Cloudflare Pages, Supabase (base de datos, cuentas del panel, archivos) y Brevo (correos).
- Páginas públicas (propuestas, se confirman al construir): Inicio, Nosotros, Rutas y Travesías, Agenda de Salidas, Únete al Grupo, Seguridad y Reglamento, Galería y Crónicas, Indumentaria, Aliados, Contacto, Política de privacidad.
- Páginas privadas: `/panel` (líderes autorizados; sesión + RLS, `no-store` y `noindex`).
- Código propio: `public/js/` · Estilos: `public/css/` · Imágenes optimizadas: `public/img/` · Datos públicos: `public/data/`.
- Archivos que no se editan a mano: `dist/`, migraciones ya aplicadas, originales de `logos/` y documentos `.docx` internos (ver `.claude/hooks/proteger.py`).

## Publicación
`bash scripts/build-site.sh` arma `dist/`; Cloudflare Pages publica solo cada envío a `main` de https://github.com/Yoryis6/tyguas. GitHub Actions: `mantenimiento.yml` (revisiones automáticas, ver `docs/mantenimiento.md`).

## Datos (Supabase) — modelo previsto, se crea en la Fase 3
- Tablas principales: `inscripciones` (con datos de emergencia, solo líderes), `mensajes_contacto`, `salidas`, `asistencias` («Voy a ir»), `rutas`, `galeria`, `cronicas` (con moderación), `aliados`, `indumentaria`, `lideres` (roles del panel), `registro_cambios`.
- Roles de usuario: visitante (lee lo publicado, envía inscripción y contacto), líder editor (gestiona contenido), líder administrador (además gestiona líderes y ve inscripciones).
- Seguridad: RLS en todas las tablas; pruebas en `supabase/tests/permisos.sql`.
- Migraciones en `supabase/migrations/` (una nueva por cada cambio; las aplicadas no se tocan).
