import type { JuramentoGame } from '../main';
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
import { cargaTexturaSprite } from './escena';

export function faseTransicionJefe(g: JuramentoGame, e: LiveEnemy, px: number, pz: number, dt: number): boolean {
    // Boss Phase 1 -> Phase 2 Kneeling Transition: anim_kneel_down, invulnerable,
    // physical repulsion field pushing Sela gently away, 5.0s wait after voice -> 2x HP refill & Phase 2 awakening!
    if (
      e.arch.isBoss &&
      (e.phaseTransitionState === 'kneeling_voice' || e.phaseTransitionState === 'kneeling_wait')
    ) {
      const nowSec = g.relojJefe.value;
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
      const lleno = g.recarga(e, dt, p2Col);
      mat.emissive.setHex(p2Col);
      mat.emissiveIntensity = 0.12 + lleno * 0.6 + Math.sin(nowSec * (6 + 10 * lleno)) * 0.16 * (0.4 + lleno);

      // Visible pulsing physical repulsion field ring
      if (e.repulsionRing) {
        e.repulsionRing.visible = true;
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
        const bounds = g.currentZone?.bounds ?? { minX: -22, maxX: 22, minZ: -22, maxZ: 22 };
        g.playerGroup.position.x = Math.max(
          bounds.minX + 1,
          Math.min(bounds.maxX - 1, g.playerGroup.position.x + dirX * pushStep)
        );
        g.playerGroup.position.z = Math.max(
          bounds.minZ + 1,
          Math.min(bounds.maxZ - 1, g.playerGroup.position.z + dirZ * pushStep)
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
            e.repulsionRing.visible = false;
          }
          const nextOv = (e.arch.kind === 'rey_ciego' ? 24 : 30) - (destino === 3 ? (e.arch.kind === 'rey_ciego' ? 6 : 8) : 0);
          e.overloadTimer = Math.max(nextOv, e.overloadTimer);
          e.maxOverloadTime = nextOv;
          g.vesteJefe(e);
          e.rig?.rugido(destino === 3 ? 1.2 : 1.5);
          e.cooldown = destino === 3 ? 1.3 : 1.6;
          g.audio.playBossPhaseBgm(destino, e.arch.kind);
          g.audio.suena('jefe_fase', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('boss_phase'));
          if (destino === 3 && isCustodianKind(e.arch.kind)) g.audio.playCustodianVoice(e.arch.kind, 'phase3', 3);
          g.shakeTimer = 0.45;
          g.hitstopTimer = 0.08;
          g.impactVfx.ring(e.x, e.z, e.talla * 3, p2Col);
          g.impactVfx.dust(e.x, e.z, 1, 4);
          g.impactVfx.dust(e.x, e.z, -1, 4);
          g.vfxParticles.ringBurst(e.x, 0.7, e.z, 7.0, p2Col, 54);
          g.vfxParticles.flash(e.x, 2.9, e.z, p2Col, 48, 0.54);
          g.hud.toast(`${e.arch.name} · ¡${e.arch.phaseNames?.[destino - 1] ?? _t('juego.enemigos.fase') + 'I'.repeat(destino)}!`, 3.0);
        }
      }
      return true;
    }

  return false;
}
