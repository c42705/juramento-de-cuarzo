#!/bin/bash
# fotos del segundo borrador: tools/menus/fotos2.sh "p=atributos&sel=1" nombre [ancho alto]
cd "$(dirname "$0")/../.." && node --experimental-websocket .pruebas/ver.mjs "file://$PWD/prueba/menus.html#limpio&$1" .pruebas/m2/$2 ${3:-1920} ${4:-1080}
