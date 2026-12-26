import { LIBRO_RIVALES } from './rivalesLibreto';

/**
 * Poses y ataques de los enemigos comunes para BichoRig. Angulos en radianes, positivo = inclinarse hacia delante;
 * un brazo o pata que cuelga avanza con angulo negativo. x (adelante) e y (arriba) en alturas de la figura.
 */
export type Pose = Record<string, number>;
/** w: aviso; s: golpe por tramos [hasta el segundo, pose]; pega: segundo del impacto */
export interface Clip { w: Pose; s: [number, Pose][]; pega: number; /** se queda donde cae */ queda?: boolean }
export interface Cuelga { k: number; c: number; /** 1: cuelga a plomo */ peso: number; viento: number; tiron: number; vaiven: number; ritmo: number; /** gira entero, sin doblarse */ rigido?: boolean }
export interface LibroBicho {
  veloz: number; zancada: number; /** grosor del cuerpo tumbado, por debajo de sus articulaciones */ lomo: number;
  absolutos: string[];
  cuelga: Record<string, Cuelga>;
  quieto: Pose; aturdido: Pose; /** cubierto con el escudo */ guardia?: Pose;
  respira(t: number, k: number): Pose;
  anda(f: number, k: number): Pose;
  clips: Record<string, Clip>;
  cae: [number, Pose][];
}
const S = Math.sin, C = Math.cos, M = Math.max;

const SABUESO: LibroBicho = {
  veloz: 3.2, zancada: 1.9, lomo: 0.1, absolutos: [],
  cuelga: { cola: { k: 60, c: 6, peso: 0.35, viento: -0.5, tiron: 0.5, vaiven: 0.09, ritmo: 2.6 } },
  quieto: { cabeza: 0.04 },
  aturdido: { cabeza: 0.5, boca: -0.2, pecho: 0.1, brazoA: -0.2, brazoB: 0.15, musloA: 0.1 },
  respira: (t, k) => ({ pecho: S(t * 2.3) * 0.022 * k, cabeza: S(t * 2.3 - 0.7) * 0.05 * k + S(t * 0.7) * 0.05 * k, boca: S(t * 5.1) * 0.07 * k - 0.05 * k, lomo: S(t * 2.3 + 1) * 0.014 * k }),
  // galope: delanteras juntas y traseras juntas, con el lomo encogiendose y estirandose
  anda: (f, k) => {
    const pata = (g: number, a: number): [number, number] => [-S(g) * a * k, M(0, C(g)) * 1.05 * k];
    const [da, ma] = pata(f, 0.75), [db, mb] = pata(f - 0.75, 0.7), [ta, pa] = pata(f + 2.5, 0.72), [tb, pb] = pata(f + 1.9, 0.7);
    return { brazoA: da, manoA: ma, brazoB: db + 0.42 * k, manoB: mb * 0.8 + 0.1 * k, musloA: ta - 0.22 * k, piernaA: pa * 0.75 - 0.1 * k, musloB: tb, piernaB: pb * 0.7, raiz: S(f + 0.5) * 0.1 * k, lomo: S(f + 1.2) * 0.13 * k, pecho: -S(f + 1.2) * 0.07 * k, cabeza: -S(f + 0.3) * 0.12 * k, boca: 0.08 * k, y: M(0, S(f + 2.1)) * 0.09 * k };
  },
  clips: {
    mordisco: {
      w: { x: -0.2, raiz: -0.03, pecho: 0.1, cabeza: -0.42, boca: 0.42, brazoA: -0.7, manoA: 0.95, brazoB: -0.2, manoB: 0.6, musloA: -0.45, piernaA: 0.7, musloB: -0.42, piernaB: 0.7, cola: -0.6 },
      s: [[0.1, { x: 0.42, raiz: 0.06, pecho: 0.1, cabeza: 0.02, boca: 0.5, brazoA: -0.7, manoA: 0.1, brazoB: -0.35, musloA: 0.62, piernaA: -0.3, musloB: 0.55, piernaB: -0.2 }], [0.2, { x: 0.48, raiz: 0.08, pecho: 0.14, cabeza: 0.3, boca: -0.42, brazoA: -0.45, manoA: 0.15, musloA: 0.5, musloB: 0.4 }], [0.34, { x: 0.36, cabeza: -0.22, boca: -0.4, pecho: 0.02, brazoA: -0.2 }], [0.5, { x: 0.12, cabeza: 0.1, boca: 0.1 }]],
      pega: 0.13,
    },
    salto: {
      w: { x: -0.2, raiz: 0.1, pecho: 0.12, cabeza: -0.2, boca: 0.12, brazoA: -0.85, manoA: 1.15, brazoB: -0.35, manoB: 0.85, musloA: -0.62, piernaA: 0.95, musloB: -0.6, piernaB: 0.95, cola: 0.7 },
      s: [[0.13, { x: 0.3, y: 0.34, raiz: -0.36, pecho: -0.08, cabeza: 0.12, boca: 0.5, brazoA: -0.9, manoA: 0.6, brazoB: -0.7, manoB: 0.5, musloA: 0.75, piernaA: -0.35, musloB: 0.85, piernaB: -0.3 }], [0.25, { x: 0.95, y: 0.34, raiz: 0.12, pecho: 0.05, cabeza: 0.1, boca: 0.52, brazoA: -1.15, manoA: 0.1, brazoB: -0.7, manoB: 0, musloA: 0.6, musloB: 0.7 }], [0.42, { x: 1.2, raiz: 0.22, pecho: 0.12, cabeza: 0.28, boca: -0.4, brazoA: -0.7, manoA: 0.55, brazoB: -0.2, manoB: 0.4, musloA: -0.3, piernaA: 0.5, musloB: -0.4, piernaB: 0.5 }], [0.66, { x: 1.15, raiz: 0.02, cabeza: 0.12, brazoA: -0.4, manoA: 0.5, musloA: -0.35, piernaA: 0.5, musloB: -0.3, piernaB: 0.45 }]],
      pega: 0.36, queda: true,
    },
    aullido: {
      w: { raiz: 0.02, pecho: 0.1, cabeza: 0.5, boca: -0.3, brazoA: -0.2, manoA: 0.2, musloA: -0.3, piernaA: 0.4, musloB: -0.3, piernaB: 0.4 },
      s: [[0.16, { raiz: -0.06, pecho: -0.12, cabeza: -0.95, boca: 0.5, brazoA: 0.34, manoA: -0.16, brazoB: 0.34, manoB: -0.16, musloA: -0.22, piernaA: 0.32, musloB: -0.22, piernaB: 0.32 }], [0.95, { raiz: -0.06, pecho: -0.14, cabeza: -1.05, boca: 0.44, brazoA: 0.38, manoA: -0.18, brazoB: 0.38, manoB: -0.18, musloA: -0.24, piernaA: 0.34, musloB: -0.22, piernaB: 0.32 }], [1.15, { cabeza: 0.1, boca: 0.1 }]],
      pega: 0.2,
    },
  },
  cae: [[0.16, { raiz: -0.12, pecho: -0.1, cabeza: -0.6, boca: 0.5, y: 0.04 }], [0.5, { raiz: 0.16, pecho: 0.14, cabeza: 0.3, boca: 0.1, brazoA: -0.85, manoA: 0.35, brazoB: -0.55, manoB: 0.3, musloA: 0.55, piernaA: 0.2, musloB: 0.45, piernaB: 0.3, tumba: 0.8 }], [99, { raiz: 0.06, pecho: 0.1, cabeza: 0.34, boca: -0.3, brazoA: -1.45, manoA: 0.05, brazoB: -0.95, manoB: 0.1, musloA: 1.15, piernaA: 0.1, musloB: 0.95, piernaB: 0.4, tumba: 1 }]],
};

const ERRANTE: LibroBicho = {
  veloz: 2, zancada: 1.5, lomo: 0.07, absolutos: ['arma'],
  cuelga: {
    capa: { k: 34, c: 5, peso: 0.7, viento: 0.42, tiron: 0.35, vaiven: 0.05, ritmo: 1.7 },
    falda: { k: 50, c: 6, peso: 0.8, viento: 0.2, tiron: 0.2, vaiven: 0.035, ritmo: 2.1 },
    bufanda: { k: 60, c: 7, peso: 0.6, viento: 0.12, tiron: 0.2, vaiven: 0.03, ritmo: 2.4 },
    bolsa: { k: 90, c: 6, peso: 0.7, viento: 0.1, tiron: 0.3, vaiven: 0.02, ritmo: 2, rigido: true },
  },
  quieto: {},
  aturdido: { torso: 0.34, cabeza: 0.4, brazoA: -0.15, arma: 0.3, musloA: -0.1, piernaA: 0.2 },
  respira: (t, k) => ({ torso: S(t * 1.6) * 0.03 * k, cabeza: S(t * 1.6 - 0.8) * 0.05 * k + (S(t * 0.9) > 0.93 ? S(t * 40) * 0.03 : 0), brazoA: S(t * 1.6 - 0.5) * 0.03 * k, arma: S(t * 1.6 - 1) * 0.035 * k }),
  // cojea: carga el cuerpo sobre la pierna mala y arrastra la otra
  anda: (f, k) => {
    const a = S(f), b = S(f + Math.PI);
    return { musloA: (0.36 - a * 0.5) * k, piernaA: (M(0, C(f)) * 0.75 - 0.08) * k, musloB: (-0.3 - b * 0.42) * k, piernaB: (M(0, C(f + Math.PI)) * 0.4 + 0.06) * k, torso: (0.1 + M(0, a) * 0.13) * k, cabeza: -(0.05 + M(0, a) * 0.1) * k, brazoA: a * 0.16 * k, arma: (0.06 + C(f * 2) * 0.05) * k, raiz: a * 0.04 * k };
  },
  clips: {
    picazo: {
      w: { x: -0.08, torso: -0.42, cabeza: 0.24, brazoA: -2.05, manoA: -0.5, arma: -1.75, musloA: -0.22, piernaA: 0.3, musloB: 0.16, piernaB: 0.05 },
      s: [[0.09, { x: 0.1, torso: 0.2, cabeza: 0, brazoA: -1.5, manoA: -0.3, arma: -0.3, musloA: -0.35, piernaA: 0.2, musloB: 0.3 }], [0.34, { x: 0.18, torso: 0.44, cabeza: -0.24, brazoA: -0.95, manoA: -0.2, arma: 0.32, musloA: -0.42, piernaA: 0.42, musloB: 0.42, piernaB: 0.16 }], [0.52, { x: 0.14, torso: 0.36, cabeza: -0.18, brazoA: -0.78, arma: 0.26, musloA: -0.3, piernaA: 0.3, musloB: 0.3 }]],
      pega: 0.12,
    },
    barrido: {
      w: { x: -0.06, torso: -0.22, cabeza: 0.18, brazoA: 0.35, manoA: -0.4, arma: -1.45, suelta: 1, brazoB: 0.35, manoB: -0.5, musloA: -0.1, piernaA: 0.2, musloB: 0.1 },
      s: [[0.07, { x: 0.08, torso: 0.08, brazoA: -0.35, manoA: -0.5, arma: -0.8, suelta: 1, brazoB: 0.6, musloA: -0.3, piernaA: 0.15, musloB: 0.25 }], [0.2, { x: 0.2, torso: 0.3, cabeza: -0.12, brazoA: -1.2, manoA: -0.35, arma: 0.2, suelta: 1, brazoB: 0.85, manoB: -0.2, musloA: -0.45, piernaA: 0.3, musloB: 0.4 }], [0.4, { x: 0.16, torso: 0.34, cabeza: -0.12, brazoA: -0.95, manoA: -0.3, arma: 0.45, suelta: 1, brazoB: 0.6, musloA: -0.35, piernaA: 0.3, musloB: 0.3 }]],
      pega: 0.11,
    },
    brote: {
      w: { y: 0, torso: -0.3, cabeza: -0.3, brazoA: -2.5, manoA: -0.2, arma: -1.35, musloA: -0.1, piernaA: 0.15 },
      s: [[0.1, { torso: 0.26, brazoA: -1.25, manoA: -0.3, arma: 0.2, musloA: -0.5, piernaA: 0.75, musloB: 0.1, piernaB: 0.75 }], [0.75, { x: 0.06, torso: 0.42, cabeza: -0.32, brazoA: -0.95, manoA: -0.15, arma: 0.36, musloA: -0.55, piernaA: 0.8, musloB: 0.05, piernaB: 0.95 }], [0.95, { torso: 0.26, cabeza: -0.1, brazoA: -0.55, arma: 0.25, musloA: -0.3, piernaA: 0.4, piernaB: 0.4 }]],
      pega: 0.14,
    },
  },
  cae: [[0.2, { x: -0.08, torso: -0.5, cabeza: -0.6, brazoA: 0.4, manoA: -0.7, arma: -0.9, suelta: 1, brazoB: 0.5, musloA: -0.3, piernaA: 0.4 }], [0.62, { torso: 0.3, cabeza: 0.5, brazoA: -0.2, arma: 0.08, suelta: 1, musloA: -0.85, piernaA: 1.5, musloB: -0.2, piernaB: 1.45, brazoB: 0.4 }], [99, { x: 0.12, raiz: 1.12, torso: 0.36, cabeza: 0.2, brazoA: -2.65, manoA: -0.2, arma: -0.16, suelta: 1, brazoB: -2.2, manoB: -0.3, musloA: 0.1, piernaA: 0.15, musloB: 0.3, piernaB: 0, tumba: 1 }]],
};

const ACOLITO: LibroBicho = {
  veloz: 2.2, zancada: 1.45, lomo: 0.07, absolutos: ['arma'],
  cuelga: {
    cadena: { k: 42, c: 2.6, peso: 1, viento: 0.24, tiron: 0.42, vaiven: 0.05, ritmo: 1.9, rigido: true },
    farol: { k: 60, c: 3.4, peso: 0.55, viento: 0.1, tiron: 0.2, vaiven: 0.03, ritmo: 1.9, rigido: true },
    faldaA: { k: 46, c: 6, peso: 0.7, viento: 0.24, tiron: 0.2, vaiven: 0.028, ritmo: 1.8 },
    faldaB: { k: 40, c: 5.5, peso: 0.7, viento: 0.34, tiron: 0.26, vaiven: 0.032, ritmo: 1.6 },
    faldaC: { k: 50, c: 6, peso: 0.8, viento: 0.22, tiron: 0.24, vaiven: 0.03, ritmo: 2.1 },
  },
  quieto: {},
  aturdido: { torso: 0.26, cabeza: 0.4, brazoA: 0.3, arma: 0.5, brazoB: -0.3, musloA: -0.1 },
  respira: (t, k) => ({ torso: S(t * 1.5) * 0.02 * k, cabeza: S(t * 1.5 - 0.8) * 0.035 * k, brazoB: S(t * 1.5 - 0.4) * 0.05 * k, homB: S(t * 1.5 - 0.3) * 0.03 * k, brazoA: S(t * 1.5 + 0.6) * 0.04 * k, arma: S(t * 0.95) * 0.08 * k }),
  anda: (f, k) => {
    const a = S(f), b = S(f + Math.PI);
    return { musloA: (0.16 - a * 0.42) * k, piernaA: (M(0, C(f)) * 0.55) * k, musloB: (-0.2 - b * 0.42) * k, piernaB: (M(0, C(f + Math.PI)) * 0.55) * k, torso: (0.07 + C(f * 2) * 0.025) * k, cabeza: -0.05 * k, brazoB: a * 0.42 * k, manoB: -0.25 * k, brazoA: b * 0.14 * k, arma: b * 0.1 * k, faldaA: -a * 0.12 * k, faldaB: -b * 0.16 * k };
  },
  clips: {
    mazazo: {
      w: { x: -0.06, torso: -0.26, cabeza: 0.16, brazoA: -1.45, manoA: -0.3, arma: -1.05, cadena: -0.35, tira: 0.85, brazoB: -0.5, manoB: -0.4, musloA: -0.2, piernaA: 0.2, musloB: 0.1 },
      s: [[0.09, { x: 0.1, torso: 0.12, brazoA: -1.4, manoA: -0.2, arma: -0.2, cadena: 3.9, tira: 1, brazoB: 0.3, musloA: -0.35, piernaA: 0.15, musloB: 0.3 }], [0.3, { x: 0.2, torso: 0.42, cabeza: -0.2, brazoA: -0.85, manoA: 0, arma: 0.75, cadena: 5.7, tira: 1, brazoB: 0.75, manoB: -0.3, musloA: -0.45, piernaA: 0.35, musloB: 0.42, piernaB: 0.1 }], [0.5, { x: 0.14, torso: 0.3, brazoA: -0.5, arma: 0.6, brazoB: 0.4, musloA: -0.3, piernaA: 0.25, musloB: 0.25 }]],
      pega: 0.13,
    },
    reves: {
      w: { torso: 0.14, cabeza: -0.1, brazoA: 0.25, manoA: 0.1, arma: 0.95, brazoB: -0.6, manoB: -0.5, musloA: -0.12, piernaA: 0.2 },
      s: [[0.09, { x: 0.08, torso: 0, brazoA: -0.5, arma: 0.5, cadena: -0.4, tira: 0.85, brazoB: 0.2, musloA: -0.3, piernaA: 0.2, musloB: 0.2 }], [0.3, { x: 0.14, torso: -0.26, cabeza: 0.16, brazoA: -1.85, manoA: -0.3, arma: -0.75, cadena: -0.65, tira: 0.85, brazoB: 0.6, musloA: -0.4, piernaA: 0.25, musloB: 0.35 }], [0.46, { x: 0.08, torso: -0.1, brazoA: -1.2, arma: -0.4, cadena: -0.2, tira: 0.5, musloA: -0.2, musloB: 0.2 }]],
      pega: 0.12,
    },
    conjuro: {
      w: { torso: -0.14, cabeza: -0.16, brazoA: -1.55, manoA: -0.35, arma: -0.35, brazoB: -1.1, manoB: -0.9, musloA: -0.06 },
      s: [[0.14, { x: 0.06, torso: 0.18, cabeza: -0.14, brazoA: -1.5, manoA: 0.1, arma: 0.35, brazoB: -1.5, manoB: -0.2, musloA: -0.3, piernaA: 0.2, musloB: 0.2 }], [0.62, { x: 0.05, torso: 0.12, cabeza: -0.16, brazoA: -1.6, manoA: 0, arma: 0.2, brazoB: -1.6, manoB: -0.3, musloA: -0.25, piernaA: 0.15, musloB: 0.15 }], [0.8, { torso: 0.04 }]],
      pega: 0.14,
    },
  },
  cae: [[0.22, { x: -0.06, torso: -0.36, cabeza: -0.5, brazoA: -0.9, arma: -0.7, brazoB: -1.2, manoB: -0.6 }], [0.7, { torso: 0.24, cabeza: 0.5, brazoA: -0.15, arma: 0.35, brazoB: 0.1, musloA: -0.8, piernaA: 1.5, musloB: -0.3, piernaB: 1.6 }], [99, { x: 0.1, raiz: 1.2, torso: 0.3, cabeza: 0.16, brazoA: -2.7, manoA: -0.1, arma: 0.15, cadena: -1.45, tira: 1, brazoB: -0.3, manoB: -0.1, musloA: 0.2, piernaA: 0, musloB: 0.05, piernaB: 0.05, tumba: 1 }]],
};
export const LIBRO: Record<string, LibroBicho> = { sabueso: SABUESO, errante: ERRANTE, acolito: ACOLITO, ...LIBRO_RIVALES };
