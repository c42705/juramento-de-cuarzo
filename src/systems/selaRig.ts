import * as THREE from 'three';
import { SELA_ANIMS, SELA_CELDA, SELA_LARGO, SELA_PUNTOS, SELA_RECT } from '../data/selaAnim';
import type { ArmorId, WeaponId } from '../types';
import { rutaAsset } from './rutas';

/** Lienzo de Sela: el pie cae en (CX, 168). Mas ancho que la celda para poder reflejar sin recortar. */
export const RIG_W = 304;
export const RIG_H = SELA_CELDA.h;
const CX = RIG_W / 2;
export const RIG_M_POR_PX = 0.0174;
export const RIG_PAD = (SELA_CELDA.h - SELA_CELDA.oy) / SELA_CELDA.h;
/** Metros que avanza Sela por ciclo de paso, medidos en los dibujos (dos pasos): 26 px por apoyo */
export const SELA_ZANCADA_CAMINAR = 0.905;
/** Correr: 2,35 m por ciclo, el ritmo aprobado por el usuario (el dibujo mide 1,148 m; igualarlo duplica la cadencia) */
export const SELA_ZANCADA_CORRER = 2.35;
/** Desplazamiento (px) para que el centro de los pies y la linea de suelo coincidan con (ox, oy) en cada animacion */
const SELA_ANCLA: Record<string, [number, number]> = {"idle":[0,0],"run":[-5,2],"walk":[-5,2],"atk1":[-2,0],"atk2":[-6,1],"atk3":[-2,0],"heavy":[-2,0],"dash":[-2,2],"hurt":[4,0],"cast":[0,0],"reves":[-3,1],"alza":[-5,3],"rafaga":[-4,1],"molinete":[2,0],"martillo":[-2,0],"clavar":[-2,0],"arte":[-1,0],"caida":[2,0],"caidaAtras":[10,0],"idleS":[0,0],"walkS":[0,1],"runS":[-1,1],"idleN":[-1,1],"walkN":[0,1],"runN":[0,2],"atk1S":[0,-2],"atk2S":[-2,-2],"atk3S":[0,-2],"heavyS":[0,-2],"revesS":[0,-2],"alzaS":[0,1],"rafagaS":[0,-2],"martilloS":[-2,-2],"clavarS":[-2,-2],"arteS":[0,-2],"castS":[0,-2],"dashS":[0,-2],"hurtS":[0,2],"caidaS":[-13,0],"caidaAtrasS":[10,0],"atk1N":[0,-1],"atk2N":[0,-2],"atk3N":[-1,-2],"heavyN":[0,-1],"revesN":[0,-2],"alzaN":[0,2],"rafagaN":[1,-2],"martilloN":[0,-2],"clavarN":[0,-2],"arteN":[1,-1],"castN":[0,-1],"dashN":[0,1],"hurtN":[0,-2],"caidaN":[9,0],"caidaAtrasN":[-12,0],"walkD":[-5,2],"runD":[-9,2],"idleU":[0,-1],"walkU":[1,0],"runU":[6,1]};

export type SelaAction =
  | 'atk1' | 'atk2' | 'atk3' | 'heavy' | 'cast' | 'dash' | 'hurt' | 'parry' | 'riposte' | 'encaja'
  | 'cruz' | 'reves' | 'alza' | 'rafaga' | 'molinete' | 'martillo' | 'clavar' | 'arte' | 'caida' | 'caidaAtras' | 'levanta' | 'levantaAtras';
interface Extra {
  /** animacion de la que sale el cuadro, si no es la de la accion */
  de?: string;
  /** mira al reves (giros) */
  esp?: 1;
  /** altura del salto, en metros */
  y?: number;
}
interface ActionDef {
  /** [cuadro, segundos, extra] */
  steps: [number, number, Extra?][];
  /** indices de los pasos que golpean */
  hits: number[];
  /** a partir de aqui se puede encadenar */
  cut: number;
  speed: number;
  /** animacion de la que toma los cuadros, si no es la suya */
  de?: string;
  /** se queda congelada en el ultimo cuadro hasta cancel() */
  queda?: true;
}

const N: Extra = { de: 'idleN' }, S: Extra = { de: 'idleS' }, E: Extra = { esp: 1 };
const ACTIONS: Record<SelaAction, ActionDef> = {
  atk1: { steps: [[1, 0.04], [2, 0.04], [3, 0.06], [4, 0.03], [5, 0.05], [6, 0.05], [7, 0.05], [8, 0.07], [9, 0.05], [10, 0.05]], hits: [4], cut: 7, speed: 1.2 },
  atk2: { steps: [[1, 0.06], [2, 0.03], [3, 0.06], [4, 0.09], [5, 0.05], [6, 0.05], [7, 0.05]], hits: [1], cut: 4, speed: 1.0 },
  atk3: { steps: [[1, 0.04], [2, 0.05], [3, 0.06], [4, 0.05], [5, 0.07], [6, 0.09], [7, 0.05], [8, 0.05], [9, 0.05]], hits: [3], cut: 6, speed: 1.15 },
  heavy: { steps: [[2, 0.05], [3, 0.07], [4, 0.07], [5, 0.035], [6, 0.08], [7, 0.1], [8, 0.1], [9, 0.05], [10, 0.05]], hits: [4], cut: 6, speed: 1.05 },
  cast: { steps: [[2, 0.07], [4, 0.06], [5, 0.2], [6, 0.08], [7, 0.07]], hits: [], cut: 3, speed: 1 },
  dash: { steps: [[0, 0.05], [1, 0.17], [2, 0.06], [3, 0.05]], hits: [], cut: 2, speed: 1 },
  parry: { steps: [[2, 0.04], [6, 0.04], [3, 0.09], [4, 0.09]], hits: [], cut: 3, speed: 1, de: 'atk2' },
  riposte: { steps: [[2, 0.03], [3, 0.16], [4, 0.1], [5, 0.08], [6, 0.05]], hits: [], cut: 2, speed: 1, de: 'atk2' },
  encaja: { steps: [[5, 0.05], [0, 0.07], [6, 0.06], [4, 0.05]], hits: [], cut: 3, speed: 1, de: 'atk2' },
  hurt: { steps: [[0, 0.1], [1, 0.12], [2, 0.09]], hits: [], cut: 2, speed: 1 },
  // dos tajos seguidos: baja y, sin parar la hoja, vuelve a subir
  cruz: { steps: [[1, 0.05], [3, 0.05], [4, 0.025], [5, 0.045], [6, 0.05], [8, 0.04], [1, 0.045, { de: 'atk2' }], [2, 0.03, { de: 'atk2' }], [3, 0.06, { de: 'atk2' }], [4, 0.1, { de: 'atk2' }], [6, 0.05, { de: 'atk2' }], [7, 0.05, { de: 'atk2' }]], hits: [3, 7], cut: 10, speed: 1.1, de: 'atk1' },
  reves: { steps: [[1, 0.06], [2, 0.1], [3, 0.035], [4, 0.04], [5, 0.09], [6, 0.09], [7, 0.06]], hits: [2], cut: 5, speed: 1.05 },
  alza: { steps: [[1, 0.07], [2, 0.03], [3, 0.04, { y: 0.35 }], [4, 0.07, { y: 0.75 }], [5, 0.09, { y: 0.85 }], [6, 0.06, { y: 0.4 }], [7, 0.05]], hits: [2], cut: 6, speed: 1.05 },
  rafaga: { steps: [[0, 0.04], [1, 0.04], [2, 0.055], [3, 0.03], [4, 0.055], [5, 0.03], [6, 0.055], [7, 0.03], [8, 0.055], [9, 0.04], [10, 0.11], [11, 0.06], [12, 0.12], [13, 0.06]], hits: [2, 4, 6, 8, 11], cut: 13, speed: 1.05 },
  // el giro se lee por la capa: perfil, espalda, perfil al reves, frente
  molinete: { steps: [[0, 0.05], [1, 0.09], [2, 0.045], [0, 0.03, N], [3, 0.045, E], [0, 0.03, S], [2, 0.045], [2, 0.03, N], [3, 0.045, E], [2, 0.03, S], [2, 0.045], [3, 0.06], [5, 0.09], [6, 0.06]], hits: [2, 6, 10], cut: 12, speed: 1.0 },
  martillo: { steps: [[0, 0.05], [1, 0.08], [2, 0.06, { y: 0.8 }], [3, 0.09, { y: 1.55 }], [4, 0.08, { y: 1.75 }], [5, 0.035, { y: 0.9 }], [6, 0.05], [7, 0.12], [8, 0.1], [9, 0.07], [10, 0.05]], hits: [6], cut: 9, speed: 1.0 },
  clavar: { steps: [[0, 0.05], [1, 0.08], [2, 0.07, { y: 0.9 }], [3, 0.13, { y: 1.5 }], [4, 0.04, { y: 0.8 }], [5, 0.05], [6, 0.14], [7, 0.12], [8, 0.12], [9, 0.07], [10, 0.05]], hits: [5], cut: 9, speed: 1.0 },
  arte: { steps: [[0, 0.05], [1, 0.12], [2, 0.12], [3, 0.12], [4, 0.05], [5, 0.12], [6, 0.12], [7, 0.1], [8, 0.06]], hits: [4], cut: 7, speed: 1.0 },
  caida: { steps: [[0, 0.09], [1, 0.09], [2, 0.11], [3, 0.18], [4, 0.15], [5, 0.11], [6, 0.1], [7, 0.25]], hits: [], cut: 99, speed: 1.0, queda: true },
  caidaAtras: { steps: [[0, 0.08], [1, 0.09], [2, 0.13], [3, 0.1], [4, 0.1], [5, 0.09], [6, 0.25]], hits: [], cut: 99, speed: 1.0, queda: true },
  // el ascua la levanta: la misma caida al reves, mas lenta
  levanta: { de: 'caida', steps: [[7, 0.7], [6, 0.16], [5, 0.16], [4, 0.2], [3, 0.24], [2, 0.18], [1, 0.16], [0, 0.2]], hits: [], cut: 99, speed: 1.0 },
  levantaAtras: { de: 'caidaAtras', steps: [[6, 0.7], [5, 0.18], [4, 0.2], [3, 0.22], [2, 0.24], [1, 0.18], [0, 0.22]], hits: [], cut: 99, speed: 1.0 },
};

/**
 * Compone a Sela por capas (cuerpo / arma / brazo) en un lienzo pequeno que usan el sprite,
 * la silueta de oclusion y las estelas. Solo redibuja cuando cambia el cuadro o el equipo.
 */
const ALIAS_CUERPO: Record<string, string> = {
  cloister_brigandine: 'sentinel_cuirass',
  gallery_plates: 'frost_mantle',
  bell_mail: 'frost_mantle',
};
const ALIAS_ARMA: Record<string, string> = {
  gray_resin_blade: 'ash_greatsword',
  deep_vein_saber: 'salt_saber',
  high_watch_blade: 'quartz_estoc',
};

export class SelaRig {
  readonly canvas = document.createElement('canvas');
  readonly texture: THREE.CanvasTexture;
  /** 1 = mira a la derecha */
  side: 1 | -1 = 1;
  /** Escudo en alto: parada, sostiene la espada delante */
  guardia = false;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly sheets = new Map<string, HTMLImageElement>();
  private armor = 'worn_coat';
  private weapon = 'cracked_sword';
  /** '' perfil, S de frente, N de espalda; en diagonal, tres cuartos: D hacia la camara y U hacia el fondo */
  private view: '' | 'S' | 'N' | 'D' | 'U' = 'S';
  /** hacia donde apunta el proximo golpe */
  private mira: '' | 'S' | 'N' = '';
  /** vista del golpe en curso */
  private vistaGolpe: '' | 'S' | 'N' = '';
  /** el cuadro actual es de los dibujados de frente o de espalda: no se refleja */
  private frontal = false;
  private action: SelaAction | null = null;
  private step = 0;
  private stepTime = 0;
  private phase = 0;
  private idleTime = 0;
  private frame = 0;
  /** animacion de la hoja a la que pertenece el cuadro actual (para su ancla) */
  private frameAnim = 'idle';
  private haMirado = false;
  private drawnKey = '';
  private onHit: ((k: number) => void) | null = null;
  private speedMult = 1;
  private extra: Extra = {};
  /** Altura del salto de la accion, suavizada */
  altura = 0;

  constructor() {
    this.canvas.width = RIG_W;
    this.canvas.height = RIG_H;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
    this.ctx.imageSmoothingEnabled = false;
    this.texture = SelaRig.pixelTexture(this.canvas);
  }

  private static pixelTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  }

  private load(name: string): Promise<void> {
    if (this.sheets.has(name)) return Promise.resolve();
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        this.sheets.set(name, img);
        this.drawnKey = '';
        resolve();
      };
      img.onerror = () => resolve();
      img.src = rutaAsset(`assets/sela/${name}.png`);
    });
  }

  /** Carga solo lo equipado; mientras llega, se sigue viendo lo anterior. */
  async equip(armor: ArmorId, weapon: WeaponId): Promise<void> {
    const aRaw = armor.slice('armor.'.length);
    const wRaw = weapon.slice('weapon.'.length);
    const a = ALIAS_CUERPO[aRaw] ?? aRaw;
    const w = ALIAS_ARMA[wRaw] ?? wRaw;
    this.wanted = `${a}|${w}`;
    await Promise.all([this.load(`cuerpo_${a}_a`), this.load(`cuerpo_${a}_b`), this.load(`arma_${w}`)]);
    if (this.wanted !== `${a}|${w}`) return;
    this.armor = a;
    this.weapon = w;
    this.redraw();
  }
  private wanted = '';

  /** Orienta el sprite segun el movimiento: perfil para laterales y diagonales, frente/espalda en vertical. */
  face(dx: number, dz: number): void {
    // histeresis pequena al cambiar de lado: evita parpadeos con dx temblando cerca de 0
    const umbral = this.haMirado ? 0.2 : 0.12;
    if ((dx > 0.12 && this.side < 0) || (dx < -0.12 && this.side > 0)) {
      if (Math.abs(dx) >= umbral) this.side = dx > 0 ? 1 : -1;
    }
    if (Math.abs(dx) > 0.12) this.haMirado = true;
    const ax = Math.abs(dx), az = Math.abs(dz), recto = this.view === 'S' || this.view === 'N';
    const h = recto ? 0.46 : 0.34, k = this.view === '' ? 2 : 2.5; // histeresis: no parpadea entre vistas
    this.view = ax < az * h ? (dz > 0 ? 'S' : 'N') : ax < az * k ? (dz > 0 ? 'D' : 'U') : '';
    this.apunta(dx, dz);
  }

  /** Direccion del golpe: de espaldas basta con que el rival quede algo mas al fondo; de frente ha de estar bastante delante */
  apunta(dx: number, dz: number): void {
    const ax = Math.abs(dx);
    this.mira = dz > ax * 1.15 ? 'S' : -dz > ax * 0.8 ? 'N' : '';
  }
  /** Vista con la que se dibuja el golpe en curso */
  get vista(): '' | 'S' | 'N' {
    return this.action ? this.vistaGolpe : '';
  }

  play(name: SelaAction, onHit?: (k: number) => void, speedMult = 1): void {
    // misma orden repetida en el mismo cuadro: no reiniciar la animacion sin motivo
    if (this.action === name && this.step === 0 && this.stepTime === 0) {
      if (onHit) this.onHit = onHit;
      this.speedMult = speedMult;
      return;
    }
    this.action = name;
    this.speedMult = speedMult;
    this.vistaGolpe = this.mira;
    this.view = this.mira || (this.view === 'D' ? 'D' : '');
    this.step = 0;
    this.stepTime = 0;
    this.onHit = onHit ?? null;
    this.applyActionFrame();
  }

  /** Corta la accion; si el golpe aun no habia salido, se pierde. */
  cancel(): void {
    this.action = null;
    this.onHit = null;
    this.speedMult = 1;
  }

  get busy(): SelaAction | null {
    return this.action;
  }

  /** Segundos hasta poder encadenar otra accion. */
  cutTime(name: SelaAction, speedMult = 1): number {
    const a = ACTIONS[name];
    return a.steps.slice(0, a.cut).reduce((s, [, t]) => s + t, 0) / a.speed / speedMult;
  }

  /** Lo que dura la accion entera. */
  total(name: SelaAction, speedMult = 1): number {
    const a = ACTIONS[name];
    return a.steps.reduce((s, [, t]) => s + t, 0) / a.speed / speedMult;
  }

  private applyActionFrame(): void {
    if (!this.action) return;
    const a = ACTIONS[this.action];
    this.extra = a.steps[this.step][2] ?? {};
    const n = this.extra.de ?? a.de ?? this.action, v = SELA_ANIMS[n + this.vistaGolpe];
    this.frontal = (this.vistaGolpe !== '' && Boolean(v)) || n === 'idleN' || n === 'idleS';
    this.frameAnim = v ? n + this.vistaGolpe : n;
    this.frame = (v ?? SELA_ANIMS[n])[0] + a.steps[this.step][0];
  }

  /** meters: distancia recorrida este cuadro; walking: paso en vez de carrera. Devuelve true si apoya un pie. */
  update(dt: number, meters: number, walking: boolean): boolean {
    let footfall = false;
    if (this.action) {
      const act = this.action, a = ACTIONS[act];
      this.stepTime += dt * a.speed * this.speedMult;
      // Avanza los pasos uno a uno aunque dt sea grande: no se salta ningun cuadro ni ningun golpe,
      // y el ultimo cuadro se queda su tiempo entero antes de cerrar la accion.
      while (this.action === act && this.stepTime >= a.steps[this.step][1]) {
        this.stepTime -= a.steps[this.step][1];
        this.step += 1;
        if (this.step >= a.steps.length) {
          if (a.queda) {
            this.step = a.steps.length - 1;
            this.stepTime = 0;
            this.applyActionFrame();
          } else {
            this.action = null;
            this.speedMult = 1;
          }
          break;
        }
        if (this.step >= a.cut && meters > 0.001 && this.action !== 'dash') {
          // al moverse, la recuperacion se cancela en cuanto se puede encadenar
          this.action = null;
          this.speedMult = 1;
          break;
        }
        this.applyActionFrame();
        const k = a.hits.indexOf(this.step);
        if (k >= 0 && this.onHit) {
          this.redraw();
          this.onHit(k);
        }
      }
    }
    if (!this.action) this.extra = {};
    this.altura += ((this.extra.y ?? 0) - this.altura) * (1 - Math.exp(-dt * 26));
    if (!this.action) {
      if (meters > 0.0005) {
        const clave = (walking ? 'walk' : 'run') + this.view;
        const [start, n] = SELA_ANIMS[clave];
        const before = Math.floor(this.phase * 2);
        this.phase = (this.phase + meters / (walking ? SELA_ZANCADA_CAMINAR : SELA_ZANCADA_CORRER)) % 1;
        footfall = Math.floor(this.phase * 2) !== before;
        this.frameAnim = clave;
        this.frame = start + Math.floor(this.phase * n);
        this.idleTime = 0;
      } else if (this.guardia) {
        this.view = this.mira;
        this.idleTime += dt;
        this.phase = 0;
        this.frameAnim = 'atk2' + this.mira;
        this.frame = SELA_ANIMS['atk2' + this.mira][0] + (Math.floor(this.idleTime * 2.2) % 2 ? 5 : 4);
      } else {
        const clave = 'idle' + (this.view === 'D' ? '' : this.view); // la guardia de perfil ya esta dibujada en tres cuartos
        const [start, n] = SELA_ANIMS[clave];
        this.idleTime += dt;
        this.phase = 0;
        this.frameAnim = clave;
        this.frame = start + (Math.floor(this.idleTime * 7) % n);
      }
    }
    this.redraw();
    return footfall;
  }

  /** Punta del arma respecto a los pies, en metros (x a la derecha de la pantalla, y hacia arriba). u: 0 mano, 1 punta. */
  weaponPoint(u = 1): { x: number; y: number } {
    const i = this.frame * 4, l = (SELA_LARGO[this.weapon] ?? 56) * u, [ax, ay] = SELA_ANCLA[this.frameAnim] ?? [0, 0];
    return {
      x: this.flip() * (SELA_PUNTOS[i] + ax + SELA_PUNTOS[i + 2] * l) * RIG_M_POR_PX,
      y: -(SELA_PUNTOS[i + 1] + ay + SELA_PUNTOS[i + 3] * l) * RIG_M_POR_PX + this.altura,
    };
  }

  private flip(): 1 | -1 {
    if (this.extra.esp && !this.frontal) return this.side === 1 ? -1 : 1;
    if (this.action) return this.frontal ? 1 : this.side;
    return this.view === 'S' || this.view === 'N' ? 1 : this.side;
  }
  /** Metros que la hoja baja por debajo de los pies cuando apunta a la camara: lo que hay que acercar el dibujo para que el suelo no la tape */
  get hundido(): number {
    const ay = (SELA_ANCLA[this.frameAnim] ?? [0, 0])[1], i = this.frame * 4, y = SELA_PUNTOS[i + 1] + ay + SELA_PUNTOS[i + 3] * (SELA_LARGO[this.weapon] ?? 56);
    return Math.max(0, Math.min(0.85, (y + 5) * RIG_M_POR_PX));
  }

  private redraw(): void {
    const flip = this.flip(), [ax, ay] = SELA_ANCLA[this.frameAnim] ?? [0, 0];
    const key = `${this.frame}|${ax}|${ay}|${flip}|${this.armor}|${this.weapon}`;
    if (key === this.drawnKey) return;
    const layers = [`cuerpo_${this.armor}_a`, `arma_${this.weapon}`, `cuerpo_${this.armor}_b`];
    if (!layers.every((n) => this.sheets.has(n))) return;
    this.drawnKey = key;
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, RIG_W, RIG_H);
    c.setTransform(flip, 0, 0, 1, CX, 0);
    for (const n of layers) {
      const r = SELA_RECT[n];
      const i = this.frame * 6;
      if (r[i + 2] > 0) c.drawImage(this.sheets.get(n)!, r[i], r[i + 1], r[i + 2], r[i + 3], r[i + 4] - SELA_CELDA.ox + ax, r[i + 5] + ay, r[i + 2], r[i + 3]);
    }
    this.texture.needsUpdate = true;
  }

  /** Copia congelada del cuadro actual (para estelas). */
  snapshot(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = RIG_W;
    c.height = RIG_H;
    c.getContext('2d')!.drawImage(this.canvas, 0, 0);
    return SelaRig.pixelTexture(c);
  }
}
