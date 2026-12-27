import { subjefeDeZona } from '../data/subjefes';
import { LADO } from '../data/mazmorras';
import { casilla, centro } from '../world/zonas/plano';
import type { BuiltZone, EnemySpawn } from '../world/zonas/comun';
import type { PersistentProgress } from '../types';
import type { EnemyArchetype } from '../systems/combat';
import { empujarDeColisionadores } from './comun';

/** Rivales comunes: el doble de los que dibuja cada plano, y alguno mas por cada subjefe o custodio vencido. Mas rapidos y con menos pausa. */

/** Tope de rivales en una zona: por encima, el esqueleto y las sombras empiezan a costar fluidez */
const TOPE = 22;

export const vencidos = (p: PersistentProgress): number =>
  Object.values(p.bossesDefeated).filter(Boolean).length + Object.values(p.subjefesVencidos).filter(Boolean).length;

/** Rival mas fiero: anda y pega mas deprisa, y ve a Sela desde mas lejos. Crece un poco con cada jefe vencido. */
export function enfurece(arch: EnemyArchetype, jefes: number, subjefe: boolean): EnemyArchetype {
  const k = subjefe ? 0.1 : Math.min(0.42, 0.24 + jefes * 0.03);
  return {
    ...arch,
    atk: subjefe ? arch.atk : arch.atk * 1.15,
    speed: arch.speed * (1 + k),
    attackCooldown: arch.attackCooldown * (1 - k * 0.9),
    telegraphTime: arch.telegraphTime * (1 - k * 0.4),
    aggroRange: arch.aggroRange * (subjefe ? 1 : 1.2),
  };
}

/** Sitio libre a uno o dos pasos del original, sin salir de su sala ni aparecer encima de Sela */
function hueco(zona: BuiltZone, x: number, z: number, n: number, ocupados: EnemySpawn[], sela: [number, number]): [number, number] | null {
  const m = zona.mazmorra;
  for (let i = 0; i < 24; i++) {
    const a = (n * 2.4 + i * 1.7) % 6.283, r = 1.7 + (i % 3) * 0.75;
    let [nx, nz] = empujarDeColisionadores(zona, x + Math.cos(a) * r, z + Math.sin(a) * r, 0.6, 1.5);
    if (m) {
      const c = casilla(nx), f = casilla(nz), dc = casilla(x), df = casilla(z);
      if (c < 0 || f < 0 || c >= LADO || f >= LADO || m.solido[f * LADO + c] || m.piezas.some((p) => p.celdas.some((k) => k[0] === c && k[1] === f))) continue;
      // en diagonal hace falta que una de las dos casillas de paso este libre, o quedaria al otro lado de un muro
      if (Math.max(Math.abs(c - dc), Math.abs(f - df)) > 1) continue;
      if (c !== dc && f !== df && m.solido[df * LADO + c] && m.solido[f * LADO + dc]) continue;
      nx = centro(c) + (nx - centro(c)) * 0.5;
      nz = centro(f) + (nz - centro(f)) * 0.5;
    }
    if (Math.hypot(nx - sela[0], nz - sela[1]) < 5) continue;
    if (ocupados.some((o) => Math.hypot(o.x - nx, o.z - nz) < 1.1)) continue;
    return [nx, nz];
  }
  return null;
}

/** Copias de los rivales de la zona. Los que guardan una reja traen refuerzos que tambien la guardan. */
export function refuerza(zona: BuiltZone, p: PersistentProgress, sela: [number, number], jefe: (s: EnemySpawn) => boolean): EnemySpawn[] {
  const base = zona.enemySpawns, comunes = base.filter((s) => !jefe(s));
  // el ruedo de un subjefe es un duelo
  if (subjefeDeZona(zona.id) || !comunes.length) return base;
  const todos = [...base], extra = Math.floor(vencidos(p) / 2), total = Math.min(TOPE - base.length, comunes.length + extra);
  for (let i = 0; i < total; i++) {
    const o = comunes[i % comunes.length], sitio = hueco(zona, o.x, o.z, i, todos, sela);
    if (!sitio) continue;
    const id = `${o.id}_r${i}`;
    todos.push({ id, kind: o.kind, x: sitio[0], z: sitio[1] });
    if (zona.mazmorra?.guardas.has(o.id)) zona.mazmorra.guardas.add(id);
  }
  return todos;
}
