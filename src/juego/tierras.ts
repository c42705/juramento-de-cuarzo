import { t as _t } from '../i18n/index';
import type { Mazmorra, PiezaMaz } from '../world/zonas/plano';
import { casilla } from '../world/zonas/plano';
import { marca } from './mazmorra';
import type { JuramentoGame } from '../main';

/** Suelos y secretos del Bosque Petrificado (raices, tocones por edad) y de la Marisma de Sal (costra que cede, agua) */
const AVISO = 0.8, FUERA = 1.1, CADA = 1.35;

export function updateTierras(g: JuramentoGame, m: Mazmorra, dt: number, sx: number, sz: number): void {
  const q = m.plano.mapa[casilla(sz)]?.[casilla(sx)] ?? '#';
  if (m.brotes.length) raices(g, m, dt, sx, sz, q);
  if (m.plano.tema === 'sal') costra(g, m, dt, sx, sz, q);
  if (m.plano.tema === 'bosque') for (const p of m.piezas) if (p.tipo === 'o' && p.brillo) {
    const meta = p.hecha ? 1 : 0.34;
    p.anim += (meta - p.anim) * Math.min(1, dt * 3);
    p.brillo.color.setHex(p.espera > 0 && !p.hecha ? 0xff4a2a : 0xffa040).multiplyScalar(p.anim * (p.hecha ? 0.9 + 0.1 * Math.sin(g.mazSesion.reloj * 3) : 0.85 + 0.15 * Math.sin(g.mazSesion.reloj * 1.6 + p.x)));
  }
}

let turno = 0;
function brota(g: JuramentoGame, m: Mazmorra, x: number, z: number): void {
  const b = m.brotes.find((k) => k.t < 0);
  if (!b) return;
  b.t = 0;
  b.g.position.set(x, 0, z);
  b.g.rotation.y = (turno++ * 1.7) % 6.28;
  b.aro.position.set(x, 0.05, z);
}
function raices(g: JuramentoGame, m: Mazmorra, dt: number, sx: number, sz: number, q: string): void {
  const S = g.mazSesion;
  if (q === '%' && g.screen === 'playing') {
    S.pisa = (S.pisa ?? 0) + dt;
    if (S.pisa > CADA) { S.pisa = 0; brota(g, m, sx + g.velSela.x * 0.22, sz + g.velSela.y * 0.22); }
  } else S.pisa = Math.max(0, (S.pisa ?? 0) - dt);
  for (const b of m.brotes) {
    if (b.t < 0) continue;
    const antes = b.t, { x, z } = b.g.position;
    b.t += dt;
    const sale = b.t - AVISO, mat = b.aro.material as unknown as { opacity: number };
    b.aro.visible = sale < 0.15;
    mat.opacity = Math.min(0.9, b.t / AVISO) * (0.6 + 0.4 * Math.sin(b.t * 26));
    b.g.visible = sale > 0;
    if (sale < 0 && Math.random() < dt * 14) g.impactVfx.dust(x + (Math.random() - 0.5) * 1.3, z + (Math.random() - 0.5), Math.random() < 0.5 ? 1 : -1, 1);
    if (antes < AVISO && b.t >= AVISO) {
      g.audio.suena('raices_bosque', { volume: 0.7, rate: 0.55, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('block', { volume: 0.7, rate: 0.55 }));
      g.shakeTimer = Math.max(g.shakeTimer, 0.14);
      g.impactVfx.shatter(x, 0.3, z, 1, 0, 10, 0x9a8f8a);
      if (Math.hypot(sx - x, sz - z) < 1.15) g.damagePlayer(Math.max(12, Math.round(g.progress.maxHp * 0.12)), 'stagger', x, z);
      for (const e of g.enemies) if (!e.dead && Math.hypot(e.x - x, e.z - z) < 1.25) g.damageEnemy(e, 26, 'crystal');
    }
    const k = sale < 0.12 ? sale / 0.12 : sale < FUERA ? 1 : 1 - (sale - FUERA) / 0.4;
    b.g.scale.set(1, Math.max(0.01, k), 1);
    if (sale > FUERA + 0.4) { b.t = -1; b.g.visible = b.aro.visible = false; }
  }
}

/** Despierta un tocon. Solo vale del mas joven al mas viejo; si no, contestan las raices */
export function despierta(g: JuramentoGame, m: Mazmorra, p: PiezaMaz): void {
  if (p.hecha || p.espera > 0) return;
  p.espera = 0.9;
  const T = m.piezas.filter((q) => q.tipo === 'o'), toca = T.filter((q) => !q.hecha).sort((a, b) => a.anos! - b.anos!)[0];
  if (toca !== p) {
    for (const q of T) { q.hecha = false; q.espera = 0.9; }
    g.audio.suena('raices_bosque', { volume: 0.9, rate: 0.5, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('block', { volume: 0.9, rate: 0.5 }));
    g.hud.toast(_t('juego.tierras.anillos_no_le_tocaba_los', { p0: p.anos }), 2.6);
    const s = g.playerGroup.position;
    brota(g, m, s.x, s.z);
    return;
  }
  p.hecha = true;
  g.audio.playSwordSfx('crystal', { volume: 0.8, rate: 0.7 + p.anos! * 0.06 });
  g.impactVfx.ring(p.x, p.z, 3, 0xffa040);
  g.vfxParticles.burst(p.x, 1, p.z, 0xffb050, 24, { speed: 1.4, upward: 2.4, gravity: -0.4, life: 1.2, spread: 0.5 });
  const faltan = T.filter((q) => !q.hecha).length;
  if (faltan) g.hud.toast(`${p.anos} anillos. ${faltan === 1 ? _t('juego.tierras.queda_el_mas_viejo') : _t('juego.tierras.quedan_dos')}`, 2.2);
}

function costra(g: JuramentoGame, m: Mazmorra, dt: number, sx: number, sz: number, letra: string): void {
  const S = g.mazSesion, c = casilla(sx), r = casilla(sz);
  for (const p of m.piezas) {
    if (p.tipo !== 'q') continue;
    const encima = p.celdas[0][0] === c && p.celdas[0][1] === r;
    if (p.golpes === 0 && encima) { p.golpes = 1; p.anim = 0; g.audio.suena('sal_cruje', { volume: 0.4, rate: 1.7, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('block', { volume: 0.4, rate: 1.7 })); g.impactVfx.dust(p.x, p.z, 1, 3); }
    else if (p.golpes === 1) {
      p.anim += dt;
      p.g.position.x = p.x + Math.sin(S.reloj * 70) * 0.025; p.g.position.y = -0.03 * p.anim;
      if (p.anim > 0.62) {
        p.golpes = 2; p.anim = 0; p.g.visible = false; p.espera = 0;
        g.audio.suena('sal_cruje', { volume: 0.5, rate: 0.8, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('crit', { volume: 0.5, rate: 0.8 }));
        g.impactVfx.shatter(p.x, 0.15, p.z, 1, 0, 12, 0xf0e2dc);
        g.vfxParticles.burst(p.x, 0.2, p.z, 0xa8d4d2, 14, { speed: 1.8, upward: 2.6, gravity: 7, life: 0.5, spread: 0.6 });
      }
    } else if (p.golpes === 2) {
      p.anim += dt;
      if (encima && g.screen === 'playing' && p.espera <= 0) { p.espera = 0.7; g.damagePlayer(Math.max(4, Math.round(g.progress.maxHp * 0.045)), undefined, sx, sz, undefined, true); }
      if (p.anim > 5.5 && !encima) { p.golpes = 0; p.g.visible = true; p.g.position.set(p.x, 0, p.z); g.vfxParticles.burst(p.x, 0.1, p.z, 0xfff0ea, 6, { speed: 0.5, upward: 0.8, gravity: 1, life: 0.6, spread: 0.7 }); }
    }
  }
  // salpicaduras al vadear
  if (letra === '~' && g.velSela.lengthSq() > 2 && Math.random() < dt * 11) g.vfxParticles.burst(sx, 0.1, sz + 0.1, 0xc8e4e2, 4, { speed: 1.3, upward: 1.9, gravity: 7, life: 0.38, spread: 0.25 });
}
