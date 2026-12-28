import * as THREE from 'three';
import type { Elemento } from '../data/combos';
import { ATLAS_FORMAS, CODIGO_FORMA, CONFIG_NEUTRA, FORMA, GLSL_FIGURA, GLSL_LISA, configDeElemento, resuelveElemento, resuelveForma, type ConfigElemento, type Forma } from './formas';

/** Efectos propios de las armas legendarias: motas lisas (una sola llamada de dibujo), columnas de fuego,
 *  puas de hielo o cuarzo que brotan del suelo, cortes nocturnos y circulos de runas. Todo con reserva fija. */
export const NUM_ELEM: Record<Elemento, number> = { acero: 0, fuego: 1, escarcha: 2, noche: 3, cuarzo: 4 };
const COL: Record<Elemento, [number, number]> = {
  acero: [0xdfe6ee, 0xffffff], fuego: [0xff6a14, 0xffd873], escarcha: [0x4fd2ff, 0xeafcff], noche: [0x9a3cff, 0xf0c8ff], cuarzo: [0x6fe9f5, 0xffffff],
};
const MOTAS = 760;
const BLANCO = new THREE.Color(0xffffff);
const Q_SUELO = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
const EJE_Y = new THREE.Vector3(0, 1, 0);
/** Especiales propios de las seis armas: uTipo 4..9 y fase 0 aviso, 1 golpe, 2 resto */
export type TipoEspecialVfx = 'ultimoFilo' | 'corriente' | 'facetas' | 'marea' | 'derrumbe' | 'aguja';
const TIPO_ESP: Record<TipoEspecialVfx, number> = { ultimoFilo: 4, corriente: 5, facetas: 6, marea: 7, derrumbe: 8, aguja: 9 };
export interface ParametrosEspecial {
  radio?: number; rojo?: number; largo?: number; ancho?: number; tamano?: number;
  dur?: number; espera?: number; objetivoX?: number; objetivoZ?: number;
}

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
  uniform float uT, uTipo, uFase, uSem; uniform vec3 uA, uB, uC; uniform vec4 uP; varying vec2 vUv;
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSem) * 43758.5453); }
  uniform sampler2D uN; float ruido(vec2 p) { return texture2D(uN, (p + uSem) / 64.0).r; }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
  float liso(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
  float jagDer(float x) { return (ruido(vec2(x * 4.5 + uSem, 2.0)) - 0.5) * 0.42 + (h2(vec2(floor(x * 11.0 + 20.0), 4.0)) - 0.5) * 0.18; }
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
    } else if (uTipo < 3.5) { // marca en el suelo: brasa, escarcha o sombra que se apaga
      float r = length(p); float am = max(fwidth(r) * 0.8, 0.006); if (r > 0.98 + am) discard;
      float n = ruido(p * 3.4) * 0.6 + ruido(p * 8.0) * 0.4; float d = smoothstep(0.95, 0.35, r + (n - 0.5) * 0.7); float v = smoothstep(0.07, 0.0, abs(n - 0.5));
      luz = d * (v * 1.1 + 0.16) * (1.0 - smoothstep(0.3, 1.0, uT)) * liso(0.98 + am, 0.98 - am, r);
    } else if (uTipo < 4.5) { // ultimo filo: mella, arco mellado y esquirlas
      if (uFase < 0.5) {
        vec2 q = p - vec2(0.06, -0.06);
        float est = exp(-pow(abs(q.x) * 3.0, 2.0) - pow(abs(q.y) * 2.1, 2.0));
        float cruz = exp(-abs(q.y) * 26.0) * exp(-abs(q.x) * 2.0) + exp(-abs(q.x) * 22.0) * exp(-abs(q.y) * 3.2);
        float mella = 1.0 - smoothstep(0.0, 0.07, abs(p.y + 0.02 + 0.22 * (p.x - 0.06) + 0.10 * sin(p.x * 19.0 + uSem)));
        mella *= smoothstep(-0.55, -0.1, p.x) * (1.0 - smoothstep(0.25, 0.65, p.x));
        float chispas = 0.0;
        for (int i = 0; i < 8; i++) {
          float fi = float(i);
          float sx = (h2(vec2(fi, 2.0)) - 0.5) * 1.5;
          float sp = 0.7 + 0.6 * h2(vec2(fi, 5.0));
          float yy = fract(h2(vec2(fi, 9.0)) + uT * sp) * 1.9 - 0.95;
          float xo = sx + 0.10 * sin(yy * 7.0 + fi + uSem);
          float linea = (1.0 - smoothstep(0.018, 0.05, abs(p.x - xo))) * (1.0 - smoothstep(0.09, 0.20, abs(p.y - yy)));
          chispas += linea * smoothstep(-0.95, -0.55, yy) * (1.0 - smoothstep(0.45, 0.95, yy));
        }
        float alpha = clamp(est * 0.34 + cruz * 0.24 + mella * 0.62 + chispas * 0.85, 0.0, 1.0);
        alpha *= smoothstep(0.0, 0.12, uT) * (1.0 - smoothstep(0.76, 1.0, uT));
        if (alpha < 0.01) discard;
        vec3 col = mix(uA, uB, clamp(est * 0.55 + cruz * 0.5 + mella * 0.72 + chispas, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha * 0.84); return;
      } else if (uFase < 1.5) {
        float ang = atan(p.y, p.x), r = length(p), halfA = 1.42;
        if (ang < -halfA - 0.04 || ang > halfA + 0.04) discard;
        float ua = (ang + halfA) / (2.0 * halfA);
        float head = clamp(uT * 2.6, 0.0, 1.0), tail = clamp((uT - 0.42) * 1.8, 0.0, 1.0);
        if (head - tail < 0.01) discard;
        float au = max(fwidth(ua) * 1.5, 0.003);
        float mU = (1.0 - smoothstep(head - 0.02, head + au, ua)) * smoothstep(tail - au, tail + 0.03, ua);
        float v = clamp((ua - tail) / max(head - tail, 0.01), 0.0, 1.0);
        float vshape = pow(sin(3.1416 * clamp(v * 0.94, 0.0, 1.0)), 0.7);
        float n1 = ruido(vec2(ua * 7.0 + uSem, 3.0)), n2 = ruido(vec2(ua * 21.0, 8.0));
        float mord = 0.38 + 0.62 * n1;
        float muesca = smoothstep(0.18, 0.34, h2(vec2(floor(ua * 19.0), 6.0)) * 0.55 + 0.25 + n2 * 0.3);
        float r1 = 0.955 - 0.030 * n2 - 0.025 * muesca;
        float th = (0.15 + 0.13 * n1) * vshape * mord * (0.72 + 0.28 * muesca);
        float r0 = r1 - th;
        float aa = max(fwidth(r) * 0.9, 0.006);
        float body = smoothstep(r0 - aa, r0 + aa, r) * (1.0 - smoothstep(r1 - aa, r1 + aa, r));
        body *= mU;
        float filo = (1.0 - smoothstep(0.0, 0.032 + 0.016 * n1, r1 - r)) * body;
        float bordeOsc = (1.0 - smoothstep(0.0, 0.022, min(abs(r - r0), abs(r - r1)))) * body;
        float fade = (1.0 - smoothstep(0.78, 1.0, uT)) * smoothstep(0.0, 0.05, uT);
        float rojo = clamp(uP.x, 0.0, 1.0);
        vec3 plateado = mix(uA * 0.55, uA * 1.02, 0.35 + 0.5 * n1);
        plateado += uA * 0.22 * smoothstep(0.55, 0.9, n2);
        vec3 rojizo = mix(vec3(0.55, 0.09, 0.10), vec3(0.86, 0.22, 0.22), 0.35 + 0.5 * n1);
        vec3 col = mix(plateado, rojizo, rojo * (0.65 + 0.35 * n1));
        col = mix(col, uA * 0.28, bordeOsc * 0.55);
        vec3 borde = mix(uB, vec3(1.0, 0.52, 0.48), rojo * 0.55);
        col = mix(col, borde, clamp(filo * 1.05, 0.0, 1.0));
        float alpha = clamp(body * 0.9 + filo * 0.22, 0.0, 1.0) * fade;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (0.95 + 0.15 * filo), alpha); return;
      } else {
        float gy = -0.76;
        float tt = clamp(uT * 1.25, 0.0, 1.0);
        float fadeG = 1.0 - smoothstep(0.78, 1.0, uT);
        vec3 acc = vec3(0.0); float al = 0.0;
        for (int i = 0; i < 14; i++) {
          float fi = float(i);
          float sx = (h2(vec2(fi, 2.0)) - 0.5) * 1.6;
          float drift = (h2(vec2(fi, 4.0)) - 0.5) * 0.35;
          float bounces = 2.0 + floor(h2(vec2(fi, 6.0)) * 2.0);
          float ph = fract(h2(vec2(fi, 8.0)) + tt * bounces);
          float alt = abs(sin(ph * 3.1416)) * (0.92 - 0.66 * tt) * (0.5 + 0.5 * h2(vec2(fi, 10.0)));
          vec2 pos = vec2(sx + drift * tt, gy + alt * 0.95);
          float rot = (h2(vec2(fi, 12.0)) - 0.5) * 4.0 + tt * 3.5 * (h2(vec2(fi, 15.0)) - 0.5);
          vec2 q = p - pos; float c = cos(rot), s = sin(rot); q = mat2(c, -s, s, c) * q;
          float sz = 0.055 + 0.06 * h2(vec2(fi, 14.0));
          float d = abs(q.x) * 1.45 + abs(q.y) * 0.78;
          float aa = max(fwidth(d) * 1.1, 0.008);
          float m = 1.0 - smoothstep(sz - aa, sz + aa, d);
          float a2 = m * fadeG * smoothstep(0.0, 0.08, uT);
          float shade = 0.55 + 0.45 * smoothstep(-sz, sz, q.y + 0.3 * q.x);
          vec3 sc = mix(uA * 0.42, mix(uA, uB, 0.32), shade);
          sc = mix(sc, uB, smoothstep(0.8, 1.02, d) * 0.22);
          acc = acc * (1.0 - a2) + sc * a2; al = al * (1.0 - a2) + a2;
        }
        if (al < 0.01) discard;
        gl_FragColor = vec4(acc / max(al, 0.001), al * 0.92); return;
      }
    } else if (uTipo < 5.5) { // corriente del vado: lineas de laton, cinco arcos y cinta
      float L = max(uP.x, 0.1), W = max(uP.y, 0.1);
      if (uFase < 0.5) {
        float a = (p.x + 1.0) * 1.5, b = p.y * 1.5;
        vec3 acc = vec3(0.0); float al = 0.0;
        float head = smoothstep(0.0, 0.7, uT);
        for (int i = 0; i < 5; i++) {
          float fi = float(i);
          float bi = (fi - 2.0) * 0.28 + 0.10 * sin(a * 2.7 + fi * 1.3 + uSem);
          float d = abs(b - bi);
          float w = 0.028 + 0.014 * sin(a * 5.0 + fi * 2.0);
          float aa = max(fwidth(d) * 1.0, 0.005);
          float m = (1.0 - smoothstep(w, w + aa * 2.0, d)) * (1.0 - smoothstep(head * 1.6 - 0.25, head * 1.6, a));
          m *= smoothstep(-0.1, 0.18, a);
          float core = 1.0 - smoothstep(0.0, w * 0.45, d);
          float nb = ruido(vec2(a * 4.0, fi * 3.0));
          vec3 brass = mix(uA * uA * 0.72, uC * uC * 0.85, 0.48 + 0.28 * smoothstep(0.2, 0.8, nb));
          vec3 lc = mix(brass, uB, core * 0.35);
          acc = acc * (1.0 - m) + lc * m; al = al * (1.0 - m) + m;
        }
        al *= smoothstep(0.0, 0.1, uT) * (1.0 - smoothstep(0.8, 1.0, uT));
        if (al < 0.02) discard;
        gl_FragColor = vec4(acc / max(al, 0.001), al * 0.88); return;
      } else if (uFase < 1.5) {
        float a = (p.x + 1.0) * 0.5 * L, b = p.y * 0.5 * W;
        float headA = L * smoothstep(0.02, 0.72, uT);
        float fade = 1.0 - smoothstep(0.88, 1.0, uT);
        vec3 acc = vec3(0.0); float al = 0.0;
        float bc = 0.34 * sin(a * 1.45 + 0.6 + uSem * 0.1) + 0.16 * sin(a * 3.7 - 0.7);
        float rb = abs(b - bc);
        float rw = 0.085 + 0.038 * ruido(vec2(a * 2.0, 3.0));
        float aaR = max(fwidth(rb) * 1.0, 0.006);
        float visible = (1.0 - smoothstep(headA - 0.16, headA + 0.04, a)) * smoothstep(-0.15, 0.12, a);
        float mRib = (1.0 - smoothstep(rw, rw + aaR * 1.6, rb)) * visible;
        float flow = ruido(vec2(a * 2.4 - uT * 5.0, b * 3.2));
        float coreR = 1.0 - smoothstep(0.0, 0.018, rb);
        vec3 cRib = mix(uA * uA * 0.72, uC * uC * 0.82, 0.46 + 0.28 * flow);
        cRib = mix(cRib, uB, clamp(coreR * 0.36 + smoothstep(0.78, 0.96, flow) * 0.08, 0.0, 1.0));
        cRib = mix(cRib, uC, 0.16 * smoothstep(0.55, 0.9, ruido(vec2(a * 6.0, b * 6.0))));
        float aRib = mRib * 0.86 * fade;
        acc = acc * (1.0 - aRib) + cRib * aRib; al = al * (1.0 - aRib) + aRib;
        for (int i = 0; i < 5; i++) {
          float fi = float(i);
          float ai = 0.95 + fi * 1.0;
          float sg = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
          float x = a - ai;
          float on = smoothstep(fi * 0.105, fi * 0.105 + 0.14, uT);
          if (on > 0.001 && abs(x) < 0.5) {
            float xn = x / 0.5;
            float curve = sg * 0.62 * cos(xn * 1.5708);
            float d = abs(b - curve);
            float h = max(0.0, 1.0 - xn * xn);
            float aw = (0.12 * pow(h, 0.55) + 0.014) * (0.78 + 0.36 * ruido(vec2(x * 8.0, fi * 3.0)));
            float aa = max(fwidth(d) * 1.0, 0.006);
            float m = (1.0 - smoothstep(aw, aw + aa * 1.6, d)) * on * smoothstep(-0.7, -0.48, x) * (1.0 - smoothstep(0.48, 0.7, x));
            float core = 1.0 - smoothstep(0.0, aw * 0.17, d);
            float n = ruido(vec2(x * 9.0 + fi, uSem * 0.2));
            vec3 brass = mix(uA * uA * 0.72, uC * uC * 0.85, 0.48 + 0.28 * n);
            vec3 ac = mix(brass, uB, clamp(core * 0.35 + 0.05 * n, 0.0, 1.0));
            ac = mix(ac, uC, 0.18 * smoothstep(0.5, 0.9, n));
            float aA = m * 0.88 * fade;
            acc = acc * (1.0 - aA) + ac * aA; al = al * (1.0 - aA) + aA;
          }
        }
        if (al < 0.02) discard;
        gl_FragColor = vec4(acc / max(al, 0.001), al); return;
      } else {
        float a = (p.x + 1.0) * 0.5 * L, b = p.y * 0.5 * W;
        float headA = L * (1.0 - smoothstep(0.04, 0.94, uT));
        if (a > headA + 0.2) discard;
        float bc = 0.34 * sin(a * 1.45 + 0.6 + uSem * 0.1) + 0.16 * sin(a * 3.7 - 0.7);
        float rb = abs(b - bc);
        float rw = 0.075 + 0.032 * ruido(vec2(a * 2.0, 3.0));
        float aaR = max(fwidth(rb) * 1.0, 0.006);
        float vis = (1.0 - smoothstep(headA - 0.22, headA + 0.05, a)) * smoothstep(-0.15, 0.05, a);
        float er = ruido(vec2(a * 3.2, b * 4.8 + uT * 2.6));
        float keep = smoothstep(0.18 + uT * 0.58, 0.48 + uT * 0.58, er);
        float mRib = (1.0 - smoothstep(rw, rw + aaR * 1.6, rb)) * vis * keep;
        float flow = ruido(vec2(a * 2.4 - uT * 4.0, b * 3.2));
        float coreR = 1.0 - smoothstep(0.0, 0.016, rb);
        vec3 cRib = mix(uA * uA * 0.72, uC * uC * 0.8, 0.44 + 0.28 * flow);
        cRib = mix(cRib, uB, clamp(coreR * 0.32 + 0.06 * flow, 0.0, 1.0));
        cRib = mix(cRib, uC, 0.14 * smoothstep(0.5, 0.9, er));
        float alpha = mRib * 0.82 * (1.0 - smoothstep(0.7, 1.0, uT));
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(cRib, alpha); return;
      }
    } else if (uTipo < 6.5) { // mil facetas: Sela en facetas, ocho lineas y estallido
      if (uFase < 0.5) {
        vec3 acc = vec3(0.0); float al = 0.0;
        float e = smoothstep(0.0, 0.6, uT);
        for (int i = 0; i < 16; i++) {
          float fi = float(i);
          float ox = (h2(vec2(fi, 1.0)) - 0.5) * 1.0;
          float oy = -0.86 + h2(vec2(fi, 2.0)) * 1.72;
          ox *= 0.55 + 0.45 * (1.0 - min(1.0, abs(oy)));
          vec2 pos = vec2(ox * (1.0 + 0.75 * e), oy + e * (0.22 + 0.34 * h2(vec2(fi, 3.0))));
          vec2 q = p - pos;
          float rot = (h2(vec2(fi, 4.0)) - 0.5) * 5.0 + fi + uT * (h2(vec2(fi, 6.0)) - 0.5) * 4.5;
          float c = cos(rot), s = sin(rot); q = mat2(c, -s, s, c) * q;
          float sz = 0.17 + 0.14 * h2(vec2(fi, 5.0));
          float d = abs(q.x) / (sz * 0.58) + abs(q.y) / sz;
          float aa = max(fwidth(d) * 1.1, 0.01);
          float m = 1.0 - smoothstep(0.86 - aa, 1.04 + aa, d);
          float a2 = m * smoothstep(0.0, 0.14, uT) * (1.0 - smoothstep(0.58, 1.0, uT)) * 0.9;
          float fac = smoothstep(-0.12, 0.16, q.y) * 0.45 + smoothstep(-0.05, 0.2, q.x) * 0.35;
          vec3 fc = mix(uA * 0.55, mix(uA, uB, 0.45), clamp(fac, 0.0, 1.0));
          fc = mix(fc, uC, smoothstep(0.75, 1.0, d) * 0.28);
          acc = acc * (1.0 - a2) + fc * a2; al = al * (1.0 - a2) + a2;
        }
        if (al < 0.01) discard;
        gl_FragColor = vec4(acc / max(al, 0.001), al * 0.86); return;
      } else if (uFase < 1.5) {
        float fadeG = 1.0 - smoothstep(0.93, 1.0, uT);
        vec3 acc = vec3(0.0); float al = 0.0;
        for (int i = 0; i < 8; i++) {
          float fi = float(i);
          float t0 = fi * 0.115;
          float on = smoothstep(t0, t0 + 0.10, uT);
          if (on < 0.001) continue;
          float rev = clamp((uT - t0) / 0.10, 0.0, 1.0);
          float ang = fi * 0.7854 + (h2(vec2(fi, 1.0)) - 0.5) * 0.38 + uSem * 0.03;
          vec2 dir = vec2(cos(ang), sin(ang)), nor = vec2(-dir.y, dir.x);
          vec2 cen = (vec2(h2(vec2(fi, 2.0)), h2(vec2(fi, 3.0))) - 0.5) * 0.34;
          vec2 q = p - cen;
          float s = dot(q, dir), d = abs(dot(q, nor));
          float R = 0.86;
          float lim = -R + 2.0 * R * rev;
          float vis = 1.0 - smoothstep(lim - 0.025, lim + 0.02, s);
          vis *= smoothstep(-R - 0.03, -R + 0.03, s);
          float taper = (1.0 - smoothstep(R * 0.72, R, abs(s))) * vis;
          float w = 0.0048 + 0.0018 * ruido(vec2(s * 6.0, fi * 2.0));
          float aa = max(fwidth(d) * 1.1, 0.003);
          float core = 1.0 - smoothstep(w, w * 1.9 + aa, d);
          float halo = exp(-pow(d / 0.030, 2.0)) * 0.16;
          float a2 = clamp((core * 0.58 + halo * 0.26) * taper * fadeG, 0.0, 1.0);
          float tip = exp(-pow((s - lim) / 0.045, 2.0)) * on * taper * fadeG;
          vec3 lc = mix(uA * 0.92, uB, clamp(core * 0.48 + tip * 0.45, 0.0, 1.0));
          lc = mix(lc, uC, 0.35 * halo);
          acc = acc * (1.0 - a2) + (lc + uB * tip * 0.35) * a2; al = al * (1.0 - a2) + a2;
        }
        if (al < 0.01) discard;
        gl_FragColor = vec4(acc / max(al, 0.001), al); return;
      } else {
        vec3 acc = vec3(0.0); float al = 0.0;
        float lf = 1.0 - smoothstep(0.0, 0.12, uT);
        if (lf > 0.01) {
          for (int i = 0; i < 8; i++) {
            float fi = float(i);
            float ang = fi * 0.7854 + (h2(vec2(fi, 1.0)) - 0.5) * 0.38 + uSem * 0.03;
            vec2 dir = vec2(cos(ang), sin(ang)), nor = vec2(-dir.y, dir.x);
            vec2 cen = (vec2(h2(vec2(fi, 2.0)), h2(vec2(fi, 3.0))) - 0.5) * 0.34;
            vec2 q = p - cen;
            float s = dot(q, dir), d = abs(dot(q, nor));
            float R = 0.86;
            float vis = smoothstep(-R - 0.03, -R + 0.03, s) * (1.0 - smoothstep(R - 0.03, R + 0.03, s)) * (1.0 - smoothstep(R * 0.7, R, abs(s)));
            float aa = max(fwidth(d) * 1.1, 0.003);
            float core = 1.0 - smoothstep(0.005, 0.016 + aa, d);
            float a2 = clamp((core * 0.55 + exp(-pow(d / 0.032, 2.0)) * 0.22) * vis * lf, 0.0, 1.0);
            vec3 lc = mix(uA * 0.88, uB, core * 0.6);
            acc = acc * (1.0 - a2) + lc * a2; al = al * (1.0 - a2) + a2;
          }
        }
        float e = 1.0 - pow(1.0 - uT, 2.0);
        for (int i = 0; i < 20; i++) {
          float fi = float(i);
          float ang = fi * 0.314 + h2(vec2(fi, 7.0)) * 0.7 + uSem * 0.04;
          float r0 = 0.13 + 0.4 * h2(vec2(fi, 8.0));
          vec2 dir = vec2(cos(ang), sin(ang));
          vec2 pos = dir * r0 * (0.35 + 1.05 * e) + vec2(sin(fi * 2.0 + uSem), cos(fi * 1.7)) * 0.14 * e;
          vec2 q = p - pos;
          float rot = fi + uT * (h2(vec2(fi, 9.0)) - 0.5) * 5.0;
          float c = cos(rot), s = sin(rot); q = mat2(c, -s, s, c) * q;
          float sz = 0.05 + 0.085 * h2(vec2(fi, 10.0));
          float d = abs(q.x) / (sz * 0.6) + abs(q.y) / sz;
          float aa = max(fwidth(d) * 1.1, 0.01);
          float m = 1.0 - smoothstep(0.84 - aa, 1.04 + aa, d);
          float a2 = m * smoothstep(0.0, 0.08, uT) * (1.0 - smoothstep(0.42, 1.0, uT)) * 0.92;
          float fac = smoothstep(-0.15, 0.18, q.y) * 0.42 + smoothstep(-0.04, 0.15, q.x) * 0.34;
          vec3 fc = mix(uA * 0.64, mix(uA, uB, 0.52), clamp(fac, 0.0, 1.0));
          fc = mix(fc, uC, smoothstep(0.72, 1.0, d) * 0.3);
          acc = acc * (1.0 - a2) + fc * a2; al = al * (1.0 - a2) + a2;
        }
        if (al < 0.01) discard;
        gl_FragColor = vec4(acc / max(al, 0.001), al); return;
      }
    } else if (uTipo < 7.5) { // marea blanca: espuma, ola con cresta y estela de sal
      if (uFase < 0.5) {
        vec3 acc = vec3(0.0); float al = 0.0;
        float wob = 0.10 * sin(p.y * 6.5 + uSem) + 0.05 * sin(p.y * 15.0 + 1.3);
        float d = abs(p.x - wob);
        float w = 0.10 + 0.055 * ruido(vec2(p.y * 8.0, 2.0 + uT * 1.5));
        float aa = max(fwidth(d) * 1.0, 0.006);
        float head = clamp(uT * 2.2, 0.0, 1.0);
        float reveal = 1.0 - smoothstep(head * 1.06 - 0.18, head * 1.06, abs(p.y));
        float foam = (1.0 - smoothstep(w, w + aa * 2.4, d)) * reveal;
        float n = ruido(vec2(p.y * 16.0, p.x * 9.0 + uSem));
        foam *= 0.55 + 0.45 * smoothstep(0.18, 0.7, n + 0.32 * (1.0 - d / max(w, 0.01)));
        float alpha = foam * smoothstep(0.0, 0.12, uT) * (1.0 - smoothstep(0.78, 1.0, uT)) * 0.82;
        vec3 col = mix(uA, uB, clamp(0.55 + 0.45 * n - d * 0.4, 0.0, 1.0));
        col = mix(col, uC, 0.22 * smoothstep(0.55, 0.9, ruido(vec2(p.y * 22.0, 7.0))));
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha); return;
      } else if (uFase < 1.5) {
        vec3 acc = vec3(0.0); float al = 0.0;
        float x = p.x;
        float nn = ruido(vec2(x * 6.0 + uSem, p.y * 5.0 - uT * 2.0));
        float sube = smoothstep(-0.94, 0.08, x);
        float cresta = -1.0 + 1.46 * sube + (nn - 0.5) * 0.05 * sube;
        float masa = (1.0 - smoothstep(cresta - 0.022, cresta + 0.026, p.y)) * (1.0 - smoothstep(0.0, 0.22, x)) * smoothstep(-0.99, -0.9, x);
        vec2 cR = vec2(0.22, 0.12);
        vec2 dq = vec2(p.x - cR.x, p.y - cR.y);
        float rH = length(dq * vec2(1.0, 1.12));
        float an = atan(dq.y, dq.x);
        float am = smoothstep(-0.95, -0.35, an) * (1.0 - smoothstep(2.15, 2.8, an));
        float tubo = (1.0 - smoothstep(0.115, 0.185, abs(rH - 0.44))) * am;
        float lado = 1.0 - smoothstep(0.90, 0.995, abs(x));
        float shape = max(masa, tubo) * lado;
        float grad = clamp((p.y + 1.0) * 0.55, 0.0, 1.0);
        vec3 agua = uA * vec3(0.56, 0.80, 0.94);
        vec3 cBody = mix(agua * 0.32, agua * 0.98, grad);
        float estr = smoothstep(0.60, 0.86, ruido(vec2(x * 8.0 + 2.0, p.y * 12.0 - uT * 4.0))) * smoothstep(0.05, 0.45, grad);
        cBody = mix(cBody, agua * 1.18, estr * 0.48);
        float sal = ruido(vec2(x * 15.0 + uSem, p.y * 17.0 - uT * 5.0));
        float foamM = (1.0 - smoothstep(0.0, 0.15 + 0.06 * nn, cresta - p.y)) * masa;
        float foamT = smoothstep(0.385, 0.44, rH) * tubo + (1.0 - smoothstep(0.18, 0.25, abs(rH - 0.44))) * tubo * 0.35;
        float espuma = max(foamM, foamT) * (0.48 + 0.52 * smoothstep(0.14, 0.62, sal)) * lado;
        vec3 cEsp = mix(agua * 1.25, uB, smoothstep(0.18, 0.65, sal));
        cEsp = mix(cEsp, uC, 0.18 * smoothstep(0.60, 0.94, ruido(vec2(x * 27.0, p.y * 19.0))));
        float aBody = shape * 0.80;
        acc = acc * (1.0 - aBody) + cBody * aBody; al = al * (1.0 - aBody) + aBody;
        float aEsp = clamp(espuma * 0.92, 0.0, 1.0) * shape;
        acc = acc * (1.0 - aEsp) + cEsp * aEsp; al = al * (1.0 - aEsp) + aEsp;
        // gotas y sal en la cresta y en el rizo
        float gotas = smoothstep(0.64, 0.85, ruido(vec2(x * 21.0 + uSem, p.y * 23.0 - uT * 6.0))) * (smoothstep(0.18, 0.02, abs(p.y - cresta - 0.08)) * sube + smoothstep(0.09, 0.02, abs(rH - 0.50)) * am) * lado;
        float aGot = clamp(gotas, 0.0, 1.0) * 0.72;
        acc = acc * (1.0 - aGot) + mix(uB, uC, 0.22) * aGot; al = al * (1.0 - aGot) + aGot;
        float fade = smoothstep(0.0, 0.08, uT) * (1.0 - smoothstep(0.86, 1.0, uT));
        al *= fade;
        if (al < 0.02) discard;
        gl_FragColor = vec4(acc / max(al, 0.001), al); return;
      } else {
        vec3 acc = vec3(0.0); float al = 0.0;
        float n1 = ruido(vec2(p.x * 3.2 + uSem, p.y * 2.6));
        float n2 = ruido(vec2(p.x * 8.0 - uSem, p.y * 7.5 + 3.0));
        float n3 = ruido(vec2(p.x * 17.0, p.y * 15.0 + uSem));
        float mancha = n1 * 0.45 + n2 * 0.35 + n3 * 0.20;
        float bandas = 0.5 + 0.5 * sin(p.x * 7.0 + 1.1 * sin(p.y * 5.0 + uSem));
        float bordeX = smoothstep(-1.0, -0.8, p.x) * (1.0 - smoothstep(0.8, 1.0, p.x));
        float bordeY = smoothstep(-1.0, -0.7, p.y) * (1.0 - smoothstep(0.7, 1.0, p.y));
        float lim = bordeX * bordeY;
        float foam = smoothstep(0.50, 0.74, mancha + 0.14 * bandas) * lim;
        float dryEdge = uT * 1.02 - 0.05;
        float keep = smoothstep(dryEdge - 0.10, dryEdge + 0.10, mancha * 0.55 + n2 * 0.45);
        float alpha = foam * keep * (1.0 - smoothstep(0.84, 1.0, uT)) * 0.5;
        vec3 agua = uA * vec3(0.86, 0.98, 1.03);
        vec3 col = mix(agua * 0.88, uB, smoothstep(0.35, 0.78, n2) * 0.5 + smoothstep(0.7, 0.92, n3) * 0.18);
        col = mix(col, uC, 0.24 * smoothstep(0.55, 0.9, n3));
        float grano = smoothstep(0.70, 0.84, n3) * smoothstep(0.38, 0.58, mancha) * lim;
        alpha = max(alpha, grano * keep * 0.6);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha); return;
      }
    } else if (uTipo < 8.5) { // derrumbe: polvo, grieta oscura con borde ceniza y lajas
      if (uFase < 0.5) {
        float n1 = ruido(vec2(p.x * 3.2 + uSem, p.y * 2.6 - uT * 2.2));
        float n2 = ruido(vec2(p.x * 7.0, p.y * 6.0 - uT * 3.2)) * 0.62 + ruido(vec2(p.x * 13.0 + 5.0, p.y * 11.0 - uT * 4.0)) * 0.38;
        float sy = (p.y + 1.0) * 0.5;
        float rise = smoothstep(0.0, 0.35, sy + uT * 0.35) * (1.0 - smoothstep(0.55 + uT * 0.35, 0.9 + uT * 0.2, sy));
        float nube = smoothstep(0.36, 0.74, n1 * 0.55 + n2 * 0.45 + 0.12);
        float lateral = 0.65 + 0.35 * sin(p.x * 3.6 + 0.7) * sin(p.x * 1.9 - 0.4);
        float alpha = nube * rise * lateral * smoothstep(0.0, 0.18, uT) * (1.0 - smoothstep(0.72, 1.0, uT)) * 0.52;
        if (alpha < 0.01) discard;
        vec3 col = mix(uA * 0.72, uA * 1.18, n2);
        col = mix(col, uB, 0.15 * smoothstep(0.55, 0.9, n2));
        gl_FragColor = vec4(col, alpha); return;
      } else {
        float cerrando = uFase > 1.5 ? 1.0 : 0.0;
        float open = cerrando > 0.5 ? 1.0 - smoothstep(0.04, 0.95, uT) : smoothstep(0.0, 0.52, uT);
        float head = cerrando > 0.5 ? 1.0 : clamp(uT * 1.9, 0.0, 1.0);
        float fx = (p.x + 1.0) * 0.5;
        float jag = jagDer(p.x);
        float d = abs(p.y - jag);
        float aa = max(fwidth(d) * 1.0, 0.004);
        float taper = 0.22 + 0.78 * pow(sin(3.1416 * clamp(fx, 0.0, 1.0)), 0.30);
        float w = (0.19 + 0.09 * ruido(vec2(p.x * 7.0, 3.0))) * open * taper;
        float ew = (0.055 + 0.035 * ruido(vec2(p.x * 9.0, 6.0))) * open * taper;
        float visX = (1.0 - smoothstep(head - 0.07, head + 0.02, fx + abs(jag) * 0.05)) * smoothstep(-0.02, 0.04, fx);
        if (open < 0.01 || visX < 0.004) discard;
        vec3 acc = vec3(0.0); float al = 0.0;
        // lajas levantadas a ambos lados
        for (int i = 0; i < 8; i++) {
          float fi = float(i);
          float lado = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
          float j = floor(fi * 0.5);
          float fxi = 0.14 + j * 0.22 + (h2(vec2(fi, 2.0)) - 0.5) * 0.06;
          float visL = 1.0 - smoothstep(head - 0.04, head + 0.01, fxi);
          if (visL < 0.01) continue;
          float jxi = jagDer(fxi * 2.0 - 1.0);
          float lift = open * (0.55 + 0.45 * h2(vec2(fi, 3.0)));
          vec2 cen = vec2(fxi * 2.0 - 1.0 + 0.05 * lado * lift, jxi + lado * (ew + w + (0.13 + 0.10 * h2(vec2(fi, 4.0))) * lift));
          vec2 q = p - cen;
          float rot = (h2(vec2(fi, 5.0)) - 0.5) * 0.7 + lado * 0.26 * lift;
          float c = cos(rot), s = sin(rot); q = mat2(c, -s, s, c) * q;
          float esc = 0.5 + 0.5 * lift;
          float sx = (0.10 + 0.10 * h2(vec2(fi, 6.0))) * esc;
          float sy = (0.035 + 0.050 * h2(vec2(fi, 7.0))) * esc;
          float sd = max(abs(q.x) / max(sx, 0.01), abs(q.y) / max(sy, 0.008));
          float aaS = max(fwidth(sd) * 1.1, 0.02);
          float m = (1.0 - smoothstep(0.82 - aaS, 1.02 + aaS, sd)) * visL;
          float aS = m * 0.84 * smoothstep(0.08, 0.4, open);
          float tono = 0.38 + 0.34 * h2(vec2(fi, 8.0)) + 0.16 * smoothstep(-sy, sy, q.y);
          vec3 sc = mix(uA * 0.5, mix(uA, uB, 0.36), tono);
          sc *= 0.68 + 0.34 * (1.0 - smoothstep(0.25, 0.95, sd));
          sc = mix(sc, uA * 0.3, smoothstep(0.72, 1.0, sd) * 0.6);
          acc = acc * (1.0 - aS) + sc * aS; al = al * (1.0 - aS) + aS;
        }
        // borde ceniza
        float nEdge = ruido(vec2(p.x * 8.0, p.y * 7.0 + uSem));
        float mEdge = smoothstep(w - aa, w + aa, d) * (1.0 - smoothstep(w + ew - aa, w + ew + aa, d)) * visX;
        float aE = mEdge * 0.88;
        vec3 cE = mix(uA * 0.82, uB, 0.12 + 0.22 * nEdge);
        cE *= 0.78 + 0.22 * nEdge;
        acc = acc * (1.0 - aE) + cE * aE; al = al * (1.0 - aE) + aE;
        // interior oscuro
        float mDark = (1.0 - smoothstep(w - aa, w + aa, d)) * visX;
        float aD = mDark * 0.97;
        vec3 cD = mix(vec3(0.020, 0.017, 0.015), uA * 0.16, 0.2 + 0.25 * nEdge);
        acc = acc * (1.0 - aD) + cD * aD; al = al * (1.0 - aD) + aD;
        // grietas secundarias finas
        float d2 = abs(p.y - (jag * 0.75 + 0.22 * sin(p.x * 8.0 + 2.0) * step(0.0, p.y)));
        float mB = (1.0 - smoothstep(w * 0.22, w * 0.22 + aa * 1.4, d2)) * visX * smoothstep(0.35, 0.55, fx) * (0.5 + 0.5 * nEdge);
        mB *= 0.55;
        float aB = mB;
        vec3 cB = mix(uA * 0.35, uB * 0.38, 0.25 + 0.25 * nEdge);
        acc = acc * (1.0 - aB) + cB * aB; al = al * (1.0 - aB) + aB;
        al *= cerrando > 0.5 ? (1.0 - smoothstep(0.9, 1.0, uT)) : 1.0;
        if (al < 0.01) discard;
        gl_FragColor = vec4(acc / max(al, 0.001), al); return;
      }
    } else { // aguja del cuarzo: punto, haz finisimo con anillos y cristales
      if (uFase < 0.5) {
        float r = length(p);
        float core = exp(-r * r * 18.0);
        float halo = exp(-r * r * 3.4);
        float cruz = exp(-abs(p.x) * 22.0) * exp(-p.y * p.y * 14.0) + exp(-abs(p.y) * 22.0) * exp(-p.x * p.x * 14.0);
        float alpha = clamp(core * 0.92 + halo * 0.32 + cruz * 0.42, 0.0, 1.0);
        alpha *= smoothstep(0.0, 0.14, uT) * (1.0 - smoothstep(0.78, 1.0, uT));
        if (alpha < 0.01) discard;
        vec3 hielo = uA * vec3(0.58, 0.88, 1.12);
        vec3 col = mix(hielo, uB, clamp(core * 1.25 + cruz * 0.8, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha * 0.9); return;
      } else if (uFase < 1.5) {
        float head = -1.0 + 2.0 * clamp(uT * 2.6, 0.0, 1.0);
        float tail = -1.0 + 2.0 * clamp((uT - 0.28) * 1.35, 0.0, 1.0);
        if (head - tail < 0.01) discard;
        float fade = smoothstep(0.0, 0.04, uT) * (1.0 - smoothstep(0.88, 1.0, uT));
        float asp = max(uP.z, 1.0);
        float maskX = smoothstep(tail - 0.05, tail + 0.015, p.x) * (1.0 - smoothstep(head - 0.015, head + 0.03, p.x));
        maskX *= smoothstep(-1.0, -0.92, p.x) * (1.0 - smoothstep(0.9, 1.0, p.x));
        float ay = abs(p.y);
        float aa = max(fwidth(p.y) * 1.0, 0.003);
        float core = 1.0 - smoothstep(0.019, 0.036 + aa, ay);
        core *= 0.80 + 0.20 * ruido(vec2(p.x * 32.0, uT * 6.0));
        float halo = exp(-pow(ay / 0.11, 2.0));
        float halo2 = exp(-pow(ay / 0.36, 2.0));
        vec3 hielo = uA * vec3(0.58, 0.88, 1.12);
        vec3 bordeFrio = mix(uA * 0.42, vec3(0.22, 0.48, 0.58), 0.4);
        float alpha = clamp(core * 0.78 + halo * 0.38 + halo2 * 0.22, 0.0, 1.0);
        vec3 col = mix(hielo, uB, clamp(core * 0.95, 0.0, 1.0));
        col = mix(col, bordeFrio, halo2 * (1.0 - core) * 0.45);
        // anillos perpendiculares
        for (int i = 0; i < 6; i++) {
          float fi = float(i);
          float xi = -0.72 + fi * 0.29;
          float aparece = smoothstep(xi - 0.05, xi + 0.04, head);
          float seVa = 1.0 - smoothstep(xi - 0.05, xi + 0.04, tail);
          if (aparece <= 0.001 || seVa <= 0.001) continue;
          float ry = 0.42 + 0.05 * sin(fi * 2.1 + uSem);
          vec2 qd = vec2((p.x - xi) * asp / 0.24, p.y / ry);
          float rr = length(qd);
          float ring = exp(-pow((rr - 0.78) / 0.15, 2.0));
          float ring2 = exp(-pow((rr * 1.35 - 0.78) / 0.14, 2.0)) * 0.28;
          float rv = (ring + ring2) * aparece * seVa * 0.78;
          float rcol = clamp(ring * 0.85, 0.0, 1.0);
          col = mix(col, mix(hielo * 1.1, uB, rcol * 0.42), clamp(rv, 0.0, 0.92));
          alpha = max(alpha, clamp(rv, 0.0, 1.0));
        }
        alpha *= maskX * fade;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha); return;
      } else {
        vec3 acc = vec3(0.0); float al = 0.0;
        vec3 hielo = uA * vec3(0.58, 0.88, 1.12);
        float asp = max(uP.z, 1.0);
        for (int i = 0; i < 12; i++) {
          float fi = float(i);
          float x = -0.84 + (fi + 0.5) / 12.0 * 1.68 + 0.035 * sin(fi * 3.1 + uSem);
          float y = (h2(vec2(fi, 2.0)) - 0.5) * 0.85 + 0.07 * sin(uT * 4.6 + fi * 2.2);
          vec2 q = p - vec2(x, y);
          float rot = (h2(vec2(fi, 3.0)) - 0.5) * 0.8 + uT * 0.7 * (h2(vec2(fi, 5.0)) - 0.5);
          float c = cos(rot), s = sin(rot); q = mat2(c, -s, s, c) * q;
          vec2 qa = vec2(q.x * asp, q.y);
          float sz = 0.07 + 0.07 * h2(vec2(fi, 4.0));
          float d = abs(qa.x) / (sz * 0.55) + abs(qa.y) / sz;
          float aa = max(fwidth(d) * 1.1, 0.012);
          float m = 1.0 - smoothstep(0.84 - aa, 1.04 + aa, d);
          float a2 = m * smoothstep(0.0, 0.14, uT) * (1.0 - smoothstep(0.72, 1.0, uT)) * 0.9;
          float fac = smoothstep(-0.1, 0.2, qa.y) * 0.35 + smoothstep(-0.08, 0.16, qa.x) * 0.45;
          vec3 cc = mix(uA * 0.5, mix(hielo, uB, 0.55), clamp(fac, 0.0, 1.0));
          cc = mix(cc, uC, smoothstep(0.72, 1.0, d) * 0.25);
          acc = acc * (1.0 - a2) + cc * a2; al = al * (1.0 - a2) + a2;
        }
        if (al < 0.01) discard;
        gl_FragColor = vec4(acc / max(al, 0.001), al); return;
      }
    }
    if (luz < 0.03 || alfa < 0.004) discard;
    gl_FragColor = vec4(mix(uA, uB, clamp(luz * 0.8 - 0.2, 0.0, 1.0)) * min(luz, 1.4) * (uTipo < 1.5 ? 0.42 : uTipo < 2.5 ? 0.8 : 0.4), alfa);
  }
`;

interface Mota { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; vida: number; g: number; freno: number; onda: number; modo: number; rebotes: number; parado: boolean; giroFijo: number; giroCfg: number }
interface Pieza { m: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; t: number; vida: number; espera: number; mov?: { x0: number; z0: number; dx: number; dz: number; dist: number } }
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
        uniforms: { uN: { value: RUIDO }, uT: { value: 0 }, uTipo: { value: 0 }, uFase: { value: 0 }, uSem: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() }, uP: { value: new THREE.Vector4() } } }));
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
    u.uFase.value = 0;
    u.uP.value.set(0, 0, 0, 0);
    u.uC.value.setHex(COL[el][1]);
    u.uA.value.setHex(COL[el][0]);
    u.uB.value.setHex(COL[el][1]);
    p.mov = undefined;
    return p;
  }

  private piezaEsp(tipo: number, fase: number, x: number, y: number, z: number, w: number, h: number, vida: number, a: number, b: number, c: number, espera = 0): Pieza {
    const p = this.piezas.find((q) => q.vida <= 0) ?? this.piezas.reduce((m, n) => (m.t / m.vida > n.t / n.vida ? m : n));
    p.t = 0; p.vida = vida; p.espera = espera; p.mov = undefined;
    p.m.visible = espera <= 0;
    p.m.position.set(x, y, z);
    p.m.scale.set(w, h, 1);
    p.m.rotation.set(0, 0, 0);
    p.m.quaternion.copy(this.billboard);
    p.m.renderOrder = 41;
    p.m.material.depthTest = true;
    p.m.material.blending = THREE.NormalBlending;
    const u = p.m.material.uniforms;
    u.uT.value = 0;
    u.uTipo.value = tipo;
    u.uFase.value = fase;
    u.uSem.value = Math.random() * 40;
    u.uA.value.setHex(a);
    u.uB.value.setHex(b);
    u.uC.value.setHex(c);
    u.uP.value.set(0, 0, 0, 0);
    return p;
  }

  private orientarSuelo(m: THREE.Mesh, yaw: number): void {
    const qy = new THREE.Quaternion().setFromAxisAngle(EJE_Y, yaw);
    m.quaternion.copy(qy).multiply(Q_SUELO);
  }

  private emitPolvo(x: number, z: number, fx: number, fz: number, d0: number, d1: number, n: number, a: number, b: number): void {
    const R = Math.random, cfg: ConfigElemento = { ...CONFIG_NEUTRA, movimiento: 'sube', giro: 0.5, brillo: 0.85 };
    for (let i = 0; i < n; i++) {
      const d = d0 + (d1 - d0) * R(), lado = (R() - 0.5) * 1.0;
      const px = x + fx * d - fz * lado, pz = z + fz * d + fx * lado;
      const col = R() < 0.65 ? a : b;
      this.mota(FORMA.ceniza, cfg, px, 0.1 + R() * 0.25, pz, (R() - 0.5) * 0.9, 0.6 + R() * 0.9, (R() - 0.5) * 0.9, 0.16 + R() * 0.22, 0.75 + R() * 0.55, col, 0, 1.6, 0.7);
    }
  }

  /** Aviso de un especial de arma (fase 0): se ve durante el armado, antes del golpe */
  avisoEspecial(tipo: TipoEspecialVfx, x: number, z: number, fx: number, fz: number, a: number, b: number, c: number, p: ParametrosEspecial = {}): void {
    const T = TIPO_ESP[tipo];
    const yaw = Math.atan2(-fz, fx);
    if (tipo === 'ultimoFilo') {
      this.piezaEsp(T, 0, x, 1.35, z, 2.4, 2.8, 0.42, a, b, c);
    } else if (tipo === 'corriente') {
      const q = this.piezaEsp(T, 0, x, 0.072, z, 3.0, 3.0, 0.42, a, b, c);
      this.orientarSuelo(q.m, yaw);
    } else if (tipo === 'facetas') {
      this.piezaEsp(T, 0, x, 1.35, z, 2.5, 3.0, 0.42, a, b, c);
    } else if (tipo === 'marea') {
      const q = this.piezaEsp(T, 0, x + fx * 1.0, 0.074, z + fz * 1.0, 2.4, 5.6, 0.42, a, b, c);
      this.orientarSuelo(q.m, yaw);
    } else if (tipo === 'derrumbe') {
      const L = 7.2, factor = Math.hypot(fx, fz * 0.75);
      this.piezaEsp(T, 0, x + fx * 3.6, 1.12, z + fz * 3.6, L * factor, 2.35, 0.42, a, b, c);
      this.emitPolvo(x, z, fx, fz, 0.6, 5.8, 9, a, c);
    } else {
      const q = this.piezaEsp(T, 0, x + fx * 0.85, 1.28, z + fz * 0.85, 1.0, 1.0, 0.42, a, b, c);
      q.m.material.uniforms.uP.value.set(p.radio ?? 0, 0, 0, 0);
    }
  }

  /** Golpe de un especial de arma (fase 1): el cuerpo principal, ya en direccion de Sela */
  golpeEspecial(tipo: TipoEspecialVfx, x: number, z: number, fx: number, fz: number, a: number, b: number, c: number, p: ParametrosEspecial = {}): void {
    const T = TIPO_ESP[tipo];
    const yaw = Math.atan2(-fz, fx);
    if (tipo === 'ultimoFilo') {
      const radio = p.radio ?? 2.8;
      const q = this.piezaEsp(T, 1, x, 0.076, z, radio * 2, radio * 2, 0.58, a, b, c);
      this.orientarSuelo(q.m, yaw);
      q.m.material.uniforms.uP.value.x = p.rojo ?? 0;
    } else if (tipo === 'corriente') {
      const L = p.largo ?? 6.4, W = p.ancho ?? 3.4;
      const q = this.piezaEsp(T, 1, x + fx * L * 0.5, 0.078, z + fz * L * 0.5, L, W, 0.74, a, b, c);
      this.orientarSuelo(q.m, yaw);
      q.m.material.uniforms.uP.value.set(L, W, 0, 0);
    } else if (tipo === 'facetas') {
      const size = p.tamano ?? 3.2;
      this.piezaEsp(T, 1, x, 1.2, z, size, size, p.dur ?? 0.52, a, b, c, p.espera ?? 0.10);
    } else if (tipo === 'marea') {
      const L = p.largo ?? 8, W = p.ancho ?? 5.2, dur = p.dur ?? 0.8;
      const q = this.piezaEsp(T, 1, x, 0.82, z, W, 1.6, dur, a, b, c);
      q.m.quaternion.copy(this.billboard);
      q.mov = { x0: x, z0: z, dx: fx, dz: fz, dist: L };
      q.m.material.uniforms.uP.value.set(L, W, 0, 0);
    } else if (tipo === 'derrumbe') {
      const len = p.largo ?? 7, width = Math.max(1.6, p.ancho ?? 2.2);
      const q = this.piezaEsp(T, 1, x + fx * len * 0.5, 0.08, z + fz * len * 0.5, len, width, 0.55, a, b, c);
      this.orientarSuelo(q.m, yaw);
      q.m.material.uniforms.uP.value.set(len, width, 1, 0);
      this.emitPolvo(x, z, fx, fz, 0.8, len * 0.95, 10, a, c);
    } else {
      const L = p.largo ?? 9, factor = Math.hypot(fx, fz * 0.75), dur = p.dur ?? 0.55;
      const q = this.piezaEsp(T, 1, x + fx * L * 0.5, 0.85, z + fz * L * 0.5, L * factor, 1.5, dur, a, b, c);
      q.m.quaternion.copy(this.billboard);
      q.m.rotateZ(Math.atan2(-fz * 0.75, fx));
      q.m.material.uniforms.uP.value.set(L, factor, (L * factor) / 1.5, 0);
    }
  }

  /** Resto de un especial de arma (fase 2): lo que queda despues del golpe */
  restoEspecial(tipo: TipoEspecialVfx, x: number, z: number, fx: number, fz: number, a: number, b: number, c: number, p: ParametrosEspecial = {}): void {
    const T = TIPO_ESP[tipo];
    const yaw = Math.atan2(-fz, fx);
    if (tipo === 'ultimoFilo') {
      const radio = p.radio ?? 2.8;
      this.piezaEsp(T, 2, x + fx * 1.7, 0.82, z + fz * 1.7, radio * 1.55, 2.1, 1.15, a, b, c, p.espera ?? 0.6);
      const R = Math.random, cfg: ConfigElemento = { ...CONFIG_NEUTRA, movimiento: 'cae', giro: 0.7, brillo: 0.9 };
      for (let i = 0; i < 12; i++) {
        const ald = (R() - 0.5) * 2.4, d = 1.4 + R() * 1.7;
        this.mota(FORMA.esquirla, cfg, x + fx * d - fz * ald, 0.55 + R() * 0.5, z + fz * d + fx * ald, fx * (0.6 + R() * 1.6) - fz * (R() - 0.5) * 2.4, 1.4 + R() * 2.2, fz * (0.6 + R() * 1.6) + fx * (R() - 0.5) * 2.4, 0.06 + R() * 0.055, 0.9 + R() * 0.55, R() < 0.45 ? a : b, 0, 0.5, 0);
      }
    } else if (tipo === 'corriente') {
      const L = p.largo ?? 6.4, W = p.ancho ?? 3.4;
      const q = this.piezaEsp(T, 2, x + fx * L * 0.5, 0.076, z + fz * L * 0.5, L, W, 0.95, a, b, c, p.espera ?? 0.74);
      this.orientarSuelo(q.m, yaw);
      q.m.material.uniforms.uP.value.set(L, W, 0, 0);
    } else if (tipo === 'facetas') {
      const size = p.tamano ?? 3.2;
      this.piezaEsp(T, 2, x, 1.2, z, size * 1.25, size * 1.25, p.dur ?? 0.55, a, b, c, p.espera ?? 0.62);
    } else if (tipo === 'marea') {
      const L = p.largo ?? 8, W = p.ancho ?? 5.2;
      const q = this.piezaEsp(T, 2, x + fx * L * 0.5, 0.073, z + fz * L * 0.5, L, W, 2.0, a, b, c, p.espera ?? 0.8);
      this.orientarSuelo(q.m, yaw);
      q.m.material.uniforms.uP.value.set(L, W, 0, 0);
    } else if (tipo === 'derrumbe') {
      const len = p.largo ?? 7, width = Math.max(1.6, p.ancho ?? 2.2);
      const q = this.piezaEsp(T, 2, x + fx * len * 0.5, 0.082, z + fz * len * 0.5, len, width, 1.5, a, b, c, p.espera ?? 0.55);
      this.orientarSuelo(q.m, yaw);
      q.m.material.uniforms.uP.value.set(len, width, 0, 0);
    } else {
      const L = p.largo ?? 9, factor = Math.hypot(fx, fz * 0.75);
      const q = this.piezaEsp(T, 2, x + fx * L * 0.5, 0.88, z + fz * L * 0.5, L * factor, 1.35, p.dur ?? 1.45, a, b, c, p.espera ?? 0.55);
      q.m.quaternion.copy(this.billboard);
      q.m.rotateZ(Math.atan2(-fz * 0.75, fx));
      q.m.material.uniforms.uP.value.set(L, factor, (L * factor) / 1.35, 0);
    }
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
      const frac = p.t / p.vida;
      p.m.material.uniforms.uT.value = frac;
      if (p.mov) {
        p.m.position.x = p.mov.x0 + p.mov.dx * p.mov.dist * frac;
        p.m.position.z = p.mov.z0 + p.mov.dz * p.mov.dist * frac;
      }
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
