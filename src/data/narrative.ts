import type { DialogueNode, EndingId, PersistentProgress, ZoneId } from '../types';

export interface ZoneMeta {
  id: ZoneId;
  name: string;
  subtitle: string;
  isSettlement: boolean;
  isNight: boolean;
  hasQuartzStorm: boolean;
}

export const ZONE_META: Record<ZoneId, ZoneMeta> = {
  vado_ceniza: {
    id: 'vado_ceniza',
    name: 'Vado Ceniza',
    subtitle: 'Asentamiento endeudado',
    isSettlement: true,
    isNight: false,
    hasQuartzStorm: false,
  },
  prados_ceniza: {
    id: 'prados_ceniza',
    name: 'Prados de Ceniza',
    subtitle: 'Pradera · Camino del Norte',
    isSettlement: false,
    isNight: false,
    hasQuartzStorm: true,
  },
  vega_cuarzo: {
    id: 'vega_cuarzo',
    name: 'Vega de Cuarzo',
    subtitle: 'Pradera · Ruinas de la Vigilia',
    isSettlement: false,
    isNight: false,
    hasQuartzStorm: true,
  },
  sendero_molino: {
    id: 'sendero_molino',
    name: 'Sendero del Molino',
    subtitle: 'Pradera · Peaje de la Iglesia',
    isSettlement: false,
    isNight: false,
    hasQuartzStorm: true,
  },
  sima_cuarzo: {
    id: 'sima_cuarzo',
    name: 'La Sima de Cuarzo',
    subtitle: 'Mazmorra · Veta Profunda',
    isSettlement: false,
    isNight: true,
    hasQuartzStorm: false,
  },
  alto_sello: {
    id: 'alto_sello',
    name: 'Alto Sello',
    subtitle: 'Sede de la Iglesia · Altar Madre',
    isSettlement: true,
    isNight: true,
    hasQuartzStorm: false,
  },
  cripta_ceniza: {
    id: 'cripta_ceniza',
    name: 'Cripta de la Ceniza',
    subtitle: 'Catacumba · Brasas y Tambaleo',
    isSettlement: false,
    isNight: true,
    hasQuartzStorm: false,
  },
  capilla_escarcha: {
    id: 'capilla_escarcha',
    name: 'Capilla de la Escarcha',
    subtitle: 'Nave Helada · Frío y Celeridad',
    isSettlement: false,
    isNight: true,
    hasQuartzStorm: true,
  },
  claustro_juicio: {
    id: 'claustro_juicio',
    name: 'Claustro del Juicio',
    subtitle: 'Patio Inquisitorial · Marca y Tormenta',
    isSettlement: false,
    isNight: true,
    hasQuartzStorm: true,
  },
  bosque_petrificado: {
    id: 'bosque_petrificado',
    name: 'Bosque Petrificado',
    subtitle: 'Arboleda de Piedra · Ceniza y Ámbar',
    isSettlement: false,
    isNight: false,
    hasQuartzStorm: false,
  },
  marisma_sal: {
    id: 'marisma_sal',
    name: 'Marisma de Sal',
    subtitle: 'Salinas Viejas · Costra y Marea',
    isSettlement: false,
    isNight: false,
    hasQuartzStorm: false,
  },
  cumbres_heladas: {
    id: 'cumbres_heladas',
    name: 'Cumbres Heladas',
    subtitle: 'Santuario Alto · Hielo y Ventisca',
    isSettlement: false,
    isNight: false,
    hasQuartzStorm: false,
  },
  minas_cuarzo: {
    id: 'minas_cuarzo',
    name: 'Minas de Cuarzo',
    subtitle: 'Galerías · Vías y Vetas Vivas',
    isSettlement: false,
    isNight: true,
    hasQuartzStorm: false,
  },
  balsa_hundida: {
    id: 'balsa_hundida',
    name: 'Balsa Hundida',
    subtitle: 'Sala de subjefe · Marisma de Sal',
    isSettlement: false,
    isNight: false,
    hasQuartzStorm: false,
  },
  camara_horno: {
    id: 'camara_horno',
    name: 'Cámara del Horno',
    subtitle: 'Sala de subjefe · Cripta de la Ceniza',
    isSettlement: false,
    isNight: true,
    hasQuartzStorm: false,
  },
  abside_coro: {
    id: 'abside_coro',
    name: 'Ábside del Coro',
    subtitle: 'Sala de subjefe · Capilla de la Escarcha',
    isSettlement: false,
    isNight: true,
    hasQuartzStorm: true,
  },
};

export const DIALOGUES: Record<string, DialogueNode> = {
  // Vado Ceniza — Anciano / Vigía del Pozo
  vado_elder_start: {
    id: 'vado_elder_start',
    speaker: 'Anciano de Vado Ceniza',
    side: 'right',
    portrait: 'assets/ui/portrait_elder.png',
    npcPortrait: 'assets/ui/portrait_elder.png',
    expression: 'solemne',
    text: 'No esperaba ver a nadie cruzar Vado Ceniza con esta ceniza. La Iglesia selló el [[q:mq_well:Pozo Sellado]] hace veinte años; el [[q:mq_centinela:Centinela de Cuarzo]] espera en Vega de Cuarzo, tras una barrera de tres huecos.',
    lines: [
      {
        speaker: 'Anciano de Vado Ceniza',
        side: 'right',
        portrait: 'assets/ui/portrait_elder.png',
        expression: 'solemne',
        text: 'No esperaba ver a nadie cruzar Vado Ceniza con esta ceniza. La Iglesia selló el [[q:mq_well:Pozo Sellado]] hace veinte años.',
      },
      {
        speaker: 'Sela',
        side: 'left',
        portrait: 'assets/ui/portrait_sela.png',
        expression: 'serio',
        text: 'La astilla de mi palma no ha dejado de latir desde que crucé el vado. Si el cristal responde aquí, necesito ver el brocal.',
      },
      {
        speaker: 'Anciano de Vado Ceniza',
        side: 'right',
        portrait: 'assets/ui/portrait_elder.png',
        expression: 'cauteloso',
        text: 'El Cristal recuerda cada firma. Tres subjefes guardan los fragmentos de la barrera de Vega; o fuerza el [[q:mq_well:Pozo Sellado]] con la palma y tres Astillas de cristal.',
      },
    ],
    choices: [
      { label: '«Ábreme paso. Me ocuparé del Centinela.»', nextNode: 'vado_elder_debt' },
      { label: '«¿Qué mantiene dormido al Cristal Madre?»', nextNode: 'vado_elder_oath' },
      { label: '«¿Has escuchado algún rumor sobre reliquias?»', nextNode: 'vado_elder_rumor' },
      { label: '«Seguiré mi camino.»' },
    ],
  },
  vado_elder_debt: {
    id: 'vado_elder_debt',
    speaker: 'Anciano de Vado Ceniza',
    side: 'right',
    portrait: 'assets/ui/portrait_elder.png',
    npcPortrait: 'assets/ui/portrait_elder.png',
    expression: 'inquieto',
    text: 'Si aún no llevas equipo suficiente, ¿por qué no preguntas al [[q:sq_vado_merchant:Mercader de Vado Ceniza]] en el puesto del este? Cuando estés lista, reúne los tres fragmentos en Marisma, Cripta y Capilla, o apoya la mano en el [[q:mq_well:Pozo Sellado]].',
    choices: [
      { label: '«No te preocupes. Sé exactamente cuánto pesa un sello.»' },
    ],
  },
  vado_elder_oath: {
    id: 'vado_elder_oath',
    speaker: 'Anciano de Vado Ceniza',
    side: 'right',
    portrait: 'assets/ui/portrait_elder.png',
    npcPortrait: 'assets/ui/portrait_elder.png',
    expression: 'serio',
    text: 'Tres custodios sostienen la vigilia: el [[q:mq_centinela:Centinela de Cuarzo]] en [[q:mq_centinela:Vega de Cuarzo]], [[q:mq_maren:Maren, Nodriza de la Sima]] en [[q:mq_maren:La Sima de Cuarzo]] y [[q:mq_rey_ciego:El Rey Ciego]] en [[q:mq_rey_ciego:Alto Sello]]. La llave de cuarzo la escondí en el cofre del molino. No fue para guardarla de la Iglesia; fue para no tenerla en casa.',
    lines: [
      {
        speaker: 'Anciano de Vado Ceniza',
        side: 'right',
        portrait: 'assets/ui/portrait_elder.png',
        expression: 'serio',
        text: 'Tres custodios sostienen la vigilia: el [[q:mq_centinela:Centinela de Cuarzo]] en Vega de Cuarzo, [[q:mq_maren:Maren, Nodriza de la Sima]] y [[q:mq_rey_ciego:El Rey Ciego]] en [[q:mq_rey_ciego:Alto Sello]].',
      },
      {
        speaker: 'Sela',
        side: 'left',
        portrait: 'assets/ui/portrait_sela.png',
        expression: 'solemne',
        text: 'Tres nombres grabados en la piedra... y un cuarto que la Iglesia prefirió borrar.',
      },
      {
        speaker: 'Anciano de Vado Ceniza',
        side: 'right',
        portrait: 'assets/ui/portrait_elder.png',
        expression: 'inquieto',
        text: 'La llave de cuarzo la escondí en el cofre del molino. No fue para guardarla de la Iglesia; fue para no tenerla en casa.',
      },
    ],
    choices: [
      { label: '«Comprobaré si siguen cumpliendo su parte.»' },
      { label: '«Gracias por el aviso.»' },
    ],
  },
  vado_elder_rumor: {
    id: 'vado_elder_rumor',
    speaker: 'Anciano de Vado Ceniza',
    side: 'right',
    portrait: 'assets/ui/portrait_elder.png',
    npcPortrait: 'assets/ui/portrait_elder.png',
    expression: 'cauteloso',
    text: 'Escuché un rumor sobre el [[q:sq_frost_fang:Colmillo de Escarcha]]: si vas al [[q:sq_frost_fang:Sendero del Molino]] al este de los Prados y cruzas más allá del peaje, hallarás el [[q:sq_frost_fang:Altar Helado]]. Su escarcha debilita al [[q:mq_centinela:Centinela de Cuarzo]].',
    choices: [
      { label: '«Lo tendré presente.»' },
    ],
  },

  // Pozo sellado de Vado Ceniza
  vado_well_sealed: {
    id: 'vado_well_sealed',
    speaker: 'Sela',
    side: 'left',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'serio',
    text: 'Una aguja de cuarzo azulado obstruye el brocal del [[q:mq_well:Pozo Sellado]]. Al acercar tu mano izquierda, la astilla de tu palma vibra con un pulso frío y familiar. Nivel recomendado: 11.',
    choices: [
      { label: 'Apoyar la palma izquierda (gasta 3 Astillas de cristal).', nextNode: 'vado_well_confirm' },
      { label: 'Retirar la mano por ahora.' },
    ],
  },
  vado_well_confirm: {
    id: 'vado_well_confirm',
    speaker: 'Sela',
    side: 'left',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'serio',
    text: 'La palma responde: el Pozo te llevará al ruedo de [[q:mq_centinela:Vega de Cuarzo]], dentro de la barrera. El [[q:mq_centinela:Centinela de Cuarzo]] saldrá enfurecido (+40 % vida, +15 % daño). Nivel recomendado: 11. ¿Forzar el sello?',
    choices: [
      { label: 'Sí, forzar el sello con 3 Astillas de cristal.', action: 'force_well' },
      { label: 'Retirar la mano por ahora.' },
    ],
  },
  vado_well_key: {
    id: 'vado_well_key',
    speaker: 'Sela',
    side: 'left',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'serio',
    text: 'La Llave de cuarzo encaja en el sello. Debajo se abre [[q:mq_maren:La Sima de Cuarzo]]. Nivel recomendado: 18.',
    choices: [
      { label: 'Bajar por el Pozo.', action: 'descend_well' },
      { label: 'Aún no.' },
    ],
  },
  vado_well_open: {
    id: 'vado_well_open',
    speaker: 'Sela',
    side: 'left',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'solemne',
    text: 'El sello del Pozo sigue en su sitio. Hace falta la Llave de cuarzo, escondida en el cofre del molino.',
    choices: [
      { label: 'Apartarse del brocal.' },
    ],
  },

  // Bosque Petrificado y Marisma de Sal
  bosque_anillos: {
    id: 'bosque_anillos',
    speaker: 'Marca en la corteza',
    side: 'right',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'solemne',
    text: '«El Árbol Padre solo atiende a quien sabe esperar. Despierta a sus hijos por edad: primero el que menos años cuenta, al final el que más. Si te equivocas, las raíces te lo dirán».',
    choices: [{ label: 'Contar los anillos.' }],
  },
  bosque_raices: {
    id: 'bosque_raices',
    speaker: 'Hacha clavada',
    side: 'right',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'solemne',
    text: '«No te pares en la tierra rota. Lo que hay debajo oye los pasos».',
    choices: [{ label: 'Seguir andando.' }],
  },
  marisma_compuertas: {
    id: 'marisma_compuertas',
    speaker: 'Tablón del salinero',
    side: 'right',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'solemne',
    text: '«Dos compuertas, la del norte y la del sur. Con las dos abiertas se vacía la balsa grande, y con ella vuelve mi barca. Lo que llevaba dentro, para quien la encuentre».',
    choices: [{ label: 'Buscar las compuertas.' }],
  },
  marisma_costra: {
    id: 'marisma_costra',
    speaker: 'Tablón torcido',
    side: 'right',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'solemne',
    text: '«Donde la sal cruje, no te detengas: aguanta un paso, no dos. Lo de abajo quema».',
    choices: [{ label: 'Pisar con cuidado.' }],
  },

  // Cumbres Heladas
  cumbres_losa: {
    id: 'cumbres_losa',
    speaker: 'Losa del camino',
    side: 'right',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'solemne',
    text: '«Tres fuegos para tres vigilias: el de la cornisa, el del lago y el del peregrino. Mientras ardan los tres, la puerta no conocerá el hielo. Si sopla el viento, arrímate a la roca».',
    choices: [{ label: 'Seguir subiendo.' }],
  },
  cumbres_lago: {
    id: 'cumbres_lago',
    speaker: 'Sela',
    side: 'left',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'cauteloso',
    text: 'Hay algo ahí dentro, en el bloque del centro. El hielo es demasiado grueso para el acero… pero no para una llama.',
    choices: [{ label: 'Volver al lago.' }],
  },

  // Minas de Cuarzo
  minas_pizarra: {
    id: 'minas_pizarra',
    speaker: 'Pizarra de la cuadrilla',
    side: 'right',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'solemne',
    text: 'Con tiza, muchas manos: «La veta buena no brilla con luz: canta sin ella. Apagad los tres faroles del salón y esperad». Debajo, otra letra: «No la despertéis. Se acuerda de nosotros».',
    choices: [{ label: 'Dejar la tiza donde estaba.' }],
  },
  minas_vagoneta: {
    id: 'minas_vagoneta',
    speaker: 'Aviso clavado en un puntal',
    side: 'right',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'serio',
    text: '«Galería norte: las vagonetas pasan solas desde que callamos la mina. Apartaos de la vía cuando tiemble. El tapón del oeste no cede a pico: hará falta una carga entera a toda marcha».',
    choices: [{ label: 'Seguir la vía.' }],
  },

  // Mercader de Vado Ceniza
  vado_merchant: {
    id: 'vado_merchant',
    speaker: 'Mercader de Vado Ceniza',
    side: 'right',
    portrait: 'assets/ui/portrait_merchant.png',
    npcPortrait: 'assets/ui/portrait_merchant.png',
    expression: 'cauteloso',
    text: 'Si subes hacia los Prados, no vayas sin pociones ni filo nuevo. ¿Quieres ver la mercancía del puesto o prefieres que te cuente lo que se murmura en los caminos?',
    lines: [
      {
        speaker: 'Mercader de Vado Ceniza',
        side: 'right',
        portrait: 'assets/ui/portrait_merchant.png',
        expression: 'cauteloso',
        text: 'Si subes hacia los Prados, no vayas sin pociones ni filo nuevo. El polvo de cuarzo mella el acero en una sola noche.',
      },
      {
        speaker: 'Sela',
        side: 'left',
        portrait: 'assets/ui/portrait_sela.png',
        expression: 'serio',
        text: 'Necesito pertrechos que resistan la veta y noticias frescas de los caminos del norte.',
      },
      {
        speaker: 'Mercader de Vado Ceniza',
        side: 'right',
        portrait: 'assets/ui/portrait_merchant.png',
        expression: 'cauteloso',
        text: '¿Quieres ver la mercancía del puesto o prefieres que te cuente lo que se murmura en los caminos?',
      },
    ],
    choices: [
      { label: '«Muéstrame lo que tienes.»', action: 'open_shop_vado' },
      { label: '«¿Qué se rumorea en los caminos?»', nextNode: 'vado_merchant_rumor' },
      { label: '«¿Sabes algo del peaje del molino?»', nextNode: 'vado_merchant_toll' },
      { label: '«Ahora no.»' },
    ],
  },
  vado_merchant_rumor: {
    id: 'vado_merchant_rumor',
    speaker: 'Mercader de Vado Ceniza',
    side: 'right',
    portrait: 'assets/ui/portrait_merchant.png',
    npcPortrait: 'assets/ui/portrait_merchant.png',
    expression: 'inquieto',
    text: 'Escuché un rumor sobre los Prados de Ceniza: si cruzas el camino del norte durante una tormenta de cuarzo, un Errante de Cuarzo aparecerá entre la bruma cargando polvo y monedas. Si te faltan fondos, allí podrás reunirlos.',
    choices: [
      { label: '«Buen dato. Veré tu mercancía primero.»', action: 'open_shop_vado' },
      { label: '«Gracias por el aviso.»' },
    ],
  },
  vado_merchant_toll: {
    id: 'vado_merchant_toll',
    speaker: 'Mercader de Vado Ceniza',
    side: 'right',
    portrait: 'assets/ui/portrait_merchant.png',
    npcPortrait: 'assets/ui/portrait_merchant.png',
    expression: 'inquieto',
    text: 'Al este de los Prados, en el [[q:sq_mill_toll:Sendero del Molino]], el [[q:sq_mill_toll:Recaudador del Peaje]] cobra 150 monedas por inscribir tu nombre en el [[q:sq_mill_toll:Libro del Sello]]. Más allá descansa el [[q:sq_frost_fang:Colmillo de Escarcha]].',
    choices: [
      { label: '«Un nombre en el Libro siempre acaba cobrándose.»' },
      { label: '«Muéstrame lo que vendes.»', action: 'open_shop_vado' },
    ],
  },

  // Recaudador del Peaje (sq_mill_toll)
  mill_toll_start: {
    id: 'mill_toll_start',
    speaker: 'Recaudador del Peaje',
    side: 'right',
    portrait: 'assets/ui/portrait_collector.png',
    npcPortrait: 'assets/ui/portrait_collector.png',
    expression: 'severo',
    text: 'Alto ahí, caminante. Este puente del [[q:sq_mill_toll:Sendero del Molino]] pertenece a la Iglesia. Por 150 monedas inscribo tu nombre en el [[q:sq_mill_toll:Libro del Sello]] y te doy salvoconducto en Alto Sello.',
    lines: [
      {
        speaker: 'Recaudador del Peaje',
        side: 'right',
        portrait: 'assets/ui/portrait_collector.png',
        expression: 'severo',
        text: 'Alto ahí, caminante. Este puente del [[q:sq_mill_toll:Sendero del Molino]] pertenece a la Iglesia.',
      },
      {
        speaker: 'Sela',
        side: 'left',
        portrait: 'assets/ui/portrait_sela.png',
        expression: 'serio',
        text: 'Siempre un libro, siempre un cobro. ¿Cuánto cuesta cruzar sin que anoten mi rostro?',
      },
      {
        speaker: 'Recaudador del Peaje',
        side: 'right',
        portrait: 'assets/ui/portrait_collector.png',
        expression: 'severo',
        text: 'Por 150 monedas inscribo tu nombre en el [[q:sq_mill_toll:Libro del Sello]] y te doy salvoconducto en Alto Sello. Sin tinta, no hay paso oficial.',
      },
    ],
    choices: [
      {
        label: 'Pagar 150 monedas y registrarte en el Libro del Sello.',
        action: 'toll_pay',
        condition: (p: PersistentProgress) => p.millToll === 'unresolved' && p.coins >= 150,
      },
      {
        label: '«No tengo 150 monedas todavía.»',
        nextNode: 'mill_toll_no_coins',
        condition: (p: PersistentProgress) => p.millToll === 'unresolved' && p.coins < 150,
      },
      {
        label: '«No pienso pagar ni una moneda a la Iglesia.» (Rechazar el peaje)',
        action: 'toll_refuse',
        condition: (p: PersistentProgress) => p.millToll === 'unresolved',
      },
      {
        label: '«Volveré más tarde.»',
      },
    ],
  },
  mill_toll_no_coins: {
    id: 'mill_toll_no_coins',
    speaker: 'Recaudador del Peaje',
    side: 'right',
    portrait: 'assets/ui/portrait_collector.png',
    npcPortrait: 'assets/ui/portrait_collector.png',
    expression: 'severo',
    text: 'Parece que no tienes 150 monedas encima. Vuelve cuando tengas la suma completa; si necesitas vender polvo o pertrechos, ¿por qué no preguntas al [[q:sq_vado_merchant:Mercader de Vado Ceniza]] o cazas errantes en los Prados?',
    choices: [
      { label: '«Volveré cuando reúna las monedas.»' },
      {
        label: '«Mejor aún: no pienso pagarles nada.» (Rechazar el peaje)',
        action: 'toll_refuse',
      },
    ],
  },
  mill_toll_paid_done: {
    id: 'mill_toll_paid_done',
    speaker: 'Recaudador del Peaje',
    side: 'right',
    portrait: 'assets/ui/portrait_collector.png',
    npcPortrait: 'assets/ui/portrait_collector.png',
    expression: 'solemne',
    text: 'Tu nombre ya figura en el Libro del Sello, forastera. Cuando llegues a [[q:mq_altar:Alto Sello]], la piedra y el almacén de la Iglesia te reconocerán como parte de la casa.',
    choices: [{ label: '«Eso espero. Cada casa responde por sus cuentas.»' }],
  },
  mill_toll_refused_done: {
    id: 'mill_toll_refused_done',
    speaker: 'Recaudador del Peaje',
    side: 'right',
    portrait: 'assets/ui/portrait_collector.png',
    npcPortrait: 'assets/ui/portrait_collector.png',
    expression: 'severo',
    text: 'Lo dejaste claro: no me ayudarás ni pagarás el registro. No vuelvas por aquí. Para la Iglesia eres una deudora sin rostro; sigue tu camino hacia [[q:mq_maren:La Sima de Cuarzo]] bajo tu propio riesgo.',
    choices: [{ label: '«Prefiero entrar sin deberles el recibo.»' }],
  },

  // Clérigo de Alto Sello (Antesala frente al portón del Rey Ciego)
  alto_cleric: {
    id: 'alto_cleric',
    speaker: 'Clérigo de Alto Sello',
    side: 'right',
    portrait: 'assets/ui/portrait_cleric.png',
    npcPortrait: 'assets/ui/portrait_cleric.png',
    expression: 'inquieto',
    text: 'Detente en la antesala, forastera. Tras ese arco de piedra aguarda [[q:mq_rey_ciego:El Rey Ciego]], y las vetas de cuarzo helado ya ahogan la cámara entera.',
    lines: [
      {
        speaker: 'Clérigo de Alto Sello',
        side: 'right',
        portrait: 'assets/ui/portrait_cleric.png',
        expression: 'inquieto',
        text: 'Detente en la antesala, forastera. No cruces ese umbral a la ligera: tras las columnas heladas aguarda [[q:mq_rey_ciego:El Rey Ciego]].',
      },
      {
        speaker: 'Sela',
        side: 'left',
        portrait: 'assets/ui/portrait_sela.png',
        expression: 'serio',
        text: 'El frío del cuarzo se siente incluso desde aquí. ¿Por qué te quedas fuera de la cámara?',
      },
      {
        speaker: 'Clérigo de Alto Sello',
        side: 'right',
        portrait: 'assets/ui/portrait_cleric.png',
        expression: 'severo',
        text: 'Porque nadie sin la marca sobrevive al segundo despertar del Rey. Si cae de rodillas, aléjate: el pulso del sello te repelerá antes de que se alce con el doble de furia. Abastécete aquí antes de cruzar la puerta.',
      },
    ],
    choices: [
      { label: '«Muéstrame el almacén del Sello antes de entrar.»', action: 'open_shop_alto' },
      { label: '«¿Qué necesito para tocar el Altar?»', nextNode: 'alto_cleric_2' },
      { label: '«Cruzaré el umbral ahora.»' },
    ],
  },
  alto_cleric_2: {
    id: 'alto_cleric_2',
    speaker: 'Clérigo de Alto Sello',
    side: 'right',
    portrait: 'assets/ui/portrait_cleric.png',
    npcPortrait: 'assets/ui/portrait_cleric.png',
    expression: 'inquieto',
    text: 'Mientras [[q:mq_rey_ciego:El Rey Ciego]] siga custodiando la nave interior, el [[q:mq_altar:Altar del Cristal Madre]] rechazará tu mano. Prepara fuego, cristal y bálsamos en esta antesala antes de cruzar el arco.',
    choices: [{ label: '«Lo veremos frente a la piedra.»' }],
  },

  // Altar de Vado Ceniza (Primer Custodio)
  vado_altar_custodian: {
    id: 'vado_altar_custodian',
    speaker: 'Sela',
    side: 'left',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'serio',
    text: 'El [[q:mq_centinela:Altar de Vado Ceniza]] reposa vacío. El [[q:mq_centinela:Centinela de Cuarzo]] espera ahora en [[q:mq_centinela:Vega de Cuarzo]], tras la barrera de cristal.',
    choices: [
      { label: 'Volver a la plaza.' },
    ],
  },
  vado_altar_cleared: {
    id: 'vado_altar_cleared',
    speaker: 'Sela',
    side: 'left',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'solemne',
    text: 'El cuarzo del altar reposa en silencio. La primera vigilia ha cedido; quedan [[q:mq_maren:La Sima de Cuarzo]], bajo el Pozo, y [[q:mq_rey_ciego:Alto Sello]], al norte de Vega.',
    choices: [{ label: 'Seguir adelante.' }],
  },

  // Altar del Cristal Madre (Clímax)
  altar_locked: {
    id: 'altar_locked',
    speaker: 'Sela',
    side: 'left',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'serio',
    text: 'La veta carmesí rechaza tu mano. Vuelve cuando hayas derrotado a [[q:mq_rey_ciego:El Rey Ciego]] frente a este altar.',
    choices: [{ label: 'Retroceder.' }],
  },
  altar_ready: {
    id: 'altar_ready',
    speaker: 'Sela',
    side: 'left',
    portrait: 'assets/ui/portrait_sela.png',
    expression: 'solemne',
    text: 'Los custodios han caído. El [[q:mq_altar:Altar del Cristal Madre]] late a un palmo de tu mano izquierda. Ha llegado el momento de decidir el destino del sello.',
    choices: [
      { label: 'Apoyar la palma marcada sobre el Cristal Madre.', action: 'trigger_ending' },
      { label: 'Aún no.' },
    ],
  },
};

export interface EndingSlide {
  imagePath: string;
  captionTitle: string;
  text: string;
  quote?: string;
}

export interface EndingText {
  id: EndingId;
  title: string;
  subtitle: string;
  imagePath: string;
  quote: string;
  paragraphs: string[];
  slides: EndingSlide[];
}

export const ENDINGS: Record<EndingId, EndingText> = {
  ending_shatter: {
    id: 'ending_shatter',
    title: 'Final I · El Juramento Roto',
    subtitle: 'Herencia desde el Libro del Sello',
    imagePath: 'assets/ui/ending_shatter.png',
    quote: '«Pagué el peaje porque toda herencia exige tinta antes que sangre.»',
    paragraphs: [
      'El altar reconoce tu nombre en el Libro. Sela hunde su palma marcada en el núcleo y quiebra el juramento desde dentro.',
      'El mundo se cristaliza bajo el mando de la Cuarta.',
    ],
    slides: [
      {
        imagePath: 'assets/ui/ending_shatter.png',
        captionTitle: 'I · El Nombre en el Libro',
        quote: '«Pagué el peaje porque toda herencia exige tinta antes que sangre.»',
        text: 'Con los tres custodios vencidos, el Altar de Alto Sello reconoce el nombre de Sela inscrito en el Libro del Sello. Las vetas carmesí se inclinan ante su pulso.',
      },
      {
        imagePath: 'assets/ui/ending_shatter_2.png',
        captionTitle: 'II · La Fractura del Núcleo',
        text: 'Sela hunde su palma izquierda marcada en el corazón del Cristal Madre. Una onda dorada y glacial parte las columnas antiguas y quiebra el viejo juramento desde adentro.',
      },
      {
        imagePath: 'assets/ui/ending_shatter_3.png',
        captionTitle: 'III · Dominio de la Cuarta',
        text: 'Sobre las brumas de Vado Ceniza se alzan agujas traslúcidas de cuarzo eterno. Ni deuda ni olvido escapan ya a la vigilia de la Cuarta.',
      },
    ],
  },
  ending_seal: {
    id: 'ending_seal',
    title: 'Final II · El Sello Eterno',
    subtitle: 'Coronación sobre la Sima',
    imagePath: 'assets/ui/ending_seal.png',
    quote: '«No vine a liberar el pozo. Vine a ocupar la silla que me dejaron vacía.»',
    paragraphs: [
      'Sin el Libro, Sela desciende a la Sima y toma el trono helado de Maren.',
      'Bajo una corona de escarcha y ceniza, reina la Cuarta sobre el sello eterno.',
    ],
    slides: [
      {
        imagePath: 'assets/ui/ending_seal.png',
        captionTitle: 'I · La Silla Vacía',
        quote: '«No vine a liberar el pozo. Vine a ocupar la silla que me dejaron vacía.»',
        text: 'Sin su nombre en el Libro de la Iglesia, el Cristal Madre rehúsa quebrarse. Sela contempla el abismo y elige el único pacto que los custodios jamás pudieron romper.',
      },
      {
        imagePath: 'assets/ui/ending_seal_2.png',
        captionTitle: 'II · Descenso a la Sima',
        text: 'Sela desciende por los peldaños helados de La Sima de Cuarzo mientras el silencio glacial envuelve la comarca y los viejos sellos responden a su paso.',
      },
      {
        imagePath: 'assets/ui/ending_seal_3.png',
        captionTitle: 'III · Trono de Escarcha y Ceniza',
        text: 'Bajo una corona de escarcha y ceniza, la Cuarta ocupa el trono de Maren. El sello permanece intacto para siempre, sostenido por una nueva guardiana inmortal.',
      },
    ],
  },
  ending_ash: {
    id: 'ending_ash',
    title: 'Final III · Ceniza y Cristal',
    subtitle: 'El nombre borrado',
    imagePath: 'assets/ui/ending_ash.png',
    quote: '«Sin registro y sin trono, la piedra solo recuerda el silencio.»',
    paragraphs: [
      'Sin registro ni trono, el Cristal Madre se fractura en silencio y se apaga.',
      'Al amanecer, nadie recuerda a la forastera; solo quedan ceniza húmeda y cristal mudo.',
    ],
    slides: [
      {
        imagePath: 'assets/ui/ending_ash.png',
        captionTitle: 'I · El Rechazo de la Deuda',
        quote: '«Sin registro y sin trono, la piedra solo recuerda el silencio.»',
        text: 'Libre de todo registro y ajena a la ambición de los custodios, Sela apoya su astilla sobre el altar no para reclamarlo, sino para extinguir su eco.',
      },
      {
        imagePath: 'assets/ui/ending_ash_2.png',
        captionTitle: 'II · El Último Suspiro del Cristal',
        text: 'El Cristal Madre se resquebraja sin estruendo. Su luz carmesí se deshace en ceniza gris que el viento dispersa mientras la astilla en la mano de Sela se apaga.',
      },
      {
        imagePath: 'assets/ui/ending_ash_3.png',
        captionTitle: 'III · Amanecer sin Huellas',
        text: 'Al alba, la niebla se levanta sobre Vado Ceniza. Nadie recuerda el rostro de la forastera que caminó entre las piedras; solo quedan ceniza húmeda y cristal mudo.',
      },
    ],
  },
};

export function getCurrentObjective(p: PersistentProgress): string {
  const sinLlave = (p.inventory.quartz_key ?? 0) < 1;
  if (!p.bossesDefeated.centinela && (sinLlave || p.bossesDefeated.maren)) {
    if (!p.barreraVegaAbierta && !p.centinelaEnfurecido) {
      return 'Reúne los tres fragmentos (Marisma, Cripta y Capilla) y abre la barrera de Vega de Cuarzo, o fuerza el Pozo Sellado de Vado Ceniza.';
    }
    return 'Derrota al Centinela de Cuarzo en Vega de Cuarzo.';
  }
  if (!p.bossesDefeated.maren) {
    return sinLlave
      ? 'Busca la Llave de cuarzo en el cofre del molino, en el Sendero del Molino.'
      : 'Baja a La Sima de Cuarzo por el Pozo de Vado Ceniza y derrota a Maren.';
  }
  if (!p.bossesDefeated.rey_ciego) {
    return 'Sube a Alto Sello (norte de Vega de Cuarzo) y derrota a El Rey Ciego.';
  }
  return 'Acércate al Altar del Cristal Madre en Alto Sello para decidir el destino del sello.';
}
