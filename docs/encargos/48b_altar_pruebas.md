# Encargo 48b: el Altar Helado, parte 2 (pruebas)

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
La sala ya esta programada (`src/juego/altarHelado.ts`, zona `altar_helado`). El diseño: `docs/encargos/32_altar_helado.md`; el aspecto: `docs/encargos/48_altar_sala.md`.
1. Escribe `tools/pruebas/altar.mjs` con TODO lo de «Pruebas» del 32, al estilo de las demas (con `perfil.mjs`). Ademas: cambiar de zona y volver no deja medidor, llama ni enemigos; en los menus el frio no sube; morir en la oleada no encierra; guardar y recargar en mitad de una oleada tampoco. Si la prueba halla un fallo del juego, arregla el juego, no la prueba.
2. Compila con `node tools/pruebas/zz_p6.mjs` y pasa, de una en una, con `PAGINA=.pruebas/p6.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`: altar, recetas, partida pagar, partida rechazar, tutorial, letreros, voz_final, fugas, completo teclado; y `mazmorras` con node a secas. NO uses `.pruebas/listo.sh` ni `tools/pruebas/fija.mjs`.
3. Capturas reales en `.pruebas/altar/`: `entrada.png`, `braseros.png` (dos encendidos y Sela con la llama), `oleada.png`, `premio.png`.
PROHIBIDO: git (commit, push, checkout, stash, reset, restore), instalar, quitar comprobaciones, cambiar cifras del diseño. Hay cambios ajenos sin guardar: conservalos.
Termina con ## Findings (resultado literal de cada prueba, fallos arreglados, lo que no se pudo) y ## Status. Maximo 40 lineas.
