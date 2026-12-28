import { t as _t } from '../i18n/index';
import { revisaMisiones } from './historia';
import { llevaRush } from './bossRush';
import { llevaNocturnos } from './nocturnos';
import { tutorialAbierto } from '../ui/tutorial';
import { llevaPractica } from './practica';
import { aguante } from '../systems/nivel';
import { efectosReducidos } from '../systems/legendVfx';
import { preparaEquipos, RECARGA_ACTIVA, recargaReserva } from '../systems/equipos';
import { agarre, lastre } from './clima';
import * as THREE from 'three';
import { ZONE_META } from '../data/narrative';
import { hasStatus } from '../systems/combat';
import { resuelveForma } from '../systems/formas';
import type { WeatherType } from '../types';
import type { BossHudInfo, EnvHudInfo } from '../ui/hud';
import { sceneryUniforms } from '../world/scenery';
import { casilla } from '../world/zonas/plano';
import { BOSS_TALLA, GROUNDED_BILLBOARD_Q, COLOR_DESPERTAR, uAcerca, empujarDeColisionadores } from './comun';
import type { JuramentoGame } from '../main';
import { muestraDerrota, tickAscua } from './dano';

/** Un paso de simulacion y la tormenta de cuarzo */
const _cBase = new THREE.Color();
const _cNight = new THREE.Color();
const _cDusk = new THREE.Color();
const _cCur = new THREE.Color();
const _cSkyNight = new THREE.Color(0x6f8fd0);
const _cSkyDusk = new THREE.Color(0xa86448);
const _cSunNight = new THREE.Color(0x9dbcf5);
const _cSunDusk = new THREE.Color(0xff8e4c);
const _cFogNight = new THREE.Color(0x141e33);
const _cFogDusk = new THREE.Color(0x281b1a);
void _cNight; void _cDusk;

/** Paso segun el suelo o la zona; los ids existen en sonidos.json */
function idPaso(g: JuramentoGame): string {
  const z = g.currentZone, id = z?.id ?? g.progress.zone, m = z?.mazmorra;
  if (m) {
    const q = m.plano.mapa[casilla(g.playerGroup.position.z)]?.[casilla(g.playerGroup.position.x)] ?? '#';
    if (m.plano.tema === 'sal') return q === '~' ? 'paso_agua' : 'paso_ceniza';
    if (m.plano.tema === 'bosque') return 'paso_hierba';
    if (m.plano.tema === 'cumbre') return q === '~' ? 'paso' : 'paso_nieve';
    if (m.plano.tema === 'brasa') return 'paso_ceniza';
    if (m.plano.tema === 'escarcha') return 'paso_nieve';
    return 'paso';
  }
  if (id === 'prados_ceniza' || id === 'bosque_petrificado') return 'paso_hierba';
  if (id === 'cumbres_heladas') return 'paso_nieve';
  if (id === 'vado_ceniza' || id === 'vega_cuarzo' || id === 'sendero_molino' || id === 'marisma_sal') return 'paso_ceniza';
  return 'paso';
}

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
  const t = performance.now() * 0.001;
  const bossActivo = this.hasActiveBoss();
  for (const qm of this.questMarkers) {
    if (qm.follow) {
      qm.group.position.x = qm.follow.x;
      qm.group.position.z = qm.follow.z;
      qm.group.visible = !(qm.follow.isArenaNpc && bossActivo);
    }
    qm.group.position.y = qm.baseY + Math.sin(t * (qm.prioritized ? 3.8 : 2.4) + qm.phase) * (qm.prioritized ? 0.22 : 0.12);
    qm.group.rotation.y += rawDt * (qm.prioritized ? 2.6 : 1.4);
  }

  // Fade out dash afterimages
  for (let i = this.dashAfterimages.length - 1; i >= 0; i--) {
    const ghost = this.dashAfterimages[i];
    ghost.life -= rawDt;
    if (ghost.life <= 0) {
      this.vfxGroup.remove(ghost.mesh);
      (ghost.mesh.material as THREE.MeshBasicMaterial).map?.dispose();
      (ghost.mesh.material as THREE.MeshBasicMaterial).dispose();
      this.dashAfterimages.splice(i, 1);
    } else {
      (ghost.mesh.material as THREE.MeshBasicMaterial).opacity = (ghost.life / ghost.maxLife) * 0.58;
    }
  }

  if (this.currentZone) {
    for (const a of this.currentZone.animatedObjects) {
      a.mesh.position.y = a.baseY + Math.sin(t * 2.2 + a.phase) * 0.14;
      if (a.spin) a.mesh.rotation.y += rawDt * a.spin;
    }
    for (let i = 0; i < this.pooledLights.length; i++) {
      const base = this.baseLightIntensities[i] ?? 0;
      if (base > 0) {
        const lp = this.currentZone.lanternPositions[i];
        if (lp?.pulse) {
          const pSpd = lp.pulseSpeed ?? 2.4;
          this.pooledLights[i].intensity =
            base * this.lanternNightMult * (0.68 + 0.36 * Math.sin(t * pSpd + i * 1.7));
        } else {
          this.pooledLights[i].intensity =
            base * this.lanternNightMult * (0.9 + 0.12 * Math.sin(t * 7.4 + i * 2.1));
        }
      }
    }
    if (this.currentZone.quartzDust) {
      const dust = this.currentZone.quartzDust;
      const posAttr = dust.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const n = dust.baseY.length;
      for (let i = 0; i < n; i++) {
        const ph = dust.phases[i];
        const sp = dust.speeds[i];
        arr[i * 3 + 1] = dust.baseY[i] + Math.sin(t * sp + ph) * 0.65;
        arr[i * 3] += Math.cos(t * 0.45 + ph) * rawDt * 0.18;
        arr[i * 3 + 2] += Math.sin(t * 0.38 + ph) * rawDt * 0.18;
      }
      posAttr.needsUpdate = true;
    }
    const activeBoss = this.getActiveBoss();
    this.vfxParticles.emitAmbient(
      rawDt,
      this.currentZone.lanternPositions,
      this.playerGroup.position,
      activeBoss ? { x: activeBoss.x, z: activeBoss.z, phase: activeBoss.phase } : null
    );
  }

  // Keep camera smoothly updated to user's cameraDistance setting even while in menus/dialogue/popups!
  const camDist = 11.8 * (this.cameraDistancePercent / 100);
  if (this.practica) this.practica.panel.hidden = this.screen !== 'playing';
  if (this.screen !== 'playing' || this.hud.isAcquisitionPopupOpen() || tutorialAbierto()) {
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

  // Smooth Perfect Dodge temporal slow-down with gradual quadratic ease-out recovery
  let slowMoScale = 1.0;
  if (this.perfectDodgeSlowMo > 0) {
    const elapsed = 0.68 - this.perfectDodgeSlowMo;
    if (elapsed < 0.26) {
      slowMoScale = 0.24;
    } else {
      const t = Math.min(1, (elapsed - 0.26) / 0.42);
      slowMoScale = 0.24 + 0.76 * (1 - (1 - t) * (1 - t));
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
  if (this.screen !== 'playing') return;

  // Check Portals & Interactables
  this.updateProximityPrompts();
  if ((this.relojMisiones += dt) > 0.5) { this.relojMisiones = 0; revisaMisiones(this); }

  // Strict 45-degree diorama camera scaled by user's cameraDistance setting!
  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;
  let sx = 0;
  let sz = 0;
  if (this.shakeTimer > 0) {
    this.shakeTimer -= rawDt;
    if (!efectosReducidos()) {
      sx = (Math.random() - 0.5) * 0.36;
      sz = (Math.random() - 0.5) * 0.36;
    }
  }
  const liveBoss = this.getActiveBoss() ?? this.getActiveSubjefe() ?? this.enemies.find((e) => e.agonia !== undefined && e.agonia < 4.9) ?? null;

  // Dynamic boss battle camera: smoothly frame both Sela and the active Custodian/boss
  // (zooming in when close for intense action, zooming out when far) while preserving fixed 45° angle!
  let targetFocusX = px;
  let targetFocusZ = pz;
  let targetCamDist = camDist;
  let targetAlza = 0;
  if (liveBoss) {
    const bossSep = Math.hypot(liveBoss.x - px, liveBoss.z - pz);
    const phaseScale = 1 + (liveBoss.talla - BOSS_TALLA[0]) * 0.42;
    // de lejos la camara es de Sela; el encuadre de los dos entra poco a poco al acercarse al jefe
    // si el jefe queda por debajo de Sela aguanta algo mas: hacia abajo se ve menos suelo
    const debajo = Math.max(0, Math.min(1, (liveBoss.z - pz) / 7));
    const lejos = Math.max(0, Math.min(1, (bossSep - 6.5 - debajo * 3) / 6)), junto = 1 - lejos * lejos * (3 - 2 * lejos);
    targetFocusX = px + (liveBoss.x - px) * 0.42 * junto;
    targetFocusZ = pz + (liveBoss.z - pz) * (0.42 + debajo * 0.16) * junto;
    const closeDist = camDist * 0.84;
    const farDist = camDist * 1.44;
    // Scale smoothly from close-up (<=3.0m) to wide framing (>=15.5m) with phase headroom
    const tSep = Math.max(0, Math.min(1, (bossSep - 3.0) / 12.5));
    const aspectBoost = this.camera.aspect < 1.1 ? 1.16 : 1.0;
    targetCamDist = Math.min(
      farDist * aspectBoost,
      (closeDist + (farDist - closeDist) * tSep) * aspectBoost
    ) + (phaseScale - 1.0) * (liveBoss.arch.kind === 'maren' ? 3.3 : 2.9); // las alas piden mas aire
    targetFocusZ -= (phaseScale - 1.0) * 1.15 * junto;
    targetAlza = (Math.max(0, liveBoss.talla - BOSS_TALLA[0]) * 0.5 + liveBoss.aire * 0.3) * junto; // sube la mirada con el gigante
  }

  const camLerp = Math.min(1, rawDt * (liveBoss ? 5.2 : 7.5));
  this.camFocusX += (targetFocusX - this.camFocusX) * camLerp;
  this.camFocusZ += (targetFocusZ - this.camFocusZ) * camLerp;
  this.smoothCamDist += (targetCamDist - this.smoothCamDist) * Math.min(1, rawDt * 4.5);

  this.camAlza += (targetAlza - this.camAlza) * Math.min(1, rawDt * 3);
  if (liveBoss) {
    // pase lo que pase con el jefe, Sela no sale de la zona segura de la pantalla (abajo hay menos suelo a la vista que arriba)
    const c = this.smoothCamDist, mx = c * 0.5 * Math.min(1, this.camera.aspect / 1.78), abajo = Math.max(0.6, c * 0.29 - this.camAlza), arriba = c * 0.42;
    this.camFocusX = Math.max(px - mx, Math.min(px + mx, this.camFocusX));
    this.camFocusZ = Math.max(pz - abajo, Math.min(pz + arriba, this.camFocusZ));
  }
  const desiredCamX = this.camFocusX + sx;
  const cerca3 = this.smoothCamDist * (1 - 0.13 * Math.sin(Math.min(1, this.zoomGolpe) * 1.5708));
  const desiredCamY = 0.85 + this.camAlza + cerca3;
  const desiredCamZ = this.camFocusZ + cerca3 + sz;
  this.camera.position.set(desiredCamX, desiredCamY, desiredCamZ);
  this.camera.lookAt(this.camFocusX, 0.85 + this.camAlza, this.camFocusZ);
  for (const o of this.currentZone?.group.children ?? []) if (o.userData.tapa) o.visible = !(this.camFocusZ < o.position.z && desiredCamZ > o.position.z - 1.5);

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
    activeModifier
  );
}

export function updateQuartzStorm(this: JuramentoGame, dt: number): void {
  const zm = ZONE_META[this.progress.zone];

  // 1. Advance internal 24h clock: 1 full day = 5 real minutes (300s) at 1x -> 24/300 = 0.08 h/s
  this.progress.worldTimeHours = (this.progress.worldTimeHours + dt * 0.08 * this.timeScale) % 24;
  this.progress.horasMundo += dt * 0.08 * this.timeScale;
  const h = this.progress.worldTimeHours;

  // 2. Smooth Day/Night lighting, fog & lantern cycle (exterior zones follow clock; cavern/sanctuary stay moody)
  if (this.currentZone) {
    // Compute smooth daylight factor in [0..1] (0 = deep night, 1 = midday)
    let dayFactor = 1.0;
    let duskFactor = 0.0;
    if (h >= 5.0 && h < 7.5) {
      dayFactor = (h - 5.0) / 2.5; // Dawn
      duskFactor = Math.sin(dayFactor * Math.PI);
    } else if (h >= 7.5 && h < 17.5) {
      dayFactor = 1.0; // Day
    } else if (h >= 17.5 && h < 20.0) {
      dayFactor = 1.0 - (h - 17.5) / 2.5; // Dusk
      duskFactor = Math.sin(dayFactor * Math.PI);
    } else {
      dayFactor = 0.0; // Night
    }

    if (!zm.isNight) {
      _cBase.setHex(this.currentZone.ambientSky);
      _cCur.copy(_cSkyNight).lerp(_cBase, dayFactor).lerp(_cSkyDusk, duskFactor * 0.55);
      this.hemiLight.color.copy(_cCur);
      this.hemiLight.intensity = THREE.MathUtils.lerp(1.25, this.currentZone.ambientIntensity, dayFactor); // luna clara: de noche se tiene que ver a Sela

      _cBase.setHex(this.currentZone.sunColor);
      _cCur.copy(_cSunNight).lerp(_cBase, dayFactor).lerp(_cSunDusk, duskFactor * 0.65);
      this.dirLight.color.copy(_cCur);
      this.dirLight.intensity = THREE.MathUtils.lerp(1.45, this.currentZone.sunIntensity, dayFactor);

      _cBase.setHex(this.currentZone.fogColor);
      _cCur.copy(_cFogNight).lerp(_cBase, dayFactor).lerp(_cFogDusk, duskFactor * 0.45);
      this.fog.color.copy(_cCur);
      (this.scene.background as THREE.Color).copy(_cCur);

      // Lanterns & torches burn brighter at dusk and night
      this.lanternNightMult = THREE.MathUtils.lerp(1.48, 0.72, dayFactor);
    } else {
      this.lanternNightMult = 1.15;
    }
  }

  // 3. Weather progression (despejado -> ceniza -> lluvia -> tormenta in storm zones; despejado -> lluvia -> ceniza in settlements)
  this.stormClock += dt * this.timeScale;
  let nextWeather: WeatherType = 'despejado';
  if (zm.hasQuartzStorm) {
    const cycle = this.stormClock % 64;
    if (cycle >= 46) nextWeather = 'tormenta';
    else if (cycle >= 30) nextWeather = 'lluvia';
    else if (cycle >= 16) nextWeather = 'ceniza';
    else nextWeather = 'despejado';
  } else {
    const cycle = this.stormClock % 60;
    if (cycle >= 40) nextWeather = 'ceniza';
    else if (cycle >= 22) nextWeather = 'lluvia';
    else nextWeather = 'despejado';
  }

  // bajo techo no llueve ni hay tormenta
  if (this.currentZone?.mazmorra) nextWeather = 'despejado';

  const prevWeather = this.weather;
  const wasStorm = this.stormActive;
  this.weather = nextWeather;
  this.stormActive = nextWeather === 'tormenta';
  const isRain = nextWeather === 'lluvia';

  if (isRain !== (prevWeather === 'lluvia')) {
    this.audio.suena('lluvia', { bucle: isRain }, () => this.audio.setRainAmbience(isRain));
    if (isRain) {
      this.hud.toast(_t('simulacion.lluvia_las_quemaduras_se_extinguen'), 2.5);
    }
  }

  if (this.stormActive && !wasStorm) {
    this.audio.suena('tormenta');
    this.hud.toast(_t('simulacion.tormenta_de_cuarzo_visibilidad_reducida'), 2.4);
    if (!this.practica && !this.rush && this.enemies.filter((e) => !e.dead).length < 4) {
      const ang = Math.random() * Math.PI * 2;
      const ex = Math.max(-19, Math.min(19, this.playerGroup.position.x + Math.cos(ang) * 8.5));
      const ez = Math.max(-19, Math.min(19, this.playerGroup.position.z + Math.sin(ang) * 8.5));
      this.spawnEnemy(`storm_${Date.now()}`, 'errante', ...this.sueloLibre(ex, ez));
    }
  }
  if (!this.stormActive && wasStorm) this.audio.suena('tormenta', { bucle: false });

  // Animate airborne particles for clear dust / drifting ash / quartz storm
  const pos = this.stormPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  const pArr = pos.array as Float32Array;
  const geom = this.stormPoints.geometry as THREE.BufferGeometry;
  const vidaAttr = geom.getAttribute('aVida') as THREE.BufferAttribute, vidaArr = vidaAttr.array as Float32Array;
  const datosAttr = geom.getAttribute('aDatos') as THREE.BufferAttribute, datosArr = datosAttr.array as Float32Array;
  const giroAttr = geom.getAttribute('aGiro') as THREE.BufferAttribute, giroArr = giroAttr.array as Float32Array;
  const velAttr = geom.getAttribute('aVel') as THREE.BufferAttribute, velArr = velAttr.array as Float32Array;
  const dxWind = (this.weather === 'tormenta' ? 6.8 : this.weather === 'ceniza' ? 2.2 : 0.9) * dt;
  const dyFall = (this.weather === 'ceniza' ? 0.65 : 0.4) * dt;
  for (let i = 0, len = pos.count * 3; i < len; i += 3) {
    let x = pArr[i] + dxWind;
    let y = pArr[i + 1] - dyFall;
    if (x > 22) x = -22;
    if (y < 0.2) y = 6.2;
    pArr[i] = x;
    pArr[i + 1] = y;
    vidaArr[i / 3] = (vidaArr[i / 3] + dt * 0.35) % 1;
  }
  pos.needsUpdate = true;
  vidaAttr.needsUpdate = true;

  const pMat = this.stormPoints.material as THREE.PointsMaterial;
  // cuarzo en la tormenta, ceniza que cae, gotas con lluvia y polen en calma
  const viejaFora = this.weather === 'tormenta' ? 'esquirla' : this.weather === 'ceniza' ? 'ceniza' : this.weather === 'lluvia' ? 'gota' : 'mota';
  const resClima = resuelveForma(viejaFora);
  if (this.formaClima.value !== resClima.codigo || this.climaPintado !== this.weather) {
    this.formaClima.value = resClima.codigo;
    this.climaPintado = this.weather;
    const vvx = (this.weather === 'tormenta' ? 6.8 : this.weather === 'ceniza' ? 2.2 : 0.9);
    const vvy = -(this.weather === 'ceniza' ? 0.65 : 0.4);
    pMat.size = 0.2 * resClima.cfg.tamano;
    for (let i = 0; i < giroArr.length; i++) giroArr[i] = resClima.cfg.giro;
    for (let i = 0; i < datosArr.length; i += 4) { datosArr[i + 2] = resClima.cfg.tamano; datosArr[i + 3] = resClima.cfg.brillo; }
    for (let i = 0; i < velArr.length; i += 3) { velArr[i] = vvx; velArr[i + 1] = vvy; velArr[i + 2] = 0; }
    giroAttr.needsUpdate = true; datosAttr.needsUpdate = true; velAttr.needsUpdate = true;
    const brillo = resClima.cfg.brillo;
    if (this.weather === 'tormenta') {
      pMat.color.setHex(resClima.cfg.color ?? 0x9ceeff);
      pMat.opacity = Math.min(1, 0.86 * brillo);
    } else if (this.weather === 'ceniza') {
      pMat.color.setHex(0xd8cfc4);
      pMat.opacity = Math.min(1, 0.44 * brillo);
    } else if (this.weather === 'lluvia') {
      pMat.color.setHex(0x9ec8e8);
      pMat.opacity = Math.min(1, 0.14 * brillo);
    } else {
      pMat.color.setHex(0x9ceeff);
      pMat.opacity = Math.min(1, 0.16 * brillo);
    }
  }

  // Animate falling rain streaks when Rain (Lluvia) is active
  const rMat = this.rainLines.material as THREE.LineBasicMaterial;
  const targetRainOpacity = isRain ? 0.52 : 0.0;
  rMat.opacity += (targetRainOpacity - rMat.opacity) * Math.min(1, dt * 3.0);
  this.rainLines.visible = rMat.opacity > 0.01;
  if (this.rainLines.visible) {
    const rPos = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const rArr = rPos.array as Float32Array;
    const rainVx = -2.4 * dt;
    const rainVy = -13.8 * dt;
    for (let i = 0, len = rPos.count * 3; i < len; i += 6) {
      let rx = rArr[i] + rainVx;
      let ry = rArr[i + 1] + rainVy;
      const rz = rArr[i + 2];
      if (rx < -21) rx += 42;
      if (ry < 0.15) {
        ry = 8.4 + Math.random() * 1.4;
        rx = (Math.random() - 0.5) * 42;
      }
      rArr[i] = rx;
      rArr[i + 1] = ry;
      rArr[i + 3] = rx - 0.14;
      rArr[i + 4] = ry - 0.56;
      rArr[i + 5] = rz;
    }
    rPos.needsUpdate = true;
  }

  const baseFogDens = this.currentZone?.fogDensity ?? 0.015;
  const targetFog =
    this.weather === 'tormenta'
      ? baseFogDens + 0.012 // la pelea se tiene que ver
      : this.weather === 'lluvia'
      ? baseFogDens + 0.009
      : this.weather === 'ceniza'
      ? baseFogDens + 0.006
      : baseFogDens;
  this.fog.density += (targetFog - this.fog.density) * Math.min(1, dt * 2.5);
  const targetTint =
    this.weather === 'tormenta' ? 1.0 : this.weather === 'lluvia' ? 0.36 : this.weather === 'ceniza' ? 0.22 : 0.0;
  this.postfx.dofPass.uniforms.uStormTint.value +=
    (targetTint - this.postfx.dofPass.uniforms.uStormTint.value) * Math.min(1, dt * 2.5);
}
