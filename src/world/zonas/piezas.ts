import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MaskPainter } from '../scenery';
import type { Obra } from './comun';

/** Piezas de los biomas: relieve de roca, ramas, rocas irregulares, capas de nieve o sal y laminas. Texturas: tools/mundo/biomas.py */
export const azar = (s: number): (() => number) => () => { s = (s * 16807) % 2147483647; return (s & 0xfffffff) / 0x10000000; };
export const V3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const PX = 0.0348;
export const mate = (o: Obra, map: string, p: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => {
  const k = `_m_${map}_${p.color ?? ''}_${p.roughness ?? ''}_${p.flatShading ? 1 : 0}_${p.vertexColors ? 1 : 0}_${p.side ?? ''}_${p.alphaTest ?? ''}_${p.transparent ? 1 : 0}_${p.opacity ?? ''}_${p.emissive ?? ''}_${p.emissiveIntensity ?? ''}_${p.emissiveMap ? p.emissiveMap.id : ''}`;
  let m = o.esc.mats[k] as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: o.esc.map[map], roughness: 0.92, ...p });
    m.userData.shared = true;
    o.esc.mats[k] = m;
  }
  return m;
};
export function pon(o: Obra, g: THREE.BufferGeometry, m: THREE.Material, sombra = true): THREE.Mesh {
  if (o.recoge) { const q = new THREE.Mesh(); return q; }
  const q = new THREE.Mesh(g, m); q.castShadow = sombra; q.receiveShadow = true; q.userData.own = true; o.group.add(q); return q;
}

interface Tubo { p: number[]; u: number[]; i: number[] }
let _ico4: Float32Array | undefined;
const getIco4 = (): Float32Array => (_ico4 ??= (new THREE.IcosahedronGeometry(1, 4).attributes.position.array as Float32Array).slice());

/** Rama: tubo que se afina y se tuerce; devuelve por donde pasa para colgarle otras */
function tubo(t: Tubo, r: () => number, a: THREE.Vector3, dir: THREE.Vector3, largo: number, r0: number, r1: number, tuerce: number, lados = 8, tramos = 6): THREE.Vector3[] {
  let dx = dir.x, dy = dir.y, dz = dir.z;
  const d0l = 1 / Math.hypot(dx, dy, dz); dx *= d0l; dy *= d0l; dz *= d0l;
  let cx = a.x, cy = a.y, cz = a.z;
  const eje: THREE.Vector3[] = [], b0 = t.p.length / 3, giros = Math.max(1, Math.round((6.283 * r0) / (64 * PX)));
  const invLados = 1 / lados, step = largo / tramos, uvStep = step / (96 * PX), tp = t.p, tu = t.u, ti = t.i;
  let v = r() * 3;
  for (let k = 0; k <= tramos; k++) {
    const s = k / tramos, rad = r0 + (r1 - r0) * Math.pow(s, 0.8);
    // X = normalize(cross((0,1,0), d)) = normalize((d.z, 0, -d.x))
    let Xx = dz, Xz = -dx;
    const xLen2 = Xx * Xx + Xz * Xz;
    if (xLen2 < 0.01) { Xx = 1; Xz = 0; }
    else { const il = 1 / Math.sqrt(xLen2); Xx *= il; Xz *= il; }
    // Y = normalize(cross(d, X))
    let Yx = dy * Xz, Yy = dz * Xx - dx * Xz, Yz = -dy * Xx;
    const yIl = 1 / Math.hypot(Yx, Yy, Yz); Yx *= yIl; Yy *= yIl; Yz *= yIl;
    const punta = k === tramos && r1 > 0.08;
    for (let j = 0; j <= lados; j++) {
      const q = j * invLados * Math.PI * 2, cq = Math.cos(q), sq = Math.sin(q);
      const bul = (1 + 0.1 * Math.sin(q * 3 + r0 * 40)) * rad;
      const y = punta ? Math.sin(q * 2 + r0 * 90) * rad * 0.8 : 0;
      const fx = cq * bul, fy = sq * bul;
      tp.push(cx + Xx * fx + Yx * fy + dx * y, cy + Yy * fy + dy * y, cz + Xz * fx + Yz * fy + dz * y);
      tu.push(j * invLados * giros, v);
    }
    eje.push(new THREE.Vector3(cx, cy, cz));
    cx += dx * step; cy += dy * step; cz += dz * step;
    v += uvStep;
    dx += (r() - 0.5) * tuerce; dy += (r() - 0.35) * tuerce * 0.6; dz += (r() - 0.5) * tuerce;
    const dil = 1 / Math.hypot(dx, dy, dz); dx *= dil; dy *= dil; dz *= dil;
  }
  for (let k = 0; k < tramos; k++) for (let j = 0; j < lados; j++) { const m = b0 + k * (lados + 1) + j, n = m + lados + 1; ti.push(m, m + 1, n, m + 1, n + 1, n); }
  const f = b0 + tramos * (lados + 1), cen = tp.length / 3, last = eje[tramos];
  tp.push(last.x, last.y, last.z); tu.push(0.5, v);
  for (let j = 0; j < lados; j++) ti.push(f + j, f + j + 1, cen);
  return eje;
}
const geoCache = new Map<string, THREE.BufferGeometry>();
const suaveCache = new Map<string, Float32Array>();
const sharedGeoCache = new Map<string, THREE.BufferGeometry>();
const cellGeoCache = new Map<string, THREE.BufferGeometry[]>();
const alturasCache = new WeakMap<THREE.BufferGeometry, (x: number, z: number) => number>();
export const tieneGeoFija = (k: string): boolean => sharedGeoCache.has(k);
export const tieneCeldas = (k: string): boolean => cellGeoCache.has(k);
/** Devuelve las geometrias compartidas cacheadas cuyo identificador empieza por el prefijo dado. */
export function geosCacheadas(prefijo: string): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const [k, g] of sharedGeoCache) if (k.startsWith(prefijo)) out.push(g);
  for (const [k, lista] of cellGeoCache) if (k.startsWith(prefijo)) out.push(...lista);
  return out;
}
/** Si o.recoge esta activo (preparacion en ratos libres), encola el paso; si no, lo ejecuta ahora. */
export const encola = (o: Obra, f: () => void): void => {
  if (o.recoge) o.recoge.push(f);
  else f();
};
/** Como memoGeoFija, pero en modo o.recoge lo encola para no bloquear el cuadro. */
export function encolaGeoFija(o: Obra, k: string, f: () => THREE.BufferGeometry): void {
  if (o.recoge) {
    if (!sharedGeoCache.has(k)) o.recoge.push(() => { memoGeoFija(k, f); });
    return;
  }
  memoGeoFija(k, f);
}
/** Guarda una geometria inmutable compartida (userData.shared = true). Nunca mutar lo que devuelve. */
export function memoGeoFija(k: string, f: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = sharedGeoCache.get(k);
  if (!g) {
    g = f();
    g.userData.shared = true;
    sharedGeoCache.set(k, g);
  }
  return g;
}
/** Huella del contenido de una pieza: dos piezas con los mismos datos dan la misma, aunque sean objetos distintos */
const huella = (g: THREE.BufferGeometry): string => {
  let h = 2166136261, h2 = 5381, n = 0;
  for (const k of Object.keys(g.attributes).sort()) {
    const a = (g.attributes[k] as THREE.BufferAttribute).array, q = a.BYTES_PER_ELEMENT === 4 ? new Uint32Array(a.buffer, a.byteOffset, a.length) : a;
    for (let i = 0; i < q.length; i++) { h = Math.imul(h ^ q[i], 16777619); h2 = (Math.imul(h2, 33) + q[i]) | 0; }
    n += q.length; h = Math.imul(h ^ k.length, 16777619);
  }
  const ix = g.index?.array; if (ix) { for (let i = 0; i < ix.length; i++) h = Math.imul(h ^ ix[i], 16777619); n += ix.length; }
  return `${h}_${h2}_${n}`;
};
/** Copia rapida de atributos e indice sin pasar por BufferGeometry.copy(). */
const clonaGeo = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  const c = new THREE.BufferGeometry();
  for (const k in g.attributes) {
    const a = g.attributes[k] as THREE.BufferAttribute;
    c.setAttribute(k, new THREE.BufferAttribute(a.array.slice(), a.itemSize, a.normalized));
  }
  if (g.index) c.setIndex(new THREE.BufferAttribute(g.index.array.slice(), 1));
  c.userData = { ...g.userData };
  return c;
};
/** Guarda la pieza recien calculada y entrega SIEMPRE una copia: quien la pide la mueve, la gira o la libera a su gusto. */
const memoGeo = <T extends THREE.BufferGeometry>(k: string, f: () => T): THREE.BufferGeometry => {
  let g = geoCache.get(k);
  if (!g) { g = f(); geoCache.set(k, g); }
  return clonaGeo(g);
};
/** Convierte un Tubo indexado directamente a geometria sin indice con normales suavizadas (identico a computeVertexNormals + toNonIndexed). */
const cierra = (t: Tubo): THREE.BufferGeometry => {
  const tp = t.p, tu = t.u, ti = t.i, vCount = tp.length / 3, iCount = ti.length;
  const acc = new Float32Array(vCount * 3);
  for (let q = 0; q < iCount; q += 3) {
    const a = ti[q] * 3, b = ti[q + 1] * 3, c = ti[q + 2] * 3;
    const ax = tp[a], ay = tp[a + 1], az = tp[a + 2];
    const bx = tp[b], by = tp[b + 1], bz = tp[b + 2];
    const cx = tp[c], cy = tp[c + 1], cz = tp[c + 2];
    const e1x = cx - bx, e1y = cy - by, e1z = cz - bz;
    const e2x = ax - bx, e2y = ay - by, e2z = az - bz;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    acc[a] += nx; acc[a + 1] += ny; acc[a + 2] += nz;
    acc[b] += nx; acc[b + 1] += ny; acc[b + 2] += nz;
    acc[c] += nx; acc[c + 1] += ny; acc[c + 2] += nz;
  }
  for (let i = 0; i < acc.length; i += 3) {
    const l = Math.hypot(acc[i], acc[i + 1], acc[i + 2]);
    if (l > 0) { const il = 1 / l; acc[i] *= il; acc[i + 1] *= il; acc[i + 2] *= il; }
  }
  const pos = new Float32Array(iCount * 3), nor = new Float32Array(iCount * 3), uv = new Float32Array(iCount * 2);
  for (let q = 0, q3 = 0, q2 = 0; q < iCount; q++, q3 += 3, q2 += 2) {
    const idx = ti[q], i3 = idx * 3, i2 = idx * 2;
    pos[q3] = tp[i3]; pos[q3 + 1] = tp[i3 + 1]; pos[q3 + 2] = tp[i3 + 2];
    nor[q3] = acc[i3]; nor[q3 + 1] = acc[i3 + 1]; nor[q3 + 2] = acc[i3 + 2];
    uv[q2] = tu[i2]; uv[q2 + 1] = tu[i2 + 1];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
};
/** Arbol de piedra: raices, tronco torcido y ramas partidas */
export function arbol(x: number, z: number, alto: number, semilla: number, grueso = 0.42, roto = false): THREE.BufferGeometry {
  return memoGeo(`arb${x}|${z}|${alto}|${semilla}|${grueso}|${roto ? 1 : 0}`, () => arbolR(x, z, alto, semilla, grueso, roto));
}
function arbolR(x: number, z: number, alto: number, semilla: number, grueso = 0.42, roto = false): THREE.BufferGeometry {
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
  return memoGeo(`rai${semilla}|${n}|${radio}|${alto}`, () => {
    const r = azar(semilla * 613 + 3), t: Tubo = { p: [], u: [], i: [] };
    for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + r() * 0.6, d = radio * (0.7 + r() * 0.4); tubo(t, r, V3(Math.cos(a) * d, -0.3, Math.sin(a) * d), V3(-Math.cos(a) * 0.35, 1, -Math.sin(a) * 0.35), alto * (0.7 + r() * 0.5), 0.19, 0.015, 0.5, 6, 6); }
    return cierra(t);
  });
}
/** Altura del relieve en un punto (para plantar cosas encima) */
export function alturas(g: THREE.BufferGeometry): (x: number, z: number) => number {
  let fn = alturasCache.get(g);
  if (fn) return fn;
  const pa = g.attributes.position.array, cnt = g.attributes.position.count, H = new Map<number, number>();
  for (let i = 0, i3 = 0; i < cnt; i++, i3 += 3) {
    const k = Math.round(pa[i3]) * 1000 + Math.round(pa[i3 + 2]);
    const y = pa[i3 + 1], prev = H.get(k);
    if (prev === undefined || y > prev) H.set(k, y);
  }
  fn = (x, z) => H.get(Math.round(x) * 1000 + Math.round(z)) ?? 0;
  alturasCache.set(g, fn);
  return fn;
}
/** Tronco tumbado; devuelve corteza y los dos cortes */
export function tronco(x: number, z: number, largo: number, rad: number, giro: number, semilla: number): { corteza: THREE.BufferGeometry; cortes: THREE.BufferGeometry[] } {
  const k = `tro${x}|${z}|${largo}|${rad}|${giro}|${semilla}`;
  const corteza = memoGeo(k + 'c', () => {
    const r = azar(semilla * 331 + 7), t: Tubo = { p: [], u: [], i: [] }, d = V3(Math.cos(giro), 0, Math.sin(giro)), a = V3(x, rad * 0.82, z).addScaledVector(d, -largo / 2);
    const e = tubo(t, r, a, d, largo, rad, rad * 0.86, 0.0, 14, 6);
    for (let j = 0; j < 3; j++) { const q = e[1 + j * 2]; tubo(t, r, q, V3((r() - 0.5) * 0.6, 1, 0.5 - r()), 0.7 + r() * 0.7, rad * 0.3, rad * 0.2, 0.3, 7, 3); }
    return cierra(t);
  });
  const cortes = [-1, 1].map((s) => memoGeo(`${k}c${s}`, () => { const g = new THREE.CircleGeometry(rad * (s < 0 ? 1.06 : 0.92), 20); g.rotateY(s < 0 ? -Math.PI / 2 : Math.PI / 2); g.rotateY(-giro); const p = V3(x, rad * 0.82, z).addScaledVector(V3(Math.cos(giro), 0, Math.sin(giro)), s * (largo / 2 + (s < 0 ? 0.012 : 0.2))); g.translate(p.x, p.y, p.z); return g.index ? g.toNonIndexed() : g; }));
  return { corteza, cortes };
}
/** Uv a escala real segun hacia donde mira cada cara */
export function cajaUv(g0: THREE.BufferGeometry, lado: number): THREE.BufferGeometry {
  const g = g0.index ? g0.toNonIndexed() : g0; g.computeVertexNormals();
  const p = g.attributes.position.array, n = g.attributes.normal.array, cnt = g.attributes.position.count, inv = 1 / lado;
  const u = new Float32Array(cnt * 2);
  for (let i = 0, i3 = 0, i2 = 0; i < cnt; i++, i3 += 3, i2 += 2) {
    const a = Math.abs(n[i3]), b = Math.abs(n[i3 + 1]), c = Math.abs(n[i3 + 2]);
    if (b >= a && b >= c) { u[i2] = p[i3] * inv; u[i2 + 1] = p[i3 + 2] * inv; }
    else if (a > c) { u[i2] = p[i3 + 2] * inv; u[i2 + 1] = p[i3 + 1] * inv; }
    else { u[i2] = p[i3] * inv; u[i2 + 1] = p[i3 + 1] * inv; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g;
}
/** Roca tallada a golpes: esfera recortada por planos */
export function roca(x: number, z: number, r: number, alto: number, semilla: number, cortes = 13, hunde = 0.18): THREE.BufferGeometry {
  return memoGeo(`roc${x}|${z}|${r}|${alto}|${semilla}|${cortes}|${hunde}`, () => {
  const a = azar(semilla * 977 + 5), base = getIco4(), arr = new Float32Array(base.length), cnt = arr.length / 3;
  const pl = new Float32Array(cortes * 4);
  for (let k = 0; k < cortes; k++) {
    let nx = a() * 2 - 1, ny = a() * 1.5 - 0.35, nz = a() * 2 - 1;
    const il = 1 / Math.hypot(nx, ny, nz);
    pl[k * 4] = nx * il; pl[k * 4 + 1] = ny * il; pl[k * 4 + 2] = nz * il; pl[k * 4 + 3] = 0.62 + a() * 0.3;
  }
  const rz = r * 0.85, baseY = 0.7 - hunde;
  for (let i = 0, i3 = 0; i < cnt; i++, i3 += 3) {
    let vx = base[i3], vy = base[i3 + 1], vz = base[i3 + 2];
    for (let k = 0, k4 = 0; k < cortes; k++, k4 += 4) {
      const nx = pl[k4], ny = pl[k4 + 1], nz = pl[k4 + 2], s = vx * nx + vy * ny + vz * nz - pl[k4 + 3];
      if (s > 0) { vx -= nx * s; vy -= ny * s; vz -= nz * s; }
    }
    const yOut = (vy + baseY) * alto;
    arr[i3] = vx * r + x; arr[i3 + 1] = yOut < -0.1 ? -0.1 : yOut; arr[i3 + 2] = vz * rz + z;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  return cajaUv(g, 64 * PX);
  });
}
/** Capa que se posa sobre lo que mira hacia arriba: nieve o costra de sal */
export function capa(g: THREE.BufferGeometry, grosor = 0.07, corte = 0.62, lado = 144 * PX): THREE.BufferGeometry {
  return memoGeo(`cap${huella(g)}|${grosor}|${corte}|${lado}`, () => capaR(g, grosor, corte, lado));
}
function capaR(g: THREE.BufferGeometry, grosor: number, corte: number, lado: number): THREE.BufferGeometry {
  const q = g.index ? g.toNonIndexed() : g, pa = q.attributes.position.array, cnt = q.attributes.position.count;
  let o = new Float32Array(Math.max(36 * 64, cnt * 4)), len = 0;
  for (let i = 0; i < cnt * 3; i += 9) {
    const Ax = pa[i], Ay = pa[i + 1], Az = pa[i + 2];
    const Bx = pa[i + 3], By = pa[i + 4], Bz = pa[i + 5];
    const Cx = pa[i + 6], Cy = pa[i + 7], Cz = pa[i + 8];
    const e1x = Bx - Ax, e1y = By - Ay, e1z = Bz - Az;
    const e2x = Cx - Ax, e2y = Cy - Ay, e2z = Cz - Az;
    const ny = e1z * e2x - e1x * e2z;
    const nx = e1y * e2z - e1z * e2y;
    const nz = e1x * e2y - e1y * e2x;
    const nl = Math.hypot(nx, ny, nz);
    if (nl === 0 || ny / nl < corte) continue;
    const mx = (Ax + Bx + Cx) / 3, my = (Ay + By + Cy) / 3, mz = (Az + Bz + Cz) / 3;
    const ax = mx + (Ax - mx) * 1.1, ay = my + (Ay - my) * 1.1, az = mz + (Az - mz) * 1.1;
    const bx = mx + (Bx - mx) * 1.1, by = my + (By - my) * 1.1, bz = mz + (Bz - mz) * 1.1;
    const cx = mx + (Cx - mx) * 1.1, cy = my + (Cy - my) * 1.1, cz = mz + (Cz - mz) * 1.1;
    if (len + 63 > o.length) { const nb = new Float32Array(o.length * 2); nb.set(o); o = nb; }
    o[len++] = ax; o[len++] = ay + grosor; o[len++] = az; o[len++] = bx; o[len++] = by + grosor; o[len++] = bz; o[len++] = cx; o[len++] = cy + grosor; o[len++] = cz;
    o[len++] = ax; o[len++] = ay - 0.03; o[len++] = az; o[len++] = bx; o[len++] = by - 0.03; o[len++] = bz; o[len++] = bx; o[len++] = by + grosor; o[len++] = bz;
    o[len++] = ax; o[len++] = ay - 0.03; o[len++] = az; o[len++] = bx; o[len++] = by + grosor; o[len++] = bz; o[len++] = ax; o[len++] = ay + grosor; o[len++] = az;
    o[len++] = bx; o[len++] = by - 0.03; o[len++] = bz; o[len++] = cx; o[len++] = cy - 0.03; o[len++] = cz; o[len++] = cx; o[len++] = cy + grosor; o[len++] = cz;
    o[len++] = bx; o[len++] = by - 0.03; o[len++] = bz; o[len++] = cx; o[len++] = cy + grosor; o[len++] = cz; o[len++] = bx; o[len++] = by + grosor; o[len++] = bz;
    o[len++] = cx; o[len++] = cy - 0.03; o[len++] = cz; o[len++] = ax; o[len++] = ay - 0.03; o[len++] = az; o[len++] = ax; o[len++] = ay + grosor; o[len++] = az;
    o[len++] = cx; o[len++] = cy - 0.03; o[len++] = cz; o[len++] = ax; o[len++] = ay + grosor; o[len++] = az; o[len++] = cx; o[len++] = cy + grosor; o[len++] = cz;
  }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(o.subarray(0, len).slice(), 3)); return cajaUv(r, lado);
}
export const junta = (l: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  let clean = true;
  for (let i = 0; i < l.length; i++) {
    const g = l[i];
    if (g.index) { clean = false; break; }
    for (const n in g.attributes) if (n !== 'position' && n !== 'normal' && n !== 'uv') { clean = false; break; }
    if (!clean) break;
  }
  if (clean) return mergeGeometries(l)!;
  return mergeGeometries(l.map((g0) => {
    let q = g0.index ? g0.toNonIndexed() : g0;
    const extra = Object.keys(q.attributes).some((n) => n !== 'position' && n !== 'normal' && n !== 'uv');
    if (extra) {
      if (q.userData.shared) { const c = clonaGeo(q); q = c; }
      for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') q.deleteAttribute(n);
    }
    return q;
  }))!;
};
/** Agrupa geometrias en celdas espaciales 3x3 para que el frustum culling descarte lo que esta fuera de camara */
function formaCeldas(geos: THREE.BufferGeometry[], conSuaves: boolean): THREE.BufferGeometry[] {
  if (!geos.length) return [];
  const GRID = 3, R = 26, span = R * 2;
  const buckets: THREE.BufferGeometry[][] = Array.from({ length: GRID * GRID }, () => []);
  for (const g of geos) {
    if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox!;
    const cx = (bb.min.x + bb.max.x) * 0.5, cz = (bb.min.z + bb.max.z) * 0.5;
    const gx = Math.max(0, Math.min(GRID - 1, Math.floor(((cx + R) / span) * GRID)));
    const gz = Math.max(0, Math.min(GRID - 1, Math.floor(((cz + R) / span) * GRID)));
    buckets[gz * GRID + gx].push(g);
  }
  const out: THREE.BufferGeometry[] = [];
  for (const b of buckets) {
    if (!b.length) continue;
    const merged = junta(b);
    for (const g of b) if (!g.userData?.shared) g.dispose();
    out.push(conSuaves ? suaves(merged) : merged);
  }
  return out;
}
export function ponCeldas(o: Obra, geos: THREE.BufferGeometry[], m: THREE.Material, sombra = true, conSuaves = false): void {
  for (const g of formaCeldas(geos, conSuaves)) pon(o, g, m, sombra);
}
/** Como ponCeldas, pero cachea las celdas fusionadas con userData.shared = true (sin re-fusionar ni re-subir a GPU al volver). */
export function ponCeldasCache(o: Obra, k: string, build: () => THREE.BufferGeometry[], m: THREE.Material, sombra = true, conSuaves = false): void {
  if (o.recoge) {
    o.recoge.push(() => preparaCeldas(k, build, conSuaves));
    return;
  }
  let celdas = cellGeoCache.get(k);
  if (!celdas) {
    celdas = formaCeldas(build(), conSuaves);
    for (const g of celdas) g.userData.shared = true;
    cellGeoCache.set(k, celdas);
  }
  for (const g of celdas) pon(o, g, m, sombra);
}
export function preparaCeldas(k: string, build: () => THREE.BufferGeometry[], conSuaves = false): void {
  if (cellGeoCache.has(k)) return;
  const celdas = formaCeldas(build(), conSuaves);
  for (const g of celdas) g.userData.shared = true;
  cellGeoCache.set(k, celdas);
}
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
  return memoGeo(`cha${x}|${z}|${rx}|${rz}|${semilla}|${y}|${lado}`, () => {
    const g = new THREE.CircleGeometry(1, 72), p = g.attributes.position as THREE.BufferAttribute, u = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), q = i ? 1 + 0.1 * Math.sin(a * 3 + semilla) + 0.06 * Math.sin(a * 7 + semilla * 2) + 0.03 * Math.sin(a * 17) : 0, X = x + Math.cos(a) * rx * q, W = z - Math.sin(a) * rz * q; p.setXYZ(i, X, y, W); u.setXY(i, X / lado, W / lado); }
    g.computeVertexNormals(); return g.index ? g.toNonIndexed() : g;
  });
}

export interface Relieve { alto: number; /** altura junto al paso que queda al norte: mas alta lo taparia */ bajo: number; semilla: number; /** metros de textura */ lado: number; rugoso?: number; /** cuanto sube por metro al alejarse */ sube?: number; /** 0: no se apaga lejos del camino */ apaga?: number; /** luz que le queda a lo alto de los muros que hay entre el camino y la camara */ sur?: number }
/** Levanta roca donde no se puede pasar. Baja hacia la camara para no tapar el camino, y se oscurece al alejarse de el */
export function macizo(libre: (c: number, r: number) => boolean, casillas: number, casilla: number, q: Relieve): THREE.BufferGeometry {
  // la planta entra en la clave: dos zonas (o la misma con otra puerta abierta) no pueden compartir rocas
  let planta = '';
  for (let r = 0; r < casillas; r++) for (let c = 0; c < casillas; c++) planta += libre(c, r) ? 1 : 0;
  return memoGeo(`mac${JSON.stringify(q)}|${casillas}|${casilla}|${planta}`, () => macizoR(libre, casillas, casilla, q));
}
/** Encola el calculo de un macizo en trozos pequenos (<= ~4 ms cada uno) y al final guarda suave+macizo en sharedGeoCache. */
export function encolaMacizoSuave(o: Obra, k: string, libre: (c: number, r: number) => boolean, casillas: number, casilla: number, q: Relieve): void {
  if (sharedGeoCache.has(k) || !o.recoge) return;
  const S = 0.5, F = 9, L = (casillas * casilla) / 2, N = Math.round((L + F) * 2 / S), a = azar(q.semilla), ru = q.rugoso ?? 1, W = N + 1;
  const H = new Float32Array(W * W), D = new Float32Array(W * W), V = new Uint8Array(W * W), X = new Float32Array(W * W), Z = new Float32Array(W * W);
  const grid = new Uint8Array(casillas * casillas);
  for (let r = 0; r < casillas; r++) for (let c = 0; c < casillas; c++) if (libre(c, r)) grid[r * casillas + c] = 1;
  const invC = 1 / casilla, sube = q.sube ?? 0, apaga = q.apaga ?? 1, surK = q.sur ?? 0.4;
  const PASO = 12;
  for (let j0 = 0; j0 <= N; j0 += PASO) {
    const jEnd = Math.min(N, j0 + PASO - 1);
    o.recoge.push(() => {
      if (sharedGeoCache.has(k)) return;
      for (let j = j0; j <= jEnd; j++) {
        const z = j * S - L - F;
        const r0 = Math.max(0, Math.floor((z - 7 + L) * invC) - 1), r1 = Math.min(casillas - 1, Math.floor((z + 7 + L) * invC));
        for (let i = 0; i <= N; i++) {
          const x = i * S - L - F, idx = j * W + i; let d = 99, lim = 99, sur = 0;
          const c0 = Math.max(0, Math.floor((x - 6 + L) * invC) - 1), c1 = Math.min(casillas - 1, Math.floor((x + 6 + L) * invC));
          for (let rr = r0; rr <= r1; rr++) {
            const cz = rr * casilla - L, vz = z - Math.max(cz, Math.min(cz + casilla, z));
            if (vz > 7 || vz < -7) continue;
            const rowOff = rr * casillas;
            for (let cc = c0; cc <= c1; cc++) {
              if (!grid[rowOff + cc]) continue;
              const cx = cc * casilla - L, vx = x - Math.max(cx, Math.min(cx + casilla, x));
              if (vx > 6 || vx < -6) continue;
              const e = Math.hypot(vx, vz); if (e < d) { d = e; sur = vz; }
              const t = q.bajo + (vz > 0.01 ? vz * 0.85 + Math.abs(vx) * 2.4 : e * 3.4); if (t < lim) lim = t;
            }
          }
          if (d < 1.2) d = Math.max(0, d - 0.42 * (0.5 + 0.5 * Math.sin(x * 1.7 + q.semilla) * Math.cos(z * 1.45 - q.semilla * 0.6)) * ru);
          const t1 = a() - 0.5, t2 = a() - 0.5, t3 = a() - 0.5; D[idx] = d; V[idx] = sur > 0.3 && d > 0.3 ? 1 : 0;
          X[idx] = x + (d > 0.01 ? t1 * 0.34 * ru : 0); Z[idx] = z + (d > 0.01 ? t2 * 0.34 * ru : 0);
          const ond = Math.sin(x * 0.9 + z * 0.5 + q.semilla) * 0.5 + Math.sin(x * 0.37 - z * 0.71 + 2) * 0.5;
          H[idx] = d < 0.01 ? -0.25 : Math.min(q.alto + (sur < 0 ? d : d * 0.12) * sube + ond * 0.9 * ru, lim) * (d < 0.3 ? 0.55 : 1) + t3 * 0.32 * ru * Math.min(1, d);
        }
      }
    });
  }
  o.recoge.push(() => {
    if (sharedGeoCache.has(k)) return;
    let pBuf = new Float32Array(Math.max(1024, N * N * 9)), cBuf = new Float32Array(pBuf.length), len = 0;
    const tono = (idx: number): number => { const t = Math.max(0, Math.min(1, (D[idx] - 0.9) / 3.6)) * apaga; return (1 - 0.94 * t * (2 - t)) * (H[idx] < 0 ? 0.42 : D[idx] > 0.3 && D[idx] < 0.8 ? 1.16 : 1) * (V[idx] ? surK : 1); };
    const tri = (k0: number, k1: number, k2: number, k3: number, k4: number, k5: number): void => {
      if (len + 18 > pBuf.length) { const np = new Float32Array(pBuf.length * 2), nc = new Float32Array(np.length); np.set(pBuf); nc.set(cBuf); pBuf = np; cBuf = nc; }
      const t0 = tono(k0), t1 = tono(k1), t2 = tono(k2), t3 = tono(k3), t4 = tono(k4), t5 = tono(k5);
      pBuf[len] = X[k0]; pBuf[len + 1] = H[k0]; pBuf[len + 2] = Z[k0]; pBuf[len + 3] = X[k1]; pBuf[len + 4] = H[k1]; pBuf[len + 5] = Z[k1]; pBuf[len + 6] = X[k2]; pBuf[len + 7] = H[k2]; pBuf[len + 8] = Z[k2];
      pBuf[len + 9] = X[k3]; pBuf[len + 10] = H[k3]; pBuf[len + 11] = Z[k3]; pBuf[len + 12] = X[k4]; pBuf[len + 13] = H[k4]; pBuf[len + 14] = Z[k4]; pBuf[len + 15] = X[k5]; pBuf[len + 16] = H[k5]; pBuf[len + 17] = Z[k5];
      cBuf[len] = t0; cBuf[len + 1] = t0; cBuf[len + 2] = t0; cBuf[len + 3] = t1; cBuf[len + 4] = t1; cBuf[len + 5] = t1; cBuf[len + 6] = t2; cBuf[len + 7] = t2; cBuf[len + 8] = t2;
      cBuf[len + 9] = t3; cBuf[len + 10] = t3; cBuf[len + 11] = t3; cBuf[len + 12] = t4; cBuf[len + 13] = t4; cBuf[len + 14] = t4; cBuf[len + 15] = t5; cBuf[len + 16] = t5; cBuf[len + 17] = t5;
      len += 18;
    };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const idx = j * W + i, m = Math.min(D[idx], D[idx + 1], D[idx + W], D[idx + W + 1]), M = Math.max(D[idx], D[idx + 1], D[idx + W], D[idx + W + 1]); if (M < 0.01) continue;
      if (m > 5.2 && apaga === 1) continue;
      if ((i + j) % 2) tri(idx, idx + W, idx + 1, idx + 1, idx + W, idx + W + 1); else tri(idx, idx + W, idx + W + 1, idx, idx + W + 1, idx + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pBuf.subarray(0, len).slice(), 3));
    g.setAttribute('color', new THREE.BufferAttribute(cBuf.subarray(0, len).slice(), 3));
    cajaUv(g, q.lado);
    g.userData.shared = true;
    sharedGeoCache.set(k, g);
  });
  o.recoge.push(() => {
    const g = sharedGeoCache.get(k);
    if (g && !g.attributes.suave) suaves(g);
  });
}
function macizoR(libre: (c: number, r: number) => boolean, casillas: number, casilla: number, q: Relieve): THREE.BufferGeometry {
  const S = 0.5, F = 9, L = (casillas * casilla) / 2, N = Math.round((L + F) * 2 / S), a = azar(q.semilla), ru = q.rugoso ?? 1, W = N + 1;
  const H = new Float32Array(W * W), D = new Float32Array(W * W), V = new Uint8Array(W * W), X = new Float32Array(W * W), Z = new Float32Array(W * W);
  const grid = new Uint8Array(casillas * casillas);
  for (let r = 0; r < casillas; r++) for (let c = 0; c < casillas; c++) if (libre(c, r)) grid[r * casillas + c] = 1;
  const invC = 1 / casilla, sube = q.sube ?? 0, apaga = q.apaga ?? 1, surK = q.sur ?? 0.4;
  for (let j = 0; j <= N; j++) {
    const z = j * S - L - F;
    const r0 = Math.max(0, Math.floor((z - 7 + L) * invC) - 1), r1 = Math.min(casillas - 1, Math.floor((z + 7 + L) * invC));
    for (let i = 0; i <= N; i++) {
      const x = i * S - L - F, k = j * W + i; let d = 99, lim = 99, sur = 0;
      const c0 = Math.max(0, Math.floor((x - 6 + L) * invC) - 1), c1 = Math.min(casillas - 1, Math.floor((x + 6 + L) * invC));
      for (let rr = r0; rr <= r1; rr++) {
        const cz = rr * casilla - L, vz = z - Math.max(cz, Math.min(cz + casilla, z));
        if (vz > 7 || vz < -7) continue;
        const rowOff = rr * casillas;
        for (let cc = c0; cc <= c1; cc++) {
          if (!grid[rowOff + cc]) continue;
          const cx = cc * casilla - L, vx = x - Math.max(cx, Math.min(cx + casilla, x));
          if (vx > 6 || vx < -6) continue;
          const e = Math.hypot(vx, vz); if (e < d) { d = e; sur = vz; }
          const t = q.bajo + (vz > 0.01 ? vz * 0.85 + Math.abs(vx) * 2.4 : e * 3.4); if (t < lim) lim = t;
        }
      }
      // el pie de la pared entra y sale: sin aristas de casilla
      if (d < 1.2) d = Math.max(0, d - 0.42 * (0.5 + 0.5 * Math.sin(x * 1.7 + q.semilla) * Math.cos(z * 1.45 - q.semilla * 0.6)) * ru);
      const t1 = a() - 0.5, t2 = a() - 0.5, t3 = a() - 0.5; D[k] = d; V[k] = sur > 0.3 && d > 0.3 ? 1 : 0;
      X[k] = x + (d > 0.01 ? t1 * 0.34 * ru : 0); Z[k] = z + (d > 0.01 ? t2 * 0.34 * ru : 0);
      const ond = Math.sin(x * 0.9 + z * 0.5 + q.semilla) * 0.5 + Math.sin(x * 0.37 - z * 0.71 + 2) * 0.5;
      H[k] = d < 0.01 ? -0.25 : Math.min(q.alto + (sur < 0 ? d : d * 0.12) * sube + ond * 0.9 * ru, lim) * (d < 0.3 ? 0.55 : 1) + t3 * 0.32 * ru * Math.min(1, d);
    }
  }
  let pBuf = new Float32Array(Math.max(1024, N * N * 9)), cBuf = new Float32Array(pBuf.length), len = 0;
  const tono = (k: number): number => { const t = Math.max(0, Math.min(1, (D[k] - 0.9) / 3.6)) * apaga; return (1 - 0.94 * t * (2 - t)) * (H[k] < 0 ? 0.42 : D[k] > 0.3 && D[k] < 0.8 ? 1.16 : 1) * (V[k] ? surK : 1); };
  const tri = (k0: number, k1: number, k2: number, k3: number, k4: number, k5: number): void => {
    if (len + 18 > pBuf.length) {
      const np = new Float32Array(pBuf.length * 2), nc = new Float32Array(np.length);
      np.set(pBuf); nc.set(cBuf); pBuf = np; cBuf = nc;
    }
    const t0 = tono(k0), t1 = tono(k1), t2 = tono(k2), t3 = tono(k3), t4 = tono(k4), t5 = tono(k5);
    pBuf[len] = X[k0]; pBuf[len + 1] = H[k0]; pBuf[len + 2] = Z[k0];
    pBuf[len + 3] = X[k1]; pBuf[len + 4] = H[k1]; pBuf[len + 5] = Z[k1];
    pBuf[len + 6] = X[k2]; pBuf[len + 7] = H[k2]; pBuf[len + 8] = Z[k2];
    pBuf[len + 9] = X[k3]; pBuf[len + 10] = H[k3]; pBuf[len + 11] = Z[k3];
    pBuf[len + 12] = X[k4]; pBuf[len + 13] = H[k4]; pBuf[len + 14] = Z[k4];
    pBuf[len + 15] = X[k5]; pBuf[len + 16] = H[k5]; pBuf[len + 17] = Z[k5];
    cBuf[len] = t0; cBuf[len + 1] = t0; cBuf[len + 2] = t0;
    cBuf[len + 3] = t1; cBuf[len + 4] = t1; cBuf[len + 5] = t1;
    cBuf[len + 6] = t2; cBuf[len + 7] = t2; cBuf[len + 8] = t2;
    cBuf[len + 9] = t3; cBuf[len + 10] = t3; cBuf[len + 11] = t3;
    cBuf[len + 12] = t4; cBuf[len + 13] = t4; cBuf[len + 14] = t4;
    cBuf[len + 15] = t5; cBuf[len + 16] = t5; cBuf[len + 17] = t5;
    len += 18;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * W + i, m = Math.min(D[k], D[k + 1], D[k + W], D[k + W + 1]), M = Math.max(D[k], D[k + 1], D[k + W], D[k + W + 1]); if (M < 0.01) continue;
    if (m > 5.2 && apaga === 1) continue; // alli ya es todo negro: lo cubre la tapa
    if ((i + j) % 2) tri(k, k + W, k + 1, k + 1, k + W, k + W + 1); else tri(k, k + W, k + W + 1, k, k + W + 1, k + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pBuf.subarray(0, len).slice(), 3));
  g.setAttribute('color', new THREE.BufferAttribute(cBuf.subarray(0, len).slice(), 3));
  return cajaUv(g, q.lado);
}
/** Normal suavizada por vertice, para que lo que se posa encima no se parta en triangulos */
export function suaves(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const k = huella(g);
  let v = suaveCache.get(k);
  if (!v) { v = suavesArr(g); suaveCache.set(k, v); }
  g.setAttribute('suave', new THREE.BufferAttribute(v.slice(), 3));
  return g;
}
function suavesArr(g: THREE.BufferGeometry): Float32Array {
  const pa = g.attributes.position.array, na = g.attributes.normal.array, cnt = g.attributes.position.count;
  const idxMap = new Int32Array(cnt), S = new Map<number, number>();
  let sx = new Float32Array(Math.max(1024, cnt)), sy = new Float32Array(sx.length), sz = new Float32Array(sx.length), uniq = 0;
  for (let i = 0, i3 = 0; i < cnt; i++, i3 += 3) {
    const k = ((Math.round(pa[i3] * 50) + 4096) * 8192 + (Math.round(pa[i3 + 1] * 50) + 4096)) * 8192 + (Math.round(pa[i3 + 2] * 50) + 4096);
    let slot = S.get(k);
    if (slot === undefined) {
      slot = uniq++;
      if (slot >= sx.length) {
        const nx = new Float32Array(sx.length * 2), ny = new Float32Array(sx.length * 2), nz = new Float32Array(sx.length * 2);
        nx.set(sx); ny.set(sy); nz.set(sz); sx = nx; sy = ny; sz = nz;
      }
      S.set(k, slot);
    }
    sx[slot] += na[i3]; sy[slot] += na[i3 + 1]; sz[slot] += na[i3 + 2];
    idxMap[i] = slot;
  }
  for (let i = 0; i < uniq; i++) {
    const l = Math.hypot(sx[i], sy[i], sz[i]);
    if (l > 0) { const il = 1 / l; sx[i] *= il; sy[i] *= il; sz[i] *= il; }
  }
  const v = new Float32Array(cnt * 3);
  for (let i = 0, i3 = 0; i < cnt; i++, i3 += 3) {
    const slot = idxMap[i];
    v[i3] = sx[slot]; v[i3 + 1] = sy[slot]; v[i3 + 2] = sz[slot];
  }
  return v;
}
/** Roca con algo posado encima (nieve, sal, ceniza): la mezcla se decide pixel a pixel, con el borde comido por el dibujo de la roca. Pide suaves() */
export function cubierta(o: Obra, roca: string, encima: string, p: THREE.MeshStandardMaterialParameters, corte: number, tinte: number): THREE.MeshStandardMaterial {
  const k = `_cub_${roca}_${encima}_${p.color ?? ''}_${p.vertexColors ? 1 : 0}_${corte}_${tinte}`;
  let m = o.esc.mats[k] as THREE.MeshStandardMaterial | undefined;
  if (m) return m;
  m = new THREE.MeshStandardMaterial({ map: o.esc.map[roca], roughness: 0.92, flatShading: true, ...p });
  m.userData.shared = true;
  const t = new THREE.Color(tinte), esc = o.esc.bioma[encima];
  m.onBeforeCompile = (sh) => {
    sh.uniforms.encima = { value: o.esc.map[encima] };
    sh.uniforms.uEscala = { value: esc };
    sh.uniforms.uCorte = { value: corte };
    sh.uniforms.uTinte = { value: t };
    sh.vertexShader = 'attribute vec3 suave; varying vec3 vSuave; varying float vArriba; varying vec3 vSitio;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSuave = normalMatrix * suave; vArriba = suave.y; vSitio = position;');
    sh.fragmentShader = 'uniform sampler2D encima; uniform float uEscala, uCorte; uniform vec3 uTinte; varying vec3 vSuave; varying float vArriba; varying vec3 vSitio;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 cae = texture2D(encima, vSitio.xz / uEscala).rgb;
        float mancha = dot(diffuseColor.rgb, vec3(0.6)) + 0.25 * sin(vSitio.x * 2.3 + vSitio.z * 1.1) * sin(vSitio.z * 1.9);
        float posa = smoothstep(uCorte, uCorte + 0.05, vArriba + (mancha - 0.3) * 0.3);
        diffuseColor.rgb = mix(diffuseColor.rgb, cae * uTinte, posa);`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(mix(normal, normalize(vSuave), posa * 0.85));');
  };
  m.customProgramCacheKey = () => 'cubierta';
  o.esc.mats[k] = m;
  return m;
}
/** Fracturas largas y sin repeticion sobre un lago helado: salen de los puntos dados y se ramifican */
export function fracturas(origen: Array<[number, number, number]>, dentro: (x: number, z: number) => boolean, semilla: number, y = 0.026): THREE.BufferGeometry {
  // `dentro` no entra en la clave: cada laguna debe usar su propia semilla
  return memoGeo(`fra${semilla}|${JSON.stringify(origen)}|${y}`, () => fracturasR(origen, dentro, semilla, y));
}
function fracturasR(origen: Array<[number, number, number]>, dentro: (x: number, z: number) => boolean, semilla: number, y = 0.026): THREE.BufferGeometry {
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
export function laminas(o: Obra, map: string, l: Array<[number, number, number, number?]>, pie = 0.4, clave?: string): THREE.Mesh | null {
  if (!l.length && (!clave || !tieneGeoFija(clave))) return null;
  const build = (): THREE.BufferGeometry => {
    const im = o.esc.map[map].image as { width: number; height: number }, gs = l.map(([x, z, w, y]) => {
      const a = Math.abs(w), h = (a * im.height) / im.width, g = new THREE.PlaneGeometry(a, h * 1.098, 1, 1), uv = g.attributes.uv; if (w < 0) for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
      g.translate(0, h * 0.549, 0); g.rotateX(-0.36); g.translate(x, y ?? 0, z + pie);
      const n = g.attributes.normal as THREE.BufferAttribute; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0.25, 0.75, 0.6); return g;
    });
    return junta(gs);
  };
  return pon(o, clave ? memoGeoFija(clave, build) : build(), new THREE.MeshLambertMaterial({ map: o.esc.map[map], alphaTest: 0.5, side: THREE.DoubleSide }));
}
let redonda: THREE.Texture | undefined;
/** Motas redondas: polvo, copos, chispas */
export function motas(o: Obra, n: number, color: number, tam: number, opacidad = 0.85, r = azar(77)): THREE.Points {
  if (!redonda) { const c = document.createElement('canvas'); c.width = c.height = 32; const k = c.getContext('2d')!, q = k.createRadialGradient(16, 16, 1, 16, 16, 15); q.addColorStop(0, '#fff'); q.addColorStop(0.45, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = q; k.fillRect(0, 0, 32, 32); redonda = new THREE.CanvasTexture(c); redonda.userData.shared = true; }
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
