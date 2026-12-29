import * as THREE from 'three';
import { rutaAsset } from '../../systems/rutas';
import { evaluateGateUnlocked } from '../mapData';
import { warningTexture } from '../scenery';
import type { Obra } from './comun';

/**
 * Puerta del emblema de la subida norte de Vega de Cuarzo.
 *
 * Los tres huecos dependen de las marcas puesta_* (puesta_bosque, puesta_minas, puesta_cumbres),
 * es decir, las llaves ya colocadas en la puerta (mientras que llave_* marca las que Sela gano).
 * La escena de colocacion (src/juego/puertaAltoSello.ts) anima cada cristal desde la mano de Sela
 * hasta su hueco, enciende las runas de ese lado y, con la tercera, funde el ojo de abajo arriba
 * y separa las hojas. La subida a Alto Sello depende de evaluateGateUnlocked('gate.alto_sello_ascent').
 */

export interface Hueco {
  id: 'puesta_bosque' | 'puesta_minas' | 'puesta_cumbres';
  llave: 'llave_bosque' | 'llave_minas' | 'llave_cumbres';
  color: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Coordenadas en la imagen de 1024 x 1024 */
export const HUECOS: readonly Hueco[] = [
  { id: 'puesta_bosque', llave: 'llave_bosque', color: 0xffb648, x: 430, y: 20, w: 164, h: 310 }, // arriba, ambar
  { id: 'puesta_minas', llave: 'llave_minas', color: 0xb572f0, x: 30, y: 730, w: 250, h: 190 }, // abajo izquierda, violeta
  { id: 'puesta_cumbres', llave: 'llave_cumbres', color: 0x72e8ff, x: 744, y: 730, w: 250, h: 190 }, // abajo derecha, celeste
];

export const LADO = 1024;
const BORDE_SUAVE = 18;
export const ANCHO = 6.4;
export const ALTO = 6.4;
export const Z_PUERTA = -20.9;
export const SEPARACION_MAX = 1.2;
export const SEPARACION_SEG = 2;
const COLOR_UMBRAL = 0xffc682; // el ambar del sol de la Vega, ya usado en la zona
const MASCARA_TODAS = (1 << HUECOS.length) - 1;

/** Centro del hueco en coordenadas de mundo (cuando las hojas estan cerradas) */
export function posMundoHueco(h: Hueco): { x: number; y: number; z: number } {
  const cx = h.x + h.w / 2;
  const cy = h.y + h.h / 2;
  return {
    x: (cx / LADO - 0.5) * ANCHO,
    y: (1 - cy / LADO) * ALTO,
    z: Z_PUERTA + 0.08,
  };
}

let imagenes: { cerrada: HTMLImageElement; abierta: HTMLImageElement } | null = null;
let cargaImagenes: Promise<{ cerrada: HTMLImageElement; abierta: HTMLImageElement }> | null = null;
const recortesCache = new Map<string, THREE.CanvasTexture>();

function leeImagen(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, mal) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => ok(im);
    im.onerror = () => mal(new Error(`No se pudo cargar ${src}`));
    im.src = src;
  });
}

export function cargaEmblema(): Promise<{ cerrada: HTMLImageElement; abierta: HTMLImageElement }> {
  if (imagenes) return Promise.resolve(imagenes);
  if (!cargaImagenes) {
    cargaImagenes = Promise.all([
      leeImagen(rutaAsset('assets/world/puerta_emblema_cerrada.webp')),
      leeImagen(rutaAsset('assets/world/puerta_emblema_abierta.webp')),
    ]).then(([cerrada, abierta]) => (imagenes = { cerrada, abierta }));
    cargaImagenes.catch(() => { cargaImagenes = null; });
  }
  return cargaImagenes;
}

const suave = (t: number): number => t * t * (3 - 2 * t);

/** Pega un hueco de la imagen abierta sobre el lienzo con un borde suave hacia el color cerrado */
function pintaHueco(
  ctx: CanvasRenderingContext2D,
  abierta: HTMLImageElement,
  r: Hueco,
  tmp: HTMLCanvasElement
): void {
  tmp.width = r.w;
  tmp.height = r.h;
  const tc = tmp.getContext('2d')!;
  tc.clearRect(0, 0, r.w, r.h);
  tc.drawImage(abierta, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  const datos = tc.getImageData(0, 0, r.w, r.h);
  const d = datos.data;
  for (let y = 0; y < r.h; y++) {
    const fy = suave(Math.min(1, Math.min(y, r.h - 1 - y) / BORDE_SUAVE));
    for (let x = 0; x < r.w; x++) {
      const fx = suave(Math.min(1, Math.min(x, r.w - 1 - x) / BORDE_SUAVE));
      const i = (y * r.w + x) * 4 + 3;
      d[i] = Math.round(d[i] * Math.min(fx, fy));
    }
  }
  tc.putImageData(datos, 0, 0);
  ctx.drawImage(tmp, r.x, r.y);
}

/** Recorte con borde suave del cristal desde puerta_emblema_abierta.webp (cacheado y compartido). */
export function creaRecorteHueco(h: Hueco): THREE.CanvasTexture | null {
  const previa = recortesCache.get(h.id);
  if (previa) return previa;
  if (!imagenes) return null;
  const cv = document.createElement('canvas');
  cv.width = h.w;
  cv.height = h.h;
  const tc = cv.getContext('2d')!;
  tc.drawImage(imagenes.abierta, h.x, h.y, h.w, h.h, 0, 0, h.w, h.h);
  const datos = tc.getImageData(0, 0, h.w, h.h);
  const d = datos.data;
  const borde = 16;
  for (let y = 0; y < h.h; y++) {
    const fy = suave(Math.min(1, Math.min(y, h.h - 1 - y) / borde));
    for (let x = 0; x < h.w; x++) {
      const fx = suave(Math.min(1, Math.min(x, h.w - 1 - x) / borde));
      const i = (y * h.w + x) * 4 + 3;
      d[i] = Math.round(d[i] * Math.min(fx, fy));
    }
  }
  tc.putImageData(datos, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.userData.shared = true;
  recortesCache.set(h.id, tex);
  return tex;
}

export interface EstadoPuertaEmblema {
  listo: boolean;
  composiciones: number;
  huecos: number;
  separacion: number;
  abierta: boolean;
  ojo: number;
  enEscena: boolean;
  hojasBloqueadas: boolean;
  mascaraOverride: number | null;
  runas: [number, number, number];
  fijaSeparacion: (v: number) => void;
  repinta: () => void;
  limpiaEscena: () => void;
}

export function puertaEmblema(o: Obra): void {
  const { group, progress, animatedObjects } = o;

  // Lienzo unico de 1024 x 1024 con las dos imagenes ya recortadas y alineadas
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LADO;
  const ctx = canvas.getContext('2d')!;
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 4;
  textura.minFilter = THREE.LinearMipmapLinearFilter;
  textura.magFilter = THREE.LinearFilter;
  const material = new THREE.MeshStandardMaterial({
    map: textura,
    // el dibujo ya trae su luz: con la del atardecer sola quedaba casi negro
    emissive: 0xffffff,
    emissiveMap: textura,
    emissiveIntensity: 0.6,
    transparent: true,
    alphaTest: 0.02,
    roughness: 0.86,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  let liberada = false;
  const alLiberar = (): void => {
    liberada = true;
    material.removeEventListener('dispose', alLiberar);
  };
  material.addEventListener('dispose', alLiberar);

  const raiz = new THREE.Group();
  raiz.name = 'puerta_emblema';
  raiz.position.set(0, 0, Z_PUERTA);

  const crearHoja = (izquierda: boolean): THREE.Mesh => {
    const geo = new THREE.PlaneGeometry(ANCHO / 2, ALTO, 1, 1);
    geo.translate(0, ALTO / 2, 0);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      uv.setX(i, izquierda ? u * 0.5 : 0.5 + u * 0.5);
    }
    uv.needsUpdate = true;
    const malla = new THREE.Mesh(geo, material);
    malla.name = izquierda ? 'puerta_emblema_hoja_izq' : 'puerta_emblema_hoja_der';
    malla.userData.own = true;
    return malla;
  };
  const hojaIzq = crearHoja(true);
  const hojaDer = crearHoja(false);
  hojaIzq.position.set(-ANCHO / 4, 0, 0);
  hojaDer.position.set(ANCHO / 4, 0, 0);
  raiz.add(hojaIzq, hojaDer);

  // Luz tenue en el umbral solo cuando estan las tres marcas (el emblema entero esta abierto)
  const luz = new THREE.Mesh(
    new THREE.CircleGeometry(2.15, 40),
    new THREE.MeshBasicMaterial({
      map: warningTexture(),
      color: COLOR_UMBRAL,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  luz.name = 'puerta_emblema_luz';
  luz.rotation.x = -Math.PI / 2;
  luz.position.set(0, 0.05, 0.75);
  luz.userData.own = true;
  raiz.add(luz);

  // Runas discretas por lado (pre-creadas, aditivas, transparentes, sin compilar materiales luego)
  const texAviso = warningTexture();
  const runaMats: THREE.MeshBasicMaterial[] = [];
  const runaMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < HUECOS.length; i++) {
    const h = HUECOS[i];
    const p = posMundoHueco(h);
    const mat = new THREE.MeshBasicMaterial({
      map: texAviso,
      color: h.color,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const sz = i === 0 ? 1.85 : 1.75;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), mat);
    mesh.name = `puerta_emblema_runa_${i}`;
    mesh.position.set(p.x, p.y, 0.11);
    mesh.renderOrder = 3;
    mesh.visible = false;
    mesh.userData.own = true;
    runaMats.push(mat);
    runaMeshes.push(mesh);
    raiz.add(mesh);
  }

  group.add(raiz);

  const tmp = document.createElement('canvas');
  const tmpOjo = document.createElement('canvas');
  tmpOjo.width = tmpOjo.height = LADO;
  const ctxOjo = tmpOjo.getContext('2d')!;

  const marcadas = (): number => {
    let m = 0;
    const marcas = progress.marcas ?? [];
    for (let i = 0; i < HUECOS.length; i++) if (marcas.includes(HUECOS[i].id)) m |= 1 << i;
    return m;
  };

  let mascara = marcadas();
  let pintada = -1;
  let ojoPintado = -1;
  let hayImagenes = Boolean(imagenes);

  let separacion = evaluateGateUnlocked('gate.alto_sello_ascent', progress) ? SEPARACION_MAX : 0;
  const colocaHojas = (): void => {
    hojaIzq.position.x = -ANCHO / 4 - separacion;
    hojaDer.position.x = ANCHO / 4 + separacion;
    // Las runas siguen su lado cuando las hojas se separan
    runaMeshes[0].position.x = 0;
    runaMeshes[1].position.x = posMundoHueco(HUECOS[1]).x - separacion;
    runaMeshes[2].position.x = posMundoHueco(HUECOS[2]).x + separacion;
    estado.separacion = separacion;
  };

  const pintar = (m: number, ojo: number): void => {
    if (liberada || !imagenes) return;
    if (m === pintada && Math.abs(ojo - ojoPintado) < 0.002) return;
    ctx.clearRect(0, 0, LADO, LADO);
    if (m === MASCARA_TODAS && ojo >= 0.998) {
      ctx.drawImage(imagenes.abierta, 0, 0, LADO, LADO);
    } else {
      // Base cerrada con los huecos que ya estan encajados
      ctx.drawImage(imagenes.cerrada, 0, 0, LADO, LADO);
      for (let i = 0; i < HUECOS.length; i++) {
        if (m & (1 << i)) pintaHueco(ctx, imagenes.abierta, HUECOS[i], tmp);
      }
      // Fundido del ojo de abajo arriba (suave, con franja difusa)
      if (m === MASCARA_TODAS && ojo > 0.002) {
        const borde = 120;
        const yCorte = LADO + borde - ojo * (LADO + borde * 2);
        ctxOjo.globalCompositeOperation = 'source-over';
        ctxOjo.clearRect(0, 0, LADO, LADO);
        ctxOjo.drawImage(imagenes.abierta, 0, 0, LADO, LADO);
        ctxOjo.globalCompositeOperation = 'destination-in';
        const grd = ctxOjo.createLinearGradient(0, yCorte - borde, 0, yCorte + borde);
        grd.addColorStop(0, 'rgba(0,0,0,0)');
        grd.addColorStop(1, 'rgba(0,0,0,1)');
        ctxOjo.fillStyle = grd;
        ctxOjo.fillRect(0, 0, LADO, LADO);
        ctxOjo.globalCompositeOperation = 'source-over';
        ctx.drawImage(tmpOjo, 0, 0);
      }
    }
    textura.needsUpdate = true;
    pintada = m;
    ojoPintado = ojo;
    estado.composiciones++;
  };

  const aplicaRunas = (): void => {
    for (let i = 0; i < HUECOS.length; i++) {
      const r = Math.max(0, Math.min(1, estado.runas[i]));
      runaMats[i].opacity = r * 0.34;
      runaMeshes[i].visible = r > 0.01;
    }
  };

  const runasInit: [number, number, number] = [
    mascara & 1 ? 0.55 : 0,
    mascara & 2 ? 0.55 : 0,
    mascara & 4 ? 0.55 : 0,
  ];
  const ojoInit = mascara === MASCARA_TODAS ? 1 : 0;

  const estado: EstadoPuertaEmblema = {
    listo: hayImagenes,
    composiciones: 0,
    huecos: mascara,
    separacion,
    abierta: evaluateGateUnlocked('gate.alto_sello_ascent', progress),
    ojo: ojoInit,
    enEscena: false,
    hojasBloqueadas: false,
    mascaraOverride: null,
    runas: runasInit,
    fijaSeparacion(v: number) {
      separacion = Math.max(0, Math.min(SEPARACION_MAX, v));
      colocaHojas();
    },
    repinta() {
      const m = estado.mascaraOverride ?? marcadas();
      mascara = m;
      estado.huecos = m;
      luz.visible = m === MASCARA_TODAS && estado.ojo > 0.25;
      if (hayImagenes) pintar(m, estado.ojo);
      aplicaRunas();
    },
    limpiaEscena() {
      estado.enEscena = false;
      estado.hojasBloqueadas = false;
      estado.mascaraOverride = null;
      const m = marcadas();
      mascara = m;
      estado.huecos = m;
      estado.ojo = m === MASCARA_TODAS ? 1 : 0;
      for (let i = 0; i < HUECOS.length; i++) estado.runas[i] = m & (1 << i) ? 0.55 : 0;
      luz.visible = m === MASCARA_TODAS;
      if (hayImagenes) pintar(m, estado.ojo);
      aplicaRunas();
    },
  };
  raiz.userData.emblema = estado;

  luz.visible = mascara === MASCARA_TODAS;
  aplicaRunas();
  colocaHojas();

  if (hayImagenes) pintar(mascara, estado.ojo);
  else {
    void cargaEmblema()
      .then(() => {
        if (liberada) return;
        hayImagenes = true;
        estado.listo = true;
        pintar(estado.mascaraOverride ?? marcadas(), estado.ojo);
      })
      .catch(() => {
        /* sin imagenes la puerta queda transparente; la zona sigue funcionando igual */
      });
  }

  const actualizar = (dt: number): void => {
    const mReal = marcadas();
    const m = estado.mascaraOverride ?? mReal;
    if (!estado.enEscena) {
      estado.ojo = mReal === MASCARA_TODAS ? 1 : 0;
      for (let i = 0; i < HUECOS.length; i++) {
        const meta = mReal & (1 << i) ? 0.55 : 0;
        estado.runas[i] += (meta - estado.runas[i]) * Math.min(1, dt * 6);
      }
    }
    if (m !== mascara || Math.abs(estado.ojo - ojoPintado) >= 0.002) {
      mascara = m;
      estado.huecos = m;
      luz.visible = m === MASCARA_TODAS && estado.ojo > 0.25;
      if (hayImagenes) pintar(m, estado.ojo);
    }
    aplicaRunas();

    const permitida = evaluateGateUnlocked('gate.alto_sello_ascent', progress);
    estado.abierta = permitida;
    if (!estado.hojasBloqueadas) {
      if (permitida) {
        if (separacion < SEPARACION_MAX) {
          separacion = Math.min(SEPARACION_MAX, separacion + dt * (SEPARACION_MAX / SEPARACION_SEG));
          colocaHojas();
        }
      } else if (separacion !== 0) {
        separacion = 0;
        colocaHojas();
      }
    }
  };

  // El grupo va en animatedObjects para que zones.ts no congele sus matrices; quiet evita el balanceo normal
  animatedObjects.push({ mesh: raiz, baseY: 0, phase: 0, quiet: true, update: actualizar });
}
