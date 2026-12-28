# Encargo 48: el Altar Helado, parte 1 (la sala y sus reglas)

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Lee entero `docs/encargos/32_altar_helado.md`: es el diseño aprobado y manda en todo menos en lo que se cambia aqui. Lee tambien `docs/analisis_altar_helado.md` (los numeros de linea ya no valen: varios archivos se dividieron; busca por nombre de funcion).

## Aspecto aprobado (`.pruebas/lugares/altar_a.jpg`, descrito)
Sala alta de piedra gris azulada: dos filas de columnas redondas con nieve en la base y en el capitel, arcos con carambanos. Al fondo, tres escalones y un altar de piedra tallada con un bloque de hielo celeste translucido y la espada dentro. Cuatro braseros de hierro negro con patas, dos a cada lado del pasillo central, y otro encendido en la entrada. Suelo de losas con nieve en los bordes y un cerco despejado junto a cada brasero encendido. Luz: penumbra azul; naranja calido solo junto al fuego. Al vencer, el bloque se rompe en trozos a los pies del altar, baja un haz celeste y la espada flota vertical. Usa materiales y piezas que ya existen; ninguna imagen ni color nuevos.

## Lo que haces en esta parte
1. La zona `altar_helado`, su entrada desde el extremo este del Sendero del Molino y la salida.
2. Frio, llama, braseros, oleadas, premio, muerte, carga de partida y partidas viejas, como dice el 32. La logica propia va en un modulo nuevo `src/juego/altarHelado.ts`; en los demas archivos solo enganches cortos.
3. Todo estado pasajero (medidor, llama, oleada) se limpia al salir de la zona, morir y volver al titulo. Nada de temporizadores del navegador: usa el tiempo del juego, que se para en los menus.
4. Expon para las pruebas un objeto con el estado en `g.altar`: `{ frio, llama, encendidos, oleada, resuelto }`.
5. Textos: minimos, por `_t` (`src/i18n`) o en `contenido/`, con su ingles en `contenido/idiomas/en/`; luego `node tools/contenido/idiomas.mjs extrae`, `aplica` y `revisa`. Reutiliza los que ya hay. No cambies los del autor.
6. Actualiza las partes de `completo.mjs`, `partida.mjs`, `recetas.mjs` y otras pruebas que cogen `shrine_frost_fang` en el Sendero, sin quitar comprobaciones. No las ejecutes todavia.
7. Si el Colmillo se necesita para algo antes (forja, misiones), comprueba que el juego se puede seguir terminando.

## Comprueba
Solo `npm run -s check` y `npm run contenido`. NO ejecutes pruebas de navegador ni `.pruebas/listo.sh` ni `tools/pruebas/fija.mjs`: hay una medicion en marcha.

PROHIBIDO: git (commit, push, checkout, stash, reset, restore), instalar, colores nuevos, cambiar cifras de otros sistemas. Hay cambios ajenos sin guardar en `src/juego/escena.ts`, `src/main.ts`, `src/mainBoot.ts`, `src/world/zonas/piezas.ts`, `tools/pruebas/fugas.mjs`, `tools/pruebas/mazmorras.mjs`, `docs/rendimiento.md` y `PENDIENTES.md`: conservalos; si necesitas uno, solo añade.
Ojo: `roca()`, `macizo()` y demas piezas entregan copias; puedes moverlas sin miedo.
Termina con ## Findings (archivos, textos nuevos literales, enganches, dudas) y ## Status. Maximo 40 lineas.
