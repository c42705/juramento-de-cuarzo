03 · Misiones, finales y objetos — FinalCristal
Ticket: FC-041 — Guion · misiones, finales y descripciones de objetos
Owner: @studio-design-3 (perfil narrative-designer)
Fecha: 2026-12-19
Fuente de verdad: docs/projects/finalcristal/narrative/00-biblia-narrativa.md (dirección C, «Los tres que no cerraron los ojos»)
Presupuesto: 0 EUR externos · sin gasto
Reserva de escritura: solo este archivo (docs/projects/finalcristal/narrative/03-misiones-finales-objetos.md). No se tocan schemas/*.json ni locales/locale.es.json (integración en ticket 06).
## 1 · Decisiones por dominio
### 1.1 Misiones (`quest.*.desc`)
Solo se reescriben las seis`desc_key`. Se conservan`quest.*.name`,`branch_label_key`,`branch.pay`,`branch.refuse`y recompensas (biblia §8.1). El tono es de pista y doble lectura: los custodios se presentan como custodios que guardan una vigilia, no como bestias, y el eco reconoce a la marcada sin nombrarla (biblia §2.2, §2.5, §6.1–6.3, §10). Ninguna descripción dice que Sela sea la villana.
| Clave | Intención (biblia) |
| --- | --- |
| `quest.mq_01_echo.desc` | El anciano la prueba; el eco del maizal despierta tras años callado y calla al pasar ella, pista de reconocimiento sin nombrar la marca (§2.5, §4, §6.1, §10). |
| `quest.mq_02_sealed_well.desc` | La llave del cofre del molino; Ile retira el sello; la boca antigua de la Sima y lo que se enterró hace veinte años (§2.5, §3.3, §4). |
| `quest.mq_03_into_the_pit.desc` | La Nodriza como custodia que cría, no como bestia; descender y arrancarle el colmillo; Sela parece conocer el camino mejor de lo que dice (§2.2, §4, §6.2, §10). |
| `quest.mq_04_warden_of_quartz.desc` | El Centinela guarda la primera vigilia; la Iglesia lo llama monstruo; de su mano se toma el Filo del Alba (§2.2, §6.2, §10). |
| `quest.mq_05_blind_king.desc` | Alto Sello, la Abadesa que espera a la Cuarta y el último custodio que no cierra los ojos; cierre con «Sube entera» sin revelar el plan (§2.4, §4, §6.3, §10). |
| `quest.sq_01_mill_toll.desc` | El peaje de 150 monedas, el Libro del Sello y la regla «quien paga el peaje, entra en la Iglesia»; negarse deja fuera; la deuda del molino también es la suya (§2.4, §4, §7, §10). |

Clave
Intención (biblia)
`quest.mq_01_echo.desc`
El anciano la prueba; el eco del maizal despierta tras años callado y calla al pasar ella, pista de reconocimiento sin nombrar la marca (§2.5, §4, §6.1, §10).
`quest.mq_02_sealed_well.desc`
La llave del cofre del molino; Ile retira el sello; la boca antigua de la Sima y lo que se enterró hace veinte años (§2.5, §3.3, §4).
`quest.mq_03_into_the_pit.desc`
La Nodriza como custodia que cría, no como bestia; descender y arrancarle el colmillo; Sela parece conocer el camino mejor de lo que dice (§2.2, §4, §6.2, §10).
`quest.mq_04_warden_of_quartz.desc`
El Centinela guarda la primera vigilia; la Iglesia lo llama monstruo; de su mano se toma el Filo del Alba (§2.2, §6.2, §10).
`quest.mq_05_blind_king.desc`
Alto Sello, la Abadesa que espera a la Cuarta y el último custodio que no cierra los ojos; cierre con «Sube entera» sin revelar el plan (§2.4, §4, §6.3, §10).
`quest.sq_01_mill_toll.desc`
El peaje de 150 monedas, el Libro del Sello y la regla «quien paga el peaje, entra en la Iglesia»; negarse deja fuera; la deuda del molino también es la suya (§2.4, §4, §7, §10).
### 1.2 Finales (`ending.*.epilogue`)
Tres epílogos de 50–90 palabras, segunda persona, tono sentencioso, español de España, sin signos de admiración, con revelación explícita de que Sela no vino a salvar sino a cobrar/heredar/reinar, y con la lógica exacta de cada rama del peaje (biblia §7). Funcionan sin haber leído`abbess_reveal`(§6.4). Se conservan`ending.*.name`.
| Clave | Rama (biblia §7) |
| --- | --- |
| `ending.ending_shatter.epilogue` | Pagó el peaje (`side.mill_deal`): línea en el Libro, entrada en la Iglesia, juramento roto desde dentro, el Rey Ciego cierra los ojos, la Madre recuerda y el mundo se cristaliza con Sela a la cabeza; herencia, no salvación. |
| `ending.ending_seal.epilogue` | Se negó a pagar (`side.mill_refused`): fuera del Libro y de la Iglesia, solo la puerta de abajo; mata a la Nodriza, ocupa su silla, la Sima queda vacía y el sello se mantiene; coronación, no sacrificio. |
| `ending.ending_ash.epilogue` | Reserva sin rama resuelta: ni pagó ni se negó; sin línea ni pacto, el altar no reconoce a nadie; el cristal queda sin dueño, Vado Ceniza y Alto Sello se reparten la culpa; de la Cuarta no queda ni el nombre. |

Clave
Rama (biblia §7)
`ending.ending_shatter.epilogue`
Pagó el peaje (`side.mill_deal`): línea en el Libro, entrada en la Iglesia, juramento roto desde dentro, el Rey Ciego cierra los ojos, la Madre recuerda y el mundo se cristaliza con Sela a la cabeza; herencia, no salvación.
`ending.ending_seal.epilogue`
Se negó a pagar (`side.mill_refused`): fuera del Libro y de la Iglesia, solo la puerta de abajo; mata a la Nodriza, ocupa su silla, la Sima queda vacía y el sello se mantiene; coronación, no sacrificio.
`ending.ending_ash.epilogue`
Reserva sin rama resuelta: ni pagó ni se negó; sin línea ni pacto, el altar no reconoce a nadie; el cristal queda sin dueño, Vado Ceniza y Alto Sello se reparten la culpa; de la Cuarta no queda ni el nombre.
### 1.3 Objetos (`item.*.desc`)
Se conserva íntegra la información mecánica (cifras, porcentajes y las frases «Se puede usar en campo y en batalla», «Solo en batalla», «Se vende en tienda», «No se vende ni se consume») y se añade o sustituye la capa de sabor (biblia §8.1). Se conservan los`name_key`.
| Clave | Intención (biblia / ticket) |
| --- | --- |
| `item.potion_minor.desc` | La savia calma sin dormir (§0); se conserva «Restaura 40 HP…». |
| `item.potion_major.desc` | Savia concentrada de raíces que el cuarzo aún no ha tocado; se conserva «Restaura 120 HP…». |
| `item.antidote.desc` | Sal de purga que expulsa lo que el fuego y el frío dejan dentro; se conserva la lista de estados. |
| `item.crystal_splinter.desc` | Astilla que aún recuerda el golpe; se conserva «Añade 1.0 de ATB…». |
| `item.revive_ember.desc` | Ascua que devuelve el aliento al caído; se conserva «Levanta a un aliado derribado con el 30 %…». |
| `item.quartz_dust.desc` | Lo que queda de lo que el cuarzo terminó de comer; la Iglesia lo bendice como milagro (§2.1, §2.4); se conserva el uso de material. |
| `item.cracked_bolt.desc` | Perno de un mecanismo que ya no vigila (§1, vigilia); se conserva el uso de material. |
| `item.quartz_key.desc` | El anciano la escondió en el cofre del molino, la espera Ile; «no es una llave, es una deuda que cambia de mano» (§2.5, §3.2, §4). |
| `item.crystal_shard_main.desc` | Astilla arrancada al Cristal Madre; con ella se firma cada vigilia y se rompe cada juramento; reliquia de Alto Sello (§2.3); se conserva «No se vende ni se consume». |
| `item.worn_coat.desc` | Sabor sobrio; se conserva «DEF +3». |
| `item.ash_vest.desc` | Sabor sobrio; se conserva «DEF +6, HP +10». |
| `item.ember_ring.desc` | Sabor sobrio; se conserva «MAG +4». |
| `item.swift_boots.desc` | Sabor sobrio; se conserva «SPD +2». |

Clave
Intención (biblia / ticket)
`item.potion_minor.desc`
La savia calma sin dormir (§0); se conserva «Restaura 40 HP…».
`item.potion_major.desc`
Savia concentrada de raíces que el cuarzo aún no ha tocado; se conserva «Restaura 120 HP…».
`item.antidote.desc`
Sal de purga que expulsa lo que el fuego y el frío dejan dentro; se conserva la lista de estados.
`item.crystal_splinter.desc`
Astilla que aún recuerda el golpe; se conserva «Añade 1.0 de ATB…».
`item.revive_ember.desc`
Ascua que devuelve el aliento al caído; se conserva «Levanta a un aliado derribado con el 30 %…».
`item.quartz_dust.desc`
Lo que queda de lo que el cuarzo terminó de comer; la Iglesia lo bendice como milagro (§2.1, §2.4); se conserva el uso de material.
`item.cracked_bolt.desc`
Perno de un mecanismo que ya no vigila (§1, vigilia); se conserva el uso de material.
`item.quartz_key.desc`
El anciano la escondió en el cofre del molino, la espera Ile; «no es una llave, es una deuda que cambia de mano» (§2.5, §3.2, §4).
`item.crystal_shard_main.desc`
Astilla arrancada al Cristal Madre; con ella se firma cada vigilia y se rompe cada juramento; reliquia de Alto Sello (§2.3); se conserva «No se vende ni se consume».
`item.worn_coat.desc`
Sabor sobrio; se conserva «DEF +3».
`item.ash_vest.desc`
Sabor sobrio; se conserva «DEF +6, HP +10».
`item.ember_ring.desc`
Sabor sobrio; se conserva «MAG +4».
`item.swift_boots.desc`
Sabor sobrio; se conserva «SPD +2».
### 1.4 Armas (`weapon.*.desc`)
Se conservan los`name_key`, las cifras y los efectos textuales exactos de las tres legendarias (biblia §8.1). Cada legendaria se declara parte del Juramento de los Ojos Abiertos y de quién se obtuvo, sin revelar que Sela es villana (§2.2, §6.2, §10).
| Clave | Intención (biblia) |
| --- | --- |
| `weapon.worn_blade.desc` | Hoja gastada de la máscara de Sela (§3.1); se conserva «ATK +4». |
| `weapon.iron_blade.desc` | Acero honesto de tienda; se conserva «ATK +7». |
| `weapon.sun_edge.desc` | Primera parte del juramento, la vigilia (el alba); obtenida del Centinela de Cuarzo (§2.2); efectos y «ATK +14, MAG +2» literales. |
| `weapon.frost_fang.desc` | Segunda parte, la espera (la escarcha); obtenida de la Nodriza de la Sima, que cría en el fondo (§2.2); efectos y «ATK +10, MAG +8, SPD +2» literales. |
| `weapon.night_verdict.desc` | Tercera parte, el juicio (la noche); obtenida del Rey Ciego, que no cerró los ojos (§2.2); efectos y «ATK +12, SPD +3» literales. |

Clave
Intención (biblia)
`weapon.worn_blade.desc`
Hoja gastada de la máscara de Sela (§3.1); se conserva «ATK +4».
`weapon.iron_blade.desc`
Acero honesto de tienda; se conserva «ATK +7».
`weapon.sun_edge.desc`
Primera parte del juramento, la vigilia (el alba); obtenida del Centinela de Cuarzo (§2.2); efectos y «ATK +14, MAG +2» literales.
`weapon.frost_fang.desc`
Segunda parte, la espera (la escarcha); obtenida de la Nodriza de la Sima, que cría en el fondo (§2.2); efectos y «ATK +10, MAG +8, SPD +2» literales.
`weapon.night_verdict.desc`
Tercera parte, el juicio (la noche); obtenida del Rey Ciego, que no cerró los ojos (§2.2); efectos y «ATK +12, SPD +3» literales.
### 1.5 Hechizos (`spell.*.desc`)
Las ocho admiten una capa breve de sabor sin perder claridad; ninguna se deja igual. Se conserva literalmente la frase mecánica original de cada una (coste ATB, tiempo, poder, rango y efectos) y los`name_key`(biblia §8.1).
| Clave | Sabor / mecánica conservada |
| --- | --- |
| `spell.ember.desc` | Chispa que prende donde toca; se conserva la frase mecánica de fuego. |
| `spell.frost_ring.desc` | Escarcha alrededor del punto señalado; se conserva la frase mecánica de hielo y frío 3 s. |
| `spell.mend.desc` | Costura de luz; se conserva la frase mecánica de luz y curación. |
| `spell.storm_lash.desc` | Látigo que no se conforma con un objetivo; se conserva la frase mecánica de tormenta y salto. |
| `spell.night_veil.desc` | La noche cubre a los aliados; se conserva la frase mecánica de sombra y prisa 8 s. |
| `spell.crystal_judgment.desc` | Luz que dicta sentencia sin mirar la armadura; se conserva la frase mecánica de luz, penetración y poise. |
| `spell.guard_break.desc` | Golpe seco contra la guardia; se conserva la frase mecánica física, poise y aturdimiento. |
| `spell.whirl.desc` | Giro completo del arma; se conserva la frase mecánica física, empuje y poise. |

Clave
Sabor / mecánica conservada
`spell.ember.desc`
Chispa que prende donde toca; se conserva la frase mecánica de fuego.
`spell.frost_ring.desc`
Escarcha alrededor del punto señalado; se conserva la frase mecánica de hielo y frío 3 s.
`spell.mend.desc`
Costura de luz; se conserva la frase mecánica de luz y curación.
`spell.storm_lash.desc`
Látigo que no se conforma con un objetivo; se conserva la frase mecánica de tormenta y salto.
`spell.night_veil.desc`
La noche cubre a los aliados; se conserva la frase mecánica de sombra y prisa 8 s.
`spell.crystal_judgment.desc`
Luz que dicta sentencia sin mirar la armadura; se conserva la frase mecánica de luz, penetración y poise.
`spell.guard_break.desc`
Golpe seco contra la guardia; se conserva la frase mecánica física, poise y aturdimiento.
`spell.whirl.desc`
Giro completo del arma; se conserva la frase mecánica física, empuje y poise.
### 1.6 Estados (`status.*.desc`)
Los seis admiten sabor sobrio sin perder claridad; ninguno se deja igual. Se conserva literalmente la frase mecánica original y los`name_key`(biblia §8.1).
| Clave | Sabor / mecánica conservada |
| --- | --- |
| `status.burn.desc` | La piel sigue ardiendo; se conserva el daño de fuego por segundo. |
| `status.chill.desc` | El frío entumece y frena; se conserva el modificador ×0.70 / ×0.85. |
| `status.frozen.desc` | El hielo inmoviliza; se conserva la duración, el ×1.25 y la ruptura. |
| `status.haste.desc` | El pulso se acelera; se conserva ATB +25 % y movimiento +20 %. |
| `status.marked.desc` | El veredicto lo señala; se conserva +25 % de daño y +50 % de monedas. |
| `status.stagger.desc` | La guardia se quiebra; se conserva la inacción, +25 % de daño y 2.5 s. |

Clave
Sabor / mecánica conservada
`status.burn.desc`
La piel sigue ardiendo; se conserva el daño de fuego por segundo.
`status.chill.desc`
El frío entumece y frena; se conserva el modificador ×0.70 / ×0.85.
`status.frozen.desc`
El hielo inmoviliza; se conserva la duración, el ×1.25 y la ruptura.
`status.haste.desc`
El pulso se acelera; se conserva ATB +25 % y movimiento +20 %.
`status.marked.desc`
El veredicto lo señala; se conserva +25 % de daño y +50 % de monedas.
`status.stagger.desc`
La guardia se quiebra; se conserva la inacción, +25 % de daño y 2.5 s.
### 1.7 Lo que no se toca
Tiendas: sin textos de sabor aparte de`name_key`y`shop.closed_night`; no se tocan. Enemigos: solo`name_key`; no se tocan. Nombres de NPC,`character.sela.name`,`zone.vado_ceniza.name`, gates,`ui.reason.not_enough_coins`,`dlg.common.farewell`y`dlg.common.leave`: no se tocan (biblia §8.1 y encargo del ticket).
## 2 · CLAVES FINALES
{
  "quest.mq_01_echo.desc": "El anciano de Vado Ceniza oye algo bajo el maizal y quiere probar a la forastera antes de decir lo que sabe. Algo que llevaba años callado se mueve bajo los Prados de Ceniza; los Brutos de ceniza salen al atardecer. Si el eco se calla justo cuando pasas tú, no preguntes por qué.",
  "quest.mq_02_sealed_well.desc": "La hermana Ile necesita la llave de cuarzo que el anciano escondió en el cofre del molino para retirar el sello del pozo. Ella sabe qué hay debajo, aunque no todo lo que calla: una boca antigua de la Sima, cerrada hace veinte años para que no saliera lo de abajo ni se supiera lo de arriba.",
  "quest.mq_03_into_the_pit.desc": "La Sima de Cuarzo se abre bajo el pozo. En el fondo, la Nodriza cría lo que la Madre suelta: no es una bestia, sino una custodia que lleva veinte años esperando. Desciende y arráncale el colmillo. Sela no pregunta cómo se llega; parece conocer el camino mejor de lo que dice.",
  "quest.mq_04_warden_of_quartz.desc": "La grieta de la Vega de Cuarzo desciende hasta la Cueva del Centinela. Dentro aguarda el que guarda la primera vigilia, el alba del Juramento de los Ojos Abiertos; la Iglesia lo llama monstruo para que nadie pregunte qué vigila. De su mano hay que tomar el Filo del Alba.",
  "quest.mq_05_blind_king.desc": "Alto Sello huele a cera y a dinero. La Abadesa espera a la Cuarta desde hace años y habla de la renovación como de un honor; en la nave vieja, el último custodio que no cierra los ojos guarda el altar del Cristal Madre. «Sube entera».",
  "quest.sq_01_mill_toll.desc": "El recaudador Ordo exige 150 monedas al molinero Basto. En el Libro del Sello se anota quién paga y quién debe: pagar te abre las puertas de la Iglesia; negarte te deja fuera. La deuda del molino es también la tuya.",
  "ending.ending_shatter.epilogue": "Pagaste el peaje. Las 150 monedas compraron tu línea en el Libro del Sello y tu entrada en la Iglesia. Con las tres partes del Juramento de los Ojos Abiertos y la Esquirla lo rompiste desde dentro. El Rey Ciego cerró por fin los ojos. La Madre recuerda tu nombre, y después empieza a recordar los de todos: el mundo se cristaliza con Sela a la cabeza. No habías venido a salvar a nadie; habías venido a heredar.",
  "ending.ending_seal.epilogue": "Te negaste a pagar. Sin línea en el Libro del Sello ni entrada en la Iglesia, solo te quedaba la puerta de abajo, la de tu madre. Mataste a la Nodriza, tu madre, y ocupas su silla: la Sima queda vacía y el sello se mantiene. No es un sacrificio; es una coronación. Sela reina donde Maren obedeció, y la Iglesia seguirá cobrando sin saber a quién reza.",
  "ending.ending_ash.epilogue": "No pagaste ni te negaste. Sin línea en el Libro del Sello ni pacto en la Sima, Sela, que vino a cobrar, no tiene casa a la que volver. Con las tres partes del Juramento de los Ojos Abiertos y la Esquirla, el altar no reconoce a nadie. El cristal queda sin dueño. Vado Ceniza y Alto Sello se reparten la culpa como se repartieron siempre las monedas y las hijas, y de la Cuarta no queda ni el nombre.",
  "item.potion_minor.desc": "Savia espesa que calma el dolor sin dormir a quien la bebe. Restaura 40 HP a un miembro de la party. Se puede usar en campo y en batalla.",
  "item.potion_major.desc": "Savia concentrada, prensada de raíces que el cuarzo aún no ha tocado. Restaura 120 HP a un miembro de la party. Se puede usar en campo y en batalla.",
  "item.antidote.desc": "Sal de purga: arde al tragar y arrastra fuera del cuerpo lo que el fuego y el frío dejan dentro. Elimina quemadura, frío y congelado del objetivo. Se puede usar en campo y en batalla.",
  "item.crystal_splinter.desc": "Astilla de cuarzo arrancada a un enemigo; aún recuerda el golpe que la partió. Añade 1.0 de ATB (hasta el máximo). Solo en batalla.",
  "item.revive_ember.desc": "Ascua que se niega a apagarse; basta para devolver el aliento a quien ya había caído. Levanta a un aliado derribado con el 30 % de su HP m
áximo. Solo en batalla.",
  "item.quartz_dust.desc": "Lo que queda de lo que el cuarzo terminó de comer; la Iglesia lo bendice como milagro. Material que sueltan los enemigos de los Prados. Se vende en tienda.",
  "item.cracked_bolt.desc": "Perno arrancado a un mecanismo que ya no vigila. Material que sueltan los Hostigadores. Se vende en tienda.",
  "item.quartz_key.desc": "Llave que abre el sello del pozo de Vado Ceniza. La hermana Ile la espera: el anciano la escondió en el cofre del molino, y no es una llave, es una deuda que cambia de mano.",
  "item.crystal_shard_main.desc": "Astilla que la abadía arrancó al Cristal Madre: con ella se firma cada vigilia y se rompe cada juramento. Reliquia de la abadía de Alto Sello. No se vende ni se consume.",
  "item.worn_coat.desc": "Armadura ligera de viajera, gastada donde más se dobla. DEF +3.",
  "item.ash_vest.desc": "Armadura de cuero endurecido con placas de cuarzo; el cuarzo que la refuerza aún cruje al moverse. DEF +6, HP +10.",
  "item.ember_ring.desc": "Sortija tibia al tacto, como si guardara una brasa. MAG +4.",
  "item.swift_boots.desc": "Botas de suela fina para leer el terreno y no quedarse donde el suelo cruje. SPD +2.",
  "weapon.worn_blade.desc": "Una hoja que ya ha visto demasiados inviernos. No tiene brillo ni nombre; solo el filo justo para seguir. ATK +4.",
  "weapon.iron_blade.desc": "Acero honesto, sin adornos. Corta lo que le pongan delante y no pregunta por qué. ATK +7.",
  "weapon.sun_edge.desc": "Primera parte del Juramento de los Ojos Abiertos: la vigilia, el alba. El Centinela de Cuarzo la guardó en la cueva hasta que se la quitaste. El tercer golpe del combo es de fuego y quema; el ataque cargado lanza una ola de fuego de 8 m que atraviesa enemigos. ATK +14, MAG +2.",
  "weapon.frost_fang.desc": "Segunda parte del Juramento de los Ojos Abiertos: la espera, la escarcha. La Nodriza de la Sima, que cría en el fondo lo que la Madre suelta, la guardó hasta que bajaste a arrancársela. Una esquiva perfecta congela al atacante y rebaja 1 tramo el coste del siguiente conjuro durante 6 s. ATK +10, MAG +8, SPD +2.",
  "weapon.night_verdict.desc": "Tercera parte del Juramento de los Ojos Abiertos: el juicio, la noche. El Rey Ciego la defendió en la nave vieja sin cerrar los ojos; de su mano pasó a la tuya. El ataque cargado marca al objetivo; de noche otorga +20 % de ATK y los enemigos marcados sueltan +50 % de monedas. ATK +12, SPD +3.",
  "spell.ember.desc": "Una chispa que prende donde toca. Conjuro de fuego (1 ATB, 0.8 s). 1.2 × MAG a un enemigo a 12 m.",
  "spell.frost_ring.desc": "El aire se cierra en escarcha alrededor del punto señalado. Conjuro de hielo (2 ATB, 1.2 s). 1.0 × MAG en 4 m y aplica frío 3 s.",
  "spell.mend.desc": "Cierra la herida como una costura de luz. Conjuro de luz (1 ATB, 1.0 s). Restaura 1.5 × MAG de HP al lanzador.",
  "spell.storm_lash.desc": "Un látigo de tormenta que busca al primero y no se conforma con uno. Conjuro de tormenta (2 ATB, 1.0 s). 1.6 × MAG y salta a 2 enemigos a 5 m con 0.8 × MAG.",
  "spell.night_veil.desc": "La noche cubre a los tuyos lo justo para moverse antes que el enemigo. Conjuro de sombra (2 ATB, 1.0 s). Aplica prisa 8 s a los aliados en 5 m.",
  "spell.crystal_judgment.desc": "La luz se vuelve filo y dicta sentencia sin mirar la armadura. Conjuro de luz (3 ATB, 2.0 s). 3.0 × MAG a 14 m; ignora el 50 % de DEF y hace ×1.5 de poise.",
  "spell.guard_break.desc": "Un golpe seco contra la guardia, pensado para abrirla. Habilidad física (1 ATB, 0.5 s). 1.3 × ATK a 2.5 m; ×2 de poise y aturde 0.6 s a enemigos comunes.",
  "spell.whirl.desc": "Un giro completo del arma para despejar lo que te rodea. Habilidad física (2 ATB, 0.7 s). 0.9 × ATK en 3 m; empuja 1 m e inflige 10 de poise.",
  "status.burn.desc": "La piel sigue ardiendo después del golpe. Daño de fuego de 0.35 × ATK del origen por segundo durante 4 s (1 tick/s).",
  "status.chill.desc": "El frío entumece los miembros y fr
ena cada gesto. Movimiento y velocidad de ataque ×0.70 durante 3 s; los jefes solo sufren ×0.85.",
  "status.frozen.desc": "El hielo lo inmoviliza en el sitio. No puede actuar durante 1.5 s; el siguiente golpe físico recibe ×1.25 y rompe el estado.",
  "status.haste.desc": "El pulso se acelera y cada gesto llega antes. Ganancias de ATB +25 % y velocidad de movimiento +20 % durante 8 s.",
  "status.marked.desc": "El veredicto lo señala y no hay dónde esconderse. Recibe +25 % de daño durante 6 s y al morir suelta +50 % de monedas.",
  "status.stagger.desc": "La guardia se quiebra y el jefe queda a merced del siguiente golpe. El jefe no puede actuar y recibe +25 % de daño durante 2.5 s tras romper su poise."
}
## 3 · VERIFICACIÓN
### (a)`title_key`/`name_key`que NO se tocaron
Se conservan literalmente todas las claves de título y nombre (biblia §8.1):
Quests: quest.mq_01_echo.name, quest.mq_02_sealed_well.name, quest.mq_03_into_the_pit.name, quest.mq_04_warden_of_quartz.name, quest.mq_05_blind_king.name, quest.sq_01_mill_toll.name; y quest.sq_01_mill_toll.branch_label, quest.sq_01_mill_toll.branch.pay, quest.sq_01_mill_toll.branch.refuse.
Finales: ending.ending_shatter.name, ending.ending_seal.name, ending.ending_ash.name.
Objetos: item.potion_minor.name, item.potion_major.name, item.antidote.name, item.crystal_splinter.name, item.revive_ember.name, item.quartz_dust.name, item.cracked_bolt.name, item.quartz_key.name, item.crystal_shard_main.name, item.worn_coat.name, item.ash_vest.name, item.ember_ring.name, item.swift_boots.name.
Armas: weapon.worn_blade.name, weapon.iron_blade.name, weapon.sun_edge.name, weapon.frost_fang.name, weapon.night_verdict.name.
Hechizos: spell.ember.name, spell.frost_ring.name, spell.mend.name, spell.storm_lash.name, spell.night_veil.name, spell.crystal_judgment.name, spell.guard_break.name, spell.whirl.name.
Estados: status.burn.name, status.chill.name, status.frozen.name, status.haste.name, status.marked.name, status.stagger.name.
Otros intactos fuera de alcance: character.sela.name, test.ally, los seis npc.*.name, los cinco enemy.*.name, shop.shop_vado.name, shop.shop_alto_sello.name, shop.closed_night, zone.vado_ceniza.name, todas las claves gate.* y final.locked, ui.reason.not_enough_coins, y todas las claves dlg.* (incluidas dlg.common.farewell y dlg.common.leave).
### (b) Cifras y efectos mecánicos
Se conservan literalmente en el texto nuevo, comprobado por comparación de cadenas contra`locale.es.json`original:
Items: Restaura 40 HP a un miembro de la party. Se puede usar en campo y en batalla. · Restaura 120 HP a un miembro de la party. Se puede usar en campo y en batalla. · Elimina quemadura, frío y congelado del objetivo. Se puede usar en campo y en batalla. · Añade 1.0 de ATB (hasta el máximo). Solo en batalla. · Levanta a un aliado derribado con el 30 % de su HP máximo. Solo en batalla. · Material que sueltan los enemigos de los Prados. Se vende en tienda. · Material que sueltan los Hostigadores. Se vende en tienda. · Llave que abre el sello del pozo de Vado Ceniza. · Reliquia de la abadía de Alto Sello. No se vende ni se consume. · DEF +3 · DEF +6, HP +10 · MAG +4 · SPD +2.
Armas: ATK +4 · ATK +7 · El tercer golpe del combo es de fuego y quema; el ataque cargado lanza una ola de fuego de 8 m que atraviesa enemigos. ATK +14, MAG +2. · Una esquiva perfecta congela al atacante y rebaja 1 tramo el coste del siguiente conjuro durante 6 s. ATK +10, MAG +8, SPD +2. · El ataque cargado marca al objetivo; de noche otorga +20 % de ATK y los enemigos marcados sueltan +50 % de monedas. ATK +12, SPD +3.
Hechizos (8/8): la frase mecánica original íntegra de cada uno se mantiene literalmente tras la frase de sabor (coste ATB, tiempo, multiplicador, rango, radio, estado y efectos especiales).
Estados (6/6): la frase mecánica original íntegra de cada uno se mantiene literalmente tras la frase de sabor (duraciones, multiplicadores, ticks y porcentajes).
### (c) Epílogos: recuento y comprobación
Recuento por espacios (script local de verificación):
| Clave | Palabras | ¿50–90? | Rama | Revelación explícita de Sela villana |
| --- | --- | --- | --- | --- |
| `ending.ending_shatter.epilogue` | 78 | Sí | Pagó el peaje: línea en el Libro, entrada en la Iglesia, juramento roto desde dentro, Rey Ciego cierra los ojos, Madre recuerda, mundo cristalizado con Sela a la cabeza. | «No habías venido a salvar a nadie; habías venido a heredar.» |
| `ending.ending_seal.epilogue` | 68 | Sí | Se negó a pagar: fuera del Libro y de la Iglesia, puerta de abajo, mata a la Nodriza, ocupa su silla, Sima vacía y sello mantenido. | «No es un sacrificio; es una coronación. Sela reina donde Maren obedeció…» |
| `ending.ending_ash.epilogue` | 80 | Sí | Sin rama resuelta: ni pagó ni se negó, sin línea ni pacto, el altar no reconoce a nadie, cristal sin dueño, culpa repartida, de la Cuarta no queda el nombre. | «Sela, que vino a cobrar, no tiene casa a la que volver… de la Cuarta no queda ni el nombre.» |

Clave
Palabras
¿50–90?
Rama
Revelación explícita de Sela villana
`ending.ending_shatter.epilogue`
78
Sí
Pagó el peaje: línea en el Libro, entrada en la Iglesia, juramento roto desde dentro, Rey Ciego cierra los ojos, Madre recuerda, mundo cristalizado con Sela a la cabeza.
«No habías venido a salvar a nadie; habías venido a heredar.»
`ending.ending_seal.epilogue`
68
Sí
Se negó a pagar: fuera del Libro y de la Iglesia, puerta de abajo, mata a la Nodriza, ocupa su silla, Sima vacía y sello mantenido.
«No es un sacrificio; es una coronación. Sela reina donde Maren obedeció…»
`ending.ending_ash.epilogue`
80
Sí
Sin rama resuelta: ni pagó ni se negó, sin línea ni pacto, el altar no reconoce a nadie, cristal sin dueño, culpa repartida, de la Cuarta no queda el nombre.
«Sela, que vino a cobrar, no tiene casa a la que volver… de la Cuarta no queda ni el nombre.»
Los tres usan segunda persona («Pagaste», «Te negaste», «No pagaste»), tono sentencioso, español de España y ningún signo de admiración. Cada uno se entiende sin`abbess_reveal`y respeta la condición de su rama (§7).
### (d) Claves: altas, bajas y referencias
Claves reescritas: 41 (6 quests + 3 finales + 13 items + 5 armas + 8 hechizos + 6 estados). Todas existen previamente en locale.es.json.
Claves nuevas inventadas: 0. Claves existentes eliminadas: 0.
Todas las claves del bloque JSON están referenciadas por los datos: desc_key en quests.json (6), items.json (13), weapons.json (5), spells.json (8), statuses.json (6), y epilogue_key en endings.json (3). Ninguna clave de locale.es.json queda sin referencia por este cambio, ya que no se añade ni elimina ninguna.
Las claves no incluidas en el bloque JSON permanecen exactamente como están en locale.es.json; la integración y validación con check_schemas.py corresponden al ticket 06.