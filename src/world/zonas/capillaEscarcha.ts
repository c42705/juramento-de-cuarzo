import { createLanternPillar, createCrystalSpire, createPortalBeacon, type Obra } from './comun';

export function capillaEscarcha(o: Obra): void {
  const { textures, group, portals, enemySpawns, colliders, lanternPositions, deco } = o;
  // New Room 2: Capilla de la Escarcha (Chill, Frozen, Haste enemies)
  o.fogColor = 0x0e1824;
  o.fogDensity = 0.017;
  o.ambientSky = 0x628eb8;
  o.ambientGround = 0x182534;
  o.ambientIntensity = 1.45;
  o.sunColor = 0xa8e8ff;
  o.sunIntensity = 1.95;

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
}
