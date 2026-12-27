FC-042 · Edición y continuidad narrativa: auditoría de los tres paquetes de guion
Ticket: FC-042
Owner: @studio-production-1 (game-director / editor)
Fecha: 19/12/2026
Fuente de verdad: docs/projects/finalcristal/narrative/00-biblia-narrativa.md (dirección C)
Paquetes auditados: 01-dialogos-vado.md (FC-039), 02-dialogos-alto-sello.md (FC-040), 03-misiones-finales-objetos.md (FC-041)
Ruta reservada: solo este archivo (docs/projects/finalcristal/narrative/04-revision-continuidad.md). No se han editado los borradores, schemas/*.json ni locale.es.json.
Presupuesto: 0 EUR externos · coste N/D.
## Veredicto global
**PASS CON CORRECCIONES.**
Los tres paquetes son fieles a la biblia v1, mantienen los nombres, la cronología (20/10 años) y la revelación tardía, y su grafo y sus claves son válidos como datos. Sin embargo, tal como están escritos**no son aplicables sin corregir**: hay**3 hallazgos bloqueantes**(textos que asumen la Esquirla aceptada y/o el peaje pagado en estados alcanzables en que no lo son),**6 importantes**(una contradicción sobre el eco entre 01 y 03, un texto del Anciano obsoleto tras abrir el pozo y 7 páginas de diálogo de más de 55 palabras que hay que dividir) y**4 menores**de estilo/edición. Todas las correcciones son concretas y están listas para que FC-044 las vuelque; con ellas la integración valida a 0 errores.
## Tabla de veredictos por criterio (puntos 1–6)
| # | Criterio | Veredicto | Evidencia breve |
| --- | --- | --- | --- |
| 1 | Fidelidad a la biblia v1 y encargo: dirección C, sello como vigilia, tres legendarias como partes del juramento, la Cuarta, Maren/Nodriza, el Rey Ciego; Sela villana revelada solo al final; dobles traiciones; pasado; tono adulto | **PASS** | Las tres legendarias se describen como 1.ª/2.ª/3.ª parte del Juramento de los Ojos Abiertos (`weapon.*.desc`); la Cuarta, Maren y el Rey Ciego aparecen en`abbess_lore`/`abbess_quest`/`abbess_reveal`/epílogos; ninguna línea pre-revelación afirma «Sela es la villana»;`abbess_reveal`y los epílogos la revelan; las opciones de Sela son cortas, serenas y de doble lectura; tono adulto sin humor de alivio. |
| 2 | Coherencia entre paquetes: nombres/términos, cronología (20 años desde Maren y el pozo; 10 desde la huida y el destierro de Ile), qué sabe cada NPC y cuándo, nada revelado antes de tiempo | **FAIL** | Nombres y cronología coherentes (veinte años / diez años / edades compatibles).**Falla por R-04:**`quest.mq_01_echo.desc`dice que el eco «se calla justo cuando pasas tú» y`dlg.elder.waiting.2`dice «tú lo haces callar», mientras`dlg.elder.intro.2`/`report.2`dicen que «late más deprisa» y «despierta contigo cerca». Menores: R-10 (`custodia`/`custodio`) y R-11 («en la misma semana»). |
| 3 | Coherencia con la mecánica jugable y el grafo: ramas alcanzables (rechazar Esquirla, pagar/negarse/no resolver`sq_01`, orden libre de`mq_03`/`mq_04`),`entry_rules`de Ile y Abadesa, sin nodos inalcanzables ni decisiones con <2 opciones | **FAIL** | Grafo y reglas: 36 nodos (10 decisión, 26 continuación), 0 inalcanzables, 0 ciclos, camino máximo 3 pasos, opciones visibles 2–3 en todos los estados, 0 colisiones; reglas nuevas de Ile y Abadesa coherentes con el orden de flags/quests.**Falla por R-01, R-02 y R-03:**`abbess_reveal`,`ending_shatter`y`ending_ash`dan por hecha la aceptación de la Esquirla y/o la entrada en el Libro cuando el jugador pudo rechazarla, negarse o dejar`sq_01`sin resolver. |
| 4 | Claves: duplicados entre paquetes, ausentes/sobrantes en CLAVES FINALES, claves protegidas, colisiones de ids | **PASS** | 0 claves citadas ausentes y 0 sobrantes por paquete; 1 único solapamiento entre paquetes (`dlg.common.leave`, mismo valor «Marcharse» en 01 y 02); 0 conflictos de valor; 0 colisiones de ids de nodo; etiquetas de opción existentes, nombres de NPC,`shop.closed_night`,`ui.reason.not_enough_coins`,`dlg.common.farewell/leave`intactos; 0 cambios en claves de título/nombre/gate. Flag nuevo único`dlg.abbess_shard_given`documentado en 02. Las 7 claves nuevas de estas correcciones deben añadirse en FC-044. |
| 5 | Estilo y voces: es-ES, tuteo, tono, ritmo, páginas > ~55 palabras, frases repetidas, opciones de Sela | **FAIL** | Español de España y tuteo consistentes; voces diferenciadas; opciones de Sela correctas (`reveal_1/2/3`).**Falla por longitud:**7 páginas de diálogo superan 55 palabras (`abbess.reveal.2/3/4`73/75/72,`abbess.quest.2`63,`ile.final.2`59,`ord.toll.1`57,`basto.after_refuse.1`57) → R-01, R-06, R-07, R-08, R-09. Menores: R-12 (pista de Ile fuera de la ruta principal) y R-13 (frase «si el Rey Ciego aún respira…» repetida 3 veces seguidas). «Que el Sello te sea leve» entre Ordo y Basto se considera eco litúrgico intencionado y no se toca. |
| 6 | Epílogos: 50–90 palabras, segunda persona, rama correcta, revelación de Sela, autónomos | **FAIL** | Recuento 78/68/80 palabras (en rango), segunda persona, tono sentencioso, sin admiración, revelan a Sela y se sostienen solos; la lógica de rama (pagaste / te negaste / ni una cosa ni otra) es correcta.**Falla por R-02 y R-03:**`ending_shatter`y`ending_ash`afirman «y la Esquirla» cuando el jugador puede haberla rechazado.`ending_seal`es PASS sin cambios. Con las correcciones: 82/68/83 palabras. |

#
Criterio
Veredicto
Evidencia breve
1
Fidelidad a la biblia v1 y encargo: dirección C, sello como vigilia, tres legendarias como partes del juramento, la Cuarta, Maren/Nodriza, el Rey Ciego; Sela villana revelada solo al final; dobles traiciones; pasado; tono adulto
**PASS**
Las tres legendarias se describen como 1.ª/2.ª/3.ª parte del Juramento de los Ojos Abiertos (`weapon.*.desc`); la Cuarta, Maren y el Rey Ciego aparecen en`abbess_lore`/`abbess_quest`/`abbess_reveal`/epílogos; ninguna línea pre-revelación afirma «Sela es la villana»;`abbess_reveal`y los epílogos la revelan; las opciones de Sela son cortas, serenas y de doble lectura; tono adulto sin humor de alivio.
2
Coherencia entre paquetes: nombres/términos, cronología (20 años desde Maren y el pozo; 10 desde la huida y el destierro de Ile), qué sabe cada NPC y cuándo, nada revelado antes de tiempo
**FAIL**
Nombres y cronología coherentes (veinte años / diez años / edades compatibles).**Falla por R-04:**`quest.mq_01_echo.desc`dice que el eco «se calla justo cuando pasas tú» y`dlg.elder.waiting.2`dice «tú lo haces callar», mientras`dlg.elder.intro.2`/`report.2`dicen que «late más deprisa» y «despierta contigo cerca». Menores: R-10 (`custodia`/`custodio`) y R-11 («en la misma semana»).
3
Coherencia con la mecánica jugable y el grafo: ramas alcanzables (rechazar Esquirla, pagar/negarse/no resolver`sq_01`, orden libre de`mq_03`/`mq_04`),`entry_rules`de Ile y Abadesa, sin nodos inalcanzables ni decisiones con <2 opciones
**FAIL**
Grafo y reglas: 36 nodos (10 decisión, 26 continuación), 0 inalcanzables, 0 ciclos, camino máximo 3 pasos, opciones visibles 2–3 en todos los estados, 0 colisiones; reglas nuevas de Ile y Abadesa coherentes con el orden de flags/quests.**Falla por R-01, R-02 y R-03:**`abbess_reveal`,`ending_shatter`y`ending_ash`dan por hecha la aceptación de la Esquirla y/o la entrada en el Libro cuando el jugador pudo rechazarla, negarse o dejar`sq_01`sin resolver.
4
Claves: duplicados entre paquetes, ausentes/sobrantes en CLAVES FINALES, claves protegidas, colisiones de ids
**PASS**
0 claves citadas ausentes y 0 sobrantes por paquete; 1 único solapamiento entre paquetes (`dlg.common.leave`, mismo valor «Marcharse» en 01 y 02); 0 conflictos de valor; 0 colisiones de ids de nodo; etiquetas de opción existentes, nombres de NPC,`shop.closed_night`,`ui.reason.not_enough_coins`,`dlg.common.farewell/leave`intactos; 0 cambios en claves de título/nombre/gate. Flag nuevo único`dlg.abbess_shard_given`documentado en 02. Las 7 claves nuevas de estas correcciones deben añadirse en FC-044.
5
Estilo y voces: es-ES, tuteo, tono, ritmo, páginas > ~55 palabras, frases repetidas, opciones de Sela
**FAIL**
Español de España y tuteo consistentes; voces diferenciadas; opciones de Sela correctas (`reveal_1/2/3`).**Falla por longitud:**7 páginas de diálogo superan 55 palabras (`abbess.reveal.2/3/4`73/75/72,`abbess.quest.2`63,`ile.final.2`59,`ord.toll.1`57,`basto.after_refuse.1`57) → R-01, R-06, R-07, R-08, R-09. Menores: R-12 (pista de Ile fuera de la ruta principal) y R-13 (frase «si el Rey Ciego aún respira…» repetida 3 veces seguidas). «Que el Sello te sea leve» entre Ordo y Basto se considera eco litúrgico intencionado y no se toca.
6
Epílogos: 50–90 palabras, segunda persona, rama correcta, revelación de Sela, autónomos
**FAIL**
Recuento 78/68/80 palabras (en rango), segunda persona, tono sentencioso, sin admiración, revelan a Sela y se sostienen solos; la lógica de rama (pagaste / te negaste / ni una cosa ni otra) es correcta.**Falla por R-02 y R-03:**`ending_shatter`y`ending_ash`afirman «y la Esquirla» cuando el jugador puede haberla rechazado.`ending_seal`es PASS sin cambios. Con las correcciones: 82/68/83 palabras.
## Resumen de la auditoría (qué se comprobó y cómo)
Estructura y datos: se extrajeron todos los bloques JSON de los tres borradores y se montaron en una copia temporal de schemas/ fuera del repositorio (/tmp/fc_audit/schemas), añadiendo el flag dlg.abbess_shard_given. check_schemas.py sobre la entrega tal cual: OK · 15 JSON válidos · 194 claves de texto cubiertas · 6 NPCs · 36 nodos (10 decisión, 26 continuación) · opciones por decisión: 2..3 · nodos con on_enter: 13 · portraits: 12 · errores: 0.
Tras aplicar las correcciones de este informe: OK · 15 JSON válidos · 201 claves de texto cubiertas · 6 NPCs · 36 nodos (10 decisión, 26 continuación) · opciones por decisión: 2..3 · nodos con on_enter: 13 · portraits: 12 · errores: 0; 0 páginas de diálogo por encima de 55 palabras; epílogos 82/68/83 palabras.
Claves: comparación automática de los 133 valores únicos de los tres paquetes contra locale.es.json y contra las claves citadas por nodos/opciones: 0 ausentes, 0 sobrantes, 0 conflictos, 0 colisiones de nodo; 66 claves existentes reescritas (todas dentro del alcance autorizado: dlg.* de diálogo, *.desc, ending.*.epilogue), 46 nuevas en los paquetes. Etiquetas y nombres protegidos sin cambios.
Ramas alcanzables comprobadas a mano sobre quests.json, conditions.json, endings.json, dialogue y gates.json: mq_05_done implica los tres jefes derrotados y las tres legendarias; la Esquirla (dlg.abbess_shard_given / crystal_shard_main) y el peaje (side.mill_deal, side.mill_refused, o ninguno) son independientes de mq_05_done; final_trigger no exige la Esquirla; el final ash equivale a «sin mill_deal ni mill_refused». Por tanto los textos de abbess_reveal y de los epílogos deben funcionar en las 3 ramas del peaje × 2 estados de la Esquirla.
Límites: verificación estática (esquemas, grafo, claves, recuentos). No se ha ejecutado el juego ni una prueba interactiva de diálogos; los recuentos usan separación por espacios. La prueba en juego y la revisión independiente quedan para FC-043/QA.
## Hallazgos priorizados
**Totales: 3 BLOQUEANTES · 6 IMPORTANTES · 4 MENORES (13 hallazgos).**
---

### R-01 · BLOQUEANTE ·`02-dialogos-alto-sello.md`· nodo`abbess_reveal`(claves`dlg.abbess.reveal.1`–`.4`y`text_pages`)
**Problema.**El nodo solo se alcanza con`main.mq_05_done == true`, pero el jugador pudo**rechazar la Esquirla**en`abbess_shard_lore`(el objetivo`talk`de`mq_05`avanza igualmente) y pudo`negarse a pagar o no resolver sq_01`. Aun así:
dlg.abbess.reveal.1 dice «tú bajas de la nave con la Esquirla que yo te di» (falso si la rechazó).
dlg.abbess.reveal.3 dice «me has dejado… entregarte la Esquirla del Sello» y «el Libro del Sello te tenía anotada antes de que nacieras: quien paga entra en la Iglesia, quien no paga queda fuera. Tú ya sabías por qué puerta entrar» (falso si se negó o si nunca resolvió el peaje).
Además`.2`,`.3`y`.4`tienen 73, 75 y 72 palabras (> 55).
**Corrección exacta.**Sustituir las 4 páginas por las 7 siguientes (se reescriben`.1`–`.4`y se añaden las nuevas`.5`,`.6`,`.7`: 50/36/42/46/46/40/32 palabras) y dejar este`text_pages`en`abbess_reveal`:
{
  "dlg.abbess.reveal.1": "El Rey Ciego ha muerto, y tú bajas de la nave viva y entera. No has venido a rezar. No has venido a liberar a nadie. Creí que eras la Cuarta que venía a renovar la vigilia... y no eres la cuarta vigilia, hija. Eres la que viene a cobrar.",
  "dlg.abbess.reveal.2": "Naciste en Vado Ceniza, de Maren, con la marca en la palma. Esta casa te crió como Cuarta y te enseñó el rito, el juramento, los nombres de los custodios y el manejo de la Esquirla.",
  "dlg.abbess.reveal.3": "Maren bajó al pozo por ti, para que no te tocara a ti; y tú has bajado a arrancarle el colmillo. El Centinela guardaba la veta y el Rey Ciego miraba el altar: los dos han caído para que llegues hasta aquí.",
  "dlg.abbess.reveal.4": "Al anciano le hiciste creer que saldabas su culpa; a la hermana Ile, que abrías el pozo por fe. A mí me has dejado criarte y ponerte delante la Esquirla del Sello, la misma con la que se firma cada vigilia y se rompe cada juramento.",
  "dlg.abbess.reveal.5": "Aunque la dejaras en su relicario, esta casa te puso el arma en el camino. Y la regla del Libro del Sello no la escribí yo: quien paga el peaje entra en la Iglesia; quien no paga se queda fuera. Tú la conocías mejor que nadie.",
  "dlg.abbess.reveal.6": "Sela no es tu nombre: es el que te dimos. No sé qué harás en el altar: romper el juramento u ocupar la silla de tu madre. Sé que no has dado un paso por nadie que no seas tú.",
  "dlg.abbess.reveal.7": "Esta casa te hizo el arma y te abrió el camino creyendo que te sacrificaba. Sube, pues. Y que la Madre juzgue lo que hagas con lo que todos te hemos dado."
}
`text_pages`resultante de`abbess_reveal`:
["dlg.abbess.reveal.1", "dlg.abbess.reveal.2", "dlg.abbess.reveal.3", "dlg.abbess.reveal.4", "dlg.abbess.reveal.5", "dlg.abbess.reveal.6", "dlg.abbess.reveal.7"]
Las opciones`dlg.abbess.opt.reveal_1/2/3`y el nodo`abbess_reveal_last`no cambian.
---

### R-02 · BLOQUEANTE ·`03-misiones-finales-objetos.md`·`ending.ending_shatter.epilogue`
**Problema.**La condición de`ending_shatter`(`side.mill_deal`+`boss.blind_king_defeated`+`main.mq_05_done`) no exige`crystal_shard_main`ni`dlg.abbess_shard_given`. La frase «Con las tres partes del Juramento de los Ojos Abiertos y la Esquirla lo rompiste desde dentro» es falsa si el jugador rechazó la Esquirla y aun así pagó el peaje y mató al Rey Ciego.
**Corrección exacta**(82 palabras; solo cambia la cláusula de la Esquirla y «lo rompiste» → «rompiste la vigilia»):
{
  "ending.ending_shatter.epilogue": "Pagaste el peaje. Las 150 monedas compraron tu línea en el Libro del Sello y tu entrada en la Iglesia. Con las tres partes del Juramento de los Ojos Abiertos, y la Esquirla si la aceptaste, rompiste la vigilia desde dentro. El Rey Ciego cerró por fin los ojos. La Madre recuerda tu nombre, y después empieza a recordar los de todos: el mundo se cristaliza con Sela a la cabeza. No habías venido a salvar a nadie; habías venido a heredar."
}
---

### R-03 · BLOQUEANTE ·`03-misiones-finales-objetos.md`·`ending.ending_ash.epilogue`
**Problema.**`ending_ash`se dispara con`main.mq_05_done`sin`side.mill_deal`ni`side.mill_refused`; el jugador también pudo rechazar la Esquirla. «Con las tres partes del Juramento de los Ojos Abiertos y la Esquirla, el altar no reconoce a nadie» da por hecha la posesión de la Esquirla.
**Corrección exacta**(83 palabras):
{
  "ending.ending_ash.epilogue": "No pagaste ni te negaste. Sin línea en el Libro del Sello ni pacto en la Sima, Sela, que vino a cobrar, no tiene casa a la que volver. Con las tres partes del Juramento de los Ojos Abiertos, y la Esquirla si la aceptaste, el altar no reconoce a nadie. El cristal queda sin dueño. Vado Ceniza y Alto Sello se reparten la culpa como se repartieron siempre las monedas y las hijas, y de la Cuarta no queda ni el nombre."
}
`ending.ending_seal.epilogue`(68 palabras) no menciona la Esquirla y se mantiene tal cual.
---

### R-04 · IMPORTANTE ·`03-misiones-finales-objetos.md`y`01-dialogos-vado.md`·`quest.mq_01_echo.desc`y`dlg.elder.waiting.2`
**Problema.**Contradicción sobre el eco.`quest.mq_01_echo.desc`cierra con «Si el eco se calla justo cuando pasas tú, no preguntes por qué» y`dlg.elder.waiting.2`dice «Yo oigo el eco; tú lo haces callar. Cada vez que pisas los Prados, la tierra respira más hondo» (contradicción interna y con la frase siguiente). En cambio`dlg.elder.intro.2`(«desde que tú pisaste el pueblo late más deprisa») y`dlg.elder.report.2`(«Ahora despierta contigo cerca, más fuerte que ayer, más fuerte que cuando llegaste») describen un eco que**crece**con Sela, coherente con la biblia («el eco crece»). Se unifica a favor de «crece»: se cambia una clave de 03 y una frase de 01.
**Corrección exacta:**
{
  "quest.mq_01_echo.desc": "El anciano de Vado Ceniza oye algo bajo el maizal y quiere probar a la forastera antes de decir lo que sabe. Algo que llevaba años callado se mueve bajo los Prados de Ceniza; los Brutos de ceniza salen al atardecer. Si el eco late más deprisa justo cuando pasas tú, no preguntes por qué.",
  "dlg.elder.waiting.2": "No me mires así. Yo oigo el eco; tú lo despiertas. Cada vez que pisas los Prados, la tierra respira más hondo, como si te reconociera. No sé si eso es bendición o deuda, y a estas alturas no quiero saberlo."
}
---

### R-05 · IMPORTANTE ·`01-dialogos-vado.md`·`dlg.elder.after_quest.2`(nodo`elder_after_quest`)
**Problema.**La primera regla de entrada del Anciano es`main.mq_01_done → elder_after_quest`y no cambia después. El texto nuevo de`after_quest.2`ordena «La llave de cuarzo la escondí en el cofre del molino… Habla con la hermana Ile», de modo que al volver a hablar con él tras abrir el pozo (`mq_02_done`) o al final de la partida sigue mandando buscar una llave ya usada y hablar con Ile como si nada. Se reescribe para que sea verdadero antes y después de`mq_02_sealed_well`, conservando la localización de la llave y el aviso sobre la fe de Ile.
**Corrección exacta**(50 palabras):
{
  "dlg.elder.after_quest.2": "La llave de cuarzo la escondí en el cofre del molino. No fue para guardarla de la Iglesia; fue para no tenerla en casa. Si el pozo ya está abierto, ya sabes lo que hay debajo; si no, habla con Ile, y que su fe no te cueste la vida."
}
---

### R-06 · IMPORTANTE ·`02-dialogos-alto-sello.md`·`dlg.abbess.quest.2`(nodo`abbess_quest`, 63 palabras)
**Problema.**La página`dlg.abbess.quest.2`tiene 63 palabras (> 55). Se divide en dos claves; se conserva el número`.2`para la primera mitad y se añade`dlg.abbess.quest.5`(32/31 palabras) para no renumerar`.3`ni`.4`.
**Corrección exacta:**
{
  "dlg.abbess.quest.2": "El juramento se sostiene en tres custodios que no cierran los ojos: el que guarda la veta, la que cría lo que hay en la Sima y el que mira el altar.",
  "dlg.abbess.quest.5": "Cuando uno flaquea, se le releva. La Nodriza ya no puede sola con lo que hay en el fondo, y por eso la Cuarta ocupa su silla. Esa es la renovación."
}
`text_pages`resultante de`abbess_quest`(orden exacto):
["dlg.abbess.quest.1", "dlg.abbess.quest.2", "dlg.abbess.quest.5", "dlg.abbess.quest.3", "dlg.abbess.quest.4"]
---

### R-07 · IMPORTANTE ·`01-dialogos-vado.md`·`dlg.ile.final.2`(nodo`ile_final`, 59 palabras)
**Problema.**`dlg.ile.final.2`tiene 59 palabras (> 55). Se divide en`.2`(28) y la nueva`dlg.ile.final.3`(31), sin cambiar el contenido.
**Corrección exacta:**
{
  "dlg.ile.final.2": "Tu madre tenía un nombre antes de ser la Nodriza, y el hombre que guardaba el alba también; tú no preguntaste ninguno. No espero que reces por ella.",
  "dlg.ile.final.3": "Yo llevo diez años velando este pozo como penitencia por no haberte retenido. Vuelve a Alto Sello. Ya sabes qué altar te espera. Y que la Madre te reciba como mereces."
}
`text_pages`resultante de`ile_final`(orden exacto):
["dlg.ile.final.1", "dlg.ile.final.2", "dlg.ile.final.3"]
---

### R-08 · IMPORTANTE ·`01-dialogos-vado.md`·`dlg.ord.toll.1`(nodo`ord_toll`, 57 palabras)
**Problema.**`dlg.ord.toll.1`tiene 57 palabras (> 55). Se divide en`.1`(43) y la nueva`dlg.ord.toll.2`(14).
**Corrección exacta:**
{
  "dlg.ord.toll.1": "El molino de Basto debe 150 monedas a la Iglesia, y yo no cobro en harina. La regla está en el Libro del Sello y no la escribí yo: quien paga el peaje, entra en la Iglesia; quien se niega, se queda fuera.",
  "dlg.ord.toll.2": "No es caridad, forastera; es una línea con tu nombre al lado. Tú decides."
}
`text_pages`resultante de`ord_toll`:
["dlg.ord.toll.1", "dlg.ord.toll.2"]
---

### R-09 · IMPORTANTE ·`01-dialogos-vado.md`·`dlg.basto.after_refuse.1`(nodo`basto_after_refuse`, 57 palabras)
**Problema.**`dlg.basto.after_refuse.1`tiene 57 palabras (> 55). Se divide en`.1`(40) y la nueva`dlg.basto.after_refuse.2`(17).
**Corrección exacta:**
{
  "dlg.basto.after_refuse.1": "Ordo se fue con las manos vacías y el molino todavía respira. Gracias. No sé qué le habrás dicho en la plaza, pero la Iglesia apunta igual al que paga y al que no; solo cambia la página del Libro.",
  "dlg.basto.after_refuse.2": "Tú ya no estás dentro de sus puertas. Que el Sello te sea leve, si puede serlo."
}
`text_pages`resultante de`basto_after_refuse`:
["dlg.basto.after_refuse.1", "dlg.basto.after_refuse.2"]
---

### R-10 · MENOR ·`03-misiones-finales-objetos.md`·`quest.mq_03_into_the_pit.desc`
**Problema.**«no es una bestia, sino una custodia»: la biblia llama**custodios**a los tres; «custodia» en un texto con iglesia se lee como el objeto litúrgico. Además «parece conocer el camino mejor de lo que dice» deja «dice» sin referente (Sela no ha dicho nada sobre el camino). Se propone «una custodio» y «mejor de lo que debería» (52 palabras).
**Corrección exacta:**
{
  "quest.mq_03_into_the_pit.desc": "La Sima de Cuarzo se abre bajo el pozo. En el fondo, la Nodriza cría lo que la Madre suelta: no es una bestia, sino una custodio que lleva veinte años esperando. Desciende y arráncale el colmillo. Sela no pregunta cómo se llega; parece conocer el camino mejor de lo que debería."
}
---

### R-11 · MENOR ·`01-dialogos-vado.md`·`dlg.ile.both_done.1`
**Problema.**«Las dos en la misma semana» da por hecho un intervalo de tiempo que el juego no garantiza: con ciclo día/noche y posada el jugador puede tardar lo que quiera entre`mq_03`y`mq_04`, en cualquier orden. Se sustituye por una fórmula independiente del tiempo transcurrido (33 palabras).
**Corrección exacta:**
{
  "dlg.ile.both_done.1": "La Sima y la Vega. Las dos, una detrás de otra. La mujer del fondo, el hombre que guardaba el alba. Estás haciendo un inventario, forastera, y no es el de una peregrina."
}
---

### R-12 · MENOR (recomendación editorial) ·`01-dialogos-vado.md`·`dlg.ile.waiting.1`(compartida por`ile_waiting_info`e`ile_waiting_key`)
**Problema.**La pista de Ile de la biblia §10 («las marcadas que vuelven no traen buenas noticias») está en`dlg.ile.intro.2`, pero`ile_intro`solo se muestra si el jugador habla con Ile**antes**de completar`mq_01`. En cuanto`main.mq_01_done`se cumple,`mq_02_sealed_well`arranca en etapa 1 y la primera conversación entra por`ile_waiting_info`→`dlg.ile.waiting.1`. Un jugador que siga la misión principal puede no oír nunca la pista. Se propone añadirla a`dlg.ile.waiting.1`(compartida por las dos esperas; 48 palabras, sigue ≤ 55) para que quede en la ruta principal.
**Corrección exacta:**
{
  "dlg.ile.waiting.1": "El sello sigue intacto, y no aguantará mucho el ritmo del eco. Las marcadas que vuelven no traen buenas noticias, forastera. Si el anciano te habló del cofre del molino, tráeme la llave de cuarzo. Sin ella no abro el pozo ni aunque me lo pidas de rodillas."
}
---

### R-13 · MENOR (recomendación editorial) ·`02-dialogos-alto-sello.md`·`dlg.abbess.ready.1`(nodo`abbess_ready`)
**Problema.**Si el jugador acepta la Esquirla, oye la instrucción larga «El altar está arriba, en la nave vieja; si el Rey Ciego aún respira, no toques el cristal hasta que deje de hacerlo» en`dlg.abbess.quest.4`, en`dlg.abbess.relic.1`(versión corta) y, al volver a hablarle, otra vez literal en`dlg.abbess.ready.1`. Se varía solo`ready.1`(29 palabras) conservando la información.
**Corrección exacta:**
{
  "dlg.abbess.ready.1": "Ya llevas la Esquirla del Sello. El altar te espera arriba, en la nave vieja, y el Rey Ciego sigue en pie: no toques el cristal hasta que caiga."
}
---

## Correcciones obligatorias para la integración
FC-044 debe aplicar sí o sí**R-01 a R-09**(3 bloqueantes + 6 importantes):
R-01 — npc_abbess_alto.abbess_reveal: reescribir las 7 páginas dlg.abbess.reveal.1–.7 (nuevas .5, .6, .7) y fijar text_pages con las 7 claves en orden.
R-02 — ending.ending_shatter.epilogue: texto sustituto de R-02 (82 palabras).
R-03 — ending.ending_ash.epilogue: texto sustituto de R-03 (83 palabras).
R-04 — quest.mq_01_echo.desc y dlg.elder.waiting.2: unificar el eco a «crece / despierta contigo».
R-05 — dlg.elder.after_quest.2: texto válido antes y después de abrir el pozo.
R-06 — npc_abbess_alto.abbess_quest: dividir dlg.abbess.quest.2 + nueva dlg.abbess.quest.5; text_pages = ["dlg.abbess.quest.1","dlg.abbess.quest.2","dlg.abbess.quest.5","dlg.abbess.quest.3","dlg.abbess.quest.4"].
R-07 — npc_ile.ile_final: dividir dlg.ile.final.2 + nueva dlg.ile.final.3; text_pages = ["dlg.ile.final.1","dlg.ile.final.2","dlg.ile.final.3"].
R-08 — npc_collector_ord.ord_toll: dividir dlg.ord.toll.1 + nueva dlg.ord.toll.2; text_pages = ["dlg.ord.toll.1","dlg.ord.toll.2"].
R-09 — npc_miller_basto.basto_after_refuse: dividir dlg.basto.after_refuse.1 + nueva dlg.basto.after_refuse.2; text_pages = ["dlg.basto.after_refuse.1","dlg.basto.after_refuse.2"].
Recordatorios para FC-044:
Declarar en flags.json el flag dlg.abbess_shard_given (bool, default false, written_by: ["dialogue:npc_abbess_alto"]), ya especificado en FC-040.
Añadir a locale.es.json las 7 claves nuevas de estas correcciones: dlg.abbess.reveal.5, dlg.abbess.reveal.6, dlg.abbess.reveal.7, dlg.abbess.quest.5, dlg.ile.final.3, dlg.ord.toll.2, dlg.basto.after_refuse.2; y sustituir las 17 claves existentes listadas en R-01 a R-13.
No tocar condiciones de quests/finales, recompensas, flags existentes, prioridades ni el resto de CLAVES FINALES de los tres paquetes (validados sin errores).
Opcionales (no obligatorias): R-10, R-11, R-12 y R-13. Si se aplican, actualizar también su text_pages (R-11/R-12/R-13 no lo cambian; R-10 es descripción de quest) y añadir las claves nuevas correspondientes.
### Bloque consolidado de claves (sustitutas y nuevas)
{
  "dlg.elder.waiting.2": "No me mires así. Yo oigo el eco; tú lo despiertas. Cada vez que pisas los Prados, la tierra respira más hondo, como si te reconociera. No sé si eso es bendición o deuda, y a estas alturas no quiero saberlo.",
  "dlg.elder.after_quest.2": "La llave de cuarzo la escondí en el cofre del molino. No fue para guardarla de la Iglesia; fue para no tenerla en casa. Si el pozo ya está abierto, ya sabes lo que hay debajo; si no, habla con Ile, y que su fe no te cueste la vida.",
  "dlg.ile.final.2": "Tu madre tenía un nombre antes de ser la Nodriza, y el hombre que guardaba el alba también; tú no preguntaste ninguno. No espero que reces por ella.",
  "dlg.ile.final.3": "Yo llevo diez años velando este pozo como penitencia por no haberte retenido. Vuelve a Alto Sello. Ya sabes qué altar te espera. Y que la Madre te reciba como mereces.",
  "dlg.ile.both_done.1": "La Sima y la Vega. Las dos, una detrás de otra. La mujer del fondo, el hombre que guardaba el alba. Estás haciendo un inventario, forastera, y no es el de una peregrina.",
  "dlg.ile.waiting.1": "El sello sigue intacto, y no aguantará mucho el ritmo del eco. Las marcadas que vuelven no traen buenas noticias, forastera. Si el anciano te habló del cofre del molino, tráeme la llave de cuarzo. Sin ella no abro el pozo ni aunque me lo pidas de rodillas.",
  "dlg.ord.toll.1": "El molino de Basto debe 150 monedas a la Iglesia, y yo no cobro en harina. La regla está en el Libro del Sello y no la escribí yo: quien paga el peaje, entra en la Iglesia; quien se niega, se queda fuera.",
  "dlg.ord.toll.2": "No es caridad, forastera; es una línea con tu nombre al lado. Tú decides.",
  "dlg.basto.after_refuse.1": "Ordo se fue con las manos vacías y el molino todavía respira. Gracias. No sé qué le habrás dicho en la plaza, pero la Iglesia apunta igual al que paga y al que no; solo cambia la página del Libro.",
  "dlg.basto.after_refuse.2": "Tú ya no estás dentro de sus puertas. Que el Sello te sea leve, si puede serlo.",
  "dlg.abbess.quest.2": "El juramento se sostiene en tres custodios que no cierran los ojos: el que guarda la veta, la que cría lo que hay en la Sima y el que mira el altar.",
  "dlg.abbess.quest.5": "Cuando uno flaquea, se le releva. La Nodriza ya no puede sola con lo que hay en el fondo, y por eso la Cuarta ocupa su silla. Esa es la renovación.",
  "dlg.abbess.reveal.1": "El Rey Ciego ha muerto, y tú bajas de la nave viva y entera. No has venido a rezar. No has venido a liberar a nadie. Creí que eras la Cuarta que venía a renovar la vigilia... y no eres la cuarta vigilia, hija. Eres la que viene a cobrar.",
  "dlg.abbess.reveal.2": "Naciste en Vado Ceniza, de Maren, con la marca en la palma. Esta casa te crió como Cuarta y te enseñó el rito, el juramento, los nombres de los custodios y el manejo de la Esquirla.",
  "dlg.abbess.reveal.3": "Maren bajó al pozo por ti, para que no te tocara a ti; y tú has bajado a arrancarle el colmillo. El Centinela guardaba la veta y el Rey Ciego miraba el altar: los dos han caído para que llegues hasta aquí.",
  "dlg.abbess.reveal.4": "Al anciano le hiciste creer que saldabas su culpa; a la hermana Ile, que abrías el pozo por fe. A mí me has dejado criarte y ponerte delante la Esquirla del Sello, la misma con la que se firma cada vigilia y se rompe cada juramento.",
  "dlg.abbess.reveal.5": "Aunque la dejaras en su relicario, esta casa te puso el arma en el camino. Y la regla del Libro del Sello no la escribí yo: quien paga el peaje entra en la Iglesia; quien no paga se queda fuera. Tú la conocías mejor que nadie.",
  "dlg.abbess.reveal.6": "Sela no es tu nombre: es el que te dimos. No sé qué harás en el altar: romper el juramento u ocupar la silla de tu madre. Sé que no has dado un paso por nadie que no seas tú.",
  "dlg.abbess.reveal.7": "Esta casa te hizo el arma y te abrió el camino creyendo que te sacrificaba. Sube, pues. Y que la Madre juzgue lo que hagas con
lo que todos te hemos dado.",
  "dlg.abbess.ready.1": "Ya llevas la Esquirla del Sello. El altar te espera arriba, en la nave vieja, y el Rey Ciego sigue en pie: no toques el cristal hasta que caiga.",
  "quest.mq_01_echo.desc": "El anciano de Vado Ceniza oye algo bajo el maizal y quiere probar a la forastera antes de decir lo que sabe. Algo que llevaba años callado se mueve bajo los Prados de Ceniza; los Brutos de ceniza salen al atardecer. Si el eco late más deprisa justo cuando pasas tú, no preguntes por qué.",
  "quest.mq_03_into_the_pit.desc": "La Sima de Cuarzo se abre bajo el pozo. En el fondo, la Nodriza cría lo que la Madre suelta: no es una bestia, sino una custodio que lleva veinte años esperando. Desciende y arráncale el colmillo. Sela no pregunta cómo se llega; parece conocer el camino mejor de lo que debería.",
  "ending.ending_shatter.epilogue": "Pagaste el peaje. Las 150 monedas compraron tu línea en el Libro del Sello y tu entrada en la Iglesia. Con las tres partes del Juramento de los Ojos Abiertos, y la Esquirla si la aceptaste, rompiste la vigilia desde dentro. El Rey Ciego cerró por fin los ojos. La Madre recuerda tu nombre, y después empieza a recordar los de todos: el mundo se cristaliza con Sela a la cabeza. No habías venido a salvar a nadie; habías venido a heredar.",
  "ending.ending_ash.epilogue": "No pagaste ni te negaste. Sin línea en el Libro del Sello ni pacto en la Sima, Sela, que vino a cobrar, no tiene casa a la que volver. Con las tres partes del Juramento de los Ojos Abiertos, y la Esquirla si la aceptaste, el altar no reconoce a nadie. El cristal queda sin dueño. Vado Ceniza y Alto Sello se reparten la culpa como se repartieron siempre las monedas y las hijas, y de la Cuarta no queda ni el nombre."
}
### Cambios de`text_pages`en nodos (referencia con puntos)
{
  "npc_ile.ile_final.text_pages": ["dlg.ile.final.1", "dlg.ile.final.2", "dlg.ile.final.3"],
  "npc_collector_ord.ord_toll.text_pages": ["dlg.ord.toll.1", "dlg.ord.toll.2"],
  "npc_miller_basto.basto_after_refuse.text_pages": ["dlg.basto.after_refuse.1", "dlg.basto.after_refuse.2"],
  "npc_abbess_alto.abbess_quest.text_pages": ["dlg.abbess.quest.1", "dlg.abbess.quest.2", "dlg.abbess.quest.5", "dlg.abbess.quest.3", "dlg.abbess.quest.4"],
  "npc_abbess_alto.abbess_reveal.text_pages": ["dlg.abbess.reveal.1", "dlg.abbess.reveal.2", "dlg.abbess.reveal.3", "dlg.abbess.reveal.4", "dlg.abbess.reveal.5", "dlg.abbess.reveal.6", "dlg.abbess.reveal.7"]
}
## Notas para integración / QA (fuera de los tres paquetes)
systems/09-dialogo-memoria.md queda desactualizado respecto a los cambios autorizados por la biblia §9: su tabla y su AC-12 esperan mara_shop con 2 opciones («Ver tienda» y «Despedirse»), pero FC-039 añade la tercera «¿De dónde sale todo esto?» (3 opciones, válido en 2–3); también describe los nodos antiguos de Ile y de la Abadesa. No es un fallo de guion, pero conviene que quien corresponda actualice esa ficha o que QA no marque el AC-12 al pie de la letra.
give_item con pila llena: FC-040 usa give_item en abbess_quest y abbess_shard_lore; crystal_shard_main es reliquia única (No se vende ni se consume), así que no hay riesgo real de duplicado. check_schemas.py acepta la forma { "item": "crystal_shard_main", "qty": 1 }.
Límite de la revisión: auditoría estática de textos, grafo, claves y recuentos; no sustituye a la prueba en juego (rutas «rechazar Esquirla → altar», «no resolver sq_01 → ash», «orden mq_04→mq_03» y revisión independiente de FC-043).