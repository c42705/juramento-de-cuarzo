import { t as _t } from '../i18n/index';
import * as THREE from 'three';
import type { Elemento } from '../data/combos';
import type { SubjefeDef } from '../data/subjefes';
import type { JuramentoGame } from '../main';
import type { LiveEnemy } from '../systems/combat';
import type { StatusType } from '../types';
import { disposeObject, warningTexture } from '../world/scenery';

/**
 * Subjefes de noche: el mismo dibujo con otra luz y magia constante, mas nivel, mas vida y un ataque que no tiene la version de dia.
 * Cuando vuelven lo decide nocheEspecial (data/subjefes.ts).
 */
interface Nocturno { luz: number; el: Elemento; estado?: StatusType; ataque: 'lluvia' | 'cerco' | 'cruz' }
export const NOCTURNOS: Record<string, Nocturno> = {
  garza_blanca: { luz: 0x86b4ff, el: 'escarcha', estado: 'chill', ataque: 'lluvia' },
  mastin_brasas: { luz: 0xb07cff, el: 'noche', ataque: 'cerco' },
  confesor_pendulo: { luz: 0xff6a5a, el: 'fuego', estado: 'burn', ataque: 'cruz' },
};
export const NIVELES_DE_MAS = 8;
export const VIDA_NOCTURNA = 1.35;
export const ATAQUE_NOCTURNO = 1.15;
export const nombreNocturno = (s: SubjefeDef): string => _t('juego.nocturnos.noche', { p0: s.nombre });

/** Circulo que avisa en el suelo y estalla al cerrarse */
export interface Marca { x: number; z: number; r: number; t: number; dur: number; mesh: THREE.Mesh; de: LiveEnemy; n: Nocturno }

const GEO = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
GEO.userData.shared = true;

function pon(g: JuramentoGame, de: LiveEnemy, n: Nocturno, x: number, z: number, r: number, dur: number, espera = 0): void {
  const b = g.currentZone?.bounds;
  if (b) { x = Math.max(b.minX, Math.min(b.maxX, x)); z = Math.max(b.minZ, Math.min(b.maxZ, z)); }
  const mesh = new THREE.Mesh(GEO, new THREE.MeshBasicMaterial({ map: warningTexture(), color: n.luz, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  mesh.position.set(x, 0.07, z);
  mesh.scale.setScalar(r);
  mesh.renderOrder = 8;
  g.scene.add(mesh);
  g.marcas.push({ x, z, r, t: -espera, dur, mesh, de, n });
}

export function quitaMarcas(g: JuramentoGame): void {
  for (const m of g.marcas) { g.scene.remove(m.mesh); disposeObject(m.mesh); }
  g.marcas = [];
}

function lanza(g: JuramentoGame, e: LiveEnemy, n: Nocturno, furia: boolean): void {
  const o = g.playerGroup.position;
  g.audio.suena('acolito_runas');
  if (n.ataque === 'lluvia') { // cae donde va estando Sela: hay que seguir andando
    e.lluvia = { quedan: furia ? 7 : 5, t: 0 };
  } else if (n.ataque === 'cerco') { // anillo alrededor de Sela y, un momento despues, el centro
    const giro = Math.random() * 6.283, k = furia ? 8 : 6, R = furia ? 2.5 : 2.2;
    for (let i = 0; i < k; i++) { const a = giro + (i / k) * 6.283; pon(g, e, n, o.x + Math.cos(a) * R, o.z + Math.sin(a) * R, 0.95, 0.95); }
    pon(g, e, n, o.x, o.z, 1.35, 1.0, 0.75);
  } else { // aspa que sale del subjefe; con media vida, otra girada detras
    const a0 = Math.atan2(o.z - e.z, o.x - e.x);
    for (let v = 0; v < (furia ? 2 : 1); v++) for (let b = 0; b < 4; b++) for (let i = 0; i < 4; i++) {
      const a = a0 + b * (Math.PI / 2) + v * (Math.PI / 4), d = 1.7 + i * 1.75;
      pon(g, e, n, e.x + Math.cos(a) * d, e.z + Math.sin(a) * d, 0.95, 0.9, i * 0.12 + v * 0.8);
    }
  }
}

export function llevaNocturnos(g: JuramentoGame, dt: number): void {
  const o = g.playerGroup.position;
  for (const e of g.enemies) {
    if (!e.nocturno || e.dead) continue;
    const n = NOCTURNOS[e.arch.kind];
    if (!n) continue;
    // magia constante: brasas del color de su luz subiendo por el cuerpo
    if (Math.random() < dt * 16) g.magia.soltar(n.el, e.x + (Math.random() - 0.5) * e.talla * 0.7, 0.2 + Math.random() * e.talla * 0.7, e.z + 0.2, 1, 0, 0.9, 0.6, 0.3);
    if (e.lluvia) {
      e.lluvia.t -= dt;
      if (e.lluvia.t <= 0) {
        pon(g, e, n, o.x, o.z, 1.05, 0.85);
        e.lluvia.t = 0.42;
        if (--e.lluvia.quedan <= 0) e.lluvia = undefined;
      }
    }
    e.nocturno.espera -= dt;
    if (e.nocturno.espera <= 0 && e.telegraph <= 0 && !g.marcas.length && Math.hypot(e.x - o.x, e.z - o.z) < e.arch.aggroRange && !e.statuses.some((s) => s.type === 'stagger' || s.type === 'frozen')) {
      const furia = e.hp < e.maxHp * 0.5;
      e.nocturno.espera = (furia ? 5.5 : 7.5) + Math.random() * 2;
      lanza(g, e, n, furia);
    }
  }
  if (!g.marcas.length) return;
  g.marcas = g.marcas.filter((m) => {
    m.t += dt;
    if (m.t < 0) return true;
    const mat = m.mesh.material as THREE.MeshBasicMaterial, k = Math.min(1, m.t / m.dur);
    mat.opacity = 0.25 + 0.65 * k;
    if (k < 1 && !m.de.dead) return true;
    g.scene.remove(m.mesh);
    disposeObject(m.mesh);
    if (m.de.dead) return false;
    if (m.n.el === 'fuego') { g.magia.columna(m.x, m.z + 0.05, 2.2); g.magia.soltar('fuego', m.x, 0.4, m.z, 12, 0, 1.8, 1.6, 0.5); }
    else { g.magia.remate(m.n.el, m.x, m.z, 1, 0); g.impactVfx.ring(m.x, m.z, m.r * 2, m.n.luz); }
    g.audio.suena('acolito_conjuro', { volume: 0.5, rate: 0.9, jitter: 0.08, minGapMs: 90 }, () => g.audio.sfx('spell', { rate: 0.8 }));
    if (Math.hypot(o.x - m.x, o.z - m.z) < m.r + 0.2) g.damagePlayer(m.de.scaledAtk * 0.9, m.n.estado, m.x, m.z, m.de, false);
    return false;
  });
}
