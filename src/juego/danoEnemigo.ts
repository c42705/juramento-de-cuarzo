import { t as _t } from '../i18n/index';
import { revisaMisiones } from './historia';
import { caeEnRush, caidaRush } from './bossRush';
import { tonoRival } from './bichos';
import { RADIO_ASCUA } from '../systems/ascuaVfx';
import { muestraLogoDerrota } from '../ui/hud/logos';
import * as THREE from 'three';
import { buildItemAcquisitionPayload, ITEMS } from '../data/items';
import { ZONE_META } from '../data/narrative';
import { isCustodianKind } from '../systems/audio';
import { applyStatus, hasStatus, type LiveEnemy } from '../systems/combat';
import { rollEnemyCoinDrop } from '../systems/economy';
import { BOTIN_POR_ZONA, ENEMY_LOOT_TABLES, RAREZAS } from '../systems/lootTable';
import { aguante, DANO_MAX, golpeRival, potencia, EXP, topeDanoComun } from '../systems/nivel';
import { subjefeDeZona } from '../data/subjefes';
import { getElementalMultiplier, getStatusDurationDefault, hasAmplifyingStatus } from '../systems/progression';
import { saveProgress } from '../systems/storage';
import { ESTADO_NUEVO_ENEMIGO } from '../systems/estados';
import type { ElementType, PendingBossDrop, StatusType } from '../types';
import { elementoDe } from '../data/combos';
import { NUM_ELEM } from '../systems/legendVfx';
import { liberaProyectil } from '../systems/proyectiles';
import { disposeObject } from '../world/scenery';
import { WEAPON_VFX_PROFILES, type ActiveVfx, empujarDeColisionadores } from './comun';
import { consumeCupoImpacto, consumeCupoMuerte, escalaCantidad } from '../systems/presupuestoVfx';
import { musicaDeZona } from './escena';
import { multDanoAscenso } from './ascenso';
import type { JuramentoGame } from '../main';

export function damageEnemy(this: JuramentoGame,
  enemy: LiveEnemy,
  baseDmg: number,
  element: ElementType,
  status?: ActiveVfx['appliesStatus'],
  isDot = false,
  opts?: {
    sourceComboStep?: number;
    carga?: number;
    remate?: number;
    breaksParry?: boolean;
    secondaryStatus?: ActiveVfx['secondaryStatus'];
    ignoresDefRatio?: number;
    statusDuration?: number;
    poiseMult?: number;
    noCombo?: boolean;
    /** El especial ya dibuja su impacto: sin anillo, chispas ni destello blancos */
    sinImpacto?: boolean;
    /** Golpe de un especial: no devuelve ATB por si mismo (solo la mejora del nivel 82) */
    sinAtb?: boolean;
  }
): void {
  if (enemy.dead) return;
  const esMastin = enemy.arch.kind === 'mastin_brasas';
  if (enemy.invulnerable) {
    if (!isDot) {
      this.audio.suena('bloqueo', { volume: 0.55, rate: 1.35, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('block', { volume: 0.55, rate: 1.35 }));
      this.vfxParticles.burst(enemy.x, 1.5, enemy.z, 0x72e0ee, 8, { speed: 3.4, upward: 1.8, life: 0.3 });
      this.spawnWorldFloatingText(enemy.x, 2.8, enemy.z, 'INVULNERABLE', 'block');
    }
    return;
  }

  // Global Enemy Parry check (commons, elites, bosses): never on 1st combo hit;
  // Charged attacks or guard_break shatter parry stance into stagger!
  let rota = false;
  if (
    !isDot &&
    enemy.parryStanceTimer > 0 &&
    !hasStatus(enemy.statuses, 'stagger') &&
    !hasStatus(enemy.statuses, 'frozen')
  ) {
    const breaks = Boolean(opts?.breaksParry || status === 'stagger');
    if (breaks) {
      enemy.parryStanceTimer = 0;
      enemy.parryCooldown = enemy.arch.parryCooldownBase ?? 6.5;
      applyStatus(enemy.statuses, 'stagger', getStatusDurationDefault('stagger'));
      enemy.staggerGauge = 100;
      this.audio.playSwordSfx('blam', { volume: 0.96, rate: 1.08 });
      this.vfxParticles.ringBurst(enemy.x, 1.0, enemy.z, 3.0, 0xff9c42, 26);
      rota = true;
      baseDmg = Math.round(baseDmg * 1.35);
    } else if ((opts?.sourceComboStep ?? 0) >= 2) {
      // Enemy executes Parry! Deflects attack, recoils Sela briefly, and telegraphs counter-window
      enemy.parryStanceTimer = 0;
      enemy.parryCooldown = (enemy.arch.parryCooldownBase ?? 6.5) * enemy.cadenceMult;
      enemy.flashTimer = 0.22;
      enemy.flashColor = 0xffe680;
      this.playerRecoilTimer = 0.32;
      this.hitstopTimer = 0.055;
      this.shakeTimer = 0.16;
      this.audio.playEnemyParry(false);
      this.triggerHaptic(0.62, 85);
      this.vfxParticles.ringBurst(enemy.x, 1.05, enemy.z, 2.4, 0xffe680, 22);
      this.vfxParticles.flash(enemy.x, 1.5, enemy.z, 0xfff0a0, 32, 0.22);
      this.spawnWorldFloatingText(
        enemy.x,
        enemy.arch.isBoss ? 3.0 : 1.9,
        enemy.z,
        _t('combate.parry_enemigo'),
        'parry'
      );
      this.hud.toast(_t('combate.hizo_parry_esquiva_o_rompe', { p0: enemy.arch.name }), 1.8);
      // Telegraphed riposte window so Sela can Perfect Dodge or Shield-Parry
      if (enemy.bicho) {
        this.contraataqueBicho(enemy);
      } else {
        enemy.telegraph = 0.62;
        enemy.telegraphType = enemy.arch.isBoss ? 'weapon_slash' : 'melee';
        enemy.unblockableTelegraph = false;
        (enemy.telegraphRing.material as THREE.MeshBasicMaterial).color.setHex(0xffb84c);
      }
      return;
    }
  }

  if (!isDot) baseDmg = this.paraEscudo(enemy, baseDmg, element === 'fire', Boolean(opts?.breaksParry || opts?.remate || status === 'stagger'));
  if (!isDot) baseDmg = Math.round(baseDmg * this.estallaEstado(enemy, opts?.remate));

  // 5-Element Wheel Multiplier Matrix
  let elemMult = getElementalMultiplier(element, enemy.arch.element);
  if (enemy.esSubjefe && enemy.arch.weakness === element) {
    elemMult = Math.max(elemMult, 1.5);
  }
  if (enemy.arch.weakness2 === element) elemMult = Math.max(elemMult, 1.5);
  if (elemMult === 1.0 && (enemy.arch.weakness === element || (enemy.arch.kind === 'rey_ciego' && element === 'crystal'))) {
    elemMult = 1.5;
  }
  if (!isDot && (enemy.arch.isBoss || enemy.esSubjefe)) {
    const esDebilidad =
      enemy.arch.weakness === element ||
      enemy.arch.weakness2 === element ||
      (enemy.arch.kind === 'rey_ciego' && (element === 'crystal' || element === 'fire')) ||
      (enemy.arch.kind === 'maren' && element === 'fire') ||
      elemMult > 1.05;
    if (esDebilidad) {
      const mapa = this.progress.debilidadesVistas ?? (this.progress.debilidadesVistas = {});
      const lista = mapa[enemy.arch.kind] ?? (mapa[enemy.arch.kind] = []);
      if (!lista.includes(element)) {
        lista.push(element);
        void saveProgress(this.snapshotProgress());
      }
    }
  }

  // Elemental Reaction: Fire -> Frozen melts Frozen into instant Burn (1.5x)!
  let meltedFrozen = false;
  if (!isDot && element === 'fire' && hasStatus(enemy.statuses, 'frozen')) {
    meltedFrozen = true;
    enemy.statuses = enemy.statuses.filter((s) => s.type !== 'frozen');
    if (!(esMastin && (enemy.sinQuemadura ?? 0) > 0)) applyStatus(enemy.statuses, 'burn', getStatusDurationDefault('burn'));
    elemMult = Math.max(elemMult, 1.5);
    this.spawnWorldFloatingText(enemy.x, enemy.arch.isBoss ? 3.3 : 2.15, enemy.z, _t('combate.derretido'), 'weak');
  }

  // El Viejo del Ambar enraizado se corta con Fuego: quema y lo deja tambaleando
  if (!isDot && element === 'fire' && (enemy.enraizando ?? 0) > 0) {
    enemy.enraizando = 0;
    enemy.enraizarTick = 0;
    applyStatus(enemy.statuses, 'burn', getStatusDurationDefault('burn'));
    applyStatus(enemy.statuses, 'stagger', getStatusDurationDefault('stagger'));
    enemy.staggerGauge = 100;
    enemy.bicho?.rig.cancelar();
    elemMult = Math.max(elemMult, 1.5);
    this.impactVfx.ring(enemy.x, enemy.z, 3.0, 0xff7a28);
    this.spawnWorldFloatingText(enemy.x, 3.0, enemy.z, _t('combate.enraizar_roto'), 'weak');
  }

  // El Mastin ardiendo pierde la quemadura 6 s al recibir escarcha
  if (esMastin && element === 'frost' && hasStatus(enemy.statuses, 'burn')) {
    enemy.statuses = enemy.statuses.filter((s) => s.type !== 'burn');
    enemy.sinQuemadura = 6;
  }
  const sinQuemaduraMastin = esMastin && (enemy.sinQuemadura ?? 0) > 0;
  let mult = elemMult;
  const isWeak = elemMult > 1.05;

  // M_estado: 1.25x if target is Marked, Frozen, or Staggered
  const wasFrozen = hasStatus(enemy.statuses, 'frozen');
  if (hasAmplifyingStatus(enemy.statuses)) {
    mult *= 1.25;
  }
  // Frozen + Physical shatters freeze on hit after applying +25% bonus
  if (!isDot && element === 'physical' && wasFrozen) {
    enemy.statuses = enemy.statuses.filter((s) => s.type !== 'frozen');
    this.audio.suena('hielo_roto');
  }

  // Armor-piercing bonus (e.g. Sentencia de Cristal ignores 50% DEF)
  if (opts?.ignoresDefRatio && opts.ignoresDefRatio > 0) {
    mult *= 1 + opts.ignoresDefRatio * 0.3;
  }

  // Active left-edge combo counter grants up to +40% bonus damage while active!
  if (!isDot && !opts?.noCombo) {
    this.hitComboCount += 1;
    this.hitComboTimer = this.hitComboMaxTime;
    const comboBonusPct = this.hitComboCount >= 2 ? Math.min(40, this.hitComboCount * 4) : 0;
    mult *= 1 + comboBonusPct / 100;
  }

  const isCrit = !isDot && (isWeak || Math.random() < 0.16);
  if (isCrit) mult *= 1.25;

  // fase III: el cristal ya conoce las armas legendarias y las aguanta mejor
  const duro = enemy.arch.isBoss && enemy.phase === 3;
  if (duro) mult *= elementoDe(this.progress.equippedWeapon) === 'acero' ? 0.9 : 0.6;
  mult *= multDanoAscenso(this, enemy, isDot);
  const finalDmg = Math.min(DANO_MAX, Math.max(4, Math.round(baseDmg * mult * potencia(this.progress.level))));
  enemy.hp -= finalDmg;
  if (enemy.esSubjefe && !enemy.musicaSubjefe && enemy.hp > 0) {
    enemy.musicaSubjefe = true;
    this.audio.playBossPhaseBgm(1);
  }
  enemy.flashTimer = isDot ? 0.14 : 0.18;
  enemy.flashColor = isDot ? 0xff7a28 : 0xffffff;
  if (!isDot && !opts?.sinAtb) {
    const arma = this.progress.equippedWeapon, debil = Boolean(opts?.carga && opts.carga < 17 && !opts.remate);
    let atb = 0.18 * (arma === 'weapon.salt_saber' && debil ? 1.15 : 1);
    // Estoque: un remate devuelve energia una vez, aunque alcance a varios
    if (arma === 'weapon.quartz_estoc' && opts?.remate && this.ecoEstoque <= 0) { atb += 0.4; this.ecoEstoque = 0.6; }
    this.progress.atb = Math.min(this.maxAtb, this.progress.atb + atb);
  }

  // Floating damage numbers with clear critical / weakness / resist distinction
  const floatY = enemy.rig ? Math.min(3.8, enemy.talla * 0.85 + 0.3) : 1.75;
  if (isCrit) {
    this.spawnWorldFloatingText(enemy.x, floatY, enemy.z, `${finalDmg}`, 'crit');
  } else if (isWeak) {
    this.spawnWorldFloatingText(enemy.x, floatY, enemy.z, _t('combate.debil', { p0: finalDmg }), 'weak');
  } else if (elemMult < 0.95) {
    this.spawnWorldFloatingText(enemy.x, floatY, enemy.z, `${finalDmg} RES`, 'normal');
  } else {
    this.spawnWorldFloatingText(enemy.x, floatY, enemy.z, `${finalDmg}`, 'normal');
  }

  // Directional knockback impulse away from Sela (skip on periodic DoT ticks)
  const kdx = enemy.x - this.playerGroup.position.x;
  const kdz = enemy.z - this.playerGroup.position.z;
  const kd = Math.max(0.001, Math.hypot(kdx, kdz));
  const kbDirX = kdx / kd;
  const kbDirZ = kdz / kd;
  const fuerte = Boolean(opts?.breaksParry || opts?.remate || (opts?.carga ?? 0) >= 20 || status === 'stagger' || (element === 'frost' && status === 'chill'));
  if (!isDot) {
    enemy.rig?.herir(kbDirX, isCrit ? 1.2 : 0.65);
    enemy.bicho?.rig.herir(kbDirX, isCrit ? 1.3 : 0.8);
    this.cortaAullido(enemy, fuerte);
    const kbForce = (enemy.rig ? [4.4, 1.8, 0.8][enemy.phase - 1] : 9.6) * (isCrit ? 1.35 : 1.0);
    enemy.kbVx += kbDirX * kbForce;
    enemy.kbVz += kbDirZ * kbForce;
  }

  // Elemental Reaction: Lightning -> Fire boosts Poise/Stagger damage!
  const lightningFireBoost =
    !isDot && element === 'lightning' && (enemy.arch.element === 'fire' || hasStatus(enemy.statuses, 'burn'));

  const estabaRoto = hasStatus(enemy.statuses, 'stagger');
  if (status && !meltedFrozen && !(sinQuemaduraMastin && status === 'burn')) {
    applyStatus(enemy.statuses, status, opts?.statusDuration ?? getStatusDurationDefault(status));
    if (status === 'stagger') {
      enemy.staggerGauge = 100;
    }
  }
  if (opts?.secondaryStatus && !(sinQuemaduraMastin && opts.secondaryStatus === 'burn')) {
    applyStatus(enemy.statuses, opts.secondaryStatus, opts.statusDuration ?? getStatusDurationDefault(opts.secondaryStatus));
    if (opts.secondaryStatus === 'stagger') {
      enemy.staggerGauge = 100;
    }
  }
  if (!isDot && opts?.carga) this.cargaEstado(enemy, opts.carga, opts.remate);
  const temple = duro && (enemy.temple ?? 0) > 0; // recien salido de un tambaleo no se le puede tumbar otra vez
  if (temple) enemy.statuses = enemy.statuses.filter((s) => s.type !== 'stagger' && s.type !== 'frozen');
  if (!temple && !status && !isDot && !hasStatus(enemy.statuses, 'stagger')) {
    const basePosture = (isWeak ? 18 : isCrit ? 14 : 9) * (opts?.carga && opts.carga < 12 ? 0.5 : 1) + (opts?.breaksParry ? 9 : 0) + (opts?.remate ? 8 + opts.remate * 6 : 0);
    const postureGain = (lightningFireBoost ? basePosture * 2 : basePosture) * (opts?.poiseMult ?? 1) * (duro ? 0.6 : 1) * (this.progress.equippedWeapon === 'weapon.ash_greatsword' && opts?.carga ? 1.35 : 1);
    enemy.staggerGauge = Math.min(100, enemy.staggerGauge + postureGain);
    if (enemy.staggerGauge >= 100) {
      applyStatus(enemy.statuses, 'stagger', getStatusDurationDefault('stagger'));
      rota = true;
      this.audio.suena('tambaleo', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('crit'));
      if (enemy.arch.isBoss) {
        this.hud.toast(_t('combate.en_tambaleo_1_25_dano', { p0: enemy.arch.name }), 2.4);
      }
    }
  }

  // a un custodio o subjefe tambien lo rompe un golpe que tumba de por si
  if (!isDot && (enemy.arch.isBoss || enemy.esSubjefe) && !estabaRoto && hasStatus(enemy.statuses, 'stagger')) rota = true;

  if (duro && !temple) {
    const cae = enemy.statuses.find((s) => s.type === 'stagger' || s.type === 'frozen');
    if (cae) enemy.temple = cae.remaining + 6;
  }

  if (!isDot) {
    const sinImpacto = Boolean(opts?.sinImpacto);
    const cupoGolpe = enemy.arch.isBoss ? 1.0 : consumeCupoImpacto(enemy.x, enemy.z);
    if (!sinImpacto && cupoGolpe > 0.08) {
      // Stylized crimson blood droplets on impact!
      this.vfxParticles.bloodBurst(
        enemy.x,
        enemy.rig ? Math.min(1.9, enemy.talla * 0.5) : 1.05,
        enemy.z,
        kbDirX,
        kbDirZ,
        escalaCantidad(isCrit ? 22 : 13, cupoGolpe, 1),
        isCrit ? 1.25 : 0.95
      );
    }

    const heavyHit = isCrit || Boolean(opts?.breaksParry || opts?.remate), rapido = Boolean(opts?.carga && opts.carga < 17 && !opts.remate);
    const profArma = WEAPON_VFX_PROFILES[this.progress.equippedWeapon] ?? WEAPON_VFX_PROFILES['weapon.cracked_sword'];
    const weaponHex = profArma.outerHex, ceniza = this.progress.equippedWeapon === 'weapon.ash_greatsword';
    if (!sinImpacto && cupoGolpe >= 0.35) {
      this.impactVfx.elem = NUM_ELEM[elementoDe(this.progress.equippedWeapon)];
      this.impactVfx.impact(enemy.x - kbDirX * 0.25, enemy.rig ? Math.min(1.7, enemy.talla * 0.45) : 1.0, enemy.z, kbDirX, kbDirZ, weaponHex, isCrit ? 1 : heavyHit ? 0.8 : 0.35);
      this.impactVfx.elem = 0;
    }
    if (!enemy.arch.isBoss) this.audio.suena('rival_dolor', { rate: tonoRival(enemy.arch.kind), jitter: 0.09, minGapMs: 90 });
    if (isCrit) {
      this.audio.suena('critico', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('crit'));
      this.hitstopTimer = opts?.remate ? 0.15 : rapido ? 0.045 : 0.1;
      this.shakeTimer = Math.max(this.shakeTimer, rapido ? 0.09 : 0.18);
      this.triggerHaptic(0.68, 85);
      if (!sinImpacto && cupoGolpe > 0.08) {
        if (elementoDe(this.progress.equippedWeapon) !== 'acero') this.magia.soltar(elementoDe(this.progress.equippedWeapon), enemy.x - kbDirX * 0.3, enemy.rig ? Math.min(1.7, enemy.talla * 0.45) : 1, enemy.z + 0.25, escalaCantidad(rapido ? 7 : 16, cupoGolpe, 1), kbDirX * 1.6, 0.8, 1.8, 0.3);
        else {
          this.vfxParticles.burst(enemy.x, 1.4, enemy.z, ceniza ? weaponHex : 0xfff0a8, escalaCantidad(28, cupoGolpe, 2), { speed: 7.4, upward: 3.8, life: 0.52 });
          if (cupoGolpe >= 0.5) this.vfxParticles.flash(enemy.x, 1.85, enemy.z, ceniza ? profArma.coreHex : 0xffd890, 14, 0.24);
        }
      }
    } else {
      this.audio.suena('impacto', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('hit'));
      this.hitstopTimer = opts?.remate ? 0.14 : rapido ? 0.03 : heavyHit ? 0.085 : 0.05;
      this.shakeTimer = Math.max(this.shakeTimer, heavyHit ? 0.16 : 0.08);
      if (!sinImpacto && cupoGolpe > 0.08) {
        this.vfxParticles.burst(enemy.x, 1.2, enemy.z, ceniza ? weaponHex : 0xffd28a, escalaCantidad(16, cupoGolpe, 1), { speed: 4.8, upward: 2.4, life: 0.4 });
        if (cupoGolpe >= 0.5) this.vfxParticles.flash(enemy.x, 1.5, enemy.z, ceniza ? profArma.coreHex : 0xffb858, 8, 0.16);
      }
    }
  }

  if (rota && enemy.hp > 0) this.impactoRotura(enemy);

  // Boss Phase 1 -> 0 HP Kneel Transition: does NOT die! Kneels, becomes invulnerable,
  // activates repulsion field, plays phase voice, then waits 5.0s before refilling to 2x HP & Phase 2.
  let phaseTransitioned = false;
  if (enemy.arch.isBoss) {
    if (enemy.phase === 1 && enemy.hp <= 0 && enemy.phaseTransitionState === 'none') {
      phaseTransitioned = true;
      enemy.hp = 0;
      this.empiezaRecarga(enemy, 2);
      enemy.phaseTransitionState = 'kneeling_voice';
      enemy.vozT = 0;
      enemy.vozPendiente = false;
      this.hud.toast(_t('combate.cae_de_rodillas_alejate_del', { p0: enemy.arch.name }), 3.2);

      const beginWait = () => {
        if (enemy.dead || enemy.phaseTransitionState !== 'kneeling_voice') return;
        if (this.paused || this.screen !== 'playing') {
          enemy.vozPendiente = true;
          return;
        }
        enemy.phaseTransitionState = 'kneeling_wait';
        enemy.phaseTransitionWaitTimer = 5.0;
        enemy.recargaDesde = enemy.hp;
      };

      if (isCustodianKind(enemy.arch.kind)) {
        this.audio.playCustodianPhaseVoice(enemy.arch.kind, 'phase2', beginWait);
      } else {
        beginWait();
      }
    } else if (enemy.phase === 2 && !enemy.invulnerable && enemy.hp <= enemy.maxHp * 0.3) {
      // un golpe enorme no puede saltarse la fase III
      phaseTransitioned = true;
      enemy.hp = Math.max(1, enemy.hp);
      this.empiezaRecarga(enemy, 3);
      enemy.phaseTransitionState = 'kneeling_wait';
      enemy.phaseTransitionWaitTimer = 4.2;
      this.hud.toast(_t('combate.reune_sus_ultimas_fuerzas_alejate', { p0: enemy.arch.name }), 3.0);
    }

    if (!phaseTransitioned && !enemy.invulnerable && (isCrit || status === 'stagger') && isCustodianKind(enemy.arch.kind)) {
      this.audio.playCustodianVoice(enemy.arch.kind, 'hurt', enemy.phase);
    }
  }

  if (enemy.hp <= 0 && !enemy.invulnerable) {
    const fMuerte = enemy.arch.isBoss ? 1.0 : consumeCupoMuerte(enemy.x, enemy.z);
    if (fMuerte > 0.1) {
      this.vfxParticles.ringBurst(enemy.x, 1.0, enemy.z, enemy.arch.isBoss ? 6.2 : 2.6, 0x72e0ee, escalaCantidad(enemy.arch.isBoss ? 52 : 20, fMuerte, 4));
      if (fMuerte >= 0.45) this.vfxParticles.flash(enemy.x, 2.0, enemy.z, 0x72e0ee, enemy.arch.isBoss ? 46 : 22, 0.42);
    }
    this.killEnemy(enemy);
  }
}
