import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Obra } from './comun';

/** Piezas de los biomas: relieve de roca, ramas, rocas irregulares, capas de nieve o sal y laminas. Texturas: tools/mundo/biomas.py */
export const azar = (s: number): (() => number) => () => { s = (s * 16807) % 2147483647; return (s & 0xfffffff) / 0x10000000; };
export const V3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const PX = 0.0348;
export const mate = (o: Obra, map: string, p: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ map: o.esc.map[map], roughness: 0.92, ...p });
export function pon(o: Obra, g: THREE.BufferGeometry, m: THREE.Material, sombra = true): THREE.Mesh {
  const q = new THREE.Mesh(g, m); q.castShadow = sombra; q.receiveShadow = true; q.userData.own = true; o.group.add(q); return q;
}

interface Tubo { p: number[]; u: number[]; i: number[] }
/** Rama: tubo que se afina y se tuerce; devuelve por donde pasa para colgarle otras */
function tubo(t: Tubo, r: () => number, a: THREE.Vector3, dir: THREE.Vector3, largo: number, r0: number, r1: number, tuerce: number, lados = 8, tramos = 6): THREE.Vector3[] {
  const d = dir.clone().normalize(), c = a.clone(), eje: THREE.Vector3[] = [], b0 = t.p.length / 3, giros = Math.max(1, Math.round((6.283 * r0) / (64 * PX)));
  let v = r() * 3;
  for (let k = 0; k <= tramos; k++) {
    const s = k / tramos, rad = r0 + (r1 - r0) * Math.pow(s, 0.8), x = V3(0, 1, 0).cross(d), X = (x.lengthSq() < 0.01 ? V3(1, 0, 0) : x).normalize(), Y = d.clone().cross(X).normalize();
    for (let j = 0; j <= lados; j++) {
      const q = (j / lados) * Math.PI * 2, bul = 1 + 0.1 * Math.sin(q * 3 + r0 * 40) + (k === tramos && r1 > 0.08 ? 0 : 0);
      const y = k === tramos && r1 > 0.08 ? Math.sin(q * 2 + r0 * 90) * rad * 0.8 : 0; // punta astillada
      t.p.push(...c.clone().addScaledVector(X, Math.cos(q) * rad * bul).addScaledVector(Y, Math.sin(q) * rad * bul).addScaledVector(d, y).toArray()); t.u.push((j / lados) * giros, v);
    }
    eje.push(c.clone());
    c.addScaledVector(d, largo / tramos); v += largo / tramos / (96 * PX);
    d.add(V3((r() - 0.5) * tuerce, (r() - 0.35) * tuerce * 0.6, (r() - 0.5) * tuerce)).normalize();
  }
  for (let k = 0; k < tramos; k++) for (let j = 0; j < lados; j++) { const m = b0 + k * (lados + 1) + j, n = m + lados + 1; t.i.push(m, m + 1, n, m + 1, n + 1, n); }
  const f = b0 + tramos * (lados + 1), cen = t.p.length / 3; t.p.push(...eje[tramos].toArray()); t.u.push(0.5, v); for (let j = 0; j < lados; j++) t.i.push(f + j, f + j + 1, cen);
  return eje;
}
const cierra = (t: Tubo): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t.u, 2)); g.setIndex(t.i); g.computeVertexNormals(); return g;
};
/** Arbol de piedra: raices, tronco torcido y ramas partidas */
export function arbol(x: number, z: number, alto: number, semilla: number, grueso = 0.42, roto = false): THREE.BufferGeometry {
  const r = azar(semilla * 7919 + 13), t: Tubo = { p: [], u: [], i: [] }, base = V3(x, -0.15, z);
  for (let k = 0, n = 5; k < n; k++) { const a = (k / n) * 6.283 + r() * 0.7; tubo(t, r, V3(x, 0.42 * grueso * 2, z), V3(Math.cos(a), -0.34, Math.sin(a)), grueso * (1.9 + r() * 1.3), grueso * 0.56, grueso * 0.14, 0.3, 7, 5); }
  const eje = tubo(t, r, base, V3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.25), alto, grueso, roto ? grueso * 0.62 : grueso * 0.28, 0.2, 10, 8);
  const rama = (p: THREE.Vector3, d: THREE.Vector3, l: number, g: number, prof: number): void => {
    const e = tubo(t, r, p, d, l, g, prof ? g * 0.4 : 0.015, 0.46, prof > 1 ? 7 : 5, 5);
    if (!prof) return;
    for (let k = 0, n = 2 + (r() < 0.5 ? 1 : 0); k < n; k++) { const a = r() * 6.283; rama(e[2 + Math.floor(r() * 3.99)], d.clone().multiplyScalar(0.7).add(V3(Math.cos(a) * 0.8, 0.35 + r() * 0.4, Math.sin(a) * 0.8)), l * (0.45 + r() * 0.25), g * 0.46, prof - 1); }
  };
  const n = roto ? 2 : 5; let a = r() * 6.283;
  for (let k = 0; k < n; k++) { a += 2.1 + r() * 0.8; const q = eje[Math.min(8, (roto ? 4 : 3) + Math.floor((k / n) * 6))]; rama(q, V3(Math.cos(a), 0.5 + r() * 0.5, Math.sin(a) * 0.9), alto * (0.3 + r() * 0.16), grueso * 0.36, 2); }
  return cierra(t);
}
/** Tronco tumbado; devuelve corteza y los dos cortes */
export function tronco(x: number, z: number, largo: number, rad: number, giro: number, semilla: number): { corteza: THREE.BufferGeometry; cortes: THREE.BufferGeometry[] } {
  const r = azar(semilla * 331 + 7), t: Tubo = { p: [], u: [], i: [] }, d = V3(Math.cos(giro), 0, Math.sin(giro)), a = V3(x, rad * 0.82, z).addScaledVector(d, -largo / 2);
  const e = tubo(t, r, a, d, largo, rad, rad * 0.86, 0.0, 14, 6);
  for (let k = 0; k < 3; k++) { const q = e[1 + k * 2]; tubo(t, r, q, V3((r() - 0.5) * 0.6, 1, 0.5 - r()), 0.7 + r() * 0.7, rad * 0.3, rad * 0.2, 0.3, 7, 3); }
  const cortes = [-1, 1].map((s) => { const g = new THREE.CircleGeometry(rad * (s < 0 ? 1.06 : 0.92), 20); g.rotateY(s < 0 ? -Math.PI / 2 : Math.PI / 2); g.rotateY(-giro); const p = V3(x, rad * 0.82, z).addScaledVector(d, s * (largo / 2 + (s < 0 ? 0.012 : 0.2))); g.translate(p.x, p.y, p.z); return g; });
  return { corteza: cierra(t), cortes };
}
/** Uv a escala real segun hacia donde mira cada cara */
export function cajaUv(g0: THREE.BufferGeometry, lado: number): THREE.BufferGeometry {
  const g = g0.index ? g0.toNonIndexed() : g0; g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, u: number[] = [];
  for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); u.push(...(b >= a && b >= c ? [p.getX(i), p.getZ(i)] : a > c ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)]).map((q) => q / lado)); }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g;
}
/** Roca tallada a golpes: esfera recortada por planos */
export function roca(x: number, z: number, r: number, alto: number, semilla: number, cortes = 13, hunde = 0.18): THREE.BufferGeometry {
  const a = azar(semilla * 977 + 5), g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position as THREE.BufferAttribute, v = V3(0, 0, 0);
  const pl = Array.from({ length: cortes }, () => ({ n: V3(a() * 2 - 1, a() * 1.5 - 0.35, a() * 2 - 1).normalize(), d: 0.62 + a() * 0.3 }));
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const q of pl) { const s = v.dot(q.n) - q.d; if (s > 0) v.addScaledVector(q.n, -s); } p.setXYZ(i, v.x * r + x, Math.max(-0.1, (v.y + 0.7 - hunde) * alto), v.z * r * 0.85 + z); }
  return cajaUv(g, 64 * PX);
}
/** Capa que se posa sobre lo que mira hacia arriba: nieve o costra de sal */
export function capa(g: THREE.BufferGeometry, grosor = 0.07, corte = 0.62, lado = 144 * PX): THREE.BufferGeometry {
  const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, o: number[] = [], A = V3(0, 0, 0), B = V3(0, 0, 0), C = V3(0, 0, 0);
  for (let i = 0; i < p.count; i += 3) {
    A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); C.fromBufferAttribute(p, i + 2);
    const n = B.clone().sub(A).cross(C.clone().sub(A)).normalize(); if (n.y < corte) continue;
    const m = A.clone().add(B).add(C).divideScalar(3);
    for (const k of [A, B, C]) { k.sub(m).multiplyScalar(1.1).add(m); o.push(k.x, k.y + grosor, k.z); }
    for (const [a, b] of [[A, B], [B, C], [C, A]]) for (const [k, h] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]] as Array<[THREE.Vector3, number]>) o.push(k.x, k.y + (h ? grosor : -0.03), k.z);
  }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); return cajaUv(r, lado);
}
export const junta = (l: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(l.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); return q; }))!;
export function caja(w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d); g.applyMatrix4(new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(1, 1, 1))); return g;
}
/** Lamina de cara a la camara, un poco echada atras (como los pinos del estilo 16 bits) */
export function lamina(o: Obra, map: string, x: number, z: number, w: number, h: number, pie = 0.4, sway = 0): THREE.Mesh {
  const g = new THREE.PlaneGeometry(Math.abs(w), h * 1.098, 1, 4), uv = g.attributes.uv; if (w < 0) for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); g.translate(0, h * 0.549, 0); g.rotateX(-0.36); g.translate(0, 0, pie);
  const n = g.attributes.normal as THREE.BufferAttribute; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0.25, 0.75, 0.6);
  const m = pon(o, g, new THREE.MeshLambertMaterial({ map: o.esc.map[map], alphaTest: 0.5, side: THREE.DoubleSide })); m.position.set(x, 0, z); if (sway) m.userData.sway = sway; return m;
}
/** Charco o lago de borde irregular, a ras de suelo */
export function charco(x: number, z: number, rx: number, rz: number, semilla: number, y = 0.02, lado = 144 * PX): THREE.BufferGeometry {
  const g = new THREE.CircleGeometry(1, 72), p = g.attributes.position as THREE.BufferAttribute, u = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), q = i ? 1 + 0.1 * Math.sin(a * 3 + semilla) + 0.06 * Math.sin(a * 7 + semilla * 2) + 0.03 * Math.sin(a * 17) : 0, X = x + Math.cos(a) * rx * q, W = z - Math.sin(a) * rz * q; p.setXYZ(i, X, y, W); u.setXY(i, X / lado, W / lado); }
  g.computeVertexNormals(); return g;
}

export interface Relieve { alto: number; /** altura junto al paso que queda al norte: mas alta lo taparia */ bajo: number; semilla: number; /** metros de textura */ lado: number; rugoso?: number; /** 0: no se apaga lejos del camino */ apaga?: number }
/** Levanta roca donde no se puede pasar. Baja hacia la camara para no tapar el camino, y se oscurece al alejarse de el */
export function macizo(libre: (c: number, r: number) => boolean, casillas: number, casilla: number, q: Relieve): THREE.BufferGeometry {
  const S = 0.5, F = 9, L = (casillas * casilla) / 2, N = Math.round((L + F) * 2 / S), a = azar(q.semilla), ru = q.rugoso ?? 1, W = N + 1;
  const H = new Float32Array(W * W), D = new Float32Array(W * W), X = new Float32Array(W * W), Z = new Float32Array(W * W);
  const ab: Array<[number, number]> = []; for (let r = 0; r < casillas; r++) for (let c = 0; c < casillas; c++) if (libre(c, r)) ab.push([c * casilla - L, r * casilla - L]);
  const ond = (x: number, z: number): number => Math.sin(x * 0.9 + z * 0.5 + q.semilla) * 0.5 + Math.sin(x * 0.37 - z * 0.71 + 2) * 0.5;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = i * S - L - F, z = j * S - L - F, k = j * W + i; let d = 99, lim = 99;
    for (const [cx, cz] of ab) {
      const vx = x - Math.max(cx, Math.min(cx + casilla, x)), vz = z - Math.max(cz, Math.min(cz + casilla, z)); if (vx > 6 || vx < -6 || vz > 7 || vz < -7) continue;
      const e = Math.hypot(vx, vz); if (e < d) d = e;
      const t = q.bajo + (vz > 0.01 ? vz * 0.85 + Math.abs(vx) * 2.4 : e * 3.4); if (t < lim) lim = t;
    }
    const t1 = a() - 0.5, t2 = a() - 0.5, t3 = a() - 0.5; D[k] = d;
    X[k] = x + (d > 0.01 ? t1 * 0.34 * ru : 0); Z[k] = z + (d > 0.01 ? t2 * 0.34 * ru : 0);
    H[k] = d < 0.01 ? -0.25 : Math.min(q.alto + ond(x, z) * 0.9 * ru, lim) * (d < 0.3 ? 0.55 : 1) + t3 * 0.32 * ru * Math.min(1, d);
  }
  const p: number[] = [], c: number[] = [], tono = (k: number): number => { const t = Math.max(0, Math.min(1, (D[k] - 0.9) / 3.6)) * (q.apaga ?? 1); return (1 - 0.94 * t * (2 - t)) * (H[k] < 0 ? 0.5 : 1); };
  const tri = (...v: number[]): void => { for (const k of v) { p.push(X[k], H[k], Z[k]); const t = tono(k); c.push(t, t, t); } };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * W + i, m = Math.min(D[k], D[k + 1], D[k + W], D[k + W + 1]), M = Math.max(D[k], D[k + 1], D[k + W], D[k + W + 1]); if (M < 0.01) continue;
    if (m > 5.2 && (q.apaga ?? 1) === 1) continue; // alli ya es todo negro: lo cubre la tapa
    if ((i + j) % 2) tri(k, k + W, k + 1, k + 1, k + W, k + W + 1); else tri(k, k + W, k + W + 1, k, k + W + 1, k + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return cajaUv(g, q.lado);
}
