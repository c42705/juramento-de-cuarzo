07 · QA final de integración narrativa — FinalCristal (FC-045)
Ticket: FC-045 — «QA final de integración narrativa: validación y revisión»
Owner: @studio-qa-5 — perfil qa-lead / regression-tester
Fecha: 19/12/2026
Intento: 1/2 · Presupuesto: 0 EUR externos · Coste real: N/D
Alcance: verificación independiente de la integración narrativa de FC-044 (docs/projects/finalcristal/schemas/ y locales/locale.es.json) y revisión independiente de FC-052 (tests/data/, tests/l10n/run.gd) contra 00-biblia-narrativa.md, 04-revision-continuidad.md y 05-qa-guion.md.
Ruta reservada y editada: solo este archivo (docs/projects/finalcristal/narrative/07-qa-final.md). No se editaron datos integrados, locales/, tests, state.json/BOARD.md/LOG.md ni otros documentos. Sin commits. No se ejecuta accept/reject sobre FC-044 (ya DONE por el orquestador). Sí se aplica accept a FC-052 en REVIEW.
## 1 · Comandos ejecutados y salida real
Entorno: Godot`v4.8.stable.official.6b1d9928d`, Linux, fecha 19/12/2026.
### 1.1 Validación de esquemas
$ python3 docs/projects/finalcristal/schemas/check_schemas.py
OK · 15 JSON válidos · 203 claves de texto cubiertas · 6 NPCs · 38 nodos (10 decisión, 28 continuación) · opciones por decisión: 2..3 · nodos con on_enter: 13 · portraits: 12 (abbess_neutral, basto_bitter, basto_grateful, basto_neutral, elder_neutral, elder_tense, ile_after, ile_neutral, ile_tense, mara_neutral, ord_angry, ord_neutral) · errores: 0
# EXIT=0
### 1.2 Sincronía de locales y fixtures
$ diff -q docs/projects/finalcristal/schemas/locale.es.json locales/locale.es.json
# sin salida · EXIT=0 (idénticos)

$ diff -rq docs/projects/finalcristal/schemas tests/data/fixtures/valid
Only in docs/projects/finalcristal/schemas: check_schemas.py
Only in docs/projects/finalcristal/schemas: README.md
# EXIT=1 · los 15 JSON de dominio son idénticos (solo sobran los 2 archivos no-dato en docs)
Comprobación adicional archivo a archivo: los 15 JSON de dominio coinciden (`diff -q`sin diferencias en todos); no hay ningún`DIFF`de fixture.
### 1.3 Tests del motor (Godot headless)
$ godot --headless --path . --script res://tests/data/run.gd
Godot Engine v4.8.stable.official.6b1d9928d - https://godotengine.org

== FC-013 · suite de capa de datos externos ==
[1] dataset válido por dominio (fixtures = ejemplos de docs/projects/finalcristal/schemas)
  ok   data_loaded se emitió una vez al cargar
  ok   dataset válido carga con 0 errores (reales: 0)
  ok   se cargan los 15 dominios esperados: ["characters", "conditions", "dialogues", "endings", "enemies", "flags", "gates", "items", "locale", "quests", "save", "shops", "spells", "statuses", "weapons"]
  ok   dominio 'flags' con 17 entradas (reales 17)
  ok   get_entry('dialogues', 'npc_ile') devuelve la entrada
  ok   flags/dlg.abbess_shard_given existe como bool con default false
  ok   dialogues/npc_ile tiene 8 reglas de entrada y 9 nodos
  ok   los 6 NPCs de dialogues suman 38 nodos (reales 38)
  ok   locale/es tiene 203 claves de texto
  ... (resto de la suite: 275 comprobaciones, 54 casos inválidos rechazados)
PASS · FC-013 · 275/275 comprobaciones · 15 dominios válidos · 54 casos inválidos rechazados
# EXIT=0
La suite incluye la validación semántica del dataset nuevo por el motor (`dataset válido carga con 0 errores (reales: 0)`) y 54/54 casos inválidos rechazados (la validación no está relajada).
$ godot --headless --path . --script res://tests/l10n/run.gd
Godot Engine v4.8.stable.official.6b1d9928d - https://godotengine.org

== FC-016 · suite de localización auto-descubierta ==
[1] locales/locale.es.json real y cobertura 100 % de las 203 claves
  ok   locales/locale.es.json cubre el 100 % de claves y textos de docs/projects/finalcristal/schemas/locale.es.json
  ok   t() devuelve el texto base de las 203/203 claves (fallos: [])
  ok   report_missing('es') == [] (cobertura completa del idioma base)
  ... (resto de la suite: 109 comprobaciones)
PASS · FC-016 · 109/109 comprobaciones · localización auto-descubierta y fallback es verificados
# EXIT=0
$ timeout 30 godot --headless --path . --quit-after 5
Godot Engine v4.8.stable.official.6b1d9928d - https://godotengine.org
# EXIT=0 · sin ERROR ni SCRIPT ERROR
### 1.4 Tablero
$ python3 tools/studio_board.py validate
OK · 57 tickets · documentación y tablero consistentes
# EXIT=0

$ python3 -m unittest tools/test_studio_board.py
Ran 6 tests in 0.031s
OK
# EXIT=0
### 1.5 Comprobaciones de contenido (scripts de lectura, sin editar datos)
Revelación tardía: abbess_reveal solo es referenciado por npc_abbess_alto.entry_rules[0] con condición flag main.mq_05_done == true; ninguna opción ni next de ningún NPC apunta a él. Barrido de todas las claves: las únicas apariciones de «cobrar» fuera de abbess_reveal/epílogos son dlg.ord.opt.refuse («No vas a cobrar nada», etiqueta preexistente) y dlg.abbess.opt.reveal_1 («…Vine a cobrarla», dentro del nodo abbess_reveal). Sela antes de la revelación solo aparece como nombre del personaje, en quest.mq_03_into_the_pit.desc y en dlg.ile.final.1 (esta tras mq_05_done), sin revelar villanía.
abbess_reveal: text_pages = dlg.abbess.reveal.1….7 en orden (7 páginas, 51/51/42/53/46/40/32 palabras; todas ≤ 55). No presupone la Esquirla aceptada: .5 dice «Aunque la dejaras en su relicario…»; la regla del Libro se enuncia como regla general («quien paga el peaje entra… quien no paga se queda fuera»), sin afirmar que el jugador pagó (FB-01/FB-02 corregidos).
Epílogos: ending_shatter 82 palabras, ending_seal 68, ending_ash 83 (todos 50–90). Revelan a Sela y respetan su rama: shatter = pagó el peaje + Esquirla «si la aceptaste»; seal = se negó y ocupa la silla de Maren; ash = ni pagó ni se negó.
abbess_quest: text_pages = quest.1, quest.2, quest.5, quest.3, quest.4. quest.5 reconoce «La Nodriza ha caído»; quest.3 concuerda cronológicamente (Maren bajó hace veinte años; ahora le toca a Sela) y no contradice el orden de quests.
Memoria de Ordo: npc_collector_ord.entry_rules = basto_after_deal→ord_after_deal, basto_after_refuse→ord_after_refuse, ord_toll_pending→ord_toll, reserva ord_idle. Nodos ord_after_deal y ord_after_refuse existen con páginas dlg.ord.after_deal.1 y dlg.ord.after_refuse.1 coherentes con el flag que los dispara.
Flag y referencias: dlg.abbess_shard_given declarado en flags.json (bool, default false, written_by: ["dialogue:npc_abbess_alto"]), escrito en on_enter de abbess_relic y leído en la regla de entrada 2 de npc_abbess_alto (2 apariciones en dialogues.json). abbess_shard_refused no fija dlg.abbess_shard_given. Todas las claves referenciadas existen en locale (0 ausentes).
Protección de datos: 13/13 etiquetas protegidas presentes y sin cambio. locale.es.json: 66 claves modificadas y 55 nuevas, 0 eliminadas; ningún cambio en *.name, *.title, gates, UI, tiendas o zona. Comparado con HEAD: los 12 JSON de dominio (characters, conditions, endings, enemies, gates, items, quests, save, shops, spells, statuses, weapons) son byte a byte idénticos; por tanto cifras/efectos mecánicos, gates y títulos quedan intactos; en locale solo cambian/añaden textos dlg.*, quest.*.desc, ending.*.epilogue, item/weapon/spell/status.*.desc.
Ramas alcanzables: rechazar Esquirla, dejar sq_01 sin resolver y orden libre mq_03/mq_04 están soportados (final_trigger no exige la Esquirla; entry_rules de Ile cubren ambos órdenes y el estado conjunto; los textos de revelación/epílogos son condicionales y no prometen hechos imposibles en esas ramas).
## 2 · Tabla PASS/FAIL por criterio
| # | Criterio | Veredicto | Evidencia |
| --- | --- | --- | --- |
| 1 | Validación de datos (`check_schemas.py`) | **PASS** | `OK · 15 JSON válidos · 203 claves · 6 NPCs · 38 nodos · errores: 0`, EXIT=0 (§1.1). |
| 2 | Sincronía`docs/schemas/locale.es.json`⇄`locales/locale.es.json` | **PASS** | `diff -q`sin salida, EXIT=0 (§1.2). |
| 3 | Sincronía fixtures`tests/data/fixtures/valid/` | **PASS** | `diff -rq`solo muestra`check_schemas.py`y`README.md`en docs; los 15 JSON idénticos (§1.2). |
| 4 | Test de datos en motor + validación semántica | **PASS** | `PASS · FC-013 · 275/275 · 15 dominios válidos · 54 casos inválidos rechazados`, EXIT=0; dataset nuevo con 0 errores del SemanticChecker (§1.3). |
| 5 | Test de localización | **PASS** | `PASS · FC-016 · 109/109`, 203 claves cubiertas 100 %, EXIT=0 (§1.3). |
| 6 | Arranque headless | **PASS** | `godot --headless --path . --quit-after 5`→ EXIT=0 sin ERROR/SCRIPT ERROR. (En el árbol de trabajo hay cambios concurrentes de FC-037 en`project.godot`,`scenes/main.tscn`,`scripts/main.gd`; no afectaron a esta comprobación.) (§1.3). |
| 7 | Tablero | **PASS** | `validate`→`OK · 57 tickets…`,`unittest`→`Ran 6 tests… OK`, EXIT=0 (§1.4). |
| 8 | Contenido: revelación tardía, FB-01/FB-02, plugin de Sela, epílogos,`abbess_quest`, memoria Ordo, flag, ramas | **PASS** | Revisión de contenido §1.5: revelación solo en`abbess_reveal`(condición`main.mq_05_done`) y epílogos; 7 páginas condicionales; epílogos 82/68/83 palabras; secuencia`quest.1/2/5/3/4`con «La Nodriza ha caído»; Ordo coherente; flag declarado y usado. |
| 9 | Mecánicas/etiquetas protegidas | **PASS** | 13/13 etiquetas intactas; 12 JSON de dominio byte a byte iguales a`HEAD`; en locale sin cambios en nombres/títulos/gates/UI/tienda/zona (§1.5). |
| 10 | FC-052: sincronizar fixtures/tests sin debilitar validación | **PASS** | `git diff`de`tests/data/run.gd`y`tests/l10n/run.gd`solo actualiza expectativas (flags 16→17, locale 148→203, npc_ile 4/5→8/9,`BASE_KEY_COUNT`, mensajes) y**añade**asserts (`dlg.abbess_shard_given`bool default false; 6 NPCs suman 38 nodos). No elimina ni relaja asserts; la suite de 54 casos inválidos sigue completa en 275/275. Fixtures solo dentro de`tests/data/`; tests solo`tests/l10n/run.gd`. |

#
Criterio
Veredicto
Evidencia
1
Validación de datos (`check_schemas.py`)
**PASS**
`OK · 15 JSON válidos · 203 claves · 6 NPCs · 38 nodos · errores: 0`, EXIT=0 (§1.1).
2
Sincronía`docs/schemas/locale.es.json`⇄`locales/locale.es.json`
**PASS**
`diff -q`sin salida, EXIT=0 (§1.2).
3
Sincronía fixtures`tests/data/fixtures/valid/`
**PASS**
`diff -rq`solo muestra`check_schemas.py`y`README.md`en docs; los 15 JSON idénticos (§1.2).
4
Test de datos en motor + validación semántica
**PASS**
`PASS · FC-013 · 275/275 · 15 dominios válidos · 54 casos inválidos rechazados`, EXIT=0; dataset nuevo con 0 errores del SemanticChecker (§1.3).
5
Test de localización
**PASS**
`PASS · FC-016 · 109/109`, 203 claves cubiertas 100 %, EXIT=0 (§1.3).
6
Arranque headless
**PASS**
`godot --headless --path . --quit-after 5`→ EXIT=0 sin ERROR/SCRIPT ERROR. (En el árbol de trabajo hay cambios concurrentes de FC-037 en`project.godot`,`scenes/main.tscn`,`scripts/main.gd`; no afectaron a esta comprobación.) (§1.3).
7
Tablero
**PASS**
`validate`→`OK · 57 tickets…`,`unittest`→`Ran 6 tests… OK`, EXIT=0 (§1.4).
8
Contenido: revelación tardía, FB-01/FB-02, plugin de Sela, epílogos,`abbess_quest`, memoria Ordo, flag, ramas
**PASS**
Revisión de contenido §1.5: revelación solo en`abbess_reveal`(condición`main.mq_05_done`) y epílogos; 7 páginas condicionales; epílogos 82/68/83 palabras; secuencia`quest.1/2/5/3/4`con «La Nodriza ha caído»; Ordo coherente; flag declarado y usado.
9
Mecánicas/etiquetas protegidas
**PASS**
13/13 etiquetas intactas; 12 JSON de dominio byte a byte iguales a`HEAD`; en locale sin cambios en nombres/títulos/gates/UI/tienda/zona (§1.5).
10
FC-052: sincronizar fixtures/tests sin debilitar validación
**PASS**
`git diff`de`tests/data/run.gd`y`tests/l10n/run.gd`solo actualiza expectativas (flags 16→17, locale 148→203, npc_ile 4/5→8/9,`BASE_KEY_COUNT`, mensajes) y**añade**asserts (`dlg.abbess_shard_given`bool default false; 6 NPCs suman 38 nodos). No elimina ni relaja asserts; la suite de 54 casos inválidos sigue completa en 275/275. Fixtures solo dentro de`tests/data/`; tests solo`tests/l10n/run.gd`.
## 3 · Hallazgos residuales (sin bloqueantes)
| ID | Severidad | Hallazgo | Recomendación |
| --- | --- | --- | --- |
| QA-01 | Menor (documentación) | `systems/09-dialogo-memoria.md`está desactualizado (describe`mara_shop`con 2 opciones,`abbess_quest`como continuación, nodos antiguos de Ile/Abadesa y no menciona`dlg.abbess_shard_given`; revisar AC-12). No se tocó por estar fuera de reserva. | Sincronizarlo en un ticket de documentación; en QA no leer su AC-12 al pie de la letra mientras tanto. |
| QA-02 | Importante (pendiente de integración) | `res://data/`no contiene los datos narrativos nuevos (el propio test verifica`res://data actual: 0 errores y 0 dominios`); el juego en tiempo de ejecución aún no carga el guion integrado. Fuera del alcance de FC-044/FC-052. | Ticket de promoción a`res://data/`y verificación de carga en partida. |
| QA-03 | Importante (pendiente de playtest) | No se ha probado en juego real ni en UI: paginación de las 7 páginas de`abbess_reveal`(máx. 263 caracteres; toda la UI soporta`1/2`en`02-dialogos`), flujo real de ramas (rechazar Esquirla → altar;`sq_01`sin resolver → ash; orden`mq_04`→`mq_03`) y las nuevas líneas de Ordo/Ile. La verificación actual es estática + motor de datos + simulación de reglas. | Playtest dirigido con las cuatro rutas; comprobar corte de página y textos en pantalla. |
| QA-04 | Menor (observación) | `quest.mq_03_into_the_pit.desc`usa «una guardiana» (variante de redacción respecto a «custodio» de R-10/04); no es contradicción con la biblia. | Sin acción; dejar constancia por si se quiere homogeneizar terminología. |

ID
Severidad
Hallazgo
Recomendación
QA-01
Menor (documentación)
`systems/09-dialogo-memoria.md`está desactualizado (describe`mara_shop`con 2 opciones,`abbess_quest`como continuación, nodos antiguos de Ile/Abadesa y no menciona`dlg.abbess_shard_given`; revisar AC-12). No se tocó por estar fuera de reserva.
Sincronizarlo en un ticket de documentación; en QA no leer su AC-12 al pie de la letra mientras tanto.
QA-02
Importante (pendiente de integración)
`res://data/`no contiene los datos narrativos nuevos (el propio test verifica`res://data actual: 0 errores y 0 dominios`); el juego en tiempo de ejecución aún no carga el guion integrado. Fuera del alcance de FC-044/FC-052.
Ticket de promoción a`res://data/`y verificación de carga en partida.
QA-03
Importante (pendiente de playtest)
No se ha probado en juego real ni en UI: paginación de las 7 páginas de`abbess_reveal`(máx. 263 caracteres; toda la UI soporta`1/2`en`02-dialogos`), flujo real de ramas (rechazar Esquirla → altar;`sq_01`sin resolver → ash; orden`mq_04`→`mq_03`) y las nuevas líneas de Ordo/Ile. La verificación actual es estática + motor de datos + simulación de reglas.
Playtest dirigido con las cuatro rutas; comprobar corte de página y textos en pantalla.
QA-04
Menor (observación)
`quest.mq_03_into_the_pit.desc`usa «una guardiana» (variante de redacción respecto a «custodio» de R-10/04); no es contradicción con la biblia.
Sin acción; dejar constancia por si se quiere homogeneizar terminología.
## 4 · Revisión independiente de FC-052
**Decisión: ACCEPT**(`accept FC-052 --reviewer @studio-qa-5`).
Archivos revisados: tests/data/run.gd, tests/l10n/run.gd, tests/data/fixtures/valid/{dialogues,flags,locale.es}.json.
Cambios limitados a expectativas actualizadas y asserts nuevos (más estrictos); no se añadieron exclusiones ni se redujo el número de checks (275/275, 109/109) y los 54 casos inválidos siguen rechazándose.
Fixtures idénticos a docs/projects/finalcristal/schemas/; solo rutas reservadas del ticket tocadas.
Prueba de accept ejecutada tras verificar las salidas reales de §1.3.
## 5 · Veredicto global
**PASS.**Todos los criterios obligatorios de la integración narrativa (validación de datos, sincronía de locale y fixtures, motor/tests, contenido y revelación, mecánicas/etiquetas protegidas) pasan con evidencia reproducible. No hay hallazgos bloqueantes. Quedan pendientes no cubiertos por esta verificación (documentación de sistemas, promoción a`res://data/`y playtest real/UI), registrados en §3. FC-052 queda**accept**tras revisión independiente.
## 6 · Estado propuesto
FC-045 → DONE (submit con este informe; presupuesto 0 EUR, coste real N/D).
FC-052 → DONE (accept aplicado por @studio-qa-5).
Siguiente responsable: @studio-production-1 / @studio-orchestrator para abrir tickets de QA-01/02/03 y planificar el playtest de UI; @studio-engineering para la promoción a res://data/.
*Coste real: N/D (sin gasto externo; verificación local estática y tests headless).*