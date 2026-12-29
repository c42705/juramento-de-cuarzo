import { t as _t } from '../i18n/index';
import { esJefeOSubjefe } from '../data/especiales';
import { buildEquipmentAcquisitionPayload } from '../data/items';
import type { LiveEnemy } from '../systems/combat';
import { playerEconomy } from '../systems/economy';
import type { PersistentProgress } from '../types';
import { CLAVES_LLAVE, INFO_LLAVE } from './llaves';
import type { JuramentoGame } from '../main';

/**
 * Accesorio «Ascenso» (nombre provisional; icono, sonido y textos pendientes del autor):
 * Se forma al fundir las tres llaves en la puerta de Alto Sello.
 * - +40 % daño contra custodios, jefes y subjefes (respetando el tope DANO_MAX).
 * - Cobra 100 monedas y 1 polvo de cuarzo una sola vez al empezar cada pelea (si falta alguno, no cobra ni da daño).
 * - Mientras se lleva puesto, la vida máxima baja 15 %, pague o no.
 * - No cobra en Boss Rush ni en la sala de práctica, pero ahí sí aplica daño y vida.
 */
export const ACC_ASCENSO = 'acc.ascenso' as const;
export const MARCA_ASCENSO = 'ascenso_dado' as const;
export const ASCENSO_DANO_MULT = 1.4;
export const ASCENSO_VIDA_MULT = 0.85;
export const ASCENSO_COSTO_MONEDAS = 100;
export const ASCENSO_COSTO_POLVO = 1;
export const ASCENSO_POLVO_ID = 'quartz_dust';

/** Multiplicador de vida máxima según si el accesorio equipado es Ascenso. */
export function multVidaAscenso(accessoryId: string | undefined): number {
  return accessoryId === ACC_ASCENSO ? ASCENSO_VIDA_MULT : 1;
}

/** True cuando las tres llaves de la puerta de Alto Sello ya están colocadas. */
export function puertaLlavesCompletas(p: PersistentProgress): boolean {
  const m = p.marcas ?? [];
  return CLAVES_LLAVE.every((k) => m.includes(INFO_LLAVE[k].puesta));
}

/** Custodios, jefes, subjefes o el muñeco de práctica. */
export function esBlancoAscenso(g: JuramentoGame, enemy: LiveEnemy): boolean {
  return esJefeOSubjefe(enemy) || g.practica?.muneco === enemy;
}

/** Entrega Ascenso una sola vez cuando las tres llaves ya se fundieron en la puerta. */
export function otorgaAscenso(g: JuramentoGame): boolean {
  const p = g.progress;
  if (!puertaLlavesCompletas(p)) return false;
  const marcas = (p.marcas ??= []);
  if (marcas.includes(MARCA_ASCENSO)) return false;
  marcas.push(MARCA_ASCENSO);
  if (p.ownedEquipment.includes(ACC_ASCENSO)) return false;
  p.ownedEquipment.push(ACC_ASCENSO);
  // Sonido provisional reutilizado ('reliquia') — pendiente de elección del autor.
  g.audio.suena('reliquia', { volume: 0.82, rate: 1, jitter: 0.03, minGapMs: 40 }, () => g.audio.sfx('atb_full'));
  g.hud.enqueueAcquisitionPopup(buildEquipmentAcquisitionPayload(ACC_ASCENSO));
  return true;
}

/**
 * Resuelve una única vez el cobro de Ascenso al empezar una pelea contra un custodio/jefe/subjefe.
 * No cobra en Boss Rush ni en práctica, ni si el accesorio se equipa a mitad de pelea.
 */
export function resuelveInicioAscenso(g: JuramentoGame, enemy: LiveEnemy): 'pagado' | 'sin_pago' | 'omitido' | undefined {
  if (enemy.dead || enemy.pasiva) return undefined;
  if (g.rush || g.practica) return undefined;
  if (!esBlancoAscenso(g, enemy)) return undefined;
  if (enemy.ascenso !== undefined) return enemy.ascenso;

  const p = g.progress;
  if (p.equippedAccessory !== ACC_ASCENSO) {
    enemy.ascenso = 'omitido';
    return enemy.ascenso;
  }

  const monedas = p.coins ?? 0;
  const polvo = p.inventory[ASCENSO_POLVO_ID] ?? 0;
  if (monedas >= ASCENSO_COSTO_MONEDAS && polvo >= ASCENSO_COSTO_POLVO) {
    playerEconomy.removeCoins(ASCENSO_COSTO_MONEDAS);
    p.inventory[ASCENSO_POLVO_ID] = polvo - ASCENSO_COSTO_POLVO;
    enemy.ascenso = 'pagado';
    g.hud.toast(_t('ascenso.pagado'), 2.4);
  } else {
    enemy.ascenso = 'sin_pago';
    g.hud.toast(_t('ascenso.sin_recursos'), 2.4);
  }
  return enemy.ascenso;
}

/** Multiplicador de daño de Ascenso para un golpe sobre `enemy`. */
export function multDanoAscenso(g: JuramentoGame, enemy: LiveEnemy, isDot = false): number {
  if (!esBlancoAscenso(g, enemy)) return 1;
  if (g.rush || g.practica) return g.progress.equippedAccessory === ACC_ASCENSO ? ASCENSO_DANO_MULT : 1;
  const estado = isDot ? enemy.ascenso : resuelveInicioAscenso(g, enemy);
  if (g.progress.equippedAccessory !== ACC_ASCENSO) return 1;
  return estado === 'pagado' ? ASCENSO_DANO_MULT : 1;
}
