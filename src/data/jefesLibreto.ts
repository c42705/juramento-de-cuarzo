/**
 * Poses y ataques de cada custodio para HojaRig.
 * Angulos en radianes, antihorario, con la figura mirando a la izquierda; x e y en alturas de la figura.
 * Vistas libres: `arma` es el angulo del asta en el mundo (0: filo arriba, 1.57: al frente, -1.57: atras).
 * Vistas pintadas (ataque, rodilla, carga...): giros sobre la pose dibujada en la hoja.
 * `ik` lleva la mano libre al asta a `agarre` del puno (hacia el filo); `alas` las levanta.
 */
export type Pose = Record<string, number>;
export type BossClip = 'tajo' | 'reves' | 'estocada' | 'giro' | 'salto' | 'conjuro' | 'nova' | 'verdugo';
export interface Tramo { vista?: string; pose: Pose; frente?: Pose; espalda?: Pose; entra?: Pose; /** vista en furia */ furia?: string }
export interface Clip { w: Tramo; s: Tramo; vueltas?: number; dura: number; /** segundos que se adelanta soltar() para que el impacto visual coincida con el dano */ pega?: number }
export interface Libreto {
  clips: Record<BossClip, Clip>;
  /** vistas en las que gira el cuerpo entero; las demas son poses pintadas */
  libres: string[];
  quieto: Record<string, Pose>;
  andar: Pose; guardia: Pose; rugido: Tramo; cae: string;
  /** derrumbe breve (0,4-0,8 s) en perfil antes de entrar en `cae` (rodilla) */
  derrumbe?: [number, Pose][];
  /** vista de perfil cuando esta parado */
  parado?: string;
  /** altura a la que flota (sin pies en el suelo) */
  flota?: number;
  filo: number;
}

const CENTINELA: Libreto = {
  libres: ['perfil', 'frente', 'espalda'], cae: 'rodilla', filo: 0.52,
  clips: {
    tajo: {
      w: { vista: 'perfil', pose: { torso: -0.26, cabeza: 0.2, brazoA: -2.35, manoA: -0.55, arma: -1.05, ik: 1, agarre: -0.16, musloA: 0.28, piernaA: 0.12, musloB: -0.34, piernaB: 0.2, x: 0.06 } },
      s: { vista: 'ataque', entra: { torso: -0.34, cabeza: -0.2, arma: -0.24, x: 0.07 }, pose: { torso: 0.05, cabeza: 0.04, arma: -0.07, x: -0.07 } },
      dura: 0.42, pega: 0.11,
    },
    reves: {
      w: { vista: 'ataque', entra: { torso: -0.1, arma: -0.12 }, pose: { torso: 0.1, cabeza: -0.06, arma: 0.07, x: 0.05 } },
      s: { vista: 'perfil', entra: { torso: 0.3, brazoA: -0.5, manoA: -0.2, arma: 2.2, ik: 1, agarre: 0.2 }, pose: { torso: -0.24, cabeza: 0.16, brazoA: -2.3, manoA: -0.25, arma: 0.1, ik: 0, agarre: 0.2, brazoB: 0.7, manoB: -0.3, musloB: -0.5, piernaB: 0.3, musloA: 0.42, x: -0.1 } },
      dura: 0.4, pega: 0.11,
    },
    estocada: {
      w: { vista: 'perfil', pose: { torso: -0.1, cabeza: 0.1, brazoA: 0.75, manoA: -1.75, arma: 1.5, ik: 1, agarre: 0.24, musloA: 0.3, piernaA: 0.35, musloB: -0.5, piernaB: 0.55, x: 0.12 } },
      s: { vista: 'perfil', pose: { torso: 0.34, cabeza: -0.24, brazoA: -1.2, manoA: -0.3, arma: 1.6, ik: 1, agarre: 0.14, musloA: 0.72, piernaA: 0.12, musloB: -0.92, piernaB: 0.72, x: -0.24 } },
      dura: 0.4, pega: 0.1,
    },
    giro: {
      w: { vista: 'perfil', pose: { torso: -0.12, cabeza: 0.12, brazoA: 0.5, manoA: -0.9, arma: -1.7, ik: 1, agarre: 0.12, musloA: 0.3, piernaA: 0.35, musloB: -0.45, piernaB: 0.55 } },
      s: {
        pose: { torso: 0.08, brazoA: -1.05, manoA: -0.35, arma: 1.62, ik: 1, agarre: 0.12, musloA: 0.35, piernaA: 0.2, musloB: -0.4, piernaB: 0.4 },
        frente: { torso: -0.06, brazoA: 0.1, manoA: 0.1, arma: 1.5, brazoB: 0.9, manoB: 0.4, musloA: -0.16, musloB: 0.16 },
        espalda: { torso: 0.06, brazoA: -0.95, manoA: -0.4, arma: 1.5, brazoB: 0.9, manoB: 0.4, musloA: -0.16, musloB: 0.16 },
      },
      vueltas: 2,
      dura: 0.66, pega: 0.1,
    },
    salto: {
      w: { vista: 'perfil', pose: { torso: -0.2, cabeza: 0.22, brazoA: -2.7, manoA: -0.4, arma: -1.25, ik: 1, agarre: -0.16, musloA: -0.5, piernaA: 1.25, musloB: -1.15, piernaB: 1.3 } },
      s: { vista: 'ataque', entra: { torso: -0.38, cabeza: -0.25, arma: -0.28, y: 0.04 }, pose: { torso: 0.09, cabeza: 0.1, arma: -0.06, y: 0 } },
      dura: 0.5, pega: 0.08,
    },
    verdugo: {
      w: { vista: 'perfil', pose: { torso: -0.3, cabeza: 0.24, brazoA: -2.8, manoA: -0.3, arma: -0.7, ik: 1, agarre: -0.16, musloA: 0.3, piernaA: 0.1, musloB: -0.4, piernaB: 0.3, x: 0.08 } },
      s: { vista: 'ataque', entra: { torso: -0.38, cabeza: -0.25, arma: -0.28 }, pose: { torso: 0.1, cabeza: 0.1, arma: -0.06, x: -0.1 } },
      dura: 0.55, pega: 0.12,
    },
    conjuro: {
      w: { vista: 'frente', pose: { torso: 0.05, cabeza: 0.08, brazoA: 0.08, arma: 0.06, brazoB: 0.5, manoB: 1.5, punoB: 0.3 } },
      s: { vista: 'frente', pose: { torso: -0.06, cabeza: -0.1, brazoA: -0.3, manoA: -0.25, arma: -0.05, brazoB: 1.7, manoB: 0.75, punoB: 0.35 } },
      dura: 0.5, pega: 0.1,
    },
    nova: {
      w: { vista: 'frente', pose: { torso: -0.05, cabeza: -0.12, brazoA: -0.75, manoA: -0.75, arma: -0.1, brazoB: 1.75, manoB: 0.8, punoB: 0.3 } },
      s: { vista: 'rodilla', entra: { torso: -0.3, cabeza: -0.35, brazoB: 0.2, y: 0.02 }, pose: { torso: 0.05, cabeza: 0.06, y: 0 } },
      dura: 0.6, pega: 0.1,
    },
  },
  quieto: {
    perfil: { torso: 0.05, cabeza: -0.03, brazoA: -0.1, manoA: -1.05, arma: 0.62, ik: 1, agarre: 0.2, musloA: 0.16, piernaA: 0.08, musloB: -0.24, piernaB: 0.2 },
    frente: { arma: 0.05 },
    espalda: { brazoA: -0.35, manoA: -0.55, arma: 0.2 },
  },
  // camina arrastrando el filo por el suelo, detras
  andar: { torso: 0.13, cabeza: -0.08, brazoA: 0.42, manoA: -0.3, arma: -2.16, ik: 0, agarre: 0.1, brazoB: 0, manoB: -0.35 },
  guardia: { torso: -0.08, cabeza: 0.06, brazoA: -0.85, manoA: -0.95, arma: 0.2, ik: 1, agarre: -0.18, musloA: 0.3, piernaA: 0.2, musloB: -0.36, piernaB: 0.32 },
  rugido: { vista: 'frente', pose: { torso: 0.02, cabeza: -0.14, brazoA: -0.35, manoA: -0.2, arma: 0.24, brazoB: 1.15, manoB: 0.6, punoB: 0.3, musloA: -0.08, musloB: 0.08 } },
  derrumbe: [
    [0.18, { torso: -0.26, cabeza: -0.28, brazoA: -0.45, manoA: -0.5, arma: 0.35, ik: 0, brazoB: 0.35, manoB: -0.25, musloA: 0.34, piernaA: 0.45, musloB: -0.24, piernaB: 0.48, x: 0.04 }],
    [0.44, { torso: 0.3, cabeza: 0.36, brazoA: 0.12, manoA: -0.35, arma: 1.12, ik: 0, brazoB: 0.55, manoB: -0.4, musloA: 0.92, piernaA: 1.55, musloB: 0.25, piernaB: 1.62, y: -0.04 }],
    [0.62, { torso: 0.5, cabeza: 0.48, brazoA: 0.28, manoA: -0.3, arma: 1.42, ik: 0, brazoB: 0.68, manoB: -0.35, musloA: 1.24, piernaA: 1.88, musloB: 0.58, piernaB: 1.94, y: -0.08 }],
  ],
};

/** Maren flota: el baculo gobierna el gesto y las alas marcan la fuerza. De perfil el brazo ya esta extendido: negativo lo sube. */
const MAREN: Libreto = {
  libres: ['neutral', 'perfil', 'frente', 'espalda'], cae: 'rodilla', filo: 0.42, parado: 'neutral', flota: 0.05,
  clips: {
    tajo: {
      w: { vista: 'perfil', pose: { torso: -0.2, cabeza: 0.14, brazoA: -0.45, manoA: -0.25, arma: -0.38, alas: 0.45, x: 0.08, y: 0.05 } },
      s: { vista: 'ataque', entra: { torso: -0.36, cabeza: -0.2, arma: -0.22, alas: 0.6, x: 0.1 }, pose: { torso: 0.04, cabeza: 0.04, arma: 0.03, alas: -0.15, x: -0.1 } },
      dura: 0.42, pega: 0.11,
    },
    reves: {
      w: { vista: 'ataque', entra: { torso: -0.12, arma: -0.1 }, pose: { torso: 0.12, cabeza: -0.05, arma: 0.1, alas: -0.3, x: 0.05 } },
      s: { vista: 'perfil', entra: { torso: 0.3, brazoA: 0.35, arma: 2.0, alas: -0.3 }, pose: { torso: -0.24, cabeza: 0.14, brazoA: -0.55, manoA: -0.2, arma: -0.32, alas: 0.55, x: -0.1, y: 0.05 } },
      dura: 0.42, pega: 0.11,
    },
    estocada: {
      w: { vista: 'perfil', pose: { torso: -0.16, cabeza: 0.12, brazoA: 0.25, manoA: 0.1, arma: 1.35, alas: 0.4, x: 0.16, y: 0.02 } },
      s: { vista: 'ataque', entra: { torso: -0.1, x: 0.14, alas: 0.5 }, pose: { torso: 0.08, cabeza: -0.05, arma: -0.04, alas: -0.3, x: -0.24 } },
      dura: 0.42, pega: 0.1,
    },
    giro: {
      w: { vista: 'perfil', pose: { torso: -0.14, cabeza: 0.1, brazoA: 0.2, arma: 0.9, alas: 0.5, y: 0.04 } },
      s: {
        pose: { torso: 0.1, brazoA: -0.1, arma: 1.5, alas: 0.25, y: 0.06 },
        frente: { torso: -0.05, brazoA: -0.15, arma: 0.72, brazoB: 0.8, alas: 0.3, y: 0.06 },
        espalda: { torso: 0.05, brazoA: -0.6, arma: 0.72, brazoB: 0.7, alas: 0.3, y: 0.06 },
      },
      vueltas: 2,
      dura: 0.7, pega: 0.1,
    },
    salto: {
      w: { vista: 'perfil', pose: { torso: -0.24, cabeza: 0.2, brazoA: -0.5, manoA: -0.25, arma: -0.35, alas: 0.85, falda: 0.35 } },
      s: { vista: 'ataque', entra: { torso: -0.34, cabeza: -0.2, arma: -0.22, alas: 0.9, y: 0.08 }, pose: { torso: 0.08, cabeza: 0.06, arma: 0.05, alas: -0.2, y: 0 } },
      dura: 0.5, pega: 0.08,
    },
    verdugo: {
      w: { vista: 'canaliza', pose: { torso: 0.03, cabeza: -0.12, arma: -0.06, alas: 0.6, y: 0.12 } },
      s: { vista: 'ataque', entra: { torso: -0.36, arma: -0.22, alas: 0.8, y: 0.08 }, pose: { torso: 0.08, arma: 0.04, alas: -0.3, y: 0 } },
      dura: 0.5, pega: 0.11,
    },
    conjuro: {
      w: { vista: 'frente', pose: { torso: 0.05, cabeza: 0.08, brazoA: -0.12, brazoB: 0.35, manoB: 0.25, arma: 0.08, alas: -0.25 } },
      s: { vista: 'canaliza', furia: 'furia', entra: { torso: 0.08, cabeza: 0.12, alas: -0.4, brazoA: 0.35, brazoB: -0.35, y: -0.02 }, pose: { torso: -0.03, cabeza: -0.1, alas: 0.3, brazoA: -0.12, brazoB: 0.12, arma: 0.05, y: 0.06 } },
      dura: 0.55, pega: 0.1,
    },
    nova: {
      w: { vista: 'canaliza', furia: 'furia', pose: { torso: 0.04, cabeza: 0.14, alas: -0.5, brazoA: 0.45, brazoB: -0.45, arma: -0.05, y: -0.02 } },
      s: { vista: 'canaliza', furia: 'furia', pose: { torso: -0.05, cabeza: -0.16, alas: 0.55, brazoA: -0.25, brazoB: 0.25, arma: 0.08, y: 0.12 } },
      dura: 0.65, pega: 0.1,
    },
  },
  quieto: { neutral: { arma: 0.03 }, frente: { arma: 0 }, perfil: { torso: 0.04, arma: 0.06 }, espalda: { brazoA: -0.35, manoA: -0.35, arma: 0.08 } },
  andar: { torso: 0.13, cabeza: -0.08, brazoA: -0.08, arma: 0.22, falda: 0.06, alas: 0.12 },
  guardia: { torso: -0.06, cabeza: 0.05, brazoA: -0.3, arma: 0.5, alas: -0.4 },
  rugido: { vista: 'canaliza', furia: 'furia', pose: { torso: -0.04, cabeza: -0.16, alas: 0.5, brazoA: -0.2, brazoB: 0.2, y: 0.1 } },
  derrumbe: [
    [0.2, { torso: -0.24, cabeza: -0.26, brazoA: -0.24, manoA: -0.1, arma: -0.15, brazoB: 0.25, alas: 0.35, falda: 0.14, x: 0.04 }],
    [0.48, { torso: 0.28, cabeza: 0.38, brazoA: 0.36, manoA: 0.2, arma: 0.88, brazoB: -0.28, alas: -0.58, falda: -0.12, y: -0.12 }],
    [0.68, { torso: 0.5, cabeza: 0.52, brazoA: 0.56, manoA: 0.26, arma: 1.22, brazoB: -0.4, alas: -0.82, falda: -0.2, y: -0.22 }],
  ],
};

const DOS = { ik: 1, agarre: -0.07 };
/** El Rey, fase I: esgrima sobria a dos manos */
const REY1: Libreto = {
  libres: ['perfil', 'frente', 'espalda'], cae: 'rodilla', filo: 0.6,
  clips: {
    tajo: {
      w: { vista: 'carga', entra: { torso: 0.1, arma: 0.35 }, pose: { torso: -0.08, cabeza: 0.06, arma: -0.12, x: 0.06 } },
      s: { vista: 'perfil', entra: { torso: 0.08, brazoA: -1.45, manoA: -0.25, arma: 0.45, ...DOS, musloA: 0.32, piernaA: 0.22, musloB: -0.45, piernaB: 0.4 }, pose: { torso: 0.32, cabeza: -0.22, brazoA: -0.85, manoA: -0.3, arma: 1.95, ...DOS, musloA: 0.62, piernaA: 0.12, musloB: -0.8, piernaB: 0.6, x: -0.16 } },
      dura: 0.42, pega: 0.11,
    },
    reves: {
      w: { vista: 'perfil', pose: { torso: 0.24, cabeza: -0.12, brazoA: -0.2, manoA: -0.35, arma: 2.55, ...DOS, musloA: 0.4, piernaA: 0.3, musloB: -0.6, piernaB: 0.6 } },
      s: { vista: 'perfil', pose: { torso: -0.22, cabeza: 0.16, brazoA: -2.2, manoA: -0.25, arma: 0.15, ik: 0, brazoB: 0.7, manoB: -0.3, musloB: -0.55, piernaB: 0.3, musloA: 0.42, x: -0.12 } },
      dura: 0.4, pega: 0.11,
    },
    estocada: {
      w: { vista: 'perfil', pose: { torso: -0.1, cabeza: 0.1, brazoA: 0.6, manoA: -1.75, arma: 1.5, ...DOS, musloA: 0.3, piernaA: 0.35, musloB: -0.5, piernaB: 0.55, x: 0.14 } },
      s: { vista: 'perfil', pose: { torso: 0.36, cabeza: -0.26, brazoA: -1.35, manoA: -0.15, arma: 1.58, ik: 0, brazoB: 0.9, manoB: -0.2, musloA: 0.75, piernaA: 0.12, musloB: -0.95, piernaB: 0.72, x: -0.28 } },
      dura: 0.42, pega: 0.1,
    },
    giro: {
      w: { vista: 'perfil', pose: { torso: -0.14, cabeza: 0.12, brazoA: 0.4, manoA: -0.8, arma: -1.7, ...DOS, musloA: 0.3, piernaA: 0.35, musloB: -0.45, piernaB: 0.55 } },
      s: {
        pose: { torso: 0.08, brazoA: -1.2, manoA: -0.3, arma: 1.6, ik: 0, brazoB: 0.8, musloA: 0.35, piernaA: 0.2, musloB: -0.4, piernaB: 0.4 },
        frente: { torso: -0.06, arma: 1.5, brazoB: 0.9, manoB: 0.4 },
        espalda: { torso: 0.06, brazoA: -0.6, arma: 1.5, brazoB: 0.9, manoB: 0.4 },
      },
      vueltas: 2,
      dura: 0.62, pega: 0.1,
    },
    salto: {
      w: { vista: 'perfil', pose: { torso: -0.2, cabeza: 0.2, brazoA: -2.6, manoA: -0.3, arma: -0.9, ...DOS, musloA: -0.5, piernaA: 1.2, musloB: -1.1, piernaB: 1.25 } },
      s: { vista: 'rodilla', entra: { torso: -0.3, cabeza: -0.3, manoA: -0.6, y: 0.04 }, pose: { torso: 0.05, y: 0 } },
      dura: 0.5, pega: 0.08,
    },
    verdugo: {
      w: { vista: 'carga', entra: { torso: 0.1, arma: 0.35 }, pose: { torso: -0.14, cabeza: 0.1, arma: -0.2, x: 0.08 } },
      s: { vista: 'rodilla', entra: { torso: -0.35, cabeza: -0.3, manoA: -0.7, y: 0.04 }, pose: { torso: 0.06, y: 0 } },
      dura: 0.55, pega: 0.12,
    },
    conjuro: {
      w: { vista: 'frente', pose: { torso: 0.04, cabeza: 0.1, brazoA: -0.35, manoA: -0.5, arma: 0.05, brazoB: 0.3, manoB: 1.2, punoB: 0.3 } },
      s: { vista: 'frente', pose: { torso: -0.05, cabeza: -0.1, brazoA: 0.15, arma: 1.35, brazoB: 1.4, manoB: 0.5, punoB: 0.3 } },
      dura: 0.5, pega: 0.1,
    },
    nova: {
      w: { vista: 'frente', pose: { torso: -0.04, cabeza: -0.14, brazoA: -0.8, manoA: -0.6, arma: -0.05, brazoB: 1.4, manoB: 0.7 } },
      s: { vista: 'rodilla', entra: { torso: -0.3, cabeza: -0.35, manoA: -0.6, y: 0.04 }, pose: { torso: 0.05, y: 0 } },
      dura: 0.6, pega: 0.1,
    },
  },
  quieto: {
    perfil: { torso: 0.03, brazoA: -0.12, manoA: -0.5, arma: 2.2, ik: 0, agarre: -0.07, musloA: 0.14, piernaA: 0.06, musloB: -0.2, piernaB: 0.16 },
    frente: { arma: 2.95 },
    espalda: { arma: 2.95 },
  },
  andar: { torso: 0.1, cabeza: -0.06, brazoA: 0.3, manoA: -0.25, arma: -2.2, ik: 0, agarre: -0.07, brazoB: 0, manoB: -0.35 },
  guardia: { torso: -0.06, cabeza: 0.05, brazoA: -0.8, manoA: -0.9, arma: 0.35, ...DOS, musloA: 0.3, piernaA: 0.2, musloB: -0.36, piernaB: 0.32 },
  rugido: { vista: 'frente', pose: { torso: 0, cabeza: -0.16, brazoA: -0.5, manoA: -0.3, arma: 0.3, brazoB: 0.9, manoB: 0.5, punoB: 0.3 } },
  derrumbe: [
    [0.18, { torso: -0.26, cabeza: -0.28, brazoA: -0.38, manoA: -0.3, arma: 1.55, ik: 0, brazoB: 0.3, manoB: -0.2, musloA: 0.32, piernaA: 0.45, musloB: -0.24, piernaB: 0.48, x: 0.04 }],
    [0.44, { torso: 0.34, cabeza: 0.38, brazoA: 0.12, manoA: -0.25, arma: 1.92, ik: 0, brazoB: 0.48, manoB: -0.35, musloA: 0.92, piernaA: 1.55, musloB: 0.25, piernaB: 1.62, y: -0.04 }],
    [0.62, { torso: 0.52, cabeza: 0.48, brazoA: 0.24, manoA: -0.25, arma: 2.08, ik: 0, brazoB: 0.62, manoB: -0.3, musloA: 1.24, piernaA: 1.88, musloB: 0.58, piernaB: 1.94, y: -0.08 }],
  ],
};
/** Fases II y III: carga sobre el hombro, tajo ascendente con llamarada, verdugo a dos manos y espada clavada */
const REY: Libreto = {
  ...REY1,
  clips: {
    ...REY1.clips,
    reves: {
      w: REY1.clips.reves.w,
      s: { vista: 'ataque', entra: { torso: 0.3, cabeza: 0.1, arma: 1.1, x: 0.08 }, pose: { torso: -0.05, cabeza: -0.04, arma: 0, x: -0.12 } },
      dura: 0.44, pega: 0.11,
    },
    giro: {
      ...REY1.clips.giro,
      s: { ...REY1.clips.giro.s, frente: { torso: -0.06, brazoA: -0.9, manoA: -0.3, arma: 1.5, brazoB: 0.9, manoB: 0.4 }, espalda: { torso: 0.06, brazoA: -0.9, manoA: -0.3, arma: 1.5, brazoB: 0.9, manoB: 0.4 } },
    },
    salto: {
      w: { vista: 'vertical', entra: { torso: 0.12, brazos: 0.5, y: -0.06 }, pose: { torso: -0.1, cabeza: 0.1, brazos: -0.12, musloA: -0.45, piernaA: 0.8, musloB: 0.35, piernaB: -0.7 } },
      s: { vista: 'clavada', entra: { torso: -0.26, cabeza: -0.26, y: 0 }, pose: { torso: 0.03, cabeza: 0.06, y: 0 } },
      dura: 0.6, pega: 0.08,
    },
    verdugo: {
      w: { vista: 'vertical', entra: { torso: 0.1, brazos: 0.6 }, pose: { torso: -0.1, cabeza: 0.12, brazos: -0.16, x: 0.06 } },
      s: { vista: 'rodilla', entra: { torso: -0.4, cabeza: -0.3, brazoA: -0.5, manoA: -0.6, y: 0.04 }, pose: { torso: 0.06, cabeza: 0.05, y: 0 } },
      dura: 0.6, pega: 0.12,
    },
    nova: {
      w: { vista: 'vertical', entra: { torso: 0.1, brazos: 0.6 }, pose: { torso: -0.04, cabeza: -0.1, brazos: -0.05 } },
      s: { vista: 'clavada', entra: { torso: -0.26, cabeza: -0.3, y: 0 }, pose: { torso: 0.03, cabeza: 0.05, y: 0 } },
      dura: 0.8, pega: 0.1,
    },
    conjuro: {
      w: { vista: 'frente', pose: { torso: 0.04, cabeza: 0.1, brazoA: -0.6, manoA: -0.9, arma: 0.05, brazoB: 0.5, manoB: 1.2, punoB: 0.3 } },
      s: { vista: 'frente', pose: { torso: -0.05, cabeza: -0.12, brazoA: -0.9, manoA: -0.4, arma: 1.3, brazoB: 1.6, manoB: 0.4, punoB: 0.3 } },
      dura: 0.55, pega: 0.1,
    },
  },
  quieto: { ...REY1.quieto, frente: { arma: 2.25 }, espalda: { arma: 2.25 } },
  rugido: { vista: 'frente', pose: { torso: 0, cabeza: -0.16, brazoA: -0.9, manoA: -0.4, arma: 0.35, brazoB: 1.3, manoB: 0.5, punoB: 0.3 } },
};

export const LIBRETOS: Record<string, Libreto> = { centinela: CENTINELA, maren: MAREN, rey_ciego_1: REY1, rey_ciego: REY };
