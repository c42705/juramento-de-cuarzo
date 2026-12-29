export type ScreenMode = 'title' | 'playing' | 'dialogue' | 'menu' | 'shop' | 'ending' | 'gameover';

export type MenuTabId =
  | 'map'
  | 'journal'
  | 'inventory'
  | 'attributes'
  | 'equipment'
  | 'skills'
  | 'craft'
  | 'system';

export type ZoneId =
  | 'vado_ceniza'
  | 'prados_ceniza'
  | 'vega_cuarzo'
  | 'sendero_molino'
  | 'sima_cuarzo'
  | 'alto_sello'
  | 'cripta_ceniza'
  | 'capilla_escarcha'
  | 'claustro_juicio'
  | 'minas_cuarzo'
  | 'cumbres_heladas'
  | 'bosque_petrificado'
  | 'marisma_sal'
  | 'balsa_hundida'
  | 'camara_horno'
  | 'abside_coro'
  | 'altar_helado'
  | 'raiz_padre'
  | 'veta_madre'
  | 'campanario_viento';

export type GateId =
  | 'gate.quartz_mines'
  | 'gate.petrified_forest'
  | 'gate.ash_crypt'
  | 'gate.frost_chapel'
  | 'gate.judgment_cloister'
  | 'gate.sima_descent'
  | 'gate.alto_sello_ascent'
  | 'gate.sala_balsa'
  | 'gate.sala_horno'
  | 'gate.sala_abside'
  | 'gate.raiz_padre'
  | 'gate.veta_madre'
  | 'gate.campanario_viento'
  | 'gate.sala_raiz'
  | 'gate.sala_veta'
  | 'gate.sala_campanario';

export type StatusType = 'burn' | 'chill' | 'frozen' | 'haste' | 'marked' | 'stagger' | 'brine' | 'petrify' | 'silence' | 'bleed';

export type ElementType = 'physical' | 'fire' | 'frost' | 'lightning' | 'night' | 'crystal';

export type WeaponId =
  | 'weapon.cracked_sword'
  | 'weapon.vado_blade'
  | 'weapon.quartz_dagger'
  | 'weapon.salt_saber'
  | 'weapon.ash_greatsword'
  | 'weapon.quartz_estoc'
  | 'weapon.gray_resin_blade'
  | 'weapon.deep_vein_saber'
  | 'weapon.high_watch_blade'
  | 'weapon.sun_edge'
  | 'weapon.frost_fang'
  | 'weapon.night_verdict';

export type ArmorId =
  | 'armor.marked_rags'
  | 'armor.worn_coat'
  | 'armor.ash_vest'
  | 'armor.sentinel_cuirass'
  | 'armor.cloister_brigandine'
  | 'armor.frost_mantle'
  | 'armor.gallery_plates'
  | 'armor.bell_mail'
  | 'armor.eternal_regalia';
export type AccessoryId =
  | 'acc.none'
  | 'acc.ember_ring'
  | 'acc.swift_boots'
  | 'acc.miner_lamp'
  | 'acc.summit_bell'
  | 'acc.amber_heart'
  | 'acc.salt_shell'
  | 'acc.dull_amber_seal'
  | 'acc.geode_lens'
  | 'acc.silence_clapper'
  | 'acc.ascenso';

export type SpellId =
  | 'ember'
  | 'frost_ring'
  | 'mend'
  | 'storm_lash'
  | 'night_veil'
  | 'inferno_wave'
  | 'ice_wall'
  | 'shock_burst'
  | 'crystal_judgment'
  | 'abyssal_eclipse'
  | 'guard_break'
  | 'whirl';

export type MillTollChoice = 'unresolved' | 'paid' | 'refused';

/** Los tres primeros guardan los fragmentos de la barrera de Vega; los tres ultimos, las llaves de la puerta de Alto Sello */
export type SubjefeClave = 'garza' | 'mastin' | 'confesor' | 'viejo' | 'perforador' | 'juez';
export type EndingId = 'ending_shatter' | 'ending_seal' | 'ending_ash';

export type WeatherType = 'despejado' | 'ceniza' | 'lluvia' | 'tormenta';

/** 0 = No, 1 = Suave, 2 = Medio, 3 = Fuerte */
export type PostFxLevel = 0 | 1 | 2 | 3;

export interface UserSettings {
  idioma: 'es' | 'en';
  worldStyle: import('./data/estilos').EstiloMundo;
  fontScale: number; // Percentage 50..400
  cameraDistance: number; // Percentage 65..150 (100 = default 45° diorama distance)
  dofIntensity: number; // Percentage 0..200 (120 = cinematic HD-2D tilt-shift DOF)
  filmGrain: PostFxLevel;
  chromaticAberration: PostFxLevel;
  timeScale: number; // 0.5 | 1 | 2 | 4 (1x = 5 real minutes per full 24h in-game day)
  musicVolume: number; // Percentage 0..100 for BGM / music channel
  voiceVolume: number; // Percentage 0..100 for voices & dialogue channel
  uiSfxEnabled: boolean; // Toggle for menu/UI navigation, confirm, cancel sounds
  uiSfxVolume: number; // Percentage 0..100 for UI sounds channel
  sfxVolume: number; // Percentage 0..100 for combat, weather & world SFX channel
  inputBindings?: Record<string, string>; // Persisted PlayStation button remapping
}

export type AcquisitionKind = 'key' | 'legendary_weapon' | 'weapon' | 'relic';

/** Rareza estandar. Nombre y color de cada una: RAREZAS en systems/lootTable.ts */
export type ItemRarity = 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';

export interface AcquisitionPopupPayload {
  id: string;
  name: string;
  rarity: ItemRarity;
  /** nivel de objeto; solo equipo */
  nivel?: number;
  categoryLabel: string;
  kind: AcquisitionKind;
  icon: string;
  description: string;
  statsText?: string;
  passiveText?: string;
  nextAction?: string;
  nextActionQuestType?: 'main' | 'side';
}

export interface StatusInstance {
  type: StatusType;
  remaining: number;
  tickTimer?: number;
  /** cargas de Petrificacion (1..3) */
  charges?: number;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  tier: 1 | 2 | 3 | 4 | 5;
  atk: number;
  mag: number;
  spd: number;
  price?: number;
  icon: string;
  description: string;
  passive: string;
  element: ElementType;
  color: string;
  rarity: ItemRarity;
  nextAction?: string;
  nextActionQuestType?: 'main' | 'side';
}

export interface EquipmentDef {
  id: ArmorId | AccessoryId;
  slot: 'armor' | 'accessory';
  name: string;
  tier: 1 | 2 | 3 | 4 | 5;
  rarity: ItemRarity;
  def: number;
  hpBonus: number;
  mag: number;
  spd: number;
  price: number;
  sellValue?: number;
  icon: string;
  spriteSheet?: string;
  description: string;
  popupCategory?: string;
  nextAction?: string;
  nextActionQuestType?: 'main' | 'side';
}

export interface ItemDef {
  id: string;
  name: string;
  category: 'consumable' | 'material' | 'key';
  tier?: 1 | 2 | 3 | 4 | 5;
  rarity: ItemRarity;
  icon: string;
  description: string;
  price: number;
  baseValue?: number;
  sellPrice: number;
  battleOnly?: boolean;
  unsellable?: boolean;
  popupCategory?: string;
  nextAction?: string;
  nextActionQuestType?: 'main' | 'side';
}

export interface SpellDef {
  id: SpellId;
  name: string;
  internalName: string;
  tier: 1 | 2 | 3 | 4 | 5;
  baseAtbCost: number;
  atbCost: number;
  element: ElementType;
  power: number;
  weightMag: number;
  weightAtk: number;
  minMagReq: number;
  minAtkReq: number;
  range: number;
  radius: number;
  deliveryType: 'projectile' | 'ring' | 'cone' | 'line' | 'chain' | 'room' | 'self';
  chainTargets?: number;
  ignoresDefRatio?: number;
  grantsDefBonus?: number;
  appliesStatus?: StatusType;
  secondaryStatus?: StatusType;
  description: string;
  color: string;
}

export interface DialogueChoice {
  label: string;
  nextNode?: string;
  condition?: (state: PersistentProgress) => boolean;
}

export type DialogueExpression =
  | 'solemne'
  | 'serio'
  | 'cauteloso'
  | 'inquieto'
  | 'severo'
  | 'reverente';

export type DialogueSide = 'left' | 'right';

export interface DialogueLine {
  speaker: string;
  side: DialogueSide;
  portrait?: string;
  expression?: DialogueExpression;
  text: string;
}

export interface DialogueNode {
  id: string;
  speaker: string;
  side?: DialogueSide;
  portrait?: string;
  npcPortrait?: string;
  expression?: DialogueExpression;
  text: string;
  lines?: DialogueLine[];
  choices: DialogueChoice[];
}

export interface PendingBossDrop {
  id: string;
  custodian: 'centinela' | 'maren' | 'rey_ciego' | 'world';
  zone: ZoneId;
  x: number;
  z: number;
  label: string;
  colorHex: number;
  iconPath?: string;
  itemIds?: string[];
  quantity?: number;
  weaponId?: WeaponId;
  armorId?: ArmorId;
  accessoryId?: AccessoryId;
}

export interface PersistentProgress {
  schemaVersion: number;
  zone: ZoneId;
  playerX: number;
  playerZ: number;
  hp: number;
  maxHp: number;
  atb: number;
  coins: number;
  score: number;
  level: number;
  /** Escala de niveles del guardado: 99 = la de hoy; sin ella, la antigua de 30 */
  escala: 99;
  xp: number;
  equippedWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  equippedArmor: ArmorId;
  equippedAccessory: AccessoryId;
  ownedEquipment: Array<ArmorId | AccessoryId>;
  equippedSpells: (SpellId | null)[];
  /** cada equipo con su arma, sus habilidades y su carga; los campos sueltos de arriba son los del activo */
  equipos: Array<{ arma: WeaponId; habilidades: (SpellId | null)[]; atb: number }>;
  /** orden de botones que recuerda cada arma */
  ordenHechizos: Partial<Record<WeaponId, (SpellId | null)[]>>;
  equipoActivo: number;
  quickItems: string[];
  inventory: Record<string, number>;
  /** recetas aprendidas (ids de CRAFT_RECIPES) */
  discoveredRecipes: string[];
  wellOpened: boolean;
  /** Forzó el Pozo sin la llave: cierra para siempre el Final I */
  pozoForzado: boolean;
  millToll: MillTollChoice;
  bossesDefeated: {
    centinela: boolean;
    maren: boolean;
    rey_ciego: boolean;
  };
  /** fragmentos del sello que guardan los subjefes del primer tramo */
  fragmentos: { garza: boolean; mastin: boolean; confesor: boolean };
  subjefesVencidos: Record<SubjefeClave, boolean>;
  /** la barrera de Vega ya se abrio con los tres fragmentos */
  barreraVegaAbierta: boolean;
  /** el Centinela salio enfurecido por forzar el Pozo */
  centinelaEnfurecido: boolean;
  pendingBossDrops: PendingBossDrop[];
  journalNotes: string[];
  prioritizedQuestId: string | null;
  activeMainQuestId: string | null;
  activeSideQuestId: string | null;
  worldTimeHours: number; // 0..24 internal clock
  /** horas del mundo jugadas en total, y en cual cayo por ultima vez cada subjefe */
  horasMundo: number;
  subjefeCayo: Record<SubjefeClave, number>;
  discoveredRooms: ZoneId[];
  /** Zonas cuyo emblema ya salio en grande */
  zonasPresentadas: ZoneId[];
  /** ya supero el tutorial de las dos armas */
  tutorialArmas: boolean;
  unlockedFastTravelPois: string[];
  endingReached: EndingId | null;
  /** llaves, puertas, cofres y cristales ya resueltos: 'zona:pieza' */
  mazmorras: string[];
  /** lo que la historia recuerda (efecto 'marca' de contenido/) */
  marcas: string[];
  /** misiones de objetivos en marcha: por cual va y cuanto lleva */
  misionPasos: Record<string, { paso: number; cuenta: number }>;
  /** misiones terminadas y ya premiadas */
  misionesHechas: string[];
  /** Elementos de debilidad descubiertos por enemigo */
  debilidadesVistas?: Record<string, ElementType[]>;
  /** Custodios y subjefes ya vistos en escena */
  jefesVistos?: string[];
  /** Premio permanente del Rey Ciego: esquiva perfecta mejorada y 5.º segmento ATB */
  ojosAbiertos?: boolean;
  /** Bandera idempotente: ya recibio el salto unico de niveles de Ojos Abiertos */
  ojosAbiertosNiveles?: boolean;
}

export interface GameHandle {
  /** sin argumento dice el estilo del mundo; con argumento lo cambia */
  estiloMundo(id?: import('./data/estilos').EstiloMundo): import('./data/estilos').EstiloMundo | Promise<void>;
  state: {
    screen: ScreenMode;
    score: number;
    nivel: number;
    xp: number;
    lives: number;
    zone: ZoneId;
    hp: number;
    maxHp: number;
    atb: number;
    coins: number;
    millToll: MillTollChoice;
    bossesDefeated: number;
    prioritizedQuestId: string | null;
    activeMainQuestId: string | null;
    activeSideQuestId: string | null;
    activeBoss: { name: string; nivel: number; hp: number; maxHp: number; atk: number; phase: number; weakness: string } | null;
    enemy: { name: string; kind: string; nivel: number; hp: number; maxHp: number; atk: number } | null;
    player: { x: number; y: number; z: number };
    stormActive: boolean;
    weather: WeatherType;
    worldTimeHours: number;
    timePhase: string;
    timeScale: number;
    fontScale: number;
    cameraDistance: number;
    dofIntensity: number;
    filmGrain: PostFxLevel;
    chromaticAberration: PostFxLevel;
    audioMuted: boolean;
    musicVolume: number;
    voiceVolume: number;
    uiSfxEnabled: boolean;
    uiSfxVolume: number;
    sfxVolume: number;
    acquisitionPopupOpen: boolean;
    elementalAdvantageTimer: number;
    perfectDodgeSlowMo: number;
    discoveredRooms: ZoneId[];
    unlockedFastTravelPois: string[];
    inputBindings: Record<string, string>;
    menuRepeatDelayMs: number;
    calidad: number;
    attackReady: boolean;
    cadena: string;
    shieldActiveTimer: number;
    shieldCooldownTimer: number;
    shieldPoise: number;
    comboHits: number;
    comboBonusPct: number;
    difficultyScale: number;
    equipmentIP: number;
    maxAtb: number;
    npcPatrullan: boolean;
  };
  /** Sin argumento consulta el interruptor; con booleano activa o desactiva la patrulla de NPC */
  npcPatrullan(activo?: boolean): boolean;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  restoreHealth(): void;
  nivel(n: number): void;
  debugBoss(fase: number, accion?: string): unknown;
  equipa(weapon: WeaponId, armor?: ArmorId): void;
  combate(zone: ZoneId, x: number, z: number): void;
  danoJefe(frac: number): void;
  cargaAtb(): void;
  readonly interno: unknown;
  altar: { frio: number; llama: number; encendidos: number; oleada: number; resuelto: boolean };
  monedas(n: number): void;
  /** pruebas del Boss Rush */
  rush: { recuerda(): Promise<void>; comprueba(): Promise<void> };
  teleport(zone: ZoneId, x?: number, z?: number): void;
  setFontScale(percent: number): void;
  setCameraDistance(percent: number): void;
  setDofIntensity(percent: number): void;
  setFilmGrain(level: number): void;
  setChromaticAberration(level: number): void;
  setTimeScale(scale: number): void;
  setWorldTime(hours: number): void;
  setMusicVolume(percent: number): void;
  setVoiceVolume(percent: number): void;
  setUiSfxEnabled(enabled: boolean): void;
  setUiSfxVolume(percent: number): void;
  setSfxVolume(percent: number): void;
  getAudioMix(): { muted: boolean; music: number; voices: number; ui: number; uiEnabled: boolean; sfx: number };
  previewAcquisitionPopup(id: string): void;
  openMenuTab(tab: MenuTabId): void;
  openMap(): void;
  openShop(shopId: 'shop_vado' | 'shop_alto_sello'): void;
  craftRecipe(recipeId: string): boolean;
  prioritizeQuest(questId: string): void;
  previewEnding(endingId: EndingId): void;
  previewStatus(target: 'player' | 'boss' | 'enemy', status: StatusType, duration?: number): void;
  previewPerfectDodge(): void;
  previewDialogue(nodeId: string): void;
  getGlyphForAction(actionName: string): string;
  getActionForButton(buttonId: string): string | null;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
