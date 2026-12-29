# 79 · Capilla de la Escarcha: grieta lateral y pago en dos partes
Pedido literal del autor: «hay una grieta visible, obvia para el jugador, al intentar golpear salta el diálogo, el jugador decide si continuar golpeando hasta romper (3000hp) o dejarla en paz, ya que se le ha advertido que es una acción con consecuencias para la historia».
Base: apartado 4 de `docs/propuestas/historia_29-12.md` y `contenido/en_espera/31_capilla.json`. Lee también `DECISIONES.md` (Capilla, peaje, finales).

## Grieta
1. En `sendero_molino`, junto al muro lateral de la Capilla, sin tapar pasos ni al Recaudador. Reutiliza el muro agrietado que ya existe en las mazmorras; debe notarse de lejos y verse que hay hueco detrás.
2. El primer golpe NO le quita vida: abre el diálogo. Dos opciones: seguir golpeando o dejarla en paz. El aviso dice con claridad que entrar así tiene consecuencias en la historia. Sin mencionar números de final.
3. Si elige dejarla en paz, no pasa nada; un golpe posterior vuelve a preguntar. Un golpe accidental, un especial, un hechizo o un golpe dado en pelea contra enemigos cercanos nunca la daña sin haber aceptado; en plena pelea no abre el diálogo.
4. Si acepta, tiene 3.000 de vida, muestra daño y barra o grietas crecientes con efectos que ya existan, y conserva el daño mientras no se salga de la zona. Al romperse: sonido y polvo ya existentes, `marca:capilla_grieta` y `marca:capilla_abierta`, se guarda, y queda abierta para siempre.
5. La consecuencia es la ya decidida: el peaje sigue sin resolver y, si nunca se salda, Final III. No inventes otra. Pagar después sigue siendo posible.
6. Si el peaje ya se pagó o rechazó, no hace falta romperla: usa las líneas breves del borrador.

## Dos partes
50 monedas abren la reja (`marca:peaje_plazos`) y 100 saldan la deuda y dan el salvoconducto (`marca:peaje_pagado`). Sin saldar no cuenta como pagado para el Final I. Con menos monedas de las necesarias, la opción no se ofrece o avisa, como ya hace el Recaudador.

## Textos
Parte de los borradores; corrige solo lo necesario para el nuevo diálogo de la grieta, con la voz de Sela y del mundo, sobrio y breve. En español e inglés. Lista en el informe todos los textos nuevos, tal cual.

## Comprobar
`gate.frost_chapel`, misiones, guardado y carga, viaje de vuelta desde la Capilla, minimapa. Con el peaje ignorado se debe poder reunir el fragmento del Confesor y abrir la barrera de Vega sin forzar el Pozo.
Escribe `tools/pruebas/capilla.mjs` con todos los casos de arriba y captura `.pruebas/capilla/hoja.jpg` (grieta entera, diálogo, a medio romper, rota).
Pruebas: check, contenido, idiomas revisa, `capilla`, `progreso`, `velas`, `interfaz`, `sombreadores`, `fugas`, `partida pagar`, `partida rechazar`, `partida ignorar`.
