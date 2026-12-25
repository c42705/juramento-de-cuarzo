import * as THREE from 'three';
import { SelaRig, RIG_W, RIG_H, RIG_M_POR_PX, RIG_PAD } from './systems/selaRig';
import type { SelaAction } from './systems/selaRig';
import { ImpactVfx } from './systems/impactVfx';
import { setTouchControls } from '@pillowfort/web-kit/platform';
import {
  buildEquipmentAcquisitionPayload,
  buildItemAcquisitionPayload,
  buildWeaponAcquisitionPayload,
  EQUIPMENT,
  getArmorSpriteSheet,
  ITEMS,
  SHOPS,
  WEAPONS,
} from './data/items';
import { DIALOGUES, ZONE_META } from './data/narrative';
import {
  activateQuestInSlot,
  getActiveMainQuest,
  getActiveSideQuest,
  getPrioritizedQuest,
  getTrackedQuests,
} from './data/quests';
import { canCraftRecipe, CRAFT_RECIPES } from './data/recipes';
import { SPELLS } from './data/spells';
import { GameAudio, isCustodianKind } from './systems/audio';
import {
  applyStatus,
  computeBossMaxHp,
  computeScoreDifficultyScaling,
  ENEMY_ARCHETYPES,
  hasStatus,
  type LiveEnemy,
} from './systems/combat';
import {
  getBuyPrice,
  getEquipmentSellPrice,
  getItemSellPrice,
  playerEconomy,
  rollEnemyCoinDrop,
} from './systems/economy';
import { ENEMY_LOOT_TABLES } from './systems/lootTable';
import {
  calculateAbilityEffect,
  calculateEquipmentIP,
  getElementalMultiplier,
  getStatusDurationDefault,
  hasAmplifyingStatus,
  ProgressionTier,
} from './systems/progression';
import { createPostFx, type PostFxRig } from './systems/postfx';
import {
  bindAutoSave,
  clampCameraDistance,
  clampDofIntensity,
  clampFontScale,
  clampMusicVolume,
  clampSfxVolume,
  clampTimeScale,
  clampUiSfxVolume,
  clampVoiceVolume,
  clearProgress,
  createDefaultProgress,
  loadProgress,
  loadSettings,
  saveProgress,
  saveSettings,
} from './systems/storage';
import {
  loadStatusParticleTextures,
  StatusParticleRig,
  type StatusParticleTextures,
} from './systems/statusParticles';
import { FORMA, daForma } from './systems/formas';
import { ESTILO_INICIAL, type EstiloMundo } from './data/estilos';
import { ParticleVfxSystem } from './systems/vfx';
import type { BossClip } from './data/jefesLibreto';
import { atlasJefe, atlasesJefe, brilloCristal, cenizaDe, creaRig } from './systems/jefeRig';
import { ShieldVfx } from './systems/shieldVfx';
import type {
  AcquisitionPopupPayload,
  ArmorId,
  AccessoryId,
  ElementType,
  EndingId,
  MenuTabId,
  PendingBossDrop,
  PersistentProgress,
  ScreenMode,
  SpellId,
  StatusInstance,
  StatusType,
  WeaponId,
  WeatherType,
  ZoneId,
} from './types';
import { GameHUD, type BossHudInfo, type EnvHudInfo } from './ui/hud';
import { COMBOS, CONTRA, FUGAZ, LEGENDARIAS, elementoDe, encadena, type Efecto, type Golpe, type Pulso } from './data/combos';
import { LegendVfx, NUM_ELEM } from './systems/legendVfx';
import { ComboGuia } from './ui/comboGuia';
import { inputProfile, type GameActionId, type PsButtonId } from './systems/inputProfile';
import { evaluateGateUnlocked, MAP_ROOMS } from './world/mapData';
import { createProceduralPropTextures } from './world/proceduralTextures';
import { buildZone, type BuiltZone, type SharedTextures } from './world/zones';
import { Scenery, disposeZoneGroup, sceneryUniforms, warningTexture, addRimLight } from './world/scenery';

interface WeaponVfxProfile {
  outerHex: number;
  coreHex: number;
  sparkHex: number;
  particleCount: number;
  sfxKind: 'swish' | 'swoosh' | 'fire' | 'frost' | 'night' | 'crystal';
}

const WEAPON_VFX_PROFILES: Record<WeaponId, WeaponVfxProfile> = {
  'weapon.cracked_sword': {
    outerHex: 0xc8d2dc,
    coreHex: 0xf4f7fa,
    sparkHex: 0xe0e6ec,
    particleCount: 10,
    sfxKind: 'swish',
  },
  'weapon.vado_blade': {
    outerHex: 0xe2d4b4,
    coreHex: 0xfff8e6,
    sparkHex: 0xf2dca6,
    particleCount: 12,
    sfxKind: 'swoosh',
  },
  'weapon.quartz_dagger': {
    outerHex: 0x7ef5e8,
    coreHex: 0xffffff,
    sparkHex: 0x9ef8ff,
    particleCount: 16,
    sfxKind: 'crystal',
  },
  'weapon.sun_edge': {
    outerHex: 0xff7820,
    coreHex: 0xfff0a0,
    sparkHex: 0xffb838,
    particleCount: 22,
    sfxKind: 'fire',
  },
  'weapon.frost_fang': {
    outerHex: 0x58e4ff,
    coreHex: 0xe8fcff,
    sparkHex: 0xa6f4ff,
    particleCount: 22,
    sfxKind: 'frost',
  },
  'weapon.night_verdict': {
    outerHex: 0xa84cff,
    coreHex: 0xf0c8ff,
    sparkHex: 0xc878ff,
    particleCount: 22,
    sfxKind: 'night',
  },
};

interface ActiveVfx {
  mesh: THREE.Object3D;
  vx: number;
  vz: number;
  life: number;
  maxLife: number;
  radius: number;
  damage: number;
  element: ElementType;
  appliesStatus?: 'burn' | 'chill' | 'frozen' | 'marked' | 'stagger';
  secondaryStatus?: 'burn' | 'chill' | 'frozen' | 'marked' | 'stagger';
  ignoresDefRatio?: number;
  hitIds: Set<string>;
  expand?: boolean;
  fromEnemy?: boolean;
  /** Quien lanzo el golpe: sin esto el parry no aturde a nadie */
  owner?: LiveEnemy;
  unblockable?: boolean;
  breaksParry?: boolean;
  sourceComboStep?: number;
  carga?: number;
  remate?: number;
  colorHex?: number;
}

interface DashAfterimage {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface QuestMarkerEntry {
  group: THREE.Group;
  baseY: number;
  prioritized: boolean;
  phase: number;
}

/**
 * Exact measured bottom transparent padding fraction per sprite PNG so feet sit flush on y = 0.
 */
const SPRITE_BOTTOM_PAD: Record<string, number> = {
  'assets/sprites/sela_walk.png': 0.0,
  'assets/sprites/npc_clerigo.png': 0.082,
  'assets/sprites/npc_mercader.png': 0.062,
  'assets/sprites/npc_recaudador.png': 0.062,
  'assets/sprites/enemy_acolito.png': 0.074,
  'assets/sprites/enemy_errante.png': 0.062,
  'assets/sprites/enemy_sabueso.png': 0.184,
  'assets/sprites/boss_centinela.png': 0.031,
  'assets/sprites/boss_centinela_awakened.png': 0.008,
  'assets/sprites/boss_maren.png': 0.039,
  'assets/sprites/boss_maren_awakened.png': 0.008,
  'assets/sprites/boss_rey_ciego.png': 0.055,
  'assets/sprites/boss_rey_ciego_awakened.png': 0.008,
};

/**
 * Grounded HD-2D standee orientation: subtle ~14° tilt toward the 45° diorama camera
 * while pivoting at the feet (y = 0) so characters never float like camera-pasted stickers
 * and cast crisp directional shadows onto the ground behind them.
 */
/** Altura de los custodios por fase, en metros (Sela mide 1,7) */
const BOSS_TALLA = [2.25, 3.9, 5.6];
const BOSS_ALCANCE = [0.78, 1.15, 1.5];
const BOSS_CUERPO = [0.9, 1.45, 2.05];
const GROUNDED_BILLBOARD_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.24, 0, 0));

function createGroundedSpriteGeometry(
  width: number,
  height: number,
  bottomPadFrac = 0
): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height);
  // Shift plane up so local origin (0, 0, 0) sits directly at the sprite's visual feet
  geo.translate(0, (0.5 - bottomPadFrac) * height, 0);
  return geo;
}

const CONTACT_SHADOW_MAT = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  uniforms: { uOpacity: { value: 0.72 } },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uOpacity;
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float core = 1.0 - smoothstep(0.06, 0.58, d);
      float penumbra = (1.0 - smoothstep(0.28, 1.0, d)) * 0.58;
      float alpha = clamp(max(core, penumbra), 0.0, 1.0) * uOpacity;
      gl_FragColor = vec4(0.015, 0.02, 0.045, alpha);
    }
  `,
});

function createContactShadow(radius = 0.72): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2.15, radius * 1.62);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, CONTACT_SHADOW_MAT);
  // Sit at y = 0.048 so contact shadows never get buried under roads (y = 0.03) or arenas (y = 0.04)
  m.position.y = 0.048;
  m.renderOrder = 3;
  return m;
}

/**
 * Renders a crisp glowing silhouette ONLY when the character sprite is occluded behind
 * closer 3D world geometry (trees, pillars, boulders, wells, walls) via GreaterDepth test.
 */
function createOcclusionSilhouetteMaterial(
  tex: THREE.Texture | null,
  colorHex: number,
  opacity = 0.62,
  repeatX = 1,
  repeatY = 1
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: tex },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uOffset: { value: new THREE.Vector2(0, 0) },
      uRepeat: { value: new THREE.Vector2(repeatX, repeatY) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform vec2 uOffset;
      uniform vec2 uRepeat;
      varying vec2 vUv;
      void main() {
        vec2 sampleUv = vUv * uRepeat + uOffset;
        vec4 texel = texture2D(uMap, sampleUv);
        if (texel.a < 0.42) discard;
        // Subtle vertical gradient rim so the silhouette reads clearly against dark obstacles
        vec3 col = mix(uColor * 0.78, uColor * 1.25, clamp(vUv.y, 0.0, 1.0));
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });
}

/** Color de los ataques: el cuarzo del Centinela es azul hasta que despierta */
const colorJefe = (e: LiveEnemy): number | undefined => 
  e.arch.kind === 'centinela' ? (e.phase === 1 ? 0xffc64a : e.arch.weaponColor)
  : e.arch.kind === 'maren' ? (e.furia ? 0xb45cff : e.phase === 3 ? 0xd8f6ff : 0x7fe0f4)
  : e.arch.kind === 'rey_ciego' ? [0xff4a52, 0xff3040, 0xffb43c][e.phase - 1]
  : e.arch.weaponColor;
/** brillo del custodio en las fases II, III y furia */
const BRILLO: Record<string, number[]> = { centinela: [0x9c5418, 0xb52430], maren: [0x2a88b5, 0x3ec8e8, 0x7a3ec8], rey_ciego: [0xa82c34, 0xb5742c] };
/** golpes de la cadena en cada fase; el Rey remata con el verdugo desde la fase II */
/** color con el que despiertan a la fase II y a la III */
const COLOR_DESPERTAR: Record<string, [number, number]> = { centinela: [0xff9b38, 0xff3b42], maren: [0x62e2ff, 0xdff6ff], rey_ciego: [0xb564ff, 0xffb43c] };
const CADENA = (e: LiveEnemy): number => (e.arch.kind === 'rey_ciego' ? e.phase + 1 : e.phase);

class JuramentoGame {
  private canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  private renderer!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera!: THREE.PerspectiveCamera;
  private postfx!: PostFxRig;
  private timer = new THREE.Timer();

  private hemiLight = new THREE.HemisphereLight(0x70849c, 0x2c2926, 1.4);
  private dirLight = new THREE.DirectionalLight(0xffd7a8, 2.3);
  private pooledLights: THREE.PointLight[] = [];
  private baseLightIntensities: number[] = [];
  private fog = new THREE.FogExp2(0x161b22, 0.018);

  private textures!: SharedTextures;
  private spriteTexCache = new Map<string, THREE.Texture>();
  private texLoader = new THREE.TextureLoader();

  private audio = new GameAudio();
  private hud!: GameHUD;
  private vfxParticles!: ParticleVfxSystem;
  private statusParticleTextures!: StatusParticleTextures;
  private playerStatusParticles!: StatusParticleRig;

  private progress: PersistentProgress = createDefaultProgress();
  private screen: ScreenMode = 'title';
  private menuOpenedFromTitle = false;
  private paused = false;
  private currentZone: BuiltZone | null = null;
  private npcMeshes: THREE.Object3D[] = [];
  private arenaNpcMeshes: Array<{ id: string; group: THREE.Group; isArenaNpc: boolean }> = [];
  private npcSprites: THREE.Mesh[] = [];
  private questMarkersGroup = new THREE.Group();
  private questMarkers: QuestMarkerEntry[] = [];
  private bossDropsGroup = new THREE.Group();
  private liveBossDrops: Array<{
    drop: PendingBossDrop;
    group: THREE.Group;
    sprite: THREE.Mesh;
    ring: THREE.Mesh;
    glowDisc: THREE.Mesh;
    sparkleTimer: number;
    chimeCooldown: number;
    phase: number;
  }> = [];
  private coinPickupsGroup = new THREE.Group();
  private liveCoinPickups: Array<{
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
  private enemies: LiveEnemy[] = [];
  private vfxList: ActiveVfx[] = [];
  private vfxGroup = new THREE.Group();
  private dashAfterimages: DashAfterimage[] = [];
  private dashTrailAccum = 0;

  // Sela 8-dir sprite rig + occlusion silhouette
  private playerGroup = new THREE.Group();
  private readonly rig = new SelaRig();
  private readonly selaTex: THREE.Texture = this.rig.texture;
  private readonly impactVfx = new ImpactVfx(GROUNDED_BILLBOARD_Q);
  private readonly magia = new LegendVfx(GROUNDED_BILLBOARD_Q);
  private readonly guia = new ComboGuia();
  /** cadena de golpes en curso ('ddf'), segundos que queda abierto el contragolpe, acercamiento de camara y golpes diferidos */
  private cadena = '';
  private pulso: Pulso = 'd';
  private contraTimer = 0;
  private arteCd = 0;
  private zoomGolpe = 0;
  private diferidos: { t: number; f: () => void }[] = [];
  /** Ataque pulsado antes de tiempo: sale en cuanto se puede */
  private attackBuffer = 0;
  private playerMoved = 0;
  private selaMesh!: THREE.Mesh;
  private selaSilhouetteMesh!: THREE.Mesh;
  private selaSilMat!: THREE.ShaderMaterial;
  private chargeRing!: THREE.Mesh;
  private readonly escudo = new ShieldVfx();
  private playerDirRow = 0; // 0=S,1=SW,2=W,3=NW,4=N,5=NE,6=E,7=SE
  private playerFacing = new THREE.Vector2(0, 1);
  private walkAnimTime = 0;
  private stepSoundTimer = 0;
  private readonly velSela = new THREE.Vector2();
  private readonly tmpVel = new THREE.Vector2();
  /** x: inclinacion, y: giro del plano en diagonal */
  private readonly ladeo = new THREE.Vector2();
  private playerKbVx = 0;
  private playerKbVz = 0;
  private playerFlashTimer = 0;
  private playerFlashColor = 0xff4444;

  // Combat & movement state
  private keys = new Set<string>();
  private attackHeld = false;
  private chargeTime = 0;
  private comboResetTimer = 0;
  private hitComboCount = 0;
  private hitComboTimer = 0;
  private readonly hitComboMaxTime = 4.2;
  private attackCooldown = 0;
  private dodgeTimer = 0;
  private dodgeCooldown = 0;
  private dodgeDir = new THREE.Vector2(0, 1);
  private blockActive = false;
  private shieldActiveTimer = 0;
  private readonly shieldMaxDuration = 8.0;
  private shieldCooldownTimer = 0;
  private readonly shieldMaxCooldown = 10.0;
  private shieldPoise = 100;
  private parryWindowTimer = 0;
  private blockPulseTimer = 0;
  private playerRecoilTimer = 0;
  private invulnTimer = 0;
  private perfectDodgeSlowMo = 0;
  private frostDiscountTimer = 0;
  private iceWallDefTimer = 0;
  private readonly maxAtb = 4.0;
  private imbuedAttackReady = false;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private playerStatuses: StatusInstance[] = [];
  private lastAtbSegment = 1;

  // Internal Day/Night Clock (1x = 5 real minutes per 24h day) & Weather System
  private weather: WeatherType = 'despejado';
  private stormClock = 0;
  private stormActive = false;
  private stormPoints!: THREE.Points;
  private rainLines!: THREE.LineSegments;
  private timeScale = 1;
  private lanternNightMult = 1.0;

  // Dialogue & Shop state
  private activeDialogueId: string | null = null;
  private activeShopId: 'shop_vado' | 'shop_alto_sello' | null = null;
  private nearestInteractLabel: string | null = null;
  private nearestInteractAction: (() => void) | null = null;

  private unsubAutoSave: (() => void) | null = null;
  private prevGamepadButtons: boolean[] = [];
  private gpNavCooldown = 0;
  private cameraDistancePercent = 100;
  private dofIntensityPercent = 120;
  private musicVolumePercent = 75;
  private voiceVolumePercent = 90;
  private uiSfxEnabled = true;
  private uiSfxVolumePercent = 85;
  private sfxVolumePercent = 80;
  private camFocusX = 0;
  private camFocusZ = 5.5;
  private smoothCamDist = 11.8;

  private persistSettings(): void {
    void saveSettings({
      fontScale: this.hud.getFontScale(),
      cameraDistance: this.cameraDistancePercent,
      dofIntensity: this.dofIntensityPercent,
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
    this.initRenderer();
    this.initLightsAndParticles();
    this.vfxParticles = new ParticleVfxSystem(this.scene);
    this.scene.add(this.questMarkersGroup);
    this.scene.add(this.bossDropsGroup);
    this.scene.add(this.coinPickupsGroup);

    this.hud = new GameHUD({
      onStartNew: () => void this.startGame(true),
      onContinue: () => void this.startGame(false),
      onOpenTitleOptions: () => {
        this.audio.uiSfx('confirm');
        this.openMenu('system', true);
      },
      onAttack: () => this.performMeleeCombo(),
      onChargedAttack: () => this.performChargedAttack(),
      onDodge: () => this.performDodge(),
      onBlock: () => this.triggerBlockParry(),
      onCastSpell: (slot) => this.castSpellSlot(slot),
      onUseQuickItem: (slot) => this.useQuickItemSlot(slot),
      onInteractClick: () => this.triggerInteract(),
      onOpenMenu: (tab) => {
        this.audio.uiSfx('confirm');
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
      onWorldStyleChange: (estilo) => void this.cambiaEstilo(estilo),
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
      onEquipGear: (gid) => this.equipGear(gid),
      onAssignSpell: (sid, slot) => this.assignSpell(sid, slot),
      onCraftRecipe: (recipeId) => {
        this.craftRecipe(recipeId);
      },
      onPrioritizeQuest: (qid) => this.prioritizeQuest(qid),
      onFastTravel: (zid, spawnX = 0, spawnZ = 5.5, poiTitle) => {
        if (this.hasActiveBoss()) {
          this.audio.uiSfx('cancel');
          this.hud.toast('Viaje rápido bloqueado durante combate contra un Custodio.', 2.6);
          return;
        }
        this.audio.uiSfx('confirm');
        this.closeMenu(false);
        this.loadZone(zid, spawnX, spawnZ);
        if (poiTitle) {
          this.hud.toast(`Viaje rápido · ${poiTitle}`, 2.4);
        }
      },
      onBuyItem: (shopId, itemId, kind) => this.buyFromShop(shopId, itemId, kind),
      onSellItem: (itemId, kind) => this.sellInShop(itemId, kind),
      onCloseShop: () => this.closeShop(),
      onRestartFromEnding: () => {
        this.audio.stopEndingVoice();
        this.hud.showEnding(null, this.progress.score);
        void this.startGame(true);
      },
      onReturnToTitleFromEnding: () => {
        this.audio.stopEndingVoice();
        this.hud.showEnding(null, this.progress.score);
        this.screen = 'title';
        this.updateTouchControls();
        this.audio.playBgm('title', 1200);
        this.hud.showTitle(true);
      },
      onReplayEndingVoice: (endingId) => {
        this.audio.unlock();
        this.audio.playEndingVoice(endingId);
      },
      getComputedStats: () => this.getStats(),
    });

    const settings = await loadSettings();
    inputProfile.loadBindings(settings.inputBindings);
    this.cameraDistancePercent = settings.cameraDistance;
    this.dofIntensityPercent = settings.dofIntensity;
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
    this.hud.applyFontScale(settings.fontScale);
    this.hud.applyCameraDistance(settings.cameraDistance);
    this.hud.applyDofIntensity(settings.dofIntensity);
    this.hud.applyTimeScale(settings.timeScale);
    this.hud.applyMusicVolume(settings.musicVolume);
    this.hud.applyVoiceVolume(settings.voiceVolume);
    this.hud.applyUiSfxEnabled(settings.uiSfxEnabled);
    this.hud.applyUiSfxVolume(settings.uiSfxVolume);
    this.hud.applySfxVolume(settings.sfxVolume);
    this.hud.syncMuteButton(this.audio.isMuted());

    await this.loadCoreAssets();
    this.buildPlayerRig();

    const loaded = await loadProgress();
    this.progress = loaded.data;
    playerEconomy.syncFromProgress(this.progress);
    this.loadZone(this.progress.zone, this.progress.playerX, this.progress.playerZ);

    this.bindInputs();
    this.registerWindowGame();

    // Warm up composer & shaders once before enabling Start button
    // Los efectos guardados tambien se compilan ahora: si no, el primer remate da un tiron
    const ocultos: THREE.Object3D[] = [];
    for (const g of [this.impactVfx.group, this.magia.group, this.escudo.mesh]) g.traverse((o) => {
      if (!o.visible) {
        o.visible = true;
        ocultos.push(o);
      }
    });
    this.postfx.composer.render();
    for (const o of ocultos) o.visible = false;
    this.hud.setReady(loaded.hasSave);

    this.timer.reset();
    requestAnimationFrame((t) => this.loop(t));
  }

  private getStageSize(): { w: number; h: number } {
    const stageEl = document.getElementById('viewport-16x9');
    if (stageEl) {
      const rect = stageEl.getBoundingClientRect();
      if (rect.width >= 2 && rect.height >= 2) {
        return { w: Math.round(rect.width), h: Math.round(rect.height) };
      }
    }
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const w = Math.min(vw, (vh * 16) / 9);
    const h = Math.min(vh, (vw * 9) / 16);
    return { w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
  }

  private initRenderer(): void {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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
      this.paused = true;
    });
  }

  private onResize(): void {
    const { w, h } = this.getStageSize();
    this.camera.aspect = 16 / 9;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.postfx.resize(w, h);
  }

  private initLightsAndParticles(): void {
    this.scene.add(this.hemiLight);

    const isMobile =
      window.matchMedia?.('(pointer: coarse)').matches ||
      Math.min(window.innerWidth, window.innerHeight) < 500;

    this.dirLight.position.set(9, 18, 10);
    this.dirLight.castShadow = true;
    const shadowRes = isMobile ? 1024 : 2048;
    this.dirLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 58;
    this.dirLight.shadow.camera.left = -21;
    this.dirLight.shadow.camera.right = 21;
    this.dirLight.shadow.camera.top = 21;
    this.dirLight.shadow.camera.bottom = -19;
    this.dirLight.shadow.bias = -0.0004;
    this.dirLight.shadow.normalBias = 0.035;
    this.dirLight.shadow.radius = 4.5; // Soft PCF diorama shadow edges
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // Pooled PointLights kept always visible to avoid mid-game shader recompiles (2 on mobile, 3 on desktop + 1 spell flashLight = max 4)
    const maxLights = isMobile ? 2 : 3;
    for (let i = 0; i < maxLights; i++) {
      const pl = new THREE.PointLight(0xffaa44, 0, 18, 1.6);
      pl.position.set(0, 2.5, 0);
      this.scene.add(pl);
      this.pooledLights.push(pl);
    }

    // Quartz storm floating crystal dust particles
    const count = 260;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 6 + 0.3;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x9ceeff,
      size: 0.2,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    });
    this.formaClima = daForma(pMat, false);
    this.stormPoints = new THREE.Points(pGeo, pMat);
    this.scene.add(this.stormPoints);

    // Rain streaks (LineSegments) for Rain (Lluvia) weather state
    const rainCount = 220;
    const rainPositions = new Float32Array(rainCount * 2 * 3);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 42;
      const ry = Math.random() * 8.5 + 0.4;
      const rz = (Math.random() - 0.5) * 42;
      const base = i * 6;
      rainPositions[base] = rx;
      rainPositions[base + 1] = ry;
      rainPositions[base + 2] = rz;
      rainPositions[base + 3] = rx - 0.14;
      rainPositions[base + 4] = ry - 0.56;
      rainPositions[base + 5] = rz;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rMat = new THREE.LineBasicMaterial({
      color: 0xb4dcf5,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rGeo, rMat);
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
  }

  private loadTexture(path: string, pixelArt = false): Promise<THREE.Texture> {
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

  private estilo: EstiloMundo = ESTILO_INICIAL;
  private readonly escenarios = new Map<EstiloMundo, Promise<Scenery>>();
  /** Cada estilo del mundo se carga la primera vez que se pide */
  private cargaEscenario(id: EstiloMundo, sima = this.textures.sima, bark = this.textures.pineBark): Promise<Scenery> {
    let p = this.escenarios.get(id);
    if (!p) {
      p = Scenery.load(sima, bark, Math.min(8, this.renderer.capabilities.getMaxAnisotropy()), id === 'hoy' ? undefined : id);
      p.catch(() => this.escenarios.delete(id));
      this.escenarios.set(id, p);
    }
    return p;
  }
  /** Cambia el decorado sin tocar nada mas: posicion, enemigos y combate siguen como estaban */
  private async cambiaEstilo(id: EstiloMundo): Promise<void> {
    if (id === this.estilo) return;
    const antes = this.estilo;
    this.estilo = id;
    this.hud.applyWorldStyle(id);
    try {
      const esc = await this.cargaEscenario(id);
      if (this.estilo !== id) return; // ya se pidio otro
      this.textures.scenery = esc;
      if (this.currentZone) this.montaDecorado(this.currentZone.id);
      this.persistSettings();
    } catch {
      this.estilo = antes;
      this.hud.applyWorldStyle(antes);
      this.hud.toast('No se pudo cargar ese estilo del mundo', 2.6);
    }
  }

  private async loadCoreAssets(): Promise<void> {
    const [cobble, grass, sima, stoneWall, pineFoliage, pineBark, bushFoliage, moss] = await Promise.all([
      this.loadTexture('assets/textures/tex_cobble.png'),
      this.loadTexture('assets/textures/tex_grass.png'),
      this.loadTexture('assets/textures/tex_sima.png'),
      this.loadTexture('assets/textures/tex_stone_wall.png'),
      this.loadTexture('assets/textures/tex_pine_foliage.png'),
      this.loadTexture('assets/textures/tex_pine_bark.png'),
      this.loadTexture('assets/textures/tex_bush_foliage.png'),
      this.loadTexture('assets/textures/tex_moss.png'),
    ]);
    const props = createProceduralPropTextures();
    const scenery = await this.cargaEscenario(this.estilo, sima, pineBark);
    this.textures = { cobble, grass, sima, stoneWall, pineFoliage, pineBark, bushFoliage, moss, props, scenery };
    await this.rig.equip(this.progress.equippedArmor, this.progress.equippedWeapon);

    // Preload all enemy, awakened boss & NPC sprites
    const spritePaths = [
      'assets/sprites/boss_centinela.png',
      'assets/sprites/boss_centinela_awakened.png',
      'assets/sprites/boss_maren.png',
      'assets/sprites/boss_maren_awakened.png',
      'assets/sprites/boss_rey_ciego.png',
      'assets/sprites/boss_rey_ciego_awakened.png',
      ...['centinela', 'maren', 'rey_ciego'].flatMap(atlasesJefe),
      'assets/sprites/enemy_errante.png',
      'assets/sprites/enemy_sabueso.png',
      'assets/sprites/enemy_acolito.png',
      'assets/sprites/npc_mercader.png',
      'assets/sprites/npc_recaudador.png',
      'assets/sprites/npc_clerigo.png',
    ];
    await Promise.all(
      spritePaths.map(async (p) => {
        const tex = await this.loadTexture(p, true);
        this.spriteTexCache.set(p, tex);
      })
    );

    // Warm-cache ending illustrations & unified skill icons so menus and battle HUD render instantaneously
    for (const url of [
      'assets/ui/ending_shatter.png',
      'assets/ui/ending_shatter_2.png',
      'assets/ui/ending_shatter_3.png',
      'assets/ui/ending_seal.png',
      'assets/ui/ending_seal_2.png',
      'assets/ui/ending_seal_3.png',
      'assets/ui/ending_ash.png',
      'assets/ui/ending_ash_2.png',
      'assets/ui/ending_ash_3.png',
      'assets/ui/atb/icon_ember.png',
      'assets/ui/atb/icon_frost_ring.png',
      'assets/ui/atb/icon_mend.png',
      'assets/ui/atb/icon_storm_lash.png',
      'assets/ui/atb/icon_night_veil.png',
      'assets/ui/atb/icon_crystal_judgment.png',
      'assets/ui/atb/icon_guard_break.png',
      'assets/ui/atb/icon_whirl.png',
    ]) {
      const img = new Image();
      img.src = url;
    }
  }

  private buildPlayerRig(): void {
    const mat = new THREE.MeshStandardMaterial({
      map: this.selaTex,
      emissiveMap: this.selaTex,
      transparent: true,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0.05,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    addRimLight(mat, 1.2 / RIG_W);
    const planeGeo = createGroundedSpriteGeometry(RIG_W * RIG_M_POR_PX, RIG_H * RIG_M_POR_PX, RIG_PAD);
    const plane = new THREE.Mesh(planeGeo, mat);
    plane.position.y = 0.04;
    plane.castShadow = true;
    plane.renderOrder = 10;
    this.selaMesh = plane;
    this.playerGroup.add(plane);

    // Reusable 2-layer billboarded pixel-art status particles (local_coords = true, attached to Sela)
    this.statusParticleTextures = loadStatusParticleTextures(this.texLoader);
    this.playerStatusParticles = new StatusParticleRig(this.statusParticleTextures, {
      baseAmount: 18,
      sparkAmount: 8,
      emissionShape: 'box',
      boxSize: [0.76, 0.95, 0.42],
      centerY: 1.05,
      sizeMultiplier: 1.0,
    });
    this.playerGroup.add(this.playerStatusParticles.group);

    // Occlusion silhouette mesh: pivoted at feet, offset slightly toward camera (+z) so it never self-occludes
    this.selaSilMat = createOcclusionSilhouetteMaterial(this.selaTex, 0x72e8ff, 0.68);
    this.selaSilhouetteMesh = new THREE.Mesh(planeGeo, this.selaSilMat);
    this.selaSilhouetteMesh.position.set(0, 0.04, 0.05);
    this.selaSilhouetteMesh.renderOrder = 25;
    this.playerGroup.add(this.selaSilhouetteMesh);

    this.playerGroup.add(createContactShadow(0.68));

    // Charge attack ring around Sela's feet
    const ringGeo = new THREE.RingGeometry(0.65, 0.85, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x72e0ee,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.chargeRing = new THREE.Mesh(ringGeo, ringMat);
    this.chargeRing.position.y = 0.08;
    this.playerGroup.add(this.chargeRing);

    this.playerGroup.add(this.escudo.mesh);

    this.scene.add(this.playerGroup);
    this.scene.add(this.impactVfx.group);
    this.scene.add(this.magia.group);
    this.magia.alRomper = (x, y, z, color) => this.impactVfx.shatter(x, y, z, 0, 1, 2, color);
    this.rig.update(0, 0, false);
  }

  private applyEquippedArmorSprite(): void {
    void this.rig.equip(this.progress.equippedArmor, this.progress.equippedWeapon);
  }

  private updateDirectionRow(dx: number, dz: number): void {
    const angle = Math.atan2(dz, dx); // 0 = +X (East), PI/2 = +Z (South)
    // Map to 8 rows: 0=S, 1=SW, 2=W, 3=NW, 4=N, 5=NE, 6=E, 7=SE
    const octant = Math.round(angle / (Math.PI / 4));
    const map: Record<number, number> = {
      2: 0,  // S
      3: 1,  // SW
      4: 2,  // W
      [-4]: 2, // W
      [-3]: 3, // NW
      [-2]: 4, // N
      [-1]: 5, // NE
      0: 6,  // E
      1: 7,  // SE
    };
    this.playerDirRow = map[octant] ?? 0;
  }

  private async startGame(reset: boolean): Promise<void> {
    if (!this.textures) return;
    this.audio.unlock();
    void this.audio.init().then(() => {
      if (reset) {
        this.audio.playNewGameStart();
      } else {
        this.audio.uiSfx('confirm');
      }
      this.audio.playBgm(this.hasActiveBoss() ? 'boss' : 'vado');
    });

    if (reset) {
      await clearProgress();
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

    this.screen = 'playing';
    this.hud.showTitle(false);
    this.updateTouchControls();

    if (!this.unsubAutoSave) {
      this.unsubAutoSave = bindAutoSave(() => this.snapshotProgress());
    }
  }

  private updateTouchControls(): void {
    if (this.screen === 'playing' && !this.hud?.isAcquisitionPopupOpen()) {
      setTouchControls({
        dpad: 'wasd',
        a: { label: 'Atacar', key: 'KeyJ' },
        b: { label: 'Dash', key: 'Space' },
        x: { label: 'Usar', key: 'KeyE' },
        y: { label: 'Parry', key: 'KeyF' },
      });
    } else {
      setTouchControls(null);
    }
  }

  private snapshotProgress(): PersistentProgress {
    return {
      ...this.progress,
      playerX: Math.round(this.playerGroup.position.x * 100) / 100,
      playerZ: Math.round(this.playerGroup.position.z * 100) / 100,
    };
  }

  private prioritizeQuest(questId: string): void {
    const res = activateQuestInSlot(this.progress, questId);
    if (!res) return;
    this.audio.sfx('ui');
    this.refreshQuestMarkers();
    const slotLabel = res.quest.type === 'main' ? 'Principal activa' : 'Secundaria activa';
    const msg = res.replacedTitle
      ? `${slotLabel}: ${res.quest.title} (reemplaza a ${res.replacedTitle})`
      : `${slotLabel}: ${res.quest.title}`;
    this.hud.toast(msg, 2.4);
    void saveProgress(this.snapshotProgress());
  }

  private createFloatingQuestMarker(x: number, y: number, z: number, colorHex: number, prioritized: boolean): QuestMarkerEntry {
    const g = new THREE.Group();
    const scale = prioritized ? 1.25 : 0.85;
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: prioritized ? 2.4 : 1.35,
      roughness: 0.15,
      metalness: 0.2,
    });
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.26 * scale, 0), mat);
    diamond.scale.set(0.85, 1.45, 0.85);
    g.add(diamond);

    if (prioritized) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.38, 0.04, 8, 20),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 })
      );
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
    }

    g.position.set(x, y, z);
    this.questMarkersGroup.add(g);
    return { group: g, baseY: y, prioritized, phase: x * 0.7 + z * 0.5 };
  }

  private refreshQuestMarkers(): void {
    while (this.questMarkersGroup.children.length > 0) {
      this.questMarkersGroup.remove(this.questMarkersGroup.children[0]);
    }
    this.questMarkers = [];
    if (!this.currentZone) return;

    // Only place world markers for the currently active tracked quests (max 1 Main + 1 Side)
    const trackedQuests = getTrackedQuests(this.progress);
    const zoneId = this.currentZone.id;

    for (const q of trackedQuests) {
      const isMain = q.type === 'main';
      const colorHex = isMain ? 0xffd700 : 0x4da6ff;

      if (q.targetZone === zoneId && q.targetInteractableId) {
        const inter = this.currentZone.interactables.find((i) => i.id === q.targetInteractableId);
        if (inter) {
          const markerY = inter.spritePath ? (inter.spriteScale ?? 2.0) + 0.75 : 3.2;
          this.questMarkers.push(this.createFloatingQuestMarker(inter.x, markerY, inter.z, colorHex, true));
        }
        if (q.id === 'mq_well') {
          const elder = this.currentZone.interactables.find((i) => i.id === 'vado_elder');
          if (elder) {
            this.questMarkers.push(this.createFloatingQuestMarker(elder.x, 2.85, elder.z, 0xffd700, true));
          }
        }
      } else if (q.targetZone !== zoneId) {
        const directPortal = this.currentZone.portals.find((p) => p.targetZone === q.targetZone);
        const guidePortal = directPortal ?? this.currentZone.portals[0];
        if (guidePortal) {
          this.questMarkers.push(
            this.createFloatingQuestMarker(guidePortal.x, 2.25, guidePortal.z, colorHex, isMain)
          );
        }
      }
    }
  }

  /** Construye el decorado de la zona (suelo, casas, luces, niebla) y retira el anterior */
  private montaDecorado(zoneId: ZoneId): BuiltZone {
    if (this.currentZone) {
      this.scene.remove(this.currentZone.group);
      disposeZoneGroup(this.currentZone.group);
    }
    const built = buildZone(zoneId, this.textures, this.progress);
    this.currentZone = built;
    this.scene.add(built.group);

    // Apply zone lighting & fog
    this.fog.color.setHex(built.fogColor);
    this.fog.density = built.fogDensity;
    (this.scene.background as THREE.Color).setHex(built.fogColor);
    this.hemiLight.color.setHex(built.ambientSky);
    this.hemiLight.groundColor.setHex(built.ambientGround);
    this.hemiLight.intensity = built.ambientIntensity;
    this.dirLight.color.setHex(built.sunColor);
    this.dirLight.intensity = built.sunIntensity;

    this.baseLightIntensities = [];
    for (let i = 0; i < this.pooledLights.length; i++) {
      const lp = built.lanternPositions[i];
      if (lp) {
        this.pooledLights[i].position.set(lp.x, lp.y, lp.z);
        this.pooledLights[i].color.setHex(lp.color);
        this.pooledLights[i].intensity = lp.intensity;
        this.baseLightIntensities[i] = lp.intensity;
      } else {
        this.pooledLights[i].intensity = 0;
        this.baseLightIntensities[i] = 0;
      }
    }
    return built;
  }

  private loadZone(zoneId: ZoneId, spawnX: number, spawnZ: number): void {
    for (const npc of this.npcMeshes) this.scene.remove(npc);
    this.npcMeshes = [];
    this.arenaNpcMeshes = [];
    this.npcSprites = [];
    this.audio.stopCustodianPhaseVoice();
    for (const e of this.enemies) {
      e.statusParticles?.dispose();
      this.scene.remove(e.group);
    }
    this.enemies = [];
    for (const v of this.vfxList) this.vfxGroup.remove(v.mesh);
    this.vfxList = [];
    for (const a of this.dashAfterimages) this.vfxGroup.remove(a.mesh);
    this.dashAfterimages = [];

    this.progress.zone = zoneId;
    if (!Array.isArray(this.progress.discoveredRooms)) {
      this.progress.discoveredRooms = ['vado_ceniza'];
    }
    if (!Array.isArray(this.progress.unlockedFastTravelPois)) {
      this.progress.unlockedFastTravelPois = ['poi_vado_plaza'];
    }
    const newlyDiscovered = !this.progress.discoveredRooms.includes(zoneId);
    if (newlyDiscovered) {
      this.progress.discoveredRooms.push(zoneId);
    }
    const roomDef = MAP_ROOMS[zoneId];
    let unlockedNewPoi = false;
    if (roomDef) {
      for (const poi of roomDef.fast_travel_points) {
        if (!this.progress.unlockedFastTravelPois.includes(poi.poi_id)) {
          this.progress.unlockedFastTravelPois.push(poi.poi_id);
          unlockedNewPoi = true;
        }
      }
    }
    const built = this.montaDecorado(zoneId);

    // Spawn NPCs
    for (const inter of built.interactables) {
      if (!inter.spritePath) continue;
      const tex = this.spriteTexCache.get(inter.spritePath);
      if (!tex) continue;
      const g = new THREE.Group();
      const s = inter.spriteScale ?? 2.0;
      const pad = SPRITE_BOTTOM_PAD[inter.spritePath] ?? 0.06;
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
        roughness: 0.85,
      });
      addRimLight(mat);
      const planeGeo = createGroundedSpriteGeometry(s, s, pad);
      const plane = new THREE.Mesh(planeGeo, mat);
      plane.position.y = 0.04;
      plane.castShadow = true;
      plane.renderOrder = 10;
      g.add(plane);
      const npcSil = new THREE.Mesh(planeGeo, createOcclusionSilhouetteMaterial(tex, 0xe8d29c, 0.52));
      npcSil.position.set(0, 0.04, 0.05);
      npcSil.renderOrder = 24;
      g.add(npcSil);
      this.npcSprites.push(plane, npcSil);
      g.add(createContactShadow(0.72));
      g.position.set(inter.x, 0, inter.z);
      this.scene.add(g);
      this.npcMeshes.push(g);
      this.arenaNpcMeshes.push({ id: inter.id, group: g, isArenaNpc: Boolean(inter.isArenaNpc) });
    }

    // Spawn enemies & bosses
    for (const sp of built.enemySpawns) {
      this.spawnEnemy(sp.id, sp.kind, sp.x, sp.z);
    }

    this.syncArenaNpcsForBossBattle();
    this.refreshQuestMarkers();

    this.playerGroup.position.set(spawnX, 0, spawnZ);
    this.camFocusX = spawnX;
    this.camFocusZ = spawnZ;
    this.smoothCamDist = 11.8 * (this.cameraDistancePercent / 100);
    // Strict 45-degree diorama camera perspective (dy = dz = camDist -> atan2(camDist, camDist) = 45°)
    this.camera.position.set(spawnX, 0.85 + this.smoothCamDist, spawnZ + this.smoothCamDist);
    this.camera.lookAt(spawnX, 0.85, spawnZ);
    this.alignAllBillboardsToCamera();

    this.stormActive = false;
    this.weather = 'despejado';
    this.stormClock = 0;
    this.audio.setRainAmbience(false);
    this.rebuildBossDropsForZone(zoneId);

    if (this.screen === 'playing') {
      if (this.hasActiveBoss()) {
        this.audio.playBossPhaseBgm(1);
      } else {
        this.audio.playBgm('vado', 1200);
      }
      if (newlyDiscovered) {
        this.hud.toast(
          unlockedNewPoi
            ? `Región descubierta: ${ZONE_META[zoneId].name} · Viaje rápido desbloqueado`
            : `Región descubierta: ${ZONE_META[zoneId].name}`,
          2.8
        );
      } else {
        this.hud.toast(ZONE_META[zoneId].name, 2.2);
      }
      void saveProgress(this.snapshotProgress());
    }
  }

  private rebuildBossDropsForZone(zoneId: ZoneId): void {
    while (this.bossDropsGroup.children.length > 0) {
      this.bossDropsGroup.remove(this.bossDropsGroup.children[0]);
    }
    this.liveBossDrops = [];
    this.clearCoinPickups();
    for (const drop of this.progress.pendingBossDrops ?? []) {
      if (drop.zone === zoneId) {
        this.spawnBossDropMesh(drop);
      }
    }
  }

  private clearCoinPickups(): void {
    while (this.coinPickupsGroup.children.length > 0) {
      this.coinPickupsGroup.remove(this.coinPickupsGroup.children[0]);
    }
    this.liveCoinPickups = [];
  }

  private spawnCoinDropCluster(x: number, z: number, totalValue: number): void {
    const safeTotal = Math.max(0, Math.floor(totalValue));
    if (safeTotal <= 0) return;
    const coinCount = safeTotal <= 3 ? safeTotal : safeTotal <= 8 ? 3 : 4;
    const baseEach = Math.floor(safeTotal / coinCount);
    let remainder = safeTotal - baseEach * coinCount;

    for (let i = 0; i < coinCount; i++) {
      const value = baseEach + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder--;
      const angle = (i / coinCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.7;
      const dist = 0.75 + Math.random() * 1.15;
      const targetX = Math.max(-16.5, Math.min(16.5, x + Math.cos(angle) * dist));
      const targetZ = Math.max(-16.5, Math.min(16.5, z + Math.sin(angle) * dist));
      this.spawnCoinPickup(x, z, targetX, targetZ, value);
    }
  }

  private spawnCoinPickup(
    startX: number,
    startZ: number,
    targetX: number,
    targetZ: number,
    value: number
  ): void {
    const g = new THREE.Group();
    g.position.set(startX, 0, startZ);

    // Gleaming bronze-and-gold physical coin disc
    const coinGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.065, 16);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xe6b554,
      emissive: 0x6b430e,
      emissiveIntensity: 0.55,
      metalness: 0.75,
      roughness: 0.28,
    });
    const coinMesh = new THREE.Mesh(coinGeo, coinMat);
    coinMesh.position.y = 0.34;
    coinMesh.renderOrder = 13;
    g.add(coinMesh);

    // Warm golden ground ring so coins stand out cleanly on dark stone/ash floors
    const ringGeo = new THREE.RingGeometry(0.18, 0.36, 18);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd56e,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glowRing = new THREE.Mesh(ringGeo, ringMat);
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.055;
    glowRing.renderOrder = 5;
    g.add(glowRing);

    this.coinPickupsGroup.add(g);
    this.liveCoinPickups.push({
      group: g,
      coinMesh,
      glowRing,
      value,
      startX,
      startZ,
      targetX,
      targetZ,
      x: startX,
      z: startZ,
      spawnElapsed: 0,
      spawnDuration: 0.34 + Math.random() * 0.1,
      peakY: 1.05 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      collected: false,
      collectElapsed: 0,
    });
  }

  private updateCoinPickups(dt: number): void {
    if (this.liveCoinPickups.length === 0) return;
    const px = this.playerGroup.position.x;
    const pz = this.playerGroup.position.z;

    for (let i = this.liveCoinPickups.length - 1; i >= 0; i--) {
      const c = this.liveCoinPickups[i];
      c.phase += dt * 4.2;

      if (c.collected) {
        c.collectElapsed += dt;
        const t = Math.min(1, c.collectElapsed / 0.15);
        const s = Math.max(0.001, 1 - t);
        c.group.scale.setScalar(s);
        c.group.position.x = THREE.MathUtils.lerp(c.x, px, t);
        c.group.position.z = THREE.MathUtils.lerp(c.z, pz, t);
        c.coinMesh.position.y = 0.34 + t * 0.65;
        if (t >= 1) {
          this.coinPickupsGroup.remove(c.group);
          this.liveCoinPickups.splice(i, 1);
        }
        continue;
      }

      if (c.spawnElapsed < c.spawnDuration) {
        c.spawnElapsed = Math.min(c.spawnDuration, c.spawnElapsed + dt);
        const t = c.spawnElapsed / c.spawnDuration;
        // Ease-out quad horizontal scatter + parabolic hop arc
        const ease = 1 - (1 - t) * (1 - t);
        c.x = THREE.MathUtils.lerp(c.startX, c.targetX, ease);
        c.z = THREE.MathUtils.lerp(c.startZ, c.targetZ, ease);
        c.group.position.set(c.x, 0, c.z);
        c.coinMesh.position.y = 0.34 + 4 * t * (1 - t) * c.peakY;
        c.coinMesh.rotation.y += dt * 11.0;
      } else {
        c.coinMesh.position.y = 0.34 + Math.sin(c.phase) * 0.08;
        c.coinMesh.rotation.y += dt * 3.4;
      }

      const pulse = 0.85 + Math.sin(c.phase * 1.3) * 0.2;
      c.glowRing.scale.setScalar(pulse);
      (c.glowRing.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(c.phase) * 0.2;

      // Walk-over physical collection (after brief initial scatter arc)
      if (this.screen === 'playing' && c.spawnElapsed >= 0.16) {
        const dist = Math.hypot(px - c.x, pz - c.z);
        if (dist <= 1.85) {
          c.collected = true;
          c.collectElapsed = 0;
          playerEconomy.addCoins(c.value);
          this.audio.playDropChime();
          this.vfxParticles.burst(c.x, 0.45, c.z, 0xffd86b, 10, {
            speed: 2.6,
            upward: 2.8,
            life: 0.42,
            spread: 0.3,
          });
          this.spawnWorldFloatingText(c.x, 1.2, c.z, `+${c.value} m.`, 'crit');
          void saveProgress(this.snapshotProgress());
        }
      }
    }
  }

  private getOrLoadIconTexture(path: string): THREE.Texture {
    let tex = this.spriteTexCache.get(path);
    if (!tex) {
      tex = this.texLoader.load(path);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      this.spriteTexCache.set(path, tex);
    }
    return tex;
  }

  private resolveDropIconPath(drop: PendingBossDrop): string {
    if (drop.iconPath) return drop.iconPath;
    if (drop.weaponId && WEAPONS[drop.weaponId]?.icon) return WEAPONS[drop.weaponId].icon;
    if (drop.itemIds && drop.itemIds.length > 0 && ITEMS[drop.itemIds[0]]?.icon) {
      return ITEMS[drop.itemIds[0]].icon;
    }
    if (drop.armorId && EQUIPMENT[drop.armorId]?.icon) return EQUIPMENT[drop.armorId].icon;
    if (drop.accessoryId && EQUIPMENT[drop.accessoryId]?.icon) return EQUIPMENT[drop.accessoryId].icon;
    return 'assets/icons/item_crystal_splinter.png';
  }

  private spawnWorldLootDrop(opts: {
    x: number;
    z: number;
    itemId?: string;
    quantity?: number;
    weaponId?: WeaponId;
    armorId?: ArmorId;
    accessoryId?: AccessoryId;
    colorHex?: number;
  }): void {
    const zone = this.currentZone?.id ?? this.progress.zone;
    const clampedX = Math.max(-16.5, Math.min(16.5, opts.x));
    const clampedZ = Math.max(-16.5, Math.min(16.5, opts.z));
    let name = 'Botín';
    let iconPath = 'assets/icons/item_quartz_dust.png';
    if (opts.weaponId && WEAPONS[opts.weaponId]) {
      name = WEAPONS[opts.weaponId].name;
      iconPath = WEAPONS[opts.weaponId].icon;
    } else if (opts.armorId && EQUIPMENT[opts.armorId]) {
      name = EQUIPMENT[opts.armorId].name;
      iconPath = EQUIPMENT[opts.armorId].icon;
    } else if (opts.accessoryId && EQUIPMENT[opts.accessoryId]) {
      name = EQUIPMENT[opts.accessoryId].name;
      iconPath = EQUIPMENT[opts.accessoryId].icon;
    } else if (opts.itemId && ITEMS[opts.itemId]) {
      const qty = opts.quantity ?? 1;
      name = qty > 1 ? `${ITEMS[opts.itemId].name} ×${qty}` : ITEMS[opts.itemId].name;
      iconPath = ITEMS[opts.itemId].icon;
    }
    const drop: PendingBossDrop = {
      id: `world_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      custodian: 'world',
      zone,
      x: clampedX,
      z: clampedZ,
      label: `Recoger · ${name}`,
      colorHex: opts.colorHex ?? 0xffd264,
      iconPath,
      itemIds: opts.itemId ? [opts.itemId] : undefined,
      quantity: opts.quantity ?? 1,
      weaponId: opts.weaponId,
      armorId: opts.armorId,
      accessoryId: opts.accessoryId,
    };
    this.progress.pendingBossDrops.push(drop);
    this.spawnBossDropMesh(drop);
  }

  private spawnBossDropMesh(drop: PendingBossDrop): void {
    if (this.liveBossDrops.some((d) => d.drop.id === drop.id)) return;
    const g = new THREE.Group();
    g.position.set(drop.x, 0, drop.z);

    // Real PNG item / weapon / relic sprite grounded on the floor (no giant crystal meshes!)
    const iconPath = this.resolveDropIconPath(drop);
    const iconTex = this.getOrLoadIconTexture(iconPath);
    const isMajorRelic = drop.custodian !== 'world' || Boolean(drop.weaponId || drop.armorId);
    const spriteSize = isMajorRelic ? 1.18 : 0.92;
    const spriteMat = new THREE.MeshBasicMaterial({
      map: iconTex,
      transparent: true,
      alphaTest: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const sprite = new THREE.Mesh(new THREE.PlaneGeometry(spriteSize, spriteSize), spriteMat);
    sprite.position.y = 0.68;
    sprite.quaternion.copy(GROUNDED_BILLBOARD_Q);
    sprite.renderOrder = 14;
    g.add(sprite);

    // Soft radial expanding ground light disc (~2.8 m diameter luminous aura on the ground)
    const glowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(drop.colorHex || 0xffd264) },
        uPulse: { value: 1.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uPulse;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float glow = pow(max(0.0, 1.0 - d), 2.15) * 0.56 * uPulse;
          gl_FragColor = vec4(uColor * 1.15, glow);
        }
      `,
    });
    const glowDisc = new THREE.Mesh(new THREE.PlaneGeometry(isMajorRelic ? 5.2 : 3.8, isMajorRelic ? 5.2 : 3.8), glowMat);
    glowDisc.rotation.x = -Math.PI / 2;
    glowDisc.position.y = 0.055;
    glowDisc.renderOrder = 4;
    g.add(glowDisc);

    // Expanding golden-crystalline floor ring (expands outward a few meters and resets smoothly)
    const ringGeo = new THREE.CircleGeometry(0.66, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      map: warningTexture(),
      color: 0xffd86b,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.062;
    ring.renderOrder = 5;
    g.add(ring);

    this.bossDropsGroup.add(g);
    this.liveBossDrops.push({
      drop,
      group: g,
      sprite,
      ring,
      glowDisc,
      sparkleTimer: 0.12,
      chimeCooldown: 0,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private updateBossDrops(dt: number): void {
    const px = this.playerGroup.position.x;
    const pz = this.playerGroup.position.z;
    for (const entry of this.liveBossDrops) {
      entry.phase += dt * 2.6;
      entry.sprite.position.y = 0.66 + Math.sin(entry.phase) * 0.11;

      // Expanding ground light ring wave (up to ~2.8m radius)
      const waveT = (entry.phase * 0.42) % 1;
      const ringScale = 0.65 + waveT * 3.1;
      entry.ring.scale.setScalar(ringScale);
      (entry.ring.material as THREE.MeshBasicMaterial).opacity = (1 - waveT) * 0.72;

      const glowMat = entry.glowDisc.material as THREE.ShaderMaterial;
      glowMat.uniforms.uPulse.value = 0.85 + Math.sin(entry.phase * 1.4) * 0.2;

      // Golden fire / spark stars rising around the item sprite
      entry.sparkleTimer -= dt;
      if (entry.sparkleTimer <= 0) {
        entry.sparkleTimer = 0.26;
        this.vfxParticles.burst(entry.drop.x, 0.45, entry.drop.z, 0xffd858, 4, {
          speed: 0.95,
          upward: 2.2,
          gravity: -0.65,
          life: 0.62,
          spread: 0.55,
        });
        this.vfxParticles.burst(entry.drop.x, 0.35, entry.drop.z, 0xff922e, 2, {
          speed: 0.7,
          upward: 1.65,
          gravity: -0.4,
          life: 0.48,
          spread: 0.45,
        });
      }

      // Crystalline proximity chime as Sela approaches within ~4.8m
      if (entry.chimeCooldown > 0) {
        entry.chimeCooldown = Math.max(0, entry.chimeCooldown - dt);
      } else if (this.screen === 'playing' && Math.hypot(px - entry.drop.x, pz - entry.drop.z) <= 4.8) {
        entry.chimeCooldown = 4.5;
        this.audio.playDropChime();
      }
    }
  }

  private collectBossDrop(drop: PendingBossDrop): void {
    const idx = this.progress.pendingBossDrops.findIndex((d) => d.id === drop.id);
    if (idx >= 0) {
      this.progress.pendingBossDrops.splice(idx, 1);
    }
    const liveIdx = this.liveBossDrops.findIndex((d) => d.drop.id === drop.id);
    if (liveIdx >= 0) {
      this.bossDropsGroup.remove(this.liveBossDrops[liveIdx].group);
      this.liveBossDrops.splice(liveIdx, 1);
    }

    this.audio.playDropChime();
    if (drop.custodian !== 'world') {
      this.audio.sfx('atb_full', { volume: 0.78 });
    }
    this.vfxParticles.ringBurst(drop.x, 0.55, drop.z, 3.2, 0xffd86b, 26);
    this.vfxParticles.burst(drop.x, 0.95, drop.z, drop.colorHex || 0xffd86b, 22, { speed: 3.2, upward: 3.0, life: 0.6 });

    const grantedNames: string[] = [];
    const qty = Math.max(1, drop.quantity ?? 1);
    if (drop.itemIds) {
      for (const itemId of drop.itemIds) {
        const itemDef = ITEMS[itemId];
        const isKey = itemDef?.category === 'key';
        const had = (this.progress.inventory[itemId] ?? 0) > 0;
        if (isKey) {
          this.progress.inventory[itemId] = Math.max(1, (this.progress.inventory[itemId] ?? 0) + (had ? 0 : 1));
          if (!had) {
            if (itemDef) grantedNames.push(itemDef.name);
            this.hud.enqueueAcquisitionPopup(buildItemAcquisitionPayload(itemId));
          }
        } else {
          this.progress.inventory[itemId] = (this.progress.inventory[itemId] ?? 0) + qty;
          if (itemDef) grantedNames.push(qty > 1 ? `${itemDef.name} ×${qty}` : itemDef.name);
        }
      }
    }
    if (drop.weaponId && !this.progress.unlockedWeapons.includes(drop.weaponId)) {
      this.progress.unlockedWeapons.push(drop.weaponId);
      const w = WEAPONS[drop.weaponId];
      if (w) grantedNames.push(w.name);
      this.hud.enqueueAcquisitionPopup(buildWeaponAcquisitionPayload(drop.weaponId));
    }
    if (drop.armorId && !this.progress.ownedEquipment.includes(drop.armorId)) {
      this.progress.ownedEquipment.push(drop.armorId);
      const eq = EQUIPMENT[drop.armorId];
      if (eq) grantedNames.push(eq.name);
      this.hud.enqueueAcquisitionPopup(buildEquipmentAcquisitionPayload(drop.armorId));
    }
    if (drop.accessoryId && !this.progress.ownedEquipment.includes(drop.accessoryId)) {
      this.progress.ownedEquipment.push(drop.accessoryId);
      const eq = EQUIPMENT[drop.accessoryId];
      if (eq) grantedNames.push(eq.name);
      this.hud.enqueueAcquisitionPopup(buildEquipmentAcquisitionPayload(drop.accessoryId));
    }

    if (drop.custodian === 'rey_ciego' && this.currentZone?.id === 'alto_sello') {
      const altar = this.currentZone.interactables.find((i) => i.id === 'mother_altar');
      if (altar) {
        altar.label = 'Tocar el Altar del Cristal Madre (Decidir Final)';
        altar.dialogueId = 'altar_ready';
      }
    }

    if (grantedNames.length > 0) {
      this.hud.toast(`Recogido: ${grantedNames.join(', ')}`, 3.0);
    }
    this.refreshQuestMarkers();
    void saveProgress(this.snapshotProgress());
  }

  private spawnEnemy(id: string, kind: keyof typeof ENEMY_ARCHETYPES, x: number, z: number): void {
    const arch = ENEMY_ARCHETYPES[kind];
    const rig = arch.isBoss ? creaRig(arch.kind) : undefined;
    const tex = this.spriteTexCache.get(rig ? atlasJefe(arch.kind, 1) : arch.spritePath);
    const pad = SPRITE_BOTTOM_PAD[arch.spritePath] ?? 0.06;
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      map: tex ?? null,
      color: arch.tintHex ?? 0xffffff,
      transparent: true,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.8,
      emissive: new THREE.Color(0x000000),
    });
    if (!rig) addRimLight(mat, 0.005, 0xffe2b4, 0.6);
    const spriteGeo = rig ? rig.geometry : createGroundedSpriteGeometry(arch.scale, arch.scale, pad);
    if (rig) {
      mat.alphaTest = 0.3;
      mat.emissiveMap = tex ?? null;
      brilloCristal(mat, this.relojJefe);
    }
    const sprite = new THREE.Mesh(spriteGeo, mat);
    sprite.position.y = 0.04;
    sprite.castShadow = true;
    sprite.renderOrder = 10;
    g.add(sprite);

    // Occlusion silhouette so enemies & bosses remain visible behind trees/pillars/rocks
    const silColor = arch.isBoss ? (arch.kind === 'rey_ciego' ? 0xff4a52 : arch.weaponColor ?? 0xff6e4a) : (arch.tintHex ?? 0xff7864);
    const silhouetteMesh = new THREE.Mesh(
      spriteGeo,
      createOcclusionSilhouetteMaterial(tex ?? null, silColor, arch.isBoss ? 0.58 : 0.48)
    );
    silhouetteMesh.position.set(0, 0.04, 0.05);
    silhouetteMesh.renderOrder = 24;
    g.add(silhouetteMesh);

    const shadowMesh = createContactShadow(arch.isBoss ? 1.85 : arch.isElite ? 0.92 : 0.78);
    g.add(shadowMesh);

    // Telegraph ring on ground
    const tGeo = new THREE.CircleGeometry(arch.attackRange, 40);
    tGeo.rotateX(-Math.PI / 2);
    const tMat = new THREE.MeshBasicMaterial({
      map: warningTexture(),
      color: 0xd94a4a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const tRing = new THREE.Mesh(tGeo, tMat);
    tRing.position.y = arch.isBoss ? 0.27 : 0.06; // por encima de las tarimas
    g.add(tRing);

    // Golden-silver Parry Stance tell ring (global enemy parry telegraph)
    const pGeo = new THREE.TorusGeometry(arch.isBoss ? 1.45 : 0.82, 0.06, 8, 24);
    pGeo.rotateX(Math.PI / 2);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffe680,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const parryTellRing = new THREE.Mesh(pGeo, pMat);
    parryTellRing.position.y = arch.isBoss ? 1.0 : 0.95;
    if (arch.isBoss) parryTellRing.scale.setScalar(0.7);
    g.add(parryTellRing);

    // Physical Repulsion Field ring for Boss Phase 1 -> Phase 2 kneeling transition
    let repulsionRing: THREE.Mesh | undefined;
    if (arch.isBoss) {
      const rGeo = new THREE.RingGeometry(3.45, 4.3, 40);
      rGeo.rotateX(-Math.PI / 2);
      const rMat = new THREE.MeshBasicMaterial({
        color: 0x72e0ee,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      repulsionRing = new THREE.Mesh(rGeo, rMat);
      repulsionRing.position.y = 0.09;
      g.add(repulsionRing);
    }

    g.position.set(x, 0, z);
    this.scene.add(g);

    // Reusable 2-layer billboarded pixel-art status particles scaled by target size
    const statusParticles = new StatusParticleRig(this.statusParticleTextures, {
      baseAmount: arch.isBoss ? 38 : 18,
      sparkAmount: arch.isBoss ? 16 : 8,
      emissionShape: 'box',
      boxSize: arch.isBoss ? [1.75, 2.25, 0.95] : [0.82, 1.05, 0.48],
      centerY: arch.isBoss ? 2.05 : 1.08,
      sizeMultiplier: arch.isBoss ? 1.35 : 1.0,
    });
    g.add(statusParticles.group);

    // Invisible internal score difficulty scaling (smooth diminishing returns)
    const diff = computeScoreDifficultyScaling(this.progress.score);
    const stats = this.getStats();
    const baseHp = arch.isBoss ? computeBossMaxHp(arch, this.progress.maxHp, stats.atk) : arch.maxHp;
    const maxHp = Math.round(baseHp * (arch.isBoss ? 1 + (diff.hpMult - 1) * 0.45 : diff.hpMult));
    const scaledAtk = Math.round(arch.atk * diff.dmgMult);
    const maxOverload = arch.overloadTime ?? 60;

    this.enemies.push({
      id,
      arch,
      x,
      z,
      kbVx: 0,
      kbVz: 0,
      hp: maxHp,
      maxHp,
      phase1MaxHp: maxHp,
      phaseTransitionState: 'none',
      phaseTransitionWaitTimer: 0,
      phaseTransitionAnim: 0,
      rig,
      talla: BOSS_TALLA[0],
      aire: 0,
      cadena: 0,
      saltoCd: 3,
      antesX: x,
      antesZ: z,
      repulsionRing,
      invulnerable: false,
      scaledAtk,
      cadenceMult: diff.cadenceMult,
      phase: 1,
      cooldown: (1.0 + Math.random() * 0.6) * diff.cadenceMult,
      specialCooldown: arch.isBoss ? 3.8 : 99,
      selfHasteCooldown: arch.selfHaste ? 2.8 + Math.random() * 2.0 : 999,
      telegraph: 0,
      telegraphType: 'melee',
      unblockableTelegraph: false,
      telegraphRing: tRing,
      parryStanceTimer: 0,
      parryCooldown: (arch.parryCooldownBase ?? 7.0) * (0.75 + Math.random() * 0.4),
      parryTellRing,
      group: g,
      spriteMesh: sprite,
      silhouetteMesh,
      shadowMesh,
      lungeTimer: 0,
      lungeDirX: 0,
      lungeDirZ: 0,
      flashTimer: 0,
      flashColor: 0xffffff,
      statusParticles,
      statuses: [],
      staggerGauge: 0,
      overloadTimer: maxOverload,
      maxOverloadTime: maxOverload,
      dead: false,
    });
  }

  /**
   * Dynamically hides and disables any NPCs flagged as arena_npcs while a boss battle is active,
   * and restores them once the boss is defeated.
   */
  private syncArenaNpcsForBossBattle(): void {
    const bossActive = this.hasActiveBoss();
    for (const entry of this.arenaNpcMeshes) {
      if (entry.isArenaNpc) {
        entry.group.visible = !bossActive;
      }
    }
  }

  private hasActiveBoss(): boolean {
    return this.enemies.some((e) => e.arch.isBoss && !e.dead);
  }

  private getActiveBoss(): LiveEnemy | null {
    return this.enemies.find((e) => e.arch.isBoss && !e.dead) ?? null;
  }

  private isNightTime(): boolean {
    const h = this.progress.worldTimeHours;
    return h >= 20.0 || h < 5.0;
  }

  private getTimePhaseLabel(): string {
    const h = this.progress.worldTimeHours;
    if (h >= 5.0 && h < 7.5) return 'Amanecer';
    if (h >= 7.5 && h < 17.5) return 'Día';
    if (h >= 17.5 && h < 20.0) return 'Atardecer';
    return 'Noche';
  }

  private formatClockText(): string {
    const totalMins = Math.floor(((this.progress.worldTimeHours % 24) + 24) % 24 * 60);
    const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
    const mm = String(totalMins % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  private getWeatherLabel(): string {
    if (this.weather === 'tormenta') return 'Tormenta de cuarzo';
    if (this.weather === 'lluvia') return 'Lluvia';
    if (this.weather === 'ceniza') return 'Ceniza ligera';
    return 'Despejado';
  }

  private alignAllBillboardsToCamera(): void {
    const q = GROUNDED_BILLBOARD_Q;
    if (this.selaMesh) this.selaMesh.quaternion.copy(q);
    if (this.selaSilhouetteMesh) this.selaSilhouetteMesh.quaternion.copy(q);
    for (const sp of this.npcSprites) {
      sp.quaternion.copy(q);
    }
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.spriteMesh.quaternion.copy(q);
      if (e.silhouetteMesh) e.silhouetteMesh.quaternion.copy(q);
    }
    for (const ghost of this.dashAfterimages) {
      ghost.mesh.quaternion.copy(q);
    }
  }

  private getStats(): { atk: number; mag: number; def: number; spd: number } {
    const w = WEAPONS[this.progress.equippedWeapon];
    const arm = EQUIPMENT[this.progress.equippedArmor];
    const acc = EQUIPMENT[this.progress.equippedAccessory];
    const isNight = this.isNightTime() || ZONE_META[this.progress.zone].isNight;
    let atk = 12 + w.atk;
    if (this.progress.equippedWeapon === 'weapon.night_verdict' && isNight) {
      atk = Math.round(atk * 1.2);
    }
    const iceWallBonus = this.iceWallDefTimer > 0 ? 5 : 0;
    return {
      atk,
      mag: 6 + w.mag + (arm?.mag ?? 0) + (acc?.mag ?? 0),
      def: (arm?.def ?? 0) + (acc?.def ?? 0) + iceWallBonus,
      spd: 5.4 + (w.spd + (arm?.spd ?? 0) + (acc?.spd ?? 0)) * 0.42,
    };
  }

  private triggerHaptic(strong = 0.45, durationMs = 70): void {
    const pads = navigator.getGamepads?.();
    if (!pads) return;
    for (const p of pads) {
      if (!p) continue;
      const act = (p as Gamepad & { vibrationActuator?: { playEffect?: (t: string, o: Record<string, number>) => Promise<unknown> } }).vibrationActuator;
      if (act?.playEffect) {
        void act.playEffect('dual-rumble', {
          duration: durationMs,
          strongMagnitude: strong,
          weakMagnitude: strong * 0.6,
        }).catch(() => {});
      }
    }
    if (navigator.vibrate) {
      navigator.vibrate(Math.min(40, Math.round(durationMs * 0.5)));
    }
  }

  private bindInputs(): void {
    const unlockTitleAudio = (): void => {
      this.audio.unlock();
      void this.audio.init().then(() => {
        if (this.screen === 'title') {
          this.audio.playBgm('title');
        }
      });
    };
    window.addEventListener('pointerdown', unlockTitleAudio, { once: true });
    window.addEventListener('keydown', unlockTitleAudio, { once: true });

    window.addEventListener('keydown', (e) => {
      // Acquisition popup modal takes priority over all screens
      if (this.hud.isAcquisitionPopupOpen()) {
        if (
          (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') &&
          !e.repeat
        ) {
          e.preventDefault();
          this.hud.dismissAcquisitionPopup();
        }
        return;
      }

      // Title screen navigation (350ms repeat delay on held keys)
      if (this.screen === 'title') {
        if (e.repeat) return;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          this.menuHeldDirY = -1;
          this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
          this.audio.uiSfx('move');
          this.hud.navigateTitle(-1);
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          this.menuHeldDirY = 1;
          this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
          this.audio.uiSfx('move');
          this.hud.navigateTitle(1);
        } else if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          this.hud.confirmTitle();
        }
        return;
      }

      // Menu navigation (350ms repeat delay on held directional keys)
      if (this.screen === 'menu') {
        if (e.code === 'Escape') {
          e.preventDefault();
          if (!e.repeat && !this.hud.handleMenuCancel()) {
            this.closeMenu();
          }
        } else if (e.code === 'KeyM' || e.code === 'Tab') {
          e.preventDefault();
          if (!e.repeat) this.closeMenu();
        } else if (e.code === 'KeyG') {
          e.preventDefault();
          if (!e.repeat) {
            if (this.hud.isMapTabActive()) this.closeMenu();
            else {
              this.audio.uiSfx('move');
              this.hud.setMenuTab('map');
            }
          }
        } else if (e.code === 'KeyQ' && !e.repeat) {
          this.audio.uiSfx('move');
          this.hud.cycleMenuTab(-1);
        } else if (e.code === 'KeyE' && !e.repeat) {
          this.audio.uiSfx('move');
          this.hud.cycleMenuTab(1);
        } else if (e.code === 'BracketLeft' && !e.repeat) {
          this.hud.cycleMenuSubCat(-1);
        } else if (e.code === 'BracketRight' && !e.repeat) {
          this.hud.cycleMenuSubCat(1);
        } else if ((e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) {
          e.preventDefault();
          this.menuHeldDirY = -1;
          this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
          this.hud.navigateMenu(-1);
        } else if ((e.code === 'ArrowDown' || e.code === 'KeyS') && !e.repeat) {
          e.preventDefault();
          this.menuHeldDirY = 1;
          this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
          this.hud.navigateMenu(1);
        } else if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && !e.repeat) {
          e.preventDefault();
          this.menuHeldDirX = -1;
          this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
          this.hud.adjustMenuHorizontal(-1);
        } else if ((e.code === 'ArrowRight' || e.code === 'KeyD') && !e.repeat) {
          e.preventDefault();
          this.menuHeldDirX = 1;
          this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
          this.hud.adjustMenuHorizontal(1);
        } else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
          e.preventDefault();
          this.hud.confirmMenuPrimary();
        } else if (e.code === 'KeyR' && !e.repeat) {
          this.hud.triggerMenuSort();
        } else if (e.code === 'KeyF' && !e.repeat) {
          this.hud.triggerMenuTriangle();
        }
        return;
      }

      // Shop navigation
      if (this.screen === 'shop') {
        if (e.repeat) return;
        if (e.code === 'Escape') {
          e.preventDefault();
          this.closeShop();
        } else if (e.code === 'KeyQ' || e.code === 'KeyE' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          e.preventDefault();
          this.audio.uiSfx('move');
          this.hud.cycleShopTab();
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          this.menuHeldDirY = -1;
          this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
          this.hud.navigateShop(-1);
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          this.menuHeldDirY = 1;
          this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
          this.hud.navigateShop(1);
        } else if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          this.hud.confirmShopPrimary();
        } else if (e.code === 'KeyR') {
          this.hud.triggerShopSort();
        }
        return;
      }

      // Dialogue navigation
      if (this.screen === 'dialogue') {
        if (e.code === 'Escape') {
          e.preventDefault();
          if (this.hud.isDialogueHistoryOpen()) {
            this.hud.closeDialogueHistory();
          } else {
            this.closeDialogue(true);
          }
        } else if (e.code === 'KeyH' && !e.repeat) {
          e.preventDefault();
          this.hud.toggleDialogueHistory();
        } else if ((e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) {
          e.preventDefault();
          this.menuHeldDirY = -1;
          this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
          this.hud.navigateDialogue(-1);
        } else if ((e.code === 'ArrowDown' || e.code === 'KeyS') && !e.repeat) {
          e.preventDefault();
          this.menuHeldDirY = 1;
          this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
          this.hud.navigateDialogue(1);
        } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
          e.preventDefault();
          if (!e.repeat) this.hud.handleDialogueAccept();
        }
        return;
      }

      // Ending / Game Over
      if (this.screen === 'ending' || this.screen === 'gameover') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          this.hud.confirmEndingAction();
        }
        return;
      }

      // Gameplay inputs (including configurable Map shortcut KeyG and Menu shortcut KeyM/Tab/Esc)
      if (e.code === 'KeyG' && !e.repeat) {
        e.preventDefault();
        this.audio.uiSfx('confirm');
        this.openMenu('map');
        return;
      }
      if (e.code === 'KeyM' || e.code === 'Tab' || e.code === 'Escape') {
        e.preventDefault();
        this.audio.uiSfx('confirm');
        this.openMenu();
        return;
      }
      if (this.screen !== 'playing') return;

      this.keys.add(e.code);
      if (e.code === 'KeyJ' && !e.repeat) {
        this.attackHeld = true;
        this.chargeTime = 0;
      } else if (e.code === 'KeyK' && !e.repeat) {
        this.performChargedAttack();
      } else if (e.code === 'KeyL' && !e.repeat) {
        this.arteLegendario();
      } else if ((e.code === 'Space' || e.code === 'ShiftLeft') && !e.repeat) {
        this.performDodge();
      } else if (e.code === 'KeyF' && !e.repeat) {
        this.triggerBlockParry();
      } else if (e.code === 'KeyE' && !e.repeat) {
        this.triggerInteract();
      } else if (e.code === 'Digit1') this.castSpellSlot(0);
      else if (e.code === 'Digit2') this.castSpellSlot(1);
      else if (e.code === 'Digit3') this.castSpellSlot(2);
      else if (e.code === 'Digit4') this.castSpellSlot(3);
      else if (e.code === 'Digit5') this.useQuickItemSlot(0);
      else if (e.code === 'Digit6') this.useQuickItemSlot(1);
      else if (e.code === 'Digit7') this.useQuickItemSlot(2);
      else if (e.code === 'Digit8') this.useQuickItemSlot(3);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'ArrowDown' || e.code === 'KeyS') {
        this.menuHeldDirY = 0;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD') {
        this.menuHeldDirX = 0;
      }
      if (e.code === 'KeyJ' && this.attackHeld) {
        this.attackHeld = false;
        if (this.screen === 'playing' && !this.hud.isAcquisitionPopupOpen()) {
          if (this.chargeTime >= 0.45) this.performChargedAttack();
          else this.performMeleeCombo();
        }
        this.chargeTime = 0;
      }
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.screen !== 'playing' || this.hud.isAcquisitionPopupOpen()) return;
      this.audio.unlock();
      if (e.button === 2) {
        this.performDodge();
        return;
      }
      if (e.button === 0 && e.pointerType === 'mouse') {
        this.attackHeld = true;
        this.chargeTime = 0;
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (e.button === 0 && this.attackHeld) {
        this.attackHeld = false;
        if (this.screen === 'playing' && !this.hud.isAcquisitionPopupOpen()) {
          if (this.chargeTime >= 0.45) this.performChargedAttack();
          else this.performMeleeCombo();
        }
        this.chargeTime = 0;
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private gamepadModifier: 'none' | 'skills' | 'items' = 'none';
  private menuHeldDirX = 0;
  private menuHeldDirY = 0;
  private kbNavCooldown = 0;
  private prevStickDirX = 0;
  private prevStickDirY = 0;

  private tickKeyboardMenuRepeat(dt: number): void {
    if (this.menuHeldDirX === 0 && this.menuHeldDirY === 0) {
      this.kbNavCooldown = 0;
      return;
    }
    this.kbNavCooldown -= dt;
    if (this.kbNavCooldown > 0) return;
    this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;

    if (this.screen === 'title' && this.menuHeldDirY !== 0) {
      this.audio.uiSfx('move');
      this.hud.navigateTitle(this.menuHeldDirY);
    } else if (this.screen === 'menu') {
      if (this.menuHeldDirY !== 0) this.hud.navigateMenu(this.menuHeldDirY);
      if (this.menuHeldDirX !== 0) this.hud.adjustMenuHorizontal(this.menuHeldDirX);
    } else if (this.screen === 'shop' && this.menuHeldDirY !== 0) {
      this.hud.navigateShop(this.menuHeldDirY);
    } else if (this.screen === 'dialogue' && this.menuHeldDirY !== 0) {
      this.hud.navigateDialogue(this.menuHeldDirY);
    }
  }

  private pollGamepad(dt: number): { gx: number; gz: number } {
    let gx = 0;
    let gz = 0;
    this.gamepadModifier = 'none';
    if (this.gpNavCooldown > 0) this.gpNavCooldown = Math.max(0, this.gpNavCooldown - dt);

    const pads = navigator.getGamepads?.();
    if (!pads) return { gx, gz };
    const pad = pads.find((p) => p !== null);
    if (!pad) return { gx, gz };

    const ax = pad.axes[0] ?? 0;
    const ay = pad.axes[1] ?? 0;
    if (Math.abs(ax) > 0.22) gx = ax;
    if (Math.abs(ay) > 0.22) gz = ay;

    const pressed = (idx: number): boolean => Boolean(pad.buttons[idx]?.pressed);
    const justPressed = (idx: number): boolean => pressed(idx) && !this.prevGamepadButtons[idx];

    const stickDirY = ay < -0.55 ? -1 : ay > 0.55 ? 1 : 0;
    const stickDirX = ax < -0.55 ? -1 : ax > 0.55 ? 1 : 0;
    const stickJustY = stickDirY !== 0 && stickDirY !== this.prevStickDirY ? stickDirY : 0;
    const stickJustX = stickDirX !== 0 && stickDirX !== this.prevStickDirX ? stickDirX : 0;
    this.prevStickDirX = stickDirX;
    this.prevStickDirY = stickDirY;

    const upHeld = pressed(12) || stickDirY < 0;
    const downHeld = pressed(13) || stickDirY > 0;
    const leftHeld = pressed(14) || stickDirX < 0;
    const rightHeld = pressed(15) || stickDirX > 0;

    // Immediate first jump on press, then strict 350 ms repeat delay while held!
    const immediateY = justPressed(12) ? -1 : justPressed(13) ? 1 : stickJustY;
    const immediateX = justPressed(14) ? -1 : justPressed(15) ? 1 : stickJustX;
    const repeatY = this.gpNavCooldown <= 0 ? (upHeld ? -1 : downHeld ? 1 : 0) : 0;
    const repeatX = this.gpNavCooldown <= 0 ? (leftHeld ? -1 : rightHeld ? 1 : 0) : 0;
    const navY = immediateY !== 0 ? immediateY : repeatY;
    const navX = immediateX !== 0 ? immediateX : repeatX;
    if (navY !== 0 || navX !== 0) {
      this.gpNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
    } else if (!upHeld && !downHeld && !leftHeld && !rightHeld) {
      this.gpNavCooldown = 0;
    }

    if (this.hud.isAcquisitionPopupOpen()) {
      if (justPressed(0) || justPressed(1)) this.hud.dismissAcquisitionPopup(); // Locked Cross / Circle
    } else if (this.screen === 'title') {
      if (navY !== 0) {
        this.audio.uiSfx('move');
        this.hud.navigateTitle(navY);
      }
      if (justPressed(0)) this.hud.confirmTitle(); // Locked Cross
    } else if (this.screen === 'menu') {
      // Allow direct gamepad button capture when remapping in the Controller Diagram
      if (this.hud.isControlsDiagramActive()) {
        for (let bi = 0; bi < pad.buttons.length; bi++) {
          if (justPressed(bi)) {
            const btnId = inputProfile.getButtonIdFromGamepadIndex(bi);
            if (btnId && this.hud.handleControlsGamepadButton(btnId)) {
              this.prevGamepadButtons = pad.buttons.map((b) => b.pressed);
              return { gx, gz };
            }
          }
        }
      }

      if (this.hud.isMapTabActive() && (Math.abs(gx) > 0.25 || Math.abs(gz) > 0.25)) {
        // Free analog cursor movement on the 2.5D tilted map plane
        this.hud.moveMapCursorAnalog(gx, gz, dt);
      } else {
        if (navY !== 0) this.hud.navigateMenu(navY);
        if (navX !== 0) this.hud.adjustMenuHorizontal(navX);
      }

      if (justPressed(4)) { this.audio.uiSfx('move'); this.hud.cycleMenuTab(-1); } // L1
      if (justPressed(5)) { this.audio.uiSfx('move'); this.hud.cycleMenuTab(1); } // R1
      if (justPressed(6)) this.hud.cycleMenuSubCat(-1); // L2
      if (justPressed(7)) this.hud.cycleMenuSubCat(1); // R2
      if (justPressed(0)) this.hud.confirmMenuPrimary(); // Locked Cross
      if (justPressed(2)) this.hud.triggerMenuSort(); // Square
      if (justPressed(3)) this.hud.triggerMenuTriangle(); // Triangle
      const mapBtnIdx = inputProfile.getGamepadIndexForAction('open_map');
      const mapBtnPressed = justPressed(mapBtnIdx) || (mapBtnIdx === 17 && (justPressed(8) || justPressed(16)));
      if (mapBtnPressed) {
        if (this.hud.isMapTabActive()) this.closeMenu();
        else {
          this.audio.uiSfx('move');
          this.hud.setMenuTab('map');
        }
      } else if (justPressed(1)) {
        // Locked Circle: exit sub-mode first, else close menu
        if (!this.hud.handleMenuCancel()) {
          this.closeMenu();
        }
      } else if (justPressed(9)) {
        this.closeMenu(); // Options
      }
    } else if (this.screen === 'shop') {
      if (justPressed(4) || justPressed(5) || navX !== 0) {
        this.audio.uiSfx('move');
        this.hud.cycleShopTab();
      }
      if (navY !== 0) this.hud.navigateShop(navY);
      if (justPressed(0)) this.hud.confirmShopPrimary(); // Locked Cross
      if (justPressed(2)) this.hud.triggerShopSort(); // Square
      if (justPressed(1) || justPressed(9)) this.closeShop(); // Locked Circle / Options
    } else if (this.screen === 'dialogue') {
      if (navY !== 0) this.hud.navigateDialogue(navY);
      if (justPressed(0)) this.hud.handleDialogueAccept(); // Locked Cross
      if (justPressed(2)) this.hud.toggleDialogueHistory(); // Square
      if (justPressed(3)) this.hud.toggleDialogueAuto(); // Triangle
      if (justPressed(1)) {
        // Locked Circle
        if (this.hud.isDialogueHistoryOpen()) {
          this.hud.closeDialogueHistory();
        } else {
          this.closeDialogue(true);
        }
      }
    } else if (this.screen === 'ending' || this.screen === 'gameover') {
      if (justPressed(0)) this.hud.confirmEndingAction(); // Locked Cross
    } else if (this.screen === 'playing') {
      // D-pad movement fallback if left stick idle
      if (gx === 0 && gz === 0) {
        if (pressed(12)) gz = -1;
        if (pressed(13)) gz = 1;
        if (pressed(14)) gx = -1;
        if (pressed(15)) gx = 1;
      }

      const skillsIdx = inputProfile.getGamepadIndexForAction('skills_modifier');
      const itemsIdx = inputProfile.getGamepadIndexForAction('items_modifier');
      const attackIdx = inputProfile.getGamepadIndexForAction('attack');
      const dodgeIdx = inputProfile.getGamepadIndexForAction('dodge');
      const interactIdx = inputProfile.getGamepadIndexForAction('interact');
      const chargedIdx = inputProfile.getGamepadIndexForAction('charged_attack');
      const blockIdx = inputProfile.getGamepadIndexForAction('block_parry');
      const mapIdx = inputProfile.getGamepadIndexForAction('open_map');
      const menuIdx = inputProfile.getGamepadIndexForAction('open_menu');

      const skillsHeld = pressed(skillsIdx);
      const itemsHeld = pressed(itemsIdx);

      if (itemsHeld) {
        this.gamepadModifier = 'items';
        if (justPressed(1)) this.useQuickItemSlot(0);
        if (justPressed(3)) this.useQuickItemSlot(1);
        if (justPressed(2)) this.useQuickItemSlot(2);
        if (justPressed(0)) this.useQuickItemSlot(3);
      } else if (skillsHeld) {
        this.gamepadModifier = 'skills';
        if (justPressed(1)) this.castSpellSlot(0);
        if (justPressed(3)) this.castSpellSlot(1);
        if (justPressed(2)) this.castSpellSlot(2);
        if (justPressed(0)) this.castSpellSlot(3);
      } else {
        if (justPressed(interactIdx)) {
          if (this.nearestInteractAction) this.triggerInteract();
          else this.performMeleeCombo();
        }
        if (justPressed(attackIdx)) this.performMeleeCombo();
        if (justPressed(chargedIdx)) this.performChargedAttack();
        if (justPressed(dodgeIdx)) this.performDodge();
      }

      if (justPressed(blockIdx)) {
        this.triggerBlockParry();
      }
      const mapTriggered = justPressed(mapIdx) || (mapIdx === 17 && (justPressed(8) || justPressed(16)));
      if (mapTriggered) {
        this.audio.uiSfx('confirm');
        this.openMenu('map');
      } else if (justPressed(menuIdx)) {
        this.audio.uiSfx('confirm');
        this.openMenu();
      }
    }

    this.prevGamepadButtons = pad.buttons.map((b) => b.pressed);
    return { gx, gz };
  }

  private projectToScreen(x: number, y: number, z: number): { sx: number; sy: number } | null {
    const v = new THREE.Vector3(x, y, z);
    v.project(this.camera);
    if (v.z > 1) return null;
    const { w, h } = this.getStageSize();
    const sx = (v.x * 0.5 + 0.5) * w;
    const sy = (-v.y * 0.5 + 0.5) * h;
    return { sx, sy };
  }

  private spawnWorldFloatingText(
    x: number,
    y: number,
    z: number,
    text: string,
    kind: 'normal' | 'crit' | 'weak' | 'player-hit' | 'parry' | 'guard-break' | 'block' = 'normal'
  ): void {
    const pt = this.projectToScreen(x, y, z);
    if (!pt) return;
    this.hud.spawnFloatingNumber(pt.sx, pt.sy, text, kind);
  }

  private deactivateShield(startCooldown = true): void {
    if (!this.blockActive && this.shieldActiveTimer <= 0) return;
    this.blockActive = false;
    this.escudo.bajar();
    this.shieldActiveTimer = 0;
    if (startCooldown && this.shieldCooldownTimer <= 0) {
      this.shieldCooldownTimer = this.shieldMaxCooldown;
    }
  }

  private triggerBlockParry(): void {
    if (this.screen !== 'playing' || this.dodgeTimer > 0) return;
    if (this.blockActive) {
      // Toggle off cleanly if pressed again while active
      this.deactivateShield(true);
      this.audio.uiSfx('cancel', 0.7);
      return;
    }
    if (this.shieldCooldownTimer > 0) {
      this.audio.uiSfx('cancel', 0.6);
      this.hud.toast(`Escudo en enfriamiento (${this.shieldCooldownTimer.toFixed(1)} s)`, 1.1);
      return;
    }
    this.blockActive = true;
    this.shieldActiveTimer = this.shieldMaxDuration; // 8.0 s max duration
    this.shieldPoise = 100;
    this.parryWindowTimer = 0.28;
    this.blockPulseTimer = 0.45;
    this.escudo.levantar();
    this.rig.play('parry');
    this.audio.sfx('block', { volume: 0.68, rate: 1.15 });
    this.hud.flashBattleCommand('block');
    const px = this.playerGroup.position.x;
    const pz = this.playerGroup.position.z;
    this.vfxParticles.burst(px, 1.05, pz, 0x9ef4ff, 14, { speed: 3.4, upward: 1.8, life: 0.28 });
  }

  private spawnDashAfterimage(): void {
    const tex = this.rig.snapshot();
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0x8ef4ff,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ghost = new THREE.Mesh(
      createGroundedSpriteGeometry(RIG_W * RIG_M_POR_PX, RIG_H * RIG_M_POR_PX, RIG_PAD),
      mat
    );
    ghost.position.set(this.playerGroup.position.x, 0.04, this.playerGroup.position.z);
    ghost.quaternion.copy(GROUNDED_BILLBOARD_Q);
    this.vfxGroup.add(ghost);
    this.dashAfterimages.push({ mesh: ghost, life: 0.24, maxLife: 0.24 });
  }

  private getWeaponElementalAdvantage(): {
    element: ElementType;
    status: 'burn' | 'chill' | 'frozen' | 'marked' | 'stagger';
    accentCss: string;
    colorHex: number;
    label: string;
  } {
    switch (this.progress.equippedWeapon) {
      case 'weapon.frost_fang':
        return {
          element: 'frost',
          status: 'chill',
          accentCss: '#72e0ee',
          colorHex: 0x72e0ee,
          label: 'Escarcha · Congela al rival y -1 ATB',
        };
      case 'weapon.sun_edge':
        return {
          element: 'fire',
          status: 'burn',
          accentCss: '#ff9442',
          colorHex: 0xff8432,
          label: 'Ascua · Siguiente golpe inflige Quemadura y -1 ATB',
        };
      case 'weapon.night_verdict':
        return {
          element: 'night',
          status: 'marked',
          accentCss: '#c880ff',
          colorHex: 0xc270ff,
          label: 'Penumbra · Siguiente golpe aplica Marcado y -1 ATB',
        };
      case 'weapon.quartz_dagger':
        return {
          element: 'crystal',
          status: 'stagger',
          accentCss: '#9ef4ff',
          colorHex: 0x9ef4ff,
          label: 'Cuarzo · Siguiente golpe aturde (+45% daño) y -1 ATB',
        };
      default:
        return {
          element: 'crystal',
          status: 'chill',
          accentCss: '#8ce8ff',
          colorHex: 0x8ce8ff,
          label: 'Astilla de Cuarzo · Ataque imbuido (+40% daño) y -1 ATB',
        };
    }
  }

  /** Encara al enemigo mas cercano dentro de `max` metros y devuelve cual es. */
  private encarar(max: number): LiveEnemy | null {
    const p = this.playerGroup.position;
    let mejor: LiveEnemy | null = null, best = max;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - p.x, e.z - p.z) - (e.arch.isBoss ? BOSS_CUERPO[e.phase - 1] : 0.4);
      if (!e.dead && d < best) {
        best = d;
        mejor = e;
      }
    }
    if (mejor) {
      const dx = mejor.x - p.x, dz = mejor.z - p.z, d = Math.max(0.01, Math.hypot(dx, dz));
      this.playerFacing.set(dx / d, dz / d);
      if (Math.abs(dx) > 0.15) this.rig.side = dx > 0 ? 1 : -1;
    } else if (Math.abs(this.playerFacing.x) > 0.12) this.rig.side = this.playerFacing.x > 0 ? 1 : -1;
    return mejor;
  }

  /** Dibuja el golpe: forma segun la animacion, materia segun el arma. */
  private golpeVfx(fx: Efecto, g: Golpe): void {
    const vert = Math.abs(this.playerFacing.x) < 0.9 ? this.playerFacing.y : 0, v = this.impactVfx, s = this.rig.side;
    const x = this.playerGroup.position.x - s * Math.abs(vert) * 0.3 + s * 0.25, z = this.playerGroup.position.z + 0.12 + vert * 0.75, y = 1.05 + this.rig.altura;
    const wid = this.progress.equippedWeapon, el = elementoDe(wid), c = (WEAPON_VFX_PROFILES[wid] ?? WEAPON_VFX_PROFILES['weapon.cracked_sword']).outerHex;
    const suelta = (n: number, dx: number, dy: number, f: number, lejos = 1.3) => this.magia.soltar(el, x + s * lejos, y, z + 0.1, n, dx * s, dy, f, 0.55);
    v.elem = NUM_ELEM[el]; // solo lo que dibuja Sela lleva la materia de su arma
    switch (fx) {
      case 'tajoBaja': v.crescent(x, y, z, s, 1.6, 2.75, -0.62, c); suelta(9, 1.8, -0.4, 1.3); break;
      case 'tajoSube': v.crescent(x, y, z, s, 1.65, -1.25, 1.75, c); suelta(9, 1.2, 1.8, 1.3); break;
      case 'cruz1': v.crescent(x, y, z, s, 1.8, 2.5, -0.8, c); suelta(8, 1.8, -0.6, 1.4); break;
      case 'cruz2': v.crescent(x, y, z, s, 1.95, -1.5, 1.9, c); v.burst(x + s * 1.3, y, z + 0.2, 1.8, c); suelta(14, 1.4, 1.2, 1.9); break;
      case 'reves': v.crescent(x, y, z, s, 2.15, 2.9, -0.7, c, 0.62); suelta(16, 2.4, 0.5, 1.7); v.dust(x, z, s, 2); break;
      case 'alza': v.crescent(x, y + 0.35, z, s, 2.0, -1.5, 2.2, c); v.ring(x + s * 0.6, z, 2.4, c); suelta(16, 0.6, 3.4, 1.5, 1.1); break;
      case 'estocada': v.lance(x + s * 0.1, y - 0.03, z, s, 2.9, c); suelta(14, 3.6, 0.1, 1.2, 1.7); break;
      case 'aguijon': v.lance(x + s * 0.1, y + (Math.random() - 0.5) * 0.7, z, s, 2.3 + Math.random() * 0.4, c); suelta(5, 3, 0, 1, 1.6); break;
      case 'giro':
        v.crescent(x - s * 0.25, y - 0.1, z, s, 2.35, 3.1, -3.1, c, 0.46);
        v.dust(x, z, s, 2);
        this.magia.soltar(el, x, 0.7, z, 14, 0, 0.5, 3, 1.4);
        break;
      case 'mazazo':
      case 'onda': {
        const tip = this.rig.weaponPoint(), k = fx === 'onda' ? 1.35 : 1, tx = this.playerGroup.position.x + tip.x;
        v.crescent(x, 1.1 + this.rig.altura * 0.4, z, s, 2 * k, 2.4, -0.95, c);
        v.burst(tx, 0.25, z + 0.2, 2.4 * k, c);
        v.ring(tx, z, 4.2 * k, c);
        v.shatter(tx, 0.2, z, s, 0, 10, c);
        v.dust(tx, z, s, 4);
        this.magia.soltar(el, tx, 0.3, z, fx === 'onda' ? 30 : 16, s * 0.6, 2.2, 2, 0.6);
        this.magia.marca(tx, z, 2.6 * k, el);
        this.shakeTimer = Math.max(this.shakeTimer, fx === 'onda' ? 0.3 : 0.16);
        break;
      }
      case 'clavar': {
        const tx = this.playerGroup.position.x + s * 0.75;
        v.burst(tx, 0.4, z + 0.2, 3, c);
        v.ring(tx, z, 5.6, c);
        v.shatter(tx, 0.2, z, s, 0, 16, c);
        v.dust(tx, z, s, 5);
        this.magia.runas(tx, z, 4.4, el);
        this.shakeTimer = Math.max(this.shakeTimer, 0.36);
        break;
      }
    }
    v.elem = 0;
    if (g.remate && fx !== 'clavar' && fx !== 'onda') this.shakeTimer = Math.max(this.shakeTimer, 0.18);
    v.dust(this.playerGroup.position.x - s * 0.3, z, -s, 1);
  }

  private ejecutar(g: Golpe, p: Pulso, avisa = true): void {
    const stats = this.getStats(), wid = this.progress.equippedWeapon, leg = LEGENDARIAS[wid];
    const prof = WEAPON_VFX_PROFILES[wid] ?? WEAPON_VFX_PROFILES['weapon.cracked_sword'];
    const imbued = this.imbuedAttackReady && this.frostDiscountTimer > 0, adv = imbued ? this.getWeaponElementalAdvantage() : null;
    if (imbued) this.imbuedAttackReady = false;
    const largo = this.cadena.length || 3, ultimo = g.impactos.length - 1;
    this.encarar(4.5);
    this.attackCooldown = this.rig.cutTime(g.accion);
    this.comboResetTimer = this.rig.total(g.accion) + 0.55;
    if (avisa) this.guia.golpe(this.cadena, g, this.comboResetTimer + 0.15);
    this.hud.flashBattleCommand(p === 'd' ? 'attack' : 'charged');
    if (p === 'f') this.triggerHaptic(0.55, 95);
    if (g.remate) this.invulnTimer = Math.max(this.invulnTimer, this.rig.cutTime(g.accion) * 0.8); // el remate no se corta a medias

    this.rig.play(g.accion, (k) => {
      const im = g.impactos[k], fin = k === ultimo, pos = this.playerGroup.position, f = this.playerFacing;
      this.playerKbVx += f.x * im.avance;
      this.playerKbVz += f.y * im.avance;
      this.golpeVfx(im.fx, g);
      this.audio.playSwordSfx(im.fx === 'mazazo' || im.fx === 'onda' || im.fx === 'clavar' ? 'blam' : k % 2 ? 'swoosh' : 'swish', { volume: 0.8, comboStep: Math.min(4, largo) });
      if (fin && (leg || prof.sfxKind === 'crystal')) this.audio.playSwordSfx(prof.sfxKind, { volume: g.remate ? 0.9 : 0.46, rate: g.remate ? 0.86 : 1.04 });
      const lejos = im.fx === 'giro' ? 0 : im.fx === 'clavar' ? 0.9 : 1.15;
      this.spawnSlashVfx(pos.x + f.x * lejos, pos.z + f.y * lejos, im.radio, Math.round(stats.atk * im.mult * (imbued ? 1.45 : 1)), adv?.element ?? WEAPONS[wid].element, k === 0 ? adv?.status : undefined, adv?.colorHex ?? prof.outerHex, {
        coreHex: prof.coreHex, sparkHex: prof.sparkHex, particleCount: fin ? 10 : 5, sourceComboStep: Math.min(3, largo), breaksParry: g.rompe, carga: g.carga, remate: fin ? g.remate : undefined,
      });
      if (fin && g.remate) {
        this.magia.remate(elementoDe(wid), pos.x + f.x * 1.3, pos.z + f.y * 1.3, this.rig.side, g.remate);
        this.zoomGolpe = 0.5 + g.remate * 0.25;
        if (g.remate > 1) this.perfectDodgeSlowMo = 0.46 + g.remate * 0.03;
        this.audio.playSwordSfx('bloom', { volume: 0.7, rate: 0.92 });
      }
      // ola del Filo del Alba con el tajo pesado suelto
      if (wid === 'weapon.sun_edge' && g === COMBOS.f) this.spawnProjectileVfx(pos.x, pos.z, f.x * 11, f.y * 11, 0.75, 1.7, Math.round(stats.atk * 0.9 + stats.mag), 'fire', undefined, 0xff6820);
    });
  }

  private golpea(p: Pulso): void {
    if (this.attackCooldown > 0) {
      this.attackBuffer = 0.3;
      this.pulso = p;
    }
    if (this.attackCooldown > 0 || this.playerRecoilTimer > 0) return;
    this.attackBuffer = 0;
    if (this.dodgeTimer > 0) {
      // atacar en plena esquiva la convierte en estocada
      this.dodgeTimer = 0;
      this.cadena = '';
      this.ejecutar(FUGAZ, p);
      return;
    }
    if (this.contraTimer > 0) {
      this.contraTimer = 0;
      this.cadena = '';
      this.ejecutar(CONTRA, p);
      return;
    }
    this.cadena = encadena(COMBOS[this.cadena]?.remate ? '' : this.cadena, p);
    this.ejecutar(COMBOS[this.cadena], p);
  }

  private performMeleeCombo(): void {
    this.golpea('d');
  }
  private performChargedAttack(): void {
    this.golpea('f');
  }

  /** Habilidad del arma (L): 2 tramos de ATB las legendarias, 1 las demas. */
  private arteLegendario(): void {
    if (this.attackCooldown > 0 || this.arteCd > 0 || this.playerRecoilTimer > 0) return;
    const wid = this.progress.equippedWeapon, leg = LEGENDARIAS[wid], coste = leg ? 2 : 1;
    if (this.progress.atb < coste) {
      this.hud.toast(`${leg?.arte ?? 'Filo de Cuarzo'}: hacen falta ${coste} tramos de ATB`, 1.3);
      return;
    }
    this.progress.atb -= coste;
    this.arteCd = 1.2;
    this.dodgeTimer = 0;
    this.cadena = '';
    const el = elementoDe(wid), st = this.getStats(), prof = WEAPON_VFX_PROFILES[wid], pos = this.playerGroup.position, presa = this.encarar(11), f = this.playerFacing.clone();
    const g: Golpe = { nombre: leg?.arte ?? 'Filo de Cuarzo', accion: 'arte', carga: 0, impactos: [], remate: 3 };
    this.attackCooldown = this.rig.cutTime('arte');
    this.guia.golpe('', g, 1.6);
    this.invulnTimer = Math.max(this.invulnTimer, 0.75);
    this.zoomGolpe = 0.8;
    this.magia.runas(pos.x, pos.z, 3.4, el, 1.2);
    this.audio.playSwordSfx('bloom', { volume: 0.8, rate: 0.8 });
    const zona = (x: number, z: number, r: number, mult: number, status?: ActiveVfx['appliesStatus'], remate?: number) =>
      this.spawnSlashVfx(x, z, r, Math.round((st.atk + st.mag * 0.6) * mult), WEAPONS[wid].element, status, prof.outerHex, { coreHex: prof.coreHex, sparkHex: prof.sparkHex, particleCount: 4, breaksParry: true, carga: 0, remate });
    this.rig.play('arte', () => {
      const x0 = pos.x, z0 = pos.z;
      this.magia.soltar(el, x0, 1.8, z0 + 0.1, 40, 0, 1.6, 2.6, 0.5);
      this.impactVfx.ring(x0, z0, 5, prof.outerHex);
      this.shakeTimer = 0.24;
      if (wid === 'weapon.sun_edge') {
        for (let i = 0; i < 6; i++) this.diferidos.push({ t: i * 0.11, f: () => {
          const x = x0 + f.x * (1.5 + i * 1.35), z = z0 + f.y * (1.5 + i * 1.35);
          this.magia.columna(x, z, 2.8 + i * 0.34, 0, i % 2 === 0);
          this.magia.soltar('fuego', x, 0.5, z, 14, 0, 2.4, 2, 0.6);
          this.audio.playSwordSfx('fire', { volume: 0.6, rate: 0.85 + i * 0.05 });
          this.shakeTimer = Math.max(this.shakeTimer, 0.14);
          zona(x, z, 1.7, 1.15, 'burn');
        } });
      } else if (wid === 'weapon.frost_fang') {
        for (let i = 0; i < 6; i++) this.diferidos.push({ t: i * 0.07, f: () => {
          const d = 1.2 + i * 1.05, ancho = 0.4 + i * 0.32, x = x0 + f.x * d, z = z0 + f.y * d;
          for (let k = -2; k <= 2; k++) this.magia.pico(x - f.y * k * ancho * 0.6 + (Math.random() - 0.5) * 0.3, z + f.x * k * ancho * 0.6, 1.1 + i * 0.28 + Math.random() * 0.7 - Math.abs(k) * 0.16, f.x + k * 0.1, 'escarcha', 0, 1.5 - i * 0.07);
          this.magia.soltar('escarcha', x, 0.6, z, 9, f.x, 1.2, 1.8, ancho);
          this.magia.marca(x, z, 1.6 + ancho * 2, 'escarcha');
          this.audio.playSwordSfx('frost', { volume: 0.5, rate: 0.9 + i * 0.06 });
          zona(x, z, 1.2 + ancho, i === 5 ? 1.6 : 0.8, i === 3 ? 'frozen' : undefined);
        } });
      } else if (wid === 'weapon.night_verdict') {
        // desaparece, cruza al rival y los cortes caen cuando ya esta al otro lado
        const b = this.currentZone?.bounds, salto = presa ? Math.hypot(presa.x - x0, presa.z - z0) + (presa.arch.isBoss ? BOSS_CUERPO[presa.phase - 1] : 0.5) + 1.4 : 5.5, cx = presa?.x ?? x0 + f.x * 2.8, cz = presa?.z ?? z0 + f.y * 2.8;
        for (let i = 0; i < 4; i++) {
          pos.set(x0 + (f.x * salto * i) / 4, pos.y, z0 + (f.y * salto * i) / 4);
          this.spawnDashAfterimage();
          this.magia.soltar('noche', pos.x, 1, pos.z, 10, 0, 0.6, 1.4, 0.5);
        }
        pos.set(x0 + f.x * salto, pos.y, z0 + f.y * salto);
        if (b) pos.set(Math.max(b.minX, Math.min(b.maxX, pos.x)), pos.y, Math.max(b.minZ, Math.min(b.maxZ, pos.z)));
        this.magia.runas(cx, cz, 5.4, 'noche', 1.5);
        const h = presa?.talla ?? 1.8;
        for (let i = 0; i < 6; i++) this.diferidos.push({ t: 0.3 + i * 0.085, f: () => {
          const x = presa && !presa.dead ? presa.x : cx, z = presa && !presa.dead ? presa.z : cz, a = [0.5, -0.6, 1.2, -1.1, 0.12, 2.4][i];
          this.magia.corte(x, Math.min(2.4, h * 0.42) + (Math.random() - 0.5) * 0.5, z, 3.6 + h * 0.6, a, 'noche');
          this.magia.soltar('noche', x, h * 0.4, z + 0.2, 9, Math.cos(a) * 2, Math.sin(a) * 2, 1.6, 0.4);
          this.audio.playSwordSfx('swish', { volume: 0.7, rate: 0.95 + i * 0.07 });
          zona(x, z, 1.8, i === 5 ? 2 : 0.7, i === 5 ? 'marked' : undefined);
        } });
      } else {
        this.spawnProjectileVfx(x0, z0, f.x * 12, f.y * 12, 0.8, 1.6, Math.round(st.atk * 1.7 + st.mag), WEAPONS[wid].element, undefined, prof.outerHex);
        for (let i = 0; i < 7; i++) this.magia.pico(x0 + f.x * (1 + i * 0.9), z0 + f.y * (1 + i * 0.9), 0.8 + Math.random() * 0.7, f.x, el === 'acero' ? 'cuarzo' : el, i * 0.06, 0.7);
      }
    });
  }

  /** Las legendarias acumulan su estado golpe a golpe; el remate lo hace estallar. Devuelve el multiplicador del golpe. */
  private estallaEstado(enemy: LiveEnemy, remate?: number): number {
    const leg = LEGENDARIAS[this.progress.equippedWeapon];
    if (!remate || !leg) return 1;
    const prendido = hasStatus(enemy.statuses, leg.estado) || (leg.estado === 'chill' && hasStatus(enemy.statuses, 'frozen'));
    if (!prendido) return 1;
    enemy.statuses = enemy.statuses.filter((s) => s.type !== leg.estado && (leg.estado !== 'chill' || s.type !== 'frozen'));
    enemy.cargaArma = 0;
    const alto = enemy.rig ? enemy.talla : 1.8;
    this.spawnWorldFloatingText(enemy.x, Math.min(4.2, alto + 0.7), enemy.z, leg.remate, 'guard-break');
    this.magia.remate(leg.elemento, enemy.x, enemy.z + 0.15, this.rig.side, remate);
    this.magia.soltar(leg.elemento, enemy.x, alto * 0.45, enemy.z + 0.25, 44, 0, 1.6, 3.4, alto * 0.3);
    this.audio.sfx('crit', { rate: 0.8, volume: 0.9 });
    this.zoomGolpe = 1;
    if (leg.elemento === 'noche') {
      const cura = Math.round(this.progress.maxHp * 0.05 * remate);
      this.progress.hp = Math.min(this.progress.maxHp, this.progress.hp + cura);
      this.spawnWorldFloatingText(this.playerGroup.position.x, 2.2, this.playerGroup.position.z, `+${cura}`, 'weak');
    }
    return 1.35 + remate * 0.2;
  }
  private cargaEstado(enemy: LiveEnemy, carga: number, remate?: number): void {
    const leg = LEGENDARIAS[this.progress.equippedWeapon];
    if (!leg || enemy.dead || hasStatus(enemy.statuses, leg.estado) || hasStatus(enemy.statuses, 'frozen')) return;
    enemy.cargaArma = (enemy.cargaArma ?? 0) + carga * (remate ? 1.5 : 1);
    if (enemy.cargaArma < 100) return;
    enemy.cargaArma = 0;
    applyStatus(enemy.statuses, leg.estado, leg.dura);
    enemy.statusParticles?.syncStatuses(enemy.statuses);
    enemy.statusParticles?.triggerTickBurst(leg.estado, 10);
    const alto = enemy.rig ? enemy.talla : 1.8;
    this.magia.estado(leg.elemento, enemy.x, enemy.z, alto);
    this.spawnWorldFloatingText(enemy.x, Math.min(4, alto + 0.5), enemy.z, leg.aviso, 'weak');
    this.audio.playSwordSfx(WEAPON_VFX_PROFILES[this.progress.equippedWeapon].sfxKind, { volume: 0.9, rate: 0.8 });
  }

  private updateArma(dt: number, rawDt: number): void {
    const wid = this.progress.equippedWeapon, leg = LEGENDARIAS[wid], el = elementoDe(wid), p = this.playerGroup.position, act = this.rig.busy;
    if (this.colorGuia !== (leg?.color ?? 0xf0c258)) {
      this.colorGuia = leg?.color ?? 0xf0c258;
      this.guia.color(this.colorGuia);
    }
    if (this.contraTimer > 0) this.contraTimer -= rawDt;
    if (this.arteCd > 0) this.arteCd -= dt;
    this.zoomGolpe = Math.max(0, this.zoomGolpe - rawDt * 2.1);
    for (const d of [...this.diferidos]) {
      d.t -= dt;
      if (d.t > 0) continue;
      this.diferidos.splice(this.diferidos.indexOf(d), 1);
      d.f();
    }
    this.magia.filo(el, dt, (u) => this.rig.weaponPoint(u), p.x, p.z, Boolean(act && act !== 'dash' && act !== 'hurt' && act !== 'encaja'));
    this.magia.update(dt);
    this.guia.update(rawDt);
    const jefe = this.getActiveBoss();
    this.guia.medidor(leg ? { fuego: 'ASCUA', escarcha: 'ESCARCHA', noche: 'DEUDA', cuarzo: '', acero: '' }[leg.elemento] : '', leg && jefe ? (hasStatus(jefe.statuses, leg.estado) || (leg.estado === 'chill' && hasStatus(jefe.statuses, 'frozen')) ? 100 : jefe.cargaArma ?? 0) : -1);
  }
  private colorGuia = 0;
  private formaClima = { value: 0 };

  /** Entre fases el custodio es intocable: se arrodilla y va recuperando toda su vida */
  private empiezaRecarga(e: LiveEnemy, fase: 2 | 3): void {
    e.despierta = fase;
    e.recargaDur = fase === 2 ? 5.0 : 4.2;
    e.invulnerable = true;
    e.phaseTransitionAnim = 0;
    e.phaseTransitionWaitTimer = 0;
    e.maxHp = (e.phase1MaxHp ?? e.maxHp) * 2;
    e.recargaDesde = e.hp;
    e.telegraph = 0;
    e.cadena = 0;
    e.rigEspera = undefined;
    e.salto = undefined;
    e.parryStanceTimer = 0;
    e.statuses = [];
    e.cargaArma = 0;
    e.staggerGauge = 0;
    (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
    if (e.parryTellRing) (e.parryTellRing.material as THREE.MeshBasicMaterial).opacity = 0;
    const col = COLOR_DESPERTAR[e.arch.kind]?.[fase - 2] ?? 0xff9b38;
    this.audio.sfx('boss_phase');
    this.shakeTimer = 0.32;
    this.hitstopTimer = 0.06;
    this.vfxParticles.ringBurst(e.x, 0.7, e.z, 5.2, col, 36);
    this.vfxParticles.flash(e.x, 2.2, e.z, col, 36, 0.42);
  }

  /** Vida que vuelve y energia que acude al cuerpo. Devuelve cuanto lleva recuperado, 0-1 */
  private recarga(e: LiveEnemy, dt: number, col: number): number {
    const desde = e.recargaDesde ?? 0;
    if (e.phaseTransitionState === 'kneeling_voice') e.hp = Math.min(e.maxHp * 0.4, e.hp + e.maxHp * 0.045 * dt);
    else {
      const k = 1 - Math.max(0, e.phaseTransitionWaitTimer ?? 0) / (e.recargaDur ?? 5), s = Math.min(1, k / 0.94);
      e.hp = Math.min(e.maxHp, desde + (e.maxHp - desde) * s * s * (1.7 - 0.7 * s));
    }
    const f = e.hp / e.maxHp, antes = e.brasas ?? 0;
    e.brasas = antes + dt * (60 + 150 * f);
    while (e.brasas > 1) {
      e.brasas--;
      this.magia.acude(e.x, e.talla * (0.3 + Math.random() * 0.35), e.z + 0.2, 2.6 + e.talla * 0.7, col, e.arch.kind);
    }
    // cada latido, un circulo de runas y un pulso mas agudo que el anterior
    const lat = 0.95 - 0.35 * f, t0 = e.phaseTransitionAnim ?? 0;
    e.phaseTransitionAnim = t0 + dt / lat;
    if (Math.floor(e.phaseTransitionAnim) !== Math.floor(t0)) {
      this.magia.runas(e.x, e.z, 3.2 + e.talla * 1.3, e.arch.kind === 'maren' ? 'escarcha' : e.arch.kind === 'rey_ciego' ? 'noche' : 'fuego', lat * 1.5, 0.29);
      this.vfxParticles.flash(e.x, e.talla * 0.5, e.z, col, 10 + 26 * f, 0.4);
      this.audio.sfx('atb_full', { rate: 0.5 + 0.55 * f, volume: 0.4 + 0.3 * f });
    }
    return f;
  }

  /** Un custodio vencido sigue en escena: rodilla en tierra, se carga de luz, se vuelve ceniza y el viento se la lleva. */
  private agoniza(e: LiveEnemy, dt: number): void {
    if (e.agonia === undefined || !e.rig) return;
    const antes = e.agonia, mat = e.spriteMesh.material as THREE.MeshStandardMaterial, col = colorJefe(e) ?? 0xffb347, cz = cenizaDe(mat);
    const RINDE = 1.7, DURA = 3.1; // se rinde; tarda en deshacerse
    e.agonia += dt;
    const t = e.agonia, k = Math.max(0, Math.min(1, (t - RINDE - 0.15) / DURA)), c = k > 0 ? 0.12 + 0.88 * k * (0.45 + 0.55 * k) : 0;
    if (antes === 0) e.rig.viento = e.x >= this.playerGroup.position.x ? 1 : -1; // siempre alejandose de Sela
    const viento = e.rig.viento;
    e.aire = Math.max(0, e.aire - dt * 14);
    e.rig.ceniza = c;
    cz.t.value = c;
    cz.viento.value = viento;
    cz.color.value.setHex(col);
    e.rig.update(dt, { metros: 0, dirX: 0, talla: e.talla, fase: e.phase, estado: 'arrodillado' });
    for (const m of [e.spriteMesh, e.silhouetteMesh]) if (m) {
      m.position.y = 0.04 + e.aire;
      m.scale.set(e.talla, e.talla, 1);
    }
    if (e.silhouetteMesh && t > 1.6) e.silhouetteMesh.visible = false;
    if (c > 0.4) e.spriteMesh.castShadow = false;
    mat.emissive.setHex(t < RINDE ? col : 0xffffff);
    mat.emissiveIntensity = t < RINDE ? 0.2 + 1.3 * Math.pow(t / RINDE, 3) * (0.7 + 0.3 * Math.sin(t * 34)) : Math.max(0.05, 1.3 - (t - RINDE) * 2.6);
    const pasa = (s: number): boolean => antes < s && t >= s;
    if (t < RINDE && Math.floor(t * 9) !== Math.floor(antes * 9)) this.impactVfx.shatter(e.x + (Math.random() - 0.5) * e.talla * 0.4, e.talla * Math.random() * 0.7, e.z + 0.2, Math.random() - 0.5, 0.3, 2, col);
    if (pasa(RINDE)) {
      this.impactVfx.ring(e.x, e.z, e.talla * 2.2, col);
      this.impactVfx.shatter(e.x, e.talla * 0.4, e.z, viento, 0.6, 16, col);
      this.shakeTimer = 0.3;
      this.audio.sfx('boss_phase', { volume: 0.8 });
    }
    // rachas de viento: polvo a ras de suelo y un silbido grave
    for (const [s, v] of [[2.0, 0.4], [3.0, 0.5], [4.0, 0.35]]) if (pasa(s)) {
      this.audio.playSwordSfx('swoosh', { volume: v, rate: 0.38 });
      for (let i = 0; i < 3; i++) this.impactVfx.dust(e.x + (i - 1) * e.talla * 0.25, e.z + 0.2, viento, 3);
    }
    if (c > 0 && c < 0.98) {
      const racha = 0.75 + 0.45 * Math.sin(t * 6.1);
      e.brasas = Math.min(12, (e.brasas ?? 0) + dt * (90 + e.talla * 24) * racha);
      while (e.brasas > 1) {
        e.brasas--;
        const p = e.rig.borde();
        if (p) this.magia.ceniza(e.x + p.x * e.talla, 0.06 + p.y * e.talla, e.z + 0.15, viento, col, e.arch.kind);
      }
    }
    if (e.shadowMesh) e.shadowMesh.scale.setScalar((e.talla / 3.6) * Math.max(0, 1 - c * 1.05));
    if (t > RINDE + DURA + 0.3) {
      this.scene.remove(e.group);
      e.agonia = undefined;
    }
  }

  private triggerPerfectDodge(attacker?: LiveEnemy): void {
    const px = this.playerGroup.position.x;
    const pz = this.playerGroup.position.z;
    const adv = this.getWeaponElementalAdvantage();

    // Smooth temporal slow-down (0.68s total: 0.26s deep slow-mo + 0.42s smooth recovery)
    this.perfectDodgeSlowMo = 0.68;
    this.progress.atb = Math.min(3.0, this.progress.atb + 0.75);
    this.frostDiscountTimer = 6.0;
    this.imbuedAttackReady = true;

    // Crystalline audio + tactile feedback
    this.audio.sfx('crit', { rate: 1.38, volume: 0.92 });
    this.audio.sfx('atb_full', { rate: 1.28, volume: 0.74 });
    this.triggerHaptic(0.68, 95);

    // Clear visual feedback: crystal flash on Sela + expanding shockwave + elemental sparks
    this.playerFlashTimer = 0.24;
    this.playerFlashColor = adv.colorHex;
    this.vfxParticles.ringBurst(px, 0.55, pz, 3.2, adv.colorHex, 30);
    this.vfxParticles.burst(px, 1.15, pz, 0xffffff, 18, {
      speed: 6.4,
      upward: 2.8,
      gravity: 2.2,
      life: 0.42,
      spread: 0.4,
    });
    this.vfxParticles.flash(px, 1.65, pz, adv.colorHex, 42, 0.3);

    if (this.progress.equippedWeapon === 'weapon.frost_fang' && attacker && !attacker.dead) {
      applyStatus(attacker.statuses, 'frozen', 3.5);
      attacker.statusParticles?.triggerTickBurst('frozen', 8);
    }

    this.hud.showPerfectDodgeBanner(`${adv.label} (+0.75 ATB)`, adv.accentCss, 1.85);
  }

  private performDodge(): void {
    if (this.dodgeCooldown > 0 || this.dodgeTimer > 0) return;
    // Upgraded Dash: longer distance (~5.3m), faster burst, afterimages & speed streaks!
    this.dodgeTimer = 0.28;
    this.dodgeCooldown = 0.56;
    this.invulnTimer = 0.36;
    this.dashTrailAccum = 0;
    this.dodgeDir.copy(this.playerFacing).normalize();
    this.rig.face(this.dodgeDir.x, this.dodgeDir.y);
    this.rig.play('dash');
    this.impactVfx.dust(this.playerGroup.position.x, this.playerGroup.position.z, -this.rig.side, 4);
    this.audio.sfx('dodge');
    this.hud.flashBattleCommand('dodge');
    this.spawnDashAfterimage();

    const px = this.playerGroup.position.x;
    const pz = this.playerGroup.position.z;
    this.vfxParticles.burst(px, 0.85, pz, 0x9ef4ff, 18, {
      speed: 5.8,
      upward: 1.5,
      gravity: 2.0,
      life: 0.34,
      spread: 0.45,
    });
    this.vfxParticles.flash(px, 1.2, pz, 0x8ef4ff, 20, 0.16);

    // Check Perfect Dodge: enemy/boss telegraphing nearby OR incoming enemy projectile about to hit!
    const attacker = this.enemies.find((e) => {
      if (e.dead || e.telegraph <= 0) return false;
      const dist = Math.hypot(e.x - px, e.z - pz);
      const triggerRange = e.arch.isBoss ? Math.max(e.arch.attackRange * BOSS_ALCANCE[e.phase - 1] + 2.4, 6.2) : e.arch.attackRange + 2.1;
      return dist <= triggerRange;
    });
    const incomingProj = this.vfxList.some(
      (v) => v.fromEnemy && Math.hypot(v.mesh.position.x - px, v.mesh.position.z - pz) <= v.radius + 2.3
    );
    if (attacker || incomingProj) {
      this.triggerPerfectDodge(attacker);
    }
  }

  private castSpellSlot(slotIndex: number): void {
    if (this.screen !== 'playing') return;
    const spellId = this.progress.equippedSpells[slotIndex];
    if (!spellId) return;
    const sp = SPELLS[spellId];
    if (!sp) return;
    const discount = this.frostDiscountTimer > 0 ? 1.0 : 0;
    const effCost = Math.max(0.5, sp.atbCost - discount);

    if (this.progress.atb < effCost) {
      this.hud.toast(`ATB insuficiente (${effCost.toFixed(1)} requerido)`, 1.2);
      return;
    }

    this.rig.play('cast');
    this.hud.flashBattleCommand(`spell${slotIndex}` as 'spell0' | 'spell1' | 'spell2' | 'spell3');

    this.progress.atb = Math.max(0, this.progress.atb - effCost);
    if (discount > 0) this.frostDiscountTimer = 0;

    const stats = this.getStats();
    const px = this.playerGroup.position.x;
    const pz = this.playerGroup.position.z;
    const hexColor = new THREE.Color(sp.color).getHex();
    const scaledEffect = calculateAbilityEffect(
      {
        tier: sp.tier as ProgressionTier,
        basePower: sp.power,
        weightMag: sp.weightMag,
        weightAtk: sp.weightAtk,
      },
      stats.mag,
      stats.atk,
      false
    );

    if (spellId === 'mend') {
      const heal = Math.max(30, scaledEffect);
      this.progress.hp = Math.min(this.progress.maxHp, this.progress.hp + heal);
      this.playerStatuses = this.playerStatuses.filter((s) => s.type !== 'burn' && s.type !== 'chill');
      this.audio.sfx('heal');
      this.spawnRingVfx(px, pz, 2.2, 0, 'crystal', undefined, hexColor);
      this.hud.toast(`Costura de Luz (+${heal} PV · Limpia Frío/Quemadura)`, 1.7);
      return;
    }

    if (spellId === 'night_veil') {
      applyStatus(this.playerStatuses, 'haste', 8.0);
      this.audio.sfx('spell');
      this.spawnRingVfx(px, pz, 2.2, 0, 'night', undefined, hexColor);
      this.hud.toast('Velo Nocturno · Prisa activa (8 s)', 1.6);
      return;
    }

    this.audio.sfx('spell');
    this.triggerHaptic(0.4, 70);

    if (spellId === 'ice_wall') {
      this.iceWallDefTimer = 8.0;
      this.hud.toast('Muro de Glaciar · DEF +5 (8 s)', 1.8);
      this.spawnRingVfx(px, pz, sp.radius, scaledEffect, sp.element, 'frozen', hexColor, false, true);
      return;
    }

    if (sp.deliveryType === 'chain') {
      // Storm Lash: chains to up to 2 nearest enemies within range!
      const maxTargets = sp.chainTargets ?? 2;
      const targets = this.enemies
        .filter((e) => !e.dead && Math.hypot(e.x - px, e.z - pz) <= sp.range + 1.5)
        .sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz))
        .slice(0, maxTargets);
      if (targets.length > 0) {
        for (const t of targets) {
          this.vfxParticles.ringBurst(t.x, 1.0, t.z, 2.0, hexColor, 18);
          this.vfxParticles.flash(t.x, 1.4, t.z, hexColor, 26, 0.25);
          this.damageEnemy(t, scaledEffect, sp.element, sp.appliesStatus === 'haste' ? undefined : sp.appliesStatus, false, {
            breaksParry: true,
          });
        }
        return;
      }
      // Fallback projectile if no enemies in chain range
      this.spawnProjectileVfx(
        px,
        pz,
        this.playerFacing.x * 14,
        this.playerFacing.y * 14,
        sp.range / 14,
        sp.radius,
        scaledEffect,
        sp.element,
        sp.appliesStatus === 'haste' ? undefined : sp.appliesStatus,
        hexColor,
        false,
        true
      );
      return;
    }

    if (sp.deliveryType === 'cone') {
      // Inferno Wave: 3-way 6m fire cone in facing direction
      const baseAngle = Math.atan2(this.playerFacing.y, this.playerFacing.x);
      for (const offset of [-0.36, 0, 0.36]) {
        const ang = baseAngle + offset;
        this.spawnProjectileVfx(
          px,
          pz,
          Math.cos(ang) * 11,
          Math.sin(ang) * 11,
          sp.range / 11,
          2.0,
          scaledEffect,
          sp.element,
          sp.appliesStatus === 'haste' ? undefined : sp.appliesStatus,
          hexColor,
          false,
          false
        );
      }
      return;
    }

    if (sp.deliveryType === 'line') {
      // Shock Burst: 10m high-speed piercing lightning line
      this.spawnProjectileVfx(
        px,
        pz,
        this.playerFacing.x * 16,
        this.playerFacing.y * 16,
        sp.range / 16,
        sp.radius,
        scaledEffect,
        sp.element,
        sp.appliesStatus === 'haste' ? undefined : sp.appliesStatus,
        hexColor,
        false,
        true
      );
      return;
    }

    if (sp.deliveryType === 'room') {
      // Abyssal Eclipse: room-wide devastation applying Marked + Stagger
      this.spawnRingVfx(
        px,
        pz,
        sp.radius,
        scaledEffect,
        sp.element,
        sp.appliesStatus === 'haste' ? undefined : sp.appliesStatus,
        hexColor,
        false,
        true,
        false,
        sp.secondaryStatus === 'haste' ? undefined : sp.secondaryStatus,
        sp.ignoresDefRatio
      );
      this.hud.toast('¡Eclipse Abisal desatado!', 2.2);
      return;
    }

    if (sp.range > 0 && sp.deliveryType === 'projectile') {
      this.spawnProjectileVfx(
        px,
        pz,
        this.playerFacing.x * 12,
        this.playerFacing.y * 12,
        sp.range / 12,
        sp.radius,
        scaledEffect,
        sp.element,
        sp.appliesStatus === 'haste' ? undefined : sp.appliesStatus,
        hexColor,
        false,
        spellId === 'guard_break'
      );
    } else {
      this.spawnRingVfx(
        px,
        pz,
        sp.radius,
        scaledEffect,
        sp.element,
        sp.appliesStatus === 'haste' ? undefined : sp.appliesStatus,
        hexColor,
        false,
        spellId === 'guard_break' || spellId === 'crystal_judgment',
        false,
        sp.secondaryStatus === 'haste' ? undefined : sp.secondaryStatus,
        sp.ignoresDefRatio
      );
    }
  }

  private spawnSlashVfx(
    x: number,
    z: number,
    radius: number,
    damage: number,
    element: ElementType,
    appliesStatus: ActiveVfx['appliesStatus'],
    color: number,
    opts?: {
      coreHex?: number;
      sparkHex?: number;
      particleCount?: number;
      sourceComboStep?: number;
      breaksParry?: boolean;
      carga?: number;
      remate?: number;
    }
  ): void {
    const slashGroup = new THREE.Group();
    const outerGeo = new THREE.RingGeometry(radius * 0.82, radius, 24, 1, 0, Math.PI * 1.18);
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    slashGroup.add(new THREE.Mesh(outerGeo, outerMat));

    const coreGeo = new THREE.RingGeometry(radius * 0.9, radius * 0.95, 24, 1, 0.06, Math.PI * 1.04);
    coreGeo.rotateX(-Math.PI / 2);
    const coreMat = new THREE.MeshBasicMaterial({
      color: opts?.coreHex ?? 0xffffff,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.y = 0.05;
    slashGroup.add(coreMesh);

    // El tajo visible lo dibuja ImpactVfx; esto queda solo como zona de golpe
    slashGroup.visible = false;
    slashGroup.position.set(x, 0.85, z);
    slashGroup.rotation.y = Math.atan2(this.playerFacing.x, this.playerFacing.y) - Math.PI * 0.55;
    this.vfxGroup.add(slashGroup);

    const pCount = opts?.particleCount ?? 12, conMagia = opts?.carga !== undefined && elementoDe(this.progress.equippedWeapon) !== 'acero';
    if (!conMagia) this.vfxParticles.burst(x, 0.95, z, color, pCount, { speed: 4.8, upward: 2.2, life: 0.38 });
    if (opts?.sparkHex && !conMagia) {
      this.vfxParticles.burst(x, 1.05, z, opts.sparkHex, Math.max(6, Math.round(pCount * 0.5)), {
        speed: 6.0,
        upward: 2.8,
        life: 0.34,
      });
    }
    if (!conMagia) this.vfxParticles.flash(x, 1.4, z, color, 4, 0.14);

    this.vfxList.push({
      mesh: slashGroup,
      vx: 0,
      vz: 0,
      life: 0.2,
      maxLife: 0.2,
      radius,
      damage,
      element,
      appliesStatus,
      hitIds: new Set(),
      sourceComboStep: opts?.sourceComboStep,
      breaksParry: opts?.breaksParry,
      carga: opts?.carga,
      remate: opts?.remate,
      colorHex: color,
    });
  }

  private spawnRingVfx(
    x: number,
    z: number,
    radius: number,
    damage: number,
    element: ElementType,
    appliesStatus: ActiveVfx['appliesStatus'],
    color: number,
    fromEnemy = false,
    breaksParry = false,
    unblockable = false,
    secondaryStatus?: ActiveVfx['secondaryStatus'],
    ignoresDefRatio?: number
  ): void {
    const geo = new THREE.CircleGeometry(radius, 40);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: warningTexture(),
      blending: THREE.AdditiveBlending,
      color,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.35, z);
    this.vfxGroup.add(mesh);

    this.vfxParticles.ringBurst(x, 0.45, z, radius, color, 26);
    this.vfxParticles.flash(x, 1.8, z, color, 26, 0.32);

    this.vfxList.push({
      mesh,
      vx: 0,
      vz: 0,
      life: 0.36,
      maxLife: 0.36,
      radius,
      damage,
      element,
      appliesStatus,
      secondaryStatus,
      ignoresDefRatio,
      hitIds: new Set(),
      expand: true,
      fromEnemy,
      owner: fromEnemy ? this.atacante : undefined,
      breaksParry,
      unblockable,
      colorHex: color,
    });
  }

  private spawnProjectileVfx(
    x: number,
    z: number,
    vx: number,
    vz: number,
    life: number,
    radius: number,
    damage: number,
    element: ElementType,
    appliesStatus: ActiveVfx['appliesStatus'],
    color: number,
    fromEnemy = false,
    breaksParry = false,
    unblockable = false
  ): void {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(fromEnemy ? 0.36 : 0.44, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 2.5,
        roughness: 0.18,
      })
    );
    mesh.position.set(x, 0.95, z);
    this.vfxGroup.add(mesh);

    this.vfxParticles.burst(x, 1.0, z, color, 8, { speed: 2.8, upward: 1.4, life: 0.32 });
    if (!fromEnemy) {
      this.vfxParticles.flash(x, 1.5, z, color, 18, 0.22);
    }

    this.vfxList.push({
      mesh,
      vx,
      vz,
      life,
      maxLife: life,
      radius,
      damage,
      element,
      appliesStatus,
      hitIds: new Set(),
      fromEnemy,
      owner: fromEnemy ? this.atacante : undefined,
      breaksParry,
      unblockable,
      colorHex: color,
    });
  }

  private spawnBossWeaponSlashVfx(
    x: number,
    z: number,
    dirX: number,
    dirZ: number,
    radius: number,
    damage: number,
    element: ElementType,
    appliesStatus: ActiveVfx['appliesStatus'],
    color: number,
    unblockable = false
  ): void {
    const slashGroup = new THREE.Group();
    slashGroup.position.set(x, 1.15, z);
    slashGroup.rotation.y = Math.atan2(dirX, dirZ) - Math.PI * 0.62;
    this.vfxGroup.add(slashGroup);

    const lado = dirX < 0 ? -1 : 1, alto = Math.max(1, radius * 0.36), filo = unblockable ? 0xff3b42 : color;
    this.impactVfx.crescent(x - dirX * radius * 0.35, alto, z - dirZ * radius * 0.35 + 0.25, lado, radius * 0.95, 2.35, -0.95, filo);
    this.impactVfx.dust(x + dirX * 0.6, z + dirZ * 0.6, lado, 4);
    this.vfxParticles.burst(x, 0.8, z, filo, 12, { speed: 6.2, upward: 2.6, life: 0.42 });

    this.vfxList.push({
      mesh: slashGroup,
      vx: dirX * 2.4,
      vz: dirZ * 2.4,
      life: 0.26,
      maxLife: 0.26,
      radius: radius * 0.92,
      damage,
      element,
      appliesStatus,
      hitIds: new Set(),
      fromEnemy: true,
      owner: this.atacante,
      unblockable,
      colorHex: color,
    });
  }

  private damageEnemy(
    enemy: LiveEnemy,
    baseDmg: number,
    element: ElementType,
    status?: ActiveVfx['appliesStatus'],
    isDot = false,
    opts?: {
      sourceComboStep?: number;
      carga?: number;
      remate?: number;
      breaksParry?: boolean;
      secondaryStatus?: ActiveVfx['secondaryStatus'];
      ignoresDefRatio?: number;
    }
  ): void {
    if (enemy.dead) return;
    if (enemy.invulnerable) {
      if (!isDot) {
        this.audio.sfx('block', { volume: 0.55, rate: 1.35 });
        this.vfxParticles.burst(enemy.x, 1.5, enemy.z, 0x72e0ee, 8, { speed: 3.4, upward: 1.8, life: 0.3 });
        this.spawnWorldFloatingText(enemy.x, 2.8, enemy.z, 'INVULNERABLE', 'block');
      }
      return;
    }

    // Global Enemy Parry check (commons, elites, bosses): never on 1st combo hit;
    // Charged attacks or guard_break shatter parry stance into stagger!
    if (
      !isDot &&
      enemy.parryStanceTimer > 0 &&
      !hasStatus(enemy.statuses, 'stagger') &&
      !hasStatus(enemy.statuses, 'frozen')
    ) {
      const breaks = Boolean(opts?.breaksParry || status === 'stagger');
      if (breaks) {
        enemy.parryStanceTimer = 0;
        enemy.parryCooldown = enemy.arch.parryCooldownBase ?? 6.5;
        applyStatus(enemy.statuses, 'stagger', getStatusDurationDefault('stagger'));
        enemy.staggerGauge = 100;
        this.audio.playSwordSfx('blam', { volume: 0.96, rate: 1.08 });
        this.vfxParticles.ringBurst(enemy.x, 1.0, enemy.z, 3.0, 0xff9c42, 26);
        this.spawnWorldFloatingText(
          enemy.x,
          enemy.arch.isBoss ? 3.1 : 2.0,
          enemy.z,
          '¡GUARDIA ROTA!',
          'guard-break'
        );
        this.hud.toast(`¡Guardia rota contra ${enemy.arch.name}!`, 1.8);
        baseDmg = Math.round(baseDmg * 1.35);
      } else if ((opts?.sourceComboStep ?? 0) >= 2) {
        // Enemy executes Parry! Deflects attack, recoils Sela briefly, and telegraphs counter-window
        enemy.parryStanceTimer = 0;
        enemy.parryCooldown = (enemy.arch.parryCooldownBase ?? 6.5) * enemy.cadenceMult;
        enemy.flashTimer = 0.22;
        enemy.flashColor = 0xffe680;
        this.playerRecoilTimer = 0.32;
        this.hitstopTimer = 0.055;
        this.shakeTimer = 0.16;
        this.audio.playEnemyParry(false);
        this.triggerHaptic(0.62, 85);
        this.vfxParticles.ringBurst(enemy.x, 1.05, enemy.z, 2.4, 0xffe680, 22);
        this.vfxParticles.flash(enemy.x, 1.5, enemy.z, 0xfff0a0, 32, 0.22);
        this.spawnWorldFloatingText(
          enemy.x,
          enemy.arch.isBoss ? 3.0 : 1.9,
          enemy.z,
          '¡PARRY ENEMIGO!',
          'parry'
        );
        this.hud.toast(`¡${enemy.arch.name} hizo Parry! Esquiva o rompe su guardia`, 1.8);
        // Telegraphed riposte window so Sela can Perfect Dodge or Shield-Parry
        enemy.telegraph = 0.62;
        enemy.telegraphType = enemy.arch.isBoss ? 'weapon_slash' : 'melee';
        enemy.unblockableTelegraph = false;
        (enemy.telegraphRing.material as THREE.MeshBasicMaterial).color.setHex(0xffb84c);
        return;
      }
    }

    if (!isDot) baseDmg = Math.round(baseDmg * this.estallaEstado(enemy, opts?.remate));

    // 5-Element Wheel Multiplier Matrix
    let elemMult = getElementalMultiplier(element, enemy.arch.element);
    if (elemMult === 1.0 && (enemy.arch.weakness === element || (enemy.arch.kind === 'rey_ciego' && element === 'crystal'))) {
      elemMult = 1.5;
    }

    // Elemental Reaction: Fire -> Frozen melts Frozen into instant Burn (1.5x)!
    let meltedFrozen = false;
    if (!isDot && element === 'fire' && hasStatus(enemy.statuses, 'frozen')) {
      meltedFrozen = true;
      enemy.statuses = enemy.statuses.filter((s) => s.type !== 'frozen');
      applyStatus(enemy.statuses, 'burn', getStatusDurationDefault('burn'));
      elemMult = Math.max(elemMult, 1.5);
      this.spawnWorldFloatingText(enemy.x, enemy.arch.isBoss ? 3.3 : 2.15, enemy.z, '¡DERRETIDO!', 'weak');
    }

    let mult = elemMult;
    const isWeak = elemMult > 1.05;

    // M_estado: 1.25x if target is Marked, Frozen, or Staggered
    const wasFrozen = hasStatus(enemy.statuses, 'frozen');
    if (hasAmplifyingStatus(enemy.statuses)) {
      mult *= 1.25;
    }
    // Frozen + Physical shatters freeze on hit after applying +25% bonus
    if (!isDot && element === 'physical' && wasFrozen) {
      enemy.statuses = enemy.statuses.filter((s) => s.type !== 'frozen');
    }

    // Armor-piercing bonus (e.g. Sentencia de Cristal ignores 50% DEF)
    if (opts?.ignoresDefRatio && opts.ignoresDefRatio > 0) {
      mult *= 1 + opts.ignoresDefRatio * 0.3;
    }

    // Active left-edge combo counter grants up to +40% bonus damage while active!
    if (!isDot) {
      this.hitComboCount += 1;
      this.hitComboTimer = this.hitComboMaxTime;
      const comboBonusPct = this.hitComboCount >= 2 ? Math.min(40, this.hitComboCount * 4) : 0;
      mult *= 1 + comboBonusPct / 100;
    }

    const isCrit = !isDot && (isWeak || Math.random() < 0.16);
    if (isCrit) mult *= 1.25;

    // fase III: el cristal ya conoce las armas legendarias y las aguanta mejor
    const duro = enemy.arch.isBoss && enemy.phase === 3;
    if (duro) mult *= elementoDe(this.progress.equippedWeapon) === 'acero' ? 0.9 : 0.6;
    const finalDmg = Math.max(4, Math.round(baseDmg * mult));
    enemy.hp -= finalDmg;
    enemy.flashTimer = isDot ? 0.14 : 0.18;
    enemy.flashColor = isDot ? 0xff7a28 : 0xffffff;
    if (!isDot) {
      this.progress.atb = Math.min(this.maxAtb, this.progress.atb + 0.18);
    }

    // Floating damage numbers with clear critical / weakness / resist distinction
    const floatY = enemy.rig ? Math.min(3.8, enemy.talla * 0.85 + 0.3) : 1.75;
    if (isCrit) {
      this.spawnWorldFloatingText(enemy.x, floatY, enemy.z, `${finalDmg} ¡CRÍT!`, 'crit');
    } else if (isWeak) {
      this.spawnWorldFloatingText(enemy.x, floatY, enemy.z, `${finalDmg} ¡DÉBIL!`, 'weak');
    } else if (elemMult < 0.95) {
      this.spawnWorldFloatingText(enemy.x, floatY, enemy.z, `${finalDmg} RES`, 'normal');
    } else {
      this.spawnWorldFloatingText(enemy.x, floatY, enemy.z, `${finalDmg}`, 'normal');
    }

    // Directional knockback impulse away from Sela (skip on periodic DoT ticks)
    const kdx = enemy.x - this.playerGroup.position.x;
    const kdz = enemy.z - this.playerGroup.position.z;
    const kd = Math.max(0.001, Math.hypot(kdx, kdz));
    const kbDirX = kdx / kd;
    const kbDirZ = kdz / kd;
    if (!isDot) {
      enemy.rig?.herir(kbDirX, isCrit ? 1.2 : 0.65);
      const kbForce = (enemy.rig ? [4.4, 1.8, 0.8][enemy.phase - 1] : 9.6) * (isCrit ? 1.35 : 1.0);
      enemy.kbVx += kbDirX * kbForce;
      enemy.kbVz += kbDirZ * kbForce;
    }

    // Elemental Reaction: Lightning -> Fire boosts Poise/Stagger damage!
    const lightningFireBoost =
      !isDot && element === 'lightning' && (enemy.arch.element === 'fire' || hasStatus(enemy.statuses, 'burn'));

    if (status && !meltedFrozen) {
      applyStatus(enemy.statuses, status, getStatusDurationDefault(status));
      if (status === 'stagger') {
        enemy.staggerGauge = 100;
      }
    }
    if (opts?.secondaryStatus) {
      applyStatus(enemy.statuses, opts.secondaryStatus, getStatusDurationDefault(opts.secondaryStatus));
      if (opts.secondaryStatus === 'stagger') {
        enemy.staggerGauge = 100;
      }
    }
    if (!isDot && opts?.carga) this.cargaEstado(enemy, opts.carga, opts.remate);
    const temple = duro && performance.now() < (enemy.templeHasta ?? 0); // recien salido de un tambaleo no se le puede tumbar otra vez
    if (temple) enemy.statuses = enemy.statuses.filter((s) => s.type !== 'stagger' && s.type !== 'frozen');
    if (!temple && !status && !isDot && !hasStatus(enemy.statuses, 'stagger')) {
      const basePosture = (isWeak ? 18 : isCrit ? 14 : 9) * (opts?.carga && opts.carga < 12 ? 0.5 : 1) + (opts?.breaksParry ? 9 : 0) + (opts?.remate ? 8 + opts.remate * 6 : 0);
      const postureGain = (lightningFireBoost ? basePosture * 2 : basePosture) * (duro ? 0.6 : 1);
      enemy.staggerGauge = Math.min(100, enemy.staggerGauge + postureGain);
      if (enemy.staggerGauge >= 100) {
        applyStatus(enemy.statuses, 'stagger', getStatusDurationDefault('stagger'));
        this.audio.sfx('crit');
        if (enemy.arch.isBoss) {
          this.hud.toast(`¡${enemy.arch.name} en Tambaleo! ×1.25 DAÑO`, 2.4);
        }
      }
    }

    if (duro && !temple) {
      const cae = enemy.statuses.find((s) => s.type === 'stagger' || s.type === 'frozen');
      if (cae) enemy.templeHasta = performance.now() + (cae.remaining + 6) * 1000;
    }

    if (!isDot) {
      // Stylized crimson blood droplets on impact!
      this.vfxParticles.bloodBurst(
        enemy.x,
        enemy.rig ? Math.min(1.9, enemy.talla * 0.5) : 1.05,
        enemy.z,
        kbDirX,
        kbDirZ,
        isCrit ? 22 : 13,
        isCrit ? 1.25 : 0.95
      );

      const heavyHit = isCrit || Boolean(opts?.breaksParry || opts?.remate), rapido = Boolean(opts?.carga && opts.carga < 17 && !opts.remate);
      const weaponHex = (WEAPON_VFX_PROFILES[this.progress.equippedWeapon] ?? WEAPON_VFX_PROFILES['weapon.cracked_sword']).outerHex;
      this.impactVfx.elem = NUM_ELEM[elementoDe(this.progress.equippedWeapon)];
      this.impactVfx.impact(enemy.x - kbDirX * 0.25, enemy.rig ? Math.min(1.7, enemy.talla * 0.45) : 1.0, enemy.z, kbDirX, kbDirZ, weaponHex, isCrit ? 1 : heavyHit ? 0.8 : 0.35);
      this.impactVfx.elem = 0;
      if (isCrit) {
        this.audio.sfx('crit');
        this.hitstopTimer = opts?.remate ? 0.15 : rapido ? 0.045 : 0.1;
        this.shakeTimer = Math.max(this.shakeTimer, rapido ? 0.09 : 0.18);
        this.triggerHaptic(0.68, 85);
        if (elementoDe(this.progress.equippedWeapon) !== 'acero') this.magia.soltar(elementoDe(this.progress.equippedWeapon), enemy.x - kbDirX * 0.3, enemy.rig ? Math.min(1.7, enemy.talla * 0.45) : 1, enemy.z + 0.25, rapido ? 7 : 16, kbDirX * 1.6, 0.8, 1.8, 0.3);
        else {
          this.vfxParticles.burst(enemy.x, 1.4, enemy.z, 0xfff0a8, 28, { speed: 7.4, upward: 3.8, life: 0.52 });
          this.vfxParticles.flash(enemy.x, 1.85, enemy.z, 0xffd890, 14, 0.24);
        }
      } else {
        this.audio.sfx('hit');
        this.hitstopTimer = opts?.remate ? 0.14 : rapido ? 0.03 : heavyHit ? 0.085 : 0.05;
        this.shakeTimer = Math.max(this.shakeTimer, heavyHit ? 0.16 : 0.08);
        this.vfxParticles.burst(enemy.x, 1.2, enemy.z, 0xffd28a, 16, { speed: 4.8, upward: 2.4, life: 0.4 });
        this.vfxParticles.flash(enemy.x, 1.5, enemy.z, 0xffb858, 8, 0.16);
      }
    }

    // Boss Phase 1 -> 0 HP Kneel Transition: does NOT die! Kneels, becomes invulnerable,
    // activates repulsion field, plays phase voice, then waits 5.0s before refilling to 2x HP & Phase 2.
    let phaseTransitioned = false;
    if (enemy.arch.isBoss) {
      if (enemy.phase === 1 && enemy.hp <= 0 && enemy.phaseTransitionState === 'none') {
        phaseTransitioned = true;
        enemy.hp = 0;
        this.empiezaRecarga(enemy, 2);
        enemy.phaseTransitionState = 'kneeling_voice';
        this.hud.toast(`${enemy.arch.name} cae de rodillas... ¡Aléjate del pulso de repulsión!`, 3.2);

        const beginWait = () => {
          if (enemy.dead || enemy.phaseTransitionState !== 'kneeling_voice') return;
          enemy.phaseTransitionState = 'kneeling_wait';
          enemy.phaseTransitionWaitTimer = 5.0;
          enemy.recargaDesde = enemy.hp;
        };

        if (isCustodianKind(enemy.arch.kind)) {
          this.audio.playCustodianPhaseVoice(enemy.arch.kind, 'phase2', beginWait);
        } else {
          beginWait();
        }
      } else if (enemy.phase === 2 && !enemy.invulnerable && enemy.hp <= enemy.maxHp * 0.3) {
        // un golpe enorme no puede saltarse la fase III
        phaseTransitioned = true;
        enemy.hp = Math.max(1, enemy.hp);
        this.empiezaRecarga(enemy, 3);
        enemy.phaseTransitionState = 'kneeling_wait';
        enemy.phaseTransitionWaitTimer = 4.2;
        this.hud.toast(`${enemy.arch.name} reúne sus últimas fuerzas... ¡Aléjate del pulso de repulsión!`, 3.0);
      }

      if (!phaseTransitioned && !enemy.invulnerable && (isCrit || status === 'stagger') && isCustodianKind(enemy.arch.kind)) {
        this.audio.playCustodianVoice(enemy.arch.kind, 'hurt', enemy.phase);
      }
    }

    if (enemy.hp <= 0 && !enemy.invulnerable) {
      this.vfxParticles.ringBurst(enemy.x, 1.0, enemy.z, enemy.arch.isBoss ? 6.2 : 2.6, 0x72e0ee, enemy.arch.isBoss ? 52 : 20);
      this.vfxParticles.flash(enemy.x, 2.0, enemy.z, 0x72e0ee, enemy.arch.isBoss ? 46 : 22, 0.42);
      this.killEnemy(enemy);
    }
  }

  private killEnemy(enemy: LiveEnemy): void {
    enemy.dead = true;
    if (enemy.rig) {
      enemy.agonia = 0;
      enemy.rig.cancelar();
      enemy.rig.caer();
      enemy.salto = undefined;
      enemy.statuses = [];
      enemy.statusParticles?.dispose();
      enemy.statusParticles = undefined;
      for (const m of [enemy.telegraphRing, enemy.parryTellRing, enemy.repulsionRing]) if (m) m.visible = false;
      this.perfectDodgeSlowMo = 0.68;
      this.zoomGolpe = 1;
    } else this.scene.remove(enemy.group);
    if (enemy.arch.isBoss) {
      this.audio.stopCustodianPhaseVoice();
      this.syncArenaNpcsForBossBattle();
    }

    const isMarked = hasStatus(enemy.statuses, 'marked');
    const droppedCoins = rollEnemyCoinDrop(enemy.arch.enemyTier, isMarked);
    this.progress.score += enemy.arch.score;

    const zoneId = this.currentZone?.id ?? this.progress.zone;
    const dropX = Math.max(-16, Math.min(16, enemy.x));
    const dropZ = Math.max(-16, Math.min(16, enemy.z));
    const isNight = this.isNightTime() || ZONE_META[zoneId].isNight;

    // Physical CoinPickup drop on the ground (Sela must walk over them to collect)
    if (droppedCoins > 0) {
      this.spawnCoinDropCluster(dropX, dropZ, droppedCoins);
    }

    // LootTableResource drop rolls for regular/elite enemies (LEGENDARY strictly blocked)
    if (!enemy.arch.isBoss) {
      const table = ENEMY_LOOT_TABLES[enemy.arch.lootTier] ?? ENEMY_LOOT_TABLES.minor;
      const drops = table.generateLoot({ isNight, isMarked });
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        const jitterX = i === 0 ? 0 : (Math.random() - 0.5) * 1.4;
        const jitterZ = i === 0 ? 0 : (Math.random() - 0.5) * 1.4;
        this.spawnWorldLootDrop({
          x: dropX + jitterX,
          z: dropZ + jitterZ,
          itemId: d.itemId,
          quantity: d.quantity,
          colorHex: d.colorHex,
        });
      }
    }

    if (enemy.arch.kind === 'centinela') {
      this.progress.bossesDefeated.centinela = true;
      const drop: PendingBossDrop = {
        id: 'drop_centinela',
        custodian: 'centinela',
        zone: zoneId,
        x: dropX,
        z: dropZ,
        label: 'Recoger · Reliquia del Centinela (Llave de cuarzo y Coraza)',
        colorHex: 0xffb347,
        iconPath: ITEMS.quartz_key.icon,
        itemIds: ['quartz_key'],
        weaponId: 'weapon.sun_edge',
        armorId: 'armor.sentinel_cuirass',
      };
      if (!this.progress.pendingBossDrops.some((d) => d.id === drop.id)) {
        this.progress.pendingBossDrops.push(drop);
        this.spawnBossDropMesh(drop);
      }
      this.progress.journalNotes.push(
        'Centinela de Cuarzo derrotado: La primera vigilia ha cedido. Recoge su reliquia luminosa en el suelo para reclamar la Llave de cuarzo, Filo del Alba y la Coraza del Centinela.'
      );
      this.hud.toast('¡Centinela derrotado! Recoge su reliquia brillante en el suelo', 3.8);
      this.audio.playCustodianVoice('centinela', 'death', enemy.phase);
      this.audio.playBgm('vado', 1600);
    } else if (enemy.arch.kind === 'maren') {
      this.progress.bossesDefeated.maren = true;
      const drop: PendingBossDrop = {
        id: 'drop_maren',
        custodian: 'maren',
        zone: zoneId,
        x: dropX,
        z: dropZ,
        label: 'Recoger · Esquirla del Sello y Manto de Escarcha',
        colorHex: 0x72e8ff,
        iconPath: ITEMS.crystal_shard_main.icon,
        itemIds: ['crystal_shard_main'],
        weaponId: 'weapon.night_verdict',
        armorId: 'armor.frost_mantle',
      };
      if (!this.progress.pendingBossDrops.some((d) => d.id === drop.id)) {
        this.progress.pendingBossDrops.push(drop);
        this.spawnBossDropMesh(drop);
      }
      this.progress.journalNotes.push(
        'Maren, Nodriza de la Sima, derrotada: El frío de la espera se apaga. Recoge el destello en el suelo para obtener la Esquirla del Sello, Veredicto Nocturno y el Manto de Escarcha.'
      );
      this.hud.toast('¡Maren derrotada! Recoge la Esquirla del Sello brillante en el suelo', 3.8);
      this.audio.playCustodianVoice('maren', 'death', enemy.phase);
      this.audio.playBgm('vado', 1600);
    } else if (enemy.arch.kind === 'rey_ciego') {
      this.progress.bossesDefeated.rey_ciego = true;
      const drop: PendingBossDrop = {
        id: 'drop_rey_ciego',
        custodian: 'rey_ciego',
        zone: zoneId,
        x: dropX,
        z: dropZ,
        label: 'Recoger · Corona del Rey Ciego y Regalia del Sello Eterno',
        colorHex: 0xd896ff,
        iconPath: ITEMS.blind_king_crown.icon,
        itemIds: ['blind_king_crown'],
        armorId: 'armor.eternal_regalia',
      };
      if (!this.progress.pendingBossDrops.some((d) => d.id === drop.id)) {
        this.progress.pendingBossDrops.push(drop);
        this.spawnBossDropMesh(drop);
      }
      this.progress.journalNotes.push(
        'El Rey Ciego derrotado: Recoge la Corona del Rey Ciego y la Regalia del Sello Eterno en el suelo para abrir el Altar del Cristal Madre.'
      );
      this.hud.toast('¡El Rey Ciego cae! Recoge su corona y regalia brillantes en el suelo', 4.0);
      this.audio.playCustodianVoice('rey_ciego', 'death', enemy.phase);
      this.audio.playBgm('vado', 1600);
    } else {
      this.hud.toast(`${enemy.arch.name} derrotado`, 1.5);
    }

    this.refreshQuestMarkers();
    void saveProgress(this.snapshotProgress());
  }

  private damagePlayer(
    rawDmg: number,
    applyStatusType?: StatusType,
    srcX?: number,
    srcZ?: number,
    attacker?: LiveEnemy,
    unblockable = false
  ): void {
    if (this.invulnTimer > 0) return;

    const px = this.playerGroup.position.x;
    const pz = this.playerGroup.position.z;

    // 1. Perfect Parry (timed shield activation within 0.28s): 0 damage, stagger attacker, +0.65 ATB!
    // Anti-OP: Unstoppable red attacks CANNOT be parried or blocked by the shield!
    if (this.parryWindowTimer > 0 && !unblockable) {
      this.parryWindowTimer = 0;
      this.invulnTimer = 0.45;
      this.hitstopTimer = 0.065;
      this.shakeTimer = 0.22;
      this.playerFlashTimer = 0.22;
      this.playerFlashColor = 0xfff2a8;
      this.progress.atb = Math.min(3.0, this.progress.atb + 0.65);
      this.audio.sfx('block', { volume: 0.95, rate: 1.25 });
      this.audio.sfx('crit', { volume: 0.85, rate: 1.18 });
      this.triggerHaptic(0.75, 100);
      // Desvio: la hoja sube, el escudo estalla hacia fuera y el tiempo se frena un instante
      const pdx = (srcX ?? px + this.rig.side) - px, pdz = (srcZ ?? pz) - pz, pd = Math.max(0.001, Math.hypot(pdx, pdz)), ladoP = pdx >= 0 ? 1 : -1;
      this.rig.side = ladoP;
      this.rig.play('riposte');
      this.contraTimer = 0.75; // atacar ahora es un contragolpe
      this.escudo.parry();
      this.blockActive = false;
      this.shieldActiveTimer = 0;
      this.shieldCooldownTimer = 1.2; // acertar el parry casi no cuesta escudo
      this.perfectDodgeSlowMo = 0.56;
      this.impactVfx.crescent(px + ladoP * 0.3, 1.1, pz + 0.12, ladoP, 1.7, -0.9, 1.5, 0xffd873);
      this.impactVfx.burst(px + (pdx / pd) * 0.8, 1.15, pz + (pdz / pd) * 0.8 + 0.2, 1.35, 0xffd070);
      this.impactVfx.shatter(px + (pdx / pd) * 0.7, 1.0, pz + (pdz / pd) * 0.7, pdx / pd, pdz / pd, 14, 0xffe9b0);
      this.vfxParticles.burst(px, 1.2, pz, 0xffe9b0, 14, { speed: 6.5, upward: 3.0, life: 0.4 });
      attacker?.rig?.herir(ladoP, 1.4);
      this.spawnWorldFloatingText(px, 1.9, pz, '¡PARRY PERFECTO!', 'parry');
      if (attacker && !attacker.dead) {
        applyStatus(attacker.statuses, 'stagger', 3.0);
        if (isCustodianKind(attacker.arch.kind)) {
          this.audio.playCustodianVoice(attacker.arch.kind, 'hurt', attacker.phase);
        }
        const adx = attacker.x - px;
        const adz = attacker.z - pz;
        const ad = Math.max(0.001, Math.hypot(adx, adz));
        attacker.kbVx += (adx / ad) * 8.5;
        attacker.kbVz += (adz / ad) * 8.5;
      }
      this.hud.toast('¡Parry Perfecto! +0.65 ATB · Guardia quebrada', 1.8);
      return;
    }

    // 2. Escudo de Cuarzo Skill (8s max + cooldown + poise drain; cannot block red/unblockable attacks!)
    const stats = this.getStats();
    let dmg = Math.max(4, Math.round(rawDmg - stats.def * 0.65));
    if (this.blockActive && !unblockable) {
      const poiseDrain = attacker?.arch.isBoss || rawDmg >= 22 ? 34 : 20;
      this.shieldPoise = Math.max(0, this.shieldPoise - poiseDrain);
      dmg = Math.max(2, Math.round(dmg * 0.3));
      this.invulnTimer = 0.4;
      this.shakeTimer = 0.14;
      this.playerFlashTimer = 0.16;
      this.playerFlashColor = 0x72e0ee;
      this.audio.sfx('block', { volume: 0.88, rate: 0.95 });
      this.triggerHaptic(0.5, 70);
      this.escudo.golpe(this.shieldPoise);
      this.rig.play('encaja');
      this.impactVfx.dust(px, pz, srcX !== undefined && srcX > px ? -1 : 1, 3);
      this.vfxParticles.burst(px + Math.sign((srcX ?? px) - px) * 0.7, 1.1, pz, 0x9ef4ff, 12, { speed: 5, upward: 2.2, life: 0.32 });
      if (srcX !== undefined && srcZ !== undefined) {
        const dx = px - srcX;
        const dz = pz - srcZ;
        const d = Math.max(0.001, Math.hypot(dx, dz));
        this.playerKbVx += (dx / d) * 4.5;
        this.playerKbVz += (dz / d) * 4.5;
      }
      this.progress.hp = Math.max(1, this.progress.hp - dmg);
      if (this.shieldPoise <= 0) {
        // Shield Guard Break! Ends shield early, triggers full cooldown, applies brief stagger
        this.deactivateShield(true);
        this.escudo.romper();
        this.impactVfx.shatter(px, 1.0, pz, this.rig.side, 0, 20, 0x9ef4ff);
        applyStatus(this.playerStatuses, 'stagger', 1.25);
        this.playerRecoilTimer = 0.45;
        this.audio.playSwordSfx('blam', { volume: 0.9, rate: 0.78 });
        this.spawnWorldFloatingText(px, 1.9, pz, '¡ESCUDO QUEBRADO!', 'guard-break');
        this.hud.toast('¡Escudo quebrado por postura agotada! (10 s enfriamiento)', 2.0);
      } else {
        this.spawnWorldFloatingText(px, 1.75, pz, `BLOQUEO -${dmg}`, 'block');
      }
      return;
    }

    if (this.blockActive && unblockable) {
      this.deactivateShield(true);
      this.escudo.romper();
      this.spawnWorldFloatingText(px, 2.0, pz, '¡ATAQUE IMPARABLE!', 'guard-break');
      this.hud.toast('¡Ataque rojo imparable! El Escudo no lo detiene', 1.9);
    }

    // 3. Direct Hit on Sela: resets active combo, knockback, pain vocal, blood particles, floating red number!
    this.hitComboCount = 0;
    this.hitComboTimer = 0;
    this.progress.hp = Math.max(0, this.progress.hp - dmg);
    this.invulnTimer = 0.65;
    this.shakeTimer = 0.22;
    this.playerFlashTimer = 0.2;
    this.playerFlashColor = 0xff3b42;
    this.rig.play('hurt');
    this.impactVfx.burst(px, 1.0, pz + 0.3, 2.0, 0xff7a3a);
    this.audio.sfx('hit', { rate: 0.72, volume: 0.68 });
    this.audio.playSelaHurt();
    this.triggerHaptic(0.8, 120);
    this.spawnWorldFloatingText(px, 1.75, pz, `-${dmg}`, 'player-hit');

    let kbDirX = -this.playerFacing.x;
    let kbDirZ = -this.playerFacing.y;
    if (srcX !== undefined && srcZ !== undefined) {
      const dx = px - srcX;
      const dz = pz - srcZ;
      const d = Math.max(0.001, Math.hypot(dx, dz));
      kbDirX = dx / d;
      kbDirZ = dz / d;
    }
    this.playerKbVx += kbDirX * 8.2;
    this.playerKbVz += kbDirZ * 8.2;

    this.vfxParticles.bloodBurst(px, 1.1, pz, kbDirX, kbDirZ, 18, 1.05);
    this.vfxParticles.burst(px, 1.1, pz, 0xff5a5a, 12, { speed: 4.2, upward: 2.2, life: 0.35 });
    this.vfxParticles.flash(px, 1.5, pz, 0xff4655, 28, 0.2);

    if (applyStatusType && applyStatusType !== 'haste') {
      applyStatus(this.playerStatuses, applyStatusType, applyStatusType === 'stagger' ? 2.0 : 5.0);
    }

    if (this.progress.hp <= 0) {
      // Auto-trigger Ascua de resurrección if owned!
      if ((this.progress.inventory.resurrection_ember ?? 0) > 0) {
        this.progress.inventory.resurrection_ember -= 1;
        this.progress.hp = Math.round(this.progress.maxHp * 0.3);
        this.invulnTimer = 1.6;
        this.audio.sfx('heal');
        this.hud.toast('Ascua de resurrección activada (30 % PV)', 2.6);
      } else {
        this.screen = 'gameover';
        this.updateTouchControls();
        this.hud.showGameOver(true, () => {
          this.progress.hp = this.progress.maxHp;
          this.progress.atb = 1.5;
          this.playerStatuses = [];
          this.screen = 'playing';
          this.updateTouchControls();
          this.loadZone('vado_ceniza', 0, 5.5);
        });
      }
    }
  }

  private triggerInteract(): void {
    if (this.screen !== 'playing' || !this.nearestInteractAction) return;
    this.audio.sfx('ui');
    this.nearestInteractAction();
  }

  private openDialogue(nodeId: string): void {
    this.activeDialogueId = nodeId;
    this.screen = 'dialogue';
    this.updateTouchControls();
    this.hud.showDialogue(nodeId, this.progress);
  }

  private closeDialogue(playCancelSfx = false): void {
    if (playCancelSfx) this.audio.uiSfx('cancel');
    this.activeDialogueId = null;
    this.hud.showDialogue(null, this.progress);
    this.screen = 'playing';
    this.updateTouchControls();
  }

  private handleDialogueChoice(choiceIndex: number): void {
    if (!this.activeDialogueId) return;
    const node = DIALOGUES[this.activeDialogueId];
    const choice = node?.choices[choiceIndex];
    if (!choice) return;
    this.audio.uiSfx('confirm');

    if (choice.action === 'summon_first_custodian') {
      this.closeDialogue();
      this.summonFirstCustodianAtAltar();
      return;
    }

    if (choice.action === 'open_well') {
      this.progress.wellOpened = true;
      this.progress.score += 150;
      this.progress.journalNotes.push(
        'Pozo de Vado Ceniza abierto: La astilla de tu palma respondió a la veta. El camino hacia los Prados del norte queda marcado.'
      );
      this.closeDialogue();
      this.hud.toast('El sello del pozo ha cedido', 2.4);
      this.loadZone('vado_ceniza', this.playerGroup.position.x, this.playerGroup.position.z);
      return;
    }

    if (choice.action === 'open_shop_vado') {
      this.closeDialogue();
      this.openShop('shop_vado');
      return;
    }

    if (choice.action === 'open_shop_alto') {
      this.closeDialogue();
      this.openShop('shop_alto_sello');
      return;
    }

    if (choice.action === 'toll_pay') {
      if (playerEconomy.removeCoins(150)) {
        this.progress.millToll = 'paid';
        this.progress.inventory.seal_pass = 1;
        this.progress.score += 250;
        this.progress.journalNotes.push(
          'Peaje del Molino pagado (150 monedas): Recibiste el Salvoconducto del Sello y tu nombre consta ahora en el Libro del Sello.'
        );
        this.hud.toast('Peaje pagado · Salvoconducto del Sello obtenido', 2.8);
        this.closeDialogue();
        this.loadZone('sendero_molino', this.playerGroup.position.x, this.playerGroup.position.z);
        this.hud.enqueueAcquisitionPopup(buildItemAcquisitionPayload('seal_pass'));
        return;
      }
    }

    if (choice.action === 'toll_refuse') {
      this.progress.millToll = 'refused';
      this.progress.score += 250;
      this.progress.journalNotes.push(
        'Peaje del Molino rechazado: Te negaste a pagar a la Iglesia. Quedas fuera del Libro del Sello.'
      );
      this.hud.toast('Peaje rechazado · Quedas fuera del Libro del Sello', 2.8);
      this.closeDialogue();
      this.loadZone('sendero_molino', this.playerGroup.position.x, this.playerGroup.position.z);
      return;
    }

    if (choice.action === 'trigger_ending') {
      this.closeDialogue();
      const ending: EndingId =
        this.progress.millToll === 'paid'
          ? 'ending_shatter'
          : this.progress.millToll === 'refused'
          ? 'ending_seal'
          : 'ending_ash';
      this.progress.endingReached = ending;
      this.progress.score += 1000;
      this.screen = 'ending';
      this.updateTouchControls();
      this.audio.sfx('boss_phase');
      this.audio.playBgm('title', 1400);
      this.audio.playEndingVoice(ending);
      this.hud.showEnding(ending, this.progress.score);
      void saveProgress(this.snapshotProgress());
      return;
    }

    if (choice.nextNode) {
      this.openDialogue(choice.nextNode);
    } else {
      this.closeDialogue();
    }
  }

  private summonFirstCustodianAtAltar(): void {
    if (this.enemies.some((e) => e.arch.kind === 'centinela' && !e.dead)) return;
    this.spawnEnemy('boss_centinela_vado', 'centinela', 0, -7.2);
    this.syncArenaNpcsForBossBattle();
    const spawned = this.enemies[this.enemies.length - 1];
    if (spawned) spawned.awakenedVoiced = true;
    this.audio.playBossPhaseBgm(1);
    this.audio.sfx('boss_phase');
    this.audio.playCustodianVoice('centinela', 'awake', 1);
    this.shakeTimer = 0.42;
    this.vfxParticles.ringBurst(0, 0.7, -7.2, 6.2, 0xff9b38, 44);
    this.vfxParticles.burst(0, 1.5, -7.2, 0x72e0ee, 32, { speed: 5.5, upward: 4.2, life: 0.7 });
    this.vfxParticles.flash(0, 2.5, -7.2, 0xff9b38, 42, 0.55);
    this.triggerHaptic(0.85, 160);
    this.hud.toast('¡El Primer Custodio despierta en el Altar de Vado Ceniza!', 3.2);
  }

  private openMenu(tab?: MenuTabId, fromTitle = false): void {
    if (fromTitle) {
      this.menuOpenedFromTitle = true;
      this.hud.showTitle(false, false);
    } else if (this.screen !== 'playing' && this.screen !== 'menu') {
      return;
    }
    this.screen = 'menu';
    this.updateTouchControls();
    const inBattle = this.enemies.some((e) => !e.dead);
    this.hud.showMenu(true, this.progress, inBattle, tab, this.hasActiveBoss());
  }

  private closeMenu(playCancelSfx = true): void {
    if (playCancelSfx) this.audio.uiSfx('cancel');
    this.hud.showMenu(false, this.progress, false);
    if (this.menuOpenedFromTitle) {
      this.menuOpenedFromTitle = false;
      this.screen = 'title';
      this.hud.showTitle(true);
    } else {
      this.screen = 'playing';
    }
    this.updateTouchControls();
  }

  private openShop(shopId: 'shop_vado' | 'shop_alto_sello'): void {
    this.activeShopId = shopId;
    this.screen = 'shop';
    this.updateTouchControls();
    this.hud.showShop(shopId, this.progress);
  }

  private closeShop(playCancelSfx = true): void {
    if (playCancelSfx) this.audio.uiSfx('cancel');
    this.activeShopId = null;
    this.hud.showShop(null, this.progress);
    this.screen = 'playing';
    this.updateTouchControls();
  }

  private applyConsumableEffect(itemId: string): boolean {
    const qty = this.progress.inventory[itemId] ?? 0;
    if (qty <= 0) return false;
    const px = this.playerGroup.position.x;
    const pz = this.playerGroup.position.z;
    if (itemId === 'potion_minor') {
      this.progress.hp = Math.min(this.progress.maxHp, this.progress.hp + 40);
      this.audio.sfx('heal');
      this.vfxParticles.burst(px, 1.0, pz, 0x52e8a4, 14, { forma: 'cruz', speed: 2.6, upward: 2.2, life: 0.42 });
    } else if (itemId === 'potion_major') {
      this.progress.hp = Math.min(this.progress.maxHp, this.progress.hp + 120);
      this.audio.sfx('heal');
      this.vfxParticles.burst(px, 1.0, pz, 0x72f8c4, 20, { forma: 'cruz', speed: 3.2, upward: 2.5, life: 0.5 });
    } else if (itemId === 'antidote') {
      this.playerStatuses = this.playerStatuses.filter((s) => s.type !== 'burn' && s.type !== 'chill' && s.type !== 'frozen');
      this.audio.sfx('heal');
      this.vfxParticles.burst(px, 1.0, pz, 0x8ce6f5, 14, { speed: 2.8, upward: 2.2, life: 0.4 });
    } else if (itemId === 'crystal_splinter') {
      this.progress.atb = Math.min(this.maxAtb, this.progress.atb + 1.0);
      this.playerStatuses = this.playerStatuses.filter((s) => s.type !== 'marked');
      this.audio.sfx('crit');
      this.vfxParticles.burst(px, 1.1, pz, 0x9ef4ff, 18, { speed: 3.5, upward: 2.4, life: 0.44 });
    } else if (itemId === 'resurrection_ember') {
      this.progress.hp = Math.min(this.progress.maxHp, this.progress.hp + 65);
      this.progress.atb = Math.min(this.maxAtb, this.progress.atb + 1.0);
      this.audio.sfx('heal');
      this.vfxParticles.burst(px, 1.1, pz, 0xffc66e, 22, { speed: 3.4, upward: 2.8, life: 0.5 });
    } else {
      return false;
    }
    this.progress.inventory[itemId] = qty - 1;
    return true;
  }

  private useInventoryItem(itemId: string): void {
    if (!this.applyConsumableEffect(itemId)) return;
    this.openMenu();
  }

  private useQuickItemSlot(slotIndex: number): void {
    if (this.screen !== 'playing' || this.hud.isAcquisitionPopupOpen()) return;
    const quickIds = this.progress.quickItems;
    const itemId = quickIds?.[slotIndex];
    if (!itemId) return;
    const def = ITEMS[itemId];
    const qty = this.progress.inventory[itemId] ?? 0;
    if (!def || qty <= 0) {
      this.audio.uiSfx('cancel');
      this.hud.toast(`Sin existencias de ${def?.name ?? 'objeto rápido'}.`, 1.8);
      return;
    }
    if (this.applyConsumableEffect(itemId)) {
      this.hud.flashBattleCommand(`item${slotIndex}` as 'item0' | 'item1' | 'item2' | 'item3');
      this.hud.toast(`Usado: ${def.name} (×${this.progress.inventory[itemId] ?? 0})`, 1.8);
    }
  }

  private assignQuickItem(itemId: string, slotIndex: number): void {
    if (slotIndex < 0 || slotIndex > 3) return;
    if (!Array.isArray(this.progress.quickItems) || this.progress.quickItems.length !== 4) {
      this.progress.quickItems = ['potion_minor', 'antidote', 'crystal_splinter', 'resurrection_ember'];
    }
    const existingIdx = this.progress.quickItems.indexOf(itemId);
    if (existingIdx >= 0) {
      this.progress.quickItems[existingIdx] = this.progress.quickItems[slotIndex];
    }
    this.progress.quickItems[slotIndex] = itemId;
    this.audio.sfx('ui');
    this.openMenu();
  }

  private equipWeapon(wid: WeaponId): void {
    if (!this.progress.unlockedWeapons.includes(wid)) return;
    this.progress.equippedWeapon = wid;
    this.applyEquippedArmorSprite();
    playerEconomy.notifyEquipmentChanged('weapon', wid);
    this.audio.sfx('ui');
    this.openMenu();
  }

  private equipGear(gid: ArmorId | AccessoryId): void {
    const def = EQUIPMENT[gid];
    if (!def) return;
    if (def.slot === 'armor') {
      const oldBonus = EQUIPMENT[this.progress.equippedArmor]?.hpBonus ?? 0;
      this.progress.equippedArmor = gid as ArmorId;
      this.progress.maxHp = Math.max(100, this.progress.maxHp - oldBonus + def.hpBonus);
      this.progress.hp = Math.min(this.progress.maxHp, this.progress.hp + def.hpBonus);
      this.applyEquippedArmorSprite();
      playerEconomy.notifyEquipmentChanged('armor', gid);
    } else {
      this.progress.equippedAccessory = gid as AccessoryId;
      playerEconomy.notifyEquipmentChanged('accessory', gid);
    }
    this.audio.sfx('ui');
    this.openMenu();
  }

  private assignSpell(sid: SpellId, slotIndex: number): void {
    const existingIdx = this.progress.equippedSpells.indexOf(sid);
    if (existingIdx >= 0) {
      this.progress.equippedSpells[existingIdx] = this.progress.equippedSpells[slotIndex];
    }
    this.progress.equippedSpells[slotIndex] = sid;
    this.audio.sfx('ui');
    this.openMenu();
  }

  private buyFromShop(
    shopId: 'shop_vado' | 'shop_alto_sello',
    itemId: string,
    kind: 'item' | 'equip' | 'weapon'
  ): void {
    const discount =
      shopId === 'shop_alto_sello' && this.progress.millToll === 'paid'
        ? 0.85
        : shopId === 'shop_alto_sello' && this.progress.millToll === 'refused'
        ? 1.2
        : 1.0;
    let popupToShow: AcquisitionPopupPayload | null = null;
    if (kind === 'weapon') {
      const w = WEAPONS[itemId as WeaponId];
      const price = getBuyPrice(w?.price ?? 90, discount);
      if (!w || this.progress.unlockedWeapons.includes(w.id) || !playerEconomy.removeCoins(price)) return;
      this.progress.unlockedWeapons.push(w.id);
      this.hud.toast(`Filo adquirido: ${w.name}`, 2.0);
      popupToShow = buildWeaponAcquisitionPayload(w.id);
    } else if (kind === 'equip') {
      const eq = EQUIPMENT[itemId as ArmorId | AccessoryId];
      const price = getBuyPrice(eq.price, discount);
      if (!eq || this.progress.ownedEquipment.includes(eq.id) || !playerEconomy.removeCoins(price)) return;
      this.progress.ownedEquipment.push(eq.id);
      popupToShow = buildEquipmentAcquisitionPayload(eq.id);
    } else {
      const def = ITEMS[itemId];
      const price = getBuyPrice(def.price, discount);
      if (!def || !playerEconomy.removeCoins(price)) return;
      this.progress.inventory[itemId] = (this.progress.inventory[itemId] ?? 0) + 1;
      if (def.category === 'key') {
        popupToShow = buildItemAcquisitionPayload(def.id);
      }
    }
    this.audio.uiSfx('confirm');
    this.hud.showShop(shopId, this.progress);
    if (popupToShow) {
      this.hud.enqueueAcquisitionPopup(popupToShow);
    }
    void saveProgress(this.snapshotProgress());
  }

  private sellInShop(itemId: string, kind: 'item' | 'equip' = 'item'): void {
    if (kind === 'equip') {
      const eqId = itemId as ArmorId | AccessoryId;
      if (
        eqId === 'acc.none' ||
        eqId === this.progress.equippedArmor ||
        eqId === this.progress.equippedAccessory
      ) {
        return;
      }
      const idx = this.progress.ownedEquipment.indexOf(eqId);
      const eq = EQUIPMENT[eqId];
      if (idx < 0 || !eq) return;
      const gain = getEquipmentSellPrice(eq);
      if (gain <= 0) return;
      this.progress.ownedEquipment.splice(idx, 1);
      playerEconomy.addCoins(gain);
      this.audio.sfx('ui');
      if (this.activeShopId) this.hud.showShop(this.activeShopId, this.progress);
      void saveProgress(this.snapshotProgress());
      return;
    }

    const def = ITEMS[itemId];
    const qty = this.progress.inventory[itemId] ?? 0;
    if (!def || def.unsellable || qty <= 0) return;
    const gain = getItemSellPrice(def);
    if (gain <= 0) return;
    this.progress.inventory[itemId] = qty - 1;
    playerEconomy.addCoins(gain);
    this.audio.sfx('ui');
    if (this.activeShopId) this.hud.showShop(this.activeShopId, this.progress);
    void saveProgress(this.snapshotProgress());
  }

  private craftRecipe(recipeId: string): boolean {
    const rec = CRAFT_RECIPES.find((r) => r.id === recipeId);
    if (!rec) return false;
    const check = canCraftRecipe(
      rec,
      this.progress.coins,
      this.progress.inventory,
      this.progress.unlockedWeapons,
      this.progress.ownedEquipment
    );
    if (!check.ok) {
      this.audio.uiSfx('cancel');
      this.hud.toast(check.reason ?? 'No se puede forjar esta receta.', 1.8);
      return false;
    }

    if (!playerEconomy.removeCoins(rec.coinCost)) return false;
    for (const [matId, needed] of Object.entries(rec.requiredMaterials)) {
      this.progress.inventory[matId] = Math.max(0, (this.progress.inventory[matId] ?? 0) - needed);
    }

    let popupToShow: AcquisitionPopupPayload | null = null;
    if (rec.resultKind === 'weapon') {
      const wid = rec.resultId as WeaponId;
      if (!this.progress.unlockedWeapons.includes(wid)) {
        this.progress.unlockedWeapons.push(wid);
        popupToShow = buildWeaponAcquisitionPayload(wid);
      }
    } else if (rec.resultKind === 'equip') {
      const eqId = rec.resultId as ArmorId | AccessoryId;
      if (!this.progress.ownedEquipment.includes(eqId)) {
        this.progress.ownedEquipment.push(eqId);
        popupToShow = buildEquipmentAcquisitionPayload(eqId);
      }
    } else {
      const qty = Math.max(1, rec.resultQty ?? 1);
      this.progress.inventory[rec.resultId] = (this.progress.inventory[rec.resultId] ?? 0) + qty;
    }

    this.audio.uiSfx('confirm');
    this.hud.toast(`Forja completada: ${rec.name}`, 2.2);
    if (this.screen === 'shop' && this.activeShopId) {
      this.hud.showShop(this.activeShopId, this.progress);
    } else if (this.screen === 'menu') {
      this.openMenu('craft');
    }
    if (popupToShow) {
      this.hud.enqueueAcquisitionPopup(popupToShow);
    }
    void saveProgress(this.snapshotProgress());
    return true;
  }

  private stepSimulation(rawDt: number): void {
    if (this.paused) return;
    this.hud.tickToast(rawDt);
    this.hud.tickDialogue(rawDt);
    this.hud.tickMenuVisuals(rawDt);
    if (this.screen === 'ending') {
      this.hud.tickEnding(rawDt);
    }
    this.tickKeyboardMenuRepeat(rawDt);
    this.vfxParticles.update(rawDt);

    // Poll PlayStation controller on ALL screens (Title, Menu, Shop, Dialogue, Ending, Playing)
    const { gx, gz } = this.pollGamepad(rawDt);

    // Subtle idle animations, floating quest markers, warm lantern fire flicker, and ambient embers even on title/menu!
    const t = performance.now() * 0.001;
    for (const qm of this.questMarkers) {
      qm.group.position.y = qm.baseY + Math.sin(t * (qm.prioritized ? 3.8 : 2.4) + qm.phase) * (qm.prioritized ? 0.22 : 0.12);
      qm.group.rotation.y += rawDt * (qm.prioritized ? 2.6 : 1.4);
    }

    // Fade out dash afterimages
    for (let i = this.dashAfterimages.length - 1; i >= 0; i--) {
      const ghost = this.dashAfterimages[i];
      ghost.life -= rawDt;
      if (ghost.life <= 0) {
        this.vfxGroup.remove(ghost.mesh);
        (ghost.mesh.material as THREE.MeshBasicMaterial).map?.dispose();
        (ghost.mesh.material as THREE.MeshBasicMaterial).dispose();
        ghost.mesh.geometry.dispose();
        this.dashAfterimages.splice(i, 1);
      } else {
        (ghost.mesh.material as THREE.MeshBasicMaterial).opacity = (ghost.life / ghost.maxLife) * 0.58;
      }
    }

    if (this.currentZone) {
      for (const a of this.currentZone.animatedObjects) {
        a.mesh.position.y = a.baseY + Math.sin(t * 2.2 + a.phase) * 0.14;
        if (a.spin) a.mesh.rotation.y += rawDt * a.spin;
      }
      for (let i = 0; i < this.pooledLights.length; i++) {
        const base = this.baseLightIntensities[i] ?? 0;
        if (base > 0) {
          const lp = this.currentZone.lanternPositions[i];
          if (lp?.pulse) {
            const pSpd = lp.pulseSpeed ?? 2.4;
            this.pooledLights[i].intensity =
              base * this.lanternNightMult * (0.68 + 0.36 * Math.sin(t * pSpd + i * 1.7));
          } else {
            this.pooledLights[i].intensity =
              base * this.lanternNightMult * (0.9 + 0.12 * Math.sin(t * 7.4 + i * 2.1));
          }
        }
      }
      if (this.currentZone.quartzDust) {
        const dust = this.currentZone.quartzDust;
        const posAttr = dust.points.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const n = dust.baseY.length;
        for (let i = 0; i < n; i++) {
          const ph = dust.phases[i];
          const sp = dust.speeds[i];
          arr[i * 3 + 1] = dust.baseY[i] + Math.sin(t * sp + ph) * 0.65;
          arr[i * 3] += Math.cos(t * 0.45 + ph) * rawDt * 0.18;
          arr[i * 3 + 2] += Math.sin(t * 0.38 + ph) * rawDt * 0.18;
        }
        posAttr.needsUpdate = true;
      }
      const activeBoss = this.getActiveBoss();
      this.vfxParticles.emitAmbient(
        rawDt,
        this.currentZone.lanternPositions,
        this.playerGroup.position,
        activeBoss ? { x: activeBoss.x, z: activeBoss.z, phase: activeBoss.phase } : null
      );
    }

    // Keep camera smoothly updated to user's cameraDistance setting even while in menus/dialogue/popups!
    const camDist = 11.8 * (this.cameraDistancePercent / 100);
    if (this.screen !== 'playing' || this.hud.isAcquisitionPopupOpen()) {
      const cpx = this.playerGroup.position.x;
      const cpz = this.playerGroup.position.z;
      this.camera.position.x += (cpx - this.camera.position.x) * Math.min(1, rawDt * 6);
      this.camera.position.y += (0.85 + camDist - this.camera.position.y) * Math.min(1, rawDt * 6);
      this.camera.position.z += (cpz + camDist - this.camera.position.z) * Math.min(1, rawDt * 6);
      this.camera.lookAt(cpx, 0.85, cpz);
      this.alignAllBillboardsToCamera();
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.impactVfx.update(rawDt * 0.3);
      return;
    }

    // Smooth Perfect Dodge temporal slow-down with gradual quadratic ease-out recovery
    let slowMoScale = 1.0;
    if (this.perfectDodgeSlowMo > 0) {
      const elapsed = 0.68 - this.perfectDodgeSlowMo;
      if (elapsed < 0.26) {
        slowMoScale = 0.24;
      } else {
        const t = Math.min(1, (elapsed - 0.26) / 0.42);
        slowMoScale = 0.24 + 0.76 * (1 - (1 - t) * (1 - t));
      }
      this.perfectDodgeSlowMo = Math.max(0, this.perfectDodgeSlowMo - rawDt);
    }
    const dt = rawDt * slowMoScale;
    if (this.frostDiscountTimer > 0) {
      this.frostDiscountTimer = Math.max(0, this.frostDiscountTimer - rawDt);
      if (this.frostDiscountTimer <= 0) this.imbuedAttackReady = false;
    }
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    this.updateArma(dt, rawDt);
    this.impactVfx.update(dt);
    sceneryUniforms.uTime.value += dt;
    sceneryUniforms.uPlayer.value.copy(this.playerGroup.position);
    const wet = this.weather === 'lluvia' ? 1 : 0;
    sceneryUniforms.uWet.value += (wet - sceneryUniforms.uWet.value) * Math.min(1, dt * (wet ? 0.35 : 0.12));
    if (this.attackBuffer > 0) {
      this.attackBuffer -= rawDt;
      if (this.attackCooldown <= 0) this.golpea(this.pulso);
    }
    if (this.dodgeCooldown > 0) this.dodgeCooldown -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.playerRecoilTimer > 0) this.playerRecoilTimer = Math.max(0, this.playerRecoilTimer - dt);
    if (this.parryWindowTimer > 0) this.parryWindowTimer = Math.max(0, this.parryWindowTimer - dt);
    if (this.blockPulseTimer > 0) this.blockPulseTimer = Math.max(0, this.blockPulseTimer - dt);

    // Explicit Escudo de Cuarzo skill duration (8 s max) and 10 s cooldown
    if (this.blockActive) {
      this.shieldActiveTimer = Math.max(0, this.shieldActiveTimer - rawDt);
      if (this.shieldActiveTimer <= 0) {
        this.deactivateShield(true);
        this.hud.toast('Escudo de Cuarzo expirado (10 s enfriamiento)', 1.4);
      }
    } else if (this.shieldCooldownTimer > 0) {
      this.shieldCooldownTimer = Math.max(0, this.shieldCooldownTimer - rawDt);
      if (this.shieldCooldownTimer <= 0) {
        this.shieldPoise = 100;
      }
    }
    this.hud.updateShieldSkillHud(
      this.shieldActiveTimer,
      this.shieldMaxDuration,
      this.shieldCooldownTimer,
      this.shieldMaxCooldown,
      this.shieldPoise
    );

    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.cadena = '';
    }

    // Left-edge active combo counter decay & damage bonus HUD
    if (this.hitComboTimer > 0) {
      this.hitComboTimer = Math.max(0, this.hitComboTimer - rawDt);
      if (this.hitComboTimer <= 0) {
        this.hitComboCount = 0;
      }
    }
    const activeComboBonus = this.hitComboCount >= 2 ? Math.min(40, this.hitComboCount * 4) : 0;
    this.hud.updateComboHud(
      this.hitComboCount,
      this.hitComboTimer / this.hitComboMaxTime,
      activeComboBonus
    );

    // Ice Wall DEF buff decay
    if (this.iceWallDefTimer > 0) {
      this.iceWallDefTimer = Math.max(0, this.iceWallDefTimer - dt);
    }

    // ATB regeneration + simultaneous audio chime & haptic pulse on full segment!
    const hasteMult = hasStatus(this.playerStatuses, 'haste') ? 1.35 : 1.0;
    const prevSeg = Math.floor(this.progress.atb);
    this.progress.atb = Math.min(this.maxAtb, this.progress.atb + dt * 0.24 * hasteMult);
    const curSeg = Math.floor(this.progress.atb);
    if (curSeg > prevSeg && curSeg > this.lastAtbSegment) {
      this.audio.sfx('atb_full', { volume: 0.78, rate: 0.96 + curSeg * 0.06 });
      this.triggerHaptic(0.36, 55);
      this.hud.pulseAtbSegment(Math.min(2, curSeg - 1));
    }
    this.lastAtbSegment = curSeg;

    // Sela hit-flash & guard shield ring visuals
    const selaMat = this.selaMesh.material as THREE.MeshStandardMaterial;
    if (this.playerFlashTimer > 0) {
      this.playerFlashTimer = Math.max(0, this.playerFlashTimer - rawDt);
      selaMat.emissive.setHex(this.playerFlashColor);
      selaMat.emissiveIntensity = 1.65;
    } else if (this.parryWindowTimer > 0) {
      selaMat.emissive.setHex(0xfff2a8);
      selaMat.emissiveIntensity = 0.65;
    } else if (this.blockActive) {
      selaMat.emissive.setHex(0x72e0ee);
      selaMat.emissiveIntensity = 0.35;
    } else {
      selaMat.emissive.setHex(0x000000);
      selaMat.emissiveIntensity = 0;
    }

    // Escudo: mira al enemigo mas cercano; si no hay, hacia donde mira Sela
    let gdx = this.playerFacing.x, gdz = this.playerFacing.y, cerca = 9;
    for (const e of this.enemies) {
      const ex = e.x - this.playerGroup.position.x, ez = e.z - this.playerGroup.position.z, d = Math.hypot(ex, ez);
      if (!e.dead && d < cerca) {
        cerca = d;
        gdx = ex;
        gdz = ez;
      }
    }
    this.escudo.update(dt, gdx, gdz);
    this.rig.guardia = this.blockActive;
    if (this.blockActive && !this.rig.busy && Math.abs(gdx) > 0.15) this.rig.side = gdx > 0 ? 1 : -1;

    // Charge attack visual ring
    if (this.attackHeld) {
      this.chargeTime += dt;
      const ratio = Math.min(1, this.chargeTime / 0.45);
      (this.chargeRing.material as THREE.MeshBasicMaterial).opacity = ratio * 0.85;
      this.chargeRing.scale.setScalar(0.8 + ratio * 0.5);
    } else {
      (this.chargeRing.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // Movement (Keyboard + Gamepad)
    let mx = 0;
    let mz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    mx += gx;
    mz += gz;

    const stats = this.getStats();
    let speed = stats.spd * hasteMult;
    if (this.blockActive) speed *= 0.42;
    if (hasStatus(this.playerStatuses, 'chill')) speed *= 0.7;
    if (hasStatus(this.playerStatuses, 'frozen')) speed = 0;
    const acting = this.rig.busy;
    if (acting && acting !== 'dash') speed *= acting === 'heavy' || acting === 'martillo' || acting === 'clavar' || acting === 'arte' ? 0.12 : 0.42;

    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      mx = this.dodgeDir.x;
      mz = this.dodgeDir.y;
      speed = 18.8; // Longer, punchier dash speed!
      this.dashTrailAccum += dt;
      if (this.dashTrailAccum >= 0.055) {
        this.dashTrailAccum = 0;
        this.spawnDashAfterimage();
        this.vfxParticles.burst(
          this.playerGroup.position.x,
          0.75,
          this.playerGroup.position.z,
          0x9ef4ff,
          4,
          { speed: 2.2, upward: 0.6, gravity: 1.0, life: 0.24, spread: 0.25 }
        );
      }
    }

    const len = Math.hypot(mx, mz);
    let nx = this.playerGroup.position.x;
    let nz = this.playerGroup.position.z;

    if (len > 0.05 && speed > 0) {
      mx /= len;
      mz /= len;
      this.playerFacing.set(mx, mz);
      this.updateDirectionRow(mx, mz);
      if (!acting) this.rig.face(mx, mz);
      if (this.dodgeTimer > 0) this.velSela.set(mx * speed, mz * speed);
      else {
        // frenazo al invertir la marcha: polvo y derrape
        if (this.velSela.x * mx + this.velSela.y * mz < -2.5) this.impactVfx.dust(nx, nz, Math.sign(this.velSela.x) || 1, 3);
        this.velSela.lerp(this.tmpVel.set(mx * speed, mz * speed), 1 - Math.exp(-15 * dt));
      }
    } else this.velSela.multiplyScalar(Math.exp(-20 * dt));
    if (this.velSela.lengthSq() < 0.02) this.velSela.set(0, 0);
    nx += this.velSela.x * dt;
    nz += this.velSela.y * dt;
    this.playerMoved = len > 0.05 || this.velSela.lengthSq() > 1.2 ? this.velSela.length() * dt : 0;
    {
      // cuerpo hacia donde va: se ladea en lateral y gira el plano en diagonal
      const vx = this.velSela.x / 6, vz = this.velSela.y / 6, diag = Math.min(1, Math.abs(vx * vz) * 3), k = 1 - Math.exp(-11 * dt), act = acting ? 0.35 : 1;
      this.ladeo.x += ((-vx * 0.085 - Math.sign(vx) * diag * 0.05) * act - this.ladeo.x) * k;
      this.ladeo.y += (Math.sign(vx) * Math.sign(vz) * diag * 0.42 * act - this.ladeo.y) * k;
    }
    if (this.rig.update(dt, this.playerMoved, speed < 3) && this.dodgeTimer <= 0) {
      this.audio.sfx('step', { volume: 0.28 });
      if (speed >= 3) this.impactVfx.dust(this.playerGroup.position.x, this.playerGroup.position.z, -this.rig.side * 0.4, 1);
    }

    // Apply player knockback impulse with smooth exponential damping
    if (Math.abs(this.playerKbVx) > 0.05 || Math.abs(this.playerKbVz) > 0.05) {
      nx += this.playerKbVx * dt;
      nz += this.playerKbVz * dt;
      const damp = Math.exp(-9.5 * dt);
      this.playerKbVx *= damp;
      this.playerKbVz *= damp;
    } else {
      this.playerKbVx = 0;
      this.playerKbVz = 0;
    }

    if (this.currentZone) {
      const b = this.currentZone.bounds;
      nx = Math.max(b.minX, Math.min(b.maxX, nx));
      nz = Math.max(b.minZ, Math.min(b.maxZ, nz));
      for (const c of this.currentZone.colliders) {
        const dx = nx - c.x;
        const dz = nz - c.z;
        const d = Math.hypot(dx, dz);
        const minD = c.r + 0.45;
        if (d < minD && d > 0.001) {
          nx = c.x + (dx / d) * minD;
          nz = c.z + (dz / d) * minD;
        }
      }
    }
    this.playerGroup.position.x = nx;
    this.playerGroup.position.z = nz;

    // Tick player status effects + sync Sela's billboarded status particles
    for (let i = this.playerStatuses.length - 1; i >= 0; i--) {
      const st = this.playerStatuses[i];
      const decayMult = st.type === 'burn' && this.weather === 'lluvia' ? 2.5 : 1.0;
      st.remaining -= dt * decayMult;
      if (st.type === 'burn') {
        st.tickTimer = (st.tickTimer ?? 1) - dt;
        if (st.tickTimer <= 0) {
          st.tickTimer = 1.0;
          this.progress.hp = Math.max(1, this.progress.hp - 5);
          this.playerFlashTimer = 0.16;
          this.playerFlashColor = 0xff7a28;
          this.playerStatusParticles.triggerTickBurst('burn', 6);
          this.hud.pulsePlayerStatus('burn');
        }
      }
      if (st.remaining <= 0) this.playerStatuses.splice(i, 1);
    }
    this.playerStatusParticles.syncStatuses(this.playerStatuses);
    this.playerStatusParticles.update(dt);

    // Update Internal Day/Night Clock & Weather System
    this.updateQuartzStorm(dt);

    // Update VFX & Hit detection
    this.updateVfx(dt);

    // Update Enemies & Bosses
    this.updateEnemies(dt);
    this.updateBossRigs(dt);

    // Check Portals & Interactables
    this.updateProximityPrompts();

    // Strict 45-degree diorama camera scaled by user's cameraDistance setting!
    const px = this.playerGroup.position.x;
    const pz = this.playerGroup.position.z;
    let sx = 0;
    let sz = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer -= rawDt;
      sx = (Math.random() - 0.5) * 0.36;
      sz = (Math.random() - 0.5) * 0.36;
    }
    const liveBoss = this.getActiveBoss() ?? this.enemies.find((e) => e.agonia !== undefined && e.agonia < 4.9) ?? null;

    // Dynamic boss battle camera: smoothly frame both Sela and the active Custodian/boss
    // (zooming in when close for intense action, zooming out when far) while preserving fixed 45° angle!
    let targetFocusX = px;
    let targetFocusZ = pz;
    let targetCamDist = camDist;
    let targetAlza = 0;
    if (liveBoss) {
      const bossSep = Math.hypot(liveBoss.x - px, liveBoss.z - pz);
      const phaseScale = 1 + (liveBoss.talla - BOSS_TALLA[0]) * 0.42;
      targetFocusX = px + (liveBoss.x - px) * 0.42;
      targetFocusZ = pz + (liveBoss.z - pz) * 0.42;
      const closeDist = camDist * 0.84;
      const farDist = camDist * 1.44;
      // Scale smoothly from close-up (<=3.0m) to wide framing (>=15.5m) with phase headroom
      const tSep = Math.max(0, Math.min(1, (bossSep - 3.0) / 12.5));
      const aspectBoost = this.camera.aspect < 1.1 ? 1.16 : 1.0;
      targetCamDist = Math.min(
        farDist * aspectBoost,
        (closeDist + (farDist - closeDist) * tSep) * aspectBoost
      ) + (phaseScale - 1.0) * (liveBoss.arch.kind === 'maren' ? 3.3 : 2.9); // las alas piden mas aire
      targetFocusZ -= (phaseScale - 1.0) * 1.15;
      targetAlza = Math.max(0, liveBoss.talla - BOSS_TALLA[0]) * 0.5 + liveBoss.aire * 0.3; // sube la mirada con el gigante
    }

    const camLerp = Math.min(1, rawDt * (liveBoss ? 5.2 : 7.5));
    this.camFocusX += (targetFocusX - this.camFocusX) * camLerp;
    this.camFocusZ += (targetFocusZ - this.camFocusZ) * camLerp;
    this.smoothCamDist += (targetCamDist - this.smoothCamDist) * Math.min(1, rawDt * 4.5);

    this.camAlza += (targetAlza - this.camAlza) * Math.min(1, rawDt * 3);
    const desiredCamX = this.camFocusX + sx;
    const cerca3 = this.smoothCamDist * (1 - 0.13 * Math.sin(Math.min(1, this.zoomGolpe) * 1.5708));
    const desiredCamY = 0.85 + this.camAlza + cerca3;
    const desiredCamZ = this.camFocusZ + cerca3 + sz;
    this.camera.position.set(desiredCamX, desiredCamY, desiredCamZ);
    this.camera.lookAt(this.camFocusX, 0.85 + this.camAlza, this.camFocusZ);
    for (const o of this.currentZone?.group.children ?? []) if (o.userData.tapa) o.visible = !(this.camFocusZ < o.position.z && desiredCamZ > o.position.z - 1.5);

    this.dirLight.position.set(px + 8, 17, pz + 9);
    this.dirLight.target.position.set(px, 0, pz);

    // Keep Sela, NPCs, and dash afterimages grounded at y = 0 with fixed HD-2D standee angle
    this.selaMesh.quaternion.copy(GROUNDED_BILLBOARD_Q);
    this.selaMesh.rotateY(this.ladeo.y);
    this.selaMesh.rotateZ(this.ladeo.x);
    this.selaSilhouetteMesh.quaternion.copy(this.selaMesh.quaternion);
    this.selaMesh.position.y = 0.04 + this.rig.altura;
    this.selaSilhouetteMesh.position.y = this.selaMesh.position.y;
    for (const sp of this.npcSprites) sp.quaternion.copy(GROUNDED_BILLBOARD_Q);
    for (const ghost of this.dashAfterimages) ghost.mesh.quaternion.copy(GROUNDED_BILLBOARD_Q);
    const bossHud: BossHudInfo | null = liveBoss && !liveBoss.dead
      ? {
          name: liveBoss.arch.name,
          custodianTitle: liveBoss.arch.custodianTitle ?? 'Custodio',
          phase: liveBoss.phase,
          phaseName:
            liveBoss.phaseTransitionState === 'kneeling_voice'
              ? 'Arrodillado · Invulnerable'
              : liveBoss.phaseTransitionState === 'kneeling_wait'
              ? `Recuperando fuerzas · Fase ${'I'.repeat(liveBoss.despierta ?? 2)}`
              : liveBoss.arch.phaseNames?.[liveBoss.phase - 1] ?? `Fase ${liveBoss.phase}`,
          weaknessLabel: liveBoss.arch.weaknessLabel,
          hp: Math.max(0, liveBoss.hp),
          maxHp: liveBoss.maxHp,
          staggerPct: liveBoss.staggerGauge,
          staggered: hasStatus(liveBoss.statuses, 'stagger'),
          statuses: liveBoss.statuses,
          overloadTimer: Math.max(0, liveBoss.overloadTimer),
          maxOverloadTime: liveBoss.maxOverloadTime,
          recarga: (liveBoss.phaseTransitionState ?? 'none') !== 'none' ? COLOR_DESPERTAR[liveBoss.arch.kind]?.[(liveBoss.despierta ?? 2) - 2] : undefined,
        }
      : null;

    const envHud: EnvHudInfo = {
      timeText: this.formatClockText(),
      phaseLabel: this.getTimePhaseLabel(),
      weatherLabel: this.getWeatherLabel(),
      isNight: this.isNightTime(),
      weather: this.weather,
    };

    const inBattle = this.enemies.some((e) => !e.dead);
    const activeModifier: 'none' | 'skills' | 'items' =
      this.gamepadModifier !== 'none'
        ? this.gamepadModifier
        : this.keys.has('KeyR')
        ? 'items'
        : this.keys.has('KeyQ')
        ? 'skills'
        : 'none';
    this.hud.updateHud(
      this.progress,
      this.playerStatuses,
      this.stormActive,
      this.frostDiscountTimer,
      this.nearestInteractLabel,
      inBattle,
      bossHud,
      envHud,
      activeModifier
    );
  }

  private updateQuartzStorm(dt: number): void {
    const zm = ZONE_META[this.progress.zone];

    // 1. Advance internal 24h clock: 1 full day = 5 real minutes (300s) at 1x -> 24/300 = 0.08 h/s
    this.progress.worldTimeHours = (this.progress.worldTimeHours + dt * 0.08 * this.timeScale) % 24;
    const h = this.progress.worldTimeHours;

    // 2. Smooth Day/Night lighting, fog & lantern cycle (exterior zones follow clock; cavern/sanctuary stay moody)
    if (this.currentZone) {
      // Compute smooth daylight factor in [0..1] (0 = deep night, 1 = midday)
      let dayFactor = 1.0;
      let duskFactor = 0.0;
      if (h >= 5.0 && h < 7.5) {
        dayFactor = (h - 5.0) / 2.5; // Dawn
        duskFactor = Math.sin(dayFactor * Math.PI);
      } else if (h >= 7.5 && h < 17.5) {
        dayFactor = 1.0; // Day
      } else if (h >= 17.5 && h < 20.0) {
        dayFactor = 1.0 - (h - 17.5) / 2.5; // Dusk
        duskFactor = Math.sin(dayFactor * Math.PI);
      } else {
        dayFactor = 0.0; // Night
      }

      if (!zm.isNight) {
        const baseSky = new THREE.Color(this.currentZone.ambientSky);
        const nightSky = new THREE.Color(0x22304c);
        const duskSky = new THREE.Color(0xa86448);
        const curSky = nightSky.clone().lerp(baseSky, dayFactor).lerp(duskSky, duskFactor * 0.55);
        this.hemiLight.color.copy(curSky);
        this.hemiLight.intensity = THREE.MathUtils.lerp(0.88, this.currentZone.ambientIntensity, dayFactor);

        const baseSun = new THREE.Color(this.currentZone.sunColor);
        const nightMoon = new THREE.Color(0x6e8ec8);
        const duskSun = new THREE.Color(0xff8e4c);
        const curSun = nightMoon.clone().lerp(baseSun, dayFactor).lerp(duskSun, duskFactor * 0.65);
        this.dirLight.color.copy(curSun);
        this.dirLight.intensity = THREE.MathUtils.lerp(0.95, this.currentZone.sunIntensity, dayFactor);

        const baseFog = new THREE.Color(this.currentZone.fogColor);
        const nightFog = new THREE.Color(0x0b101b);
        const duskFog = new THREE.Color(0x281b1a);
        const curFog = nightFog.clone().lerp(baseFog, dayFactor).lerp(duskFog, duskFactor * 0.45);
        this.fog.color.copy(curFog);
        (this.scene.background as THREE.Color).copy(curFog);

        // Lanterns & torches burn brighter at dusk and night
        this.lanternNightMult = THREE.MathUtils.lerp(1.48, 0.72, dayFactor);
      } else {
        this.lanternNightMult = 1.15;
      }
    }

    // 3. Weather progression (despejado -> ceniza -> lluvia -> tormenta in storm zones; despejado -> lluvia -> ceniza in settlements)
    this.stormClock += dt * this.timeScale;
    let nextWeather: WeatherType = 'despejado';
    if (zm.hasQuartzStorm) {
      const cycle = this.stormClock % 64;
      if (cycle >= 46) nextWeather = 'tormenta';
      else if (cycle >= 30) nextWeather = 'lluvia';
      else if (cycle >= 16) nextWeather = 'ceniza';
      else nextWeather = 'despejado';
    } else {
      const cycle = this.stormClock % 60;
      if (cycle >= 40) nextWeather = 'ceniza';
      else if (cycle >= 22) nextWeather = 'lluvia';
      else nextWeather = 'despejado';
    }

    const prevWeather = this.weather;
    const wasStorm = this.stormActive;
    this.weather = nextWeather;
    this.stormActive = nextWeather === 'tormenta';
    const isRain = nextWeather === 'lluvia';

    if (isRain !== (prevWeather === 'lluvia')) {
      this.audio.setRainAmbience(isRain);
      if (isRain) {
        this.hud.toast('Lluvia · Las quemaduras se extinguen más rápido', 2.5);
      }
    }

    if (this.stormActive && !wasStorm) {
      this.hud.toast('Tormenta de cuarzo · Visibilidad reducida', 2.4);
      if (this.enemies.filter((e) => !e.dead).length < 4) {
        const ang = Math.random() * Math.PI * 2;
        const ex = Math.max(-19, Math.min(19, this.playerGroup.position.x + Math.cos(ang) * 8.5));
        const ez = Math.max(-19, Math.min(19, this.playerGroup.position.z + Math.sin(ang) * 8.5));
        this.spawnEnemy(`storm_${Date.now()}`, 'errante', ex, ez);
      }
    }

    // Animate airborne particles for clear dust / drifting ash / quartz storm
    const pos = this.stormPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const windSpeed = this.weather === 'tormenta' ? 6.8 : this.weather === 'ceniza' ? 2.2 : 0.9;
    const fallSpeed = this.weather === 'ceniza' ? 0.65 : 0.4;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i) + windSpeed * dt;
      let y = pos.getY(i) - fallSpeed * dt;
      if (x > 22) x = -22;
      if (y < 0.2) y = 6.2;
      pos.setXY(i, x, y);
    }
    pos.needsUpdate = true;

    const pMat = this.stormPoints.material as THREE.PointsMaterial;
    // cuarzo en la tormenta, ceniza que cae, gotas con lluvia y polen en calma
    this.formaClima.value = this.weather === 'tormenta' ? FORMA.esquirla : this.weather === 'ceniza' ? FORMA.ceniza : this.weather === 'lluvia' ? FORMA.gota : FORMA.mota;
    if (this.weather === 'tormenta') {
      pMat.color.setHex(0x9ceeff);
      pMat.opacity = 0.86;
    } else if (this.weather === 'ceniza') {
      pMat.color.setHex(0xd8cfc4);
      pMat.opacity = 0.44;
    } else if (this.weather === 'lluvia') {
      pMat.color.setHex(0x9ec8e8);
      pMat.opacity = 0.14;
    } else {
      pMat.color.setHex(0x9ceeff);
      pMat.opacity = 0.16;
    }

    // Animate falling rain streaks when Rain (Lluvia) is active
    const rMat = this.rainLines.material as THREE.LineBasicMaterial;
    const targetRainOpacity = isRain ? 0.52 : 0.0;
    rMat.opacity += (targetRainOpacity - rMat.opacity) * Math.min(1, dt * 3.0);
    this.rainLines.visible = rMat.opacity > 0.01;
    if (this.rainLines.visible) {
      const rPos = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const rainVx = -2.4 * dt;
      const rainVy = -13.8 * dt;
      for (let i = 0; i < rPos.count; i += 2) {
        let rx = rPos.getX(i) + rainVx;
        let ry = rPos.getY(i) + rainVy;
        const rz = rPos.getZ(i);
        if (rx < -21) rx += 42;
        if (ry < 0.15) {
          ry = 8.4 + Math.random() * 1.4;
          rx = (Math.random() - 0.5) * 42;
        }
        rPos.setXYZ(i, rx, ry, rz);
        rPos.setXYZ(i + 1, rx - 0.14, ry - 0.56, rz);
      }
      rPos.needsUpdate = true;
    }

    const baseFogDens = this.currentZone?.fogDensity ?? 0.015;
    const targetFog =
      this.weather === 'tormenta'
        ? 0.042
        : this.weather === 'lluvia'
        ? baseFogDens + 0.009
        : this.weather === 'ceniza'
        ? baseFogDens + 0.006
        : baseFogDens;
    this.fog.density += (targetFog - this.fog.density) * Math.min(1, dt * 2.5);
    const targetTint =
      this.weather === 'tormenta' ? 1.0 : this.weather === 'lluvia' ? 0.36 : this.weather === 'ceniza' ? 0.22 : 0.0;
    this.postfx.dofPass.uniforms.uStormTint.value +=
      (targetTint - this.postfx.dofPass.uniforms.uStormTint.value) * Math.min(1, dt * 2.5);
  }

  private updateVfx(dt: number): void {
    this.updateBossDrops(dt);
    this.updateCoinPickups(dt);
    const px = this.playerGroup.position.x;
    const pz = this.playerGroup.position.z;

    for (let i = this.vfxList.length - 1; i >= 0; i--) {
      const v = this.vfxList[i];
      v.life -= dt;
      v.mesh.position.x += v.vx * dt;
      v.mesh.position.z += v.vz * dt;
      if (v.expand) {
        const progress = 1 - v.life / v.maxLife;
        v.mesh.scale.setScalar(0.35 + progress * 0.9);
      } else if (v.vx !== 0 || v.vz !== 0) {
        if (!v.fromEnemy || !(v.mesh instanceof THREE.Group)) {
          v.mesh.rotation.y += dt * 8;
        }
        if (Math.random() < 0.45 && v.colorHex) {
          this.vfxParticles.burst(v.mesh.position.x, 0.9, v.mesh.position.z, v.colorHex, 1, {
            speed: 0.9,
            upward: 0.6,
            gravity: 1.5,
            life: 0.25,
            spread: 0.15,
          });
        }
      }

      if (v.damage > 0) {
        if (v.fromEnemy) {
          if (!v.hitIds.has('player')) {
            const d = Math.hypot(px - v.mesh.position.x, pz - v.mesh.position.z);
            const effR = v.expand ? v.radius * (0.45 + (1 - v.life / v.maxLife) * 0.65) : v.radius + 0.55;
            if (d <= effR) {
              v.hitIds.add('player');
              this.damagePlayer(
                v.damage,
                v.appliesStatus,
                v.owner?.x ?? v.mesh.position.x,
                v.owner?.z ?? v.mesh.position.z,
                v.owner,
                Boolean(v.unblockable)
              );
            }
          }
        } else {
          for (const e of this.enemies) {
            if (e.dead || v.hitIds.has(e.id)) continue;
            const d = Math.hypot(e.x - v.mesh.position.x, e.z - v.mesh.position.z);
            const bossBonus = e.arch.isBoss ? BOSS_CUERPO[e.phase - 1] : 0.55;
            if (d <= v.radius + bossBonus) {
              v.hitIds.add(e.id);
              this.damageEnemy(e, v.damage, v.element, v.appliesStatus, false, {
                sourceComboStep: v.sourceComboStep,
                carga: v.carga,
                remate: v.remate,
                breaksParry: v.breaksParry,
                secondaryStatus: v.secondaryStatus,
                ignoresDefRatio: v.ignoresDefRatio,
              });
            }
          }
        }
      }

      if (v.life <= 0) {
        this.vfxGroup.remove(v.mesh);
        this.vfxList.splice(i, 1);
      }
    }
  }

  private updateEnemies(dt: number): void {
    const px = this.playerGroup.position.x;
    const pz = this.playerGroup.position.z;

    for (const e of this.enemies) {
      if (e.dead) continue;

      // Brief weapon-swing lunge & sprite tilt when a boss executes a sword/weapon cleave
      let swingTiltZ = 0;
      if (e.lungeTimer && e.lungeTimer > 0) {
        e.lungeTimer = Math.max(0, e.lungeTimer - dt);
        const lungeSpeed = e.phase === 3 ? 11.5 : e.phase === 2 ? 9.5 : 8.0;
        e.x += (e.lungeDirX ?? 0) * lungeSpeed * dt;
        e.z += (e.lungeDirZ ?? 0) * lungeSpeed * dt;
        if (this.currentZone) {
          const b = this.currentZone.bounds;
          e.x = Math.max(b.minX + 0.8, Math.min(b.maxX - 0.8, e.x));
          e.z = Math.max(b.minZ + 0.8, Math.min(b.maxZ - 0.8, e.z));
        }
        e.group.position.set(e.x, 0, e.z);
        if (!e.rig) swingTiltZ = Math.sin((e.lungeTimer / 0.22) * Math.PI) * ((e.lungeDirX ?? 1) >= 0 ? -0.18 : 0.18);
      }

      // Keep enemy/boss sprites & silhouettes grounded at y = 0 with fixed HD-2D standee angle
      e.spriteMesh.quaternion.copy(GROUNDED_BILLBOARD_Q);
      if (swingTiltZ !== 0) e.spriteMesh.rotateZ(swingTiltZ);
      if (e.silhouetteMesh) {
        e.silhouetteMesh.quaternion.copy(e.spriteMesh.quaternion);
      }

      // Apply enemy knockback velocity with exponential damping
      if (Math.abs(e.kbVx) > 0.05 || Math.abs(e.kbVz) > 0.05) {
        e.x += e.kbVx * dt;
        e.z += e.kbVz * dt;
        if (this.currentZone) {
          const b = this.currentZone.bounds;
          e.x = Math.max(b.minX + 0.6, Math.min(b.maxX - 0.6, e.x));
          e.z = Math.max(b.minZ + 0.6, Math.min(b.maxZ - 0.6, e.z));
        }
        e.group.position.set(e.x, 0, e.z);
        const damp = Math.exp(-8.5 * dt);
        e.kbVx *= damp;
        e.kbVz *= damp;
      } else {
        e.kbVx = 0;
        e.kbVz = 0;
      }

      // Status ticks + billboarded status particles sync
      for (let i = e.statuses.length - 1; i >= 0; i--) {
        const st = e.statuses[i];
        const decayMult = st.type === 'burn' && this.weather === 'lluvia' && !e.arch.isBoss ? 2.5 : 1.0;
        st.remaining -= dt * decayMult;
        if (st.type === 'burn') {
          st.tickTimer = (st.tickTimer ?? 1) - dt;
          if (st.tickTimer <= 0) {
            st.tickTimer = 1.0;
            const burnDmg = Math.max(4, Math.round(0.35 * this.getStats().atk));
            this.damageEnemy(e, burnDmg, 'fire', undefined, true);
            e.statusParticles?.triggerTickBurst('burn', e.arch.isBoss ? 10 : 6);
            if (e.arch.isBoss) {
              this.hud.pulseBossStatus('burn');
            }
          }
        }
        if (st.remaining <= 0) e.statuses.splice(i, 1);
      }
      if (e.dead) {
        if (e.statusParticles) {
          e.statusParticles.emitting = false;
          e.statusParticles.update(dt);
        }
        continue;
      }

      // Boss Phase 1 -> Phase 2 Kneeling Transition: anim_kneel_down, invulnerable,
      // physical repulsion field pushing Sela gently away, 5.0s wait after voice -> 2x HP refill & Phase 2 awakening!
      if (
        e.arch.isBoss &&
        (e.phaseTransitionState === 'kneeling_voice' || e.phaseTransitionState === 'kneeling_wait')
      ) {
        const nowSec = performance.now() * 0.001;
        const sx = e.talla;
        const sy = e.talla;
        const yOff = 0.04;
        e.spriteMesh.scale.set(sx, sy, 1);
        e.spriteMesh.position.y = yOff;
        if (e.silhouetteMesh) {
          e.silhouetteMesh.scale.set(sx, sy, 1);
          e.silhouetteMesh.position.y = yOff;
        }
        const mat = e.spriteMesh.material as THREE.MeshStandardMaterial;
        const destino = e.despierta ?? 2;
        const p2Col = COLOR_DESPERTAR[e.arch.kind]?.[destino - 2] ?? 0xff9b38;
        const lleno = this.recarga(e, dt, p2Col);
        mat.emissive.setHex(p2Col);
        mat.emissiveIntensity = 0.12 + lleno * 0.6 + Math.sin(nowSec * (6 + 10 * lleno)) * 0.16 * (0.4 + lleno);

        // Visible pulsing physical repulsion field ring
        if (e.repulsionRing) {
          const rMat = e.repulsionRing.material as THREE.MeshBasicMaterial;
          rMat.color.setHex(p2Col);
          rMat.opacity = 0.42 + Math.sin(nowSec * 7.2) * 0.24;
          const pulseScale = 0.96 + Math.sin(nowSec * 5.0) * 0.06;
          e.repulsionRing.scale.set(pulseScale, 1, pulseScale);
          e.repulsionRing.rotation.y += dt * 1.4;
          e.repulsionRing.position.y = 0.28; // por encima de la tarima del Alto Sello
        }

        // Gently push Sela radially outward if she enters the repulsion field radius (4.3m)
        const repDx = px - e.x;
        const repDz = pz - e.z;
        const repDist = Math.hypot(repDx, repDz);
        const repRadius = 4.3;
        if (repDist < repRadius) {
          const invD = repDist > 0.001 ? 1 / repDist : 1;
          const dirX = repDist > 0.001 ? repDx * invD : 0;
          const dirZ = repDist > 0.001 ? repDz * invD : 1;
          const pushStep = (repRadius - repDist + 0.45) * 3.8 * dt;
          const bounds = this.currentZone?.bounds ?? { minX: -22, maxX: 22, minZ: -22, maxZ: 22 };
          this.playerGroup.position.x = Math.max(
            bounds.minX + 1,
            Math.min(bounds.maxX - 1, this.playerGroup.position.x + dirX * pushStep)
          );
          this.playerGroup.position.z = Math.max(
            bounds.minZ + 1,
            Math.min(bounds.maxZ - 1, this.playerGroup.position.z + dirZ * pushStep)
          );
        }

        if (e.phaseTransitionState === 'kneeling_wait') {
          e.phaseTransitionWaitTimer = Math.max(0, (e.phaseTransitionWaitTimer ?? 0) - dt);
          if (e.phaseTransitionWaitTimer <= 0) {
            // Se levanta con la vida entera, crece y cambia la musica
            e.phase = destino;
            e.hp = e.maxHp;
            e.phaseTransitionState = 'none';
            e.phaseTransitionAnim = 0;
            e.brasas = 0;
            e.invulnerable = false;
            if (e.repulsionRing) {
              (e.repulsionRing.material as THREE.MeshBasicMaterial).opacity = 0;
            }
            const nextOv = (e.arch.kind === 'rey_ciego' ? 24 : 30) - (destino === 3 ? (e.arch.kind === 'rey_ciego' ? 6 : 8) : 0);
            e.overloadTimer = Math.max(nextOv, e.overloadTimer);
            e.maxOverloadTime = nextOv;
            this.vesteJefe(e);
            e.rig?.rugido(destino === 3 ? 1.2 : 1.5);
            e.cooldown = destino === 3 ? 1.3 : 1.6;
            this.audio.playBossPhaseBgm(destino);
            this.audio.sfx('boss_phase');
            if (destino === 3 && isCustodianKind(e.arch.kind)) this.audio.playCustodianVoice(e.arch.kind, 'phase3', 3);
            this.shakeTimer = 0.45;
            this.hitstopTimer = 0.08;
            this.impactVfx.ring(e.x, e.z, e.talla * 3, p2Col);
            this.impactVfx.dust(e.x, e.z, 1, 4);
            this.impactVfx.dust(e.x, e.z, -1, 4);
            this.vfxParticles.ringBurst(e.x, 0.7, e.z, 7.0, p2Col, 54);
            this.vfxParticles.flash(e.x, 2.9, e.z, p2Col, 48, 0.54);
            this.hud.toast(`${e.arch.name} · ¡${e.arch.phaseNames?.[destino - 1] ?? 'Fase ' + 'I'.repeat(destino)}!`, 3.0);
          }
        }
        continue;
      }

      // Bright Hit-Flashing + Punch Squash & Progressive Boss Phase Size (1.0 -> 1.22 -> 1.44)
      const baseScale = e.rig ? e.talla : 1.0;
      if (e.statusParticles) {
        e.statusParticles.setScaleMultiplier(e.rig ? e.talla / 3.4 : 1);
        e.statusParticles.syncStatuses(e.statuses);
        e.statusParticles.update(dt);
      }
      const mat = e.spriteMesh.material as THREE.MeshStandardMaterial;
      // Keep stagger gauge synced with active Stagger duration (2.5s), or decay slowly when unstaggered
      const staggerInst = e.statuses.find((s) => s.type === 'stagger' && s.remaining > 0);
      if (staggerInst) {
        e.staggerGauge = Math.max(0, Math.min(100, (staggerInst.remaining / 2.5) * 100));
      } else if (e.staggerGauge > 0 && e.flashTimer <= 0) {
        e.staggerGauge = Math.max(0, e.staggerGauge - dt * 2.2);
      }

      if (e.flashTimer > 0) {
        e.flashTimer -= dt;
        const flashHex = e.flashColor ?? 0xffffff;
        const isPhysicalHit = flashHex === 0xffffff;
        mat.emissive.setHex(flashHex);
        mat.emissiveIntensity = (isPhysicalHit ? 1.1 : 1.2) * Math.max(0.15, Math.min(1, e.flashTimer / 0.18));
        const sx = isPhysicalHit ? baseScale * 1.1 : baseScale * 1.03;
        const sy = isPhysicalHit ? baseScale * 0.92 : baseScale;
        e.spriteMesh.scale.set(sx, sy, 1);
        if (e.silhouetteMesh) e.silhouetteMesh.scale.set(sx, sy, 1);
      } else {
        e.spriteMesh.scale.set(baseScale, baseScale, 1);
        if (e.silhouetteMesh) e.silhouetteMesh.scale.set(baseScale, baseScale, 1);
        if (hasStatus(e.statuses, 'frozen')) {
          mat.emissive.setHex(0x52c8e8);
          mat.emissiveIntensity = 0.65;
        } else if (hasStatus(e.statuses, 'burn')) {
          mat.emissive.setHex(0xd8521e);
          mat.emissiveIntensity = 0.5;
        } else if (e.arch.isBoss && e.phase === 3) {
          mat.emissive.setHex(BRILLO[e.arch.kind]?.[e.furia ? 2 : 1] ?? 0xb52430);
          mat.emissiveIntensity = 0.45;
          if (e.arch.kind === 'maren' && !e.furia) {
            mat.emissive.setHex(0xe6ecf4);
            mat.emissiveIntensity = 0.1;
          }
        } else if (e.arch.isBoss && e.phase === 2) {
          mat.emissive.setHex(BRILLO[e.arch.kind]?.[0] ?? 0x9c5418);
          mat.emissiveIntensity = 0.3;
          } else {
          mat.emissive.setHex(e.rig ? 0xffffff : 0x000000);
          mat.emissiveIntensity = e.rig ? 0.16 : 0;
          mat.emissiveIntensity = 0;
        }
      }

      this.atacante = e;
      const frozen = hasStatus(e.statuses, 'frozen');
      const chilled = hasStatus(e.statuses, 'chill');
      const staggered = hasStatus(e.statuses, 'stagger');
      const hasted = hasStatus(e.statuses, 'haste');

      // Boss time-pressure quartz overload (Unblockable crimson pulse!)
      if (e.arch.isBoss) {
        // Furia Abisal: con un ultimo hilo de vida Maren despliega las alas moradas y no da tregua
        if (e.arch.kind === 'maren' && e.phase === 3 && !e.furia && e.hp > 0 && e.hp <= e.maxHp * 0.15) {
          e.furia = true;
          e.cadenceMult *= 0.72;
          e.telegraph = 0;
          e.salto = undefined;
          e.cadena = 0;
          e.cooldown = 1.2;
          this.vesteJefe(e);
          e.rig?.rugido(1.3);
          this.audio.sfx('boss_phase');
          if (isCustodianKind(e.arch.kind)) this.audio.playCustodianVoice(e.arch.kind, 'attack', 3);
          this.shakeTimer = 0.45;
          this.vfxParticles.ringBurst(e.x, 0.7, e.z, 7.2, 0xb45cff, 54);
          this.vfxParticles.flash(e.x, 3.0, e.z, 0xb45cff, 48, 0.56);
          this.magia.soltar('noche', e.x, e.talla * 0.55, e.z, 40, 0, 2.2, 2.6, 1.4);
          this.hud.toast(`${e.arch.name} · ¡Furia Abisal!`, 2.6);
        }
        e.overloadTimer -= dt;
        if (e.overloadTimer <= 0) {
          const nextOv = e.phase === 3 ? (e.arch.kind === 'rey_ciego' ? 18 : 22) : e.phase === 2 ? 28 : 38;
          e.overloadTimer = nextOv;
          e.maxOverloadTime = nextOv;
          this.audio.sfx('boss_phase');
          if (isCustodianKind(e.arch.kind)) {
            this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
          }
          const ovCol = e.arch.kind === 'maren' ? 0x72e0ee : e.arch.kind === 'rey_ciego' ? 0xb558ff : 0xff4655;
          this.vfxParticles.ringBurst(e.x, 0.5, e.z, 7.8, ovCol, 42);
          this.vfxParticles.flash(e.x, 2.2, e.z, ovCol, 42, 0.48);
          this.hud.toast(`¡Sobrecarga imparable de ${e.arch.name}!`, 2.0);
          if (Math.hypot(px - e.x, pz - e.z) < 8.2) {
            const ovStatus = e.arch.kind === 'maren' ? 'chill' : e.arch.kind === 'rey_ciego' ? 'marked' : 'burn';
            this.damagePlayer(e.scaledAtk * 1.15, ovStatus, e.x, e.z, e, true);
          }
        }
      }

      // Enemy Parry Stance Tell visual & timer (all enemies: common, elite, boss)
      if (e.parryStanceTimer > 0) {
        e.parryStanceTimer = Math.max(0, e.parryStanceTimer - dt);
        if (e.parryTellRing) {
          (e.parryTellRing.material as THREE.MeshBasicMaterial).opacity =
            0.55 + Math.sin(performance.now() * 0.025) * 0.35;
          e.parryTellRing.rotation.y += dt * 6.5;
        }
      } else if (e.parryTellRing) {
        (e.parryTellRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }
      if (e.parryCooldown > 0) {
        e.parryCooldown = Math.max(0, e.parryCooldown - dt);
      }

      if (frozen || staggered) {
        (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
        e.telegraph = 0;
        e.parryStanceTimer = 0;
        if (e.parryTellRing) (e.parryTellRing.material as THREE.MeshBasicMaterial).opacity = 0;
        continue;
      }

      const dx = px - e.x;
      const dz = pz - e.z;
      const dist = Math.hypot(dx, dz);

      // Enemy self-Haste buff (e.g., Sabueso de Tormenta, Inquisidor del Sello)
      if (e.arch.selfHaste && dist <= e.arch.aggroRange) {
        e.selfHasteCooldown -= dt;
        if (e.selfHasteCooldown <= 0) {
          e.selfHasteCooldown = 9.5;
          applyStatus(e.statuses, 'haste', 5.5);
          this.vfxParticles.ringBurst(e.x, 0.5, e.z, 2.0, 0xffe478, 14);
        }
      }

      // Custodian awakening voice when the player engages a boss in its arena
      if (e.arch.isBoss && !e.awakenedVoiced && dist <= e.arch.aggroRange && isCustodianKind(e.arch.kind)) {
        e.awakenedVoiced = true;
        this.audio.playCustodianVoice(e.arch.kind, 'awake', e.phase);
      }

      const phaseSpeed = e.arch.isBoss
        ? e.phase === 3
          ? 1.2
          : e.phase === 2
          ? 1.1
          : 1.0
        : 1.0;
      const phaseReachMult = e.arch.isBoss ? BOSS_ALCANCE[e.phase - 1] : 1.0;
      const effAttackRange = e.arch.attackRange * phaseReachMult;
      const speedMult = (chilled ? (e.arch.isBoss ? 0.85 : 0.7) : 1.0) * (hasted ? 1.38 : 1.0) * phaseSpeed;
      const ringMat = e.telegraphRing.material as THREE.MeshBasicMaterial;

      if (e.telegraph > 0) {
        e.telegraph -= dt;
        ringMat.opacity = 0.76;
        if (e.rig) e.telegraphRing.scale.setScalar(e.telegraphType === 'salto' ? (1.05 * BOSS_CUERPO[e.phase - 1] * 1.6) / e.arch.attackRange : phaseReachMult);
        if (e.telegraphType === 'salto' && e.salto) {
          const s = e.salto, q = Math.max(0, Math.min(1, (1 - e.telegraph / s.dur - 0.38) / 0.62));
          e.x = s.x0 + (s.tx - s.x0) * q;
          e.z = s.z0 + (s.tz - s.z0) * q;
          e.aire = Math.sin(Math.PI * Math.pow(q, 0.85)) * (1.2 + e.talla * 0.45);
          e.group.position.set(e.x, 0, e.z);
          e.telegraphRing.position.set(s.tx - e.x, 0.27, s.tz - e.z);
        } else if (e.telegraphType === 'giro' || e.telegraphType === 'verdugo') {
          const paso = Math.min(Math.max(0, dist - 0.6), e.arch.speed * (e.telegraphType === 'giro' ? 0.55 : 0.8) * dt) / Math.max(0.001, dist);
          e.x += dx * paso;
          e.z += dz * paso;
          e.group.position.set(e.x, 0, e.z);
        }
        if (e.telegraph <= 0) {
          ringMat.opacity = 0;
          const phaseDmgMult = e.phase === 3 ? 1.28 : e.phase === 2 ? 1.15 : 1.0;
          const st: StatusType | undefined =
            e.arch.inflictsStatus ??
            (e.arch.kind === 'maren'
              ? 'chill'
              : e.arch.kind === 'rey_ciego'
              ? 'marked'
              : e.arch.kind === 'centinela'
              ? 'burn'
              : undefined);
          const vfxSt = st && st !== 'haste' ? st : undefined;

          e.rig?.soltar();
          if (e.rig && e.telegraphType === 'salto') {
            // Salto aplastante: cae donde estaba Sela al empezar el aviso
            const radio = 1.05 * BOSS_CUERPO[e.phase - 1] * 1.6, col = colorJefe(e) ?? 0xff9b38;
            e.aire = 0;
            e.salto = undefined;
            e.telegraphRing.position.set(0, 0.27, 0);
            this.audio.sfx('boss_phase', { volume: 0.8, rate: 0.8 });
            if (isCustodianKind(e.arch.kind)) this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
            this.shakeTimer = 0.34;
            this.hitstopTimer = 0.05;
            this.spawnRingVfx(e.x, e.z, radio, Math.round(e.scaledAtk * 1.25 * phaseDmgMult), e.arch.kind === 'maren' ? 'frost' : 'crystal', vfxSt, col, true, false, false);
            this.impactVfx.ring(e.x, e.z, radio * 2.2, col);
            for (const lado of [-1, 1]) {
              this.impactVfx.dust(e.x + lado * 0.8, e.z + 0.3, lado, 6);
              this.impactVfx.shatter(e.x + lado * 0.6, 0.2, e.z + 0.2, lado, 0, 9, col);
            }
            e.saltoCd = (e.phase >= 3 ? 5 : 7) * e.cadenceMult;
            e.cooldown = 1.05 * e.cadenceMult; // hueco para castigar
          } else if (e.rig && e.telegraphType === 'giro') {
            const col = colorJefe(e) ?? 0xff9b38;
            this.audio.playSwordSfx('swoosh', { volume: 1, rate: 0.7 });
            if (isCustodianKind(e.arch.kind)) this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
            this.shakeTimer = 0.2;
            this.spawnRingVfx(e.x, e.z, effAttackRange, Math.round(e.scaledAtk * phaseDmgMult), e.arch.kind === 'maren' ? 'frost' : 'crystal', vfxSt, col, true, false, false);
            const alto = e.talla * 0.38;
            this.impactVfx.crescent(e.x, alto, e.z + 0.2, 1, effAttackRange, 2.9, -2.9, col);
            this.impactVfx.crescent(e.x, alto, e.z + 0.2, -1, effAttackRange * 0.9, 2.9, -2.9, col);
            e.cooldown = e.arch.attackCooldown * e.cadenceMult * 0.9;
          } else if (e.rig && e.telegraphType === 'verdugo') {
            // Verdugo: mandoble a dos manos contra el suelo; la grieta sale en cruz desde el filo
            const col = colorJefe(e) ?? 0xff4a52, lado = dx >= 0 ? 1 : -1, cx = e.x + (dx / Math.max(0.001, dist)) * effAttackRange * 0.5, cz = e.z + (dz / Math.max(0.001, dist)) * effAttackRange * 0.5;
            this.audio.playSwordSfx('swoosh', { volume: 1, rate: 0.6 });
            this.audio.sfx('boss_phase', { volume: 0.85, rate: 0.75 });
            if (isCustodianKind(e.arch.kind)) this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
            this.shakeTimer = 0.38;
            this.hitstopTimer = 0.07;
            this.spawnRingVfx(cx, cz, effAttackRange * 0.95, Math.round(e.scaledAtk * 1.35 * phaseDmgMult), 'crystal', vfxSt, col, true, false, e.unblockableTelegraph);
            this.impactVfx.crescent(cx, e.talla * 0.4, cz + 0.2, lado, effAttackRange * 1.15, 2.4, -0.9, col);
            this.impactVfx.ring(cx, cz, effAttackRange * 2, col);
            const base = Math.atan2(dz, dx), brazos = e.phase >= 3 ? 4 : 3;
            for (let k = 0; k < brazos; k++) {
              const ang = base + (e.phase >= 3 ? (k * Math.PI) / 2 : (k - 1) * 0.5);
              this.spawnProjectileVfx(cx, cz, Math.cos(ang) * 9, Math.sin(ang) * 9, 0.9, 0.7, Math.round(e.scaledAtk * 0.7 * phaseDmgMult), 'crystal', vfxSt, col, true);
              for (let p = 1; p <= 3; p++) this.impactVfx.shatter(cx + Math.cos(ang) * p * 0.9, 0.15, cz + Math.sin(ang) * p * 0.9, Math.cos(ang) >= 0 ? 1 : -1, 0, 5, col);
            }
            for (const s of [-1, 1]) this.impactVfx.dust(cx + s * 0.7, cz + 0.3, s, 6);
            e.cadena = 0;
            e.unblockableTelegraph = false;
            e.cooldown = (e.phase >= 3 ? 1.25 : 1.45) * e.cadenceMult; // hueco para castigar
          } else if (e.telegraphType === 'weapon_slash') {
            // Custodian Signature Sword / Weapon Melee Cleave with directional lunge & sweeping blade arc!
            const dirLen = Math.max(0.001, dist);
            const dirX = dx / dirLen;
            const dirZ = dz / dirLen;
            e.lungeTimer = 0.22;
            e.lungeDirX = dirX;
            e.lungeDirZ = dirZ;
            const slashColor = colorJefe(e) ?? 0xff9b38;
            const slashRadius = effAttackRange * 0.96;
            const slashElem: ElementType =
              e.arch.kind === 'maren' ? 'frost' : e.arch.kind === 'rey_ciego' ? 'night' : 'fire';
            this.audio.playSwordSfx('swoosh', { volume: 0.96, rate: e.arch.kind === 'rey_ciego' ? 0.72 : 0.82 });
            this.audio.sfx('crit', { volume: 0.45, rate: 0.78 });
            if (isCustodianKind(e.arch.kind)) {
              this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
            }
            this.shakeTimer = 0.16;
            this.spawnBossWeaponSlashVfx(
              e.x + dirX * (effAttackRange * 0.48),
              e.z + dirZ * (effAttackRange * 0.48),
              dirX,
              dirZ,
              slashRadius,
              Math.round(e.scaledAtk * 1.12 * phaseDmgMult),
              slashElem,
              vfxSt,
              slashColor,
              false
            );
            // Fase III: solo el ultimo tajo de la cadena (aviso rojo) lleva un segundo arco imparable
            if (e.phase >= 3 && e.unblockableTelegraph) {
              this.spawnBossWeaponSlashVfx(
                e.x + dirX * (effAttackRange * 0.72),
                e.z + dirZ * (effAttackRange * 0.72),
                dirX,
                dirZ,
                slashRadius * 1.18,
                Math.round(e.scaledAtk * 0.85 * phaseDmgMult),
                slashElem,
                vfxSt,
                0xff3b42,
                true
              );
            }
            e.cooldown = e.arch.attackCooldown * e.cadenceMult * (e.phase === 3 ? 0.8 : e.phase === 2 ? 0.85 : 0.95);
            e.unblockableTelegraph = false;
            // Cadenas: un golpe mas por fase; el Rey enlaza dos, tres y cuatro
            const golpes = CADENA(e);
            if (e.cadena < golpes - 1 && dist < effAttackRange * 1.35) {
              e.cadena += 1;
              const fin = e.cadena === golpes - 1, ultimo = e.phase >= 3 && fin, verdugo = fin && e.phase >= 2 && e.arch.kind === 'rey_ciego';
              if (verdugo) e.telegraphType = 'verdugo';
              e.telegraph = verdugo ? 0.82 : ultimo ? 0.62 : 0.44;
              e.unblockableTelegraph = ultimo;
              ringMat.color.setHex(ultimo ? 0xff2838 : colorJefe(e) ?? 0xff5a4a);
              this.enCadena = e;
            } else e.cadena = 0;
          } else if (e.telegraphType === 'frost_spiral') {
            // Maren (Segundo Custodio): Dual spiraling frost-crystal lance volley + chill/freeze!
            const count = e.phase >= 3 ? 10 : 7;
            this.audio.sfx('spell', { rate: 1.05 });
            if (isCustodianKind(e.arch.kind)) {
              this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
            }
            for (let k = 0; k < count; k++) {
              const ang = (k / count) * Math.PI * 2 + performance.now() * 0.002;
              this.spawnProjectileVfx(
                e.x,
                e.z,
                Math.cos(ang) * 7.8,
                Math.sin(ang) * 7.8,
                1.6,
                0.72,
                Math.round(e.scaledAtk * 0.8 * phaseDmgMult),
                'frost',
                'chill',
                0x7ceeff,
                true
              );
            }
            e.specialCooldown = (e.phase >= 3 ? 4.0 : 5.4) * e.cadenceMult;
            e.cooldown = 0.95 * e.cadenceMult;
          } else if (e.telegraphType === 'judgment_cross') {
            // El Rey Ciego (Tercer Custodio): Fast crimson-violet Judgment Cross bolts + Marked!
            const baseAng = Math.atan2(dz, dx);
            const rays = e.phase >= 3 ? 8 : 4;
            this.audio.sfx('boss_phase', { volume: 0.72, rate: 1.15 });
            if (isCustodianKind(e.arch.kind)) {
              this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
            }
            for (let k = 0; k < rays; k++) {
              const ang = baseAng + (k / rays) * Math.PI * 2;
              this.spawnProjectileVfx(
                e.x,
                e.z,
                Math.cos(ang) * 10.4,
                Math.sin(ang) * 10.4,
                1.35,
                0.78,
                Math.round(e.scaledAtk * 0.95 * phaseDmgMult),
                'night',
                'marked',
                colorJefe(e) ?? 0xc858ff,
                true
              );
            }
            e.specialCooldown = (e.phase >= 3 ? 3.8 : 5.0) * e.cadenceMult;
            e.cooldown = 0.9 * e.cadenceMult;
          } else if (e.telegraphType === 'shards') {
            // Centinela Radial Amber Quartz Shard Volley!
            const count = e.phase >= 3 ? 8 : 6;
            const col = e.phase >= 3 ? 0xff4c58 : 0xffa83e;
            this.audio.sfx('spell', { rate: 0.85 });
            if (isCustodianKind(e.arch.kind)) {
              this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
            }
            for (let k = 0; k < count; k++) {
              const ang = (k / count) * Math.PI * 2 + (e.phase === 3 ? 0.25 : 0);
              this.spawnProjectileVfx(
                e.x,
                e.z,
                Math.cos(ang) * 8.2,
                Math.sin(ang) * 8.2,
                1.45,
                0.7,
                Math.round(e.scaledAtk * 0.82 * phaseDmgMult),
                'crystal',
                vfxSt,
                col,
                true
              );
            }
            e.specialCooldown = (e.phase >= 3 ? 4.4 : 5.8) * e.cadenceMult;
            e.cooldown = 1.05 * e.cadenceMult;
          } else if (e.telegraphType === 'nova') {
            // Boss Expanding Elemental Crystal Nova (Unblockable red in Phase 3!)
            const col =
              e.arch.kind === 'maren' || e.arch.kind === 'rey_ciego'
                ? colorJefe(e) ?? 0x72e0ee
                : e.phase >= 3
                ? 0xff3b42
                : 0xff9b38;
            this.audio.sfx('boss_phase', { volume: 0.75 });
            if (isCustodianKind(e.arch.kind)) {
              this.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
            }
            this.shakeTimer = 0.24;
            // la espada clavada (o el baculo) levanta una corona de cristal
            for (let k = 0; k < 10; k++) {
              const ang = (k / 10) * Math.PI * 2, r = 1.6 + (k % 2) * 1.4;
              this.impactVfx.shatter(e.x + Math.cos(ang) * r, 0.15, e.z + Math.sin(ang) * r, Math.cos(ang) >= 0 ? 1 : -1, 0, 4, col);
            }
            this.spawnRingVfx(
              e.x,
              e.z,
              5.4,
              Math.round(e.scaledAtk * 1.1 * phaseDmgMult),
              e.arch.kind === 'maren' ? 'frost' : 'crystal',
              vfxSt,
              col,
              true,
              false,
              e.phase >= 3
            );
            e.specialCooldown = (e.phase >= 3 ? 4.2 : 5.6) * e.cadenceMult;
            e.cooldown = 1.15 * e.cadenceMult;
          } else {
            e.cooldown =
              e.arch.attackCooldown *
              e.cadenceMult *
              (hasted ? 0.78 : 1.0) *
              (e.phase === 3 ? 0.65 : e.phase === 2 ? 0.74 : 1.0);
            if (dist <= effAttackRange + 0.8) {
              this.damagePlayer(
                e.scaledAtk * phaseDmgMult,
                vfxSt,
                e.x,
                e.z,
                e,
                Boolean(e.unblockableTelegraph)
              );
            }
            e.unblockableTelegraph = false;
          }
        }
      } else {
        ringMat.opacity = 0;
        e.cooldown = Math.max(0, e.cooldown - dt);
        if (e.arch.isBoss) {
          e.specialCooldown = Math.max(0, e.specialCooldown - dt * (e.phase >= 2 ? 1.35 : 1.0));
        }

        // Global Enemy Parry Stance entry (bounded cadence + clear golden tell + audio)
        if (e.parryStanceTimer <= 0 && e.parryCooldown <= 0 && dist <= effAttackRange + 2.4) {
          const diff = computeScoreDifficultyScaling(this.progress.score);
          const pChance = Math.min(0.48, (e.arch.parryChance ?? 0.2) + diff.parryBonus);
          e.parryCooldown = (e.arch.parryCooldownBase ?? 7.0) * e.cadenceMult;
          if (Math.random() < pChance) {
            e.parryStanceTimer = e.arch.isBoss ? 0.92 : 0.78;
            this.audio.playEnemyParry(true);
            this.vfxParticles.burst(e.x, e.arch.isBoss ? 1.8 : 1.1, e.z, 0xffe680, 10, {
              speed: 2.8,
              upward: 1.6,
              life: 0.32,
            });
          }
        }

        e.saltoCd = Math.max(0, e.saltoCd - dt);
        if (e.rig && e.phase >= 2 && e.saltoCd <= 0 && dist > effAttackRange + 0.6 && dist < 12) {
          e.telegraphType = 'salto';
          e.unblockableTelegraph = false;
          e.telegraph = e.phase >= 3 ? 0.95 : 1.1;
          const b = this.currentZone?.bounds ?? { minX: -22, maxX: 22, minZ: -22, maxZ: 22 };
          const lim = (v: number, a: number, c: number) => Math.max(a + 1, Math.min(c - 1, v));
          e.salto = { x0: e.x, z0: e.z, tx: lim(px - (dx / dist) * 0.5, b.minX, b.maxX), tz: lim(pz - (dz / dist) * 0.5, b.minZ, b.maxZ), dur: e.telegraph };
          ringMat.color.setHex(colorJefe(e) ?? 0xff9b38);
        } else if (e.arch.isBoss && e.specialCooldown <= 0 && dist <= 15.0) {
          // Choose Custodian-specific signature power based on boss kind, phase & distance
          const useNova = e.phase >= 2 && (dist < 4.8 || Math.random() < 0.4);
          if (useNova) {
            e.telegraphType = 'nova';
            e.unblockableTelegraph = e.phase >= 3;
            ringMat.color.setHex(
              e.phase >= 3 ? 0xff2838 : colorJefe(e) ?? 0xff9b38
            );
          } else if (e.arch.kind === 'maren') {
            e.telegraphType = 'frost_spiral';
            e.unblockableTelegraph = false;
            ringMat.color.setHex(0x72e0ee);
          } else if (e.arch.kind === 'rey_ciego') {
            e.telegraphType = 'judgment_cross';
            e.unblockableTelegraph = false;
            ringMat.color.setHex(colorJefe(e) ?? 0xc858ff);
          } else {
            e.telegraphType = 'shards';
            e.unblockableTelegraph = false;
            ringMat.color.setHex(0xff9b38);
          }
          e.telegraph = e.phase === 3 ? 0.56 : e.phase === 2 ? 0.58 : 0.76;
        } else if (dist <= effAttackRange && e.cooldown <= 0) {
          if (e.arch.isBoss) {
            e.telegraphType = e.phase >= 2 && Math.random() < (e.phase === 3 ? 0.36 : 0.28) ? 'giro' : 'weapon_slash';
            e.cadena = 0;
            e.unblockableTelegraph = false;
            ringMat.color.setHex(colorJefe(e) ?? 0xff5a4a);
          } else {
            e.telegraphType = 'melee';
            // Elites occasionally telegraph an unblockable red heavy slam (25% chance)
            e.unblockableTelegraph = Boolean(e.arch.isElite && Math.random() < 0.25);
            ringMat.color.setHex(e.unblockableTelegraph ? 0xff1e2d : 0xd94a4a);
          }
          e.telegraph = e.arch.telegraphTime * (e.telegraphType === 'giro' ? 1.35 : e.phase === 3 ? 0.9 : e.phase === 2 ? 0.95 : 1.0);
        } else if (dist <= e.arch.aggroRange && dist > effAttackRange * 0.8) {
          e.x += (dx / dist) * e.arch.speed * speedMult * dt;
          e.z += (dz / dist) * e.arch.speed * speedMult * dt;
          e.group.position.set(e.x, 0, e.z);
        }
      }
    }
  }

  /** Enemigo que acaba de encadenar otro golpe este cuadro (para lanzar la animacion siguiente) */
  private enCadena: LiveEnemy | null = null;
  /** Enemigo cuyo turno se esta resolviendo */
  private atacante: LiveEnemy | undefined;

  private camAlza = 0;
  private readonly relojJefe = { value: 0 };

  /** Dibujo del custodio segun su fase (o la furia de Maren) */
  private vesteJefe(e: LiveEnemy): void {
    const t = this.spriteTexCache.get(atlasJefe(e.arch.kind, e.furia ? 4 : e.phase)), mat = e.spriteMesh.material as THREE.MeshStandardMaterial;
    if (!t || !e.rig) return;
    e.rig.furia = Boolean(e.furia);
    if (e.arch.kind === 'maren') mat.color.setHex(e.phase === 3 && !e.furia ? 0xd2d6de : 0xffffff); // la bata blanca no se quema
    mat.map = t;
    mat.emissiveMap = t;
    if (e.silhouetteMesh) {
      const u = (e.silhouetteMesh.material as THREE.ShaderMaterial).uniforms;
      u.uMap.value = t;
      u.uColor.value.setHex(colorJefe(e) ?? 0xff6e4a);
    }
  }

  /** Lo que desprende el cuerpo: brasas del Centinela, escarcha (o sombra) de Maren, ascuas del mandoble del Rey */
  private ardeJefe(e: LiveEnemy, dt: number): void {
    const k = e.arch.kind;
    if (!e.rig || e.phase < (k === 'centinela' ? 3 : 2)) return;
    const maren = k === 'maren', rey = k === 'rey_ciego';
    e.brasas = (e.brasas ?? 0) + dt * (e.furia ? 30 : e.phase < 3 ? 11 : maren ? 18 : 26);
    const sitios: [string, number, number][] = maren
      ? [['alaA', 0.18, 0.24], ['alaB', 0.18, 0.24], ['incensario', -0.05, 0.05], ['filo', 0, 0.06]]
      : rey ? [['filo', 0, 0.12], ['filo', 0, 0.12], ['arma', 0, 0.08], ['cabeza', 0.2, 0.12]]
      : [['cabeza', 0.16, 0.12], ['cabeza', 0.16, 0.12], ['manoB', -0.04, 0.07], ['filo', 0, 0.1]];
    while (e.brasas > 1) {
      e.brasas--;
      const [h, dy, r] = sitios[Math.floor(Math.random() * 4)], p = e.rig.punto(h);
      this.magia.soltar(maren ? (e.furia ? 'noche' : 'escarcha') : 'fuego', e.x + p.x * e.talla, 0.04 + e.aire + (p.y + dy) * e.talla, e.z + (Math.random() < 0.6 ? -0.08 : 0.12), 1, 0, maren ? 0.1 : 0.5, 0.35, r * e.talla);
    }
  }

  private updateBossRigs(dt: number): void {
    this.relojJefe.value += dt;
    for (const e of this.enemies) {
      if (e.dead) this.agoniza(e, dt);
      if (!e.rig || e.dead) continue;
      const aviso = e.telegraph > 0;
      if (aviso && (e.rigAviso ?? 0) < e.telegraph) {
        // aviso nuevo (o golpe encadenado): elige la animacion
        const t = e.telegraphType;
        const clip: BossClip = t === 'weapon_slash' ? (e.cadena === 2 && e.arch.kind === 'rey_ciego' ? 'estocada' : e.cadena % 2 === 1 ? 'reves' : e.cadena === 0 && Math.random() < 0.4 ? 'estocada' : 'tajo') : t === 'giro' || t === 'salto' || t === 'nova' || t === 'verdugo' ? t : 'conjuro';
        const rig = e.rig, dur = e.telegraph;
        if (this.enCadena === e) e.rigEspera = { clip, t: 0.16, dur: dur - 0.16 };
        else rig.preparar(clip, dur);
        this.enCadena = null;
      }
      if (e.rigEspera && (e.rigEspera.t -= dt) <= 0) {
        if (aviso) e.rig.preparar(e.rigEspera.clip, e.rigEspera.dur);
        e.rigEspera = undefined;
      }
      e.rigAviso = aviso ? e.telegraph : 0;
      const roto = hasStatus(e.statuses, 'stagger'), helado = hasStatus(e.statuses, 'frozen'), rodillas = e.phaseTransitionState === 'kneeling_voice' || e.phaseTransitionState === 'kneeling_wait';
      if (roto || rodillas) {
        e.cadena = 0;
        e.rig.cancelar();
      }
      if ((roto || helado || rodillas) && e.salto) {
        e.salto = undefined;
        e.telegraphRing.position.set(0, 0.27, 0);
      }
      if (!e.salto) e.aire = Math.max(0, e.aire - dt * 14);
      const sx = this.playerGroup.position.x - e.x, sz = this.playerGroup.position.z - e.z, sd = Math.hypot(sx, sz), sm = BOSS_CUERPO[e.phase - 1] * 0.85;
      if (sd < sm && e.aire < 0.6 && this.dodgeTimer <= 0) {
        const k = Math.min(1, dt * 12) * (sm - sd), b = this.currentZone?.bounds;
        this.playerGroup.position.x += (sd > 0.01 ? sx / sd : 0) * k;
        this.playerGroup.position.z += (sd > 0.01 ? sz / sd : 1) * k;
        if (b) {
          this.playerGroup.position.x = Math.max(b.minX, Math.min(b.maxX, this.playerGroup.position.x));
          this.playerGroup.position.z = Math.max(b.minZ, Math.min(b.maxZ, this.playerGroup.position.z));
        }
      }
      const metros = e.salto ? 0 : Math.hypot(e.x - e.antesX, e.z - e.antesZ);
      e.antesX = e.x;
      e.antesZ = e.z;
      // crece a golpes, no de forma lineal
      const meta = BOSS_TALLA[e.phase - 1], falta = meta - e.talla;
      if (Math.abs(falta) > 0.01) e.talla += falta * Math.min(1, dt * (1.1 + 2.6 * Math.max(0, Math.sin(performance.now() * 0.011))));
      e.rig.update(helado ? 0 : dt, { metros: Math.min(metros, 0.3), dirX: this.playerGroup.position.x - e.x, dirZ: this.playerGroup.position.z - e.z, talla: e.talla, fase: e.phase, estado: rodillas ? 'arrodillado' : roto ? 'aturdido' : e.parryStanceTimer > 0 ? 'guardia' : 'reposo' });
      this.ardeJefe(e, dt);
      for (const m of [e.spriteMesh, e.silhouetteMesh]) if (m) m.position.y = 0.04 + e.aire;
      if (e.shadowMesh) e.shadowMesh.scale.setScalar((e.talla / 3.6) * (1 - Math.min(0.45, e.aire * 0.1)));
      if (e.parryTellRing) {
        e.parryTellRing.position.y = e.talla * 0.45;
        e.parryTellRing.scale.setScalar(e.talla * 0.3);
      }
    }
  }

  private updateProximityPrompts(): void {
    this.nearestInteractLabel = null;
    this.nearestInteractAction = null;
    if (!this.currentZone) return;

    const px = this.playerGroup.position.x;
    const pz = this.playerGroup.position.z;

    // Check persistent glowing Custodian drops on the ground first
    for (const entry of this.liveBossDrops) {
      if (Math.hypot(px - entry.drop.x, pz - entry.drop.z) <= 2.4) {
        this.nearestInteractLabel = entry.drop.label;
        this.nearestInteractAction = () => {
          this.collectBossDrop(entry.drop);
        };
        return;
      }
    }

    // Check interactables first (skip arena NPCs hidden during active boss battles)
    const bossActive = this.hasActiveBoss();
    for (const inter of this.currentZone.interactables) {
      if (inter.isArenaNpc && bossActive) continue;
      if (Math.hypot(px - inter.x, pz - inter.z) <= inter.radius) {
        this.nearestInteractLabel = inter.label;
        this.nearestInteractAction = () => {
          if (inter.chestWeapon) {
            if (!this.progress.unlockedWeapons.includes(inter.chestWeapon)) {
              this.progress.unlockedWeapons.push(inter.chestWeapon);
              this.progress.score += 300;
              this.progress.journalNotes.push(
                'Colmillo de Escarcha obtenido: Reliquia hallada junto al Sendero del Molino.'
              );
              this.audio.sfx('heal');
              this.hud.toast('¡Obtienes Colmillo de Escarcha!', 2.6);
              this.hud.enqueueAcquisitionPopup(buildWeaponAcquisitionPayload(inter.chestWeapon));
              inter.label = 'Altar helado (Colmillo ya recogido)';
              this.refreshQuestMarkers();
              void saveProgress(this.snapshotProgress());
            } else {
              this.hud.toast('Ya llevas Colmillo de Escarcha en tu equipo.', 1.8);
            }
          } else if (inter.dialogueId) {
            this.openDialogue(inter.dialogueId);
          }
        };
        return;
      }
    }

    // Check portals (enforcing gate.* and key-item progression gates)
    for (const portal of this.currentZone.portals) {
      if (Math.hypot(px - portal.x, pz - portal.z) <= portal.radius) {
        const gateUnlocked = portal.gateId
          ? evaluateGateUnlocked(portal.gateId, this.progress)
          : !portal.requiresKeyItem || (this.progress.inventory[portal.requiresKeyItem] ?? 0) > 0;
        if (!gateUnlocked) {
          const reqKey = portal.requiresKeyItem;
          const keyName = reqKey ? ITEMS[reqKey]?.name ?? 'Objeto Clave' : portal.gateId ?? 'Sello';
          this.nearestInteractLabel = `Sellado · ${portal.gateId ? `Requiere ${keyName}` : keyName}`;
          this.nearestInteractAction = () => {
            this.audio.uiSfx('cancel');
            this.hud.toast(portal.lockedReason ?? `Paso sellado: requiere ${keyName} para avanzar.`, 2.8);
          };
          return;
        }
        this.nearestInteractLabel = portal.label;
        this.nearestInteractAction = () => {
          this.loadZone(portal.targetZone, portal.targetX, portal.targetZ);
        };
        return;
      }
    }
  }

  /** Resolucion interna: si no llega a 50 fps prueba un escalon menos, y solo se lo queda si de verdad gana fluidez. */
  private calidad = 1;
  private msMedio = 16.7;
  private calidadEspera = 4;
  private msAntes = 0;
  private cuadro = false;
  private ajustaCalidad(dt: number): void {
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

  private loop(time: number): void {
    requestAnimationFrame((t) => this.loop(t));
    this.timer.update(time);
    if (this.screen === 'playing') this.ajustaCalidad(this.timer.getDelta());
    this.magia.escala(this.renderer.domElement.height * this.calidad);
    const dt = Math.min(this.timer.getDelta(), 0.05);
    this.stepSimulation(dt);
    // con la calidad bajada, las sombras se rehacen un cuadro si y otro no
    this.renderer.shadowMap.autoUpdate = this.calidad >= 1 || (this.cuadro = !this.cuadro);
    this.postfx.composer.render();
  }

  private registerWindowGame(): void {
    const self = this;
    window.game = {
      get state() {
        const defeated =
          (self.progress.bossesDefeated.centinela ? 1 : 0) +
          (self.progress.bossesDefeated.maren ? 1 : 0) +
          (self.progress.bossesDefeated.rey_ciego ? 1 : 0);
        const ab = self.getActiveBoss();
        const diff = computeScoreDifficultyScaling(self.progress.score);
        const comboBonusPct = self.hitComboCount >= 2 ? Math.min(40, self.hitComboCount * 4) : 0;
        return {
          screen: self.screen,
          score: self.progress.score,
          lives: Math.max(0, Math.ceil(self.progress.hp)),
          zone: self.progress.zone,
          hp: Math.ceil(self.progress.hp),
          maxHp: self.progress.maxHp,
          atb: Number(self.progress.atb.toFixed(2)),
          coins: self.progress.coins,
          millToll: self.progress.millToll,
          bossesDefeated: defeated,
          prioritizedQuestId: getPrioritizedQuest(self.progress)?.id ?? null,
          activeMainQuestId: getActiveMainQuest(self.progress)?.id ?? null,
          activeSideQuestId: getActiveSideQuest(self.progress)?.id ?? null,
          activeBoss: ab
            ? {
                name: ab.arch.name,
                hp: Math.max(0, Math.ceil(ab.hp)),
                maxHp: ab.maxHp,
                phase: ab.phase,
                weakness: ab.arch.weaknessLabel,
              }
            : null,
          calidad: Number(self.calidad.toFixed(2)),
          attackReady: self.attackCooldown <= 0.02,
          cadena: self.cadena,
          player: {
            x: Number(self.playerGroup.position.x.toFixed(2)),
            y: Number(self.playerGroup.position.y.toFixed(2)),
            z: Number(self.playerGroup.position.z.toFixed(2)),
          },
          stormActive: self.stormActive,
          weather: self.weather,
          worldTimeHours: Number(self.progress.worldTimeHours.toFixed(2)),
          timePhase: self.getTimePhaseLabel(),
          timeScale: self.timeScale,
          fontScale: self.hud.getFontScale(),
          cameraDistance: self.cameraDistancePercent,
          dofIntensity: self.dofIntensityPercent,
          audioMuted: self.audio.isMuted(),
          musicVolume: self.musicVolumePercent,
          voiceVolume: self.voiceVolumePercent,
          uiSfxEnabled: self.uiSfxEnabled,
          uiSfxVolume: self.uiSfxVolumePercent,
          sfxVolume: self.sfxVolumePercent,
          acquisitionPopupOpen: self.hud.isAcquisitionPopupOpen(),
          elementalAdvantageTimer: Number(self.frostDiscountTimer.toFixed(2)),
          perfectDodgeSlowMo: Number(self.perfectDodgeSlowMo.toFixed(2)),
          discoveredRooms: [...(self.progress.discoveredRooms ?? ['vado_ceniza'])],
          unlockedFastTravelPois: [...(self.progress.unlockedFastTravelPois ?? ['poi_vado_plaza'])],
          inputBindings: inputProfile.getProfileSnapshot().bindings,
          menuRepeatDelayMs: inputProfile.menu_repeat_delay_ms,
          shieldActiveTimer: Number(self.shieldActiveTimer.toFixed(2)),
          shieldCooldownTimer: Number(self.shieldCooldownTimer.toFixed(2)),
          shieldPoise: Math.round(self.shieldPoise),
          comboHits: self.hitComboCount,
          comboBonusPct,
          difficultyScale: diff.hpMult,
          equipmentIP: calculateEquipmentIP({
            atk: self.getStats().atk,
            mag: self.getStats().mag,
            def: self.getStats().def,
            hp: self.progress.maxHp,
            spd: Math.round(self.getStats().spd),
          }),
          maxAtb: self.maxAtb,
        };
      },
      sim(seconds: number) {
        const steps = Math.max(1, Math.round(seconds * 60));
        for (let i = 0; i < steps; i++) {
          self.stepSimulation(1 / 60);
        }
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
      },
      estiloMundo(id?: EstiloMundo) {
        return id ? self.cambiaEstilo(id) : self.estilo;
      },
      debugBoss(fase: number, accion?: string) {
        const b = self.enemies.find((e) => e.rig && !e.dead);
        if (!b) return null;
        if (fase && fase !== b.phase) {
          if (fase >= 2 && b.phase === 1) {
            b.maxHp = b.hp = b.maxHp * 2;
          }
          b.phase = fase as 1 | 2 | 3;
          b.talla = BOSS_TALLA[fase - 1];
          b.furia = false;
          self.vesteJefe(b);
        }
        if (accion === 'muerte') { b.phase = 3; b.invulnerable = false; b.phaseTransitionState = 'none'; }
        if (accion === 'arrodillado' || accion === 'muerte') self.damageEnemy(b, b.hp + 9999, 'crystal');
        else if (accion === 'furia') b.hp = b.maxHp * 0.149;
        else if (accion) {
          b.telegraph = 0.75;
          b.rigAviso = 0;
          b.rigEspera = undefined;
          b.cadena = 0;
          b.unblockableTelegraph = false;
          (b.telegraphRing.material as THREE.MeshBasicMaterial).color.setHex(colorJefe(b) ?? 0xff5a4a);
          b.telegraphType = accion as typeof b.telegraphType;
          if (accion === 'salto') b.salto = { x0: b.x, z0: b.z, tx: self.playerGroup.position.x, tz: self.playerGroup.position.z, dur: 0.75 };
        }
        return { furia: Boolean(b.furia), fase: b.phase, talla: +b.talla.toFixed(2), aviso: b.telegraph, tipo: b.telegraphType, cadena: b.cadena, roto: hasStatus(b.statuses, 'stagger'), x: b.x, z: b.z, vida: b.hp / b.maxHp, estados: b.statuses.map((s) => s.type), carga: Math.round(b.cargaArma ?? 0), transicion: b.phaseTransitionState ?? 'none' };
      },
      restoreHealth() {
        self.progress.hp = self.progress.maxHp;
      },
      equipa(weapon: WeaponId, armor?: ArmorId) {
        self.progress.equippedWeapon = weapon;
        if (armor) self.progress.equippedArmor = armor;
        self.applyEquippedArmorSprite();
      },
      /** Combate de prueba contra el custodio de una zona, aunque ya este vencido */
      combate(zone: ZoneId, x: number, z: number) {
        self.progress.bossesDefeated = { centinela: false, maren: false, rey_ciego: false };
        self.progress.pendingBossDrops = [];
        self.progress.atb = 3;
        self.diferidos = [];
        self.loadZone(zone, x, z);
      },
      danoJefe(frac: number) {
        const b = self.getActiveBoss();
        if (b && !b.invulnerable) b.hp = Math.max(1, Math.min(b.hp, b.maxHp * frac));
      },
      /** Solo para medir en tools/pruebas */
      get interno(): unknown {
        return self;
      },
      cargaAtb() {
        self.progress.atb = self.maxAtb;
      },
      teleport(zone: ZoneId, x = 0, z = 5.5) {
        self.loadZone(zone, x, z);
      },
      setFontScale(percent: number) {
        const clamped = clampFontScale(percent);
        self.hud.applyFontScale(clamped);
        self.persistSettings();
      },
      setCameraDistance(percent: number) {
        const clamped = clampCameraDistance(percent);
        self.cameraDistancePercent = clamped;
        self.hud.applyCameraDistance(clamped);
        self.persistSettings();
      },
      setDofIntensity(percent: number) {
        const clamped = clampDofIntensity(percent);
        self.dofIntensityPercent = clamped;
        self.postfx.setDofIntensity(clamped);
        self.hud.applyDofIntensity(clamped);
        self.persistSettings();
      },
      setTimeScale(scale: number) {
        const clamped = clampTimeScale(scale);
        self.timeScale = clamped;
        self.hud.applyTimeScale(clamped);
        self.persistSettings();
      },
      setWorldTime(hours: number) {
        if (!Number.isFinite(hours)) return;
        self.progress.worldTimeHours = ((hours % 24) + 24) % 24;
        self.updateQuartzStorm(0.016);
      },
      setMusicVolume(percent: number) {
        const clamped = clampMusicVolume(percent);
        self.musicVolumePercent = clamped;
        self.audio.setMusicVolume(clamped);
        self.hud.applyMusicVolume(clamped);
        self.persistSettings();
      },
      setVoiceVolume(percent: number) {
        const clamped = clampVoiceVolume(percent);
        self.voiceVolumePercent = clamped;
        self.audio.setVoiceVolume(clamped);
        self.hud.applyVoiceVolume(clamped);
        self.persistSettings();
      },
      setUiSfxEnabled(enabled: boolean) {
        self.uiSfxEnabled = Boolean(enabled);
        self.audio.setUiSfxEnabled(self.uiSfxEnabled);
        self.hud.applyUiSfxEnabled(self.uiSfxEnabled);
        self.persistSettings();
      },
      setUiSfxVolume(percent: number) {
        const clamped = clampUiSfxVolume(percent);
        self.uiSfxVolumePercent = clamped;
        self.audio.setUiSfxVolume(clamped);
        self.hud.applyUiSfxVolume(clamped);
        self.persistSettings();
      },
      setSfxVolume(percent: number) {
        const clamped = clampSfxVolume(percent);
        self.sfxVolumePercent = clamped;
        self.audio.setSfxVolume(clamped);
        self.hud.applySfxVolume(clamped);
        self.persistSettings();
      },
      getAudioMix() {
        return self.audio.getMixSnapshot();
      },
      previewAcquisitionPopup(id: string) {
        const payload =
          buildItemAcquisitionPayload(id) ??
          buildWeaponAcquisitionPayload(id as WeaponId) ??
          buildEquipmentAcquisitionPayload(id as ArmorId | AccessoryId);
        if (payload) {
          self.hud.enqueueAcquisitionPopup(payload);
        }
      },
      openMenuTab(tab: MenuTabId) {
        self.openMenu(tab, self.screen === 'title');
      },
      openMap() {
        self.openMenu('map', self.screen === 'title');
      },
      openShop(shopId: 'shop_vado' | 'shop_alto_sello') {
        self.openShop(shopId);
      },
      craftRecipe(recipeId: string) {
        return self.craftRecipe(recipeId);
      },
      prioritizeQuest(questId: string) {
        self.prioritizeQuest(questId);
      },
      previewEnding(endingId: EndingId) {
        self.screen = 'ending';
        self.updateTouchControls();
        self.audio.playBgm('title', 1200);
        self.audio.playEndingVoice(endingId);
        self.hud.showEnding(endingId, self.progress.score);
      },
      previewStatus(target: 'player' | 'boss' | 'enemy', status: StatusType, duration = 6.0) {
        if (target === 'player') {
          applyStatus(self.playerStatuses, status, duration);
          self.playerStatusParticles.syncStatuses(self.playerStatuses);
          self.playerStatusParticles.triggerTickBurst(status, 6);
        } else if (target === 'boss') {
          const boss = self.getActiveBoss();
          if (boss) {
            applyStatus(boss.statuses, status, duration);
            boss.statusParticles?.syncStatuses(boss.statuses);
            boss.statusParticles?.triggerTickBurst(status, 10);
          }
        } else {
          const en = self.enemies.find((e) => !e.dead);
          if (en) {
            applyStatus(en.statuses, status, duration);
            en.statusParticles?.syncStatuses(en.statuses);
            en.statusParticles?.triggerTickBurst(status, 6);
          }
        }
      },
      previewPerfectDodge() {
        const attacker = self.enemies.find((e) => !e.dead);
        self.triggerPerfectDodge(attacker);
      },
      previewDialogue(nodeId: string) {
        if (self.screen === 'title') {
          self.hud.showTitle(false);
        }
        self.openDialogue(nodeId);
      },
      getGlyphForAction(actionName: string) {
        return inputProfile.get_glyph_for_action(actionName as GameActionId);
      },
      getActionForButton(buttonId: string) {
        return inputProfile.get_action_for_button(buttonId as PsButtonId);
      },
    };
  }
}

const app = new JuramentoGame();
void app.boot();
