import { SUBJEFES } from './subjefesVistas';

/**
 * Libreto de poses y ataques para los subjefes 4, 5 y 6 en formato exacto de BichoRig.
 * Rumbos en grados: 0 arriba, 90 delante, 180 abajo, 270 detras.
 * Peso de coloso en los tres: avisos largos, golpe seco, asiento despues.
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
type Rumbos = ReturnType<typeof rumbos>;
const por = (p: Pose, k: number): Pose => Object.fromEntries(Object.entries(p).map(([h, a]) => [h, a * k]));

/** Paso pesado bipedo: la rodilla solo flexiona hacia atras (>= muslo), nunca hacia delante. */
function piernas(P: Rumbos, f: number, amp: number, rod: number, abre = 4): Pose {
  const a = S(f) * amp, b = -a, c = C(f), lA = M(0, c), lB = M(0, -c);
  return {
    ...P({}, {
      musloA: 178 - abre - a,
      piernaA: 182 - abre - a + 6 + lA * rod,
      musloB: 184 + abre - b,
      piernaB: 186 + abre - b + 6 + lB * rod,
    }),
    pieA: -lA * 0.14,
    pieB: -lB * 0.14,
  };
}

const zancada = (k: number): Pose => ({
  musloA: 174 - 30 * k,
  piernaA: 180 + 12 * k,
  musloB: 188 + 24 * k,
  piernaB: 198 + 30 * k,
});
const agacha = (k: number): Pose => ({
  musloA: 164 - 36 * k,
  piernaA: 188 + 32 * k,
  musloB: 194 + 8 * k,
  piernaB: 204 + 46 * k,
});

// =========================================================================
// 4. EL VIEJO DEL AMBAR
// =========================================================================
const PVA = rumbos([
  'viejo_ambar',
  {
    brazoA: 'manoA',
    manoA: 'arma',
    arma: [232, 128],
    brazoB: 'manoB',
    manoB: [66, 156],
    musloA: 'piernaA',
    piernaA: 'pieA',
    pieA: [164, 234],
    musloB: 'piernaB',
    piernaB: 'pieB',
    pieB: [74, 240],
  },
  ['arma', 'pieA', 'pieB'],
]);

export const VIEJO_AMBAR: LibroBicho = {
  veloz: 1.75,
  zancada: 1.55,
  lomo: 0.12,
  absolutos: ['arma', 'pieA', 'pieB'],
  cuelga: {
    barba: { k: 62, c: 6.5, peso: 0.65, viento: 0.18, tiron: 0.22, vaiven: 0.04, ritmo: 1.6 },
    faldon: { k: 46, c: 6.0, peso: 0.75, viento: 0.18, tiron: 0.22, vaiven: 0.03, ritmo: 1.8 },
  },
  quieto: PVA({}, {}),
  aturdido: PVA({ torso: 0.36, cabeza: 0.38 }, { brazoA: 170, manoA: 166, arma: 130, ...agacha(0.45) }),
  respira: (t, k) => ({
    torso: S(t * 1.1) * 0.025 * k,
    cabeza: S(t * 1.1 - 0.8) * 0.038 * k,
    brazoA: S(t * 1.1 - 0.4) * 0.028 * k,
    arma: S(t * 1.1 - 0.8) * 0.03 * k,
  }),
  anda: (f, k) => por(
    {
      ...piernas(PVA, f, 26, 36, 4),
      torso: 0.09 + C(f * 2) * 0.035,
      cabeza: -0.05,
      raiz: S(f) * 0.04,
      brazoA: -S(f) * 0.10,
      arma: -0.04 + S(f - 0.4) * 0.06,
      faldon: -S(f) * 0.14,
      y: M(0, -C(f * 2)) * 0.022,
    },
    k,
  ),
  clips: {
    // Hachazo partetroncos: alza el hacha doble alto y la descarga en seco tocando el suelo (y=0)
    hachazo: {
      w: PVA({ x: -0.08, torso: -0.22, cabeza: 0.16 }, { brazoA: 72, manoA: 48, arma: 2, ...zancada(-0.15) }),
      s: [
        [0.10, PVA({ x: 0.08, torso: 0.16, cabeza: 0.02 }, { brazoA: 112, manoA: 120, arma: 96, ...zancada(0.55) })],
        [0.32, PVA({ x: 0.22, torso: 0.56, cabeza: -0.28 }, { brazoA: 158, manoA: 168, arma: 170, ...agacha(0.65) })],
        [0.66, PVA({ x: 0.22, torso: 0.58, cabeza: -0.30 }, { brazoA: 160, manoA: 170, arma: 172, ...agacha(0.70) })],
        [0.94, PVA({ x: 0.12, torso: 0.22, cabeza: -0.08 }, { brazoA: 154, manoA: 156, arma: 128, ...zancada(0.45) })],
      ],
      pega: 0.15,
    },
    // Raices (golpea el suelo con el punio masivo para hacer brotar raices; el hacha queda atras)
    raices: {
      w: PVA({ x: -0.06, torso: -0.26, cabeza: -0.10, suelta: 1 }, { brazoA: 196, manoA: 186, arma: 146, brazoB: 318, manoB: 346, ...zancada(-0.2) }),
      s: [
        [0.10, PVA({ x: 0.06, torso: 0.22, suelta: 1 }, { brazoA: 210, manoA: 196, arma: 138, brazoB: 96, manoB: 118, ...agacha(0.65) })],
        [0.34, PVA({ x: 0.16, torso: 0.78, cabeza: -0.36, suelta: 1 }, { brazoA: 222, manoA: 206, arma: 126, brazoB: 176, manoB: 180, musloA: 112, piernaA: 196, musloB: 152, piernaB: 232 })],
        [0.68, PVA({ x: 0.16, torso: 0.80, cabeza: -0.38, suelta: 1 }, { brazoA: 222, manoA: 206, arma: 126, brazoB: 178, manoB: 182, musloA: 110, piernaA: 198, musloB: 150, piernaB: 234 })],
        [0.96, PVA({ x: 0.08, torso: 0.26, cabeza: -0.10, suelta: 1 }, { brazoA: 192, manoA: 180, arma: 130, brazoB: 180, manoB: 168, ...agacha(0.35) })],
      ],
      pega: 0.16,
    },
    // Enraizar: clava el hacha vertical en el suelo (toca y=0) y se hunde flexionando rodillas para curarse
    enraizar: {
      w: PVA({ x: -0.04, torso: -0.14, cabeza: 0.10 }, { brazoA: 84, manoA: 74, arma: 52, ...agacha(0.25) }),
      s: [
        [0.18, PVA({ torso: 0.52, cabeza: 0.22 }, { brazoA: 162, manoA: 170, arma: 170, musloA: 120, piernaA: 190, musloB: 162, piernaB: 224 })],
        [0.88, PVA({ torso: 0.56, cabeza: 0.36 }, { brazoA: 164, manoA: 172, arma: 172, musloA: 110, piernaA: 192, musloB: 154, piernaB: 228 })],
        [1.18, PVA({ torso: 0.22, cabeza: 0.12 }, { brazoA: 152, manoA: 152, arma: 128, ...agacha(0.3) })],
      ],
      pega: 0.20,
    },
  },
  cae: [
    [0.25, PVA({ x: -0.06, torso: -0.28, cabeza: -0.35 }, { brazoA: 146, manoA: 136, arma: 100 })],
    [0.80, PVA({ torso: 0.30, cabeza: 0.44 }, { brazoA: 142, manoA: 134, arma: 108, musloA: 126, piernaA: 238, musloB: 170, piernaB: 264 })],
    [99, PVA({ x: 0.12, raiz: 1.18, torso: 0.26, cabeza: 0.2, tumba: 1 }, { brazoA: 24, manoA: 18, arma: 92, musloA: 172, piernaA: 200, musloB: 192, piernaB: 206 })],
  ],
};

// =========================================================================
// 5. EL PERFORADOR DE LA GEODA
// =========================================================================
const PPG = rumbos([
  'perforador_geoda',
  {
    brazoA: 'taladro',
    taladro: [24, 224],
    brazoB: 'manoB',
    manoB: [222, 160],
    musloA: 'piernaA',
    piernaA: 'pieA',
    pieA: [204, 232],
    musloB: 'piernaB',
    piernaB: 'pieB',
    pieB: [106, 240],
  },
  ['pieA', 'pieB'],
]);

export const PERFORADOR_GEODA: LibroBicho = {
  veloz: 1.65,
  zancada: 1.50,
  lomo: 0.12,
  absolutos: ['pieA', 'pieB'],
  cuelga: {
    falda: { k: 48, c: 6.5, peso: 0.72, viento: 0.18, tiron: 0.20, vaiven: 0.03, ritmo: 1.7 },
  },
  quieto: PPG({ torso: 0.03 }, { manoB: 152 }),
  aturdido: PPG({ torso: 0.42, cabeza: 0.36 }, { brazoA: 204, taladro: 192, brazoB: 174, manoB: 172, ...agacha(0.45) }),
  respira: (t, k) => ({
    torso: S(t * 1.25) * 0.028 * k,
    cabeza: (S(t * 1.25 - 0.9) * 0.048 + (S(t * 0.85) > 0.88 ? S(t * 36) * 0.032 : 0)) * k,
    brazoA: S(t * 1.25 - 0.4) * 0.038 * k,
    taladro: S(t * 1.25 - 1.0) * 0.045 * k,
    manoB: S(t * 1.6) * 0.065 * k,
  }),
  anda: (f, k) => por(
    {
      ...piernas(PPG, f, 23, 34, 4),
      torso: 0.11 + M(0, S(f)) * 0.11,
      cabeza: -0.06 - M(0, S(f)) * 0.07,
      raiz: S(f) * 0.045,
      brazoA: S(f) * 0.12,
      taladro: S(f - 0.6) * 0.10,
      brazoB: -S(f) * 0.24,
      manoB: -0.10,
      falda: -S(f) * 0.14,
      y: M(0, -C(f * 2)) * 0.02,
    },
    k,
  ),
  clips: {
    // 1. Martillo de veta: levanta el brazo-taladro por encima de la espalda y aplasta el suelo (toca y=0)
    mazo: {
      w: PPG({ x: -0.08, torso: -0.32, cabeza: 0.22 }, { brazoA: 326, taladro: 356, brazoB: 118, manoB: 84, ...zancada(-0.18) }),
      s: [
        [0.10, PPG({ x: 0.08, torso: 0.06, cabeza: 0.02 }, { brazoA: 404, taladro: 430, brazoB: 152, manoB: 132, ...zancada(0.5) })],
        [0.32, PPG({ x: 0.24, torso: 0.46, cabeza: -0.26 }, { brazoA: 486, taladro: 496, brazoB: 204, manoB: 186, ...zancada(0.95) })],
        [0.66, PPG({ x: 0.24, torso: 0.50, cabeza: -0.30 }, { brazoA: 488, taladro: 498, brazoB: 200, manoB: 188, ...zancada(1.0) })],
        [0.94, PPG({ x: 0.12, torso: 0.28, cabeza: -0.10 }, { brazoA: 518, taladro: 534, brazoB: 176, manoB: 162, ...zancada(0.45) })],
      ],
      pega: 0.15,
    },
    // 2. Falla cristalina: alza ambos brazos, clava el taladro vertical en la roca (toca y=0) y sostiene el temblor
    falla: {
      w: PPG({ x: -0.06, torso: -0.38, cabeza: -0.06 }, { brazoA: 342, taladro: 372, brazoB: 32, manoB: 12, ...zancada(-0.22) }),
      s: [
        [0.12, PPG({ x: 0.05, y: 0.05, torso: 0.20, cabeza: -0.10 }, { brazoA: 424, taladro: 448, brazoB: 78, manoB: 70, ...agacha(0.45) })],
        [0.42, PPG({ x: 0.14, torso: 0.48, cabeza: -0.30 }, { brazoA: 490, taladro: 502, brazoB: 150, manoB: 154, ...agacha(0.85) })],
        [0.86, PPG({ x: 0.14, torso: 0.50, cabeza: -0.32 }, { brazoA: 492, taladro: 504, brazoB: 154, manoB: 158, ...agacha(0.88) })],
        [1.14, PPG({ x: 0.08, torso: 0.28, cabeza: -0.12 }, { brazoA: 514, taladro: 530, brazoB: 168, manoB: 156, ...agacha(0.38) })],
      ],
      pega: 0.17,
    },
    // 3. Carrera ciega: agacha el cuerpo, apunta el taladro al frente y embiste hasta el impacto/frenazo
    carrera: {
      w: PPG({ x: -0.10, torso: 0.14, cabeza: -0.08 }, { brazoA: 244, taladro: 92, brazoB: 196, manoB: 186, ...agacha(0.65) }),
      s: [
        [0.18, PPG({ x: 0.28, y: 0.03, torso: 0.34, cabeza: -0.20 }, { brazoA: 112, taladro: 90, brazoB: 214, manoB: 196, ...zancada(1.05) })],
        [0.42, PPG({ x: 0.72, y: 0.02, torso: 0.42, cabeza: -0.24 }, { brazoA: 108, taladro: 88, brazoB: 222, manoB: 204, ...zancada(1.15) })],
        [0.64, PPG({ x: 0.70, torso: -0.16, cabeza: 0.22 }, { brazoA: 142, taladro: 112, brazoB: 184, manoB: 166, ...agacha(0.45) })],
        [0.92, PPG({ x: 0.68, torso: 0.12, cabeza: 0.08 }, { brazoA: 174, taladro: 164, brazoB: 170, manoB: 156, ...agacha(0.25) })],
      ],
      pega: 0.36,
      queda: true,
    },
  },
  cae: [
    [0.25, PPG({ x: -0.06, torso: -0.36, cabeza: -0.5 }, { brazoA: 262, taladro: 290, brazoB: 110, manoB: 80 })],
    [0.75, PPG({ torso: 0.40, cabeza: 0.5 }, { brazoA: 172, taladro: 164, brazoB: 166, manoB: 160, musloA: 128, piernaA: 236, musloB: 168, piernaB: 262 })],
    [99, PPG({ x: 0.12, raiz: 1.18, torso: 0.30, cabeza: 0.2, tumba: 1 }, { brazoA: 24, taladro: 18, brazoB: 22, manoB: 14, musloA: 172, piernaA: 200, musloB: 190, piernaB: 206 })],
  ],
};

// =========================================================================
// 6. EL JUEZ DE LA CAMPANA
// =========================================================================
const PJC = rumbos([
  'juez_campana',
  {
    brazoA: 'manoA',
    manoA: 'arma',
    arma: [232, 232],
    brazoB: 'escudo',
    escudo: [190, 190],
    musloA: 'piernaA',
    piernaA: 'pieA',
    pieA: [96, 240],
    musloB: 'piernaB',
    piernaB: 'pieB',
    pieB: [170, 232],
  },
  ['arma', 'escudo', 'pieA', 'pieB'],
]);

export const JUEZ_CAMPANA: LibroBicho = {
  veloz: 1.80,
  zancada: 1.55,
  lomo: 0.12,
  absolutos: ['arma', 'escudo', 'pieA', 'pieB'],
  cuelga: {
    capa: { k: 34, c: 5.5, peso: 0.38, viento: 0.28, tiron: 0.32, vaiven: 0.05, ritmo: 1.5 },
    falda: { k: 50, c: 6.5, peso: 0.78, viento: 0.16, tiron: 0.20, vaiven: 0.028, ritmo: 1.9 },
  },
  // Mantiene la lanza un poco mas horizontal (arma: 112 en lugar de 120) para que la punta no roce el suelo
  quieto: PJC({}, { arma: 112, escudo: 170 }),
  aturdido: PJC({ torso: 0.32, cabeza: 0.38, escudo: 0.42 }, { brazoA: 198, manoA: 190, arma: 114, brazoB: 184, ...agacha(0.45) }),
  guardia: PJC({ torso: 0.12, cabeza: -0.06, escudo: -0.04 }, { brazoA: 224, manoA: 198, arma: 96, brazoB: 148, ...agacha(0.32) }),
  respira: (t, k) => ({
    torso: S(t * 1.15) * 0.018 * k,
    cabeza: S(t * 1.15 - 0.8) * 0.028 * k,
    brazoB: S(t * 1.15 - 0.4) * 0.025 * k,
    escudo: S(t * 1.15 - 1.0) * 0.014 * k,
    brazoA: S(t * 1.15 + 0.5) * 0.022 * k,
    arma: S(t * 1.15 + 0.2) * 0.015 * k,
  }),
  anda: (f, k) => por(
    {
      ...piernas(PJC, f, 24, 32, 3),
      torso: 0.07 + C(f * 2) * 0.028,
      cabeza: -0.04,
      raiz: S(f) * 0.028,
      brazoA: -S(f) * 0.10,
      arma: -0.16 + S(f) * 0.04,
      brazoB: -0.08 + S(f) * 0.04,
      escudo: S(f) * 0.025,
      capa: 0.06 + C(f * 2) * 0.05,
      y: M(0, -C(f * 2)) * 0.018,
    },
    k,
  ),
  clips: {
    // 1. Embate tras la campana: se parapeta tras la campana, embiste hacia delante y frena pesado
    embate: {
      w: PJC({ x: -0.10, torso: 0.18, cabeza: -0.08, escudo: -0.05 }, { brazoA: 230, manoA: 204, arma: 96, brazoB: 152, ...agacha(0.68) }),
      s: [
        [0.24, PJC({ x: 0.42, torso: 0.40, cabeza: -0.22, escudo: 0.06 }, { brazoA: 238, manoA: 212, arma: 96, brazoB: 108, ...zancada(1.05) })],
        [0.52, PJC({ x: 0.68, torso: 0.30, cabeza: -0.18, escudo: -0.16 }, { brazoA: 234, manoA: 208, arma: 98, brazoB: 96, ...zancada(0.85) })],
        [0.88, PJC({ x: 0.66, torso: 0.22, cabeza: 0.08, escudo: 0.12 }, { brazoA: 208, manoA: 194, arma: 112, brazoB: 148, ...zancada(0.4) })],
      ],
      pega: 0.34,
      queda: true,
    },
    // 2. Lanzada: arma la lanza atras tras el escudo y dispara una estocada recta de gran alcance
    lanzada: {
      w: PJC({ x: -0.10, torso: -0.12, cabeza: 0.08, escudo: -0.06 }, { brazoA: 248, manoA: 184, arma: 92, brazoB: 152, ...agacha(0.38) }),
      s: [
        [0.10, PJC({ x: 0.10, torso: 0.16, escudo: 0.04 }, { brazoA: 162, manoA: 112, arma: 92, brazoB: 160, ...zancada(0.65) })],
        [0.36, PJC({ x: 0.28, torso: 0.38, cabeza: -0.24, escudo: 0.08 }, { brazoA: 106, manoA: 94, arma: 92, brazoB: 164, ...zancada(1.1) })],
        [0.64, PJC({ x: 0.26, torso: 0.30, cabeza: -0.18, escudo: 0.05 }, { brazoA: 114, manoA: 98, arma: 96, brazoB: 160, ...zancada(0.95) })],
      ],
      pega: 0.14,
    },
    // 3. Tanido: alza la lanza-badajo arriba/atras y golpea la campana de bronce haciendola vibrar
    tanido: {
      w: PJC({ x: -0.06, torso: -0.24, cabeza: -0.08, escudo: -0.08 }, { brazoA: 294, manoA: 326, arma: 14, brazoB: 136, ...zancada(-0.12) }),
      s: [
        [0.10, PJC({ x: 0.06, torso: 0.10, escudo: 0.02 }, { brazoA: 392, manoA: 404, arma: 68, brazoB: 140, ...zancada(0.38) })],
        [0.28, PJC({ x: 0.16, torso: 0.30, cabeza: -0.16, escudo: 0.14 }, { brazoA: 476, manoA: 474, arma: 112, brazoB: 148, ...zancada(0.7) })],
        [0.54, PJC({ x: 0.14, torso: 0.22, cabeza: -0.10, escudo: -0.08 }, { brazoA: 492, manoA: 496, arma: 114, brazoB: 156, ...zancada(0.6) })],
        [0.84, PJC({ x: 0.08, torso: 0.14, cabeza: -0.04, escudo: 0.03 }, { brazoA: 536, manoA: 544, arma: 112, brazoB: 158, ...zancada(0.3) })],
      ],
      pega: 0.15,
    },
  },
  cae: [
    [0.25, PJC({ x: -0.06, torso: -0.30, cabeza: -0.4, escudo: 0.38 }, { brazoA: 256, manoA: 244, arma: 68, brazoB: 168 })],
    [0.80, PJC({ torso: 0.30, cabeza: 0.5, escudo: 0.72 }, { brazoA: 190, manoA: 180, arma: 100, brazoB: 162, musloA: 126, piernaA: 238, musloB: 170, piernaB: 264 })],
    [99, PJC({ x: 0.10, raiz: 1.2, torso: 0.26, cabeza: 0.2, escudo: 1.44, tumba: 1 }, { brazoA: 185, manoA: 180, arma: 92, brazoB: 32, musloA: 172, piernaA: 198, musloB: 192, piernaB: 206 })],
  ],
};

export const LIBRO: Record<string, LibroBicho> = {
  viejo_ambar: VIEJO_AMBAR,
  perforador_geoda: PERFORADOR_GEODA,
  juez_campana: JUEZ_CAMPANA,
};
