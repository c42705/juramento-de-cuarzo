# Encargo 57: que el especial del arma se vea y se aprenda
Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
El autor jugó una versión entera sin saber que cada arma tiene un especial (L en teclado, R2 en mando; `arteLegendario` en `src/juego/combateSelaArte.ts`, datos en `src/data/especiales.ts`). Solo se explica en la ficha del arma, dentro de la bolsa. No cambies daños, costes, efectos ni teclas. Sin dibujos, iconos ni sonidos nuevos: texto y las piezas de interfaz que ya existen. Interfaz refinada, discreta, texto primero.

1. **Junto al aro del arma** (`src/ui/aro.ts` y su HUD): una línea corta con el glifo de la acción `weapon_art` (teclado o mando, según lo que se use) y el nombre del especial del arma equipada: «L · Corriente del Vado». Apagada si falta ATB, encendida cuando hay suficiente (1 tramo; 2 en las legendarias), con un brillo breve al pasar a estar lista. Cambia al cambiar de arma. No tapa nada a 1280x720 ni 1600x900, ni en táctil.
2. **La primera vez que se equipa cada arma** (marca por arma en `progress.marcas`, `especial_visto_<id>`): aviso de 4 s: «Especial de {arma}: {nombre}. Pulsa {tecla} cuando tengas {n} tramo de ATB.» (plural «tramos»). Fuera de combate y sin tapar ventanas de obtención: espera su turno. Partidas viejas: sale una vez por arma al equiparla.
3. **Ventana de obtención de un arma**: una línea con «Especial: {nombre} ({tecla})».
4. **Tutorial** (`src/juego/practica.ts`): añade un paso final, lanzar el especial una vez, con el ATB lleno para ese paso; se puede saltar como los demás.
5. Textos por `_t` (`contenido/idiomas/es.json`) y su inglés, borrador.

Pruebas, una a la vez: `npm run -s check`; `npm run -s contenido`; `node tools/contenido/idiomas.mjs revisa`; `. .pruebas/listo.sh`; `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs` con: `especial_visible.mjs` nueva (con pulsaciones reales de L: las nueve armas lanzan su especial y gastan su ATB; la línea cambia de nombre y de estado; el aviso sale una sola vez por arma), especiales, letreros, menus, huecos, tutorial si existe.
Capturas en `.pruebas/especial/`: `apagado.png`, `listo.png`, `aviso.png`, `obtencion.png`, `tutorial.png`.

PROHIBIDO: git (commit, push, checkout, stash, reset, restore), instalar, tocar `.pruebas/copias`. Conserva los cambios ajenos sin guardar. Termina con ## Findings (archivos, resultado literal de cada prueba, dudas) y ## Status. Máximo 40 líneas.
