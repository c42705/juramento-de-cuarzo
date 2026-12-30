import * as THREE from 'three';
import type { LiveEnemy } from '../systems/combat';
import type { ElementType, StatusType, WeaponId } from '../types';

/** Tipos, medidas y materiales que comparten los modulos del juego */

export interface WeaponVfxProfile {
  outerHex: number;
  coreHex: number;
  sparkHex: number;
  particleCount: number;
  sfxKind: 'swish' | 'swoosh' | 'fire' | 'frost' | 'night' | 'crystal';
}

type SonEspada = 'swish' | 'swoosh' | 'blam' | 'bloom' | 'fire' | 'frost' | 'night' | 'crystal';
/** Timbre de cada arma con los sonidos aprobados: aire = lo que alterna en cada golpe, rate = peso (grave pesado, agudo ligero), brillo = lo que suma encima */
export const SON_ARMA: Record<WeaponId, { aire: SonEspada[]; rate: number; brillo?: SonEspada; siempre?: boolean }> = {
  'weapon.cracked_sword': { aire: ['swish'], rate: 0.92 },
  'weapon.vado_blade': { aire: ['swoosh'], rate: 1 },
  'weapon.quartz_dagger': { aire: ['swish'], rate: 1.26, brillo: 'crystal' },
  'weapon.salt_saber': { aire: ['swoosh', 'swish'], rate: 1.14 },
  'weapon.ash_greatsword': { aire: ['swoosh'], rate: 0.72, brillo: 'blam' },
  'weapon.quartz_estoc': { aire: ['swish'], rate: 1.12, brillo: 'crystal', siempre: true },
  'weapon.gray_resin_blade': { aire: ['swoosh'], rate: 0.86, brillo: 'blam' },
  'weapon.deep_vein_saber': { aire: ['swoosh', 'swish'], rate: 1.0, brillo: 'night' },
  'weapon.high_watch_blade': { aire: ['swish'], rate: 0.96, brillo: 'crystal' },
  'weapon.sun_edge': { aire: ['swoosh'], rate: 0.95, brillo: 'fire', siempre: true },
  'weapon.frost_fang': { aire: ['swish'], rate: 1.04, brillo: 'frost', siempre: true },
  'weapon.night_verdict': { aire: ['swoosh'], rate: 0.84, brillo: 'night', siempre: true },
};

export const WEAPON_VFX_PROFILES: Record<WeaponId, WeaponVfxProfile> = {
  'weapon.cracked_sword': {
    outerHex: 0xc8d2dc,
    coreHex: 0xf4f7fa,
    sparkHex: 0xe0e6ec,
    particleCount: 10,
    sfxKind: 'swish',
  },
  'weapon.vado_blade': {
    outerHex: 0xe2d4b4,
    coreHex: 0xfff8e6,
    sparkHex: 0xf2dca6,
    particleCount: 12,
    sfxKind: 'swoosh',
  },
  'weapon.quartz_dagger': {
    outerHex: 0x7ef5e8,
    coreHex: 0xffffff,
    sparkHex: 0x9ef8ff,
    particleCount: 16,
    sfxKind: 'crystal',
  },
  'weapon.salt_saber': {
    outerHex: 0xdfe6ea,
    coreHex: 0xffffff,
    sparkHex: 0xf2c9d2,
    particleCount: 13,
    sfxKind: 'swish',
  },
  'weapon.ash_greatsword': {
    outerHex: 0x8a8580,
    coreHex: 0xe8e2dc,
    // sin chispas naranjas: la ceniza y su polvo usan su gris (ya estaba en este perfil)
    sparkHex: 0x8a8580,
    particleCount: 13,
    sfxKind: 'swoosh',
  },
  'weapon.quartz_estoc': {
    outerHex: 0xe6eef0,
    coreHex: 0xffffff,
    sparkHex: 0xffffff,
    particleCount: 16,
    sfxKind: 'crystal',
  },
  'weapon.gray_resin_blade': {
    outerHex: 0x9ea399,
    coreHex: 0xeceee8,
    sparkHex: 0xc2b28a,
    particleCount: 14,
    sfxKind: 'swoosh',
  },
  'weapon.deep_vein_saber': {
    outerHex: 0x8d6be0,
    coreHex: 0xeadcff,
    sparkHex: 0xb799ff,
    particleCount: 16,
    sfxKind: 'night',
  },
  'weapon.high_watch_blade': {
    outerHex: 0xd4d9df,
    coreHex: 0xffffff,
    sparkHex: 0xe6eef4,
    particleCount: 15,
    sfxKind: 'swish',
  },
  'weapon.sun_edge': {
    outerHex: 0xff7820,
    coreHex: 0xfff0a0,
    sparkHex: 0xffb838,
    particleCount: 22,
    sfxKind: 'fire',
  },
  'weapon.frost_fang': {
    outerHex: 0x58e4ff,
    coreHex: 0xe8fcff,
    sparkHex: 0xa6f4ff,
    particleCount: 22,
    sfxKind: 'frost',
  },
  'weapon.night_verdict': {
    outerHex: 0xa84cff,
    coreHex: 0xf0c8ff,
    sparkHex: 0xc878ff,
    particleCount: 22,
    sfxKind: 'night',
  },
};

export interface ActiveVfx {
  mesh: THREE.Object3D;
  vx: number;
  vz: number;
  life: number;
  maxLife: number;
  radius: number;
  damage: number;
  element: ElementType;
  appliesStatus?: StatusType;
  secondaryStatus?: StatusType;
  ignoresDefRatio?: number;
  hitIds: Set<string>;
  /** Retirado de vfxList (para no tocarlo dos veces en el mismo cuadro) */
  retirado?: boolean;
  expand?: boolean;
  fromEnemy?: boolean;
  /** Quien lanzo el golpe: sin esto el parry no aturde a nadie */
  owner?: LiveEnemy;
  /** Castigo recibido ya calculado al crear el efecto, por si llega sin owner */
  castigo?: number;
  unblockable?: boolean;
  breaksParry?: boolean;
  sourceComboStep?: number;
  carga?: number;
  remate?: number;
  colorHex?: number;
  /** Duracion concreta del estado a aplicar (p. ej. Salitre 6 s de Marea Blanca) */
  statusDuration?: number;
  /** Multiplicador del dano de postura (Derrumbe: x3) */
  poiseMult?: number;
  /** Los golpes del especial no suman ni reciben el bono de cadena */
  noCombo?: boolean;
  /** Recarga de ATB al 82: se comparte entre todos los golpes de un mismo especial */
  recargaAtb?: { hecha: boolean; monto?: number };
  /** Golpes de un especial: no devuelven ATB por si mismos */
  sinAtb?: boolean;
  /** Visual propio en LegendVfx: sin proyectil, particulas ni destellos */
  sinVfx?: boolean;
  /** Golpe cuerpo a cuerpo básico de Sela (distinto de especiales y hechizos) */
  esBasico?: boolean;
}

export interface DashAfterimage {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export interface QuestMarkerEntry {
  group: THREE.Group;
  baseY: number;
  prioritized: boolean;
  phase: number;
  /** Si el marcador sigue a un interactuable/NPC móvil */
  follow?: { x: number; z: number; isArenaNpc?: boolean };
}

/**
 * Exact measured bottom transparent padding fraction per sprite PNG so feet sit flush on y = 0.
 */
export const SPRITE_BOTTOM_PAD: Record<string, number> = {
  'assets/sprites/sela_walk.png': 0.0,
  'assets/sprites/npc_clerigo.png': 0.082,
  'assets/sprites/npc_mercader.png': 0.062,
  'assets/sprites/npc_recaudador.png': 0.062,
  'assets/sprites/boss_centinela.png': 0.031,
  'assets/sprites/boss_centinela_awakened.png': 0.008,
  'assets/sprites/boss_maren.png': 0.039,
  'assets/sprites/boss_maren_awakened.png': 0.008,
  'assets/sprites/boss_rey_ciego.png': 0.055,
  'assets/sprites/boss_rey_ciego_awakened.png': 0.008,
};

/**
 * Grounded HD-2D standee orientation: subtle ~14° tilt toward the 45° diorama camera
 * while pivoting at the feet (y = 0) so characters never float like camera-pasted stickers
 * and cast crisp directional shadows onto the ground behind them.
 */
/** Altura de los custodios por fase, en metros (Sela mide 1,7) */
export const BOSS_TALLA = [2.25, 3.9, 5.6];
export const BOSS_ALCANCE = [0.78, 1.15, 1.5];
export const BOSS_CUERPO = [0.9, 1.45, 2.05];
export const GROUNDED_BILLBOARD_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.24, 0, 0));

export function createGroundedSpriteGeometry(
  width: number,
  height: number,
  bottomPadFrac = 0
): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height);
  // Shift plane up so local origin (0, 0, 0) sits directly at the sprite's visual feet
  geo.translate(0, (0.5 - bottomPadFrac) * height, 0);
  return geo;
}

export const CONTACT_SHADOW_MAT = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  uniforms: { uOpacity: { value: 0.72 } },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uOpacity;
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float core = 1.0 - smoothstep(0.06, 0.58, d);
      float penumbra = (1.0 - smoothstep(0.28, 1.0, d)) * 0.58;
      float alpha = clamp(max(core, penumbra), 0.0, 1.0) * uOpacity;
      gl_FragColor = vec4(0.015, 0.02, 0.045, alpha);
    }
  `,
});
CONTACT_SHADOW_MAT.userData.shared = true;

const CONTACT_SHADOW_GEO = new THREE.PlaneGeometry(2.15, 1.62);
CONTACT_SHADOW_GEO.rotateX(-Math.PI / 2);
CONTACT_SHADOW_GEO.userData.shared = true;

export function createContactShadow(radius = 0.72): THREE.Mesh {
  const m = new THREE.Mesh(CONTACT_SHADOW_GEO, CONTACT_SHADOW_MAT);
  m.scale.set(radius, 1, radius);
  // Sit at y = 0.048 so contact shadows never get buried under roads (y = 0.03) or arenas (y = 0.04)
  m.position.y = 0.048;
  m.renderOrder = 3;
  return m;
}

/**
 * Renders a crisp glowing silhouette ONLY when the character sprite is occluded behind
 * closer 3D world geometry (trees, pillars, boulders, wells, walls) via GreaterDepth test.
 */
/** Metros que se acerca a la camara la profundidad de Sela, sin moverla en pantalla (la hoja que apunta hacia fuera no se hunde en el suelo) */
export const uAcerca = { value: 0 };
const ACERCA = `
  { vec3 pv = mvPosition.xyz; vec4 pz = projectionMatrix * vec4(pv - normalize(pv) * uAcerca, 1.0); gl_Position.z = pz.z / pz.w * gl_Position.w; }`;
export function acercaProfundidad(mat: THREE.Material): void {
  const antes = mat.onBeforeCompile.bind(mat), clave = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    antes(sh, r);
    sh.uniforms.uAcerca = uAcerca;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uAcerca;').replace('#include <project_vertex>', `#include <project_vertex>${ACERCA}`);
  };
  mat.customProgramCacheKey = () => `${clave()}acerca`;
}

export function createOcclusionSilhouetteMaterial(
  tex: THREE.Texture | null,
  colorHex: number,
  opacity = 0.62,
  repeatX = 1,
  repeatY = 1,
  acerca = false
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    uniforms: {
      uMap: { value: tex },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uOffset: { value: new THREE.Vector2(0, 0) },
      uRepeat: { value: new THREE.Vector2(repeatX, repeatY) },
      uAcerca: acerca ? uAcerca : { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      uniform float uAcerca;
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;${ACERCA}
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform vec2 uOffset;
      uniform vec2 uRepeat;
      varying vec2 vUv;
      void main() {
        vec2 sampleUv = vUv * uRepeat + uOffset;
        vec4 texel = texture2D(uMap, sampleUv);
        if (texel.a < 0.42) discard;
        // Subtle vertical gradient rim so the silhouette reads clearly against dark obstacles
        vec3 col = mix(uColor * 0.78, uColor * 1.25, clamp(vUv.y, 0.0, 1.0));
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });
}

/** Color de los ataques: el cuarzo del Centinela es azul hasta que despierta */
export const colorJefe = (e: LiveEnemy): number | undefined => 
  e.arch.kind === 'centinela' ? (e.phase === 1 ? 0xffc64a : e.arch.weaponColor)
  : e.arch.kind === 'maren' ? (e.furia ? 0xb45cff : e.phase === 3 ? 0xd8f6ff : 0x7fe0f4)
  : e.arch.kind === 'rey_ciego' ? [0xff4a52, 0xff3040, 0xffb43c][e.phase - 1]
  : e.arch.weaponColor;
/** brillo del custodio en las fases II, III y furia */
export const BRILLO: Record<string, number[]> = { centinela: [0x9c5418, 0xb52430], maren: [0x2a88b5, 0x3ec8e8, 0x7a3ec8], rey_ciego: [0xa82c34, 0xb5742c] };
/** golpes de la cadena en cada fase; el Rey remata con el verdugo desde la fase II */
/** color con el que despiertan a la fase II y a la III */
export const COLOR_DESPERTAR: Record<string, [number, number]> = { centinela: [0xff9b38, 0xff3b42], maren: [0x62e2ff, 0xdff6ff], rey_ciego: [0xb564ff, 0xffb43c] };
export const CADENA = (e: LiveEnemy): number => (e.arch.kind === 'rey_ciego' ? e.phase + 1 : e.phase);

/** Empuja un punto fuera de los colisionadores circulares y dentro de los limites de la zona */
export function empujarDeColisionadores(
  zone: { bounds: { minX: number; maxX: number; minZ: number; maxZ: number }; colliders: Array<{ x: number; z: number; r: number }> } | null,
  x: number,
  z: number,
  radio: number,
  margenBorde = 0
): [number, number] {
  if (!zone) return [x, z];
  const b = zone.bounds;
  let nx = Math.max(b.minX + margenBorde, Math.min(b.maxX - margenBorde, x));
  let nz = Math.max(b.minZ + margenBorde, Math.min(b.maxZ - margenBorde, z));
  for (let pass = 0; pass < 3; pass++) {
    let movio = false;
    for (const c of zone.colliders) {
      const dx = nx - c.x;
      const dz = nz - c.z;
      const d = Math.hypot(dx, dz);
      const minD = c.r + radio;
      if (d < minD) {
        const ux = d > 0.001 ? dx / d : 0;
        const uz = d > 0.001 ? dz / d : 1;
        nx = c.x + ux * minD;
        nz = c.z + uz * minD;
        movio = true;
      }
    }
    nx = Math.max(b.minX + margenBorde, Math.min(b.maxX - margenBorde, nx));
    nz = Math.max(b.minZ + margenBorde, Math.min(b.maxZ - margenBorde, nz));
    if (!movio) break;
  }
  return [nx, nz];
}


/** Forma del golpe de cada arma en d y f (encargo 27-12): estela propia en ImpactVfx y particulas lisas de contenido/particulas.json con los colores de arriba. */
export interface GolpeArmaVfx {
  /** kind del shader de ImpactVfx: 5 mellada, 6 vado doble, 7 daga cruz, 8 salino espuma, 9 ceniza pesada, 10 estoque linea */
  trazo: number;
  /** elemento de particulas cuyo JSON da la forma lisa: oro=estela, curacion=luz, cuarzo=cristal+destellos, fuego=voluta */
  particula: import('../systems/formas').ElementoParticula;
  /** segunda capa de particulas (misma lista de formas lisas) */
  segunda?: import('../systems/formas').ElementoParticula;
}
export const GOLPE_ARMA: Partial<Record<WeaponId, GolpeArmaVfx>> = {
  'weapon.cracked_sword': { trazo: 5, particula: 'oro', segunda: 'cuarzo' },
  'weapon.vado_blade': { trazo: 6, particula: 'curacion', segunda: 'oro' },
  'weapon.quartz_dagger': { trazo: 7, particula: 'cuarzo' },
  'weapon.salt_saber': { trazo: 8, particula: 'cuarzo', segunda: 'curacion' },
  'weapon.ash_greatsword': { trazo: 9, particula: 'fuego', segunda: 'oro' },
  'weapon.quartz_estoc': { trazo: 10, particula: 'oro', segunda: 'cuarzo' },
  'weapon.gray_resin_blade': { trazo: 9, particula: 'oro', segunda: 'fuego' },
  'weapon.deep_vein_saber': { trazo: 8, particula: 'noche', segunda: 'cuarzo' },
  'weapon.high_watch_blade': { trazo: 10, particula: 'oro', segunda: 'cuarzo' },
};
