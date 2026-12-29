# Encargo 56: que se entienda para qué sirven los fragmentos del sello
Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Pedido por el autor (DECISIONES.md, final). Los textos van literales. En el código, los textos pasan por `_t` con su clave en `contenido/idiomas/es.json` y su inglés (borrador) en `contenido/idiomas/en/`.
Solo afecta a los tres subjefes con fragmento (`SUBJEFES_SELLO` en `src/data/subjefes.ts`), no a los que tienen `llave`.

## Qué hacer
1. **Al vencer al subjefe** (`src/juego/dano.ts`, bloque `enemy.esSubjefe`): si su fragmento aún no se tiene, el aviso dice «{nombre} derrotado. La reja del cofre se ha abierto.», 3,5 s. Si ya se tiene, como hoy.
2. **Al abrir el cofre** (`src/juego/mazmorra.ts`, donde se pone `fragmentos`): en vez del aviso corto, la ventana de obtención de siempre (`hud.enqueueAcquisitionPopup`, ficha tipo `buildItemAcquisitionPayload`), con el texto calculado en el momento. Módulo nuevo `src/juego/fragmentos.ts` con una función pura `fichaFragmento(progress, clave)`. Es la primera ventana del cofre, antes de receta y objetos.
   - Nombre: «Fragmento del sello» · Categoría: «Objeto clave» · Rareza LEGENDARY · Icono provisional: `assets/icons/item_seal_pass.png`.
   - Descripción: «Una de las tres piezas que abren la barrera de cristal de Vega de Cuarzo. Detrás espera el Centinela, el primer custodio.»
   - Siguiente paso, si faltan dos: «Llevas 1 de 3. Te faltan dos: {pista} {pista}»
   - Si falta uno: «Llevas 2 de 3. Te falta uno: {pista}»
   - Con los tres: «Ya tienes los tres. Ve a [[gold:Vega de Cuarzo]], al norte de Prados de Ceniza, y toca la barrera de cristal para abrirla.»
   - Pistas: garza → «la [[gold:Garza Blanca]] anida en la Balsa Hundida, dentro de la Marisma, al oeste de Vado Ceniza.» · mastin → «el [[gold:Mastín de Brasas]] guarda la Cámara del Horno, dentro de la Cripta, al oeste de Prados de Ceniza.» · confesor → «el [[gold:Confesor del Péndulo]] vela en el Ábside del Coro, dentro de la Capilla de la Escarcha, a la que se llega por el Sendero del Molino.» (con mayúscula inicial cuando empiecen frase).
   - La ventana debe caber entera a 1280x720 y a 1600x900, en español y en inglés.
3. **En la bolsa**, sección de objetos clave: «Fragmento del sello» con la cantidad (1/3, 2/3, 3/3), la misma descripción y el mismo «siguiente paso», calculados con el progreso. Sale de `progress.fragmentos`, sin duplicar el dato en el inventario; no se vende. Desaparece cuando la barrera ya está abierta.
4. **Misión «Primer Custodio»** en la bitácora y en el rastreador: mientras la barrera siga cerrada y falte algún fragmento, muestra la lista de los tres, tachados los conseguidos, con el mismo sistema que `pistasAbadesa` (`src/juego/abadesa.ts`) y sus sitios: «Fragmento de la Garza Blanca · Marisma», «Fragmento del Mastín de Brasas · Cripta», «Fragmento del Confesor · Capilla de la Escarcha». Con los tres, el paso es: «Abre la barrera de cristal en Vega de Cuarzo con los tres fragmentos.» El camino del Pozo sigue mencionado como hoy.
5. **En la barrera**, al tocarla sin los tres: el aviso dice cuántos llevas y nombra solo los que faltan con su lugar, con las mismas pistas; dura 6 s.
6. Partidas guardadas: quien ya tiene fragmentos los ve en la bolsa y en la misión, sin ventanas atrasadas.

## Pruebas (una a la vez)
`npm run -s check`; `npm run -s contenido`; `node tools/contenido/idiomas.mjs revisa`; `. .pruebas/listo.sh`; `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs` con: `fragmentos.mjs` nueva (los seis órdenes posibles: texto exacto de la ventana con 1, 2 y 3; bolsa; misión; barrera; partida vieja; partida ya abierta), subjefes, centinela, cofres, letreros, menus.
Capturas en `.pruebas/fragmentos/`: `uno.png`, `dos.png`, `tres.png`, `bolsa.png`, `mision.png`, `barrera.png`.

PROHIBIDO: git (commit, push, checkout, stash, reset, restore), instalar, tocar `.pruebas/copias`. Conserva los cambios ajenos sin guardar. Termina con ## Findings (archivos, resultado literal de cada prueba, dudas) y ## Status. Máximo 40 líneas.
