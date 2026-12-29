import { t as _t } from '../i18n/index';
import { revisaMisiones } from './historia';
import { llevaRush } from './bossRush';
import { llevaNocturnos } from './nocturnos';
import { tutorialAbierto } from '../ui/tutorial';
import { llevaPractica } from './practica';
import { llevaAvisoEspecial } from './avisoEspecial';
import { aguante } from '../systems/nivel';
import { efectosReducidos } from '../systems/legendVfx';
import { preparaEquipos, RECARGA_ACTIVA, recargaReserva } from '../systems/equipos';
import { agarre, lastre } from './clima';
import * as THREE from 'three';
import { ZONE_META } from '../data/narrative';
import { hasStatus } from '../systems/combat';
import { resuelveForma } from '../systems/formas';
import { actualizaPresupuestoVfx } from '../systems/presupuestoVfx';
import type { WeatherType } from '../types';
import type { BossHudInfo, EnvHudInfo } from '../ui/hud';
import { sceneryUniforms } from '../world/scenery';
import { casilla } from '../world/zonas/plano';
import { BOSS_TALLA, GROUNDED_BILLBOARD_Q, COLOR_DESPERTAR, uAcerca, empujarDeColisionadores } from './comun';
import type { JuramentoGame } from '../main';
import { muestraDerrota, tickAscua } from './dano';
import { avanzaEscenaPuerta, escenaPuertaActiva } from './puertaAltoSello';
import { actualizaCamara } from './simulacionCamara';
import { ocultaBarraGrieta, updateGrieta } from './capillaGrieta';
import { updateQuartzStorm } from './simulacionTormenta';
import { idPaso } from './simulacionPaso';
import { actualizaAmbiente } from './simulacionAmbiente';
import { actualizaMinimapa, ocultaMinimapa } from '../ui/minimapa';
export { updateQuartzStorm };

/** Un paso de simulacion y la tormenta de cuarzo */

export function stepSimulation(this: JuramentoGame, rawDt: number): void {
  if (this.paused) return;
  // La caida final de Sela termina antes de enseñar la pantalla de derrota
  if (this.caidaMuerte > 0 && this.screen === 'gameover') {
    this.caidaMuerte -= rawDt;
    this.rig.update(rawDt, 0, false);
    if (this.caidaMuerte <= 0) {
      const pedida = this.derrotaPedida;
      this.caidaMuerte = 0;
      this.derrotaPedida = false;
      if (pedida && !(this.progress.inventory.resurrection_ember > 0)) this.hud.confirmEndingAction();
      else muestraDerrota.call(this);
    }
  }
  if (this.renacer > 0 || this.campoAscua > 0 || this.ascua.group.visible) tickAscua.call(this, rawDt);
  this.hud.tickToast(rawDt);
  llevaAvisoEspecial.call(this);
  this.hud.tickDialogue(rawDt);
  this.hud.tickMenuVisuals(rawDt);
  if (this.screen === 'ending') {
    this.hud.tickEnding(rawDt);
  }
  this.tickKeyboardMenuRepeat(rawDt);
  this.vfxParticles.update(rawDt);

  // Poll PlayStation controller on ALL screens (Title, Menu, Shop, Dialogue, Ending, Playing)
  const { gx, gz } = this.pollGamepad(rawDt);

  // Subtle idle animations, floating quest markers, warm lantern fire flicker, and ambient embers even on title/menu!
  actualizaAmbiente(this, rawDt);

  // Keep camera smoothly updated to user's cameraDistance setting even while in menus/dialogue/popups!
  const camDist = 11.8 * (this.cameraDistancePercent / 100);
  if (this.practica) this.practica.panel.hidden = this.screen !== 'playing';
  if (this.screen !== 'playing' || this.hud.isAcquisitionPopupOpen() || tutorialAbierto()) {
    ocultaMinimapa();
    ocultaBarraGrieta();
    if (this.screen === 'dialogue' || this.screen === 'shop') this.enfocaNpcEnDialogo();
    const cpx = this.playerGroup.position.x;
    const cpz = this.playerGroup.position.z;
    this.camera.position.x += (cpx - this.camera.position.x) * Math.min(1, rawDt * 6);
    this.camera.position.y += (0.85 + camDist - this.camera.position.y) * Math.min(1, rawDt * 6);
    this.camera.position.z += (cpz + camDist - this.camera.position.z) * Math.min(1, rawDt * 6);
    this.camera.lookAt(cpx, 0.85, cpz);
    this.alignAllBillboardsToCamera();
    return;
  }

  if (this.hitstopTimer > 0) {
    this.hitstopTimer -= rawDt;
    this.impactVfx.update(rawDt * 0.3);
    return;
  }

  // Escena de colocacion de llaves en la puerta de Alto Sello: congela controles y mueve la camara
  if (escenaPuertaActiva()) {
    ocultaMinimapa();
    ocultaBarraGrieta();
    avanzaEscenaPuerta(this, rawDt);
    this.impactVfx.update(rawDt);
    sceneryUniforms.uTime.value += rawDt;
    this.rig.update(rawDt, 0, false);
    this.nearestInteractLabel = null;
    this.nearestInteractAction = null;
    this.hud.updateHud(
      this.progress,
      this.playerStatuses,
      this.stormActive,
      this.frostDiscountTimer,
      null,
      false,
      null,
      {
        timeText: this.formatClockText(),
        phaseLabel: this.getTimePhaseLabel(),
        weatherLabel: this.getWeatherLabel(),
        isNight: this.isNightTime(),
        weather: this.weather,
      },
      'none',
      0,
      this.shieldCooldownTimer
    );
    actualizaCamara(this, rawDt, camDist);
    this.alignAllBillboardsToCamera();
    return;
  }

  // Smooth Perfect Dodge temporal slow-down with gradual quadratic ease-out recovery
  let slowMoScale = 1.0;
  if (this.perfectDodgeSlowMo > 0) {
    const dur = Math.max(0.001, this.slowMoDur);
    const minScale = this.slowMoMin;
    const meseta = dur * this.slowMoMesetaFrac;
    const elapsed = Math.max(0, dur - this.perfectDodgeSlowMo);
    if (elapsed < meseta) {
      slowMoScale = minScale;
    } else {
      const t = Math.min(1, (elapsed - meseta) / Math.max(0.001, dur - meseta));
      slowMoScale = minScale + (1 - minScale) * (1 - (1 - t) * (1 - t));
    }
    this.perfectDodgeSlowMo = Math.max(0, this.perfectDodgeSlowMo - rawDt);
  }
  const dt = rawDt * slowMoScale;
  if (this.frostDiscountTimer > 0) {
    this.frostDiscountTimer = Math.max(0, this.frostDiscountTimer - rawDt);
    if (this.frostDiscountTimer <= 0) this.imbuedAttackReady = false;
  }
  if (this.attackCooldown > 0) this.attackCooldown -= dt;
  this.updateArma(dt, rawDt);
  this.impactVfx.update(dt);
  sceneryUniforms.uTime.value += dt;
  sceneryUniforms.uPlayer.value.copy(this.playerGroup.position);
  const wet = this.weather === 'lluvia' ? 1 : 0;
  sceneryUniforms.uWet.value += (wet - sceneryUniforms.uWet.value) * Math.min(1, dt * (wet ? 0.35 : 0.12));
  if (this.attackBuffer > 0) {
    this.attackBuffer -= rawDt;
    if (this.attackCooldown <= 0) this.golpea(this.pulso);
  }
  if (this.dodgeCooldown > 0) this.dodgeCooldown -= dt;
  if (this.invulnTimer > 0) this.invulnTimer -= dt;
  if (this.playerRecoilTimer > 0) this.playerRecoilTimer = Math.max(0, this.playerRecoilTimer - dt);
  if (this.parryWindowTimer > 0) this.parryWindowTimer = Math.max(0, this.parryWindowTimer - dt);
  if (this.blockPulseTimer > 0) this.blockPulseTimer = Math.max(0, this.blockPulseTimer - dt);

  // Explicit Escudo de Cuarzo skill duration (8 s max) and 10 s cooldown
  if (this.blockActive) {
    this.shieldActiveTimer = Math.max(0, this.shieldActiveTimer - rawDt);
    if (this.shieldActiveTimer <= 0) {
      this.deactivateShield(true);
      this.hud.toast(_t('simulacion.escudo_de_cuarzo_expirado_10'), 1.4);
    }
  } else if (this.shieldCooldownTimer > 0) {
    this.shieldCooldownTimer = Math.max(0, this.shieldCooldownTimer - rawDt);
    if (this.shieldCooldownTimer <= 0) {
      this.shieldPoise = 100;
    }
  }
  this.hud.updateShieldSkillHud(
    this.shieldActiveTimer,
    this.shieldMaxDuration,
    this.shieldCooldownTimer,
    this.shieldMaxCooldown,
    this.shieldPoise
  );

  if (this.comboResetTimer > 0) {
    this.comboResetTimer -= dt;
    if (this.comboResetTimer <= 0) this.cadena = '';
  }

  // Left-edge active combo counter decay & damage bonus HUD
  this.ecoEstoque = Math.max(0, this.ecoEstoque - dt);
  if (this.hitComboTimer > 0) {
    this.hitComboTimer = Math.max(0, this.hitComboTimer - rawDt);
    if (this.hitComboTimer <= 0) {
      this.hitComboCount = 0;
    }
  }
  const activeComboBonus = this.hitComboCount >= 2 ? Math.min(40, this.hitComboCount * 4) : 0;
  this.hud.updateComboHud(
    this.hitComboCount,
    this.hitComboTimer / this.hitComboMaxTime,
    activeComboBonus
  );

  // Ice Wall DEF buff decay
  if (this.iceWallDefTimer > 0) {
    this.iceWallDefTimer = Math.max(0, this.iceWallDefTimer - dt);
  }

  // ATB regeneration + simultaneous audio chime & haptic pulse on full segment!
  const hasteMult = hasStatus(this.playerStatuses, 'haste') ? 1.35 : 1.0;
  const prevSeg = Math.floor(this.progress.atb);
  this.progress.atb = Math.min(this.maxAtb, this.progress.atb + dt * RECARGA_ACTIVA * hasteMult);
  recargaReserva(this.progress, dt, hasteMult);
  const abiertos = preparaEquipos(this.progress);
  llevaPractica(this, dt);
  if (abiertos > (this.progress.tutorialArmas ? 1 : 2)) this.hud.toast(_t('simulacion.equipo_otra_arma_otras_habilidades', { p0: abiertos === 2 ? _t('simulacion.segundo') : _t('simulacion.tercer') }), 6);
  const curSeg = Math.floor(this.progress.atb);
  if (curSeg > prevSeg && curSeg > this.lastAtbSegment) {
    const rate = 0.96 + curSeg * 0.06;
    this.audio.suena('barra_llena', { volume: 0.78, rate, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('atb_full', { volume: 0.78, rate }));
    this.triggerHaptic(0.36, 55);
  }
  this.lastAtbSegment = curSeg;

  // Sela hit-flash & guard shield ring visuals
  const selaMat = this.selaMesh.material as THREE.MeshStandardMaterial;
  if (this.playerFlashTimer > 0) {
    this.playerFlashTimer = Math.max(0, this.playerFlashTimer - rawDt);
    selaMat.emissive.setHex(this.playerFlashColor);
    selaMat.emissiveIntensity = 1.65;
  } else if (this.parryWindowTimer > 0) {
    selaMat.emissive.setHex(0xfff2a8);
    selaMat.emissiveIntensity = 0.65;
  } else if (this.blockActive) {
    selaMat.emissive.setHex(0x72e0ee);
    selaMat.emissiveIntensity = 0.35;
  } else {
    selaMat.emissive.setHex(0x000000);
    selaMat.emissiveIntensity = 0;
  }

  // Escudo: mira al enemigo mas cercano; si no hay, hacia donde mira Sela
  let gdx = this.playerFacing.x, gdz = this.playerFacing.y, cerca = 9;
  for (const e of this.enemies) {
    const ex = e.x - this.playerGroup.position.x, ez = e.z - this.playerGroup.position.z, d = Math.hypot(ex, ez);
    if (!e.dead && d < cerca) {
      cerca = d;
      gdx = ex;
      gdz = ez;
    }
  }
  this.escudo.update(dt, gdx, gdz);
  this.rig.guardia = this.blockActive;
  if (this.blockActive && !this.rig.busy && Math.abs(gdx) > 0.15) this.rig.side = gdx > 0 ? 1 : -1;

  // Charge attack visual ring
  if (this.attackHeld) {
    this.chargeTime += dt;
    const ratio = Math.min(1, this.chargeTime / 0.45);
    (this.chargeRing.material as THREE.MeshBasicMaterial).opacity = ratio * 0.85;
    this.chargeRing.scale.setScalar(0.8 + ratio * 0.5);
  } else {
    (this.chargeRing.material as THREE.MeshBasicMaterial).opacity = 0;
  }

  // Movement (Keyboard + Gamepad)
  let mx = 0;
  let mz = 0;
  if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz -= 1;
  if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz += 1;
  if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
  if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
  mx += gx;
  mz += gz;

  const stats = this.getStats();
  let speed = stats.spd * hasteMult;
  speed *= lastre(this, this.playerGroup.position.x, this.playerGroup.position.z);
  if (this.blockActive) speed *= 0.42;
  if (hasStatus(this.playerStatuses, 'chill')) speed *= 0.7;
  if (hasStatus(this.playerStatuses, 'frozen')) speed = 0;
  if (this.playerStatuses) {
    if (this.staggerBlock > 0 || this.stoneTimer > 0) {
      speed = 0;
      this.velSela.set(0, 0);
      this.playerKbVx = 0;
      this.playerKbVz = 0;
    }
  }
  const petrificado = this.playerStatuses.find((s) => s.type === 'petrify' && s.remaining > 0);
  if (petrificado) speed *= (petrificado.charges ?? 1) >= 2 ? 0.7 : 0.85;
  const acting = this.rig.busy;
  if (acting && acting !== 'dash') speed *= acting === 'heavy' || acting === 'martillo' || acting === 'clavar' || acting === 'arte' ? 0.12 : 0.42;

  if (this.dodgeTimer > 0) {
    this.dodgeTimer -= dt;
    mx = this.dodgeDir.x;
    mz = this.dodgeDir.y;
    speed = 18.8; // Longer, punchier dash speed!
    this.dashTrailAccum += dt;
    if (this.dashTrailAccum >= 0.055) {
      this.dashTrailAccum = 0;
      this.spawnDashAfterimage();
      this.vfxParticles.burst(
        this.playerGroup.position.x,
        0.75,
        this.playerGroup.position.z,
        0x9ef4ff,
        4,
        { speed: 2.2, upward: 0.6, gravity: 1.0, life: 0.24, spread: 0.25 }
      );
    }
  }

  const len = Math.hypot(mx, mz), suelo = agarre(this, this.playerGroup.position.x, this.playerGroup.position.z);
  const prevX = this.playerGroup.position.x, prevZ = this.playerGroup.position.z;
  let nx = this.playerGroup.position.x;
  let nz = this.playerGroup.position.z;

  if (len > 0.05 && speed > 0) {
    mx /= len;
    mz /= len;
    this.playerFacing.set(mx, mz);
    this.updateDirectionRow(mx, mz);
    if (!acting) this.rig.face(mx, mz);
    if (this.dodgeTimer > 0) this.velSela.set(mx * speed, mz * speed);
    else {
      // frenazo al invertir la marcha: polvo y derrape
      if (this.velSela.x * mx + this.velSela.y * mz < -2.5) this.impactVfx.dust(nx, nz, Math.sign(this.velSela.x) || 1, 3);
      this.velSela.lerp(this.tmpVel.set(mx * speed, mz * speed), 1 - Math.exp(-15 * suelo * dt));
    }
  } else this.velSela.multiplyScalar(Math.exp(-20 * suelo * (suelo < 1 ? 0.6 : 1) * dt));
  if (this.velSela.lengthSq() < 0.02) this.velSela.set(0, 0);
  nx += this.velSela.x * dt;
  nz += this.velSela.y * dt;
  {
    // cuerpo hacia donde va: se ladea en lateral y gira el plano en diagonal
    const vx = this.velSela.x / 6, vz = this.velSela.y / 6, diag = Math.min(1, Math.abs(vx * vz) * 3), k = 1 - Math.exp(-11 * dt), act = acting ? 0.35 : 1;
    this.ladeo.x += ((-vx * 0.085 - Math.sign(vx) * diag * 0.05) * act - this.ladeo.x) * k;
    this.ladeo.y += (Math.sign(vx) * Math.sign(vz) * diag * 0.12 * act - this.ladeo.y) * k;
  }

  // Apply player knockback impulse with smooth exponential damping
  if (Math.abs(this.playerKbVx) > 0.05 || Math.abs(this.playerKbVz) > 0.05) {
    nx += this.playerKbVx * dt;
    nz += this.playerKbVz * dt;
    const damp = Math.exp(-9.5 * dt);
    this.playerKbVx *= damp;
    this.playerKbVz *= damp;
  } else {
    this.playerKbVx = 0;
    this.playerKbVz = 0;
  }

  [nx, nz] = empujarDeColisionadores(this.currentZone, nx, nz, 0.45);
  this.playerGroup.position.x = nx;
  this.playerGroup.position.z = nz;

  // El paso se mide con la distancia real recorrida (tras choques y empujones): contra una pared
  // o al frenar, los pies se quedan quietos en vez de correr en el sitio.
  const corrido = Math.hypot(nx - prevX, nz - prevZ);
  this.playerMoved = corrido;
  if (this.rig.update(dt, corrido, speed < 3) && this.dodgeTimer <= 0) {
    this.audio.suena(idPaso(this), { volume: 0.28, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('step', { volume: 0.28 }));
    if (speed >= 3) this.impactVfx.dust(nx, nz, -this.rig.side * 0.4, 1);
  }

  // Sangrado: 0,5 % de la vida maxima por cada metro corrido; quieta no hace nada
  if (hasStatus(this.playerStatuses, 'bleed') && this.dodgeTimer <= 0) {
    if (corrido > 0) {
      this.progress.hp = Math.max(1, this.progress.hp - this.progress.maxHp * 0.005 * corrido);
    }
  }

  // Tick player status effects + sync Sela's billboarded status particles
  for (let i = this.playerStatuses.length - 1; i >= 0; i--) {
    const st = this.playerStatuses[i];
    const decayMult = st.type === 'burn' && this.weather === 'lluvia' ? 2.5 : 1.0;
    st.remaining -= dt * decayMult;
    if (st.type === 'burn') {
      st.tickTimer = (st.tickTimer ?? 1) - dt;
      if (st.tickTimer <= 0) {
        st.tickTimer = 1.0;
        this.progress.hp = Math.max(1, this.progress.hp - Math.round(5 * aguante(this.progress.level)));
        this.audio.suena('quemadura');
        this.playerFlashTimer = 0.16;
        this.playerFlashColor = 0xff7a28;
        this.playerStatusParticles.triggerTickBurst('burn', 6);
        this.hud.pulsePlayerStatus('burn');
      }
    }
    if (st.type === 'brine') {
      st.tickTimer = (st.tickTimer ?? 1) - dt;
      if (st.tickTimer <= 0) {
        st.tickTimer = 1.0;
        this.progress.hp = Math.max(1, this.progress.hp - this.progress.maxHp * 0.01);
        this.audio.suena('quemadura');
        this.playerFlashTimer = 0.16;
        this.playerFlashColor = 0xcfe3d8;
        this.playerStatusParticles.triggerTickBurst('brine', 6);
        this.hud.pulsePlayerStatus('brine');
      }
    }
    if (st.remaining <= 0) this.playerStatuses.splice(i, 1);
  }
  this.tickEstadosSela(dt);
  this.playerStatusParticles.syncStatuses(this.playerStatuses);
  this.playerStatusParticles.update(dt);

  // Update Internal Day/Night Clock & Weather System
  this.updateQuartzStorm(dt);

  // Update VFX & Hit detection
  actualizaPresupuestoVfx(this.camera, this.playerGroup.position);
  this.updateVfx(dt);
  if (this.screen !== 'playing') return;

  // Update Enemies & Bosses
  this.updateEnemies(dt);
  llevaNocturnos(this, dt);
  llevaRush(this, dt);
  if (this.screen !== 'playing') return;
  this.updateBossRigs(dt);
  if (this.currentZone) {
    const [rx, rz] = empujarDeColisionadores(this.currentZone, this.playerGroup.position.x, this.playerGroup.position.z, 0.45);
    this.playerGroup.position.x = rx;
    this.playerGroup.position.z = rz;
  }
  this.updateBichos(dt);
  this.updateNpcs(dt);
  this.updateMazmorra(dt);
  updateGrieta(this, dt);
  if (this.screen !== 'playing') { ocultaBarraGrieta(); return; }

  // Check Portals & Interactables
  this.updateProximityPrompts();
  if ((this.relojMisiones += dt) > 0.5) { this.relojMisiones = 0; revisaMisiones(this); }

  const { px, pz, liveBoss } = actualizaCamara(this, rawDt, camDist);

  this.dirLight.position.set(px + 8, 17, pz + 9);
  this.dirLight.target.position.set(px, 0, pz);

  // Keep Sela, NPCs, and dash afterimages grounded at y = 0 with fixed HD-2D standee angle
  this.selaMesh.quaternion.copy(GROUNDED_BILLBOARD_Q);
  this.selaMesh.rotateY(this.ladeo.y);
  this.selaMesh.rotateZ(this.ladeo.x);
  this.selaSilhouetteMesh.quaternion.copy(this.selaMesh.quaternion);
  uAcerca.value = this.rig.hundido;
  this.selaMesh.position.y = 0.04 + this.rig.altura;
  this.selaSilhouetteMesh.position.y = this.selaMesh.position.y;
  for (const sp of this.npcSprites) sp.quaternion.copy(GROUNDED_BILLBOARD_Q);
  for (const ghost of this.dashAfterimages) ghost.mesh.quaternion.copy(GROUNDED_BILLBOARD_Q);
  const bossHud: BossHudInfo | null = liveBoss && !liveBoss.dead
    ? {
        kind: liveBoss.arch.kind,
        debilidadesVistas: this.progress.debilidadesVistas?.[liveBoss.arch.kind],
        name: liveBoss.arch.name,
        custodianTitle: liveBoss.arch.custodianTitle ?? _t('simulacion.custodio'),
        phase: liveBoss.phase,
        phaseName:
          liveBoss.phaseTransitionState === 'kneeling_voice'
            ? _t('simulacion.arrodillado_invulnerable')
            : liveBoss.phaseTransitionState === 'kneeling_wait'
            ? _t('simulacion.recuperando_fuerzas_fase', { p0: 'I'.repeat(liveBoss.despierta ?? 2) })
            : liveBoss.arch.phaseNames?.[liveBoss.phase - 1] ?? _t('simulacion.fase', { p0: liveBoss.phase }),
        weaknessLabel: liveBoss.arch.weaknessLabel,
        hp: Math.max(0, liveBoss.hp),
        maxHp: liveBoss.maxHp,
        staggerPct: liveBoss.staggerGauge,
        staggered: hasStatus(liveBoss.statuses, 'stagger'),
        statuses: liveBoss.statuses,
        overloadTimer: Math.max(0, liveBoss.overloadTimer),
        maxOverloadTime: liveBoss.maxOverloadTime,
        recarga: (liveBoss.phaseTransitionState ?? 'none') !== 'none' ? COLOR_DESPERTAR[liveBoss.arch.kind]?.[(liveBoss.despierta ?? 2) - 2] : undefined,
      }
    : null;

  const envHud: EnvHudInfo = {
    timeText: this.formatClockText(),
    phaseLabel: this.getTimePhaseLabel(),
    weatherLabel: this.getWeatherLabel(),
    isNight: this.isNightTime(),
    weather: this.weather,
  };

  const inBattle = this.enemies.some((e) => !e.dead);
  const activeModifier: 'none' | 'skills' | 'items' =
    this.gamepadModifier !== 'none'
      ? this.gamepadModifier
      : this.keys.has('KeyR')
      ? 'items'
      : 'none';
  this.hud.updateHud(
    this.progress,
    this.playerStatuses,
    this.stormActive,
    this.frostDiscountTimer,
    this.nearestInteractLabel,
    inBattle,
    bossHud,
    envHud,
    activeModifier,
    this.currentZone?.id === 'altar_helado' ? this.altar.frio : 0,
    this.shieldCooldownTimer
  );
  actualizaMinimapa(this);
}

