import * as THREE from 'three';
import { ATLAS_INTERIOR as AT, PIEZAS_INTERIOR as PZ, type PiezaInterior } from '../../data/interiorAtlas';
import { CASILLA, LADO, type Plano, type Tema } from '../../data/mazmorras';
import type { ZoneId } from '../../types';
import type { Deco } from '../scenery';
import type { Obra } from './comun';

/** Viste las mazmorras por dentro: zocalos, columnas, cornisas, lo que cuelga de las paredes, alfombras y muebles.
 *  Los dibujos salen de tools/mundo/interiores.py; aqui solo se colocan. Nada de esto cambia por donde se pasa. */
type TemaInterior = 'brasa' | 'escarcha' | 'cuarzo';
export const ALTO = 1.5;
export const ALTO2 = 3;
const centro = (i: number): number => (i - LADO / 2 + 0.5) * CASILLA;
const BLANCO = new THREE.Color(1, 1, 1);

/** Junta las laminas del atlas en dos mallas: las que dan sombra (de pie) y las planas */
export class Laminas {
  private readonly q = [0, 1].map(() => ({ p: [] as number[], n: [] as number[], u: [] as number[], c: [] as number[] }));
  constructor(private readonly deco: Deco, private readonly group: THREE.Group) {}

  private cuad(i: number, n: PiezaInterior, v: Array<[number, number, number]>, nor: [number, number, number], col: THREE.Color, corte = 1): void {
    const [x, y, w, h] = PZ[n], a = x / AT.w, b = (x + w) / AT.w, t = 1 - y / AT.h, s = 1 - (y + h * corte) / AT.h, Q = this.q[i], uv = [[a, s], [b, s], [b, t], [a, t]];
    for (const k of [0, 1, 2, 0, 2, 3]) { Q.p.push(...v[k]); Q.n.push(...nor); Q.u.push(...uv[k]); Q.c.push(col.r, col.g, col.b); }
  }
  static mide(n: PiezaInterior): [number, number] {
    return [PZ[n][2] * AT.px, PZ[n][3] * AT.px];
  }
  /** Colgada de una pared que mira al sur; y es el canto de abajo */
  pared(n: PiezaInterior, x: number, y: number, z: number, espejo = false, col = BLANCO): void {
    const [w, h] = Laminas.mide(n), e = espejo ? -1 : 1;
    this.cuad(1, n, [[x - (e * w) / 2, y, z], [x + (e * w) / 2, y, z], [x + (e * w) / 2, y + h, z], [x - (e * w) / 2, y + h, z]], [0, 0, 1], col);
  }
  /** De pie sobre el suelo, echada un poco hacia atras como los arboles */
  pie(n: PiezaInterior, x: number, z: number, y = 0, espejo = false, col = BLANCO): void {
    const [w, h] = Laminas.mide(n), e = espejo ? -1 : 1, H = h * 1.098, dy = H * Math.cos(0.36), dz = -H * Math.sin(0.36);
    this.cuad(0, n, [[x - (e * w) / 2, y, z], [x + (e * w) / 2, y, z], [x + (e * w) / 2, y + dy, z + dz], [x - (e * w) / 2, y + dy, z + dz]], [0.2, 0.75, 0.63], col);
  }
  /** Tendida en el suelo; giro en cuartos de vuelta. corte: parte del dibujo que se usa, desde arriba */
  suelo(n: PiezaInterior, x: number, z: number, giro = 0, y = 0.012, k = 1, col = BLANCO, corte = 1): void {
    const [w, h] = Laminas.mide(n), a = (w * k) / 2, b = (h * k * corte) / 2, c = Math.round(Math.cos((giro * Math.PI) / 2)), s = Math.round(Math.sin((giro * Math.PI) / 2));
    this.cuad(1, n, ([[-a, b], [a, b], [a, -b], [-a, -b]] as const).map(([u, v]) => [x + u * c + v * s, y, z - u * s + v * c] as [number, number, number]), [0, 1, 0], col, corte);
  }
  /** Alfombra recta de (x0,z0) a (x1,z1), con flecos en las puntas */
  alfombra(n: 'alfombra' | 'alfombra_azul' | 'alfombra_morada', x0: number, z0: number, x1: number, z1: number, y = 0.014): void {
    const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, largo = Laminas.mide(n)[1], giro = dz ? 0 : 1, fl = Laminas.mide(`${n}_fleco`)[1] / 2;
    const [ax, az, sx, sz] = dx + dz > 0 ? [x0, z0, dx, dz] : [x1, z1, -dx, -dz];
    for (let a = 0; a < L - 0.01; a += largo) { const l = Math.min(largo, L - a); this.suelo(n, ax + sx * (a + l / 2), az + sz * (a + l / 2), giro, y, 1, BLANCO, l / largo); }
    this.suelo(`${n}_fleco`, ax + sx * (L + fl), az + sz * (L + fl), giro, y);
    this.suelo(`${n}_fleco`, ax - sx * fl, az - sz * fl, giro + 2, y);
  }
  cierra(): void {
    this.q.forEach((Q, i) => {
      if (!Q.p.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(Q.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(Q.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(Q.u, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(Q.c, 3));
      const m = new THREE.Mesh(g, this.deco.laminas);
      m.castShadow = !i;
      m.receiveShadow = m.userData.own = true;
      this.group.add(m);
    });
  }
}

/** Aro de piedras a ras de suelo, cada una de su largo; por defecto queda bajo los avisos de ataque (0,06) */
export function bordillo(deco: Deco, x: number, z: number, R: number, alto = 0.036, ancho = 0.36, mat: 'cantera' | 'muro' = 'cantera'): void {
  const n = Math.round((2 * Math.PI * R) / 0.86);
  for (let i = 0; i < n; i++) {
    const v = Math.abs(Math.sin(i * 12.9898 + R) * 43758.5453) % 1, a = ((i + (v - 0.5) * 0.2) / n) * Math.PI * 2, l = (2 * Math.PI * R) / n;
    deco.bloque(mat, l * (0.9 + v * 0.06), alto + v * 0.02, ancho * (0.94 + v * 0.12), x + Math.sin(a) * R, (alto + v * 0.02) / 2, z + Math.cos(a) * R, 0, a);
  }
}

type Tramo = [number, number, number, number];
/** Lo que se tiende en el suelo de cada mazmorra: alfombras de punta a punta y sellos grabados (x, z, escala) */
const SUELOS: Partial<Record<ZoneId, { alfombra: 'alfombra' | 'alfombra_azul' | 'alfombra_morada'; tramos: Tramo[]; sellos: Array<[number, number, number]>; aros?: Array<[number, number, number]> }>> = {
  cripta_ceniza: { alfombra: 'alfombra', tramos: [[7.4, 0, 17.6, 0], [-17.4, 0, -10.4, 0], [0, -17.4, 0, -9.6]], sellos: [[0, 13, 1]], aros: [[0, 0, 4.85]] },
  capilla_escarcha: { alfombra: 'alfombra_azul', tramos: [[0, -17, 0, 5.6], [0, 10.4, 0, 14]], sellos: [[-17, -5, 0.9], [17, -5, 0.9]] },
  claustro_juicio: { alfombra: 'alfombra_morada', tramos: [[-11, -14.6, -11, 13.6], [11, -14.6, 11, 9.6], [-8.6, -15, -2.6, -15], [0.8, -15, 8.6, -15], [-8.6, 15, -0.8, 15]], sellos: [], aros: [[0, 1, 5.2]] },
};
/** Por tema, lo que se alterna en el muro alto: [abajo, arriba] con su altura */
const ALTAS: Record<TemaInterior, Array<Array<[PiezaInterior, number]>>> = {
  brasa: [[['nicho', 0.36], ['nicho_urna', 1.62]], [['nicho_urna', 0.36], ['nicho', 1.66]], [['nicho', 0.36], ['nicho', 1.66]]],
  escarcha: [[['vidriera', 1.05]], [['pendon_azul', 1.2]], [['vidriera_rota', 1.05]], [['pendon_azul', 1.2]]],
  cuarzo: [[['estante', 0.02], ['cadena', 1.55]], [['pendon', 1.1]], [['estante', 0.02]], [['pendon', 1.1]]],
};

export function visteInterior(o: Obra, plano: Plano, muro: (c: number, r: number) => boolean, fondo: (c: number, r: number) => boolean, alta: (c: number, r: number) => boolean, color: number): { mueble: (c: number, r: number) => void; pilar: (x: number, z: number) => boolean; cierra: () => void } {
  const { deco, group } = o, tema = plano.tema as TemaInterior, lam = new Laminas(deco, group), tinte = new THREE.Color(color).lerp(BLANCO, 0.25);
  const azar = (c: number, r: number, k = 0): number => { const v = Math.sin(c * 127.1 + r * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };

  // columnas: cuadradas en la cripta, ochavadas en la capilla y redondas en el claustro
  const columna = (x: number, z: number, h: number, k = 1): void => {
    deco.bloque('cantera', 0.62 * k, 0.3, 0.62 * k, x, 0.15, z);
    if (tema === 'brasa') deco.bloque('cantera', 0.44 * k, h - 0.3, 0.44 * k, x, 0.3 + (h - 0.3) / 2, z);
    else {
      deco.cilindro('cantera', 0.29 * k, 0.27 * k, 0.12, x, 0.3, z, tema === 'escarcha' ? 8 : 12);
      deco.cilindro('cantera', 0.235 * k, 0.2 * k, h - 0.42, x, 0.42, z, tema === 'escarcha' ? 8 : 12);
      deco.cilindro('cantera', 0.21 * k, 0.32 * k, 0.2, x, h - 0.14, z, tema === 'escarcha' ? 8 : 12);
    }
    deco.bloque('cantera', 0.66 * k, 0.16, 0.66 * k, x, h + 0.12, z);
  };

  for (let r = 0; r < LADO; r++) for (let c = 0; c < LADO; c++) {
    if (!muro(c, r)) continue;
    const x = centro(c), z = centro(r), libre = (a: number, b: number): boolean => c + a >= 0 && c + a < LADO && r + b >= 0 && r + b < LADO && !muro(c + a, r + b), h = alta(c, r) ? ALTO2 : ALTO;
    // zocalo corrido y, a media altura del muro alto, una imposta
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (libre(a, b)) {
      const w = a ? 0.14 : 2, d = a ? 2 : 0.14;
      deco.bloque('cantera', w, 0.24, d, x + a * 1.05, 0.12, z + b * 1.05);
      if (h > ALTO && !(tema === 'cuarzo' && b)) deco.bloque('cantera', a ? 0.1 : 2, 0.1, a ? 2 : 0.1, x + a * 1.03, tema === 'escarcha' ? 0.95 : 1.55, z + b * 1.03);
    }
    // columna en cada esquina que sale al pasillo
    for (const a of [-1, 1]) for (const b of [-1, 1]) if (libre(a, 0) && libre(0, b)) columna(x + a * 0.93, z + b * 0.93, b > 0 ? h : ALTO);
    // muros de lado: una pilastra cada dos casillas
    for (const a of [-1, 1]) if (libre(a, 0) && muro(c, r + 1) && libre(a, 1) && r % 2) columna(x + a * 0.98, z + 1, ALTO, 0.8);
    if (!fondo(c, r)) {
      if (libre(0, 1) && !muro(c, r - 1)) { // tabique bajo
        if (tema === 'brasa' && azar(c, r) < 0.4) lam.pared('nicho', x, 0.28, z + 1.03, azar(c, r, 1) < 0.5);
        if (tema === 'escarcha') lam.pared('carambanos', x, ALTO - 0.62, z + 1.09);
      }
      continue;
    }
    // muro del fondo: columna cada dos casillas y, entre ellas, lo propio del lugar
    let ini = c; while (fondo(ini - 1, r)) ini--;
    let fin = c; while (fondo(fin + 1, r)) fin++;
    const i = c - ini, F = z + 1.03;
    if (i % 2 === 0 && i) columna(x - 1, z + 0.98, ALTO2, 0.85);
    if (c === ini && !libre(-1, 0)) columna(x - 0.94, z + 0.98, ALTO2, 0.85);
    if (c === fin && !libre(1, 0)) columna(x + 0.94, z + 0.98, ALTO2, 0.85);
    const L = ALTAS[tema], pieza = L[(i + r) % L.length];
    for (const [n, y] of pieza) lam.pared(n, x + (n === 'cadena' ? 0.8 : 0), y, F, azar(c, r, 2) < 0.5 && !n.startsWith('pendon'));
    if (tema === 'escarcha') { lam.pared('carambanos', x, ALTO2 - 0.66, z + 1.1, i % 2 > 0); if (azar(c, r, 3) < 0.6) lam.suelo('nieve', x + azar(c, r, 4) - 0.5, z + 1.42, 0, 0.013); }
    if (tema === 'brasa' && i % 2 === 0 && i) lam.pared('antorcha', x - 1, 1.3, z + 1.24);
    if (c === ini && tema !== 'escarcha') lam.pared('tela', x - 0.48, ALTO2 - 0.86, F + 0.02);
  }

  // trastos pegados a las paredes, donde no estorban
  const TRASTOS: Record<TemaInterior, PiezaInterior[]> = { brasa: ['huesos', 'urna', 'velas', 'cascote', 'huesos'], escarcha: ['velas', 'cascote', 'cascote'], cuarzo: ['libros', 'velas', 'cascote', 'libros'] };
  for (let r = 1; r < LADO - 1; r++) for (let c = 1; c < LADO - 1; c++) {
    if (plano.mapa[r][c] !== '.' || azar(c, r, 5) > 0.42) continue;
    const a = muro(c - 1, r) ? -1 : muro(c + 1, r) ? 1 : 0;
    if (!a || (!muro(c, r - 1) && azar(c, r, 6) > 0.5)) continue;
    const L = TRASTOS[tema];
    lam.pie(L[Math.floor(azar(c, r, 7) * L.length)], centro(c) + a * 0.5, centro(r) + (muro(c, r - 1) ? -0.45 : 0.3), 0, a > 0);
  }

  const S = SUELOS[o.zoneId];
  for (const t of S?.tramos ?? []) lam.alfombra(S!.alfombra, ...t);
  for (const [x, z, k] of S?.sellos ?? []) lam.suelo('sello', x, z, 0, 0.02, k, tinte);

  for (const [x, z, R] of S?.aros ?? []) bordillo(deco, x, z, R);

  const mueble = (c: number, r: number): void => {
    const x = centro(c), z = centro(r), v = azar(c, r, 8);
    deco.sombra(x, z, 0.95);
    if (tema === 'brasa') {
      // sarcofago de cabeza al norte, con la tapa corrida en algunos
      deco.bloque('muro', 1.5, 0.2, 1.86, x, 0.1, z);
      deco.bloque('cantera', 1.16, 0.56, 1.56, x, 0.48, z);
      const g = v < 0.45 ? 0.13 : 0, dx = v < 0.45 ? 0.16 : 0;
      deco.bloque('cantera', 1.34, 0.14, 1.74, x + dx, 0.83, z, 0, g);
      deco.bloque('cantera', 0.98, 0.1, 1.36, x + dx, 0.95, z, 0, g);
      for (const k of [0.42, 0.24]) deco.bloque(k > 0.3 ? 'hierro' : 'cantera', k, k > 0.3 ? 0.06 : 0.1, k, x + dx, 1.02, z - 0.1, 0, g + Math.PI / 4); // el rombo de cuarzo de la orden
      lam.pie('velas', x + (v < 0.5 ? -0.3 : 0.3), z + 0.99, 0);
    } else if (tema === 'escarcha') {
      // dos bancos mirando al norte
      for (const d of [-0.42, 0.52]) {
        deco.bloque('madera', 1.84, 0.1, 0.42, x, 0.42, z + d);
        deco.bloque('madera', 1.84, 0.5, 0.09, x, 0.68, z + d + 0.22);
        for (const a of [-0.88, 0.88]) deco.bloque('puerta', 0.1, 0.98, 0.54, x + a, 0.49, z + d + 0.02);
      }
      if (v < 0.6) lam.suelo('nieve_chica', x + v - 0.3, z + 0.5, 0, 0.475);
    } else {
      // atril de piedra con libro abierto y vela
      deco.bloque('cantera', 1.3, 0.16, 1.3, x, 0.08, z);
      deco.bloque('cantera', 1.0, 0.14, 1.0, x, 0.23, z);
      deco.cilindro('cantera', 0.3, 0.2, 0.62, x, 0.3, z, 8);
      deco.bloque('puerta', 0.96, 0.1, 0.7, x, 0.97, z);
      deco.bloque('yeso', 0.36, 0.06, 0.5, x - 0.19, 1.05, z, 0.12);
      deco.bloque('yeso', 0.36, 0.06, 0.5, x + 0.19, 1.05, z, -0.12);
      lam.pie('velas', x + (c < 11 ? 0.72 : -0.72), z + 0.5);
      lam.pie('libros', x + (c < 11 ? -0.55 : 0.55), z + 0.72, 0, c > 10);
    }
  };
  // el farol de cada lugar; con false se queda el pilar de sillares de siempre
  const pilar = (x: number, z: number): boolean => {
    if (tema === 'brasa') return false;
    const L = tema === 'escarcha' ? 8 : 14;
    deco.bloque('cantera', 1.04, 0.2, 1.04, x, 0.1, z);
    deco.cilindro('cantera', 0.44, 0.36, 0.2, x, 0.2, z, L);
    deco.cilindro('cantera', 0.3, 0.25, 1.3, x, 0.4, z, L);
    deco.cilindro('cantera', 0.27, 0.44, 0.22, x, 1.7, z, L);
    deco.bloque('cantera', 0.8, 0.12, 0.8, x, 1.98, z);
    for (const a of [-1, 1]) for (const b of [-1, 1]) deco.bloque('hierro', 0.045, 0.46, 0.045, x + a * 0.19, 2.27, z + b * 0.19);
    deco.cilindro('hierro', 0.31, 0.03, 0.3, x, 2.5, z, tema === 'escarcha' ? 4 : 8);
    if (tema === 'escarcha') { lam.pie('velas', x + 0.7, z + 0.5); lam.suelo('nieve_chica', x - 0.3, z + 0.72, 0, 0.013); }
    deco.sombra(x, z, 0.62);
    return true;
  };
  return { mueble, pilar, cierra: () => lam.cierra() };
}
