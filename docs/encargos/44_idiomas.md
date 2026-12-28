# Encargo: idiomas (español e inglés) y selector

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
1. `src/i18n/`: `t(clave, datos?)`, idioma actual guardado en los ajustes, respaldo SIEMPRE al español si falta una clave. Español por defecto; en la primera partida usa inglés solo si el navegador no está en español.
2. **Interfaz:** saca todos los textos visibles de `src/` e `index.html` a `contenido/idiomas/es.json` (claves legibles por zona: `menu.equipo.equipar`). Los textos en español quedan IDÉNTICOS, letra por letra. Incluye aria-label, avisos, letreros HTML, tutorial, nombres de controles, estados, objetos y habilidades.
3. **Contenido:** los JSON de `contenido/` siguen en español y mandan. La traducción va aparte en `contenido/idiomas/en/ARCHIVO.json` como mapa de ruta a texto (`misiones.ile.pasos.2.texto`), y se superpone al cargar. No cambies ids.
4. **Selector** en Sistema, igual que los ajustes que ya existen (mismo control, mismo estilo): «Idioma: Español / English». Cambia al momento, sin recargar si es razonable. Funciona con teclado, mouse y mando. Pon `lang` en `<html>`.
5. `tools/contenido/idiomas.mjs`: `extrae` (escribe `contenido/idiomas/pendiente_en.json` con lo que falta: clave, español, contexto, largo máximo), `aplica ARCHIVO` (mete una traducción) y `revisa` (claves que faltan o sobran, variables `{x}` y etiquetas distintas, textos demasiado largos). `revisa` se suma a `npm run contenido` como aviso, no como error.
6. NO traduzcas tú: deja `pendiente_en.json` listo; para probar, usa un idioma de mentira generado («[[texto]]») que NO se entrega en el selector.
7. Las voces grabadas siguen en español; los rótulos dibujados como imagen (LEVEL UP, BREAK…) no se tocan: lista los que tengan español.
Prueba `tools/pruebas/idiomas.mjs`: con el idioma de mentira recorre título, menús, tienda, tutorial, HUD y diálogos y lista textos sin sacar (cero en español); y con español, las capturas de los menús son iguales a las de antes.
Pasa `npm run -s check`, `npm run contenido`, `. .pruebas/listo.sh` y las pruebas con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`, de dos en dos como máximo.
Nada visible, audible ni jugable puede cambiar salvo lo pedido. PROHIBIDO: git commit/push, instalar paquetes, quitar o suavizar comprobaciones, borrar archivos fuente de `assets/` o `arte/`, dejar temporales grandes (disco al 96 %: usa `.pruebas/` y borra lo tuyo).
Termina con ## Findings (cifras reales, y todo fallo que veas) y ## Status. Máximo 30 líneas.
Pruebas: idiomas, menus, huecos, letreros, completo.
