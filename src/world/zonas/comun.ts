import type { PersonajeDatos } from '../../contenido/tipos';
import type { Mazmorra } from './plano';
import * as THREE from 'three';
import { warningTexture, type Deco, type Scenery } from '../scenery';
import { memoGeoFija } from './piezas';
import type { GateId, PersistentProgress, ZoneId } from '../../types';
import type { EnemyKind } from '../../systems/combat';
import type { ProceduralPropTextures } from '../proceduralTextures';

/** Tipos y piezas que comparten todas las zonas */

export interface ZonePortal {
  x: number;
  z: number;
  radius: number;
  targetZone: ZoneId;
  targetX: number;
  targetZ: number;
  label: string;
  gateId?: GateId;
  requiresKey?: boolean;
  requiresKeyItem?: string;
  lockedReason?: string;
}

export interface ZoneInteractable {
  id: string;
  x: number;
  z: number;
  radius: number;
  label: string;
  dialogueId?: string;
  chestWeapon?: 'weapon.frost_fang';
  /** Cofre suelto de una zona exterior; se recuerda en progress.mazmorras como 'zona:id' */
  cofre?: { item: string; cantidad: number; monedas?: number; clave: string; tapa?: THREE.Object3D };
  /** Marca interactuable como cofre (incluso ya abierto) para el minimapa */
  esCofre?: boolean;
  /** Estado actual del cofre exterior para distinguirlo abierto/cerrado en el minimapa */
  cofreAbierto?: boolean;
  spritePath?: string;
  spriteScale?: number;
  isArenaNpc?: boolean;
  accion?: string;
  /** escrito en contenido/: lo que dice y su rotulo cambian con la historia */
  ficha?: PersonajeDatos;
}

export interface EnemySpawn {
  id: string;
  kind: EnemyKind;
  x: number;
  z: number;
  isBoss?: boolean;
}

export interface ColliderCircle {
  x: number;
  z: number;
  r: number;
  id?: string;
}

/** Encadena colisionadores circulares a lo largo de un muro o valla (mismo eje que deco.wall / deco.fence) */
export function colisionaTramo(
  colliders: ColliderCircle[],
  x: number,
  z: number,
  len: number,
  ry: number,
  r: number,
  rExtremo = r
): void {
  const paso = Math.max(0.45, Math.min(0.75, r * 2.2));
  const n = Math.max(1, Math.ceil(len / paso));
  const c = Math.cos(ry);
  const s = -Math.sin(ry);
  for (let i = 0; i <= n; i++) {
    const t = -len / 2 + (len * i) / n;
    colliders.push({ x: x + c * t, z: z + s * t, r: i === 0 || i === n ? rExtremo : r });
  }
}

export interface ZoneQuartzDust {
  points: THREE.Points;
  baseY: Float32Array;
  phases: Float32Array;
  speeds: Float32Array;
}

export interface GrietaCapillaVisual {
  x: number;
  z: number;
  grupo: THREE.Group;
  etapas: THREE.Object3D[];
  grietas: THREE.Object3D[];
  brillo: THREE.MeshBasicMaterial;
  halo: THREE.Mesh;
  hueco: THREE.Mesh;
  portalVisual: THREE.Group;
}

export interface BuiltZone {
  id: ZoneId;
  group: THREE.Group;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  portals: ZonePortal[];
  interactables: ZoneInteractable[];
  enemySpawns: EnemySpawn[];
  colliders: ColliderCircle[];
  lanternPositions: Array<{
    x: number;
    y: number;
    z: number;
    color: number;
    intensity: number;
    pulse?: boolean;
    pulseSpeed?: number;
  }>;
  animatedObjects: Array<{
    mesh: THREE.Object3D;
    baseY: number;
    phase: number;
    spin?: number;
    /** no aplicar el balanceo normal; lo mueve su propio update */
    quiet?: boolean;
    update?: (dt: number) => void;
  }>;
  quartzDust?: ZoneQuartzDust;
  mazmorra?: Mazmorra;
  grieta?: GrietaCapillaVisual;
  fogColor: number;
  fogDensity: number;
  ambientSky: number;
  ambientGround: number;
  ambientIntensity: number;
  sunColor: number;
  sunIntensity: number;
}

export interface SharedTextures {
  cobble: THREE.Texture;
  sima: THREE.Texture;
  stoneWall: THREE.Texture;
  pineBark: THREE.Texture;
  props: ProceduralPropTextures;
  scenery: Scenery;
}

export function makeTiledTex(tex: THREE.Texture, rx: number, ry: number, srgb = true): THREE.Texture {
  const c = tex.clone();
  c.needsUpdate = true;
  c.wrapS = THREE.RepeatWrapping;
  c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(rx, ry);
  c.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return c;
}

export function createLanternPillar(x: number, z: number, deco: Deco, glowColor = 0xffb24c, pilar = true): THREE.Group {
  if (pilar) deco.pillar(x, z);
  const g = new THREE.Group();
  const pGeo = memoGeoFija('comun_lamp_geo', () => new THREE.CylinderGeometry(0.2, 0.15, 0.42, 6));
  const lamp = new THREE.Mesh(
    pGeo,
    new THREE.MeshStandardMaterial({ color: glowColor, emissive: glowColor, emissiveIntensity: 1.8, roughness: 0.3 })
  );
  lamp.position.y = 2.28;
  lamp.userData.own = true;
  g.add(lamp);
  g.position.set(x, 0, z);
  return g;
}

/** Tapa con textura y canto de piedra lisa */
export function stoneTop(o: THREE.MeshStandardMaterialParameters): THREE.Material[] {
  const top = new THREE.MeshStandardMaterial(o);
  return [new THREE.MeshStandardMaterial({ color: 0x4a4440, roughness: 0.95 }), top, top];
}

export function createCrystalSpire(
  x: number,
  z: number,
  color: number,
  scenery: Scenery,
  scale = 1,
  cluster = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(scenery.crystalGeometry(cluster, Math.round(x * 7 + z * 13)), scenery.crystalMaterial(color));
  mesh.scale.setScalar(scale);
  mesh.position.set(x, cluster ? 0 : 0.9 * scale, z);
  mesh.castShadow = true;
  mesh.userData.own = true;
  return mesh;
}

export function createPortalBeacon(x: number, z: number, color = 0x72e0ee): THREE.Group {
  const g = new THREE.Group();
  const add = { color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), new THREE.MeshBasicMaterial({ ...add, map: warningTexture() }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.07;
  disc.userData.own = true;
  g.add(disc);
  // columna de luz que se desvanece hacia arriba
  const geo = new THREE.CylinderGeometry(1.25, 1.25, 2.6, 32, 1, true);
  const p = geo.attributes.position;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.fill(p.getY(i) > 0 ? 0 : 0.34, i * 3, i * 3 + 3);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ ...add, vertexColors: true, side: THREE.DoubleSide }));
  beam.position.y = 1.35;
  beam.userData.own = true;
  g.add(beam);
  g.position.set(x, 0, z);
  return g;
}

/** Lo que recibe cada zona para levantarse: anade piezas a las listas y ajusta luz, niebla y limites */
export interface Obra {
  mazmorra?: Mazmorra;
  grieta?: GrietaCapillaVisual;
  zoneId: ZoneId;
  textures: SharedTextures;
  progress: PersistentProgress;
  group: THREE.Group;
  bounds: BuiltZone['bounds'];
  portals: ZonePortal[];
  interactables: ZoneInteractable[];
  enemySpawns: EnemySpawn[];
  colliders: ColliderCircle[];
  lanternPositions: BuiltZone['lanternPositions'];
  animatedObjects: BuiltZone['animatedObjects'];
  deco: Deco;
  esc: Scenery;
  piel: Scenery['piel'];
  lado: (n: string) => number;
  wallMat: THREE.MeshStandardMaterial;
  quartzDust: ZoneQuartzDust | undefined;
  grassCount: number;
  grassLook: { dry?: number; tint?: number; range?: number };
  fogColor: number;
  fogDensity: number;
  ambientSky: number;
  ambientGround: number;
  ambientIntensity: number;
  sunColor: number;
  sunIntensity: number;
  /** Modo preparacion en segundo plano: encola pasos pesados en vez de ejecutarlos de golpe */
  recoge?: Array<() => void>;
}
