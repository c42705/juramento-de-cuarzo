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

import { spawnEnemy, syncArenaNpcsForBossBattle, hasActiveBoss, getActiveBoss, getActiveSubjefe } from './enemigosSpawn';
export { spawnEnemy, syncArenaNpcsForBossBattle, hasActiveBoss, getActiveBoss, getActiveSubjefe };
import { tickEstadoEnemigo } from './enemigosEstados';
import { faseTransicionJefe } from './enemigosFase';
import { visualEnemigo } from './enemigosVisual';
import { sobrecargaJefe } from './enemigosSobrecarga';
import { colocaEnemigo, enemigoPasivo, enemigoMuerto } from './enemigosBucle';
import { resuelveInicioAscenso } from './ascenso';

export function updateEnemies(this: JuramentoGame, dt: number): void {
  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;
  for (const e of this.enemies) {
    if (e.dead) continue;
    if (enemigoPasivo(this, e)) continue;

    // Brief weapon-swing lunge & sprite tilt when a boss executes a sword/weapon cleave
    let swingTiltZ = 0;
    if (e.lungeTimer && e.lungeTimer > 0) {
      e.lungeTimer = Math.max(0, e.lungeTimer - dt);
      const lungeSpeed = e.phase === 3 ? 11.5 : e.phase === 2 ? 9.5 : 8.0;
      e.x += (e.lungeDirX ?? 0) * lungeSpeed * dt;
      e.z += (e.lungeDirZ ?? 0) * lungeSpeed * dt;
      colocaEnemigo(this, e);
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
      colocaEnemigo(this, e);
      const damp = Math.exp(-8.5 * dt);
      e.kbVx *= damp;
      e.kbVz *= damp;
    } else {
      e.kbVx = 0;
      e.kbVz = 0;
    }

    if (e.temple) e.temple = Math.max(0, e.temple - dt);

    tickEstadoEnemigo(this, e, dt);
    if (enemigoMuerto(this, e, dt)) continue;

    if (faseTransicionJefe(this, e, px, pz, dt)) continue;
    visualEnemigo(this, e, dt);
    this.atacante = e;
    // El Rey Ciego aguarda en su camara mientras Sela permanezca en la antesala segura (z > 11)
    if (e.arch.kind === 'rey_ciego' && this.currentZone?.id === 'alto_sello' && pz > 11.0 && e.telegraph <= 0) {
      (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
      e.telegraphRing.visible = false;
      if (e.parryTellRing) { (e.parryTellRing.material as THREE.MeshBasicMaterial).opacity = 0; e.parryTellRing.visible = false; }
      e.parryStanceTimer = 0;
      continue;
    }
    const frozen = hasStatus(e.statuses, 'frozen');
    const chilled = hasStatus(e.statuses, 'chill');
    const staggered = hasStatus(e.statuses, 'stagger');
    const hasted = hasStatus(e.statuses, 'haste');

    sobrecargaJefe(this, e, px, pz, dt);
    // Enemy Parry Stance Tell visual & timer (all enemies: common, elite, boss)
    if (e.parryStanceTimer > 0) {
      e.parryStanceTimer = Math.max(0, e.parryStanceTimer - dt);
      if (e.parryTellRing) {
        e.parryTellRing.visible = true;
        (e.parryTellRing.material as THREE.MeshBasicMaterial).opacity =
          0.55 + Math.sin(this.relojJefe.value * 25) * 0.35;
        e.parryTellRing.rotation.y += dt * 6.5;
      }
    } else if (e.parryTellRing) {
      (e.parryTellRing.material as THREE.MeshBasicMaterial).opacity = 0;
      e.parryTellRing.visible = false;
    }
    if (e.parryCooldown > 0) {
      e.parryCooldown = Math.max(0, e.parryCooldown - dt);
    }

    if (frozen || staggered) {
      (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
      e.telegraphRing.visible = false;
      e.telegraph = 0;
      e.parryStanceTimer = 0;
      if (e.parryTellRing) { (e.parryTellRing.material as THREE.MeshBasicMaterial).opacity = 0; e.parryTellRing.visible = false; }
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

    // Inicio de pelea contra custodio o subjefe: resuelve el cobro de Ascenso una sola vez
    if ((e.arch.isBoss || e.esSubjefe) && dist <= e.arch.aggroRange) {
      resuelveInicioAscenso(this, e);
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
      e.telegraphRing.visible = true;
      const eraBicho = Boolean(e.ataque);
      if (e.ataque) this.avisaBicho(e, dt);
      if (e.rig?.preparando && e.telegraph <= e.rig.pega) e.rig.soltar();
      if (e.rig) e.telegraphRing.scale.setScalar(e.telegraphType === 'salto' ? 1.05 * BOSS_CUERPO[e.phase - 1] * 1.6 : e.arch.attackRange * phaseReachMult);
      if (e.telegraphType === 'salto' && e.salto) {
        const s = e.salto, q = Math.max(0, Math.min(1, (1 - e.telegraph / s.dur - 0.38) / 0.62));
        e.x = s.x0 + (s.tx - s.x0) * q;
        e.z = s.z0 + (s.tz - s.z0) * q;
        e.aire = Math.sin(Math.PI * Math.pow(q, 0.85)) * (1.2 + e.talla * 0.45);
        colocaEnemigo(this, e);
        e.telegraphRing.position.set(s.tx - e.x, 0.27, s.tz - e.z);
      } else if (e.telegraphType === 'giro' || e.telegraphType === 'verdugo') {
        const paso = Math.min(Math.max(0, dist - 0.6), e.arch.speed * (e.telegraphType === 'giro' ? 0.55 : 0.8) * dt) / Math.max(0.001, dist);
        e.x += dx * paso;
        e.z += dz * paso;
        colocaEnemigo(this, e);
      }
      if (e.telegraph <= 0) {
        ringMat.opacity = 0;
        e.telegraphRing.visible = false;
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
        if (eraBicho && !e.ataque) {
          // aviso cancelado por choque (pilar, muro o brasero): el anillo ya se oculto y este cuadro no golpea
        } else if (e.ataque) this.golpeaBicho(e, dist, vfxSt);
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
            const ang = (k / count) * Math.PI * 2 + this.relojJefe.value * 2;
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
      e.telegraphRing.visible = false;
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
        colocaEnemigo(this, e);
      }
    }
  }
}
