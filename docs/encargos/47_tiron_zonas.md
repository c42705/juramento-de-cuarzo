# Encargo: quitar el tirón al entrar en una zona (máximo 50 minutos)

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Lee `docs/rendimiento.md`. Hoy el peor cuadro al entrar es: Cumbres 482 ms, Prados 342 ms, Marisma 331 ms. Meta: ninguno por encima de 120 ms; si no se puede, lo más bajo posible y explica qué queda.
1. Mide primero dónde se va el tiempo de `loadZone` por zona (todas) con `performance.now()` por tramo: montar geometría, liberar lo anterior, crear rivales, compilar materiales (incluidos los de profundidad de sombra), subir texturas, primer dibujado. Tabla en `docs/rendimiento.md`. No optimices nada que no salga en la tabla.
2. Arregla por orden de peso. Vías válidas: repartir el montaje en varios cuadros DETRÁS del fundido o del rótulo de zona que ya existe (sin alargarlo más de 0,2 s); guardar en caché geometrías y máscaras que se recalculan igual; `compileAsync` antes de mostrar; liberar la zona anterior por partes después de entrar; preparar la zona vecina en ratos libres (`requestIdleCallback`) solo si la memoria no crece más de un 15 %.
3. La zona no puede verse a medio montar, y Sela no puede moverse, recibir daño ni caer fuera del suelo mientras carga. El orden de efectos de `loadZone` (misiones, música, rivales, guardado) no cambia; las pruebas llaman a `loadZone` y `teleport` de forma síncrona y deben seguir funcionando igual.
4. Mide después en las mismas condiciones, y que `tools/pruebas/fugas.mjs` siga bien.
Nada visible, audible ni jugable cambia fuera de quitar el tirón. PROHIBIDO: git commit/push/checkout/stash, instalar, bajar calidad visual, quitar o suavizar comprobaciones, dejar temporales grandes.
Pasa check, listo.sh y, de una en una, con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`: fugas, completo, muro, mazmorras, camara, musica, nocturnos, especiales.
Termina con ## Findings (cifras reales antes/después) y ## Status. Máximo 25 líneas.
