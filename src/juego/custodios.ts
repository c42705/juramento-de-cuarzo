import * as THREE from 'three';
import { hasStatus, type LiveEnemy } from '../systems/combat';
import type { BossClip } from '../data/jefesLibreto';
import { atlasJefe, cenizaDe } from '../systems/jefeRig';
import { BOSS_TALLA, BOSS_CUERPO, colorJefe, COLOR_DESPERTAR } from './comun';
import { disposeObject } from '../world/scenery';
import type { JuramentoGame } from '../main';
import { cargaTexturaSprite } from './escena';

/** Cuerpo articulado de los custodios: cambio de fase, brillo y derrota en ceniza */

/** Entre fases el custodio es intocable: se arrodilla y va recuperando toda su vida */
export function empiezaRecarga(this: JuramentoGame, e: LiveEnemy, fase: 2 | 3): void {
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
  e.lungeTimer = 0;
  e.unblockableTelegraph = false;
  e.parryStanceTimer = 0;
  e.statuses = [];
  e.cargaArma = 0;
  e.staggerGauge = 0;
  e.rig?.cancelar();
  e.telegraphRing.position.set(0, 0.27, 0);
  (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
  if (e.parryTellRing) (e.parryTellRing.material as THREE.MeshBasicMaterial).opacity = 0;
  const col = COLOR_DESPERTAR[e.arch.kind]?.[fase - 2] ?? 0xff9b38;
  this.audio.suena('jefe_fase', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('boss_phase'));
  this.shakeTimer = 0.32;
  this.hitstopTimer = 0.06;
  this.vfxParticles.ringBurst(e.x, 0.7, e.z, 5.2, col, 36);
  this.vfxParticles.flash(e.x, 2.2, e.z, col, 36, 0.42);
}

/** Vida que vuelve y energia que acude al cuerpo. Devuelve cuanto lleva recuperado, 0-1 */
export function recarga(this: JuramentoGame, e: LiveEnemy, dt: number, col: number): number {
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
    const rate = 0.5 + 0.55 * f, volume = 0.4 + 0.3 * f;
    this.audio.suena('jefe_latido', { volume, rate, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('atb_full', { rate, volume }));
  }
  return f;
}

/** Color principal del sprite de cada custodio por fase (y furia de Maren) para su borde y cenizas */
const cenizaJefe = (e: LiveEnemy): number =>
  e.arch.kind === 'centinela' ? [0xffc64a, 0xff7a38, 0xff5a36][e.phase - 1]
  : e.arch.kind === 'maren' ? (e.furia ? 0xb45cff : e.phase === 3 ? 0xd8f6ff : 0x7fe0f4)
  : e.arch.kind === 'rey_ciego' ? [0xff4a52, 0xff3040, 0xffb43c][e.phase - 1]
  : colorJefe(e) ?? 0xffb347;

/** Un custodio vencido sigue en escena: rodilla en tierra, se carga de luz, se vuelve ceniza y el viento se la lleva. */
export function agoniza(this: JuramentoGame, e: LiveEnemy, dt: number): void {
  if (e.agonia === undefined || !e.rig) return;
  const antes = e.agonia, mat = e.spriteMesh.material as THREE.MeshStandardMaterial, col = cenizaJefe(e), cz = cenizaDe(mat);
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
    this.audio.suena('jefe_ceniza', { volume: 0.8, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('boss_phase', { volume: 0.8 }));
  }
  // rachas de viento: polvo a ras de suelo y un silbido grave
  for (const [s, v] of [[2.0, 0.4], [3.0, 0.5], [4.0, 0.35]]) if (pasa(s)) {
    this.audio.playSwordSfx('swoosh', { volume: v, rate: 0.38 }, 'jefe_ceniza');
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
    e.rig.dispose();
    disposeObject(e.group);
    e.agonia = undefined;
  }
}

/** Dibujo del custodio segun su fase (o la furia de Maren) */
export function vesteJefe(this: JuramentoGame, e: LiveEnemy): void {
  const rutaAtlas = atlasJefe(e.arch.kind, e.furia ? 4 : e.phase);
  const t = this.spriteTexCache.get(rutaAtlas) ?? cargaTexturaSprite.call(this, rutaAtlas), mat = e.spriteMesh.material as THREE.MeshStandardMaterial;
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
export function ardeJefe(this: JuramentoGame, e: LiveEnemy, dt: number): void {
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

export function updateBossRigs(this: JuramentoGame, dt: number): void {
  this.relojJefe.value += dt;
  for (const e of this.enemies) {
    if (e.dead) this.agoniza(e, dt);
    if (!e.rig || e.dead) continue;
    const aviso = e.telegraph > 0;
    if (aviso && ((e.rigAviso ?? 0) < e.telegraph || (!e.rig.atacando && !e.rigEspera))) {
      // aviso nuevo (o golpe encadenado / contragolpe tras parry): elige la animacion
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
    if (roto || helado || rodillas) {
      e.cadena = 0;
      e.rigEspera = undefined;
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
