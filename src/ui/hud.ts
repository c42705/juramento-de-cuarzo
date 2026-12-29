import { t as _t } from '../i18n/index';
import { Aro } from './aro';
import type { Cara } from './aro';
import { ESTILO_INICIAL, type EstiloMundo } from '../data/estilos';
import { CoinDisplay } from './coinDisplay';
import { rotuloRecoger } from './objetos';
import type { AcquisitionPopupPayload, DialogueLine, DialogueSide, EndingId, MenuTabId, PersistentProgress } from '../types';
import { psGlyph, uiIcon } from './glyphs';
import { inputProfile } from '../systems/inputProfile';
import { Map25DView, type MapSelectionState } from './map25d';
import { ControllerDiagramWidget } from './controllerDiagram';
import { Muneco } from './muneco';
import type { HudCallbacks, EquipSubCat, InvSubCat, JournalSubCat, SortMode, ListEntry } from './hud/comun';
import * as ajustes from './hud/ajustes';
import * as avisos from './hud/avisos';
import * as combate from './hud/combate';
import * as dialogos from './hud/dialogos';
import * as menu from './hud/menu';
import * as pestanas from './hud/pestanas';
import * as sistema from './hud/sistema';
import * as tienda from './hud/tienda';
import * as finales from './hud/finales';
import * as huecos from './hud/huecos';
import * as ficha from './hud/ficha';
export type { EnvHudInfo, BossHudInfo, HudCallbacks } from './hud/comun';

export class GameHUD {
  titleEl = document.getElementById('title-screen')!;
  titleLayerSky = document.getElementById('title-layer-sky');
  titleLayerVado = document.getElementById('title-layer-vado');
  titleLayerMid = document.getElementById('title-layer-mid');
  titleLayerSela = document.getElementById('title-layer-sela');
  titleParallaxTime = 0;
  titlePointerTargetX = 0;
  titlePointerTargetY = 0;
  titlePointerSmoothX = 0;
  titlePointerSmoothY = 0;
  btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  btnContinue = document.getElementById('btn-continue') as HTMLButtonElement;
  btnRush = document.getElementById('btn-rush') as HTMLButtonElement;
  /** se ha visto un final; y se esta jugando ahora mismo */
  rushAbierto = false;
  enRush = false;
  rotuloRush = '';
  btnTitleOptions = document.getElementById('btn-title-options') as HTMLButtonElement;
  titleFooterPrompts = document.getElementById('title-footer-prompts')!;

  hudEl = document.getElementById('hud')!;
  playerHudEl = document.getElementById('player-hud')!;
  hpFrameEl = document.getElementById('hud-hp-frame')!;
  hpLagEl = document.getElementById('hud-hp-lag')!;
  hpFillEl = document.getElementById('hud-hp-fill')!;
  hpNumEl = document.getElementById('hud-hp-num')!;
  statusesEl = document.getElementById('hud-statuses')!;
  envPillEl = document.getElementById('hud-env-pill')!;
  lastStatusKey = '';
  lastBossStatusKey = '';
  lastEnvKey = '';
  lastHpWidth = '';
  lastHpNum = '';
  lastHpAriaNow = '';
  lastHpAriaMax = '';
  lastHudCls = '';
  lastBossVisible = false;
  lastBossCls = '';
  lastBossRecarga = '';
  lastBossName = '';
  lastBossPhase = '';
  lastBossWeakTitle = '';
  lastBossHpWidth = '';
  lastBossStaggerWidth = '';
  lastBossStaggerNum = '';
  bossStaggerNumEl: HTMLElement | null = null;
  lastBossTitle = '';
  lastBossOvWidth = '';
  lastBossOvSec = '';
  lastInteractKey = '';
  lastInteractVisible = false;
  lastShieldCls = '';
  lastShieldInner = '';
  lastPoiseOuter = '';
  lastComboVisible = false;
  lastComboNum = '';
  lastComboBonus = '';
  lastComboBar = '';
  lastAroKey = '';
  carasCache: Cara[] = [];

  // Quest Tracker
  questTrackerEl = document.getElementById('quest-tracker')!;
  lastQuestKey = '';

  // Boss Health & Posture Bar
  bossHudEl = document.getElementById('boss-hud')!;
  bossEmblemEl = document.getElementById('boss-emblem')!;
  bossNameEl = document.getElementById('boss-hud-name')!;
  bossPhaseEl = document.getElementById('boss-hud-phase')!;
  bossWeakEl = document.getElementById('boss-hud-weak')!;
  bossHpLagEl = document.getElementById('boss-hp-lag')!;
  bossHpFillEl = document.getElementById('boss-hp-fill')!;
  bossStaggerFillEl = document.getElementById('boss-stagger-fill')!;
  bossStatusesEl = document.getElementById('boss-hud-statuses')!;
  bossTitleEl = document.getElementById('boss-hud-title')!;
  bossOverloadFillEl = document.getElementById('boss-overload-fill')!;
  bossOverloadSecEl = document.getElementById('boss-overload-sec')!;

  // Dynamic Battle Skill Stack
  aro = new Aro({ habilidad: (i) => this.cb.onCastSpell(i), objeto: (i) => this.cb.onUseQuickItem(i), cambia: () => this.cb.onCambiaEquipo() });
  /** hay un mando enchufado: los iconos llevan sus botones y no las teclas */
  conMando = false;
  esperaMando = 0;

  interactBtn = document.getElementById('interact-prompt') as HTMLButtonElement;
  toastEl = document.getElementById('toast-banner')!;
  toastTimer = 0;
  perfectDodgeBannerEl = document.getElementById('perfect-dodge-banner')!;
  perfectDodgeSubEl = document.getElementById('pd-banner-sub')!;
  perfectDodgeBannerTimer = 0;

  // Dark Mineral Frosted-Glass Dialogue Layer
  dlgLayer = document.getElementById('dialogue-layer')!;
  dlgBackdrop = document.getElementById('dlg-dim-backdrop')!;
  dlgPortraitLeft = document.getElementById('dlg-portrait-left')!;
  dlgPortraitLeftImg = document.getElementById('dlg-portrait-left-img') as HTMLImageElement;
  dlgPortraitRight = document.getElementById('dlg-portrait-right')!;
  dlgPortraitRightImg = document.getElementById('dlg-portrait-right-img') as HTMLImageElement;
  dlgNamePlate = document.getElementById('dlg-nameplate')!;
  dlgExprBadge = document.getElementById('dlg-expr-badge')!;
  dlgSpeaker = document.getElementById('dlg-speaker')!;
  dlgMessageBox = document.getElementById('dlg-message-box')!;
  dlgText = document.getElementById('dlg-text')!;
  dlgChoices = document.getElementById('dlg-choices')!;
  dlgFooterProgress = document.getElementById('dlg-footer-progress')!;
  dlgFooterPrompts = document.getElementById('dlg-footer-prompts')!;
  dlgBtnAuto = document.getElementById('dlg-btn-auto') as HTMLButtonElement;
  dlgBtnLog = document.getElementById('dlg-btn-log') as HTMLButtonElement;
  dlgHistoryModal = document.getElementById('dlg-history-modal')!;
  dlgHistoryClose = document.getElementById('dlg-history-close') as HTMLButtonElement;
  dlgHistoryList = document.getElementById('dlg-history-list')!;
  dlgFocusIdx = 0;
  dlgVisibleChoices: number[] = [];
  dlgActive = false;
  dlgLines: DialogueLine[] = [];
  dlgLineIdx = 0;
  dlgProgress: PersistentProgress | null = null;
  dlgFormattedHtml = '';
  dlgTotalChars = 0;
  dlgRevealedChars = 0;
  dlgTypeAccum = 0;
  dlgTyping = false;
  dlgCharsSinceTick = 0;
  dlgLockoutTimer = 0;
  dlgAutoAdvance = false;
  dlgAutoTimer = 0;
  dlgHistoryOpen = false;
  dlgHistory: Array<{ speaker: string; side: DialogueSide; html: string }> = [];

  // Full-screen RPG Menu
  menuModal = document.getElementById('menu-modal')!;
  menuMiddleEl = document.querySelector('#menu-modal .rpg-middle') as HTMLElement;
  menuTabsEl = document.getElementById('menu-tabs')!;
  menuSectionIcon = document.getElementById('menu-section-icon')!;
  menuSectionTitle = document.getElementById('menu-section-title')!;
  menuSubbar = document.getElementById('menu-subbar')!;
  menuList = document.getElementById('menu-list')!;
  menuInspector = document.getElementById('menu-inspector')!;
  menuBottomStats = document.getElementById('menu-bottom-stats')!;
  menuBottomPrompts = document.getElementById('menu-bottom-prompts')!;

  // 2.5D Tilted Map & Interactive PlayStation Controller Diagram
  map25dView: Map25DView | null = null;
  lastMapSelection: MapSelectionState | null = null;
  lastCustodianCombat = false;
  controllerDiagram: ControllerDiagramWidget;
  controlsDiagramFocused = false;
  lastInteractLabel: string | null = null;

  // Full-screen RPG Shop
  shopModal = document.getElementById('shop-modal')!;
  shopTabsEl = document.getElementById('shop-tabs')!;
  shopSectionIcon = document.getElementById('shop-section-icon')!;
  shopSectionTitle = document.getElementById('shop-section-title')!;
  shopSubbar = document.getElementById('shop-subbar')!;
  shopList = document.getElementById('shop-list')!;
  shopInspector = document.getElementById('shop-inspector')!;
  shopBottomStats = document.getElementById('shop-bottom-stats')!;
  shopBottomPrompts = document.getElementById('shop-bottom-prompts')!;

  endingModal = document.getElementById('ending-modal')!;
  endingTitle = document.getElementById('ending-title')!;
  endingBody = document.getElementById('ending-body')!;

  cb: HudCallbacks;

  // Navigation & UI state
  titleFocusIdx = 0;
  activeMenuTab: MenuTabId = 'equipment';
  equipSubCat: EquipSubCat = 'weapons';
  invSubCat: InvSubCat = 'all';
  journalSubCat: JournalSubCat = 'pending';
  sortMode: SortMode = 'default';
  menuSelectedIdx = 0;
  /** hueco de arma con el cursor encima, o -1 si el cursor esta en la lista */
  huecoFoco = -1;
  /** hueco elegido que espera arma, o -1 */
  huecoDestino = -1;
  /** arma elegida que espera hueco */
  armaPendiente: import('../types').WeaponId | null = null;
  menuEntries: ListEntry[] = [];
  skillAssignSlot = 0;

  shopTab: 'buy' | 'sell' | 'craft' = 'buy';
  shopSelectedIdx = 0;
  shopEntries: ListEntry[] = [];
  currentShopId: 'shop_vado' | 'shop_alto_sello' | null = null;
  shopCantidad = 1;
  shopVisto = '';
  selaMuneco = new Muneco();

  // Ficha de material de una receta de la Forja
  fichaModal: HTMLElement | null = null;
  fichaAbierta = false;
  fichaRecipeId: string | null = null;
  fichaMatIdx = 0;
  fichaZonaIdx = 0;

  lastProgress: PersistentProgress | null = null;
  lastInBattle = false;
  fontScalePercent = 100;
  cameraDistancePercent = 100;
  dofIntensityPercent = 120;
  timeScale = 1;
  musicVolumePercent = 75;
  voiceVolumePercent = 90;
  uiSfxEnabled = true;
  uiSfxVolumePercent = 85;
  sfxVolumePercent = 80;
  endingActionCb: (() => void) | null = null;
  endingCurrentId: EndingId | null = null;
  endingScore = 0;
  /** textos de las paginas segun la partida; null = los de siempre */
  endingTextos: string[] | null = null;
  endingSlideIdx = 0;
  endingSlideTimer = 0;
  readonly endingSlideDuration = 6.0;

  // Acquisition Popup Modal & Queue
  acqModal = document.getElementById('acquisition-modal')!;
  acqPanel = document.getElementById('acq-panel')!;
  acqEyebrow = document.getElementById('acq-eyebrow')!;
  acqCategoryBadge = document.getElementById('acq-category-badge')!;
  acqQueuePill = document.getElementById('acq-queue-pill')!;
  acqIconImg = document.getElementById('acq-icon-img') as HTMLImageElement;
  acqItemName = document.getElementById('acq-item-name')!;
  acqStatsRow = document.getElementById('acq-stats-row')!;
  acqDescription = document.getElementById('acq-description')!;
  acqEspecial = document.getElementById('acq-especial')!;
  acqPassive = document.getElementById('acq-passive')!;
  acqNextAction = document.getElementById('acq-next-action')!;
  acqNextLabel = document.getElementById('acq-next-label')!;
  acqNextText = document.getElementById('acq-next-text')!;
  acqHint = document.getElementById('acq-hint')!;
  btnAcqEquip = document.getElementById('btn-acq-equip') as HTMLButtonElement;
  /** ultima pieza equipable de la tanda de avisos */
  acqEquipable: string | null = null;
  btnAcqAccept = document.getElementById('btn-acq-accept') as HTMLButtonElement;
  acqQueue: AcquisitionPopupPayload[] = [];
  acqActive: AcquisitionPopupPayload | null = null;
  acqBatchTotal = 0;
  acqBatchShown = 0;
  menuCoinDisplay: CoinDisplay | null = null;
  shopCoinDisplay: CoinDisplay | null = null;

  constructor(cb: HudCallbacks) {
    this.cb = cb;

    const menuCoinHost = document.getElementById('menu-coin-display');
    if (menuCoinHost) {
      this.menuCoinDisplay = new CoinDisplay(menuCoinHost);
    }
    const shopCoinHost = document.getElementById('shop-coin-display');
    if (shopCoinHost) {
      this.shopCoinDisplay = new CoinDisplay(shopCoinHost);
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

    this.titleFooterPrompts.innerHTML = _t('ui.hud.span_class_prompt_item_navegar', { p0: psGlyph('dpad'), p1: inputProfile.get_glyph_for_action('menu_confirm') });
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
    this.btnRush.addEventListener('click', () => cb.onBossRush());
    this.btnTitleOptions.addEventListener('click', () => cb.onOpenTitleOptions());
    [this.btnStart, this.btnContinue, this.btnRush, this.btnTitleOptions].forEach((btn) => {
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
    this.btnAcqEquip.addEventListener('click', () => this.equipaDesdeAviso());
    this.btnAcqAccept.addEventListener('click', () => this.dismissAcquisitionPopup());

    // Live UI glyph refresh whenever PlayStation bindings change!
    inputProfile.on('bindings_changed', () => {
      this.aro.refresca();
      if (this.lastInteractLabel) {
        this.interactBtn.innerHTML = `${inputProfile.get_glyph_for_action('interact')} <span class="battle-key">E</span> <span>${rotuloRecoger(this.lastInteractLabel)}</span>`;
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

  estilo: EstiloMundo = ESTILO_INICIAL;

  floatingLayerEl = document.getElementById('floating-damage-layer');
  comboHudEl = document.getElementById('combo-hud');
  comboNumEl = document.getElementById('combo-num');
  comboBonusEl = document.getElementById('combo-bonus-pill');
  comboBarFillEl = document.getElementById('combo-bar-fill');
  crystalRingsEl = document.getElementById('player-crystal-rings');
  crystalPoiseRingEl = document.getElementById('crystal-poise-ring') as SVGCircleElement | null;
  crystalShieldRingEl = document.getElementById('crystal-shield-ring') as SVGCircleElement | null;
}
/** Los metodos por temas viven en hud/ y se suman aqui a la clase */
type T_ajustes = typeof ajustes;
type T_avisos = typeof avisos;
type T_combate = typeof combate;
type T_dialogos = typeof dialogos;
type T_menu = typeof menu;
type T_pestanas = typeof pestanas;
type T_sistema = typeof sistema;
type T_tienda = typeof tienda;
type T_finales = typeof finales;
type T_huecos = typeof huecos;
type T_ficha = typeof ficha;
export interface GameHUD extends T_ajustes, T_avisos, T_combate, T_dialogos, T_menu, T_pestanas, T_sistema, T_tienda, T_finales, T_ficha, T_huecos {}
Object.assign(GameHUD.prototype, ajustes, avisos, combate, dialogos, menu, pestanas, sistema, tienda, finales, ficha, huecos);

