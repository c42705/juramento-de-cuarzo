# Encargo técnico: progresión hasta nivel 80-90

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Lee `docs/analisis_progresion.md` (apartados 1, 2 y 6) y el final de `DECISIONES.md`. Programa el apartado 6 con estas correcciones, que mandan sobre el informe:

1. EXP de comunes por nivel: `round(10 + 0,25·nivel²)`. Subjefes y custodios suben en proporción a su nivel; misiones y cofres también valen según el nivel de su zona. Partidas guardadas: siguen valiendo, sin perder nivel.
2. Nivel de un enemigo común = máximo entre el mínimo de su zona y `nivelSela + 1`, tope 100 (120 reservado para Partida nueva +). NO uses el máximo de la zona como suelo: sería un muro. Se fija al entrar en la zona, no cambia a mitad de combate.
3. Mínimos de zona en rampa suave: Prados 4, Sendero 9, Marisma 13, Cripta 17, Capilla 22, Vega 27, Claustro 34, Bosque 40, Sima 46, Minas 55, Cumbres 65, Alto Sello 78. Custodios: Centinela 28 (igual), Maren 50. Rey Ciego: nivel de Sela al entrar, entre 80 y 100. Subjefes actuales igual (14, 20, 25).
4. Daño de los enemigos: factor del informe (6.3), sin que un común mate a Sela de menos de 6 golpes a su mismo nivel con el equipo normal de ese tramo.
5. Vida de comunes: que a su mismo nivel aguanten entre 3 y 6 tajos normales según su tipo. Un jefe, unos 4 minutos humanos.
6. NO toques todavía la puerta de Alto Sello, objetos, equipo, estados, textos, colores ni historia.
7. Los números quedan juntos y comentados en `src/systems/nivel.ts`.

Escribe `tools/contenido/progresion.mjs`: simula sin gráficos una partida normal (cada zona una vez, sus misiones y cofres) con las funciones REALES del juego e imprime por zona: nivel al entrar y al salir, tajos para vencer a un común, golpes que aguanta Sela. Ajusta el factor de EXP hasta que Sela llegue a 80-88 al Rey Ciego sin repetir combates, y a 28±3 al Centinela y 50±4 a Maren.

PRUEBAS: `npm run -s check`; `npm run contenido`; `. .pruebas/listo.sh`; y con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs` estas, de dos en dos: nivel, progreso, muro, enemigos, centinela, subjefes. Si una prueba falla porque comprueba un número viejo, actualiza ese número y dilo; nunca quites una comprobación.
PROHIBIDO: git commit/push, instalar, tocar otras carpetas.
Termina con ## Findings (tabla de la simulación, ficheros, pruebas con su resultado literal, números de prueba cambiados) y ## Status. Máximo 45 líneas.
