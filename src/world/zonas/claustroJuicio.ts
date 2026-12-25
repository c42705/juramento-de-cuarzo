import { createLanternPillar, createCrystalSpire, createPortalBeacon, type Obra } from './comun';

export function claustroJuicio(o: Obra): void {
  const { textures, group, portals, enemySpawns, colliders, lanternPositions, deco } = o;
  // New Room 3: Claustro del Juicio (Elite squad: Marked, Haste, Burn, Stagger, Frozen)
  o.fogColor = 0x171122;
  o.fogDensity = 0.016;
  o.ambientSky = 0x86848f;
  o.ambientGround = 0x28222e;
  o.ambientIntensity = 1.75;
  o.sunColor = 0xf0e8f6;
  o.sunIntensity = 2.05;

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
