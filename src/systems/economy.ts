import EventEmitter from 'eventemitter3';
import type { EquipmentDef, ItemDef, PersistentProgress } from '../types';

export type EquipmentSlot = 'weapon' | 'armor' | 'accessory';

export interface EconomyEvents {
  coins_changed: (newBalance: number) => void;
  equipment_changed: (slot: EquipmentSlot, itemId: string) => void;
}

/**
 * Global economy & player-data observer singleton.
 * Synchronizes coin balance (`coins_changed`) and equipped gear (`equipment_changed`)
 * across the HUD, Pause Menu, Shop, and world CoinPickups.
 */
class PlayerEconomy extends EventEmitter<EconomyEvents> {
  private _coins = 0;
  private boundProgress: PersistentProgress | null = null;

  get coins(): number {
    return this._coins;
  }

  set coins(value: number) {
    const next = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
    const changed = next !== this._coins;
    this._coins = next;
    if (this.boundProgress) {
      this.boundProgress.coins = next;
    }
    if (changed) {
      this.emit('coins_changed', next);
    }
  }

  /**
   * Binds and synchronizes with the active PersistentProgress object.
   * Always emits `coins_changed` so subscribed UI components refresh immediately.
   */
  syncFromProgress(progress: PersistentProgress): void {
    this.boundProgress = progress;
    const next = Math.max(0, Math.floor(Number.isFinite(progress.coins) ? progress.coins : 0));
    this._coins = next;
    progress.coins = next;
    this.emit('coins_changed', next);
  }

  setCoins(value: number): void {
    const next = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
    this._coins = next;
    if (this.boundProgress) {
      this.boundProgress.coins = next;
    }
    this.emit('coins_changed', next);
  }

  addCoins(amount: number): void {
    const delta = Math.floor(Number.isFinite(amount) ? amount : 0);
    if (delta <= 0) return;
    this.setCoins(this._coins + delta);
  }

  removeCoins(amount: number): boolean {
    const cost = Math.floor(Number.isFinite(amount) ? amount : 0);
    if (cost <= 0) return true;
    if (this._coins >= cost) {
      this.setCoins(this._coins - cost);
      return true;
    }
    return false;
  }

  notifyEquipmentChanged(slot: EquipmentSlot, itemId: string): void {
    this.emit('equipment_changed', slot, itemId);
  }
}

export const playerEconomy = new PlayerEconomy();

/* ============================================================================
 * ShopManager Economy Matrix
 * - Farming materials (quartz_dust, cracked_bolt, catalysts, etc.): 90% resale
 * - Consumables & used equipment: 25% resale (or explicit sellValue, e.g. 2 for rags)
 * ============================================================================ */

export const MATERIAL_SELL_RATIO = 0.9;
export const STANDARD_SELL_RATIO = 0.25;

export function getBuyPrice(baseValue: number, discountMult = 1.0): number {
  return Math.max(0, Math.round(baseValue * discountMult));
}

export function getItemSellPrice(item: ItemDef): number {
  if (item.unsellable || item.category === 'key') return 0;
  const base = item.baseValue ?? (item.price > 0 ? item.price : item.sellPrice);
  if (base <= 0) return 0;
  if (item.category === 'material') {
    return Math.max(1, Math.floor(base * MATERIAL_SELL_RATIO));
  }
  return Math.max(1, Math.floor(base * STANDARD_SELL_RATIO));
}

export function getEquipmentSellPrice(eq: EquipmentDef): number {
  if (eq.id === 'acc.none') return 0;
  if (typeof eq.sellValue === 'number') {
    return Math.max(0, Math.floor(eq.sellValue));
  }
  if (eq.price <= 0) return 0;
  return Math.max(1, Math.floor(eq.price * STANDARD_SELL_RATIO));
}

/**
 * Enemy physical coin drop scaling by enemy tier:
 * - Tier 1: 1 - 3 coins
 * - Tier 2: 3 - 6 coins
 * - Tier 3: 7 - 12 coins
 * Respects Marked bonus (+50% coins).
 */
export function rollEnemyCoinDrop(enemyTier: 1 | 2 | 3, isMarked = false): number {
  let minCoins = 1;
  let maxCoins = 3;
  if (enemyTier === 2) {
    minCoins = 3;
    maxCoins = 6;
  } else if (enemyTier === 3) {
    minCoins = 7;
    maxCoins = 12;
  }
  const baseRoll = minCoins + Math.floor(Math.random() * (maxCoins - minCoins + 1));
  return isMarked ? Math.max(1, Math.round(baseRoll * 1.5)) : baseRoll;
}
