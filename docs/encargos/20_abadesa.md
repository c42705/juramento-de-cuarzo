# Encargo: la Abadesa de Alto Sello

Solo diálogos y un personaje. NO hay misión (no la inventes; no aparecerá en MISIONES JUGADAS y está bien). Todos los ids empiezan por `abadesa`.

## De dónde salen los textos
Carpeta `docs/Alto-Sello-Abbess-Narrative-Script/`. Copia cada texto PALABRA POR PALABRA, sin mejorar nada.
1. `02-dialogos-alto-sello.md`, apartado «CLAVES FINALES»: todas las claves `dlg.abbess.*`.
2. `04-revision-continuidad.md` manda sobre el anterior en estas claves: `dlg.abbess.reveal.1` a `.7` (R-01), y `dlg.abbess.quest.2` y `.5` (R-06). Orden del encargo: quest.1, .2, .5, .3, .4.
3. `dlg.abbess.quest.3`: cambia solo «Ahora le toca a Sela» por «Ahora te toca a ti».
4. `dlg.abbess.opt.reveal_2`: Sela habla de «ustedes», así que queda «Me criaron para el altar. Solo he venido a recoger lo que me deben.»
Si un texto trae un salto de línea en medio de una palabra, únelo.

## Personaje `abadesa`
- Voz nueva `abadesa`, nombre «Abadesa de Alto Sello», sin retrato (falta el dibujo aprobado; no uses otro).
- Zona `alto_sello`, en un sitio libre de la antesala (z positiva), a unos pasos de `alto_cleric` y sin estorbar el paso central. Sin `imagen`. Etiqueta «Hablar con la Abadesa».
- `dialogo`, en este orden:
  1. `vencido:rey_ciego` -> abadesa_revelacion
  2. `marca:abadesa_esquirla` -> abadesa_lista
  3. `marca:abadesa_conocida`, `vencido:centinela`, `vencido:maren` (las tres) -> abadesa_encargo
  4. si no -> abadesa_saludo

## Diálogos (las claves son del guion; la hablante es siempre la Abadesa y las opciones son de Sela)
- abadesa_saludo: abbess.1, main.2. Opciones: opt.lore -> abadesa_rey; opt.mark -> abadesa_marca; «Marcharse». Las tres ponen `marca:abadesa_conocida`.
- abadesa_rey: lore.1, .2, .3. abadesa_marca: mark.1, .2. En los dos, para no perder la otra pregunta, una opción lleva a la otra (opt.mark / opt.lore) y otra es «Marcharse».
- abadesa_encargo: quest.1, .2, .5, .3, .4. Opciones: opt.receive -> abadesa_reliquia con `marca:abadesa_esquirla`; opt.shard_lore -> abadesa_que_es.
- abadesa_que_es: shard_lore.1, .2. Opciones: opt.take -> abadesa_reliquia con `marca:abadesa_esquirla`; opt.leave_shard -> abadesa_rechazo con `marca:abadesa_rechazada`.
- abadesa_rechazo: shard_refused.1. abadesa_reliquia: relic.1, .2. abadesa_lista: ready.1, .2. Cada uno con una sola opción «Marcharse».
- abadesa_revelacion: reveal.1 a .7. Opciones: opt.reveal_1 (termina), opt.reveal_2 -> abadesa_ultima, opt.reveal_3 (termina). Cada una pone su marca: `abadesa_cobro`, `abadesa_debian`, `abadesa_quedo`.
- abadesa_ultima: reveal_last.1, y «Marcharse».

NO des el objeto `crystal_shard_main`: hoy lo suelta Maren y el autor tiene que decidir cómo se resuelve. Apúntalo en «Dudas». Una línea que pase de 55 palabras: déjala igual y apúntalo.
