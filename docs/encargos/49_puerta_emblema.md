# Encargo 49: la puerta final con el emblema

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Diseño aprobado por el autor. Imagenes ya recortadas, alineadas entre si (1024x1024, arco con transparencia): `assets/world/puerta_emblema_cerrada.webp` y `assets/world/puerta_emblema_abierta.webp`. No las retoques.

## Donde
Vega de Cuarzo, en la subida norte a Alto Sello (salida en x 0, z -19.6), de pie detras de la salida y mirando al sur, hacia la camara. Unos 6,4 m de ancho y alto, enmarcada con pilares y dintel de piedra que ya existen en `src/world`. No tapa el rotulo ni el sitio donde se pisa para salir, ni empuja a Sela.
Modulo nuevo `src/world/zonas/puertaEmblema.ts`; en `vegaCuarzo.ts` solo la llamada.

## Como se ve
- Tres huecos, uno por marca de la partida: `llave_bosque` (arriba, ambar), `llave_minas` (abajo izquierda, violeta), `llave_cumbres` (abajo derecha, celeste). Con una marca, ese trozo se toma de la imagen «abierta» con borde suave; el resto sigue de la «cerrada». Coordenadas en la imagen de 1024: arriba x 430-594, y 20-330; izquierda x 30-280, y 730-920; derecha x 744-994, y 730-920. Una sola textura compuesta en un canvas, que se rehace solo al cambiar las marcas.
- Con las tres: la imagen «abierta» entera, con una luz tenue en el suelo.
- Va en dos hojas (mitad izquierda y derecha de la textura). Si la subida esta permitida hoy (`evaluateGateUnlocked('gate.alto_sello_ascent', ...)`), las hojas estan separadas 1,2 m a cada lado, hundidas en los pilares; si no, juntas. Al permitirse estando en la zona, se separan en 2 s con el tiempo del juego.

## Lo que NO cambia
**Las llaves todavia no se pueden conseguir. Las condiciones para subir a Alto Sello siguen EXACTAMENTE como hoy.** Nada depende de las tres marcas salvo el dibujo. Deja un comentario en el modulo que lo diga. Sin textos nuevos, sin sonidos nuevos, sin colores inventados.

## Pruebas
`tools/pruebas/puerta.mjs` al estilo de las demas (con `perfil.mjs`): partida sin nada (cerrada, no deja subir), con cada marca por separado (se enciende su hueco y solo ese; sigue sin abrir), con las tres marcas pero sin la Esquirla (no deja subir), con la Esquirla y el Centinela vencido y NINGUNA llave (hojas separadas y se sube a Alto Sello), volver a la zona no duplica nada.
Compila la pagina con `node tools/pruebas/zz_p6.mjs` y pasa con `PAGINA=.pruebas/p6.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`, de una en una: puerta, fugas, letreros. NO uses `.pruebas/listo.sh` ni `tools/pruebas/fija.mjs`. Tambien `npm run -s check`.
Capturas reales en `.pruebas/puerta/`: `cerrada.png`, `una_llave.png`, `tres_llaves.png`, `subida_permitida.png`.

PROHIBIDO: git (commit, push, checkout, stash, reset, restore), instalar. Hay cambios ajenos sin guardar en el proyecto: conservalos todos.
Termina con ## Findings (archivos, resultado literal de cada prueba, dudas) y ## Status. Maximo 40 lineas.
