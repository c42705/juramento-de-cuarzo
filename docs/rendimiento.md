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
