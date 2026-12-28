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
