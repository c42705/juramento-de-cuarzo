# Equipo 34–99 y vida de los tres jefes nuevos (aplicado)

Base: `docs/encargos/74_equipo_y_jefes.md` y `docs/propuestas/equipo_34_99.md`.

## Piezas aplicadas (9 piezas en 3 escalones)

| Nombre (ES / EN) | ID | Tramo Sela | NvObj (IP) | Cómo se consigue | Precio / coste de forja | Dibujo provisional |
| --- | --- | :---: | :---: | --- | --- | --- |
| **Hoja de Resina Gris** / *Gray Resin Blade* | `weapon.gray_resin_blade` | 40–45 | 27 (34) | Forja `craft_gray_resin_blade` (receta en cofre `bosque_petrificado:0`, `c19_7`) | 320 m · 10 polvo, 3 catalizadores, 1 núcleo | Sí (icono `weapon_ash_greatsword.png`) |
| **Brigantina del Claustro** / *Cloister Brigandine* | `armor.cloister_brigandine` | 36–45 | 26 (32) | Tienda `shop_alto_sello` | 260 m | Sí (icono `armor_sentinel_cuirass.png`, sprite `sela_sentinel.png`) |
| **Sello de Ámbar Sordo** / *Dull Amber Seal* | `acc.dull_amber_seal` | 40–45 | 17 (21) | Forja `craft_dull_amber_seal` (receta en cofre `bosque_petrificado:1`, `c11_11`) | 280 m · 10 polvo, 3 catalizadores, 1 núcleo | Sí (icono `acc_amber_heart.png`) |
| **Sable de Veta Honda** / *Deep Vein Saber* | `weapon.deep_vein_saber` | 52–64 | 31 (39) | Forja `craft_deep_vein_saber` (receta en cofre `minas_cuarzo:0`, `c4_7`) | 480 m · 14 polvo, 4 catalizadores, 2 núcleos | Sí (icono `weapon_salt_saber.png`) |
| **Placas de Galería** / *Gallery Plates* | `armor.gallery_plates` | 52–64 | 38 (47) | Forja `craft_gallery_plates` (receta en cofre `minas_cuarzo:1`, `c20_10`) | 460 m · 12 polvo, 4 catalizadores, 2 núcleos | Sí (icono `armor_frost_mantle.png`, sprite `sela_frost.png`) |
| **Lente de Geoda** / *Geode Lens* | `acc.geode_lens` | 52–64 | 24 (30) | Forja `craft_geode_lens` (receta en cofre `minas_cuarzo:2`, `c1_12`) | 420 m · 12 polvo, 4 catalizadores, 2 núcleos | Sí (icono `acc_miner_lamp.png`) |
| **Hoja de Vigía Alto** / *High Watch Blade* | `weapon.high_watch_blade` | 65–75 | 34 (42) | Tienda `shop_alto_sello` | 2.200 m | Sí (icono `weapon_quartz_estoc.png`) |
| **Cota de la Campana** / *Bell Mail* | `armor.bell_mail` | 65–77 | 45 (56) | Forja `craft_bell_mail` (receta en cofre `cumbres_heladas:1`, `c17_6`) | 680 m · 18 polvo, 5 catalizadores, 3 núcleos | Sí (icono `armor_frost_mantle.png`, sprite `sela_frost.png`) |
| **Badajo de Silencio** / *Silence Clapper* | `acc.silence_clapper` | 65–75 | 30 (37) | Tienda `shop_alto_sello` | 1.600 m | Sí (icono `acc_summit_bell.png`) |

> Nombres sin repetir en español ni inglés (verificado contra `contenido/objetos.json` y `contenido/idiomas/en/objetos.json`). Se respetan `Veredicto Nocturno` (mejor arma en Alto Sello/noche), `Regalia del Sello Eterno` (mejor armadura, NvObj 50) y `Colmillo de Escarcha` (Altar Helado).

### Especiales y hechizos de las armas nuevas

| Arma | Elemento | Especial (`src/data/especiales.ts`) | Hechizos propios (`src/data/hechizosArma.ts`) |
| --- | :---: | --- | --- |
| `weapon.gray_resin_blade` | Físico | Último Filo (`mult 0.9`, `multMax 1.6`) | `guard_break` (0), `whirl` (38), `inferno_wave` (44) |
| `weapon.deep_vein_saber` | Noche | Corriente del Vado (`mult 1.05`, 5 golpes) | `night_veil` (0), `shock_burst` (50), `crystal_judgment` (58) |
| `weapon.high_watch_blade` | Físico | Aguja del Cuarzo (`mult 1.05`) | `whirl` (0), `frost_ring` (60), `crystal_judgment` (68) |

## Vida y duración de los tres jefes nuevos

Medición real en navegador (`.pruebas/medir_jefes_74.mjs`, basado en `tools/pruebas/especial_freno.mjs`, con `updateBichos` activo, nivel y equipo exactos de llegada, y `subOk` real de `raiz_padre`, `veta_madre` y `campanario_viento`). Tres semillas: `101`, `202`, `303`.

**Calibración de robot a humano** (en el mismo arnés, contra `maren` Nv 50 ya afinada a ~4 min):
- `maren` con `sun_edge` (Nv 47, `Coraza del Centinela` + `Corazón de ámbar`): robot `[112.3, 125.7, 106.3] s` (media `114.8 s`) → `×1,9 ≈ 3:38 min`.
- `maren` con `frost_fang`: robot `[193.7, 179.3, 208.3] s` (media `193.7 s`) → `×1,9 ≈ 6:08 min`.

| Jefe (nivel real) | Vida antes | Vida después (PV totales) | Equipo medido | Robot 3 semillas (s) | Media robot | Humano est. `×1,9` (y `÷0,38`) |
| --- | ---: | ---: | --- | --- | ---: | --- |
| **Viejo del Ámbar** (Nv 45) | 42.000 | **10.500** (`63.947 PV`) | `gray_resin_blade` + `cloister_brigandine` + `dull_amber_seal` | `109.1`, `154.4`, `112.6` | `125.4 s` | **3:58** (`3:27`–`4:53`) · `÷0,38`: `5:30`* |
| *(Viejo con debilidad fuego)* | — | `10.500` (`63.947 PV`) | `sun_edge` + mismo equipo | `55.5`, `53.6`, `45.5` | `51.5 s` | `1:38` (`1:26`–`1:45`) |
| **Perforador de la Geoda** (Nv 64) | 26.000 | **19.000** (`252.468 PV`) | `deep_vein_saber` + `gallery_plates` + `geode_lens` | `107.0`, `112.1`, `106.5` | `108.6 s` | **3:26** (`3:22`–`3:33`) · `÷0,38`: **4:46** |
| *(Perforador con Colmillo)* | — | `19.000` (`252.468 PV`) | `frost_fang` + mismo equipo | `129.9`, `106.0`, `118.9` | `118.3 s` | `3:45` (`3:21`–`4:07`) |
| **Juez de la Campana** (Nv 77) | 60.000 *(11.000 prov.)* | **16.000** (`362.574 PV`) | `high_watch_blade` + `bell_mail` + `silence_clapper` | `101.1`, `113.2`, `115.3` | `109.9 s` | **3:29** (`3:12`–`3:39`) · `÷0,38`: **4:49** |
| *(Juez con 11.000 prov., descartado)* | — | `11.000` (`249.270 PV`) | `high_watch_blade` + mismo equipo | `67.4`, `75.3`, `81.2` | `74.6 s` | `2:22` (`2:08`–`2:34`) |
| *(Juez con debilidad fuego)* | — | `16.000` (`362.574 PV`) | `sun_edge` + mismo equipo | `45.4`, `55.3`, `40.8` | `47.2 s` | `1:30` (`1:17`–`1:45`) |

\*En `viejo_ambar`, la semilla `202` subió a `154.4 s` porque el jefe curó `+52.268 PV` con `enraizar` (`+12.790` en `101` y `+26.151` en `303`); una persona que corte `enraizar` al instante con fuego lo baja cerca de ~3:00–3:45.

**Por qué se subió `juez_campana` de `11.000` a `16.000`:** el modelo estático de `equilibrio_equipo.mjs` sobreestimaba el bloqueo del escudo (`0,74×`); en simulación real el escudo solo frenó ~25–27 % de los golpes (`36/132`, `36/136`, `34/139`), dejando `11.000` en `74.6 s` robot (`~2:22 min` humanos). Con `16.000` (`362.574 PV`, aún por debajo de `Rey Ciego` Nv 85 = `415.444 PV`), queda dentro de 3–5 minutos bajo ambas estimaciones (`3:29` con `×1,9` y `4:49` con `÷0,38`).

### Revalidación tras el ajuste de experiencia (Sela Nv 45 / 65 / 78)

Con el ajuste de EXP aplicado (`NIVEL_CORTE_EXP = 34`, `FACTOR_EXP_ALTO = 0.57`, `EXP_MULT_LLAVE = 2`), Sela llega a `Viejo` en **Nv 45** (=), a `Perforador` en **Nv 65** (+1) y a `Juez` en **Nv 78** (+1). Remedición con el mismo arnés (3 semillas `101`, `202`, `303`), **sin tocar vidas ni daño**:

| Jefe (nivel jefe / nivel Sela) | Vida (PV totales) | Robot 3 semillas (s) | Media robot | Humano est. `×1,9` (y `÷0,38`) | ¿3–5 min? |
| --- | ---: | --- | ---: | --- | :---: |
| **Viejo del Ámbar** (45 / Sela 45) | `10.500` (`63.947 PV`) | `109.1`, `154.4`, `112.6` | `125.4 s` | **3:58** · `÷0,38`: `5:30`* | Sí |
| **Perforador de la Geoda** (64 / Sela 65) | `19.000` (`252.468 PV`) | `102.6`, `115.2`, `114.7` | `110.8 s` | **3:31** · `÷0,38`: **4:52** | Sí |
| **Juez de la Campana** (77 / Sela 78) | `16.000` (`362.574 PV`) | `92.5`, `108.7`, `112.3` | `104.5 s` | **3:19** · `÷0,38`: **4:35** | Sí |

## Curva de experiencia aplicada (Ajuste A ajustado para final 89 con `NIVELES_OJOS = 5`)

Constantes en `src/systems/nivel.ts` (y llamada explícita `EXP.subjefe(enemy.nivel, Boolean(subCaido?.llave))` en `src/juego/dano.ts`):
- `FACTOR_EXP = 0.8` (sin cambios hasta `NIVEL_CORTE_EXP = 34`, preserva `garza`, `mastin`, `confesor` y `Centinela`).
- `NIVEL_CORTE_EXP = 34` (inicio del segundo tramo, `claustro_juicio [34, 39]`).
- `FACTOR_EXP_ALTO = 0.57` (aplicado sobre `nivel > 34` a comunes, subjefes, custodios, misiones y cofres).
- `EXP_MULT_LLAVE = 2` (solo los 3 subjefes con llave: `viejo_ambar`, `perforador_geoda`, `juez_campana`; `garza`, `mastin` y `confesor` siguen en `×8`).
- `NIVELES_OJOS = 5` sin cambios.

> **Por qué Rey Ciego queda en 81 y no en 85:** con `NIVELES_OJOS = 5` fijo, llegar a Rey Ciego en 85 daría como mínimo `85 + 5 = 90` (y `94` contando `EXP.custodio(85)`). Priorizando la decisión del autor («la historia termina cerca del nivel 89»), el ajuste lleva al Rey Ciego en **81** (con secundarias; **77** sin secundarias), sube a **84** con `EXP.custodio(81)` y cierra en **89 exacto** al recoger «Ojos Abiertos» (`+5`). Sin misiones secundarias cierra en **85**. Si se dejan las tres llaves para justo antes de Alto Sello (con secundarias), cierra en **87** (`Viejo 72 → Perforador 74 → Juez 76 → Rey Ciego 78 → 82 → 87`).

### Nivel de Sela al llegar a cada jefe (antes vs. después)

Calculado con `tools/contenido/progresion.mjs` actualizado a las 20 zonas reales (incluye `altar_helado`, `raiz_padre`, `veta_madre`, `campanario_viento` y cofres reales):

| Jefe (nivel del jefe) | Antes con sec. | Después con sec. | Antes sin sec. | Después sin sec. | Meta / nota |
| --- | :---: | :---: | :---: | :---: | --- |
| **Garza Blanca** (Nv 14) | 9 | **9** | 8 | **8** | Sin cambios (`<= 34`) |
| **Mastín de Brasas** (Nv 20) | 17 | **17** | 16 | **16** | Sin cambios (`<= 34`) |
| **Confesor del Péndulo** (Nv 25) | 24 | **24** | 23 | **23** | Sin cambios (`<= 34`) |
| **Centinela** (Nv 28) | 28 *(lucha 29)* | **28** *(lucha 29)* | 27 | **27** | Meta `25–31` |
| **Viejo del Ámbar** (Nv 45) | 49 | **45** | 45 | **43** | Exacto a su nivel |
| **Maren** (Nv 50) | 55 | **46** | 52 | **45** | Meta `46–54` |
| **Perforador de la Geoda** (Nv 64) | 84 | **65** | 79 | **63** | `+1` sobre su nivel |
| **Juez de la Campana** (Nv 77) | 99 | **78** | 99 | **74** | `+1` sobre su nivel |
| **Rey Ciego** (Nv 80–100) | 99 *(Nv 99)* | **81** *(Nv 81)* | 99 *(Nv 99)* | **77** *(Nv 80)* | Meta `80–88` |
| **Tras derrotar al Rey Ciego** | 99 | **84** *(xp 453)* | 99 | **80** *(xp 511)* | `+EXP.custodio` |
| **Final con Ojos Abiertos (`+5`)** | 99 | **89** | 99 | **85** | **89 exacto** (19 o 20 zonas) |

> **EXP total recorrida (20 zonas con secundarias):** antes `77.271` (`comun 39.358`, `subjefe 21.613`, `custodio 7.922`, `mision 4.125`, `cofre 4.253`) → después `36.821` (`comun 20.493`, `subjefe 5.612`, `custodio 4.401`, `mision 3.092`, `cofre 3.223`). Salto aislado de los 3 subjefes llave desde Nv 77: `+3.468 EXP` (`Nv 77 → 81`, `+4`), frente a `+19.469 EXP` (`Nv 77 → 99`, `+22`) antes. Partidas guardadas: `storage.ts` conserva `raw.level` (nadie pierde niveles).

## Accesorio «Ascenso» (fusión de las tres llaves en la puerta de Alto Sello)

- **ID:** `acc.ascenso` · **Rareza:** Legendaria (`LEGENDARY`) · **Precio / venta:** `0` (no se vende).
- **Cómo se obtiene:** una sola vez al colocar/fundir las tres llaves en la puerta de Alto Sello (`puertaCompleta`, marca `ascenso_dado`). Quien ya abrió la puerta en una partida vieja lo recibe una sola vez al cargar.
- **Efecto aplicado:** `+40 %` daño contra custodios, jefes y subjefes (respetando `DANO_MAX = 9999`); gasta `100` monedas y `1` polvo de cuarzo (`quartz_dust`) una sola vez al empezar cada pelea (si falta cualquiera, no gasta nada ni da daño extra); mientras se lleva puesto, la vida máxima baja `15 %`, pague o no. Sin cobro en Boss Rush ni en la sala de práctica, donde sí aplica daño y vida. Quitarlo no cura; ponerlo nunca deja a Sela en `0`.
- **Pendiente del autor (provisional):** nombre «Ascenso» / *Ascent*, textos `_t` marcados como borrador, icono reutilizado (`assets/icons/acc_amber_heart.png`) y sonido reutilizado (`reliquia`).

### Medición contra Rey Ciego (Nv 81 vs. Sela Nv 81, noche, 3 semillas)

Base: `tools/pruebas/especial_freno.mjs` (guion `.pruebas/medir_ascenso.mjs`, semillas `101`, `202`, `303`, fase I `80.118 PV`, total efectivo ~`355.000 PV`). **No se cambió la vida del jefe.**

| Equipo | Accesorio | PV máx. Sela | Cobro final (de 500 m / 5 polvo) | Seed 101 (s / DPS / topes 9999) | Seed 202 (s / DPS / topes 9999) | Seed 303 (s / DPS / topes 9999) | Media robot (s / DPS) | Cambio |
| --- | --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `night_verdict` + `frost_mantle` | `acc.none` | 710 | 500 m / 5 | `144.8` / `2446` / `5` | `134.6` / `2630` / `6` | `134.2` / `2666` / `3` | `137.9 s` / `2581` | Base |
| `night_verdict` + `frost_mantle` | `acc.ascenso` | 604 (−15 %) | 400 m / 4 | `109.5` / `3247` / `7` | `94.1` / `3800` / `5` | `118.8` / `2998` / `4` | `107.5 s` / `3348` | **−22,0 % tiempo / +29,7 % DPS** |
| `high_watch_blade` + `bell_mail` | `acc.none` | 722 | 500 m / 5 | `205.3` / `1723` / `2` | `199.8` / `1788` / `2` | `240.0` / `1491` / `1` | `215.0 s` / `1667` | Base |
| `high_watch_blade` + `bell_mail` | `acc.ascenso` | 614 (−15 %) | 400 m / 4 | `166.1` / `2162` / `5` | `143.8` / `2500` / `4` | `192.3` / `1879` / `3` | `167.4 s` / `2180` | **−22,1 % tiempo / +30,8 % DPS** |

> Todos los combates terminaron en victoria y respetaron el tope `9999` (`maxHit = 9999` en todas las corridas). La diferencia frente a `+40 %` bruto refleja las transiciones de fase invulnerables y los golpes que alcanzan el tope de daño.

## Dibujos pendientes (requieren aprobación del autor)

- Iconos propios para las 3 armas: `weapon.gray_resin_blade`, `weapon.deep_vein_saber`, `weapon.high_watch_blade`.
- Iconos y sprites de Sela propios para las 3 armaduras: `armor.cloister_brigandine`, `armor.gallery_plates`, `armor.bell_mail`.
- Iconos propios para las 3 reliquias: `acc.dull_amber_seal`, `acc.geode_lens`, `acc.silence_clapper`.
- Icono, sonido y nombre definitivo para `acc.ascenso` (provisional: `assets/icons/acc_amber_heart.png`, `reliquia`, «Ascenso» / *Ascent*).

## Confirmado y fuera de alcance

- `NIVELES_OJOS = 5` confirmado en `src/systems/nivel.ts` sin marca de provisional.
- **No tocado (encargo 74 §5 y restricciones):** ritmo de experiencia, `armor.worn_coat` (Casaca gastada) y vida de jefes.
