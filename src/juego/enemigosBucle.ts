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

export function colocaEnemigo(g: JuramentoGame, e: LiveEnemy): void {
  if (g.currentZone) {
    const r = e.arch.isBoss ? 0.65 : 0.45;
    const [fx, fz] = empujarDeColisionadores(g.currentZone, e.x, e.z, r, 0.6);
    e.x = fx;
    e.z = fz;
    if (e.arch.kind === 'rey_ciego' && g.currentZone.id === 'alto_sello' && e.z > 10.2) {
      e.z = 10.2;
    }
  }
  e.group.position.set(e.x, 0, e.z);
}

export function enemigoPasivo(g: JuramentoGame, e: LiveEnemy): boolean {
  if (!e.pasiva) return false;
  colocaEnemigo(g, e);
  e.spriteMesh.quaternion.copy(GROUNDED_BILLBOARD_Q);
  if (e.silhouetteMesh) e.silhouetteMesh.quaternion.copy(e.spriteMesh.quaternion);
  return true;
}

export function enemigoMuerto(g: JuramentoGame, e: LiveEnemy, dt: number): boolean {
  if (!e.dead) return false;
  if (e.statusParticles) {
    e.statusParticles.emitting = false;
    e.statusParticles.update(dt);
  }
  return true;
}
