import * as THREE from 'three';
import type { StatusType } from '../types';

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
