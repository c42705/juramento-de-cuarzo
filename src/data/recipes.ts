import { t as _t } from '../i18n/index';
import type { ArmorId, AccessoryId, WeaponId, ZoneId } from '../types';
import { EQUIPMENT, ITEMS, WEAPONS } from './items';
import { PLANOS } from './mazmorras';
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
    get name() { return _t('recetas.destilar_pocion_mayor_2'); },
    tier: ProgressionTier.T1_CENIZA,
    resultKind: 'item',
    resultId: 'potion_major',
    resultQty: 2,
    requiredMaterials: buildTierMaterials(ProgressionTier.T1_CENIZA),
    coinCost: getCraftCoinCost(ProgressionTier.T1_CENIZA),
    icon: 'assets/icons/item_potion_major.png',
    get description() { return _t('recetas.refina_polvo_de_cuarzo_y'); },
  },
  {
    id: 'craft_antidote_t1',
    get name() { return _t('recetas.sal_de_purga_antidoto_3'); },
    tier: ProgressionTier.T1_CENIZA,
    resultKind: 'item',
    resultId: 'antidote',
    resultQty: 3,
    requiredMaterials: buildTierMaterials(ProgressionTier.T1_CENIZA),
    coinCost: getCraftCoinCost(ProgressionTier.T1_CENIZA),
    icon: 'assets/icons/item_antidote.png',
    get description() { return _t('recetas.cristaliza_sales_purificadoras_para_disipar'); },
  },
  {
    id: 'craft_balsamo_sal',
    get name() { return _t('recetas.preparar_balsamo_de_sal'); },
    tier: ProgressionTier.T1_CENIZA,
    resultKind: 'item',
    resultId: 'balsamo_sal',
    resultQty: 1,
    requiredMaterials: { quartz_dust: 2, cracked_bolt: 1 },
    coinCost: 10,
    icon: 'assets/icons/item_balsamo_sal.png',
    get description() { return _t('recetas.mezcla_polvo_de_cuarzo_con'); },
  },
  {
    id: 'craft_resina_templada',
    get name() { return _t('recetas.templar_resina_templada'); },
    tier: ProgressionTier.T1_CENIZA,
    resultKind: 'item',
    resultId: 'resina_templada',
    resultQty: 1,
    requiredMaterials: { quartz_dust: 3, cracked_bolt: 2 },
    coinCost: 15,
    icon: 'assets/icons/item_resina_templada.png',
    get description() { return _t('recetas.cuece_resina_con_polvo_de'); },
  },
  {
    id: 'craft_diapason_cuarzo',
    get name() { return _t('recetas.tallar_diapason_de_cuarzo'); },
    tier: ProgressionTier.T1_CENIZA,
    resultKind: 'item',
    resultId: 'diapason_cuarzo',
    resultQty: 1,
    requiredMaterials: { quartz_dust: 3, cracked_bolt: 1 },
    coinCost: 12,
    icon: 'assets/icons/item_diapason_cuarzo.png',
    get description() { return _t('recetas.afina_una_aguja_de_cuarzo'); },
  },
  {
    id: 'craft_venda_ceniza',
    get name() { return _t('recetas.tejer_venda_de_ceniza'); },
    tier: ProgressionTier.T1_CENIZA,
    resultKind: 'item',
    resultId: 'venda_ceniza',
    resultQty: 1,
    requiredMaterials: { quartz_dust: 2, cracked_bolt: 1 },
    coinCost: 10,
    icon: 'assets/icons/item_venda_ceniza.png',
    get description() { return _t('recetas.impregna_tela_con_ceniza_y'); },
  },
  {
    id: 'craft_vado_blade_t1',
    get name() { return _t('recetas.forjar_hoja_de_vado'); },
    tier: ProgressionTier.T1_CENIZA,
    resultKind: 'weapon',
    resultId: 'weapon.vado_blade' as WeaponId,
    requiredMaterials: buildTierMaterials(ProgressionTier.T1_CENIZA),
    coinCost: getCraftCoinCost(ProgressionTier.T1_CENIZA),
    icon: 'assets/icons/weapon_vado_blade.png',
    get description() { return _t('recetas.templa_un_sable_fronterizo_de'); },
  },

  // Tier 2 (Cuarzo Puro) — 5 base, 2 cat, 0 core, 80 monedas
  {
    id: 'craft_crystal_splinter_t2',
    get name() { return _t('recetas.tallar_astilla_de_cristal_2'); },
    tier: ProgressionTier.T2_CUARZO,
    resultKind: 'item',
    resultId: 'crystal_splinter',
    resultQty: 2,
    requiredMaterials: buildTierMaterials(ProgressionTier.T2_CUARZO),
    coinCost: getCraftCoinCost(ProgressionTier.T2_CUARZO),
    icon: 'assets/icons/item_crystal_splinter.png',
    get description() { return _t('recetas.talla_dos_astillas_resonantes_que'); },
  },
  {
    id: 'craft_quartz_dagger_t2',
    get name() { return _t('recetas.forjar_daga_de_cuarzo'); },
    tier: ProgressionTier.T2_CUARZO,
    resultKind: 'weapon',
    resultId: 'weapon.quartz_dagger' as WeaponId,
    requiredMaterials: buildTierMaterials(ProgressionTier.T2_CUARZO),
    coinCost: getCraftCoinCost(ProgressionTier.T2_CUARZO),
    icon: 'assets/icons/weapon_quartz_dagger.png',
    get description() { return _t('recetas.punal_de_cuarzo_translucido_con'); },
  },
  {
    id: 'craft_ash_vest_t2',
    get name() { return _t('recetas.tejer_chaleco_de_ceniza'); },
    tier: ProgressionTier.T2_CUARZO,
    resultKind: 'equip',
    resultId: 'armor.ash_vest' as ArmorId,
    requiredMaterials: buildTierMaterials(ProgressionTier.T2_CUARZO),
    coinCost: getCraftCoinCost(ProgressionTier.T2_CUARZO),
    icon: 'assets/icons/armor_ash_vest.png',
    get description() { return _t('recetas.malla_remachada_con_placas_minerales'); },
  },

  // Tier 3 (Esquirla) — 8 base, 3 cat, 1 core, 165 monedas
  {
    id: 'craft_revive_ember_t3',
    get name() { return _t('recetas.encender_ascua_de_resurreccion'); },
    tier: ProgressionTier.T3_ESQUIRLA,
    resultKind: 'item',
    resultId: 'resurrection_ember',
    resultQty: 1,
    requiredMaterials: buildTierMaterials(ProgressionTier.T3_ESQUIRLA),
    coinCost: getCraftCoinCost(ProgressionTier.T3_ESQUIRLA),
    icon: 'assets/icons/item_resurrection_ember.png',
    get description() { return _t('recetas.encapsula_un_nucleo_de_veta'); },
  },
  {
    id: 'craft_ember_ring_t3',
    get name() { return _t('recetas.engastar_anillo_de_ascua'); },
    tier: ProgressionTier.T3_ESQUIRLA,
    resultKind: 'equip',
    resultId: 'acc.ember_ring' as AccessoryId,
    requiredMaterials: buildTierMaterials(ProgressionTier.T3_ESQUIRLA),
    coinCost: getCraftCoinCost(ProgressionTier.T3_ESQUIRLA),
    icon: 'assets/icons/acc_ember_ring.png',
    get description() { return _t('recetas.sortija_de_cobre_y_brasa'); },
  },
  {
    id: 'craft_swift_boots_t3',
    get name() { return _t('recetas.reforzar_botas_veloces'); },
    tier: ProgressionTier.T3_ESQUIRLA,
    resultKind: 'equip',
    resultId: 'acc.swift_boots' as AccessoryId,
    requiredMaterials: buildTierMaterials(ProgressionTier.T3_ESQUIRLA),
    coinCost: getCraftCoinCost(ProgressionTier.T3_ESQUIRLA),
    icon: 'assets/icons/acc_swift_boots.png',
    get description() { return _t('recetas.suelas_reforzadas_con_esquirlas_ligeras'); },
  },

  // Armas de los tres primeros subjefes: docs/armas_subjefes.md
  {
    id: 'craft_salt_saber_t2',
    get name() { return _t('recetas.forjar_sable_salino'); },
    tier: ProgressionTier.T2_CUARZO,
    resultKind: 'weapon',
    resultId: 'weapon.salt_saber' as WeaponId,
    requiredMaterials: { quartz_dust: 6, elemental_catalyst: 1, cracked_bolt: 2 },
    coinCost: 90,
    icon: 'assets/icons/weapon_salt_saber.png',
    get description() { return _t('recetas.sable_ligero_de_la_marisma'); },
  },
  {
    id: 'craft_ash_greatsword_t2',
    get name() { return _t('recetas.forjar_mandoble_de_ceniza'); },
    tier: ProgressionTier.T2_CUARZO,
    resultKind: 'weapon',
    resultId: 'weapon.ash_greatsword' as WeaponId,
    requiredMaterials: { quartz_dust: 8, elemental_catalyst: 2, cracked_bolt: 4 },
    coinCost: 130,
    icon: 'assets/icons/weapon_ash_greatsword.png',
    get description() { return _t('recetas.hoja_ancha_de_hierro_negro'); },
  },
  {
    id: 'craft_quartz_estoc_t3',
    get name() { return _t('recetas.forjar_estoque_de_cuarzo_puro'); },
    tier: ProgressionTier.T3_ESQUIRLA,
    resultKind: 'weapon',
    resultId: 'weapon.quartz_estoc' as WeaponId,
    requiredMaterials: { quartz_dust: 8, elemental_catalyst: 3, vein_core: 1 },
    coinCost: 180,
    icon: 'assets/icons/weapon_quartz_estoc.png',
    get description() { return _t('recetas.aguja_de_cuarzo_sin_color'); },
  },
  {
    id: 'craft_night_verdict',
    get name() { return _t('recetas.forjar_veredicto_nocturno'); },
    tier: ProgressionTier.T5_MADRE,
    resultKind: 'weapon',
    resultId: 'weapon.night_verdict' as WeaponId,
    requiredMaterials: { verdict_part_1: 1, verdict_part_2: 1, verdict_part_3: 1 },
    coinCost: 250,
    icon: 'assets/icons/weapon_night_verdict.png',
    get description() { return _t('recetas.une_las_tres_partes_del_veredicto'); },
  },

  // Tier 4 (Veta Antigua) — 12 base, 4 cat, 2 core, 280 monedas
  {
    id: 'craft_gray_resin_blade',
    get name() { return _t('recetas.forjar_hoja_de_resina_gris'); },
    tier: ProgressionTier.T4_VETA,
    resultKind: 'weapon',
    resultId: 'weapon.gray_resin_blade' as WeaponId,
    requiredMaterials: { quartz_dust: 10, elemental_catalyst: 3, vein_core: 1 },
    coinCost: 320,
    icon: 'assets/icons/weapon_ash_greatsword.png',
    get description() { return _t('recetas.hoja_templada_en_resina_gris'); },
  },
  {
    id: 'craft_dull_amber_seal',
    get name() { return _t('recetas.forjar_sello_de_ambar_sordo'); },
    tier: ProgressionTier.T4_VETA,
    resultKind: 'equip',
    resultId: 'acc.dull_amber_seal' as AccessoryId,
    requiredMaterials: { quartz_dust: 10, elemental_catalyst: 3, vein_core: 1 },
    coinCost: 280,
    icon: 'assets/icons/acc_amber_heart.png',
    get description() { return _t('recetas.reliquia_de_resina_y_ambar'); },
  },
  {
    id: 'craft_deep_vein_saber',
    get name() { return _t('recetas.forjar_sable_de_veta_honda'); },
    tier: ProgressionTier.T4_VETA,
    resultKind: 'weapon',
    resultId: 'weapon.deep_vein_saber' as WeaponId,
    requiredMaterials: { quartz_dust: 14, elemental_catalyst: 4, vein_core: 2 },
    coinCost: 480,
    icon: 'assets/icons/weapon_salt_saber.png',
    get description() { return _t('recetas.sable_oscuro_tallado_en_veta'); },
  },
  {
    id: 'craft_gallery_plates',
    get name() { return _t('recetas.forjar_placas_de_galeria'); },
    tier: ProgressionTier.T4_VETA,
    resultKind: 'equip',
    resultId: 'armor.gallery_plates' as ArmorId,
    requiredMaterials: { quartz_dust: 12, elemental_catalyst: 4, vein_core: 2 },
    coinCost: 460,
    icon: 'assets/icons/armor_frost_mantle.png',
    get description() { return _t('recetas.placas_reforzadas_de_las_galerias'); },
  },
  {
    id: 'craft_geode_lens',
    get name() { return _t('recetas.forjar_lente_de_geoda'); },
    tier: ProgressionTier.T4_VETA,
    resultKind: 'equip',
    resultId: 'acc.geode_lens' as AccessoryId,
    requiredMaterials: { quartz_dust: 12, elemental_catalyst: 4, vein_core: 2 },
    coinCost: 420,
    icon: 'assets/icons/acc_miner_lamp.png',
    get description() { return _t('recetas.lente_de_cristal_de_veta'); },
  },
  {
    id: 'craft_vein_elixir_pack_t4',
    get name() { return _t('recetas.lote_de_veta_antigua_4'); },
    tier: ProgressionTier.T4_VETA,
    resultKind: 'item',
    resultId: 'potion_major',
    resultQty: 4,
    requiredMaterials: buildTierMaterials(ProgressionTier.T4_VETA),
    coinCost: getCraftCoinCost(ProgressionTier.T4_VETA),
    icon: 'assets/icons/item_potion_major.png',
    get description() { return _t('recetas.destilacion_de_profundidad_para_largas'); },
  },

  // Tier 5 (Cristal Madre) — 20 base, 6 cat, 3 core, 425 monedas
  {
    id: 'craft_bell_mail',
    get name() { return _t('recetas.forjar_cota_de_la_campana'); },
    tier: ProgressionTier.T5_MADRE,
    resultKind: 'equip',
    resultId: 'armor.bell_mail' as ArmorId,
    requiredMaterials: { quartz_dust: 18, elemental_catalyst: 5, vein_core: 3 },
    coinCost: 680,
    icon: 'assets/icons/armor_frost_mantle.png',
    get description() { return _t('recetas.malla_alta_forjada_con_bronce'); },
  },
  {
    id: 'craft_mother_relic_t5',
    get name() { return _t('recetas.ofrenda_del_cristal_madre_3'); },
    tier: ProgressionTier.T5_MADRE,
    resultKind: 'item',
    resultId: 'resurrection_ember',
    resultQty: 3,
    requiredMaterials: buildTierMaterials(ProgressionTier.T5_MADRE),
    coinCost: getCraftCoinCost(ProgressionTier.T5_MADRE),
    icon: 'assets/icons/item_resurrection_ember.png',
    get description() { return _t('recetas.consagracion_de_tres_ascuas_puras'); },
  },
];

/** Recetas que ya sabe Sela al empezar */
export const RECETAS_INICIALES: string[] = ['craft_potion_major_t1', 'craft_antidote_t1', 'craft_vado_blade_t1', 'craft_balsamo_sal', 'craft_resina_templada', 'craft_diapason_cuarzo', 'craft_venda_ceniza'];
/** Pergaminos de receta en venta: precio = coinCost de la receta */
export const RECETAS_TIENDA: Record<'shop_vado' | 'shop_alto_sello', string[]> = {
  shop_vado: ['craft_crystal_splinter_t2', 'craft_quartz_dagger_t2'],
  shop_alto_sello: ['craft_revive_ember_t3'],
};
/** Altar Helado de Sendero del Molino */
export const RECETA_ALTAR_HELADO = 'craft_ash_vest_t2';
/** Cofre de mazmorra que enseña la receta: 'zona:indiceDelCofre' (orden de lectura del plano) */
export const RECETAS_COFRE: Record<string, string> = {
  'cripta_ceniza:1': 'craft_ember_ring_t3',
  'capilla_escarcha:1': 'craft_swift_boots_t3',
  'claustro_juicio:0': 'craft_vein_elixir_pack_t4',
  'bosque_petrificado:0': 'craft_gray_resin_blade',
  'bosque_petrificado:1': 'craft_dull_amber_seal',
  'minas_cuarzo:0': 'craft_deep_vein_saber',
  'minas_cuarzo:1': 'craft_gallery_plates',
  'minas_cuarzo:2': 'craft_geode_lens',
  'cumbres_heladas:1': 'craft_bell_mail',
  'cumbres_heladas:3': 'craft_mother_relic_t5',
};

/** Nombre real de lo que sale de la receta */
export function nombreResultado(rec: CraftRecipeDef): string {
  if (rec.resultKind === 'weapon') return WEAPONS[rec.resultId as WeaponId]?.name ?? rec.name;
  if (rec.resultKind === 'equip') return EQUIPMENT[rec.resultId as ArmorId | AccessoryId]?.name ?? rec.name;
  return ITEMS[rec.resultId]?.name ?? rec.name;
}

export function recetaDeCofre(zona: ZoneId, premioIdx: number): string | null {
  return RECETAS_COFRE[`${zona}:${premioIdx}`] ?? null;
}

/** id de pieza 'cX_Y' del cofre premioIdx en el plano, en el mismo orden en que levantaPlano los cuenta */
export function idCofreDe(zona: ZoneId, premioIdx: number): string | null {
  const plano = PLANOS[zona];
  if (!plano) return null;
  let n = 0;
  for (let r = 0; r < plano.mapa.length; r++) {
    const fila = plano.mapa[r];
    for (let c = 0; c < fila.length; c++) {
      const q = fila[c];
      if (q === 'c' || q === 'h') {
        if (n === premioIdx) return `${q}${c}_${r}`;
        n++;
      }
    }
  }
  return null;
}

/** Recetas que hereda una partida guardada anterior a discoveredRecipes */
export function recetasHeredadas(
  unlockedWeapons: WeaponId[],
  ownedEquipment: Array<ArmorId | AccessoryId>,
  mazmorras: string[],
  altarUsado: boolean
): string[] {
  const set = new Set<string>(RECETAS_INICIALES);
  for (const rec of CRAFT_RECIPES) {
    if (rec.resultKind === 'weapon' && unlockedWeapons.includes(rec.resultId as WeaponId)) set.add(rec.id);
    if (rec.resultKind === 'equip' && ownedEquipment.includes(rec.resultId as ArmorId | AccessoryId)) set.add(rec.id);
  }
  for (const [clave, recId] of Object.entries(RECETAS_COFRE)) {
    const [zona, idx] = clave.split(':');
    const id = idCofreDe(zona as ZoneId, Number(idx));
    if (id && mazmorras.includes(`${zona}:${id}`)) set.add(recId);
  }
  if (altarUsado) set.add(RECETA_ALTAR_HELADO);
  return [...set];
}

export function canCraftRecipe(
  recipe: CraftRecipeDef,
  coins: number,
  inventory: Record<string, number>,
  unlockedWeapons: WeaponId[],
  ownedEquipment: Array<ArmorId | AccessoryId>
): { ok: boolean; reason?: string } {
  if (recipe.resultKind === 'weapon' && unlockedWeapons.includes(recipe.resultId as WeaponId)) {
    return { ok: false, get reason() { return _t('recetas.ya_posees_este_filo'); } };
  }
  if (recipe.resultKind === 'equip' && ownedEquipment.includes(recipe.resultId as ArmorId | AccessoryId)) {
    return { ok: false, get reason() { return _t('recetas.ya_posees_esta_pieza'); } };
  }
  if (coins < recipe.coinCost) {
    return { ok: false, get reason() { return _t('recetas.monedas_insuficientes'); } };
  }
  for (const [matId, needed] of Object.entries(recipe.requiredMaterials)) {
    if ((inventory[matId] ?? 0) < needed) {
      return { ok: false, get reason() { return _t('recetas.faltan_materiales'); } };
    }
  }
  return { ok: true };
}
