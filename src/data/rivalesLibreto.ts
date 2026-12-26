import { BICHOS } from './bichosVistas';
import type { LibroBicho, Pose } from './bichosLibreto';

/**
 * Rivales de los biomas. Cada uno tiene dos cuerpos (el corriente y el veterano) con los mismos golpes.
 * Como parten de posturas distintas, brazos, cuellos y patas se dan por rumbo, en grados: 0 arriba, 90 delante, 180 abajo,
 * 270 detras (450 es otra vez delante, dando la vuelta por encima). rumbos() lo pasa a los giros relativos del motor.
 */
const S = Math.sin, C = Math.cos, M = Math.max, G = Math.PI / 180;
type Dibujo = [vista: string, extremos: Record<string, string | [number, number]>, sueltos?: string[]];
/** extremos: donde acaba cada hueso (otro hueso o un punto del dibujo). sueltos: giran por su cuenta, no con su padre */
function rumbos([vista, extremos, sueltos = []]: Dibujo): (p: Pose, q?: Pose) => Pose {
  const h = BICHOS[vista].huesos, r: Pose = {};
  for (const [n, e] of Object.entries(extremos)) {
    const [x, y] = typeof e === 'string' ? [h[e][1], h[e][2]] : e, a = Math.atan2(x - h[n][1], h[n][2] - y) / G;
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
/** paso de dos piernas: amplitud del muslo y flexion de la rodilla, en grados */
function piernas(P: Rumbos, f: number, amp: number, rod: number, abre = 0): Pose {
  const a = S(f) * amp, b = -a, c = C(f);
  return P({}, { musloA: 178 - abre - a, piernaA: 182 - abre - a + 6 + M(0, c) * rod, musloB: 184 + abre - b, piernaB: 186 + abre - b + 6 + M(0, -c) * rod });
}
/** piernas de un golpe: la de delante flexiona y la de atras empuja */
const zancada = (k: number): Pose => ({ musloA: 176 - 34 * k, piernaA: 178 + 14 * k, musloB: 190 + 26 * k, piernaB: 200 + 34 * k });
const agacha = (k: number): Pose => ({ musloA: 168 - 40 * k, piernaA: 186 + 34 * k, musloB: 192 + 6 * k, piernaB: 200 + 52 * k });

// --- Minero Cristalizado: lento; todo el peso va en el brazo de cuarzo
function minero(vista: string, ancho: number, punta: [number, number], mano: [number, number], pieA: [number, number], pieB: [number, number]): LibroBicho {
  const P = rumbos([vista, { brazoA: 'manoA', manoA: punta, brazoB: 'manoB', manoB: mano, musloA: 'piernaA', piernaA: pieA, musloB: 'piernaB', piernaB: pieB }]);
  return {
    veloz: 1.7, zancada: 1.55, lomo: 0.12, absolutos: [],
    cuelga: { falda: { k: 46, c: 6, peso: 0.7, viento: 0.2, tiron: 0.2, vaiven: 0.03, ritmo: 1.7 } },
    quieto: P({ torso: 0.04 }, { manoB: 140 }),
    aturdido: P({ torso: 0.42, cabeza: 0.35 }, { brazoA: 205, manoA: 196, brazoB: 170, manoB: 172, ...agacha(0.4) }),
    respira: (t, k) => ({ torso: S(t * 1.3) * 0.028 * k, cabeza: (S(t * 1.3 - 0.9) * 0.05 + (S(t * 0.8) > 0.9 ? S(t * 34) * 0.035 : 0)) * k, brazoA: S(t * 1.3 - 0.5) * 0.04 * k, manoA: S(t * 1.3 - 1.1) * 0.05 * k, manoB: S(t * 1.7) * 0.07 * k }),
    // el brazo pesa: el cuerpo se vence hacia ese lado a cada paso
    anda: (f, k) => por({ ...piernas(P, f, 21, 34, 4), torso: 0.12 + M(0, S(f)) * 0.12, cabeza: -0.06 - M(0, S(f)) * 0.08, raiz: S(f) * 0.045, brazoA: S(f) * 0.12, manoA: S(f - 0.7) * 0.1, brazoB: -S(f) * 0.22, manoB: -0.12 }, k),
    clips: {
      mazo: {
        w: P({ x: -0.07, torso: -0.3, cabeza: 0.22 }, { brazoA: 322, manoA: 356, brazoB: 120, manoB: 84, ...zancada(-0.15) }),
        s: [[0.1, P({ x: 0.06, torso: 0.02, cabeza: 0.02 }, { brazoA: 400, manoA: 424, brazoB: 150, manoB: 130, ...zancada(0.5) })], [0.34, P({ x: ancho, torso: 0.6, cabeza: -0.3 }, { brazoA: 494, manoA: 504, brazoB: 200, manoB: 180, ...zancada(1) })],
          [0.66, P({ x: ancho, torso: 0.66, cabeza: -0.34 }, { brazoA: 498, manoA: 506, brazoB: 196, manoB: 186, ...zancada(1.05) })], [0.95, P({ x: ancho * 0.5, torso: 0.34, cabeza: -0.1 }, { brazoA: 520, manoA: 534, brazoB: 176, manoB: 160, ...zancada(0.5) })]],
        pega: 0.15,
      },
      gancho: {
        w: P({ x: -0.05, torso: 0.22, cabeza: -0.16 }, { brazoA: 246, manoA: 262, brazoB: 110, manoB: 80, ...agacha(0.35) }),
        s: [[0.1, P({ x: 0.06, torso: 0.18 }, { brazoA: 196, manoA: 204, brazoB: 166, manoB: 146, ...zancada(0.4) })], [0.26, P({ x: ancho * 0.8, torso: -0.1, cabeza: 0.08 }, { brazoA: 108, manoA: 82, brazoB: 215, manoB: 195, ...zancada(0.8) })],
          [0.42, P({ x: ancho * 0.7, torso: -0.16, cabeza: 0.12 }, { brazoA: 86, manoA: 56, brazoB: 210, manoB: 190, ...zancada(0.6) })], [0.58, P({ x: ancho * 0.35, torso: 0.02, cabeza: 0 }, { brazoA: 142, manoA: 132, brazoB: 170, manoB: 150, ...zancada(0.25) })]],
        pega: 0.13,
      },
      brote: {
        w: P({ x: -0.05, y: 0, torso: -0.4, cabeza: 0.1 }, { brazoA: 338, manoA: 366, brazoB: 26, manoB: 6, ...zancada(-0.25) }),
        s: [[0.12, P({ x: 0.04, y: 0.07, torso: 0.2, cabeza: -0.1 }, { brazoA: 418, manoA: 436, brazoB: 70, manoB: 66, ...agacha(0.4) })], [0.9, P({ x: ancho * 0.8, torso: 0.56, cabeza: -0.34 }, { brazoA: 484, manoA: 492, brazoB: 146, manoB: 150, ...agacha(0.65) })],
          [1.2, P({ x: ancho * 0.4, torso: 0.32, cabeza: -0.14 }, { brazoA: 510, manoA: 522, brazoB: 160, manoB: 150, ...agacha(0.35) })]],
        pega: 0.17,
      },
    },
    cae: [[0.25, P({ x: -0.06, torso: -0.36, cabeza: -0.5 }, { brazoA: 262, manoA: 290, brazoB: 110, manoB: 80 })], [0.75, P({ torso: 0.4, cabeza: 0.5 }, { brazoA: 172, manoA: 164, brazoB: 166, manoB: 160, musloA: 128, piernaA: 236, musloB: 168, piernaB: 262 })],
      [99, P({ x: 0.12, raiz: 1.18, torso: 0.3, cabeza: 0.2, tumba: 1 }, { brazoA: 16, manoA: 10, brazoB: 18, manoB: 10, musloA: 172, piernaA: 200, musloB: 190, piernaB: 206 })]],
  };
}

// --- Guardian Congelado: se cubre con el escudo de la campana y solo se descubre al atacar
const PG = rumbos(['guardian', { brazoA: 'manoA', manoA: 'arma', arma: [178, 214], brazoB: 'manoB', manoB: 'escudo', musloA: 'piernaA', piernaA: [180, 230], musloB: 'piernaB', piernaB: [92, 238] }, ['arma']]);
const GUARDIAN: LibroBicho = {
  veloz: 2, zancada: 1.6, lomo: 0.1, absolutos: ['arma', 'escudo'],
  cuelga: {
    capa: { k: 34, c: 5, peso: 0.35, viento: 0.3, tiron: 0.35, vaiven: 0.06, ritmo: 1.6 },
    faldaB: { k: 44, c: 6, peso: 0.6, viento: 0.24, tiron: 0.24, vaiven: 0.03, ritmo: 1.5 },
    falda: { k: 50, c: 6, peso: 0.8, viento: 0.18, tiron: 0.2, vaiven: 0.028, ritmo: 2 },
  },
  quieto: PG({}, { brazoB: 160, manoB: 104 }),
  aturdido: PG({ torso: 0.36, cabeza: 0.4, escudo: 0.5 }, { brazoA: 200, manoA: 190, arma: 150, brazoB: 186, manoB: 176, ...agacha(0.45) }),
  guardia: PG({ torso: 0.14, cabeza: -0.08, escudo: -0.05 }, { brazoA: 236, manoA: 214, arma: 78, brazoB: 164, manoB: 76, ...agacha(0.35) }),
  respira: (t, k) => ({ torso: S(t * 1.2) * 0.018 * k, cabeza: S(t * 1.2 - 0.8) * 0.03 * k, brazoB: S(t * 1.2 - 0.4) * 0.03 * k, escudo: S(t * 1.2 - 1) * 0.015 * k, brazoA: S(t * 1.2 + 0.5) * 0.02 * k, arma: S(t * 1.2 + 0.2) * 0.014 * k }),
  anda: (f, k) => por({ ...piernas(PG, f, 24, 32, 3), torso: 0.08 + C(f * 2) * 0.03, cabeza: -0.05, raiz: S(f) * 0.03, brazoA: -S(f) * 0.12, arma: -0.12 + S(f) * 0.05, brazoB: -0.12 + S(f) * 0.05, escudo: S(f) * 0.03 }, k),
  clips: {
    estocada: {
      w: PG({ x: -0.1, torso: -0.1, cabeza: 0.06, escudo: -0.08 }, { brazoA: 250, manoA: 150, arma: 88, brazoB: 158, manoB: 78, ...agacha(0.35) }),
      s: [[0.09, PG({ x: 0.1, torso: 0.18, escudo: 0.04 }, { brazoA: 160, manoA: 112, arma: 90, brazoB: 164, manoB: 102, ...zancada(0.7) })], [0.32, PG({ x: 0.3, torso: 0.42, cabeza: -0.26, escudo: 0.08 }, { brazoA: 100, manoA: 92, arma: 94, brazoB: 166, manoB: 116, ...zancada(1.25) })],
        [0.5, PG({ x: 0.28, torso: 0.36, cabeza: -0.2, escudo: 0.06 }, { brazoA: 108, manoA: 96, arma: 98, brazoB: 164, manoB: 112, ...zancada(1.15) })]],
      pega: 0.14,
    },
    tajo: {
      w: PG({ x: -0.06, torso: -0.28, cabeza: 0.2, escudo: -0.12 }, { brazoA: 312, manoA: 340, arma: -46, brazoB: 152, manoB: 80, ...zancada(-0.1) }),
      s: [[0.1, PG({ x: 0.08, torso: 0.08, escudo: 0.06 }, { brazoA: 396, manoA: 410, arma: 40, brazoB: 160, manoB: 98, ...zancada(0.5) })], [0.32, PG({ x: 0.2, torso: 0.52, cabeza: -0.3, escudo: 0.12 }, { brazoA: 474, manoA: 478, arma: 122, brazoB: 164, manoB: 114, ...zancada(1) })],
        [0.6, PG({ x: 0.2, torso: 0.56, cabeza: -0.3, escudo: 0.12 }, { brazoA: 478, manoA: 482, arma: 126, brazoB: 162, manoB: 112, ...zancada(1.05) })]],
      pega: 0.15,
    },
    embate: { // carga con el escudo por delante; el recorrido lo pone juego/bichos.ts
      w: PG({ x: -0.08, torso: 0.2, cabeza: -0.1, escudo: -0.06 }, { brazoA: 244, manoA: 226, arma: 70, brazoB: 160, manoB: 74, ...agacha(0.7) }),
      s: [[0.3, PG({ torso: 0.44, cabeza: -0.24, escudo: 0.06 }, { brazoA: 250, manoA: 236, arma: 74, brazoB: 104, manoB: 78, ...zancada(1.2) })], [0.56, PG({ torso: 0.3, cabeza: -0.2, escudo: -0.22 }, { brazoA: 246, manoA: 230, arma: 74, brazoB: 88, manoB: 66, ...zancada(0.9) })],
        [0.95, PG({ torso: 0.24, cabeza: 0.1, escudo: 0.16 }, { brazoA: 214, manoA: 200, arma: 110, brazoB: 160, manoB: 130, ...zancada(0.4) })]],
      pega: 0.38,
    },
  },
  cae: [[0.25, PG({ x: -0.06, torso: -0.3, cabeza: -0.4, escudo: 0.4 }, { brazoA: 262, manoA: 250, arma: 60, brazoB: 170, manoB: 130 })], [0.8, PG({ torso: 0.3, cabeza: 0.5, escudo: 0.75 }, { brazoA: 190, manoA: 180, arma: 100, brazoB: 164, manoB: 120, musloA: 126, piernaA: 238, musloB: 170, piernaB: 264 })],
    [99, PG({ x: 0.1, raiz: 1.2, torso: 0.26, cabeza: 0.2, escudo: 1.48, tumba: 1 }, { brazoA: 185, manoA: 180, arma: 92, brazoB: 20, manoB: 15, musloA: 172, piernaA: 198, musloB: 192, piernaB: 206 })]],
};

// --- Lenador de Piedra: hacha a dos tiempos y raices que obedecen al golpe
function lenador(vista: string, filo: [number, number], garra: [number, number], pieA: [number, number], pieB: [number, number], reposo: Pose, base: Pose): LibroBicho {
  const P = rumbos([vista, { brazoA: 'manoA', manoA: 'arma', arma: filo, brazoB: 'manoB', manoB: garra, musloA: 'piernaA', piernaA: pieA, musloB: 'piernaB', piernaB: pieB }, ['arma']]);
  const del = vista === 'talador'; // el talador lleva el hacha en el brazo delantero y la garra en el trasero
  return {
    veloz: 1.9, zancada: 1.6, lomo: 0.1, absolutos: ['arma'],
    cuelga: { barba: { k: 60, c: 6, peso: 0.7, viento: 0.2, tiron: 0.25, vaiven: 0.05, ritmo: 1.8 } },
    quieto: P(base, reposo),
    aturdido: P({ torso: 0.36, cabeza: 0.34 }, del ? { brazoA: 170, manoA: 162, arma: 118, brazoB: 206, manoB: 196, ...agacha(0.4) } : { brazoA: 196, manoA: 190, arma: 150, brazoB: 186, manoB: 180, ...agacha(0.4) }),
    respira: (t, k) => ({ torso: S(t * 1.2) * 0.026 * k, cabeza: S(t * 1.2 - 0.8) * 0.04 * k, brazoA: S(t * 1.2 - 0.4) * 0.035 * k, arma: S(t * 1.2 - 0.9) * 0.04 * k, brazoB: S(t * 1.2 + 0.4) * 0.03 * k, manoB: S(t * 2.1) * 0.05 * k }),
    anda: (f, k) => por({ ...piernas(P, f, 24, 34, 3), torso: 0.1 + C(f * 2) * 0.035, cabeza: -0.06, raiz: S(f) * 0.04, brazoA: -S(f) * 0.12, arma: -S(f - 0.4) * 0.08, brazoB: S(f) * 0.3, manoB: -0.1 + S(f - 0.6) * 0.14 }, k),
    clips: del ? {
      hachazo: {
        w: P({ x: -0.07, torso: -0.24, cabeza: 0.16 }, { brazoA: 26, manoA: 12, arma: -20, brazoB: 245, manoB: 220, ...zancada(-0.15) }),
        s: [[0.1, P({ x: 0.08, torso: 0.12, cabeza: 0 }, { brazoA: 72, manoA: 88, arma: 64, brazoB: 215, manoB: 195, ...zancada(0.5) })], [0.32, P({ x: 0.2, torso: 0.36, cabeza: -0.2 }, { brazoA: 122, manoA: 132, arma: 108, brazoB: 235, manoB: 225, ...zancada(0.95) })],
          [0.62, P({ x: 0.2, torso: 0.4, cabeza: -0.22 }, { brazoA: 126, manoA: 136, arma: 112, brazoB: 238, manoB: 228, ...zancada(1) })], [0.86, P({ x: 0.1, torso: 0.2, cabeza: -0.08 }, { brazoA: 150, manoA: 152, arma: 118, brazoB: 216, manoB: 200, ...zancada(0.4) })]],
        pega: 0.15,
      },
      siega: {
        w: P({ x: -0.05, torso: 0.16, cabeza: -0.1 }, { brazoA: 168, manoA: 156, arma: 148, brazoB: 245, manoB: 230, ...zancada(0) }),
        s: [[0.08, P({ x: 0.08, torso: 0.06 }, { brazoA: 112, manoA: 98, arma: 96, brazoB: 235, manoB: 220, ...zancada(0.5) })], [0.24, P({ x: 0.2, torso: -0.06, cabeza: 0.08 }, { brazoA: 64, manoA: 56, arma: 48, brazoB: 255, manoB: 240, ...zancada(0.95) })],
          [0.44, P({ x: 0.16, torso: 0.04, cabeza: 0.02 }, { brazoA: 78, manoA: 72, arma: 62, brazoB: 248, manoB: 234, ...zancada(0.8) })]],
        pega: 0.13,
      },
      brote: {
        w: P({ x: -0.04, y: 0, torso: -0.28, cabeza: 0.08 }, { brazoA: 16, manoA: 8, arma: -10, brazoB: 280, manoB: 268, ...zancada(-0.2) }),
        s: [[0.12, P({ y: 0.06, torso: 0.14, cabeza: -0.08 }, { brazoA: 84, manoA: 96, arma: 78, brazoB: 230, manoB: 215, ...agacha(0.35) })], [0.95, P({ x: 0.14, torso: 0.42, cabeza: -0.26 }, { brazoA: 132, manoA: 138, arma: 112, brazoB: 245, manoB: 235, ...agacha(0.65) })],
          [1.25, P({ x: 0.06, torso: 0.24, cabeza: -0.1 }, { brazoA: 152, manoA: 152, arma: 118, brazoB: 222, manoB: 205, ...agacha(0.35) })]],
        pega: 0.17,
      },
    } : {
      hachazo: {
        w: P({ x: -0.07, torso: -0.32, cabeza: 0.24 }, { brazoA: 318, manoA: 342, arma: -52, brazoB: 60, manoB: 20, ...zancada(-0.15) }),
        s: [[0.1, P({ x: 0.08, torso: 0.06, cabeza: 0 }, { brazoA: 392, manoA: 410, arma: 34, brazoB: 110, manoB: 90, ...zancada(0.5) })], [0.32, P({ x: 0.2, torso: 0.5, cabeza: -0.28 }, { brazoA: 470, manoA: 476, arma: 114, brazoB: 200, manoB: 206, ...zancada(1) })],
          [0.62, P({ x: 0.2, torso: 0.54, cabeza: -0.3 }, { brazoA: 474, manoA: 480, arma: 118, brazoB: 204, manoB: 210, ...zancada(1.05) })], [0.86, P({ x: 0.1, torso: 0.28, cabeza: -0.1 }, { brazoA: 496, manoA: 504, arma: 114, brazoB: 184, manoB: 180, ...zancada(0.4) })]],
        pega: 0.15,
      },
      siega: {
        w: P({ x: -0.05, torso: -0.2, cabeza: 0.16 }, { brazoA: 248, manoA: 236, arma: -96, brazoB: 110, manoB: 80, ...zancada(0) }),
        s: [[0.08, P({ x: 0.08, torso: 0.06 }, { brazoA: 206, manoA: 196, arma: -8, brazoB: 170, manoB: 150, ...zancada(0.5) })], [0.24, P({ x: 0.2, torso: 0.3, cabeza: -0.14 }, { brazoA: 118, manoA: 98, arma: 92, brazoB: 226, manoB: 214, ...zancada(0.95) })],
          [0.44, P({ x: 0.16, torso: 0.36, cabeza: -0.16 }, { brazoA: 104, manoA: 92, arma: 126, brazoB: 222, manoB: 210, ...zancada(0.85) })]],
        pega: 0.13,
      },
      brote: {
        w: P({ x: -0.04, y: 0, torso: -0.4, cabeza: 0.06 }, { brazoA: 336, manoA: 356, arma: -30, brazoB: 24, manoB: 4, ...zancada(-0.25) }),
        s: [[0.12, P({ y: 0.06, torso: 0.16, cabeza: -0.1 }, { brazoA: 412, manoA: 426, arma: 50, brazoB: 80, manoB: 70, ...agacha(0.4) })], [0.95, P({ x: 0.14, torso: 0.54, cabeza: -0.34 }, { brazoA: 478, manoA: 486, arma: 114, brazoB: 150, manoB: 158, ...agacha(0.65) })],
          [1.25, P({ x: 0.06, torso: 0.34, cabeza: -0.14 }, { brazoA: 500, manoA: 508, arma: 112, brazoB: 170, manoB: 170, ...agacha(0.35) })]],
        pega: 0.17,
      },
    },
    cae: del
      ? [[0.25, P({ x: -0.06, torso: -0.26, cabeza: -0.35 }, { brazoA: 146, manoA: 136, arma: 100, brazoB: 230, manoB: 215 })], [0.8, P({ torso: 0.28, cabeza: 0.42 }, { brazoA: 140, manoA: 130, arma: 102, brazoB: 205, manoB: 195, musloA: 126, piernaA: 238, musloB: 170, piernaB: 264 })],
        [99, P({ x: 0.12, raiz: 1.18, torso: 0.24, cabeza: 0.2, tumba: 1 }, { brazoA: 18, manoA: 12, arma: 90, brazoB: 195, manoB: 190, musloA: 172, piernaA: 200, musloB: 192, piernaB: 206 })]]
      : [[0.25, P({ x: -0.06, torso: -0.34, cabeza: -0.4 }, { brazoA: 262, manoA: 280, arma: -20, brazoB: 120, manoB: 90 })], [0.8, P({ torso: 0.34, cabeza: 0.46 }, { brazoA: 180, manoA: 174, arma: 105, brazoB: 168, manoB: 164, musloA: 126, piernaA: 238, musloB: 170, piernaB: 264 })],
        [99, P({ x: 0.12, raiz: 1.2, torso: 0.28, cabeza: 0.2, tumba: 1 }, { brazoA: 18, manoA: 12, arma: 90, brazoB: 16, manoB: 10, musloA: 172, piernaA: 200, musloB: 192, piernaB: 206 })]],
  };
}

// --- Garza de Sal: cuello que se dispara, golpe de alas y picado
interface Alas { quieta: Pose; alza: Pose; baja: Pose; atras: Pose }
function garza(vista: string, pico: [number, number], pieA: [number, number], pieB: [number, number], alaA: [number, number], alaB: [number, number] | null, alas: Alas, cierra: number, cuello: Pose): LibroBicho {
  const P = rumbos([vista, { cuelloA: 'cuelloB', cuelloB: 'cabeza', cabeza: pico, musloA: 'piernaA', piernaA: 'pieA', musloB: 'piernaB', piernaB: 'pieB', alaA, ...(alaB ? { alaB } : {}), pieA, pieB }, ['pieA', 'pieB']]);
  const patas = (k: number): Pose => ({ musloA: 188 - 30 * k, piernaA: 158 + 44 * k, musloB: 206 - 6 * k, piernaB: 182 + 40 * k }), vuelo: Pose = { musloA: 236, piernaA: 262, musloB: 244, piernaB: 268 };
  return {
    veloz: 2.9, zancada: 1.5, lomo: 0.12, absolutos: ['pieA', 'pieB'],
    cuelga: {
      alaA: { k: 80, c: 7, peso: 0, viento: 0.1, tiron: 0.2, vaiven: 0.035, ritmo: 2.2 },
      ...(alaB ? { alaB: { k: 80, c: 7, peso: 0, viento: 0.1, tiron: 0.2, vaiven: 0.035, ritmo: 2.4 } } : {}),
      cola: { k: 70, c: 7, peso: 0, viento: -0.1, tiron: 0.2, vaiven: 0.03, ritmo: 1.9 },
    },
    quieto: P({}, { ...cuello, ...alas.quieta }),
    aturdido: P({ torso: 0.2, boca: cierra + 0.3 }, { cuelloA: 118, cuelloB: 100, cabeza: 160, ...patas(0.5), ...alas.baja }),
    respira: (t, k) => ({ torso: S(t * 1.7) * 0.02 * k, cuelloA: S(t * 1.7 - 0.6) * 0.03 * k, cuelloB: S(t * 1.7 - 1.2) * 0.05 * k, cabeza: (-S(t * 1.7 - 1.4) * 0.06 + (S(t * 0.6) > 0.8 ? 0.16 : 0)) * k, boca: S(t * 1.1) > 0.85 ? S(t * 30) * 0.06 * k : 0, alaA: S(t * 1.7) * 0.04 * k, alaB: -S(t * 1.7) * 0.04 * k }),
    // zancuda: recoge la pata entera antes de posarla y compensa con la cabeza
    anda: (f, k) => {
      const a = S(f) * 22, c = C(f), x = M(0, c), y = M(0, -c);
      return por({ ...P({}, { musloA: 194 - a - x * 14, piernaA: 160 - a * 0.7 + x * 58, musloB: 200 + a - y * 14, piernaB: 172 + a * 0.7 + y * 58 }), pieA: x * 0.7, pieB: y * 0.7, torso: 0.03 + C(f * 2) * 0.03, cuelloA: S(f * 2) * 0.07, cuelloB: -S(f * 2 + 0.5) * 0.12, cabeza: S(f * 2 + 0.5) * 0.06, alaA: S(f * 2) * 0.06, alaB: -S(f * 2) * 0.06 }, k);
    },
    clips: {
      picotazo: {
        w: P({ x: -0.1, torso: -0.16, boca: cierra }, { cuelloA: 34, cuelloB: -34, cabeza: 104, ...patas(0.35), ...alas.alza }),
        s: [[0.07, P({ x: 0.06, torso: 0.1, boca: cierra }, { cuelloA: 66, cuelloB: 58, cabeza: 98, ...patas(0.2), ...alas.atras })], [0.19, P({ x: 0.22, torso: 0.26, boca: cierra }, { cuelloA: 88, cuelloB: 90, cabeza: 98, musloA: 152, piernaA: 150, musloB: 226, piernaB: 212, ...alas.atras })],
          [0.36, P({ x: 0.16, torso: 0.18, boca: cierra + 0.2 }, { cuelloA: 80, cuelloB: 60, cabeza: 112, ...patas(0.3), ...alas.quieta })]],
        pega: 0.13,
      },
      aletazo: {
        w: P({ x: -0.04, torso: -0.3, boca: cierra + 0.4 }, { cuelloA: 40, cuelloB: -20, cabeza: 90, ...patas(0.5), ...alas.alza }),
        s: [[0.12, P({ x: 0.06, y: 0.05, torso: -0.12, boca: cierra + 0.45 }, { cuelloA: 62, cuelloB: 20, cabeza: 104, ...patas(0.1), ...alas.baja })], [0.3, P({ x: 0.1, torso: 0.14, boca: cierra + 0.4 }, { cuelloA: 74, cuelloB: 40, cabeza: 112, ...patas(0.3), ...alas.baja })],
          [0.48, P({ x: 0.04, torso: 0, boca: cierra + 0.2 }, { cuelloA: 64, cuelloB: 10, cabeza: 110, ...patas(0.2), ...alas.quieta })]],
        pega: 0.11,
      },
      salto: {
        w: P({ x: -0.1, torso: -0.06, boca: cierra + 0.1 }, { cuelloA: 60, cuelloB: -10, cabeza: 108, ...patas(1), ...alas.alza }),
        s: [[0.13, P({ x: 0.2, y: 0.4, torso: -0.3, boca: cierra + 0.3 }, { cuelloA: 60, cuelloB: 20, cabeza: 100, ...vuelo, ...alas.baja })], [0.27, P({ x: 0.55, y: 0.62, torso: -0.05, boca: cierra + 0.2 }, { cuelloA: 76, cuelloB: 60, cabeza: 116, ...vuelo, ...alas.alza })],
          [0.44, P({ x: 0.95, torso: 0.4, boca: cierra }, { cuelloA: 98, cuelloB: 104, cabeza: 128, musloA: 170, piernaA: 170, musloB: 214, piernaB: 210, ...alas.atras })], [0.66, P({ x: 0.95, torso: 0.24, boca: cierra + 0.1 }, { cuelloA: 92, cuelloB: 86, cabeza: 132, ...patas(0.9), ...alas.quieta })]],
        pega: 0.44, queda: true,
      },
    },
    cae: [[0.22, P({ x: -0.04, y: 0.06, torso: -0.3, boca: cierra + 0.5 }, { cuelloA: 30, cuelloB: -30, cabeza: 60, ...alas.alza })], [0.7, P({ torso: 0.16, boca: cierra + 0.3 }, { cuelloA: 90, cuelloB: 80, cabeza: 140, musloA: 140, piernaA: 226, musloB: 160, piernaB: 240, ...alas.baja })],
      [99, P({ x: 0.06, torso: 0.2, boca: cierra + 0.2, tumba: 1 }, { cuelloA: 100, cuelloB: 100, cabeza: 112, musloA: 120, piernaA: 250, musloB: 240, piernaB: 262, ...alas.baja })]],
  };
}

export const LIBRO_RIVALES: Record<string, LibroBicho> = {
  minero: minero('minero', 0.2, [16, 56], [240, 146], [178, 232], [78, 236]),
  capataz: minero('capataz', 0.16, [50, 196], [214, 162], [178, 232], [86, 236]),
  guardian: GUARDIAN,
  lenador: lenador('lenador', [110, 45], [198, 190], [164, 232], [84, 236], { brazoA: 244, manoA: -8, arma: 20 }, {}),
  talador: lenador('talador', [212, 180], [46, 165], [142, 232], [60, 238], {}, {}),
  garza: garza('garza', [236, 148], [166, 226], [84, 236], [62, 62], [200, 60], { quieta: { alaA: 300, alaB: 62 }, alza: { alaA: 338, alaB: 24 }, baja: { alaA: 262, alaB: 78 }, atras: { alaA: 286, alaB: 40 } }, -0.34, { cuelloA: 82, cuelloB: 4, cabeza: 108 }),
  garza_vieja: garza('garza_vieja', [229, 74], [160, 229], [104, 234], [52, 16], [190, 22], { quieta: { alaA: 294, alaB: 66 }, alza: { alaA: 336, alaB: 26 }, baja: { alaA: 260, alaB: 82 }, atras: { alaA: 282, alaB: 42 } }, 0, {}),
};
