import { t as _t } from './i18n/index';
import { compruebaRush, empiezaRush, sale as saleRush, type Rush } from './juego/bossRush';
import type { Marca } from './juego/nocturnos';
import { empiezaTutorial, type Practica } from './juego/practica';
import * as THREE from 'three';
import { aperturaActiva, reproduceApertura } from './ui/apertura';
import { SelaRig } from './systems/selaRig';
import { ImpactVfx } from './systems/impactVfx';
import { setTouchControls } from '@pillowfort/web-kit/platform';
import { GameAudio } from './systems/audio';
import { aplicaHtml, esIdiomaVisible, idiomaActual, idiomaInicial, setIdioma } from './i18n';
import type { LiveEnemy } from './systems/combat';
import { playerEconomy } from './systems/economy';
import { createPostFx, type PostFxRig } from './systems/postfx';
import { bindAutoSave, saveProgress, clampCameraDistance, clampDofIntensity, clampFontScale, clampMusicVolume, clampPostFxLevel, clampSfxVolume, clampTimeScale, clampUiSfxVolume, clampVoiceVolume, clearProgress, createDefaultProgress, loadProgress, loadSettings, saveSettings } from './systems/storage';
import { StatusParticleRig, type StatusParticleTextures } from './systems/statusParticles';
import { ESTILO_INICIAL, type EstiloMundo } from './data/estilos';
import { NPC_PATRULLAN } from './data/npcPatrulla';
import { ParticleVfxSystem } from './systems/vfx';
import { AscuaVfx } from './systems/ascuaVfx';
import { ShieldVfx } from './systems/shieldVfx';
import type { PendingBossDrop, PersistentProgress, PostFxLevel, ScreenMode, StatusInstance, WeatherType } from './types';
import { GameHUD } from './ui/hud';
import type { Pulso } from './data/combos';
import { LegendVfx } from './systems/legendVfx';
import { creaProyectil, liberaProyectil } from './systems/proyectiles';
import { ComboGuia } from './ui/comboGuia';
import { BotonArte } from './ui/botonArte';
import { inputProfile } from './systems/inputProfile';
import type { BuiltZone, SharedTextures } from './world/zones';
import { Scenery, disposeObject, warningTexture } from './world/scenery';
import { type ActiveVfx, type DashAfterimage, type QuestMarkerEntry, GROUNDED_BILLBOARD_Q } from './juego/comun';
import * as escena from './juego/escena';
import * as misiones from './juego/misiones';
import * as botin from './juego/botin';
import * as entrada from './juego/entrada';
import * as combateSela from './juego/combateSela';
import * as dano from './juego/dano';
import * as enemigos from './juego/enemigos';
import * as custodios from './juego/custodios';
import * as bichos from './juego/bichos';
import * as efectos from './juego/efectos';
import * as menus from './juego/menus';
import * as simulacion from './juego/simulacion';
import * as consola from './juego/consola';
import * as mazmorra from './juego/mazmorra';
import * as npcs from './juego/npcs';
import * as estadosSela from './juego/estadosSela';

export class JuramentoGame {
  canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  renderer!: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera!: THREE.PerspectiveCamera;
  postfx!: PostFxRig;
  timer = new THREE.Timer();

  hemiLight = new THREE.HemisphereLight(0x70849c, 0x2c2926, 1.4);
  dirLight = new THREE.DirectionalLight(0xffd7a8, 2.3);
  pooledLights: THREE.PointLight[] = [];
  baseLightIntensities: number[] = [];
  fog = new THREE.FogExp2(0x161b22, 0.018);

  textures!: SharedTextures;
  /** Materiales de muestra que mantienen vivos los programas ya compilados de todas las zonas */
  materialesPrecalentados: THREE.Material[] = [];
  spriteTexCache = new Map<string, THREE.Texture>();
  texLoader = new THREE.TextureLoader();

  audio = new GameAudio();
  hud!: GameHUD;
  vfxParticles!: ParticleVfxSystem;
  statusParticleTextures!: StatusParticleTextures;
  playerStatusParticles!: StatusParticleRig;

  progress: PersistentProgress = createDefaultProgress();
  screen: ScreenMode = 'title';
  menuOpenedFromTitle = false;
  paused = false;
  currentZone: BuiltZone | null = null;
  /** Nivel de Sela congelado al entrar en la zona: fija el nivel de los comunes y del Rey Ciego durante la visita */
  nivelEntradaZona = 1;
  npcMeshes: THREE.Object3D[] = [];
  arenaNpcMeshes: Array<{ id: string; group: THREE.Group; isArenaNpc: boolean }> = [];
  npcSprites: THREE.Mesh[] = [];
  npcPatrullan = NPC_PATRULLAN;
  npcPatrols: npcs.NpcPatrulla[] = [];
  activeNpcId: string | null = null;
  questMarkersGroup = new THREE.Group();
  questMarkers: QuestMarkerEntry[] = [];
  bossDropsGroup = new THREE.Group();
  liveBossDrops: Array<{
    drop: PendingBossDrop;
    group: THREE.Group;
    sprite: THREE.Mesh;
    ring: THREE.Mesh;
    glowDisc: THREE.Mesh;
    sparkleTimer: number;
    chimeCooldown: number;
    phase: number;
  }> = [];
  coinPickupsGroup = new THREE.Group();
  liveCoinPickups: Array<{
    group: THREE.Group;
    coinMesh: THREE.Mesh;
    glowRing: THREE.Mesh;
    value: number;
    startX: number;
    startZ: number;
    targetX: number;
    targetZ: number;
    x: number;
    z: number;
    spawnElapsed: number;
    spawnDuration: number;
    peakY: number;
    phase: number;
    collected: boolean;
    collectElapsed: number;
  }> = [];
  enemies: LiveEnemy[] = [];
  vfxList: ActiveVfx[] = [];
  vfxGroup = new THREE.Group();
  dashAfterimages: DashAfterimage[] = [];
  dashTrailAccum = 0;

  // Sela 8-dir sprite rig + occlusion silhouette
  playerGroup = new THREE.Group();
  readonly rig = new SelaRig();
  readonly selaTex: THREE.Texture = this.rig.texture;
  readonly impactVfx = new ImpactVfx(GROUNDED_BILLBOARD_Q);
  readonly magia = new LegendVfx(GROUNDED_BILLBOARD_Q);
  readonly guia = new ComboGuia();
  readonly botonArte = new BotonArte(() => { if (this.screen === 'playing') this.arteLegendario(); });
  /** cadena de golpes en curso ('ddf'), segundos que queda abierto el contragolpe, acercamiento de camara y golpes diferidos */
  cadena = '';
  pulso: Pulso = 'd';
  contraTimer = 0;
  arteCd = 0;
  zoomGolpe = 0;
  diferidos: { t: number; f: () => void }[] = [];
  /** Ataque pulsado antes de tiempo: sale en cuanto se puede */
  attackBuffer = 0;
  playerMoved = 0;
  selaMesh!: THREE.Mesh;
  selaSilhouetteMesh!: THREE.Mesh;
  selaSilMat!: THREE.ShaderMaterial;
  chargeRing!: THREE.Mesh;
  readonly escudo = new ShieldVfx();
  readonly ascua = new AscuaVfx();
  playerDirRow = 0; // 0=S,1=SW,2=W,3=NW,4=N,5=NE,6=E,7=SE
  playerFacing = new THREE.Vector2(0, 1);
  walkAnimTime = 0;
  stepSoundTimer = 0;
  readonly velSela = new THREE.Vector2();
  readonly tmpVel = new THREE.Vector2();
  /** x: inclinacion, y: giro del plano en diagonal */
  readonly ladeo = new THREE.Vector2();
  playerKbVx = 0;
  playerKbVz = 0;
  playerFlashTimer = 0;
  playerFlashColor = 0xff4444;

  // Combat & movement state
  keys = new Set<string>();
  attackHeld = false;
  practica: Practica | null = null;
  /** segundos seguidos de calma, para abrir el tutorial de armas */
  calmaTutorial = 0;
  /** Boss Rush en curso */
  rush: Rush | null = null;
  /** circulos que avisan en el suelo los ataques de los subjefes de noche */
  marcas: Marca[] = [];
  chargeTime = 0;
  comboResetTimer = 0;
  hitComboCount = 0;
  /** Espera entre devoluciones de ATB del Estoque */
  ecoEstoque = 0;
  /** Hoja de Vado: golpes encadenados acumulados (0..4 = +0..16 %) y segundos para perderlos */
  vadoRitmo = 0;
  vadoRitmoTimer = 0;
  hitComboTimer = 0;
  readonly hitComboMaxTime = 4.2;
  attackCooldown = 0;
  dodgeTimer = 0;
  dodgeCooldown = 0;
  dodgeDir = new THREE.Vector2(0, 1);
  blockActive = false;
  shieldActiveTimer = 0;
  readonly shieldMaxDuration = 8.0;
  shieldCooldownTimer = 0;
  readonly shieldMaxCooldown = 10.0;
  shieldPoise = 100;
  parryWindowTimer = 0;
  blockPulseTimer = 0;
  playerRecoilTimer = 0;
  invulnTimer = 0;
  perfectDodgeSlowMo = 0;
  frostDiscountTimer = 0;
  iceWallDefTimer = 0;
  readonly maxAtb = 4.0;
  imbuedAttackReady = false;
  hitstopTimer = 0;
  shakeTimer = 0;
  /** segundos que queda la caida final de Sela antes de enseñar la derrota */
  caidaMuerte = 0;
  /** el jugador ya pidio volver a Vado Ceniza mientras caia */
  derrotaPedida = false;
  /** segundos que quedan de la resurreccion por el ascua: el mundo espera */
  renacer = 0;
  /** segundos de campo de fuerza tras la resurreccion */
  campoAscua = 0;
  playerStatuses: StatusInstance[] = [];
  /** segundos que quedan de proteccion contra cada estado nuevo */
  statusProtection: Partial<Record<import('./types').StatusType, number>> = {};
  /** Petrificacion a 3 cargas: de piedra sin moverse ni actuar */
  stoneTimer = 0;
  /** Tambaleo: 0,5 s sin moverse ni atacar y 3 s de inmunidad despues */
  staggerBlock = 0;
  staggerImmune = 0;
  lastAtbSegment = 1;

  // Internal Day/Night Clock (1x = 5 real minutes per 24h day) & Weather System
  weather: WeatherType = 'despejado';
  stormClock = 0;
  stormActive = false;
  stormPoints!: THREE.Points;
  rainLines!: THREE.LineSegments;
  timeScale = 1;
  lanternNightMult = 1.0;

  // Dialogue & Shop state
  activeDialogueId: string | null = null;
  /** personaje, letrero o altar con el que se esta hablando */
  hablaCon: string | null = null;
  relojMisiones = 0;
  activeShopId: 'shop_vado' | 'shop_alto_sello' | null = null;
  nearestInteractLabel: string | null = null;
  nearestInteractAction: (() => void) | null = null;

  unsubAutoSave: (() => void) | null = null;
  prevGamepadButtons: boolean[] = [];
  gpNavCooldown = 0;
  cameraDistancePercent = 100;
  dofIntensityPercent = 120;
  filmGrainLevel: PostFxLevel = 0;
  chromaticAberrationLevel: PostFxLevel = 0;
  musicVolumePercent = 75;
  voiceVolumePercent = 90;
  uiSfxEnabled = true;
  uiSfxVolumePercent = 85;
  sfxVolumePercent = 80;
  camFocusX = 0;
  camFocusZ = 5.5;
  smoothCamDist = 11.8;

  setIdioma(lang: 'es' | 'en' | 'zz'): void {
    setIdioma(lang);
    aplicaHtml();
    this.hud?.refrescaTextosIdioma?.();
  }

  persistSettings(): void {
    void saveSettings({
      idioma: idiomaActual() === 'en' ? 'en' : 'es',
      fontScale: this.hud.getFontScale(),
      cameraDistance: this.cameraDistancePercent,
      dofIntensity: this.dofIntensityPercent,
      filmGrain: this.filmGrainLevel,
      chromaticAberration: this.chromaticAberrationLevel,
      worldStyle: this.estilo,
      timeScale: this.timeScale,
      musicVolume: this.musicVolumePercent,
      voiceVolume: this.voiceVolumePercent,
      uiSfxEnabled: this.uiSfxEnabled,
      uiSfxVolume: this.uiSfxVolumePercent,
      sfxVolume: this.sfxVolumePercent,
      inputBindings: inputProfile.getProfileSnapshot().bindings,
    });
  }

  async boot(): Promise<void> {
    setIdioma(idiomaInicial());
    aplicaHtml();
    this.initRenderer();
    this.initLightsAndParticles();
    this.vfxParticles = new ParticleVfxSystem(this.scene);
    this.magia.hojas.vfx = this.vfxParticles;
    this.scene.add(this.questMarkersGroup);
    this.scene.add(this.bossDropsGroup);
    this.scene.add(this.coinPickupsGroup);

    this.hud = new GameHUD({
      onStartNew: () => { if (this.textures && !this.startingGame && !aperturaActiva()) void reproduceApertura().then(() => this.startGame(true)); },
      onContinue: () => void this.startGame(false),
      onOpenTitleOptions: () => {
        this.audio.uiSfx('confirm', 1.0, 'menu_abrir');
        this.openMenu('system', true);
      },
      onAttack: () => this.performMeleeCombo(),
      onChargedAttack: () => this.performChargedAttack(),
      onDodge: () => this.performDodge(),
      onBlock: () => this.triggerBlockParry(),
      onCastSpell: (slot) => this.castSpellSlot(slot),
      onUseQuickItem: (slot) => this.useQuickItemSlot(slot),
      onCambiaEquipo: () => this.cambiaDeEquipo(1),
      onBossRush: () => { if (this.textures && !aperturaActiva()) void empiezaRush(this, this.hud.btnContinue.style.display !== 'none'); },
      onSaleRush: () => { this.closeMenu(false); saleRush(this); },
      onTutorialArmas: () => { this.closeMenu(false); empiezaTutorial(this); },
      onEligeEquipo: (i) => this.eligeEquipo(i),
      onInteractClick: () => this.triggerInteract(),
      onOpenMenu: (tab) => {
        this.audio.uiSfx('confirm', 1.0, 'menu_abrir');
        this.openMenu(tab);
      },
      onCloseMenu: () => this.closeMenu(),
      onToggleMute: () => this.audio.toggleMute(),
      isMuted: () => this.audio.isMuted(),
      onUiSfx: (kind) => this.audio.uiSfx(kind),
      onUiPopupChime: () => this.audio.playUiPopupChime(),
      onMusicVolumeChange: (percent) => {
        const clamped = clampMusicVolume(percent);
        this.musicVolumePercent = clamped;
        this.audio.setMusicVolume(clamped);
        this.hud.applyMusicVolume(clamped);
        this.persistSettings();
      },
      onVoiceVolumeChange: (percent) => {
        const clamped = clampVoiceVolume(percent);
        this.voiceVolumePercent = clamped;
        this.audio.setVoiceVolume(clamped);
        this.hud.applyVoiceVolume(clamped);
        this.persistSettings();
      },
      onUiSfxEnabledChange: (enabled) => {
        this.uiSfxEnabled = Boolean(enabled);
        this.audio.setUiSfxEnabled(this.uiSfxEnabled);
        this.hud.applyUiSfxEnabled(this.uiSfxEnabled);
        this.persistSettings();
      },
      onUiSfxVolumeChange: (percent) => {
        const clamped = clampUiSfxVolume(percent);
        this.uiSfxVolumePercent = clamped;
        this.audio.setUiSfxVolume(clamped);
        this.hud.applyUiSfxVolume(clamped);
        this.persistSettings();
      },
      onSfxVolumeChange: (percent) => {
        const clamped = clampSfxVolume(percent);
        this.sfxVolumePercent = clamped;
        this.audio.setSfxVolume(clamped);
        this.hud.applySfxVolume(clamped);
        this.persistSettings();
      },
      onPreviewVoice: () => this.audio.playVoicePreview(),
      onPreviewSfx: () => this.audio.playSfxPreview(),
      onResetAudioMix: () => {
        this.musicVolumePercent = 75;
        this.voiceVolumePercent = 90;
        this.uiSfxEnabled = true;
        this.uiSfxVolumePercent = 85;
        this.sfxVolumePercent = 80;
        this.audio.setMusicVolume(75);
        this.audio.setVoiceVolume(90);
        this.audio.setUiSfxEnabled(true);
        this.audio.setUiSfxVolume(85);
        this.audio.setSfxVolume(80);
        this.hud.applyMusicVolume(75);
        this.hud.applyVoiceVolume(90);
        this.hud.applyUiSfxEnabled(true);
        this.hud.applyUiSfxVolume(85);
        this.hud.applySfxVolume(80);
        this.persistSettings();
      },
      onEquiparDesdeAviso: (id) => this.abreEquipoCon(id),
      onAcquisitionPopupStateChange: (open) => {
        if (open) {
          this.keys.clear();
          this.attackHeld = false;
          this.blockActive = false;
          this.chargeTime = 0;
        }
        this.updateTouchControls();
      },
      onFontScaleChange: (percent) => {
        const clamped = clampFontScale(percent);
        this.hud.applyFontScale(clamped);
        this.persistSettings();
      },
      onCameraDistanceChange: (percent) => {
        const clamped = clampCameraDistance(percent);
        this.cameraDistancePercent = clamped;
        this.hud.applyCameraDistance(clamped);
        this.persistSettings();
      },
      onDofIntensityChange: (percent) => {
        const clamped = clampDofIntensity(percent);
        this.dofIntensityPercent = clamped;
        this.postfx.setDofIntensity(clamped);
        this.hud.applyDofIntensity(clamped);
        this.persistSettings();
      },
      onFilmGrainChange: (level) => {
        const clamped = clampPostFxLevel(level);
        this.filmGrainLevel = clamped;
        this.postfx.setFilmGrain(clamped);
        this.hud.applyFilmGrain(clamped);
        this.persistSettings();
      },
      onChromaticAberrationChange: (level) => {
        const clamped = clampPostFxLevel(level);
        this.chromaticAberrationLevel = clamped;
        this.postfx.setChromaticAberration(clamped);
        this.hud.applyChromaticAberration(clamped);
        this.persistSettings();
      },
      onWorldStyleChange: (estilo) => void this.cambiaEstilo(estilo),
      onIdiomaChange: (lang) => {
        if (!esIdiomaVisible(lang)) return;
        setIdioma(lang);
        aplicaHtml();
        this.persistSettings();
        this.hud.refrescaTextosIdioma();
      },
      onTimeScaleChange: (scale) => {
        const clamped = clampTimeScale(scale);
        this.timeScale = clamped;
        this.hud.applyTimeScale(clamped);
        this.persistSettings();
      },
      onInputBindingsSaved: () => {
        this.persistSettings();
      },
      onDialogueChoice: (idx) => this.handleDialogueChoice(idx),
      onCloseDialogue: () => this.closeDialogue(true),
      onDialogueTick: () => this.audio.playDialogueTick(),
      onUseItem: (id) => this.useInventoryItem(id),
      onAssignQuickItem: (id, slot) => this.assignQuickItem(id, slot),
      onEquipWeapon: (wid) => this.equipWeapon(wid),
      onPonArma: (wid, hueco) => this.equipWeapon(wid, hueco),
      onEquipGear: (gid) => this.equipGear(gid),
      onAssignSpell: (sid, slot) => this.assignSpell(sid, slot),
      onCraftRecipe: (recipeId) => {
        this.craftRecipe(recipeId);
      },
      onPrioritizeQuest: (qid) => this.prioritizeQuest(qid),
      onFastTravel: (zid, spawnX = 0, spawnZ = 5.5, poiTitle) => {
        if (this.menuOpenedFromTitle) return;
        if (this.rush) {
          this.audio.uiSfx('cancel');
          this.hud.toast(_t('principal.sin_viaje_rapido_durante_el'), 2.6);
          return;
        }
        if (this.hasActiveBoss()) {
          this.audio.uiSfx('cancel');
          this.hud.toast(_t('principal.viaje_rapido_bloqueado_durante_combate'), 2.6);
          return;
        }
        this.audio.uiSfx('confirm', 1.0, 'viaje');
        this.closeMenu(false);
        this.loadZone(zid, spawnX, spawnZ);
        if (poiTitle) {
          this.hud.toast(_t('principal.viaje_rapido', { p0: poiTitle }), 2.4);
        }
      },
      onBuyItem: (shopId, itemId, kind) => this.buyFromShop(shopId, itemId, kind),
      onSellItem: (itemId, kind) => this.sellInShop(itemId, kind),
      onCloseShop: () => this.closeShop(),
      onRestartFromEnding: () => {
        this.audio.saleFinal();
        this.hud.showEnding(null, this.progress.score);
        void this.startGame(true);
      },
      onReturnToTitleFromEnding: () => {
        this.audio.saleFinal();
        this.hud.showEnding(null, this.progress.score);
        this.screen = 'title';
        this.updateTouchControls();
        this.audio.ambiente(null);
        this.audio.playBgm('title', 1200);
        this.hud.setReady(true);
        this.hud.showTitle(true);
      },
      onReplayEndingVoice: (endingId) => {
        this.audio.unlock();
        this.audio.playEndingVoice(endingId);
      },
      getComputedStats: () => this.getStats(),
    });

    const settings = await loadSettings();
    if (esIdiomaVisible(settings.idioma)) { setIdioma(settings.idioma); aplicaHtml(); }
    inputProfile.loadBindings(settings.inputBindings);
    this.cameraDistancePercent = settings.cameraDistance;
    this.dofIntensityPercent = settings.dofIntensity;
    this.filmGrainLevel = settings.filmGrain;
    this.chromaticAberrationLevel = settings.chromaticAberration;
    this.estilo = settings.worldStyle;
    this.hud.applyWorldStyle(this.estilo);
    this.timeScale = settings.timeScale;
    this.musicVolumePercent = settings.musicVolume;
    this.voiceVolumePercent = settings.voiceVolume;
    this.uiSfxEnabled = settings.uiSfxEnabled;
    this.uiSfxVolumePercent = settings.uiSfxVolume;
    this.sfxVolumePercent = settings.sfxVolume;
    this.smoothCamDist = 11.8 * (this.cameraDistancePercent / 100);
    this.audio.setMusicVolume(settings.musicVolume);
    this.audio.setVoiceVolume(settings.voiceVolume);
    this.audio.setUiSfxEnabled(settings.uiSfxEnabled);
    this.audio.setUiSfxVolume(settings.uiSfxVolume);
    this.audio.setSfxVolume(settings.sfxVolume);
    this.postfx.setDofIntensity(settings.dofIntensity);
    this.postfx.setFilmGrain(settings.filmGrain);
    this.postfx.setChromaticAberration(settings.chromaticAberration);
    this.hud.applyFontScale(settings.fontScale);
    this.hud.applyCameraDistance(settings.cameraDistance);
    this.hud.applyDofIntensity(settings.dofIntensity);
    this.hud.applyFilmGrain(settings.filmGrain);
    this.hud.applyChromaticAberration(settings.chromaticAberration);
    this.hud.applyTimeScale(settings.timeScale);
    this.hud.applyMusicVolume(settings.musicVolume);
    this.hud.applyVoiceVolume(settings.voiceVolume);
    this.hud.applyUiSfxEnabled(settings.uiSfxEnabled);
    this.hud.applyUiSfxVolume(settings.uiSfxVolume);
    this.hud.applySfxVolume(settings.sfxVolume);
    this.hud.syncMuteButton(this.audio.isMuted());

    await this.loadCoreAssets();
    this.buildPlayerRig();
    await this.precalientaMateriales();

    const loaded = await loadProgress();
    this.progress = loaded.data;
    playerEconomy.syncFromProgress(this.progress);
    this.loadZone(this.progress.zone, this.progress.playerX, this.progress.playerZ);

    this.bindInputs();

    // Precalentado de texturas y shaders criticos antes de mostrar el boton de inicio (evita tirones en primer golpe/conjuro/derrota/clima)
    this.renderer.initTexture(warningTexture());

    const ocultos: THREE.Object3D[] = [];
    for (const g of [this.impactVfx.group, this.magia.group, this.escudo.mesh, this.ascua.group, this.rainLines, this.playerStatusParticles.group]) g.traverse((o) => {
      if (!o.visible) {
        o.visible = true;
        ocultos.push(o);
      }
    });
    // Proyectil, anillo y un enemigo de cada clase + un custodio para compilar todos sus shaders antes de empezar
    const { x: jx, z: jz } = this.playerGroup.position, hay = this.enemies.length;
    const tmpCal: THREE.Mesh[] = [];
    const proy = creaProyectil('fire', 0xff6820, 1, 0, 1.6, this.camera.quaternion);
    proy.position.set(jx, 0.9, jz);
    this.scene.add(proy);
    tmpCal.push(proy);
    const aroCal = new THREE.Mesh(
      new THREE.CircleGeometry(1, 16),
      new THREE.MeshBasicMaterial({ map: warningTexture(), blending: THREE.AdditiveBlending, color: 0x72e0ee, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
    );
    aroCal.position.set(jx, 0.3, jz);
    this.scene.add(aroCal);
    tmpCal.push(aroCal);
    for (const k of ['sabueso', 'errante', 'acolito', 'centinela'] as const) this.spawnEnemy('calienta', k, jx, jz);
    const previoRt = this.renderer.getRenderTarget();
    const rtCal = new THREE.WebGLRenderTarget(1, 1);
    this.renderer.setRenderTarget(rtCal);
    await this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.setRenderTarget(previoRt);
    rtCal.dispose();
    this.postfx.composer.render();
    escena.calientaProgramas.call(this, escena.materialesDeEscena.call(this));
    this.renderer.getContext().finish();
    for (const m of tmpCal) {
      this.scene.remove(m);
      if (m === proy) liberaProyectil(m);
      else {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    }
    // Mantener vivos 2 materiales de referencia (brilloCristal y anillo) evita que Three.js borre el programa WebGL al salir de una zona sin enemigos
    for (const e of this.enemies.splice(hay)) {
      if (e.arch.kind === 'errante' || e.arch.kind === 'centinela') {
        (e.spriteMesh.material as THREE.Material).userData.shared = true;
        (e.silhouetteMesh?.material as THREE.Material | undefined) && ((e.silhouetteMesh!.material as THREE.Material).userData.shared = true);
      }
      e.statusParticles?.dispose();
      e.bicho?.rig.dispose();
      this.scene.remove(e.group);
      disposeObject(e.group);
    }
    for (const o of ocultos) o.visible = false;
    await compruebaRush(this);
    this.registerWindowGame();
    this.hud.setReady(loaded.hasSave);

    this.timer.reset();
    requestAnimationFrame((t) => this.loop(t));
    if (this.rescate === 'seguir') void this.startGame(false);
  }

  stageW = 0;
  stageH = 0;
  measureStageSize(): { w: number; h: number } {
    const stageEl = document.getElementById('viewport-16x9');
    if (stageEl) {
      const rect = stageEl.getBoundingClientRect();
      if (rect.width >= 2 && rect.height >= 2) {
        this.stageW = Math.round(rect.width);
        this.stageH = Math.round(rect.height);
        return { w: this.stageW, h: this.stageH };
      }
    }
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const w = Math.min(vw, (vh * 16) / 9);
    const h = Math.min(vh, (vw * 9) / 16);
    this.stageW = Math.max(1, Math.round(w));
    this.stageH = Math.max(1, Math.round(h));
    return { w: this.stageW, h: this.stageH };
  }

  getStageSize(): { w: number; h: number } {
    if (this.stageW >= 2 && this.stageH >= 2) return { w: this.stageW, h: this.stageH };
    return this.measureStageSize();
  }

  initRenderer(): void {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false, // EffectComposer renderiza a un RenderTarget sin MSAA; evitar MSAA en el backbuffer ahorra VRAM y resolve
      powerPreference: 'high-performance',
    });
    this.renderer.debug.checkShaderErrors = false;
    try { this.rescate = sessionStorage.getItem('rescate'); sessionStorage.removeItem('rescate'); if (sessionStorage.getItem('rescates')) this.graficaJusta = true; } catch { /* sin almacenamiento no hay rescate */ }
    const dpr = Math.min(window.devicePixelRatio || 1, this.graficaJusta ? 1 : 1.5);
    const { w, h } = this.getStageSize();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    // Strictly locked 16:9 horizontal camera aspect (fit-to-bounds letterbox/pillarbox)
    this.camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.5, 120);
    this.camera.position.set(0, 12.5, 16.5);
    this.camera.lookAt(0, 0.8, 3);

    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x0d1017);
    this.scene.add(this.vfxGroup);

    this.postfx = createPostFx(this.renderer, this.scene, this.camera, w, h);

    window.addEventListener('resize', () => this.onResize());
    document.addEventListener('fullscreenchange', () => this.onResize());
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.pausaPrevia = this.paused;
      this.paused = true;
      this.canvas.style.visibility = 'hidden'; // sin contexto el navegador lo pinta de blanco
      window.clearTimeout(this.esperaGrafica);
      this.esperaGrafica = window.setTimeout(() => void this.rescataGrafica(), 3000);
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      window.clearTimeout(this.esperaGrafica);
      this.canvas.style.visibility = '';
      this.paused = this.pausaPrevia;
    });
  }

  esperaGrafica = 0;
  rescate: string | null = null;
  graficaJusta = false;
  pausaPrevia = false;
  /** El navegador no devolvio la grafica: guarda, recarga y sigue la partida con menos carga. Dos intentos por pestaña. */
  async rescataGrafica(): Promise<void> {
    if (document.hidden) {
      document.addEventListener('visibilitychange', () => { this.esperaGrafica = window.setTimeout(() => void this.rescataGrafica(), 3000); }, { once: true });
      return;
    }
    let veces = 2;
    try {
      veces = Number(sessionStorage.getItem('rescates') ?? 0);
      if (veces < 2) {
        const jugando = this.screen === 'playing' && this.progress.hp > 0;
        if (jugando) await saveProgress(this.snapshotProgress());
        sessionStorage.setItem('rescates', String(veces + 1));
        sessionStorage.setItem('rescate', jugando ? 'seguir' : 'titulo');
      }
    } catch { veces = 2; }
    if (veces < 2) location.reload();
    else this.hud.toast(_t('principal.la_tarjeta_grafica_dejo_de'), 600);
  }

  onResize(): void {
    const { w, h } = this.measureStageSize();
    this.camera.aspect = 16 / 9;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.postfx.resize(w, h);
  }

  loadTexture(path: string, pixelArt = false): Promise<THREE.Texture> {
    return new Promise((resolve) => {
      this.texLoader.load(
        path,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          if (pixelArt) {
            tex.magFilter = THREE.NearestFilter;
            tex.minFilter = THREE.NearestFilter;
            tex.generateMipmaps = false;
          }
          resolve(tex);
        },
        undefined,
        () => {
          const fallback = new THREE.DataTexture(new Uint8Array([120, 120, 130, 255]), 1, 1);
          fallback.needsUpdate = true;
          resolve(fallback);
        }
      );
    });
  }

  estilo: EstiloMundo = ESTILO_INICIAL;
  mazSesion = mazmorra.sesionMaz();
  /** ya se vio vivo a algun guardian en esta visita */
  mazGuardas = false;
  readonly escenarios = new Map<EstiloMundo, Promise<Scenery>>();

  startingGame = false;
  cargaDiferida: Promise<void> | null = null;
  async startGame(reset: boolean): Promise<void> {
    if (!this.textures || this.startingGame) return;
    this.startingGame = true;
    try {
      this.audio.unlock();
      void this.audio.init().then(() => {
        if (reset) {
          this.audio.playNewGameStart();
        } else {
          this.audio.uiSfx('confirm');
        }
        this.audio.playBgm(this.hasActiveBoss() || this.getActiveSubjefe() ? 'boss' : escena.musicaDeZona(this.progress.zone));
      });

      void escena.precargaDiferida.call(this);
      if (reset) {
        await clearProgress();
        this.resetCombatState(true);
        this.hud.dlgHistory = [];
        this.progress = createDefaultProgress();
        this.progress.coins = 0;
        this.progress.equippedArmor = 'armor.marked_rags';
        playerEconomy.syncFromProgress(this.progress);
        playerEconomy.notifyEquipmentChanged('armor', this.progress.equippedArmor);
        this.applyEquippedArmorSprite();
        this.loadZone(this.progress.zone, this.progress.playerX, this.progress.playerZ);
      } else {
        playerEconomy.syncFromProgress(this.progress);
        this.applyEquippedArmorSprite();
      }

      this.caidaMuerte = 0;
      this.derrotaPedida = false;
      this.rig.cancel();
      this.rig.update(0, 0, false);
      this.screen = 'playing';
      this.audio.ambiente(escena.ambienteDeZona(this.progress.zone));
      this.hud.showTitle(false);
      this.updateTouchControls();

      if (!this.unsubAutoSave) {
        this.unsubAutoSave = bindAutoSave(
          () => this.snapshotProgress(),
          () => this.screen === 'playing' && this.progress.hp > 0
        );
      }
    } finally {
      this.startingGame = false;
    }
  }

  updateTouchControls(): void {
    const enJuego = this.screen === 'playing' && !this.hud?.isAcquisitionPopupOpen();
    this.botonArte.ver(enJuego);
    if (enJuego) {
      setTouchControls({
        dpad: 'wasd',
        a: { get label() { return _t('principal.atacar'); }, key: 'KeyJ' },
        b: { get label() { return _t('principal.dash'); }, key: 'Space' },
        x: { get label() { return _t('principal.usar'); }, key: 'KeyE' },
        y: { get label() { return _t('principal.parry'); }, key: 'KeyF' },
      });
    } else {
      setTouchControls(null);
    }
  }

  snapshotProgress(): PersistentProgress {
    return {
      ...this.progress,
      playerX: Math.round(this.playerGroup.position.x * 100) / 100,
      playerZ: Math.round(this.playerGroup.position.z * 100) / 100,
    };
  }

  gamepadModifier: 'none' | 'skills' | 'items' = 'none';
  menuHeldDirX = 0;
  menuHeldDirY = 0;
  kbNavCooldown = 0;
  prevStickDirX = 0;
  prevStickDirY = 0;
  colorGuia = 0;
  formaClima = { value: 0 };
  climaPintado: WeatherType | null = null;

  /** Enemigo que acaba de encadenar otro golpe este cuadro (para lanzar la animacion siguiente) */
  enCadena: LiveEnemy | null = null;
  /** pausa comun entre ataques especiales de los enemigos corrientes */
  turnoBicho = 0;
  /** ya se ha explicado el escudo del Guardian */
  avisoEscudo = false;
  /** Enemigo cuyo turno se esta resolviendo */
  atacante: LiveEnemy | undefined;

  camAlza = 0;
  readonly relojJefe = { value: 0 };

  /** Resolucion interna: si no llega a 50 fps prueba un escalon menos, y solo se lo queda si de verdad gana fluidez. */
  calidad = 1;
  msMedio = 16.7;
  calidadEspera = 4;
  msAntes = 0;
  cuadro = false;
  ajustaCalidad(dt: number): void {
    if (dt > 0.2) return;
    this.msMedio += (dt * 1000 - this.msMedio) * Math.min(1, dt * 0.9);
    this.calidadEspera -= dt;
    if (this.calidadEspera > 0) return;
    let q = this.calidad;
    if (this.msAntes > 0) {
      const mejora = this.msMedio < this.msAntes * 0.92;
      this.msAntes = 0;
      this.calidadEspera = mejora ? 3 : 45;
      if (mejora) return;
      q = Math.min(1, q + 0.14);
    } else if (this.msMedio > 20 && q > 0.7) {
      this.msAntes = this.msMedio;
      this.calidadEspera = 4;
      q -= 0.14;
    } else if (this.msMedio < 17.1 && q < 1 && this.calidadEspera < -20) {
      this.calidadEspera = 6;
      q = Math.min(1, q + 0.14);
    } else return;
    this.calidad = q;
    this.postfx.composer.setPixelRatio(this.renderer.getPixelRatio() * q);
  }

  loop(time: number): void {
    requestAnimationFrame((t) => this.loop(t));
    this.timer.update(time);
    if (this.screen === 'playing') this.ajustaCalidad(this.timer.getDelta());
    this.magia.escala(this.renderer.domElement.height * this.calidad);
    const dt = Math.min(this.timer.getDelta(), 0.05);
    this.stepSimulation(dt);
    // con la calidad bajada, las sombras se rehacen un cuadro si y otro no
    this.renderer.shadowMap.autoUpdate = this.calidad >= 1 || (this.cuadro = !this.cuadro);
    this.postfx.advanceGrain(time * 0.001);
    this.postfx.composer.render();
  }
}
/** Los metodos por temas viven en juego/ y se suman aqui a la clase */
type T_escena = typeof escena;
type T_misiones = typeof misiones;
type T_botin = typeof botin;
type T_entrada = typeof entrada;
type T_combateSela = typeof combateSela;
type T_dano = typeof dano;
type T_enemigos = typeof enemigos;
type T_custodios = typeof custodios;
type T_bichos = typeof bichos;
type T_efectos = typeof efectos;
type T_menus = typeof menus;
type T_simulacion = typeof simulacion;
type T_consola = typeof consola;
type T_mazmorra = typeof mazmorra;
type T_npcs = typeof npcs;
type T_estadosSela = typeof estadosSela;
export interface JuramentoGame extends T_escena, T_misiones, T_botin, T_entrada, T_combateSela, T_dano, T_enemigos, T_custodios, T_bichos, T_efectos, T_menus, T_simulacion, T_consola, T_mazmorra, T_npcs, T_estadosSela {}
Object.assign(JuramentoGame.prototype, escena, misiones, botin, entrada, combateSela, dano, enemigos, custodios, bichos, efectos, menus, simulacion, consola, mazmorra, npcs, estadosSela);

const app = new JuramentoGame();
void app.boot();
export { BANCOS } from './data/bancosSonido';
