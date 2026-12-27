import { createPortalBeacon, type Obra } from './comun';
import { levantaPlano } from './plano';

export function camaraHorno(o: Obra): void {
  const { group, portals, deco } = o;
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
      m.disc(0, 0, 7, 0.9);
      m.disc(0, 15, 2.5, 0.7);
    },
  });
  levantaPlano(o, [0, 17]);
  portals.push({
    x: 0,
    z: 19.5,
    radius: 2.2,
    targetZone: 'cripta_ceniza',
    targetX: 16.5,
    targetZ: 0,
    label: 'Volver a la Cripta de la Ceniza',
    gateId: 'gate.sala_horno',
    lockedReason: 'La salida se cierra durante el combate contra el Mastín de Brasas.',
  });
  group.add(createPortalBeacon(0, 19.5, 0xff7a38));
}
