#!/bin/bash
# Fotos del borrador de biomas -> .pruebas/biomas/<bioma>.jpg   uso: tools/biomas/fotos.sh [bioma,...]
cd "$(dirname "$0")/../.." && mkdir -p .pruebas/biomas
[ -f .pruebas/biomas/tex/sal.png ] || python3 tools/biomas/pinta.py > /dev/null
node_modules/esbuild/bin/esbuild tools/biomas/entrada.ts --bundle --format=esm --target=es2022 --outfile=.pruebas/biomas/bundle.js --log-level=warning || exit 1
sed -e 's#<head>#<head><base href="/">#' -e 's#dist/bundle.js#.pruebas/biomas/bundle.js#' index.html > .pruebas/biomas/index.html
PAGINA=.pruebas/biomas/index.html NODE_OPTIONS=--experimental-websocket timeout 100 node tools/pruebas/juego.mjs biomas "$1" 2>&1 | grep -v Warning
for b in petrificado marisma minas cumbres; do [ -f .pruebas/biomas/$b.jpg ] && convert .pruebas/biomas/$b.jpg -crop 1500x844+50+0 +repage -quality 90 prueba/bioma_$b.jpg; done; cp tools/biomas/pagina.html prueba/biomas.html
