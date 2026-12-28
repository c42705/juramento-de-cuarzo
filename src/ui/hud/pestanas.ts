import { t as _t } from '../../i18n/index';
import { emblemaZona } from './logos';
import { colorArma } from '../../systems/equipos';
import { EQUIPMENT, getArmorSpriteSheet, ITEMS, WEAPONS } from '../../data/items';
import { ZONE_META } from '../../data/narrative';
import { formatRichText, getActiveMainQuest, getActiveQuests, getActiveSideQuest, getCompletedQuests } from '../../data/quests';
import { canCraftRecipe, CRAFT_RECIPES, type CraftRecipeDef } from '../../data/recipes';
import { huecosDe } from '../../data/hechizosArma';
import { SPELLS } from '../../data/spells';
import { getItemSellPrice } from '../../systems/economy';
import { calculateAbilityEffect, ELEMENT_LABELS_ES, getTierMultiplier, nivelArma, nivelConjunto, nivelEquipo, poderArma, poderEquipo, ProgressionTier, VETA_LABELS } from '../../systems/progression';
import { crecimiento, expParaSubir, NIVEL_MAX } from '../../systems/nivel';
import type { ArmorId, AccessoryId, PersistentProgress, WeaponId } from '../../types';
import { psGlyph, uiIcon } from '../glyphs';
import { bloqueEspecial, bonos, cabeceraObjeto, colorRareza, comparaNivel, nivelPuesto, nombreConRareza, precio, rareza, teFaltan, type Ranura } from '../objetos';
import { ELE, ESTADO, elemento, estado } from '../menuIconos';
import { HACE, ROM, cargas } from './capa';
import { huecoDe } from './huecos';
import { inputProfile } from '../../systems/inputProfile';
import { isDoorLocked, MAP_ROOM_IDS, MAP_ROOMS, type FogState } from '../../world/mapData';
import { Map25DView, type MapSelectionState } from '../map25d';
import type { EquipSubCat, InvSubCat, JournalSubCat, ListEntry } from './comun';
import type { GameHUD } from '../hud';

/** Contenido de cada pestana del menu, salvo Sistema */

/** Selector del equipo que se esta preparando: sale cuando ya hay mas de uno */
function selectorEquipos(p: PersistentProgress): string {
  if (p.equipos.length < 2) return '';
  return _t('menu.div_class_sel_equipos_role', { p0: psGlyph('r3'), p1: p.equipos
    .map((e, i) => _t('menu.button_class_sel_equipo_data', { p0: i === p.equipoActivo ? ' active' : '', p1: i, p2: colorArma(e.arma), p3: i === p.equipoActivo, p4: i + 1, p5: WEAPONS[e.arma].name, p6: ROM[i] }))
    .join(''), p2: WEAPONS[p.equippedWeapon].name });
}
function escuchaSelector(hud: GameHUD): void {
  hud.menuSubbar.querySelectorAll<HTMLButtonElement>('[data-equipo]').forEach((b) => b.addEventListener('click', () => hud.cb.onEligeEquipo(Number(b.dataset.equipo))));
}

export function buildEquipmentTab(this: GameHUD, p: PersistentProgress): void {
  const catLabels: Record<EquipSubCat, string> = {
    get weapons() { return _t('menu.filos'); },
    get armor() { return _t('menu.armaduras'); },
    get accessory() { return _t('menu.reliquias_y_anillos'); },
  };
  const NOM: Record<string, string> = { get weapons() { return _t('menu.arma'); }, get armor() { return _t('menu.armadura'); }, get accessory() { return _t('menu.reliquia'); } };
  this.menuSubbar.innerHTML = _t('menu.div_class_rpg_subbar_label', { p0: catLabels[this.equipSubCat], p1: psGlyph('l2'), p2: this.equipSubCat === 'weapons' ? 'active' : '', p3: NOM.weapons, p4: this.equipSubCat === 'armor' ? 'active' : '', p5: NOM.armor, p6: this.equipSubCat === 'accessory' ? 'active' : '', p7: NOM.accessory, p8: psGlyph('r2') });
  this.menuSubbar.querySelectorAll<HTMLButtonElement>('.rpg-slot-btn').forEach((b) => {
    b.addEventListener('click', () => {
      this.sueltaHueco();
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
      const hueco = huecoDe(p, wid), varios = p.equipos.length > 1;
      const equipped = hueco >= 0, fija = equipped && !varios;
      const nivel = nivelArma(w);
      const cambio = equipped ? '' : comparaNivel(nivel, nivelPuesto(p, 'weapon'));
      entries.push({
        id: wid,
        name: w.name,
        rareza: w.rarity,
        get sub() { return _t('menu.nv__2', { p0: rareza(w.rarity), p1: nivel, p2: bonos(w) }); },
        badge: equipped ? (varios ? _t('menu.hueco', { p0: ROM[hueco] }) : _t('menu.equipada')) : cambio,
        badgeClass: equipped ? undefined : _t('menu.nivel'),
        badgeGold: equipped,
        icon: w.icon,
        sortValue: poderArma(w),
        primaryLabel: fija ? _t('menu.equipada') : equipped ? _t('menu.cambiar_de_hueco') : _t('menu.equipar'),
        primaryDisabled: fija,
        onPrimary: () => this.subeAHuecos(wid),
        triangleLabel: varios ? _t('menu.elegir_hueco') : undefined,
        onTriangle: varios ? () => this.subeAHuecos() : undefined,
        renderInspector: () =>
          this.wrapInspector(`
              ${cabeceraObjeto(
                w,
                _t('menu.nivel_strong_strong__2', { p0: ELEMENT_LABELS_ES[w.element], p1: nivel, p2: cambio }),
                _t('menu.div_class_insp_sela_preview', { p0: equippedSheet })
              )}
              <div class="insp-stats-row">
                <span class="insp-stat">${uiIcon('sword', '18px')} ${12 + w.atk}</span>
                <span class="insp-stat">${uiIcon('resonance', '18px')} ${w.mag}</span>
                <span class="insp-stat">${uiIcon('speed', '18px')} ${w.spd}</span>
              </div>
              <p class="insp-lore">${w.description}</p>
              <div class="insp-passive">${w.passive}</div>
              ${bloqueEspecial(wid, p.level)}
              <div class="insp-actions">
                <button class="rpg-action-btn" data-insp-primary type="button" ${fija ? 'disabled' : ''}>
                  ${psGlyph('cross')} ${fija ? _t('menu.equipada') : equipped ? _t('menu.cambiar_de_hueco') : _t('menu.equipar_filo')}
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
      const nivel = nivelEquipo(g);
      const vacia = gid === 'acc.none';
      const cambio = equipped ? '' : comparaNivel(nivel, nivelPuesto(p, g.slot));
      entries.push({
        id: gid,
        name: g.name,
        rareza: vacia ? undefined : g.rarity,
        sub: vacia ? _t('menu.ranura_vacia') : _t('menu.nv__2', { p0: rareza(g.rarity), p1: nivel, p2: bonos(g) }),
        badge: equipped ? _t('menu.equipado') : cambio,
        badgeClass: equipped ? undefined : _t('menu.nivel'),
        badgeGold: equipped,
        icon: g.icon,
        sortValue: poderEquipo(g),
        primaryLabel: equipped ? _t('menu.equipado') : _t('menu.equipar'),
        primaryDisabled: equipped,
        onPrimary: () => this.cb.onEquipGear(gid),
        renderInspector: () =>
          this.wrapInspector(`
              ${cabeceraObjeto(
                g,
                vacia ? _t('menu.ranura_vacia') : _t('menu.nivel_strong_strong__2', { p0: g.slot === 'armor' ? _t('menu.armadura') : _t('menu.reliquia'), p1: nivel, p2: cambio }),
                _t('menu.div_class_insp_sela_preview__2', { p0: previewSheet })
              )}
              <div class="insp-stats-row">
                <span class="insp-stat">${uiIcon('shield', '18px')} ${g.def}</span>
                <span class="insp-stat">${uiIcon('heart', '18px')} +${g.hpBonus}</span>
                <span class="insp-stat">${uiIcon('resonance', '18px')} +${g.mag}</span>
                <span class="insp-stat">${uiIcon('speed', '18px')} +${g.spd}</span>
              </div>
              <p class="insp-lore">${g.description}</p>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-insp-primary type="button" ${equipped ? 'disabled' : ''}>
                  ${psGlyph('cross')} ${equipped ? _t('menu.equipado') : _t('menu.equipar')}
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
    get all() { return _t('menu.todos_los_objetos'); },
    get consumable() { return _t('menu.consumibles'); },
    get material() { return _t('menu.materiales'); },
    get key() { return _t('menu.objetos_clave'); },
  };
  const NOM: Record<string, string> = { get all() { return _t('menu.todo'); }, get consumable() { return _t('menu.para_usar'); }, get material() { return _t('menu.material'); }, get key() { return _t('menu.clave'); } };
  this.menuSubbar.innerHTML = `
      <div class="rpg-subbar-label">${catLabels[this.invSubCat]}</div>
      <div class="rpg-slot-icons">
        ${psGlyph('l2')}
        <button class="rpg-slot-btn ${this.invSubCat === 'all' ? 'active' : ''}" data-cat="all" type="button">${NOM.all}</button>
        <button class="rpg-slot-btn ${this.invSubCat === 'consumable' ? 'active' : ''}" data-cat="consumable" type="button">${NOM.consumable}</button>
        <button class="rpg-slot-btn ${this.invSubCat === 'material' ? 'active' : ''}" data-cat="material" type="button">${NOM.material}</button>
        <button class="rpg-slot-btn ${this.invSubCat === 'key' ? 'active' : ''}" data-cat="key" type="button">${NOM.key}</button>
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
    const venta = getItemSellPrice(def);
    const catEs =
      def.category === 'consumable' ? _t('menu.consumible') : def.category === 'material' ? _t('menu.material') : _t('menu.objeto_clave');
    entries.push({
      id,
      name: def.name,
      rareza: def.rarity,
      sub: `${rareza(def.rarity)} · ${catEs}${quickIdx >= 0 ? _t('menu.acceso_rapido', { p0: quickIdx + 1 }) : ''}`,
      badge: `×${qty}`,
      badgeGold: def.category === 'key',
      icon: def.icon,
      sortValue: qty,
      primaryLabel: def.category === 'consumable' ? (canUse ? _t('menu.usar') : _t('menu.solo_batalla')) : undefined,
      primaryDisabled: !canUse,
      onPrimary: canUse ? () => this.cb.onUseItem(id) : undefined,
      renderInspector: () =>
        this.wrapInspector(`
            ${cabeceraObjeto(def, _t('menu.cantidad', { p0: catEs, p1: qty }))}
            <div class="insp-stats-row">
              <span class="insp-stat">${
              venta > 0 ? _t('menu.venta_small_class_insp_nota', { p0: precio(venta), p1: def.category === 'material' ? '90 %' : '25 %' }) : _t('menu.no_se_puede_vender')
            }</span>
            </div>
            <p class="insp-lore">${def.description}</p>
            ${
            def.category === 'consumable'
              ? `<div class="insp-actions">
                    <button class="rpg-action-btn" data-insp-primary type="button" ${canUse ? '' : 'disabled'}>
                      ${psGlyph('cross')} ${canUse ? _t('menu.usar_objeto') : _t('menu.solo_en_batalla')}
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
  const CARA = ['circle', 'triangle', 'square', 'cross'] as const, NOM = [_t('menu.circulo'), _t('menu.triangulo'), _t('menu.cuadrado'), _t('menu.equis')];
  const stats = this.cb.getComputedStats(), slots = p.equippedSpells, k = this.skillAssignSlot;
  this.menuSubbar.innerHTML = `${selectorEquipos(p)}`;
  escuchaSelector(this);
  const c = document.createElement('div');
  c.className = 'botones';
  c.innerHTML = [1, 0, 2, 3].map((i) => {
    const sid = slots[i], sp = sid ? SPELLS[sid] : null;
    return `<button type="button" data-r="${i}" class="${i === k ? 'on' : ''}">${psGlyph(CARA[i])}<b>${sp ? sp.name : _t('menu.ranura_vacia')}</b>${sp ? cargas(sp.atbCost) : ''}</button>`;
  }).join('');
  c.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { this.skillAssignSlot = Number(b.dataset.r); this.refreshMenuView(); }));
  this.menuSubbar.append(c);

  const entries: ListEntry[] = huecosDe(p.equippedWeapon, p.level).map((h) => {
    const sid = h.hechizo, sp = SPELLS[sid], theme = this.getSpellCardTheme(sid);
    const q = slots.indexOf(sid), kk = this.skillAssignSlot, actual = slots[kk];
    const estEffect =
      sp.power > 0
        ? calculateAbilityEffect(
            { tier: sp.tier as ProgressionTier, basePower: sp.power, weightMag: sp.weightMag, weightAtk: sp.weightAtk },
            stats.mag,
            stats.atk,
            false
          )
        : 0;
    const cab = `<div class="insp-header"><div class="insp-icon-box"><img src="${theme.icon}" alt="${sp.name}"></div><div class="insp-title-block"><h3 class="insp-name">${sp.name}</h3><div class="insp-type">${elemento(sp.element)}${ELE[sp.element][0]}</div></div></div>`;
    const estado2 = [sp.appliesStatus, (sp as unknown as { secondaryStatus?: string }).secondaryStatus].filter(Boolean) as string[];
    const inspector = () => this.wrapInspector(
      cab +
      `<p class="insp-lore">${HACE[sid]}</p>` +
      _t('menu.div_class_cuenta_div_cuesta', { p0: cargas(sp.atbCost) }) +
      `${estEffect ? `<div>${sid === 'mend' ? _t('menu.cura') : _t('menu.dano')}<b>${estEffect}</b></div>` : ''}` +
      estado2.map((s) => `<div class="prov"><span>${s === 'haste' ? _t('menu.da') : _t('menu.provoca')}</span><b>${estado(s)}<small>${ESTADO[s][1]}</small></b></div>`).join('') +
      `${!h.abierto || q === kk || !actual ? '' : _t('menu.div_sustituye_a_b_b', { p0: SPELLS[actual].name })}</div>` +
      (h.abierto
        ? q === kk
          ? _t('menu.p_class_crece_ya_esta')
          : _t('menu.button_class_rpg_action_btn', { p0: psGlyph(CARA[kk]) })
        : _t('menu.p_class_crece_se_gana', { p0: h.nivel }))
    );
    if (!h.abierto) {
      return {
        id: sid,
        name: sp.name,
        sub: `${elemento(sp.element)}${ELE[sp.element][0]}`,
        get badge() { return _t('menu.nv', { p0: h.nivel }); },
        badgeClass: 'nv',
        cardClass: 'aun apagada',
        icon: theme.icon,
        sortValue: sp.tier * 10,
        primaryDisabled: true,
        renderInspector: inspector,
      };
    }
    return {
      id: sid,
      name: sp.name,
      sub: `${elemento(sp.element)}${ELE[sp.element][0]}`,
      badge: `${q >= 0 ? `<span class="donde">${psGlyph(CARA[q])}</span>` : ''}${cargas(sp.atbCost)}`,
      badgeGold: true,
      icon: theme.icon,
      sortValue: estEffect || sp.tier * 10,
      get primaryLabel() { return _t('menu.poner_en', { p0: NOM[kk] }); },
      onPrimary: () => this.cb.onAssignSpell(sid, this.skillAssignSlot),
      onLeft: () => { this.skillAssignSlot = (this.skillAssignSlot + 3) % 4; this.refreshMenuView(); },
      onRight: () => { this.skillAssignSlot = (this.skillAssignSlot + 1) % 4; this.refreshMenuView(); },
      renderInspector: inspector,
    };
  });
  entries.sort((a, b) => Number(!!a.primaryDisabled) - Number(!!b.primaryDisabled));
  this.menuEntries = entries;
}

export function buildCraftEntries(this: GameHUD, p: PersistentProgress, buttonAttr: 'data-insp-primary' | 'data-shop-primary'): ListEntry[] {
  const descubiertas = new Set(p.discoveredRecipes ?? []);
  return CRAFT_RECIPES.map((rec: CraftRecipeDef) => {
    if (!descubiertas.has(rec.id)) {
      return {
        id: rec.id,
        name: '???',
        sub: '???',
        badge: '???',
        cardClass: 'apagada',
        sortValue: rec.tier * 100 + rec.coinCost,
        primaryDisabled: true,
        renderInspector: () => this.wrapInspector('<p class="insp-lore">???</p>'),
      };
    }
    const check = canCraftRecipe(rec, p.coins, p.inventory, p.unlockedWeapons, p.ownedEquipment);
    const matLines = Object.entries(rec.requiredMaterials)
      .map(([matId, needed]) => {
        const owned = p.inventory[matId] ?? 0;
        const matName = ITEMS[matId]?.name ?? matId;
        const okCol = owned >= needed ? '#88e8a8' : '#ff8a8a';
        return `<span style="color:${okCol};">${matName}: ${owned}/${needed}</span>`;
      })
      .join(' · ');

    // la receta se presenta con la rareza y el nivel de lo que sale de ella
    const falta = p.coins < rec.coinCost;
    const arma = rec.resultKind === 'weapon' ? WEAPONS[rec.resultId as WeaponId] : undefined;
    const pieza = rec.resultKind === 'equip' ? EQUIPMENT[rec.resultId as ArmorId | AccessoryId] : undefined;
    const rarity = (arma ?? pieza ?? ITEMS[rec.resultId]).rarity;
    const ranura: Ranura | null = arma ? 'weapon' : (pieza?.slot ?? null);
    const nivel = arma ? nivelArma(arma) : pieza ? nivelEquipo(pieza) : 0;
    const clase = arma ? _t('menu.arma') : pieza ? (pieza.slot === 'armor' ? _t('menu.armadura') : _t('menu.reliquia')) : _t('menu.consumible');
    const tuya = arma ? p.unlockedWeapons.includes(arma.id) : pieza ? p.ownedEquipment.includes(pieza.id) : false;
    const pega = tuya ? check.reason! : falta ? teFaltan(rec.coinCost, p.coins) : (check.reason ?? _t('menu.no_disponible'));

    return {
      id: rec.id,
      name: rec.name,
      rareza: rarity,
      sub: `${rareza(rarity)} · ${nivel ? _t('menu.nv', { p0: nivel }) : clase} · ${precio(rec.coinCost, { falta: falta && !tuya })}`,
      badge: check.ok ? _t('menu.forjar') : tuya ? _t('menu.adquirida') : falta ? _t('menu.falta_oro') : _t('menu.faltan_mat'),
      badgeGold: check.ok,
      icon: rec.icon,
      sortValue: rec.tier * 100 + rec.coinCost,
      primaryLabel: check.ok ? _t('menu.forjar__2', { p0: precio(rec.coinCost) }) : pega,
      primaryDisabled: !check.ok,
      onPrimary: () => this.cb.onCraftRecipe(rec.id),
      get triangleLabel() { return _t('menu.ficha_de_material'); },
      onTriangle: () => this.abreFicha(rec.id),
      renderInspector: () =>
        this.wrapInspector(_t('menu.div_class_insp_stats_row', { p0: cabeceraObjeto({ name: rec.name, icon: rec.icon, rarity }, `${clase}${ranura ? _t('menu.nivel_strong_strong', { p0: nivel, p1: tuya ? '' : comparaNivel(nivel, nivelPuesto(p, ranura)) }) : ''}`), p1: precio(rec.coinCost, { falta: falta && !tuya }), p2: precio(p.coins), p3: matLines, p4: rec.description, p5: buttonAttr, p6: check.ok ? '' : 'disabled', p7: psGlyph('cross'), p8: check.ok ? _t('menu.forjar_por', { p0: precio(rec.coinCost) }) : pega })),
    };
  });
}

export function buildCraftTab(this: GameHUD, p: PersistentProgress): void {
  this.menuSubbar.innerHTML = _t('menu.forja_subbar', { p0: precio(p.coins) });
  this.menuEntries = this.sortEntries(this.buildCraftEntries(p, 'data-insp-primary'));
}

export function buildAttributesTab(this: GameHUD, p: PersistentProgress): void {
  const stats = this.cb.getComputedStats();
  const arma = WEAPONS[p.equippedWeapon] as unknown as Record<string, number> & { id: string; name: string; rarity: import('../../types').ItemRarity; icon: string };
  const arm = EQUIPMENT[p.equippedArmor] as unknown as Record<string, number> & { id: string; name: string; rarity: import('../../types').ItemRarity; icon: string };
  const acc = EQUIPMENT[p.equippedAccessory] as unknown as Record<string, number> & { id: string; name: string; rarity: import('../../types').ItemRarity; icon: string };
  const expMax = expParaSubir(p.level);
  const expPct = p.level >= NIVEL_MAX ? 100 : Math.max(0, Math.min(100, (p.xp / Math.max(1, expMax)) * 100));
  const defeated = (p.bossesDefeated.centinela ? 1 : 0) + (p.bossesDefeated.maren ? 1 : 0) + (p.bossesDefeated.rey_ciego ? 1 : 0);
  this.menuSubbar.innerHTML = _t('menu.div_class_nivel_b_nivel', { p0: p.level, p1: p.level >= NIVEL_MAX ? _t('menu.nivel_maximo') : _t('menu.faltan_de_experiencia', { p0: Math.max(0, expMax - p.xp) }), p2: expPct.toFixed(1) });
  const cr1 = crecimiento(p.level), cr2 = crecimiento(p.level + 1);
  const sube: Record<string, string> = { vida: cr2.hp > cr1.hp ? `+${cr2.hp - cr1.hp}` : '', ataque: cr2.atk > cr1.atk ? `+${cr2.atk - cr1.atk}` : '', defensa: cr2.def > cr1.def ? `+${cr2.def - cr1.def}` : '', magia: cr2.mag > cr1.mag ? `+${cr2.mag - cr1.mag}` : '', velocidad: '' };
  const cab = (n: string, tipo: string) => `<div class="insp-header"><div class="insp-title-block"><h3 class="insp-name">${n}</h3><div class="insp-type">${tipo}</div></div></div>`;
  const A: [string, string, number, string, string][] = [
    ['vida', _t('menu.vida'), p.maxHp, 'hpBonus', _t('menu.lo_que_aguanta_sela_antes')],
    ['ataque', _t('menu.ataque'), stats.atk, 'atk', _t('menu.fuerza_de_cada_tajo_y')],
    ['defensa', _t('menu.defensa'), stats.def, 'def', _t('menu.lo_que_la_armadura_resta')],
    ['magia', _t('menu.magia'), stats.mag, 'mag', _t('menu.fuerza_de_los_conjuros_y')],
    ['velocidad', _t('menu.velocidad'), (arma.spd ?? 0) + (arm.spd ?? 0) + (acc.spd ?? 0), 'spd', _t('menu.lo_que_el_equipo_anade')],
  ];
  const attrEntries: ListEntry[] = A.map(([ic, n, total, k, que]) => {
    const de = [arma, arm, acc].filter((x) => x.id !== 'acc.none').map((x) => [x, x[k] ?? 0] as [typeof arma, number]);
    const eq = de.reduce((a, [, v]) => a + v, 0);
    return {
      id: 'at_' + ic,
      name: n,
      sub: !eq ? _t('menu.solo_de_sela') : total - eq ? _t('menu.de_sela_del_equipo', { p0: total - eq, p1: eq }) : _t('menu.todo_del_equipo'),
      badge: `<span class="cifra">${total}</span>`,
      badgeGold: true,
      get primaryLabel() { return _t('menu.cambiar_equipo'); },
      onPrimary: () => this.setMenuTab('equipment'),
      renderInspector: () =>
        this.wrapInspector(
          cab(n, que) +
          _t('menu.div_class_cuenta_div_sela', { p0: p.level, p1: total - eq }) +
          de.map(([x, v]) => `<div class="${v ? '' : 'nada'}"><span style="${colorRareza(x.rarity)};color:var(--rareza)">${x.name}</span><b>${v ? '+' + v : '—'}</b></div>`).join('') +
          _t('menu.div_class_total_total_b', { p0: total }) +
          `<p class="crece">${sube[ic] ? _t('menu.al_llegar_al_nivel', { p0: p.level + 1, p1: sube[ic] }) : ic === 'velocidad' ? _t('menu.no_crece_con_el_nivel') : p.level >= NIVEL_MAX ? _t('menu.sela_ha_llegado_a_su') : _t('menu.crece_cada_pocos_niveles_el')}</p>` +
          _t('menu.button_class_rpg_action_btn__2')
        ),
    };
  });
  this.menuEntries = [
    ...attrEntries,
    {
      id: 'attr_elementos',
      get name() { return _t('menu.elementos'); },
      get sub() { return _t('menu.cual_vence_a_cual'); },
      cardClass: 'aparte',
      renderInspector: () =>
        this.wrapInspector(cab(_t('menu.elementos'), _t('menu.el_que_vence_hace_la')) + `<div class="cuenta">${[['fire', 'frost'], ['frost', 'lightning'], ['lightning', 'fire'], ['night', 'crystal'], ['crystal', 'night']].map(([a, b]) => `<div class="duelo"><span>${elemento(a)}${ELE[a][0]}</span><i>vence a</i><span>${elemento(b)}${ELE[b][0]}</span></div>`).join('')}</div>`),
    },
    {
      id: 'attr_estados',
      get name() { return _t('menu.estados'); },
      get sub() { return _t('menu.que_significa_cada_senal_del'); },
      renderInspector: () =>
        this.wrapInspector(cab(_t('menu.estados'), _t('menu.aparecen_sobre_sela_y_sobre')) + `<div class="cuenta">${Object.keys(ESTADO).map((k) => `<div class="glosa">${estado(k)}<small>${ESTADO[k][1]}</small></div>`).join('')}</div>`),
    },
    {
      id: 'attr_vigil',
      get name() { return _t('menu.estado_de_la_vigilia'); },
      get sub() { return _t('menu.custodios_vencidos_3', { p0: defeated }); },
      renderInspector: () =>
        this.wrapInspector(_t('menu.div_class_insp_header_div__4', { p0: uiIcon('eye', '38px'), p1: p.bossesDefeated.centinela ? _t('menu.derrotado') : _t('menu.en_vigilia'), p2: p.bossesDefeated.maren ? _t('menu.derrotada') : _t('menu.en_espera'), p3: p.bossesDefeated.rey_ciego ? _t('menu.derrotado') : _t('menu.en_juicio') })),
    },
  ];
}

export function buildJournalTab(this: GameHUD, p: PersistentProgress): void {
  const tollLabel =
    p.millToll === 'paid'
      ? _t('menu.pagado_registrada_en_el_libro')
      : p.millToll === 'refused'
      ? _t('menu.rechazado_fuera_del_libro_del')
      : _t('menu.sin_resolver');

  const availableQuests = getActiveQuests(p);
  const completedQuests = getCompletedQuests(p);
  const activeMain = getActiveMainQuest(p);
  const activeSide = getActiveSideQuest(p);
  const totalQuestsCount = availableQuests.length + completedQuests.length;

  this.menuSubbar.innerHTML = _t('menu.div_class_rpg_subbar_label__2', { p0: activeMain ? activeMain.title : _t('menu.ninguna'), p1: activeSide ? activeSide.title : _t('menu.ninguna'), p2: psGlyph('l2'), p3: this.journalSubCat === 'pending' ? 'active' : '', p4: this.journalSubCat === 'pending', p5: availableQuests.length, p6: this.journalSubCat === 'completed' ? 'active' : '', p7: this.journalSubCat === 'completed', p8: completedQuests.length, p9: this.journalSubCat === 'all' ? 'active' : '', p10: this.journalSubCat === 'all', p11: totalQuestsCount, p12: psGlyph('r2') });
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
      const stepText = q.nextStep(p), zona = q.target(p).zone;
      entries.push({
        id: `quest_${q.id}`,
        name: `${isMain ? '<i class="m1"></i>' : '<i class="m2"></i>'}${q.title}`,
        sub: `${ZONE_META[zona].name} · ${q.shortObjective}`,
        targetZone: zona,
        badge: isSlotActive ? _t('menu.mision_activa') : isMain ? _t('menu.principal') : _t('menu.secundaria'),
        badgeClass: isMain ? 'quest-main' : 'quest-side',
        cardClass: isMain ? 'quest-main-card' : 'quest-side-card',
        primaryLabel: isSlotActive
          ? _t('menu.mision_activa')
          : isMain
          ? _t('menu.activar_principal_reemplaza')
          : _t('menu.activar_secundaria_reemplaza'),
        primaryDisabled: isSlotActive,
        onPrimary: () => {
          this.cb.onPrioritizeQuest(q.id);
          this.refreshMenuView();
        },
        renderInspector: () =>
          this.wrapInspector(_t('menu.div_class_insp_header_div__2', { p0: isMain ? '#FFD700' : '#4DA6FF', p1: uiIcon('eye', '36px'), p2: isMain ? '#FFD700' : '#4DA6FF', p3: q.title, p4: isMain ? _t('menu.mision_principal') : _t('menu.mision_secundaria'), p5: ZONE_META[zona].name, p6: isMain ? '#FFD700' : '#4DA6FF', p7: stepText, p8: formatRichText(q.description, p), p9: isSlotActive ? 'disabled' : '', p10: inputProfile.get_glyph_for_action('menu_confirm'), p11: isSlotActive
                    ? isMain
                      ? _t('menu.principal_activa_en_hud')
                      : _t('menu.secundaria_activa_en_hud')
                    : isMain
                    ? _t('menu.activar_como_principal')
                    : _t('menu.activar_como_secundaria') })),
      });
    }
  }

  if (showCompleted) {
    for (const q of completedQuests) {
      const isMain = q.type === 'main';
      entries.push({
        id: `quest_done_${q.id}`,
        name: `✓ ${q.title}`,
        get sub() { return _t('menu.completada', { p0: ZONE_META[q.targetZone].name }); },
        targetZone: q.targetZone,
        get badge() { return _t('menu.completada__2'); },
        badgeClass: isMain ? 'quest-main' : 'quest-side',
        cardClass: isMain ? 'quest-main-card' : 'quest-side-card',
        renderInspector: () =>
          this.wrapInspector(_t('menu.div_class_insp_header_div__3', { p0: isMain ? '#FFD700' : '#4DA6FF', p1: uiIcon('seal', '36px'), p2: q.title, p3: isMain ? _t('menu.mision_principal') : _t('menu.mision_secundaria'), p4: formatRichText(q.description, p) })),
      });
    }
  }

  if (this.journalSubCat === 'all') {
    const notes = [...p.journalNotes].reverse();
    notes.forEach((note, idx) => {
      entries.push({
        id: `note_${idx}`,
        get name() { return _t('menu.cronica', { p0: notes.length - idx }); },
        sub: note.slice(0, 56) + (note.length > 56 ? '…' : ''),
        renderInspector: () =>
          this.wrapInspector(_t('menu.div_class_insp_header_div', { p0: uiIcon('eye', '36px'), p1: tollLabel, p2: note })),
      });
    });
  }

  this.menuEntries = entries;
}

export function buildMapTab(this: GameHUD, p: PersistentProgress): void {
  const discoveredCount = (p.discoveredRooms ?? ['vado_ceniza']).filter((id) => MAP_ROOM_IDS.includes(id)).length;
  this.menuSubbar.innerHTML = _t('menu.div_class_rpg_subbar_label__3', { p0: discoveredCount, p1: MAP_ROOM_IDS.length, p2: inputProfile.get_glyph_for_action('open_map') });

  this.menuList.innerHTML = _t('menu.div_class_map25d_stage_canvas', { p0: psGlyph('dpad') });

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
    this.menuInspector.innerHTML = this.wrapInspector(_t('menu.div_class_insp_header_div__5', { p0: uiIcon('eye', '36px') }));
    return;
  }

  const room = sel.room;
  const fogLabels: Record<FogState, string> = {
    get current() { return _t('menu.ubicacion_actual'); },
    get discovered() { return _t('menu.region_descubierta'); },
    get adjacent_hint() { return _t('menu.indicio_adyacente_niebla_de_guerra'); },
    get undiscovered() { return _t('menu.oculta'); },
  };

  const isHint = sel.fogState === 'adjacent_hint';
  const title = isHint ? _t('menu.region_inexplorada') : room.name;
  const subtitle = isHint ? _t('menu.acceso_conectado_desde_una_region') : room.subtitle;
  const lore = isHint
    ? _t('menu.la_niebla_de_cuarzo_oculta')
    : room.lore;

  const connectionsHtml = room.doors
    .map((door) => {
      const target = MAP_ROOMS[door.target_room_id];
      const locked = isDoorLocked(door, p);
      const targetDiscovered = (p.discoveredRooms ?? ['vado_ceniza']).includes(door.target_room_id);
      const targetName = targetDiscovered ? target.name : _t('menu.region_inexplorada');
      const statusText = locked ? _t('menu.sellada') : _t('menu.abierta');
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
      ? _t('menu.div_class_insp_passive_strong', { p0: sel.poi.title, p1: sel.poi.description })
      : '';

  const blockedHtml =
    !sel.canFastTravel && sel.blockedReason && sel.fogState !== 'current'
      ? `<div class="map25d-warn-box">${sel.blockedReason}</div>`
      : '';

  this.menuInspector.innerHTML = this.wrapInspector(`
      <div class="insp-header">
        <div class="insp-icon-box${isHint ? '' : ' emblema'}">${isHint ? uiIcon('seal', '36px') : `<img src="${emblemaZona(sel.room.id)}" alt="" onerror="this.remove()">`}</div>
        <div class="insp-title-block">
          <h3 class="insp-name">${title}</h3>
          <div class="insp-type">${fogLabels[sel.fogState]} · ${subtitle}</div>
        </div>
      </div>
      <p class="insp-lore">${lore}</p>
      ${poiHtml}
      <div class="map25d-conn-list">
        <div style="font-size:calc(12px * var(--ui-font-scale));color:#b59353;font-weight:700;letter-spacing:0.04em;">${_t('menu.conexiones_dinamicas')}</div>
        ${connectionsHtml}
      </div>
      ${blockedHtml}
      <div class="insp-actions">
        <button class="rpg-action-btn" data-map-travel type="button" ${sel.canFastTravel ? '' : 'disabled'}>
          ${inputProfile.get_glyph_for_action('menu_confirm')} ${
          sel.fogState === 'current'
            ? _t('menu.estas_aqui')
            : sel.canFastTravel
            ? _t('menu.viajar_a_este_punto')
            : this.lastCustodianCombat
            ? _t('menu.bloqueado_custodio')
            : _t('menu.viaje_no_disponible')
        }
        </button>
      </div>
    `);

  this.menuInspector.querySelector('[data-map-travel]')?.addEventListener('click', () => {
    this.map25dView?.confirmFastTravel();
  });
}
