import { type Obra } from './comun';
import { levantaPlano } from './plano';

export function capillaEscarcha(o: Obra): void {
  const { deco } = o;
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
      m.road([[0, -20], [0, 16]], 2.8, 1.2);
      m.road([[-16, 0], [16, 0]], 2.2, 1);
      m.disc(0, 0, 4.6, 1.6);
    },
  });
  levantaPlano(o, [0, -16.2]);
}
