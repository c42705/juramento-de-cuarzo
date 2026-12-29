# 83 · El muro agrietado como costado de una capilla en ruinas
Decisión del autor (29-12): dar cuerpo a la grieta. Hoy es un muro suelto junto al camino (`src/world/zonas/senderoMolino.ts`, cerca de `-4.2, 15.8`; captura `.pruebas/capilla/hoja.jpg`). Debe parecer el costado de una capilla de piedra en ruinas. Es un BORRADOR: el autor aprueba con capturas. Anótalo en `DECISIONES.md`.
1. Usa solo piezas, texturas y materiales que ya existen en el juego. Mira antes la fachada de Vega y la zona `capilla_escarcha` para que sea el mismo edificio: misma piedra y toques de escarcha. Sin imágenes nuevas.
2. Volumen: muro lateral más largo y alto, esquina, contrafuertes, restos de techo o arco y piedras caídas. La grieta queda en ese muro, despejada, y sigue siendo lo más visible.
3. No tapes a Sela, el camino, el portal de la Capilla, al Recaudador, a Basto, cofres ni enemigos desde la cámara del juego. Si algo queda delante de Sela, aplica la transparencia que ya usan los edificios. Choques bien ajustados, sin huecos donde quedarse atascado.
4. La lógica de la grieta no cambia: aviso, 3.000 de vida, roturas y paso.
5. Rendimiento: junta la geometría; mide llamadas de dibujo y tiempo de cuadro antes y después. Sin tirón al entrar.
6. Captura `.pruebas/capilla/ruinas.jpg`: antes y después desde la misma cámara, vista desde el camino al llegar, de noche, y la grieta rota. Sin rótulos que tapen el edificio.
Pruebas: check, `capilla`, `anciano_basto`, `letreros`, `sombreadores`, `huecos`, `interfaz`.
