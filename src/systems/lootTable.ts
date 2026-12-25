export type ItemRarity = 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';

export type EnemyLootTier = 'minor' | 'skirmisher' | 'elite' | 'custodian';

export interface LootPoolEntry {
  itemId: string;
  rarity: ItemRarity;
  weight: number;
  minQty: number;
  maxQty: number;
}

export interface LootDropResult {
  itemId: string;
  quantity: number;
  rarity: ItemRarity;
  colorHex: number;
}

export const RARITY_LABELS_ES: Record<ItemRarity, string> = {
  COMMON: 'Común',
  UNCOMMON: 'Poco Común',
  RARE: 'Raro',
  EPIC: 'Épico',
  LEGENDARY: 'Legendario',
};

export const RARITY_COLOR_HEX: Record<ItemRarity, number> = {
  COMMON: 0xd8d0c0,
  UNCOMMON: 0x72e8a0,
  RARE: 0x72e0ee,
  EPIC: 0xc78cff,
  LEGENDARY: 0xffb84d,
};

export class LootTableResource {
  readonly noDropChance: number;
  readonly maxItemsToDrop: number;
  readonly dropPool: LootPoolEntry[];

  constructor(config: {
    noDropChance: number;
    maxItemsToDrop?: number;
    dropPool: LootPoolEntry[];
  }) {
    this.noDropChance = config.noDropChance;
    this.maxItemsToDrop = config.maxItemsToDrop ?? 1;
    this.dropPool = config.dropPool;
  }

  /**
   * Rolls loot enforcing strict rarity gating:
   * - LEGENDARY items are NEVER dropped by regular/elite enemies.
   * - If target is Marked, noDropChance is reduced by 30% (effectiveNoDrop *= 0.7).
   */
  generateLoot(opts: { isNight?: boolean; isMarked?: boolean } = {}): LootDropResult[] {
    const result: LootDropResult[] = [];
    let effectiveNoDrop = this.noDropChance;
    if (opts.isMarked) {
      effectiveNoDrop *= 0.7;
    }

    if (Math.random() < effectiveNoDrop) {
      return result;
    }

    const validPool: LootPoolEntry[] = [];
    let totalWeight = 0;
    for (const entry of this.dropPool) {
      // Security gate: LEGENDARY never drops from random loot rolls
      if (entry.rarity === 'LEGENDARY') continue;
      validPool.push(entry);
      totalWeight += Math.max(1, entry.weight);
    }

    if (validPool.length === 0 || totalWeight <= 0) {
      return result;
    }

    const rolls = Math.max(1, this.maxItemsToDrop);
    for (let r = 0; r < rolls; r++) {
      let roll = Math.floor(Math.random() * totalWeight) + 1;
      let currentSum = 0;
      for (const entry of validPool) {
        currentSum += Math.max(1, entry.weight);
        if (roll <= currentSum) {
          const minQ = Math.max(1, entry.minQty);
          const maxQ = Math.max(minQ, entry.maxQty);
          const qty = minQ + Math.floor(Math.random() * (maxQ - minQ + 1));
          result.push({
            itemId: entry.itemId,
            quantity: qty,
            rarity: entry.rarity,
            colorHex: RARITY_COLOR_HEX[entry.rarity],
          });
          break;
        }
      }
    }

    return result;
  }
}

/**
 * Drop Rate Matrices by Enemy Category:
 * - Minor:      65% no-drop | 30% Common | 5% Uncommon | 0% Rare | 0% Epic | 0% Legendary
 * - Skirmisher: 40% no-drop | 40% Common | 15% Uncommon | 5% Rare | 0% Epic | 0% Legendary
 * - Elite:      10% no-drop | 20% Common | 45% Uncommon | 20% Rare | 5% Epic | 0% Legendary
 * - Custodian:  0% no-drop  | 100% unique guaranteed Legendary/story drop (handled by boss drops)
 */
export const ENEMY_LOOT_TABLES: Record<EnemyLootTier, LootTableResource> = {
  minor: new LootTableResource({
    noDropChance: 0.65,
    maxItemsToDrop: 1,
    dropPool: [
      // 30/35 (~85.7%) Common, 5/35 (~14.3%) Uncommon
      { itemId: 'quartz_dust', rarity: 'COMMON', weight: 18, minQty: 1, maxQty: 2 },
      { itemId: 'potion_minor', rarity: 'COMMON', weight: 12, minQty: 1, maxQty: 1 },
      { itemId: 'cracked_bolt', rarity: 'UNCOMMON', weight: 3, minQty: 1, maxQty: 1 },
      { itemId: 'antidote', rarity: 'UNCOMMON', weight: 2, minQty: 1, maxQty: 1 },
    ],
  }),
  skirmisher: new LootTableResource({
    noDropChance: 0.4,
    maxItemsToDrop: 1,
    dropPool: [
      // 40/60 Common, 15/60 Uncommon, 5/60 Rare
      { itemId: 'quartz_dust', rarity: 'COMMON', weight: 24, minQty: 1, maxQty: 3 },
      { itemId: 'potion_minor', rarity: 'COMMON', weight: 16, minQty: 1, maxQty: 1 },
      { itemId: 'cracked_bolt', rarity: 'UNCOMMON', weight: 7, minQty: 1, maxQty: 2 },
      { itemId: 'antidote', rarity: 'UNCOMMON', weight: 4, minQty: 1, maxQty: 1 },
      { itemId: 'potion_major', rarity: 'UNCOMMON', weight: 4, minQty: 1, maxQty: 1 },
      { itemId: 'crystal_splinter', rarity: 'RARE', weight: 3, minQty: 1, maxQty: 1 },
      { itemId: 'elemental_catalyst', rarity: 'RARE', weight: 2, minQty: 1, maxQty: 1 },
    ],
  }),
  elite: new LootTableResource({
    noDropChance: 0.1,
    maxItemsToDrop: 1,
    dropPool: [
      // 20/90 Common, 45/90 Uncommon, 20/90 Rare, 5/90 Epic
      { itemId: 'quartz_dust', rarity: 'COMMON', weight: 12, minQty: 2, maxQty: 4 },
      { itemId: 'potion_minor', rarity: 'COMMON', weight: 8, minQty: 1, maxQty: 2 },
      { itemId: 'cracked_bolt', rarity: 'UNCOMMON', weight: 15, minQty: 1, maxQty: 2 },
      { itemId: 'potion_major', rarity: 'UNCOMMON', weight: 18, minQty: 1, maxQty: 2 },
      { itemId: 'antidote', rarity: 'UNCOMMON', weight: 12, minQty: 1, maxQty: 2 },
      { itemId: 'crystal_splinter', rarity: 'RARE', weight: 10, minQty: 1, maxQty: 2 },
      { itemId: 'elemental_catalyst', rarity: 'RARE', weight: 10, minQty: 1, maxQty: 2 },
      { itemId: 'resurrection_ember', rarity: 'EPIC', weight: 2, minQty: 1, maxQty: 1 },
      { itemId: 'vein_core', rarity: 'EPIC', weight: 3, minQty: 1, maxQty: 1 },
    ],
  }),
  custodian: new LootTableResource({
    noDropChance: 0.0,
    maxItemsToDrop: 1,
    dropPool: [
      // Custodians grant their guaranteed unique Legendary/Story PendingBossDrop + bonus Vein Core
      { itemId: 'vein_core', rarity: 'EPIC', weight: 10, minQty: 1, maxQty: 2 },
    ],
  }),
};
