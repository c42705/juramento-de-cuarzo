import { createPortalBeacon, type Obra } from './comun';
import { vestirMarisma } from './marismaSal';
import { levantaPlano, type Mazmorra, type Ropa } from './plano';

export function balsaHundida(o: Obra): void {
  const { group, portals, deco } = o;
  o.fogColor = 0xc2b4bc;
  o.fogDensity = 0.018;
  o.ambientSky = 0xaabbe8;
  o.ambientGround = 0x6a6068;
  o.ambientIntensity = 1.3;
  o.sunColor = 0xffdac0;
  o.sunIntensity = 2.5;
  deco.ground({
    base: 'sal', mid: 'agua', path: 'salmuera', scale: [0.2, 0.2, 0.3], rough: 0.8, firme: 0.12, tint: 0xf0ecec,
    paint: (m) => {
      m.disc(0, 0, 9, 0.4);
      m.disc(0, 15, 3, 0);
    },
  });
  levantaPlano(o, [0, 17], (m: Mazmorra): Ropa => vestirMarisma(o, m));
  portals.push({
    x: 0,
    z: 19.5,
    radius: 2.2,
    targetZone: 'marisma_sal',
    targetX: 15,
    targetZ: 0,
    label: 'Volver a la Marisma de Sal',
    gateId: 'gate.sala_balsa',
    lockedReason: 'La salida se cierra durante el combate contra la Garza Blanca.',
  });
  group.add(createPortalBeacon(0, 19.5, 0xffb8c8));
}
