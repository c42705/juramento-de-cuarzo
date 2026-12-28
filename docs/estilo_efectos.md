# Estilo de los efectos (tablero «Efectos visuales» del usuario)
Referencias: https://pin.it/4dKhkYcu0 (tornado de fuego, lanzas de luz, columna explosiva, rayo cuadro a cuadro, anillo roto de fuego). Son de otros artistas: inspiran, no se copian ni se guardan en el proyecto.

Lo que comparten:
1. **Núcleo casi blanco, borde de color saturado y resplandor ancho.** Tres pasos de color, nunca un color plano translúcido.
2. **Silueta dibujada:** manchas de borde nítido, desgarradas, con puntas en aguja. No nubes difusas ni cintas de ancho parejo.
3. **Formas rotas:** anillos y trazos con huecos, gruesos de un lado y finísimos del otro.
4. **Contraste:** trozos oscuros girando entre lo brillante.
5. **Altura:** columna, remolino o lanza que se eleva; el suelo solo la remata con un anillo.
6. **Ritmo:** carga pequeña y quieta, un destello, golpe enorme de inmediato, se sostiene un momento y se rompe en pedazos nítidos que se encogen. No se desvanece por transparencia.
7. **Capas:** forma principal + anillos + chispas alargadas en la dirección del golpe + luz en el suelo.

## Regla del usuario (28-12): que dejen ver el juego
- Trazos claros y filos: casi opacos. Cuerpo del efecto: traslúcido (30-55 %) y con huecos. Se tienen que ver Sela, el rival y el suelo a través.
- Luz sutil en el suelo y partículas 3D del elemento (`contenido/particulas.json`) acompañando al dibujo.
- El cuerpo se aligera con `tools/recorta_efecto.py` (`cuerpo`, `huecos`), no a mano.
