Plan de construcción para **Partida nueva + (NG+)** en *Juramento de Cuarzo*, basado únicamente en lectura del estado actual del repositorio. No se editó ningún archivo ni se usó `git`.

> **Punto de partida decidido (`DECISIONES.md`):** la historia termina cerca del **nivel 89** (Ajuste A, Rey Ciego ~85 + «Ojos Abiertos» +5 → ~89–90), tope de Sela **99**, enemigos hasta **120**, daño hasta **99.999** (normal: 9.999), combos más largos y multiplicadores más agresivos, y «Ojos Abiertos» + 5.º segmento ATB se conservan en NG+.  
> **Campo nuevo recomendado:** `partidaNuevaPlus?: number` en `PersistentProgress` (`0` = normal, `1` = primer ciclo NG+; permite escalar reglas sin romper guardados viejos ni cambiar el `schemaVersion`).

---

## 1. Qué se conserva y qué se reinicia (campo por campo)

Fuente: `PersistentProgress` en [types.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/types.ts#L298-L374) y [storage.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/systems/storage.ts#L20-L89).

| Campo | Acción en NG+ | Valor / Regla |
| --- | --- | --- |
| `schemaVersion` | Conserva | `1` (solo se añade `partidaNuevaPlus`). |
| `zone`, `playerX`, `playerZ` | Reinicia | `'vado_ceniza'`, `0`, `5.5`. |
| `hp`, `maxHp` | Recalcula | `maxHp = vidaMaxima(...)` con nivel y equipo conservados; `hp = maxHp`. |
| `atb` | Reinicia | `cargaMaxDe(p)` (`5` con `ojosAbiertos`, `4` sin él). |
| `coins` | Conserva | Intacto (facilita forja y peajes/consumibles NG+). |
| `score` | Conserva | Intacto (acumulativo; ver nota de `endingReached` en §3). |
| `level`, `xp`, `escala` | Conserva | Nivel y `xp` intactos (`escala: 99`, tope `99`). |
| `equippedWeapon`, `unlockedWeapons` | Conserva | Todas las armas y la equipada. |
| `equippedArmor`, `equippedAccessory`, `ownedEquipment` | Conserva | Toda armadura/reliquia (incluida `armor.eternal_regalia` y la reliquia de las 3 llaves cuando exista). |
| `equippedSpells`, `ordenHechizos` | Conserva | Orden de hechizos por arma saneado al nivel actual. |
| `equipos`, `equipoActivo` | Conserva | Los 3 equipos se mantienen (ver riesgo en `equiposAbiertos` §3); `atb` de cada uno al máximo. |
| `quickItems` | Conserva | Accesos rápidos actuales. |
| `inventory` | **Parcial** | **Conserva** consumibles (`potion_*`, `antidote`, `balsamo_sal`, `resina_templada`, `diapason_cuarzo`, `venda_ceniza`, `crystal_splinter`, `resurrection_ember`) y materiales (`quartz_dust`, `cracked_bolt`, `elemental_catalyst`, `vein_core`). **Reinicia a `0`** los 13 objetos `category === 'key'` (`quartz_key`, `crystal_shard_main`, `shard_half_abadesa`, `shard_half_maren`, `pagina_libro_sello`, `seal_pass`, `blind_king_crown`, `llave_ambar`, `llave_violeta`, `llave_celeste`, `verdict_part_1`, `verdict_part_2`, `verdict_part_3`). *Excepción sugerida:* si aún no forjó `weapon.night_verdict`, conservar `verdict_part_1..3` solo si el autor quiere permitir terminarlo sin repetir salas (ver §5). |
| `discoveredRecipes` | Conserva | Todas las recetas aprendidas. |
| `wellOpened`, `pozoForzado` | Reinicia | `false` (imprescindible para volver a optar al Final I). |
| `millToll` | Reinicia | `'unresolved'`. |
| `bossesDefeated` | Reinicia | `{ centinela: false, maren: false, rey_ciego: false }`. |
| `fragmentos` | Reinicia | `{ garza: false, mastin: false, confesor: false }`. |
| `subjefesVencidos` | Reinicia | Todos en `false`. |
| `barreraVegaAbierta` | Reinicia | `false`. |
| `centinelaEnfurecido` | Reinicia | `false`. |
| `pendingBossDrops` | Reinicia | `[]` (evita duplicar botines viejos). |
| `journalNotes` | Reinicia | Nota inicial de llegada a Vado Ceniza. |
| `prioritizedQuestId`, `activeMainQuestId`, `activeSideQuestId` | Reinicia | `'mq_well'`, `'mq_well'`, `'sq_mill_toll'`. |
| `worldTimeHours` | Reinicia | `10.5`. |
| `horasMundo`, `subjefeCayo` | Reinicia | `0` y todos en `-99` (para que los subjefes nocturnos respeten el ciclo). |
| `discoveredRooms`, `zonasPresentadas` | Reinicia (ver §5) | `['vado_ceniza']` y `[]` (recomendado: re-explorar y ver emblemas; alternativa en §5). |
| `unlockedFastTravelPois` | Reinicia | `['poi_vado_plaza']` (evita saltar la barrera de Vega o Alto Sello por viaje rápido). |
| `tutorialArmas` | Conserva | `true` (ya sabe cambiar armas; evita interrupciones). |
| `endingReached` | Reinicia | `null` (pero **no** borra `HEROINA_KEY` ni `MARCA_KEY`: Boss Rush sigue abierto). |
| `mazmorras` | Reinicia | `[]` (reabre cofres, palancas, braseros y puzles; incluye Altar Helado). |
| `marcas` | Reinicia | `[]` (borra `rito_pagado`, `vela_*`, `velas_todas`, `llave_*`, `puesta_*` y marcas de historia). |
| `misionPasos`, `misionesHechas` | Reinicia | `{}` y `[]`. |
| `debilidadesVistas` | Conserva | Conocimiento de bestiario ganado por el jugador. |
| `jefesVistos` | Conserva | Evita repetir escenas ya vistas (o reiniciar si el autor prefiere revivirlas). |
| `ojosAbiertos` | Conserva | `true` (esquiva perfecta mejorada + 5.º segmento ATB). |
| `ojosAbiertosNiveles` | Conserva | `true` (idempotente: el salto de `+5` niveles no se repite gratis al volver a vencer al Rey Ciego). |
| `partidaNuevaPlus` *(nuevo)* | Incrementa | `(prev.partidaNuevaPlus ?? 0) + 1`. |

*(Al margen de `PersistentProgress`: `juramento_cuarzo_heroina_v1`, `juramento_cuarzo_rush_v1` y `juramento_cuarzo_settings_v1` se conservan intactos.)*

---

## 2. Curva de enemigos, daño y recompensas (meta: ~4 min por jefe)

Fórmulas actuales en [nivel.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/systems/nivel.ts#L19-L205): `potencia(n) = 17^((n-1)/69)`, `aguante(n) = (120 + 7(n-1)) / (120 + 7·PASO·(n-1))`, `PASO = 26/69`.

### 2.1 Escala de referencia (niveles 85 → 120)

| Nivel | `potencia(n)` | `aguante(n)` | `escalaNivel.hpMult` | `escalaNivel.dmgMult` | `cadenceMult` | `expBase(n)` |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 85 | 31,47 | 2,07 | 1,709 | 1,382 | 0,760 | 1.816 |
| 89 | 37,09 | 2,09 | 1,743 | 1,400 | 0,748 | 1.990 |
| 95 | 47,45 | 2,11 | 1,794 | 1,427 | 0,731 | 2.266 |
| 99 | 55,92 | 2,13 | 1,828 | 1,446 | 0,720 | 2.460 |
| 100 | 58,27 | 2,13 | 1,836 | 1,450 | 0,717 | 2.510 |
| 105 | 71,55 | 2,15 | 1,878 | 1,473 | 0,703 | 2.766 |
| 110 | 87,85 | 2,17 | 1,921 | 1,496 | 0,688 | 3.035 |
| 115 | 107,87 | 2,18 | 1,963 | 1,518 | 0,674 | 3.316 |
| 120 | 132,46 | 2,20 | 2,005 | 1,541 | 0,660 | 3.610 |

**Problema actual en `golpeRival(ne, ns)`:** con Sela en 99 y un rival en 120, el castigo `min(0.6, 0.045 * (ne - ns - 5))` llega a **`+60 %` fijo** (`golpeRival(120, 99) = 11,88`). Con `DEF 40` y `Regalia` + `Ascenso` (`757 PV` con Ascenso, `891 PV` sin):
- **Rey Ciego NG+ (Nv 120, raw 35):** pega **360 por golpe** (**2,1 golpes** con Ascenso, 2,5 sin) → demasiado castigador.
- **Maren NG+ (Nv 110, raw 30):** pega **207** (3,7 golpes).
- **Juez NG+ (Nv 118, raw 28):** pega **272** (2,8 golpes).
- **Común NG+ (Nv 120, raw 16):** pega **135** (5,6 golpes).

**Ajuste propuesto en NG+:** bajar el tope del castigo por diferencia de nivel de `0.60` a **`0.25`** (o paso `0.02` desde +6 niveles) cuando `partidaNuevaPlus > 0`. Resultado contra Sela Nv 99 (`DEF 40`):
- Rey Ciego Nv 120: **269/golpe** (2,8 golpes con Ascenso / 3,3 sin — exigente pero justo).
- Juez Nv 118: **201/golpe** (3,8 golpes).
- Común Nv 120: **93/golpe** (8,1 golpes — sin morir de sorpresa en salas).

### 2.2 Daño de Sela, combos más largos y umbrales visuales

Simulación con Sela equipada con `Veredicto Nocturno` (ATK 12, ×1,2 de noche/Alto Sello), `Regalia del Sello Eterno` (`DEF 16, PV 45, MAG 8`) y reliquia `Ascenso` (`-15 % PV máx`, `+40 %` vs jefes):

| Nivel Sela | ATK día / noche | Golpe normal día / noche | Remate máx. normal (`9.999`) | Remate máx. NG+ (`99.999`) | DPS robot (100 %) día / noche+Asc. | Daño en 80 s robot (~4 min humano) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 89 | 57 / 68 | 2.579 / 3.077 | 9.999 | **53.462** | 8.450 / 16.129 | 676k / 1,29M |
| 95 | 59 / 71 | 3.416 / 4.110 | 9.999 | **71.416** | 11.190 / 21.545 | 895k / 1,72M |
| 99 | 61 / 73 | 4.162 / 4.981 | 9.999 | **86.534** | 13.634 / 26.106 | 1,09M / 2,09M |

- **Tope de daño:** `DANO_MAX = 9999` (normal) vs `DANO_MAX_NGP = 99999` (`partidaNuevaPlus > 0`) en [danoEnemigo.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/danoEnemigo.ts#L206).
- **Combos más largos (propuesta numérica):**
  - Normal (hoy): ventana `hitComboMaxTime = 4.2 s` (`src/main.ts:177`), bono `min(40, hits * 4)` (+40 % en 10 golpes).
  - NG+: ventana **`5.5 s`**, bono **`min(90, hits * 5)`** (+90 % al llegar a 18 golpes). Así un remate fuerte de Nv 99 en noche con crítico, debilidad y Ascenso llega a ~86.534 (casi 99.999, reservando el techo exacto para estados amplificadores/rompe-guardia).
- **Umbrales de color/fuego en [logos.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/ui/hud/logos.ts#L14-L15):** en NG+ un golpe normal de Nv 99 ya ronda `4.100–5.000`, así que `5.000`/`8.000` saturaría la pantalla de números rojos y en llamas. Propuesta para NG+:
  - `DANO_GIGANTE_NGP = 25000` (rojo gigante y logo `CRITICAL` si es crítico).
  - `DANO_ARDE_NGP = 50000` (rojo gigante con fuego).

### 2.3 Niveles y vida de jefes en NG+ (meta: ~4:00 min humanos)

> **Hallazgo crítico:** hoy `enemigosSpawn.ts:156` multiplica la vida de custodios y subjefes por `potencia(nivel)` del rival. Si un jefe pasa de Nv 28 a Nv 100 (`potencia` ×19,2), **escala mucho más rápido que Sela** (Nv 89→99 solo sube `potencia` ×1,5). Usar `potencia(nivel)` sin ajuste haría que la Garza durase un minuto y el Perforador **más de 10**.

Para mantener **~4:00 min** (80 s de robot de referencia) frente a Sela Nv 89–99 en NG+, conviene calcular la vida NG+ con un **objetivo directo de duración** (`vidaNGP = dpsRef * 80` en custodios de `4,4X`; y `dpsRef * 91` en subjefes sin transiciones de fase, con actividad `0,38` según `equipo_34_99.md`):

| Jefe | Nivel NG+ | Vida si se usa `potencia(ne)` cruda *(evitar)* | Vida NG+ propuesta (total) | Base F1 (`4,4X` custodios) | Duración humana est. (~con Veredicto/ópt.) |
| --- | :---: | :---: | :---: | :---: | :---: |
| **Garza Blanca** | 95 | 227.774 | **520.000** | — | ~3:20–4:00 (Sela 89–91) |
| **Mastín de Brasas** | 98 | 289.838 | **620.000** | — | ~3:30–4:10 (Sela 91–93) |
| **Confesor del Péndulo** | 102 | 379.527 | **740.000** | — | ~3:40–4:15 (Sela 93–95) |
| **Centinela de Cuarzo** | 100 | 487.117 | **920.000** | `209.000` (×1,4 si enfurecido) | ~3:50–4:20 (Sela 94–96) |
| **Viejo del Ámbar** | 108 | 849.722 | **880.000** | — | ~3:50–4:20 (fuego acelera) |
| **Maren** | 110 | 1.120.994 | **1.150.000** | `261.000` | ~3:50–4:15 (Sela 96–98) |
| **Perforador de la Geoda** | 114 | 1.967.146 | **1.250.000** | — | ~4:00–4:30 (escudo frontal) |
| **Juez de la Campana** | 118 | 1.342.166 | **1.320.000** | — | ~4:00–4:30 (escudo frontal) |
| **Rey Ciego** | 120 | 1.748.447 | **1.950.000** | `443.000` | ~3:45–4:15 (Sela 99, noche + Ascenso) |

*Nota:* en enemigos **comunes** NG+, nivel = `min(120, max(90, zona_base_NGP, sela + 2 + tramo))` escalado para recorrer `90 → 120` desde Vado hasta Alto Sello. Con `Sela 99` vs común `120`, aplicar factor de vida común ×`0.55` sobre `potencia(120)` para mantener los **3–6 tajos por rival** de `nivel.ts:192`.

### 2.4 Recompensas (EXP, monedas y botín)

- **EXP necesaria de Nv 89 a 99:** exactamente **`9.318 EXP`** (`889, 898, 908, 917, 927, 937, 946, 956, 965, 975` por nivel con `expParaSubir`).
- Con `expBase(100) = 2.510` y `FACTOR_EXP = 0.8`: un **solo** subjefe a ×8 daría `16.064 EXP` y llevaría a Sela de 89 a 99 al instante.
- **Recompensa NG+ recomendada:** `FACTOR_EXP_NGP = 0.12` (o tope de premio por pelea `≤ 1.200 EXP` para subjefes y `≤ 2.000 EXP` para custodios). Así Sela sube ~1 nivel por cada custodio/bloque de zonas y llega a **Nv 99** hacia las Minas/Cumbres (sin arruinar el progreso en el primer tramo).
- **Monedas:** ×`1.5` en comunes y ×`2.0` en subjefes/custodios NG+ (suficiente para sostener el gasto de `Ascenso` —100 monedas y 1 polvo de cuarzo por jefe— y el rito de `5.000` monedas sin farmear demasiado).
- **Materiales:** +25 % de probabilidad de soltar `quartz_dust` y `vein_core` en NG+ (alimenta el costo de `Ascenso` y consumibles de estado).

---

## 3. Riesgos técnicos (guardado, llaves, finales, misiones)

1. **Guardado y `clearProgress()` ([mainExtra.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/mainExtra.ts#L214), [mainBoot.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/mainBoot.ts#L243-L247)):**
   - `onRestartFromEnding` llama hoy a `startGame(true)`, que ejecuta `clearProgress()` y borra la partida. NG+ debe usar una función propia (`iniciarPartidaNuevaPlus()`), **sin** llamar a `clearProgress()`.
   - `storage.ts` (`loadProgress`): garantizar que `partidaNuevaPlus` sea entero `>= 0` (por defecto `0`) y que los invariantes de reparación (`bossesDefeated.centinela → armor.sentinel_cuirass`, `bossesDefeated.maren → shard_half_maren`, `reyVencidoAntes → ojosAbiertos`) no se disparen por error en NG+. Como `bossesDefeated` se reinicia y `ojosAbiertos`/`ojosAbiertosNiveles` se conservan en `true`, **no** hay colisión si se conservan explícitamente esas dos banderas.
   - `storage.ts` (`VALID_ZONES`): ya se deriva de `Object.keys(ZONAS_DATOS)` ([storage.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/systems/storage.ts#L18)), por lo que incluye las salas nuevas; solo verificar que la lista de `discoveredRooms` no pierda `'vado_ceniza'` al reiniciar.

2. **Pérdida accidental del 3.er equipo ([equipos.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/systems/equipos.ts#L64-L67)):**
   - `equiposAbiertos(p)` calcula `Math.max(1, Math.min(distintas, 2 + Number(p.bossesDefeated.maren)))`. Al reiniciar `bossesDefeated.maren = false` en NG+, **Sela perdería el 3.er hueco** aunque conserve sus tres armas y su `equipos.length === 3`. Hay que cambiarlo a `2 + Number(p.bossesDefeated.maren || (p.partidaNuevaPlus ?? 0) > 0)`.

3. **Llaves y `reparaLlaves()` ([llaves.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/llaves.ts#L117-L129), [puertaAltoSello.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/puertaAltoSello.ts)):**
   - `reparaLlaves()` cruza `marcas` (`llave_*`, `puesta_*`) con `inventory` (`llave_ambar`, `llave_violeta`, `llave_celeste`). Si se borra solo `inventory` y no `marcas`, **repone las llaves al recargar**. Si se borra solo `marcas` y no `inventory`, **vuelve a añadir las marcas**. Ambos deben limpiarse juntos en la transición a NG+.
   - `abadesa.ts`: el ensamblado automático de `crystal_shard_main` mira `shard_half_maren` y `shard_half_abadesa` en `inventory`; limpiar ambas mitades y la esquirla completa evita saltar a Maren o a la Abadesa.

4. **Finales ([contenido/finales.json](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/contenido/finales.json), [historia.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/historia.ts#L76-L88)):**
   - Final I exige `marca:rito_pagado`; Final II exige `marca:peaje_rechazado`; Final III tiene variante con `marca:peaje_pagado && no marca:rito_pagado`. Si queda cualquiera de esas marcas o `pozoForzado === true`, los finales salen mal desde el minuto 0.
   - `terminaJuego` solo suma `score += 1000` si `!p.endingReached`, así que reiniciar `endingReached = null` permite volver a sumar puntos al completar NG+ (y mantiene `abreRush(g)`).

5. **Misiones y disparos automáticos ([contenido/motor.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/contenido/motor.ts#L21-L70), [historia.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/src/juego/historia.ts#L49-L64)):**
   - `DE_LA_CASA` mapea `pozo_abierto`, `pozo_forzado`, `barrera_abierta`, `centinela_enfurecido`, `peaje_pagado`, `peaje_rechazado`, `rito_pagado`, `vela_*`, `llave_*` y `puesta_*`. Todos deben quedar en `false`/`'unresolved'`/`[]`.
   - **Riesgo de misiones que se autocompletan:** si alguna misión en `contenido/misiones.json` usa `tiene:<arma>` o `nivel:<n>` como condición de cierre, al reiniciar `misionesHechas` se cerrará y premiará de golpe al cargar o hablar. Revisar que esas misiones toleren NG+ o no entreguen objetos clave duplicados.

6. **Topes duros de nivel, daño y combo repartidos en el código:**
   - `enemigosSpawn.ts:150` recorta subjefes nocturnos con `NIVEL_MAX` (99) en lugar de `NIVEL_RIVAL_MAX` (120).
   - `nivel.ts:179` fija `NIVEL_COMUN_MAX = 100` en `nivelDeZona`, y `nivelCustodio` fija `rey_ciego` entre `80` y `100` (`nivel.ts:121`).
   - `danoEnemigo.ts:206` usa `DANO_MAX` (9.999) fijo; `consola.ts:33` duplica el cálculo de `comboBonusPct` (`Math.min(40, self.hitComboCount * 4)`).
   - `ui/hud/logos.ts:14-15` fija `DANO_GIGANTE = 5000` y `DANO_ARDE = 8000` sin mirar si es NG+.
   - `bossRush.ts:62-63`: si se entra a NG+ y `endingReached` vuelve a `null`, `empiezaRush` carga correctamente `HEROINA_KEY` (`cargaHeroina()`). No tocar `HEROINA_KEY` ni `MARCA_KEY` al iniciar NG+.

---

## 4. Plan de construcción en encargos cortos (para un modelo barato)

Cada encargo es independiente, toca pocos archivos y tiene verificación determinista.

### Encargo 1 · Campo `partidaNuevaPlus` y constructor `creaProgresoNGP`
- **Archivos:** `src/types.ts`, `src/systems/storage.ts`, `src/systems/equipos.ts`.
- **Pasos:**
  1. Añadir `partidaNuevaPlus?: number` a `PersistentProgress` en `types.ts`.
  2. En `storage.ts`: normalizar `partidaNuevaPlus` en `loadProgress` (`Math.max(0, Math.floor(raw.partidaNuevaPlus ?? 0))`) y crear `export function creaProgresoNGP(actual: PersistentProgress): PersistentProgress` aplicando exactamente la tabla de §1 (sin tocar `HEROINA_KEY` ni `MARCA_KEY`).
  3. En `equipos.ts:64-67`: actualizar `equiposAbiertos` para conservar el 3.er equipo cuando `(p.partidaNuevaPlus ?? 0) > 0`.
- **Comprobar:** script temporal con `node` (o test unitario) verificando que `creaProgresoNGP` conserva nivel/armas/ojosAbiertos/3 equipos/consumibles, limpia los 13 ítems `key`, `marcas`, `mazmorras`, `misionesHechas`, `bossesDefeated`, `fragmentos`, `subjefesVencidos`, `pozoForzado`, `millToll`, y que `loadProgress` seguido de `reparaLlaves` no repone ninguna llave.

### Encargo 2 · Constantes y fórmulas NG+ en `nivel.ts`
- **Archivos:** `src/systems/nivel.ts`.
- **Pasos:**
  1. Exportar `DANO_MAX_NGP = 99999`, `COMBO_VENTANA_NGP = 5.5`, `COMBO_BONO_MAX_NGP = 90`, `COMBO_PASO_NGP = 5`, `FACTOR_EXP_NGP = 0.12`, `CASTIGO_RIVAL_MAX_NGP = 0.25`.
  2. Exportar tablas `NIVEL_CUSTODIO_NGP`, `VIDA_CUSTODIO_NGP`, `VIDA_SUBJEFE_NGP` y `NIVEL_SUBJEFE_NGP` con los números de §2.3.
  3. Añadir parámetro opcional `ngPlus = 0` a `golpeRival`, `nivelDeZona`, `nivelCustodio`, `vidaComun` y `EXP` (con `ngPlus = 0` las salidas deben quedar idénticas al byte).
- **Comprobar:** `npx tsc --noEmit` + script `node` que compare salidas `ngPlus = 0` (sin regresión) vs `ngPlus = 1` (tope 120, Rey Ciego 120 con golpe ~269 vs DEF 40, `DANO_MAX_NGP = 99999`).

### Encargo 3 · Spawn y escala real en combate
- **Archivos:** `src/juego/enemigosSpawn.ts`, `src/juego/dano.ts`, `src/juego/danoEnemigo.ts`, `src/juego/consola.ts`.
- **Pasos:**
  1. En `enemigosSpawn.ts:150-162`: pasar `ngPlus = this.progress.partidaNuevaPlus ?? 0`; usar `NIVEL_RIVAL_MAX` (120) en vez de `NIVEL_MAX` para subjefes nocturnos en NG+; aplicar `VIDA_CUSTODIO_NGP` y `VIDA_SUBJEFE_NGP`.
  2. En `danoEnemigo.ts:194-206`: usar ventana/paso/tope de combo NG+ y `DANO_MAX_NGP` cuando `partidaNuevaPlus > 0`.
  3. En `dano.ts:385`: pasar `ngPlus` a `golpeRival`.
  4. En `consola.ts:33`: unificar el cálculo de `comboBonusPct` con el helper de `nivel.ts`/`danoEnemigo.ts`.
- **Comprobar:** `npx tsc --noEmit` + `npm run build` sin errores y verificación con `window.game.state` o script headless de que el tope `99999` y el combo `+90 %` solo se activan con `partidaNuevaPlus > 0`.

### Encargo 4 · Umbrales de números de daño y HUD
- **Archivos:** `src/ui/hud/logos.ts`, `src/ui/hud/pestanasExtra.ts` (y `src/main.ts` solo para `hitComboMaxTime` getter).
- **Pasos:**
  1. En `src/main.ts:177`: convertir `hitComboMaxTime` en getter (`this.progress.partidaNuevaPlus ? COMBO_VENTANA_NGP : 4.2`).
  2. En `src/ui/hud/logos.ts:14-15,59-64`: leer `ngPlus` para usar `25000` (`DANO_GIGANTE_NGP`) y `50000` (`DANO_ARDE_NGP`) sin romper el modo normal (`5000`/`8000`).
  3. En `src/ui/hud/pestanasExtra.ts`: mostrar insignia discreta `NG+` (o `NG+ <ciclo>`) si `(p.partidaNuevaPlus ?? 0) > 0`.
- **Comprobar:** `npx tsc --noEmit` y comprobar que `aspecto(5500, 'crit')` en normal es rojo gigante y en NG+ es crítico normal, mientras `aspecto(55000, 'crit')` en NG+ es rojo con fuego.

### Encargo 5 · Recompensas NG+ (EXP, monedas, drops)
- **Archivos:** `src/juego/danoEnemigo.ts`, `src/systems/economy.ts` (o donde se llame `rollEnemyCoinDrop`).
- **Pasos:**
  1. Aplicar `FACTOR_EXP_NGP` y topes por pelea al otorgar EXP en NG+.
  2. Multiplicar monedas por `1.5` (común) y `2.0` (subjefe/custodio) y +25 % chance de `quartz_dust`/`vein_core` cuando `partidaNuevaPlus > 0`.
- **Comprobar:** simulación rápida con `node` sumando EXP desde Vado hasta Alto Sello (partiendo de Nv 89, debe llegar a Nv 99 cerca de Minas/Cumbres y no en Vado/Marisma).

### Encargo 6 · Flujo de entrada a NG+ (Título y pantalla de Final)
- **Archivos:** `src/mainExtra.ts`, `src/mainBoot.ts`, `src/ui/hud.ts`, `src/ui/hud/avisos.ts`, `src/ui/hud/finales.ts`, `index.html`, `src/i18n/*`.
- **Pasos:**
  1. Añadir `iniciarPartidaNuevaPlus()` en `mainExtra.ts`: aplica `creaProgresoNGP(this.progress)`, sincroniza economía/sprite/altar, guarda **sin** llamar a `clearProgress()`, carga `vado_ceniza` y arranca `bindAutoSave`.
  2. Mostrar botón **«Partida nueva +»** en el título cuando exista `HEROINA_KEY` (misma condición que `rushAbierto`) o al terminar los créditos en `finales.ts` (junto a «Volver al título» y «Empezar de cero»).
  3. Confirmación breve si ya hay una partida en curso (avisa que reemplaza el progreso de historia conservando nivel y equipo).
- **Comprobar:** `npm run build` + `npm run contenido` + verificación manual/posterior de: completar un final → aparece botón → iniciar NG+ → guardar → recargar página → sigue en NG+ con nivel/armas/ojosAbiertos/5 barras ATB y `bossesDefeated` en `false`.

### Encargo 7 · Auditoría de misiones y regresión de `Boss Rush`
- **Archivos:** `contenido/misiones.json`, `src/juego/bossRush.ts`, `src/contenido/motor.ts`.
- **Pasos:**
  1. Revisar en `contenido/misiones.json` cualquier condición `tiene:` o `nivel:` que pudiera autocompletarse al iniciar NG+ y evitar premios duplicados no deseados.
  2. Confirmar que `empiezaRush` carga `HEROINA_KEY` cuando `g.progress.endingReached === null` en NG+.
- **Comprobar:** `npm run contenido` en verde y revisión de que las misiones de inicio (`mq_well`, `sq_mill_toll`) quedan activas y pendientes al entrar en NG+.

---

## 5. Decisiones creativas para el autor (sin contradecir lo decidido)

1. **Mapa descubierto y viaje rápido en NG+:**
   - **A)** Reiniciar todo menos Vado Ceniza y Plaza *(Recomendada: protege las barreras de Vega/Alto Sello y revive la exploración).*
   - **B)** Conservar `discoveredRooms` (mapa pintado), pero reiniciar `unlockedFastTravelPois`.
   - **C)** Conservar mapa y puntos de viaje rápido (riesgo de saltarse tramos; requiere bloquear puertas en el selector de viaje).

2. **Partes del Veredicto Nocturno (`verdict_part_1..3`) si aún no lo forjó:**
   - **A)** Reiniciarlas como todas las llaves *(Recomendada: regla simple y limpia, cero casos raros con cofres).*
   - **B)** Conservarlas solo si `!unlockedWeapons.includes('weapon.night_verdict')` (evita repetir 3 salas, pero sus cofres quedarían sin sentido).

3. **Múltiples ciclos (NG+2, NG+3…) o un solo NG+:**
   - **A)** Un solo escalón de dificultad (`NG+`), permitiendo repetir la historia con el contador de ciclo visible *(Recomendada: cierra el alcance y asegura el balance de ~4 min por jefe).*
   - **B)** Escalar un pequeño extra (+10 % vida/monedas por ciclo, tope ×1,5) a partir de NG+2.

4. **Texto/señal visual de NG+ en pantalla:**
   - **A)** Solo insignia discreta `NG+` en el menú de Estado/Título y números 25k/50k en rojo/fuego *(Recomendada: limpia y fiel al estilo actual).*
   - **B)** Añadir también filtro de luz/niebla ligeramente distinto o aura sutil en enemigos de Nv 100+.
   - **C)** Sin ningún distintivo en juego; solo en el archivo guardado.

*(No se vuelven a preguntar: nivel 89 al final, tope 99, enemigos hasta 120, daño 99.999, combos más largos, «Ojos Abiertos» +5 y 5.º segmento ATB, ni Boss Rush solo con mejor marca.)*

---

## Findings

- **Guardado (`src/systems/storage.ts`, `src/types.ts`):** `PersistentProgress` tiene 53 campos; `VALID_ZONES` ya se deriva de `Object.keys(ZONAS_DATOS)` (`storage.ts:18`). El riesgo real no es perder la zona, sino `clearProgress()` en `startGame(true)` (`mainExtra.ts:214`), `reparaLlaves()` (`llaves.ts:117-129`) si no se limpian a la vez `marcas` e `inventory`, y `equiposAbiertos` (`equipos.ts:64-67`), que quitaría el 3.er equipo al reiniciar `bossesDefeated.maren`.
- **Escala matemática (`src/systems/nivel.ts`):** `potencia(120)/potencia(99) = 2,37×` y `golpeRival(120, 99) = 11,88` (el castigo `+60 %` sigue activo). Sin ajustar el castigo a `≤ 25 %`, el Rey Ciego Nv 120 pegaría 360/golpe (2,1 golpes con `Ascenso`). Escalar la vida de jefes con `potencia(nivel)` cruda dispara al Perforador a ~1,97M PV (>10 min) mientras la Garza queda corta; conviene fijar `VIDA_CUSTODIO_NGP` y `VIDA_SUBJEFE_NGP` por objetivo de 4 minutos.
- **Topes duros repartidos:** `DANO_MAX = 9999` (`nivel.ts:11`, `danoEnemigo.ts:206`), `NIVEL_COMUN_MAX = 100` (`nivel.ts:179`), recorte `NIVEL_MAX` (99) en subjefes nocturnos (`enemigosSpawn.ts:150`), `hitComboMaxTime = 4.2` (`main.ts:177`), `comboBonusPct` duplicado (`danoEnemigo.ts:196` y `consola.ts:33`), y `DANO_GIGANTE = 5000` / `DANO_ARDE = 8000` (`ui/hud/logos.ts:14-15`).
- **EXP 89→99:** requiere exactamente `9.318 EXP`; con `expBase(100) = 2.510`, mantener `FACTOR_EXP = 0.8` llevaría a Sela a 99 con un solo subjefe. Hace falta `FACTOR_EXP_NGP = 0.12` (o topes por combate).

## Status

Plan completo en modo solo lectura; no se modificaron archivos, no se ejecutaron pruebas de navegador y no se usó `git`. Quedan listos los 7 encargos cortos para delegar y las 4 decisiones creativas pendientes del autor antes de implementar.