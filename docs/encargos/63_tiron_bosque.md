# Encargo 63: el tirón de la primera entrada al Bosque Petrificado
La primera entrada tarda unos 150 ms en su peor fotograma; la meta es 120. Lee `docs/rendimiento.md` y usa `tools/pruebas/entrada.mjs` (valor central de al menos tres medidas, sin otra prueba a la vez).
1. Perfila qué ocupa ese fotograma: compilar, subir texturas, crear geometría, sombras, sprites. Escribe la tabla.
2. Arregla lo principal repartiendo o precalentando el trabajo (`programaPreparacion`, `precalientaMateriales` y la muestra en `src/juego/escena.ts`), sin cambiar cómo se ve nada ni alargar la carga inicial más de 0,3 s.
3. Comprueba que Marisma, Minas y Cumbres no empeoran. Antes y después en `docs/rendimiento.md`. Si no llegas a 120, deja lo que mejore y di qué falta.
Pruebas extra: entrada, limpieza, `enjambre.mjs --cantidades=12,22 --ms=8000`.

PRUEBAS (dos a la vez como mucho): `npm run -s check`, `npm run -s contenido`, `. .pruebas/listo.sh`, y `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`. Siempre `sombreadores` y `fugas`; más las que toque tu cambio. Las capturas se sacan con el bucle parado y `game.interno.postfx.composer.render()` antes de leer el lienzo (mira cómo lo hace `tools/pruebas/sombreadores.mjs`). En GLSL, `max` y `min` aceptan solo 2 argumentos.

REGLAS: trabaja SOLO en el directorio actual. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH. PROHIBIDO: git que cambie algo (commit, push, checkout, stash, reset, restore), instalar, borrar lo que no creaste, subir o publicar nada. No decidas nada creativo: el autor elige sonidos, iconos, estilo, colores y textos; tú preparas opciones apagadas por defecto. Lee `DECISIONES.md` y no propongas lo ya rechazado ni preguntes lo ya decidido. Español latino neutral, sin modismos. Guarda avances en archivos según terminas cada parte: el equipo se suspende a una hora fija y solo cuenta lo guardado.
Termina con ## Findings (qué hiciste, archivos, resultado literal de cada prueba, dudas) y ## Status.
