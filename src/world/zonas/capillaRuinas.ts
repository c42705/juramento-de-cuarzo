import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sceneryUniforms } from '../sceneryComun';
import { Laminas } from './interiores';
import { colisionaTramo, type Obra } from './comun';

const GLSL_OCL_VERT_DEF = 'uniform vec3 uPlayer; varying vec3 vWP;';
const GLSL_OCL_VERT_POS = 'vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;';
const GLSL_OCL_FRAG_DEF = 'uniform vec3 uPlayer; varying vec3 vWP;';
const GLSL_OCL_FRAG_CUT = `
  vec3 toP = uPlayer + vec3(0.0, 1.0, 0.0) - cameraPosition;
  float lp = max(0.001, length(toP));
  toP /= lp;
  float al = dot(vWP - cameraPosition, toP);
  float off = length(vWP - cameraPosition - toP * al);
  float open = (1.0 - smoothstep(0.95, 2.15, off)) * (1.0 - smoothstep(lp - 1.15, lp - 0.45, al));
  vec2 dp = mod(floor(gl_FragCoord.xy), 4.0);
  float th = mod(dp.x * 5.0 + dp.y * 7.0 + dp.x * dp.y * 3.0, 16.0) / 16.0;
  if (open * 0.86 > th) discard;
`;

function aplicaOclusion(mat: THREE.MeshStandardMaterial, cacheKey: string, conTitileo = false): THREE.MeshStandardMaterial {
  mat.userData = {};
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uPlayer = sceneryUniforms.uPlayer;
    if (conTitileo) sh.uniforms.uTime = sceneryUniforms.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${GLSL_OCL_VERT_DEF}${conTitileo ? '\nuniform float uTime; varying float vTit;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${GLSL_OCL_VERT_POS}${conTitileo ? '\nvTit = 0.86 + 0.1 * sin(uTime * 7.0 + position.x * 2.3 + position.z) + 0.06 * sin(uTime * 17.0 + position.x * 5.1);' : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_OCL_FRAG_DEF}${conTitileo ? '\nvarying float vTit;' : ''}`)
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>\n${GLSL_OCL_FRAG_CUT}`);
    if (conTitileo) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb * vTit;');
    }
  };
  mat.customProgramCacheKey = () => cacheKey;
  return mat;
}

/** Proyección UV en espacio de caja a escala real, igual que Deco.solid. */
function preparaGeo(g: THREE.BufferGeometry, m: THREE.Matrix4, uvScale: number, off: number): THREE.BufferGeometry {
  const q = g.index ? g.toNonIndexed() : g;
  for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') q.deleteAttribute(n);
  q.computeVertexNormals();
  const p = q.attributes.position as THREE.BufferAttribute;
  const nor = q.attributes.normal as THREE.BufferAttribute;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
    let u = p.getX(i), v = p.getY(i);
    if (ay > ax && ay > az) v = p.getZ(i);
    else if (ax > az) u = p.getZ(i);
    uv[i * 2] = u * uvScale + off;
    uv[i * 2 + 1] = v * uvScale + off * 0.37;
  }
  q.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  q.applyMatrix4(m);
  return q;
}

export interface PiezaCapillaRuinas {
  grupo: THREE.Group;
  matMuro: THREE.MeshStandardMaterial;
  matCantera: THREE.MeshStandardMaterial;
}

/**
 * Construye el costado en ruinas de la Capilla de la Escarcha alrededor de (gx, gz).
 * Solo usa texturas, atlas y materiales ya existentes (muro, cantera, interior.png y cristales de escarcha).
 * Agrupa la geometría estática en pocas mallas con transparencia dithered cuando algo queda delante de Sela.
 */
export function construyeCapillaRuinas(o: Obra, gx: number, gz: number): PiezaCapillaRuinas {
  const { group, colliders, esc, deco } = o;
  const piel = esc.piel;
  const sMuro = piel?.tam.muro ? 1 / (piel.tam.muro * piel.px) : 0.42;
  const sCantera = piel?.tam.yeso ? 1 / (piel.tam.yeso * piel.px) : 0.45;

  const geosMuro: THREE.BufferGeometry[] = [];
  const geosCantera: THREE.BufferGeometry[] = [];
  const geosCristal: THREE.BufferGeometry[] = [];

  let semilla = 0;
  const sigOff = (): number => {
    semilla += 1.73;
    return (semilla * 0.6180339) % 5;
  };

  const bloque = (
    lista: THREE.BufferGeometry[],
    escala: number,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): void => {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(1, 1, 1)
    );
    lista.push(preparaGeo(new THREE.BoxGeometry(w, h, d), m, escala, sigOff()));
  };

  const muro = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void =>
    bloque(geosMuro, sMuro, w, h, d, x, y, z, rx, ry, rz);

  const cantera = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void =>
    bloque(geosCantera, sCantera, w, h, d, x, y, z, rx, ry, rz);

  const columnaOct = (rBot: number, rTop: number, h: number, x: number, yBase: number, z: number, lados = 8): void => {
    const m = new THREE.Matrix4().makeTranslation(x, yBase + h / 2, z);
    geosCantera.push(preparaGeo(new THREE.CylinderGeometry(rTop, rBot, h, lados), m, sCantera, sigOff()));
  };

  const contrafuerte = (x: number, z: number, h: number, ancho: number, fondo: number, ry = 0): void => {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    const pon = (w: number, hh: number, d: number, lx: number, ly: number, lz: number, rx = 0): void => {
      const p = new THREE.Vector3(lx, ly, lz).applyQuaternion(q);
      const euler = new THREE.Euler(rx, ry, 0, 'YXZ');
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(x + p.x, p.y, z + p.z),
        new THREE.Quaternion().setFromEuler(euler),
        new THREE.Vector3(1, 1, 1)
      );
      geosCantera.push(preparaGeo(new THREE.BoxGeometry(w, hh, d), m, sCantera, sigOff()));
    };
    // Zócalo saliente al estilo de la fachada de Vega
    pon(ancho + 0.22, 0.62, fondo + 0.24, 0, 0.31, 0.06);
    // Cuerpo inferior más profundo
    const h1 = Math.min(h * 0.56, 1.9);
    pon(ancho, h1, fondo, 0, h1 / 2, 0);
    // Escalonamiento biselado
    pon(ancho + 0.08, 0.18, fondo + 0.08, 0, h1 + 0.06, 0.02, 0.24);
    // Cuerpo superior retraído
    const h2 = Math.max(0.55, h - h1 - 0.14);
    pon(ancho * 0.84, h2, fondo * 0.72, 0, h1 + 0.12 + h2 / 2, -fondo * 0.12);
    // Remate inclinado
    pon(ancho * 0.94, 0.18, fondo * 0.86, 0, h + 0.04, -fondo * 0.12, 0.28);
  };

  /** Arco apuntado gótico hecho con dovelas de cantera (no tapa el hueco interior). */
  const arcoApuntado = (cx: number, yBase: number, cz: number, mediaLuz: number, alto: number, grueso: number, fondo: number): void => {
    const pasos = 4;
    for (const s of [-1, 1]) {
      for (let i = 0; i < pasos; i++) {
        const t0 = i / pasos;
        const t1 = (i + 1) / pasos;
        const x0 = s * mediaLuz * (1 - t0 * t0);
        const y0 = yBase + alto * Math.sin(t0 * Math.PI * 0.5);
        const x1 = s * mediaLuz * (1 - t1 * t1);
        const y1 = yBase + alto * Math.sin(t1 * Math.PI * 0.5);
        const largo = Math.hypot(x1 - x0, y1 - y0) + 0.08;
        const ang = Math.atan2(y1 - y0, x1 - x0);
        cantera(largo, grueso, fondo, cx + (x0 + x1) / 2, (y0 + y1) / 2, cz, 0, 0, ang);
      }
    }
    // Clave en la punta del arco
    cantera(grueso * 1.25, grueso * 1.45, fondo + 0.06, cx, yBase + alto + 0.04, cz + 0.02);
  };

  /** Costilla rota de bóveda gótica que arranca hacia el interior norte (-Z). */
  const costillaRota = (x: number, yBase: number, zStart: number, tramos: number, pasoZ: number, sube: number): void => {
    for (let i = 0; i < tramos; i++) {
      const t0 = i / (tramos + 1.4);
      const t1 = (i + 1) / (tramos + 1.4);
      const z0 = zStart - pasoZ * i;
      const y0 = yBase + sube * Math.sin(t0 * Math.PI * 0.62);
      const z1 = zStart - pasoZ * (i + 1);
      const y1 = yBase + sube * Math.sin(t1 * Math.PI * 0.62);
      const largo = Math.hypot(z1 - z0, y1 - y0) + 0.1;
      const rx = Math.atan2(y1 - y0, z0 - z1);
      cantera(0.38, 0.34, largo, x, (y0 + y1) / 2, (z0 + z1) / 2, rx, 0, 0);
    }
  };

  // === 1. MURO SUR (frontal, con la grieta despejada en x = 0) ===
  // Pilar este y esquina sureste (deja libre el camino adoquinado en x = 0 -> borde en -1.2)
  muro(1.12, 3.10, 1.18, 1.61, 1.55, 0);
  muro(0.68, 0.42, 1.02, 1.82, 3.26, -0.02);
  muro(0.46, 0.28, 0.86, 1.32, 3.18, -0.04, 0, 0, -0.06);
  cantera(1.24, 0.46, 1.42, 1.62, 0.23, 0.04); // zócalo
  cantera(1.26, 0.18, 1.36, 1.62, 2.04, 0.03); // imposta
  contrafuerte(1.78, 0.72, 2.95, 0.64, 0.56);
  columnaOct(0.24, 0.21, 2.65, 2.12, 0.44, 0.56); // columna esquinera ochavada (Capilla)

  // Pilar oeste junto a la grieta
  muro(0.84, 3.26, 1.18, -1.47, 1.63, 0);
  muro(0.62, 0.36, 1.04, -1.56, 3.42, -0.02);
  cantera(0.98, 0.46, 1.42, -1.48, 0.23, 0.04);
  cantera(0.96, 0.18, 1.36, -1.48, 2.04, 0.03);
  contrafuerte(-1.58, 0.72, 3.12, 0.64, 0.56);

  // Dintel y arco gótico apuntado SOBRE la grieta (y >= 2.04: no toca el hueco de 2.02 m)
  muro(2.90, 0.60, 1.20, 0, 2.34, 0);
  muro(0.96, 0.48, 1.06, -0.68, 2.86, -0.03);
  muro(0.82, 0.32, 0.98, 0.18, 2.78, -0.04, 0, 0, -0.05);
  muro(0.64, 0.24, 0.88, 0.88, 2.72, -0.05, 0, 0, 0.08);
  // Jambas y arco apuntado que enmarcan y resaltan la grieta
  cantera(0.28, 2.06, 0.30, -1.12, 1.03, 0.56);
  cantera(0.28, 2.06, 0.30, 1.12, 1.03, 0.56);
  cantera(0.38, 0.18, 0.40, -1.12, 2.06, 0.57);
  cantera(0.38, 0.18, 0.40, 1.12, 2.06, 0.57);
  arcoApuntado(0, 2.06, 0.60, 1.12, 0.98, 0.24, 0.30);

  // Tramo oeste principal con vidriera gótica rota (misma estética que Capilla y Vega)
  muro(2.74, 3.72, 1.18, -3.22, 1.86, 0);
  muro(1.42, 0.46, 1.06, -3.84, 3.92, -0.02);
  muro(0.88, 0.30, 0.94, -2.55, 3.84, -0.03, 0, 0, -0.04);
  muro(0.68, 0.34, 0.96, -4.18, 4.30, -0.02);
  cantera(2.86, 0.46, 1.40, -3.22, 0.23, 0.04); // zócalo corrido
  cantera(2.78, 0.16, 1.34, -3.22, 1.08, 0.04); // imposta / alféizar de la vidriera
  cantera(1.68, 0.20, 1.32, -3.72, 3.68, 0.04); // cornisa sobreviviente parcial
  // Marco de la vidriera rota (centro x = -3.22)
  columnaOct(0.14, 0.12, 1.42, -3.96, 1.16, 0.62);
  columnaOct(0.14, 0.12, 1.42, -2.48, 1.16, 0.62);
  cantera(0.30, 0.14, 0.30, -3.96, 2.60, 0.62);
  cantera(0.30, 0.14, 0.30, -2.48, 2.60, 0.62);
  cantera(1.78, 0.16, 0.36, -3.22, 1.12, 0.62);
  arcoApuntado(-3.22, 2.58, 0.62, 0.76, 0.64, 0.18, 0.26);

  // Esquina oeste más alta (silueta escalonada de capilla en ruinas)
  muro(1.06, 4.46, 1.24, -5.06, 2.23, 0);
  muro(0.76, 0.48, 1.08, -5.18, 4.68, -0.04);
  cantera(1.30, 0.56, 1.50, -5.06, 0.28, 0.04);
  cantera(1.26, 0.18, 1.40, -5.06, 2.24, 0.04);
  cantera(1.26, 0.22, 1.38, -5.06, 4.38, 0.04);
  contrafuerte(-5.06, 0.76, 4.02, 0.68, 0.62);
  contrafuerte(-5.78, 0.0, 3.65, 0.62, 0.58, -Math.PI / 2);
  columnaOct(0.26, 0.22, 3.92, -5.56, 0.54, 0.58);

  // Restos de losa de cubierta de piedra en la esquina suroeste (como Vega, sin tejas naranjas)
  cantera(1.65, 0.24, 1.65, -4.55, 4.42, -0.78, 0.24, 0, -0.08);
  cantera(0.95, 0.20, 1.05, -3.45, 3.98, -0.68, 0.28, 0, -0.14);

  // === 2. MUROS LATERALES (dan profundidad real al llegar desde el camino) ===
  // Costado este (borde interior a x = 1.66, dejando el camino libre)
  muro(0.94, 3.05, 1.55, 1.70, 1.525, -1.28);
  muro(0.94, 2.24, 1.48, 1.70, 1.12, -2.74);
  muro(0.92, 1.32, 1.25, 1.70, 0.66, -4.02);
  cantera(1.16, 0.44, 3.95, 1.70, 0.22, -2.52);
  cantera(1.06, 0.16, 1.52, 1.70, 2.04, -1.28);
  cantera(1.06, 0.16, 1.52, 1.70, 3.06, -1.28);
  cantera(1.04, 0.14, 1.34, 1.70, 2.26, -2.72);
  cantera(1.00, 0.14, 1.24, 1.70, 1.34, -4.02);
  contrafuerte(2.14, -2.35, 2.05, 0.52, 0.46, Math.PI / 2);

  // Costado oeste
  muro(0.98, 4.20, 1.55, -5.06, 2.10, -1.28);
  muro(0.98, 3.28, 1.50, -5.06, 1.64, -2.76);
  muro(0.96, 1.92, 1.32, -5.06, 0.96, -4.05);
  cantera(1.20, 0.46, 4.10, -5.06, 0.23, -2.55);
  cantera(1.08, 0.18, 1.50, -5.06, 4.22, -1.28);
  cantera(1.06, 0.16, 1.38, -5.06, 3.30, -2.74);
  contrafuerte(-5.68, -2.42, 2.82, 0.56, 0.50, -Math.PI / 2);

  // === 3. MURO NORTE DERRUMBADO (abierto para ver el interior al llegar) ===
  muro(2.05, 1.28, 0.88, -3.95, 0.64, -4.35);
  muro(1.45, 0.72, 0.82, -2.18, 0.36, -4.35);
  muro(1.55, 1.08, 0.86, 0.78, 0.54, -4.35);
  cantera(2.18, 0.38, 1.08, -3.95, 0.19, -4.35);
  cantera(1.68, 0.38, 1.08, 0.78, 0.19, -4.35);
  cantera(0.62, 0.52, 0.62, -3.72, 0.26, -4.02);
  columnaOct(0.24, 0.20, 2.15, -3.72, 0.52, -4.02);
  cantera(0.62, 0.52, 0.62, 0.32, 0.26, -4.02);
  columnaOct(0.24, 0.20, 1.68, 0.32, 0.52, -4.02);
  contrafuerte(-3.88, -4.82, 1.32, 0.54, 0.44, Math.PI);
  contrafuerte(0.62, -4.82, 1.15, 0.54, 0.44, Math.PI);

  // === 4. INTERIOR: restos de solado y costillas de bóveda rotas ===
  cantera(2.2, 0.08, 2.2, -3.2, 0.04, -2.1);
  cantera(1.9, 0.07, 1.8, -0.35, 0.035, -2.7);
  cantera(1.6, 0.06, 1.6, 0.55, 0.03, -1.6);
  costillaRota(-3.98, 2.55, -0.58, 4, 0.76, 1.85);
  costillaRota(-1.58, 2.48, -0.58, 3, 0.70, 1.35);
  costillaRota(1.16, 2.40, -0.58, 3, 0.72, 1.40);

  // === 5. PIEDRAS CAÍDAS (fuera del camino y del frente de la grieta) ===
  const caidas: Array<[boolean, number, number, number, number, number, number, number, number]> = [
    // [esCantera, w, h, d, x, y, z, ry, rz]
    [true, 0.62, 0.40, 0.54, -5.85, 0.20, 1.10, 0.42, 0.14],
    [false, 0.50, 0.30, 0.44, -6.32, 0.15, 0.55, -0.55, -0.10],
    [false, 0.44, 0.26, 0.42, -5.58, 0.13, 1.62, 0.85, 0.08],
    [true, 0.48, 0.28, 0.46, -3.65, 0.14, 0.94, 0.30, -0.06],
    [false, 0.42, 0.24, 0.38, -2.28, 0.12, 0.96, -0.35, 0.12],
    [true, 0.52, 0.32, 0.46, -1.48, 0.16, -4.98, 0.48, 0.10],
    [false, 0.48, 0.28, 0.44, -0.62, 0.14, -4.76, -0.62, -0.12],
    [true, 0.46, 0.30, 0.42, -2.75, 0.15, -5.08, 0.25, 0.08],
    [false, 0.44, 0.26, 0.40, 2.22, 0.13, -3.55, 0.72, 0.12],
    [true, 0.54, 0.32, 0.46, -3.10, 0.16, -2.55, 0.50, 0.18],
    [false, 0.46, 0.28, 0.42, 0.62, 0.14, -2.85, -0.45, -0.14],
    [false, 0.42, 0.26, 0.40, -1.55, 0.13, -3.20, 0.92, 0.08],
    // Pequeños sillares junto a la base interior de los contrafuertes de la grieta
    [false, 0.42, 0.28, 0.40, -1.42, 0.14, -0.92, 0.30, 0.08],
    [false, 0.36, 0.24, 0.38, 1.32, 0.12, -0.88, -0.40, -0.06],
  ];
  for (const [esC, w, h, d, x, y, z, ry, rz] of caidas) {
    if (esC) cantera(w, h, d, x, y, z, 0.04, ry, rz);
    else muro(w, h, d, x, y, z, -0.04, ry, rz);
  }

  // === 6. GRUPO UNIFICADO CON TRANSPARENCIA AL OCULTAR A SELA ===
  const raiz = new THREE.Group();
  raiz.name = 'capilla_ruinas';
  raiz.position.set(gx, 0, gz);

  const matMuro = (esc.mats.muro as THREE.MeshStandardMaterial).clone();
  matMuro.color.setHex(0xaabbd4);
  matMuro.roughness = 0.88;
  aplicaOclusion(matMuro, 'capilla_muro_ocl');

  const matCantera = (esc.mats.cantera as THREE.MeshStandardMaterial).clone();
  matCantera.color.setHex(0x95a8c4);
  matCantera.roughness = 0.84;
  aplicaOclusion(matCantera, 'capilla_cantera_ocl');

  const gMuro = mergeGeometries(geosMuro)!;
  const mMuro = new THREE.Mesh(gMuro, matMuro);
  mMuro.name = 'capilla_ruinas_muro';
  mMuro.castShadow = true;
  mMuro.receiveShadow = true;
  mMuro.userData.own = true;
  raiz.add(mMuro);

  const gCantera = mergeGeometries(geosCantera)!;
  const mCantera = new THREE.Mesh(gCantera, matCantera);
  mCantera.name = 'capilla_ruinas_cantera';
  mCantera.castShadow = true;
  mCantera.receiveShadow = true;
  mCantera.userData.own = true;
  raiz.add(mCantera);

  // Detalles del atlas existente (interior.png): vidriera rota, carámbanos, nieve y cascotes
  const lam = new Laminas(deco, raiz);
  // Fondo oscuro tras la vidriera rota para dar profundidad real (misma oclusión)
  const matFondo = aplicaOclusion(
    new THREE.MeshStandardMaterial({ color: 0x050912, roughness: 1.0, side: THREE.DoubleSide }),
    'capilla_fondo_ocl'
  );
  const fondoVid = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.40), matFondo);
  fondoVid.position.set(-3.22, 1.88, 0.595);
  fondoVid.userData.own = true;
  raiz.add(fondoVid);

  lam.pared('vidriera_rota', -3.22, 1.15, 0.615);
  lam.pared('carambanos', -3.22, 3.06, 0.68);
  lam.pared('carambanos', -4.55, 3.68, 0.68, true);
  // Carámbanos en los pilares junto a la grieta, recortados al ancho real del muro y unidos en una sola malla
  {
    const u0 = 287 / 512, u1 = (287 + 26) / 512, v0 = 1 - (110 + 20) / 256, v1 = 1 - 110 / 256;
    const creaTira = (x: number, y: number, z: number, espejo: boolean): THREE.BufferGeometry => {
      const g = new THREE.PlaneGeometry(0.92, 0.62);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      const a = espejo ? u1 : u0, b = espejo ? u0 : u1;
      uv.setXY(0, a, v1); uv.setXY(1, b, v1); uv.setXY(2, a, v0); uv.setXY(3, b, v0);
      const cArr = new Float32Array(g.attributes.position.count * 3).fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
      g.translate(x, y, z);
      return g;
    };
    const mIc = new THREE.Mesh(
      mergeGeometries([creaTira(1.62, 2.52, 0.64, false), creaTira(-1.50, 2.58, 0.64, true)])!,
      esc.mats.interior
    );
    mIc.name = 'capilla_ruinas_carambanos';
    mIc.receiveShadow = mIc.userData.own = true;
    raiz.add(mIc);
  }
  lam.suelo('nieve', -3.45, 1.06, 0, 0.025, 0.92);
  lam.suelo('nieve_chica', 1.72, 1.10, 0, 0.025, 0.95);
  lam.suelo('nieve_chica', -5.18, 1.32, 0, 0.025, 1.0);
  lam.suelo('nieve', -2.65, -2.05, 0, 0.088, 1.0);
  lam.suelo('nieve_chica', 0.15, -2.45, 0, 0.084, 0.95);
  lam.suelo('nieve', -1.75, -4.92, 0, 0.025, 0.9);
  lam.suelo('cascote', -5.65, 1.12, 0, 0.026, 1.15);
  lam.suelo('cascote', -3.35, 0.96, 0, 0.026, 1.0);
  lam.suelo('cascote', 1.98, -3.72, 1, 0.026, 1.05);
  lam.suelo('cascote', -1.25, -5.02, 0, 0.026, 1.15);
  lam.cierra();

  // Sustituye el material de la malla de láminas por una copia con la misma oclusión
  const matLam = (esc.mats.interior as THREE.MeshStandardMaterial).clone();
  aplicaOclusion(matLam, 'capilla_lam_ocl', true);
  for (const ch of raiz.children) {
    if (ch instanceof THREE.Mesh && ch.material === esc.mats.interior) {
      ch.material = matLam;
      if (!ch.name) ch.name = 'capilla_ruinas_laminas';
    }
  }

  // Pequeños brotes de cristal de escarcha (mismo material compartido que la mazmorra)
  const brotes: Array<[number, number, number, number]> = [
    [1.92, 0.0, 0.88, 0.30],
    [-3.18, 0.0, 0.82, 0.25],
    [-5.55, 0.0, 0.98, 0.32],
    [-1.08, 0.0, -3.05, 0.34],
  ];
  for (let i = 0; i < brotes.length; i++) {
    const [bx, by, bz, sc] = brotes[i];
    const g = esc.crystalGeometry(true, 91 + i * 17);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(bx, by, bz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 1.3, 0)),
      new THREE.Vector3(sc, sc, sc)
    );
    g.applyMatrix4(m);
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(n)) g.deleteAttribute(n);
    geosCristal.push(g);
  }
  const mCristal = new THREE.Mesh(mergeGeometries(geosCristal)!, esc.crystalMaterial(0x6ee8ff));
  mCristal.name = 'capilla_ruinas_cristales';
  mCristal.castShadow = true;
  mCristal.userData.own = true;
  raiz.add(mCristal);

  // Sombras de contacto y despeje de hierba bajo toda la huella de la capilla
  for (let lx = -5.5; lx <= 2.1; lx += 1.25) {
    for (let lz = -4.6; lz <= 0.6; lz += 1.3) {
      deco.stand(gx + lx, gz + lz, 1.05, 1.45);
    }
  }
  deco.stand(gx - 5.9, gz + 1.0, 0.95, 1.5);
  deco.stand(gx + 1.8, gz + 0.9, 0.65, 1.4);

  group.add(raiz);

  // === 7. COLISIONADORES AJUSTADOS (sin huecos salvo el boquete central de la grieta) ===
  // Frente sur oeste: desde x = -5.55 hasta -1.45 (deja abierto [-0.77, +0.77] como antes)
  colisionaTramo(colliders, gx - 3.50, gz, 4.10, 0, 0.65, 0.68);
  // Frente sur este: x = +1.45 y +2.15
  colliders.push({ x: gx + 1.45, z: gz, r: 0.68 }, { x: gx + 2.15, z: gz, r: 0.68 });
  // Costado este
  colisionaTramo(colliders, gx + 1.80, gz - 2.30, 4.20, Math.PI / 2, 0.65);
  // Costado oeste
  colisionaTramo(colliders, gx - 5.20, gz - 2.30, 4.20, Math.PI / 2, 0.65);
  // Muro norte derrumbado
  colisionaTramo(colliders, gx - 1.70, gz - 4.35, 7.00, 0, 0.65);
  // Sello interior del ala oeste (lejos del boquete/portal de la grieta en [gx, gz - 0.35])
  colliders.push({ x: gx - 3.5, z: gz - 2.2, r: 1.5 });

  return { grupo: raiz, matMuro, matCantera };
}
