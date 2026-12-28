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

export function renderBottomStats(this: GameHUD, container: HTMLElement, p: PersistentProgress): void {
  const stats = this.cb.getComputedStats();
  container.innerHTML = _t('menu.div_class_rpg_stat_block', { p0: Math.ceil(p.hp), p1: p.maxHp, p2: stats.atk, p3: stats.def, p4: stats.mag });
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

export function sortEntries(this: GameHUD, entries: ListEntry[]): ListEntry[] {
  let r = entries;
  if (this.sortMode === 'name') r = [...entries].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  else if (this.sortMode === 'power') r = [...entries].sort((a, b) => (b.sortValue ?? 0) - (a.sortValue ?? 0));
  if (this.shopModal.classList.contains('visible')) {
    return [...r].sort((a, b) => +/Adquirida|Comprado/.test(a.badge ?? '') - +/Adquirida|Comprado/.test(b.badge ?? ''));
  }
  return r;
}
