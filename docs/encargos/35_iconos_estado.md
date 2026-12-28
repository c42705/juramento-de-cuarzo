# Encargo: iconos de estado con el marco de la barra de vida

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Dibujos aprobados, ya con marco y fondo transparente: `.pruebas/estados/estado_{quemadura,frio,congelado,marcado,tambaleo,celeridad,salitre,petrificacion,silencio,sangrado}.png`. Así deben verse: `.pruebas/estados/muestra2.png`.

1. Guárdalos en `assets/ui/estados/ID.png` (ID del juego: burn, chill, frozen, marked, stagger, haste, brine, petrify, silence, bleed), a 128x128, centrados y sin deformar.
2. Úsalos en TODOS los sitios donde sale un estado: junto a la vida de Sela y barra de jefes (`src/ui/hud/combate.ts:296-445`), vida de los enemigos si sale, menús (`src/ui/menuIconos.ts`, `tools/menus/capa/iconos.ts`) y ayuda. Una sola función que dé la imagen por id. Como el dibujo ya trae marco, no pintes encima `status_slot*.png` para estos; el escudo y la estrella de resonancia siguen igual y del mismo tamaño que los nuevos.
3. Se conservan el tiempo restante, las cargas de Petrificación, el parpadeo, el título y el texto para lector de pantalla. En los textos pequeños (menos de 20 px) puede seguir el trazo de `glyphs.ts`.
4. La fila no puede tapar nada ni salirse con seis estados a la vez, a 1920x1080 y 1280x720.
5. Captura real en `.pruebas/estados/juego.png`: Sela con Salitre, Petrificación, Silencio y Sangrado, y otra `juego_menu.png` del menú donde se explican.
Pasa `npm run -s check`, `. .pruebas/listo.sh`, y con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`, de dos en dos: estados, menus, letreros, enemigos. Si una prueba busca la imagen vieja, actualízala y dilo; nunca quites una comprobación.
6. Añade a `tools/pruebas/estados.mjs` una comprobación de que cada marco e icono de estado mide lo mismo que su hueco y está dentro de él (una llave de más en `estilos/combate.css` los descolocó sin que ninguna prueba lo viera; ya está quitada), y otra de que las llaves de todas las hojas de `estilos/` cuadran.
PROHIBIDO: git commit/push, instalar, borrar imágenes viejas (lista las que queden sin uso), cambiar otros colores o textos.
Termina con ## Findings y ## Status. Máximo 30 líneas.
