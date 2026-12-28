# Encargo: animaciones más fluidas (solo lo técnico)

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Los dibujos están aprobados: NO se crean ni editan cuadros, y no cambian las ventanas de daño, los tiempos de ataque ni la velocidad de Sela.
0. Antes: `weakness2` (nuevo en contenido/enemigos.json, combat.ts y dano.ts) da x1,5. Añade a una prueba existente de custodios que Escarcha contra el Centinela y Fuego contra el Rey Ciego hacen x1,5, y que otro elemento no cambia.
1. Mide en `docs/animaciones.md`, para Sela, los rivales y los jefes: cuadros por animación, fps, saltos entre animaciones (posición de los pies y tamaño entre el último y el primer cuadro), cuadros repetidos o que se saltan, y pies que patinan (velocidad del cuerpo contra ritmo del paso).
2. Arregla SOLO lo técnico: anclas mal alineadas entre animaciones; ritmo del paso proporcional a la velocidad real; animación que se reinicia sin motivo o se corta un cuadro antes; giro de dirección que parpadea en las diagonales (histéresis pequeña); tiempo de animación ligado al fotograma en vez de al reloj; posición visual sin interpolar entre pasos de simulación, si la simulación va a paso fijo.
3. Lo que pida dibujar cuadros nuevos: listado con prioridad, sin hacerlo.
4. Prueba `tools/pruebas/animaciones.mjs` con los arreglos y un GIF antes/después de caminar, correr, girar y atacar en `.pruebas/animaciones/` (menos de 6 MB cada uno).
Pasa check, listo.sh y, con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`: animaciones, completo, enemigos, armas, camara.
PROHIBIDO: git commit/push, instalar, quitar comprobaciones. Termina con ## Findings y ## Status. Máximo 25 líneas.
