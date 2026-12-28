# Encargo: que los seis especiales SE VEAN distintos

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Las mecánicas del encargo 33 están bien: NO toques daños, alcances, tiempos ni textos. Lo visual falla: los seis muestran el mismo círculo mágico, la grieta es una barra blanca lisa, y la ola y la estocada no se ven. Mira la calidad de «Amanecer», «Invierno de la Sima» y «Juicio Nocturno» en `src/systems/legendVfx.ts`: ese es el nivel. Hazlos ahí, como tipos nuevos de `uTipo`, con sus sombreadores.

Quita el círculo mágico común de estos seis. Cada uno en tres tiempos (aviso, golpe, resto), con los colores que el arma ya tiene en `src/juego/comun.ts`:
| Especial | Aviso | Golpe | Resto |
|---|---|---|---|
| Último Filo (Mellada) | la mella brilla y chispas de metal suben a la hoja | un único arco de casi 180°, de 4 m, filo blanco y cuerpo plateado con cortes irregulares, como metal mellado; más rojo cuanto menos vida | esquirlas de metal que caen y rebotan |
| Corriente del Vado (Vado) | líneas de agua de latón a los pies | cinco arcos que alternan arriba y abajo, unidos por una cinta ondulada continua que sigue a Sela | la cinta se deshace hacia atrás |
| Mil Facetas (Daga) | Sela se deshace en facetas turquesa donde estaba | ocho líneas finas que cruzan al rival en ángulos distintos, una por puñalada, y se quedan dibujadas | todas estallan a la vez en facetas |
| Marea Blanca (Salino) | línea de espuma en el suelo | ola con cresta y rizo de 5 m de ancho y 1,6 m de alto que AVANZA los 8 m, con sal en la cresta | estela de sal en el suelo que se seca en 2 s |
| Derrumbe (Mandoble) | polvo que sube | grieta quebrada, oscura por dentro y con borde ceniza, que se abre a lo largo de 7 m, con lajas que se levantan y polvo | la grieta se cierra en 1,5 s |
| Aguja del Cuarzo (Estoque) | un punto de luz en la punta | haz recto finísimo de 9 m con núcleo blanco y halo hielo, y anillos perpendiculares a lo largo | cristales pequeños flotando sobre la línea |

- Nada de píxeles cuadrados ni barras o discos lisos: bordes con ruido y `smoothstep`.
- Todo se orienta hacia donde mira Sela, en 8 direcciones, y se ve bien contra el suelo claro y el oscuro.
- El blanco no puede tapar al rival ni quemar la pantalla más de 0,12 s. Reutiliza mallas del pool; como mucho 6 llamadas de dibujo por especial. Efectos reducidos: sin destellos.

Pruebas y capturas: en `tools/pruebas/especiales.mjs`, para cada arma, seis fotogramas repartidos desde el aviso hasta el resto (pausa el juego y avanza el tiempo a pasos fijos), sin LEVEL UP ni carteles en medio, en una plaza vacía, con Sela a la izquierda y el rival a 4 m a la derecha. Guarda una tira por arma `.pruebas/especiales/tira_ARMA.png` (6 recortes de 640x400 en fila). MÍRALAS si puedes y corrige lo que no se lea.
Mide fps antes y después. Pasa `npm run -s check`, `. .pruebas/listo.sh`, y con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`, de dos en dos: especiales, armas, particulas, hechizos.
PROHIBIDO: git commit/push, instalar, sonidos o colores nuevos, tocar las tres legendarias, quitar comprobaciones.
Termina con ## Findings y ## Status. Máximo 35 líneas.
