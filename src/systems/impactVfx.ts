import * as THREE from 'three';
import { RUIDO } from './legendVfx';

/** Efectos de golpe en pixel art: medialuna, estocada, estallido, onda, polvo y esquirlas de cuarzo. Todo con reserva fija. */
type Kind = 0 | 1 | 2 | 3 | 4; // medialuna, estocada, estallido, onda de suelo, polvo

const VERT = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const FRAG = `
  uniform float uT, uKind, uSeed, uA0, uA1, uElem;
  uniform vec3 uColor;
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
    } else { // polvo
      float e = 1.0 - pow(1.0 - uT, 2.0), m = noise(p * 3.0 + uSeed) * 0.6 + noise(p * 6.5 - uT) * 0.4;
      float al = smoothstep(1.0, 0.25, r / (0.45 + 0.5 * e)) * smoothstep(0.28 + 0.5 * uT, 0.8, m + 0.2) * fade * 0.5;
      if (al < 0.02) discard; gl_FragColor = vec4(uColor, al); return;
    }
    if (uElem > 0.5 && uKind < 2.5) {
      float k = body * 0.62 + core * 0.7; vec3 c = uElem < 1.5 ? mix(mix(vec3(0.55, 0.05, 0.0), vec3(1.0, 0.36, 0.04), smoothstep(0.08, 0.32, k)), vec3(1.0, 0.92, 0.56), smoothstep(0.42, 0.85, k))
        : uElem < 2.5 ? mix(mix(vec3(0.02, 0.16, 0.50), vec3(0.20, 0.78, 1.0), smoothstep(0.08, 0.32, k)), vec3(0.95, 1.0, 1.0), smoothstep(0.42, 0.8, k))
        : uElem < 3.5 ? mix(mix(vec3(0.16, 0.0, 0.42), vec3(0.62, 0.16, 1.0), smoothstep(0.08, 0.34, k)), vec3(1.0, 0.86, 1.0), smoothstep(0.46, 0.85, k))
        : mix(mix(vec3(0.0, 0.26, 0.32), vec3(0.36, 0.95, 0.95), smoothstep(0.08, 0.32, k)), vec3(1.0), smoothstep(0.42, 0.8, k));
      if (k < 0.03) discard; gl_FragColor = vec4(c * smoothstep(0.0, 0.16, k) * (uKind < 1.5 ? 0.72 : 0.42), alfa); return;
    }
    vec3 tint = uColor * mix(vec3(1.0), vec3(1.0, 0.8, 0.52), smoothstep(0.34, 0.6, min(uColor.r, min(uColor.g, uColor.b)))); // el acero blanco brilla en oro palido
    vec3 col = tint * body * 0.8 + mix(tint, vec3(1.0, 0.98, 0.92), 0.7) * core * 0.85;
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
          uN: { value: RUIDO }, uElem: { value: 0 }, uA0: { value: 0 }, uA1: { value: 1 }, uColor: { value: new THREE.Color() },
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

  private spawn(kind: Kind, x: number, y: number, z: number, w: number, h: number, life: number, color: number, t0 = 0): Fx {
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
    u.uColor.value.setHex(color);
    u.uElem.value = this.elem;
    return f;
  }

  /** a0 -> a1 en radianes, 0 = delante de Sela, positivo = arriba. aplasta < 1: barrido horizontal */
  crescent(x: number, y: number, z: number, side: number, radius: number, a0: number, a1: number, color: number, aplasta = 1): void {
    const f = this.spawn(0, x, y, z, radius * 2 * side, radius * 2, 0.27, color, 0.26);
    f.mesh.scale.y *= aplasta;
    f.mesh.material.uniforms.uA0.value = a0;
    f.mesh.material.uniforms.uA1.value = a1;
  }

  /** Desde (x, z) hacia donde apunta (dx, dz), unitario; el fondo encoge al verse desde arriba */
  lance(x: number, y: number, z: number, dx: number, dz: number, length: number, color: number): void {
    const f = this.spawn(1, x + (dx * length) / 2, y, z + (dz * length) / 2, length * Math.hypot(dx, dz * 0.75), 0.8, 0.26, color, 0.12);
    f.mesh.rotateZ(Math.atan2(-dz * 0.75, dx));
  }

  burst(x: number, y: number, z: number, size: number, color: number): void {
    this.spawn(2, x, y, z, size, size * 0.86, 0.3, color, 0.06);
  }

  ring(x: number, z: number, size: number, color: number): void {
    const f = this.spawn(3, x, 0.09, z, size, size, 0.42, color);
    f.mesh.rotation.set(-Math.PI / 2, 0, 0);
  }

  dust(x: number, z: number, dir: number, n: number, color = 0xb7a78f): void {
    for (let i = 0; i < n; i++) {
      const s = 0.7 + Math.random() * 0.7;
      const f = this.spawn(4, x + (Math.random() - 0.5) * 0.5, 0.26, z + 0.1 + Math.random() * 0.15, s, s * 0.7, 0.5 + Math.random() * 0.5, color);
      f.vx = dir * (0.3 + Math.random() * 1.4);
      f.vy = 0.2 + Math.random() * 0.3;
    }
  }

  shatter(x: number, y: number, z: number, dx: number, dz: number, n: number, color: number): void {
    for (let i = 0; i < n; i++) {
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
    this.burst(x, y, z + 0.35, 1.6 + power * 1.2, color);
    if (power > 0.6) this.ring(x, z, 1.6 + power * 1.8, color);
    this.shatter(x, y, z, dx, dz, Math.round(4 + power * 9), color);
    this.dust(x, z, Math.sign(dx) || 1, power > 0.6 ? 3 : 1);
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
