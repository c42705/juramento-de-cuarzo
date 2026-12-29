import { t as _t } from '../../i18n/index';
import * as THREE from 'three';
import { rutaAsset } from '../../systems/rutas';
import { warningTexture } from '../scenery';
import type { PersistentProgress } from '../../types';
import type { Obra } from './comun';

/** Las tres velas de la vigilia delante del muro de catedral de Vega de Cuarzo (sin tapar puerta ni vitrales). */
export interface VelaVigilia {
  id: 'oeste' | 'este' | 'sur';
  marca: 'vela_oeste' | 'vela_este' | 'vela_sur';
  segunda: 'vela_segunda_oeste' | 'vela_segunda_este' | 'vela_segunda_sur';
  x: number;
  z: number;
  paginaDx: number;
  paginaDz: number;
}

export const VELAS_VIGILIA: readonly VelaVigilia[] = [
  { id: 'oeste', marca: 'vela_oeste', segunda: 'vela_segunda_oeste', x: -4.4, z: -18.0, paginaDx: 1.0, paginaDz: 1.1 },
  { id: 'este', marca: 'vela_este', segunda: 'vela_segunda_este', x: 4.6, z: -18.8, paginaDx: 1.1, paginaDz: 1.2 },
  { id: 'sur', marca: 'vela_sur', segunda: 'vela_segunda_sur', x: -3.2, z: -14.8, paginaDx: 1.1, paginaDz: 0.9 },
];

export const PAGINA_ID = 'pagina_libro_sello';
export const PAGINA_MESH = 'pagina_libro_sello_mesh';

const Q_BILLBOARD = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 4, 0, 0));

let texPaginaCache: THREE.Texture | null = null;
function texturaPagina(): THREE.Texture {
  if (texPaginaCache) return texPaginaCache;
  const t = new THREE.TextureLoader().load(rutaAsset('assets/icons/item_pagina_libro_sello.png'));
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.userData.shared = true;
  texPaginaCache = t;
  return t;
}

/** Devuelve la vela junto a la que sigue tirada la página, o null si aún no salió o ya se recogió. */
export function paginaEnSuelo(p: PersistentProgress): VelaVigilia | null {
  const m = p.marcas ?? [];
  if (!m.includes('pagina_aparecio')) return null;
  if (m.includes('pagina_leida') || m.includes('pagina_sin_leer') || m.includes('pagina_entregada')) return null;
  return VELAS_VIGILIA.find((v) => m.includes(v.segunda)) ?? VELAS_VIGILIA[0];
}

export function creaMallaPagina(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.name = PAGINA_MESH;
  g.position.set(x, 0, z);

  const sprite = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 0.85),
    new THREE.MeshBasicMaterial({
      map: texturaPagina(),
      transparent: true,
      alphaTest: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  sprite.position.y = 0.52;
  sprite.quaternion.copy(Q_BILLBOARD);
  sprite.renderOrder = 14;
  g.add(sprite);

  const aro = new THREE.Mesh(
    new THREE.CircleGeometry(0.85, 28),
    new THREE.MeshBasicMaterial({
      map: warningTexture(),
      color: 0xffd56e,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  aro.rotation.x = -Math.PI / 2;
  aro.position.y = 0.06;
  aro.renderOrder = 5;
  g.add(aro);

  return g;
}

function creaMallaVela(o: Obra, v: VelaVigilia, encendida: boolean): THREE.Group {
  const g = new THREE.Group();
  g.name = `vela_vigilia_${v.id}`;
  g.position.set(v.x, 0, v.z);

  const matPiedra = (o.esc.mats.cantera as THREE.MeshStandardMaterial).clone();
  matPiedra.userData = {};
  matPiedra.color.setRGB(0.55, 0.58, 0.65);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.62, 10), matPiedra);
  base.position.y = 0.31;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const plato = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.08, 10), matPiedra);
  plato.position.y = 0.66;
  g.add(plato);

  const cera = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.62, 12),
    new THREE.MeshStandardMaterial({ color: 0xe6d9be, roughness: 0.72, metalness: 0.02 })
  );
  cera.position.y = 1.01;
  cera.castShadow = true;
  g.add(cera);

  const mecha = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.09, 6),
    new THREE.MeshBasicMaterial({ color: 0x1b1614 })
  );
  mecha.position.y = 1.36;
  g.add(mecha);

  const matLlama = new THREE.MeshBasicMaterial({ color: 0xffa838 });
  const llama = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.52, 10), matLlama);
  llama.position.y = 1.62;
  llama.visible = encendida;
  g.add(llama);

  const matNucleo = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
  const nucleo = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 8), matNucleo);
  nucleo.position.y = 1.54;
  nucleo.visible = encendida;
  g.add(nucleo);

  const matHalo = new THREE.MeshBasicMaterial({
    map: warningTexture(),
    color: 0xffa733,
    transparent: true,
    opacity: encendida ? 0.62 : 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(new THREE.CircleGeometry(encendida ? 1.85 : 0.9, 28), matHalo);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.055;
  halo.renderOrder = 4;
  g.add(halo);

  const matGuia = new THREE.MeshBasicMaterial({
    color: 0x9ec7e8,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const guia = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.68, 24), matGuia);
  guia.rotation.x = -Math.PI / 2;
  guia.position.y = 0.06;
  guia.visible = !encendida;
  g.add(guia);

  let viva = encendida;
  let reloj = v.x * 1.7 + v.z * 0.9;
  const ponEncendida = (si: boolean): void => {
    viva = si;
    llama.visible = si;
    nucleo.visible = si;
    guia.visible = !si;
    halo.scale.setScalar(si ? 1.0 : 0.48);
    matHalo.color.setHex(si ? 0xffa733 : 0x7ca7cc);
    matHalo.opacity = si ? 0.62 : 0.14;
  };
  ponEncendida(encendida);
  g.userData.vela = { id: v.id, ponEncendida, estaEncendida: () => viva };

  o.animatedObjects.push({
    mesh: g,
    baseY: 0,
    phase: reloj,
    quiet: true,
    update: (dt: number) => {
      reloj += dt * 7.5;
      if (!viva) return;
      const p = 0.92 + Math.sin(reloj) * 0.1 + Math.sin(reloj * 2.3) * 0.06;
      llama.scale.set(0.96 + Math.sin(reloj * 1.7) * 0.07, p, 0.96 + Math.cos(reloj * 1.5) * 0.07);
      nucleo.scale.set(1, p, 1);
      matHalo.opacity = 0.54 + Math.sin(reloj * 0.8) * 0.1;
    },
  });

  return g;
}

export function velasVigilia(o: Obra): void {
  const marcas = o.progress.marcas ?? [];
  for (const v of VELAS_VIGILIA) {
    const encendida = marcas.includes(v.marca);
    const malla = creaMallaVela(o, v, encendida);
    o.group.add(malla);
    o.colliders.push({ x: v.x, z: v.z, r: 0.45, id: `vela_${v.id}` });
    if (!encendida) {
      o.interactables.push({
        id: `vela_${v.id}`,
        x: v.x,
        z: v.z,
        radius: 1.7,
        label: _t('abadesa.encender_vela'),
        accion: 'vela_vigilia',
      });
    }
  }

  const velaPagina = paginaEnSuelo(o.progress);
  if (velaPagina) {
    const px = velaPagina.x + velaPagina.paginaDx;
    const pz = velaPagina.z + velaPagina.paginaDz;
    o.group.add(creaMallaPagina(px, pz));
    o.interactables.push({
      id: PAGINA_ID,
      x: px,
      z: pz,
      radius: 1.9,
      label: _t('abadesa.recoger_pagina'),
      accion: 'pagina_libro_sello',
    });
  }
}
