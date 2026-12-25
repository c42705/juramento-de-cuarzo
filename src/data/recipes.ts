import type { ArmorId, AccessoryId, WeaponId } from '../types';
import {
  ProgressionTier,
  getCraftBaseMaterialQty,
  getCraftCatalystQty,
  getCraftCoinCost,
  getCraftCoreQty,
} from '../systems/progression';

export interface CraftRecipeDef {
  id: string;
  name: string;
  tier: ProgressionTier;
  resultKind: 'item' | 'weapon' | 'equip';
  resultId: string;
  resultQty?: number;
  requiredMaterials: Record<string, number>;
  coinCost: number;
  icon: string;
  description: string;
}

function buildTierMaterials(tier: ProgressionTier): Record<string, number> {
  const mats: Record<string, number> = {
    quartz_dust: getCraftBaseMaterialQty(tier),
    [tier === ProgressionTier.T1_CENIZA ? 'cracked_bolt' : 'elemental_catalyst']: getCraftCatalystQty(tier),
  };
  const coreQty = getCraftCoreQty(tier);
  if (coreQty > 0) {
    mats.vein_core = coreQty;
  }
  return mats;
}

export const CRAFT_RECIPES: CraftRecipeDef[] = [
  // Tier 1 (Ceniza) — 3 base, 1 cat, 0 core, 25 monedas
  {
    id: 'craft_potion_major_t1',
    name: 'Destilar Poción Mayor (×2)',
    tier: ProgressionTier.T1_CENIZA,
    resultKind: 'item',
    resultId: 'potion_major',
    resultQty: 2,
    requiredMaterials: buildTierMaterials(ProgressionTier.T1_CENIZA),
    coinCost: getCraftCoinCost(ProgressionTier.T1_CENIZA),
    icon: 'assets/icons/item_potion_major.png',
    description: 'Refina polvo de cuarzo y chatarra en dos frascos curativos de alta pureza (+120 PV c/u).',
  },
  {
    id: 'craft_antidote_t1',
    name: 'Sal de Purga / Antídoto (×3)',
    tier: ProgressionTier.T1_CENIZA,
    resultKind: 'item',
    resultId: 'antidote',
    resultQty: 3,
    requiredMaterials: buildTierMaterials(ProgressionTier.T1_CENIZA),
    coinCost: getCraftCoinCost(ProgressionTier.T1_CENIZA),
    icon: 'assets/icons/item_antidote.png',
    description: 'Cristaliza sales purificadoras para disipar Quemadura, Frío y Congelado al instante.',
  },
  {
    id: 'craft_vado_blade_t1',
    name: 'Forjar Hoja de Vado',
    tier: ProgressionTier.T1_CENIZA,
    resultKind: 'weapon',
    resultId: 'weapon.vado_blade' as WeaponId,
    requiredMaterials: buildTierMaterials(ProgressionTier.T1_CENIZA),
    coinCost: getCraftCoinCost(ProgressionTier.T1_CENIZA),
    icon: 'assets/icons/weapon_vado_blade.png',
    description: 'Templa un sable fronterizo de bronce antiguo equilibrado para golpes ágiles.',
  },

  // Tier 2 (Cuarzo Puro) — 5 base, 2 cat, 0 core, 80 monedas
  {
    id: 'craft_crystal_splinter_t2',
    name: 'Tallar Astilla de Cristal (×2)',
    tier: ProgressionTier.T2_CUARZO,
    resultKind: 'item',
    resultId: 'crystal_splinter',
    resultQty: 2,
    requiredMaterials: buildTierMaterials(ProgressionTier.T2_CUARZO),
    coinCost: getCraftCoinCost(ProgressionTier.T2_CUARZO),
    icon: 'assets/icons/item_crystal_splinter.png',
    description: 'Talla dos astillas resonantes que otorgan +1.0 ATB y limpian el estado Marcado.',
  },
  {
    id: 'craft_quartz_dagger_t2',
    name: 'Forjar Daga de Cuarzo',
    tier: ProgressionTier.T2_CUARZO,
    resultKind: 'weapon',
    resultId: 'weapon.quartz_dagger' as WeaponId,
    requiredMaterials: buildTierMaterials(ProgressionTier.T2_CUARZO),
    coinCost: getCraftCoinCost(ProgressionTier.T2_CUARZO),
    icon: 'assets/icons/weapon_quartz_dagger.png',
    description: 'Puñal de cuarzo translúcido con alta resonancia mágica (+5 MAG, +3 VEL).',
  },
  {
    id: 'craft_ash_vest_t2',
    name: 'Tejer Chaleco de Ceniza',
    tier: ProgressionTier.T2_CUARZO,
    resultKind: 'equip',
    resultId: 'armor.ash_vest' as ArmorId,
    requiredMaterials: buildTierMaterials(ProgressionTier.T2_CUARZO),
    coinCost: getCraftCoinCost(ProgressionTier.T2_CUARZO),
    icon: 'assets/icons/armor_ash_vest.png',
    description: 'Malla remachada con placas minerales que incrementa DEF +6 y PV +10.',
  },

  // Tier 3 (Esquirla) — 8 base, 3 cat, 1 core, 165 monedas
  {
    id: 'craft_revive_ember_t3',
    name: 'Encender Ascua de Resurrección',
    tier: ProgressionTier.T3_ESQUIRLA,
    resultKind: 'item',
    resultId: 'resurrection_ember',
    resultQty: 1,
    requiredMaterials: buildTierMaterials(ProgressionTier.T3_ESQUIRLA),
    coinCost: getCraftCoinCost(ProgressionTier.T3_ESQUIRLA),
    icon: 'assets/icons/item_resurrection_ember.png',
    description: 'Encapsula un núcleo de veta ardiente que reanima a Sela al caer con 30 % PV.',
  },
  {
    id: 'craft_ember_ring_t3',
    name: 'Engastar Anillo de Ascua',
    tier: ProgressionTier.T3_ESQUIRLA,
    resultKind: 'equip',
    resultId: 'acc.ember_ring' as AccessoryId,
    requiredMaterials: buildTierMaterials(ProgressionTier.T3_ESQUIRLA),
    coinCost: getCraftCoinCost(ProgressionTier.T3_ESQUIRLA),
    icon: 'assets/icons/acc_ember_ring.png',
    description: 'Sortija de cobre y brasa viva que eleva el poder de los conjuros (MAG +4).',
  },
  {
    id: 'craft_swift_boots_t3',
    name: 'Reforzar Botas Veloces',
    tier: ProgressionTier.T3_ESQUIRLA,
    resultKind: 'equip',
    resultId: 'acc.swift_boots' as AccessoryId,
    requiredMaterials: buildTierMaterials(ProgressionTier.T3_ESQUIRLA),
    coinCost: getCraftCoinCost(ProgressionTier.T3_ESQUIRLA),
    icon: 'assets/icons/acc_swift_boots.png',
    description: 'Suelas reforzadas con esquirlas ligeras para ganar movilidad en combate (VEL +2).',
  },

  // Tier 4 (Veta Antigua) — 12 base, 4 cat, 2 core, 280 monedas
  {
    id: 'craft_vein_elixir_pack_t4',
    name: 'Lote de Veta Antigua (×4 Poción Mayor)',
    tier: ProgressionTier.T4_VETA,
    resultKind: 'item',
    resultId: 'potion_major',
    resultQty: 4,
    requiredMaterials: buildTierMaterials(ProgressionTier.T4_VETA),
    coinCost: getCraftCoinCost(ProgressionTier.T4_VETA),
    icon: 'assets/icons/item_potion_major.png',
    description: 'Destilación de profundidad para largas incursiones contra los Custodios.',
  },

  // Tier 5 (Cristal Madre) — 20 base, 6 cat, 3 core, 425 monedas
  {
    id: 'craft_mother_relic_t5',
    name: 'Ofrenda del Cristal Madre (×3 Ascua Resurrección)',
    tier: ProgressionTier.T5_MADRE,
    resultKind: 'item',
    resultId: 'resurrection_ember',
    resultQty: 3,
    requiredMaterials: buildTierMaterials(ProgressionTier.T5_MADRE),
    coinCost: getCraftCoinCost(ProgressionTier.T5_MADRE),
    icon: 'assets/icons/item_resurrection_ember.png',
    description: 'Consagración de tres ascuas puras del Cristal Madre para desafiar el Alto Sello.',
  },
];

export function canCraftRecipe(
  recipe: CraftRecipeDef,
  coins: number,
  inventory: Record<string, number>,
  unlockedWeapons: WeaponId[],
  ownedEquipment: Array<ArmorId | AccessoryId>
): { ok: boolean; reason?: string } {
  if (recipe.resultKind === 'weapon' && unlockedWeapons.includes(recipe.resultId as WeaponId)) {
    return { ok: false, reason: 'Ya posees este filo' };
  }
  if (recipe.resultKind === 'equip' && ownedEquipment.includes(recipe.resultId as ArmorId | AccessoryId)) {
    return { ok: false, reason: 'Ya posees esta pieza' };
  }
  if (coins < recipe.coinCost) {
    return { ok: false, reason: `Monedas insuficientes (${recipe.coinCost} m.)` };
  }
  for (const [matId, needed] of Object.entries(recipe.requiredMaterials)) {
    if ((inventory[matId] ?? 0) < needed) {
      return { ok: false, reason: 'Faltan materiales' };
    }
  }
  return { ok: true };
}
