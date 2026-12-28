# Encargo: 60 fps estables

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
1. **Mide** con `tools/pruebas/` (busca la prueba de fps que ya existe; el equipo tiene una MX150) a 1920x1080 sin otros procesos pesados: fps medio, p95 y p99 del fotograma, y tirones de más de 33 ms, en cada zona, cada jefe y al lanzar los seis especiales. Tabla en `docs/rendimiento.md`, con draw calls, triángulos, texturas y memoria JS al entrar y tras 5 cambios de zona (busca fugas: geometrías, materiales, texturas y escuchas que crecen).
2. **Arregla lo peor primero**, con medida antes y después de cada cambio: `new` por fotograma, recorridos repetidos, shaders que se compilan en pleno combate (precompila con `renderer.compileAsync` en la carga), texturas que se suben a la GPU al primer uso (`initTexture`), sombras que se recalculan sin cambios, DOM del HUD escrito en cada fotograma sin cambiar, y luces de más.
3. Si ya va a 60, no toques nada: dilo. No bajes calidad visual ni resolución. Si algo solo se resuelve bajándola, anótalo como propuesta.
4. Prueba `tools/pruebas/fugas.mjs`: 6 cambios de zona; geometrías, texturas y programas no crecen más de un 5 % desde la segunda vuelta.
Pasa `npm run -s check`, `npm run contenido`, `. .pruebas/listo.sh` y las pruebas con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`, de dos en dos como máximo.
Nada visible, audible ni jugable puede cambiar salvo lo pedido. PROHIBIDO: git commit/push, instalar paquetes, quitar o suavizar comprobaciones, borrar archivos fuente de `assets/` o `arte/`, dejar temporales grandes (disco al 96 %: usa `.pruebas/` y borra lo tuyo).
Termina con ## Findings (cifras reales, y todo fallo que veas) y ## Status. Máximo 30 líneas.
Pruebas: completo, particulas, especiales, hechizos, fugas.
