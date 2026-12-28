import { t as _t } from '../i18n/index';
import { EQUIPMENT, ITEMS, WEAPONS } from '../data/items';
import { ORDEN_RAREZA, RAREZAS } from '../systems/lootTable';
import { nivelArma, nivelEquipo } from '../systems/progression';
import { ESPECIALES, mejorasEspecial } from '../data/especiales';
import { rutaAsset } from '../systems/rutas';
import type { AccessoryId, ArmorId, ItemRarity, PendingBossDrop, PersistentProgress, WeaponId } from '../types';

/** Como se escriben los objetos en pantalla: precio con moneda, rareza, nivel y comparacion con lo equipado */

/** A partir de aqui la moneda suelta pasa a ser un monton */
const MONTON = 200;

/**
 * Cantidad de monedas con su dibujo. Es la unica forma de ensenar un precio, un saldo o una ganancia.
 * falta: Sela no puede pagarlo (moneda tachada y numero en rojo apagado). grande: moneda de 24 px para el saldo.
 */
export function precio(n: number, o: { signo?: '+'; falta?: boolean; grande?: boolean } = {}): string {
  const v = Math.max(0, Math.floor(n));
  const dibujo = v >= MONTON ? 'moneda_monton' : o.grande ? 'moneda_grande' : 'moneda';
  const voz = _t('ui.objetos.voz_precio', { p0: o.signo === '+' ? _t('ui.objetos.mas') : '', p1: v, p2: v === 1 ? _t('ui.objetos.moneda') : _t('ui.objetos.monedas'), p3: o.falta ? _t('ui.objetos.no_te_alcanza') : '' });
  return (
    `<span class="precio${o.falta ? ' falta' : ''}" role="img" aria-label="${voz}">` +
    `<span class="precio-dibujo"><img src="${rutaAsset(`assets/ui/${dibujo}.png`)}" alt=""></span>${o.signo ?? ''}${v}</span>`
  );
}

/** «Te faltan 35» para los botones de lo que no se puede pagar */
export const teFaltan = (coste: number, monedas: number): string => _t('ui.objetos.te_faltan', { p0: precio(coste - monedas, { falta: true }) });

export const colorRareza = (r: ItemRarity): string => `--rareza:${RAREZAS[r].color}`;

/** La palabra de la rareza en su color */
export const rareza = (r: ItemRarity): string => `<span class="rareza" style="${colorRareza(r)}">${RAREZAS[r].nombre}</span>`;

/** Nombre del objeto en el color de su rareza */
export const nombreObjeto = (o: { name: string; rarity: ItemRarity }, cola = ''): string =>
  `<span class="rareza" style="${colorRareza(o.rarity)}">${o.name}${cola}</span>`;

/** Lo mismo con la rareza escrita detras, para avisos sueltos */
export const nombreConRareza = (o: { name: string; rarity: ItemRarity }, cola = ''): string =>
  `${nombreObjeto(o, cola)} <small class="rareza-nota">${RAREZAS[o.rarity].nombre}</small>`;

const num = (n: number): string => String(n).replace('.', ',');

/** Bonos que de verdad da la pieza: «ATK +11 · MAG +1» */
export function bonos(o: { atk?: number; def?: number; hpBonus?: number; mag?: number; spd?: number }): string {
  const q: Array<[string, number | undefined]> = [['ATK', o.atk], ['DEF', o.def], ['PV', o.hpBonus], ['MAG', o.mag], ['VEL', o.spd]];
  return q.filter(([, v]) => v).map(([k, v]) => `${k}\u00a0+${num(v!)}`).join(' · ');
}

export type Ranura = 'weapon' | 'armor' | 'accessory';

/** Nivel de lo que Sela lleva puesto en esa ranura (0 si esta vacia) */
export function nivelPuesto(p: PersistentProgress, ranura: Ranura): number {
  if (ranura === 'weapon') return nivelArma(WEAPONS[p.equippedWeapon]);
  return nivelEquipo(EQUIPMENT[ranura === 'armor' ? p.equippedArmor : p.equippedAccessory]);
}

/** Flecha y diferencia de nivel frente a lo equipado */
export function comparaNivel(nivel: number, puesto: number): string {
  const d = nivel - puesto;
  if (d === 0) return _t('ui.objetos.span_class_cambio_igual_title');
  const voz = `${Math.abs(d)} ${Math.abs(d) === 1 ? _t('ui.objetos.nivel') : _t('ui.objetos.niveles')} ${d > 0 ? _t('ui.objetos.mas__2') : _t('ui.objetos.menos')} que lo equipado`;
  return `<span class="cambio ${d > 0 ? 'sube' : 'baja'}" role="img" aria-label="${voz}" title="${voz}">${d > 0 ? '▲ +' : '▼ −'}${Math.abs(d)}</span>`;
}

/** Cabecera del panel de detalle: casilla y nombre en el color de la rareza, y debajo la rareza escrita */
export function cabeceraObjeto(o: { name: string; icon: string; rarity: ItemRarity }, linea: string, extra = ''): string {
  return `
      <div class="insp-header con-rareza" style="${colorRareza(o.rarity)}">
        <div class="insp-icon-box"><img src="${o.icon}" alt="${o.name}"></div>
        <div class="insp-title-block">
          <h3 class="insp-name">${o.name}</h3>
          <div class="insp-type">${rareza(o.rarity)}${linea ? ` · ${linea}` : ''}</div>
        </div>${extra}
      </div>`;
}

/** Ficha de lo que sale de una receta o de un botin */
export function fichaDe(id: string): { name: string; icon: string; rarity: ItemRarity } | undefined {
  return WEAPONS[id as WeaponId] ?? EQUIPMENT[id as ArmorId | AccessoryId] ?? ITEMS[id];
}

/** Rareza de un botin del suelo: la mas alta de lo que lleva dentro */
export function rarezaBotin(d: Pick<PendingBossDrop, 'itemIds' | 'weaponId' | 'armorId' | 'accessoryId'>): ItemRarity {
  const ids = [...(d.itemIds ?? []), d.weaponId, d.armorId, d.accessoryId].filter((q): q is string => Boolean(q));
  return ORDEN_RAREZA[Math.max(0, ...ids.map((q) => ORDEN_RAREZA.indexOf(fichaDe(q)?.rarity ?? 'COMMON')))];
}

const PORTADA = _t('ui.objetos.recoger');
let porNombre: Map<string, ItemRarity> | undefined;

/** Rotulo de «Recoger» con el nombre en su color. Los trofeos de custodio, que nombran varias cosas, llevan siempre algo legendario */
export function rotuloRecoger(rotulo: string): string {
  if (!rotulo.startsWith(PORTADA)) return rotulo;
  porNombre ??= new Map([...Object.values(WEAPONS), ...Object.values(EQUIPMENT), ...Object.values(ITEMS)].map((o) => [o.name, o.rarity]));
  const name = rotulo.slice(PORTADA.length);
  return PORTADA + nombreConRareza({ name, rarity: porNombre.get(name.replace(/ ×\d+$/, '')) ?? 'LEGENDARY' });
}


/** Explica el especial del arma y sus mejoras por nivel de Sela (se ve en Equipo y en la tienda) */
export function bloqueEspecial(wid: WeaponId, nivelSela: number): string {
  const e = ESPECIALES[wid];
  if (!e) return '';
  const mejoras = mejorasEspecial(nivelSela)
    .map((m) => _t('ui.objetos.li_class_data_nivel_nv', { p0: m.hecha ? 'hecha' : 'falta', p1: m.nivel, p2: m.nivel, p3: m.texto, p4: m.hecha ? ' · activa' : '' }))
    .join('');
  return _t('ui.objetos.div_class_insp_passive_insp', { p0: e.nombre, p1: e.nombre, p2: e.texto, p3: mejoras });
}
