import { t as _t } from '../i18n/index';
import * as THREE from 'three';
import { isCustodianKind } from '../systems/audio';
import { applyStatus, ENEMY_ARCHETYPES, hasStatus, type LiveEnemy } from '../systems/combat';
import { ATK_CUSTODIO, escalaNivel, NIVEL_CUSTODIO, NIVEL_MAX, nivelCustodio, nivelDeZona, potencia, VIDA_CUSTODIO, vidaComun } from '../systems/nivel';
import { enfurece, vencidos } from './refuerzos';
import { ATAQUE_NOCTURNO, NIVELES_DE_MAS, NOCTURNOS, nombreNocturno, VIDA_NOCTURNA } from './nocturnos';
import { nocheEspecial, subjefeDeZona } from '../data/subjefes';
import { ZONE_META } from '../data/narrative';
import { StatusParticleRig } from '../systems/statusParticles';
import { ATLAS_BICHO, ATLAS_SUBJEFE, esSubjefeBicho, figuraBicho } from '../systems/bichoRig';
import { creaBicho, LUZ_BICHO } from './bichos';
import { atlasJefe, brilloCristal, creaRig } from '../systems/jefeRig';
import type { ElementType, StatusType } from '../types';
import { warningTexture, addRimLight } from '../world/scenery';
import { SPRITE_BOTTOM_PAD, BOSS_TALLA, BOSS_ALCANCE, BOSS_CUERPO, GROUNDED_BILLBOARD_Q, createGroundedSpriteGeometry, createContactShadow, createOcclusionSilhouetteMaterial, colorJefe, BRILLO, COLOR_DESPERTAR, CADENA, empujarDeColisionadores } from './comun';
import { SALITRE_ENEMIGO, esJefeOSubjefe } from '../data/especiales';
import type { JuramentoGame } from '../main';
import { cargaTexturaSprite } from './escena';

/** Aparicion e inteligencia de enemigos y custodios */

export function spawnEnemy(this: JuramentoGame, id: string, kind: keyof typeof ENEMY_ARCHETYPES, x: number, z: number): void {
  const zonaActual = this.currentZone?.id ?? this.progress.zone;
  const sub = id.startsWith('calienta') ? undefined : subjefeDeZona(zonaActual);
  const subOk = sub && sub.id === kind ? sub : undefined;
  const noche = subOk && nocheEspecial(this.progress, subOk) ? NOCTURNOS[kind] : undefined;
  const deSerie = ENEMY_ARCHETYPES[kind];
  const archBase = deSerie.isBoss ? deSerie : enfurece(deSerie, vencidos(this.progress), Boolean(subOk));
  const arch = subOk ? { ...archBase, name: noche ? nombreNocturno(subOk) : subOk.nombre, ...(noche ? { tintHex: noche.luz } : {}), enemyTier: 3 as const, scale: subOk.escala, custodianTitle: ZONE_META[subOk.zona].subtitle } : archBase;
  const rig = arch.isBoss ? creaRig(arch.kind) : undefined;
  const g = new THREE.Group();
  const bicho = rig ? null : creaBicho(arch.kind, arch.scale, g);
  const rutaTex = rig ? atlasJefe(arch.kind, 1) : bicho ? (esSubjefeBicho(arch.kind) ? ATLAS_SUBJEFE : ATLAS_BICHO) : arch.spritePath;
  const tex = this.spriteTexCache.get(rutaTex) ?? cargaTexturaSprite.call(this, rutaTex);
  const pad = SPRITE_BOTTOM_PAD[arch.spritePath] ?? 0.06;
  const mat = new THREE.MeshStandardMaterial({
    map: tex ?? null,
    color: noche ? new THREE.Color(noche.luz).lerp(new THREE.Color(0xffffff), 0.4) : arch.tintHex ?? 0xffffff,
    transparent: true,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.8,
    emissive: new THREE.Color(0x000000),
  });
  if (!rig && !bicho) addRimLight(mat, 0.005, 0xffe2b4, 0.6);
  const huesos = rig ?? bicho?.rig;
  const spriteGeo = huesos ? huesos.geometry : createGroundedSpriteGeometry(arch.scale, arch.scale, pad);
  if (huesos) {
    mat.alphaTest = 0.3;
    mat.emissiveMap = tex ?? null;
    brilloCristal(mat, this.relojJefe);
  }
  const sprite = new THREE.Mesh(spriteGeo, mat);
  sprite.position.y = 0.04;
  sprite.castShadow = true;
  sprite.renderOrder = 10;
  g.add(sprite);

  // Occlusion silhouette so enemies & bosses remain visible behind trees/pillars/rocks
  const silColor = arch.isBoss ? (arch.kind === 'rey_ciego' ? 0xff4a52 : arch.weaponColor ?? 0xff6e4a) : (arch.tintHex ?? 0xff7864);
  const silhouetteMesh = new THREE.Mesh(
    spriteGeo,
    createOcclusionSilhouetteMaterial(tex ?? null, silColor, arch.isBoss ? 0.58 : 0.48)
  );
  silhouetteMesh.position.set(0, 0.04, 0.05);
  silhouetteMesh.renderOrder = 24;
  g.add(silhouetteMesh);

  const shadowMesh = createContactShadow(arch.isBoss ? 1.85 : arch.isElite ? 0.92 : 0.78);
  g.add(shadowMesh);

  // Telegraph ring on ground
  const tGeo = new THREE.CircleGeometry(arch.attackRange, 40);
  tGeo.rotateX(-Math.PI / 2);
  const tMat = new THREE.MeshBasicMaterial({
    map: warningTexture(),
    color: 0xd94a4a,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const tRing = new THREE.Mesh(tGeo, tMat);
  tRing.position.y = arch.isBoss ? 0.27 : 0.06; // por encima de las tarimas
  g.add(tRing);

  // Golden-silver Parry Stance tell ring (global enemy parry telegraph)
  const pGeo = new THREE.TorusGeometry(arch.isBoss ? 1.45 : 0.82, 0.06, 8, 24);
  pGeo.rotateX(Math.PI / 2);
  const pMat = new THREE.MeshBasicMaterial({
    color: 0xffe680,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const parryTellRing = new THREE.Mesh(pGeo, pMat);
  parryTellRing.position.y = arch.isBoss ? 1.0 : 0.95;
  if (arch.isBoss) parryTellRing.scale.setScalar(0.7);
  g.add(parryTellRing);

  // Physical Repulsion Field ring for Boss Phase 1 -> Phase 2 kneeling transition
  let repulsionRing: THREE.Mesh | undefined;
  if (arch.isBoss) {
    const rGeo = new THREE.RingGeometry(3.45, 4.3, 40);
    rGeo.rotateX(-Math.PI / 2);
    const rMat = new THREE.MeshBasicMaterial({
      color: 0x72e0ee,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    repulsionRing = new THREE.Mesh(rGeo, rMat);
    repulsionRing.position.y = 0.09;
    g.add(repulsionRing);
  }

  g.position.set(x, 0, z);
  this.scene.add(g);

  // Reusable 2-layer billboarded pixel-art status particles scaled by target size
  const statusParticles = new StatusParticleRig(this.statusParticleTextures, {
    baseAmount: arch.isBoss ? 38 : 18,
    sparkAmount: arch.isBoss ? 16 : 8,
    emissionShape: 'box',
    boxSize: arch.isBoss ? [1.75, 2.25, 0.95] : [0.82, 1.05, 0.48],
    centerY: arch.isBoss ? 2.05 : 1.08,
    sizeMultiplier: arch.isBoss ? 1.35 : 1.0,
  });
  g.add(statusParticles.group);

  // Vida, dano y cadencia fijos por nivel: custodios con tabla propia y comunes con el nivel congelado al entrar en la zona
  const zona = zonaActual;
  const nivelEntrada = this.nivelEntradaZona;
  let nivel = noche ? Math.min(NIVEL_MAX, Math.max(subOk!.nivel + NIVELES_DE_MAS, nivelDeZona(zona, nivelEntrada) + 4)) : subOk ? subOk.nivel : arch.isBoss
    ? nivelCustodio(arch.kind as keyof typeof NIVEL_CUSTODIO, nivelEntrada)
    : nivelDeZona(zona, nivelEntrada);
  if (this.rush) nivel = Math.max(nivel, this.progress.level); // en el Boss Rush ninguno se queda por debajo de Sela
  const esc = escalaNivel(nivel);
  const boss = arch.isBoss ? arch.kind as keyof typeof VIDA_CUSTODIO : null;
  let maxHp = subOk ? Math.round(subOk.vida * potencia(nivel)) : boss ? Math.round(VIDA_CUSTODIO[boss] * potencia(nivel)) : vidaComun(arch.maxHp, nivel);
  let scaledAtk = subOk ? subOk.ataque : boss ? ATK_CUSTODIO[boss] : Math.round(arch.atk * esc.dmgMult);
  if (arch.kind === 'centinela' && this.progress.centinelaEnfurecido) {
    maxHp = Math.round(maxHp * 1.4);
    scaledAtk = Math.round(scaledAtk * 1.15);
  }
  if (noche) {
    maxHp = Math.round(maxHp * VIDA_NOCTURNA);
    scaledAtk = Math.round(scaledAtk * ATAQUE_NOCTURNO);
  }
  const pasiva = arch.kind === 'centinela' && zona === 'vega_cuarzo' && !this.progress.barreraVegaAbierta && !this.progress.centinelaEnfurecido;
  const maxOverload = arch.overloadTime ?? 60;

  this.enemies.push({
    id,
    nivel,
    arch,
    x,
    z,
    kbVx: 0,
    kbVz: 0,
    hp: maxHp,
    maxHp,
    phase1MaxHp: maxHp,
    phaseTransitionState: 'none',
    phaseTransitionWaitTimer: 0,
    phaseTransitionAnim: 0,
    rig,
    bicho: bicho ? { rig: bicho.rig, luz: bicho.luz } : undefined,
    talla: bicho ? bicho.talla : BOSS_TALLA[0],
    aire: 0,
    cadena: 0,
    saltoCd: 3,
    antesX: x,
    antesZ: z,
    repulsionRing,
    invulnerable: pasiva,
    pasiva,
    esSubjefe: Boolean(subOk),
    nocturno: noche ? { espera: 4 } : undefined,
    scaledAtk,
    cadenceMult: esc.cadenceMult,
    phase: 1,
    cooldown: (1.0 + Math.random() * 0.6) * esc.cadenceMult,
    specialCooldown: arch.isBoss ? 3.8 : bicho ? 1.5 + Math.random() * 4 : 99,
    selfHasteCooldown: arch.selfHaste ? 2.8 + Math.random() * 2.0 : 999,
    telegraph: 0,
    telegraphType: 'melee',
    unblockableTelegraph: false,
    telegraphRing: tRing,
    parryStanceTimer: 0,
    parryCooldown: (arch.parryCooldownBase ?? 7.0) * (0.75 + Math.random() * 0.4),
    parryTellRing,
    group: g,
    spriteMesh: sprite,
    silhouetteMesh,
    shadowMesh,
    lungeTimer: 0,
    lungeDirX: 0,
    lungeDirZ: 0,
    flashTimer: 0,
    flashColor: 0xffffff,
    statusParticles,
    statuses: [],
    staggerGauge: 0,
    overloadTimer: maxOverload,
    maxOverloadTime: maxOverload,
    dead: false,
  });
}

/**
 * Dynamically hides and disables any NPCs flagged as arena_npcs while a boss battle is active,
 * and restores them once the boss is defeated.
 */
export function syncArenaNpcsForBossBattle(this: JuramentoGame): void {
  const bossActive = this.hasActiveBoss();
  for (const entry of this.arenaNpcMeshes) {
    if (entry.isArenaNpc) {
      entry.group.visible = !bossActive;
    }
  }
}

export function hasActiveBoss(this: JuramentoGame): boolean {
  return this.enemies.some((e) => e.arch.isBoss && !e.dead && !e.pasiva);
}

export function getActiveBoss(this: JuramentoGame): LiveEnemy | null {
  return this.enemies.find((e) => e.arch.isBoss && !e.dead && !e.pasiva) ?? null;
}

export function getActiveSubjefe(this: JuramentoGame): LiveEnemy | null {
  return this.enemies.find((e) => e.esSubjefe && !e.dead && !e.pasiva) ?? null;
}

export function updateEnemies(this: JuramentoGame, dt: number): void {
  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;
  const fijaPos = (e: LiveEnemy): void => {
    if (this.currentZone) {
      const r = e.arch.isBoss ? 0.65 : 0.45;
      const [fx, fz] = empujarDeColisionadores(this.currentZone, e.x, e.z, r, 0.6);
      e.x = fx;
      e.z = fz;
      if (e.arch.kind === 'rey_ciego' && this.currentZone.id === 'alto_sello' && e.z > 10.2) {
        e.z = 10.2;
      }
    }
    e.group.position.set(e.x, 0, e.z);
  };

  for (const e of this.enemies) {
    if (e.dead) continue;
    if (e.pasiva) {
      fijaPos(e);
      e.spriteMesh.quaternion.copy(GROUNDED_BILLBOARD_Q);
      if (e.silhouetteMesh) e.silhouetteMesh.quaternion.copy(e.spriteMesh.quaternion);
      continue;
    }

    // Brief weapon-swing lunge & sprite tilt when a boss executes a sword/weapon cleave
    let swingTiltZ = 0;
    if (e.lungeTimer && e.lungeTimer > 0) {
      e.lungeTimer = Math.max(0, e.lungeTimer - dt);
      const lungeSpeed = e.phase === 3 ? 11.5 : e.phase === 2 ? 9.5 : 8.0;
      e.x += (e.lungeDirX ?? 0) * lungeSpeed * dt;
      e.z += (e.lungeDirZ ?? 0) * lungeSpeed * dt;
      fijaPos(e);
      if (!e.rig) swingTiltZ = Math.sin((e.lungeTimer / 0.22) * Math.PI) * ((e.lungeDirX ?? 1) >= 0 ? -0.18 : 0.18);
    }

    // Keep enemy/boss sprites & silhouettes grounded at y = 0 with fixed HD-2D standee angle
    e.spriteMesh.quaternion.copy(GROUNDED_BILLBOARD_Q);
    if (swingTiltZ !== 0) e.spriteMesh.rotateZ(swingTiltZ);
    if (e.silhouetteMesh) {
      e.silhouetteMesh.quaternion.copy(e.spriteMesh.quaternion);
    }

    // Apply enemy knockback velocity with exponential damping
    if (Math.abs(e.kbVx) > 0.05 || Math.abs(e.kbVz) > 0.05) {
      e.x += e.kbVx * dt;
      e.z += e.kbVz * dt;
      fijaPos(e);
      const damp = Math.exp(-8.5 * dt);
      e.kbVx *= damp;
      e.kbVz *= damp;
    } else {
      e.kbVx = 0;
      e.kbVz = 0;
    }

    if (e.temple) e.temple = Math.max(0, e.temple - dt);

    // La escarcha apaga las brasas del Mastin durante 6 s
    if (e.sinQuemadura && e.sinQuemadura > 0) {
      e.sinQuemadura = Math.max(0, e.sinQuemadura - dt);
      if (e.statuses.some((st) => st.type === 'burn')) e.statuses = e.statuses.filter((st) => st.type !== 'burn');
    }
    // Status ticks + billboarded status particles sync
    if (e.statuses.length > 0) {
      for (const st of [...e.statuses]) {
        if (!e.statuses.includes(st)) continue; // la quemadura puede cerrar una fase y dejarlo sin estados a mitad de la vuelta
        const decayMult = st.type === 'burn' && this.weather === 'lluvia' && !e.arch.isBoss ? 2.5 : 1.0;
        st.remaining -= dt * decayMult;
        if (st.type === 'burn' && !(e.sinQuemadura && e.sinQuemadura > 0)) {
          st.tickTimer = (st.tickTimer ?? 1) - dt;
          if (st.tickTimer <= 0) {
            st.tickTimer = 1.0;
            const burnDmg = Math.max(4, Math.round(0.35 * this.getStats().atk));
            this.damageEnemy(e, burnDmg, 'fire', undefined, true);
            e.statusParticles?.triggerTickBurst('burn', e.arch.isBoss ? 10 : 6);
            if (e.arch.isBoss) {
              this.hud.pulseBossStatus('burn');
            }
          }
        }
        if (st.type === 'brine' && !e.invulnerable) {
          st.tickTimer = (st.tickTimer ?? 1) - dt;
          if (st.tickTimer <= 0) {
            st.tickTimer = 1.0;
            const jefe = esJefeOSubjefe(e);
            const pct = jefe ? SALITRE_ENEMIGO.jefe : SALITRE_ENEMIGO.comun;
            let dmg = e.maxHp * pct;
            if (jefe) dmg = Math.min(dmg, Math.max(0, e.hp - 1)); // jefes y subjefes no mueren de Salitre
            if (dmg > 0) {
              e.hp -= dmg;
              e.flashTimer = 0.14;
              e.flashColor = 0xcfe3d8;
              this.spawnWorldFloatingText(e.x, e.rig ? Math.min(3.8, e.talla * 0.85 + 0.3) : 1.75, e.z, `${Math.max(1, Math.round(dmg))}`, 'normal');
              e.statusParticles?.triggerTickBurst('brine', e.arch.isBoss ? 10 : 6);
              if (e.arch.isBoss) this.hud.pulseBossStatus('brine');
              if (e.hp <= 0) {
                this.vfxParticles.ringBurst(e.x, 1.0, e.z, 2.6, 0x72e0ee, 20);
                this.vfxParticles.flash(e.x, 2.0, e.z, 0x72e0ee, 22, 0.42);
                this.killEnemy(e);
              }
            }
          }
        }
        if (st.remaining <= 0) e.statuses = e.statuses.filter((s) => s !== st);
      }
    }
    if (e.dead) {
      if (e.statusParticles) {
        e.statusParticles.emitting = false;
        e.statusParticles.update(dt);
      }
      continue;
    }

    // Boss Phase 1 -> Phase 2 Kneeling Transition: anim_kneel_down, invulnerable,
    // physical repulsion field pushing Sela gently away, 5.0s wait after voice -> 2x HP refill & Phase 2 awakening!
    if (
      e.arch.isBoss &&
      (e.phaseTransitionState === 'kneeling_voice' || e.phaseTransitionState === 'kneeling_wait')
    ) {
      const nowSec = performance.now() * 0.001;
      const sx = e.talla;
      const sy = e.talla;
      const yOff = 0.04;
      e.spriteMesh.scale.set(sx, sy, 1);
      e.spriteMesh.position.y = yOff;
      if (e.silhouetteMesh) {
        e.silhouetteMesh.scale.set(sx, sy, 1);
        e.silhouetteMesh.position.y = yOff;
      }
      const mat = e.spriteMesh.material as THREE.MeshStandardMaterial;
      const destino = e.despierta ?? 2;
      const p2Col = COLOR_DESPERTAR[e.arch.kind]?.[destino - 2] ?? 0xff9b38;
      const lleno = this.recarga(e, dt, p2Col);
      mat.emissive.setHex(p2Col);
      mat.emissiveIntensity = 0.12 + lleno * 0.6 + Math.sin(nowSec * (6 + 10 * lleno)) * 0.16 * (0.4 + lleno);

      // Visible pulsing physical repulsion field ring
      if (e.repulsionRing) {
        const rMat = e.repulsionRing.material as THREE.MeshBasicMaterial;
        rMat.color.setHex(p2Col);
        rMat.opacity = 0.42 + Math.sin(nowSec * 7.2) * 0.24;
        const pulseScale = 0.96 + Math.sin(nowSec * 5.0) * 0.06;
        e.repulsionRing.scale.set(pulseScale, 1, pulseScale);
        e.repulsionRing.rotation.y += dt * 1.4;
        e.repulsionRing.position.y = 0.28; // por encima de la tarima del Alto Sello
      }

      // Gently push Sela radially outward if she enters the repulsion field radius (4.3m)
      const repDx = px - e.x;
      const repDz = pz - e.z;
      const repDist = Math.hypot(repDx, repDz);
      const repRadius = 4.3;
      if (repDist < repRadius) {
        const invD = repDist > 0.001 ? 1 / repDist : 1;
        const dirX = repDist > 0.001 ? repDx * invD : 0;
        const dirZ = repDist > 0.001 ? repDz * invD : 1;
        const pushStep = (repRadius - repDist + 0.45) * 3.8 * dt;
        const bounds = this.currentZone?.bounds ?? { minX: -22, maxX: 22, minZ: -22, maxZ: 22 };
        this.playerGroup.position.x = Math.max(
          bounds.minX + 1,
          Math.min(bounds.maxX - 1, this.playerGroup.position.x + dirX * pushStep)
        );
        this.playerGroup.position.z = Math.max(
          bounds.minZ + 1,
          Math.min(bounds.maxZ - 1, this.playerGroup.position.z + dirZ * pushStep)
        );
      }

      if (e.phaseTransitionState === 'kneeling_voice' && (e.vozPendiente || (e.vozT = (e.vozT ?? 0) + dt) > 9.5)) {
        e.vozPendiente = false;
        e.phaseTransitionState = 'kneeling_wait'; // la frase mas larga dura 8,5 s
        e.phaseTransitionWaitTimer = 5.0;
        e.recargaDesde = e.hp;
      }
      if (e.phaseTransitionState === 'kneeling_wait') {
        e.phaseTransitionWaitTimer = Math.max(0, (e.phaseTransitionWaitTimer ?? 0) - dt);
        if (e.phaseTransitionWaitTimer <= 0) {
          // Se levanta con la vida entera, crece y cambia la musica
          e.phase = destino;
          e.hp = e.maxHp;
          e.phaseTransitionState = 'none';
          e.phaseTransitionAnim = 0;
          e.brasas = 0;
          e.invulnerable = false;
          if (e.repulsionRing) {
            (e.repulsionRing.material as THREE.MeshBasicMaterial).opacity = 0;
          }
          const nextOv = (e.arch.kind === 'rey_ciego' ? 24 : 30) - (destino === 3 ? (e.arch.kind === 'rey_ciego' ? 6 : 8) : 0);
          e.overloadTimer = Math.max(nextOv, e.overloadTimer);
          e.maxOverloadTime = nextOv;
          this.vesteJefe(e);
          e.rig?.rugido(destino === 3 ? 1.2 : 1.5);
          e.cooldown = destino === 3 ? 1.3 : 1.6;
          this.audio.playBossPhaseBgm(destino, e.arch.kind);
          this.audio.suena('jefe_fase', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('boss_phase'));
          if (destino === 3 && isCustodianKind(e.arch.kind)) this.audio.playCustodianVoice(e.arch.kind, 'phase3', 3);
          this.shakeTimer = 0.45;
          this.hitstopTimer = 0.08;
          this.impactVfx.ring(e.x, e.z, e.talla * 3, p2Col);
          this.impactVfx.dust(e.x, e.z, 1, 4);
          this.impactVfx.dust(e.x, e.z, -1, 4);
          this.vfxParticles.ringBurst(e.x, 0.7, e.z, 7.0, p2Col, 54);
          this.vfxParticles.flash(e.x, 2.9, e.z, p2Col, 48, 0.54);
          this.hud.toast(`${e.arch.name} · ¡${e.arch.phaseNames?.[destino - 1] ?? _t('juego.enemigos.fase') + 'I'.repeat(destino)}!`, 3.0);
        }
      }
      continue;
    }

    // Bright Hit-Flashing + Punch Squash & Progressive Boss Phase Size (1.0 -> 1.22 -> 1.44)
    const baseScale = e.rig || e.bicho ? e.talla : 1.0;
    if (e.statusParticles) {
      e.statusParticles.setScaleMultiplier(e.rig ? e.talla / 3.4 : 1);
      e.statusParticles.syncStatuses(e.statuses);
      e.statusParticles.update(dt);
    }
    const mat = e.spriteMesh.material as THREE.MeshStandardMaterial;
    // Keep stagger gauge synced with active Stagger duration (2.5s), or decay slowly when unstaggered
    const staggerInst = e.statuses.find((s) => s.type === 'stagger' && s.remaining > 0);
    if (staggerInst) {
      e.staggerGauge = Math.max(0, Math.min(100, (staggerInst.remaining / 2.5) * 100));
    } else if (e.staggerGauge > 0 && e.flashTimer <= 0) {
      e.staggerGauge = Math.max(0, e.staggerGauge - dt * 2.2);
    }

    if (e.flashTimer > 0) {
      e.flashTimer -= dt;
      const flashHex = e.flashColor ?? 0xffffff;
      const isPhysicalHit = flashHex === 0xffffff;
      mat.emissive.setHex(flashHex);
      mat.emissiveIntensity = (isPhysicalHit ? 1.1 : 1.2) * Math.max(0.15, Math.min(1, e.flashTimer / 0.18));
      const sx = isPhysicalHit ? baseScale * 1.1 : baseScale * 1.03;
      const sy = isPhysicalHit ? baseScale * 0.92 : baseScale;
      e.spriteMesh.scale.set(sx, sy, 1);
      if (e.silhouetteMesh) e.silhouetteMesh.scale.set(sx, sy, 1);
    } else {
      e.spriteMesh.scale.set(baseScale, baseScale, 1);
      if (e.silhouetteMesh) e.silhouetteMesh.scale.set(baseScale, baseScale, 1);
      if (hasStatus(e.statuses, 'frozen')) {
        mat.emissive.setHex(0x52c8e8);
        mat.emissiveIntensity = 0.65;
      } else if (hasStatus(e.statuses, 'burn')) {
        mat.emissive.setHex(0xd8521e);
        mat.emissiveIntensity = 0.5;
      } else if (e.arch.isBoss && e.phase === 3) {
        mat.emissive.setHex(BRILLO[e.arch.kind]?.[e.furia ? 2 : 1] ?? 0xb52430);
        mat.emissiveIntensity = 0.45;
        if (e.arch.kind === 'maren' && !e.furia) {
          mat.emissive.setHex(0xe6ecf4);
          mat.emissiveIntensity = 0.1;
        }
      } else if (e.arch.isBoss && e.phase === 2) {
        mat.emissive.setHex(BRILLO[e.arch.kind]?.[0] ?? 0x9c5418);
        mat.emissiveIntensity = 0.3;
        } else {
        mat.emissive.setHex(e.bicho ? e.arch.tintHex ?? 0xffffff : 0x000000);
        mat.emissiveIntensity = e.bicho ? LUZ_BICHO[figuraBicho(e.arch.kind)!] + (e.nocturno ? 0.3 + Math.sin(performance.now() * 0.0026) * 0.12 : 0) : 0;
      }
    }

    this.atacante = e;
    // El Rey Ciego aguarda en su camara mientras Sela permanezca en la antesala segura (z > 11)
    if (e.arch.kind === 'rey_ciego' && this.currentZone?.id === 'alto_sello' && pz > 11.0 && e.telegraph <= 0) {
      (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
      if (e.parryTellRing) (e.parryTellRing.material as THREE.MeshBasicMaterial).opacity = 0;
      e.parryStanceTimer = 0;
      continue;
    }
    const frozen = hasStatus(e.statuses, 'frozen');
    const chilled = hasStatus(e.statuses, 'chill');
    const staggered = hasStatus(e.statuses, 'stagger');
    const hasted = hasStatus(e.statuses, 'haste');

    // Boss time-pressure quartz overload (Unblockable crimson pulse!)
    if (e.arch.isBoss) {
      // Furia Abisal: con un ultimo hilo de vida Maren despliega las alas moradas y no da tregua
      if (e.arch.kind === 'maren' && e.phase === 3 && !e.furia && e.hp > 0 && e.hp <= e.maxHp * 0.15) {
        e.furia = true;
        e.cadenceMult *= 0.72;
        e.telegraph = 0;
        e.salto = undefined;
        e.lungeTimer = 0;
        e.unblockableTelegraph = false;
        e.rigEspera = undefined;
        e.telegraphRing.position.set(0, 0.27, 0);
        e.cadena = 0;
        e.cooldown = 1.2;
        this.vesteJefe(e);
        e.rig?.rugido(1.3);
        this.audio.suena('jefe_fase', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('boss_phase'));
        if (isCustodianKind(e.arch.kind)) this.audio.playCustodianVoice(e.arch.kind, 'attack', 3);
        this.shakeTimer = 0.45;
        this.vfxParticles.ringBurst(e.x, 0.7, e.z, 7.2, 0xb45cff, 54);
        this.vfxParticles.flash(e.x, 3.0, e.z, 0xb45cff, 48, 0.56);
        this.magia.soltar('noche', e.x, e.talla * 0.55, e.z, 40, 0, 2.2, 2.6, 1.4);
        this.hud.toast(_t('juego.enemigos.furia_abisal', { p0: e.arch.name }), 2.6);
      }
      e.overloadTimer -= dt;
      if (e.overloadTimer <= 0) {
        const nextOv = e.phase === 3 ? (e.arch.kind === 'rey_ciego' ? 18 : 22) : e.phase === 2 ? 28 : 38;
        e.overloadTimer = nextOv;
        e.maxOverloadTime = nextOv;
        this.audio.suena('jefe_fase', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('boss_phase'));
        if (isCustodianKind(e.arch.kind)) {
          this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
        }
        const ovCol = e.arch.kind === 'maren' ? 0x72e0ee : e.arch.kind === 'rey_ciego' ? 0xb558ff : 0xff4655;
        this.vfxParticles.ringBurst(e.x, 0.5, e.z, 7.8, ovCol, 42);
        this.vfxParticles.flash(e.x, 2.2, e.z, ovCol, 42, 0.48);
        this.hud.toast(_t('juego.enemigos.sobrecarga_imparable_de', { p0: e.arch.name }), 2.0);
        if (Math.hypot(px - e.x, pz - e.z) < 8.2) {
          const ovStatus = e.arch.kind === 'maren' ? 'chill' : e.arch.kind === 'rey_ciego' ? 'marked' : 'burn';
          this.damagePlayer(e.scaledAtk * 1.15, ovStatus, e.x, e.z, e, true);
        }
      }
    }

    // Enemy Parry Stance Tell visual & timer (all enemies: common, elite, boss)
    if (e.parryStanceTimer > 0) {
      e.parryStanceTimer = Math.max(0, e.parryStanceTimer - dt);
      if (e.parryTellRing) {
        (e.parryTellRing.material as THREE.MeshBasicMaterial).opacity =
          0.55 + Math.sin(performance.now() * 0.025) * 0.35;
        e.parryTellRing.rotation.y += dt * 6.5;
      }
    } else if (e.parryTellRing) {
      (e.parryTellRing.material as THREE.MeshBasicMaterial).opacity = 0;
    }
    if (e.parryCooldown > 0) {
      e.parryCooldown = Math.max(0, e.parryCooldown - dt);
    }

    if (frozen || staggered) {
      (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
      e.telegraph = 0;
      e.parryStanceTimer = 0;
      if (e.parryTellRing) (e.parryTellRing.material as THREE.MeshBasicMaterial).opacity = 0;
      continue;
    }

    // tras un muro no se ataca: se busca el camino
    const rumbo = this.rumboMazmorra(e);
    const dx = rumbo ? rumbo.dx : px - e.x;
    const dz = rumbo ? rumbo.dz : pz - e.z;
    const dist = rumbo ? rumbo.dist : Math.hypot(dx, dz);

    // Enemy self-Haste buff (e.g., Sabueso de Tormenta, Inquisidor del Sello)
    if (e.arch.selfHaste && dist <= e.arch.aggroRange) {
      e.selfHasteCooldown -= dt;
      if (e.selfHasteCooldown <= 0) {
        e.selfHasteCooldown = 9.5;
        applyStatus(e.statuses, 'haste', 5.5);
        this.vfxParticles.ringBurst(e.x, 0.5, e.z, 2.0, 0xffe478, 14);
      }
    }

    // Aviso de nivel recomendado al acercarse a un custodio dormido
    if (e.arch.isBoss && !e.awakenedVoiced && !e.avisoNivel && dist <= e.arch.aggroRange) {
      e.avisoNivel = true;
      this.avisaNivel(e.nivel);
    }

    // Custodian awakening voice when the player engages a boss in its arena
    if (e.arch.isBoss && !e.awakenedVoiced && dist <= e.arch.aggroRange && isCustodianKind(e.arch.kind)) {
      e.awakenedVoiced = true;
      this.audio.playCustodianVoice(e.arch.kind, 'awake', e.phase);
    }

    const phaseSpeed = e.arch.isBoss
      ? e.phase === 3
        ? 1.2
        : e.phase === 2
        ? 1.1
        : 1.0
      : 1.0;
    const phaseReachMult = e.arch.isBoss ? BOSS_ALCANCE[e.phase - 1] : 1.0;
    const effAttackRange = e.arch.attackRange * phaseReachMult;
    const speedMult = (chilled ? (e.arch.isBoss ? 0.85 : 0.7) : 1.0) * (hasted ? 1.38 : 1.0) * phaseSpeed;
    const ringMat = e.telegraphRing.material as THREE.MeshBasicMaterial;

    if (e.telegraph > 0) {
      e.telegraph -= dt;
      ringMat.opacity = 0.76;
      if (e.ataque) this.avisaBicho(e, dt);
      if (e.rig?.preparando && e.telegraph <= e.rig.pega) e.rig.soltar();
      if (e.rig) e.telegraphRing.scale.setScalar(e.telegraphType === 'salto' ? (1.05 * BOSS_CUERPO[e.phase - 1] * 1.6) / e.arch.attackRange : phaseReachMult);
      if (e.telegraphType === 'salto' && e.salto) {
        const s = e.salto, q = Math.max(0, Math.min(1, (1 - e.telegraph / s.dur - 0.38) / 0.62));
        e.x = s.x0 + (s.tx - s.x0) * q;
        e.z = s.z0 + (s.tz - s.z0) * q;
        e.aire = Math.sin(Math.PI * Math.pow(q, 0.85)) * (1.2 + e.talla * 0.45);
        fijaPos(e);
        e.telegraphRing.position.set(s.tx - e.x, 0.27, s.tz - e.z);
      } else if (e.telegraphType === 'giro' || e.telegraphType === 'verdugo') {
        const paso = Math.min(Math.max(0, dist - 0.6), e.arch.speed * (e.telegraphType === 'giro' ? 0.55 : 0.8) * dt) / Math.max(0.001, dist);
        e.x += dx * paso;
        e.z += dz * paso;
        fijaPos(e);
      }
      if (e.telegraph <= 0) {
        ringMat.opacity = 0;
        const phaseDmgMult = e.phase === 3 ? 1.28 : e.phase === 2 ? 1.15 : 1.0;
        const st: StatusType | undefined =
          e.arch.inflictsStatus ??
          (e.arch.kind === 'maren'
            ? 'chill'
            : e.arch.kind === 'rey_ciego'
            ? 'marked'
            : e.arch.kind === 'centinela'
            ? 'burn'
            : undefined);
        const vfxSt = st && st !== 'haste' ? st : undefined;

        if (e.rig?.preparando) e.rig.soltar();
        if (e.ataque) this.golpeaBicho(e, dist, vfxSt);
        else if (e.rig && e.telegraphType === 'salto') {
          // Salto aplastante: cae donde estaba Sela al empezar el aviso
          const radio = 1.05 * BOSS_CUERPO[e.phase - 1] * 1.6, col = colorJefe(e) ?? 0xff9b38;
          e.aire = 0;
          e.salto = undefined;
          e.telegraphRing.position.set(0, 0.27, 0);
          this.audio.suena('jefe_pisoton', { volume: 0.8, rate: 0.8, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('boss_phase', { volume: 0.8, rate: 0.8 }));
          if (isCustodianKind(e.arch.kind)) this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
          this.shakeTimer = 0.34;
          this.hitstopTimer = 0.05;
          this.spawnRingVfx(e.x, e.z, radio, Math.round(e.scaledAtk * 1.25 * phaseDmgMult), e.arch.kind === 'maren' ? 'frost' : 'crystal', vfxSt, col, true, false, false);
          this.impactVfx.ring(e.x, e.z, radio * 2.2, col);
          for (const lado of [-1, 1]) {
            this.impactVfx.dust(e.x + lado * 0.8, e.z + 0.3, lado, 6);
            this.impactVfx.shatter(e.x + lado * 0.6, 0.2, e.z + 0.2, lado, 0, 9, col);
          }
          e.saltoCd = (e.phase >= 3 ? 5 : 7) * e.cadenceMult;
          e.cooldown = 1.05 * e.cadenceMult; // hueco para castigar
        } else if (e.rig && e.telegraphType === 'giro') {
          const col = colorJefe(e) ?? 0xff9b38;
          this.audio.playSwordSfx('swoosh', { volume: 1, rate: 0.7 }, 'jefe_tajo');
          if (isCustodianKind(e.arch.kind)) this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
          this.shakeTimer = 0.2;
          this.spawnRingVfx(e.x, e.z, effAttackRange, Math.round(e.scaledAtk * phaseDmgMult), e.arch.kind === 'maren' ? 'frost' : 'crystal', vfxSt, col, true, false, false);
          const alto = e.talla * 0.38;
          this.impactVfx.crescent(e.x, alto, e.z + 0.2, 1, effAttackRange, 2.9, -2.9, col);
          this.impactVfx.crescent(e.x, alto, e.z + 0.2, -1, effAttackRange * 0.9, 2.9, -2.9, col);
          e.cooldown = e.arch.attackCooldown * e.cadenceMult * 0.9;
        } else if (e.rig && e.telegraphType === 'verdugo') {
          // Verdugo: mandoble a dos manos contra el suelo; la grieta sale en cruz desde el filo
          const col = colorJefe(e) ?? 0xff4a52, lado = dx >= 0 ? 1 : -1, cx = e.x + (dx / Math.max(0.001, dist)) * effAttackRange * 0.5, cz = e.z + (dz / Math.max(0.001, dist)) * effAttackRange * 0.5;
          this.audio.playSwordSfx('swoosh', { volume: 1, rate: 0.6 }, 'jefe_tajo');
          this.audio.suena('verdugo', { volume: 0.85, rate: 0.75, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('boss_phase', { volume: 0.85, rate: 0.75 }));
          if (isCustodianKind(e.arch.kind)) this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
          this.shakeTimer = 0.38;
          this.hitstopTimer = 0.07;
          this.spawnRingVfx(cx, cz, effAttackRange * 0.95, Math.round(e.scaledAtk * 1.35 * phaseDmgMult), 'crystal', vfxSt, col, true, false, e.unblockableTelegraph);
          this.impactVfx.crescent(cx, e.talla * 0.4, cz + 0.2, lado, effAttackRange * 1.15, 2.4, -0.9, col);
          this.impactVfx.ring(cx, cz, effAttackRange * 2, col);
          const base = Math.atan2(dz, dx), brazos = e.phase >= 3 ? 4 : 3;
          for (let k = 0; k < brazos; k++) {
            const ang = base + (e.phase >= 3 ? (k * Math.PI) / 2 : (k - 1) * 0.5);
            this.spawnProjectileVfx(cx, cz, Math.cos(ang) * 9, Math.sin(ang) * 9, 0.9, 0.7, Math.round(e.scaledAtk * 0.7 * phaseDmgMult), 'crystal', vfxSt, col, true);
            for (let p = 1; p <= 3; p++) this.impactVfx.shatter(cx + Math.cos(ang) * p * 0.9, 0.15, cz + Math.sin(ang) * p * 0.9, Math.cos(ang) >= 0 ? 1 : -1, 0, 5, col);
          }
          for (const s of [-1, 1]) this.impactVfx.dust(cx + s * 0.7, cz + 0.3, s, 6);
          e.cadena = 0;
          e.unblockableTelegraph = false;
          e.cooldown = (e.phase >= 3 ? 1.25 : 1.45) * e.cadenceMult; // hueco para castigar
        } else if (e.telegraphType === 'weapon_slash') {
          // Custodian Signature Sword / Weapon Melee Cleave with directional lunge & sweeping blade arc!
          const dirLen = Math.max(0.001, dist);
          const dirX = dx / dirLen;
          const dirZ = dz / dirLen;
          e.lungeTimer = 0.22;
          e.lungeDirX = dirX;
          e.lungeDirZ = dirZ;
          const slashColor = colorJefe(e) ?? 0xff9b38;
          const slashRadius = effAttackRange * 0.96;
          const slashElem: ElementType =
            e.arch.kind === 'maren' ? 'frost' : e.arch.kind === 'rey_ciego' ? 'night' : 'fire';
          this.audio.playSwordSfx('swoosh', { volume: 0.96, rate: e.arch.kind === 'rey_ciego' ? 0.72 : 0.82 }, 'jefe_tajo');
          this.audio.suena('critico', { volume: 0.45, rate: 0.78, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('crit', { volume: 0.45, rate: 0.78 }));
          if (isCustodianKind(e.arch.kind)) {
            this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
          }
          this.shakeTimer = 0.16;
          this.spawnBossWeaponSlashVfx(
            e.x + dirX * (effAttackRange * 0.48),
            e.z + dirZ * (effAttackRange * 0.48),
            dirX,
            dirZ,
            slashRadius,
            Math.round(e.scaledAtk * 1.12 * phaseDmgMult),
            slashElem,
            vfxSt,
            slashColor,
            false
          );
          // Fase III: solo el ultimo tajo de la cadena (aviso rojo) lleva un segundo arco imparable
          if (e.phase >= 3 && e.unblockableTelegraph) {
            this.spawnBossWeaponSlashVfx(
              e.x + dirX * (effAttackRange * 0.72),
              e.z + dirZ * (effAttackRange * 0.72),
              dirX,
              dirZ,
              slashRadius * 1.18,
              Math.round(e.scaledAtk * 0.85 * phaseDmgMult),
              slashElem,
              vfxSt,
              0xff3b42,
              true
            );
          }
          e.cooldown = e.arch.attackCooldown * e.cadenceMult * (e.phase === 3 ? 0.8 : e.phase === 2 ? 0.85 : 0.95);
          e.unblockableTelegraph = false;
          // Cadenas: un golpe mas por fase; el Rey enlaza dos, tres y cuatro
          const golpes = CADENA(e);
          if (e.cadena < golpes - 1 && dist < effAttackRange * 1.35) {
            e.cadena += 1;
            const fin = e.cadena === golpes - 1, ultimo = e.phase >= 3 && fin, verdugo = fin && e.phase >= 2 && e.arch.kind === 'rey_ciego';
            if (verdugo) e.telegraphType = 'verdugo';
            e.telegraph = verdugo ? 0.82 : ultimo ? 0.62 : 0.44;
            e.unblockableTelegraph = ultimo;
            ringMat.color.setHex(ultimo ? 0xff2838 : colorJefe(e) ?? 0xff5a4a);
            this.enCadena = e;
          } else e.cadena = 0;
        } else if (e.telegraphType === 'frost_spiral') {
          // Maren (Segundo Custodio): Dual spiraling frost-crystal lance volley + chill/freeze!
          const count = e.phase >= 3 ? 10 : 7;
          this.audio.suena('maren_espiral', { volume: 0.82, rate: 1.05, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('spell', { rate: 1.05 }));
          if (isCustodianKind(e.arch.kind)) {
            this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
          }
          for (let k = 0; k < count; k++) {
            const ang = (k / count) * Math.PI * 2 + performance.now() * 0.002;
            this.spawnProjectileVfx(
              e.x,
              e.z,
              Math.cos(ang) * 7.8,
              Math.sin(ang) * 7.8,
              1.6,
              0.72,
              Math.round(e.scaledAtk * 0.8 * phaseDmgMult),
              'frost',
              'chill',
              0x7ceeff,
              true
            );
          }
          e.specialCooldown = (e.phase >= 3 ? 4.0 : 5.4) * e.cadenceMult;
          e.cooldown = 0.95 * e.cadenceMult;
        } else if (e.telegraphType === 'judgment_cross') {
          // El Rey Ciego (Tercer Custodio): Fast crimson-violet Judgment Cross bolts + Marked!
          const baseAng = Math.atan2(dz, dx);
          const rays = e.phase >= 3 ? 8 : 4;
          this.audio.suena('rey_cruz', { volume: 0.72, rate: 1.15, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('boss_phase', { volume: 0.72, rate: 1.15 }));
          if (isCustodianKind(e.arch.kind)) {
            this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
          }
          for (let k = 0; k < rays; k++) {
            const ang = baseAng + (k / rays) * Math.PI * 2;
            this.spawnProjectileVfx(
              e.x,
              e.z,
              Math.cos(ang) * 10.4,
              Math.sin(ang) * 10.4,
              1.35,
              0.78,
              Math.round(e.scaledAtk * 0.95 * phaseDmgMult),
              'night',
              'marked',
              colorJefe(e) ?? 0xc858ff,
              true
            );
          }
          e.specialCooldown = (e.phase >= 3 ? 3.8 : 5.0) * e.cadenceMult;
          e.cooldown = 0.9 * e.cadenceMult;
        } else if (e.telegraphType === 'shards') {
          // Centinela Radial Amber Quartz Shard Volley!
          const count = e.phase >= 3 ? 8 : 6;
          const col = e.phase >= 3 ? 0xff4c58 : 0xffa83e;
          this.audio.suena('centinela_esquirlas', { volume: 0.82, rate: 0.85, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('spell', { rate: 0.85 }));
          if (isCustodianKind(e.arch.kind)) {
            this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
          }
          for (let k = 0; k < count; k++) {
            const ang = (k / count) * Math.PI * 2 + (e.phase === 3 ? 0.25 : 0);
            this.spawnProjectileVfx(
              e.x,
              e.z,
              Math.cos(ang) * 8.2,
              Math.sin(ang) * 8.2,
              1.45,
              0.7,
              Math.round(e.scaledAtk * 0.82 * phaseDmgMult),
              'crystal',
              vfxSt,
              col,
              true
            );
          }
          e.specialCooldown = (e.phase >= 3 ? 4.4 : 5.8) * e.cadenceMult;
          e.cooldown = 1.05 * e.cadenceMult;
        } else if (e.telegraphType === 'nova') {
          // Boss Expanding Elemental Crystal Nova (Unblockable red in Phase 3!)
          const col =
            e.arch.kind === 'maren' || e.arch.kind === 'rey_ciego'
              ? colorJefe(e) ?? 0x72e0ee
              : e.phase >= 3
              ? 0xff3b42
              : 0xff9b38;
          this.audio.suena('jefe_nova', { volume: 0.75, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('boss_phase', { volume: 0.75 }));
          if (isCustodianKind(e.arch.kind)) {
            this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
          }
          this.shakeTimer = 0.24;
          // la espada clavada (o el baculo) levanta una corona de cristal
          for (let k = 0; k < 10; k++) {
            const ang = (k / 10) * Math.PI * 2, r = 1.6 + (k % 2) * 1.4;
            this.impactVfx.shatter(e.x + Math.cos(ang) * r, 0.15, e.z + Math.sin(ang) * r, Math.cos(ang) >= 0 ? 1 : -1, 0, 4, col);
          }
          this.spawnRingVfx(
            e.x,
            e.z,
            5.4,
            Math.round(e.scaledAtk * 1.1 * phaseDmgMult),
            e.arch.kind === 'maren' ? 'frost' : 'crystal',
            vfxSt,
            col,
            true,
            false,
            e.phase >= 3
          );
          e.specialCooldown = (e.phase >= 3 ? 4.2 : 5.6) * e.cadenceMult;
          e.cooldown = 1.15 * e.cadenceMult;
        } else {
          e.cooldown =
            e.arch.attackCooldown *
            e.cadenceMult *
            (hasted ? 0.78 : 1.0) *
            (e.phase === 3 ? 0.65 : e.phase === 2 ? 0.74 : 1.0);
          if (dist <= effAttackRange + 0.8) {
            this.damagePlayer(
              e.scaledAtk * phaseDmgMult,
              vfxSt,
              e.x,
              e.z,
              e,
              Boolean(e.unblockableTelegraph)
            );
          }
          e.unblockableTelegraph = false;
        }
      }
    } else {
      ringMat.opacity = 0;
      e.cooldown = Math.max(0, e.cooldown - dt);
      if (e.arch.isBoss) {
        e.specialCooldown = Math.max(0, e.specialCooldown - dt * (e.phase >= 2 ? 1.35 : 1.0));
      }

      // Global Enemy Parry Stance entry (bounded cadence + clear golden tell + audio)
      if (e.parryStanceTimer <= 0 && e.parryCooldown <= 0 && dist <= effAttackRange + 2.4) {
        const pChance = Math.min(0.48, (e.arch.parryChance ?? 0.2) + escalaNivel(e.nivel).parryBonus);
        e.parryCooldown = (e.arch.parryCooldownBase ?? 7.0) * e.cadenceMult;
        if (Math.random() < pChance) {
          e.parryStanceTimer = e.arch.isBoss ? 0.92 : 0.78;
          this.audio.playEnemyParry(true);
          this.vfxParticles.burst(e.x, e.arch.isBoss ? 1.8 : 1.1, e.z, 0xffe680, 10, {
            speed: 2.8,
            upward: 1.6,
            life: 0.32,
          });
        }
      }

      e.saltoCd = Math.max(0, e.saltoCd - dt);
      if (e.rig && e.phase >= 2 && e.saltoCd <= 0 && dist > effAttackRange + 0.6 && dist < 12) {
        e.telegraphType = 'salto';
        e.unblockableTelegraph = false;
        e.telegraph = e.phase >= 3 ? 0.95 : 1.1;
        const b = this.currentZone?.bounds ?? { minX: -22, maxX: 22, minZ: -22, maxZ: 22 };
        const lim = (v: number, a: number, c: number) => Math.max(a + 1, Math.min(c - 1, v));
        let [tx, tz] = empujarDeColisionadores(this.currentZone, lim(px - (dx / dist) * 0.5, b.minX, b.maxX), lim(pz - (dz / dist) * 0.5, b.minZ, b.maxZ), 0.7, 1);
        if (e.arch.kind === 'rey_ciego' && this.currentZone?.id === 'alto_sello' && tz > 10.2) tz = 10.2;
        e.salto = { x0: e.x, z0: e.z, tx, tz, dur: e.telegraph };
        ringMat.color.setHex(colorJefe(e) ?? 0xff9b38);
      } else if (e.arch.isBoss && e.specialCooldown <= 0 && dist <= 15.0) {
        // Choose Custodian-specific signature power based on boss kind, phase & distance
        const useNova = e.phase >= 2 && (dist < 4.8 || Math.random() < 0.4);
        if (useNova) {
          e.telegraphType = 'nova';
          e.unblockableTelegraph = e.phase >= 3;
          ringMat.color.setHex(
            e.phase >= 3 ? 0xff2838 : colorJefe(e) ?? 0xff9b38
          );
        } else if (e.arch.kind === 'maren') {
          e.telegraphType = 'frost_spiral';
          e.unblockableTelegraph = false;
          ringMat.color.setHex(0x72e0ee);
        } else if (e.arch.kind === 'rey_ciego') {
          e.telegraphType = 'judgment_cross';
          e.unblockableTelegraph = false;
          ringMat.color.setHex(colorJefe(e) ?? 0xc858ff);
        } else {
          e.telegraphType = 'shards';
          e.unblockableTelegraph = false;
          ringMat.color.setHex(0xff9b38);
        }
        e.telegraph = e.phase === 3 ? 0.56 : e.phase === 2 ? 0.58 : 0.76;
      } else if (e.bicho && this.eligeAtaqueBicho(e, dist, Boolean(rumbo))) {
        // ya esta avisando
      } else if (dist <= effAttackRange && e.cooldown <= 0 && !e.bicho) {
        if (e.arch.isBoss) {
          e.telegraphType = e.phase >= 2 && Math.random() < (e.phase === 3 ? 0.36 : 0.28) ? 'giro' : 'weapon_slash';
          e.cadena = 0;
          e.unblockableTelegraph = false;
          ringMat.color.setHex(colorJefe(e) ?? 0xff5a4a);
        } else {
          e.telegraphType = 'melee';
          // Elites occasionally telegraph an unblockable red heavy slam (25% chance)
          e.unblockableTelegraph = Boolean(e.arch.isElite && Math.random() < 0.25);
          ringMat.color.setHex(e.unblockableTelegraph ? 0xff1e2d : 0xd94a4a);
        }
        e.telegraph = e.arch.telegraphTime * (e.telegraphType === 'giro' ? 1.35 : e.phase === 3 ? 0.9 : e.phase === 2 ? 0.95 : 1.0);
      } else if (dist <= e.arch.aggroRange && dist > effAttackRange * 0.8) {
        e.x += (dx / dist) * e.arch.speed * speedMult * dt;
        e.z += (dz / dist) * e.arch.speed * speedMult * dt;
        fijaPos(e);
      }
    }
  }
}
