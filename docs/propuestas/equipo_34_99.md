# Propuesta: equipo entre niveles 34 y 99 y premio del Rey Ciego

> Solo documento y cálculo. No se modificó `src/` ni `contenido/`. Guion reproducible: [equilibrio_equipo.mjs](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/tools/equilibrio_equipo.mjs). Todo nombre, efecto visual, sonido, icono, color y texto nuevo es **borrador apagado por defecto** hasta aprobación del autor.

## Resumen de decisiones (10 líneas)

1. Aprobar los 3 escalones mínimos de equipo intermedio (40–45, 52–64 y 65–75/77) y elegir **1 de las 3 opciones de nombre** por pieza.
2. Confirmar el origen de cada pieza nueva (forja con receta, cofre o tienda) y sus precios/materiales existentes (`quartz_dust`, `elemental_catalyst`, `vein_core`).
3. Confirmar los valores y la pasiva de la **reliquia formada por las 3 llaves** en Alto Sello (ya decidida en `DECISIONES.md`).
4. Decidir si se ajusta o deja intacta la `vida` base de Viejo del Ámbar (`42.000 → ~10.500`), Perforador (`26.000 → ~19.000`) y Juez (`60.000 → ~11.000`) para apuntar a ~4 minutos.
5. Decidir si se mantiene la `NvObj` de `weapon.night_verdict` (`27` hoy por ignorar su pasiva) o se recalcula incluyendo pasivas.
6. Decidir qué hacer con `armor.worn_coat` (**Casaca gastada**), hoy huérfana sin tienda, cofre ni receta.
7. Elegir entre **Ajuste A** (`subjefes llave ×2` y `FACTOR_EXP 0,65` sobre Nv 30 → Rey Ciego 85, final 89) o **Ajuste B** (`subjefes llave ×4` y subida `+1,4 %/nv` sobre Nv 28 → Rey Ciego 84, final 87).
8. Confirmar cuántos niveles otorga **«Ojos Abiertos»** (propuesta parametrizable: `+5` o `+8` niveles al recoger la corona; hoy no hay tope distinto de 99).
9. Confirmar el perfil de **esquiva perfecta** de «Ojos Abiertos» (propuesta: `1,05 s` a escala `0,16` frente a `0,68 s` a `0,24` de hoy) y si se acumula en Partida nueva +.
10. Aprobar si la **recompensa del Rey Ciego** se entrega como bandera permanente en `PersistentProgress` (`ojosAbiertos`) y si los 3 ítems de las salas nuevas se añaden a `VALID_ZONES` en `storage.ts`.

---

## 1. Equipo existente hoy y huecos entre niveles 34 y 99

Fuente de datos: [objetos.json](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/contenido/objetos.json), [recipes.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/data/recipes.ts), [mazmorras.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/data/mazmorras.ts) y [storage.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/systems/storage.ts).  
Nivel de objeto calculado con `nivelObjeto(poder) = 1 + round(poder * 49 / 63)` en [progression.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/systems/progression.ts#L58-L72), donde `IP = ATK*1.5 + MAG*1.5 + DEF*2.0 + PV*0.2 + VEL*5.0`.

### 1.1 Armas (9)

| ID | Nombre | NvObj (IP) | Tier / Rareza | ATK / MAG / VEL | Elemento | Precio | Fuente actual |
| --- | --- | :---: | --- | :---: | --- | :---: | --- |
| `weapon.cracked_sword` | Espada Mellada | 10 (12) | T1 · Común | 8 / 0 / 0 | Físico | 0 | Inicio (`storage.ts`) |
| `weapon.vado_blade` | Hoja de Vado | 19 (23) | T1 · Común | 11 / 1 / 1 | Físico | 75 | Tiendas (`shop_vado`, `shop_alto_sello`) y forja `craft_vado_blade_t1` (25 m) |
| `weapon.salt_saber` | Sable Salino | 20 (25) | T2 · Poco común | 12 / 1 / 1 | Físico | 0 | Forja `craft_salt_saber_t2` (90 m; receta cofre Garza) |
| `weapon.ash_greatsword` | Mandoble de Ceniza | 20 (24) | T2 · Poco común | 15 / 1 / 0 | Físico | 0 | Forja `craft_ash_greatsword_t2` (130 m; receta cofre Mastín) |
| `weapon.sun_edge` | Filo del Alba | 20 (24) | T3 · Legendaria | 14 / 2 / 0 | Fuego | 0 | Botín del Centinela |
| `weapon.quartz_estoc` | Estoque de Cuarzo Puro | 25 (31) | T3 · Rara | 12 / 5 / 1 | Cristal | 0 | Forja `craft_quartz_estoc_t3` (180 m; receta cofre Confesor) |
| `weapon.night_verdict` | **Veredicto Nocturno** | **27 (33)** | T5 · Legendaria | 12 / 0 / 3 | Noche | 0 | Forja `craft_night_verdict` (250 m; 3 partes del Veredicto) |
| `weapon.quartz_dagger` | Daga de Cuarzo | 29 (36) | T2 · Poco común | 9 / 5 / 3 | Cristal | 110 | Tiendas y forja `craft_quartz_dagger_t2` (80 m) |
| `weapon.frost_fang` | Colmillo de Escarcha | 30 (37) | T4 · Legendaria | 10 / 8 / 2 | Escarcha | 0 | Puzle del Altar Helado (`DECISIONES.md`: se queda ahí) |

> **Nota sobre `weapon.night_verdict`:** por fórmula estática da `NvObj 27 (IP 33)` porque `calculateEquipmentIP` no contabiliza su pasiva (`+20 % ATK` de noche/Alto Sello, Marcado `+25 %` daño y `+50 %` monedas, estallido de Veredicto y `Juicio Nocturno`). En Alto Sello a Nv 85 equivale a **+23 ATK** efectivos.

### 1.2 Armaduras (6)

| ID | Nombre | NvObj (IP) | Tier / Rareza | DEF / PV / MAG / VEL | Precio | Fuente actual |
| --- | --- | :---: | --- | :---: | :---: | --- |
| `armor.marked_rags` | Harapos de la Marcada | 3 (2) | T1 · Común | 1 / 0 / 0 / 0 | 0 | Inicio |
| `armor.worn_coat` | Casaca gastada | 6 (6) | T1 · Común | 3 / 0 / 0 / 0 | 0 | **HUÉRFANA** (sin tienda, cofre, botín ni receta) |
| `armor.ash_vest` | Chaleco de ceniza | 12 (14) | T2 · Poco común | 6 / 10 / 0 / 0 | 95 | Tiendas y forja `craft_ash_vest_t2` (80 m; Altar Helado) |
| `armor.sentinel_cuirass` | Coraza del Centinela | 19 (23) | T3 · Rara | 8 / 20 / 2 / 0 | 0 | Botín del Centinela |
| `armor.frost_mantle` | Manto de Escarcha | 33 (41) | T4 · Épica | 11 / 30 / 5 / 1 | 0 | Botín de Maren |
| `armor.eternal_regalia` | **Regalia del Sello Eterno** | **50 (63)** | T5 · Legendaria | 16 / 45 / 8 / 2 | 0 | Botín del Rey Ciego (después del combate final) |

### 1.3 Reliquias (7)

| ID | Nombre | NvObj (IP) | Tier / Rareza | DEF / PV / MAG / VEL | Precio | Fuente actual |
| --- | --- | :---: | --- | :---: | :---: | --- |
| `acc.none` | Sin accesorio | 0 (0) | T1 · Común | 0 / 0 / 0 / 0 | 0 | Inicio |
| `acc.ember_ring` | Anillo de ascua | 6 (6) | T3 · Rara | 0 / 0 / 4 / 0 | 85 | `shop_alto_sello`, forja T3 (165 m), cofre `cripta_ceniza#1` |
| `acc.salt_shell` | Caracola del salinero | 6 (7) | T2 · Poco común | 0 / 10 / 2 / 0,4 | 70 | Cofre `marisma_sal#2` |
| `acc.amber_heart` | Corazón de ámbar | 7 (8) | T3 · Rara | 1 / 30 / 0 / 0 | 90 | Cofre `bosque_petrificado#3` |
| `acc.swift_boots` | Botas veloces | 9 (10) | T3 · Rara | 0 / 0 / 0 / 2 | 90 | Tiendas, forja T3 (165 m), cofre `capilla_escarcha#1` |
| `acc.summit_bell` | Campana de la cumbre | 11 (13) | T4 · Épica | 5 / 15 / 0 / 0 | 120 | Cofre `cumbres_heladas#0` |
| `acc.miner_lamp` | Candil del minero | 11 (13) | T4 · Épica | 2 / 20 / 3 / 0 | 110 | Cofre `minas_cuarzo#3` |

### 1.4 Huecos detectados entre los niveles 34 y 99

1. **Armas:** el tope real por estadísticas es `Colmillo de Escarcha` (NvObj 30, obtenible antes de Maren en Sendero del Molino). Entre **Nv 34 y 99 de Sela** no existe ninguna arma intermedia nueva; solo aparece `Veredicto Nocturno` cuando ya se vencieron los 3 subjefes de las llaves (Nv 45, 64 y 77).
2. **Armaduras:** tras `Manto de Escarcha` (NvObj 33, Maren ~Nv 47–50), no hay ninguna armadura nueva hasta `Regalia del Sello Eterno` (NvObj 50), que cae **después** de derrotar al Rey Ciego (Nv 80–99).
3. **Reliquias:** el tope es `NvObj 11` (`Campana de la cumbre` y `Candil del minero`). No existe ninguna reliquia de escalón intermedio ni de cierre para los niveles 34–99.
4. **Hito pendiente de `DECISIONES.md`:** la reliquia formada al fundir las 3 llaves en la puerta de Alto Sello (que potencia al Veredicto Nocturno) aún no existe en `objetos.json`.
5. **Reclamo de `DECISIONES.md` respetado:** el Rey Ciego no suelta arma, el Colmillo de Escarcha permanece en el Altar Helado y el Veredicto se forja con las 3 partes de los subjefes 4, 5 y 6.

---

## 2. Propuesta mínima para llenar los huecos (borrador)

Un escalón cada **10 a 12 niveles** de Sela entre 34 y 77 (más el cierre 77–99 con piezas ya existentes/decididas). Solo se usan materiales que ya existen: `quartz_dust` (Polvo de cuarzo), `cracked_bolt` (Perno agrietado), `elemental_catalyst` (Catalizador Elemental) y `vein_core` (Núcleo de Veta).  
**Garantía de jerarquía:**
- **Veredicto Nocturno** sigue siendo la mejor arma en Alto Sello y en su tramo (75–99).
- **Regalia del Sello Eterno** (`DEF 16, PV 45, MAG 8, VEL 2`, `IP 63`, `NvObj 50`) sigue siendo la mejor armadura del juego.
- **No** se añaden armas o armaduras superiores en 88–99: ese tramo queda reservado para `Veredicto Nocturno` + `Reliquia de las 3 llaves` + `Regalia del Sello Eterno` + `Ojos Abiertos` (y Partida nueva +).

### 2.1 Armas propuestas (3 piezas)

| Tramo Sela | ID borrador | NvObj (IP) | Tier / Rareza | ATK / MAG / VEL | Elem. | Origen y costo | 3 opciones de nombre (borrador) |
| :---: | --- | :---: | --- | :---: | --- | --- | --- |
| **40–45** | `prop.w_t4_bosque` | 27 (34) | T4 · Rara | 16 / 3 / 1 | Físico | Forja (receta en cofre Claustro o Bosque): 10 polvo, 3 catalizadores, 1 núcleo · **320 m** | A) *Hoja de Resina Gris* · B) *Espada del Raigal* · C) *Filo de Corteza Vieja* |
| **52–64** | `prop.w_t4_minas` | 31 (39) | T4 · Épica | 17 / 4 / 1,5 | Noche | Forja (receta en cofre Minas): 14 polvo, 4 catalizadores, 2 núcleos · **480 m** | A) *Pica de la Geoda* · B) *Sable de Veta Honda* · C) *Cuchilla del Socavón* |
| **65–75** | `prop.w_t5_cumbres` | 34 (42) | T5 · Épica | 18 / 5 / 1,5 | Físico | Tienda `shop_alto_sello` (o forja): 16 polvo, 5 catalizadores, 2 núcleos · **680 m** | A) *Hoja de Vigía Alto* · B) *Mandoble del Campanario* · C) *Alabarda de Cuarzo Seco* |

*Por qué Físico / Noche / Físico:* `crystal` es resistido `0,5×` por Perforador (`progression.ts:175`), y `fire` en `w_t4_bosque` superaba al Veredicto Nocturno frente al Rey Ciego (débil a `fire` por `weakness2`). Con Físico / Noche / Físico cada arma brilla en su tramo sin pisar a `Filo del Alba` ni a `Veredicto Nocturno`.

### 2.2 Armaduras propuestas (3 piezas)

| Tramo Sela | ID borrador | NvObj (IP) | Tier / Rareza | DEF / PV / MAG / VEL | Origen y costo | 3 opciones de nombre (borrador) |
| :---: | --- | :---: | --- | :---: | --- | --- |
| **36–45** | `prop.a_t4_claustro` | 26 (32) | T3 · Rara | 10 / 26 / 3 / 0,5 | Tienda `shop_alto_sello` o cofre Claustro · **260 m** | A) *Brigantina del Claustro* · B) *Cota de Lacre Viejo* · C) *Sayal de Bronce Sordo* |
| **52–64** | `prop.a_t4_minas` | 38 (47) | T4 · Épica | 13 / 36 / 6 / 1 | Forja (receta en cofre Minas): 12 polvo, 4 catalizadores, 2 núcleos · **460 m** | A) *Placas de Galería* · B) *Coraza de Veta Oscura* · C) *Armadura del Barranco* |
| **65–77** | `prop.a_t5_cumbres` | 45 (56) | T5 · Épica | 15 / 42 / 7 / 1,5 | Forja (receta tras Juez o cofre Cumbres): 18 polvo, 5 catalizadores, 3 núcleos · **680 m** | A) *Cota de la Campana* · B) *Arnés del Viento Quieto* · C) *Manto de Cuarzo Mayor* |

### 2.3 Reliquias propuestas (3 intermedias + 1 ya decidida)

| Tramo Sela | ID borrador | NvObj (IP) | Tier / Rareza | DEF / PV / MAG / VEL | Origen y costo | 3 opciones de nombre (borrador) |
| :---: | --- | :---: | --- | :---: | --- | --- |
| **40–45** | `prop.r_t4_bosque` | 17 (21) | T4 · Rara | 3 / 30 / 4 / 0,5 | Forja (receta cofre Bosque): 10 polvo, 3 catalizadores, 1 núcleo · **280 m** | A) *Sello de Ámbar Sordo* · B) *Nudo del Árbol Padre* · C) *Colgante de Savia Fría* |
| **52–64** | `prop.r_t4_minas` | 24 (30) | T4 · Épica | 5 / 35 / 5 / 1 | Cofre `veta_madre` (o forja): 12 polvo, 4 catalizadores, 2 núcleos · **420 m** | A) *Lente de Geoda* · B) *Peso del Taladro* · C) *Esquirla del Filón* |
| **65–75** | `prop.r_t5_cumbres` | 30 (37) | T5 · Épica | 6 / 40 / 6 / 1,5 | Tienda `shop_alto_sello` (o forja): 16 polvo, 5 catalizadores, 2 núcleos · **620 m** | A) *Badajo de Silencio* · B) *Rosetón de Escarcha* · C) *Medallón del Norte* |
| **77–99** | `prop.r_t5_llaves` | 31 (39) | T5 · Legendaria | 6 / 40 / 6 / 2 + pasiva* | **Fusión de las 3 llaves en puerta de Alto Sello** (`DECISIONES.md`) · **0 m** | A) *Ojo del Sello Unido* · B) *Llave Triple de la Deuda* · C) *Broche de las Tres Vetas* |

\*Pasiva borrador de `prop.r_t5_llaves` (apagada hasta aprobación): `+15 %` de daño en el estallido de *Veredicto* y `+10 %` de carga de *Marcado* cuando `equippedWeapon === 'weapon.night_verdict'`.

### 2.4 Notas sobre arte y textos

No se proponen iconos, sprites de armadura ni sonidos nuevos aquí: el autor los elige. Mientras no haya sprites propios para `prop.a_*`, reutilizarían `sela_sentinel.png` / `sela_frost.png` como respaldo temporal (solo si el autor lo aprueba).

---

## 3. Simulación de duración de jefes con las fórmulas reales

Ejecutada con [equilibrio_equipo.mjs](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/tools/equilibrio_equipo.mjs), que empaqueta e importa directamente con `esbuild` las funciones reales de `src/`.

### 3.1 Fórmulas reales citadas

- **Atributos de Sela:** `getStats` en [combateSelaBase.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/juego/combateSelaBase.ts#L24-L40) y `crecimiento` / `vidaMaxima` en [nivel.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/systems/nivel.ts#L59-L62) y [progression.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/systems/progression.ts#L78-L80). `weapon.night_verdict` suma `×1,2` a ATK si es de noche o `ZONE_META[zone].isNight` (`alto_sello` tiene `"noche": true` en `contenido/zonas.json`).
- **Daño de Sela:** `damageEnemy` en [danoEnemigo.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/juego/danoEnemigo.ts#L115-L194): `paraEscudo` (:115), `estallaEstado` (:116), rueda elemental + debilidad `1,5×` (:119-125), estado amplificador `1,25×` (:163-165), combo activo hasta `+40 %` (:182-184), crítico `1,25×` si es débil o `16 %` aleatorio (:188-189), dureza fase III `0,9×` acero / `0,6×` resto (:192-193), y `min(9999, max(4, round(base * mult * potencia(nivel))))` (:194).
- **Especiales (L/R2):** `danoBaseEspecial` y `multDanoEspecial` en [especiales.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/data/especiales.ts#L14-L15) y [especiales.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/data/especiales.ts#L123-L127); enfriamiento de `10 s` en [main.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/main.ts#L182) (`combateSelaArte.ts:46-53`, sin devolución directa de ATB).
- **Quemadura DoT:** `0,35 × ATK` por segundo en [enemigosEstados.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/juego/enemigosEstados.ts#L42-L48).
- **Vida real de jefes:** `subOk.vida * potencia(nivel)` y `VIDA_CUSTODIO[boss] * potencia(nivel)` en [enemigosSpawn.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/juego/enemigosSpawn.ts#L156-L157) y [nivel.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/systems/nivel.ts#L205). En custodios, fase II corta a fase III al **30 % PV** ([danoEnemigo.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/juego/danoEnemigo.ts#L346)), por lo que la vida efectiva real a bajar es `1X + 1,4X + 2X = 4,4X` (no `5X` como indica el comentario).
- **Defensa y daño recibido:** `golpeRival(nivelEnemigo, nivelSela)` en [nivel.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/systems/nivel.ts#L68-L73) y `damagePlayer` en [dano.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/juego/dano.ts#L385-L387): `max(4, round(rawDmg * golpe - def * 0.65 * aguante(nivelSela)))`.
- **Mecánicas de subjefes:** escudo frontal de `perforador_geoda` (`0,5×`) y `juez_campana` (`0,35×`, `0,6×` fuego), y `enraizando` de `viejo_ambar` (`+4 % PV/s` por 4 s si no se corta con fuego) en [bichos.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/juego/bichos.ts#L796-L816) y [bichos.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/juego/bichos.ts#L878-L888).

### 3.2 Supuestos explícitos y calibración contra Maren

- Cadena activa media: `1,56 golpes/s` (`1,72` con Hoja de Vado), multiplicador medio `1,22× ATK`, combo activo medio `+20 %`, estado amplificador `18 %` del tiempo (`34 %` con Veredicto).
- Actividad humana: **`0,333`** en custodios (calibrado al comentario del propio código en [nivel.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/systems/nivel.ts#L201-L202): 80 s de robot ≈ 4 min humanos) más `14,2 s` de transiciones de fase; **`0,38`** en subjefes (sin transiciones de fase).
- Mecánica frontal promedio: Perforador `×0,78`, Juez `×0,84` (fuego) / `×0,74` (resto), Viejo `×1,05` (fuego) / `×0,94` (resto).

**Validación contra Maren (Nv 50, Sela Nv 47, `Coraza` + `Corazón`):**

| Arma actual | Mult. elem. | Golpe F1 | DPS F1 | Robot (100 %) | Humano est. |
| --- | :---: | :---: | :---: | :---: | :---: |
| `weapon.sun_edge` (Filo del Alba) | 1,5 | 816 | 2.160 | 0:58 | **3:07** |
| `weapon.night_verdict` (Veredicto, día) | 1,0 | 535 | 1.256 | 1:39 | **5:11** |
| `weapon.frost_fang` (Colmillo de Escarcha) | 1,0 | 410 | 1.009 | 2:03 | **6:24** |
| `weapon.vado_blade` (Hoja de Vado) | 1,0 | 421 | 789 | 2:07 | **6:36** |
| `weapon.ash_greatsword` (Mandoble de Ceniza) | 1,0 | 463 | 785 | 2:08 | **6:38** |
| `weapon.salt_saber` (Sable Salino) | 1,0 | 431 | 725 | 2:18 | **7:09** |
| `weapon.cracked_sword` (Espada Mellada) | 1,0 | 389 | 655 | 2:33 | **7:54** |
| `weapon.quartz_estoc` (Estoque de Cuarzo) | 1,0 | 431 | 741 | 2:48 | **8:38** |
| `weapon.quartz_dagger` (Daga de Cuarzo) | 1,0 | 400 | 696 | 2:59 | **9:11** |

Reproduce el rango real observado (**~2,5 a 9 minutos** según el arma).

### 3.3 Los cinco jefes: equipo actual vs. equipo propuesto (meta: ~4:00 min)

| Jefe (PV reales / base) | Equipo | Arma | DEF / PV Sela | Golpe F1 | Robot | Humano est. | Daño rec. F1/F3 (golpes) |
| --- | --- | --- | :---: | :---: | :---: | :---: | :---: |
| **Viejo del Ámbar 45** (Sela 45) · `255.790` PV (base `42.000`) | Hoy (ópt.) | `sun_edge` (1,5×) | 17 / 478 | 789 | 2:03 | **5:23** | 58 (9 g) |
| | Hoy (alt.) | `ash_greatsword` | 17 / 478 | 401 | 6:16 | **16:30** | 58 (9 g) |
| | Propuesto | `prop.w_t4_bosque` | 21 / 484 | 410 | 6:03 | **15:55** | 54 (9 g) |
| **Maren 50** (Sela 47) · `95.423` PV (base `2.900`) | Hoy (ópt.) | `sun_edge` (1,5×) | 17 / 492 | 816 | 0:58 | **3:07** | 90/121 (6/5 g) |
| | Hoy (alt.) | `frost_fang` | 17 / 492 | 410 | 2:03 | **6:24** | 90/121 (6/5 g) |
| | Propuesto | `prop.w_t4_bosque` | 21 / 498 | 473 | 2:03 | **6:24** | 85/116 (6/5 g) |
| **Perforador 64** (Sela 64) · `345.483` PV (base `26.000`) | Hoy (ópt.) | `sun_edge` | 25 / 611 | 825 | 2:28 | **6:30** | 83 (8 g) |
| | Hoy (alt.) | `frost_fang` | 25 / 611 | 759 | 2:58 | **7:49** | 83 (8 g) |
| | Propuesto | `prop.w_t4_minas` (1,5×) | 30 / 632 | 1.576 | 2:06 | **5:31** | 77 (9 g) |
| **Juez 77** (Sela 77) · `1.359.654` PV (base `60.000`) | Hoy (ópt.) | `sun_edge` (1,5×) | 30 / 697 | 3.003 | 2:39 | **7:00** | 104 (7 g) |
| | Hoy (alt.) | `frost_fang` | 30 / 697 | 1.361 | 6:25 | **16:53** | 104 (7 g) |
| | Propuesto | `prop.w_t5_cumbres` | 35 / 734 | 1.574 | 8:10 | **21:29** | 97 (8 g) |
| **Rey Ciego 85** (Sela 85, siempre noche) · `415.444` PV (base `3.000`) | Hoy (ópt.) | `night_verdict` | 32 / 753 | 3.484 | 1:03 | **3:23** | 151/206 (5/4 g) |
| | Hoy (alt.) | `frost_fang` | 32 / 753 | 2.704 | 1:17 | **4:06** | 151/206 (5/4 g) |
| | Propuesto | `night_verdict` + `r_t5_llaves` | 37 / 790 | 3.484 | 1:01 | **3:17** | 145/199 (6/4 g) |
| | Prop. (no leg.) | `prop.w_t5_cumbres` | 37 / 790 | 3.105 | 1:20 | **4:14** | 145/199 (6/4 g) |

> **Hallazgo clave de vida en `contenido/enemigos.json`:** los tres subjefes de las llaves tienen bases desproporcionadas frente a los custodios. **Juez 77 tiene `1.359.654 PV`** — **3,27× la vida del Rey Ciego 85** (`415.444 PV`) — y **Viejo 45 tiene `255.790 PV`** (**2,68× Maren 50**). Con el equipo propuesto, las bases de referencia para **~4:00 min** son:
> - **Viejo del Ámbar 45:** `~10.500` (hoy `42.000`) → `63.947 PV`, **3:59** con `prop.w_t4_bosque`.
> - **Perforador 64:** `~19.000` (hoy `26.000`) → `252.468 PV`, **4:02** con `prop.w_t4_minas`.
> - **Juez 77:** `~11.000` (hoy `60.000`) → `249.270 PV`, **3:56** con `prop.w_t5_cumbres`.
> *(Si el jugador lleva además `sun_edge` contra Viejo o Juez, caerán en ~1,5–2 min, acorde con usar la debilidad elemental.)*

### 3.4 Comprobación de jerarquía: Veredicto Nocturno vs. armas propuestas

En `alto_sello` (siempre noche), Sela Nv 85 con `prop.a_t5_cumbres`:

| Arma | Reliquia | ATK efectivo | Golpe F1 | DPS F1 | Humano est. vs. Rey Ciego |
| --- | --- | :---: | :---: | :---: | :---: |
| `prop.w_t4_bosque` | `prop.r_t5_cumbres` | 60 | 3.005 | 5.301 | 4:21 |
| `prop.w_t4_minas` | `prop.r_t5_cumbres` | 61 | 3.055 | 5.390 | 5:16 |
| `prop.w_t5_cumbres` | `prop.r_t5_cumbres` | 62 | 3.105 | 5.476 | 4:14 |
| **`weapon.night_verdict`** | `prop.r_t5_cumbres` | **67** | **3.484** | **8.712** | **3:21** |
| **`weapon.night_verdict`** | **`prop.r_t5_llaves`** | **67** | **3.484** | **8.887** | **3:17** |

`Veredicto Nocturno` supera en **+59 % a +67 % de DPS** a cualquier arma propuesta.

---

## 4. Curva de EXP con los tres jefes nuevos

Fórmula actual en [nivel.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/systems/nivel.ts#L29) y [nivel.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/systems/nivel.ts#L99-L112): `FACTOR_EXP = 0,8`, `expBase(n) = round(10 + 0,25*n^2)`, `EXP_MULT = { subjefe: 8, custodio: 3, mision: 2, cofre: 1 }`.

### 4.1 Por qué [progresion.mjs](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/tools/contenido/progresion.mjs) no veía el salto

`ORDEN` en `progresion.mjs` no incluye `raiz_padre`, `veta_madre` ni `campanario_viento`. Por eso informaba `Rey Ciego: Nv 85 / Final: Nv 90` cuando en el juego real las tres salas existen y se cobran.

**Salto aislado desde Nv 77 (0 xp; acum. `30.751`, tope 99 = `49.985`):**
- Solo **Viejo del Ámbar 45**: `+3.302 EXP` → Nv `81` (`+4`).
- Solo **Perforador 64**: `+6.618 EXP` → Nv `85` (`+8`).
- Solo **Juez 77**: `+9.549 EXP` → **Nv `88`** (`+11`, casi `89`).
- **Los 3 juntos desde Nv 77**: `+19.469 EXP` → **Nv `99` (`+22`, tope alcanzado)**.

### 4.2 Comparativa de curva completa y dos ajustes propuestos

| Escenario | Centinela (meta 25–31) | Maren (meta 46–54) | Rey Ciego (meta 80–88) | Final tras Rey | Salto desde Nv 77 (3 jefes) | EXP total pasada |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| Hoy **sin** 3 salas (`progresion.mjs`) | 28 | 47 | 85 | 90 | — | 42.172 |
| Hoy **con** 3 salas (real) | 28 | **54** | **99** | **99** | `+19.469 → 99` (+22) | **77.060** |
| **Ajuste A** (`subjefe llave ×2`, `f = 0,65` y `cofre ×0,5` si `nv > 30`) | **28** | **46** | **85** | **89** | `+4.867 → 83` (+6) | 40.770 |
| **Ajuste B** (`subjefe llave ×4`, `expParaSubir` `+1,4 %/nv` sobre Nv 28) | **28** | **49** | **84** | **87** | `+9.734 → 84` (+7) | 55.866 |

**Tramos clave (34–99) en cada ajuste:**
- **Hoy con 3 salas:** `vega 28→34 | bosque 39→47 | raiz 47→54 | sima 54→65 | minas 65→83 | veta 83→91 | cumbres 91→99 | campanario 99→99 | alto_sello 99→99`.
- **Ajuste A:** `vega 28→33 | bosque 37→44 | raiz 44→46 | sima 46→54 | minas 54→67 | veta 67→69 | cumbres 69→81 | campanario 81→85 | alto_sello 85→89`.
- **Ajuste B:** `vega 28→33 | bosque 39→45 | raiz 45→49 | sima 49→56 | minas 56→67 | veta 67→71 | cumbres 71→80 | campanario 80→84 | alto_sello 84→87`.

**Diferencia práctica:** el **Ajuste A** es mínimo y deja intacta `expParaSubir`, pero baja los cofres/comunes altos y hace menos espectaculares los 3 jefes (`+4.867 EXP`). El **Ajuste B** mantiene intactos los premios de exploración y conserva un premio más generoso por los 3 jefes (`+9.734 EXP`), absorbiéndolo con una curva de subida ligeramente más exigente a partir de Nv 29; deja 12 niveles libres para Partida nueva +.

---

## 5. Especificación técnica del premio del Rey Ciego

Ya decidido en `DECISIONES.md:124-127, 200-204`: **no es un arma**. Al vencer al Rey Ciego (y recoger su botín `drop_rey_ciego`), Sela recibe de forma permanente (y conservable en **Partida nueva +**):
1. **«Ojos Abiertos»:** salto de niveles inmediato (valor parametrizable, p. ej. `+5` a `+8` niveles) **+** poder pasivo permanente: la **esquiva perfecta** frena el tiempo con más fuerza/duración.
2. **Un segmento adicional de ATB para siempre** (`maxAtb` pasa de `4` a `5` en el equipo activo y en reserva).

*(Se mantiene también `armor.eternal_regalia` y `blind_king_crown` en `drop_rey_ciego`.)*

### 5.1 Modelo de datos y persistencia

En `PersistentProgress` ([types.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/types.ts#L280-L355)):
- Añadir campos opcionales con valor por defecto apagado/falso:
  - `ojosAbiertos: boolean` (por defecto `false`; si `true`, activa freno de tiempo mejorado y `maxAtb = 5`).
  - `ojosAbiertosNiveles?: boolean` (bandera idempotente para no repetir el salto de niveles si se recarga el botín o en Partida nueva +).
- **Regla única de ATB máximo** en [equipos.ts](file:///media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo/.pruebas/copias/mesa/src/systems/equipos.ts#L9):
  - Mantener `CARGA_MAX = 4` como base y añadir `export const cargaMaxDe = (p: PersistentProgress): number => (p.ojosAbiertos ? 5 : CARGA_MAX);` (y constante `CARGA_MAX_TOPE = 5` para `storage.ts` y `aro.ts`).

### 5.2 Archivos exactos que hay que tocar

| Archivo | Línea(s) | Cambio técnico |
| --- | --- | --- |
| `src/types.ts` | 280–355 | Añadir `ojosAbiertos?: boolean` y `ojosAbiertosNiveles?: boolean` en `PersistentProgress`. |
| `src/systems/storage.ts` | 19–37, 80–110, 128–131, 276 | (a) Incluir `'raiz_padre'`, `'veta_madre'`, `'campanario_viento'` en `VALID_ZONES` (hoy faltan y una partida guardada allí cae a `vado_ceniza`). (b) Valor por defecto `false` en `createDefaultProgress()`. (c) En `loadProgress`, subir el clamp de `atb` de `4` a `cargaMaxDe(merged)` (`5` si `ojosAbiertos`). (d) Migración de partidas viejas (ver §5.3). |
| `src/systems/equipos.ts` | 9, 77, 147, 166 | Añadir `cargaMaxDe(p)` y `CARGA_MAX_TOPE = 5`; pasar `maxAtb` a `preparaEquipos`, `recargaReserva` y `leeEquipos` (hoy fijan `CARGA_MAX = 4`). |
| `src/main.ts` | 188, 191, 204 | Cambiar `readonly maxAtb = 4.0` por getter `get maxAtb(): number { return cargaMaxDe(this.progress); }`. Añadir `slowMoDur = 0.68` y `slowMoMin = 0.24` (o `slowMoEsOjos = false`) para el ease-out. |
| `src/juego/botin.ts` | 480–542 | En `collectBossDrop`, cuando `drop.custodian === 'rey_ciego'`: activar `progress.ojosAbiertos = true`, otorgar niveles vía `ganaExperiencia` (o helper directo de niveles) solo si `!progress.ojosAbiertosNiveles`, marcar `ojosAbiertosNiveles = true`, subir `progress.atb` al menos `+1` y guardar. |
| `src/juego/dano.ts` | 49, 171–183, 354 | (a) En `drop_rey_ciego`, mostrar texto/ficha del premio (sin decidir texto final aún). (b) Asegurar que los `perfectDodgeSlowMo` de muerte de jefe (`0,68`) y parry (`0,56`) guarden también su duración inicial en `this.slowMoDur` para no romper la curva. |
| `src/juego/combateSelaExtra.ts` | 66–102 | En `triggerPerfectDodge`: si `this.progress.ojosAbiertos`, usar `dur = 1.05` (propuesta) y escala mínima `0.16` (frente a `0.68` / `0.24` hoy), fijando `this.slowMoDur` y `this.slowMoMin`. |
| `src/juego/combateSelaBase.ts` | 371 | Al asignar `perfectDodgeSlowMo` en remate (`0.46 + g.remate * 0.03`), fijar también `this.slowMoDur` y `this.slowMoMin = 0.24`. |
| `src/juego/simulacion.ts` | 118–129, 198–212 | Reemplazar `const elapsed = 0.68 - this.perfectDodgeSlowMo` por `const elapsed = this.slowMoDur - this.perfectDodgeSlowMo` usando `this.slowMoMin` y una fracción de meseta proporcional (p. ej. `0,38` de `dur`). Verificar `curSeg` / `lastAtbSegment` para el 5.º segmento. |
| `src/ui/aro.ts` | 16–21, 82, 91, 163–171 | **Crítico:** hoy `arco(r, i)` y el SVG dividen el círculo en **4 cuadrantes fijos** y `valores` tiene largo `12` (`3 × 4`). Parametrizar `segs = cargaMaxDe(p)` (`4` o `5`), reconstruir `<svg class="barras">` solo cuando cambie `segs`, usar `valores` de largo `3 * segs` y ángulo `2 * Math.PI / segs`. |
| `src/juego/practica.ts` | 4, 113–118, 171–172 | Usar `g.maxAtb` en vez de `CARGA_MAX` al recargar reservas. |
| `src/juego/bossRush.ts` | 88–90 | Ya usa `g.maxAtb`: comprobar que `g.maxAtb` refleje `5` cuando la heroína guardada tenga `ojosAbiertos`. |
| `src/ui/hud/pestanas.ts` | pestaña Atributos | Mostrar indicador discreto de «Ojos Abiertos» activo y `ATB máx: 5` (texto provisional apagado hasta aprobación). |

### 5.3 Partidas viejas y Partida nueva +

- **Partidas sin derrotar al Rey Ciego:** `ojosAbiertos = false`, `maxAtb = 4`, `aro.ts` sigue dibujando exactamente 4 arcos. Cero cambios visibles.
- **Partidas viejas con `bossesDefeated.rey_ciego === true` y sin `drop_rey_ciego` pendiente:** en `loadProgress` (`storage.ts:128-131`), junto a `armor.eternal_regalia`, otorgar `ojosAbiertos = true` (el autor decide si también se concede el salto retroactivo de niveles o solo la pasiva + 5.º segmento ATB para evitar subir sin aviso al cargar).
- **Partida nueva +:** copiar `ojosAbiertos: true` (pasiva + `maxAtb = 5`), **sin** repetir automáticamente el salto de niveles al volver a derrotar al Rey Ciego — o permitir un tope de acumulaciones explícito si el autor lo desea.

### 5.4 Riesgos técnicos

1. **`perfectDodgeSlowMo` compartido:** lo escriben 4 lugares distintos (`triggerPerfectDodge`, muerte de jefe en `dano.ts:49`, parry en `dano.ts:354` y remates en `combateSelaBase.ts:371`). Si solo se cambia `0,68` por `1,05` en `triggerPerfectDodge` sin extraer `slowMoDur`, `elapsed = 0.68 - valor` se vuelve **negativo** o altera la curva de desaceleración del parry y los remates.
2. **Aro SVG rígido a 4 segmentos:** `src/ui/aro.ts` asume 4 arcos (`0..3`) y `valores` largo `12`; pasar `atb = 5` sin adaptarlo ignora el 5.º segmento o corrompe índices.
3. **Resets y clamps ocultos a `4`:** `storage.ts:276` (`Math.min(4, raw.atb)`), `equipos.ts:147,166` y `practica.ts:113,118,172` truncarían la 5.ª barra al guardar/cargar o al recargar reservas.
4. **Salas nuevas ausentes en `VALID_ZONES`:** `storage.ts:19-37` no incluye `raiz_padre`, `veta_madre` ni `campanario_viento`; guardar dentro de esas salas hoy devuelve al jugador a `vado_ceniza`.
5. **Reproducibilidad de sonido/UI:** el tono del 5.º segmento en `simulacion.ts:207` (`rate = 0.96 + curSeg * 0.06`) llega a `1,26` — comprobar que suene bien y no sature.
6. **Impacto en equilibrio:** el 5.º segmento permite encadenar dos hechizos caros o un arte legendario (`2`) + `Descarga de Veta` (`2,3` redondeado a `2` o `3`) + cura (`1`) sin esperar. No cambia la recarga (`0,24 / s` activa), así que afecta el **pico** de daño, no el DPS sostenido.

### 5.5 Pruebas necesarias al implementar

- `node tools/pruebas/equipos.mjs`: verificar `cargaMaxDe(p)` en `4` (sin premio) y `5` (con premio), recarga de reservas hasta `5` y conservación al cambiar de equipo.
- `node tools/pruebas/nivel.mjs`: verificar salto de niveles de «Ojos Abiertos» clamped en `NIVEL_MAX = 99`, actualización de `maxHp`, `hechizosArma` y `mejorasEspecial`, e idempotencia al recargar.
- `node tools/pruebas/partida.mjs`: comprobar `drop_rey_ciego` → `ojosAbiertos === true`, `maxAtb === 5`, y persistencia tras guardar/cargar.
- Prueba visual de `aro.ts`: captura en `4` segmentos (normal) y `5` segmentos (con premio), comprobando separación entre arcos, los 3 anillos concéntricos y modo móvil.
- Prueba de `simulacion.ts`: esquiva perfecta normal (`0,68 s`), esquiva perfecta con «Ojos Abiertos» (`1,05 s`), parry (`0,56 s`) y remate, comprobando que `slowMoScale` nunca sea `< slowMoMin` ni `> 1`.
- Prueba de `bossRush.ts`: entrar con una heroína que venció al Rey Ciego y confirmar `maxAtb === 5` al iniciar cada combate.
- `node tools/contenido/progresion.mjs`: actualizar `ORDEN` para incluir `raiz_padre`, `veta_madre` y `campanario_viento` cuando se apruebe el ajuste de EXP.
