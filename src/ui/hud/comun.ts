import { t as _t } from '../../i18n/index';
import type { EstiloMundo } from '../../data/estilos';
import type { ArmorId, AccessoryId, ElementType, EndingId, ItemRarity, MenuTabId, PostFxLevel, SpellId, StatusInstance, WeaponId, WeatherType, ZoneId } from '../../types';

/** Tipos y listas que comparten las piezas de la interfaz */

export interface EnvHudInfo {
  timeText: string;
  phaseLabel: string;
  weatherLabel: string;
  isNight: boolean;
  weather: WeatherType;
}

export interface BossHudInfo {
  /** color de la barra mientras el custodio recupera vida entre fases */
  recarga?: number;
  kind?: string;
  debilidadesVistas?: ElementType[];
  name: string;
  custodianTitle: string;
  phase: 1 | 2 | 3;
  phaseName: string;
  weaknessLabel: string;
  hp: number;
  maxHp: number;
  staggerPct: number;
  staggered: boolean;
  statuses: StatusInstance[];
  overloadTimer: number;
  maxOverloadTime: number;
}

export interface HudCallbacks {
  onStartNew: () => void;
  onContinue: () => void;
  onOpenTitleOptions: () => void;
  onAttack: () => void;
  onChargedAttack: () => void;
  onDodge: () => void;
  onBlock: () => void;
  onCastSpell: (slotIndex: number) => void;
  onUseQuickItem: (slotIndex: number) => void;
  onCambiaEquipo: () => void;
  onTutorialArmas: () => void;
  onBossRush: () => void;
  onSaleRush: () => void;
  onEligeEquipo: (i: number) => void;
  onInteractClick: () => void;
  onOpenMenu: (tab?: MenuTabId) => void;
  onCloseMenu: () => void;
  onToggleMute: () => boolean;
  isMuted: () => boolean;
  onUiSfx: (kind: 'move' | 'confirm' | 'cancel') => void;
  onUiPopupChime?: () => void;
  onMusicVolumeChange: (percent: number) => void;
  onVoiceVolumeChange: (percent: number) => void;
  onUiSfxEnabledChange: (enabled: boolean) => void;
  onUiSfxVolumeChange: (percent: number) => void;
  onSfxVolumeChange: (percent: number) => void;
  onPreviewVoice?: () => void;
  onPreviewSfx?: () => void;
  onResetAudioMix?: () => void;
  onAcquisitionPopupStateChange?: (open: boolean) => void;
  /** «Equipar» en el aviso de objeto: abre el menu de equipo con la pieza señalada, sin ponerla */
  onEquiparDesdeAviso?: (id: string) => void;
  onFontScaleChange: (percent: number) => void;
  onCameraDistanceChange: (percent: number) => void;
  onDofIntensityChange: (percent: number) => void;
  onFilmGrainChange: (level: PostFxLevel) => void;
  onChromaticAberrationChange: (level: PostFxLevel) => void;
  onWorldStyleChange: (estilo: EstiloMundo) => void;
  onIdiomaChange: (idioma: 'es' | 'en') => void;
  onTimeScaleChange: (scale: number) => void;
  onInputBindingsSaved: () => void;
  onDialogueChoice: (choiceIndex: number) => void;
  onCloseDialogue: () => void;
  onDialogueTick?: () => void;
  onUseItem: (itemId: string) => void;
  onAssignQuickItem: (itemId: string, slotIndex: number) => void;
  onEquipWeapon: (weaponId: WeaponId) => void;
  onPonArma: (weaponId: WeaponId, hueco: number) => void;
  onEquipGear: (id: ArmorId | AccessoryId) => void;
  onAssignSpell: (spellId: SpellId, slotIndex: number) => void;
  onCraftRecipe: (recipeId: string) => void;
  onPrioritizeQuest: (questId: string) => void;
  onFastTravel: (zone: ZoneId, spawnX?: number, spawnZ?: number, poiTitle?: string) => void;
  onBuyItem: (shopId: 'shop_vado' | 'shop_alto_sello', itemId: string, kind: 'item' | 'equip' | 'weapon' | 'recipe') => void;
  onSellItem: (itemId: string, kind?: 'item' | 'equip') => void;
  onCloseShop: () => void;
  onRestartFromEnding: () => void;
  onReturnToTitleFromEnding?: () => void;
  onReplayEndingVoice: (endingId: EndingId) => void;
  getComputedStats: () => { atk: number; mag: number; def: number; spd: number };
}

export const MENU_TAB_ORDER: MenuTabId[] = [
  'map',
  'journal',
  'inventory',
  'attributes',
  'equipment',
  'skills',
  'craft',
  'system',
];

export const MENU_TAB_TITLES: Record<MenuTabId, string> = {
  get map() { return _t('hud.mapa_de_vado'); },
  get journal() { return _t('hud.bitacora'); },
  get inventory() { return _t('hud.objetos'); },
  get attributes() { return _t('hud.atributos'); },
  get equipment() { return _t('hud.equipo_y_filos'); },
  get skills() { return _t('hud.habilidades'); },
  get craft() { return _t('hud.forja_de_cuarzo'); },
  get system() { return _t('hud.sistema'); },
};

export type EquipSubCat = 'weapons' | 'armor' | 'accessory';
export type InvSubCat = 'all' | 'consumable' | 'material' | 'key';
export type JournalSubCat = 'pending' | 'completed' | 'all';
export type SortMode = 'default' | 'name' | 'power';

export interface ListEntry {
  id: string;
  name: string;
  sub: string;
  badge?: string;
  badgeGold?: boolean;
  badgeClass?: string;
  cardClass?: string;
  icon?: string;
  sortValue?: number;
  /** pinta el nombre y la casilla con su color */
  rareza?: ItemRarity;
  /** zona de la mision, para ensenar su vista en la Bitacora */
  targetZone?: ZoneId;
  renderInspector: () => string;
  primaryLabel?: string;
  primaryDisabled?: boolean;
  onPrimary?: () => void;
  onLeft?: () => void;
  onRight?: () => void;
  onTriangle?: () => void;
  triangleLabel?: string;
}
