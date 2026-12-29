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
/** Niveles que otorga «Ojos Abiertos» al recoger el premio del Rey Ciego. */
export const NIVELES_OJOS = 5;
/** Perfil base de ralentización de la esquiva perfecta y el mejorado de «Ojos Abiertos». */
export const ESQUIVA_SLOW_NORMAL = { dur: 0.68, min: 0.24, mesetaFrac: 0.26 / 0.68 } as const;
export const ESQUIVA_SLOW_OJOS = { dur: 1.05, min: 0.16, mesetaFrac: 0.38 } as const;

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

/**
 * Lo que multiplica el golpe de un rival: crece con su nivel, +4,5 % por nivel de ventaja desde 6 de diferencia (tope +60 %)
 * y el factor del informe 6.3 (+2 % por nivel del rival) para que el dano enemigo no se quede plano al subir Sela.
 */
export const FACTOR_DANO_NIVEL = 0.02;
export function golpeRival(nivelEnemigo: number, nivelSela: number): number {
  const pasos = Math.max(0, nivelEnemigo - nivelSela - 5);
  const n = enRango(nivelEnemigo, NIVEL_RIVAL_MAX);
  return aguante(nivelEnemigo) * (1 + Math.min(0.6, 0.045 * pasos)) * (1 + FACTOR_DANO_NIVEL * (n - 1));
}

/** Un comun no puede tumbar a Sela en menos de 6 golpes a su mismo nivel con el equipo normal del tramo (apartado 6). */
export const GOLPES_MIN_COMUN = 6;
export const topeDanoComun = (maxHp: number): number => Math.max(4, Math.floor(maxHp / GOLPES_MIN_COMUN));

export type AvisoNivel = 'rojo' | 'ambar' | 'listo';

/** Etiqueta de nivel recomendado: rojo si faltan 10 o mas, ambar desde 5, listo si no. */
export function avisoNivel(recomendado: number, nivelSela: number): AvisoNivel {
  const faltan = recomendado - nivelSela;
  if (faltan >= 10) return 'rojo';
  if (faltan >= 5) return 'ambar';
  return 'listo';
}

/**
 * Progresion hasta nivel 80-90 (docs/analisis_progresion.md, apartado 6 y correcciones del encargo).
 * Todos los numeros de experiencia, niveles de rivales, vida comun y dano enemigo viven aqui, juntos y comentados.
 *
 * 1) EXP: base de un comun de nivel n = round(10 + 0,25 * n^2). Hasta NIVEL_CORTE_EXP (34) se usa FACTOR_EXP (0,8) y por
 *    encima FACTOR_EXP_ALTO (0,57), y los tres subjefes de las llaves (Viejo, Perforador, Juez) multiplican por
 *    EXP_MULT_LLAVE (2) en vez de EXP_MULT.subjefe (8). Asi, en una pasada completa con secundarias se llega al Centinela
 *    en ~28, a Maren en ~46, al Rey Ciego en ~81, y al terminar (+EXP.custodio y +NIVELES_OJOS = 5) en 89 exacto
 *    (85 sin misiones secundarias). Las partidas guardadas conservan su nivel (nivelInicial / raw.level).
 */
export const FACTOR_EXP = 0.8;
/** Nivel a partir del cual (segundo tramo, desde Claustro) se aplica FACTOR_EXP_ALTO. */
export const NIVEL_CORTE_EXP = 34;
export const FACTOR_EXP_ALTO = 0.57;
const factorExpDe = (nivel: number): number => (nivel > NIVEL_CORTE_EXP ? FACTOR_EXP_ALTO : FACTOR_EXP);
/** EXP base por nivel de un comun: round(10 + 0,25 * nivel^2). */
export const expBase = (nivel: number): number => Math.round(10 + 0.25 * nivel * nivel);
/** EXP de un rival comun de nivel n (curva base x factor del tramo). */
export const expComun = (nivel: number): number => Math.round(expBase(nivel) * factorExpDe(nivel));
/** Multiplos de la curva por tipo de premio: subjefes/custodios con su nivel; misiones/cofres con el de su zona. */
export const EXP_MULT = { subjefe: 8, custodio: 3, mision: 2, cofre: 1 } as const;
/** Multiplo de los tres subjefes con llave (Viejo, Perforador, Juez); Garza, Mastin y Confesor conservan EXP_MULT.subjefe (8). */
export const EXP_MULT_LLAVE = 2;
export const EXP = {
  comun: expComun,
  subjefe: (nivel: number, esLlave = nivel > NIVEL_CORTE_EXP): number =>
    Math.round(expBase(nivel) * (esLlave ? EXP_MULT_LLAVE : EXP_MULT.subjefe) * factorExpDe(nivel)),
  custodio: (nivel: number): number => Math.round(expBase(nivel) * EXP_MULT.custodio * factorExpDe(nivel)),
  mision: (nivelZona: number): number => Math.round(expBase(nivelZona) * EXP_MULT.mision * factorExpDe(nivelZona)),
  cofre: (nivelZona: number): number => Math.round(expBase(nivelZona) * EXP_MULT.cofre * factorExpDe(nivelZona)),
};

/** Custodios: Centinela 28, Maren 50 y Rey Ciego adaptativo 80-100 (su nivel fijo de tabla es el minimo 80). */
export const NIVEL_CUSTODIO = { centinela: 28, maren: 50, rey_ciego: 80 } as const;

/** Nivel del custodio al entrar en su zona: Centinela y Maren fijos; Rey Ciego = nivel de Sela al entrar, entre 80 y 100. */
export function nivelCustodio(kind: keyof typeof NIVEL_CUSTODIO, nivelSela: number): number {
  if (kind !== 'rey_ciego') return NIVEL_CUSTODIO[kind];
  const n = Math.round(Number.isFinite(nivelSela) ? nivelSela : NIVEL_CUSTODIO.rey_ciego);
  return Math.max(80, Math.min(100, n));
}

/** Rango de nivel recomendado por zona (minimo de la rampa suave del encargo; el maximo solo informa). */
export const NIVEL_ZONA: Record<ZoneId, [number, number]> = {
  vado_ceniza: [1, 1],
  prados_ceniza: [4, 9],
  sendero_molino: [9, 14],
  marisma_sal: [13, 17],
  cripta_ceniza: [17, 21],
  capilla_escarcha: [22, 25],
  vega_cuarzo: [27, 31],
  claustro_juicio: [34, 39],
  bosque_petrificado: [40, 45],
  sima_cuarzo: [46, 54],
  minas_cuarzo: [55, 64],
  cumbres_heladas: [65, 77],
  alto_sello: [78, 88],
  balsa_hundida: [13, 17],
  camara_horno: [17, 21],
  abside_coro: [22, 25],
  altar_helado: [13, 17],
  raiz_padre: [40, 45],
  veta_madre: [55, 64],
  campanario_viento: [65, 77],
};

export interface CustodiosVencidos { centinela?: boolean; maren?: boolean; rey_ciego?: boolean; }

/** Nivel inicial para partidas antiguas: 1 sin custodios, y 28/50/80 segun el custodio vencido de mayor nivel (nunca pierden nivel). */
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

/** Tope de nivel de un comun en la partida normal (120 queda reservado para Partida nueva +). */
export const NIVEL_COMUN_MAX = 100;

/**
 * Nivel de un enemigo comun al entrar en su zona: maximo entre el minimo de la zona y nivelSela + 1, tope 100.
 * Se congela al entrar en la zona (enemigos.ts usa el nivel de entrada) para que no cambie a mitad de combate.
 */
export function nivelDeZona(zona: ZoneId, nivelSela = 1): number {
  const sela = Math.round(Number.isFinite(nivelSela) ? nivelSela : 1);
  return Math.max(1, Math.min(NIVEL_COMUN_MAX, Math.max(NIVEL_ZONA[zona][0], sela + 1)));
}

/**
 * Vida de un rival comun: mezcla su PV base (que marca su tipo) comprimido a una horquilla util y luego
 * escalaNivel.hpMult x potencia(nivel). Ajustada para que a su mismo nivel aguante entre 3 y 6 tajos normales de Sela
 * con el equipo del tramo: ligeros ~3, medios ~4, pesados ~5-6.
 */
const VIDA_COMUN = { baseMin: 72, hpMin: 56, compresion: 0.6, factor: 1.15 } as const;
export function vidaComun(maxHpBase: number, nivel: number): number {
  const base = VIDA_COMUN.baseMin + (maxHpBase - VIDA_COMUN.hpMin) * VIDA_COMUN.compresion;
  return Math.round(base * VIDA_COMUN.factor * escalaNivel(nivel).hpMult * potencia(nivel));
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
