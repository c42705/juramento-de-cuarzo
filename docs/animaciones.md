# Animaciones — informe y arreglos técnicos (encargo 46)

Medido el 28-12-2026 sobre el árbol actual, sin crear ni editar ningún cuadro.
Datos crudos: `.pruebas/animaciones/metricas.json` y `.pruebas/animaciones/sela_acciones.json`.
Sela se midió en píxeles del lienzo de `SelaRig` (cuerpo + arma, ancla en `(152, 168)`); rivales y jefes son esqueletos
(no tienen cuadros dibujados): se muestrearon a 60 Hz sobre su geometría, midiendo huesos de pie, altura de la caja
y avance del pie en apoyo frente a la zancada (`zancada`/`stride` del rig). El juego no simula a paso fijo: `main.loop`
pasa `dt` variable (tope 0,05 s), así que no hay interpolación visual pendiente entre pasos; la vista previa de
`tools/prueba/enemigos.ts` sí usa subpasos fijos de 1/60 solo para capturas y no forma parte del juego.

## Sela

### Locomoción y reposo (mismos cuadros en las 8 direcciones; abajo, perfil)

| Animación | Cuadros | fps efectivos | Repetidos seguidos | Salteados | Ciclo (s) |
|---|---:|---:|---:|---|---:|
| idle | 8 | 7,0 (reloj) | 0 | — | — |
| walk | 12 | 21,2 a 1,6 m/s | 0 | — | 1,77 a 1,6 m/s |
| run | 12 | 56,4 a 5,4 m/s (54,8 medido en juego) | 0 | — | 4,70 ciclos/s a 5,4 m/s |
| guardia (atk2 2 cuadros) | 2 | 2,2 | 0 | resto de atk2 | — |
| walk/run S, N, U, D | 12 / 12 | = perfil | 0 | — | = perfil |

Sin cuadros duplicados consecutivos en ninguna hoja (hash de alfa). El andar y correr de perfil se dibujaron con
26 px de recorrido de apoyo por paso (52 px/ciclo = **0,905 m**) y 33 px en carrera (66 px/ciclo = **1,148 m**).
Antes el rig avanzaba 1,05 m y 2,35 m por ciclo: **14 % de patinaje andando y 51 % corriendo**. Ahora
`SELA_ZANCADA_CAMINAR` / `SELA_ZANCADA_CORRER` son esos valores y un ciclo de carrera mide 1,148 m en la prueba.
En las vistas de frente, espalda y tres cuartos (`vistas.py`) los pies solo se desplazan ±1,5 px en x: el patinaje
de esas vistas es intrínseco al dibujo (ver lista de cuadros nuevos).

### Acciones (perfil; mismas duraciones que antes, sin tocar tiempos ni golpes)

| Animación | Cuadros hoja | Cuadros usados | fps | Cuadros de hoja salteados | Duración (s) | Golpes |
|---|---:|---:|---:|---|---:|---:|
| atk1 | 11 | 10 | 24,5 | 0 | 0,41 | 1 |
| atk2 | 8 | 7 | 17,9 | 0 | 0,39 | 1 |
| atk3 | 10 | 9 | 20,3 | 0 | 0,44 | 1 |
| heavy | 11 | 9 | 15,6 | 0, 1 | 0,58 | 1 |
| cast | 8 | 5 | 10,4 | 0, 1, 3 | 0,48 | 0 |
| dash | 4 | 4 | 12,1 | — | 0,33 | 0 |
| parry | 8 | 4 | 15,4 | 0, 1, 5, 7 | 0,26 | 0 |
| riposte | 8 | 5 | 11,9 | 0, 1, 7 | 0,42 | 0 |
| encaja | 8 | 4 | 17,4 | 1, 2, 3, 7 | 0,23 | 0 |
| hurt | 3 | 3 | 9,7 | — | 0,31 | 0 |
| cruz | 11 | 8 | 14,8 | 0, 9, 10 | 0,54 | 2 |
| reves | 8 | 7 | 15,5 | 0 | 0,45 | 1 |
| alza | 8 | 7 | 17,9 | 0 | 0,39 | 1 |
| rafaga | 14 | 14 | 18,8 | — | 0,74 | 5 |
| molinete | 7 | 6 | 8,6 | 4 | 0,69 | 3 |
| martillo | 12 | 11 | 14,0 | 11 | 0,78 | 1 |
| clavar | 12 | 11 | 12,0 | 11 | 0,92 | 1 |
| arte | 9 | 9 | 10,5 | — | 0,86 | 1 |
| caida | 8 | 8 | 7,4 | — | 1,08 | 0 |
| caidaAtras | 7 | 7 | 8,3 | — | 0,84 | 0 |
| levanta / levantaAtras | 8 / 7 | 8 / 7 | 4,0 / 3,6 | — | 2,00 / 1,94 | 0 |

Los saltos de cuadro son intencionales (pose de último golpe/recuperación), no hay cuadros repetidos.
Antes, con `dt` grande el bucle `while` avanzaba varios pasos y solo comprobaba el golpe en el último: se perdían
impactos intermedios (rafaga con 0,35 s daba 0 golpes). Ahora avanza paso a paso, muestra/recorre cada cuadro y
dispara cada golpe: el mismo caso da los 4 impactos que le tocan. `play()` repetido en el mismo cuadro ya no
reinicia el paso 0, y la última pose dura su tiempo completo antes de cerrar la acción.

### Saltos entre animaciones (pies y tamaño, último cuadro → primer cuadro de idle)

| Transición | dx antes → después (px) | dy antes → después (px) | alto final / idle |
|---|---:|---:|---:|
| walk → idle | +6,0 → **+1,0** | -1 → +1 | 1,01 |
| run → idle | +6,0 → **+1,0** | -4 → -2 | 0,97 |
| atk1 → idle | +4,0 → **+2,0** | 0 → 0 | 0,98 |
| atk2 → idle | +4,0 → **-2,0** | 0 → +1 | 0,98 |
| heavy → idle | +4,0 → **+2,0** | 0 → 0 | 0,98 |
| alza → idle | +5,0 → **0,0** | -6 → -3 | 0,97 |
| rafaga → idle | +10,5 → **+6,5** | -2 → -1 | 0,93 |
| castS → idleS | 0 → 0 | +2 → **0** | 0,92 |
| atk1S → idleS | 0 → 0 | +2 → **0** | 0,91 |
| runS → idleS | 0 → 0 | -6 → **-5** | 0,92 |

Tras el ancla por animación (`SELA_ANCLA`, desplazamiento en px) los pies de reposo/andar/correr quedan en
152,0 / 151,8 / 151,6 px (ancla 152) y la planta en 168,0 / 168,3 / 167,7 px (oy 168); el resto de saltos
de x baja a 0-3 px salvo los ataques con desplazamiento propio (rafaga avanza a propósito). Los cambios de
tamaño de los extremos de ataques de frente/espalda (0,84-0,96) siguen ahí porque están dibujados así.

## Rivales (BichoRig, huesos a 60 fps)

No hay cuadros que saltar o repetir: cada clip tiene poses clave por tiempo. `kfps` = poses clave por segundo
del clip; `maxGap` = hueco máximo entre poses (por encima de 1/maxGap fps se saltaría una pose; a 60/30 fps no se salta).
Saltos medidos en alturas de figura (1 = alto del rival) entre idle y el primer/último cuadro del clip (pie A).
Patinaje = (zancada del rig − recorrido horizontal del pie en apoyo) / zancada.

| Rival | Clips | Poses/clip | kfps | maxGap (s) | Salto pies dentro → fuera (alto) | zancada (m) | pie en apoyo (m) | Patinaje |
|---|---:|---|---:|---:|---|---:|---:|---:|
| sabueso | 3 | 4-5 | 2,6-8,0 | 0,16-0,79 | -0,19/+0,05 → +0,12/0,00 | 1,90 | 0,12 | 94 % |
| errante | 3 | 4 | 3,2-7,5 | 0,20-0,65 | -0,10/-0,02 → +0,11/-0,04 | 1,50 | 0,12 | 92 % |
| acólito | 3 | 4 | 3,8-6,5 | 0,21-0,48 | -0,08/-0,01 → +0,09/-0,02 | 1,45 | 0,13 | 91 % |
| minero / capataz | 3 | 4-5 | 2,5-6,9 | 0,16-0,78 | -0,07/+0,01 → +0,08/-0,03 | 1,55 | 0,14-0,15 | 91/90 % |
| guardián | 3 | 4 | 3,2-6,0 | 0,23-0,39 | -0,12/-0,09 → +0,20/-0,04 | 1,60 | 0,10 | 93 % |
| leñador / talador | 3 | 4-5 | 2,4-6,8 | 0,20-0,83 | -0,04/+0,01 → +0,11/-0,03 | 1,60 | 0,15-0,16 | 91/90 % |
| garza / garza vieja | 3 | 4-5 | 6,1-8,3 | 0,17-0,22 | -0,26/+0,01 → +0,21/0,00 | 1,50 | 0,18-0,19 | 88/87 % |

El ancla vertical del pie queda en 0 (suelo) en idle y en los extremos de los clips; el mayor salto horizontal
es el empuje del guardián (+0,20) y el picotazo de la garza (+0,21), que son parte del ataque. El ritmo de paso ya
va con `metros` reales en `BichoRig` (`paso += metros / zancada`), pero la pierna dibujada solo barre 0,10-0,19 m
mientras la zancada del rig es 1,45-1,90 m: de ahí el 87-94 % de patinaje (necesita redibujo, no es un fallo de reloj).

## Jefes (HojaRig, huesos a 60 fps)

8 clips por juego de vistas (2 tramos: aviso `w` y golpe `s`, con variantes frente/espalda/entra). No hay cuadros
repetidos ni saltados; las poses se interpolan con muelle y el tiempo va con `reloj += dt` (reloj de simulación).
`alto` = variación de la caja de la figura al entrar/salir del clip; los saltos grandes son poses de rodilla/salto
intencionadas (nova -43 %, salto/verdugo -33 %, conjuro +18 %).

| Jefe (vistas) | Clips | Duración (s) | Pies entrada/salida (alturas) | Alto entrada / salida | Patinaje | Zancada rig (m) | Pie (m) |
|---|---:|---|---|---|---:|---:|---:|
| Centinela (5) | 8 | 0,40-0,66 | -0,07..+0,06 / -0,01..+0,03 | -43 %..+6 % / -3 %..+1 % | 35 % | 1,61 | 1,06 |
| Maren (8) | 8 | 0,42-0,70 | -0,03..+0,12 / -0,03..+0,07 | -19 %..-0,4 % / -6 %..-2 % | 100 %* | 1,61 | — |
| Rey Ciego f1 (5) | 8 | 0,40-0,62 | -0,01..+0,003 / 0,00 | -33 %..+18 % / 0 % | 34 % | 1,61 | 1,07 |
| Rey Ciego f2-3 (8) | 8 | 0,40-0,62 | -0,01..+0,003 / 0,00 | -33 %..+17 % / 0 % | 34 % | 1,61 | 1,07 |

\* Maren flota (`flota: 0,05`): no tiene ciclo de piernas en las vistas pintadas (`neutral`, `perfil`…) y su hueso
`pies` es una pieza única; el patinaje se mide como 100 % porque no hay barrido de pie. `preparar()` repetido con
el mismo clip mientras ya se prepara ya no reinicia `reloj` en HojaRig ni en BichoRig. El pulso de crecimiento de
talla del custodio y los destellos de rivales usaban `performance.now()`; ahora usan `relojJefe` (tiempo de
simulación), así que no dependen del reloj de pared ni del cuadro.

## Giro de dirección

- Sela: `face()` tenía umbral fijo de 0,12 en `dx` y cambiaba de lado con temblores; ahora el cambio de lado exige
  0,20 tras el primer rumbo (histéresis pequeña). La vista diagonal ya tenía histéresis y se conserva.
- Rivales (`BichoRig.mira`): no tenía histéresis; ahora mirar al otro lado exige |dx| > 0,18 (0,12 para seguir en el
  mismo lado). En la frontera de diagonal ya no parpadea.
- Fila de 8 direcciones del jugador (`updateDirectionRow`): cambiaba de octante al cruzar 0,5; ahora solo cambia al
  pasar 0,58 del centro de la fila actual (banda de 0,08).
- La simulación del juego usa `dt` variable por cuadro: no se ha metido interpolación de paso fijo porque no aplica;
  la de `tools/prueba/enemigos.ts` es una página de borrador con subpasos fijos para capturas, no el juego.

## Qué cambió (solo técnico)

`src/systems/selaRig.ts`: `SELA_ZANCADA_CAMINAR/CORRER` (0,905/1,148 m), tabla `SELA_ANCLA` por animación aplicada
al dibujo/arma/hundido, actualización de acciones paso a paso (sin saltarse golpes ni cuadros), `play()` idempotente
en el mismo cuadro, histéresis de lado. `src/juego/simulacion.ts`: el paso de Sela usa la distancia real tras
colisión/empuje (contra la pared no corre en el sitio). `src/juego/npcs.ts`: la cadencia de las 4 poses de NPC usa
los metros recorridos (`0,225 m` por pose) en vez de `dt * velocidad de ruta`. `src/systems/bichoRig.ts` y
`hojaRig.ts`: `preparar()` no reinicia si ya está preparando el mismo clip; histéresis de mirada en rivales.
`src/juego/escena.ts`: histéresis de octante. `src/juego/custodios.ts` y `src/juego/enemigos.ts`: pulsos y
crecimiento con `relojJefe` en vez de `performance.now()`. No se tocaron cuadros, ventanas de daño, tiempos de ataque
ni velocidad de Sela.

## Lo que pide cuadros nuevos (sin hacer)

1. **Rivales — zancada dibujada (prioridad alta):** 87-94 % de patinaje; las piernas solo barren 0,10-0,19 m por
   ciclo frente a 1,45-1,90 m de zancada. Redibujar poses de paso (más arco de muslo y planta que empuje) o acortar
   zancada en datos si se acepta paso más frecuente.
2. **Sela — vistas S, N, U y D de andar/correr (alta):** los pies solo se mueven ±1,5 px en x; el cuerpo avanza
   0,9/1,15 m por ciclo. Hace falta dibujar el paso con recorrido real de pie.
3. **Sela — cuadros finales de ataque S/N (media):** alto 0,84-0,96 del idle (ataques de frente/espalda acaban más
   bajos); redibujar el último cuadro a la altura del reposo. `castS` y `atk1S` ya se alinearon en y; el tamaño no.
4. **Jefes — andar de Centinela y Rey Ciego (media):** 34-35 % de patinaje (pie 1,06-1,07 m frente a 1,61 m de
   zancada); añadir un ciclo de paso más amplio o pie de apoyo que barra la zancada.
5. **Maren — caminar (media):** flota sin piernas articuladas; si debe caminar, dibujar poses de falda/pies con
   desplazamiento o dejar explícito que se desplaza flotando.
6. **Saltos de cuadros de Sela (baja):** `heavy` empieza en 2, `cast` salta 0/1/3, `parry`/`encaje`/`riposte`
   reutilizan cuadros de `atk2`; si se quieren transiciones propias, dibujar cuadros de anticipación.

## Pruebas y GIF

- `tools/pruebas/animaciones.mjs`: 18 comprobaciones (anclas, zancada 1,148 m, pared, reloj 120/60/20 fps,
  impactos con dt grande, acción completa, histéresis Sela/rival/fila 8 direcciones, `preparar` sin reinicio,
  pies de custodios, GIF < 6 MB). Pasa con 0 fallos.
- `tools/pruebas/caidas.mjs`: añadida la prueba de `weakness2` (Escarcha ×1,5 al Centinela, Fuego ×1,5 al Rey
  Ciego; Sombra/Escarcha neutras x1,0). Pasa con 0 fallos.
- GIF antes/después lado a lado (30 fps, 320×260 por lado, < 6 MB): `.pruebas/animaciones/caminar.gif`,
  `correr.gif`, `girar.gif`, `atacar.gif`.

> Nota del lead: la zancada de correr volvió a 2,35 m (ritmo aprobado). Igualarla al dibujo (1,148 m) quita el patinaje pero duplica la cadencia; la solución buena es dibujar una zancada más larga. Decide el usuario.
