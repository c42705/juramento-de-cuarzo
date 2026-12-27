import { createCrystalSpire, createPortalBeacon, type Obra } from './comun';

export function simaCuarzo(o: Obra): void {
  const { textures, progress, group, portals, enemySpawns, colliders, lanternPositions, deco } = o;
  // Dungeon 1: La Sima de Cuarzo (Expansive frost-crystal cavern + Boss 2: Maren)
  o.fogColor = 0x0d1520;
  o.fogDensity = 0.019;
  o.ambientSky = 0x5682a8;
  o.ambientGround = 0x16202e;
  o.ambientIntensity = 1.45;
  o.sunColor = 0x9ce2ff;
  o.sunIntensity = 1.9;

  deco.ground({
    base: 'sima', mid: 'losa', path: 'losa', scale: [0.2, 0.2, 0.2], tint: 0xd2dcE6, glow: 0.95, rough: 0.72,
    paint: (m) => {
      m.disc(0, 0, 5.2, 2.6);
      for (const [x, z, r] of [[-11, -9, 3.2], [11, 9, 3], [8, -13, 2.8], [-10, 11, 3], [16, 0, 3.4]]) m.dirt(x, z, r);
    },
  });

  for (const [cx, cz, sc] of [
    [-15.5, -13.5, 2.0], [-16.8, 0.5, 1.85], [-14.8, 13.8, 2.1],
    [4.6, -16.5, 1.9], [13.5, -13.5, 1.8], [13.8, 13.5, 1.9],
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
  portals.push({
    x: 0,
    z: -19.5,
    radius: 2.2,
    targetZone: 'minas_cuarzo',
    targetX: 0.5,
    targetZ: 16.5,
    label: 'Entrar en las Minas de Cuarzo',
    gateId: 'gate.quartz_mines',
    lockedReason: 'El latido de Maren sella el derrumbe. Vence a la Nodriza para abrir las Minas.',
  });
  portals.push({
    x: 0,
    z: 19.5,
    radius: 2.2,
    targetZone: 'vado_ceniza',
    targetX: -5.8,
    targetZ: 2.6,
    label: 'Subir por el Pozo a Vado Ceniza',
  });
  group.add(createPortalBeacon(0, 19.5, 0x72e0ee));
  group.add(createPortalBeacon(19.5, 0, 0x72e0ee));
  group.add(createPortalBeacon(0, -19.5, 0x58c8f0));
}
