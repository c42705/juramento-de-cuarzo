import { ESTILO_INICIAL, ESTILOS, type EstiloMundo } from '../data/estilos';
import { EQUIPMENT, getArmorSpriteSheet, ITEMS, SHOPS, WEAPONS } from '../data/items';
import { DIALOGUES, ENDINGS, ZONE_META } from '../data/narrative';
import {
  formatRichText,
  getActiveMainQuest,
  getActiveQuests,
  getActiveSideQuest,
  getCompletedQuests,
  getTrackedQuests,
} from '../data/quests';
import { canCraftRecipe, CRAFT_RECIPES, type CraftRecipeDef } from '../data/recipes';
import { ALL_SPELL_IDS, SPELLS } from '../data/spells';
import { statusDisplayName } from '../systems/combat';
import { getBuyPrice, getEquipmentSellPrice, getItemSellPrice } from '../systems/economy';
import {
  calculateAbilityEffect,
  calculateEquipmentIP,
  ELEMENT_LABELS_ES,
  getTierMultiplier,
  ProgressionTier,
  TIER_COLORS,
  TIER_SHORT_LABELS,
} from '../systems/progression';
import { CoinDisplay } from './coinDisplay';
import {
  clampCameraDistance,
  clampDofIntensity,
  clampFontScale,
  clampMusicVolume,
  clampSfxVolume,
  clampTimeScale,
  clampUiSfxVolume,
  clampVoiceVolume,
} from '../systems/storage';
import type {
  AcquisitionPopupPayload,
  ArmorId,
  AccessoryId,
  DialogueLine,
  DialogueSide,
  EndingId,
  MenuTabId,
  PersistentProgress,
  SpellId,
  StatusInstance,
  StatusType,
  WeaponId,
  WeatherType,
  ZoneId,
} from '../types';
import { envPhaseIcon, envWeatherIcon, psGlyph, statusIcon, uiIcon, type StatusIconType } from './glyphs';
import {
  inputProfile,
  type PsButtonId,
} from '../systems/inputProfile';
import { isDoorLocked, MAP_ROOMS, type FogState } from '../world/mapData';
import { Map25DView, type MapSelectionState } from './map25d';
import { ControllerDiagramWidget } from './controllerDiagram';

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
  onFontScaleChange: (percent: number) => void;
  onCameraDistanceChange: (percent: number) => void;
  onDofIntensityChange: (percent: number) => void;
  onWorldStyleChange: (estilo: EstiloMundo) => void;
  onTimeScaleChange: (scale: number) => void;
  onInputBindingsSaved: () => void;
  onDialogueChoice: (choiceIndex: number) => void;
  onCloseDialogue: () => void;
  onDialogueTick?: () => void;
  onUseItem: (itemId: string) => void;
  onAssignQuickItem: (itemId: string, slotIndex: number) => void;
  onEquipWeapon: (weaponId: WeaponId) => void;
  onEquipGear: (id: ArmorId | AccessoryId) => void;
  onAssignSpell: (spellId: SpellId, slotIndex: number) => void;
  onCraftRecipe: (recipeId: string) => void;
  onPrioritizeQuest: (questId: string) => void;
  onFastTravel: (zone: ZoneId, spawnX?: number, spawnZ?: number, poiTitle?: string) => void;
  onBuyItem: (shopId: 'shop_vado' | 'shop_alto_sello', itemId: string, kind: 'item' | 'equip' | 'weapon') => void;
  onSellItem: (itemId: string, kind?: 'item' | 'equip') => void;
  onCloseShop: () => void;
  onRestartFromEnding: () => void;
  onReturnToTitleFromEnding?: () => void;
  onReplayEndingVoice: (endingId: EndingId) => void;
  getComputedStats: () => { atk: number; mag: number; def: number; spd: number };
}

const MENU_TAB_ORDER: MenuTabId[] = [
  'map',
  'journal',
  'inventory',
  'attributes',
  'equipment',
  'skills',
  'craft',
  'system',
];

const MENU_TAB_TITLES: Record<MenuTabId, string> = {
  map: 'Mapa de Vado',
  journal: 'Bitácora',
  inventory: 'Objetos',
  attributes: 'Atributos',
  equipment: 'Equipo y Filos',
  skills: 'Habilidades',
  craft: 'Forja de Cuarzo',
  system: 'Sistema',
};

type EquipSubCat = 'weapons' | 'armor' | 'accessory';
type InvSubCat = 'all' | 'consumable' | 'material' | 'key';
type JournalSubCat = 'pending' | 'completed' | 'all';
type SortMode = 'default' | 'name' | 'power';

interface ListEntry {
  id: string;
  name: string;
  sub: string;
  badge?: string;
  badgeGold?: boolean;
  badgeClass?: string;
  cardClass?: string;
  icon?: string;
  sortValue?: number;
  renderInspector: () => string;
  primaryLabel?: string;
  primaryDisabled?: boolean;
  onPrimary?: () => void;
  onLeft?: () => void;
  onRight?: () => void;
  onTriangle?: () => void;
  triangleLabel?: string;
}

export class GameHUD {
  private titleEl = document.getElementById('title-screen')!;
  private titleLayerSky = document.getElementById('title-layer-sky');
  private titleLayerVado = document.getElementById('title-layer-vado');
  private titleLayerMid = document.getElementById('title-layer-mid');
  private titleLayerSela = document.getElementById('title-layer-sela');
  private titleParallaxTime = 0;
  private titlePointerTargetX = 0;
  private titlePointerTargetY = 0;
  private titlePointerSmoothX = 0;
  private titlePointerSmoothY = 0;
  private btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  private btnContinue = document.getElementById('btn-continue') as HTMLButtonElement;
  private btnTitleOptions = document.getElementById('btn-title-options') as HTMLButtonElement;
  private titleFooterPrompts = document.getElementById('title-footer-prompts')!;

  private hudEl = document.getElementById('hud')!;
  private playerHudEl = document.getElementById('player-hud')!;
  private hpFrameEl = document.getElementById('hud-hp-frame')!;
  private hpLagEl = document.getElementById('hud-hp-lag')!;
  private hpFillEl = document.getElementById('hud-hp-fill')!;
  private hpNumEl = document.getElementById('hud-hp-num')!;
  private atbSkillsHudEl = document.getElementById('atb-skills-hud')!;
  private atbSegs = [
    document.getElementById('atb-seg-0')!,
    document.getElementById('atb-seg-1')!,
    document.getElementById('atb-seg-2')!,
  ];
  private atbFills = [
    document.getElementById('atb-fill-0')!,
    document.getElementById('atb-fill-1')!,
    document.getElementById('atb-fill-2')!,
  ];
  private statusesEl = document.getElementById('hud-statuses')!;
  private envPillEl = document.getElementById('hud-env-pill')!;
  private lastStatusKey = '';
  private lastBossStatusKey = '';
  private lastEnvKey = '';

  // Quest Tracker
  private questTrackerEl = document.getElementById('quest-tracker')!;
  private lastQuestKey = '';

  // Boss Health & Posture Bar
  private bossHudEl = document.getElementById('boss-hud')!;
  private bossEmblemEl = document.getElementById('boss-emblem')!;
  private bossNameEl = document.getElementById('boss-hud-name')!;
  private bossPhaseEl = document.getElementById('boss-hud-phase')!;
  private bossWeakEl = document.getElementById('boss-hud-weak')!;
  private bossHpLagEl = document.getElementById('boss-hp-lag')!;
  private bossHpFillEl = document.getElementById('boss-hp-fill')!;
  private bossHpTextEl = document.getElementById('boss-hp-text')!;
  private bossStaggerFillEl = document.getElementById('boss-stagger-fill')!;
  private bossStatusesEl = document.getElementById('boss-hud-statuses')!;
  private bossTitleEl = document.getElementById('boss-hud-title')!;
  private bossOverloadFillEl = document.getElementById('boss-overload-fill')!;
  private bossOverloadSecEl = document.getElementById('boss-overload-sec')!;

  // Dynamic Battle Skill Stack
  private battleSpellsRow = document.getElementById('battle-spells-row')!;
  private lastBattleSpellsKey = '';

  private interactBtn = document.getElementById('interact-prompt') as HTMLButtonElement;
  private toastEl = document.getElementById('toast-banner')!;
  private toastTimer = 0;
  private perfectDodgeBannerEl = document.getElementById('perfect-dodge-banner')!;
  private perfectDodgeSubEl = document.getElementById('pd-banner-sub')!;
  private perfectDodgeBannerTimer = 0;

  // Dark Mineral Frosted-Glass Dialogue Layer
  private dlgLayer = document.getElementById('dialogue-layer')!;
  private dlgBackdrop = document.getElementById('dlg-dim-backdrop')!;
  private dlgPortraitLeft = document.getElementById('dlg-portrait-left')!;
  private dlgPortraitLeftImg = document.getElementById('dlg-portrait-left-img') as HTMLImageElement;
  private dlgPortraitRight = document.getElementById('dlg-portrait-right')!;
  private dlgPortraitRightImg = document.getElementById('dlg-portrait-right-img') as HTMLImageElement;
  private dlgNamePlate = document.getElementById('dlg-nameplate')!;
  private dlgExprBadge = document.getElementById('dlg-expr-badge')!;
  private dlgSpeaker = document.getElementById('dlg-speaker')!;
  private dlgMessageBox = document.getElementById('dlg-message-box')!;
  private dlgText = document.getElementById('dlg-text')!;
  private dlgChoices = document.getElementById('dlg-choices')!;
  private dlgFooterProgress = document.getElementById('dlg-footer-progress')!;
  private dlgFooterPrompts = document.getElementById('dlg-footer-prompts')!;
  private dlgBtnAuto = document.getElementById('dlg-btn-auto') as HTMLButtonElement;
  private dlgBtnLog = document.getElementById('dlg-btn-log') as HTMLButtonElement;
  private dlgHistoryModal = document.getElementById('dlg-history-modal')!;
  private dlgHistoryClose = document.getElementById('dlg-history-close') as HTMLButtonElement;
  private dlgHistoryList = document.getElementById('dlg-history-list')!;
  private dlgFocusIdx = 0;
  private dlgVisibleChoices: number[] = [];
  private dlgActive = false;
  private dlgLines: DialogueLine[] = [];
  private dlgLineIdx = 0;
  private dlgProgress: PersistentProgress | null = null;
  private dlgFormattedHtml = '';
  private dlgTotalChars = 0;
  private dlgRevealedChars = 0;
  private dlgTypeAccum = 0;
  private dlgTyping = false;
  private dlgCharsSinceTick = 0;
  private dlgLockoutTimer = 0;
  private dlgAutoAdvance = false;
  private dlgAutoTimer = 0;
  private dlgHistoryOpen = false;
  private dlgHistory: Array<{ speaker: string; side: DialogueSide; html: string }> = [];

  // Full-screen RPG Menu
  private menuModal = document.getElementById('menu-modal')!;
  private menuMiddleEl = document.querySelector('#menu-modal .rpg-middle') as HTMLElement;
  private menuTabsEl = document.getElementById('menu-tabs')!;
  private menuSectionIcon = document.getElementById('menu-section-icon')!;
  private menuSectionTitle = document.getElementById('menu-section-title')!;
  private menuSubbar = document.getElementById('menu-subbar')!;
  private menuList = document.getElementById('menu-list')!;
  private menuInspector = document.getElementById('menu-inspector')!;
  private menuBottomStats = document.getElementById('menu-bottom-stats')!;
  private menuBottomPrompts = document.getElementById('menu-bottom-prompts')!;

  // 2.5D Tilted Map & Interactive PlayStation Controller Diagram
  private map25dView: Map25DView | null = null;
  private lastMapSelection: MapSelectionState | null = null;
  private lastCustodianCombat = false;
  private controllerDiagram: ControllerDiagramWidget;
  private controlsDiagramFocused = false;
  private lastInteractLabel: string | null = null;

  // Full-screen RPG Shop
  private shopModal = document.getElementById('shop-modal')!;
  private shopTabsEl = document.getElementById('shop-tabs')!;
  private shopSectionIcon = document.getElementById('shop-section-icon')!;
  private shopSectionTitle = document.getElementById('shop-section-title')!;
  private shopSubbar = document.getElementById('shop-subbar')!;
  private shopList = document.getElementById('shop-list')!;
  private shopInspector = document.getElementById('shop-inspector')!;
  private shopBottomStats = document.getElementById('shop-bottom-stats')!;
  private shopBottomPrompts = document.getElementById('shop-bottom-prompts')!;

  private endingModal = document.getElementById('ending-modal')!;
  private endingTitle = document.getElementById('ending-title')!;
  private endingBody = document.getElementById('ending-body')!;

  private cb: HudCallbacks;

  // Navigation & UI state
  private titleFocusIdx = 0;
  private activeMenuTab: MenuTabId = 'equipment';
  private equipSubCat: EquipSubCat = 'weapons';
  private invSubCat: InvSubCat = 'all';
  private journalSubCat: JournalSubCat = 'pending';
  private sortMode: SortMode = 'default';
  private menuSelectedIdx = 0;
  private menuEntries: ListEntry[] = [];
  private skillAssignSlot = 0;

  private shopTab: 'buy' | 'sell' | 'craft' = 'buy';
  private shopSelectedIdx = 0;
  private shopEntries: ListEntry[] = [];
  private currentShopId: 'shop_vado' | 'shop_alto_sello' | null = null;

  private lastProgress: PersistentProgress | null = null;
  private lastInBattle = false;
  private fontScalePercent = 100;
  private cameraDistancePercent = 100;
  private dofIntensityPercent = 120;
  private timeScale = 1;
  private musicVolumePercent = 75;
  private voiceVolumePercent = 90;
  private uiSfxEnabled = true;
  private uiSfxVolumePercent = 85;
  private sfxVolumePercent = 80;
  private endingActionCb: (() => void) | null = null;
  private endingCurrentId: EndingId | null = null;
  private endingScore = 0;
  private endingSlideIdx = 0;
  private endingSlideTimer = 0;
  private readonly endingSlideDuration = 6.0;

  // Acquisition Popup Modal & Queue
  private acqModal = document.getElementById('acquisition-modal')!;
  private acqPanel = document.getElementById('acq-panel')!;
  private acqEyebrow = document.getElementById('acq-eyebrow')!;
  private acqCategoryBadge = document.getElementById('acq-category-badge')!;
  private acqQueuePill = document.getElementById('acq-queue-pill')!;
  private acqIconImg = document.getElementById('acq-icon-img') as HTMLImageElement;
  private acqItemName = document.getElementById('acq-item-name')!;
  private acqStatsRow = document.getElementById('acq-stats-row')!;
  private acqDescription = document.getElementById('acq-description')!;
  private acqPassive = document.getElementById('acq-passive')!;
  private acqNextAction = document.getElementById('acq-next-action')!;
  private acqNextLabel = document.getElementById('acq-next-label')!;
  private acqNextText = document.getElementById('acq-next-text')!;
  private acqHint = document.getElementById('acq-hint')!;
  private btnAcqAccept = document.getElementById('btn-acq-accept') as HTMLButtonElement;
  private acqQueue: AcquisitionPopupPayload[] = [];
  private acqActive: AcquisitionPopupPayload | null = null;
  private acqBatchTotal = 0;
  private acqBatchShown = 0;
  private menuCoinDisplay: CoinDisplay | null = null;
  private shopCoinDisplay: CoinDisplay | null = null;

  constructor(cb: HudCallbacks) {
    this.cb = cb;

    const menuCoinHost = document.getElementById('menu-coin-display');
    if (menuCoinHost) {
      this.menuCoinDisplay = new CoinDisplay(menuCoinHost, 'Monedas');
    }
    const shopCoinHost = document.getElementById('shop-coin-display');
    if (shopCoinHost) {
      this.shopCoinDisplay = new CoinDisplay(shopCoinHost, 'Monedas');
    }

    this.controllerDiagram = new ControllerDiagramWidget({
      onUiSfx: (kind) => cb.onUiSfx(kind),
      onBindingsSaved: () => cb.onInputBindingsSaved(),
      onStatusToast: (msg) => this.toast(msg, 2.4),
    });

    // Static PlayStation glyphs in topbars
    document.getElementById('menu-l1')!.innerHTML = psGlyph('l1');
    document.getElementById('menu-r1')!.innerHTML = psGlyph('r1');
    document.getElementById('shop-l1')!.innerHTML = psGlyph('l1');
    document.getElementById('shop-r1')!.innerHTML = psGlyph('r1');
    this.menuSectionIcon.innerHTML = uiIcon('eye', '34px');
    this.shopSectionIcon.innerHTML = uiIcon('eye', '34px');

    this.titleFooterPrompts.innerHTML = `
      <span class="prompt-item">${psGlyph('dpad')} Navegar</span>
      <span class="prompt-item">${inputProfile.get_glyph_for_action('menu_confirm')} Confirmar</span>
    `;
    this.syncDialogueFooterPrompts();

    this.dlgBackdrop.addEventListener('click', () => this.handleDialogueAccept());
    this.dlgMessageBox.addEventListener('click', (e) => {
      if ((e.target as HTMLElement | null)?.closest('.dlg-choice-btn')) return;
      this.handleDialogueAccept();
    });
    this.dlgBtnAuto.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleDialogueAuto();
    });
    this.dlgBtnLog.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleDialogueHistory();
    });
    this.dlgHistoryClose.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeDialogueHistory();
    });
    this.dlgHistoryModal.addEventListener('click', (e) => {
      if (e.target === this.dlgHistoryModal) {
        this.closeDialogueHistory();
      }
    });

    this.btnStart.addEventListener('click', () => cb.onStartNew());
    this.btnContinue.addEventListener('click', () => cb.onContinue());
    this.btnTitleOptions.addEventListener('click', () => cb.onOpenTitleOptions());
    [this.btnStart, this.btnContinue, this.btnTitleOptions].forEach((btn) => {
      btn.addEventListener('mouseenter', () => {
        const visible = this.getVisibleTitleButtons();
        const idx = visible.indexOf(btn);
        if (idx >= 0 && idx !== this.titleFocusIdx) {
          this.titleFocusIdx = idx;
          this.syncTitleFocus();
          this.cb.onUiSfx('move');
        }
      });
    });

    this.titleEl.addEventListener('pointermove', (e: PointerEvent) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      this.titlePointerTargetX = Math.max(-1, Math.min(1, (e.clientX / w - 0.5) * 2));
      this.titlePointerTargetY = Math.max(-1, Math.min(1, (e.clientY / h - 0.5) * 2));
    });
    this.titleEl.addEventListener('pointerleave', () => {
      this.titlePointerTargetX = 0;
      this.titlePointerTargetY = 0;
    });
    this.interactBtn.addEventListener('click', () => cb.onInteractClick());
    this.questTrackerEl.addEventListener('click', () => cb.onOpenMenu('journal'));
    this.btnAcqAccept.addEventListener('click', () => this.dismissAcquisitionPopup());

    // Live UI glyph refresh whenever PlayStation bindings change!
    inputProfile.on('bindings_changed', () => {
      this.lastBattleSpellsKey = '';
      if (this.lastInteractLabel) {
        this.interactBtn.innerHTML = `${inputProfile.get_glyph_for_action('interact')} <span class="battle-key">E</span> <span>${this.lastInteractLabel}</span>`;
      }
      if (this.menuModal.classList.contains('visible')) {
        this.refreshMenuView();
      }
    });

    // Click handlers for top menu tabs
    this.menuTabsEl.querySelectorAll<HTMLButtonElement>('.rpg-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab as MenuTabId;
        if (!tab) return;
        this.cb.onUiSfx('move');
        this.setMenuTab(tab);
      });
    });

    // Click handlers for shop tabs
    this.shopTabsEl.querySelectorAll<HTMLButtonElement>('.rpg-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.shopTab as 'buy' | 'sell' | 'craft';
        if (!t) return;
        this.cb.onUiSfx('move');
        this.shopTab = t;
        this.shopSelectedIdx = 0;
        this.refreshShopView();
      });
    });
  }

  syncMuteButton(_muted: boolean): void {
    // Mute state is controlled via the Sistema menu tab to keep the gameplay HUD minimal.
  }

  applyFontScale(percent: number): void {
    this.fontScalePercent = clampFontScale(percent);
    document.documentElement.style.setProperty('--ui-font-scale', (this.fontScalePercent / 100).toFixed(2));
    const readout = document.getElementById('font-scale-readout');
    if (readout) readout.textContent = `${this.fontScalePercent}%`;
    const slider = document.getElementById('font-scale-slider') as HTMLInputElement | null;
    if (slider) slider.value = String(this.fontScalePercent);
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-font-preset]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.fontPreset) === this.fontScalePercent);
    });
  }

  getFontScale(): number {
    return this.fontScalePercent;
  }

  applyCameraDistance(percent: number): void {
    this.cameraDistancePercent = clampCameraDistance(percent);
    const readout = document.getElementById('cam-dist-readout');
    if (readout) readout.textContent = `${this.cameraDistancePercent}%`;
    const slider = document.getElementById('cam-dist-slider') as HTMLInputElement | null;
    if (slider) slider.value = String(this.cameraDistancePercent);
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-cam-preset]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.camPreset) === this.cameraDistancePercent);
    });
  }

  getCameraDistance(): number {
    return this.cameraDistancePercent;
  }

  private estilo: EstiloMundo = ESTILO_INICIAL;
  applyWorldStyle(estilo: EstiloMundo): void {
    this.estilo = estilo;
  }

  applyDofIntensity(percent: number): void {
    this.dofIntensityPercent = clampDofIntensity(percent);
    const readout = document.getElementById('dof-readout');
    if (readout) readout.textContent = `${this.dofIntensityPercent}%`;
    const slider = document.getElementById('dof-slider') as HTMLInputElement | null;
    if (slider) slider.value = String(this.dofIntensityPercent);
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-dof-preset]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.dofPreset) === this.dofIntensityPercent);
    });
  }

  private saltaEstilo(d: number): void {
    const i = ESTILOS.findIndex((e) => e.id === this.estilo);
    this.cb.onWorldStyleChange(ESTILOS[(i + d + ESTILOS.length) % ESTILOS.length].id);
    this.refreshMenuView();
  }

  getDofIntensity(): number {
    return this.dofIntensityPercent;
  }

  applyTimeScale(scale: number): void {
    this.timeScale = clampTimeScale(scale);
    const readout = document.getElementById('timescale-readout');
    if (readout) readout.textContent = `${this.timeScale}×`;
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-timescale-preset]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.timescalePreset) === this.timeScale);
    });
  }

  getTimeScale(): number {
    return this.timeScale;
  }

  applyMusicVolume(percent: number): void {
    this.musicVolumePercent = clampMusicVolume(percent);
    const readout = document.getElementById('music-vol-readout');
    if (readout) readout.textContent = `${this.musicVolumePercent}%`;
    const slider = document.getElementById('music-vol-slider') as HTMLInputElement | null;
    if (slider) slider.value = String(this.musicVolumePercent);
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-music-vol-preset]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.musicVolPreset) === this.musicVolumePercent);
    });
  }

  getMusicVolume(): number {
    return this.musicVolumePercent;
  }

  applyVoiceVolume(percent: number): void {
    this.voiceVolumePercent = clampVoiceVolume(percent);
    const readout = document.getElementById('voice-vol-readout');
    if (readout) readout.textContent = `${this.voiceVolumePercent}%`;
    const slider = document.getElementById('voice-vol-slider') as HTMLInputElement | null;
    if (slider) slider.value = String(this.voiceVolumePercent);
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-voice-vol-preset]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.voiceVolPreset) === this.voiceVolumePercent);
    });
  }

  getVoiceVolume(): number {
    return this.voiceVolumePercent;
  }

  applyUiSfxEnabled(enabled: boolean): void {
    this.uiSfxEnabled = Boolean(enabled);
  }

  isUiSfxEnabled(): boolean {
    return this.uiSfxEnabled;
  }

  applyUiSfxVolume(percent: number): void {
    this.uiSfxVolumePercent = clampUiSfxVolume(percent);
    const readout = document.getElementById('ui-sfx-readout');
    if (readout) readout.textContent = `${this.uiSfxVolumePercent}%`;
    const slider = document.getElementById('ui-sfx-slider') as HTMLInputElement | null;
    if (slider) slider.value = String(this.uiSfxVolumePercent);
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-ui-sfx-preset]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.uiSfxPreset) === this.uiSfxVolumePercent);
    });
  }

  getUiSfxVolume(): number {
    return this.uiSfxVolumePercent;
  }

  applySfxVolume(percent: number): void {
    this.sfxVolumePercent = clampSfxVolume(percent);
    const readout = document.getElementById('sfx-vol-readout');
    if (readout) readout.textContent = `${this.sfxVolumePercent}%`;
    const slider = document.getElementById('sfx-vol-slider') as HTMLInputElement | null;
    if (slider) slider.value = String(this.sfxVolumePercent);
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-sfx-vol-preset]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.sfxVolPreset) === this.sfxVolumePercent);
    });
  }

  getSfxVolume(): number {
    return this.sfxVolumePercent;
  }

  /* =========================================================================
     ITEM / WEAPON / RELIC ACQUISITION POPUP (QUEUED)
     ========================================================================= */
  isAcquisitionPopupOpen(): boolean {
    return this.acqActive !== null;
  }

  enqueueAcquisitionPopup(payload: AcquisitionPopupPayload | null): void {
    if (!payload) return;
    if (this.acqActive === null) {
      this.acqBatchTotal = 1;
      this.acqBatchShown = 1;
      this.showAcquisitionPayload(payload);
      this.cb.onAcquisitionPopupStateChange?.(true);
    } else {
      this.acqQueue.push(payload);
      this.acqBatchTotal += 1;
      this.updateAcquisitionQueueBadge();
    }
  }

  dismissAcquisitionPopup(): void {
    if (!this.acqActive) return;
    this.cb.onUiSfx('confirm');
    const next = this.acqQueue.shift() ?? null;
    if (next) {
      this.acqBatchShown += 1;
      this.showAcquisitionPayload(next);
    } else {
      this.acqActive = null;
      this.acqBatchTotal = 0;
      this.acqBatchShown = 0;
      this.acqModal.classList.remove('visible');
      this.cb.onAcquisitionPopupStateChange?.(false);
    }
  }

  private showAcquisitionPayload(payload: AcquisitionPopupPayload): void {
    this.acqActive = payload;
    this.acqPanel.dataset.kind = payload.kind;
    this.cb.onUiPopupChime?.();

    const eyebrowText =
      payload.kind === 'key'
        ? 'Objeto clave obtenido'
        : payload.kind === 'legendary_weapon'
        ? 'Arma legendaria obtenida'
        : payload.kind === 'weapon'
        ? 'Nuevo filo adquirido'
        : 'Reliquia obtenida';
    this.acqEyebrow.innerHTML = `${uiIcon('eye', '16px')} ${eyebrowText}`;
    this.acqCategoryBadge.textContent = payload.categoryLabel;
    this.acqIconImg.src = payload.icon;
    this.acqIconImg.alt = payload.name;
    this.acqItemName.textContent = payload.name;

    if (payload.statsText) {
      this.acqStatsRow.textContent = payload.statsText;
      this.acqStatsRow.style.display = 'inline-flex';
    } else {
      this.acqStatsRow.style.display = 'none';
    }

    this.acqDescription.textContent = payload.description;

    if (payload.passiveText) {
      this.acqPassive.textContent = payload.passiveText;
      this.acqPassive.style.display = 'block';
    } else {
      this.acqPassive.style.display = 'none';
    }

    if (payload.nextAction) {
      const qType = payload.nextActionQuestType ?? 'main';
      this.acqNextAction.dataset.questType = qType;
      this.acqNextLabel.innerHTML = `${uiIcon('resonance', '14px')} Siguiente acción`;
      this.acqNextText.innerHTML = formatRichText(payload.nextAction);
      this.acqNextAction.style.display = 'flex';
    } else {
      this.acqNextAction.style.display = 'none';
    }

    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches;
    this.acqHint.textContent = isCoarse
      ? 'Toca Aceptar para continuar'
      : 'Pulsa E, Enter o Espacio para continuar';

    this.updateAcquisitionQueueBadge();

    // Restart entrance animation cleanly for queued items
    this.acqPanel.style.animation = 'none';
    void this.acqPanel.offsetWidth;
    this.acqPanel.style.animation = '';

    this.acqModal.classList.add('visible');
    this.btnAcqAccept.focus({ preventScroll: true });
  }

  private updateAcquisitionQueueBadge(): void {
    const remaining = this.acqQueue.length;
    if (this.acqBatchTotal > 1) {
      this.acqQueuePill.textContent = `${this.acqBatchShown} / ${this.acqBatchTotal}`;
      this.acqQueuePill.style.display = 'inline-flex';
    } else {
      this.acqQueuePill.style.display = 'none';
    }
    this.btnAcqAccept.innerHTML =
      remaining > 0
        ? `${psGlyph('cross')} Siguiente (${remaining})`
        : `${psGlyph('cross')} Aceptar`;
  }

  setReady(hasSave: boolean): void {
    this.titleEl.setAttribute('data-gate', 'ready');
    this.btnContinue.style.display = hasSave ? 'inline-flex' : 'none';
    this.titleFocusIdx = 0;
    this.syncTitleFocus();
  }

  showTitle(visible: boolean, showHud = !visible): void {
    this.titleEl.classList.toggle('hidden', !visible);
    this.hudEl.classList.toggle('visible', showHud);
    if (visible) {
      this.syncTitleFocus();
    }
  }

  private tickTitleParallax(dt: number): void {
    if (this.titleEl.classList.contains('hidden')) return;
    this.titleParallaxTime += dt;
    const smooth = 1 - Math.exp(-Math.min(0.1, dt) * 4.2);
    this.titlePointerSmoothX += (this.titlePointerTargetX - this.titlePointerSmoothX) * smooth;
    this.titlePointerSmoothY += (this.titlePointerTargetY - this.titlePointerSmoothY) * smooth;

    // Combine gentle continuous horizontal drift with interactive pointer offset
    const driftX = Math.sin(this.titleParallaxTime * 0.44) * 0.55;
    const driftY = Math.cos(this.titleParallaxTime * 0.32) * 0.25;
    const px = Math.max(-1, Math.min(1, this.titlePointerSmoothX * 0.65 + driftX));
    const py = Math.max(-1, Math.min(1, this.titlePointerSmoothY * 0.4 + driftY));

    // Scale horizontal shift gently with viewport width so mobile landscape & desktop stay framed
    const maxShift = Math.min(44, Math.max(18, window.innerWidth * 0.032));
    const maxShiftY = Math.min(7, Math.max(3, window.innerHeight * 0.009));

    if (this.titleLayerSky) {
      this.titleLayerSky.style.transform = `translate3d(${(-px * maxShift * 0.16).toFixed(2)}px, ${(-py * maxShiftY * 0.2).toFixed(2)}px, 0)`;
    }
    if (this.titleLayerVado) {
      this.titleLayerVado.style.transform = `translate3d(${(-px * maxShift * 0.44).toFixed(2)}px, ${(-py * maxShiftY * 0.45).toFixed(2)}px, 0)`;
    }
    if (this.titleLayerMid) {
      this.titleLayerMid.style.transform = `translate3d(${(-px * maxShift * 0.78).toFixed(2)}px, ${(-py * maxShiftY * 0.7).toFixed(2)}px, 0)`;
    }
    if (this.titleLayerSela) {
      const breatheY = Math.sin(this.titleParallaxTime * 1.05) * 2.2;
      this.titleLayerSela.style.transform = `translate3d(${(-px * maxShift * 1.18).toFixed(2)}px, ${(-py * maxShiftY * 0.9 + breatheY).toFixed(2)}px, 0)`;
    }
  }

  private getVisibleTitleButtons(): HTMLButtonElement[] {
    return [this.btnStart, this.btnContinue, this.btnTitleOptions].filter(
      (b) => b.style.display !== 'none'
    );
  }

  private syncTitleFocus(): void {
    const btns = this.getVisibleTitleButtons();
    if (btns.length === 0) return;
    this.titleFocusIdx = ((this.titleFocusIdx % btns.length) + btns.length) % btns.length;
    btns.forEach((b, idx) => b.classList.toggle('focused', idx === this.titleFocusIdx));
  }

  navigateTitle(delta: number): void {
    this.titleFocusIdx += delta;
    this.syncTitleFocus();
  }

  confirmTitle(): void {
    const btns = this.getVisibleTitleButtons();
    btns[this.titleFocusIdx]?.click();
  }

  toast(msg: string, duration = 2.8): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('visible');
    this.toastTimer = duration;
  }

  showPerfectDodgeBanner(subtitle: string, accentColor = '#72e0ee', duration = 1.65): void {
    this.perfectDodgeSubEl.textContent = subtitle;
    this.perfectDodgeBannerEl.style.setProperty('--pd-accent', accentColor);
    this.perfectDodgeBannerEl.classList.remove('visible');
    void this.perfectDodgeBannerEl.offsetWidth;
    this.perfectDodgeBannerEl.classList.add('visible');
    this.perfectDodgeBannerTimer = duration;
  }

  tickToast(dt: number): void {
    this.tickTitleParallax(dt);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastEl.classList.remove('visible');
      }
    }
    if (this.perfectDodgeBannerTimer > 0) {
      this.perfectDodgeBannerTimer -= dt;
      if (this.perfectDodgeBannerTimer <= 0) {
        this.perfectDodgeBannerEl.classList.remove('visible');
      }
    }
  }

  pulsePlayerStatus(type: StatusType): void {
    const el = this.statusesEl.querySelector<HTMLElement>(`[data-status-type="${type}"]`);
    if (!el) return;
    el.classList.remove('tick-pulse');
    void el.offsetWidth;
    el.classList.add('tick-pulse');
  }

  pulseBossStatus(type: StatusType): void {
    const el = this.bossStatusesEl.querySelector<HTMLElement>(`[data-status-type="${type}"]`);
    if (!el) return;
    el.classList.remove('tick-pulse');
    void el.offsetWidth;
    el.classList.add('tick-pulse');
  }

  pulseAtbSegment(segIdx: number): void {
    const el = this.atbSegs[segIdx];
    if (!el) return;
    el.classList.remove('pulse');
    void el.offsetWidth;
    el.classList.add('pulse');
  }

  private manualPaletteMode: 'skills' | 'items' = 'skills';

  flashBattleCommand(
    cmd:
      | 'attack'
      | 'charged'
      | 'dodge'
      | 'block'
      | 'spell0'
      | 'spell1'
      | 'spell2'
      | 'spell3'
      | 'item0'
      | 'item1'
      | 'item2'
      | 'item3'
  ): void {
    const el = this.atbSkillsHudEl.querySelector<HTMLElement>(`[data-bcmd="${cmd}"]`);
    if (!el) return;
    el.classList.add('active-flash');
    window.setTimeout(() => el.classList.remove('active-flash'), 180);
  }

  private getSpellCardTheme(sid: SpellId): {
    frame: string;
    accent: string;
    glow: string;
    costCol: string;
    icon: string;
  } {
    const iconFileMap: Partial<Record<SpellId, string>> = {
      inferno_wave: 'ember',
      ice_wall: 'frost_ring',
      shock_burst: 'storm_lash',
      abyssal_eclipse: 'night_veil',
    };
    const icon = `assets/ui/atb/icon_${iconFileMap[sid] ?? sid}.png`;
    switch (sid) {
      case 'frost_ring':
      case 'ice_wall':
      case 'whirl':
        return {
          frame: 'assets/ui/atb/card_frame_frost.png',
          accent: '#9ee4ff',
          glow: 'rgba(138, 224, 255, 0.48)',
          costCol: '#D0E8F5',
          icon,
        };
      case 'night_veil':
      case 'abyssal_eclipse':
        return {
          frame: 'assets/ui/atb/card_frame_frost.png',
          accent: '#b894ff',
          glow: 'rgba(176, 130, 255, 0.45)',
          costCol: '#dfd2ff',
          icon,
        };
      case 'mend':
        return {
          frame: 'assets/ui/atb/card_frame_heal.png',
          accent: '#72e8a0',
          glow: 'rgba(104, 230, 152, 0.46)',
          costCol: '#baf7d0',
          icon,
        };
      case 'ember':
      case 'inferno_wave':
      case 'storm_lash':
      case 'shock_burst':
      case 'guard_break':
      case 'crystal_judgment':
      default:
        return {
          frame: 'assets/ui/atb/card_frame_amber.png',
          accent: '#f5b35c',
          glow: 'rgba(245, 170, 76, 0.48)',
          costCol: '#ffe2ad',
          icon,
        };
    }
  }

  private floatingLayerEl = document.getElementById('floating-damage-layer');
  private comboHudEl = document.getElementById('combo-hud');
  private comboNumEl = document.getElementById('combo-num');
  private comboBonusEl = document.getElementById('combo-bonus-pill');
  private comboBarFillEl = document.getElementById('combo-bar-fill');
  private crystalRingsEl = document.getElementById('player-crystal-rings');
  private crystalPoiseRingEl = document.getElementById('crystal-poise-ring') as SVGCircleElement | null;
  private crystalShieldRingEl = document.getElementById('crystal-shield-ring') as SVGCircleElement | null;

  spawnFloatingNumber(
    screenX: number,
    screenY: number,
    text: string,
    kind: 'normal' | 'crit' | 'weak' | 'player-hit' | 'parry' | 'guard-break' | 'block' = 'normal'
  ): void {
    const layer = this.floatingLayerEl ?? document.getElementById('floating-damage-layer');
    if (!layer) return;
    if (layer.childElementCount > 28) {
      layer.firstElementChild?.remove();
    }
    const el = document.createElement('div');
    el.className = kind === 'normal' ? 'dmg-float' : `dmg-float ${kind}`;
    el.textContent = text;
    const jitterX = (Math.random() - 0.5) * 26;
    const jitterY = (Math.random() - 0.5) * 14;
    el.style.left = `${Math.round(screenX + jitterX)}px`;
    el.style.top = `${Math.round(screenY + jitterY)}px`;
    layer.appendChild(el);
    window.setTimeout(() => {
      el.remove();
    }, kind === 'crit' ? 1050 : 900);
  }

  updateComboHud(hits: number, timerFrac: number, bonusPct: number): void {
    if (!this.comboHudEl) return;
    const visible = hits >= 2 && timerFrac > 0;
    this.comboHudEl.classList.toggle('visible', visible);
    if (!visible) return;
    if (this.comboNumEl) this.comboNumEl.textContent = `×${hits}`;
    if (this.comboBonusEl) this.comboBonusEl.textContent = `+${Math.round(bonusPct)}% DAÑO`;
    if (this.comboBarFillEl) {
      this.comboBarFillEl.style.width = `${Math.max(0, Math.min(100, timerFrac * 100))}%`;
    }
  }

  updateShieldSkillHud(
    activeTimer: number,
    maxDuration: number,
    cooldownTimer: number,
    maxCooldown: number,
    poise: number
  ): void {
    const isActive = activeTimer > 0;
    const onCd = !isActive && cooldownTimer > 0;
    if (this.crystalRingsEl) {
      this.crystalRingsEl.classList.toggle('shield-active', isActive);
      this.crystalRingsEl.classList.toggle('shield-cooldown', onCd);
    }
    if (this.crystalShieldRingEl) {
      const shieldFrac = isActive
        ? activeTimer / Math.max(0.1, maxDuration)
        : onCd
        ? (maxCooldown - cooldownTimer) / Math.max(0.1, maxCooldown)
        : 1;
      const clamped = Math.max(0, Math.min(1, shieldFrac));
      const circumInner = 235.619;
      this.crystalShieldRingEl.style.strokeDashoffset = (circumInner * (1 - clamped)).toFixed(2);
    }
    if (this.crystalPoiseRingEl) {
      const poiseFrac = Math.max(0, Math.min(1, poise / 100));
      const circumOuter = 282.743;
      this.crystalPoiseRingEl.style.strokeDashoffset = (circumOuter * (1 - poiseFrac)).toFixed(2);
    }
  }

  updateHud(
    p: PersistentProgress,
    playerStatuses: StatusInstance[],
    stormActive: boolean,
    frostDiscountRemaining: number,
    interactLabel: string | null,
    inBattle: boolean,
    activeBoss: BossHudInfo | null,
    envInfo: EnvHudInfo,
    activeModifier: 'none' | 'skills' | 'items' = 'none'
  ): void {
    const hpPct = Math.max(0, Math.min(100, (p.hp / Math.max(1, p.maxHp)) * 100));
    const isCritical = hpPct <= 25 && p.hp > 0;
    const isResonant =
      p.atb >= 1.0 ||
      frostDiscountRemaining > 0 ||
      playerStatuses.some((s) => s.type === 'haste' && s.remaining > 0);
    this.hpFillEl.style.width = `${hpPct}%`;
    this.hpLagEl.style.width = `${hpPct}%`;
    this.hpNumEl.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    this.hpFrameEl.setAttribute('aria-valuenow', String(Math.ceil(p.hp)));
    this.hpFrameEl.setAttribute('aria-valuemax', String(p.maxHp));
    this.playerHudEl.classList.toggle('critical', isCritical);
    this.playerHudEl.classList.toggle('resonant', isResonant && !isCritical);

    // Compact Clock + Day/Night Icon + Weather Icon pill
    const envKey = `${envInfo.timeText}|${envInfo.isNight}|${envInfo.weather}`;
    if (envKey !== this.lastEnvKey) {
      this.lastEnvKey = envKey;
      const envTitle = `${envInfo.timeText} · ${envInfo.phaseLabel} · ${envInfo.weatherLabel}`;
      this.envPillEl.title = envTitle;
      this.envPillEl.setAttribute('aria-label', envTitle);
      this.envPillEl.innerHTML =
        `${envPhaseIcon(envInfo.isNight, '13px')}` +
        `<span class="hud-env-time">${envInfo.timeText}</span>` +
        `${envWeatherIcon(envInfo.weather, '13px')}`;
      this.envPillEl.classList.toggle('night', envInfo.isNight);
      this.envPillEl.classList.toggle('storm', envInfo.weather === 'tormenta');
      this.envPillEl.classList.toggle('rain', envInfo.weather === 'lluvia');
    }

    // 3-Segment Slanted Vertical Crystalline ATB Bar (#D0E8F5)
    for (let i = 0; i < 3; i++) {
      const segVal = Math.max(0, Math.min(1, p.atb - i));
      this.atbFills[i].style.height = `${segVal * 100}%`;
      this.atbSegs[i].classList.toggle('full', segVal >= 0.999);
      this.atbSegs[i].classList.toggle('charging', segVal > 0.005 && segVal < 0.999);
    }

    // Active Quest Tracker (max 1 Main in Yellow + 1 Side in Blue, action-only without titles)
    const tracked = getTrackedQuests(p);
    const qKey = tracked.map((q) => `${q.id}:${q.nextStep(p)}`).join('|') || 'none';
    if (qKey !== this.lastQuestKey) {
      this.lastQuestKey = qKey;
      if (tracked.length > 0) {
        this.questTrackerEl.classList.add('visible');
        this.questTrackerEl.innerHTML = tracked
          .map((q) => {
            const isSide = q.type === 'side';
            return `<div class="qt-slot${isSide ? ' side' : ''}" title="${q.title}"><span class="qt-obj">${q.nextStep(p)}</span></div>`;
          })
          .join('');
      } else {
        this.questTrackerEl.classList.remove('visible');
        this.questTrackerEl.innerHTML = '';
      }
    }

    // 1. Boss Health, Posture/Stagger & Statuses (Top-Center when a Custodian is active)
    if (activeBoss) {
      this.bossHudEl.classList.add('visible');
      this.bossHudEl.classList.toggle('staggered', activeBoss.staggered);
      this.bossHudEl.classList.toggle('recargando', activeBoss.recarga !== undefined);
      if (activeBoss.recarga !== undefined) this.bossHudEl.style.setProperty('--recarga', `#${activeBoss.recarga.toString(16).padStart(6, '0')}`);
      this.bossNameEl.textContent = activeBoss.name;
      this.bossPhaseEl.textContent = activeBoss.phaseName;
      this.bossWeakEl.textContent = `Débil: ${activeBoss.weaknessLabel}`;
      const bhpPct = Math.max(0, Math.min(100, (activeBoss.hp / Math.max(1, activeBoss.maxHp)) * 100));
      this.bossHpFillEl.style.width = `${bhpPct}%`;
      this.bossHpLagEl.style.width = `${bhpPct}%`;
      this.bossHpTextEl.textContent = `${Math.ceil(activeBoss.hp)} / ${activeBoss.maxHp} PV`;
      this.bossStaggerFillEl.style.width = `${Math.max(0, Math.min(100, activeBoss.staggerPct))}%`;
      this.bossTitleEl.textContent = activeBoss.custodianTitle;
      const ovPct = Math.max(0, Math.min(100, (activeBoss.overloadTimer / Math.max(1, activeBoss.maxOverloadTime)) * 100));
      this.bossOverloadFillEl.style.width = `${ovPct}%`;
      this.bossOverloadSecEl.textContent = `Sobrecarga ${Math.ceil(activeBoss.overloadTimer)}s`;

      const bossStatusKey = activeBoss.statuses
        .filter((s) => s.remaining > 0)
        .map((s) => `${s.type}:${Math.ceil(s.remaining)}`)
        .join('|');
      if (bossStatusKey !== this.lastBossStatusKey) {
        this.lastBossStatusKey = bossStatusKey;
        this.bossStatusesEl.innerHTML = activeBoss.statuses
          .filter((s) => s.remaining > 0)
          .map((s) => {
            const secs = Math.ceil(s.remaining);
            const label = `${statusDisplayName(s.type)} (${secs}s)`;
            const pngSrc =
              s.type === 'burn'
                ? 'assets/ui/boss/status_fire.png'
                : s.type === 'chill' || s.type === 'frozen'
                ? 'assets/ui/boss/status_ice.png'
                : s.type === 'marked' || s.type === 'stagger'
                ? 'assets/ui/boss/status_fracture.png'
                : null;
            const iconMarkup = pngSrc
              ? `<img class="boss-status-icon-img" src="${pngSrc}" alt="">`
              : `<span class="boss-status-icon-svg">${statusIcon(s.type, '16px')}</span>`;
            return (
              `<div class="boss-status-slot status-${s.type}" data-status-type="${s.type}" title="${label}" aria-label="${label}">` +
              iconMarkup +
              `<img class="boss-status-frame-img" src="assets/ui/boss/status_slot.png" alt="" aria-hidden="true">` +
              `<span class="boss-status-timer">${secs}s</span>` +
              `</div>`
            );
          })
          .join('');
      }
    } else {
      this.bossHudEl.classList.remove('visible');
      this.bossHudEl.classList.remove('staggered');
    }

    // 3. FFXIII-Style Ornate PNG Skill / Quick-Item Stack (Visible ONLY during battle)
    const paletteOpen = inBattle;
    this.atbSkillsHudEl.classList.toggle('in-battle', inBattle);
    this.atbSkillsHudEl.classList.toggle('palette-open', paletteOpen);
    if (paletteOpen) {
      const faceGlyphs: Array<'circle' | 'triangle' | 'square' | 'cross'> = ['circle', 'triangle', 'square', 'cross'];
      const mode: 'skills' | 'items' =
        activeModifier === 'items'
          ? 'items'
          : activeModifier === 'skills'
          ? 'skills'
          : this.manualPaletteMode;
      const discount = frostDiscountRemaining > 0 ? 1.0 : 0;
      const quickIds = p.quickItems && p.quickItems.length === 4
        ? p.quickItems
        : ['potion_minor', 'antidote', 'crystal_splinter', 'resurrection_ember'];
      const paletteKey =
        mode === 'skills'
          ? `S|${activeModifier}|` +
            p.equippedSpells
              .map((sid) => {
                const sp = SPELLS[sid];
                const cost = Math.max(0.5, sp.atbCost - discount);
                return `${sid}:${p.atb >= cost ? 1 : 0}:${cost.toFixed(1)}`;
              })
              .join('|')
          : `I|${activeModifier}|` +
            quickIds.map((id) => `${id}:${p.inventory[id] ?? 0}`).join('|');

      if (paletteKey !== this.lastBattleSpellsKey) {
        this.lastBattleSpellsKey = paletteKey;
        const tabsHtml = `
          <div class="atb-palette-tabs" role="tablist" aria-label="Paleta de combate">
            <button class="atb-palette-tab skills-tab ${mode === 'skills' ? 'active' : ''}" data-palette-mode="skills" type="button">
              ${inputProfile.get_glyph_for_action('skills_modifier')} Habilidades
            </button>
            <button class="atb-palette-tab items-tab ${mode === 'items' ? 'active' : ''}" data-palette-mode="items" type="button">
              ${inputProfile.get_glyph_for_action('items_modifier')} Objetos
            </button>
          </div>
        `;
        const cardsHtml =
          mode === 'skills'
            ? p.equippedSpells
                .map((sid, idx) => {
                  const sp = SPELLS[sid];
                  const cost = Math.max(0.5, sp.atbCost - discount);
                  const ready = p.atb >= cost;
                  const costLabel = Number.isInteger(cost) ? `${cost} ATB` : `${cost.toFixed(1)} ATB`;
                  const theme = this.getSpellCardTheme(sid);
                  const frameSrc = ready ? theme.frame : 'assets/ui/atb/card_frame_locked.png';
                  const lockHtml = ready
                    ? ''
                    : `<img class="atb-card-lock-img" src="assets/ui/atb/lock_badge.png" alt="Bloqueado" aria-hidden="true">`;
                  return (
                    `<div class="atb-card-row slot-${idx} ${ready ? 'is-ready' : 'is-locked'}" style="--card-accent:${theme.accent};--card-glow:${theme.glow};--card-cost-col:${theme.costCol};">` +
                      `<span class="atb-connector" aria-hidden="true"></span>` +
                      `<button class="atb-skill-card ${ready ? 'spell-ready' : 'spell-locked'}" data-bcmd="spell${idx}" data-spell-slot="${idx}" type="button" title="${sp.name} (${costLabel})" aria-label="${sp.name} (${costLabel})">` +
                        `<img class="atb-card-frame-img" src="${frameSrc}" alt="" aria-hidden="true">` +
                        `<span class="atb-card-icon-wrap">` +
                          `<img class="atb-card-icon-img" src="${theme.icon}" alt="">` +
                          lockHtml +
                        `</span>` +
                        `<span class="atb-card-body">` +
                          `<span class="atb-skill-name">${sp.name}</span>` +
                          `<span class="atb-card-glyph-badge">${psGlyph(faceGlyphs[idx])}<span class="battle-key">${idx + 1}</span></span>` +
                        `</span>` +
                      `</button>` +
                    `</div>`
                  );
                })
                .join('')
            : quickIds
                .map((itemId, idx) => {
                  const def = ITEMS[itemId];
                  const qty = p.inventory[itemId] ?? 0;
                  const ready = Boolean(def) && qty > 0;
                  const name = def ? def.name : 'Ranura vacía';
                  const iconSrc = def?.icon || 'assets/icons/item_potion_minor.png';
                  const frameSrc = ready
                    ? 'assets/ui/atb/card_frame_amber.png'
                    : 'assets/ui/atb/card_frame_locked.png';
                  const lockHtml = ready
                    ? ''
                    : `<img class="atb-card-lock-img" src="assets/ui/atb/lock_badge.png" alt="Agotado" aria-hidden="true">`;
                  return (
                    `<div class="atb-card-row slot-${idx} ${ready ? 'is-ready' : 'is-locked'}" style="--card-accent:#e6b85c;--card-glow:rgba(230,184,92,0.45);--card-cost-col:#ffe2ad;">` +
                      `<span class="atb-connector" aria-hidden="true"></span>` +
                      `<button class="atb-skill-card ${ready ? 'spell-ready' : 'spell-locked'}" data-bcmd="item${idx}" data-item-slot="${idx}" type="button" aria-label="${name} (×${qty})">` +
                        `<img class="atb-card-frame-img" src="${frameSrc}" alt="" aria-hidden="true">` +
                        `<span class="atb-card-icon-wrap">` +
                          `<img class="atb-card-icon-img" src="${iconSrc}" alt="">` +
                          lockHtml +
                        `</span>` +
                        `<span class="atb-card-body">` +
                          `<span class="atb-skill-name">${name}</span>` +
                          `<span class="atb-card-glyph-badge">${psGlyph(faceGlyphs[idx])}<span class="battle-key">${idx + 5}</span><span class="atb-skill-cost">×${qty}</span></span>` +
                        `</span>` +
                      `</button>` +
                    `</div>`
                  );
                })
                .join('');

        this.battleSpellsRow.innerHTML = tabsHtml + cardsHtml;
        this.battleSpellsRow.querySelectorAll<HTMLButtonElement>('[data-palette-mode]').forEach((b) => {
          b.addEventListener('click', () => {
            const nextMode = b.dataset.paletteMode as 'skills' | 'items';
            if (nextMode === 'skills' || nextMode === 'items') {
              this.manualPaletteMode = nextMode;
              this.lastBattleSpellsKey = '';
              this.cb.onUiSfx('move');
            }
          });
        });
        this.battleSpellsRow.querySelectorAll<HTMLButtonElement>('[data-spell-slot]').forEach((b) => {
          b.addEventListener('click', () => {
            const s = Number(b.dataset.spellSlot);
            if (Number.isFinite(s)) this.cb.onCastSpell(s);
          });
        });
        this.battleSpellsRow.querySelectorAll<HTMLButtonElement>('[data-item-slot]').forEach((b) => {
          b.addEventListener('click', () => {
            const s = Number(b.dataset.itemSlot);
            if (Number.isFinite(s)) this.cb.onUseQuickItem(s);
          });
        });
      }
    }

    // Build PlayerHUD PNG Status Icon Slots (Crystal Mark, Shield, Timed Buffs & Debuffs / Critical Alert)
    const slots: Array<{
      key: string;
      positive: boolean;
      label: string;
      statusType?: StatusType;
      pngSrc?: string;
      fallbackType?: StatusIconType;
      secs?: number;
    }> = [];

    // Active timed negative ailments first when present
    for (const s of playerStatuses) {
      if (s.type !== 'haste' && s.remaining > 0) {
        const secs = Math.ceil(s.remaining);
        const pngSrc =
          s.type === 'chill' || s.type === 'frozen'
            ? 'assets/ui/player/status_chill_alert.png'
            : s.type === 'burn'
            ? 'assets/ui/boss/status_fire.png'
            : s.type === 'marked' || s.type === 'stagger'
            ? 'assets/ui/boss/status_fracture.png'
            : undefined;
        slots.push({
          key: `neg-${s.type}-${secs}`,
          positive: false,
          label: `${statusDisplayName(s.type)} (${secs}s)`,
          statusType: s.type,
          pngSrc,
          fallbackType: s.type,
          secs,
        });
      }
    }

    if (stormActive) {
      slots.push({
        key: 'neg-storm',
        positive: false,
        label: 'Tormenta de cuarzo',
        pngSrc: 'assets/ui/player/status_chill_alert.png',
      });
    } else if (isCritical && slots.length === 0) {
      slots.push({
        key: 'neg-critical',
        positive: false,
        label: 'Peligro crítico (PV ≤ 25%)',
        pngSrc: 'assets/ui/player/status_chill_alert.png',
      });
    }

    // Active timed positive buffs
    for (const s of playerStatuses) {
      if (s.type === 'haste' && s.remaining > 0) {
        const secs = Math.ceil(s.remaining);
        slots.push({
          key: `pos-haste-${secs}`,
          positive: true,
          label: `${statusDisplayName(s.type)} (${secs}s)`,
          statusType: s.type,
          pngSrc: 'assets/ui/player/status_crystal_mark.png',
          secs,
        });
      }
    }
    if (frostDiscountRemaining > 0) {
      const secs = Math.ceil(frostDiscountRemaining);
      slots.push({
        key: `pos-frost-${secs}`,
        positive: true,
        label: `Ventaja elemental · -1 ATB (${secs}s)`,
        pngSrc: 'assets/ui/player/status_crystal_mark.png',
        secs,
      });
    }

    // Baseline ornamental Crystal Mark & Guard slots matching the PlayerHUD reference
    const hasMarkSlot = slots.some((s) => s.pngSrc === 'assets/ui/player/status_crystal_mark.png');
    if (!hasMarkSlot && !isCritical) {
      slots.unshift({
        key: isResonant ? 'base-mark-on' : 'base-mark-ready',
        positive: true,
        label: isResonant ? 'Marca de Cristal en resonancia' : 'Marca de Cristal',
        pngSrc: 'assets/ui/player/status_crystal_mark.png',
      });
    }
    slots.push({
      key: isCritical ? 'base-shield-dim' : 'base-shield-on',
      positive: !isCritical,
      label: isCritical ? 'Guardia debilitada' : 'Guardia lista',
      pngSrc: isCritical ? 'assets/ui/player/status_shield_dim.png' : 'assets/ui/player/status_shield.png',
    });

    const renderKey = `${isCritical ? 'C' : 'N'}|` + slots.map((s) => s.key).join('|');
    if (renderKey !== this.lastStatusKey) {
      this.lastStatusKey = renderKey;
      this.statusesEl.innerHTML = slots
        .map((s) => {
          const frameSrc =
            !s.positive || isCritical
              ? 'assets/ui/player/status_slot_critical.png'
              : 'assets/ui/player/status_slot_normal.png';
          const iconMarkup = s.pngSrc
            ? `<img class="player-status-icon-img" src="${s.pngSrc}" alt="">`
            : `<span class="player-status-icon-svg">${statusIcon(s.fallbackType ?? 'haste', '16px')}</span>`;
          const statusAttr = s.statusType ? ` data-status-type="${s.statusType}"` : '';
          return (
            `<div class="player-status-slot ${s.positive ? 'positive' : 'negative'}"${statusAttr} title="${s.label}" aria-label="${s.label}">` +
            iconMarkup +
            `<img class="player-status-frame-img" src="${frameSrc}" alt="" aria-hidden="true">` +
            `${s.secs !== undefined ? `<span class="player-status-timer">${s.secs}s</span>` : ''}` +
            `</div>`
          );
        })
        .join('');
    }

    this.lastInteractLabel = interactLabel;
    if (interactLabel) {
      this.interactBtn.innerHTML = `${inputProfile.get_glyph_for_action('interact')} <span class="battle-key">E</span> <span>${interactLabel}</span>`;
      this.interactBtn.classList.add('visible');
    } else {
      this.interactBtn.classList.remove('visible');
    }
  }

  /* =========================================================================
     DIALOGUE LAYER (Two-Portrait Active Focus, Frosted Glass, Typewriter,
     0.12s Lockout, Mineral Click SFX, Auto-Advance & History Log)
     ========================================================================= */
  setDialogueMode(active: boolean): void {
    this.hudEl.classList.toggle('dialogue-active', active);
  }

  isDialogueHistoryOpen(): boolean {
    return this.dlgHistoryOpen;
  }

  showDialogue(nodeId: string | null, progress: PersistentProgress): void {
    if (!nodeId || !DIALOGUES[nodeId]) {
      this.dlgActive = false;
      this.dlgTyping = false;
      this.dlgLines = [];
      this.dlgLineIdx = 0;
      this.dlgAutoTimer = 0;
      this.dlgLockoutTimer = 0;
      this.closeDialogueHistory(false);
      this.dlgLayer.classList.remove('visible');
      this.setDialogueMode(false);
      return;
    }

    const wasActive = this.dlgActive;
    const node = DIALOGUES[nodeId];
    this.dlgActive = true;
    this.dlgProgress = progress;
    this.closeDialogueHistory(false);
    this.setDialogueMode(true);

    // Block accidental advance for the first 0.12s after opening the dialogue box
    this.dlgLockoutTimer = wasActive ? 0.08 : 0.12;

    // Normalize lines array (supports multi-line exchanges or legacy single-text nodes)
    const defaultSide: DialogueSide = node.side ?? (node.portrait?.includes('sela') ? 'left' : 'right');
    this.dlgLines =
      node.lines && node.lines.length > 0
        ? node.lines
        : [
            {
              speaker: node.speaker,
              side: defaultSide,
              portrait: node.portrait,
              expression: node.expression,
              text: node.text,
            },
          ];

    // Configure overlapping busts: Sela on the left, NPC on the right (if present)
    const npcPortrait =
      node.npcPortrait ??
      this.dlgLines.find((l) => l.side === 'right' && l.portrait)?.portrait ??
      (defaultSide === 'right' ? node.portrait : undefined);

    this.dlgPortraitLeftImg.src = 'assets/ui/portrait_sela.png';
    this.dlgPortraitLeftImg.alt = 'Sela';
    this.dlgPortraitLeft.classList.remove('hidden');

    if (npcPortrait && !npcPortrait.includes('sela')) {
      this.dlgPortraitRightImg.src = npcPortrait;
      this.dlgPortraitRightImg.alt = node.speaker;
      this.dlgPortraitRight.classList.remove('hidden');
    } else {
      this.dlgPortraitRight.classList.add('hidden');
      this.dlgPortraitRight.classList.remove('speaking', 'listening');
    }

    // Populate choices (kept hidden until the final line finishes typing)
    this.dlgChoices.innerHTML = '';
    this.dlgChoices.classList.add('hidden');
    this.dlgVisibleChoices = [];
    this.dlgFocusIdx = 0;

    node.choices.forEach((choice, idx) => {
      if (choice.condition && !choice.condition(progress)) return;
      const visIdx = this.dlgVisibleChoices.length;
      this.dlgVisibleChoices.push(idx);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `dlg-choice-btn${visIdx === 0 ? ' focused' : ''}`;
      btn.innerHTML = `${psGlyph('cross')} <span>${choice.label}</span>`;
      btn.addEventListener('mouseenter', () => {
        this.dlgFocusIdx = visIdx;
        this.syncDialogueFocus();
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.dlgLockoutTimer > 0) return;
        this.cb.onDialogueChoice(idx);
      });
      this.dlgChoices.appendChild(btn);
    });

    this.dlgLayer.classList.add('visible');
    this.showDialogueLine(0);
  }

  private showDialogueLine(index: number): void {
    const line = this.dlgLines[index];
    if (!line || !this.dlgProgress) return;
    this.dlgLineIdx = index;

    const exprLabels: Record<string, string> = {
      solemne: 'Solemne',
      serio: 'Serio',
      cauteloso: 'Cauteloso',
      inquieto: 'Inquieto',
      severo: 'Severo',
      reverente: 'Reverente',
    };

    this.dlgSpeaker.textContent = line.speaker;
    this.dlgNamePlate.setAttribute('data-side', line.side);
    const expr = line.expression ?? 'solemne';
    this.dlgExprBadge.textContent = exprLabels[expr] ?? 'Solemne';

    // Update portrait textures if a line specifies a custom portrait
    if (line.side === 'left' && line.portrait) {
      this.dlgPortraitLeftImg.src = line.portrait;
    } else if (line.side === 'right' && line.portrait) {
      this.dlgPortraitRightImg.src = line.portrait;
      this.dlgPortraitRight.classList.remove('hidden');
    }

    // Active speaker focus: active rises & brightens (Color.WHITE); inactive dims & lowers
    const hasRight = !this.dlgPortraitRight.classList.contains('hidden');
    if (line.side === 'left') {
      this.dlgPortraitLeft.classList.add('speaking');
      this.dlgPortraitLeft.classList.remove('listening');
      if (hasRight) {
        this.dlgPortraitRight.classList.add('listening');
        this.dlgPortraitRight.classList.remove('speaking');
      }
    } else {
      this.dlgPortraitLeft.classList.add('listening');
      this.dlgPortraitLeft.classList.remove('speaking');
      if (hasRight) {
        this.dlgPortraitRight.classList.add('speaking');
        this.dlgPortraitRight.classList.remove('listening');
      }
    }

    // Format rich text preserving gold/blue quest highlights
    this.dlgFormattedHtml = formatRichText(line.text, this.dlgProgress);
    this.dlgTotalChars = this.countPlainChars(this.dlgFormattedHtml);
    this.dlgRevealedChars = 0;
    this.dlgTypeAccum = 0;
    this.dlgCharsSinceTick = 0;
    this.dlgTyping = this.dlgTotalChars > 0;
    this.dlgAutoTimer = 0;

    // Record in session dialogue history
    this.dlgHistory.push({
      speaker: line.speaker,
      side: line.side,
      html: this.dlgFormattedHtml,
    });
    if (this.dlgHistory.length > 40) {
      this.dlgHistory.shift();
    }

    // Hide choices until final line finishes typing
    this.dlgChoices.classList.add('hidden');
    this.renderTypewriterText(this.dlgFormattedHtml, 0, false);

    if (this.dlgLines.length > 1) {
      this.dlgFooterProgress.textContent = `Línea ${index + 1} / ${this.dlgLines.length}`;
    } else {
      this.dlgFooterProgress.textContent = '';
    }
    this.syncDialogueFooterPrompts();

    if (!this.dlgTyping) {
      this.finishCurrentDialogueLine();
    }
  }

  private countPlainChars(html: string): number {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    return (tpl.content.textContent ?? '').length;
  }

  private getPlainCharAt(html: string, idx: number): string {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    const text = tpl.content.textContent ?? '';
    return text[idx] ?? '';
  }

  private renderTypewriterText(formattedHtml: string, revealCount: number, showCaret: boolean): void {
    const tpl = document.createElement('template');
    tpl.innerHTML = formattedHtml;
    let remaining = Math.max(0, revealCount);

    const walk = (node: Node): void => {
      if (node.nodeType === Node.TEXT_NODE) {
        const val = node.nodeValue ?? '';
        if (remaining >= val.length) {
          remaining -= val.length;
          return;
        }
        const vis = val.slice(0, remaining);
        const hid = val.slice(remaining);
        remaining = 0;
        const frag = document.createDocumentFragment();
        if (vis) frag.appendChild(document.createTextNode(vis));
        if (hid) {
          const span = document.createElement('span');
          span.className = 'tw-hid';
          span.textContent = hid;
          frag.appendChild(span);
        }
        node.parentNode?.replaceChild(frag, node);
        return;
      }
      const children = Array.from(node.childNodes);
      for (const child of children) {
        walk(child);
      }
    };

    walk(tpl.content);
    this.dlgText.innerHTML = '';
    this.dlgText.appendChild(tpl.content);

    if (showCaret) {
      const caret = document.createElement('span');
      caret.className = 'dlg-continue-caret';
      caret.setAttribute('aria-hidden', 'true');
      caret.textContent = '◆';
      this.dlgText.appendChild(caret);
    }
  }

  private finishCurrentDialogueLine(): void {
    this.dlgTyping = false;
    this.dlgRevealedChars = this.dlgTotalChars;
    const isLastLine = this.dlgLineIdx >= this.dlgLines.length - 1;
    const showChoices = isLastLine && this.dlgVisibleChoices.length > 0;

    this.renderTypewriterText(this.dlgFormattedHtml, this.dlgTotalChars, !showChoices);

    if (showChoices) {
      this.dlgChoices.classList.remove('hidden');
      this.syncDialogueFocus();
    } else if (this.dlgAutoAdvance && !isLastLine) {
      // Scale auto-advance pause gently by line length (1.1s..2.1s)
      this.dlgAutoTimer = Math.max(1.1, Math.min(2.1, 0.75 + this.dlgTotalChars * 0.014));
    }

    this.syncDialogueFooterPrompts();
  }

  tickDialogue(dt: number): void {
    if (!this.dlgActive) return;

    if (this.dlgLockoutTimer > 0) {
      this.dlgLockoutTimer = Math.max(0, this.dlgLockoutTimer - dt);
    }

    if (this.dlgHistoryOpen) return;

    if (this.dlgTyping) {
      const charsPerSec = 52;
      this.dlgTypeAccum += dt * charsPerSec;
      const step = Math.floor(this.dlgTypeAccum);
      if (step > 0) {
        this.dlgTypeAccum -= step;
        const prev = this.dlgRevealedChars;
        this.dlgRevealedChars = Math.min(this.dlgTotalChars, this.dlgRevealedChars + step);

        // Subtle dry/mineral click every 3 non-whitespace characters (avoiding per-letter spam)
        for (let i = prev; i < this.dlgRevealedChars; i++) {
          const ch = this.getPlainCharAt(this.dlgFormattedHtml, i);
          if (ch && !/\s/.test(ch)) {
            this.dlgCharsSinceTick += 1;
            if (this.dlgCharsSinceTick >= 3) {
              this.dlgCharsSinceTick = 0;
              this.cb.onDialogueTick?.();
            }
          }
        }

        if (this.dlgRevealedChars >= this.dlgTotalChars) {
          this.finishCurrentDialogueLine();
        } else {
          this.renderTypewriterText(this.dlgFormattedHtml, this.dlgRevealedChars, false);
        }
      }
      return;
    }

    // Auto-advance on completed non-final lines
    if (this.dlgAutoAdvance && this.dlgLineIdx < this.dlgLines.length - 1) {
      this.dlgAutoTimer -= dt;
      if (this.dlgAutoTimer <= 0) {
        this.showDialogueLine(this.dlgLineIdx + 1);
      }
    }
  }

  private syncDialogueFooterPrompts(): void {
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches;
    const isLastLine = this.dlgLineIdx >= this.dlgLines.length - 1;
    const choicesVisible = !this.dlgTyping && isLastLine && this.dlgVisibleChoices.length > 0;

    if (this.dlgTyping) {
      this.dlgFooterPrompts.innerHTML = isCoarse
        ? `<span class="prompt-item">Toca para completar</span>`
        : `<span class="prompt-item">${psGlyph('cross')} / E Completar</span><span class="prompt-item">${psGlyph('circle')} Cerrar</span>`;
    } else if (choicesVisible) {
      this.dlgFooterPrompts.innerHTML = isCoarse
        ? `<span class="prompt-item">Toca una opción</span>`
        : `<span class="prompt-item">${psGlyph('dpad')} Elegir</span><span class="prompt-item">${psGlyph('cross')} Confirmar</span><span class="prompt-item">${psGlyph('circle')} Cerrar</span>`;
    } else {
      this.dlgFooterPrompts.innerHTML = isCoarse
        ? `<span class="prompt-item">Toca para continuar</span>`
        : `<span class="prompt-item">${psGlyph('cross')} / E Siguiente</span><span class="prompt-item">${psGlyph('circle')} Cerrar</span>`;
    }
  }

  private syncDialogueFocus(): void {
    const btns = Array.from(this.dlgChoices.querySelectorAll<HTMLButtonElement>('.dlg-choice-btn'));
    if (btns.length === 0) return;
    this.dlgFocusIdx = ((this.dlgFocusIdx % btns.length) + btns.length) % btns.length;
    btns.forEach((b, i) => b.classList.toggle('focused', i === this.dlgFocusIdx));
  }

  navigateDialogue(delta: number): void {
    if (!this.dlgActive || this.dlgHistoryOpen) return;
    if (this.dlgTyping || this.dlgChoices.classList.contains('hidden')) return;
    this.dlgFocusIdx += delta;
    this.cb.onUiSfx('move');
    this.syncDialogueFocus();
  }

  handleDialogueAccept(): void {
    if (!this.dlgActive) return;
    if (this.dlgHistoryOpen) {
      this.closeDialogueHistory();
      return;
    }
    // Block accidental advance for the first 0.12s after opening
    if (this.dlgLockoutTimer > 0) return;

    // If typewriter is running -> complete line immediately
    if (this.dlgTyping) {
      this.finishCurrentDialogueLine();
      return;
    }

    // If more lines remain in this node -> advance to next line
    if (this.dlgLineIdx < this.dlgLines.length - 1) {
      this.cb.onUiSfx('move');
      this.showDialogueLine(this.dlgLineIdx + 1);
      return;
    }

    // Otherwise confirm the focused choice or close dialogue
    const choiceIdx = this.dlgVisibleChoices[this.dlgFocusIdx];
    if (choiceIdx !== undefined) {
      this.cb.onDialogueChoice(choiceIdx);
    } else {
      this.cb.onCloseDialogue();
    }
  }

  confirmDialogue(): void {
    this.handleDialogueAccept();
  }

  toggleDialogueAuto(): void {
    this.dlgAutoAdvance = !this.dlgAutoAdvance;
    this.dlgBtnAuto.classList.toggle('active', this.dlgAutoAdvance);
    this.dlgBtnAuto.setAttribute('aria-pressed', String(this.dlgAutoAdvance));
    this.cb.onUiSfx('move');
    if (this.dlgAutoAdvance && !this.dlgTyping && this.dlgLineIdx < this.dlgLines.length - 1) {
      this.dlgAutoTimer = 0.85;
    }
  }

  toggleDialogueHistory(): void {
    if (this.dlgHistoryOpen) {
      this.closeDialogueHistory();
    } else {
      this.openDialogueHistory();
    }
  }

  private openDialogueHistory(): void {
    this.dlgHistoryOpen = true;
    this.dlgBtnLog.classList.add('active');
    this.cb.onUiSfx('move');
    if (this.dlgHistory.length === 0) {
      this.dlgHistoryList.innerHTML = `<p class="dlg-history-text">Aún no hay líneas registradas.</p>`;
    } else {
      this.dlgHistoryList.innerHTML = this.dlgHistory
        .map(
          (entry) => `
            <div class="dlg-history-entry">
              <div class="dlg-history-speaker${entry.side === 'left' ? ' is-sela' : ''}">${entry.speaker}</div>
              <p class="dlg-history-text">${entry.html}</p>
            </div>
          `
        )
        .join('');
    }
    this.dlgHistoryModal.classList.add('visible');
    this.dlgHistoryList.scrollTop = this.dlgHistoryList.scrollHeight;
  }

  closeDialogueHistory(playSfx = true): void {
    if (!this.dlgHistoryOpen) return;
    this.dlgHistoryOpen = false;
    this.dlgBtnLog.classList.remove('active');
    this.dlgHistoryModal.classList.remove('visible');
    if (playSfx) this.cb.onUiSfx('cancel');
  }

  /* =========================================================================
     DARK-FANTASY FULL-SCREEN MENU (matching pantalla_de_inventario.jpeg)
     ========================================================================= */
  isMapTabActive(): boolean {
    return this.menuModal.classList.contains('visible') && this.activeMenuTab === 'map';
  }

  isControlsDiagramActive(): boolean {
    return (
      this.menuModal.classList.contains('visible') &&
      this.activeMenuTab === 'system' &&
      this.controlsDiagramFocused
    );
  }

  tickMenuVisuals(dt: number): void {
    if (this.isMapTabActive() && this.map25dView) {
      this.map25dView.tick(dt);
    }
  }

  moveMapCursor(dx: number, dy: number): void {
    if (!this.isMapTabActive() || !this.map25dView) return;
    this.map25dView.moveCursorStep(dx, dy);
  }

  moveMapCursorAnalog(ax: number, ay: number, dt: number): void {
    if (!this.isMapTabActive() || !this.map25dView) return;
    this.map25dView.moveCursorAnalog(ax, ay, dt);
  }

  handleControlsGamepadButton(btnId: PsButtonId): boolean {
    if (!this.isControlsDiagramActive()) return false;
    const consumed = this.controllerDiagram.handleDirectGamepadButton(btnId);
    if (consumed) {
      this.renderMenuSelection();
    }
    return consumed;
  }

  /** Returns true if Cancel (O / Esc) was consumed by a sub-mode instead of closing the whole menu. */
  handleMenuCancel(): boolean {
    if (this.isControlsDiagramActive()) {
      if (this.controllerDiagram.cancel()) {
        this.renderMenuSelection();
        return true;
      }
      this.controlsDiagramFocused = false;
      this.cb.onUiSfx('cancel');
      this.renderMenuSelection();
      return true;
    }
    return false;
  }

  setMenuTab(tab: MenuTabId): void {
    this.activeMenuTab = tab;
    if (tab === 'journal') {
      this.journalSubCat = 'pending';
    }
    this.menuSelectedIdx = 0;
    this.controlsDiagramFocused = false;
    this.refreshMenuView();
  }

  cycleMenuTab(delta: number): void {
    const cur = MENU_TAB_ORDER.indexOf(this.activeMenuTab);
    const next = (cur + delta + MENU_TAB_ORDER.length) % MENU_TAB_ORDER.length;
    this.setMenuTab(MENU_TAB_ORDER[next]);
  }

  cycleMenuSubCat(delta: number): void {
    if (this.activeMenuTab === 'equipment') {
      const cats: EquipSubCat[] = ['weapons', 'armor', 'accessory'];
      const next = (cats.indexOf(this.equipSubCat) + delta + cats.length) % cats.length;
      this.equipSubCat = cats[next];
      this.menuSelectedIdx = 0;
      this.cb.onUiSfx('move');
      this.refreshMenuView();
    } else if (this.activeMenuTab === 'inventory') {
      const cats: InvSubCat[] = ['all', 'consumable', 'material', 'key'];
      const next = (cats.indexOf(this.invSubCat) + delta + cats.length) % cats.length;
      this.invSubCat = cats[next];
      this.menuSelectedIdx = 0;
      this.cb.onUiSfx('move');
      this.refreshMenuView();
    } else if (this.activeMenuTab === 'journal') {
      const cats: JournalSubCat[] = ['pending', 'completed', 'all'];
      const next = (cats.indexOf(this.journalSubCat) + delta + cats.length) % cats.length;
      this.journalSubCat = cats[next];
      this.menuSelectedIdx = 0;
      this.cb.onUiSfx('move');
      this.refreshMenuView();
    }
  }

  navigateMenu(delta: number): void {
    if (this.activeMenuTab === 'map') {
      this.moveMapCursor(0, delta);
      return;
    }
    if (this.isControlsDiagramActive()) {
      this.controllerDiagram.navigate(0, delta);
      this.renderMenuSelection();
      return;
    }
    if (this.menuEntries.length === 0) return;
    this.menuSelectedIdx =
      ((this.menuSelectedIdx + delta) % this.menuEntries.length + this.menuEntries.length) %
      this.menuEntries.length;
    this.cb.onUiSfx('move');
    this.renderMenuSelection();
  }

  adjustMenuHorizontal(delta: number): void {
    if (this.activeMenuTab === 'map') {
      this.moveMapCursor(delta, 0);
      return;
    }
    if (this.isControlsDiagramActive()) {
      this.controllerDiagram.navigate(delta, 0);
      this.renderMenuSelection();
      return;
    }
    const entry = this.menuEntries[this.menuSelectedIdx];
    if (entry && delta < 0 && entry.onLeft) entry.onLeft();
    else if (entry && delta > 0 && entry.onRight) entry.onRight();
    else this.cycleMenuSubCat(delta);
  }

  confirmMenuPrimary(): void {
    if (this.activeMenuTab === 'map') {
      this.map25dView?.confirmFastTravel();
      return;
    }
    if (this.isControlsDiagramActive()) {
      this.controllerDiagram.confirm();
      this.renderMenuSelection();
      return;
    }
    const entry = this.menuEntries[this.menuSelectedIdx];
    if (entry && !entry.primaryDisabled && entry.onPrimary) {
      entry.onPrimary();
    }
  }

  triggerMenuSort(): void {
    if (this.activeMenuTab === 'map') return;
    if (this.isControlsDiagramActive()) {
      this.controllerDiagram.saveChanges();
      this.renderMenuSelection();
      return;
    }
    const modes: SortMode[] = ['default', 'name', 'power'];
    this.sortMode = modes[(modes.indexOf(this.sortMode) + 1) % modes.length];
    const labels: Record<SortMode, string> = {
      default: 'Orden: Por defecto',
      name: 'Orden: Alfabético',
      power: 'Orden: Poder / Valor',
    };
    this.cb.onUiSfx('move');
    this.toast(labels[this.sortMode], 1.4);
    this.refreshMenuView();
  }

  triggerMenuTriangle(): void {
    if (this.isControlsDiagramActive()) {
      this.controllerDiagram.restoreDefaults();
      this.renderMenuSelection();
      return;
    }
    const entry = this.menuEntries[this.menuSelectedIdx];
    if (entry?.onTriangle) {
      entry.onTriangle();
    }
  }

  showMenu(
    visible: boolean,
    p: PersistentProgress,
    inBattle: boolean,
    tab?: MenuTabId,
    custodianCombat = false
  ): void {
    this.lastProgress = p;
    this.lastInBattle = inBattle;
    this.lastCustodianCombat = custodianCombat;
    if (tab) {
      this.activeMenuTab = tab;
      this.menuSelectedIdx = 0;
    }
    if (visible && this.activeMenuTab === 'journal') {
      this.journalSubCat = 'pending';
      this.menuSelectedIdx = 0;
    }
    if (!visible) {
      this.controlsDiagramFocused = false;
      this.menuMiddleEl.classList.remove('map-mode', 'controls-mode');
    }
    this.menuModal.classList.toggle('visible', visible);
    if (!visible) return;
    this.refreshMenuView();
  }

  private renderBottomStats(container: HTMLElement, p: PersistentProgress): void {
    const stats = this.cb.getComputedStats();
    container.innerHTML = `
      <div class="rpg-stat-block">
        <span class="rpg-stat-label">Vitalidad</span>
        <span class="rpg-stat-diamond">${uiIcon('heart', '13px')}</span>
        <span class="rpg-stat-value">${Math.ceil(p.hp)}/${p.maxHp}</span>
      </div>
      <div class="rpg-stat-block">
        <span class="rpg-stat-label">Ataque</span>
        <span class="rpg-stat-diamond">${uiIcon('sword', '13px')}</span>
        <span class="rpg-stat-value">${stats.atk}</span>
      </div>
      <div class="rpg-stat-block">
        <span class="rpg-stat-label">Defensa</span>
        <span class="rpg-stat-diamond">${uiIcon('shield', '13px')}</span>
        <span class="rpg-stat-value">${stats.def}</span>
      </div>
      <div class="rpg-stat-block">
        <span class="rpg-stat-label">Resonancia</span>
        <span class="rpg-stat-diamond">${uiIcon('resonance', '13px')}</span>
        <span class="rpg-stat-value">${stats.mag * 10}</span>
      </div>
    `;
  }

  private wrapInspector(innerHtml: string): string {
    return `
      <div class="insp-crystal top"></div>
      <div class="insp-crystal bottom"></div>
      <div class="insp-crystal left"></div>
      <div class="insp-crystal right"></div>
      <div class="insp-seal-watermark">${uiIcon('seal', '72px')}</div>
      ${innerHtml}
    `;
  }

  private refreshMenuView(): void {
    const p = this.lastProgress;
    if (!p) return;

    // Update active top tab
    this.menuTabsEl.querySelectorAll<HTMLButtonElement>('.rpg-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === this.activeMenuTab);
    });

    this.menuSectionTitle.textContent = MENU_TAB_TITLES[this.activeMenuTab];
    this.renderBottomStats(this.menuBottomStats, p);
    this.menuSubbar.innerHTML = '';
    this.menuEntries = [];

    const isMap = this.activeMenuTab === 'map';
    this.menuMiddleEl.classList.toggle('map-mode', isMap);
    if (!isMap) {
      this.map25dView = null;
    }

    if (this.activeMenuTab === 'equipment') {
      this.buildEquipmentTab(p);
    } else if (this.activeMenuTab === 'inventory') {
      this.buildInventoryTab(p);
    } else if (this.activeMenuTab === 'skills') {
      this.buildSkillsTab(p);
    } else if (this.activeMenuTab === 'craft') {
      this.buildCraftTab(p);
    } else if (this.activeMenuTab === 'attributes') {
      this.buildAttributesTab(p);
    } else if (this.activeMenuTab === 'journal') {
      this.buildJournalTab(p);
    } else if (this.activeMenuTab === 'map') {
      this.buildMapTab(p);
      return;
    } else if (this.activeMenuTab === 'system') {
      this.buildSystemTab();
    }

    if (this.menuSelectedIdx >= this.menuEntries.length) {
      this.menuSelectedIdx = Math.max(0, this.menuEntries.length - 1);
    }

    this.renderMenuListAndSelection();
  }

  private sortEntries(entries: ListEntry[]): ListEntry[] {
    if (this.sortMode === 'name') {
      return [...entries].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    }
    if (this.sortMode === 'power') {
      return [...entries].sort((a, b) => (b.sortValue ?? 0) - (a.sortValue ?? 0));
    }
    return entries;
  }

  private buildEquipmentTab(p: PersistentProgress): void {
    const catLabels: Record<EquipSubCat, string> = {
      weapons: '> Filos',
      armor: '> Armaduras',
      accessory: '> Reliquias y Anillos',
    };
    this.menuSubbar.innerHTML = `
      <div class="rpg-subbar-label">${catLabels[this.equipSubCat]}</div>
      <div class="rpg-slot-icons">
        ${psGlyph('l2')}
        <button class="rpg-slot-btn ${this.equipSubCat === 'weapons' ? 'active' : ''}" data-cat="weapons" type="button" title="Filos">${uiIcon('sword', '20px')}</button>
        <button class="rpg-slot-btn ${this.equipSubCat === 'armor' ? 'active' : ''}" data-cat="armor" type="button" title="Armaduras">${uiIcon('belt', '20px')}</button>
        <button class="rpg-slot-btn ${this.equipSubCat === 'accessory' ? 'active' : ''}" data-cat="accessory" type="button" title="Reliquias">${uiIcon('ring', '20px')}</button>
        ${psGlyph('r2')}
      </div>
    `;
    this.menuSubbar.querySelectorAll<HTMLButtonElement>('.rpg-slot-btn').forEach((b) => {
      b.addEventListener('click', () => {
        this.equipSubCat = b.dataset.cat as EquipSubCat;
        this.menuSelectedIdx = 0;
        this.refreshMenuView();
      });
    });

    const equippedSheet = getArmorSpriteSheet(p.equippedArmor);
    const entries: ListEntry[] = [];
    if (this.equipSubCat === 'weapons') {
      for (const wid of p.unlockedWeapons) {
        const w = WEAPONS[wid];
        if (!w) continue;
        const equipped = p.equippedWeapon === wid;
        const ip = calculateEquipmentIP({ atk: w.atk, mag: w.mag, spd: w.spd });
        const tierLabel = TIER_SHORT_LABELS[w.tier as ProgressionTier];
        const tierCol = TIER_COLORS[w.tier as ProgressionTier];
        entries.push({
          id: wid,
          name: w.name,
          sub: `${tierLabel} · IP ${ip} · ATK +${w.atk}${w.mag ? ` · MAG +${w.mag}` : ''}${w.spd ? ` · VEL +${w.spd}` : ''}`,
          badge: equipped ? 'Equipada' : `IP ${ip}`,
          badgeGold: equipped,
          icon: w.icon,
          sortValue: ip,
          primaryLabel: equipped ? 'Equipada' : 'Equipar',
          primaryDisabled: equipped,
          onPrimary: () => this.cb.onEquipWeapon(wid),
          renderInspector: () =>
            this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box"><img src="${w.icon}" alt="${w.name}"></div>
                <div class="insp-title-block">
                  <h3 class="insp-name">${w.name}</h3>
                  <div class="insp-type"><span style="color:${tierCol};font-weight:700;">${tierLabel}</span> · ${ELEMENT_LABELS_ES[w.element]} · Poder (IP) <strong>${ip}</strong></div>
                </div>
                <div class="insp-sela-preview" title="Aspecto actual de Sela">
                  <div class="insp-sela-sprite" style="background-image:url('${equippedSheet}')"></div>
                </div>
              </div>
              <div class="insp-stats-row">
                <span class="insp-stat">${uiIcon('sword', '18px')} ${12 + w.atk}</span>
                <span class="insp-stat">${uiIcon('resonance', '18px')} ${w.mag}</span>
                <span class="insp-stat">${uiIcon('speed', '18px')} ${w.spd}</span>
                <span class="insp-stat" style="color:${tierCol};">IP ${ip}</span>
              </div>
              <p class="insp-lore">${w.description}</p>
              <div class="insp-passive">${w.passive}</div>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-insp-primary type="button" ${equipped ? 'disabled' : ''}>
                  ${psGlyph('cross')} ${equipped ? 'Equipada' : 'Equipar filo'}
                </button>
              </div>
            `),
        });
      }
    } else {
      const targetSlot = this.equipSubCat === 'armor' ? 'armor' : 'accessory';
      for (const gid of p.ownedEquipment) {
        const g = EQUIPMENT[gid];
        if (!g || g.slot !== targetSlot) continue;
        const equipped = p.equippedArmor === gid || p.equippedAccessory === gid;
        const previewSheet = g.slot === 'armor' ? (g.spriteSheet ?? equippedSheet) : equippedSheet;
        const ip = calculateEquipmentIP({ def: g.def, hp: g.hpBonus, mag: g.mag, spd: g.spd });
        const tierLabel = TIER_SHORT_LABELS[g.tier as ProgressionTier];
        const tierCol = TIER_COLORS[g.tier as ProgressionTier];
        entries.push({
          id: gid,
          name: g.name,
          sub: `${tierLabel} · IP ${ip} · ${g.slot === 'armor' ? `DEF +${g.def}${g.hpBonus ? ` · PV +${g.hpBonus}` : ''}` : `MAG +${g.mag} · VEL +${g.spd}`}`,
          badge: equipped ? 'Equipado' : `IP ${ip}`,
          badgeGold: equipped,
          icon: g.icon,
          sortValue: ip,
          primaryLabel: equipped ? 'Equipado' : 'Equipar',
          primaryDisabled: equipped,
          onPrimary: () => this.cb.onEquipGear(gid),
          renderInspector: () =>
            this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box"><img src="${g.icon}" alt="${g.name}"></div>
                <div class="insp-title-block">
                  <h3 class="insp-name">${g.name}</h3>
                  <div class="insp-type"><span style="color:${tierCol};font-weight:700;">${tierLabel}</span> · ${g.slot === 'armor' ? 'Armadura' : 'Reliquia'} · IP <strong>${ip}</strong></div>
                </div>
                <div class="insp-sela-preview" title="Vista previa de Sela">
                  <div class="insp-sela-sprite" style="background-image:url('${previewSheet}')"></div>
                </div>
              </div>
              <div class="insp-stats-row">
                <span class="insp-stat">${uiIcon('shield', '18px')} ${g.def}</span>
                <span class="insp-stat">${uiIcon('heart', '18px')} +${g.hpBonus}</span>
                <span class="insp-stat">${uiIcon('resonance', '18px')} +${g.mag}</span>
                <span class="insp-stat">${uiIcon('speed', '18px')} +${g.spd}</span>
                <span class="insp-stat" style="color:${tierCol};">IP ${ip}</span>
              </div>
              <p class="insp-lore">${g.description}</p>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-insp-primary type="button" ${equipped ? 'disabled' : ''}>
                  ${psGlyph('cross')} ${equipped ? 'Equipado' : 'Equipar'}
                </button>
              </div>
            `),
        });
      }
    }
    this.menuEntries = this.sortEntries(entries);
  }

  private buildInventoryTab(p: PersistentProgress): void {
    const catLabels: Record<InvSubCat, string> = {
      all: '> Todos los objetos',
      consumable: '> Consumibles',
      material: '> Materiales',
      key: '> Objetos clave',
    };
    this.menuSubbar.innerHTML = `
      <div class="rpg-subbar-label">${catLabels[this.invSubCat]}</div>
      <div class="rpg-slot-icons">
        ${psGlyph('l2')}
        <button class="rpg-slot-btn ${this.invSubCat === 'all' ? 'active' : ''}" data-cat="all" type="button">Todos</button>
        <button class="rpg-slot-btn ${this.invSubCat === 'consumable' ? 'active' : ''}" data-cat="consumable" type="button">${uiIcon('potion', '18px')}</button>
        <button class="rpg-slot-btn ${this.invSubCat === 'material' ? 'active' : ''}" data-cat="material" type="button">${uiIcon('resonance', '18px')}</button>
        <button class="rpg-slot-btn ${this.invSubCat === 'key' ? 'active' : ''}" data-cat="key" type="button">${uiIcon('amulet', '18px')}</button>
        ${psGlyph('r2')}
      </div>
    `;
    this.menuSubbar.querySelectorAll<HTMLButtonElement>('.rpg-slot-btn').forEach((b) => {
      b.addEventListener('click', () => {
        this.invSubCat = b.dataset.cat as InvSubCat;
        this.menuSelectedIdx = 0;
        this.refreshMenuView();
      });
    });

    const faceGlyphs: Array<'circle' | 'triangle' | 'square' | 'cross'> = ['circle', 'triangle', 'square', 'cross'];
    const quickItems = p.quickItems && p.quickItems.length === 4 ? p.quickItems : [];
    const entries: ListEntry[] = [];
    for (const [id, qty] of Object.entries(p.inventory)) {
      if (qty <= 0) continue;
      const def = ITEMS[id];
      if (!def) continue;
      if (this.invSubCat !== 'all' && def.category !== this.invSubCat) continue;
      const canUse = def.category === 'consumable' && (!def.battleOnly || this.lastInBattle);
      const quickIdx = quickItems.indexOf(id);
      const catEs =
        def.category === 'consumable' ? 'Consumible' : def.category === 'material' ? 'Material' : 'Objeto Clave';
      entries.push({
        id,
        name: def.name,
        sub: quickIdx >= 0 ? `${catEs} · Acceso rápido ${quickIdx + 1}` : catEs,
        badge: `×${qty}`,
        badgeGold: def.category === 'key',
        icon: def.icon,
        sortValue: qty,
        primaryLabel: def.category === 'consumable' ? (canUse ? 'Usar' : 'Solo batalla') : undefined,
        primaryDisabled: !canUse,
        onPrimary: canUse ? () => this.cb.onUseItem(id) : undefined,
        renderInspector: () =>
          this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box"><img src="${def.icon}" alt="${def.name}"></div>
              <div class="insp-title-block">
                <h3 class="insp-name">${def.name}</h3>
                <div class="insp-type">${catEs} · Cantidad: ${qty}</div>
              </div>
            </div>
            <div class="insp-stats-row">
              <span class="insp-stat">${uiIcon('coins', '18px')} ${
                getItemSellPrice(def) > 0
                  ? `${getItemSellPrice(def)} m. (${def.category === 'material' ? '90 % valor' : '25 % valor'})`
                  : 'No vendible'
              }</span>
            </div>
            <p class="insp-lore">${def.description}</p>
            ${
              def.category === 'consumable'
                ? `<div class="insp-actions">
                    <button class="rpg-action-btn" data-insp-primary type="button" ${canUse ? '' : 'disabled'}>
                      ${psGlyph('cross')} ${canUse ? 'Usar objeto' : 'Solo en batalla'}
                    </button>
                  </div>
                  <div class="insp-actions" style="margin-top:6px;">
                    ${[0, 1, 2, 3]
                      .map(
                        (s) => `
                      <button class="rpg-action-btn" data-assign-quick-item="${s}" type="button" ${quickItems[s] === id ? 'disabled' : ''}>
                        ${psGlyph('r1')}+${psGlyph(faceGlyphs[s])} [${s + 5}]
                      </button>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
          `),
      });
    }
    this.menuEntries = this.sortEntries(entries);
  }

  private buildSkillsTab(p: PersistentProgress): void {
    const faceGlyphs: Array<'circle' | 'triangle' | 'square' | 'cross'> = ['circle', 'triangle', 'square', 'cross'];
    const stats = this.cb.getComputedStats();
    this.menuSubbar.innerHTML = `
      <div class="rpg-subbar-label">> Ranura activa: [${this.skillAssignSlot + 1}] ${psGlyph('l1')}+${psGlyph(faceGlyphs[this.skillAssignSlot])} (Usa ← / → para cambiar ranura)</div>
    `;

    const entries: ListEntry[] = ALL_SPELL_IDS.map((sid) => {
      const sp = SPELLS[sid];
      const theme = this.getSpellCardTheme(sid);
      const elemName = ELEMENT_LABELS_ES[sp.element] ?? sp.element;
      const eqIdx = p.equippedSpells.indexOf(sid);
      const tierLabel = TIER_SHORT_LABELS[sp.tier as ProgressionTier];
      const tierCol = TIER_COLORS[sp.tier as ProgressionTier];
      const tierMult = getTierMultiplier(sp.tier);
      const estEffect =
        sp.power > 0
          ? calculateAbilityEffect(
              { tier: sp.tier as ProgressionTier, basePower: sp.power, weightMag: sp.weightMag, weightAtk: sp.weightAtk },
              stats.mag,
              stats.atk,
              false
            )
          : 0;
      const meetsMag = stats.mag >= sp.minMagReq;
      const meetsAtk = stats.atk >= sp.minAtkReq;
      const reqText =
        sp.minMagReq > 0
          ? `Req. MAG ${sp.minMagReq} (${meetsMag ? 'Cumplido' : `Actual ${stats.mag}`})`
          : sp.minAtkReq > 0
          ? `Req. ATK ${sp.minAtkReq} (${meetsAtk ? 'Cumplido' : `Actual ${stats.atk}`})`
          : 'Sin requisito';
      return {
        id: sid,
        name: sp.name,
        sub: `${tierLabel} · ${sp.atbCost.toFixed(1)} ATB · ${elemName}`,
        badge: eqIdx >= 0 ? `Ranura ${eqIdx + 1}` : `×${tierMult.toFixed(2)}`,
        badgeGold: eqIdx >= 0,
        icon: theme.icon,
        sortValue: estEffect || sp.tier * 10,
        primaryLabel: `Asignar a [${this.skillAssignSlot + 1}]`,
        onPrimary: () => this.cb.onAssignSpell(sid, this.skillAssignSlot),
        onLeft: () => {
          this.skillAssignSlot = (this.skillAssignSlot + 3) % 4;
          this.refreshMenuView();
        },
        onRight: () => {
          this.skillAssignSlot = (this.skillAssignSlot + 1) % 4;
          this.refreshMenuView();
        },
        renderInspector: () =>
          this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box"><img src="${theme.icon}" alt="${sp.name}"></div>
              <div class="insp-title-block">
                <h3 class="insp-name">${sp.name}</h3>
                <div class="insp-type"><span style="color:${tierCol};font-weight:700;">${tierLabel}</span> · Coste ${sp.atbCost.toFixed(1)} ATB · M_T ×${tierMult.toFixed(2)}</div>
              </div>
            </div>
            <div class="insp-stats-row">
              <span class="insp-stat">${uiIcon('sword', '18px')} ${estEffect > 0 ? `Efecto ~${estEffect}` : 'Utilidad'}</span>
              <span class="insp-stat">${uiIcon('resonance', '18px')} ${elemName}</span>
              <span class="insp-stat" style="color:${meetsMag && meetsAtk ? '#88e8a8' : '#f0b868'};">${reqText}</span>
            </div>
            <p class="insp-lore">${sp.description}</p>
            <div class="insp-actions">
              ${[0, 1, 2, 3]
                .map(
                  (s) => `
                <button class="rpg-action-btn" data-assign-slot="${s}" type="button" ${p.equippedSpells[s] === sid ? 'disabled' : ''}>
                  ${psGlyph('l1')}+${psGlyph(faceGlyphs[s])} [${s + 1}]
                </button>`
                )
                .join('')}
            </div>
          `),
      };
    });
    this.menuEntries = this.sortEntries(entries);
  }

  private buildCraftEntries(p: PersistentProgress, buttonAttr: 'data-insp-primary' | 'data-shop-primary'): ListEntry[] {
    return CRAFT_RECIPES.map((rec: CraftRecipeDef) => {
      const check = canCraftRecipe(rec, p.coins, p.inventory, p.unlockedWeapons, p.ownedEquipment);
      const tierLabel = TIER_SHORT_LABELS[rec.tier];
      const tierCol = TIER_COLORS[rec.tier];
      const matLines = Object.entries(rec.requiredMaterials)
        .map(([matId, needed]) => {
          const owned = p.inventory[matId] ?? 0;
          const matName = ITEMS[matId]?.name ?? matId;
          const okCol = owned >= needed ? '#88e8a8' : '#ff8a8a';
          return `<span style="color:${okCol};">${matName}: ${owned}/${needed}</span>`;
        })
        .join(' · ');

      let resultIpText = '';
      if (rec.resultKind === 'weapon') {
        const w = WEAPONS[rec.resultId as WeaponId];
        if (w) {
          const ip = calculateEquipmentIP({ atk: w.atk, mag: w.mag, spd: w.spd });
          resultIpText = ` · IP ${ip}`;
        }
      } else if (rec.resultKind === 'equip') {
        const eq = EQUIPMENT[rec.resultId as ArmorId | AccessoryId];
        if (eq) {
          const ip = calculateEquipmentIP({ def: eq.def, hp: eq.hpBonus, mag: eq.mag, spd: eq.spd });
          resultIpText = ` · IP ${ip}`;
        }
      }

      return {
        id: rec.id,
        name: rec.name,
        sub: `${tierLabel} · ${rec.coinCost} m.${resultIpText}`,
        badge: check.ok ? 'Forjar' : check.reason === 'Faltan materiales' ? 'Faltan mat.' : `${rec.coinCost} m.`,
        badgeGold: check.ok,
        icon: rec.icon,
        sortValue: rec.tier * 100 + rec.coinCost,
        primaryLabel: check.ok ? `Forjar (${rec.coinCost} m.)` : (check.reason ?? 'No disponible'),
        primaryDisabled: !check.ok,
        onPrimary: () => this.cb.onCraftRecipe(rec.id),
        renderInspector: () =>
          this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box"><img src="${rec.icon}" alt="${rec.name}"></div>
              <div class="insp-title-block">
                <h3 class="insp-name">${rec.name}</h3>
                <div class="insp-type"><span style="color:${tierCol};font-weight:700;">${tierLabel}</span> · Coste ${rec.coinCost} monedas${resultIpText}</div>
              </div>
            </div>
            <div class="insp-stats-row">
              <span class="insp-stat">${uiIcon('coins', '18px')} ${rec.coinCost} m. (Tienes ${p.coins})</span>
            </div>
            <div class="insp-passive" style="margin-bottom:8px;"><strong>Materiales:</strong> ${matLines}</div>
            <p class="insp-lore">${rec.description}</p>
            <div class="insp-actions">
              <button class="rpg-action-btn" ${buttonAttr} type="button" ${check.ok ? '' : 'disabled'}>
                ${psGlyph('cross')} ${check.ok ? `Forjar (${rec.coinCost} m.)` : (check.reason ?? 'No disponible')}
              </button>
            </div>
          `),
      };
    });
  }

  private buildCraftTab(p: PersistentProgress): void {
    this.menuSubbar.innerHTML = `
      <div class="rpg-subbar-label">> Forja de Cuarzo (Tiers 1–5) · Monedas: ${p.coins} m.</div>
    `;
    this.menuEntries = this.sortEntries(this.buildCraftEntries(p, 'data-insp-primary'));
  }

  private buildAttributesTab(p: PersistentProgress): void {
    const stats = this.cb.getComputedStats();
    const w = WEAPONS[p.equippedWeapon];
    const arm = EQUIPMENT[p.equippedArmor];
    const acc = EQUIPMENT[p.equippedAccessory];
    const totalIP = calculateEquipmentIP({
      atk: stats.atk,
      mag: stats.mag,
      def: stats.def,
      hp: p.maxHp,
      spd: Math.round(stats.spd),
    });
    const defeated =
      (p.bossesDefeated.centinela ? 1 : 0) +
      (p.bossesDefeated.maren ? 1 : 0) +
      (p.bossesDefeated.rey_ciego ? 1 : 0);

    this.menuEntries = [
      {
        id: 'attr_sela',
        name: 'Sela · La Cuarta',
        sub: `Poder Total (IP): ${totalIP} · Monedas: ${p.coins} · Custodios: ${defeated}/3`,
        badge: `IP ${totalIP}`,
        badgeGold: true,
        renderInspector: () =>
          this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box"><img src="${w.icon}" alt="${w.name}"></div>
              <div class="insp-title-block">
                <h3 class="insp-name">Sela de Vado Ceniza</h3>
                <div class="insp-type">Poder de Equipo Total (IP): <strong>${totalIP}</strong></div>
              </div>
            </div>
            <div class="insp-stats-row">
              <span class="insp-stat">${uiIcon('heart', '18px')} ${Math.ceil(p.hp)} / ${p.maxHp}</span>
              <span class="insp-stat">${uiIcon('sword', '18px')} ${stats.atk}</span>
              <span class="insp-stat">${uiIcon('shield', '18px')} ${stats.def}</span>
              <span class="insp-stat">${uiIcon('resonance', '18px')} ${stats.mag} MAG</span>
            </div>
            <p class="insp-lore">Filo equipado: <strong>${w.name}</strong> (${TIER_SHORT_LABELS[w.tier as ProgressionTier]})<br>Armadura: <strong>${arm.name}</strong> (${TIER_SHORT_LABELS[arm.tier as ProgressionTier]})<br>Reliquia: <strong>${acc.name}</strong><br>Monedas: <strong>${p.coins}</strong></p>
          `),
      },
      {
        id: 'attr_elements',
        name: 'Rueda Elemental (×1.5)',
        sub: 'Fuego → Escarcha → Tormenta → Fuego · Sombra ↔ Cuarzo',
        renderInspector: () =>
          this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('resonance', '38px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Rueda de los 5 Elementos</h3>
                <div class="insp-type">Ventajas ×1.5 · Resistencias ×0.8 · Cuarzo/Cuarzo ×0.5</div>
              </div>
            </div>
            <p class="insp-lore">
              • <strong>Fuego → Escarcha (×1.5):</strong> Derrite Congelado en Quemadura instantánea.<br>
              • <strong>Escarcha → Tormenta (×1.5):</strong> Ralentiza y congela objetivos eléctricos.<br>
              • <strong>Tormenta → Fuego (×1.5):</strong> Aviva combustión y duplica el daño de Tambaleo.<br>
              • <strong>Sombra ↔ Cuarzo (×1.5 mutuo):</strong> Polaridad entre el Veredicto y el Cristal Madre.
            </p>
          `),
      },
      {
        id: 'attr_vigil',
        name: 'Estado de la Vigilia',
        sub: `Custodios vencidos: ${defeated} / 3`,
        renderInspector: () =>
          this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('eye', '38px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Los Tres Custodios</h3>
                <div class="insp-type">Progreso del Juramento</div>
              </div>
            </div>
            <p class="insp-lore">
              • Primer Custodio (Centinela de Cuarzo): <strong>${p.bossesDefeated.centinela ? 'Derrotado' : 'En vigilia'}</strong><br>
              • Segunda Custodia (Maren de la Sima): <strong>${p.bossesDefeated.maren ? 'Derrotada' : 'En espera'}</strong><br>
              • Tercer Custodio (El Rey Ciego): <strong>${p.bossesDefeated.rey_ciego ? 'Derrotado' : 'En juicio'}</strong>
            </p>
          `),
      },
    ];
  }

  private buildJournalTab(p: PersistentProgress): void {
    const tollLabel =
      p.millToll === 'paid'
        ? 'Pagado (Registrada en el Libro del Sello)'
        : p.millToll === 'refused'
        ? 'Rechazado (Fuera del Libro del Sello)'
        : 'Sin resolver';

    const availableQuests = getActiveQuests(p);
    const completedQuests = getCompletedQuests(p);
    const activeMain = getActiveMainQuest(p);
    const activeSide = getActiveSideQuest(p);
    const totalQuestsCount = availableQuests.length + completedQuests.length;

    this.menuSubbar.innerHTML = `
      <div class="rpg-subbar-label">
        Activas (máx. 1+1): <span class="hl-main">★ ${activeMain ? activeMain.title : 'Ninguna'}</span> · <span class="hl-side">◆ ${activeSide ? activeSide.title : 'Ninguna'}</span>
      </div>
      <div class="rpg-slot-icons journal-subtabs" role="tablist" aria-label="Filtro de misiones de la Bitácora">
        ${psGlyph('l2')}
        <button class="rpg-slot-btn journal-subtab ${this.journalSubCat === 'pending' ? 'active' : ''}" data-cat="pending" role="tab" aria-selected="${this.journalSubCat === 'pending'}" type="button">
          Pendientes <span class="journal-subtab-count">(${availableQuests.length})</span>
        </button>
        <button class="rpg-slot-btn journal-subtab ${this.journalSubCat === 'completed' ? 'active' : ''}" data-cat="completed" role="tab" aria-selected="${this.journalSubCat === 'completed'}" type="button">
          Completadas <span class="journal-subtab-count">(${completedQuests.length})</span>
        </button>
        <button class="rpg-slot-btn journal-subtab ${this.journalSubCat === 'all' ? 'active' : ''}" data-cat="all" role="tab" aria-selected="${this.journalSubCat === 'all'}" type="button">
          Todas <span class="journal-subtab-count">(${totalQuestsCount})</span>
        </button>
        ${psGlyph('r2')}
      </div>
    `;
    this.menuSubbar.querySelectorAll<HTMLButtonElement>('.rpg-slot-btn').forEach((b) => {
      b.addEventListener('click', () => {
        const nextCat = b.dataset.cat as JournalSubCat;
        if (nextCat && nextCat !== this.journalSubCat) {
          this.journalSubCat = nextCat;
          this.menuSelectedIdx = 0;
          this.cb.onUiSfx('move');
          this.refreshMenuView();
        }
      });
    });

    const entries: ListEntry[] = [];
    const showPending = this.journalSubCat === 'pending' || this.journalSubCat === 'all';
    const showCompleted = this.journalSubCat === 'completed' || this.journalSubCat === 'all';

    if (showPending) {
      for (const q of availableQuests) {
        const isMain = q.type === 'main';
        const isSlotActive = isMain ? activeMain?.id === q.id : activeSide?.id === q.id;
        const stepText = q.nextStep(p);
        entries.push({
          id: `quest_${q.id}`,
          name: `${isMain ? '★' : '◆'} ${q.title}`,
          sub: `${ZONE_META[q.targetZone].name} · ${q.shortObjective}`,
          badge: isSlotActive ? 'ACTIVA' : isMain ? 'Principal' : 'Secundaria',
          badgeClass: isMain ? 'quest-main' : 'quest-side',
          cardClass: isMain ? 'quest-main-card' : 'quest-side-card',
          primaryLabel: isSlotActive
            ? 'Misión activa'
            : isMain
            ? 'Activar Principal (reemplaza)'
            : 'Activar Secundaria (reemplaza)',
          primaryDisabled: isSlotActive,
          onPrimary: () => {
            this.cb.onPrioritizeQuest(q.id);
            this.refreshMenuView();
          },
          renderInspector: () =>
            this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box" style="color:${isMain ? '#FFD700' : '#4DA6FF'}">${uiIcon('eye', '36px')}</div>
                <div class="insp-title-block">
                  <h3 class="insp-name" style="color:${isMain ? '#FFD700' : '#4DA6FF'}">${q.title}</h3>
                  <div class="insp-type">${isMain ? 'Misión Principal' : 'Misión Secundaria'} · Zona: ${ZONE_META[q.targetZone].name}</div>
                </div>
              </div>
              <div class="insp-passive" style="border-left-color:${isMain ? '#FFD700' : '#4DA6FF'}">
                <strong>Siguiente paso:</strong> ${stepText}
              </div>
              <p class="insp-lore">${formatRichText(q.description, p)}</p>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-insp-primary type="button" ${isSlotActive ? 'disabled' : ''}>
                  ${inputProfile.get_glyph_for_action('menu_confirm')} ${
                    isSlotActive
                      ? isMain
                        ? 'Principal activa en HUD'
                        : 'Secundaria activa en HUD'
                      : isMain
                      ? 'Activar como Principal'
                      : 'Activar como Secundaria'
                  }
                </button>
              </div>
            `),
        });
      }
    }

    if (showCompleted) {
      for (const q of completedQuests) {
        const isMain = q.type === 'main';
        entries.push({
          id: `quest_done_${q.id}`,
          name: `✓ ${q.title}`,
          sub: `Completada · ${ZONE_META[q.targetZone].name}`,
          badge: 'Completada',
          badgeClass: isMain ? 'quest-main' : 'quest-side',
          cardClass: isMain ? 'quest-main-card' : 'quest-side-card',
          renderInspector: () =>
            this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box" style="color:${isMain ? '#FFD700' : '#4DA6FF'}">${uiIcon('seal', '36px')}</div>
                <div class="insp-title-block">
                  <h3 class="insp-name">${q.title}</h3>
                  <div class="insp-type">Completada · ${isMain ? 'Misión Principal' : 'Misión Secundaria'}</div>
                </div>
              </div>
              <p class="insp-lore">${formatRichText(q.description, p)}</p>
            `),
        });
      }
    }

    if (this.journalSubCat === 'all') {
      const notes = [...p.journalNotes].reverse();
      notes.forEach((note, idx) => {
        entries.push({
          id: `note_${idx}`,
          name: `Crónica #${notes.length - idx}`,
          sub: note.slice(0, 56) + (note.length > 56 ? '…' : ''),
          renderInspector: () =>
            this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
                <div class="insp-title-block">
                  <h3 class="insp-name">Entrada de Bitácora</h3>
                  <div class="insp-type">Peaje del Molino: ${tollLabel}</div>
                </div>
              </div>
              <p class="insp-lore">${note}</p>
            `),
        });
      });
    }

    this.menuEntries = entries;
  }

  private buildMapTab(p: PersistentProgress): void {
    const discoveredCount = (p.discoveredRooms ?? ['vado_ceniza']).length;
    this.menuSubbar.innerHTML = `
      <div class="rpg-subbar-label">
        Plano inclinado 2.5D · Regiones descubiertas: <strong>${discoveredCount} / 6</strong> · Acceso: ${inputProfile.get_glyph_for_action('open_map')} / G
      </div>
    `;

    this.menuList.innerHTML = `
      <div class="map25d-stage">
        <canvas id="map25d-canvas" class="map25d-canvas" aria-label="Mapa 2.5D de la comarca de Vado Ceniza"></canvas>
        <div class="map25d-legend">
          <div class="map25d-legend-items">
            <span><i class="map25d-dot cur"></i>Actual</span>
            <span><i class="map25d-dot disc"></i>Descubierto</span>
            <span><i class="map25d-dot hint"></i>Indicio adyacente</span>
            <span><i class="map25d-dot lock"></i>Puerta sellada</span>
          </div>
          <span>${psGlyph('dpad')} / Stick Mover cursor</span>
        </div>
      </div>
    `;

    const canvas = this.menuList.querySelector<HTMLCanvasElement>('#map25d-canvas');
    if (!canvas) return;

    this.map25dView = new Map25DView(canvas, {
      onSelectionChange: (sel) => {
        this.lastMapSelection = sel;
        this.renderMapInspector(sel, p);
        this.renderMenuPrompts();
      },
      onFastTravel: (zone, spawnX, spawnZ, title) => {
        this.cb.onFastTravel(zone, spawnX, spawnZ, title);
      },
      onUiSfx: (kind) => this.cb.onUiSfx(kind),
      onBlockedNotice: (msg) => this.toast(msg, 2.6),
    });

    this.map25dView.syncState(p, this.lastCustodianCombat, true);
  }

  private renderMapInspector(sel: MapSelectionState, p: PersistentProgress): void {
    if (!sel.room) {
      this.menuInspector.innerHTML = this.wrapInspector(`
        <div class="insp-header">
          <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
          <div class="insp-title-block">
            <h3 class="insp-name">Cartografía de Vado</h3>
            <div class="insp-type">Sin región seleccionada</div>
          </div>
        </div>
        <p class="insp-lore">Desplaza el cursor con el mando o ratón sobre una región revelada para consultar sus salidas, notas de bitácora y puntos de viaje rápido.</p>
      `);
      return;
    }

    const room = sel.room;
    const fogLabels: Record<FogState, string> = {
      current: 'Ubicación actual',
      discovered: 'Región descubierta',
      adjacent_hint: 'Indicio adyacente · Niebla de guerra',
      undiscovered: 'Oculta',
    };

    const isHint = sel.fogState === 'adjacent_hint';
    const title = isHint ? 'Región inexplorada' : room.name;
    const subtitle = isHint ? 'Acceso conectado desde una región descubierta' : room.subtitle;
    const lore = isHint
      ? 'La niebla de cuarzo oculta los detalles de esta zona. Cruza la conexión a pie para revelar su contorno y desbloquear su punto de viaje rápido.'
      : room.lore;

    const connectionsHtml = room.doors
      .map((door) => {
        const target = MAP_ROOMS[door.target_room_id];
        const locked = isDoorLocked(door, p);
        const targetDiscovered = (p.discoveredRooms ?? ['vado_ceniza']).includes(door.target_room_id);
        const targetName = targetDiscovered ? target.name : 'Región inexplorada';
        const statusText = locked ? '🔒 Sellada' : 'Abierta';
        return `
          <div class="map25d-conn-row ${locked ? 'locked' : ''}">
            <span>→ ${targetName}</span>
            <strong>${statusText}</strong>
          </div>
        `;
      })
      .join('');

    const poiHtml =
      !isHint && sel.poi
        ? `
          <div class="insp-passive">
            <strong>Viaje rápido · ${sel.poi.title}</strong><br>
            ${sel.poi.description}
          </div>
        `
        : '';

    const blockedHtml =
      !sel.canFastTravel && sel.blockedReason && sel.fogState !== 'current'
        ? `<div class="map25d-warn-box">${sel.blockedReason}</div>`
        : '';

    this.menuInspector.innerHTML = this.wrapInspector(`
      <div class="insp-header">
        <div class="insp-icon-box">${uiIcon(isHint ? 'seal' : 'eye', '36px')}</div>
        <div class="insp-title-block">
          <h3 class="insp-name">${title}</h3>
          <div class="insp-type">${fogLabels[sel.fogState]} · ${subtitle}</div>
        </div>
      </div>
      <p class="insp-lore">${lore}</p>
      ${poiHtml}
      <div class="map25d-conn-list">
        <div style="font-size:calc(12px * var(--ui-font-scale));color:#b59353;font-weight:700;letter-spacing:0.04em;">Conexiones dinámicas</div>
        ${connectionsHtml}
      </div>
      ${blockedHtml}
      <div class="insp-actions">
        <button class="rpg-action-btn" data-map-travel type="button" ${sel.canFastTravel ? '' : 'disabled'}>
          ${inputProfile.get_glyph_for_action('menu_confirm')} ${
            sel.fogState === 'current'
              ? 'Estás aquí'
              : sel.canFastTravel
              ? 'Viajar a este punto'
              : this.lastCustodianCombat
              ? 'Bloqueado (Custodio)'
              : 'Viaje no disponible'
          }
        </button>
      </div>
    `);

    this.menuInspector.querySelector('[data-map-travel]')?.addEventListener('click', () => {
      this.map25dView?.confirmFastTravel();
    });
  }

  private buildSystemTab(): void {
    const muted = this.cb.isMuted();
    const presets = [50, 75, 100, 125, 150, 200, 300, 400];
    const camPresets = [65, 80, 100, 120, 145];
    const dofPresets = [0, 60, 100, 150, 200];
    const timeScalePresets = [0.5, 1, 2, 4];

    this.menuEntries = [
      {
        id: 'sys_controls',
        name: 'Controles PlayStation',
        sub: this.controlsDiagramFocused
          ? 'Editando esquema interactivo (O para volver)'
          : 'Esquema visual DualSense · Reasignación y swap',
        badge: inputProfile.hasPendingChanges() ? 'Sin guardar' : 'PS5',
        badgeGold: inputProfile.hasPendingChanges(),
        primaryLabel: this.controlsDiagramFocused ? 'Reasignar botón' : 'Configurar mando',
        onPrimary: () => {
          this.controlsDiagramFocused = true;
          this.controllerDiagram.enterEditMode();
          this.cb.onUiSfx('confirm');
          this.renderMenuSelection();
        },
        triangleLabel: 'Predeterminados',
        onTriangle: () => {
          this.controllerDiagram.restoreDefaults();
          this.refreshMenuView();
        },
        renderInspector: () =>
          this.wrapInspector(this.controllerDiagram.renderHtml(this.controlsDiagramFocused)),
      },
      {
        id: 'sys_timescale',
        name: 'Velocidad del tiempo',
        sub: 'Ciclo día/noche y clima (1× = 5 min reales por día)',
        badge: `${this.timeScale}×`,
        primaryLabel: 'Restablecer 1×',
        onPrimary: () => {
          this.cb.onTimeScaleChange(1);
          this.refreshMenuView();
        },
        onLeft: () => {
          const idx = Math.max(0, timeScalePresets.indexOf(this.timeScale) - 1);
          this.cb.onTimeScaleChange(timeScalePresets[idx]);
          this.refreshMenuView();
        },
        onRight: () => {
          const cur = timeScalePresets.indexOf(this.timeScale);
          const idx = Math.min(timeScalePresets.length - 1, (cur < 0 ? 1 : cur) + 1);
          this.cb.onTimeScaleChange(timeScalePresets[idx]);
          this.refreshMenuView();
        },
        triangleLabel: '1×',
        onTriangle: () => {
          this.cb.onTimeScaleChange(1);
          this.refreshMenuView();
        },
        renderInspector: () =>
          this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('speed', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Velocidad del tiempo</h3>
                <div class="insp-type">Reloj interno · 1× equivale a ~5 min reales por día completo</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Velocidad actual</span>
                <span id="timescale-readout" class="settings-value-pill">${this.timeScale}×</span>
              </div>
              <div class="settings-presets">
                ${timeScalePresets
                  .map(
                    (sc) =>
                      `<button class="preset-chip ${this.timeScale === sc ? 'active' : ''}" data-timescale-preset="${sc}" type="button">${sc}×</button>`
                  )
                  .join('')}
              </div>
            </div>
            <p class="insp-lore">Regula qué tan rápido transcurren el amanecer, el día, el atardecer, la noche y los cambios de clima. De noche, Veredicto Nocturno obtiene +20 % ATK.</p>
          `),
      },
      {
        id: 'sys_estilo',
        name: 'Estilo del mundo',
        sub: 'Cómo se dibujan suelos, casas, árboles y rocas',
        badge: ESTILOS.find((e) => e.id === this.estilo)!.nombre,
        primaryLabel: 'Siguiente estilo',
        onPrimary: () => this.saltaEstilo(1),
        onLeft: () => this.saltaEstilo(-1),
        onRight: () => this.saltaEstilo(1),
        renderInspector: () =>
          this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Estilo del mundo</h3>
                <div class="insp-type">Se aplica al momento, sin perder la partida</div>
              </div>
            </div>
            <div class="estilos-mundo">
              ${ESTILOS.map((e) => `<button type="button" data-estilo="${e.id}" class="${e.id === this.estilo ? 'active' : ''}" aria-pressed="${e.id === this.estilo}"><img src="assets/ui/estilos/${e.id}.webp" alt=""><span>${e.nombre}</span></button>`).join('')}
            </div>
            <p class="insp-lore">${ESTILOS.find((e) => e.id === this.estilo)!.nota}</p>
          `),
      },
      {
        id: 'sys_dof',
        name: 'Profundidad de campo (DOF)',
        sub: 'Intensidad del desenfoque cinematográfico HD-2D (0% – 200%)',
        badge: `${this.dofIntensityPercent}%`,
        primaryLabel: 'Restablecer 120%',
        onPrimary: () => {
          this.cb.onDofIntensityChange(120);
          this.refreshMenuView();
        },
        onLeft: () => {
          this.cb.onDofIntensityChange(Math.max(0, this.dofIntensityPercent - 10));
          this.refreshMenuView();
        },
        onRight: () => {
          this.cb.onDofIntensityChange(Math.min(200, this.dofIntensityPercent + 10));
          this.refreshMenuView();
        },
        triangleLabel: '120%',
        onTriangle: () => {
          this.cb.onDofIntensityChange(120);
          this.refreshMenuView();
        },
        renderInspector: () =>
          this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Profundidad de campo (DOF)</h3>
                <div class="insp-type">Enfoque diorama HD-2D · 0% (nítido) a 200% (intenso)</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Intensidad DOF</span>
                <span id="dof-readout" class="settings-value-pill">${this.dofIntensityPercent}%</span>
              </div>
              <input id="dof-slider" class="rpg-range" type="range" min="0" max="200" step="10" value="${this.dofIntensityPercent}">
              <div class="settings-presets">
                ${dofPresets
                  .map(
                    (pct) =>
                      `<button class="preset-chip ${this.dofIntensityPercent === pct ? 'active' : ''}" data-dof-preset="${pct}" type="button">${pct}%</button>`
                  )
                  .join('')}
              </div>
            </div>
            <p class="insp-lore">Intensifica el desenfoque cinematográfico de primer y último plano manteniendo a Sela siempre nítida.</p>
          `),
      },
      {
        id: 'sys_camera',
        name: 'Distancia de cámara',
        sub: 'Ajusta qué tan cerca sigue la cámara a Sela (65% – 150%)',
        badge: `${this.cameraDistancePercent}%`,
        primaryLabel: 'Restablecer 100%',
        onPrimary: () => {
          this.cb.onCameraDistanceChange(100);
          this.refreshMenuView();
        },
        onLeft: () => {
          this.cb.onCameraDistanceChange(Math.max(65, this.cameraDistancePercent - 5));
          this.refreshMenuView();
        },
        onRight: () => {
          this.cb.onCameraDistanceChange(Math.min(150, this.cameraDistancePercent + 5));
          this.refreshMenuView();
        },
        triangleLabel: '100%',
        onTriangle: () => {
          this.cb.onCameraDistanceChange(100);
          this.refreshMenuView();
        },
        renderInspector: () =>
          this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Distancia de cámara (45°)</h3>
                <div class="insp-type">Encuadre diorama · 65% (cerca) a 150% (lejos)</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Distancia actual</span>
                <span id="cam-dist-readout" class="settings-value-pill">${this.cameraDistancePercent}%</span>
              </div>
              <input id="cam-dist-slider" class="rpg-range" type="range" min="65" max="150" step="5" value="${this.cameraDistancePercent}">
              <div class="settings-presets">
                ${camPresets
                  .map(
                    (pct) =>
                      `<button class="preset-chip ${this.cameraDistancePercent === pct ? 'active' : ''}" data-cam-preset="${pct}" type="button">${pct}%</button>`
                  )
                  .join('')}
              </div>
            </div>
            <p class="insp-lore">Acerca o aleja la cámara respecto a Sela manteniendo la perspectiva fija de diorama a 45 grados.</p>
          `),
      },
      {
        id: 'sys_font',
        name: 'Tamaño de fuente',
        sub: 'Ajusta el texto de toda la interfaz (50% – 400%)',
        badge: `${this.fontScalePercent}%`,
        primaryLabel: 'Restablecer 100%',
        onPrimary: () => {
          this.cb.onFontScaleChange(100);
          this.refreshMenuView();
        },
        onLeft: () => {
          this.cb.onFontScaleChange(Math.max(50, this.fontScalePercent - 10));
          this.refreshMenuView();
        },
        onRight: () => {
          this.cb.onFontScaleChange(Math.min(400, this.fontScalePercent + 10));
          this.refreshMenuView();
        },
        triangleLabel: '100%',
        onTriangle: () => {
          this.cb.onFontScaleChange(100);
          this.refreshMenuView();
        },
        renderInspector: () =>
          this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Tamaño de fuente</h3>
                <div class="insp-type">Accesibilidad y lectura · 50% a 400%</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Escala tipográfica actual</span>
                <span id="font-scale-readout" class="settings-value-pill">${this.fontScalePercent}%</span>
              </div>
              <input id="font-scale-slider" class="rpg-range" type="range" min="50" max="400" step="5" value="${this.fontScalePercent}">
              <div class="settings-presets">
                ${presets
                  .map(
                    (pct) =>
                      `<button class="preset-chip ${this.fontScalePercent === pct ? 'active' : ''}" data-font-preset="${pct}" type="button">${pct}%</button>`
                  )
                  .join('')}
              </div>
            </div>
            <p class="insp-lore">Usa ${psGlyph('dpad')} Izquierda / Derecha o arrastra el deslizador para ajustar el tamaño en tiempo real.</p>
          `),
      },
      {
        id: 'sys_audio',
        name: 'Mezcla de Audio (Maestro)',
        sub: muted
          ? 'Audio maestro silenciado'
          : `Música ${this.musicVolumePercent}% · Voces ${this.voiceVolumePercent}% · UI ${this.uiSfxEnabled ? `${this.uiSfxVolumePercent}%` : 'Off'} · SFX ${this.sfxVolumePercent}%`,
        badge: muted ? 'Silencio' : 'Activo',
        badgeGold: !muted,
        primaryLabel: muted ? 'Activar sonido' : 'Silenciar todo',
        onPrimary: () => {
          const m = this.cb.onToggleMute();
          this.syncMuteButton(m);
          this.refreshMenuView();
        },
        onLeft: () => {
          const m = this.cb.onToggleMute();
          this.syncMuteButton(m);
          this.refreshMenuView();
        },
        onRight: () => {
          const m = this.cb.onToggleMute();
          this.syncMuteButton(m);
          this.refreshMenuView();
        },
        triangleLabel: 'Restablecer mezcla',
        onTriangle: () => {
          this.cb.onResetAudioMix?.();
          this.cb.onUiSfx('confirm');
          this.refreshMenuView();
        },
        renderInspector: () =>
          this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('resonance', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Mezcla de Audio</h3>
                <div class="insp-type">Estado maestro: ${muted ? 'Silenciado' : 'Activo'} · 4 canales independientes</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header"><span>Música</span><span class="settings-value-pill">${this.musicVolumePercent}%</span></div>
              <div class="settings-slider-header"><span>Voces y Diálogos</span><span class="settings-value-pill">${this.voiceVolumePercent}%</span></div>
              <div class="settings-slider-header"><span>Sonidos de UI</span><span class="settings-value-pill">${this.uiSfxEnabled ? `${this.uiSfxVolumePercent}%` : 'Desactivado'}</span></div>
              <div class="settings-slider-header"><span>Efectos (SFX)</span><span class="settings-value-pill">${this.sfxVolumePercent}%</span></div>
            </div>
            <p class="insp-lore">Ajusta cada canal de forma independiente abajo para crear tu propia mezcla. Usa ${psGlyph('cross')} para silenciar todo o ${psGlyph('triangle')} para volver a la mezcla predeterminada.</p>
            <div class="insp-actions">
              <button class="rpg-action-btn" data-insp-primary type="button">
                ${psGlyph('cross')} ${muted ? 'Activar sonido' : 'Silenciar todo'}
              </button>
              <button class="rpg-action-btn" data-reset-audio-mix type="button">
                ${psGlyph('triangle')} Restablecer mezcla
              </button>
            </div>
          `),
      },
      {
        id: 'sys_vol_music',
        name: 'Música',
        sub:
          this.musicVolumePercent > 0
            ? `Banda sonora, exploración y jefes: ${this.musicVolumePercent}%`
            : 'Canal de música silenciado (0%)',
        badge: this.musicVolumePercent > 0 ? `${this.musicVolumePercent}%` : '0%',
        badgeGold: this.musicVolumePercent > 0 && !muted,
        primaryLabel: this.musicVolumePercent > 0 ? 'Silenciar música' : 'Restaurar 75%',
        onPrimary: () => {
          const next = this.musicVolumePercent > 0 ? 0 : 75;
          this.cb.onMusicVolumeChange(next);
          this.cb.onUiSfx('confirm');
          this.refreshMenuView();
        },
        onLeft: () => {
          const next = Math.max(0, this.musicVolumePercent - 10);
          this.cb.onMusicVolumeChange(next);
          this.cb.onUiSfx('move');
          this.refreshMenuView();
        },
        onRight: () => {
          const next = Math.min(100, this.musicVolumePercent + 10);
          this.cb.onMusicVolumeChange(next);
          this.cb.onUiSfx('move');
          this.refreshMenuView();
        },
        triangleLabel: '75%',
        onTriangle: () => {
          this.cb.onMusicVolumeChange(75);
          this.cb.onUiSfx('confirm');
          this.refreshMenuView();
        },
        renderInspector: () => {
          const musicPresets = [0, 25, 50, 75, 100];
          return this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('resonance', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Música</h3>
                <div class="insp-type">Canal independiente · Título, exploración, fases de jefe y finales</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Volumen de música</span>
                <span id="music-vol-readout" class="settings-value-pill">${this.musicVolumePercent}%</span>
              </div>
              <input id="music-vol-slider" class="rpg-range" type="range" min="0" max="100" step="5" value="${this.musicVolumePercent}">
              <div class="settings-presets">
                ${musicPresets
                  .map(
                    (pct) =>
                      `<button class="preset-chip ${this.musicVolumePercent === pct ? 'active' : ''}" data-music-vol-preset="${pct}" type="button">${pct}%</button>`
                  )
                  .join('')}
              </div>
            </div>
            <p class="insp-lore">Controla únicamente la banda sonora del título, la exploración en Vado Ceniza, las fases de los Custodios y la música de los finales. Usa ${psGlyph('dpad')} Izquierda / Derecha para mezclar en tiempo real.</p>
            <div class="insp-actions">
              <button class="rpg-action-btn" data-insp-primary type="button">
                ${psGlyph('cross')} ${this.musicVolumePercent > 0 ? 'Silenciar música' : 'Restaurar música (75%)'}
              </button>
            </div>
          `);
        },
      },
      {
        id: 'sys_vol_voices',
        name: 'Voces y Diálogos',
        sub:
          this.voiceVolumePercent > 0
            ? `Voces, narración y diálogos: ${this.voiceVolumePercent}%`
            : 'Canal de voces silenciado (0%)',
        badge: this.voiceVolumePercent > 0 ? `${this.voiceVolumePercent}%` : '0%',
        badgeGold: this.voiceVolumePercent > 0 && !muted,
        primaryLabel: this.voiceVolumePercent > 0 ? 'Silenciar voces' : 'Restaurar 90%',
        onPrimary: () => {
          const next = this.voiceVolumePercent > 0 ? 0 : 90;
          this.cb.onVoiceVolumeChange(next);
          if (next > 0) this.cb.onPreviewVoice?.();
          this.refreshMenuView();
        },
        onLeft: () => {
          const next = Math.max(0, this.voiceVolumePercent - 10);
          this.cb.onVoiceVolumeChange(next);
          if (next > 0) this.cb.onPreviewVoice?.();
          this.refreshMenuView();
        },
        onRight: () => {
          const next = Math.min(100, this.voiceVolumePercent + 10);
          this.cb.onVoiceVolumeChange(next);
          if (next > 0) this.cb.onPreviewVoice?.();
          this.refreshMenuView();
        },
        triangleLabel: '90%',
        onTriangle: () => {
          this.cb.onVoiceVolumeChange(90);
          this.cb.onPreviewVoice?.();
          this.refreshMenuView();
        },
        renderInspector: () => {
          const voicePresets = [0, 35, 65, 90, 100];
          return this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Voces y Diálogos</h3>
                <div class="insp-type">Canal independiente · Custodios, Sela, narración y texto de diálogo</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Volumen de voces y diálogos</span>
                <span id="voice-vol-readout" class="settings-value-pill">${this.voiceVolumePercent}%</span>
              </div>
              <input id="voice-vol-slider" class="rpg-range" type="range" min="0" max="100" step="5" value="${this.voiceVolumePercent}">
              <div class="settings-presets">
                ${voicePresets
                  .map(
                    (pct) =>
                      `<button class="preset-chip ${this.voiceVolumePercent === pct ? 'active' : ''}" data-voice-vol-preset="${pct}" type="button">${pct}%</button>`
                  )
                  .join('')}
              </div>
            </div>
            <p class="insp-lore">Controla de forma separada las voces y fases de los Custodios, los quejidos de Sela, las narraciones de los finales y el pulso de texto en diálogos.</p>
            <div class="insp-actions">
              <button class="rpg-action-btn" data-insp-primary type="button">
                ${psGlyph('cross')} ${this.voiceVolumePercent > 0 ? 'Silenciar voces' : 'Restaurar voces (90%)'}
              </button>
            </div>
          `);
        },
      },
      {
        id: 'sys_ui_sfx',
        name: 'Sonidos de UI',
        sub: this.uiSfxEnabled
          ? `Navegación, confirmación y avisos: ${this.uiSfxVolumePercent}%`
          : 'Sonidos de UI desactivados',
        badge: this.uiSfxEnabled ? `${this.uiSfxVolumePercent}%` : 'Desactivado',
        badgeGold: this.uiSfxEnabled && this.uiSfxVolumePercent > 0 && !muted,
        primaryLabel: this.uiSfxEnabled ? 'Silenciar UI' : 'Activar UI',
        onPrimary: () => {
          const next = !this.uiSfxEnabled;
          this.cb.onUiSfxEnabledChange(next);
          if (next) this.cb.onUiSfx('confirm');
          this.refreshMenuView();
        },
        onLeft: () => {
          const next = Math.max(0, this.uiSfxVolumePercent - 10);
          if (!this.uiSfxEnabled && next > 0) this.cb.onUiSfxEnabledChange(true);
          this.cb.onUiSfxVolumeChange(next);
          this.cb.onUiSfx('move');
          this.refreshMenuView();
        },
        onRight: () => {
          const next = Math.min(100, this.uiSfxVolumePercent + 10);
          if (!this.uiSfxEnabled && next > 0) this.cb.onUiSfxEnabledChange(true);
          this.cb.onUiSfxVolumeChange(next);
          this.cb.onUiSfx('move');
          this.refreshMenuView();
        },
        triangleLabel: '85%',
        onTriangle: () => {
          if (!this.uiSfxEnabled) this.cb.onUiSfxEnabledChange(true);
          this.cb.onUiSfxVolumeChange(85);
          this.cb.onUiSfx('confirm');
          this.refreshMenuView();
        },
        renderInspector: () => {
          const uiPresets = [0, 35, 65, 85, 100];
          return this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('seal', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Sonidos de UI</h3>
                <div class="insp-type">Canal independiente · Cursor, aceptar, cancelar, inicio y avisos</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Volumen de UI (${this.uiSfxEnabled ? 'Activo' : 'Silenciado'})</span>
                <span id="ui-sfx-readout" class="settings-value-pill">${this.uiSfxVolumePercent}%</span>
              </div>
              <input id="ui-sfx-slider" class="rpg-range" type="range" min="0" max="100" step="5" value="${this.uiSfxVolumePercent}">
              <div class="settings-presets">
                ${uiPresets
                  .map(
                    (pct) =>
                      `<button class="preset-chip ${this.uiSfxVolumePercent === pct ? 'active' : ''}" data-ui-sfx-preset="${pct}" type="button">${pct}%</button>`
                  )
                  .join('')}
              </div>
            </div>
            <p class="insp-lore">Regula el volumen o silencia únicamente los sonidos de la interfaz: movimiento de cursor, aceptar, cancelar, inicio de partida y ventanas de objetos obtenidos.</p>
            <div class="insp-actions">
              <button class="rpg-action-btn" data-insp-primary type="button">
                ${psGlyph('cross')} ${this.uiSfxEnabled ? 'Desactivar sonidos UI' : 'Activar sonidos UI'}
              </button>
            </div>
          `);
        },
      },
      {
        id: 'sys_vol_sfx',
        name: 'Efectos (SFX)',
        sub:
          this.sfxVolumePercent > 0
            ? `Combate, conjuros, clima y botín: ${this.sfxVolumePercent}%`
            : 'Canal de efectos silenciado (0%)',
        badge: this.sfxVolumePercent > 0 ? `${this.sfxVolumePercent}%` : '0%',
        badgeGold: this.sfxVolumePercent > 0 && !muted,
        primaryLabel: this.sfxVolumePercent > 0 ? 'Silenciar efectos' : 'Restaurar 80%',
        onPrimary: () => {
          const next = this.sfxVolumePercent > 0 ? 0 : 80;
          this.cb.onSfxVolumeChange(next);
          if (next > 0) this.cb.onPreviewSfx?.();
          this.refreshMenuView();
        },
        onLeft: () => {
          const next = Math.max(0, this.sfxVolumePercent - 10);
          this.cb.onSfxVolumeChange(next);
          if (next > 0) this.cb.onPreviewSfx?.();
          this.refreshMenuView();
        },
        onRight: () => {
          const next = Math.min(100, this.sfxVolumePercent + 10);
          this.cb.onSfxVolumeChange(next);
          if (next > 0) this.cb.onPreviewSfx?.();
          this.refreshMenuView();
        },
        triangleLabel: '80%',
        onTriangle: () => {
          this.cb.onSfxVolumeChange(80);
          this.cb.onPreviewSfx?.();
          this.refreshMenuView();
        },
        renderInspector: () => {
          const sfxPresets = [0, 35, 65, 80, 100];
          return this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('sword', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Efectos (SFX)</h3>
                <div class="insp-type">Canal independiente · Espada, impactos, bloqueos, esquivas, conjuros y lluvia</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Volumen de efectos</span>
                <span id="sfx-vol-readout" class="settings-value-pill">${this.sfxVolumePercent}%</span>
              </div>
              <input id="sfx-vol-slider" class="rpg-range" type="range" min="0" max="100" step="5" value="${this.sfxVolumePercent}">
              <div class="settings-presets">
                ${sfxPresets
                  .map(
                    (pct) =>
                      `<button class="preset-chip ${this.sfxVolumePercent === pct ? 'active' : ''}" data-sfx-vol-preset="${pct}" type="button">${pct}%</button>`
                  )
                  .join('')}
              </div>
            </div>
            <p class="insp-lore">Controla los impactos metálicos, cortes de espada, desvíos, esquivas, conjuros elementales, lluvia de tormentas y destellos de botín.</p>
            <div class="insp-actions">
              <button class="rpg-action-btn" data-insp-primary type="button">
                ${psGlyph('cross')} ${this.sfxVolumePercent > 0 ? 'Silenciar efectos' : 'Restaurar efectos (80%)'}
              </button>
            </div>
          `);
        },
      },
    ];
  }

  private renderMenuListAndSelection(): void {
    this.menuList.innerHTML = '';
    if (this.menuEntries.length === 0) {
      let listEmpty = 'No hay elementos en esta categoría.';
      let inspEmpty = 'Categoría vacía.';
      if (this.activeMenuTab === 'journal') {
        if (this.journalSubCat === 'pending') {
          listEmpty = 'No hay misiones pendientes en este momento.';
          inspEmpty = 'Todas las misiones disponibles en la comarca han sido completadas.';
        } else if (this.journalSubCat === 'completed') {
          listEmpty = 'Aún no has completado ninguna misión.';
          inspEmpty = 'Completa misiones principales o secundarias en Vado Ceniza y sus alrededores para registrarlas aquí.';
        } else {
          listEmpty = 'La bitácora aún no tiene entradas.';
          inspEmpty = 'Explora la comarca para registrar misiones y crónicas.';
        }
      }
      this.menuList.innerHTML = `<div style="color:#9f9888;padding:12px;">${listEmpty}</div>`;
      this.menuInspector.innerHTML = this.wrapInspector(`<p class="insp-lore">${inspEmpty}</p>`);
      this.renderMenuPrompts();
      return;
    }

    this.menuEntries.forEach((entry, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `rpg-item-card${entry.cardClass ? ` ${entry.cardClass}` : ''}${idx === this.menuSelectedIdx ? ' selected' : ''}`;
      const badgeCls = entry.badgeClass
        ? `rpg-card-badge ${entry.badgeClass}`
        : `rpg-card-badge${entry.badgeGold ? ' gold' : ''}`;
      btn.innerHTML = `
        ${entry.icon ? `<div class="rpg-card-icon"><img src="${entry.icon}" alt=""></div>` : ''}
        <div class="rpg-card-text">
          <span class="rpg-card-name">${entry.name}</span>
          <span class="rpg-card-sub">${entry.sub}</span>
        </div>
        ${entry.badge ? `<span class="${badgeCls}">${entry.badge}</span>` : ''}
      `;
      btn.addEventListener('click', () => {
        if (this.menuSelectedIdx === idx && entry.onPrimary && !entry.primaryDisabled) {
          entry.onPrimary();
        } else {
          this.controlsDiagramFocused = false;
          this.menuSelectedIdx = idx;
          this.renderMenuSelection();
        }
      });
      this.menuList.appendChild(btn);
    });

    this.renderMenuSelection();
  }

  private renderMenuSelection(): void {
    const cards = Array.from(this.menuList.querySelectorAll<HTMLButtonElement>('.rpg-item-card'));
    cards.forEach((c, idx) => {
      const sel = idx === this.menuSelectedIdx;
      c.classList.toggle('selected', sel);
      if (sel) c.scrollIntoView({ block: 'nearest' });
    });

    const entry = this.menuEntries[this.menuSelectedIdx];
    const isControls = this.activeMenuTab === 'system' && entry?.id === 'sys_controls';
    this.menuMiddleEl.classList.toggle('controls-mode', isControls);
    if (!isControls) {
      this.controlsDiagramFocused = false;
    }

    if (entry) {
      this.menuInspector.innerHTML = entry.renderInspector();
      this.bindInspectorEvents(entry);
    }
    this.renderMenuPrompts();
  }

  private bindInspectorEvents(entry: ListEntry): void {
    if (entry.id === 'sys_controls') {
      this.controllerDiagram.bindDomEvents(this.menuInspector, () => {
        this.controlsDiagramFocused = true;
        this.renderMenuSelection();
      });
    }

    const primaryBtn = this.menuInspector.querySelector<HTMLButtonElement>('[data-insp-primary]');
    if (primaryBtn && entry.onPrimary) {
      primaryBtn.addEventListener('click', () => entry.onPrimary!());
    }

    // Spell quick-slot buttons (L1 + Face)
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-assign-slot]').forEach((b) => {
      b.addEventListener('click', () => {
        const slot = Number(b.dataset.assignSlot);
        if (Number.isFinite(slot)) {
          this.skillAssignSlot = slot;
          this.cb.onAssignSpell(entry.id as SpellId, slot);
        }
      });
    });

    // Consumable quick-item slot buttons (R1 + Face)
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-assign-quick-item]').forEach((b) => {
      b.addEventListener('click', () => {
        const slot = Number(b.dataset.assignQuickItem);
        if (Number.isFinite(slot)) {
          this.cb.onAssignQuickItem(entry.id, slot);
        }
      });
    });

    // Time scale presets
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-timescale-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const sc = Number(b.dataset.timescalePreset);
        if (Number.isFinite(sc)) {
          this.cb.onTimeScaleChange(sc);
          this.refreshMenuView();
        }
      });
    });

    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-estilo]').forEach((b) => {
      b.addEventListener('click', () => {
        this.cb.onWorldStyleChange(b.dataset.estilo as EstiloMundo);
        this.refreshMenuView();
      });
    });

    // DOF intensity slider & presets
    const dofSlider = this.menuInspector.querySelector<HTMLInputElement>('#dof-slider');
    if (dofSlider) {
      dofSlider.addEventListener('input', () => {
        const val = Number(dofSlider.value);
        this.cb.onDofIntensityChange(val);
        const readout = this.menuInspector.querySelector('#dof-readout');
        if (readout) readout.textContent = `${val}%`;
        const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
        if (badge) badge.textContent = `${val}%`;
      });
    }
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-dof-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const pct = Number(b.dataset.dofPreset);
        if (Number.isFinite(pct)) {
          this.cb.onDofIntensityChange(pct);
          this.refreshMenuView();
        }
      });
    });

    // Camera distance slider & presets
    const camSlider = this.menuInspector.querySelector<HTMLInputElement>('#cam-dist-slider');
    if (camSlider) {
      camSlider.addEventListener('input', () => {
        const val = Number(camSlider.value);
        this.cb.onCameraDistanceChange(val);
        const readout = this.menuInspector.querySelector('#cam-dist-readout');
        if (readout) readout.textContent = `${val}%`;
        const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
        if (badge) badge.textContent = `${val}%`;
      });
    }
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-cam-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const pct = Number(b.dataset.camPreset);
        if (Number.isFinite(pct)) {
          this.cb.onCameraDistanceChange(pct);
          this.refreshMenuView();
        }
      });
    });

    // Font scale slider & presets
    const slider = this.menuInspector.querySelector<HTMLInputElement>('#font-scale-slider');
    if (slider) {
      slider.addEventListener('input', () => {
        const val = Number(slider.value);
        this.cb.onFontScaleChange(val);
        const readout = this.menuInspector.querySelector('#font-scale-readout');
        if (readout) readout.textContent = `${val}%`;
        const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
        if (badge) badge.textContent = `${val}%`;
      });
    }
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-font-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const pct = Number(b.dataset.fontPreset);
        if (Number.isFinite(pct)) {
          this.cb.onFontScaleChange(pct);
          this.cb.onUiSfx('confirm');
          this.refreshMenuView();
        }
      });
    });

    // Reset audio mix button (Mezcla de Audio)
    const resetMixBtn = this.menuInspector.querySelector<HTMLButtonElement>('[data-reset-audio-mix]');
    if (resetMixBtn) {
      resetMixBtn.addEventListener('click', () => {
        this.cb.onResetAudioMix?.();
        this.cb.onUiSfx('confirm');
        this.refreshMenuView();
      });
    }

    // Music volume slider & presets
    const musicSlider = this.menuInspector.querySelector<HTMLInputElement>('#music-vol-slider');
    if (musicSlider) {
      musicSlider.addEventListener('input', () => {
        const val = Number(musicSlider.value);
        this.cb.onMusicVolumeChange(val);
        const readout = this.menuInspector.querySelector('#music-vol-readout');
        if (readout) readout.textContent = `${val}%`;
        const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
        if (badge) badge.textContent = `${val}%`;
      });
    }
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-music-vol-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const pct = Number(b.dataset.musicVolPreset);
        if (Number.isFinite(pct)) {
          this.cb.onMusicVolumeChange(pct);
          this.cb.onUiSfx('confirm');
          this.refreshMenuView();
        }
      });
    });

    // Voice & dialogue volume slider & presets
    const voiceSlider = this.menuInspector.querySelector<HTMLInputElement>('#voice-vol-slider');
    if (voiceSlider) {
      voiceSlider.addEventListener('input', () => {
        const val = Number(voiceSlider.value);
        this.cb.onVoiceVolumeChange(val);
        const readout = this.menuInspector.querySelector('#voice-vol-readout');
        if (readout) readout.textContent = `${val}%`;
        const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
        if (badge) badge.textContent = `${val}%`;
        if (val > 0) this.cb.onPreviewVoice?.();
      });
    }
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-voice-vol-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const pct = Number(b.dataset.voiceVolPreset);
        if (Number.isFinite(pct)) {
          this.cb.onVoiceVolumeChange(pct);
          if (pct > 0) this.cb.onPreviewVoice?.();
          this.refreshMenuView();
        }
      });
    });

    // UI SFX volume slider & presets
    const uiSfxSlider = this.menuInspector.querySelector<HTMLInputElement>('#ui-sfx-slider');
    if (uiSfxSlider) {
      uiSfxSlider.addEventListener('input', () => {
        const val = Number(uiSfxSlider.value);
        if (!this.uiSfxEnabled && val > 0) this.cb.onUiSfxEnabledChange(true);
        this.cb.onUiSfxVolumeChange(val);
        const readout = this.menuInspector.querySelector('#ui-sfx-readout');
        if (readout) readout.textContent = `${val}%`;
        const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
        if (badge) badge.textContent = this.uiSfxEnabled ? `${val}%` : 'Desactivado';
        this.cb.onUiSfx('move');
      });
    }
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-ui-sfx-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const pct = Number(b.dataset.uiSfxPreset);
        if (Number.isFinite(pct)) {
          if (!this.uiSfxEnabled && pct > 0) this.cb.onUiSfxEnabledChange(true);
          this.cb.onUiSfxVolumeChange(pct);
          this.cb.onUiSfx('confirm');
          this.refreshMenuView();
        }
      });
    });

    // SFX volume slider & presets
    const sfxSlider = this.menuInspector.querySelector<HTMLInputElement>('#sfx-vol-slider');
    if (sfxSlider) {
      sfxSlider.addEventListener('input', () => {
        const val = Number(sfxSlider.value);
        this.cb.onSfxVolumeChange(val);
        const readout = this.menuInspector.querySelector('#sfx-vol-readout');
        if (readout) readout.textContent = `${val}%`;
        const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
        if (badge) badge.textContent = `${val}%`;
        if (val > 0) this.cb.onPreviewSfx?.();
      });
    }
    this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-sfx-vol-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const pct = Number(b.dataset.sfxVolPreset);
        if (Number.isFinite(pct)) {
          this.cb.onSfxVolumeChange(pct);
          if (pct > 0) this.cb.onPreviewSfx?.();
          this.refreshMenuView();
        }
      });
    });
  }

  private renderMenuPrompts(): void {
    const parts: string[] = [];
    if (this.activeMenuTab === 'map') {
      if (this.lastMapSelection?.canFastTravel) {
        parts.push(
          `<button class="rpg-prompt-btn" data-prompt="primary" type="button">${inputProfile.get_glyph_for_action('menu_confirm')} Viajar aquí</button>`
        );
      }
      parts.push(
        `<button class="rpg-prompt-btn" data-prompt="close" type="button">${inputProfile.get_glyph_for_action('menu_cancel')} Cerrar</button>`
      );
    } else if (this.isControlsDiagramActive()) {
      parts.push(
        `<button class="rpg-prompt-btn" data-prompt="primary" type="button">${inputProfile.get_glyph_for_action('menu_confirm')} ${
          this.controllerDiagram.isPickingAction() ? 'Asignar acción' : 'Reasignar botón'
        }</button>`
      );
      if (inputProfile.hasPendingChanges()) {
        parts.push(`<button class="rpg-prompt-btn" data-prompt="sort" type="button">${psGlyph('square')} Guardar</button>`);
      }
      parts.push(`<button class="rpg-prompt-btn" data-prompt="triangle" type="button">${psGlyph('triangle')} Predeterminados</button>`);
      parts.push(
        `<button class="rpg-prompt-btn" data-prompt="close" type="button">${inputProfile.get_glyph_for_action('menu_cancel')} Volver</button>`
      );
    } else {
      const entry = this.menuEntries[this.menuSelectedIdx];
      if (this.activeMenuTab === 'journal') {
        parts.push(
          `<button class="rpg-prompt-btn" data-prompt="subcat" type="button">${psGlyph('l2')}${psGlyph('r2')} Pestaña</button>`
        );
      }
      if (this.activeMenuTab === 'equipment' || this.activeMenuTab === 'inventory' || this.activeMenuTab === 'skills') {
        parts.push(`<button class="rpg-prompt-btn" data-prompt="sort" type="button">${psGlyph('square')} Ordenar</button>`);
      }
      if (entry?.triangleLabel && entry.onTriangle) {
        parts.push(`<button class="rpg-prompt-btn" data-prompt="triangle" type="button">${psGlyph('triangle')} ${entry.triangleLabel}</button>`);
      }
      if (entry?.primaryLabel && !entry.primaryDisabled) {
        parts.push(
          `<button class="rpg-prompt-btn" data-prompt="primary" type="button">${inputProfile.get_glyph_for_action('menu_confirm')} ${entry.primaryLabel}</button>`
        );
      }
      parts.push(
        `<button class="rpg-prompt-btn" data-prompt="close" type="button">${inputProfile.get_glyph_for_action('menu_cancel')} Cerrar</button>`
      );
    }

    this.menuBottomPrompts.innerHTML = parts.join('');

    this.menuBottomPrompts.querySelector('[data-prompt="subcat"]')?.addEventListener('click', () => this.cycleMenuSubCat(1));
    this.menuBottomPrompts.querySelector('[data-prompt="sort"]')?.addEventListener('click', () => this.triggerMenuSort());
    this.menuBottomPrompts.querySelector('[data-prompt="triangle"]')?.addEventListener('click', () => this.triggerMenuTriangle());
    this.menuBottomPrompts.querySelector('[data-prompt="primary"]')?.addEventListener('click', () => this.confirmMenuPrimary());
    this.menuBottomPrompts.querySelector('[data-prompt="close"]')?.addEventListener('click', () => {
      if (!this.handleMenuCancel()) {
        this.cb.onCloseMenu();
      }
    });
  }

  /* =========================================================================
     DARK-FANTASY SHOP OVERLAY (Graphical Icons + Full Controller Support)
     ========================================================================= */
  showShop(shopId: 'shop_vado' | 'shop_alto_sello' | null, p: PersistentProgress): void {
    this.lastProgress = p;
    this.currentShopId = shopId;
    this.shopModal.classList.toggle('visible', shopId !== null);
    if (!shopId) return;
    this.refreshShopView();
  }

  cycleShopTab(delta = 1): void {
    const order: Array<'buy' | 'sell' | 'craft'> = ['buy', 'sell', 'craft'];
    const idx = order.indexOf(this.shopTab);
    this.shopTab = order[(idx + delta + order.length) % order.length];
    this.shopSelectedIdx = 0;
    this.refreshShopView();
  }

  navigateShop(delta: number): void {
    if (this.shopEntries.length === 0) return;
    this.shopSelectedIdx =
      ((this.shopSelectedIdx + delta) % this.shopEntries.length + this.shopEntries.length) %
      this.shopEntries.length;
    this.cb.onUiSfx('move');
    this.renderShopSelection();
  }

  confirmShopPrimary(): void {
    const entry = this.shopEntries[this.shopSelectedIdx];
    if (entry && !entry.primaryDisabled && entry.onPrimary) {
      entry.onPrimary();
    }
  }

  triggerShopSort(): void {
    const modes: SortMode[] = ['default', 'name', 'power'];
    this.sortMode = modes[(modes.indexOf(this.sortMode) + 1) % modes.length];
    this.cb.onUiSfx('move');
    this.refreshShopView();
  }

  private refreshShopView(): void {
    const p = this.lastProgress;
    const shopId = this.currentShopId;
    if (!p || !shopId) return;

    const shop = SHOPS[shopId];
    const discount =
      shopId === 'shop_alto_sello' && p.millToll === 'paid'
        ? 0.85
        : shopId === 'shop_alto_sello' && p.millToll === 'refused'
        ? 1.2
        : 1.0;

    this.shopTabsEl.querySelectorAll<HTMLButtonElement>('.rpg-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.shopTab === this.shopTab);
    });

    this.shopSectionTitle.textContent = shop.name;
    const shopSubLabel =
      this.shopTab === 'buy'
        ? '> Mercancía disponible'
        : this.shopTab === 'sell'
        ? '> Tus objetos vendibles'
        : '> Forja de Cuarzo (Recetas T1–T5)';
    this.shopSubbar.innerHTML = `<div class="rpg-subbar-label">${shopSubLabel} · ${p.coins} monedas</div>`;
    this.renderBottomStats(this.shopBottomStats, p);

    let entries: ListEntry[] = [];
    if (this.shopTab === 'craft') {
      entries = this.buildCraftEntries(p, 'data-shop-primary');
    } else if (this.shopTab === 'buy') {
      // Weapons in shop!
      for (const wid of shop.weapons) {
        const w = WEAPONS[wid];
        if (!w) continue;
        const owned = p.unlockedWeapons.includes(wid);
        const price = getBuyPrice(w.price ?? 90, discount);
        const canBuy = !owned && p.coins >= price;
        const ip = calculateEquipmentIP({ atk: w.atk, mag: w.mag, spd: w.spd });
        const tierLabel = TIER_SHORT_LABELS[w.tier as ProgressionTier];
        entries.push({
          id: wid,
          name: w.name,
          sub: `${tierLabel} · IP ${ip} · ATK +${w.atk}${w.mag ? ` · MAG +${w.mag}` : ''}`,
          badge: owned ? 'Adquirida' : `${price} m.`,
          badgeGold: !owned,
          icon: w.icon,
          sortValue: ip,
          primaryLabel: owned ? 'Adquirida' : `Comprar (${price})`,
          primaryDisabled: !canBuy,
          onPrimary: () => this.cb.onBuyItem(shopId, wid, 'weapon'),
          renderInspector: () =>
            this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box"><img src="${w.icon}" alt="${w.name}"></div>
                <div class="insp-title-block">
                  <h3 class="insp-name">${w.name}</h3>
                  <div class="insp-type">${tierLabel} · IP ${ip} · ${price} monedas</div>
                </div>
              </div>
              <div class="insp-stats-row">
                <span class="insp-stat">${uiIcon('sword', '18px')} +${w.atk}</span>
                <span class="insp-stat">${uiIcon('resonance', '18px')} +${w.mag}</span>
                <span class="insp-stat">${uiIcon('speed', '18px')} +${w.spd}</span>
                <span class="insp-stat">IP ${ip}</span>
              </div>
              <p class="insp-lore">${w.description}</p>
              <div class="insp-passive">${w.passive}</div>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-shop-primary type="button" ${canBuy ? '' : 'disabled'}>
                  ${psGlyph('cross')} ${owned ? 'Ya posees este filo' : `Comprar por ${price} m.`}
                </button>
              </div>
            `),
        });
      }

      // Equipment in shop
      for (const eqId of shop.equipment) {
        const eq = EQUIPMENT[eqId];
        if (!eq) continue;
        const owned = p.ownedEquipment.includes(eqId);
        const price = getBuyPrice(eq.price, discount);
        const canBuy = !owned && p.coins >= price;
        const ip = calculateEquipmentIP({ def: eq.def, hp: eq.hpBonus, mag: eq.mag, spd: eq.spd });
        const tierLabel = TIER_SHORT_LABELS[eq.tier as ProgressionTier];
        entries.push({
          id: eqId,
          name: eq.name,
          sub: `${tierLabel} · IP ${ip} · ${eq.slot === 'armor' ? 'Armadura' : 'Reliquia'}`,
          badge: owned ? 'Comprado' : `${price} m.`,
          badgeGold: !owned,
          icon: eq.icon,
          sortValue: ip,
          primaryLabel: owned ? 'Comprado' : `Comprar (${price})`,
          primaryDisabled: !canBuy,
          onPrimary: () => this.cb.onBuyItem(shopId, eqId, 'equip'),
          renderInspector: () =>
            this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box"><img src="${eq.icon}" alt="${eq.name}"></div>
                <div class="insp-title-block">
                  <h3 class="insp-name">${eq.name}</h3>
                  <div class="insp-type">${tierLabel} · IP ${ip} · ${price} monedas</div>
                </div>
              </div>
              <div class="insp-stats-row">
                <span class="insp-stat">${uiIcon('shield', '18px')} +${eq.def}</span>
                <span class="insp-stat">${uiIcon('heart', '18px')} +${eq.hpBonus}</span>
                <span class="insp-stat">${uiIcon('resonance', '18px')} +${eq.mag}</span>
                <span class="insp-stat">${uiIcon('speed', '18px')} +${eq.spd}</span>
                <span class="insp-stat">IP ${ip}</span>
              </div>
              <p class="insp-lore">${eq.description}</p>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-shop-primary type="button" ${canBuy ? '' : 'disabled'}>
                  ${psGlyph('cross')} ${owned ? 'Ya comprado' : `Comprar por ${price} m.`}
                </button>
              </div>
            `),
        });
      }

      // Consumables in shop
      for (const itemId of shop.items) {
        const def = ITEMS[itemId];
        if (!def) continue;
        const price = getBuyPrice(def.price, discount);
        const canBuy = p.coins >= price;
        const ownedQty = p.inventory[itemId] ?? 0;
        entries.push({
          id: itemId,
          name: def.name,
          sub: `En mochila: ${ownedQty}`,
          badge: `${price} m.`,
          badgeGold: true,
          icon: def.icon,
          sortValue: price,
          primaryLabel: `Comprar (${price})`,
          primaryDisabled: !canBuy,
          onPrimary: () => this.cb.onBuyItem(shopId, itemId, 'item'),
          renderInspector: () =>
            this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box"><img src="${def.icon}" alt="${def.name}"></div>
                <div class="insp-title-block">
                  <h3 class="insp-name">${def.name}</h3>
                  <div class="insp-type">Consumible · ${price} monedas</div>
                </div>
              </div>
              <p class="insp-lore">${def.description}</p>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-shop-primary type="button" ${canBuy ? '' : 'disabled'}>
                  ${psGlyph('cross')} Comprar por ${price} m.
                </button>
              </div>
            `),
        });
      }
    } else {
      for (const [id, qty] of Object.entries(p.inventory)) {
        if (qty <= 0) continue;
        const def = ITEMS[id];
        if (!def) continue;
        const sellValue = getItemSellPrice(def);
        if (sellValue <= 0) continue;
        const isMaterial = def.category === 'material';
        const rateTag = isMaterial ? 'Material · 90 %' : 'Consumible · 25 %';
        entries.push({
          id,
          name: def.name,
          sub: `${rateTag} · Cantidad: ${qty}`,
          badge: `+${sellValue} m.`,
          badgeGold: isMaterial,
          icon: def.icon,
          sortValue: sellValue,
          primaryLabel: `Vender (+${sellValue})`,
          onPrimary: () => this.cb.onSellItem(id, 'item'),
          renderInspector: () =>
            this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box"><img src="${def.icon}" alt="${def.name}"></div>
                <div class="insp-title-block">
                  <h3 class="insp-name">${def.name}</h3>
                  <div class="insp-type">${rateTag} · +${sellValue} monedas por unidad</div>
                </div>
              </div>
              <p class="insp-lore">${def.description}</p>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-shop-primary type="button">
                  ${psGlyph('cross')} Vender unidad (+${sellValue} m.)
                </button>
              </div>
            `),
        });
      }

      // Owned unequipped equipment can also be sold (25% resale, or explicit sellValue like Harapos = 2 m.)
      for (const eqId of p.ownedEquipment) {
        if (eqId === 'acc.none' || eqId === p.equippedArmor || eqId === p.equippedAccessory) continue;
        const eq = EQUIPMENT[eqId];
        if (!eq) continue;
        const sellValue = getEquipmentSellPrice(eq);
        if (sellValue <= 0) continue;
        const slotLabel = eq.slot === 'armor' ? 'Armadura' : 'Reliquia';
        entries.push({
          id: eqId,
          name: eq.name,
          sub: `${slotLabel} · Venta 25 %`,
          badge: `+${sellValue} m.`,
          badgeGold: false,
          icon: eq.icon,
          sortValue: sellValue,
          primaryLabel: `Vender (+${sellValue})`,
          onPrimary: () => this.cb.onSellItem(eqId, 'equip'),
          renderInspector: () =>
            this.wrapInspector(`
              <div class="insp-header">
                <div class="insp-icon-box"><img src="${eq.icon}" alt="${eq.name}"></div>
                <div class="insp-title-block">
                  <h3 class="insp-name">${eq.name}</h3>
                  <div class="insp-type">${slotLabel} usada · +${sellValue} monedas (25 %)</div>
                </div>
              </div>
              <p class="insp-lore">${eq.description}</p>
              <div class="insp-actions">
                <button class="rpg-action-btn" data-shop-primary type="button">
                  ${psGlyph('cross')} Vender equipo (+${sellValue} m.)
                </button>
              </div>
            `),
        });
      }
    }

    this.shopEntries = this.sortEntries(entries);
    if (this.shopSelectedIdx >= this.shopEntries.length) {
      this.shopSelectedIdx = Math.max(0, this.shopEntries.length - 1);
    }

    this.shopList.innerHTML = '';
    if (this.shopEntries.length === 0) {
      this.shopList.innerHTML = '<div style="color:#9f9888;padding:12px;">No hay artículos disponibles aquí.</div>';
      this.shopInspector.innerHTML = this.wrapInspector(`<p class="insp-lore">${shop.greeting}</p>`);
      this.renderShopPrompts();
      return;
    }

    this.shopEntries.forEach((entry, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `rpg-item-card${idx === this.shopSelectedIdx ? ' selected' : ''}`;
      btn.innerHTML = `
        ${entry.icon ? `<div class="rpg-card-icon"><img src="${entry.icon}" alt=""></div>` : ''}
        <div class="rpg-card-text">
          <span class="rpg-card-name">${entry.name}</span>
          <span class="rpg-card-sub">${entry.sub}</span>
        </div>
        ${entry.badge ? `<span class="rpg-card-badge${entry.badgeGold ? ' gold' : ''}">${entry.badge}</span>` : ''}
      `;
      btn.addEventListener('click', () => {
        if (this.shopSelectedIdx === idx && entry.onPrimary && !entry.primaryDisabled) {
          entry.onPrimary();
        } else {
          this.shopSelectedIdx = idx;
          this.renderShopSelection();
        }
      });
      this.shopList.appendChild(btn);
    });

    this.renderShopSelection();
  }

  private renderShopSelection(): void {
    const cards = Array.from(this.shopList.querySelectorAll<HTMLButtonElement>('.rpg-item-card'));
    cards.forEach((c, idx) => {
      const sel = idx === this.shopSelectedIdx;
      c.classList.toggle('selected', sel);
      if (sel) c.scrollIntoView({ block: 'nearest' });
    });

    const entry = this.shopEntries[this.shopSelectedIdx];
    if (entry) {
      this.shopInspector.innerHTML = entry.renderInspector();
      const btn = this.shopInspector.querySelector<HTMLButtonElement>('[data-shop-primary]');
      if (btn && entry.onPrimary) {
        btn.addEventListener('click', () => entry.onPrimary!());
      }
    }
    this.renderShopPrompts();
  }

  private renderShopPrompts(): void {
    const entry = this.shopEntries[this.shopSelectedIdx];
    const parts: string[] = [
      `<button class="rpg-prompt-btn" data-shop-prompt="sort" type="button">${psGlyph('square')} Ordenar</button>`,
    ];
    if (entry?.primaryLabel && !entry.primaryDisabled) {
      parts.push(`<button class="rpg-prompt-btn" data-shop-prompt="primary" type="button">${psGlyph('cross')} ${entry.primaryLabel}</button>`);
    }
    parts.push(`<button class="rpg-prompt-btn" data-shop-prompt="close" type="button">${psGlyph('circle')} Cerrar</button>`);
    this.shopBottomPrompts.innerHTML = parts.join('');

    this.shopBottomPrompts.querySelector('[data-shop-prompt="sort"]')?.addEventListener('click', () => this.triggerShopSort());
    this.shopBottomPrompts.querySelector('[data-shop-prompt="primary"]')?.addEventListener('click', () => this.confirmShopPrimary());
    this.shopBottomPrompts.querySelector('[data-shop-prompt="close"]')?.addEventListener('click', () => this.cb.onCloseShop());
  }

  /* =========================================================================
     ENDING (INTERACTIVE COMIC / SLIDESHOW VIEWER) & GAME OVER
     ========================================================================= */
  showEnding(endingId: EndingId | null, score: number): void {
    this.endingModal.classList.toggle('visible', endingId !== null);
    this.endingActionCb = null;
    this.endingCurrentId = endingId;
    this.endingScore = score;
    this.endingSlideIdx = 0;
    this.endingSlideTimer = 0;
    if (!endingId) return;
    this.renderEndingSlide();
  }

  private renderEndingSlide(): void {
    const endingId = this.endingCurrentId;
    if (!endingId) return;
    const end = ENDINGS[endingId];
    const totalStorySlides = end.slides.length;
    const isCreditsSlide = this.endingSlideIdx >= totalStorySlides;

    this.endingTitle.textContent = isCreditsSlide
      ? `${end.title} · Créditos`
      : `${end.title} (${this.endingSlideIdx + 1}/${totalStorySlides})`;

    if (isCreditsSlide) {
      this.endingBody.innerHTML = `
        <div class="ending-slideshow">
          <div class="ending-credits-card">
            <span class="ending-voice-pill">${uiIcon('seal', '15px')} Epílogo completado</span>
            <h3 class="ending-credits-title">JURAMENTO DE CUARZO</h3>
            <p class="ending-credits-sub">${end.title} · ${end.subtitle}</p>
            <div class="ending-credits-list">
              <div><strong>Final alcanzado</strong><br>${end.title}</div>
              <div><strong>Puntuación final</strong><br>${this.endingScore}</div>
              <div><strong>Crónica de la Cuarta</strong><br>Vado Ceniza · La Sima · Alto Sello</div>
              <div><strong>Gracias por jugar</strong><br>El sello aguarda tu próxima vigilia</div>
            </div>
            <div class="ending-actions-row" style="justify-content:center;margin-top:6px;">
              <button id="btn-ending-replay-slides" class="rpg-action-btn" type="button">Ver epílogo de nuevo</button>
              <button id="btn-ending-title" class="rpg-action-btn" type="button">${inputProfile.get_glyph_for_action('menu_cancel')} Menú Principal</button>
              <button id="btn-ending-restart" class="rpg-action-btn" type="button">${inputProfile.get_glyph_for_action('menu_confirm')} Nueva Vigilia</button>
            </div>
          </div>
        </div>
      `;
      this.endingActionCb = () => this.cb.onRestartFromEnding();
      document.getElementById('btn-ending-replay-slides')?.addEventListener('click', () => {
        this.endingSlideIdx = 0;
        this.endingSlideTimer = 0;
        this.cb.onReplayEndingVoice(endingId);
        this.renderEndingSlide();
      });
      document.getElementById('btn-ending-title')?.addEventListener('click', () => {
        if (this.cb.onReturnToTitleFromEnding) {
          this.cb.onReturnToTitleFromEnding();
        } else {
          this.cb.onRestartFromEnding();
        }
      });
      document.getElementById('btn-ending-restart')?.addEventListener('click', () => this.cb.onRestartFromEnding());
      return;
    }

    const slide = end.slides[this.endingSlideIdx];
    const dotsHtml = end.slides
      .map(
        (_s, idx) =>
          `<button class="ending-dot ${idx === this.endingSlideIdx ? 'active' : ''}" data-slide-idx="${idx}" type="button" aria-label="Viñeta ${idx + 1}"></button>`
      )
      .join('');

    this.endingBody.innerHTML = `
      <div class="ending-slideshow">
        <div class="ending-slide-stage" id="ending-slide-stage" role="button" tabindex="0" title="Haz clic para avanzar">
          <img class="ending-slide-img" src="${slide.imagePath}" alt="${slide.captionTitle}">
          <div class="ending-slide-caption">
            <span class="ending-slide-kicker">${slide.captionTitle} · ${end.subtitle}</span>
            ${slide.quote ? `<p class="ending-slide-quote">${slide.quote}</p>` : ''}
            <p class="ending-slide-text">${slide.text}</p>
          </div>
        </div>
        <div class="ending-progress-track">
          <div id="ending-progress-fill" class="ending-progress-fill" style="width:0%"></div>
        </div>
        <div class="ending-slide-footer">
          <div class="ending-dots">
            ${dotsHtml}
            <span class="ending-voice-pill" style="margin-left:6px;">${uiIcon('resonance', '14px')} Narración · Avance automático (6 s)</span>
          </div>
          <div class="ending-actions-row" style="margin-top:0;">
            <button id="btn-ending-replay-voice" class="rpg-action-btn" type="button">Repetir voz</button>
            ${
              this.endingSlideIdx > 0
                ? `<button id="btn-ending-prev" class="rpg-action-btn" type="button">Anterior</button>`
                : ''
            }
            <button id="btn-ending-next" class="rpg-action-btn" type="button">
              ${inputProfile.get_glyph_for_action('menu_confirm')} ${
                this.endingSlideIdx >= totalStorySlides - 1 ? 'Ver Créditos' : 'Siguiente'
              }
            </button>
          </div>
        </div>
      </div>
    `;

    this.endingActionCb = () => this.advanceEndingSlide();
    document.getElementById('ending-slide-stage')?.addEventListener('click', () => this.advanceEndingSlide());
    document.getElementById('btn-ending-next')?.addEventListener('click', () => this.advanceEndingSlide());
    document.getElementById('btn-ending-prev')?.addEventListener('click', () => this.prevEndingSlide());
    document.getElementById('btn-ending-replay-voice')?.addEventListener('click', () => this.cb.onReplayEndingVoice(endingId));
    this.endingBody.querySelectorAll<HTMLButtonElement>('[data-slide-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.slideIdx);
        if (Number.isFinite(idx) && idx !== this.endingSlideIdx) {
          this.endingSlideIdx = idx;
          this.endingSlideTimer = 0;
          this.cb.onUiSfx('move');
          this.renderEndingSlide();
        }
      });
    });
  }

  advanceEndingSlide(): void {
    if (!this.endingCurrentId) return;
    const end = ENDINGS[this.endingCurrentId];
    if (this.endingSlideIdx < end.slides.length) {
      this.endingSlideIdx += 1;
      this.endingSlideTimer = 0;
      this.cb.onUiSfx('confirm');
      this.renderEndingSlide();
    } else {
      this.cb.onRestartFromEnding();
    }
  }

  prevEndingSlide(): void {
    if (!this.endingCurrentId || this.endingSlideIdx <= 0) return;
    this.endingSlideIdx -= 1;
    this.endingSlideTimer = 0;
    this.cb.onUiSfx('move');
    this.renderEndingSlide();
  }

  tickEnding(dt: number): void {
    if (!this.endingCurrentId) return;
    const end = ENDINGS[this.endingCurrentId];
    if (this.endingSlideIdx >= end.slides.length) return; // Credits slide does not auto-advance
    this.endingSlideTimer += dt;
    const pct = Math.min(100, (this.endingSlideTimer / this.endingSlideDuration) * 100);
    const fill = document.getElementById('ending-progress-fill');
    if (fill) fill.style.width = `${pct.toFixed(1)}%`;
    if (this.endingSlideTimer >= this.endingSlideDuration) {
      this.endingSlideIdx += 1;
      this.endingSlideTimer = 0;
      this.renderEndingSlide();
    }
  }

  showGameOver(visible: boolean, onRetry: () => void): void {
    this.endingModal.classList.toggle('visible', visible);
    this.endingActionCb = null;
    this.endingCurrentId = null;
    if (!visible) return;
    this.endingTitle.textContent = 'La vigilia se extingue';
    this.endingBody.innerHTML = `
      <p>El cuarzo reclama a Sela antes de cerrar su inventario. La deuda permanece abierta en Vado Ceniza.</p>
      <div style="margin-top:14px;display:flex;justify-content:flex-end">
        <button id="btn-retry-gameover" class="rpg-action-btn" type="button">${inputProfile.get_glyph_for_action('menu_confirm')} Volver a Vado Ceniza</button>
      </div>
    `;
    const runRetry = () => {
      this.endingModal.classList.remove('visible');
      onRetry();
    };
    this.endingActionCb = runRetry;
    document.getElementById('btn-retry-gameover')?.addEventListener('click', runRetry);
  }

  confirmEndingAction(): void {
    this.endingActionCb?.();
  }
}
