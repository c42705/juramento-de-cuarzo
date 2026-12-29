import * as THREE from 'three';
import type { ElementType } from '../types';

/** Proyectiles en pixel art: cada elemento viaja con su forma (llama, carambano, rayo, media luna de noche, esquirla) en vez de un rombo girando. */
export type Forma = 'ola' | 'llama' | 'carambano' | 'rayo' | 'noche' | 'esquirla';
const NUM: Record<Forma, number> = { ola: 0, llama: 1, carambano: 2, rayo: 3, noche: 4, esquirla: 5 };
const POR_ELEMENTO: Record<ElementType, Forma> = { physical: 'ola', fire: 'llama', frost: 'carambano', lightning: 'rayo', night: 'noche', crystal: 'esquirla' };

const FRAG = `
  uniform float uT, uForma, uTope;
  uniform vec3 uColor;
  varying vec2 vUv;
  float h(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float liso(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
  void main() {
    // avanza hacia +x; movimiento continuo, sin rejilla de pixeles ni fotogramas fijos
    vec2 p = vUv * 2.0 - 1.0; float t = uT, luz = -1.0, alfa = 0.0;
    if (uForma < 0.5) { // ola: media luna con el filo delante
      float f = length(p - vec2(-0.12, 0.0)), g = length(p - vec2(-0.5, 0.0));
      float af = max(fwidth(f) * 0.8, 0.006), ag = max(fwidth(g) * 0.8, 0.006);
      float mCres = liso(0.98 + af, 0.98 - af, f) * liso(0.94 - ag, 0.94 + ag, g);
      if (mCres > 0.003) {
        float alto = liso(0.91 + af, 0.91 - af, f), medio = liso(0.78 + af, 0.78 - af, f);
        luz = 0.85 + 0.16 * medio + 0.84 * alto; alfa = mCres;
      }
      if (luz < 0.0) {
        float ay = max(fwidth(p.y) * 0.8, 0.004);
        float mEst = liso(0.94 + ag, 0.94 - ag, g) * liso(0.62 + ay, 0.62 - ay, abs(p.y)) * (1.0 - smoothstep(0.09 - ay, 0.09 + ay, abs(fract(p.y * 4.0) - 0.5)));
        float fila = floor(p.y * 4.0), a = h(fila + 3.0) * 0.5 - 0.55;
        float bx = a - 0.35, ex = a + 0.35 * h(fila + t), ax = max(fwidth(p.x) * 0.8, 0.004);
        float tramo = liso(bx - ax, bx + ax, p.x) * liso(ex + ax, ex - ax, p.x);
        float m = mEst * tramo;
        if (m > 0.003) { luz = 0.7; alfa = 0.55 * m; }
      }
    } else if (uForma < 1.5) { // llama
      float cola = clamp((0.45 - p.x) / 1.4, 0.0, 1.0), y = abs(p.y + 0.2 * cola * sin(p.x * 7.0 + t * 1.7));
      float w = p.x > 0.45 ? sqrt(max(0.0, 0.18 - (p.x - 0.45) * (p.x - 0.45))) : 0.43 * (1.0 - cola) + 0.1 * cola * sin(p.x * 13.0 + t * 2.3);
      float ay = max(max(fwidth(y) * 0.8, fwidth(w) * 0.8), 0.006);
      float en = 1.0 - smoothstep(-ay, ay, y - w);
      if (en > 0.003) {
        float d = y / max(w, 0.01) + cola * 0.75; float ad = max(fwidth(d) * 0.8, 0.008);
        luz = 0.5 + 0.5 * liso(0.85 + ad, 0.85 - ad, d) + 1.0 * liso(0.42 + ad, 0.42 - ad, d); alfa = en;
      }
    } else if (uForma < 2.5 || uForma > 4.5) { // carambano y esquirla: cristal tallado
      float ancho = uForma < 2.5 ? 0.27 : 0.4, k = abs(p.y) / ancho + (p.x > 0.35 ? (p.x - 0.35) / 0.6 : (0.35 - p.x) / 1.2);
      float ak = max(fwidth(k) * 0.8, 0.008);
      float en = 1.0 - smoothstep(1.0 - ak, 1.0 + ak, k);
      if (en > 0.003) {
        float ay = max(fwidth(p.y) * 0.8, 0.004);
        float line = 1.0 - smoothstep(0.045 - ay, 0.045 + ay, abs(p.y - 0.03));
        float base = 0.6 + 0.45 * smoothstep(-0.01, 0.01, p.y);
        float borde = smoothstep(0.8 - ak, 0.8 + ak, k);
        luz = mix(mix(base, 2.0, line), 1.5, borde); alfa = en;
      }
    } else if (uForma < 3.5) { // rayo
      float s = floor((p.x + 1.0) * 4.0), fx = fract((p.x + 1.0) * 4.0);
      float a = 0.5 * sin(s * 2.7 + t * 4.3), b = 0.5 * sin((s + 1.0) * 2.7 + t * 4.3);
      float y = mix(a, b, fx) * 0.95 * (1.0 - abs(p.x) * 0.55), d = abs(p.y - y);
      float ad = max(fwidth(d) * 0.8, 0.004);
      float en = 1.0 - smoothstep(0.27 - ad, 0.27 + ad, d);
      if (en > 0.003) {
        luz = 0.45 + 0.55 * liso(0.17 + ad, 0.17 - ad, d) + 1.0 * liso(0.08 + ad, 0.08 - ad, d); alfa = en;
      }
    } else { // noche: luna oscura de borde encendido
      float f = length(p - vec2(0.15, 0.0)), g = length(p - vec2(-0.2, 0.0));
      float af = max(fwidth(f) * 0.8, 0.006), ag = max(fwidth(g) * 0.8, 0.006);
      float mF = liso(0.72 + af, 0.72 - af, f);
      if (mF > 0.003) {
        float borde = smoothstep(0.63 - af, 0.63 + af, f);
        float interior = mix(0.28, 0.05, liso(0.52 + ag, 0.52 - ag, g));
        luz = mix(interior, 1.25, borde); alfa = mF;
      }
      float yc = abs(p.y + 0.12 * sin(p.x * 9.0 + t)), wtail = 0.34 * (1.0 + p.x);
      float at = max(max(fwidth(yc) * 0.8, fwidth(wtail) * 0.8), 0.006);
      float mt = (1.0 - smoothstep(wtail - at, wtail + at, yc)) * (1.0 - smoothstep(-0.001, 0.001, p.x));
      float tail = (1.0 - mF) * mt;
      if (tail > 0.003) { luz = mix(max(luz, 0.0), 0.35, tail); alfa = max(alfa, 0.8 * tail); }
    }
    if (luz < 0.0 || alfa < 0.004) discard;
    vec3 v = uColor * (0.75 + 0.25 * uColor);
    float esFuego = 1.0 - smoothstep(0.19, 0.21, uColor.b);
    vec3 claro = mix(v, vec3(0.95, 0.42, 0.07), esFuego * 0.8); // el fuego aclara hacia el amarillo
    vec3 c = luz > 1.0 ? mix(claro, vec3(0.95, 0.92, 0.86), (luz - 1.0) * 0.8) : v * luz;
    c *= min(1.0, uTope / max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.001)); // el tope evita el resplandor del bloom
    gl_FragColor = vec4(c, alfa);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const geo = new THREE.PlaneGeometry(1, 1);
const pool: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];

function nuevoProyectil(): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uForma: { value: 0 }, uTope: { value: 9 }, uColor: { value: new THREE.Color() } },
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 38;
  return m;
}

export function liberaProyectil(m: THREE.Object3D): boolean {
  const mat = (m as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
  if (!mat?.uniforms?.uForma) return false;
  if (pool.length < 32) pool.push(m as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>);
  else mat.dispose();
  return true;
}

export function materialProyectilMuestra(): THREE.ShaderMaterial {
  if (!pool.length) pool.push(nuevoProyectil());
  const mat = pool[0].material;
  mat.userData.shared = true;
  return mat;
}

/** Decidido por el autor (29-12): los proyectiles de Sela se dibujan un 35 % mayores y con menos brillo. No cambia daño ni alcance. */
export const TAM_PODER_SELA = 1.35;
export const TOPE_BRILLO_SELA = 0.9;

export function creaProyectil(element: ElementType, color: number, vx: number, vz: number, tam: number, camara: THREE.Quaternion, forma: Forma = POR_ELEMENTO[element], topeBrillo = 9): THREE.Mesh {
  const m = pool.pop() ?? nuevoProyectil();
  const u = m.material.uniforms;
  u.uT.value = Math.random() * 9;
  u.uForma.value = NUM[forma];
  u.uTope.value = topeBrillo;
  (u.uColor.value as THREE.Color).setHex(color);
  m.quaternion.copy(camara);
  m.rotateZ(Math.atan2(-vz * 0.75, vx)); // el fondo se ve encogido desde arriba
  m.scale.setScalar(tam);
  return m;
}
