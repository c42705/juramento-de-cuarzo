# Propuestas de historia y textos (29-12-2026)

Documento corto para que el autor elija. **No se modificó `src/` ni `contenido/historia/`.** Todo lo nuevo queda apagado en `contenido/en_espera/`.

---

## 1. Las cinco dudas de `docs/revision_historia.md`

Las cinco ya fueron decididas el 28-12 en `DECISIONES.md` (líneas 245–251) y están aplicadas en el juego. Se marcan **cerradas** y solo se señalan detalles menores para no reabrir nada ya decidido.

| Duda | Estado | Qué pasa hoy (archivo y línea) | Decisión vigente (`DECISIONES.md`) | Nota técnica / recomendación |
| --- | --- | --- | --- | --- |
| **12 · Pista del cofre del molino** | **CERRADA** | `contenido/historia/01_principal.json:16-19, 53-54` y `03_vado_ceniza.json:180-189` ocultan el cofre hasta `marca:llave_confesada`. `06_lugares.json:47` pone `"abre": "marca:llave_confesada"`. `src/world/zonas/personajes.ts:19-24` lo deja visible pero sin abrir. | **No se sabe antes de la confesión** (`DECISIONES.md:245-246`). | *Opciones ya resueltas:* ocultar hasta confesar (elegida) vs. pista libre vs. cofre oculto. **Recomendación:** mantener lo aplicado; al integrar `30_basto.json`, mover `marca:llave_confesada` al final de la confesión completa (`03_vado_ceniza.json:83` hoy la activa al elegir la pregunta corta `vado_elder_oath`). |
| **14 · Quién abre el Pozo** | **CERRADA** | `contenido/historia/21_ile.json:42-58` (`ile_espera` y `ile_llave`): Ile explica cómo usar la llave y manda ir al Pozo. `03_vado_ceniza.json:161-178` (`vado_well_key`): Sela abre y baja sola. | **Lo abre Sela; Ile solo explica** (`DECISIONES.md:247, 249`, texto de `ile_llave` aprobado). | *Opciones ya resueltas:* Sela abre (elegida) vs. Ile abre con escena propia. **Recomendación:** dejar el juego como está; solo actualizar la línea vieja de `docs/guion_textos.json:69` si se usa como referencia. |
| **23 · Descuento del Clérigo** | **CERRADA** | `contenido/historia/04_alto_sello.json:47-60` (`alto_cleric_pagado`, `alto_cleric_rechazado`) avisa de descuento o recargo. `src/juego/menus.ts:240-245` y `src/ui/hud/tienda.ts:15-17, 100-105` aplican `0.85` (pagado), `1.2` (rechazado) y `1.0` (sin decidir). | **El Clérigo avisa según el peaje** (`DECISIONES.md:250`). | *Opciones ya resueltas:* avisar descuento/recargo (elegida) vs. precio fijo vs. solo descuento. **Recomendación:** mantener lo aplicado; si entra el pago a plazos de la Capilla, confirmar si mientras haya deuda queda en `1.0` (recomendado). |
| **25 · «Segundo despertar»** | **CERRADA** | `contenido/historia/04_alto_sello.json:43` conserva «nadie sin la marca sobrevive al segundo despertar del Rey». `docs/HISTORIA.md:10` también llama «segundo despertar» al suceso de hace 3 inviernos. | **La frase del Clérigo se queda** (`DECISIONES.md:250`). | *Opciones ya resueltas:* dejar ambas (elegida) vs. cambiar la del combate. **Recomendación:** no tocarla; respetar la decisión vigente. |
| **28 · Regreso de salas de subjefes** | **CERRADA** | `contenido/historia/06_lugares.json:154-192` devuelve a `(-1, 12.6)` en Marisma (puerta `-1, 15`), `(-13, 12.6)` en Cripta (puerta `-13, 15`) y `(3, 12.6)` en Capilla (puerta `3, 15`). Las tres salas finales también (`193-258`). | **Sela reaparece frente a la puerta** (`DECISIONES.md:251`). | *Opciones ya resueltas:* frente a la puerta (elegida) vs. atajo a la entrada de la zona. **Recomendación:** sin cambios pendientes. |

---

## 2. Pistas del Final I (insinúan sin revelar)

> **Nota importante de continuidad:** El encargo dice «rito de 5.000 en el Altar Helado», pero en `DECISIONES.md:208, 264`, `docs/HISTORIA.md:49` y `contenido/historia/04_alto_sello.json:93-102`, el rito de **5.000 monedas** ocurre en el **Altar del Cristal Madre (Alto Sello)**, mientras que el **Altar Helado** guarda el *Colmillo de Escarcha*. Las pistas de abajo apuntan al **Altar del Cristal Madre**; confirmar si fue un desliz o si se quiere cambiar el lugar.

Cada versión tiene **25 palabras o menos**. Se reparten en las misiones secundarias existentes (`contenido/VOCABULARIO.md:161-168`).

| Misión secundaria (dónde va) | Requisito que insinúa | Versión A | Versión B |
| --- | --- | --- | --- |
| **`sq_mill_toll`** (Ordo / nota del peaje, `02_sendero_molino.json`) | Pagar el molino (150) + rito de **5.000** en el altar | «Ciento cincuenta compran tinta en el puente. El altar de arriba exige una bolsa que pesa mucho más que un molino.» *(21)* | «Aquí se anota el nombre con monedas de paso. Dicen que el altar de arriba solo abre la cuenta por cinco mil.» *(22)* |
| **`sq_vado_merchant`** (rumor de Mara, `03_vado_ceniza.json`) | Ahorrar para el pago grande del altar (5.000) | «Guarda la moneda si piensas subir entera. El molino es apenas la entrada; el altar no acepta calderilla ni deudas a medias.» *(22)* | «Las marcadas venden todo antes de subir. Si no juntas cinco mil, ni el mejor acero compra un pacto en el altar.» *(22)* |
| **`sq_marsh`** (tablón de la balsa, `05_parajes.json`) | **No forzar el Pozo** (abrir con llave o fragmentos) | «Quien rompe un sello a la fuerza queda marcado en la piedra. Hay puertas que solo escuchan a la llave o al tiempo.» *(23)* | «Si el Pozo cede bajo tu palma sin llave, el altar lo recordará. Lo forzado despierta más rabia que permiso.» *(20)* |
| **`sq_mines`** (pizarra del salón, `05_parajes.json`) | **No forzar el Pozo** + barrera de Vega abierta limpia | «La piedra distingue la mano que pide de la que arranca. Quien evita el atajo del Pozo llega limpio al juicio final.» *(22)* | «Tres fragmentos abren sin herir el sello. Quien fuerza la boca de abajo carga esa grieta hasta la nave vieja.» *(20)* |
| **`sq_velas`** (Abadesa / nota junto a las velas, `20_abadesa.json`) | **Página arrancada del Libro** + ir de **noche** | «Una hoja suelta guarda el precio real. Y en esta casa los pactos serios nunca se firman a plena luz.» *(20)* | «Antes de subir, busca lo que se arrancó del Libro. El altar solo escucha cuando la noche cubre las torres.» *(20)* |
| **`sq_peaks`** (losa de la cumbre, `05_parajes.json`) | Rito de **noche** (20:00 a 05:00) | «Cuando el sol se esconde y las sombras cubren la piedra, la Madre oye los nombres que el día calla.» *(20)* | «De día el altar cobra en silencio y olvida. De noche recuerda a quien trae todo lo prometido.» *(18)* |
| **`sq_forest`** (corteza del bosque, `05_parajes.json`) | Los **seis subjefes** vencidos | «Tres duermen abajo y tres vigilan arriba. Mientras quede uno en pie, la última cuenta de la piedra sigue incompleta.» *(20)* | «Quien silencia a los seis guardianes —los del agua, la brasa, el coro, el ámbar, la geoda y la campana— llega completo.» *(22)* |
| **`sq_frost_fang`** (Altar Helado, `02_sendero_molino.json`) | Las **tres armas legendarias** del Juramento | «El alba, la escarcha y la noche forman un solo juramento. El altar no reconoce a quien sube con las manos vacías.» *(22)* | «Una hoja recuerda el fuego; otra, el frío; la tercera, la noche. Juntas hablan en una lengua que el altar entiende.» *(21)* |

**Recomendación de uso:** elegir una sola versión (A o B) por misión y activarlas como líneas opcionales/apagadas por defecto hasta que el autor las apruebe.

---

## 3. Molinero Basto y la confesión del Anciano

Archivo en espera: [30_basto.json](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/contenido/en_espera/30_basto.json) (formato de `20_abadesa.json`).

### 3A. Molinero Basto

**Ya escrito por el autor** (`docs/guion_textos.json:38-45`):
- `dlg.basto.idle.1` (el molino gira mientras haya grano; saco a medias).
- `dlg.basto.offer.1` (150 monedas; «este molino debe algo más que el molino»).
- `dlg.basto.opt.accept` («Lo arreglo») y `dlg.basto.opt.decline` («No es mi problema»).
- `dlg.basto.accepted.1` (envía a hablar con Ordo antes del anochecer).
- `dlg.basto.waiting.1` (insiste en hablar con Ordo).
- `dlg.basto.after_deal.1` («No has pagado mi deuda: has comprado tu entrada»).
- `dlg.basto.after_refuse.1` y `.2` (la Iglesia apunta igual; solo cambia la página del Libro).

**Líneas que faltan (borrador incluido en `30_basto.json`):**
1. **`basto_que_es`:** respuesta si Sela pregunta «¿Qué es ese ‹algo más›?» antes de aceptar o rechazar.
2. **`basto_tras_plazos`:** reacción cuando Sela firma el peaje a plazos (`marca:peaje_plazos`).
3. **`basto_tras_grieta`:** reacción cuando Sela rompe la grieta lateral de la Capilla (`marca:capilla_grieta`).
4. **`basto_cofre_despues`:** solo aparece **tras** `marca:llave_confesada`, para no revelar el cofre antes de la confesión (`DECISIONES.md:245`).
5. **Ajuste menor para revisar:** en `dlg.basto.accepted.1`, el guion dice «Ordo suele estar en la plaza antes del anochecer», pero en el mapa actual el Recaudador está todo el día en el puente de `sendero_molino`. En `30_basto.json` se deja borrador ubicado en `sendero_molino` (`x: -7, z: 0`, sitio libre de `VOCABULARIO.md`, cerca del cofre en `-10.5, -9.6`). *Nota: el canon sitúa el molino en Prados de Ceniza; mientras no exista allí, `sendero_molino` evita duplicar o mover el cofre.*

### 3B. Confesión del Anciano

**Ya escrito por el autor** (`docs/guion_textos.json:55-60`, **sin nombrar a Maren**: dice «la madre de la niña»):
- `dlg.elder.mill_confession.1` a `.6` (incluidos en `30_basto.json` como `anciano_confesion`).

**Choque con `DECISIONES.md:256` (28-12) y duda menor:**
- `mill_confession.3` dice que «la madre de la niña... se ofreció a bajar a la Sima para que no se llevaran a su pequeña», pero `DECISIONES.md:256` decidió que **la niña quedó primero como garantía** (300 monedas; faltaban dos cosechas) y **la madre de la niña bajó después** para pagar el resto y recuperarla, y nunca volvió.
- `mill_confession.2` dice «**Diles** lo que firmaste, viejo.» (confirmar si el autor prefiere «**Dime** lo que firmaste, viejo.»).
- Por eso `30_basto.json` guarda **ambas versiones**: `anciano_confesion` (literal de `guion_textos.json`) y `anciano_confesion_28dic` (alineada con `DECISIONES.md:256`, también sin nombrar a Maren).

**Líneas que faltan (borrador incluido en `30_basto.json`):**
1. **`anciano_confesion_tras_llave`:** si Sela vuelve tras recoger `quartz_key`.
2. **`anciano_confesion_pozo_forzado`:** si Sela forzó el Pozo sin llave (`marca:pozo_forzado`).
3. **`anciano_confesion_pagina`:** si Sela ya leyó la página del Libro (`marca:pagina_leida`).
4. **Enlace técnico pendiente al integrar:** que `opciones[0]` ponga `marca:llave_confesada` al terminar de oír la confesión (y no antes en `03_vado_ceniza.json:83`).

---

## 4. Capilla: pagar a plazos o romper la grieta lateral

Archivo en espera: [31_capilla.json](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/contenido/en_espera/31_capilla.json) (formato de `20_abadesa.json`).

Cumple `DECISIONES.md:109`: dos vías para entrar a la Capilla sin haber decidido aún el peaje. Si la deuda nunca se salda, cae en **Final III**.

- **Vía A · Pagar a plazos (`capilla_plazos_oferta`, `acepta`, `pendiente`, `saldado`):**
  - *Cifras propuestas (por elegir del autor):* **50 monedas** de primer abono para abrir la reja con una señal (`marca:peaje_plazos`) y **100 monedas** pendientes para saldar las 150 y recibir `seal_pass` (`marca:peaje_pagado`).
  - Mientras esté en `marca:peaje_plazos`, la Capilla queda abierta, pero no cuenta como `peaje_pagado` para el Final I ni para el Salvoconducto.
- **Vía B · Grieta lateral (`capilla_grieta_examinar`, `abierta`, `pagado`, `rechazado`, `plazos`):**
  - Objeto examinable en `sendero_molino` (`x: -1, z: 6`, sitio libre de `VOCABULARIO.md`).
  - Un golpe fuerte rompe el muro lateral (`marca:capilla_grieta` y `marca:capilla_abierta`) y deja entrar sin cruzar la reja de Ordo; el peaje sigue pendiente (sin `seal_pass`, cae en Final III si no se resuelve).
  - Si el jugador ya pagó, rechazó o firmó a plazos, la grieta muestra una línea breve acorde y no obliga a romperla.
- **Nota de integración:** los nodos `capilla_plazos_*` usan la voz `recaudador` (`00_voces.json`) para colgarse de `toll_collector` (`02_sendero_molino.json`) cuando el autor apruebe cifras y texto.

---

## Decisiones que le tocan al autor

1. **Pistas del Final I:** confirmar que las 5.000 monedas van en el **Altar del Cristal Madre (Alto Sello)** y elegir versión A o B para cada misión secundaria.
2. **Confesión del Anciano:** elegir entre `anciano_confesion` (literal de `guion_textos.json`) o `anciano_confesion_28dic` (alineada con `DECISIONES.md:256`), y confirmar «Diles» vs. «Dime».
3. **Basto:** confirmar ubicación provisional (`sendero_molino`) y si se agrega `basto_que_es` y las reacciones a plazos/grieta/cofre.
4. **Capilla:** confirmar reparto del pago a plazos (propuesta: 50 + 100 = 150) y si la grieta lateral pide un ataque real en el mapa o una opción de diálogo.
