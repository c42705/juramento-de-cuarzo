import { t as _t } from '../i18n/index';
import { ESPECIALES, marcaEspecialVisto } from '../data/especiales';
import { WEAPONS } from '../data/items';
import { LEGENDARIAS } from '../data/combos';
import { saveProgress } from '../systems/storage';
import { botonEspecial, tutorialAbierto } from '../ui/tutorial';
import type { JuramentoGame } from '../main';

/** La primera vez que se equipa cada arma, avisa de su especial cuando hay calma y no tapa ventanas. */
export function llevaAvisoEspecial(this: JuramentoGame): void {
  if (this.screen !== 'playing' && this.screen !== 'menu') return;
  const p = this.progress, wid = p.equippedWeapon;
  if (ESPECIALES[wid]) {
    const marca = marcaEspecialVisto(wid);
    p.marcas ??= [];
    if (!p.marcas.includes(marca) && !this.avisosEspecialPendientes.includes(wid)) this.avisosEspecialPendientes.push(wid);
  }
  while (this.avisosEspecialPendientes.length) {
    if (this.screen !== 'playing' || this.paused || this.hud.isAcquisitionPopupOpen() || tutorialAbierto() || this.practica) return;
    if (this.hud.toastTimer > 0 || this.enemies.some((e) => !e.dead)) return;
    const id = this.avisosEspecialPendientes.shift()!;
    const def = ESPECIALES[id], w = WEAPONS[id];
    if (!def || !w) continue;
    const marca = marcaEspecialVisto(id);
    p.marcas ??= [];
    if (p.marcas.includes(marca)) continue;
    p.marcas.push(marca);
    const coste = LEGENDARIAS[id] ? 2 : 1;
    this.hud.toast(_t('hud.especial_aviso', { p0: w.name, p1: def.nombre, p2: botonEspecial(), p3: coste, p4: coste === 1 ? '' : 's' }), 4, true);
    void saveProgress(this.snapshotProgress());
    return;
  }
}
