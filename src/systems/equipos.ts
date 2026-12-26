import { elementoDe, type Elemento } from '../data/combos';
import { WEAPONS } from '../data/items';
import { SPELLS } from '../data/spells';
import type { PersistentProgress, SpellId, WeaponId } from '../types';
import { nivelArma } from './progression';

/** Tres equipos: cada uno con su arma, sus cuatro habilidades y su propia carga. `equippedWeapon`, `equippedSpells` y `atb` son siempre los del activo. */

export const CARGA_MAX = 4;
/** cargas por segundo; en reserva van mas deprisa para que cambiar merezca la pena */
export const RECARGA_ACTIVA = 0.24;
export const RECARGA_RESERVA = 0.36;
/** el color de la barra sale del arma */
export const COLOR_ARMA: Record<Elemento, string> = { acero: '#d5dbe3', cuarzo: '#43dcb4', fuego: '#ff8a2e', escarcha: '#58c1ff', noche: '#a968ff' };
export const colorArma = (w: WeaponId): string => COLOR_ARMA[elementoDe(w)];

/** habilidades con las que nace cada equipo: circulo, triangulo, cuadrado, equis */
const DE_SERIE: SpellId[][] = [
  ['ember', 'frost_ring', 'mend', 'storm_lash'],
  ['whirl', 'inferno_wave', 'mend', 'guard_break'],
  ['shock_burst', 'crystal_judgment', 'night_veil', 'ice_wall'],
];

/** el segundo llega al vencer al Centinela y el tercero al vencer a Maren (sin repetir armas) */
export const equiposAbiertos = (p: PersistentProgress): number => {
  const distintas = new Set(p.unlockedWeapons.filter((w) => Boolean(WEAPONS[w]))).size;
  return Math.max(1, Math.min(distintas || 1, 1 + Number(p.bossesDefeated.centinela) + Number(p.bossesDefeated.maren)));
};

/** Crea los equipos que falten segun la historia. Devuelve cuantos hay si acaba de abrirse alguno, y 0 si no. */
export function preparaEquipos(p: PersistentProgress): number {
  if (p.equipos.length === 0) p.equipos.push({ arma: p.equippedWeapon, habilidades: p.equippedSpells, atb: p.atb });
  const total = equiposAbiertos(p);
  if (p.equipos.length >= total) return 0;
  while (p.equipos.length < total) {
    const libres = p.unlockedWeapons.filter((w) => WEAPONS[w] && !p.equipos.some((e) => e.arma === w)).sort((a, b) => nivelArma(WEAPONS[b]) - nivelArma(WEAPONS[a]));
    p.equipos.push({ arma: libres[0] ?? p.equippedWeapon, habilidades: [...DE_SERIE[p.equipos.length]], atb: CARGA_MAX });
  }
  return total;
}

/** Apunta en el equipo activo lo que lleva Sela ahora mismo */
export function anotaEquipo(p: PersistentProgress): void {
  const e = p.equipos[p.equipoActivo];
  if (!e) return;
  e.arma = p.equippedWeapon;
  e.habilidades = p.equippedSpells;
  e.atb = p.atb;
}

export function cambiaEquipo(p: PersistentProgress, destino: number): boolean {
  const n = p.equipos.length, i = ((destino % n) + n) % n;
  if (n < 2 || i === p.equipoActivo) return false;
  anotaEquipo(p);
  p.equipoActivo = i;
  const e = p.equipos[i];
  p.equippedWeapon = e.arma;
  p.equippedSpells = e.habilidades;
  p.atb = e.atb;
  return true;
}

/** Un arma solo puede ir en un equipo: si la lleva otro, se intercambian */
export function ponArma(p: PersistentProgress, arma: WeaponId): void {
  const otro = p.equipos.find((e, i) => i !== p.equipoActivo && e.arma === arma);
  if (otro) otro.arma = p.equippedWeapon;
  p.equippedWeapon = arma;
  anotaEquipo(p);
}

/** Recarga las barras en reserva; la activa la lleva el combate */
export function recargaReserva(p: PersistentProgress, dt: number, ritmo: number): void {
  anotaEquipo(p);
  p.equipos.forEach((e, i) => {
    if (i !== p.equipoActivo) e.atb = Math.min(CARGA_MAX, e.atb + dt * RECARGA_RESERVA * ritmo);
  });
}

/** Lee los equipos de una partida guardada; si es anterior a ellos, sale vacio y se crean al empezar */
export function leeEquipos(raw: unknown, armas: WeaponId[]): PersistentProgress['equipos'] {
  if (!Array.isArray(raw)) return [];
  const vistas = new Set<WeaponId>();
  const out: PersistentProgress['equipos'] = [];
  for (const e of raw) {
    if (!e || typeof e !== 'object') continue;
    const arma = e.arma as WeaponId;
    if (!WEAPONS[arma] || !armas.includes(arma) || vistas.has(arma)) continue;
    if (!Array.isArray(e.habilidades) || e.habilidades.length !== 4) continue;
    const def = DE_SERIE[out.length] ?? DE_SERIE[0];
    const habilidades = (e.habilidades as SpellId[]).map((sid, i) => (SPELLS[sid] ? sid : def[i]));
    vistas.add(arma);
    out.push({ arma, habilidades, atb: Number.isFinite(e.atb) ? Math.max(0, Math.min(CARGA_MAX, e.atb)) : 0 });
    if (out.length >= 3) break;
  }
  return out;
}
