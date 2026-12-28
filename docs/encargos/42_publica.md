# Encargo: versión comprimida para publicar

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Hoy el zip lleva `assets/` tal cual (170 MB: 94 MB de PNG, 38 MB de WAV, 24 MB de MP3). Crea `tools/publica.mjs` (solo Node y ffmpeg o `python3 -I` con PIL, ya instalados), que genera `dist/web/` listo para subir a cualquier hosting estático, SIN tocar los originales:
1. **Solo lo usado:** halla los assets que el juego carga de verdad (código, estilos, contenido, rutas armadas por plantilla). Ante la duda, se incluye. Lista los no usados en el informe; no los borres.
2. **Imágenes:** PNG de dibujo píxel, sprites, atlas, iconos y texturas → WebP SIN pérdida (`exact=True`, conserva el RGB bajo el alfa 0). Pinturas grandes (retratos, fondos, finales, título) → WebP calidad 90 con alfa sin pérdida. Si el WebP sale mayor, se queda el PNG. Comprueba que las sin pérdida sean idénticas píxel a píxel.
3. **Audio:** WAV cortos → MP3 de calidad alta (V2) SOLO si no son bucles; en bucles o sonidos con sincronía fina, deja WAV o verifica que el silencio de codificación no se note (el juego usa decodeAudioData: mide la duración antes y después; diferencia máxima 30 ms al inicio, o recórtala). Los MP3 que ya existen no se recodifican.
4. **Código:** esbuild con minify, sourcemap fuera, `drop: ['debugger']`, división en trozos si ayuda. CSS minificado. Informe del peso por módulo (metafile) y de lo que sobra; importa de three solo lo usado si algo lo impide.
5. **Rutas:** el juego debe pedir los archivos nuevos. Prefiero que `publica.mjs` reescriba rutas en el bundle, CSS y JSON mediante una tabla; si hay rutas dinámicas, un único ayudante `rutaAsset()` en el código con la tabla inyectada al publicar (en desarrollo devuelve la misma ruta).
6. Nombres con huella (hash) o `?v=` para que el navegador no use la versión vieja.
7. `tools/empaqueta.py` con opción `--web` para hacer el zip desde `dist/web/`; conserva su revisión de datos sensibles.
`dist/web` va en .gitignore. Prueba `tools/pruebas/publica.mjs`: sirve `dist/web` en un puerto propio y local, juega el arranque, título, prado, un combate con jefe, menú, tienda y un final; cero 404 y cero errores de consola; compara tres capturas con la versión normal.
Objetivo: menos de 80 MB y arranque hasta el título con menos de 15 MB descargados (mide las dos cosas antes y después).
Pasa `npm run -s check`, `npm run contenido`, `. .pruebas/listo.sh` y las pruebas con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`, de dos en dos como máximo.
Nada visible, audible ni jugable puede cambiar salvo lo pedido. PROHIBIDO: git commit/push, instalar paquetes, quitar o suavizar comprobaciones, borrar archivos fuente de `assets/` o `arte/`, dejar temporales grandes (disco al 96 %: usa `.pruebas/` y borra lo tuyo).
Termina con ## Findings (cifras reales, y todo fallo que veas) y ## Status. Máximo 30 líneas.
Pruebas: publica, menus, completo, altavoz.
