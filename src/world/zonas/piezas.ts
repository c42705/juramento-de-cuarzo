import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MaskPainter } from '../scenery';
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
/** Racimo de raices que salen de la tierra y se curvan hacia dentro */
export function raices(semilla: number, n = 6, radio = 0.75, alto = 1.5): THREE.BufferGeometry {
  const r = azar(semilla * 613 + 3), t: Tubo = { p: [], u: [], i: [] };
  for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + r() * 0.6, d = radio * (0.7 + r() * 0.4); tubo(t, r, V3(Math.cos(a) * d, -0.3, Math.sin(a) * d), V3(-Math.cos(a) * 0.35, 1, -Math.sin(a) * 0.35), alto * (0.7 + r() * 0.5), 0.19, 0.015, 0.5, 6, 6); }
  return cierra(t);
}
/** Altura del relieve en un punto (para plantar cosas encima) */
export function alturas(g: THREE.BufferGeometry): (x: number, z: number) => number {
  const p = g.attributes.position, H = new Map<number, number>(), id = (x: number, z: number): number => Math.round(x) * 1000 + Math.round(z);
  for (let i = 0; i < p.count; i++) { const k = id(p.getX(i), p.getZ(i)); H.set(k, Math.max(H.get(k) ?? -1, p.getY(i))); }
  return (x, z) => H.get(id(x, z)) ?? 0;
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

export interface Relieve { alto: number; /** altura junto al paso que queda al norte: mas alta lo taparia */ bajo: number; semilla: number; /** metros de textura */ lado: number; rugoso?: number; /** cuanto sube por metro al alejarse */ sube?: number; /** 0: no se apaga lejos del camino */ apaga?: number; /** luz que le queda a lo alto de los muros que hay entre el camino y la camara */ sur?: number }
/** Levanta roca donde no se puede pasar. Baja hacia la camara para no tapar el camino, y se oscurece al alejarse de el */
export function macizo(libre: (c: number, r: number) => boolean, casillas: number, casilla: number, q: Relieve): THREE.BufferGeometry {
  const S = 0.5, F = 9, L = (casillas * casilla) / 2, N = Math.round((L + F) * 2 / S), a = azar(q.semilla), ru = q.rugoso ?? 1, W = N + 1;
  const H = new Float32Array(W * W), D = new Float32Array(W * W), V = new Uint8Array(W * W), X = new Float32Array(W * W), Z = new Float32Array(W * W);
  const ab: Array<[number, number]> = []; for (let r = 0; r < casillas; r++) for (let c = 0; c < casillas; c++) if (libre(c, r)) ab.push([c * casilla - L, r * casilla - L]);
  const ond = (x: number, z: number): number => Math.sin(x * 0.9 + z * 0.5 + q.semilla) * 0.5 + Math.sin(x * 0.37 - z * 0.71 + 2) * 0.5;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = i * S - L - F, z = j * S - L - F, k = j * W + i; let d = 99, lim = 99, sur = 0;
    for (const [cx, cz] of ab) {
      const vx = x - Math.max(cx, Math.min(cx + casilla, x)), vz = z - Math.max(cz, Math.min(cz + casilla, z)); if (vx > 6 || vx < -6 || vz > 7 || vz < -7) continue;
      const e = Math.hypot(vx, vz); if (e < d) { d = e; sur = vz; }
      const t = q.bajo + (vz > 0.01 ? vz * 0.85 + Math.abs(vx) * 2.4 : e * 3.4); if (t < lim) lim = t;
    }
    // el pie de la pared entra y sale: sin aristas de casilla
    if (d < 1.2) d = Math.max(0, d - 0.42 * (0.5 + 0.5 * Math.sin(x * 1.7 + q.semilla) * Math.cos(z * 1.45 - q.semilla * 0.6)) * ru);
    const t1 = a() - 0.5, t2 = a() - 0.5, t3 = a() - 0.5; D[k] = d; V[k] = sur > 0.3 && d > 0.3 ? 1 : 0;
    X[k] = x + (d > 0.01 ? t1 * 0.34 * ru : 0); Z[k] = z + (d > 0.01 ? t2 * 0.34 * ru : 0);
    H[k] = d < 0.01 ? -0.25 : Math.min(q.alto + (sur < 0 ? d : d * 0.12) * (q.sube ?? 0) + ond(x, z) * 0.9 * ru, lim) * (d < 0.3 ? 0.55 : 1) + t3 * 0.32 * ru * Math.min(1, d);
  }
  const p: number[] = [], c: number[] = [], tono = (k: number): number => { const t = Math.max(0, Math.min(1, (D[k] - 0.9) / 3.6)) * (q.apaga ?? 1); return (1 - 0.94 * t * (2 - t)) * (H[k] < 0 ? 0.42 : D[k] > 0.3 && D[k] < 0.8 ? 1.16 : 1) * (V[k] ? q.sur ?? 0.4 : 1); };
  const tri = (...v: number[]): void => { for (const k of v) { p.push(X[k], H[k], Z[k]); const t = tono(k); c.push(t, t, t); } };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * W + i, m = Math.min(D[k], D[k + 1], D[k + W], D[k + W + 1]), M = Math.max(D[k], D[k + 1], D[k + W], D[k + W + 1]); if (M < 0.01) continue;
    if (m > 5.2 && (q.apaga ?? 1) === 1) continue; // alli ya es todo negro: lo cubre la tapa
    if ((i + j) % 2) tri(k, k + W, k + 1, k + 1, k + W, k + W + 1); else tri(k, k + W, k + W + 1, k, k + W + 1, k + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return cajaUv(g, q.lado);
}
/** Normal suavizada por vertice, para que lo que se posa encima no se parta en triangulos */
export function suaves(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.attributes.position, n = g.attributes.normal, S = new Map<string, THREE.Vector3>(), id = (i: number): string => `${Math.round(p.getX(i) * 50)},${Math.round(p.getY(i) * 50)},${Math.round(p.getZ(i) * 50)}`, v = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = id(i), q = S.get(k); if (q) q.add(V3(n.getX(i), n.getY(i), n.getZ(i))); else S.set(k, V3(n.getX(i), n.getY(i), n.getZ(i))); }
  for (const q of S.values()) q.normalize();
  for (let i = 0; i < p.count; i++) S.get(id(i))!.toArray(v, i * 3);
  g.setAttribute('suave', new THREE.BufferAttribute(v, 3)); return g;
}
/** Roca con algo posado encima (nieve, sal, ceniza): la mezcla se decide pixel a pixel, con el borde comido por el dibujo de la roca. Pide suaves() */
export function cubierta(o: Obra, roca: string, encima: string, p: THREE.MeshStandardMaterialParameters, corte: number, tinte: number): THREE.MeshStandardMaterial {
  const m = mate(o, roca, { flatShading: true, ...p }), t = new THREE.Color(tinte);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.encima = { value: o.esc.map[encima] };
    sh.vertexShader = 'attribute vec3 suave; varying vec3 vSuave; varying float vArriba; varying vec3 vSitio;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSuave = normalMatrix * suave; vArriba = suave.y; vSitio = position;');
    sh.fragmentShader = 'uniform sampler2D encima; varying vec3 vSuave; varying float vArriba; varying vec3 vSitio;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 cae = texture2D(encima, vSitio.xz / ${o.esc.bioma[encima].toFixed(3)}).rgb;
        float mancha = dot(diffuseColor.rgb, vec3(0.6)) + 0.25 * sin(vSitio.x * 2.3 + vSitio.z * 1.1) * sin(vSitio.z * 1.9);
        float posa = smoothstep(${corte.toFixed(2)}, ${(corte + 0.05).toFixed(2)}, vArriba + (mancha - 0.3) * 0.3);
        diffuseColor.rgb = mix(diffuseColor.rgb, cae * vec3(${t.r.toFixed(3)}, ${t.g.toFixed(3)}, ${t.b.toFixed(3)}), posa);`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(mix(normal, normalize(vSuave), posa * 0.85));');
  };
  m.customProgramCacheKey = () => `cubierta${corte}${tinte}${encima}`;
  return m;
}
/** Fracturas largas y sin repeticion sobre un lago helado: salen de los puntos dados y se ramifican */
export function fracturas(origen: Array<[number, number, number]>, dentro: (x: number, z: number) => boolean, semilla: number, y = 0.026): THREE.BufferGeometry {
  const r = azar(semilla), p: number[] = [], cola = origen.map(([x, z, a]) => ({ x, z, a, l: 6 + r() * 5, w: 0.034 }));
  while (cola.length && p.length < 60000) {
    const q = cola.pop()!; let { x, z, a, w } = q;
    for (let s = 0; s < q.l; s += 0.42) {
      const b = a + (r() - 0.5) * 0.5 + (r() < 0.16 ? (r() - 0.5) * 1.5 : 0), nx = x + Math.cos(b) * 0.42, nz = z + Math.sin(b) * 0.42, w1 = Math.max(0.011, w * 0.955);
      if (!dentro(nx, nz)) break;
      const [ax, az] = [-Math.sin(b), Math.cos(b)], c = [[x + ax * w, z + az * w], [x - ax * w, z - az * w], [nx - ax * w1, nz - az * w1], [nx + ax * w1, nz + az * w1]];
      for (const k of [0, 2, 1, 0, 3, 2]) p.push(c[k][0], y, c[k][1]);
      if (r() < 0.1 && w > 0.014) cola.push({ x: nx, z: nz, a: b + (0.6 + r() * 0.7) * (r() < 0.5 ? 1 : -1), l: (q.l - s) * 0.6, w: w1 * 0.62 });
      x = nx; z = nz; a = b * 0.75 + q.a * 0.25; w = w1;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
/** Varias laminas del mismo dibujo en una sola malla: [x, z, ancho en metros (negativo: en espejo), y] */
export function laminas(o: Obra, map: string, l: Array<[number, number, number, number?]>, pie = 0.4): THREE.Mesh | null {
  if (!l.length) return null;
  const im = o.esc.map[map].image as { width: number; height: number }, gs = l.map(([x, z, w, y]) => {
    const a = Math.abs(w), h = (a * im.height) / im.width, g = new THREE.PlaneGeometry(a, h * 1.098, 1, 1), uv = g.attributes.uv; if (w < 0) for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    g.translate(0, h * 0.549, 0); g.rotateX(-0.36); g.translate(x, y ?? 0, z + pie);
    const n = g.attributes.normal as THREE.BufferAttribute; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0.25, 0.75, 0.6); return g;
  });
  return pon(o, junta(gs), new THREE.MeshLambertMaterial({ map: o.esc.map[map], alphaTest: 0.5, side: THREE.DoubleSide }));
}
let redonda: THREE.Texture | undefined;
/** Motas redondas: polvo, copos, chispas */
export function motas(o: Obra, n: number, color: number, tam: number, opacidad = 0.85, r = azar(77)): THREE.Points {
  if (!redonda) { const c = document.createElement('canvas'); c.width = c.height = 32; const k = c.getContext('2d')!, q = k.createRadialGradient(16, 16, 1, 16, 16, 15); q.addColorStop(0, '#fff'); q.addColorStop(0.45, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = q; k.fillRect(0, 0, 32, 32); redonda = new THREE.CanvasTexture(c); }
  const P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { P[i * 3] = (r() - 0.5) * 30; P[i * 3 + 1] = r() * 8; P[i * 3 + 2] = (r() - 0.5) * 30; }
  const m = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)), new THREE.PointsMaterial({ color, size: tam, map: redonda, transparent: true, opacity: opacidad, depthWrite: false }));
  m.frustumCulled = false; m.userData.own = true; o.group.add(m); return m;
}
/** Oscurece el suelo al pie de las paredes, para que se lea donde acaba el paso */
export function pieDeMuro(m: MaskPainter, libre: (c: number, r: number) => boolean, casillas: number, casilla: number, k = 0.75): void {
  const c0 = (i: number): number => (i - casillas / 2 + 0.5) * casilla;
  for (let r = 0; r < casillas; r++) for (let c = 0; c < casillas; c++) if (!libre(c, r)) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (libre(c + a, r + b)) for (const t of [-0.5, 0.5]) m.shade(c0(c) + a * 0.95 + (a ? 0 : t), c0(r) + b * 0.95 + (b ? 0 : t), 1, k);
}
/** Poste con un farol de aceite colgado del brazo. luz es lo que brilla (para apagarlo) */
export function candil(o: Obra, x: number, z: number, lado: 1 | -1 = 1, alto = 2.5): { g: THREE.Group; luz: THREE.Mesh } {
  const g = new THREE.Group(), mete = (q: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => { const k = new THREE.Mesh(q, m); k.castShadow = k.receiveShadow = k.userData.own = true; g.add(k); return k; };
  const palo = new THREE.CylinderGeometry(0.085, 0.125, alto, 7); palo.translate(0, alto / 2, 0); palo.rotateZ(lado * 0.035);
  mete(cajaUv(junta([palo, caja(0.95, 0.12, 0.12, lado * 0.34, alto - 0.2, 0), caja(0.09, 0.62, 0.09, lado * 0.3, alto - 0.46, 0, 0, 0, lado * -0.75)]), 1.67), o.esc.mats.madera);
  const X = lado * 0.7, Y = alto - 0.72, techo = new THREE.CylinderGeometry(0.05, 0.2, 0.15, 6), base = new THREE.CylinderGeometry(0.16, 0.17, 0.06, 6), asa = new THREE.TorusGeometry(0.09, 0.018, 5, 10), llama = new THREE.CylinderGeometry(0.105, 0.12, 0.26, 6);
  techo.translate(X, Y + 0.21, 0); base.translate(X, Y - 0.16, 0); asa.translate(X, Y + 0.34, 0); llama.translate(X, Y, 0);
  mete(junta([techo, base, asa, ...[0, 1, 2].map((i) => caja(0.022, 0.32, 0.022, X + Math.cos(i * 2.1 + 0.5) * 0.14, Y + 0.02, Math.sin(i * 2.1 + 0.5) * 0.14))]), o.esc.mats.hierro);
  const luz = mete(llama, o.esc.mats.luz); luz.castShadow = false;
  g.position.set(x, 0, z); return { g, luz };
}
