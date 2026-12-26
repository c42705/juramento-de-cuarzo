import type { PersistentProgress, ZoneId } from '../types';

export type QuestType = 'main' | 'side';

export interface QuestDef {
  id: string;
  type: QuestType;
  title: string;
  shortObjective: string;
  nextStep: (p: PersistentProgress) => string;
  description: string; // Uses [[q:<questId>:...]] for selective active-quest highlighting
  targetZone: ZoneId;
  targetInteractableId?: string;
  targetBossKind?: 'centinela' | 'maren' | 'rey_ciego';
  isCompleted: (p: PersistentProgress) => boolean;
  isAvailable: (p: PersistentProgress) => boolean;
}

export const QUESTS: QuestDef[] = [
  // ===================== MAIN QUESTS (GOLD #FFD700) =====================
  {
    id: 'mq_well',
    type: 'main',
    title: 'El Pozo de Vado Ceniza',
    shortObjective: 'Habla con el Anciano y abre el Pozo Sellado en la plaza',
    nextStep: (p) =>
      p.zone === 'vado_ceniza'
        ? 'Habla con el Anciano junto a la plaza y pulsa E frente al Pozo Sellado (lado oeste) para abrirlo.'
        : 'Regresa a Vado Ceniza y abre el Pozo Sellado en el centro de la plaza.',
    description:
      'Habla con el [[q:mq_well:Anciano de Vado Ceniza]] y apoya tu palma izquierda sobre el [[q:mq_well:Pozo Sellado]] para despertar el rastro del Juramento.',
    targetZone: 'vado_ceniza',
    targetInteractableId: 'vado_well',
    isAvailable: () => true,
    isCompleted: (p) => p.wellOpened,
  },
  {
    id: 'mq_centinela',
    type: 'main',
    title: 'Primer Custodio · Centinela de Cuarzo',
    shortObjective: 'Derrota al Centinela en el Altar de Vado Ceniza o en Vega de Cuarzo',
    nextStep: (p) =>
      p.zone === 'vado_ceniza'
        ? 'Acércate al Altar de Vado Ceniza (norte de la plaza) y pulsa E para despertar al Centinela de Cuarzo.'
        : p.zone === 'vega_cuarzo'
        ? 'Enfrenta y derrota al Centinela de Cuarzo en la arena central (débil a Escarcha).'
        : 'Ve al Altar de Vado Ceniza o avanza al norte por Prados de Ceniza hasta Vega de Cuarzo.',
    description:
      'Despierta al [[q:mq_centinela:Centinela de Cuarzo]] en el [[q:mq_centinela:Altar de Vado Ceniza]] o en las ruinas de Vega de Cuarzo. Su caída te otorgará Filo del Alba y la [[q:mq_centinela:Llave de cuarzo]].',
    targetZone: 'vado_ceniza',
    targetInteractableId: 'vado_altar_custodian',
    targetBossKind: 'centinela',
    isAvailable: (p) => p.wellOpened || p.bossesDefeated.centinela,
    isCompleted: (p) => p.bossesDefeated.centinela,
  },
  {
    id: 'mq_maren',
    type: 'main',
    title: 'Segundo Custodio · Maren de la Sima',
    shortObjective: 'Desciende a La Sima de Cuarzo (oeste de Vega) y derrota a Maren',
    nextStep: (p) =>
      p.zone === 'sima_cuarzo'
        ? 'Avanza hacia el centro de La Sima de Cuarzo y derrota a Maren (equipa Filo del Alba o usa Ascua).'
        : p.zone === 'vega_cuarzo'
        ? 'Cruza el portal azul al oeste de Vega de Cuarzo para entrar en La Sima de Cuarzo.'
        : 'Viaja o camina hacia Vega de Cuarzo y toma el portal del oeste rumbo a La Sima de Cuarzo.',
    description:
      'Cruza al oeste desde Vega de Cuarzo hacia [[q:mq_maren:La Sima de Cuarzo]] y derrota a [[q:mq_maren:Maren, Nodriza de la Sima]] para reclamar la Esquirla del Sello.',
    targetZone: 'sima_cuarzo',
    targetBossKind: 'maren',
    isAvailable: (p) => p.bossesDefeated.centinela || p.bossesDefeated.maren,
    isCompleted: (p) => p.bossesDefeated.maren,
  },
  {
    id: 'mq_rey_ciego',
    type: 'main',
    title: 'Tercer Custodio · El Rey Ciego',
    shortObjective: 'Asciende a Alto Sello (norte de Vega) y derrota al Rey Ciego',
    nextStep: (p) =>
      p.zone === 'alto_sello'
        ? 'Enfrenta y derrota a El Rey Ciego frente al altar carmesí (débil a Cristal y Fuego).'
        : p.zone === 'vega_cuarzo'
        ? 'Toma el portal carmesí al norte de Vega de Cuarzo para subir a Alto Sello.'
        : 'Ve a Vega de Cuarzo y cruza el portal norte hacia Alto Sello.',
    description:
      'Asciende al norte de Vega de Cuarzo hacia [[q:mq_rey_ciego:Alto Sello]] y vence a [[q:mq_rey_ciego:El Rey Ciego]] frente al altar.',
    targetZone: 'alto_sello',
    targetBossKind: 'rey_ciego',
    isAvailable: (p) => p.bossesDefeated.maren || p.bossesDefeated.rey_ciego,
    isCompleted: (p) => p.bossesDefeated.rey_ciego,
  },
  {
    id: 'mq_altar',
    type: 'main',
    title: 'El Destino del Cristal Madre',
    shortObjective: 'Toca el Altar del Cristal Madre en Alto Sello',
    nextStep: (p) =>
      p.zone === 'alto_sello'
        ? 'Acércate al Altar del Cristal Madre al norte del estrado y pulsa E para decidir el final.'
        : 'Regresa a Alto Sello y acércate al Altar del Cristal Madre.',
    description:
      'Con los custodios caídos, apoya tu palma sobre el [[q:mq_altar:Altar del Cristal Madre]] en [[q:mq_altar:Alto Sello]] para sellar, quebrar o extinguir el Juramento.',
    targetZone: 'alto_sello',
    targetInteractableId: 'mother_altar',
    isAvailable: (p) => p.bossesDefeated.rey_ciego,
    isCompleted: (p) => p.endingReached !== null,
  },

  // ===================== SIDE QUESTS (BLUE #4DA6FF) =====================
  {
    id: 'sq_mill_toll',
    type: 'side',
    title: 'El Peaje del Molino',
    shortObjective: 'Habla con el Recaudador en Sendero del Molino (150 monedas o rechazar)',
    nextStep: (p) =>
      p.zone === 'sendero_molino'
        ? p.coins >= 150
          ? 'Habla con el Recaudador del Peaje junto a la barrera y decide si pagar 150 monedas o rechazarlo.'
          : `Habla con el Recaudador del Peaje (tienes ${p.coins}/150 monedas; consigue más o rechaza el peaje).`
        : p.zone === 'prados_ceniza'
        ? 'Toma el camino y portal al este de Prados de Ceniza hacia Sendero del Molino.'
        : 'Ve a Prados de Ceniza y cruza al este hacia Sendero del Molino para hablar con el Recaudador.',
    description:
      'Al este de Prados de Ceniza, el [[q:sq_mill_toll:Recaudador del Peaje]] vigila el [[q:sq_mill_toll:Sendero del Molino]]. Decide si pagar 150 monedas por el [[q:sq_mill_toll:Libro del Sello]] o rechazar el cobro.',
    targetZone: 'sendero_molino',
    targetInteractableId: 'toll_collector',
    isAvailable: () => true,
    isCompleted: (p) => p.millToll !== 'unresolved',
  },
  {
    id: 'sq_frost_fang',
    type: 'side',
    title: 'Reliquia del Altar Helado',
    shortObjective: 'Recoge Colmillo de Escarcha al fondo de Sendero del Molino',
    nextStep: (p) =>
      p.zone === 'sendero_molino'
        ? 'Cruza la barrera hacia el extremo este y pulsa E junto al cristal azul del Altar Helado.'
        : 'Ve a Sendero del Molino (este de Prados de Ceniza) y avanza hasta el Altar Helado del fondo.',
    description:
      'Una espada glacial reposa al fondo de [[q:sq_frost_fang:Sendero del Molino]]. Recupera [[q:sq_frost_fang:Colmillo de Escarcha]] en el [[q:sq_frost_fang:Altar Helado]].',
    targetZone: 'sendero_molino',
    targetInteractableId: 'shrine_frost_fang',
    isAvailable: () => true,
    isCompleted: (p) => p.unlockedWeapons.includes('weapon.frost_fang'),
  },
  {
    id: 'sq_vado_merchant',
    type: 'side',
    title: 'Pertrechos de Vado Ceniza',
    shortObjective: 'Compra equipo o un filo al Mercader de Vado Ceniza',
    nextStep: (p) =>
      p.zone === 'vado_ceniza'
        ? 'Habla con el Mercader junto al puesto del lado este y adquiere un filo o pieza de equipo.'
        : 'Regresa a Vado Ceniza y visita al Mercader en su puesto del lado derecho de la plaza.',
    description:
      'Visita al [[q:sq_vado_merchant:Mercader de Vado Ceniza]] en el puesto de la plaza para abastecerte de equipo y consultar rumores de la comarca.',
    targetZone: 'vado_ceniza',
    targetInteractableId: 'vado_merchant',
    isAvailable: () => true,
    isCompleted: (p) =>
      p.unlockedWeapons.includes('weapon.quartz_dagger') ||
      p.ownedEquipment.includes('armor.ash_vest') ||
      p.ownedEquipment.includes('acc.swift_boots'),
  },
  {
    id: 'sq_forest',
    type: 'side',
    title: 'Los Años del Bosque',
    shortObjective: 'Despierta los tres tocones del Bosque Petrificado (sur de Vado Ceniza)',
    nextStep: (p) =>
      p.zone === 'bosque_petrificado'
        ? p.mazmorras.includes('bosque_petrificado:S10_18')
          ? 'El Árbol Padre se ha abierto: entra en su tronco, al sur del bosque.'
          : 'Cuenta los anillos de los tres tocones y despiértalos del más joven al más viejo.'
        : 'Sal por el camino del sur de Vado Ceniza hasta el Bosque Petrificado.',
    description:
      'Al caer el Centinela, la raíz que cerraba el [[q:sq_forest:camino del sur]] se partió. Detrás hay un bosque de piedra y, en su centro, el [[q:sq_forest:Árbol Padre]].',
    targetZone: 'bosque_petrificado',
    isAvailable: (p) => p.bossesDefeated.centinela,
    isCompleted: (p) => p.mazmorras.includes('bosque_petrificado:c10_20'),
  },
  {
    id: 'sq_marsh',
    type: 'side',
    title: 'La Barca del Salinero',
    shortObjective: 'Vacía la balsa grande de la Marisma de Sal (oeste de Vado Ceniza)',
    nextStep: (p) => {
      if (p.zone !== 'marisma_sal') return 'Sal por el camino del oeste de Vado Ceniza hasta la Marisma de Sal.';
      const n = ['i4_3', 'i14_19'].filter((k) => p.mazmorras.includes(`marisma_sal:${k}`)).length;
      return n < 2 ? `Abre las compuertas del norte y del sur (${n}/2). La costra fina no aguanta parada.` : 'La balsa está vacía: registra la barca encallada.';
    },
    description:
      'Un salinero perdió su barca en la [[q:sq_marsh:Marisma de Sal]]. Sigue en el fondo de la balsa grande, y sus [[q:sq_marsh:compuertas]] aún giran.',
    targetZone: 'marisma_sal',
    isAvailable: (p) => (p.discoveredRooms ?? []).includes('prados_ceniza'),
    isCompleted: (p) => p.mazmorras.includes('marisma_sal:c9_18'),
  },
  {
    id: 'sq_peaks',
    type: 'side',
    title: 'Tres Fuegos en la Cumbre',
    shortObjective: 'Enciende los tres braseros de las Cumbres Heladas (norte del Claustro)',
    nextStep: (p) => {
      if (p.zone !== 'cumbres_heladas') return p.zone === 'claustro_juicio' ? 'Sube por la escalera del norte del Claustro hasta las Cumbres Heladas.' : 'Ve al Claustro del Juicio (este de Vega) y toma la escalera del norte.';
      const n = ['i4_7', 'i16_11', 'i15_18'].filter((k) => p.mazmorras.includes(`cumbres_heladas:${k}`)).length;
      return n < 3 ? `Enciende los braseros de la cornisa, el lago y el peregrino (${n}/3). Cuando sople el viento, arrímate a la roca.` : 'La puerta del santuario ya no tiene hielo: entra al norte de la plaza.';
    },
    description:
      'En las [[q:sq_peaks:Cumbres Heladas]] queda un santuario cerrado por el hielo. Según la losa del camino, sus [[q:sq_peaks:tres braseros]] mantenían la puerta abierta.',
    targetZone: 'cumbres_heladas',
    isAvailable: (p) => (p.discoveredRooms ?? []).includes('claustro_juicio'),
    isCompleted: (p) => p.mazmorras.includes('cumbres_heladas:c10_2'),
  },
  {
    id: 'sq_mines',
    type: 'side',
    title: 'La Veta que Canta',
    shortObjective: 'Encuentra la veta oculta de las Minas de Cuarzo (norte de la Sima)',
    nextStep: (p) =>
      p.zone === 'minas_cuarzo'
        ? p.mazmorras.includes('minas_cuarzo:l17_9') && p.mazmorras.includes('minas_cuarzo:l18_14') && p.mazmorras.includes('minas_cuarzo:l18_16')
          ? 'La roca se ha abierto al sur del salón de la geoda: recoge lo que guardaba la veta.'
          : 'Consigue la llave de la galería norte, entra en el salón de la geoda y apaga sus tres faroles.'
        : p.zone === 'sima_cuarzo'
        ? 'Cruza el derrumbe abierto al norte de la Sima de Cuarzo para entrar en las Minas.'
        : 'Vuelve a la Sima de Cuarzo (oeste de Vega) y cruza el paso del norte hacia las Minas.',
    description:
      'De las [[q:sq_mines:Minas de Cuarzo]] salió la piedra del Sello. Los mineros dejaron escrito que la [[q:sq_mines:veta buena]] solo se muestra con los faroles apagados.',
    targetZone: 'minas_cuarzo',
    isAvailable: (p) => p.bossesDefeated.maren,
    isCompleted: (p) => p.mazmorras.includes('minas_cuarzo:c17_19'),
  },
];

export function getAvailableQuests(p: PersistentProgress): QuestDef[] {
  return QUESTS.filter((q) => q.isAvailable(p) && !q.isCompleted(p));
}

/**
 * Returns the single active Main quest (at most 1). Automatically advances to the next
 * available main quest if the stored one was completed.
 */
export function getActiveMainQuest(p: PersistentProgress): QuestDef | null {
  const availMain = getAvailableQuests(p).filter((q) => q.type === 'main');
  if (availMain.length === 0) return null;
  if (p.activeMainQuestId) {
    const found = availMain.find((q) => q.id === p.activeMainQuestId);
    if (found) return found;
  }
  return availMain[0];
}

/**
 * Returns the single active Side quest (at most 1), or null if none is active.
 */
export function getActiveSideQuest(p: PersistentProgress): QuestDef | null {
  const availSide = getAvailableQuests(p).filter((q) => q.type === 'side');
  if (availSide.length === 0) return null;
  if (p.activeSideQuestId) {
    const found = availSide.find((q) => q.id === p.activeSideQuestId);
    if (found) return found;
  }
  return null;
}

/**
 * Returns the currently tracked active quests (maximum 1 main + 1 side).
 */
export function getTrackedQuests(p: PersistentProgress): QuestDef[] {
  const result: QuestDef[] = [];
  const main = getActiveMainQuest(p);
  const side = getActiveSideQuest(p);
  if (main) result.push(main);
  if (side) result.push(side);
  return result;
}

export function getActiveQuests(p: PersistentProgress): QuestDef[] {
  return getAvailableQuests(p);
}

export function getCompletedQuests(p: PersistentProgress): QuestDef[] {
  return QUESTS.filter((q) => q.isCompleted(p));
}

export function getPrioritizedQuest(p: PersistentProgress): QuestDef | null {
  const main = getActiveMainQuest(p);
  const side = getActiveSideQuest(p);
  if (p.prioritizedQuestId === side?.id && side) return side;
  return main ?? side ?? null;
}

/**
 * Activates a quest in its category slot (max 1 main + 1 side).
 * Activating another quest of the same category replaces the previous one.
 */
export function activateQuestInSlot(
  p: PersistentProgress,
  questId: string
): { quest: QuestDef; replacedTitle?: string } | null {
  const q = getAvailableQuests(p).find((item) => item.id === questId);
  if (!q) return null;
  let replacedTitle: string | undefined;
  if (q.type === 'main') {
    const prev = getActiveMainQuest(p);
    if (prev && prev.id !== q.id) replacedTitle = prev.title;
    p.activeMainQuestId = q.id;
  } else {
    const prev = getActiveSideQuest(p);
    if (prev && prev.id !== q.id) replacedTitle = prev.title;
    p.activeSideQuestId = q.id;
  }
  p.prioritizedQuestId = q.id;
  return { quest: q, replacedTitle };
}

/**
 * Selective rich-text formatter:
 * Highlights ONLY terms belonging to the currently active Main quest (gold)
 * or currently active Side quest (blue). Inactive/completed quest terms render as plain text.
 */
export function formatRichText(text: string, p?: PersistentProgress): string {
  const activeMainId = p ? getActiveMainQuest(p)?.id ?? null : null;
  const activeSideId = p ? getActiveSideQuest(p)?.id ?? null : null;

  let out = text.replace(/\[\[q:([^:\]]+):(.*?)\]\]/g, (_match, qid: string, label: string) => {
    if (!p) {
      const q = QUESTS.find((item) => item.id === qid);
      if (!q) return label;
      return q.type === 'main'
        ? `<span class="hl-main">${label}</span>`
        : `<span class="hl-side">${label}</span>`;
    }
    if (qid === activeMainId) {
      return `<span class="hl-main">${label}</span>`;
    }
    if (qid === activeSideId) {
      return `<span class="hl-side">${label}</span>`;
    }
    return label;
  });

  // Explicit gold/blue highlight tags & BBCode compatibility
  out = out
    .replace(/\[\[gold:(.*?)\]\]/g, '<span class="hl-main">$1</span>')
    .replace(/\[\[blue:(.*?)\]\]/g, '<span class="hl-side">$1</span>')
    .replace(/\[color=#(?:ffd700|FFD700)\](.*?)\[\/color\]/g, '<span class="hl-main">$1</span>')
    .replace(/\[color=#(?:4da6ff|4DA6FF)\](.*?)\[\/color\]/g, '<span class="hl-side">$1</span>')
    .replace(/\[b\](.*?)\[\/b\]/g, '<strong>$1</strong>');
  return out;
}
