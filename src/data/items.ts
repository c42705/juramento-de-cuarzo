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

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  'weapon.cracked_sword': {
    id: 'weapon.cracked_sword',
    name: 'Espada Mellada',
    tier: 1,
    atk: 8,
    mag: 0,
    spd: 0,
    price: 0,
    icon: 'assets/icons/weapon_cracked_sword.png',
    element: 'physical',
    color: '#c8d0d8',
    rarity: 'weapon',
    description:
      'Una espada gastada sin brillo ni nombre grabado, mellada por diez años de combates y caza de cuarzo. Conserva únicamente el filo justo para seguir luchando.',
    passive: 'Ataque cargado: tajo pesado que desequilibra al rival.',
  },
  'weapon.vado_blade': {
    id: 'weapon.vado_blade',
    name: 'Hoja de Vado',
    tier: 1,
    atk: 11,
    mag: 1,
    spd: 1,
    price: 75,
    icon: 'assets/icons/weapon_vado_blade.png',
    element: 'physical',
    color: '#d8cfb8',
    rarity: 'weapon',
    description:
      'Sable fronterizo de guarnición de bronce antiguo, forjado por los herreros de Vado Ceniza para escoltar caravanas entre tormentas minerales.',
    passive: 'Equilibrio ligero: +1 VEL y ataques encadenados más ágiles.',
  },
  'weapon.quartz_dagger': {
    id: 'weapon.quartz_dagger',
    name: 'Daga de Cuarzo',
    tier: 2,
    atk: 9,
    mag: 5,
    spd: 3,
    price: 110,
    icon: 'assets/icons/weapon_quartz_dagger.png',
    element: 'crystal',
    color: '#8ce6f5',
    rarity: 'weapon',
    description:
      'Puñal tallado en cuarzo translúcido con empuñadura de bronce remachado. Vibra al contacto con la palma izquierda de Sela.',
    passive: 'Resonancia mineral: +5 MAG y +3 VEL para lanzar conjuros con mayor cadencia.',
  },
  'weapon.sun_edge': {
    id: 'weapon.sun_edge',
    name: 'Filo del Alba',
    tier: 3,
    atk: 14,
    mag: 2,
    spd: 0,
    price: 0,
    icon: 'assets/icons/weapon_sun_edge.png',
    element: 'fire',
    color: '#f29544',
    rarity: 'legendary',
    description:
      'Hoja forjada para la primera vigilia. Su metal conserva el calor de las antorchas que nunca se apagan.',
    passive: 'Los golpes acumulan Quemadura y los remates la hacen estallar (Ignición). Tajo pesado: ola de fuego. Arte (L o R2): Amanecer.',
    nextAction:
      'Equipa [[gold:Filo del Alba]] en [[gold:Equipo y Filos]]; su fuego es devastador contra [[gold:Maren, Nodriza de la Sima]] en [[gold:La Sima de Cuarzo]].',
    nextActionQuestType: 'main',
  },
  'weapon.frost_fang': {
    id: 'weapon.frost_fang',
    name: 'Colmillo de Escarcha',
    tier: 4,
    atk: 10,
    mag: 8,
    spd: 2,
    price: 0,
    icon: 'assets/icons/weapon_frost_fang.png',
    element: 'frost',
    color: '#72e0ee',
    rarity: 'legendary',
    description:
      'Espada tallada en cuarzo helado de la Sima. Enfría la sangre de quien la empuña y de quien la sufre.',
    passive: 'Los golpes acumulan Escarcha y los remates la quiebran (Fractura). Esquiva perfecta: congela al atacante. Arte (L o R2): Invierno de la Sima.',
    nextAction:
      'Has recuperado [[blue:Colmillo de Escarcha]] en el [[blue:Altar Helado]]. Equípala para aprovechar su escarcha contra el [[gold:Centinela de Cuarzo]].',
    nextActionQuestType: 'side',
  },
  'weapon.night_verdict': {
    id: 'weapon.night_verdict',
    name: 'Veredicto Nocturno',
    tier: 5,
    atk: 12,
    mag: 0,
    spd: 3,
    price: 0,
    icon: 'assets/icons/weapon_night_verdict.png',
    element: 'night',
    color: '#b572f0',
    rarity: 'legendary',
    description:
      'Acero ennegrecido usado por los alguaciles del Sello para cobrar deudas impagadas al caer la noche.',
    passive: 'Los golpes acumulan Marcado (+50 % monedas) y los remates lo cobran en daño y vida (Veredicto). +20 % ATK de noche. Arte (L o R2): Juicio Nocturno.',
    nextAction:
      'Equipa [[gold:Veredicto Nocturno]] antes de ascender a [[gold:Alto Sello]]; su filo gana poder en la penumbra frente a [[gold:El Rey Ciego]].',
    nextActionQuestType: 'main',
  },
};

export const EQUIPMENT: Record<ArmorId | AccessoryId, EquipmentDef> = {
  'armor.marked_rags': {
    id: 'armor.marked_rags',
    slot: 'armor',
    name: 'Harapos de la Marcada',
    tier: 1,
    def: 1,
    hpBonus: 0,
    mag: 0,
    spd: 0,
    price: 0,
    sellValue: 2,
    icon: 'assets/icons/armor_marked_rags.png',
    spriteSheet: 'assets/sprites/sela_rags.png',
    popupCategory: 'Armadura',
    description:
      'Telas bastas y deshilachadas. Conservan manchas de cera eclesiástica y ceniza del pozo.',
  },
  'armor.worn_coat': {
    id: 'armor.worn_coat',
    slot: 'armor',
    name: 'Casaca gastada',
    tier: 1,
    def: 3,
    hpBonus: 0,
    mag: 0,
    spd: 0,
    price: 0,
    icon: 'assets/icons/armor_worn_coat.png',
    spriteSheet: 'assets/sprites/sela_walk.png',
    popupCategory: 'Armadura',
    description:
      'Capa oscura raída, vendajes de cuero y placas ligeras de mercenaria. Oculta bien las cicatrices viejas y resiste el polvo de cuarzo. (DEF +3)',
  },
  'armor.ash_vest': {
    id: 'armor.ash_vest',
    slot: 'armor',
    name: 'Chaleco de ceniza',
    tier: 2,
    def: 6,
    hpBonus: 10,
    mag: 0,
    spd: 0,
    price: 95,
    icon: 'assets/icons/armor_ash_vest.png',
    spriteSheet: 'assets/sprites/sela_walk.png',
    popupCategory: 'Armadura',
    description: 'Malla remachada y tela tratada contra el polvo de cuarzo. (DEF +6, PV +10)',
  },
  'armor.sentinel_cuirass': {
    id: 'armor.sentinel_cuirass',
    slot: 'armor',
    name: 'Coraza del Centinela',
    tier: 3,
    def: 8,
    hpBonus: 20,
    mag: 2,
    spd: 0,
    price: 0,
    icon: 'assets/icons/armor_sentinel_cuirass.png',
    spriteSheet: 'assets/sprites/sela_sentinel.png',
    popupCategory: 'Armadura de Custodio',
    description:
      'Placas de bronce antiguo y hierro ennegrecido forjadas para la Primera Vigilia, con capa oscura y hoja de cuarzo. Resuena con el pulso del Altar de Vado Ceniza. (DEF +8, PV +20, MAG +2)',
    nextAction: 'Equípala en Equipo y Filos para llevar la armadura del Primer Custodio.',
    nextActionQuestType: 'main',
  },
  'armor.frost_mantle': {
    id: 'armor.frost_mantle',
    slot: 'armor',
    name: 'Manto de Escarcha',
    tier: 4,
    def: 11,
    hpBonus: 30,
    mag: 5,
    spd: 1,
    price: 0,
    icon: 'assets/icons/armor_frost_mantle.png',
    spriteSheet: 'assets/sprites/sela_frost.png',
    popupCategory: 'Armadura de Custodio',
    description:
      'Armadura de placas de cuarzo glaciar arrancada al silencio de La Sima, acompañada de capa nocturna y espada helada. Templa los conjuros y amortigua la tormenta. (DEF +11, PV +30, MAG +5, VEL +1)',
    nextAction: 'Equípala en Equipo y Filos antes de ascender a Alto Sello.',
    nextActionQuestType: 'main',
  },
  'armor.eternal_regalia': {
    id: 'armor.eternal_regalia',
    slot: 'armor',
    name: 'Regalia del Sello Eterno',
    tier: 5,
    def: 16,
    hpBonus: 45,
    mag: 8,
    spd: 2,
    price: 0,
    icon: 'assets/icons/armor_eternal_regalia.png',
    spriteSheet: 'assets/sprites/sela_royal.png',
    popupCategory: 'Reliquia Suprema · Armadura',
    description:
      'Armadura ceremonial de oro viejo y zafiro del Alto Sello, coronada por una diadema de cuarzo puro, manto real, espada y escudo de custodia. El atuendo reservado para la Cuarta. (DEF +16, PV +45, MAG +8, VEL +2)',
    nextAction: 'Equípala en Equipo y Filos y acude al Altar del Cristal Madre.',
    nextActionQuestType: 'main',
  },
  'acc.none': {
    id: 'acc.none',
    slot: 'accessory',
    name: 'Sin accesorio',
    tier: 1,
    def: 0,
    hpBonus: 0,
    mag: 0,
    spd: 0,
    price: 0,
    icon: 'assets/icons/acc_ember_ring.png',
    popupCategory: 'Tesoro · Reliquia',
    description: 'Ninguna reliquia equipada.',
  },
  'acc.ember_ring': {
    id: 'acc.ember_ring',
    slot: 'accessory',
    name: 'Anillo de ascua',
    tier: 3,
    def: 0,
    hpBonus: 0,
    mag: 4,
    spd: 0,
    price: 85,
    icon: 'assets/icons/acc_ember_ring.png',
    popupCategory: 'Tesoro · Reliquia',
    description: 'Sortija de cobre con una brasa encapsulada en vidrio. (MAG +4)',
  },
  'acc.swift_boots': {
    id: 'acc.swift_boots',
    slot: 'accessory',
    name: 'Botas veloces',
    tier: 3,
    def: 0,
    hpBonus: 0,
    mag: 0,
    spd: 2,
    price: 90,
    icon: 'assets/icons/acc_swift_boots.png',
    popupCategory: 'Tesoro · Reliquia',
    description: 'Suelas reforzadas para cruzar senderos de grava sin perder el paso. (VEL +2)',
  },
  'acc.amber_heart': {
    id: 'acc.amber_heart',
    slot: 'accessory',
    name: 'Corazón de ámbar',
    tier: 3,
    def: 1,
    hpBonus: 30,
    mag: 0,
    spd: 0,
    price: 90,
    icon: 'assets/icons/acc_amber_heart.png',
    popupCategory: 'Tesoro · Reliquia',
    description: 'Late una vez cada cien años. Quien lo lleva no tiene prisa por morir. (DEF +1, PV +30)',
  },
  'acc.salt_shell': {
    id: 'acc.salt_shell',
    slot: 'accessory',
    name: 'Caracola del salinero',
    tier: 2,
    def: 0,
    hpBonus: 10,
    mag: 2,
    spd: 0.4,
    price: 70,
    icon: 'assets/icons/acc_salt_shell.png',
    popupCategory: 'Tesoro · Reliquia',
    description: 'Dentro no suena el mar, sino la marea que falta. (PV +10, MAG +2, VEL +0,4)',
  },
  'acc.summit_bell': {
    id: 'acc.summit_bell',
    slot: 'accessory',
    name: 'Campana de la cumbre',
    tier: 4,
    def: 5,
    hpBonus: 15,
    mag: 0,
    spd: 0,
    price: 120,
    icon: 'assets/icons/acc_summit_bell.png',
    popupCategory: 'Tesoro · Reliquia',
    description: 'Los monjes la tocaban para calmar el viento. Ya no suena, pero el viento la recuerda. (DEF +5, PV +15)',
  },
  'acc.miner_lamp': {
    id: 'acc.miner_lamp',
    slot: 'accessory',
    name: 'Candil del minero',
    tier: 4,
    def: 2,
    hpBonus: 20,
    mag: 3,
    spd: 0,
    price: 110,
    icon: 'assets/icons/acc_miner_lamp.png',
    popupCategory: 'Tesoro · Reliquia',
    description: 'Un farol que no alumbra: escucha. Vibra cerca del cuarzo dormido. (DEF +2, PV +20, MAG +3)',
  },
};

export function getArmorSpriteSheet(armorId: ArmorId): string {
  return EQUIPMENT[armorId]?.spriteSheet ?? 'assets/sprites/sela_walk.png';
}

export const ITEMS: Record<string, ItemDef> = {
  potion_minor: {
    id: 'potion_minor',
    name: 'Poción menor',
    category: 'consumable',
    tier: 1,
    lootRarity: 'COMMON',
    icon: 'assets/icons/item_potion_minor.png',
    description: 'Restaura 40 PV. Utilizable en campo y batalla.',
    price: 25,
    baseValue: 25,
    sellPrice: 6,
  },
  potion_major: {
    id: 'potion_major',
    name: 'Poción mayor',
    category: 'consumable',
    tier: 2,
    lootRarity: 'UNCOMMON',
    icon: 'assets/icons/item_potion_major.png',
    description: 'Restaura 120 PV. Utilizable en campo y batalla.',
    price: 65,
    baseValue: 65,
    sellPrice: 16,
  },
  antidote: {
    id: 'antidote',
    name: 'Sal de Purga / Antídoto',
    category: 'consumable',
    tier: 1,
    lootRarity: 'UNCOMMON',
    icon: 'assets/icons/item_antidote.png',
    description: 'Cura al instante los estados de Quemadura, Frío y Congelado.',
    price: 20,
    baseValue: 20,
    sellPrice: 5,
  },
  crystal_splinter: {
    id: 'crystal_splinter',
    name: 'Astilla de cristal',
    category: 'consumable',
    tier: 2,
    lootRarity: 'RARE',
    icon: 'assets/icons/item_crystal_splinter.png',
    description: 'Otorga +1.0 de barra ATB al instante y limpia el estado Marcado. Solo utilizable en batalla.',
    price: 45,
    baseValue: 45,
    sellPrice: 11,
    battleOnly: true,
  },
  resurrection_ember: {
    id: 'resurrection_ember',
    name: 'Ascua de resurrección',
    category: 'consumable',
    tier: 3,
    lootRarity: 'EPIC',
    icon: 'assets/icons/item_resurrection_ember.png',
    description: 'Reanima al caer en combate con el 30 % de los PV máximos. Exclusivo de batalla.',
    price: 110,
    baseValue: 110,
    sellPrice: 27,
    battleOnly: true,
  },
  quartz_dust: {
    id: 'quartz_dust',
    name: 'Polvo de cuarzo',
    category: 'material',
    tier: 1,
    lootRarity: 'COMMON',
    icon: 'assets/icons/item_quartz_dust.png',
    description: 'Material base mineral que brilla al rozarlo. Utilizado en recetas de forja o vendido al 90 % de su valor en tiendas.',
    price: 0,
    baseValue: 15,
    sellPrice: 13,
  },
  cracked_bolt: {
    id: 'cracked_bolt',
    name: 'Perno agrietado',
    category: 'material',
    tier: 1,
    lootRarity: 'UNCOMMON',
    icon: 'assets/icons/item_cracked_bolt.png',
    description: 'Pieza de cerradura eclesiástica corroída por el cristal. Catalizador de Tier 1 o vendido al 90 % de su valor en tiendas.',
    price: 0,
    baseValue: 34,
    sellPrice: 30,
  },
  elemental_catalyst: {
    id: 'elemental_catalyst',
    name: 'Catalizador Elemental',
    category: 'material',
    tier: 2,
    lootRarity: 'RARE',
    icon: 'assets/icons/item_crystal_splinter.png',
    description: 'Esencia mineral condensada de hostigadores y élites. Requerido para forjas de Tier 2 a 5 o vendido al 90 % de su valor.',
    price: 0,
    baseValue: 105,
    sellPrice: 94,
  },
  vein_core: {
    id: 'vein_core',
    name: 'Núcleo de Veta',
    category: 'material',
    tier: 3,
    lootRarity: 'EPIC',
    icon: 'assets/icons/item_crystal_shard_main.png',
    description: 'Esquirla densa de veta profunda caída de élites y custodios. Esencial para forjas de Tier 3 a 5 o vendido al 90 % de su valor.',
    price: 0,
    baseValue: 310,
    sellPrice: 279,
  },
  quartz_key: {
    id: 'quartz_key',
    name: 'Llave de cuarzo',
    category: 'key',
    tier: 3,
    lootRarity: 'LEGENDARY',
    popupCategory: 'Objeto Clave',
    icon: 'assets/icons/item_quartz_key.png',
    description: 'Llave labrada en la veta del Centinela. Abre el descenso hacia la Sima y el paso a Alto Sello.',
    nextAction:
      'Has obtenido [[gold:la Llave de cuarzo]]; ahora puedes viajar hacia [[gold:Vega de Cuarzo]] y abrir el descenso a [[gold:La Sima de Cuarzo]] por el portal oeste para enfrentar a [[gold:Maren, Nodriza de la Sima]].',
    nextActionQuestType: 'main',
    price: 0,
    sellPrice: 0,
    unsellable: true,
  },
  crystal_shard_main: {
    id: 'crystal_shard_main',
    name: 'Esquirla del Sello',
    category: 'key',
    popupCategory: 'Objeto Clave',
    icon: 'assets/icons/item_crystal_shard_main.png',
    description:
      'Reliquia arrancada del corazón de la Sima. No puede venderse ni consumirse; late al ritmo de tu palma izquierda.',
    nextAction:
      'Ahora asciende desde [[gold:Vega de Cuarzo]] hacia [[gold:Alto Sello]] por el portal norte, derrota a [[gold:El Rey Ciego]] y presenta [[gold:la Esquirla del Sello]] ante el [[gold:Altar del Cristal Madre]].',
    nextActionQuestType: 'main',
    price: 0,
    sellPrice: 0,
    unsellable: true,
  },
  seal_pass: {
    id: 'seal_pass',
    name: 'Salvoconducto del Sello',
    category: 'key',
    popupCategory: 'Objeto Clave',
    icon: 'assets/icons/item_seal_pass.png',
    description:
      'Pergamino sellado en cera carmesí por el Recaudador del Peaje. Acredita tu inscripción en el Libro del Sello y te otorga trato preferente en la sede de la Iglesia.',
    nextAction:
      'Has obtenido [[blue:el Salvoconducto del Sello]]; presenta tu registro ante el [[gold:Clérigo de Alto Sello]] para recibir descuento en el [[gold:Almacén de Alto Sello]] y reclamar tu herencia en el [[gold:Altar del Cristal Madre]].',
    nextActionQuestType: 'side',
    price: 0,
    sellPrice: 0,
    unsellable: true,
  },
  blind_king_crown: {
    id: 'blind_king_crown',
    name: 'Corona del Rey Ciego',
    category: 'key',
    popupCategory: 'Objeto Clave',
    icon: 'assets/icons/armor_eternal_regalia.png',
    description:
      'Diadema de oro viejo y cuarzo puro arrebatada al Tercer Custodio. Su peso sella el derecho de la Cuarta ante el Cristal Madre.',
    nextAction:
      'Has obtenido [[gold:la Corona del Rey Ciego]]; acércate al [[gold:Altar del Cristal Madre]] en [[gold:Alto Sello]] para decidir el destino del Juramento.',
    nextActionQuestType: 'main',
    price: 0,
    sellPrice: 0,
    unsellable: true,
  },
};

const ELEMENT_LABELS: Record<ElementType, string> = {
  physical: 'Físico',
  fire: 'Fuego',
  frost: 'Escarcha',
  lightning: 'Rayo',
  night: 'Noche',
  crystal: 'Cristal',
};

export function buildItemAcquisitionPayload(itemId: string): AcquisitionPopupPayload | null {
  const item = ITEMS[itemId];
  if (!item) return null;
  const isKey = item.category === 'key';
  return {
    id: item.id,
    name: item.name,
    categoryLabel: item.popupCategory ?? (isKey ? 'Objeto Clave' : 'Tesoro'),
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
  const isLegendary = w.rarity === 'legendary';
  const statParts = [`ATK +${w.atk}`];
  if (w.mag > 0) statParts.push(`MAG +${w.mag}`);
  if (w.spd > 0) statParts.push(`VEL +${w.spd}`);
  statParts.push(ELEMENT_LABELS[w.element]);
  return {
    id: w.id,
    name: w.name,
    categoryLabel: isLegendary ? 'Arma Legendaria' : 'Arma',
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
  return {
    id: eq.id,
    name: eq.name,
    categoryLabel: eq.popupCategory ?? (eq.slot === 'armor' ? 'Armadura' : 'Tesoro · Reliquia'),
    kind: 'relic',
    icon: eq.icon,
    description: eq.description,
    statsText: statParts.length > 0 ? statParts.join(' · ') : undefined,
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

export const SHOPS: Record<'shop_vado' | 'shop_alto_sello', ShopStock> = {
  shop_vado: {
    id: 'shop_vado',
    name: 'Puesto de Vado Ceniza',
    greeting:
      '«Lo poco que nos deja la Iglesia tras el diezmo. Si traes polvo de cuarzo, te lo compro sin preguntar.»',
    weapons: ['weapon.vado_blade', 'weapon.quartz_dagger'],
    items: ['potion_minor', 'antidote', 'crystal_splinter', 'resurrection_ember'],
    equipment: ['armor.ash_vest', 'acc.swift_boots'],
  },
  shop_alto_sello: {
    id: 'shop_alto_sello',
    name: 'Almacén de Alto Sello',
    greeting: '«Provisiones tasadas por el Libro del Sello. Aquí todo tiene precio y registro.»',
    weapons: ['weapon.vado_blade', 'weapon.quartz_dagger'],
    items: ['potion_minor', 'potion_major', 'antidote', 'crystal_splinter', 'resurrection_ember'],
    equipment: ['armor.ash_vest', 'acc.ember_ring', 'acc.swift_boots'],
  },
};
