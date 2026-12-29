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
import { aguante, crecimiento, ESQUIVA_SLOW_NORMAL, ESQUIVA_SLOW_OJOS } from '../systems/nivel';
import type { ElementType } from '../types';
import { COMBOS, CONTRA, FUGAZ, LEGENDARIAS, elementoDe, encadena, type Efecto, type Golpe, type Pulso } from '../data/combos';
import { NUM_ELEM, efectosReducidos } from '../systems/legendVfx';
import { elementoDeTipo } from '../systems/formas';
import { WEAPON_VFX_PROFILES, SON_ARMA, GOLPE_ARMA, type ActiveVfx, BOSS_ALCANCE, BOSS_CUERPO, empujarDeColisionadores } from './comun';
import { ESPECIALES, danoBaseEspecial, multDanoEspecial, multAlcanceEspecial, recargaEspecial, escalaFinalEspecial, multUltimoFilo, reparteDano, PASIVA_VADO } from '../data/especiales';
import type { JuramentoGame } from '../main';

/** Lo que hace Sela en combate: cadenas, remates, escudo, esquiva, armas legendarias y hechizos */


import { getStats, getWeaponElementalAdvantage } from './combateSelaBase';
import { pierdeLlamaPorEsquiva } from './altarHelado';

const _diferidosCopia: { t: number; f: () => void }[] = [];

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
  const nd = this.diferidos.length;
  if (nd > 0) {
    _diferidosCopia.length = nd;
    for (let i = 0; i < nd; i++) _diferidosCopia[i] = this.diferidos[i];
    try {
      for (let i = 0; i < nd; i++) {
        const d = _diferidosCopia[i];
        d.t -= dt;
        if (d.t > 0) continue;
        const idx = this.diferidos.indexOf(d);
        if (idx >= 0) this.diferidos.splice(idx, 1);
        d.f();
      }
    } finally {
      _diferidosCopia.length = 0;
    }
  }
  this.magia.filo(el, dt, (u) => this.rig.weaponPoint(u), p.x, p.z, Boolean(act && act !== 'dash' && act !== 'hurt' && act !== 'encaja' && (act !== 'arte' || leg)));
  this.magia.update(dt);
  this.guia.update(rawDt);
  this.botonArte.carga(this.progress.atb >= (leg ? 2 : 1));
  const jefe = this.getActiveBoss();
  const etiqueta = !leg ? '' : leg.elemento === 'fuego' ? _t('juego.medidor_ascua') : leg.elemento === 'escarcha' ? _t('juego.medidor_escarcha') : leg.elemento === 'noche' ? _t('juego.medidor_deuda') : '';
  this.guia.medidor(etiqueta, leg && jefe ? (hasStatus(jefe.statuses, leg.estado) || (leg.estado === 'chill' && hasStatus(jefe.statuses, 'frozen')) ? 100 : jefe.cargaArma ?? 0) : -1);
}

export function triggerPerfectDodge(this: JuramentoGame, attacker?: LiveEnemy): void {
  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;
  const adv = this.getWeaponElementalAdvantage();

  // Smooth temporal slow-down (normal: 0.68s @ 0.24; Ojos Abiertos: 1.05s @ 0.16)
  const perfilSlow = this.progress.ojosAbiertos ? ESQUIVA_SLOW_OJOS : ESQUIVA_SLOW_NORMAL;
  this.fijaSlowMo(perfilSlow.dur, perfilSlow.min, perfilSlow.mesetaFrac, true);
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
  pierdeLlamaPorEsquiva(this);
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
      this.relampago.lanzar(px, pz, targets, hexColor, this.camera, this.getStageSize().h);
      for (const t of targets) {
        this.vfxParticles.ringBurst(t.x, 1.0, t.z, 2.0, hexColor, 18, { protegido: true });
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
