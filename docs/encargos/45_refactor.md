# Encargo: partir los archivos grandes

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Sin cambiar comportamiento. Archivos de `src/` con más de 700 líneas (lista con `wc -l`; hoy: scenery, audio, combateSela, legendVfx, enemigos, main, mapData, dano, simulacion, sistema, statusParticles, menu, pestanas). Lee `docs/REESTRUCTURACION.md` y sigue sus reglas y carpetas.
- De uno en uno, y tras cada uno: `npm run -s check` y su prueba. Si una prueba falla y no lo arreglas en dos intentos, deshaz SOLO ese archivo y sigue.
- Corta por responsabilidad, no por líneas; meta: ninguno por encima de 500. Los datos (tablas) van a su propio archivo. Nada de dependencias circulares nuevas (compruébalo con el metafile de esbuild). Sin abstracciones inventadas ni cambios de nombres públicos.
- Quita código muerto SOLO si compruebas que nadie lo usa; lístalo.
- No crees estado nuevo ni alteres el orden de actualización por fotograma.
Pasa `npm run -s check`, `npm run contenido`, `. .pruebas/listo.sh` y las pruebas con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`, de dos en dos como máximo.
Nada visible, audible ni jugable puede cambiar salvo lo pedido. PROHIBIDO: git commit/push, instalar paquetes, quitar o suavizar comprobaciones, borrar archivos fuente de `assets/` o `arte/`, dejar temporales grandes (disco al 96 %: usa `.pruebas/` y borra lo tuyo).
Termina con ## Findings (cifras reales, y todo fallo que veas) y ## Status. Máximo 30 líneas.
Pruebas: completo, enemigos, especiales, hechizos, estados, menus, altavoz, camara, particulas.
