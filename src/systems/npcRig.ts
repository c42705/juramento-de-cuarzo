import * as THREE from 'three';
import { CORTES_NPC, type CorteNpc } from '../data/npcPatrulla';

/** Tamaño de celda de los sprites de NPC (256x256) */
export const NPC_TAM = 256;

/**
 * Cinco poses fijas (0 = quieto original, 1..4 = ciclo de caminata):
 * [zancada (-1..1), reboteY (px), vaivenCuerpoX (px), inclinacionCabezaX (px)]
 */
export const NPC_POSES: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 0, 0, 0],       // 0: quieto (imagen original intacta)
  [1, 2, -1, -2],     // 1: paso izquierdo (contacto, baja cuerpo)
  [0.2, -2, 0, 0],    // 2: cruce A (rebote arriba)
  [-1, 2, 1, 2],      // 3: paso derecho (contacto, baja cuerpo)
  [-0.2, -2, 0, 0],   // 4: cruce B (rebote arriba)
];

/** Caché de tiras de 5 cuadros por ruta de sprite para hornear una sola vez */
const tirasCache = new Map<string, HTMLCanvasElement>();

/** Compone una pose concreta (0..4) en (ox, 0) de `dst` a partir de la imagen original de 256x256. */
export function dibujaPoseNpc(
  dst: CanvasRenderingContext2D,
  img: CanvasImageSource,
  corte: CorteNpc,
  poseIdx: number,
  ox = 0
): void {
  dst.imageSmoothingEnabled = false;
  if (poseIdx === 0) {
    dst.drawImage(img, 0, 0, NPC_TAM, NPC_TAM, ox, 0, NPC_TAM, NPC_TAM);
    return;
  }
  const [zancada, reboteY, vaivenX, inclinaX] = NPC_POSES[poseIdx] ?? NPC_POSES[0];
  const {
    cinturaY, bajoRopaY, piernaY, cortePiernasX,
    ropaX0, ropaX1, piernaX0, piernaX1, ropaPartida,
    brazoFijo, objeto, objetoRigido, objetoManoY, objetoVaiven,
    pasoX, alzaY, atrasX, atrasY, faldaX,
  } = corte;
  const [ox0, oy0, ox1, oy1] = objeto;

  const copia = (x0: number, y0: number, x1: number, y1: number, dx: number, dy: number): void => {
    const w = x1 - x0;
    const h = y1 - y0;
    if (w <= 0 || h <= 0) return;
    dst.drawImage(img, x0, y0, w, h, ox + Math.round(x0 + dx), Math.round(y0 + dy), w, h);
  };

  // 1. Piernas / botas (detrás de la ropa inferior, con solape superior para no abrir grietas)
  const a = Math.abs(zancada);
  let izqDx = 0, izqDy = 0, derDx = 0, derDy = 0;
  if (zancada >= 0) {
    izqDx = -pasoX * a;
    izqDy = -alzaY * a + (a < 0.5 ? 1 : 0);
    derDx = atrasX * a;
    derDy = atrasY * a;
    copia(cortePiernasX, piernaY, piernaX1, 250, derDx, derDy);
    copia(piernaX0, piernaY, cortePiernasX, 250, izqDx, izqDy);
  } else {
    derDx = pasoX * a;
    derDy = -alzaY * a + (a < 0.5 ? 1 : 0);
    izqDx = -atrasX * a;
    izqDy = atrasY * a;
    copia(piernaX0, piernaY, cortePiernasX, 250, izqDx, izqDy);
    copia(cortePiernasX, piernaY, piernaX1, 250, derDx, derDy);
  }

  // 2. Falda / túnica / mandil / abrigo (cizalladura horizontal por bandas de 2 px, mismo reboteY)
  const altoFalda = Math.max(1, bajoRopaY - cinturaY);
  for (let y = cinturaY; y <= bajoRopaY; y += 2) {
    const t = Math.min(1, (y - cinturaY) / altoFalda);
    const y2 = Math.min(bajoRopaY + 1, y + 2);
    const rx1 = brazoFijo && y < brazoFijo[3] ? Math.min(ropaX1, brazoFijo[0]) : ropaX1;
    if (ropaPartida) {
      copia(ropaX0, y, cortePiernasX, y2, vaivenX + t * izqDx * 0.55, reboteY);
      copia(cortePiernasX, y, rx1, y2, vaivenX + t * derDx * 0.55, reboteY);
    } else {
      copia(ropaX0, y, rx1, y2, vaivenX + t * (-zancada * faldaX), reboteY);
    }
  }

  // 3. Torso y cabeza (32..cinturaY+1) con balanceo sutil y rebote vertical
  const techoY = 32;
  const altoTorso = Math.max(1, cinturaY - techoY);
  for (let y = techoY; y <= cinturaY; y += 4) {
    const t = Math.max(0, (cinturaY - y) / altoTorso);
    const y2 = Math.min(cinturaY + 1, y + 4);
    const udx = vaivenX + t * inclinaX;
    if (y2 > oy0 && y < oy1) {
      if (ox0 > 128) copia(0, y, ox0, y2, udx, reboteY);
      else copia(ox1, y, NPC_TAM, y2, udx, reboteY);
    } else {
      copia(0, y, NPC_TAM, y2, udx, reboteY);
    }
  }

  // 4. Brazo/mano que cae por debajo de la cintura (ej. mano derecha del clérigo)
  if (brazoFijo) {
    copia(brazoFijo[0], brazoFijo[1], brazoFijo[2], brazoFijo[3], vaivenX - zancada * 1.2, reboteY);
  }

  // 5. Accesorio en mano: bastón/llave rígido alineado con la muñeca, o farol con péndulo
  if (objetoRigido) {
    const tMano = Math.max(0, Math.min(1, (cinturaY - objetoManoY) / altoTorso));
    const pdx = vaivenX + tMano * inclinaX;
    copia(ox0, oy0, ox1, oy1, pdx, reboteY);
  } else {
    const altoObj = Math.max(1, oy1 - objetoManoY);
    for (let y = oy0; y < oy1; y += 2) {
      const y2 = Math.min(oy1, y + 2);
      const t = Math.max(0, (y - objetoManoY) / altoObj);
      copia(ox0, y, ox1, y2, vaivenX + t * zancada * objetoVaiven, reboteY);
    }
  }
}

function obtenTira(spritePath: string, img: CanvasImageSource, corte: CorteNpc): HTMLCanvasElement {
  let tira = tirasCache.get(spritePath);
  if (tira) return tira;
  tira = document.createElement('canvas');
  tira.width = NPC_TAM * NPC_POSES.length;
  tira.height = NPC_TAM;
  const ctx = tira.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < NPC_POSES.length; i++) {
    dibujaPoseNpc(ctx, img, corte, i, i * NPC_TAM);
  }
  tirasCache.set(spritePath, tira);
  return tira;
}

/**
 * Lienzo 256x256 por NPC con textura de píxel nítido.
 * Solo redibuja cuando cambia el cuadro fijo (0..4) o el volteo horizontal.
 */
export class NpcRig {
  readonly canvas = document.createElement('canvas');
  readonly texture: THREE.CanvasTexture;
  readonly corte: CorteNpc;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly tira: HTMLCanvasElement;
  private claveDibujada = '';

  constructor(spritePath: string, sourceTex: THREE.Texture) {
    this.corte = CORTES_NPC[spritePath] ?? CORTES_NPC['assets/sprites/npc_mercader.png'];
    this.canvas.width = NPC_TAM;
    this.canvas.height = NPC_TAM;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    const img = sourceTex.image as CanvasImageSource;
    this.tira = obtenTira(spritePath, img, this.corte);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.ponPose(0, this.corte.miraBase);
  }

  /** Selecciona una de las 5 poses fijas y voltea horizontalmente alrededor del centro del torso si mira al lado contrario. */
  ponPose(poseIdx: number, miraX: -1 | 1): void {
    const flip = miraX !== this.corte.miraBase;
    const clave = `${poseIdx}:${flip ? 1 : 0}`;
    if (clave === this.claveDibujada) return;
    this.claveDibujada = clave;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, NPC_TAM, NPC_TAM);
    ctx.save();
    if (flip) {
      // Reflejo en torno a corte.cx para que el torso no salte al girar
      ctx.translate(2 * this.corte.cx, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(this.tira, poseIdx * NPC_TAM, 0, NPC_TAM, NPC_TAM, 0, 0, NPC_TAM, NPC_TAM);
    ctx.restore();
    this.texture.needsUpdate = true;
  }

  /** Devuelve la tira pre-horneada de las 5 poses (útil para generar láminas de inspección). */
  get stripCanvas(): HTMLCanvasElement {
    return this.tira;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
