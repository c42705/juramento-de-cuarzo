import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rutaAsset } from '../systems/rutas';

/**
 * Escenario pintado: suelo que mezcla materiales con una mascara, matas con viento que Sela aparta,
 * arboles y arbustos de hojas recortadas, rocas, muros, casas y faroles.
 * Los recursos salen de tools/mundo/exportar.py -> assets/world/
 */
const DIR = 'assets/world/';
const COLOR_MAPS = ['adoquin', 'tierra', 'hierba', 'losa', 'hojarasca', 'teja', 'muro', 'madera', 'yeso', 'roca', 'piedra', 'barril', 'caja', 'farol', 'helecho', 'pino', 'hoja', 'mata'] as const;
const NORMAL_MAPS = ['adoquin', 'tierra', 'hierba', 'losa', 'hojarasca', 'teja', 'muro', 'madera', 'roca', 'piedra', 'barril', 'caja', 'farol'] as const;
export type GroundMap = 'adoquin' | 'tierra' | 'hierba' | 'losa' | 'hojarasca' | 'sima' | SueloBioma;
/** Suelos de tools/mundo/biomas.py: van a escala real tambien en el estilo pintado */
export type SueloBioma = 'ceniza' | 'ceniza2' | 'rodajas' | 'sal' | 'salmuera' | 'agua' | 'mina' | 'mina2' | 'grava' | 'nieve16' | 'hielo' | 'losa_nieve';
const PX_BIOMA = 0.0348;
type SolidMat = 'muro' | 'cantera' | 'yeso' | 'madera' | 'teja' | 'hierro' | 'luz' | 'puerta';

interface ModelEntry { v: number; i: number; o: number; t: [number, number, number]; u32: boolean }

/** Uniformes compartidos por todo lo que se mueve o se moja */
export const sceneryUniforms = {
  uTime: { value: 0 },
  uWet: { value: 0 },
  uPlayer: { value: new THREE.Vector3() },
};

/** Ruido suave repetible (32 celdas, 4 canales): una lectura sustituye a cuatro ruidos calculados por pixel */
function noiseTexture(): THREE.DataTexture {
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

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Acumula laminas de follaje: posicion, normal suave, celda de la textura y sombreado propio */
class CardBuilder {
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

function pineGeometry(seed: number): THREE.BufferGeometry {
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
function leafGeometry(seed: number, blobs: Array<[number, number, number, number]>, perArea: number, card: number): THREE.BufferGeometry {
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

const MASK = 512;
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

export class Scenery {
  piel?: Piel;
  readonly map: Record<string, THREE.Texture> = {};
  readonly nor: Record<string, THREE.Texture> = {};
  readonly models: Record<string, THREE.BufferGeometry> = {};
  readonly mats: Record<string, THREE.Material> = {};
  readonly geos: Record<string, THREE.BufferGeometry> = {};
  readonly noise = noiseTexture();
  /** metros que ocupa el ancho de cada textura de bioma */
  readonly bioma: Record<string, number> = {};

  static async load(sima: THREE.Texture, bark: THREE.Texture, aniso: number, piel?: string): Promise<Scenery> {
    const s = new Scenery();
    if (piel) s.piel = { id: piel, ...((await fetch(rutaAsset(`${DIR}pieles/pieles.json`)).then((r) => r.json())) as Record<string, Omit<Piel, 'id'>>)[piel] };
    const pp = s.piel, dir = pp ? `${DIR}pieles/${pp.id}/` : DIR, ext = pp ? 'png' : 'webp';
    const L = new THREE.TextureLoader();
    const tex = async (n: string, srgb: boolean): Promise<THREE.Texture> => {
      const t = await L.loadAsync(rutaAsset(`${dir}${n}.${ext}`));
      if (pp) t.magFilter = THREE.NearestFilter;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = aniso;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const [, , ind, bin] = await Promise.all([
      Promise.all((pp?.sprites ? COLOR_MAPS.filter((n) => n !== 'pino' && n !== 'hoja') : COLOR_MAPS).map(async (n) => (s.map[n] = await tex(n, true)))),
      Promise.all((pp?.sprites ? [] : NORMAL_MAPS).map(async (n) => (s.nor[n] = await tex(`${n}_n`, false)))),
      fetch(rutaAsset(`${DIR}modelos.json`)).then((r) => r.json() as Promise<Record<string, ModelEntry>>),
      fetch(rutaAsset(`${DIR}modelos.bin`)).then((r) => r.arrayBuffer()),
    ]);
    for (const n of ['roca', 'piedra', 'barril', 'caja', 'farol', 'helecho']) {
      s.map[n].flipY = false;
      s.map[n].needsUpdate = true;
      if (s.nor[n]) { s.nor[n].flipY = false; s.nor[n].needsUpdate = true; }
    }
    if (pp?.sprites) await Promise.all(Object.keys(pp.sprites).map(async (n) => (s.map[n] = await tex(n, true))));
    for (const n of ['interior', 'interior_luz']) {
      const t = (s.map[n] = await L.loadAsync(rutaAsset(`${DIR}${n}.png`)));
      t.magFilter = THREE.NearestFilter;
      t.anisotropy = aniso;
      t.colorSpace = THREE.SRGBColorSpace;
    }
    const tb = (await fetch(rutaAsset(`${DIR}biomas/biomas.json`)).then((r) => r.json())) as Record<string, [number, number]>;
    await Promise.all(Object.keys(tb).map(async (n) => {
      const t = (s.map[n] = await L.loadAsync(rutaAsset(`${DIR}biomas/${pp?.id ?? 'a'}/${n}.png`)));
      if (pp) { t.magFilter = THREE.NearestFilter; pp.tam[n] = (t.image as { width: number }).width; }
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = aniso;
      t.colorSpace = THREE.SRGBColorSpace;
      s.bioma[n] = tb[n][0] * PX_BIOMA;
    }));
    if (pp) { sima = await tex('sima', true); bark = await tex('corteza', true); }
    s.map.sima = sima.clone();
    s.map.sima.wrapS = s.map.sima.wrapT = THREE.RepeatWrapping;
    s.map.sima.anisotropy = aniso;
    s.map.corteza = bark.clone();
    s.map.corteza.wrapS = s.map.corteza.wrapT = THREE.RepeatWrapping;
    s.map.corteza.repeat.set(2, 3);
    for (const [n, e] of Object.entries(ind)) {
      const g = new THREE.BufferGeometry();
      let o = e.o;
      const cut = (len: number): number => { const a = o; o += len + ((4 - (len % 4)) % 4); return a; };
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bin, cut(e.v * 12), e.v * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bin, cut(e.v * 3), e.v * 3), 3, true));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bin, cut(e.v * 8), e.v * 2), 2));
      g.setIndex(new THREE.BufferAttribute(e.u32 ? new Uint32Array(bin, cut(e.i * 4), e.i) : new Uint16Array(bin, cut(e.i * 2), e.i), 1));
      s.models[n] = g;
    }
    s.build();
    // Marca los recursos persistentes de Scenery para que disposeObject nunca los libere al cambiar de zona
    s.noise.userData.shared = true;
    for (const t of Object.values(s.map)) t.userData.shared = true;
    for (const t of Object.values(s.nor)) t.userData.shared = true;
    for (const g of Object.values(s.models)) g.userData.shared = true;
    for (const g of Object.values(s.geos)) g.userData.shared = true;
    for (const m of Object.values(s.mats)) m.userData.shared = true;
    return s;
  }

  private build(): void {
    const std = (map: string, o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({ map: this.map[map], normalMap: this.nor[map] ?? null, roughness: 0.9, ...o });
    this.mats.roca = std('roca');
    this.mats.piedra = std('piedra');
    this.mats.barril = std('barril', { roughness: 0.8 });
    this.mats.caja = std('caja', { roughness: 0.85 });
    this.mats.farol = std('farol', { roughness: 0.55, metalness: 0.35, color: 0xd8d0c8 });
    this.mats.helecho = this.foliage('helecho', 0.02, 0, THREE.DoubleSide, false);
    this.mats.muro = std('muro');
    this.mats.yeso = std('yeso', { roughness: 0.95 });
    this.mats.cantera = std('yeso', { roughness: 0.88, color: 0x98a8c0 }); // piedra labrada: zocalos, columnas y cornisas
    this.mats.interior = this.interiorMat();
    this.mats.madera = std('madera');
    this.mats.teja = std('teja', { roughness: 0.85 });
    this.mats.hierro = new THREE.MeshStandardMaterial({ color: 0x2c2a2c, roughness: 0.55, metalness: 0.4 });
    this.mats.puerta = std('madera', { color: 0x9a7a62 });
    this.mats.luz = new THREE.MeshStandardMaterial({ color: 0xffb45a, emissive: 0xffa040, emissiveIntensity: 1.7, roughness: 0.4 });
    this.mats.corteza = new THREE.MeshStandardMaterial({ map: this.map.corteza, roughness: 0.95 });
    if (this.piel?.sprites) {
      // arboles de una pieza: lamina de cara a la camara, un poco echada hacia atras, con luz pareja
      for (const [n, [w, h, pie]] of Object.entries(this.piel.sprites)) {
        const g = new THREE.PlaneGeometry(w, h * 1.098, 1, 6); // 1,098: lo que encoge al verse a 45 grados
        g.translate(0, h * 0.549, 0);
        g.rotateX(-0.36);
        g.translate(0, 0, pie / 0.7071);
        const q = g.attributes.normal as THREE.BufferAttribute;
        for (let i = 0; i < q.count; i++) q.setXYZ(i, 0.25, 0.75, 0.6);
        this.geos[n] = g;
        this.mats[n] = this.foliage(n, n.startsWith('arbusto') ? 0.012 : 0.006, 0.5, THREE.DoubleSide, false);
      }
    } else {
    this.mats.pino = this.foliage('pino', 0.035, 0.4, THREE.DoubleSide, true);
    this.mats.hoja = this.foliage('hoja', 0.03, 0.42, THREE.DoubleSide, true);
    for (let i = 0; i < 3; i++) this.geos[`pino${i}`] = pineGeometry(11 + i * 7);
    this.geos.arbusto0 = leafGeometry(3, [[0, 0.42, 0, 0.72], [0.62, 0.3, 0.2, 0.5], [-0.58, 0.3, -0.1, 0.52]], 46, 0.72);
    this.geos.arbusto1 = leafGeometry(8, [[0, 0.5, 0, 0.8], [0.5, 0.28, 0.4, 0.46]], 44, 0.76);
    this.geos.arbol0 = leafGeometry(5, [[0, 4.3, 0, 1.35], [1.15, 3.6, 0.3, 1.0], [-1.1, 3.7, 0.1, 1.05], [0.2, 3.4, 0.95, 0.95], [0.1, 3.8, -0.9, 0.9]], 26, 1.05);
    this.geos.arbol1 = leafGeometry(6, [[0.2, 4.0, 0, 1.4], [-1.2, 3.3, 0.4, 0.95], [1.2, 3.2, -0.1, 0.95], [-0.2, 3.1, 0.9, 0.9]], 26, 1.05);
    }
    const trunk = (h: number, r0: number, r1: number): THREE.BufferGeometry => {
      const g = new THREE.CylinderGeometry(r1, r0, h, 9, 4);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const v = p.getY(i) / h + 0.5;
        const a = Math.atan2(p.getZ(i), p.getX(i));
        const k = 1 + Math.pow(1 - v, 5) * (0.75 + 0.45 * Math.cos(a * 5)); // raices
        p.setXYZ(i, p.getX(i) * k + Math.sin(v * 2.6) * 0.07, p.getY(i) + h / 2, p.getZ(i) * k);
      }
      g.computeVertexNormals();
      return g;
    };
    this.geos.troncoPino = trunk(4.4, 0.24, 0.05);
    const limb = (x: number, z: number, a: number): THREE.BufferGeometry => {
      const g = new THREE.CylinderGeometry(0.06, 0.13, 1.7, 6);
      g.translate(0, 0.85, 0);
      g.rotateZ(a);
      g.rotateY(Math.atan2(-z, x));
      g.translate(0, 2.1, 0);
      return g;
    };
    this.geos.troncoArbol = mergeGeometries([trunk(3.6, 0.32, 0.14), limb(1, 0.2, -0.85), limb(-1, 0.1, -0.9), limb(0.1, 1, -0.7)])!;
  }

  /** Laminas de interior: lo pintado en interior_luz brilla con el color del vertice y titila */
  private interiorMat(): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ map: this.map.interior, emissiveMap: this.map.interior_luz, emissive: 0xffffff, emissiveIntensity: 1.5, alphaTest: 0.5, roughness: 0.92, vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = sceneryUniforms.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying float vTit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTit = 0.86 + 0.1 * sin(uTime * 7.0 + position.x * 2.3 + position.z) + 0.06 * sin(uTime * 17.0 + position.x * 5.1);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb * vTit;');
    };
    m.customProgramCacheKey = () => 'interior';
    return m;
  }

  /** Lamina recortada con viento; la normal viene de la forma del arbol, no de la lamina */
  private foliage(map: string, sway: number, cut: number, side: THREE.Side, colors: boolean): THREE.MeshLambertMaterial {
    const m = new THREE.MeshLambertMaterial({ map: this.map[map], alphaTest: cut, side, vertexColors: colors });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = sceneryUniforms.uTime;
      sh.uniforms.uPlayer = sceneryUniforms.uPlayer;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vWP;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float sw = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5;
          #else
            float sw = 0.0;
          #endif
          float amp = ${sway.toFixed(3)} * position.y;
          transformed.x += amp * (sin(uTime * 1.3 + sw) + 0.5 * sin(uTime * 3.1 + position.z * 2.0 + sw));
          transformed.z += amp * 0.5 * cos(uTime * 1.7 + position.x * 2.0 + sw);
          #ifdef USE_INSTANCING
            vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          #else
            vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
          #endif`);
      // el follaje que tapa a Sela se abre en una trama de puntos
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uPlayer; varying vec3 vWP;')
        .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
          vec3 toP = uPlayer + vec3(0.0, 1.0, 0.0) - cameraPosition; float lp = length(toP); toP /= lp;
          float al = dot(vWP - cameraPosition, toP); float off = length(vWP - cameraPosition - toP * al);
          float open = (1.0 - smoothstep(1.0, 2.3, off)) * (1.0 - smoothstep(lp - 1.3, lp - 0.6, al));
          vec2 dp = mod(floor(gl_FragCoord.xy), 4.0); float th = mod(dp.x * 5.0 + dp.y * 7.0 + dp.x * dp.y * 3.0, 16.0) / 16.0;
          if (open * 0.86 > th) discard;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    m.customProgramCacheKey = () => `fol${sway}${colors}`;
    return m;
  }

  /** Prisma hexagonal con punta tallada; agrupado crece desde el suelo, suelto flota */
  crystalGeometry(cluster: boolean, seed: number): THREE.BufferGeometry {
    const r = seeded(seed + 500);
    const prism = (rad: number, h: number, y0: number): THREE.BufferGeometry => {
      const P: number[] = [];
      const C: number[] = [];
      const ring = (y: number, k: number): number[][] => Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.2;
        return [Math.cos(a) * rad * k * (i % 2 ? 1 : 0.86), y, Math.sin(a) * rad * k];
      });
      const lv: number[][][] = cluster ? [ring(y0, 0.9), ring(y0 + h * 0.72, 1), ring(y0 + h, 0.02)] : [ring(-h / 2, 0.02), ring(-h * 0.2, 1), ring(h * 0.2, 0.96), ring(h / 2, 0.02)];
      const tilt = (r() - 0.5) * rad * 0.8;
      lv[lv.length - 1].forEach((v) => (v[0] += tilt));
      for (let l = 0; l + 1 < lv.length; l++) for (let i = 0; i < 6; i++) {
        const a = lv[l][i], b = lv[l][(i + 1) % 6], c = lv[l + 1][i], d = lv[l + 1][(i + 1) % 6];
        const f = 0.62 + r() * 0.6; // cada faceta con su tono
        for (const v of [a, c, b, b, c, d]) {
          P.push(...v);
          const t = f * (cluster ? 0.4 + 0.75 * Math.max(0, (v[1] - y0) / h) : 0.75 + 0.45 * (v[1] / h + 0.5));
          C.push(t, t, t);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      g.computeVertexNormals();
      return g;
    };
    if (!cluster) return prism(0.44, 2.3, 0);
    const l = [prism(0.36, 2.1, -0.25)];
    const n = 5 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + r() * 0.6;
      const g = prism(0.13 + r() * 0.14, 0.75 + r() * 0.95, -0.2);
      g.rotateZ(-0.3 - r() * 0.45);
      g.rotateY(-a);
      g.translate(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
      l.push(g);
    }
    return mergeGeometries(l)!;
  }
  private readonly crystals = new Map<number, THREE.Material>();
  crystalMaterial(color: number): THREE.Material {
    let m = this.crystals.get(color);
    if (m) return m;
    const c = new THREE.Color(color);
    const mat = new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color(0xffffff), 0.12), emissive: c, emissiveIntensity: 0.62, vertexColors: true, roughness: 0.14, metalness: 0.05 });
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `
        float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0);
        totalEmissiveRadiance *= vColor.rgb * vColor.rgb * (0.65 + 1.5 * rim); totalEmissiveRadiance += vec3(0.75) * rim * rim * vColor.r;`);
    };
    mat.customProgramCacheKey = () => 'cristal';
    mat.userData.shared = true;
    this.crystals.set(color, (m = mat));
    return m;
  }

  begin(group: THREE.Group): Deco {
    return new Deco(this, group);
  }
}

const UP = new THREE.Vector3(0, 1, 0);

/** Decorado de una zona: se declara con llamadas sueltas y al final se agrupa en pocas mallas */
export class Deco {
  private readonly inst = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material; m: THREE.Matrix4[]; c: THREE.Color[]; shadow: boolean }>();
  private readonly solids = new Map<SolidMat, THREE.BufferGeometry[]>();
  private readonly blocked: Array<[number, number, number]> = [];
  private mask?: MaskPainter;
  private spec?: GroundSpec;
  private readonly rnd = seeded(77);
  private readonly tmp = new THREE.Object3D();

  constructor(private readonly s: Scenery, private readonly group: THREE.Group) {}

  private put(key: string, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, scale: number | [number, number, number], ry: number, tint?: THREE.Color, shadow = true): void {
    let e = this.inst.get(key);
    if (!e) this.inst.set(key, (e = { geo, mat, m: [], c: [], shadow }));
    this.tmp.position.set(x, y, z);
    this.tmp.rotation.set(0, ry, 0);
    if (Array.isArray(scale)) this.tmp.scale.set(...scale);
    else this.tmp.scale.setScalar(scale);
    this.tmp.updateMatrix();
    e.m.push(this.tmp.matrix.clone());
    e.c.push(tint ?? new THREE.Color(1, 1, 1));
  }
  private tint(v = 0.14): THREE.Color {
    const k = 1 - v + this.rnd() * v * 2;
    return new THREE.Color(k * (0.95 + this.rnd() * 0.14), k, k * (0.9 + this.rnd() * 0.1));
  }
  /** Reserva un circulo: sombra de contacto y sin hierba dentro */
  private stand(x: number, z: number, r: number, shade = 1.7): void {
    this.blocked.push([x, z, r]);
    this.mask?.shade(x, z, r * shade);
  }

  ground(spec: GroundSpec): void {
    this.spec = spec;
    this.mask = new MaskPainter(spec.size ?? 60);
    spec.paint(this.mask);
  }

  private lamina(n: string, x: number, z: number, k: number, t: THREE.Color): void {
    this.put(n, this.s.geos[n], this.s.mats[n], x, 0, z, [this.rnd() < 0.5 ? k : -k, k, k], 0, t);
  }
  pine(x: number, z: number, k = 1): void {
    const v = Math.floor(this.rnd() * 3);
    const ry = (this.rnd() - 0.5) * 6;
    const t = this.tint();
    if (this.s.piel?.sprites) this.lamina(`pino${v}`, x, z, k, t);
    else this.put(`pino${v}`, this.s.geos[`pino${v}`], this.s.mats.pino, x, 0, z, k, ry, t);
    if (!this.s.piel?.sprites) this.put('troncoPino', this.s.geos.troncoPino, this.s.mats.corteza, x, -0.03, z, k, ry);
    this.stand(x, z, 0.75 * k, 2.6);
    this.mask?.dirt(x, z, 1.9 * k, 0.75);
  }
  tree(x: number, z: number, k = 1): void {
    const v = Math.floor(this.rnd() * 2);
    if (this.s.piel?.sprites) this.lamina(`arbol${v}`, x, z, k, this.tint());
    else this.put(`arbol${v}`, this.s.geos[`arbol${v}`], this.s.mats.hoja, x, 0, z, k, (this.rnd() - 0.5) * 0.9, this.tint());
    if (!this.s.piel?.sprites) this.put('troncoArbol', this.s.geos.troncoArbol, this.s.mats.corteza, x, -0.03, z, k, this.rnd() * 6);
    this.stand(x, z, 0.7 * k, 2.6);
    this.mask?.dirt(x, z, 1.7 * k, 0.7);
  }
  bush(x: number, z: number, k = 1): void {
    const v = Math.floor(this.rnd() * 2);
    if (this.s.piel?.sprites) this.lamina(`arbusto${v}`, x, z, k * 1.1, this.tint(0.1));
    else this.put(`arbusto${v}`, this.s.geos[`arbusto${v}`], this.s.mats.hoja, x, 0, z, k * 1.12, (this.rnd() - 0.5) * 0.9, this.tint(0.18));
    this.stand(x, z, 0.8 * k, 1.8);
    if (this.rnd() < 0.7) this.fern(x + (this.rnd() < 0.5 ? -1 : 1) * 1.15 * k, z + 0.35 + this.rnd() * 0.4, 0.9);
  }
  fern(x: number, z: number, k = 1): void {
    const v = Math.floor(this.rnd() * 4);
    this.put(`helecho${v}`, this.s.models[`helecho${v}`], this.s.mats.helecho, x, 0, z, k * (v > 1 ? 1.5 : 1.05), this.rnd() * 6, new THREE.Color(1.25, 1.2, 1.0), false);
    this.mask?.shade(x, z, 0.6 * k, 0.6);
  }
  boulder(x: number, z: number, k = 1, tint = 0xffffff): void {
    const v = Math.floor(this.rnd() * 3);
    this.put(`roca${v}`, this.s.models[`roca${v}`], this.s.mats.roca, x, -0.14, z, k * [1.05, 0.95, 0.95][v], this.rnd() * 6, new THREE.Color(tint));
    this.stand(x, z, 0.95 * k, 1.8);
    const n = 1 + Math.floor(this.rnd() * 2);
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * 6.28;
      this.stone(x + Math.cos(a) * 1.45 * k, z + Math.sin(a) * 1.35 * k, 0.3 + this.rnd() * 0.28, tint);
    }
  }
  stone(x: number, z: number, k = 0.3, tint = 0xffffff): void {
    const v = Math.floor(this.rnd() * 4);
    this.put(`piedra${v}`, this.s.models[`piedra${v}`], this.s.mats.piedra, x, -0.05 * k, z, k, this.rnd() * 6, new THREE.Color(tint), false);
    this.stand(x, z, 0.5 * k, 2);
  }
  barrel(x: number, z: number, k = 1.35): void {
    this.put('barril', this.s.models.barril, this.s.mats.barril, x, 0, z, k, this.rnd() * 6);
    this.stand(x, z, 0.4 * k, 1.9);
  }
  crate(x: number, z: number, ry = 0, y = 0, k = 1.5): void {
    this.put('caja', this.s.models.caja, this.s.mats.caja, x, y, z, [k * 1.35, k * 1.1, k * 0.72], ry + Math.PI / 2);
    if (!y) this.stand(x, z, 0.5 * k, 1.9);
  }

  /** Bloque con textura a escala real; m coloca el bloque en el mundo */
  private solid(mat: SolidMat, g: THREE.BufferGeometry, m: THREE.Matrix4, uvScale = 0.4, grain: 'y' | 'x' = 'y'): void {
    const q = g.index ? g.toNonIndexed() : g;
    q.computeVertexNormals();
    const p = q.attributes.position;
    const n = q.attributes.normal;
    const uv = new Float32Array(p.count * 2);
    const off = this.rnd() * 5, piel = this.s.piel, lado = piel?.tam[mat === 'puerta' ? 'madera' : mat === 'cantera' ? 'yeso' : mat];
    if (piel && lado) uvScale = 1 / (lado * piel.px);
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i));
      const ay = Math.abs(n.getY(i));
      const az = Math.abs(n.getZ(i));
      let u = p.getX(i);
      let v = p.getY(i);
      if (ay > ax && ay > az) v = p.getZ(i);
      else if (ax > az) u = p.getZ(i);
      if (grain === 'x') [u, v] = [v, u];
      uv[i * 2] = u * uvScale + off;
      uv[i * 2 + 1] = v * uvScale + off * 0.37;
    }
    q.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    q.applyMatrix4(m);
    const l = this.solids.get(mat) ?? [];
    l.push(q);
    this.solids.set(mat, l);
  }
  private box(mat: SolidMat, M: THREE.Matrix4, w: number, h: number, d: number, x: number, y: number, z: number, rz = 0, ry = 0, rx = 0, uvs = 0.4): void {
    const L = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    this.solid(mat, new THREE.BoxGeometry(w, h, d), M.clone().multiply(L), uvs, mat === 'madera' && w > h ? 'x' : 'y');
  }
  private at(x: number, z: number, ry = 0): THREE.Matrix4 {
    return new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(1, 1, 1));
  }

  /** Bloque suelto con la textura del decorado, centrado en (x, y, z) */
  bloque(mat: SolidMat, w: number, h: number, d: number, x: number, y: number, z: number, rz = 0, ry = 0): void {
    this.box(mat, new THREE.Matrix4(), w, h, d, x, y, z, rz, ry);
  }
  /** Fuste o tambor vertical con la base en y */
  cilindro(mat: SolidMat, abajo: number, arriba: number, h: number, x: number, y: number, z: number, lados = 10): void {
    this.solid(mat, new THREE.CylinderGeometry(arriba, abajo, h, lados), new THREE.Matrix4().makeTranslation(x, y + h / 2, z));
  }
  get laminas(): THREE.Material {
    return this.s.mats.interior;
  }
  sombra(x: number, z: number, r: number): void {
    this.stand(x, z, r);
  }
  /** Pieza que se mueve o se rompe: lo que construya f, alrededor del origen, va en un grupo propio */
  pieza(x: number, z: number, f: (d: Deco) => void): THREE.Group {
    const g = new THREE.Group(), d = new Deco(this.s, g);
    f(d);
    d.finish();
    g.position.set(x, 0, z);
    this.group.add(g);
    return g;
  }

  /** Muro bajo de piedra con remates irregulares y pilares en los extremos */
  wall(x: number, z: number, len: number, ry = 0): void {
    const M = this.at(x, z, ry);
    this.box('muro', M, len, 0.72, 0.5, 0, 0.36, 0, 0, 0, 0, 0.5);
    let a = -len / 2;
    while (a < len / 2 - 0.2) {
      const w = Math.min(len / 2 - a, 0.55 + this.rnd() * 0.45);
      this.box('muro', M, w - 0.035, 0.17 + this.rnd() * 0.05, 0.64 + this.rnd() * 0.06, a + w / 2, 0.8, 0, (this.rnd() - 0.5) * 0.04, (this.rnd() - 0.5) * 0.05, 0, 0.3);
      a += w;
    }
    for (const e of [-1, 1]) {
      this.box('muro', M, 0.8, 1.12, 0.8, (e * len) / 2, 0.56, 0, 0, 0, 0, 0.5);
      this.box('muro', M, 0.98, 0.2, 0.98, (e * len) / 2, 1.2, 0, 0, 0.03 * e, 0, 0.3);
    }
    for (let i = 0; i <= len; i += 0.8) this.stand(x + Math.cos(ry) * (i - len / 2), z - Math.sin(ry) * (i - len / 2), 0.42, 1.9);
  }
  fence(x: number, z: number, len: number, ry = 0): void {
    const M = this.at(x, z, ry);
    const n = Math.max(2, Math.round(len / 1.7) + 1);
    for (let i = 0; i < n; i++) {
      this.box('madera', M, 0.17, 1.05 + this.rnd() * 0.15, 0.17, -len / 2 + (len * i) / (n - 1), 0.52, 0, (this.rnd() - 0.5) * 0.09, this.rnd() * 0.4, (this.rnd() - 0.5) * 0.09, 0.9);
      if (i) for (const y of [0.4, 0.78]) this.box('madera', M, len / (n - 1) + 0.16, 0.11, 0.07, -len / 2 + (len * (i - 0.5)) / (n - 1), y, 0.08, (this.rnd() - 0.5) * 0.07, 0, 0, 0.9);
    }
    for (let i = 0; i <= len; i += 0.9) this.stand(x + Math.cos(ry) * (i - len / 2), z - Math.sin(ry) * (i - len / 2), 0.2, 2);
  }
  /** Farol de hierro con brazo: la luz queda en (x, 2.5, z) */
  lamp(x: number, z: number): void {
    const M = this.at(x, z - 0.62);
    this.box('muro', M, 0.62, 0.3, 0.62, 0, 0.15, 0, 0, 0, 0, 0.5);
    this.solid('hierro', new THREE.CylinderGeometry(0.055, 0.09, 2.5, 8), M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.5, 0)));
    this.solid('hierro', new THREE.CylinderGeometry(0.13, 0.17, 0.3, 8), M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.44, 0)));
    this.put('farol', this.s.models.farol, this.s.mats.farol, x, 1.55, z - 0.2, 1.15, 0);
    this.solid('luz', new THREE.CylinderGeometry(0.13, 0.08, 0.26, 6), this.at(x, z).multiply(new THREE.Matrix4().makeTranslation(0, 2.66, 0.05)));
    this.stand(x, z - 0.62, 0.35, 2);
  }

  /** Pilar de sillares con remate de hierro para el farol */
  pillar(x: number, z: number): void {
    const M = this.at(x, z);
    this.box('muro', M, 1.02, 0.3, 1.02, 0, 0.15, 0, 0, 0.03, 0, 0.4);
    for (let i = 0; i < 4; i++) this.box('muro', M, 0.72 - i * 0.025, 0.4, 0.72 - i * 0.025, (this.rnd() - 0.5) * 0.04, 0.5 + i * 0.4, (this.rnd() - 0.5) * 0.04, 0, (this.rnd() - 0.5) * 0.14, 0, 0.4);
    this.box('muro', M, 0.94, 0.17, 0.94, 0, 1.97, 0, 0, -0.03, 0, 0.3);
    for (const a of [-1, 1]) for (const b of [-1, 1]) this.box('hierro', M, 0.045, 0.46, 0.045, a * 0.19, 2.28, b * 0.19);
    this.solid('hierro', new THREE.ConeGeometry(0.4, 0.32, 4), M.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 4)).multiply(new THREE.Matrix4().makeTranslation(0, 2.66, 0)));
    this.stand(x, z, 0.62, 1.8);
  }

  private tiles(M: THREE.Matrix4, w: number, slope: number, pitch: number, y: number, z: number, side: number): void {
    // hileras de tejas solapadas: el escalon entre filas da la sombra
    const rows = Math.max(3, Math.round(slope / 0.42));
    for (let i = 0; i < rows; i++) {
      const s = ((i + 0.5) / rows) * slope;
      this.box('teja', M, w + (i % 2) * 0.05, 0.09, slope / rows + 0.1, (i % 2) * 0.04, y - Math.sin(pitch) * s + 0.02, z + side * Math.cos(pitch) * s, 0, 0, side * (pitch - 0.09), 0.55);
    }
  }
  /** Casa de entramado: zocalo de piedra, yeso, vigas, tejado y ventanas encendidas. La fachada mira a +z antes de girar */
  house(x: number, z: number, w = 5, d = 4.2, ry = 0, gable = true): void {
    const M = this.at(x, z, ry);
    const H = 3.1;
    const F = d / 2;
    this.box('muro', M, w + 0.16, 0.95, d + 0.16, 0, 0.47, 0, 0, 0, 0, 0.45);
    this.box('yeso', M, w, H - 0.9, d, 0, 0.9 + (H - 0.9) / 2, 0, 0, 0, 0, 0.3);
    const beam = (bw: number, bh: number, bx: number, by: number, rz = 0): void => {
      for (const e of [1, -1]) this.box('madera', M, bw, bh, 0.13, bx, by, e * (F + 0.03), rz * e, 0, 0, 0.8);
    };
    for (const e of [-1, 0, 1]) beam(0.2, H - 0.9, e * (w / 2 - 0.08), 0.9 + (H - 0.9) / 2);
    beam(w + 0.3, 0.2, 0, 1.0);
    beam(w + 0.3, 0.22, 0, H);
    for (const e of [-1, 1]) beam(0.15, 1.9, e * w * 0.36, 2.02, e * 0.62);
    for (const sx of [-1, 1]) {
      for (const e of [-1, 0, 1]) this.box('madera', M, 0.13, H - 0.9, 0.2, sx * (w / 2 + 0.03), 0.9 + (H - 0.9) / 2, e * (F - 0.08), 0, 0, 0, 0.8);
      this.box('madera', M, 0.13, 0.22, d + 0.3, sx * (w / 2 + 0.03), H, 0, 0, 0, 0, 0.8);
    }
    // tejado: gable = la fachada muestra el hastial
    const R = gable ? this.at(0, 0, Math.PI / 2) : new THREE.Matrix4();
    const rw = gable ? d : w;
    const rd = gable ? w : d;
    const rise = rd * 0.48;
    const pitch = Math.atan2(rise, rd / 2);
    const slope = rd / 2 / Math.cos(pitch) + 0.5;
    const RM = M.clone().multiply(R);
    for (const e of [-1, 1]) this.tiles(RM, rw + 0.9, slope, pitch, H + rise + 0.12, 0, e);
    this.box('teja', RM, rw + 0.95, 0.16, 0.34, 0, H + rise + 0.16, 0, 0, 0, 0, 0.55);
    for (const e of [-1, 1]) {
      const g = new THREE.BufferGeometry();
      const q = (e * rw) / 2;
      const A = [q, H, -rd / 2], B = [q, H, rd / 2], C = [q, H + rise, 0];
      g.setAttribute('position', new THREE.Float32BufferAttribute(e > 0 ? [...B, ...A, ...C] : [...A, ...B, ...C], 3));
      this.solid('yeso', g, RM, 0.3);
      this.box('madera', RM, 0.13, rise, 0.18, q + e * 0.03, H + rise / 2, 0, 0, 0, 0, 0.8);
      for (const s of [-1, 1]) {
        this.box('madera', RM, 0.14, slope + 0.05, 0.2, q + e * 0.4, H + rise - (Math.sin(pitch) * slope) / 2, (s * Math.cos(pitch) * slope) / 2, 0, 0, -s * (Math.PI / 2 - pitch), 0.8);
        this.box('madera', RM, 0.13, rise * 0.62, 0.14, q + e * 0.03, H + rise * 0.3, s * rd * 0.17, 0, 0, -s * 0.62, 0.8);
      }
    }
    // ventanas y puerta de la fachada
    const win = (wx: number, wy: number, s = 1): void => {
      this.box('madera', M, 0.92 * s, 1.0 * s, 0.1, wx, wy, F + 0.05, 0, 0, 0, 0.8);
      for (const a of [-1, 1]) for (const b of [-1, 1]) this.box('luz', M, 0.32 * s, 0.36 * s, 0.06, wx + a * 0.19 * s, wy + b * 0.21 * s, F + 0.1);
      this.box('madera', M, 1.1 * s, 0.1, 0.24, wx, wy - 0.55 * s, F + 0.1, 0, 0, 0, 0.8);
    };
    win(-w * 0.27, 2.05);
    if (gable) win(0, H + rise * 0.36, 0.72);
    this.box('muro', M, 1.42, 2.3, 0.16, w * 0.23, 1.15, F + 0.09, 0, 0, 0, 0.45);
    this.box('puerta', M, 1.06, 2.05, 0.12, w * 0.23, 1.03, F + 0.16, 0, 0, 0, 0.6);
    this.box('muro', M, 1.7, 0.16, 0.7, w * 0.23, 0.08, F + 0.4, 0, 0, 0, 0.3);
    this.box('muro', M, 0.7, 1.7, 0.7, -w * 0.3, H + rise * 0.75, -d * 0.18, 0, 0, 0, 0.5);
    this.box('muro', M, 0.86, 0.16, 0.86, -w * 0.3, H + rise * 0.75 + 0.9, -d * 0.18, 0, 0, 0, 0.3);
    for (let i = 0; i < 9; i++) {
      const p = new THREE.Vector3(((i % 3) - 1) * w * 0.36, 0, (Math.floor(i / 3) - 1) * d * 0.36).applyMatrix4(M);
      this.stand(p.x, p.z, Math.max(w, d) * 0.24, 1.8);
    }
  }
  /** Pozo de la plaza: brocal de sillares, postes y tejadillo a dos aguas */
  well(x: number, z: number): void {
    const M = this.at(x, z);
    for (let f = 0; f < 3; f++) for (let i = 0; i < 14; i++) {
      const a = ((i + (f % 2) * 0.5) / 14) * Math.PI * 2;
      const cap = f === 2;
      this.box('muro', M, 0.68, cap ? 0.22 : 0.46, cap ? 0.62 : 0.46, Math.cos(a) * 1.46, [0.23, 0.69, 1.03][f], Math.sin(a) * 1.46, 0, Math.PI / 2 - a, 0, 0.35);
    }
    for (const e of [-1, 1]) {
      this.box('madera', M, 0.22, 2.7, 0.22, e * 1.5, 2.2, 0, 0, 0, 0, 0.8);
      for (const s of [-1, 1]) this.box('madera', M, 0.13, 0.95, 0.13, e * 1.5, 3.2, s * 0.32, 0, 0, s * 0.75, 0.8);
      this.box('madera', M, 0.18, 0.18, 2.5, e * 1.5, 3.55, 0, 0, 0, 0, 0.8);
    }
    this.box('madera', M, 3.9, 0.2, 0.2, 0, 4.25, 0, 0, 0, 0, 0.8);
    for (const e of [-1, 1]) this.tiles(M, 3.9, 1.75, 0.62, 4.42, 0, e);
    this.box('teja', M, 4.0, 0.15, 0.3, 0, 4.46, 0, 0, 0, 0, 0.55);
    this.stand(x, z, 1.8, 1.6);
  }
  box3(mat: SolidMat, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): void {
    this.box(mat, this.at(x, z, ry), w, h, d, 0, y, 0);
  }

  /** Cierra la zona: suelo, mallas agrupadas y matas */
  finish(grass = 0, look: { dry?: number; tint?: number; range?: number } = {}): void {
    for (const [k, e] of this.inst) {
      const idxCnt = e.geo.index ? e.geo.index.count : (e.geo.attributes.position?.count ?? 0);
      const trisPerInst = Math.floor(idxCnt / 3);
      // Modelos pesados (farol 20k, barril 11k, roca/piedra 8-10k tris) repartidos en instancias sueltas para permitir frustum culling en camara y sombra
      if (trisPerInst >= 2000 && e.m.length > 1) {
        for (let i = 0; i < e.m.length; i++) {
          const im = new THREE.InstancedMesh(e.geo, e.mat, 1);
          im.setMatrixAt(0, e.m[i]);
          im.setColorAt(0, e.c[i]);
          im.castShadow = e.shadow;
          im.receiveShadow = true;
          im.name = k;
          im.computeBoundingSphere();
          this.group.add(im);
        }
      } else {
        const im = new THREE.InstancedMesh(e.geo, e.mat, e.m.length);
        e.m.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, e.c[i]); });
        im.castShadow = e.shadow;
        im.receiveShadow = true;
        im.name = k;
        im.computeBoundingSphere();
        this.group.add(im);
      }
    }
    for (const [k, l] of this.solids) {
      const g = mergeGeometries(l.map((q) => { for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); return q; }))!;
      const me = new THREE.Mesh(g, this.s.mats[k]);
      me.castShadow = k !== 'luz';
      me.receiveShadow = true;
      me.userData.own = true;
      this.group.add(me);
    }
    if (this.spec && this.mask) {
      this.group.add(this.groundMesh(this.spec, this.mask));
      if (grass) this.grassChunks(grass, this.mask, look);
    }
  }

  private groundMesh(sp: GroundSpec, mask: MaskPainter): THREE.Mesh {
    const size = mask.size;
    const tm = new THREE.CanvasTexture(mask.canvas);
    tm.flipY = false;
    const piel = this.s.piel;
    const blank = this.s.nor.tierra ?? planaNormal();
    const scaleArr = piel
      ? [sp.base, sp.mid, sp.path].map((n) => 1 / (piel.tam[n] * piel.px))
      : [sp.base, sp.mid, sp.path].map((n, i) => (this.s.bioma[n] ? 1 / this.s.bioma[n] : sp.scale[i]));
    const key = `_ground_${piel?.id ?? ''}`;
    let mat = this.s.mats[key] as THREE.MeshStandardMaterial | undefined;
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color: sp.tint ?? 0xffffff, roughness: sp.rough ?? 0.93, metalness: 0 });
      const u = {
        uMask: { value: tm }, uNoise: { value: this.s.noise }, uSize: { value: size }, uScale: { value: new THREE.Vector3(scaleArr[0], scaleArr[1], scaleArr[2]) }, uGlow: { value: sp.glow ?? 0 }, uWet: sceneryUniforms.uWet,
        uHierba: { value: sp.base === 'hierba' ? 1.0 : 0.0 }, uPaneles: { value: sp.paneles ?? 0.0 }, uFirme: { value: sp.firme ?? -1.0 },
        tA: { value: this.s.map[sp.base] }, tB: { value: this.s.map[sp.mid] }, tC: { value: this.s.map[sp.path] },
        nA: { value: this.s.nor[sp.base] ?? blank }, nC: { value: this.s.nor[sp.path] ?? blank },
      };
      mat.userData.u = u;
      mat.userData.shared = true;
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xz;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>
            varying vec2 vW; uniform sampler2D uNoise, uMask, tA, tB, tC, nA, nC; uniform float uSize, uGlow, uWet, uHierba, uPaneles, uFirme; uniform vec3 uScale;
            float gC, gD, gPud; vec3 gGlow;`)
          .replace('#include <map_fragment>', `
            ${piel ? `vec2 vWr = vW; vec2 vW = (floor(vWr / ${piel.px.toFixed(4)}) + 0.5) * ${piel.px.toFixed(4)};` : ''}
            vec4 q1 = texture2D(uNoise, vW * 0.0281), q2 = texture2D(uNoise, vW * 0.1156 + 0.3), q3 = texture2D(uNoise, vW * 0.0068 + 0.1); float n1 = q1.x, n2 = q2.x, n3 = q3.x;
            vec2 mu = (vW + (q1.xy - 0.5) * 0.9 + (q2.xy - 0.5) * 0.3) / uSize + 0.5;
            vec3 mk = texture2D(uMask, mu).rgb; float ao = texture2D(uMask, vW / uSize + 0.5).b;
            vec3 cA = texture2D(tA, vW * uScale.x).rgb;
            if (uHierba > 0.5) {
              cA = mix(cA, texture2D(tA, vec2(-vW.y, vW.x) * uScale.x * ${piel ? '1.0' : '0.73'} + ${piel ? '0.5' : '0.37'}).rgb, ${piel ? 'step(0.5, ' : 'smoothstep(0.35, 0.65, '}q3.z * 0.6 + q1.z * 0.4));
            }
            vec3 cB = texture2D(tB, vW * uScale.y).rgb, cC = texture2D(tC, vW * uScale.z).rgb;
            if (uPaneles > 0.0) {
              vec2 pc = floor(vW / uPaneles), pf = vW - pc * uPaneles; float ph = fract(sin(dot(pc, vec2(12.9898, 78.233))) * 43758.5453), pg = fract(ph * 57.31), pk = fract(ph * 91.7);
              vec2 pu = (ph < 0.5 ? vW : vec2(-vW.y, vW.x)) * uScale.x + floor(vec2(pg, pk) * 16.0) / 16.0, gx = dFdx(${piel ? 'vWr' : 'vW'}) * uScale.x, gy = dFdy(${piel ? 'vWr' : 'vW'}) * uScale.x;
              cA = textureGrad(tA, pu, gx, gy).rgb;
              // pannos: tono propio, alguno gastado, junta oscura y canto iluminado al norte y al oeste
              cA *= 0.88 + 0.24 * pk + (mod(pc.x + pc.y, 2.0) - 0.5) * 0.07; if (pg > 0.84) cA = mix(cA, cB, ${piel ? 'step(0.56, n2)' : 'smoothstep(0.48, 0.62, n2)'});
              vec2 pe = min(pf, uPaneles - pf); float pj = min(pe.x, pe.y); cA *= pj < 0.036 ? 0.42 : min(pf.x, pf.y) < 0.075 ? 1.22 : 1.0;
            }
            float hC = dot(cC, vec3(0.6)), hA = dot(cA, vec3(1.0));
            gD = uFirme >= 0.0 ? smoothstep(0.58, 0.74, mk.g + (n2 - 0.5) * 0.22) : smoothstep(0.36, 0.62, mk.g + (n2 - 0.5) * 0.35 - (hA - 0.25) * 0.5);
            gC = smoothstep(0.40, 0.56, mk.r + (clamp(hC * 2.4, 0.0, 1.0) - 0.5) * 0.42);
            ${piel ? `// bordes de pixel: cada cuadro es de un material u otro, con la trama clasica en la frontera
            vec2 bp = mod(floor(vWr / ${piel.px.toFixed(4)}), 4.0); float bay = (mod(bp.x * 2.0 + bp.y * 3.0, 4.0) + 4.0 * mod(bp.x + bp.y * 2.0, 4.0) + 0.5) / 16.0 - 0.5;
            gD = step(0.5, gD + bay * 0.5); gC = step(0.5, gC + bay * 0.2); n3 = floor(n3 * 6.0 + bay * 0.8 + 0.5) / 6.0; n1 = 0.5; ao = floor(ao * 6.0 + bay * 0.9 + 0.5) / 6.0;` : ''}
            vec3 col = mix(mix(cA, cB, gD), cC, gC);
            col *= mix(0.74, 1.2, n3) * mix(0.93, 1.07, n1); col = mix(col, col * vec3(1.1, 1.0, 0.86), q3.y * 0.8);
            col *= 1.0 - 0.62 * ao;
            gPud = uWet * smoothstep(0.52, 0.72, mix(q3.w, q1.w, 0.45) + (0.4 - hC) * 0.35); col *= 1.0 - 0.38 * uWet - 0.14 * gPud;
            gGlow = uGlow * smoothstep(0.10, 0.42, cA.b - cA.r) * cA * (1.0 - gC) * (1.0 - gD) * (0.55 + 0.9 * n3);
            diffuseColor.rgb *= col;`)
          .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(roughness, roughness * 0.86, gC); if (uFirme >= 0.0) roughnessFactor = mix(roughnessFactor, uFirme, gD * (1.0 - gC)); roughnessFactor = mix(roughnessFactor, 0.5, uWet * 0.6); roughnessFactor = mix(roughnessFactor, 0.12, gPud);`)
          .replace('#include <normal_fragment_maps>', `
            vec3 tn = mix((texture2D(nA, ${piel ? '(floor(vW / PX) + 0.5) * PX'.replaceAll('PX', piel.px.toFixed(4)) : 'vW'} * uScale.x).xyz * 2.0 - 1.0) * vec3(0.8, 0.8, 1.0), (texture2D(nC, ${piel ? '(floor(vW / PX) + 0.5) * PX'.replaceAll('PX', piel.px.toFixed(4)) : 'vW'} * uScale.z).xyz * 2.0 - 1.0) * vec3(1.15, 1.15, 1.0), gC);
            tn.xy *= 1.0 - 0.9 * gPud; normal = normalize((viewMatrix * vec4(normalize(vec3(tn.x, tn.z, -tn.y)), 0.0)).xyz);`)
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gGlow;');
      };
      mat.customProgramCacheKey = () => `suelo_${piel?.id ?? ''}`;
      this.s.mats[key] = mat;
    } else {
      mat.color.setHex(sp.tint ?? 0xffffff);
      mat.roughness = sp.rough ?? 0.93;
      const u = mat.userData.u as Record<string, { value: unknown }>;
      u.uMask.value = tm;
      u.uSize.value = size;
      (u.uScale.value as THREE.Vector3).set(scaleArr[0], scaleArr[1], scaleArr[2]);
      u.uGlow.value = sp.glow ?? 0;
      u.uHierba.value = sp.base === 'hierba' ? 1.0 : 0.0;
      u.uPaneles.value = sp.paneles ?? 0.0;
      u.uFirme.value = sp.firme ?? -1.0;
      u.tA.value = this.s.map[sp.base];
      u.tB.value = this.s.map[sp.mid];
      u.tC.value = this.s.map[sp.path];
      u.nA.value = this.s.nor[sp.base] ?? blank;
      u.nC.value = this.s.nor[sp.path] ?? blank;
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    m.userData.own = true;
    m.userData.tex = tm;
    return m;
  }

  /** Reparte las matas en una rejilla 4x4 con frustum culling (misma semilla y mismas matas, ~70% menos triangulos fuera de camara) */
  private grassChunks(want: number, mask: MaskPainter, look: { dry?: number; tint?: number; range?: number }): void {
    const at = mask.read();
    const R = look.range ?? 27;
    const r = seeded(5);
    const pos: number[] = [];
    const clump = (x: number, z: number): number => Math.sin(x * 0.61 + 1.3) * Math.cos(z * 0.53) + Math.sin(x * 0.23 - z * 0.31 + 2) * 0.8;
    const blk = this.blocked, blkN = blk.length;
    for (let i = 0; i < want * 5 && pos.length < want * 5; i++) {
      const x = (r() * 2 - 1) * R;
      const z = (r() * 2 - 1) * R;
      const [p, d, s] = at(x, z);
      const edge = d > 0.2 && p < 0.1; // la hierba se espesa al borde del camino
      if (p > 0.12 && r() > 0.012) continue;
      if (d > 0.75 && r() > 0.16) continue;
      if (clump(x, z) < -0.35 + r() * 0.9 - (edge ? 0.7 : 0) - (s > 0.15 ? 0.8 : 0)) continue;
      let hit = false;
      for (let b = 0; b < blkN; b++) {
        const o = blk[b], dx = o[0] - x, dz = o[1] - z;
        if (dx * dx + dz * dz < o[2] * o[2]) { hit = true; break; }
      }
      if (hit) continue;
      const k = r();
      const cell = k < (look.dry ?? 0.05) ? 5 : k > 0.955 ? 6 + (r() < 0.5 ? 0 : 1) : Math.floor(r() * 5);
      pos.push(x, z, cell, p > 0.12 ? 0.32 : 0.55 + r() * 0.42, r());
    }
    const n = pos.length / 5;
    if (!n) return;
    const GRID = 4;
    const buckets: number[][] = Array.from({ length: GRID * GRID }, () => []);
    const span = R * 2;
    for (let i = 0; i < n; i++) {
      const i5 = i * 5;
      const gx = Math.max(0, Math.min(GRID - 1, Math.floor(((pos[i5] + R) / span) * GRID)));
      const gz = Math.max(0, Math.min(GRID - 1, Math.floor(((pos[i5 + 1] + R) / span) * GRID)));
      buckets[gz * GRID + gx].push(i5);
    }
    const mat = this.grassMat();
    const c = new THREE.Color();
    const t = new THREE.Color(look.tint ?? 0xffffff);
    for (let b = 0; b < buckets.length; b++) {
      const list = buckets[b];
      const bn = list.length;
      if (!bn) continue;
      const g = new THREE.PlaneGeometry(1, 1, 1, 3);
      g.translate(0, 0.5, 0);
      const cells = new Float32Array(bn * 2);
      const im = new THREE.InstancedMesh(g, mat, bn);
      for (let j = 0; j < bn; j++) {
        const i5 = list[j], x = pos[i5], z = pos[i5 + 1], cell = pos[i5 + 2], h = pos[i5 + 3], k = pos[i5 + 4];
        this.tmp.position.set(x, -0.02, z);
        this.tmp.rotation.set(-0.3, (k - 0.5) * 0.5, 0);
        this.tmp.scale.set(h * (k > 0.5 ? 1.2 : -1.2), h, h);
        this.tmp.updateMatrix();
        im.setMatrixAt(j, this.tmp.matrix);
        const q = 0.8 + k * 0.45;
        im.setColorAt(j, c.setRGB(q * (1.42 + 0.22 * Math.sin(x * 0.4)), q * 1.6, q * 1.15).multiply(t));
        cells[j * 2] = cell % 4;
        cells[j * 2 + 1] = 1 - Math.floor(cell / 4);
      }
      g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
      im.receiveShadow = true;
      im.computeBoundingSphere();
      if (im.boundingSphere) im.boundingSphere.radius += 1.0; // margen para el viento
      im.userData.own = true;
      im.name = 'matas';
      this.group.add(im);
    }
  }
  private grassMat(): THREE.Material {
    if (this.s.mats.mata) return this.s.mats.mata;
    const m = new THREE.MeshLambertMaterial({ map: this.s.map.mata, alphaTest: 0.42, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTime: sceneryUniforms.uTime, uPlayer: sceneryUniforms.uPlayer });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aCell; uniform float uTime; uniform vec3 uPlayer; varying float vH;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (uv * vec2(0.98, 0.985) + vec2(0.01, 0.0075) + aCell) * vec2(0.25, 0.5); vH = uv.y;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);')
        .replace('#include <project_vertex>', `
          vec4 wp = instanceMatrix * vec4(transformed, 1.0); vec2 o = instanceMatrix[3].xz; float b = uv.y * uv.y;
          float gust = sin(uTime * 0.9 - o.x * 0.35 + o.y * 0.2) * 0.5 + 0.5;
          wp.x += b * (0.05 + 0.1 * gust) * sin(uTime * 2.6 + o.x * 1.7 + o.y * 1.1) + b * gust * 0.09;
          vec2 away = o - uPlayer.xz; float q = 1.0 - smoothstep(0.25, 1.05, length(away)); // Sela aparta la hierba
          wp.xz += normalize(away + 0.001) * q * b * 0.42; wp.y -= q * b * 0.26;
          vec4 mvPosition = modelViewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vH;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(0.62, 1.12, vH);')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    m.userData.shared = true;
    return (this.s.mats.mata = m);
  }
}

function disposeMaterial(m: THREE.Material): void {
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
function planaNormal(): THREE.DataTexture {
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
