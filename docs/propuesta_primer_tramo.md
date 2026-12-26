# Propuesta: «Primer tramo y jefes»

> **Nota de lectura:** En todo el documento se separa explícitamente lo **leído en el código actual** de lo que se **propone** diseñar. No se ha modificado ningún archivo.

---

## 1. Cómo es hoy el progreso (leído en el código)

### 1.1 Orden real de zonas, puertas y misiones
El mundo tiene **13 zonas** definidas en [mapData.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/world/mapData.ts) y [zones.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/world/zones.ts), todas de `44 × 44 m` (las mazmorras y biomas usan una única rejilla de `22 × 22` casillas de 2 m en [mazmorras.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/mazmorras.ts)).

| Zona | Tipo | Conexiones | Puerta (`evaluateGateUnlocked`) | Enemigos / Custodio actuales |
|---|---|---|---|---|
| **Vado Ceniza** | Asentamiento | Norte → Prados · Oeste → Marisma · Sur → Bosque | Abierta (inicio) | **Centinela de Cuarzo** (si se invoca en el Altar de la plaza) |
| **Marisma de Sal** | Bioma (1 sala) | Este → Vado | **Abierta desde el minuto 0** | 2 Garzas de Sal, 1 Garza Centenaria |
| **Prados de Ceniza** | Pradera | Sur → Vado · Norte → Vega · Este → Molino · Oeste → Cripta | **Abierta desde el minuto 0** | 2 Sabuesos de Ceniza, 2 Errantes de Cuarzo |
| **Sendero del Molino** | Pradera + Peaje | Oeste → Prados · Sur → Capilla | **Abierta desde el minuto 0** | 1 Acólito, 1 Errante, 1 Sabueso · **Altar Helado sin custodio** |
| **Vega de Cuarzo** | Arena abierta | Sur → Prados · Oeste → Sima · Este → Claustro · Norte → Alto Sello | **Abierta desde el minuto 0** | **Centinela de Cuarzo** (aparece solo al entrar si no cayó en Vado) |
| **Cripta de la Ceniza** | Mazmorra (1 sala) | Este → Prados | `gate.ash_crypt`: Pozo abierto **o** Llave de cuarzo | 3 Errantes de Brasa, 1 Acólito, 1 Sabueso |
| **Capilla de la Escarcha** | Mazmorra (1 sala) | Norte → Molino | `gate.frost_chapel`: Salvoconducto (150 monedas) **o** Llave de cuarzo | 4 Vigías Glaciales, 1 Sabueso de Tormenta |
| **Bosque Petrificado** | Bioma (1 sala) | Norte → Vado | `gate.petrified_forest`: derrotar al **Centinela** | 2 Leñadores de Piedra, 1 Talador Centenario |
| **La Sima de Cuarzo** | Arena cerrada | Este → Vega · Norte → Minas | `gate.sima_descent`: **Llave de cuarzo** (Centinela) | **Maren, Nodriza de la Sima** |
| **Claustro del Juicio** | Mazmorra (1 sala) | Oeste → Vega · Norte → Cumbres | `gate.judgment_cloister`: **Llave de cuarzo** o Esquirla | 2 Inquisidores, 2 Sabuesos de Tormenta, 2 Errantes de Brasa |
| **Cumbres Heladas** | Bioma (1 sala) | Sur → Claustro | Sin puerta propia (hereda la del Claustro) | 2 Guardianes Congelados, 1 Vigía Glacial |
| **Minas de Cuarzo** | Bioma (1 sala) | Sur → Sima | `gate.quartz_mines`: derrotar a **Maren** | 2 Mineros, 1 Capataz, 4 Errantes |
| **Alto Sello** | Antesala + Arena | Sur → Vega | `gate.alto_sello_ascent`: **Esquirla del Sello** (Maren) | **El Rey Ciego** |

**Misiones principales actuales** ([quests.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/quests.ts)):
1. `mq_well`: hablar con el Anciano y pulsar `E` en el Pozo Sellado (`wellOpened = true`, +150 puntos).
2. `mq_centinela`: derrotar al Centinela en el Altar de Vado **o** en Vega de Cuarzo (el jefe está duplicado en ambos sitios).
3. `mq_maren`: bajar a La Sima y derrotar a Maren.
4. `mq_rey_ciego`: subir a Alto Sello y derrotar al Rey Ciego.
5. `mq_altar`: tocar el Altar del Cristal Madre (el final depende del Peaje del Molino).

### 1.2 Vida, daño y escalado de enemigos y custodios
Datos base leídos en [combat.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/systems/combat.ts) y [economy.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/systems/economy.ts):

| Enemigo | Clase | PV base | ATK base | Débil a | Monedas (base) |
|---|---|---:|---:|---|---|
| Sabueso de Ceniza | Común (T1) | 56 | 11 | Tormenta | 1–3 |
| Errante de Cuarzo | Común (T1) | 72 | 13 | Fuego | 1–3 |
| Garza de Sal | Bioma (T2) | 76 | 14 | Tormenta | 3–6 |
| Sabueso de Tormenta | Hostigador (T2) | 82 | 14 | Escarcha | 3–6 |
| Acólito del Sello | Hostigador (T2) | 88 | 15 | Sombra | 3–6 |
| Vigía Glacial | Élite (T3) | 110 | 15 | Fuego | 7–12 |
| Garza Centenaria | Élite bioma (T3) | 112 | 17 | Tormenta | 7–12 |
| Errante de Brasa | Élite (T3) | 118 | 16 | Tormenta | 7–12 |
| Leñador de Piedra | Bioma (T2) | 122 | 17 | Fuego | 3–6 |
| Minero Cristalizado | Bioma (T2) | 128 | 17 | Sombra | 3–6 |
| Guardián Congelado *(escudo frontal 35 % / 60 % fuego)* | Élite bioma (T3) | 142 | 17 | Fuego | 7–12 |
| Inquisidor del Sello | Élite (T3) | 145 | 19 | Cuarzo | 7–12 |
| Talador Centenario | Élite bioma (T3) | 174 | 20 | Fuego | 7–12 |
| Capataz Cristalizado | Élite bioma (T3) | 186 | 20 | Sombra | 7–12 |

**Custodios** ([combat.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/systems/combat.ts), [enemigos.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/enemigos.ts), [custodios.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/custodios.ts), [dano.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/dano.ts)):

| Custodio | PV ficha (`arch.maxHp`) | `bossTierMult` | ATK base (F1 / F2 / F3) | PV efectivos hoy con Sela inicial (120 PV, 20 ATK, score 0) | PV efectivos hoy si Sela sube a 150 PV, 26 ATK, score 1500 |
|---|---:|---:|---|---:|---:|
| **Centinela de Cuarzo** | 720 | 1,00 | 20 / 23 / 26 *(tajo ×1,12, salto ×1,25)* | 720 + 1.008 + 1.440 = **3.168** | 1.337 + 1.872 + 2.674 = **5.883** |
| **Maren, Nodriza de la Sima** | 840 | 1,15 | 23 / 26 / 29 | 828 + 1.159 + 1.656 = **3.643** | 1.538 + 2.153 + 3.076 = **6.767** |
| **El Rey Ciego** | 960 | 1,32 | 27 / 31 / 35 *(verdugo ×1,35)* | 950 + 1.330 + 1.900 = **4.180** | 1.765 + 2.471 + 3.530 = **7.766** |

> **Hallazgo crítico en el código:** En [enemigos.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/enemigos.ts#L121-L125) y [combat.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/systems/combat.ts#L540-L548), los custodios **ignoran `arch.maxHp`** y calculan su vida con `max(120, selaMaxHp) * 6 * max(1, selaAtk / 20) * bossTierMult`, además del escalado invisible por `score` (`computeScoreDifficultyScaling`, hasta +65 % PV y +35 % daño en comunes, y +29 % PV / +35 % daño en custodios). En la práctica, **cuanto más explora y mejora Sela antes del Centinela, más vida y daño gana el Centinela**, justo lo contrario de un muro que se supera preparándose. Además, en Fase II recuperan el doble de vida (`phase1MaxHp * 2`) y al 30 % recargan otra vez a tope para Fase III (donde las armas legendarias hacen ×0,6).

### 1.3 De dónde sale cada arma, armadura, reliquia, habilidad y receta hoy
Leído en [items.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/items.ts), [recipes.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/recipes.ts), [storage.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/systems/storage.ts), [dano.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/dano.ts) y [mazmorras.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/mazmorras.ts):

**Armas (6 en total):**
1. **Espada Mellada** (Común · ATK 8 · Nv. 10): equipo inicial.
2. **Hoja de Vado** (Común · ATK 11, MAG 1, VEL 1 · Nv. 19): **hoy viene ya desbloqueada al empezar** (`storage.ts` línea 39), pero también se vende en ambas tiendas (75 monedas) y está en la forja T1 (25 monedas + 3 polvo + 1 perno). *(En [DECISIONES.md](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/DECISIONES.md) #5 ya está aprobado quitarla del inicio).*
3. **Daga de Cuarzo** (Poco común · ATK 9, MAG 5, VEL 3 · Nv. 29): tienda de Vado y Alto Sello (110 monedas) o forja T2 (80 monedas + 5 polvo + 2 catalizadores).
4. **Filo del Alba** (Legendaria · Fuego · ATK 14, MAG 2 · **Nv. 20**, menor que la Daga porque el cálculo no valora el Arte/estado): botín garantizado del **Centinela de Cuarzo** junto a la Llave de cuarzo y la Coraza del Centinela.
5. **Colmillo de Escarcha** (Legendaria · Escarcha · ATK 10, MAG 8, VEL 2 · Nv. 30): **se recoge gratis sin pelea en el Altar Helado de Sendero del Molino**, accesible desde el minuto 1 (antes siquiera del Centinela).
6. **Veredicto Nocturno** (Legendaria · Sombra · ATK 12, VEL 3 · Nv. 27; +20 % ATK de noche): botín garantizado de **Maren** junto a la Esquirla del Sello y el Manto de Escarcha.

**Armaduras y reliquias:**
- *Armaduras:* `Harapos de la Marcada` (inicio, DEF 1), `Casaca gastada` (DEF 3, **huérfana: no se obtiene en ningún sitio**), `Chaleco de ceniza` (tienda 95 / forja T2), `Coraza del Centinela` (Centinela), `Manto de Escarcha` (Maren), `Regalia del Sello Eterno` (Rey Ciego).
- *Reliquias:* `Anillo de ascua` (cofre de Cripta / tienda Alto Sello 85 / forja T3), `Botas veloces` (cofre de Capilla / ambas tiendas 90 / forja T3), `Caracola del salinero` (balsa de Marisma), `Corazón de ámbar` (Árbol Padre del Bosque), `Candil del minero` (veta oculta de Minas), `Campana de la cumbre` (santuario de Cumbres).

**Recetas de forja (11 en total en [recipes.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/recipes.ts)):**
- **Todas están desbloqueadas desde el minuto 0**, sin necesidad de descubrir nada:
  - T1 (3 polvo, 1 perno, 25 m.): Poción Mayor ×2, Antídoto ×3, **Hoja de Vado**.
  - T2 (5 polvo, 2 catalizadores, 80 m.): Astilla ×2, **Daga de Cuarzo**, **Chaleco de Ceniza**.
  - T3 (8 polvo, 3 catalizadores, 1 núcleo, 165 m.): Ascua de Resurrección, **Anillo de Ascua**, **Botas Veloces**.
  - T4 (12 polvo, 4 catalizadores, 2 núcleos, 280 m.): Lote ×4 Poción Mayor.
  - T5 (20 polvo, 6 catalizadores, 3 núcleos, 425 m.): Ofrenda ×3 Ascua de Resurrección.
- **Problema actual:** todas las armas y piezas forjables también se venden ya hechas en tienda (salvo las de biomas/custodios) y no existe ninguna arma intermedia exclusiva de receta descubierta.

**Habilidades (12 en [spells.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/spells.ts)):**
- **Las 12 están desbloqueadas y son lanzables desde el minuto 0**, incluido *Eclipse Abisal* (T5, cubre toda la sala). Los requisitos `minMagReq` / `minAtkReq` (5, 12, 19, 26, 33) se muestran como texto en el menú ([pestanas.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/ui/hud/pestanas.ts#L266-L273)), pero **ni [menus.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/menus.ts) ni [combateSela.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/combateSela.ts) los comprueban**.

**Atributos de Sela hoy ([combateSela.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/combateSela.ts#L17-L33)):**
- No existe nivel de personaje ni experiencia; solo `PV = 120 + equipo`, `ATK = 12 + arma`, `MAG = 6 + equipo`, `DEF = equipo`, `VEL = 5,4 + bonos × 0,42` y el nivel medio de equipo (`nivelConjunto`). Los 3 equipos de combate ([equipos.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/systems/equipos.ts)) empiezan en 1 y suben a 2 tras el Centinela y a 3 tras Maren.

---

## 2. Propuesta para el primer tramo y apertura del Pozo

### 2.1 Qué pide el usuario (cita en [DECISIONES.md](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/DECISIONES.md))
> «El primer centinela debería de ser un enemigo que no deberías de poder vencer hasta llegar a un nivel considerable. Primero hay que darle chance al jugador de que explore. Entonces que la misión principal eventualmente te lleve a derrotar a tu primer custodio para que obtengas la primera arma celestial. Pero antes de eso vas a poder comprar y craftear, encontrar recetas y después craftear otras armas que son como intermedias. Debe de haber gates o subjefes con más vida de lo normal para custodiar esas recetas o esas recompensas. Quizá haya que agregar más cuartos para hacer eso más largo, pero la primera misión debería de ser el primer gate, que es derrotar al primer custodio. Lo más fácil pues sí es abrir el pozo, pero también abrir el pozo es algo opcional, así que debería de haber otra forma de abrir el pozo. Y no sé, recomiéndame algo que tenga sentido.»

### 2.2 Recorrido propuesto del Primer Tramo (Nv. 1 → Nv. 11)
**[Propuesta]** Antes de enfrentarse al Centinela de Cuarzo, Sela tiene un arco completo de exploración libre por **5 zonas abiertas del primer tramo**:
1. **Vado Ceniza (Nv. 1):** Sela empieza solo con la **Espada Mellada** y **Harapos de la Marcada**. Habla con el Anciano, ve el **Pozo Sellado** (que indica nivel recomendado **Nv. 10–12** y avisa de que el sello puede abrirse de dos formas) y visita al Mercader.
   - El Mercader vende equipo de entrada (**Hoja de Vado** comprable o forjable con receta inicial, **Casaca gastada** rescatada de `items.ts` para el salto temprano de DEF, y consumibles).
2. **Prados de Ceniza (Nv. 2–4) y Sendero del Molino (Nv. 4–6):** Primeros combates, farmeo de monedas y materiales (`Polvo de cuarzo`, `Perno agrietado`), decisión del Peaje del Molino.
   - **Cambio clave respecto al código actual:** **retirar `Colmillo de Escarcha` (arma celestial T4) del Altar Helado de Sendero del Molino**, porque hoy rompe la promesa de que la primera arma celestial la dé el primer custodio. En el Altar Helado se coloca en su lugar una **receta de arma intermedia** (o un fragmento de sello + receta de *Chaleco de ceniza*), y `Colmillo de Escarcha` pasa a ser la recompensa de **Maren** (encaja además con su temática glacial, dejando `Veredicto Nocturno` para el **Rey Ciego** o para un cofre/subjefe de Alto Sello/Claustro — ver Decisión 2).
3. **Tres mazmorras/biomas explorables antes del Centinela** (cada una con su subjefe al fondo custodiando una **receta de arma intermedia** y un **Fragmento de Sello**):
   - **Marisma de Sal (Nv. 4–6)** — ya abierta desde Vado Ceniza (oeste). Subjefe 1 → receta de filo ligero intermedio.
   - **Cripta de la Ceniza (Nv. 6–8)** — entrada oeste de Prados (abierta desde el inicio o con llave sencilla del Anciano, sin depender de abrir el Pozo). Subjefe 2 → receta de filo pesado intermedio.
   - **Capilla de la Escarcha (Nv. 8–10)** — sur del Sendero del Molino (abierta al resolver el Peaje —pagando **o** encontrando el muro agrietado lateral si se rechaza—). Subjefe 3 → receta de filo resonante/mágico intermedio.
4. **Unificar al Centinela en un solo sitio:** eliminar la duplicidad actual (Altar de Vado + Vega de Cuarzo). El Centinela pertenece al **Pozo / Cámara de la Vigilia** (o al anfiteatro de Vega de Cuarzo, pero no a los dos). Derrotarlo entrega la **primera arma celestial (`Filo del Alba`)**, la `Coraza del Centinela`, la `Llave de cuarzo` y desbloquea el **2.º equipo de combate**.

### 2.3 Tres variantes de cómo abrir el Pozo Sellado

#### Variante A — «Palma a la fuerza» vs. «Tres fragmentos del sello» *(Recomendada)*
- **Cómo funciona:** El Pozo Sellado guarda el descenso (o el despertar) del Centinela desde el minuto 0.
  1. **Vía de exploración (recomendada por el Anciano):** derrotar a los 3 subjefes del primer tramo (Marisma, Cripta, Capilla) entrega **3 Fragmentos del Sello** (además de sus 3 recetas de armas intermedias). Al encajarlos en el brocal, el sello se abre limpio y el Centinela despierta en su estado base (**Nv. 11**, sin armadura extra).
  2. **Vía directa / opcional (forzar el brocal):** si el jugador no quiere hacer las 3 mazmorras, puede forzar el Pozo desde el principio usando su palma + **3 Astillas de Cristal** (comprables o saqueadas). El sello estalla a la fuerza y el Centinela despierta **Enfurecido** (+30 % PV, Fase II más temprana y sobrecarga más corta), siendo un muro real si no se lleva buen nivel y arma intermedia.
- **Ventajas:**
  - Cumple literal y orgánicamente con el deseo del usuario: el Pozo se puede abrir de dos maneras, el Centinela es el primer gran objetivo desde el inicio y explorar tiene doble premio (recetas + debilitar el sello).
  - Permite *speedruns* o retos de jugadores expertos que quieran vencer al Centinela enfurecido sin hacer todo el rodeo.
  - Conecta narrativa y mecánica: la astilla en la palma de Sela fuerza el cuarzo si no trae los fragmentos.
- **Pegas:**
  - Requiere dos estados de combate para el Centinela (normal vs. enfurecido), aunque son solo 3 números y un diálogo distinto.

#### Variante B — «Vía de los Subjefes» vs. «Vía del Diezmo (Peaje/Compra)»
- **Cómo funciona:** El Pozo está físicamente cerrado hasta tener una de dos llaves:
  1. **Llave de exploración:** reunir los 3 Fragmentos del Sello de los subjefes de Marisma, Cripta y Capilla.
  2. **Llave comercial (sin subjefes):** comprar el *Cincel de Sello* al Mercader de Vado (220 monedas) o recibirlo al pagar el Peaje del Molino. Abre el Pozo sin hacer las mazmorras, pero el jugador entra al Centinela con menos nivel y sin las armas intermedias de receta.
- **Ventajas:**
  - No necesita versión «enfurecida» del Centinela: el propio nivel y equipo hacen de muro natural.
  - Da peso económico al oro y al Peaje del Molino desde el primer tramo.
- **Pegas:**
  - Si un jugador farmea monedas en Prados para comprar la llave y entra a Nv. 5, puede frustrarse al chocar con un muro sin entender por qué le faltan recetas.
  - Mezcla el dilema moral del Peaje (que decide los 3 finales) con una llave de progresión obligatoria.

#### Variante C — «Pozo opcional como atajo» + «Ruta larga por Vega de Cuarzo»
- **Cómo funciona:** El Centinela vive solo en **Vega de Cuarzo**, pero el paso norte de Prados hacia Vega está bloqueado por una barrera de cuarzo con 2 cerraduras (se abren al vencer 2 de los 3 subjefes). Paralelamente, el **Pozo Sellado de Vado Ceniza** es un atajo subterráneo opcional que lleva directo a Vega si el jugador descubre su mecanismo secreto (por ejemplo, apagar/encender una señal en la Cripta o llevar la *Caracola* + *Anillo* del primer tramo).
- **Ventajas:**
  - Mantiene intacta la ubicación del Centinela en el anfiteatro de Vega de Cuarzo (que ya tiene decorado de arena de jefe).
  - Hace el Pozo realmente opcional.
- **Pegas:**
  - Diluye el protagonismo del Pozo Sellado como misterio central del arranque (`mq_well` y el diálogo del Anciano giran alrededor de abrir el Pozo).
  - Obliga a añadir una barrera extra en Prados → Vega.

**Recomendación:** **Variante A**. Respeta la identidad narrativa de Vado Ceniza y del Pozo Sellado, deja al jugador decidir cuándo intentarlo (con aviso claro de nivel recomendado), premia explorar los 3 subjefes con recetas + sello limpio, y mantiene la tensión del muro sin bloquear artificialmente a quien quiera probarse antes. *(Si además se prefiere pelear contra el Centinela en Vega de Cuarzo y no en la plaza de Vado, el Pozo puede ser la llave que abre el portón norte hacia Vega de Cuarzo, uniendo lo mejor de A y C).*

---

## 3. Subjefes: 6 propuestas distintas entre sí

**[Propuesta]** Tres subjefes para el **Primer Tramo (antes del Centinela)** y tres para los **Tramos II y III (después del Centinela)**, de modo que cada bioma/mazmorra tenga su propio guardián con más vida que un élite común (que hoy tienen 110–186 PV) pero menos que un custodio de tres fases. Todos usan una **barra de jefe menor en pantalla** (sin tres fases ni crecimiento de tamaño) y cada uno parte de un **esqueleto `BichoRig` distinto** ([bichosVistas.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/bichosVistas.ts)) para que ninguna silueta se parezca a otra.

### Subjefe 1 · **La Garza Blanca del Salar** *(Tramo I · Nv. 5–6)*
- **Zona y sala:** **Marisma de Sal** · nueva **Cámara de la Balsa Hundida** (al fondo tras vaciar la balsa con las dos compuertas).
- **Silueta:** ave zancuda descomunal, esbelta y alta (`scale ~3.6`), cuello serpentino, pico-lanza rosado y una sola ala enorme recubierta de cristales de sal.
- **Golpes con aviso (4):**
  1. *Picotazo de aguja* (aviso 0,55 s, cono corto estrecho): estocada rapidísima de cuello hacia delante.
  2. *Barrido de salmuera* (aviso 0,75 s, semicírculo ancho): aletazo que empuja hacia atrás hacia el agua lenta (`~`).
  3. *Picado desde la altura* (aviso 1,05 s, círculo en el suelo donde está Sela): despega y cae clavando el pico.
  4. *Lluvia de costra* (aviso 0,95 s, 3 círculos pequeños en línea): sacude el ala y hace caer bloques de sal que dejan breves charcos hirvientes.
- **Truco para vencerla:** En la sala hay 4 placas de **costra frágil (`q`)** sobre salmuera. Si Sela atrae su *Picado* sobre una costra, la Garza hunde las patas en el fondo y queda **aturdida 3 s** (recibe ×1,25). Además es débil a **Tormenta** (`Látigo de Tormenta`).
- **Vida orientativa:** **320 PV** · ATK 15.
- **Receta y botín que guarda:** **Fragmento de Sello I** + receta de **Sable Salino** *(arma intermedia Nv. 12: ATK 12, VEL +2, físico rápido, pasiva: +15 % carga ATB en golpes ligeros)*.
- **Reutilización vs. arte nuevo:**
  - *Reutiliza:* esqueleto completo de `garza_vieja` (`BichoRig`, 14 huesos, cuello biarticulado y clips `picotazo`, `aletazo`, `salto`).
  - *Arte nuevo:* rehacer el dibujo de `garza_vieja` a alta resolución (ya pedido en `DECISIONES.md` #10 para el ala abierta y anotado en `BITACORA.md` por venir de 425 px) + cresta de cristal rosa en la cabeza.

### Subjefe 2 · **El Mastín de Brasas (Alfa del Osario)** *(Tramo I · Nv. 7–8)*
- **Zona y sala:** **Cripta de la Ceniza** · nueva **Cámara del Horno** (al oeste tras abrir la reja `W` de los guardianes).
- **Silueta:** bestia cuadrúpeda masiva y baja (`scale ~3.1`), lomo erizado de agujas de cuarzo incandescente, fauces abiertas de brasa y cola larga con llama.
- **Golpes con aviso (4):**
  1. *Doble dentellada* (aviso 0,50 s, frente corto): dos mordiscos seguidos avanzando.
  2. *Salto incinerador* (aviso 0,95 s, círculo rojo en destino): salta desde lejos y deja un aro de brasas al aterrizar.
  3. *Aullido de la jauría* (aviso 1,10 s, ondas celestes concéntricas): se da Prisa y despierta 2 Sabuesos débiles (25 PV) si no se corta.
  4. *Embestida de carbón* (aviso 0,85 s, franja recta roja **imparable**): carga en línea dejando chispas detrás.
- **Truco para vencerlo:** Cortar su *Aullido* con un golpe fuerte (`K`), `Quiebraescudos` o `Anillo de Escarcha` lo **tambalea al instante**. Al recibir **Escarcha** mientras arde, su lomo se apaga 6 s y pierde el daño de Quemadura.
- **Vida orientativa:** **420 PV** · ATK 17.
- **Receta y botín que guarda:** **Fragmento de Sello II** + receta de **Mandoble de Ceniza** *(arma intermedia Nv. 16: ATK 15, VEL -1, físico pesado, pasiva: +35 % daño de postura/tambaleo)*.
- **Reutilización vs. arte nuevo:**
  - *Reutiliza:* esqueleto cuadrúpedo de `sabueso` (`BichoRig`, 14 huesos, galope + `mordisco`, `salto`, `aullido` + corte de aullido ya programado en `cortaAullido()`).
  - *Arte nuevo:* 3 piezas nuevas sobre el mismo rig (cabeza con fauces ardientes, lomo con crestas de cuarzo, cola flameante) y paleta carbón/ámbar.

### Subjefe 3 · **El Confesor del Péndulo** *(Tramo I · Nv. 9–10)*
- **Zona y sala:** **Capilla de la Escarcha** · nuevo **Ábside del Coro** (al sur tras abrir la reja `S` con los dos cristales).
- **Silueta:** clérigo muy alto y demacrado (`scale ~3.3`), túnica rasgada con mitra quebrada, sosteniendo un incensario-péndulo helado con cadena larga que oscila con física propia.
- **Golpes con aviso (4):**
  1. *Voleo del incensario* (aviso 0,65 s, arco ancho): barrido horizontal largo con el péndulo.
  2. *Campanada glacial* (aviso 0,85 s, círculo bajo Sela con runas de escarcha): columna de hielo a distancia que aplica Frío.
  3. *Círculo de penitencia* (aviso 1,00 s, anillo hueco alrededor del jefe): estalla la zona media (de 2,5 m a 6 m), obligando a pegarse a él o alejarse mucho.
  4. *Sentencia descendente* (aviso 0,80 s, franja corta **imparable** al bajar del 50 % PV): azota el incensario contra el suelo creando 3 carámbanos en abanico.
- **Truco para vencerlo:** Es el maestro del **parry** antes del Centinela: parar su *Voleo del incensario* hace rebotar la cadena, le quiebra la postura de golpe y le apaga el aura fría. Débil a **Fuego** (`Chispa` / `Oleada de Ascuas`).
- **Vida orientativa:** **520 PV** · ATK 19.
- **Receta y botín que guarda:** **Fragmento de Sello III** + receta de **Estoque de Cuarzo Puro** *(arma intermedia Nv. 20: ATK 12, MAG 6, VEL +2, cristal, pasiva: los remates devuelven +0,4 ATB — puente natural antes de las armas celestiales)*. *(Además, la **Daga de Cuarzo** pasa a receta descubierta en cofre o compra de nivel medio para no solaparse).*
- **Reutilización vs. arte nuevo:**
  - *Reutiliza:* esqueleto de `acolito` (`BichoRig`, 18 huesos con cadena y farol con física de muelle `cuelga`, halo en el suelo y clips `mazazo`, `reves`, `conjuro`).
  - *Arte nuevo:* 3 piezas nuevas (mitra rota, incensario monumental de escarcha, capa de coro rasgada) con tinte azul glaciar.

### Subjefe 4 · **El Viejo del Ámbar** *(Tramo II · Nv. 14–16)*
- **Zona y sala:** **Bosque Petrificado** · nueva **Raíz del Árbol Padre** (cámara interior al abrir el tronco del sur).
- **Silueta:** coloso ancho y pesado (`scale ~3.6`), hombros asimétricos cubiertos de corteza de piedra y savia luminosa, barba de musgo mineral y un hacha doble incrustada en el brazo.
- **Golpes con aviso (4):**
  1. *Hachazo partetroncos* (aviso 0,78 s, línea corta): golpe vertical muy lento y muy fuerte.
  2. *Siega de raíces* (aviso 0,68 s, arco amplio de 220°): tajo de abajo arriba que levanta polvo y astillas.
  3. *Onda de savia* (aviso 1,05 s, franja larga de raíces `brote`): hilera de raíces que persigue la línea de Sela.
  4. *Enraizar* (aviso 1,10 s, aura ámbar): clava el hacha y se cura 4 % PV/s durante 4 s mientras brotan raíces en la tierra rota (`%`).
- **Truco para vencerlo:** Interrumpir *Enraizar* golpeándolo con **Fuego** (`Filo del Alba` recién ganado al Centinela o `Oleada de Ascuas`) prende su savia y le provoca una explosión de Quemadura (×1,5 daño + Tambaleo).
- **Vida orientativa:** **760 PV** · ATK 23.
- **Receta y botín que guarda:** receta de **Hacha-Hoja de Ámbar** *(arma intermedia T3, Nv. 26: ATK 18, VEL 0, físico/fuego suave, pasiva: rompe escudos con 1 solo golpe cargado)* + **Corazón de ámbar**.
- **Reutilización vs. arte nuevo:**
  - *Reutiliza:* esqueleto de `talador` (`BichoRig`, 13 huesos + barba con muelle + poses nuevas de siega de abajo arriba ya aprobadas en `DECISIONES.md` #2 + `brote` de raíces).
  - *Arte nuevo:* 2–3 piezas nuevas (hombrera de copa petrificada con ámbar brillante, hacha doble, máscara de corteza).

### Subjefe 5 · **El Perforador de la Geoda** *(Tramo III · Nv. 19–21)*
- **Zona y sala:** **Minas de Cuarzo** · nueva **Cámara de la Veta Madre** (tras romper el tapón oeste `X` o abrir la veta `V` al apagar los faroles).
- **Silueta:** obrero deformado y jorobado (`scale ~3.7`), con un brazo derecho gigantesco convertido en maza-taladro de geoda violeta y el pecho abierto dejando ver un núcleo cristalino.
- **Golpes con aviso (4):**
  1. *Martillo de veta* (aviso 0,85 s, círculo frontal grande): aplasta el suelo y levanta 5 agujas de cuarzo alrededor.
  2. *Gancho arrastrado* (aviso 0,62 s, arco corto): barrido ascendente rápido para castigar si te quedas pegado.
  3. *Falla cristalina* (aviso 1,10 s, 2 franjas en «V» usando `brote`): dos líneas divergentes de cristales morados.
  4. *Carrera ciega* (aviso 0,95 s, línea roja **imparable** a través de la sala): embiste con el brazo-geoda hacia delante hasta chocar con un muro o pilar.
- **Truco para vencerlo:** Su brazo-geoda reduce un 50 % el daño frontal. Si Sela lo hace estrellarse con su *Carrera ciega* contra uno de los **pilares de cuarzo** (o le lanza la **vagoneta cargada** de la sala), la geoda se resquebraja 5 s y queda vulnerable por todos lados a **Sombra** (`Veredicto Nocturno` / `Sentencia de Cristal`).
- **Vida orientativa:** **940 PV** · ATK 26.
- **Receta y botín que guarda:** receta de **Filo de Veta Viva** *(arma intermedia T4, Nv. 34: ATK 16, MAG 8, VEL 1, cristal, pasiva: ignora 30 % de DEF y defensa de escudos)* + **Candil del minero**.
- **Reutilización vs. arte nuevo:**
  - *Reutiliza:* esqueleto de `capataz` (`BichoRig`, 12 huesos, brazo colosal y clips `mazo`, `gancho`, `brote`) + sistema de vagonetas de `src/juego/biomas.ts`.
  - *Arte nuevo:* 2 piezas nuevas (brazo-geoda violeta con grietas luminosas y casco roto con núcleo en el pecho).

### Subjefe 6 · **El Juez de la Campana** *(Tramo III · Nv. 23–25)*
- **Zona y sala:** **Cumbres Heladas** · nuevo **Campanario del Viento** (detrás de la puerta de hielo `S` al encender los 3 braseros).
- **Silueta:** caballero monolítico y geométrico (`scale ~3.5`), oculto tras un escudo-campana de bronce helado casi tan alto como él, lanza-badajo larga y capa rígida batida por la ventisca.
- **Golpes con aviso (4):**
  1. *Estocada tras el muro* (aviso 0,65 s, línea estrecha): lanza que asoma sin abrir del todo el escudo.
  2. *Embate con viento a favor* (aviso 0,95 s, franja larga): carga con el escudo; si coincide con la ráfaga de la cumbre recorre el doble.
  3. *Tañido de escarcha* (aviso 1,05 s, onda expansiva con 2 anillos): golpea su propio escudo con la lanza creando una onda sónica que aplica Frío y empuja.
  4. *Tajo de badajo* (aviso 0,80 s, arco rojo **imparable**): abre el escudo y descarga un golpe vertical pesado (única ventana natural de frente).
- **Truco para vencerlo:** Su escudo frena casi todo de frente (usa `paraEscudo()` de [bichos.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/bichos.ts#L228-L238)). Hay que esquivar su *Embate* contra uno de los 2 **braseros encendidos** de la sala (o golpearlo por la espalda durante el *Tajo de badajo*): el choque con el fuego derrite su escarcha y lo aturde 3,5 s.
- **Vida orientativa:** **1.080 PV** · ATK 28.
- **Receta y botín que guarda:** receta de **Armadura de la Cumbre** *(armadura forjable T4, Nv. 36: DEF 13, PV +35, MAG +4)* y receta de **Espada del Badajo** *(arma intermedia T4, Nv. 38: ATK 20, VEL 1, físico/tormenta)* + **Campana de la cumbre**.
- **Reutilización vs. arte nuevo:**
  - *Reutiliza:* esqueleto de `guardian` (`BichoRig`, 17 huesos, escudo, capa con muelle, `paraEscudo()`, `embate`, `estocada`, `tajo`) + sistema de viento de `src/juego/clima.ts`.
  - *Arte nuevo:* 3 piezas nuevas (escudo-campana agrietado con runa, yelmo de juez sin visera, lanza-badajo). *(Además serviría como variante A que hoy falta en `BITACORA.md` para el Guardián).*

### Resumen comparativo de los 6 subjefes

| # | Subjefe | Tramo / Zona | Silueta | Rig reutilizado | Arte nuevo mínimo | Receta que guarda |
|---|---|---|---|---|---|---|
| 1 | Garza Blanca del Salar | I · Marisma | Ave zancuda altísima | `garza_vieja` | Rehacer alta res. + cresta | Sable Salino (Nv. 12) |
| 2 | Mastín de Brasas | I · Cripta | Cuadrúpedo con espinas | `sabueso` | Cabeza, lomo, cola | Mandoble de Ceniza (Nv. 16) |
| 3 | Confesor del Péndulo | I · Capilla | Clérigo + péndulo largo | `acolito` | Mitra, incensario, capa | Estoque de Cuarzo (Nv. 20) |
| 4 | Viejo del Ámbar | II · Bosque | Coloso arbóreo + hacha | `talador` | Hombrera, hacha doble | Hacha-Hoja de Ámbar (Nv. 26) |
| 5 | Perforador de la Geoda | III · Minas | Jorobado brazo-taladro | `capataz` | Brazo geoda, pecho | Filo de Veta Viva (Nv. 34) |
| 6 | Juez de la Campana | III · Cumbres | Caballero escudo-muro | `guardian` | Escudo-campana, yelmo | Espada del Badajo / Armadura (Nv. 36–38) |

---

## 4. Salas que faltan por mazmorra para alargar el recorrido

**[Leído en el código]** Hoy las 7 mazmorras/biomas de [mazmorras.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/mazmorras.ts) son **una sola sala de `22 × 22` casillas**, y tanto **La Sima de Cuarzo** ([simaCuarzo.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/world/zonas/simaCuarzo.ts)) como **Alto Sello** ([altoSello.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/world/zonas/altoSello.ts)) son una única sala de jefe sin mazmorra previa.

**[Propuesta]** Añadir **10 salas nuevas** en total (reutilizando exactamente las mismas `Ropa`, suelos, muros y muebles que ya existen en `src/world/zonas/`), organizadas para que cada mazmorra pase de «un solo cuarto» a un recorrido de **2 a 3 salas** con ritmo *exploración → acertijo → subjefe/custodio*:

| Mazmorra / Bioma | Hoy tiene | Salas que faltan (propuesta) | Función en el recorrido |
|---|---|---|---|
| **Marisma de Sal** *(Tramo I)* | 1 sala (compuertas + balsa) | **+1 sala: Balsa Hundida** (al sur/oeste al vaciar la balsa) | Arena del **Subjefe 1 (Garza Blanca)** con 4 islas de costra frágil `q` + cofre de receta y Fragmento I. |
| **Cripta de la Ceniza** *(Tramo I)* | 1 sala (llave + guardianes `W`) | **+1 sala: Cámara del Horno** (al oeste tras la reja `W`) | Arena del **Subjefe 2 (Mastín de Brasas)** con trampas de fuego en las esquinas + cofre de receta y Fragmento II. |
| **Capilla de la Escarcha** *(Tramo I)* | 1 sala (2 cristales → reja `S`) | **+1 sala: Ábside del Coro** (al sur tras la reja `S`) | Arena del **Subjefe 3 (Confesor del Péndulo)** con columnas para cubrirse + cofre de receta y Fragmento III. |
| **Pozo de Vado / Cámara de la Vigilia** *(Cierre Tramo I)* | Ninguna (el Centinela sale en la plaza o en Vega) | **+1 sala: Fondo del Pozo** *(solo si el Centinela baja al Pozo en Variante A; opcional si se queda en Vega)* | Antesala corta de cristal ámbar + ruedo limpio del **Centinela de Cuarzo** (evita pelear entre casas y NPC de la plaza). |
| **La Sima de Cuarzo** *(Tramo II)* | 1 arena directa con Maren | **+1 sala: Descenso de la Sima** (entre Vega y la arena de Maren) | Tramo previo con 2–3 enemigos de escarcha, un atajo desbloqueable y un cofre de materiales T3 antes de Maren. |
| **Bosque Petrificado** *(Tramo II)* | 1 sala (3 tocones → Árbol Padre) | **+1 sala: Corazón del Árbol Padre** (interior del tronco al sur) | Arena del **Subjefe 4 (Viejo del Ámbar)** con parches de tierra rota `%` + receta T3 y Corazón de ámbar. |
| **Claustro del Juicio** *(Tramo II–III)* | 1 sala (anillo con cristal alterno `t`) | **+1 sala: Galería de los Inquisidores** (ala norte antes de Cumbres) | Acertijo corto combinando barreras `A/B` con enemigos élites y cofre de `Núcleo de Veta` + receta de consumible T4. |
| **Minas de Cuarzo** *(Tramo III)* | 1 sala (vagonetas + 3 faroles) | **+1 sala: Cámara de la Veta Madre** (al oeste tras el tapón `X`) | Arena del **Subjefe 5 (Perforador de la Geoda)** con una vía de vagoneta usable en combate + receta T4 y Candil. |
| **Cumbres Heladas** *(Tramo III)* | 1 sala (viento + 3 braseros) | **+1 sala: Campanario del Viento** (al norte tras la puerta `S`) | Arena del **Subjefe 6 (Juez de la Campana)** con 2 braseros fijos y ráfagas laterales + recetas T4 y Campana. |
| **Alto Sello** *(Clímax)* | Antesala pequeña + arena del Rey Ciego | **+1 sala: Escalinata del Sello** (entre Vega y la antesala del Clérigo) | Pasillo ceremonial con 2 Inquisidores y 1 Errante de Brasa que sirve de examen final antes del Rey Ciego y da materiales T4/T5. |

**Prioridad práctica:** las **3 primeras salas** (Balsa Hundida, Cámara del Horno, Ábside del Coro) + opcionalmente el Fondo del Pozo son las únicas obligatorias para cerrar el Primer Tramo; las otras 6 se construyen después por lotes sin tocar el arranque.

---

## 5. Nivel general de Sela, habilidades ganadas y forja por recetas

### 5.1 Nivel general de Sela (propuesta sencilla y transparente)
**[Leído en el código]** Hoy no existe nivel ni experiencia en [types.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/types.ts), y los custodios auto-escalan su vida según los stats de Sela (`computeBossMaxHp`).

**[Propuesta]**
1. **Nivel de Sela de 1 a 30** (`level`, `xp` en `PersistentProgress`, compatible con partidas antiguas asignando un nivel inicial según custodios vencidos).
2. **Ganancia de experiencia:**
   - Enemigo T1: **20 EXP** · Enemigo T2: **40 EXP** · Élite T3: **75 EXP**.
   - Subjefe: **250–600 EXP** (según tramo) · Custodio: **500 / 900 / 1.400 EXP**.
   - Secreto / cofre principal / misión secundaria: **80–150 EXP** (así explorar y resolver acertijos también sube nivel sin obligar a *farmear* enemigos en bucle).
3. **Curva de experiencia:** sencilla y predecible: `EXP para subir = 80 + (nivel - 1) * 45` *(Nv. 1→2 pide 80; Nv. 5→6 pide 260; Nv. 10→11 pide 485; Nv. 20→21 pide 935)*.
4. **Crecimiento por nivel de Sela** (sobre la base actual de Nv. 1: 120 PV, 12 ATK, 6 MAG, 0 DEF):
   - **+7 PV máximos** por nivel *(Nv. 1: 120 · Nv. 11: 190 · Nv. 20: 253 · Nv. 26: 295, más bonos de armadura y reliquia)*.
   - **+1 ATK** por nivel *(Nv. 1: 12 · Nv. 11: 22 · Nv. 20: 31 · Nv. 26: 37, más el arma)*.
   - **+1 MAG** por nivel *(Nv. 1: 6 · Nv. 11: 16 · Nv. 20: 25 · Nv. 26: 31, más el equipo)*.
   - **+1 DEF cada 2 niveles** *(Nv. 11: +5 DEF base · Nv. 26: +12 DEF base, más armadura)*.

### 5.2 Cómo hacer del Centinela un muro real hasta el nivel recomendado
**[Propuesta]** Tres ajustes sencillos que funcionan juntos:
1. **Quitar el auto-escalado elástico de los custodios:** retirar `computeBossMaxHp(selaMaxHp, selaAtk)` y el escalado por `score` en jefes. Cada custodio y enemigo tiene **vida y daño fijos** según su nivel de zona. Así cada nivel ganado y cada arma intermedia forjada se nota de verdad en el daño que hace Sela.
2. **Modificador suave por diferencia de nivel (`Δ = nivelEnemigo - nivelSela`):**
   - Si `Δ ≤ 2`: sin penalización (×1,0 daño hecho y recibido).
   - Si `Δ ≥ 3`: por cada nivel por encima de 2, Sela hace **-12 % daño** (tope -60 % a `Δ ≥ 7`) y recibe **+12 % daño** (tope +60 %).
   - Resultado concreto contra el **Centinela (Nv. 11, ~2.200 PV totales en 3 fases, 26 ATK base)**:
     - **A Nv. 1–4** con Espada Mellada (`ATK 20`, `120 PV`): Sela hace solo el 40 % del daño (~8 por golpe) y recibe golpes de ~40–50 PV (2–3 golpes y cae). Es un **muro real**: te avisa nada más tocar el Pozo y se siente al primer intercambio.
     - **A Nv. 7–8** con 1–2 subjefes y arma intermedia (`ATK ~32`, `170 PV`): pelea muy exigente pero ya posible para un jugador muy fino con parry y esquiva.
     - **A Nv. 10–12** tras explorar el primer tramo (`ATK ~36–40`, `210 PV`, armadura intermedia y 3 fragmentos): **0 % penalización**, duelo tenso, largo y justo.
3. **Aviso honesto en interfaz (sin prohibir):** al acercarse al Pozo/Altar o entrar en una zona por encima de `nivelSela + 3`, aparece una etiqueta discreta de nivel recomendado (rojo si estás 4+ niveles por debajo, ámbar si faltan 2–3, verde/blanco si estás listo).

### 5.3 Tabla de niveles por zona

| Tramo | Zona | Nivel zona | Enemigos | Subjefe / Custodio | Recompensa clave |
|---|---|---:|---|---|---|
| **I · Inicio** | Vado Ceniza | 1 | — | — | Espada Mellada, tienda inicial (Hoja de Vado, Casaca gastada) |
| **I · Exploración** | Prados de Ceniza | 2–4 | Sabueso, Errante | — | Materiales T1, monedas, acceso a rutas |
| **I · Exploración** | Sendero del Molino | 4–6 | Acólito, Errante, Sabueso | — | Peaje del Molino, receta de *Chaleco de ceniza* (Altar Helado) |
| **I · Subjefe 1** | Marisma de Sal + Balsa Hundida | 5–6 | Garza, Garza Centenaria | **Garza Blanca (Nv. 6)** | Fragmento I + receta **Sable Salino** + Caracola |
| **I · Subjefe 2** | Cripta de la Ceniza + Horno | 7–8 | Errante Brasa, Acólito, Sabueso | **Mastín de Brasas (Nv. 8)** | Fragmento II + receta **Mandoble de Ceniza** + Anillo ascua |
| **I · Subjefe 3** | Capilla de la Escarcha + Ábside | 9–10 | Vigía Glacial, Sabueso Tormenta | **Confesor del Péndulo (Nv. 10)** | Fragmento III + receta **Estoque de Cuarzo** + Botas veloces |
| **I · Puerta 1** | **Fondo del Pozo / Vega** | **11** | — | **Centinela de Cuarzo (Nv. 11)** | **1.ª Arma Celestial (`Filo del Alba`)**, Coraza, Llave, **Equipo 2** |
| **II · Expansión** | Vega de Cuarzo *(post-Centinela)* | 12–13 | Errante, Acólito | — | Cruce hacia Sima, Claustro y Alto Sello |
| **II · Subjefe 4** | Bosque Petrificado + Árbol Padre | 14–16 | Leñador, Talador | **Viejo del Ámbar (Nv. 15)** | Receta **Hacha-Hoja de Ámbar** + Corazón de ámbar |
| **II · Puerta 2** | **Descenso + La Sima de Cuarzo** | **16–18** | Vigía, Errante | **Maren, Nodriza (Nv. 18)** | **2.ª Arma Celestial (`Colmillo de Escarcha`)**, Manto, Esquirla, **Equipo 3** |
| **III · Avanzado** | Claustro del Juicio + Galería | 18–20 | Inquisidor, Sabueso Tormenta | — | Núcleos de veta, receta consumible T4 |
| **III · Subjefe 5** | Minas de Cuarzo + Veta Madre | 20–21 | Minero, Capataz | **Perforador de Geoda (Nv. 21)** | Receta **Filo de Veta Viva** + Candil del minero |
| **III · Subjefe 6** | Cumbres Heladas + Campanario | 23–25 | Guardián, Vigía | **Juez de la Campana (Nv. 24)** | Recetas **Espada del Badajo** y **Armadura Cumbre** + Campana |
| **III · Clímax** | **Escalinata + Alto Sello** | **26–28** | Inquisidor, Errante Brasa | **El Rey Ciego (Nv. 27)** | **3.ª Arma Celestial (`Veredicto Nocturno`)**, Regalia, Corona |

*(Nota sobre el nivel de objeto de `Filo del Alba` que hoy sale a Nv. 20 en `BITACORA.md`: si se reequilibran los valores o se suma un bono fijo de poder al cálculo `poderArma()` por tener Arte Legendario + estado elemental, las 3 armas celestiales quedarán claramente por encima de las armas intermedias de su mismo tramo).*

### 5.4 Desbloqueo progresivo de habilidades (en lugar de las 12 al inicio)
**[Propuesta]** Mantener las 12 habilidades que ya existen en [spells.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/spells.ts), pero ganarlas de forma escalonada por nivel de Sela (y/o victoria sobre custodios) para que subir de nivel emocione y el jugador aprenda el combate poco a poco:

| Nivel / Hito | Habilidad ganada | Elemento / Rol |
|---|---|---|
| **Inicio (Nv. 1)** | `Chispa` (`ember`) · `Costura de Luz` (`mend`) | Fuego básico + curación |
| **Nv. 3** | `Quiebraescudos` (`guard_break`) | Físico · rompe guardias y aplica Marcado |
| **Nv. 5** | `Anillo de Escarcha` (`frost_ring`) | Escarcha · control de grupo y clave para el Mastín |
| **Nv. 7** | `Látigo de Tormenta` (`storm_lash`) | Tormenta · cadena y postura (clave para Garza y Centinela) |
| **Nv. 9** | `Torbellino` (`whirl`) | Físico 360° |
| **Nv. 12** *(o al vencer al Centinela)* | `Oleada de Ascuas` (`inferno_wave`) | Fuego en cono |
| **Nv. 15** | `Velo Nocturno` (`night_veil`) | Prisa (+35 % vel. y ATB) |
| **Nv. 18** *(o al vencer a Maren)* | `Muro de Glaciar` (`ice_wall`) | DEF +5 y Congelado |
| **Nv. 21** | `Descarga de Veta` (`shock_burst`) | Rayo perforante lineal |
| **Nv. 24** | `Sentencia de Cristal` (`crystal_judgment`) | Cuarzo perforante (ignora 50 % DEF) |
| **Nv. 27** *(o antes del Rey Ciego)* | `Eclipse Abisal` (`abyssal_eclipse`) | Conjuro supremo de sala |

### 5.5 Forja por recetas descubiertas y ficha de materiales
**[Propuesta]**
1. **`discoveredRecipes: string[]`** en `PersistentProgress`:
   - **Recetas conocidas al empezar (3):** `Poción Mayor`, `Antídoto`, `Hoja de Vado` (así el jugador puede probar la forja en Vado Ceniza nada más reunir 3 polvos y 1 perno).
   - **Recetas comprables (2–3):** `Astilla de Cristal` y `Daga de Cuarzo` (pergaminos en la tienda de Vado) y `Ascua de Resurrección` (tienda de Alto Sello).
   - **Recetas descubiertas en cofres/altares (2–3):** `Chaleco de ceniza` (Altar Helado de Sendero del Molino), `Anillo de ascua` / `Botas veloces` o lotes T4–T5 en mazmorras.
   - **Recetas exclusivas de subjefes (6):** las 6 armas/armaduras intermedias de la sección 3 **solo se consiguen forjándolas** tras derrotar a su subjefe (no se venden hechas en tienda).
2. **Ficha de «Dónde encontrarlo» en materiales:** añadir un campo `sourceHint` a cada material en `ITEMS` (`Polvo de cuarzo`, `Perno agrietado`, `Catalizador elemental`, `Núcleo de veta` y, si se aprueba, 2–3 materiales simples de bioma) visible tanto en el Inventario como al inspeccionar una receta en la Forja.

---

## 6. Orden de construcción por fases pequeñas y decisiones para el usuario

### 6.1 Fases propuestas (ordenadas de menor a mayor riesgo)
1. **Fase 1 · Progreso base y reglas (código de sistemas, sin arte nuevo):**
   - Añadir `level`, `xp`, `discoveredRecipes` en `PersistentProgress` (migración automática de partidas guardadas).
   - Quitar `Hoja de Vado` del inicio (`DECISIONES.md` #5) y poner `Casaca gastada` en la tienda de Vado.
   - Desactivar el auto-escalado elástico de custodios (`computeBossMaxHp` / `score`), fijar tabla de niveles por zona y aplicar la curva de diferencia de nivel.
   - Activar el desbloqueo progresivo de las 12 habilidades y el filtrado de recetas por `discoveredRecipes` + `sourceHint` en materiales.
   - Corregir el nivel de objeto de las armas celestiales (para que `Filo del Alba` no quede debajo de la Daga de Cuarzo).
2. **Fase 2 · Primer tramo, Pozo y reubicación de armas celestiales:**
   - Implementar la variante elegida del Pozo Sellado y unificar la arena del Centinela.
   - Ajustar puertas del primer tramo (`Cripta`, `Capilla`, `Marisma`) y reubicar `Colmillo de Escarcha`.
   - Actualizar diálogos del Anciano, Mercader y Recaudador + misiones en `quests.ts`.
3. **Fase 3 · Armas intermedias del Primer Tramo:**
   - Crear los 3 iconos/hojas de las armas intermedias del Tramo I (`Sable Salino`, `Mandoble de Ceniza`, `Estoque de Cuarzo`) pasando sus PNG por `tools/sela/juego.py` (Sela ya es modular).
   - Añadir sus recetas y equilibrar tienda vs. forja.
4. **Fase 4 · 3 salas nuevas + 3 subjefes del Primer Tramo:**
   - Añadir *Balsa Hundida*, *Cámara del Horno* y *Ábside del Coro* en `mazmorras.ts` y `mapData.ts`.
   - Crear las piezas de arte nuevas mínimas y montar los 3 subjefes (`Garza Blanca`, `Mastín de Brasas`, `Confesor del Péndulo`) con barra menor, trucos y recompensas.
   - Probar el Primer Tramo completo a mano y con `mazmorras.mjs` / `partida.mjs`.
5. **Fase 5 · Salas y subjefes de Tramos II y III:**
   - Añadir las 3 armas intermedias tardías, las 6 salas restantes (*Descenso de la Sima*, *Corazón del Árbol Padre*, *Galería*, *Veta Madre*, *Campanario*, *Escalinata*) y los 3 subjefes tardíos (*Viejo del Ámbar*, *Perforador*, *Juez*).
6. **Fase 6 · Ajuste final de dificultad y pruebas completas:**
   - Pasar `completo.mjs`, `mazmorras.mjs`, `objetos.mjs`, comprobar fluidez a 60 fps y afinar daño/curva jugando a mano.

---

### 6.2 Decisiones que necesita el usuario para empezar

Por favor, elige una opción por cada punto (por ejemplo: `1A, 2A, 3A, 4A, 5A, 6A`):

**1. ¿Cómo se abre el Pozo Sellado y dónde se pelea contra el Centinela?**
- **1A (Recomendada):** Dos vías en el Pozo: reunir **3 Fragmentos del Sello** (de los 3 subjefes) para abrirlo limpio y pelear contra el Centinela normal, **o** forzarlo antes con la palma + 3 Astillas y despertarlo **Enfurecido**. Se pelea en una nueva sala (*Fondo del Pozo*) o en Vega, sin duplicar al jefe.
- **1B:** Pozo cerrado hasta tener los 3 Fragmentos **o** comprar una Llave de Sello cara al Mercader/Peaje (sin versión enfurecida del Centinela).
- **1C:** El Centinela se queda en Vega de Cuarzo tras una barrera de 2 subjefes, y el Pozo de Vado es solo un atajo secreto opcional.

**2. ¿Qué hacemos con `Colmillo de Escarcha` (hoy gratis en Sendero del Molino antes del Centinela)?**
- **2A (Recomendada):** Moverla a recompensa de **Maren** (2.ª arma celestial, temática de escarcha) y mover `Veredicto Nocturno` al **Rey Ciego** (o a un cofre sellado de Alto Sello tras Maren). En el Altar Helado del Molino queda la receta del *Chaleco de ceniza*. Así cada custodio se asocia limpiamente a un arma celestial y `Filo del Alba` es de verdad la primera.
- **2B:** Dejar `Veredicto Nocturno` en Maren y mover `Colmillo de Escarcha` al cofre final de **Cumbres Heladas** (tras el Subjefe 6), dejando en el Molino solo una receta intermedia.
- **2C:** Dejar `Colmillo de Escarcha` en Sendero del Molino, pero bloqueada por el **Subjefe 3** en la Capilla (sigue siendo previa al Centinela, en contra de la idea de que el primer custodio dé la primera arma celestial).

**3. ¿Cómo quieres que se vean los 6 subjefes respecto al arte?**
- **3A (Recomendada):** Reutilizar los 6 esqueletos `BichoRig` distintos (que no se parecen entre sí) + **2–3 piezas de arte nuevo** por subjefe (corona, incensario gigante, brazo-geoda, escudo-campana, etc.) y mayor escala. Rápido de construir y visualmente muy diferenciado.
- **3B:** Dibujo entero nuevo (hoja completa estilo custodio `JefeRig`) para los 3 subjefes del Primer Tramo y reutilización mejorada para los 3 del final.
- **3C:** Empezar con 3B/3A solo para los 3 subjefes del Primer Tramo y dejar los otros 3 para una segunda ronda tras jugar el arranque.

**4. ¿Cómo quieres que se sienta el «muro» del Centinela?**
- **4A (Recomendada):** Vida/daño fijos (sin auto-escalado) + **penalización suave por diferencia de nivel** a partir de 3 niveles por debajo (hasta -60 % daño hecho / +60 % recibido) + aviso de nivel recomendado en el Pozo. Se puede intentar antes, pero a Nv. 1–5 es casi imposible.
- **4B:** Solo vida/daño fijos sin fórmula de diferencia de nivel (la diferencia la marcan únicamente las estadísticas puras de nivel + equipo; un jugador muy hábil podrá vencerlo a Nv. 3 en una pelea muy larga).
- **4C:** Muro duro: además de los números fijos, el Pozo no deja entrar hasta alcanzar Nv. 8 o llevar al menos 2 Fragmentos.

**5. ¿Cómo prefieres ganar las 12 habilidades existentes (`SPELLS`)?**
- **5A (Recomendada):** Desbloqueo automático al subir el **nivel general de Sela** (tabla de 5.4: se empieza con `Chispa` y `Costura de Luz`, y cada 2–3 niveles o custodio llega una nueva).
- **5B:** Mitad por nivel de Sela y mitad comprando/encontrando **tomos** en cofres y tiendas.
- **5C:** Mantener las 12 abiertas desde el inicio pero hacer cumplir en código los requisitos `minMagReq` / `minAtkReq` que hoy solo son decorativos.

**6. ¿Qué alcance de armas intermedias y salas aprobamos para la primera entrega?**
- **6A (Recomendada):** Hacer **solo el Primer Tramo completo** primero (Fases 1 a 4: sistema de niveles/recetas, Pozo, 3 armas intermedias, 3 salas nuevas y los 3 primeros subjefes), jugarlo y validarlo, y luego pasar a Tramos II–III (Fase 5).
- **6B:** Aprobar ya el plan completo de los **6 subjefes y 10 salas** para ir construyéndolo fase a fase sin volver a parar.

---

## Findings

- **Auto-escalado contraproducente en custodios:** [combat.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/systems/combat.ts#L540-L548) (`computeBossMaxHp`) y [enemigos.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/enemigos.ts#L121-L125) escalan la vida de los custodios proporcionalmente a `selaMaxHp` y `selaAtk` (más `score`), anulando el efecto de hacerse más fuerte antes del Centinela.
- **Primera arma celestial accesible sin pelear:** `weapon.frost_fang` (Legendaria T4, Nv. 30) se recoge gratis en el Altar Helado de [senderoMolino.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/world/zonas/senderoMolino.ts#L71-L80) desde el minuto 0, contradiciendo el objetivo de que el primer custodio entregue la primera arma celestial.
- **Centinela duplicado en dos zonas:** aparece invocable en [vadoCeniza.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/world/zonas/vadoCeniza.ts#L166-L176) y además aparece automáticamente al entrar en [vegaCuarzo.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/world/zonas/vegaCuarzo.ts#L53-L55) (que está abierta desde el inicio).
- **Habilidades y recetas sin progresión:** las 12 habilidades de [spells.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/spells.ts) son usables desde Nv. 1 sin validar `minMagReq`/`minAtkReq` en [combateSela.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/combateSela.ts#L596-L618), y las 11 recetas de [recipes.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/recipes.ts) están todas abiertas desde el inicio y duplican el stock de tienda.
- **Equipo inicial y piezas huérfanas:** [storage.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/systems/storage.ts#L39) aún entrega `weapon.vado_blade` al inicio (pendiente de quitar según `DECISIONES.md` #5); `armor.worn_coat` existe en [items.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/items.ts#L140-L155) pero no se obtiene en ningún sitio; y `Filo del Alba` puntúa Nv. 20 frente a Nv. 29 de la `Daga de Cuarzo` en [progression.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/systems/progression.ts#L45-L71).
- **Mazmorras de un solo cuarto:** todas las mazmorras y biomas de [mazmorras.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/mazmorras.ts) son de una sola sala (`22 × 22`), y `sima_cuarzo` y `alto_sello` llevan directo al custodio sin salas previas.
- **Base sólida para reutilización:** los 10 rigs articulados de `BichoRig` ([bichosVistas.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/bichosVistas.ts), [rivalesLibreto.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/data/rivalesLibreto.ts)) y el sistema modular de armas de Sela ([exportar.py](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/tools/sela/exportar.py)) permiten crear 6 subjefes de siluetas muy distintas y nuevas armas intermedias con un coste acotado de arte nuevo.

## Status

- **Completado (solo lectura):** análisis del estado actual y documento de propuesta «Primer tramo y jefes» listo para revisión y toma de decisiones del usuario (6 preguntas con opciones en la sección 6.2).
- **Sin cambios en el repositorio:** no se ha creado ni editado ningún archivo.