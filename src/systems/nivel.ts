import type { ZoneId } from '../types';

/**
 * Nivel general de Sela, de 1 a 99. El equilibrio del juego se afino con una escala de 30 niveles y se conserva por dentro:
 * `escalon` traduce el nivel visible a aquella escala (1, 28, 46 y 70 eran 1, 11, 18 y 27) y `potencia` agranda a la vez
 * el dano de Sela y la vida de los rivales. A igual nivel la pelea dura lo mismo, pero con cifras mucho mayores.
 */
export const NIVEL_MAX = 99;
/** Los rivales pueden pasar del tope de Sela (partida nueva +) */
export const NIVEL_RIVAL_MAX = 120;
/** Tope de un golpe en la partida normal */
export const DANO_MAX = 9999;

const PASO = 26 / 69;
const enRango = (nivel: number, max: number): number => Math.max(1, Math.min(max, Math.round(Number.isFinite(nivel) ? nivel : 1)));
const escalon = (nivel: number): number => 1 + (nivel - 1) * PASO;
/** Nivel de hoy que corresponde a uno de la escala antigua de 30 */
export const deEscalaVieja = (nivel: number): number => Math.round(1 + (nivel - 1) / PASO);

/** Cifras de Sela y vida de los rivales: x1 a nivel 1, x17 a nivel 70, x56 a nivel 99. Diez niveles de ventaja son un 50 % mas de dano. */
export const potencia = (nivel: number): number => 17 ** ((enRango(nivel, NIVEL_RIVAL_MAX) - 1) / 69);
/** Lo mismo para la vida de Sela y lo que le quitan: x1 a nivel 1, x2 a nivel 70. */
export function aguante(nivel: number): number {
  const n = enRango(nivel, NIVEL_RIVAL_MAX) - 1;
  return (120 + 7 * n) / (120 + 7 * PASO * n);
}

/** EXP que pide pasar de `nivel` al siguiente. Cuenta con que hay el doble de rivales. */
export const expParaSubir = (nivel: number): number => Math.round((80 + (escalon(nivel) - 1) * 45) * PASO * 1.5);

export interface EstadoNivel { level: number; xp: number; }

/**
 * Suma experiencia y sube los niveles que toquen. Devuelve cuantos subio.
 * En el nivel maximo la experiencia sobrante se descarta (xp = 0).
 */
export function ganaExp(estado: EstadoNivel, cantidad: number): number {
  const level = Math.max(1, Math.min(NIVEL_MAX, Math.round(Number.isFinite(estado.level) ? estado.level : 1)));
  estado.level = level;
  estado.xp = Number.isFinite(estado.xp) && estado.xp > 0 ? estado.xp : 0;
  if (level >= NIVEL_MAX) { estado.xp = 0; return 0; }
  const gana = Number.isFinite(cantidad) && cantidad > 0 ? cantidad : 0;
  estado.xp += gana;
  let subidos = 0;
  while (estado.level < NIVEL_MAX && estado.xp >= expParaSubir(estado.level)) {
    estado.xp -= expParaSubir(estado.level);
    estado.level++;
    subidos++;
  }
  if (estado.level >= NIVEL_MAX) estado.xp = 0;
  return subidos;
}

export interface Crecimiento { hp: number; atk: number; mag: number; def: number; }

/**
 * Ganancia acumulada desde el nivel 1 (suma sobre la base 120 PV / 12 ATK / 6 MAG / 0 DEF): +7 PV por nivel; ATK y MAG suben
 * 26 en los primeros 70 niveles y DEF la mitad. El grueso del dano lo pone `potencia`.
 */
export function crecimiento(nivel: number): Crecimiento {
  const n = enRango(nivel, NIVEL_MAX), pasos = Math.round(escalon(n) - 1);
  return { hp: (n - 1) * 7, atk: pasos, mag: pasos, def: Math.floor(pasos / 2) };
}

/** Lo que multiplica el golpe de un rival: crece con su nivel, y ademas +4,5 % por nivel desde 6 de diferencia (tope +60 %). */
export function golpeRival(nivelEnemigo: number, nivelSela: number): number {
  const pasos = Math.max(0, nivelEnemigo - nivelSela - 5);
  return aguante(nivelEnemigo) * (1 + Math.min(0.6, 0.045 * pasos));
}

export type AvisoNivel = 'rojo' | 'ambar' | 'listo';

/** Etiqueta de nivel recomendado: rojo si faltan 10 o mas, ambar desde 5, listo si no. */
export function avisoNivel(recomendado: number, nivelSela: number): AvisoNivel {
  const faltan = recomendado - nivelSela;
  if (faltan >= 10) return 'rojo';
  if (faltan >= 5) return 'ambar';
  return 'listo';
}

/** Cantidades de EXP del apartado 5.1 (enemigos por escalon y custodios). */
export const EXP = {
  T1: 20,
  T2: 40,
  T3: 75,
  custodios: { centinela: 500, maren: 900, rey_ciego: 1400 },
} as const;

export const NIVEL_CUSTODIO = { centinela: 28, maren: 46, rey_ciego: 70 } as const;

/** Rango de nivel recomendado por zona, segun la tabla 5.3. */
export const NIVEL_ZONA: Record<ZoneId, [number, number]> = {
  vado_ceniza: [1, 1],
  prados_ceniza: [4, 9],
  sendero_molino: [9, 14],
  marisma_sal: [12, 14],
  cripta_ceniza: [17, 20],
  capilla_escarcha: [22, 25],
  vega_cuarzo: [30, 33],
  bosque_petrificado: [36, 41],
  sima_cuarzo: [41, 46],
  claustro_juicio: [46, 51],
  minas_cuarzo: [51, 54],
  cumbres_heladas: [59, 65],
  alto_sello: [67, 73],
  balsa_hundida: [12, 14],
  camara_horno: [17, 20],
  abside_coro: [22, 25],
};

export interface CustodiosVencidos { centinela?: boolean; maren?: boolean; rey_ciego?: boolean; }

/** Nivel inicial para partidas antiguas: 1 sin custodios, y 28/46/70 segun el custodio vencido de mayor nivel. */
export function nivelInicial(bossesDefeated?: CustodiosVencidos | null): number {
  const b = bossesDefeated ?? {};
  if (b.rey_ciego) return NIVEL_CUSTODIO.rey_ciego;
  if (b.maren) return NIVEL_CUSTODIO.maren;
  if (b.centinela) return NIVEL_CUSTODIO.centinela;
  return 1;
}


export interface EscalaNivel { hpMult: number; dmgMult: number; cadenceMult: number; parryBonus: number; }

/** Escala fija de enemigos por su nivel: a nivel 78 llega a lo que antes era el tope, y sigue creciendo hasta 120. */
export function escalaNivel(nivel: number): EscalaNivel {
  const k = (escalon(enRango(nivel, NIVEL_RIVAL_MAX)) - 1) / 29;
  return {
    hpMult: Number((1 + 0.65 * k).toFixed(3)),
    dmgMult: Number((1 + 0.35 * k).toFixed(3)),
    cadenceMult: Number((1 - 0.22 * k).toFixed(3)),
    parryBonus: Number((0.08 * k).toFixed(3)),
  };
}

/** Suelo de los rivales comunes segun los custodios vencidos: las primeras zonas nunca se quedan sin peligro */
const SUELO_RIVAL = [0, 22, 38, 60];

/** Nivel de un enemigo comun: el tope recomendado de su zona, o el suelo que dejan los custodios (+2 por subjefe vencido) si es mayor. */
export function nivelDeZona(zona: ZoneId, custodios = 0, subjefes = 0): number {
  const suelo = custodios || subjefes ? SUELO_RIVAL[Math.min(3, custodios)] + 2 * subjefes : 0;
  return Math.max(NIVEL_ZONA[zona][1], suelo);
}

/** Ataque base fijo de cada custodio (sin multiplicador de nivel ni de score). */
export const ATK_CUSTODIO = { centinela: 26, maren: 30, rey_ciego: 35 } as const;

/**
 * Vida de la fase I (X) de cada custodio; las fases II y III valen 2X (ver empiezaRecarga), asi que el total es 5X.
 * El usuario pidio unos 4 minutos por pelea al nivel recomendado. Se ajusta con el robot de tools/pruebas/partida.mjs, que pega
 * sin parar: 80 s suyos se estiman en unos 4 minutos de una persona. Retocar con tiempos reales de juego.
 * Al aparecer se multiplica por la potencia de su nivel.
 */
export const VIDA_CUSTODIO = { centinela: 1900, maren: 2900, rey_ciego: 3000 } as const;
