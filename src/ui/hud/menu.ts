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

/** Menu: navegacion, lista, inspector y botones */

/* =========================================================================
   DARK-FANTASY FULL-SCREEN MENU (matching pantalla_de_inventario.jpeg)
   ========================================================================= */
export function isMapTabActive(this: GameHUD): boolean {
  return this.menuModal.classList.contains('visible') && this.activeMenuTab === 'map';
}

export function isControlsDiagramActive(this: GameHUD): boolean {
  return (
    this.menuModal.classList.contains('visible') &&
    this.activeMenuTab === 'system' &&
    this.controlsDiagramFocused
  );
}

export function tickMenuVisuals(this: GameHUD, dt: number): void {
  if (this.isMapTabActive() && this.map25dView) {
    this.map25dView.tick(dt);
  }
  const ve = [this.menuModal, this.shopModal].findIndex((m) => m.classList.contains('visible'));
  if (ve < 0) return;
  const caja = (ve === 0 ? this.menuModal : this.shopModal).querySelector<HTMLElement>('.sela-stage-figure');
  if (!caja) return;
  const sela = this.selaMuneco, lienzo = sela.lienzo;
  if (lienzo.parentElement !== caja) { lienzo.className = 'sela-viva'; caja.append(lienzo); }
  const k = Math.max(2, Math.round(innerHeight / 216));
  lienzo.style.width = MW * k + 'px';
  lienzo.style.height = MH * k + 'px';
  lienzo.style.marginTop = -48 * k + 'px';
  lienzo.style.marginBottom = -8 * k + 'px';
  caja.style.transform = `translateX(${7 * k}px)`;
  sela.tic(dt);
}

const CARA = ['circle', 'triangle', 'square', 'cross'] as const;

/** Mueve la seleccion sin dar la vuelta (cuadricula de la bolsa) */
export function pasoMenu(this: GameHUD, d: number): void {
  const n = this.menuEntries.length, k = this.menuSelectedIdx + d;
  if (k < 0 || k >= n) return;
  this.menuSelectedIdx = k;
  this.cb.onUiSfx('move');
  this.renderMenuSelection();
}

/** Sela en el centro: prueba lo que se mira en Equipo o Tienda */
export function visteSeleccion(this: GameHUD, e: { id: string } | undefined, tienda = false): void {
  const p = this.lastProgress;
  if (!p) return;
  let [a, b, c] = [p.equippedArmor, p.equippedWeapon, p.equippedAccessory];
  if ((tienda || this.activeMenuTab === 'equipment') && e && !ITEMS[e.id] && (WEAPONS[e.id as keyof typeof WEAPONS] || EQUIPMENT[e.id as keyof typeof EQUIPMENT])) {
    if (this.armaPendiente) b = this.armaPendiente;
    else if (e.id.startsWith('weapon')) b = e.id as typeof b;
    else if (e.id.startsWith('armor')) a = e.id as typeof a;
    else c = e.id as typeof c;
  }
  this.selaMuneco.viste(a, b, c);
}

export function moveMapCursor(this: GameHUD, dx: number, dy: number): void {
  if (!this.isMapTabActive() || !this.map25dView) return;
  this.map25dView.moveCursorStep(dx, dy);
}

export function moveMapCursorAnalog(this: GameHUD, ax: number, ay: number, dt: number): void {
  if (!this.isMapTabActive() || !this.map25dView) return;
  this.map25dView.moveCursorAnalog(ax, ay, dt);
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
    default: 'Orden: Por defecto',
    name: 'Orden: Alfabético',
    power: 'Orden: Poder / Valor',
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

export function renderBottomStats(this: GameHUD, container: HTMLElement, p: PersistentProgress): void {
  const stats = this.cb.getComputedStats();
  container.innerHTML = `
      <div class="rpg-stat-block">
        <span class="rpg-stat-label">Vida</span>
        <span class="rpg-stat-value">${Math.ceil(p.hp)}/${p.maxHp}</span>
      </div>
      <div class="rpg-stat-block">
        <span class="rpg-stat-label">Ataque</span>
        <span class="rpg-stat-value">${stats.atk}</span>
      </div>
      <div class="rpg-stat-block">
        <span class="rpg-stat-label">Defensa</span>
        <span class="rpg-stat-value">${stats.def}</span>
      </div>
      <div class="rpg-stat-block">
        <span class="rpg-stat-label">Magia</span>
        <span class="rpg-stat-value">${stats.mag}</span>
      </div>
    `;
}

export function wrapInspector(this: GameHUD, innerHtml: string): string {
  return `
      <div class="insp-crystal top"></div>
      <div class="insp-crystal bottom"></div>
      <div class="insp-crystal left"></div>
      <div class="insp-crystal right"></div>
      <div class="insp-seal-watermark">${uiIcon('seal', '72px')}</div>
      ${innerHtml}
    `;
}

export function refreshMenuView(this: GameHUD): void {
  const p = this.lastProgress;
  if (!p) return;

  // Update active top tab
  this.menuTabsEl.querySelectorAll<HTMLButtonElement>('.rpg-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === this.activeMenuTab);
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

export function sortEntries(this: GameHUD, entries: ListEntry[]): ListEntry[] {
  let r = entries;
  if (this.sortMode === 'name') r = [...entries].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  else if (this.sortMode === 'power') r = [...entries].sort((a, b) => (b.sortValue ?? 0) - (a.sortValue ?? 0));
  if (this.shopModal.classList.contains('visible')) {
    return [...r].sort((a, b) => +/Adquirida|Comprado/.test(a.badge ?? '') - +/Adquirida|Comprado/.test(b.badge ?? ''));
  }
  return r;
}

export function renderMenuListAndSelection(this: GameHUD): void {
  this.menuList.innerHTML = '';
  this.menuList.classList.remove('rejilla');
  if (this.menuEntries.length === 0) {
    let listEmpty = 'No hay elementos en esta categoría.';
    let inspEmpty = 'Categoría vacía.';
    if (this.activeMenuTab === 'journal') {
      if (this.journalSubCat === 'pending') {
        listEmpty = 'No hay misiones pendientes en este momento.';
        inspEmpty = 'Todas las misiones disponibles en la comarca han sido completadas.';
      } else if (this.journalSubCat === 'completed') {
        listEmpty = 'Aún no has completado ninguna misión.';
        inspEmpty = 'Completa misiones principales o secundarias en Vado Ceniza y sus alrededores para registrarlas aquí.';
      } else {
        listEmpty = 'La bitácora aún no tiene entradas.';
        inspEmpty = 'Explora la comarca para registrar misiones y crónicas.';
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
      if (l[0]) l[0].parentElement!.insertAdjacentHTML('afterbegin', `<span class="rap">Acceso rápido ${psGlyph('r1')} +</span>`);
    }
    adorna(this.menuInspector, entry.id);
  }
  this.visteSeleccion(entry);
  this.pintaHuecos();
  this.renderMenuPrompts();
}

export function bindInspectorEvents(this: GameHUD, entry: ListEntry): void {
  if (entry.id === 'sys_controls') {
    this.controllerDiagram.bindDomEvents(this.menuInspector, () => {
      this.controlsDiagramFocused = true;
      this.renderMenuSelection();
    });
  }

  const primaryBtn = this.menuInspector.querySelector<HTMLButtonElement>('[data-insp-primary]');
  if (primaryBtn && entry.onPrimary) {
    primaryBtn.addEventListener('click', () => entry.onPrimary!());
  }

  // Spell quick-slot buttons (L1 + Face)
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-assign-slot]').forEach((b) => {
    b.addEventListener('click', () => {
      const slot = Number(b.dataset.assignSlot);
      if (Number.isFinite(slot)) {
        this.skillAssignSlot = slot;
        this.cb.onAssignSpell(entry.id as SpellId, slot);
      }
    });
  });

  // Consumable quick-item slot buttons (R1 + Face)
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-assign-quick-item]').forEach((b) => {
    b.addEventListener('click', () => {
      const slot = Number(b.dataset.assignQuickItem);
      if (Number.isFinite(slot)) {
        this.cb.onAssignQuickItem(entry.id, slot);
      }
    });
  });

  // Time scale presets
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-timescale-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const sc = Number(b.dataset.timescalePreset);
      if (Number.isFinite(sc)) {
        this.cb.onTimeScaleChange(sc);
        this.refreshMenuView();
      }
    });
  });

  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-estilo]').forEach((b) => {
    b.addEventListener('click', () => {
      this.cb.onWorldStyleChange(b.dataset.estilo as EstiloMundo);
      this.refreshMenuView();
    });
  });

  // DOF intensity slider & presets
  const dofSlider = this.menuInspector.querySelector<HTMLInputElement>('#dof-slider');
  if (dofSlider) {
    dofSlider.addEventListener('input', () => {
      const val = Number(dofSlider.value);
      this.cb.onDofIntensityChange(val);
      const readout = this.menuInspector.querySelector('#dof-readout');
      if (readout) readout.textContent = `${val}%`;
      const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
      if (badge) badge.textContent = `${val}%`;
    });
  }
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-dof-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.dofPreset);
      if (Number.isFinite(pct)) {
        this.cb.onDofIntensityChange(pct);
        this.refreshMenuView();
      }
    });
  });

  // Camera distance slider & presets
  const camSlider = this.menuInspector.querySelector<HTMLInputElement>('#cam-dist-slider');
  if (camSlider) {
    camSlider.addEventListener('input', () => {
      const val = Number(camSlider.value);
      this.cb.onCameraDistanceChange(val);
      const readout = this.menuInspector.querySelector('#cam-dist-readout');
      if (readout) readout.textContent = `${val}%`;
      const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
      if (badge) badge.textContent = `${val}%`;
    });
  }
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-cam-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.camPreset);
      if (Number.isFinite(pct)) {
        this.cb.onCameraDistanceChange(pct);
        this.refreshMenuView();
      }
    });
  });

  // Font scale slider & presets
  const slider = this.menuInspector.querySelector<HTMLInputElement>('#font-scale-slider');
  if (slider) {
    slider.addEventListener('input', () => {
      const val = Number(slider.value);
      this.cb.onFontScaleChange(val);
      const readout = this.menuInspector.querySelector('#font-scale-readout');
      if (readout) readout.textContent = `${val}%`;
      const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
      if (badge) badge.textContent = `${val}%`;
    });
  }
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-font-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.fontPreset);
      if (Number.isFinite(pct)) {
        this.cb.onFontScaleChange(pct);
        this.cb.onUiSfx('confirm');
        this.refreshMenuView();
      }
    });
  });

  // Reset audio mix button (Mezcla de Audio)
  const resetMixBtn = this.menuInspector.querySelector<HTMLButtonElement>('[data-reset-audio-mix]');
  if (resetMixBtn) {
    resetMixBtn.addEventListener('click', () => {
      this.cb.onResetAudioMix?.();
      this.cb.onUiSfx('confirm');
      this.refreshMenuView();
    });
  }

  // Music volume slider & presets
  const musicSlider = this.menuInspector.querySelector<HTMLInputElement>('#music-vol-slider');
  if (musicSlider) {
    musicSlider.addEventListener('input', () => {
      const val = Number(musicSlider.value);
      this.cb.onMusicVolumeChange(val);
      const readout = this.menuInspector.querySelector('#music-vol-readout');
      if (readout) readout.textContent = `${val}%`;
      const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
      if (badge) badge.textContent = `${val}%`;
    });
  }
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-music-vol-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.musicVolPreset);
      if (Number.isFinite(pct)) {
        this.cb.onMusicVolumeChange(pct);
        this.cb.onUiSfx('confirm');
        this.refreshMenuView();
      }
    });
  });

  // Voice & dialogue volume slider & presets
  const voiceSlider = this.menuInspector.querySelector<HTMLInputElement>('#voice-vol-slider');
  if (voiceSlider) {
    voiceSlider.addEventListener('input', () => {
      const val = Number(voiceSlider.value);
      this.cb.onVoiceVolumeChange(val);
      const readout = this.menuInspector.querySelector('#voice-vol-readout');
      if (readout) readout.textContent = `${val}%`;
      const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
      if (badge) badge.textContent = `${val}%`;
      if (val > 0) this.cb.onPreviewVoice?.();
    });
  }
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-voice-vol-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.voiceVolPreset);
      if (Number.isFinite(pct)) {
        this.cb.onVoiceVolumeChange(pct);
        if (pct > 0) this.cb.onPreviewVoice?.();
        this.refreshMenuView();
      }
    });
  });

  // UI SFX volume slider & presets
  const uiSfxSlider = this.menuInspector.querySelector<HTMLInputElement>('#ui-sfx-slider');
  if (uiSfxSlider) {
    uiSfxSlider.addEventListener('input', () => {
      const val = Number(uiSfxSlider.value);
      if (!this.uiSfxEnabled && val > 0) this.cb.onUiSfxEnabledChange(true);
      this.cb.onUiSfxVolumeChange(val);
      const readout = this.menuInspector.querySelector('#ui-sfx-readout');
      if (readout) readout.textContent = `${val}%`;
      const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
      if (badge) badge.textContent = this.uiSfxEnabled ? `${val}%` : 'Desactivado';
      this.cb.onUiSfx('move');
    });
  }
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-ui-sfx-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.uiSfxPreset);
      if (Number.isFinite(pct)) {
        if (!this.uiSfxEnabled && pct > 0) this.cb.onUiSfxEnabledChange(true);
        this.cb.onUiSfxVolumeChange(pct);
        this.cb.onUiSfx('confirm');
        this.refreshMenuView();
      }
    });
  });

  // SFX volume slider & presets
  const sfxSlider = this.menuInspector.querySelector<HTMLInputElement>('#sfx-vol-slider');
  if (sfxSlider) {
    sfxSlider.addEventListener('input', () => {
      const val = Number(sfxSlider.value);
      this.cb.onSfxVolumeChange(val);
      const readout = this.menuInspector.querySelector('#sfx-vol-readout');
      if (readout) readout.textContent = `${val}%`;
      const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
      if (badge) badge.textContent = `${val}%`;
      if (val > 0) this.cb.onPreviewSfx?.();
    });
  }
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-sfx-vol-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.sfxVolPreset);
      if (Number.isFinite(pct)) {
        this.cb.onSfxVolumeChange(pct);
        if (pct > 0) this.cb.onPreviewSfx?.();
        this.refreshMenuView();
      }
    });
  });
}

export function renderMenuPrompts(this: GameHUD): void {
  const parts: string[] = [];
  if (this.activeMenuTab === 'map') {
    if (this.lastMapSelection?.canFastTravel) {
      parts.push(
        `<button class="rpg-prompt-btn" data-prompt="primary" type="button">${inputProfile.get_glyph_for_action('menu_confirm')} Viajar aquí</button>`
      );
    }
    parts.push(
      `<button class="rpg-prompt-btn" data-prompt="close" type="button">${inputProfile.get_glyph_for_action('menu_cancel')} Cerrar</button>`
    );
  } else if (this.isControlsDiagramActive()) {
    parts.push(
      `<button class="rpg-prompt-btn" data-prompt="primary" type="button">${inputProfile.get_glyph_for_action('menu_confirm')} ${
        this.controllerDiagram.isPickingAction() ? 'Asignar acción' : 'Reasignar botón'
      }</button>`
    );
    if (inputProfile.hasPendingChanges()) {
      parts.push(`<button class="rpg-prompt-btn" data-prompt="sort" type="button">${psGlyph('square')} Guardar</button>`);
    }
    parts.push(`<button class="rpg-prompt-btn" data-prompt="triangle" type="button">${psGlyph('triangle')} Predeterminados</button>`);
    parts.push(
      `<button class="rpg-prompt-btn" data-prompt="close" type="button">${inputProfile.get_glyph_for_action('menu_cancel')} Volver</button>`
    );
  } else if (this.huecoFoco >= 0) {
    parts.push(`<button class="rpg-prompt-btn" data-prompt="primary" type="button">${inputProfile.get_glyph_for_action('menu_confirm')} ${this.armaPendiente ? 'Poner aquí' : 'Cambiar esta arma'}</button>`);
    parts.push(`<button class="rpg-prompt-btn" data-prompt="close" type="button">${inputProfile.get_glyph_for_action('menu_cancel')} Volver</button>`);
  } else {
    const entry = this.menuEntries[this.menuSelectedIdx];
    if (this.activeMenuTab === 'journal') {
      parts.push(
        `<button class="rpg-prompt-btn" data-prompt="subcat" type="button">${psGlyph('l2')}${psGlyph('r2')} Pestaña</button>`
      );
    }
    if (this.activeMenuTab === 'equipment' || this.activeMenuTab === 'inventory' || this.activeMenuTab === 'skills') {
      parts.push(`<button class="rpg-prompt-btn" data-prompt="sort" type="button">${psGlyph('square')} Ordenar</button>`);
    }
    if (entry?.triangleLabel && entry.onTriangle) {
      parts.push(`<button class="rpg-prompt-btn" data-prompt="triangle" type="button">${psGlyph('triangle')} ${entry.triangleLabel}</button>`);
    }
    if (entry?.primaryLabel && !entry.primaryDisabled) {
      parts.push(
        `<button class="rpg-prompt-btn" data-prompt="primary" type="button">${inputProfile.get_glyph_for_action('menu_confirm')} ${this.huecoDestino >= 0 ? `Poner en el hueco ${ROM[this.huecoDestino]}` : entry.primaryLabel}</button>`
      );
    }
    parts.push(
      `<button class="rpg-prompt-btn" data-prompt="close" type="button">${inputProfile.get_glyph_for_action('menu_cancel')} Cerrar</button>`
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
}
