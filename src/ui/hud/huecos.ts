import { t as _t } from '../../i18n/index';
import { WEAPONS } from '../../data/items';
import { equiposAbiertos } from '../../systems/equipos';
import type { PersistentProgress, WeaponId } from '../../types';
import type { GameHUD } from '../hud';
import { colorRareza } from '../objetos';
import { ROM } from './capa';

/**
 * Los tres huecos de arma sobre la cabeza de Sela. Se puede empezar por cualquiera de los dos lados:
 *  - arma -> hueco: al elegir un arma el cursor sube a los huecos y se decide donde va;
 *  - hueco -> arma: al elegir un hueco el cursor vuelve a la lista y la siguiente arma va ahi.
 */

const armasPuestas = (p: PersistentProgress): WeaponId[] => (p.equipos.length ? p.equipos.map((e) => e.arma) : [p.equippedWeapon]);
/** Hueco en el que esta un arma, o -1 */
export const huecoDe = (p: PersistentProgress, arma: WeaponId): number => armasPuestas(p).indexOf(arma);

/** Con quien se compara el arma mirada: con la del hueco elegido, si hay uno */
export function progresoDelHueco(hud: GameHUD, p: PersistentProgress): PersistentProgress {
  const i = hud.huecoFoco >= 0 ? hud.huecoFoco : hud.huecoDestino, arma = i >= 0 ? armasPuestas(p)[i] : undefined;
  return arma ? { ...p, equippedWeapon: arma } : p;
}

export function sueltaHueco(this: GameHUD): boolean {
  const habia = this.huecoFoco >= 0 || this.huecoDestino >= 0 || this.armaPendiente !== null;
  this.huecoFoco = -1;
  this.huecoDestino = -1;
  this.armaPendiente = null;
  return habia;
}

/** Sube el cursor a los huecos. Con arma, para decidir donde va; sin ella, para elegir que hueco se cambia. */
export function subeAHuecos(this: GameHUD, arma: WeaponId | null = null): void {
  const p = this.lastProgress;
  if (!p) return;
  if (arma) {
    const i = this.huecoDestino;
    if (i >= 0 || armasPuestas(p).length < 2) {
      this.sueltaHueco();
      this.cb.onPonArma(arma, Math.max(0, i));
      return;
    }
  }
  this.armaPendiente = arma;
  this.huecoDestino = -1;
  // propone el de la mano; si el arma ya esta ahi, el siguiente, para que confirmar siempre haga algo
  const n = armasPuestas(p).length, mano = Math.min(p.equipoActivo, n - 1);
  this.huecoFoco = arma && huecoDe(p, arma) === mano ? (mano + 1) % n : mano;
  this.cb.onUiSfx('move');
  this.miraHueco();
}

export function mueveHueco(this: GameHUD, d: number): void {
  const n = this.lastProgress ? armasPuestas(this.lastProgress).length : 1;
  if (n < 2) return;
  this.huecoFoco = (this.huecoFoco + d + n) % n;
  this.cb.onUiSfx('move');
  this.miraHueco();
}

/** Mirando huecos sin arma en la mano, la lista y la ficha enseñan el arma que hay en cada uno */
export function miraHueco(this: GameHUD): void {
  const p = this.lastProgress;
  if (p && !this.armaPendiente) this.menuSelectedIdx = Math.max(0, this.menuEntries.findIndex((e) => e.id === armasPuestas(p)[this.huecoFoco]));
  this.renderMenuSelection();
}

export function eligeHueco(this: GameHUD, i: number): void {
  const p = this.lastProgress;
  if (!p || i < 0 || i >= armasPuestas(p).length) return;
  if (this.armaPendiente) {
    const arma = this.armaPendiente;
    this.sueltaHueco();
    this.cb.onPonArma(arma, i);
    return;
  }
  const igual = this.huecoDestino === i;
  this.sueltaHueco();
  if (!igual) this.huecoDestino = i;
  this.cb.onUiSfx('confirm');
  this.menuSelectedIdx = Math.max(0, this.menuEntries.findIndex((e) => e.id === armasPuestas(p)[i]));
  this.renderMenuSelection();
}

export function pintaHuecos(this: GameHUD): void {
  const caja = document.getElementById('sela-armas'), p = this.lastProgress;
  if (!caja) return;
  caja.hidden = this.activeMenuTab !== 'equipment' || !p;
  if (caja.hidden || !p) return;
  const armas = armasPuestas(p), abiertos = Math.max(armas.length, equiposAbiertos(p));
  const enLista = this.equipSubCat === 'weapons' && this.huecoFoco < 0 && this.huecoDestino < 0;
  const mirada = enLista ? this.menuEntries[this.menuSelectedIdx]?.id : '';
  caja.classList.toggle('eligiendo', this.huecoFoco >= 0);
  const falta = [
    '',
    p.bossesDefeated.centinela || p.bossesDefeated.maren ? _t('hud.consigue_otra_arma') : _t('hud.vence_al_centinela'),
    p.bossesDefeated.centinela && p.bossesDefeated.maren ? _t('hud.consigue_otra_arma') : p.bossesDefeated.maren ? _t('hud.vence_al_centinela') : _t('hud.vence_a_maren'),
  ];
  caja.innerHTML = [0, 1, 2].map((i) => {
    const w = armas[i] && WEAPONS[armas[i]];
    if (!w || i >= abiertos) return `<div class="hueco-arma cerrado" title="${falta[i]}"><i></i><b>${ROM[i]}</b><small>${falta[i]}</small></div>`;
    const c = [i === this.huecoFoco ? 'foco' : '', i === this.huecoDestino ? 'destino' : '', armas[i] === mirada ? 'mirada' : ''].join(' ');
    const activa = armas.length > 1 && i === p.equipoActivo;
    return `<button type="button" class="hueco-arma ${c}" data-hueco="${i}" style="${colorRareza(w.rarity)}" title="${w.name}" aria-label="${_t('hud.hueco_aria', { p0: i + 1, p1: w.name, p2: activa ? _t('hud.en_mano_baja') : '' })}"><i><img src="${w.icon}" alt=""></i><b>${ROM[i]}</b><small>${activa ? _t('hud.en_mano') : ''}</small></button>`;
  }).join('') + `<p>${this.armaPendiente ? _t('hud.donde_pones_b_b', { p0: WEAPONS[this.armaPendiente].name }) : this.huecoDestino >= 0 ? _t('hud.elige_el_arma_del_hueco', { p0: ROM[this.huecoDestino] }) : ''}</p>`;
  caja.querySelectorAll<HTMLButtonElement>('[data-hueco]').forEach((b) => b.addEventListener('click', () => {
    if (this.equipSubCat !== 'weapons') { this.equipSubCat = 'weapons'; this.menuSelectedIdx = 0; this.refreshMenuView(); }
    this.eligeHueco(Number(b.dataset.hueco));
  }));
}
