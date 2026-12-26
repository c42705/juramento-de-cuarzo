#!/bin/bash
# Las cuatro variaciones del aro en prueba/aro_1..4.jpg: la pelea entera y, debajo, la misma pieza con otras armas
cd "$(dirname "$0")/../../.." && mkdir -p .pruebas/aros prueba/combate2 && cp tools/menus/combate2/combate.html prueba/ && cp tools/menus/combate2/aros.js prueba/combate2/
T=("" "Sin cajas: icono redondo y letra suelta" "Solo iconos: nada de letra" "Letra grande siguiendo el aro, sin iconos" "Tres aros en uno: las reservas van dentro" "Nombre y rombitos + las tres barras concéntricas"); F=assets/fonts/Spectral-Bold.ttf
for v in ${@:-1 2 3 4}; do (for a in escarcha fuego noche acero; do timeout 40 node .pruebas/ver.mjs "file://$PWD/prueba/combate.html?foto=v$v&arma=$a" .pruebas/aros/$v$a 1920 1080 >/dev/null; done
 for a in fuego noche acero; do convert .pruebas/aros/$v${a}_0.jpg -crop 760x400+1160+680 +repage -resize 632x -background '#0b0e15' -gravity north -splice 0x40 -font $F -pointsize 24 -fill '#efe2c0' -annotate +0+6 "Arma de $a" .pruebas/aros/$v$a.png; done
 convert .pruebas/aros/${v}fuego.png .pruebas/aros/${v}noche.png .pruebas/aros/${v}acero.png -background '#0b0e15' +append -gravity center -extent 1920x374 .pruebas/aros/f$v.png
 convert .pruebas/aros/${v}escarcha_0.jpg -background '#0b0e15' -gravity north -splice 0x64 -font $F -pointsize 32 -fill '#efe2c0' -annotate +0+12 "$v · ${T[$v]}" .pruebas/aros/f$v.png -append -resize 1600x -quality 88 prueba/aro_$v.jpg) & done; wait
