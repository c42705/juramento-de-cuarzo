import { elementoDe, type Elemento } from '../data/combos';
import { WEAPONS } from '../data/items';
import { ordenValido } from '../data/hechizosArma';
import type { PersistentProgress, SpellId, WeaponId } from '../types';
import { nivelArma } from './progression';

/** Tres equipos: cada uno con su arma, sus cuatro habilidades y su propia carga. `equippedWeapon`, `equippedSpells` y `atb` son siempre los del activo. */

export const CARGA_MAX = 4;
/** Tope con el premio permanente del Rey Ciego («Ojos Abiertos»). */
export const CARGA_MAX_TOPE = 5;
/** Carga maxima de ATB segun si Sela tiene «Ojos Abiertos». */
export const cargaMaxDe = (p: Pick<PersistentProgress, 'ojosAbiertos'>): number => (p.ojosAbiertos ? CARGA_MAX_TOPE : CARGA_MAX);
/** cargas por segundo; en reserva van mas deprisa para que cambiar merezca la pena */
export const RECARGA_ACTIVA = 0.24;
export const RECARGA_RESERVA = 0.36;
/** el color de la barra sale del arma */
export const COLOR_ARMA: Record<Elemento, string> = { acero: '#d5dbe3', cuarzo: '#43dcb4', fuego: '#ff8a2e', escarcha: '#58c1ff', noche: '#a968ff' };
export const colorArma = (w: WeaponId): string => COLOR_ARMA[elementoDe(w)];

type Orden = (SpellId | null)[];

/** Orden de botones de un arma, siempre saneado con la tabla de su arma y el nivel actual. */
export function ordenArma(p: PersistentProgress, arma: WeaponId, orden?: Orden): Orden {
  p.ordenHechizos ??= {};
  const base = orden ?? p.ordenHechizos[arma] ?? (arma === p.equippedWeapon ? p.equippedSpells : []);
  const limpio = ordenValido(arma, p.level, base ?? []);
  p.ordenHechizos[arma] = limpio;
  return limpio;
}

/** Deja el orden guardado, el campo activo y los equipos de esa arma con los hechizos al dia. */
export function aplicaOrden(p: PersistentProgress, arma: WeaponId = p.equippedWeapon, orden?: Orden): Orden {
  const limpio = ordenArma(p, arma, orden);
  if (p.equippedWeapon === arma) p.equippedSpells = limpio;
  for (const e of p.equipos) if (e.arma === arma) e.habilidades = limpio;
  return limpio;
}

/** Sanea todos los ordenes guardados y los equipos con el nivel actual. */
export function refrescaHechizos(p: PersistentProgress): void {
  p.ordenHechizos ??= {};
  if (WEAPONS[p.equippedWeapon] && !p.ordenHechizos[p.equippedWeapon]) {
    p.ordenHechizos[p.equippedWeapon] = ordenValido(p.equippedWeapon, p.level, p.equippedSpells ?? []);
  }
  for (const w of Object.keys(p.ordenHechizos) as WeaponId[]) {
    if (!WEAPONS[w]) { delete p.ordenHechizos[w]; continue; }
    p.ordenHechizos[w] = ordenValido(w, p.level, p.ordenHechizos[w] ?? []);
  }
  for (const e of p.equipos) {
    if (!WEAPONS[e.arma]) continue;
    p.ordenHechizos[e.arma] ??= ordenValido(e.arma, p.level, e.habilidades ?? []);
    p.ordenHechizos[e.arma] = ordenValido(e.arma, p.level, p.ordenHechizos[e.arma]!);
    e.habilidades = p.ordenHechizos[e.arma]!;
  }
  const activo = p.equipos[p.equipoActivo];
  if (WEAPONS[p.equippedWeapon]) {
    p.ordenHechizos[p.equippedWeapon] = ordenValido(p.equippedWeapon, p.level, p.ordenHechizos[p.equippedWeapon] ?? p.equippedSpells ?? []);
    p.equippedSpells = p.ordenHechizos[p.equippedWeapon]!;
  }
  if (activo && activo.arma === p.equippedWeapon) activo.habilidades = p.equippedSpells;
}

/** el segundo llega con la segunda arma, y el tercero al vencer a Maren (sin repetir armas) */
export const equiposAbiertos = (p: PersistentProgress): number => {
  const distintas = new Set(p.unlockedWeapons.filter((w) => Boolean(WEAPONS[w]))).size;
  return Math.max(1, Math.min(distintas, 2 + Number(p.bossesDefeated.maren)));
};

/** Crea los equipos que falten segun la historia. Devuelve cuantos hay si acaba de abrirse alguno, y 0 si no. */
export function preparaEquipos(p: PersistentProgress): number {
  if (p.equipos.length === 0) {
    const habilidades = aplicaOrden(p, p.equippedWeapon);
    p.equipos.push({ arma: p.equippedWeapon, habilidades, atb: p.atb });
  }
  const total = equiposAbiertos(p);
  if (p.equipos.length >= total) return 0;
  while (p.equipos.length < total) {
    const libres = p.unlockedWeapons.filter((w) => WEAPONS[w] && !p.equipos.some((e) => e.arma === w)).sort((a, b) => nivelArma(WEAPONS[b]) - nivelArma(WEAPONS[a]));
    const arma = libres[0] ?? p.equippedWeapon;
    p.equipos.push({ arma, habilidades: ordenArma(p, arma), atb: cargaMaxDe(p) });
  }
  return total;
}

/** Apunta en el equipo activo lo que lleva Sela ahora mismo */
export function anotaEquipo(p: PersistentProgress): void {
  const e = p.equipos[p.equipoActivo];
  if (!e) return;
  e.arma = p.equippedWeapon;
  p.ordenHechizos ??= {};
  p.ordenHechizos[e.arma] = p.equippedSpells;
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
  p.ordenHechizos ??= {};
  p.equippedSpells = aplicaOrden(p, e.arma, p.ordenHechizos[e.arma] ?? e.habilidades ?? []);
  e.habilidades = p.equippedSpells;
  p.atb = e.atb;
  return true;
}

/** Un arma solo puede ir en un equipo: si la lleva otro, se intercambian */
export function ponArma(p: PersistentProgress, arma: WeaponId): void {
  const anterior = p.equippedWeapon;
  p.ordenHechizos ??= {};
  anotaEquipo(p);
  const otro = p.equipos.find((e, i) => i !== p.equipoActivo && e.arma === arma);
  if (otro) {
    p.ordenHechizos[arma] ??= ordenValido(arma, p.level, otro.habilidades ?? []);
    otro.arma = anterior;
    otro.habilidades = aplicaOrden(p, anterior, p.ordenHechizos[anterior] ?? p.equippedSpells ?? []);
  }
  p.equippedWeapon = arma;
  const activo = p.equipos[p.equipoActivo];
  p.equippedSpells = aplicaOrden(p, arma);
  if (activo) {
    activo.arma = arma;
    activo.habilidades = p.equippedSpells;
  }
}

/** Pone un arma en un hueco concreto. Si ya iba en otro, los dos se intercambian. */
export function ponArmaEn(p: PersistentProgress, arma: WeaponId, i: number): void {
  const destino = p.equipos[i];
  if (!destino || i === p.equipoActivo) { ponArma(p, arma); return; }
  if (destino.arma === arma) return;
  // la lleva en mano: a la mano pasa la del hueco, y ponArma deja aqui la que habia
  if (p.equippedWeapon === arma) { ponArma(p, destino.arma); return; }
  const otro = p.equipos.find((e, j) => j !== i && e.arma === arma);
  if (otro) {
    otro.arma = destino.arma;
    otro.habilidades = ordenArma(p, otro.arma);
  }
  destino.arma = arma;
  destino.habilidades = ordenArma(p, arma);
}

/** Recarga las barras en reserva; la activa la lleva el combate */
export function recargaReserva(p: PersistentProgress, dt: number, ritmo: number): void {
  const max = cargaMaxDe(p);
  anotaEquipo(p);
  p.equipos.forEach((e, i) => {
    if (i !== p.equipoActivo) e.atb = Math.min(max, e.atb + dt * RECARGA_RESERVA * ritmo);
  });
}

/** Lee los equipos de una partida guardada; si es anterior a ellos, sale vacio y se crean al empezar */
export function leeEquipos(raw: unknown, armas: WeaponId[], nivel = 1, ordenes: Partial<Record<WeaponId, Orden>> = {}, maxAtb = CARGA_MAX): PersistentProgress['equipos'] {
  if (!Array.isArray(raw)) return [];
  const vistas = new Set<WeaponId>();
  const out: PersistentProgress['equipos'] = [];
  for (const e of raw) {
    if (!e || typeof e !== 'object') continue;
    const arma = (e as { arma?: unknown }).arma as WeaponId;
    if (!WEAPONS[arma] || !armas.includes(arma) || vistas.has(arma)) continue;
    const crudo = (e as { habilidades?: unknown }).habilidades;
    if (!Array.isArray(crudo) && !Array.isArray(ordenes[arma])) continue;
    const habilidades = ordenValido(arma, nivel, (ordenes[arma] ?? crudo ?? []) as (SpellId | null)[]);
    ordenes[arma] = habilidades;
    vistas.add(arma);
    const atb = (e as { atb?: unknown }).atb;
    out.push({ arma, habilidades, atb: Number.isFinite(atb) ? Math.max(0, Math.min(maxAtb, Number(atb))) : 0 });
    if (out.length >= 3) break;
  }
  return out;
}
