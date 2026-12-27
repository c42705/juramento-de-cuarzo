FC-039 · Guion · Vado Ceniza: diálogos con doble fondo (Sela villana)
Ticket: FC-039
Owner: @studio-design-1 (narrative-designer)
Fecha: 19/12/2026
Fuente de verdad: docs/projects/finalcristal/narrative/00-biblia-narrativa.md (dirección C)
Ruta reservada: docs/projects/finalcristal/narrative/01-dialogos-vado.md
Alcance: npc_elder_vado, npc_ile, npc_miller_basto, npc_collector_ord, npc_merchant_mara. No se modifican schemas/*.json ni locales/locale.es.json; la integración corresponde a otro ticket.
Convención de lectura: cada bloque Entry rules es una lista JSON ordenada; cada bloque Nodes es un objeto JSON id_de_nodo → especificación. La sección CLAVES FINALES contiene un único bloque JSON con todas las claves de locale referenciadas por este paquete (reescritas, nuevas y las conservadas tal cual: nombres de NPC, etiquetas de opciones existentes, ui.reason.not_enough_coins y shop.closed_night). Los textos están en español de España, tuteo, tono adulto oscuro, sin humor de alivio. Antes de abbess_reveal ninguna línea afirma que Sela sea la villana: todas las pistas admiten doble lectura.
---

## 1 · Anciano de Vado Ceniza (`npc_elder_vado`)
### Entry rules
[
  {
    "conditions": { "flag": { "key": "main.mq_01_done", "equals": true } },
    "node": "elder_after_quest"
  },
  {
    "conditions": { "quest_state": { "id": "mq_01_echo", "state": "active", "stage_min": 3 } },
    "node": "elder_report"
  },
  {
    "conditions": { "quest_state": { "id": "mq_01_echo", "state": "active", "stage_min": 2 } },
    "node": "elder_waiting"
  },
  { "node": "elder_intro" }
]
### Nodes
{
  "elder_intro": {
    "speaker_key": "npc.elder_vado.name",
    "portrait_id": "elder_neutral",
    "text_pages": ["dlg.elder.intro.1", "dlg.elder.intro.2", "dlg.elder.intro.3"],
    "on_enter": [{ "set_flag": { "key": "dlg.met_elder", "value": true } }],
    "options": [
      { "text_id": "dlg.elder.opt.accept", "next": "end" },
      { "text_id": "dlg.common.leave", "next": "end" }
    ]
  },
  "elder_waiting": {
    "speaker_key": "npc.elder_vado.name",
    "portrait_id": "elder_neutral",
    "text_pages": ["dlg.elder.waiting.1", "dlg.elder.waiting.2", "dlg.elder.waiting.3"],
    "on_enter": [{ "set_flag": { "key": "dlg.met_elder", "value": true } }],
    "auto_next": false,
    "next": "end"
  },
  "elder_report": {
    "speaker_key": "npc.elder_vado.name",
    "portrait_id": "elder_tense",
    "text_pages": ["dlg.elder.report.1", "dlg.elder.report.2", "dlg.elder.report.3"],
    "on_enter": [{ "set_flag": { "key": "dlg.met_elder", "value": true } }],
    "auto_next": false,
    "next": "end"
  },
  "elder_after_quest": {
    "speaker_key": "npc.elder_vado.name",
    "portrait_id": "elder_neutral",
    "text_pages": ["dlg.elder.after_quest.1", "dlg.elder.after_quest.2", "dlg.elder.after_quest.3"],
    "on_enter": [{ "set_flag": { "key": "dlg.met_elder", "value": true } }],
    "auto_next": false,
    "next": "end"
  }
}
### Decisiones creativas y pistas justas
No le pide el nombre: intro.1 («No me digas tu nombre, forastera») y after_quest.3 («Y no me digas tu nombre. No lo he preguntado nunca...»). Es la pista de la fila del Anciano en la biblia §4 («no le pide el nombre») y §10. Doble lectura: cortesía de viejo cansado o miedo a poner nombre a lo que ya sabe.
Mira la marca: intro.2 («te la he mirado cuando creías que yo miraba el cereal») y report.3 / after_quest.3. Segunda lectura: ha visto demasiadas palmas izquierdas marcadas; encaja con que el Anciano firmó la entrega de Maren y espera que una marcada salde la cuenta (§3.2, §5.6).
El eco empieza con el pozo y se intensifica con ella: intro.2 («desde que sellaron el pozo, hace veinte años... desde que tú pisaste el pueblo late más deprisa»), waiting.2 («como si te reconociera») y report.2 («empezó con el pozo... ahora despierta contigo cerca»). Se apoya en §2.5 (el pozo es una boca antigua de la Sima) y §3.3 (el pozo se selló hace veinte años). Doble lectura: la Madre llama a la Cuarta (§2.1, §2.5) o simple temor de un viejo supersticioso.
Se lava las manos: la frase literal «El pozo ya no es asunto mío» abre after_quest.1. También deriva todo a Ile y, en after_quest.2, confiesa que escondió la llave de cuarzo en el cofre del molino «para no tenerla en casa»: enlaza con dlg.ile.waiting.1 («Si el anciano te habló del cofre del molino...») y con el cofre de los Prados de Ceniza (§2.5). Segunda lectura: no es desinterés, es culpa (§5.6, §10).
Los Brutos: report.1 los llama «jornaleros antes de que el maizal los devolviera», según §2.5. El jugador puede leerlo como compasión o como aviso de que el maizal cobra vidas.
Sin cambios estructurales: entry rules, ids de nodo, condiciones, retratos, on_enter, opciones y etiquetas existentes se conservan. Se amplían los cuatro nodos a 3 páginas como permite el ticket.
---

## 2 · Hermana Ile (`npc_ile`)
### Entry rules
[
  {
    "conditions": { "flag": { "key": "main.mq_05_done", "equals": true } },
    "node": "ile_final"
  },
  {
    "conditions": {
      "all": [
        { "flag": { "key": "main.mq_03_done", "equals": true } },
        { "flag": { "key": "main.mq_04_done", "equals": true } }
      ]
    },
    "node": "ile_both_done"
  },
  {
    "conditions": { "flag": { "key": "main.mq_03_done", "equals": true } },
    "node": "ile_after_pit"
  },
  {
    "conditions": { "flag": { "key": "main.mq_04_done", "equals": true } },
    "node": "ile_after_warden"
  },
  {
    "conditions": { "flag": { "key": "world.well_seal_removed", "equals": true } },
    "node": "ile_after_seal"
  },
  {
    "conditions": { "all": [{ "ref": "ile_can_receive_key" }] },
    "node": "ile_waiting_key"
  },
  {
    "conditions": { "quest_state": { "id": "mq_02_sealed_well", "state": "active", "stage_min": 1 } },
    "node": "ile_waiting_info"
  },
  { "node": "ile_intro" }
]
### Nodes
{
  "ile_intro": {
    "speaker_key": "npc.ile.name",
    "portrait_id": "ile_neutral",
    "text_pages": ["dlg.ile.intro.1", "dlg.ile.intro.2"],
    "options": [
      {
        "text_id": "dlg.ile.intro.opt.lore",
        "effects": [{ "set_flag": { "key": "dlg.met_ile", "value": true } }],
        "next": "ile_lore"
      },
      {
        "text_id": "dlg.ile.intro.opt.leave",
        "effects": [{ "set_flag": { "key": "dlg.met_ile", "value": true } }],
        "next": "end"
      }
    ]
  },
  "ile_lore": {
    "speaker_key": "npc.ile.name",
    "portrait_id": "ile_tense",
    "text_pages": ["dlg.ile.lore.1", "dlg.ile.lore.2"],
    "on_enter": [{ "set_flag": { "key": "dlg.met_ile", "value": true } }],
    "auto_next": false,
    "next": "end"
  },
  "ile_waiting_info": {
    "speaker_key": "npc.ile.name",
    "portrait_id": "ile_tense",
    "text_pages": ["dlg.ile.waiting.1"],
    "on_enter": [{ "set_flag": { "key": "dlg.met_ile", "value": true } }],
    "auto_next": false,
    "next": "end"
  },
  "ile_waiting_key": {
    "speaker_key": "npc.ile.name",
    "portrait_id": "ile_tense",
    "text_pages": ["dlg.ile.waiting.1"],
    "on_enter": [{ "set_flag": { "key": "dlg.met_ile", "value": true } }],
    "options": [
      {
        "text_id": "dlg.ile.opt.deliver",
        "conditions": { "all": [{ "ref": "ile_can_receive_key" }] },
        "visible_when_locked": false,
        "effects": [
          { "deliver_item": { "quest": "mq_02_sealed_well", "stage": 3, "item": "quartz_key", "count": 1 } },
          { "set_flag": { "key": "world.well_seal_removed", "value": true } }
        ],
        "next": "end"
      },
      { "text_id": "dlg.ile.opt.not_yet", "next": "end" }
    ]
  },
  "ile_after_seal": {
    "speaker_key": "npc.ile.name",
    "portrait_id": "ile_after",
    "text_pages": ["dlg.ile.after_seal.1"],
    "on_enter": [{ "set_flag": { "key": "dlg.met_ile", "value": true } }],
    "auto_next": false,
    "next": "end"
  },
  "ile_after_pit": {
    "speaker_key": "npc.ile.name",
    "portrait_id": "ile_after",
    "text_pages": ["dlg.ile.after_pit.1", "dlg.ile.after_pit.2"],
    "on_enter": [{ "set_flag": { "key": "dlg.met_ile", "value": true } }],
    "auto_next": false,
    "next": "end"
  },
  "ile_after_warden": {
    "speaker_key": "npc.ile.name",
    "portrait_id": "ile_after",
    "text_pages": ["dlg.ile.after_warden.1", "dlg.ile.after_warden.2"],
    "on_enter": [{ "set_flag": { "key": "dlg.met_ile", "value": true } }],
    "auto_next": false,
    "next": "end"
  },
  "ile_both_done": {
    "speaker_key": "npc.ile.name",
    "portrait_id": "ile_after",
    "text_pages": ["dlg.ile.both_done.1", "dlg.ile.both_done.2"],
    "on_enter": [{ "set_flag": { "key": "dlg.met_ile", "value": true } }],
    "auto_next": false,
    "next": "end"
  },
  "ile_final": {
    "speaker_key": "npc.ile.name",
    "portrait_id": "ile_after",
    "text_pages": ["dlg.ile.final.1", "dlg.ile.final.2"],
    "on_enter": [{ "set_flag": { "key": "dlg.met_ile", "value": true } }],
    "auto_next": false,
    "next": "end"
  }
}
### Decisiones creativas y pistas justas
Prioridad de entrada: las cuatro reglas nuevas van antes de las existentes y en el orden pedido: mq_05_done → ile_final; mq_03_done y mq_04_done → ile_both_done; mq_03_done → ile_after_pit; mq_04_done → ile_after_warden. Así, tras el Rey Ciego siempre se oye la confesión final; con ambos custodios muertos, la sospecha; con uno solo, la grieta correspondiente. ile_after_seal conserva su función de primer retorno tras abrir el pozo.
Reescritura de nodos existentes: intro.2 incorpora la pista «las marcadas que vuelven no traen buenas noticias» (§4, §10). lore.2 añade «llevo diez años aquí» (destierro de Ile a vigilar el pozo, §3.3) y recuerda que la llave la guardó el Anciano (§2.5). waiting.1 es una única clave compartida por ile_waiting_info y ile_waiting_key, como en el original. after_seal.1 mantiene el tono culpable. No se añaden páginas a los nodos existentes.
ile_after_pit (tras mq_03_done, Nodriza): la primera grieta. Ile deduce que lo del fondo «era una mujer marcada, como tú» y remata con «Y no preguntaste su nombre» (§2.2: la Nodriza es Maren, una marcada de Vado Ceniza; §4: «no preguntaste su nombre»; §6.2; §10). Doble lectura: reproche compasivo o constatación de que Sela ya no distingue entre monstruo y víctima.
ile_after_warden (tras mq_04_done, Centinela): «Fue un hombre que guardaba la primera vigilia, la del alba, y tú le has quitado lo que juraba guardar» nombra el Filo del Alba sin tecnicismos (§2.2: el Centinela guardaba la veta; parte del juramento «la vigilia (el alba)»; legendaria sun_edge; §6.2).
ile_both_done: con ambos hechos, la sospecha crece: «Estás haciendo un inventario, forastera, y no es el de una peregrina» (§6.2). Sigue sin acusar de forma explícita.
ile_final (tras mq_05_done): Ile confiesa que la reconoció el primer día, que fue novicia en la abadía y la cuidó de niña (coherente con §3.2: Sela creció en la abadía desde los 7 años, y con §3.3: Ile fue desterrada hace diez años) y que no espera que rece por su madre. Cierra con «que la Madre te reciba como mereces». No dice «Sela es la villana»: la revelación explícita queda reservada a abbess_reveal (§6.4).
Los cuatro nodos nuevos son de continuación (next: "end", auto_next: false), con on_enter sobre el flag existente dlg.met_ile, 2 páginas máximo, retrato existente ile_after y claves nuevas snake_case.
---

## 3 · Molinero Basto (`npc_miller_basto`)
### Entry rules
[
  { "conditions": { "ref": "basto_after_deal" }, "node": "basto_after_deal" },
  { "conditions": { "ref": "basto_after_refuse" }, "node": "basto_after_refuse" },
  { "conditions": { "ref": "ord_toll_pending" }, "node": "basto_waiting" },
  { "conditions": { "ref": "basto_can_offer" }, "node": "basto_offer" },
  { "node": "basto_idle" }
]
### Nodes
{
  "basto_idle": {
    "speaker_key": "npc.miller_basto.name",
    "portrait_id": "basto_neutral",
    "text_pages": ["dlg.basto.idle.1"],
    "auto_next": false,
    "next": "end"
  },
  "basto_offer": {
    "speaker_key": "npc.miller_basto.name",
    "portrait_id": "basto_neutral",
    "text_pages": ["dlg.basto.offer.1"],
    "options": [
      {
        "text_id": "dlg.basto.opt.accept",
        "effects": [
          { "start_quest": "sq_01_mill_toll" },
          { "set_flag": { "key": "dlg.met_basto", "value": true } }
        ],
        "next": "basto_accepted"
      },
      { "text_id": "dlg.basto.opt.decline", "next": "end" }
    ]
  },
  "basto_accepted": {
    "speaker_key": "npc.miller_basto.name",
    "portrait_id": "basto_neutral",
    "text_pages": ["dlg.basto.accepted.1"],
    "auto_next": false,
    "next": "end"
  },
  "basto_waiting": {
    "speaker_key": "npc.miller_basto.name",
    "portrait_id": "basto_neutral",
    "text_pages": ["dlg.basto.waiting.1"],
    "auto_next": false,
    "next": "end"
  },
  "basto_after_deal": {
    "speaker_key": "npc.miller_basto.name",
    "portrait_id": "basto_bitter",
    "text_pages": ["dlg.basto.after_deal.1"],
    "auto_next": false,
    "next": "end"
  },
  "basto_after_refuse": {
    "speaker_key": "npc.miller_basto.name",
    "portrait_id": "basto_grateful",
    "text_pages": ["dlg.basto.after_refuse.1"],
    "auto_next": false,
    "next": "end"
  }
}
### Decisiones creativas y pistas justas
basto_offer: «Si no las paga nadie, se llevará el molino... y algo más» y «este molino debe algo más que el molino, y lo que debe no se muele» (biblia §4 y §10: pagar no es caridad; el molino debe «algo más que el molino»). Doble lectura: hipérbole de un deudor desesperado o prenda real sobre algo más que la piedra (la deuda como palanca de la Iglesia, §5.6).
basto_after_deal: «No has pagado mi deuda: has comprado tu entrada». Deja fijada la doble lectura del peaje (§7: pagar compra una línea en el Libro del Sello y abre las puertas interiores; §4). Basto no agradece: sabe que el nombre de Sela vale más en el Libro que el suyo.
basto_after_refuse: el molino respira, pero «la Iglesia apunta igual al que paga y al que no; solo cambia la página del Libro. Tú ya no estás dentro de sus puertas» (§7: negarse deja fuera del Libro; §10).
basto_idle, basto_accepted, basto_waiting: reescritas conservando la estructura de una página y las dos opciones con sus efectos (start_quest sq_01_mill_toll + set_flag dlg.met_basto; «Lo arreglo» / «No es mi problema»). Se mantiene el sabor «que el Sello te acompañe» como eco de la Iglesia que todos dan por natural.
---

## 4 · Recaudador Ordo (`npc_collector_ord`)
### Entry rules
[
  { "conditions": { "ref": "ord_toll_pending" }, "node": "ord_toll" },
  { "node": "ord_idle" }
]
### Nodes
{
  "ord_idle": {
    "speaker_key": "npc.collector_ord.name",
    "portrait_id": "ord_neutral",
    "text_pages": ["dlg.ord.idle.1"],
    "auto_next": false,
    "next": "end"
  },
  "ord_toll": {
    "speaker_key": "npc.collector_ord.name",
    "portrait_id": "ord_neutral",
    "text_pages": ["dlg.ord.toll.1"],
    "options": [
      {
        "text_id": "dlg.ord.opt.pay",
        "conditions": { "coins_min": 150 },
        "visible_when_locked": true,
        "locked_text_id": "ui.reason.not_enough_coins",
        "effects": [
          { "remove_coins": 150 },
          { "set_flag": { "key": "side.mill_deal", "value": true } }
        ],
        "next": "ord_paid"
      },
      {
        "text_id": "dlg.ord.opt.refuse",
        "effects": [{ "set_flag": { "key": "side.mill_refused", "value": true } }],
        "next": "ord_refused"
      }
    ]
  },
  "ord_paid": {
    "speaker_key": "npc.collector_ord.name",
    "portrait_id": "ord_neutral",
    "text_pages": ["dlg.ord.paid.1"],
    "auto_next": false,
    "next": "end"
  },
  "ord_refused": {
    "speaker_key": "npc.collector_ord.name",
    "portrait_id": "ord_angry",
    "text_pages": ["dlg.ord.refused.1"],
    "auto_next": false,
    "next": "end"
  }
}
### Decisiones creativas y pistas justas
Reescritura: ord_idle presenta el Libro del Sello abierto y las cuentas del molino; ord_toll enuncia la regla de la casa con todas sus letras: «quien paga el peaje, entra en la Iglesia; quien se niega, se queda fuera», y aclara que «no es caridad... es una línea con tu nombre al lado» (§2.4: el Libro registra quién debe y quién paga; pagar compra una línea, una hija de la casa con derecho a cruzar las puertas interiores; §4, §7, §10).
ord_paid: «He anotado tu nombre en el Libro del Sello», la pista textual de la biblia §4 («He anotado tu nombre»). La puerta que se abre «no se cierra con aldabas» tiene segunda lectura: es derecho de paso, no perdón.
ord_refused: «Lo recordaré. Y la Iglesia también» (§4, §10) y la consecuencia de quedar fuera del Libro y de las puertas (§7). Ordo no grita ni insulta: anota.
Sin cambios mecánicos: mismas dos opciones con las etiquetas existentes, coins_min: 150, visible_when_locked: true, locked_text_id: ui.reason.not_enough_coins, efectos remove_coins: 150 + set_flag side.mill_deal y set_flag side.mill_refused, mismos nodos de destino (ord_paid, ord_refused) y mismos retratos (ord_neutral, ord_angry).
---

## 5 · Mara, la mercader (`npc_merchant_mara`)
### Entry rules
[
  { "conditions": { "ref": "mara_shop_closed" }, "node": "mara_closed" },
  { "node": "mara_shop" }
]
### Nodes
{
  "mara_closed": {
    "speaker_key": "npc.merchant_mara.name",
    "portrait_id": "mara_neutral",
    "text_pages": ["shop.closed_night"],
    "auto_next": false,
    "next": "end"
  },
  "mara_shop": {
    "speaker_key": "npc.merchant_mara.name",
    "portrait_id": "mara_neutral",
    "text_pages": ["dlg.mara.greet.1"],
    "options": [
      {
        "text_id": "dlg.mara.opt.shop",
        "effects": [{ "open_shop": "shop_vado" }],
        "next": "end"
      },
      { "text_id": "dlg.mara.opt.lore", "next": "mara_lore" },
      { "text_id": "dlg.common.farewell", "next": "end" }
    ]
  },
  "mara_lore": {
    "speaker_key": "npc.merchant_mara.name",
    "portrait_id": "mara_neutral",
    "text_pages": ["dlg.mara.lore.1", "dlg.mara.lore.2"],
    "auto_next": false,
    "next": "end"
  }
}
### Decisiones creativas y pistas justas
mara_shop: conserva «Ver tienda» (efecto open_shop shop_vado) y «Despedirse», y añade entre ambas la opción nueva «¿De dónde sale todo esto?» (dlg.mara.opt.lore), sin efectos y con destino mara_lore. Las tres opciones no llevan condiciones: se muestran siempre en todo estado alcanzable (2–3 opciones, §8.2 y §8.3).
mara_lore: nodo nuevo de continuación (next: "end", auto_next: false), 2 páginas, retrato existente mara_neutral. Mara confiesa que vende «lo que la Iglesia entierra para no bendecirlo» y reliquias «que subió del pozo» (§4: vende lo que la Iglesia no quiere ver salir; §10). La pista de las marcadas aparece literalmente: «Las marcadas son mi mejor clientela... Hasta que dejan de comprar. Entonces sé que la Sima ha cerrado la cuenta» (§4, §10). Doble lectura: negocianta pragmática o alguien que sabe perfectamente cuál es el destino de sus clientas y lo cobra igual.
mara_closed: intacto; sigue mostrando shop.closed_night («La tienda está cerrada a esta hora.»), texto que la biblia §8.1 manda conservar tal cual.
dlg.mara.greet.1: reescrita; menciona reliquias del pozo y que «el género no pregunta de dónde vienes... y yo tampoco», sin desvelar nada.
---

## 6 · CLAVES FINALES
Bloque único con todas las claves de locale referenciadas por este paquete: las 21 reescritas, las 19 nuevas y las 19 que se conservan tal cual (nombres de NPC, etiquetas de opciones existentes,`ui.reason.not_enough_coins`y`shop.closed_night`). Listo para copiar.
{
  "npc.ile.name": "Hermana Ile",
  "npc.collector_ord.name": "Recaudador Ordo",
  "npc.miller_basto.name": "Molinero Basto",
  "npc.merchant_mara.name": "Mara, la mercader",
  "npc.elder_vado.name": "Anciano de Vado Ceniza",
  "dlg.common.farewell": "Despedirse",
  "dlg.common.leave": "Marcharse",
  "dlg.elder.intro.1": "No me digas tu nombre, forastera. Aquí los nombres se gastan pronto y el tuyo no me hace falta para saber por qué has venido.",
  "dlg.elder.intro.2": "¿Oyes eso? No es el viento en el maizal. Algo roe bajo la tierra desde que sellaron el pozo, hace veinte años; solo que desde que tú pisaste el pueblo late más deprisa. Y no escondas la mano izquierda: te la he mirado cuando creías que yo miraba el cereal.",
  "dlg.elder.intro.3": "Empieza por los Prados de Ceniza. Los Brutos de ceniza salen al atardecer; si no has visto dos, aún no has mirado de verdad. Vuelve cuando el maizal esté más callado y me cuentas qué has oído tú.",
  "dlg.elder.opt.accept": "Lo comprobaré",
  "dlg.elder.waiting.1": "Los Brutos de ceniza salen al atardecer, cuando la luz cae sobre el maizal. Si no has visto dos, aún no has mirado de verdad.",
  "dlg.elder.waiting.2": "No me mires así. Yo oigo el eco; tú lo haces callar. Cada vez que pisas los Prados, la tierra respira más hondo, como si te reconociera. No sé si eso es bendición o deuda, y a estas alturas no quiero saberlo.",
  "dlg.elder.waiting.3": "Vuelve cuando hayas callado a dos. Entonces hablaremos de lo que hay debajo, y de por qué el pozo empezó a hablar justo el año en que dejé de firmar lo que la Iglesia me ponía delante.",
  "dlg.elder.report.1": "Dos Brutos menos... y el suelo sigue temblando. Eran jornaleros antes de que el maizal los devolviera; la ceniza no perdona ni a quien la trabaja. Has callado dos bocas, no la que habla debajo.",
  "dlg.elder.report.2": "El eco empezó con el pozo, hace veinte años, y llevaba tiempo dormido. Ahora despierta contigo cerca, más fuerte que ayer, más fuerte que cuando llegaste. Como si te conociera.",
  "dlg.elder.report.3": "Ve con la hermana Ile; ella sabe qué hay bajo el sello y qué llave lo abre. Yo ya he oído bastante por hoy. Y no me enseñes la marca: con saber que está ahí tengo.",
  "dlg.elder.after_quest.1": "El pozo ya no es asunto mío. Lo dije hace veinte años y lo digo hoy, delante de ti: que lo abra quien sepa y que lo cierre quien pueda.",
  "dlg.elder.after_quest.2": "La llave de cuarzo la escondí en el cofre del molino, entre los Prados y la harina. No fue para guardarla de la Iglesia; fue para no tenerla en casa. Habla con la hermana Ile, y no dejes que su fe te cueste la vida.",
  "dlg.elder.after_quest.3": "Y no me digas tu nombre. No lo he preguntado nunca y no voy a empezar hoy. He mirado la mano izquierda de demasiada gente para mirar ahora la tuya sin que me tiemble algo por dentro.",
  "dlg.ile.intro.1": "Así que eres tú la forastera de la marca de cristal. No hace falta que me enseñes la palma; se te nota en cómo cierras el puño. Escúchame bien: no te acerques al pozo.",
  "dlg.ile.intro.2": "El sello que lo cubre no es una superstición de pueblo. Debajo hay algo que la Iglesia prefirió enterrar cuando dejó de saber contenerlo. Y las marcadas que vuelven, forastera, nunca traen buenas noticias.",
  "dlg.ile.intro.opt.lore": "¿Qué es el sello?",
  "dlg.ile.intro.opt.leave": "Me voy",
  "dlg.ile.lore.1": "Cuarzo vivo. No es piedra que espera: crece donde la gente reza demasiado, donde la deuda se apila y donde el suelo deja de ser suelo. La Iglesia lo llama milagro cuando le conviene y lo sella cuando le estorba.",
  "dlg.ile.lore.2": "El anciano cree que la fe lo contiene. Yo llevo diez años aquí y solo sé que la llave la guardó él, y que quien guarda una llave también guarda el motivo. Si quieres abrir el pozo, pregúntale qué esconde.",
  "dlg.ile.waiting.1": "El sello sigue intacto, y no aguantará mucho el ritmo del eco. Si el anciano te habló del co
fre del molino, tráeme la llave de cuarzo. Sin ella no abro el pozo ni aunque me lo pidas de rodillas.",
  "dlg.ile.opt.deliver": "Entregar la llave de cuarzo",
  "dlg.ile.opt.not_yet": "Todavía no",
  "dlg.ile.after_seal.1": "El sello ha caído. Llevo diez años rezando para que aguantara y un solo gesto tuyo lo ha abierto. Lo que baje por la Sima ya no será culpa mía... ni tuya, si tienes suerte. La suerte no es lo que más abunda aquí abajo.",
  "dlg.ile.after_pit.1": "Has vuelto de la Sima y traes el frío pegado a la ropa. Dime, ¿cómo era? La Iglesia lleva veinte años predicando garras y escarcha. Seguro que has encontrado justo eso.",
  "dlg.ile.after_pit.2": "Pero era una mujer marcada, ¿verdad? Como tú. Como todas las que este pueblo entrega y luego llama monstruos. Y no preguntaste su nombre. Claro que no: a los monstruos no se les pregunta; a las hijas de aquí, tampoco.",
  "dlg.ile.after_warden.1": "Vienes de la Vega con el filo todavía caliente. El Filo del Alba. No lo digas, lo huelo en tu casaca y en el polvo de las botas. Ese hombre no era una cueva, por mucho que la Iglesia lo predique como tal.",
  "dlg.ile.after_warden.2": "Fue un hombre que guardaba la primera vigilia, la del alba, y tú le has quitado lo que juraba guardar. No sé si sabes lo que eso significa. Yo rezo por lo que queda del juramento; no por quien lo arranca de cuajo.",
  "dlg.ile.both_done.1": "La Sima y la Vega. Las dos en la misma semana. La mujer del fondo, el hombre que guardaba el alba. Estás haciendo un inventario, forastera, y no es el de una peregrina.",
  "dlg.ile.both_done.2": "He rezado para que el sello aguantara y te he visto abrirlo sin temblar. Ahora rezo para entender qué estás juntando. No me contestes todavía; lo que tengo en la cabeza no sabría perdonarlo aún.",
  "dlg.ile.final.1": "Te reconocí el primer día. No por la espada mellada ni por la casaca: por cómo cerraste el puño sobre la marca cuando me oíste decir «sello». Fui novicia en la abadía de Alto Sello. Te cuidé de niña, Sela. Te daba la cena cuando la Abadesa te dejaba sin ella por hacer preguntas.",
  "dlg.ile.final.2": "Tu madre tenía un nombre antes de ser la Nodriza, y el hombre que guardaba el alba también; tú no preguntaste ninguno. No espero que reces por ella. Yo llevo diez años velando este pozo como penitencia por no haberte retenido. Vuelve a Alto Sello. Ya sabes qué altar te espera. Y que la Madre te reciba como mereces.",
  "dlg.ord.idle.1": "La Iglesia no me paga por conversar con forasteras. Tengo el Libro del Sello abierto, la tinta fresca y las cuentas del molino sin cerrar. Vuelve cuando tengas algo que debas al molino... o algo que pagar.",
  "dlg.ord.toll.1": "El molino de Basto debe 150 monedas a la Iglesia, y yo no cobro en harina. La regla está en el Libro del Sello y no la escribí yo: quien paga el peaje, entra en la Iglesia; quien se niega, se queda fuera. No es caridad, forastera; es una línea con tu nombre al lado. Tú decides.",
  "dlg.ord.opt.pay": "Pagar el peaje (150 monedas)",
  "dlg.ord.opt.refuse": "No vas a cobrar nada",
  "dlg.ord.paid.1": "Trato hecho. He anotado tu nombre en el Libro del Sello, con la fecha de hoy y las 150 monedas al lado. La Iglesia no olvida a quien paga sus deudas, y a ti acaba de abrirte una puerta que no se cierra con aldabas. Que el Sello te sea leve.",
  "dlg.ord.refused.1": "Lo recordaré. Y la Iglesia también. El Libro del Sello tiene una página en blanco para cada forastera que se niega a pagar, y la tuya acaba de empezar. Quien no paga el peaje se queda fuera; que no digas luego que no te avisé.",
  "dlg.basto.idle.1": "El molino gira mientras haya grano. Hoy no es buen día para charlas, forastera: el saco está a medias y el recaudador ya me ha mirado la puerta dos veces.",
  "dlg.basto.offer.1": "El recaudador quiere 150 monedas que no tengo. Si no las paga nadie, se llevará el molino... y algo más. No es una forma de hablar: este molino debe algo más
que el molino, y lo que debe no se muele. Piénsalo, forastera. Yo ya no tengo con qué pagar.",
  "dlg.basto.opt.accept": "Lo arreglo",
  "dlg.basto.opt.decline": "No es mi problema",
  "dlg.basto.accepted.1": "Ordo suele estar en la plaza antes del anochecer; cuando cae el sol cierra el Libro y no atiende razones. Habla con él y que el Sello te acompañe. Yo no tengo nada que darte salvo harina y las gracias.",
  "dlg.basto.waiting.1": "Habla con Ordo antes del anochecer. Yo bastante tengo con no deber también la harina. Si no pagas tú, nadie va a hacerlo por mí; y el molino no gira solo.",
  "dlg.basto.after_deal.1": "La Iglesia ya tiene su dinero... y tú lo diste. No has pagado mi deuda: has comprado tu entrada. Yo he salvado el molino, sí, pero en el Libro del Sello tu nombre pesa más que el mío. No esperes que te lo agradezca.",
  "dlg.basto.after_refuse.1": "Ordo se fue con las manos vacías y el molino todavía respira. Gracias. No sé qué le habrás dicho en la plaza, pero la Iglesia apunta igual al que paga y al que no; solo cambia la página del Libro. Tú ya no estás dentro de sus puertas. Que el Sello te sea leve, si puede serlo.",
  "dlg.mara.greet.1": "Bienvenida al bazar, forastera. Tengo lo que se puede vender sin que la Iglesia pregunte de dónde salió: frascos, sal, hierro y alguna reliquia que subió del pozo antes de que lo taparan. Mira con calma. El género no pregunta de dónde vienes... y yo tampoco.",
  "dlg.mara.opt.shop": "Ver tienda",
  "dlg.mara.opt.lore": "¿De dónde sale todo esto?",
  "dlg.mara.lore.1": "¿De dónde sale? Del fondo. Del pozo, de la Sima y de lo que la Iglesia entierra para no bendecirlo. Ella llama milagro a lo que saca del altar y herejía a lo que sale del barro; yo vendo lo uno y lo otro al mismo precio, sin preguntar.",
  "dlg.mara.lore.2": "Las marcadas son mi mejor clientela. Llegan con la palma fría, compran savia para aguantar otra noche y se van sin mirar atrás. Hasta que dejan de comprar. Entonces sé que la Sima ha cerrado la cuenta. Tú llevas la palma fría, forastera; mientras pagues, aquí tendrás lo que necesites.",
  "shop.closed_night": "La tienda está cerrada a esta hora.",
  "ui.reason.not_enough_coins": "Sin monedas suficientes"
}
---

## 7 · AUTOCOMPROBACIÓN
Comprobaciones ejecutadas sobre este archivo (parser de los bloques JSON + integración en copia temporal de`schemas/`fuera del repositorio, ejecutando`check_schemas.py`):
(a) Opciones visibles en todo estado alcanzable: cada nodo de decisión muestra 2–3 opciones en todos sus estados alcanzables:
elder_intro: 2 opciones sin condiciones.
ile_intro: 2 opciones sin condiciones (ambas con set_flag dlg.met_ile).
ile_waiting_key: 2 opciones; solo se entra por la regla ile_can_receive_key, así que «Entregar la llave de cuarzo» está visible y «Todavía no» siempre está visible.
basto_offer: 2 opciones sin condiciones.
ord_toll: 2 opciones; «Pagar el peaje (150 monedas)» usa visible_when_locked: true con locked_text_id: ui.reason.not_enough_coins, por lo que cuenta como mostrada también sin monedas; «No vas a cobrar nada» se muestra siempre.
mara_shop: 3 opciones sin condiciones (Ver tienda, ¿De dónde sale todo esto?, Despedirse).
Resultado: 6 nodos de decisión, entre 2 y 3 opciones visibles en todos los casos.
elder_intro: 2 opciones sin condiciones.
ile_intro: 2 opciones sin condiciones (ambas con set_flag dlg.met_ile).
ile_waiting_key: 2 opciones; solo se entra por la regla ile_can_receive_key, así que «Entregar la llave de cuarzo» está visible y «Todavía no» siempre está visible.
basto_offer: 2 opciones sin condiciones.
ord_toll: 2 opciones; «Pagar el peaje (150 monedas)» usa visible_when_locked: true con locked_text_id: ui.reason.not_enough_coins, por lo que cuenta como mostrada también sin monedas; «No vas a cobrar nada» se muestra siempre.
mara_shop: 3 opciones sin condiciones (Ver tienda, ¿De dónde sale todo esto?, Despedirse).
Resultado: 6 nodos de decisión, entre 2 y 3 opciones visibles en todos los casos.
(b) Alcanzabilidad, ciclos y longitud de caminos: los 26 nodos del paquete (Anciano 4, Ile 9, Basto 6, Ordo 4, Mara 3) aparecen todos en alguna entry_rule del NPC correspondiente o son destino de un next/opción desde uno alcanzable. No hay ciclos: todos los next apuntan a end o a un nodo nuevo de continuación que termina en end; el camino más largo es de 2 pasos hasta end (≤ 32). No se reutiliza ningún id de nodo entre NPCs ni con npc_abbess_alto.
(c) Claves de locale: todas las claves citadas en speaker_key, text_pages, text_id y locked_text_id de los cinco NPC están en CLAVES FINALES (59 claves: 21 reescritas, 19 nuevas y 19 conservadas tal cual), y todas las claves de CLAVES FINALES están citadas por el paquete: 0 ausentes y 0 sobrantes. Las claves nuevas son snake_case con prefijo de dominio (dlg.elder.intro.2/3, dlg.elder.waiting.2/3, dlg.elder.report.2/3, dlg.elder.after_quest.2/3, dlg.ile.after_pit.1/2, dlg.ile.after_warden.1/2, dlg.ile.both_done.1/2, dlg.ile.final.1/2, dlg.mara.opt.lore, dlg.mara.lore.1/2).
(d) Conservación de lo existente: no se ha cambiado ninguna etiqueta de opción existente (Lo comprobaré, Marcharse, ¿Qué es el sello?, Me voy, Entregar la llave de cuarzo, Todavía no, Lo arreglo, No es mi problema, Pagar el peaje (150 monedas), No vas a cobrar nada, Ver tienda, Despedirse), ni efectos, flags, condiciones, recompensas, portrait_id, on_enter o auto_next de los nodos y opciones preexistentes. No se añaden flags nuevos. shop.closed_night y ui.reason.not_enough_coins se conservan literalmente.
Integración de prueba (copia temporal de schemas/ fuera del repositorio, sin tocar schemas/*.json ni locales/locale.es.json): se sustituyeron los 5 NPCs y se aplicó CLAVES FINALES sobre la copia; check_schemas.py devolvió código 0: OK · 15 JSON válidos · 167 claves de texto cubiertas · 6 NPCs · 29 nodos (7 decisión, 22 continuación) · opciones por decisión: 2..3 · nodos con on_enter: 12 · portraits: 12 (abbess_neutral, basto_bitter, basto_grateful, basto_neutral, elder_neutral, elder_tense, ile_after, ile_neutral, ile_tense, mara_neutral, ord_angry, ord_neutral) · errores: 0
Límites de la prueba: la comprobación es estática (esquemas, grafo y claves); no sustituye a una prueba de juego con personas ni a la revisión independiente de QA. La integración real en schemas/dialogues.json y locales/locale.es.json sigue pendiente y corresponde al ticket de integración.