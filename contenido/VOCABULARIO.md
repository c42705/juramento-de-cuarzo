# Vocabulario

Lista generada por `npm run contenido`. No se edita. Usa los nombres exactamente como aparecen aqui.

## Condiciones

Con `no ` delante se niegan. Con ` o ` en medio basta una. En una lista tienen que cumplirse todas.

- `siempre` siempre se cumple
- `vencido:centinela` ya se derroto a ese jefe
- `tiene:crystal_splinter:3` Sela lleva ese objeto, arma o equipo (con cantidad opcional)
- `monedas:150` tiene al menos esas monedas
- `noche` es de noche en el mundo (de 20:00 a 05:00)
- `nivel:20` Sela tiene al menos ese nivel
- `visitada:marisma_sal` ya entro alguna vez en esa zona
- `en:vega_cuarzo` esta ahora en esa zona
- `marca:peaje_pagado` se puso esa marca con el efecto marca
- `empezada:sq_ejemplo` la mision esta en marcha y sin terminar
- `hecha:sq_mill_toll` la mision ya se completo
- `objetivo:sq_ejemplo:2` la mision va por ese objetivo (el primero es el 1)
- `mecanismo:marisma_sal:i4_3` se resolvio esa pieza de una mazmorra (cofre, palanca, brasero)
- `por_recoger:rey_ciego` la reliquia de ese custodio sigue en el suelo

## Efectos

- `dar:potion_minor:2` entrega un objeto, arma o equipo y lo enseña en pantalla
- `quitar:crystal_splinter:3` retira objetos de la bolsa
- `monedas:-150` suma o resta monedas
- `exp:120` da experiencia
- `puntos:250` suma puntuacion
- `marca:ayudo_a_mara` recuerda algo para siempre; se consulta con la condicion marca
- `desmarca:ayudo_a_mara` olvida una marca
- `empieza:sq_ejemplo` pone en marcha una mision y la deja activa
- `receta:craft_ash_vest_t2` enseña una receta de forja
- `cura` devuelve toda la vida
- `tienda:shop_vado` abre una tienda (shop_vado o shop_alto_sello)
- `viaje:sima_cuarzo:0:16` lleva a Sela a una zona, en x y z
- `recarga` vuelve a montar la zona para que se vea un cambio
- `final` termina el juego con el final que toque
- `aviso:El molino vuelve a girar` mensaje corto en pantalla
- `nota:Mara: me debe un favor.` apunte en el diario

## Marcas del propio juego

`pozo_abierto`, `pozo_forzado`, `barrera_abierta`, `centinela_enfurecido`, `peaje_pagado`, `peaje_rechazado`, `peaje_plazos`, `capilla_grieta`, `capilla_abierta`, `rito_pagado`, `final_visto`, `vela_oeste`, `vela_este`, `vela_sur`, `velas_todas`, `llave_bosque`, `llave_minas`, `llave_cumbres`, `puesta_bosque`, `puesta_minas`, `puesta_cumbres`

## Jefes para `vencido`

`centinela`, `maren`, `rey_ciego`, `garza`, `mastin`, `confesor`, `viejo`, `perforador`, `juez`

## Voces (`quien`)

- `anciano` Anciano de Vado Ceniza
- `sela` Sela
- `mercader` Mercader de Vado Ceniza
- `recaudador` Recaudador del Peaje
- `clerigo` Clérigo de Alto Sello
- `marca_corteza` Marca en la corteza (sin retrato)
- `hacha` Hacha clavada (sin retrato)
- `tablon_salinero` Tablón del salinero (sin retrato)
- `tablon_torcido` Tablón torcido (sin retrato)
- `losa_camino` Losa del camino (sin retrato)
- `pizarra` Pizarra de la cuadrilla (sin retrato)
- `aviso_puntal` Aviso clavado en un puntal (sin retrato)
- `grieta_capilla` Grieta lateral de la Capilla (sin retrato)
- `abadesa` Abadesa de Alto Sello
- `pagina_libro` Página del Libro del Sello (sin retrato)
- `ile` Hermana Ile
- `basto` Molinero Basto

Gestos: solemne, serio, cauteloso, inquieto, severo, reverente.

## Imagenes de personaje

- `assets/sprites/npc_recaudador.png`
- `assets/sprites/npc_clerigo.png`
- `assets/sprites/npc_mercader.png`
- `abadesa`
- `ile`
- `basto`

## Objetos

- `potion_minor` Poción menor (consumible, 25 monedas)
- `potion_major` Poción mayor (consumible, 65 monedas)
- `antidote` Sal de Purga / Antídoto (consumible, 20 monedas)
- `balsamo_sal` Bálsamo de sal (consumible, 30 monedas)
- `resina_templada` Resina templada (consumible, 45 monedas)
- `diapason_cuarzo` Diapasón de cuarzo (consumible, 40 monedas)
- `venda_ceniza` Venda de ceniza (consumible, 35 monedas)
- `crystal_splinter` Astilla de cristal (consumible, 45 monedas)
- `resurrection_ember` Ascua de resurrección (consumible, 110 monedas)
- `quartz_dust` Polvo de cuarzo (material, 0 monedas)
- `cracked_bolt` Perno agrietado (material, 0 monedas)
- `elemental_catalyst` Catalizador Elemental (material, 0 monedas)
- `vein_core` Núcleo de Veta (material, 0 monedas)
- `quartz_key` Llave de cuarzo (clave, 0 monedas)
- `crystal_shard_main` Esquirla del Sello (clave, 0 monedas)
- `shard_half_abadesa` Mitad de la Esquirla (Abadesa) (clave, 0 monedas)
- `shard_half_maren` Mitad de la Esquirla (Maren) (clave, 0 monedas)
- `pagina_libro_sello` Página del Libro del Sello (clave, 0 monedas)
- `seal_pass` Salvoconducto del Sello (clave, 0 monedas)
- `blind_king_crown` Corona del Rey Ciego (clave, 0 monedas)
- `llave_ambar` Llave ámbar (clave, 0 monedas)
- `llave_violeta` Llave violeta (clave, 0 monedas)
- `llave_celeste` Llave celeste (clave, 0 monedas)
- `verdict_part_1` Parte del Veredicto (I) (clave, 0 monedas)
- `verdict_part_2` Parte del Veredicto (II) (clave, 0 monedas)
- `verdict_part_3` Parte del Veredicto (III) (clave, 0 monedas)

## Armas y equipo

- `weapon.cracked_sword` Espada Mellada
- `weapon.vado_blade` Hoja de Vado
- `weapon.quartz_dagger` Daga de Cuarzo
- `weapon.salt_saber` Sable Salino
- `weapon.ash_greatsword` Mandoble de Ceniza
- `weapon.quartz_estoc` Estoque de Cuarzo Puro
- `weapon.gray_resin_blade` Hoja de Resina Gris
- `weapon.deep_vein_saber` Sable de Veta Honda
- `weapon.high_watch_blade` Hoja de Vigía Alto
- `weapon.sun_edge` Filo del Alba
- `weapon.frost_fang` Colmillo de Escarcha
- `weapon.night_verdict` Veredicto Nocturno
- `armor.marked_rags` Harapos de la Marcada
- `armor.worn_coat` Casaca gastada
- `armor.ash_vest` Chaleco de ceniza
- `armor.sentinel_cuirass` Coraza del Centinela
- `armor.cloister_brigandine` Brigantina del Claustro
- `armor.frost_mantle` Manto de Escarcha
- `armor.gallery_plates` Placas de Galería
- `armor.bell_mail` Cota de la Campana
- `armor.eternal_regalia` Regalia del Sello Eterno
- `acc.none` Sin accesorio
- `acc.ember_ring` Anillo de ascua
- `acc.swift_boots` Botas veloces
- `acc.amber_heart` Corazón de ámbar
- `acc.salt_shell` Caracola del salinero
- `acc.summit_bell` Campana de la cumbre
- `acc.miner_lamp` Candil del minero
- `acc.dull_amber_seal` Sello de Ámbar Sordo
- `acc.geode_lens` Lente de Geoda
- `acc.silence_clapper` Badajo de Silencio
- `acc.ascenso` Diezmo de la Tercera Deuda

## Rivales que se pueden colocar

- `errante` Errante de Cuarzo (vive en prados_ceniza, vega_cuarzo, sendero_molino, sima_cuarzo, minas_cuarzo)
- `sabueso` Sabueso de Ceniza (vive en prados_ceniza, sendero_molino, cripta_ceniza)
- `acolito` Acólito del Sello (vive en vega_cuarzo, sendero_molino, cripta_ceniza)
- `errante_ceniza` Errante de Brasa (vive en cripta_ceniza, claustro_juicio)
- `vigia_escarcha` Vigía Glacial (vive en capilla_escarcha, cumbres_heladas)
- `sabueso_tormenta` Sabueso de Tormenta (vive en capilla_escarcha, claustro_juicio)
- `acolito_inquisidor` Inquisidor del Sello (vive en claustro_juicio)
- `minero` Minero Cristalizado (vive en minas_cuarzo)
- `capataz` Capataz Cristalizado (vive en minas_cuarzo)
- `guardian` Guardián Congelado (vive en cumbres_heladas)
- `lenador` Leñador de Piedra (vive en bosque_petrificado)
- `talador` Talador Centenario (vive en bosque_petrificado)
- `garza` Garza de Sal (vive en marisma_sal)
- `garza_vieja` Garza Centenaria (vive en marisma_sal)
- `viejo_ambar` Viejo del Ámbar (vive en raiz_padre)
- `perforador_geoda` Perforador de la Geoda (vive en veta_madre)
- `juez_campana` Juez de la Campana (vive en campanario_viento)

## Misiones que ya existen

- `mq_well` El Pozo de Vado Ceniza (principal)
- `mq_centinela` Primer Custodio · Centinela de Cuarzo (principal)
- `mq_maren` Segundo Custodio · Maren de la Sima (principal)
- `mq_llaves_sello` Las tres llaves del Sello (principal)
- `mq_rey_ciego` Tercer Custodio · El Rey Ciego (principal)
- `mq_altar` El Destino del Cristal Madre (principal)
- `sq_mill_toll` El Peaje del Molino (secundaria)
- `sq_frost_fang` Reliquia del Altar Helado (secundaria)
- `sq_vado_merchant` Pertrechos de Vado Ceniza (secundaria)
- `sq_forest` Los Años del Bosque (secundaria)
- `sq_marsh` La Barca del Salinero (secundaria)
- `sq_peaks` Tres Fuegos en la Cumbre (secundaria)
- `sq_mines` La Veta que Canta (secundaria)
- `sq_velas` Las velas de la vigilia (secundaria)

## Zonas

x crece hacia el este y z hacia el sur. Para poner a alguien, copia uno de los sitios libres.

### `vado_ceniza` Vado Ceniza

- Rivales: ninguno
- Salidas: `prados_ceniza`, `bosque_petrificado`, `marisma_sal`
- Personajes y letreros: `vado_altar_custodian`, `vado_well`, `vado_elder`, `vado_merchant`, `ile`
- Sitios libres: x 0, z 0 (centro, cerca de vado_elder); x 2, z -6 (norte, cerca de vado_elder); x -2, z 6 (sur, cerca de ile); x 4, z 5 (centro, cerca de vado_merchant); x -5, z -6 (norte, cerca de vado_elder); x 8, z -5 (este, cerca de vado_merchant); x -8, z 6 (sur oeste, cerca de ile); x 10, z 4 (este, cerca de vado_merchant)

### `prados_ceniza` Prados de Ceniza

- Rivales: `sabueso` Sabueso de Ceniza, `errante` Errante de Cuarzo
- Salidas: `vado_ceniza`, `vega_cuarzo`, `sendero_molino`, `cripta_ceniza`
- Sitios libres: x 0, z 0 (centro); x 0, z -6 (norte); x 6, z 0 (este); x 0, z 6 (sur); x -7, z 0 (oeste); x -6, z -6 (norte oeste); x -6, z 7 (sur oeste); x 6, z 7 (sur este)

### `vega_cuarzo` Vega de Cuarzo

- Rivales: `centinela` Centinela de Cuarzo, `errante` Errante de Cuarzo, `acolito` Acólito del Sello
- Salidas: `prados_ceniza`, `sima_cuarzo`, `claustro_juicio`, `alto_sello`
- Personajes y letreros: `abadesa_vega`
- Sitios libres: x -3, z -10 (norte); x 3, z -10 (norte, cerca de abadesa_vega); x -10, z 3 (oeste); x 10, z 3 (este); x -3, z 10 (sur); x 3, z 10 (sur); x -11, z -3 (oeste); x 11, z -3 (este)

### `sendero_molino` Sendero del Molino

- Rivales: `acolito` Acólito del Sello, `errante` Errante de Cuarzo, `sabueso` Sabueso de Ceniza
- Salidas: `altar_helado`, `prados_ceniza`, `capilla_escarcha`
- Personajes y letreros: `toll_collector`, `capilla_grieta`, `basto`
- Sitios libres: x -1, z 0 (centro, cerca de toll_collector); x 5, z 3 (centro, cerca de toll_collector); x 0, z -6 (norte, cerca de toll_collector); x -1, z 6 (sur, cerca de toll_collector); x 6, z -4 (este, cerca de toll_collector); x -7, z 4 (oeste, cerca de basto); x -7, z -6 (norte oeste, cerca de basto); x 5, z 9 (sur)

### `sima_cuarzo` La Sima de Cuarzo

- Rivales: `maren` Maren, Nodriza de la Sima, `errante` Errante de Cuarzo
- Salidas: `vega_cuarzo`, `minas_cuarzo`, `vado_ceniza`
- Sitios libres: x 0, z 0 (centro); x 0, z -6 (norte); x 6, z 0 (este); x 0, z 6 (sur); x -6, z -3 (oeste); x -6, z 3 (oeste); x 6, z -6 (norte este); x 6, z 6 (sur este)

### `alto_sello` Alto Sello

- Rivales: `rey_ciego` El Rey Ciego
- Salidas: `vega_cuarzo`
- Personajes y letreros: `mother_altar`, `alto_cleric`, `abadesa`
- Sitios libres: x 0, z 2 (centro); x -3, z -4 (centro, cerca de mother_altar); x 3, z -4 (centro, cerca de mother_altar); x -6, z 2 (oeste); x 6, z 2 (este); x 0, z 8 (sur); x -9, z -4 (oeste); x 9, z -4 (este)

### `cripta_ceniza` Cripta de la Ceniza

- Rivales: `errante_ceniza` Errante de Brasa, `acolito` Acólito del Sello, `sabueso` Sabueso de Ceniza
- Salidas: `prados_ceniza`, `camara_horno`
- Sitios libres: x -5, z -3 (centro); x 5, z -3 (centro); x -5, z 3 (centro); x 5, z 3 (centro); x -1, z 9 (sur); x 11, z -1 (este); x -11, z -3 (oeste); x 11, z 7 (sur este)

### `capilla_escarcha` Capilla de la Escarcha

- Rivales: `vigia_escarcha` Vigía Glacial, `sabueso_tormenta` Sabueso de Tormenta
- Salidas: `sendero_molino`, `abside_coro`
- Sitios libres: x -1, z -1 (centro); x -1, z 5 (centro); x 5, z 3 (centro); x 5, z -5 (centro); x -7, z -1 (oeste); x -5, z -7 (norte); x -7, z 5 (oeste); x 1, z -11 (norte)

### `claustro_juicio` Claustro del Juicio

- Rivales: `acolito_inquisidor` Inquisidor del Sello, `sabueso_tormenta` Sabueso de Tormenta, `errante_ceniza` Errante de Brasa
- Salidas: `vega_cuarzo`, `cumbres_heladas`
- Sitios libres: x 1, z -3 (centro); x 1, z 3 (centro); x -5, z -1 (centro); x -5, z 5 (centro); x 1, z 9 (sur); x 9, z 3 (este); x -11, z -1 (oeste); x -11, z 5 (oeste)

### `bosque_petrificado` Bosque Petrificado

- Rivales: `lenador` Leñador de Piedra, `talador` Talador Centenario
- Salidas: `vado_ceniza`, `raiz_padre`
- Personajes y letreros: `bosque_anillos`, `bosque_raices`
- Sitios libres: x -3, z 3 (centro); x -1, z -5 (centro); x 5, z -3 (centro); x 5, z 3 (centro); x -1, z 9 (sur); x -9, z -5 (oeste, cerca de bosque_raices); x -9, z 7 (sur oeste, cerca de bosque_raices); x 7, z 9 (sur este)

### `marisma_sal` Marisma de Sal

- Rivales: `garza` Garza de Sal, `garza_vieja` Garza Centenaria
- Salidas: `vado_ceniza`, `balsa_hundida`
- Personajes y letreros: `marisma_compuertas`, `marisma_costra`
- Sitios libres: x 3, z -1 (centro, cerca de marisma_costra); x -1, z 5 (centro, cerca de marisma_costra); x 5, z -7 (norte); x -9, z -1 (oeste); x 9, z -1 (este, cerca de marisma_compuertas); x -9, z 5 (oeste); x 11, z 5 (este, cerca de marisma_costra); x 3, z -13 (norte)

### `cumbres_heladas` Cumbres Heladas

- Rivales: `guardian` Guardián Congelado, `vigia_escarcha` Vigía Glacial
- Salidas: `claustro_juicio`, `campanario_viento`
- Personajes y letreros: `cumbres_losa`, `cumbres_lago`
- Sitios libres: x 1, z -3 (centro, cerca de cumbres_lago); x -5, z -1 (centro); x -1, z 5 (centro, cerca de cumbres_lago); x -5, z -7 (norte); x 5, z 9 (sur, cerca de cumbres_lago); x -11, z 1 (oeste); x 9, z -7 (norte este); x -7, z 11 (sur oeste, cerca de cumbres_losa)

### `minas_cuarzo` Minas de Cuarzo

- Rivales: `minero` Minero Cristalizado, `errante` Errante de Cuarzo, `capataz` Capataz Cristalizado
- Salidas: `sima_cuarzo`, `veta_madre`
- Personajes y letreros: `minas_vagoneta`, `minas_pizarra`
- Sitios libres: x -1, z -1 (centro, cerca de minas_vagoneta); x 5, z -1 (centro, cerca de minas_pizarra); x 1, z 5 (centro); x -7, z -1 (oeste); x -7, z 5 (oeste); x 7, z 5 (este, cerca de minas_pizarra); x 3, z -9 (norte, cerca de minas_vagoneta); x -1, z 11 (sur)

### `balsa_hundida` Balsa Hundida

- Rivales: `garza_blanca` Garza Blanca del Salar
- Salidas: `marisma_sal`
- Sitios libres: x 1, z -1 (centro); x -5, z 1 (centro); x 1, z 5 (centro); x -1, z -7 (norte); x 7, z -1 (este); x 5, z -7 (norte); x -7, z -5 (oeste); x 7, z 5 (este)

### `camara_horno` Cámara del Horno

- Rivales: `mastin_brasas` Mastín de Brasas
- Salidas: `cripta_ceniza`
- Sitios libres: x 1, z -1 (centro); x -5, z 1 (centro); x 1, z 5 (centro); x -1, z -7 (norte); x 7, z -1 (este); x 5, z -7 (norte); x -7, z -5 (oeste); x 7, z 5 (este)

### `abside_coro` Ábside del Coro

- Rivales: `confesor_pendulo` Confesor del Péndulo
- Salidas: `capilla_escarcha`
- Sitios libres: x 1, z -1 (centro); x -5, z 1 (centro); x 1, z 5 (centro); x -1, z -7 (norte); x 7, z -1 (este); x 5, z -7 (norte); x -7, z -5 (oeste); x 7, z 5 (este)

### `altar_helado` Altar Helado

- Rivales: ninguno
- Salidas: `sendero_molino`
- Sitios libres: x -1, z -1 (centro); x 5, z -1 (centro); x -1, z 5 (centro); x -1, z -7 (norte); x -7, z -1 (oeste); x 5, z 5 (centro); x 5, z -7 (norte); x -7, z -7 (norte oeste)

### `raiz_padre` Raíz del Árbol Padre

- Rivales: `viejo_ambar` Viejo del Ámbar
- Salidas: `bosque_petrificado`
- Sitios libres: x 1, z -1 (centro); x -5, z 1 (centro); x 1, z 5 (centro); x -1, z -7 (norte); x 7, z -1 (este); x 5, z -7 (norte); x -7, z -5 (oeste); x 7, z 5 (este)

### `veta_madre` Cámara de la Veta Madre

- Rivales: `perforador_geoda` Perforador de la Geoda
- Salidas: `minas_cuarzo`
- Sitios libres: x 1, z -1 (centro); x -5, z 1 (centro); x 1, z 5 (centro); x -1, z -7 (norte); x 7, z -1 (este); x 5, z -7 (norte); x -7, z -5 (oeste); x -5, z 7 (sur)

### `campanario_viento` Campanario del Viento

- Rivales: `juez_campana` Juez de la Campana
- Salidas: `cumbres_heladas`
- Sitios libres: x 1, z -1 (centro); x -5, z 1 (centro); x 1, z 5 (centro); x -1, z -7 (norte); x 7, z 1 (este); x 5, z -7 (norte); x -7, z -5 (oeste); x -5, z 7 (sur)
