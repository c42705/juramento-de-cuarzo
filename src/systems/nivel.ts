import type { ZoneId } from '../types';

/** Nivel general de Sela: solo funciones puras, aun sin conectar al juego. */

export const NIVEL_MAX = 30;

/** EXP que pide pasar de `nivel` al siguiente. */
export const expParaSubir = (nivel: number): number => 80 + (nivel - 1) * 45;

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
 * Ganancia acumulada desde el nivel 1 (suma sobre la base 120 PV / 12 ATK / 6 MAG / 0 DEF).
 * +7 PV, +1 ATK y +1 MAG por nivel; +1 DEF cada 2 niveles.
 */
export function crecimiento(nivel: number): Crecimiento {
  const n = Math.max(1, Math.min(NIVEL_MAX, Math.round(Number.isFinite(nivel) ? nivel : 1)));
  const pasos = n - 1;
  return { hp: pasos * 7, atk: pasos, mag: pasos, def: Math.floor(pasos / 2) };
}

export interface CastigoNivel { hecho: number; recibido: number; }

/** Penalizacion por pelear contra enemigos por encima de nivel: -12 % hecho y +12 % recibido por nivel desde Δ=3, topes -60 %/+60 %. */
export function castigoNivel(nivelEnemigo: number, nivelSela: number): CastigoNivel {
  const delta = nivelEnemigo - nivelSela;
  if (!(delta > 2)) return { hecho: 1, recibido: 1 };
  const pasos = Math.min(5, Math.floor(delta - 2));
  return { hecho: Math.round((1 - 0.12 * pasos) * 100) / 100, recibido: Math.round((1 + 0.12 * pasos) * 100) / 100 };
}

export type AvisoNivel = 'rojo' | 'ambar' | 'listo';

/** Etiqueta de nivel recomendado: rojo si faltan 4+, ambar si faltan 2 o 3, listo si no. */
export function avisoNivel(recomendado: number, nivelSela: number): AvisoNivel {
  const faltan = recomendado - nivelSela;
  if (faltan >= 4) return 'rojo';
  if (faltan >= 2) return 'ambar';
  return 'listo';
}

/** Cantidades de EXP del apartado 5.1 (enemigos por escalon y custodios). */
export const EXP = {
  T1: 20,
  T2: 40,
  T3: 75,
  custodios: { centinela: 500, maren: 900, rey_ciego: 1400 },
} as const;

export const NIVEL_CUSTODIO = { centinela: 11, maren: 18, rey_ciego: 27 } as const;

/** Rango de nivel recomendado por zona, segun la tabla 5.3. */
export const NIVEL_ZONA: Record<ZoneId, [number, number]> = {
  vado_ceniza: [1, 1],
  prados_ceniza: [2, 4],
  sendero_molino: [4, 6],
  marisma_sal: [5, 6],
  cripta_ceniza: [7, 8],
  capilla_escarcha: [9, 10],
  vega_cuarzo: [12, 13],
  bosque_petrificado: [14, 16],
  sima_cuarzo: [16, 18],
  claustro_juicio: [18, 20],
  minas_cuarzo: [20, 21],
  cumbres_heladas: [23, 25],
  alto_sello: [26, 28],
};

export interface CustodiosVencidos { centinela?: boolean; maren?: boolean; rey_ciego?: boolean; }

/** Nivel inicial para partidas antiguas: 1 sin custodios, y 11/18/27 segun el custodio vencido de mayor nivel. */
export function nivelInicial(bossesDefeated?: CustodiosVencidos | null): number {
  const b = bossesDefeated ?? {};
  if (b.rey_ciego) return NIVEL_CUSTODIO.rey_ciego;
  if (b.maren) return NIVEL_CUSTODIO.maren;
  if (b.centinela) return NIVEL_CUSTODIO.centinela;
  return 1;
}


export interface EscalaNivel { hpMult: number; dmgMult: number; cadenceMult: number; parryBonus: number; }

/** Escala fija de enemigos por su nivel (1..30): mismos topes que el antiguo escalado por score. */
export function escalaNivel(nivel: number): EscalaNivel {
  const n = Math.max(1, Math.min(NIVEL_MAX, Math.round(Number.isFinite(nivel) ? nivel : 1)));
  const k = (n - 1) / (NIVEL_MAX - 1);
  return {
    hpMult: Number((1 + 0.65 * k).toFixed(3)),
    dmgMult: Number((1 + 0.35 * k).toFixed(3)),
    cadenceMult: Number((1 - 0.22 * k).toFixed(3)),
    parryBonus: Number((0.08 * k).toFixed(3)),
  };
}

/** Nivel de un enemigo comun: punto medio redondeado del rango recomendado de su zona. */
export function nivelDeZona(zona: ZoneId): number {
  const [min, max] = NIVEL_ZONA[zona];
  return Math.round((min + max) / 2);
}

/** Ataque base fijo de cada custodio (sin multiplicador de nivel ni de score). */
export const ATK_CUSTODIO = { centinela: 26, maren: 30, rey_ciego: 35 } as const;

/**
 * Vida de la fase I (X) de cada custodio; las fases II y III valen 2X (ver empiezaRecarga).
 * - Centinela: 2200 totales = X + 2X + 2X = 5X -> X = 440.
 * - Maren (Nv. 18): getStats a Nv. 18 con Filo del Alba = 12 + 17 + 14 = 43 ATK;
 *   ATK de Sela a Nv. 11 con Filo del Alba = 12 + 10 + 14 = 36;
 *   X = round(440 * (43 / 36) * 1.15) = round(604.39) = 604.
 * - Rey Ciego (Nv. 27): getStats a Nv. 27 con Veredicto Nocturno en Alto Sello (de noche, +20 %) =
 *   round((12 + 26 + 12) * 1.2) = 60 ATK; referencia Nv. 11 con Filo del Alba = 36;
 *   X = round(440 * (60 / 36) * 1.32) = 968.
 */
export const VIDA_CUSTODIO = { centinela: 440, maren: 604, rey_ciego: 968 } as const;
