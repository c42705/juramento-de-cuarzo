# Encargo 67: tres mejoras de interfaz en borrador
Todo apagado por defecto; se enciende con `?borrador=fundido,minimapa,rotura`. Sin parámetro el juego queda idéntico. Estilo: refinado como los menús actuales, texto primero, iconos discretos.
1. `fundido`: fundido corto al cambiar de zona (0,25 s salir y 0,25 s entrar), que tape el tirón de carga sin alargarla; respeta efectos reducidos.
2. `minimapa`: pequeño, en la esquina libre de la pantalla (comprueba con mando, teclado y táctil), con salidas, misión actual y jefes ya vistos; se oculta en diálogos y menús. Se redibuja como mucho 5 veces por segundo.
3. `rotura`: la barra de postura de custodios y subjefes con un número pequeño y las debilidades como «?» hasta que un golpe de ese elemento las descubre (se guarda en la partida sin romper las viejas).
Textos por `_t` con español e inglés. Capturas en `.pruebas/borrador/` a 1280x720 y 1920x1080 de cada una, y `hoja.jpg` con antes y después.
Pruebas extra: menus, letreros, huecos, idiomas, auditoria.

PRUEBAS (dos a la vez como mucho): `npm run -s check`, `npm run -s contenido`, `. .pruebas/listo.sh`, y `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`. Siempre `sombreadores` y `fugas`; más las que toque tu cambio. Las capturas se sacan con el bucle parado y `game.interno.postfx.composer.render()` antes de leer el lienzo (mira cómo lo hace `tools/pruebas/sombreadores.mjs`). En GLSL, `max` y `min` aceptan solo 2 argumentos.

REGLAS: trabaja SOLO en el directorio actual. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH. PROHIBIDO: git que cambie algo (commit, push, checkout, stash, reset, restore), instalar, borrar lo que no creaste, subir o publicar nada. No decidas nada creativo: el autor elige sonidos, iconos, estilo, colores y textos; tú preparas opciones apagadas por defecto. Lee `DECISIONES.md` y no propongas lo ya rechazado ni preguntes lo ya decidido. Español latino neutral, sin modismos. Guarda avances en archivos según terminas cada parte: el equipo se suspende a una hora fija y solo cuenta lo guardado.
Termina con ## Findings (qué hiciste, archivos, resultado literal de cada prueba, dudas) y ## Status.
