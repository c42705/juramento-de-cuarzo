import * as THREE from 'three';
import type { Elemento } from '../data/combos';
import { ATLAS_FORMAS, CODIGO_FORMA, FORMA, GLSL_FIGURA, GLSL_LISA, configDeElemento, resuelveElemento, resuelveForma, type ConfigElemento, type Forma } from './formas';

/** Efectos propios de las armas legendarias: motas lisas (una sola llamada de dibujo), columnas de fuego,
 *  puas de hielo o cuarzo que brotan del suelo, cortes nocturnos y circulos de runas. Todo con reserva fija. */
export const NUM_ELEM: Record<Elemento, number> = { acero: 0, fuego: 1, escarcha: 2, noche: 3, cuarzo: 4 };
const COL: Record<Elemento, [number, number]> = {
  acero: [0xdfe6ee, 0xffffff], fuego: [0xff6a14, 0xffd873], escarcha: [0x4fd2ff, 0xeafcff], noche: [0x9a3cff, 0xf0c8ff], cuarzo: [0x6fe9f5, 0xffffff],
};
const MOTAS = 760;
const BLANCO = new THREE.Color(0xffffff);

const MV = `
  attribute vec4 aDato; attribute vec3 aColor; attribute vec3 aVel; attribute vec2 aExtra;
  varying vec4 vD; varying vec3 vC; varying float vAng; varying float vGiro; varying float vBrillo; uniform float uAlto;
  void main() {
    vD = aDato; vC = aColor; vGiro = aExtra.x; vBrillo = aExtra.y;
    vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p;
    gl_PointSize = aDato.y < 1.0 ? max(3.0, aDato.z * uAlto / -p.z) : 0.0;
    float ang = aDato.w * 6.2831853 + aDato.y * aExtra.x * 6.2831853;
    if (aDato.x > 101.5 && aDato.x < 102.5) {
      vec4 p1 = modelViewMatrix * vec4(position + aVel * 0.08, 1.0);
      vec4 c0 = projectionMatrix * p, c1 = projectionMatrix * p1;
      vec2 sd = c1.xy / max(c1.w, 0.0001) - c0.xy / max(c0.w, 0.0001); sd.y = -sd.y;
      if (dot(sd, sd) > 1e-12) ang = atan(sd.y, sd.x);
    }
    vAng = ang;
  }
`;
const MF = `
  uniform sampler2D uFormas;
  varying vec4 vD; varying vec3 vC; varying float vAng; varying float vGiro; varying float vBrillo;
  ${GLSL_LISA}
  ${GLSL_FIGURA}
  void main() {
    if (vD.y >= 1.0) discard; float cod = floor(vD.x + 0.5); vec2 q = gl_PointCoord;
    if (cod < 50.0) {
      vec2 fg = figura(cod, q, vAng); if (fg.y < 0.02) discard;
      gl_FragColor = vec4((vC * (0.35 + 0.75 * fg.x) + vC * liso(0.7, 1.0, fg.x) * 0.5) * vBrillo, fg.y);
    } else {
      vec2 fw = formaLisa(cod - 100.0, q * 2.0 - 1.0, vD.y, fract(vD.w), vAng, vGiro, vD.y * vGiro);
      if (fw.x + fw.y < 0.004) discard;
      gl_FragColor = vec4((vC * (fw.x * 0.9) + vec3(1.0) * fw.y) * vBrillo, clamp(fw.x * 0.9 + fw.y, 0.0, 1.0));
    }
  }
`;
/** Ruido de valor ya calculado: 64x64 al azar, interpolado por la GPU. Mucho mas barato que calcularlo por pixel. */
export const RUIDO = (() => {
  const d = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 256;
  const t = new THREE.DataTexture(d, 64, 64);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();
const PV = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const PF = `
  uniform float uT, uTipo, uSem; uniform vec3 uA, uB; varying vec2 vUv;
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSem) * 43758.5453); }
  uniform sampler2D uN; float ruido(vec2 p) { return texture2D(uN, (p + uSem) / 64.0).r; }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
  float liso(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
  void main() {
    vec2 u = vUv, p = u * 2.0 - 1.0; float k = 0.0, luz = 0.0, alfa = 1.0;
    if (uTipo < 0.5) { // columna de fuego
      float sube = 1.0 - pow(1.0 - min(uT * 2.8, 1.0), 3.0), baja = smoothstep(0.42, 1.0, uT), y = u.y / max(sube, 0.02);
      if (y > 1.04 || y < -0.03) discard;
      float lim = 0.86 * (1.0 - clamp(y, 0.0, 1.0)) + 0.62;
      float n1 = ruido(vec2(p.x * 1.6 + uSem, u.y * 3.0 - uT * 6.5)), n2 = ruido(vec2(p.x * 4.2, u.y * 6.0 - uT * 13.0)) * 0.62 + ruido(vec2(p.x * 9.0 + 7.0, u.y * 12.0 - uT * 21.0)) * 0.38;
      float x = p.x + (n1 - 0.5) * 1.3 * y, w = 0.80 * smoothstep(-0.10, 0.16, y) * pow(max(1.0 - y, 0.0), 0.62) * (1.0 - baja * 0.55);
      k = 1.0 - abs(x) / max(w, 0.02) - (1.0 - n2) * (0.12 + y * 1.05 + baja * 1.3) + 0.12;
      float aa = max(fwidth(k) * 0.8, 0.008), aux = max(fwidth(u.y) * 0.8, 0.004);
      float mask = smoothstep(-aa, aa, k) * liso(1.02, 0.98, y) * liso(-0.03, 0.02, y) * liso(lim + aux, lim - aux, abs(p.x));
      if (mask < 0.004) discard;
      vec3 c = mix(vec3(0.46, 0.05, 0.02), vec3(0.86, 0.20, 0.03), smoothstep(0.10 - aa, 0.10 + aa, k));
      c = mix(c, uA, smoothstep(0.27 - aa, 0.27 + aa, k));
      c = mix(c, vec3(1.0, 0.70, 0.22), smoothstep(0.46 - aa, 0.46 + aa, k));
      c = mix(c, vec3(1.0, 0.93, 0.66), smoothstep(0.68 - aa, 0.68 + aa, k));
      gl_FragColor = vec4(c * (0.74 - baja * 0.25) * mask, mix(0.75, 1.0, smoothstep(0.10 - aa, 0.10 + aa, k)) * mask); return;
    } else if (uTipo < 1.5) { // circulo de runas en el suelo
      float r = length(p), a = atan(p.y, p.x) + uT * 0.9, s = a * 12.0 / 6.28318, c = fract(s) - 0.5; float ab = smoothstep(0.0, 0.25, uT);
      float aa = max(fwidth(r) * 0.8, 0.004);
      luz = liso(0.022, 0.0, abs(r - 0.94)) + liso(0.014, 0.0, abs(r - 0.70)) + liso(0.014, 0.0, abs(r - 0.34));
      vec2 g = vec2(c * 3.0, (r - 0.82) * 12.0); float id = floor(s), ag = max(fwidth(g.x) * 0.8, 0.01);
      float trazo = 1.0 - smoothstep(0.10 - ag, 0.10 + ag, abs(g.x + (h2(vec2(id, 1.0)) - 0.5) * g.y));
      float palo = (1.0 - smoothstep(0.16 - ag, 0.16 + ag, abs(g.y - h2(vec2(id, 2.0)) + 0.5))) * (1.0 - smoothstep(0.42 - ag, 0.42 + ag, abs(g.x)));
      luz += (trazo + palo) * (1.0 - smoothstep(0.8 - ag, 0.8 + ag, abs(g.y))) * 0.9;
      if (r < 0.72 && r > 0.30) for (int i = 0; i < 6; i++) { float q = float(i) * 1.0472 - uT * 1.4; luz += liso(0.014, 0.0, seg(p, vec2(cos(q), sin(q)) * 0.70, vec2(cos(q + 2.0944), sin(q + 2.0944)) * 0.70)) * 0.6; }
      float ang = fract((atan(p.y, p.x) + 3.14159) / 6.28318), aaA = max(fwidth(ang) * 0.8, 0.004);
      luz *= liso(ab + aaA, ab - aaA, ang) * (1.0 - smoothstep(0.6, 1.0, uT)); luz += exp(-r * 3.0) * 0.16 * (1.0 - uT);
    } else if (uTipo < 2.5) { // corte: filo largo que cruza la pantalla y se afina
      float L = min(uT * 5.0, 1.0), w = pow(max(0.0, 1.0 - abs(p.x)), 0.55) * (1.0 - smoothstep(0.12, 1.0, uT));
      float fx = max(fwidth(u.x) * 1.2, 0.002);
      float enL = 1.0 - smoothstep(L - fx, L + fx, u.x);
      float d = abs(p.y) / max(w * 0.55, 0.001);
      float aa = max(fwidth(d) * 0.8, 0.008);
      if (u.x > L + fx * 2.0 || d > 1.0 + aa * 2.0) discard;
      luz = (liso(0.32 + aa, 0.32 - aa, d) * 1.3 + max(0.0, 1.0 - d) * 0.8) * liso(1.0 + aa, 1.0 - aa, d); alfa = enL;
    } else { // marca en el suelo: brasa, escarcha o sombra que se apaga
      float r = length(p); float am = max(fwidth(r) * 0.8, 0.006); if (r > 0.98 + am) discard;
      float n = ruido(p * 3.4) * 0.6 + ruido(p * 8.0) * 0.4; float d = smoothstep(0.95, 0.35, r + (n - 0.5) * 0.7); float v = smoothstep(0.07, 0.0, abs(n - 0.5));
      luz = d * (v * 1.1 + 0.16) * (1.0 - smoothstep(0.3, 1.0, uT)) * liso(0.98 + am, 0.98 - am, r);
    }
    if (luz < 0.03 || alfa < 0.004) discard;
    gl_FragColor = vec4(mix(uA, uB, clamp(luz * 0.8 - 0.2, 0.0, 1.0)) * min(luz, 1.4) * (uTipo < 1.5 ? 0.42 : uTipo < 2.5 ? 0.8 : 0.4), alfa);
  }
`;

interface Mota { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; vida: number; g: number; freno: number; onda: number; modo: number; rebotes: number; parado: boolean; giroFijo: number; giroCfg: number }
interface Pieza { m: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; t: number; vida: number; espera: number }
interface Pico { x: number; z: number; yaw: number; incl: number; alto: number; ancho: number; t: number; vida: number; espera: number; roto: boolean; color: THREE.Color }

export class LegendVfx {
  readonly group = new THREE.Group();
  private readonly motas: Mota[] = [];
  private readonly geo = new THREE.BufferGeometry();
  private readonly pos = new Float32Array(MOTAS * 3);
  private readonly dato = new Float32Array(MOTAS * 4);
  private readonly col = new Float32Array(MOTAS * 3);
  private readonly vel = new Float32Array(MOTAS * 3);
  private readonly extra = new Float32Array(MOTAS * 2);
  private readonly puntos: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly piezas: Pieza[] = [];
  private readonly picos: Pico[] = [];
  private readonly picoMesh: THREE.InstancedMesh;
  private readonly tmp = new THREE.Object3D();
  private readonly c = new THREE.Color();
  private sig = 0;
  private sigPico = 0;
  private aura = 0;
  private motasSucias = false;
  private accDestello = 0;
  /** Al romperse un pico: esquirlas */
  alRomper?: (x: number, y: number, z: number, color: number) => void;

  constructor(private readonly billboard: THREE.Quaternion) {
    for (let i = 0; i < MOTAS; i++) {
      this.motas.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, vida: 0, g: 0, freno: 0, onda: 0, modo: 0, rebotes: 0, parado: false, giroFijo: 0, giroCfg: 1 });
      this.dato[i * 4 + 1] = 1;
      this.extra[i * 2] = 1; this.extra[i * 2 + 1] = 1;
    }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aDato', new THREE.BufferAttribute(this.dato, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aVel', new THREE.BufferAttribute(this.vel, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aExtra', new THREE.BufferAttribute(this.extra, 2).setUsage(THREE.DynamicDrawUsage));
    this.puntos = new THREE.Points(this.geo, new THREE.ShaderMaterial({ vertexShader: MV, fragmentShader: MF, uniforms: { uAlto: { value: 900 }, uFormas: { value: ATLAS_FORMAS } }, transparent: true, depthWrite: false }));
    this.puntos.frustumCulled = false;
    this.puntos.renderOrder = 42;
    this.group.add(this.puntos);
    const plano = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(plano, new THREE.ShaderMaterial({ vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uN: { value: RUIDO }, uT: { value: 0 }, uTipo: { value: 0 }, uSem: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } } }));
      m.visible = false;
      this.group.add(m);
      this.piezas.push({ m, t: 0, vida: 0, espera: 0 });
    }
    // cristal de seis caras con punta: cada cara con su tono y el filo mas claro hacia arriba
    const v: number[] = [], vc: number[] = [], P = (a: number, y: number, rr: number): [number, number, number] => [Math.cos(a) * rr, y, Math.sin(a) * rr];
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * 6.2832, a1 = ((i + 1) / 6) * 6.2832, tono = [0.42, 0.95, 0.62, 1.25, 0.5, 0.8][i], h0 = 0.62 + (i % 2) * 0.12, h1 = 0.62 + ((i + 1) % 2) * 0.12, A = P(a0, 0, 0.12), B = P(a1, 0, 0.12), C = P(a1, h1, 0.17), D = P(a0, h0, 0.17), T: [number, number, number] = [0.02, 1, 0];
      for (const [q, luz] of [[A, 0.35], [C, 1], [B, 0.35], [A, 0.35], [D, 1], [C, 1], [D, 1.15], [T, 1.9], [C, 1.15]] as [number[], number][]) {
        v.push(q[0], q[1], q[2]);
        vc.push(tono * luz, tono * luz, Math.min(1.4, tono * luz * 1.08));
      }
    }
    const cono = new THREE.BufferGeometry();
    cono.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    cono.setAttribute('color', new THREE.Float32BufferAttribute(vc, 3));
    cono.computeVertexNormals();
    this.picoMesh = new THREE.InstancedMesh(cono, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.14, metalness: 0.05, emissive: 0x2a6a90, emissiveIntensity: 0.1, vertexColors: true, side: THREE.DoubleSide }), 64);
    this.picoMesh.frustumCulled = false;
    this.tmp.scale.setScalar(0);
    this.tmp.updateMatrix();
    for (let i = 0; i < 64; i++) {
      this.picos.push({ x: 0, z: 0, yaw: 0, incl: 0, alto: 0, ancho: 0, t: 0, vida: 0, espera: 0, roto: true, color: new THREE.Color() });
      this.picoMesh.setMatrixAt(i, this.tmp.matrix);
      this.picoMesh.setColorAt(i, this.c.setHex(0xffffff));
    }
    this.group.add(this.picoMesh);
  }

  private tocaDestello(proporcion: number): boolean {
    if (proporcion <= 0) return false;
    if (proporcion >= 1) return true;
    this.accDestello += proporcion;
    if (this.accDestello >= 1) { this.accDestello -= 1; return true; }
    return false;
  }

  private mota(codigo: number, cfg: ConfigElemento, x: number, y: number, z: number, vx: number, vy: number, vz: number, tam: number, vida: number, color: number, g = 0, freno = 1.6, onda = 0): void {
    const i = this.sig;
    this.sig = (i + 1) % MOTAS;
    const m = this.motas[i];
    m.modo = cfg.movimiento === 'sube' ? 1 : cfg.movimiento === 'cae' ? 2 : 0;
    m.rebotes = 0; m.parado = false; m.giroFijo = 0; m.giroCfg = cfg.giro;
    if (m.modo === 1) { // hielo: frena y sube despacio meciendose
      g = -0.35; freno = 2.4; onda = Math.max(onda, 1.1);
      vy = Math.max(0.25, Math.abs(vy) * 0.25 + 0.25 + Math.random() * 0.5);
      vx *= 0.55; vz *= 0.55;
    } else if (m.modo === 2) { // cuarzo: cae, rebota una vez y se queda en el suelo
      g = 9.2; freno = 0.5; onda = 0;
      vy = Math.max(0.4, vy);
    }
    m.x = x; m.y = y; m.z = z; m.vx = vx; m.vy = vy; m.vz = vz; m.t = 0; m.vida = vida * cfg.duracion; m.g = g; m.freno = freno; m.onda = onda;
    this.dato.set([codigo, 0, tam * cfg.tamano, Math.random() * 10], i * 4);
    this.extra[i * 2] = cfg.giro; this.extra[i * 2 + 1] = cfg.brillo;
    this.c.setHex(color);
    this.col.set([this.c.r, this.c.g, this.c.b], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.motasSucias = true;
  }

  /** Motas del elemento con direccion preferente */
  soltar(el: Elemento, x: number, y: number, z: number, n: number, dx = 0, dy = 0, fuerza = 1, radio = 0.2): void {
    const [a, b] = COL[el], R = Math.random;
    const res = resuelveElemento(el);
    const cfg = res.cfg, cod = res.codigo, total = Math.max(0, Math.round(n * cfg.cantidad));
    for (let i = 0; i < total; i++) {
      const ang = R() * 6.283, v = (0.5 + R()) * fuerza, ox = Math.cos(ang) * radio * R(), oz = Math.sin(ang) * radio * R();
      const destello = this.tocaDestello(cfg.destellos);
      const codigo = destello ? CODIGO_FORMA.destello : cod;
      const colorCfg = destello ? cfg.colorDestello : cfg.color;
      const c = colorCfg !== undefined ? colorCfg : (R() < 0.35 ? b : a);
      const esMov = cfg.movimiento !== 'normal';
      const tamFactor = esMov && !destello && res.codigo === CODIGO_FORMA.cristal ? 52 / 64 : 1;
      const vidaBase = esMov ? 0.9 + R() * 0.85 : 0;
      if (el === 'fuego') this.mota(codigo, cfg, x + ox, y + (R() - 0.5) * radio, z + oz, dx * v + Math.cos(ang) * 0.9 * v, dy * v + 0.8 + R() * 1.6, Math.sin(ang) * 0.5 * v, (0.16 + R() * 0.26) * tamFactor, 0.35 + R() * 0.5, c, -2.2, 2.2, 1.2);
      else if (el === 'escarcha') this.mota(codigo, cfg, x + ox, y + (R() - 0.5) * radio, z + oz, dx * v + Math.cos(ang) * 1.3 * v, dy * v + R() * 1.6, Math.sin(ang) * 0.8 * v, (0.13 + R() * 0.2) * tamFactor, esMov ? vidaBase : 0.6 + R() * 0.8, c, 1.5, 2.4, 0.8);
      else if (el === 'noche') this.mota(codigo, cfg, x + ox, y + (R() - 0.5) * radio, z + oz, dx * v + Math.cos(ang) * 1.1 * v, dy * v + 0.3 + R(), Math.sin(ang) * 0.7 * v, (0.15 + R() * 0.24) * tamFactor, 0.45 + R() * 0.6, c, -0.8, 2.6, 2.2);
      else if (el === 'cuarzo') this.mota(codigo, cfg, x + ox, y + (R() - 0.5) * radio, z + oz, dx * v + Math.cos(ang) * 1.6 * v, dy * v + R() * 2, Math.sin(ang) * v, (0.16 + R() * 0.24) * tamFactor, esMov ? vidaBase : 0.35 + R() * 0.4, c, 1.2, 2.2);
      else this.mota(codigo, cfg, x + ox, y, z + oz, dx * v * 1.6 + Math.cos(ang) * 2.2 * v, dy * v + R() * 3, Math.sin(ang) * v, (0.1 + R() * 0.1) * tamFactor, esMov ? vidaBase : 0.22 + R() * 0.25, colorCfg !== undefined ? c : (R() < 0.5 ? 0xffd890 : a), 9, 0.8);
    }
  }

  /** Ceniza que el viento arrastra de lado, mezclada con lo que era el custodio: cristal, plumas y hielo, o brasas y oro */
  ceniza(x: number, y: number, z: number, viento: number, color: number, quien: string): void {
    const R = Math.random, v = 1.6 + R() * 3.4, k = R();
    let res = resuelveForma('ceniza'), tam = 0.13 + R() * R() * 0.26, c = [0x575254, 0x79736f, 0x9d9690, 0xc4bcb4][Math.floor(R() * 4)];
    if (k < 0.34) {
      if (quien === 'maren') {
        if (k < 0.22) { res = resuelveForma('pluma'); c = this.c.setHex(color).lerp(BLANCO, 0.32).getHex(); tam = 0.26 + R() * 0.24; }
        else { res = resuelveForma('copo'); c = color; tam = 0.16 + R() * 0.14; }
      } else if (quien === 'rey_ciego') {
        if (k < 0.24) { res = resuelveForma('brasa'); c = color; } else { res = resuelveForma('chispa'); c = this.c.setHex(color).lerp(BLANCO, 0.4).getHex(); }
        tam = 0.16 + R() * 0.18;
      } else { res = resuelveForma(k < 0.26 ? 'esquirla' : 'brasa'); c = color; tam = 0.18 + R() * 0.22; }
    }
    this.mota(res.codigo, res.cfg, x, y, z + (R() - 0.4) * 0.5, viento * v, 0.25 + R() * 1.1, (R() - 0.5) * 0.9, tam, 1.2 + R() * 1.6, c, -0.35, -0.25, 1.6);
  }

  /** Energia que acude al custodio desde el suelo que lo rodea mientras recupera fuerzas */
  acude(x: number, y: number, z: number, radio: number, color: number, quien: string): void {
    const R = Math.random, a = R() * 6.283, r = radio * (0.7 + R() * 0.5), x0 = x + Math.cos(a) * r, z0 = z + Math.sin(a) * r * 0.8, y0 = 0.1 + R() * R() * 1.6, vida = 0.75 + R() * 0.5, k = R();
    const f: Forma = quien === 'maren' ? (k < 0.55 ? 'copo' : k < 0.75 ? 'pluma' : 'esquirla') : quien === 'rey_ciego' ? (k < 0.5 ? 'luna' : k < 0.8 ? 'brasa' : 'chispa') : k < 0.6 ? 'esquirla' : 'brasa';
    const res = resuelveForma(f);
    this.mota(res.codigo, res.cfg, x0, y0, z0, (x - x0) / vida, (y - y0) / vida, (z - z0) / vida, 0.2 + R() * 0.26, vida, R() < 0.25 ? 0xffffff : color, 0, 0, 0.7);
  }

  /** La hoja deja escapar su elemento, mas cuanto mas rapido corta */
  filo(el: Elemento, dt: number, punto: (u: number) => { x: number; y: number }, x: number, z: number, golpeando: boolean): void {
    if (el === 'acero') return;
    this.aura += dt * (golpeando ? 95 : el === 'cuarzo' ? 5 : 13);
    while (this.aura > 1) {
      this.aura -= 1;
      const p = punto(0.25 + Math.random() * 0.75);
      this.soltar(el, x + p.x, p.y, z + 0.14, 1, 0, 0, golpeando ? 0.7 : 0.18, 0.06);
    }
  }

  private pieza(tipo: number, x: number, y: number, z: number, w: number, h: number, vida: number, el: Elemento, espera = 0): Pieza {
    const p = this.piezas.find((q) => q.vida <= 0) ?? this.piezas.reduce((a, b) => (a.t / a.vida > b.t / b.vida ? a : b));
    p.t = 0; p.vida = vida; p.espera = espera;
    p.m.visible = espera <= 0;
    p.m.position.set(x, y, z);
    p.m.quaternion.copy(this.billboard);
    p.m.scale.set(w, h, 1);
    p.m.renderOrder = tipo === 1 || tipo === 3 ? 11 : 41;
    p.m.material.depthTest = tipo !== 2;
    p.m.material.blending = tipo === 0 ? THREE.NormalBlending : THREE.AdditiveBlending;
    const u = p.m.material.uniforms;
    u.uT.value = 0;
    u.uTipo.value = tipo;
    u.uSem.value = Math.random() * 40;
    u.uA.value.setHex(COL[el][0]);
    u.uB.value.setHex(COL[el][1]);
    return p;
  }
  columna(x: number, z: number, alto: number, espera = 0, marca = true): void {
    this.pieza(0, x, alto * 0.42, z, alto * 0.62, alto, 0.72, 'fuego', espera);
    if (marca) this.marca(x, z, alto * 0.8, 'fuego', espera);
  }
  runas(x: number, z: number, d: number, el: Elemento, vida = 1.1, y = 0.08): void {
    this.pieza(1, x, y, z, d, d, vida, el).m.rotation.set(-Math.PI / 2, 0, 0);
  }
  marca(x: number, z: number, d: number, el: Elemento, espera = 0): void {
    this.pieza(3, x, 0.06, z, d, d, 2.2, el, espera).m.rotation.set(-Math.PI / 2, 0, 0);
  }
  corte(x: number, y: number, z: number, largo: number, ang: number, el: Elemento, espera = 0): void {
    this.pieza(2, x, y, z + 0.4, largo, 0.34, 0.34, el, espera).m.rotateZ(ang);
  }
  pico(x: number, z: number, alto: number, haciaX: number, el: Elemento, espera = 0, vida = 1.1, color = COL[el][0], grosor = 1): void {
    const p = this.picos[this.sigPico];
    this.sigPico = (this.sigPico + 1) % this.picos.length;
    p.x = x; p.z = z; p.alto = alto; p.ancho = (0.8 + Math.random() * 0.6 + alto * 0.22) * grosor; p.yaw = Math.random() * 6; p.incl = -haciaX * (0.18 + Math.random() * 0.3); p.t = 0; p.vida = vida; p.espera = espera; p.roto = false;
    p.color.setHex(color).multiplyScalar(0.8 + Math.random() * 0.3).lerp(this.c.setHex(0xffffff), 0.12 + Math.random() * 0.2);
  }

  /** Cierre de cadena: cuanto mayor el nivel, mas grande */
  remate(el: Elemento, x: number, z: number, lado: number, nivel: number): void {
    const R = Math.random;
    if (el === 'fuego') {
      this.columna(x, z, 2.6 + nivel * 0.8, 0, false);
      this.marca(x, z, 3 + nivel, el);
      for (let i = 1; i < nivel + 1; i++) for (const s of [-1, 1]) this.columna(x + s * i * 1.05, z + (R() - 0.5) * 0.7, 2.4 - i * 0.2 + nivel * 0.3, i * 0.075, false);
      this.soltar(el, x, 0.6, z, 26 + nivel * 14, 0, 2.4, 2.4, 1.2);
    } else if (el === 'escarcha' || el === 'cuarzo') {
      const n = (el === 'escarcha' ? 9 : 6) + nivel * 4;
      for (let i = 0; i < n; i++) {
        const a = R() * 6.283, r = 0.25 + Math.sqrt(R()) * (0.9 + nivel * 0.45);
        this.pico(x + Math.cos(a) * r, z + Math.sin(a) * r * 0.75, (1.7 + nivel * 0.35) * (1.15 - r * 0.3) * (0.6 + R() * 0.6), Math.cos(a) * r, el, r * 0.07, 0.75 + R() * 0.4);
      }
      this.marca(x, z, 3 + nivel, el);
      this.soltar(el, x, 0.8, z, 22 + nivel * 12, 0, 1.4, 2.6, 1.1);
    } else if (el === 'noche') {
      this.runas(x, z, 3.2 + nivel * 0.7, el);
      for (let i = 0; i < 2 + nivel * 2; i++) this.corte(x + (R() - 0.5) * 0.5, 0.7 + R() * 1.1, z, 3 + R() * 1.6 + nivel * 0.4, (i % 2 ? 1 : -1) * (0.25 + R() * 0.8), el, i * 0.055);
      this.soltar(el, x, 1, z, 24 + nivel * 12, 0, 1.6, 2.4, 1);
    } else {
      this.corte(x, 1.1, z, 3 + nivel * 0.5, lado * 0.5, el);
      this.soltar(el, x, 0.7, z, 26 + nivel * 10, lado * 0.5, 1.4, 2.2, 0.5);
    }
  }

  /** El estado acaba de prender en un enemigo de altura `alto` */
  estado(el: Elemento, x: number, z: number, alto: number): void {
    const h = Math.min(alto, 4);
    if (el === 'fuego') { this.columna(x, z + 0.1, h * 1.15); this.soltar(el, x, h * 0.4, z + 0.2, 26, 0, 1.6, 1.8, h * 0.3); }
    else if (el === 'noche') { this.runas(x, z, h * 1.3, el, 1.4); this.soltar(el, x, h * 0.6, z + 0.2, 26, 0, 1, 1.8, h * 0.3); }
    else { for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; this.pico(x + Math.cos(a) * h * 0.26, z + Math.sin(a) * h * 0.2, h * (0.34 + Math.random() * 0.22), Math.cos(a), el, 0, 1.5); } this.marca(x, z, h * 1.3, el); this.soltar(el, x, h * 0.5, z + 0.2, 26, 0, 0.8, 2, h * 0.3); }
  }

  /** px: alto real de la imagen interna */
  escala(px: number): void {
    this.puntos.material.uniforms.uAlto.value = px;
  }

  update(dt: number): void {
    let hayMotas = false;
    for (let i = 0; i < MOTAS; i++) {
      const m = this.motas[i];
      if (m.vida <= 0) continue;
      hayMotas = true;
      m.t += dt;
      if (m.t >= m.vida) { m.vida = 0; this.dato[i * 4 + 1] = 1; continue; }
      if (!m.parado) {
        const f = Math.exp(-m.freno * dt);
        m.vx *= f; m.vz *= f; m.vy = m.vy * f - m.g * dt;
        m.x += (m.vx + Math.sin(m.t * 9 + i) * m.onda * 0.5) * dt; m.y += m.vy * dt; m.z += m.vz * dt;
        if (m.y < 0.05) {
          m.y = 0.05;
          if (m.modo === 2) {
            if (!m.rebotes && m.vy < -0.15) {
              m.rebotes = 1; m.vy = -m.vy * 0.36; m.vx *= 0.5; m.vz *= 0.5;
            } else {
              m.parado = true; m.vy = 0; m.vx = 0; m.vz = 0;
              m.giroFijo = this.extra[i * 2] * (m.t / m.vida);
            }
          } else m.vy *= -0.3;
        }
      }
      const frac = Math.min(1, m.t / m.vida);
      if (m.parado) {
        this.extra[i * 2] = m.giroCfg === 0 ? 0 : m.giroFijo / Math.max(0.0001, frac);
        this.motasSucias = true;
      }
      this.pos[i * 3] = m.x; this.pos[i * 3 + 1] = m.y; this.pos[i * 3 + 2] = m.z;
      this.vel[i * 3] = m.vx; this.vel[i * 3 + 1] = m.vy; this.vel[i * 3 + 2] = m.vz;
      this.dato[i * 4 + 1] = frac;
    }
    if (hayMotas || this.motasSucias) {
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.aDato.needsUpdate = true;
      this.geo.attributes.aVel.needsUpdate = true;
      if (this.motasSucias) {
        this.geo.attributes.aColor.needsUpdate = true;
        this.geo.attributes.aExtra.needsUpdate = true;
        this.motasSucias = false;
      }
    }
    for (const p of this.piezas) {
      if (p.vida <= 0) continue;
      if (p.espera > 0) { p.espera -= dt; p.m.visible = p.espera <= 0; continue; }
      p.t += dt;
      if (p.t >= p.vida) { p.vida = 0; p.m.visible = false; continue; }
      p.m.material.uniforms.uT.value = p.t / p.vida;
    }
    let algo = false;
    this.picos.forEach((p, i) => {
      if (p.vida <= 0) return;
      algo = true;
      if (p.espera > 0) { p.espera -= dt; return; }
      p.t += dt;
      const s = Math.min(1, p.t / 0.11), k = 1 + 0.22 * Math.sin(s * 3.14159) - 0, sale = s * k;
      if (p.t >= p.vida) {
        p.vida = 0;
        this.tmp.scale.setScalar(0);
        this.alRomper?.(p.x, p.alto * 0.4, p.z, p.color.getHex());
      } else this.tmp.scale.set(p.ancho * Math.min(1, sale * 1.3), Math.max(0.001, p.alto * sale), p.ancho * Math.min(1, sale * 1.3));
      this.tmp.position.set(p.x, -0.05, p.z);
      this.tmp.rotation.set(0.1, p.yaw, p.incl, 'ZXY');
      this.tmp.updateMatrix();
      this.picoMesh.setMatrixAt(i, this.tmp.matrix);
      this.picoMesh.setColorAt(i, p.color);
    });
    if (algo) {
      this.picoMesh.instanceMatrix.needsUpdate = true;
      if (this.picoMesh.instanceColor) this.picoMesh.instanceColor.needsUpdate = true;
    }
  }
}
