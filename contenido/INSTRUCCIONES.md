# Cómo escribir una historia para el juego

Para quien convierte un encargo en contenido. Sigue los pasos en orden. No hace falta saber programar ni leer el código del juego.

## Qué puedes tocar

- **Solo** el archivo que te indiquen dentro de `contenido/historia/`, por ejemplo `contenido/historia/20_la_molinera.json`.
- Nada más: ni otros archivos de esa carpeta, ni `src/`, ni `tools/`.
- Para añadir algo a un personaje que ya existe usa `amplia` (más abajo). Nunca edites su archivo.

## Cambiar una cifra

- Las cifras de enemigos y objetos están en `contenido/enemigos.json` y `contenido/objetos.json`, no en el código.
- Busca el id (por ejemplo `errante`, `garza_blanca` o `weapon.vado_blade`) y cambia solo el número que quieras (`maxHp`, `atk`, `vida`, `precio`...). No cambies ids, nombres ni textos.
- Nada de números negativos ni campos numéricos vacíos. Ejecuta `npm run contenido`: avisa de ids repetidos y de cifras que faltan, con la línea a corregir.
- Para ver qué cambió: `node tools/contenido/cifras.mjs .pruebas/cifras_despues.json` y `cmp .pruebas/cifras_antes.json .pruebas/cifras_despues.json`.

## Añadir un dibujo

- Una orden: `python3 -I tools/contenido/dibujo.py TIPO NOMBRE archivo.png`, con `TIPO` = `retrato` (864×1152), `personaje` (256×256) o `icono` (256×256; 128×256 si es estrecho). Guarda en `assets/` y apunta el nombre en `contenido/dibujos.json`.
- El archivo tiene que ser una imagen con fondo transparente (PNG con alfa). Recorta el borde vacío y ajusta tamaño y formato sin retocar el dibujo; si el fondo es opaco, se para.
- Si el nombre ya existe no lo pisa; con `--reemplaza` guarda antes una copia en `.pruebas/dibujos_antes/`. Con `--prueba` lo hace todo pero escribe en `.pruebas/dibujos/` sin tocar el juego.
- En la historia se puede escribir el nombre en `retrato`, `imagen` o `icon` (las rutas completas de siempre siguen valiendo). `npm run contenido` avisa si falta un dibujo y dice cómo arreglarlo.

## Proponer un arma nueva

- Una orden: `node tools/contenido/arma.mjs NOMBRE --tipo TIPO --nivel N [--legendaria] [--escribe]`. `NOMBRE` es la clave de trabajo (`weapon.<slug>`); `TIPO` es `espada`, `sable`, `daga`, `mandoble` o `estoque`; `N` es el nivel de Sela (1-99).
- El JSON del arma no trae `nivel` ni `tipo`: el nivel se deduce de dónde se obtiene (inicial/tienda/receta -> nivel de la zona; receta de subjefe -> su nivel; botín de custodio -> `NIVEL_CUSTODIO`; cofre -> extremo alto de su zona). La orden lo enseña.
- Cada cifra (`tier`, `atk`, `mag`, `spd`, `price`) se interpola linealmente entre las armas del mismo tipo y categoría (legendaria o normal); si hay menos de 2, usa todo el tipo, luego todas las de la categoría y luego todas, prefiriendo el grupo más concreto que cubra el nivel pedido. Si ningún grupo cubre ese nivel, avisa de que extrapola. Con `--legendaria` la rareza es `LEGENDARY` y el precio 0.
- Enseña una tabla con el arma entre sus dos vecinas y una línea por cifra diciendo de qué armas sale. Sin `--escribe` no toca nada. Las armas actuales no se cambian aunque alguna se salga de la curva (solo se menciona).
- Con `--escribe` añade el arma al final de `armas` en `contenido/objetos.json` (nunca pisa una existente: si el nombre o la clave ya están, para) y deja `name`, `description`, `icon`, `color` y `passive` en `PENDIENTE`, `element` en `physical` neutro y guarda `tipo` y `nivel` como anotación para futuras propuestas. Al final lista lo que falta por decidir. `npm run contenido` avisa de cualquier `PENDIENTE`.
- Para probar sobre una copia: añade `--archivo .pruebas/objetos.json` (y `--sin ID` para quitar un arma del cálculo en memoria).

## Pasos

1. Lee el encargo entero.
2. Lee `contenido/VOCABULARIO.md`: es la lista de todo lo que puedes nombrar (zonas, rivales, objetos, voces, condiciones, efectos).
3. Lee `contenido/PLANTILLA.json`: es una misión completa que funciona. Cópiala a tu archivo y cámbiala.
4. Ejecuta `npm run contenido`.
5. Si sale `RESULTADO: MAL`, arregla los errores de tu archivo y vuelve al paso 4. Cada error dice dónde está y casi siempre cómo se arregla. Los `AVISOS` de tu archivo también se arreglan, salvo que sean a propósito; en ese caso, dilo en el informe.
6. Termina cuando salga `RESULTADO: BIEN` y tu misión aparezca en `MISIONES JUGADAS`.
7. Entrega el informe del final de esta guía.

## Reglas de la historia

- **No decidas por el autor.** Si el encargo trae un diálogo escrito, cópialo tal cual. Si falta algo, escribe lo mínimo y apúntalo en «Inventado».
- Si el encargo contradice `docs/HISTORIA.md`, no lo arregles: apúntalo en «Dudas».
- Tuteo, tono adulto y seco, sin chistes. Sela no se justifica y habla de «ustedes», nunca de «vosotros».
- Antes de vencer al Rey Ciego nada dice que Sela sea la villana.
- No des por hecho algo que el jugador pudo no hacer. Si depende de ello, usa una condición.
- Cada línea, 55 palabras como mucho. Las respuestas del jugador van entre « ».

## Formato

El archivo es JSON. Dentro de un texto usa « » y nunca comillas rectas `"`. Después del último elemento de una lista no va coma. Los ids llevan solo minúsculas sin acentos, números y `_`; empieza todos los tuyos con la misma palabra (`molinera_encargo`, `molinera_gracias`) y los de misión secundaria con `sq_`.

### `voces`: quién habla
`"id": { "nombre": "Nombre que se lee" }`. Las que ya existen están en el vocabulario y se usan sin repetirlas. `retrato` solo si el encargo da la imagen.

### `personajes`: quién está en la zona
- `zona`, `x`, `z`: copia un sitio libre del vocabulario.
- `etiqueta`: lo que se lee al acercarse, por ejemplo `Hablar con la molinera`.
- `imagen`: una de las del vocabulario. Un letrero no lleva imagen; lleva `"soporte": "tablon"`, y su etiqueta empieza por `Leer`.
- `dialogo`: el id de un diálogo, o una lista. En la lista **vale la primera entrada que se cumple**, así que lo más avanzado va arriba y la última no lleva `si`:
  1. `hecha:mision`: ya terminó.
  2. `objetivo:mision:3`: es el momento de hablar con él (3 es el número del objetivo).
  3. `empezada:mision`: la misión está en marcha.
  4. sin `si`: la primera vez.
- `aparece`: condición para que esté. Sin ella está siempre.

### `dialogos`: lo que se dice
- `lineas`: en orden. Cada una con `quien`, `texto` y, si quieres, `gesto`.
- `opciones`: lo que responde el jugador. Cada una con `texto` y, si hace falta:
  - `va`: el diálogo que sigue. Sin `va`, la conversación termina.
  - `haz`: lista de efectos.
  - `si`: la opción solo se ve si se cumple.
  - `exige`: se ve siempre, pero no deja si no se cumple: `{ "cond": "monedas:150", "aviso": "Te faltan monedas" }`.
  - `aplaza: true`: irse sin cumplir el objetivo de hablar («Vuelvo luego»).
- Siempre tiene que haber una opción sin `si` y sin `exige`.
- Si una opción cobra algo, lleva dos cosas: el efecto que lo quita (`monedas:-150`) y el `si` o `exige` que comprueba que lo tiene.

### `misiones`
- `tipo`: `secundaria`. Una `principal`, solo si el encargo lo dice.
- `titulo` (44 letras), `resumen` (95) y `descripcion` (330).
- `zona`: donde ocurre. `senala`: el personaje que lleva la señal flotante.
- `objetivos`: se cumplen en orden. Cada uno con `texto` y **uno** de estos:
  - `"derrotar": "errante", "zona": "prados_ceniza", "cantidad": 3` (ese rival tiene que vivir en esa zona; `cualquiera` vale para todos).
  - `"reunir": "quartz_dust", "cantidad": 4` (lo que ya lleve cuenta; para entregarlo, quítalo con `quitar` en el diálogo).
  - `"hablar": "id_del_personaje"`.
  - `"llegar": "marisma_sal"`.
  - `"cumplir": "marca:algo"` (cualquier condición).
- En el texto, `{llevas}` y `{cantidad}` enseñan la cuenta.
- `alCompletar`: efectos de premio. Sin `exp:` da 80.
- Cómo empieza: con el efecto `empieza:sq_tu_mision` en una opción de diálogo. Si tiene que ponerse en marcha sola, sin hablar con nadie, usa `disponible` con una condición. Nunca las dos cosas. Para que un personaje no esté hasta cierto momento se usa su `aparece`, no `disponible`.

### `rivales`, `cofres` y `salidas`: lo que hay en la zona
- `rivales`: `"molinera_err_1": { "zona": "prados_ceniza", "tipo": "errante", "x": 12, "z": -4 }`. Solo si el encargo pide enemigos nuevos. Los jefes no se colocan.
- `cofres`: `"molinera_cofre": { "zona": "prados_ceniza", "x": 12, "z": 8, "objeto": "potion_minor", "cantidad": 2, "monedas": 30 }`. Para saber si se abrió: `mecanismo:prados_ceniza:molinera_cofre`.
- `salidas`: no añadas ninguna salvo que el encargo lo diga.
- Los tres admiten `aparece`; se mira al entrar en la zona.

### `amplia`: añadir algo a lo que ya existe
```json
"amplia": {
  "personajes": { "vado_merchant": [{ "si": "objetivo:sq_mia:2", "pon": "mia_mercader" }] },
  "dialogos": { "vado_elder_start": [{ "texto": "«¿Quién vive en el molino?»", "va": "mia_rumor" }] }
}
```
Lo primero cambia lo que dice el personaje cuando se cumple la condición. Lo segundo añade opciones a un diálogo suyo.

### Palabras resaltadas
`[[q:sq_mia:tres sacos]]` pinta «tres sacos» del color de la misión mientras está activa. Una o dos por texto.

### Decisiones que se recuerdan
Pon `marca:mia_perdono` en la opción elegida y pregunta después con `"si": "marca:mia_perdono"` o `"si": "no marca:mia_perdono"`.

## Informe que entregas

```
## Findings
- Archivo: contenido/historia/20_mia.json
- Comprobador: RESULTADO: BIEN (pega la línea de tu misión en MISIONES JUGADAS)
- Inventado: nombres, frases, premios o sitios que el encargo no traía
- Dudas: lo que contradice la historia o no se puede hacer con el vocabulario
## Status: DONE
```
Si algo del encargo no se puede hacer con el vocabulario (un rival nuevo, una zona nueva, una animación), no lo simules: escríbelo en «Dudas».

## Partículas (`contenido/particulas.json`)

- `contenido/particulas.json` regula las partículas de seis elementos: `fuego`, `hielo`, `cuarzo`, `noche`, `oro` y `curacion`.
- Cada elemento tiene `forma`, que puede ser `luz`, `estela`, `cristal`, `voluta` o `destello`.
- `tamano`, `brillo`, `duracion`, `cantidad` y `giro` son multiplicadores: valen `1` por defecto (suben o bajan el tamaño, el brillo, lo que dura, cuántas salen y lo que giran).
- Opcionales: `destellos` es la proporción de destellos que acompañan a la forma (entre `0` y `1`; por ejemplo `0.7` son siete de cada diez), `color` y `colorDestello` son colores `"#rrggbb"` para el cristal y para el destello (si faltan, se queda el color de siempre) y `movimiento` puede ser `normal`, `sube` (estalla, frena, sube meciéndose) o `cae` (salta, cae, rebota y queda en el suelo).
- Los cristales se dibujan con mezcla normal y los destellos suman luz; si no se indican colores, siguen en el código de cada efecto.
- Para cambiar una partícula, edita solo sus números, su `forma`, sus colores o su `movimiento` y guarda el JSON.
- Ejecuta `npm run contenido`: si falta un elemento o un campo, un número se sale de rango, un color no es `"#rrggbb"` o un movimiento no vale, dice cuál y cómo arreglarlo.
- No borres elementos ni inventes campos: el juego y el comprobador esperan esos seis elementos y solo esos campos (los seis obligatorios y los cuatro opcionales).
