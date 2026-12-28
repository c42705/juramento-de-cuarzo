import * as THREE from 'three';
import { rutaAsset } from '../../systems/rutas';
import { evaluateGateUnlocked } from '../mapData';
import { warningTexture } from '../scenery';
import type { Obra } from './comun';

/**
 * Puerta del emblema de la subida norte de Vega de Cuarzo.
 *
 * IMPORTANTE: las tres marcas (llave_bosque, llave_minas, llave_cumbres) todavia NO se pueden
 * conseguir en la partida. Este modulo es SOLO DIBUJO: no toca contenido, no crea objetos ni
 * condiciones, no cambia portales y no anade textos, sonidos ni colores al juego. La subida a
 * Alto Sello sigue dependiendo EXACTAMENTE de evaluateGateUnlocked('gate.alto_sello_ascent', ...),
 * igual que hoy; las tres marcas solo cambian la textura del emblema y la luz del umbral.
 */

interface Hueco {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Coordenadas en la imagen de 1024 x 1024 */
const HUECOS: Hueco[] = [
  { id: 'llave_bosque', x: 430, y: 20, w: 164, h: 310 }, // arriba, ambar
  { id: 'llave_minas', x: 30, y: 730, w: 250, h: 190 }, // abajo izquierda, violeta
  { id: 'llave_cumbres', x: 744, y: 730, w: 250, h: 190 }, // abajo derecha, celeste
];

const LADO = 1024;
const BORDE_SUAVE = 18;
const ANCHO = 6.4;
const ALTO = 6.4;
const Z_PUERTA = -20.9;
const SEPARACION_MAX = 1.2;
const SEPARACION_SEG = 2;
const COLOR_UMBRAL = 0xffc682; // el ambar del sol de la Vega, ya usado en la zona

let imagenes: { cerrada: HTMLImageElement; abierta: HTMLImageElement } | null = null;
let cargaImagenes: Promise<{ cerrada: HTMLImageElement; abierta: HTMLImageElement }> | null = null;

function leeImagen(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, mal) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => ok(im);
    im.onerror = () => mal(new Error(`No se pudo cargar ${src}`));
    im.src = src;
  });
}

function cargaEmblema(): Promise<{ cerrada: HTMLImageElement; abierta: HTMLImageElement }> {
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

export function puertaEmblema(o: Obra): void {
  const { group, progress, animatedObjects, deco } = o;

  // Marco de piedra: dos pilares de sillares y dintel, con las piezas y texturas que ya tiene el mundo
  const Z_MARCO = -20.45;
  for (const s of [-1, 1]) {
    const x = s * 3.74;
    deco.bloque('cantera', 1.44, 0.34, 1.44, x, 0.17, Z_MARCO);
    for (let i = 0; i < 8; i++) {
      const w = 1.06 - (i % 2) * 0.05;
      deco.bloque('muro', w, 0.735, w, x, 0.34 + 0.735 * (i + 0.5), Z_MARCO, 0, (i % 2 ? 1 : -1) * 0.012 * s);
    }
    deco.bloque('cantera', 1.32, 0.22, 1.32, x, 6.33, Z_MARCO);
    deco.sombra(x, Z_MARCO + 0.55, 0.9);
  }
  // el dintel va a ras de la puerta: mas adelante taparia el hueco de arriba, porque la camara mira desde lo alto
  deco.bloque('muro', 9.2, 0.62, 0.7, 0, 6.75, Z_PUERTA - 0.2);
  deco.bloque('cantera', 9.6, 0.18, 0.84, 0, 7.15, Z_PUERTA - 0.2);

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

  group.add(raiz);

  const estado = {
    listo: false,
    composiciones: 0,
    huecos: 0,
    separacion: 0,
    abierta: false,
  };
  raiz.userData.emblema = estado;

  const tmp = document.createElement('canvas');
  const marcadas = (): number => {
    let m = 0;
    const marcas = progress.marcas ?? [];
    for (let i = 0; i < HUECOS.length; i++) if (marcas.includes(HUECOS[i].id)) m |= 1 << i;
    return m;
  };

  let mascara = marcadas();
  let pintada = -1;
  let hayImagenes = Boolean(imagenes);
  if (hayImagenes) estado.listo = true;

  const pintar = (m: number): void => {
    if (!imagenes || m === pintada) return;
    ctx.clearRect(0, 0, LADO, LADO);
    if (m === (1 << HUECOS.length) - 1) {
      ctx.drawImage(imagenes.abierta, 0, 0, LADO, LADO);
    } else {
      ctx.drawImage(imagenes.cerrada, 0, 0, LADO, LADO);
      for (let i = 0; i < HUECOS.length; i++) if (m & (1 << i)) pintaHueco(ctx, imagenes.abierta, HUECOS[i], tmp);
    }
    textura.needsUpdate = true;
    pintada = m;
    estado.composiciones++;
  };

  estado.huecos = mascara;
  luz.visible = mascara === (1 << HUECOS.length) - 1;
  if (hayImagenes) pintar(mascara);
  else {
    void cargaEmblema()
      .then(() => {
        hayImagenes = true;
        estado.listo = true;
        pintar(mascara);
      })
      .catch(() => {
        /* sin imagenes la puerta queda transparente; la zona sigue funcionando igual */
      });
  }

  let separacion = evaluateGateUnlocked('gate.alto_sello_ascent', progress) ? SEPARACION_MAX : 0;
  estado.abierta = evaluateGateUnlocked('gate.alto_sello_ascent', progress);
  const colocaHojas = (): void => {
    hojaIzq.position.x = -ANCHO / 4 - separacion;
    hojaDer.position.x = ANCHO / 4 + separacion;
    estado.separacion = separacion;
  };
  colocaHojas();

  const actualizar = (dt: number): void => {
    const m = marcadas();
    if (m !== mascara) {
      mascara = m;
      estado.huecos = m;
      luz.visible = m === (1 << HUECOS.length) - 1;
      if (hayImagenes) pintar(m);
    }
    const permitida = evaluateGateUnlocked('gate.alto_sello_ascent', progress);
    estado.abierta = permitida;
    if (permitida) {
      if (separacion < SEPARACION_MAX) {
        separacion = Math.min(SEPARACION_MAX, separacion + dt * (SEPARACION_MAX / SEPARACION_SEG));
        colocaHojas();
      }
    } else if (separacion !== 0) {
      separacion = 0;
      colocaHojas();
    }
  };

  // El grupo va en animatedObjects para que zones.ts no congele sus matrices; quiet evita el balanceo normal
  animatedObjects.push({ mesh: raiz, baseY: 0, phase: 0, quiet: true, update: actualizar });
}
