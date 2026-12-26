import * as THREE from 'three';

/** Formas de las particulas en pixel art (12x12). Numero = tono, punto = vacio. Una sola textura para todos los emisores. */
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
  '............|............|....2222....|...233332...|..23344332..|..23444332..|..23443322..|..23333322..|...233322...|....2222....|............|............',
];
const N = D.length, L = 12;
export const ATLAS_FORMAS = (() => {
  const d = new Uint8Array(N * L * L * 4);
  D.forEach((s, f) => s.split('|').forEach((fila, y) => [...fila].forEach((c, x) => {
    const i = (y * N * L + f * L + x) * 4;
    if (c === '.') return;
    d[i] = d[i + 1] = d[i + 2] = Number(c) * 60;
    d[i + 3] = 255;
  })));
  const t = new THREE.DataTexture(d, N * L, L);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  t.userData.shared = true;
  return t;
})();

/** GLSL: figura(numero, punto 0..1 con y hacia abajo, giro) -> x: tono 0..1, y: cubre o no. Necesita `uniform sampler2D uFormas` */
export const GLSL_FIGURA = `
  vec2 figura(float n, vec2 q, float g) {
    q -= 0.5; float c = cos(g), s = sin(g); q = mat2(c, -s, s, c) * q + 0.5;
    if (q.x < 0.0 || q.y < 0.0 || q.x >= 1.0 || q.y >= 1.0) return vec2(0.0);
    vec4 t = texture2D(uFormas, vec2((n + (floor(q.x * ${L}.0) + 0.5) / ${L}.0) / ${N}.0, (floor(q.y * ${L}.0) + 0.5) / ${L}.0)); return vec2(t.r * 1.0625, t.a);
  }`;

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

/** Da forma a los puntos de un PointsMaterial. Atributo `aForma`: parte entera = figura, decimal = giro propio. Sin atributo manda `uForma` */
export function daForma(mat: THREE.PointsMaterial, propia: boolean): { value: number } {
  const u = { value: 0 };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFormas = { value: ATLAS_FORMAS };
    sh.uniforms.uForma = u;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${propia ? 'attribute float aForma;' : 'uniform float uForma;'} varying vec2 vFig;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${propia ? 'float ff = aForma;' : 'float ff = uForma + fract(position.z * 7.31) * 0.99;'}
        vFig.x = floor(ff); vFig.y = (vFig.x < 0.5 || vFig.x == 2.0 || (vFig.x > 4.5 && vFig.x < 7.5)) ? fract(ff) * 6.283 + (position.x + position.y) * 1.6 : 0.0; // lo que cae da vueltas; la llama y la gota no`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D uFormas; varying vec2 vFig;${GLSL_FIGURA}`)
      .replace('#include <map_particle_fragment>', 'vec2 fg = figura(vFig.x, gl_PointCoord, vFig.y); if (fg.y < 0.5) discard; diffuseColor.rgb = diffuseColor.rgb * (0.35 + 0.75 * fg.x) + diffuseColor.rgb * smoothstep(0.7, 1.0, fg.x) * 0.5;');
  };
  mat.customProgramCacheKey = () => `forma${propia}`;
  return u;
}
