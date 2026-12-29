# Pendientes (28 de diciembre de 2026)

Última versión publicada: `prueba-6` (Prueba 6, 28-12). Las decisiones ya tomadas están en `DECISIONES.md`; no se vuelven a preguntar.

## Hecho el 28-12
Especiales de armas (aprobados), compresión para web, rendimiento, selector de idioma con borrador en inglés, archivos grandes divididos, guía de publicación. Detalle en `docs/NOCHE_28.md`.

## En curso
- [ ] **Primera entrada al Bosque:** queda un tirón de unos 150 ms; la meta es 120. Marisma, Minas y Cumbres ya la cumplen (valor central de tres medidas). Ver `docs/rendimiento.md` y `tools/pruebas/entrada.mjs`.
- [ ] Comentarios de la Prueba 6: FPS con muchos enemigos, Altar, Abadesa, puerta de catedral, cofre e Ile.

## Orden de trabajo
**Aprobado, listo para encargar (`docs/encargos/`):**
1. Altar Helado (32) · 2. Abadesa (40; enseñar antes los textos nuevos) · 3. Puerta final con el emblema (sin encargo aún; `.pruebas/lugares/puerta_a.jpg`).

**Aprobado en idea, falta diseño o encargo:**
6. Subjefes de las tres llaves (Viejo del Ámbar, Perforador, Juez de la Campana), sus salas y las llaves por partes.
7. Accesorio en que se funden las llaves (potencia al Veredicto), y premio del Rey Ciego: niveles y armadura.
8. Mejor equipo antes del final: nada nuevo entre los niveles 34 y 99 salvo la Regalia.
9. Abadesa, tres velas y media Esquirla: encargo 40 listo (va tras los especiales). Basto: faltan sus diálogos y la confesión del Anciano.
10. Finales, Capilla y fundido entre zonas; mapas nuevos: Páramo y molino.

**Abadesa:** diálogos hechos y cotejados con el guion en `contenido/en_espera/20_abadesa.json` (encargo en `docs/encargos/`). No está en el juego: faltan su dibujo aprobado y decidir quién da la Esquirla. Al tenerlos, moverla a `contenido/historia/` y probarla en el navegador.

## A medias
- [ ] **Sela nueva en 3D** (`juramento-cinematicas`): cuerpo y esqueleto hechos; falta la cabeza con gestos.
- [ ] **Plan completo:** tres subjefes y sus armas hechos. Faltan los personajes con ruta fija (perfil y espalda), otras seis salas, los subjefes 4 a 6 y sus armas.

## Historia
- [ ] **Finales nuevos:** Final I el más escondido, peaje de 5.000 monedas en el rito, contar las ventas, páginas del Libro y pistas en misiones secundarias. Orden en el «Estado» de `docs/HISTORIA.md`.
- [ ] **Tres cristales** (uno por custodio) y cámara propia del altar.
- [ ] **Capilla:** pagar a plazos o entrar por la grieta lateral.
- [ ] **Voces de ElevenLabs** para los finales ampliados.
- [ ] **Cinemática de apertura:** el guion lo escribe el usuario; no empezar sin él.

## Juego
- [ ] **Partida nueva +:** enemigos hasta nivel 120, daño hasta 99.999, combos más largos y multiplicadores.
- [ ] **Recompensa del Rey Ciego:** Ojos Abiertos (niveles, y la esquiva perfecta ralentiza el tiempo) y un segmento más de ATB.
- [ ] **Animación jugosa:** anticipación, aplastar y estirar, continuación, pausa de impacto y arcos. Borrador antes de integrar (`BITACORA.md`).

## Mejoras de las referencias (borrador antes de integrar)
- [ ] Rotura visible: escudo con número, debilidades «?» y momento de rotura.
- [ ] Deformación de imagen y separación de color en roturas y remates.
- [ ] Fundido corto al cambiar de zona.
- [ ] Minimapa por zona.
- [ ] Ayudas ilustradas de una página por mecánica.
- [ ] Interiores de casas en maqueta abierta y mapa de fondo en el menú.

## Falta el visto bueno del usuario (preguntar de una en una)
- [ ] Comentarios de la Prueba 5: especiales en movimiento, paso de Sela, dificultad del Centinela y del Rey Ciego.
- [ ] Historia (`docs/revision_historia.md`): 12 pista del cofre, 14 quién abre el Pozo, 23 descuento del Clérigo, 25 «segundo despertar», 28 dónde reaparece Sela al salir de las salas.
- [ ] Correr de Sela: dejarlo, ritmo intermedio o dibujar una zancada más larga.
- [ ] Textos en inglés.
- [ ] Dibujo del muñeco del tutorial: idea «Paja y arpillera» elegida; falta el borrador (Gemini).
- [ ] Barrido del Confesor: `docs/apartado/confesor_barrido.patch`.

## Imágenes por generar con Gemini (una por encargo)
- [ ] Icono del Núcleo de Veta, dos borradores.
- [ ] Logotipos que faltan: cripta_ceniza, capilla_escarcha, claustro_juicio, bosque_petrificado, cumbres_heladas, minas_cuarzo, balsa_hundida, camara_horno, abside_coro, immune, melt, unstoppable, perfect_dodge. El de block está hecho y sin enseñar. Encargo en `.pruebas/logos/todo.txt`.

- Relámpago encadenado (`storm_lash`): casi no se ve desde que `oro` usa la estela fina; el nuevo dibujo lo decide el autor.
