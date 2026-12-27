# Reestructuración: contenido fuera del código (en marcha)

Revisión de la «Guía de Optimización y Arquitectura» contra el código del 27 de diciembre de 2026.

**Veredicto:** la dirección es buena y conviene hacerla antes de los finales nuevos. La guía está escrita sin ver el estado actual: la mitad de arte ya existe, y lo que de verdad estorba es la historia y las misiones. Por eso cambia el orden.

## Lo que la guía pide y ya está hecho

| Guía | Hoy en el juego |
|---|---|
| Arma separada del cuerpo, un dibujo por arma | Hecho: 9 armas sueltas en `assets/sela/arma_*.png`, con mano y punta |
| Tinte, brillo y escala para variantes | Hecho: `tintHex`, `scale` y variantes por zona; los subjefes de noche salen así |
| Animar sin cuadros nuevos | Superado: los enemigos llevan esqueleto; falta la «animación jugosa» |
| Pausa y destello al golpear | Hecho |
| Mazmorras desde un plano | Hecho: `src/data/mazmorras.ts`, rejilla de texto con comprobador |
| Recorte de fondos | Hecho en parte: `tools/logos.py`; sin registro común de imágenes |

## Dónde duele de verdad

- **Misiones (lo peor).** Las 12 están en `src/data/quests.ts`, pero cada una es código. No hay contadores: «derrota a tres» no se puede escribir sin programarlo.
- **Consecuencias de los diálogos.** Los textos están bien separados en `narrative.ts`. Lo que ocurre al elegir son siete acciones escritas a mano en `misiones.ts`.
- **Estado de la historia repartido.** `millToll` aparece en 12 archivos, `wellOpened` en 5, y Centinela, Maren y Rey Ciego en unos 25 cada uno. Un hecho nuevo obliga a tocar tipos, guardado y pantallas.
- **Textos sueltos.** Más de 60 avisos y notas de bitácora están dentro del combate y la simulación.
- **Exteriores.** Son 10 archivos de código. Posiciones de enemigos, personajes, salidas y árboles van mezcladas con las piezas únicas, y cada árbol se escribe dos veces: dibujo y choque.

## En qué me aparto de la guía

1. **Misiones e historia primero**, no el arte.
2. **Sin fábrica total de escenarios.** Al JSON van personajes, enemigos, cofres, salidas, luces, árboles y rocas. Las piezas únicas (anfiteatro, altar) siguen en código; describirlas en JSON costaría más de lo que ahorra.
3. **Balance automático como propuesta, no como ley.** Arma nueva: número calculado por tipo, nivel y rareza. Las actuales conservan el suyo, ya ajustado.
4. **Sin librerías nuevas.** El validador y la prueba de misiones se hacen con lo que hay; `eventemitter3` ya está en el proyecto y sirve de bus.
5. **Las animaciones de jefes se quedan en código.** No son contenido que se retoque cada semana.

## Cómo queda

```
contenido/
  historia/00_voces.json          quién habla y su retrato
  historia/01_principal.json ...  misiones, personajes y diálogos por lugar
  historia/06_lugares.json        rivales, cofres y salidas
  historia/20_lo_nuevo.json       cada historia nueva, entera, en un solo archivo
  zonas.json  finales.json
  INSTRUCCIONES.md  PLANTILLA.json  VOCABULARIO.md
```

Un archivo por historia, y no uno por tipo de dato como se propuso: así un modelo barato nunca toca lo que ya funciona.

Ejemplo de misión completa, sin programar nada:

```json
"sq_ermitano": {
  "tipo": "secundaria", "titulo": "El ermitaño de las ruinas",
  "disponible": "vencido:centinela",
  "objetivos": [{ "derrotar": "minero", "zona": "minas_cuarzo", "cantidad": 2, "texto": "Derrota a los mineros ({llevas}/{cantidad})." }],
  "alCompletar": ["monedas:200", "dar:vein_core", "marca:ermitano_ayudado"]
}
```

## Fases

Cada una termina con el juego funcionando igual, la batería de pruebas completa en verde y su guardado en git. Las partidas guardadas se convierten solas.

1. **Historia y misiones.** Marcas, condiciones y consecuencias comunes; diálogos, misiones y textos a `contenido/`. El combate solo avisa («cayó un guardián») y la historia escucha. *Permite reescribir la trama y los finales sin programar.*
2. **Comprobador y prueba sin gráficos.** Avisa de nombres mal escritos, imágenes que faltan, diálogos sin salida y misiones imposibles, y juega cada misión en segundos.
3. **Personajes y zonas.** Ficha única por personaje; enemigos, cofres, salidas y decorado repetido a `contenido/zonas/`, con condición para aparecer o irse.
4. **Enemigos, objetos y arte.** Cifras y tintes a datos, cálculo para armas nuevas, entrada de imágenes en un paso.
5. **Limpieza.** `prueba/` (223 MB, fuera de git), `respaldo/`, `referencias/` y las hojas `sela_*` de la raíz. Borrar o mover solo con permiso.

## Riesgos

- **Partidas guardadas:** cambia cómo se guarda la historia. Se prueba con copias de partidas de cada momento.
- **Regresiones calladas:** antes de mover nada se guarda una foto de todos los diálogos, misiones y zonas en cada momento de la historia, y al final debe salir idéntica.
- **Contenido nuevo a la vez:** mientras dure cada fase, no se añaden misiones ni zonas.

## Estado (27-12, tarde)

Fases 1, 2 y 3 hechas. Los 29 diálogos, las 12 misiones, los 15 personajes y letreros, los 11 rivales de exterior, los 32 cofres sueltos, las 31 salidas, los finales y los nombres de zona viven en `contenido/`. Comparado con ayer en 600 momentos de la partida: idéntico, salvo tres arreglos (Sela salía dos veces al leer un letrero, el Pozo recomendaba los niveles viejos y las misiones ya no se premian dos veces).

- Guía para quien escribe: `contenido/INSTRUCCIONES.md`, con `PLANTILLA.json` y `VOCABULARIO.md` (se genera solo).
- Comprobar todo: `npm run contenido`. Leer una historia como guion: `npm run contenido -- lee 03`.
- Encargar una historia a DeepSeek Flash: `bash tools/contenido/encarga.sh encargo.md 20_nombre`.
- Jugarla en el navegador sin manos: `node --experimental-websocket tools/contenido/juega.mjs contenido/historia/20_nombre.json`.
- Prueba real: un encargo de 200 palabras salió como misión completa en 86 segundos y un céntimo (`tools/contenido/ejemplos/`).

Sigue en el código: el decorado (árboles, vallas, faroles), las rutas de paseo de los personajes, los planos de mazmorra, los avisos cortos de combate y menús y los apuntes del diario de jefes. Las cifras de enemigos y objetos ya están en `contenido/enemigos.json` y `contenido/objetos.json`; recetas y hechizos siguen en código porque parte de sus cifras se calcula.

Si cambia el decorado de una zona hay que rehacer el mapa de sitios libres: `PAGINA=.pruebas/lead.html node --experimental-websocket tools/contenido/mundo.mjs`.

## Cómo se trabajará (decidido por el usuario, 27-12)

> «Quisiera poder describir cuál es mi historia y que tú valides todo eso, pero escribe instrucciones para que incluso un modelo muy barato en Open Code lo pueda ejecutar sin mucho problema y tú solamente lo revisas gastando tokens mínimos. […] o incluso podría darte un documento, lo procesas y a partir de eso también puedes generar lo que se necesite. El objetivo es hacer esto mucho más rápido y que no dependa tanto de alterar el código del juego.»

1. El usuario cuenta la historia o entrega un documento.
2. Un modelo barato la convierte en archivos de `contenido/`, siguiendo `contenido/INSTRUCCIONES.md`. Solo puede tocar esa carpeta.
3. El comprobador dice qué falla y dónde, y el mismo modelo lo corrige hasta que pasa.
4. Claude revisa un resumen corto, no los archivos enteros.


## Fase 4, hecha (27-12)

- Cifras en `contenido/enemigos.json` y `contenido/objetos.json`.
- Dibujo nuevo: `python3 -I tools/contenido/dibujo.py TIPO NOMBRE archivo.png`.
- Arma nueva: `node tools/contenido/arma.mjs NOMBRE --tipo TIPO --nivel N` propone cifras (orientativas: solo hay 9 armas de las que aprender).
- Falta la fase 5: limpieza de carpetas viejas, con permiso del usuario.
