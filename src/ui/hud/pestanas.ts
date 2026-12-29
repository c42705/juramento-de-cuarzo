
export { buildCraftEntries, buildCraftTab, buildAttributesTab, buildJournalTab, buildMapTab, renderMapInspector } from './pestanasExtra';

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
import { claveConseguida, cuantosFragmentos, fichaFragmento } from '../../juego/fragmentos';
import {
  claveDeItemLlave,
  cuantasLlaves,
  cuantasPartesVeredicto,
  esParteVeredicto,
  fichaLlave,
  siguientePasoLlaves,
  siguientePasoVeredicto,
} from '../../juego/llaves';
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
      const esAscenso = gid === 'acc.ascenso';
      const cambio = equipped || esAscenso ? '' : comparaNivel(nivel, nivelPuesto(p, g.slot));
      entries.push({
        id: gid,
        name: g.name,
        rareza: vacia ? undefined : g.rarity,
        sub: vacia ? _t('menu.ranura_vacia') : esAscenso ? `${rareza(g.rarity)} · ${_t('ascenso.resumen')}` : _t('menu.nv__2', { p0: rareza(g.rarity), p1: nivel, p2: bonos(g) }),
        badge: equipped ? _t('menu.equipado') : cambio,
        badgeClass: equipped ? undefined : _t('menu.nivel'),
        badgeGold: equipped,
        icon: g.icon,
        sortValue: esAscenso ? 999 : poderEquipo(g),
        primaryLabel: equipped ? _t('menu.equipado') : _t('menu.equipar'),
        primaryDisabled: equipped,
        onPrimary: () => this.cb.onEquipGear(gid),
        renderInspector: () =>
          this.wrapInspector(`
              ${cabeceraObjeto(
                g,
                vacia ? _t('menu.ranura_vacia') : esAscenso ? _t('menu.reliquia') : _t('menu.nivel_strong_strong__2', { p0: g.slot === 'armor' ? _t('menu.armadura') : _t('menu.reliquia'), p1: nivel, p2: cambio }),
                _t('menu.div_class_insp_sela_preview__2', { p0: previewSheet })
              )}
              ${esAscenso
                ? `<div class="insp-stats-row"><span class="insp-stat">${_t('ascenso.resumen')}</span></div>`
                : `<div class="insp-stats-row">
                <span class="insp-stat">${uiIcon('shield', '18px')} ${g.def}</span>
                <span class="insp-stat">${uiIcon('heart', '18px')} +${g.hpBonus}</span>
                <span class="insp-stat">${uiIcon('resonance', '18px')} +${g.mag}</span>
                <span class="insp-stat">${uiIcon('speed', '18px')} +${g.spd}</span>
              </div>`}
              <p class="insp-lore">${g.description}</p>
              ${esAscenso ? `<div class="insp-passive">${_t('ascenso.ficha')}</div>` : ''}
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
    const llaveClave = claveDeItemLlave(id);
    const esVeredicto = esParteVeredicto(id);
    const fichaKey = llaveClave ? fichaLlave(p, llaveClave) : null;
    const catLinea = llaveClave
      ? `${catEs} · ${cuantasLlaves(p)}/3`
      : esVeredicto
        ? `${catEs} · ${cuantasPartesVeredicto(p)}/3`
        : _t('menu.cantidad', { p0: catEs, p1: qty });
    const descLinea = fichaKey ? fichaKey.description : def.description;
    const sigPaso = llaveClave
      ? siguientePasoLlaves(p)
      : esVeredicto
        ? siguientePasoVeredicto(p)
        : '';
    entries.push({
      id,
      name: def.name,
      rareza: def.rarity,
      sub: `${rareza(def.rarity)} · ${catEs}${quickIdx >= 0 ? _t('menu.acceso_rapido', { p0: quickIdx + 1 }) : ''}`,
      badge: llaveClave ? `${cuantasLlaves(p)}/3` : esVeredicto ? `${cuantasPartesVeredicto(p)}/3` : `×${qty}`,
      badgeGold: def.category === 'key',
      icon: def.icon,
      sortValue: qty,
      primaryLabel: def.category === 'consumable' ? (canUse ? _t('menu.usar') : _t('menu.solo_batalla')) : undefined,
      primaryDisabled: !canUse,
      onPrimary: canUse ? () => this.cb.onUseItem(id) : undefined,
      renderInspector: () =>
        this.wrapInspector(`
            ${cabeceraObjeto(def, catLinea)}
            <div class="insp-stats-row">
              <span class="insp-stat">${
              venta > 0 ? _t('menu.venta_small_class_insp_nota', { p0: precio(venta), p1: def.category === 'material' ? '90 %' : '25 %' }) : _t('menu.no_se_puede_vender')
            }</span>
            </div>
            <p class="insp-lore">${descLinea}</p>
            ${sigPaso ? `<div class="insp-passive"><strong>${_t('fragmentos.siguiente_paso')}</strong> ${formatRichText(sigPaso, p)}</div>` : ''}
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
  const fragmentos = cuantosFragmentos(p);
  const fragClave = claveConseguida(p);
  if (fragmentos > 0 && fragClave && !p.barreraVegaAbierta && (this.invSubCat === 'all' || this.invSubCat === 'key')) {
    const ficha = fichaFragmento(p, fragClave);
    entries.push({
      id: ficha.id,
      name: ficha.name,
      rareza: ficha.rarity,
      sub: `${rareza(ficha.rarity)} · ${ficha.categoryLabel}`,
      badge: `${fragmentos}/3`,
      badgeGold: true,
      icon: ficha.icon,
      sortValue: fragmentos,
      renderInspector: () =>
        this.wrapInspector(`
            ${cabeceraObjeto({ name: ficha.name, icon: ficha.icon, rarity: ficha.rarity }, `${ficha.categoryLabel} · ${fragmentos}/3`)}
            <div class="insp-stats-row">
              <span class="insp-stat">${_t('menu.no_se_puede_vender')}</span>
            </div>
            <p class="insp-lore">${ficha.description}</p>
            ${ficha.nextAction ? `<div class="insp-passive"><strong>${_t('fragmentos.siguiente_paso')}</strong> ${formatRichText(ficha.nextAction, p)}</div>` : ''}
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

