import * as THREE from 'three';
import { creaProyectil, type Forma } from '../systems/proyectiles';
import { RIG_W, RIG_H, RIG_M_POR_PX, RIG_PAD } from '../systems/selaRig';
import type { ElementType } from '../types';
import { elementoDe } from '../data/combos';
import { warningTexture } from '../world/scenery';
import { type ActiveVfx, BOSS_CUERPO, GROUNDED_BILLBOARD_Q, createGroundedSpriteGeometry } from './comun';
import type { JuramentoGame } from '../main';

/** Efectos sueltos: tajos, anillos, proyectiles, estelas y numeros flotantes */

export function projectToScreen(this: JuramentoGame, x: number, y: number, z: number): { sx: number; sy: number } | null {
  const v = new THREE.Vector3(x, y, z);
  v.project(this.camera);
  if (v.z > 1) return null;
  const { w, h } = this.getStageSize();
  const sx = (v.x * 0.5 + 0.5) * w;
  const sy = (-v.y * 0.5 + 0.5) * h;
  return { sx, sy };
}

export function spawnWorldFloatingText(this: JuramentoGame,
  x: number,
  y: number,
  z: number,
  text: string,
  kind: 'normal' | 'crit' | 'weak' | 'player-hit' | 'parry' | 'guard-break' | 'block' = 'normal'
): void {
  const pt = this.projectToScreen(x, y, z);
  if (!pt) return;
  this.hud.spawnFloatingNumber(pt.sx, pt.sy, text, kind);
}

export function spawnDashAfterimage(this: JuramentoGame): void {
  const tex = this.rig.snapshot();
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    color: 0x8ef4ff,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ghost = new THREE.Mesh(
    createGroundedSpriteGeometry(RIG_W * RIG_M_POR_PX, RIG_H * RIG_M_POR_PX, RIG_PAD),
    mat
  );
  ghost.position.set(this.playerGroup.position.x, 0.04, this.playerGroup.position.z);
  ghost.quaternion.copy(GROUNDED_BILLBOARD_Q);
  this.vfxGroup.add(ghost);
  this.dashAfterimages.push({ mesh: ghost, life: 0.24, maxLife: 0.24 });
}

export function spawnSlashVfx(this: JuramentoGame,
  x: number,
  z: number,
  radius: number,
  damage: number,
  element: ElementType,
  appliesStatus: ActiveVfx['appliesStatus'],
  color: number,
  opts?: {
    coreHex?: number;
    sparkHex?: number;
    particleCount?: number;
    sourceComboStep?: number;
    breaksParry?: boolean;
    carga?: number;
    remate?: number;
  }
): void {
  const slashGroup = new THREE.Group();
  const outerGeo = new THREE.RingGeometry(radius * 0.82, radius, 24, 1, 0, Math.PI * 1.18);
  outerGeo.rotateX(-Math.PI / 2);
  const outerMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  slashGroup.add(new THREE.Mesh(outerGeo, outerMat));

  const coreGeo = new THREE.RingGeometry(radius * 0.9, radius * 0.95, 24, 1, 0.06, Math.PI * 1.04);
  coreGeo.rotateX(-Math.PI / 2);
  const coreMat = new THREE.MeshBasicMaterial({
    color: opts?.coreHex ?? 0xffffff,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.position.y = 0.05;
  slashGroup.add(coreMesh);

  // El tajo visible lo dibuja ImpactVfx; esto queda solo como zona de golpe
  slashGroup.visible = false;
  slashGroup.position.set(x, 0.85, z);
  slashGroup.rotation.y = Math.atan2(this.playerFacing.x, this.playerFacing.y) - Math.PI * 0.55;
  this.vfxGroup.add(slashGroup);

  const pCount = opts?.particleCount ?? 12, conMagia = opts?.carga !== undefined && elementoDe(this.progress.equippedWeapon) !== 'acero';
  if (!conMagia) this.vfxParticles.burst(x, 0.95, z, color, pCount, { speed: 4.8, upward: 2.2, life: 0.38 });
  if (opts?.sparkHex && !conMagia) {
    this.vfxParticles.burst(x, 1.05, z, opts.sparkHex, Math.max(6, Math.round(pCount * 0.5)), {
      speed: 6.0,
      upward: 2.8,
      life: 0.34,
    });
  }
  if (!conMagia) this.vfxParticles.flash(x, 1.4, z, color, 4, 0.14);

  this.vfxList.push({
    mesh: slashGroup,
    vx: 0,
    vz: 0,
    life: 0.2,
    maxLife: 0.2,
    radius,
    damage,
    element,
    appliesStatus,
    hitIds: new Set(),
    sourceComboStep: opts?.sourceComboStep,
    breaksParry: opts?.breaksParry,
    carga: opts?.carga,
    remate: opts?.remate,
    colorHex: color,
  });
}

export function spawnRingVfx(this: JuramentoGame,
  x: number,
  z: number,
  radius: number,
  damage: number,
  element: ElementType,
  appliesStatus: ActiveVfx['appliesStatus'],
  color: number,
  fromEnemy = false,
  breaksParry = false,
  unblockable = false,
  secondaryStatus?: ActiveVfx['secondaryStatus'],
  ignoresDefRatio?: number
): void {
  const geo = new THREE.CircleGeometry(radius, 40);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: warningTexture(),
    blending: THREE.AdditiveBlending,
    color,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, 0.35, z);
  this.vfxGroup.add(mesh);

  this.vfxParticles.ringBurst(x, 0.45, z, radius, color, 26);
  this.vfxParticles.flash(x, 1.8, z, color, 26, 0.32);

  this.vfxList.push({
    mesh,
    vx: 0,
    vz: 0,
    life: 0.36,
    maxLife: 0.36,
    radius,
    damage,
    element,
    appliesStatus,
    secondaryStatus,
    ignoresDefRatio,
    hitIds: new Set(),
    expand: true,
    fromEnemy,
    owner: fromEnemy ? this.atacante : undefined,
    breaksParry,
    unblockable,
    colorHex: color,
  });
}

export function spawnProjectileVfx(this: JuramentoGame,
  x: number,
  z: number,
  vx: number,
  vz: number,
  life: number,
  radius: number,
  damage: number,
  element: ElementType,
  appliesStatus: ActiveVfx['appliesStatus'],
  color: number,
  fromEnemy = false,
  breaksParry = false,
  unblockable = false,
  forma?: Forma
): void {
  const mesh = creaProyectil(element, color, vx, vz, forma === 'ola' ? 2.3 : fromEnemy ? 1.25 : 1.6, this.camera.quaternion, forma);
  mesh.position.set(x, 0.95, z);
  this.vfxGroup.add(mesh);

  this.vfxParticles.burst(x, 1.0, z, color, 8, { speed: 2.8, upward: 1.4, life: 0.32 });
  if (!fromEnemy) {
    this.vfxParticles.flash(x, 1.5, z, color, 18, 0.22);
  }

  this.vfxList.push({
    mesh,
    vx,
    vz,
    life,
    maxLife: life,
    radius,
    damage,
    element,
    appliesStatus,
    hitIds: new Set(),
    fromEnemy,
    owner: fromEnemy ? this.atacante : undefined,
    breaksParry,
    unblockable,
    colorHex: color,
  });
}

export function spawnBossWeaponSlashVfx(this: JuramentoGame,
  x: number,
  z: number,
  dirX: number,
  dirZ: number,
  radius: number,
  damage: number,
  element: ElementType,
  appliesStatus: ActiveVfx['appliesStatus'],
  color: number,
  unblockable = false
): void {
  const slashGroup = new THREE.Group();
  slashGroup.position.set(x, 1.15, z);
  slashGroup.rotation.y = Math.atan2(dirX, dirZ) - Math.PI * 0.62;
  this.vfxGroup.add(slashGroup);

  const lado = dirX < 0 ? -1 : 1, alto = Math.max(1, radius * 0.36), filo = unblockable ? 0xff3b42 : color;
  this.impactVfx.crescent(x - dirX * radius * 0.35, alto, z - dirZ * radius * 0.35 + 0.25, lado, radius * 0.95, 2.35, -0.95, filo);
  this.impactVfx.dust(x + dirX * 0.6, z + dirZ * 0.6, lado, 4);
  this.vfxParticles.burst(x, 0.8, z, filo, 12, { speed: 6.2, upward: 2.6, life: 0.42 });

  this.vfxList.push({
    mesh: slashGroup,
    vx: dirX * 2.4,
    vz: dirZ * 2.4,
    life: 0.26,
    maxLife: 0.26,
    radius: radius * 0.92,
    damage,
    element,
    appliesStatus,
    hitIds: new Set(),
    fromEnemy: true,
    owner: this.atacante,
    unblockable,
    colorHex: color,
  });
}

export function updateVfx(this: JuramentoGame, dt: number): void {
  this.updateBossDrops(dt);
  this.updateCoinPickups(dt);
  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;

  for (let i = this.vfxList.length - 1; i >= 0; i--) {
    const v = this.vfxList[i];
    v.life -= dt;
    v.mesh.position.x += v.vx * dt;
    v.mesh.position.z += v.vz * dt;
    if (v.expand) {
      const progress = 1 - v.life / v.maxLife;
      v.mesh.scale.setScalar(0.35 + progress * 0.9);
    } else if (v.vx !== 0 || v.vz !== 0) {
      const u = ((v.mesh as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms;
      if (u?.uForma) u.uT.value += dt;
      else if (!v.fromEnemy || !(v.mesh instanceof THREE.Group)) v.mesh.rotation.y += dt * 8;
      if (Math.random() < 0.45 && v.colorHex) {
        this.vfxParticles.burst(v.mesh.position.x, 0.9, v.mesh.position.z, v.colorHex, 1, {
          speed: 0.9,
          upward: 0.6,
          gravity: 1.5,
          life: 0.25,
          spread: 0.15,
        });
      }
    }

    if (!v.fromEnemy && v.damage > 0) this.golpeaMazmorra(v);
    if (this.paraMazmorra(v)) v.life = 0;

    if (v.damage > 0) {
      if (v.fromEnemy) {
        if (!v.hitIds.has('player')) {
          const d = Math.hypot(px - v.mesh.position.x, pz - v.mesh.position.z);
          const effR = v.expand ? v.radius * (0.45 + (1 - v.life / v.maxLife) * 0.65) : v.radius + 0.55;
          if (d <= effR && this.lineaLibre(v.mesh.position.x, v.mesh.position.z, px, pz)) {
            v.hitIds.add('player');
            this.damagePlayer(
              v.damage,
              v.appliesStatus,
              v.owner?.x ?? v.mesh.position.x,
              v.owner?.z ?? v.mesh.position.z,
              v.owner,
              Boolean(v.unblockable)
            );
          }
        }
      } else {
        for (const e of this.enemies) {
          if (e.dead || v.hitIds.has(e.id)) continue;
          const d = Math.hypot(e.x - v.mesh.position.x, e.z - v.mesh.position.z);
          const bossBonus = e.arch.isBoss ? BOSS_CUERPO[e.phase - 1] : 0.55;
          if (d <= v.radius + bossBonus && this.lineaLibre(v.vx || v.vz ? v.mesh.position.x : px, v.vx || v.vz ? v.mesh.position.z : pz, e.x, e.z)) {
            v.hitIds.add(e.id);
            this.damageEnemy(e, v.damage, v.element, v.appliesStatus, false, {
              sourceComboStep: v.sourceComboStep,
              carga: v.carga,
              remate: v.remate,
              breaksParry: v.breaksParry,
              secondaryStatus: v.secondaryStatus,
              ignoresDefRatio: v.ignoresDefRatio,
            });
          }
        }
      }
    }

    if (v.life <= 0) {
      this.vfxGroup.remove(v.mesh);
      const mat = (v.mesh as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
      if (mat?.uniforms?.uForma) mat.dispose();
      this.vfxList.splice(i, 1);
    }
  }
}
