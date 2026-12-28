# Encargo: estados nuevos de Sela y sus objetos

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Lee «Estados nuevos para Sela» en `DECISIONES.md` y los apartados 3 y 4 de `docs/analisis_progresion.md`.

## 0. Retrato de Ile
Quita el fondo gris de `.pruebas/personajes/ile_b.png` (solo el gris unido al borde y los huecos cerrados entre brazo y cuerpo; la toca clara no pierde nada; sin halo), mételo con `python3 -I tools/contenido/dibujo.py retrato ile ...` y pon `"retrato": "ile"` a la voz `ile` en `contenido/historia/21_ile.json`.

## 1. Estados en Sela
| Estado | id | Efecto | Dura | Lo causan |
|---|---|---|---|---|
| Salitre | brine | 1 % de la vida máxima por segundo; las curas valen la mitad | 8 s | Garza de la marisma, Garza Blanca, trampa de la Marisma |
| Petrificación | petrify | 3 cargas: la 1.ª y la 2.ª frenan (×0,85 y ×0,7); la 3.ª la deja de piedra 1,2 s y se va | 8 s por carga | Leñador y Talador del Bosque, trampa del Bosque |
| Silencio | silence | no puede lanzar hechizos (el arma sí); el botón se ve apagado | 5 s | Inquisidor, trampa del Claustro, Confesor del Péndulo |
| Sangrado | bleed | pierde 0,5 % de la vida máxima por cada metro corrido y 2 % por esquiva; quieta, nada | 8 s | Minero y Capataz, trampa de Minas |
| Marcado | marked | recibe +20 % de daño | igual que hoy | igual que hoy |
| Tambaleo | stagger | 0,5 s sin moverse ni atacar, y 3 s inmune después | igual | igual que hoy |
Ninguno de los nuevos mata: dejan 1 de vida. No todo golpe lo causa: 25-35 % en comunes, y con aviso claro. Los enemigos no los sufren por ahora. Las partidas guardadas siguen valiendo.

## 2. Objetos (en `contenido/objetos.json`)
Bálsamo de sal (salitre), Resina templada (petrificación), Diapasón de cuarzo (silencio), Venda de ceniza (sangrado). Cada uno quita su estado y da 20 s de protección contra él. El Antídoto sigue con los suyos y quita también Tambaleo. Iconos: `.pruebas/personajes/icono_{balsamo_sal,resina_templada,diapason_cuarzo,venda_ceniza}.png` con `dibujo.py icono`.
Se consiguen: en las dos tiendas (30-45 monedas), en el botín de esas zonas y con una receta barata que gaste Perno agrietado y Polvo de cuarzo (hoy sobran). Poción menor: que cure al menos el 15 % de la vida máxima; Mayor, el 40 %.
Descripciones: una frase seca que diga qué hace, como las que ya hay.

## 3. En pantalla
Cada estado con su símbolo en `src/ui/glyphs.ts`, dibujado con el mismo trazo que los actuales, su nombre y su explicación donde ya salen los demás. Colores provisionales: sal #cfe3d8, ámbar #d99a2b, violeta apagado #8d7bb5, granate #a8323e. Haz `.pruebas/estados/muestra.png` con los símbolos viejos y nuevos en fila, a 64 px y al tamaño real, sobre fondo oscuro: el usuario tiene que aprobarlos.

## 4. Pruebas
Escribe `tools/pruebas/estados.mjs` al estilo de las demás (usa `perfil.mjs`): cada estado se aplica, hace lo que dice, dura lo que dice, no mata, y su objeto lo quita y protege; guardar y cargar. Pasa: `npm run -s check`, `npm run contenido`, `. .pruebas/listo.sh`, y con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`, de dos en dos: estados, objetos, recetas, menus, hechizos, enemigos, letreros.
Si una prueba comprueba un número o una cuenta vieja, actualízala y dilo; nunca quites una comprobación.
PROHIBIDO: git commit/push, instalar, cambiar otras cifras, colores o textos.
Termina con ## Findings (ficheros, resultado literal de cada prueba, lo que no se pudo) y ## Status. Máximo 40 líneas.
