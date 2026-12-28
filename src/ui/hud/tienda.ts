import { EQUIPMENT, ITEMS, SHOPS, WEAPONS } from '../../data/items';
import { CRAFT_RECIPES, RECETAS_TIENDA, nombreResultado } from '../../data/recipes';
import { getBuyPrice, getEquipmentSellPrice, getItemSellPrice } from '../../systems/economy';
import { nivelArma, nivelEquipo, poderArma, poderEquipo } from '../../systems/progression';
import type { AccessoryId, ArmorId, PersistentProgress } from '../../types';
import { psGlyph, uiIcon } from '../glyphs';
import { bloqueEspecial, bonos, cabeceraObjeto, colorRareza, comparaNivel, nivelPuesto, precio, rareza, teFaltan } from '../objetos';
import { DICE, adorna, comparaEquipo } from './capa';
import type { SortMode, ListEntry } from './comun';
import type { GameHUD } from '../hud';

/** Tienda */

function descuento(this: GameHUD, p: PersistentProgress): number {
  return this.currentShopId === 'shop_alto_sello' && p.millToll === 'paid' ? 0.85 : this.currentShopId === 'shop_alto_sello' && p.millToll === 'refused' ? 1.2 : 1.0;
}

/** Precio de una unidad segun la pestana de la tienda (compra, venta o receta) */
function valorUnidad(this: GameHUD, p: PersistentProgress, id: string): number {
  const q = ITEMS[id], w = WEAPONS[id as keyof typeof WEAPONS], eq = EQUIPMENT[id as keyof typeof EQUIPMENT];
  if (!q && !w && !eq) { const r = CRAFT_RECIPES.find((x) => x.id === id); return r ? r.coinCost : 90; }
  if (this.shopTab === 'sell') return q ? getItemSellPrice(q) : eq ? getEquipmentSellPrice(eq) : 0;
  return getBuyPrice(q ? q.price : (w ?? eq)!.price ?? 90, descuento.call(this, p));
}

/** Cuantas unidades se pueden comprar o vender de este objeto (1 en equipo y recetas) */
function topeUnidades(this: GameHUD, p: PersistentProgress, id: string): number {
  if (ITEMS[id] && this.shopTab !== 'craft') {
    return this.shopTab === 'sell' ? Math.max(1, p.inventory[id] ?? 1) : Math.min(99, Math.max(1, Math.floor(p.coins / Math.max(1, valorUnidad.call(this, p, id)))));
  }
  return 1;
}

/* =========================================================================
   DARK-FANTASY SHOP OVERLAY (Graphical Icons + Full Controller Support)
   ========================================================================= */
export function showShop(this: GameHUD, shopId: 'shop_vado' | 'shop_alto_sello' | null, p: PersistentProgress): void {
  this.lastProgress = p;
  this.currentShopId = shopId;
  this.shopModal.classList.toggle('visible', shopId !== null);
  if (!shopId) {
    if (this.fichaAbierta) this.cierraFicha(false);
    return;
  }
  this.refreshShopView();
}

export function cycleShopTab(this: GameHUD, delta = 1): void {
  const order: Array<'buy' | 'sell' | 'craft'> = ['buy', 'sell', 'craft'];
  const idx = order.indexOf(this.shopTab);
  this.shopTab = order[(idx + delta + order.length) % order.length];
  this.shopSelectedIdx = 0;
  this.refreshShopView();
}

export function navigateShop(this: GameHUD, delta: number): void {
  if (this.shopEntries.length === 0) return;
  this.shopSelectedIdx =
    ((this.shopSelectedIdx + delta) % this.shopEntries.length + this.shopEntries.length) %
    this.shopEntries.length;
  this.cb.onUiSfx('move');
  this.renderShopSelection();
}

export function confirmShopPrimary(this: GameHUD): void {
  const entry = this.shopEntries[this.shopSelectedIdx];
  if (entry && !entry.primaryDisabled && entry.onPrimary) {
    const n = ITEMS[entry.id] && this.shopTab !== 'craft' ? this.shopCantidad : 1;
    this.shopCantidad = 1;
    for (let i = 0; i < n; i++) entry.onPrimary();
  }
}

/** Flechas izquierda/derecha en la tienda: cantidad de objeto; si no se puede, cambia de pestana */
export function cambiaCantidadShop(this: GameHUD, delta: number): boolean {
  const p = this.lastProgress, e = this.shopEntries[this.shopSelectedIdx];
  if (!p || !e) return false;
  const t = topeUnidades.call(this, p, e.id);
  if (t < 2) return false;
  this.shopCantidad = ((this.shopCantidad - 1 + delta + t) % t) + 1;
  this.cb.onUiSfx('move');
  this.renderShopSelection();
  return true;
}

export function triggerShopSort(this: GameHUD): void {
  const modes: SortMode[] = ['default', 'name', 'power'];
  this.sortMode = modes[(modes.indexOf(this.sortMode) + 1) % modes.length];
  this.cb.onUiSfx('move');
  this.refreshShopView();
}

export function refreshShopView(this: GameHUD): void {
  const p = this.lastProgress;
  const shopId = this.currentShopId;
  if (!p || !shopId) return;

  const shop = SHOPS[shopId];
  const discount =
    shopId === 'shop_alto_sello' && p.millToll === 'paid'
      ? 0.85
      : shopId === 'shop_alto_sello' && p.millToll === 'refused'
      ? 1.2
      : 1.0;

  this.shopTabsEl.querySelectorAll<HTMLButtonElement>('.rpg-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.shopTab === this.shopTab);
  });

  this.shopSectionTitle.textContent = shop.name;
  const shopSubLabel =
    this.shopTab === 'buy'
      ? '> Mercancía disponible'
      : this.shopTab === 'sell'
      ? '> Tus objetos vendibles'
      : '> Forja de Cuarzo';
  this.shopSubbar.innerHTML = `<div class="rpg-subbar-label">${shopSubLabel} · Tienes ${precio(p.coins)}</div>`;
  this.renderBottomStats(this.shopBottomStats, p);

  let entries: ListEntry[] = [];
  if (this.shopTab === 'craft') {
    entries = this.buildCraftEntries(p, 'data-shop-primary');
  } else if (this.shopTab === 'buy') {
    // Weapons in shop!
    for (const wid of shop.weapons) {
      const w = WEAPONS[wid];
      if (!w) continue;
      const owned = p.unlockedWeapons.includes(wid);
      const price = getBuyPrice(w.price ?? 90, discount);
      const falta = !owned && p.coins < price;
      const canBuy = !owned && !falta;
      const nivel = nivelArma(w);
      entries.push({
        id: wid,
        name: w.name,
        rareza: w.rarity,
        sub: `${rareza(w.rarity)} · Nv. ${nivel} · ${bonos(w)}`,
        badge: owned ? 'Adquirida' : precio(price, { falta }),
        badgeGold: !owned,
        icon: w.icon,
        sortValue: poderArma(w),
        primaryLabel: owned ? 'Adquirida' : `Comprar ${precio(price)}`,
        primaryDisabled: !canBuy,
        onPrimary: () => this.cb.onBuyItem(shopId, wid, 'weapon'),
        renderInspector: () =>
          this.wrapInspector(`
              ${cabeceraObjeto(w, `Arma · Nivel <strong>${nivel}</strong> ${p.equippedWeapon === wid ? '' : comparaNivel(nivel, nivelPuesto(p, 'weapon'))}`)}
              <div class="insp-stats-row">
                <span class="insp-stat">${uiIcon('sword', '18px')} +${w.atk}</span>
                <span class="insp-stat">${uiIcon('resonance', '18px')} +${w.mag}</span>
                <span class="insp-stat">${uiIcon('speed', '18px')} +${w.spd}</span>
                <span class="insp-stat">${precio(price, { falta })}</span>
              </div>
              <p class="insp-lore">${w.description}</p>
              <div class="insp-passive">${w.passive}</div>
              ${bloqueEspecial(wid, p.level)}
              <div class="insp-actions">
                <button class="rpg-action-btn" data-shop-primary type="button" ${canBuy ? '' : 'disabled'}>
                  ${psGlyph('cross')} ${owned ? 'Ya posees este filo' : falta ? teFaltan(price, p.coins) : `Comprar por ${precio(price)}`}
                </button>
              </div>
            `),
      });
    }

    // Equipment in shop
    for (const eqId of shop.equipment) {
      const eq = EQUIPMENT[eqId];
      if (!eq) continue;
      const owned = p.ownedEquipment.includes(eqId);
      const price = getBuyPrice(eq.price, discount);
      const falta = !owned && p.coins < price;
      const canBuy = !owned && !falta;
      const nivel = nivelEquipo(eq);
      const slotLabel = eq.slot === 'armor' ? 'Armadura' : 'Reliquia';
      const puesta = eqId === p.equippedArmor || eqId === p.equippedAccessory;
      entries.push({
        id: eqId,
        name: eq.name,
        rareza: eq.rarity,
        sub: `${rareza(eq.rarity)} · Nv. ${nivel} · ${slotLabel}`,
        badge: owned ? 'Comprado' : precio(price, { falta }),
        badgeGold: !owned,
        icon: eq.icon,
        sortValue: poderEquipo(eq),
        primaryLabel: owned ? 'Comprado' : `Comprar ${precio(price)}`,
        primaryDisabled: !canBuy,
        onPrimary: () => this.cb.onBuyItem(shopId, eqId, 'equip'),
        renderInspector: () =>
          this.wrapInspector(`
              ${cabeceraObjeto(eq, `${slotLabel} · Nivel <strong>${nivel}</strong> ${puesta ? '' : comparaNivel(nivel, nivelPuesto(p, eq.slot))}`)}
              <div class="insp-stats-row">
                <span class="insp-stat">${uiIcon('shield', '18px')} +${eq.def}</span>
                <span class="insp-stat">${uiIcon('heart', '18px')} +${eq.hpBonus}</span>
                <span class="insp-stat">${uiIcon('resonance', '18px')} +${eq.mag}</span>
                <span class="insp-stat">${uiIcon('speed', '18px')} +${eq.spd}</span>
                <span class="insp-stat">${precio(price, { falta })}</span>
              </div>
              <p class="insp-lore">${eq.description}</p>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-shop-primary type="button" ${canBuy ? '' : 'disabled'}>
                  ${psGlyph('cross')} ${owned ? 'Ya comprado' : falta ? teFaltan(price, p.coins) : `Comprar por ${precio(price)}`}
                </button>
              </div>
            `),
      });
    }

    // Recetas (pergaminos) en venta: precio = coinCost de la receta
    for (const recId of RECETAS_TIENDA[shopId]) {
      const rec = CRAFT_RECIPES.find((r) => r.id === recId);
      if (!rec) continue;
      const aprendida = (p.discoveredRecipes ?? []).includes(rec.id);
      const price = rec.coinCost;
      const falta = !aprendida && p.coins < price;
      const canBuy = !aprendida && !falta;
      const arma = rec.resultKind === 'weapon' ? WEAPONS[rec.resultId as import('../../types').WeaponId] : undefined;
      const pieza = rec.resultKind === 'equip' ? EQUIPMENT[rec.resultId as ArmorId | AccessoryId] : undefined;
      const rarity = (arma ?? pieza ?? ITEMS[rec.resultId]).rarity;
      entries.push({
        id: rec.id,
        name: `Receta: ${nombreResultado(rec)}`,
        rareza: rarity,
        sub: `Receta${aprendida ? ' · Aprendida' : ''}`,
        badge: aprendida ? 'Aprendida' : precio(price, { falta }),
        badgeGold: !aprendida,
        icon: rec.icon,
        sortValue: rec.tier * 100 + price,
        primaryLabel: aprendida ? 'Aprendida' : `Comprar ${precio(price)}`,
        primaryDisabled: !canBuy,
        onPrimary: () => this.cb.onBuyItem(shopId, rec.id, 'recipe'),
        renderInspector: () =>
          this.wrapInspector(`
              ${cabeceraObjeto({ name: `Receta: ${nombreResultado(rec)}`, icon: rec.icon, rarity }, `Receta · ${precio(price, { falta: falta && !aprendida })}`)}
              <p class="insp-lore">${rec.description}</p>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-shop-primary type="button" ${canBuy ? '' : 'disabled'}>
                  ${psGlyph('cross')} ${aprendida ? 'Aprendida' : falta ? teFaltan(price, p.coins) : `Comprar por ${precio(price)}`}
                </button>
              </div>
            `),
      });
    }

    // Consumables in shop
    for (const itemId of shop.items) {
      const def = ITEMS[itemId];
      if (!def) continue;
      const price = getBuyPrice(def.price, discount);
      const canBuy = p.coins >= price;
      const falta = !canBuy;
      const ownedQty = p.inventory[itemId] ?? 0;
      entries.push({
        id: itemId,
        name: def.name,
        rareza: def.rarity,
        sub: `${rareza(def.rarity)} · En mochila: ${ownedQty}`,
        badge: precio(price, { falta }),
        badgeGold: true,
        icon: def.icon,
        sortValue: price,
        primaryLabel: `Comprar ${precio(price)}`,
        primaryDisabled: !canBuy,
        onPrimary: () => this.cb.onBuyItem(shopId, itemId, 'item'),
        renderInspector: () =>
          this.wrapInspector(`
              ${cabeceraObjeto(def, `Consumible · ${precio(price, { falta })}`)}
              <p class="insp-lore">${def.description}</p>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-shop-primary type="button" ${canBuy ? '' : 'disabled'}>
                  ${psGlyph('cross')} ${falta ? teFaltan(price, p.coins) : `Comprar por ${precio(price)}`}
                </button>
              </div>
            `),
      });
    }
  } else {
    for (const [id, qty] of Object.entries(p.inventory)) {
      if (qty <= 0) continue;
      const def = ITEMS[id];
      if (!def) continue;
      const sellValue = getItemSellPrice(def);
      if (sellValue <= 0) continue;
      const isMaterial = def.category === 'material';
      const rateTag = isMaterial ? 'Material · 90 %' : 'Consumible · 25 %';
      entries.push({
        id,
        name: def.name,
        rareza: def.rarity,
        sub: `${rareza(def.rarity)} · ${rateTag} · ×${qty}`,
        badge: precio(sellValue, { signo: '+' }),
        badgeGold: isMaterial,
        icon: def.icon,
        sortValue: sellValue,
        primaryLabel: `Vender ${precio(sellValue, { signo: '+' })}`,
        onPrimary: () => this.cb.onSellItem(id, 'item'),
        renderInspector: () =>
          this.wrapInspector(`
              ${cabeceraObjeto(def, `${rateTag} · ${precio(sellValue, { signo: '+' })} por unidad`)}
              <p class="insp-lore">${def.description}</p>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-shop-primary type="button">
                  ${psGlyph('cross')} Vender unidad ${precio(sellValue, { signo: '+' })}
                </button>
              </div>
            `),
      });
    }

    // Owned unequipped equipment can also be sold (25% resale, or explicit sellValue like Harapos = 2)
    for (const eqId of p.ownedEquipment) {
      if (eqId === 'acc.none' || eqId === p.equippedArmor || eqId === p.equippedAccessory) continue;
      const eq = EQUIPMENT[eqId];
      if (!eq) continue;
      const sellValue = getEquipmentSellPrice(eq);
      if (sellValue <= 0) continue;
      const slotLabel = eq.slot === 'armor' ? 'Armadura' : 'Reliquia';
      const nivel = nivelEquipo(eq);
      entries.push({
        id: eqId,
        name: eq.name,
        rareza: eq.rarity,
        sub: `${rareza(eq.rarity)} · Nv. ${nivel} · ${slotLabel} · 25 %`,
        badge: precio(sellValue, { signo: '+' }),
        badgeGold: false,
        icon: eq.icon,
        sortValue: sellValue,
        primaryLabel: `Vender ${precio(sellValue, { signo: '+' })}`,
        onPrimary: () => this.cb.onSellItem(eqId, 'equip'),
        renderInspector: () =>
          this.wrapInspector(`
              ${cabeceraObjeto(eq, `${slotLabel} usada · Nivel <strong>${nivel}</strong> · ${precio(sellValue, { signo: '+' })} (25 %)`)}
              <p class="insp-lore">${eq.description}</p>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-shop-primary type="button">
                  ${psGlyph('cross')} Vender equipo ${precio(sellValue, { signo: '+' })}
                </button>
              </div>
            `),
      });
    }
  }

  this.shopEntries = this.sortEntries(entries);
  if (this.shopSelectedIdx >= this.shopEntries.length) {
    this.shopSelectedIdx = Math.max(0, this.shopEntries.length - 1);
  }

  this.shopList.innerHTML = '';
  if (this.shopEntries.length === 0) {
    this.shopList.innerHTML = '<div style="color:#9f9888;padding:12px;">No hay artículos disponibles aquí.</div>';
    this.shopInspector.innerHTML = this.wrapInspector(`<p class="insp-lore">${shop.greeting}</p>`);
    this.renderShopPrompts();
    return;
  }

  this.shopEntries.forEach((entry, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `rpg-item-card${entry.rareza ? ' con-rareza' : ''}${idx === this.shopSelectedIdx ? ' selected' : ''}`;
    if (entry.rareza) btn.style.cssText = colorRareza(entry.rareza);
    btn.innerHTML = `
        ${entry.icon ? `<div class="rpg-card-icon"><img src="${entry.icon}" alt=""></div>` : ''}
        <div class="rpg-card-text">
          <span class="rpg-card-name">${entry.name}</span>
          <span class="rpg-card-sub">${entry.sub}</span>
        </div>
        ${entry.badge ? `<span class="rpg-card-badge${entry.badgeGold ? ' gold' : ''}">${entry.badge}</span>` : ''}
      `;
    btn.addEventListener('click', () => {
      if (this.shopSelectedIdx === idx && entry.onPrimary && !entry.primaryDisabled) {
        entry.onPrimary();
      } else {
        this.shopSelectedIdx = idx;
        this.renderShopSelection();
      }
    });
    this.shopList.appendChild(btn);
  });

  this.renderShopSelection();
}

export function renderShopSelection(this: GameHUD): void {
  const p = this.lastProgress;
  this.shopSectionIcon.innerHTML = '<img class="cara" src="assets/ui/menus/mercader.png" alt="">';
  this.shopSubbar.innerHTML = `<p class="dice">«${DICE[this.shopTab]}»</p>`;
  const cards = Array.from(this.shopList.querySelectorAll<HTMLButtonElement>('.rpg-item-card'));
  cards.forEach((c, idx) => {
    const sel = idx === this.shopSelectedIdx;
    c.classList.toggle('selected', sel);
    if (sel) c.scrollIntoView({ block: 'nearest' });
  });

  const entry = this.shopEntries[this.shopSelectedIdx];
  if (entry) {
    if (p && this.shopVisto !== this.shopTab + entry.id) { this.shopVisto = this.shopTab + entry.id; this.shopCantidad = 1; }
    this.shopList.querySelectorAll<HTMLElement>('.rpg-item-card').forEach((b, i) => {
      const x = this.shopEntries[i];
      if (!x) return;
      const ya = /Adquirida|Comprado/.test(x.badge ?? '');
      b.classList.toggle('tuya', ya);
      const q = b.querySelector('.rpg-card-badge');
      if (ya && q) q.textContent = 'Ya es tuya';
      const s = b.querySelector('.rpg-card-sub');
      if (s) s.innerHTML = s.innerHTML.replace('En mochila:', 'Tienes').replace('Nv.', 'Nivel').split(' · ').slice(0, 2).join(' · ');
    });
    this.shopInspector.innerHTML = entry.renderInspector();
    if (p && this.shopTab !== 'craft') {
      const caja = this.shopInspector, esEq = !ITEMS[entry.id];
      const bt = caja.querySelector<HTMLButtonElement>('[data-shop-primary]');
      const ya = /Adquirida|Comprado/.test(entry.badge ?? '');
      const t = topeUnidades.call(this, p, entry.id);
      this.shopCantidad = Math.min(this.shopCantidad, t);
      if (esEq) comparaEquipo(entry.id, caja, p);
      else {
        const tp = caja.querySelector('.insp-type');
        if (tp) tp.innerHTML = `${tp.innerHTML.split(' · ')[0]} · Tienes ${p.inventory[entry.id] ?? 0}`;
        caja.querySelector('.insp-stats-row')?.remove();
      }
      if (bt && !ya) {
        const v = valorUnidad.call(this, p, entry.id) * this.shopCantidad, m = p.coins, vende = this.shopTab === 'sell', falta = !vende && v > m;
        bt.parentElement!.insertAdjacentHTML('beforebegin', `<div class="cuenta pago">${esEq ? '' : `<div>Cantidad<b class="cant"><button type="button" data-q="-1">◀</button><span>${this.shopCantidad}</span><button type="button" data-q="1">▶</button></b></div>`}<div>${vende ? 'Te da' : 'Cuesta'}<b>${precio(v, { falta })}</b></div>${falta ? '' : `<div>Te quedan<b>${precio(vende ? m + v : m - v)}</b></div>`}</div>`);
        if (!falta) bt.innerHTML = `${psGlyph('cross')} ${vende ? 'Vender' : 'Comprar'}`;
        caja.querySelectorAll<HTMLElement>('[data-q]').forEach((b) => b.addEventListener('click', () => this.cambiaCantidadShop(Number(b.dataset.q))));
      }
    }
    const btn = this.shopInspector.querySelector<HTMLButtonElement>('[data-shop-primary]');
    if (btn && entry.onPrimary) {
      btn.addEventListener('click', () => {
        const n = ITEMS[entry.id] && this.shopTab !== 'craft' ? this.shopCantidad : 1;
        this.shopCantidad = 1;
        for (let i = 0; i < n; i++) entry.onPrimary!();
      });
    }
    adorna(this.shopInspector, entry.id);
    this.visteSeleccion(entry, true);
  }
  this.renderShopPrompts();
}

export function triggerShopTriangle(this: GameHUD): void {
  if (this.shopTab !== 'craft') return;
  const entry = this.shopEntries[this.shopSelectedIdx];
  if (entry?.onTriangle) entry.onTriangle();
}

export function renderShopPrompts(this: GameHUD): void {
  const entry = this.shopEntries[this.shopSelectedIdx];
  const parts: string[] = [
    `<button class="rpg-prompt-btn" data-shop-prompt="sort" type="button">${psGlyph('square')} Ordenar</button>`,
  ];
  if (this.shopTab === 'craft' && entry?.triangleLabel && entry.onTriangle) {
    parts.push(`<button class="rpg-prompt-btn" data-shop-prompt="triangle" type="button">${psGlyph('triangle')} ${entry.triangleLabel}</button>`);
  }
  if (entry?.primaryLabel && !entry.primaryDisabled) {
    parts.push(`<button class="rpg-prompt-btn" data-shop-prompt="primary" type="button">${psGlyph('cross')} ${entry.primaryLabel}</button>`);
  }
  parts.push(`<button class="rpg-prompt-btn" data-shop-prompt="close" type="button">${psGlyph('circle')} Cerrar</button>`);
  this.shopBottomPrompts.innerHTML = parts.join('');

  this.shopBottomPrompts.querySelector('[data-shop-prompt="sort"]')?.addEventListener('click', () => this.triggerShopSort());
  this.shopBottomPrompts.querySelector('[data-shop-prompt="triangle"]')?.addEventListener('click', () => this.triggerShopTriangle());
  this.shopBottomPrompts.querySelector('[data-shop-prompt="primary"]')?.addEventListener('click', () => this.confirmShopPrimary());
  this.shopBottomPrompts.querySelector('[data-shop-prompt="close"]')?.addEventListener('click', () => this.cb.onCloseShop());
}
