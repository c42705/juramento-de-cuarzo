# Encargo: la Abadesa, las tres velas y la media Esquirla

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Lee `contenido/INSTRUCCIONES.md`, `docs/HISTORIA.md`, «La Esquirla en dos mitades» en `DECISIONES.md` y `contenido/en_espera/20_abadesa.json` (diálogos literales del autor).
Tono: seco, adulto, sin humor; tuteo; páginas de 55 palabras como mucho. La Abadesa llama «hija» a Sela y cree que viene a renovar la vigilia. NADIE revela aquí quién es Sela.

## 1. Dónde está
- Vega de Cuarzo, junto a la subida a Alto Sello (cerca de x 3, z -16, sin tapar la puerta), hasta que cae el Rey Ciego. Después, en Alto Sello (-6, 15), con `abadesa_revelacion`.
- Imagen `npc_abadesa` y retrato `abadesa`, que ya existen.
- Los diálogos literales se conservan. Solo cambia lo que ya no es cierto: donde entrega «la Esquirla» entrega su mitad, y «Has llegado hasta aquí» sigue valiendo. Lista cada cambio en Findings, antes y después.

## 2. Misión `sq_velas`, «Las velas de la vigilia» (un minuto)
1. La Abadesa pide encender las tres velas que apagó la tormenta alrededor de la puerta. Sin combate; en cualquier orden; a menos de 12 m; se encienden con E y se quedan encendidas.
2. Junto a la segunda que se encienda, sea cual sea, aparece una hoja en el suelo: «Página del Libro del Sello». Al cogerla: **Leerla** o **Guardarla sin leer**.
   - Leerla: se la queda. Texto de 45 a 55 palabras, un asiento de cuentas del Libro: pueblo Vado Ceniza, una niña con la marca en la palma entregada como décima, la deuda que salda y el nombre tachado. Sin decir que sea Sela. Va a la bitácora.
   - Sin leer: al volver, **Entregarla** (120 monedas, y ella dice, críptica, que hizo bien en no leerla: no era el momento) o **Quedársela** (se lee en ese momento y ella no se entera).
   - Si no la recogió, la misión termina igual.
3. Con las tres velas, da su **mitad de la Esquirla** y las pistas.

## 3. Pistas (claras: hay que ARRANCÁRSELAS a quienes las guardan)
- La otra mitad: Maren se la llevó al fondo de la Sima cuando bajó. Si Maren ya ha caído, variante: Sela ya la tiene y la Abadesa las une.
- Tres piezas más para la puerta del Rey Ciego, una pista por página, sin nombrar al jefe pero sí un rasgo y el lugar: el viejo que el ámbar no dejó morir, en el Bosque Petrificado; el que sigue perforando sin que nadie le pague, en las Minas; el que juzga a golpe de campana, en las Cumbres.
- Cierra con una frase que deje claro que ninguno la entregará por las buenas.
- Las pistas quedan en la bitácora como lista: «Mitad de Maren», «Pieza del Bosque», «Pieza de las Minas», «Pieza de las Cumbres», tachadas al conseguirlas. Las tres últimas aún no existen en el juego: deja las marcas `llave_bosque`, `llave_minas`, `llave_cumbres` preparadas y que NADA dependa de ellas todavía.

## 4. La Esquirla
- Maren suelta su mitad (`shard_half_maren`), la Abadesa da la otra (`shard_half_abadesa`). Con las dos se unen solas en `crystal_shard_main`, con aviso. La subida a Alto Sello sigue pidiendo `crystal_shard_main`; su texto de cerrado dice qué mitad falta. El Claustro abre como hoy (Centinela vencido).
- Icono provisional de las mitades: el de la Esquirla. Dilo en Findings.
- Partidas viejas con `crystal_shard_main`: la conservan y la Abadesa no ofrece la mitad, pero sí las velas, la página y las pistas. Quien ya venció a Maren sin tenerla recibe la suya al cargar.
- Rechazar la Esquirla (diálogo del autor) sigue siendo posible: se puede volver a por ella.

## 5. Pruebas
`tools/pruebas/velas.mjs` al estilo de las demás (con `perfil.mjs`): los dos órdenes (Maren antes o después), leer, entregar, quedársela, no recogerla, rechazar y volver, partida vieja, guardar a medias. Capturas en `.pruebas/abadesa/`: la Abadesa con las velas apagadas, encendidas y su diálogo con retrato.
Mueve el fichero a `contenido/historia/20_abadesa.json` y ejecuta `node tools/contenido/indice.mjs`. Pasa `npm run -s check`, `npm run contenido`, `. .pruebas/listo.sh`, y con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`, de dos en dos: velas, partida, letreros, objetos, completo teclado, completo mando. Actualiza `completo` para que pase por la Abadesa; no quites comprobaciones.
PROHIBIDO: git commit/push, instalar, inventar otros nombres propios o hechos de la historia.
Termina con ## Findings (TODOS los textos nuevos literales, cambios a los del autor, ficheros, resultado literal de cada prueba) y ## Status. Máximo 90 líneas.
