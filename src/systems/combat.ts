import { t as _t } from '../i18n/index';
import type { BossClip } from '../data/jefesLibreto';
import type { JefeRig } from './jefeRig';
import type { BichoRig } from './bichoRig';
import * as THREE from 'three';
import type { ElementType, StatusInstance, StatusType } from '../types';
import type { StatusParticleRig } from './statusParticles';
import type { EnemyLootTier } from './lootTable';
import enemigos from '../../contenido/enemigos.json';
import '../i18n/contenido';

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
  | 'viejo_ambar'
  | 'perforador_geoda'
  | 'juez_campana'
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
  /** segunda debilidad (custodios): también x1,5 */
  weakness2?: ElementType;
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

export const ENEMY_ARCHETYPES: Record<EnemyKind, EnemyArchetype> = enemigos.arquetipos as unknown as Record<EnemyKind, EnemyArchetype>;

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
  /** viejo: segundos que le quedan curandose tras enraizar */
  enraizando?: number;
  enraizarTick?: number;
  /** perforador: segundos vulnerable tras chocar con pilar o muro */
  abierto?: number;
  /** segundo aviso en el suelo (p. ej. la segunda pata de la V) */
  telegraphRing2?: THREE.Mesh;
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
  /** Estado de cobro del accesorio Ascenso para esta pelea */
  ascenso?: 'pagado' | 'sin_pago' | 'omitido';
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
    case 'burn': return _t('sistemas.combat.quemadura');
    case 'chill': return _t('sistemas.combat.frio');
    case 'frozen': return _t('sistemas.combat.congelado');
    case 'haste': return _t('sistemas.combat.celeridad');
    case 'marked': return _t('sistemas.combat.marcado');
    case 'stagger': return _t('sistemas.combat.tambaleo');
    case 'brine': return _t('sistemas.combat.salitre');
    case 'petrify': return _t('sistemas.combat.petrificacion');
    case 'silence': return _t('sistemas.combat.silencio');
    case 'bleed': return _t('sistemas.combat.sangrado');
  }
}
