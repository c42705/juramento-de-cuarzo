import { createPortalBeacon, type Obra } from './comun';
import { levantaPlano } from './plano';

export function absideCoro(o: Obra): void {
  const { group, portals, deco } = o;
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
      m.disc(0, 0, 7, 1.2);
      m.disc(0, 15, 2.5, 0.8);
    },
  });
  levantaPlano(o, [0, 17]);
  portals.push({
    x: 0,
    z: 19.5,
    radius: 2.2,
    targetZone: 'capilla_escarcha',
    targetX: 0,
    targetZ: -16.2,
    label: 'Volver a la Capilla de la Escarcha',
    gateId: 'gate.sala_abside',
    lockedReason: 'La salida se cierra durante el combate contra el Confesor del Péndulo.',
  });
  group.add(createPortalBeacon(0, 19.5, 0x6ee8ff));
}
