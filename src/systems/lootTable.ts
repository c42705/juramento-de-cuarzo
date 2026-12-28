import { t as _t } from '../i18n/index';
import { ITEMS } from '../data/items';
import type { ItemRarity } from '../types';

export type { ItemRarity };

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

/** Unica lista de rarezas: nombre y color de menus, avisos, tienda, forja y botin del suelo */
export const RAREZAS: Record<ItemRarity, { nombre: string; color: string; hex: number }> = {
  COMMON: { get nombre() { return _t('sistemas.lootTable.comun'); }, color: '#b9bec7', hex: 0xb9bec7 },
  UNCOMMON: { get nombre() { return _t('sistemas.lootTable.poco_comun'); }, color: '#45c463', hex: 0x45c463 },
  RARE: { get nombre() { return _t('sistemas.lootTable.raro'); }, color: '#3f9bff', hex: 0x3f9bff },
  EPIC: { get nombre() { return _t('sistemas.lootTable.epico'); }, color: '#b266ff', hex: 0xb266ff },
  LEGENDARY: { get nombre() { return _t('sistemas.lootTable.legendario'); }, color: '#ff9d2e', hex: 0xff9d2e },
};

export const ORDEN_RAREZA: ItemRarity[] = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'];

export class LootTableResource {
  readonly noDropChance: number;
  readonly maxItemsToDrop: number;
  readonly dropPool: LootPoolEntry[];

  constructor(config: {
    noDropChance: number;
    maxItemsToDrop?: number;
    dropPool: Array<Omit<LootPoolEntry, 'rarity'>>;
  }) {
    this.noDropChance = config.noDropChance;
    this.maxItemsToDrop = config.maxItemsToDrop ?? 1;
    // la rareza sale de la ficha del objeto, para que no haya dos versiones
    this.dropPool = config.dropPool.map((e) => ({ ...e, rarity: ITEMS[e.itemId].rarity }));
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
            colorHex: RAREZAS[entry.rarity].hex,
          });
          break;
        }
      }
    }

    return result;
  }
}

/** Objetos de estado que caen en el botin de sus zonas: 35 % ademas del botin normal. */
export const BOTIN_POR_ZONA: Partial<Record<string, { itemId: string; prob: number }>> = {
  marisma_sal: { itemId: 'balsamo_sal', prob: 0.35 },
  balsa_hundida: { itemId: 'balsamo_sal', prob: 0.35 },
  bosque_petrificado: { itemId: 'resina_templada', prob: 0.35 },
  claustro_juicio: { itemId: 'diapason_cuarzo', prob: 0.35 },
  abside_coro: { itemId: 'diapason_cuarzo', prob: 0.35 },
  minas_cuarzo: { itemId: 'venda_ceniza', prob: 0.35 },
};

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
      { itemId: 'quartz_dust', weight: 18, minQty: 1, maxQty: 2 },
      { itemId: 'potion_minor', weight: 12, minQty: 1, maxQty: 1 },
      { itemId: 'cracked_bolt', weight: 3, minQty: 1, maxQty: 1 },
      { itemId: 'antidote', weight: 2, minQty: 1, maxQty: 1 },
    ],
  }),
  skirmisher: new LootTableResource({
    noDropChance: 0.4,
    maxItemsToDrop: 1,
    dropPool: [
      // 40/60 Common, 15/60 Uncommon, 5/60 Rare
      { itemId: 'quartz_dust', weight: 24, minQty: 1, maxQty: 3 },
      { itemId: 'potion_minor', weight: 16, minQty: 1, maxQty: 1 },
      { itemId: 'cracked_bolt', weight: 7, minQty: 1, maxQty: 2 },
      { itemId: 'antidote', weight: 4, minQty: 1, maxQty: 1 },
      { itemId: 'potion_major', weight: 4, minQty: 1, maxQty: 1 },
      { itemId: 'crystal_splinter', weight: 3, minQty: 1, maxQty: 1 },
      { itemId: 'elemental_catalyst', weight: 2, minQty: 1, maxQty: 1 },
    ],
  }),
  elite: new LootTableResource({
    noDropChance: 0.1,
    maxItemsToDrop: 1,
    dropPool: [
      // 20/90 Common, 45/90 Uncommon, 20/90 Rare, 5/90 Epic
      { itemId: 'quartz_dust', weight: 12, minQty: 2, maxQty: 4 },
      { itemId: 'potion_minor', weight: 8, minQty: 1, maxQty: 2 },
      { itemId: 'cracked_bolt', weight: 15, minQty: 1, maxQty: 2 },
      { itemId: 'potion_major', weight: 18, minQty: 1, maxQty: 2 },
      { itemId: 'antidote', weight: 12, minQty: 1, maxQty: 2 },
      { itemId: 'crystal_splinter', weight: 10, minQty: 1, maxQty: 2 },
      { itemId: 'elemental_catalyst', weight: 10, minQty: 1, maxQty: 2 },
      { itemId: 'resurrection_ember', weight: 2, minQty: 1, maxQty: 1 },
      { itemId: 'vein_core', weight: 3, minQty: 1, maxQty: 1 },
    ],
  }),
  custodian: new LootTableResource({
    noDropChance: 0.0,
    maxItemsToDrop: 1,
    dropPool: [
      // Custodians grant their guaranteed unique Legendary/Story PendingBossDrop + bonus Vein Core
      { itemId: 'vein_core', weight: 10, minQty: 1, maxQty: 2 },
    ],
  }),
};
