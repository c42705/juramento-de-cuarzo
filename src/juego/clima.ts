import { t as _t } from '../i18n/index';
import * as THREE from 'three';
import { LADO } from '../data/mazmorras';
import { casilla, type Mazmorra, type PiezaMaz } from '../world/zonas/plano';
import type { JuramentoGame } from '../main';

/** Lo que pone el lugar: hielo que resbala, rafagas, nevada, pendones y fuegos de las Cumbres Heladas */
const AVISO = 1.5, SOPLA = 2.8;

const letra = (m: Mazmorra, x: number, z: number): string => m.plano.mapa[casilla(z)]?.[casilla(x)] ?? '#';
/** Cuanto agarra el suelo donde esta Sela: 1 firme, menos resbala */
export function agarre(g: JuramentoGame, x: number, z: number): number {
  const m = g.currentZone?.mazmorra;
  return m && m.plano.tema === 'cumbre' && letra(m, x, z) === '~' ? 0.13 : 1;
}
/** Hay roca pegada por el lado del que viene el viento */
function abrigo(m: Mazmorra, x: number, z: number, dir: number): boolean {
  for (const d of [1, 2, 2.9]) if (m.solido[casilla(z) * LADO + casilla(x - dir * d)] === 1) return true;
  return false;
}

export function updateClima(g: JuramentoGame, m: Mazmorra, dt: number, sx: number, sz: number): void {
  const v = m.viento, t = g.mazSesion.reloj;
  if (v) {
    v.reloj += dt;
    if (v.fase === 'calma' && v.reloj > m.plano.viento!) {
      v.fase = 'aviso'; v.reloj = 0; v.dir = Math.random() < 0.5 ? 1 : -1;
      g.audio.suena('viento_racha', { volume: 0.35, rate: 0.35, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('dodge', { volume: 0.35, rate: 0.35 }));
      if (!g.mazSesion.rotos.has('viento')) { g.mazSesion.rotos.add('viento'); g.hud.toast(_t('juego.clima.se_levanta_el_viento_arrimate'), 2.4); }
    } else if (v.fase === 'aviso' && v.reloj > AVISO) { v.fase = 'sopla'; v.reloj = 0; g.audio.suena('viento_racha', { volume: 0.8, rate: 0.28, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('dodge', { volume: 0.8, rate: 0.28 })); }
    else if (v.fase === 'sopla' && v.reloj > SOPLA) { v.fase = 'calma'; v.reloj = 0; }
    const meta = v.fase === 'sopla' ? 1 : v.fase === 'aviso' ? 0.28 * (v.reloj / AVISO) : 0;
    v.f += (meta - v.f) * (1 - Math.exp(-5 * dt));
    if (v.fase === 'sopla' && g.screen === 'playing') {
      const suelta = agarre(g, sx, sz) < 1, k = v.f * dt;
      if (!abrigo(m, sx, sz, v.dir)) g.playerGroup.position.x += v.dir * k * (suelta ? 5 : 2.9) * (g.blockActive ? 0.35 : 1);
      for (const e of g.enemies) if (!e.dead && !e.arch.isBoss && !abrigo(m, e.x, e.z, v.dir)) { e.x += v.dir * k * 1.5; e.group.position.x = e.x; }
      if (Math.random() < dt * 16) g.impactVfx.dust(sx - v.dir * (3 + Math.random() * 5), sz + (Math.random() - 0.5) * 9, v.dir, 2);
    }
  }
  const f = v ? v.f * v.dir : 0;
  if (m.agua) { m.agua.offset.x = (t * 0.012) % 1; m.agua.offset.y = (t * 0.007) % 1; }
  if (m.caida) {
    // los copos viven en una caja que acompana a Sela
    const { points, vel, alto } = m.caida, p = points.geometry.attributes.position as THREE.BufferAttribute, a = p.array as Float32Array;
    for (let i = 0; i < vel.length; i++) {
      const k = i * 3;
      a[k] += (f * (13 + vel[i] * 3) + Math.sin(t * 0.9 + i) * 0.45) * dt;
      a[k + 1] -= vel[i] * dt * (1 + Math.abs(f) * 0.6);
      if (a[k + 1] < 0) a[k + 1] += alto;
      const dx = a[k] - sx, dz = a[k + 2] - sz;
      if (dx > 15 || dx < -15) a[k] -= Math.sign(dx) * 30;
      if (dz > 15 || dz < -15) a[k + 2] -= Math.sign(dz) * 30;
    }
    p.needsUpdate = true;
  }
  for (const q of m.telas) {
    const p = q.geometry.attributes.position as THREE.BufferAttribute, b = q.userData.base as Float32Array, y0 = q.userData.alto as number;
    if (Math.abs(q.position.x - sx) > 16 || Math.abs(q.position.z - sz) > 16) continue;
    for (let i = 0; i < p.count; i++) {
      const x = b[i * 3], y = b[i * 3 + 1], l = (y0 - y) / y0, o = Math.sin(t * (2.2 + Math.abs(f) * 9) + y * 2.6 + q.position.x) * (0.07 + Math.abs(f) * 0.12) * l;
      p.setXYZ(i, x + (o * 0.6 + f * 0.85) * l, y + Math.abs(f) * 0.35 * l, b[i * 3 + 2] + o);
    }
    p.needsUpdate = true;
  }
  for (const p of m.piezas) if (p.tipo === 'i' && p.hecha && p.parte?.userData.llama) {
    p.parte.visible = true;
    const k = Math.min(1, (p.anim += dt * 1.6));
    p.parte.children.forEach((c, i) => { c.scale.set(1, k * (0.82 + 0.3 * Math.sin(t * (9 + i * 2.3) + i * 2) + 0.12 * Math.sin(t * 23 + i)), 1); c.rotation.z = Math.sin(t * 6 + i) * 0.12 - f * 0.7; });
    if (Math.random() < dt * 5 && Math.hypot(p.x - sx, p.z - sz) < 14) g.vfxParticles.burst(p.x, 1.7, p.z, 0xffa040, 1, { speed: 0.5, upward: 1.7, gravity: -0.8, life: 0.9, spread: 0.2 });
  }
}

/** Frena a Sela: agua de la marisma y costra ya rota */
export function lastre(g: JuramentoGame, x: number, z: number): number {
  const m = g.currentZone?.mazmorra;
  if (!m || m.plano.tema !== 'sal') return 1;
  const q = letra(m, x, z);
  if (q === '~') return 0.58;
  return q === 'q' && m.piezas.some((p) => p.tipo === 'q' && p.golpes === 2 && p.celdas[0][0] === casilla(x) && p.celdas[0][1] === casilla(z)) ? 0.45 : 1;
}

/** El fuego funde el hielo de un cofre; el acero, no */
export function golpeaHielo(g: JuramentoGame, p: PiezaMaz, elemento: string): void {
  if (elemento !== 'fire') {
    g.audio.suena('cofre_hielo', { volume: 0.6, rate: 1.4, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('block', { volume: 0.6, rate: 1.4 }));
    g.impactVfx.shatter(p.x, 0.9, p.z, g.playerGroup.position.x < p.x ? -1 : 1, 0, 6, 0xd8f2ff);
    g.hud.toast(_t('juego.clima.el_acero_resbala_en_el'), 2.2);
    return;
  }
  p.tipo = 'c';
  p.hielo!.visible = false;
  g.audio.playSwordSfx('crystal', { volume: 0.9, rate: 0.7 }, 'hielo_funde');
  g.impactVfx.shatter(p.x, 0.8, p.z, 1, 0, 14, 0xbfe6ff);
  g.vfxParticles.burst(p.x, 0.9, p.z, 0xe8f6ff, 26, { speed: 1.1, upward: 2.2, gravity: -0.5, life: 1.3, spread: 0.7 });
  g.hud.toast(_t('juego.clima.el_hielo_cede_habia_un'), 2.4);
}
