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
    base: 'losa', mid: 'tierra', path: 'adoquin', scale: [0.2, 0.26, 0.24], tint: 0xf4ecff, rough: 0.82,
    paint: (m) => {
      m.road([[-20, 0], [-12, 0]], 2.8, 0.9);
      m.road([[-12, -16], [12, -16], [12, 15], [-12, 15], [-12, -16]], 2.8, 0.9);
      m.disc(0, 0, 3.6, 1.2);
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
  group.add(createPortalBeacon(-19.5, 0, 0xc87aff));
}
