# Encargo 68: premio del Rey Ciego, «Ojos Abiertos», y guardar en las salas nuevas
El autor ya decidió el mecanismo (`DECISIONES.md`, «Mejora del Rey Ciego: 1 y 3»). La especificación está en `docs/propuestas/equipo_34_99.md`, apartado 5: síguela.
1. **Fallo:** `VALID_ZONES` en `src/systems/storage.ts` no incluye raiz_padre, veta_madre ni campanario_viento; una partida guardada allí vuelve a Vado Ceniza. Derívalo de la lista real de zonas para que no se repita, y añade una prueba que recorra todas las zonas.
2. **Ojos Abiertos:** poder permanente (la esquiva perfecta frena el tiempo más: 1,05 s a escala 0,16) y varios niveles de golpe, una sola vez. El número de niveles va en UNA constante, `NIVELES_OJOS = 5`, porque el autor aún no lo confirma.
3. **Quinto segmento de ATB** para siempre: aro, reservas de los tres equipos, guardado, práctica y Partida nueva +. Sin el premio, el juego queda idéntico y el aro dibuja 4 arcos.
4. Partidas viejas que ya vencieron al Rey: reciben el poder y el segmento, no los niveles.
5. Textos mínimos por `_t`, español e inglés, marcados en el informe como borrador. Ningún sonido, icono ni color nuevo.
Prueba nueva `tools/pruebas/ojos.mjs`. Capturas del aro con 4 y 5 segmentos en `.pruebas/ojos/`.
Pruebas extra: ojos, equipos, nivel, progreso, especiales, tutorial, bossrush, `partida.mjs pagar`.

PRUEBAS (dos a la vez como mucho): `npm run -s check`, `npm run -s contenido`, `. .pruebas/listo.sh`, y `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`. Siempre `sombreadores` y `fugas`; más las que toque tu cambio. Las capturas se sacan con el bucle parado y `game.interno.postfx.composer.render()` antes de leer el lienzo (mira cómo lo hace `tools/pruebas/sombreadores.mjs`). En GLSL, `max` y `min` aceptan solo 2 argumentos.

REGLAS: trabaja SOLO en el directorio actual. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH. PROHIBIDO: git que cambie algo (commit, push, checkout, stash, reset, restore), instalar, borrar lo que no creaste, subir o publicar nada. No decidas nada creativo: el autor elige sonidos, iconos, estilo, colores y textos; tú preparas opciones apagadas por defecto. Lee `DECISIONES.md` y no propongas lo ya rechazado ni preguntes lo ya decidido. Español latino neutral, sin modismos. Guarda avances en archivos según terminas cada parte: el equipo se suspende a una hora fija y solo cuenta lo guardado.
Termina con ## Findings (qué hiciste, archivos, resultado literal de cada prueba, dudas) y ## Status.
