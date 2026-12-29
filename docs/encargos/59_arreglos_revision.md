# Encargo 59: arreglos de la revisión independiente (jefes de las llaves y puerta)
Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Regla: lo que se dibuja en el suelo es lo que daña, para los SEIS subjefes. No cambies daños, vidas, tiempos, tamaños ni colores de los avisos. Sin arte ni sonidos nuevos.

1. `src/juego/bichos.ts`, `golpeaSubjefe` → `enZona`, `zona === 'circulo'`: mide contra (q.tx, q.tz), pero el aviso de todos salvo `picado` se dibuja en el jefe. Usa (e.x, e.z) cuando `q.id !== 'picado'`.
2. `src/juego/enemigos.ts` (~160-176): si `avisaBicho` cancela el ataque por chocar con pilar, muro o brasero (`recoge` deja `e.ataque` vacío y `telegraph = 0`), se cae al golpe genérico del final y daña a Sela. Guarda antes `const eraBicho = Boolean(e.ataque)` y, si tras `avisaBicho` ya no hay ataque, no golpees ese cuadro (el aviso se oculta igual).
3. `carrera` y `embate` no pueden atravesar ni acabar dentro de casillas sólidas: al recorrer y al rematar, el jefe se queda en el último punto libre. Comprueba el tramo entre cuadros, no solo el punto final. Con 20 fps también.
4. Zonas `franja` y `falla_v`: el aviso es una elipse (semiejes largo/2 y ancho) y el daño una cápsula más larga. Haz que el daño use la misma elipse dibujada, con el margen de 0,25 m de siempre. Una sola función compartida para la forma, usada por el aviso y por el daño.
5. `src/juego/puertaAltoSello.ts` (~315): el arranque diferido tras `cargaEmblema()` debe comprobar que se sigue jugando (`g.screen === 'playing'`), que Sela sigue junto a la puerta y llevar `.catch`. Si la imagen no carga, las llaves se colocan igual, sin escena.
6. El conjunto de la escena de la puerta se crea oculto al montar Vega de Cuarzo si hay llaves por colocar, no al pulsar el botón. Se libera al salir.
7. Misión `mq_llaves_sello` (`contenido/historia/01_principal.json` y su inglés): si una llave ya está puesta (`marca:puesta_*`), el paso no dice que la lleva encima.

Pruebas: amplía `tools/pruebas/llaves.mjs`: para cada ataque de los seis subjefes, coloca a Sela en 24 puntos (dentro, borde y fuera del dibujo) y comprueba que el daño coincide con lo dibujado; choque con pilar, muro y brasero: 0 daño a Sela, jefe aturdido y luego vuelve a atacar; el jefe nunca acaba en casilla sólida en 200 cargas. Si pasa de 60 s, pártela en `llaves.mjs` y `alcances.mjs`.
Después, dos a la vez como mucho: check, contenido, idiomas revisa, `. .pruebas/listo.sh`, y `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs` con llaves, alcances, avisos, subjefes, puerta, fragmentos, bossrush, limpieza, especial_visible.

PROHIBIDO: git (commit, push, checkout, stash, reset, restore), instalar, tocar `.pruebas/copias`. Termina con ## Findings (archivos, resultado literal de cada prueba, dudas) y ## Status. Máximo 40 líneas.
