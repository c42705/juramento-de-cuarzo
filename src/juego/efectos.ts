import { t as _t } from '../i18n/index';
import type { LiveEnemy } from '../systems/combat';
import * as THREE from 'three';
import { TAM_PODER_SELA, TOPE_BRILLO_SELA, creaProyectil, liberaProyectil, type Forma } from '../systems/proyectiles';
import { RIG_W, RIG_H, RIG_M_POR_PX, RIG_PAD } from '../systems/selaRig';
import type { ElementType } from '../types';
import { elementoDe } from '../data/combos';
import { elementoDeTipo } from '../systems/formas';
import { golpeRival } from '../systems/nivel';
import { disposeObject, warningTexture } from '../world/scenery';
import { golpeaGrieta } from './capillaGrieta';
import { type ActiveVfx, BOSS_CUERPO, GROUNDED_BILLBOARD_Q, createGroundedSpriteGeometry } from './comun';
import type { JuramentoGame } from '../main';

const DASH_GEO = createGroundedSpriteGeometry(RIG_W * RIG_M_POR_PX, RIG_H * RIG_M_POR_PX, RIG_PAD);
DASH_GEO.userData.shared = true;
const RING_GEO = new THREE.CircleGeometry(1, 40);
RING_GEO.rotateX(-Math.PI / 2);
RING_GEO.userData.shared = true;
const poolRingMats: THREE.MeshBasicMaterial[] = [];
const _projV = new THREE.Vector3();

function sacaRingMat(color: number): THREE.MeshBasicMaterial {
  const m = poolRingMats.pop() ?? new THREE.MeshBasicMaterial({
    map: warningTexture(),
    blending: THREE.AdditiveBlending,
    color,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  m.userData.shared = true;
  m.color.setHex(color);
  m.opacity = 0.88;
  return m;
}
export function devuelveRingMat(mesh: THREE.Object3D): boolean {
  const m = (mesh as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
  if (!m || !m.userData?.shared || (mesh as THREE.Mesh).geometry !== RING_GEO) return false;
  if (poolRingMats.length < 32) poolRingMats.push(m);
  return true;
}

/** Efectos sueltos: tajos, anillos, proyectiles, estelas y numeros flotantes */

export function projectToScreen(this: JuramentoGame, x: number, y: number, z: number): { sx: number; sy: number } | null {
  _projV.set(x, y, z).project(this.camera);
  if (_projV.z > 1) return null;
  const { w, h } = this.getStageSize();
  const sx = (_projV.x * 0.5 + 0.5) * w;
  const sy = (-_projV.y * 0.5 + 0.5) * h;
  return { sx, sy };
}

export function spawnWorldFloatingText(this: JuramentoGame,
  x: number,
  y: number,
  z: number,
  text: string,
  kind: 'normal' | 'crit' | 'weak' | 'player-hit' | 'parry' | 'guard-break' | 'block' | 'cura' = 'normal'
): void {
  const pt = this.projectToScreen(x, y, z);
  if (!pt) return;
  this.hud.spawnFloatingNumber(pt.sx, pt.sy, text, kind);
}

/** Guardia rota: BREAK, la pantalla en blanco y todo el mundo parado un instante */
export function impactoRotura(this: JuramentoGame, enemy: LiveEnemy): void {
  this.spawnWorldFloatingText(enemy.x, 2, enemy.z, _t('juego.efectos.guardia_rota'), 'guard-break');
  const grande = enemy.arch.isBoss || Boolean(enemy.esSubjefe);
  this.hitstopTimer = grande ? 0.42 : 0.3;
  this.shakeTimer = Math.max(this.shakeTimer, grande ? 0.34 : 0.24);
  this.zoomGolpe = 1;
  this.triggerHaptic(1, 180);
  this.hud.destelloBlanco();
}

const poolDashMats: THREE.MeshBasicMaterial[] = [];
export function spawnDashAfterimage(this: JuramentoGame): void {
  const tex = this.rig.snapshot();
  const mat = poolDashMats.pop() ?? new THREE.MeshBasicMaterial({
    map: tex,
    color: 0x8ef4ff,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mat.userData.shared = true;
  mat.map = tex;
  mat.opacity = 0.62;
  const ghost = new THREE.Mesh(DASH_GEO, mat);
  ghost.position.set(this.playerGroup.position.x, 0.04, this.playerGroup.position.z);
  ghost.quaternion.copy(GROUNDED_BILLBOARD_Q);
  this.vfxGroup.add(ghost);
  this.dashAfterimages.push({ mesh: ghost, life: 0.24, maxLife: 0.24 });
}
export function liberaDashMat(mesh: THREE.Object3D): void {
  const m = (mesh as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
  if (m?.userData?.shared && (mesh as THREE.Mesh).geometry === DASH_GEO && poolDashMats.length < 16) {
    poolDashMats.push(m);
  }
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
    elementoParticulas?: import('../systems/formas').ElementoParticula | 'escarcha';
    colorParticulas?: number;
    colorPropio?: boolean;
    segundaParticula?: import('../systems/formas').ElementoParticula | 'escarcha';
    color2Particulas?: number;
    statusDuration?: number;
    poiseMult?: number;
    noCombo?: boolean;
    recargaAtb?: { hecha: boolean; monto?: number };
    /** Golpe de un especial: no devuelve ATB por si mismo */
    sinAtb?: boolean;
    /** Golpe cuerpo a cuerpo basico de Sela */
    esBasico?: boolean;
    /** ya lo dibuja LegendVfx: sin particulas ni destello */
    sinVfx?: boolean;
  }
): void {
  // El tajo visible lo dibuja ImpactVfx; esto queda solo como posicion de la zona de golpe
  const slashGroup = new THREE.Object3D();
  slashGroup.visible = false;
  slashGroup.position.set(x, 0.85, z);
  slashGroup.rotation.y = Math.atan2(this.playerFacing.x, this.playerFacing.y) - Math.PI * 0.55;
  this.vfxGroup.add(slashGroup);

  const pCount = opts?.particleCount ?? 12, conMagia = opts?.carga !== undefined && elementoDe(this.progress.equippedWeapon) !== 'acero';
  const elP = opts?.elementoParticulas ?? elementoDeTipo(element);
  if (opts?.sinVfx) {
    // visual propio del especial en LegendVfx
  } else if (opts?.elementoParticulas) {
    // golpe propio del arma: formas lisas del JSON con sus colores de comun.ts
    const c1 = opts.colorParticulas ?? color;
    this.vfxParticles.burst(x, 0.95, z, c1, pCount, { speed: 4.8, upward: 2.2, life: 0.38, elemento: opts.elementoParticulas, colorPropio: opts.colorPropio });
    if (opts.segundaParticula) {
      this.vfxParticles.burst(x, 1.05, z, opts.color2Particulas ?? c1, Math.max(4, Math.round(pCount * 0.55)), {
        speed: 6.0, upward: 2.8, life: 0.34, elemento: opts.segundaParticula, colorPropio: opts.colorPropio,
      });
    }
    this.vfxParticles.flash(x, 1.4, z, c1, 4, 0.14);
  } else {
    if (!conMagia) this.vfxParticles.burst(x, 0.95, z, color, pCount, { speed: 4.8, upward: 2.2, life: 0.38, elemento: elP });
    if (opts?.sparkHex && !conMagia) {
      this.vfxParticles.burst(x, 1.05, z, opts.sparkHex, Math.max(6, Math.round(pCount * 0.5)), {
        speed: 6.0,
        upward: 2.8,
        life: 0.34,
        elemento: elP,
      });
    }
    if (!conMagia) this.vfxParticles.flash(x, 1.4, z, color, 4, 0.14);
  }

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
    statusDuration: opts?.statusDuration,
    poiseMult: opts?.poiseMult,
    noCombo: opts?.noCombo,
    recargaAtb: opts?.recargaAtb,
    sinAtb: opts?.sinAtb,
    sinVfx: opts?.sinVfx,
    esBasico: opts?.esBasico,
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
  ignoresDefRatio?: number,
  sinAtb = false
): void {
  const mat = sacaRingMat(color);
  const mesh = new THREE.Mesh(RING_GEO, mat);
  mesh.scale.setScalar(radius * 0.35);
  mesh.position.set(x, 0.35, z);
  this.vfxGroup.add(mesh);

  this.vfxParticles.ringBurst(x, 0.45, z, radius, color, 26, { elemento: elementoDeTipo(element), protegido: !fromEnemy });
  this.vfxParticles.flash(x, 1.8, z, color, 26, 0.32);

  const owner = fromEnemy ? this.atacante : undefined;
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
    owner,
    castigo: owner ? golpeRival(owner.nivel, this.progress.level) : undefined,
    breaksParry,
    unblockable,
    colorHex: color,
    sinAtb,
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
  forma?: Forma,
  extra?: { statusDuration?: number; poiseMult?: number; noCombo?: boolean; recargaAtb?: { hecha: boolean; monto?: number }; sinAtb?: boolean; elementoParticulas?: import('../systems/formas').ElementoParticula | 'escarcha'; colorPropio?: boolean; sinVfx?: boolean }
): void {
  const sinVfx = Boolean(extra?.sinVfx);
  const esc = fromEnemy ? 1 : TAM_PODER_SELA;
  const tamBase = forma === 'ola' ? 2.3 : fromEnemy ? 1.25 : 1.6;
  const mesh: THREE.Object3D = sinVfx ? new THREE.Object3D() : creaProyectil(element, color, vx, vz, tamBase * esc, this.camera.quaternion, forma, fromEnemy ? undefined : TOPE_BRILLO_SELA);
  mesh.position.set(x, 0.95, z);
  this.vfxGroup.add(mesh);

  if (!sinVfx) {
    this.vfxParticles.burst(x, 1.0, z, color, 8, { speed: 2.8, upward: 1.4, life: 0.32, elemento: extra?.elementoParticulas ?? elementoDeTipo(element), colorPropio: extra?.colorPropio, protegido: !fromEnemy, escalaTam: esc });
    if (!fromEnemy) {
      this.vfxParticles.flash(x, 1.5, z, color, 18, 0.22);
    }
  }

  const owner = fromEnemy ? this.atacante : undefined;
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
    owner,
    castigo: owner ? golpeRival(owner.nivel, this.progress.level) : undefined,
    breaksParry,
    unblockable,
    colorHex: color,
    statusDuration: extra?.statusDuration,
    poiseMult: extra?.poiseMult,
    noCombo: extra?.noCombo,
    recargaAtb: extra?.recargaAtb,
    sinAtb: extra?.sinAtb,
    sinVfx,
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
  this.vfxParticles.burst(x, 0.8, z, filo, 12, { speed: 6.2, upward: 2.6, life: 0.42, elemento: elementoDeTipo(element) });

  const owner = this.atacante;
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
    owner,
    castigo: owner ? golpeRival(owner.nivel, this.progress.level) : undefined,
    unblockable,
    colorHex: color,
  });
}

const _vfxCopia: ActiveVfx[] = [];

export function updateVfx(this: JuramentoGame, dt: number): void {
  this.updateBossDrops(dt);
  this.updateCoinPickups(dt);
  this.relampago.update(dt, this.camera, this.getStageSize().h);
  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;

  const n = this.vfxList.length;
  if (n === 0) return;
  _vfxCopia.length = n;
  for (let i = 0; i < n; i++) _vfxCopia[i] = this.vfxList[i];
  try {
    for (let i = 0; i < n; i++) {
      const v = _vfxCopia[i];
      if (v.retirado) continue;
      v.life -= dt;
      v.mesh.position.x += v.vx * dt;
      v.mesh.position.z += v.vz * dt;
      if (v.expand) {
        const progress = 1 - v.life / v.maxLife;
        v.mesh.scale.setScalar(v.radius * (0.35 + progress * 0.9));
      } else if (v.vx !== 0 || v.vz !== 0) {
        const u = ((v.mesh as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms;
        if (u?.uForma) u.uT.value += dt;
        else if (!v.fromEnemy || !(v.mesh instanceof THREE.Group)) v.mesh.rotation.y += dt * 8;
        if (!v.sinVfx && Math.random() < 0.45 && v.colorHex) {
          this.vfxParticles.burst(v.mesh.position.x, 0.9, v.mesh.position.z, v.colorHex, 1, {
            speed: 0.9,
            upward: 0.6,
            gravity: 1.5,
            life: 0.25,
            spread: 0.15,
            elemento: elementoDeTipo(v.element),
            protegido: !v.fromEnemy,
          });
        }
      }

      if (!v.fromEnemy && v.damage > 0) {
        this.golpeaMazmorra(v);
        golpeaGrieta(this, v);
      }
      if (this.paraMazmorra(v)) v.life = 0;

      if (v.fromEnemy && v.owner?.dead && v.owner.arch.isBoss) {
        v.life = 0;
      } else if (v.damage > 0) {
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
                Boolean(v.unblockable),
                v.castigo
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
                statusDuration: v.statusDuration,
                poiseMult: v.poiseMult,
                noCombo: v.noCombo,
                sinImpacto: v.sinVfx,
                sinAtb: v.sinAtb,
              });
              if (v.recargaAtb && !v.recargaAtb.hecha) {
                v.recargaAtb.hecha = true;
                this.progress.atb = Math.min(this.maxAtb, this.progress.atb + (v.recargaAtb.monto ?? 0.5));
              }
            }
          }
        }
      }

      if (v.life <= 0) {
        const idx = this.vfxList.indexOf(v);
        if (idx >= 0) {
          this.vfxGroup.remove(v.mesh);
          if (!liberaProyectil(v.mesh) && !devuelveRingMat(v.mesh)) disposeObject(v.mesh);
          this.vfxList.splice(idx, 1);
        }
        v.retirado = true;
      }
    }
  } finally {
    _vfxCopia.length = 0;
  }
}
