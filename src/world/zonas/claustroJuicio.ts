import { createPortalBeacon, type Obra } from './comun';
import { levantaPlano } from './plano';

export function claustroJuicio(o: Obra): void {
  const { group, portals, deco } = o;
  // New Room 3: Claustro del Juicio (Elite squad: Marked, Haste, Burn, Stagger, Frozen)
  o.fogColor = 0x171122;
  o.fogDensity = 0.016;
  o.ambientSky = 0x86848f;
  o.ambientGround = 0x28222e;
  o.ambientIntensity = 1.75;
  o.sunColor = 0xf0e8f6;
  o.sunIntensity = 2.05;

  deco.ground({
    base: 'losa', mid: 'tierra', path: 'adoquin', scale: [0.2, 0.26, 0.24], paneles: 2, tint: 0xf4ecff, rough: 0.82,
    paint: (m) => {
      for (const [x, z, r] of [[-15, -9, 2.4], [14, 6, 2.6], [-6, 16, 2], [6, -17, 2]]) m.dirt(x, z, r, 0.8);
      m.disc(0, 1, 5.4, 0.6);
    },
  });
  levantaPlano(o, [-16.5, 0]);

  portals.push({
    x: -19.5,
    z: 0,
    radius: 2.2,
    targetZone: 'vega_cuarzo',
    targetX: 16.2,
    targetZ: 0,
    label: 'Volver a Vega de Cuarzo',
  });
  portals.push({
    x: -10,
    z: -19.5,
    radius: 2,
    targetZone: 'cumbres_heladas',
    targetX: 0.5,
    targetZ: 16.5,
    label: 'Subir a las Cumbres Heladas',
  });
  group.add(createPortalBeacon(-19.5, 0, 0xc87aff));
  group.add(createPortalBeacon(-10, -19.5, 0xa8dcff));
}
