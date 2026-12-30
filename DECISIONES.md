# Decisiones del usuario (26-dic-2026)
Diez decisiones, una a una. Nada se programa hasta tenerlas todas; después se reparte entre varios agentes.

1. **Iconos de los menús:** variante 2, talla en plata. Solo en títulos de sección, elementos, estados y objetos (ver `tools/menus/ICONOS.md`).
2. **Talador:** se quedan las poses nuevas (siega de abajo arriba). Nada que hacer.
3. **Móvil/táctil:** se deja para después (pendiente: aro fuera de combate, botón de menú, cofre helado).
4. **Pozo y primer custodio:** PENDIENTE EN IDEAS (ver abajo). No se programa con las demás hasta aprobar una propuesta.

5. **Hoja de Vado:** Sela empieza solo con la Espada Mellada; la Hoja se compra o se forja (primera arma intermedia). Las partidas ya guardadas conservan lo que tengan.

6. **Después del final:** partida nueva + más adelante (va a ideas). Mientras tanto el Altar se queda como está.

7. **Vallas y muros bajos (Vado y Molino):** cortan el paso a Sela y a los enemigos; comprobar que ningún camino ni cofre quede cerrado.

8. **Aspecto:** se quedan los tres ajustes. Añadir ruido (grano) y aberración cromática para dar antigüedad a la imagen, opcionales: se ponen y se quitan en Opciones. Enseñar muestras de intensidad antes de darlo por bueno. **Decidido: los dos en Suave de fábrica.**

9. **Cenizas:** su color debe coincidir con el color principal de cada enemigo (rojo, azul, naranja...), en todos, no solo en los acólitos. Revisar además los sprites: el usuario ha visto colores que no coinciden. Enseñar lámina de enemigo + luz + cenizas antes de cambiar el arte.

10. **Arte nuevo (las cuatro, con borrador antes de integrar):** caída de Sela; desplome de los custodios y capa del Rey Ciego; ala abierta de la Garza Vieja; báculo de Maren siempre en la misma mano. Además, pedido del usuario: **más variedad de jefes** y **NPC que patrullen un camino fijo** (posiciones fijas y animación de caminar, sin despiece).
11. **Interfaz:** el usuario quiere volver a hablar de su refinamiento antes de programar los menús.

## Ideas pendientes
### Primer tramo del juego: explorar antes del primer custodio
Palabras del usuario:
> El primer centinela debería de ser un enemigo que no deberías de poder vencer hasta llegar a un nivel considerable. Primero hay que darle chance al jugador de que explore. Entonces que la misión principal eventualmente te lleve a derrotar a tu primer custodio para que obtengas la primera arma celestial. Pero antes de eso vas a poder comprar y craftear, encontrar recetas y después craftear otras armas que son como intermedias. Debe de haber gates o subjefes con más vida de lo normal para custodiar esas recetas o esas recompensas. Quizá haya que agregar más cuartos para hacer eso más largo, pero la primera misión debería de ser el primer gate, que es derrotar al primer custodio. Lo más fácil pues sí es abrir el pozo, pero también abrir el pozo es algo opcional, así que debería de haber otra forma de abrir el pozo. Y no sé, recomiéndame algo que tenga sentido.

Recomendación de Claude (sin aprobar):
- El Centinela duerme bajo el Pozo Sellado; vencerlo es la primera gran puerta y da la primera arma celestial. Se ve desde el principio, pero pega y aguanta demasiado para un nivel bajo: el juego avisa del nivel recomendado, no lo prohíbe.
- Dos formas de abrir el sello: (a) forzarlo con la palma, gratis y desde el minuto cero, pero el Centinela despierta entero y furioso; (b) reunir tres fragmentos de sello que guardan tres subjefes en las primeras zonas, y entonces despierta debilitado. Así el camino es opcional y explorar tiene premio.
- Cada subjefe custodia además una receta de arma intermedia, con más vida de lo normal y una sala propia al fondo de una mazmorra ampliada.
- Encaja con las reglas ya pedidas: nivel general de Sela, forja por recetas descubiertas y materiales con ficha de dónde encontrarlos.
- Siguiente paso: propuesta con mapa de progreso, niveles por zona, subjefes y recetas, antes de programar.

### Partida nueva + (elegida por el usuario para más adelante)
Al terminar se desbloquea empezar de nuevo conservando armas y nivel, con enemigos más duros. Depende del nivel general de Sela. Por definir: qué se conserva y si trae novedades.

### Habilidades atadas al arma y al nivel de Sela
Contexto: el usuario ve que las habilidades no corresponden con la espada (hoy van fijas por número de equipo, `DE_SERIE` en `src/systems/equipos.ts`, sin mirar el arma). Palabras del usuario:
> Creo que una espada nueva debería de darte acceso a hechizos nuevos, pocos al principio, y conforme aumentas de nivel desbloqueas más habilidades y entonces ya puedes utilizar una arma ya adquirida con nuevas. Como ya creciste tú internamente de nivel, ahora tiene sentido que sabes aprovechar mejor las armas que ya tienes, entonces todo va atado al nivel.

Por definir con una tabla (arma × nivel × hechizo) que apruebe el usuario. No está claro aún si los hechizos de cada arma son de su mismo elemento.
Menús: se quedan como en `prueba/menus4` hasta la segunda versión de prueba.
**Decidido:** cada arma usa solo sus propios hechizos; lo aprendido no se pasa a otras. La cura (Costura de Luz) va con todas. Al subir Sela de nivel se abren más, también en armas antiguas. Tabla borrador en `docs/habilidades_por_arma.md`: niveles y reparto aún ajustables.

### Pozo y Centinela: combinación elegida
El usuario, ante las tres opciones: «Combina la 1 y la 3 para hacerlo más interesante.» Cómo lo combina Claude (pendiente de que lo confirme al ver el plan):
- El Centinela espera en Vega de Cuarzo, tras una barrera. Tres subjefes guardan un fragmento del sello y una receta cada uno; con los tres se abre limpia y sale normal.
- El Pozo de Vado es un pasaje opcional que lleva directo a él: se fuerza con la palma y tres Astillas de Cristal, desde el principio, y entonces sale enfurecido y con más vida.
- **Muro del Centinela (decidido):** casi imposible, pero se puede. Vida y daño fijos, castigo desde 3 niveles por debajo y aviso de nivel recomendado.

### Próxima versión de prueba
No publicar otra copia hasta que buena parte del trabajo esté completa (usuario, 26-dic). Debe llevar: pantalla blanca, combos en su marco, colores, NPC, menús con talla de plata y lo que se apruebe del primer tramo.
- **Alcance:** el plan completo antes de la próxima prueba (niveles, hechizos por arma, recetas, seis subjefes, seis armas intermedias, todas las salas, barrera de Vega y atajo del Pozo). Diseño de subjefes y armas: con visto bueno del usuario.
- **Seis subjefes: aprobados** («Se oyen bien, pero recuerda mandar como imágenes de referencia de los otros para que sigan la misma línea gráfica»). Todo dibujo nuevo se pide adjuntando láminas de los enemigos existentes. Cada dibujo lo aprueba el usuario antes de entrar en el juego.

### Colores: qué se encontró
Cenizas y borde ya van por variante y por fase (24 comprobadas). Incoherencias dentro de los dibujos, con propuesta: `docs/colores_incoherencias.png` (pendiente de que el usuario elija).
**Decidido:** se corrigen los siete; enseñar antes y después antes de meterlos en el juego.

### NPC
Patrulla activada con lo que hay. Dibujar perfil y espalda de los tres (Clérigo/Anciano, Mercader, Recaudador) en el mismo estilo; se sustituyen cuando el usuario los apruebe.

### Duración de los custodios
«Una buena batalla debería durar unos 4 minutos. Más o menos hay que tener esa medida.» → cada custodio, a su nivel recomendado, unos 4 minutos de pelea. La vida se calcula para esa duración (sustituye a los 2.200 del Centinela).

### Sonidos: combinar tomas
Casi todos los sonidos y la música, decididos en el tablero. El usuario quiere aprovechar varias tomas buenas del mismo sonido: «que el juego decidiera de manera aleatoria cuál lanzar», ambientes encadenados (la garza de la sal) y muros de sonido. En el tablero, «+ Combinar» guarda `mezcla: {v, modo}` en `arte/sonido/decisiones.json`: `azar` (sin repetir la última; en ambientes, encadenados con fundido) o `capas` (a la vez).

### Primer Perno agrietado
Pregunté con un dato equivocado (Sela ya empieza con 2 Pernos). Corregido, el usuario eligió «Dejar los dos»: la bolsa inicial no cambia, la probabilidad sigue en el 3 % y el cofre del oeste de Prados (hecho) queda como un extra con 1 Perno.

### Ambientes (26-12, verbatim)
«anota que los sonidos de ambientes, todos estan aprobamos, hay que mezclarlos, par que se escuchen entrelazados y en lugar de 9s, se escuchen 18s+ de audio. hay dos que no generaron, alto sello y claustro del juicio, re-utiliza las que ya hay»
→ Todas las tomas de cada ambiente entran, encadenadas con fundido largo (18 s o más antes de repetir). Alto Sello y Claustro del Juicio se arman con tomas de otras zonas.
### Subjefes
Garza Blanca del Salar: dibujo aprobado (`arte/subjefes/1_garza_blanca.jpg`).
### Música de zonas (26-12, verbatim)
«de la musica de areas dejalas para los pueblos, se escuchan bien, pero ya no hay creditos para generarlas todas, se iran haciendo con el tiempo, por ahora re-usa las que hay. ya termine con los sonidos por hoy»
→ Las cuatro tomas de exploración suenan encadenadas en Vado Ceniza y Alto Sello; el resto de zonas sigue con la de siempre hasta que haya créditos.
### Colores: los siete aprobados tras ver el antes y después, y dentro del juego (26-12).
### Caída de Sela (26-12)
«Las dos, según el golpe»: la 2 (de espaldas) si la derrota un golpe pesado de un custodio; la 1 (de rodillas) en el resto.
### Desplome de los custodios (26-12)
Aprobado (0,6 s, de perfil a rodilla), corrigiendo el trozo suelto bajo Maren y las armas que atraviesan el suelo.
### Dibujos de los seis subjefes (26-12)
Aprobados los seis (el Juez, tal como salió, con calavera y corona). Falta enseñarlos en movimiento antes de meterlos en el juego.
### Garza Vieja y báculo de Maren (26-12)
Aprobados los dos: alas abiertas («Prueba B») y báculo siempre en la misma mano.
### ElevenLabs (26-12)
Saldo real 79.984 créditos (el «no hay créditos» era el tope diario del tablero). Aprobado gastar unos 28.000: un tema de un minuto para cada una de las 11 zonas que comparten música y los sonidos de los seis subjefes. Todo va al tablero; el usuario decide qué entra.
### Pozo y Centinela: confirmado (26-12)
«Sí, así»: el Centinela espera en Vega tras una barrera que se abre con los tres fragmentos (Garza Blanca, Mastín, Confesor); el Pozo de Vado es el atajo desde el principio, con la palma y tres Astillas de Cristal, y entonces sale enfurecido y con más vida.
### Música de la última fase del Rey Ciego (26-12)
Pedido: épica, con la música del título, violines, guitarras de rock y cantos gregorianos, al estilo de Expedición 33. Generada una versión de dos minutos (`mus_rey_final`, opción 1) partiendo de la música del título y con el «Dies irae». **Aprobada en el tablero** («usar», opción 1) e integrada solo en la última fase del Rey Ciego.
### Subjefes en movimiento (26-12)
Garza Blanca del Salar: aprobada tal cual («Sí, así»), con picotazo, aletazo y picado. Lista para integrar.
Mastín de Brasas: aprobado tal cual («Sí, así»), con mordisco, embestida y aullido. Listo para integrar.
Confesor del Péndulo: aprobado tal cual («Sí, así»), con péndulo largo, barrido y golpe al suelo. Listo para integrar.
### Sonidos de subjefes y música de zonas (26-12)
Elegidos en el tablero: los 36 sonidos de los seis subjefes (las tres versiones de cada uno, al azar o en capas) y la música de las once zonas. Música ya en bucle y con el mismo volumen; falta conectarla (`.pruebas/dia/musica_zonas.py`) cuando OpenCode 12 termine.

## Finales y peaje (26-12-2026)

- **El Final I (El Juramento Roto) es el más escondido.** Pide las cuatro cosas a la vez, además de pagar: (1) las páginas arrancadas del Libro del Sello, (2) los seis subjefes y las tres armas legendarias, (3) el rito: llegar al altar de noche, con la barrera de Vega abierta con los fragmentos y sin haber usado nunca el Pozo, (4) sin lista de objetivos: solo pistas repartidas por las misiones secundarias.
- **El peaje del Molino sube de 150 a 15.000 monedas.**
- Quien paga sin cumplir lo demás recibe el Final III. Quien rechaza el peaje, el Final II.
- Palabras del usuario: «combina las 4, con las pistas y diseminadas en las misiones secundarias. aumenta el cobro a 15000 monedas.»
- Del documento de guiones: el Cristal Madre habla; el reflejo de Maren aparece; el Anciano repite su primera frase para cerrar el círculo; narrador con voz humana; acento de Sela, México.
- **Entrar en la Capilla sin haber decidido el peaje:** lo elige el jugador, con dos vías: (a) pagar a plazos: el recaudador deja pasar con una señal y apunta la deuda en el Libro; (b) la grieta lateral, que se rompe con un golpe fuerte y deja el peaje pendiente. Si la deuda nunca se salda, Final III.
- **Armas de los tres primeros subjefes:** dibujos B (sable de ala), A (mandoble de colmillos) y A (estoque de incensario). Números, hechizos y forja delegados: `docs/armas_subjefes.md`.

## Peaje del Molino: 1.500 monedas (26-12, noche; sustituye a las 15.000)
- «déjalo en 1500 y quizá unos monstruos o jefes tiran un poco más, que se base también en la venta de materiales y equipo».
- El peaje sube de 150 a **1.500**. Los jefes, subjefes y algunos monstruos sueltan algo más. La cuenta incluye vender materiales y equipo.
- Falta medir cuánto reúne una partida que lo explora todo, y programarlo junto con los finales nuevos.

## Guion narrativo del usuario (26-12, noche)
La carpeta `docs/Alto-Sello-Abbess-Narrative-Script/` manda sobre historia, diálogos, objetos, progresión y finales. Resumen, cambios y choques pendientes en `docs/HISTORIA.md`; textos finales en `docs/guion_textos.json`. La columna «Qué vale» del Anexo cierra la tabla de diferencias del glosario.
- **El Pozo, dos usos (confirmado: «Si, que funcione así»):** con la llave baja a Maren; forzado con tres Astillas, lleva ante el Centinela enfurecido. El Final I pide no haberlo forzado nunca.
- **Peaje en dos pagos:** 150 en el molino y **1.500 en el rito del altar** (solo Final I). Sustituye a «el peaje sube a 1.500».
- **Final III, dos aperturas:** el epílogo del usuario para quien no decidió, y otra primera frase para quien pagó sin completar el rito.
  Aprobada: «Pagaste el peaje y creíste que bastaba. Tienes una línea en el Libro del Sello, pero ningún pacto en la Sima. Sela, que vino a cobrar, no tiene casa a la que volver.»
- **Segundo despertar del Rey Ciego:** no abrió los párpados; se le agrietó el cristal de los ojos, siempre abiertos, brilló en carmesí y dictó su sentencia.
- **Confesión del molino:** el Anciano no nombra a Maren; dice «la madre de la niña».
- **Acento:** Sela usa «ustedes» («Me criaron para el altar. Solo he venido a recoger lo que me deben»); el Rey Ciego conserva «vuestras».
- **Recompensa del Rey Ciego (26-12):** no es un arma. «Inventa otro mecanismo para llegar al final con todo el equipamiento el mejor disponible. La recompensa del rey ciego debería de ser algo así como un boost de nivel o algo así, porque pues ya mucha gente ya no va a jugar el videojuego, o sea, después a regresar a los jefes pendientes. Pero si eso pasa, o sea, adapta el nuevo juego Plus, entonces ese boost de habilidad les va a seguir en la nueva partida.» → Hay que poder tener las tres legendarias antes de enfrentarlo; él da una mejora permanente que pasa a Partida nueva +.
- **Veredicto Nocturno:** lo dan por partes los subjefes 4, 5 y 6 (Viejo del Ámbar, Perforador, Juez de la Campana) y se forja.
- **Los tres cristales del logotipo y la cámara del altar (26-12, verbatim):** «Me gusta la idea de que los subjefes te den una parte. También hay otro tema pendiente con los 3 cristales que aparecen en el logotipo del juego. Esos también deberían de ser ítems necesarios para poder acceder al altar. Incluso el altar debería de estar en su propia cámara, un cuarto aparte. Después de vencer al rey ciego, accedes a esa cámara. En esa cámara tienes que tener los 3 cristales. Y solo así puedes acceder a los finales.» → Los tres cristales hacen falta para cualquiera de los tres finales.
- **Los tres cristales, uno por custodio:** alba (Centinela), escarcha (Maren) y noche (Rey Ciego). La puerta de la cámara del altar es el emblema del logotipo con tres huecos; al colocarlos, el ojo se abre. Al llevar dibujo nuevo, enseñar antes de meterlo.
- **Mejora del Rey Ciego: «1 y 3».** Es decir, las dos: (1) «Ojos Abiertos», varios niveles de golpe y un poder permanente, la esquiva perfecta frena el tiempo un instante; (3) un segmento de ATB más para siempre. Las dos siguen en Partida nueva +. A tener en cuenta: el nivel máximo es 30 y el Rey Ciego es de nivel 27, así que hay que subir el tope para que el salto se note; y la Partida nueva + debe ser más dura.

## Niveles y números grandes (26-12, noche; pide opinión, sin programar)
«Hay que balancear los niveles. Quiero que el máximo nivel sea nivel 99 y es más, el rey ciego debería de ser como nivel 70. Para el nuevo juego Plus, ahí los enemigos van a subir hasta nivel 120. También quiero que los números pues aumenten. El máximo de daño en la partida normal es de 9999 y en la partida nueva Plus ya se desbloquea y se pueden encadenar combos más largos y tener multiplicadores de daños más agresivos.»
Propuesta de Claude (sin aprobar): Centinela 28, Maren 46, Rey Ciego 70 (hoy 11, 18 y 27); el Rey da unos 10 niveles; el 99 se alcanza en Partida nueva +. Golpe normal de unos 20 al empezar a unos 1.500 al final, con 9.999 solo en los mejores remates. Vidas recalculadas para mantener los 4 minutos por custodio. En Partida nueva + hay que rehacer el castigo por nivel: con Sela en 99 y enemigos en 120, el actual quitaría siempre el 60 % del daño.
A rehacer a la vez: curva de EXP, niveles de zona, niveles a los que se abre cada hechizo, efectos de daño fijo, forja y conversión de partidas guardadas.
- **Tope en Partida nueva +: 99.999 por golpe** (aprobado). Partida normal: 9.999.
- **Tipografía de daño y anuncios (verbatim):** «También quiero decidir sobre la tipografía, sobre todo los números de daño. Creo que esos números en específico hay que crearlos en PNG, los números y también las letras, como para poner anuncios como break o derrotado o cosas así, ¿no? O sea, para poderlo cambiar después. Entonces necesito un abecedario en PNG con tipografía customizada al estilo de nuestro videojuego para poderlos utilizar. Tienen que tener buen contraste visual en diferentes fondos, claros, oscuros, de colores, con efectos, y también dependiendo la intensidad del daño pueden cambiar de tamaño y de temperatura, o sea, de hue, el valor del hue.» → El usuario elige el estilo entre borradores.
  Borradores (26-12): A Sello forjado, B Cristal tallado, C Filo; se generan con `python3 -I tools/letras.py borrador` en `.pruebas/letras/`. Pendiente de que elija.
- **Letras A, B y C: rechazadas (26-12, verbatim):** «No me gustaron las tipografías. Creo que nos podemos dar el lujo de solamente crear los números y las palabras importantes, hazlas en inglés y dale su propio diseño en PNG con transparencia, que sea un diseño atractivo y fácil de reconocer. No tengas miedo de romper la estructura horizontal de las letras, de las líneas, jugar con el tamaño o agregarle incluso adornos satelitales alrededor de la palabra. Cada palabra importante debería ser un logotipo. Otra cosa que necesitamos generar es un logotipo para cada área. Cuando llegas a una área nueva de juego, que tenga el nombre del lugar y también tenga un motivo relacionado a ese lugar para que sea identificable por solamente reconocer el logo. Ese recurso pues ya lo podemos utilizar también en menús y en el mapa.»
  Muestras (26-12): BREAK, PARRY, números, Vado Ceniza, Marisma de Sal y La Sima, con Gemini. Originales en `arte/logotipos/`, el fondo se quita con `tools/logos.py`. Pendiente de su visto bueno.
- **Logotipos: aprobados (26-12, verbatim):** «Sí, es todo aprobado. Lo que me gustaría es que los números de daño salieran como en especie de cascada, uno por uno, y que no duren demasiado en la pantalla para que no distraigan. Igual el logotipo de las áreas sale en grande en el centro la primera vez que se visita un área nueva. La segunda vez que regresas ahí o que te teletransportas, el logotipo aparece un poco más pequeño y a la izquierda para que no distraiga.» → Seguir con el resto en el mismo estilo.

## 26-dic, noche: numeros, anuncios y «Equipar»
- «cuando dije que quería que aparecieran en cascada es el valor total. Por ejemplo, si el daño es 1350, el primer número que aparece es el 1, aparece de abajo hacia arriba, después el 3, después el 5 y al último el 0 […] muy rápido, menos de un segundo […] estos deberían de irse stackeando uno encima de otro.»
- «los anuncios de break o parry deberían de salir más o menos debajo de la barra del enemigo, debajo de la barra de los custodios […] ligeramente arriba. Hay que hacerlos más grandes, y también hay que diferenciar cuando un enemigo te hace un parry a cuando tú le haces un parry a un enemigo.»
- «Cuando sale una reliquia nueva o una pieza de equipo, después de que se muestren todos, una de las opciones debería de ser equipar. […] No lo equipa por ti, solamente te abre el menú de equipamiento.»
- Colores del daño: «normal natural […] la Fuente para daño normal. Crítico amarillo con ! Con efecto de fuego. Los rojos quedan en negativo y en rojo para Sela. Curación con un + al inicio y glow verde y efecto de ceniza verde. Los rojos y gigantes para daño de 5000+ y en fuego si son 8000+, para ng+ sigue reglas similares.»
- Logotipo CRITICAL: «Solo en críticos enormes» (5.000 o más), bajo la barra del custodio.
- Guardia rota: «tiene que aparecer el logo, flashear en blanco la pantalla y todo el mundo se detiene por un instante para darle impacto y peso».

## 26-dic, noche: se oye poco lo elegido
- «no escuché la variación en el uso de espadas o de armas […] También esperaba escuchar las diferentes variaciones de gruñidos y de ataques de los enemigos […] al igual que la música.»
- Causas halladas: el volumen se habia igualado al de los provisionales viejos; el ambiente tapaba la musica; todas las armas compartian silbidos; los criticos no dejaban quejarse al rival. Objetivos de mezcla en tools/sonido/nivela.py, timbre de cada arma en SON_ARMA (src/juego/comun.ts), prueba en tools/pruebas/altavoz.mjs.
- Logotipos (COUNTERED, PERFECT PARRY, SHIELD BREAK, DEFEATED, LEVEL UP, RESIST, Prados, Vega, Molino, Alto Sello): «Sí, todos excepto los que salen más seguido […] solamente que aparezca una vez y después pase un tiempo, como una especie de debounce, para que no se estaquee el mismo elemento. […] un resist no puede ser más importante que un perfect parry […] darle el peso que merece a cada una de las hazañas.» Pesos y silencios en src/ui/hud/logos.ts.
- Gruñidos nuevos: no se generan. «Yo me acuerdo que me enseñaste sonidos independientes para esos enemigos. Revisa antes de pedir o generar más.» Revisado: cada rival tiene su ataque propio, aprobado y conectado (tools/pruebas/altavoz.mjs ataques); solo la queja y la muerte son comunes, con tono por tamaño.

### Prueba 3: arreglos pedidos jugando (27-12)
- **Iconos repetidos:** «el ítem llamado astilla y catalizador comparten el icono. Deberían de ser distintos.» También Núcleo de Veta y Esquirla del Sello. Catalizador: «B · Medallón», ya dentro. Núcleo de Veta: borradores pendientes; nada entra sin su visto bueno.
- **Ascua de resurrección:** al caer se avisa y se elige entre gastar un ascua o «aceptar el destino y morir». Luz divina desde arriba, plumas místicas, sonido cristalino (el ya aprobado, «cristal cae sobre campanas»), estrellas que suben, halo un momento, campo de fuerza de 5 s, 30 % de la vida y las tres barras ATB llenas. Código: src/systems/ascuaVfx.ts y src/juego/dano.ts; prueba tools/pruebas/ascua.mjs.
- **Tres huecos de arma sobre la cabeza de Sela**, con el color de la rareza; se elige arma y luego hueco, o hueco y luego arma. Código: src/ui/hud/huecos.ts; prueba tools/pruebas/huecos.mjs.
- **Letreros:** «Si hay enemigos cerca, se desactiva el letrero. Le damos prioridad a la batalla antes que a leer letreros.» Con rivales a menos de 7,5 m se apagan. A personajes, altares y cofres solo se les deja de hacer caso mientras se ataca con un rival encima, para no frenar la historia. Prueba tools/pruebas/letreros.mjs.
- **Cámara con jefes:** «a veces mi personaje se queda tan cerca de la orilla que no se ve […] lo de bloquear la cámara debería de activarse hasta que esté más cerca del jefe.» El encuadre de los dos entra poco a poco entre 12,5 y 6,5 m, y Sela nunca sale de la zona segura. Prueba tools/pruebas/camara.mjs.
- **Voz en los finales:** «el ruido ambiental no deja escuchar la voz […] cuando se activan los finales, ya debemos de pasar directamente hacia la cinemática […] darle prioridad a la presentación para que se escuche más la voz que la música.» Al empezar un final callan ambiente, lluvia y el golpe de fase; la música baja mientras habla la voz y vuelve después. Prueba tools/pruebas/voz_final.mjs. Cuando existan las cinemáticas, el final salta directo a ellas.

## Tutorial de batalla y enemigos (27 de diciembre, noche)
- **Tutorial:** «En cuanto tienes dos armas […] un diálogo que muestra un video de cómo se ve el jugador cambiando entre habilidades y lanzando magia, y abajo una explicación de cómo se hace con iconos claros […] después dejar como un dummy de prueba para que el jugador practique, y una vez que ya supera eso […] ya puede seguir jugando.» Borrador en .pruebas/tutorial (por aprobar). Por decidir: hoy el segundo hueco de arma se abre al vencer al Centinela, no al tener dos armas. El dibujo del muñeco también es suyo.
- **Enemigos:** «aumentar también el nivel de los enemigos y volverlos más rápidos, más feroces, y duplicar el número de enemigos, sobre todo que aumente un poco después de derrotar a cada subjefe o a cada custodio, para incrementar el número de monedas que caen y de ítems […] y que dé más recompensa a explorar.» Va con el reajuste a nivel 99.
- **Cofres:** «aumentar el número de cofres con recompensas».
- **Subjefes repetibles:** «Si regresas a áreas después de un tiempo durante la noche, sale una versión especial de ese subjefe con vida modificada y ataques nuevos, y quizá de otro color. […] no necesitas un nuevo sprite, solamente altera la iluminación, o agrégale efectos como de magia constante».
- **Boss rush:** «agregar en el menú un modo que sea boss rush después de que te acabas el juego […] pelear con todos los jefes seguidos uno de otro, en orden.»

## Noche del 27 de diciembre: hecho y cómo quedó
- **Vídeo del tutorial: aprobado** («y el video queda aprobado»). La ventana sale sola con dos armas y se repite desde Sistema. El segundo hueco de arma se abre con la segunda arma (antes, al vencer al Centinela). **Provisional, sin aprobar:** el dibujo del muñeco.
- **Niveles:** Sela hasta 99, Centinela 28, Maren 46, Rey Ciego 70, tope de daño 9.999. Las partidas viejas se convierten al abrirlas. Partida nueva + (enemigos hasta 120, 99.999) sigue para más adelante.
- **Enemigos:** el doble, más veloces y con golpes más seguidos; uno más por zona cada dos jefes vencidos (tope 22 por zona), y todos ganan fuerza con cada uno.
- **Cofres:** 31 sueltos en 13 zonas, con objeto y monedas.
- **Subjefes de noche:** vuelven a su sala entre las 20 y las 5, un día del juego (5 minutos) después de caer. Ocho niveles más como mínimo, un 35 % más de vida y un ataque propio (Garza: lluvia de hielo que sigue a Sela; Mastín: cerco que se cierra; Confesor: aspa de fuego). Mismo dibujo con otra luz. Premio: un Núcleo de Veta y el doble de monedas. **Por aprobar:** colores (azul, morado, rojo) y el premio.
- **Boss Rush:** en el menú al ver cualquier final. Seis jefes seguidos por nivel, a la altura de Sela como mínimo; vida y barras llenas en cada uno, objetos sin reponer, reloj por combate y mejor marca. No toca la partida. **Por decidir:** si da alguna recompensa.

## Historia más larga y progresión a nivel alto (27-12, tarde)
**Retratos de la Abadesa, Ile y Basto: aprobados** (`.pruebas/personajes/*_a.png`). Faltan sus figuras.

Pregunta: cuántas piezas pide la puerta de Alto Sello (Viejo del Ámbar, Perforador, Juez de la Campana). Respuesta, verbatim:
> Las tres son requeridas para hacer lo que habíamos pensado de la puerta que se relaciona con el logotipo. Entonces, para abrir el alto sello tienes que haber puesto las tres llaves y así poder acceder al jefe final, y así ya vas a tener el juramento, que es el arma más fuerte que tenemos, y también su armadura. O sea, creo que el jefe final sí puede dar la armadura y un boost de vida para el juego nuevo Plus, pero antes de eso creo que también necesitamos equipamiento más chido antes del jefe final. Y como había dicho, que el jefe final sea más o menos nivel 80, 90 o 100, dependiendo de cómo llegue Cela después de cruzar la puerta. Entonces hay que procurar que la progresión del juego lleve a Cela hacia esos altos niveles, porque me gustaría ver números más exigentes de daño. Obviamente los enemigos también van a tener que escalar con el nivel de Cela en cuanto a vida y a daño, porque ahorita no hay muchos ítems que se utilicen y eso también se está desperdiciando. Los estados que afectan a Cela deberían de ser más variados. Creo que ahorita solamente tenemos congelación y fuego, no estoy seguro de los demás, pero para eso debería de haber algo que lo contrarreste como ítems.

- La puerta del emblema pasa a estar **antes** del jefe final (sustituye a la cámara tras el Rey Ciego del punto 7b de `docs/HISTORIA.md`). Tres llaves, una por subjefe, las tres obligatorias.
- **Por aclarar:** si «el juramento» (arma más fuerte) es el Veredicto Nocturno forjado o un arma nueva; dónde quedan los tres cristales del altar.

### Proporciones de los personajes (27-12)
> Los 3 sprites tienden el estilo, pero la proporción de sus cabezas y sus cuerpos es diferente. Entonces yo creo que hay que rehacerlos para que coincidan más al estilo de Cela también. Todos los sprites del juego deben de conservar proporciones y distancia. Y sí, haz más joven a Ile, no mucho, o cámbiale de sus colores o el cabello, algo que la haga distintiva. También hay que tratar de mantener la diferenciación de los personajes.
- Figuras de la Abadesa, Ile y Basto: **aprobadas** (`.pruebas/personajes/*_figura2`). Patrón de proporciones: Sela, 3,3 cabezas (`.pruebas/personajes/reglas.md`). Retrato de Ile: rehacer con pelo cobrizo.

### Qué pasa con las tres llaves (27-12)
> La última idea me gusta. Después de que las 3 piezas se unen y abren la puerta, continúan su propósito fundiéndose y convirtiéndose en una nueva arma o en algún accesorio que complemente al arma más fuerte que ya teníamos prevista. Así llegas con el mejor equipamiento disponible. Y el jefe, el rey ciego, pues ya te va a dar tu mejora de boost de niveles y su armadura.

- El Rey Ciego da la mejora de niveles y su armadura. **Por decidir:** si las llaves se vuelven arma o accesorio.

### Estados nuevos para Sela (27-12)
Elegidos los cuatro, cada uno con su objeto: **Salitre** (veneno; Marisma y Garza; vida poco a poco y curas a la mitad; Bálsamo de sal), **Petrificación** (Bosque y Viejo del Ámbar; lenta por fases y de piedra un instante; Resina templada), **Silencio** (Claustro, Capilla y Juez de la Campana; sin hechizos unos segundos; Diapasón de cuarzo), **Sangrado** (Minas y Perforador; pierde vida al correr y esquivar; Venda de ceniza). Además Marcado (recibe más daño) y Tambaleo (pierde el paso) empiezan a afectar a Sela. Faltan sus iconos y colores: visto bueno del usuario.
Retrato nuevo de Ile: bloqueado por la cuota de imágenes de Gemini (vuelve hacia el 1 de enero).
- Retrato nuevo de Ile (`.pruebas/personajes/ile_b.png`) e iconos de Bálsamo de sal, Resina templada, Diapasón de cuarzo y Venda de ceniza (`.pruebas/personajes/icono_*.png`): **aprobados**, hechos en Gemini web.

### Accesorio de las llaves, armas y Altar Helado (27-12, noche)
> Accesorio que potencia al veredicto. Y también revisa que cada arma tenga sus skills desbloqueables y efectos visuales distintivos.
> Mejora el altar helado. Vuelvelo una área especial donde tienes. Que resolver un puzzle y vencer una oleada de enemigos helados, que se sienta como una recompensa, después de todo es una legendaria. Que la zona castigue con frío y congelado para que se usen items.

- Las tres llaves se funden en un **accesorio** que potencia al Veredicto Nocturno.
- El Colmillo de Escarcha **se queda en el Altar Helado** como premio (sustituye a «lo suelta Maren» de `docs/HISTORIA.md`).
- **Puerta final aprobada** (`.pruebas/lugares/puerta_a.jpg`, Gemini web): es el emblema. Sin llaves, ojo cerrado y tres huecos; con llaves, ámbar arriba (Bosque), violeta abajo izquierda (Minas), celeste abajo derecha (Cumbres), runas encendidas, ojo abierto y la puerta se parte. Falta construirla y enseñar una captura real.
- Altar Helado: puzle elegido, **llevar el fuego** de brasero en brasero hasta el altar; al encender el último empiezan las oleadas y los braseros se van apagando.
- **Diseño del Altar Helado aprobado** (`.pruebas/lugares/altar_a.jpg`). Encargo: `docs/encargos/32_altar_helado.md`, tras el 31.
- **Especiales de las seis armas aprobados** («Están bien los especiales, empiézalos a programar.»): Último Filo, Corriente del Vado, Mil Facetas, Marea Blanca, Derrumbe y Aguja del Cuarzo, con mejoras a los niveles 55, 65, 75, 82 y 88 (`docs/propuesta_armas.md`). Van antes que el Altar.

### Partículas sin píxeles cuadrados (27-12, noche)
> ¿Hay algo dentro de todos los efectos que se utilizan que aún sean píxeles cuadrados? Hay que reemplazarlos por algún efecto distinto.
> ciertos configurables. Después vamos a tener que afinarlas, pero una por elemento es la opción.
- Prueba vista: `.pruebas/particulas/{particulas.gif,hoja.png}`. Fuego y noche, Voluta; hielo y cuarzo, Cristal; oro y rayo, Estela; curación, Luz. **Configurables** en un fichero, para afinarlas después.

### Iconos de estado (27-12, noche)
> Cela ya tenía unos indicadores de estado a un lado de su barra de vida con un cierto estilo de icono. Hay que reutilizar esos iconos, o al menos el contenedor, para darle consistencia, pero preferiría que fueran iconos nuevos.
- Los trazos de `glyphs.ts` para los estados nuevos son provisionales: se cambian por dibujos con el marco de bronce de la barra de vida, para los diez estados.
- **Los diez iconos aprobados** (`.pruebas/estados/estado_*.png`, original `iconos_a.jpg`): sustituyen a los de hoy junto a la vida de Sela, en la barra de jefes y en los menús. Encargo 35.
- **Hielo y cuarzo aprobados** (`.pruebas/particulas/duo3.py` y `duo3.mp4`): hielo, cristal azul suave (112,156,240) con destellos nieve (150,190,255) y halo, sube despacio meciéndose; cuarzo, cristal turquesa (84,240,216) con destellos aguamarina (88,242,196), cae, rebota una vez y queda en el suelo. No hace falta vídeo de confirmación.

### La Esquirla en dos mitades (27-12, noche)
> La esquirla (la mitad) La da la abadesa, con algún tipo de misión super corta. Que tome apenas un minuto haciendo algo, ella busca algo, se lo das, y te da información sobre dónde encontrar la otra mitad. Información tiene que ser dada en forma de pistas para poder ir a buscar a los otros jefes y hacer claro que tienes que buscar las piezas que faltan, tienes que "arrancaserlas" a los que las guardan.
> Te pide las velas de la vigilia y al ir encendiendo las 3 velas alrededor de la puerta, por ahí vas a encontrar la página del libro que también le puedes devolver o quedártela. Si te la quedas y la lees, pues ya. Y si se la entregas, te recompensa con algo de oro. Y a lo mejor te dice qué bueno que no la leíste, no era el momento o algo así como críptico.
- La Abadesa espera en Vega de Cuarzo, al pie de la subida; tras el Rey Ciego está en Alto Sello para la revelación. La otra mitad la guarda Maren (**confirmado**).
- **Especiales, aspecto:** aprobados Último Filo, Mil Facetas y Aguja del Cuarzo. Corregir Corriente del Vado (agua con filo de latón y espuma, no un listón), Derrumbe (polvo sin bordes rectos) y Marea Blanca (sal sin bordes rectos). Encargo 38.
- **Especiales (27-12, noche):** Corriente del Vado, Marea Blanca y Derrumbe «siguen flojos»: NO aprobados. Referencias del usuario: https://pin.it/4dKhkYcu0. Primero opciones basadas en ellas, después programar.
- **Especiales, diseño elegido (28-12, hoja `.pruebas/especiales/opciones.png`):** Marea Blanca = A, gran ola; Corriente del Vado = A, cinco tajos de agua con filo de latón; Derrumbe = B, columnas de ceniza con anillos rotos y piedras. Se hacen con dibujos por etapas, según `docs/estilo_efectos.md`.
- **Efectos, regla general (28-12):** más transparencia y menos carga; no deben tapar el juego. Llevan luz sutil en el suelo y las partículas 3D ya elegidas por elemento. **Marea Blanca:** volteada, la cresta rompe hacia el rival; más traslúcida, con más huecos.

- **Especiales dibujados (28-12):** «Aprobar los tres»: Corriente del Vado, Marea Blanca y Derrumbe quedan como están en el juego.
- **Carteles de las Minas (28-12):** «Dejarlos como están»: conservan el «vosotros» antiguo (Apagad, despertéis, Apartaos).
- **Boss Rush (28-12):** «Solo la mejor marca». Sin recompensa.
- **Debilidades (28-12):** «Que funcionen»: Centinela débil a Tormenta y Escarcha; Rey Ciego a Cuarzo y Fuego (x1,5). Los textos quedan. Hecho: `weakness2` en contenido/enemigos.json.
- **Subjefes de noche (28-12):** «Aprobar todo»: Garza azul, Mastín morado, Confesor rojo; premio Núcleo de Veta y doble de monedas.
- **Muñeco de práctica (28-12):** «Paja y arpillera»: espantapájaros de poste, brazos en cruz y saco atado con cuerdas. Falta el borrador de Gemini y su visto bueno.
- **ElevenLabs (28-12):** el usuario confirma que la cuenta «pago» tenía suscripción activa el 26 y 27-12.
- **Abadesa (28-12):** «Guardarla para el final»: la frase de Maren y el pozo pasa a la revelación, tras el Rey Ciego; antes solo da el encargo. Mostrar el texto nuevo antes de usarlo.
- **Repositorio (28-12):** «Dejarlo público». c42705/juramento-de-cuarzo es público a propósito: todo lo que se sube se ve. Revisar siempre con el escáner antes de subir.

## 28-12, tarde (para la Prueba 6)
- **Llave de cuarzo:** el jugador no sabe que está en el cofre del molino hasta que el Anciano confiesa.
- **Cofre del molino antes de la confesión (28-12, noche):** se ve, pero no se puede abrir hasta que el Anciano confiesa.
- **El Pozo lo abre Sela.** Ile solo le explica cómo usar la llave.
- **Abadesa, encargo (28-12, noche):** se quita la frase repetida; la segunda línea empieza en «Ahora te toca a ti».
- **Ile al ver la llave (aprobada, 28-12, noche):** «La encontraste. Con ella el Pozo te dejará bajar. No vayas todavía si no estás lista: prepárate, y ten cuidado. Quiero volver a verte, forastera.» Desde Ile no se baja: hay que ir al Pozo.
- **Clérigo:** avisa del descuento o del recargo según se pagara el peaje. Su frase del «segundo despertar» se queda.
- **Salas de subjefes:** al salir, Sela aparece frente a la puerta.
- **Correr de Sela:** se queda como está en la Prueba 6; lo juzga jugando.
- **Inglés:** el juego sigue el idioma del navegador si no hay otro elegido.
- **Confesor del Péndulo:** barrido en anillo (2,5 a 6 m, aviso de 1 s), a prueba.
- **Abadesa:** textos aprobados en `docs/abadesa_textos_corregidos.md` (escenas 1 a 9).
- **Maren y Sela:** Sela quedó como garantía de la deuda (300 monedas pagadas con ella; faltaban dos cosechas). Maren bajó al pozo para pagar el resto y recuperarla, y nunca volvió: quedó convertida en custodia. La Iglesia cerró la cuenta y se quedó con la niña. Sela escapó y cree que su madre la entregó, hasta la revelación final.
- **Altar Helado (28-12, noche):** seis braseros en vez de cuatro, dos de ellos junto al altar; se consumen y hay que avivarlos; la llama dura menos y el alcance es más corto. El hielo se derrite solo mientras arden los dos del altar.
- **Puerta del emblema (28-12, noche):** va en un muro de catedral de lado a lado, con vitrales rojos, violetas y dorados y rosetón (diseño B, `.pruebas/fachada/fachada_b.png`).

### Prueba 7: las tres llaves, la puerta y el rito (28-12, noche)
> Sí, integra todo y cambia la cantidad de 1500 en el altar a 5000, porque 1500 es muy fácil alcanzarlos.

- **Movimiento del Viejo del Ámbar, el Perforador de la Geoda y el Juez de la Campana: aprobado.** Entran en el juego con su sala; cada uno suelta su llave.
- **El rito del altar cuesta 5.000 monedas** (sustituye a las 1.500 en todas partes). El molino sigue en 150.
- Se integran la escena de colocar las llaves en la puerta y los requisitos del Final I.

### Fragmentos del sello, bien explicados (28-12, noche)
> No, así déjalo, pero entonces cuando derrote a la garza blanca, al mastín de brasas y al confesor del péndulo, quiero que le dejes bien claro cuál es el ítem y para qué sirve, a qué le va a dar acceso, y que tiene que ir a buscar a los otros. A lo mejor le das una pista de dónde están los otros dos y en dónde tiene que utilizar esos tres ítems.

- **Reparto confirmado:** Garza, Mastín y Confesor dan los fragmentos de la barrera del Centinela (Vega de Cuarzo); Viejo, Perforador y Juez dan las llaves de la puerta de Alto Sello.
- Cada fragmento es un objeto visible, con ventana propia: qué es, qué abre, cuántos faltan, pista de dónde están los otros y dónde se usan. Las llaves se explican igual.

### Fragmentos y barrera de fuego (28-12, noche)
> Como los tres abren al primer custodio y es de fuego, utiliza algo relacionado y también cambia el color de la barrera para que tenga sentido, que tengan esa misma línea.

- La barrera de Vega lleva los tonos del Centinela (dorado y brasa). El dibujo del fragmento sigue esa línea: borradores antes de meterlo.
- Dibujo del fragmento del sello (29-12): «B», el cristal de fuego con un borde curvo del sello. En `assets/icons/item_seal_fragment.png`; borradores en `arte/fragmento/`.

### R2 sin abuso y poderes reconocibles (29-12)
> También revisa el daño, hace rato en la versión 6, destruí a los custodios espameando r2, hay que ponerle una barra de cool down, se me ocurre que consuma las barras de escudo. También note que los poderes con proyectil, con triángulo y los de x se ven muy pequeños y ya no son reconocibles. Haz una prueba para comprobar que los efectos siguen siendo reconocibles

- El especial (L o R2) gasta el anillo del escudo que rodea el cristal de Sela: se vacía y tarda 10 s en llenarse. Mientras tanto no hay especial ni escudo.
- Los golpes del especial no devuelven ATB (antes Mil Facetas costaba 1 y devolvía 1,44).

- 29-12: el especial del arma gasta el anillo del escudo (10 s) y sus golpes no devuelven ATB; solo la mejora de nivel 82.
- 29-12: proyectiles de los poderes de Sela, opción B (35 % mayores) con menos bloom y brillo.

### Iconos elegidos (29-12)
- Veredicto: hoja, guarda y empuñadura de la lámina A. Muñeco de práctica: A.
- Núcleo de Veta (geoda), dos mitades de la Esquirla y página quemada: lámina B.
- Relámpago encadenado (29-12): rayo quebrado (A) con unas pocas chispas pequeñas.
- 29-12: el trabajo de hoy lo hace Gemini (agy); el autor dirige y Claude encarga y revisa.

### Decisiones del 29-12, por la mañana
- Logotipos: aprobados los 12 lugares y los 4 anuncios de combate.
- Interfaz: aprobados fundido, minimapa y rotura. El minimapa marca además los cofres por descubrir y los descubiertos (con icono de cofre), los personajes, y la misión principal y las secundarias con sus colores.
- Ojos Abiertos: 5 niveles.
- Vida de los tres jefes nuevos para unos 4 minutos: hacer la propuesta (`docs/propuestas/equipo_34_99.md`) y medirla.
- Equipo de los niveles 34 a 99: nombres, origen y precios los decide Gemini.
- Ritmo de experiencia (29-12): Ajuste A. Se llega al Rey Ciego cerca del nivel 85 y la historia termina cerca del 89, para que se sienta el salto en Partida nueva +.
- Accesorio de las tres llaves (29-12): efecto «Ascenso», más daño contra custodios y jefes, pero con un precio: sacrifica algo o consume objetos y monedas. Falta fijar el precio exacto, el nombre y el dibujo.
- Precio del accesorio «Ascenso» (29-12): las dos cosas. En cada pelea contra un custodio o jefe gasta monedas y polvo de cuarzo (partida: 100 y 1) y, mientras se lleva puesto, baja 15 % la vida máxima; a cambio, 40 % más daño contra ellos. Sin pago no hay daño extra. Cifras ajustables midiendo.
- Nombre del accesorio de las tres llaves (29-12): «Diezmo de la Tercera Deuda» (combina «Diezmo de Ascenso» y «La Tercera Deuda»). Falta el dibujo.
- Dibujo del Diezmo de la Tercera Deuda (29-12): C, la balanza con los tres cristales y la moneda.
- Precios (29-12): Hoja de Vigía Alto 680 → 2.200 y Badajo de Silencio 620 → 1.600. El autor suele terminar con más de 4.000 monedas; pidió que Claude los equilibrara sin tocar el daño.
- Página de la Abadesa (29-12): al devolverla sin leer, ella avisa antes de que se cierra una puerta al final (Final I). El autor dejó el texto en manos de Claude.
- Capilla, grieta lateral (29-12): grieta visible y obvia. Al primer golpe salta un diálogo que advierte que romperla tiene consecuencias para la historia; quien juega decide si seguir golpeando hasta romperla (3.000 de vida) o dejarla en paz.
- Capilla, pago en dos partes: 50 abren la reja y quedan 100 pendientes (cifras de partida). Si no se salda, Final III.
- Anciano y molinero Basto (29-12): versión A, la del 28-12. La niña quedó como garantía; su madre bajó al pozo a pagar lo que faltaba y nunca volvió. Lenguaje simple con el estilo de siempre (sin nombrar a Maren en la confesión del Anciano).
- Pistas del Final I (29-12): las define Claude. Pedido del autor: «no seas tan complicado al explicar; un lenguaje un poco más simple, pero que siga el estilo de escritura que llevamos». Vale para todos los textos nuevos. Lista en `docs/encargos/80_pistas_final.md`.
- Nueva Partida Plus, mapa (29-12): C, se conservan el mapa y todos los viajes rápidos; los destinos que saltarían partes de la historia quedan bloqueados hasta abrir su puerta en esa partida.
- Nueva Partida Plus, partes del Veredicto (29-12): B, se conservan las que ya se tenían aunque no se haya forjado la espada; sus cofres dan premios genéricos (monedas y materiales).
- Nueva Partida Plus, vueltas (29-12): A, un solo nivel de dificultad; se puede repetir las veces que se quiera, con contador, sin que los enemigos suban más.
- Textos (29-12): A, simplificar solo lo que explica (misiones, avisos, pistas y personajes comunes). La Abadesa, los custodios (Maren, Centinela, Rey Ciego) y los finales conservan su voz: ahí solo se corrigen errores.
- Capilla de la Escarcha, exterior (29-12): NO en ruinas. Capilla completa, entera y en uso, al final del camino del Sendero del Molino, con el estilo de la catedral en pequeño (puesto de la Iglesia). La puerta principal, con la reja de Ordo, reemplaza al círculo de luz suelto; la grieta va en el muro del costado. Se aprueba con capturas.
- Capilla completa del Sendero del Molino (29-12): aprobada como está.
- Ile tras la Vega (29-12): B, «Ese hombre no era un monstruo, por mucho que la Iglesia lo predique como tal.» Sustituye a «no era una cueva» del guion original.
- Nueva Partida Plus, distintivo (29-12): B, insignia «NG+» en título y Atributos, más niebla fría y luz azulada, como en `.pruebas/laminas/plus.jpg`. Entrada por los dos lados (título y créditos): propuesta en la misma pregunta, sin objeción del autor.
- Nombre del juego (29-12): B, «Finalcristal · El juramento de los ojos abiertos» en todas partes, como el logotipo. «juramento-de-cuarzo» queda solo como nombre técnico del repositorio.
