# Láminas para decidir (29-12-2026)

Cuatro láminas con capturas reales del juego en `.pruebas/laminas/`. Ninguna opción quedó activada en el juego ni se modificó `src/`.

| Archivo | Tamaño | Qué compara |
| --- | --- | --- |
| `.pruebas/laminas/plus.jpg` | ~576 KB | Nueva Partida Plus: dónde se entra (A/B/C) y distintivo visual (A/B/C) |
| `.pruebas/laminas/correr.gif` | ~4,1 MB | Correr de Sela a 5,4 m/s con 3 valores de zancada (2,35 / 1,75 / 1,15 m) |
| `.pruebas/laminas/confesor.gif` | ~6,2 MB | Barrido del Confesor antes y después de `docs/apartado/confesor_barrido.patch` |
| `.pruebas/laminas/noche.jpg` | ~846 KB | Variantes de color nocturnas para Viejo del Ámbar, Perforador y Juez |

---

## 1. `plus.jpg` · Nueva Partida Plus

Maqueta visual hecha únicamente con la tipografía (`Spectral`), colores y clases CSS existentes en el juego (`#title-screen`, `.ending-credits-card`, `#menu-subbar` en Atributos y escena real de Vado Ceniza a las 10:30). No se conectó la función (vive en otra rama; plan base en `docs/propuestas/nueva_partida_plus.md`).

### Dónde se entra
| Opción | Qué muestra | Costo de hacerla |
| --- | --- | --- |
| **A · En el título** | Botón «Partida nueva +» en el menú de título junto a «Boss Rush» cuando ya existe un final (`HEROINA_KEY`). | **Bajo** (1 botón en `index.html`, condición existente en `mainBoot.ts`/`hud.ts`, cadena en `es.json`/`en`). |
| **B · Al acabar los créditos** | Pregunta breve y botón «Partida nueva +» dentro de `.ending-credits-card` al final del epílogo. | **Bajo** (texto y botón en `src/ui/hud/finales.ts` y plantilla de idiomas). |
| **C · Las dos** | Disponible en el título y al terminar los créditos. | **Bajo** (suma de A y B reutilizando la misma función `iniciarPartidaNuevaPlus()`). |

### Distintivo visual en partida
| Opción | Qué muestra | Costo de hacerla |
| --- | --- | --- |
| **A · Insignia discreta** | Etiqueta dorada `NG+` en el título (`NG+ · Ciclo 1`) y en la subbarra de Atributos (`Nivel 89 [NG+]`). Sin cambiar luz ni niebla. | **Bajo** (dos etiquetas CSS con el estilo ya usado en `.ending-voice-pill`, condicionadas a `partidaNuevaPlus > 0`). |
| **B · Insignia + luz/niebla** | Lo mismo que A, más un tinte frío azulado en la niebla y luz ambiental (muestra: `#283652`, densidad ×1,65). | **Medio** (tocar `simulacionTormenta.ts`/`escena.ts` para mezclar el color/densidad en cada zona y clima sin perder legibilidad). |
| **C · Ninguno** | Idéntico a la partida normal; solo se distingue en el guardado. | **Nulo** (nada que dibujar). |

**Recomendación:** **Entrada C + Distintivo A.** Ofrecer el botón en ambos sitios evita perder al jugador que regresa al título o al que termina los créditos y quiere seguir de inmediato, con costo bajo. La insignia discreta `NG+` comunica claramente el modo sin ensuciar la atmósfera original ni requerir recalibrar la niebla de las 13 zonas y las salas.

---

## 2. `correr.gif` · Correr de Sela

Antecedentes revisados en `DECISIONES.md` (se dejó como estaba en la Prueba 6), `docs/animaciones.md` y `docs/NOCHE_28.md`:
- El dibujo de carrera de perfil recorre **1,148 m** por ciclo (33 px por apoyo).
- Hoy `SELA_ZANCADA_CORRER = 2.35` m (`src/systems/selaRig.ts`), lo que da un ritmo aprobado de 2,3 ciclos/s a 5,4 m/s pero **51 % de patinaje**.
- Como no se pueden crear imágenes nuevas aquí, **C** muestra el dibujo actual ajustado a **1,15 m** (0 % de patinaje, 4,7 ciclos/s — el doble de cadencia) para ver el límite técnico real; la alternativa de redibujar una zancada larga de 2,35 m sí requiere arte nuevo.

| Opción | Qué muestra | Costo de hacerla |
| --- | --- | --- |
| **A · Como hoy (2,35 m)** | 2,3 ciclos/s, patinaje 51 %. Movimiento calmo, pies se deslizan sobre el adoquín. | **Nulo** (estado actual). |
| **B · Intermedio (1,75 m)** | 3,1 ciclos/s, patinaje 34 %. Paso más ágil sin llegar a verse acelerado. | **Nulo/mínimo** (cambiar una constante y ajustar el chequeo de `2.35` en `tools/pruebas/animaciones.mjs`). |
| **C · Sin patinar (1,15 m) / Zancada redibujada** | Con el dibujo actual: 4,7 ciclos/s (0 % patinaje, piernas demasiado rápidas). Redibujada a 2,35 m: 0 % patinaje a ritmo actual. | **Mínimo** para cambiar a 1,15 m; **alto** para redibujar las 12 poses de carrera en todas las vistas (`perfil`, `S`, `N`, `D`, `U`) y armaduras. |

**Recomendación:** **B (1,75 m) como ajuste inmediato barato** si al jugar se nota el deslizamiento, o **mantener A** hasta decidir si vale la pena redibujar la zancada larga (C con arte nuevo). No se recomienda 1,15 m con los cuadros actuales porque duplica la cadencia y se ve frenético.

---

## 3. `confesor.gif` · Barrido del Confesor

> **Hallazgo:** `docs/apartado/confesor_barrido.patch` **ya está aplicado** en esta copia (`src/juego/bichos.ts` y `src/juego/escena.ts`), junto con `marcaHueco` para dibujar el círculo interior seguro. Para comparar el antes y el después, se copió `src/` a una carpeta temporal (`.pruebas/laminas_tmp/confesor_antes/`) y se revirtió solo la entrada `confesor_pendulo` allí; este árbol no se tocó.

La captura coloca a Sela inmóvil a **2,13 m** del Confesor en `abside_coro`:

| Opción | Qué muestra | Daño medido | Costo de hacerla |
| --- | --- | --- | --- |
| **A · Sin parche** | Círculo macizo **0–3,2 m**, aviso **0,65 s**. Sela no tiene hueco seguro dentro. | **−35 PV** | Reversión trivial de 3 líneas (no recomendable). |
| **B · Con parche (actual)** | Anillo **2,5–6,0 m**, aviso **1,0 s**, hueco interior claramente trazado con `marcaHueco`. | **0 PV** (zona segura) | **Nulo** (ya integrado y probado). |

**Recomendación:** **Mantener B (con parche).** Visualmente se lee mucho mejor, da tiempo real de reacción (1,0 s en lugar de 0,65 s) y premia quedarse pegado al Confesor como decisión táctica distinta del Péndulo.

---

## 4. `noche.jpg` · Viejo del Ámbar, Perforador y Juez de noche

Se aplicó exactamente el mismo sistema de `src/juego/nocturnos.ts` + `enemigosSpawn.ts` + `enemigosVisual.ts` que en los tres primeros subjefes ya aprobados (Garza azul `#86B4FF`, Mastín morado `#B07CFF`, Confesor rojo `#FF6A5A`): tinte (`lerp` con blanco al 40 %), brillo emisivo pulsante (`LUZ_BICHO + 0.3`) y partículas continuas del elemento (`g.magia.soltar(el, ...)`), capturados en su propia sala a las 23:00 junto a su aspecto normal (`HOY`).

*Costo de hacer cualquiera:* **Bajo** (el sistema ya existe; solo añadir las 3 entradas a `NOCTURNOS` y quitar `!s.llave` en `nocheEspecial` de `src/data/subjefes.ts`, además de definir su ataque nocturno único cuando el autor decida si estos tres también vuelven de noche).

| Subjefe (sala) | A | B | C | Recomendación |
| --- | --- | --- | --- | --- |
| **Viejo del Ámbar** (`raiz_padre`) | Ámbar vivo `#FFB84D` (`fuego`) | Musgo cuarzo `#6CE0A8` (`cuarzo`) | Ceniza violeta `#A882FF` (`noche`) | **B · Musgo cuarzo `#6CE0A8`**: color único entre los 6 subjefes nocturnos, evoca bosque petrificado y contrasta muy bien contra la madera oscura de la sala. |
| **Perforador de la Geoda** (`veta_madre`) | Cuarzo turquesa `#54E8D8` (`cuarzo`) | Carmesí sangrado `#FF5C70` (`fuego`) | Oro pirita `#F2C95C` (`acero`) | **A · Cuarzo turquesa `#54E8D8`** (resalta al máximo en la mina morada) o **B · Carmesí `#FF5C70`** si se prefiere ligarlo al estado Sangrado. *(Nota: en C, `acero` mezcla destellos verdes y dorados.)* |
| **Juez de la Campana** (`campanario_viento`) | Plata escarcha `#82D8FF` (`escarcha`) | Bronce tañido `#E8B25A` (`fuego`) | Índigo silencio `#7C8CFF` (`noche`) | **B · Bronce tañido `#E8B25A`**: contraste cálido espectacular contra las losas frías y la nieve del campanario; se distingue al instante de su versión normal. |

Con **Musgo cuarzo** + **Cuarzo turquesa** (o **Carmesí**) + **Bronce tañido**, los seis subjefes de noche quedan bien diferenciados entre sí y respecto a Garza azul, Mastín morado y Confesor rojo.
