import * as THREE from 'three';
import { JEFES, type JefeFigura } from '../data/jefesHuesos';

/**
 * Custodios con huesos: cada dibujo se corta en piezas (tools/jefes/cortar.py) que cuelgan de un esqueleto 2D.
 * Las poses son objetivos que cada hueso persigue con un muelle, asi todo golpe tiene anticipacion, latigazo y peso.
 * Angulos en radianes, antihorario visto de frente; las poses se escriben mirando a la izquierda. La figura mide 1 de alto.
 */
export type BossClip = 'tajo' | 'reves' | 'estocada' | 'giro' | 'salto' | 'conjuro' | 'nova';
type Pose = Record<string, number>;
interface Clip { w: Pose; s: Pose; vueltas?: number }

const CLIPS: Record<BossClip, Clip> = {
  tajo: {
    w: { torso: -0.24, cabeza: 0.12, brazoA: -2.3, manoA: -0.45, arma: 0, brazoB: 0.5, manoB: 0.3, musloA: -0.15, musloB: 0.2, piernaB: 0.1, x: 0.05, y: -0.025 },
    s: { torso: 0.36, cabeza: -0.12, brazoA: -0.72, manoA: -0.05, arma: 0.1, brazoB: 0.95, manoB: 0.3, musloA: -0.55, piernaA: 0.38, musloB: 0.38, x: -0.13, y: -0.045 },
  },
  reves: {
    w: { torso: 0.32, cabeza: -0.1, brazoA: 0.45, manoA: 0.35, arma: 0.2, brazoB: 0.2, musloA: -0.4, piernaA: 0.4, musloB: 0.25, x: -0.04, y: -0.05 },
    s: { torso: -0.22, cabeza: 0.12, brazoA: -2.0, manoA: -0.15, arma: -0.2, brazoB: -0.4, manoB: -0.3, musloA: -0.3, musloB: 0.3, x: -0.1, y: 0.01 },
  },
  estocada: {
    w: { torso: -0.18, cabeza: 0.12, brazoA: 0.35, manoA: -1.45, arma: 0.55, brazoB: -0.5, manoB: -0.4, musloA: -0.2, musloB: 0.3, piernaB: 0.15, x: 0.1, y: -0.04 },
    s: { torso: 0.3, cabeza: -0.15, brazoA: -1.35, manoA: -0.05, arma: 0.62, brazoB: 0.8, manoB: 0.2, musloA: -0.75, piernaA: 0.6, musloB: 0.55, x: -0.24, y: -0.075 },
  },
  giro: {
    w: { torso: -0.16, brazoA: -0.9, manoA: -0.5, arma: 0.3, brazoB: 0.9, manoB: 0.4, musloA: -0.4, piernaA: 0.5, musloB: 0.35, y: -0.07 },
    s: { torso: 0.08, brazoA: -1.5, manoA: -0.08, arma: 0.55, brazoB: 1.45, manoB: 0.1, musloA: -0.25, musloB: 0.3, y: -0.02 },
    vueltas: 2,
  },
  salto: {
    w: { torso: -0.1, cabeza: -0.1, brazoA: -2.6, manoA: -0.35, arma: 0, brazoB: 2.2, manoB: 0.3, musloA: -0.95, piernaA: 1.25, musloB: -0.3, piernaB: 0.95 },
    s: { torso: 0.42, cabeza: 0.1, brazoA: -0.5, manoA: 0, arma: 0.2, brazoB: 0.7, manoB: 0.3, musloA: -0.85, piernaA: 0.95, musloB: 0.55, piernaB: 0.35, y: -0.11 },
  },
  conjuro: {
    w: { torso: -0.1, cabeza: 0.14, brazoA: -0.35, manoA: -0.25, brazoB: 0.9, manoB: 1.0, y: -0.02 },
    s: { torso: 0.1, cabeza: -0.18, brazoA: -1.15, manoA: -0.2, brazoB: 2.15, manoB: 0.25, y: 0.03 },
  },
  nova: {
    w: { torso: -0.22, cabeza: -0.25, brazoA: -2.0, manoA: -0.4, brazoB: 2.0, manoB: 0.5, y: 0.03 },
    s: { torso: 0.28, cabeza: 0.2, brazoA: -0.25, manoA: 0.1, brazoB: 0.4, manoB: -0.2, musloA: -0.6, piernaA: 0.75, musloB: 0.4, piernaB: 0.3, y: -0.08 },
  },
};
const ESTADOS: Record<string, Pose> = {
  reposo: {},
  arrodillado: { torso: 0.34, cabeza: 0.42, brazoA: -0.35, manoA: -0.15, brazoB: -0.25, manoB: -0.5, musloA: -1.35, piernaA: 1.4, musloB: 0.25, piernaB: 1.15, falda: 0.1, y: -0.17 },
  aturdido: { torso: 0.24, cabeza: 0.5, brazoA: 0.12, manoA: 0.1, brazoB: -0.2, manoB: -0.1, musloA: -0.3, piernaA: 0.45, musloB: 0.2, piernaB: 0.2, y: -0.045 },
  guardia: { torso: -0.08, cabeza: 0.08, brazoA: -0.75, manoA: -1.0, arma: 0.35, brazoB: -0.7, manoB: -0.9, musloA: -0.3, piernaA: 0.25, musloB: 0.3, y: -0.035 },
  rugido: { torso: -0.32, cabeza: -0.42, brazoA: -1.2, manoA: 0.3, brazoB: 1.3, manoB: -0.4, musloA: -0.25, musloB: 0.3, y: 0.0 },
};
/** Giro extra del arma durante un ataque para que el filo mire al frente, segun como la empuna el dibujo. */
const FILO: Record<string, number> = { asta: -2.1, espada: 0, baston: 0.75 };

interface Pieza { hueso: number; blanda: number; v0: number; n: number }

export class BossRig {
  readonly geometry = new THREE.BufferGeometry();
  private f!: JefeFigura;
  private nombres: string[] = [];
  private padre: number[] = [];
  private piezas: Pieza[] = [];
  private rest!: Float32Array;
  private pos!: Float32Array;
  private idx: [THREE.BufferAttribute, THREE.BufferAttribute] | null = null;
  private lado = -2;
  private cur: Pose = {};
  private vel: Pose = {};
  private t = Math.random() * 9;
  private clip: BossClip | null = null;
  private fase: 'w' | 's' = 'w';
  private reloj = 0;
  private previo = 1;
  private paso = 0;
  private giro = 1;
  private golpe = 0;
  private rugir = 0;
  private inercia = 0;
  /** 1: mira a la izquierda (como los dibujos) */
  mira: 1 | -1 = 1;

  constructor(private readonly kind: string) {
    this.figura(false);
  }

  static atlas(kind: string, despierto: boolean): string {
    return `assets/jefes/${kind}${despierto ? '_2' : ''}.png`;
  }

  figura(despierto: boolean): void {
    const f = (this.f = JEFES[this.kind + (despierto ? '_2' : '')]);
    this.nombres = Object.keys(f.huesos);
    this.padre = this.nombres.map((n) => (f.huesos[n][0] ? this.nombres.indexOf(f.huesos[n][0]!) : -1));
    const rest: number[] = [], uv: number[] = [], a: number[] = [], b: number[] = [];
    this.piezas = [];
    for (const [n, blanda, x, y, w, h, ax, ay] of f.piezas) {
      const g = blanda ? 7 : 1;
      const v0 = rest.length / 2;
      for (let j = 0; j <= g; j++) for (let i = 0; i <= g; i++) {
        rest.push(x + (w * i) / g, y + (h * j) / g);
        uv.push((ax + (w * i) / g) / f.atlas[0], 1 - (ay + (h * j) / g) / f.atlas[1]);
      }
      for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) {
        const q = v0 + j * (g + 1) + i, d = q + g + 1;
        a.push(q, d, q + 1, d, d + 1, q + 1);
        b.push(q, q + 1, d, d, q + 1, d + 1);
      }
      this.piezas.push({ hueso: this.nombres.indexOf(n), blanda, v0, n: (g + 1) * (g + 1) });
    }
    this.rest = new Float32Array(rest);
    this.pos = new Float32Array((rest.length / 2) * 3);
    const normal = new Float32Array(this.pos.length);
    for (let i = 2; i < normal.length; i += 3) normal[i] = 1;
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    this.idx = [new THREE.BufferAttribute(new Uint16Array(a), 1), new THREE.BufferAttribute(new Uint16Array(b), 1)];
    this.lado = -2;
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 2.2);
    this.colocar();
  }

  /** Empieza la anticipacion; segundos: lo que dura el aviso antes del golpe. */
  preparar(c: BossClip, segundos: number): void {
    this.clip = c;
    this.fase = 'w';
    this.reloj = 0;
    this.previo = Math.max(0.12, segundos);
  }
  soltar(): void {
    if (!this.clip) return;
    this.fase = 's';
    this.reloj = 0;
  }
  cancelar(): void {
    this.clip = null;
  }
  /** dir: hacia donde empuja el golpe en pantalla (-1 izquierda, 1 derecha) */
  herir(dir: number, fuerza = 1): void {
    this.golpe = Math.min(1.4, fuerza) * (dir >= 0 ? 1 : -1) * this.mira;
  }
  rugido(segundos = 1.1): void {
    this.rugir = segundos;
    this.clip = null;
  }
  /** Derrota: hinca la rodilla, se vence y el cuarzo que lo sostenia se desmorona pieza a pieza. */
  caer(): void {
    this.caida = 0.0001;
    this.clip = null;
    this.rugir = 0;
  }
  get caido(): number {
    return this.caida;
  }
  get atacando(): BossClip | null {
    return this.clip;
  }

  private caida = 0;

  update(dt: number, o: { metros: number; dirX: number; dirZ?: number; talla: number; estado: 'reposo' | 'arrodillado' | 'aturdido' | 'guardia'; fase: number }): void {
    this.t += dt;
    this.reloj += dt;
    this.rugir = Math.max(0, this.rugir - dt);
    let meta: Pose = ESTADOS[this.rugir > 0 ? 'rugido' : o.estado];
    let w = 9, z = 0.72; // rapidez y amortiguacion del muelle
    if (this.clip && o.estado !== 'arrodillado' && o.estado !== 'aturdido') {
      const c = CLIPS[this.clip];
      if (this.fase === 'w') {
        meta = c.w;
        w = Math.max(9, 3.6 / this.previo + 4);
        z = 0.95;
      } else {
        meta = c.s;
        w = o.talla > 3 ? 27 : 32;
        z = 0.62;
        if (this.reloj > (c.vueltas ? 0.62 : 0.34)) this.clip = null;
      }
    } else if (this.clip && o.estado !== 'reposo') this.clip = null;
    if (o.estado === 'arrodillado') w = 5;
    if (this.caida > 0) this.caida += dt;
    const enClip = this.clip !== null;
    const sub = Math.max(1, Math.ceil(dt / 0.012)), h = dt / sub;
    for (let s = 0; s < sub; s++) for (const k of [...this.nombres, 'x', 'y']) {
      let m = meta[k] ?? 0;
      if (k === 'arma' && enClip) m += FILO[this.f.tipo] * (this.clip === 'conjuro' || this.clip === 'nova' ? 0.35 : 1);
      const v = this.vel[k] ?? 0, c = this.cur[k] ?? 0;
      this.vel[k] = v + (w * w * (m - c) - 2 * z * w * v) * h;
      this.cur[k] = c + this.vel[k] * h;
    }
    // paso: avanza con los metros recorridos, proporcional a la talla
    const vel = dt > 0 ? o.metros / dt : 0;
    this.inercia += (Math.min(1, vel / 3.5) - this.inercia) * Math.min(1, dt * 7);
    this.paso += (o.metros / Math.max(1.2, o.talla * 0.72)) * Math.PI * 2;
    if (!enClip && Math.abs(o.dirX) > 0.35) this.mira = o.dirX < 0 ? 1 : -1;
    const c = this.clip && this.fase === 's' ? CLIPS[this.clip].vueltas : 0;
    if (c) this.giro = this.mira * Math.cos(Math.min(1, this.reloj / 0.56) * Math.PI * 2 * c);
    else this.giro += (this.mira - this.giro) * Math.min(1, dt * 16);
    this.golpe *= Math.exp(-7.5 * dt);
    this.colocar(o.fase, o.estado);
  }

  private colocar(fase = 1, estado = 'reposo'): void {
    const f = this.f, H = this.nombres, n = H.length, c = this.cur, t = this.t;
    const s = Math.sin(this.paso), and = this.inercia * (this.clip ? 0.25 : 1), flota = H.includes('musloA') ? 0 : 1;
    const resp = Math.sin(t * (estado === 'aturdido' ? 5.2 : 1.9 + fase * 0.35)), g = this.golpe;
    const extra: Pose = {
      torso: resp * 0.018 + and * 0.07 + g * -0.3 + s * 0.03 * and,
      cabeza: -resp * 0.022 - and * 0.04 + g * -0.35 + (fase >= 3 ? Math.sin(t * 13) * 0.012 : 0),
      brazoA: resp * 0.03 + s * 0.2 * and + g * 0.4,
      manoA: resp * 0.025 - 0.06 * and + g * 0.3,
      brazoB: -resp * 0.035 - s * 0.32 * and + g * 0.5,
      manoB: -resp * 0.04 - (0.12 + 0.12 * s) * and,
      musloA: -s * 0.46 * and,
      piernaA: Math.max(0, -Math.cos(this.paso)) * 0.75 * and,
      musloB: s * 0.46 * and,
      piernaB: Math.max(0, Math.cos(this.paso)) * 0.75 * and,
      falda: (flota ? 0.16 : 0.08) * and + Math.sin(t * 1.7) * 0.03 + g * 0.2,
      capa: 0.24 * and + Math.sin(t * 1.3) * 0.05 - (c.torso ?? 0) * 0.4 + g * 0.3,
      alaA: Math.sin(t * 2.6) * 0.1 - 0.3 * Math.max(0, c.y ?? 0) * 4 - (c.brazoA ?? 0) * -0.12,
      alaB: -Math.sin(t * 2.6) * 0.1 + (c.brazoB ?? 0) * 0.12,
      corona: Math.sin(t * 2.1) * 0.05,
    };
    const y0 = (c.y ?? 0) + (flota ? 0.025 + Math.sin(t * 1.6) * 0.014 : resp * 0.004) + Math.abs(Math.cos(this.paso)) * 0.018 * and * (1 - flota);
    const gx: number[] = [], gy: number[] = [], ga: number[] = [], esc = 1 / f.alto, rx = f.huesos.raiz[1];
    for (let i = 0; i < n; i++) {
      const [, hx, hy] = f.huesos[H[i]], p = this.padre[i], a = (c[H[i]] ?? 0) + (extra[H[i]] ?? 0);
      if (p < 0) {
        gx[i] = (c.x ?? 0) + g * 0.05;
        gy[i] = (f.suelo - hy) * esc + y0;
        ga[i] = a;
        continue;
      }
      const [, px, py] = f.huesos[H[p]], dx = (hx - px) * esc, dy = (py - hy) * esc, C = Math.cos(ga[p]), S = Math.sin(ga[p]);
      gx[i] = gx[p] + dx * C - dy * S;
      gy[i] = gy[p] + dx * S + dy * C + (H[i] === 'corona' ? Math.sin(t * 2.4) * 0.012 : 0);
      ga[i] = H[i] === 'incensario' ? Math.sin(t * 2.2) * 0.12 - (this.vel.arma ?? 0) * 0.05 - and * 0.2 : ga[p] + a;
    }
    const pos = this.pos, r = this.rest, mx = this.giro, suelta = this.caida > 0 ? (this.caida - 1.7) * 1.15 : 0;
    for (let k = 0; k < this.piezas.length; k++) {
      const q = this.piezas[k], i = q.hueso, [, hx, hy] = f.huesos[H[i]], C = Math.cos(ga[i]), S = Math.sin(ga[i]);
      for (let v = q.v0; v < q.v0 + q.n; v++) {
        const dx = (r[v * 2] - hx) * esc, dy = (hy - r[v * 2 + 1]) * esc;
        let co = C, si = S;
        if (q.blanda) {
          const d = Math.hypot(dx, dy), b = ga[i] + d * d * (Math.sin(t * 2.7 - d * 7 + k) * 0.32 + and * 0.35 + g * 0.6 - (this.vel.torso ?? 0) * 0.14);
          co = Math.cos(b);
          si = Math.sin(b);
        }
        let vx = gx[i] + dx * co - dy * si, vy = gy[i] + dx * si + dy * co;
        if (suelta > 0) {
          const q = suelta - (1 - Math.min(1, gy[i])) * 0.55 - (k % 3) * 0.07;
          if (q > 0) {
            // cada pieza gira hasta tumbarse y queda como escombro en el suelo
            const cae = Math.min(1, q / 0.62), a = cae * (k % 2 ? 1.35 : -1.2) * (0.7 + (k % 3) * 0.25), C2 = Math.cos(a), S2 = Math.sin(a), rx2 = vx - gx[i], ry2 = vy - gy[i], enc = 1 - 0.38 * cae;
            const py = Math.max(0.05 + (k % 4) * 0.02, gy[i] - 1.9 * q * q) + 0.03 * Math.abs(Math.sin(Math.min(q, 1.1) * 8)) * (1 - Math.min(1, q / 1.1));
            vx = gx[i] * (1 + 0.35 * cae) + (rx2 * C2 - ry2 * S2) * enc + (k % 2 ? 0.13 : -0.11) * cae;
            vy = Math.max(0.01, py + (rx2 * S2 + ry2 * C2) * enc * (1 - 0.35 * cae));
          }
        }
        pos[v * 3] = vx * mx;
        pos[v * 3 + 1] = vy;
        pos[v * 3 + 2] = k * 0.0035;
      }
    }
    void rx;
    this.geometry.attributes.position.needsUpdate = true;
    const lado = mx >= 0 ? 0 : 1;
    if (lado !== this.lado && this.idx) {
      this.lado = lado;
      this.geometry.setIndex(this.idx[lado]);
    }
  }
}
