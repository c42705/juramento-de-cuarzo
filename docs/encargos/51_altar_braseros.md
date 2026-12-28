# Encargo 51: Altar Helado mas exigente (pedido del autor, 28-12)

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Pedido literal: «quiero más braseros y que sea un poco más difícil de controlar. Tienes que ser más preciso y más rápido a la hora de mantener encendidos los braseros. Y quiero que 2 braseros estén junto al altar. Eso le daría sentido a que se empieza a derretir.»
Archivos: `src/juego/altarHelado.ts` (reglas), `src/world/zonas/altarHelado.ts` (sala), `src/data/mazmorras.ts` (plano), `tools/pruebas/altar.mjs`. Hay mucho trabajo sin guardar de otros: no lo reviertas (nada de git checkout/stash/reset/commit).

## Reglas nuevas (constantes juntas y con nombre al inicio de altarHelado.ts)
1. **Seis braseros** en el puzle (hoy cuatro) mas el de la entrada, que nunca se apaga. Los dos nuevos flanquean el altar, uno a cada lado (x cerca de -5 y 5, z cerca de -15), con el mismo modelo, sin tapar escalones, espada ni paso. Quita del codigo todo «4» fijo: cuenta `puzle(m).length`.
2. **Se consumen.** Un brasero encendido dura `DURA_BRASERO = 26` s y se apaga solo. En los ultimos 6 s su llama se encoge y parpadea (se ve sin leer nada). El de la entrada no se consume.
3. **Avivar.** Con la llama en la mano, E junto a un brasero encendido del puzle con menos de 20 s lo devuelve a 26 s (rotulo «Avivar el brasero»). Sin llama, E sobre uno encendido coge la llama, como hoy.
4. **Mas rapido:** la llama que lleva Sela dura `DURA_LLAMA = 6` s (hoy 9). Se pierde con golpe o esquiva, como hoy.
5. **Mas preciso:** el alcance para interactuar baja de 2.5 a `ALCANCE = 1.7` m, y nunca elige un brasero si hay otro mas cerca. Comprueba que se llega a todos con esa distancia (el choque del brasero no debe impedirlo).
6. **Deshielo.** `deshielo` va de 0 a 1 y sube SOLO mientras los DOS braseros del altar estan encendidos: `DESHIELO_S = 40` s en total. Si falta uno, se para (no retrocede). El bloque de hielo encoge y se vuelve mas transparente segun `deshielo` (hasta un 45 % de tamano, sin destapar la espada del todo hasta el final) y gotea con unas pocas particulas de `vfxParticles`.
7. **Oleadas:** la primera empieza cuando los seis estan encendidos a la vez. Al empezar cada oleada se apaga uno, como hoy, pero nunca uno del altar en la primera. Durante las oleadas los braseros se siguen consumiendo.
8. **Final:** hacen falta las tres oleadas vencidas Y el deshielo completo. Si se vence la tercera y falta deshielo, no salen mas rivales: aviso una sola vez «El hielo cede. Mantén encendidos los dos braseros del altar.» y la salida queda abierta en ese momento.
9. Morir, salir, cargar y las partidas ya resueltas se comportan como hoy; `deshielo` y los tiempos viven en la sesion y se limpian con ella. El cambio de contexto que guarda `capturaAltar` tambien los conserva. En pausa, menu y dialogo no corren los tiempos.
10. Los textos que dicen «cuatro braseros» pasan a «seis» (es y en). Textos nuevos solo los dos de arriba, por `_t` y con su ingles. No inventes otros.

## Justo, no imposible
Mide con el robot de `altar.mjs` (con entradas reales) una vuelta completa encendiendo los seis sin rivales: debe ocupar entre el 55 % y el 75 % de `DURA_BRASERO`. Si no, ajusta SOLO `DURA_BRASERO` entre 20 y 34 s y dilo. Ningun tramo entre braseros vecinos puede gastar mas del 75 % de la llama.

## Pruebas
Actualiza `tools/pruebas/altar.mjs` a las reglas nuevas SIN quitar comprobaciones, y añade: se consume y se apaga a su hora, el aviso visual de los ultimos 6 s, avivar, alcance, el deshielo solo sube con los dos del altar, tercera oleada con deshielo a medias y luego completo, medida de la vuelta. Actualiza tambien `completo.mjs` y `partida.mjs` si pasan por el Altar. Deja fotos en `.pruebas/altar/`: `seis.png` (los seis encendidos), `deshielo_medio.png`, `altar_cerca.png`.
Pasa: `npm run -s check`, `npm run -s contenido`, `node tools/contenido/idiomas.mjs extrae` y `revisa`, `. .pruebas/listo.sh`, y con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`: altar, luego completo mando y mazmorras.
Termina con ## Findings (constantes finales, medida de la vuelta, ficheros, resultado literal de cada prueba) y ## Status. Maximo 60 lineas.
