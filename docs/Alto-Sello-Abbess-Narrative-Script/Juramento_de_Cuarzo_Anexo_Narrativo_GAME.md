Juramento de Cuarzo: Anexo de Continuidad y Escenas Canónicas
Este documento constituye el**Anexo de Diseño Narrativo y Continuidad**para*Juramento de Cuarzo / FinalCristal*, diseñado para complementar directamente el documento maestro de desarrollo (`Juramento de Cuarzo Source GAME.md`). Establece la integración canónica de escenas dramáticas, resuelve los vacíos de historia identificados en la construcción del juego en Godot 4 y proporciona la matriz de unificación entre la Biblia Narrativa y el código de producción.
---

1. Escena Canónica: El Encuentro en el Molino (Sela y el Anciano de Vado Ceniza)
Esta escena de diálogo marca el clímax dramático del Acto I en los Prados de Ceniza. Ocurre tras completar la misión del eco (`quest.mq_01_echo`) y antes de que Sela abra la Sima de Cuarzo (`quest.mq_02_sealed_well`). El Anciano de Vado Ceniza revela el origen de la culpa que lo carcome desde hace veinte años, mientras Sela mantiene su postura fría y calculadora de acreedora.
### Ambientación y Tono Visual
Ubicación: Recodo del Sendero del Molino, junto a la estructura de roble crujiente del molino de Basto.
Atmósfera: La niebla del maizal late con destellos gélidos de cuarzo subterráneo. Al fondo, el viento mueve las aspas secas del molino con un chirrido metálico.
Iluminación: Atardecer en penumbra; el resplandor carmesí de la marca en la palma izquierda de Sela ilumina tenuemente la hierba gris.
### Guion de Diálogo (Nodos de Texto Godot)
**NODO:**`dlg.elder.mill_confession.1`
Visual: El Anciano permanece encorvado, apoyado en su bastón de fresno, evitando mirar directamente a la palma enguantada de Sela.
ANCIANO: "El eco del maizal no es un viento cualquiera, forastera. Lleva veinte años llamando a la puerta. No me pidas que te diga qué hay debajo del pozo ni quién bajó primero... Yo estuve allí cuando los prelados de Alto Sello trajeron el Libro."
**NODO:**`dlg.elder.mill_confession.2`
Visual: Plano medio de Sela. Se despoja despacio del guante izquierdo, dejando al descubierto la astilla de cuarzo incrustada en su carne.
SELA: "Los prelados no vienen sin cobrar. Diles lo que firmaste, viejo."
**NODO:**`dlg.elder.mill_confession.3`
Visual: El Anciano cierra los ojos con pesadumbre. Su voz tiembla, quebrada por el recuerdo de la décima eclesiástica.
ANCIANO: "Vado Ceniza debía trescientas monedas de bronce y dos cosechas enteras. La Iglesia no aceptó el grano. Exigieron carne marcada. Maren... la madre de la niña... se ofreció a bajar a la Sima para que no se llevaran a su pequeña. Yo firmé el pliego con cera carmesí. Firmé la entrega de su vida creyendo que salvaba al pueblo."
**NODO:**`dlg.elder.mill_confession.4`
Visual: Sela observa la marca de su palma. Su rostro permanece imperturbable, sin emoción visible.
SELA: "Y la Iglesia se llevó a la niña de todos modos."
**NODO:**`dlg.elder.mill_confession.5`
Visual: El Anciano cae levemente de rodillas sobre la tierra cenicienta.
ANCIANO: "Se la llevaron a la abadía antes del amanecer. Dijeron que una marcada pertenece al Sello desde que nace. Por eso escondí la llave de cuarzo en el cofre del molino... No fue para guardarla de la Iglesia, forastera; fue para no tener la prueba de mi cobardía metida en casa. Si vas a abrir el pozo, tómala. Pero sabe que no es una simple llave."
**NODO:**`dlg.elder.mill_confession.6`
Visual: Sela extiende la mano y toma la llave de mineral translúcido del interior del cofre de hierro roído.
SELA: "Lo sé. No es una llave: es una deuda que cambia de mano."
---

2. Resolución Canónica de los Seis Agujeros Narrativos del Juego
En la auditoría de desarrollo de Godot 4 se identificaron seis puntos donde la narrativa del juego mencionaba elementos del mundo sin ofrecer su explicación. A continuación se fija la resolución canónica aprobada para la integración final.
### 2.1 De quién era el cuarto nombre borrado en el Altar
Resolución: El nombre raspado en la piedra del altar sagrado de Alto Sello era el nombre verdadero de nacimiento de Sela, el que su madre Maren le dio al nacer en Vado Ceniza. Al ser secuestrada por la Iglesia a los 7 años tras la falsa promesa del sacrificio, el Recaudador Ordo tachó su nombre del registro con cera carmesí y le asignó el título genérico «Sela» («la sellada»). En los folios de la abadía, ninguna marcada conserva su nombre propio.
Impacto en el juego: Durante el diálogo de revelación (dlg.abbess.reveal.6), la Abadesa declara: "Sela no es tu nombre: es el que te dimos". Sela responde en el Final I: "Tres nombres en la piedra. Y el mío, raspado... La tinta ya está seca".
### 2.2 Qué buscaba Sela en sus diez años de caza de cuarzo
Resolución: Durante la década posterior a su huida de la abadía (de los 17 a los 27 años), Sela vagó por el Páramo de Ceniza operando como mercenaria y cazadora de minerales. Sus objetivos eran tres:
Medir el avance de la petrificación en su propio cuerpo y el alcance del latido del Cristal Madre.
Confirmar la ubicación exacta de los tres custodios legendarios (descubriendo que su madre Maren continuaba con vida en el fondo de la Sima).
Diseñar un plan metódico para arrebatar las tres reliquias del juramento (Filo del Alba, Colmillo de Escarcha, Veredicto Nocturno) y regresar a Alto Sello no como penitente, sino como acreedora.
Medir el avance de la petrificación en su propio cuerpo y el alcance del latido del Cristal Madre.
Confirmar la ubicación exacta de los tres custodios legendarios (descubriendo que su madre Maren continuaba con vida en el fondo de la Sima).
Diseñar un plan metódico para arrebatar las tres reliquias del juramento (Filo del Alba, Colmillo de Escarcha, Veredicto Nocturno) y regresar a Alto Sello no como penitente, sino como acreedora.
### 2.3 Quién más vio el segundo despertar del Rey Ciego
Resolución: El segundo despertar del Rey Ciego fue presenciado en secreto por la Abadesa de Alto Sello y el Clérigo del Almacén. Ocurrió hace tres inviernos, cuando la veta viva de la nave vieja resplandeció en carmesí intenso tras abrirse la grieta de Vega. El Rey Ciego, cuyos ojos llevan siglos cristalizados de no parpadear, abrió los parpados para pronunciar su sentencia: "El sello no se cobra, se vive... y la marea ya no responde a vuestras monedas". La Abadesa ocultó el suceso y reforzó los peajes del Libro para acelerar la llegada de una nueva Cuarta.
### 2.4 Qué secó el Bosque Petrificado en una sola noche
Resolución: El Bosque Petrificado se calcificó al instante debido al pulso de absorción elemental desatado por el Cristal Madre hace veinte años, en el momento preciso en que Maren descendió a la Sima de Cuarzo. Para contener la veta hirviente del pozo, la piedra absorbió toda la savia viva y la humedad de la vegetación del sur en un radio de tres leguas, cristalizando los troncos en piedra con savia de ámbar congelada en su interior.
### 2.5 Destino del Salinero, los Monjes de las Cumbres y la Cuadrilla de las Minas
El Salinero de la Marisma de Sal: Al petrificarse la balsa hundida, el salinero quedó atascado en su barca intentando salvar la cosecha de sal. Murió transformándose en estatua mineral. En su barca seca dejó la caracola_salinero, en la cual aún suena el eco de la marea extinta.
Los Monjes de las Cumbres Heladas: Cuando la fe de la Iglesia se convirtió en cobro de peajes, los monjes del santuario de montaña dejaron de encender los tres braseros sagrados. El viento helado de la veta los consumió, convirtiéndolos en los acólitos sin rostro conocidos como los Vigías Glaciales.
La Cuadrilla de las Minas de Cuarzo: Durante la excavación de las galerías norte, los mineros rompieron una geoda viva que solo brota a oscuras. La veta los devoró mientras trabajaban, transformándolos en los Mineros Cristalizados y el Capataz Cristalizado que hoy vagan arrastrando sus picos.
### 2.6 Naturaleza e Identidad de los Alguaciles del Sello
Resolución: Los "Alguaciles del Sello" eran el brazo armado e inquisitorial de la Iglesia de Alto Sello. Encargados de ejecutar los desahucios, cobrar el peaje del molino a la fuerza y arrebatar a las niñas marcadas en las aldeas endeudadas. Sus líderes caídos son los subjefes del juego: el Confesor del Péndulo (que guarda la Capilla de la Escarcha) y el Juez de la Campana (que custodia el Claustro del Juicio).
---

3. Matriz de Corrección de Continuidad (Biblia/Glosario vs. Código Godot)
Esta matriz resuelve de forma definitiva las 18 discrepancias entre el texto de la Biblia Narrativa y las variables asignadas en los scripts de Godot. La columna**Versión Canónica Aprobada**indica el valor que debe imperar en la producción final del juego.
| Término / Elemento | En el Glosario / Biblia | En el Juego Actual (Godot) | Versión Canónica Aprobada ("Qué vale") |
| --- | --- | --- | --- |
| **Relación Maren - Sela** | Maren es la madre biológica de Sela; bajó al pozo por ella hace 20 años. | No se explicita la relación familiar en los diálogos iniciales. | **Canónico Biblia:**Se confirma explícitamente en el diálogo de la Sima (`dlg.maren.legacy`) y en el examen de la Abadesa (`dlg.abbess.reveal.3`). |
| **Infancia de Sela** | Criada en la abadía por la Abadesa; huyó a los 17 años (hace 10 años). | Solo se mencionan 10 años de vagabundeo y combates de cuarzo. | **Canónico Biblia:**Criada en Alto Sello como Cuarta, huyó hace 10 años y regresó a los 27 a cobrar la cuenta. |
| **La Cuarta e Identidad** | Título de las niñas marcadas. Todas anotadas genéricamente como «Sela». | Se menciona un "cuarto nombre borrado" sin definir. | **Canónico Unificado:**«Sela» es el título otorgado por la abadía tras borrar su verdadero nombre de nacimiento. |
| **NPCs Principales** | Abadesa, Hermana Ile, Molinero Basto con arcos completos de diálogo. | Faltan nodos o figuran como NPCs genéricos sin nombre. | **Canónico Biblia:**Implementación completa de Abadesa, Hermana Ile y Molinero Basto con sus claves narrativas exactas. |
| **Ordo y Mara** | Nombres propios del Recaudador eclesiástico y la Mercader. | «Recaudador del Peaje» y «Mercader de Vado Ceniza». | **Canónico Biblia:**Asignar los nombres**Recaudador Ordo**(`npc_collector_ord`) y**Mara la Mercader**(`npc_merchant_mara`). |
| **El Anciano de Vado** | Firmó la entrega de Maren y escondió la llave de cuarzo en el molino. | No menciona el acuerdo de Maren ni el origen de la llave. | **Canónico Biblia:**El Anciano confiesa haber firmado la décima y escondido la`quartz_key`por remordimiento. |
| **Antigüedad del Pozo** | Sellado hace 20 años tras el descenso de Maren. | "Sellado hace tres inviernos". | **Canónico Biblia:**Sellado hace**20 años**. El "segundo despertar" de la veta ocurrió hace 3 inviernos. |
| **Drop: Colmillo de Escarcha** | Lo guarda la Nodriza (Maren) en la Sima de Cuarzo. | Aparece en el Altar Helado antes del Centinela. | **Canónico Biblia:**Es el drop legendario de**Maren**al ser vencida en la Sima (`weapon.frost_fang`). |
| **Drop: Veredicto Nocturno** | Lo guarda el Rey Ciego en la nave vieja de Alto Sello. | Lo suelta Maren en la versión preliminar. | **Canónico Biblia:**Es el drop legendario del**Rey Ciego**tras el combate final (`weapon.night_verdict`). |
| **Drop: Llave de Cuarzo** | Escondida por el Anciano en el cofre del molino; abre el pozo de Vado. | La suelta el Centinela y abre múltiples áreas. | **Canónico Biblia:**Se obtiene en el cofre del molino (`item.quartz_key`) y abre el pozo de Vado Ceniza. |
| **Ubicación de la Sima** | Profundidad directa bajo el pozo antiguo de Vado Ceniza. | Se accede desde Vega de Cuarzo. | **Canónico Biblia:**La Sima de Cuarzo yace directamente en el abismo bajo el pozo de Vado Ceniza. |
| **Arena del Centinela** | Cueva del Centinela en Vega de Cuarzo (espacio subterráneo). | Anfiteatro de Vega al aire libre. | **Canónico Biblia:**Cueva subterránea de Vega donde el mineral petrificó al guerrero mientras velaba. |
| **Estado de Alto Sello** | Sede eclesiástica rica, limpia y silenciosa; huele a cera y dinero. | Santuario nocturno en ruinas completamente destruido. | **Canónico Unificado:**La abadía exterior es rica y limpia; la nave vieja del fondo está invadida por la veta carmesí. |
| **Prados de Ceniza** | Maizal que susurra, molino de Basto y cofre de la llave. | Pradera vacía sin molino ni maizal en el prototipo. | **Canónico Biblia:**Reconstruir la zona con el maizal de los Brutos, el molino de Basto y el cofre de la llave. |
| **Páramo de Ceniza y Brutos** | Zona de desierto mineral y enemigos campesinos devueltos. | Ausentes en la build preliminar. | **Canónico Biblia:**Incluir el Páramo de Ceniza y los Brutos de Ceniza en las tablas de encuentros del Acto I. |
| **Categoría: Hostigadores** | Tipo de enemigo específico que suelta pernos agrietados (`cracked_bolt`). | Categoría genérica que agrupa múltiples unidades. | **Canónico Biblia:**Enemigo inquisitorial específico armado con ballesta que suelta`cracked_bolt`. |
| **La Décima Eclesiástica** | Tributo de carne humana (niñas marcadas) para renovar la vigilia. | Solo figura el diezmo económico en monedas. | **Canónico Biblia:**La décima en carne es la razón central del sacrificio de Maren y la crianza de Sela. |
| **Requisitos de Final I** | 15.000 monedas, páginas del Libro, 6 subjefes, 3 legendarias y rito nocturno. | Pago de 150 monedas en la versión simple. | **Canónico Aprobado:**Se exige la resolución de`side.mill_deal`(150 monedas en molino / 15.000 en rito final), las 3 armas legendarias y la Esquirla. |

Término / Elemento
En el Glosario / Biblia
En el Juego Actual (Godot)
Versión Canónica Aprobada ("Qué vale")
**Relación Maren - Sela**
Maren es la madre biológica de Sela; bajó al pozo por ella hace 20 años.
No se explicita la relación familiar en los diálogos iniciales.
**Canónico Biblia:**Se confirma explícitamente en el diálogo de la Sima (`dlg.maren.legacy`) y en el examen de la Abadesa (`dlg.abbess.reveal.3`).
**Infancia de Sela**
Criada en la abadía por la Abadesa; huyó a los 17 años (hace 10 años).
Solo se mencionan 10 años de vagabundeo y combates de cuarzo.
**Canónico Biblia:**Criada en Alto Sello como Cuarta, huyó hace 10 años y regresó a los 27 a cobrar la cuenta.
**La Cuarta e Identidad**
Título de las niñas marcadas. Todas anotadas genéricamente como «Sela».
Se menciona un "cuarto nombre borrado" sin definir.
**Canónico Unificado:**«Sela» es el título otorgado por la abadía tras borrar su verdadero nombre de nacimiento.
**NPCs Principales**
Abadesa, Hermana Ile, Molinero Basto con arcos completos de diálogo.
Faltan nodos o figuran como NPCs genéricos sin nombre.
**Canónico Biblia:**Implementación completa de Abadesa, Hermana Ile y Molinero Basto con sus claves narrativas exactas.
**Ordo y Mara**
Nombres propios del Recaudador eclesiástico y la Mercader.
«Recaudador del Peaje» y «Mercader de Vado Ceniza».
**Canónico Biblia:**Asignar los nombres**Recaudador Ordo**(`npc_collector_ord`) y**Mara la Mercader**(`npc_merchant_mara`).
**El Anciano de Vado**
Firmó la entrega de Maren y escondió la llave de cuarzo en el molino.
No menciona el acuerdo de Maren ni el origen de la llave.
**Canónico Biblia:**El Anciano confiesa haber firmado la décima y escondido la`quartz_key`por remordimiento.
**Antigüedad del Pozo**
Sellado hace 20 años tras el descenso de Maren.
"Sellado hace tres inviernos".
**Canónico Biblia:**Sellado hace**20 años**. El "segundo despertar" de la veta ocurrió hace 3 inviernos.
**Drop: Colmillo de Escarcha**
Lo guarda la Nodriza (Maren) en la Sima de Cuarzo.
Aparece en el Altar Helado antes del Centinela.
**Canónico Biblia:**Es el drop legendario de**Maren**al ser vencida en la Sima (`weapon.frost_fang`).
**Drop: Veredicto Nocturno**
Lo guarda el Rey Ciego en la nave vieja de Alto Sello.
Lo suelta Maren en la versión preliminar.
**Canónico Biblia:**Es el drop legendario del**Rey Ciego**tras el combate final (`weapon.night_verdict`).
**Drop: Llave de Cuarzo**
Escondida por el Anciano en el cofre del molino; abre el pozo de Vado.
La suelta el Centinela y abre múltiples áreas.
**Canónico Biblia:**Se obtiene en el cofre del molino (`item.quartz_key`) y abre el pozo de Vado Ceniza.
**Ubicación de la Sima**
Profundidad directa bajo el pozo antiguo de Vado Ceniza.
Se accede desde Vega de Cuarzo.
**Canónico Biblia:**La Sima de Cuarzo yace directamente en el abismo bajo el pozo de Vado Ceniza.
**Arena del Centinela**
Cueva del Centinela en Vega de Cuarzo (espacio subterráneo).
Anfiteatro de Vega al aire libre.
**Canónico Biblia:**Cueva subterránea de Vega donde el mineral petrificó al guerrero mientras velaba.
**Estado de Alto Sello**
Sede eclesiástica rica, limpia y silenciosa; huele a cera y dinero.
Santuario nocturno en ruinas completamente destruido.
**Canónico Unificado:**La abadía exterior es rica y limpia; la nave vieja del fondo está invadida por la veta carmesí.
**Prados de Ceniza**
Maizal que susurra, molino de Basto y cofre de la llave.
Pradera vacía sin molino ni maizal en el prototipo.
**Canónico Biblia:**Reconstruir la zona con el maizal de los Brutos, el molino de Basto y el cofre de la llave.
**Páramo de Ceniza y Brutos**
Zona de desierto mineral y enemigos campesinos devueltos.
Ausentes en la build preliminar.
**Canónico Biblia:**Incluir el Páramo de Ceniza y los Brutos de Ceniza en las tablas de encuentros del Acto I.
**Categoría: Hostigadores**
Tipo de enemigo específico que suelta pernos agrietados (`cracked_bolt`).
Categoría genérica que agrupa múltiples unidades.
**Canónico Biblia:**Enemigo inquisitorial específico armado con ballesta que suelta`cracked_bolt`.
**La Décima Eclesiástica**
Tributo de carne humana (niñas marcadas) para renovar la vigilia.
Solo figura el diezmo económico en monedas.
**Canónico Biblia:**La décima en carne es la razón central del sacrificio de Maren y la crianza de Sela.
**Requisitos de Final I**
15.000 monedas, páginas del Libro, 6 subjefes, 3 legendarias y rito nocturno.
Pago de 150 monedas en la versión simple.
**Canónico Aprobado:**Se exige la resolución de`side.mill_deal`(150 monedas en molino / 15.000 en rito final), las 3 armas legendarias y la Esquirla.
---

4. Especificación Técnica de Claves JSON y Triggers para Godot 4
Para garantizar la correcta integración técnica en Godot 4 sin romper esquemas existentes, se proporcionan las claves exactas de localización para el archivo`locale.es.json`.
### 4.1 Nodos de Diálogo de la Abadesa y el Anciano
{
  "dlg.elder.mill_confession.1": "El eco del maizal no es un viento cualquiera, forastera. Lleva veinte años llamando a la puerta. No me pidas que te diga qué hay debajo del pozo ni quién bajó primero... Yo estuve allí cuando los prelados de Alto Sello trajeron el Libro.",
  "dlg.elder.mill_confession.2": "Los prelados no vienen sin cobrar. Diles lo que firmaste, viejo.",
  "dlg.elder.mill_confession.3": "Vado Ceniza debía trescientas monedas de bronce y dos cosechas enteras. La Iglesia no aceptó el grano. Exigieron carne marcada. Maren... la madre de la niña... se ofreció a bajar a la Sima para que no se llevaran a su pequeña. Yo firmé el pliego con cera carmesí.",
  "dlg.elder.mill_confession.4": "Y la Iglesia se llevó a la niña de todos modos.",
  "dlg.elder.mill_confession.5": "Se la llevaron a la abadía antes del amanecer. Dijeron que una marcada pertenece al Sello desde que nace. Por eso escondí la llave de cuarzo en el cofre del molino... No fue para guardarla de la Iglesia; fue para no tener la prueba de mi cobardía en casa.",
  "dlg.elder.mill_confession.6": "Lo sé. No es una llave: es una deuda que cambia de mano.",
  
  "dlg.abbess.reveal.1": "El Rey Ciego ha muerto, y tú bajas de la nave viva y entera. No has venido a rezar. No has venido a liberar a nadie. Creí que eras la Cuarta que venía a renovar la vigilia... y no eres la cuarta vigilia, hija. Eres la que viene a cobrar.",
  "dlg.abbess.reveal.2": "Naciste en Vado Ceniza, de Maren, con la marca en la palma. Esta casa te crió como Cuarta y te enseñó el rito, el juramento, los nombres de los custodios y el manejo de la Esquirla.",
  "dlg.abbess.reveal.3": "Maren bajó al pozo por ti, para que no te tocara a ti; y tú has bajado a arrancarle el colmillo. El Centinela guardaba la veta y el Rey Ciego miraba el altar: los dos han caído para que llegues hasta aquí.",
  "dlg.abbess.reveal.4": "Al anciano le hiciste creer que saldabas su culpa; a la hermana Ile, que abrías el pozo por fe. A mí me has dejado criarte y ponerte delante la Esquirla del Sello, la misma con la que se firma cada vigilia y se rompe cada juramento.",
  "dlg.abbess.reveal.5": "Aunque la dejaras en su relicario, esta casa te puso el arma en el camino. Y la regla del Libro del Sello no la escribí yo: quien paga el peaje entra en la Iglesia; quien no paga se queda fuera. Tú la conocías mejor que nadie.",
  "dlg.abbess.reveal.6": "Sela no es tu nombre: es el que te dimos. No sé qué harás en el altar: romper el juramento u ocupar la silla de tu madre. Sé que no has dado un paso por nadie que no seas tú.",
  "dlg.abbess.reveal.7": "Esta casa te hizo el arma y te abrió el camino creyendo que te sacrificaba. Sube, pues. Y que la Madre juzgue lo que hagas con lo que todos te hemos dado."
}
### 4.2 Descripciones de Misiones y Objetos Clave
{
  "quest.mq_01_echo.desc": "El anciano de Vado Ceniza oye algo bajo el maizal y quiere probar a la forastera antes de decir lo que sabe. Algo que llevaba años callado se mueve bajo los Prados de Ceniza; los Brutos de ceniza salen al atardecer. Si el eco late más deprisa justo cuando pasas tú, no preguntes por qué.",
  "quest.mq_02_sealed_well.desc": "La llave del cofre del molino abre el mecanismo del pozo. Ile retira el sello de piedra; la boca antigua de la Sima guarda lo que se enterró hace veinte años.",
  "quest.mq_03_into_the_pit.desc": "La Sima de Cuarzo se abre bajo el pozo. En el fondo, la Nodriza cría lo que la Madre suelta: no es una bestia, sino una custodia que lleva veinte años esperando. Desciende y arráncale el colmillo. Sela no pregunta cómo se llega; parece conocer el camino mejor de lo que debería.",
  "quest.mq_04_warden_of_quartz.desc": "El Centinela de Cuarzo guarda la primera vigilia en la Cueva de Vega. La Iglesia lo llama monstruo para ocultar lo que protege; de su mano de piedra se toma el Filo del Alba.",
  "quest.mq_05_blind_king.desc": "Alto Sello, la Abadesa que espera a la Cuarta y el último custodio que no cierra los ojos en la nave vieja. Sube entera a reclamar el Veredicto Nocturno y decidir el desenlace.",
  "quest.sq_01_mill_toll.desc": "El peaje de 150 monedas, el Libro del Sello y la regla 'quien paga el peaje, entra en la Iglesia; quien no paga, queda fuera'. La deuda del molino de Basto también es la tuya.",
  "item.quartz_key.desc": "Llave que abre el sello del pozo de Vado Ceniza. La hermana Ile la espera: el anciano la escondió en el cofre del molino por remordimiento, y no es una llave, es una deuda que cambia de mano.",
  "item.crystal_shard_main.desc": "Astilla que la abadía arrancó al Cristal Madre: con ella se firma cada vigilia y se rompe cada juramento. Reliquia de la abadía de Alto Sello. No se vende ni se consume."
}
---

### Resumen de Integración para Godot 4
Flujo de Quests: mq_01_echo → Diálogo de confesión del Anciano (dlg.elder.mill_confession) → Recoger quartz_key en molino → mq_02_sealed_well con Hermana Ile → Descender a la Sima (mq_03_into_the_pit).
Drops de Jefes: Modificar en las escenas de Godot Boss_Nurse.tscn para dropear weapon.frost_fang y Boss_BlindKing.tscn para dropear weapon.night_verdict.
Persistencia: Guardar las variables del Libro del Sello (side.mill_deal / side.mill_refused) para condicionar las 3 ramas de epílogo en EndingManager.gd.