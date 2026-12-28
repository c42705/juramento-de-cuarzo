# Análisis de progresión — Juramento de Cuarzo

Lectura de código y datos (no se ejecutó el juego; los niveles y daños son cálculos de tabla, no mediciones de partida). Los tiempos reales de combate y el DPS efectivo no se pueden medir sin jugar: el propio código dice que 80 s del robot de `tools/pruebas/partida.mjs` equivalen a unos 4 min humanos (`src/systems/nivel.ts:148-152`).

## 1. Niveles, experiencia y nivel realista

- Tope: Sela 99; rivales hasta 120 (reservado para Partida nueva +); daño máximo 9.999 por golpe (`src/systems/nivel.ts:8-12`).
- Curva: `EXP(siguiente) = round((80 + (escalon−1)·45)·(26/69)·1,5)`, con `escalon = 1 + (N−1)·26/69` (`src/systems/nivel.ts:14-16,29`). Pide 45 EXP para 1→2 y 984 para 98→99; acumulado: nivel 28 = 4.584 EXP, 46 = 11.522, 70 = 25.604, 80 = 33.101, 90 = 41.556, 99 = 49.985 (cálculo sobre esa fórmula).
- EXP por enemigo común: T1 = 20, T2 = 40, T3 = 75 (`src/systems/nivel.ts:82-87`; se asigna por `enemyTier` en `dano.ts:512-516`). T1: errante y sabueso; T2: acólito, sabueso de tormenta, minero, leñador y garza; T3: errante de brasa, vigía glacial, inquisidor, capataz, guardián, talador y garza centenaria (`contenido/enemigos.json:4-345`).
- Subjefes: 250 EXP de día y 600 de noche (`src/juego/dano.ts:508-510`). Custodios: 500 Centinela, 900 Maren, 1.400 Rey Ciego (`src/systems/nivel.ts:86`; `dano.ts:510-511`).
- Misiones: las 7 secundarias dan 80 EXP cada una por defecto; las principales no dan EXP (`src/contenido/motor.ts:147,153`; no hay `exp` en `contenido/historia/`). Además, el cofre principal de cada una de las 10 mazmorras da 80 EXP (`src/juego/mazmorra.ts:174-179,206`): 800 EXP en total.
- Zonas y niveles recomendados (`NIVEL_ZONA`, `src/systems/nivel.ts:92-109`): Vado 1–1; Prados 4–9; Sendero 9–14; Marisma y Balsa 12–14; Cripta y Cámara 17–20; Capilla y Ábside 22–25; Vega 30–33; Bosque 36–41; Sima 41–46; Claustro 46–51; Minas 51–54; Cumbres 59–65; Alto Sello 67–73.
- Subjefes: Garza Blanca 14, Mastín de Brasas 20, Confesor del Péndulo 25 (`contenido/enemigos.json:529,540,551`). Custodios: Centinela 28, Maren 46, Rey Ciego 70 (`src/systems/nivel.ts:89`).

**EXP realmente disponible.** Hay 36 enemigos comunes dibujados en los planos y exteriores; `refuerza` añade copias (el doble con 0 jefes vencidos, más 1 copia por cada 2 jefes/subjefes vencidos hasta el tope de 22 por zona) (`src/juego/refuerzos.ts:12,53-62`). Al entrar de nuevo en una zona se destruyen todos los enemigos y se vuelven a crear (`src/juego/escena.ts:371-431`), así que el único modo de farmear es repetir zonas.

| Momento (una pasada, todo lo opcional) | Sin duplicar (`refuerza`×1) | Con `refuerza`×2 + cofres | Nivel pedido | Enemigos T3 repetidos que faltan* |
|---|---:|---:|---:|---:|
| Antes del Centinela | 19 | 22 | 28 | 20 (1.454 EXP) |
| Antes de Maren | 25 | 28 | 46 | 91 (6.762 EXP) |
| Antes del Rey Ciego | 32 | 34 | 70 | 251 (18.784 EXP) |
| Tras el Rey Ciego (tope 99) | 36 | 38 | — | 557 para 99 (41.765 EXP) |

\*Contando 4.584/11.522/25.604/49.985 EXP acumulados y 75 EXP por T3; incluye las 7 secundarias, los 10 cofres principales, los 3 subjefes y los 3 custodios. **Conclusión: jugando normal no se llega ni a la mitad del nivel que piden los custodios; subir exige repetir cientos de combates.**

## 2. Daño y vida

**Sela** (`src/juego/combateSela.ts:20-36`; `src/systems/nivel.ts:21-26,60-62`):
- `ATK = 12 + round((N−1)·26/69) + arma.ATK` (×1,2 con Veredicto Nocturno si es de noche); `MAG = 6 + round((N−1)·26/69) + arma.MAG + armadura.MAG + accesorio.MAG`; `DEF = floor(round((N−1)·26/69)/2) + armadura.DEF + accesorio.DEF`; `PVmax = 120 + 7·(N−1) + armadura.PV + accesorio.PV` (`src/systems/progression.ts:78-80`).
- `potencia(N) = 17^((N−1)/69)`: ×1 a nivel 1, ×17 a nivel 70, ×55,9 a nivel 99 (`src/systems/nivel.ts:21`).
- Golpe base de Sela = `round(ATK × multiplicador del combo)`; los multiplicadores van de 0,45 a 3,4 según el golpe (`src/data/combos.ts:27-58`), por ejemplo tajo 1,0, tajo pesado 1,55 (`combos.ts:28,35`), Juramento Cumplido 3,4 (`combos.ts:33`).
- `damageEnemy` aplica después: romper guardia ×1,35; escudo del Guardián ×0,35 (×0,6 a fuego); estallido legendario ×(1,35 + 0,2·remate); matriz elemental (1,5 fuerte, 0,8 débil, 0,5 cuarzo contra cuarzo, 1 al resto); estado amplificador (Marcado/Congelado/Tambaleo) ×1,25; perforar defensa ×(1+0,3·ratio); contador de combo +4 % por golpe desde el 2.º, tope +40 %; crítico ×1,25 (16 % aleatorio, o siempre que haya debilidad); fase III de custodio ×0,9 con arma de acero y ×0,6 con legendaria (`src/juego/dano.ts:107-168`; `src/juego/combateSela.ts:457-475`; `src/systems/progression.ts:170-186`; `combos.ts`). Daño final: `min(9999, max(4, round(base × mult × potencia(N))))` (`dano.ts:168`).
- Hechizos: `Efecto = (poderBase + MAG·wMAG + ATK·wATK) × 1,35^(tier−1)` y luego pasan por `damageEnemy` (`src/systems/progression.ts:98-107`; `src/juego/combateSela.ts:637-647`). La función admite ×1,25 si el rival tiene estado amplificador, pero la llamada pasa `false` (`combateSela.ts:646`), así que hoy los hechizos no aplican ese extra.

**Enemigo** (`src/juego/enemigos.ts:133-150`; `src/systems/nivel.ts:66-69,126-134`; `src/juego/dano.ts:670-673`):
- Nivel común = `max(NIVEL_ZONA[zona].max, suelo de jefes)`; suelo = 22 con 1 custodio, 38 con 2, 60 con 3, +2 por subjefe (`nivel.ts:137-143`). **No depende del nivel de Sela.**
- `PV = round((PVbase de la ficha) × escalaNivel(nivel).hpMult × potencia(nivel))` para comunes; `escalaNivel` va de 1,0 a nivel 1 a 1,83 de vida y 1,45 de daño a nivel 99 (`nivel.ts:126-134`).
- `ATK escalado = round(ATKbase × 1,15 × escalaNivel.dmgMult)` para comunes; custodios usan `ATK_CUSTODIO` fijo 26/30/35 (`nivel.ts:146`); subjefes usan su `ataque` 15/17/19 (`enemigos.json:531,542,553`).
- Al golpear a Sela: `daño = max(4, round(dañoBruto × golpeRival(Nenemigo, Nsela) − DEF × 0,65 × aguante(Nsela)))`; `golpeRival = aguante(Nenemigo) × (1 + min(0,6; 0,045·max(0, Nenemigo−Nsela−5)))`; `aguante(N) = (120+7(N−1)) / (120+7·(26/69)(N−1))` (×1 a nivel 1, ×2,13 a nivel 99) (`dano.ts:670-673`; `nivel.ts:23-26,66-69`). Bloquear con escudo multiplica ×0,3 con mínimo 2 (`dano.ts:677-679`). No hay tope para el daño recibido por Sela.
- Vida de custodios: `5 × VIDA_CUSTODIO × potencia(nivel)` (fase I X, fases II y III 2X): Centinela 1.900, Maren 2.900, Rey Ciego 3.000 (`nivel.ts:148-154`; `enemigos.ts:139`). Ataques de custodio multiplican ×1,15 en fase II y ×1,28 en fase III (`enemigos.ts:615`). Los subjefes usan `vida × potencia(nivel)` (`enemigos.ts:139`; `enemigos.json:530,541,552`).

| Nivel | Arma / armadura / accesorio usados* | PV máx | ATK | Tajo normal | Tajo pesado (×1,55) | Débil+crítico (×1,875) |
|---:|---|---:|---:|---:|---:|---:|
| 1 | Mellada 8 / Harapos 1 / ninguno | 120 | 20 | 20 | 31 | 38 |
| 20 | Mandoble 15 / Chaleco 6+10PV / Caracola +10PV | 273 | 34 | 74 | 115 | 139 |
| 40 | Filo del Alba 14 / Coraza 8+20PV / Corazón +30PV | 443 | 41 | 203 | 315 | 381 |
| 60 | Veredicto Nocturno 12 / Manto 11+30PV / Candil 2+20PV | 583 | 46 | 519 | 804 | 972 |
| 80 | Veredicto Nocturno 12 / Regalia 16+45PV / Campana 5+15PV | 733 | 54 | 1.384 | 2.145 | 2.595 |
| 99 | Veredicto Nocturno 12 / Regalia 16+45PV / Campana 5+15PV | 866 | 61 | 3.411 | 5.288 | 6.396 |

\*Cálculo con la fórmula de arriba; son piezas representativas obtenibles en cada tramo. De noche el Veredicto Nocturno da +20 % ATK: nivel 60 = 620 de tajo normal; 80 = 1.666; 99 = 4.082. El crítico aleatorio solo multiplica ×1,25; la columna “débil+crítico” supone elemento débil (que convierte el golpe en crítico: 1,5×1,25). El estado amplificador añade otro ×1,25 y el combo hasta +40 %.

**Escalado actual de enemigos.** Hoy no siguen a Sela: su nivel sale de la zona y del suelo de custodios/subjefes; lo único relativo es el castigo de `golpeRival` si están 6 o más niveles por encima. Con un enemigo común de ATK base 13 (Errante) y la armadura de la tabla, el daño a Sela al mismo nivel es: nivel 1 → 14; 20 → 15; 40 → 13; 60 → 7; 80 → 4 (suelo mínimo); 99 → 4. Es decir, el daño enemigo se queda plano o cae mientras la vida de Sela sube. Además, los comunes de zonas viejas saltan a nivel 22/38/60 por el suelo, pero no escalan de forma continua con Sela (`nivel.ts:137-143`; `enemigos.ts:133-140`).

## 3. Estados

Existen 6 (`src/types.ts:43`): `burn`, `chill`, `frozen`, `haste`, `marked`, `stagger`. Duraciones por defecto al aplicarlos a enemigos (`src/systems/progression.ts:189-203`): Quemadura 4 s, Frío 3 s, Congelado 1,5 s, Marcado 6 s, Tambaleo 2,5 s, Celeridad 8 s. A Sela, `damagePlayer` le pone 5 s a todo salvo Tambaleo (2 s) (`src/juego/dano.ts:751-752`); dos Fríos seguidos pasan a Congelado 1,5 s (`src/systems/combat.ts:172-178`).

| Estado | Quién lo causa a Sela | Qué hace en Sela | Duración en Sela | Lo quita |
|---|---|---|---|---|
| Quemadura (`burn`) | Sabueso de Ceniza, Talador, Mastín de Brasas, Centinela, Confesor nocturno; trampas de Cripta, Marisma, Balsa y Cámara (`enemigos.json:46,293,390,446`; `nocturnos.ts:17`; `mazmorras.ts:75,201,297,327`) | −5×aguante PV por segundo (`simulacion.ts:398-407`) | 5 s | Antídoto; Costura de Luz quita Quemadura y Frío (`menus.ts:99-100`; `combateSela.ts:653`) |
| Frío (`chill`) | Vigía Glacial, Guardián, Maren, Garza nocturna; trampas de Capilla, Cumbres y Ábside (`enemigos.json:120,245,481`; `nocturnos.ts:16`; `mazmorras.ts:106,233,357`) | Velocidad ×0,7; un segundo Frío pasa a Congelado (`simulacion.ts:320`; `combat.ts:174-178`) | 5 s | Antídoto |
| Congelado (`frozen`) | Sabueso de Tormenta; el segundo Frío (`enemigos.json:144`; `combat.ts:174-178`) | Velocidad = 0 (no impide atacar; solo anula el movimiento) (`simulacion.ts:321`) | 5 s si lo aplica el Sabueso; 1,5 s si lo convierte un segundo Frío (`combat.ts:177`) | Antídoto (Costura de Luz no lo quita: `combateSela.ts:653`) |
| Marcado (`marked`) | Acólito, Inquisidor, Minero, Garza Centenaria, Rey Ciego; trampas de Claustro y Minas (`enemigos.json:70,170,195,341,516`; `mazmorras.ts:137,266`) | **Ninguno en Sela**: se muestra como icono y se borra, pero ninguna fórmula lo lee | 5 s | Astilla de cristal (`menus.ts:103-105`) |
| Tambaleo (`stagger`) | Errante de Brasa, Capataz, trampa del Bosque; también al romperse el escudo de Sela (`enemigos.json:95,220`; `mazmorras.ts:168`; `dano.ts:701`) | **Ninguno en Sela**: ninguna fórmula lo lee (solo icono) | 2 s | No hay objeto; solo desaparece |
| Celeridad (`haste`) | **No la ponen enemigos a Sela**: solo la da el hechizo Velo Nocturno (`combateSela.ts:661`) | +35 % velocidad y regeneración de ATB (`simulacion.ts:250,317`); en enemigos +38 % velocidad y ataques más seguidos (`enemigos.ts:591`; `bichos.ts:327`) | 8 s en Sela; 5,5 s autoaplicada por Sabueso de Tormenta e Inquisidor (`enemigos.ts:561-565`) | No hay objeto (solo dura) |

- En enemigos, Quemadura, Frío, Congelado, Marcado y Tambaleo son estados con efecto real: Quemadura daña `0,35×ATK` por segundo (`enemigos.ts:304-310`); Frío ralentiza y Congelado/Tambaleo bloquean su turno (`enemigos.ts:546`); Marcado/Congelado/Tambaleo aumentan el daño recibido ×1,25 y Marcado da +50 % monedas (`dano.ts:140,346`; `progression.ts:183-186`).
- **No hay ningún estado exclusivo de enemigos.** Los que en Sela “no usa nadie” de verdad son **Marcado** y **Tambaleo** (se aplican, pero no hacen nada); **Celeridad** solo llega a Sela por su propio hechizo, nunca por un enemigo. En cambio, Congelado sí frena de verdad a Sela y Frío/Quemadura sí le hacen daño.
- Trampas de mazmorra: cada plano tiene una (`src/data/mazmorras.ts:75,106,137,168,201,233,266,297,327,357`), y hay raíces/espinas de bioma que aplican Tambaleo (`biomas.ts:77`; `tierras.ts:48`).

## 4. Objetos

Consumibles y materiales en `contenido/objetos.json:356-465`. Recetas: 14 en total (`src/data/recipes.ts:37-209`); las 3 iniciales son Poción Mayor, Antídoto y Hoja de Vado (`recipes.ts:212`). El resto se compra en tienda, se aprende en cofres o en el Altar Helado (`recipes.ts:214-226`; `mazmorra.ts:207-216`).

| Objeto | Dónde se consigue | Para qué sirve | Recetas que lo usan / producen | Veredicto |
|---|---|---|---:|---|
| Poción menor | Tiendas de Vado y Alto Sello (25 m); botín menor/intermedio/élite; cofres sueltos de Vado, Prados, Sendero, Cripta, Marisma y Balsa; inicio ×3 (`objetos.json:533-557`; `lootTable.ts:117-146`; `06_lugares.json:16-33`; `storage.ts:60-66`) | +40×aguante PV (`menus.ts:89-90`): 85 PV a nivel 99 frente a 866 de vida | 0 / 0 | **Casi nada al final** |
| Poción mayor | Tiendas de Alto Sello (65 m); botín intermedio/élite; cofres de Cripta, Capilla, Vega, Sima, Claustro, Bosque, Minas, Cumbres, Ábside; recetas T1 y T4 (`objetos.json:552-557`; `mazmorras.ts:74,105,136,167,232,265,356`; `06_lugares.json:24,27,30,36,42,44`; `lootTable.ts:132,145`) | +120×aguante PV: 255 PV a nivel 99 | 0 / 2 (`recipes.ts:40-49,184-193`) | Útil, se queda corta al final |
| Antídoto | Tiendas de Vado y Alto Sello (20 m); botín; cofres sueltos de Vado y Marisma; receta inicial ×3; inicio ×2 (`objetos.json:533-557`; `06_lugares.json:17,40`; `recipes.ts:52-61`; `storage.ts:62`) | Quita Quemadura, Frío y Congelado (`menus.ts:99-100`) | 0 / 1 (`recipes.ts:52-61`) | Solo para 3 estados; no quita Marcado ni Tambaleo |
| Astilla de cristal | Tiendas (45 m); botín; cofres de Prados, Vega, Sima, Cumbres y Minas; receta T2 ×2; inicio ×1 (`objetos.json:533-557`; `06_lugares.json:20,26,29,43`; `mazmorras.ts:265`; `recipes.ts:77-86`) | +1 ATB y limpia Marcado (`menus.ts:103-105`) | 0 / 1 (`recipes.ts:77-86`) | La mitad “limpia Marcado” no sirve en Sela; el +1 ATB sí |
| Ascua de resurrección | Tiendas (110 m); botín élite (peso 2/90); cofres de Capilla y Cumbres; recetas T3 y T5; inicio ×1 (`objetos.json:552-557`; `lootTable.ts:149`; `mazmorras.ts:105,232`; `recipes.ts:113-122,198-207`; `storage.ts:64`) | Al caer: revives al 30 % de PV, 3 barras ATB y campo de 5 s (`dano.ts:539-563`); usada a mano: +65×aguante PV y +1 ATB (`menus.ts:108-113`) | 0 / 2 (`recipes.ts:113-122,198-207`) | Muy útil; la mejor red de seguridad |
| Polvo de cuarzo | Inicio ×4; botín común/intermedio/élite; cofres sueltos y de mazmorra (`storage.ts:65`; `lootTable.ts:117,128,142`; `06_lugares.json:19,23,32,39`) | Material de forja y venta al 90 % de su `baseValue` (`economy.ts:86-99`) | **14** (todas las recetas) | Esencial |
| Perno agrietado | Inicio ×2; botín común (3 %)/intermedio (7 %)/élite (15 %); cofres sueltos y de mazmorra (`storage.ts:66`; `lootTable.ts:119,130,144`; `06_lugares.json:22,25,34,41,45,46`) | Material de forja y venta | **5** (3 recetas T1 + Sable Salino + Mandoble) | Útil al principio; al final solo se vende |
| Catalizador elemental | Botín intermedio (2 %)/élite (10 %); cofres de Cripta, Claustro, Bosque, Cumbres, Minas, Cámara y Alto Sello (`lootTable.ts:134,148`; `mazmorras.ts:74,136,167,232,265,326`; `06_lugares.json:28,31,37,38`) | Material de forja y venta | **11** | Esencial para T2–T5 |
| Núcleo de Veta | Botín élite (3 %); subjefe nocturno garantizado ×1; cofres de Claustro y Minas (`lootTable.ts:150`; `dano.ts:502-504`; `mazmorras.ts:136,265`) | Material de forja y venta | **6** (T3–T5 y Estoque) | Escaso pero útil |

- Cuentas de recetas: Polvo 14/14; Catalizador 11/14; Núcleo 6/14; Perno 5/14 (`recipes.ts:37-209`). Los porcentajes de botín salen de `lootTable.ts:111-152` (el botín de custodios de `lootTable.ts:153-160` no se tira en `killEnemy`, que solo da la bolsa propia del jefe: `dano.ts:394-408,420-480`).
- **Materiales/consumibles casi muertos:** Poción menor (curación plana frente a PV creciente), Perno agrietado (solo 5 recetas, sobra mucho), Antídoto (cura solo 3 de 6 estados y por 5 s), Astilla (su limpieza de Marcado no tiene efecto en Sela). No hay ningún consumible/material con cero uso absoluto.

## 5. Equipo por nivel

Nivel de objeto calculado con `nivelObjeto(poder) = 1 + round(poder·49/63)` (`src/systems/progression.ts:60-66`); estadísticas en `contenido/objetos.json:3-354`.

**Armas** (9):
- Nv 10 Espada Mellada (ATK 8) — inicio (`storage.ts:50-51`).
- Nv 19 Hoja de Vado (11/1/1) — tienda 75 m o receta inicial (`objetos.json:18-32`; `recipes.ts:64-73,212`).
- Nv 20 Sable Salino (12/1/1) — receta del cofre de la Garza (`recipes.ts:149-158`; `mazmorra.ts:209-216`).
- Nv 20 Mandoble de Ceniza (15/1/0) — receta del cofre del Mastín (`recipes.ts:160-169`).
- Nv 20 Filo del Alba (14/2/0, fuego, legendaria) — botín del Centinela (`dano.ts:420-432`).
- Nv 25 Estoque de Cuarzo Puro (12/5/1) — receta del cofre del Confesor (`recipes.ts:171-180`).
- Nv 27 Veredicto Nocturno (12/0/3, noche, +20 % ATK de noche) — botín de Maren (`dano.ts:443-457`).
- Nv 29 Daga de Cuarzo (9/5/3) — tienda 110 m y receta T2 (`objetos.json:33-47`; `recipes.ts:89-98`).
- Nv 30 Colmillo de Escarcha (10/8/2, escarcha, legendaria) — Altar Helado de Sendero del Molino, gratis (`senderoMolino.ts:62-70`; `misiones.ts:306-321`).

**Armaduras** (6):
- Nv 3 Harapos de la Marcada (DEF 1) — inicio (`storage.ts:52-54`).
- Nv 6 Casaca gastada (DEF 3) — **huérfana: no está en tiendas, cofres, botín, recetas ni botines de jefe** (`objetos.json:163-178`; sólo aparece como pieza por defecto en `src/systems/selaRig.ts:79`).
- Nv 12 Chaleco de ceniza (DEF 6, PV 10) — tiendas 95 m, receta del Altar Helado (`objetos.json:179-194`; `recipes.ts:100-109,219`).
- Nv 19 Coraza del Centinela (DEF 8, PV 20, MAG 2) — botín del Centinela (`dano.ts:420-432`).
- Nv 33 Manto de Escarcha (DEF 11, PV 30, MAG 5, VEL 1) — botín de Maren (`dano.ts:443-457`).
- Nv 50 Regalia del Sello Eterno (DEF 16, PV 45, MAG 8, VEL 2) — botín del Rey Ciego (`dano.ts:468-481`).

**Accesorios** (7): Nv 0 ninguno (`storage.ts:53`); Nv 6 Anillo de ascua (MAG 4) — cofre de Cripta, tienda de Alto Sello y receta T3 (`mazmorras.ts:74`; `objetos.json:559-563`; `recipes.ts:125-134`); Nv 6 Caracola del salinero (PV 10, MAG 2, VEL 0,4) — cofre de Marisma (`mazmorras.ts:200`); Nv 7 Corazón de ámbar (DEF 1, PV 30) — cofre del Bosque (`mazmorras.ts:167`); Nv 9 Botas veloces (VEL 2) — cofre de Capilla, tiendas y receta T3 (`mazmorras.ts:105`; `recipes.ts:136-145`); Nv 11 Campana de la cumbre (DEF 5, PV 15) — cofre de Cumbres (`mazmorras.ts:232`); Nv 11 Candil del minero (DEF 2, PV 20, MAG 3) — cofre de Minas (`mazmorras.ts:265`).

**Huecos:** las armas se acaban en Nv 30; los accesorios en Nv 11; las armaduras saltan de Nv 33 a Nv 50 y luego nada. **No hay ninguna arma, armadura ni accesorio nuevo entre Nivel de objeto 34 y 99 (salvo la Regalia Nv 50).** Además, la Regalia cae después del Rey Ciego (Nv 70): antes del jefe final no hay mejora de armadura posterior al Nv 33. Ese es el hueco que el autor debe decidir si rellena.

## 6. Propuesta numérica (para decidir; no ejecutada)

Objetivo: Sela llega a **84 con una pasada completa** (rango pedido 80–90) y el jefe final se adapta a `clamp(nivelSela, 80, 100)`; Bosque, Minas y Cumbres pasan a ser obligatorios antes de la puerta de Alto Sello.

**6.1 Curva y recompensas.** Se mantiene `expParaSubir` (`nivel.ts:29`); se cambia lo que da cada enemigo: `EXP = round(10 + 0,25 × nivel²)` (nivel 9 = 30, 14 = 59, 21 = 120, 25 = 166, 31 = 250, 38 = 371, 45 = 516, 58 = 851, 82 = 1.691). Subjefes 400; Centinela 1.000; Maren 2.500; jefe final 12.000; secundarias 100 cada una; cofres principales siguen en 80 (`motor.ts:147,153`; `mazmorra.ts:206`; `dano.ts:508-516`).

**6.2 Niveles nuevos por zona (`NIVEL_ZONA`):**

| Zona | Actual | Propuesto |
|---|---|---|
| Vado / Prados / Sendero | 1 / 4–9 / 9–14 | 1 / 5–9 / 10–14 |
| Marisma / Balsa | 12–14 | 14–17 |
| Cripta / Cámara | 17–20 | 18–21 |
| Capilla / Ábside | 22–25 | 22–25 |
| Vega (Centinela 28) | 30–33 | 28–31 |
| Bosque Petrificado | 36–41 | 32–38 |
| Claustro del Juicio | 46–51 | 39–45 |
| Sima (Maren 46) | 41–46 | 46–50 |
| Minas de Cuarzo | 51–54 | 50–58 |
| Cumbres Heladas | 59–65 | 60–82 |
| Alto Sello / jefe final | 67–73 / 70 | 82–90 / 80–100 adaptativo |

Subjefes se quedan en 14/20/25 (`enemigos.json:529,540,551`). La puerta `gate.alto_sello_ascent` (`src/world/mapData.ts:42-43`) debe exigir además haber completado Bosque, Minas y Cumbres (reutilizando las marcas de sus mecanismos en `contenido/historia/05_parajes.json`; hoy sólo pide Esquirla y Centinela).

**6.3 Enemigos que escalan con Sela.** En `enemigos.ts:133-140`:
- Comunes: `nivel = clamp(max(NIVEL_ZONA[zona].max, nivelSela + 1), 1, 100)` (120 en Partida nueva +). Los jefes no finales siguen con 28/46; el final `clamp(nivelSela, 80, 100)`.
- Vida: se conserva `PVbase × escalaNivel.hpMult × potencia(nivel)` (`enemigos.ts:139`), que ya escala fuerte con el nivel; con el nivel ligado a Sela, un Errante de 72 PV base a nivel 80 queda en ~3.100 PV (unos 2,2 tajos normales de Sela a nivel 80).
- Daño: añadir a `golpeRival` (`nivel.ts:66-69`) un factor `1 + 0,02 × (Nenemigo−1)`. Así un común de ATK base 13 y misma armadura pega a Sela: 14 (Nv 1), 24 (20), 38 (40), 50 (60), 58 (80), 85 (99), en vez de quedarse en 4 en niveles altos. El bloqueo de escudo sigue dejando ×0,3.
- Jefes: `VIDA_CUSTODIO` base 3.000 (`nivel.ts:154`) con nivel adaptativo da 453.000 PV totales a nivel 84, 580.000 a nivel 90 y 874.000 a nivel 100 (5× base×potencia). Con el daño normal de Sela en la tabla (1.661 a Nv 84; 2.241 a Nv 90; 3.554 a Nv 100) son ~246–273 tajos normales; con combos, críticos, estados y remates entra en el objetivo de ~4 min, igual que la proporción que el código ya cita como ajustada. **Medir con `tools/pruebas/partida.mjs` y retocar `VIDA_CUSTODIO` si se desvía.**

**6.4 Daño visible de Sela por tramo.** No hace falta cambiar `potencia` ni las armas: con la curva propuesta Sela recorre 1→84 y su tajo normal pasa de 20 a ~1.661 (2.575 pesado; 3.115 débil+crítico), con Veredicto Nocturno de noche ~1.666 a Nv 80 y ~1.994 a Nv 84; los remates y estados llevan al rango de 3.000–6.400 y el tope 9.999 queda sólo para los mejores remates. Ese es el “20 → ~1.600” que se busca.

**6.5 Cuántos enemigos hace falta vencer.** La pasada completa con el doble actual de `refuerza` son **72 enemigos comunes** (36 base ×2) + **3 subjefes** + **2 custodios antes del jefe** = **77 combates** (el jefe final es el 78.º). Con las recompensas de 6.1, esa pasada más 7 secundarias y 10 cofres da **36.616 EXP = nivel 84**: no hace falta repetir combates. Si se quiere llegar a 90, faltan 4.940 EXP = **3 enemigos de nivel 82** de Cumbres (una sola pasada extra); no un bucle. Antes del Centinela quedan 5.362 EXP (nivel 30), antes de Maren 13.044 (nivel 49) y tras Maren 15.544 (nivel 53).

**6.6 Ficheros y números a tocar:**
- `contenido/enemigos.json` (`enemigos.json:529-553`): sólo si se quiere subir el nivel de los subjefes; con 14/20/25 encaja en las zonas propuestas.
- `src/systems/nivel.ts`: `EXP` (líneas 82-87) → fórmula por nivel; `NIVEL_ZONA` (92-109) → tabla 6.2; `golpeRival` (66-69) → factor `1+0,02·(nivel−1)`; `SUELO_RIVAL`/`nivelDeZona` (137-143) → usar `nivelSela+1`; `NIVEL_CUSTODIO` (89) → 28/46 y nuevo adaptativo para el jefe final; revisar `VIDA_CUSTODIO` (154) tras medir.
- `src/juego/enemigos.ts`: nivel común y del jefe final (133-140) y la vida/ataque ya derivados (139-140).
- `src/juego/dano.ts`: XP de subjefes/custodios (508-516) → 400/1.000/2.500/12.000; el XP de comunes pasa a fórmula.
- `src/contenido/motor.ts:147`: `EXP_MISION` 80 → 100. `src/juego/mazmorra.ts:206` deja el cofre en 80.
- `src/world/mapData.ts:42-43`: exigir Bosque, Minas y Cumbres en `gate.alto_sello_ascent` (marcas de mecanismo ya existentes).
- `src/data/items.ts` / `contenido/objetos.json` / `src/data/recipes.ts`: hueco de equipo Nv 34–99 (§5) y Poción menor/astilla/antídoto (mejorar su efecto o su receta); no propongo nombres ni efectos nuevos.
- Pruebas sugeridas: `tools/pruebas/nivel.mjs`, `progreso.mjs`, `partida.mjs` y `equipos.mjs` para verificar niveles, 77 combates y duración de jefe.

## Findings
- `refuerza` ya duplica enemigos, pero ni así se llega a los niveles pedidos: jugando todo lo opcional una pasada da nivel 22 antes del Centinela (pide 28), 28 antes de Maren (pide 46) y 34 antes del Rey Ciego (pide 70); sin duplicar, 19/25/32/36. Subir exige repetir cientos de combates (20/91/251 T3).
- El daño de Sela escala con `potencia` (×17 a Nv 70, ×56 a Nv 99) y su vida sólo suma +7 por nivel; el daño enemigo no escala igual: un Errante al mismo nivel hace 14 (Nv 1) → 15 (20) → 13 (40) → 7 (60) → 4 (80, suelo).
- De los 6 estados, en Sela **Marcado y Tambaleo no tienen ningún efecto** (solo icono) y Celeridad nunca la aplica un enemigo; Quemadura daña 5 PV×aguante/s, Frío frena ×0,7 y Congelado inmoviliza. Antídoto quita Quemadura/Frío/Congelado; Astilla quita Marcado; Tambaleo no tiene objeto.
- Objetos: Polvo de cuarzo lo usan las 14 recetas; Catalizador 11; Núcleo 6; Perno 5. Poción menor es casi inútil al final (85 PV frente a 866 de vida); el limpiado de Marcado de la Astilla no sirve en Sela; la Casaca gastada (`armor.worn_coat`) no se obtiene por ningún lado.
- Equipo: armas hasta Nv objeto 30, accesorios hasta Nv 11, armaduras hasta Nv 33 y luego sólo la Regalia Nv 50 (que cae tras el Rey Ciego). No hay nada nuevo entre Nv 34 y 99.
- Propuesta: XP por enemigo `round(10+0,25·nivel²)`, subjefes 400, Centinela 1.000, Maren 2.500, secundarias 100; zonas hasta Cumbres 60–82 y Alto Sello 82–90; enemigos comunes a `nivelSela+1`, daño ×`1+0,02·(nivel−1)`, jefe final adaptativo 80–100.
- Con esa propuesta, 72 comunes + 3 subjefes + 2 custodios (77 combates, sin repetir) dan nivel 84 y 36.616 EXP; 3 enemigos más de Nv 82 llevan a 90. El jefe a Nv 84 tendría ~453.000 PV totales (~273 tajos normales), a calibrar con `partida.mjs` para los 4 minutos.
