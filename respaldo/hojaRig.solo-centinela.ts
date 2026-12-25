import * as THREE from 'three';
import { VISTAS, type Vista } from '../data/jefesVistas';
import type { BossClip } from './bossRig';

/**
 * Custodio de cinco vistas, sacado de las hojas de referencia (tools/jefes/hoja.py).
 * Perfil, frente y espalda comparten esqueleto: el cuerpo gira de verdad pasando por ellas.
 * "ataque" y "rodilla" son las poses clave de la hoja, tambien con huesos: el golpe entra en ellas con impulso y se asienta.
 * Angulos en radianes, antihorario, con la figura mirando a la izquierda. La figura mide 1 de alto.
 * En perfil, frente y espalda `arma` es el angulo del asta en el mundo (0: filo arriba, 1.57: filo al frente);
 * `ik` lleva la mano libre al asta y `agarre` dice a que distancia del puno (hacia el filo).
 */
type Pose = Record<string, number>;
type Nombre = 'perfil' | 'frente' | 'espalda' | 'ataque' | 'rodilla';
type Estado = 'reposo' | 'arrodillado' | 'aturdido' | 'guardia';
interface Tramo { vista?: Nombre; pose: Pose; frente?: Pose; espalda?: Pose; entra?: Pose }
interface Clip { w: Tramo; s: Tramo; vueltas?: number; dura: number }

const DOS = { ik: 1, agarre: 0.2 };
const CLIPS: Record<BossClip, Clip> = {
  tajo: {
    w: { vista: 'perfil', pose: { torso: -0.26, cabeza: 0.2, brazoA: -2.35, manoA: -0.55, arma: -1.05, ik: 1, agarre: -0.16, musloA: 0.28, piernaA: 0.12, musloB: -0.34, piernaB: 0.2, x: 0.06 } },
    s: { vista: 'ataque', entra: { torso: -0.34, cabeza: -0.2, arma: -0.55, x: 0.07 }, pose: { torso: 0.05, cabeza: 0.04, arma: -0.07, x: -0.07 } },
    dura: 0.42,
  },
  reves: {
    w: { vista: 'ataque', entra: { torso: -0.1, arma: -0.12 }, pose: { torso: 0.1, cabeza: -0.06, arma: 0.07, x: 0.05 } },
    s: { vista: 'perfil', entra: { torso: 0.3, brazoA: -0.5, manoA: -0.2, arma: 2.2, ik: 1, agarre: 0.2 }, pose: { torso: -0.24, cabeza: 0.16, brazoA: -2.3, manoA: -0.25, arma: 0.1, ik: 0, agarre: 0.2, brazoB: 0.7, manoB: -0.3, musloB: -0.5, piernaB: 0.3, musloA: 0.42, x: -0.1 } },
    dura: 0.4,
  },
  estocada: {
    w: { vista: 'perfil', pose: { torso: -0.1, cabeza: 0.1, brazoA: 0.75, manoA: -1.75, arma: 1.5, ik: 1, agarre: 0.24, musloA: 0.3, piernaA: 0.35, musloB: -0.5, piernaB: 0.55, x: 0.12 } },
    s: { vista: 'perfil', pose: { torso: 0.34, cabeza: -0.24, brazoA: -1.2, manoA: -0.3, arma: 1.6, ik: 1, agarre: 0.14, musloA: 0.72, piernaA: 0.12, musloB: -0.92, piernaB: 0.72, x: -0.24 } },
    dura: 0.4,
  },
  giro: {
    w: { vista: 'perfil', pose: { torso: -0.12, cabeza: 0.12, brazoA: 0.5, manoA: -0.9, arma: -1.7, ik: 1, agarre: 0.12, musloA: 0.3, piernaA: 0.35, musloB: -0.45, piernaB: 0.55 } },
    s: {
      pose: { torso: 0.08, brazoA: -1.05, manoA: -0.35, arma: 1.62, ik: 1, agarre: 0.12, musloA: 0.35, piernaA: 0.2, musloB: -0.4, piernaB: 0.4 },
      frente: { torso: -0.06, brazoA: 0.1, manoA: 0.1, arma: 1.5, brazoB: 0.9, manoB: 0.4, musloA: -0.16, musloB: 0.16 },
      espalda: { torso: 0.06, brazoA: -0.95, manoA: -0.4, arma: 1.5, brazoB: 0.9, manoB: 0.4, musloA: -0.16, musloB: 0.16 },
    },
    vueltas: 2,
    dura: 0.66,
  },
  salto: {
    w: { vista: 'perfil', pose: { torso: -0.2, cabeza: 0.22, brazoA: -2.7, manoA: -0.4, arma: -1.25, ik: 1, agarre: -0.16, musloA: -0.5, piernaA: 1.25, musloB: -1.15, piernaB: 1.3 } },
    s: { vista: 'ataque', entra: { torso: -0.4, cabeza: -0.25, arma: -0.7, y: 0.06 }, pose: { torso: 0.09, cabeza: 0.1, arma: -0.06, y: 0 } },
    dura: 0.5,
  },
  conjuro: {
    w: { vista: 'frente', pose: { torso: 0.05, cabeza: 0.08, brazoA: 0.08, arma: 0.06, brazoB: 0.5, manoB: 1.5, punoB: 0.3 } },
    s: { vista: 'frente', pose: { torso: -0.06, cabeza: -0.1, brazoA: -0.3, manoA: -0.25, arma: -0.05, brazoB: 1.7, manoB: 0.75, punoB: 0.35 } },
    dura: 0.5,
  },
  nova: {
    w: { vista: 'frente', pose: { torso: -0.05, cabeza: -0.12, brazoA: -0.75, manoA: -0.75, arma: -0.1, brazoB: 1.75, manoB: 0.8, punoB: 0.3 } },
    s: { vista: 'rodilla', entra: { torso: -0.3, cabeza: -0.35, brazoB: 0.2, y: 0.16 }, pose: { torso: 0.05, cabeza: 0.06, y: 0 } },
    dura: 0.6,
  },
};
const QUIETO: Partial<Record<Nombre, Pose>> = {
  perfil: { torso: 0.05, cabeza: -0.03, brazoA: -0.1, manoA: -1.05, arma: 0.62, ...DOS, musloA: 0.16, piernaA: 0.08, musloB: -0.24, piernaB: 0.2 },
  frente: { arma: 0.05 },
  espalda: { brazoA: -0.35, manoA: -0.55, arma: 0.2 },
};
/** camina arrastrando el filo por el suelo, detras */
const ANDAR: Pose = { torso: 0.13, cabeza: -0.08, brazoA: 0.42, manoA: -0.3, arma: -2.16, ik: 0, agarre: 0.1, brazoB: 0, manoB: -0.35 };
const GUARDIA: Pose = { torso: -0.08, cabeza: 0.06, brazoA: -0.85, manoA: -0.95, arma: 0.2, ik: 1, agarre: -0.18, musloA: 0.3, piernaA: 0.2, musloB: -0.36, piernaB: 0.32 };
const RUGIDO: Pose = { torso: 0.02, cabeza: -0.14, brazoA: -0.35, manoA: -0.2, arma: 0.24, brazoB: 1.15, manoB: 0.6, punoB: 0.3, musloA: -0.08, musloB: 0.08 };

interface Pieza { hueso: number; blanda: number; v0: number; n: number }
interface Malla {
  v: Vista; nombres: string[]; padre: number[]; piezas: Pieza[]; rest: Float32Array; libre: boolean;
  pos: THREE.BufferAttribute; nor: THREE.BufferAttribute; uv: THREE.BufferAttribute; idx: [THREE.BufferAttribute, THREE.BufferAttribute];
}

function malla(v: Vista, atlas: number[], libre: boolean): Malla {
  const nombres: string[] = [], mete = (k: string): void => { // padres antes que hijos
    const p = v.huesos[k][0];
    if (p && !nombres.includes(p)) mete(p);
    if (!nombres.includes(k)) nombres.push(k);
  };
  Object.keys(v.huesos).forEach(mete);
  const rest: number[] = [], uv: number[] = [], a: number[] = [], b: number[] = [], piezas: Pieza[] = [];
  for (const [h, blanda, x, y, w, alto, ax, ay, aw, ah] of v.piezas) {
    const g = blanda ? 7 : 1, v0 = rest.length / 2;
    for (let j = 0; j <= g; j++) for (let i = 0; i <= g; i++) {
      rest.push(x + (w * i) / g, y + (alto * j) / g);
      uv.push((ax + (aw * i) / g) / atlas[0], 1 - (ay + (ah * j) / g) / atlas[1]);
    }
    for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) {
      const q = v0 + j * (g + 1) + i, d = q + g + 1;
      a.push(q, d, q + 1, d, d + 1, q + 1);
      b.push(q, q + 1, d, d, q + 1, d + 1);
    }
    piezas.push({ hueso: nombres.indexOf(h), blanda, v0, n: (g + 1) * (g + 1) });
  }
  const n = rest.length / 2, nor = new Float32Array(n * 3);
  for (let i = 2; i < nor.length; i += 3) nor[i] = 1;
  return {
    v, nombres, piezas, libre, rest: new Float32Array(rest),
    padre: nombres.map((k) => (v.huesos[k][0] ? nombres.indexOf(v.huesos[k][0]!) : -1)),
    pos: new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage),
    nor: new THREE.BufferAttribute(nor, 3),
    uv: new THREE.BufferAttribute(new Float32Array(uv), 2),
    idx: [new THREE.BufferAttribute(new Uint16Array(a), 1), new THREE.BufferAttribute(new Uint16Array(b), 1)],
  };
}
const TAU = Math.PI * 2;
/** diferencia de angulos por el camino corto */
const corto = (a: number): number => a - TAU * Math.round(a / TAU);

export class HojaRig {
  readonly geometry = new THREE.BufferGeometry();
  private readonly mallas = {} as Record<Nombre, Malla>;
  private m!: Malla;
  private vista: Nombre = 'perfil';
  private lado = -2;
  private cur: Pose = {};
  private vel: Pose = {};
  private t = Math.random() * 9;
  private clip: BossClip | null = null;
  private fase: 'w' | 's' = 'w';
  private reloj = 0;
  private previo = 1;
  private paso = 0;
  private inercia = 0;
  private golpe = 0;
  private rugir = 0;
  private caida = 0;
  private ancho = 1;
  /** rumbo del cuerpo: 0 izquierda, PI/2 hacia la camara, PI derecha, -PI/2 de espaldas */
  private rumbo = 0;
  private meta = 0;
  private readonly sitio: Record<string, [number, number]> = {};
  mira: 1 | -1 = 1;

  static existe(kind: string): boolean {
    return kind in VISTAS;
  }

  constructor(kind: string) {
    const f = VISTAS[kind];
    for (const n of Object.keys(f.vistas) as Nombre[]) this.mallas[n] = malla(f.vistas[n], f.atlas, n !== 'ataque' && n !== 'rodilla');
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 2.4);
    this.pon('perfil');
    Object.assign(this.cur, QUIETO.perfil);
    this.colocar('reposo');
  }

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
    const e = CLIPS[this.clip].s.entra;
    if (e) this.salta(e);
  }
  cancelar(): void {
    this.clip = null;
  }
  herir(dir: number, fuerza = 1): void {
    this.golpe = Math.min(1.4, fuerza) * (dir >= 0 ? 1 : -1) * this.mira;
  }
  rugido(segundos = 1.1): void {
    this.rugir = segundos;
    this.clip = null;
  }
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
  get vistaActual(): string {
    return this.vista;
  }
  /** Posicion de un hueso (o 'filo') en alturas de la figura, relativa a sus pies; ya volteada. */
  punto(h: string): { x: number; y: number } {
    const p = this.sitio[h] ?? [0, 0.6];
    return { x: p[0] * this.ancho * this.mira, y: p[1] };
  }

  private salta(p: Pose): void {
    this.cur = { ...p };
    this.vel = {};
  }

  private pon(n: Nombre): void {
    this.vista = n;
    this.m = this.mallas[n];
    this.geometry.setAttribute('position', this.m.pos);
    this.geometry.setAttribute('normal', this.m.nor);
    this.geometry.setAttribute('uv', this.m.uv);
    this.lado = -2;
  }

  update(dt: number, o: { metros: number; dirX: number; dirZ?: number; talla: number; estado: Estado; fase: number }): void {
    this.t += dt;
    this.reloj += dt;
    this.rugir = Math.max(0, this.rugir - dt);
    if (this.caida > 0) this.caida += dt;
    const vel = dt > 0 ? o.metros / dt : 0;
    this.inercia += (Math.min(1, vel / 3) - this.inercia) * Math.min(1, dt * 7);
    this.paso += (o.metros / Math.max(1.2, o.talla * 0.62)) * TAU;
    this.golpe *= Math.exp(-7.5 * dt);
    const roto = o.estado === 'arrodillado' || o.estado === 'aturdido';
    if (this.clip && (roto || o.estado === 'guardia')) this.clip = null;
    const c = this.clip ? CLIPS[this.clip] : null;
    if (c && this.fase === 's' && this.reloj > c.dura) this.clip = null;

    // rumbo: gira hacia Sela por el camino corto; en el giro da vueltas completas
    const dx = o.dirX, dz = o.dirZ ?? 0, ax = Math.abs(dx), az = Math.abs(dz);
    if (!this.clip && !roto) {
      const lateral = Math.abs(Math.cos(this.meta)) > 0.5;
      if (ax > 0.35 || az > 0.35) {
        if (ax * (lateral ? 2.3 : 1.25) > az) this.meta = dx < 0 ? 0 : Math.PI;
        else this.meta = dz > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
    } else if (this.clip && this.fase === 'w' && ax > 0.2) this.meta = dx < 0 ? 0 : Math.PI;
    let rumbo: number;
    if (c?.vueltas && this.fase === 's' && this.clip) rumbo = this.meta + Math.min(1, this.reloj / (c.dura * 0.92)) * TAU * c.vueltas;
    else {
      let d = corto(this.meta - this.rumbo);
      if (Math.abs(d) > 3) d = Math.cos(this.rumbo) > 0 ? Math.PI : -Math.PI; // media vuelta: siempre dando la cara
      const v = (o.talla > 3 ? 9 : 12) * dt;
      this.rumbo = Math.abs(d) <= v ? this.meta : this.rumbo + Math.sign(d) * v;
      rumbo = this.rumbo;
    }
    const cr = Math.cos(rumbo), sr = Math.sin(rumbo);

    // vista
    const tramo = this.clip ? CLIPS[this.clip][this.fase] : null;
    let vista: Nombre = Math.abs(cr) > 0.7 ? 'perfil' : sr > 0 ? 'frente' : 'espalda', libre = true;
    if (this.caida > 0 || roto) { vista = 'rodilla'; libre = false; }
    else if (this.rugir > 0) { vista = 'frente'; libre = false; }
    else if (tramo?.vista) { vista = tramo.vista; libre = false; }
    if (Math.abs(cr) > 0.3) this.mira = cr > 0 ? 1 : -1;
    const giro = libre ? Math.max(Math.abs(cr), Math.abs(sr)) : 1; // 0.71 entre vista y vista: el cuerpo se estrecha al girar
    this.ancho = 0.35 + 0.65 * giro ** 1.6;

    let pose: Pose = QUIETO[vista] ?? {};
    let w = 8, z = 0.8;
    if (this.rugir > 0) pose = RUGIDO;
    else if (tramo) {
      pose = (vista === 'frente' && tramo.frente) || (vista === 'espalda' && tramo.espalda) || tramo.pose;
      if (this.fase === 'w') { w = Math.max(8, 3.4 / this.previo + 4); z = 0.95; }
      else { w = o.talla > 3 ? 24 : 29; z = tramo.vista === 'ataque' || tramo.vista === 'rodilla' ? 0.68 : 0.64; }
    } else if (o.estado === 'guardia' && vista === 'perfil') pose = GUARDIA;
    else if (vista === 'perfil' && this.inercia > 0.3) pose = ANDAR;
    if (vista !== this.vista) {
      const antes = this.m.libre;
      this.pon(vista);
      if (!(tramo && this.fase === 's' && tramo.entra)) {
        // entre vistas articuladas se conserva el impulso del asta; el resto arranca cerca de su sitio
        const arma = this.cur.arma, cae = roto || this.caida > 0;
        this.salta(cae ? { torso: -0.3, cabeza: -0.3, y: 0.1 } : tramo?.entra ?? pose);
        if (antes && this.m.libre && arma !== undefined && !this.clip) this.cur.arma = arma * 0.5 + (pose.arma ?? 0) * 0.5;
      }
    }
    const claves = [...this.m.nombres, 'x', 'y', 'ik', 'agarre'];
    const sub = Math.max(1, Math.ceil(dt / 0.012)), h = dt / sub;
    for (let s = 0; s < sub; s++) for (const k of claves) {
      const v = this.vel[k] ?? 0, q = this.cur[k] ?? 0, r = k === 'arma' && this.m.libre ? 0.86 : 1;
      this.vel[k] = v + (w * r * w * r * ((pose[k] ?? 0) - q) - 2 * z * w * r * v) * h;
      this.cur[k] = q + this.vel[k] * h;
    }
    this.colocar(o.estado, o.fase);
  }

  private colocar(estado: Estado, fase = 1): void {
    const { v, nombres: H, padre, libre } = this.m, n = H.length, c = this.cur, t = this.t, esc = 1 / v.alto, g = this.golpe;
    const s = Math.sin(this.paso), co0 = Math.cos(this.paso), and = this.inercia * (this.clip ? 0.2 : 1), perfil = this.vista === 'perfil', caido = this.caida > 0;
    const resp = Math.sin(t * (estado === 'aturdido' ? 4.6 : estado === 'arrodillado' ? 2.8 : 1.7 + fase * 0.3)), am = libre ? 1 : estado === 'reposo' ? 0.6 : 1.5;
    const lat = this.vel.torso ?? 0, temblor = fase >= 3 && !caido ? Math.sin(t * 17) * 0.006 : 0;
    const e: Pose = {
      torso: resp * 0.014 * am + g * -0.24 + (perfil ? Math.abs(co0) * 0.045 * and : libre ? s * 0.05 * and : 0) + temblor,
      cabeza: -resp * 0.02 * am + g * -0.3 - (perfil ? Math.abs(co0) * 0.04 * and : 0) + lat * -0.012,
      homA: resp * 0.02 - lat * 0.03 + g * 0.2 + (c.brazoA ?? 0) * (perfil ? 0.3 : 0.45),
      homB: -resp * 0.02 - lat * 0.03 + g * 0.2 + (c.brazoB ?? 0) * 0.45,
      brazoA: resp * 0.02 + g * 0.3 + (perfil ? s * 0.1 * and : 0),
      manoA: resp * 0.02 + g * 0.2,
      brazoB: -resp * 0.025 + g * 0.35 + (perfil ? -s * 0.42 * and : -s * 0.1 * and),
      manoB: -resp * 0.03 - (perfil ? (0.2 - 0.2 * s) * and : 0),
      tasA: (c.musloA ?? 0) * 0.55 + (perfil ? s * 0.18 * and : 0) - lat * 0.01, tasB: (c.musloB ?? 0) * 0.55,
      falda: 0.1 * and + Math.sin(t * 1.7) * 0.03 + g * 0.2 - (c.x ?? 0) * 0.4, faldaT: 0.22 * and + Math.sin(t * 1.5 + 1) * 0.04 + g * 0.2 - (this.vel.x ?? 0) * 0.1,
      arma: libre ? resp * 0.012 + g * 0.12 + (perfil ? Math.abs(co0) * 0.05 * and : s * 0.03 * and) : 0,
    };
    if (perfil) {
      e.musloA = s * 0.5 * and; e.musloB = -s * 0.5 * and;
      e.piernaA = Math.max(0, co0) * 0.85 * and; e.piernaB = Math.max(0, -co0) * 0.85 * and;
    }
    const P = v.huesos, X: number[] = [], Y: number[] = [], A: number[] = [], [, rx, ry] = P.raiz;
    const de = (i: number, a: number): void => {
      const p = padre[i], [, hx, hy] = P[H[i]], [, px, py] = P[H[p]], dx = (hx - px) * esc, dy = (py - hy) * esc, C = Math.cos(A[p]), S = Math.sin(A[p]);
      X[i] = X[p] + dx * C - dy * S;
      Y[i] = Y[p] + dx * S + dy * C;
      A[i] = a;
    };
    const alza = (k: string): number => (libre && !perfil ? (k.endsWith('A') ? Math.max(0, s) : Math.max(0, -s)) * and : 0);
    for (let i = 0; i < n; i++) {
      const k = H[i], a = (c[k] ?? 0) + (e[k] ?? 0);
      if (padre[i] < 0) {
        X[i] = (c.x ?? 0) + g * 0.05 + (libre && !perfil ? s * 0.018 * and : 0);
        Y[i] = (v.suelo - ry) * esc + (c.y ?? 0);
        A[i] = a;
        continue;
      }
      let ang = A[padre[i]] + a;
      if (k === 'arma' && libre) ang = a;
      else if (k.startsWith('pie') && k.length === 4 && libre) ang *= 0.25; // la planta busca el suelo
      de(i, ang);
      if (k.startsWith('muslo')) Y[i] += alza(k) * 0.02;
      if (k.startsWith('pierna')) Y[i] += alza(k) * 0.05;
    }
    // la mano libre sujeta el asta
    const ik = c.ik ?? 0, iA = H.indexOf('arma'), iS = H.indexOf('brazoB'), iE = H.indexOf('manoB'), iP = H.indexOf('punoB');
    if (libre && ik > 0.02 && iE >= 0 && iP >= 0) {
      const u = c.agarre ?? 0.2, tx = X[iA] - Math.sin(A[iA]) * u, ty = Y[iA] + Math.cos(A[iA]) * u;
      const v1x = (P.manoB[1] - P.brazoB[1]) * esc, v1y = (P.brazoB[2] - P.manoB[2]) * esc, v2x = (P.punoB[1] - P.manoB[1]) * esc, v2y = (P.manoB[2] - P.punoB[2] - 11) * esc;
      const L1 = Math.hypot(v1x, v1y), L2 = Math.hypot(v2x, v2y), dx = tx - X[iS], dy = ty - Y[iS], D = Math.min(L1 + L2 - 1e-3, Math.max(Math.abs(L1 - L2) + 1e-3, Math.hypot(dx, dy)));
      const base = Math.atan2(dy, dx), al = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)))), h1 = base + al; // codo hacia atras y abajo
      const ex = Math.cos(h1) * L1, ey = Math.sin(h1) * L1, h2 = Math.atan2(Math.sin(base) * D - ey, Math.cos(base) * D - ex), peso = Math.min(1, ik);
      A[iS] += corto(h1 - Math.atan2(v1y, v1x) - A[iS]) * peso;
      const antes = A[iE];
      de(iE, antes + corto(h2 - Math.atan2(v2y, v2x) - antes) * peso);
      de(iP, A[iE]);
      const iH = H.indexOf('homB');
      if (iH >= 0) A[iH] = A[padre[iH]] + (A[iS] - A[padre[iS]]) * 0.4;
    }
    // el pie mas bajo pisa siempre el suelo
    if (libre) {
      let bajo = 9;
      for (const k of ['pieA', 'pieB']) {
        const i = H.indexOf(k), alto = (v.suelo - P[k][2]) * esc;
        bajo = Math.min(bajo, Y[i] - alto - Math.abs(Math.sin(A[i])) * 0.05);
      }
      for (let i = 0; i < n; i++) Y[i] -= bajo - (c.y ?? 0);
    }
    for (let i = 0; i < n; i++) this.sitio[H[i]] = [X[i], Y[i]];
    this.sitio.filo = libre ? [X[iA] - Math.sin(A[iA]) * 0.52, Y[iA] + Math.cos(A[iA]) * 0.52] : [X[iA] - 0.45, 0.14];

    const pos = this.m.pos.array as Float32Array, r = this.m.rest, mx = this.ancho * this.mira, suelta = caido ? (this.caida - 1.7) * 1.15 : 0;
    this.m.piezas.forEach((q, k) => {
      const i = q.hueso, [, hx, hy] = P[H[i]], C = Math.cos(A[i]), S = Math.sin(A[i]);
      for (let j = q.v0; j < q.v0 + q.n; j++) {
        const dx = (r[j * 2] - hx) * esc, dy = (hy - r[j * 2 + 1]) * esc;
        let co = C, si = S;
        if (q.blanda) {
          const d = Math.hypot(dx, dy), b = A[i] + d * d * (Math.sin(t * 2.7 - d * 9 + k) * 0.9 + and * 1.2 + g * 1.4 - lat * 0.25);
          co = Math.cos(b);
          si = Math.sin(b);
        }
        let vx = X[i] + dx * co - dy * si, vy = Y[i] + dx * si + dy * co;
        if (suelta > 0) {
          const f = suelta - (1 - Math.min(1, Y[i])) * 0.55 - (k % 3) * 0.07;
          if (f > 0) {
            const cae = Math.min(1, f / 0.62), a = cae * (k % 2 ? 1.35 : -1.2) * (0.7 + (k % 3) * 0.25), C2 = Math.cos(a), S2 = Math.sin(a), ex = vx - X[i], ey = vy - Y[i], enc = 1 - 0.12 * cae;
            const py = Math.max(0.05 + ((k * 5) % 7) * 0.028, Y[i] - 1.9 * f * f) + 0.03 * Math.abs(Math.sin(Math.min(f, 1.1) * 8)) * (1 - Math.min(1, f / 1.1));
            vx = X[i] * (1 + 0.45 * cae) + (((k * 7) % 5) - 2) * 0.07 * cae + (ex * C2 - ey * S2) * enc + (k % 2 ? 0.13 : -0.11) * cae;
            vy = Math.max(0.01, py + (ex * S2 + ey * C2) * enc * (1 - 0.2 * cae));
          }
        }
        pos[j * 3] = vx * mx;
        pos[j * 3 + 1] = vy;
        pos[j * 3 + 2] = k * 0.00036; // junto: si no, la silueta de oclusion asoma entre piezas
      }
    });
    void rx;
    this.m.pos.needsUpdate = true;
    const lado = mx >= 0 ? 0 : 1;
    if (lado !== this.lado) {
      this.lado = lado;
      this.geometry.setIndex(this.m.idx[lado]);
    }
  }
}
