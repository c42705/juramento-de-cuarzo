import * as THREE from 'three';
import type { ElementType } from '../types';

/** Proyectiles en pixel art: cada elemento viaja con su forma (llama, carambano, rayo, media luna de noche, esquirla) en vez de un rombo girando. */
export type Forma = 'ola' | 'llama' | 'carambano' | 'rayo' | 'noche' | 'esquirla';
const NUM: Record<Forma, number> = { ola: 0, llama: 1, carambano: 2, rayo: 3, noche: 4, esquirla: 5 };
const POR_ELEMENTO: Record<ElementType, Forma> = { physical: 'ola', fire: 'llama', frost: 'carambano', lightning: 'rayo', night: 'noche', crystal: 'esquirla' };

const FRAG = `
  uniform float uT, uForma, uPix;
  uniform vec3 uColor;
  varying vec2 vUv;
  float h(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  void main() {
    // avanza hacia +x; los fotogramas van a 14 por segundo, como el resto del pixel art
    vec2 p = (floor(vUv * uPix) + 0.5) / uPix * 2.0 - 1.0; float t = floor(uT * 14.0), luz = -1.0, alfa = 1.0;
    if (uForma < 0.5) { // ola: media luna con el filo delante
      float f = length(p - vec2(-0.12, 0.0)), g = length(p - vec2(-0.5, 0.0));
      if (f < 0.98 && g > 0.94) luz = f > 0.91 ? 1.85 : f > 0.78 ? 1.01 : 0.85;
      else if (g < 0.94 && abs(p.y) < 0.62 && abs(fract(p.y * 4.0) - 0.5) < 0.09) { float fila = floor(p.y * 4.0), a = h(fila + 3.0) * 0.5 - 0.55; if (p.x > a - 0.35 && p.x < a + 0.35 * h(fila + t)) { luz = 0.7; alfa = 0.55; } } // estelas finas
    } else if (uForma < 1.5) { // llama
      float cola = clamp((0.45 - p.x) / 1.4, 0.0, 1.0), y = abs(p.y + 0.2 * cola * sin(p.x * 7.0 + t * 1.7));
      float w = p.x > 0.45 ? sqrt(max(0.0, 0.18 - (p.x - 0.45) * (p.x - 0.45))) : 0.43 * (1.0 - cola) + 0.1 * cola * sin(p.x * 13.0 + t * 2.3);
      if (y < w) { float d = y / max(w, 0.01) + cola * 0.75; luz = d < 0.42 ? 2.0 : d < 0.85 ? 1.0 : 0.5; }
    } else if (uForma < 2.5 || uForma > 4.5) { // carambano y esquirla: cristal tallado
      float ancho = uForma < 2.5 ? 0.27 : 0.4, k = abs(p.y) / ancho + (p.x > 0.35 ? (p.x - 0.35) / 0.6 : (0.35 - p.x) / 1.2);
      if (k < 1.0) luz = k > 0.8 ? 1.5 : abs(p.y - 0.03) < 0.045 ? 2.0 : p.y > 0.0 ? 1.05 : 0.6;
    } else if (uForma < 3.5) { // rayo
      float s = floor((p.x + 1.0) * 4.0), a = h(s + t) - 0.5, b = h(s + 1.0 + t) - 0.5, y = mix(a, b, fract((p.x + 1.0) * 4.0)) * 0.95 * (1.0 - abs(p.x) * 0.55), d = abs(p.y - y);
      if (d < 0.27) luz = d < 0.08 ? 2.0 : d < 0.17 ? 1.0 : 0.45;
    } else { // noche: luna oscura de borde encendido
      float f = length(p - vec2(0.15, 0.0)), g = length(p - vec2(-0.2, 0.0));
      if (f < 0.72) luz = f > 0.63 ? 1.25 : g < 0.52 ? 0.05 : 0.28;
      else if (p.x < 0.0 && abs(p.y + 0.12 * sin(p.x * 9.0 + t)) < 0.34 * (1.0 + p.x)) { luz = 0.35; alfa = 0.8; }
    }
    if (luz < 0.0) discard;
    vec3 v = uColor * (0.75 + 0.25 * uColor), claro = mix(v, vec3(0.95, 0.42, 0.07), step(uColor.b, 0.2) * 0.8); // el fuego aclara hacia el amarillo
    vec3 c = luz > 1.0 ? mix(claro, vec3(0.95, 0.92, 0.86), (luz - 1.0) * 0.8) : v * luz;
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
    uniforms: { uT: { value: 0 }, uForma: { value: 0 }, uPix: { value: 32 }, uColor: { value: new THREE.Color() } },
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

export function creaProyectil(element: ElementType, color: number, vx: number, vz: number, tam: number, camara: THREE.Quaternion, forma: Forma = POR_ELEMENTO[element]): THREE.Mesh {
  const m = pool.pop() ?? nuevoProyectil();
  const u = m.material.uniforms;
  u.uT.value = Math.random() * 9;
  u.uForma.value = NUM[forma];
  u.uPix.value = Math.max(16, Math.round(tam / 0.04));
  (u.uColor.value as THREE.Color).setHex(color);
  m.quaternion.copy(camara);
  m.rotateZ(Math.atan2(-vz * 0.75, vx)); // el fondo se ve encogido desde arriba
  m.scale.setScalar(tam);
  return m;
}
