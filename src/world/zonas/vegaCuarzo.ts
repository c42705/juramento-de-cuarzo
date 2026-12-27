import * as THREE from 'three';
import { SUBJEFES } from '../../data/subjefes';
import { createLanternPillar, createCrystalSpire, createPortalBeacon, type Obra } from './comun';

export function vegaCuarzo(o: Obra): void {
  const { textures, progress, group, portals, interactables, enemySpawns, colliders, lanternPositions, deco } = o;
  // Meadow 2: Vega de Cuarzo (Grand Ruins Arena + Boss 1: Centinela de Cuarzo)
  o.fogColor = 0x221b18;
  o.fogDensity = 0.014;
  o.sunColor = 0xffc682;
  o.sunIntensity = 2.5;

  o.grassCount = 4200;
  o.grassLook = { dry: 0.42, tint: 0xffe6b8 };
  deco.ground({
    base: 'hierba', mid: 'tierra', path: 'losa', scale: [0.24, 0.26, 0.2], tint: 0xffeed4,
    paint: (m) => {
      m.disc(0, 0, 12.3, 2.2);
      for (const [x, z] of [[0, 26], [0, -26], [26, 0], [-26, 0]]) m.road([[x * 0.4, z * 0.4], [x, z]], 3.2, 2);
    },
  });

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.25;
    const rx = Math.cos(a) * 14.0;
    const rz = Math.sin(a) * 14.0;
    group.add(createLanternPillar(rx, rz, deco, 0xff9b38));
    colliders.push({ x: rx, z: rz, r: 0.7 });
    if (i < 4) {
      lanternPositions.push({ x: rx, y: 2.5, z: rz, color: 0xff9b38, intensity: 14 });
    }
  }

  // Golden-amber quartz outcrops + perimeter pines & bushes
  for (const [cx, cz] of [[-10.8, -8.8], [10.8, -8.8], [-11.2, 9.2], [11.2, 9.2]]) {
    const sp = createCrystalSpire(cx, cz, 0xf2a444, textures.scenery, 1.3);
    group.add(sp);
    colliders.push({ x: cx, z: cz, r: 0.9 });
  }
  for (const [tx, tz, sc] of [
    [-16.8, -14.2, 1.35], [16.8, -14.2, 1.35], [-16.8, 14.2, 1.3], [16.8, 14.2, 1.3],
    [-16.5, -6.5, 1.2],
  ]) {
    deco.pine(tx, tz, sc);
    colliders.push({ x: tx, z: tz, r: 1.15 });
  }
  for (const [bx, bz, sc] of [
    [-14.5, 11.2, 1.2], [14.5, 11.2, 1.15], [-14.2, -11.5, 1.1], [14.2, -11.5, 1.2],
  ]) {
    deco.bush(bx, bz, sc);
    colliders.push({ x: bx, z: bz, r: 0.8 * sc });
  }

  if (!progress.bossesDefeated.centinela) {
    enemySpawns.push({ id: 'boss_centinela', kind: 'centinela', x: 0, z: -3.2, isBoss: true });
    if (!progress.barreraVegaAbierta) {
      const R = 9.0, barrera = new THREE.Group();
      barrera.userData.barreraVega = true;
      const muro = new THREE.Mesh(
        new THREE.CylinderGeometry(R, R, 2.5, 48, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x82e9ff, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      muro.position.y = 1.25;
      barrera.add(muro);
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2;
        const sp = createCrystalSpire(Math.cos(a) * R, Math.sin(a) * R, 0x8fe8ff, textures.scenery, 0.55 + (i % 3) * 0.08, true);
        sp.position.y = 0;
        barrera.add(sp);
      }
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        colliders.push({ x: Math.cos(a) * R, z: Math.sin(a) * R, r: 0.55, id: 'barrera_vega' });
      }
      group.add(barrera);
      const faltan = SUBJEFES.filter((s) => !progress.fragmentos?.[s.fragmento]);
      for (let i = 0; i < 3; i++) {
        const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
        interactables.push({
          id: `vega_barrera_${i}`,
          x: Math.cos(a) * (R + 1.1),
          z: Math.sin(a) * (R + 1.1),
          radius: 2.0,
          label: faltan.length
            ? `Barrera de cristal · faltan ${faltan.length} fragmento${faltan.length > 1 ? 's' : ''}`
            : 'Barrera de cristal · abrir con los tres fragmentos',
          accion: 'barrera_vega',
        });
      }
    }
  } else {
    enemySpawns.push(
      { id: 'vega_err_1', kind: 'errante', x: -6.5, z: -3.0 },
      { id: 'vega_aco_1', kind: 'acolito', x: 6.5, z: -3.5 }
    );
  }

  portals.push(
    {
      x: 0,
      z: 19.6,
      radius: 2.2,
      targetZone: 'prados_ceniza',
      targetX: 0,
      targetZ: -16.5,
      label: 'Volver a Prados de Ceniza',
    },
    {
      x: -19.6,
      z: 0,
      radius: 2.2,
      targetZone: 'sima_cuarzo',
      targetX: 16.5,
      targetZ: 0,
      label: 'Descender a La Sima de Cuarzo',
      gateId: 'gate.sima_descent',
      lockedReason: 'Este portón se abre desde dentro. A la Sima se baja por el Pozo de Vado Ceniza.',
    },
    {
      x: 19.6,
      z: 0,
      radius: 2.2,
      targetZone: 'claustro_juicio',
      targetX: -16.5,
      targetZ: 0,
      label: 'Cruzar al Claustro del Juicio',
      gateId: 'gate.judgment_cloister',
      lockedReason: 'Portón Inquisitorial sellado. Vence al Centinela de Cuarzo o trae la Esquirla del Sello.',
    },
    {
      x: 0,
      z: -19.6,
      radius: 2.2,
      targetZone: 'alto_sello',
      targetX: 0,
      targetZ: 16.5,
      label: 'Ascender a Alto Sello',
      gateId: 'gate.alto_sello_ascent',
      requiresKeyItem: (progress.inventory.crystal_shard_main ?? 0) > 0 ? undefined : 'crystal_shard_main',
      lockedReason: (progress.inventory.crystal_shard_main ?? 0) > 0
        ? 'El sello de Alto Sello rechaza tu paso. Queda el Centinela de Cuarzo por vencer.'
        : 'El sello de Alto Sello rechaza tu paso. Recoge la Esquirla del Sello en La Sima.',
    }
  );
  group.add(createPortalBeacon(0, 19.6, 0x72e0ee));
  group.add(createPortalBeacon(-19.6, 0, 0x6ce8ff));
  group.add(createPortalBeacon(19.6, 0, 0xc87aff));
  group.add(createPortalBeacon(0, -19.6, 0xd94a4a));
}
