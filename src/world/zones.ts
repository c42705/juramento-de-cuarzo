import * as THREE from 'three';
import { FORMA, daForma } from '../systems/formas';
import { warningTexture, type Deco, type Scenery } from './scenery';
import type { GateId, PersistentProgress, ZoneId } from '../types';
import type { EnemyKind } from '../systems/combat';
import type { ProceduralPropTextures } from './proceduralTextures';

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
  spritePath?: string;
  spriteScale?: number;
  isArenaNpc?: boolean;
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
}

export interface ZoneQuartzDust {
  points: THREE.Points;
  baseY: Float32Array;
  phases: Float32Array;
  speeds: Float32Array;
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
  animatedObjects: Array<{ mesh: THREE.Object3D; baseY: number; phase: number; spin?: number }>;
  quartzDust?: ZoneQuartzDust;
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
  grass: THREE.Texture;
  sima: THREE.Texture;
  stoneWall: THREE.Texture;
  pineFoliage: THREE.Texture;
  pineBark: THREE.Texture;
  bushFoliage: THREE.Texture;
  moss: THREE.Texture;
  props: ProceduralPropTextures;
  scenery: Scenery;
}

function makeTiledTex(tex: THREE.Texture, rx: number, ry: number, srgb = true): THREE.Texture {
  const c = tex.clone();
  c.needsUpdate = true;
  c.wrapS = THREE.RepeatWrapping;
  c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(rx, ry);
  c.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return c;
}

function createLanternPillar(x: number, z: number, deco: Deco, glowColor = 0xffb24c): THREE.Group {
  deco.pillar(x, z);
  const g = new THREE.Group();
  const lamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.15, 0.42, 6),
    new THREE.MeshStandardMaterial({ color: glowColor, emissive: glowColor, emissiveIntensity: 1.8, roughness: 0.3 })
  );
  lamp.position.y = 2.28;
  lamp.userData.own = true;
  g.add(lamp);
  g.position.set(x, 0, z);
  return g;
}

/** Tapa con textura y canto de piedra lisa */
function stoneTop(o: THREE.MeshStandardMaterialParameters): THREE.Material[] {
  const top = new THREE.MeshStandardMaterial(o);
  return [new THREE.MeshStandardMaterial({ color: 0x4a4440, roughness: 0.95 }), top, top];
}

function createCrystalSpire(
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

function createPortalBeacon(x: number, z: number, color = 0x72e0ee): THREE.Group {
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

export function buildZone(
  zoneId: ZoneId,
  textures: SharedTextures,
  progress: PersistentProgress
): BuiltZone {
  const group = new THREE.Group();
  const portals: ZonePortal[] = [];
  const interactables: ZoneInteractable[] = [];
  const enemySpawns: EnemySpawn[] = [];
  const colliders: ColliderCircle[] = [];
  const lanternPositions: BuiltZone['lanternPositions'] = [];
  const animatedObjects: BuiltZone['animatedObjects'] = [];
  let quartzDust: ZoneQuartzDust | undefined;

  const deco = textures.scenery.begin(group);
  let grassCount = 0;
  let grassLook: { dry?: number; tint?: number; range?: number } = {};

  const esc = textures.scenery, piel = esc.piel;
  /** en los estilos de pixel la textura va a escala real: metros que ocupa un lado */
  const lado = (n: string): number => (piel ? piel.tam[n] * piel.px : 1);
  const wallMat = new THREE.MeshStandardMaterial({
    map: piel ? makeTiledTex(esc.map.muro, 1, 1) : makeTiledTex(textures.stoneWall, 2, 2),
    roughness: 0.88,
  });

  // Expanded map bounds (~60% larger in each axis = ~2.5x playable area!)
  const bounds = { minX: -22, maxX: 22, minZ: -22, maxZ: 22 };
  let fogColor = 0x161b22;
  let fogDensity = 0.014;
  let ambientSky = 0x6f849c;
  let ambientGround = 0x2c2926;
  let ambientIntensity = 1.35;
  let sunColor = 0xffd7a8;
  let sunIntensity = 2.3;

  if (zoneId === 'vado_ceniza') {
    // Settlement 1: Vado Ceniza (expansive square with glowing cyan crystal well, market stall, pine grove, wild bushes & Altar)
    grassCount = 3400;
    deco.ground({
      base: 'hierba', mid: 'tierra', path: 'adoquin', scale: [0.24, 0.26, 0.24],
      paint: (m) => {
        m.rect(-10.2, -13.2, 10.2, 8.8, 2.2);
        m.road([[0, -12], [0, -24]], 4.2, 1.8);
        m.road([[0, 8], [0, 24]], 3.6, 2.0);
        m.road([[-9, 2.5], [-24, 3.4]], 2.6, 2.2);
        m.road([[9, 2.5], [24, 1.6]], 2.6, 2.2);
        for (const [x, z, r] of [[-11.6, -5, 2.6], [11.8, -6, 2.8], [-12, 7, 2.2], [11.4, 7.6, 2.4], [-5, 11.4, 2], [5.4, 12, 2.2]]) m.dirt(x, z, r);
      },
    });

    // Sealed Crystal Well (left-center of square)
    const wellGroup = new THREE.Group();
    deco.well(-5.8, -1.2);

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1d5f78,
      emissive: 0x1a7896,
      emissiveIntensity: progress.wellOpened ? 0.35 : 0.6,
      roughness: 0.08,
    });
    const water = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 0.1, 14), waterMat);
    water.position.y = 0.86;
    wellGroup.add(water);

    const woodMat = new THREE.MeshStandardMaterial({ map: piel ? makeTiledTex(esc.map.madera, 1, 1) : textures.props.wood, roughness: 0.9 });
    const crystal = createCrystalSpire(0, 0, progress.wellOpened ? 0x62d9f2 : 0x8ef3ff, textures.scenery, 0.95, false);
    crystal.position.set(0, 2.05, 0);
    wellGroup.add(crystal);
    animatedObjects.push({ mesh: crystal, baseY: 2.05, phase: 0, spin: 0.9 });

    wellGroup.position.set(-5.8, 0, -1.2);
    group.add(wellGroup);
    colliders.push({ x: -5.8, z: -1.2, r: 1.9 });

    // Market stall on the right side
    const stall = new THREE.Group();
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 1.35), woodMat);
    counter.position.y = 0.5;
    counter.castShadow = true;
    counter.receiveShadow = true;
    stall.add(counter);

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(3.7, 0.16, 1.85),
      new THREE.MeshStandardMaterial({ map: textures.props.awning, roughness: 0.88 })
    );
    awning.position.set(0, 2.45, 0.1);
    awning.rotation.x = 0.16;
    awning.castShadow = true;
    awning.receiveShadow = true;
    stall.add(awning);

    for (const [px, pz] of [[-1.55, -0.5], [1.55, -0.5], [-1.55, 0.5], [1.55, 0.5]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.5, 0.14), woodMat);
      p.position.set(px, 1.25, pz);
      p.castShadow = true;
      stall.add(p);
    }
    stall.position.set(8.2, 0, -1.5);
    group.add(stall);
    colliders.push({ x: 8.2, z: -1.5, r: 1.85 });

    // Warm lanterns framing the expanded square
    for (const [lx, lz] of [
      [-4.2, 7.5], [4.2, 7.5], [-8.5, -9.2], [8.5, -9.2], [-12.5, 2.5], [12.5, 2.5],
    ]) {
      deco.lamp(lx, lz);
      colliders.push({ x: lx, z: lz, r: 0.7 });
      if (lanternPositions.length < 4) {
        lanternPositions.push({ x: lx, y: 2.5, z: lz, color: 0xffa63e, intensity: 14 });
      }
    }

    // Casas de entramado alrededor de la plaza, con barriles y cajas
    for (const [hx, hz, w, d, ry, gable] of [
      [-14.8, -7.6, 5.6, 4.6, 0.12, 1], [14.9, -8.2, 5.8, 4.6, -0.12, 0], [-15.4, 8.6, 5.2, 4.4, 0.3, 0], [15.6, 8.4, 5.2, 4.4, -0.3, 1],
    ]) {
      deco.house(hx, hz, w, d, ry, gable === 1);
      for (const e of [-1, 1]) colliders.push({ x: hx + Math.cos(ry) * e * w * 0.24, z: hz - Math.sin(ry) * e * w * 0.24, r: d * 0.56 });
    }
    for (const [x, z] of [[-10.7, -4.6], [-11.6, -4.2], [10.9, -2.6], [11.0, -5.0], [-11.4, 5.4]]) {
      deco.barrel(x, z);
      colliders.push({ x, z, r: 0.5 });
    }
    for (const [x, z, ry] of [[-10.9, -3.2, 0.3], [11.4, -3.8, -0.2], [10.8, -0.9, 0.5], [11.4, 5.2, 0.2]]) {
      deco.crate(x, z, ry);
      colliders.push({ x, z, r: 0.65 });
    }
    deco.crate(11.35, -3.75, 0.25, 0.75, 1.15);
    // Fences, Pine groves, Wild Bushes & Mossy Boulders
    deco.wall(-12.5, -14.8, 12.5);
    deco.wall(12.5, -14.8, 12.5);
    deco.wall(-12.5, 14.8, 12.5);
    deco.wall(12.5, 14.8, 12.5);
    for (const [tx, tz, sc] of [
      [-18.8, -12.5, 1.25], [-17.4, -1.6, 1.3], [-19.6, 12.5, 1.2], [-10.8, 12.2, 1.1],
      [19.2, -12.4, 1.25], [17.6, -1.8, 1.25], [19.8, 12.4, 1.15], [10.6, 12.6, 1.1],
      [-5.2, 11.2, 1.1], [6.4, 10.8, 1.05],
    ]) {
      if (Math.abs(tz) > 11.9 && Math.abs(tx) > 12) deco.pine(tx, tz, sc);
      else deco.tree(tx, tz, sc * 0.95);
      colliders.push({ x: tx, z: tz, r: 1.15 });
    }
    for (const [bx, bz, sc] of [
      [-11.4, -9.4, 1.0], [-12.0, 7.4, 1.0], [11.4, -10.4, 1.0], [12.2, 7.6, 0.95],
      [-8.8, 9.8, 0.95], [9.2, 8.8, 1.0],
    ]) {
      deco.bush(bx, bz, sc);
      colliders.push({ x: bx, z: bz, r: 0.8 * sc });
    }
    for (const [rx, rz, sc] of [[-13.8, -1.8, 1.15], [14.2, -4.5, 1.05]]) {
      deco.boulder(rx, rz, sc);
      colliders.push({ x: rx, z: rz, r: 0.95 * sc });
    }

    // Altar de Vado Ceniza (North-center ceremonial dais for the First Custodian boss encounter)
    const altarDais = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.15, 0.22, 40),
      stoneTop({ map: piel ? makeTiledTex(esc.map.losa, 7.6 / lado('losa'), 7.6 / lado('losa')) : makeTiledTex(esc.map.losa, 2, 2), normalMap: piel ? null : makeTiledTex(esc.nor.losa, 2, 2, false), roughness: 0.82 })
    );
    altarDais.position.set(0, 0.11, -10.2);
    altarDais.receiveShadow = true;
    group.add(altarDais);

    const altarRune = new THREE.Mesh(
      new THREE.CircleGeometry(3.3, 48),
      new THREE.MeshBasicMaterial({
        map: warningTexture(),
        color: progress.bossesDefeated.centinela ? 0x49b8d8 : 0xe8842c,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    altarRune.rotation.x = -Math.PI / 2;
    altarRune.position.set(0, 0.24, -10.2);
    group.add(altarRune);

    const altarSpire = createCrystalSpire(
      0,
      -10.2,
      progress.bossesDefeated.centinela ? 0x72e0ee : 0xff9b38,
      textures.scenery,
      1.1,
      false
    );
    altarSpire.position.set(0, 1.38, -10.2);
    group.add(altarSpire);
    animatedObjects.push({ mesh: altarSpire, baseY: 1.38, phase: 0.8, spin: 0.85 });
    colliders.push({ x: 0, z: -10.2, r: 1.0 });

    interactables.push(
      {
        id: 'vado_altar_custodian',
        x: 0,
        z: -10.2,
        radius: 3.4,
        label: progress.bossesDefeated.centinela
          ? 'Altar de Vado Ceniza (Vigilia cumplida)'
          : 'Altar de Vado Ceniza · Despertar al Primer Custodio',
        dialogueId: progress.bossesDefeated.centinela ? 'vado_altar_cleared' : 'vado_altar_custodian',
      },
      {
        id: 'vado_well',
        x: -5.8,
        z: -1.2,
        radius: 3.1,
        label: progress.wellOpened ? 'Examinar Pozo de Cuarzo' : 'Abrir Pozo Sellado',
        dialogueId: progress.wellOpened ? 'vado_well_open' : 'vado_well_sealed',
      },
      {
        id: 'vado_elder',
        x: -1.6,
        z: -4.2,
        radius: 2.3,
        label: 'Hablar con el Anciano',
        dialogueId: 'vado_elder_start',
        spritePath: 'assets/sprites/npc_clerigo.png',
        spriteScale: 2.05,
        isArenaNpc: true,
      },
      {
        id: 'vado_merchant',
        x: 7.0,
        z: 0.8,
        radius: 2.5,
        label: 'Hablar con el Mercader (Tienda)',
        dialogueId: 'vado_merchant',
        spritePath: 'assets/sprites/npc_mercader.png',
        spriteScale: 2.0,
        isArenaNpc: true,
      }
    );

    // North portal to Prados de Ceniza
    portals.push({
      x: 0,
      z: -19.2,
      radius: 2.2,
      targetZone: 'prados_ceniza',
      targetX: 0,
      targetZ: 16.5,
      label: 'Hacia Prados de Ceniza',
    });
    group.add(createPortalBeacon(0, -19.2, 0x72e0ee));
  } else if (zoneId === 'prados_ceniza') {
    // Meadow 1: Prados de Ceniza (expansive misty meadow with crossroads, pine groves, wild shrubs & boulders)
    fogColor = 0x1a2024;
    fogDensity = 0.015;
    grassCount = 5200;
    deco.ground({
      base: 'hierba', mid: 'tierra', path: 'adoquin', scale: [0.24, 0.26, 0.26],
      paint: (m) => {
        m.road([[0.4, 26], [0, 14], [-0.5, 7], [0, 0], [0.5, -8], [0, -15], [0, -26]], 4.3, 1.9);
        m.road([[0, 0], [6, 0.5], [13, -0.3], [26, 0]], 3.5, 1.8);
        m.road([[0, 0], [-7, 0.4], [-13, -0.4], [-26, 0]], 1.6, 2.4);
        for (const [x, z, r] of [[-5, -7, 2.4], [7, 9, 2.2], [-9, 14, 2.6], [12, -10, 2.4], [-13, -9, 2], [5, -13, 1.8]]) m.dirt(x, z, r);
      },
    });

    // Stone road lanterns
    for (const [lx, lz] of [[-3.8, 10.5], [3.8, 10.5], [-3.8, -10.5], [3.8, -10.5], [11.5, -3.5], [11.5, 3.5]]) {
      deco.lamp(lx, lz);
      colliders.push({ x: lx, z: lz, r: 0.65 });
      if (lanternPositions.length < 4) {
        lanternPositions.push({ x: lx, y: 2.5, z: lz, color: 0xffac44, intensity: 13 });
      }
    }

    for (const [fx, fz, fk] of [[-3.6, 4.6, 1.1], [3.9, 6.2, 1], [-4.4, -8.6, 1.2], [5.2, -3.8, 1], [-12.4, 8.8, 1.2], [12.6, 9.6, 1.1], [-3.4, 13.4, 1]]) deco.fern(fx, fz, fk);
    for (const [x, z, k] of [[2.9, 3.4, 0.3], [-2.9, -4.2, 0.34], [3.1, -7.6, 0.28], [-3.0, 9.0, 0.3], [8.4, 2.4, 0.3]]) deco.stone(x, z, k);
    for (const [tx, tz, sc] of [
      [-11.5, 12.5, 1.4], [-15.5, 4.5, 1.35], [-14.0, -5.5, 1.3], [-11.5, -14.5, 1.45],
      [13.5, 13.0, 1.35], [16.5, 7.5, 1.25], [14.5, -12.8, 1.35], [-18.2, -11.5, 1.25],
      [-7.2, 2.2, 1.15], [7.8, -6.2, 1.2],
    ]) {
      deco.pine(tx, tz, sc);
      colliders.push({ x: tx, z: tz, r: 1.15 });
    }
    for (const [bx, bz, sc] of [
      [-8.2, 8.2, 1.15], [-9.5, -8.8, 1.2], [8.5, 8.5, 1.1], [10.2, -8.2, 1.25],
      [-5.8, -3.2, 0.95], [6.8, 4.8, 1.05], [-15.8, 11.2, 1.2],
    ]) {
      deco.bush(bx, bz, sc);
      colliders.push({ x: bx, z: bz, r: 0.8 * sc });
    }
    for (const [bx, bz, sc] of [[-7.6, 5.2, 1.25], [9.2, 6.8, 1.1], [-10.8, -2.5, 1.0], [15.5, -6.5, 1.2]]) {
      deco.boulder(bx, bz, sc);
      colliders.push({ x: bx, z: bz, r: 0.95 * sc });
    }

    enemySpawns.push(
      { id: 'prados_sab_1', kind: 'sabueso', x: -4.8, z: -2.5 },
      { id: 'prados_err_1', kind: 'errante', x: 6.5, z: -6.8 },
      { id: 'prados_sab_2', kind: 'sabueso', x: 8.5, z: 4.5 },
      { id: 'prados_err_2', kind: 'errante', x: -7.5, z: -11.5 }
    );

    portals.push(
      {
        x: 0,
        z: 19.6,
        radius: 2.2,
        targetZone: 'vado_ceniza',
        targetX: 0,
        targetZ: -16.0,
        label: 'Volver a Vado Ceniza',
      },
      {
        x: 0,
        z: -19.6,
        radius: 2.2,
        targetZone: 'vega_cuarzo',
        targetX: 0,
        targetZ: 16.5,
        label: 'Hacia Vega de Cuarzo',
      },
      {
        x: 19.6,
        z: 0,
        radius: 2.2,
        targetZone: 'sendero_molino',
        targetX: -16.5,
        targetZ: 0,
        label: 'Hacia Sendero del Molino',
      },
      {
        x: -19.6,
        z: 0,
        radius: 2.2,
        targetZone: 'cripta_ceniza',
        targetX: 16.5,
        targetZ: 0,
        label: 'Descender a Cripta de la Ceniza',
        gateId: 'gate.ash_crypt',
        lockedReason: 'Portón de Ceniza sellado. Rompe primero el sello del Pozo de Vado Ceniza.',
      }
    );
    group.add(createPortalBeacon(0, 19.6, 0x72e0ee));
    group.add(createPortalBeacon(0, -19.6, 0xf29544));
    group.add(createPortalBeacon(19.6, 0, 0xd6b67c));
    group.add(createPortalBeacon(-19.6, 0, 0xff7838));
  } else if (zoneId === 'sendero_molino') {
    // Meadow 3: Sendero del Molino (expanded Mill Toll road + Frost Fang shrine)
    fogColor = 0x1d1c22;
    fogDensity = 0.015;
    grassCount = 5000;
    grassLook = { dry: 0.34, tint: 0xfff0d0 };
    deco.ground({
      base: 'hierba', mid: 'tierra', path: 'adoquin', scale: [0.24, 0.26, 0.26], tint: 0xfff2dc,
      paint: (m) => {
        m.road([[-26, 0], [-12, 0.4], [-4, -0.4], [5, 0.3], [14, 0], [26, 0]], 3.9, 1.9);
        m.road([[0, 0], [0.5, 10], [0, 26]], 2.4, 2.2);
        m.disc(16.2, 0, 3.4, 1.8);
        for (const [x, z, r] of [[-8, -6, 2.6], [6, 9, 2.4], [-13, 8, 2.2], [9, -7, 2.4]]) m.dirt(x, z, r);
      },
    });

    for (const [lx, lz] of [[3.2, -3.8], [3.2, 3.8], [-10.5, -3.8], [-10.5, 3.8], [13.5, -3.8], [13.5, 3.8]]) {
      deco.lamp(lx, lz);
      colliders.push({ x: lx, z: lz, r: 0.65 });
      if (lanternPositions.length < 4) {
        lanternPositions.push({ x: lx, y: 2.5, z: lz, color: 0xffa840, intensity: 14 });
      }
    }
    deco.fence(3.2, -10.8, 11.5, Math.PI / 2);
    deco.fence(3.2, 10.8, 11.5, Math.PI / 2);

    for (const [tx, tz, sc] of [
      [-13.5, -12.5, 1.35], [-11.0, 13.0, 1.25], [13.5, -12.0, 1.3], [14.0, 12.2, 1.35],
      [-4.5, -11.8, 1.2], [-3.8, 11.5, 1.2], [9.5, -9.8, 1.15], [9.8, 10.2, 1.15],
    ]) {
      deco.pine(tx, tz, sc);
      colliders.push({ x: tx, z: tz, r: 1.15 });
    }
    for (const [bx, bz, sc] of [
      [-7.5, -7.8, 1.15], [-6.8, 8.2, 1.1], [7.2, -7.5, 1.2], [7.8, 7.2, 1.15],
      [16.2, -6.5, 1.1], [16.5, 6.8, 1.15],
    ]) {
      deco.bush(bx, bz, sc);
      colliders.push({ x: bx, z: bz, r: 0.8 * sc });
    }
    for (const [rx, rz, sc] of [[-14.5, 7.2, 1.15], [11.2, -6.8, 1.05]]) {
      deco.boulder(rx, rz, sc);
      colliders.push({ x: rx, z: rz, r: 0.95 * sc });
    }

    // Frost Fang crystal shrine in the eastern alcove
    const shrineCrystal = createCrystalSpire(16.2, 0, 0x72e0ee, textures.scenery, 1.35);
    group.add(shrineCrystal);
    animatedObjects.push({ mesh: shrineCrystal, baseY: 1.22, phase: 1.2, spin: 0.7 });
    colliders.push({ x: 16.2, z: 0, r: 1.05 });

    interactables.push(
      {
        id: 'toll_collector',
        x: 3.2,
        z: -0.6,
        radius: 2.7,
        label: 'Hablar con el Recaudador del Peaje',
        dialogueId:
          progress.millToll === 'paid'
            ? 'mill_toll_paid_done'
            : progress.millToll === 'refused'
            ? 'mill_toll_refused_done'
            : 'mill_toll_start',
        spritePath: 'assets/sprites/npc_recaudador.png',
        spriteScale: 2.05,
      },
      {
        id: 'shrine_frost_fang',
        x: 16.2,
        z: 0,
        radius: 2.8,
        label: progress.unlockedWeapons.includes('weapon.frost_fang')
          ? 'Altar helado (Colmillo ya recogido)'
          : 'Recoger Colmillo de Escarcha',
        chestWeapon: 'weapon.frost_fang',
      }
    );

    enemySpawns.push(
      { id: 'molino_aco_1', kind: 'acolito', x: -5.2, z: -3.4 },
      { id: 'molino_err_1', kind: 'errante', x: 9.8, z: 4.2 },
      { id: 'molino_sab_1', kind: 'sabueso', x: 11.5, z: -4.5 }
    );

    portals.push(
      {
        x: -19.5,
        z: 0,
        radius: 2.2,
        targetZone: 'prados_ceniza',
        targetX: 16.2,
        targetZ: 0,
        label: 'Volver a Prados de Ceniza',
      },
      {
        x: 0,
        z: 19.5,
        radius: 2.2,
        targetZone: 'capilla_escarcha',
        targetX: 0,
        targetZ: -16.2,
        label: 'Entrar a Capilla de la Escarcha',
        gateId: 'gate.frost_chapel',
        requiresKeyItem: 'seal_pass',
        lockedReason: 'Capilla sellada (gate.frost_chapel). Obtén el Salvoconducto del Sello en el Peaje o la Llave de cuarzo.',
      }
    );
    group.add(createPortalBeacon(-19.5, 0, 0x72e0ee));
    group.add(createPortalBeacon(0, 19.5, 0x6ee8ff));
  } else if (zoneId === 'vega_cuarzo') {
    // Meadow 2: Vega de Cuarzo (Grand Ruins Arena + Boss 1: Centinela de Cuarzo)
    fogColor = 0x221b18;
    fogDensity = 0.014;
    sunColor = 0xffc682;
    sunIntensity = 2.5;

    grassCount = 4200;
    grassLook = { dry: 0.42, tint: 0xffe6b8 };
    deco.ground({
      base: 'hierba', mid: 'tierra', path: 'losa', scale: [0.24, 0.26, 0.2], tint: 0xffeed4,
      paint: (m) => {
        m.disc(0, 0, 12.3, 2.2);
        for (const [x, z] of [[0, 26], [0, -26], [26, 0], [-26, 0]]) m.road([[x * 0.4, z * 0.4], [x, z]], 3.2, 2);
      },
    });

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.25;
      const rx = Math.cos(a) * 14.0;
      const rz = Math.sin(a) * 14.0;
      group.add(createLanternPillar(rx, rz, deco, 0xff9b38));
      colliders.push({ x: rx, z: rz, r: 0.7 });
      if (i < 4) {
        lanternPositions.push({ x: rx, y: 2.5, z: rz, color: 0xff9b38, intensity: 14 });
      }
    }

    // Golden-amber quartz outcrops + perimeter pines & bushes
    for (const [cx, cz] of [[-10.8, -8.8], [10.8, -8.8], [-11.2, 9.2], [11.2, 9.2]]) {
      const sp = createCrystalSpire(cx, cz, 0xf2a444, textures.scenery, 1.3);
      group.add(sp);
      colliders.push({ x: cx, z: cz, r: 0.9 });
    }
    for (const [tx, tz, sc] of [
      [-16.8, -14.2, 1.35], [16.8, -14.2, 1.35], [-16.8, 14.2, 1.3], [16.8, 14.2, 1.3],
      [-16.5, -6.5, 1.2],
    ]) {
      deco.pine(tx, tz, sc);
      colliders.push({ x: tx, z: tz, r: 1.15 });
    }
    for (const [bx, bz, sc] of [
      [-14.5, 11.2, 1.2], [14.5, 11.2, 1.15], [-14.2, -11.5, 1.1], [14.2, -11.5, 1.2],
    ]) {
      deco.bush(bx, bz, sc);
      colliders.push({ x: bx, z: bz, r: 0.8 * sc });
    }

    if (!progress.bossesDefeated.centinela) {
      enemySpawns.push({ id: 'boss_centinela', kind: 'centinela', x: 0, z: -3.2, isBoss: true });
    } else {
      enemySpawns.push(
        { id: 'vega_err_1', kind: 'errante', x: -6.5, z: -3.0 },
        { id: 'vega_aco_1', kind: 'acolito', x: 6.5, z: -3.5 }
      );
    }

    portals.push(
      {
        x: 0,
        z: 19.6,
        radius: 2.2,
        targetZone: 'prados_ceniza',
        targetX: 0,
        targetZ: -16.5,
        label: 'Volver a Prados de Ceniza',
      },
      {
        x: -19.6,
        z: 0,
        radius: 2.2,
        targetZone: 'sima_cuarzo',
        targetX: 16.5,
        targetZ: 0,
        label: 'Descender a La Sima de Cuarzo',
        gateId: 'gate.sima_descent',
        requiresKeyItem: 'quartz_key',
        lockedReason: 'El descenso a La Sima está sellado (gate.sima_descent). Recoge la Llave de cuarzo del Primer Custodio.',
      },
      {
        x: 19.6,
        z: 0,
        radius: 2.2,
        targetZone: 'claustro_juicio',
        targetX: -16.5,
        targetZ: 0,
        label: 'Cruzar al Claustro del Juicio',
        gateId: 'gate.judgment_cloister',
        requiresKeyItem: 'quartz_key',
        lockedReason: 'Portón Inquisitorial sellado (gate.judgment_cloister). Requiere Llave de cuarzo o Esquirla del Sello.',
      },
      {
        x: 0,
        z: -19.6,
        radius: 2.2,
        targetZone: 'alto_sello',
        targetX: 0,
        targetZ: 16.5,
        label: 'Ascender a Alto Sello',
        gateId: 'gate.alto_sello_ascent',
        requiresKeyItem: 'crystal_shard_main',
        lockedReason: 'El sello de Alto Sello rechaza tu paso (gate.alto_sello_ascent). Recoge la Esquirla del Sello en La Sima.',
      }
    );
    group.add(createPortalBeacon(0, 19.6, 0x72e0ee));
    group.add(createPortalBeacon(-19.6, 0, 0x6ce8ff));
    group.add(createPortalBeacon(19.6, 0, 0xc87aff));
    group.add(createPortalBeacon(0, -19.6, 0xd94a4a));
  } else if (zoneId === 'sima_cuarzo') {
    // Dungeon 1: La Sima de Cuarzo (Expansive frost-crystal cavern + Boss 2: Maren)
    fogColor = 0x0d1520;
    fogDensity = 0.019;
    ambientSky = 0x5682a8;
    ambientGround = 0x16202e;
    ambientIntensity = 1.45;
    sunColor = 0x9ce2ff;
    sunIntensity = 1.9;

    deco.ground({
      base: 'sima', mid: 'losa', path: 'losa', scale: [0.2, 0.2, 0.2], tint: 0xd2dcE6, glow: 0.95, rough: 0.72,
      paint: (m) => {
        m.disc(0, 0, 5.2, 2.6);
        for (const [x, z, r] of [[-11, -9, 3.2], [11, 9, 3], [8, -13, 2.8], [-10, 11, 3], [16, 0, 3.4]]) m.dirt(x, z, r);
      },
    });

    for (const [cx, cz, sc] of [
      [-15.5, -13.5, 2.0], [-16.8, 0.5, 1.85], [-14.8, 13.8, 2.1],
      [0.5, -16.5, 1.9], [13.5, -13.5, 1.8], [13.8, 13.5, 1.9],
      [-7.5, -14.2, 1.5], [-7.5, 14.2, 1.5], [7.5, -12.5, 1.45],
    ]) {
      const sp = createCrystalSpire(cx, cz, 0x62d9f2, textures.scenery, sc);
      group.add(sp);
      colliders.push({ x: cx, z: cz, r: 1.0 * sc });
    }
    for (const [rx, rz, sc] of [[-12.2, -6.5, 1.3], [-12.2, 6.8, 1.25], [10.5, -8.2, 1.2], [10.5, 8.2, 1.2]]) {
      deco.boulder(rx, rz, sc);
      colliders.push({ x: rx, z: rz, r: 0.95 * sc });
    }

    for (const [lx, lz] of [[-8.5, -8.5], [8.5, -8.5], [-8.5, 8.5], [8.5, 8.5]]) {
      lanternPositions.push({ x: lx, y: 2.8, z: lz, color: 0x62e2ff, intensity: 16 });
    }

    if (!progress.bossesDefeated.maren) {
      enemySpawns.push({ id: 'boss_maren', kind: 'maren', x: -4.8, z: 0, isBoss: true });
    } else {
      enemySpawns.push(
        { id: 'sima_err_1', kind: 'errante', x: -3.5, z: -6.0 },
        { id: 'sima_err_2', kind: 'errante', x: -3.5, z: 6.0 }
      );
    }

    portals.push({
      x: 19.5,
      z: 0,
      radius: 2.2,
      targetZone: 'vega_cuarzo',
      targetX: -16.2,
      targetZ: 0,
      label: 'Salir hacia Vega de Cuarzo',
    });
    group.add(createPortalBeacon(19.5, 0, 0x72e0ee));
  } else if (zoneId === 'alto_sello') {
    // Settlement 2 & Climax: Alto Sello (Grand Crimson Mother Crystal Altar + Boss 3: El Rey Ciego)
    fogColor = 0x1a1216;
    fogDensity = 0.015;
    ambientSky = 0x866876;
    ambientGround = 0x2a1c1e;
    ambientIntensity = 1.45;
    sunColor = 0xffc8a8;
    sunIntensity = 2.1;

    deco.ground({
      base: 'losa', mid: 'tierra', path: 'adoquin', scale: [0.2, 0.26, 0.24], tint: 0xe8d0d4, rough: 0.84,
      paint: (m) => {
        m.disc(0, -4.5, 10.8, 0.8);
        m.road([[0, 6], [0, 26]], 4.6, 0.8);
        for (const [x, z, r] of [[-14, 8, 3], [14, 7, 3], [-15, -12, 3], [15, -13, 3]]) m.dirt(x, z, r, 0.8);
      },
    });

    // Grand circular runic altar platform
    const dais = new THREE.Mesh(
      new THREE.CylinderGeometry(10.5, 11.1, 0.25, 64),
      stoneTop({ map: piel ? makeTiledTex(esc.map.losa, 21 / lado('losa'), 21 / lado('losa')) : makeTiledTex(esc.map.losa, 4.5, 4.5), normalMap: piel ? null : makeTiledTex(esc.nor.losa, 4.5, 4.5, false), roughness: 0.82 })
    );
    dais.position.set(0, 0.1, -4.5);
    dais.receiveShadow = true;
    group.add(dais);

    const runeRing = new THREE.Mesh(
      new THREE.CircleGeometry(8, 64),
      new THREE.MeshBasicMaterial({
        map: warningTexture(),
        color: 0xa82830,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    runeRing.rotation.x = -Math.PI / 2;
    runeRing.position.set(0, 0.24, -4.5);
    group.add(runeRing);

    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.2, 2.0), wallMat);
    pedestal.position.set(0, 0.75, -7.8);
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    group.add(pedestal);
    colliders.push({ x: 0, z: -7.8, r: 1.55 });

    const motherCrystal = createCrystalSpire(0, -7.8, 0xff3b42, textures.scenery, 1.45, false);
    motherCrystal.position.set(0, 2.35, -7.8);
    group.add(motherCrystal);
    animatedObjects.push({ mesh: motherCrystal, baseY: 2.35, phase: 0.5, spin: 0.65 });

    // Glowing icy-blue quartz vein materials for Alto Sello final boss atmosphere
    const quartzVeinMat = new THREE.MeshStandardMaterial({
      color: 0x8ceeff,
      emissive: 0x2ba8d8,
      emissiveIntensity: 1.15,
      roughness: 0.22,
      metalness: 0.18,
    });
    const quartzShardMat = new THREE.MeshStandardMaterial({
      color: 0xbaf6ff,
      emissive: 0x3ec8f2,
      emissiveIntensity: 1.35,
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0.9,
    });

    // Helper: Grand stone column overgrown with creeping icy-blue quartz veins & shards
    const addQuartzOvergrownColumn = (cx: number, cz: number, height = 5.4, radius = 0.72) => {
      const colGroup = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.18, radius * 1.26, 0.55, 10), wallMat);
      base.position.y = 0.275;
      base.castShadow = true;
      base.receiveShadow = true;
      colGroup.add(base);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.92, radius, height, 10), wallMat);
      shaft.position.y = height * 0.5 + 0.35;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      colGroup.add(shaft);

      // Creeping vertical & diagonal quartz veins climbing the column
      for (let v = 0; v < 4; v++) {
        const ang = (v * Math.PI) / 2 + (cx * 0.17 + cz * 0.13);
        const veinH = height * (0.48 + (v % 2) * 0.28);
        const vein = new THREE.Mesh(new THREE.BoxGeometry(0.13, veinH, 0.16), quartzVeinMat);
        vein.position.set(
          Math.cos(ang) * (radius * 0.95),
          0.55 + veinH * 0.45,
          Math.sin(ang) * (radius * 0.95)
        );
        vein.rotation.y = -ang;
        vein.rotation.z = (v % 2 === 0 ? 1 : -1) * 0.14;
        colGroup.add(vein);

        // Jutting crystal cluster at base & mid-column
        const shard = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.92, 5), quartzShardMat);
        shard.position.set(
          Math.cos(ang + 0.35) * (radius * 1.05),
          0.65 + (v % 3) * 0.95,
          Math.sin(ang + 0.35) * (radius * 1.05)
        );
        shard.rotation.z = Math.cos(ang) * 0.55;
        shard.rotation.x = Math.sin(ang) * 0.55;
        colGroup.add(shard);
      }

      colGroup.position.set(cx, 0, cz);
      group.add(colGroup);
      colliders.push({ x: cx, z: cz, r: radius * 1.15 });
    };

    // Grand sanctuary columns flanking the Blind King's arena
    for (const [cx, cz] of [
      [-11.2, -9.8], [11.2, -9.8],
      [-12.2, -2.5], [12.2, -2.5],
      [-11.2, 4.8], [11.2, 4.8],
    ]) {
      addQuartzOvergrownColumn(cx, cz, 5.6, 0.78);
    }

    // Anteroom Boss Doorway Archway at z = 11.4 separating the Cleric's anteroom from the boss chamber
    addQuartzOvergrownColumn(-4.8, 11.4, 5.2, 0.85);
    addQuartzOvergrownColumn(4.8, 11.4, 5.2, 0.85);
    const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.1, 1.45), wallMat);
    doorLintel.position.set(0, 5.55, 11.4);
    doorLintel.castShadow = true;
    doorLintel.userData.tapa = true; // se oculta cuando queda entre la camara y el duelo
    group.add(doorLintel);
    // Low stone parapet walls flanking the boss door archway so the anteroom feels distinct
    for (const side of [-1, 1]) {
      const flankWall = new THREE.Mesh(new THREE.BoxGeometry(11.0, 2.8, 1.1), wallMat);
      flankWall.position.set(side * 11.2, 1.4, 11.4);
      flankWall.castShadow = true;
      flankWall.receiveShadow = true;
      group.add(flankWall);
      for (let wx = 6.6; wx <= 15.6; wx += 2.2) {
        colliders.push({ x: side * wx, z: 11.4, r: 0.95 });
      }
    }

    // Decorative quartz vein overgrowth creeping across the floor & dais
    const floorVeins: Array<[number, number, number, number, number]> = [
      [-6.8, -6.2, 7.4, 0.22, 0.42],
      [6.8, -6.2, 7.4, 0.22, -0.42],
      [-8.2, 0.8, 6.8, 0.2, -0.28],
      [8.2, 0.8, 6.8, 0.2, 0.28],
      [-5.6, 6.4, 5.8, 0.18, 0.62],
      [5.6, 6.4, 5.8, 0.18, -0.62],
      [0, 3.8, 5.2, 0.16, Math.PI / 2],
      [-3.4, -10.4, 4.6, 0.18, 0.24],
      [3.4, -10.4, 4.6, 0.18, -0.24],
    ];
    for (const [vx, vz, vLen, vWid, vRot] of floorVeins) {
      const veinStrip = new THREE.Mesh(new THREE.BoxGeometry(vLen, 0.06, vWid), quartzVeinMat);
      veinStrip.position.set(vx, 0.16, vz);
      veinStrip.rotation.y = vRot;
      group.add(veinStrip);

      // Small crystalline shard emerging along the floor vein
      const fShard = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.68, 5), quartzShardMat);
      fShard.position.set(vx + Math.cos(vRot) * (vLen * 0.32), 0.36, vz - Math.sin(vRot) * (vLen * 0.32));
      fShard.rotation.z = 0.28;
      fShard.rotation.y = vRot;
      group.add(fShard);
    }

    // Floating icy-blue quartz dust particles throughout the Alto Sello sanctuary
    const dustCount = 140;
    const dustPositions = new Float32Array(dustCount * 3);
    const dustColors = new Float32Array(dustCount * 3);
    const dustBaseY = new Float32Array(dustCount);
    const dustPhases = new Float32Array(dustCount);
    const dustSpeeds = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      const px = (Math.random() - 0.5) * 30;
      const py = 0.45 + Math.random() * 5.8;
      const pz = -13.5 + Math.random() * 29.5;
      dustPositions[i * 3] = px;
      dustPositions[i * 3 + 1] = py;
      dustPositions[i * 3 + 2] = pz;
      dustBaseY[i] = py;
      dustPhases[i] = Math.random() * Math.PI * 2;
      dustSpeeds[i] = 0.65 + Math.random() * 0.95;
      const tint = Math.random();
      dustColors[i * 3] = 0.46 + tint * 0.38;
      dustColors[i * 3 + 1] = 0.84 + tint * 0.14;
      dustColors[i * 3 + 2] = 0.98;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustColors, 3));
    const dustMat = new THREE.PointsMaterial({
      size: 0.26,
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    daForma(dustMat, false).value = FORMA.esquirla;
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    dustPoints.frustumCulled = false;
    group.add(dustPoints);
    quartzDust = {
      points: dustPoints,
      baseY: dustBaseY,
      phases: dustPhases,
      speeds: dustSpeeds,
    };

    // Fire braziers & icy-blue lantern pillars flanking the sanctuary & anteroom
    for (const [bx, bz, col] of [
      [-5.2, -9.2, 0x5cdbff], [5.2, -9.2, 0x5cdbff],
      [-9.2, 1.8, 0x72e0ee], [9.2, 1.8, 0x72e0ee],
      [-3.8, 14.8, 0xffa64c], [3.8, 14.8, 0xffa64c],
    ] as Array<[number, number, number]>) {
      group.add(createLanternPillar(bx, bz, deco, col));
      colliders.push({ x: bx, z: bz, r: 0.68 });
    }
    // Pulsing icy-blue point lights flanking the boss chamber + crimson Mother Crystal glow
    lanternPositions.push(
      { x: -7.5, y: 3.1, z: -3.5, color: 0x58dcff, intensity: 24, pulse: true, pulseSpeed: 2.3 },
      { x: 7.5, y: 3.1, z: -3.5, color: 0x58dcff, intensity: 24, pulse: true, pulseSpeed: 2.8 },
      { x: 0, y: 3.0, z: -7.8, color: 0x6ce8ff, intensity: 22, pulse: true, pulseSpeed: 1.9 }
    );

    const hasBlindCrown =
      (progress.inventory.blind_king_crown ?? 0) > 0 ||
      (progress.bossesDefeated.rey_ciego &&
        !(progress.pendingBossDrops ?? []).some((d) => d.custodian === 'rey_ciego'));

    interactables.push(
      {
        id: 'mother_altar',
        x: 0,
        z: -7.8,
        radius: 3.4,
        label: hasBlindCrown
          ? 'Tocar el Altar del Cristal Madre (Decidir Final)'
          : 'Altar del Cristal Madre (Sellado)',
        dialogueId: hasBlindCrown ? 'altar_ready' : 'altar_locked',
      },
      {
        // Relocated safely into the anteroom before the boss door
        id: 'alto_cleric',
        x: -3.6,
        z: 15.6,
        radius: 2.8,
        label: 'Hablar con el Clérigo (Antesala · Almacén)',
        dialogueId: 'alto_cleric',
        spritePath: 'assets/sprites/npc_clerigo.png',
        spriteScale: 2.05,
        isArenaNpc: false,
      }
    );

    if (!progress.bossesDefeated.rey_ciego) {
      enemySpawns.push({ id: 'boss_rey_ciego', kind: 'rey_ciego', x: 0, z: -1.8, isBoss: true });
    }

    portals.push({
      x: 0,
      z: 19.6,
      radius: 2.2,
      targetZone: 'vega_cuarzo',
      targetX: 0,
      targetZ: -16.5,
      label: 'Volver a Vega de Cuarzo',
    });
    group.add(createPortalBeacon(0, 19.6, 0x72e0ee));
  } else if (zoneId === 'cripta_ceniza') {
    // New Room 1: Cripta de la Ceniza (Burn, Stagger, Marked enemies)
    fogColor = 0x1e1310;
    fogDensity = 0.018;
    ambientSky = 0x8a7468;
    ambientGround = 0x2e211b;
    ambientIntensity = 1.75;
    sunColor = 0xffc08e;
    sunIntensity = 1.95;

    deco.ground({
      base: 'losa', mid: 'tierra', path: 'adoquin', scale: [0.2, 0.26, 0.24], tint: 0xffe6d8, rough: 0.88,
      paint: (m) => {
        m.road([[-26, 0], [26, 0]], 3.6, 0.9);
        m.disc(0, 0, 5.4, 1.2);
        for (const [x, z, r] of [[-11, -8, 3.4], [10, 10, 3], [7, -11, 2.8], [-9, 10, 2.8], [14, -5, 2.4]]) m.dirt(x, z, r);
      },
    });

    for (const [bx, bz] of [
      [-9.5, -8.5], [9.5, -8.5], [-9.5, 8.5], [9.5, 8.5], [0, -12.5], [0, 12.5],
    ]) {
      group.add(createLanternPillar(bx, bz, deco, 0xff6e2b));
      colliders.push({ x: bx, z: bz, r: 0.68 });
    }
    for (const [cx, cz] of [[-12.5, 0], [-6.5, -13.0], [-6.5, 13.0]]) {
      deco.boulder(cx, cz, 1.25);
      colliders.push({ x: cx, z: cz, r: 1.1 });
    }
    lanternPositions.push(
      { x: -9.5, y: 2.6, z: -8.5, color: 0xff6828, intensity: 17 },
      { x: 9.5, y: 2.6, z: -8.5, color: 0xff6828, intensity: 17 },
      { x: -9.5, y: 2.6, z: 8.5, color: 0xff8432, intensity: 16 },
      { x: 9.5, y: 2.6, z: 8.5, color: 0xff8432, intensity: 16 }
    );

    enemySpawns.push(
      { id: 'cripta_brasa_1', kind: 'errante_ceniza', x: -5.5, z: -3.5 },
      { id: 'cripta_sab_1', kind: 'sabueso', x: -1.0, z: 6.2 },
      { id: 'cripta_aco_1', kind: 'acolito', x: -8.5, z: 4.5 }
    );

    portals.push({
      x: 19.5,
      z: 0,
      radius: 2.2,
      targetZone: 'prados_ceniza',
      targetX: -16.2,
      targetZ: 0,
      label: 'Volver a Prados de Ceniza',
    });
    group.add(createPortalBeacon(19.5, 0, 0xff7838));
  } else if (zoneId === 'capilla_escarcha') {
    // New Room 2: Capilla de la Escarcha (Chill, Frozen, Haste enemies)
    fogColor = 0x0e1824;
    fogDensity = 0.017;
    ambientSky = 0x628eb8;
    ambientGround = 0x182534;
    ambientIntensity = 1.45;
    sunColor = 0xa8e8ff;
    sunIntensity = 1.95;

    deco.ground({
      base: 'sima', mid: 'losa', path: 'losa', scale: [0.2, 0.2, 0.2], tint: 0xdfe8f0, glow: 0.8, rough: 0.66,
      paint: (m) => {
        m.road([[0, -26], [0, 10]], 4, 1.6);
        m.disc(0, 0, 6.2, 1.8);
      },
    });

    for (const [bx, bz] of [
      [-8.5, -8.0], [8.5, -8.0], [-8.5, 8.0], [8.5, 8.0],
    ]) {
      group.add(createLanternPillar(bx, bz, deco, 0x6ce8ff));
      colliders.push({ x: bx, z: bz, r: 0.68 });
      lanternPositions.push({ x: bx, y: 2.6, z: bz, color: 0x6ce8ff, intensity: 16 });
    }
    for (const [cx, cz] of [[-12.0, 2.0], [12.0, 2.0], [0, 12.5]]) {
      group.add(createCrystalSpire(cx, cz, 0x72e0ee, textures.scenery, 1.35));
      colliders.push({ x: cx, z: cz, r: 0.95 });
    }

    enemySpawns.push(
      { id: 'capilla_vigia_1', kind: 'vigia_escarcha', x: -4.8, z: 3.5 },
      { id: 'capilla_tormenta_1', kind: 'sabueso_tormenta', x: 5.5, z: 2.5 },
      { id: 'capilla_vigia_2', kind: 'vigia_escarcha', x: 0.5, z: 8.5 }
    );

    portals.push({
      x: 0,
      z: -19.5,
      radius: 2.2,
      targetZone: 'sendero_molino',
      targetX: 0,
      targetZ: 16.2,
      label: 'Volver a Sendero del Molino',
    });
    group.add(createPortalBeacon(0, -19.5, 0x6ee8ff));
  } else {
    // New Room 3: Claustro del Juicio (Elite squad: Marked, Haste, Burn, Stagger, Frozen)
    fogColor = 0x171122;
    fogDensity = 0.016;
    ambientSky = 0x86848f;
    ambientGround = 0x28222e;
    ambientIntensity = 1.75;
    sunColor = 0xf0e8f6;
    sunIntensity = 2.05;

    deco.ground({
      base: 'losa', mid: 'tierra', path: 'adoquin', scale: [0.2, 0.26, 0.24], tint: 0xf4ecff, rough: 0.82,
      paint: (m) => {
        m.rect(-7.5, -7.5, 7.5, 7.5, 0.9);
        m.road([[-26, 0], [-6, 0]], 3.4, 0.9);
        for (const [x, z, r] of [[-12, -9, 3], [12, 10, 3], [-10, 12, 2.6], [9, -13, 2.6]]) m.dirt(x, z, r, 0.8);
      },
    });

    for (const [bx, bz] of [
      [-9.5, -9.5], [9.5, -9.5], [-9.5, 9.5], [9.5, 9.5],
    ]) {
      group.add(createLanternPillar(bx, bz, deco, 0xc87aff));
      colliders.push({ x: bx, z: bz, r: 0.68 });
      lanternPositions.push({ x: bx, y: 2.6, z: bz, color: 0xc87aff, intensity: 17 });
    }
    for (const [cx, cz] of [[12.5, -4.5], [12.5, 4.5], [0, -12.5]]) {
      group.add(createCrystalSpire(cx, cz, 0xb572f0, textures.scenery, 1.3));
      colliders.push({ x: cx, z: cz, r: 0.9 });
    }

    enemySpawns.push(
      { id: 'claustro_inq_1', kind: 'acolito_inquisidor', x: 5.5, z: -3.5 },
      { id: 'claustro_brasa_1', kind: 'errante_ceniza', x: 6.5, z: 4.5 },
      { id: 'claustro_tormenta_1', kind: 'sabueso_tormenta', x: 1.5, z: -6.8 }
    );

    portals.push({
      x: -19.5,
      z: 0,
      radius: 2.2,
      targetZone: 'vega_cuarzo',
      targetX: 16.2,
      targetZ: 0,
      label: 'Volver a Vega de Cuarzo',
    });
    group.add(createPortalBeacon(-19.5, 0, 0xc87aff));
  }

  deco.finish(grassCount, grassLook);
  if (piel) group.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.geometry instanceof THREE.BoxGeometry)) return;
    const m = o.material as THREE.MeshStandardMaterial, n = m === wallMat ? lado('muro') : m.map?.source === esc.map.madera.source ? lado('madera') : 0;
    if (!n) return;
    // caras en orden x, x, y, y, z, z: cuatro vertices cada una
    const { width: w, height: h, depth: d } = o.geometry.parameters, uv = o.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) { const c = i >> 3; uv.setXY(i, (uv.getX(i) * (c === 0 ? d : w)) / n, (uv.getY(i) * (c === 1 ? d : h)) / n); }
  });

  return {
    id: zoneId,
    group,
    bounds,
    portals,
    interactables,
    enemySpawns,
    colliders,
    lanternPositions,
    animatedObjects,
    quartzDust,
    fogColor,
    fogDensity,
    ambientSky,
    ambientGround,
    ambientIntensity,
    sunColor,
    sunIntensity,
  };
}
