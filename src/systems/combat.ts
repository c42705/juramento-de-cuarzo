import type { BossClip } from '../data/jefesLibreto';
import type { JefeRig } from './jefeRig';
import type { BichoRig } from './bichoRig';
import * as THREE from 'three';
import type { ElementType, StatusInstance, StatusType } from '../types';
import type { StatusParticleRig } from './statusParticles';
import type { EnemyLootTier } from './lootTable';

export type EnemyKind =
  | 'errante'
  | 'sabueso'
  | 'acolito'
  | 'errante_ceniza'
  | 'vigia_escarcha'
  | 'sabueso_tormenta'
  | 'acolito_inquisidor'
  | 'minero'
  | 'capataz'
  | 'guardian'
  | 'lenador'
  | 'talador'
  | 'garza'
  | 'garza_vieja'
  | 'garza_blanca'
  | 'mastin_brasas'
  | 'confesor_pendulo'
  | 'centinela'
  | 'maren'
  | 'rey_ciego';

export interface EnemyArchetype {
  kind: EnemyKind;
  name: string;
  custodianTitle?: string;
  phaseNames?: [string, string, string];
  bossTierMult?: number;
  spritePath: string;
  awakenedSpritePath?: string;
  tintHex?: number;
  scale: number;
  maxHp: number;
  atk: number;
  speed: number;
  attackRange: number;
  aggroRange: number;
  attackCooldown: number;
  telegraphTime: number;
  element: ElementType;
  weakness: ElementType;
  weaknessLabel: string;
  lootTier: EnemyLootTier;
  enemyTier: 1 | 2 | 3;
  coins: number;
  score: number;
  isBoss: boolean;
  isElite?: boolean;
  inflictsStatus?: StatusType;
  selfHaste?: boolean;
  parryChance?: number;
  parryCooldownBase?: number;
  overloadTime?: number;
  weaponAttackName?: string;
  weaponColor?: number;
}

export const ENEMY_ARCHETYPES: Record<EnemyKind, EnemyArchetype> = {
  errante: {
    kind: 'errante',
    name: 'Errante de Cuarzo',
    spritePath: 'assets/sprites/enemy_errante.png',
    scale: 2.15,
    maxHp: 72,
    atk: 13,
    speed: 2.5,
    attackRange: 1.8,
    aggroRange: 9.0,
    attackCooldown: 1.8,
    telegraphTime: 0.55,
    element: 'frost',
    weakness: 'fire',
    weaknessLabel: 'Fuego',
    lootTier: 'minor',
    enemyTier: 1,
    coins: 2,
    score: 120,
    isBoss: false,
    parryChance: 0.22,
    parryCooldownBase: 7.5,
  },
  sabueso: {
    kind: 'sabueso',
    name: 'Sabueso de Ceniza',
    spritePath: 'assets/sprites/enemy_sabueso.png',
    scale: 1.9,
    maxHp: 56,
    atk: 11,
    speed: 3.6,
    attackRange: 1.65,
    aggroRange: 9.5,
    attackCooldown: 1.45,
    telegraphTime: 0.45,
    element: 'fire',
    weakness: 'lightning',
    weaknessLabel: 'Tormenta',
    lootTier: 'minor',
    enemyTier: 1,
    coins: 2,
    score: 100,
    isBoss: false,
    inflictsStatus: 'burn',
    parryChance: 0.18,
    parryCooldownBase: 8.2,
  },
  acolito: {
    kind: 'acolito',
    name: 'Acólito del Sello',
    spritePath: 'assets/sprites/enemy_acolito.png',
    scale: 2.15,
    maxHp: 88,
    atk: 15,
    speed: 2.4,
    attackRange: 2.3,
    aggroRange: 9.5,
    attackCooldown: 2.0,
    telegraphTime: 0.6,
    element: 'crystal',
    weakness: 'night',
    weaknessLabel: 'Sombra',
    lootTier: 'skirmisher',
    enemyTier: 2,
    coins: 4,
    score: 150,
    isBoss: false,
    inflictsStatus: 'marked',
    parryChance: 0.26,
    parryCooldownBase: 6.8,
  },
  errante_ceniza: {
    kind: 'errante_ceniza',
    name: 'Errante de Brasa',
    spritePath: 'assets/sprites/enemy_errante.png',
    scale: 2.35,
    maxHp: 118,
    atk: 16,
    speed: 2.45,
    attackRange: 2.05,
    aggroRange: 9.8,
    attackCooldown: 1.75,
    telegraphTime: 0.56,
    element: 'fire',
    weakness: 'lightning',
    weaknessLabel: 'Tormenta',
    lootTier: 'elite',
    enemyTier: 3,
    coins: 9,
    score: 190,
    isBoss: false,
    isElite: true,
    inflictsStatus: 'stagger',
    parryChance: 0.32,
    parryCooldownBase: 5.8,
  },
  vigia_escarcha: {
    kind: 'vigia_escarcha',
    name: 'Vigía Glacial',
    spritePath: 'assets/sprites/enemy_acolito.png',
    scale: 2.28,
    maxHp: 110,
    atk: 15,
    speed: 2.55,
    attackRange: 2.35,
    aggroRange: 10.0,
    attackCooldown: 1.85,
    telegraphTime: 0.54,
    element: 'frost',
    weakness: 'fire',
    weaknessLabel: 'Fuego',
    lootTier: 'elite',
    enemyTier: 3,
    coins: 9,
    score: 210,
    isBoss: false,
    isElite: true,
    inflictsStatus: 'chill',
    parryChance: 0.3,
    parryCooldownBase: 6.0,
  },
  sabueso_tormenta: {
    kind: 'sabueso_tormenta',
    name: 'Sabueso de Tormenta',
    spritePath: 'assets/sprites/enemy_sabueso.png',
    scale: 2.05,
    maxHp: 82,
    atk: 14,
    speed: 4.1,
    attackRange: 1.85,
    aggroRange: 10.5,
    attackCooldown: 1.32,
    telegraphTime: 0.44,
    element: 'lightning',
    weakness: 'frost',
    weaknessLabel: 'Escarcha',
    lootTier: 'skirmisher',
    enemyTier: 2,
    coins: 5,
    score: 175,
    isBoss: false,
    inflictsStatus: 'frozen',
    selfHaste: true,
    parryChance: 0.24,
    parryCooldownBase: 6.5,
  },
  acolito_inquisidor: {
    kind: 'acolito_inquisidor',
    name: 'Inquisidor del Sello',
    spritePath: 'assets/sprites/enemy_acolito.png',
    scale: 2.45,
    maxHp: 145,
    atk: 19,
    speed: 2.85,
    attackRange: 2.55,
    aggroRange: 11.0,
    attackCooldown: 1.65,
    telegraphTime: 0.52,
    element: 'night',
    weakness: 'crystal',
    weaknessLabel: 'Cuarzo',
    lootTier: 'elite',
    enemyTier: 3,
    coins: 10,
    score: 280,
    isBoss: false,
    isElite: true,
    inflictsStatus: 'marked',
    selfHaste: true,
    parryChance: 0.36,
    parryCooldownBase: 5.2,
  },
  minero: {
    kind: 'minero',
    name: 'Minero Cristalizado',
    spritePath: 'assets/sprites/enemy_errante.png',
    scale: 2.6,
    maxHp: 128,
    atk: 17,
    speed: 1.75,
    attackRange: 2.35,
    aggroRange: 9,
    attackCooldown: 2.25,
    telegraphTime: 0.78,
    element: 'crystal',
    weakness: 'night',
    weaknessLabel: 'Sombra',
    lootTier: 'skirmisher',
    enemyTier: 2,
    coins: 6,
    score: 180,
    isBoss: false,
    inflictsStatus: 'marked',
    parryChance: 0.1,
    parryCooldownBase: 9,
  },
  capataz: {
    kind: 'capataz',
    name: 'Capataz Cristalizado',
    spritePath: 'assets/sprites/enemy_errante.png',
    scale: 2.85,
    maxHp: 186,
    atk: 20,
    speed: 1.65,
    attackRange: 2.5,
    aggroRange: 9.5,
    attackCooldown: 2.1,
    telegraphTime: 0.8,
    element: 'crystal',
    weakness: 'night',
    weaknessLabel: 'Sombra',
    lootTier: 'elite',
    enemyTier: 3,
    coins: 10,
    score: 270,
    isBoss: false,
    isElite: true,
    inflictsStatus: 'stagger',
    parryChance: 0.14,
    parryCooldownBase: 8,
  },
  guardian: {
    kind: 'guardian',
    name: 'Guardián Congelado',
    spritePath: 'assets/sprites/enemy_errante.png',
    scale: 2.7,
    maxHp: 142,
    atk: 17,
    speed: 2.05,
    attackRange: 2.6,
    aggroRange: 9.5,
    attackCooldown: 2.0,
    telegraphTime: 0.66,
    element: 'frost',
    weakness: 'fire',
    weaknessLabel: 'Fuego',
    lootTier: 'elite',
    enemyTier: 3,
    coins: 10,
    score: 260,
    isBoss: false,
    isElite: true,
    inflictsStatus: 'chill',
    parryChance: 0.2,
    parryCooldownBase: 7.5,
  },
  lenador: {
    kind: 'lenador',
    name: 'Leñador de Piedra',
    spritePath: 'assets/sprites/enemy_errante.png',
    scale: 2.75,
    maxHp: 122,
    atk: 17,
    speed: 2.0,
    attackRange: 2.4,
    aggroRange: 9.5,
    attackCooldown: 2.0,
    telegraphTime: 0.68,
    element: 'physical',
    weakness: 'fire',
    weaknessLabel: 'Fuego',
    lootTier: 'skirmisher',
    enemyTier: 2,
    coins: 6,
    score: 180,
    isBoss: false,
    parryChance: 0.16,
    parryCooldownBase: 8,
  },
  talador: {
    kind: 'talador',
    name: 'Talador Centenario',
    spritePath: 'assets/sprites/enemy_errante.png',
    scale: 2.75,
    maxHp: 174,
    atk: 20,
    speed: 2.1,
    attackRange: 2.55,
    aggroRange: 10,
    attackCooldown: 1.85,
    telegraphTime: 0.66,
    element: 'physical',
    weakness: 'fire',
    weaknessLabel: 'Fuego',
    lootTier: 'elite',
    enemyTier: 3,
    coins: 10,
    score: 270,
    isBoss: false,
    isElite: true,
    inflictsStatus: 'burn',
    parryChance: 0.22,
    parryCooldownBase: 7,
  },
  garza: {
    kind: 'garza',
    name: 'Garza de Sal',
    spritePath: 'assets/sprites/enemy_errante.png',
    scale: 2.6,
    maxHp: 76,
    atk: 14,
    speed: 3.1,
    attackRange: 2.55,
    aggroRange: 10.5,
    attackCooldown: 1.6,
    telegraphTime: 0.5,
    element: 'physical',
    weakness: 'lightning',
    weaknessLabel: 'Tormenta',
    lootTier: 'skirmisher',
    enemyTier: 2,
    coins: 5,
    score: 170,
    isBoss: false,
    parryChance: 0.12,
    parryCooldownBase: 8.5,
  },
  garza_vieja: {
    kind: 'garza_vieja',
    name: 'Garza Centenaria',
    spritePath: 'assets/sprites/enemy_errante.png',
    scale: 2.75,
    maxHp: 112,
    atk: 17,
    speed: 3.0,
    attackRange: 2.8,
    aggroRange: 11,
    attackCooldown: 1.5,
    telegraphTime: 0.48,
    element: 'physical',
    weakness: 'lightning',
    weaknessLabel: 'Tormenta',
    lootTier: 'elite',
    enemyTier: 3,
    coins: 9,
    score: 240,
    isBoss: false,
    isElite: true,
    inflictsStatus: 'marked',
    parryChance: 0.18,
    parryCooldownBase: 7.5,
  },
  garza_blanca: {
    kind: 'garza_blanca',
    name: 'Garza Blanca del Salar',
    spritePath: 'assets/sprites/enemy_errante.png',
    scale: 3.6,
    maxHp: 4800,
    atk: 15,
    speed: 3.0,
    attackRange: 2.8,
    aggroRange: 11,
    attackCooldown: 1.5,
    telegraphTime: 0.48,
    element: 'physical',
    weakness: 'lightning',
    weaknessLabel: 'Tormenta',
    lootTier: 'elite',
    enemyTier: 3,
    coins: 9,
    score: 240,
    isBoss: false,
    isElite: true,
    parryChance: 0.18,
    parryCooldownBase: 7.5,
  },
  mastin_brasas: {
    kind: 'mastin_brasas',
    name: 'Mastín de Brasas',
    spritePath: 'assets/sprites/enemy_sabueso.png',
    scale: 3.1,
    maxHp: 5400,
    atk: 17,
    speed: 3.6,
    attackRange: 1.65,
    aggroRange: 9.5,
    attackCooldown: 1.45,
    telegraphTime: 0.45,
    element: 'fire',
    weakness: 'frost',
    weaknessLabel: 'Escarcha',
    lootTier: 'elite',
    enemyTier: 3,
    coins: 10,
    score: 270,
    isBoss: false,
    isElite: true,
    inflictsStatus: 'burn',
    parryChance: 0.18,
    parryCooldownBase: 8.2,
  },
  confesor_pendulo: {
    kind: 'confesor_pendulo',
    name: 'Confesor del Péndulo',
    spritePath: 'assets/sprites/enemy_acolito.png',
    scale: 3.3,
    maxHp: 6000,
    atk: 19,
    speed: 2.85,
    attackRange: 2.55,
    aggroRange: 11,
    attackCooldown: 1.65,
    telegraphTime: 0.52,
    element: 'frost',
    weakness: 'fire',
    weaknessLabel: 'Fuego',
    lootTier: 'elite',
    enemyTier: 3,
    coins: 10,
    score: 280,
    isBoss: false,
    isElite: true,
    parryChance: 0.36,
    parryCooldownBase: 5.2,
  },
  centinela: {
    kind: 'centinela',
    name: 'Centinela de Cuarzo',
    custodianTitle: 'Primer Custodio · La Vigilia',
    phaseNames: ['Fase I · Vigilia de Ámbar', 'Fase II · Furia de Brasas', 'Fase III · Ruptura de Cuarzo'],
    bossTierMult: 1.0,
    spritePath: 'assets/sprites/boss_centinela.png',
    awakenedSpritePath: 'assets/sprites/boss_centinela_awakened.png',
    scale: 4.1, // +25% larger base size
    maxHp: 720,
    atk: 20,
    speed: 3.55,
    attackRange: 3.35,
    aggroRange: 19.0,
    attackCooldown: 1.55,
    telegraphTime: 0.58,
    element: 'fire',
    weakness: 'lightning',
    weaknessLabel: 'Tormenta / Escarcha',
    lootTier: 'custodian',
    enemyTier: 3,
    coins: 10,
    score: 800,
    isBoss: true,
    inflictsStatus: 'burn',
    parryChance: 0.34,
    parryCooldownBase: 5.0,
    overloadTime: 55,
    weaponAttackName: 'Tajo de Alabarda de Ámbar',
    weaponColor: 0xff9b38,
  },
  maren: {
    kind: 'maren',
    name: 'Maren, Nodriza de la Sima',
    custodianTitle: 'Segundo Custodio · La Espera',
    phaseNames: ['Fase I · Velo Glacial', 'Fase II · Manto de Escarcha', 'Fase III · Espera Eterna'],
    bossTierMult: 1.15,
    spritePath: 'assets/sprites/boss_maren.png',
    awakenedSpritePath: 'assets/sprites/boss_maren_awakened.png',
    scale: 4.1, // +25% larger base size
    maxHp: 840,
    atk: 23,
    speed: 3.85,
    attackRange: 3.7,
    aggroRange: 19.5,
    attackCooldown: 1.45,
    telegraphTime: 0.54,
    element: 'frost',
    weakness: 'fire',
    weaknessLabel: 'Fuego / Alba',
    lootTier: 'custodian',
    enemyTier: 3,
    coins: 11,
    score: 1100,
    isBoss: true,
    inflictsStatus: 'chill',
    parryChance: 0.36,
    parryCooldownBase: 4.8,
    overloadTime: 50,
    weaponAttackName: 'Guadaña de Escarcha',
    weaponColor: 0x72e0ee,
  },
  rey_ciego: {
    kind: 'rey_ciego',
    name: 'El Rey Ciego',
    custodianTitle: 'Tercer Custodio · El Juicio',
    phaseNames: ['Fase I · Corona de Penumbra', 'Fase II · Veredicto Nocturno', 'Fase III · Juicio del Sello'],
    bossTierMult: 1.32,
    spritePath: 'assets/sprites/boss_rey_ciego.png',
    awakenedSpritePath: 'assets/sprites/boss_rey_ciego_awakened.png',
    scale: 4.25, // +25% larger base size
    maxHp: 960,
    atk: 27,
    speed: 4.2,
    attackRange: 3.55,
    aggroRange: 20.0,
    attackCooldown: 1.32,
    telegraphTime: 0.5,
    element: 'night',
    weakness: 'crystal',
    weaknessLabel: 'Cuarzo / Alba',
    lootTier: 'custodian',
    enemyTier: 3,
    coins: 12,
    score: 1600,
    isBoss: true,
    inflictsStatus: 'marked',
    parryChance: 0.4,
    parryCooldownBase: 4.4,
    overloadTime: 44,
    weaponAttackName: 'Estocada del Veredicto',
    weaponColor: 0xd94cff,
  },
};

export interface LiveEnemy {
  /** Solo custodios: esqueleto, altura actual en metros y salto en curso */
  rig?: JefeRig;
  /** Solo enemigos corrientes: esqueleto y halo del farol; ataque que avisa, cristales que corren y aullido en curso */
  bicho?: { rig: BichoRig; luz?: THREE.Mesh };
  ataque?: { id: string; dur: number; x0: number; z0: number; tx: number; tz: number; soltado: boolean; dirX?: number; dirZ?: number };
  /** Subjefe de noche: segundos hasta su ataque propio, y lluvia en curso */
  nocturno?: { espera: number };
  lluvia?: { quedan: number; t: number };
  brote?: { x0: number; z0: number; tx: number; tz: number; t: number; n: number; dado: boolean };
  aulla?: number;
  /** chispas pendientes de soltar en la fase III */
  brasas?: number;
  rigAviso?: number;
  /** carga del estado del arma legendaria, 0-100 */
  cargaArma?: number;
  /** segundos desde la derrota de un custodio (sigue en escena mientras se desmorona) */
  agonia?: number;
  /** subjefe de una sala del primer tramo */
  esSubjefe?: boolean;
  /** mastin: segundos sin quemadura tras apagar sus brasas con escarcha */
  sinQuemadura?: number;
  /** ya sono la musica de jefes al entrar en combate */
  musicaSubjefe?: boolean;
  /** metros andados desde el ultimo paso sonoro */
  pasoAcum?: number;
  /** ultimo ataque resuelto de un subjefe (para el truco del parry) */
  ultimoAtaque?: string;
  /** custodio encerrado tras la barrera: espera sin atacar ni recibir dano */
  pasiva?: boolean;
  rigEspera?: { clip: BossClip; t: number; dur: number };
  talla: number;
  aire: number;
  cadena: number;
  saltoCd: number;
  salto?: { x0: number; z0: number; tx: number; tz: number; dur: number };
  antesX: number;
  antesZ: number;
  id: string;
  /** Nivel fijo del enemigo (custodio o punto medio de la zona) */
  nivel: number;
  arch: EnemyArchetype;
  x: number;
  z: number;
  kbVx: number;
  kbVz: number;
  hp: number;
  maxHp: number;
  scaledAtk: number;
  cadenceMult: number;
  phase: 1 | 2 | 3;
  cooldown: number;
  specialCooldown: number;
  selfHasteCooldown: number;
  telegraph: number;
  telegraphType: 'melee' | 'weapon_slash' | 'shards' | 'nova' | 'frost_spiral' | 'judgment_cross' | 'giro' | 'salto' | 'verdugo';
  /** ultimo aliento de Maren: alas moradas y ataques mas seguidos */
  furia?: boolean;
  unblockableTelegraph: boolean;
  telegraphRing: THREE.Mesh;
  parryStanceTimer: number;
  parryCooldown: number;
  parryTellRing?: THREE.Mesh;
  group: THREE.Group;
  spriteMesh: THREE.Mesh;
  silhouetteMesh?: THREE.Mesh;
  shadowMesh?: THREE.Mesh;
  lungeTimer?: number;
  lungeDirX?: number;
  lungeDirZ?: number;
  flashTimer: number;
  flashColor?: number;
  statusParticles?: StatusParticleRig;
  statuses: StatusInstance[];
  staggerGauge: number;
  overloadTimer: number;
  maxOverloadTime: number;
  awakenedVoiced?: boolean;
  phase1MaxHp?: number;
  phaseTransitionState?: 'none' | 'kneeling_voice' | 'kneeling_wait';
  /** recuperacion entre fases: a cual despierta, cuanto dura la carga final y con cuanta vida la empezo */
  despierta?: 2 | 3;
  recargaDur?: number;
  recargaDesde?: number;
  /** fase III: segundos de juego que aun resiste otro tambaleo o congelacion */
  temple?: number;
  /** segundos que lleva hablando de rodillas; pone tope por si la voz no avisa de que acabo */
  vozT?: number;
  /** la voz acabo mientras estaba pausado o en menu: avanza en cuanto se reanude */
  vozPendiente?: boolean;
  /** ya se aviso del nivel recomendado al acercarse dormido */
  avisoNivel?: boolean;
  phaseTransitionWaitTimer?: number;
  phaseTransitionAnim?: number;
  repulsionRing?: THREE.Mesh;
  invulnerable?: boolean;
  dead: boolean;
}

export function hasStatus(statuses: StatusInstance[], type: StatusType): boolean {
  return statuses.some((s) => s.type === type && s.remaining > 0);
}

export function applyStatus(statuses: StatusInstance[], type: StatusType, duration: number): void {
  // Chill -> Frozen upgrade (1.5s immobilization, +25% next physical hit)!
  if (type === 'chill' && hasStatus(statuses, 'chill')) {
    const idx = statuses.findIndex((s) => s.type === 'chill');
    if (idx >= 0) statuses.splice(idx, 1);
    applyStatus(statuses, 'frozen', 1.5);
    return;
  }
  const existing = statuses.find((s) => s.type === type);
  if (existing) {
    existing.remaining = Math.max(existing.remaining, duration);
  } else {
    statuses.push({ type, remaining: duration, tickTimer: 1.0 });
  }
}

export function statusDisplayName(type: StatusType): string {
  switch (type) {
    case 'burn': return 'Quemadura';
    case 'chill': return 'Frío';
    case 'frozen': return 'Congelado';
    case 'haste': return 'Celeridad';
    case 'marked': return 'Marcado';
    case 'stagger': return 'Tambaleo';
  }
}
