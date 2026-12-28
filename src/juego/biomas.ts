import { t as _t } from '../i18n/index';
import * as THREE from 'three';
import { saveProgress } from '../systems/storage';
import type { Mazmorra, PiezaMaz, Via } from '../world/zonas/plano';
import { marca } from './mazmorra';
import type { JuramentoGame } from '../main';

/** Reglas propias de cada bioma, encima de las de las mazmorras: vagonetas y faroles de las Minas de Cuarzo */

const V = new THREE.Vector3(), T = new THREE.Vector3();
const AVISO = 1.25;

/** Coloca el carro en su recorrido y lo gira con la via */
function pon(w: Via): void {
  const u = Math.max(0, Math.min(1, w.s / w.largo));
  w.curva.getPointAt(u, V);
  w.curva.getTangentAt(u, T);
  w.carro.position.copy(V);
  w.carro.rotation.y = -Math.atan2(T.z * w.sentido, T.x * w.sentido);
}

/** Apaga un farol o suelta la vagoneta de un golpe */
export function golpeaBioma(g: JuramentoGame, m: Mazmorra, p: PiezaMaz): boolean {
  if (p.tipo === 'l') { apaga(g, m, p); return true; }
  if (p.tipo === 'v') { empuja(g, m, p); return true; }
  return false;
}
export function interactuaBioma(g: JuramentoGame, m: Mazmorra, p: PiezaMaz): [string, () => void] | null {
  if (p.tipo === 'l') return [_t('juego.biomas.apagar_el_farol'), () => apaga(g, m, p)];
  if (p.tipo === 'v') return [_t('juego.biomas.empujar_la_vagoneta'), () => empuja(g, m, p)];
  if (p.tipo === 'X') return [_t('juego.biomas.tapon_de_roca_ningun_filo'), () => { g.audio.uiSfx('cancel'); g.hud.toast(_t('juego.biomas.hace_falta_un_impacto_enorme'), 2.6); }];
  return null;
}

function apaga(g: JuramentoGame, m: Mazmorra, p: PiezaMaz): void {
  if (p.hecha) return;
  marca(g, m, p);
  p.parte!.visible = false;
  g.audio.suena('farol_apaga', { volume: 0.5, rate: 1.5, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('block', { volume: 0.5, rate: 1.5 }));
  g.vfxParticles.burst(p.x, 2.5, p.z, 0x8a8f9c, 14, { speed: 0.9, upward: 1.6, gravity: -0.6, life: 1.1, spread: 0.2 });
  const faltan = m.piezas.filter((q) => q.tipo === 'l' && !q.hecha).length;
  if (faltan) g.hud.toast(faltan === 1 ? _t('juego.biomas.queda_un_farol_la_roca') : _t('juego.biomas.quedan_faroles_encendidos', { p0: faltan }), 2.2);
  else {
    g.hud.toast(_t('juego.biomas.a_oscuras_la_veta_despierta'), 3.2);
    g.shakeTimer = Math.max(g.shakeTimer, 0.35);
    g.audio.playSwordSfx('crystal', { volume: 0.9, rate: 0.6 });
  }
}

function empuja(g: JuramentoGame, m: Mazmorra, p: PiezaMaz): void {
  const w = m.vias.find((q) => q.tipo === 'empuje');
  if (p.hecha || !w || w.fase !== 'espera') return;
  marca(g, m, p); // deja libre su casilla
  w.fase = 'rueda';
  w.v = 3.4;
  w.tocados.clear();
  g.audio.suena('vagoneta', { volume: 0.9, rate: 0.7, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('block', { volume: 0.9, rate: 0.7 }));
  g.shakeTimer = Math.max(g.shakeTimer, 0.14);
  g.impactVfx.dust(p.x, p.z, 1, 6);
}

/** Lo que atropella un carro lanzado */
function atropella(g: JuramentoGame, w: Via, dano: number, sela: boolean, sx: number, sz: number): void {
  const { x, z } = w.carro.position;
  for (const e of g.enemies) {
    if (e.dead || w.tocados.has(e.id) || Math.hypot(e.x - x, e.z - z) > 1.35) continue;
    w.tocados.add(e.id);
    g.damageEnemy(e, dano, 'crystal');
    e.kbVx += T.x * w.sentido * 9;
    e.kbVz += T.z * w.sentido * 9 + (e.z >= z ? 3 : -3);
    g.impactVfx.burst(x + T.x * w.sentido * 0.8, 0.9, z, 1.3, 0xbfe9ff);
    g.audio.suena('critico', { volume: 0.8, rate: 0.8, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('crit', { volume: 0.8, rate: 0.8 }));
    g.shakeTimer = Math.max(g.shakeTimer, 0.16);
  }
  if (sela && !w.tocados.has('sela') && Math.hypot(sx - x, sz - z) < 1.05) {
    w.tocados.add('sela');
    // empuja hacia el lado de la via por el que ya estaba
    g.damagePlayer(Math.max(16, Math.round(g.progress.maxHp * 0.17)), 'stagger', x, z + (sz >= z ? -0.6 : 0.6), undefined, true);
  }
}
function chispas(g: JuramentoGame, w: Via, dt: number): void {
  if (Math.random() > dt * 26) return;
  const l = Math.random() < 0.5 ? 0.46 : -0.46, { x, z } = w.carro.position;
  g.vfxParticles.burst(x - T.z * l - T.x * w.sentido * 0.5, 0.18, z + T.x * l, 0xffc46a, 3, { speed: 2.2, upward: 1.8, gravity: 7, life: 0.3, spread: 0.1 });
}

export function updateBioma(g: JuramentoGame, m: Mazmorra, dt: number, sx: number, sz: number): void {
  for (const w of m.vias) {
    if (w.tipo === 'paso') {
      w.reloj += dt;
      const cerca = Math.abs(sz - w.carro.position.z) < 13;
      if (w.fase === 'espera' && w.reloj > 2.6) {
        w.fase = 'aviso'; w.reloj = 0; w.tocados.clear();
        w.sentido = Math.random() < 0.5 ? 1 : -1;
        w.s = w.sentido > 0 ? 0 : w.largo;
        pon(w);
        if (cerca) g.audio.suena('vagoneta', { volume: 0.32, rate: 0.5, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('block', { volume: 0.32, rate: 0.5 }));
      }
      if (w.fase === 'aviso') {
        // la via tiembla y se enciende por el lado del que viene
        w.brillo!.opacity = 0.3 + 0.5 * (w.reloj / AVISO) * (0.6 + 0.4 * Math.sin(w.reloj * 30));
        if (cerca && Math.random() < dt * 9) g.impactVfx.dust(w.carro.position.x + w.sentido * 1.4, w.carro.position.z, w.sentido, 2);
        if (w.reloj > AVISO) { w.fase = 'rueda'; w.v = 7; w.carro.visible = true; if (cerca) { g.audio.suena('vagoneta', { volume: 0.7, rate: 0.55, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('dodge', { volume: 0.7, rate: 0.55 })); g.shakeTimer = Math.max(g.shakeTimer, 0.12); } }
      }
      if (w.fase === 'rueda') {
        w.brillo!.opacity = Math.max(0, w.brillo!.opacity - dt * 1.2);
        w.v = Math.min(12, w.v + dt * 6);
        w.s += w.v * dt * w.sentido;
        pon(w);
        w.carro.position.y = Math.abs(Math.sin(w.s * 5.6)) * 0.035;
        chispas(g, w, dt);
        atropella(g, w, 48, true, sx, sz);
        if (w.s < 0 || w.s > w.largo) { w.fase = 'espera'; w.reloj = Math.random() * 1.2; w.carro.visible = false; w.brillo!.opacity = 0; }
      }
      continue;
    }
    if (w.fase !== 'rueda') continue;
    w.v = Math.min(14, w.v + dt * 11);
    w.s += w.v * dt;
    pon(w);
    w.carro.position.y = Math.abs(Math.sin(w.s * 5.6)) * 0.035;
    chispas(g, w, dt);
    atropella(g, w, 95, false, sx, sz);
    if (w.s < w.largo) continue;
    w.fase = 'fin';
    w.carro.visible = false;
    const t = m.piezas.find((p) => p.tipo === 'X')!, { x, z } = w.carro.position;
    marca(g, m, t);
    t.g.visible = false;
    g.audio.suena('tapon_roca', { volume: 0.55, rate: 1.3, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('boss_phase', { volume: 0.55, rate: 1.3 }));
    g.audio.suena('critico', { volume: 1, rate: 0.7, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('crit', { volume: 1, rate: 0.7 }));
    g.shakeTimer = Math.max(g.shakeTimer, 0.6);
    g.impactVfx.ring(x, z, 5, 0x7fe4ff);
    g.impactVfx.burst(x, 1.1, z + 0.3, 2.6, 0xc8f4ff);
    for (const [c, n] of [[0x8a8fa2, 26], [0x55dcff, 16], [0xa778ff, 12], [0x9a6a3c, 14]] as const) g.impactVfx.shatter(x - 0.4, 0.9, z, -1, 0, n, c);
    for (const l of [-1, 1]) for (let i = 0; i < 3; i++) g.impactVfx.dust(t.x + i * 0.5, t.z + l * 0.6, l, 7);
    g.spawnCoinDropCluster(x + 1.6, z, 6);
    g.hud.toast(_t('juego.biomas.el_tapon_revienta_hay_una'), 2.8);
    void saveProgress(g.snapshotProgress());
  }
  let faroles = 0, apagados = 0;
  for (const p of m.piezas) if (p.tipo === 'l') { faroles++; if (p.hecha) apagados++; }
  if (!faroles) return;
  for (const p of m.piezas) {
    if (p.tipo !== 'V') continue;
    if (apagados === faroles && !p.hecha) marca(g, m, p);
    if (p.brillo) p.brillo.opacity = (apagados / faroles) * (0.55 + 0.35 * Math.sin(g.mazSesion.reloj * 2.6));
    if (!p.g.visible && p.anim >= 1) continue;
    // la roca se hunde despacio, temblando
    p.anim += Math.max(0, Math.min(dt * 0.55, (p.hecha ? 1 : 0) - p.anim));
    p.g.position.y = -2.9 * p.anim * p.anim;
    p.g.position.x = p.x + (p.anim > 0 && p.anim < 1 ? Math.sin(g.mazSesion.reloj * 62) * 0.03 : 0);
    if (p.anim > 0 && p.anim < 1 && Math.random() < dt * 14) g.impactVfx.dust(p.x + (Math.random() - 0.5) * 1.6, p.z + 0.8, Math.random() < 0.5 ? 1 : -1, 2);
    if (p.anim >= 1) p.g.visible = false;
  }
}
