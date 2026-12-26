import { createPortalBeacon, type Obra } from './comun';
import { levantaPlano } from './plano';

export function criptaCeniza(o: Obra): void {
  const { group, portals, deco } = o;
  // New Room 1: Cripta de la Ceniza (Burn, Stagger, Marked enemies)
  o.fogColor = 0x1e1310;
  o.fogDensity = 0.018;
  o.ambientSky = 0x8a7468;
  o.ambientGround = 0x2e211b;
  o.ambientIntensity = 1.75;
  o.sunColor = 0xffc08e;
  o.sunIntensity = 1.95;

  deco.ground({
    base: 'losa', mid: 'tierra', path: 'adoquin', scale: [0.2, 0.26, 0.24], paneles: 2, tint: 0xffe6d8, rough: 0.88,
    paint: (m) => {
      m.disc(0, 0, 5.2, 0.9);
      for (const [x, z, r] of [[-15, 0, 3], [1, -15, 3.4], [2, 14, 3.4], [15, -13, 2.4], [-15, 14, 2.4]]) m.dirt(x, z, r);
    },
  });
  levantaPlano(o, [16.5, 0]);

  portals.push(
    {
      x: 19.5,
      z: 0,
      radius: 2.2,
      targetZone: 'prados_ceniza',
      targetX: -16.2,
      targetZ: 0,
      label: 'Volver a Prados de Ceniza',
    },
    {
      x: -13,
      z: 15,
      radius: 2.2,
      targetZone: 'camara_horno',
      targetX: 0,
      targetZ: 17,
      label: 'Entrar a la Cámara del Horno',
    }
  );
  group.add(createPortalBeacon(19.5, 0, 0xff7838), createPortalBeacon(-13, 15, 0xff7a38));
}
