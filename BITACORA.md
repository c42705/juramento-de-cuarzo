# Bitácora · Juramento de Cuarzo

Estado al 24-12-2026. Marcas: `[x]` hecho y comprobado · `[~]` empezado · `[ ]` pendiente · `[?]` espera decisión.
Al terminar una tarea: marcarla, anotar cómo se comprobó y añadir una línea al registro del final.

## Decisiones tomadas
- El arte sale de los dibujos del proyecto (hojas, iconos, ilustraciones), nunca de primitivas 3D.
- Sela es modular: cuerpo + arma + brazo. Una armadura o arma nueva no obliga a redibujar animaciones.
- El brillo y las partículas se calculan en vivo; los sprites van sin efectos pintados.
- Las cinemáticas se generan con código y se exportan a vídeo; sin generadores de vídeo de pago.
- Rendimiento mínimo: 60 fps a 1080p en la MX150 (medido: ~60 a 1600x900 en ocho zonas; Prados de Ceniza varía entre 47 y 61, pendiente).

## 1. Batalla en el juego  ← PRIORIDAD
- [x] Seis armas, seis armaduras, perfil / frente / espalda (`tools/sela/`, `assets/sela/`)
- [x] Sela y combate nuevos dentro del juego (`selaRig.ts`, `impactVfx.ts`): probado con sabuesos y Centinela
- [x] Retirado el medio aro gris antiguo; destellos rebajados para que se vea a Sela y al enemigo
- [x] Avisos de ataque con runas; aro de parada enderezado
- [?] Equilibrio: el golpe tarda 0,1-0,2 s en salir (se decide jugando)
- [x] Escudo de cristal (`shieldVfx.ts`): se forma, encaja, se agrieta y estalla; poses de guardia, encaje y desvío
- [x] Corregido: el parry perfecto no aturdía nunca a los custodios (el golpe no decía quién atacaba)
- [x] Diagonal: inercia, derrape, inclinación, espalda al subir en diagonal; los golpes salen hacia donde se apunta
- [x] Árbol de combos J/K (`src/data/combos.ts`): 26 eslabones, 11 remates, siete animaciones nuevas (revés, tajo ascendente, ráfaga, molinete, martillo, clavar, arte); poses en `tools/sela/exportar.py`, revisión con `tools/sela/poses.py`
- [x] Habilidades: arte del arma (L), estocada fugaz (atacar en la esquiva), contragolpe (atacar tras un parry)
- [x] Legendarias (`legendVfx.ts`): cada golpe carga Quemadura, Escarcha o Marcado y el remate lo hace estallar (Ignición, Fractura, Veredicto)
- [x] El golpe fuerte ya no aturde siempre: llena más la barra de tambaleo (antes bloqueaba a los custodios sin fin)
- [x] Derrota de custodios: rodilla en tierra, se cargan de luz, se vuelven ceniza y el viento se la lleva (con esquirlas, plumas o brasas según quién)
- [x] Partículas con forma propia (`src/systems/formas.ts`): esquirla, brasa, ceniza, gota, pluma, copo, hoja, luna, cruz, polen
- [x] Entre fases el custodio recupera fuerzas: energía que acude, latidos de runas y barra que se llena; también antes de la fase III
- [x] Fase III más dura: vida completa, legendarias al 60 % y 6 s sin poder tumbarlo tras un tambaleo. De 6 s a unos 37 golpeando sin parar (`demo.mjs dura jefe:arma`)
- [x] `prueba/index.html` abre con doble clic; se rehace con `node tools/prueba.mjs`. Pruebas: `tools/pruebas/demo.mjs` (exhibe, combos, arbol, derrota, perfil). La prueba 2D antigua está en `prueba/anterior/`
- [x] Arte del arma en mando (R2, reasignable) y pantalla táctil (botón «Arte»), además de la tecla L
- [ ] Equilibrio de daño de combos y estados, jugando a mano
- [x] Vista de tres cuartos en diagonal: hacia la cámara y hacia el fondo
- [x] Ataques de frente y de espaldas
- [ ] Retirar las hojas antiguas `sela_*.png`

## 2. Cinemáticas (miniproyecto aparte: `../juramento-cinematicas`)
- [x] Primeros borradores 2.5D (`cine/`): DESCARTADOS, calidad insuficiente
- [x] Muestra con el motor de VIGILIA (Godot): Final III, `./rodar.sh video 1920x1080`
- [x] Visto bueno a la muestra (24-12-2026): estilo y montaje aprobados
- [x] Escenarios de los finales en 3D (`scripts/decorado.gd`: arena, risco, sima, aldea): visto bueno 25-12-2026
- [x] Sela retocada (`./sela.sh`; ficha con `./ficha.sh`): cara más afilada, ojos que miran y parpadean, dedos, 11 expresiones, boca con dientes
- [x] Sela con cabello blanco: encanece en plano (`Pilgrim.canas(k, palidez)`), con corona de escarcha
- [x] Director de escena (`scripts/director.gd`, tabla `GUION`): recorrido de cámara, cambio de foco, actuación, voz, luz y efectos por plano
  - `./director.sh hoja N [planos]` hoja de contacto · `toma N plano 1920x1080 1.5,4` segundos sueltos · `rueda N planos 1920x1080` fotogramas · `nave 3 0,1,2,3,4 1920x1080` los planos de la nave
  - `python3 -I tools/montaje.py N` une planos, mezcla el sonido y pone subtítulos → `salida/final_N.mp4`
- [x] Efectos animados: grietas que laten, estallido con 170 fragmentos, onda de choque, cristales que brotan en el valle, cadenas y runas, escarcha, vaho, niebla que se come la calle, grano y viñeta
- [x] Voz de Sela sin conexión: Piper, `es_ES-sharvard-medium` (`tools/voz.py`). El corpus Sharvard es CC-BY 3.0: hay que citarlo en los créditos
- [x] Final I, Final II y Final III montados en 1080p con voz, música, pasos, ambiente y subtítulos
- [ ] Visto bueno a los tres vídeos; sustituir las diapositivas en el juego
- [ ] Pendiente menor: la vaina roza la capa y el reposabrazos del trono

## 3. Monstruos
Cada uno: reposo, avance, aviso, ataque, daño y muerte.
- [x] Sabueso · [x] Errante · [x] Acólito (25-12-2026: huesos, tres ataques cada uno y derrota en ceniza; las cuatro variantes heredan todo)
- [ ] Efectos de impacto propios por enemigo

## 4. Custodios
Dibujos cortados en piezas (`tools/jefes/cortar.py`) y movidos con huesos y muelles (`src/systems/bossRig.ts`).
- [x] Centinela, Maren y Rey Ciego articulados: tajo, revés, estocada, giro, salto, conjuro, nova, arrodillado, aturdido, rugido
- [x] Tamaño por fase: 2,25 / 3,9 / 5,6 m (`BOSS_TALLA` en main.ts), con alcance, cuerpo y cámara a juego
- [x] Encadenan un golpe más por fase (Centinela y Maren 1/2/3, Rey Ciego 2/3/4), el último de la fase III rojo e imparable; giro y salto desde la fase II
- [x] Despiece desde las hojas de arte (`referencias/<jefe>`): `python3 tools/jefes/hoja.py centinela|maren|rey_ciego_1|rey_ciego` recorta, y `src/data/jefesLibreto.ts` guarda poses y ataques. Ficha rápida: `node tools/pruebas/rig.mjs rey_ciego "tajo@2,nova@3" 312`
- [x] Rey Ciego: remate Verdugo (mandoble al suelo con grieta en cruz), espada clavada, tajo ascendente, satélites en órbita (fase III)
- [x] Maren: flota, alas, incensario colgante; Furia Abisal (alas moradas, más ritmo) al bajar del 15 % en fase III
- [x] El círculo de aviso se veía tapado por la tarima en Alto Sello; el dintel de la puerta se oculta durante el duelo
- [x] Fase I del Centinela en ámbar dorado, a juego con «Vigilia de Ámbar» (la hoja original es azul; se tiñe en `hoja.py`)
- [ ] Pose vertical del Rey en fase III: dorada por código a partir de la fase II, no hay dibujo propio
- [ ] Presentación y derrota propias
- [?] Dificultad: medida con Sela quieta, falta jugarla

## 5. Mundo
Sistema en `src/world/scenery.ts`; recursos en `assets/world/`, generados con `tools/mundo/exportar.py` (fuentes CC0 de Poly Haven).
- [x] Suelos que mezclan hierba, tierra y piedra con bordes irregulares, en las nueve zonas
- [x] Pinos, árboles, arbustos, helechos, rocas y hierba que Sela aparta; la copa se abre si la tapa
- [x] Vado Ceniza: casas de entramado, pozo, muros, barriles, cajas, faroles
- [x] Cristales, pilares, altares y portales; contraluz en personajes; suelo mojado con lluvia
- [x] Estilo del mundo en pixel art: los cuatro se eligen en Ajustes; muestra en `prueba/estilos.html` (`tools/mundo/pieles.py`, `node tools/estilos.mjs`). El motor ya admite `Scenery.load(..., 'b')`
- [x] Mazmorras con trazados interesantes: obstáculos, puertas y bloques destruibles (25-12-2026, ver más abajo)
- [x] Interiores (Cripta, Capilla, Claustro, Alto Sello): les faltaban paredes, columnas y objetos propios
- [x] Bordillos y escalones como en `referencias/plaza.png`
- [x] Repetición visible en las losas grandes (en interiores: paños de 2 m; al aire libre sigue igual)

## 6. Mapa y biomas
- [ ] Ampliar las zonas actuales
- [?] Lista de biomas nuevos (propuesta: bosque petrificado, marisma de sal, minas de cuarzo, cumbres heladas)
- [ ] Por bioma: suelo, vegetación, clima, música, un enemigo propio y un secreto

## 7. Base técnica
- [x] Código recuperado y compilable sin internet (`npm run build`, `npm run dev`, `npm run check`)
- [x] Control de versiones: git local desde el 25-12-2026, con copia privada en GitHub
- [x] Archivos gigantes divididos (25-12-2026, ver más abajo)
- [x] Partida completa de principio a fin (25-12-2026): un robot juega con teclas reales hasta los tres finales, `tools/pruebas/partida.mjs pagar|rechazar|ignorar` (≈1 min cada una)
- [ ] Disco: quedan unos 15 GB libres (25-12-2026, por la tarde)
- [x] Copia del juego fuera de este disco (25-12-2026): repositorio privado `github.com/c42705/juramento-de-cuarzo`

## Orden acordado (25-12-2026)
El usuario pidió estas cuatro cosas mientras revisa los guiones de los finales. Van en este orden:
1. [x] Partida completa y enemigos: recorrer el juego de principio a fin y corregir lo que falle; después, borrador de Sabueso, Errante y Acólito con huesos, avisos y ataques nuevos (enseñarlo antes de integrarlo).
2. [x] Interiores de mazmorras: paredes, columnas y objetos propios para Cripta, Capilla, Claustro y Alto Sello; bordillos, escalones y losas sin repetición.
3. [x] Pulir a Sela en combate: ataques de frente y de espaldas, vista de tres cuartos en diagonal, arte del arma en mando y pantalla táctil.
4. [x] Biomas nuevos (elegidos los cuatro, en este orden): [x] Minas de Cuarzo · [x] Cumbres Heladas · [x] Bosque Petrificado · [x] Marisma de Sal. Sus rivales, integrados también (ver «Rivales de los biomas»).

Aparte: cabeza de Sela en 3D (desde el 26-12-2026 a las 14:00) y, cuando cierre los guiones, finales más largos con voces de ElevenLabs.
Del usuario: guiones, claves de ElevenLabs, jugar para opinar de dificultad y daño, y dónde guardar una copia.

## Registro
- 24-12-2026 · Combate de prueba, seis armas, seis armaduras, correr y caminar rehechos.
- 24-12-2026 · Vistas de frente y espalda. Integración en el juego escrita y puesta en pausa.
- 24-12-2026 · Borradores 2.5D de los finales: descartados.
- 24-12-2026 · Mundo nuevo en las nueve zonas, batalla integrada, HUD aligerado (50 → 60 fps con jefes).
- 24-12-2026 · Muestra del Final III con el motor de VIGILIA.
- Pruebas: `node --experimental-websocket tools/pruebas/juego.mjs zonas|pelea`.
- 24-12-2026 · Batalla: custodios con huesos y crecimiento, escudo, parry y diagonal. Pruebas: `tools/pruebas/juego.mjs jefes|ritmo|crecer|fps|sela|zonas`, sin errores.
- 24-12-2026 · Combos largos, legendarias con estado y prueba de batalla en `prueba/index.html`. Comprobado: 26 cadenas con teclas reales, ciclo I-II-III-derrota de Centinela y Rey Ciego (Maren hasta la fase II), sin errores de JS; 40-60 fps en combate a 1600x900 según la carga del equipo.
- 25-12-2026: los tres custodios rehechos desde las hojas de referencia, con vistas de frente, perfil y espalda y poses clave por fase.

- 25-12-2026 (tarde): partida completa probada. Corregido: noche casi negra (ahora luna azul: negro puro del 51-65 % al 8-10 % de la imagen), códigos internos `(gate.x)` en los avisos de puerta, y dos relojes de los custodios que seguían corriendo con el menú abierto (voz entre fases y 6 s sin tambaleo).
- Dato para equilibrar: el Final I pide 150 monedas y un enemigo común da unas 2,3 (unos 65 enemigos). Los cofres de Cripta y Claustro dan 140 entre los dos. Golpe más fuerte recibido, sobre 120 de vida: Centinela 28-33, Maren 38, Rey Ciego 55.

## Estilo del mundo elegible (25-dic-2026)
- Menú > Sistema > Estilo del mundo: Pintado (`hoy`), Píxel fino (`a`), 16 bits (`b`, el inicial), Retro (`c`). Lista y valor inicial en `src/data/estilos.ts`; se guarda en ajustes (`worldStyle`).
- `main.ts`: `cambiaEstilo` carga el estilo la primera vez y llama a `montaDecorado`, que rehace solo el decorado; enemigos, vida y posición no cambian.
- Pinos, árboles y arbustos de B y C: `node --experimental-websocket tools/pruebas/estilos.mjs hornea` retrata los árboles 3D en `tools/mundo/arboles/`; `python3 -I tools/mundo/pieles.py b c` los pasa a píxeles.
- Pruebas: `tools/pruebas/demo.mjs ajustes` (menú y recarga) y `demo.mjs estilos hoy,b` (cambio en combate y zonas).

## Archivos divididos (25-dic-2026)
- `src/main.ts` (6.416 → ~660): arranque, bucle y campos. Lo demás en `src/juego/`: escena, misiones, botin, entrada, combateSela, dano, enemigos, custodios, efectos, menus, simulacion, consola, comun.
- `src/ui/hud.ts` (4.371 → ~370) y `src/ui/hud/`: ajustes, avisos, combate, dialogos, menu, pestanas, sistema, tienda, finales, comun.
- `src/world/zones.ts` (1.234 → 99) y `src/world/zonas/`: un archivo por zona, más comun (`Obra` es lo que recibe cada zona).
- CSS de `index.html` (5.443 → 429) en `estilos/*.css`; el orden de los `<link>` importa.
- Método nuevo de la clase: `export function nombre(this: JuramentoGame, …)` en su módulo; se suma solo (Object.assign al final de main.ts). No repetir nombres entre módulos.
- Para comprobar que mover código no altera las zonas: `demo.mjs huella archivo.json` antes y después, y comparar.

## Mazmorras (25-dic-2026)
- Cripta (llave y guardianes), Capilla (dos cristales) y Claustro (cristal alterno con barreras rosas y azules). Los planos son letras en `src/data/mazmorras.ts` (leyenda arriba del archivo): se rediseñan editando el dibujo.
- `src/world/zonas/plano.ts` levanta muros y piezas; `src/juego/mazmorra.ts` pone las reglas (choques, llaves, puertas, trampas, rumbo de enemigos).
- Lo resuelto se guarda en `progress.mazmorras`; bloques, barriles y enemigos vuelven al entrar de nuevo. Bajo techo no hay lluvia ni tormenta.
- Pruebas: `node tools/pruebas/mazmorras.mjs` (el plano se puede terminar y nadie queda encerrado), `juego.mjs mazmorras [zona]` (un robot la juega entera), `juego.mjs vistas zona:x:z,…` (fotos), `demo.mjs mazmorras`.

## Enemigos corrientes con huesos (25-dic-2026)
- Salen de sus dibujos originales: `python3 tools/jefes/bichos.py` los corta (atlas `assets/jefes/bichos.webp` y `src/data/bichosVistas.ts`). Motor: `src/systems/bichoRig.ts`. Poses y golpes: `src/data/bichosLibreto.ts`.
- `src/juego/bichos.ts`: qué ataque eligen, distancias, avisos, daño y espera. De cerca: mordisco; picazo y barrido; mazazo y revés. De lejos (nuevos): salto, aullido, brote de cuarzo y llamarada. El aviso se cierra justo en el impacto.
- El aullido da prisa a los que lo oyen (9 m, 5 s) y se corta golpeando al Sabueso. Los especiales nunca salen dos a la vez (1,1 s entre uno y otro). Vigía de Escarcha e Inquisidor lanzan hielo y noche en vez de fuego.
- La tormenta ya no vela la imagen: enfría el color y su niebla baja de 0,042 a la de la zona + 0,012.
- Pruebas: `juego.mjs comunes [clase,…]` (pega, se esquiva, se para, muere), `juego.mjs grupo` (fluidez; `LIBRE=1` sin tope), `juego.mjs negros`. Borrador para mirar: `prueba/enemigos.html` (`node tools/enemigos.mjs`).
- Medido: seis enemigos cuestan 1,4 ms más por cuadro que antes; más de 90 fps sin tope. Las tres rutas completas, 0 fallos.

## Interiores (25-dic-2026)
- `tools/mundo/interiores.py` dibuja el atlas en píxel 16 bits (`assets/world/interior.png` y lo que brilla en `interior_luz.png`); `src/world/zonas/interiores.ts` lo coloca.
- El muro del fondo de cada sala sube a 3 m (detrás solo hay más muro: no tapa nada). Zócalo, columnas en esquinas y pilastras: cuadradas en la Cripta, ochavadas en la Capilla, redondas en el Claustro.
- Cripta: nichos con calaveras y urnas, antorchas, sarcófagos. Capilla: vidrieras, pendones, carámbanos, bancos. Claustro: estanterías, pendones, atriles. Alto Sello: borde labrado del estrado, escalones, alfombra en la antesala y muro con vidrieras.
- Muebles: letra `s` en el plano; estorban el paso. Suelo: `paneles` en `deco.ground` gira y desplaza las losas por paños.
- El ruedo del Rey Ciego se deja sin alfombra: sobre rojo oscuro no se le distinguía.
- Los bordillos quedan por debajo de los avisos de ataque (0,06 m).
- **Fallo antiguo corregido:** si la quemadura acababa una fase de un custodio que tenía otro estado encima, el juego se rompía (`updateEnemies`). Prueba: `juego.mjs quema`.
- Comprobado: planos terminables, el robot completa las 3 mazmorras, las 3 partidas completas sin fallos, los 4 estilos, y la misma fluidez que antes (sin límite: 54-60 / 72-81 / 96-106 / 106-117 fps; antes 42-56 / 77-80 / 100-105 / 109-114).
- Las pruebas piden `NODE_OPTIONS=--experimental-websocket` con Node 20.

## Sela en combate: frente, espaldas y tres cuartos (25-dic-2026)
- `tools/sela/golpes.py` saca los cuadros de frente (S) y de espaldas (N) de cada golpe a partir de las poses de perfil, con el mismo número de cuadros: el juego solo cambia de dónde los toma. También las diagonales `D` (hacia la cámara) y `U` (hacia el fondo). Hoja de revisión: `python3 golpes.py salida.png atk1S,runU [arma] [ropa]`.
- `python3 tools/sela/juego.py` rehace todas las hojas (513 cuadros × 6 armaduras y 6 armas; unos 10 minutos). `assets/sela` pasó de 6 a 15 MB; el juego solo carga la armadura y el arma puestas.
- `selaRig.ts`: `apunta()` decide la vista del golpe según hacia dónde está el rival; el molinete sigue mezclando vistas. `hundido` acerca la profundidad de Sela a la cámara para que el suelo no tape la hoja cuando apunta hacia fuera.
- Efectos (`golpeFrontal` en `combateSela.ts`): el arco cruza por delante o por detrás del rival y la estocada apunta a donde está, también en diagonal.
- Proyectiles con forma (`src/systems/proyectiles.ts`): ola, llama, carámbano, rayo, luna de noche y esquirla. Antes eran rombos que se veían cuadrados.
- Pruebas: `juego.mjs golpes [cadenas]` (`ROSA=S,N,SE…`, `ARMA=`), `rosa` (clip en las ocho direcciones; `SOLO=1` solo mide), `mando` (R2 y botón táctil), `proyectiles`, `GOLPES=1 … negros`.
- Comprobado: las 3 partidas completas sin fallos; misma fluidez que antes (sin límite: antes 98-101 fps, ahora 94-96).
- Por vigilar: una foto de prueba salió negra una vez; no se repitió en 2.160 cuadros de combate.

## Borrador de biomas (25-dic-2026)
- `prueba/biomas.html`: una captura por bioma hecha en el motor, con propuestas de peligro, rival y secreto. Nada de esto está en el juego todavía.
- `tools/biomas/fotos.sh [bioma,…]` lo rehace: `pinta.py` dibuja los suelos y láminas (píxel de 3,5 cm), `piezas.ts` tiene árboles de piedra, rocas talladas y capas de nieve o sal, y `biomas.ts` monta las escenas en el sitio de Prados de Ceniza.
- Los cuatro van a 60 fps. Solo están pensados para el estilo «16 bits»; al construir el elegido hay que dibujar sus suelos para los otros tres estilos.
- Ojo: la capa `mid` del suelo no aparece sobre bases muy claras (sal, nieve); el lago helado es una malla aparte (`charco`).

## Minas de Cuarzo (25-dic-2026)
- Se entra por el norte de la Sima, tras vencer a Maren (`gate.quartz_mines`). Es una mazmorra más: plano en `src/data/mazmorras.ts`, decorado en `src/world/zonas/minasCuarzo.ts` y reglas en `src/juego/biomas.ts`.
- Vagoneta de la galería norte: pasa sola, avisa 1,25 s (tiembla y se enciende la vía) y atropella a Sela y a los enemigos. No se puede parar con el escudo.
- Vagoneta cargada: se lanza de un golpe o con E, arrolla lo que pille y revienta el tapón del oeste. Si la partida se recarga a media carrera, vuelve a su sitio.
- Secreto: apagar los tres faroles del salón de la geoda abre la veta del sur (accesorio nuevo: Candil del minero). Misión secundaria «La Veta que Canta».
- Letras nuevas del plano: `=` vía, `v` vagoneta, `X` tapón, `l` farol que se apaga, `V` veta. `mazmorras.mjs` ya las entiende.
- Para otros biomas: `levantaPlano(o, entrada, viste)` acepta una `Ropa` que sustituye a los muros de sillería, y `macizo()` (`zonas/piezas.ts`) levanta la roca y la baja hacia la cámara para no tapar el paso.
- Texturas de los cuatro biomas: `python3 tools/mundo/biomas.py` (se dibujan una vez y salen para todos los estilos).
- Pruebas: `juego.mjs minas` (vagonetas, tapón, faroles, veta) y `juego.mjs mapa`. El robot de `partida.mjs` a veces moría contra el Rey Ciego, también en versiones anteriores: ahora se cura antes.
- Enemigos provisionales: los de siempre. El Minero Cristalizado necesita dibujo propio.

## Cumbres Heladas (25-dic-2026)
- Se sube por el norte del Claustro del Juicio (sin puerta). Plano en `src/data/mazmorras.ts`, decorado en `src/world/zonas/cumbresHeladas.ts`, reglas en `src/juego/clima.ts`.
- Hielo (`~`): Sela resbala (0,13 de agarre). Viento: cada 9 s avisa 1,5 s y sopla 2,8 s hacia un lado; pegada a la roca no empuja, y con el escudo empuja un tercio.
- Tres braseros (`i`) abren la puerta de hielo del santuario (`S`): accesorio nuevo, Campana de la cumbre. Cofre helado (`h`): solo lo libera el fuego (Chispa). Misión «Tres Fuegos en la Cumbre».
- `cubierta()` (`piezas.ts`) mezcla nieve sobre roca píxel a píxel; `fracturas()` dibuja grietas sin repetición. Sirven para sal y ceniza.
- `partida.mjs`: el robot ya ve los muros de las mazmorras y visita las Cumbres.

## Crítica visual con Gemini (25-dic-2026)
- Pedida por el usuario. Se pasan capturas de antes y después; se acepta lo que se confirma mirando la imagen.
- Aceptado: quitar el dibujo de adoquín de mina, hielo y sal; menos motas cian; faroles de aceite en postes de madera en vez de farolas de ciudad; rejillas con hueco oscuro; sombra al pie de los muros; muros del sur apagados; cristales menos quemados; nieve en sombra azul; juntas oscuras; pinos bien puestos; estandartes fuera de la roca.
- Rechazado: quitar el desenfoque de cámara (es el estilo elegido) y el «abismo» de las Minas (no existe; era un muro mal leído).
- Pendiente de valorar: suavizar la silueta de Sela tras los muros (afecta a todo el juego).
- Bosque y Marisma, dos rondas. Aceptado: taludes más oscuros que el suelo, trampa con grietas de ámbar que no se repiten en el camino, Árbol Padre sin roca dentro, barro sin manchas repetidas, balsa honda más oscura que el agua que se pisa, costra azulada y fina, montones de sal en las eras. Rechazado: quitar las rodajas de tronco (identidad del bosque) y suavizar bordes en píxel. El «orbe huérfano» de las Cumbres era la Chispa en vuelo.

## Bosque Petrificado y Marisma de Sal (25-dic-2026)
- Los dos salen de Vado Ceniza: Bosque al sur (`gate.petrified_forest`, tras el Centinela) y Marisma al oeste (abierta). Reglas en `src/juego/tierras.ts`; `lastre()` en `clima.ts`.
- Bosque: tierra rota (`%`) donde brotan raíces bajo quien se para (también hieren a los enemigos); tocones (`o`) que se despiertan de menos a más anillos (3, 5, 8) y abren el Árbol Padre (`S`): Corazón de ámbar. Misión «Los Años del Bosque».
- Marisma: agua (`~`) que frena, costra (`q`) que aguanta un paso y se rehace, dos compuertas (`i`) que vacían la balsa (`S`): Caracola del salinero. Misión «La Barca del Salinero».
- La casa suroeste de Vado se movió: tapaba el portal de la Marisma.
- `juego.mjs` termina con `RESULTADO modo: n bien, m fallos` y sale con código 1 si algo falla o el probador se rompe (antes un probador roto parecía un aprobado).

## Rivales de los biomas (25-dic-2026)
Siete rivales con huesos y golpes propios, dos aspectos por bioma: el corriente y el veterano (más vida y más daño). Decisión del usuario: «Vamos a integrar todas».

| Bioma | Corriente | Veterano | Golpes |
|---|---|---|---|
| Minas de Cuarzo | Minero (dibujo B) | Capataz (A) | mazazo, gancho, cuarzo que brota |
| Cumbres Heladas | Guardián (B) | no hay dibujo A | estocada, tajo, embate con escudo |
| Bosque Petrificado | Leñador (B) | Talador Centenario (A) | hachazo, siega, raíces que brotan |
| Marisma de Sal | Garza (B) | Garza Centenaria (A) | picotazo, aletazo, salto |

- **Escudo del Guardián:** de frente solo pasa el 35 % del daño (60 % con fuego). Se abre cuando ataca, por la espalda, o con un golpe cargado o un remate, que le rompe la guardia. Está en `paraEscudo()` de `src/juego/bichos.ts`.
- **Dibujos:** originales en `arte/rivales/`, limpios en `arte/rivales/recorte/`. El corte en piezas está en `tools/jefes/rivales.py`; `python3 tools/jefes/bichos.py` rehace el atlas `assets/jefes/bichos.webp` y `src/data/bichosVistas.ts` (≈26 s).
- **Poses y golpes:** `src/data/rivalesLibreto.ts`. Fichas en `src/systems/combat.ts`; alcance, avisos y colores en `src/juego/bichos.ts`; colocación en `src/data/mazmorras.ts`.
- **Verlos de cerca:** `node tools/pruebas/juego.mjs rivales minero,garza` graba cada uno en su bioma (`.pruebas/rivales_video/`).
- **Ojo con el mando:** Chrome sin ventana lee el mando conectado al equipo y movía a Sela en las pruebas. `juego`, `partida` y `demo` ya lo ignoran; cualquier prueba nueva debe hacerlo también.
- Leñador B y las dos Garzas salen de dibujos de 425 px (capturas): si se rehacen a 1024 px ganarán detalle.

## Objetos: niveles, rarezas y monedas (25-dic-2026)
- Nada de «IP», «T2» ni «110 m.»: nivel 1-50 (`nivelObjeto` en `src/systems/progression.ts`), cinco rarezas estándar (`RAREZAS` en `src/systems/lootTable.ts`, única lista) y `precio(n)` con moneda dibujada (`src/ui/objetos.ts`, `assets/ui/moneda*.png`). Solo cambia lo que se ve: ni estadísticas, ni precios, ni botín.
- Prueba: `node tools/pruebas/objetos.mjs` (69 comprobaciones). Para probar mientras otro edita: `node tools/pruebas/fija.mjs` y `PAGINA=.pruebas/fija.html`.
- [?] Filo del Alba es legendario pero sale con nivel 20, por debajo de la Daga de Cuarzo (29): el cálculo no cuenta su habilidad. Decide el usuario.
- [ ] El robot de `partida.mjs` puede perderse entre los barriles de Vado (12,5, -4,4): su rejilla es de medio metro. Sela sí sale andando; es de la prueba, no del juego.
- [ ] `juego.mjs huecos` marca esquinas mínimas (menos de 0,15 m²) en Vado y Prados; falta mirar si se puede entrar en ellas.
- [?] Menús: auditoría hecha (`tools/menus/AUDITORIA.md`, 31 hallazgos) y contrapropuesta en `prueba/menus.html` (se rehace con `node tools/menus/menus.mjs`; lámina `prueba/menus.jpg`). El usuario la revisó: opinión completa en `tools/menus/OPINION.md`. Decidido: tres equipos con arma, habilidades y barra ATB propias, desbloqueados por la historia. Maqueta jugable del combate en `prueba/combate.html` (fuente `tools/menus/combate2/combate.html`); video sobre pelea real con `node tools/pruebas/fija.mjs && node --experimental-websocket tools/menus/combate2/graba.mjs`. Falta su visto bueno.
- [x] De la auditoría, corregidos ya por ser fallos claros: la esquiva perfecta y la parada bajaban la ATB a 3 si había más; L1 avanzaba en la tienda en vez de volver; con partida guardada el título enfocaba «Nueva Partida», que la borra.

## Combate con tres equipos y aro (25-dic-2026)
Aprobado por el usuario sobre la maqueta (`tools/menus/combate2/`, variante v6): solo iconos, sin nombres.
- **Reglas** (`src/systems/equipos.ts`): cada equipo lleva arma, cuatro habilidades y su propia carga. Se empieza con uno; el segundo llega al vencer al Centinela y el tercero al vencer a Maren. En reserva se recarga a 0,36 cargas por segundo; la activa, a 0,24. Un arma solo va en un equipo: ponerla en otro las intercambia. Las partidas antiguas se convierten solas.
- **Botones:** cruceta ◀ ▶ o tecla Q para cambiar (con un solo equipo la cruceta sigue moviendo a Sela). L1 + botón, habilidad; R1 + botón, objeto. En el menú, el equipo que se prepara se elige con R3, 1-2-3 o pulsándolo. En táctil, tocar el arma cambia y la bolsa alterna objetos.
- **Aro** (`src/ui/aro.ts`): el arma en el centro, su carga alrededor y las de reserva por dentro; el color sale del arma. Los costes son ahora cargas enteras y se ven como rombos. Sin carga, el icono niega y lo que falta se pone rojo.
- **Custodios:** debilidades en rombos a la izquierda y estados a la derecha; sin cifra de vida ni nombre de fase; la cuenta de la sobrecarga solo sale en los últimos 15 s. Con un custodio delante se esconden el reloj y los encargos.
- **Iconos propios** para Oleada, Muro, Descarga y Eclipse, que repetían el dibujo de otra.
- Prueba y video: `tools/pruebas/equipos.mjs` (con `REGLAS=1`, solo las comprobaciones).
- [ ] Sonido propio del cambio de equipo (hoy, uno prestado): espera al tablero de sonidos.

## Referencias de la industria (25-dic-2026)
Siete capturas del usuario (Final Fantasy Resonance y Octopath Traveler 0) con un documento escrito para otro proyecto (Mazmorra Infinita). Ya tenemos: pausa al golpear, acercamiento de cámara, esquirlas que rebotan, diálogo con dos retratos y texto progresivo. Nos falta, por orden de provecho:
1. Ruptura visible: la postura (`staggerGauge`) ya existe, pero en enemigos corrientes no se ve. Escudo con número, casillas de debilidad «?» que se descubren y momento ROTURA.
2. Deformación de la imagen y separación de color, breves, solo en roturas y remates (`postfx.ts`).
3. Fundido corto al cambiar de zona (hoy es un corte seco).
4. Minimapa por zona; en las mazmorras sale del plano de `mazmorras.ts`.
5. Ayudas ilustradas de una página, una por mecánica.
6. Interiores de casas en maqueta abierta; mapa de fondo en el menú.

## Fluidez (26-dic-2026)
Sonda: `tools/pruebas/fluidez.mjs` (27 escenas; 1600×900 y 1920×1080; con y sin tope). Medido en la MX150.
- 1600×900: 27 de 27 escenas a 60. 1920×1080: 24 de 27; quedan Sima fase 2 (59,2) y Alto Sello fases 1 y 2 (57,5).
- Sin tirón en el primer golpe, conjuro ni derrota; 20 cambios de zona sin acumular memoria de la gráfica (antes +252 geometrías).
- La imagen no cambia: menos del 0,1 % de diferencia media en diez vistas fijas.
- Ojo: la medida de partida a 1600×900 con tope salió baja porque la gráfica iba a media velocidad; para comparar, usar las medidas sin tope (+5 a +70 %).
- `getStageSize()` guarda el tamaño y solo se renueva con `resize`. Lo compartido entre zonas lleva `userData.shared`; lo demás se libera con `disposeObject()`.
- Aprobado y hecho el 26-dic: modelos con `tools/mundo/ligeros.mjs` (farol 19,8k→5k triángulos, barril 10,8k→2,2k, rocas →1,5k, piedras 8k→1k; ejecutarlo tras `exportar.py`), desenfoque de 9 muestras y sombras de 1536. Dos tercios menos de triángulos en Vado y Prados y 2,1→0,8 MB de descarga; los fps apenas cambian porque el límite no estaba ahí.
- Repetido aparte (sin tope, 1920×1080): Vado 97→132, Sima 97→120, Vega 75→97, Alto Sello fase 3 80→114. Bosque sale igual (110). La sonda no cuenta los cuadros de más de un segundo: con muestras cortas la versión vieja parece mejor de lo que era; usar `--ms=3000`.

## Jugable de principio a fin (26-dic-2026)
- 16 fallos corregidos, cada uno con su prueba en `tools/pruebas/auditoria.mjs`. Robots: `completo.mjs teclado|mando` (historia entera con guardados, muerte, tienda, forja y biomas) y `caos.mjs semillas segundos`.
- Todo lo que cae al suelo pasa por `puntoLibreDeBotin()`; posiciones, por `empujarDeColisionadores()`. Al cambiar de zona o morir, `resetCombatState()`.
- La vida máxima es 120 + armadura + accesorio; cambiar de armadura ya no cura.
- Por decidir: en táctil, el aro fuera de combate y un botón de menú; orden del Pozo; Filo de Vado repetido en tienda; Altar tras el final; vallas bajas sin choque.

## Esqueletos (26-dic-2026)
- 23 correcciones: brazos que no se separan, armas que no cruzan el cuerpo ni el suelo, golpe a tiempo con el daño (`pega` en `jefesLibreto.ts`), congelado y cambio de fase sin poses atascadas, giros sin espejo. Lámina de Sela: `tools/pruebas/sela.mjs`.
- Pendiente: capa del Rey Ciego bajo el suelo al caer. Fluidez final en 1920×1080 (una pasada): 19 de 27 escenas a 60; Rey Ciego 55–58, Sima 56–58, Alto Sello 57, Minas 58, Cripta 59.
- Por aprobar: poses del Talador; caída de Sela; desplome de custodios; ala de la Garza Vieja; báculo de Maren; color de cenizas del Inquisidor.

## Reglas para una animación jugosa (pendiente, pedido del usuario el 26-12-2026)
De un reel de Egor (vasilev.yegor), «The Disney Secret to Juicy, Satisfying Animation». Idea: el impacto no sale de más partículas ni más brillo, sino de cinco principios clásicos. Borrador con y sin las reglas, lado a lado, antes de integrar.
- [ ] **Anticipación:** Sela se echa atrás y acumula energía antes de lanzar un hechizo.
- [ ] **Aplastar y estirar:** el proyectil se estira en vuelo y el enemigo se aplasta al recibirlo (hoy hay algo de aplastado en `src/juego/enemigos.ts`).
- [ ] **Continuación:** el cuerpo se asienta tras lanzar, la estela va algo rezagada y el estallido sigue la dirección del golpe.
- [ ] **Pausa de impacto:** ya existe (`hitstopTimer`, de 0,03 a 0,15 s); revisar que el peso se note igual en hechizos, subjefes y golpes cargados.
- [ ] **Arcos:** chispas y números de daño en curva, no en línea recta.

## Cinemática de apertura (anotado el 26-12-2026)

- [ ] Guion: lo escribe el usuario. No empezar el rodaje sin él.
- [ ] Rodaje en `juramento-cinematicas`, con la Sela 3D.
- [ ] Hueco en el juego: justo después de iniciar una partida nueva, un vídeo provisional de unos 5 s (vale cualquiera de prueba), que se pueda saltar; después empieza el juego. El definitivo solo sustituye el archivo.

## 26-12, noche: corte de prueba 2
- Dentro: Garza Blanca, Mastín de Brasas y Confesor del Péndulo con sus tres ataques, sonidos y tema de jefe; Sable Salino, Mandoble de Ceniza y Estoque de Cuarzo Puro (cofre del subjefe → receta → forja); vídeo provisional de apertura (`assets/video/apertura.mp4`, se salta con cualquier botón; se cambia sustituyendo el archivo).
- El Mastín nunca tiene más de cuatro sabuesos vivos. Las partidas guardadas con fragmentos reciben las recetas nuevas.
- Pruebas nuevas: `tools/pruebas/armas.mjs` y `subjefes.mjs`.
- Fuera: finales nuevos y peaje de 1.500, NPC, seis salas y tres subjefes.

## 27-12, noche: Prueba 4
- Tutorial de armas: `src/ui/tutorial.ts`, `src/juego/practica.ts`, `assets/video/tutorial_armas.mp4`. Prueba `tutorial.mjs`.
- Niveles hasta 99: `src/systems/nivel.ts`. Refuerzos de enemigos: `src/juego/refuerzos.ts`. Cofres: `src/world/zonas/cofresSueltos.ts`. Pruebas `nivel.mjs`, `enemigos.mjs`, `cofres.mjs`.
- Subjefes de noche: `src/juego/nocturnos.ts` y `nocheEspecial` en `src/data/subjefes.ts`. Prueba `nocturnos.mjs`.
- Boss Rush: `src/juego/bossRush.ts`; mientras dura, `pausaGuardado` impide guardar. Prueba `bossrush.mjs`.

## 27-12, tarde: la historia sale del código
- Todo lo escrito vive en `contenido/`; reglas en `src/contenido/motor.ts`, unión con el juego en `src/juego/historia.ts` y `src/world/zonas/personajes.ts`. Estado y órdenes en `docs/REESTRUCTURACION.md`.
- Misiones con objetivos (derrotar, hablar, reunir, llegar, cumplir), marcas que recuerda la partida y premios sin programar. Las partidas viejas se convierten solas.
- `npm run contenido` comprueba y juega cada misión de objetivos; `tools/contenido/encarga.sh` manda un encargo a DeepSeek Flash.
