# Opinión del usuario sobre la propuesta de menús (25-12-2026)

**Estado:** decidido (25-12-2026): **tres equipos que se desbloquean con la historia**, cada uno con su arma, sus cuatro habilidades y su barra ATB; se empieza con uno. Maqueta en `prueba/combate.html`; no se programa en el juego hasta que la apruebe.

## Lo general
- La interfaz se pasó de pixel art: «está muy exagerado». Le gusta más el estilo refinado de hoy. Hay que hacer más pruebas partiendo del estilo actual.
- Los iconos de los objetos están «perfectos, excelentes»: no tocarlos.
- Los iconos del sistema (pestañas, atributos, marcas) no le gustan: hace falta un estilo nuevo. Se salvan los de los botones de PlayStation, y aun así se pueden mejorar.

## Pantalla a pantalla
| Pantalla | Le gusta | Cambiar |
|---|---|---|
| Título | La de hoy, más limpia | Solo el logotipo más grande, sin estorbar al personaje |
| Mapa | La propuesta: representa el mundo, enseña una vista de cada zona y marca encargos e historia principal | Se puede mejorar más |
| Bitácora | Captura, explicación breve, botón «Ver en el mapa» (ayuda al viaje rápido), marca verde en lo terminado, iconos de color | Estilo de iconos |
| Objetos | Imagen por tipo y colores de rareza bien aplicados | El número (cantidad) más grande; diseño menos pixel art |
| Atributos | Sela animada, atributos y nivel del equipo | El fondo distrae; Sela más grande aunque se deforme un poco; presentar mejor la parte derecha, que no se entendía; añadir nivel general de Sela con atributos que crezcan al subir |
| Equipo | Arma, armadura y reliquia | Llamarlo «Armadura», no «Ropa»; sobra el selector de tres casillas de abajo: el cambio ya se ve al elegir en la lista de la izquierda |
| Habilidades | Se ven los huecos por llenar, la selección en dos pasos (hueco y luego habilidad), el coste en iconos y la explicación a la derecha | Ver «Reglas nuevas» |
| Forja | Se ve qué pide cada objeto y su rareza en color | Ver «Reglas nuevas» |
| Sistema | La organización: lista a la izquierda, ajustes a la derecha, se entiende cómo cambiar cada valor | Solo iconos |
| Tienda | Retrato de con quién hablas, su inventario y si te conviene equiparlo | Iconos |
| Combate | La disposición en rombo (la fila también es clara): se ubica cada botón de un vistazo | Quitar «L1 Habilidades / R1 Objetos»; menos pixel art; las barras de vida de Sela y del jefe eran mejores las de hoy |

Barra del jefe: partir de la de hoy, que tenía demasiada información (fase, nombre de fase, debilidades, sobrecarga). La debilidad se reduce a iconos en un extremo y los estados van en el otro, para no confundirlos. La barra de Sela, casi sin cambios.

## Sobre el segundo borrador (26-12-2026): no convence
Sus palabras: «Me gusta más cómo estaba el menú, el que tenemos en el juego: muy refinado, muy minimalista, con texto y buen espacio. En cuanto le pusiste los iconos se convirtió en otra cosa: se ve muy infantil, muy recargado de imágenes, los iconos están muy grandes».
- **Partir siempre del menú de hoy** y no alejarse: texto, aire, pocas imágenes. Las pestañas, solo con texto.
- **Iconos solo cuando tengan intención.** Otra familia más minimalista, monocromática o con menos énfasis, que no le quite protagonismo al texto. La familia «E» (`d_union`) no sirve para los menús.
- **Se rescata:** el personaje en el centro, las tres columnas, las secuencias de listas y la selección dorada, «porque resalta muy bien a la vista».
- **Mapa:** las vistas de las zonas, solo a la derecha, nunca dentro del mapa. Tiene otra idea para el mapa: preguntársela antes de tocarlo.
- Solo como prueba: no va al juego hasta probarlo bien.

## Reglas nuevas del juego que pide
1. **Nivel de Sela**: sus atributos crecen al subir de nivel.
2. **Habilidades por ganar**: no todas desde el inicio. Se obtienen como recompensa, por nivel o porque ciertas armas las permiten. Las más fuertes cuestan más ATB, para que no se abuse de ellas.
3. **Forja progresiva**: hay que descubrir las recetas. Hasta entonces los objetos solo se consiguen por botín o comprándolos.
4. **Ficha de cada material**: al pulsar X sobre un ingrediente se abre una ventana con dónde encontrarlo, qué monstruos lo sueltan y en qué zona están. Al elegir la zona ofrece viajar allí si ya está descubierta; si son varias, deja elegir.

## Referencia: ATB de Lightning Returns (Final Fantasy XIII-3)
Documento del usuario: `~/Downloads/addendum-sistema-atb-lightning-returns.md`. Video: youtube.com/watch?v=KuwmRqEXyFw (visto el HUD en el segundo 29). Está escrito para otro juego («Tinta y Oro», Godot): se toma la idea, no su arquitectura.
- **Izquierda, recursos en un solo bloque:** orbe con número (recurso especial), barra ATB activa gruesa y con muescas, las dos de reserva finas debajo, y la vida.
- **Derecha, acciones:** rombo de cuatro cápsulas con nombre y botón, en el color del equipo activo; encima, su nombre entre L1 y R1.
- Cada equipo (atuendo) tiene sus cuatro habilidades y su propia barra; se gasta una, se cambia y se sigue mientras la otra recarga.
- La cápsula se ilumina al usarla. Rótulos grandes al bloquear, esquivar y romper.
- **Lo nuestro hoy:** una barra de 4 cargas, unos 4 s por carga y algo más por golpe; L1 y R1 ya abren habilidades y objetos; el arma solo se cambia en el menú; la defensa va en L2.

## Tercera propuesta (capa sobre el menú real), 26-12-2026

> Esta dirección es mucho mejor, se acerca más a lo que teníamos. Creo que acabo de identificar que los títulos tienen el mismo icono. Ahí es en donde valdría la pena utilizar iconos para que sea más recordable esa sección. De tu propuesta anterior me gustaba la tienda y la tabla de inventario con iconos distinguibles y con el recuadro con la rareza del objeto. Prepara una nueva versión y vamos a regresar a las variaciones de iconos, a ver cómo se ven. Creo que a lo mejor el problema es ese, que estamos utilizando iconos para todo y tendríamos que ser más selectivos en donde sí tiene sentido utilizar un icono y en donde no. Por ejemplo, el menú superior no necesita iconos, con el texto es suficiente. Pero los títulos ahí sí los veo más interesante. En otras cosas que son como ya de conocimiento común, como la vida o la magia, ahí a lo mejor podríamos tal vez hacer más minimalismo en cuanto a eso, pero lo que sí es muy importante entender a lo mejor son las magias o los estados. Ahí sí necesitamos un icono. Entonces primero hay que hacer como ese análisis de en dónde sí tiene sentido utilizar un icono y dónde no. Y vamos a mantener el estilo actual de los menús y espero ver esa propuesta.

## 26-dic-2026, láminas con talla de plata (prueba/menus4)
> Lo que no me convence de los menús es que las habilidades no corresponden con la espada. Por ejemplo, con una espada de hielo no tiene sentido que hagas hechizos de hielo y viceversa. Entonces, primero revisa todas esas alineaciones. El menú con los iconos está muy bien implementado. Vamos a mantenerlo así hasta la segunda versión de prueba y ya te diré cómo va.
