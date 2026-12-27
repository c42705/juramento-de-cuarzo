import type { SpellId, WeaponId } from '../types';

/** Hechizos propios de cada arma: nivel 0 = se abre al conseguirla, el resto al alcanzar ese nivel. */
export const HECHIZOS_ARMA: Record<WeaponId, { hechizo: SpellId; nivel: number }[]> = {
  'weapon.cracked_sword': [{ hechizo: 'guard_break', nivel: 0 }, { hechizo: 'ember', nivel: 3 }, { hechizo: 'whirl', nivel: 9 }],
  'weapon.vado_blade': [{ hechizo: 'whirl', nivel: 0 }, { hechizo: 'storm_lash', nivel: 7 }, { hechizo: 'guard_break', nivel: 12 }],
  'weapon.quartz_dagger': [{ hechizo: 'storm_lash', nivel: 0 }, { hechizo: 'shock_burst', nivel: 13 }, { hechizo: 'crystal_judgment', nivel: 20 }],
  'weapon.salt_saber': [{ hechizo: 'storm_lash', nivel: 0 }, { hechizo: 'whirl', nivel: 9 }, { hechizo: 'shock_burst', nivel: 15 }],
  'weapon.ash_greatsword': [{ hechizo: 'guard_break', nivel: 0 }, { hechizo: 'inferno_wave', nivel: 11 }, { hechizo: 'whirl', nivel: 15 }],
  'weapon.quartz_estoc': [{ hechizo: 'shock_burst', nivel: 0 }, { hechizo: 'frost_ring', nivel: 13 }, { hechizo: 'crystal_judgment', nivel: 18 }],
  'weapon.sun_edge': [{ hechizo: 'ember', nivel: 0 }, { hechizo: 'inferno_wave', nivel: 14 }, { hechizo: 'guard_break', nivel: 20 }],
  'weapon.frost_fang': [{ hechizo: 'frost_ring', nivel: 0 }, { hechizo: 'ice_wall', nivel: 20 }, { hechizo: 'shock_burst', nivel: 24 }],
  'weapon.night_verdict': [{ hechizo: 'night_veil', nivel: 0 }, { hechizo: 'abyssal_eclipse', nivel: 28 }, { hechizo: 'crystal_judgment', nivel: 30 }],
};

/** Cura comun de Sela: Costura de Luz, disponible siempre y con todas las armas. */
export const CURA_COMUN: SpellId = 'mend';

export interface HuecoHechizo {
  hechizo: SpellId;
  nivel: number;
  abierto: boolean;
}

/** Los cuatro huecos del arma: la cura mas los tres suyos, en el orden de la tabla. */
export function huecosDe(arma: WeaponId, nivel: number): HuecoHechizo[] {
  const propios = HECHIZOS_ARMA[arma] ?? [];
  return [
    { hechizo: CURA_COMUN, nivel: 0, abierto: true },
    ...propios.map((h) => ({ hechizo: h.hechizo, nivel: h.nivel, abierto: nivel >= h.nivel })),
  ];
}

/** Hechizos que Sela puede usar con esa arma a ese nivel. */
export const abiertosDe = (arma: WeaponId, nivel: number): SpellId[] =>
  huecosDe(arma, nivel).filter((h) => h.abierto).map((h) => h.hechizo);

/** Sanea el orden elegido: solo hechizos de esa arma ya abiertos, sin repetir; conserva posiciones y completa los que falten. */
export function ordenValido(arma: WeaponId, nivel: number, orden: (SpellId | null)[]): (SpellId | null)[] {
  const abiertos = abiertosDe(arma, nivel);
  const validos = new Set(abiertos);
  const res: (SpellId | null)[] = [null, null, null, null];
  const vistos = new Set<SpellId>();
  const entrada: unknown[] = Array.isArray(orden) ? orden : [];
  for (let i = 0; i < 4; i++) {
    const sid = entrada[i];
    if (typeof sid !== 'string' || !validos.has(sid as SpellId) || vistos.has(sid as SpellId)) continue;
    res[i] = sid as SpellId;
    vistos.add(sid as SpellId);
  }
  const poner = (sid: SpellId, pref = -1) => {
    const i = pref >= 0 && res[pref] === null ? pref : res.indexOf(null);
    if (i >= 0) { res[i] = sid; vistos.add(sid); }
  };
  const faltan = abiertos.filter((sid) => !vistos.has(sid));
  // la cura ocupa el tercer hueco (posicion 2) si esta libre, como en DE_SERIE
  if (faltan.includes(CURA_COMUN)) poner(CURA_COMUN, 2);
  for (const sid of faltan) if (!vistos.has(sid)) poner(sid);
  return res;
}
