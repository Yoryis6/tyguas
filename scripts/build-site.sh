#!/usr/bin/env bash
# Prepara la carpeta dist/ que publica Cloudflare Pages.
# Configuración en Cloudflare Pages: Build command = "bash scripts/build-site.sh", Output = "dist".
# Solo copia lo que forma parte del sitio: páginas .html de la raíz, public/ y archivos de
# configuración web. Si el proyecto usa otro stack (Next.js, etc.), reemplazar este script
# por su comando de compilación (ver CLAUDE.md, sección 1).
set -euo pipefail

cd "$(dirname "$0")/.."

rm -rf dist
mkdir -p dist

# Páginas del sitio (todas las .html de la raíz).
shopt -s nullglob
paginas=(*.html)
if [ ${#paginas[@]} -eq 0 ]; then
  echo "Aviso: todavía no hay páginas .html en la raíz del proyecto."
else
  cp "${paginas[@]}" dist/
fi

# Configuración web de Cloudflare Pages (solo las que existan).
for f in _headers _redirects robots.txt sitemap.xml favicon.ico; do
  [ -f "$f" ] && cp "$f" dist/
done

# Contacto para reportar fallas de seguridad (/.well-known/security.txt).
[ -d .well-known ] && cp -R .well-known dist/.well-known

# Estilos, scripts, imágenes y datos.
[ -d public ] && cp -R public dist/public
find dist -name .gitkeep -delete

# Copia publicada más liviana (2026-12-20, para subir el rendimiento de Lighthouse): se quitan los
# comentarios del HTML y del CSS solo en dist/. Los archivos fuente los conservan (cada regla de
# CSS lleva su comentario). El CSS pasa de 22,6 a 12,2 KB comprimido y el HTML de la portada, que
# Cloudflare entrega sin comprimir por el «no-transform» de _headers, de 29,8 a 24,6 KB.
# Los comentarios del JavaScript no se tocan (quitarlos con una expresión regular no es seguro).
# Se prueba cada nombre porque en Windows «python3» puede ser un acceso directo que no funciona.
py=""
for p in python3 python; do
  if "$p" -c "import sys" >/dev/null 2>&1; then py="$p"; break; fi
done
if [ -n "$py" ]; then
  "$py" - <<'PY'
import pathlib, re
for ruta in list(pathlib.Path("dist").glob("*.html")) + list(pathlib.Path("dist/public/css").glob("*.css")):
    texto = ruta.read_text(encoding="utf-8")
    patron = r"<!--.*?-->" if ruta.suffix == ".html" else r"/\*.*?\*/"
    texto = re.sub(patron, "", texto, flags=re.S)
    texto = re.sub(r"\n[ \t]*(?:\n[ \t]*)+", "\n", texto)  # líneas que quedaron vacías
    ruta.write_bytes(texto.encode("utf-8"))  # sin cambiar los saltos de línea
PY
else
  echo "Aviso: sin python3 no se quitan los comentarios de dist/ (el sitio funciona igual)."
fi

# Ningún archivo puede pasar de 25 MiB en Cloudflare Pages.
too_big=$(find dist -type f -size +24M -print)
if [ -n "$too_big" ]; then
  echo "Archivos demasiado grandes para Cloudflare Pages:" >&2
  echo "$too_big" >&2
  exit 1
fi

echo "Sitio listo en dist/"
