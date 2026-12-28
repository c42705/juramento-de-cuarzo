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
import { musicaDeZona } from './escena';
import type { JuramentoGame } from '../main';

/** Reparto de dano: a enemigos, a Sela, y muertes */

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
        '¡PARRY ENEMIGO!',
        'parry'
      );
      this.hud.toast(`¡${enemy.arch.name} hizo Parry! Esquiva o rompe su guardia`, 1.8);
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
  if (elemMult === 1.0 && (enemy.arch.weakness === element || (enemy.arch.kind === 'rey_ciego' && element === 'crystal'))) {
    elemMult = 1.5;
  }

  // Elemental Reaction: Fire -> Frozen melts Frozen into instant Burn (1.5x)!
  let meltedFrozen = false;
  if (!isDot && element === 'fire' && hasStatus(enemy.statuses, 'frozen')) {
    meltedFrozen = true;
    enemy.statuses = enemy.statuses.filter((s) => s.type !== 'frozen');
    if (!(esMastin && (enemy.sinQuemadura ?? 0) > 0)) applyStatus(enemy.statuses, 'burn', getStatusDurationDefault('burn'));
    elemMult = Math.max(elemMult, 1.5);
    this.spawnWorldFloatingText(enemy.x, enemy.arch.isBoss ? 3.3 : 2.15, enemy.z, '¡DERRETIDO!', 'weak');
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
  const finalDmg = Math.min(DANO_MAX, Math.max(4, Math.round(baseDmg * mult * potencia(this.progress.level))));
  enemy.hp -= finalDmg;
  if (enemy.esSubjefe && !enemy.musicaSubjefe && enemy.hp > 0) {
    enemy.musicaSubjefe = true;
    this.audio.playBossPhaseBgm(1);
  }
  enemy.flashTimer = isDot ? 0.14 : 0.18;
  enemy.flashColor = isDot ? 0xff7a28 : 0xffffff;
  if (!isDot) {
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
    this.spawnWorldFloatingText(enemy.x, floatY, enemy.z, `${finalDmg} ¡DÉBIL!`, 'weak');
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
        this.hud.toast(`¡${enemy.arch.name} en Tambaleo! ×1.25 DAÑO`, 2.4);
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
    if (!sinImpacto) {
      // Stylized crimson blood droplets on impact!
      this.vfxParticles.bloodBurst(
        enemy.x,
        enemy.rig ? Math.min(1.9, enemy.talla * 0.5) : 1.05,
        enemy.z,
        kbDirX,
        kbDirZ,
        isCrit ? 22 : 13,
        isCrit ? 1.25 : 0.95
      );
    }

    const heavyHit = isCrit || Boolean(opts?.breaksParry || opts?.remate), rapido = Boolean(opts?.carga && opts.carga < 17 && !opts.remate);
    const profArma = WEAPON_VFX_PROFILES[this.progress.equippedWeapon] ?? WEAPON_VFX_PROFILES['weapon.cracked_sword'];
    const weaponHex = profArma.outerHex, ceniza = this.progress.equippedWeapon === 'weapon.ash_greatsword';
    if (!sinImpacto) {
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
      if (!sinImpacto) {
        if (elementoDe(this.progress.equippedWeapon) !== 'acero') this.magia.soltar(elementoDe(this.progress.equippedWeapon), enemy.x - kbDirX * 0.3, enemy.rig ? Math.min(1.7, enemy.talla * 0.45) : 1, enemy.z + 0.25, rapido ? 7 : 16, kbDirX * 1.6, 0.8, 1.8, 0.3);
        else {
          this.vfxParticles.burst(enemy.x, 1.4, enemy.z, ceniza ? weaponHex : 0xfff0a8, 28, { speed: 7.4, upward: 3.8, life: 0.52 });
          this.vfxParticles.flash(enemy.x, 1.85, enemy.z, ceniza ? profArma.coreHex : 0xffd890, 14, 0.24);
        }
      }
    } else {
      this.audio.suena('impacto', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('hit'));
      this.hitstopTimer = opts?.remate ? 0.14 : rapido ? 0.03 : heavyHit ? 0.085 : 0.05;
      this.shakeTimer = Math.max(this.shakeTimer, heavyHit ? 0.16 : 0.08);
      if (!sinImpacto) {
        this.vfxParticles.burst(enemy.x, 1.2, enemy.z, ceniza ? weaponHex : 0xffd28a, 16, { speed: 4.8, upward: 2.4, life: 0.4 });
        this.vfxParticles.flash(enemy.x, 1.5, enemy.z, ceniza ? profArma.coreHex : 0xffb858, 8, 0.16);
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
      this.hud.toast(`${enemy.arch.name} cae de rodillas... ¡Aléjate del pulso de repulsión!`, 3.2);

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
      this.hud.toast(`${enemy.arch.name} reúne sus últimas fuerzas... ¡Aléjate del pulso de repulsión!`, 3.0);
    }

    if (!phaseTransitioned && !enemy.invulnerable && (isCrit || status === 'stagger') && isCustodianKind(enemy.arch.kind)) {
      this.audio.playCustodianVoice(enemy.arch.kind, 'hurt', enemy.phase);
    }
  }

  if (enemy.hp <= 0 && !enemy.invulnerable) {
    this.vfxParticles.ringBurst(enemy.x, 1.0, enemy.z, enemy.arch.isBoss ? 6.2 : 2.6, 0x72e0ee, enemy.arch.isBoss ? 52 : 20);
    this.vfxParticles.flash(enemy.x, 2.0, enemy.z, 0x72e0ee, enemy.arch.isBoss ? 46 : 22, 0.42);
    this.killEnemy(enemy);
  }
}

export function killEnemy(this: JuramentoGame, enemy: LiveEnemy): void {
  if (enemy.dead) return;
  const isMarked = hasStatus(enemy.statuses, 'marked');
  enemy.dead = true;
  if (enemy.rig) {
    enemy.agonia = 0;
    enemy.rig.cancelar();
    enemy.rig.caer();
    enemy.salto = undefined;
    enemy.statuses = [];
    enemy.statusParticles?.dispose();
    enemy.statusParticles = undefined;
    for (const m of [enemy.telegraphRing, enemy.parryTellRing, enemy.repulsionRing]) if (m) m.visible = false;
    this.perfectDodgeSlowMo = 0.68;
    this.zoomGolpe = 1;
  } else if (enemy.bicho) {
    this.mataBicho(enemy, enemy.x - this.playerGroup.position.x);
  } else this.scene.remove(enemy.group);
  if (enemy.arch.isBoss) {
    this.audio.stopCustodianPhaseVoice();
    this.syncArenaNpcsForBossBattle();
    // Neutraliza proyectiles/ondas del jefe derrotado para que no hieran a Sela tras la victoria
    for (let i = this.vfxList.length - 1; i >= 0; i--) {
      const v = this.vfxList[i];
      if (v.fromEnemy && v.owner === enemy) {
        this.vfxGroup.remove(v.mesh);
        if (!liberaProyectil(v.mesh)) disposeObject(v.mesh);
        v.retirado = true;
        this.vfxList.splice(i, 1);
      }
    }
  }

  if (this.rush) { caeEnRush(this, enemy); return; }
  revisaMisiones(this, { que: 'derrota', tipo: enemy.arch.kind, zona: this.currentZone?.id ?? this.progress.zone });

  // los jefes sueltan una bolsa de verdad; los rivales de zonas altas, algo mas
  const droppedCoins = enemy.arch.isBoss ? 100 + enemy.nivel : enemy.esSubjefe ? (60 + enemy.nivel) * (enemy.nocturno ? 2 : 1) : Math.round(rollEnemyCoinDrop(enemy.arch.enemyTier, isMarked) * (1 + enemy.nivel / 90));
  this.progress.score += enemy.arch.score;

  const zoneId = this.currentZone?.id ?? this.progress.zone;
  const [dropX, dropZ] = this.puntoLibreDeBotin(enemy.x, enemy.z);
  const isNight = this.isNightTime() || ZONE_META[zoneId].isNight;

  // Physical CoinPickup drop on the ground (Sela must walk over them to collect)
  if (droppedCoins > 0) {
    this.spawnCoinDropCluster(dropX, dropZ, droppedCoins);
  }

  // LootTableResource drop rolls for regular/elite enemies (LEGENDARY strictly blocked)
  if (!enemy.arch.isBoss) {
    const table = ENEMY_LOOT_TABLES[enemy.arch.lootTier] ?? ENEMY_LOOT_TABLES.minor;
    const drops = table.generateLoot({ isNight, isMarked });
    const botinZona = BOTIN_POR_ZONA[zoneId];
    if (botinZona && Math.random() < botinZona.prob) {
      drops.push({
        itemId: botinZona.itemId,
        quantity: 1,
        rarity: ITEMS[botinZona.itemId].rarity,
        colorHex: RAREZAS[ITEMS[botinZona.itemId].rarity].hex,
      });
    }
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      const jitterX = i === 0 ? 0 : (Math.random() - 0.5) * 1.4;
      const jitterZ = i === 0 ? 0 : (Math.random() - 0.5) * 1.4;
      this.spawnWorldLootDrop({
        x: dropX + jitterX,
        z: dropZ + jitterZ,
        itemId: d.itemId,
        quantity: d.quantity,
        colorHex: d.colorHex,
      });
    }
  }

  if (enemy.arch.kind === 'centinela') {
    this.progress.bossesDefeated.centinela = true;
    this.progress.centinelaEnfurecido = false;
    this.progress.barreraVegaAbierta = true;
    const zv = this.currentZone;
    if (zv && zv.id === 'vega_cuarzo') {
      zv.colliders = zv.colliders.filter((c) => c.id !== 'barrera_vega');
      zv.interactables = zv.interactables.filter((i) => i.accion !== 'barrera_vega');
      zv.group.traverse((o) => { if (o.userData?.barreraVega) o.visible = false; });
    }
    const drop: PendingBossDrop = {
      id: 'drop_centinela',
      custodian: 'centinela',
      zone: zoneId,
      x: dropX,
      z: dropZ,
      label: 'Recoger · Reliquia del Centinela (Filo del Alba y Coraza)',
      colorHex: 0xffb347,
      iconPath: 'assets/icons/weapon_sun_edge.png',
      itemIds: [],
      weaponId: 'weapon.sun_edge',
      armorId: 'armor.sentinel_cuirass',
    };
    if (!this.progress.pendingBossDrops.some((d) => d.id === drop.id)) {
      this.progress.pendingBossDrops.push(drop);
      this.spawnBossDropMesh(drop);
    }
    this.progress.journalNotes.push(
      'Centinela de Cuarzo derrotado: La primera vigilia ha cedido. Recoge su reliquia luminosa en el suelo para reclamar Filo del Alba y la Coraza del Centinela.'
    );
    this.hud.toast('¡Centinela derrotado! Recoge su reliquia brillante en el suelo', 3.8);
    this.audio.playCustodianVoice('centinela', 'death', enemy.phase);
    this.audio.playBgm(musicaDeZona(this.progress.zone), 1600);
  } else if (enemy.arch.kind === 'maren') {
    this.progress.bossesDefeated.maren = true;
    const drop: PendingBossDrop = {
      id: 'drop_maren',
      custodian: 'maren',
      zone: zoneId,
      x: dropX,
      z: dropZ,
      label: 'Recoger · Esquirla del Sello y Manto de Escarcha',
      colorHex: 0x72e8ff,
      iconPath: ITEMS.crystal_shard_main.icon,
      itemIds: ['crystal_shard_main'],
      weaponId: 'weapon.night_verdict',
      armorId: 'armor.frost_mantle',
    };
    if (!this.progress.pendingBossDrops.some((d) => d.id === drop.id)) {
      this.progress.pendingBossDrops.push(drop);
      this.spawnBossDropMesh(drop);
    }
    this.progress.journalNotes.push(
      'Maren, Nodriza de la Sima, derrotada: El frío de la espera se apaga. Recoge el destello en el suelo para obtener la Esquirla del Sello, Veredicto Nocturno y el Manto de Escarcha.'
    );
    this.hud.toast('¡Maren derrotada! Recoge la Esquirla del Sello brillante en el suelo', 3.8);
    this.audio.playCustodianVoice('maren', 'death', enemy.phase);
    this.audio.playBgm(musicaDeZona(this.progress.zone), 1600);
  } else if (enemy.arch.kind === 'rey_ciego') {
    this.progress.bossesDefeated.rey_ciego = true;
    const drop: PendingBossDrop = {
      id: 'drop_rey_ciego',
      custodian: 'rey_ciego',
      zone: zoneId,
      x: dropX,
      z: dropZ,
      label: 'Recoger · Corona del Rey Ciego y Regalia del Sello Eterno',
      colorHex: 0xd896ff,
      iconPath: ITEMS.blind_king_crown.icon,
      itemIds: ['blind_king_crown'],
      armorId: 'armor.eternal_regalia',
    };
    if (!this.progress.pendingBossDrops.some((d) => d.id === drop.id)) {
      this.progress.pendingBossDrops.push(drop);
      this.spawnBossDropMesh(drop);
    }
    this.progress.journalNotes.push(
      'El Rey Ciego derrotado: Recoge la Corona del Rey Ciego y la Regalia del Sello Eterno en el suelo para abrir el Altar del Cristal Madre.'
    );
    this.hud.toast('¡El Rey Ciego cae! Recoge su corona y regalia brillantes en el suelo', 4.0);
    this.audio.playCustodianVoice('rey_ciego', 'death', enemy.phase);
    this.audio.playBgm(musicaDeZona(this.progress.zone), 1600);
  } else {
    this.hud.toast(`${enemy.arch.name} derrotado`, 1.5);
  }

  if (enemy.arch.isBoss || enemy.esSubjefe) muestraLogoDerrota();
  const subCaido = enemy.esSubjefe ? subjefeDeZona(zoneId) : undefined;
  if (enemy.esSubjefe && subCaido) {
    this.progress.subjefesVencidos[subCaido.fragmento] = true;
    this.progress.subjefeCayo[subCaido.fragmento] = this.progress.horasMundo;
    this.hud.toast(`${enemy.arch.name} derrotado`, 2.4);
    if (enemy.nocturno) {
      this.progress.inventory.vein_core = (this.progress.inventory.vein_core ?? 0) + 1;
      this.hud.enqueueAcquisitionPopup(buildItemAcquisitionPayload('vein_core'));
    }
    this.audio.playBgm(musicaDeZona(zoneId), 1600);
  }
  const xp = enemy.esSubjefe
    ? EXP.subjefe(enemy.nivel) * (enemy.nocturno ? 2 : 1)
    : enemy.arch.isBoss
    ? EXP.custodio(enemy.nivel)
    : EXP.comun(enemy.nivel);
  this.ganaExperiencia(xp);

  this.refreshQuestMarkers();
  void saveProgress(this.snapshotProgress());
}

function reintentoDerrota(this: JuramentoGame): void {
  if (this.rush) { caidaRush(this); return; }
  this.resetCombatState(true);
  this.progress.hp = this.progress.maxHp;
  this.progress.atb = 1.5;
  // El Centinela enfurecido vuelve a la barrera; las astillas gastadas no se devuelven
  this.progress.centinelaEnfurecido = false;
  this.screen = 'playing';
  this.updateTouchControls();
  this.loadZone('vado_ceniza', 0, 5.5);
}

/** Muestra la pantalla de derrota cuando ya ha terminado la caida de Sela. */
export function muestraDerrota(this: JuramentoGame): void {
  this.caidaMuerte = 0;
  this.derrotaPedida = false;
  const ascuas = this.progress.inventory.resurrection_ember ?? 0;
  if (ascuas > 0) this.hud.showCaida(ascuas, () => renaceConAscua.call(this), () => reintentoDerrota.call(this));
  else if (this.rush) caidaRush(this);
  else this.hud.showGameOver(true, () => reintentoDerrota.call(this));
}

/** Lo que dura la escena de la luz antes de devolver el mando, y el campo que queda despues */
const RENACER_S = 2.7, CAMPO_S = 5;

/** El jugador acepta el ascua: luz, plumas y estrellas; Sela se levanta con el 30 % de la vida y las barras de sus tres equipos llenas. */
function renaceConAscua(this: JuramentoGame): void {
  const p = this.progress;
  if (this.screen !== 'gameover' || (p.inventory.resurrection_ember ?? 0) <= 0) return;
  const deEspaldas = this.rig.busy === 'caidaAtras';
  p.inventory.resurrection_ember -= 1;
  this.resetCombatState(true);
  p.hp = Math.max(1, Math.round(p.maxHp * 0.3));
  p.atb = this.maxAtb;
  for (const e of p.equipos) e.atb = this.maxAtb;
  this.lastAtbSegment = this.maxAtb;
  this.renacer = RENACER_S;
  this.campoAscua = CAMPO_S;
  this.rig.play(deEspaldas ? 'levantaAtras' : 'levanta');
  this.ascua.empieza();
  this.audio.suena('resurreccion', { volume: 1, rate: 1, minGapMs: 40 }, () => this.audio.sfx('heal'));
  const o = this.playerGroup.position;
  this.vfxParticles.flash(o.x, 2.4, o.z, 0xffe2a0, 34, 1.6);
  void saveProgress(this.snapshotProgress());
}

/** Nadie cabe dentro del campo del ascua */
function apartaRivales(g: JuramentoGame, dt: number): void {
  const o = g.playerGroup.position;
  for (const e of g.enemies) {
    if (e.dead) continue;
    const dx = e.x - o.x, dz = e.z - o.z, d = Math.hypot(dx, dz), falta = RADIO_ASCUA + 0.35 - d;
    if (falta <= 0) continue;
    const paso = Math.min(falta, dt * 11), nx = d > 0.05 ? dx / d : g.rig.side, nz = d > 0.05 ? dz / d : 0;
    [e.x, e.z] = empujarDeColisionadores(g.currentZone, e.x + nx * paso, e.z + nz * paso, 0.4);
    e.group.position.x = e.x;
    e.group.position.z = e.z;
  }
}

/** Escena de la resurreccion (el mundo parado) y, despues, campo de fuerza que aparta a los rivales. rawDt: segundos reales */
export function tickAscua(this: JuramentoGame, rawDt: number): void {
  if (this.renacer > 0) {
    this.renacer -= rawDt;
    this.rig.update(rawDt, 0, false);
    this.impactVfx.update(rawDt);
    if (this.renacer < RENACER_S - 1.2) apartaRivales(this, rawDt);
    if (this.renacer <= 0) {
      this.renacer = 0;
      this.screen = 'playing';
      this.updateTouchControls();
      this.spawnWorldFloatingText(this.playerGroup.position.x, 2.2, this.playerGroup.position.z, `+${this.progress.hp}`, 'cura');
    }
  } else if (this.campoAscua > 0 && this.screen === 'playing' && !this.hud.isAcquisitionPopupOpen()) {
    this.campoAscua = Math.max(0, this.campoAscua - rawDt);
    this.invulnTimer = Math.max(this.invulnTimer, Math.min(0.1, this.campoAscua));
    apartaRivales(this, rawDt);
  } else if (this.screen !== 'playing') return; // en menus o dialogos el campo espera
  this.ascua.update(rawDt, this.campoAscua);
}

export function damagePlayer(this: JuramentoGame,
  rawDmg: number,
  applyStatusType?: StatusType,
  srcX?: number,
  srcZ?: number,
  attacker?: LiveEnemy,
  unblockable = false,
  castigoRecibido?: number,
  extraStatusType?: StatusType
): void {
  if (this.screen !== 'playing' || this.invulnTimer > 0 || this.caidaMuerte > 0 || this.practica) return;
  const danoBase = rawDmg;

  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;

  // 1. Perfect Parry (timed shield activation within 0.28s): 0 damage, stagger attacker, +0.65 ATB!
  // Anti-OP: Unstoppable red attacks CANNOT be parried or blocked by the shield!
  if (this.parryWindowTimer > 0 && !unblockable) {
    this.parryWindowTimer = 0;
    this.invulnTimer = 0.45;
    this.hitstopTimer = 0.065;
    this.shakeTimer = 0.22;
    this.playerFlashTimer = 0.22;
    this.playerFlashColor = 0xfff2a8;
    this.progress.atb = Math.min(this.maxAtb, this.progress.atb + 0.65);
    this.audio.suena('desvio', { volume: 0.95, rate: 1.25, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('block', { volume: 0.95, rate: 1.25 }));
    this.audio.suena('critico', { volume: 0.85, rate: 1.18, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('crit', { volume: 0.85, rate: 1.18 }));
    this.triggerHaptic(0.75, 100);
    // Desvio: la hoja sube, el escudo estalla hacia fuera y el tiempo se frena un instante
    const pdx = (srcX ?? px + this.rig.side) - px, pdz = (srcZ ?? pz) - pz, pd = Math.max(0.001, Math.hypot(pdx, pdz)), ladoP = pdx >= 0 ? 1 : -1;
    this.rig.side = ladoP;
    this.rig.play('riposte');
    this.contraTimer = 0.75; // atacar ahora es un contragolpe
    this.escudo.parry();
    this.blockActive = false;
    this.shieldActiveTimer = 0;
    this.shieldCooldownTimer = 1.2; // acertar el parry casi no cuesta escudo
    this.perfectDodgeSlowMo = 0.56;
    this.impactVfx.crescent(px + ladoP * 0.3, 1.1, pz + 0.12, ladoP, 1.7, -0.9, 1.5, 0xffd873);
    this.impactVfx.burst(px + (pdx / pd) * 0.8, 1.15, pz + (pdz / pd) * 0.8 + 0.2, 1.35, 0xffd070);
    this.impactVfx.shatter(px + (pdx / pd) * 0.7, 1.0, pz + (pdz / pd) * 0.7, pdx / pd, pdz / pd, 14, 0xffe9b0);
    this.vfxParticles.burst(px, 1.2, pz, 0xffe9b0, 14, { speed: 6.5, upward: 3.0, life: 0.4 });
    attacker?.rig?.herir(ladoP, 1.4);
    attacker?.bicho?.rig.herir(ladoP, 1.4);
    this.spawnWorldFloatingText(px, 1.9, pz, '¡PARRY PERFECTO!', 'parry');
    if (attacker && !attacker.dead) {
      applyStatus(attacker.statuses, 'stagger', 3.0);
      if (attacker.arch.kind === 'confesor_pendulo' && attacker.ultimoAtaque === 'pendulo') {
        attacker.staggerGauge = 100;
        attacker.bicho?.rig.cancelar();
        this.audio.suena('confesor_rebote', { volume: 0.9, rate: 1, jitter: 0.04, minGapMs: 40 }, () => this.audio.sfx('block', { volume: 0.9 }));
      }
      if (isCustodianKind(attacker.arch.kind)) {
        this.audio.playCustodianVoice(attacker.arch.kind, 'hurt', attacker.phase);
      }
      const adx = attacker.x - px;
      const adz = attacker.z - pz;
      const ad = Math.max(0.001, Math.hypot(adx, adz));
      attacker.kbVx += (adx / ad) * 8.5;
      attacker.kbVz += (adz / ad) * 8.5;
    }
    this.hud.toast('¡Parry Perfecto! +0.65 ATB · Guardia quebrada', 1.8);
    return;
  }

  // 2. Escudo de Cuarzo Skill (8s max + cooldown + poise drain; cannot block red/unblockable attacks!)
  const golpe = attacker ? golpeRival(attacker.nivel, this.progress.level) : castigoRecibido;
  rawDmg *= golpe ?? 1;
  const stats = this.getStats();
  let dmg = Math.max(4, Math.round(rawDmg - stats.def * 0.65 * (golpe ? aguante(this.progress.level) : 1)));
  // Suelo de 6 golpes para un comun a la altura de Sela (equipo normal del tramo); los jefes no tienen tope
  if (attacker && !attacker.arch.isBoss && !attacker.esSubjefe && attacker.nivel <= this.progress.level + 1) {
    dmg = Math.min(dmg, topeDanoComun(this.progress.maxHp));
  }
  if (hasStatus(this.playerStatuses, 'marked')) {
    dmg = Math.round(dmg * 1.2);
  }
  if (this.blockActive && !unblockable) {
    const poiseDrain = attacker?.arch.isBoss || danoBase >= 22 ? 34 : 20;
    this.shieldPoise = Math.max(0, this.shieldPoise - poiseDrain);
    dmg = Math.max(2, Math.round(dmg * 0.3));
    this.invulnTimer = 0.4;
    this.shakeTimer = 0.14;
    this.playerFlashTimer = 0.16;
    this.playerFlashColor = 0x72e0ee;
    this.audio.suena('bloqueo', { volume: 0.88, rate: 0.95, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('block', { volume: 0.88, rate: 0.95 }));
    this.triggerHaptic(0.5, 70);
    this.escudo.golpe(this.shieldPoise);
    this.rig.play('encaja');
    this.impactVfx.dust(px, pz, srcX !== undefined && srcX > px ? -1 : 1, 3);
    this.vfxParticles.burst(px + Math.sign((srcX ?? px) - px) * 0.7, 1.1, pz, 0x9ef4ff, 12, { speed: 5, upward: 2.2, life: 0.32 });
    if (srcX !== undefined && srcZ !== undefined) {
      const dx = px - srcX;
      const dz = pz - srcZ;
      const d = Math.max(0.001, Math.hypot(dx, dz));
      this.playerKbVx += (dx / d) * 4.5;
      this.playerKbVz += (dz / d) * 4.5;
    }
    this.progress.hp = Math.max(1, this.progress.hp - dmg);
    if (this.shieldPoise <= 0) {
      // Shield Guard Break! Ends shield early, triggers full cooldown, applies brief stagger
      this.deactivateShield(true);
      this.escudo.romper();
      this.impactVfx.shatter(px, 1.0, pz, this.rig.side, 0, 20, 0x9ef4ff);
      this.aplicaEstadoSela('stagger', 1.25);
      this.playerRecoilTimer = 0.45;
      this.audio.playSwordSfx('blam', { volume: 0.9, rate: 0.78 }, 'escudo_roto');
      this.spawnWorldFloatingText(px, 1.9, pz, '¡ESCUDO QUEBRADO!', 'guard-break');
      this.hud.toast('¡Escudo quebrado por postura agotada! (10 s enfriamiento)', 2.0);
    } else {
      this.spawnWorldFloatingText(px, 1.75, pz, `BLOQUEO -${dmg}`, 'block');
    }
    return;
  }

  if (this.blockActive && unblockable) {
    this.deactivateShield(true);
    this.escudo.romper();
    this.audio.suena('escudo_roto');
    this.spawnWorldFloatingText(px, 2.0, pz, '¡ATAQUE IMPARABLE!', 'guard-break');
    this.hud.toast('¡Ataque rojo imparable! El Escudo no lo detiene', 1.9);
  }

  // 3. Direct Hit on Sela: resets active combo, knockback, pain vocal, blood particles, floating red number!
  this.hitComboCount = 0;
  this.hitComboTimer = 0;
  this.progress.hp = Math.max(0, this.progress.hp - dmg);
  this.invulnTimer = 0.65;
  this.shakeTimer = 0.22;
  this.playerFlashTimer = 0.2;
  this.playerFlashColor = 0xff3b42;
  this.rig.play('hurt');
  this.impactVfx.burst(px, 1.0, pz + 0.3, 2.0, 0xff7a3a);
  this.audio.suena('impacto', { volume: 0.68, rate: 0.72, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('hit', { rate: 0.72, volume: 0.68 }));
  this.audio.playSelaHurt();
  this.triggerHaptic(0.8, 120);
  this.spawnWorldFloatingText(px, 1.75, pz, `-${dmg}`, 'player-hit');

  let kbDirX = -this.playerFacing.x;
  let kbDirZ = -this.playerFacing.y;
  if (srcX !== undefined && srcZ !== undefined) {
    const dx = px - srcX;
    const dz = pz - srcZ;
    const d = Math.max(0.001, Math.hypot(dx, dz));
    kbDirX = dx / d;
    kbDirZ = dz / d;
  }
  this.playerKbVx += kbDirX * 8.2;
  this.playerKbVz += kbDirZ * 8.2;

  this.vfxParticles.bloodBurst(px, 1.1, pz, kbDirX, kbDirZ, 18, 1.05);
  this.vfxParticles.burst(px, 1.1, pz, 0xff5a5a, 12, { speed: 4.2, upward: 2.2, life: 0.35 });
  this.vfxParticles.flash(px, 1.5, pz, 0xff4655, 28, 0.2);

  if (applyStatusType && applyStatusType !== 'haste') {
    this.aplicaEstadoSela(applyStatusType, applyStatusType === 'stagger' ? 2.0 : 5.0);
  }
  if (attacker) {
    const nuevo = ESTADO_NUEVO_ENEMIGO[attacker.arch.kind];
    if (nuevo && Math.random() < nuevo.prob) this.aplicaEstadoSela(nuevo.estado);
  }
  if (extraStatusType) this.aplicaEstadoSela(extraStatusType);

  if (this.progress.hp <= 0) {
    {
      // Golpe pesado de custodio (imparable, verdugo, tajo cargado, nova, pisoton o mas daño que su golpe normal): cae de espaldas
      const cust = Boolean(attacker && isCustodianKind(attacker.arch.kind));
      const fase = attacker?.phase ?? 1, multFase = fase === 3 ? 1.28 : fase === 2 ? 1.15 : 1;
      const normal = (attacker?.scaledAtk ?? 0) * multFase;
      const pesado = cust && (unblockable || danoBase > normal * 1.02);
      const accion = pesado ? 'caidaAtras' : 'caida';
      this.rig.play(accion);
      this.caidaMuerte = Math.min(1.1, this.rig.total(accion));
      this.derrotaPedida = false;
      this.audio.suena('derrota');
      this.screen = 'gameover';
      this.updateTouchControls();
      this.hud.endingActionCb = () => reintentoDerrota.call(this);
    }
  }
}
