02 · Alto Sello —`npc_abbess_alto`(guion definitivo)
Ticket: FC-040 · «Guion · Alto Sello: la abadesa, la Cuarta y la revelación final»
Owner: @studio-design-2 (narrative-designer)
Fecha: 19/12/2026
Fuente de verdad: docs/projects/finalcristal/narrative/00-biblia-narrativa.md (§2, §3, §4, §5, §6, §7, §8, §10)
Ruta reservada: docs/projects/finalcristal/narrative/02-dialogos-alto-sello.md (este archivo). No se han modificado schemas/*.json ni locales/locale.es.json; la integración corresponde al paquete 06.
Resumen del grafo (todos los caminos terminan en`end`; sin ciclos):
| Entrada (en orden) | Nodo | Tipo | Continuaciones |
| --- | --- | --- | --- |
| 1 ·`main.mq_05_done == true` | `abbess_reveal` | decisión (3 opciones, 4 páginas) | `end`·`abbess_reveal_last`→`end`·`end` |
| 2 ·`dlg.abbess_shard_given == true`y`mq_05_blind_king`activa etapa ≥ 2 | `abbess_ready` | continuación (2 páginas) | `end` |
| 3 ·`mq_05_blind_king`activa etapa ≥ 2 y`main.mq_03_done`y`main.mq_04_done` | `abbess_quest` | decisión (2 opciones, 4 páginas) | `abbess_relic`→`end`·`abbess_shard_lore` |
| 4 · reserva (sin condiciones) | `abbess_main` | decisión (3 opciones, 2 páginas) | `abbess_lore`→`end`·`abbess_mark`→`end`·`end` |

Entrada (en orden)
Nodo
Tipo
Continuaciones
1 ·`main.mq_05_done == true`
`abbess_reveal`
decisión (3 opciones, 4 páginas)
`end`·`abbess_reveal_last`→`end`·`end`
2 ·`dlg.abbess_shard_given == true`y`mq_05_blind_king`activa etapa ≥ 2
`abbess_ready`
continuación (2 páginas)
`end`
3 ·`mq_05_blind_king`activa etapa ≥ 2 y`main.mq_03_done`y`main.mq_04_done`
`abbess_quest`
decisión (2 opciones, 4 páginas)
`abbess_relic`→`end`·`abbess_shard_lore`
4 · reserva (sin condiciones)
`abbess_main`
decisión (3 opciones, 2 páginas)
`abbess_lore`→`end`·`abbess_mark`→`end`·`end`
abbess_lore (continuación, 3 páginas) → end
abbess_mark (continuación, 2 páginas) → end
abbess_shard_lore (decisión, 2 opciones siempre visibles, 2 páginas) → abbess_relic (con give_item crystal_shard_main) · abbess_shard_refused → end
abbess_relic (continuación, on_enter set_flag dlg.abbess_shard_given = true, 2 páginas) → end
abbess_shard_refused (continuación, 1 página, no fija flags: al volver a hablar se reevalúa la regla 3 y la abadesa vuelve a ofrecer la Esquirla) → end
abbess_reveal_last (continuación, 1 página) → end
## Entry rules
[
  {
    "conditions": { "flag": { "key": "main.mq_05_done", "equals": true } },
    "node": "abbess_reveal"
  },
  {
    "conditions": {
      "all": [
        { "flag": { "key": "dlg.abbess_shard_given", "equals": true } },
        { "quest_state": { "id": "mq_05_blind_king", "state": "active", "stage_min": 2 } }
      ]
    },
    "node": "abbess_ready"
  },
  {
    "conditions": {
      "all": [
        { "quest_state": { "id": "mq_05_blind_king", "state": "active", "stage_min": 2 } },
        { "flag": { "key": "main.mq_03_done", "equals": true } },
        { "flag": { "key": "main.mq_04_done", "equals": true } }
      ]
    },
    "node": "abbess_quest"
  },
  { "node": "abbess_main" }
]
## Nodes
{
  "abbess_main": {
    "speaker_key": "npc.abbess_alto.name",
    "portrait_id": "abbess_neutral",
    "text_pages": ["dlg.abbess.1", "dlg.abbess.main.2"],
    "options": [
      { "text_id": "dlg.abbess.opt.lore", "next": "abbess_lore" },
      { "text_id": "dlg.abbess.opt.mark", "next": "abbess_mark" },
      { "text_id": "dlg.common.leave", "next": "end" }
    ]
  },
  "abbess_lore": {
    "speaker_key": "npc.abbess_alto.name",
    "portrait_id": "abbess_neutral",
    "text_pages": ["dlg.abbess.lore.1", "dlg.abbess.lore.2", "dlg.abbess.lore.3"],
    "auto_next": false,
    "next": "end"
  },
  "abbess_mark": {
    "speaker_key": "npc.abbess_alto.name",
    "portrait_id": "abbess_neutral",
    "text_pages": ["dlg.abbess.mark.1", "dlg.abbess.mark.2"],
    "auto_next": false,
    "next": "end"
  },
  "abbess_quest": {
    "speaker_key": "npc.abbess_alto.name",
    "portrait_id": "abbess_neutral",
    "text_pages": ["dlg.abbess.quest.1", "dlg.abbess.quest.2", "dlg.abbess.quest.3", "dlg.abbess.quest.4"],
    "options": [
      {
        "text_id": "dlg.abbess.opt.receive",
        "effects": [{ "give_item": { "item": "crystal_shard_main", "qty": 1 } }],
        "next": "abbess_relic"
      },
      { "text_id": "dlg.abbess.opt.shard_lore", "next": "abbess_shard_lore" }
    ]
  },
  "abbess_shard_lore": {
    "speaker_key": "npc.abbess_alto.name",
    "portrait_id": "abbess_neutral",
    "text_pages": ["dlg.abbess.shard_lore.1", "dlg.abbess.shard_lore.2"],
    "options": [
      {
        "text_id": "dlg.abbess.opt.take",
        "effects": [{ "give_item": { "item": "crystal_shard_main", "qty": 1 } }],
        "next": "abbess_relic"
      },
      { "text_id": "dlg.abbess.opt.leave_shard", "next": "abbess_shard_refused" }
    ]
  },
  "abbess_shard_refused": {
    "speaker_key": "npc.abbess_alto.name",
    "portrait_id": "abbess_neutral",
    "text_pages": ["dlg.abbess.shard_refused.1"],
    "auto_next": false,
    "next": "end"
  },
  "abbess_relic": {
    "speaker_key": "npc.abbess_alto.name",
    "portrait_id": "abbess_neutral",
    "text_pages": ["dlg.abbess.relic.1", "dlg.abbess.relic.2"],
    "on_enter": [{ "set_flag": { "key": "dlg.abbess_shard_given", "value": true } }],
    "auto_next": false,
    "next": "end"
  },
  "abbess_ready": {
    "speaker_key": "npc.abbess_alto.name",
    "portrait_id": "abbess_neutral",
    "text_pages": ["dlg.abbess.ready.1", "dlg.abbess.ready.2"],
    "auto_next": false,
    "next": "end"
  },
  "abbess_reveal": {
    "speaker_key": "npc.abbess_alto.name",
    "portrait_id": "abbess_neutral",
    "text_pages": ["dlg.abbess.reveal.1", "dlg.abbess.reveal.2", "dlg.abbess.reveal.3", "dlg.abbess.reveal.4"],
    "options": [
      { "text_id": "dlg.abbess.opt.reveal_1", "next": "end" },
      { "text_id": "dlg.abbess.opt.reveal_2", "next": "abbess_reveal_last" },
      { "text_id": "dlg.abbess.opt.reveal_3", "next": "end" }
    ]
  },
  "abbess_reveal_last": {
    "speaker_key": "npc.abbess_alto.name",
    "portrait_id": "abbess_neutral",
    "text_pages": ["dlg.abbess.reveal_last.1"],
    "auto_next": false,
    "next": "end"
  }
}
## Flag nuevo
Declaración para`flags.json`(la añade el paquete 06 de integración; este ticket NO edita`flags.json`):
{
  "dlg.abbess_shard_given": {
    "type": "bool",
    "default": false,
    "written_by": ["dialogue:npc_abbess_alto"]
  }
}
Escritura: único on_enter del nodo abbess_relic (set_flag idempotente a true, solo alcanzable tras elegir una opción con give_item de crystal_shard_main).
Lectura: regla de entrada 2 de npc_abbess_alto (dlg.abbess_shard_given == true y mq_05_blind_king activa etapa ≥ 2 → abbess_ready).
No se usa ningún otro flag nuevo ni se modifican flags, condiciones de quests o de finales existentes.
## CLAVES FINALES
{
  "npc.abbess_alto.name": "Abadesa de Alto Sello",
  "dlg.abbess.1": "Pasa, hija. Deja el barro de Vado Ceniza en el umbral: aquí el suelo no tiembla. Sé lo que llevas en la palma y sé lo que significa. No la escondas; en esta casa sabemos leer la marca y sabemos esperar.",
  "dlg.abbess.main.2": "El Rey Ciego guarda el altar desde hace más años de los que la Iglesia quiere contar. No tengas prisa por subir: él no se deja impresionar por las prisas.",
  "dlg.abbess.opt.lore": "¿Qué es el Rey Ciego?",
  "dlg.abbess.opt.mark": "¿Qué significa la marca?",
  "dlg.common.leave": "Marcharse",
  "dlg.abbess.lore.1": "Antes de que la Iglesia tuviera peajes, tres custodios juraron no cerrar nunca los ojos. Al que guarda le toca la veta; a la que cría, lo que vive en el fondo; al que mira, el altar. No son monstruos, hija, aunque la Iglesia lo predique: son los que siguen velando.",
  "dlg.abbess.lore.2": "El que mira es el Rey Ciego. Fue el primer testigo y juró no cerrar los ojos hasta ver el sello completo. La Iglesia lo llama hereje porque dijo que el sello no se cobra, se vive... y porque cumplió el juramento demasiado bien.",
  "dlg.abbess.lore.3": "Lleva tanto tiempo mirando que los ojos se le han vuelto cristal. Ve demasiado; por eso el altar solo responde a quien no parpadea. Cuando te plantes ante él, no esperes que te hable: mide lo que ve, no lo que oye.",
  "dlg.abbess.mark.1": "La marca es una astilla de la Madre que nace contigo. Late cuando el cristal está cerca y te permite mirarlo sin apartar los ojos. No es una enfermedad, hija.",
  "dlg.abbess.mark.2": "A las niñas que nacen con ella las llamamos Cuartas. Esta casa las cría para lo que la Madre pida de ellas. No es una maldición: es la herencia más alta que puede tocarle a una mujer.",
  "dlg.abbess.quest.1": "Te estábamos esperando, hija. La marca de tu palma no engaña, y esta casa lleva años contando los días. Has llegado hasta aquí. Eres la Cuarta.",
  "dlg.abbess.quest.2": "El juramento se sostiene en tres custodios que no cierran los ojos: el que guarda la veta, la que cría lo que hay en la Sima y el que mira el altar. Cuando uno flaquea, se le releva. La Nodriza ya no puede sola con lo que hay en el fondo, y por eso la Cuarta ocupa su silla. Esa es la renovación.",
  "dlg.abbess.quest.3": "Maren, la Nodriza, bajó al pozo hace veinte años para que no te tocara a ti. Ahora le toca a Sela. No es un castigo: es el honor más alto que esta casa sabe dar a una hija.",
  "dlg.abbess.quest.4": "Toma la Esquirla del Sello: con ella se firma la renovación. El altar está arriba, en la nave vieja; si el Rey Ciego aún respira, no toques el cristal hasta que deje de hacerlo. Y cuando subas, sube entera.",
  "dlg.abbess.opt.receive": "Recibir la Esquirla del Sello",
  "dlg.abbess.opt.shard_lore": "¿Qué es la Esquirla?",
  "dlg.abbess.shard_lore.1": "La Esquirla del Sello es una astilla que esta casa arrancó a la Madre hace siglos. Con ella se firma cada vigilia, hija. Sin ella, el juramento no sería más que una promesa de labios.",
  "dlg.abbess.shard_lore.2": "Y con ella se rompe cada juramento. Por eso no se entrega a cualquiera: solo la Cuarta puede sostenerla sin que le pese. Es un arma de dos filos: sirve para atar y para cortar. Esta casa solo la pone en manos de quien viene a renovar la vigilia.",
  "dlg.abbess.opt.take": "Recibirla",
  "dlg.abbess.opt.leave_shard": "Dejarla en la abadía",
  "dlg.abbess.shard_refused.1": "Como quieras, hija. La Esquirla seguirá en su relicario hasta que estés lista. Vuelve cuando quieras subir: el altar no se irá a ninguna parte, y esta casa sabe esperar.",
  "dlg.abbess.relic.1": "Toma. Guárdala donde no te la vean; no todos en esta casa entenderían por qué se te entrega. Y recuerda lo que te he dicho: si el Rey Ciego aún respira, no toques el cristal.",
  "dlg.abbess.relic.2": "Sube entera, hija. Que la Madre te recuerde.",
  "dlg.abbess.ready.1": "Ya llevas la Esquirla del Sello. El alta
r está arriba, en la nave vieja; si el Rey Ciego aún respira, no toques el cristal hasta que deje de hacerlo.",
  "dlg.abbess.ready.2": "No te detengas ahora, hija. Esta casa ha esperado años por esto. Sube entera.",
  "dlg.abbess.reveal.1": "El Rey Ciego ha muerto, y tú bajas de la nave con la Esquirla que yo te di. No has venido a rezar. No has venido a liberar a nadie. Creí que eras la Cuarta que venía a renovar la vigilia... y no eres la cuarta vigilia, hija. Eres la que viene a cobrar.",
  "dlg.abbess.reveal.2": "Naciste en Vado Ceniza, de Maren, con la marca en la palma. Esta casa te crió como Cuarta y te enseñó el rito, el juramento y los nombres de los custodios. Maren bajó al pozo por ti, para que no te tocara a ti; y tú has bajado a arrancarle el colmillo. El Centinela guardaba la veta y el Rey Ciego miraba el altar: los dos han caído para que llegues hasta aquí.",
  "dlg.abbess.reveal.3": "Al anciano le hiciste creer que saldabas su culpa; a la hermana Ile, que abrías el pozo por fe. A mí me has dejado criarte y entregarte la Esquirla del Sello, la misma con la que se firma cada vigilia y se rompe cada juramento. Y el Libro del Sello te tenía anotada antes de que nacieras: quien paga entra en la Iglesia, quien no paga queda fuera. Tú ya sabías por qué puerta entrar.",
  "dlg.abbess.reveal.4": "Sela no es tu nombre: es el que te dimos. No sé qué harás en el altar: romper el juramento u ocupar la silla de tu madre. Sé que no has dado un paso por nadie que no seas tú. Esta casa te hizo el arma y te abrió el camino creyendo que te sacrificaba. Sube, pues. Y que la Madre juzgue lo que hagas con lo que todos te hemos dado.",
  "dlg.abbess.opt.reveal_1": "No vine a pagar la deuda de nadie. Vine a cobrarla.",
  "dlg.abbess.opt.reveal_2": "Me criasteis para el altar. Solo he venido a recoger lo que me debéis.",
  "dlg.abbess.opt.reveal_3": "Y me lo quedé.",
  "dlg.abbess.reveal_last.1": "Entonces esta casa te ha enseñado bien, hija. Sube. Y que la Madre te recuerde."
}
## AUTOCOMPROBACIÓN
(a)**2–3 opciones visibles en todo estado alcanzable.**Todas las opciones de todos los nodos de decisión son incondicionales (sin`conditions`), por lo que se muestran siempre:`abbess_main`= 3 (lore, mark, leave),`abbess_quest`= 2 (receive, shard_lore),`abbess_shard_lore`= 2 (take, leave_shard),`abbess_reveal`= 3 (reveal_1, reveal_2, reveal_3). Ningún nodo de continuación tiene`options`; ningún nodo de decisión tiene`next`.
(b)**Alcanzabilidad, sin ciclos y ≤ 32 pasos.**Alcanzables desde`entry_rules`:`abbess_reveal`,`abbess_ready`,`abbess_quest`,`abbess_main`(reglas 1–4) y, por opciones/`next`:`abbess_reveal_last`,`abbess_relic`,`abbess_shard_lore`,`abbess_shard_refused`,`abbess_lore`,`abbess_mark`→ los 10 nodos son alcanzables. Todos los`next`apuntan a`end`o a otro nodo existente. Caminos más largos:`abbess_quest → abbess_shard_lore → abbess_relic → end`y`abbess_quest → abbess_shard_lore → abbess_shard_refused → end`(3 nodos de diálogo, 3 pasos según el cómputo de`check_schemas.py`);`abbess_reveal → abbess_reveal_last → end`(2 pasos);`abbess_main → abbess_lore/abbess_mark → end`(2 pasos). Sin ciclos; el máximo (3) queda muy por debajo de 32 pasos. Simulado además sobre copia temporal de los esquemas con`check_schemas.py`(ver evidencia en el tablero): 0 errores.
(c)**Claves citadas = claves de CLAVES FINALES, sin sobrantes.**Claves citadas por los datos:`speaker_key`(1) +`text_pages`(23) +`text_id`de opciones (10) = 34 claves; el bloque CLAVES FINALES contiene exactamente esas 34 claves (incluida`npc.abbess_alto.name`, conservada tal cual en español, y`dlg.common.leave`, conservada tal cual). Se conservan todas las claves previas de la abadesa:`dlg.abbess.1`,`dlg.abbess.opt.lore`,`dlg.abbess.lore.1`,`dlg.abbess.lore.2`,`dlg.abbess.quest.1`,`dlg.common.leave`. Claves nuevas en`snake_case`con prefijo`dlg.abbess.`. Retrato único:`abbess_neutral`.
(d)**Revelación tardía y dobles lecturas.**La única línea que declara a Sela como quien viene a cobrar está en`abbess_reveal.1`(«no eres la cuarta vigilia, hija. Eres la que viene a cobrar»), nodo alcanzable solo con`main.mq_05_done == true`(regla 1, tras el Rey Ciego). Antes de esa regla nada dice ni insinúa que Sela sea la villana:`abbess_main`/`abbess_mark`hablan de saber leer la marca y de criar a las Cuartas «para lo que la Madre pida» (lectura piadosa o de víctima sacrificial);`abbess_lore`presenta a los custodios como testigos que velan y la herejía del Rey Ciego («el sello no se cobra, se vive») como crítica a la Iglesia;`abbess_quest`explica la renovación desde la fe de la abadesa y da la muerte de Maren por sabida («bajó al pozo… para que no te tocara a ti. Ahora le toca a Sela»), con la Esquirla y el altar como encargo sacrificial;`abbess_shard_lore`dice el doble filo como doctrina («sirve para atar y para cortar») sin sospechar;`abbess_relic`/`abbess_ready`son la carga («sube entera»).`abbess_reveal`(4 páginas) expone el plan completo y las dobles traiciones (Vado Ceniza/Maren, la crianza como Cuarta, la bajada a por el Colmillo, el Centinela y el Rey Ciego, el uso del Anciano y de Ile, la Esquirla entregada, las reglas del Libro del Sello) y las 3 réplicas de Sela son frías y de acreedora, sin arrepentimiento ni fanatismo; ninguna opción tiene`effects`.
(e)**Sin cambios fuera de reserva.**No se tocaron`quests.json`,`conditions.json`,`endings.json`,`flags.json`ni`locale.es.json`(la declaración del flag nuevo y las claves finales quedan documentadas aquí para el paquete 06). Único flag nuevo:`dlg.abbess_shard_given`; resto de flags citados ya existen (`main.mq_05_done`,`main.mq_03_done`,`main.mq_04_done`). Condiciones de quests y finales intactas. Efectos usados: solo`give_item`(`crystal_shard_main`, qty 1) y`set_flag`en`on_enter`(`dlg.abbess_shard_given`), ambos dentro de la lista cerrada.