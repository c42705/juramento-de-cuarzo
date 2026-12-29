# 85 · Tirones en pelea y al entrar a cada zona
Solo técnico: no cambies aspecto, sonido, textos ni reglas.
1. `enjambre --cantidades=12,22 --ms=8000` mostró un cuadro de 84,8 ms en el Bosque con 12 rivales, y otra vez crecimiento de geometrías (+36), texturas (+9) y programas (+3) durante la pelea. Encuentra qué se prepara tarde y prepáralo antes, sin alargar la carga.
2. Mide las 20 zonas: tiempo de la primera entrada, peor cuadro en los 5 s siguientes y llamadas de dibujo. Corrige las tres peores.
3. Comprueba que lo que se elimina en pelea libera su memoria: 10 oleadas seguidas sin crecimiento.
4. `fugas` falló una vez por «la preparación de materiales no termina en 30 s». Averigua si era la carga de la máquina o un caso real.
La máquina está ocupada con otras pruebas: compara siempre antes y después alternando, varias veces, y da la mediana. No cuentes como mejora lo que quepa en el ruido.
Pruebas: check, `enjambre`, `fugas`, `sombreadores`, `limpieza`, `interfaz`, `especiales`. Tabla antes y después en el informe.
