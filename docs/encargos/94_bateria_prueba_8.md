# 94 · Batería completa antes de la Prueba 8
1. `npm run -s build` y `node tools/publica.mjs`. Luego `.pruebas/listo.sh`, `bash .pruebas/bateria.sh` y luego `bash .pruebas/extras.sh` completas, en segundo plano, mirando el registro.
2. Cada fallo: repítelo a solas. Si vuelve, busca la causa y corrígela: en el juego si es del juego, en la prueba si espera algo que `DECISIONES.md` cambió. Nunca quites una comprobación, subas un tope ni alargues una espera para que pase. Ya conocido: `legible` con `whirl` 34,7 % (<35 %) en `nieve_dia_1`; averigua si es la Capilla, los textos o puro azar (5 pasadas).
3. `idiomas` pide capturas base: créalas desde este mismo estado y mira a ojo que no haya texto cortado en español ni inglés.
4. Partida entera, teclado y mando, pagando, rechazando e ignorando el peaje, y los tres finales.
5. `docs/propuestas/novedades_prueba_8.md`: novedades desde `prueba-7` (`git log prueba-7..HEAD`), para jugadores, sin revelar la historia, y aparte qué probar primero. No menciones la Partida Plus: no está incluida.
Informe: tabla prueba / resultado literal.
