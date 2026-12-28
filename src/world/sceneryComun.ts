import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rutaAsset } from '../systems/rutas';

/**
 * Escenario pintado: suelo que mezcla materiales con una mascara, matas con viento que Sela aparta,
 * arboles y arbustos de hojas recortadas, rocas, muros, casas y faroles.
 * Los recursos salen de tools/mundo/exportar.py -> assets/world/
 */
export const DIR = 'assets/world/';
export const COLOR_MAPS = ['adoquin', 'tierra', 'hierba', 'losa', 'hojarasca', 'teja', 'muro', 'madera', 'yeso', 'roca', 'piedra', 'barril', 'caja', 'farol', 'helecho', 'pino', 'hoja', 'mata'] as const;
export const NORMAL_MAPS = ['adoquin', 'tierra', 'hierba', 'losa', 'hojarasca', 'teja', 'muro', 'madera', 'roca', 'piedra', 'barril', 'caja', 'farol'] as const;
export type GroundMap = 'adoquin' | 'tierra' | 'hierba' | 'losa' | 'hojarasca' | 'sima' | SueloBioma;
/** Suelos de tools/mundo/biomas.py: van a escala real tambien en el estilo pintado */
export type SueloBioma = 'ceniza' | 'ceniza2' | 'rodajas' | 'sal' | 'salmuera' | 'agua' | 'mina' | 'mina2' | 'grava' | 'nieve16' | 'hielo' | 'losa_nieve';
export const PX_BIOMA = 0.0348;
export type SolidMat = 'muro' | 'cantera' | 'yeso' | 'madera' | 'teja' | 'hierro' | 'luz' | 'puerta';

export interface ModelEntry { v: number; i: number; o: number; t: [number, number, number]; u32: boolean }

/** Uniformes compartidos por todo lo que se mueve o se moja */
export const sceneryUniforms = {
  uTime: { value: 0 },
  uWet: { value: 0 },
  uPlayer: { value: new THREE.Vector3() },
};

/** Ruido suave repetible (32 celdas, 4 canales): una lectura sustituye a cuatro ruidos calculados por pixel */
export function noiseTexture(): THREE.DataTexture {
  const N = 256;
  const C = 32;
  const r = seeded(31);
  const v = Array.from({ length: C * C * 4 }, () => r());
  const d = new Uint8Array(N * N * 4);
  const sm = (t: number): number => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = (x / N) * C, fy = (y / N) * C;
    const i = Math.floor(fx), j = Math.floor(fy);
    const u = sm(fx - i), w = sm(fy - j);
    const at = (a: number, b: number, c: number): number => v[(((b % C) * C + (a % C)) * 4) + c];
    for (let c = 0; c < 4; c++) d[(y * N + x) * 4 + c] = 255 * ((at(i, j, c) * (1 - u) + at(i + 1, j, c) * u) * (1 - w) + (at(i, j + 1, c) * (1 - u) + at(i + 1, j + 1, c) * u) * w);
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Acumula laminas de follaje: posicion, normal suave, celda de la textura y sombreado propio */
export class CardBuilder {
  private readonly p: number[] = [];
  private readonly n: number[] = [];
  private readonly u: number[] = [];
  private readonly c: number[] = [];
  private readonly idx: number[] = [];

  /** Tira con el eje a->b->c y anchura constante; v = 0 en a */
  strip(pts: THREE.Vector3[], half: number, side: THREE.Vector3, nor: THREE.Vector3, cell: number, shade0: number, shade1: number): void {
    const k0 = this.p.length / 3;
    const cu = (cell % 2) * 0.5;
    const cv = 0.5 - Math.floor(cell / 2) * 0.5;
    pts.forEach((q, i) => {
      const v = i / (pts.length - 1);
      const s = shade0 + (shade1 - shade0) * v;
      for (const e of [-1, 1]) {
        this.p.push(q.x + side.x * half * e, q.y + side.y * half * e, q.z + side.z * half * e);
        this.n.push(nor.x, nor.y, nor.z);
        this.u.push(cu + (0.5 + e * 0.49) * 0.5, cv + (0.01 + v * 0.98) * 0.5);
        this.c.push(s, s, s);
      }
      if (i) this.idx.push(k0 + i * 2 - 2, k0 + i * 2 - 1, k0 + i * 2, k0 + i * 2, k0 + i * 2 - 1, k0 + i * 2 + 1);
    });
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.idx);
    return g;
  }
}

export function pineGeometry(seed: number): THREE.BufferGeometry {
  const r = seeded(seed);
  const b = new CardBuilder();
  const LV = 11;
  for (let i = 0; i < LV; i++) {
    const k = i / (LV - 1);
    const y = 0.85 + k * 3.9;
    const R = 1.75 * Math.pow(1 - k, 0.8) + 0.3;
    const n = Math.round(9 - k * 4);
    for (let j = 0; j < n; j++) {
      const a = ((j + r() * 0.5) / n) * Math.PI * 2 + i * 1.1;
      const L = R * (0.85 + r() * 0.3);
      const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const drop = 0.18 + L * 0.2 + r() * 0.08;
      const pts = [0.02, 0.38, 0.72, 1].map((u) => dir.clone().multiplyScalar(L * u).setY(y + 0.16 * Math.sin(u * 2.4) - drop * u * u * 1.5));
      b.strip(pts, L * 0.4 + 0.12, new THREE.Vector3(-dir.z, (r() - 0.5) * 0.35, dir.x), dir.clone().multiplyScalar(0.75).setY(0.8).normalize(), Math.floor(r() * 4), 0.32 + k * 0.25, 1.0 + k * 0.22);
    }
  }
  for (const a of [0, 1.57]) {
    b.strip([new THREE.Vector3(0, 4.35, 0), new THREE.Vector3(0, 5.55, 0)], 0.36, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), new THREE.Vector3(0, 0.8, 0.6), 1, 0.7, 1.25);
  }
  return b.build();
}

/** Copa o arbusto: racimos de hojas repartidos sobre varias esferas, orientados hacia fuera y algo hacia la camara */
export function leafGeometry(seed: number, blobs: Array<[number, number, number, number]>, perArea: number, card: number): THREE.BufferGeometry {
  const r = seeded(seed);
  const b = new CardBuilder();
  const cam = new THREE.Vector3(0, 0.7, 0.72);
  let minY = 1e9;
  let maxY = -1e9;
  for (const [, y, , R] of blobs) { minY = Math.min(minY, y - R); maxY = Math.max(maxY, y + R); }
  for (const [x, y, z, R] of blobs) {
    const n = Math.round(perArea * R * R);
    for (let i = 0; i < n; i++) {
      const h = 1 - (2 * (i + 0.5)) / n;
      const a = i * 2.39996 + r() * 0.5;
      const o = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - h * h), h, Math.sin(a) * Math.sqrt(1 - h * h));
      if (o.dot(cam) < -0.35) continue;
      const c = new THREE.Vector3(x, y, z).addScaledVector(o, R * (0.72 + r() * 0.25));
      if (c.y < 0.12) c.y = 0.12;
      const f = o.clone().addScaledVector(cam, 0.75).normalize();
      const roll = (r() - 0.5) * 1.5;
      const right = new THREE.Vector3(0, 1, 0).cross(f).normalize().applyAxisAngle(f, roll);
      const up = f.clone().cross(right);
      const s = card * (0.8 + r() * 0.45);
      const k = 0.42 + 0.68 * THREE.MathUtils.clamp((c.y - minY) / (maxY - minY) + (o.y - 0.2) * 0.22, 0, 1.1);
      b.strip([c.clone().addScaledVector(up, -s / 2), c.clone().addScaledVector(up, s / 2)], s / 2, right, o.clone().addScaledVector(cam, 0.35).normalize(), Math.floor(r() * 4), k * 0.86, k * 1.1);
    }
  }
  return b.build();
}

export interface GroundSpec {
  base: GroundMap;
  mid: GroundMap;
  path: GroundMap;
  /** repeticiones por metro de cada capa */
  scale: [number, number, number];
  size?: number;
  /** lado en metros de los pannos de losas: cada uno gira y desplaza la textura para que no se repita */
  paneles?: number;
  /** la capa intermedia entra solo por la mascara, sin mirar lo clara que es la base (hielo sobre nieve, agua sobre sal); valor = su rugosidad */
  firme?: number;
  tint?: number;
  glow?: number;
  rough?: number;
  paint: (m: MaskPainter) => void;
}

export const MASK = 512;
/** Pinta la mascara del suelo en metros: rojo = camino, verde = capa intermedia, azul = sombra de contacto */
export class MaskPainter {
  readonly canvas = document.createElement('canvas');
  private readonly g: CanvasRenderingContext2D;
  constructor(readonly size: number) {
    this.canvas.width = this.canvas.height = MASK;
    this.g = this.canvas.getContext('2d', { willReadFrequently: true })!;
    this.g.fillStyle = '#000';
    this.g.fillRect(0, 0, MASK, MASK);
    this.g.globalCompositeOperation = 'lighten';
    this.g.scale(MASK / size, MASK / size);
    this.g.translate(size / 2, size / 2);
  }
  private blob(x: number, z: number, r: number, soft: number, rgb: string, k = 1): void {
    const q = this.g.createRadialGradient(x, z, Math.max(0, r - soft), x, z, r + soft);
    q.addColorStop(0, `rgba(${rgb},${k})`);
    q.addColorStop(1, `rgba(${rgb},0)`);
    this.g.fillStyle = q;
    this.g.fillRect(x - r - soft, z - r - soft, (r + soft) * 2, (r + soft) * 2);
  }
  /** Camino por puntos, con anchura en metros */
  road(pts: Array<[number, number]>, width: number, dirt = 1.5): void {
    for (const [w, col] of [[width + dirt * 2, '#003000'], [width + dirt, '#008000'], [width + dirt * 0.35, '#00ff00'], [width, '#700000'], [width - 0.5, '#ff0000']] as Array<[number, string]>) {
      this.g.lineCap = this.g.lineJoin = 'round';
      this.g.strokeStyle = col;
      this.g.lineWidth = w;
      this.g.beginPath();
      pts.forEach(([x, z], i) => (i ? this.g.lineTo(x, z) : this.g.moveTo(x, z)));
      this.g.stroke();
    }
  }
  rect(x0: number, z0: number, x1: number, z1: number, dirt = 1.5): void {
    for (const [e, col] of [[dirt, '#003000'], [dirt * 0.5, '#008000'], [0.2, '#00ff00'], [0, '#700000'], [-0.25, '#ff0000']] as Array<[number, string]>) {
      this.g.fillStyle = col;
      this.g.fillRect(x0 - e, z0 - e, x1 - x0 + e * 2, z1 - z0 + e * 2);
    }
  }
  disc(x: number, z: number, r: number, dirt = 1.5): void {
    this.blob(x, z, r + dirt * 0.5, dirt, '0,255,0');
    this.blob(x, z, r, 0.25, '255,0,0');
  }
  dirt(x: number, z: number, r: number, k = 1): void {
    this.blob(x, z, r * 0.6, r * 0.6, '0,255,0', k);
  }
  shade(x: number, z: number, r: number, k = 1): void {
    this.blob(x, z, r * 0.55, r * 0.6, '0,0,255', k);
  }
  read(): (x: number, z: number) => [number, number, number] {
    const d = this.g.getImageData(0, 0, MASK, MASK).data;
    return (x, z) => {
      const i = Math.max(0, Math.min(MASK - 1, Math.round((x / this.size + 0.5) * MASK)));
      const j = Math.max(0, Math.min(MASK - 1, Math.round((z / this.size + 0.5) * MASK)));
      const k = (j * MASK + i) * 4;
      return [d[k] / 255, d[k + 1] / 255, d[k + 2] / 255];
    };
  }
}

/** Estilo de pixel art del mundo (tools/mundo/pieles.py). px = metros por pixel; tam = lado de cada textura; sprites = arboles de una pieza: ancho, alto y cuanto baja del pie, en metros */
export interface Piel { id: string; px: number; tam: Record<string, number>; sprites: Record<string, [number, number, number]> | null }

export function disposeMaterial(m: THREE.Material): void {
  if (m.userData?.shared) return;
  const anyM = m as unknown as Record<string, unknown>;
  for (const k of ['map', 'normalMap', 'emissiveMap', 'alphaMap', 'roughnessMap', 'metalnessMap']) {
    const t = anyM[k] as THREE.Texture | null | undefined;
    if (t && !t.userData?.shared) t.dispose();
  }
  const u = (m as THREE.ShaderMaterial).uniforms;
  if (u) {
    for (const v of Object.values(u)) {
      const val = v?.value as THREE.Texture | null | undefined;
      if (val && (val as THREE.Texture).isTexture && !val.userData?.shared) val.dispose();
    }
  }
  m.dispose();
}

/** Libera geometrias, materiales y texturas propias de un subarbol sin tocar recursos marcados con userData.shared */
export function disposeObject(root: THREE.Object3D): void {
  const mats = new Set<THREE.Material>();
  const geos = new Set<THREE.BufferGeometry>();
  root.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) {
      if (o.geometry && !o.geometry.userData?.shared) geos.add(o.geometry);
      o.dispose();
    } else if ((o as THREE.Mesh).geometry) {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry;
      if (!g.userData?.shared) geos.add(g);
    }
    const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) {
      for (const m of mat) if (m) mats.add(m);
    } else if (mat) {
      mats.add(mat);
    }
    const tex = o.userData?.tex as THREE.Texture | undefined;
    if (tex && !tex.userData?.shared) tex.dispose();
  });
  const extra = root.userData?.extraMats as THREE.Material[] | undefined;
  if (extra) for (const m of extra) mats.add(m);
  for (const g of geos) g.dispose();
  for (const m of mats) disposeMaterial(m);
}

/** Libera solo lo que pertenece a la zona; lo compartido (userData.shared) se reutiliza */
export function disposeZoneGroup(group: THREE.Group): void {
  disposeObject(group);
}

let plana: THREE.DataTexture | undefined;
/** normal lisa para los estilos que llevan el relieve dibujado */
export function planaNormal(): THREE.DataTexture {
  if (!plana) { plana = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); plana.wrapS = plana.wrapT = THREE.RepeatWrapping; plana.needsUpdate = true; plana.userData.shared = true; }
  return plana;
}

let ringTex: THREE.CanvasTexture | undefined;
/** Circulo de aviso: borde nitido, runas y relleno tenue. Sustituye a los anillos de color plano */
export function warningTexture(): THREE.CanvasTexture {
  if (ringTex) return ringTex;
  const N = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d')!;
  const c = N / 2;
  const f = g.createRadialGradient(c, c, 0, c, c, c);
  for (const [k, a] of [[0, 0.04], [0.55, 0.1], [0.86, 0.34], [0.95, 0.6], [1, 0]]) f.addColorStop(k, `rgba(255,255,255,${a})`);
  g.fillStyle = f;
  g.fillRect(0, 0, N, N);
  g.strokeStyle = '#fff';
  for (const [r, w] of [[0.955, 7], [0.8, 3]]) {
    g.lineWidth = w;
    g.beginPath();
    g.arc(c, c, c * r, 0, 7);
    g.stroke();
  }
  g.lineWidth = 4;
  for (let i = 0; i < 24; i++) {
    g.save();
    g.translate(c, c);
    g.rotate((i / 24) * Math.PI * 2);
    g.translate(0, -c * 0.878);
    g.beginPath();
    if (i % 3 === 0) { g.moveTo(0, -13); g.lineTo(8, 0); g.lineTo(0, 13); g.lineTo(-8, 0); g.closePath(); }
    else if (i % 3 === 1) { g.moveTo(-7, 9); g.lineTo(0, -9); g.lineTo(7, 9); }
    else { g.moveTo(-6, -8); g.lineTo(6, 8); g.moveTo(0, -10); g.lineTo(0, 10); }
    g.stroke();
    g.restore();
  }
  ringTex = new THREE.CanvasTexture(cv);
  ringTex.colorSpace = THREE.SRGBColorSpace;
  ringTex.anisotropy = 4;
  ringTex.userData.shared = true;
  return ringTex;
}

/** Contraluz: aclara el borde superior del dibujo para separar a los personajes del suelo */
export function addRimLight<T extends THREE.Material>(mat: T, texel = 0.005, color = 0xffe2b4, power = 0.42): T {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = { value: new THREE.Color(color).multiplyScalar(power) };
    sh.uniforms.uTexel = { value: texel };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim; uniform float uTexel;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef USE_MAP
          float vacio = 3.0 - texture2D(map, vMapUv + vec2(0.0, uTexel)).a - texture2D(map, vMapUv + vec2(uTexel, uTexel)).a - texture2D(map, vMapUv + vec2(uTexel, 0.0)).a;
          totalEmissiveRadiance += uRim * clamp(vacio, 0.0, 1.0) * (0.35 + diffuseColor.rgb);
        #endif`);
  };
  mat.customProgramCacheKey = () => 'contraluz';
  return mat;
}
