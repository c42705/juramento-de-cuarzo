import { EQUIPMENT, ITEMS, WEAPONS } from '../data/items';
import { EXP, NIVEL_CUSTODIO, NIVEL_ZONA } from '../systems/nivel';
import { ordenArma } from '../systems/equipos';
import type { PersistentProgress, WeaponId, ZoneId } from '../types';
import type { Cond, Efecto, MisionDatos, ObjetivoDatos, Segun } from './tipos';

/**
 * Reglas de la historia, sin graficos ni sonido: que significa cada condicion y cada efecto de contenido/.
 * Lo usan el juego y el comprobador (npm run contenido).
 */
type P = PersistentProgress;

/** Marcas que ya existian como campos de la partida; el resto se guarda en p.marcas */
const enMarcas = (m: string) => ({
  lee: (p: P) => (p.marcas ?? []).includes(m),
  pon: (p: P, v: boolean) => {
    if (v) { if (!(p.marcas ??= []).includes(m)) p.marcas.push(m); }
    else p.marcas = (p.marcas ?? []).filter((x) => x !== m);
  },
});
const DE_LA_CASA: Record<string, { lee: (p: P) => boolean; pon: (p: P, si: boolean) => void }> = {
  pozo_abierto: { lee: (p) => p.wellOpened, pon: (p, v) => { p.wellOpened = v; } },
  pozo_forzado: { lee: (p) => p.pozoForzado, pon: (p, v) => { p.pozoForzado = v; } },
  barrera_abierta: { lee: (p) => p.barreraVegaAbierta, pon: (p, v) => { p.barreraVegaAbierta = v; } },
  centinela_enfurecido: { lee: (p) => p.centinelaEnfurecido, pon: (p, v) => { p.centinelaEnfurecido = v; } },
  peaje_pagado: { lee: (p) => p.millToll === 'paid', pon: (p, v) => { p.millToll = v ? 'paid' : 'unresolved'; } },
  peaje_rechazado: { lee: (p) => p.millToll === 'refused', pon: (p, v) => { p.millToll = v ? 'refused' : 'unresolved'; } },
  peaje_plazos: enMarcas('peaje_plazos'),
  capilla_grieta: enMarcas('capilla_grieta'),
  capilla_abierta: enMarcas('capilla_abierta'),
  rito_pagado: enMarcas('rito_pagado'),
  final_visto: { lee: (p) => p.endingReached !== null, pon: () => { /* lo pone el propio final */ } },
  vela_oeste: enMarcas('vela_oeste'),
  vela_este: enMarcas('vela_este'),
  vela_sur: enMarcas('vela_sur'),
  velas_todas: enMarcas('velas_todas'),
  llave_bosque: enMarcas('llave_bosque'),
  llave_minas: enMarcas('llave_minas'),
  llave_cumbres: enMarcas('llave_cumbres'),
  // llave_* = Sela la gano; puesta_* = ya la coloco en su hueco de la puerta
  puesta_bosque: enMarcas('puesta_bosque'),
  puesta_minas: enMarcas('puesta_minas'),
  puesta_cumbres: enMarcas('puesta_cumbres'),
};
export const MARCAS_DE_LA_CASA = Object.keys(DE_LA_CASA);

const n = (v: string | undefined, def: number): number => { const x = Number(v); return v === undefined || !Number.isFinite(x) ? def : x; };
const JEFES = ['centinela', 'maren', 'rey_ciego'] as const, SUBJEFES = ['garza', 'mastin', 'confesor', 'viejo', 'perforador', 'juez'] as const;
export const VENCIBLES: string[] = [...JEFES, ...SUBJEFES];

export function cuantos(p: P, id: string): number {
  if (id in WEAPONS) return p.unlockedWeapons.includes(id as WeaponId) ? 1 : 0;
  if (id in EQUIPMENT) return (p.ownedEquipment as string[]).includes(id) ? 1 : 0;
  return p.inventory[id] ?? 0;
}

/** Cada condicion: que mira y, para quien escribe, que significa (sale en el vocabulario) */
export const CONDICIONES: Record<string, { ayuda: string; ejemplo: string; mira: (p: P, a: string[]) => boolean }> = {
  siempre: { ayuda: 'siempre se cumple', ejemplo: 'siempre', mira: () => true },
  vencido: { ayuda: 'ya se derroto a ese jefe', ejemplo: 'vencido:centinela', mira: (p, [k]) => Boolean(p.bossesDefeated[k as 'maren'] || p.subjefesVencidos?.[k as 'garza']) },
  tiene: { ayuda: 'Sela lleva ese objeto, arma o equipo (con cantidad opcional)', ejemplo: 'tiene:crystal_splinter:3', mira: (p, [id, c]) => cuantos(p, id) >= n(c, 1) },
  monedas: { ayuda: 'tiene al menos esas monedas', ejemplo: 'monedas:150', mira: (p, [c]) => p.coins >= n(c, 0) },
  noche: { ayuda: 'es de noche en el mundo (de 20:00 a 05:00)', ejemplo: 'noche', mira: (p) => p.worldTimeHours >= 20 || p.worldTimeHours < 5 },
  nivel: { ayuda: 'Sela tiene al menos ese nivel', ejemplo: 'nivel:20', mira: (p, [c]) => p.level >= n(c, 1) },
  visitada: { ayuda: 'ya entro alguna vez en esa zona', ejemplo: 'visitada:marisma_sal', mira: (p, [z]) => (p.discoveredRooms ?? []).includes(z as ZoneId) },
  en: { ayuda: 'esta ahora en esa zona', ejemplo: 'en:vega_cuarzo', mira: (p, [z]) => p.zone === z },
  marca: { ayuda: 'se puso esa marca con el efecto marca', ejemplo: 'marca:peaje_pagado', mira: (p, [m]) => (DE_LA_CASA[m] ? DE_LA_CASA[m].lee(p) : (p.marcas ?? []).includes(m)) },
  empezada: { ayuda: 'la mision esta en marcha y sin terminar', ejemplo: 'empezada:sq_ejemplo', mira: (p, [id]) => id in (p.misionPasos ?? {}) && !(p.misionesHechas ?? []).includes(id) },
  hecha: { ayuda: 'la mision ya se completo', ejemplo: 'hecha:sq_mill_toll', mira: (p, [id]) => (p.misionesHechas ?? []).includes(id) },
  objetivo: { ayuda: 'la mision va por ese objetivo (el primero es el 1)', ejemplo: 'objetivo:sq_ejemplo:2', mira: (p, [id, c]) => CONDICIONES.empezada.mira(p, [id]) && p.misionPasos[id].paso === n(c, 1) - 1 },
  mecanismo: { ayuda: 'se resolvio esa pieza de una mazmorra (cofre, palanca, brasero)', ejemplo: 'mecanismo:marisma_sal:i4_3', mira: (p, a) => p.mazmorras.includes(a.join(':')) },
  por_recoger: { ayuda: 'la reliquia de ese custodio sigue en el suelo', ejemplo: 'por_recoger:rey_ciego', mira: (p, [k]) => (p.pendingBossDrops ?? []).some((d) => d.custodian === k) },
};

function atomo(p: P, s: string): boolean {
  let t = s.trim(), no = false;
  if (t.startsWith('no ')) { no = true; t = t.slice(3).trim(); }
  const [que, ...a] = t.split(':');
  return Boolean(CONDICIONES[que]?.mira(p, a)) !== no;
}
/** Parte una condicion en sus piezas: todas las filas tienen que cumplirse, y de cada fila basta una */
export const piezas = (c: Cond): string[][] => (Array.isArray(c) ? c : [c]).map((x) => x.split(' o ').map((t) => t.trim()));
export const cumple = (p: P, c?: Cond): boolean => c === undefined || piezas(c).every((f) => f.some((t) => atomo(p, t)));
export const segun = (p: P, s: Segun): string => (typeof s === 'string' ? s : s.find((x) => cumple(p, x.si))?.pon ?? '');
/** Texto de cada pagina de un final, segun lo hecho en la partida */
export const textosFinal = (p: P, f: { paginas: Array<{ texto: string; variante?: { si: Cond; texto: string } }> }): string[] =>
  f.paginas.map((d) => (d.variante && cumple(p, d.variante.si) ? d.variante.texto : d.texto));

/** Lo que el juego tiene que enseñar despues de aplicar unos efectos */
export type Senal =
  | { que: 'aviso'; texto: string } | { que: 'objeto'; id: string } | { que: 'exp'; cantidad: number } | { que: 'monedas' }
  | { que: 'tienda'; id: string } | { que: 'viaje'; zona: ZoneId; x: number; z: number } | { que: 'recarga' }
  | { que: 'final' } | { que: 'receta'; id: string } | { que: 'empieza'; id: string } | { que: 'cura' };

export const EFECTOS: Record<string, { ayuda: string; ejemplo: string; haz: (p: P, a: string[], s: Senal[]) => void }> = {
  dar: {
    ayuda: 'entrega un objeto, arma o equipo y lo enseña en pantalla', ejemplo: 'dar:potion_minor:2', haz: (p, [id, c], s) => {
      if (id in WEAPONS) { if (cuantos(p, id)) return; ordenArma(p, id as WeaponId); p.unlockedWeapons.push(id as WeaponId); }
      else if (id in EQUIPMENT) { if (cuantos(p, id)) return; (p.ownedEquipment as string[]).push(id); }
      else p.inventory[id] = ITEMS[id]?.category === 'key' ? 1 : (p.inventory[id] ?? 0) + n(c, 1);
      s.push({ que: 'objeto', id });
    },
  },
  quitar: { ayuda: 'retira objetos de la bolsa', ejemplo: 'quitar:crystal_splinter:3', haz: (p, [id, c]) => { p.inventory[id] = Math.max(0, (p.inventory[id] ?? 0) - n(c, 1)); } },
  monedas: { ayuda: 'suma o resta monedas', ejemplo: 'monedas:-150', haz: (p, [c], s) => { p.coins = Math.max(0, p.coins + Math.round(n(c, 0))); s.push({ que: 'monedas' }); } },
  exp: { ayuda: 'da experiencia', ejemplo: 'exp:120', haz: (_p, [c], s) => { s.push({ que: 'exp', cantidad: n(c, 0) }); } },
  puntos: { ayuda: 'suma puntuacion', ejemplo: 'puntos:250', haz: (p, [c]) => { p.score += n(c, 0); } },
  marca: { ayuda: 'recuerda algo para siempre; se consulta con la condicion marca', ejemplo: 'marca:ayudo_a_mara', haz: (p, [m]) => { if (DE_LA_CASA[m]) DE_LA_CASA[m].pon(p, true); else if (!(p.marcas ??= []).includes(m)) p.marcas.push(m); } },
  desmarca: { ayuda: 'olvida una marca', ejemplo: 'desmarca:ayudo_a_mara', haz: (p, [m]) => { if (DE_LA_CASA[m]) DE_LA_CASA[m].pon(p, false); else p.marcas = (p.marcas ?? []).filter((x) => x !== m); } },
  empieza: { ayuda: 'pone en marcha una mision y la deja activa', ejemplo: 'empieza:sq_ejemplo', haz: (p, [id], s) => { if (!(id in (p.misionPasos ??= {}))) { p.misionPasos[id] = { paso: 0, cuenta: 0 }; s.push({ que: 'empieza', id }); } } },
  receta: { ayuda: 'enseña una receta de forja', ejemplo: 'receta:craft_ash_vest_t2', haz: (_p, [id], s) => { s.push({ que: 'receta', id }); } },
  cura: { ayuda: 'devuelve toda la vida', ejemplo: 'cura', haz: (p, _a, s) => { p.hp = p.maxHp; s.push({ que: 'cura' }); } },
  tienda: { ayuda: 'abre una tienda (shop_vado o shop_alto_sello)', ejemplo: 'tienda:shop_vado', haz: (_p, [id], s) => { s.push({ que: 'tienda', id }); } },
  viaje: { ayuda: 'lleva a Sela a una zona, en x y z', ejemplo: 'viaje:sima_cuarzo:0:16', haz: (_p, [z, x, y], s) => { s.push({ que: 'viaje', zona: z as ZoneId, x: n(x, 0), z: n(y, 0) }); } },
  recarga: { ayuda: 'vuelve a montar la zona para que se vea un cambio', ejemplo: 'recarga', haz: (_p, _a, s) => { s.push({ que: 'recarga' }); } },
  final: { ayuda: 'termina el juego con el final que toque', ejemplo: 'final', haz: (_p, _a, s) => { s.push({ que: 'final' }); } },
  aviso: { ayuda: 'mensaje corto en pantalla', ejemplo: 'aviso:El molino vuelve a girar', haz: (_p, a, s) => { s.push({ que: 'aviso', texto: a.join(':') }); } },
  nota: { ayuda: 'apunte en el diario', ejemplo: 'nota:Mara: me debe un favor.', haz: (p, a) => { p.journalNotes.push(a.join(':')); } },
};

export function aplica(p: P, efectos: Efecto[] | undefined, s: Senal[] = []): Senal[] {
  for (const e of efectos ?? []) {
    if (typeof e !== 'string') { if (cumple(p, e.si)) aplica(p, e.haz, s); continue; }
    const [que, ...a] = e.split(':');
    EFECTOS[que]?.haz(p, a, s);
  }
  return s;
}

/** Huecos de los textos: {monedas}, {hechas} de las condiciones de 'cuenta', {llevas} del objetivo, {tengo:objeto} y {nivel:maren} */
export function rellena(p: P, texto: string, extra: Record<string, number> = {}): string {
  return texto.replace(/\{(\w+)(?::(\w+))?\}/g, (todo, k: string, a?: string) =>
    k === 'monedas' ? String(p.coins) : k === 'tengo' && a ? String(cuantos(p, a)) : k === 'nivel' ? String(NIVEL_CUSTODIO[a as 'maren'] ?? todo) : k in extra ? String(extra[k]) : todo);
}

// ---------- misiones de objetivos ----------
export type Suceso = { que: 'derrota'; tipo: string; zona: ZoneId } | { que: 'habla'; id: string } | { que: 'mira' };

export const disponible = (p: P, id: string, m: MisionDatos): boolean => (m.disponible !== undefined && cumple(p, m.disponible)) || id in (p.misionPasos ?? {});
export const completada = (p: P, id: string, m: MisionDatos): boolean => (m.objetivos ? (p.misionesHechas ?? []).includes(id) : cumple(p, m.completa ?? []));
export const objetivoDe = (p: P, id: string, m: MisionDatos): ObjetivoDatos | undefined => m.objetivos?.[p.misionPasos?.[id]?.paso ?? 0];
export function llevas(p: P, id: string, o: ObjetivoDatos): number {
  return Math.min(o.cantidad ?? 1, o.reunir ? cuantos(p, o.reunir) : p.misionPasos?.[id]?.cuenta ?? 0);
}

function logrado(p: P, id: string, o: ObjetivoDatos, s: Suceso): boolean {
  if (o.reunir) return cuantos(p, o.reunir) >= (o.cantidad ?? 1);
  if (o.llegar) return p.zone === o.llegar;
  if (o.cumplir) return cumple(p, o.cumplir);
  if (o.hablar) return s.que === 'habla' && s.id === o.hablar;
  if (o.derrotar && s.que === 'derrota' && (o.derrotar === 'cualquiera' || o.derrotar === s.tipo) && (!o.zona || o.zona === s.zona)) p.misionPasos[id].cuenta++;
  return Boolean(o.derrotar) && p.misionPasos[id].cuenta >= (o.cantidad ?? 1);
}

/** Cuenta un suceso en las misiones abiertas. Devuelve las que avanzan de objetivo y las que terminan */
export function sucede(p: P, misiones: Record<string, MisionDatos>, s: Suceso): { avanzan: string[]; terminan: string[] } {
  const avanzan: string[] = [], terminan: string[] = [];
  for (const id in misiones) {
    const m = misiones[id];
    if (!m.objetivos || completada(p, id, m) || !disponible(p, id, m)) continue;
    const e = ((p.misionPasos ??= {})[id] ??= { paso: 0, cuenta: 0 });
    let ahora: Suceso = s;
    while (e.paso < m.objetivos.length && logrado(p, id, m.objetivos[e.paso], ahora)) {
      e.paso++; e.cuenta = 0; ahora = { que: 'mira' }; // un mismo suceso no cuenta para dos objetivos
      if (!avanzan.includes(id)) avanzan.push(id);
    }
    if (e.paso >= m.objetivos.length) terminan.push(id);
  }
  return { avanzan, terminan };
}

/** Experiencia que da una mision secundaria: la curva del nivel de su zona (apartado 6) */
export const EXP_MISION = (zona: ZoneId): number => EXP.mision(NIVEL_ZONA[zona][0]);
/** Cierra una mision ya cumplida y entrega su recompensa. Solo la primera vez */
export function cierra(p: P, id: string, m: MisionDatos): Senal[] {
  if ((p.misionesHechas ??= []).includes(id)) return [];
  p.misionesHechas.push(id);
  const s = aplica(p, m.alCompletar);
  if (m.tipo === 'secundaria' && !s.some((x) => x.que === 'exp')) s.push({ que: 'exp', cantidad: EXP_MISION(m.zona) });
  return s;
}
