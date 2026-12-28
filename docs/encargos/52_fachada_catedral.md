# Encargo 52: muro de catedral para la puerta del emblema (diseño B aprobado por el autor, 28-12)

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Pedido literal: «actualmente solamente parece un arco y la puerta parece que puedes simplemente pasar de lado, entonces quiero que se vea una pared como de iglesia con vitrales, muy imponente.»
Dibujo aprobado: `.pruebas/fachada/fachada_b.png`. Archivos: `src/world/zonas/puertaEmblema.ts` (o uno nuevo `fachadaCatedral.ts` al lado) y `src/world/zonas/vegaCuarzo.ts`. Hay mucho trabajo sin guardar de otros: nada de git checkout/stash/reset/commit.

## Piezas ya recortadas (assets/world/, no las cambies ni generes otras)
- `fachada_tramo.webp` (307 x 1008): un tramo repetible con su vitral; empieza y acaba en el eje de un contrafuerte. `fachada_tramo_luz.webp`: solo los vidrios sobre negro (emissiveMap).
- `fachada_centro.webp` (543 x 1008, con transparencia): roseton, gablete y hueco de la puerta. `fachada_centro_luz.webp`: el roseton (emissiveMap).
- Escala: 62.5 px = 1 m. Tramo 4.9 x 16.1 m; centro 8.7 x 16.1 m. El hueco mide 6.4 m, lo mismo que las hojas de la puerta, que quedan DETRAS del centro (0.3 m) y se siguen abriendo igual.

## Que construir
1. El centro sobre la puerta (x = 0) y tramos a cada lado hasta pasar de los limites de la zona por los dos lados: de punta a punta, sin huecos. Quita el arco suelto de ladrillo de hoy.
2. Relieve de verdad: contrafuertes que sobresalen 0.8 m en cada eje (la textura del tramo en su cara, tapa y costados de piedra `cantera` oscura del mismo tono) y zocalo. Remate arriba para que nunca se vea el canto ni el vacio negro detras.
3. Vidrios con `emissiveMap` (emissive blanco): suaves de dia, mas vivos de noche. Bajo cada vitral visible, una mancha de color muy tenue en el suelo (plano aditivo, opacidad <= 0.18), sin luces nuevas: no agregues PointLight.
4. Choque: nadie pasa por los lados ni por encima; solo por el portal, como hoy. No cambies condiciones, portales, `HUECOS` ni marcas.
5. Se tiene que ver imponente al jugar. Con la camara normal el roseton queda fuera de cuadro: a menos de 12 m de la puerta la camara se aleja y sube su punto de mira poco a poco (1.2 s, `suave`), hasta que se vean la puerta entera y el roseton, con Sela siempre visible en el tercio de abajo. Al alejarse o entrar en combate vuelve igual de suave. No cambies el angulo de 45 grados ni la preferencia de distancia del jugador. Si hay movimiento reducido en ajustes, sin animacion.
6. Rendimiento: junta los tramos en una sola malla por material o InstancedMesh; texturas compartidas (`userData.shared`), cargadas como las de la puerta; ni un tiron al entrar ni fugas al salir. Entrar a Vega no puede costar mas de 25 ms extra.
7. Nada mas de Vega se mueve; si un adorno queda dentro del muro, quitalo y dilo.

## Pruebas
Amplia `tools/pruebas/puerta.mjs` sin quitar nada: el muro cubre todo el ancho; empujando a Sela contra el muro en x = -20, -12, -6, 6, 12, 20 no pasa; la puerta sigue abriendo y cruzando; la camara muestra el roseton cerca y vuelve al alejarse; sin PointLight nuevas.
Fotos en `.pruebas/fachada/`: `lejos.png` (z = -8), `cerca.png` (z = -17), `lado_izq.png` y `lado_der.png` (x = -14 y 14), `noche.png`, `abierta.png`. Compara `cerca.png` con el dibujo aprobado y corrige lo que se aparte.
Pasa: `npm run -s check`, `. .pruebas/listo.sh`, y con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`: puerta, camara, fugas, completo mando.
Termina con ## Findings (ficheros, medidas, resultado literal de cada prueba, lo quitado) y ## Status. Maximo 60 lineas.
