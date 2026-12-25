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
- [ ] Arte del arma en mando y pantalla táctil (hoy solo tecla L)
- [ ] Equilibrio de daño de combos y estados, jugando a mano
- [ ] Vista de tres cuartos dibujada para la diagonal (hoy se usa perfil o espalda inclinados)
- [ ] Ataques mirando de frente y de espaldas (hoy el ataque es siempre de perfil)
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
- [ ] Sabueso · [ ] Errante · [ ] Acólito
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
- [?] Estilo del mundo en pixel art: elegir A, B o C en `prueba/estilos.html` (`tools/mundo/pieles.py`, `node tools/estilos.mjs`). El motor ya admite `Scenery.load(..., 'b')`
- [ ] Mazmorras con trazados interesantes: obstáculos, puertas y bloques destruibles (después de dividir archivos)
- [ ] Interiores (Cripta, Capilla, Claustro, Alto Sello): les faltan paredes, columnas y objetos propios
- [ ] Bordillos y escalones como en `referencias/plaza.png`
- [ ] Repetición visible en las losas grandes

## 6. Mapa y biomas
- [ ] Ampliar las zonas actuales
- [?] Lista de biomas nuevos (propuesta: bosque petrificado, marisma de sal, minas de cuarzo, cumbres heladas)
- [ ] Por bioma: suelo, vegetación, clima, música, un enemigo propio y un secreto

## 7. Base técnica
- [x] Código recuperado y compilable sin internet (`npm run build`, `npm run dev`, `npm run check`)
- [x] Control de versiones: git local desde el 25-12-2026 (sin copia fuera de este disco)
- [ ] Dividir los archivos gigantes, con un commit por extracción: `src/main.ts` (6.370 líneas), `index.html` (5.430, casi todo estilos), `src/ui/hud.ts` (4.330), `src/world/zones.ts` (1.220)
- [ ] Comprobar partida completa de principio a fin tras la recompilación
- [ ] Disco: quedan unos 18 GB libres (25-12-2026)

## Orden propuesto
Interiores → un bioma completo de muestra (Prados de Ceniza: suelo, vegetación y sabueso animado) → Centinela → resto.
Terminar primero una zona entera fija la calidad y el coste real antes de ampliar el mapa.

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
