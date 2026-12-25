import { createLanternPillar, createPortalBeacon, type Obra } from './comun';

export function criptaCeniza(o: Obra): void {
  const { group, portals, enemySpawns, colliders, lanternPositions, deco } = o;
  // New Room 1: Cripta de la Ceniza (Burn, Stagger, Marked enemies)
  o.fogColor = 0x1e1310;
  o.fogDensity = 0.018;
  o.ambientSky = 0x8a7468;
  o.ambientGround = 0x2e211b;
  o.ambientIntensity = 1.75;
  o.sunColor = 0xffc08e;
  o.sunIntensity = 1.95;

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
}
