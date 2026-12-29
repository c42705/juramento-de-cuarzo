# Encargo 53: los tres subjefes de las llaves, en el juego
Todo esto está aprobado por el autor (DECISIONES.md, final). No inventes dibujos, sonidos ni colores: usa lo que hay.
Modelo a seguir en TODO: los tres subjefes que ya funcionan (garza_blanca, mastin_brasas, confesor_pendulo). Busca con grep dónde aparece cada uno (`confesor_pendulo`, `abside_coro`, `'confesor'`) y haz lo equivalente en cada sitio, tests y `tools/contenido` incluidos.

| id | clave (`fragmento`) | `llave` | zona de donde se entra | sala nueva (ZoneId) | nivel |
|---|---|---|---|---|---|
| viejo_ambar | viejo | llave_bosque | bosque_petrificado | raiz_padre | 45 |
| perforador_geoda | perforador | llave_minas | minas_cuarzo | veta_madre | 64 |
| juez_campana | juez | llave_cumbres | cumbres_heladas | campanario_viento | 77 |

Ya hecho en la base: tipos (`SubjefeClave`), `storage`, `motor.ts` (vencido:viejo…, marcas `llave_*` y `puesta_*`), `SUBJEFES_SELLO`, y el cofre que pone la marca `llave_*` (`src/juego/mazmorra.ts`).

## 1. Dibujo y movimiento (hecho y aprobado: solo integrarlo)
En `arte/llaves/` están el atlas (`subjefes.webp` 2048x1188), `subjefesVistas.ts` y `subjefesLibreto.ts`. Hoy hay UN atlas para los tres primeros (`src/data/subjefesVistas.ts`, `ATLAS_SUBJEFES`, `assets/jefes/subjefes.webp`). Añade un segundo atlas `assets/jefes/subjefes_llaves.webp` y que cada subjefe use el suyo. Se carga solo al entrar en la sala y se libera al salir, como el primero (`liberaAtlasSubjefes`). No alarga la carga del título.

## 2. Salas (`src/data/mazmorras.ts`, `zones.ts`, `mapDataRooms*.ts`, `contenido/zonas.json`, `06_lugares.json`)
Ruedo limpio con cofre al fondo tras la reja W, como las tres existentes, con el tema visual del bioma de origen. Nombres: «Raíz del Árbol Padre», «Cámara de la Veta Madre», «Campanario del Viento». Entrada desde la zona madre:
- Bosque: el Árbol Padre, al sur, cuando el puzle de los tocones está resuelto. Minas: al oeste, tras resolver los faroles. Cumbres: al norte, tras encender los tres braseros.
- **La entrada tiene que verse y anunciarse**: el autor no supo cómo llegar. Puerta con luz del color de su llave (ámbar, violeta, celeste), rótulo con el nombre de la sala, y si aún está cerrada, el rótulo dice qué falta. Sale en el mapa.
- En la sala: Minas con 4 pilares de cuarzo; Cumbres con 2 braseros encendidos.

## 3. Pelea (`src/juego/bichos.ts`: `SUB_ATAQUES`, `SUB_SON`, `avisaBicho`/`avisaSubjefe`)
Usa los clips aprobados que ya trae el libreto (tres por jefe) y los bancos de sonido `viejo_*`, `perforador_*`, `juez_*` (aprobados; están en `bancosSonido.ts`). Detalle y números de aviso en `docs/propuesta_primer_tramo.md`, «Subjefe 4, 5 y 6» (la vida de ahí NO vale).
- **Viejo:** hachazo (línea corta), raíces (franja larga), enraizar (se cura 4 % por segundo hasta 4 s; se corta con un golpe de Fuego, que lo deja tambaleando). Aplica Petrificación.
- **Perforador:** martillo de veta (círculo), falla cristalina (dos franjas en V), carrera ciega (franja roja imparable; si choca con un pilar o muro queda abierto 5 s). De frente recibe la mitad salvo cuando está abierto. Aplica Sangrado.
- **Juez:** embate (franja larga; si choca con un brasero encendido queda aturdido 3,5 s), lanzada (línea estrecha), tañido (dos ondas que empujan). El escudo para casi todo de frente (`paraEscudo`). Aplica Silencio.
- **El aviso rojo mide exactamente lo que alcanza el golpe.** `telegraphRing` tiene radio 1: su escala va en metros. Añade los tres a `tools/pruebas/avisos.mjs`.
- Vida y ataque: que la pelea dure 2 a 4 minutos con Sela al nivel de la zona y el equipo de ese momento. Mídelo con el robot (`tools/pruebas/subjefes.mjs`) y pon los números en `contenido/enemigos.json`.
- Efectos: reparte partículas por `presupuestoVfx`; nada de geometrías nuevas por golpe.
- Boss Rush incluye los seis. De noche, una vez vencidos, NO salen todavía versiones especiales de estos tres (sus colores no están aprobados): `nocheEspecial` debe dar falso si tiene `llave`.

## 4. Lo que sueltan
- El cofre da la llave: objeto clave visible en la bolsa y ventana de obtención. Objetos `llave_ambar`, `llave_violeta`, `llave_celeste` («Llave ámbar», «Llave violeta», «Llave celeste»). Icono: recorte del cristal correspondiente de `assets/world/puerta_emblema_abierta.webp` (arriba x 430-594 y 20-330; izquierda x 30-280 y 730-920; derecha x 744-994 y 730-920), 128x128 con transparencia.
- También una «Parte del Veredicto» (`verdict_part_1..3`, icono provisional: el de `weapon_night_verdict`). Con las tres se forja `weapon.night_verdict`: receta que aparece al tener la primera, sin más materiales que las tres partes y monedas razonables.
- Maren deja de soltar el Veredicto Nocturno (`src/juego/dano.ts`, textos que lo nombren y `tools/pruebas/caidas.mjs`). Quien ya lo tenga en su partida lo conserva. Revisa que ninguna misión, tienda, texto ni prueba siga diciendo que lo da Maren.
- Los objetos clave no se venden.

## Pruebas (una a la vez)
`npm run -s check`; `npm run -s contenido`; `node tools/contenido/idiomas.mjs revisa` (cada texto nuevo también en inglés, borrador). `. .pruebas/listo.sh` y luego `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs` con: nueva `llaves.mjs` (con teclas y sin atajos: resolver el puzle de cada zona, ver la entrada, entrar, vencer, abrir el cofre, tener la llave y la parte, salir; forjar el Veredicto con las tres; guardar y cargar), subjefes, avisos, caidas, recetas, bossrush, mazmorras, fugas, letreros, limpieza.
Capturas en `.pruebas/llaves/`: cada entrada cerrada y abierta, cada sala con su jefe, cada ataque con su aviso, y las tres llaves en la bolsa.
