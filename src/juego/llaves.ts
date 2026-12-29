import { t as _t } from '../i18n/index';
import { ITEMS } from '../data/items';
import type { AcquisitionPopupPayload, PersistentProgress } from '../types';
import { mayuscula, textoSiguientePaso } from './coleccionTres';

/** Las tres llaves de los subjefes que abren la puerta de Alto Sello en Vega de Cuarzo */
export type ClaveLlave = 'bosque' | 'minas' | 'cumbres';

export const CLAVES_LLAVE: ClaveLlave[] = ['bosque', 'minas', 'cumbres'];

export const INFO_LLAVE: Record<
  ClaveLlave,
  {
    marca: 'llave_bosque' | 'llave_minas' | 'llave_cumbres';
    puesta: 'puesta_bosque' | 'puesta_minas' | 'puesta_cumbres';
    item: 'llave_ambar' | 'llave_violeta' | 'llave_celeste';
    pista: string;
  }
> = {
  bosque: { marca: 'llave_bosque', puesta: 'puesta_bosque', item: 'llave_ambar', pista: 'llaves.pista_bosque' },
  minas: { marca: 'llave_minas', puesta: 'puesta_minas', item: 'llave_violeta', pista: 'llaves.pista_minas' },
  cumbres: { marca: 'llave_cumbres', puesta: 'puesta_cumbres', item: 'llave_celeste', pista: 'llaves.pista_cumbres' },
};

export const PARTES_VEREDICTO = ['verdict_part_1', 'verdict_part_2', 'verdict_part_3'] as const;

export function claveDeMarcaLlave(marca: string): ClaveLlave | undefined {
  return CLAVES_LLAVE.find((k) => INFO_LLAVE[k].marca === marca);
}

export function claveDeItemLlave(itemId: string): ClaveLlave | undefined {
  return CLAVES_LLAVE.find((k) => INFO_LLAVE[k].item === itemId);
}

export function esParteVeredicto(itemId: string): boolean {
  return (PARTES_VEREDICTO as readonly string[]).includes(itemId);
}

/** Cuentan tanto las llaves que Sela lleva como las ya colocadas en la puerta */
export function tieneLlave(p: PersistentProgress, clave: ClaveLlave): boolean {
  const info = INFO_LLAVE[clave];
  const m = p.marcas ?? [];
  return m.includes(info.marca) || m.includes(info.puesta) || (p.inventory?.[info.item] ?? 0) > 0;
}

/** Claves de las llaves que Sela aún no ha conseguido ni colocado */
export function faltanLlaves(p: PersistentProgress): ClaveLlave[] {
  return CLAVES_LLAVE.filter((k) => !tieneLlave(p, k));
}

/** Cuántas llaves del emblema tiene Sela entre la bolsa y la puerta (0..3) */
export function cuantasLlaves(p: PersistentProgress): number {
  return CLAVES_LLAVE.length - faltanLlaves(p).length;
}

export function cuantasPartesVeredicto(p: PersistentProgress): number {
  return PARTES_VEREDICTO.filter((id) => (p.inventory?.[id] ?? 0) > 0).length;
}

/** Pista de dónde está el jefe de una llave y cómo se abre su sala */
export function pistaLlave(clave: ClaveLlave, inicioFrase = false): string {
  const txt = _t(INFO_LLAVE[clave].pista);
  return inicioFrase ? mayuscula(txt) : txt;
}

/** Texto del siguiente paso para las tres llaves de Alto Sello */
export function siguientePasoLlaves(p: PersistentProgress): string {
  const faltan = faltanLlaves(p);
  const m = p.marcas ?? [];
  const todasPuestas = CLAVES_LLAVE.every((k) => m.includes(INFO_LLAVE[k].puesta));
  return textoSiguientePaso(faltan, CLAVES_LLAVE.length, pistaLlave, {
    tres: todasPuestas ? 'llaves.siguiente_puestas' : 'llaves.siguiente_tres',
    dos: 'llaves.siguiente_dos',
    uno: 'llaves.siguiente_uno',
  });
}

/** Texto del siguiente paso para las tres partes del Veredicto Nocturno */
export function siguientePasoVeredicto(p: PersistentProgress): string {
  const llevas = cuantasPartesVeredicto(p);
  return llevas >= PARTES_VEREDICTO.length
    ? _t('llaves.veredicto_tres')
    : _t('llaves.veredicto_faltan', { p0: llevas });
}

/**
 * Ficha de obtención / bolsa de la llave `clave`.
 * Cuenta esta llave como recién conseguida (aunque todavía no esté marcada).
 */
export function fichaLlave(p: PersistentProgress, clave: ClaveLlave): AcquisitionPopupPayload | null {
  const info = INFO_LLAVE[clave];
  const item = ITEMS[info.item];
  if (!item) return null;
  const marcas = p.marcas ?? [];
  const conEsta: PersistentProgress = marcas.includes(info.marca)
    ? p
    : { ...p, marcas: [...marcas, info.marca] };
  return {
    id: item.id,
    name: item.name,
    rarity: item.rarity,
    categoryLabel: item.popupCategory ?? _t('objetos_ui.objeto_clave'),
    kind: 'key',
    icon: item.icon,
    description: _t('llaves.descripcion', { p0: item.description }),
    nextAction: siguientePasoLlaves(conEsta),
    nextActionQuestType: 'main',
  };
}

/**
 * Repara incoherencias de partidas viejas o raras al cargar:
 * - Si ya está colocada (`puesta_*`), asegura la marca `llave_*` y la retira de la bolsa.
 * - Si tiene marca `llave_*` sin objeto en la bolsa, repone el objeto.
 * - Si tiene objeto en la bolsa sin marca `llave_*`, añade la marca.
 */
export function reparaLlaves(marcas: string[], inventory: Record<string, number>): void {
  for (const clave of CLAVES_LLAVE) {
    const { marca, puesta, item } = INFO_LLAVE[clave];
    if (marcas.includes(puesta)) {
      if (!marcas.includes(marca)) marcas.push(marca);
      if ((inventory[item] ?? 0) > 0) inventory[item] = 0;
    } else if (marcas.includes(marca) && !(inventory[item] > 0)) {
      inventory[item] = 1;
    } else if ((inventory[item] ?? 0) > 0 && !marcas.includes(marca)) {
      marcas.push(marca);
    }
  }
}
