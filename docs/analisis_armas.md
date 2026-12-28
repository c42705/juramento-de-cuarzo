Nota previa: el árbol `COMBOS` es único para las 9 armas (`src/data/combos.ts:23-52`), ningún combo ni remate se desbloquea por nivel, y la forma de `d` (medialuna, `tajoBaja`) y `f` (mazazo: medialuna+estrella+onda+polvo) es idéntica en las 9 (`src/juego/combateSela.ts:211-235`); sólo cambian paleta (`src/juego/comun.ts:29-93`), materia del arma (`elementoDe`, `combos.ts:91`) y el remate por elemento (`src/systems/legendVfx.ts:241-264`).

| Arma | (a) Hechizos y nivel | (b) Combos/remates propios | (c) Estado que causa | (d) Visual básico / cargado / remate | (e) Sonido propio |
|---|---|---|---|---|---|
| Espada Mellada | Quiebraescudos nv0; Chispa nv6; Torbellino nv22 | Ninguno; remates compartidos; arte "Filo de Cuarzo" común | Ninguno propio; sólo astilla imbuida: Frío (combateSela.ts:168) | Plateado: medialuna (d), mazazo (f), corte+chispas; igual Sable y acero | swish@0.92; muestras compartidas con Daga, Estoque, Colmillo |
| Hoja de Vado | Torbellino nv0; Látigo nv17; Quiebraescudos nv30 | Ninguno; remates compartidos; arte "Filo de Cuarzo"; pasiva sin implementar | Ninguno propio; sólo astilla imbuida: Frío (combateSela.ts:168) | Latón e2d4b4: medialuna, mazazo, corte+chispas; como los otros acero | swoosh@1.0; comparte aire con Mandoble, Filo, Veredicto |
| Daga de Cuarzo | Látigo nv0; Descarga nv33; Sentencia de Cristal nv51 | Ninguno; remates compartidos; arte "Filo de Cuarzo" común | Imbuida tras esquiva: Tambaleo (combateSela.ts:159) | Turquesa 7ef5e8: medialuna, mazazo, picos+marca (cuarzo); comparte Estoque | swish@1.26; "crystal" sólo al último impacto |
| Sable Salino | Látigo nv0; Torbellino nv22; Descarga nv38 | Ninguno; remates compartidos; arte "Filo de Cuarzo"; +15% ATB débil (dano.ts:178) | Ninguno propio; sólo astilla imbuida: Frío (combateSela.ts:168) | Blanco-rosa dfe6ea: medialuna, mazazo, corte+chispas; como Mellada y Estoque | Alterna swoosh/swish@1.14; sin capa de brillo propia |
| Mandoble de Ceniza | Quiebraescudos nv0; Oleada de Ascuas nv28; Torbellino nv38 | Ninguno; remates compartidos; arte "Filo de Cuarzo"; +35% postura (dano.ts:234) | Ninguno propio; sólo astilla imbuida: Frío (combateSela.ts:168) | Gris ceniza 8a8580, chispas naranjas: medialuna, mazazo, corte+chispas (acero) | swoosh@0.72; "blam" al final; más grave que Hoja de Vado |
| Estoque de Cuarzo Puro | Descarga nv0; Anillo de Escarcha nv33; Sentencia de Cristal nv46 | Ninguno; remates compartidos; arte "Filo de Cuarzo"; remate devuelve 0.4 ATB (dano.ts:180) | Imbuida: Tambaleo (combateSela.ts:159); Anillo: Frío; Muro: Congelado | Blanco hielo e6eef0: medialuna, mazazo, picos+marca; casi igual Daga/Salino | swish@1.12; "crystal" en cada impacto |
| Filo del Alba | Chispa nv0; Oleada de Ascuas nv36; Quiebraescudos nv51 | Remates compartidos; arte propio "Amanecer"; tajo pesado añade ola (combateSela.ts:337,399) | Quemadura (5 s) por carga; Ignición al rematar | Naranja fuego: medialuna, mazazo+ola de fuego, columnas; único con ola | swoosh@0.95; "fire" en cada impacto |
| Colmillo de Escarcha | Anillo de Escarcha nv0; Muro de Glaciar nv51; Descarga nv62 | Remates compartidos; arte propio "Invierno de la Sima"; esquiva perfecta congela (combateSela.ts:544) | Frío (4 s) por carga; Fractura al rematar; Congelado vía Muro/Esquiva | Cian hielo: medialuna, mazazo, picos+marca; cuarzo sólo cambia color | swish@1.04; "frost" en cada impacto |
| Veredicto Nocturno | Velo Nocturno nv0; Eclipse Abisal nv73; Sentencia de Cristal nv78 | Remates compartidos; arte propio "Juicio Nocturno" (combateSela.ts:417); +20% ATK nocturno (línea 27) | Marcado (7 s) por carga; Veredicto al rematar cura | Morado noche: medialuna, mazazo, runas+cortes; único con runas/cortes | swoosh@0.84; "night" en cada impacto |

Huecos:

- Combos: 22 compartidos por las 9 armas, 11 con remate; ninguno propio ni desbloqueable por nivel (`combos.ts:23-52`).
- Arte (L): sólo Filo, Colmillo y Veredicto tienen arte propia (`combateSela.ts:399,408,417`); las otras 6 comparten "Filo de Cuarzo" (`combateSela.ts:377,449-452`).
- Remate visual acero idéntico en Mellada, Vado, Salino y Ceniza (`legendVfx.ts:260-263`); cuarzo idéntico en Daga y Estoque (`legendVfx.ts:248-255`).
- Forma de d/f igual en las 9; se confunden Melada/Salino/Estoque (blancos) y Ceniza con el fuego del Filo por las chispas naranjas.
- Sonido: banco de 8 muestras común (`audio.ts:935-995`); Salino y Vado sin capa de brillo; "swish" aire en 4 armas y "swoosh" en 4.
- Pasivas: Vado promete "ataques encadenados más ágiles" en `contenido/objetos.json` y no está en combate; la de Mellada es el tajo pesado universal.
- Estado: las 4 de acero no tienen estado propio (sólo Frío de la astilla tras esquiva); Daga y Estoque comparten Tambaleo.
- Hechizos: sin T3/T4 quedan Mellada, Vado, Ceniza y Filo del Alba; Salino y Colmillo no tienen T4 (`hechizosArma.ts:5-13`).
- Reparto: Torbellino en 4 armas, Quiebraescudos en 4, Descarga en 4; pares que comparten 2 de 3 hechizos (Vado/Mellada, Ceniza/Mellada, Daga/Estoque, Estoque/Colmillo).
- Niveles 47–99 que no abren hechizo: 47–50, 52–61, 63–72, 74–77 y 79–99 (`hechizosArma.ts:5-13`).
- Último desbloqueo global en nv78; con Sela en 84–89 quedan vacíos 79–99 (21 niveles) y 63–72 (10).
- Mayor sequía en una misma arma: Colmillo nv51→62 y Veredicto nv73→78; Daga cierra en 51, Salino y Ceniza en 38.

## Findings
- Las 9 armas comparten árbol de combos, formas de golpe y banco de sonido; sólo las 3 legendarias tienen arte, elemento, remate y muestra de brillo propios.
- Se confunden: Mellada/Salino/Estoque por paleta clara; Daga/Estoque por cuarzo; Ceniza/Filo por chispas naranjas; Vado/Salino sin brillo sonoro.
- Vado no tiene pasiva implementada; los huecos de niveles son 47–50, 52–61, 63–72, 74–77 y 79–99.

## Status: DONE
