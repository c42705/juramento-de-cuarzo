import { t as _t } from '../i18n/index';
import { aguante } from '../systems/nivel';
import { abiertosDe } from '../data/hechizosArma';
import { aplicaOrden, cambiaEquipo, ordenArma, ponArmaEn } from '../systems/equipos';
import { buildEquipmentAcquisitionPayload, buildItemAcquisitionPayload, buildWeaponAcquisitionPayload, EQUIPMENT, ITEMS, WEAPONS } from '../data/items';
import { canCraftRecipe, CRAFT_RECIPES } from '../data/recipes';
import { descubreReceta } from './recetas';
import { getBuyPrice, getEquipmentSellPrice, getItemSellPrice, playerEconomy } from '../systems/economy';
import { saveProgress } from '../systems/storage';
import { OBJETO_ESTADO } from '../systems/estados';
import { vidaMaxima } from '../systems/progression';
import { multVidaAscenso } from './ascenso';
import { estadoFundido } from '../ui/fundido';
import { revisaMisiones } from './historia';
import { antidotoAltar } from './altarHelado';
import type { AcquisitionPopupPayload, ArmorId, AccessoryId, MenuTabId, SpellId, WeaponId } from '../types';
import type { JuramentoGame } from '../main';

/** Menu, tienda, forja, equipo y consumibles */

export function openMenu(this: JuramentoGame, tab?: MenuTabId, fromTitle = false): void {
  if (fromTitle) {
    this.menuOpenedFromTitle = true;
    this.hud.showTitle(false, false);
  } else if (this.screen !== 'playing' && this.screen !== 'menu') {
    return;
  } else if (this.screen === 'playing' && estadoFundido() === 'salir') {
    return;
  }
  this.keys.clear();
  this.attackHeld = false;
  this.chargeTime = 0;
  this.menuHeldDirX = 0;
  this.menuHeldDirY = 0;
  this.kbNavCooldown = 0;
  this.screen = 'menu';
  this.updateTouchControls();
  const inBattle = this.enemies.some((e) => !e.dead);
  const soloSistema = this.menuOpenedFromTitle;
  document.querySelectorAll<HTMLButtonElement>('#menu-tabs .rpg-tab').forEach((btn) => {
    const bloquear = soloSistema && btn.dataset.tab !== 'system';
    btn.disabled = bloquear;
    btn.style.pointerEvents = bloquear ? 'none' : '';
  });
  this.hud.showMenu(true, this.progress, inBattle, soloSistema ? 'system' : tab, this.hasActiveBoss());
}

/** Desde el aviso de objeto conseguido: menu de equipo con la pieza señalada. Ponersela lo decide el jugador. */
export function abreEquipoCon(this: JuramentoGame, id: string): void {
  if (this.screen === 'shop') this.closeShop(false);
  const eq = EQUIPMENT[id as ArmorId | AccessoryId];
  this.hud.equipSubCat = !eq ? 'weapons' : eq.slot === 'armor' ? 'armor' : 'accessory';
  this.audio.uiSfx('confirm', 1.0, 'menu_abrir');
  this.openMenu('equipment');
  this.hud.menuSelectedIdx = Math.max(0, this.hud.menuEntries.findIndex((e) => e.id === id));
  this.hud.renderMenuSelection();
}

export function closeMenu(this: JuramentoGame, playCancelSfx = true): void {
  this.menuHeldDirX = 0;
  this.menuHeldDirY = 0;
  if (playCancelSfx) this.audio.uiSfx('cancel');
  document.querySelectorAll<HTMLButtonElement>('#menu-tabs .rpg-tab').forEach((btn) => {
    btn.disabled = false;
    btn.style.pointerEvents = '';
  });
  this.hud.showMenu(false, this.progress, false);
  if (this.menuOpenedFromTitle) {
    this.menuOpenedFromTitle = false;
    this.screen = 'title';
    this.hud.showTitle(true);
  } else {
    this.screen = 'playing';
  }
  this.updateTouchControls();
}

export function openShop(this: JuramentoGame, shopId: 'shop_vado' | 'shop_alto_sello'): void {
  if (this.screen === 'playing' && estadoFundido() === 'salir') return;
  this.keys.clear();
  this.attackHeld = false;
  this.chargeTime = 0;
  this.menuHeldDirX = 0;
  this.menuHeldDirY = 0;
  this.kbNavCooldown = 0;
  this.activeShopId = shopId;
  this.screen = 'shop';
  this.updateTouchControls();
  this.hud.showShop(shopId, this.progress);
}

export function closeShop(this: JuramentoGame, playCancelSfx = true): void {
  this.menuHeldDirX = 0;
  this.menuHeldDirY = 0;
  if (playCancelSfx) this.audio.uiSfx('cancel');
  this.activeShopId = null;
  this.activeNpcId = null;
  this.hud.showShop(null, this.progress);
  this.screen = 'playing';
  this.updateTouchControls();
}

export function applyConsumableEffect(this: JuramentoGame, itemId: string): boolean {
  const qty = this.progress.inventory[itemId] ?? 0;
  if (!Number.isFinite(qty) || qty <= 0) return false;
  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;
  const pv = (n: number): number => Math.round(n * aguante(this.progress.level)); // las pociones crecen con la vida de Sela
  const objetoEstado = OBJETO_ESTADO[itemId];
  if (itemId === 'potion_minor') {
    const cura = this.curarSela(Math.max(pv(40), Math.round(this.progress.maxHp * 0.15)));
    if (this.screen === 'playing') this.spawnWorldFloatingText(px, 2.2, pz, `+${cura}`, 'cura');
    this.audio.suena('curacion', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('heal'));
    this.vfxParticles.burst(px, 1.0, pz, 0x52e8a4, 14, { forma: 'cruz', speed: 2.6, upward: 2.2, life: 0.42 });
  } else if (itemId === 'potion_major') {
    const cura = this.curarSela(Math.max(pv(120), Math.round(this.progress.maxHp * 0.4)));
    if (this.screen === 'playing') this.spawnWorldFloatingText(px, 2.2, pz, `+${cura}`, 'cura');
    this.audio.suena('curacion', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('heal'));
    this.vfxParticles.burst(px, 1.0, pz, 0x72f8c4, 20, { forma: 'cruz', speed: 3.2, upward: 2.5, life: 0.5 });
  } else if (itemId === 'antidote') {
    antidotoAltar(this);
    this.playerStatuses = this.playerStatuses.filter((s) => s.type !== 'burn' && s.type !== 'chill' && s.type !== 'frozen');
    this.quitaEstadoSela('stagger');
    this.audio.suena('curacion', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('heal'));
    this.vfxParticles.burst(px, 1.0, pz, 0x8ce6f5, 14, { speed: 2.8, upward: 2.2, life: 0.4 });
  } else if (objetoEstado) {
    this.quitaEstadoSela(objetoEstado.estado);
    this.protegeEstadoSela(objetoEstado.estado, 20);
    this.hud.toast(_t('juego.menus.protegido_contra_20_s', { p0: ITEMS[itemId]?.name ?? objetoEstado.nombre, p1: objetoEstado.nombre }), 1.9);
    this.audio.suena('curacion', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('heal'));
    const color = itemId === 'balsamo_sal' ? 0xcfe3d8 : itemId === 'resina_templada' ? 0xd99a2b : itemId === 'diapason_cuarzo' ? 0x8d7bb5 : 0xa8323e;
    this.vfxParticles.burst(px, 1.0, pz, color, 14, { speed: 2.8, upward: 2.2, life: 0.4 });
  } else if (itemId === 'crystal_splinter') {
    this.progress.atb = Math.min(this.maxAtb, this.progress.atb + 1.0);
    this.playerStatuses = this.playerStatuses.filter((s) => s.type !== 'marked');
    this.audio.suena('astilla', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('crit'));
    this.vfxParticles.burst(px, 1.1, pz, 0x9ef4ff, 18, { speed: 3.5, upward: 2.4, life: 0.44 });
  } else if (itemId === 'resurrection_ember') {
    const cura = this.curarSela(pv(65));
    if (this.screen === 'playing') this.spawnWorldFloatingText(px, 2.2, pz, `+${cura}`, 'cura');
    this.progress.atb = Math.min(this.maxAtb, this.progress.atb + 1.0);
    this.audio.suena('resurreccion', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('heal'));
    this.vfxParticles.burst(px, 1.1, pz, 0xffc66e, 22, { speed: 3.4, upward: 2.8, life: 0.5 });
  } else {
    return false;
  }
  this.progress.inventory[itemId] = qty - 1;
  return true;
}

export function useInventoryItem(this: JuramentoGame, itemId: string): void {
  if (!this.applyConsumableEffect(itemId)) return;
  void saveProgress(this.snapshotProgress());
  this.openMenu();
}

export function useQuickItemSlot(this: JuramentoGame, slotIndex: number): void {
  if (this.screen !== 'playing' || this.hud.isAcquisitionPopupOpen()) return;
  const quickIds = this.progress.quickItems;
  const itemId = quickIds?.[slotIndex];
  if (!itemId) return;
  const def = ITEMS[itemId];
  const qty = this.progress.inventory[itemId] ?? 0;
  if (!def || qty <= 0) {
    this.audio.uiSfx('cancel');
    this.hud.toast(_t('juego.menus.sin_existencias_de', { p0: def?.name ?? _t('juego.menus.objeto_rapido') }), 1.8);
    return;
  }
  if (this.applyConsumableEffect(itemId)) {
    this.hud.flashBattleCommand(`item${slotIndex}` as 'item0' | 'item1' | 'item2' | 'item3');
    this.hud.toast(_t('juego.menus.usado', { p0: def.name, p1: this.progress.inventory[itemId] ?? 0 }), 1.8);
  }
}

export function assignQuickItem(this: JuramentoGame, itemId: string, slotIndex: number): void {
  if (slotIndex < 0 || slotIndex > 3) return;
  if (!Array.isArray(this.progress.quickItems) || this.progress.quickItems.length !== 4) {
    this.progress.quickItems = ['potion_minor', 'antidote', 'crystal_splinter', 'resurrection_ember'];
  }
  const existingIdx = this.progress.quickItems.indexOf(itemId);
  if (existingIdx >= 0) {
    this.progress.quickItems[existingIdx] = this.progress.quickItems[slotIndex];
  }
  this.progress.quickItems[slotIndex] = itemId;
  this.audio.sfx('ui');
  void saveProgress(this.snapshotProgress());
  this.openMenu();
}

/** Desde el menu se elige que equipo se esta preparando */
export function eligeEquipo(this: JuramentoGame, i: number): void {
  if (i >= this.progress.equipos.length || !cambiaEquipo(this.progress, i)) return;
  this.lastAtbSegment = Math.floor(this.progress.atb);
  this.applyEquippedArmorSprite();
  playerEconomy.notifyEquipmentChanged('weapon', this.progress.equippedWeapon);
  this.audio.uiSfx('confirm');
  this.hud.refreshMenuView();
}

/** hueco: cual de los tres equipos la lleva; sin el, el que Sela tiene en mano */
export function equipWeapon(this: JuramentoGame, wid: WeaponId, hueco = this.progress.equipoActivo): void {
  if (!this.progress.unlockedWeapons.includes(wid)) return;
  ponArmaEn(this.progress, wid, hueco);
  this.applyEquippedArmorSprite();
  playerEconomy.notifyEquipmentChanged('weapon', wid);
  this.audio.suena('equipar', { canal: 'interfaz', volume: 0.76, rate: 1, jitter: 0.015, minGapMs: 55 }, () => this.audio.sfx('ui'));
  void saveProgress(this.snapshotProgress());
  this.openMenu();
}

export function equipGear(this: JuramentoGame, gid: ArmorId | AccessoryId): void {
  const def = EQUIPMENT[gid];
  if (!def) return;
  const armAntes = EQUIPMENT[this.progress.equippedArmor]?.hpBonus ?? 0;
  const relAntes = EQUIPMENT[this.progress.equippedAccessory]?.hpBonus ?? 0;
  const multAntes = multVidaAscenso(this.progress.equippedAccessory);
  const maxEsperado = vidaMaxima(this.progress.level, armAntes, relAntes, multAntes);
  if (def.slot === 'armor') {
    this.progress.equippedArmor = gid as ArmorId;
    this.applyEquippedArmorSprite();
    playerEconomy.notifyEquipmentChanged('armor', gid);
  } else {
    this.progress.equippedAccessory = gid as AccessoryId;
    playerEconomy.notifyEquipmentChanged('accessory', gid);
  }
  const armNueva = EQUIPMENT[this.progress.equippedArmor]?.hpBonus ?? 0;
  const relNueva = EQUIPMENT[this.progress.equippedAccessory]?.hpBonus ?? 0;
  const multNueva = multVidaAscenso(this.progress.equippedAccessory);
  // si la vida venia de la formula, recalcula con el nivel; si se fijo aparte, solo ajusta el bonus del equipo
  this.progress.maxHp = Math.max(
    1,
    this.progress.maxHp === maxEsperado
      ? vidaMaxima(this.progress.level, armNueva, relNueva, multNueva)
      : Math.round((this.progress.maxHp / multAntes + (armNueva - armAntes) + (relNueva - relAntes)) * multNueva)
  );
  if (this.progress.hp > 0) {
    this.progress.hp = Math.max(1, Math.min(this.progress.maxHp, this.progress.hp));
  }
  this.audio.suena('equipar', { canal: 'interfaz', volume: 0.76, rate: 1, jitter: 0.015, minGapMs: 55 }, () => this.audio.sfx('ui'));
  void saveProgress(this.snapshotProgress());
  this.openMenu();
}

export function assignSpell(this: JuramentoGame, sid: SpellId, slotIndex: number): void {
  if (slotIndex < 0 || slotIndex > 3) return;
  const p = this.progress, wid = p.equippedWeapon;
  if (!abiertosDe(wid, p.level).includes(sid)) return;
  const actual: (SpellId | null)[] = Array.isArray(p.equippedSpells) && p.equippedSpells.length === 4 ? [...p.equippedSpells] : [null, null, null, null];
  const existingIdx = actual.indexOf(sid);
  if (existingIdx >= 0) actual[existingIdx] = actual[slotIndex];
  actual[slotIndex] = sid;
  aplicaOrden(p, wid, actual);
  this.audio.sfx('ui');
  void saveProgress(this.snapshotProgress());
  this.openMenu();
}

export function buyFromShop(this: JuramentoGame,
  shopId: 'shop_vado' | 'shop_alto_sello',
  itemId: string,
  kind: 'item' | 'equip' | 'weapon' | 'recipe'
): void {
  const discount =
    shopId === 'shop_alto_sello' && this.progress.millToll === 'paid'
      ? 0.85
      : shopId === 'shop_alto_sello' && this.progress.millToll === 'refused'
      ? 1.2
      : 1.0;
  let popupToShow: AcquisitionPopupPayload | null = null;
  if (kind === 'weapon') {
    const w = WEAPONS[itemId as WeaponId];
    const price = getBuyPrice(w?.price ?? 90, discount);
    if (!w || this.progress.unlockedWeapons.includes(w.id) || !playerEconomy.removeCoins(price)) return;
    this.progress.unlockedWeapons.push(w.id);
    ordenArma(this.progress, w.id);
    this.hud.toast(_t('juego.menus.filo_adquirido', { p0: w.name }), 2.0);
    popupToShow = buildWeaponAcquisitionPayload(w.id);
  } else if (kind === 'equip') {
    const eq = EQUIPMENT[itemId as ArmorId | AccessoryId];
    if (!eq) return;
    const price = getBuyPrice(eq.price, discount);
    if (this.progress.ownedEquipment.includes(eq.id) || !playerEconomy.removeCoins(price)) return;
    this.progress.ownedEquipment.push(eq.id);
    popupToShow = buildEquipmentAcquisitionPayload(eq.id);
  } else if (kind === 'recipe') {
    const rec = CRAFT_RECIPES.find((r) => r.id === itemId);
    if (!rec || !Array.isArray(this.progress.discoveredRecipes) || this.progress.discoveredRecipes.includes(rec.id)) return;
    if (!playerEconomy.removeCoins(rec.coinCost)) return;
    descubreReceta(this, rec.id);
  } else {
    const def = ITEMS[itemId];
    if (!def) return;
    const price = getBuyPrice(def.price, discount);
    if (!playerEconomy.removeCoins(price)) return;
    this.progress.inventory[itemId] = (this.progress.inventory[itemId] ?? 0) + 1;
    if (def.category === 'key') {
      popupToShow = buildItemAcquisitionPayload(def.id);
    }
  }
  this.audio.uiSfx('confirm', 1.0, 'comprar');
  this.hud.showShop(shopId, this.progress);
  if (popupToShow) {
    this.hud.enqueueAcquisitionPopup(popupToShow);
  }
  revisaMisiones(this);
  void saveProgress(this.snapshotProgress());
}

export function sellInShop(this: JuramentoGame, itemId: string, kind: 'item' | 'equip' = 'item'): void {
  if (kind === 'equip') {
    const eqId = itemId as ArmorId | AccessoryId;
    if (
      eqId === 'acc.none' ||
      eqId === this.progress.equippedArmor ||
      eqId === this.progress.equippedAccessory
    ) {
      return;
    }
    const idx = this.progress.ownedEquipment.indexOf(eqId);
    const eq = EQUIPMENT[eqId];
    if (idx < 0 || !eq) return;
    const gain = getEquipmentSellPrice(eq);
    if (gain <= 0) return;
    this.progress.ownedEquipment.splice(idx, 1);
    playerEconomy.addCoins(gain);
    this.audio.suena('comprar', { canal: 'interfaz', volume: 0.76, rate: 1, jitter: 0.015, minGapMs: 55 }, () => this.audio.sfx('ui'));
    if (this.activeShopId) this.hud.showShop(this.activeShopId, this.progress);
    void saveProgress(this.snapshotProgress());
    return;
  }

  const def = ITEMS[itemId];
  const qty = this.progress.inventory[itemId] ?? 0;
  if (!def || def.unsellable || qty <= 0) return;
  const gain = getItemSellPrice(def);
  if (gain <= 0) return;
  this.progress.inventory[itemId] = qty - 1;
  playerEconomy.addCoins(gain);
  this.audio.suena('comprar', { canal: 'interfaz', volume: 0.76, rate: 1, jitter: 0.015, minGapMs: 55 }, () => this.audio.sfx('ui'));
  if (this.activeShopId) this.hud.showShop(this.activeShopId, this.progress);
  void saveProgress(this.snapshotProgress());
}

export function craftRecipe(this: JuramentoGame, recipeId: string): boolean {
  const rec = CRAFT_RECIPES.find((r) => r.id === recipeId);
  if (!rec) return false;
  if (!Array.isArray(this.progress.discoveredRecipes) || !this.progress.discoveredRecipes.includes(recipeId)) {
    this.audio.uiSfx('cancel');
    return false;
  }
  const check = canCraftRecipe(
    rec,
    this.progress.coins,
    this.progress.inventory,
    this.progress.unlockedWeapons,
    this.progress.ownedEquipment
  );
  if (!check.ok) {
    this.audio.uiSfx('cancel');
    this.hud.toast(check.reason ?? _t('juego.menus.no_se_puede_forjar_esta'), 1.8);
    return false;
  }

  if (!playerEconomy.removeCoins(rec.coinCost)) return false;
  for (const [matId, needed] of Object.entries(rec.requiredMaterials)) {
    this.progress.inventory[matId] = Math.max(0, (this.progress.inventory[matId] ?? 0) - needed);
  }

  let popupToShow: AcquisitionPopupPayload | null = null;
  if (rec.resultKind === 'weapon') {
    const wid = rec.resultId as WeaponId;
    if (!this.progress.unlockedWeapons.includes(wid)) {
      this.progress.unlockedWeapons.push(wid);
      ordenArma(this.progress, wid);
      popupToShow = buildWeaponAcquisitionPayload(wid);
    }
  } else if (rec.resultKind === 'equip') {
    const eqId = rec.resultId as ArmorId | AccessoryId;
    if (!this.progress.ownedEquipment.includes(eqId)) {
      this.progress.ownedEquipment.push(eqId);
      popupToShow = buildEquipmentAcquisitionPayload(eqId);
    }
  } else {
    const qty = Math.max(1, rec.resultQty ?? 1);
    this.progress.inventory[rec.resultId] = (this.progress.inventory[rec.resultId] ?? 0) + qty;
  }

  this.audio.uiSfx('confirm', 1.0, 'forjar');
  this.hud.toast(_t('juego.menus.forja_completada', { p0: rec.name }), 2.2);
  if (this.screen === 'shop' && this.activeShopId) {
    this.hud.showShop(this.activeShopId, this.progress);
  } else if (this.screen === 'menu') {
    this.openMenu('craft');
  }
  if (popupToShow) {
    this.hud.enqueueAcquisitionPopup(popupToShow);
  }
  revisaMisiones(this);
  void saveProgress(this.snapshotProgress());
  return true;
}
