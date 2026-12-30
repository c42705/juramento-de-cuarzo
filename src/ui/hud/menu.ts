import { t as _t } from '../../i18n/index';
import { rutaAsset } from '../../systems/rutas';
import type { EstiloMundo } from '../../data/estilos';
import { EQUIPMENT, ITEMS, WEAPONS } from '../../data/items';
import type { MenuTabId, PersistentProgress, SpellId } from '../../types';
import { psGlyph, uiIcon } from '../glyphs';
import { TITULOS, titulo as tituloIcono } from '../menuIconos';
import { W as MW, H as MH } from '../muneco';
import { progresoDelHueco } from './huecos';
import { adorna, comparaEquipo, ROM } from './capa';
import { colorRareza } from '../objetos';
import { inputProfile, type PsButtonId } from '../../systems/inputProfile';
import { MENU_TAB_ORDER, MENU_TAB_TITLES, type EquipSubCat, type InvSubCat, type JournalSubCat, type SortMode, type ListEntry } from './comun';
import type { GameHUD } from '../hud';

const CARA = ['circle', 'triangle', 'square', 'cross'] as const;

/** Mueve la seleccion sin dar la vuelta (cuadricula de la bolsa) */
export function pasoMenu(this: GameHUD, d: number): void {
  const n = this.menuEntries.length, k = this.menuSelectedIdx + d;
  if (k < 0 || k >= n) return;
  this.menuSelectedIdx = k;
  this.cb.onUiSfx('move');
  this.renderMenuSelection();
}

export function handleControlsGamepadButton(this: GameHUD, btnId: PsButtonId): boolean {
  if (!this.isControlsDiagramActive()) return false;
  const consumed = this.controllerDiagram.handleDirectGamepadButton(btnId);
  if (consumed) {
    this.renderMenuSelection();
  }
  return consumed;
}

/** Returns true if Cancel (O / Esc) was consumed by a sub-mode instead of closing the whole menu. */
export function handleMenuCancel(this: GameHUD): boolean {
  if (this.isFichaOpen()) {
    this.cierraFicha();
    return true;
  }
  if (this.activeMenuTab === 'equipment' && this.sueltaHueco()) {
    this.cb.onUiSfx('cancel');
    this.renderMenuSelection();
    return true;
  }
  if (this.isControlsDiagramActive()) {
    if (this.controllerDiagram.cancel()) {
      this.renderMenuSelection();
      return true;
    }
    this.controlsDiagramFocused = false;
    this.cb.onUiSfx('cancel');
    this.renderMenuSelection();
    return true;
  }
  return false;
}

export function setMenuTab(this: GameHUD, tab: MenuTabId): void {
  this.sueltaHueco();
  this.activeMenuTab = tab;
  if (tab === 'journal') {
    this.journalSubCat = 'pending';
  }
  this.menuSelectedIdx = 0;
  this.controlsDiagramFocused = false;
  this.refreshMenuView();
}

export function cycleMenuTab(this: GameHUD, delta: number): void {
  const cur = MENU_TAB_ORDER.indexOf(this.activeMenuTab);
  const next = (cur + delta + MENU_TAB_ORDER.length) % MENU_TAB_ORDER.length;
  this.setMenuTab(MENU_TAB_ORDER[next]);
}

export function cycleMenuSubCat(this: GameHUD, delta: number): void {
  if (this.activeMenuTab === 'equipment') {
    this.sueltaHueco();
    const cats: EquipSubCat[] = ['weapons', 'armor', 'accessory'];
    const next = (cats.indexOf(this.equipSubCat) + delta + cats.length) % cats.length;
    this.equipSubCat = cats[next];
    this.menuSelectedIdx = 0;
    this.cb.onUiSfx('move');
    this.refreshMenuView();
  } else if (this.activeMenuTab === 'inventory') {
    const cats: InvSubCat[] = ['all', 'consumable', 'material', 'key'];
    const next = (cats.indexOf(this.invSubCat) + delta + cats.length) % cats.length;
    this.invSubCat = cats[next];
    this.menuSelectedIdx = 0;
    this.cb.onUiSfx('move');
    this.refreshMenuView();
  } else if (this.activeMenuTab === 'journal') {
    const cats: JournalSubCat[] = ['pending', 'completed', 'all'];
    const next = (cats.indexOf(this.journalSubCat) + delta + cats.length) % cats.length;
    this.journalSubCat = cats[next];
    this.menuSelectedIdx = 0;
    this.cb.onUiSfx('move');
    this.refreshMenuView();
  }
}

export function navigateMenu(this: GameHUD, delta: number): void {
  if (this.activeMenuTab === 'map') {
    this.moveMapCursor(0, delta);
    return;
  }
  if (this.isControlsDiagramActive()) {
    this.controllerDiagram.navigate(0, delta);
    this.renderMenuSelection();
    return;
  }
  if (this.menuEntries.length === 0) return;
  if (this.activeMenuTab === 'inventory') {
    this.pasoMenu(delta * 5);
    return;
  }
  if (this.huecoFoco >= 0) {
    // abajo vuelve a la lista
    if (delta > 0) this.handleMenuCancel();
    return;
  }
  if (delta < 0 && this.menuSelectedIdx === 0 && this.activeMenuTab === 'equipment' && this.equipSubCat === 'weapons' && (this.lastProgress?.equipos.length ?? 0) > 1) {
    this.subeAHuecos();
    return;
  }
  this.menuSelectedIdx =
    ((this.menuSelectedIdx + delta) % this.menuEntries.length + this.menuEntries.length) %
    this.menuEntries.length;
  this.cb.onUiSfx('move');
  this.renderMenuSelection();
}

export function adjustMenuHorizontal(this: GameHUD, delta: number): void {
  if (this.activeMenuTab === 'map') {
    this.moveMapCursor(delta, 0);
    return;
  }
  if (this.isControlsDiagramActive()) {
    this.controllerDiagram.navigate(delta, 0);
    this.renderMenuSelection();
    return;
  }
  if (this.activeMenuTab === 'inventory') {
    this.pasoMenu(delta);
    return;
  }
  if (this.huecoFoco >= 0) {
    this.mueveHueco(delta);
    return;
  }
  const entry = this.menuEntries[this.menuSelectedIdx];
  if (entry && delta < 0 && entry.onLeft) entry.onLeft();
  else if (entry && delta > 0 && entry.onRight) entry.onRight();
  else this.cycleMenuSubCat(delta);
}

export function confirmMenuPrimary(this: GameHUD): void {
  if (this.activeMenuTab === 'map') {
    this.map25dView?.confirmFastTravel();
    return;
  }
  if (this.isControlsDiagramActive()) {
    this.controllerDiagram.confirm();
    this.renderMenuSelection();
    return;
  }
  if (this.huecoFoco >= 0) {
    this.eligeHueco(this.huecoFoco);
    return;
  }
  const entry = this.menuEntries[this.menuSelectedIdx];
  if (entry && !entry.primaryDisabled && entry.onPrimary) {
    entry.onPrimary();
  }
}

export function triggerMenuSort(this: GameHUD): void {
  if (this.activeMenuTab === 'map') return;
  if (this.isControlsDiagramActive()) {
    this.controllerDiagram.saveChanges();
    this.renderMenuSelection();
    return;
  }
  const modes: SortMode[] = ['default', 'name', 'power'];
  this.sortMode = modes[(modes.indexOf(this.sortMode) + 1) % modes.length];
  const labels: Record<SortMode, string> = {
    get default() { return _t('menu.orden_por_defecto'); },
    get name() { return _t('menu.orden_alfabetico'); },
    get power() { return _t('menu.orden_poder_valor'); },
  };
  this.cb.onUiSfx('move');
  this.toast(labels[this.sortMode], 1.4);
  this.refreshMenuView();
}

export function triggerMenuTriangle(this: GameHUD): void {
  if (this.isControlsDiagramActive()) {
    this.controllerDiagram.restoreDefaults();
    this.renderMenuSelection();
    return;
  }
  const entry = this.menuEntries[this.menuSelectedIdx];
  if (entry?.onTriangle) {
    entry.onTriangle();
  }
}

export function showMenu(this: GameHUD,
  visible: boolean,
  p: PersistentProgress,
  inBattle: boolean,
  tab?: MenuTabId,
  custodianCombat = false
): void {
  this.lastProgress = p;
  this.lastInBattle = inBattle;
  this.lastCustodianCombat = custodianCombat;
  if (tab) {
    this.activeMenuTab = tab;
    this.menuSelectedIdx = 0;
  }
  if (visible && this.activeMenuTab === 'journal') {
    this.journalSubCat = 'pending';
    this.menuSelectedIdx = 0;
  }
  if (!visible || tab) this.sueltaHueco();
  if (!visible) {
    if (this.fichaAbierta) this.cierraFicha(false);
    this.controlsDiagramFocused = false;
    this.menuMiddleEl.classList.remove('map-mode', 'controls-mode');
    this.menuList.classList.remove('rejilla');
  }
  this.menuModal.classList.toggle('visible', visible);
  if (!visible) return;
  this.refreshMenuView();
}

export function refreshMenuView(this: GameHUD): void {
  const p = this.lastProgress;
  if (!p) return;

  // Update active top tab
  this.menuTabsEl.querySelectorAll<HTMLButtonElement>('.rpg-tab').forEach((btn) => {
    const active = btn.dataset.tab === this.activeMenuTab;
    btn.classList.toggle('active', active);
    if (active) btn.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  });

  this.menuSectionTitle.textContent = MENU_TAB_TITLES[this.activeMenuTab];
  this.menuSectionIcon.innerHTML = this.activeMenuTab === 'map' ? this.menuSectionIcon.innerHTML : tituloIcono(TITULOS[this.activeMenuTab]);
  this.renderBottomStats(this.menuBottomStats, p);
  this.menuSubbar.innerHTML = '';
  this.menuEntries = [];
  this.menuList.classList.remove('rejilla');

  const isMap = this.activeMenuTab === 'map';
  this.menuMiddleEl.classList.toggle('map-mode', isMap);
  if (!isMap) {
    this.map25dView = null;
  }

  if (this.activeMenuTab === 'equipment') {
    this.buildEquipmentTab(p);
  } else if (this.activeMenuTab === 'inventory') {
    this.buildInventoryTab(p);
  } else if (this.activeMenuTab === 'skills') {
    this.buildSkillsTab(p);
  } else if (this.activeMenuTab === 'craft') {
    this.buildCraftTab(p);
  } else if (this.activeMenuTab === 'attributes') {
    this.buildAttributesTab(p);
  } else if (this.activeMenuTab === 'journal') {
    this.buildJournalTab(p);
  } else if (this.activeMenuTab === 'map') {
    this.buildMapTab(p);
    return;
  } else if (this.activeMenuTab === 'system') {
    this.buildSystemTab();
  }

  if (this.menuSelectedIdx >= this.menuEntries.length) {
    this.menuSelectedIdx = Math.max(0, this.menuEntries.length - 1);
  }

  this.renderMenuListAndSelection();
}

export function renderMenuListAndSelection(this: GameHUD): void {
  this.menuList.innerHTML = '';
  this.menuList.classList.remove('rejilla');
  if (this.menuEntries.length === 0) {
    let listEmpty = _t('menu.no_hay_elementos_en_esta');
    let inspEmpty = _t('menu.categoria_vacia');
    if (this.activeMenuTab === 'journal') {
      if (this.journalSubCat === 'pending') {
        listEmpty = _t('menu.no_hay_misiones_pendientes_en');
        inspEmpty = _t('menu.todas_las_misiones_disponibles_en');
      } else if (this.journalSubCat === 'completed') {
        listEmpty = _t('menu.aun_no_has_completado_ninguna');
        inspEmpty = _t('menu.completa_misiones_principales_o_secundarias');
      } else {
        listEmpty = _t('menu.la_bitacora_aun_no_tiene');
        inspEmpty = _t('menu.explora_la_comarca_para_registrar');
      }
    }
    this.menuList.innerHTML = `<div style="color:#9f9888;padding:12px;">${listEmpty}</div>`;
    this.menuInspector.innerHTML = this.wrapInspector(`<p class="insp-lore">${inspEmpty}</p>`);
    this.renderMenuPrompts();
    return;
  }

  this.menuEntries.forEach((entry, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    if (entry.rareza) btn.style.cssText = colorRareza(entry.rareza);
    btn.className = `rpg-item-card${entry.rareza ? ' con-rareza' : ''}${entry.cardClass ? ` ${entry.cardClass}` : ''}${idx === this.menuSelectedIdx ? ' selected' : ''}`;
    const badgeCls = entry.badgeClass
      ? `rpg-card-badge ${entry.badgeClass}`
      : `rpg-card-badge${entry.badgeGold ? ' gold' : ''}`;
    btn.innerHTML = `
        ${entry.icon ? `<div class="rpg-card-icon"><img src="${entry.icon}" alt=""></div>` : ''}
        <div class="rpg-card-text">
          <span class="rpg-card-name">${entry.name}</span>
          <span class="rpg-card-sub">${entry.sub}</span>
        </div>
        ${entry.badge ? `<span class="${badgeCls}">${entry.badge}</span>` : ''}
      `;
    btn.addEventListener('click', () => {
      if (this.menuSelectedIdx === idx && entry.onPrimary && !entry.primaryDisabled) {
        entry.onPrimary();
      } else {
        this.controlsDiagramFocused = false;
        this.menuSelectedIdx = idx;
        this.renderMenuSelection();
      }
    });
    this.menuList.appendChild(btn);
  });

  if (this.activeMenuTab === 'inventory') {
    this.menuList.classList.add('rejilla');
    const COLS = 5, n = this.menuEntries.length, total = Math.max(COLS * 5, Math.ceil(n / COLS) * COLS);
    for (let i = n; i < total; i++) this.menuList.insertAdjacentHTML('beforeend', '<span class="hueco"></span>');
    this.menuList.querySelectorAll<HTMLElement>('.rpg-item-card').forEach((b, i) => {
      b.title = this.menuEntries[i].name;
      const q = b.querySelector('.rpg-card-badge');
      if (q) q.textContent = q.textContent === '×1' ? '' : q.textContent!.replace('×', '');
    });
  }

  this.renderMenuSelection();
}

export function renderMenuSelection(this: GameHUD): void {
  const cards = Array.from(this.menuList.querySelectorAll<HTMLButtonElement>('.rpg-item-card'));
  cards.forEach((c, idx) => {
    const sel = idx === this.menuSelectedIdx;
    c.classList.toggle('selected', sel);
    if (sel) c.scrollIntoView({ block: 'nearest' });
  });

  const entry = this.menuEntries[this.menuSelectedIdx];
  const isControls = this.activeMenuTab === 'system' && entry?.id === 'sys_controls';
  this.menuMiddleEl.classList.toggle('controls-mode', isControls);
  if (!isControls) {
    this.controlsDiagramFocused = false;
  }

  if (entry) {
    this.menuInspector.innerHTML = entry.renderInspector();
    this.bindInspectorEvents(entry);
    if (this.activeMenuTab === 'journal' && entry.targetZone) {
      const i = this.menuInspector.querySelector('.insp-header');
      i?.querySelector('.insp-icon-box')?.remove();
      i?.insertAdjacentHTML('beforebegin', `<img class="vista-zona" src="${rutaAsset(`assets/ui/menus/zonas/${entry.targetZone}.jpg`)}" alt="">`);
    }
    if (this.activeMenuTab === 'equipment' && this.lastProgress) comparaEquipo(entry.id, this.menuInspector, progresoDelHueco(this, this.lastProgress));
    if (this.activeMenuTab === 'inventory') {
      const l = [...this.menuInspector.querySelectorAll<HTMLElement>('[data-assign-quick-item]')];
      l.forEach((b, i) => (b.innerHTML = psGlyph(CARA[i])));
      if (l[0]) l[0].parentElement!.insertAdjacentHTML('afterbegin', _t('menu.span_class_rap_acceso_rapido', { p0: psGlyph('r1') }));
    }
    adorna(this.menuInspector, entry.id);
  }
  this.visteSeleccion(entry);
  this.pintaHuecos();
  this.renderMenuPrompts();
}

export function renderMenuPrompts(this: GameHUD): void {
  const parts: string[] = [];
  if (this.activeMenuTab === 'map') {
    if (this.lastMapSelection?.canFastTravel) {
      parts.push(
        _t('menu.button_class_rpg_prompt_btn__4', { p0: inputProfile.get_glyph_for_action('menu_confirm') })
      );
    }
    parts.push(
      _t('menu.button_class_rpg_prompt_btn__6', { p0: inputProfile.get_glyph_for_action('menu_cancel') })
    );
  } else if (this.isControlsDiagramActive()) {
    parts.push(
      `<button class="rpg-prompt-btn" data-prompt="primary" type="button">${inputProfile.get_glyph_for_action('menu_confirm')} ${
        this.controllerDiagram.isPickingAction() ? _t('menu.asignar_accion') : _t('menu.reasignar_boton')
      }</button>`
    );
    if (inputProfile.hasPendingChanges()) {
      parts.push(_t('menu.button_class_rpg_prompt_btn__3', { p0: psGlyph('square') }));
    }
    parts.push(_t('menu.button_class_rpg_prompt_btn__7', { p0: psGlyph('triangle') }));
    parts.push(
      _t('menu.button_class_rpg_prompt_btn__5', { p0: inputProfile.get_glyph_for_action('menu_cancel') })
    );
  } else if (this.huecoFoco >= 0) {
    parts.push(`<button class="rpg-prompt-btn" data-prompt="primary" type="button">${inputProfile.get_glyph_for_action('menu_confirm')} ${this.armaPendiente ? _t('menu.poner_aqui') : _t('menu.cambiar_esta_arma')}</button>`);
    parts.push(_t('menu.button_class_rpg_prompt_btn__5', { p0: inputProfile.get_glyph_for_action('menu_cancel') }));
  } else {
    const entry = this.menuEntries[this.menuSelectedIdx];
    if (this.activeMenuTab === 'journal') {
      parts.push(
        _t('menu.button_class_rpg_prompt_btn', { p0: psGlyph('l2'), p1: psGlyph('r2') })
      );
    }
    if (this.activeMenuTab === 'equipment' || this.activeMenuTab === 'inventory' || this.activeMenuTab === 'skills') {
      parts.push(_t('menu.button_class_rpg_prompt_btn__2', { p0: psGlyph('square') }));
    }
    if (entry?.triangleLabel && entry.onTriangle) {
      parts.push(`<button class="rpg-prompt-btn" data-prompt="triangle" type="button">${psGlyph('triangle')} ${entry.triangleLabel}</button>`);
    }
    if (entry?.primaryLabel && !entry.primaryDisabled) {
      parts.push(
        `<button class="rpg-prompt-btn" data-prompt="primary" type="button">${inputProfile.get_glyph_for_action('menu_confirm')} ${this.huecoDestino >= 0 ? _t('menu.poner_en_el_hueco', { p0: ROM[this.huecoDestino] }) : entry.primaryLabel}</button>`
      );
    }
    parts.push(
      _t('menu.button_class_rpg_prompt_btn__6', { p0: inputProfile.get_glyph_for_action('menu_cancel') })
    );
  }

  this.menuBottomPrompts.innerHTML = parts.join('');

  this.menuBottomPrompts.querySelector('[data-prompt="subcat"]')?.addEventListener('click', () => this.cycleMenuSubCat(1));
  this.menuBottomPrompts.querySelector('[data-prompt="sort"]')?.addEventListener('click', () => this.triggerMenuSort());
  this.menuBottomPrompts.querySelector('[data-prompt="triangle"]')?.addEventListener('click', () => this.triggerMenuTriangle());
  this.menuBottomPrompts.querySelector('[data-prompt="primary"]')?.addEventListener('click', () => this.confirmMenuPrimary());
  this.menuBottomPrompts.querySelector('[data-prompt="close"]')?.addEventListener('click', () => {
    if (!this.handleMenuCancel()) {
      this.cb.onCloseMenu();
    }
  });
}import { isMapTabActive, isControlsDiagramActive, tickMenuVisuals, visteSeleccion, moveMapCursor, moveMapCursorAnalog, sortEntries, wrapInspector, renderBottomStats } from './menuBase';
import { bindInspectorEvents as bindInspectorEventsImpl } from './menuInspector';
export function bindInspectorEvents(this: GameHUD, entry: ListEntry): void { bindInspectorEventsImpl.call(this, entry, { refreshMenuView: () => refreshMenuView.call(this), renderMenuSelection: () => renderMenuSelection.call(this) }); }
export { isMapTabActive, isControlsDiagramActive, tickMenuVisuals, visteSeleccion, moveMapCursor, moveMapCursorAnalog, sortEntries, wrapInspector, renderBottomStats } from './menuBase';

