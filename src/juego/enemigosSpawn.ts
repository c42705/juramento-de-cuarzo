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
import { ATLAS_BICHO, atlasSubjefeDe, esSubjefeBicho } from '../systems/bichoRig';
import { creaBicho, LUZ_BICHO } from './bichos';
import { atlasJefe, brilloCristal, creaRig } from '../systems/jefeRig';
import type { ElementType, StatusType } from '../types';
import { warningTexture, addRimLight } from '../world/scenery';
import { SPRITE_BOTTOM_PAD, BOSS_TALLA, BOSS_ALCANCE, BOSS_CUERPO, GROUNDED_BILLBOARD_Q, createGroundedSpriteGeometry, createContactShadow, createOcclusionSilhouetteMaterial, colorJefe, BRILLO, COLOR_DESPERTAR, CADENA, empujarDeColisionadores } from './comun';
import { SALITRE_ENEMIGO, esJefeOSubjefe } from '../data/especiales';
import type { JuramentoGame } from '../main';
import { cargaTexturaSprite } from './escena';

const TELEGRAPH_GEO = new THREE.CircleGeometry(1, 40);
TELEGRAPH_GEO.rotateX(-Math.PI / 2);
TELEGRAPH_GEO.userData.shared = true;
const PARRY_RING_GEO_COMMON = new THREE.TorusGeometry(0.82, 0.06, 8, 24);
PARRY_RING_GEO_COMMON.rotateX(Math.PI / 2);
PARRY_RING_GEO_COMMON.userData.shared = true;
const PARRY_RING_GEO_BOSS = new THREE.TorusGeometry(1.45, 0.06, 8, 24);
PARRY_RING_GEO_BOSS.rotateX(Math.PI / 2);
PARRY_RING_GEO_BOSS.userData.shared = true;
const REPULSION_RING_GEO = new THREE.RingGeometry(3.45, 4.3, 40);
REPULSION_RING_GEO.rotateX(-Math.PI / 2);
REPULSION_RING_GEO.userData.shared = true;
const PARRY_RING_MAT = new THREE.MeshBasicMaterial({
  color: 0xffe680,
  transparent: true,
  opacity: 0.78,
  depthWrite: false,
});
PARRY_RING_MAT.userData.shared = true;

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
  const rutaTex = rig ? atlasJefe(arch.kind, 1) : bicho ? (esSubjefeBicho(arch.kind) ? atlasSubjefeDe(arch.kind) : ATLAS_BICHO) : arch.spritePath;
  const tex = this.spriteTexCache.get(rutaTex) ?? cargaTexturaSprite.call(this, rutaTex);
  const pad = SPRITE_BOTTOM_PAD[arch.spritePath] ?? 0.06;
  const mat = new THREE.MeshStandardMaterial({
    map: tex ?? null,
    color: noche ? new THREE.Color(noche.luz).lerp(new THREE.Color(0xffffff), 0.4) : arch.tintHex ?? 0xffffff,
    transparent: true,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    forceSinglePass: true,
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

  // Telegraph ring on ground (compartido y oculto cuando opacity = 0)
  const tMat = new THREE.MeshBasicMaterial({
    map: warningTexture(),
    color: 0xd94a4a,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    depthWrite: false,
  });
  const tRing = new THREE.Mesh(TELEGRAPH_GEO, tMat);
  tRing.scale.setScalar(arch.attackRange);
  tRing.position.y = arch.isBoss ? 0.27 : 0.06; // por encima de las tarimas
  tRing.visible = false;
  g.add(tRing);

  // Golden-silver Parry Stance tell ring (global enemy parry telegraph)
  const pMat = PARRY_RING_MAT.clone();
  const parryTellRing = new THREE.Mesh(arch.isBoss ? PARRY_RING_GEO_BOSS : PARRY_RING_GEO_COMMON, pMat);
  parryTellRing.position.y = arch.isBoss ? 1.0 : 0.95;
  if (arch.isBoss) parryTellRing.scale.setScalar(0.7);
  parryTellRing.visible = false;
  g.add(parryTellRing);

  // Physical Repulsion Field ring for Boss Phase 1 -> Phase 2 kneeling transition
  let repulsionRing: THREE.Mesh | undefined;
  if (arch.isBoss) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0x72e0ee,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    repulsionRing = new THREE.Mesh(REPULSION_RING_GEO, rMat);
    repulsionRing.position.y = 0.09;
    repulsionRing.visible = false;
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
    esEnemigo: true,
    esJefe: arch.isBoss,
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

