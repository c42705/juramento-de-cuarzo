import * as THREE from 'three';
import type { StatusInstance, StatusType } from '../types';
import { ATLAS_FORMAS, CODIGO_FORMA, CONFIG_NEUTRA, FORMA, GLSL_FORMAS, codigoDeForma, configDeElemento, type ElementoParticula } from './formas';

import { loadStatusParticleTextures, STATUS_PARTICLE_PRESETS, type StatusParticlePreset, type StatusParticleTextures, type StatusVisualKind } from './statusParticlesPresets';
export { loadStatusParticleTextures, STATUS_PARTICLE_PRESETS } from './statusParticlesPresets';
export type { StatusParticlePreset, StatusParticleTextures, StatusVisualKind } from './statusParticlesPresets';
import { createBillboardLayer, liberaBillboardLayer } from './statusParticlesBillboard';
import { escalaEstadoEnemigo, registraRigEstadoEnemigo, reportaVivasStatusDelta } from './presupuestoVfx';

const ELEMENTO_ESTADO: Record<StatusVisualKind, ElementoParticula | 'sangre'> = {
  burn: 'fuego', chill: 'hielo', frozen: 'hielo', marked: 'noche', poison: 'cuarzo',
  stagger: 'oro', haste: 'oro', brine: 'cuarzo', petrify: 'oro', silence: 'noche', bleed: 'sangre',
};
const cantidadDeEstado = (kind: StatusVisualKind): number => {
  const el = ELEMENTO_ESTADO[kind];
  return el === 'sangre' ? 1 : configDeElemento(el).cantidad;
};

interface SimParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  angle: number;
  angularVel: number;
  baseScale: number;
  preset: StatusParticlePreset;
  frameOffset: number;
  forma: number;
  giro: number;
  brillo: number;
  seed: number;
}

export interface StatusRigConfig {
  /** Base flame/wisp pool count (12-24 Sela/enemies, 28-45 bosses) */
  baseAmount: number;
  /** Secondary additive spark pool count */
  sparkAmount: number;
  /** Emission volume shape wrapping torso/shoulders */
  emissionShape?: 'box' | 'sphere';
  /** Box extents (full width, height, depth) in local character space */
  boxSize: [number, number, number];
  /** Vertical center of emission volume (torso/shoulders height) */
  centerY: number;
  /** Quad size multiplier for larger bosses */
  sizeMultiplier?: number;
  /** true para rigs de enemigos (entran al cupo compartido con muchos afectados) */
  esEnemigo?: boolean;
  esJefe?: boolean;
}

const _cStart = new THREE.Color();
const _cMid = new THREE.Color();
const _cEnd = new THREE.Color();
const _cOut = new THREE.Color();
const ATTR_DINAMICOS = ['aOffset', 'aColor', 'aParams'] as const;
const ATTR_ESTATICOS = ['aForma', 'aExtra'] as const;
function primerLibre(lista: SimParticle[]): SimParticle | undefined {
  for (let i = 0; i < lista.length; i++) if (!lista[i].active) return lista[i];
  return undefined;
}
export class StatusParticleRig {
  readonly group = new THREE.Group();
  emitting = false;

  private readonly cfg: Required<StatusRigConfig>;
  private scaleMult = 1.0;
  private activeKinds: StatusVisualKind[] = [];
  private kindCursor = 0;

  // Base layer (flame/wisp flipbook)
  private baseParticles: SimParticle[] = [];
  private baseLayer: ReturnType<typeof createBillboardLayer>;
  private baseSpawnAccum = 0;

  // Secondary layer (additive sparks/embers/crystals)
  private sparkParticles: SimParticle[] = [];
  private sparkLayer: ReturnType<typeof createBillboardLayer>;
  private sparkSpawnAccum = 0;
  private sparkDirty = false;
  private ultimasVivas = 0;
  private disposed = false;

  constructor(_textures: StatusParticleTextures, config: StatusRigConfig) {
    this.cfg = {
      baseAmount: config.baseAmount,
      sparkAmount: config.sparkAmount,
      emissionShape: config.emissionShape ?? 'box',
      boxSize: config.boxSize,
      centerY: config.centerY,
      sizeMultiplier: config.sizeMultiplier ?? 1.0,
      esEnemigo: config.esEnemigo ?? false,
      esJefe: config.esJefe ?? false,
    };

    this.baseLayer = createBillboardLayer(this.cfg.baseAmount, false);
    this.sparkLayer = createBillboardLayer(this.cfg.sparkAmount, true);
    this.group.add(this.baseLayer.mesh);
    this.group.add(this.sparkLayer.mesh);

    for (let i = 0; i < this.cfg.baseAmount; i++) {
      this.baseParticles.push(this.makeInactiveParticle());
    }
    for (let i = 0; i < this.cfg.sparkAmount; i++) {
      this.sparkParticles.push(this.makeInactiveParticle());
    }
    this.group.visible = false;
  }

  private makeInactiveParticle(): SimParticle {
    return {
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.5,
      angle: 0,
      angularVel: 0,
      baseScale: 0.4,
      preset: STATUS_PARTICLE_PRESETS.burn,
      frameOffset: 0,
      forma: 104, giro: 1, brillo: 1, seed: 0,
    };
  }

  /** Dynamically scales the emission box & quad size (e.g. for boss Phase 2/3 growth) */
  setScaleMultiplier(mult: number): void {
    this.scaleMult = Math.max(0.5, mult);
  }

  /**
   * Synchronizes emission state with active character statuses.
   * Turns emitting = true when any visual status is active, and emitting = false on expiry
   * so live particles drain smoothly over their remaining lifetime.
   */
  syncStatuses(statuses: StatusInstance[]): void {
    this.activeKinds.length = 0;
    for (let i = 0; i < statuses.length; i++) {
      const st = statuses[i];
      if (st.remaining > 0 && STATUS_PARTICLE_PRESETS[st.type]) {
        this.activeKinds.push(st.type);
      }
    }
    this.emitting = this.activeKinds.length > 0;
    if (this.cfg.esEnemigo && !this.disposed) {
      registraRigEstadoEnemigo(this, this.emitting);
    }
  }

  /**
   * Fires an immediate secondary additive spark/ember burst on a periodic status damage tick.
   */
  triggerTickBurst(kind: StatusVisualKind, count = 6): void {
    const preset = STATUS_PARTICLE_PRESETS[kind] ?? STATUS_PARTICLE_PRESETS.burn;
    const escala = this.cfg.esEnemigo ? escalaEstadoEnemigo(this.cfg.esJefe) : 1.0;
    const target = escala >= 0.999 ? count : Math.max(1, Math.round(count * escala));
    let spawned = 0;
    for (let i = 0; i < this.sparkParticles.length && spawned < target; i++) {
      if (!this.sparkParticles[i].active) {
        this.spawnParticle(this.sparkParticles[i], preset, true, 1.35, kind);
        spawned++;
      }
    }
    if (spawned > 0) {
      this.sparkDirty = true;
      this.group.visible = true;
    }
  }

  private sampleEmissionPoint(): [number, number, number] {
    const [bx, by, bz] = this.cfg.boxSize;
    const sx = bx * this.scaleMult;
    const sy = by * this.scaleMult;
    const sz = bz * this.scaleMult;
    const cy = this.cfg.centerY * this.scaleMult;

    if (this.cfg.emissionShape === 'sphere') {
      // Uniform point inside ellipsoid wrapping torso/shoulders
      const u = Math.random() * 2 - 1;
      const theta = Math.random() * Math.PI * 2;
      const r = Math.cbrt(Math.random());
      const root = Math.sqrt(Math.max(0, 1 - u * u));
      return [
        r * root * Math.cos(theta) * (sx * 0.5),
        cy + r * u * (sy * 0.5),
        r * root * Math.sin(theta) * (sz * 0.5) + 0.14,
      ];
    }

    // Box emission wrapping torso/shoulders (biased slightly forward in +Z so wisps read cleanly on sprite)
    return [
      (Math.random() - 0.5) * sx,
      cy + (Math.random() - 0.5) * sy,
      (Math.random() - 0.5) * sz + 0.14,
    ];
  }

  private spawnParticle(
    p: SimParticle,
    preset: StatusParticlePreset,
    isSpark: boolean,
    speedBoost = 1.0,
    kind: StatusVisualKind = 'burn'
  ): void {
    const [ex, ey, ez] = this.sampleEmissionPoint();
    const el = ELEMENTO_ESTADO[kind];
    const cfg = el === 'sangre' ? CONFIG_NEUTRA : configDeElemento(el);
    const forma = el === 'sangre' ? FORMA.gota : codigoDeForma(cfg.forma);
    p.active = true;
    p.preset = preset;
    p.x = ex;
    p.y = ey;
    p.z = ez;

    // Direction (0, 1, 0) with cone spread (20°-35°)
    const spreadAngle = Math.random() * preset.spreadRad;
    const azim = Math.random() * Math.PI * 2;
    const baseSpd =
      preset.upwardSpeed *
      (isSpark ? preset.sparkSpeedMult : 1.0) *
      speedBoost *
      (0.75 + Math.random() * 0.5) *
      Math.sqrt(this.scaleMult);

    const sinS = Math.sin(spreadAngle);
    p.vx = Math.cos(azim) * sinS * baseSpd;
    p.vy = Math.cos(spreadAngle) * baseSpd;
    p.vz = Math.sin(azim) * sinS * baseSpd;

    p.maxLife =
      (preset.lifeMin + Math.random() * (preset.lifeMax - preset.lifeMin)) *
      (isSpark ? 0.85 : 1.0) * cfg.duracion;
    p.life = p.maxLife;
    p.angle = (Math.random() - 0.5) * Math.PI * 0.65;
    p.angularVel = (Math.random() - 0.5) * 2.0 * preset.angularVel * cfg.giro;
    p.baseScale =
      (isSpark ? preset.sparkSize : preset.baseSize) *
      this.cfg.sizeMultiplier *
      this.scaleMult *
      (0.82 + Math.random() * 0.36) * cfg.tamano;
    p.frameOffset = Math.floor(Math.random() * 4);
    p.forma = forma;
    p.giro = cfg.giro;
    p.brillo = cfg.brillo;
    p.seed = Math.random();
  }

  private pickNextActiveKind(): StatusVisualKind {
    const kind = this.activeKinds[this.kindCursor % this.activeKinds.length];
    this.kindCursor = (this.kindCursor + 1) % Math.max(1, this.activeKinds.length);
    return kind ?? 'burn';
  }

  /** Scale curve: born at 0.3, rises rapidly to 1.0 around t=0.22, tapers to 0.08 at end */
  private evaluateScaleCurve(t: number): number {
    if (t < 0.22) {
      const k = t / 0.22;
      return 0.3 + 0.7 * (1 - (1 - k) * (1 - k));
    }
    const k = (t - 0.22) / 0.78;
    return Math.max(0.05, 1.0 - 0.92 * k * k);
  }

  update(dt: number): void {
    // 1. Spawn new particles when emitting
    let spawnoBase = false;
    let spawnoSpark = false;
    if (this.emitting && this.activeKinds.length > 0) {
      const avgLife = 0.5;
      const cant = this.activeKinds.reduce((n, k) => n + cantidadDeEstado(k), 0) / Math.max(1, this.activeKinds.length);
      const escalaCupo = this.cfg.esEnemigo ? escalaEstadoEnemigo(this.cfg.esJefe) : 1.0;
      const maxBase = this.cfg.esEnemigo ? Math.max(2, Math.round(this.cfg.baseAmount * escalaCupo)) : this.cfg.baseAmount;
      const maxSpark = this.cfg.esEnemigo ? Math.max(1, Math.round(this.cfg.sparkAmount * escalaCupo)) : this.cfg.sparkAmount;
      let activasBase = 0;
      for (let i = 0; i < this.baseParticles.length; i++) if (this.baseParticles[i].active) activasBase++;
      let activasSpark = 0;
      for (let i = 0; i < this.sparkParticles.length; i++) if (this.sparkParticles[i].active) activasSpark++;

      const baseRate = (this.cfg.baseAmount * cant * escalaCupo) / avgLife;
      const sparkRate = (this.cfg.sparkAmount * 0.72 * cant * escalaCupo) / avgLife;

      this.baseSpawnAccum += dt * baseRate;
      while (this.baseSpawnAccum >= 1) {
        this.baseSpawnAccum -= 1;
        if (activasBase >= maxBase) break;
        const slot = primerLibre(this.baseParticles);
        if (slot) {
          const kind = this.pickNextActiveKind();
          this.spawnParticle(slot, STATUS_PARTICLE_PRESETS[kind] ?? STATUS_PARTICLE_PRESETS.burn, false, 1.0, kind);
          activasBase++;
          spawnoBase = true;
        } else {
          break;
        }
      }

      this.sparkSpawnAccum += dt * sparkRate;
      while (this.sparkSpawnAccum >= 1) {
        this.sparkSpawnAccum -= 1;
        if (activasSpark >= maxSpark) break;
        const slot = primerLibre(this.sparkParticles);
        if (slot) {
          const kind = this.pickNextActiveKind();
          this.spawnParticle(slot, STATUS_PARTICLE_PRESETS[kind] ?? STATUS_PARTICLE_PRESETS.burn, true, 1.0, kind);
          activasSpark++;
          spawnoSpark = true;
        } else {
          break;
        }
      }
    } else {
      this.baseSpawnAccum = 0;
      this.sparkSpawnAccum = 0;
    }

    // 2. Simulate & upload base layer
    let anyAlive = false;
    let vivasBase = 0;
    let vivasSpark = 0;
    for (let i = 0; i < this.baseParticles.length; i++) {
      const p = this.baseParticles[i];
      if (!p.active) {
        this.baseLayer.params[i * 3] = 0;
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.baseLayer.params[i * 3] = 0;
        continue;
      }
      anyAlive = true;
      vivasBase++;
      const t = 1 - p.life / p.maxLife; // 0 -> 1

      // Convection + tangential swirl licking the torso silhouette
      p.vy -= p.preset.gravity * dt;
      const swirl = p.preset.tangentialAccel * dt;
      p.vx += -p.z * swirl;
      p.vz += p.x * swirl * 0.35;
      // Gentle horizontal damping so flames stay hugging the silhouette
      const hDamp = Math.exp(-1.4 * dt);
      p.vx *= hDamp;
      p.vz *= hDamp;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.angle += p.angularVel * dt;

      // 3-stop Color Ramp (start -> mid -> end/ash with alpha -> 0)
      _cStart.setHex(p.preset.colorStart);
      _cMid.setHex(p.preset.colorMid);
      _cEnd.setHex(p.preset.colorEnd);
      if (t < 0.45) {
        _cOut.copy(_cStart).lerp(_cMid, t / 0.45);
      } else {
        _cOut.copy(_cMid).lerp(_cEnd, (t - 0.45) / 0.55);
      }
      const alpha = t < 0.14 ? t / 0.14 : Math.max(0, 1 - Math.pow((t - 0.14) / 0.86, 1.5));

      const scale = p.baseScale * this.evaluateScaleCurve(t);

      this.baseLayer.offsets[i * 3] = p.x;
      this.baseLayer.offsets[i * 3 + 1] = p.y;
      this.baseLayer.offsets[i * 3 + 2] = p.z;

      this.baseLayer.colors[i * 4] = _cOut.r;
      this.baseLayer.colors[i * 4 + 1] = _cOut.g;
      this.baseLayer.colors[i * 4 + 2] = _cOut.b;
      this.baseLayer.colors[i * 4 + 3] = alpha * 0.94;

      this.baseLayer.params[i * 3] = scale;
      this.baseLayer.params[i * 3 + 1] = p.forma === CODIGO_FORMA.estela ? Math.atan2(-p.vy, p.vx) : p.angle;
      this.baseLayer.params[i * 3 + 2] = t;
      this.baseLayer.formas[i] = p.forma;
      this.baseLayer.extras[i * 3] = p.seed;
      this.baseLayer.extras[i * 3 + 1] = p.giro;
      this.baseLayer.extras[i * 3 + 2] = p.brillo;
    }

    // 3. Simulate & upload secondary additive sparks layer
    for (let i = 0; i < this.sparkParticles.length; i++) {
      const p = this.sparkParticles[i];
      if (!p.active) {
        this.sparkLayer.params[i * 3] = 0;
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.sparkLayer.params[i * 3] = 0;
        continue;
      }
      anyAlive = true;
      vivasSpark++;
      const t = 1 - p.life / p.maxLife;

      p.vy -= p.preset.gravity * 1.15 * dt;
      const swirl = p.preset.tangentialAccel * 1.25 * dt;
      p.vx += -p.z * swirl;
      p.vz += p.x * swirl * 0.35;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.angle += p.angularVel * 1.5 * dt;

      _cOut.setHex(p.preset.sparkColor);
      const alpha = Math.max(0, 1 - t * t);
      const scale = p.baseScale * (t < 0.2 ? 0.4 + 3.0 * t : Math.max(0.05, 1.0 - (t - 0.2) / 0.8));

      this.sparkLayer.offsets[i * 3] = p.x;
      this.sparkLayer.offsets[i * 3 + 1] = p.y;
      this.sparkLayer.offsets[i * 3 + 2] = p.z;

      this.sparkLayer.colors[i * 4] = _cOut.r;
      this.sparkLayer.colors[i * 4 + 1] = _cOut.g;
      this.sparkLayer.colors[i * 4 + 2] = _cOut.b;
      this.sparkLayer.colors[i * 4 + 3] = alpha;

      this.sparkLayer.params[i * 3] = scale;
      this.sparkLayer.params[i * 3 + 1] = p.forma === CODIGO_FORMA.estela ? Math.atan2(-p.vy, p.vx) : p.angle;
      this.sparkLayer.params[i * 3 + 2] = t;
      this.sparkLayer.formas[i] = p.forma;
      this.sparkLayer.extras[i * 3] = p.seed;
      this.sparkLayer.extras[i * 3 + 1] = p.giro;
      this.sparkLayer.extras[i * 3 + 2] = p.brillo;
    }

    if (this.cfg.esEnemigo) {
      const vivasTotal = vivasBase + vivasSpark;
      if (vivasTotal !== this.ultimasVivas) {
        reportaVivasStatusDelta(vivasTotal - this.ultimasVivas);
        this.ultimasVivas = vivasTotal;
      }
    }

    this.group.visible = anyAlive;
    this.baseLayer.mesh.visible = vivasBase > 0;
    this.sparkLayer.mesh.visible = vivasSpark > 0;
    if (vivasBase > 0) {
      for (let i = 0; i < ATTR_DINAMICOS.length; i++) {
        (this.baseLayer.geo.getAttribute(ATTR_DINAMICOS[i]) as THREE.InstancedBufferAttribute).needsUpdate = true;
      }
      if (spawnoBase || this.ultimasVivas === 0) {
        for (let i = 0; i < ATTR_ESTATICOS.length; i++) {
          (this.baseLayer.geo.getAttribute(ATTR_ESTATICOS[i]) as THREE.InstancedBufferAttribute).needsUpdate = true;
        }
      }
    }
    if (vivasSpark > 0) {
      for (let i = 0; i < ATTR_DINAMICOS.length; i++) {
        (this.sparkLayer.geo.getAttribute(ATTR_DINAMICOS[i]) as THREE.InstancedBufferAttribute).needsUpdate = true;
      }
      if (spawnoSpark || this.ultimasVivas === 0 || this.sparkDirty) {
        this.sparkDirty = false;
        for (let i = 0; i < ATTR_ESTATICOS.length; i++) {
          (this.sparkLayer.geo.getAttribute(ATTR_ESTATICOS[i]) as THREE.InstancedBufferAttribute).needsUpdate = true;
        }
      }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.cfg.esEnemigo) {
      registraRigEstadoEnemigo(this, false);
      if (this.ultimasVivas > 0) {
        reportaVivasStatusDelta(-this.ultimasVivas);
        this.ultimasVivas = 0;
      }
    }
    this.group.remove(this.baseLayer.mesh);
    this.group.remove(this.sparkLayer.mesh);
    liberaBillboardLayer(this.baseLayer);
    liberaBillboardLayer(this.sparkLayer);
  }
}
