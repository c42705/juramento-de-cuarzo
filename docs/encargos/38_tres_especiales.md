# Encargo: corregir el aspecto de tres especiales

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
## 0. PRIMERO, un fallo del juego
`tools/pruebas/huecos.mjs` falla desde el commit 1561acc: «raton: y el boton Equipar lo llena». Con el mouse, el botón Equipar de Equipo ya no llena el hueco. Sospecha: el bloque nuevo del especial (`bloqueEspecial`, `src/ui/objetos.ts`) alarga la ficha y deja el botón fuera de la vista o debajo de otra cosa. Halla la causa real y arréglala en el JUEGO, no en la prueba: el botón tiene que verse entero sin desplazarse, a 1920x1080 y 1280x720, con las nueve armas a nivel 1 y 99. Comprueba lo mismo en la tienda. Captura `.pruebas/especiales/ficha_equipo.png` a 1280x720 con el arma de texto más largo.

## 1. Aspecto
En `src/systems/legendVfx.ts` (tipos 4 a 9). SOLO tres; Último Filo, Mil Facetas, Aguja del Cuarzo y las legendarias están aprobados: no se tocan. Mira `.pruebas/especiales/tira_{hoja_de_vado,mandoble_de_ceniza,sable_salino}.png`.
1. **Corriente del Vado:** hoy es un listón beige opaco. Que sea AGUA: cuerpo translúcido (opacidad 0,35-0,6) con ruido que fluye en el sentido del avance, filo fino y brillante de latón (#e2d4b4), reflejos blancos que corren por ella, ancho variable de 0,15 a 0,7 m, puntas en aguja, gotas y espuma que saltan en cada uno de los cinco tajos. El aviso, igual: hilos de agua a los pies, no rayas.
2. **Derrumbe:** el polvo del aviso termina en un corte vertical junto a Sela y en rectángulo. Que nazca del suelo en nubes redondeadas que crecen y se disipan, con alfa que llega a cero antes de cualquier borde de la malla. La grieta: más ancha en el centro, quebrada en zigzag irregular, con ramas cortas, y seis a diez lajas que se levantan y caen.
3. **Marea Blanca:** la mancha de sal tiene forma de rectángulo y tapa demasiado. Contorno orgánico siguiendo el paso de la ola, más densa atrás y en vetas, opacidad máxima 0,55, y se seca en granos sueltos. La línea de espuma del aviso: burbujas y encaje, no un gusano liso. A la ola, dale volumen: base translúcida, vetas verticales y cresta que rompe en gotas.
Regla general: ningún efecto puede dejar ver el borde de su malla (alfa 0 en el 8 % exterior).
No cambies daños, alcances, tiempos, textos ni otros colores. Mismas llamadas de dibujo.
Vuelve a sacar las tres tiras y míralas si puedes. Añade a `especiales.mjs` que el alfa en el borde de las mallas de los seis sea 0. Pasa `npm run -s check`, `. .pruebas/listo.sh`, y con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`: huecos, menus, equipos, especiales, armas, particulas.
PROHIBIDO: git commit/push, instalar, quitar comprobaciones. Termina con ## Findings y ## Status. Máximo 20 líneas.
