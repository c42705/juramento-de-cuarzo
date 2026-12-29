import * as THREE from 'three';
import { VISTAS, type Vista } from '../data/jefesVistas';
import { LIBRETOS, type BossClip, type Libreto, type Pose, type Tramo } from '../data/jefesLibreto';

/**
 * Custodio de varias vistas, sacado de las hojas de referencia (tools/jefes/hoja.py); sus poses y ataques estan en data/jefesLibreto.ts.
 * Perfil, frente y espalda comparten esqueleto: el cuerpo gira de verdad pasando por ellas. Las demas son las poses clave
 * de la hoja, tambien con huesos: el golpe entra en ellas con impulso y se asienta. La figura mide 1 de alto.
 * Un custodio puede traer un juego de vistas propio para la fase I (`<id>_1`).
 */
type Estado = 'reposo' | 'arrodillado' | 'aturdido' | 'guardia';

interface Pieza { hueso: number; blanda: number; v0: number; n: number; /** pieza del arma o colgada de ella: se corrige rigida contra el suelo */ arma: boolean }
interface Malla {
  v: Vista; nombres: string[]; claves: string[]; padre: number[]; piezas: Pieza[]; rest: Float32Array; libre: boolean;
  /** lado del ala respecto a su hueso y punta del arma pintada (respecto al puno) */
  ala: Record<string, number>; punta: [number, number];
  X: number[]; Y: number[]; A: number[];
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
    const inv = w < 0;
    for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) {
      const q = v0 + j * (g + 1) + i, d = q + g + 1;
      if (inv) {
        a.push(q, q + 1, d, d, q + 1, d + 1);
        b.push(q, d, q + 1, d, d + 1, q + 1);
      } else {
        a.push(q, d, q + 1, d, d + 1, q + 1);
        b.push(q, q + 1, d, d, q + 1, d + 1);
      }
    }
    piezas.push({ hueso: nombres.indexOf(h), blanda, v0, n: (g + 1) * (g + 1), arma: false });
  }
  const ala: Record<string, number> = {};
  let punta: [number, number] = [-0.45, 0.14], lejos = 0;
  for (const [h, , x, y, w, alto] of v.piezas) {
    const [, hx, hy] = v.huesos[h];
    if (h.startsWith('ala')) ala[h] = x + w / 2 > hx ? 1 : -1;
    if (h === 'arma') for (const px of [x, x + w]) for (const py of [y, y + alto]) {
      const dx = (px - hx) / v.alto, dy = (hy - py) / v.alto, d = Math.hypot(dx, dy);
      if (d > lejos) { lejos = d; punta = [dx * 0.88, dy * 0.88]; }
    }
  }
  const n = rest.length / 2, nor = new Float32Array(n * 3);
  for (let i = 2; i < nor.length; i += 3) nor[i] = 1;
  const padre = nombres.map((k) => (k === 'pies' && nombres.indexOf('falda') < nombres.indexOf(k) ? nombres.indexOf('falda') : v.huesos[k][0] ? nombres.indexOf(v.huesos[k][0]!) : -1)); // los pies de Maren cuelgan de la falda
  for (const q of piezas) for (let i = q.hueso; i >= 0; i = padre[i]) if (nombres[i] === 'arma') { q.arma = true; break; }
  return {
    v, nombres, claves: [...nombres, 'x', 'y', 'ik', 'agarre', 'alas'], piezas, libre, ala, punta, rest: new Float32Array(rest), padre,
    X: new Array(nombres.length).fill(0), Y: new Array(nombres.length).fill(0), A: new Array(nombres.length).fill(0),
    pos: new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage),
    nor: new THREE.BufferAttribute(nor, 3),
    uv: new THREE.BufferAttribute(new Float32Array(uv), 2),
    idx: [new THREE.BufferAttribute(new Uint16Array(a), 1), new THREE.BufferAttribute(new Uint16Array(b), 1)],
  };
}
const TAU = Math.PI * 2;
const PARES_BRAZOS = [['brazoA', 'manoA'], ['brazoB', 'manoB']] as const;
const PIES = ['pieA', 'pieB'] as const;
/** diferencia de angulos por el camino corto */
const corto = (a: number): number => a - TAU * Math.round(a / TAU);

export class HojaRig {
  readonly geometry = new THREE.BufferGeometry();
  private readonly juegos: { lib: Libreto; mallas: Record<string, Malla> }[] = [];
  private lib!: Libreto;
  private mallas!: Record<string, Malla>;
  private m!: Malla;
  private vista = 'perfil';
  private orbita = 0;
  /** ultima fase, con vistas propias (Furia Abisal de Maren) */
  furia = false;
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
  private aleteo = 0;
  private dtUlt = 0;
  private flotaK = 1;
  /** giro adicional suavizado del arma para no atravesar el suelo durante la caida */
  private armaGiro = 0;
  /** rumbo del cuerpo: 0 izquierda, PI/2 hacia la camara, PI derecha, -PI/2 de espaldas */
  private rumbo = 0;
  private meta = 0;
  private readonly sitio: Record<string, [number, number]> = {};
  private readonly armaRx: number[] = [];
  private readonly armaRy: number[] = [];
  private readonly armaVi: number[] = [];
  mira: 1 | -1 = 1;

  static existe(kind: string): boolean {
    return kind in VISTAS;
  }

  constructor(kind: string) {
    for (const id of [`${kind}_1`, kind]) {
      const f = VISTAS[id], lib = LIBRETOS[id];
      if (!f || !lib) continue;
      const mallas: Record<string, Malla> = {};
      for (const n of Object.keys(f.vistas)) mallas[n] = malla(f.vistas[n], f.atlas, lib.libres.includes(n));
      this.juegos.push({ lib, mallas });
    }
    this.juego(1);
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 2.4);
    this.pon('perfil');
    Object.assign(this.cur, this.lib.quieto.perfil);
    this.colocar('reposo');
  }

  /** vistas y libreto de la fase; devuelve si han cambiado */
  private juego(fase: number): boolean {
    const j = this.juegos[fase > 1 ? this.juegos.length - 1 : 0];
    if (this.lib === j.lib) return false;
    this.lib = j.lib;
    this.mallas = j.mallas;
    return true;
  }

  preparar(c: BossClip, segundos: number): void {
    // si ya estamos preparando justo este golpe, no reiniciarlo
    if (this.clip === c && this.fase === 'w' && this.reloj < this.previo) return;
    this.clip = c;
    this.fase = 'w';
    this.reloj = 0;
    this.previo = Math.max(0.12, segundos - (this.lib.clips[c].pega ?? 0));
  }
  soltar(): void {
    if (!this.clip) return;
    this.fase = 's';
    this.reloj = 0;
    const e = this.lib.clips[this.clip].s.entra;
    if (e) this.salta(e);
  }
  cancelar(): void {
    this.clip = null;
    if (this.cur.arma !== undefined) this.cur.arma = corto(this.cur.arma);
  }
  get preparando(): boolean {
    return this.clip !== null && this.fase === 'w';
  }
  get pega(): number {
    return this.clip ? (this.lib.clips[this.clip].pega ?? 0) : 0;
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
    this.armaGiro = 0;
  }
  get caido(): number {
    return this.caida;
  }
  /** Muerte: 0 entero, 1 todo ceniza; hacia donde sopla el viento (-1 o 1) */
  ceniza = 0;
  viento = 1;
  /** misma cuenta que el sombreado de jefeRig: lo que tiene menos `dureza` que `frente` ya es ceniza */
  private get frente(): number {
    return this.ceniza * 1.6 - 0.2;
  }
  private dureza(x: number, y: number): number {
    return 0.62 - 0.42 * this.viento * x - 0.42 * (y - 0.35);
  }
  /** Un punto al azar del borde que se esta deshaciendo, o null si no lo encuentra */
  borde(): { x: number; y: number } | null {
    const p = this.m.pos.array as Float32Array;
    for (let n = 0; n < 14; n++) {
      const q = this.m.piezas[Math.floor(Math.random() * this.m.piezas.length)], a = (q.v0 + Math.floor(Math.random() * q.n)) * 3, b = (q.v0 + Math.floor(Math.random() * q.n)) * 3, k = 0.25 + Math.random() * 0.5;
      const x = p[a] + (p[b] - p[a]) * k, y = p[a + 1] + (p[b + 1] - p[a + 1]) * k;
      if (Math.abs(this.dureza(x, y) - this.frente) < 0.14) return { x, y };
    }
    return null;
  }
  get atacando(): BossClip | null {
    return this.clip;
  }
  get vistaActual(): string {
    return this.vista;
  }
  private dirM(): number {
    return this.vista === 'neutral' || this.vista === 'frente' || this.vista === 'espalda' || this.vista === 'canaliza' || this.vista === 'furia' ? 1 : this.mira;
  }
  /** Posicion de un hueso (o 'filo') en alturas de la figura, relativa a sus pies; ya volteada. */
  punto(h: string): { x: number; y: number } {
    const p = this.sitio[h] ?? [0, 0.6];
    return { x: p[0] * this.ancho * this.dirM(), y: p[1] };
  }
  dispose(): void {
    this.geometry.dispose();
  }

  private salta(p: Pose): void {
    this.cur = { ...p };
    this.vel = {};
  }

  private pon(n: string): void {
    this.vista = n;
    this.m = this.mallas[n];
    this.geometry.setAttribute('position', this.m.pos);
    this.geometry.setAttribute('normal', this.m.nor);
    this.geometry.setAttribute('uv', this.m.uv);
    this.lado = -2;
    this.armaGiro = 0;
  }

  update(dt: number, o: { metros: number; dirX: number; dirZ?: number; talla: number; estado: Estado; fase: number }): void {
    this.t += dt;
    if (this.juego(o.fase)) {
      this.clip = null;
      this.pon(this.mallas[this.vista] ? this.vista : 'frente');
    }
    const lib = this.lib;
    this.orbita += dt * (this.clip === 'conjuro' ? 5 : this.clip ? 2.6 : 1.1);
    this.reloj += dt;
    this.dtUlt = dt;
    this.rugir = Math.max(0, this.rugir - dt);
    if (this.caida > 0) this.caida += dt;
    const vel = dt > 0 ? o.metros / dt : 0;
    this.inercia += (Math.min(1, vel / 3) - this.inercia) * Math.min(1, dt * 7);
    this.paso += (o.metros / Math.max(1.2, o.talla * 0.62)) * TAU;
    this.golpe *= Math.exp(-7.5 * dt);
    const roto = o.estado === 'arrodillado' || o.estado === 'aturdido';
    if (this.clip && (roto || o.estado === 'guardia')) this.cancelar();
    const c = this.clip ? lib.clips[this.clip] : null;
    if (c && this.fase === 's' && this.reloj > c.dura) this.cancelar();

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
    const tramo = this.clip ? lib.clips[this.clip][this.fase] : null;
    const ver = (q: Tramo): string => (this.furia && q.furia) || q.vista!;
    const girando = Math.abs(corto(this.meta - this.rumbo)) > 0.15;
    const lento = this.inercia < (this.vista === 'perfil' ? 0.12 : 0.3) && !girando;
    const der = this.caida > 0 && lib.derrumbe && this.caida < lib.derrumbe[lib.derrumbe.length - 1][0];
    let vista = Math.abs(cr) > 0.7 ? (lib.parado && lento && !this.clip && o.estado !== 'guardia' ? lib.parado : 'perfil') : sr > 0 ? 'frente' : 'espalda', libre = true;
    if (der) { vista = 'perfil'; libre = true; }
    else if (this.caida > 0 || roto) { vista = lib.cae; libre = false; }
    else if (this.rugir > 0) { vista = ver(lib.rugido); libre = false; }
    else if (tramo?.vista) { vista = ver(tramo); libre = false; }
    if (Math.abs(cr) > 0.3) this.mira = cr > 0 ? 1 : -1;
    const giro = libre && !der ? Math.max(Math.abs(cr), Math.abs(sr)) : 1; // 0.71 entre vista y vista: el cuerpo se estrecha al girar
    this.ancho = 0.35 + 0.65 * giro ** 1.6;

    let pose: Pose = lib.quieto[vista] ?? {};
    let w = 8, z = 0.8;
    if (der) {
      pose = (lib.derrumbe!.find(([s]) => this.caida < s) ?? lib.derrumbe![lib.derrumbe!.length - 1])[1];
      w = 13; z = 0.86;
    } else if (this.rugir > 0) pose = lib.rugido.pose;
    else if (tramo) {
      pose = (vista === 'frente' && tramo.frente) || (vista === 'espalda' && tramo.espalda) || tramo.pose;
      if (this.fase === 'w') { w = Math.max(8, 3.4 / this.previo + 4); z = 0.95; }
      else { w = o.talla > 3 ? 24 : 29; z = this.mallas[vista].libre ? 0.64 : 0.68; }
    } else if (o.estado === 'guardia' && vista === 'perfil') pose = lib.guardia;
    else if (vista === 'perfil' && this.inercia > 0.3) pose = lib.andar;
    if (vista !== this.vista) {
      const antes = this.m.libre;
      this.pon(vista);
      if (!(tramo && this.fase === 's' && tramo.entra)) {
        // entre vistas articuladas se conserva el impulso del asta; el resto arranca cerca de su sitio
        const arma = this.cur.arma, cae = !der && (roto || this.caida > 0);
        this.salta(cae ? { torso: this.caida > 0 ? -0.18 : -0.3, cabeza: this.caida > 0 ? -0.16 : -0.3, y: this.caida > 0 ? 0.03 : 0.1 } : tramo?.entra ?? pose);
        if (antes && this.m.libre && arma !== undefined && !this.clip) this.cur.arma = arma * 0.5 + (pose.arma ?? 0) * 0.5;
      }
    }
    const claves = this.m.claves;
    const sub = Math.max(1, Math.ceil(dt / 0.012)), h = dt / sub;
    for (let s = 0; s < sub; s++) for (const k of claves) {
      const v = this.vel[k] ?? 0, q = this.cur[k] ?? 0, r = k === 'arma' && this.m.libre ? 0.86 : 1;
      const diff = k === 'arma' && this.m.libre && !this.clip ? corto((pose[k] ?? 0) - q) : (pose[k] ?? 0) - q;
      this.vel[k] = v + (w * r * w * r * diff - 2 * z * w * r * v) * h;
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
    const flota = this.lib.flota ?? 0, bate = estado === 'aturdido' || estado === 'arrodillado' || caido ? 0 : 1, compas = 2.1 + fase * 0.35 + and * 2.4;
    this.aleteo += compas * Math.min(0.05, this.dtUlt);
    const alaAng = (c.alas ?? 0) + (Math.sin(this.aleteo) * (0.09 + 0.05 * and) - lat * 0.02) * bate + (bate ? 0 : -0.12 + resp * 0.02);
    for (const k in this.m.ala) e[k] = alaAng * this.m.ala[k];
    e.pelo = Math.sin(t * 1.9) * 0.05 + 0.12 * and - lat * 0.03; e.venda = Math.sin(t * 2.3) * 0.09 + 0.1 * and - lat * 0.05 + g * 0.3;
    const kCapa = this.vista === 'rodilla' ? 0.15 : 1;
    e.capa = (e.faldaT ?? 0) * kCapa; e.capaB = -(e.faldaT ?? 0) * kCapa;
    const flotaMeta = bate && (libre || (this.vista !== 'ataque' && this.vista !== 'rodilla')) ? 1 : 0;
    this.flotaK += (flotaMeta - this.flotaK) * Math.min(1, Math.max(0.016, this.dtUlt) * 10);
    const sube = flota * this.flotaK * (1 + 0.45 * Math.sin(t * 1.6));
    const P = v.huesos, X = this.m.X, Y = this.m.Y, A = this.m.A, [, rx, ry] = P.raiz;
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
        Y[i] = (v.suelo - ry) * esc + (c.y ?? 0) + sube;
        A[i] = a;
        continue;
      }
      let ang = A[padre[i]] + a;
      if (k.startsWith('sat')) { // cristales en orbita alrededor del cuerpo
        const f = this.orbita + 'ABCD'.indexOf(k[3]) * (TAU / 4), radio = 0.5 + 0.2 * (this.clip === 'conjuro' ? 1 : 0);
        X[i] = X[0] + Math.cos(f) * radio;
        Y[i] = 0.66 + (c.y ?? 0) + Math.sin(f * 2 + 1) * 0.07 + Math.sin(f) * -0.05;
        A[i] = Math.sin(f) * 0.35;
        continue;
      }
      if (k === 'incensario') ang = Math.sin(t * 2.2) * 0.09 - (this.vel.arma ?? 0) * 0.035 - (this.vel.x ?? 0) * 0.3 + 0.18 * and; // cuelga: siempre a plomo
      if (k === 'arma' && libre) ang = a;
      else if (k.startsWith('pie') && k.length === 4 && libre) ang *= 0.25; // la planta busca el suelo
      de(i, ang);
      if (k === 'roca') { X[i] = (P.roca[1] - rx) * esc; Y[i] = (v.suelo - P.roca[2]) * esc; A[i] = 0; }
      if (k.startsWith('muslo')) Y[i] += alza(k) * 0.02;
      if (k.startsWith('pierna')) Y[i] += alza(k) * 0.05;
    }
    // en vistas pintadas donde las manos cuelgan del arma, el brazo superior gira hacia su mano para no abrir hueco en el codo
    if (!libre) for (const [bN, mN] of PARES_BRAZOS) {
      const iB = H.indexOf(bN), iM = H.indexOf(mN);
      if (iB >= 0 && iM >= 0 && P[mN][0] === 'arma') {
        const rdx = (P[mN][1] - P[bN][1]) * esc, rdy = (P[bN][2] - P[mN][2]) * esc;
        const tdx = X[iM] - X[iB], tdy = Y[iM] - Y[iB];
        if (Math.hypot(rdx, rdy) > 1e-4 && Math.hypot(tdx, tdy) > 1e-4) {
          A[iB] = corto(Math.atan2(tdy, tdx) - Math.atan2(rdy, rdx));
        }
      }
    }
    // la mano libre sujeta el asta
    const ik = c.ik ?? 0, iA = H.indexOf('arma'), iS = H.indexOf('brazoB'), iE = H.indexOf('manoB'), iP = H.indexOf('punoB');
    if (libre && ik > 0.02 && iE >= 0 && iP >= 0) {
      const u = c.agarre ?? 0.2, tx = X[iA] - Math.sin(A[iA]) * u, ty = Y[iA] + Math.cos(A[iA]) * u;
      const v1x = (P.manoB[1] - P.brazoB[1]) * esc, v1y = (P.brazoB[2] - P.manoB[2]) * esc, v2x = (P.punoB[1] - P.manoB[1]) * esc, v2y = (P.manoB[2] - P.punoB[2] - 11) * esc;
      const L1 = Math.hypot(v1x, v1y), L2 = Math.hypot(v2x, v2y);
      if (L1 > 1e-4 && L2 > 1e-4) {
        const dx = tx - X[iS], dy = ty - Y[iS], D = Math.max(1e-4, Math.min(L1 + L2 - 1e-3, Math.max(Math.abs(L1 - L2) + 1e-3, Math.hypot(dx, dy))));
        const base = Math.atan2(dy, dx), al = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)))), h1 = base + al; // codo hacia atras y abajo
        const ex = Math.cos(h1) * L1, ey = Math.sin(h1) * L1, h2 = Math.atan2(Math.sin(base) * D - ey, Math.cos(base) * D - ex), peso = Math.min(1, ik);
        A[iS] += corto(h1 - Math.atan2(v1y, v1x) - A[iS]) * peso;
        const antes = A[iE];
        de(iE, antes + corto(h2 - Math.atan2(v2y, v2x) - antes) * peso);
        de(iP, A[iE]);
        const iH = H.indexOf('homB');
        if (iH >= 0) A[iH] = A[padre[iH]] + (A[iS] - A[padre[iS]]) * 0.4;
      }
    }
    // el pie mas bajo pisa siempre el suelo
    if (libre && P.pieA) {
      let bajo = 9;
      for (const k of PIES) {
        const i = H.indexOf(k), alto = (v.suelo - P[k][2]) * esc;
        bajo = Math.min(bajo, Y[i] - alto - Math.abs(Math.sin(A[i])) * 0.05);
      }
      for (let i = 0; i < n; i++) if (!H[i].startsWith('sat')) Y[i] -= bajo - (c.y ?? 0);
    }
    for (let i = 0; i < n; i++) this.sitio[H[i]] = [X[i], Y[i]];
    const [ux, uy] = libre ? [0, this.lib.filo] : this.m.punta, cA = Math.cos(A[iA]), sA = Math.sin(A[iA]);
    this.sitio.filo = [X[iA] + ux * cA - uy * sA, Y[iA] + ux * sA + uy * cA];

    const pos = this.m.pos.array as Float32Array, r = this.m.rest, mx = this.ancho * this.dirM(), sopla = caido ? Math.min(1, Math.max(0, (this.caida - 1.7) / 1.2)) : 0, vl = this.viento * (mx >= 0 ? 1 : -1);
    const derrumbe = caido && this.lib.derrumbe && this.caida < this.lib.derrumbe[this.lib.derrumbe.length - 1][0];
    this.m.piezas.forEach((q, k) => {
      const i = q.hueso, orb = H[i].startsWith('sat') ? this.orbita + 'ABCD'.indexOf(H[i][3]) * (TAU / 4) : 0, sat = orb ? (Math.sin(orb) >= 0 ? 1 : -1) : 0;
      const [, hx, hy] = P[H[i]], C = Math.cos(A[i]), S = Math.sin(A[i]);
      const arranca = this.ceniza > 0 ? Math.max(0, this.frente - this.dureza(X[i] * mx, Y[i]) + 0.12) : 0;
      const brota = H[i] === 'roca' && !caido ? Math.min(1, 0.55 + this.reloj * 6) : 1; // los cristales brotan del suelo sin flotar sueltos
      const brotaX = H[i] === 'roca' && !caido ? 0.75 + 0.25 * brota : 1;
      for (let j = q.v0; j < q.v0 + q.n; j++) {
        const dx = (r[j * 2] - hx) * esc * brotaX, dy = (hy - r[j * 2 + 1]) * esc * brota;
        let co = C, si = S;
        if (q.blanda === 2) { // ala: la punta va con retraso
          const d = Math.hypot(dx, dy), b = A[i] + this.m.ala[H[i]] * d * d * (Math.sin(this.aleteo - 1.1) * 0.22 * bate - (this.vel.alas ?? 0) * 0.05) * 1.6;
          co = Math.cos(b);
          si = Math.sin(b);
        } else if (q.blanda) {
          const d = Math.hypot(dx, dy), rTela = this.vista === 'rodilla' ? 0.25 : 1, f = d * d * (Math.sin(t * 2.7 - d * 9 + k) * 0.8 + and * 1.1 + g * 1.4 - lat * 0.2), b = A[i] + 0.42 * rTela * Math.tanh((f + vl * sopla * d * 1.1) / 0.42); // la tela larga no se retuerce
          co = Math.cos(b);
          si = Math.sin(b);
        }
        let vx = X[i] + dx * co - dy * si, vy = Y[i] + dx * si + dy * co;
        if (q.blanda === 1 && vy < 0) vy = 0; // la capa/falda apoyada en el suelo no atraviesa y = 0
        if (arranca > 0) { // la pieza se suelta y el viento la arrastra mientras se deshace
          const ex = vx - X[i], ey = vy - Y[i], a = -vl * arranca * (0.5 + (k % 3) * 0.3), C2 = Math.cos(a), S2 = Math.sin(a);
          vx = X[i] + ex * C2 - ey * S2 + vl * arranca * arranca * (0.9 + (k % 4) * 0.2);
          vy = Math.max(0.005, Y[i] + ex * S2 + ey * C2 + arranca * arranca * (0.25 + (k % 5) * 0.08));
        }
        if (derrumbe && H[i] === 'pies') { vx = X[0]; vy = 0.5; } // los pies de Maren se ocultan dentro del cuerpo al desplomarse
        if (caido && vy < -0.01 && !q.arma) vy = -0.01; // telas y demas piezas: recorte; el arma se corrige entera abajo
        pos[j * 3] = vx * mx;
        pos[j * 3 + 1] = vy;
        pos[j * 3 + 2] = sat ? (sat > 0 ? 0.045 : -0.02) : k * 0.00036; // junto: si no, la silueta de oclusion asoma entre piezas
      }
    });
    // el arma y lo que cuelga de ella (manos, incensario) se apoyan en el suelo como una pieza rigida
    if (caido && iA >= 0) {
      const Px = X[iA] * mx, Py = Y[iA], rx = this.armaRx, ry = this.armaRy, vi = this.armaVi;
      rx.length = 0; ry.length = 0; vi.length = 0;
      for (const q of this.m.piezas) if (q.arma) for (let j = q.v0; j < q.v0 + q.n; j++) { vi.push(j); rx.push(pos[j * 3] - Px); ry.push(pos[j * 3 + 1] - Py); }
      if (vi.length) {
        const bajo = (d: number): number => { const c = Math.cos(d), s = Math.sin(d); let m = 9; for (let z = 0; z < rx.length; z++) m = Math.min(m, rx[z] * s + ry[z] * c); return Py + m; };
        let meta = 0;
        if (bajo(0) < 0) {
          const m0 = bajo(0), e = 0.002, lp = bajo(e), lm = bajo(-e);
          if (lp > m0 + 1e-9 || lm > m0 + 1e-9) {
            const dir = lp > lm ? 1 : lp < lm ? -1 : (this.armaGiro >= 0 ? 1 : -1);
            let best = 0, bm = m0, prev = m0;
            for (let k = 1; k <= 110; k++) { // sube hasta el primer maximo local (el arma mas horizontal)
              const d = dir * 0.03 * k, m = bajo(d);
              if (m < prev - 1e-7) break;
              prev = m; if (m > bm) { bm = m; best = d; }
            }
            let a = best - 0.03, b = best + 0.03;
            for (let it = 0; it < 12; it++) { const m1 = a + (b - a) * 0.382, m2 = a + (b - a) * 0.618; if (bajo(m1) < bajo(m2)) a = m1; else b = m2; }
            const pico = (a + b) / 2;
            if (bajo(pico) >= 0) { // solo el giro justo para no perforar el suelo
              let lo = 0, hi = pico;
              for (let it = 0; it < 14; it++) { const mid = (lo + hi) / 2; if (bajo(mid) >= 0) hi = mid; else lo = mid; }
              meta = hi;
            } else meta = pico;
          }
        }
        this.armaGiro += corto(meta - this.armaGiro) * Math.min(1, this.dtUlt * 20);
        const c = Math.cos(this.armaGiro), s = Math.sin(this.armaGiro), sube = Math.max(0, -bajo(this.armaGiro));
        for (let z = 0; z < vi.length; z++) {
          const j = vi[z], x = rx[z], y = ry[z];
          pos[j * 3] = Px + x * c - y * s;
          pos[j * 3 + 1] = Py + x * s + y * c + sube;
        }
      }
    }
    this.m.pos.needsUpdate = true;
    const lado = mx >= 0 ? 0 : 1;
    if (lado !== this.lado) {
      this.lado = lado;
      this.geometry.setIndex(this.m.idx[lado]);
    }
  }
}
