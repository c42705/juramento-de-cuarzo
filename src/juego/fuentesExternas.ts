import { RIVALES } from '../contenido/carga';
import type { SpawnsPorZona } from '../data/fuentesMaterial';
import type { ZoneId } from '../types';

/** Tipos de rival que hay en cada zona exterior, segun contenido/ (los de mazmorra salen de los planos) */
export function spawnsExteriores(): SpawnsPorZona {
  const out: Partial<Record<ZoneId, string[]>> = {};
  for (const r of Object.values(RIVALES)) if (!(out[r.zona] ??= []).includes(r.tipo)) out[r.zona]!.push(r.tipo);
  return out;
}
