# 70 · Relámpago definitivo: A con pocas chispas pequeñas

El autor eligió: «Rayo quebrado con un poco de chispas pequeñas».
1. En `src/systems/relampagoVfx.ts` deja la variante A (rayo quebrado) tal como se aprobó, como comportamiento normal sin parámetro, y añádele unas pocas chispas pequeñas en los puntos de impacto. El rayo manda; las chispas acompañan. Mismos colores que A.
2. Quita `?relampago=` y el código de B y C que quede sin uso. Quita también el dibujo antiguo invisible si ya no lo usa nadie.
3. No cambies daño, alcance, objetivos ni sonido. Respeta efectos reducidos y el límite de partículas. Sin sombreadores compilados en pleno combate y sin recursos sin liberar.
4. Con el bucle parado y `composer.render()`, haz `.pruebas/relampago/final.gif` y `final.jpg` (tira de cuadros, sobre suelo claro y oscuro, 1 y 4 enemigos).
5. Pasa: `npm run -s check`, `. .pruebas/listo.sh`, y `sombreadores`, `fugas`, `legible`, `especiales`, `enjambre` (`PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`).

No uses git para cambiar nada. Informe en español neutral con `## Findings` (resultados literales, dudas) y `## Status`.
