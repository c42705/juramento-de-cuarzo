import { ENEMY_ARCHETYPES } from '../systems/combat';
import { ENEMY_LOOT_TABLES } from '../systems/lootTable';
import { SHOPS } from './items';
import { PLANOS, type Plano } from './mazmorras';
import { ZONE_META } from './narrative';
import type { ZoneId } from '../types';

/** Ficha de material: monstruos, zonas, cofres y tienda, sacados de las tablas reales. */

export interface MonstruoFuente {
  tipo: string;
  nombre: string;
  probabilidad?: number;
}
export interface ZonaFuente {
  id: ZoneId;
  nombre: string;
  monstruos: string[];
}
export interface CofreFuente {
  zona: ZoneId;
  nombre: string;
}
export interface FuentesMaterial {
  monstruos: MonstruoFuente[];
  zonas: ZonaFuente[];
  cofres: CofreFuente[];
  tienda: boolean;
}

/**
 * Enemigos por zona (tipo = EnemyKind). Los de mazmorra salen de PLANOS; los del exterior
 * se crean dentro de las funciones de src/world/zonas (necesitan THREE y texturas), asi que
 * se pasan por parametro: { prados_ceniza: ['sabueso', 'errante'], ... }.
 */
export type SpawnsPorZona = Partial<Record<ZoneId, readonly string[]>>;

const redondea = (n: number, d = 4): number => Math.round(n * 10 ** d) / 10 ** d;

/** Probabilidad de que un enemigo corriente suelte itemId al morir; null si no esta en su tabla. */
function probabilidadDe(tier: keyof typeof ENEMY_LOOT_TABLES, itemId: string): number | null {
  const tabla = ENEMY_LOOT_TABLES[tier];
  const entrada = tabla.dropPool.find((e) => e.itemId === itemId);
  if (!entrada) return null;
  // mismo filtro y pesos que LootTableResource.generateLoot
  const pool = tabla.dropPool.filter((e) => e.rarity !== 'LEGENDARY');
  const pesoTotal = pool.reduce((s, e) => s + Math.max(1, e.weight), 0);
  if (!pool.includes(entrada) || pesoTotal <= 0) return 0;
  const rolls = Math.max(1, tabla.maxItemsToDrop);
  const porTirada = Math.max(1, entrada.weight) / pesoTotal;
  return redondea((1 - tabla.noDropChance) * (1 - Math.pow(1 - porTirada, rolls)));
}

/** Tipos de enemigo por zona: PLANOS (mazmorras) mas los spawns exteriores pasados por parametro. */
function enemigosPorZona(extra: SpawnsPorZona): Map<ZoneId, Set<string>> {
  const porZona = new Map<ZoneId, Set<string>>();
  const anade = (zona: ZoneId, tipo: string): void => {
    let set = porZona.get(zona);
    if (!set) { set = new Set(); porZona.set(zona, set); }
    set.add(tipo);
  };
  for (const [zona, plano] of Object.entries(PLANOS) as [ZoneId, Plano | undefined][]) {
    if (!plano) continue;
    for (const e of Object.values(plano.enemigos)) anade(zona, e.kind);
  }
  for (const [zona, tipos] of Object.entries(extra) as [ZoneId, readonly string[] | undefined][]) {
    for (const tipo of tipos ?? []) anade(zona, tipo);
  }
  return porZona;
}

export function fuentesDe(itemId: string, spawnsExternos: SpawnsPorZona = {}): FuentesMaterial {
  const monstruos: MonstruoFuente[] = [];
  const queSueltan = new Set<string>();
  for (const arch of Object.values(ENEMY_ARCHETYPES)) {
    if (arch.isBoss) continue; // killEnemy no tira ENEMY_LOOT_TABLES con los custodios (dano.ts)
    const probabilidad = probabilidadDe(arch.lootTier, itemId);
    if (probabilidad === null || probabilidad <= 0) continue;
    monstruos.push({ tipo: arch.kind, nombre: arch.name, probabilidad });
    queSueltan.add(arch.kind);
  }

  const porZona = enemigosPorZona(spawnsExternos);
  const zonas: ZonaFuente[] = [];
  for (const id of Object.keys(ZONE_META) as ZoneId[]) {
    const tipos = porZona.get(id);
    if (!tipos) continue;
    const nombres = [...new Set([...tipos]
      .filter((t) => queSueltan.has(t))
      .map((t) => ENEMY_ARCHETYPES[t as keyof typeof ENEMY_ARCHETYPES]?.name ?? t))];
    if (nombres.length > 0) zonas.push({ id, nombre: ZONE_META[id].name, monstruos: nombres });
  }

  const cofres: CofreFuente[] = [];
  for (const [zona, plano] of Object.entries(PLANOS) as [ZoneId, Plano | undefined][]) {
    if (!plano) continue;
    for (const premio of plano.cofres) {
      if (premio.item === itemId) cofres.push({ zona, nombre: ZONE_META[zona].name });
    }
  }

  const tienda = Object.values(SHOPS).some((shop) =>
    (shop.items as string[]).includes(itemId) ||
    (shop.weapons as string[]).includes(itemId) ||
    (shop.equipment as string[]).includes(itemId)
  );

  return { monstruos, zonas, cofres, tienda };
}
