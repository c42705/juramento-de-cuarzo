import { EQUIPMENT, getArmorSpriteSheet, ITEMS, WEAPONS } from '../../data/items';
import { ZONE_META } from '../../data/narrative';
import { formatRichText, getActiveMainQuest, getActiveQuests, getActiveSideQuest, getCompletedQuests } from '../../data/quests';
import { canCraftRecipe, CRAFT_RECIPES, type CraftRecipeDef } from '../../data/recipes';
import { ALL_SPELL_IDS, SPELLS } from '../../data/spells';
import { getItemSellPrice } from '../../systems/economy';
import { calculateAbilityEffect, calculateEquipmentIP, ELEMENT_LABELS_ES, getTierMultiplier, ProgressionTier, TIER_COLORS, TIER_SHORT_LABELS } from '../../systems/progression';
import type { ArmorId, AccessoryId, PersistentProgress, WeaponId } from '../../types';
import { psGlyph, uiIcon } from '../glyphs';
import { inputProfile } from '../../systems/inputProfile';
import { isDoorLocked, MAP_ROOM_IDS, MAP_ROOMS, type FogState } from '../../world/mapData';
import { Map25DView, type MapSelectionState } from '../map25d';
import type { EquipSubCat, InvSubCat, JournalSubCat, ListEntry } from './comun';
import type { GameHUD } from '../hud';

/** Contenido de cada pestana del menu, salvo Sistema */

export function buildEquipmentTab(this: GameHUD, p: PersistentProgress): void {
  const catLabels: Record<EquipSubCat, string> = {
    weapons: '> Filos',
    armor: '> Armaduras',
    accessory: '> Reliquias y Anillos',
  };
  this.menuSubbar.innerHTML = `
      <div class="rpg-subbar-label">${catLabels[this.equipSubCat]}</div>
      <div class="rpg-slot-icons">
        ${psGlyph('l2')}
        <button class="rpg-slot-btn ${this.equipSubCat === 'weapons' ? 'active' : ''}" data-cat="weapons" type="button" title="Filos">${uiIcon('sword', '20px')}</button>
        <button class="rpg-slot-btn ${this.equipSubCat === 'armor' ? 'active' : ''}" data-cat="armor" type="button" title="Armaduras">${uiIcon('belt', '20px')}</button>
        <button class="rpg-slot-btn ${this.equipSubCat === 'accessory' ? 'active' : ''}" data-cat="accessory" type="button" title="Reliquias">${uiIcon('ring', '20px')}</button>
        ${psGlyph('r2')}
      </div>
    `;
  this.menuSubbar.querySelectorAll<HTMLButtonElement>('.rpg-slot-btn').forEach((b) => {
    b.addEventListener('click', () => {
      this.equipSubCat = b.dataset.cat as EquipSubCat;
      this.menuSelectedIdx = 0;
      this.refreshMenuView();
    });
  });

  const equippedSheet = getArmorSpriteSheet(p.equippedArmor);
  const entries: ListEntry[] = [];
  if (this.equipSubCat === 'weapons') {
    for (const wid of p.unlockedWeapons) {
      const w = WEAPONS[wid];
      if (!w) continue;
      const equipped = p.equippedWeapon === wid;
      const ip = calculateEquipmentIP({ atk: w.atk, mag: w.mag, spd: w.spd });
      const tierLabel = TIER_SHORT_LABELS[w.tier as ProgressionTier];
      const tierCol = TIER_COLORS[w.tier as ProgressionTier];
      entries.push({
        id: wid,
        name: w.name,
        sub: `${tierLabel} · IP ${ip} · ATK +${w.atk}${w.mag ? ` · MAG +${w.mag}` : ''}${w.spd ? ` · VEL +${w.spd}` : ''}`,
        badge: equipped ? 'Equipada' : `IP ${ip}`,
        badgeGold: equipped,
        icon: w.icon,
        sortValue: ip,
        primaryLabel: equipped ? 'Equipada' : 'Equipar',
        primaryDisabled: equipped,
        onPrimary: () => this.cb.onEquipWeapon(wid),
        renderInspector: () =>
          this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box"><img src="${w.icon}" alt="${w.name}"></div>
                <div class="insp-title-block">
                  <h3 class="insp-name">${w.name}</h3>
                  <div class="insp-type"><span style="color:${tierCol};font-weight:700;">${tierLabel}</span> · ${ELEMENT_LABELS_ES[w.element]} · Poder (IP) <strong>${ip}</strong></div>
                </div>
                <div class="insp-sela-preview" title="Aspecto actual de Sela">
                  <div class="insp-sela-sprite" style="background-image:url('${equippedSheet}')"></div>
                </div>
              </div>
              <div class="insp-stats-row">
                <span class="insp-stat">${uiIcon('sword', '18px')} ${12 + w.atk}</span>
                <span class="insp-stat">${uiIcon('resonance', '18px')} ${w.mag}</span>
                <span class="insp-stat">${uiIcon('speed', '18px')} ${w.spd}</span>
                <span class="insp-stat" style="color:${tierCol};">IP ${ip}</span>
              </div>
              <p class="insp-lore">${w.description}</p>
              <div class="insp-passive">${w.passive}</div>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-insp-primary type="button" ${equipped ? 'disabled' : ''}>
                  ${psGlyph('cross')} ${equipped ? 'Equipada' : 'Equipar filo'}
                </button>
              </div>
            `),
      });
    }
  } else {
    const targetSlot = this.equipSubCat === 'armor' ? 'armor' : 'accessory';
    for (const gid of p.ownedEquipment) {
      const g = EQUIPMENT[gid];
      if (!g || g.slot !== targetSlot) continue;
      const equipped = p.equippedArmor === gid || p.equippedAccessory === gid;
      const previewSheet = g.slot === 'armor' ? (g.spriteSheet ?? equippedSheet) : equippedSheet;
      const ip = calculateEquipmentIP({ def: g.def, hp: g.hpBonus, mag: g.mag, spd: g.spd });
      const tierLabel = TIER_SHORT_LABELS[g.tier as ProgressionTier];
      const tierCol = TIER_COLORS[g.tier as ProgressionTier];
      entries.push({
        id: gid,
        name: g.name,
        sub: `${tierLabel} · IP ${ip} · ${g.slot === 'armor' ? `DEF +${g.def}${g.hpBonus ? ` · PV +${g.hpBonus}` : ''}` : `MAG +${g.mag} · VEL +${g.spd}`}`,
        badge: equipped ? 'Equipado' : `IP ${ip}`,
        badgeGold: equipped,
        icon: g.icon,
        sortValue: ip,
        primaryLabel: equipped ? 'Equipado' : 'Equipar',
        primaryDisabled: equipped,
        onPrimary: () => this.cb.onEquipGear(gid),
        renderInspector: () =>
          this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box"><img src="${g.icon}" alt="${g.name}"></div>
                <div class="insp-title-block">
                  <h3 class="insp-name">${g.name}</h3>
                  <div class="insp-type"><span style="color:${tierCol};font-weight:700;">${tierLabel}</span> · ${g.slot === 'armor' ? 'Armadura' : 'Reliquia'} · IP <strong>${ip}</strong></div>
                </div>
                <div class="insp-sela-preview" title="Vista previa de Sela">
                  <div class="insp-sela-sprite" style="background-image:url('${previewSheet}')"></div>
                </div>
              </div>
              <div class="insp-stats-row">
                <span class="insp-stat">${uiIcon('shield', '18px')} ${g.def}</span>
                <span class="insp-stat">${uiIcon('heart', '18px')} +${g.hpBonus}</span>
                <span class="insp-stat">${uiIcon('resonance', '18px')} +${g.mag}</span>
                <span class="insp-stat">${uiIcon('speed', '18px')} +${g.spd}</span>
                <span class="insp-stat" style="color:${tierCol};">IP ${ip}</span>
              </div>
              <p class="insp-lore">${g.description}</p>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-insp-primary type="button" ${equipped ? 'disabled' : ''}>
                  ${psGlyph('cross')} ${equipped ? 'Equipado' : 'Equipar'}
                </button>
              </div>
            `),
      });
    }
  }
  this.menuEntries = this.sortEntries(entries);
}

export function buildInventoryTab(this: GameHUD, p: PersistentProgress): void {
  const catLabels: Record<InvSubCat, string> = {
    all: '> Todos los objetos',
    consumable: '> Consumibles',
    material: '> Materiales',
    key: '> Objetos clave',
  };
  this.menuSubbar.innerHTML = `
      <div class="rpg-subbar-label">${catLabels[this.invSubCat]}</div>
      <div class="rpg-slot-icons">
        ${psGlyph('l2')}
        <button class="rpg-slot-btn ${this.invSubCat === 'all' ? 'active' : ''}" data-cat="all" type="button">Todos</button>
        <button class="rpg-slot-btn ${this.invSubCat === 'consumable' ? 'active' : ''}" data-cat="consumable" type="button">${uiIcon('potion', '18px')}</button>
        <button class="rpg-slot-btn ${this.invSubCat === 'material' ? 'active' : ''}" data-cat="material" type="button">${uiIcon('resonance', '18px')}</button>
        <button class="rpg-slot-btn ${this.invSubCat === 'key' ? 'active' : ''}" data-cat="key" type="button">${uiIcon('amulet', '18px')}</button>
        ${psGlyph('r2')}
      </div>
    `;
  this.menuSubbar.querySelectorAll<HTMLButtonElement>('.rpg-slot-btn').forEach((b) => {
    b.addEventListener('click', () => {
      this.invSubCat = b.dataset.cat as InvSubCat;
      this.menuSelectedIdx = 0;
      this.refreshMenuView();
    });
  });

  const faceGlyphs: Array<'circle' | 'triangle' | 'square' | 'cross'> = ['circle', 'triangle', 'square', 'cross'];
  const quickItems = p.quickItems && p.quickItems.length === 4 ? p.quickItems : [];
  const entries: ListEntry[] = [];
  for (const [id, qty] of Object.entries(p.inventory)) {
    if (qty <= 0) continue;
    const def = ITEMS[id];
    if (!def) continue;
    if (this.invSubCat !== 'all' && def.category !== this.invSubCat) continue;
    const canUse = def.category === 'consumable' && (!def.battleOnly || this.lastInBattle);
    const quickIdx = quickItems.indexOf(id);
    const catEs =
      def.category === 'consumable' ? 'Consumible' : def.category === 'material' ? 'Material' : 'Objeto Clave';
    entries.push({
      id,
      name: def.name,
      sub: quickIdx >= 0 ? `${catEs} · Acceso rápido ${quickIdx + 1}` : catEs,
      badge: `×${qty}`,
      badgeGold: def.category === 'key',
      icon: def.icon,
      sortValue: qty,
      primaryLabel: def.category === 'consumable' ? (canUse ? 'Usar' : 'Solo batalla') : undefined,
      primaryDisabled: !canUse,
      onPrimary: canUse ? () => this.cb.onUseItem(id) : undefined,
      renderInspector: () =>
        this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box"><img src="${def.icon}" alt="${def.name}"></div>
              <div class="insp-title-block">
                <h3 class="insp-name">${def.name}</h3>
                <div class="insp-type">${catEs} · Cantidad: ${qty}</div>
              </div>
            </div>
            <div class="insp-stats-row">
              <span class="insp-stat">${uiIcon('coins', '18px')} ${
              getItemSellPrice(def) > 0
                ? `${getItemSellPrice(def)} m. (${def.category === 'material' ? '90 % valor' : '25 % valor'})`
                : 'No vendible'
            }</span>
            </div>
            <p class="insp-lore">${def.description}</p>
            ${
            def.category === 'consumable'
              ? `<div class="insp-actions">
                    <button class="rpg-action-btn" data-insp-primary type="button" ${canUse ? '' : 'disabled'}>
                      ${psGlyph('cross')} ${canUse ? 'Usar objeto' : 'Solo en batalla'}
                    </button>
                  </div>
                  <div class="insp-actions" style="margin-top:6px;">
                    ${[0, 1, 2, 3]
                    .map(
                      (s) => `
                      <button class="rpg-action-btn" data-assign-quick-item="${s}" type="button" ${quickItems[s] === id ? 'disabled' : ''}>
                        ${psGlyph('r1')}+${psGlyph(faceGlyphs[s])} [${s + 5}]
                      </button>`
                    )
                    .join('')}
                  </div>`
              : ''
          }
          `),
    });
  }
  this.menuEntries = this.sortEntries(entries);
}

export function buildSkillsTab(this: GameHUD, p: PersistentProgress): void {
  const faceGlyphs: Array<'circle' | 'triangle' | 'square' | 'cross'> = ['circle', 'triangle', 'square', 'cross'];
  const stats = this.cb.getComputedStats();
  this.menuSubbar.innerHTML = `
      <div class="rpg-subbar-label">> Ranura activa: [${this.skillAssignSlot + 1}] ${psGlyph('l1')}+${psGlyph(faceGlyphs[this.skillAssignSlot])} (Usa ← / → para cambiar ranura)</div>
    `;

  const entries: ListEntry[] = ALL_SPELL_IDS.map((sid) => {
    const sp = SPELLS[sid];
    const theme = this.getSpellCardTheme(sid);
    const elemName = ELEMENT_LABELS_ES[sp.element] ?? sp.element;
    const eqIdx = p.equippedSpells.indexOf(sid);
    const tierLabel = TIER_SHORT_LABELS[sp.tier as ProgressionTier];
    const tierCol = TIER_COLORS[sp.tier as ProgressionTier];
    const tierMult = getTierMultiplier(sp.tier);
    const estEffect =
      sp.power > 0
        ? calculateAbilityEffect(
            { tier: sp.tier as ProgressionTier, basePower: sp.power, weightMag: sp.weightMag, weightAtk: sp.weightAtk },
            stats.mag,
            stats.atk,
            false
          )
        : 0;
    const meetsMag = stats.mag >= sp.minMagReq;
    const meetsAtk = stats.atk >= sp.minAtkReq;
    const reqText =
      sp.minMagReq > 0
        ? `Req. MAG ${sp.minMagReq} (${meetsMag ? 'Cumplido' : `Actual ${stats.mag}`})`
        : sp.minAtkReq > 0
        ? `Req. ATK ${sp.minAtkReq} (${meetsAtk ? 'Cumplido' : `Actual ${stats.atk}`})`
        : 'Sin requisito';
    return {
      id: sid,
      name: sp.name,
      sub: `${tierLabel} · ${sp.atbCost.toFixed(1)} ATB · ${elemName}`,
      badge: eqIdx >= 0 ? `Ranura ${eqIdx + 1}` : `×${tierMult.toFixed(2)}`,
      badgeGold: eqIdx >= 0,
      icon: theme.icon,
      sortValue: estEffect || sp.tier * 10,
      primaryLabel: `Asignar a [${this.skillAssignSlot + 1}]`,
      onPrimary: () => this.cb.onAssignSpell(sid, this.skillAssignSlot),
      onLeft: () => {
        this.skillAssignSlot = (this.skillAssignSlot + 3) % 4;
        this.refreshMenuView();
      },
      onRight: () => {
        this.skillAssignSlot = (this.skillAssignSlot + 1) % 4;
        this.refreshMenuView();
      },
      renderInspector: () =>
        this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box"><img src="${theme.icon}" alt="${sp.name}"></div>
              <div class="insp-title-block">
                <h3 class="insp-name">${sp.name}</h3>
                <div class="insp-type"><span style="color:${tierCol};font-weight:700;">${tierLabel}</span> · Coste ${sp.atbCost.toFixed(1)} ATB · M_T ×${tierMult.toFixed(2)}</div>
              </div>
            </div>
            <div class="insp-stats-row">
              <span class="insp-stat">${uiIcon('sword', '18px')} ${estEffect > 0 ? `Efecto ~${estEffect}` : 'Utilidad'}</span>
              <span class="insp-stat">${uiIcon('resonance', '18px')} ${elemName}</span>
              <span class="insp-stat" style="color:${meetsMag && meetsAtk ? '#88e8a8' : '#f0b868'};">${reqText}</span>
            </div>
            <p class="insp-lore">${sp.description}</p>
            <div class="insp-actions">
              ${[0, 1, 2, 3]
              .map(
                (s) => `
                <button class="rpg-action-btn" data-assign-slot="${s}" type="button" ${p.equippedSpells[s] === sid ? 'disabled' : ''}>
                  ${psGlyph('l1')}+${psGlyph(faceGlyphs[s])} [${s + 1}]
                </button>`
              )
              .join('')}
            </div>
          `),
    };
  });
  this.menuEntries = this.sortEntries(entries);
}

export function buildCraftEntries(this: GameHUD, p: PersistentProgress, buttonAttr: 'data-insp-primary' | 'data-shop-primary'): ListEntry[] {
  return CRAFT_RECIPES.map((rec: CraftRecipeDef) => {
    const check = canCraftRecipe(rec, p.coins, p.inventory, p.unlockedWeapons, p.ownedEquipment);
    const tierLabel = TIER_SHORT_LABELS[rec.tier];
    const tierCol = TIER_COLORS[rec.tier];
    const matLines = Object.entries(rec.requiredMaterials)
      .map(([matId, needed]) => {
        const owned = p.inventory[matId] ?? 0;
        const matName = ITEMS[matId]?.name ?? matId;
        const okCol = owned >= needed ? '#88e8a8' : '#ff8a8a';
        return `<span style="color:${okCol};">${matName}: ${owned}/${needed}</span>`;
      })
      .join(' · ');

    let resultIpText = '';
    if (rec.resultKind === 'weapon') {
      const w = WEAPONS[rec.resultId as WeaponId];
      if (w) {
        const ip = calculateEquipmentIP({ atk: w.atk, mag: w.mag, spd: w.spd });
        resultIpText = ` · IP ${ip}`;
      }
    } else if (rec.resultKind === 'equip') {
      const eq = EQUIPMENT[rec.resultId as ArmorId | AccessoryId];
      if (eq) {
        const ip = calculateEquipmentIP({ def: eq.def, hp: eq.hpBonus, mag: eq.mag, spd: eq.spd });
        resultIpText = ` · IP ${ip}`;
      }
    }

    return {
      id: rec.id,
      name: rec.name,
      sub: `${tierLabel} · ${rec.coinCost} m.${resultIpText}`,
      badge: check.ok ? 'Forjar' : check.reason === 'Faltan materiales' ? 'Faltan mat.' : `${rec.coinCost} m.`,
      badgeGold: check.ok,
      icon: rec.icon,
      sortValue: rec.tier * 100 + rec.coinCost,
      primaryLabel: check.ok ? `Forjar (${rec.coinCost} m.)` : (check.reason ?? 'No disponible'),
      primaryDisabled: !check.ok,
      onPrimary: () => this.cb.onCraftRecipe(rec.id),
      renderInspector: () =>
        this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box"><img src="${rec.icon}" alt="${rec.name}"></div>
              <div class="insp-title-block">
                <h3 class="insp-name">${rec.name}</h3>
                <div class="insp-type"><span style="color:${tierCol};font-weight:700;">${tierLabel}</span> · Coste ${rec.coinCost} monedas${resultIpText}</div>
              </div>
            </div>
            <div class="insp-stats-row">
              <span class="insp-stat">${uiIcon('coins', '18px')} ${rec.coinCost} m. (Tienes ${p.coins})</span>
            </div>
            <div class="insp-passive" style="margin-bottom:8px;"><strong>Materiales:</strong> ${matLines}</div>
            <p class="insp-lore">${rec.description}</p>
            <div class="insp-actions">
              <button class="rpg-action-btn" ${buttonAttr} type="button" ${check.ok ? '' : 'disabled'}>
                ${psGlyph('cross')} ${check.ok ? `Forjar (${rec.coinCost} m.)` : (check.reason ?? 'No disponible')}
              </button>
            </div>
          `),
    };
  });
}

export function buildCraftTab(this: GameHUD, p: PersistentProgress): void {
  this.menuSubbar.innerHTML = `
      <div class="rpg-subbar-label">> Forja de Cuarzo (Tiers 1–5) · Monedas: ${p.coins} m.</div>
    `;
  this.menuEntries = this.sortEntries(this.buildCraftEntries(p, 'data-insp-primary'));
}

export function buildAttributesTab(this: GameHUD, p: PersistentProgress): void {
  const stats = this.cb.getComputedStats();
  const w = WEAPONS[p.equippedWeapon];
  const arm = EQUIPMENT[p.equippedArmor];
  const acc = EQUIPMENT[p.equippedAccessory];
  const totalIP = calculateEquipmentIP({
    atk: stats.atk,
    mag: stats.mag,
    def: stats.def,
    hp: p.maxHp,
    spd: Math.round(stats.spd),
  });
  const defeated =
    (p.bossesDefeated.centinela ? 1 : 0) +
    (p.bossesDefeated.maren ? 1 : 0) +
    (p.bossesDefeated.rey_ciego ? 1 : 0);

  this.menuEntries = [
    {
      id: 'attr_sela',
      name: 'Sela · La Cuarta',
      sub: `Poder Total (IP): ${totalIP} · Monedas: ${p.coins} · Custodios: ${defeated}/3`,
      badge: `IP ${totalIP}`,
      badgeGold: true,
      renderInspector: () =>
        this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box"><img src="${w.icon}" alt="${w.name}"></div>
              <div class="insp-title-block">
                <h3 class="insp-name">Sela de Vado Ceniza</h3>
                <div class="insp-type">Poder de Equipo Total (IP): <strong>${totalIP}</strong></div>
              </div>
            </div>
            <div class="insp-stats-row">
              <span class="insp-stat">${uiIcon('heart', '18px')} ${Math.ceil(p.hp)} / ${p.maxHp}</span>
              <span class="insp-stat">${uiIcon('sword', '18px')} ${stats.atk}</span>
              <span class="insp-stat">${uiIcon('shield', '18px')} ${stats.def}</span>
              <span class="insp-stat">${uiIcon('resonance', '18px')} ${stats.mag} MAG</span>
            </div>
            <p class="insp-lore">Filo equipado: <strong>${w.name}</strong> (${TIER_SHORT_LABELS[w.tier as ProgressionTier]})<br>Armadura: <strong>${arm.name}</strong> (${TIER_SHORT_LABELS[arm.tier as ProgressionTier]})<br>Reliquia: <strong>${acc.name}</strong><br>Monedas: <strong>${p.coins}</strong></p>
          `),
    },
    {
      id: 'attr_elements',
      name: 'Rueda Elemental (×1.5)',
      sub: 'Fuego → Escarcha → Tormenta → Fuego · Sombra ↔ Cuarzo',
      renderInspector: () =>
        this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('resonance', '38px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Rueda de los 5 Elementos</h3>
                <div class="insp-type">Ventajas ×1.5 · Resistencias ×0.8 · Cuarzo/Cuarzo ×0.5</div>
              </div>
            </div>
            <p class="insp-lore">
              • <strong>Fuego → Escarcha (×1.5):</strong> Derrite Congelado en Quemadura instantánea.<br>
              • <strong>Escarcha → Tormenta (×1.5):</strong> Ralentiza y congela objetivos eléctricos.<br>
              • <strong>Tormenta → Fuego (×1.5):</strong> Aviva combustión y duplica el daño de Tambaleo.<br>
              • <strong>Sombra ↔ Cuarzo (×1.5 mutuo):</strong> Polaridad entre el Veredicto y el Cristal Madre.
            </p>
          `),
    },
    {
      id: 'attr_vigil',
      name: 'Estado de la Vigilia',
      sub: `Custodios vencidos: ${defeated} / 3`,
      renderInspector: () =>
        this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('eye', '38px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Los Tres Custodios</h3>
                <div class="insp-type">Progreso del Juramento</div>
              </div>
            </div>
            <p class="insp-lore">
              • Primer Custodio (Centinela de Cuarzo): <strong>${p.bossesDefeated.centinela ? 'Derrotado' : 'En vigilia'}</strong><br>
              • Segunda Custodia (Maren de la Sima): <strong>${p.bossesDefeated.maren ? 'Derrotada' : 'En espera'}</strong><br>
              • Tercer Custodio (El Rey Ciego): <strong>${p.bossesDefeated.rey_ciego ? 'Derrotado' : 'En juicio'}</strong>
            </p>
          `),
    },
  ];
}

export function buildJournalTab(this: GameHUD, p: PersistentProgress): void {
  const tollLabel =
    p.millToll === 'paid'
      ? 'Pagado (Registrada en el Libro del Sello)'
      : p.millToll === 'refused'
      ? 'Rechazado (Fuera del Libro del Sello)'
      : 'Sin resolver';

  const availableQuests = getActiveQuests(p);
  const completedQuests = getCompletedQuests(p);
  const activeMain = getActiveMainQuest(p);
  const activeSide = getActiveSideQuest(p);
  const totalQuestsCount = availableQuests.length + completedQuests.length;

  this.menuSubbar.innerHTML = `
      <div class="rpg-subbar-label">
        Activas (máx. 1+1): <span class="hl-main">★ ${activeMain ? activeMain.title : 'Ninguna'}</span> · <span class="hl-side">◆ ${activeSide ? activeSide.title : 'Ninguna'}</span>
      </div>
      <div class="rpg-slot-icons journal-subtabs" role="tablist" aria-label="Filtro de misiones de la Bitácora">
        ${psGlyph('l2')}
        <button class="rpg-slot-btn journal-subtab ${this.journalSubCat === 'pending' ? 'active' : ''}" data-cat="pending" role="tab" aria-selected="${this.journalSubCat === 'pending'}" type="button">
          Pendientes <span class="journal-subtab-count">(${availableQuests.length})</span>
        </button>
        <button class="rpg-slot-btn journal-subtab ${this.journalSubCat === 'completed' ? 'active' : ''}" data-cat="completed" role="tab" aria-selected="${this.journalSubCat === 'completed'}" type="button">
          Completadas <span class="journal-subtab-count">(${completedQuests.length})</span>
        </button>
        <button class="rpg-slot-btn journal-subtab ${this.journalSubCat === 'all' ? 'active' : ''}" data-cat="all" role="tab" aria-selected="${this.journalSubCat === 'all'}" type="button">
          Todas <span class="journal-subtab-count">(${totalQuestsCount})</span>
        </button>
        ${psGlyph('r2')}
      </div>
    `;
  this.menuSubbar.querySelectorAll<HTMLButtonElement>('.rpg-slot-btn').forEach((b) => {
    b.addEventListener('click', () => {
      const nextCat = b.dataset.cat as JournalSubCat;
      if (nextCat && nextCat !== this.journalSubCat) {
        this.journalSubCat = nextCat;
        this.menuSelectedIdx = 0;
        this.cb.onUiSfx('move');
        this.refreshMenuView();
      }
    });
  });

  const entries: ListEntry[] = [];
  const showPending = this.journalSubCat === 'pending' || this.journalSubCat === 'all';
  const showCompleted = this.journalSubCat === 'completed' || this.journalSubCat === 'all';

  if (showPending) {
    for (const q of availableQuests) {
      const isMain = q.type === 'main';
      const isSlotActive = isMain ? activeMain?.id === q.id : activeSide?.id === q.id;
      const stepText = q.nextStep(p);
      entries.push({
        id: `quest_${q.id}`,
        name: `${isMain ? '★' : '◆'} ${q.title}`,
        sub: `${ZONE_META[q.targetZone].name} · ${q.shortObjective}`,
        badge: isSlotActive ? 'ACTIVA' : isMain ? 'Principal' : 'Secundaria',
        badgeClass: isMain ? 'quest-main' : 'quest-side',
        cardClass: isMain ? 'quest-main-card' : 'quest-side-card',
        primaryLabel: isSlotActive
          ? 'Misión activa'
          : isMain
          ? 'Activar Principal (reemplaza)'
          : 'Activar Secundaria (reemplaza)',
        primaryDisabled: isSlotActive,
        onPrimary: () => {
          this.cb.onPrioritizeQuest(q.id);
          this.refreshMenuView();
        },
        renderInspector: () =>
          this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box" style="color:${isMain ? '#FFD700' : '#4DA6FF'}">${uiIcon('eye', '36px')}</div>
                <div class="insp-title-block">
                  <h3 class="insp-name" style="color:${isMain ? '#FFD700' : '#4DA6FF'}">${q.title}</h3>
                  <div class="insp-type">${isMain ? 'Misión Principal' : 'Misión Secundaria'} · Zona: ${ZONE_META[q.targetZone].name}</div>
                </div>
              </div>
              <div class="insp-passive" style="border-left-color:${isMain ? '#FFD700' : '#4DA6FF'}">
                <strong>Siguiente paso:</strong> ${stepText}
              </div>
              <p class="insp-lore">${formatRichText(q.description, p)}</p>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-insp-primary type="button" ${isSlotActive ? 'disabled' : ''}>
                  ${inputProfile.get_glyph_for_action('menu_confirm')} ${
                  isSlotActive
                    ? isMain
                      ? 'Principal activa en HUD'
                      : 'Secundaria activa en HUD'
                    : isMain
                    ? 'Activar como Principal'
                    : 'Activar como Secundaria'
                }
                </button>
              </div>
            `),
      });
    }
  }

  if (showCompleted) {
    for (const q of completedQuests) {
      const isMain = q.type === 'main';
      entries.push({
        id: `quest_done_${q.id}`,
        name: `✓ ${q.title}`,
        sub: `Completada · ${ZONE_META[q.targetZone].name}`,
        badge: 'Completada',
        badgeClass: isMain ? 'quest-main' : 'quest-side',
        cardClass: isMain ? 'quest-main-card' : 'quest-side-card',
        renderInspector: () =>
          this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box" style="color:${isMain ? '#FFD700' : '#4DA6FF'}">${uiIcon('seal', '36px')}</div>
                <div class="insp-title-block">
                  <h3 class="insp-name">${q.title}</h3>
                  <div class="insp-type">Completada · ${isMain ? 'Misión Principal' : 'Misión Secundaria'}</div>
                </div>
              </div>
              <p class="insp-lore">${formatRichText(q.description, p)}</p>
            `),
      });
    }
  }

  if (this.journalSubCat === 'all') {
    const notes = [...p.journalNotes].reverse();
    notes.forEach((note, idx) => {
      entries.push({
        id: `note_${idx}`,
        name: `Crónica #${notes.length - idx}`,
        sub: note.slice(0, 56) + (note.length > 56 ? '…' : ''),
        renderInspector: () =>
          this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
                <div class="insp-title-block">
                  <h3 class="insp-name">Entrada de Bitácora</h3>
                  <div class="insp-type">Peaje del Molino: ${tollLabel}</div>
                </div>
              </div>
              <p class="insp-lore">${note}</p>
            `),
      });
    });
  }

  this.menuEntries = entries;
}

export function buildMapTab(this: GameHUD, p: PersistentProgress): void {
  const discoveredCount = (p.discoveredRooms ?? ['vado_ceniza']).length;
  this.menuSubbar.innerHTML = `
      <div class="rpg-subbar-label">
        Plano inclinado 2.5D · Regiones descubiertas: <strong>${discoveredCount} / ${MAP_ROOM_IDS.length}</strong> · Acceso: ${inputProfile.get_glyph_for_action('open_map')} / G
      </div>
    `;

  this.menuList.innerHTML = `
      <div class="map25d-stage">
        <canvas id="map25d-canvas" class="map25d-canvas" aria-label="Mapa 2.5D de la comarca de Vado Ceniza"></canvas>
        <div class="map25d-legend">
          <div class="map25d-legend-items">
            <span><i class="map25d-dot cur"></i>Actual</span>
            <span><i class="map25d-dot disc"></i>Descubierto</span>
            <span><i class="map25d-dot hint"></i>Indicio adyacente</span>
            <span><i class="map25d-dot lock"></i>Puerta sellada</span>
          </div>
          <span>${psGlyph('dpad')} / Stick Mover cursor</span>
        </div>
      </div>
    `;

  const canvas = this.menuList.querySelector<HTMLCanvasElement>('#map25d-canvas');
  if (!canvas) return;

  this.map25dView = new Map25DView(canvas, {
    onSelectionChange: (sel) => {
      this.lastMapSelection = sel;
      this.renderMapInspector(sel, p);
      this.renderMenuPrompts();
    },
    onFastTravel: (zone, spawnX, spawnZ, title) => {
      this.cb.onFastTravel(zone, spawnX, spawnZ, title);
    },
    onUiSfx: (kind) => this.cb.onUiSfx(kind),
    onBlockedNotice: (msg) => this.toast(msg, 2.6),
  });

  this.map25dView.syncState(p, this.lastCustodianCombat, true);
}

export function renderMapInspector(this: GameHUD, sel: MapSelectionState, p: PersistentProgress): void {
  if (!sel.room) {
    this.menuInspector.innerHTML = this.wrapInspector(`
        <div class="insp-header">
          <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
          <div class="insp-title-block">
            <h3 class="insp-name">Cartografía de Vado</h3>
            <div class="insp-type">Sin región seleccionada</div>
          </div>
        </div>
        <p class="insp-lore">Desplaza el cursor con el mando o ratón sobre una región revelada para consultar sus salidas, notas de bitácora y puntos de viaje rápido.</p>
      `);
    return;
  }

  const room = sel.room;
  const fogLabels: Record<FogState, string> = {
    current: 'Ubicación actual',
    discovered: 'Región descubierta',
    adjacent_hint: 'Indicio adyacente · Niebla de guerra',
    undiscovered: 'Oculta',
  };

  const isHint = sel.fogState === 'adjacent_hint';
  const title = isHint ? 'Región inexplorada' : room.name;
  const subtitle = isHint ? 'Acceso conectado desde una región descubierta' : room.subtitle;
  const lore = isHint
    ? 'La niebla de cuarzo oculta los detalles de esta zona. Cruza la conexión a pie para revelar su contorno y desbloquear su punto de viaje rápido.'
    : room.lore;

  const connectionsHtml = room.doors
    .map((door) => {
      const target = MAP_ROOMS[door.target_room_id];
      const locked = isDoorLocked(door, p);
      const targetDiscovered = (p.discoveredRooms ?? ['vado_ceniza']).includes(door.target_room_id);
      const targetName = targetDiscovered ? target.name : 'Región inexplorada';
      const statusText = locked ? '🔒 Sellada' : 'Abierta';
      return `
          <div class="map25d-conn-row ${locked ? 'locked' : ''}">
            <span>→ ${targetName}</span>
            <strong>${statusText}</strong>
          </div>
        `;
    })
    .join('');

  const poiHtml =
    !isHint && sel.poi
      ? `
          <div class="insp-passive">
            <strong>Viaje rápido · ${sel.poi.title}</strong><br>
            ${sel.poi.description}
          </div>
        `
      : '';

  const blockedHtml =
    !sel.canFastTravel && sel.blockedReason && sel.fogState !== 'current'
      ? `<div class="map25d-warn-box">${sel.blockedReason}</div>`
      : '';

  this.menuInspector.innerHTML = this.wrapInspector(`
      <div class="insp-header">
        <div class="insp-icon-box">${uiIcon(isHint ? 'seal' : 'eye', '36px')}</div>
        <div class="insp-title-block">
          <h3 class="insp-name">${title}</h3>
          <div class="insp-type">${fogLabels[sel.fogState]} · ${subtitle}</div>
        </div>
      </div>
      <p class="insp-lore">${lore}</p>
      ${poiHtml}
      <div class="map25d-conn-list">
        <div style="font-size:calc(12px * var(--ui-font-scale));color:#b59353;font-weight:700;letter-spacing:0.04em;">Conexiones dinámicas</div>
        ${connectionsHtml}
      </div>
      ${blockedHtml}
      <div class="insp-actions">
        <button class="rpg-action-btn" data-map-travel type="button" ${sel.canFastTravel ? '' : 'disabled'}>
          ${inputProfile.get_glyph_for_action('menu_confirm')} ${
          sel.fogState === 'current'
            ? 'Estás aquí'
            : sel.canFastTravel
            ? 'Viajar a este punto'
            : this.lastCustodianCombat
            ? 'Bloqueado (Custodio)'
            : 'Viaje no disponible'
        }
        </button>
      </div>
    `);

  this.menuInspector.querySelector('[data-map-travel]')?.addEventListener('click', () => {
    this.map25dView?.confirmFastTravel();
  });
}
