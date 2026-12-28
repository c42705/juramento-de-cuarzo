import * as THREE from 'three';
import datos from '../../contenido/particulas.json';

/** Formas de las particulas (12x12). Numero = tono, punto = vacio. Una sola textura para todos los emisores. */
export const FORMA = { esquirla: 0, brasa: 1, ceniza: 2, gota: 3, chispa: 4, pluma: 5, copo: 6, hoja: 7, luna: 8, cruz: 9, mota: 10 } as const;
export type Forma = keyof typeof FORMA;
const D: string[] = [
  // esquirla de cristal: tres facetas
  '.......3....|......331...|.....3321...|.....3321...|....33221...|....33221...|...332211...|...32211....|...32211....|....2211....|....211.....|.....1......',
  // brasa: lengua de fuego
  '......1.....|.....11.....|.....12..1..|....122.11..|...1223121..|...1233221..|..12333321..|..12343321..|..12344321..|...1244321..|....12321...|............',
  // ceniza: lamina quemada y mordida
  '............|....22......|..1223321...|.122.33321..|.12233.3221.|..122332221.|.1122322.11.|.11.222211..|..1112.211..|....11111...|.....11.....|............',
  // gota
  '............|......2.....|......2.....|.....22.....|.....232....|....2332....|...223322...|...234322...|...233221...|...122211...|....1111....|............',
  // chispa: destello de cuatro puntas
  '.....3......|.....3......|.....3......|....233.....|...23432....|3333444333..|...23432....|....233.....|.....3......|.....3......|.....3......|............',
  // pluma
  '.........33.|.......3332.|......33322.|....3332322.|...333322212|...33332221.|..33323221..|..3323222...|..332221....|..3221......|.31.........|3...........',
  // copo de nieve
  '.....3......|...3.3.3....|....333.....|.3...3...3..|..3.232.3...|33332423333.|..3.232.3...|.3...3...3..|....333.....|...3.3.3....|.....3......|............',
  // hoja
  '............|........33..|......3332..|....333322..|...33323221.|..33323221..|..33232221..|..3232221...|..322221....|..22211.....|.1..........|1...........',
  // luna: jiron nocturno
  '....3333....|..33332.....|.33321......|.3321.......|33321.......|3332........|3332........|33321.......|.3332.......|.33322...1..|..33332221..|....2221....',
  // cruz de curacion
  '............|....3333....|....3442....|....3442....|.3333443332.|.3444444442.|.3444444442.|.2222442222.|....3442....|....3442....|....2222....|............',
  // mota redonda de polen
  '............|............|....2222....|...233332...|..23344332..|..23444332..|..23443322..|...23333322..|...233322...|....2222....|............|............',
];
const N = D.length, L = 12, CELDA = 16, PAD = 2;
/** Silueta suave: copia las 12x12 con un margen transparente y filtrado lineal (sin cuadraditos) */
export const ATLAS_FORMAS = (() => {
  const W = N * CELDA, H = CELDA, d = new Uint8Array(W * H * 4);
  D.forEach((s, f) => s.split('|').forEach((fila, y) => [...fila].forEach((c, x) => {
    const i = ((y + PAD) * W + f * CELDA + PAD + x) * 4;
    if (c === '.') return;
    d[i] = d[i + 1] = d[i + 2] = Number(c) * 60;
    d[i + 3] = 255;
  })));
  const t = new THREE.DataTexture(d, W, H);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  t.userData.shared = true;
  return t;
})();

export const FORMAS_PARTICULA = ['luz', 'estela', 'cristal', 'voluta', 'destello'] as const;
export type FormaParticula = (typeof FORMAS_PARTICULA)[number];
export const ELEMENTOS_PARTICULA = ['fuego', 'hielo', 'cuarzo', 'noche', 'oro', 'curacion'] as const;
export type ElementoParticula = (typeof ELEMENTOS_PARTICULA)[number];
export const MOVIMIENTOS_PARTICULA = ['normal', 'sube', 'cae'] as const;
export type MovimientoParticula = (typeof MOVIMIENTOS_PARTICULA)[number];
export interface ConfigElemento {
  forma: FormaParticula;
  tamano: number;
  brillo: number;
  duracion: number;
  cantidad: number;
  giro: number;
  /** Proporcion (0-1) de particulas que salen como destello en vez de la forma base */
  destellos: number;
  /** Color del cristal "#rrggbb" ya convertido a numero; si falta se usa el color de siempre */
  color?: number;
  /** Color del destello "#rrggbb" ya convertido a numero; si falta se usa el color de siempre */
  colorDestello?: number;
  movimiento: MovimientoParticula;
}
export const CONFIG_NEUTRA: ConfigElemento = { forma: 'luz', tamano: 1, brillo: 1, duracion: 1, cantidad: 1, giro: 1, destellos: 0, movimiento: 'normal' };
const POR_DEFECTO: Record<ElementoParticula, FormaParticula> = { fuego: 'voluta', hielo: 'cristal', cuarzo: 'cristal', noche: 'voluta', oro: 'estela', curacion: 'luz' };
const CRUDO = (datos ?? {}) as unknown as Record<string, Partial<Omit<ConfigElemento, 'color' | 'colorDestello' | 'movimiento' | 'destellos'>> & { color?: unknown; colorDestello?: unknown; movimiento?: unknown; destellos?: unknown }>;
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 1);
const prop = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1 ? v : 0);
const hex = (v: unknown): number | undefined => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? parseInt(v.slice(1), 16) : undefined);
const mov = (v: unknown): MovimientoParticula => (MOVIMIENTOS_PARTICULA.includes(v as MovimientoParticula) ? (v as MovimientoParticula) : 'normal');
function leeConfig(el: ElementoParticula): ConfigElemento {
  const c = CRUDO[el] ?? {};
  const forma = FORMAS_PARTICULA.includes(c.forma as FormaParticula) ? (c.forma as FormaParticula) : POR_DEFECTO[el];
  return {
    forma, tamano: num(c.tamano), brillo: num(c.brillo), duracion: num(c.duracion), cantidad: num(c.cantidad), giro: num(c.giro),
    destellos: prop(c.destellos), color: hex(c.color), colorDestello: hex(c.colorDestello), movimiento: mov(c.movimiento),
  };
}
export const CONFIG_PARTICULAS: Record<ElementoParticula, ConfigElemento> = {
  fuego: leeConfig('fuego'), hielo: leeConfig('hielo'), cuarzo: leeConfig('cuarzo'),
  noche: leeConfig('noche'), oro: leeConfig('oro'), curacion: leeConfig('curacion'),
};
/** Codigo de forma que entienden los shaders: 0..10 silueta del atlas, 101 luz, 102 estela, 103 cristal, 104 voluta, 105 destello */
export const CODIGO_FORMA: Record<FormaParticula, number> = { luz: 101, estela: 102, cristal: 103, voluta: 104, destello: 105 };
export const configDeElemento = (el: ElementoParticula): ConfigElemento => CONFIG_PARTICULAS[el];
export const codigoDeForma = (forma: FormaParticula): number => CODIGO_FORMA[forma] ?? 104;

const ELEMENTO_DE_FORMA: Partial<Record<Forma, ElementoParticula>> = {
  brasa: 'fuego', copo: 'hielo', esquirla: 'cuarzo', luna: 'noche', chispa: 'oro', cruz: 'curacion', mota: 'curacion',
};
export function elementoDeForma(f: Forma): ElementoParticula | undefined {
  return ELEMENTO_DE_FORMA[f];
}
export interface FormaResuelta { codigo: number; cfg: ConfigElemento; silueta: boolean; elemento?: ElementoParticula }
/** Forma final de una particula: las seis familias leen contenido/particulas.json; ceniza, pluma, hoja y gota son su silueta lisa */
const _cacheForma = new Map<Forma, FormaResuelta>();
const _cacheElemento = new Map<string, FormaResuelta>();
export function resuelveForma(forma: Forma): FormaResuelta {
  let r = _cacheForma.get(forma);
  if (r) return r;
  const el = ELEMENTO_DE_FORMA[forma];
  if (!el) r = { codigo: FORMA[forma], cfg: CONFIG_NEUTRA, silueta: true };
  else {
    const cfg = CONFIG_PARTICULAS[el];
    r = { codigo: codigoDeForma(cfg.forma), cfg, silueta: false, elemento: el };
  }
  _cacheForma.set(forma, r);
  return r;
}
/** Igual que resuelveForma pero por elemento explicito de magia/leyenda */
export function resuelveElemento(el: ElementoParticula | 'escarcha' | 'acero' | null | undefined): FormaResuelta {
  const clave = el ?? '';
  let r = _cacheElemento.get(clave);
  if (r) return r;
  const k = el === 'escarcha' ? 'hielo' : el === 'acero' ? null : el;
  if (!k) r = { codigo: CODIGO_FORMA.estela, cfg: CONFIG_NEUTRA, silueta: false };
  else {
    const cfg = CONFIG_PARTICULAS[k as ElementoParticula];
    r = { codigo: codigoDeForma(cfg.forma), cfg, silueta: false, elemento: k as ElementoParticula };
  }
  _cacheElemento.set(clave, r);
  return r;
}
/** Traduce el elemento de un arma/hechizo/estado al elemento de particulas, cuando el codigo si lo sabe */
const ELEMENTO_DE_TIPO: Record<string, ElementoParticula> = {
  fuego: 'fuego', fire: 'fuego', hielo: 'hielo', escarcha: 'hielo', frost: 'hielo', frio: 'hielo',
  cuarzo: 'cuarzo', crystal: 'cuarzo', noche: 'noche', night: 'noche', oro: 'oro', lightning: 'oro', curacion: 'curacion',
};
export function elementoDeTipo(tipo: string | null | undefined): ElementoParticula | undefined {
  return tipo ? ELEMENTO_DE_TIPO[tipo] : undefined;
}
export function codigoDe(forma: Forma): number {
  return resuelveForma(forma).codigo;
}
export function codigoDeElemento(el: ElementoParticula | 'escarcha' | 'acero' | null | undefined): number {
  return resuelveElemento(el).codigo;
}

/** GLSL: silueta del atlas con bordes suaves (filtrado lineal y alpha continuo) */
export const GLSL_FIGURA = `
  vec2 figura(float n, vec2 q, float g) {
    q -= 0.5; float c = cos(g), s = sin(g); q = mat2(c, -s, s, c) * q + 0.5;
    if (q.x <= 0.0 || q.y <= 0.0 || q.x >= 1.0 || q.y >= 1.0) return vec2(0.0);
    float idx = floor(n + 0.5);
    vec2 uv = vec2((idx * ${CELDA}.0 + ${PAD}.0 + q.x * ${L}.0) / ${N * CELDA}.0, (${PAD}.0 + q.y * ${L}.0) / ${CELDA}.0);
    vec4 t = texture2D(uFormas, uv);
    float a = smoothstep(0.25, 0.75, t.a);
    if (a < 0.01) return vec2(0.0);
    return vec2(t.r * 1.0625, a);
  }`;

/** GLSL: formas lisas aprobadas en .pruebas/particulas/hoja.py (op 1 luz, 2 estela, 3 cristal, 4 voluta, 5 destello).
 *  Devuelve (intensidad de color, intensidad de blanco). p = [-1,1] con y hacia abajo; t = vida 0..1; sd = semilla; ang = giro/direccion */
export const GLSL_LISA = `
  float liso(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
  vec2 formaLisa(float op, vec2 p, float t, float sd, float ang, float giro, float fase) {
    float fin = 1.0 - liso(0.55, 1.0, t);
    float r = length(p);
    float k = 0.0, w = 0.0;
    float x = p.x, y = p.y;
    if (op < 1.5) { // luz: orbe suave, nucleo vivo
      float tw = 0.8 + 0.2 * sin(t * 22.0 + sd * 9.0);
      float z = 1.0 - 0.45 * t;
      float q1 = r / (0.42 * z), q2 = r / 0.2;
      k = (exp(-q1 * q1) * 0.9 + exp(-q2 * q2) * 0.4) * fin * tw * liso(1.0, 0.75, r);
      float q3 = r / (0.15 * z);
      w = exp(-q3 * q3) * fin * tw;
    } else if (op < 2.5) { // estela: trazo que sigue el vuelo
      float c = cos(ang), s = sin(ang);
      float u = x * c + y * s, v = -x * s + y * c;
      float L = 1.0 - 0.35 * t, h = (u / L + 1.0) / 2.0;
      float an = 0.16 * pow(clamp(h, 0.0, 1.0), 1.4) * (1.0 - 0.5 * t) + 0.012;
      float kk = liso(0.0, 0.35, h) * liso(1.0, 0.93, h);
      float qv = v / an, qw = v / (an * 0.4);
      k = exp(-qv * qv) * kk * fin * 1.1;
      w = exp(-qw * qw) * kk * liso(0.45, 0.95, h) * fin;
    } else if (op < 3.5) { // cristal: esquirla lisa que gira
      float tr = fase;
      float c = cos(sd * 6.0 + tr * 5.0), s = sin(sd * 6.0 + tr * 5.0);
      float u = x * c + y * s, v = -x * s + y * c;
      float z = 1.0 - 0.35 * liso(0.6, 1.0, t);
      u /= z; v /= z;
      float e = abs(v) / 0.36 + abs(u) / (u > 0.0 ? 0.92 : 0.6);
      float aa = max(fwidth(e) * 1.2, 0.015);
      float kb = liso(1.0 + aa, 1.0 - aa, e);
      float cara = (v > 0.05 * sign(u) ? 0.95 : 0.5) + 0.18 * (u > 0.0 ? 1.0 : 0.0);
      float br = pow(max(0.0, sin(t * 9.0 + sd * 7.0)), 6.0);
      float borde = liso(0.72, 0.98, e) * kb * 0.4;
      k = kb * cara * fin;
      float qb = (v - 0.1) / 0.07;
      w = (borde + kb * exp(-qb * qb) * 0.35 + kb * br * 0.6) * fin;
    } else if (op < 4.5) { // voluta: jiron que se deshace
      float tr = t * giro;
      float dx = 0.22 * sin(y * 3.4 + sd * 9.0 + tr * 5.0) * (1.0 - y) * 0.6;
      float X = x + dx;
      float an = (0.44 + 0.12 * y) * (1.0 - 0.3 * t);
      float qx = X / an;
      float f = exp(-qx * qx * 1.6) * liso(-0.98, -0.3, y) * liso(0.95, 0.45, y);
      float ru = 0.5 + 0.5 * sin(X * 7.0 + sd * 11.0) * cos(y * 6.0 - tr * 8.0 + sd * 5.0) * 0.7 + 0.15 * sin(X * 13.0 - y * 11.0 + sd * 3.0);
      float d = liso(t * 1.15 - 0.35, t * 1.15 + 0.1, ru);
      k = f * d * fin;
      float qy = (y - 0.35) / 0.38;
      w = exp(-(X * X) / (0.16 * 0.16) - qy * qy) * d * fin * (1.0 - t) * 0.9;
    } else { // destello: estrella que parpadea
      float z = (1.0 - 0.55 * t) * (0.8 + 0.2 * sin(t * 30.0 + sd * 8.0));
      float X = abs(x) / z, Y = abs(y) / z;
      float qa = Y * 1.9, qc = X * 1.9;
      float ra = exp(-X * 14.0) * exp(-qa * qa) + exp(-Y * 14.0) * exp(-qc * qc);
      float qr1 = r / (0.3 * z), qr2 = r / (0.13 * z);
      k = (ra * 1.1 + exp(-qr1 * qr1) * 0.5) * fin * liso(1.0, 0.8, r);
      w = (exp(-qr2 * qr2) + ra * ra * 0.35) * fin;
    }
    return vec2(k, w);
  }`;
/** GLSL completo para fragmentos de particulas: textura de siluetas + formas lisas */
export const GLSL_FORMAS = `uniform sampler2D uFormas;\n${GLSL_LISA}\n${GLSL_FIGURA}`;

const h = { h: 0, s: 0, l: 0 }, tmp = new THREE.Color();
/** Que es una particula segun su color, cuando quien la lanza no lo dice */
export function formaDe(color: number): Forma {
  tmp.setHex(color).getHSL(h);
  if (h.s < 0.2) return h.l > 0.75 ? 'chispa' : 'ceniza';
  if (h.h < 0.112 || h.h > 0.93) return 'brasa';
  if (h.h < 0.2) return 'chispa';
  if (h.h < 0.46) return 'hoja';
  return h.h < 0.63 ? 'esquirla' : 'luna';
}

/** Da forma a los puntos de un PointsMaterial con las formas lisas. Atributos por particula:
 *  aForma (codigo), aVida (0..1), aDatos (semilla, angulo, tamano, brillo), aGiro, aVel (para la estela).
 *  Con extra.vfx anade aVfx (x = fase de giro del cristal, <0 usa la de siempre; y = 1 halo de nieve).
 *  Sin atributo aForma manda `uForma`. */
export function daForma(mat: THREE.PointsMaterial, propia: boolean, extra?: { vfx?: boolean }): { value: number } {
  const u = { value: propia ? 0 : FORMA.gota };
  const vfx = Boolean(extra?.vfx);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFormas = { value: ATLAS_FORMAS };
    sh.uniforms.uForma = u;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uForma;
        ${propia ? 'attribute float aForma;' : ''}
        ${vfx ? 'attribute vec2 aVfx;' : ''}
        attribute float aVida; attribute vec4 aDatos; attribute float aGiro; attribute vec3 aVel;
        varying float vForma; varying float vVida; varying float vBrillo; varying float vAng; varying float vSeed; varying float vGiro; varying vec2 vVfx;`)
      .replace('gl_PointSize = size;', 'gl_PointSize = size * max(aDatos.z, 0.001);')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vForma = ${propia ? 'aForma' : 'uForma'};
        vVida = clamp(aVida, 0.0, 1.0);
        vBrillo = aDatos.w; vSeed = fract(aDatos.x); vGiro = aGiro;
        vVfx = ${vfx ? 'aVfx' : 'vec2(-1.0, 0.0)'};
        float ang = aDatos.y + vVida * aGiro * 6.2831853;
        if (vForma > 101.5 && vForma < 102.5) {
          vec4 p1 = modelViewMatrix * vec4(position + aVel * 0.06, 1.0);
          vec4 c0 = projectionMatrix * mvPosition, c1 = projectionMatrix * p1;
          vec2 sd = c1.xy / max(c1.w, 0.0001) - c0.xy / max(c0.w, 0.0001);
          sd.y = -sd.y;
          if (dot(sd, sd) > 1e-12) ang = atan(sd.y, sd.x);
        }
        vAng = ang;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_FORMAS}\nvarying float vForma; varying float vVida; varying float vBrillo; varying float vAng; varying float vSeed; varying float vGiro; varying vec2 vVfx;`)
      .replace('#include <map_particle_fragment>', `vec2 qp = gl_PointCoord; float cod = floor(vForma + 0.5);
        if (cod < 50.0) {
          vec2 fg = figura(cod, qp, vAng); if (fg.y < 0.02) discard;
          diffuseColor.rgb = (diffuseColor.rgb * (0.35 + 0.75 * fg.x) + diffuseColor.rgb * liso(0.7, 1.0, fg.x) * 0.5) * vBrillo;
          diffuseColor.a *= fg.y;
        } else {
          float fase = vVfx.x >= 0.0 ? vVfx.x : vVida * vGiro;
          vec2 fw = formaLisa(cod - 100.0, qp * 2.0 - 1.0, vVida, vSeed, vAng, vGiro, fase);
          float halo = 0.0;
          if (vVfx.y > 0.5) {
            vec2 ph = (qp * 2.0 - 1.0) / 0.8;
            if (max(abs(ph.x), abs(ph.y)) <= 1.0) halo = exp(-dot(ph, ph) * 6.0) * (1.0 - vVida) * 0.42;
          }
          if (fw.x + fw.y + halo < 0.004) discard;
          float inten = clamp(fw.x * 0.9 + fw.y, 0.0, 1.0);
          if (vVfx.y > 0.5) {
            diffuseColor.rgb = (diffuseColor.rgb * (fw.x * 0.9) + vec3(1.0) * fw.y) * vBrillo * inten + vec3(0.86, 0.93, 1.0) * halo;
            diffuseColor.a = 1.0;
          } else {
            diffuseColor.rgb = (diffuseColor.rgb * (fw.x * 0.9) + vec3(1.0) * fw.y) * vBrillo;
            diffuseColor.a *= inten;
          }
        }`);
  };
  mat.customProgramCacheKey = () => `forma${propia}${vfx ? 'v' : ''}`;
  return u;
}
