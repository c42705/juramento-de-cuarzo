import { createCrystalSpire, createPortalBeacon, colisionaTramo, type Obra } from './comun';
import { armaCofre } from './plano';

export function senderoMolino(o: Obra): void {
  const { textures, progress, group, portals, interactables, enemySpawns, colliders, lanternPositions, animatedObjects, deco } = o;
  // Meadow 3: Sendero del Molino (expanded Mill Toll road + Frost Fang shrine)
  o.fogColor = 0x1d1c22;
  o.fogDensity = 0.015;
  o.grassCount = 5000;
  o.grassLook = { dry: 0.34, tint: 0xfff0d0 };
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
  for (const [fx, fz, fl, ry] of [
    [3.2, -10.8, 11.5, Math.PI / 2],
    [3.2, 10.8, 11.5, Math.PI / 2],
  ]) {
    deco.fence(fx, fz, fl, ry);
    colisionaTramo(colliders, fx, fz, fl, ry, 0.22);
  }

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
      lockedReason: 'Capilla sellada. Resuelve antes el Peaje del Molino.',
    }
  );
  // Cofre del molino: la Llave de cuarzo que escondio el Anciano. Sitio provisional hasta que exista el molino de Basto
  const clave = 'sendero_molino:cofre_llave', kx = -10.5, kz = -9.6;
  const abierto = progress.mazmorras.includes(clave) || (progress.inventory.quartz_key ?? 0) > 0;
  const { g, tapa } = armaCofre(deco, kx, kz);
  g.rotation.y = 0.35;
  group.add(g);
  if (abierto) tapa.rotation.x = -1.9;
  colliders.push({ x: kx, z: kz, r: 0.75 });
  interactables.push({
    id: 'cofre_llave', x: kx, z: kz, radius: 2.1, label: abierto ? 'Cofre vacío' : 'Abrir el cofre del molino',
    cofre: abierto ? undefined : { item: 'quartz_key', cantidad: 1, clave, tapa },
  });

  group.add(createPortalBeacon(-19.5, 0, 0x72e0ee));
  group.add(createPortalBeacon(0, 19.5, 0x6ee8ff));
}
