# Encargo: partículas lisas, una por elemento y configurables

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
El autor no quiere ver píxeles cuadrados en NINGÚN efecto de combate, magia o ambiente. Los personajes y el escenario siguen en pixel art: no se tocan.
Aspecto aprobado: `.pruebas/particulas/hoja.png` (mírala si puedes). Las fórmulas exactas están en `.pruebas/particulas/hoja.py`, función `spr`: op 1 Luz, 2 Estela, 3 Cristal, 4 Voluta, 5 Destello. Pásalas a GLSL.

## 1. Partículas (`src/systems/formas.ts` y quien lo usa: vfx, ascuaVfx, legendVfx, escena, altoSello)
| Qué es | Forma |
|---|---|
| fuego y noche (brasa, luna) | voluta |
| hielo y cuarzo (copo, esquirla) | cristal |
| oro y rayo (chispa) | estela, orientada según su velocidad EN PANTALLA |
| curación (cruz) y motas de polen | luz |
| ceniza, pluma, hoja, gota, sangre | la misma silueta de hoy con bordes lisos |
- Bordes suaves de verdad: nada de `NearestFilter`, `floor(q*12)`, `floor(gl_PointCoord*n)` ni `step` como borde. Cada partícula necesita su vida (0-1) y, la estela, su dirección: añade los atributos que falten, sin reservar memoria en cada fotograma.
- La chispa de `particle_status_spark.png` y la llama de estados (`statusParticles.ts`), igual: fuego con voluta y el resto con la forma de su elemento.

## 2. Tajos, columnas y proyectiles
`impactVfx.ts:19`, `legendVfx.ts:55` y `proyectiles.ts:16,20` pixelan a propósito con `floor(vUv * uPix)`, y los proyectiles van a 14 fotogramas por segundo. Quita la rejilla y suaviza los cortes con `smoothstep` y `fwidth`; que el movimiento sea continuo. Misma forma, tamaño, color y duración.

## 3. Configurable
`contenido/particulas.json`: por elemento (fuego, hielo, cuarzo, noche, oro, curacion): `forma` (luz, estela, cristal, voluta, destello), `tamano`, `brillo`, `duracion`, `cantidad`, `giro`; los números son multiplicadores y empiezan en 1. Los colores siguen donde están. Que `npm run contenido` lo valide con mensajes claros, y explícalo en 10 líneas en `contenido/INSTRUCCIONES.md`.

## 4. Límites
Misma cantidad máxima de partículas y de llamadas de dibujo. En esta máquina (MX150) no puede bajar los fps: mide con la prueba de rendimiento que haya, antes y después. Respeta los ajustes de efectos reducidos y destellos.

## 5. Pruebas
`tools/pruebas/particulas.mjs` al estilo de las demás (con `perfil.mjs`): cada elemento sale con su forma; cambiar el JSON cambia la forma; 0 errores de consola o de sombreador. Capturas en `.pruebas/particulas/juego/`: un golpe de cada elemento, un proyectil, un tajo, la cura y el clima, a 1920x1080.
Pasa `npm run -s check`, `npm run contenido`, `. .pruebas/listo.sh`, y con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`, de dos en dos: particulas, estados, hechizos, combos, enemigos, nocturnos (las que existan).
Si una prueba comprueba la forma vieja, actualízala y dilo; nunca quites una comprobación.
PROHIBIDO: git commit/push, instalar, cambiar colores, daños o tiempos de combate.
Termina con ## Findings (ficheros, fps antes y después, resultado literal de cada prueba, lo que no se pudo) y ## Status. Máximo 40 líneas.
