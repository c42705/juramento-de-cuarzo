import * as THREE from 'three';
import { ATLAS_BICHOS, BICHOS, type VistaBicho } from '../data/bichosVistas';
import { ATLAS_SUBJEFES, SUBJEFES as VISTAS_SUBJEFES } from '../data/subjefesVistas';
import { ATLAS_SUBJEFES_LLAVES, SUBJEFES_LLAVES as VISTAS_SUBJEFES_LLAVES } from '../data/subjefesLlavesVistas';
import { LIBRO, type Clip, type LibroBicho, type Pose } from '../data/bichosLibreto';
import { LIBRO as LIBRO_SUBJEFES } from '../data/subjefesLibreto';
import { LIBRO_LLAVES as LIBRO_SUBJEFES_LLAVES } from '../data/subjefesLlavesLibreto';

/**
 * Enemigo comun con huesos, cortado de su propio dibujo (tools/jefes/bichos.py). Poses y ataques en data/bichosLibreto.ts.
 * Angulos en radianes: positivo inclina hacia delante (un brazo o pata que cuelga se va hacia atras).
 * La figura mide 1 de alto, con los pies en y = 0. Los huesos colgantes (cola, capa, cadena) llevan muelle y peso.
 */
export const ATLAS_BICHO = 'assets/jefes/bichos.webp';
export const ATLAS_SUBJEFE = 'assets/jefes/subjefes.webp';
export const ATLAS_SUBJEFE_LLAVES = 'assets/jefes/subjefes_llaves.webp';
const RUTA: Record<string, string> = { errante_ceniza: 'errante', vigia_escarcha: 'acolito', sabueso_tormenta: 'sabueso', acolito_inquisidor: 'acolito' };
export const esSubjefeLlaves = (kind: string): boolean => kind in VISTAS_SUBJEFES_LLAVES;
export const atlasSubjefeDe = (kind: string): string => (esSubjefeLlaves(kind) ? ATLAS_SUBJEFE_LLAVES : ATLAS_SUBJEFE);
export const figuraBicho = (kind: string): string | null => (RUTA[kind] ?? (kind in BICHOS ? kind : kind in VISTAS_SUBJEFES || kind in VISTAS_SUBJEFES_LLAVES ? kind : null));
export const esSubjefeBicho = (kind: string): boolean => kind in VISTAS_SUBJEFES || kind in VISTAS_SUBJEFES_LLAVES;
export const vistaBicho = (kind: string): VistaBicho => { const f = figuraBicho(kind)!; return VISTAS_SUBJEFES[kind] ?? VISTAS_SUBJEFES_LLAVES[kind] ?? BICHOS[kind] ?? BICHOS[f]; };

interface Pieza { hueso: number; blanda: boolean; v0: number; n: number }
const G = 6;
const corto = (a: number): number => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const POSE_VACIA: Pose = {};
const NO_LOMO = /arma|cadena|farol|mano|brazo|pierna|cola|ala|cuello|pie|boca|barba|escudo|capa|falda/;

export class BichoRig {
  readonly geometry = new THREE.BufferGeometry();
  private readonly v: VistaBicho;
  readonly lib: LibroBicho;
  private readonly nombres: string[] = [];
  private readonly padre: number[] = [];
  /** union de cada hueso en el dibujo: x hacia delante, y hacia arriba, en alturas */
  private readonly hx: number[] = [];
  private readonly hy: number[] = [];
  private readonly rest: Float32Array;
  private readonly piezas: Pieza[] = [];
  private readonly largo: number[] = [];
  private readonly pos: THREE.BufferAttribute;
  private readonly idx: [THREE.BufferAttribute, THREE.BufferAttribute];
  private lado = -2;
  private readonly sentido: number;
  private cur: Pose = {};
  private vel: Pose = {};
  private readonly clavesTmp = new Set<string>();
  private readonly muelle: Record<string, { a: number; v: number }> = {};
  private readonly mx: number[]; private readonly my: number[]; private readonly ma: number[];
  private readonly pies: { h: number; x: number; y: number }[];
  private t = Math.random() * 9;
  private paso = Math.random() * 6;
  private marcha = 0;
  private velX = 0;
  private acel = 0;
  private clip: Clip | null = null;
  clave = '';
  private soltado = false;
  private tramo = 1;
  private reloj = 0;
  private previo = 1;
  private golpe = 0;
  private caida = 0;
  mira: 1 | -1 = 1;
  /** camino ganado por un ataque que no vuelve atras, en alturas; quien lo use lo suma a su sitio y lo pone a 0 */
  avance = 0;

  constructor(kind: string) {
    const f = figuraBicho(kind)!, sub = esSubjefeBicho(kind), llave = esSubjefeLlaves(kind);
    const v = (this.v = llave ? VISTAS_SUBJEFES_LLAVES[f] : sub ? VISTAS_SUBJEFES[f] : BICHOS[kind] ?? BICHOS[f]);
    this.lib = llave ? LIBRO_SUBJEFES_LLAVES[f] : sub ? LIBRO_SUBJEFES[f] : LIBRO[f];
    const atlas = llave ? ATLAS_SUBJEFES_LLAVES : sub ? ATLAS_SUBJEFES : ATLAS_BICHOS;
    this.sentido = v.mira;
    const X = (x: number): number => ((x - v.huesos.raiz[1]) * v.mira) / v.alto, Y = (y: number): number => (v.suelo - y) / v.alto;
    const mete = (h: string): void => {
      if (this.nombres.includes(h)) return;
      const p = v.huesos[h][0];
      if (p) mete(p);
      this.nombres.push(h);
      this.padre.push(p ? this.nombres.indexOf(p) : -1);
      this.hx.push(X(v.huesos[h][1]));
      this.hy.push(Y(v.huesos[h][2]));
    };
    Object.keys(v.huesos).forEach(mete);
    const n = this.nombres.length;
    this.mx = new Array(n).fill(0); this.my = new Array(n).fill(0); this.ma = new Array(n).fill(0);
    this.pies = v.pies.map(([h, x, y]) => ({ h: this.nombres.indexOf(h), x: X(x), y: Y(y) }));
    const rest: number[] = [], uv: number[] = [], idxA: number[] = [], idxB: number[] = [];
    for (const [h, blanda, x, y, w, al, ax, ay, aw, ah] of v.piezas) {
      const eje = v.espejo?.[h], g = blanda ? G : 1, v0 = rest.length / 2, b = this.nombres.indexOf(h);
      let lejos = 0.01;
      for (let j = 0; j <= g; j++) for (let i = 0; i <= g; i++) {
        let ox = x + (w * i) / g, oy = y + (al * j) / g;
        if (eje) { // el dibujo empuna el hacha del reves: se refleja sobre su mango
          const [ax0, ay0, bx, by] = eje, ex = bx - ax0, ey = by - ay0, d2 = ex * ex + ey * ey;
          if (d2 > 1e-4) { const t = ((ox - ax0) * ex + (oy - ay0) * ey) / d2; ox = 2 * (ax0 + ex * t) - ox; oy = 2 * (ay0 + ey * t) - oy; }
        }
        const px = X(ox), py = Y(oy);
        rest.push(px, py);
        lejos = Math.max(lejos, Math.hypot(px - this.hx[b], py - this.hy[b]));
        uv.push((ax + (aw * i) / g) / atlas[0], 1 - (ay + (ah * j) / g) / atlas[1]);
      }
      const inv = (v.mira < 0) !== Boolean(eje);
      for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) {
        const q = v0 + j * (g + 1) + i, d = q + g + 1;
        if (inv) {
          idxA.push(q, q + 1, d, d, q + 1, d + 1);
          idxB.push(q, d, q + 1, d, d + 1, q + 1);
        } else {
          idxA.push(q, d, q + 1, d, d + 1, q + 1);
          idxB.push(q, q + 1, d, d, q + 1, d + 1);
        }
      }
      this.piezas.push({ hueso: b, blanda: !!blanda, v0, n: (g + 1) * (g + 1) });
      this.largo.push(lejos);
    }
    this.rest = new Float32Array(rest);
    const m = rest.length / 2, nor = new Float32Array(m * 3);
    for (let i = 2; i < nor.length; i += 3) nor[i] = 1;
    this.pos = new THREE.BufferAttribute(new Float32Array(m * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.idx = [new THREE.BufferAttribute(new Uint16Array(idxA), 1), new THREE.BufferAttribute(new Uint16Array(idxB), 1)];
    this.geometry.setAttribute('position', this.pos);
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    this.geometry.setIndex(this.idx[0]);
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.8);
    for (const h of Object.keys(this.lib.cuelga)) this.muelle[h] = { a: 0, v: 0 };
    this.update(1 / 60, { metros: 0, dirX: v.mira });
  }

  /** aviso del ataque: toma la postura en `segundos` y espera a soltar() */
  preparar(clave: string, segundos: number): void {
    const clip = this.lib.clips[clave] ?? null;
    // misma orden mientras ya se esta preparando: no reiniciar la animacion
    if (clip && this.clip === clip && !this.soltado && this.reloj < this.previo) return;
    this.clip = clip;
    this.clave = clave;
    this.soltado = false;
    this.reloj = 0;
    this.previo = Math.max(0.12, segundos);
  }
  private normaliza(): void {
    this.tramo = 1;
    for (const k in this.cur) if (k !== 'x' && k !== 'y' && k !== 'cadena') this.cur[k] = corto(this.cur[k]);
  }
  /** alcance: alturas que debe avanzar un ataque que se queda donde cae (el salto llega hasta su presa) */
  soltar(alcance?: number): void {
    if (!this.clip) return;
    const maxX = Math.max(...this.clip.s.map((q) => q[1].x ?? 0));
    this.tramo = alcance !== undefined && this.clip.queda && maxX > 1e-4 ? alcance / maxX : 1;
    this.soltado = true;
    this.reloj = 0;
  }
  cancelar(): void {
    this.clip = null;
    this.normaliza();
  }
  get atacando(): boolean {
    return this.clip !== null;
  }
  /** dir: hacia donde lo empuja el golpe en el mundo */
  herir(dir: number, fuerza = 1): void {
    this.golpe = Math.min(1.5, fuerza) * (dir >= 0 ? 1 : -1) * this.mira;
  }
  caer(): void {
    this.caida = 0.0001;
    this.clip = null;
    this.normaliza();
  }
  get caido(): number {
    return this.caida;
  }
  /** Sitio de un hueso en alturas de la figura, relativo a sus pies y ya volteado. 'punta' es la del arma. */
  punto(h: string): { x: number; y: number } {
    let i = this.nombres.indexOf(h), x = 0, y = 0;
    if (h === 'punta' && this.v.punta) {
      const bn = this.v.punta[2] ?? (this.nombres.includes('farol') ? 'farol' : 'arma');
      i = this.nombres.indexOf(bn);
      let px = this.v.punta[0], py = this.v.punta[1];
      const eje = this.v.espejo?.[bn];
      if (eje) {
        const [ax0, ay0, bx, by] = eje, ex = bx - ax0, ey = by - ay0, d2 = ex * ex + ey * ey;
        if (d2 > 1e-4) { const t = ((px - ax0) * ex + (py - ay0) * ey) / d2; px = 2 * (ax0 + ex * t) - px; py = 2 * (ay0 + ey * t) - py; }
      }
      x = ((px - this.v.huesos.raiz[1]) * this.v.mira) / this.v.alto - this.hx[i];
      y = (this.v.suelo - py) / this.v.alto - this.hy[i];
    }
    if (i < 0) return { x: 0, y: 0.5 };
    const c = Math.cos(-this.ma[i]), s = Math.sin(-this.ma[i]);
    return { x: (this.mx[i] + x * c - y * s) * this.mira, y: this.my[i] + x * s + y * c };
  }

  update(dt: number, o: { metros: number; dirX: number; aturdido?: boolean; guardia?: boolean }): void {
    const L = this.lib;
    this.t += dt;
    this.reloj += dt;
    // histeresis pequena: para mirar al otro lado hay que cruzar 0.18; asi no parpadea en diagonales
    if (this.caida === 0 && !(this.clip && this.soltado)) {
      if (o.dirX > 0.18) this.mira = 1;
      else if (o.dirX < -0.18) this.mira = -1;
    }
    const v = dt > 0 ? o.metros / dt : 0, vx = v;
    this.acel = Math.max(-18, Math.min(18, this.acel + ((vx - this.velX) / Math.max(dt, 1e-3) - this.acel) * Math.min(1, dt * 18)));
    this.velX = vx;
    this.marcha += (Math.min(1, v / L.veloz) - this.marcha) * Math.min(1, dt * 9);
    this.paso += (o.metros / L.zancada) * Math.PI * 2;
    this.golpe *= Math.exp(-7 * dt);

    // 1. pose que se busca
    let meta: Pose, rig = 130, fre = 19, tension = 0, tramoX: number | undefined;
    if (this.caida > 0) {
      this.caida += dt;
      const q = L.cae.find((c) => this.caida < c[0]) ?? L.cae[L.cae.length - 1];
      meta = q[1]; rig = 95; fre = 13;
    } else if (this.clip) {
      const c = this.clip;
      if (!this.soltado) {
        const k = Math.min(1, this.reloj / (this.previo * 0.55));
        meta = c.w;
        if (k >= 1) tension = Math.sin(this.t * 46) * 0.018; // tension antes del golpe
        rig = 60 + 34 / this.previo; fre = 2 * Math.sqrt(rig) * 0.86;
      } else {
        const q = c.s.find((f) => this.reloj < f[0]);
        if (!q) {
          if (c.queda) { this.avance = (this.cur.x ?? 0) * this.mira; this.cur.x = 0; this.vel.x = 0; }
          this.clip = null; meta = L.quieto;
          this.normaliza(); // un brazo que dio la vuelta vuelve por el camino corto
        } else {
          meta = q[1];
          if (this.tramo !== 1) tramoX = (q[1].x ?? 0) * this.tramo;
          rig = 620; fre = 38;
        }
      }
    } else meta = o.aturdido ? L.aturdido : o.guardia && L.guardia ? L.guardia : L.quieto;
    const andando = !this.clip && this.caida === 0 ? this.marcha : 0;
    const suma: Pose = andando > 0.02 ? L.anda(this.paso, andando) : POSE_VACIA;
    const vivo = this.caida === 0 ? L.respira(this.t, 1 - andando) : POSE_VACIA;

    // 2. muelles hacia esa pose
    const claves = this.clavesTmp;
    claves.clear();
    for (const h in meta) claves.add(h);
    for (const h in suma) claves.add(h);
    for (const h in this.cur) claves.add(h);
    for (const h of claves) {
      let mVal = meta[h] ?? 0;
      if (tension && h in meta && (h === 'torso' || h === 'pecho' || h === 'cabeza')) mVal += tension;
      if (tramoX !== undefined && h === 'x') mVal = tramoX;
      const base = mVal * (h === 'x' || h === 'y' ? 1 : 1 - (andando * (h in suma ? 0.65 : 0))) + (suma[h] ?? 0);
      let a = this.cur[h] ?? 0, w = this.vel[h] ?? 0;
      const n = Math.max(1, Math.ceil(dt / 0.008)), e = dt / n;
      for (let i = 0; i < n; i++) { w += ((base - a) * rig - w * fre) * e; a += w * e; }
      this.cur[h] = a; this.vel[h] = w;
    }
    if (!meta.tira && this.cur.cadena) this.cur.cadena = corto(this.cur.cadena);
    const P = (h: string): number => (this.cur[h] ?? 0) + (vivo[h] ?? 0);

    // 3. huesos
    const n = this.nombres.length, gx = this.golpe * 0.055, golpeA = this.golpe * 0.2;
    for (let i = 0; i < n; i++) {
      const h = this.nombres[i], p = this.padre[i];
      if (p < 0) {
        this.ma[i] = P('raiz') + golpeA * 0.35;
        this.mx[i] = P('x') + gx; this.my[i] = this.hy[i];
        continue;
      }
      const c = Math.cos(-this.ma[p]), s = Math.sin(-this.ma[p]), dx = this.hx[i] - this.hx[p], dy = this.hy[i] - this.hy[p];
      this.mx[i] = this.mx[p] + dx * c - dy * s;
      this.my[i] = this.my[p] + dx * s + dy * c;
      let a = L.absolutos.includes(h) ? P(h) : this.ma[p] + P(h);
      if (h === 'homA' && this.nombres.includes('brazoA')) a += Math.max(-0.55, Math.min(0.75, corto(P('brazoA')) * 0.35));
      if (h === 'torso' || h === 'pecho' || h === 'cabeza') a += golpeA * (h === 'cabeza' ? 1.1 : 0.6);
      const m = this.muelle[h];
      if (m) { // cuelga: el peso tira hacia abajo, la marcha lo echa atras y los tirones lo sacuden
        const q = L.cuelga[h], meta2 = -q.peso * (1 - 0.8 * (this.cur.tumba ?? 0)) * a + q.viento * Math.min(1.4, this.velX / L.veloz) + Math.sin(this.t * q.ritmo + i) * q.vaiven;
        const k = Math.max(1, Math.ceil(dt / 0.006)), e = dt / k;
        for (let j = 0; j < k; j++) {
          m.v = Math.max(-20, Math.min(20, m.v + ((meta2 - m.a) * q.k - m.v * q.c + this.acel * q.tiron) * e));
          m.a += m.v * e;
        }
        if (m.a > 2.6 || m.a < -2.6) { m.a = Math.max(-2.6, Math.min(2.6, m.a)); m.v = 0; }
        const tira = q.rigido && h === 'cadena' ? Math.max(0, Math.min(1, this.cur.tira ?? 0)) : 0;
        if (q.rigido) a += m.a;
        if (tira > 0) { // latigazo: la cadena sigue el angulo de la pose, medido desde la vertical
          const w = P(h), libre = a - P(h);
          a = w + (corto(libre - w)) * (1 - tira);
          m.a = Math.max(-2.6, Math.min(2.6, corto(a - this.ma[p])));
          m.v *= 1 - tira * 0.5;
        }
      }
      this.ma[i] = a;
    }
    // la mano libre agarra el mango
    if (this.v.agarre && (this.cur.suelta ?? 0) < 0.5) this.agarra(this.v.agarre);

    // 4. pisa el suelo con el pie mas bajo
    let bajo = 9;
    for (const f of this.pies) {
      const c = Math.cos(-this.ma[f.h]), s = Math.sin(-this.ma[f.h]), dx = f.x - this.hx[f.h], dy = f.y - this.hy[f.h];
      bajo = Math.min(bajo, this.my[f.h] + dx * s + dy * c);
    }
    const tumba = this.cur.tumba ?? 0; // al caer deja de sostenerse en los pies
    let suelo = 9;
    if (tumba > 0) for (let i = 0; i < n; i++) if (!NO_LOMO.test(this.nombres[i])) suelo = Math.min(suelo, this.my[i] - L.lomo);
    const sube = -bajo * (1 - tumba) + P('y') - (tumba > 0 ? Math.min(suelo, bajo) * tumba : 0);
    for (let i = 0; i < n; i++) this.my[i] += sube;

    // 5. malla
    const out = this.pos.array as Float32Array, R = this.rest, mira = this.mira;
    for (let k = 0; k < this.piezas.length; k++) {
      const q = this.piezas[k], i = q.hueso, ox = this.hx[i], oy = this.hy[i], m = q.blanda ? this.muelle[this.nombres[i]] : undefined, on = q.blanda ? L.cuelga[this.nombres[i]] : undefined;
      const c0 = Math.cos(-this.ma[i]), s0 = Math.sin(-this.ma[i]), z = k * 0.0006;
      for (let j = q.v0; j < q.v0 + q.n; j++) {
        const dx = R[j * 2] - ox, dy = R[j * 2 + 1] - oy;
        let c = c0, s = s0;
        if (m && on) {
          const d = Math.hypot(dx, dy) / this.largo[k], a = this.ma[i] + m.a * d * (0.45 + 0.55 * d) + Math.sin(this.t * on.ritmo * 1.7 - d * 5.5 + i) * on.vaiven * 1.5 * d;
          c = Math.cos(-a); s = Math.sin(-a);
        }
        out[j * 3] = (this.mx[i] + dx * c - dy * s) * mira;
        out[j * 3 + 1] = this.my[i] + dx * s + dy * c;
        out[j * 3 + 2] = z;
      }
    }
    this.pos.needsUpdate = true;
    const lado = mira >= 0 ? 0 : 1;
    if (lado !== this.lado) {
      this.lado = lado;
      this.geometry.setIndex(this.idx[lado]);
    }
  }

  /** dos huesos (brazoB, manoB) hasta un punto del arma */
  private agarra([gx, gy]: [number, number]): void {
    const N = this.nombres, a = N.indexOf('brazoB'), b = N.indexOf('manoB'), w = N.indexOf('arma'), v = this.v;
    const X = ((gx - v.huesos.raiz[1]) * v.mira) / v.alto, Y = (v.suelo - gy) / v.alto, c = Math.cos(-this.ma[w]), s = Math.sin(-this.ma[w]);
    const tx = this.mx[w] + (X - this.hx[w]) * c - (Y - this.hy[w]) * s, ty = this.my[w] + (X - this.hx[w]) * s + (Y - this.hy[w]) * c;
    const l1 = Math.hypot(this.hx[b] - this.hx[a], this.hy[b] - this.hy[a]), l2 = Math.hypot(X - this.hx[b], Y - this.hy[b]);
    if (l1 <= 1e-4 || l2 <= 1e-4) return;
    const dx = tx - this.mx[a], dy = ty - this.my[a], d = Math.max(1e-4, Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, Math.hypot(dx, dy))));
    const base = Math.atan2(dy, dx), al = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))), codo = base - al;
    this.ma[a] = -(codo - Math.atan2(this.hy[b] - this.hy[a], this.hx[b] - this.hx[a]));
    this.mx[b] = this.mx[a] + Math.cos(codo) * l1; this.my[b] = this.my[a] + Math.sin(codo) * l1;
    this.ma[b] = -(Math.atan2(ty - this.my[b], tx - this.mx[b]) - Math.atan2(Y - this.hy[b], X - this.hx[b]));
  }
  dispose(): void {
    this.geometry.dispose();
  }
}
