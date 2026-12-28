# Encargo: luz sutil y partículas 3D para los especiales dibujados

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Sigue al encargo 39. Lee `docs/estilo_efectos.md` (regla del 28-12: que dejen ver el juego). Los PNG de `assets/efectos/` ya vienen traslúcidos, con huecos y con la ola volteada (la cresta mira a la derecha, igual que el avance): NO los edites ni los vuelvas a voltear.
## 0. PRIMERO, errores de las láminas (se ven en `.pruebas/especiales/tres.png`)
a. **Derrumbe boca abajo:** las columnas 2 y 4 salen con volteo VERTICAL. Solo se voltean en horizontal; la base SIEMPRE en el suelo y la punta arriba. El volteo vertical es exclusivo de los tajos del Vado.
b. **Rayas horizontales:** en algunos momentos el cuadro sale roto en líneas (Vado, 4.ª y 5.ª captura; Derrumbe, 5.ª). Causa probable: el número de cuadro llega al fragmento como `varying` interpolado y `floor`/`mod` salta entre dos cuadros. Redondea en el sombreador de vértices y pasa ya el desplazamiento UV (o usa `flat`), con `floor(x + 0.5)`.
c. **Tajos cortados:** la mitad baja de los tajos queda bajo el suelo. El tajo es aéreo: se centra a 1,3 m de altura y se ve entero en los dos volteos.
d. **El resplandor lava y duplica el dibujo:** la ola sale blanca y borrosa, con una copia desplazada hacia arriba, y las piedras negras del Derrumbe desaparecen. La copia tiene que agrandarse desde el CENTRO del dibujo, ir DETRÁS de él y ser mucho más tenue (ver 1). La nitidez del dibujo debe igualar a `.pruebas/especiales/anim.gif`: se ven los trazos, el azul, el latón y las piedras oscuras. Revisa también que el alfa no se multiplique dos veces y que el bloom del juego no lo queme (baja la luminancia por debajo de su umbral).
Pruebas para que no vuelva: (a) escala Y positiva en las 5 columnas; (b) en cada momento, la UV de las 4 esquinas cae en UN solo cuadro entero; (c) borde inferior de los tajos por encima del suelo; (d) compara la captura con el PNG compuesto sobre el mismo fondo: diferencia media menor que 0,12 en la zona del dibujo.

## Después
1. **Resplandor:** que no vuelva a tapar lo que el dibujo deja ver. Intensidad máxima 0,25 y solo alrededor de los trazos claros.
2. **Luz sutil:** mancha suave en el suelo del color del arma que sube y baja con el efecto (máximo 0,35), siguiendo a la ola, a cada tajo y a cada columna. Si el juego ya tiene un grupo de luces reutilizables, una sola luz puntual tenue que también roce a Sela y a los rivales; si no, solo la mancha. No crees luces nuevas en cada uso.
3. **Partículas 3D ya elegidas** (`contenido/particulas.json`, sistema de `src/systems/vfx.ts`), con volumen y alrededor del dibujo, delante y detrás:
   - Marea Blanca: gotas y destellos de sal que saltan de la cresta y caen a lo largo del camino.
   - Corriente del Vado: gotas en cada tajo, en la dirección del golpe, y pocos destellos de latón.
   - Derrumbe: motas de ceniza que suben despacio y piedrecitas que saltan y rebotan en el suelo.
   Usa la forma del elemento que el arma ya tiene. Pocas: máximo 60 por especial. Nada de píxeles cuadrados.
4. Con efectos reducidos: sin resplandor ni luz, y un tercio de las partículas.
5. Comprobación en `especiales.mjs`: durante el cuadro 4 el rival y Sela se siguen viendo: en la zona del cuerpo de la ola, el suelo aporta al menos el 40 % del color (compara con y sin efecto). Rehaz las cinco tiras y míralas si puedes. FPS antes y después.
No cambies daños, tiempos, textos, sonidos ni los tres especiales aprobados. Pasa check, listo.sh, especiales, armas, particulas, hechizos (como en el encargo 39).
PROHIBIDO: git commit/push, instalar, quitar comprobaciones. Termina con ## Findings y ## Status. Máximo 20 líneas.
