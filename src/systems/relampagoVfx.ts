import * as THREE from 'three';
import { TOPE_BRILLO_SELA } from './proyectiles';
import { efectosReducidos } from './hojasEspeciales';

export type VarianteRelampago = 'A' | 'B' | 'C';

/** Lee `?relampago=A|B|C` una vez al cargar. Sin parametro (o valor invalido), devuelve null y todo queda igual que hoy. */
export function leerVarianteRelampago(): VarianteRelampago | null {
  if (typeof location === 'undefined') return null;
  const raw = new URLSearchParams(location.search).get('relampago')?.trim().toUpperCase();
  return raw === 'A' || raw === 'B' || raw === 'C' ? raw : null;
}

const MAX_BLANKS = 8; // tope de objetivos soportados por un lanzamiento en el grupo fijo
const MAX_QUADS = 360; // suficiente para rayos, ramas y latigo curvo de hasta 8 objetivos
const MAX_VERTS = MAX_QUADS * 4;
const MAX_INDICES = MAX_QUADS * 6;
const MAX_CHISPAS = 180; // grupo fijo para chispas gruesas (C) y remates puntuales (A/B)

const DUR_A = 0.48;
const DUR_B = 0.5;
const DUR_C = 0.52;

const CINTA_VERT = /* glsl */ `
  attribute vec2 aDatos; // x: alfa/intensidad (0..1), y: tipo (0 rayo, 1 rama, 2 latigo)
  varying vec2 vUv;
  varying vec2 vDatos;
  void main() {
    vUv = uv;
    vDatos = aDatos;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CINTA_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTope;
  varying vec2 vUv;
  varying vec2 vDatos;
  void main() {
    float alfa = vDatos.x;
    if (alfa < 0.004) discard;
    float tipo = vDatos.y;
    // d = distancia al eje central (0 centro, 1 borde)
    float d = abs(vUv.x * 2.0 - 1.0);
    float extremo = smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.96, vUv.y);
    float anchoBorde = tipo < 1.5 ? 0.98 : 0.96;
    float mExt = (1.0 - smoothstep(anchoBorde - 0.14, anchoBorde, d)) * extremo;
    if (mExt < 0.004) discard;

    // Borde ambar oscuro sutil para legibilidad sobre nieve y dia sin exceso de bloom
    vec3 bordeCol = uColor * vec3(0.42, 0.32, 0.11);
    vec3 nucleoCol = vec3(0.95, 0.92, 0.78);

    float mCuerpo = 1.0 - smoothstep(0.30, 0.80, d);
    float mFilo = 1.0 - smoothstep(0.02, 0.16, d);
    float mezclaNucleo = 0.52;
    if (tipo > 1.5) {
      // Latigo B: hilo dorado sutil dentro de una cinta esbelta de luz
      float hilo = 0.1 * sin(vUv.y * 16.0);
      float dh = abs((vUv.x * 2.0 - 1.0) - hilo);
      mFilo = max(mFilo * 0.65, 1.0 - smoothstep(0.02, 0.15, dh));
      mezclaNucleo = 0.48;
    }

    vec3 c = mix(bordeCol, uColor, mCuerpo);
    c = mix(c, nucleoCol, mFilo * mezclaNucleo);
    c *= min(1.0, uTope / max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.001));

    float outA = mExt * alfa * (0.74 + 0.26 * max(mCuerpo, mFilo));
    if (outA < 0.01) discard;
    gl_FragColor = vec4(c, outA);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const CHISPA_VERT = /* glsl */ `
  attribute float aTam;
  attribute float aAlfa;
  attribute float aGiro;
  uniform float uAlto;
  varying float vAlfa;
  varying float vGiro;
  void main() {
    vAlfa = aAlfa;
    vGiro = aGiro;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float dist = max(-mvPosition.z, 0.5);
    gl_PointSize = clamp((aTam * uAlto * 0.85) / dist, 0.0, 128.0);
  }
`;

const CHISPA_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTope;
  varying float vAlfa;
  varying float vGiro;
  void main() {
    if (vAlfa < 0.004) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float cg = cos(vGiro), sg = sin(vGiro);
    p = mat2(cg, -sg, sg, cg) * p;

    // Estrella suave de 4 puntas (silueta de la chispa clasica de prueba-27-dic, sin rejilla de pixeles)
    float ax = abs(p.x), ay = abs(p.y);
    float r = length(p);
    float pH = exp(-ay * 5.6) * (1.0 - smoothstep(0.55, 0.98, ax));
    float pV = exp(-ax * 5.6) * (1.0 - smoothstep(0.55, 0.98, ay));
    float centro = exp(-r * r * 6.5);
    float mExt = clamp(max(max(pH, pV), centro), 0.0, 1.0);
    if (mExt < 0.05) discard;

    // Contorno ambar sutil + cuerpo dorado + nucleo contenido
    vec3 bordeCol = uColor * vec3(0.42, 0.32, 0.11);
    vec3 nucleoCol = vec3(0.95, 0.92, 0.78);
    float mCuerpo = smoothstep(0.16, 0.56, mExt);
    float mCentro = smoothstep(0.70, 0.96, mExt);

    vec3 c = mix(bordeCol, uColor, mCuerpo);
    c = mix(c, nucleoCol, mCentro * 0.52);
    c *= min(1.0, uTope / max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.001));

    float outA = mExt * vAlfa;
    if (outA < 0.015) discard;
    gl_FragColor = vec4(c, outA);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

interface Blanco {
  x: number;
  z: number;
}

interface Chispa {
  activa: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  tam: number;
  t: number;
  espera: number;
  dur: number;
  giro: number;
  vGiro: number;
}

const _camDir = new THREE.Vector3();
const _segPrev = new THREE.Vector3();
const _segNext = new THREE.Vector3();
const _lat = new THREE.Vector3();
const _latPrev = new THREE.Vector3();
const _latNext = new THREE.Vector3();

function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function liso(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Tres variantes visuales fijas y reutilizables para storm_lash (sin crear geometrias ni materiales por lanzamiento).
 * - A: rayo quebrado continuo entre Sela y cada rival encadenado, con 2 o 3 ramas cortas.
 * - B: latigo curvo de luz que recorre la cadena de rival en rival.
 * - C: cadena de chispas gruesas (estrella de 4 puntas suave, cercana a prueba-27-dic).
 */
export class RelampagoVfx {
  readonly group = new THREE.Group();
  variante: VarianteRelampago | null;

  private readonly cintaGeo: THREE.BufferGeometry;
  private readonly cintaMat: THREE.ShaderMaterial;
  private readonly cintaMesh: THREE.Mesh;
  private readonly pos: Float32Array;
  private readonly uv: Float32Array;
  private readonly datos: Float32Array;
  private quadCount = 0;

  private readonly chispaGeo: THREE.BufferGeometry;
  private readonly chispaMat: THREE.ShaderMaterial;
  private readonly chispaPoints: THREE.Points;
  private readonly cPos: Float32Array;
  private readonly cTam: Float32Array;
  private readonly cAlfa: Float32Array;
  private readonly cGiro: Float32Array;
  private readonly chispas: Chispa[] = [];

  private activo = false;
  private modo: VarianteRelampago = 'A';
  private reducido = false;
  private t = 0;
  private dur = DUR_A;
  private semilla = 1;
  private ox = 0;
  private oz = 0;
  private numBlancos = 0;
  private readonly blancos: Blanco[] = Array.from({ length: MAX_BLANKS }, () => ({ x: 0, z: 0 }));

  // Buffers reutilizables para polilineas y ramas (cero asignaciones por cuadro)
  private readonly ptsX = new Float32Array(128);
  private readonly ptsY = new Float32Array(128);
  private readonly ptsZ = new Float32Array(128);
  private readonly normX = new Float32Array(128);
  private readonly normY = new Float32Array(128);
  private readonly normZ = new Float32Array(128);
  private readonly ramX = new Float32Array(4);
  private readonly ramY = new Float32Array(4);
  private readonly ramZ = new Float32Array(4);
  private readonly ancX = new Float32Array(MAX_BLANKS + 2);
  private readonly ancZ = new Float32Array(MAX_BLANKS + 2);

  constructor() {
    this.variante = leerVarianteRelampago();
    this.group.name = 'relampagoVfx';

    // Cinta de rayos y latigo (A y B)
    this.pos = new Float32Array(MAX_VERTS * 3);
    this.uv = new Float32Array(MAX_VERTS * 2);
    this.datos = new Float32Array(MAX_VERTS * 2);
    const idx = new Uint16Array(MAX_INDICES);
    for (let q = 0; q < MAX_QUADS; q++) {
      const v = q * 4;
      const k = q * 6;
      idx[k] = v; idx[k + 1] = v + 1; idx[k + 2] = v + 2;
      idx[k + 3] = v + 1; idx[k + 4] = v + 3; idx[k + 5] = v + 2;
    }
    this.cintaGeo = new THREE.BufferGeometry();
    this.cintaGeo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.cintaGeo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage));
    this.cintaGeo.setAttribute('aDatos', new THREE.BufferAttribute(this.datos, 2).setUsage(THREE.DynamicDrawUsage));
    this.cintaGeo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.cintaGeo.setDrawRange(0, 0);

    this.cintaMat = new THREE.ShaderMaterial({
      vertexShader: CINTA_VERT,
      fragmentShader: CINTA_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uColor: { value: new THREE.Color(0xe8dc6b) },
        uTope: { value: TOPE_BRILLO_SELA },
      },
    });
    this.cintaMat.userData.shared = true;
    this.cintaMesh = new THREE.Mesh(this.cintaGeo, this.cintaMat);
    this.cintaMesh.frustumCulled = false;
    this.cintaMesh.renderOrder = 40;
    this.cintaMesh.visible = false;
    this.group.add(this.cintaMesh);

    // Chispas gruesas (C) y remates puntuales (A y B)
    this.cPos = new Float32Array(MAX_CHISPAS * 3);
    this.cTam = new Float32Array(MAX_CHISPAS);
    this.cAlfa = new Float32Array(MAX_CHISPAS);
    this.cGiro = new Float32Array(MAX_CHISPAS);
    for (let i = 0; i < MAX_CHISPAS; i++) {
      this.cPos[i * 3 + 1] = -99;
      this.chispas.push({
        activa: false, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0,
        tam: 0, t: 0, espera: 0, dur: 0.4, giro: 0, vGiro: 0,
      });
    }
    this.chispaGeo = new THREE.BufferGeometry();
    this.chispaGeo.setAttribute('position', new THREE.BufferAttribute(this.cPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.chispaGeo.setAttribute('aTam', new THREE.BufferAttribute(this.cTam, 1).setUsage(THREE.DynamicDrawUsage));
    this.chispaGeo.setAttribute('aAlfa', new THREE.BufferAttribute(this.cAlfa, 1).setUsage(THREE.DynamicDrawUsage));
    this.chispaGeo.setAttribute('aGiro', new THREE.BufferAttribute(this.cGiro, 1).setUsage(THREE.DynamicDrawUsage));

    this.chispaMat = new THREE.ShaderMaterial({
      vertexShader: CHISPA_VERT,
      fragmentShader: CHISPA_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uColor: { value: new THREE.Color(0xe8dc6b) },
        uTope: { value: TOPE_BRILLO_SELA },
        uAlto: { value: 720 },
      },
    });
    this.chispaMat.userData.shared = true;
    this.chispaPoints = new THREE.Points(this.chispaGeo, this.chispaMat);
    this.chispaPoints.frustumCulled = false;
    this.chispaPoints.renderOrder = 41;
    this.chispaPoints.visible = false;
    this.group.add(this.chispaPoints);
  }

  /** Mallas compartidas para precalentar ambos sombreadores con sus atributos reales sin crear GPU nueva. */
  creaMuestrasPrecalentar(): THREE.Object3D[] {
    const m = new THREE.Mesh(this.cintaGeo, this.cintaMat);
    const p = new THREE.Points(this.chispaGeo, this.chispaMat);
    return [m, p];
  }

  setVariante(v: VarianteRelampago | null): void {
    this.variante = v;
  }

  lanzar(
    px: number,
    pz: number,
    objetivos: ReadonlyArray<{ x: number; z: number }>,
    colorHex: number,
    camera?: THREE.Camera,
    altoPx?: number
  ): boolean {
    const modo = this.variante;
    if (!modo || objetivos.length === 0) return false;
    if (altoPx && altoPx > 0) this.chispaMat.uniforms.uAlto.value = altoPx;
    if (camera) camera.getWorldDirection(_camDir);
    else _camDir.set(0, -0.6, -0.8).normalize();
    this.limpiaChispas();
    this.modo = modo;
    this.reducido = efectosReducidos();
    this.activo = true;
    this.t = 0;
    this.dur = modo === 'A' ? DUR_A : modo === 'B' ? DUR_B : DUR_C;
    this.semilla = Math.floor(Math.random() * 9999) + 1;
    this.ox = px;
    this.oz = pz;
    this.numBlancos = Math.min(MAX_BLANKS, objetivos.length);
    for (let i = 0; i < this.numBlancos; i++) {
      this.blancos[i].x = objetivos[i].x;
      this.blancos[i].z = objetivos[i].z;
    }

    (this.cintaMat.uniforms.uColor.value as THREE.Color).setHex(colorHex);
    (this.chispaMat.uniforms.uColor.value as THREE.Color).setHex(colorHex);
    this.cintaMat.uniforms.uTope.value = TOPE_BRILLO_SELA;
    this.chispaMat.uniforms.uTope.value = TOPE_BRILLO_SELA;

    if (modo === 'A') {
      this.generaChispasRemate(0.95);
    } else if (modo === 'B') {
      this.generaChispasRemate(0.8);
    } else {
      this.generaChispasCadena();
    }

    // Construir primer cuadro de inmediato para que en t=0 ya sea visible
    this.construyeGeometria();
    return true;
  }

  update(dt: number, camera?: THREE.Camera, altoPx?: number): void {
    if (altoPx && altoPx > 0) this.chispaMat.uniforms.uAlto.value = altoPx;
    if (camera) camera.getWorldDirection(_camDir);
    else _camDir.set(0, -0.6, -0.8).normalize();

    if (!this.activo) return;
    this.t += dt;
    if (this.t >= this.dur) {
      this.reset();
      return;
    }

    let vivas = 0;
    for (let i = 0; i < MAX_CHISPAS; i++) {
      const ch = this.chispas[i];
      if (!ch.activa) continue;
      ch.t += dt;
      if (ch.t >= ch.espera + ch.dur) {
        ch.activa = false;
        this.cPos[i * 3 + 1] = -99;
        this.cAlfa[i] = 0;
        this.cTam[i] = 0;
        continue;
      }
      vivas++;
      if (ch.t < ch.espera) {
        this.cAlfa[i] = 0;
        this.cTam[i] = 0;
        continue;
      }
      const p = (ch.t - ch.espera) / ch.dur;
      const e = ch.t - ch.espera;
      this.cPos[i * 3] = ch.x + ch.vx * e;
      this.cPos[i * 3 + 1] = ch.y + ch.vy * e;
      this.cPos[i * 3 + 2] = ch.z + ch.vz * e;
      const env = liso(0, 0.08, p) * (1 - liso(0.45, 1, p));
      const pulso = this.reducido ? 1 : 0.88 + 0.12 * Math.sin(p * 24 + i * 1.7);
      this.cAlfa[i] = env * pulso;
      this.cTam[i] = ch.tam * (0.72 + 0.35 * (1 - p * 0.5));
      this.cGiro[i] = ch.giro + ch.vGiro * e;
    }
    this.chispaPoints.visible = vivas > 0;
    if (vivas > 0) {
      (this.chispaGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (this.chispaGeo.getAttribute('aTam') as THREE.BufferAttribute).needsUpdate = true;
      (this.chispaGeo.getAttribute('aAlfa') as THREE.BufferAttribute).needsUpdate = true;
      (this.chispaGeo.getAttribute('aGiro') as THREE.BufferAttribute).needsUpdate = true;
    }

    this.construyeGeometria();
  }

  reset(): void {
    this.activo = false;
    this.t = 0;
    this.numBlancos = 0;
    this.quadCount = 0;
    this.cintaGeo.setDrawRange(0, 0);
    this.cintaMesh.visible = false;
    this.limpiaChispas();
  }

  private limpiaChispas(): void {
    for (let i = 0; i < MAX_CHISPAS; i++) {
      this.chispas[i].activa = false;
      this.cPos[i * 3 + 1] = -99;
      this.cAlfa[i] = 0;
      this.cTam[i] = 0;
    }
    this.chispaPoints.visible = false;
    (this.chispaGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.chispaGeo.getAttribute('aTam') as THREE.BufferAttribute).needsUpdate = true;
    (this.chispaGeo.getAttribute('aAlfa') as THREE.BufferAttribute).needsUpdate = true;
    (this.chispaGeo.getAttribute('aGiro') as THREE.BufferAttribute).needsUpdate = true;
  }

  private emiteChispa(
    idx: number, x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    tam: number, espera: number, dur: number, giro: number, vGiro: number
  ): number {
    if (idx >= MAX_CHISPAS) return idx;
    const ch = this.chispas[idx];
    ch.activa = true;
    ch.x = x; ch.y = y; ch.z = z;
    ch.vx = vx; ch.vy = vy; ch.vz = vz;
    ch.tam = tam; ch.t = 0; ch.espera = espera; ch.dur = dur;
    ch.giro = giro; ch.vGiro = this.reducido ? 0 : vGiro;
    const p = espera <= 0 ? 0 : -1;
    this.cPos[idx * 3] = x;
    this.cPos[idx * 3 + 1] = y;
    this.cPos[idx * 3 + 2] = z;
    this.cTam[idx] = p >= 0 ? tam * 0.92 : 0;
    this.cAlfa[idx] = p >= 0 ? 0.92 : 0;
    this.cGiro[idx] = giro;
    return idx + 1;
  }

  private generaChispasRemate(escala: number): void {
    let idx = 0;
    const porBlanco = this.reducido ? 2 : 4;
    for (let b = 0; b < this.numBlancos; b++) {
      const t = this.blancos[b];
      idx = this.emiteChispa(idx, t.x, 1.15, t.z, 0, 0, 0, 1.25 * escala, 0, 0.24, 0, 0.8);
      for (let k = 0; k < porBlanco; k++) {
        const ang = (k / porBlanco) * Math.PI * 2 + b * 0.7;
        const spd = 2.2 + hash01(this.semilla + b * 17 + k * 7) * 1.6;
        idx = this.emiteChispa(
          idx, t.x, 1.05, t.z,
          Math.cos(ang) * spd, 0.4 + hash01(this.semilla + k * 11) * 0.7, Math.sin(ang) * spd,
          (0.62 + hash01(this.semilla + k * 19) * 0.3) * escala,
          0.02, 0.34, ang * 0.5, 1.6
        );
      }
    }
    this.chispaPoints.visible = idx > 0;
    (this.chispaGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.chispaGeo.getAttribute('aTam') as THREE.BufferAttribute).needsUpdate = true;
    (this.chispaGeo.getAttribute('aAlfa') as THREE.BufferAttribute).needsUpdate = true;
    (this.chispaGeo.getAttribute('aGiro') as THREE.BufferAttribute).needsUpdate = true;
  }

  private generaChispasCadena(): void {
    let idx = 0;
    const porTramo = this.reducido ? 6 : 11;
    const porBlanco = this.reducido ? 7 : 14;

    // Tramos encadenados: Sela -> t0 -> t1 -> ...
    let ax = this.ox, az = this.oz;
    for (let b = 0; b < this.numBlancos; b++) {
      const tx = this.blancos[b].x, tz = this.blancos[b].z;
      const dx = tx - ax, dz = tz - az;
      const len = Math.max(0.01, Math.hypot(dx, dz));
      const nx = -dz / len, nz = dx / len;
      const lado = b % 2 === 0 ? 1 : -1;
      for (let s = 1; s < porTramo; s++) {
        const u = s / porTramo;
        const arco = Math.sin(u * Math.PI) * 0.28 * lado + (hash01(this.semilla + b * 43 + s * 13) - 0.5) * 0.28;
        const y = 1.05 + Math.sin(u * Math.PI) * 0.35 + (hash01(this.semilla + s * 29) - 0.5) * 0.14;
        const tam = 0.78 + hash01(this.semilla + b * 19 + s * 31) * 0.44;
        const espera = (b * 0.04) + u * 0.05;
        idx = this.emiteChispa(
          idx,
          ax + dx * u + nx * arco, y, az + dz * u + nz * arco,
          nx * (hash01(this.semilla + s * 37) - 0.5) * 0.8, 0.25, nz * (hash01(this.semilla + s * 41) - 0.5) * 0.8,
          tam, espera, 0.44, (s % 2) * 0.785, 1.4
        );
      }
      // Estallido principal en cada rival (recuerda al anillo de chispas de prueba-27-dic)
      idx = this.emiteChispa(idx, tx, 1.15, tz, 0, 0, 0, 1.65, b * 0.04, 0.28, 0, 0.7);
      for (let k = 0; k < porBlanco; k++) {
        const ang = (k / porBlanco) * Math.PI * 2 + hash01(this.semilla + b * 13 + k * 5) * 0.3;
        const r0 = 0.3;
        const spd = 2.6 + hash01(this.semilla + b * 23 + k * 11) * 1.9;
        idx = this.emiteChispa(
          idx,
          tx + Math.cos(ang) * r0, 1.0 + (hash01(this.semilla + k * 7) - 0.3) * 0.35, tz + Math.sin(ang) * r0,
          Math.cos(ang) * spd, 0.5 + hash01(this.semilla + k * 17) * 0.9, Math.sin(ang) * spd,
          0.68 + hash01(this.semilla + b * 29 + k * 3) * 0.36,
          b * 0.03, 0.46, ang * 0.4, (k % 2 === 0 ? 1 : -1) * 1.8
        );
      }
      ax = tx; az = tz;
    }

    this.chispaPoints.visible = idx > 0;
    (this.chispaGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.chispaGeo.getAttribute('aTam') as THREE.BufferAttribute).needsUpdate = true;
    (this.chispaGeo.getAttribute('aAlfa') as THREE.BufferAttribute).needsUpdate = true;
    (this.chispaGeo.getAttribute('aGiro') as THREE.BufferAttribute).needsUpdate = true;
  }

  private calculaNormales(n: number): void {
    for (let i = 0; i < n; i++) {
      let hasPrev = false, hasNext = false;
      if (i > 0) {
        _segPrev.set(this.ptsX[i] - this.ptsX[i - 1], this.ptsY[i] - this.ptsY[i - 1], this.ptsZ[i] - this.ptsZ[i - 1]);
        if (_segPrev.lengthSq() > 1e-6) { _latPrev.crossVectors(_segPrev, _camDir); if (_latPrev.lengthSq() > 1e-6) { _latPrev.normalize(); hasPrev = true; } }
      }
      if (i < n - 1) {
        _segNext.set(this.ptsX[i + 1] - this.ptsX[i], this.ptsY[i + 1] - this.ptsY[i], this.ptsZ[i + 1] - this.ptsZ[i]);
        if (_segNext.lengthSq() > 1e-6) { _latNext.crossVectors(_segNext, _camDir); if (_latNext.lengthSq() > 1e-6) { _latNext.normalize(); hasNext = true; } }
      }
      if (hasPrev && hasNext) {
        _lat.set(_latPrev.x + _latNext.x, _latPrev.y + _latNext.y, _latPrev.z + _latNext.z);
        if (_lat.lengthSq() < 1e-5) _lat.copy(_latNext);
        else {
          _lat.normalize();
          const d = Math.max(0.55, _lat.dot(_latNext)); // limite de inglete para no crear picos
          _lat.multiplyScalar(Math.min(1.6, 1 / d));
        }
      } else if (hasNext) _lat.copy(_latNext);
      else if (hasPrev) _lat.copy(_latPrev);
      else _lat.set(1, 0, 0);
      this.normX[i] = _lat.x;
      this.normY[i] = _lat.y;
      this.normZ[i] = _lat.z;
    }
  }

  private empujaPolilinea(n: number, anchoIni: number, anchoFin: number, alfaBase: number, tipo: number): void {
    if (n < 2) return;
    this.calculaNormales(n);
    for (let i = 0; i < n - 1; i++) {
      if (this.quadCount >= MAX_QUADS) return;
      const x0 = this.ptsX[i], y0 = this.ptsY[i], z0 = this.ptsZ[i];
      const x1 = this.ptsX[i + 1], y1 = this.ptsY[i + 1], z1 = this.ptsZ[i + 1];

      const u0 = i / (n - 1);
      const u1 = (i + 1) / (n - 1);
      const w0 = (anchoIni + (anchoFin - anchoIni) * u0) * 0.5;
      const w1 = (anchoIni + (anchoFin - anchoIni) * u1) * 0.5;

      const v = this.quadCount * 4;
      const p3 = v * 3;
      this.pos[p3]     = x0 - this.normX[i] * w0;     this.pos[p3 + 1]  = y0 - this.normY[i] * w0;     this.pos[p3 + 2]  = z0 - this.normZ[i] * w0;
      this.pos[p3 + 3] = x0 + this.normX[i] * w0;     this.pos[p3 + 4]  = y0 + this.normY[i] * w0;     this.pos[p3 + 5]  = z0 + this.normZ[i] * w0;
      this.pos[p3 + 6] = x1 - this.normX[i + 1] * w1; this.pos[p3 + 7]  = y1 - this.normY[i + 1] * w1; this.pos[p3 + 8]  = z1 - this.normZ[i + 1] * w1;
      this.pos[p3 + 9] = x1 + this.normX[i + 1] * w1; this.pos[p3 + 10] = y1 + this.normY[i + 1] * w1; this.pos[p3 + 11] = z1 + this.normZ[i + 1] * w1;

      const u2 = v * 2;
      this.uv[u2] = 0; this.uv[u2 + 1] = u0;
      this.uv[u2 + 2] = 1; this.uv[u2 + 3] = u0;
      this.uv[u2 + 4] = 0; this.uv[u2 + 5] = u1;
      this.uv[u2 + 6] = 1; this.uv[u2 + 7] = u1;

      this.datos[u2] = alfaBase; this.datos[u2 + 1] = tipo;
      this.datos[u2 + 2] = alfaBase; this.datos[u2 + 3] = tipo;
      this.datos[u2 + 4] = alfaBase; this.datos[u2 + 5] = tipo;
      this.datos[u2 + 6] = alfaBase; this.datos[u2 + 7] = tipo;

      this.quadCount++;
    }
  }

  private construyeGeometria(): void {
    this.quadCount = 0;
    if (this.modo === 'A') {
      this.construyeRayoA();
    } else if (this.modo === 'B') {
      this.construyeLatigoB();
    }
    this.cintaMesh.visible = this.quadCount > 0;
    this.cintaGeo.setDrawRange(0, this.quadCount * 6);
    if (this.quadCount > 0) {
      (this.cintaGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (this.cintaGeo.getAttribute('uv') as THREE.BufferAttribute).needsUpdate = true;
      (this.cintaGeo.getAttribute('aDatos') as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private construyeRayoA(): void {
    const p = this.t / this.dur;
    const alfa = liso(0, 0.06, p) * (1 - liso(0.45, 1, p));
    const anchoEsc = 1 - 0.5 * liso(0.45, 1, p);
    const paso = this.reducido ? 0 : Math.floor(this.t / 0.07);
    const N = 8;

    for (let b = 0; b < this.numBlancos; b++) {
      const tx = this.blancos[b].x, tz = this.blancos[b].z;
      const dx = tx - this.ox, dz = tz - this.oz;
      const len = Math.max(0.01, Math.hypot(dx, dz));
      const nx = -dz / len, nz = dx / len;
      const ux = dx / len, uz = dz / len;

      let prevSign = b % 2 === 0 ? 1 : -1;
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        let ox = 0, oy = 0;
        if (i > 0 && i < N) {
          // Desplazamiento irregular (no resorte regular): parece relampago real
          const r1 = hash01(this.semilla + b * 97 + i * 19 + paso * 53);
          const flip = r1 > 0.35 ? -1 : 1;
          prevSign *= flip;
          const amp = (0.24 + 0.42 * hash01(this.semilla + b * 61 + i * 37 + paso * 29)) * Math.sin(u * Math.PI);
          ox = prevSign * amp;
          oy = (hash01(this.semilla + b * 41 + i * 23 + paso * 31) - 0.25) * 0.46 * Math.sin(u * Math.PI);
        }
        this.ptsX[i] = this.ox + dx * u + nx * ox;
        this.ptsY[i] = 1.15 - 0.1 * u + oy;
        this.ptsZ[i] = this.oz + dz * u + nz * ox;
      }
      this.empujaPolilinea(N + 1, 0.28 * anchoEsc, 0.23 * anchoEsc, alfa, 0);

      // Dos o tres ramas cortas (sin ramas con efectos reducidos)
      if (!this.reducido) {
        const numRamas = 2 + (b % 2);
        const nIdx = [2, 4, 6];
        for (let r = 0; r < numRamas; r++) {
          const ni = nIdx[r];
          this.ramX[r] = this.ptsX[ni];
          this.ramY[r] = this.ptsY[ni];
          this.ramZ[r] = this.ptsZ[ni];
        }
        for (let r = 0; r < numRamas; r++) {
          const lado = (r + b) % 2 === 0 ? 1 : -1;
          const largo = 1.05 + hash01(this.semilla + b * 31 + r * 17 + paso * 13) * 0.65;
          const ang = lado * (0.64 + hash01(this.semilla + r * 29 + paso * 7) * 0.38);
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const bdx = ux * ca - uz * sa;
          const bdz = ux * sa + uz * ca;
          const bnx = -bdz, bnz = bdx;
          this.ptsX[0] = this.ramX[r]; this.ptsY[0] = this.ramY[r]; this.ptsZ[0] = this.ramZ[r];
          for (let s = 1; s <= 3; s++) {
            const su = s / 3;
            const desv = (hash01(this.semilla + b * 11 + r * 43 + s * 7 + paso * 19) - 0.5) * 0.36;
            this.ptsX[s] = this.ramX[r] + bdx * largo * su + bnx * desv;
            this.ptsY[s] = this.ramY[r] + (hash01(this.semilla + r * 13 + s * 5) - 0.4) * 0.24 * su;
            this.ptsZ[s] = this.ramZ[r] + bdz * largo * su + bnz * desv;
          }
          this.empujaPolilinea(4, 0.16 * anchoEsc, 0.03 * anchoEsc, alfa * 0.94, 1);
        }
      }
    }
  }

  private construyeLatigoB(): void {
    const p = this.t / this.dur;
    // Puntos de anclaje: Sela -> t0 -> t1 -> ...
    const numAnch = 1 + this.numBlancos;
    this.ancX[0] = this.ox; this.ancZ[0] = this.oz;
    for (let i = 0; i < this.numBlancos; i++) {
      this.ancX[i + 1] = this.blancos[i].x;
      this.ancZ[i + 1] = this.blancos[i].z;
    }

    let totalPts = 0;
    if (this.numBlancos === 1) {
      // Un solo rival: curva en S fluida que azota pasando ligeramente al blanco
      const x0 = this.ancX[0], z0 = this.ancZ[0];
      const x1 = this.ancX[1], z1 = this.ancZ[1];
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.max(0.01, Math.hypot(dx, dz));
      const nx = -dz / len, nz = dx / len;
      const pasos = 26;
      for (let s = 0; s <= pasos; s++) {
        const u = s / pasos;
        const arco = Math.sin(u * Math.PI * 1.6) * 0.85 * (1 - 0.18 * u);
        const onda = this.reducido ? 0 : Math.sin(u * Math.PI * 3.0 - p * 14) * 0.18 * Math.sin(u * Math.PI);
        this.ptsX[totalPts] = x0 + dx * u + nx * (arco + onda);
        this.ptsY[totalPts] = 1.12 + Math.sin(u * Math.PI) * 0.42;
        this.ptsZ[totalPts] = z0 + dz * u + nz * (arco + onda);
        totalPts++;
      }
    } else {
      // Varios rivales: spline Catmull-Rom suave con curva lateral por tramo (sin codo brusco)
      const porTramo = 14;
      for (let seg = 0; seg < numAnch - 1; seg++) {
        const iA = Math.max(0, seg - 1);
        const iB = seg;
        const iC = seg + 1;
        const iD = Math.min(numAnch - 1, seg + 2);
        const ax = this.ancX[iA], az = this.ancZ[iA];
        const bx = this.ancX[iB], bz = this.ancZ[iB];
        const cx = this.ancX[iC], cz = this.ancZ[iC];
        const dx = this.ancX[iD], dz = this.ancZ[iD];
        const sx = cx - bx, sz = cz - bz;
        const slen = Math.max(0.01, Math.hypot(sx, sz));
        const nx = -sz / slen, nz = sx / slen;
        const lado = seg % 2 === 0 ? 1 : -1;
        const bow = Math.min(0.95, 0.52 + slen * 0.14);

        const startS = seg === 0 ? 0 : 1;
        for (let s = startS; s <= porTramo; s++) {
          if (totalPts >= 120) break;
          const u = s / porTramo;
          const u2 = u * u, u3 = u2 * u;
          const px = 0.5 * (2 * bx + (-ax + cx) * u + (2 * ax - 5 * bx + 4 * cx - dx) * u2 + (-ax + 3 * bx - 3 * cx + dx) * u3);
          const pz = 0.5 * (2 * bz + (-az + cz) * u + (2 * az - 5 * bz + 4 * cz - dz) * u2 + (-az + 3 * bz - 3 * cz + dz) * u3);
          const arco = Math.sin(u * Math.PI) * bow * lado;
          const onda = this.reducido ? 0 : Math.sin(u * Math.PI * 2.5 - p * 14 + seg * 1.9) * 0.16 * Math.sin(u * Math.PI);
          this.ptsX[totalPts] = px + nx * (arco + onda);
          this.ptsY[totalPts] = 1.12 + Math.sin(u * Math.PI) * 0.42;
          this.ptsZ[totalPts] = pz + nz * (arco + onda);
          totalPts++;
        }
      }
    }
    if (totalPts < 2) return;

    // Cabeza rapida (0 -> 0.22) que recorre la cadena y cola suave (0.34 -> 1.0)
    const head = liso(0, 0.22, p);
    const tail = liso(0.34, 1.0, p);
    const i0 = Math.max(0, Math.min(totalPts - 2, Math.floor(tail * (totalPts - 1))));
    const i1 = Math.max(i0 + 1, Math.min(totalPts - 1, Math.ceil(head * (totalPts - 1))));
    const alfa = liso(0, 0.05, p) * (1 - liso(0.55, 1, p));
    const sub = i1 - i0 + 1;
    if (sub < 2) return;

    // Copia la subcurva al inicio para usar normales con inglete suaves
    for (let i = 0; i < sub; i++) {
      this.ptsX[i] = this.ptsX[i0 + i];
      this.ptsY[i] = this.ptsY[i0 + i];
      this.ptsZ[i] = this.ptsZ[i0 + i];
    }
    this.calculaNormales(sub);

    for (let i = 0; i < sub - 1; i++) {
      if (this.quadCount >= MAX_QUADS) return;
      const x0 = this.ptsX[i], y0 = this.ptsY[i], z0 = this.ptsZ[i];
      const x1 = this.ptsX[i + 1], y1 = this.ptsY[i + 1], z1 = this.ptsZ[i + 1];

      const u0 = i / (sub - 1);
      const u1 = (i + 1) / (sub - 1);
      // Perfil esbelto de latigo: cola fina (0.07), cuerpo vivo (0.28), punta afilada (0.04)
      const w0 = (0.04 + 0.24 * Math.sin(Math.pow(u0, 0.8) * Math.PI)) * 0.5;
      const w1 = (0.04 + 0.24 * Math.sin(Math.pow(u1, 0.8) * Math.PI)) * 0.5;
      const a0 = alfa * liso(0, 0.14, u0);
      const a1 = alfa * liso(0, 0.14, u1);

      const v = this.quadCount * 4;
      const p3 = v * 3;
      this.pos[p3]     = x0 - this.normX[i] * w0;     this.pos[p3 + 1]  = y0 - this.normY[i] * w0;     this.pos[p3 + 2]  = z0 - this.normZ[i] * w0;
      this.pos[p3 + 3] = x0 + this.normX[i] * w0;     this.pos[p3 + 4]  = y0 + this.normY[i] * w0;     this.pos[p3 + 5]  = z0 + this.normZ[i] * w0;
      this.pos[p3 + 6] = x1 - this.normX[i + 1] * w1; this.pos[p3 + 7]  = y1 - this.normY[i + 1] * w1; this.pos[p3 + 8]  = z1 - this.normZ[i + 1] * w1;
      this.pos[p3 + 9] = x1 + this.normX[i + 1] * w1; this.pos[p3 + 10] = y1 + this.normY[i + 1] * w1; this.pos[p3 + 11] = z1 + this.normZ[i + 1] * w1;

      const u2 = v * 2;
      this.uv[u2] = 0; this.uv[u2 + 1] = u0;
      this.uv[u2 + 2] = 1; this.uv[u2 + 3] = u0;
      this.uv[u2 + 4] = 0; this.uv[u2 + 5] = u1;
      this.uv[u2 + 6] = 1; this.uv[u2 + 7] = u1;

      this.datos[u2] = a0; this.datos[u2 + 1] = 2;
      this.datos[u2 + 2] = a0; this.datos[u2 + 3] = 2;
      this.datos[u2 + 4] = a1; this.datos[u2 + 5] = 2;
      this.datos[u2 + 6] = a1; this.datos[u2 + 7] = 2;

      this.quadCount++;
    }
  }
}
