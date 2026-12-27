import { SUBJEFES } from './subjefesVistas';

/**
 * Libreto de poses y ataques para los tres primeros subjefes en formato exacto de BichoRig (src/data/bichosLibreto.ts).
 * Rumbos en grados: 0 arriba, 90 delante, 180 abajo, 270 detras.
 */
export type Pose = Record<string, number>;
export interface Clip { w: Pose; s: [number, Pose][]; pega: number; queda?: boolean }
export interface Cuelga { k: number; c: number; peso: number; viento: number; tiron: number; vaiven: number; ritmo: number; rigido?: boolean }
export interface LibroBicho {
  veloz: number; zancada: number; lomo: number;
  absolutos: string[];
  cuelga: Record<string, Cuelga>;
  quieto: Pose; aturdido: Pose; guardia?: Pose;
  respira(t: number, k: number): Pose;
  anda(f: number, k: number): Pose;
  clips: Record<string, Clip>;
  cae: [number, Pose][];
}

const S = Math.sin, C = Math.cos, M = Math.max, G = Math.PI / 180;
type Dibujo = [vista: string, extremos: Record<string, string | [number, number]>, sueltos?: string[]];

function rumbos([vista, extremos, sueltos = []]: Dibujo): (p: Pose, q?: Pose) => Pose {
  const h = SUBJEFES[vista].huesos, r: Pose = {};
  for (const [n, e] of Object.entries(extremos)) {
    const [x, y] = typeof e === 'string' ? [h[e][1], h[e][2]] : e;
    const a = Math.atan2(x - h[n][1], h[n][2] - y) / G;
    r[n] = a < -20 ? a + 360 : a;
  }
  return (p, q = {}) => {
    const o: Pose = { ...p }, d = (n: string): number => (n in q ? (q[n] - r[n]) * G : 0);
    for (const n in q) if (n in r) o[n] = d(n) - (sueltos.includes(n) || !h[n][0] ? 0 : d(h[n][0]!));
    return o;
  };
}
const por = (p: Pose, k: number): Pose => Object.fromEntries(Object.entries(p).map(([h, a]) => [h, a * k]));

// =========================================================================
// 1. LA GARZA BLANCA DEL SALAR
// =========================================================================
const PGZ = rumbos([
  'garza_blanca',
  {
    cuelloA: 'cuelloB',
    cuelloB: 'cabeza',
    cabeza: [226, 82],
    alaA: [36, 120],
    musloA: 'piernaA',
    piernaA: 'pieA',
    pieA: [122, 240],
    musloB: 'piernaB',
    piernaB: 'pieB',
    pieB: [164, 234],
  },
  ['pieA', 'pieB'],
]);

const gPatas = (k: number): Pose => ({
  musloA: 196 - 26 * k,
  piernaA: 174 + 34 * k,
  musloB: 188 - 8 * k,
  piernaB: 156 + 34 * k,
});
const gVuelo: Pose = { musloA: 234, piernaA: 256, musloB: 242, piernaB: 262 };

export const GARZA_BLANCA: LibroBicho = {
  veloz: 2.8,
  zancada: 1.55,
  lomo: 0.12,
  absolutos: ['pieA', 'pieB'],
  cuelga: {
    alaA: { k: 82, c: 7, peso: 0, viento: 0.08, tiron: 0.18, vaiven: 0.03, ritmo: 2.1 },
    cola: { k: 72, c: 7, peso: 0, viento: -0.08, tiron: 0.18, vaiven: 0.028, ritmo: 1.9 },
  },
  quieto: PGZ({}, {}),
  aturdido: PGZ({ torso: 0.28 }, { cuelloA: 68, cuelloB: 96, cabeza: 158, alaA: 232, ...gPatas(0.6) }),
  respira: (t, k) => ({
    torso: S(t * 1.6) * 0.02 * k,
    cuelloA: S(t * 1.6 - 0.6) * 0.032 * k,
    cuelloB: S(t * 1.6 - 1.2) * 0.05 * k,
    cabeza: (-S(t * 1.6 - 1.4) * 0.055 + (S(t * 0.7) > 0.85 ? 0.1 : 0)) * k,
    alaA: S(t * 1.6) * 0.04 * k,
  }),
  anda: (f, k) => {
    const sA = S(f), sB = -sA, lA = M(0, C(f)), lB = M(0, -C(f));
    return por(
      {
        ...PGZ({}, {
          musloA: 196 - sA * 34 - lA * 22,
          piernaA: 172 - sA * 18 + lA * 60,
          musloB: 190 - sB * 34 - lB * 22,
          piernaB: 158 - sB * 18 + lB * 60,
        }),
        pieA: lA * 0.28 - sA * 0.14,
        pieB: lB * 0.28 - sB * 0.14,
        torso: 0.06 + C(f * 2) * 0.04,
        cuelloA: S(f * 2) * 0.09,
        cuelloB: -S(f * 2 + 0.5) * 0.13,
        cabeza: S(f * 2 + 0.5) * 0.07,
        alaA: 0.08 + S(f * 2) * 0.08,
        y: M(0, -C(f * 2)) * 0.025,
      },
      k,
    );
  },
  clips: {
    picotazo: {
      w: PGZ({ x: -0.08, torso: -0.18 }, { cuelloA: -22, cuelloB: -65, cabeza: 108, alaA: 282, ...gPatas(0.45) }),
      s: [
        [0.08, PGZ({ x: 0.08, torso: 0.12 }, { cuelloA: 56, cuelloB: 48, cabeza: 102, alaA: 245, ...gPatas(0.25) })],
        [0.24, PGZ({ x: 0.24, torso: 0.30 }, { cuelloA: 88, cuelloB: 92, cabeza: 98, alaA: 235, musloA: 162, piernaA: 164, musloB: 218, piernaB: 204 })],
        [0.44, PGZ({ x: 0.16, torso: 0.18 }, { cuelloA: 64, cuelloB: 44, cabeza: 112, alaA: 254, ...gPatas(0.3) })],
      ],
      pega: 0.13,
    },
    aletazo: {
      w: PGZ({ x: -0.10, torso: -0.34 }, { cuelloA: -14, cuelloB: -42, cabeza: 86, alaA: 348, ...gPatas(0.5) }),
      s: [
        [0.10, PGZ({ x: 0.14, y: 0.05, torso: 0.06 }, { cuelloA: 26, cuelloB: 14, cabeza: 102, alaA: 245, ...gPatas(0.2) })],
        [0.32, PGZ({ x: 0.30, torso: 0.32 }, { cuelloA: 54, cuelloB: 36, cabeza: 112, alaA: 146, ...gPatas(0.45) })],
        [0.54, PGZ({ x: 0.12, torso: 0.12 }, { cuelloA: 28, cuelloB: 8, cabeza: 110, alaA: 222, ...gPatas(0.2) })],
      ],
      pega: 0.12,
    },
    // Picado desde la altura y clavada en la sal (el pico toca la linea y=0 con ambas patas apoyadas)
    picado: {
      w: PGZ({ x: -0.08, torso: 0.04 }, { cuelloA: 38, cuelloB: -12, cabeza: 114, alaA: 292, ...gPatas(0.95) }),
      s: [
        [0.14, PGZ({ x: 0.18, y: 0.38, torso: -0.22 }, { cuelloA: 34, cuelloB: 12, cabeza: 104, alaA: 226, ...gVuelo })],
        [0.28, PGZ({ x: 0.46, y: 0.56, torso: 0.16 }, { cuelloA: 64, cuelloB: 68, cabeza: 128, alaA: 298, ...gVuelo })],
        [0.44, PGZ({ x: 0.72, y: 0.0, torso: 0.70 }, { cuelloA: 138, cuelloB: 162, cabeza: 172, alaA: 284, musloA: 152, piernaA: 204, musloB: 164, piernaB: 206 })],
        [0.72, PGZ({ x: 0.72, y: 0.0, torso: 0.72 }, { cuelloA: 142, cuelloB: 164, cabeza: 174, alaA: 276, musloA: 154, piernaA: 206, musloB: 166, piernaB: 208 })],
        [1.00, PGZ({ x: 0.70, y: 0.0, torso: 0.50 }, { cuelloA: 118, cuelloB: 140, cabeza: 158, alaA: 266, musloA: 166, piernaA: 194, musloB: 176, piernaB: 196 })],
      ],
      pega: 0.42,
      queda: true,
    },
  },
  cae: [
    [0.22, PGZ({ x: -0.04, y: 0.05, torso: -0.28 }, { cuelloA: 0, cuelloB: -35, cabeza: 70, alaA: 296 })],
    [0.68, PGZ({ torso: 0.2, y: 0.0 }, { cuelloA: 64, cuelloB: 72, cabeza: 144, musloA: 154, piernaA: 210, musloB: 170, piernaB: 224, alaA: 226 })],
    [99, PGZ({ x: 0.06, torso: 0.24, tumba: 1 }, { cuelloA: 88, cuelloB: 96, cabeza: 118, musloA: 132, piernaA: 242, musloB: 230, piernaB: 256, alaA: 222 })],
  ],
};

// =========================================================================
// 2. EL MASTIN DE BRASAS
// =========================================================================
// Nota: en este dibujo mira=1 (hacia la derecha). Angulo positivo inclina hacia delante/abajo.
// boca: + abre mandibula inferior hacia abajo, - cierra hacia arriba.
export const MASTIN_BRASAS: LibroBicho = {
  veloz: 3.1,
  zancada: 1.95,
  lomo: 0.1,
  absolutos: [],
  cuelga: {
    cola: { k: 56, c: 5.5, peso: 0.25, viento: -0.45, tiron: 0.45, vaiven: 0.09, ritmo: 2.5 },
  },
  quieto: { cabeza: 0.02, boca: 0.02 },
  aturdido: { raiz: 0.06, pecho: 0.16, cabeza: 0.48, boca: 0.22, brazoA: -0.18, manoA: 0.25, brazoB: 0.14, musloA: 0.08 },
  respira: (t, k) => ({
    pecho: S(t * 2.2) * 0.022 * k,
    cabeza: (S(t * 2.2 - 0.7) * 0.045 + S(t * 0.8) * 0.04) * k,
    boca: (0.04 + S(t * 4.8) * 0.07) * k,
    lomo: S(t * 2.2 + 1.0) * 0.015 * k,
  }),
  anda: (f, k) => {
    // Paso de cuatro tiempos con parejas diagonales (brazoA+musloB, brazoB+musloA)
    const pata = (g: number, a: number): [number, number] => [-S(g) * a * k, M(0, C(g)) * 0.86 * k];
    const [da, ma] = pata(f, 0.56);
    const [tb, pb] = pata(f + 0.62, 0.52);
    const [db, mb] = pata(f + Math.PI, 0.54);
    const [ta, pa] = pata(f + Math.PI + 0.62, 0.56);
    return {
      brazoA: da, manoA: ma,
      musloB: tb, piernaB: pb * 0.72,
      brazoB: db + 0.16 * k, manoB: mb * 0.78,
      musloA: ta - 0.12 * k, piernaA: pa * 0.75,
      raiz: S(f + 0.4) * 0.05 * k,
      lomo: S(f * 2) * 0.055 * k,
      pecho: -S(f * 2) * 0.045 * k,
      cabeza: -S(f * 2 + 0.4) * 0.065 * k,
      boca: 0.08 * k,
      y: (0.014 + M(0, C(f * 2)) * 0.03) * k,
    };
  },
  clips: {
    mordisco: {
      w: { x: -0.16, raiz: -0.04, pecho: 0.08, cabeza: -0.38, boca: 0.48, brazoA: -0.5, manoA: 0.65, brazoB: -0.18, manoB: 0.4, musloA: -0.35, piernaA: 0.55, musloB: -0.32, piernaB: 0.5, cola: -0.45 },
      s: [
        [0.10, { x: 0.34, raiz: 0.08, pecho: 0.12, cabeza: 0.04, boca: 0.52, brazoA: -0.55, manoA: 0.15, brazoB: -0.28, musloA: 0.48, piernaA: -0.2, musloB: 0.42, piernaB: -0.15 }],
        [0.20, { x: 0.42, raiz: 0.10, pecho: 0.14, cabeza: 0.28, boca: -0.22, brazoA: -0.38, manoA: 0.18, musloA: 0.4, musloB: 0.32 }],
        [0.34, { x: 0.30, cabeza: -0.18, boca: 0.26, pecho: 0.02, brazoA: -0.18 }],
        [0.48, { x: 0.12, cabeza: 0.10, boca: -0.15 }],
      ],
      pega: 0.14,
    },
    embestida: {
      w: { x: -0.18, raiz: 0.12, pecho: 0.14, cabeza: 0.22, boca: 0.26, brazoA: -0.62, manoA: 0.85, brazoB: -0.28, manoB: 0.65, musloA: -0.48, piernaA: 0.72, musloB: -0.45, piernaB: 0.7, cola: 0.55 },
      s: [
        [0.14, { x: 0.24, y: 0.08, raiz: -0.18, pecho: 0.02, cabeza: 0.12, boca: 0.34, brazoA: -0.75, manoA: 0.35, brazoB: -0.55, manoB: 0.35, musloA: 0.58, piernaA: -0.25, musloB: 0.62, piernaB: -0.2 }],
        [0.32, { x: 0.64, y: 0.06, raiz: 0.10, pecho: 0.14, cabeza: 0.22, boca: 0.18, brazoA: -0.82, manoA: 0.15, brazoB: -0.55, manoB: 0.05, musloA: 0.48, musloB: 0.54 }],
        [0.54, { x: 0.84, y: 0.03, raiz: 0.16, pecho: 0.12, cabeza: 0.24, boca: -0.14, brazoA: -0.5, manoA: 0.42, brazoB: -0.18, manoB: 0.35, musloA: -0.25, piernaA: 0.4, musloB: -0.32, piernaB: 0.4 }],
        [0.78, { x: 0.82, y: 0.025, raiz: 0.02, cabeza: 0.10, boca: 0.10, brazoA: -0.3, manoA: 0.38, musloA: -0.25, piernaA: 0.38, musloB: -0.22, piernaB: 0.35 }],
      ],
      pega: 0.38,
      queda: true,
    },
    aullido: {
      w: { raiz: 0.04, pecho: 0.12, cabeza: 0.44, boca: -0.15, brazoA: -0.18, manoA: 0.18, musloA: -0.26, piernaA: 0.35, musloB: -0.25, piernaB: 0.34 },
      s: [
        [0.16, { raiz: -0.06, pecho: -0.14, cabeza: -0.88, boca: 0.62, brazoA: 0.17, manoA: 0.02, brazoB: 0.24, manoB: -0.12, musloA: -0.18, piernaA: 0.28, musloB: -0.18, piernaB: 0.28 }],
        [0.92, { raiz: -0.06, pecho: -0.16, cabeza: -0.96, boca: 0.54, brazoA: 0.18, manoA: 0.02, brazoB: 0.26, manoB: -0.14, musloA: -0.20, piernaA: 0.30, musloB: -0.18, piernaB: 0.28 }],
        [1.14, { cabeza: 0.08, boca: 0.06 }],
      ],
      pega: 0.2,
    },
  },
  cae: [
    [0.16, { raiz: -0.10, pecho: -0.10, cabeza: -0.52, boca: 0.45, y: 0.03 }],
    [0.50, { raiz: 0.16, pecho: 0.14, cabeza: 0.30, boca: 0.10, brazoA: -0.7, manoA: 0.3, brazoB: -0.45, manoB: 0.25, musloA: 0.48, piernaA: 0.18, musloB: 0.40, piernaB: 0.25, tumba: 0.8 }],
    [99, { raiz: 0.06, pecho: 0.10, cabeza: 0.32, boca: -0.15, brazoA: -1.15, manoA: 0.05, brazoB: -0.75, manoB: 0.1, musloA: 0.95, piernaA: 0.1, musloB: 0.80, piernaB: 0.3, tumba: 1 }],
  ],
};

// =========================================================================
// 3. EL CONFESOR DEL PENDULO
// =========================================================================
const PCF = rumbos([
  'confesor_pendulo',
  {
    brazoA: 'manoA',
    manoA: 'cadena',
    brazoB: 'manoB',
    manoB: [104, 146],
    musloA: 'piernaA',
    piernaA: 'pieA',
    pieA: [162, 234],
    musloB: 'piernaB',
    piernaB: 'pieB',
    pieB: [96, 240],
  },
  ['pieA', 'pieB'],
]);

const cZancada = (k: number): Pose => ({
  musloA: 174 - 24 * k,
  piernaA: 178 + 10 * k,
  musloB: 186 + 20 * k,
  piernaB: 192 + 24 * k,
});
const cAgacha = (k: number): Pose => ({
  musloA: 170 - 26 * k,
  piernaA: 182 + 22 * k,
  musloB: 188 + 6 * k,
  piernaB: 194 + 28 * k,
});

export const CONFESOR_PENDULO: LibroBicho = {
  veloz: 1.9,
  zancada: 1.35,
  lomo: 0.08,
  absolutos: ['pieA', 'pieB'],
  cuelga: {
    cadena: { k: 42, c: 2.8, peso: 1.0, viento: 0.26, tiron: 0.45, vaiven: 0.055, ritmo: 1.8, rigido: true },
    farol: { k: 130, c: 14.0, peso: 0.12, viento: 0.04, tiron: 0.05, vaiven: 0.015, ritmo: 1.8, rigido: true },
    capa: { k: 32, c: 5.0, peso: 0.65, viento: 0.36, tiron: 0.30, vaiven: 0.055, ritmo: 1.6 },
    falda: { k: 46, c: 6.0, peso: 0.78, viento: 0.22, tiron: 0.22, vaiven: 0.03, ritmo: 2.0 },
  },
  quieto: PCF({}, {}),
  aturdido: PCF({ torso: 0.24, cabeza: 0.36 }, { brazoA: 112, manoA: 64, brazoB: 196, manoB: 178, ...cAgacha(0.32) }),
  respira: (t, k) => ({
    torso: S(t * 1.4) * 0.02 * k,
    cabeza: S(t * 1.4 - 0.8) * 0.035 * k,
    brazoA: S(t * 1.4 + 0.5) * 0.035 * k,
    manoA: S(t * 1.4) * 0.04 * k,
    brazoB: S(t * 1.4 - 0.4) * 0.03 * k,
  }),
  anda: (f, k) => {
    const a = S(f) * 34, c = C(f), x = M(0, c), y = M(0, -c);
    return por(
      {
        ...PCF({}, {
          musloA: 174 - a - x * 10,
          piernaA: 178 - a * 0.35 + x * 46,
          musloB: 186 + a - y * 10,
          piernaB: 192 + a * 0.35 + y * 46,
        }),
        pieA: -x * 0.16,
        pieB: -y * 0.16,
        torso: 0.08 + C(f * 2) * 0.032,
        cabeza: -0.05,
        brazoB: a * 0.008,
        brazoA: -a * 0.005,
        falda: -S(f) * 0.20,
        capa: 0.08 + C(f * 2) * 0.06,
      },
      k,
    );
  },
  clips: {
    // Pendulo largo: lleva la cadena muy atras y la lanza en un amplio arco hacia delante dejando oscilar el incensario
    pendulo: {
      w: PCF({ x: -0.08, torso: -0.22, cabeza: 0.14, cadena: 1.25, tira: 0.95 }, { brazoA: 204, manoA: 210, brazoB: 162, manoB: 120, ...cZancada(-0.2) }),
      s: [
        [0.10, PCF({ x: 0.08, torso: 0.08, cadena: -0.15, tira: 1.0 }, { brazoA: 112, manoA: 70, brazoB: 192, manoB: 158, ...cZancada(0.45) })],
        [0.32, PCF({ x: 0.24, torso: 0.28, cabeza: -0.18, cadena: -1.42, tira: 1.0 }, { brazoA: 94, manoA: 60, brazoB: 214, manoB: 186, ...cZancada(0.95) })],
        [0.56, PCF({ x: 0.20, torso: 0.18, cabeza: -0.10, cadena: -0.98, tira: 0.55 }, { brazoA: 104, manoA: 66, brazoB: 204, manoB: 174, ...cZancada(0.7) })],
        [0.86, PCF({ x: 0.10, torso: 0.08 }, { brazoA: 118, manoA: 76, brazoB: 186, manoB: 146, ...cZancada(0.3) })],
      ],
      pega: 0.16,
    },
    // Barrido: corte horizontal bajo de delante hacia atras barriendo el suelo con la cadena
    barrido: {
      w: PCF({ x: -0.05, torso: 0.18, cabeza: -0.12, cadena: -0.85, tira: 0.9 }, { brazoA: 96, manoA: 66, brazoB: 168, manoB: 136, ...cAgacha(0.35) }),
      s: [
        [0.10, PCF({ x: 0.10, torso: 0.04, cadena: 0.15, tira: 1.0 }, { brazoA: 122, manoA: 82, brazoB: 188, manoB: 156, ...cZancada(0.45) })],
        [0.30, PCF({ x: 0.18, torso: -0.22, cabeza: 0.16, cadena: 1.02, tira: 1.0 }, { brazoA: 172, manoA: 158, brazoB: 212, manoB: 184, ...cZancada(0.85) })],
        [0.56, PCF({ x: 0.10, torso: -0.06, cadena: 0.35, tira: 0.55 }, { brazoA: 152, manoA: 114, brazoB: 190, manoB: 156, ...cZancada(0.4) })],
      ],
      pega: 0.14,
    },
    // Golpe al suelo: alza el incensario por encima de la cabeza y lo estrella contra el suelo sin cruzar y=0
    golpe_suelo: {
      w: PCF({ x: -0.06, torso: -0.26, cabeza: -0.14, cadena: -2.05, tira: 0.95 }, { brazoA: 48, manoA: 30, brazoB: 116, manoB: 78, ...cZancada(-0.15) }),
      s: [
        [0.10, PCF({ x: 0.08, torso: 0.10, cadena: -0.95, tira: 1.0 }, { brazoA: 82, manoA: 64, brazoB: 154, manoB: 116, ...cZancada(0.45) })],
        [0.28, PCF({ x: 0.20, torso: 0.31, cabeza: -0.20, cadena: -0.02, tira: 1.0 }, { brazoA: 116, manoA: 77, brazoB: 198, manoB: 168, ...cZancada(0.65) })],
        [0.56, PCF({ x: 0.18, torso: 0.22, cabeza: -0.14, cadena: -0.32, tira: 0.65 }, { brazoA: 106, manoA: 68, brazoB: 194, manoB: 164, ...cZancada(0.6) })],
        [0.82, PCF({ x: 0.12, torso: 0.14 }, { brazoA: 116, manoA: 74, brazoB: 184, manoB: 146, ...cZancada(0.35) })],
      ],
      pega: 0.15,
    },
  },
  cae: [
    [0.22, PCF({ x: -0.06, torso: -0.32, cabeza: -0.42 }, { brazoA: 90, manoA: 60, brazoB: 145, manoB: 105 })],
    [0.70, PCF({ torso: 0.26, cabeza: 0.45 }, { brazoA: 155, manoA: 145, brazoB: 190, manoB: 170, musloA: 140, piernaA: 225, musloB: 165, piernaB: 235 })],
    [99, PCF({ x: 0.1, raiz: 1.18, torso: 0.28, cabeza: 0.16, cadena: -1.35, tira: 1, tumba: 1 }, { brazoA: 24, manoA: 18, brazoB: 170, manoB: 155, musloA: 175, piernaA: 185, musloB: 185, piernaB: 195 })],
  ],
};

export const LIBRO: Record<string, LibroBicho> = {
  garza_blanca: GARZA_BLANCA,
  mastin_brasas: MASTIN_BRASAS,
  confesor_pendulo: CONFESOR_PENDULO,
};
