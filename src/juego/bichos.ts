import * as THREE from 'three';
import { applyStatus, hasStatus, type LiveEnemy } from '../systems/combat';
import { BichoRig, figuraBicho } from '../systems/bichoRig';
import { cenizaDe } from '../systems/jefeRig';
import { BICHOS } from '../data/bichosVistas';
import type { StatusType } from '../types';
import type { Elemento } from '../data/combos';
import { disposeObject } from '../world/scenery';
import type { JuramentoGame } from '../main';

/** Enemigos comunes con huesos: que ataque eligen, como lo avisan y que hace al caer. Poses en data/bichosLibreto.ts */

interface Ataque {
  /** distancias a las que lo usa, contadas desde su alcance normal */
  min: number; max: number;
  /** aviso en segundos hasta el impacto, o multiplo del suyo si es un golpe de cerca */
  aviso: number;
  dano: number;
  /** radio del golpe a distancia, donde cae */
  radio?: number;
  /** segundos antes de repetir otro ataque especial */
  espera?: number;
  peso?: number;
}
const CERCA: Record<string, Record<string, Ataque>> = {
  sabueso: { mordisco: { min: 0, max: 0, aviso: 1, dano: 1 } },
  errante: { picazo: { min: 0, max: 0, aviso: 1.1, dano: 1.1, peso: 0.6 }, barrido: { min: 0, max: 0.25, aviso: 1, dano: 0.9, peso: 0.4 } },
  acolito: { mazazo: { min: 0, max: 0, aviso: 1.05, dano: 1.05, peso: 0.55 }, reves: { min: 0, max: 0.25, aviso: 0.9, dano: 0.9, peso: 0.45 } },
  minero: { mazo: { min: 0, max: 0.1, aviso: 1.1, dano: 1.2, peso: 0.6 }, gancho: { min: 0, max: 0, aviso: 0.85, dano: 0.9, peso: 0.4 } },
  guardian: { estocada: { min: 0, max: 0.45, aviso: 0.95, dano: 1, peso: 0.55 }, tajo: { min: 0, max: 0.1, aviso: 1.1, dano: 1.15, peso: 0.45 } },
  lenador: { hachazo: { min: 0, max: 0.05, aviso: 1.1, dano: 1.15, peso: 0.55 }, siega: { min: 0, max: 0.3, aviso: 0.95, dano: 0.9, peso: 0.45 } },
  garza: { picotazo: { min: 0, max: 0.3, aviso: 1, dano: 1, peso: 0.65 }, aletazo: { min: 0, max: 0, aviso: 1.1, dano: 0.7, peso: 0.35 } },
};
const LEJOS: Record<string, Record<string, Ataque>> = {
  minero: { brote: { min: 0.7, max: 4.4, aviso: 1.2, dano: 1.2, radio: 0.85, espera: 8 } },
  guardian: { embate: { min: 1, max: 4.6, aviso: 0.95, dano: 1.1, radio: 1.15, espera: 7 } },
  lenador: { brote: { min: 0.7, max: 5, aviso: 1.05, dano: 1.1, radio: 0.75, espera: 7.5 } },
  garza: { salto: { min: 0.8, max: 4.8, aviso: 1.05, dano: 1.15, radio: 1.15, espera: 5.5 } },
  sabueso: { salto: { min: 0.9, max: 4.4, aviso: 1, dano: 1.15, radio: 1.2, espera: 6 }, aullido: { min: 1.2, max: 8, aviso: 0.8, dano: 0, espera: 11 } },
  errante: { brote: { min: 0.8, max: 4.6, aviso: 0.95, dano: 1.1, radio: 0.7, espera: 7.5 } },
  acolito: { conjuro: { min: 0.8, max: 5.6, aviso: 1.1, dano: 1.15, radio: 1.25, espera: 7 } },
};
for (const [v, c] of [['capataz', 'minero'], ['talador', 'lenador'], ['garza_vieja', 'garza']]) { CERCA[v] = CERCA[c]; LEJOS[v] = LEJOS[c]; } // el veterano pelea como el corriente
const CORO = 9; // hasta donde se oye el aullido
/** luz propia para que se lean sobre el suelo: los oscuros llevan mas */
export const LUZ_BICHO: Record<string, number> = { errante: 0.24, sabueso: 0.42, acolito: 0.42, minero: 0.34, capataz: 0.34, guardian: 0.26, lenador: 0.24, talador: 0.24, garza: 0.2, garza_vieja: 0.2 };
/** farol y magia de cada orden de acolitos */
const ORDEN: Record<string, { el: Elemento; luz: number }> = { vigia_escarcha: { el: 'escarcha', luz: 0x6fc8ff }, acolito_inquisidor: { el: 'noche', luz: 0xb070ff } };
const ordenDe = (kind: string): { el: Elemento; luz: number } => ORDEN[kind] ?? { el: 'fuego', luz: 0xff5a3a };
/** Color principal del sprite por variante para el borde al deshacerse y las cenizas */
const TONO: Record<string, number> = {
  errante: 0x7ff0e6, errante_ceniza: 0xff9a52,
  sabueso: 0xff8c42, sabueso_tormenta: 0x5cc4ff,
  acolito: 0xff5a3a, vigia_escarcha: 0x6fc8ff, acolito_inquisidor: 0xb070ff,
  minero: 0x9a8cff, capataz: 0x9a8cff,
  guardian: 0x9fe8ff,
  lenador: 0xffa04a, talador: 0xffa04a,
  garza: 0xffa8cc, garza_vieja: 0xffa8cc,
};
/** lo que brota del suelo: cuarzo, cuarzo morado de las minas, raices del bosque o sal */
const PUA: Record<string, number> = { minero: 0x7a68ff, capataz: 0x7a68ff, lenador: 0x7a5232, talador: 0x7a5232, garza: 0xff9cc4, garza_vieja: 0xff9cc4 };
let brillo: THREE.Texture | null = null;
const HALO_GEO = new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2);
HALO_GEO.userData.shared = true;
function halo(color: number): THREE.Mesh {
  if (!brillo) {
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = c.height = 64;
    const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.4, 'rgba(255,255,255,.35)'); d.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = d; g.fillRect(0, 0, 64, 64);
    brillo = new THREE.CanvasTexture(c);
    brillo.userData.shared = true;
  }
  const m = new THREE.Mesh(HALO_GEO, new THREE.MeshBasicMaterial({ map: brillo, color, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.renderOrder = 9;
  return m;
}

export function creaBicho(kind: string, escala: number, grupo: THREE.Group): { rig: BichoRig; talla: number; luz?: THREE.Mesh } | null {
  const f = figuraBicho(kind);
  if (!f) return null;
  const luz = f === 'acolito' ? halo(ordenDe(kind).luz) : undefined; // el farol alumbra el suelo sin costar una luz de verdad
  if (luz) grupo.add(luz);
  return { rig: new BichoRig(kind), talla: (escala * BICHOS[f].alto) / 256, luz };
}

/** Id del sonido propio de cada rival comun al soltar su golpe */
function idAtaque(f: string, qid: string): string {
  if (f === 'sabueso') return 'sabueso_mordisco';
  if (f === 'errante') return 'errante_golpe';
  if (f === 'acolito') return 'acolito_farol';
  if (f === 'minero' || f === 'capataz') return 'minero_mazo';
  if (f === 'guardian') return 'guardian_lanza';
  if (f === 'lenador' || f === 'talador') return 'lenador_hacha';
  if (f === 'garza' || f === 'garza_vieja') return qid === 'aletazo' ? 'garza_alas' : 'garza_pico';
  return 'espada_barrido_1';
}

/** Empieza un ataque si le toca. Devuelve true si ya esta avisando. */
export function eligeAtaqueBicho(this: JuramentoGame, e: LiveEnemy, dist: number, tapado: boolean): boolean {
  const b = e.bicho;
  if (!b || dist > e.arch.aggroRange) return false;
  const f = figuraBicho(e.arch.kind)!, alcance = e.arch.attackRange, px = this.playerGroup.position.x, pz = this.playerGroup.position.z;
  let id = '', a: Ataque | undefined;
  if (dist <= alcance + 0.25 && e.cooldown <= 0) {
    const l = Object.entries(CERCA[f]).filter(([, q]) => dist <= alcance + q.max);
    let r = Math.random() * l.reduce((s, [, q]) => s + (q.peso ?? 1), 0);
    for (const [k, q] of l) if (!a && (r -= q.peso ?? 1) <= 0) { id = k; a = q; }
  } else if (!tapado && e.specialCooldown <= 0 && e.cooldown <= 0.5 && this.turnoBicho <= 0) {
    const l = Object.entries(LEJOS[f]).filter(([k, q]) => dist >= alcance + q.min && dist <= alcance + q.max && (k !== 'aullido' || this.enemies.some((o) => o !== e && !o.dead && !o.arch.isBoss && Math.hypot(o.x - e.x, o.z - e.z) < CORO && !hasStatus(o.statuses, 'haste'))));
    if (l.length) [id, a] = l[Math.floor(Math.random() * l.length)];
  }
  if (!a) return false;
  const lejos = id in LEJOS[f], mat = e.telegraphRing.material as THREE.MeshBasicMaterial;
  e.telegraphType = 'melee';
  // los de elite cargan a veces un golpe rojo que no se puede parar con el escudo
  e.unblockableTelegraph = Boolean(!lejos && e.arch.isElite && Math.random() < 0.25);
  e.telegraph = lejos ? a.aviso : e.arch.telegraphTime * a.aviso;
  const dx = px - e.x, dz = pz - e.z, d = Math.max(0.001, Math.hypot(dx, dz)), corto = id === 'salto' ? 0.75 : id === 'embate' ? 0.85 : 0;
  e.ataque = { id, dur: e.telegraph, x0: e.x, z0: e.z, tx: px - (dx / d) * corto, tz: pz - (dz / d) * corto, soltado: false };
  this.audio.suena('aviso_ataque');
  if (e.unblockableTelegraph) this.audio.suena('aviso_rojo');
  if (id === 'brote') { const l = Math.min(alcance + a.max + 1, d + 1.2); e.ataque.tx = e.x + (dx / d) * l; e.ataque.tz = e.z + (dz / d) * l; }
  if (lejos) {
    e.specialCooldown = a.espera! * e.cadenceMult * (0.85 + Math.random() * 0.4);
    this.turnoBicho = 1.1; // nunca dos a la vez
    if (id === 'conjuro') { this.magia.runas(px, pz, a.radio! * 2.15, ordenDe(e.arch.kind).el, a.aviso + 0.25); this.audio.suena('acolito_runas'); }
    if (id === 'aullido') this.audio.sfx('dodge', { volume: 0.3, rate: 0.6 });
  }
  mat.color.setHex(e.unblockableTelegraph ? 0xff1e2d : id === 'aullido' ? 0x7fe8e0 : lejos ? 0xff7a3c : 0xd94a4a);
  b.rig.preparar(id, Math.max(0.15, e.telegraph - b.rig.lib.clips[id].pega));
  return true;
}

/** Contraataque animado tras un parry de un enemigo comun */
export function contraataqueBicho(this: JuramentoGame, e: LiveEnemy): void {
  const b = e.bicho;
  if (!b) return;
  const f = figuraBicho(e.arch.kind);
  const id = f ? Object.keys(CERCA[f] ?? {})[0] : '';
  if (!id) return;
  e.telegraph = 0.62;
  e.telegraphType = 'melee';
  e.unblockableTelegraph = false;
  e.ataque = { id, dur: 0.62, x0: e.x, z0: e.z, tx: this.playerGroup.position.x, tz: this.playerGroup.position.z, soltado: false };
  (e.telegraphRing.material as THREE.MeshBasicMaterial).color.setHex(0xffb84c);
  b.rig.preparar(id, Math.max(0.15, 0.62 - b.rig.lib.clips[id].pega));
}

/** Marca en el suelo y movimiento mientras avisa. El aviso se cierra justo en el impacto. */
export function avisaBicho(this: JuramentoGame, e: LiveEnemy, dt: number): void {
  const b = e.bicho!, q = e.ataque!, f = figuraBicho(e.arch.kind)!, a = LEJOS[f][q.id] ?? CERCA[f][q.id], pega = b.rig.lib.clips[q.id].pega, anillo = e.telegraphRing, R = e.arch.attackRange;
  if (!q.soltado && e.telegraph <= pega) {
    q.soltado = true;
    b.rig.soltar(q.id === 'salto' ? 0 : undefined);
    const rateGolpe = f === 'sabueso' || f.startsWith('garza') ? 1.35 : f === 'acolito' ? 0.95 : 0.78;
    if (q.id === 'aullido') this.audio.playSwordSfx('swoosh', { volume: 0, rate: rateGolpe });
    else this.audio.suena(idAtaque(f, q.id), { volume: 0.5, rate: Math.max(0.68, Math.min(1.42, rateGolpe)), jitter: 0.08, minGapMs: 45 }, () => this.audio.playSwordSfx('swoosh', { volume: 0.5, rate: rateGolpe }));
    if (q.id === 'salto' || q.id === 'embate') this.impactVfx.dust(e.x, e.z, q.tx >= e.x ? -1 : 1, 6);
    if (q.id === 'aullido') this.audio.suena('aullido', { volume: 0.8, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('aullido', { volume: 0.8 }));
  }
  if (q.id === 'salto' || q.id === 'embate') {
    if (q.id === 'embate' && q.soltado && Math.random() < dt * 40) this.impactVfx.dust(e.x, e.z, q.tx >= e.x ? -1 : 1, 1);
    if (q.soltado) {
      const k = Math.min(1, 1 - Math.max(0, e.telegraph) / pega);
      e.x = q.x0 + (q.tx - q.x0) * k;
      e.z = q.z0 + (q.tz - q.z0) * k;
      e.group.position.set(e.x, 0, e.z);
    } else { q.x0 = e.x; q.z0 = e.z; }
  }
  if (q.id === 'brote' || q.id === 'embate') { // la franja por donde correran los cristales o el escudo
    const l = Math.hypot(q.tx - e.x, q.tz - e.z);
    anillo.position.set((q.tx - e.x) / 2, 0.06, (q.tz - e.z) / 2);
    anillo.rotation.y = -Math.atan2(q.tz - e.z, q.tx - e.x);
    anillo.scale.set(l / 2 / R, 1, a.radio! / R);
    if (q.id === 'brote' && Math.random() < dt * 30) { const u = Math.random(); this.magia.soltar('cuarzo', e.x + (q.tx - e.x) * u, 0.12, e.z + (q.tz - e.z) * u, 1, 0, 0.5, 0.4); }
  } else if (a.radio) {
    anillo.position.set(q.tx - e.x, 0.06, q.tz - e.z);
    anillo.scale.setScalar(a.radio / R);
  } else anillo.scale.setScalar(q.id === 'aullido' ? 0.8 : (R + a.max) / R);
  if (q.id === 'conjuro' && Math.random() < dt * 34) { const p = b.rig.punto('farol'); this.magia.acude(e.x + p.x * e.talla, p.y * e.talla, e.z, 1.1, ordenDe(e.arch.kind).luz, 'centinela'); }
}

function recoge(e: LiveEnemy): void {
  e.ataque = undefined;
  e.telegraphRing.position.set(0, 0.06, 0);
  e.telegraphRing.rotation.y = 0;
  e.telegraphRing.scale.setScalar(1);
}

/** El impacto */
export function golpeaBicho(this: JuramentoGame, e: LiveEnemy, dist: number, estado: StatusType | undefined): void {
  const b = e.bicho!, q = e.ataque!, f = figuraBicho(e.arch.kind)!, a = LEJOS[f][q.id] ?? CERCA[f][q.id], rojo = e.unblockableTelegraph, V = this.impactVfx, m = this.magia;
  const lado = b.rig.mira, z = e.z + 0.15, p = b.rig.punto(f === 'sabueso' ? 'boca' : 'punta'), qx = e.x + p.x * e.talla, qy = 0.04 + p.y * e.talla, pp = this.playerGroup.position, R = Math.random, { el, luz } = ordenDe(e.arch.kind);
  const empuja = (v: number): void => { const d = Math.max(0.2, Math.hypot(pp.x - e.x, pp.z - e.z)); if (this.playerRecoilTimer > 0 || this.invulnTimer > 0) { this.playerKbVx += ((pp.x - e.x) / d) * v; this.playerKbVz += ((pp.z - e.z) / d) * v; } };
  const pega = (): void => this.damagePlayer(e.scaledAtk * a.dano, estado, e.x, e.z, e, rojo);
  e.unblockableTelegraph = false;
  e.cooldown = e.arch.attackCooldown * e.cadenceMult * (hasStatus(e.statuses, 'haste') ? 0.78 : 1);
  recoge(e);
  if (q.id === 'embate') {
    e.x = q.tx; e.z = q.tz;
    e.antesX = e.x; e.antesZ = e.z;
    e.group.position.set(e.x, 0, e.z);
    V.ring(e.x + lado * 0.6, e.z, 2.2, 0xbfeaff);
    V.crescent(e.x + lado * 0.5, 1, z, lado, 1.1, -0.9, 0.9, 0xd8f4ff);
    m.soltar('escarcha', e.x + lado * 0.8, 1, z, 16, lado * 0.8, 0.8, 1.5, 0.4);
    for (const s of [-1, 1]) V.dust(e.x + lado * 0.4, e.z, s, 5);
    this.shakeTimer = Math.max(this.shakeTimer, 0.14);
    this.audio.suena('guardian_embate', { volume: 0.7, rate: 0.6, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('block', { volume: 0.7, rate: 0.6 }));
    if (Math.hypot(pp.x - e.x, pp.z - e.z) < a.radio! + 0.25) { pega(); empuja(7); }
  } else if (q.id === 'salto') {
    e.x = q.tx; e.z = q.tz;
    e.antesX = e.x; e.antesZ = e.z;
    e.group.position.set(e.x, 0, e.z);
    V.ring(e.x, e.z, a.radio! * 2.1, PUA[f] ?? 0x9ff0e6);
    for (const s of [-1, 1]) V.dust(e.x, e.z, s, 6);
    m.soltar(PUA[f] ? 'acero' : 'cuarzo', e.x, 0.3, z, 14, 0, 1.6, 1.7, 0.5);
    for (let i = 0; i < 4; i++) { const g = R() * 6.283; m.pico(e.x + Math.cos(g) * 0.6, e.z + Math.sin(g) * 0.45, 0.45 + R() * 0.35, Math.cos(g), 'cuarzo', 0.02 * i, 0.6, PUA[f]); }
    this.audio.suena('bestia_caida', { volume: 0.6, rate: 0.7, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('hit', { volume: 0.6, rate: 0.7 }));
    if (Math.hypot(pp.x - e.x, pp.z - e.z) < a.radio! + 0.25) pega();
  } else if (q.id === 'aullido') {
    e.aulla = 0;
    for (const o of this.enemies) if (!o.dead && !o.arch.isBoss && Math.hypot(o.x - e.x, o.z - e.z) < CORO) { applyStatus(o.statuses, 'haste', 5); if (o !== e) m.soltar('cuarzo', o.x, 1, o.z + 0.2, 8, 0, 1.4, 1, 0.5); }
  } else if (q.id === 'brote') {
    e.brote = { x0: e.x, z0: e.z, tx: q.tx, tz: q.tz, t: 0, n: 0, dado: false };
    V.dust(qx, e.z, lado, 7);
    this.shakeTimer = Math.max(this.shakeTimer, 0.12);
    const idSuelo = RAIZ.has(f) ? 'raices_suelo' : 'cristales_suelo';
    this.audio.suena(idSuelo, { volume: 0.7, rate: 0.6, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('hit', { volume: 0.7, rate: 0.6 }));
  } else if (q.id === 'conjuro') {
    if (el === 'fuego') {
      m.columna(q.tx, q.tz + 0.05, 2.9);
      for (const s of [-0.8, 0.8]) m.columna(q.tx + s, q.tz - 0.15, 1.9, 0.08, false);
      m.soltar('fuego', q.tx, 0.5, q.tz, 26, 0, 2.2, 2, 0.8);
    } else m.remate(el, q.tx, q.tz, lado, 0);
    this.audio.suena('acolito_conjuro', { volume: 0.82, rate: 0.8, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('spell', { rate: 0.8 }));
    if (Math.hypot(pp.x - q.tx, pp.z - q.tz) < a.radio! + 0.2) pega();
  } else {
    if (q.id === 'mordisco') { V.crescent(qx + lado * 0.1, qy, z, lado, 0.6, -1.1, 1.1, 0xbff6ff); m.soltar('cuarzo', qx, qy, z, 6, lado * 0.6, 0.6); }
    else if (q.id === 'picazo') { V.crescent(e.x + lado * 0.6, 1.2, z, lado, 1.45, 1.3, -0.75, rojo ? 0xff5a4a : 0xe8dcc0); V.dust(qx, e.z, lado, 6); V.shatter(qx, 0.2, z, lado * 0.4, 0.2, 7, 0x8a8178); }
    else if (q.id === 'barrido') { V.crescent(e.x + lado * 0.15, 0.95, z, lado, 1.7, -1.7, 1.2, 0xe8dcc0, 0.45); V.dust(e.x + lado * 0.9, e.z, lado, 6); }
    else if (q.id === 'mazazo') { V.crescent(e.x + lado * 0.5, 1.2, z, lado, 1.6, 1.5, -0.6, luz); m.soltar(el, qx, 0.4, z, 22, lado * 0.5, 1.6, 1.9, 0.35); m.marca(qx, e.z, 2, el); V.ring(qx, e.z, 2, luz); }
    else if (q.id === 'mazo') {
      V.crescent(e.x + lado * 0.55, 1.2, z, lado, 1.7, 1.5, -0.7, rojo ? 0xff5a4a : 0xb4a6ff);
      for (const s of [-1, 1]) V.dust(qx, e.z, s, 5);
      for (let i = 0; i < 5; i++) { const g = R() * 6.283; m.pico(qx + Math.cos(g) * 0.5, e.z + Math.sin(g) * 0.4, 0.4 + R() * 0.45, Math.cos(g), 'cuarzo', 0.02 * i, 0.7, PUA[f]); }
      this.shakeTimer = Math.max(this.shakeTimer, 0.14);
    } else if (q.id === 'gancho') { V.crescent(e.x + lado * 0.5, 0.95, z, lado, 1.5, -1.4, 0.8, 0xb4a6ff); V.shatter(qx, qy, z, lado * 0.5, 0.6, 8, 0x9a8cff); }
    else if (q.id === 'estocada') { V.crescent(qx - lado * 0.5, qy, z, lado, 0.85, -0.45, 0.45, rojo ? 0xff5a4a : 0xe4f6ff, 0.35); m.soltar('escarcha', qx, qy, z, 10, lado * 0.9, 0.3); }
    else if (q.id === 'tajo') { V.crescent(e.x + lado * 0.6, 1.2, z, lado, 1.7, 1.4, -0.75, rojo ? 0xff5a4a : 0xc8ecff); V.dust(qx, e.z, lado, 6); m.soltar('escarcha', qx, 0.3, z, 14, lado * 0.4, 1.2, 1.5, 0.35); m.marca(qx, e.z, 1.7, 'escarcha'); }
    else if (q.id === 'hachazo') { V.crescent(e.x + lado * 0.6, 1.2, z, lado, 1.6, 1.4, -0.75, rojo ? 0xff5a4a : 0xffdcae); V.dust(qx, e.z, lado, 7); V.shatter(qx, 0.2, z, lado * 0.4, 0.3, 10, 0x8a6a48); this.shakeTimer = Math.max(this.shakeTimer, 0.1); }
    else if (q.id === 'siega') { V.crescent(e.x + lado * 0.2, 0.95, z, lado, 1.8, -1.7, 1.2, rojo ? 0xff5a4a : 0xffe2bc, 0.45); V.dust(e.x + lado * 0.9, e.z, lado, 5); }
    else if (q.id === 'picotazo') { V.crescent(qx - lado * 0.35, qy, z, lado, 0.6, -0.5, 0.5, rojo ? 0xff5a4a : 0xffd8e6, 0.3); V.shatter(qx, qy, z, lado * 0.6, 0.2, 5, 0xffb6d2); }
    else if (q.id === 'aletazo') { V.crescent(e.x + lado * 0.4, 1, z, lado, 1.5, -1.2, 1.2, 0xe6eef4, 0.4); for (const s of [-0.5, 0, 0.5]) V.dust(e.x + lado * 0.8, e.z + s, lado, 5); }
    else { V.crescent(e.x + lado * 0.55, 0.95, z, lado, 1.35, -1.3, 0.75, luz); m.soltar(el, qx, qy, z, 16, lado * 0.8, 1.4, 1.6, 0.35); }
    if (dist <= e.arch.attackRange + a.max + 0.8) { pega(); if (q.id === 'aletazo') empuja(8); }
  }
}

/** Golpear al que aulla le corta la llamada */
export function cortaAullido(this: JuramentoGame, e: LiveEnemy): void {
  if (e.ataque?.id !== 'aullido' || e.telegraph <= 0) return;
  e.telegraph = 0;
  e.cooldown = Math.max(e.cooldown, 0.9);
  (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
}

/** Los cristales corren por el suelo y golpean cuando llegan a Sela, no antes */
const RAIZ = new Set(['lenador', 'talador']);
function corre(j: JuramentoGame, e: LiveEnemy, dt: number): void {
  const w = e.brote!, N = 11, f = figuraBicho(e.arch.kind)!, a = LEJOS[f].brote, DURA = f in PUA ? 0.62 : 0.5;
  w.t += dt;
  const dx = w.tx - w.x0, dz = w.tz - w.z0, l = Math.max(0.01, Math.hypot(dx, dz)), k = w.t / DURA, R = Math.random;
  while (w.n < N && w.n / N <= k) {
    const u = 0.16 + (0.84 * w.n) / (N - 1);
    j.magia.pico(w.x0 + dx * u + (R() - 0.5) * 0.3, w.z0 + dz * u + (R() - 0.5) * 0.4, 0.6 + u * 0.75 + R() * 0.25, dx / l, 'cuarzo', 0, 0.85, PUA[f], RAIZ.has(f) ? 0.5 : 1);
    if (RAIZ.has(f)) for (let i = 0; i < 2; i++) j.magia.pico(w.x0 + dx * u + (R() - 0.5) * 0.7, w.z0 + dz * u + (R() - 0.5) * 0.6, 0.9 + u * 0.6 + R() * 0.5, (R() - 0.5) * 3, 'cuarzo', R() * 0.05, 0.9, i ? 0x5e4028 : 0x8f6a44, 0.42);
    if (f in PUA) j.impactVfx.dust(w.x0 + dx * u, w.z0 + dz * u, R() < 0.5 ? -1 : 1, 1);
    w.n++;
  }
  const p = j.playerGroup.position, s = ((p.x - w.x0) * dx + (p.z - w.z0) * dz) / l, fuera = Math.abs((p.x - w.x0) * dz - (p.z - w.z0) * dx) / l, frente = l * k;
  if (!w.dado && s > 0.3 && s < l + 0.3 && fuera < a.radio! + 0.2 && frente >= s - 0.3 && frente <= s + 1.3) {
    w.dado = true;
    if (!e.dead) j.damagePlayer(e.scaledAtk * a.dano, e.arch.inflictsStatus, w.x0, w.z0, e);
    j.magia.soltar('cuarzo', p.x, 0.6, p.z, 14, (dx / l) * 0.4, 1.8, 1.6, 0.4);
  }
  if (w.t > DURA + 0.2) e.brote = undefined;
}

/** El Guardian va tapado mientras no ataca ni esta aturdido */
const cubierto = (e: LiveEnemy, dist = 0): boolean => figuraBicho(e.arch.kind) === 'guardian' && !e.dead && !e.ataque && dist < 5 && !hasStatus(e.statuses, 'stagger') && !hasStatus(e.statuses, 'frozen');

/** Su escudo para los golpes de frente: hace poco dano pero le va rompiendo la postura. Devuelve el dano que pasa. */
export function paraEscudo(this: JuramentoGame, e: LiveEnemy, dano: number, fuego: boolean, rompe: boolean): number {
  if (!e.bicho || !cubierto(e) || (this.playerGroup.position.x - e.x) * e.bicho.rig.mira < -0.3) return dano;
  if (rompe) { e.staggerGauge = Math.min(99, e.staggerGauge + 30); this.audio.suena('guardian_guardia_rota'); return dano; }
  const x = e.x + e.bicho.rig.mira * 0.55;
  e.staggerGauge = Math.min(99, e.staggerGauge + (fuego ? 16 : 9));
  this.audio.suena('guardian_escudo', { volume: 0.6, rate: 0.95, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('block', { volume: 0.6, rate: 0.95 }));
  this.impactVfx.shatter(x, 1.1, e.z + 0.2, e.bicho.rig.mira * 0.5, 0.4, 5, 0xbfeaff);
  this.spawnWorldFloatingText(x, 2.4, e.z, 'ESCUDO', 'block');
  if (!this.avisoEscudo) { this.avisoEscudo = true; this.hud.toast('El escudo para casi todo de frente: golpea cuando ataque, o rompe su guardia con un golpe cargado', 4); }
  return Math.round(dano * (fuego ? 0.6 : 0.35));
}

export function mataBicho(this: JuramentoGame, e: LiveEnemy, haciaX: number): void {
  this.audio.suena('rival_muerte');
  const b = e.bicho!;
  e.agonia = 0;
  recoge(e);
  b.rig.herir(haciaX, 1.4);
  b.rig.caer();
  for (const m of [e.telegraphRing, e.parryTellRing]) if (m) m.visible = false;
  e.statusParticles?.dispose();
  e.statusParticles = undefined;
}

/** Se desploma y el viento se lo lleva, mas deprisa que a un custodio */
function agonizaBicho(j: JuramentoGame, e: LiveEnemy, dt: number): void {
  const b = e.bicho!, antes = e.agonia!, t = (e.agonia = antes + dt), k = Math.max(0, Math.min(1, (t - 0.95) / 1.25)), mat = e.spriteMesh.material as THREE.MeshStandardMaterial, cz = cenizaDe(mat), f = figuraBicho(e.arch.kind)!, tono = TONO[e.arch.kind] ?? TONO[f];
  if (antes === 0) { cz.viento.value = e.x >= j.playerGroup.position.x ? 1 : -1; cz.color.value.setHex(tono); }
  cz.t.value = k;
  // el empujon del ultimo golpe
  if (Math.abs(e.kbVx) + Math.abs(e.kbVz) > 0.05) {
    const q = Math.exp(-7 * dt), z = j.currentZone?.bounds;
    e.x += e.kbVx * dt; e.z += e.kbVz * dt; e.kbVx *= q; e.kbVz *= q;
    if (z) { e.x = Math.max(z.minX, Math.min(z.maxX, e.x)); e.z = Math.max(z.minZ, Math.min(z.maxZ, e.z)); }
    e.group.position.set(e.x, 0, e.z);
  }
  mat.emissive.setHex(e.arch.tintHex ?? 0xffffff);
  mat.emissiveIntensity = LUZ_BICHO[f] + Math.max(0, 0.9 - t * 5);
  b.rig.update(dt, { metros: 0, dirX: 0 });
  for (const m of [e.spriteMesh, e.silhouetteMesh]) if (m) m.scale.set(e.talla, e.talla, 1);
  if (e.silhouetteMesh && t > 0.5) e.silhouetteMesh.visible = false;
  if (antes < 0.62 && t >= 0.62) for (const s of [-1, 1]) j.impactVfx.dust(e.x, e.z + 0.1, s, 4);
  if (k > 0.4) e.spriteMesh.castShadow = false;
  if (k > 0 && k < 0.85) {
    e.brasas = Math.min(4, (e.brasas ?? 0) + dt * 55);
    const l = f === 'sabueso' ? ['lomo', 'cabeza', 'raiz', 'musloA'] : ['torso', 'cabeza', 'raiz', 'musloA'];
    while (e.brasas > 1) { e.brasas--; const p = b.rig.punto(l[Math.floor(Math.random() * 4)]); j.magia.ceniza(e.x + p.x * e.talla, 0.08 + (p.y + Math.random() * 0.15) * e.talla, e.z + 0.1, cz.viento.value, tono, 'centinela'); }
  }
  if (e.shadowMesh) e.shadowMesh.scale.setScalar(Math.max(0.01, 1 - k));
  if (b.luz) (b.luz.material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - k);
  if (k >= 1 && !e.brote) {
    j.scene.remove(e.group);
    b.rig.dispose();
    disposeObject(e.group);
    e.agonia = undefined;
  }
}

export function updateBichos(this: JuramentoGame, dt: number): void {
  this.turnoBicho = Math.max(0, this.turnoBicho - dt);
  const pp = this.playerGroup.position;
  for (const e of this.enemies) {
    const b = e.bicho;
    if (!b) continue;
    if (e.brote) corre(this, e, dt);
    if (e.dead) { if (e.agonia !== undefined) agonizaBicho(this, e, dt); continue; }
    if (e.specialCooldown > 0) e.specialCooldown -= dt;
    if (e.ataque && e.telegraph <= 0) { recoge(e); b.rig.cancelar(); } // lo han interrumpido
    const metros = Math.hypot(e.x - e.antesX, e.z - e.antesZ), dx = pp.x - e.x, d = Math.hypot(dx, pp.z - e.z), helado = hasStatus(e.statuses, 'frozen');
    e.antesX = e.x;
    e.antesZ = e.z;
    if (e.aulla !== undefined) {
      const n = Math.floor(e.aulla / 0.2);
      e.aulla += dt;
      if (Math.floor(e.aulla / 0.2) !== n) { this.impactVfx.ring(e.x, e.z, 2.4 + n * 1.5, 0x8ff0e8); this.magia.soltar('cuarzo', e.x, 1.1, e.z, 5, 0, 1.4, 1, 0.5); }
      if (e.aulla > 0.85) e.aulla = undefined;
    }
    if (d > 24) continue; // fuera de camara no hace falta moverle los huesos
    const mira = e.ataque ? e.ataque.tx - e.x : d <= e.arch.aggroRange ? dx : 0;
    b.rig.update(helado ? 0 : dt, { metros: e.ataque || Math.abs(e.kbVx) + Math.abs(e.kbVz) > 0.6 ? 0 : Math.min(metros, 0.3), dirX: Math.abs(mira) > 0.3 ? mira : 0, aturdido: hasStatus(e.statuses, 'stagger'), guardia: e.parryStanceTimer > 0 || cubierto(e, d) });
    if (b.luz) {
      const p = b.rig.punto('farol');
      b.luz.position.set(p.x * e.talla, 0.05, 0.25);
      (b.luz.material as THREE.MeshBasicMaterial).opacity = (e.ataque?.id === 'conjuro' ? 0.7 : 0.38) + Math.sin(this.relojJefe.value * 13 + e.antesX) * 0.04;
    }
    // el farol y las garras dejan estela al golpear
    if (e.ataque?.soltado && figuraBicho(e.arch.kind) === 'acolito' && e.ataque.id !== 'conjuro') { const p = b.rig.punto('punta'); this.magia.soltar(ordenDe(e.arch.kind).el, e.x + p.x * e.talla, 0.04 + p.y * e.talla, e.z + 0.1, 1, 0, 0, 0.35, 0.12); }
  }
}
