import type { SelaAction } from '../systems/selaRig';
import { ESPECIALES } from './especiales';

/** Debil (J) y fuerte (K). La cadena pulsada es la clave del arbol: 'ddf' = debil, debil, fuerte. */
export type Pulso = 'd' | 'f';
export type Efecto = 'tajoBaja' | 'tajoSube' | 'estocada' | 'mazazo' | 'reves' | 'alza' | 'cruz1' | 'cruz2' | 'giro' | 'aguijon' | 'clavar' | 'onda';

export interface Golpe {
  nombre: string;
  accion: SelaAction;
  /** Uno por impacto de la animacion: multiplicador de ATQ, radio, empuje de Sela hacia delante y efecto */
  impactos: { mult: number; radio: number; avance: number; fx: Efecto }[];
  /** Cuanto llena el estado del arma cada impacto (100 = se aplica) */
  carga: number;
  rompe?: boolean;
  /** Cierra la cadena con el remate del arma */
  remate?: 1 | 2 | 3;
}

const g = (nombre: string, accion: SelaAction, carga: number, impactos: [number, number, number, Efecto][], extra: Partial<Golpe> = {}): Golpe => ({
  nombre, accion, carga, impactos: impactos.map(([mult, radio, avance, fx]) => ({ mult, radio, avance, fx })), ...extra,
});

const rafaga = (m: number): [number, number, number, Efecto][] => [[m, 2, 3, 'aguijon'], [m, 2, 1.5, 'aguijon'], [m, 2, 1.5, 'aguijon'], [m, 2, 1.5, 'aguijon'], [m * 2.2, 2.6, 7.5, 'estocada']];
const giro = (m: number): [number, number, number, Efecto][] => [[m, 2.5, 3, 'giro'], [m, 2.5, 2.4, 'giro'], [m * 1.3, 2.8, 2.4, 'giro']];
const cruz = (m: number): [number, number, number, Efecto][] => [[m, 2.2, 4, 'cruz1'], [m * 1.2, 2.4, 3, 'cruz2']];

export const COMBOS: Record<string, Golpe> = {
  d: g('Tajo', 'atk1', 14, [[1, 1.9, 4.2, 'tajoBaja']]),
  dd: g('Revés ascendente', 'atk2', 14, [[1, 1.9, 4.2, 'tajoSube']]),
  ddd: g('Estocada', 'atk3', 18, [[1.4, 2.6, 8.5, 'estocada']]),
  dddd: g('Cruz de acero', 'cruz', 14, cruz(0.85)),
  ddddd: g('Luna de Cuarzo', 'molinete', 14, giro(0.75), { remate: 1 }),
  ddddf: g('Juramento Cumplido', 'clavar', 40, [[3.4, 3.4, 3, 'clavar']], { remate: 3, rompe: true }),

  f: g('Tajo pesado', 'heavy', 26, [[1.55, 2.7, 3, 'mazazo']], { rompe: true }),
  ff: g('Revés a dos manos', 'reves', 26, [[1.6, 2.7, 4.5, 'reves']], { rompe: true }),
  fff: g('Martillo del Juramento', 'martillo', 40, [[2.7, 3.3, 5, 'onda']], { remate: 2, rompe: true }),

  df: g('Quiebro', 'alza', 24, [[1.35, 2.3, 3.6, 'alza']], { rompe: true }),
  dff: g('Caída de Estrella', 'martillo', 40, [[2.5, 3.2, 5, 'onda']], { remate: 2, rompe: true }),
  dfd: g('Aguijones', 'rafaga', 9, rafaga(0.45)),
  dfdf: g('Sepultura', 'clavar', 40, [[3, 3.2, 3, 'clavar']], { remate: 2, rompe: true }),

  ddf: g('Molinete', 'molinete', 13, giro(0.65)),
  ddff: g('Sentencia', 'clavar', 40, [[2.9, 3.2, 3, 'clavar']], { remate: 2, rompe: true }),
  ddfd: g('Cruz de acero', 'cruz', 14, cruz(0.95)),
  ddfdf: g('Vendaval de Cuarzo', 'molinete', 16, giro(1.05), { remate: 2, rompe: true }),

  dddf: g('Quiebro alto', 'alza', 26, [[1.6, 2.4, 3.6, 'alza']], { rompe: true }),
  dddff: g('Lluvia de Esquirlas', 'martillo', 40, [[3.1, 3.4, 5, 'onda']], { remate: 3, rompe: true }),

  fd: g('Contraestocada', 'atk3', 18, [[1.3, 2.6, 8, 'estocada']]),
  fdd: g('Cruz de acero', 'cruz', 14, cruz(0.9)),
  fddf: g('Torbellino', 'molinete', 16, giro(1), { remate: 2, rompe: true }),
  fdf: g('Quiebro', 'alza', 24, [[1.5, 2.4, 3.6, 'alza']], { rompe: true }),
  fdff: g('Cometa', 'martillo', 40, [[2.9, 3.3, 5, 'onda']], { remate: 2, rompe: true }),
  ffd: g('Aguijones', 'rafaga', 9, rafaga(0.5)),
  ffdf: g('Quebranto', 'clavar', 40, [[3.2, 3.3, 3, 'clavar']], { remate: 3, rompe: true }),
};

/** Fuera del arbol: atacar en plena esquiva y atacar justo tras un parry */
export const FUGAZ: Golpe = g('Estocada fugaz', 'atk3', 24, [[1.6, 2.8, 10, 'estocada']], { rompe: true });
export const CONTRA: Golpe = g('Contragolpe', 'rafaga', 14, rafaga(0.8), { rompe: true });

export const REMATES = Object.entries(COMBOS).filter(([, v]) => v.remate);

/** Siguiente eslabon; si la cadena no existe o ya se remato, empieza otra. */
export function encadena(previa: string, p: Pulso): string {
  const c = previa + p;
  return COMBOS[c] ? c : p;
}

export type Elemento = 'fuego' | 'escarcha' | 'noche' | 'cuarzo' | 'acero';
export interface Legendaria {
  elemento: Elemento;
  estado: 'burn' | 'chill' | 'marked' | 'stagger';
  /** duracion del estado cuando se llena la carga */
  dura: number;
  aviso: string;
  remate: string;
  arte: string;
  arteTexto: string;
  color: number;
  claro: number;
}
export const LEGENDARIAS: Record<string, Legendaria> = {
  'weapon.sun_edge': { elemento: 'fuego', estado: 'burn', dura: 5, aviso: '¡QUEMADURA!', remate: '¡IGNICIÓN!', arte: ESPECIALES['weapon.sun_edge'].nombre, arteTexto: ESPECIALES['weapon.sun_edge'].texto, color: 0xff7a1e, claro: 0xffd873 },
  'weapon.frost_fang': { elemento: 'escarcha', estado: 'chill', dura: 4, aviso: '¡ESCARCHA!', remate: '¡FRACTURA!', arte: ESPECIALES['weapon.frost_fang'].nombre, arteTexto: ESPECIALES['weapon.frost_fang'].texto, color: 0x58dcff, claro: 0xe6fbff },
  'weapon.night_verdict': { elemento: 'noche', estado: 'marked', dura: 7, aviso: '¡MARCADO!', remate: '¡VEREDICTO!', arte: ESPECIALES['weapon.night_verdict'].nombre, arteTexto: ESPECIALES['weapon.night_verdict'].texto, color: 0xa24dff, claro: 0xecc6ff },
};
export const elementoDe = (w: string): Elemento => LEGENDARIAS[w]?.elemento ?? (w === 'weapon.quartz_dagger' || w === 'weapon.quartz_estoc' ? 'cuarzo' : 'acero');
