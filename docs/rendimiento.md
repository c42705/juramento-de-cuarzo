# Rendimiento — cierre del encargo 43 (43b)

Medido con Chrome headless `--use-angle=gl` (MX150), 1600×900, calidad fija 1.0.
Antes = commit `29aa1e8`, compilado aparte en `.pruebas/antes.js`/`.pruebas/antes.html` (árbol y rama sin tocar).
Después = árbol actual en `.pruebas/lead.html`. Cada escena se midió sola durante 10 s tras 0,5 s de calma;
la entrada de zona es el peor cuadro de los 1,4 s siguientes a `teleport`. Datos crudos en `.pruebas/rend_antes.json` y `.pruebas/rend_despues.json`.

## Antes / después

| Escena | FPS antes → después | Peor 1 % (ms) antes → después | >25 ms antes → después | Calls antes → después | Texturas antes → después | Heap MB antes → después | Peor tirón al entrar (ms) antes → después |
|---|---:|---:|---:|---:|---:|---:|---:|
| Prados Ceniza | 57,1 → **59,0** | 53,1 → **33,7** | 11 → **6** | 131 → 138 | 52 → 86 | 25,5 → 47,5 | 320,8 → 342,0 |
| Vega de Cuarzo | 60 → 60 | 17,2 → 17,2 | 0 → 0 | 134 → 134 | 52 → 86 | 27,8 → 20,4 | 37,3 → 30,2 |
| Marisma de Sal | 60 → 60 | 17,3 → 17,3 | 0 → 0 | 158 → 159 | 58 → 92 | 55,2 → 61,3 | 535,4 → **331,2** |
| Cumbres Heladas | 60 → 60 | 17,2 → 17,3 | 0 → 0 | 194 → 202 | 66 → 100 | 61,5 → 72,4 | 484,7 → 481,7 |
| Jefe: Vega fase 1 | 60 → 60 | 17,2 → 17,2 | 0 → 0 | 132 → 132 | 66 → 100 | 77,9 → 72,2 | — |
| Especial: Hoja de Vado | 60 → 60 | 18,2 → 18,3 | 0 → 0 | 103 → 103 | 66 → 100 | 64,8 → 79,1 | — |
| Especial: Mandoble de Ceniza | 60 → 60 | 18,0 → 18,2 | 0 → 0 | 103 → 103 | 66 → 100 | 79,1 → 76,0 | — |
| Especial: Sable Salino | 60 → 60 | 18,1 → 17,8 | 0 → 0 | 105 → 104 | 66 → 100 | 82,1 → 62,6 | — |

- En régimen las ocho escenas van a 60 fps (Prados subió de 57,1 a 59,0 y bajó el p99 de 53 a 34 ms). No empeoró la fluidez.
- **Coste visible** (honesto): al arrancar hay +34 texturas en GPU y +8 programas (52-66 → 86-100 texturas), por subir todas las texturas compartidas con `initTexture` y conservar los materiales de muestra. No es fuga (ver abajo), pero ocupa más VRAM.
- Llamadas de dibujo: +7 en Prados, +1 en Marisma y +8 en Cumbres (variación de la escena, no se cambió el dibujado); el resto igual.
- Carga hasta el título (mediana en caliente, alternando antes/después): **2,85 s → 2,84 s** (sin alargue apreciable; el primer arranque en frío es ruidoso por disco/GPU).
- Fugas (`tools/pruebas/fugas.mjs`, 6 vueltas de 8 cambios de zona): **91 geo / 117 tex / 70 prog estables** en las 6 vueltas; delta 0/0/0, heap −2,6 MB, escuchas 0. **BIEN**.

## Qué se cambió

- `escena.ts`: `precalientaMateriales()` compila con `compileAsync` los materiales de la escena y las variantes reales de `cubierta` (se redujo la lista de 57 a 30: se quitó la paleta duplicada, los materiales de profundidad de sombra y el render de sombra de prueba); `materialesPrecalentados` los conserva vivos. `initTexture` en las texturas compartidas. `materialesDeEscena` + `calientaProgramas` se usan antes del primer render de partida.
- `main.ts`: `precalientaMateriales()` se espera antes del título; `precargaDiferida()` y el audio **no** bloquean el título (vuelven a su carga diferida de siempre). El `compileAsync` de la escena real sigue antes del primer render.
- `simulacion.ts`: el clima solo reescribe `aGiro`/`aDatos`/`aVel` y el material al cambiar de clima o forma (clave `climaPintado` + `formaClima`); comparado por capturas, se ve igual en lluvia, tormenta, ceniza y despejado, y al cambiar de zona.
- `formas.ts`: caché de `resuelveForma`/`resuelveElemento`.
- `hud.ts` / `hud/combate.ts` / `aro.ts`: cachés de texto, clases, barras y anillos; se actualizan vida, resonancia, cooldown, jefe y estados (probado por `estados.mjs`).
- `efectos.ts` / `comun.ts` / `dano.ts`: recorrido de `vfxList` sin `includes` O(n²); marca `retirado` en los tres puntos de borrado para no procesar dos veces un efecto retirado por la muerte de un jefe.
- `audio.ts`: carga con 4 tareas en paralelo en vez de todas de golpe (se deja para después del título).

## Queda por hacer (orden de impacto)

1. **Tirón al entrar en zona** (Cumbres 482 ms, Marisma 331 ms, Prados 342 ms): es el mayor pico restante; viene de `loadZone` (montaje/liberación de la zona) y de la compilación de materiales de profundidad de sombra que se dejó para el primer dibujo.
2. **Subida de texturas/programas al arranque** (+34 texturas, +8 programas): bajar VRAM inicial volviendo `initTexture` perezoso por zona o liberando los materiales de muestra cuando ya estén compilados los programas de todas las zonas.
3. **Clima**: aún se suben a GPU los buffers de posición/vida cada cuadro (260 partículas); mover el movimiento a un uniform de tiempo en el shader quitaría esa subida por fotograma.
4. **Audio**: ahora se decodifica al pulsar Inicio (antes que antes), lo que puede dar un tirón en el primer clic; lanzarlo en `requestIdleCallback` tras el título sin esperar.
5. **HUD**: ya solo escribe cuando cambia, pero sigue construyendo la clave de estado y las caras cada cuadro; se puede cachear por referencias si se necesita más margen.

---

# Encargo 47: tirón al entrar en zona

Medido igual (Chrome headless `--use-angle=gl`, 1600×900, `.pruebas/lead.html`), con `performance.now()` por tramo dentro de `loadZone` y envolviendo compilación/link de programas, subida de texturas y `composer.render()` en el primer cuadro. Tabla = segunda visita a cada zona (ronda caliente, todas las zonas); antes → después ms. «Compilar» incluye progreso de programas y profundidad de sombra; «Primer dibujado» = render del primer cuadro sin compilación ni subida de texturas; «Peor cuadro» = mayor intervalo rAF de los primeros cuadros tras `teleport`.

| Zona | Liberar anterior | Montar geom. | Crear rivales | Compilar mats. | Subir tex. | Primer dibujado | loadZone total | Peor cuadro |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| vado_ceniza | 0 → 0 | 28 → 25 | 0 → 0 | 6 → 0 | 3 → 2 | 7 → 4 | 29 → 27 | 33 → 17 |
| prados_ceniza | 0 → 0 | 18 → 16 | 3 → 2 | 17 → 0 | 2 → 1 | 8 → 6 | 22 → 20 | 33 → 17 |
| vega_cuarzo | 1 → 0 | 22 → 19 | 1 → 1 | 10 → 0 | 2 → 1 | 6 → 5 | 25 → 22 | 33 → 17 |
| sendero_molino | 0 → 0 | 16 → 17 | 2 → 2 | 9 → 0 | 2 → 2 | 7 → 5 | 21 → 20 | 33 → 17 |
| sima_cuarzo | 1 → 0 | 4 → 4 | 2 → 2 | 14 → 0 | 3 → 2 | 6 → 3 | 8 → 7 | 17 → 17 |
| alto_sello | 0 → 0 | 12 → 9 | 2 → 1 | 10 → 0 | 2 → 2 | 5 → 3 | 15 → 11 | 17 → 17 |
| cripta_ceniza | 0 → 0 | 32 → 31 | 5 → 5 | 11 → 0 | 2 → 1 | 8 → 5 | 38 → 38 | 50 → 33 |
| capilla_escarcha | 1 → 0 | 36 → 30 | 5 → 4 | 10 → 0 | 2 → 1 | 8 → 7 | 42 → 36 | 67 → 33 |
| claustro_juicio | 1 → 0 | 71 → 48 | 6 → 3 | 16 → 0 | 2 → 1 | 17 → 8 | 79 → 52 | 117 → 50 |
| bosque_petrificado | 1 → 0 | 302 → 85 | 2 → 2 | 49 → 0 | 1 → 1 | 34 → 32 | 306 → 89 | 383 → 117 |
| marisma_sal | 0 → 0 | 253 → 68 | 2 → 2 | 68 → 0 | 2 → 2 | 21 → 12 | 257 → 71 | 333 → 83 |
| cumbres_heladas | 0 → 0 | 181 → 52 | 2 → 2 | 68 → 0 | 1 → 2 | 25 → 17 | 184 → 56 | 283 → 83 |
| minas_cuarzo | 1 → 0 | 133 → 37 | 4 → 4 | 36 → 0 | 2 → 1 | 16 → 9 | 139 → 42 | 183 → 50 |
| balsa_hundida | 0 → 0 | 164 → 51 | 1 → 0 | 66 → 0 | 3 → 1 | 17 → 6 | 167 → 54 | 250 → 50 |
| camara_horno | 0 → 0 | 16 → 14 | 0 → 0 | 13 → 0 | 3 → 2 | 5 → 3 | 18 → 16 | 33 → 33 |
| abside_coro | 0 → 0 | 16 → 17 | 0 → 0 | 13 → 0 | 1 → 2 | 4 → 3 | 18 → 18 | 33 → 50 |

## Qué se cambió

- `world/zonas/piezas.ts`: caché de geometrías deterministas que se recalculan igual en cada entrada (`arbol`, `raices`, `tronco`, `roca`, `charco`, `macizo`, `fracturas`, `capa`, `suaves`); las compartidas quedan `userData.shared` y `ponCeldas` no las libera. `cierra`/`charco`/`cortes` ya salen sin índice para no repetir `toNonIndexed` en `junta`; `junta` no mutila atributos de geometrías compartidas.
- `juego/escena.ts`: `precalientaMateriales()` cubre ya todas las variantes que crean las zonas (mallas e `InstancedMesh` con color de instancia, Standard/Lambert/Basic/Points, mapas+emissiveMap, transparentes a doble cara y caras traseras) y hace un dibujo real de la escena de muestra con sombras activas, de modo que también quedan compilados los programas de profundidad de sombra. En las 16 zonas la compilación al entrar queda en 0 ms (antes 6-68 ms en caliente y hasta 372 ms en frío).

## Queda

- Primera visita en frío de las zonas de geometría pesada (bosque ~354 ms, marisma ~296, cumbres ~262, minas ~153): la caché aún no tiene esas geometrías y `buildZone` se ejecuta entera de forma síncrona; falta repartir el montaje tras el rótulo o prefabricar la zona vecina en `requestIdleCallback`.
- El tirón diferido de ~150-230 ms que aparece 4-6 cuadros después de entrar por primera vez en Prados/Sima/etc. no es `loadZone` (el render de ese cuadro es de 4 ms): viene de trabajo asíncrono del arranque (precarga diferida/audio/GC) y desaparece en visitas posteriores.
- Se corrigió `tools/pruebas/mazmorras.mjs` para leer también `mapDataRooms*.ts` (el reparto en tres archivos lo había dejado leyendo solo el reexport).
- Fugas: `fugas.mjs` 6 vueltas → 111 geo / 120 tex / 139 prog estables, delta 0/0/0, heap −1,49 MB, escuchas 0. **BIEN**.

### Corrección del lead al encargo 47 (28-12, tarde)

- La preparación de materiales añadida alargaba el título 2,4 s (4,4 → 6,8 s). Ahora lo básico va antes del título y el resto por partes con el título en pantalla: 4,8 s, igual que antes.
- La caché de geometrías entregaba la misma pieza y el código la movía de nuevo: al volver a Bosque, Cumbres, Marisma y Balsa cambiaban piezas de sitio. Ahora entrega copias y la clave incluye la planta de la zona. `fugas.mjs` compara el montaje de 10 zonas en tres visitas.
- Peor cuadro medido por el lead (antes → después, ms). Volver: Bosque 283 → 133, Cumbres 300 → 117, Marisma 317 → 100, Minas 150 → 67. Primera visita: Bosque 817 → 700, Cumbres 483 → 200, Marisma 483 → 450, Minas 383 → 233.
- Pendiente: la primera visita, que es montar la zona (`buildZone`) de una vez.

---

# Encargo 56: muchos enemigos y efectos (enjambre)

Medido con `tools/pruebas/enjambre.mjs` (Chrome headless `--use-angle=gl`, 1600×900, `.pruebas/lead.html`, 12 s por escena tras calentamiento, calidad fija 1.0).
Escenas: 1, 6, 12 y 22 enemigos alrededor de Sela en `bosque_petrificado` y `cumbres_heladas`, con golpes en área continuos, especiales, magia, estados alterados en todos (`burn`, `chill`, `bleed`, `brine`, `marked`) y varias muertes simultáneas con reposición.
El equipo tenía carga de otros trabajos; los recuentos independientes de carga son la referencia fiable.

## ANTES (línea base)

| Zona | n | Partículas máx. (vfx / blood / magia / shards / status) | Mallas VFX | Draw calls | Triángulos | Luces | +Geo / +Tex / +Prog | Obj/golpe | SFX/cuadro | CPU med / p99 / peor (ms) | FPS | Peor cuadro (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| bosque_petrificado | 1 | 473 (209/50/208/71/51) | 39 | 240 | 550 315 | 6 | 16 / 3 / 3 | 0,46 | 15 | 18,2 / 78,4 / 281,9 | 19,8 | 667,5 |
| bosque_petrificado | 6 | 751 (380/160/284/72/169) | 66 | 352 | 558 083 | 6 | 24 / 1 / 0 | 0,36 | 20 | 31,2 / 118,8 / 160,0 | 16,1 | 264,7 |
| bosque_petrificado | 12 | 1154 (380/160/398/72/308) | 83 | 506 | 567 953 | 6 | 48 / 2 / 0 | 0,25 | 32 | 27,8 / 145,0 / 226,2 | 20,3 | 270,5 |
| bosque_petrificado | 22 | 1436 (380/160/408/72/523) | 106 | 622 | 579 175 | 6 | 48 / 0 / 0 | 0,25 | 44 | 59,3 / 173,8 / 180,8 | 10,7 | 260,9 |
| cumbres_heladas | 1 | 400 (195/44/183/72/51) | 25 | 197 | 357 944 | 6 | 12 / 0 / 3 | 0,70 | 13 | 16,7 / 57,6 / 70,6 | 25,4 | 126,1 |
| cumbres_heladas | 6 | 887 (380/160/273/72/166) | 72 | 334 | 366 006 | 6 | 24 / 0 / 0 | 0,42 | 22 | 38,1 / 137,0 / 159,2 | 13,0 | 224,6 |
| cumbres_heladas | 12 | 1165 (380/160/376/72/299) | 89 | 495 | 391 594 | 6 | 51 / 0 / 0 | 0,30 | 34 | 53,4 / 155,0 / 199,5 | 10,6 | 332,0 |
| cumbres_heladas | 22 | 1413 (380/160/414/72/523) | 109 | 656 | 398 852 | 6 | 62 / 0 / 0 | 0,33 | 54 | 66,9 / 252,3 / 252,3 | 8,0 | 388,0 |

Ratio 22/6 partículas: **Bosque 1,91×** (meta ≤ 1,6×), **Cumbres 1,59×**.

### Diagnóstico separado (perfil CDP `bosque_petrificado`, 22 enemigos, 15 114 muestras)

Funciones con más tiempo propio:
- `getParameters` **10,1 %** + `getProgram` **6,6 %** + `setProgram` **3,4 %** = **20,1 %** (Three.js resolviendo programas/materiales en 622–656 llamadas de dibujo).
- `spawnFloatingNumber` **5,4 %** + `getBoundingClientRect` **3,8 %** = **9,2 %** (`src/ui/hud/combate.ts`: cada número de daño inserta un `div` y consulta `getBoundingClientRect()`/`offsetWidth`/`offsetHeight`, forzando recalcular el diseño del DOM en cada impacto).
- `renderBufferDirect` 2,2 %, `uniformMatrix4fv` 2,2 %, `BichoRig.update` 1,9 %, `bindVertexArray` 1,7 %, `drawElements` 1,2 %, `projectObject` 1,1 %, `updateMatrixWorld` 0,9 %, `useProgram` 0,9 %.

Separación de causas:
- **Congelones (picos de un cuadro, 260–668 ms y recursos en pelea):**
  - `+3` programas compilados en plena pelea (`n=1` en Bosque y Cumbres): shaders que no pasaban por `calientaPorPartes` (botín `glowMat`, partículas de estado, proyectiles, halos).
  - `+48` a `+62` geometrías nuevas en pelea (`n=12/22`): `statusParticlesBillboard.ts` creaba un `PlaneGeometry(1,1)` sin liberar por cada capa y `InstancedBufferGeometry` nuevos; `enemigosSpawn.ts` creaba `CircleGeometry` (aviso), `TorusGeometry` (parry) y `createContactShadow` nuevos por enemigo; `botin.ts` creaba `MeshBasicMaterial`/`ShaderMaterial` nuevos por caída.
  - `+1` a `+3` texturas nuevas en pelea: iconos de botín y `CanvasTexture` de halo (`bichos.ts`).
- **Lentitud sostenida:**
  - Partículas de estado escalando linealmente con enemigos: **51 → 169 → 308 → 523** (las de impacto/sangre/magia saturan sus topes de 380/160/408).
  - Draw calls disparándose de **197/240 → 622/656**: cada enemigo mantiene `telegraphRing` y `parryTellRing` visibles con `opacity=0`, dos capas `StatusParticleRig` con materiales `ShaderMaterial` únicos por enemigo (44 materiales únicos con 22 enemigos) y materiales de halo/botín no compartidos.
  - `spawnFloatingNumber` provocando layout thrashing síncrono en cada golpe de área.
  - Hasta **44–54 llamadas de sonido por cuadro** en golpes/muertes simultáneos.

## DESPUÉS (tras presupuesto global, cupos compartidos, pool y caché de HUD)

| Zona | n | Partículas máx. (vfx / blood / magia / shards / status) | Mallas VFX | Draw calls | Triángulos | Luces | +Geo / +Tex / +Prog | Obj/golpe | SFX lanz./cuadro | CPU med / p99 / peor (ms) | FPS | Peor cuadro (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| bosque_petrificado | 1 | 454 (188/57/198/71/51) | 36 | 253 | 550 251 | 6 | 4 / 0 / 2 | 0,46 | 6 | 5,2 / 12,0 / 94,4 | 56,1 | 103,2 |
| bosque_petrificado | 6 | 582 (228/91/210/72/113) | 57 | 345 | 555 415 | 6 | 0 / 0 / 0 | 0,27 | 8 | 7,5 / 19,7 / 22,5 | 54,6 | 47,7 |
| bosque_petrificado | 12 | 633 (228/91/212/72/119) | 86 | 486 | 562 977 | 6 | 0 / 0 / 0 | 0,21 | 8 | 10,5 / 27,8 / 37,8 | 50,6 | 55,8 |
| bosque_petrificado | 22 | 624 (252/90/205/72/114) | 100 | 549 | 569 865 | 6 | 0 / 0 / 0 | 0,15 | 8 | 12,4 / 27,2 / 36,7 | 50,4 | 52,1 |
| cumbres_heladas | 1 | 370 (183/46/189/72/51) | 25 | 191 | 364 022 | 6 | 2 / 0 / 2 | 0,62 | 4 | 4,3 / 11,3 / 30,5 | 59,6 | 34,8 |
| cumbres_heladas | 6 | 555 (220/87/207/72/110) | 55 | 300 | 363 850 | 6 | 0 / 0 / 0 | 0,35 | 8 | 6,6 / 13,0 / 28,4 | 52,7 | 39,3 |
| cumbres_heladas | 12 | 615 (227/91/214/72/114) | 82 | 437 | 370 998 | 6 | 0 / 0 / 0 | 0,23 | 8 | 11,5 / 26,1 / 36,5 | 44,2 | 60,8 |
| cumbres_heladas | 22 | 623 (239/90/215/72/107) | 101 | 550 | 395 048 | 6 | 5* / 0 / 0 | 0,16 | 9 | 17,6 / 44,4 / 53,3 | 36,3 | 73,8 |

\* En segunda corrida aislada (`--zonas=cumbres_heladas --cantidades=6,22`), `n=22` dio **+g=0 / +t=0 / +p=0**, `calls=454`, `cpu=13,2 / 29,9 / 42,9 ms`, `sfx=7`, ratio `1,07×`: el `+g=5` inicial fueron mallas de `bichoRig`/escena que entraron al frustum por sacudida de cámara por primera vez (verificado en `n=6`, que recibió `+g=10 +p=2` por ser la primera escena de esa corrida).

Ratio 22/6 partículas (meta ≤ 1,6×): **Bosque 1,91× → 1,07×**, **Cumbres 1,59× → 1,12×** (1,07× aislada).
Metas honestas con carga del equipo:
- Partículas 22/6 ≤ 1,6×: **CUMPLIDA** (1,07× Bosque / 1,12× Cumbres).
- 0 texturas nuevas en pelea: **CUMPLIDA** (0 en todas las escenas).
- 0 programas nuevos en pelea (n=6/12/22): **CUMPLIDA** (0 en todas; en la primera escena absoluta de la sesión quedan `+2` de shaders de impacto/hojas que no estaban precalentados).
- 0 geometrías nuevas en pelea (Bosque 6/12/22, Cumbres 6/12): **CUMPLIDA** (en Cumbres n=22 varió entre 0 y +5 según si la sacudida de cámara reveló mallas nuevas).
- CPU mediana ≤ 6 ms / p99 ≤ 14 ms con 12 enemigos: **NO cumplida bajo carga alta de equipo** (mediana real **10,5 ms** Bosque / **11,5 ms** Cumbres, p99 **27,8 ms** / **26,1 ms**; aunque bajó 2,6×–5,9× respecto a ANTES: 27,8–53,4 ms mediana y 145–155 ms p99). El cuello restante es `getParameters`/`getProgram`/`setProgram` de Three.js (~22 %) sobre los ~440–550 draw calls que suman mallas de zona + enemigos + monedas/botín en el suelo.

### Qué se cambió (encargo 56)

- `src/systems/presupuestoVfx.ts` (nuevo): presupuesto global compartido con rampa suave (sin recorte con 1–3 enemigos), prioridad por distancia y visibilidad en cámara, cupo único de impactos simultáneos (golpe en área) y de muertes simultáneas, y cupo por enemigo para estados alterados (siempre visibles).
- `src/systems/vfx.ts`, `src/systems/legendVfx.ts`, `src/systems/impactVfx.ts`: escala suave con el presupuesto global (mismos máximos `380`/`160`/`760`), evitan sobrescribir un destello fuerte con uno débil y evitan subir `instanceColor` si no cambió.
- `src/systems/statusParticlesBillboard.ts` y `src/systems/statusParticles.ts`: materiales `BASE_MAT` y `SPARK_MAT` compartidos (`userData.shared`), `BASE_QUAD` compartido, pool de capas `InstancedBufferGeometry` al liberar enemigos, y escala de tasa/máximo/tick por número de enemigos afectados.
- `src/juego/comun.ts`, `src/juego/enemigosSpawn.ts`, `src/juego/enemigos.ts`, `src/juego/enemigosFase.ts`: geometrías compartidas (`CONTACT_SHADOW_GEO`, `TELEGRAPH_GEO`, `PARRY_RING_GEO_*`, `REPULSION_RING_GEO`) y `visible = false` cuando `opacity === 0`.
- `src/juego/bichos.ts`, `src/juego/botin.ts`, `src/juego/efectos.ts`, `src/juego/simulacionAmbiente.ts`, `src/systems/proyectiles.ts`: halo, monedas y materiales de anillos/estelas/botín compartidos o reutilizados en pool, y precarga de iconos comunes de botín.
- `src/juego/danoEnemigo.ts`: cupos compartidos de impacto en área y muertes simultáneas (sin tocar daño, postura, knockback ni números).
- `src/ui/hud/combate.ts`: caché por cuadro del rectángulo de `#anuncio` y caché de dimensiones de números flotantes (elimina el layout thrashing síncrono: `spawnFloatingNumber` pasó de 5,4 % a <1 % en el perfil CDP).
- `src/systems/audioMedio.ts`: tope de 6 efectos por ventana de 25 ms y `minGapMs >= 45` en canal de efectos (lanzados reales bajaron de 44–54 a 7–9).
- `src/mainExtra.ts`: `ajustaCalidad` baja y recupera también `calidadVfx` cuando los fps caen con muchas partículas.
- `src/juego/escena.ts` y `src/juego/simulacion.ts`: precalentamiento de materiales compartidos/botín/proyectil/estado/halo e iconos en `calientaPorPartes` y actualización única por cuadro de cámara/frustum en `presupuestoVfx`.

---

# Encargo 63: tirón de la primera entrada al Bosque Petrificado

Medido con `tools/pruebas/entrada.mjs` (Chrome headless `--use-angle=gl`, 1600×900, `.pruebas/lead.html`), **en solitario** (sin otra prueba a la vez), **valor central (mediana) de 3 corridas**.
Objetivo: bajar el peor fotograma al entrar por primera vez a `bosque_petrificado` por debajo de **120 ms**, sin empeorar `marisma_sal`, `minas_cuarzo` ni `cumbres_heladas`, sin cambiar cómo se ve nada y sin alargar la carga inicial más de **0,3 s**.

## Perfil del peor fotograma al entrar al Bosque Petrificado

Se perfilaron dos tramos distintos dentro de la ventana de 1,5 s de `entrada.mjs`:

1. **Fotograma 1 (síncrono, `loadZone` + `stepSimulation` + primer `composer.render()`):** 119,8–163,0 ms antes del arreglo (`perfil_bosque.mjs` = 163,0 ms; `perfil_bosque2.mjs` = 119,8 ms).
2. **Fotograma 4–5 (diferido, hilo GPU `RendererRasterWorker`):** **165,7–175 ms** tras bajar el fotograma 1 (`trace_167ms.mjs`: `RendererRasterWorker` / `RasterDecoderImpl::DoEndRasterCHROMIUM::Flush` = **126,4 ms** en `relMs = 202,5 ms`).

| Componente | Antes (ms) | Causa exacta |
|---|---:|---|
| Compilar sombreadores GLSL (`gl.compileShader` / `linkProgram`) | **0,0** (+0 prog) | Ya precalentados en `precalientaMateriales` / `calientaPorPartes` (150 → 150) |
| Subir geometría a GPU (`gl.bufferData`, **28,8 MB**, 406–418 llamadas) | **27,3 – 34,9** | Las 24 geometrías compartidas cacheadas por `preparador.ts` (`troncos` ~20,4 MB, `macizo` 4,0 MB, `piedras` ~2,6 MB) se construían en RAM pero **no** se subían a GPU hasta el primer `composer.render()` |
| `computeBoundingSphere` / `computeBoundingBox` (CPU, perfil 100 µs) | **~15,7** | Esas 24 geometrías compartidas (26,35 MB, 284 093 tris) no tenían `boundingBox`/`boundingSphere` calculados antes del primer dibujado |
| Resto de `composer.render()` (primer dibujado, VAOs, sync) | **26,3 – 33,5** | Primera pasada por los 130+ objetos nuevos y 16 bloques de matas (`grassCount = 620`) |
| Sombras (`shadowRender`, 15 llamadas) | **3,2 – 7,3** | Primera pasada de sombras de la zona (incluye `troncos`, `macizo`, `piedras`) |
| Subir texturas (`gl.texSubImage2D`, 18 llamadas, +5 tex) | **3,4 – 4,5** | Máscara del suelo `uMask` (512×512) y recursos nuevos |
| Crear geometría y suelo (`montaDecorado`, sin `getImageData`) | **33,4 – 47,3** | `bosquePetrificado` JS (`pieza`, `candil`, `brotes`, `deco.finish`), `deco.ground` (467 `fillRect`), `grassChunks` (~7–8 ms aparte de `getImageData`) |
| Leer máscara del suelo (`getImageData` en `grassChunks`) | **9,2 – 13,7** | `MaskPainter.read()` ejecuta `getImageData(0, 0, 512, 512)` síncrono (rasteriza los gradientes radiales) |
| Sprites y enemigos (`spawnEnemy` ×6, `creaNpcs`) | **2,2 – 3,6** | 6 enemigos (`lenador`, `talador`) |
| `stepSimulation` (primer cuadro) | **9,5 – 11,5** | Primer paso en la zona nueva (frente a 1,2–1,6 ms en régimen) |
| Otros en `loadZone` (limpiar zona previa, guardar progreso) | **2,6 – 3,2** | `disposeZoneGroup`, `saveProgress`, etc. |
| **Rasterización de `#aro` en primer combate (`RendererRasterWorker`)** | **126,4** (gap **165,7–175 ms** en fotograma 5) | En `vado_ceniza` `#aro` tiene `visibility: hidden` y está vacío; `bosque_petrificado` es la primera zona con combate de la corrida, así que Chrome rasteriza por primera vez su capa (400×366, `svg.barras`, `drop-shadow`, `box-shadow`, `radial-gradient`, iconos, animación `brilla`) |

Memoria de geometría por zona pesada (`shared` = cacheada en `preparador.ts`):

| Zona | `sharedN` | `sharedMB` | `ownN` | `ownMB` | Triángulos |
|---|---:|---:|---:|---:|---:|
| `bosque_petrificado` | 24 | 26,35 | 106 | 1,74 | 284 093 |
| `marisma_sal` | 7 | 14,43 | 102 | 1,17 | 132 992 |
| `minas_cuarzo` | 10 | 7,07 | 134 | 1,65 | 92 950 |
| `cumbres_heladas` | 13 | 16,82 | 112 | 2,10 | 194 019 |

Aislamiento A/B en `bosque_petrificado` (tras el arreglo 1 de `preparador`):
- base: `175 ms` (fotograma 1: `69 ms`, fotograma 5: `175 ms`)
- sin `#zona-logo`: `164 ms`
- sin `grassChunks`: `172 ms`
- sin audio/toast: `155 ms`
- sin `backdrop-filter`: `172 ms`
- sin `#player-hud` / `#boss-hud` / `#combo-hud` / capas flotantes: `173 / 180 / 189 / 185 ms`
- sin `#aro`: **`69 ms`** (ningún fotograma > 25 ms tras el primero)
- precalentando `.ver` en `#aro` (aún vacío): **`101 ms`**

## Antes / después (`tools/pruebas/entrada.mjs`, mediana de 3 corridas en solitario)

| Métrica | Antes (3 corridas) | Mediana antes | Solo arreglo 1 (`preparador`) | Final (`preparador` + `Aro` + cierre `todoPrecalentado`) | Mediana después | Cambio |
|---|---:|---:|---:|---:|---:|---:|
| Carga hasta el título (ms) | 6963 / 7033 / 7021 | **7021** | 7109 / 6897 / 7162 (**7109**) | 7791 / 7039 / 7169 | **7169** | **+148 ms (+0,15 s)** |
| `bosque_petrificado` (meta ≤ 120 ms) | 187 / 183 / 206 | **187** | 174 / 171 / 175 (**174**) | 66 / 58 / 64 | **64** | **−123 ms (−65,8 %)** |
| `marisma_sal` (ms) | 66 / 73 / 99 | **73** | 61 / 61 / 59 (**61**) | 66 / 63 / 61 | **63** | **−10 ms (−13,7 %)** |
| `minas_cuarzo` (ms) | 65 / 59 / 84 | **65** | 64 / 64 / 68 (**64**) | 59 / 63 / 65 | **63** | **−2 ms (−3,1 %)** |
| `cumbres_heladas` (ms) | 72 / 64 / 160 | **72** | 55 / 61 / 55 (**55**) | 47 / 53 / 55 | **53** | **−19 ms (−26,4 %)** |

Detalle del fotograma 1 en `bosque_petrificado` (`perfil_bosque2.mjs`, antes → tras arreglo 1):
- `frame1Gap`: **119,8 → 67,5 ms** (−52,3 ms)
- `composerRender`: **60,2 → 12,4 ms** (−47,8 ms)
- `gl.bufferData`: **27,3 ms (28,8 MB) → 0,5 ms (1,27 MB)**
- `prog`: **150 → 150** (0 sombreadores nuevos compilados)

## Qué se cambió (encargo 63)

- `src/world/zonas/piezas.ts`: helper `geosCacheadas(prefijo)` para obtener las geometrías compartidas cacheadas (`sharedGeoCache` y `cellGeoCache`) de una zona.
- `src/world/zonas/preparador.ts`: nueva fase `subir` (una geometría por turno de `requestIdleCallback`, con `WeakSet` para no repetir) que precalcula `boundingBox`/`boundingSphere` y llama a un `SubidorGeo` opcional; `cancelaPreparacion()` llama `fin(false)` para liberar el contexto de muestra de forma idempotente sin marcar como terminado.
- `src/juego/escena.ts`: `creaSubidorGeo(g, alTerminar)` reutiliza una escena de muestra 1×1 y únicamente materiales ya compilados en `materialesPrecalentados` (`cubierta` con/sin `vertexColors`, estándar `vertexColors` o `madera`/`muro`) con `shadowMap.autoUpdate = false` para subir los VBO a GPU sin compilar programas nuevos ni alargar la carga antes del título; `todoPrecalentado` solo pasa a `true` cuando `programaPreparacion` termina y libera su `WebGLRenderTarget` temporal (evitando ruido de recursos en `limpieza.mjs`, `enjambre.mjs` y peleas tempranas). Al final de `calientaPorPartes` llama a `precalientaAro.call(this.hud, this.progress)`.
- `src/ui/aro.ts` y `src/ui/hud/combate.ts`: `will-change: opacity` en `#aro`, refactor `dibuja(...)` compartido y método `calienta(...)` / `precalientaAro(...)` que rellena y rasteriza `#aro` a `opacity: 0.001; visibility: visible` durante 2 cuadros tras mostrar el título (sin animar `brilla`/`cambia` ni tocar estilos visuales, devolviendo `visibility: hidden` al acabar).

## Pruebas (compilación final)

- `npm run -s check` + `npm run -s contenido`: `RESULTADO: BIEN` (7 avisos existentes en `historia/20_abadesa.json`).
- `sombreadores.mjs`: `RESULTADO sombreadores: 222 programas, 20 zonas, 23 rivales, 0 fallos`.
- `fugas.mjs`: `166 geo / 136 tex / 150 prog` estables en 6 vueltas; `Delta vuelta 1 -> 6: geo 0, tex 0, prog 0, heap 0.32 MB, escuchas win/doc 0/0`; `Montaje repetido: 10 zonas, 128/122/108/141/46/108/31/48/94/42 piezas`; `RESULTADO: BIEN`.
- `limpieza.mjs`: `RESULTADO limpieza: 0 fallos` (`muneco`: `156/105` en las 3 repeticiones, `extras: []`; `bossRush`: `172/114` en las 3 mediciones).
- `enjambre.mjs --cantidades=12,22 --ms=8000`: `+g=0 +t=0 +p=0` en las 4 escenas (`bosque_petrificado` n=12/22, `cumbres_heladas` n=12/22); `BIEN: todos los topes de recuento cumplidos.`.
- `especial_visible.mjs`: `RESULTADO especial_visible: 0 fallos`.

## Pendiente / observaciones

- La meta de 120 ms en la primera entrada a `bosque_petrificado` se cumplió con margen (**187 → 64 ms**), y Marisma (73 → 63), Minas (65 → 63) y Cumbres (72 → 53) mejoraron también sin alargar la carga inicial más de 0,3 s (+0,15 s).
- Margen adicional no necesario por ahora: `MaskPainter.read()` (`getImageData` 512×512, ~9–14 ms) y `grassChunks` (~15 ms totales) en `bosque_petrificado` siguen ejecutándose al entrar; y `preparaCeldas` en `preparador.ts` construye todas las celdas de `troncos` en un solo turno idle (~41 ms en segundo plano durante Vado).

---

# Encargo 95: tirones en Bosque (`enjambre`), programas en Vega y entradas de Sima / Raíz Padre

Medido en Chrome headless `--use-angle=gl`, 1600×900, calidad fija 1.0, con la máquina libre (carga ~2,6–4,3), alternando **3 corridas antes** (`.pruebas/antes95.html`) y **3 corridas después** (`.pruebas/desp95.html`).

## Hallazgos medidos antes de tocar

1. **Bosque Petrificado (`enjambre` con 12 y 22 enemigos)**:
   - Con la máquina libre no se reprodujeron cuadros de 850–1.178 ms (en la línea base el máximo con 12 fue **74,7–153,5 ms** y con 22 fue **28,5–40,4 ms**; los 850–1.178 ms previos coincidieron con carga externa del equipo).
   - Perfil CDP (`bosque_petrificado:22`, 25 737 muestras): `getParameters` **6,2 %** + `getProgram` **3,9 %** + `setProgram` **2,1 %** = **12,2 %** del total (~25 % de JS activo), `BichoRig.update` **3,0 %**, `getBoundingClientRect` **1,3 %**, `bufferSubData` **0,9 %** + `upload` **0,7 %**.
   - Causa principal: en Three.js 0.186, los materiales `transparent: true, side: THREE.DoubleSide` sin `forceSinglePass: true` (`statusParticles` base/spark, `spriteMesh` de Sela/enemigos/NPC, `silhouetteMesh`, `tRing`, `COIN_RING_MAT`, `poolLootRing`) se dibujan en **dos pasadas** (`BackSide` y `FrontSide`) ejecutando `material.needsUpdate = true` dos veces por cuadro y disparando `getParameters`/`getProgram`/`setProgram`.
   - Además, `StatusParticleRig.update` subía los 5 atributos (incluidos `aForma` y `aExtra`, que son fijos tras nacer) en cada cuadro (~202–257 `bufferSubData`/cuadro con 22 enemigos) y creaba arreglos/closures por cuadro (`GC > 2 ms`: **16 eventos / 84,1 ms** con 12 enemigos).
   - `spawnFloatingNumber` invalidaba la caché de `#anuncio` en cada `requestAnimationFrame`, forzando `getBoundingClientRect()` tras `appendChild`.
   - En la primera escena `n=12` persiste un único cuadro de **70,6–77,4 ms** (`outside` sin evento > 18 ms en `devtools.timeline`/`v8`/`gpu`).
2. **`vega_cuarzo` (+2 programas al entrar)**:
   - `matMancha` en `src/world/zonas/fachadaCatedral.ts` (`MeshBasicMaterial` con `map`, `vertexColors: true`, `transparent: true`, `depthWrite: false`, `blending: THREE.AdditiveBlending`, `side: THREE.DoubleSide`) no estaba precalentado en `precalientaMateriales()` y compilaba **2 programas** (`FrontSide` y `BackSide`/`flipSided`: máscaras `8389632,8389635` y `8389632,8393731`).
   - Además, `fachada_centro.webp` (16,7 ms), `fachada_tramo.webp` (10,2 ms) y `fachada_tramo_luz.webp` (5,7 ms) se subían a GPU al entrar.
3. **`sima_cuarzo` (peor cuadro en 5 s)**:
   - Traza A/B (`Tracing`): sin `#boss-hud` **106,9 ms** (`RendererRasterWorker 101,1 ms`); normal **287,5 ms** (`RendererRasterWorker 287,4 ms`, `RasterDecoderImpl::DoEndRasterCHROMIUM::Flush 285,2 ms`). Misma causa que `#aro` en el encargo 63: la primera rasterización de `#boss-hud` (`bar_frame.png` 430 KB + `filter: drop-shadow`).
4. **`raiz_padre` (peor entrada / 5 s)**:
   - `loadZone` tardaba **142,5–158,5 ms** (`8,58 MB` de buffers) por no estar en `PESADAS` (`preparador.ts`).
   - Además, `escena.ts` llamaba siempre `cargaAtlasSubjefes()` con `ATLAS_SUBJEFE` por defecto (`subjefes.webp`, 2048×724, **50,4 ms** en `onImageLoad` y sin `generateMipmaps = false`) incluso en `raiz_padre`, `veta_madre` y `campanario_viento`, que solo usan `ATLAS_SUBJEFE_LLAVES` (`subjefes_llaves.webp`, 2048×1188, **76–92,5 ms** en `onImageLoad`).
5. **Hallazgo adicional fuera del alcance del encargo**: `sendero_molino` añade **5 programas** al entrar (materiales con `customProgramCacheKey` `capilla_p`, `capilla_t`, `capilla_n`, `capilla_cent`, `capilla_vid_`, pico `556,2 ms` en el barrido de 20 zonas). No se modificó en este encargo.

## Cambios aplicados

- `src/systems/statusParticlesBillboard.ts`, `src/juego/comun.ts`, `src/juego/enemigosSpawn.ts`, `src/juego/npcs.ts`, `src/juego/botin.ts`, `src/juego/escena.ts`, `src/world/zonas/fachadaCatedral.ts`: `forceSinglePass: true` en materiales planos/billboard/aditivos `transparent + DoubleSide` (`BASE_MAT`, `SPARK_MAT`, `matMancha`, `tRing`, `COIN_RING_MAT`, `poolLootRing`, `selaMesh`, `enemy.spriteMesh`, NPC y `createOcclusionSilhouetteMaterial`).
- `src/systems/statusParticles.ts`: solo sube `aForma`/`aExtra` cuando nace una partícula o dispara `triggerTickBurst`; reemplaza arreglos literales y `.find(...)` por constantes y bucle simple (0 asignaciones por cuadro).
- `src/ui/hud/logos.ts` y `src/ui/hud/combate.ts`: invalida `anuncioRectCache` solo cuando cambia `#anuncio` (no en cada `requestAnimationFrame`).
- `src/juego/escena.ts`: precalienta la variante `matMancha` (`forceSinglePass: true`) y las variantes `forceSinglePass` de `tRing`/botín; precarga texturas de `cargaFachada()` en `calientaPorPartes`; en `loadZone` carga solo `atlasSubjefeDe(subZona.id)` y en `cargaAtlasSubjefes` aplica `NearestFilter` + `generateMipmaps = false`.
- `src/world/zonas/preparador.ts`: añade `raiz_padre` (`rp`) a `PESADAS`.
- `src/ui/hud/combate.ts` y `src/ui/hud/avisos.ts`: `precalientaBossHud()` decodifica las imágenes de `#boss-hud` y lo rasteriza 2 cuadros a `opacity: 0.001` al entrar en partida.

## Resultados (3 corridas antes y 3 después, alternadas)

### `bosque_petrificado` (`enjambre.mjs --cantidades=12,22 --ms=8000`)

| Métrica | Antes (3 corridas) | Med. antes | Después (3 corridas) | Med. después | Cambio |
|---|---:|---:|---:|---:|---:|
| `n=12` CPU med (ms) | 5,1 / 6,1 / 5,6 | **5,6** | 4,2 / 4,4 / 4,0 | **4,2** | **−25,0 %** |
| `n=12` CPU p99 (ms) | 11,5 / 16,6 / 12,0 | **12,0** | 10,2 / 11,7 / 9,3 | **10,2** | **−15,0 %** |
| `n=12` `fmax` (ms) | 89,9 / 153,5 / 88,9 | **89,9** | 76,1 / 77,4 / 70,6 | **76,1** | **−15,4 %** |
| `n=12` draw calls | 397 / 417 / 407 | **407** | 374 / 363 / 387 | **374** | **−33** |
| `n=12` FPS | 56,5 / 53,4 / 56,6 | **56,5** | 57,2 / 58,0 / 59,0 | **58,0** | **+1,5** |
| `n=22` CPU med (ms) | 6,8 / 7,2 / 6,8 | **6,8** | 5,1 / 5,2 / 5,3 | **5,2** | **−23,5 %** |
| `n=22` CPU p99 (ms) | 12,9 / 13,3 / 12,8 | **12,9** | 12,2 / 11,3 / 10,1 | **11,3** | **−12,4 %** |
| `n=22` `fmax` (ms) | 40,4 / 28,5 / 33,2 | **33,2** | 35,6 / 33,1 / 30,6 | **33,1** | **−0,3 %** |
| `n=22` draw calls | 445 / 460 / 447 | **447** | 424 / 397 / 443 | **424** | **−23** |
| `n=22` FPS | 55,2 / 58,0 / 55,1 | **55,2** | 57,0 / 58,2 / 58,2 | **58,2** | **+3,0** |

En `diag_enjambre.mjs`: `bufferSubData`/cuadro bajó de 137–164 → **106–131** (`n=12`) y 202–257 → **152–183** (`n=22`); eventos `GC > 2 ms` en `n=12` bajaron de 16 (84,1 ms) → **3 (6,9 ms)**.
Metas: ningún cuadro > 150 ms (**cumplida**, máx. 77,4 ms) y mediana CPU < 16 ms con 12 (**cumplida**, 4,2 ms).

### `vega_cuarzo`, `sima_cuarzo` y `raiz_padre` (primeros 5 s tras entrar)

| Zona / métrica | Antes (3 corridas) | Med. antes | Después (3 corridas) | Med. después | Cambio |
|---|---:|---:|---:|---:|---:|
| `vega_cuarzo` `+prog` | 2 / 2 / 2 | **2** | 0 / 0 / 0 | **0** | **−2** |
| `vega_cuarzo` `glT` (ms) | 59,1 / 55,8 / 60,4 | **59,1** | 18,3 / 18,7 / 19,0 | **18,7** | **−68,4 %** |
| `vega_cuarzo` peor cuadro (ms) | 102,3 / 108,0 / 104,2 | **104,2** | 51,2 / 57,4 / 59,8 | **57,4** | **−44,9 %** |
| `sima_cuarzo` peor cuadro (ms) | 169,4 / 185,0 / 199,9 | **185,0** | 36,9 / 58,6 / 35,6 | **36,9** | **−80,1 %** |
| `raiz_padre` `loadZone` (ms) | 142,5 / 155,9 / 158,5 | **155,9** | 47,5 / 40,6 / 27,4 | **40,6** | **−74,0 %** |
| `raiz_padre` `glT` (ms) | 137,5 / 135,3 / 144,1 | **137,5** | 89,7 / 95,2 / 76,1 | **89,7** | **−34,8 %** |
| `raiz_padre` `glB` (MB) | 8,58 / 8,58 / 8,58 | **8,58** | 4,72 / 4,72 / 4,72 | **4,72** | **−45,0 %** |
| `raiz_padre` peor cuadro (ms) | 83,4 / 85,4 / 92,0 | **85,4** | 95,6 / 97,4 / 88,1 | **95,6** | **+10,2** (subida única de `subjefes_llaves.webp` 2048×1188 en `onImageLoad`) |

Capturas verificadas visualmente iguales antes y después en `vega_cuarzo`, `sima_cuarzo`, `raiz_padre` y `bosque_petrificado` (`.pruebas/cap95/`).

---

# Encargo 96: tirón de la capilla en `sendero_molino` y barra `#grieta-barra`

Medido en Chrome headless `--use-angle=gl`, 1600×900, `.pruebas/lead.html`, esperando `game.interno.todoPrecalentado` antes de entrar por primera vez a `sendero_molino` (**3 corridas antes y 3 después**).

## 1. Precalentamiento de la capilla (`sendero_molino`)

- **Causa**: los 5 materiales con recorte de oclusión en `src/world/zonas/capillaExterior.ts` (`capilla_piedra_ocl`, `capilla_teja_pizarra_ocl`, `capilla_nieve_ocl`, `capilla_centro_ocl`, `capilla_vid_ocl`) no estaban en `precalientaMateriales()` (`src/juego/escena.ts`) y compilaban 5 programas al entrar a `sendero_molino`.
- **Cambio**: se extrajo `creaMaterialesCapilla(esc, mapCentro, mapCentroLuz, mapTramo, mapTramoLuz)` en `src/world/zonas/capillaExterior.ts` y se agregaron los 5 materiales (`userData.shared = true`) a `extra` en `precalientaMateriales()` para compilarse junto con `calientaPorPartes()` (igual que `matMancha` y `cargaFachada`). No hizo falta repartir geometrías porque `loadZone` ya rondaba 80–102 ms y no había ningún cuadro > 150 ms tras eliminar los 5 enlaces de shader.

| Métrica (`sendero_molino`, 3 corridas) | Antes | Med. antes | Después | Med. después | Cambio |
|---|---:|---:|---:|---:|---:|
| `prog0 → prog1` (`+prog`) | `153→158` (`+5`) ×3 | **+5** | `163→163` (`0`) ×3 | **0** | **−5** |
| `gl.linkProgram` al entrar | `5 / 5 / 5` | **5** | `0 / 0 / 0` | **0** | **−5** |
| `tex0 → tex1` (`+tex`) | `102→103` (`+1`) ×3 | **+1** | `103→103` (`0`) ×3 | **0** | **−1** |
| `loadZone` (ms) | `102,2 / 93,4 / 77,0` | **93,4** | `80,9 / 85,2 / 84,1` | **84,1** | **−10,0 %** |
| Peor cuadro en 5 s (`maxGap`, ms) | `633,3 / 583,3 / 550,1` | **583,3** | `83,4 / 100,0 / 83,3` | **83,4** | **−85,7 %** |

Metas: **0 programas nuevos** (cumplida) y **ningún cuadro > 150 ms** (cumplida, máx. **100,0 ms**). Aspecto visual verificado igual en `.pruebas/cap96/capilla_antes.png` y `.pruebas/cap96/capilla_despues.png`.

## 2. Barra `#grieta-barra` y pruebas

- `src/juego/capillaGrieta.ts`: `actualizaBarraGrieta` ahora limita la posición de `#grieta-barra` (sin modificar su CSS) al espacio libre entre `#minimapa` y `#aro` y dentro de `#viewport-16x9` con margen de `4 px` (en `390x844`, escenario `390x219`, `#minimapa` termina en `x=132`, `#aro` empieza en `x=238` y la barra de `96 px` queda en `[136..234]`).
- `tools/pruebas/pantallas.mjs`: se añadieron comprobaciones de visibilidad, bordes y solape de `#grieta-barra` en ambos extremos (`juego_grieta_aro` con Sela en `(-12, 17)` y `juego_grieta_minimapa` en `(4, 17)`) para los 4 tamaños e idiomas ES/EN. Además se amplió de 40 a 120 iteraciones la espera de la transición CSS de `0,3 s` de `#quest-tracker` al abrir `#boss-hud` en el paso `jefe`, ya que `calientaPorPartes()` seguía corriendo y dejaba `#quest-tracker` a media transición (`opacity: 0.42` / `0.65`) al agotar 1 s, sin aflojar ninguna comprobación de solape ni visibilidad.
- Pruebas finales:
  - `npm run -s check`: sin errores.
  - `pantallas.mjs` ×3 seguidas: `RESUMEN pantallas: 0 fallos · errores: 0` en las 3 corridas.
  - `capilla.mjs`: `RESUMEN capilla.mjs: 25 ok, 0 fallos`.
  - `sombreadores.mjs`: `RESULTADO sombreadores: 237 programas, 20 zonas, 23 rivales, 0 fallos`.
  - `fugas.mjs`: `Delta vuelta 1 -> 6: geo 0, tex 0, prog 0, heap 0.89 MB, escuchas win/doc 0/0` (`195 geo / 128 tex / 163 prog`), `RESULTADO: BIEN`.
  - `interfaz.mjs`: `RESULTADO interfaz: 0 fallos`.
