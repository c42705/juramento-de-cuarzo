import { t as _t } from '../i18n/index';
import '../i18n/contenido';
import type {
  AcquisitionPopupPayload,
  ArmorId,
  AccessoryId,
  ElementType,
  EquipmentDef,
  ItemDef,
  WeaponDef,
  WeaponId,
} from '../types';
import { nivelArma, nivelEquipo } from '../systems/progression';
import { rutaDibujo } from '../contenido/dibujos';
import datos from '../../contenido/objetos.json';

const conIcono = <T extends { icon?: string }>(x: T): T => { if (x.icon) x.icon = rutaDibujo(x.icon, 'icono'); return x; };
const conIconos = <T extends { icon?: string }>(o: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, conIcono(v)]));

export const WEAPONS: Record<WeaponId, WeaponDef> = conIconos(datos.armas as unknown as Record<string, WeaponDef>) as unknown as Record<WeaponId, WeaponDef>;

export const EQUIPMENT: Record<ArmorId | AccessoryId, EquipmentDef> = conIconos(datos.equipos as unknown as Record<string, EquipmentDef>) as unknown as Record<ArmorId | AccessoryId, EquipmentDef>;

export function getArmorSpriteSheet(armorId: ArmorId): string {
  return EQUIPMENT[armorId]?.spriteSheet ?? 'assets/sprites/sela_walk.png';
}

export const ITEMS: Record<string, ItemDef> = conIconos(datos.objetos as unknown as Record<string, ItemDef>) as Record<string, ItemDef>;

const ELEMENT_LABELS: Record<ElementType, string> = {
  get physical() { return _t('objetos_ui.fisico'); },
  get fire() { return _t('objetos_ui.fuego'); },
  get frost() { return _t('objetos_ui.escarcha'); },
  get lightning() { return _t('objetos_ui.rayo'); },
  get night() { return _t('objetos_ui.noche'); },
  get crystal() { return _t('objetos_ui.cristal'); },
};

export function buildItemAcquisitionPayload(itemId: string): AcquisitionPopupPayload | null {
  const item = ITEMS[itemId];
  if (!item) return null;
  const isKey = item.category === 'key';
  return {
    id: item.id,
    name: item.name,
    rarity: item.rarity,
    categoryLabel: item.popupCategory ?? (isKey ? _t('objetos_ui.objeto_clave') : _t('objetos_ui.tesoro')),
    kind: isKey ? 'key' : 'relic',
    icon: item.icon,
    description: item.description,
    nextAction: item.nextAction,
    nextActionQuestType: item.nextActionQuestType ?? 'main',
  };
}

export function buildWeaponAcquisitionPayload(weaponId: WeaponId): AcquisitionPopupPayload | null {
  const w = WEAPONS[weaponId];
  if (!w) return null;
  const isLegendary = w.rarity === 'LEGENDARY';
  const statParts = [`ATK +${w.atk}`];
  if (w.mag > 0) statParts.push(`MAG +${w.mag}`);
  if (w.spd > 0) statParts.push(`VEL +${w.spd}`);
  statParts.push(ELEMENT_LABELS[w.element]);
  return {
    id: w.id,
    name: w.name,
    rarity: w.rarity,
    nivel: nivelArma(w),
    get categoryLabel() { return _t('objetos_ui.arma'); },
    kind: isLegendary ? 'legendary_weapon' : 'weapon',
    icon: w.icon,
    description: w.description,
    statsText: statParts.join(' · '),
    passiveText: w.passive,
    nextAction: w.nextAction,
    nextActionQuestType: w.nextActionQuestType ?? 'main',
  };
}

export function buildEquipmentAcquisitionPayload(
  equipId: ArmorId | AccessoryId
): AcquisitionPopupPayload | null {
  const eq = EQUIPMENT[equipId];
  if (!eq || eq.id === 'acc.none') return null;
  const statParts: string[] = [];
  if (eq.def > 0) statParts.push(`DEF +${eq.def}`);
  if (eq.hpBonus > 0) statParts.push(`PV +${eq.hpBonus}`);
  if (eq.mag > 0) statParts.push(`MAG +${eq.mag}`);
  if (eq.spd > 0) statParts.push(`VEL +${eq.spd}`);
  const esAscenso = eq.id === 'acc.ascenso';
  return {
    id: eq.id,
    name: eq.name,
    rarity: eq.rarity,
    nivel: esAscenso ? undefined : nivelEquipo(eq),
    categoryLabel: eq.popupCategory ?? (eq.slot === 'armor' ? _t('objetos_ui.armadura') : _t('objetos_ui.tesoro_reliquia')),
    kind: 'relic',
    icon: eq.icon,
    description: eq.description,
    statsText: esAscenso ? _t('ascenso.resumen') : statParts.length > 0 ? statParts.join(' · ') : undefined,
    passiveText: esAscenso ? _t('ascenso.ficha') : undefined,
    nextAction: eq.nextAction,
    nextActionQuestType: eq.nextActionQuestType ?? 'side',
  };
}

export interface ShopStock {
  id: 'shop_vado' | 'shop_alto_sello';
  name: string;
  greeting: string;
  weapons: WeaponId[];
  items: string[];
  equipment: Array<ArmorId | AccessoryId>;
}

export const SHOPS: Record<'shop_vado' | 'shop_alto_sello', ShopStock> = datos.tiendas as unknown as Record<'shop_vado' | 'shop_alto_sello', ShopStock>;
