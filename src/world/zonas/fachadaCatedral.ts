import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rutaAsset } from '../../systems/rutas';
import type { Obra } from './comun';

/**
 * Muro de catedral de la puerta del emblema (Vega de Cuarzo).
 * Tramo repetible de 307 x 1008 px y centro de 543 x 1008 px a 62.5 px = 1 m.
 * El centro lleva el hueco de la puerta; las hojas quedan 0.3 m detrás (Z_PUERTA = -20.9).
 */
const PX = 62.5;
export const Z_MURO = -20.6;
export const ANCHO_CENTRO = 543 / PX; // 8.688 m
export const ANCHO_TRAMO = 307 / PX; // 4.912 m
export const ALTO_MURO = 1008 / PX; // 16.128 m
const RELIEVE = 0.8;
const ANCHO_CONTRAFUERTE = 50 / PX; // 0.8 m: media franja de cada extremo del tramo
const FRANJA = 25 / 307; // media anchura del contrafuerte en la textura del tramo
const TRAMOS_POR_LADO = 6; // llega a +/-33.8 m, muy por fuera de los limites de la zona (+/-22)
const ANCHO_TOTAL = ANCHO_CENTRO + TRAMOS_POR_LADO * 2 * ANCHO_TRAMO;

export type TexFachada = {
  tramo: THREE.Texture;
  tramoLuz: THREE.Texture;
  centro: THREE.Texture;
  centroLuz: THREE.Texture;
};

let cacheTex: TexFachada | null = null;
let cargaTex: Promise<TexFachada> | null = null;
let radial: THREE.CanvasTexture | null = null;

function leeImagen(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, mal) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => ok(im);
    im.onerror = () => mal(new Error(`No se pudo cargar ${src}`));
    im.src = src;
  });
}

function creaTex(im: HTMLImageElement): THREE.Texture {
  const t = new THREE.Texture(im);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  t.userData.shared = true;
  return t;
}

/** Texturas compartidas entre entradas a la zona: se cargan una vez, como las de la puerta */
export function cargaFachada(): Promise<TexFachada> {
  if (cacheTex) return Promise.resolve(cacheTex);
  if (!cargaTex) {
    cargaTex = Promise.all([
      leeImagen(rutaAsset('assets/world/fachada_tramo.webp')),
      leeImagen(rutaAsset('assets/world/fachada_tramo_luz.webp')),
      leeImagen(rutaAsset('assets/world/fachada_centro.webp')),
      leeImagen(rutaAsset('assets/world/fachada_centro_luz.webp')),
    ]).then(([tramo, tramoLuz, centro, centroLuz]) => {
      cacheTex = {
        tramo: creaTex(tramo),
        tramoLuz: creaTex(tramoLuz),
        centro: creaTex(centro),
        centroLuz: creaTex(centroLuz),
      };
      return cacheTex;
    });
    cargaTex.catch(() => { cargaTex = null; });
  }
  return cargaTex;
}

function manchaTextura(): THREE.CanvasTexture {
  if (radial) return radial;
  const N = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d')!;
  const grd = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.shared = true;
  radial = t;
  return t;
}

/** Caja de piedra con UV a escala real (como deco.solid) */
function cajaCantera(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const s = 0.45;
  const off = ((((x * 1.37 + y * 0.71 + z * 0.53) % 5) + 5) % 5);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u = p.getX(i), v = p.getY(i);
    if (ay > ax && ay > az) v = p.getZ(i);
    else if (ax > az) u = p.getZ(i);
    uv.setXY(i, u * s + off, v * s + off * 0.37);
  }
  uv.needsUpdate = true;
  return g;
}

export function fachadaCatedral(o: Obra): void {
  const { group, progress } = o;

  const geoTramos: THREE.BufferGeometry[] = [];
  const geoPiedra: THREE.BufferGeometry[] = [];
  const geoManchas: THREE.BufferGeometry[] = [];

  // Centro sobre la puerta (x = 0)
  const geoCentro = new THREE.PlaneGeometry(ANCHO_CENTRO, ALTO_MURO);
  geoCentro.translate(0, ALTO_MURO / 2, Z_MURO);

  // Tramos repetidos a ambos lados, de punta a punta
  const ejes: number[] = [];
  for (const s of [-1, 1]) {
    ejes.push(s * ANCHO_CENTRO / 2);
    for (let k = 0; k < TRAMOS_POR_LADO; k++) {
      const x = s * (ANCHO_CENTRO / 2 + ANCHO_TRAMO * (k + 0.5));
      const g = new THREE.PlaneGeometry(ANCHO_TRAMO, ALTO_MURO);
      g.translate(x, ALTO_MURO / 2, Z_MURO);
      geoTramos.push(g);
      if (k < TRAMOS_POR_LADO - 1) ejes.push(s * (ANCHO_CENTRO / 2 + ANCHO_TRAMO * (k + 1)));
    }
    ejes.push(s * ANCHO_TOTAL / 2);
  }

  // Contrafuertes de verdad: sobresalen 0.8 m; su cara lleva la textura del tramo y el resto cantera
  for (const x of ejes) {
    geoPiedra.push(
      cajaCantera(ANCHO_CONTRAFUERTE, ALTO_MURO, RELIEVE, x, ALTO_MURO / 2, Z_MURO + RELIEVE / 2),
      cajaCantera(ANCHO_CONTRAFUERTE + 0.26, 1.15, RELIEVE + 0.24, x, 0.575, Z_MURO + (RELIEVE + 0.24) / 2),
    );
    const zF = Z_MURO + RELIEVE + 0.01;
    for (const lado of [-1, 1]) {
      const w = ANCHO_CONTRAFUERTE / 2;
      const g = new THREE.PlaneGeometry(w, ALTO_MURO);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i);
        uv.setX(i, lado < 0 ? 1 - FRANJA + u * FRANJA : u * FRANJA);
      }
      uv.needsUpdate = true;
      g.translate(x + lado * w / 2, ALTO_MURO / 2, zF);
      geoTramos.push(g);
    }
  }

  // Zocalo a lo largo de los tramos (no tapa el hueco de la puerta)
  for (const s of [-1, 1]) {
    const largo = TRAMOS_POR_LADO * ANCHO_TRAMO;
    const x = s * (ANCHO_CENTRO / 2 + largo / 2);
    geoPiedra.push(cajaCantera(largo, 0.75, 0.32, x, 0.375, Z_MURO + 0.16));
  }

  // Remate: cornisa y losa de cubierta detras para que nunca se vea el canto ni el vacio
  geoPiedra.push(
    cajaCantera(ANCHO_TOTAL + 0.6, 0.62, 1.5, 0, ALTO_MURO + 0.21, Z_MURO - 0.15),
    cajaCantera(ANCHO_TOTAL + 0.6, 0.4, 6.5, 0, ALTO_MURO + 0.72, Z_MURO - 3.4),
  );

  // Manchas de color muy tenues en el suelo bajo cada vitral visible (sin luces nuevas)
  const manchas: Array<[number, number, number, number, [number, number, number]]> = [
    [0, -19.0, 3.4, 2.6, [0.82, 0.46, 0.95]],
  ];
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const x = s * (ANCHO_CENTRO / 2 + ANCHO_TRAMO * (k + 0.5));
      const col: [number, number, number] = k % 2 ? [1.0, 0.66, 0.4] : [1.0, 0.52, 0.74];
      manchas.push([x, -18.4, 2.4, 3.4, col]);
    }
  }
  for (const [x, z, w, d, col] of manchas) {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    g.translate(x, 0.06, z);
    const c = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < g.attributes.position.count; i++) {
      c[i * 3] = col[0]; c[i * 3 + 1] = col[1]; c[i * 3 + 2] = col[2];
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    geoManchas.push(g);
  }

  const matTramo = new THREE.MeshStandardMaterial({
    roughness: 0.86,
    metalness: 0.08,
    emissiveIntensity: 0,
    color: 0x343b45,
  });
  const matCentro = new THREE.MeshStandardMaterial({
    roughness: 0.86,
    metalness: 0.08,
    alphaTest: 0.05,
    emissiveIntensity: 0,
    color: 0x343b45,
  });
  const matPiedra = (o.esc.mats.cantera as THREE.MeshStandardMaterial).clone();
  matPiedra.userData = {};
  matPiedra.color.setRGB(0.5, 0.58, 0.7);
  matPiedra.roughness = 0.88;
  const matMancha = new THREE.MeshBasicMaterial({
    map: manchaTextura(),
    vertexColors: true,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });

  let liberada = false;
  const alLiberar = (): void => {
    liberada = true;
    matTramo.removeEventListener('dispose', alLiberar);
  };
  matTramo.addEventListener('dispose', alLiberar);

  const raiz = new THREE.Group();
  raiz.name = 'fachada_catedral';

  const mallaTramos = new THREE.Mesh(mergeGeometries(geoTramos)!, matTramo);
  mallaTramos.name = 'fachada_tramos';
  mallaTramos.castShadow = true;
  mallaTramos.receiveShadow = true;
  mallaTramos.userData.own = true;

  const mallaCentro = new THREE.Mesh(geoCentro, matCentro);
  mallaCentro.name = 'fachada_centro';
  mallaCentro.castShadow = true;
  mallaCentro.receiveShadow = true;
  mallaCentro.userData.own = true;

  const mallaPiedra = new THREE.Mesh(mergeGeometries(geoPiedra)!, matPiedra);
  mallaPiedra.name = 'fachada_piedra';
  mallaPiedra.castShadow = true;
  mallaPiedra.receiveShadow = true;
  mallaPiedra.userData.own = true;

  const mallaManchas = new THREE.Mesh(mergeGeometries(geoManchas)!, matMancha);
  mallaManchas.name = 'fachada_manchas';
  mallaManchas.renderOrder = 1;
  mallaManchas.userData.own = true;

  raiz.add(mallaTramos, mallaCentro, mallaPiedra, mallaManchas);
  group.add(raiz);

  let texturasListas = false;
  const estadoFachada = {
    anchoMin: -ANCHO_TOTAL / 2,
    anchoMax: ANCHO_TOTAL / 2,
    alto: ALTO_MURO,
    z: Z_MURO,
    tramos: TRAMOS_POR_LADO * 2,
    contrafuertes: ejes.length,
    manchas: manchas.length,
    pulsoLuz: 0,
  };
  const ponTono = (): void => {
    const h = progress.worldTimeHours ?? 12;
    let dia = 1;
    if (h >= 20 || h < 5) dia = 0;
    else if (h < 7.5) dia = (h - 5) / 2.5;
    else if (h < 17.5) dia = 1;
    else dia = 1 - (h - 17.5) / 2.5;
    const noche = 1 - dia;
    const pulso = Math.max(0, Math.min(1, estadoFachada.pulsoLuz));
    const em = texturasListas ? 0.75 + noche * 0.9 + pulso * 1.15 : 0;
    matTramo.emissiveIntensity = em;
    matCentro.emissiveIntensity = em;
    // de dia la piedra tiene que leerse gris azulada, como en el dibujo aprobado: el sol no da de frente en este muro
    if (texturasListas) {
      const k = 1 + pulso * 0.22;
      for (const m of [matTramo, matCentro]) {
        m.color.setRGB((1.5 + dia * 1.7) * k, (1.52 + dia * 1.72) * k, (1.56 + dia * 1.76) * k);
      }
    }
    matMancha.opacity = Math.min(0.42, 0.1 + noche * 0.08 + pulso * 0.24);
  };
  const aplicar = (t: TexFachada): void => {
    if (liberada) return;
    matTramo.map = t.tramo;
    matTramo.emissiveMap = t.tramoLuz;
    matTramo.emissive = new THREE.Color(0xffffff);
    matCentro.map = t.centro;
    matCentro.emissiveMap = t.centroLuz;
    matCentro.emissive = new THREE.Color(0xffffff);
    matTramo.needsUpdate = true;
    matCentro.needsUpdate = true;
    texturasListas = true;
    ponTono();
  };
  if (cacheTex) aplicar(cacheTex);
  else {
    void cargaFachada().then(aplicar).catch(() => {});
  }
  ponTono();

  raiz.userData.fachada = estadoFachada;

  // Choque: los lados del muro bloquean; el portal de Alto Sello sigue siendo la unica salida
  for (let x = -22.6; x <= 22.6; x += 0.5) {
    o.colliders.push({ x, z: -20.55, r: 0.35, id: 'fachada_catedral' });
  }

  o.animatedObjects.push({
    mesh: raiz,
    baseY: 0,
    phase: 0,
    quiet: true,
    update: ponTono,
  });
}

// Precarga temprana: cuando el jugador llega a Vega las texturas compartidas ya estan listas
void cargaFachada().catch(() => {});
