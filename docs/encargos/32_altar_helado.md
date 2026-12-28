# Encargo: el Altar Helado como sala propia

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Lee antes `docs/analisis_altar_helado.md` (qué piezas hay y qué ficheros se tocan) y las decisiones «Altar Helado» de `DECISIONES.md`.

## La sala: `altar_helado`
- Se entra desde el Sendero del Molino, donde hoy está el altar (extremo este). Sin condición nueva para entrar. Si hay imagen aprobada en `.pruebas/lugares/altar_*.jpg`, manda en el aspecto; si no, tema `escarcha` con piezas que ya existen.
- Nivel de zona [13, 17]. Se puede salir en cualquier momento salvo durante las oleadas.

## Frío
- Un medidor sube solo: de 0 a lleno en 14 s lejos del fuego. A la mitad, Frío; lleno, Congelado 1,5 s y vuelve a la mitad. Baja en 3 s a menos de 3 m de un brasero encendido.
- El Antídoto lo vacía y para su subida 20 s. Se ve en pantalla con el símbolo de Frío que ya existe, sin iconos nuevos.
- El frío no quita vida ni mata. Congelado no se repite antes de 5 s.

## Puzle: llevar el fuego
- Un brasero siempre encendido en la entrada y cuatro apagados hasta el altar. Con E se coge la llama (sin gastarla) y dura 9 s; se ve en la mano o sobre Sela. Con E junto a uno apagado, se enciende.
- La llama se pierde al agotarse, al recibir un golpe o al esquivar. Llevándola, el frío no sube.
- El camino pide rodear al menos un obstáculo. Los hechizos de fuego también encienden un brasero.

## Oleadas
- Al encender el último se cierra la salida. Tres tandas con los enemigos de hielo que ya existen: 3 sabuesos; 2 sabuesos y 1 Vigía Glacial; 2 Guardianes Congelados y 1 Vigía. Al empezar cada tanda se apaga un brasero, que se puede volver a encender.
- Si Sela muere: la sala vuelve al principio y se sale por la entrada. Nunca se queda encerrada, ni al cargar partida.

## Premio
- Al vencer se rompe el hielo del altar y aparece el Colmillo de Escarcha, con los mismos textos, nota y receta que hoy da `shrine_frost_fang`. Solo una vez.
- Partidas viejas con el arma: la sala sale ya resuelta. La misión `sq_frost_fang` apunta a la sala nueva. Los textos que hagan falta, mínimos y en `contenido/`, listados en Findings para que el autor los apruebe.

## Pruebas
`tools/pruebas/altar.mjs` al estilo de las demás (con `perfil.mjs`): entra, el frío sube, congela y baja junto al fuego; el Antídoto funciona; la llama se pierde a los 9 s, por golpe y por esquiva; cuatro braseros abren las oleadas; tres tandas; premio una vez; muerte y carga no encierran; partida vieja con el arma. Actualiza las que menciona el estudio (recetas, partida, completo, tutorial, voz_final) sin quitar comprobaciones.
Pasa `npm run -s check`, `npm run contenido`, `. .pruebas/listo.sh`, y con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`: altar, recetas, partida, tutorial, letreros, y `mazmorras` con node a secas. Guarda dos capturas en `.pruebas/altar/`: braseros a medias y oleada.
PROHIBIDO: git commit/push, instalar, colores nuevos, tocar otras cifras.
Termina con ## Findings (ficheros, textos nuevos literales, resultado literal de cada prueba, lo que no se pudo) y ## Status. Máximo 40 líneas.
