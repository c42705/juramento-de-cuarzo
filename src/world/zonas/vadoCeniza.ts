import * as THREE from 'three';
import { warningTexture } from '../scenery';
import { makeTiledTex, stoneTop, createCrystalSpire, createPortalBeacon, colisionaTramo, type Obra } from './comun';

export function vadoCeniza(o: Obra): void {
  const { textures, progress, group, portals, interactables, colliders, lanternPositions, animatedObjects, deco, esc, piel, lado } = o;
  // Settlement 1: Vado Ceniza (expansive square with glowing cyan crystal well, market stall, pine grove, wild bushes & Altar)
  o.grassCount = 3400;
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
    [-14.8, -7.6, 5.6, 4.6, 0.12, 1], [14.9, -8.2, 5.8, 4.6, -0.12, 0], [-14.4, 11, 5.2, 4.4, 0.12, 0], [15.6, 8.4, 5.2, 4.4, -0.3, 1],
  ]) {
    deco.house(hx, hz, w, d, ry, gable === 1);
    for (const e of [-1, 1]) colliders.push({ x: hx + Math.cos(ry) * e * w * 0.24, z: hz - Math.sin(ry) * e * w * 0.24, r: d * 0.54 });
  }
  for (const [x, z] of [[-10.7, -4.6], [-11.6, -4.2], [10.9, -2.6], [11.0, -5.0], [-11, 8.4]]) {
    deco.barrel(x, z);
    colliders.push({ x, z, r: 0.5 });
  }
  for (const [x, z, ry] of [[-10.9, -3.2, 0.3], [11.4, -3.8, -0.2], [10.8, -0.9, 0.5], [11.4, 5.2, 0.2]]) {
    deco.crate(x, z, ry);
    colliders.push({ x, z, r: 0.65 });
  }
  deco.crate(11.35, -3.75, 0.25, 0.75, 1.15);
  // Fences, Pine groves, Wild Bushes & Mossy Boulders
  for (const [wx, wz, wl] of [
    [-12.5, -14.8, 12.5], [12.5, -14.8, 12.5], [-12.5, 14.8, 12.5], [12.5, 14.8, 12.5],
  ]) {
    deco.wall(wx, wz, wl);
    colisionaTramo(colliders, wx, wz, wl, 0, 0.3, 0.42);
  }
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
      label: progress.bossesDefeated.centinela ? 'Altar de Vado Ceniza (Vigilia cumplida)' : 'Altar de Vado Ceniza',
      dialogueId: progress.bossesDefeated.centinela ? 'vado_altar_cleared' : 'vado_altar_custodian',
    },
    {
      id: 'vado_well',
      x: -5.8,
      z: -1.2,
      radius: 3.1,
      label: (progress.inventory.quartz_key ?? 0) > 0
        ? 'Bajar por el Pozo con la Llave de cuarzo'
        : progress.bossesDefeated.centinela ? 'Examinar el Pozo' : 'Examinar el Pozo Sellado',
      dialogueId: (progress.inventory.quartz_key ?? 0) > 0
        ? 'vado_well_key'
        : progress.bossesDefeated.centinela ? 'vado_well_open' : 'vado_well_sealed',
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
  portals.push(
    { x: 0, z: 19.4, radius: 2.2, targetZone: 'bosque_petrificado', targetX: 0, targetZ: -16.4, label: 'Hacia el Bosque Petrificado', gateId: 'gate.petrified_forest', lockedReason: 'Una raíz de piedra cierra el camino. Tiembla al compás del Centinela: véncelo y cederá.' },
    { x: -18.6, z: 3.2, radius: 2.2, targetZone: 'marisma_sal', targetX: 14.8, targetZ: 0, label: 'Hacia la Marisma de Sal' }
  );
  group.add(createPortalBeacon(0, 19.4, 0xffb060), createPortalBeacon(-18.6, 3.2, 0xffb8c8));
}
