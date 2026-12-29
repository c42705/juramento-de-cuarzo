# 69 · Poner los ocho iconos elegidos

Láminas (2688x1512, 4 columnas x 2 filas, fondo oscuro): `/media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-cinematicas/borradores_iconos/iconos_A.jpg` e `iconos_B.jpg`. No las modifiques.
Fila 1: hoja, guarda y empuñadura del Veredicto, Núcleo de Veta. Fila 2: mitad de la Esquirla con abrazadera, otra mitad, página, muñeco de práctica.

**Elegido por el autor (no cambiar):** de A: hoja, guarda, empuñadura, muñeco. De B: Núcleo de Veta (geoda), las dos mitades de la Esquirla, página quemada.

1. Mira cómo son los iconos de `assets/icons` (formato, tamaño, margen) y usa `tools/contenido/dibujo.py` si sirve. Recorta cada pieza, quita el fondo con borde limpio (sin halo oscuro ni agujeros en zonas oscuras del propio dibujo) y guárdala igual que las demás. No redibujes ni cambies color.
2. Conecta cada icono con SU objeto: busca en `contenido/objetos.json`, `contenido/`, `src/data`, `src/juego/llaves.ts`, `src/juego/botin.ts`, `src/juego/abadesa.ts`. Sustituye solo el icono provisional o repetido de ese objeto en inventario, aviso de recogida y suelo.
3. Si una pieza no tiene objeto o hueco claro en el juego (puede pasar con el muñeco o la página), deja el archivo listo, no inventes objeto ni texto, y dilo en el informe.
4. Los iconos aparecen a tamaño pequeño: comprueba que se leen.
5. Haz `.pruebas/iconos/hoja.jpg`: los ocho recortes sobre fondo claro y oscuro, y capturas reales del inventario y del aviso de recogida.
6. Pasa `npm run -s check`, `npm run -s contenido`, `. .pruebas/listo.sh` y las pruebas `menus`, `letreros`, `sombreadores` (`PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`).

No uses git para cambiar nada. No toques sonidos, textos ni colores. Informe en español neutral con `## Findings` (qué icono va en qué objeto, resultados literales, dudas) y `## Status`.
