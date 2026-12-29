# 81 · Confesión del Anciano y molinero Basto
Decisión del autor (29-12): versión A, la del 28-12. La niña quedó como garantía; su madre bajó al pozo a pagar lo que faltaba y nunca volvió. Pidió un lenguaje simple con el estilo de siempre. Anótalo en `DECISIONES.md`.
Textos definitivos: no los cambies. El inglés lo traduces tú, igual de simple. Base técnica: `contenido/en_espera/30_basto.json` y el apartado 3 de `docs/propuestas/historia_29-12.md`.

## Anciano, confesión (sustituye a la actual; no nombra a Maren)
1. Anciano: «Yo estaba aquí cuando los prelados de Alto Sello trajeron el Libro. Hace veinte años, y todavía los oigo llamar a la puerta.»
2. Sela: «Ellos no vienen sin cobrar. Dime qué firmaste, viejo.»
3. Anciano: «El pueblo debía trescientas monedas y dos cosechas. La niña quedó como garantía. Su madre bajó al pozo a pagar lo que faltaba, para recuperarla. Nunca volvió.»
4. Sela: «Y la Iglesia se quedó con la niña.»
5. Anciano: «Se la llevaron antes del amanecer. Yo firmé. Después escondí la llave de cuarzo en el cofre del molino. No quería tener en casa la prueba de mi cobardía.»
6. Sela: «No es una llave. Es una deuda que cambia de mano.»
Opción: «Iré al molino.» La marca `llave_confesada` se pone al terminar, no antes.

## Anciano, después
- Ya tiene la llave: «Ya tienes la llave. No te diré si haces bien en bajar. Solo recuerda que la deuda sube contigo.»
- Forzó el Pozo: «Sentí el temblor desde aquí. Rompiste el sello sin la llave, y el altar no lo va a olvidar.»
- Leyó la página: «Entonces ya leíste la hoja. Trescientas monedas, dos cosechas y un nombre tachado. La firma de abajo es la mía.»

## Basto (en `sendero_molino`, x -7, z 0)
- Saludo: «El molino gira mientras haya grano. Hoy el saco está a medias y el recaudador ya me miró la puerta dos veces.»
- Qué exige Ordo: «Quiere ciento cincuenta monedas que no tengo. Si nadie paga, se lleva el molino. Y este molino debe algo más que el molino.»
- Qué es ese algo más: «Una deuda vieja. Hace veinte años cerraron la cuenta del pueblo, y desde entonces falta una niña. Pregúntale al Anciano. Yo solo muelo.»
- Aceptó ayudar: «Ordo está en el puente. Habla con él. Yo solo puedo darte harina y las gracias.»
- Esperando: «Habla con Ordo. Si no pagas tú, nadie lo hará por mí.»
- Tras pagar: «No has pagado mi deuda: has comprado tu entrada. Yo conservo el molino, pero ahora tu nombre está en el Libro.»
- Tras rechazar: «Ordo se fue con las manos vacías y el molino sigue aquí. Gracias. Pero la Iglesia también apunta a quien no paga.»
- Pago en dos partes: «Pagaste solo una parte. Mientras falte el resto, tu nombre está debajo del mío.»
- Tras la grieta: «Oí romperse la piedra de la Capilla. No me cuentes cómo entraste. Si Ordo lo descubre, también me cobrará el muro.»
- Cofre, solo tras `llave_confesada`: «Si te lo contó el Anciano, ya lo sabes. El cofre está detrás del molino. Yo nunca lo abrí.»
Opciones de Sela, cortas: «¿Qué te exige Ordo?», «¿Qué más debe?», «Lo arreglo.», «No es mi problema.», «¿Has visto un cofre viejo?» (solo tras la confesión), «Sigo mi camino.»

## Reglas
- Basto no crea misión ni premio nuevos: orienta hacia el Recaudador y reacciona. Aspecto: reutiliza un personaje existente y anótalo como dibujo pendiente. Voces: ninguna nueva; si una frase cambiada tenía voz grabada, quítale la voz a esa frase y anótalo.
- El Anciano y otros textos ya no deben contradecir lo ocurrido (informe `.pruebas/informes/B_atascos.md`, puntos 8 y 9): corrige las CONDICIONES. Donde haga falta una frase nueva, escríbela simple y breve, y lístala en el informe.
- Prueba `tools/pruebas/anciano_basto.mjs`: cada variante sale cuando toca, el cofre no se menciona antes de la confesión, español e inglés, cabe en el cuadro.
Pruebas: check, contenido, idiomas revisa, `anciano_basto`, `capilla`, `velas`, `progreso`, `letreros`, `partida pagar`, `partida rechazar`, `completo`.
