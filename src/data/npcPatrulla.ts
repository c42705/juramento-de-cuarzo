/** Interruptor maestro de patrulla de NPC (apagado hasta aprobación del usuario). */
export const NPC_PATRULLAN = false;

export interface PuntoPatrulla {
  x: number;
  z: number;
  /** Segundos de espera al llegar a este punto */
  pausa: number;
  /** Dirección horizontal opcional durante la pausa (-1 izq, 1 der) */
  miraX?: -1 | 1;
}

export interface RutaNpc {
  /** Velocidad de caminata en metros por segundo */
  velocidad: number;
  /** Distancia a la que el NPC se detiene mirando a Sela */
  radioAtencion: number;
  /** Distancia máxima permitida respecto a su puesto */
  radioPuesto: number;
  /** Punto de anclaje del puesto (por defecto, la posición inicial) */
  puesto?: { x: number; z: number };
  /** Camino cíclico corto de puntos y pausas */
  puntos: PuntoPatrulla[];
}

/** Rutas propuestas por identificador de interactuable (todas verificadas contra colisionadores). */
export const RUTAS_NPC: Record<string, RutaNpc> = {
  // Vado de Ceniza · Anciano: paseo sereno por la plaza central (entre el pozo y el altar)
  vado_elder: {
    velocidad: 1.15,
    radioAtencion: 2.9,
    radioPuesto: 6.4,
    puesto: { x: 0.2, z: -1.6 },
    puntos: [
      { x: -1.6, z: -4.2, pausa: 2.2, miraX: 1 },
      { x: 2.2, z: -3.5, pausa: 1.7, miraX: -1 },
      { x: 2.4, z: 0.8, pausa: 2.1, miraX: -1 },
      { x: -1.8, z: 1.0, pausa: 1.8, miraX: 1 },
    ],
  },
  // Vado de Ceniza · Mercader: patrulla corta delante de su puesto, sin alejarse de la tienda
  vado_merchant: {
    velocidad: 1.35,
    radioAtencion: 2.9,
    radioPuesto: 2.6,
    puesto: { x: 8.1, z: 1.2 },
    puntos: [
      { x: 6.7, z: 1.05, pausa: 1.6, miraX: 1 },
      { x: 8.2, z: 1.35, pausa: 2.0, miraX: -1 },
      { x: 9.5, z: 1.05, pausa: 1.7, miraX: -1 },
      { x: 8.0, z: 1.65, pausa: 1.4, miraX: 1 },
    ],
  },
  // Sendero del Molino · Recaudador del Peaje: vigila el paso entre los dos faroles de la barrera
  toll_collector: {
    velocidad: 1.25,
    radioAtencion: 3.1,
    radioPuesto: 3.0,
    puesto: { x: 3.0, z: 0.0 },
    puntos: [
      { x: 3.2, z: -0.6, pausa: 2.0, miraX: -1 },
      { x: 3.2, z: 1.9, pausa: 1.6, miraX: -1 },
      { x: 2.1, z: 0.4, pausa: 1.8, miraX: -1 },
      { x: 3.2, z: -1.9, pausa: 1.7, miraX: -1 },
    ],
  },
  // Alto Sello · Clérigo de la Antesala: recorrido tranquilo en la antesala segura (lejos del umbral z=11.4 y brasero)
  alto_cleric: {
    velocidad: 1.05,
    radioAtencion: 3.0,
    radioPuesto: 4.2,
    puesto: { x: -2.4, z: 15.2 },
    puntos: [
      { x: -3.6, z: 16.4, pausa: 2.4, miraX: 1 },
      { x: -1.2, z: 16.3, pausa: 1.8, miraX: -1 },
      { x: -1.2, z: 13.8, pausa: 2.1, miraX: -1 },
      { x: -2.0, z: 15.8, pausa: 1.6, miraX: 1 },
    ],
  },
};

export interface CorteNpc {
  /** Centro horizontal del torso en el lienzo de 256x256 (evita saltos al voltear) */
  cx: number;
  /** Dirección horizontal natural del sprite original (-1 izq, 1 der) */
  miraBase: -1 | 1;
  /** Línea de cintura (donde empieza a balancearse la ropa inferior) */
  cinturaY: number;
  /** Borde inferior de la túnica/mandil/abrigo */
  bajoRopaY: number;
  /** Inicio de las piernas/botas (solapado tras la ropa para no abrir grietas) */
  piernaY: number;
  /** Eje X de separación entre pierna izquierda y derecha */
  cortePiernasX: number;
  /** Rango X de la ropa inferior y de las piernas */
  ropaX0: number;
  ropaX1: number;
  piernaX0: number;
  piernaX1: number;
  /** Si la ropa inferior está abierta por delante (abrigo partido) */
  ropaPartida: boolean;
  /** Región opcional de brazo/mano que cae bajo la cintura y se mantiene con el torso */
  brazoFijo?: readonly [number, number, number, number];
  /** Accesorio en mano (bastón, farol, llave) */
  objeto: readonly [number, number, number, number];
  /** true = rígido (bastón/llave), false = colgante con péndulo (farol) */
  objetoRigido: boolean;
  /** Altura de la mano que sujeta el accesorio (pivote o anclaje) */
  objetoManoY: number;
  /** Desplazamiento máximo de balanceo del accesorio colgante (px) */
  objetoVaiven: number;
  /** Amplitud en píxeles de la zancada y la falda */
  pasoX: number;
  alzaY: number;
  atrasX: number;
  atrasY: number;
  faldaX: number;
}

/** Cortes por sprite (256x256) medidos sobre las imágenes existentes, sin arte nuevo. */
export const CORTES_NPC: Record<string, CorteNpc> = {
  'assets/sprites/npc_clerigo.png': {
    cx: 131,
    miraBase: -1,
    cinturaY: 152,
    bajoRopaY: 219,
    piernaY: 217,
    cortePiernasX: 132,
    ropaX0: 96,
    ropaX1: 174,
    piernaX0: 97,
    piernaX1: 160,
    ropaPartida: false,
    brazoFijo: [154, 152, 176, 179],
    objeto: [72, 148, 96, 236],
    objetoRigido: true,
    objetoManoY: 146,
    objetoVaiven: 0,
    pasoX: 5,
    alzaY: 4,
    atrasX: 3,
    atrasY: 1,
    faldaX: 4,
  },
  'assets/sprites/npc_mercader.png': {
    cx: 127,
    miraBase: -1,
    cinturaY: 166,
    bajoRopaY: 195,
    piernaY: 184,
    cortePiernasX: 128,
    ropaX0: 100,
    ropaX1: 162,
    piernaX0: 94,
    piernaX1: 162,
    ropaPartida: false,
    objeto: [78, 158, 100, 198],
    objetoRigido: false,
    objetoManoY: 162,
    objetoVaiven: -3,
    pasoX: 5,
    alzaY: 5,
    atrasX: 3,
    atrasY: 1,
    faldaX: 3,
  },
  'assets/sprites/npc_recaudador.png': {
    cx: 126,
    miraBase: 1,
    cinturaY: 158,
    bajoRopaY: 198,
    piernaY: 184,
    cortePiernasX: 125,
    ropaX0: 86,
    ropaX1: 160,
    piernaX0: 90,
    piernaX1: 161,
    ropaPartida: true,
    objeto: [161, 36, 196, 242],
    objetoRigido: true,
    objetoManoY: 115,
    objetoVaiven: 0,
    pasoX: 5,
    alzaY: 5,
    atrasX: 3,
    atrasY: 1,
    faldaX: 3,
  },
};
