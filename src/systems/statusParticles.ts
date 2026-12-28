import * as THREE from 'three';
import type { StatusInstance, StatusType } from '../types';
import { ATLAS_FORMAS, CODIGO_FORMA, CONFIG_NEUTRA, FORMA, GLSL_FORMAS, codigoDeForma, configDeElemento, type ElementoParticula } from './formas';

export type StatusVisualKind = StatusType | 'poison';

export interface StatusParticlePreset {
  /** 3-stop color ramp: core -> mid -> end (smoke/fade) */
  colorStart: number;
  colorMid: number;
  colorEnd: number;
  /** Additive secondary spark/ember/crystal color */
  sparkColor: number;
  /** Particle lifetime range in seconds (0.35 - 0.65s) */
  lifeMin: number;
  lifeMax: number;
  /** Upward convection speed (m/s) */
  upwardSpeed: number;
  /** Negative gravity = buoyant upward acceleration; positive = gentle settle */
  gravity: number;
  /** Cone spread in radians (20-35 deg) */
  spreadRad: number;
  /** Tangential swirl acceleration so wisps lick the silhouette */
  tangentialAccel: number;
  /** Base quad size in world meters */
  baseSize: number;
  /** Secondary spark quad size in world meters */
  sparkSize: number;
  /** Max angular velocity (rad/s) */
  angularVel: number;
  /** Flipbook animation speed (frames/sec) */
  flipbookFps: number;
  /** Secondary spark upward velocity multiplier */
  sparkSpeedMult: number;
}

export const STATUS_PARTICLE_PRESETS: Record<StatusVisualKind, StatusParticlePreset> = {
  burn: {
    colorStart: 0xffd86e, // Warm amber core (aligned with Ascua & HUD bronze)
    colorMid: 0xff6a1a,   // Burnt orange flame
    colorEnd: 0x3b3539,   // Ash charcoal fade
    sparkColor: 0xffc14a,
    lifeMin: 0.36,
    lifeMax: 0.62,
    upwardSpeed: 1.45,
    gravity: -1.15,       // Upward thermal convection
    spreadRad: 0.46,      // ~26 deg
    tangentialAccel: 1.35,
    baseSize: 0.46,
    sparkSize: 0.24,
    angularVel: 1.8,
    flipbookFps: 10,
    sparkSpeedMult: 1.65,
  },
  chill: {
    colorStart: 0xdffbff,
    colorMid: 0x52c8e8,
    colorEnd: 0x225c7a,
    sparkColor: 0xaef6ff,
    lifeMin: 0.42,
    lifeMax: 0.65,
    upwardSpeed: 0.55,
    gravity: 0.25,
    spreadRad: 0.56,
    tangentialAccel: 0.9,
    baseSize: 0.42,
    sparkSize: 0.22,
    angularVel: 1.2,
    flipbookFps: 7,
    sparkSpeedMult: 1.25,
  },
  frozen: {
    colorStart: 0xf0fdff,
    colorMid: 0x42b4e6,
    colorEnd: 0x1b4c72,
    sparkColor: 0xc4f8ff,
    lifeMin: 0.45,
    lifeMax: 0.68,
    upwardSpeed: 0.38,
    gravity: 0.12,
    spreadRad: 0.58,
    tangentialAccel: 0.65,
    baseSize: 0.48,
    sparkSize: 0.28,
    angularVel: 0.8,
    flipbookFps: 6,
    sparkSpeedMult: 1.15,
  },
  marked: {
    colorStart: 0xd97aff,
    colorMid: 0x7324a8,
    colorEnd: 0x191224,
    sparkColor: 0xe69cff,
    lifeMin: 0.4,
    lifeMax: 0.64,
    upwardSpeed: 1.05,
    gravity: -0.6,
    spreadRad: 0.52,
    tangentialAccel: 2.1,
    baseSize: 0.45,
    sparkSize: 0.24,
    angularVel: 2.3,
    flipbookFps: 9,
    sparkSpeedMult: 1.45,
  },
  poison: {
    colorStart: 0xc8ff54,
    colorMid: 0x36b848,
    colorEnd: 0x1f3822,
    sparkColor: 0xa8ff52,
    lifeMin: 0.42,
    lifeMax: 0.66,
    upwardSpeed: 0.85,
    gravity: -0.45,
    spreadRad: 0.55,
    tangentialAccel: 1.75,
    baseSize: 0.44,
    sparkSize: 0.21,
    angularVel: 1.5,
    flipbookFps: 8,
    sparkSpeedMult: 1.35,
  },
  stagger: {
    colorStart: 0xfff099,
    colorMid: 0xe0a22e,
    colorEnd: 0x4a381d,
    sparkColor: 0xffe478,
    lifeMin: 0.35,
    lifeMax: 0.55,
    upwardSpeed: 1.1,
    gravity: 0.6,
    spreadRad: 0.6,
    tangentialAccel: 1.8,
    baseSize: 0.38,
    sparkSize: 0.24,
    angularVel: 2.6,
    flipbookFps: 10,
    sparkSpeedMult: 1.55,
  },
  haste: {
    colorStart: 0xe8fcff,
    colorMid: 0x72e0ee,
    colorEnd: 0x2b6b78,
    sparkColor: 0xbff8ff,
    lifeMin: 0.35,
    lifeMax: 0.52,
    upwardSpeed: 1.65,
    gravity: -0.8,
    spreadRad: 0.4,
    tangentialAccel: 1.6,
    baseSize: 0.34,
    sparkSize: 0.2,
    angularVel: 2.0,
    flipbookFps: 10,
    sparkSpeedMult: 1.6,
  },
  brine: {
    colorStart: 0xf2fff8,
    colorMid: 0xcfe3d8,
    colorEnd: 0x3b5a52,
    sparkColor: 0xe8fff5,
    lifeMin: 0.42,
    lifeMax: 0.66,
    upwardSpeed: 0.75,
    gravity: -0.35,
    spreadRad: 0.52,
    tangentialAccel: 1.65,
    baseSize: 0.42,
    sparkSize: 0.21,
    angularVel: 1.5,
    flipbookFps: 8,
    sparkSpeedMult: 1.3,
  },
  petrify: {
    colorStart: 0xffe2a8,
    colorMid: 0xd99a2b,
    colorEnd: 0x493212,
    sparkColor: 0xffd27a,
    lifeMin: 0.45,
    lifeMax: 0.7,
    upwardSpeed: 0.6,
    gravity: 0.55,
    spreadRad: 0.58,
    tangentialAccel: 0.9,
    baseSize: 0.46,
    sparkSize: 0.25,
    angularVel: 1.0,
    flipbookFps: 6,
    sparkSpeedMult: 1.1,
  },
  silence: {
    colorStart: 0xdccdf4,
    colorMid: 0x8d7bb5,
    colorEnd: 0x2a2238,
    sparkColor: 0xc8b4f0,
    lifeMin: 0.38,
    lifeMax: 0.58,
    upwardSpeed: 0.8,
    gravity: -0.5,
    spreadRad: 0.48,
    tangentialAccel: 1.9,
    baseSize: 0.4,
    sparkSize: 0.22,
    angularVel: 2.1,
    flipbookFps: 9,
    sparkSpeedMult: 1.35,
  },
  bleed: {
    colorStart: 0xff9fa8,
    colorMid: 0xa8323e,
    colorEnd: 0x3b0d13,
    sparkColor: 0xdf5764,
    lifeMin: 0.36,
    lifeMax: 0.58,
    upwardSpeed: 0.9,
    gravity: 0.75,
    spreadRad: 0.5,
    tangentialAccel: 1.4,
    baseSize: 0.38,
    sparkSize: 0.22,
    angularVel: 1.8,
    flipbookFps: 10,
    sparkSpeedMult: 1.3,
  },
};

export interface StatusParticleTextures {}

/** Ya no hay texturas de pixel art: los estados usan las formas lisas de src/systems/formas.ts */
export function loadStatusParticleTextures(_loader: THREE.TextureLoader): StatusParticleTextures {
  return {};
}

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
}

const BILLBOARD_VERTEX_SHADER = `
  attribute vec3 aOffset;
  attribute vec4 aColor;
  attribute vec3 aParams; // x = escala, y = giro (rad), z = vida (0-1)
  attribute float aForma;
  attribute vec3 aExtra; // x = semilla, y = giro, z = brillo

  varying vec2 vUv;
  varying vec4 vColor;
  varying float vForma;
  varying float vVida;
  varying float vAng;
  varying float vGiro;
  varying float vBrillo;
  varying float vSeed;

  void main() {
    float scale = aParams.x;
    float rot = aParams.y;
    vUv = uv;
    vColor = aColor;
    vForma = aForma;
    vVida = aParams.z;
    vAng = rot;
    vGiro = aExtra.y;
    vBrillo = aExtra.z;
    vSeed = fract(aExtra.x);
    if (scale <= 0.0001) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float c = cos(rot);
    float s = sin(rot);
    vec2 localPos = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * scale;
    vec4 mvCenter = modelViewMatrix * vec4(aOffset, 1.0);
    mvCenter.xy += localPos;
    gl_Position = projectionMatrix * mvCenter;
  }
`;

const BILLBOARD_FRAGMENT_SHADER = `
  uniform float uAditivo;
  varying vec2 vUv;
  varying vec4 vColor;
  varying float vForma;
  varying float vVida;
  varying float vAng;
  varying float vGiro;
  varying float vBrillo;
  varying float vSeed;
  ${GLSL_FORMAS}
  void main() {
    float cod = floor(vForma + 0.5);
    vec2 q = vec2(vUv.x, 1.0 - vUv.y);
    if (cod < 50.0) {
      vec2 fg = figura(cod, q, vAng);
      if (fg.y < 0.02) discard;
      vec3 col = (vColor.rgb * (0.35 + 0.75 * fg.x) + vColor.rgb * liso(0.7, 1.0, fg.x) * 0.5) * vBrillo;
      gl_FragColor = vec4(col, fg.y * vColor.a);
    } else {
      vec2 fw = formaLisa(cod - 100.0, q * 2.0 - 1.0, vVida, vSeed, vAng, vGiro, vVida * vGiro);
      if (fw.x + fw.y < 0.004) discard;
      vec3 raw = (vColor.rgb * (fw.x * 0.9) + vec3(1.0) * fw.y) * vBrillo;
      float inten = clamp(fw.x * 0.9 + fw.y, 0.0, 1.0);
      float a = clamp(inten * vColor.a, 0.0, 1.0);
      gl_FragColor = vec4(uAditivo > 0.5 ? raw : raw / max(inten, 0.001), a);
    }
  }
`;

const _cStart = new THREE.Color();
const _cMid = new THREE.Color();
const _cEnd = new THREE.Color();
const _cOut = new THREE.Color();

function createBillboardLayer(
  count: number,
  additive: boolean
): {
  mesh: THREE.Mesh;
  geo: THREE.InstancedBufferGeometry;
  mat: THREE.ShaderMaterial;
  offsets: Float32Array;
  colors: Float32Array;
  params: Float32Array;
  formas: Float32Array;
  extras: Float32Array;
} {
  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = baseQuad.index;
  geo.attributes.position = baseQuad.attributes.position;
  geo.attributes.uv = baseQuad.attributes.uv;
  geo.instanceCount = count;

  const offsets = new Float32Array(count * 3);
  const colors = new Float32Array(count * 4);
  const params = new Float32Array(count * 3);
  const formas = new Float32Array(count);
  const extras = new Float32Array(count * 3);

  const offsetAttr = new THREE.InstancedBufferAttribute(offsets, 3);
  offsetAttr.setUsage(THREE.DynamicDrawUsage);
  const colorAttr = new THREE.InstancedBufferAttribute(colors, 4);
  colorAttr.setUsage(THREE.DynamicDrawUsage);
  const paramAttr = new THREE.InstancedBufferAttribute(params, 3);
  paramAttr.setUsage(THREE.DynamicDrawUsage);
  const formaAttr = new THREE.InstancedBufferAttribute(formas, 1);
  formaAttr.setUsage(THREE.DynamicDrawUsage);
  const extraAttr = new THREE.InstancedBufferAttribute(extras, 3);
  extraAttr.setUsage(THREE.DynamicDrawUsage);

  geo.setAttribute('aOffset', offsetAttr);
  geo.setAttribute('aColor', colorAttr);
  geo.setAttribute('aParams', paramAttr);
  geo.setAttribute('aForma', formaAttr);
  geo.setAttribute('aExtra', extraAttr);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uFormas: { value: ATLAS_FORMAS },
      uAditivo: { value: additive ? 1 : 0 },
    },
    vertexShader: BILLBOARD_VERTEX_SHADER,
    fragmentShader: BILLBOARD_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = additive ? 11 : 10;

  return { mesh, geo, mat, offsets, colors, params, formas, extras };
}

/**
 * Reusable 2-layer billboarded pixel-art status particle rig (mirroring Godot GPUParticles3D):
 * - Layer 1 (Base): Alpha-blended 4-frame pixel-art flame/wisp flipbook with Color Ramp & scale curve.
 * - Layer 2 (Sparks): Additive-blended pixel-art embers/crystals for active shimmer & damage tick bursts.
 * Attached as a child of a character/enemy/boss Group for true local_coords tracking.
 */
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

  constructor(_textures: StatusParticleTextures, config: StatusRigConfig) {
    this.cfg = {
      baseAmount: config.baseAmount,
      sparkAmount: config.sparkAmount,
      emissionShape: config.emissionShape ?? 'box',
      boxSize: config.boxSize,
      centerY: config.centerY,
      sizeMultiplier: config.sizeMultiplier ?? 1.0,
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
  }

  /**
   * Fires an immediate secondary additive spark/ember burst on a periodic status damage tick.
   */
  triggerTickBurst(kind: StatusVisualKind, count = 6): void {
    const preset = STATUS_PARTICLE_PRESETS[kind] ?? STATUS_PARTICLE_PRESETS.burn;
    let spawned = 0;
    for (let i = 0; i < this.sparkParticles.length && spawned < count; i++) {
      if (!this.sparkParticles[i].active) {
        this.spawnParticle(this.sparkParticles[i], preset, true, 1.35, kind);
        spawned++;
      }
    }
    if (spawned > 0) {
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
    if (this.emitting && this.activeKinds.length > 0) {
      const avgLife = 0.5;
      const cant = this.activeKinds.reduce((n, k) => n + cantidadDeEstado(k), 0) / Math.max(1, this.activeKinds.length);
      const baseRate = (this.cfg.baseAmount * cant) / avgLife;
      const sparkRate = (this.cfg.sparkAmount * 0.72 * cant) / avgLife;

      this.baseSpawnAccum += dt * baseRate;
      while (this.baseSpawnAccum >= 1) {
        this.baseSpawnAccum -= 1;
        const slot = this.baseParticles.find((p) => !p.active);
        if (slot) {
          const kind = this.pickNextActiveKind();
          this.spawnParticle(slot, STATUS_PARTICLE_PRESETS[kind] ?? STATUS_PARTICLE_PRESETS.burn, false, 1.0, kind);
        } else {
          break;
        }
      }

      this.sparkSpawnAccum += dt * sparkRate;
      while (this.sparkSpawnAccum >= 1) {
        this.sparkSpawnAccum -= 1;
        const slot = this.sparkParticles.find((p) => !p.active);
        if (slot) {
          const kind = this.pickNextActiveKind();
          this.spawnParticle(slot, STATUS_PARTICLE_PRESETS[kind] ?? STATUS_PARTICLE_PRESETS.burn, true, 1.0, kind);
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

    this.group.visible = anyAlive;
    if (anyAlive) {
      for (const k of ['aOffset', 'aColor', 'aParams', 'aForma', 'aExtra']) {
        (this.baseLayer.geo.getAttribute(k) as THREE.InstancedBufferAttribute).needsUpdate = true;
        (this.sparkLayer.geo.getAttribute(k) as THREE.InstancedBufferAttribute).needsUpdate = true;
      }
    }
  }

  dispose(): void {
    this.baseLayer.geo.dispose();
    this.baseLayer.mat.dispose();
    this.sparkLayer.geo.dispose();
    this.sparkLayer.mat.dispose();
  }
}
