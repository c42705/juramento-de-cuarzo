import * as THREE from 'three';
import { createCrystalSpire, type Obra } from '../../src/world/zonas/comun';
import { arbol, azar, caja, cajaUv, capa, charco, junta, lamina, mate, pon, roca, suelos, tex, tronco, V3 } from './piezas';

/** Borrador: una escena de muestra por bioma, con Sela en el centro. No forma parte del juego */
const luz = (o: Obra, x: number, y: number, z: number, color: number, intensity: number): void => void o.lanternPositions.push({ x, y, z, color, intensity });

export function petrificado(o: Obra): void {
  const { deco } = o;
  o.fogColor = 0x5a5a74; o.fogDensity = 0.022; o.ambientSky = 0x9fb0dc; o.ambientGround = 0x4a4452; o.ambientIntensity = 1.75; o.sunColor = 0xf4e6e0; o.sunIntensity = 2.3;
  suelos(o, 'ceniza', 'ceniza2', 'rodajas');
  deco.ground({ base: 'ceniza', mid: 'ceniza2', path: 'rodajas', scale: [0.2, 0.3, 0.2], paint: (m) => { m.road([[-20, 4.5], [-8, 2.2], [0, 0.4], [6, -3], [9, -9], [10, -20]], 2.7, 1.2); for (const [x, z, r] of [[-7, -5, 3], [4, 4, 2.4], [-3, 7, 2], [11, 2, 3]]) m.dirt(x, z, r); } });
  const A = [[-7.2, -1.9, 5.4, 0.6], [3.7, -2.3, 5.2, 0.62], [-1.6, -6.6, 6.4, 0.5], [9.4, -0.6, 5.2, 0.54], [-10.8, -7.5, 8.4, 0.6], [-9.8, 6.2, 7, 0.5], [7.2, 6.8, 6.4, 0.46], [13, -8, 8, 0.6], [-14, 0, 8, 0.6], [6.5, -12, 8, 0.6], [-5.5, -12.5, 8, 0.55]];
  const g = A.map(([x, z, h, w], i) => { deco.sombra(x, z, w * 1.6); return arbol(x, z, h, i + 3, w); });
  for (const [x, z, h, w, s] of [[-4.6, 4.2, 2.2, 0.5, 40], [6.3, 2.2, 2.7, 0.44, 41], [-10, 1.6, 2.4, 0.44, 42], [0.6, -4.6, 2.2, 0.4, 44]]) { g.push(arbol(x, z, h, s, w, true)); deco.sombra(x, z, w * 1.5); }
  const t = tronco(-3.2, -2.5, 4.8, 0.86, 0.5, 9), corteza = mate('corteza', { emissiveMap: tex('corteza_luz'), emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.85, color: 0xe4e6f2, side: THREE.DoubleSide });
  for (let i = -2; i <= 2; i++) deco.sombra(-3.1 + Math.cos(0.5) * i, -2.6 + Math.sin(0.5) * i, 0.8);
  pon(o, junta([...g, t.corteza]), corteza);
  pon(o, junta(t.cortes), mate('corte', { emissiveMap: tex('corte_luz'), emissive: 0xffffff, emissiveIntensity: 1.25, roughness: 0.6 }));
  luz(o, -0.9, 1.1, -0.9, 0xffa040, 8); luz(o, 4.4, 1.2, -1.2, 0xffa040, 6); luz(o, -6.4, 1.1, -0.6, 0xffa040, 5);
  for (const [x, z, s, c] of [[4.9, -1.5, 0.55, 0xff9a30], [-8.3, -0.9, 0.5, 0xff9a30], [7.1, 3, 0.4, 0xff9a30], [-5.5, 5, 0.36, 0xff9a30], [1.5, -5.2, 0.6, 0xff9a30]]) o.group.add(createCrystalSpire(x, z, c, o.esc, s));
  for (const [x, z, k] of [[2.6, 3.2, 0.42], [-6.2, 5.2, 0.6], [8.4, -5.4, 0.7], [-1.2, 5.4, 0.3]]) deco.stone(x, z, k, 0xc8b8b8);
  o.grassCount = 900; o.grassLook = { dry: 1, tint: 0xc4c0cc };
}

export function marisma(o: Obra): void {
  const { deco } = o, r = azar(91);
  o.fogColor = 0xc8a4ac; o.fogDensity = 0.017; o.ambientSky = 0xbfc4e8; o.ambientGround = 0x8a6a70; o.ambientIntensity = 1.35; o.sunColor = 0xffc0a0; o.sunIntensity = 2.1;
  suelos(o, 'sal', 'salmuera', 'agua');
  deco.ground({ base: 'sal', mid: 'salmuera', path: 'agua', scale: [0.2, 0.3, 0.2], rough: 0.6, paint: (m) => { for (const [x, z, q] of [[-6.5, -1.5, 3.3], [-9.5, 0.5, 3.6], [5.6, -6.4, 3.4], [9.5, -8, 4], [6.2, 4.6, 2.3], [-2.4, 6.9, 2], [-3, -9.5, 2.6], [12, 1.5, 3], [-13, 7, 4]]) m.disc(x, z, q, 1.1); m.dirt(1, 1, 1.6); m.dirt(-1.5, -4, 1.5); } });
  // pasarela rota sobre el agua
  const madera: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) { const x = -13 + i * 0.44; if (i === 9 || i === 10 || i === 17 || (i > 22 && i % 2)) continue; madera.push(caja(0.38, 0.09, 1.5 + r() * 0.24, x, 0.42 + r() * 0.03, -0.9 + (r() - 0.5) * 0.12, (r() - 0.5) * 0.05, (r() - 0.5) * 0.1, (r() - 0.5) * 0.08)); }
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const h = 1.0 + r() * 0.8; madera.push(caja(0.17, h, 0.17, -12.8 + i * 2.1, h / 2 - 0.1, -0.9 + s * 0.78, 0, r(), (r() - 0.5) * 0.12)); }
  for (const s of [-1, 1]) madera.push(caja(10.4, 0.13, 0.13, -7.9, 0.32, -0.9 + s * 0.55));
  // barca encallada
  const casco = (u: number, v: number): THREE.Vector3 => { const k = Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.4), 0.6), a = v * Math.PI * 0.5; return V3(u * 2.3, 0.86 * (1 - Math.cos(a)) + 0.36 * u * u, Math.sin(a) * 0.95 * k * (v < 0 ? 1 : 1)); };
  const P: number[] = [], tablas = 5;
  for (const lado of [-1, 1]) for (let j = 0; j < tablas; j++) for (let i = 0; i < 14; i++) {
    if (lado > 0 && j > 2 && i > 7 && i < 10) continue; // boquete
    const q = (a: number, b: number, e: number): THREE.Vector3 => { const c = casco(-0.98 + (1.96 * a) / 14, b / tablas); c.z = c.z * lado * (1 + e); c.y -= e * 0.4; return c; };
    const a = q(i, j, 0.03), b = q(i + 1, j, 0.03), c = q(i, j + 1.12, 0.07), d = q(i + 1, j + 1.12, 0.07); for (const k of lado > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c]) P.push(k.x, k.y, k.z);
  }
  const barca: THREE.BufferGeometry[] = [new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3))];
  for (const u of [-0.55, -0.1, 0.4]) barca.push(caja(0.26, 0.07, 1.62 * Math.pow(1 - Math.abs(u) ** 2.4, 0.6), u * 2.3, 0.72 + 0.3 * u * u, 0).toNonIndexed());
  barca.push(caja(0.13, 2.6, 0.13, 0.25, 1.5, 0, 0, 0, 0.16).toNonIndexed(), caja(1.7, 0.09, 0.09, 0.05, 2.35, 0, 0, 0.2, 0.3).toNonIndexed());
  const B = junta(barca.map((g) => cajaUv(g, 48 * 0.0348))).applyMatrix4(new THREE.Matrix4().compose(V3(4.1, -0.12, -2.7), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, -0.5, 0.07)), V3(1.12, 1.12, 1.12)));
  const M = new THREE.MeshStandardMaterial({ map: o.esc.map.madera, color: 0xcab4a4, roughness: 0.95, side: THREE.DoubleSide });
  pon(o, junta([B, cajaUv(junta(madera), 48 * 0.0348)]), M); for (const x of [2.8, 4.1, 5.4]) deco.sombra(x, -2.6, 1);
  // pilares y montones de sal
  const sal: THREE.BufferGeometry[] = [], cos: THREE.BufferGeometry[] = [cajaUvCapa(junta(madera))];
  function cajaUvCapa(g: THREE.BufferGeometry): THREE.BufferGeometry { return capa(g, 0.035, 0.97); }
  for (const [x, z, h, w, s] of [[-2.9, -5.4, 3.1, 1.05, 1], [-1.7, -6.1, 2.0, 0.8, 2], [-4.1, -6, 1.5, 0.8, 3], [8.6, -3.2, 3.6, 1.2, 4], [9.8, -2.2, 1.9, 0.9, 5], [2.1, -9, 3.4, 1.2, 6], [-9.8, -6.6, 3.8, 1.3, 7], [8.4, 2.4, 1.5, 0.8, 8], [-4.4, 3.6, 1.1, 0.75, 9], [11.5, 6, 3, 1.2, 10]]) { sal.push(roca(x, z, w, h * 0.62, s, 16, 0.1), roca(x + 0.12, z + 0.05, w * 0.66, h * 0.95, s + 60, 15, 0.1)); deco.sombra(x, z, w); }
  for (const [x, z, w, s] of [[-0.6, 3.6, 0.55, 21], [1.9, 5.4, 0.8, 22], [2.8, -4.9, 0.6, 23], [-7.6, 4.4, 1, 24], [0.4, -3.4, 0.4, 25]]) sal.push(roca(x, z, w, w * 0.6, s, 9, 0.35));
  const S = mate('sal', { color: 0xf6e6ea, roughness: 0.55 }); pon(o, junta(sal), S); pon(o, junta([...cos, capa(B, 0.03, 0.9)]), S, false);
  for (const [x, z, k] of [[-4.4, 0.9, 1], [-8.2, 2.6, 1.15], [3.2, -4.7, 1], [7.4, -4.2, 1.1], [4.3, 3.5, 0.95], [8, 5.6, 1.1], [-0.9, 6.2, 0.9], [-5.2, -3.6, 0.9], [-9.7, -2.6, 1.1], [6.4, 2.5, 0.85], [-3.7, 2.2, 0.7]]) lamina(o, 'juncos', x, z, 2.23 * k * (x > 3 ? -1 : 1), 2.64 * k, 0.2);
  // reflejos: el agua brilla sola con la luz del cielo
  for (const [x, z, c] of [[-2.2, 0.2, 0xffb070], [-6.6, 0.1, 0xffb070]]) { deco.lamp(x, z); luz(o, x, 2.5, z, c, 7); }
  for (const [x, z, s] of [[-3.5, -4.4, 0.42], [8, -1.6, 0.5], [1.3, -7.9, 0.5]]) o.group.add(createCrystalSpire(x, z, 0xff9ab8, o.esc, s));
}

export function minas(o: Obra): void {
  const { deco } = o, r = azar(17);
  o.fogColor = 0x10131f; o.fogDensity = 0.02; o.ambientSky = 0x8a9ad0; o.ambientGround = 0x2c2830; o.ambientIntensity = 2.3; o.sunColor = 0xb8c8ff; o.sunIntensity = 1.7;
  suelos(o, 'mina', 'mina2', 'grava');
  deco.ground({ base: 'mina', mid: 'mina2', path: 'grava', scale: [0.2, 0.3, 0.3], glow: 0.35, rough: 0.75, paint: (m) => { m.road([[-24, 1.6], [-4, 1.6], [2, 0.9], [7, -2], [9, -7], [9.4, -20]], 1.9, 0.8); m.dirt(-3, -3, 2.6); m.dirt(3, 5, 2.4); } });
  // via: la curva sigue el camino de grava
  const via = new THREE.CatmullRomCurve3([V3(-24, 0, 1.6), V3(-12, 0, 1.6), V3(-4, 0, 1.6), V3(2, 0, 0.9), V3(7, 0, -2), V3(9, 0, -7), V3(9.4, 0, -20)]), n = Math.round(via.getLength() / 0.56), hierro: THREE.BufferGeometry[] = [], madera: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const p = via.getPointAt(i / n), q = via.getPointAt((i + 1) / n), d = q.clone().sub(p), g = -Math.atan2(d.z, d.x), m = p.clone().add(q).multiplyScalar(0.5), nor = V3(-d.z, 0, d.x).normalize();
    madera.push(caja(0.24, 0.1, 1.42 + r() * 0.12, p.x, 0.06, p.z, 0, g + (r() - 0.5) * 0.1, 0));
    for (const s of [-0.46, 0.46]) hierro.push(caja(d.length() + 0.05, 0.09, 0.075, m.x + nor.x * s, 0.17, m.z + nor.z * s, 0, g, 0));
  }
  // entibado: marcos de madera con tornapuntas
  const marco = (x: number, z: number, ry: number, w = 3.6, h = 3.3): void => {
    const c = Math.cos(ry), s = -Math.sin(ry), a = (q: number): [number, number] => [x + c * q, z + s * q];
    for (const e of [-1, 1]) { const [px, pz] = a((e * w) / 2); madera.push(caja(0.34, h, 0.34, px, h / 2, pz, 0, ry, e * 0.035)); const [bx, bz] = a(e * (w / 2 - 0.42)); madera.push(caja(0.16, 1.15, 0.16, bx, h - 0.5, bz, 0, ry, e * -0.8)); o.colliders.push({ x: px, z: pz, r: 0.4 }); deco.sombra(px, pz, 0.4); }
    madera.push(caja(w + 0.9, 0.36, 0.4, x, h + 0.1, z, 0, ry, 0.012));
  };
  marco(8.6, -5.6, 0.25); marco(9.3, -9.4, 0.05); marco(-8.6, 1.6, Math.PI / 2, 3.8);
  // vagoneta cargada
  const vx = -1.9, vz = 1.55, vag: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) { vag.push(caja(1.75, 0.72, 0.09, vx, 0.86, vz + s * 0.52, s * 0.16, 0, 0), caja(0.09, 0.72, 1.06, vx + s * 0.86, 0.86, vz, 0, 0, s * -0.16)); for (const e of [-1, 1]) { const w = new THREE.CylinderGeometry(0.23, 0.23, 0.09, 12); w.rotateX(Math.PI / 2); w.translate(vx + e * 0.52, 0.36, vz + s * 0.46); hierro.push(w); } hierro.push(caja(1.95, 0.1, 0.12, vx, 1.22, vz + s * 0.6), caja(0.12, 0.1, 1.2, vx + s * 0.93, 1.22, vz)); for (const e of [-0.55, 0.55]) hierro.push(caja(0.09, 0.76, 0.06, vx + e, 0.86, vz + s * 0.6, s * 0.16, 0, 0)); }
  vag.push(caja(1.6, 0.1, 0.96, vx, 0.52, vz)); madera.push(...vag); deco.sombra(vx, vz, 0.9);
  const lado = 48 * 0.0348; pon(o, cajaUv(junta(madera), lado), o.esc.mats.madera); pon(o, junta(hierro), new THREE.MeshStandardMaterial({ color: 0x6a5a56, roughness: 0.5, metalness: 0.5 }));
  const cr = (x: number, y: number, z: number, c: number, s: number, tumba = 0): void => { const m = createCrystalSpire(x, z, c, o.esc, s); m.position.y = y; m.rotation.set(tumba, x * 3, tumba * 0.6); o.group.add(m); };
  const CI = 0x55dcff, VI = 0xa778ff;
  cr(vx - 0.4, 0.75, vz, CI, 0.42, 0.2); cr(vx + 0.35, 0.72, vz + 0.1, CI, 0.38, -0.25); cr(vx, 0.7, vz - 0.2, VI, 0.4, 0.1);
  // paredes de roca con vetas de cuarzo
  const R: THREE.BufferGeometry[] = []; let k = 0;
  for (let x = -17; x <= 6; x += 2.1) { const z = -6.8 - Math.sin(x * 0.5) * 1.1 - (x > 3 ? 1.6 : 0); R.push(roca(x, z, 1.9 + r() * 0.5, 3.4 + r() * 1.6, ++k, 15, 0.05), roca(x + 1, z - 2.6, 2.4, 5.6 + r(), ++k, 14, 0.05)); deco.sombra(x, z + 0.6, 1.9); }
  for (let z = -11; z < 9; z += 2.1) { R.push(roca(13.2 + Math.sin(z) * 0.7, z, 2, 3.6 + r() * 1.4, ++k, 15, 0.05), roca(15.6, z + 1, 2.4, 5.4, ++k, 14, 0.05)); deco.sombra(13, z, 2); }
  for (const [x, z, w, h] of [[-5.6, 5.8, 1.2, 1.5], [-7.3, 6.5, 1.5, 2.1], [4.7, 4.6, 0.9, 1.0], [6.3, 6.4, 1.4, 1.9], [2.6, -3.8, 0.7, 0.8], [-6.3, -3.4, 0.9, 1.1]]) { R.push(roca(x, z, w, h, ++k, 14, 0.1)); deco.sombra(x, z, w); }
  pon(o, junta(R), new THREE.MeshStandardMaterial({ map: o.esc.map.yeso, color: 0x8c96b4, roughness: 0.85, flatShading: true }));
  for (const [x, z, s, c] of [[-3.4, -5.2, 1.7, CI], [-1.5, -5.7, 1.1, VI], [-5.4, -5.3, 0.9, CI], [3.5, -3.6, 0.7, CI], [-9.6, -4.6, 1.3, VI], [11.4, -1.6, 1.35, VI], [11.2, 1.2, 0.9, CI], [5.6, 5.6, 0.75, VI], [-5.2, 4.9, 0.7, CI], [1.2, -7, 1.2, CI], [11.6, 5, 1.2, CI]]) { cr(x, -0.05, z, c, s); if (s > 0.8) luz(o, x, 1.0 * s, z + 1.5, c, 6 * s); }
  deco.crate(1.7, 4.2, 0.3); deco.crate(2.5, 3.9, -0.2, 0, 1.2); deco.barrel(-4.3, -2.1); deco.barrel(-3.5, -2.6);
  deco.lamp(4.2, -1.7); luz(o, 3.6, 2.4, -0.9, 0xffa040, 26); deco.lamp(-6.2, 3.9); luz(o, -5.6, 2.4, 4.3, 0xffa040, 24); luz(o, 8.6, 2.7, -5.2, 0xffa040, 8); luz(o, 0.8, 2.8, 2.8, 0xffb870, 13);
}

export function cumbres(o: Obra): void {
  const { deco } = o, r = azar(53);
  o.fogColor = 0x9fb4d4; o.fogDensity = 0.021; o.ambientSky = 0xa8c4f0; o.ambientGround = 0x6a7898; o.ambientIntensity = 1.3; o.sunColor = 0xfff0dc; o.sunIntensity = 1.75;
  suelos(o, 'nieve16', 'hielo', 'losa_nieve');
  deco.ground({ base: 'nieve16', mid: 'hielo', path: 'losa_nieve', scale: [0.2, 0.2, 0.2], rough: 0.7, paint: (m) => { m.road([[-3.4, 22], [-2, 8], [-0.4, 3], [0.6, 0], [0.6, -3]], 2.6, 0); m.disc(0.6, 0.4, 2.3, 0); } });
  // arco del santuario y escalones
  const muro: THREE.BufferGeometry[] = [], ax = 0.6, az = -1.9;
  for (let i = 0; i < 2; i++) muro.push(caja(5.6 - i * 0.5, 0.24, 0.7, ax, 0.12 + i * 0.24, az + 1.0 - i * 0.58));
  muro.push(caja(6.2, 0.62, 3.6, ax, 0.31, az - 1.8));
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) muro.push(caja(0.8 - (i % 2) * 0.06, 0.56, 0.8 - (i % 2) * 0.06, ax + s * 2.05 + (r() - 0.5) * 0.05, 1.1 + i * 0.56, az - 0.9, 0, (r() - 0.5) * 0.06, 0)); muro.push(caja(1.1, 0.26, 1.1, ax + s * 2.05, 0.74, az - 0.9), caja(1.12, 0.24, 1.12, ax + s * 2.05, 3.16, az - 0.9)); }
  muro.push(caja(5.7, 0.52, 0.95, ax, 3.54, az - 0.9, 0, 0, 0.012), caja(4.6, 0.3, 0.75, ax, 3.94, az - 0.9)); for (let i = -2; i <= 2; i++) deco.sombra(ax + i * 1.4, az + 0.6, 1.4);
  for (const [x, z, h] of [[-4.9, -4.4, 1.7], [5.4, -5.2, 2.5], [-4.2, 3.4, 0.9]]) { muro.push(caja(0.85, h, 0.85, x, h / 2, z, 0, r(), (r() - 0.5) * 0.1), caja(1.1, 0.26, 1.1, x, 0.13, z)); deco.sombra(x, z, 0.8); }
  const M = junta(muro.map((g) => cajaUv(g, 64 * 0.0348))); pon(o, M, new THREE.MeshStandardMaterial({ map: o.esc.map.muro, color: 0xb8c4dc, roughness: 0.9 }));
  // riscos
  const R: THREE.BufferGeometry[] = []; let k = 30;
  for (const [x, z, w, h] of [[-7.6, -4.2, 1.9, 2.6], [-9.6, -5.6, 2.3, 4.2], [-6.8, -7.4, 2.1, 3.8], [6.8, -7.2, 2, 3.4], [8.9, -6.2, 2.2, 4.4], [10.8, -3.8, 1.9, 2.8], [-11.6, -1.6, 2, 3], [-6.2, 4.9, 1.2, 1.3], [4.6, 5.9, 0.9, 0.9], [10.6, 0, 1, 1.1], [-3.4, -9.8, 2, 3.4], [4.9, -10.4, 2, 3.8], [-12.6, 5, 2, 2.6], [4.2, 3.9, 0.62, 0.7], [-3.4, 0.7, 0.45, 0.45]]) { R.push(roca(x, z, w, h, ++k, 15, 0.08)); deco.sombra(x, z, w); }
  const G = junta(R); pon(o, G, new THREE.MeshStandardMaterial({ map: o.esc.map.yeso, color: 0x7c889e, roughness: 0.9, flatShading: true }));
  pon(o, junta([capa(G, 0.1, 0.66), capa(M, 0.09, 0.95)]), mate('nieve16', { roughness: 0.75 }));
  // carambanos en el dintel
  const H: THREE.BufferGeometry[] = []; for (let i = 0; i < 17; i++) { const h = 0.2 + r() * 0.55, c = new THREE.ConeGeometry(0.06 + r() * 0.035, h, 5); c.rotateX(Math.PI); c.translate(ax - 2.6 + i * 0.33, 3.3 - h / 2, az - 0.44); H.push(c); }
  pon(o, junta(H), new THREE.MeshStandardMaterial({ color: 0xc8ecff, emissive: 0x4a9ac8, emissiveIntensity: 0.35, roughness: 0.15 }));
  [[-5.9, 1.1, 1], [-8.6, -0.6, 1.12], [-9.6, 3.4, 1], [7.4, -2.6, 0.95], [12, -6.8, 1.1], [-5, -10.4, 1.1], [9.4, 7.2, 1.05], [-13, -6, 1.2], [3.2, 9, 1], [13.4, 3, 1.1]].forEach(([x, z, q], i) => { const s = o.piel!.sprites![`pino${i % 3}`]; lamina(o, `pino_nieve${i % 3}`, x, z, s[0] * q * (i % 2 ? -1 : 1), s[1] * q, s[2] / 0.7071); deco.sombra(x, z, 0.9 * q); });
  // pendones y braseros
  for (const s of [-1, 1]) { const x = ax + s * 3.7, z = az + 0.5; pon(o, caja(0.11, 4.2, 0.11, x, 2.1, z), o.esc.mats.madera); pon(o, caja(1.1, 0.09, 0.09, x, 3.95, z + 0.06), o.esc.mats.madera); const p = pon(o, new THREE.PlaneGeometry(0.9, 2.09, 1, 6).translate(x, 2.86, z + 0.12), mate('pendon', { alphaTest: 0.5, side: THREE.DoubleSide })); p.rotation.y = 0; deco.sombra(x, z, 0.35);
    const b = ax + s * 1.95, bz = az + 1.9; pon(o, new THREE.CylinderGeometry(0.42, 0.24, 0.36, 8).translate(b, 0.98, bz), o.esc.mats.hierro); pon(o, new THREE.CylinderGeometry(0.07, 0.2, 0.9, 6).translate(b, 0.42, bz), o.esc.mats.hierro); for (let i = 0; i < 5; i++) pon(o, new THREE.ConeGeometry(0.13, 0.42 + r() * 0.3, 5).translate(b + (r() - 0.5) * 0.4, 1.34, bz + (r() - 0.5) * 0.3), o.esc.mats.luz, false); luz(o, b, 1.9, bz - 0.2, 0xff9a40, 5); deco.sombra(b, bz, 0.4); }
  // lago helado con orilla de nieve
  pon(o, charco(8, 1.7, 3.6, 2.7, 2), mate('hielo', { roughness: 0.16, metalness: 0.15 }), false);
  const orilla: THREE.BufferGeometry[] = []; for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, q = 1.06 + 0.1 * Math.sin(a * 3 + 2) + 0.06 * Math.sin(a * 7 + 4); orilla.push(roca(8 + Math.cos(a) * 3.6 * q, 1.7 - Math.sin(a) * 2.7 * q, 0.42 + r() * 0.3, 0.3 + r() * 0.14, 90 + i, 6, 0.45)); }
  pon(o, junta(orilla), mate('nieve16', { roughness: 0.75 }));
  const F: number[] = []; for (let i = 0; i < 520; i++) F.push((r() - 0.5) * 26, 0.3 + r() * 6, (r() - 0.5) * 20); // nevada
  const cop = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(F, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 0.075, transparent: true, opacity: 0.85 })); cop.userData.own = true; o.group.add(cop);
  for (const [x, z, s] of [[11.4, 0.2, 0.6], [5, 5.1, 0.4], [-7.2, -2.3, 0.7]]) o.group.add(createCrystalSpire(x, z, 0x8ad8ff, o.esc, s));
}
