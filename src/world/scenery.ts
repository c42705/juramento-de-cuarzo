import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rutaAsset } from '../systems/rutas';
import { DIR, COLOR_MAPS, NORMAL_MAPS, PX_BIOMA, sceneryUniforms, MaskPainter, noiseTexture, seeded, planaNormal, pineGeometry, leafGeometry, type GroundMap, type SueloBioma, type Piel, type GroundSpec, type SolidMat, type ModelEntry } from './sceneryComun';
export { sceneryUniforms, disposeObject, disposeZoneGroup, warningTexture, addRimLight, MaskPainter } from './sceneryComun';
export type { GroundMap, SueloBioma, Piel, GroundSpec } from './sceneryComun';
import { Deco } from './sceneryDeco';
export { Deco };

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

