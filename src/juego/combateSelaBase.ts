import { t as _t } from '../i18n/index';
import { alCambiarArma, alLanzar } from './practica';
import { playerEconomy } from '../systems/economy';
import { abiertosDe } from '../data/hechizosArma';
import { cambiaEquipo, colorArma } from '../systems/equipos';
import * as THREE from 'three';
import { EQUIPMENT, WEAPONS } from '../data/items';
import { ZONE_META } from '../data/narrative';
import { SPELLS } from '../data/spells';
import { applyStatus, hasStatus, type LiveEnemy } from '../systems/combat';
import { calculateAbilityEffect, ProgressionTier } from '../systems/progression';
import { aguante, crecimiento, ESQUIVA_SLOW_NORMAL } from '../systems/nivel';
import type { ElementType } from '../types';
import { COMBOS, CONTRA, FUGAZ, LEGENDARIAS, elementoDe, encadena, type Efecto, type Golpe, type Pulso } from '../data/combos';
import { NUM_ELEM, efectosReducidos } from '../systems/legendVfx';
import { elementoDeTipo } from '../systems/formas';
import { WEAPON_VFX_PROFILES, SON_ARMA, GOLPE_ARMA, type ActiveVfx, BOSS_ALCANCE, BOSS_CUERPO, empujarDeColisionadores } from './comun';
import { ESPECIALES, danoBaseEspecial, multDanoEspecial, multAlcanceEspecial, recargaEspecial, escalaFinalEspecial, multUltimoFilo, reparteDano, PASIVA_VADO } from '../data/especiales';
import type { JuramentoGame } from '../main';

/** Lo que hace Sela en combate: cadenas, remates, escudo, esquiva, armas legendarias y hechizos */


export function getStats(this: JuramentoGame): { atk: number; mag: number; def: number; spd: number } {
  const w = WEAPONS[this.progress.equippedWeapon] ?? WEAPONS['weapon.cracked_sword'];
  const arm = EQUIPMENT[this.progress.equippedArmor];
  const acc = EQUIPMENT[this.progress.equippedAccessory];
  const isNight = this.isNightTime() || ZONE_META[this.progress.zone].isNight;
  const cr = crecimiento(this.progress.level);
  let atk = 12 + cr.atk + w.atk;
  if (this.progress.equippedWeapon === 'weapon.night_verdict' && isNight) {
    atk = Math.round(atk * 1.2);
  }
  const iceWallBonus = this.iceWallDefTimer > 0 ? 5 : 0;
  return {
    atk,
    mag: 6 + cr.mag + w.mag + (arm?.mag ?? 0) + (acc?.mag ?? 0),
    def: cr.def + (arm?.def ?? 0) + (acc?.def ?? 0) + iceWallBonus,
    spd: 5.4 + (w.spd + (arm?.spd ?? 0) + (acc?.spd ?? 0)) * 0.42,
  };
}

export function deactivateShield(this: JuramentoGame, startCooldown = true): void {
  if (!this.blockActive && this.shieldActiveTimer <= 0) return;
  this.blockActive = false;
  this.escudo.bajar();
  this.shieldActiveTimer = 0;
  if (startCooldown && this.shieldCooldownTimer <= 0) {
    this.shieldCooldownTimer = this.shieldMaxCooldown;
  }
}

export function resetCombatState(this: JuramentoGame, fullReset: boolean): void {
  this.diferidos = [];
  this.caidaMuerte = 0;
  this.derrotaPedida = false;
  this.rig.cancel();
  this.rig.update(0, 0, false);
  this.velSela.set(0, 0);
  this.playerKbVx = 0;
  this.playerKbVz = 0;
  this.dodgeTimer = 0;
  this.attackBuffer = 0;
  this.attackHeld = false;
  this.chargeTime = 0;
  this.hitstopTimer = 0;
  this.shakeTimer = 0;
  this.zoomGolpe = 0;
  if (!fullReset) return;
  this.renacer = 0;
  this.campoAscua = 0;
  this.ascua.apaga();
  this.playerStatuses = [];
  this.playerStatusParticles?.syncStatuses([]);
  this.statusProtection = {};
  this.stoneTimer = 0;
  this.staggerBlock = 0;
  this.staggerImmune = 0;
  this.deactivateShield(false);
  this.shieldCooldownTimer = 0;
  this.shieldPoise = 100;
  this.parryWindowTimer = 0;
  this.blockPulseTimer = 0;
  this.attackCooldown = 0;
  this.dodgeCooldown = 0;
  this.playerRecoilTimer = 0;
  this.invulnTimer = 0;
  this.cadena = '';
  this.comboResetTimer = 0;
  this.vadoRitmo = 0;
  this.vadoRitmoTimer = 0;
  this.hitComboCount = 0;
  this.hitComboTimer = 0;
  this.contraTimer = 0;
  this.arteCd = 0;
  this.perfectDodgeSlowMo = 0;
  this.slowMoDur = ESQUIVA_SLOW_NORMAL.dur;
  this.slowMoMin = ESQUIVA_SLOW_NORMAL.min;
  this.slowMoMesetaFrac = ESQUIVA_SLOW_NORMAL.mesetaFrac;
  this.frostDiscountTimer = 0;
  this.imbuedAttackReady = false;
  this.iceWallDefTimer = 0;
  this.playerFlashTimer = 0;
  this.avisoEscudo = false;
  this.turnoBicho = 0;
  this.enCadena = null;
  this.atacante = undefined;
  this.hud?.updateComboHud(0, 0, 0);
  this.hud?.updateShieldSkillHud(0, this.shieldMaxDuration, 0, this.shieldMaxCooldown, 100);
}

export function triggerBlockParry(this: JuramentoGame): void {
  if (this.screen !== 'playing' || this.dodgeTimer > 0) return;
  if (this.blockActive) {
    // Toggle off cleanly if pressed again while active
    this.deactivateShield(true);
    this.audio.uiSfx('cancel', 0.7);
    return;
  }
  if (this.shieldCooldownTimer > 0) {
    this.audio.uiSfx('cancel', 0.6);
    this.hud.toast(_t('juego.combateSela.escudo_en_enfriamiento_s', { p0: this.shieldCooldownTimer.toFixed(1) }), 1.1);
    return;
  }
  this.blockActive = true;
  this.shieldActiveTimer = this.shieldMaxDuration; // 8.0 s max duration
  this.shieldPoise = 100;
  this.parryWindowTimer = 0.28;
  this.blockPulseTimer = 0.45;
  this.escudo.levantar();
  this.rig.play('parry');
  this.audio.suena('escudo_alzar', { volume: 0.68, rate: 1.15, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('block', { volume: 0.68, rate: 1.15 }));
  this.hud.flashBattleCommand('block');
  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;
  this.vfxParticles.burst(px, 1.05, pz, 0x9ef4ff, 14, { speed: 3.4, upward: 1.8, life: 0.28 });
}

export function getWeaponElementalAdvantage(this: JuramentoGame): {
  element: ElementType;
  status: 'burn' | 'chill' | 'frozen' | 'marked' | 'stagger';
  accentCss: string;
  colorHex: number;
  label: string;
} {
  switch (this.progress.equippedWeapon) {
    case 'weapon.frost_fang':
      return {
        element: 'frost',
        status: 'chill',
        accentCss: '#72e0ee',
        colorHex: 0x72e0ee,
        get label() { return _t('juego.combateSela.escarcha_congela_al_rival_y'); },
      };
    case 'weapon.sun_edge':
      return {
        element: 'fire',
        status: 'burn',
        accentCss: '#ff9442',
        colorHex: 0xff8432,
        get label() { return _t('juego.combateSela.ascua_siguiente_golpe_inflige_quemadura'); },
      };
    case 'weapon.night_verdict':
      return {
        element: 'night',
        status: 'marked',
        accentCss: '#c880ff',
        colorHex: 0xc270ff,
        get label() { return _t('juego.combateSela.penumbra_siguiente_golpe_aplica_marcado'); },
      };
    case 'weapon.quartz_dagger':
    case 'weapon.quartz_estoc':
      return {
        element: 'crystal',
        status: 'stagger',
        accentCss: '#9ef4ff',
        colorHex: 0x9ef4ff,
        get label() { return _t('juego.combateSela.cuarzo_siguiente_golpe_aturde_45'); },
      };
    default:
      return {
        element: 'crystal',
        status: 'chill',
        accentCss: '#8ce8ff',
        colorHex: 0x8ce8ff,
        get label() { return _t('juego.combateSela.astilla_de_cuarzo_ataque_imbuido'); },
      };
  }
}

export function encarar(this: JuramentoGame, max: number): LiveEnemy | null {
  const p = this.playerGroup.position;
  let mejor: LiveEnemy | null = null, best = max;
  for (const e of this.enemies) {
    const d = Math.hypot(e.x - p.x, e.z - p.z) - (e.arch.isBoss ? BOSS_CUERPO[e.phase - 1] : 0.4);
    if (!e.dead && d < best && this.lineaLibre(p.x, p.z, e.x, e.z)) {
      best = d;
      mejor = e;
    }
  }
  if (mejor) {
    const dx = mejor.x - p.x, dz = mejor.z - p.z, d = Math.max(0.01, Math.hypot(dx, dz));
    this.playerFacing.set(dx / d, dz / d);
    if (Math.abs(dx) > 0.15) this.rig.side = dx > 0 ? 1 : -1;
  } else if (Math.abs(this.playerFacing.x) > 0.12) this.rig.side = this.playerFacing.x > 0 ? 1 : -1;
  this.rig.apunta(this.playerFacing.x, this.playerFacing.y);
  return mejor;
}

export function golpeVfx(this: JuramentoGame, fx: Efecto, g: Golpe): void {
  const vert = Math.abs(this.playerFacing.x) < 0.9 ? this.playerFacing.y : 0, v = this.impactVfx, s = this.rig.side;
  const x = this.playerGroup.position.x - s * Math.abs(vert) * 0.3 + s * 0.25, z = this.playerGroup.position.z + 0.12 + vert * 0.75, y = 1.05 + this.rig.altura;
  const wid = this.progress.equippedWeapon, el = elementoDe(wid), prof = WEAPON_VFX_PROFILES[wid] ?? WEAPON_VFX_PROFILES['weapon.cracked_sword'], c = prof.outerHex;
  const ga = GOLPE_ARMA[wid];
  const suelta = (n: number, dx: number, dy: number, f: number, lejos = 1.3) => {
    if (ga) {
      this.vfxParticles.burst(x + s * lejos, y, z + 0.1, prof.outerHex, n, { speed: 4.6, upward: 2.2, life: 0.36, elemento: ga.particula, colorPropio: true });
      if (ga.segunda) this.vfxParticles.burst(x + s * lejos, y + 0.15, z + 0.1, prof.sparkHex, Math.max(4, Math.round(n * 0.55)), { speed: 6.0, upward: 2.8, life: 0.32, elemento: ga.segunda, colorPropio: true });
    } else this.magia.soltar(el, x + s * lejos, y, z + 0.1, n, dx * s, dy, f, 0.55);
  };
  const soltar = (px: number, py: number, pz: number, n: number, dx: number, dy: number, fuerza: number, radio: number, opciones?: { speed?: number; upward?: number; life?: number }) => {
    if (ga) {
      this.vfxParticles.burst(px, py, pz, prof.outerHex, n, { speed: opciones?.speed ?? 3.4, upward: opciones?.upward ?? 2.2, life: opciones?.life ?? 0.38, elemento: ga.particula, colorPropio: true });
      if (ga.segunda) this.vfxParticles.burst(px, py + 0.12, pz, prof.sparkHex, Math.max(4, Math.round(n * 0.5)), { speed: opciones?.speed ?? 4.4, upward: opciones?.upward ?? 2.6, life: opciones?.life ?? 0.34, elemento: ga.segunda, colorPropio: true });
    } else this.magia.soltar(el, px, py, pz, n, dx, dy, fuerza, radio);
  };
  v.elem = NUM_ELEM[el]; // solo lo que dibuja Sela lleva la materia de su arma
  v.configArma(ga ? ga.trazo : 0, prof.outerHex, prof.coreHex);
  if (this.rig.vista && fx !== 'giro') {
    this.golpeFrontal(fx, g, el, c);
    v.configArma(0); v.elem = 0;
    return;
  }
  switch (fx) {
    case 'tajoBaja': v.crescent(x, y, z, s, 1.6, 2.75, -0.62, c); suelta(9, 1.8, -0.4, 1.3); break;
    case 'tajoSube': v.crescent(x, y, z, s, 1.65, -1.25, 1.75, c); suelta(9, 1.2, 1.8, 1.3); break;
    case 'cruz1': v.crescent(x, y, z, s, 1.8, 2.5, -0.8, c); suelta(8, 1.8, -0.6, 1.4); break;
    case 'cruz2': v.crescent(x, y, z, s, 1.95, -1.5, 1.9, c); v.burst(x + s * 1.3, y, z + 0.2, 1.8, c); suelta(14, 1.4, 1.2, 1.9); break;
    case 'reves': v.crescent(x, y, z, s, 2.15, 2.9, -0.7, c, 0.62); suelta(16, 2.4, 0.5, 1.7); v.dust(x, z, s, 2); break;
    case 'alza': v.crescent(x, y + 0.35, z, s, 2.0, -1.5, 2.2, c); v.ring(x + s * 0.6, z, 2.4, c); suelta(16, 0.6, 3.4, 1.5, 1.1); break;
    case 'estocada': v.lance(x + s * 0.1, y - 0.03, z, ...this.rumbo(), 2.9, c); suelta(14, 3.6, 0.1, 1.2, 1.7); break;
    case 'aguijon': v.lance(x + s * 0.1, y + (Math.random() - 0.5) * 0.7, z, ...this.rumbo(), 2.3 + Math.random() * 0.4, c); suelta(5, 3, 0, 1, 1.6); break;
    case 'giro':
      v.crescent(x - s * 0.25, y - 0.1, z, s, 2.35, 3.1, -3.1, c, 0.46);
      v.dust(x, z, s, 2);
      soltar(x, 0.7, z, 14, 0, 0.5, 3, 1.4);
      break;
    case 'mazazo':
    case 'onda': {
      const tip = this.rig.weaponPoint(), k = fx === 'onda' ? 1.35 : 1, tx = this.playerGroup.position.x + tip.x;
      v.crescent(x, 1.1 + this.rig.altura * 0.4, z, s, 2 * k, 2.4, -0.95, c);
      v.burst(tx, 0.25, z + 0.2, 2.4 * k, c);
      v.ring(tx, z, 4.2 * k, c);
      v.shatter(tx, 0.2, z, s, 0, 10, c);
      v.dust(tx, z, s, 4);
      soltar(tx, 0.3, z, fx === 'onda' ? 30 : 16, s * 0.6, 2.2, 2, 0.6, { speed: 3.8, upward: 2.2, life: 0.42 });
      this.magia.marca(tx, z, 2.6 * k, ga ? 'acero' : el);
      this.shakeTimer = Math.max(this.shakeTimer, fx === 'onda' ? 0.3 : 0.16);
      break;
    }
    case 'clavar': {
      const tx = this.playerGroup.position.x + s * 0.75;
      v.burst(tx, 0.4, z + 0.2, 3, c);
      v.ring(tx, z, 5.6, c);
      v.shatter(tx, 0.2, z, s, 0, 16, c);
      v.dust(tx, z, s, 5);
      this.magia.runas(tx, z, 4.4, ga ? 'acero' : el);
      this.shakeTimer = Math.max(this.shakeTimer, 0.36);
      break;
    }
  }
  v.configArma(0);
  v.elem = 0;
  if (g.remate && fx !== 'clavar' && fx !== 'onda') this.shakeTimer = Math.max(this.shakeTimer, 0.18);
  v.dust(this.playerGroup.position.x - s * 0.3, z, -s, 1);
}

export function rumbo(this: JuramentoGame): [number, number] {
  return [this.playerFacing.x, this.playerFacing.y];
}

export function golpeFrontal(this: JuramentoGame, fx: Efecto, g: Golpe, el: ReturnType<typeof elementoDe>, c: number): void {
  const v = this.impactVfx, p = this.playerGroup.position, S = this.rig.vista === 'S', s = S ? 1 : -1, alto = this.rig.altura, f = this.playerFacing;
  const x = p.x + f.x * 0.7, z = p.z + (S ? 0.75 : -0.45), y = (S ? 0.72 : 1.3) + alto, lejos = p.z + f.y * 1.35;
  const wid = this.progress.equippedWeapon, prof = WEAPON_VFX_PROFILES[wid] ?? WEAPON_VFX_PROFILES['weapon.cracked_sword'], ga = GOLPE_ARMA[wid];
  // de la mano derecha a la izquierda: de frente recorre la pantalla de izquierda a derecha por abajo; de espaldas, de derecha a izquierda por arriba
  const [ini, fin] = S ? [3.3, 6.1] : [-0.2, 3.3];
  const arco = (r: number, reves: boolean, chafa = 0.8, dy = 0) => v.crescent(x, y + dy, z, 1, r, reves ? fin : ini, reves ? ini : fin, c, chafa);
  const suelta = (n: number, dy: number, fuerza: number, ancho = 0.8) => {
    if (ga) {
      for (let k = 0; k < 3; k++) {
        this.vfxParticles.burst(x + (k - 1) * ancho, S ? 0.55 : 1.1, p.z + s * (k === 1 ? 1.5 : 1.1), prof.outerHex, Math.ceil(n / 3), { speed: 4.6, upward: dy, life: 0.36, elemento: ga.particula, colorPropio: true });
        if (ga.segunda) this.vfxParticles.burst(x + (k - 1) * ancho, S ? 0.7 : 1.2, p.z + s * (k === 1 ? 1.5 : 1.1), prof.sparkHex, Math.max(2, Math.round(n / 5)), { speed: 5.8, upward: dy, life: 0.32, elemento: ga.segunda, colorPropio: true });
      }
    } else { for (let k = 0; k < 3; k++) this.magia.soltar(el, x + (k - 1) * ancho, S ? 0.55 : 1.1, p.z + s * (k === 1 ? 1.5 : 1.1), Math.ceil(n / 3), (k - 1) * 0.9, dy, fuerza, 0.4); }
  };
  switch (fx) {
    case 'tajoBaja': case 'cruz1': arco(1.7, false); suelta(9, 0.5, 1.3); break;
    case 'tajoSube': arco(1.7, true); suelta(9, 1.8, 1.3); break;
    case 'cruz2': arco(1.95, true); v.burst(x, 0.8, lejos, 1.8, c); suelta(14, 1.4, 1.8); break;
    case 'reves': arco(2.15, true, 0.62); suelta(16, 0.6, 1.7, 1.1); v.dust(x, lejos, 0, 2); break;
    case 'alza': arco(2, true, 1, 0.3); v.ring(x, lejos, 2.4, c); suelta(16, 3.4, 1.5); break;
    case 'estocada': v.lance(p.x + f.x * 0.4, 0.8, p.z + f.y * 0.4, f.x, f.y, 2.6, c); suelta(14, 0.4, 1.4, 0.25); break;
    case 'aguijon': v.lance(p.x + f.x * 0.4 + (Math.random() - 0.5) * 0.7, 0.8, p.z + f.y * 0.4, f.x, f.y, 2.1 + Math.random() * 0.4, c); suelta(5, 0.2, 1, 0.3); break;
    case 'mazazo':
    case 'onda': {
      const k = fx === 'onda' ? 1.35 : 1;
      arco(1.9 * k, false, 1, alto * -0.4);
      v.burst(x, 0.25, lejos, 1.8 * k, c);
      v.ring(x, lejos, 4.2 * k, c);
      v.shatter(x, 0.2, lejos, 1, 0, 10, c);
      for (const d of [-1, 1]) v.dust(x, lejos, d, 2);
      if (ga) {
        this.vfxParticles.burst(x, 0.3, lejos, prof.outerHex, fx === 'onda' ? 30 : 16, { speed: 3.8, upward: 2.2, life: 0.42, elemento: ga.particula, colorPropio: true });
        if (ga.segunda) this.vfxParticles.burst(x, 0.42, lejos, prof.sparkHex, fx === 'onda' ? 15 : 8, { speed: 4.8, upward: 2.6, life: 0.36, elemento: ga.segunda, colorPropio: true });
      } else this.magia.soltar(el, x, 0.3, lejos, fx === 'onda' ? 30 : 16, 0, 2.2, 2, 0.6);
      this.magia.marca(x, lejos, 2.6 * k, ga ? 'acero' : el);
      this.shakeTimer = Math.max(this.shakeTimer, fx === 'onda' ? 0.3 : 0.16);
      break;
    }
    case 'clavar': {
      const zc = p.z + f.y * 0.8;
      v.burst(x, 0.4, zc + 0.2, 2.2, c);
      v.ring(x, zc, 5.6, c);
      v.shatter(x, 0.2, zc, 1, 0, 16, c);
      for (const d of [-1, 1]) v.dust(x, zc, d, 3);
      this.magia.runas(x, zc, 4.4, ga ? 'acero' : el);
      this.shakeTimer = Math.max(this.shakeTimer, 0.36);
      break;
    }
  }
  if (g.remate && fx !== 'clavar' && fx !== 'onda') this.shakeTimer = Math.max(this.shakeTimer, 0.18);
  v.dust(p.x, p.z - s * 0.2, Math.random() < 0.5 ? 1 : -1, 1);
}

export function ejecutar(this: JuramentoGame, g: Golpe, p: Pulso, avisa = true): void {
  const stats = this.getStats(), wid = this.progress.equippedWeapon, leg = LEGENDARIAS[wid];
  const prof = WEAPON_VFX_PROFILES[wid] ?? WEAPON_VFX_PROFILES['weapon.cracked_sword'];
  const imbued = this.imbuedAttackReady && this.frostDiscountTimer > 0, adv = imbued ? this.getWeaponElementalAdvantage() : null;
  if (imbued) this.imbuedAttackReady = false;
  const largo = this.cadena.length || 3, ultimo = g.impactos.length - 1, ga = GOLPE_ARMA[wid];
  this.encarar(4.5);
  // Hoja de Vado: cada golpe seguido acelera el siguiente 4 %, hasta 16 %; se pierde a los 1,5 s sin golpear
  const vado = wid === 'weapon.vado_blade';
  const velVado = vado ? 1 + Math.min(PASIVA_VADO.acumulable, this.vadoRitmo) * PASIVA_VADO.paso : 1;
  this.attackCooldown = this.rig.cutTime(g.accion, velVado);
  this.comboResetTimer = this.rig.total(g.accion, velVado) + 0.55;
  if (vado) {
    this.vadoRitmo = Math.min(PASIVA_VADO.acumulable, this.vadoRitmo + 1);
    this.vadoRitmoTimer = PASIVA_VADO.ventana;
  }
  if (avisa) this.guia.golpe(this.cadena, g, this.comboResetTimer + 0.15);
  this.hud.flashBattleCommand(p === 'd' ? 'attack' : 'charged');
  if (p === 'f') this.triggerHaptic(0.55, 95);
  if (g.remate) this.invulnTimer = Math.max(this.invulnTimer, this.rig.cutTime(g.accion) * 0.8); // el remate no se corta a medias

  this.rig.play(g.accion, (k) => {
    const im = g.impactos[k], fin = k === ultimo, pos = this.playerGroup.position, f = this.playerFacing;
    this.playerKbVx += f.x * im.avance;
    this.playerKbVz += f.y * im.avance;
    this.golpeVfx(im.fx, g);
    const son = SON_ARMA[wid] ?? SON_ARMA['weapon.cracked_sword'];
    this.audio.playSwordSfx(im.fx === 'mazazo' || im.fx === 'onda' || im.fx === 'clavar' ? 'blam' : son.aire[(largo + k) % son.aire.length], { volume: 0.8, rate: son.rate, comboStep: Math.min(4, largo) });
    if (son.brillo && (fin || son.siempre)) this.audio.playSwordSfx(son.brillo, { volume: g.remate && fin ? 0.9 : 0.6, rate: (g.remate && fin ? 0.86 : 1.04) * (son.brillo === 'blam' ? 0.85 : 1) });
    if (fin && (p === 'f' || g.remate)) this.audio.suena('sela_esfuerzo');
    const lejos = im.fx === 'giro' ? 0 : im.fx === 'clavar' ? 0.9 : 1.15;
    this.spawnSlashVfx(pos.x + f.x * lejos, pos.z + f.y * lejos, im.radio, Math.round(stats.atk * im.mult * (imbued ? 1.45 : 1)), adv?.element ?? WEAPONS[wid].element, k === 0 ? adv?.status : undefined, adv?.colorHex ?? prof.outerHex, {
      coreHex: prof.coreHex, sparkHex: prof.sparkHex, particleCount: fin ? 10 : 5, sourceComboStep: Math.min(3, largo), breaksParry: g.rompe, carga: g.carga, remate: fin ? g.remate : undefined,
      ...(ga ? { elementoParticulas: ga.particula, colorParticulas: prof.outerHex, colorPropio: true, segundaParticula: ga.segunda, color2Particulas: prof.sparkHex } : {}),
    });
    if (fin && g.remate) {
      this.magia.remate(elementoDe(wid), pos.x + f.x * 1.3, pos.z + f.y * 1.3, this.rig.side, g.remate);
      this.zoomGolpe = 0.5 + g.remate * 0.25;
      if (g.remate > 1) this.fijaSlowMo(0.46 + g.remate * 0.03, ESQUIVA_SLOW_NORMAL.min);
      this.audio.playSwordSfx('bloom', { volume: 0.7, rate: 0.92 });
    }
    // ola del Filo del Alba con el tajo pesado suelto
    if (wid === 'weapon.sun_edge' && g === COMBOS.f) this.spawnProjectileVfx(pos.x, pos.z, f.x * 11, f.y * 11, 0.75, 1.7, Math.round(stats.atk * 0.9 + stats.mag), 'fire', undefined, 0xff6820, false, false, false, 'ola');
  }, velVado);
}

export function golpea(this: JuramentoGame, p: Pulso): void {
  if (this.staggerBlock > 0 || this.stoneTimer > 0) {
    this.attackBuffer = 0;
    return;
  }
  if (this.attackCooldown > 0) {
    this.attackBuffer = 0.3;
    this.pulso = p;
  }
  if (this.attackCooldown > 0 || this.playerRecoilTimer > 0) return;
  this.attackBuffer = 0;
  if (this.dodgeTimer > 0) {
    // atacar en plena esquiva la convierte en estocada
    this.dodgeTimer = 0;
    this.cadena = '';
    this.ejecutar(FUGAZ, p);
    return;
  }
  if (this.contraTimer > 0) {
    this.contraTimer = 0;
    this.cadena = '';
    this.ejecutar(CONTRA, p);
    return;
  }
  this.cadena = encadena(COMBOS[this.cadena]?.remate ? '' : this.cadena, p);
  this.ejecutar(COMBOS[this.cadena], p);
}

export function performMeleeCombo(this: JuramentoGame): void {
  this.golpea('d');
}

export function performChargedAttack(this: JuramentoGame): void {
  this.golpea('f');
}
