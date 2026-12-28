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

export function visualEnemigo(g: JuramentoGame, e: LiveEnemy, dt: number): void {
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
        mat.emissiveIntensity = e.bicho ? LUZ_BICHO[figuraBicho(e.arch.kind)!] + (e.nocturno ? 0.3 + Math.sin(g.relojJefe.value * 2.6) * 0.12 : 0) : 0;
      }
    }

}
