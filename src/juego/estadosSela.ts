import { applyStatus, hasStatus, statusDisplayName } from '../systems/combat';
import { getStatusDurationDefault } from '../systems/progression';
import { ESTADO_DB } from '../systems/estados';
import type { StatusType } from '../types';
import type { JuramentoGame } from '../main';

/** Estados nuevos de Sela, protecciones de los objetos, petrificacion y tambaleo */

export function avisaEstadoSela(this: JuramentoGame, type: StatusType): void {
  const db = ESTADO_DB[type];
  const nombre = db?.nombre ?? statusDisplayName(type);
  this.hud.toast(db ? `¡${nombre}! ${db.explicacion}` : `¡${nombre}!`, db ? 2.6 : 1.8);
}

export function multiplicadorCuracionSela(this: JuramentoGame): number {
  return hasStatus(this.playerStatuses, 'brine') ? 0.5 : 1;
}

/** Cura a Sela aplicando la mitad si tiene Salitre. Devuelve lo que subio de verdad. */
export function curarSela(this: JuramentoGame, cantidad: number): number {
  const antes = this.progress.hp;
  const efectiva = Math.max(0, Math.round(cantidad * multiplicadorCuracionSela.call(this)));
  this.progress.hp = Math.min(this.progress.maxHp, this.progress.hp + efectiva);
  return Math.max(0, Math.round(this.progress.hp - antes));
}

export function aplicaEstadoSela(this: JuramentoGame, type: StatusType, duration?: number): boolean {
  if (this.screen !== 'playing' && this.screen !== 'menu') return false;
  if ((this.statusProtection[type] ?? 0) > 0) return false;

  if (type === 'stagger') {
    if (this.staggerBlock > 0 || this.staggerImmune > 0) return false;
    applyStatus(this.playerStatuses, 'stagger', duration ?? 2.0);
    this.staggerBlock = 0.5;
    avisaEstadoSela.call(this, type);
    this.playerStatusParticles.syncStatuses(this.playerStatuses);
    this.playerStatusParticles.triggerTickBurst(type, 6);
    return true;
  }

  if (type === 'petrify') {
    if (this.stoneTimer > 0) return false;
    const existente = this.playerStatuses.find((s) => s.type === 'petrify');
    const cargas = (existente?.charges ?? 0) + 1;
    if (cargas >= 3) {
      this.playerStatuses = this.playerStatuses.filter((s) => s.type !== 'petrify');
      this.stoneTimer = 1.2;
      this.playerFlashTimer = 0.2;
      this.playerFlashColor = 0xd99a2b;
      avisaEstadoSela.call(this, type);
      this.playerStatusParticles.syncStatuses(this.playerStatuses);
      this.playerStatusParticles.triggerTickBurst(type, 8);
      return true;
    }
    const dura = 8 * cargas;
    if (existente) {
      existente.charges = cargas;
      existente.remaining = Math.max(existente.remaining, dura);
      existente.tickTimer = 1;
    } else {
      this.playerStatuses.push({ type: 'petrify', remaining: dura, tickTimer: 1, charges: cargas });
    }
    avisaEstadoSela.call(this, type);
    this.playerStatusParticles.syncStatuses(this.playerStatuses);
    this.playerStatusParticles.triggerTickBurst(type, 6);
    return true;
  }

  const dura = duration ?? getStatusDurationDefault(type);
  applyStatus(this.playerStatuses, type, dura);
  if (type === 'brine' || type === 'silence' || type === 'bleed') {
    const inst = this.playerStatuses.find((s) => s.type === type);
    if (inst) inst.tickTimer = type === 'brine' ? 1.0 : inst.tickTimer;
    avisaEstadoSela.call(this, type);
    this.playerStatusParticles.syncStatuses(this.playerStatuses);
    this.playerStatusParticles.triggerTickBurst(type, 6);
  } else if (type === 'marked') {
    avisaEstadoSela.call(this, type);
    this.playerStatusParticles.syncStatuses(this.playerStatuses);
  }
  return true;
}

export function quitaEstadoSela(this: JuramentoGame, type: StatusType): boolean {
  const antes = this.playerStatuses.length;
  this.playerStatuses = this.playerStatuses.filter((s) => s.type !== type);
  if (type === 'petrify') this.stoneTimer = 0;
  if (type === 'stagger') this.staggerBlock = 0;
  this.playerStatusParticles.syncStatuses(this.playerStatuses);
  return this.playerStatuses.length < antes;
}

export function protegeEstadoSela(this: JuramentoGame, type: StatusType, segundos = 20): void {
  this.statusProtection[type] = Math.max(this.statusProtection[type] ?? 0, segundos);
}

export function tickEstadosSela(this: JuramentoGame, dt: number): void {
  if (this.stoneTimer > 0) this.stoneTimer = Math.max(0, this.stoneTimer - dt);
  if (this.staggerBlock > 0) {
    this.staggerBlock = Math.max(0, this.staggerBlock - dt);
    if (this.staggerBlock <= 0) this.staggerBlock = 0, (this.staggerImmune = Math.max(this.staggerImmune, 3.0));
  } else if (this.staggerImmune > 0) {
    this.staggerImmune = Math.max(0, this.staggerImmune - dt);
  }
  for (const k of Object.keys(this.statusProtection) as StatusType[]) {
    const queda = (this.statusProtection[k] ?? 0) - dt;
    if (queda > 0) this.statusProtection[k] = queda;
    else delete this.statusProtection[k];
  }
}

/** Dispara el estado nuevo que pueda causar un rival comun o subjefe al golpear. */
export function intentaEstadoNuevoDe(this: JuramentoGame, kind: string, prob: number, status: StatusType): void {
  if (Math.random() < prob) aplicaEstadoSela.call(this, status);
}
