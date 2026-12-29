# 90 · Textos más simples, errores e inglés
Base: `docs/propuestas/revision_textos_29-12.md`. Decisión del autor: simplificar solo lo que explica (misiones, avisos, pistas y personajes comunes). La Abadesa, Maren, el Centinela, el Rey Ciego, Ile y los finales conservan su voz: ahí SOLO errores de ortografía y contradicciones.
1. Tabla de los 40: aplica los de misiones, avisos, pistas, objetos, Anciano, mercader, Recaudador y Clérigo. Deja los de los personajes con voz propia. Conserva las marcas `[[q:…]]` y los valores entre llaves. Ninguna propuesta puede perder un dato útil para jugar (lugar, precio, condición): si lo pierde, reescríbela sin perderlo. No toques los textos escritos hoy (pistas del Final I, Capilla, confesión del Anciano, Basto), salvo lo indicado abajo.
2. Contradicciones:
   - 1 y 2: la Esquirla son dos mitades (Abadesa y Maren); Alto Sello pide Esquirla y tres llaves. Corrige los textos.
   - 3: mira la condición REAL de la puerta de la Cripta. Nunca debe pedir romper el Pozo; escribe la condición verdadera.
   - 4: el cofre del molino solo se nombra tras `llave_confesada`.
   - 5: Maren bajó a pagar lo que faltaba y recuperar a Sela. Cambia solo esa frase de la Abadesa, con su voz.
   - 9: encargo de la Abadesa sin repetición, según `DECISIONES.md`.
   - 10: tras el Centinela, la etiqueta y el diálogo del Pozo deben decir lo mismo.
   - 11: en la grieta, Sela dice «el Recaudador» en vez de «Ordo» si nadie se lo ha nombrado.
   - 12, 13, 16 y 17: textos según lo que el juego hace de verdad.
   - 15: el Salvoconducto no habla de «herencia».
   - 18: la segunda línea pasa a «Quien suba al altar debería saber lo que dice.» (EN: «Whoever climbs to the altar should know what it says.»).
   - Grieta: la frase final pasa a «Pero el peaje seguirá sin pagarse, y eso tendrá consecuencias más adelante.» (EN equivalente).
   - Pista del Altar Helado: «Tres armas sirven al Juramento: alba, escarcha y noche. Llévalas juntas al altar.» (EN equivalente).
   - 6, 7 (resto), 8 y 14: no se tocan.
3. Ortografía, modismos de un solo país y marcas de borrador del informe: corrígelos, con español latino neutral. «Subjefe» no aparece en boca de personajes: «guardián». Nombre del juego: «Juramento de Cuarzo». El `vosotros` antiguo de las inscripciones de las Minas se queda.
4. Inglés: traduce lo que falte, corrige los errores de sentido y unifica nombres según el informe. Lo cambiado en español se cambia también en inglés.
5. Ninguna voz grabada puede quedar diciendo otra cosa que el texto: si la hay, no cambies ese texto y anótalo.
6. Entrega `docs/propuestas/textos_cambiados_29-12.md`: tabla con clave, antes y después de TODO lo cambiado en español.
Actualiza `pistas` y las pruebas que busquen un texto cambiado, sin aflojarlas.
Pruebas: check, contenido, idiomas revisa, `idiomas`, `pistas`, `capilla`, `anciano_basto`, `velas`, `letreros`, `progreso`, `respuestas`, `menus`, `legible`, `completo teclado`.
