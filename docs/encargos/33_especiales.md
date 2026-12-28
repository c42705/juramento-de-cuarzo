# Encargo: un especial y un golpe propios para seis armas

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Lee `docs/propuesta_armas.md` (aprobada) y `docs/analisis_armas.md` (dónde está cada cosa). Mira cómo están hechos «Amanecer», «Invierno de la Sima» y «Juicio Nocturno» en `src/juego/combateSela.ts` y haz los nuevos igual. No cambies esos tres salvo las mejoras del apartado 3.

## 1. Especiales (tecla L), en lugar de «Filo de Cuarzo»
D = daño total que hace hoy «Filo de Cuarzo» con esa arma a un solo rival. Mismo coste, mismo desbloqueo y misma invulnerabilidad que hoy.
| Arma | Especial | Qué hace | Daño total a un rival |
|---|---|---|---|
| Espada Mellada | Último Filo | un solo tajo enorme al frente | D x0,8 con la vida llena, subiendo hasta D x1,6 con el 10 % |
| Hoja de Vado | Corriente del Vado | cinco tajos seguidos avanzando 5 m en total | D x1 |
| Daga de Cuarzo | Mil Facetas | aparece tras el rival más cercano (6 m) y da ocho puñaladas | D x1,1 |
| Sable Salino | Marea Blanca | ola ancha que avanza 8 m y deja Salitre 6 s | D x0,8 y Salitre |
| Mandoble de Ceniza | Derrumbe | grieta recta de 7 m | D x0,9 y triple daño de postura |
| Estoque de Cuarzo Puro | Aguja del Cuarzo | estocada que atraviesa a todos en una línea de 9 m | D x1 a cada uno |
- Mil Facetas: nunca deja a Sela dentro de un muro, fuera de la sala ni al otro lado de una reja; sin sitio detrás, ataca desde donde está; sin rival a 6 m, ocho puñaladas al frente.
- Salitre en enemigos: 1 % de su vida máxima por segundo (0,15 % en jefes y subjefes), sin acumularse; puede matar a comunes. Reutiliza el id `brine` del encargo 31.
- Ningún especial saca a Sela del mapa. Textos: el nombre, y una frase seca que diga lo que hace.

## 2. Golpe que distingue a cada una
Según la columna «Golpe que la distingue» de la propuesta, en `d` y `f`: cambia la FORMA de la estela y las partículas, no el daño, el alcance ni el tiempo. Usa los colores que cada arma ya tiene en `src/juego/comun.ts`; en el Mandoble, quita las chispas naranjas y usa su gris ceniza. Sonidos: solo los que ya existen; ninguno nuevo.
Usa las formas lisas del encargo 34 (`contenido/particulas.json`): ningún efecto con píxeles cuadrados.
Respeta los ajustes de efectos reducidos y destellos, y no crees geometrías ni materiales en cada golpe (reutilízalos).

## 3. Mejoras por nivel de Sela, para las nueve armas
55: +10 % de daño del especial. 65: +15 % de alcance o anchura. 75: otro +10 % de daño. 82: devuelve 0,5 de ATB si alcanza a alguien. 88: +10 % de daño y el golpe final sale más grande. Avisa al subir de nivel como con los hechizos y muéstralo donde se explica el especial.
Todas las cifras de este encargo, juntas y comentadas, en un solo fichero.

## 4. Pasiva de la Hoja de Vado
Su descripción promete ataques encadenados más ágiles: cada golpe seguido acelera el siguiente un 4 %, hasta 16 %; se pierde a los 1,5 s sin golpear.

## 5. Pruebas
`tools/pruebas/especiales.mjs` al estilo de las demás (con `perfil.mjs`): las nueve armas lanzan SU especial, el daño queda a ±10 % de la tabla, efecto propio de cada una, Mil Facetas junto a un muro y sin rival, Salitre, mejoras a 54/55/65/75/82/88, pasiva de Vado y 0 errores de consola. Una captura del especial de cada una de las seis en `.pruebas/especiales/ARMA.png`, en el momento más vistoso.
Pasa `npm run -s check`, `npm run contenido`, `. .pruebas/listo.sh`, y con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`, de dos en dos: especiales, estados, hechizos, combos, equipos, menus, letreros (las que existan).
Si una prueba comprueba el nombre viejo, actualízala y dilo; nunca quites una comprobación.
PROHIBIDO: git commit/push, instalar, colores o sonidos nuevos, tocar otras cifras.
Termina con ## Findings (ficheros, textos nuevos literales, resultado literal de cada prueba, lo que no se pudo) y ## Status. Máximo 45 líneas.
