# Encargo 58: las tres llaves, claras y sin cabos sueltos
Trabaja SOLO en el directorio actual (copia de trabajo). export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Los jefes de las llaves (Viejo del Ámbar, Perforador de la Geoda, Juez de la Campana) ya dan su llave en el cofre y la puerta de Alto Sello ya las recibe (`src/juego/puertaAltoSello.ts`). Falta explicarlas igual de bien que los fragmentos (`src/juego/fragmentos.ts`: copia su forma, no la repitas; saca lo común). Sin dibujos, iconos, sonidos ni colores nuevos. No cambies diálogos, daños ni vidas.

1. **Ventana al abrir el cofre**: qué es la llave, que abre la puerta de Alto Sello en Vega de Cuarzo junto con las otras dos, «Llevas N de 3», y una pista de dónde está cada jefe que falta (lugar y zona, y cómo se abre su sala). Con las tres: ve a la puerta y colócalas. Cuentan tanto las que lleva como las ya puestas.
2. **Bolsa**: al colocar una llave en la puerta sale de la bolsa (también si se salta la escena). La ficha dice el siguiente paso. Las partes del Veredicto dicen cuántas lleva de 3 y que se forjan juntas.
3. **Partida vieja o rara**: marca `llave_*` sin objeto, u objeto sin marca, se arregla al cargar; nunca se queda sin poder abrir.
4. **Aviso al vencer al jefe**, antes del cofre, como en los fragmentos.
5. **Ningún texto que vea quien juega puede mostrar un identificador** como `gate.alto_sello_ascent`: arregla todos los `mapa.sellado_gate_*` y busca otros casos en `contenido/idiomas`.
6. **Pruebas viejas**: `velas.mjs` y `partida.mjs` deben seguir el camino nuevo: consigue y coloca las tres llaves con el botón de la puerta, no saltándose la comprobación. `partida.mjs pagar` debe llegar al final.
7. Con el mando, la escena de la puerta se salta con cruz, círculo, cuadrado u Options y no deja atacar (ya está en `src/juego/entrada.ts`): añade su comprobación a `puerta.mjs`.

Textos por `_t`, en español latino neutral, e inglés en borrador.

Pruebas (dos a la vez como mucho): check, contenido, idiomas revisa, `. .pruebas/listo.sh`, y `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs` con llaves (amplíala), puerta, fragmentos, subjefes, velas, `partida.mjs pagar`, `partida.mjs`, recetas, letreros, menus, huecos, limpieza. En limpieza hay una textura de más (113 a 114 y se queda) al repetir el Centinela en Boss Rush: averigua si es carga normal de una vez o fuga; si es normal, explica cuál es, no cambies el umbral sin decirlo.
Capturas en `.pruebas/llaves/`: `ventana_una.png`, `ventana_tres.png`, `bolsa_llave.png`.

PROHIBIDO: git (commit, push, checkout, stash, reset, restore), instalar, salir de este directorio. Termina con ## Findings (archivos, resultado literal de cada prueba, dudas) y ## Status. Máximo 50 líneas.
