FC-044 · Integración del guion aprobado en schemas y locale
Ticket: FC-044 — «Integrar guion aprobado en schemas y locale (datos y textos)»
Owner: @studio-design-4 (narrative-designer / editor de datos)
Fecha: 19/12/2026
Fuente de verdad: 00-biblia-narrativa.md; paquetes 01–03; correcciones 04-revision-continuidad.md; QA 05-qa-guion.md; enmiendas y decisiones del orquestador (A–E), que prevalecen sobre 04/05 donde difieran.
Presupuesto: 0 EUR externos · Coste real: N/D
## 1 · Archivos modificados
| Ruta | Cambio |
| --- | --- |
| `docs/projects/finalcristal/schemas/dialogues.json` | Sustituidos los 6 NPCs (`npc_elder_vado`,`npc_ile`,`npc_miller_basto`,`npc_collector_ord`,`npc_merchant_mara`,`npc_abbess_alto`) con los grafos de 01 y 02 más enmiendas A, B y D. |
| `docs/projects/finalcristal/schemas/flags.json` | Añadido`dlg.abbess_shard_given`(`bool`, default`false`,`written_by: ["dialogue:npc_abbess_alto"]`). |
| `docs/projects/finalcristal/schemas/locale.es.json` | Aplicadas las tres tablas`CLAVES FINALES`(01/02/03) sobre el locale existente y las correcciones/enmiendas A–E. |
| `locales/locale.es.json` | Copia idéntica del locale de`docs`(ver`diff -q`). |
| `docs/projects/finalcristal/schemas/README.md` | Actualizada únicamente la línea de salida real de`check_schemas.py`(antes 148 claves / 24 nodos). |
| `docs/projects/finalcristal/narrative/06-integracion.md` | Este informe. |

Ruta
Cambio
`docs/projects/finalcristal/schemas/dialogues.json`
Sustituidos los 6 NPCs (`npc_elder_vado`,`npc_ile`,`npc_miller_basto`,`npc_collector_ord`,`npc_merchant_mara`,`npc_abbess_alto`) con los grafos de 01 y 02 más enmiendas A, B y D.
`docs/projects/finalcristal/schemas/flags.json`
Añadido`dlg.abbess_shard_given`(`bool`, default`false`,`written_by: ["dialogue:npc_abbess_alto"]`).
`docs/projects/finalcristal/schemas/locale.es.json`
Aplicadas las tres tablas`CLAVES FINALES`(01/02/03) sobre el locale existente y las correcciones/enmiendas A–E.
`locales/locale.es.json`
Copia idéntica del locale de`docs`(ver`diff -q`).
`docs/projects/finalcristal/schemas/README.md`
Actualizada únicamente la línea de salida real de`check_schemas.py`(antes 148 claves / 24 nodos).
`docs/projects/finalcristal/narrative/06-integracion.md`
Este informe.
No se ha tocado ningún otro archivo: ni`data/`, ni`scripts/`, ni`tests/`, ni`.opencode/`, ni los borradores`01`–`05`, ni los demás JSON de dominio (`quests`,`endings`,`items`,`weapons`,`spells`,`statuses`,`enemies`,`shops`,`characters`,`gates`,`conditions`,`save`), ni`state.json`/`BOARD.md`/`LOG.md`a mano. Sin commits.
## 2 · Resumen de correcciones aplicadas
Tablas CLAVES FINALES: volcadas las de 01 (5 NPCs de Vado), 02 (Abadesa) y 03 (6 quests, 3 epílogos, 13 items, 5 armas, 8 hechizos, 6 estados). Solapamiento dlg.common.leave = "Marcharse" idéntico en 01/02 aplicado una vez.
Enmienda A · R-01 + FB-01 + FB-02 + FI-01 + FI-02: abbess_reveal reescrito con las 7 páginas exactas (dlg.abbess.reveal.1–.7, incluida la huida/regreso en .2, la firma de la entrega de Maren en .4 y la regla del Libro sin presuponer el peaje en .5) y text_pages = las 7 claves en orden. La revelación ya no presupone la Esquirla aceptada ni la entrada en el Libro.
Enmienda B · R-06 + FM-03: dlg.abbess.quest.2 dividida (nueva dlg.abbess.quest.5), dlg.abbess.quest.3 ajustada a «Ahora te toca a ti» y la Abadesa reconoce «La Nodriza ha caído»; text_pages de abbess_quest = quest.1, quest.2, quest.5, quest.3, quest.4.
Enmienda C · R-10: quest.mq_03_into_the_pit.desc con la redacción mejorada («una guardiana», «mejor de lo que debería»).
Enmienda D · memoria de Ordo (FM-02): npc_collector_ord.entry_rules en orden basto_after_deal → ord_after_deal, basto_after_refuse → ord_after_refuse, ord_toll_pending → ord_toll, reserva ord_idle; nodos nuevos ord_after_deal (ord_neutral) y ord_after_refuse (ord_angry) y claves dlg.ord.after_deal.1 / dlg.ord.after_refuse.1.
Enmienda E (tal cual 04): R-02 ending.ending_shatter.epilogue (82 palabras); R-03 ending.ending_ash.epilogue (83 palabras); R-04 quest.mq_01_echo.desc y dlg.elder.waiting.2 unificados a «crece/despierta»; R-05 dlg.elder.after_quest.2; R-07 dlg.ile.final.2 + nueva .3 y text_pages de ile_final; R-08 dlg.ord.toll.1 + nueva .2 y text_pages de ord_toll; R-09 dlg.basto.after_refuse.1 + nueva .2 y text_pages de basto_after_refuse; R-11 dlg.ile.both_done.1; R-12 dlg.ile.waiting.1; R-13 dlg.abbess.ready.1. ending.ending_seal.epilogue queda como en 03 (68 palabras).
Flag nuevo: dlg.abbess_shard_given declarado en flags.json según 02; escrito en on_enter de abbess_relic y leído en la regla de entrada 2 de npc_abbess_alto.
## 3 · Verificación ejecutada
### 3.1`check_schemas.py`
Comando:`python3 docs/projects/finalcristal/schemas/check_schemas.py`→ código de salida 0.
OK · 15 JSON válidos · 203 claves de texto cubiertas · 6 NPCs · 38 nodos (10 decisión, 28 continuación) · opciones por decisión: 2..3 · nodos con on_enter: 13 · portraits: 12 (abbess_neutral, basto_bitter, basto_grateful, basto_neutral, elder_neutral, elder_tense, ile_after, ile_neutral, ile_tense, mara_neutral, ord_angry, ord_neutral) · errores: 0
### 3.2 Sincronización docs/locales
Comando:`diff -q docs/projects/finalcristal/schemas/locale.es.json locales/locale.es.json`→ sin salida, código de salida 0 (archivos idénticos).
### 3.3 Tablero
Comando:`python3 tools/studio_board.py validate`→ código de salida 0.
OK · 56 tickets · documentación y tablero consistentes
### 3.4 Recuentos
NPCs: 6. Nodos: 38 (10 de decisión, 28 de continuación). Reparto: Anciano 4, Ile 9, Basto 6, Ordo 6, Mara 3, Abadesa 10.
Nodos de decisión (10): elder_intro, ile_intro, ile_waiting_key, basto_offer, ord_toll, mara_shop, abbess_main, abbess_quest, abbess_shard_lore, abbess_reveal.
Nodos con on_enter: 13. Retratos: 12 (los documentados).
Claves de locale: 203 (antes 148): 55 nuevas (46 de las tablas de 01/02/03 + 7 de las correcciones R-01..R-13 + 2 de la enmienda D), 66 reescritas, 0 eliminadas. 203 referencias de datos ⇄ 203 claves.
Flags: 17 entradas (16 previas + dlg.abbess_shard_given).
Páginas de diálogo: 73 claves de text_pages referenciadas por los nodos.
### 3.5 Comprobaciones 5(a)–(e)
(a) Etiquetas de opciones protegidas: 13/13 idénticas a las originales (Lo comprobaré, Me voy, Marcharse, Despedirse, Ver tienda, ¿Qué es el sello?, Entregar la llave de cuarzo, Todavía no, Lo arreglo, No es mi problema, Pagar el peaje (150 monedas), No vas a cobrar nada, ¿Qué es el Rey Ciego?).
(b) Títulos/nombres y campos mecánicos: los 12 JSON de dominio no tocados verificados por SHA-256 contra su estado previo (quests, endings, items, weapons, spells, statuses, enemies, shops, characters, gates, conditions, save: todos OK). En locale.es.json, únicamente cambian/añaden claves dlg.*, quest.*.desc, ending.*.epilogue, item/weapon/spell/status.*.desc; todas las claves *.name, títulos, ramas, gates, tiendas, enemigos, zona y UI quedan idénticas. En dialogues.json se conservan efectos, condiciones, visible_when_locked, locked_text_id, on_enter, retratos y destinos de los nodos/opciones preexistentes; los únicos cambios de estructura son los previstos por 01/02/enmienda D (nuevos nodos y opciones, y abbess_quest que pasa de continuación a decisión según 02).
(c) Claves: 203 referencias, 203 claves, 0 ausentes y 0 sobrantes (confirmado por check_schemas.py y por comprobación independiente).
(d) Epílogos (50–90 palabras): ending_shatter 82, ending_seal 68, ending_ash 83 → todos en rango (82/68/83).
(e) Longitud de páginas (≤ 55 palabras): 73 páginas de diálogo, 0 superan 55; máximo 54 palabras (dlg.ile.final.1). Las 7 páginas de abbess_reveal miden 51/51/42/53/46/40/32 palabras.
## 4 · Pendientes y límites
Documentación desactualizada: sincronizar systems/09-dialogo-memoria.md (menciona mara_shop con 2 opciones cuando ahora tiene 3, abbess_quest como continuación cuando ahora es decisión con Esquirla, y no refleja los nodos nuevos de Ile, Ordo ni el flag dlg.abbess_shard_given; revisar también su AC-12). No se tocó por estar fuera de la reserva de escritura.
No probado en tiempo de ejecución: no se ejecutó Godot ni una partida interactiva; la verificación es estática (esquemas, grafo, claves y recuentos por espacios). Queda para QA/playtest.
data/ intacto: no se ha sincronizado res://data/ ni se ha tocado; los tests de H1 que esperan data/ sin dominios no se ven afectados.