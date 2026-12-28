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
import { aguante, crecimiento } from '../systems/nivel';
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

/** Limpia golpes diferidos, animacion en curso y (en reinicio/gameover) todo estado transitorio de combate */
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

/** Encara al enemigo mas cercano dentro de `max` metros y devuelve cual es. */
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

/** Dibuja el golpe: forma segun la animacion y el arma (cada una tiene su estela y sus particulas lisas). */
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

/** Direccion del golpe como par [x, z] */
export function rumbo(this: JuramentoGame): [number, number] {
  return [this.playerFacing.x, this.playerFacing.y];
}

/** Los mismos golpes hacia la camara (S) o hacia el fondo (N): el barrido cruza por delante de Sela en vez de ir a un lado */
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
      if (g.remate > 1) this.perfectDodgeSlowMo = 0.46 + g.remate * 0.03;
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

/** Habilidad del arma (L): especiales propios de las seis armas y arte de las tres legendarias. 2 tramos de ATB las legendarias, 1 las demas. */
export function arteLegendario(this: JuramentoGame): void {
  if (this.staggerBlock > 0 || this.stoneTimer > 0) return;
  if (this.attackCooldown > 0 || this.arteCd > 0 || this.playerRecoilTimer > 0) return;
  const wid = this.progress.equippedWeapon, leg = LEGENDARIAS[wid], def = ESPECIALES[wid], coste = leg ? 2 : 1;
  if (this.progress.atb < coste) {
    this.hud.toast(_t('juego.combateSela.hacen_falta_tramos_de_atb', { p0: def.nombre, p1: coste }), 1.3);
    return;
  }
  const nivel = this.progress.level;
  const dm = multDanoEspecial(nivel), alc = multAlcanceEspecial(nivel), grande = escalaFinalEspecial(nivel);
  const recarga = recargaEspecial(nivel);
  const token: { hecha: boolean } | undefined = recarga > 0 ? { hecha: false } : undefined;
  const acerto = () => {
    if (!token || token.hecha || recarga <= 0) return;
    token.hecha = true;
    this.progress.atb = Math.min(this.maxAtb, this.progress.atb + recarga);
  };
  this.progress.atb -= coste;
  this.arteCd = 1.2;
  this.dodgeTimer = 0;
  this.cadena = '';
  const el = elementoDe(wid), st = this.getStats(), prof = WEAPON_VFX_PROFILES[wid] ?? WEAPON_VFX_PROFILES['weapon.cracked_sword'], pos = this.playerGroup.position, presa = this.encarar(11), f = this.playerFacing.clone();
  const g: Golpe = { nombre: def.nombre, accion: 'arte', carga: 0, impactos: [], remate: 3 };
  this.attackCooldown = this.rig.cutTime('arte');
  this.guia.golpe('', g, 1.6);
  this.invulnTimer = Math.max(this.invulnTimer, 0.75);
  this.zoomGolpe = 0.8;
  this.impactVfx.configArma(0);
  if (leg) this.magia.runas(pos.x, pos.z, 3.4 * alc, el, 1.2);
  else if (def.tipo !== 'legendario') this.magia.avisoEspecial(def.tipo, pos.x, pos.z, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex);
  this.audio.playSwordSfx('bloom', { volume: 0.8, rate: 0.8 });
  const baseD = danoBaseEspecial(st.atk, st.mag);
  const zona = (x: number, z: number, r: number, mult: number, status?: ActiveVfx['appliesStatus'], remate?: number) =>
    this.spawnSlashVfx(x, z, r, Math.round((st.atk + st.mag * 0.6) * mult * dm), WEAPONS[wid].element, status, prof.outerHex, { coreHex: prof.coreHex, sparkHex: prof.sparkHex, particleCount: 4, breaksParry: true, carga: 0, remate, recargaAtb: token });
  const empujaSela = (dx: number, dz: number) => {
    const p0 = this.playerGroup.position, b = this.currentZone?.bounds;
    let tx = p0.x + dx, tz = p0.z + dz;
    if (b) { tx = Math.max(b.minX + 0.45, Math.min(b.maxX - 0.45, tx)); tz = Math.max(b.minZ + 0.45, Math.min(b.maxZ - 0.45, tz)); }
    if (!this.lineaLibre(p0.x, p0.z, tx, tz, true)) return;
    const [rx, rz] = empujarDeColisionadores(this.currentZone, tx, tz, 0.45);
    if (Math.hypot(rx - tx, rz - tz) > 0.25) return;
    p0.x = rx; p0.z = rz;
  };
  this.rig.play('arte', () => {
    const x0 = pos.x, z0 = pos.z;
    const hojasReducidas = efectosReducidos() && (def.tipo === 'corriente' || def.tipo === 'marea' || def.tipo === 'derrumbe');
    if (!hojasReducidas) this.shakeTimer = Math.max(this.shakeTimer, 0.24);
    if (wid === 'weapon.sun_edge') {
      this.magia.soltar(el, x0, 1.8, z0 + 0.1, 40, 0, 1.6, 2.6, 0.5);
      this.impactVfx.ring(x0, z0, 5 * alc, prof.outerHex);
      for (let i = 0; i < 6; i++) this.diferidos.push({ t: i * 0.11, f: () => {
        const big = i === 5 ? grande : 1, d = (1.5 + i * 1.35) * alc, x = x0 + f.x * d, z = z0 + f.y * d;
        this.magia.columna(x, z, (2.8 + i * 0.34) * (i === 5 ? big : 1), 0, i % 2 === 0);
        this.magia.soltar('fuego', x, 0.5, z, 14, 0, 2.4, 2, 0.6);
        this.audio.playSwordSfx('fire', { volume: 0.6, rate: 0.85 + i * 0.05 });
        this.shakeTimer = Math.max(this.shakeTimer, 0.14);
        zona(x, z, 1.7 * alc * big, 1.15, 'burn');
      } });
    } else if (wid === 'weapon.frost_fang') {
      this.magia.soltar(el, x0, 1.8, z0 + 0.1, 40, 0, 1.6, 2.6, 0.5);
      this.impactVfx.ring(x0, z0, 5 * alc, prof.outerHex);
      for (let i = 0; i < 6; i++) this.diferidos.push({ t: i * 0.07, f: () => {
        const big = i === 5 ? grande : 1, d = 1.2 + i * 1.05, ancho = (0.4 + i * 0.32) * alc, x = x0 + f.x * d, z = z0 + f.y * d;
        for (let k = -2; k <= 2; k++) this.magia.pico(x - f.y * k * ancho * 0.6 + (Math.random() - 0.5) * 0.3, z + f.x * k * ancho * 0.6, (1.1 + i * 0.28 + Math.random() * 0.7 - Math.abs(k) * 0.16) * (i === 5 ? big : 1), f.x + k * 0.1, 'escarcha', 0, 1.5 - i * 0.07);
        this.magia.soltar('escarcha', x, 0.6, z, 9, f.x, 1.2, 1.8, ancho);
        this.magia.marca(x, z, (1.6 + (0.4 + i * 0.32) * 2) * alc * big, 'escarcha');
        this.audio.playSwordSfx('frost', { volume: 0.5, rate: 0.9 + i * 0.06 });
        zona(x, z, (1.2 + 0.4 + i * 0.32) * alc * big, i === 5 ? 1.6 : 0.8, i === 3 ? 'frozen' : undefined);
      } });
    } else if (wid === 'weapon.night_verdict') {
      this.magia.soltar(el, x0, 1.8, z0 + 0.1, 40, 0, 1.6, 2.6, 0.5);
      this.impactVfx.ring(x0, z0, 5 * alc, prof.outerHex);
      // desaparece, cruza al rival y los cortes caen cuando ya esta al otro lado (sin atravesar muros ni colisionadores)
      const salto = presa ? Math.hypot(presa.x - x0, presa.z - z0) + (presa.arch.isBoss ? BOSS_CUERPO[presa.phase - 1] : 0.5) + 1.4 : 5.5, cx = presa?.x ?? x0 + f.x * 2.8, cz = presa?.z ?? z0 + f.y * 2.8;
      const pasos = Math.max(4, Math.ceil(salto / 0.45));
      let px = x0, pz = z0;
      for (let i = 1; i <= pasos; i++) {
        const tx = px + (f.x * salto) / pasos, tz = pz + (f.y * salto) / pasos;
        if (!this.lineaLibre(px, pz, tx, tz, true)) break;
        const [rx, rz] = empujarDeColisionadores(this.currentZone, tx, tz, 0.45);
        if (Math.hypot(rx - tx, rz - tz) > 0.28) {
          px = rx;
          pz = rz;
          break;
        }
        px = rx;
        pz = rz;
        if (i % Math.max(1, Math.floor(pasos / 4)) === 0) {
          pos.set(px, pos.y, pz);
          this.spawnDashAfterimage();
          this.magia.soltar('noche', pos.x, 1, pos.z, 10, 0, 0.6, 1.4, 0.5);
        }
      }
      pos.set(px, pos.y, pz);
      this.magia.runas(cx, cz, 5.4 * alc, 'noche', 1.5);
      const h = presa?.talla ?? 1.8;
      for (let i = 0; i < 6; i++) this.diferidos.push({ t: 0.3 + i * 0.085, f: () => {
        const big = i === 5 ? grande : 1, x = presa && !presa.dead ? presa.x : cx, z = presa && !presa.dead ? presa.z : cz, a = [0.5, -0.6, 1.2, -1.1, 0.12, 2.4][i];
        this.magia.corte(x, Math.min(2.4, h * 0.42) + (Math.random() - 0.5) * 0.5, z, (3.6 + h * 0.6) * alc * (i === 5 ? big : 1), a, 'noche');
        this.magia.soltar('noche', x, h * 0.4, z + 0.2, 9, Math.cos(a) * 2, Math.sin(a) * 2, 1.6, 0.4);
        this.audio.playSwordSfx('swish', { volume: 0.7, rate: 0.95 + i * 0.07 });
        zona(x, z, 1.8 * alc * big, i === 5 ? 2 : 0.7, i === 5 ? 'marked' : undefined);
      } });
    } else if (def.tipo === 'ultimoFilo') {
      const ratio = multUltimoFilo(this.progress.hp, this.progress.maxHp, def);
      const dmg = Math.round(baseD * ratio * dm);
      const r = (def.radio ?? 2.6) * alc * grande, cx = x0 + f.x * (def.centro ?? 2) * alc, cz = z0 + f.y * (def.centro ?? 2) * alc;
      const rojo = Math.min(1, Math.max(0, 1 - this.progress.hp / Math.max(1, this.progress.maxHp)) / 0.9);
      this.magia.golpeEspecial('ultimoFilo', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { radio: r * 1.15, rojo });
      this.magia.restoEspecial('ultimoFilo', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { radio: r * 1.15, espera: 0.6 });
      this.audio.playSwordSfx('swoosh', { volume: 0.95, rate: SON_ARMA[wid].rate });
      this.audio.playSwordSfx('blam', { volume: 0.85, rate: 0.92 });
      this.spawnSlashVfx(cx, cz, r, dmg, WEAPONS[wid].element, undefined, prof.outerHex, {
        coreHex: prof.coreHex, sparkHex: prof.sparkHex, particleCount: 0, breaksParry: true, carga: 0, noCombo: true, recargaAtb: token, sinVfx: true,
      });
      this.zoomGolpe = Math.max(this.zoomGolpe, 0.9);
    } else if (def.tipo === 'corriente') {
      const total = Math.round(baseD * def.mult * dm), partes = reparteDano(total, def.golpes ?? 5), pasos = def.golpes ?? 5;
      const paso = (def.avance ?? 5) / pasos;
      const rCorr = (def.radio ?? 2.8) * alc * grande;
      this.magia.golpeEspecial('corriente', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: 6.4, ancho: 3.4, radio: rCorr });
      this.magia.restoEspecial('corriente', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: 6.4, ancho: 3.4, radio: rCorr, espera: 0.72 });
      for (let i = 0; i < pasos; i++) this.diferidos.push({ t: i * 0.085, f: () => {
        const big = i === pasos - 1 ? grande : 1;
        const p0 = this.playerGroup.position, sx = p0.x + f.x * 0.35, sz = p0.z + f.y * 0.35, r = (def.radio ?? 2.8) * alc * big;
        this.spawnSlashVfx(sx, sz, r, partes[i], WEAPONS[wid].element, undefined, prof.outerHex, {
          coreHex: prof.coreHex, sparkHex: prof.sparkHex, particleCount: 0, breaksParry: true, carga: 0, noCombo: true, recargaAtb: token, sinVfx: true,
        });
        this.magia.tajoCorriente(sx, sz, f.x, f.y, prof.outerHex, i, pasos);
        this.audio.playSwordSfx('swoosh', { volume: 0.78, rate: SON_ARMA[wid].rate * (0.94 + i * 0.03) });
        empujaSela(f.x * paso, f.y * paso);
      } });
    } else if (def.tipo === 'facetas') {
      let objetivo: LiveEnemy | null = null, best = Infinity;
      const maxBusca = (def.buscaRival ?? 6) * alc;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - x0, e.z - z0);
        if (d <= maxBusca && d < best) { best = d; objetivo = e; }
      }
      let dirX = f.x, dirZ = f.y, trasOk = false;
      if (objetivo) {
        const dx = objetivo.x - x0, dz = objetivo.z - z0, dist = Math.max(0.01, Math.hypot(dx, dz)), ux = dx / dist, uz = dz / dist;
        dirX = ux; dirZ = uz;
        const cuerpo = objetivo.arch.isBoss ? BOSS_CUERPO[objetivo.phase - 1] : 0.5;
        const tx = objetivo.x + ux * (cuerpo + (def.trasRival ?? 0.75)), tz = objetivo.z + uz * (cuerpo + (def.trasRival ?? 0.75));
        const b = this.currentZone?.bounds;
        const dentro = !b || (tx >= b.minX + 0.45 && tx <= b.maxX - 0.45 && tz >= b.minZ + 0.45 && tz <= b.maxZ - 0.45);
        if (dentro && this.lineaLibre(tx, tz, tx, tz, true) && this.lineaLibre(x0, z0, tx, tz, true)) {
          const [rx, rz] = empujarDeColisionadores(this.currentZone, tx, tz, 0.45);
          if (Math.hypot(rx - tx, rz - tz) <= 0.22) {
            trasOk = true;
            // el salto se aplica en el siguiente cuadro, antes de la marcha, para que no lo pise el movimiento
            this.diferidos.push({ t: 0, f: () => {
              pos.set(rx, pos.y, rz);
              this.playerFacing.set(-ux, -uz);
              this.rig.face(-ux, -uz);
              this.rig.apunta(-ux, -uz);
              this.spawnDashAfterimage();
              this.vfxParticles.burst(rx, 1.0, rz, prof.outerHex, 16, { speed: 4.2, upward: 2.0, life: 0.36, elemento: 'cuarzo', colorPropio: true });
            } });
          }
        }
        // sin sitio detras: ataca desde donde esta, mirando al rival
        if (!trasOk) { this.playerFacing.set(ux, uz); this.rig.face(ux, uz); this.rig.apunta(ux, uz); }
      }
      const total = Math.round(baseD * def.mult * dm), partes = reparteDano(total, def.golpes ?? 8), pasos = def.golpes ?? 8;
      const ult = { x: objetivo?.x ?? x0, z: objetivo?.z ?? z0 };
      const radioFac = (def.radio ?? 1.5) * alc * grande;
      const centroX = objetivo ? objetivo.x : x0 + dirX * 2.38, centroZ = objetivo ? objetivo.z : z0 + dirZ * 2.38;
      this.magia.golpeEspecial('facetas', centroX, centroZ, dirX, dirZ, prof.outerHex, prof.coreHex, prof.sparkHex, { tamano: radioFac * 2.1, radio: radioFac, espera: 0.10, dur: 0.52 });
      this.magia.restoEspecial('facetas', centroX, centroZ, dirX, dirZ, prof.outerHex, prof.coreHex, prof.sparkHex, { tamano: radioFac * 2.1, radio: radioFac, espera: 0.62, dur: 0.55 });
      for (let i = 0; i < pasos; i++) this.diferidos.push({ t: 0.12 + i * 0.06, f: () => {
        const big = i === pasos - 1 ? grande : 1, r = (def.radio ?? 1.5) * alc * big;
        let x: number, z: number;
        if (objetivo && trasOk && !objetivo.dead) { x = objetivo.x; z = objetivo.z; ult.x = x; ult.z = z; }
        else if (objetivo && trasOk) { x = ult.x; z = ult.z; }
        else { x = x0 + dirX * (1.6 + i * 0.2); z = z0 + dirZ * (1.6 + i * 0.2); }
        this.spawnSlashVfx(x, z, r, partes[i], WEAPONS[wid].element, undefined, prof.outerHex, {
          coreHex: prof.coreHex, sparkHex: prof.sparkHex, particleCount: 0, breaksParry: true, carga: 0, noCombo: true, recargaAtb: token, sinVfx: true,
        });
        this.audio.playSwordSfx('swish', { volume: 0.7, rate: SON_ARMA[wid].rate + i * 0.02 });
        if (i === pasos - 1) this.audio.playSwordSfx('crystal', { volume: 0.82, rate: 1.06 });
      } });
    } else if (def.tipo === 'marea') {
      const total = Math.round(baseD * def.mult * dm), vel = def.velocidad ?? 10, life = ((def.alcance ?? 8) * alc * grande) / vel, r = (def.radio ?? 2.6) * alc * grande;
      this.magia.golpeEspecial('marea', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: (def.alcance ?? 8) * alc * grande, ancho: r * 2, radio: r, dur: life });
      this.magia.restoEspecial('marea', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: (def.alcance ?? 8) * alc * grande, ancho: r * 2, radio: r, espera: life });
      this.spawnProjectileVfx(x0, z0, f.x * vel, f.y * vel, life, r, total, WEAPONS[wid].element, def.estado?.id, prof.outerHex, false, true, false, 'ola', {
        statusDuration: def.estado?.duracion, noCombo: true, recargaAtb: token, elementoParticulas: 'cuarzo', colorPropio: true, sinVfx: true,
      });
      this.audio.playSwordSfx('swoosh', { volume: 0.88, rate: SON_ARMA[wid].rate });
      this.audio.playSwordSfx('swish', { volume: 0.6, rate: SON_ARMA[wid].rate * 1.04 });
    } else if (def.tipo === 'derrumbe') {
      const total = Math.round(baseD * def.mult * dm), len = (def.alcance ?? 7) * alc * grande, half = (def.anchura ?? 1.1) * alc * grande;
      this.magia.golpeEspecial('derrumbe', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: len, ancho: half * 2 });
      this.magia.restoEspecial('derrumbe', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: len, ancho: half * 2, espera: 0.55 });
      this.audio.playSwordSfx('swoosh', { volume: 0.92, rate: SON_ARMA[wid].rate });
      this.audio.playSwordSfx('blam', { volume: 0.96, rate: 0.8 });
      for (const e of this.enemies) {
        if (e.dead) continue;
        const ex = e.x - x0, ez = e.z - z0, along = ex * f.x + ez * f.y;
        const cuerpo = e.arch.isBoss ? BOSS_CUERPO[e.phase - 1] : 0.55;
        if (along < -cuerpo || along > len + cuerpo) continue;
        const perp = Math.abs(ex * (-f.y) + ez * f.x);
        if (perp > half + cuerpo) continue;
        if (!this.lineaLibre(x0, z0, e.x, e.z)) continue;
        const inv = Boolean(e.invulnerable);
        this.damageEnemy(e, total, WEAPONS[wid].element, undefined, false, {
          breaksParry: true, carga: 0, poiseMult: def.posturaMult ?? 3, noCombo: true, sinImpacto: true,
        });
        if (!inv) acerto();
      }
    } else if (def.tipo === 'aguja') {
      const total = Math.round(baseD * def.mult * dm), len = (def.alcance ?? 9) * alc * grande, vel = def.velocidad ?? 18, life = len / vel, r = (def.anchura ?? 0.9) * alc * grande;
      this.magia.golpeEspecial('aguja', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: len, ancho: r * 2, radio: r, dur: 0.55 });
      this.magia.restoEspecial('aguja', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: len, ancho: r * 2, radio: r, espera: 0.55, dur: 1.45 });
      this.spawnProjectileVfx(x0, z0, f.x * vel, f.y * vel, life, r, total, WEAPONS[wid].element, undefined, prof.outerHex, false, true, false, 'esquirla', {
        noCombo: true, recargaAtb: token, elementoParticulas: 'oro', colorPropio: true, sinVfx: true,
      });
      this.audio.playSwordSfx('swish', { volume: 0.85, rate: SON_ARMA[wid].rate });
      this.audio.playSwordSfx('crystal', { volume: 0.8, rate: 1.08 });
    }
  });
}

/** Las legendarias acumulan su estado golpe a golpe; el remate lo hace estallar. Devuelve el multiplicador del golpe. */
export function estallaEstado(this: JuramentoGame, enemy: LiveEnemy, remate?: number): number {
  const leg = LEGENDARIAS[this.progress.equippedWeapon];
  if (!remate || !leg) return 1;
  const prendido = hasStatus(enemy.statuses, leg.estado) || (leg.estado === 'chill' && hasStatus(enemy.statuses, 'frozen'));
  if (!prendido) return 1;
  enemy.statuses = enemy.statuses.filter((s) => s.type !== leg.estado && (leg.estado !== 'chill' || s.type !== 'frozen'));
  enemy.cargaArma = 0;
  const alto = enemy.rig ? enemy.talla : 1.8;
  this.spawnWorldFloatingText(enemy.x, Math.min(4.2, alto + 0.7), enemy.z, leg.remate, 'guard-break');
  this.magia.remate(leg.elemento, enemy.x, enemy.z + 0.15, this.rig.side, remate);
  this.magia.soltar(leg.elemento, enemy.x, alto * 0.45, enemy.z + 0.25, 44, 0, 1.6, 3.4, alto * 0.3);
  this.audio.suena('remate_legendario', { volume: 0.9, rate: 0.8, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('crit', { rate: 0.8, volume: 0.9 }));
  this.zoomGolpe = 1;
  if (leg.elemento === 'noche') {
    const cura = this.curarSela(Math.round(this.progress.maxHp * 0.05 * remate));
    this.spawnWorldFloatingText(this.playerGroup.position.x, 2.2, this.playerGroup.position.z, `+${cura}`, 'cura');
  }
  return 1.35 + remate * 0.2;
}
export function cargaEstado(this: JuramentoGame, enemy: LiveEnemy, carga: number, remate?: number): void {
  const leg = LEGENDARIAS[this.progress.equippedWeapon];
  if (!leg || enemy.dead || hasStatus(enemy.statuses, leg.estado) || hasStatus(enemy.statuses, 'frozen')) return;
  enemy.cargaArma = (enemy.cargaArma ?? 0) + carga * (remate ? 1.5 : 1);
  if (enemy.cargaArma < 100) return;
  enemy.cargaArma = 0;
  applyStatus(enemy.statuses, leg.estado, leg.dura);
  enemy.statusParticles?.syncStatuses(enemy.statuses);
  enemy.statusParticles?.triggerTickBurst(leg.estado, 10);
  const alto = enemy.rig ? enemy.talla : 1.8;
  this.magia.estado(leg.elemento, enemy.x, enemy.z, alto);
  this.spawnWorldFloatingText(enemy.x, Math.min(4, alto + 0.5), enemy.z, leg.aviso, 'weak');
  this.audio.playSwordSfx(WEAPON_VFX_PROFILES[this.progress.equippedWeapon].sfxKind, { volume: 0.9, rate: 0.8 });
}

export function updateArma(this: JuramentoGame, dt: number, rawDt: number): void {
  const wid = this.progress.equippedWeapon, leg = LEGENDARIAS[wid], el = elementoDe(wid), p = this.playerGroup.position, act = this.rig.busy;
  if (this.colorGuia !== (leg?.color ?? 0xf0c258)) {
    this.colorGuia = leg?.color ?? 0xf0c258;
    this.guia.color(this.colorGuia);
  }
  if (this.contraTimer > 0) this.contraTimer -= rawDt;
  if (this.arteCd > 0) this.arteCd -= dt;
  if (wid !== 'weapon.vado_blade' || this.vadoRitmoTimer <= 0) { this.vadoRitmo = 0; this.vadoRitmoTimer = 0; }
  else { this.vadoRitmoTimer -= dt; if (this.vadoRitmoTimer <= 0) this.vadoRitmo = 0; }
  this.zoomGolpe = Math.max(0, this.zoomGolpe - rawDt * 2.1);
  for (const d of [...this.diferidos]) {
    d.t -= dt;
    if (d.t > 0) continue;
    this.diferidos.splice(this.diferidos.indexOf(d), 1);
    d.f();
  }
  this.magia.filo(el, dt, (u) => this.rig.weaponPoint(u), p.x, p.z, Boolean(act && act !== 'dash' && act !== 'hurt' && act !== 'encaja' && (act !== 'arte' || leg)));
  this.magia.update(dt);
  this.guia.update(rawDt);
  this.botonArte.carga(this.progress.atb >= (leg ? 2 : 1));
  const jefe = this.getActiveBoss();
  this.guia.medidor(leg ? { fuego: _t('juego.medidor_ascua'), escarcha: _t('juego.medidor_escarcha'), noche: _t('juego.medidor_deuda'), cuarzo: '', acero: '' }[leg.elemento] : '', leg && jefe ? (hasStatus(jefe.statuses, leg.estado) || (leg.estado === 'chill' && hasStatus(jefe.statuses, 'frozen')) ? 100 : jefe.cargaArma ?? 0) : -1);
}

export function triggerPerfectDodge(this: JuramentoGame, attacker?: LiveEnemy): void {
  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;
  const adv = this.getWeaponElementalAdvantage();

  // Smooth temporal slow-down (0.68s total: 0.26s deep slow-mo + 0.42s smooth recovery)
  this.perfectDodgeSlowMo = 0.68;
  this.progress.atb = Math.min(this.maxAtb, this.progress.atb + 0.75);
  this.frostDiscountTimer = 6.0;
  this.imbuedAttackReady = true;

  // Crystalline audio + tactile feedback
  this.audio.suena('esquiva_perfecta', { volume: 0.92, rate: 1.38, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('crit', { rate: 1.38, volume: 0.92 }));
  this.audio.suena('barra_llena', { volume: 0.74, rate: 1.28, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('atb_full', { rate: 1.28, volume: 0.74 }));
  this.triggerHaptic(0.68, 95);

  // Clear visual feedback: crystal flash on Sela + expanding shockwave + elemental sparks
  this.playerFlashTimer = 0.24;
  this.playerFlashColor = adv.colorHex;
  this.vfxParticles.ringBurst(px, 0.55, pz, 3.2, adv.colorHex, 30, { elemento: elementoDeTipo(adv.element) });
  this.vfxParticles.burst(px, 1.15, pz, 0xffffff, 18, {
    speed: 6.4,
    upward: 2.8,
    gravity: 2.2,
    life: 0.42,
    spread: 0.4,
  });
  this.vfxParticles.flash(px, 1.65, pz, adv.colorHex, 42, 0.3);

  if (this.progress.equippedWeapon === 'weapon.frost_fang' && attacker && !attacker.dead) {
    applyStatus(attacker.statuses, 'frozen', 3.5);
    attacker.statusParticles?.triggerTickBurst('frozen', 8);
  }

  this.hud.showPerfectDodgeBanner(`${adv.label} (+0.75 ATB)`, adv.accentCss, 1.85);
}

export function performDodge(this: JuramentoGame): void {
  if (this.dodgeCooldown > 0 || this.dodgeTimer > 0) return;
  if (this.staggerBlock > 0 || this.stoneTimer > 0) return;
  // Upgraded Dash: longer distance (~5.3m), faster burst, afterimages & speed streaks!
  this.dodgeTimer = 0.28;
  this.dodgeCooldown = 0.56;
  this.invulnTimer = 0.36;
  this.dashTrailAccum = 0;
  this.dodgeDir.copy(this.playerFacing).normalize();
  this.rig.face(this.dodgeDir.x, this.dodgeDir.y);
  this.rig.play('dash');
  this.impactVfx.dust(this.playerGroup.position.x, this.playerGroup.position.z, -this.rig.side, 4);
  this.audio.suena('esquiva', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('dodge'));
  this.hud.flashBattleCommand('dodge');
  this.spawnDashAfterimage();

  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;
  if (hasStatus(this.playerStatuses, 'bleed')) {
    const sangrado = this.progress.maxHp * 0.02;
    this.progress.hp = Math.max(1, this.progress.hp - sangrado);
    this.spawnWorldFloatingText(px, 1.75, pz, `-${Math.max(1, Math.round(sangrado))}`, 'player-hit');
    this.playerStatusParticles.triggerTickBurst('bleed', 6);
    this.hud.pulsePlayerStatus('bleed');
  }
  this.vfxParticles.burst(px, 0.85, pz, 0x9ef4ff, 18, {
    speed: 5.8,
    upward: 1.5,
    gravity: 2.0,
    life: 0.34,
    spread: 0.45,
  });
  this.vfxParticles.flash(px, 1.2, pz, 0x8ef4ff, 20, 0.16);

  // Check Perfect Dodge: enemy/boss telegraphing nearby OR incoming enemy projectile about to hit!
  const attacker = this.enemies.find((e) => {
    if (e.dead || e.telegraph <= 0) return false;
    const dist = Math.hypot(e.x - px, e.z - pz);
    const triggerRange = e.arch.isBoss ? Math.max(e.arch.attackRange * BOSS_ALCANCE[e.phase - 1] + 2.4, 6.2) : e.arch.attackRange + 2.1;
    return dist <= triggerRange;
  });
  const incomingProj = this.vfxList.some(
    (v) => v.fromEnemy && Math.hypot(v.mesh.position.x - px, v.mesh.position.z - pz) <= v.radius + 2.3
  );
  if (attacker || incomingProj) {
    this.triggerPerfectDodge(attacker);
  }
}

/** Cambia de equipo sin parar la pelea: arma, habilidades y carga */
export function cambiaDeEquipo(this: JuramentoGame, paso: number): void {
  if (this.screen !== 'playing' || !cambiaEquipo(this.progress, this.progress.equipoActivo + paso)) return;
  alCambiarArma(this);
  this.lastAtbSegment = Math.floor(this.progress.atb);
  this.applyEquippedArmorSprite();
  playerEconomy.notifyEquipmentChanged('weapon', this.progress.equippedWeapon);
  const p = this.playerGroup.position, c = parseInt(colorArma(this.progress.equippedWeapon).slice(1), 16);
  this.vfxParticles.ringBurst(p.x, 0.6, p.z, 1.8, c, 22);
  this.vfxParticles.flash(p.x, 1.3, p.z, c, 26, 0.28);
  this.audio.uiSfx('confirm');
  this.triggerHaptic(0.3, 45);
}

export function castSpellSlot(this: JuramentoGame, slotIndex: number): void {
  if (this.screen !== 'playing') return;
  if (this.stoneTimer > 0 || this.staggerBlock > 0) return;
  if (hasStatus(this.playerStatuses, 'silence')) {
    this.audio.uiSfx('cancel');
    this.hud.toast(_t('juego.combateSela.silencio_no_puedes_lanzar_hechizos'), 1.6);
    return;
  }
  const spellId = this.progress.equippedSpells[slotIndex] ?? null;
  const wid = this.progress.equippedWeapon;
  if (!spellId || !SPELLS[spellId] || !abiertosDe(wid, this.progress.level).includes(spellId)) {
    this.hud.aro.falta(slotIndex, 0, 0);
    this.audio.uiSfx('cancel');
    return;
  }
  const sp = SPELLS[spellId];
  const discount = this.frostDiscountTimer > 0 ? 1.0 : 0;
  const effCost = Math.max(0.5, sp.atbCost - discount);

  if (this.progress.atb < effCost) {
    this.hud.aro.falta(slotIndex, effCost, this.progress.atb);
    this.audio.uiSfx('cancel');
    return;
  }

  this.rig.play('cast');
  this.hud.flashBattleCommand(`spell${slotIndex}` as 'spell0' | 'spell1' | 'spell2' | 'spell3');

  this.progress.atb = Math.max(0, this.progress.atb - effCost);
  alLanzar(this);
  if (discount > 0) this.frostDiscountTimer = 0;

  const stats = this.getStats();
  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;
  const hexColor = new THREE.Color(sp.color).getHex();
  const scaledEffect = calculateAbilityEffect(
    {
      tier: sp.tier as ProgressionTier,
      basePower: sp.power,
      weightMag: sp.weightMag,
      weightAtk: sp.weightAtk,
    },
    stats.mag,
    stats.atk,
    false
  );

  if (spellId === 'mend') {
    const heal = this.curarSela(Math.round(Math.max(30, scaledEffect) * aguante(this.progress.level)));
    this.spawnWorldFloatingText(px, 2.2, pz, `+${heal}`, 'cura');
    this.playerStatuses = this.playerStatuses.filter((s) => s.type !== 'burn' && s.type !== 'chill');
    this.audio.suena('curacion', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('heal'));
    this.spawnRingVfx(px, pz, 2.2, 0, 'crystal', undefined, hexColor);
    this.hud.toast(_t('juego.combateSela.costura_de_luz_pv_limpia', { p0: heal }), 1.7);
    return;
  }

  if (spellId === 'night_veil') {
    applyStatus(this.playerStatuses, 'haste', 8.0);
    this.audio.suena('hechizo_noche', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('spell'));
    this.spawnRingVfx(px, pz, 2.2, 0, 'night', undefined, hexColor);
    this.hud.toast(_t('juego.combateSela.velo_nocturno_prisa_activa_8'), 1.6);
    return;
  }

  const idHechizo = sp.element === 'fire' ? 'hechizo_fuego' : sp.element === 'frost' ? 'hechizo_hielo' : sp.element === 'lightning' ? 'hechizo_rayo' : sp.element === 'night' ? 'hechizo_noche' : 'hechizo';
  this.audio.suena(idHechizo, { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('spell'));
  this.triggerHaptic(0.4, 70);

  if (spellId === 'ice_wall') {
    this.iceWallDefTimer = 8.0;
    this.hud.toast(_t('juego.combateSela.muro_de_glaciar_def_5'), 1.8);
    this.spawnRingVfx(px, pz, sp.radius, scaledEffect, sp.element, 'frozen', hexColor, false, true);
    return;
  }

  if (sp.deliveryType === 'chain') {
    // Storm Lash: chains to up to 2 nearest enemies within range!
    const maxTargets = sp.chainTargets ?? 2;
    const targets = this.enemies
      .filter((e) => !e.dead && Math.hypot(e.x - px, e.z - pz) <= sp.range + 1.5 && this.lineaLibre(px, pz, e.x, e.z))
      .sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz))
      .slice(0, maxTargets);
    if (targets.length > 0) {
      for (const t of targets) {
        this.vfxParticles.ringBurst(t.x, 1.0, t.z, 2.0, hexColor, 18);
        this.vfxParticles.flash(t.x, 1.4, t.z, hexColor, 26, 0.25);
        this.damageEnemy(t, scaledEffect, sp.element, sp.appliesStatus === 'haste' ? undefined : sp.appliesStatus, false, {
          breaksParry: true,
        });
      }
      return;
    }
    // Fallback projectile if no enemies in chain range
    this.spawnProjectileVfx(
      px,
      pz,
      this.playerFacing.x * 14,
      this.playerFacing.y * 14,
      sp.range / 14,
      sp.radius,
      scaledEffect,
      sp.element,
      sp.appliesStatus === 'haste' ? undefined : sp.appliesStatus,
      hexColor,
      false,
      true
    );
    return;
  }

  if (sp.deliveryType === 'cone') {
    // Inferno Wave: 3-way 6m fire cone in facing direction
    const baseAngle = Math.atan2(this.playerFacing.y, this.playerFacing.x);
    for (const offset of [-0.36, 0, 0.36]) {
      const ang = baseAngle + offset;
      this.spawnProjectileVfx(
        px,
        pz,
        Math.cos(ang) * 11,
        Math.sin(ang) * 11,
        sp.range / 11,
        2.0,
        scaledEffect,
        sp.element,
        sp.appliesStatus === 'haste' ? undefined : sp.appliesStatus,
        hexColor,
        false,
        false
      );
    }
    return;
  }

  if (sp.deliveryType === 'line') {
    // Shock Burst: 10m high-speed piercing lightning line
    this.spawnProjectileVfx(
      px,
      pz,
      this.playerFacing.x * 16,
      this.playerFacing.y * 16,
      sp.range / 16,
      sp.radius,
      scaledEffect,
      sp.element,
      sp.appliesStatus === 'haste' ? undefined : sp.appliesStatus,
      hexColor,
      false,
      true
    );
    return;
  }

  if (sp.deliveryType === 'room') {
    // Abyssal Eclipse: room-wide devastation applying Marked + Stagger
    this.spawnRingVfx(
      px,
      pz,
      sp.radius,
      scaledEffect,
      sp.element,
      sp.appliesStatus === 'haste' ? undefined : sp.appliesStatus,
      hexColor,
      false,
      true,
      false,
      sp.secondaryStatus === 'haste' ? undefined : sp.secondaryStatus,
      sp.ignoresDefRatio
    );
    this.hud.toast(_t('juego.combateSela.eclipse_abisal_desatado'), 2.2);
    return;
  }

  if (sp.range > 0 && sp.deliveryType === 'projectile') {
    this.spawnProjectileVfx(
      px,
      pz,
      this.playerFacing.x * 12,
      this.playerFacing.y * 12,
      sp.range / 12,
      sp.radius,
      scaledEffect,
      sp.element,
      sp.appliesStatus === 'haste' ? undefined : sp.appliesStatus,
      hexColor,
      false,
      spellId === 'guard_break'
    );
  } else {
    this.spawnRingVfx(
      px,
      pz,
      sp.radius,
      scaledEffect,
      sp.element,
      sp.appliesStatus === 'haste' ? undefined : sp.appliesStatus,
      hexColor,
      false,
      spellId === 'guard_break' || spellId === 'crystal_judgment',
      false,
      sp.secondaryStatus === 'haste' ? undefined : sp.secondaryStatus,
      sp.ignoresDefRatio
    );
  }
}
