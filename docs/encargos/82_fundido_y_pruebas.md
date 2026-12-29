# 82 · Partida completa y pruebas después del fundido
La batería del 29-12 sobre todo lo unido dio fallos que en la Prueba 7 no estaban: `completo teclado` y `completo mando` (20), `partida rechazar`, `partida pagar`, `centinela`, `altar`, `respuestas`, `puerta`, `llaves`, `hechizosArma`, `enjambre --cantidades=12,22 --ms=8000`.
Causa ya confirmada de la mayoría: `src/ui/fundido.ts` tarda 0,25 s de reloj real y las pruebas avanzan en tiempo simulado, así que siguen antes de que cambie la zona. Con movimiento reducido (sin fundido) `centinela`, `partida rechazar` y `partida pagar` dan 0 fallos, y `completo teclado` baja a 4.
1. Arregla las PRUEBAS para que crucen con el fundido puesto, como quien juega: espera real a que cambie la zona, en un ayudante común de `tools/pruebas`. No quites ni apagues el fundido, no añadas atajos en el juego para las pruebas y no aflojes comprobaciones.
2. Aparte, investiga si el fundido causa un fallo REAL: doble pulsación, pausa, menú, morir, golpe o diálogo durante los 0,25 s, cambio de pestaña, guardado a mitad. Si lo hay, corrígelo en el juego con su prueba.
3. `completo teclado`, sin fundido: la Abadesa «NO entrego mitad» y de ahí caen Maren, Rey Ciego y el altar final. Averigua si es fallo del juego o de la prueba (por ejemplo, qué diálogo se abre al leer la página y hablar con ella) y arregla la causa. Es lo más importante: quien juega debe poder terminar.
4. `hechizosArma` espera 9 armas y hay 12: comprueba que las 12 tengan hechizos correctos según su nivel y entonces actualiza el número.
5. `enjambre`: crecen geometrías, texturas y programas durante la pelea en el Bosque. Averigua si es fuga o precarga que falta; corrige la causa.
6. `publica`: la captura de Prados dio 8,86 con tope 8 una vez. Iguala hora, semilla y animación en las dos capturas; no subas el tope.
Pruebas: todas las nombradas, más `interfaz`, `velas`, `finales`, `menus`, check, contenido. En el informe separa «fallo del juego» de «fallo de la prueba».
