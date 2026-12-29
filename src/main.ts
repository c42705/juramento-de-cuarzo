import { t as _t } from './i18n/index';
import { compruebaRush, empiezaRush, sale as saleRush, type Rush } from './juego/bossRush';
import type { Marca } from './juego/nocturnos';
import { empiezaTutorial, type Practica } from './juego/practica';
import * as THREE from 'three';
import { aperturaActiva, reproduceApertura } from './ui/apertura';
import { SelaRig } from './systems/selaRig';
import { ImpactVfx } from './systems/impactVfx';
import { RelampagoVfx } from './systems/relampagoVfx';
import { setTouchControls } from '@pillowfort/web-kit/platform';
import { GameAudio } from './systems/audio';
import { aplicaHtml, esIdiomaVisible, idiomaActual, idiomaInicial, setIdioma } from './i18n';
import type { LiveEnemy } from './systems/combat';
import { playerEconomy } from './systems/economy';
import { createPostFx, type PostFxRig } from './systems/postfx';
import { bindAutoSave, saveProgress, clampCameraDistance, clampDofIntensity, clampFontScale, clampMusicVolume, clampPostFxLevel, clampSfxVolume, clampTimeScale, clampUiSfxVolume, clampVoiceVolume, clearProgress, createDefaultProgress, loadProgress, loadSettings, saveSettings } from './systems/storage';
import { StatusParticleRig, type StatusParticleTextures } from './systems/statusParticles';
import { ESTILO_INICIAL, type EstiloMundo } from './data/estilos';
import { cargaMaxDe } from './systems/equipos';
import { ESQUIVA_SLOW_NORMAL } from './systems/nivel';
import { NPC_PATRULLAN } from './data/npcPatrulla';
import { ParticleVfxSystem } from './systems/vfx';
import { AscuaVfx } from './systems/ascuaVfx';
import { ShieldVfx } from './systems/shieldVfx';
import type { PendingBossDrop, PersistentProgress, PostFxLevel, ScreenMode, StatusInstance, WeaponId, WeatherType } from './types';
import { GameHUD } from './ui/hud';
import type { Pulso } from './data/combos';
import { LegendVfx } from './systems/legendVfx';
import { creaProyectil, liberaProyectil } from './systems/proyectiles';
import { ComboGuia } from './ui/comboGuia';
import { BotonArte } from './ui/botonArte';
import { estadoFundido } from './ui/fundido';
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
import { estadoAltarInicial, sesionAltarVacia, type EstadoAltar, type SesionAltar } from './juego/altarHelado';
import { grietaSesionVacia, type GrietaSesion } from './juego/capillaGrieta';

import * as mainBoot from './mainBoot';
import * as mainExtra from './mainExtra';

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
materialesPrecalentados: THREE.Material[] = [];
/** true cuando termina la tanda de materiales que se prepara con el titulo ya en pantalla */
todoPrecalentado = false;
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
playerGroup = new THREE.Group();
readonly rig = new SelaRig();
readonly selaTex: THREE.Texture = this.rig.texture;
readonly impactVfx = new ImpactVfx(GROUNDED_BILLBOARD_Q);
readonly magia = new LegendVfx(GROUNDED_BILLBOARD_Q);
readonly relampago = new RelampagoVfx();
readonly guia = new ComboGuia();
readonly botonArte = new BotonArte(() => { if (this.screen === 'playing' && estadoFundido() !== 'salir') this.arteLegendario(); });
cadena = '';
pulso: Pulso = 'd';
contraTimer = 0;
arteCd = 0;
zoomGolpe = 0;
diferidos: { t: number; f: () => void }[] = [];
attackBuffer = 0;
playerMoved = 0;
selaMesh!: THREE.Mesh;
selaSilhouetteMesh!: THREE.Mesh;
selaSilMat!: THREE.ShaderMaterial;
chargeRing!: THREE.Mesh;
readonly escudo = new ShieldVfx();
readonly ascua = new AscuaVfx();
playerDirRow = 0;
playerFacing = new THREE.Vector2(0, 1);
walkAnimTime = 0;
stepSoundTimer = 0;
readonly velSela = new THREE.Vector2();
readonly tmpVel = new THREE.Vector2();
readonly ladeo = new THREE.Vector2();
playerKbVx = 0;
playerKbVz = 0;
playerFlashTimer = 0;
playerFlashColor = 0xff4444;
keys = new Set<string>();
attackHeld = false;
practica: Practica | null = null;
calmaTutorial = 0;
/** Especiales de arma pendientes de explicar por primera vez, por orden de equipo */
avisosEspecialPendientes: WeaponId[] = [];
rush: Rush | null = null;
marcas: Marca[] = [];
chargeTime = 0;
comboResetTimer = 0;
hitComboCount = 0;
ecoEstoque = 0;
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
slowMoDur: number = ESQUIVA_SLOW_NORMAL.dur;
slowMoMin: number = ESQUIVA_SLOW_NORMAL.min;
slowMoMesetaFrac: number = ESQUIVA_SLOW_NORMAL.mesetaFrac;
frostDiscountTimer = 0;
iceWallDefTimer = 0;
get maxAtb(): number {
  return cargaMaxDe(this.progress);
}
/** Frena el tiempo. `resta` menor que la duracion del perfil entra a media curva; un freno normal no recorta uno de Ojos Abiertos. */
fijaSlowMo(resta: number, perfil: { dur: number; min: number; mesetaFrac: number } = ESQUIVA_SLOW_NORMAL): void {
  if (perfil === ESQUIVA_SLOW_NORMAL && this.slowMoDur > perfil.dur && this.perfectDodgeSlowMo > resta) return;
  this.perfectDodgeSlowMo = resta;
  this.slowMoDur = perfil.dur;
  this.slowMoMin = perfil.min;
  this.slowMoMesetaFrac = perfil.mesetaFrac;
}
imbuedAttackReady = false;
hitstopTimer = 0;
shakeTimer = 0;
caidaMuerte = 0;
derrotaPedida = false;
renacer = 0;
campoAscua = 0;
playerStatuses: StatusInstance[] = [];
statusProtection: Partial<Record<import('./types').StatusType, number>> = {};
stoneTimer = 0;
staggerBlock = 0;
staggerImmune = 0;
lastAtbSegment = 1;
weather: WeatherType = 'despejado';
stormClock = 0;
stormActive = false;
stormPoints!: THREE.Points;
rainLines!: THREE.LineSegments;
timeScale = 1;
lanternNightMult = 1.0;
activeDialogueId: string | null = null;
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
stageW = 0;
stageH = 0;
esperaGrafica = 0;
contextoPerdido = false;
alVolverGrafica: (() => void) | null = null;
rescate: string | null = null;
graficaJusta = false;
pausaPrevia = false;
estilo: EstiloMundo = ESTILO_INICIAL;
mazSesion = mazmorra.sesionMaz();
mazGuardas = false;
altar: EstadoAltar = estadoAltarInicial();
altarSesion: SesionAltar = sesionAltarVacia();
grietaSesion: GrietaSesion = grietaSesionVacia();
readonly escenarios = new Map<EstiloMundo, Promise<Scenery>>();
startingGame = false;
cargaDiferida: Promise<void> | null = null;
gamepadModifier: 'none' | 'skills' | 'items' = 'none';
menuHeldDirX = 0;
menuHeldDirY = 0;
kbNavCooldown = 0;
prevStickDirX = 0;
prevStickDirY = 0;
colorGuia = 0;
formaClima = { value: 0 };
climaPintado: WeatherType | null = null;
enCadena: LiveEnemy | null = null;
turnoBicho = 0;
avisoEscudo = false;
atacante: LiveEnemy | undefined;
camAlza = 0;
camFachadaT = 0;
camFachada = 0;
readonly relojJefe = { value: 0 };
calidad = 1;
msMedio = 16.7;
calidadEspera = 4;
msAntes = 0;
cuadro = false;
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

  boot = mainBoot.boot;
  measureStageSize = mainExtra.measureStageSize;
  getStageSize = mainExtra.getStageSize;
  initRenderer = mainExtra.initRenderer;
  rescataGrafica = mainExtra.rescataGrafica;
  onResize = mainExtra.onResize;
  loadTexture = mainExtra.loadTexture;
  startGame = mainExtra.startGame;
  updateTouchControls = mainExtra.updateTouchControls;
  snapshotProgress = mainExtra.snapshotProgress;
  ajustaCalidad = mainExtra.ajustaCalidad;
  loop = mainExtra.loop;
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
