import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bordillo, Laminas } from './interiores';
import { FORMA, daForma } from '../../systems/formas';
import { warningTexture } from '../scenery';
import { makeTiledTex, createLanternPillar, stoneTop, createCrystalSpire, createPortalBeacon, type Obra } from './comun';

export function altoSello(o: Obra): void {
  const { textures, progress, group, portals, interactables, enemySpawns, colliders, lanternPositions, animatedObjects, deco, esc, piel, lado, wallMat } = o;
  // Settlement 2 & Climax: Alto Sello (Grand Crimson Mother Crystal Altar + Boss 3: El Rey Ciego)
  o.fogColor = 0x1a1216;
  o.fogDensity = 0.015;
  o.ambientSky = 0x866876;
  o.ambientGround = 0x2a1c1e;
  o.ambientIntensity = 1.45;
  o.sunColor = 0xffc8a8;
  o.sunIntensity = 2.1;

  deco.ground({
    base: 'losa', mid: 'tierra', path: 'adoquin', scale: [0.2, 0.26, 0.24], paneles: 2, tint: 0xe8d0d4, rough: 0.84,
    paint: (m) => {
      m.disc(0, -4.5, 10.8, 0.8);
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

  // borde labrado del estrado, aro interior, escalones de subida y alfombra en la antesala; el ruedo queda liso para que el Rey se lea bien
  const lam = new Laminas(deco, group);
  bordillo(deco, 0, -4.5, 10.85, 0.34, 0.62);
  bordillo(deco, 0, -4.5, 8.35, 0.25, 0.3);
  for (const [w, h, z] of [[6.2, 0.1, 7.35], [5.4, 0.2, 6.9]]) for (let i = -2; i <= 2; i++) deco.bloque('cantera', w / 5 - 0.04, h + (i % 2) * 0.012, 0.56, (i * w) / 5, h / 2, z);
  lam.alfombra('alfombra', 0, 18.2, 0, 7.8);
  // muro del fondo con vidrieras y pendones de la corona
  const ZF = -17.6, AF = 4.4;
  deco.bloque('muro', 30, AF, 1.6, 0, AF / 2, ZF);
  deco.bloque('cantera', 30, 0.36, 0.3, 0, 0.18, ZF + 0.9);
  deco.bloque('cantera', 30, 0.14, 0.2, 0, 1.72, ZF + 0.86);
  deco.bloque('cantera', 30, 0.26, 2, 0, AF + 0.1, ZF);
  for (let i = -3; i <= 3; i++) {
    const x = i * 4.4;
    deco.bloque('cantera', 0.95, 0.5, 0.7, x, 0.25, ZF + 1.05);
    deco.cilindro('cantera', 0.36, 0.31, AF - 0.9, x, 0.5, ZF + 1.05, 12);
    deco.cilindro('cantera', 0.32, 0.5, 0.3, x, AF - 0.4, ZF + 1.05, 12);
    deco.bloque('cantera', 1, 0.2, 0.8, x, AF, ZF + 1.05);
    if (i === 3) break;
    for (const [n, dx, y] of [['pendon_rojo', -1.2, 2], ['vidriera', 0, 2.1], ['pendon_rojo', 1.2, 2]] as const) lam.pared(n, x + 2.2 + dx * 1.02, y, ZF + 0.83);
    lam.pared('nicho', x + 2.2, 0.42, ZF + 0.83);
  }
  for (let x = -14; x <= 14; x += 2) colliders.push({ x, z: ZF, r: 1.5 });
  for (const [n, x, z] of [['velas', -1.7, -7.1], ['velas', 1.7, -7.1], ['velas', -2.1, -7.9], ['velas', 2.1, -7.9]] as const) lam.pie(n, x, z, 0.23);
  for (const [n, x, z] of [['cascote', -13.6, -14.8], ['libros', 9.2, 15.4], ['urna', -9.6, 13], ['velas', 7.4, 13], ['cascote', 14.2, 9.6], ['cascote', -14.6, 3.6]] as const) lam.pie(n, x, z);
  lam.cierra();

  // Glowing icy-blue quartz vein materials for Alto Sello final boss atmosphere (reutilizados en esc.mats)
  let quartzVeinMat = esc.mats._altoVein as THREE.MeshStandardMaterial | undefined;
  if (!quartzVeinMat) {
    quartzVeinMat = new THREE.MeshStandardMaterial({
      color: 0x8ceeff,
      emissive: 0x2ba8d8,
      emissiveIntensity: 1.15,
      roughness: 0.22,
      metalness: 0.18,
    });
    quartzVeinMat.userData.shared = true;
    esc.mats._altoVein = quartzVeinMat;
  }
  let quartzShardMat = esc.mats._altoShard as THREE.MeshStandardMaterial | undefined;
  if (!quartzShardMat) {
    quartzShardMat = new THREE.MeshStandardMaterial({
      color: 0xbaf6ff,
      emissive: 0x3ec8f2,
      emissiveIntensity: 1.35,
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0.9,
    });
    quartzShardMat.userData.shared = true;
    esc.mats._altoShard = quartzShardMat;
  }

  // Geometrias agrupadas para reducir ~98 draw calls estaticos a 3 mallas identicas
  const colWallGeos: THREE.BufferGeometry[] = [];
  const veinGeos: THREE.BufferGeometry[] = [];
  const shardGeos: THREE.BufferGeometry[] = [];
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3(1, 1, 1);

  // Helper: Grand stone column overgrown with creeping icy-blue quartz veins & shards
  const addQuartzOvergrownColumn = (cx: number, cz: number, height = 5.4, radius = 0.72) => {
    const baseG = new THREE.CylinderGeometry(radius * 1.18, radius * 1.26, 0.55, 10);
    baseG.translate(cx, 0.275, cz);
    colWallGeos.push(baseG);

    const shaftG = new THREE.CylinderGeometry(radius * 0.92, radius, height, 10);
    shaftG.translate(cx, height * 0.5 + 0.35, cz);
    colWallGeos.push(shaftG);

    // Creeping vertical & diagonal quartz veins climbing the column
    for (let v = 0; v < 4; v++) {
      const ang = (v * Math.PI) / 2 + (cx * 0.17 + cz * 0.13);
      const veinH = height * (0.48 + (v % 2) * 0.28);
      const veinG = new THREE.BoxGeometry(0.13, veinH, 0.16);
      _e.set(0, -ang, (v % 2 === 0 ? 1 : -1) * 0.14);
      _q.setFromEuler(_e);
      _p.set(cx + Math.cos(ang) * (radius * 0.95), 0.55 + veinH * 0.45, cz + Math.sin(ang) * (radius * 0.95));
      veinG.applyMatrix4(_m.compose(_p, _q, _s));
      veinGeos.push(veinG);

      // Jutting crystal cluster at base & mid-column
      const shardG = new THREE.ConeGeometry(0.22, 0.92, 5);
      _e.set(Math.sin(ang) * 0.55, 0, Math.cos(ang) * 0.55);
      _q.setFromEuler(_e);
      _p.set(cx + Math.cos(ang + 0.35) * (radius * 1.05), 0.65 + (v % 3) * 0.95, cz + Math.sin(ang + 0.35) * (radius * 1.05));
      shardG.applyMatrix4(_m.compose(_p, _q, _s));
      shardGeos.push(shardG);
    }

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
    const veinG = new THREE.BoxGeometry(vLen, 0.06, vWid);
    _e.set(0, vRot, 0);
    _q.setFromEuler(_e);
    _p.set(vx, 0.16, vz);
    veinG.applyMatrix4(_m.compose(_p, _q, _s));
    veinGeos.push(veinG);

    // Small crystalline shard emerging along the floor vein
    const fShardG = new THREE.ConeGeometry(0.18, 0.68, 5);
    _e.set(0, vRot, 0.28);
    _q.setFromEuler(_e);
    _p.set(vx + Math.cos(vRot) * (vLen * 0.32), 0.36, vz - Math.sin(vRot) * (vLen * 0.32));
    fShardG.applyMatrix4(_m.compose(_p, _q, _s));
    shardGeos.push(fShardG);
  }

  const colMerged = mergeGeometries(colWallGeos);
  for (const g of colWallGeos) g.dispose();
  if (colMerged) {
    const colMesh = new THREE.Mesh(colMerged, wallMat);
    colMesh.castShadow = true;
    colMesh.receiveShadow = true;
    group.add(colMesh);
  }
  const veinMerged = mergeGeometries(veinGeos);
  for (const g of veinGeos) g.dispose();
  if (veinMerged) {
    group.add(new THREE.Mesh(veinMerged, quartzVeinMat));
  }
  const shardMerged = mergeGeometries(shardGeos);
  for (const g of shardGeos) g.dispose();
  if (shardMerged) {
    group.add(new THREE.Mesh(shardMerged, quartzShardMat));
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
  o.quartzDust = {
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
}
