import type { ElementType, StatusInstance, StatusType } from '../types';

export enum ProgressionTier {
  T1_CENIZA = 1,
  T2_CUARZO = 2,
  T3_ESQUIRLA = 3,
  T4_VETA = 4,
  T5_MADRE = 5,
}

export const TIER_LABELS: Record<ProgressionTier, string> = {
  [ProgressionTier.T1_CENIZA]: 'Tier 1 · Ceniza',
  [ProgressionTier.T2_CUARZO]: 'Tier 2 · Cuarzo Puro',
  [ProgressionTier.T3_ESQUIRLA]: 'Tier 3 · Esquirla',
  [ProgressionTier.T4_VETA]: 'Tier 4 · Veta Antigua',
  [ProgressionTier.T5_MADRE]: 'Tier 5 · Cristal Madre',
};

export const TIER_SHORT_LABELS: Record<ProgressionTier, string> = {
  [ProgressionTier.T1_CENIZA]: 'T1 · Ceniza',
  [ProgressionTier.T2_CUARZO]: 'T2 · Cuarzo',
  [ProgressionTier.T3_ESQUIRLA]: 'T3 · Esquirla',
  [ProgressionTier.T4_VETA]: 'T4 · Veta',
  [ProgressionTier.T5_MADRE]: 'T5 · Madre',
};

export const TIER_COLORS: Record<ProgressionTier, string> = {
  [ProgressionTier.T1_CENIZA]: '#c6beb0',
  [ProgressionTier.T2_CUARZO]: '#72e0ee',
  [ProgressionTier.T3_ESQUIRLA]: '#e8c468',
  [ProgressionTier.T4_VETA]: '#c78cff',
  [ProgressionTier.T5_MADRE]: '#ff8a5b',
};

export const ELEMENT_LABELS_ES: Record<ElementType, string> = {
  physical: 'Físico',
  fire: 'Fuego',
  frost: 'Escarcha',
  lightning: 'Tormenta',
  night: 'Sombra',
  crystal: 'Cuarzo',
};

/**
 * M_T = (1.35)^(Tier - 1)
 * T1: 1.00, T2: 1.35, T3: 1.82, T4: 2.46, T5: 3.32
 */
export function getTierMultiplier(tier: number): number {
  const clamped = Math.max(1, Math.min(5, Math.round(tier)));
  return Math.pow(1.35, clamped - 1);
}

/**
 * IP_equipo = (ATK * 1.5) + (MAG * 1.5) + (DEF * 2.0) + (HP * 0.2) + (SPD * 5.0)
 */
export function calculateEquipmentIP(stats: {
  atk?: number;
  mag?: number;
  def?: number;
  hp?: number;
  spd?: number;
}): number {
  const atk = stats.atk ?? 0;
  const mag = stats.mag ?? 0;
  const def = stats.def ?? 0;
  const hp = stats.hp ?? 0;
  const spd = stats.spd ?? 0;
  return Math.round(atk * 1.5 + mag * 1.5 + def * 2.0 + hp * 0.2 + spd * 5.0);
}

export interface AbilityScalingParams {
  tier: ProgressionTier;
  basePower: number;
  weightMag: number;
  weightAtk: number;
}

/**
 * Efecto Base = BaseSkillPower + (MAG * w_mag) + (ATK * w_atk)
 * Efecto Final = Efecto Base * M_T * M_estado
 * M_estado = 1.25x if target is Marked, Frozen, or Staggered.
 */
export function calculateAbilityEffect(
  ability: AbilityScalingParams,
  casterMag: number,
  casterAtk: number,
  targetHasAmpStatus = false
): number {
  const baseEffect = ability.basePower + casterMag * ability.weightMag + casterAtk * ability.weightAtk;
  const statusMult = targetHasAmpStatus ? 1.25 : 1.0;
  return Math.round(baseEffect * getTierMultiplier(ability.tier) * statusMult);
}

/**
 * StatReq(T) = 5 + (T - 1) * 7 -> (5, 12, 19, 26, 33)
 */
export function getStatRequirement(tier: number): number {
  const clamped = Math.max(1, Math.min(5, Math.round(tier)));
  return 5 + (clamped - 1) * 7;
}

/**
 * Costo ATB = CostoBase * (1 + 0.15 * (T - 1))
 */
export function getScaledAtbCost(baseCost: number, tier: number): number {
  const clamped = Math.max(1, Math.min(5, Math.round(tier)));
  return Number((baseCost * (1 + 0.15 * (clamped - 1))).toFixed(2));
}

/**
 * Q_base(T) = floor(3 * (1.6)^(T - 1)) -> (3, 5, 8, 12, 20)
 */
export function getCraftBaseMaterialQty(tier: number): number {
  const clamped = Math.max(1, Math.min(5, Math.round(tier)));
  return Math.floor(3 * Math.pow(1.6, clamped - 1));
}

/**
 * Q_cat(T) = floor(1 * (1.4)^(T - 1)) -> (1, 2, 3, 4, 6)
 */
export function getCraftCatalystQty(tier: number): number {
  const clamped = Math.max(1, Math.min(5, Math.round(tier)));
  if (clamped === 2) return 2;
  if (clamped === 3) return 3;
  if (clamped === 4) return 4;
  if (clamped === 5) return 6;
  return Math.max(1, Math.floor(1 * Math.pow(1.4, clamped - 1)));
}

/**
 * Q_core(T) = max(0, T - 2) -> (0, 0, 1, 2, 3)
 */
export function getCraftCoreQty(tier: number): number {
  const clamped = Math.max(1, Math.min(5, Math.round(tier)));
  return Math.max(0, clamped - 2);
}

/**
 * Costo Monedas = 15 * Tier^2 + 10 * Tier -> (25, 80, 165, 280, 425)
 */
export function getCraftCoinCost(tier: number): number {
  const clamped = Math.max(1, Math.min(5, Math.round(tier)));
  return 15 * clamped * clamped + 10 * clamped;
}

/**
 * 5-Element Wheel Multiplier Matrix:
 *   Fire -> Frost: 1.5x | Fire -> Lightning: 0.8x
 *   Frost -> Lightning: 1.5x | Frost -> Fire: 0.8x
 *   Lightning -> Fire: 1.5x | Lightning -> Frost: 0.8x
 *   Shadow (night) <-> Crystal: 1.5x mutually
 *   Crystal -> Crystal: 0.5x
 */
const ELEMENT_MATRIX: Record<ElementType, Partial<Record<ElementType, number>>> = {
  physical: {},
  fire: { frost: 1.5, lightning: 0.8 },
  frost: { lightning: 1.5, fire: 0.8 },
  lightning: { fire: 1.5, frost: 0.8 },
  night: { crystal: 1.5 },
  crystal: { night: 1.5, crystal: 0.5 },
};

export function getElementalMultiplier(attacker: ElementType, defender: ElementType): number {
  return ELEMENT_MATRIX[attacker]?.[defender] ?? 1.0;
}

export function hasAmplifyingStatus(statuses: StatusInstance[]): boolean {
  return statuses.some(
    (s) => s.remaining > 0 && (s.type === 'marked' || s.type === 'frozen' || s.type === 'stagger')
  );
}

export function getStatusDurationDefault(type: StatusType): number {
  switch (type) {
    case 'burn':
      return 4.0;
    case 'chill':
      return 3.0;
    case 'frozen':
      return 1.5;
    case 'marked':
      return 6.0;
    case 'stagger':
      return 2.5;
    case 'haste':
      return 8.0;
  }
}
