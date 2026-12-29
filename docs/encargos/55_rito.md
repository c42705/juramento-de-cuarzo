# Encargo 55: el rito del altar y el Final I
Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Aprobado por el autor. Otros hacen a la vez los jefes y la puerta. Tú SOLO puedes tocar: `contenido/finales.json`, `contenido/historia/04_alto_sello.json`, sus versiones en `contenido/idiomas/en/`, `src/contenido/motor.ts`, `src/contenido/tipos.ts`, `src/juego/historia.ts` (solo `terminaJuego`), `tools/contenido/revisa.mjs`, `tools/pruebas/partida.mjs`, `tools/pruebas/finales.mjs` (nueva).

## Qué hacer
1. En `motor.ts`, condición nueva `noche` («es de noche en el mundo»: `worldTimeHours >= 20 || < 5`, igual que `nocheEspecial` en `src/data/subjefes.ts`). Marca nueva de la casa: `rito_pagado` con `enMarcas`.
2. En `04_alto_sello.json`, diálogo `altar_ready`, PRIMERA opción nueva: texto «Dejar cinco mil monedas sobre la piedra y firmar en el Libro del Sello.», que solo aparece cuando se cumple TODO:
   `marca:peaje_pagado`, `monedas:5000`, `noche`, `no marca:pozo_forzado`, `marca:barrera_abierta`, `vencido:garza`, `vencido:mastin`, `vencido:confesor`, `vencido:viejo`, `vencido:perforador`, `vencido:juez`, `tiene:weapon.sun_edge`, `tiene:weapon.frost_fang`, `tiene:weapon.night_verdict`, `marca:pagina_leida o tiene:pagina_libro_sello`.
   Efectos, en este orden: cobrar 5000 (mira cómo cobra 150 el peaje en `02_sendero_molino.json`), `marca:rito_pagado`, `final`.
   No se añade ninguna pista ni lista de lo que falta: es un final secreto. Las demás opciones quedan igual.
3. `finales.json`: `ending_shatter` pide `marca:rito_pagado` en vez de `marca:peaje_pagado`. `ending_seal` no cambia. Todo lo demás cae en `ending_ash`.
4. Segunda apertura del Final III: si `marca:peaje_pagado` y no `marca:rito_pagado`, el epílogo de `ending_ash` empieza con este texto, literal: «Pagaste el peaje y creíste que bastaba. Tienes una línea en el Libro del Sello, pero ningún pacto en la Sima. Sela, que vino a cobrar, no tiene casa a la que volver.» Sustituye SOLO al párrafo de apertura equivalente; si hace falta, admite en `tipos.ts` una variante con condición. El resto del final queda igual.
5. Una partida que ya vio un final lo conserva.
6. Inglés, borrador, de cada texto nuevo.

## Pruebas
`npm run -s check`; `npm run -s contenido`; `node tools/contenido/idiomas.mjs revisa`.
`tools/pruebas/finales.mjs` (estilo de `tools/pruebas/respuestas.mjs`): con todo cumplido la opción sale, cobra 5000 exactas y da Final I; quitando CADA requisito por separado la opción NO sale; con 4999 monedas no sale; pagar el molino sin rito da Final III con la apertura nueva; sin decidir da Final III con la de siempre; rechazar da Final II. En `partida.mjs`, la ruta «pagar» espera ahora Final III.
Compila con `node tools/pruebas/zz_p6.mjs` y pasa con `PAGINA=.pruebas/p6.html timeout 290 node --experimental-websocket tools/pruebas/finales.mjs`. NO uses `.pruebas/listo.sh`.

PROHIBIDO: git (commit, push, checkout, stash, reset, restore), instalar, tocar otros archivos. Termina con ## Findings (archivos, resultado literal de cada prueba, dudas) y ## Status. Máximo 40 líneas.
