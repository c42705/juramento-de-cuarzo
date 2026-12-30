import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { evaluateGateUnlocked } from '../mapData';
import { sceneryUniforms } from '../scenery';
import type { ColliderCircle, Obra } from './comun';
import { cargaFachada, type TexFachada } from './fachadaCatedral';
import { Laminas } from './interiores';
import { roca } from './piezas';

/**
 * Capilla de la Escarcha (exterior completo en sendero_molino).
 * Un solo edificio gotico de piedra en uso, al final del camino del molino,
 * con fachada principal estilo Alto Sello, reja doble funcional (gate.frost_chapel)
 * y ala lateral oeste que contiene la grieta en su muro sur.
 */
export const CAPILLA_PORTADA_X = 0;
export const CAPILLA_FRENTE_Z = 15.8;

const NAVE_X0 = -2.4;
const NAVE_X1 = 2.4;
const NAVE_Z0 = 10.6;
const NAVE_Z1 = CAPILLA_FRENTE_Z; // 15.8
const NAVE_EAVES_Y = 3.95;
const NAVE_PEAK_Y = 6.38;

const ALA_X0 = -6.75;
const ALA_X1 = -2.35;
const ALA_Z0 = 11.4;
const ALA_Z1 = CAPILLA_FRENTE_Z; // 15.8
const ALA_EAVES_Y = 2.88;
const ALA_RIDGE_Y = 4.32;

// Hueco de la grieta en el muro sur del ala oeste (centrado en gx = -4.2)
const GRIETA_HUECO_X0 = -5.18;
const GRIETA_HUECO_X1 = -3.22;
const GRIETA_HUECO_H = 2.22;

// Fachada principal estilo catedral de Alto Sello (proporcion natural 543x1008)
const FACHADA_W = 3.5;
const FACHADA_H = 6.5;
// En fachada_centro.webp el arco transparente va de x=[0.129..0.86] y techo en y=0.414
const PUERTA_X0 = -1.24;
const PUERTA_X1 = 1.24;
const PUERTA_H = 2.66;

let softGlowTex: THREE.CanvasTexture | null = null;
/** Resplandor radial suave sin aro duro (para el umbral de la puerta y la escarcha del suelo) */
export function brilloSuaveTex(): THREE.CanvasTexture {
  if (softGlowTex) return softGlowTex;
  const N = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d')!;
  const grd = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  grd.addColorStop(0, 'rgba(255,255,255,0.92)');
  grd.addColorStop(0.35, 'rgba(220,245,255,0.48)');
  grd.addColorStop(0.7, 'rgba(180,235,255,0.14)');
  grd.addColorStop(1, 'rgba(180,235,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.shared = true;
  softGlowTex = t;
  return t;
}

const TEJA_PIZARRA_FRAG = `float lumT = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
     diffuseColor.rgb = vec3(lumT) * vec3(0.42, 0.50, 0.66);`;

/** Crea los 5 materiales con recorte de oclusion de la capilla (compartido con precalientaMateriales). */
export function creaMaterialesCapilla(
  esc: Obra['esc'],
  mapCentro?: THREE.Texture,
  mapCentroLuz?: THREE.Texture,
  mapTramo?: THREE.Texture,
  mapTramoLuz?: THREE.Texture
): {
  matPiedra: THREE.MeshStandardMaterial;
  matTeja: THREE.MeshStandardMaterial;
  matNieve: THREE.MeshStandardMaterial;
  matCentro: THREE.MeshStandardMaterial;
  matVidrieras: THREE.MeshStandardMaterial;
} {
  const matPiedra = (esc.mats.cantera as THREE.MeshStandardMaterial).clone();
  matPiedra.userData = {};
  matPiedra.color.setHex(0x697689);
  matPiedra.roughness = 0.86;
  aplicaTransparenciaOclusion(matPiedra, 'capilla_piedra_ocl');

  // Desatura el rojo de teja hacia pizarra azul-gris gotica conservando relieves y juntas
  const matTeja = (esc.mats.teja as THREE.MeshStandardMaterial).clone();
  matTeja.userData = {};
  matTeja.color.setHex(0xffffff);
  matTeja.roughness = 0.78;
  aplicaTransparenciaOclusion(matTeja, 'capilla_teja_pizarra_ocl', TEJA_PIZARRA_FRAG);

  const matNieve = new THREE.MeshStandardMaterial({
    map: esc.map.nieve16,
    color: 0xd0e0f6,
    roughness: 0.8,
  });
  aplicaTransparenciaOclusion(matNieve, 'capilla_nieve_ocl');

  const matCentro = new THREE.MeshStandardMaterial({
    map: mapCentro ?? null,
    emissiveMap: mapCentroLuz ?? null,
    roughness: 0.85,
    metalness: 0.08,
    alphaTest: 0.05,
    color: 0x4b5868,
    emissive: new THREE.Color(0x88dcff),
    emissiveIntensity: 0,
  });
  aplicaTransparenciaOclusion(matCentro, 'capilla_centro_ocl');

  const matVidrieras = new THREE.MeshStandardMaterial({
    map: mapTramo ?? null,
    emissiveMap: mapTramoLuz ?? null,
    roughness: 0.82,
    metalness: 0.06,
    color: 0x526478,
    emissive: new THREE.Color(0x76d6ff),
    emissiveIntensity: 0,
  });
  aplicaTransparenciaOclusion(matVidrieras, 'capilla_vid_ocl');

  return { matPiedra, matTeja, matNieve, matCentro, matVidrieras };
}

/** Aplica el mismo recorte por trama de puntos que scenery.ts cuando la capilla tapa a Sela */
function aplicaTransparenciaOclusion(
  mat: THREE.MeshStandardMaterial,
  cacheKey: string,
  extraColorFrag = ''
): void {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uPlayer = sceneryUniforms.uPlayer;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    let frag = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uPlayer; varying vec3 vWP;')
      .replace(
        '#include <alphatest_fragment>',
        `#include <alphatest_fragment>
        vec3 toP = uPlayer + vec3(0.0, 1.0, 0.0) - cameraPosition; float lp = length(toP); toP /= lp;
        float al = dot(vWP - cameraPosition, toP); float off = length(vWP - cameraPosition - toP * al);
        float open = (1.0 - smoothstep(1.0, 2.35, off)) * (1.0 - smoothstep(lp - 1.35, lp - 0.55, al));
        vec2 dp = mod(floor(gl_FragCoord.xy), 4.0); float th = mod(dp.x * 5.0 + dp.y * 7.0 + dp.x * dp.y * 3.0, 16.0) / 16.0;
        if (open * 0.86 > th) discard;`
      );
    if (extraColorFrag) {
      frag = frag.replace('#include <map_fragment>', `#include <map_fragment>\n${extraColorFrag}`);
    }
    sh.fragmentShader = frag;
  };
  mat.customProgramCacheKey = () => cacheKey;
}

/** Caja con UV a escala real en mundo (para unir en una sola malla) */
function cajaUV(
  w: number, h: number, d: number,
  x: number, y: number, z: number,
  uvScale = 0.44,
  rx = 0, ry = 0, rz = 0
): THREE.BufferGeometry {
  const g0 = new THREE.BoxGeometry(w, h, d);
  const g = g0.index ? g0.toNonIndexed() : g0;
  if (g !== g0) g0.dispose();
  if (rx || ry || rz) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
    g.applyMatrix4(m);
  }
  g.translate(x, y, z);
  g.computeVertexNormals();
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const off = ((((x * 1.13 + y * 0.67 + z * 0.41) % 3) + 3) % 3) * 0.17;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u = p.getX(i), v = p.getY(i);
    if (ay > ax && ay > az) v = p.getZ(i);
    else if (ax > az) u = p.getZ(i);
    uv.setXY(i, u * uvScale + off, v * uvScale + off * 0.5);
  }
  uv.needsUpdate = true;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  return g;
}

/** Triangulo de hastial prismado a lo largo de Z (espesor d) */
function hastialZ(x0: number, x1: number, yBase: number, yPeak: number, zCenter: number, d: number, uvScale = 0.44): THREE.BufferGeometry {
  const xm = (x0 + x1) / 2;
  const hz = d / 2;
  const f0 = [x0, yBase, zCenter + hz], f1 = [x1, yBase, zCenter + hz], f2 = [xm, yPeak, zCenter + hz];
  const b0 = [x0, yBase, zCenter - hz], b1 = [x1, yBase, zCenter - hz], b2 = [xm, yPeak, zCenter - hz];
  const pos = [
    ...f0, ...f1, ...f2,
    ...b1, ...b0, ...b2,
    ...b0, ...f0, ...f2, ...b0, ...f2, ...b2,
    ...f1, ...b1, ...b2, ...f1, ...b2, ...f2,
    ...b0, ...b1, ...f1, ...b0, ...f1, ...f0,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u = p.getX(i), v = p.getY(i);
    if (ay > ax && ay > az) v = p.getZ(i);
    else if (ax > az) u = p.getZ(i);
    uv[i * 2] = u * uvScale;
    uv[i * 2 + 1] = v * uvScale;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Triangulo lateral prismado a lo largo de X */
function trianguloX(x: number, w: number, z0: number, z1: number, yLow: number, yHigh: number, uvScale = 0.44): THREE.BufferGeometry {
  const hx = w / 2;
  const r0 = [x + hx, yLow, z1], r1 = [x + hx, yLow, z0], r2 = [x + hx, yHigh, z0];
  const l0 = [x - hx, yLow, z1], l1 = [x - hx, yLow, z0], l2 = [x - hx, yHigh, z0];
  const pos = [
    ...r1, ...r0, ...r2,
    ...l0, ...l1, ...l2,
    ...l2, ...r2, ...r0, ...l2, ...r0, ...l0,
    ...l1, ...l2, ...r2, ...l1, ...r2, ...r1,
    ...l0, ...r0, ...r1, ...l0, ...r1, ...l1,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u = p.getX(i), v = p.getY(i);
    if (ay > ax && ay > az) v = p.getZ(i);
    else if (ax > az) u = p.getZ(i);
    uv[i * 2] = u * uvScale;
    uv[i * 2 + 1] = v * uvScale;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Fachada principal recortada en forma de hastial gotico (elimina las orejas rectangulares sobre el tejado) */
function creaFachadaHastial(w: number, h: number, yEave: number, z: number): THREE.BufferGeometry {
  const hw = w / 2;
  const u = (x: number): number => (x + hw) / w;
  const v = (y: number): number => y / h;
  const verts: Array<[number, number]> = [];
  const pushTri = (a: [number, number], b: [number, number], c: [number, number]): void => {
    verts.push(a, b, c);
  };
  // Cuerpo inferior rectangular hasta la altura de los hombros/aleros
  const bl: [number, number] = [-hw, 0];
  const br: [number, number] = [hw, 0];
  const ml: [number, number] = [-hw, yEave];
  const mr: [number, number] = [hw, yEave];
  const top: [number, number] = [0, h];
  // Pequenos hombros antes del quiebro del hastial para no cortar el marco del roseton
  const sl: [number, number] = [-hw * 0.72, yEave + (h - yEave) * 0.42];
  const sr: [number, number] = [hw * 0.72, yEave + (h - yEave) * 0.42];

  pushTri(bl, br, mr);
  pushTri(bl, mr, ml);
  pushTri(ml, mr, sr);
  pushTri(ml, sr, sl);
  pushTri(sl, sr, top);

  const pos = new Float32Array(verts.length * 3);
  const nrm = new Float32Array(verts.length * 3);
  const uv = new Float32Array(verts.length * 2);
  verts.forEach(([px, py], i) => {
    pos[i * 3] = px;
    pos[i * 3 + 1] = py;
    pos[i * 3 + 2] = z;
    nrm[i * 3] = 0;
    nrm[i * 3 + 1] = 0;
    nrm[i * 3 + 2] = 1;
    uv[i * 2] = u(px);
    uv[i * 2 + 1] = v(py);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Construye una hoja de reja gotica (pivote en x = 0, crece hacia +X o -X) */
function creaHojaReja(dir: 1 | -1): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const ancho = 1.13;
  const nBarras = 6;
  const push = (g0: THREE.BufferGeometry): void => {
    const g = g0.index ? g0.toNonIndexed() : g0;
    if (g !== g0) g0.dispose();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    parts.push(g);
  };

  for (let i = 0; i < nBarras; i++) {
    const t = i / (nBarras - 1);
    const bx = dir * (0.04 + t * (ancho - 0.08));
    const h = 1.72 + Math.sin(t * Math.PI * 0.5) * 0.72;
    const bar = new THREE.BoxGeometry(i === 0 || i === nBarras - 1 ? 0.068 : 0.048, h, 0.058);
    bar.translate(bx, h / 2, 0);
    push(bar);
    const tip = new THREE.ConeGeometry(0.054, 0.16, 4);
    tip.rotateY(Math.PI / 4);
    tip.translate(bx, h + 0.08, 0);
    push(tip);
  }
  for (const ry of [0.16, 0.92, 1.54]) {
    const rail = new THREE.BoxGeometry(ancho, ry === 0.92 ? 0.08 : 0.064, 0.076);
    rail.translate((dir * ancho) / 2, ry, 0);
    push(rail);
  }
  const diagLen = Math.hypot(ancho - 0.08, 0.72);
  const diagAng = Math.atan2(0.72, ancho - 0.08) * dir;
  const topArch = new THREE.BoxGeometry(diagLen, 0.064, 0.076);
  topArch.rotateZ(diagAng);
  topArch.translate((dir * ancho) / 2, 2.08, 0);
  push(topArch);
  const placa = new THREE.BoxGeometry(0.16, 0.24, 0.095);
  placa.translate(dir * (ancho - 0.1), 0.92, 0);
  push(placa);
  const aro = new THREE.BoxGeometry(0.11, 0.11, 0.086);
  aro.rotateZ(Math.PI / 4);
  aro.translate(dir * (ancho - 0.45), 1.24, 0);
  push(aro);

  return mergeGeometries(parts)!;
}

/** Plano de ventana con UV recortado de fachada_tramo.webp (la vidriera ojival inferior) */
function planoVidrieraTramo(
  w: number, h: number,
  x: number, y: number, z: number,
  ry: number
): THREE.BufferGeometry {
  const g0 = new THREE.PlaneGeometry(w, h);
  const uv = g0.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, 0.08 + u * 0.84, 0.04 + v * 0.46);
  }
  uv.needsUpdate = true;
  if (ry) g0.rotateY(ry);
  g0.translate(x, y, z);
  const g = g0.index ? g0.toNonIndexed() : g0;
  if (g !== g0) g0.dispose();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  return g;
}

/** Copo / monton de nieve organico de bajo perfil para unir en la malla de escarcha */
function nieveOrganica(x: number, y: number, z: number, r: number, alto: number, seed: number): THREE.BufferGeometry {
  const g0 = roca(x, z, r, alto, seed, 8, 0.25);
  g0.translate(0, y, 0);
  const g = g0.index ? g0.toNonIndexed() : g0;
  if (g !== g0) g0.dispose();
  g.computeVertexNormals();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  return g;
}

export function capillaExterior(o: Obra): void {
  const { group, colliders, progress, esc } = o;

  const geoPiedra: THREE.BufferGeometry[] = [];
  const geoTeja: THREE.BufferGeometry[] = [];
  const geoNieve: THREE.BufferGeometry[] = [];
  const geoVidrieras: THREE.BufferGeometry[] = [];

  // ------------------------------------------------------------------
  // 1. NAVE PRINCIPAL (x = -2.4..+2.4, z = 10.6..15.8)
  // ------------------------------------------------------------------
  const naveCx = (NAVE_X0 + NAVE_X1) / 2;
  const naveCz = (NAVE_Z0 + NAVE_Z1) / 2;
  const naveW = NAVE_X1 - NAVE_X0;
  const naveD = NAVE_Z1 - NAVE_Z0;
  const grosor = 0.42;

  geoPiedra.push(
    cajaUV(grosor, NAVE_EAVES_Y, naveD, NAVE_X1 - grosor / 2, NAVE_EAVES_Y / 2, naveCz),
    cajaUV(grosor, NAVE_EAVES_Y, naveD, NAVE_X0 + grosor / 2, NAVE_EAVES_Y / 2, naveCz),
    cajaUV(naveW, NAVE_EAVES_Y, grosor, naveCx, NAVE_EAVES_Y / 2, NAVE_Z0 + grosor / 2),
  );
  const pierW = (naveW - (PUERTA_X1 - PUERTA_X0)) / 2;
  geoPiedra.push(
    cajaUV(pierW, NAVE_EAVES_Y, grosor, NAVE_X0 + pierW / 2, NAVE_EAVES_Y / 2, NAVE_Z1 - grosor / 2),
    cajaUV(pierW, NAVE_EAVES_Y, grosor, NAVE_X1 - pierW / 2, NAVE_EAVES_Y / 2, NAVE_Z1 - grosor / 2),
    cajaUV(PUERTA_X1 - PUERTA_X0 + 0.1, NAVE_EAVES_Y - PUERTA_H, grosor, naveCx, PUERTA_H + (NAVE_EAVES_Y - PUERTA_H) / 2, NAVE_Z1 - grosor / 2),
  );
  // Hastiales delantero y trasero + cumbrera de piedra + cruz trasera
  geoPiedra.push(
    hastialZ(NAVE_X0 + 0.04, NAVE_X1 - 0.04, NAVE_EAVES_Y - 0.05, NAVE_PEAK_Y - 0.05, NAVE_Z1 - 0.24, 0.44),
    hastialZ(NAVE_X0 + 0.04, NAVE_X1 - 0.04, NAVE_EAVES_Y - 0.05, NAVE_PEAK_Y - 0.05, NAVE_Z0 + 0.24, 0.44),
    cajaUV(0.32, 0.22, naveD + 0.26, naveCx, NAVE_PEAK_Y + 0.04, naveCz - 0.04),
    cajaUV(0.14, 0.72, 0.14, naveCx, NAVE_PEAK_Y + 0.46, NAVE_Z0 + 0.18),
    cajaUV(0.46, 0.13, 0.14, naveCx, NAVE_PEAK_Y + 0.62, NAVE_Z0 + 0.18),
  );

  // Zocalo corrido e impostas
  geoPiedra.push(
    cajaUV(naveW + 0.34, 0.72, 0.66, naveCx, 0.18, NAVE_Z0 + 0.12),
    cajaUV(0.28, 0.72, naveD + 0.24, NAVE_X1 + 0.06, 0.18, naveCz),
    cajaUV(pierW + 0.2, 0.72, 0.66, NAVE_X0 + pierW / 2 - 0.06, 0.18, NAVE_Z1 - 0.06),
    cajaUV(pierW + 0.2, 0.72, 0.66, NAVE_X1 - pierW / 2 + 0.06, 0.18, NAVE_Z1 - 0.06),
    cajaUV(0.38, 0.22, naveD + 0.44, NAVE_X1 + 0.08, NAVE_EAVES_Y - 0.06, naveCz),
    cajaUV(0.38, 0.22, naveD + 0.44, NAVE_X0 - 0.08, NAVE_EAVES_Y - 0.06, naveCz),
    cajaUV(0.18, 0.14, naveD + 0.16, NAVE_X1 + 0.04, 2.75, naveCz),
    cajaUV(naveW + 0.28, 0.2, 0.32, naveCx, NAVE_EAVES_Y - 0.06, NAVE_Z0 - 0.04),
  );

  // Contrafuertes escalonados goticos con nieve organica en los sombreretes
  let seedNieve = 91;
  const agregaContrafuerte = (x: number, z: number, w: number, d: number, h: number, ry = 0): void => {
    geoPiedra.push(
      cajaUV(w + 0.22, 1.0, d + 0.22, x, 0.35, z, 0.44, 0, ry, 0),
      cajaUV(w, h * 0.66, d, x, 0.75 + h * 0.33, z, 0.44, 0, ry, 0),
      cajaUV(w * 0.84, h * 0.34, d * 0.82, x, 0.75 + h * 0.66 + h * 0.17, z, 0.44, 0, ry, 0),
      cajaUV(w + 0.14, 0.22, d + 0.14, x, 0.75 + h + 0.04, z, 0.44, 0, ry, 0),
    );
    geoNieve.push(nieveOrganica(x, 0.75 + h + 0.12, z, Math.min(w, d) * 0.44, 0.06, seedNieve++));
  };
  agregaContrafuerte(-2.06, NAVE_Z1 + 0.16, 0.68, 0.56, 3.5);
  agregaContrafuerte(2.06, NAVE_Z1 + 0.16, 0.68, 0.56, 3.5);
  for (const bz of [10.88, 13.2, 15.48]) {
    agregaContrafuerte(NAVE_X1 + 0.2, bz, 0.48, 0.52, 3.15);
  }
  for (const bx of [-2.12, 0, 2.12]) {
    agregaContrafuerte(bx, NAVE_Z0 - 0.16, 0.54, 0.48, 3.15);
  }

  // Escalones de piedra y muretes para faroles (separados de los pendones para evitar destello encima)
  const FAROL_X = 2.48;
  const FAROL_Z = NAVE_Z1 + 1.08;
  geoPiedra.push(
    cajaUV(4.2, 0.18, 1.38, naveCx, 0.04, NAVE_Z1 + 0.62),
    cajaUV(3.35, 0.26, 0.82, naveCx, 0.1, NAVE_Z1 + 0.36),
    cajaUV(0.56, 0.62, 0.56, -FAROL_X, 0.23, FAROL_Z),
    cajaUV(0.56, 0.62, 0.56, FAROL_X, 0.23, FAROL_Z),
    cajaUV(0.68, 0.13, 0.68, -FAROL_X, 0.58, FAROL_Z),
    cajaUV(0.68, 0.13, 0.68, FAROL_X, 0.58, FAROL_Z),
  );
  for (const fx of [-FAROL_X, FAROL_X]) {
    geoPiedra.push(cajaUV(0.42, 0.13, 0.42, fx, 0.7, FAROL_Z));
    o.lanternPositions.push({ x: fx, y: 2.22, z: FAROL_Z, color: 0xffc67d, intensity: 4.2, pulse: false });
  }

  // ------------------------------------------------------------------
  // 2. ALA LATERAL OESTE (mismo edificio; contiene la grieta en z=15.8)
  // ------------------------------------------------------------------
  const alaW = ALA_X1 - ALA_X0;
  const alaD = ALA_Z1 - ALA_Z0;
  const alaCx = (ALA_X0 + ALA_X1) / 2;
  const alaCz = (ALA_Z0 + ALA_Z1) / 2;
  const gAla = 0.42;

  geoPiedra.push(
    cajaUV(alaW, ALA_RIDGE_Y - 0.08, gAla, alaCx, (ALA_RIDGE_Y - 0.08) / 2, ALA_Z0 + gAla / 2),
    cajaUV(gAla, ALA_EAVES_Y, alaD, ALA_X0 + gAla / 2, ALA_EAVES_Y / 2, alaCz),
    trianguloX(ALA_X0 + gAla / 2, gAla, ALA_Z0 + 0.02, ALA_Z1 - 0.02, ALA_EAVES_Y - 0.04, ALA_RIDGE_Y - 0.06),
  );

  const izqW = GRIETA_HUECO_X0 - ALA_X0;
  const derW = ALA_X1 - GRIETA_HUECO_X1;
  geoPiedra.push(
    cajaUV(izqW, ALA_EAVES_Y, gAla, ALA_X0 + izqW / 2, ALA_EAVES_Y / 2, ALA_Z1 - gAla / 2),
    cajaUV(derW, ALA_EAVES_Y, gAla, GRIETA_HUECO_X1 + derW / 2, ALA_EAVES_Y / 2, ALA_Z1 - gAla / 2),
    cajaUV(alaW + 0.14, ALA_EAVES_Y - GRIETA_HUECO_H + 0.08, gAla + 0.14, alaCx, GRIETA_HUECO_H + (ALA_EAVES_Y - GRIETA_HUECO_H) / 2, ALA_Z1 - gAla / 2),
    cajaUV(GRIETA_HUECO_X1 - GRIETA_HUECO_X0 + 0.56, 0.2, 0.72, (GRIETA_HUECO_X0 + GRIETA_HUECO_X1) / 2, GRIETA_HUECO_H + 0.14, ALA_Z1 - 0.08),
  );

  geoPiedra.push(
    cajaUV(alaW + 0.28, 0.72, 0.62, alaCx, 0.18, ALA_Z0 + 0.08),
    cajaUV(0.28, 0.72, alaD + 0.24, ALA_X0 - 0.06, 0.18, alaCz),
    cajaUV(izqW + 0.18, 0.72, 0.62, ALA_X0 + izqW / 2 - 0.04, 0.18, ALA_Z1 - 0.06),
    cajaUV(derW + 0.14, 0.72, 0.62, GRIETA_HUECO_X1 + derW / 2 + 0.02, 0.18, ALA_Z1 - 0.06),
    cajaUV(alaW + 0.26, 0.18, 0.36, alaCx, ALA_EAVES_Y - 0.04, ALA_Z1 + 0.06),
  );

  agregaContrafuerte(ALA_X0 - 0.08, ALA_Z1 + 0.06, 0.54, 0.52, 2.38);
  agregaContrafuerte(ALA_X0 - 0.18, (ALA_Z0 + ALA_Z1) / 2, 0.44, 0.46, 2.55);
  agregaContrafuerte(ALA_X0 - 0.08, ALA_Z0 - 0.08, 0.52, 0.5, 3.35);
  geoPiedra.push(
    cajaUV(0.36, GRIETA_HUECO_H + 0.1, 0.56, GRIETA_HUECO_X0 - 0.14, GRIETA_HUECO_H / 2, ALA_Z1 - 0.04),
    cajaUV(0.36, GRIETA_HUECO_H + 0.1, 0.56, GRIETA_HUECO_X1 + 0.14, GRIETA_HUECO_H / 2, ALA_Z1 - 0.04),
  );

  // ------------------------------------------------------------------
  // 3. TEJADOS DE PIZARRA (desaturados hacia azul pizarra) Y ESCARCHA ORGANICA
  // ------------------------------------------------------------------
  const roofHalfW = naveW / 2 + 0.38;
  const roofRise = NAVE_PEAK_Y - NAVE_EAVES_Y + 0.12;
  const roofPitch = Math.atan2(roofRise, roofHalfW);
  const roofSlope = Math.hypot(roofHalfW, roofRise) + 0.18;
  const roofLen = naveD + 0.44;
  const roofCz = naveCz - 0.06;
  const rowsMain = 8;
  for (const side of [-1, 1]) {
    for (let i = 0; i < rowsMain; i++) {
      const s = ((i + 0.5) / rowsMain) * roofSlope;
      const sx = naveCx + side * Math.cos(roofPitch) * s;
      const sy = NAVE_PEAK_Y + 0.06 - Math.sin(roofPitch) * s;
      geoTeja.push(cajaUV(roofSlope / rowsMain + 0.16, 0.11, roofLen, sx, sy, roofCz, 0.48, 0, 0, -side * (roofPitch - 0.06)));
    }
    // Motas bajas y sutiles de escarcha en los aleros
    const sEave = roofSlope * 0.89;
    for (const fz of [11.35, 13.85, 15.15]) {
      const r = 0.28 + ((seedNieve * 17) % 7) * 0.02;
      geoNieve.push(nieveOrganica(naveCx + side * Math.cos(roofPitch) * sEave, NAVE_PEAK_Y + 0.03 - Math.sin(roofPitch) * sEave, fz, r, 0.055, seedNieve++));
    }
  }

  // Tejado a un agua del ala oeste
  const alaRoofW = alaW + 0.42;
  const alaRoofD = alaD + 0.42;
  const alaRise = ALA_RIDGE_Y - ALA_EAVES_Y + 0.06;
  const alaPitch = Math.atan2(alaRise, alaRoofD);
  const alaSlope = Math.hypot(alaRoofD, alaRise) + 0.18;
  const alaRoofCx = alaCx - 0.12;
  const rowsAla = 7;
  for (let i = 0; i < rowsAla; i++) {
    const s = ((i + 0.5) / rowsAla) * alaSlope;
    const sz = ALA_Z0 - 0.08 + Math.cos(alaPitch) * s;
    const sy = ALA_RIDGE_Y + 0.04 - Math.sin(alaPitch) * s;
    geoTeja.push(cajaUV(alaRoofW, 0.11, alaSlope / rowsAla + 0.16, alaRoofCx, sy, sz, 0.48, alaPitch - 0.05, 0, 0));
  }
  // Escarcha baja y sutil en el alero del ala oeste y montones suaves al pie de las esquinas
  for (const fx of [-6.25, -5.05, -3.55]) {
    const r = 0.27 + ((seedNieve * 13) % 6) * 0.02;
    geoNieve.push(nieveOrganica(fx, ALA_EAVES_Y + 0.06, ALA_Z1 - 0.08, r, 0.05, seedNieve++));
  }
  geoNieve.push(
    nieveOrganica(-6.15, 0.0, ALA_Z1 + 0.26, 0.56, 0.08, seedNieve++),
    nieveOrganica(-5.55, 0.0, ALA_Z1 + 0.24, 0.38, 0.065, seedNieve++),
    nieveOrganica(2.55, 0.0, 14.3, 0.44, 0.07, seedNieve++),
    nieveOrganica(2.52, 0.0, 12.1, 0.4, 0.065, seedNieve++),
  );

  // ------------------------------------------------------------------
  // 4. VIDRIERAS DE ESCARCHA EN EL COSTADO ESTE (se ven desde el camino)
  // ------------------------------------------------------------------
  geoVidrieras.push(
    planoVidrieraTramo(1.55, 2.65, NAVE_X1 + 0.03, 1.85, 12.04, Math.PI / 2),
    planoVidrieraTramo(1.55, 2.65, NAVE_X1 + 0.03, 1.85, 14.34, Math.PI / 2),
  );

  // ------------------------------------------------------------------
  // 5. MATERIALES (reutilizando existentes + pizarra fria + transparencia)
  // ------------------------------------------------------------------
  const { matPiedra, matTeja, matNieve, matCentro, matVidrieras } = creaMaterialesCapilla(esc);

  // ------------------------------------------------------------------
  // 6. ENSAMBLAJE EN UN SOLO GRUPO
  // ------------------------------------------------------------------
  const raiz = new THREE.Group();
  raiz.name = 'capilla_exterior';

  const mallaPiedra = new THREE.Mesh(mergeGeometries(geoPiedra)!, matPiedra);
  mallaPiedra.name = 'capilla_piedra';
  mallaPiedra.castShadow = true;
  mallaPiedra.receiveShadow = true;
  mallaPiedra.userData.own = true;

  const mallaTeja = new THREE.Mesh(mergeGeometries(geoTeja)!, matTeja);
  mallaTeja.name = 'capilla_teja';
  mallaTeja.castShadow = true;
  mallaTeja.receiveShadow = true;
  mallaTeja.userData.own = true;

  const mallaNieve = new THREE.Mesh(mergeGeometries(geoNieve)!, matNieve);
  mallaNieve.name = 'capilla_nieve';
  mallaNieve.castShadow = false;
  mallaNieve.receiveShadow = true;
  mallaNieve.userData.own = true;

  // Fachada principal con silueta triangular de hastial (sin esquinas que sobresalgan)
  const mallaCentro = new THREE.Mesh(creaFachadaHastial(FACHADA_W, FACHADA_H, 4.02, NAVE_Z1 + 0.03), matCentro);
  mallaCentro.name = 'capilla_fachada_centro';
  mallaCentro.castShadow = true;
  mallaCentro.receiveShadow = true;
  mallaCentro.userData.own = true;

  const mallaVidrieras = new THREE.Mesh(mergeGeometries(geoVidrieras)!, matVidrieras);
  mallaVidrieras.name = 'capilla_vidrieras';
  mallaVidrieras.castShadow = false;
  mallaVidrieras.receiveShadow = true;
  mallaVidrieras.userData.own = true;

  // Fondo oscuro del vestibulo interior detras de la reja
  const interiorMat = new THREE.MeshBasicMaterial({ color: 0x050912, side: THREE.DoubleSide });
  const interiorFondo = new THREE.Mesh(new THREE.PlaneGeometry(PUERTA_X1 - PUERTA_X0 + 0.08, PUERTA_H + 0.05), interiorMat);
  interiorFondo.position.set(naveCx, PUERTA_H / 2, NAVE_Z1 - 0.56);
  interiorFondo.userData.own = true;

  // Resplandor radial SUAVE (sin aro duro!) dentro del vestibulo cuando la reja esta abierta
  const glowTex = brilloSuaveTex();
  const interiorGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0x6ce4ff,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const interiorGlow = new THREE.Mesh(new THREE.CircleGeometry(1.22, 24), interiorGlowMat);
  interiorGlow.position.set(naveCx, 1.15, NAVE_Z1 - 0.48);
  interiorGlow.userData.own = true;

  // Luz discreta y suave en el umbral (solo visible si se puede entrar)
  const umbralMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0x72e4ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const umbral = new THREE.Mesh(new THREE.CircleGeometry(1.75, 28), umbralMat);
  umbral.rotation.x = -Math.PI / 2;
  umbral.position.set(naveCx, 0.27, NAVE_Z1 + 0.55);
  umbral.userData.own = true;

  // Hierro: faroles de la entrada (estaticos en un solo mesh)
  const geoHierroEstatico: THREE.BufferGeometry[] = [];
  for (const fx of [-FAROL_X, FAROL_X]) {
    const poste = new THREE.CylinderGeometry(0.048, 0.072, 1.42, 8);
    poste.translate(fx, 0.76 + 0.71, FAROL_Z);
    const jaula = new THREE.BoxGeometry(0.26, 0.32, 0.26);
    jaula.translate(fx, 2.3, FAROL_Z);
    const sombrero = new THREE.ConeGeometry(0.25, 0.2, 4);
    sombrero.rotateY(Math.PI / 4);
    sombrero.translate(fx, 2.54, FAROL_Z);
    for (const g0 of [poste, jaula, sombrero]) {
      const g = g0.index ? g0.toNonIndexed() : g0;
      if (g !== g0) g0.dispose();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      geoHierroEstatico.push(g);
    }
  }
  const mallaHierro = new THREE.Mesh(mergeGeometries(geoHierroEstatico)!, esc.mats.hierro);
  mallaHierro.name = 'capilla_faroles_hierro';
  mallaHierro.castShadow = true;
  mallaHierro.userData.own = true;

  // Llamas calidas contenidas (material clonado con menor intensidad para no quemar los pendones)
  const matLlama = new THREE.MeshStandardMaterial({
    color: 0xffc878,
    emissive: 0xffa642,
    emissiveIntensity: 1.15,
    roughness: 0.4,
  });
  const geoLuz: THREE.BufferGeometry[] = [];
  for (const fx of [-FAROL_X, FAROL_X]) {
    const ll = new THREE.CylinderGeometry(0.085, 0.06, 0.2, 6);
    ll.translate(fx, 2.28, FAROL_Z);
    const g = ll.index ? ll.toNonIndexed() : ll;
    if (g !== ll) ll.dispose();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    geoLuz.push(g);
  }
  const mallaLuz = new THREE.Mesh(mergeGeometries(geoLuz)!, matLlama);
  mallaLuz.name = 'capilla_faroles_luz';
  mallaLuz.userData.own = true;

  // Reja doble gotica (cerrada / abierta segun evaluateGateUnlocked('gate.frost_chapel', progress))
  const rejaIzq = new THREE.Group();
  rejaIzq.name = 'capilla_reja_izq';
  rejaIzq.position.set(-1.14, 0.24, NAVE_Z1 - 0.14);
  const hIzq = new THREE.Mesh(creaHojaReja(1), esc.mats.hierro);
  hIzq.castShadow = true;
  hIzq.receiveShadow = true;
  hIzq.userData.own = true;
  rejaIzq.add(hIzq);

  const rejaDer = new THREE.Group();
  rejaDer.name = 'capilla_reja_der';
  rejaDer.position.set(1.14, 0.24, NAVE_Z1 - 0.14);
  const hDer = new THREE.Mesh(creaHojaReja(-1), esc.mats.hierro);
  hDer.castShadow = true;
  hDer.receiveShadow = true;
  hDer.userData.own = true;
  rejaDer.add(hDer);

  raiz.add(
    mallaPiedra, mallaTeja, mallaNieve, mallaCentro, mallaVidrieras,
    interiorFondo, interiorGlow, umbral, mallaHierro, mallaLuz,
    rejaIzq, rejaDer,
  );
  group.add(raiz);

  // Detalles del atlas interior de Capilla de la Escarcha (pendones nitidos, vidriera, carambanos discretos)
  const lam = new Laminas(o.deco, group);
  lam.pared('pendon_azul', -2.06, 1.62, NAVE_Z1 + 0.56);
  lam.pared('pendon_azul', 2.06, 1.62, NAVE_Z1 + 0.56);
  lam.pared('vidriera', -5.98, 0.92, ALA_Z1 + 0.04);
  lam.pared('carambanos', -4.2, ALA_EAVES_Y - 0.62, ALA_Z1 + 0.14);
  lam.pared('carambanos', -5.82, ALA_EAVES_Y - 0.58, ALA_Z1 + 0.14);
  lam.cierra();

  // ------------------------------------------------------------------
  // 7. CARGA DE TEXTURAS DE FACHADA (compartidas con Vega de Cuarzo)
  // ------------------------------------------------------------------
  let liberada = false;
  let texListas = false;
  const alLiberar = (): void => {
    liberada = true;
    matCentro.removeEventListener('dispose', alLiberar);
  };
  matCentro.addEventListener('dispose', alLiberar);

  const ponTono = (): void => {
    const h = progress.worldTimeHours ?? 12;
    let dia = 1;
    if (h >= 20 || h < 5) dia = 0;
    else if (h < 7.5) dia = (h - 5) / 2.5;
    else if (h < 17.5) dia = 1;
    else dia = 1 - (h - 17.5) / 2.5;
    const noche = 1 - dia;
    if (texListas) {
      const r = 0.85 + dia * 0.45;
      const g = 0.92 + dia * 0.48;
      const b = 1.05 + dia * 0.5;
      matCentro.color.setRGB(r, g, b);
      matVidrieras.color.setRGB(r, g, b);
      const em = 0.78 + noche * 1.15;
      matCentro.emissiveIntensity = em;
      matVidrieras.emissiveIntensity = em * 0.92;
    }
  };

  const aplicar = (t: TexFachada): void => {
    if (liberada) return;
    matCentro.map = t.centro;
    matCentro.emissiveMap = t.centroLuz;
    matVidrieras.map = t.tramo;
    matVidrieras.emissiveMap = t.tramoLuz;
    matCentro.needsUpdate = true;
    matVidrieras.needsUpdate = true;
    texListas = true;
    ponTono();
  };
  void cargaFachada().then(aplicar).catch(() => {});
  ponTono();

  // ------------------------------------------------------------------
  // 8. COLISIONES AJUSTADAS (sin esquinas donde atascarse)
  // ------------------------------------------------------------------
  const empuja = (x: number, z: number, r: number, id?: string): void => {
    colliders.push(id ? { x, z, r, id } : { x, z, r });
  };
  empuja(-1.92, NAVE_Z1 + 0.05, 0.72);
  empuja(1.92, NAVE_Z1 + 0.05, 0.72);
  empuja(-FAROL_X, FAROL_Z, 0.42);
  empuja(FAROL_X, FAROL_Z, 0.42);
  for (let z = NAVE_Z0; z <= NAVE_Z1 - 0.5; z += 1.0) {
    empuja(NAVE_X1 - 0.15, z, 0.78);
    if (z < ALA_Z0) empuja(NAVE_X0 + 0.15, z, 0.78);
  }
  for (let x = NAVE_X0 + 0.6; x <= NAVE_X1 - 0.6; x += 1.05) {
    empuja(x, NAVE_Z0 + 0.15, 0.78);
  }
  empuja(-6.15, ALA_Z1 - 0.15, 0.78);
  empuja(-5.45, ALA_Z1 - 0.15, 0.52);
  empuja(-2.85, ALA_Z1 - 0.15, 0.52);
  for (let z = ALA_Z0; z <= ALA_Z1 - 0.5; z += 1.0) {
    empuja(ALA_X0 + 0.25, z, 0.78);
  }
  for (let x = ALA_X0 + 0.8; x <= ALA_X1 - 0.4; x += 1.05) {
    empuja(x, ALA_Z0 + 0.25, 0.78);
  }
  for (const [cx, cz, cr] of [
    [0, 12.6, 2.05], [-4.5, 13.4, 1.85], [-2.2, 13.2, 1.55],
  ] as const) empuja(cx, cz, cr);

  const rejaColliders: ColliderCircle[] = [
    { x: -0.68, z: NAVE_Z1 - 0.1, r: 0.56, id: 'reja_capilla' },
    { x: 0.0, z: NAVE_Z1 - 0.1, r: 0.56, id: 'reja_capilla' },
    { x: 0.68, z: NAVE_Z1 - 0.1, r: 0.56, id: 'reja_capilla' },
  ];
  let abierta = evaluateGateUnlocked('gate.frost_chapel', progress);
  let tAbre = abierta ? 1 : 0;
  let reloj = 0;

  const sincronizaRejaCollider = (isOpen: boolean): void => {
    const tiene = colliders.some((c) => c.id === 'reja_capilla');
    if (isOpen && tiene) {
      for (let i = colliders.length - 1; i >= 0; i--) {
        if (colliders[i].id === 'reja_capilla') colliders.splice(i, 1);
      }
    } else if (!isOpen && !tiene) {
      for (const c of rejaColliders) colliders.push({ ...c });
    }
  };
  const aplicaAngulo = (): void => {
    const s = tAbre * tAbre * (3 - 2 * tAbre);
    // Hojas abiertas hacia adentro y ligeramente entreabiertas para que sigan leyendose en el vano
    rejaIzq.rotation.y = s * 1.12;
    rejaDer.rotation.y = -s * 1.12;
    const pulso = 0.28 + Math.sin(reloj * 2.2) * 0.04;
    umbralMat.opacity = s * pulso;
    umbral.visible = s > 0.02;
    interiorGlowMat.opacity = 0.06 + s * 0.22;
  };
  sincronizaRejaCollider(abierta);
  aplicaAngulo();

  o.animatedObjects.push({
    mesh: raiz,
    baseY: 0,
    phase: 0,
    quiet: true,
    update: (dt: number) => {
      reloj += dt;
      const ahora = evaluateGateUnlocked('gate.frost_chapel', progress);
      if (ahora !== abierta) {
        abierta = ahora;
        sincronizaRejaCollider(abierta);
      }
      const obj = abierta ? 1 : 0;
      if (Math.abs(tAbre - obj) > 0.002) {
        tAbre += Math.sign(obj - tAbre) * Math.min(Math.abs(obj - tAbre), dt * 2.1);
      } else {
        tAbre = obj;
      }
      aplicaAngulo();
      ponTono();
    },
  });
}
