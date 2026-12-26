# Ficha de posicionamiento: TYGUAS del Páramo Colombia

Resumen de `CLAUDE.md` para la skill `seo`. Si algo no coincide, manda `CLAUDE.md`; corrige esta ficha.

- **Etapa:** publicado
- **Dirección oficial:** https://tyguas.com (sin `www`)
- **Público:** ciclistas que quieren unirse, miembros, aliados y patrocinadores
- **Acción principal:** «Únete al grupo» (`inscripcion.html`); secundaria, «Voy a ir» en la agenda
- **Zona e idioma:** Usme y Bogotá, Colombia; español. `hreflang` no aplica
- **Páginas privadas (nunca en buscadores):** `/panel`
- **Compilar y revisar:** `bash scripts/build-site.sh`, salida `dist`
- **Datos disponibles:** Search Console: por confirmar con el usuario.

## Límites propios de este proyecto
- El repositorio es **público**: ni cifras de visitas ni datos internos en la bitácora.
- Historia, misión, visión y valores solo los cambian Leonel y Pablo desde el panel.
- Nunca datos médicos, ubicación en vivo ni direcciones de residencia; fotos de menores solo con autorización escrita.
- No es un negocio con local: no declarar dirección ni `LocalBusiness`.
- Solo Claude Code: no crear `AGENTS.md`, `.agents/` ni `.codex/`.

## Por dónde empezar
- `/seo sin-javascript`: la agenda y los textos se leen de Supabase; ver qué queda en el HTML.
- `/seo diagnostico` cuando haya datos (el dominio es del 20/12/2026: aún es normal tener pocos).
