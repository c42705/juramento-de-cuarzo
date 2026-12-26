import { createPortalBeacon, type Obra } from './comun';
import { armaCofre } from './plano';

export function pradosCeniza(o: Obra): void {
  const { group, portals, interactables, progress, enemySpawns, colliders, lanternPositions, deco } = o;
  // Meadow 1: Prados de Ceniza (expansive misty meadow with crossroads, pine groves, wild shrubs & boulders)
  o.fogColor = 0x1a2024;
  o.fogDensity = 0.015;
  o.grassCount = 5200;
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

  // Primer Perno agrietado: un cofre apartado del camino, entre los pinos del oeste
  const clave = 'prados_ceniza:cofre_perno', abierto = progress.mazmorras.includes(clave), { g, tapa } = armaCofre(deco, -17.4, 7.6);
  g.rotation.y = 0.5;
  group.add(g);
  if (abierto) tapa.rotation.x = -1.9;
  colliders.push({ x: -17.4, z: 7.6, r: 0.75 });
  interactables.push({ id: 'cofre_perno', x: -17.4, z: 7.6, radius: 2.1, label: abierto ? 'Cofre vacío' : 'Abrir el cofre', cofre: { item: 'cracked_bolt', cantidad: 1, clave, tapa } });
}
