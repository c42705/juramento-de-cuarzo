# Encargo: hielo y cuarzo distintos

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Amplía el sistema del encargo 34 (`contenido/particulas.json`, `src/systems/formas.ts`, `vfx.ts`, `legendVfx.ts`). Aspecto y movimiento aprobados: `.pruebas/particulas/duo3.py` (fórmulas exactas) y `duo3_foto.png`. Pásalo de píxeles a metros con la escala del juego.

1. **Mezcla de formas.** Un elemento puede tener `forma` y además `destellos` (proporción, 0-1), `color` y `colorDestello` (opcionales, "#rrggbb"; si faltan, el color de hoy) y `movimiento`: `normal`, `sube` o `cae`. Valídalo en `npm run contenido` y explícalo en `contenido/INSTRUCCIONES.md`.
2. **Hielo:** cristal #709cf0, destellos #96beff con halo de nieve, proporción 0,7, `sube`: estalla, frena y sube despacio meciéndose; vida x1,3.
3. **Cuarzo:** cristal #54f0d8, destellos #58f2c4, proporción 0,7, `cae`: salta, cae, rebota una vez (36 %) y se queda en el suelo, sin girar, hasta apagarse.
4. **Que no se quemen a blanco:** los cristales se dibujan tapando lo que hay detrás (mezcla normal), no sumando luz; los destellos sí suman. Como mucho UNA llamada de dibujo más en total.
5. Los dos elementos se eligen por lo que son (hielo: escarcha, frío, Colmillo, enemigos helados; cuarzo: daga, estoque, tormenta de cuarzo, cristales), no solo adivinando por el tono: donde el código sepa el elemento, que lo diga.
6. Mismo máximo de partículas; no reserves memoria por fotograma; respeta efectos reducidos.

Pruebas: amplía `tools/pruebas/particulas.mjs` (hielo acaba más alto que donde nace; cuarzo acaba en el suelo y quieto; colores y mezcla del JSON). Mide fps como en el 34. Capturas de los dos en `.pruebas/particulas/juego/{hielo,cuarzo}_nuevo.png`, a media vida.
Pasa `npm run -s check`, `npm run contenido`, `. .pruebas/listo.sh`, y con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`, de dos en dos: particulas, hechizos, estados, enemigos.
PROHIBIDO: git commit/push, instalar, cambiar otros elementos, daños o tiempos de combate, quitar comprobaciones.
Termina con ## Findings (ficheros, fps, resultado literal de cada prueba) y ## Status. Máximo 30 líneas.
