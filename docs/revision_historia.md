# Revisión de la historia (28-12, Gemini; solo señala)

Corregido ya por ser inequívoco: 15 (la misión del Mercader ahora se completa con la Hoja de Vado), 32 («al Rey Ciego») y el decimal de 34 («+1,0»).
Notas del lead: el 8 es falsa alarma (el nivel escala la vida; está medido en ~4 min). El 1, 7, 9 y parte del 5 ya están decididos y faltan por programar (Abadesa, llaves, puerta).
Falsas alarmas comprobadas en `src/world/mapData.ts`: 3 (la Cripta siempre está abierta) y 4 (la Capilla también abre al rechazar el peaje).

## Findings

Hallazgos reales ordenados por gravedad (34 en total). Solo se revisaron los archivos solicitados, sin modificar ningún fichero.

### Gravedad: Alta

1. **Alto Sello bloqueado por la Esquirla del Sello mientras la Abadesa está dentro (y contradicción de ubicación/mitades)**
   - **Archivos e IDs:** `06_lugares.json` (`salidas.salida_vega_cuarzo_alto_sello`), `20_abadesa.json` (`personajes.abadesa`, `dialogos.abadesa_encargo`), `DECISIONES.md` (*La Esquirla en dos mitades*, 27-12 noche).
   - **Citas:** `06_lugares.json`: `"pide": "crystal_shard_main", "cerrado": "El sello de Alto Sello rechaza tu paso. Recoge la Esquirla del Sello en La Sima."` vs `20_abadesa.json`: `"zona": "alto_sello"`, `"Toma la Esquirla del Sello"` y `DECISIONES.md`: `"La Abadesa espera en Vega de Cuarzo, al pie de la subida; tras el Rey Ciego está en Alto Sello para la revelación. La otra mitad la guarda Maren (confirmado)."`
   - **Corrección / pregunta:** Mover la Abadesa previa al Rey Ciego a `vega_cuarzo`, dividir la Esquirla en dos mitades (Abadesa + Maren) y confirmar con el autor si la puerta de Alto Sello pasará a pedir las tres llaves de los subjefes (decisión 27-12 tarde) en lugar de `crystal_shard_main`.

2. **La Abadesa activa la marca de la Esquirla pero no entrega el objeto al inventario**
   - **Archivo e IDs:** `20_abadesa.json` (`dialogos.abadesa_encargo.opciones[0]`, `dialogos.abadesa_que_es.opciones[0]`).
   - **Citas:** `"texto": "Recibir la Esquirla del Sello", "haz": ["marca:abadesa_esquirla"]` vs `abadesa_reliquia`: `"Toma. Guárdala donde no te la vean..."` (falta `dar:...`).
   - **Corrección mínima:** Agregar `dar:<id_esquirla>` (cuando se cree el ítem de su mitad en `objetos.json`).

3. **La Cripta de la Ceniza exige romper antes el sello del Pozo, bloqueando conseguir los 3 fragmentos sin usar el Pozo**
   - **Archivos e IDs:** `06_lugares.json` (`salidas.salida_prados_ceniza_cripta_ceniza`), `03_vado_ceniza.json` (`dialogos.vado_elder_debt`), `DECISIONES.md` (*Pozo y Centinela* y *Finales y peaje*, 26-12).
   - **Citas:** `06_lugares.json`: `"puerta": "gate.ash_crypt", "cerrado": "Portón de Ceniza sellado. Rompe primero el sello del Pozo de Vado Ceniza."` vs `03_vado_ceniza.json`: `"reúne los tres fragmentos en Marisma, Cripta y Capilla, o apoya la mano en el [[q:mq_well:Pozo Sellado]]."`
   - **Pregunta al autor:** ¿Qué requisito debe abrir `gate.ash_crypt` para que el jugador pueda derrotar al Mastín de Brasas sin forzar ni usar el Pozo (condición del Final I)?

4. **La Capilla de la Escarcha pide `seal_pass`, impidiendo entrar a quien rechaza el peaje**
   - **Archivos e IDs:** `06_lugares.json` (`salidas.salida_sendero_molino_capilla_escarcha`), `02_sendero_molino.json` (`dialogos.mill_toll_start`), `HISTORIA.md` (*Estado*, 26-12 noche).
   - **Citas:** `06_lugares.json`: `"pide": "seal_pass", "cerrado": "Capilla sellada. Resuelve antes el Peaje del Molino."` vs `02_sendero_molino.json`: solo pagar otorga `"dar:seal_pass"`; rechazar solo pone `"marca:peaje_rechazado"`. Y `HISTORIA.md`: `"piden vencer al Centinela (la Capilla, o resolver el peaje)."`
   - **Corrección / pregunta:** Quitar `"pide": "seal_pass"` y abrir `gate.frost_chapel` con `peaje_pagado`, `peaje_rechazado` o `vencido:centinela` (o confirmar con el autor si quien rechaza el peaje debe usar una entrada alterna).

5. **Los finales y el altar no aplican los requisitos aprobados (1.500 monedas en el rito, Pozo sin forzar, tres cristales, páginas, segunda apertura del Final III)**
   - **Archivos e IDs:** `finales.json` (`ending_shatter`, `ending_ash`), `04_alto_sello.json` (`personajes.mother_altar`), `HISTORIA.md` (puntos 1, 2, 3, 7b), `DECISIONES.md` (*Guion narrativo*, 26-12 noche).
   - **Citas:** `finales.json` (`ending_shatter`): `"si": "marca:peaje_pagado"` (omite Pozo sin forzar, pago de 1.500 en el rito, páginas y subjefes/legendarias); `ending_ash` carece de `epilogue_paid`; `04_alto_sello.json` solo pide `tiene:blind_king_crown o vencido:rey_ciego`.
   - **Pregunta al autor:** Confirmar el conjunto exacto de condiciones en `finales.json` y `mother_altar`, y definir dónde quedan los tres cristales del altar ahora que las llaves de subjefes pasaron a la puerta previa al Rey Ciego.

6. **El Colmillo de Escarcha se atribuye al Altar Helado en el juego pero a Maren en `20_abadesa.json`**
   - **Archivos e IDs:** `20_abadesa.json` (`dialogos.abadesa_revelacion`), `objetos.json` (`armas.weapon.frost_fang`), `02_sendero_molino.json` (`misiones.sq_frost_fang`), `DECISIONES.md` (27-12 noche).
   - **Citas:** `20_abadesa.json`: `"Maren bajó al pozo por ti... y tú has bajado a arrancarle el colmillo."` vs `DECISIONES.md`: `"El Colmillo de Escarcha se queda en el Altar Helado como premio (sustituye a «lo suelta Maren» de docs/HISTORIA.md)."` y `"La otra mitad [de la Esquirla] la guarda Maren (confirmado)."` Además `weapon.frost_fang.description` dice `"cuarzo helado de la Sima"`.
   - **Corrección mínima:** Cambiar `"el colmillo"` en `abadesa_revelacion` por la mitad de la Esquirla; confirmar si en `weapon.frost_fang.description` se mantiene o se cambia `"de la Sima"`.

7. **La Esquirla del Sello sigue asignada entera a Maren y a La Sima en misión, objeto y puerta**
   - **Archivos e IDs:** `01_principal.json` (`misiones.mq_maren`), `objetos.json` (`objetos.crystal_shard_main`), `06_lugares.json` (`salidas.salida_vega_cuarzo_alto_sello`), `DECISIONES.md` (27-12 noche).
   - **Citas:** `01_principal.json`: `"derrota a [[q:mq_maren:Maren, Nodriza de la Sima]] para reclamar la Esquirla del Sello."` y `objetos.json`: `"Reliquia arrancada del corazón de la Sima."` vs `DECISIONES.md`: `"La esquirla (la mitad) La da la abadesa... La otra mitad la guarda Maren (confirmado)."`
   - **Corrección mínima:** Actualizar textos de `mq_maren` y `crystal_shard_main` al formato de dos mitades una vez definidos sus ítems.

8. **Subjefes con 4.800–6.000 PV mientras los 3 Custodios principales tienen 720–960 PV**
   - **Archivos e IDs:** `enemigos.json` (`arquetipos.garza_blanca`, `mastin_brasas`, `confesor_pendulo` vs `centinela`, `maren`, `rey_ciego`), `DECISIONES.md` (*Duración de los custodios* y *Niveles*, 27-12 noche).
   - **Citas:** `enemigos.json`: `"garza_blanca": { "maxHp": 4800 }`, `"mastin_brasas": { "maxHp": 5400 }`, `"confesor_pendulo": { "maxHp": 6000 }` vs `"centinela": { "maxHp": 720 }`, `"maren": { "maxHp": 840 }`, `"rey_ciego": { "maxHp": 960 }`.
   - **Corrección / pregunta:** Recalcular `maxHp` (y `atk`) de los tres custodios acorde con los niveles 28, 46 y 70 y batallas de ~4 minutos (si no lo hace una fórmula externa, confirmar con el autor los valores base en `enemigos.json`).

9. **Faltan en los datos los subjefes 4, 5 y 6 (y sus piezas del `Veredicto Nocturno` / llaves de Alto Sello)**
   - **Archivos e IDs:** `enemigos.json` (`subjefes`), `DECISIONES.md` (26-12 noche y 27-12 tarde).
   - **Citas:** `enemigos.json`: `subjefes` solo lista 3 (`garza_blanca`, `mastin_brasas`, `confesor_pendulo`) vs `DECISIONES.md`: `"los subjefes 4, 5 y 6 (Viejo del Ámbar, Perforador, Juez de la Campana) sueltan una parte cada uno y se forja [Veredicto Nocturno]"` y `"para abrir el alto sello tienes que haber puesto las tres llaves"`.
   - **Pregunta al autor:** Confirmar si esos tres subjefes soltarán simultáneamente su parte del Veredicto y su llave de puerta, y definir sus datos base para añadirlos a `enemigos.json`.

10. **La misión `mq_well` se marca completada al forzar el Pozo hacia Vega aunque La Sima siga cerrada**
    - **Archivos e IDs:** `01_principal.json` (`misiones.mq_well`), `03_vado_ceniza.json` (`dialogos.vado_well_confirm`, `dialogos.vado_well_open`).
    - **Citas:** `01_principal.json`: `"completa": "marca:pozo_abierto o vencido:maren o visitada:sima_cuarzo"` vs `03_vado_ceniza.json`: `vado_well_confirm` pone `"marca:pozo_abierto"` y `"viaje:vega_cuarzo:0:5.2"`, mientras `vado_well_open` sigue diciendo `"El sello del Pozo sigue en su sitio."`
    - **Corrección mínima:** Cambiar `completa` de `mq_well` a `"visitada:sima_cuarzo o vencido:maren"` (o usar una marca exclusiva para abrir la bajada a La Sima con la llave).

11. **La hermana Ile dice que abriste el paso a La Sima aunque solo hayas forzado el Pozo hacia Vega**
    - **Archivos e IDs:** `21_ile.json` (`personajes.ile.dialogo`, `dialogos.ile_tras_sello`), `03_vado_ceniza.json` (`dialogos.vado_well_confirm`).
    - **Citas:** `21_ile.json`: `{ "si": "marca:pozo_abierto", "pon": "ile_tras_sello" }` -> `"El sello ha caído... Lo que baje por la Sima ya no será culpa mía..."` vs `03_vado_ceniza.json`: forzar el Pozo activa `"marca:pozo_abierto"` y lleva a Vega, sin abrir La Sima.
    - **Corrección mínima:** Activar `ile_tras_sello` con `visitada:sima_cuarzo` (o marca de abrir con llave) y añadir o definir con el autor la reacción de Ile ante `marca:pozo_forzado`.

12. **Sela y la misión `mq_well` saben dónde escondió el Anciano la llave antes de oír su confesión**
    - **Archivos e IDs:** `01_principal.json` (`misiones.mq_well.pasos[1]`), `03_vado_ceniza.json` (`dialogos.vado_well_open`, `dialogos.vado_elder_oath`), `06_lugares.json` (`cofres.cofre_llave`).
    - **Citas:** `01_principal.json` (`"disponible": "siempre"`): `"Busca la Llave de cuarzo en el cofre del molino, en el Sendero del Molino."` y `vado_well_open` (`"quien": "sela"`): `"Hace falta la Llave de cuarzo, escondida en el cofre del molino."` vs `vado_elder_oath`: `"La llave de cuarzo la escondí en el cofre del molino."` (y `HISTORIA.md`: `"aún sin la confesión del Anciano delante"`).
    - **Corrección mínima:** Ocultar la pista específica del cofre en `mq_well` y `vado_well_open` hasta que el Anciano confiese (registrando una marca al oír `vado_elder_oath`).

13. **La Abadesa adelanta el motivo de Maren antes de vencer al Rey Ciego (tensión con la regla de canon)**
    - **Archivos e IDs:** `20_abadesa.json` (`dialogos.abadesa_encargo`), `HISTORIA.md` (*Reglas para escribir* y punto 5).
    - **Citas:** `20_abadesa.json` (previo al Rey Ciego): `"Maren, la Nodriza, bajó al pozo hace veinte años para que no te tocara a ti. Ahora te toca a ti."` vs `HISTORIA.md`: `"Nada dice que Sela es la villana antes de vencer al Rey Ciego"` y punto 5: `"el Anciano dice «la madre de la niña», sin nombrar a Maren"`.
    - **Pregunta al autor:** ¿Se mantiene esta frase en `abadesa_encargo` o prefiere reservar la relación directa de Maren con Sela para `abadesa_revelacion` tras el Rey Ciego?

14. **`ile_espera` pide entregarle la llave a Ile, pero redirige al diálogo donde Sela abre el pozo sola**
    - **Archivos e IDs:** `21_ile.json` (`dialogos.ile_espera`), `03_vado_ceniza.json` (`dialogos.vado_well_key`).
    - **Citas:** `21_ile.json`: `"tráeme la llave de cuarzo. Sin ella no abro el pozo ni aunque me lo pidas de rodillas."` con `"va": "vado_well_key"` vs `03_vado_ceniza.json` (`vado_well_key`, hablante `"sela"`): `"La Llave de cuarzo encaja en el sello. Debajo se abre La Sima de Cuarzo."` (y en `vado_well` Sela abre el pozo sin hablar con Ile).
    - **Pregunta al autor:** ¿Debe Ile tener una respuesta propia al entregarle la llave, o se elimina de `ile_espera` la idea de que es ella quien abre el pozo?

15. **Comprar `Hoja de Vado` al Mercader no completa la misión `sq_vado_merchant`**
    - **Archivos e IDs:** `03_vado_ceniza.json` (`misiones.sq_vado_merchant`), `objetos.json` (`tiendas.shop_vado`).
    - **Citas:** `03_vado_ceniza.json`: `"resumen": "Compra equipo o un filo al Mercader de Vado Ceniza"`, `"completa": "tiene:weapon.quartz_dagger o tiene:armor.ash_vest o tiene:acc.swift_boots"` vs `objetos.json` (`shop_vado`): `"weapons": ["weapon.vado_blade", "weapon.quartz_dagger"]`.
    - **Corrección mínima:** Agregar `tiene:weapon.vado_blade o ` a la condición `completa` de `sq_vado_merchant`.

---
### Gravedad: Media

16. **`elemental_catalyst` cita a los «hostigadores», enemigo que no existe en los datos**
    - **Archivos e IDs:** `objetos.json` (`objetos.elemental_catalyst.description`), `enemigos.json`, `HISTORIA.md`.
    - **Citas:** `objetos.json`: `"Esencia mineral condensada de hostigadores y élites."` vs `HISTORIA.md`: `"Páramo, Brutos de ceniza, Hostigadores | No existen | Zona nueva y dos enemigos nuevos"`.
    - **Pregunta al autor:** ¿Se mantiene el texto esperando la llegada de los hostigadores o se cambia temporalmente a enemigos existentes?

17. **Ordo, Mara y Basto (canon) siguen sin nombre o sin existir en los diálogos**
    - **Archivos e IDs:** `00_voces.json` (`mercader`, `recaudador`), `02_sendero_molino.json`, `03_vado_ceniza.json`, `HISTORIA.md`.
    - **Citas:** `00_voces.json`: `"Mercader de Vado Ceniza"` y `"Recaudador del Peaje"` (y sin rastro de Basto) vs `HISTORIA.md`: `"Recaudador y mercader | Sin nombre | Ordo y Mara"`, `"Abadesa, Ile, Basto | No existen | Con diálogos completos"`.
    - **Corrección mínima:** Aplicar los nombres Ordo y Mara en `00_voces.json`, `02_sendero_molino.json` y `03_vado_ceniza.json` (como indica el apartado A de `HISTORIA.md`); Basto queda pendiente de su diálogo.

18. **El Anciano y el Altar de Vado hablan de custodios como vivos aunque ya estén derrotados**
    - **Archivo e IDs:** `03_vado_ceniza.json` (`dialogos.vado_elder_oath`, `dialogos.vado_altar_cleared`).
    - **Citas:** `vado_elder_oath`: `"Tres custodios sostienen la vigilia: el [[q:mq_centinela:Centinela de Cuarzo]]... [[q:mq_maren:Maren, Nodriza de la Sima]] y [[q:mq_rey_ciego:El Rey Ciego]]"` (sin variantes si alguno ya murió); `vado_altar_cleared`: `"quedan [[q:mq_maren:La Sima de Cuarzo]]... y [[q:mq_rey_ciego:Alto Sello]]"` (aun si Maren cayó antes que el Centinela).
    - **Corrección mínima:** Añadir líneas condicionales en `vado_altar_cleared` y `vado_elder_oath` verificando `vencido:maren` y `vencido:rey_ciego`.

19. **Contradicción en la debilidad del Rey Ciego entre textos y `enemigos.json`**
    - **Archivos e IDs:** `01_principal.json` (`misiones.mq_rey_ciego.pasos[0]`), `04_alto_sello.json` (`dialogos.alto_cleric_2`), `enemigos.json` (`arquetipos.rey_ciego`).
    - **Citas:** `01_principal.json`: `"(débil a Cristal y Fuego)"` y `04_alto_sello.json`: `"Prepara fuego, cristal y bálsamos"` vs `enemigos.json`: `"weakness": "crystal", "weaknessLabel": "Cuarzo / Alba"`.
    - **Pregunta al autor:** Confirmar si el segundo elemento débil en texto debe decir `"Alba"` o `"Fuego"`, y unificar `"Cristal"` vs `"Cuarzo"` para el elemento `crystal`.

20. **`centinela` promete debilidad a Escarcha en los textos, pero su `weakness` en datos es `lightning`**
    - **Archivos e IDs:** `enemigos.json` (`arquetipos.centinela`), `objetos.json` (`armas.weapon.frost_fang.nextAction`), `03_vado_ceniza.json` (`dialogos.vado_elder_rumor`).
    - **Citas:** `enemigos.json`: `"weakness": "lightning", "weaknessLabel": "Tormenta / Escarcha"` vs `objetos.json`: `"aprovechar su escarcha contra el [[gold:Centinela de Cuarzo]]"`.
    - **Pregunta al autor:** Confirmar si el Centinela tiene debilidad real a `frost` además de `lightning` o si hay que corregir `weaknessLabel` y las pistas.

21. **`blind_king_crown` sigue como llave del altar en datos y comparte icono con `eternal_regalia`**
    - **Archivos e IDs:** `objetos.json` (`objetos.blind_king_crown`, `equipos.armor.eternal_regalia`), `04_alto_sello.json` (`personajes.mother_altar`), `DECISIONES.md` (26-12 noche y 27-12 tarde).
    - **Citas:** `objetos.json`: `"icon": "assets/icons/armor_eternal_regalia.png"`, `"Su peso sella el derecho de la Cuarta ante el Cristal Madre."` vs `DECISIONES.md`: `"El Rey Ciego da la mejora de niveles y su armadura"` (`eternal_regalia`, ya `"coronada por una diadema de cuarzo puro"`).
    - **Pregunta al autor:** ¿Se elimina `blind_king_crown` de `objetos.json` y de `mother_altar` al implementar los tres cristales y la entrega de `eternal_regalia`?

22. **`vein_core` y `crystal_shard_main` comparten el mismo icono**
    - **Archivo e IDs:** `objetos.json` (`objetos.vein_core.icon`, `objetos.crystal_shard_main.icon`).
    - **Citas:** Ambos usan `"icon": "assets/icons/item_crystal_shard_main.png"`.
    - **Pregunta al autor:** Asignar el icono nuevo de `vein_core` cuando apruebe uno de los borradores pendientes (anotado en `DECISIONES.md`).

23. **`seal_pass` promete un descuento con el Clérigo de Alto Sello que no figura en su diálogo**
    - **Archivos e IDs:** `objetos.json` (`objetos.seal_pass.nextAction`), `04_alto_sello.json` (`dialogos.alto_cleric`).
    - **Citas:** `objetos.json`: `"presenta tu registro ante el [[gold:Clérigo de Alto Sello]] para recibir descuento en el [[gold:Almacén de Alto Sello]]"` vs `04_alto_sello.json`: `alto_cleric` abre `"tienda:shop_alto_sello"` sin diálogo ni comprobación de `seal_pass`.
    - **Pregunta al autor:** Añadir una respuesta del Clérigo cuando el jugador porte `seal_pass` y confirmar que el descuento de la tienda corresponda a ese texto.

24. **Contradicción en `21_ile.json` sobre en qué momento Ile reconoce a Sela**
    - **Archivo e IDs:** `21_ile.json` (`dialogos.ile_saludo`, `dialogos.ile_final`).
    - **Citas:** `ile_saludo` (línea 1, antes de decir la palabra «sello» en la línea 2): `"No hace falta que me enseñes la palma; se te nota en cómo cierras el puño."` vs `ile_final`: `"Te reconocí el primer día... por cómo cerraste el puño sobre la marca cuando me oíste decir «sello»."`
    - **Corrección mínima:** Ajustar `ile_final` (o mover esa mención después de la línea 2 de `ile_saludo`) para que coincidan.

25. **Doble significado de «segundo despertar» entre el Clérigo y el canon**
    - **Archivos e IDs:** `04_alto_sello.json` (`dialogos.alto_cleric`), `HISTORIA.md`.
    - **Citas:** `04_alto_sello.json`: `"nadie sin la marca sobrevive al segundo despertar del Rey. Si cae de rodillas, aléjate..."` (fase de combate) vs `HISTORIA.md`: `"Hace 3 inviernos el Rey Ciego dio su sentencia ante la Abadesa y el Clérigo: es el «segundo despertar»."`
    - **Pregunta al autor:** ¿Se sustituye la expresión en el aviso de combate del Clérigo para reservar «segundo despertar» al suceso histórico de hace 3 inviernos?

26. **Escenario del Centinela («en el ruedo») y clima de Alto Sello (`"noche": true`) frente al canon**
    - **Archivos e IDs:** `01_principal.json` (`misiones.mq_centinela.pasos[0]`), `03_vado_ceniza.json` (`dialogos.vado_well_confirm`), `zonas.json` (`alto_sello`), `HISTORIA.md`.
    - **Citas:** `01_principal.json`: `"derrota al Centinela de Cuarzo en el ruedo"` vs `HISTORIA.md`: `"Arena del Centinela | Anfiteatro al aire libre | Cueva bajo Vega"`; y `zonas.json` (`alto_sello`): `"noche": true` vs `HISTORIA.md`: `"Alto Sello | Ruina nocturna | Abadía rica y limpia; la nave vieja, invadida por la veta"`.
    - **Corrección / pregunta:** Actualizar `"en el ruedo"` cuando la arena pase a cueva, y confirmar si `alto_sello` conservará `"noche": true` (por el bono nocturno de `Veredicto Nocturno`) o solo su nave vieja.

27. **Faltan rutas completas de retrato y sprite en `20_abadesa.json` y `21_ile.json`**
    - **Archivos e IDs:** `20_abadesa.json` (`voces.abadesa`, `personajes.abadesa`), `21_ile.json` (`voces.ile`, `personajes.ile`), frente a `00_voces.json`.
    - **Citas:** `20_abadesa.json` omite `"retrato"` e `"imagen"`; `21_ile.json` usa `"retrato": "ile"` e `"imagen": "ile"` en vez de rutas `"assets/ui/..."` y `"assets/sprites/..."`.
    - **Corrección mínima:** Poner las rutas definitivas de sus retratos y sprites al integrarlos en `assets/`.

28. **Salir de las tres salas de subjefes devuelve a Sela a la entrada de la zona padre, no a la puerta de la sala**
    - **Archivo e IDs:** `06_lugares.json` (`salidas.salida_balsa_hundida_marisma_sal`, `salida_camara_horno_cripta_ceniza`, `salida_abside_coro_capilla_escarcha`).
    - **Citas:** `salida_marisma_sal_balsa_hundida` está en `"x": -1, "z": 15`, pero `salida_balsa_hundida_marisma_sal` devuelve a `"llegaX": 15, "llegaZ": 0` (junto al portal hacia Vado); igual ocurre con Cámara del Horno (`-13, 15` vs `16.5, 0`) y Ábside del Coro (`3, 15` vs `0, -16.2`).
    - **Pregunta al autor:** ¿Es un atajo intencional hacia la salida de la zona o debe devolver a Sela frente a la puerta de cada sala?

29. **En `20_abadesa.json`, llegar por primera vez tras vencer a Centinela y Maren muestra el saludo inicial desfasado**
    - **Archivo e IDs:** `20_abadesa.json` (`personajes.abadesa.dialogo`, `dialogos.abadesa_saludo`).
    - **Citas:** `abadesa_encargo` exige `"marca:abadesa_conocida"`; si el jugador nunca le habló antes, entra a `abadesa_saludo` (`"No tengas prisa por subir..."`) y si elige `"Marcharse"` no recibe el encargo en esa conversación.
    - **Corrección mínima:** Quitar `"marca:abadesa_conocida"` de la condición de `abadesa_encargo` (o unir el saludo inicial en una variante previa al encargo).

30. **`sq_frost_fang` apunta a `"senala": "shrine_frost_fang"`, identificador ausente en `personajes`**
    - **Archivo e ID:** `02_sendero_molino.json` (`misiones.sq_frost_fang.senala`).
    - **Citas:** `"senala": "shrine_frost_fang"` (no aparece definido en `"personajes"` de los archivos de `contenido/historia/`).
    - **Corrección mínima:** Si el marcador de misión depende de `personajes`, declarar `shrine_frost_fang` o confirmar que lo resuelve el mapa.

---
### Gravedad: Baja

31. **Formas de «vosotros» en los carteles de las Minas de Cuarzo (el autor pide español latino neutral)**
    - **Archivo e IDs:** `05_parajes.json` (`dialogos.minas_pizarra`, `dialogos.minas_vagoneta`).
    - **Citas:** `minas_pizarra`: `"Apagad los tres faroles del salón y esperad». Debajo, otra letra: «No la despertéis. Se acuerda de nosotros»."`; `minas_vagoneta`: `"Apartaos de la vía cuando tiemble."`
    - **Corrección mínima:** Cambiar a ustedes: `"Apaguen ... y esperen"`, `"No la despierten"` y `"Apártense de la vía"`. *(Nota: se respeta `"vuestras monedas"` del Rey Ciego porque fue decisión explícita del autor en `HISTORIA.md` punto 6).*

32. **Falta de contracción y variación de mayúsculas en «El Rey Ciego»**
    - **Archivos e IDs:** `01_principal.json` (`mq_rey_ciego.pasos[0]` vs `resumen`), `objetos.json` (`weapon.night_verdict.nextAction`, `objetos.blind_king_crown.name`), `04_alto_sello.json` (`dialogos.altar_locked`).
    - **Citas:** `"derrota a El Rey Ciego"` (`01_principal.json`) y `"derrotado a [[q:mq_rey_ciego:El Rey Ciego]]"` (`04_alto_sello.json`) vs `"derrota al Rey Ciego"` (`01_principal.json` resumen) y `"Corona del Rey Ciego"` (`objetos.json`).
    - **Corrección mínima:** Unificar usando contracción (`al Rey Ciego`, `del Rey Ciego`).

33. **Mayúsculas inconsistentes en «La Sima de Cuarzo» y «Llave de cuarzo»**
    - **Archivos e IDs:** `05_parajes.json` (`sq_mines.pasos[2]` y `[3]`), `06_lugares.json` (`salida_minas_cuarzo_sima_cuarzo`), `03_vado_ceniza.json` (`vado_elder_oath`), `21_ile.json` (`ile_espera`), frente a `zonas.json` y `objetos.json`.
    - **Citas:** `"la Sima de Cuarzo"` (`05_parajes.json`, `06_lugares.json`) vs `"La Sima de Cuarzo"` (`zonas.json`, `01_principal.json`); `"llave de cuarzo"` (`vado_elder_oath`, `ile_espera`) vs `"Llave de cuarzo"` (`objetos.json`, `01_principal.json`).
    - **Corrección mínima:** Unificar a `"La Sima de Cuarzo"` y `"Llave de cuarzo"`.

34. **Separador decimal mixto (punto vs coma) y etiqueta de Pozo Sellado en Vado**
    - **Archivos e IDs:** `objetos.json` (`objetos.crystal_splinter.description` vs `armas.weapon.quartz_estoc.passive` y `equipos.acc.salt_shell.description`), `03_vado_ceniza.json` (`personajes.vado_well.etiqueta`, `dialogos.vado_elder_start.lineas[0]`).
    - **Citas:** `"+1.0 de barra ATB"` vs `"0,4 de ATB"` / `"VEL +0,4"`; en `vado_well`, la etiqueta cambia a `"Examinar el Pozo"` cuando `vencido:centinela` y sin llave, aunque `vado_well_open` dice `"El sello del Pozo sigue en su sitio"`; y `vado_elder_start` repite `"cruzar Vado Ceniza con esta ceniza"`.
    - **Corrección mínima:** Cambiar `+1.0` a `+1,0`, mantener `"Examinar el Pozo Sellado"` mientras el sello siga cerrado, y consultar al autor si desea pulir `"Vado Ceniza con esta ceniza"`.

---

### A) Erratas que se pueden corregir sin preguntar
- **Hallazgo 2:** Añadir la acción `dar:` faltante en `20_abadesa.json` cuando se defina el identificador de la pieza.
- **Hallazgo 10:** Ajustar la condición `completa` de `mq_well` en `01_principal.json` para que forzar hacia Vega no complete la bajada a La Sima.
- **Hallazgo 15:** Incluir `tiene:weapon.vado_blade` en la condición `completa` de `sq_vado_merchant` (`03_vado_ceniza.json`).
- **Hallazgo 17 (parcial):** Aplicar los nombres ya aprobados de **Ordo** y **Mara** en `00_voces.json`, `02_sendero_molino.json` y `03_vado_ceniza.json` (`HISTORIA.md` punto A).
- **Hallazgo 18:** Añadir líneas condicionales en `vado_altar_cleared` y `vado_elder_oath` (`03_vado_ceniza.json`) si Maren o el Rey Ciego ya cayeron.
- **Hallazgo 24:** Corregir la contradicción temporal entre `ile_saludo` e `ile_final` (`21_ile.json`) sobre el momento de pronunciar «sello».
- **Hallazgo 27:** Completar las rutas reales de retrato e imagen de `21_ile.json` y `20_abadesa.json` al subir los recursos.
- **Hallazgo 29:** Permitir acceder a `abadesa_encargo` en `20_abadesa.json` sin exigir hablar dos veces si Centinela y Maren ya cayeron.
- **Hallazgo 31:** Sustituir `Apagad`, `esperad`, `despertéis` y `Apartaos` (`05_parajes.json`) por español latino neutral (`Apaguen`, `esperen`, `despierten`, `Apártense`).
- **Hallazgo 32:** Unificar `a El Rey Ciego` -> `al Rey Ciego` (`01_principal.json`, `04_alto_sello.json`, `objetos.json`).
- **Hallazgo 33:** Unificar mayúsculas en `La Sima de Cuarzo` (`05_parajes.json`, `06_lugares.json`) y `Llave de cuarzo` (`03_vado_ceniza.json`, `21_ile.json`).
- **Hallazgo 34 (parcial):** Unificar `+1.0` a `+1,0` en `objetos.json` (`crystal_splinter`) y mantener `"Examinar el Pozo Sellado"` en `vado_well` mientras siga cerrado.

### B) Lo que debe decidir el autor
- **Hallazgos 1, 5, 6, 7 y 9:** Confirmar la transición completa al guion nuevo: Abadesa en Vega dando la mitad de la Esquirla (y Maren la otra mitad), puerta de Alto Sello con las tres llaves de los subjefes 4–6, condiciones exactas de los tres finales (incluido el pago de 1.500 monedas y `epilogue_paid`), y dónde quedan los tres cristales del altar.
- **Hallazgo 3:** Qué abre `gate.ash_crypt` (Cripta de la Ceniza) para no obligar a usar/romper el Pozo antes de ir por los tres fragmentos del Centinela.
- **Hallazgo 4:** Si `gate.frost_chapel` (Capilla de la Escarcha) se abre también al rechazar el peaje / vencer al Centinela o mediante una vía alterna.
- **Hallazgo 8:** Valores finales de `maxHp` y `atk` de `centinela`, `maren` y `rey_ciego` frente a los subjefes en `enemigos.json`.
- **Hallazgos 11, 12 y 14:** Cómo reacciona Ile al forzar el Pozo hacia Vega, si Ile abre físicamente el Pozo o lo hace Sela sola, y cuándo se desvela la ubicación del cofre del molino.
- **Hallazgo 13:** Si `abadesa_encargo` debe seguir nombrando que Maren bajó al pozo para salvar a Sela antes de vencer al Rey Ciego.
- **Hallazgo 16:** Si `elemental_catalyst` conserva la mención a «hostigadores» hasta que existan en `enemigos.json`.
- **Hallazgos 19 y 20:** Debilidad real del Centinela (`lightning` vs `frost`) y del Rey Ciego (`Cristal`/`Cuarzo` + `Alba`/`Fuego`).
- **Hallazgo 21 y 22:** Retiro o papel de `blind_king_crown` y nuevo icono para `vein_core`.
- **Hallazgos 23, 25, 26, 28, 30 y 34:** Reconocimiento de `seal_pass` en el Clérigo de Alto Sello; uso exclusivo de «segundo despertar» para el evento histórico; `"noche": true` en Alto Sello; posición de regreso de las tres salas de subjefes; definición de `shrine_frost_fang`; y posible ajuste de `"Vado Ceniza con esta ceniza"`.

## Status
Revisión de continuidad en modo solo lectura completada sobre `HISTORIA.md`, `DECISIONES.md`, `contenido/historia/*.json`, `finales.json`, `zonas.json`, `objetos.json`, `enemigos.json` y `20_abadesa.json`. Se reportaron 34 hallazgos verificados, sin modificar ningún archivo ni consultar otras carpetas.