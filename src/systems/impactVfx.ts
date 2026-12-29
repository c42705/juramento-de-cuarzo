import * as THREE from 'three';
import { RUIDO } from './legendVfx';
import { escalaCantidad, factorGlobalVfx } from './presupuestoVfx';

/** Efectos de golpe en pixel art: medialuna, estocada, estallido, onda, polvo y esquirlas de cuarzo. Todo con reserva fija. */
type Kind = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11; // 0 medialuna, 1 estocada, 2 estallido, 3 onda, 4 polvo, 5 mellada, 6 vado doble, 7 daga cruz, 8 salino espuma, 9 ceniza pesada, 10 estoque linea, 11 grieta

const VERT = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const FRAG = `
  uniform float uT, uKind, uSeed, uA0, uA1, uElem;
  uniform vec3 uColor, uColor2;
  varying vec2 vUv;
  float h(float n) { return fract(sin(n * 127.1 + uSeed * 311.7) * 43758.5453); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
  uniform sampler2D uN; float noise(vec2 p) { return texture2D(uN, (p + uSeed * 3.7) / 64.0).r; }
  float liso(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p), a = atan(p.y, p.x), fade = 1.0 - uT, core = 0.0, body = 0.0, alfa = 1.0;
    if (uKind < 0.5) { // medialuna: barre de uA0 a uA1
      float head = clamp(uT * 2.6, 0.0, 1.0), tail = clamp((uT - 0.16) * 1.35, 0.0, 1.0);
      float medio = (uA0 + uA1) * 0.5; a = medio + mod(a - medio + 3.14159, 6.28318) - 3.14159; // admite arcos por debajo
      float u = (a - uA0) / (uA1 - uA0); float au = max(fwidth(u) * 1.5, 0.002);
      float mU = liso(tail - au, tail + au, u) * liso(head + au, head - au, u);
      if (mU < 0.002 || head - tail < 0.01) discard;
      float v = (u - tail) / max(head - tail, 0.01), w = pow(sin(3.14159 * min(1.0, v * 0.86)), 1.1), d = (0.96 - r);
      if (d < -0.03) discard;
      if (uElem > 0.5) { // cada elemento muerde el borde interior a su manera
        float q = uElem < 1.5 ? noise(vec2(a * 5.0 + uT * 3.0, d * 9.0 - uT * 8.0)) : uElem < 2.5 ? h(floor(a * 11.0)) : noise(vec2(a * 2.2 - uT * 4.0, d * 14.0)); w *= 0.62 + 0.95 * q;
      }
      float aa = max(fwidth(d) * 0.8, 0.006), mD = liso(-aa, aa, d);
      body = (liso(0.36 * w + aa, 0.36 * w - aa, d) * 0.34 + liso(0.2 * w + aa, 0.2 * w - aa, d) * 0.42) * fade * mU * mD;
      core = liso(0.06 * w + aa, 0.06 * w - aa, d) * (1.0 - uT * 0.8) * mU * mD;
      alfa = mU * mD;
    } else if (uKind < 1.5) { // estocada
      float x = p.x * 0.5 + 0.5, L = 1.0 - pow(1.0 - uT, 4.0), back = L * uT * 0.7;
      float fx = max(fwidth(x) * 1.2, 0.002);
      float mX = liso(L + fx, L - fx, x) * liso(back - fx, back + fx, x);
      if (mX < 0.002) discard;
      float k = (x - back) / max(L - back, 0.01), w = min(k * 1.4, (1.0 - k) * 4.0) * fade;
      float ay = max(fwidth(p.y) * 0.8, 0.004);
      body = (liso(0.5 * w + ay, 0.5 * w - ay, abs(p.y)) * 0.4 + liso(0.26 * w + ay, 0.26 * w - ay, abs(p.y)) * 0.45) * mX;
      core = liso(0.1 * w + ay, 0.1 * w - ay, abs(p.y)) * mX;
      float rx = (x - L * 0.62) * 9.0; body += smoothstep(0.12, 0.0, abs(length(vec2(rx, p.y * 1.3)) - 0.35 - uT * 0.7)) * fade * 0.6 * mX;
      alfa = mX;
    } else if (uKind < 2.5) { // estallido en estrella
      float n = 26.0, s = floor((a + 3.14159) / 6.28318 * n), c = fract((a + 3.14159) / 6.28318 * n) - 0.5;
      float len = mix(0.4, 1.0, h(s)), e = 1.0 - pow(1.0 - uT, 3.0), r0 = len * e * 0.8, r1 = len * (0.3 + 0.7 * e);
      float ax = abs(c + (h(s + 40.0) - 0.5) * 0.4) * r, wr = 0.05 * fade + 0.012;
      float aaX = max(fwidth(ax) * 0.8, 0.004), aaR = max(fwidth(r) * 0.8, 0.006);
      float ray = (1.0 - smoothstep(wr - aaX, wr + aaX, ax)) * liso(r0 - aaR, r0 + aaR, r) * liso(r1 + aaR, r1 - aaR, r);
      float ball = liso(0.3 * (1.0 - uT * uT), 0.0, r) * pow(fade, 2.6);
      core = ray * smoothstep(0.0, 0.45, fade) * 0.6 + ball * 0.55;
      body = ray * 0.9 + ball * 0.6;
    } else if (uKind < 3.5) { // onda
      float e = 1.0 - pow(1.0 - uT, 3.0); float ar = abs(r - e * 0.92), ww = 0.09 * fade + 0.015, aa = max(fwidth(r) * 0.8, 0.004);
      body = (1.0 - smoothstep(ww - aa, ww + aa, ar)) * fade; core = body * body * 0.5;
    } else if (uKind < 4.5) { // polvo
      float e = 1.0 - pow(1.0 - uT, 2.0), m = noise(p * 3.0 + uSeed) * 0.6 + noise(p * 6.5 - uT) * 0.4;
      float al = smoothstep(1.0, 0.25, r / (0.45 + 0.5 * e)) * smoothstep(0.28 + 0.5 * uT, 0.8, m + 0.2) * fade * 0.5;
      if (al < 0.02) discard; gl_FragColor = vec4(uColor, al); return;
    } else if (uKind < 5.5) { // mellada: arco con el filo mordido y esquirlas de metal
      float head = clamp(uT * 2.6, 0.0, 1.0), tail = clamp((uT - 0.16) * 1.35, 0.0, 1.0);
      float medio = (uA0 + uA1) * 0.5; a = medio + mod(a - medio + 3.14159, 6.28318) - 3.14159;
      float u = (a - uA0) / (uA1 - uA0), au = max(fwidth(u) * 1.5, 0.002);
      float mU = liso(tail - au, tail + au, u) * liso(head + au, head - au, u);
      if (mU < 0.002 || head - tail < 0.01) discard;
      float v = (u - tail) / max(head - tail, 0.01), w = pow(sin(3.14159 * min(1.0, v * 0.86)), 1.1), d = 0.96 - r;
      float muesca = 0.68 + 0.32 * (0.5 + 0.5 * sin(a * 23.0 + uSeed * 7.0));
      float aa = max(fwidth(d) * 0.8, 0.006), mD = liso(-aa, aa, d);
      body = (liso(0.34 * w * muesca + aa, 0.34 * w * muesca - aa, d) * 0.34 + liso(0.17 * w * muesca + aa, 0.17 * w * muesca - aa, d) * 0.42) * fade * mU * mD;
      core = liso(0.045 * w + aa, 0.045 * w - aa, d) * (1.0 - uT * 0.8) * mU * mD;
      float chip = smoothstep(0.12, 0.0, abs(r - 0.62 - 0.08 * sin(a * 11.0 + uSeed))) * liso(0.7, 0.98, r) * mU * fade;
      body += chip * 0.35;
      alfa = mU * mD;
    } else if (uKind < 6.5) { // vado: estela de laton doble
      float head = clamp(uT * 2.5, 0.0, 1.0), tail = clamp((uT - 0.14) * 1.4, 0.0, 1.0);
      float medio = (uA0 + uA1) * 0.5; a = medio + mod(a - medio + 3.14159, 6.28318) - 3.14159;
      float u = (a - uA0) / (uA1 - uA0), au = max(fwidth(u) * 1.5, 0.002);
      float mU = liso(tail - au, tail + au, u) * liso(head + au, head - au, u);
      if (mU < 0.002 || head - tail < 0.01) discard;
      float v = (u - tail) / max(head - tail, 0.01), w = pow(sin(3.14159 * min(1.0, v * 0.86)), 1.1);
      float b1 = liso(0.18 * w + 0.006, 0.18 * w - 0.006, abs(r - 0.9)) * fade;
      float b2 = liso(0.12 * w + 0.006, 0.12 * w - 0.006, abs(r - 0.64)) * fade * 0.85;
      body = (b1 + b2) * 0.55 * mU; core = (liso(0.055 * w + 0.004, 0.055 * w - 0.004, abs(r - 0.9)) + liso(0.04 * w + 0.004, 0.04 * w - 0.004, abs(r - 0.64)) * 0.8) * (1.0 - uT * 0.6) * mU;
      alfa = clamp(b1 + b2, 0.0, 1.0) * mU;
    } else if (uKind < 7.5) { // daga: dos cortes finos cruzados
      float L = clamp(uT * 2.4, 0.0, 1.0), ax = abs(p.x);
      if (ax > L + 0.05) discard;
      float q1 = (p.y - 0.72 * p.x) / 0.72, q2 = (p.y + 0.72 * p.x) / 0.72;
      float w = 0.075 * fade + 0.008;
      float c1 = exp(-pow(abs(q1) / w, 1.6)), c2 = exp(-pow(abs(q2) / w, 1.6));
      float taper = liso(L + 0.04, L - 0.12, ax);
      float puls = 0.35 + 1.65 * smoothstep(0.12, 0.0, abs(ax - L * 0.86));
      body = (c1 + c2) * taper * fade * 0.5; core = (c1 + c2) * puls * taper * fade * 0.55;
      alfa = clamp((c1 + c2) * taper, 0.0, 1.0);
    } else if (uKind < 8.5) { // salino: arco ancho con espuma de sal
      float head = clamp(uT * 2.2, 0.0, 1.0), tail = clamp((uT - 0.18) * 1.25, 0.0, 1.0);
      float medio = (uA0 + uA1) * 0.5; a = medio + mod(a - medio + 3.14159, 6.28318) - 3.14159;
      float u = (a - uA0) / (uA1 - uA0), au = max(fwidth(u) * 1.5, 0.002);
      float mU = liso(tail - au, tail + au, u) * liso(head + au, head - au, u);
      if (mU < 0.002 || head - tail < 0.01) discard;
      float v = (u - tail) / max(head - tail, 0.01), w = 0.78 + 0.22 * pow(sin(3.14159 * min(1.0, v)), 0.8), d = 0.94 - r;
      float espuma = 0.55 + 0.45 * sin(a * 17.0 + sin(a * 5.0 + uSeed) * 2.4 + uT * 3.0);
      float aa = max(fwidth(d) * 0.8, 0.006), mD = liso(-aa, aa, d);
      body = liso(0.36 * w + 0.25 * espuma * aa, 0.36 * w + 0.25 * espuma * aa, d) * 0.28 * fade * mU * mD;
      body += liso(0.20 * w + aa, 0.20 * w - aa, d) * 0.35 * fade * mU * mD;
      float esp = liso(0.12, 0.0, abs(r - 0.98 - 0.05 * sin(a * 21.0 + uSeed))) * espuma * mU * fade;
      core = (liso(0.06 * w + aa, 0.06 * w - aa, d) * (1.0 - uT * 0.7) + esp * 0.7) * mU * mD;
      alfa = max(mU * mD, esp * mU);
    } else if (uKind < 9.5) { // ceniza: golpe pesado, humo y ceniza gris
      float head = clamp(uT * 2.1, 0.0, 1.0), tail = clamp((uT - 0.2) * 1.2, 0.0, 1.0);
      float medio = (uA0 + uA1) * 0.5; a = medio + mod(a - medio + 3.14159, 6.28318) - 3.14159;
      float u = (a - uA0) / (uA1 - uA0), au = max(fwidth(u) * 1.5, 0.002);
      float mU = liso(tail - au, tail + au, u) * liso(head + au, head - au, u);
      if (mU < 0.002 || head - tail < 0.01) discard;
      float v = (u - tail) / max(head - tail, 0.01), w = 0.92 * pow(sin(3.14159 * min(1.0, v * 0.86)), 0.9), d = 0.94 - r;
      float nube = noise(vec2(a * 3.2 + uSeed, d * 7.0 - uT * 4.0));
      float aa = max(fwidth(d) * 0.8, 0.006), mD = liso(-aa, aa, d);
      body = (liso(0.48 * w + aa, 0.48 * w - aa, d) * 0.24 + liso(0.30 * w + aa, 0.30 * w - aa, d) * 0.32) * (0.55 + 0.45 * nube) * fade * mU * mD;
      body += smoothstep(0.35 * w + 0.15, 0.0, d) * 0.18 * nube * fade * mU * mD;
      core = liso(0.08 * w + aa, 0.08 * w - aa, d) * 0.25 * (1.0 - uT * 0.7) * mU * mD;
      alfa = mU * mD;
    } else if (uKind < 10.5) { // estoque: linea de luz recta y fina
      float x = p.x * 0.5 + 0.5, L = 1.0 - pow(1.0 - uT, 4.0), back = L * uT * 0.65;
      float fx = max(fwidth(x) * 1.2, 0.002);
      float mX = liso(L + fx, L - fx, x) * liso(back - fx, back + fx, x);
      if (mX < 0.002) discard;
      float k = (x - back) / max(L - back, 0.01), w = min(k * 1.4, (1.0 - k) * 4.5) * fade;
      float ay = max(fwidth(p.y) * 0.8, 0.004);
      body = liso(0.26 * w + ay, 0.26 * w - ay, abs(p.y)) * 0.38 * mX;
      core = liso(0.09 * w + ay, 0.09 * w - ay, abs(p.y)) * mX;
      float punta = exp(-pow((x - L * 0.9) * 14.0, 2.0)) * exp(-pow(p.y * 9.0, 2.0)) * fade * 0.9;
      core += punta;
      alfa = mX;
    } else { // grieta en el suelo: recta quebrada que avanza
      float avance = -1.0 + uT * 2.1;
      if (p.x > avance + 0.06) discard;
      float j = (noise(vec2(p.x * 3.2 + uSeed * 2.0, 1.0)) - 0.5) * 0.46;
      float d = abs(p.y - j), ancho = 0.075 + 0.07 * noise(vec2(p.x * 6.0, uSeed));
      float aa = max(fwidth(d) * 0.8, 0.006);
      float m = liso(ancho + aa, ancho - aa, d) * liso(1.0, 0.82, abs(p.x)) * liso(avance + 0.08, avance - 0.02, p.x);
      body = liso(ancho * 2.4 + aa, 0.0, d) * 0.28 * fade * liso(1.0, 0.7, abs(p.x));
      core = m * (1.0 - uT * 0.3);
      alfa = max(m, body);
      vec3 col = uColor * body * 0.9 + uColor2 * core * 0.7;
      if (max(col.r, max(col.g, col.b)) < 0.02) discard;
      gl_FragColor = vec4(col, clamp(alfa, 0.0, 1.0)); return;
    }
    if (uElem > 0.5 && uKind < 2.5) {
      float k = body * 0.62 + core * 0.7; vec3 c = uElem < 1.5 ? mix(mix(vec3(0.55, 0.05, 0.0), vec3(1.0, 0.36, 0.04), smoothstep(0.08, 0.32, k)), vec3(1.0, 0.92, 0.56), smoothstep(0.42, 0.85, k))
        : uElem < 2.5 ? mix(mix(vec3(0.02, 0.16, 0.50), vec3(0.20, 0.78, 1.0), smoothstep(0.08, 0.32, k)), vec3(0.95, 1.0, 1.0), smoothstep(0.42, 0.8, k))
        : uElem < 3.5 ? mix(mix(vec3(0.16, 0.0, 0.42), vec3(0.62, 0.16, 1.0), smoothstep(0.08, 0.34, k)), vec3(1.0, 0.86, 1.0), smoothstep(0.46, 0.85, k))
        : mix(mix(vec3(0.0, 0.26, 0.32), vec3(0.36, 0.95, 0.95), smoothstep(0.08, 0.32, k)), vec3(1.0), smoothstep(0.42, 0.8, k));
      if (k < 0.03) discard; gl_FragColor = vec4(c * smoothstep(0.0, 0.16, k) * (uKind < 1.5 ? 0.72 : 0.42), alfa); return;
    }
    vec3 tint = uKind >= 4.5 ? uColor : uColor * mix(vec3(1.0), vec3(1.0, 0.8, 0.52), smoothstep(0.34, 0.6, min(uColor.r, min(uColor.g, uColor.b)))); // el acero blanco brilla en oro palido
    vec3 cen = uKind >= 4.5 ? uColor2 : mix(tint, vec3(1.0, 0.98, 0.92), 0.7);
    vec3 col = tint * body * 0.8 + cen * core * 0.85;
    if (max(col.r, max(col.g, col.b)) < 0.02) discard;
    gl_FragColor = vec4(col, alfa);
  }
`;

interface Fx {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  t: number;
  life: number;
  vx: number;
  vy: number;
}
interface Shard {
  p: THREE.Vector3;
  v: THREE.Vector3;
  r: THREE.Euler;
  w: THREE.Vector3;
  s: number;
  t: number;
  life: number;
}

const FX_MAX = 30;
const SHARD_MAX = 72;
const _cTmp = new THREE.Color();
const _cWhite = new THREE.Color(0xffffff);

export class ImpactVfx {
  readonly group = new THREE.Group();
  private readonly glow: Fx[] = [];
  private readonly dusts: Fx[] = [];
  private readonly shards: Shard[] = [];
  private readonly shardMesh: THREE.InstancedMesh;
  private readonly tmp = new THREE.Object3D();
  private nextShard = 0;
  /** elemento del arma equipada (NUM_ELEM); 0 = acero */
  elem = 0;
  /** arma con golpe propio (5..10): cambia la forma de la estela y usa sus colores de comun.ts */
  formaArma = 0;
  colorArma = 0;
  colorArma2 = 0;
  /** Elige la forma/color del golpe del arma durante una llamada; con forma 0 queda el aspecto de siempre. */
  configArma(forma: number, color = 0, color2 = 0): void {
    this.formaArma = forma; this.colorArma = color; this.colorArma2 = color2 || color;
  }

  constructor(private readonly billboard: THREE.Quaternion) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const make = (additive: boolean): Fx => {
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        depthTest: additive ? false : true,
        side: THREE.DoubleSide,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: {
          uT: { value: 0 }, uKind: { value: 0 }, uSeed: { value: 0 },
          uN: { value: RUIDO }, uElem: { value: 0 }, uA0: { value: 0 }, uA1: { value: 1 },
          uColor: { value: new THREE.Color() }, uColor2: { value: new THREE.Color() },
        },
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = additive ? 40 : 12;
      this.group.add(mesh);
      return { mesh, t: 0, life: 0, vx: 0, vy: 0 };
    };
    for (let i = 0; i < FX_MAX; i++) this.glow.push(make(true));
    for (let i = 0; i < 16; i++) this.dusts.push(make(false));
    const g = new THREE.OctahedronGeometry(0.1, 0);
    g.scale(0.5, 1.35, 0.5);
    this.shardMesh = new THREE.InstancedMesh(
      g,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0.1, emissive: 0xffffff, emissiveIntensity: 0.16, flatShading: true }),
      SHARD_MAX
    );
    this.shardMesh.frustumCulled = false;
    this.shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tmp.scale.setScalar(0);
    this.tmp.updateMatrix();
    for (let i = 0; i < SHARD_MAX; i++) {
      this.shards.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 0, t: 1, life: 0 });
      this.shardMesh.setMatrixAt(i, this.tmp.matrix);
      this.shardMesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.group.add(this.shardMesh);
  }

  private spawn(kind: Kind, x: number, y: number, z: number, w: number, h: number, life: number, color: number, t0 = 0, color2?: number): Fx {
    const pool = kind === 4 ? this.dusts : this.glow;
    const f = pool.find((q) => q.life <= 0) ?? pool.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
    f.t = t0 * life;
    f.life = life;
    f.vx = f.vy = 0;
    f.mesh.visible = true;
    f.mesh.position.set(x, y, z);
    f.mesh.quaternion.copy(this.billboard);
    f.mesh.scale.set(w, h, 1);
    const u = f.mesh.material.uniforms;
    u.uKind.value = kind;
    u.uT.value = t0;
    u.uSeed.value = Math.random() * 10;
    const propias = this.formaArma > 0;
    u.uColor.value.setHex(propias && this.colorArma ? this.colorArma : color);
    u.uColor2.value.setHex(propias && this.colorArma2 ? this.colorArma2 : (color2 ?? color));
    u.uElem.value = propias ? 0 : this.elem;
    return f;
  }

  /** a0 -> a1 en radianes, 0 = delante de Sela, positivo = arriba. aplasta < 1: barrido horizontal */
  crescent(x: number, y: number, z: number, side: number, radius: number, a0: number, a1: number, color: number, aplasta = 1): void {
    const k = this.formaArma > 0 ? this.formaArma : 0;
    const f = this.spawn(k as Kind, x, y, z, radius * 2 * side, radius * 2, 0.27, color, 0.26, this.colorArma2 || color);
    f.mesh.scale.y *= aplasta;
    f.mesh.material.uniforms.uA0.value = a0;
    f.mesh.material.uniforms.uA1.value = a1;
  }

  /** Desde (x, z) hacia donde apunta (dx, dz), unitario; el fondo encoge al verse desde arriba */
  lance(x: number, y: number, z: number, dx: number, dz: number, length: number, color: number): void {
    const k = this.formaArma > 0 ? this.formaArma : 1;
    const f = this.spawn(k as Kind, x + (dx * length) / 2, y, z + (dz * length) / 2, length * Math.hypot(dx, dz * 0.75), 0.8, 0.26, color, 0.12, this.colorArma2 || color);
    f.mesh.rotateZ(Math.atan2(-dz * 0.75, dx));
    if (k !== 1 && k !== 7 && k !== 10) { f.mesh.material.uniforms.uA0.value = -1.25; f.mesh.material.uniforms.uA1.value = 1.25; }
  }

  burst(x: number, y: number, z: number, size: number, color: number): void {
    this.spawn(2, x, y, z, size, size * 0.86, 0.3, color, 0.06);
  }

  ring(x: number, z: number, size: number, color: number): void {
    const f = this.spawn(3, x, 0.09, z, size, size, 0.42, color);
    f.mesh.rotation.set(-Math.PI / 2, 0, 0);
  }

  dust(x: number, z: number, dir: number, n: number, color = 0xb7a78f): void {
    const f = factorGlobalVfx(x, 0.26, z);
    const total = f >= 0.999 ? n : escalaCantidad(n, f, n >= 2 ? 1 : 0);
    for (let i = 0; i < total; i++) {
      const s = 0.7 + Math.random() * 0.7;
      const f = this.spawn(4, x + (Math.random() - 0.5) * 0.5, 0.26, z + 0.1 + Math.random() * 0.15, s, s * 0.7, 0.5 + Math.random() * 0.5, color);
      f.vx = dir * (0.3 + Math.random() * 1.4);
      f.vy = 0.2 + Math.random() * 0.3;
    }
  }

  shatter(x: number, y: number, z: number, dx: number, dz: number, n: number, color: number): void {
    const f = factorGlobalVfx(x, y, z);
    const total = f >= 0.999 ? n : escalaCantidad(n, f, n >= 3 ? 1 : 0);
    for (let i = 0; i < total; i++) {
      const k = this.nextShard;
      this.nextShard = (this.nextShard + 1) % SHARD_MAX;
      const s = this.shards[k];
      const a = Math.atan2(dz, dx) + (Math.random() - 0.5) * 2.4;
      const v = 1.6 + Math.random() * 4.6;
      s.p.set(x, y + (Math.random() - 0.5) * 0.5, z);
      s.v.set(Math.cos(a) * v, 1.8 + Math.random() * 3.4, Math.sin(a) * v);
      s.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      s.w.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16);
      s.s = 0.5 + Math.random() * 1.1;
      s.t = 0;
      s.life = 0.7 + Math.random() * 0.8;
      this.shardMesh.setColorAt(k, _cTmp.setHex(color).lerp(_cWhite, Math.random() * 0.55));
    }
    if (this.shardMesh.instanceColor) this.shardMesh.instanceColor.needsUpdate = true;
  }

  /** Impacto completo sobre un enemigo */
  impact(x: number, y: number, z: number, dx: number, dz: number, color: number, power: number): void {
    const f = factorGlobalVfx(x, y, z);
    this.burst(x, y, z + 0.35, 1.6 + power * 1.2, color);
    if (power > 0.6 && f >= 0.4) this.ring(x, z, 1.6 + power * 1.8, color);
    this.shatter(x, y, z, dx, dz, Math.round(4 + power * 9), color);
    this.dust(x, z, Math.sign(dx) || 1, power > 0.6 ? 3 : 1);
  }

  /** Trazo del arma para un especial: tipo 5..10, arco de uA0 a uA1 como crescent */
  armaArco(kind: 5 | 6 | 8 | 9, x: number, y: number, z: number, side: number, radius: number, a0: number, a1: number, color: number, color2: number, aplasta = 1): void {
    const f = this.spawn(kind, x, y, z, radius * 2 * side, radius * 2, 0.3, color, 0.22, color2);
    f.mesh.scale.y *= aplasta;
    f.mesh.material.uniforms.uA0.value = a0;
    f.mesh.material.uniforms.uA1.value = a1;
  }
  /** Dos cortes finos cruzados de la Daga */
  armaCruz(x: number, y: number, z: number, size: number, color: number, color2: number): void {
    this.spawn(7, x, y, z, size, size, 0.3, color, 0.05, color2);
  }
  /** Linea de luz del Estoque / estocada del arma */
  armaLinea(x: number, y: number, z: number, dx: number, dz: number, length: number, color: number, color2: number, kind: 5 | 6 | 7 | 8 | 9 | 10 = 10): void {
    const f = this.spawn(kind, x + (dx * length) / 2, y, z + (dz * length) / 2, length * Math.hypot(dx, dz * 0.75), 0.8, 0.3, color, 0.1, color2);
    f.mesh.rotateZ(Math.atan2(-dz * 0.75, dx));
    if (kind !== 7 && kind !== 10) { f.mesh.material.uniforms.uA0.value = -1.25; f.mesh.material.uniforms.uA1.value = 1.25; }
  }
  /** Grieta recta en el suelo (Derrumbe): avanza del origen a lo largo de dx,dz */
  grieta(x0: number, z0: number, dx: number, dz: number, length: number, width: number, color: number, color2: number): void {
    const f = this.spawn(11, x0 + (dx * length) / 2, 0.07, z0 + (dz * length) / 2, length, width, 0.55, color, 0, color2);
    f.mesh.rotation.set(-Math.PI / 2, 0, Math.atan2(-dz, dx));
    f.mesh.material.uniforms.uT.value = 0;
  }

  /** Limpia efectos activos sin destruir geometrias, materiales ni texturas reutilizables */
  reset(): void {
    for (const pool of [this.glow, this.dusts]) {
      for (const f of pool) {
        f.life = 0; f.t = 0; f.vx = 0; f.vy = 0;
        f.mesh.visible = false;
      }
    }
    this.tmp.scale.setScalar(0);
    this.tmp.updateMatrix();
    for (let i = 0; i < SHARD_MAX; i++) {
      const s = this.shards[i];
      s.life = 0; s.t = 1;
      this.shardMesh.setMatrixAt(i, this.tmp.matrix);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
  }

  update(dt: number): void {
    for (const pool of [this.glow, this.dusts]) {
      for (const f of pool) {
        if (f.life <= 0) continue;
        f.t += dt;
        if (f.t >= f.life) {
          f.life = 0;
          f.mesh.visible = false;
          continue;
        }
        f.mesh.position.x += f.vx * dt;
        f.mesh.position.y += f.vy * dt;
        f.vx *= Math.exp(-2.6 * dt);
        f.mesh.material.uniforms.uT.value = f.t / f.life;
      }
    }
    let moved = false;
    for (let i = 0; i < SHARD_MAX; i++) {
      const s = this.shards[i];
      if (s.life <= 0) continue;
      moved = true;
      s.t += dt;
      s.v.y -= 13 * dt;
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < 0.07 && s.v.y < 0) {
        s.p.y = 0.07;
        s.v.y *= -0.38;
        s.v.x *= 0.55;
        s.v.z *= 0.55;
        s.w.multiplyScalar(0.45);
      }
      s.r.x += s.w.x * dt;
      s.r.y += s.w.y * dt;
      s.r.z += s.w.z * dt;
      const k = Math.max(0, Math.min(1, (1 - s.t / s.life) * 3));
      this.tmp.position.copy(s.p);
      this.tmp.rotation.copy(s.r);
      this.tmp.scale.setScalar(s.s * k);
      this.tmp.updateMatrix();
      this.shardMesh.setMatrixAt(i, this.tmp.matrix);
      if (s.t >= s.life) s.life = 0;
    }
    if (moved) this.shardMesh.instanceMatrix.needsUpdate = true;
  }
}
