import { t as _t } from '../../i18n/index';
import * as THREE from 'three';
import { SUBJEFES_SELLO } from '../../data/subjefes';
import { createLanternPillar, createCrystalSpire, type Obra } from './comun';
import { puertaEmblema } from './puertaEmblema';
import { fachadaCatedral } from './fachadaCatedral';
import { velasVigilia } from './velasVigilia';

export function vegaCuarzo(o: Obra): void {
  puertaEmblema(o);
  fachadaCatedral(o);
  velasVigilia(o);
  const { textures, progress, group, interactables, enemySpawns, colliders, lanternPositions, deco } = o;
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
      // tonos del Centinela: la barrera y los fragmentos que la abren llevan su fuego
      const R = 9.0, barrera = new THREE.Group();
      barrera.userData.barreraVega = true;
      const muro = new THREE.Mesh(
        new THREE.CylinderGeometry(R, R, 2.5, 48, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xff9b38, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      muro.position.y = 1.25;
      barrera.add(muro);
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2;
        const sp = createCrystalSpire(Math.cos(a) * R, Math.sin(a) * R, i % 3 ? 0xff9b38 : 0xffc64a, textures.scenery, 0.55 + (i % 3) * 0.08, true);
        sp.position.y = 0;
        barrera.add(sp);
      }
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        colliders.push({ x: Math.cos(a) * R, z: Math.sin(a) * R, r: 0.55, id: 'barrera_vega' });
      }
      group.add(barrera);
      const faltan = SUBJEFES_SELLO.filter((s) => !progress.fragmentos?.[s.fragmento]);
      for (let i = 0; i < 3; i++) {
        const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
        interactables.push({
          id: `vega_barrera_${i}`,
          x: Math.cos(a) * (R + 1.1),
          z: Math.sin(a) * (R + 1.1),
          radius: 2.0,
          label: faltan.length
            ? _t('mundo.vegaCuarzo.barrera_de_cristal_faltan_fragmento', { p0: faltan.length, p1: faltan.length > 1 ? 's' : '' })
            : _t('mundo.vegaCuarzo.barrera_de_cristal_abrir_con'),
          accion: 'barrera_vega',
        });
      }
    }
  }
}
