import * as THREE from 'three';
import { GLSL_FIGURA, GLSL_LISA } from './formas';
export const MV = `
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
export const MF = `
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
export const PF = `
  uniform float uT, uTipo, uFase, uSem; uniform vec3 uA, uB, uC; uniform vec4 uP; varying vec2 vUv;
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSem) * 43758.5453); }
  uniform sampler2D uN; float ruido(vec2 p) { return texture2D(uN, (p + uSem) / 64.0).r; }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
  float liso(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
  float borde8(vec2 u) { float dx = min(u.x, 1.0 - u.x), dy = min(u.y, 1.0 - u.y); return smoothstep(0.08, 0.18, min(dx, dy)); }
  float jagDer(float x) {
    float q = x * 5.2 + 10.0, i = floor(q), f = fract(q);
    float a = h2(vec2(i, 4.0)) - 0.5, b = h2(vec2(i + 1.0, 4.0)) - 0.5;
    float zig = mix(a, b, abs(f * 2.0 - 1.0)) * 0.62;
    return zig + (ruido(vec2(x * 2.6 + uSem, 2.0)) - 0.5) * 0.22 + 0.03 * sin(x * 23.0 + uSem);
  }
  vec4 efectoFx() {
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
      return vec4(c * (0.74 - baja * 0.25) * mask, mix(0.75, 1.0, smoothstep(0.10 - aa, 0.10 + aa, k)) * mask);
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
        return vec4(col, alpha * 0.84);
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
        return vec4(col * (0.95 + 0.15 * filo), alpha);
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
        return vec4(acc / max(al, 0.001), al * 0.92);
      }
    } else if (uTipo < 5.5) { // corriente del vado: agua translucida con filo de laton, reflejos y espuma
      float L = max(uP.x, 0.1), W = max(uP.y, 0.1);
      float borde = borde8(u);
      vec3 agua = vec3(0.13, 0.42, 0.56);
      vec3 aguaClaro = vec3(0.34, 0.70, 0.84);
      if (uFase < 0.5) {
        // hilos de agua a los pies, no rayas
        vec2 q = p * 1.5;
        float x = q.x, y = q.y;
        float head = mix(-0.50, 1.25, smoothstep(0.0, 0.45, uT));
        vec3 acc = vec3(0.0); float al = 0.0;
        for (int i = 0; i < 6; i++) {
          float fi = float(i);
          float by = (fi - 2.5) * 0.155;
          float wob = 0.14 * sin(x * 4.2 + fi * 1.7 + uSem) + 0.06 * sin(x * 8.8 - fi * 2.3 + 1.0);
          float d = abs(y - (by + wob));
          float tip = smoothstep(-0.55, -0.22, x) * smoothstep(head + 0.05, head - 0.22, x);
          float w = (0.032 + 0.030 * ruido(vec2(x * 6.0, fi * 3.0))) * (0.25 + 0.75 * tip);
          float aa = max(fwidth(d) * 1.0, 0.004);
          float cuerpo = (1.0 - smoothstep(w, w + aa, d)) * tip;
          float filo = exp(-pow((d - w) / 0.011, 2.0)) * tip;
          float flujo = ruido(vec2(x * 3.2 - uT * 8.0, fi * 2.0));
          float brillo = smoothstep(0.62, 0.88, flujo) * (1.0 - smoothstep(0.0, w * 0.45, d)) * tip;
          vec3 cuerpoCol = mix(agua, aguaClaro, 0.15 + 0.55 * flujo);
          float aC = cuerpo * (0.40 + 0.18 * flujo);
          acc = acc * (1.0 - aC) + cuerpoCol * aC; al = al * (1.0 - aC) + aC;
          float aF = clamp(filo * 0.85, 0.0, 1.0);
          acc = acc * (1.0 - aF) + uA * aF; al = al * (1.0 - aF) + aF;
          float aB = clamp(brillo * 0.62, 0.0, 1.0);
          acc = acc * (1.0 - aB) + uB * aB; al = al * (1.0 - aB) + aB;
        }
        // gotas y ondas alrededor de los pies
        for (int i = 0; i < 12; i++) {
          float fi = float(i);
          float ang = h2(vec2(fi, 3.0)) * 6.2832 + uT * 0.8;
          float rad = 0.14 + 0.60 * h2(vec2(fi, 5.0)) + 0.25 * smoothstep(0.1, 0.7, uT);
          vec2 pos = vec2(cos(ang), sin(ang) * 0.85) * rad;
          float r = 0.022 + 0.032 * h2(vec2(fi, 7.0));
          float d = length(q - pos);
          float aa = max(fwidth(d) * 1.0, 0.004);
          float m = (1.0 - smoothstep(r - aa, r + aa, d)) * smoothstep(0.02, 0.16, uT);
          float aG = m * 0.78;
          acc = acc * (1.0 - aG) + mix(uB, aguaClaro, 0.35) * aG; al = al * (1.0 - aG) + aG;
        }
        float fade = smoothstep(0.0, 0.10, uT) * (1.0 - smoothstep(0.78, 1.0, uT)) * borde;
        al *= fade;
        if (al < 0.02) discard;
        return vec4(acc / max(al, 0.001), al);
      } else {
        return vec4(0.0);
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
        return vec4(acc / max(al, 0.001), al * 0.86);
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
        return vec4(acc / max(al, 0.001), al);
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
        return vec4(acc / max(al, 0.001), al);
      }
    } else if (uTipo < 7.5) { // marea blanca: encaje de espuma, ola con volumen y sal que se seca en granos
      float borde = borde8(u);
      if (uFase < 0.5) {
        // linea de espuma: burbujas y encaje, no un gusano liso
        vec2 q = vec2(p.x * 1.2, p.y * 2.8);
        float x = q.x, y = q.y;
        float wob = 0.16 * sin(y * 1.7 + uSem) + 0.07 * sin(y * 4.3 + 1.3);
        float d = abs(x - wob);
        float head = clamp(uT * 2.2, 0.0, 1.0);
        float reveal = 1.0 - smoothstep(head * 1.06 - 0.18, head * 1.06, abs(p.y));
        float fade = smoothstep(0.0, 0.12, uT) * (1.0 - smoothstep(0.78, 1.0, uT)) * reveal * borde;
        if (fade < 0.004) discard;
        float n1 = ruido(vec2(y * 4.5 + uSem, x * 8.0 + 1.0));
        float n2 = ruido(vec2(y * 11.0 + 3.0, x * 18.0 - 2.0));
        float ancho = 0.055 + 0.075 * n1;
        float banda = 1.0 - smoothstep(ancho - 0.02, ancho + 0.02, d);
        float encaje = smoothstep(0.48, 0.62, n1 * 0.55 + n2 * 0.45);
        float filo = exp(-pow((d - ancho) / 0.022, 2.0)) * 0.75;
        float mFoam = clamp(max(banda * encaje * 0.75, filo * 0.55), 0.0, 1.0);
        vec3 col0 = mix(uC * 0.92, uA, 0.40);
        float a0 = mFoam * 0.72;
        vec3 acc = col0 * a0; float al = a0;
        for (int i = 0; i < 18; i++) {
          float fi = float(i);
          float yi = mix(-2.45, 2.45, (fi + 0.5) / 18.0) + (h2(vec2(fi, 2.0)) - 0.5) * 0.22;
          float revB = smoothstep(0.0, 0.3, head * 2.95 - abs(yi));
          if (revB > 0.001) {
            float wi = 0.16 * sin(yi * 1.7 + uSem) + 0.07 * sin(yi * 4.3 + 1.3);
            float xi = wi + (h2(vec2(fi, 4.0)) - 0.5) * 0.26;
            float rb = max(0.025 + 0.085 * h2(vec2(fi, 6.0)) * (0.55 + 0.45 * sin(uT * 6.0 + fi)), 0.018);
            float db = length(vec2(x - xi, y - yi));
            float aa = max(fwidth(db) * 1.0, 0.004);
            float ring = exp(-pow((db - rb) / 0.014, 2.0));
            float cuerpo = 1.0 - smoothstep(rb - aa, rb + aa, db);
            float aB = clamp(max(cuerpo * 0.45, ring * 0.85) * revB * smoothstep(0.0, 0.1, uT), 0.0, 1.0);
            vec3 cb = mix(uA, uB, clamp(ring * 0.8 + cuerpo * 0.35, 0.0, 1.0));
            cb = mix(cb, uC, 0.12 * h2(vec2(fi, 8.0)));
            acc = acc * (1.0 - aB) + cb * aB; al = al * (1.0 - aB) + aB;
          }
        }
        float espuma = smoothstep(0.74, 0.9, ruido(vec2(y * 15.0, x * 21.0 + uT * 2.0))) * (1.0 - smoothstep(0.25, 0.5, d));
        float aE = clamp(espuma * 0.70, 0.0, 1.0);
        acc = acc * (1.0 - aE) + mix(uB, uC, 0.2) * aE; al = al * (1.0 - aE) + aE;
        al *= fade;
        if (al < 0.02) discard;
        return vec4(acc / max(al, 0.001), al);
      } else {
        return vec4(0.0);
      }
    } else if (uTipo < 8.5) { // derrumbe: nubes de polvo redondeadas, grieta en zigzag con ramas y lajas
      float borde = borde8(u);
      if (uFase < 0.5) {
        // nubes redondeadas que nacen del suelo, crecen y se disipan antes de tocar los bordes
        float pxm = (p.x + 1.0) * 3.6;
        float pym = (p.y + 1.0) * 1.175;
        vec3 acc = vec3(0.0); float al = 0.0;
        for (int i = 0; i < 7; i++) {
          float fi = float(i);
          float hx = h2(vec2(fi, 2.0));
          float hs = h2(vec2(fi, 5.0));
          float cx = 0.85 + (fi + 0.5) / 7.0 * 5.5 + (hx - 0.5) * 0.40;
          float tb = 0.02 + 0.12 * (cx / 7.2) + 0.05 * hs;
          float age = clamp((uT - tb) / 0.78, 0.0, 1.0);
          if (age > 0.001 && age < 0.999) {
            float env = smoothstep(0.0, 0.16, age) * (1.0 - smoothstep(0.56, 0.95, age));
            float grow = smoothstep(0.0, 0.40, age);
            float cy = 0.18 + (0.22 + 0.68 * hs) * grow + 0.30 * age;
            float rad = (0.42 + 0.30 * hs) * (0.40 + 0.78 * grow) * (1.0 - 0.34 * smoothstep(0.46, 1.0, age));
            float rx = rad * (1.00 + 0.28 * hx);
            float ry = rad * (0.88 + 0.24 * hs);
            vec2 qq = vec2((pxm - cx) / max(rx, 0.05), (pym - cy) / max(ry, 0.05));
            float dn = length(qq);
            float nv = ruido(vec2(pxm * 1.8 + fi * 2.3, pym * 2.0 - uT * 2.2)) * 0.62 + ruido(vec2(pxm * 4.4, pym * 4.2 + fi)) * 0.38;
            float m = 1.0 - smoothstep(0.36, 0.94, dn + (nv - 0.5) * 0.42);
            if (m > 0.004) {
              float aN = m * env * (0.30 + 0.20 * hs) * borde;
              vec3 cN = mix(uA * 0.74, mix(uA, uB, 0.42), smoothstep(0.22, 0.86, nv + 0.28 * (cy / 2.35)));
              acc = acc * (1.0 - aN) + cN * aN; al = al * (1.0 - aN) + aN;
            }
          }
        }
        al *= (1.0 - smoothstep(0.90, 1.0, uT)) * borde;
        if (al < 0.02) discard;
        return vec4(acc / max(al, 0.001), al);
      } else {
        return vec4(0.0);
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
        return vec4(col, alpha * 0.9);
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
        return vec4(col, alpha);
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
        return vec4(acc / max(al, 0.001), al);
      }
    }
    if (luz < 0.03 || alfa < 0.004) discard;
    return vec4(mix(uA, uB, clamp(luz * 0.8 - 0.2, 0.0, 1.0)) * min(luz, 1.4) * (uTipo < 1.5 ? 0.42 : uTipo < 2.5 ? 0.8 : 0.4), alfa);
  }
  void main() {
    vec4 c = efectoFx();
    if (uTipo > 3.5) {
      float dm = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
      c.a *= smoothstep(0.08, 0.18, dm);
    }
    if (c.a < 0.004) discard;
    gl_FragColor = c;
  }
`;

