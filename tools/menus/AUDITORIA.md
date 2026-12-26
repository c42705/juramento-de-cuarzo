# Auditoría de los menús y del HUD

25-12-2026. Capturas de «Hoy» del juego en el commit 2ea4075, a 1920×1080 y 1366×768, sin mando conectado.
La contrapropuesta se abre con doble clic en `prueba/menus.html`; la comparación está en `prueba/menus.jpg`. Es un borrador: el juego no se ha tocado.

**Quién lo vio:** U = usuario · G = Gemini (tres tandas de capturas) · C = Claude, leyendo el código y mirando las capturas.
Todo lo de Gemini que sigue aquí se comprobó en la captura o en el código. Lo que no se sostenía está al final. No hizo falta usar Claude de reserva en Antigravity.

## Graves: hacen perder algo o engañan

| # | Dónde | Qué pasa y por qué molesta | Arreglo propuesto | Archivo | Quién |
|---|---|---|---|---|---|
| 1 | Título | «Nueva Partida» va primero y con el foco puesto, y borra la partida guardada **sin preguntar**. Un toque de ✕ nada más llegar al título y se pierde todo. | «Continuar» primero, con dónde estás y qué llevas. «Nueva partida» pregunta y el foco cae en «No». | `index.html:53`, `src/ui/hud/avisos.ts:121`, `src/main.ts:558` | C (el orden, también G) |
| 2 | Combate, ATB | El juego guarda **4** cargas y la barra solo dibuja **3**. La cuarta no se ve, y Eclipse Abisal cuesta 4: con la barra «llena» no sale y no se sabe por qué. | Barra de 4 tramos. | `src/main.ts:170`, `src/ui/hud/combate.ts:227`, `index.html:190` | C |
| 3 | Combate, ATB | Dos premios de carga tienen el tope en 3 en vez de 4. Si llevas 3,5 y aciertas, la barra **baja** a 3. | Usar el mismo tope en todas partes. | `src/juego/combateSela.ts:449`, `src/juego/dano.ts:460` | C |
| 4 | Combate, ATB | A 1080p la barra mide unos 39 px de ancho, está inclinada y se llena **de arriba abajo**. El rótulo «ATB» mide 6,5 px. | Barra horizontal, de izquierda a derecha, tan ancha como la fila de habilidades (471 px a 1080p, 314 a 768p). | `estilos/combate.css:888`, `:915`, `:940`, `:965` | U, G |
| 5 | Combate | El coste de cada habilidad no se ve: solo sale al dejar el ratón encima, y con mando no hay ratón. | Tramos pequeños bajo cada icono, con la misma forma que los de la barra. | `src/ui/hud/combate.ts:355` | G |
| 6 | Todos | La fila elegida se distingue por un borde de 1 px y un rombo de 11 px, en azul sobre azul. La pestaña activa, por una raya de 2 px. | Fila de oro encendido que se adelanta, con marco y punta de lanza animada. Estandarte en la pestaña. | `estilos/menu.css:289`, `:73` | U, G |
| 7 | Tienda | L1 y R1 hacen lo mismo: los dos avanzan. No se puede volver atrás. En teclado, Q y E igual. | L1 atrás, R1 adelante. | `src/juego/entrada.ts:141`, `:405` | C |
| 8 | Habilidades | «Req. MAG 19 (Actual 14)» no se aplica: se puede poner la habilidad igual. El juego anuncia una regla que no existe. | O se cumple o se quita. El borrador la cumple, con candado. **Decide el usuario.** | `src/ui/hud/pestanas.ts:251`, `src/juego/menus.ts:149` | C |

## Importantes: se lee mal o falta información

| # | Dónde | Qué pasa y por qué molesta | Arreglo propuesto | Archivo | Quién |
|---|---|---|---|---|---|
| 9 | Pausa y tienda | Sela es una imagen fija, siempre con la misma ropa, apretada en una esquina y con otro estilo que en el juego. | El muñeco del juego, vivo, en el centro, sobre una tarima con vidriera. Solo donde aporta: Equipo, Atributos, Habilidades y tienda. | `index.html:320`, `:369`, `estilos/menu.css:929` | U, G |
| 10 | Todo el juego | Las reliquias no se dibujan nunca: el muñeco solo admite ropa y arma. | Seis dibujos pequeños anclados al cuerpo (ver abajo). | `src/systems/selaRig.ts:126` | U |
| 11 | Todos | Los tamaños son fijos en píxeles: a 1080p el texto queda en 12-15 px y más de media pantalla vacía. En una tele no se lee. | Todo proporcional a la altura. Texto de 21 px o más a 1080p (15 a 768p). | `estilos/menu.css:73`, `:336` | G |
| 12 | Equipo y tienda | No dice qué ganas y qué pierdes con el cambio. Solo da el nivel. | «26 → 22 ▼4» en los cinco atributos. | `src/ui/hud/pestanas.ts:76` | G |
| 13 | Todos, iconos | Los de menú son líneas finas de web y los de objeto son pinturas: no parecen del mismo juego. | Una sola familia en píxel de 16×16, con la misma luz y contorno. | `src/ui/glyphs.ts` | U, G |
| 14 | Todos, iconos | Los de objeto miden 256 px y se encogen a 38 con el modo «pixelado», que se salta puntos: salen rotos. | Versiones de 24, 32 y 48 px, a múltiplos enteros. | `estilos/menu.css:308`, `:325` | C |
| 15 | Todos, iconos | El mismo ojo encabeza todas las secciones y casi todas las fichas. | Un icono por pestaña. | `src/ui/hud.ts:245`, `:246`, `src/ui/hud/sistema.ts:103` | G |
| 16 | Iconos | La ropa lleva el icono de un cinturón. Una cura lleva una espada en «Efecto». Magia y Resonancia comparten rombo. | Icono propio para cada cosa. | `src/ui/hud/pestanas.ts:30`, `:284`, `:76` | G |
| 17 | Iconos | Cuatro cosas llevan el dibujo de otra: «Sin accesorio» (anillo), Catalizador (astilla), Núcleo de Veta (esquirla) y Corona del Rey Ciego (una armadura). | Dibujo propio. El borrador cambia los tres primeros; **falta la corona**. | `src/data/items.ts:241`, `:434`, `:446`, `:506` | C (el anillo, G) |
| 18 | Iconos | Ocho habilidades comparten cuatro iconos, dos a dos. | Cuatro iconos nuevos. | `src/ui/hud/combate.ts:66` | G, C |
| 19 | Combate | Dos insignias junto a la vida salen casi siempre y no avisan de nada: el propio código las llama ornamentales. Con poca vida sale un copo de nieve. | Solo estados de verdad, con sus segundos, y el escudo con su recarga. | `src/ui/hud/combate.ts:479`, `:515` | C |
| 20 | Combate | Lo que no se puede usar queda en gris sobre la hierba, sin fondo. | Sombra suave detrás del bloque. | `estilos/combate.css:1300` | G |
| 21 | Tienda | No deja elegir cantidad ni dice cuánto te queda. Lo ya comprado llama más la atención que lo que puedes comprar, y dice «Adquirida» o «Comprado» según el objeto. | Cantidad, total y saldo. Lo que ya es tuyo, al final y apagado. | `src/ui/hud/tienda.ts:99`, `:142` | G |
| 22 | Atributos | Resonancia es la magia multiplicada por diez: el mismo dato dos veces. | Quitarla y explicar de dónde sale cada número. | `src/ui/hud/menu.ts:236` | C, G |

## Menores

| # | Dónde | Qué pasa | Arreglo | Archivo | Quién |
|---|---|---|---|---|---|
| 23 | Varios | Lenguaje técnico: «Plano inclinado 2.5D», «Conexiones dinámicas», «1.5×MAG×Potencia». | Frases normales y el número ya calculado. | `src/ui/hud/pestanas.ts:601`, `:711`, `src/data/spells.ts` | G |
| 24 | Equipo y objetos | «Todos» sale en Arial porque el botón no hereda la letra. | `font: inherit`. | `estilos/menu.css:199` | C |
| 25 | Mapa | Polígonos vacíos y el cursor tapa el nombre. | Pergamino con el paisaje de cada zona. | `src/ui/hud/pestanas.ts:601` | G |
| 26 | Derrota | La barra «ASCUA» asoma por encima, y la pantalla es una ventana cualquiera. | Esconderla al caer. La pantalla **no está en el borrador**. | `src/ui/comboGuia.ts:14`, `src/ui/hud/finales.ts:170` | C, G |
| 27 | Combate | Misiones y reloj siguen a la vista en plena pelea. | Esconderlos hasta que acabe. **Decide el usuario.** | `index.html` | G |
| 28 | Combate | El latido de hospital con poca vida no pega con la época. | Barra roja que late y borde rojo. **Decide el usuario.** | `src/ui/hud/combate.ts` | G |
| 29 | Listas | La primera vez, los iconos tardan un tercio de segundo; el aviso de botín enseña antes el del objeto anterior. | Cargarlos al empezar. | `src/ui/hud/avisos.ts` | C |
| 30 | Título y diálogos | Hay tres Selas distintas: pintada, de dibujo animado y en píxel. | El borrador quita la segunda. | `index.html:320` | C |
| 31 | Combate | Los costes llevan decimales (2,01; 1,49; 2,99): con dos tramos llenos, una de 2,01 aún no sale. El borrador los dibuja redondeados, así que Torbellino (1,49) aparece con un solo tramo. | Costes enteros, o de medio en medio. **Decide el usuario**, porque toca el equilibrio. | `src/systems/progression.ts:114` | C |

## Ya resuelto mientras se hacía la auditoría

- «IP 36», «T2» y «110 m.»: ahora hay niveles, rarezas y monedas dibujadas (commit 2ea4075). La propuesta usa esos datos y esas monedas.
- Barras de desplazamiento sobrantes en la ficha: corregido en `estilos/menu.css:411`.

## Lo que dijo Gemini y se descarta

- **«El foco se queda atrapado en el dibujo del mando»**: lo provocó mi forma de sacar las fotos.
- **«Faltan iconos» y «el Colmillo sale con una llave»**: estaban cargando (es el 29).
- **«Las dos pociones usan el mismo dibujo»**: son dos archivos. Sí se confunden a ese tamaño; en el borrador la mayor es violeta.
- **«Aclarar los colores de raro y épico»**: son los colores estándar que pidió el usuario.
- **«Cambiar el orden ○ △ □ ✕»**: es el orden real de las ranuras 1 a 4; tocarlo cambiaría los controles.
- **«La espada tapa las velas» y «las flechas ◄ ► son triángulos planos»**: la espada está delante a propósito y las flechas son dibujos en píxel.

## Sela: qué se dibuja y cómo se ve lo demás

Hoy el muñeco pinta la ropa y el arma. Las reliquias se añaden encima, a su mismo tamaño de píxel:

| Reliquia | Qué se ve |
|---|---|
| Anillo de ascua | Brasa en la mano izquierda, con chispas |
| Botas veloces | Alas en los tobillos |
| Candil del minero | Farol encendido al cinto, que oscila |
| Campana de la cumbre | Campanilla al cinto y copos alrededor |
| Corazón de ámbar | Colgante que late en el pecho |
| Caracola del salinero | Concha colgada del cinto |

En los menús basta con unos puntos fijos por postura (`tools/menus/muneco.ts`, `ANCLAS`). Durante los gestos se esconden. Para verlas también en combate hay que sacar esos puntos cuadro a cuadro, como ya se hace con la mano del arma (`SELA_PUNTOS`).

## Segunda ronda: Gemini critica la propuesta

Corregido tras comprobarlo: el coste se confundía con un adorno; el ámbar parecía un premio y no un gasto; los remates brillaban con la barra vacía; el rótulo bajo Sela no cambiaba al probar otra reliquia; la flecha de nivel parecía de atributo; se podía poner una habilidad bloqueada; el cursor tapaba la casilla vecina; Catalizador y Astilla iguales; «Reliquia» cortada a 768p; el pie quedaba bajo el velo de la pregunta; barras de atributo sin escala; mapa sin leyenda; «PV» y «Vida» mezclados; el retrato del mercader, demasiado liso; márgenes para tele.

Recomienda la disposición **en fila** y no en rombo: tapa menos pelea y conserva los nombres. Coincido.

Gemini no ha vuelto a ver la página después de estos arreglos; los revisé yo en capturas a los dos tamaños.

Sin hacer: niveles recomendados por zona y resistencias (el juego no tiene esos datos).

## Rehacerlo

`python3 -I tools/menus/arte.py` (dibujos) · `node tools/menus/datos.mjs` (datos del juego) · `node tools/menus/menus.mjs` (página) · `python3 -I tools/menus/lamina.py CARPETA` (lámina)
