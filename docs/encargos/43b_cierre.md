# Encargo: cerrar el trabajo de rendimiento (corto, máximo 40 minutos)

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
El encargo 43_rendimiento.md se cortó por tiempo. Sus cambios están en el último commit (`git show HEAD --stat`): precompilar materiales, clima sin reescribir buffers, HUD con menos escrituras, audio. NO empieces optimizaciones nuevas grandes.
1. Revisa ese diff buscando errores: `precalientaMateriales` y `materialesDeEscena` deben usarse de verdad (si algo quedó sin llamar, conéctalo o bórralo); cuánto alarga la carga hasta el título (máximo 1,5 s más; si pasa, reduce la lista); el clima debe verse igual al cambiar de zona y de clima; los rótulos del HUD deben actualizarse siempre (vida, resonancia, cooldowns, jefe, estados).
2. Mide antes (commit 29aa1e8, compilado aparte en `.pruebas/`, con `git show` o `git archive`, SIN cambiar de rama ni tocar el árbol) y después: fps medio, peor 1 %, cuadros de más de 25 ms, llamadas de dibujo y memoria, en 4 zonas, 1 jefe y los 3 especiales de hoja. Cada medición de 10 a 15 s, una a la vez. Al entrar a una zona, el mayor tirón.
3. Fugas: `tools/pruebas/fugas.mjs` ya empezada: 6 cambios de zona ida y vuelta, con geometrías, texturas y programas estables (tolerancia 5 %). Arregla la fuga si la hay.
4. Escribe `docs/rendimiento.md`: tabla antes/después, qué se cambió, y qué queda por hacer en orden de impacto. Datos reales; si algo empeoró, dilo.
Pasa check, listo.sh y, con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`: fugas, especiales, particulas, estados, menus, completo.
PROHIBIDO: git commit/push/checkout/stash, instalar, bajar la calidad visual, cambiar daños o tiempos, quitar comprobaciones. Termina con ## Findings y ## Status. Máximo 25 líneas.
