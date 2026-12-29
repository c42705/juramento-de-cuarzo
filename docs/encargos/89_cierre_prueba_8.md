# 89 · Cierre para la Prueba 8
## A. Pruebas que no conocen los diálogos nuevos de hoy
- `partida` (rechazar): la Abadesa avisa antes de recibir la página sin leer (`abadesa_pagina_aviso`). Elige como quien juega y sigue.
- `respuestas`: la confesión del Anciano cambió y `llave_confesada` se pone al terminar («Iré al molino.»), no antes.
- `altar`: el Altar Helado abre ahora una pista (`altar_helado_pista`); la prueba no la cierra y todo lo que sigue falla. Comprueba también en el JUEGO que esa pista nunca corta una oleada, congela los braseros o reaparece cada vez que se toca el altar: debe salir una sola vez y fuera de pelea.
No aflojes comprobaciones.
## B. Fallos reales
Corrige los seis hallazgos de `docs/propuestas/revision_codigo_29-12.md`, cada uno con su comprobación. En el 6 (Anciano): primero el progreso (custodios vencidos), y las variantes de llave, Pozo y página salen una sola vez cada una; el rumor siempre se puede pedir.
## C. Fundido
`interfaz` falla a veces en «cargar mientras oscurece no teletransporta» y «ratón, táctil, menú…» con `faseFinal: "entrar"`. Averigua si solo se mide demasiado pronto con la máquina ocupada (entonces espera el estado final con límite de tiempo) o si el fundido queda pegado de verdad.
## D. Paquete web
`publica` mide `dist/web`; antes de medir, vuelve a generarlo (`npm run build` y `node tools/publica.mjs`). Repite tres veces la captura de Prados: si pasa de 8, iguala lo que se mueve, sin subir el tope.
## Pruebas
check, contenido, idiomas revisa, `partida rechazar`, `partida pagar`, `partida ignorar`, `respuestas`, `altar`, `capilla`, `anciano_basto`, `velas`, `interfaz`, `ascenso`, `puerta`, `especial_freno`, `publica`, `completo mando`.
