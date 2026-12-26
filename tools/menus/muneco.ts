// Sela de verdad (el muneco del juego, por capas) en su hornacina: respira, gira, prueba la ropa y se le ven los accesorios
import { SelaRig, type SelaAction } from '../../src/systems/selaRig'; import { SELA_PUNTOS, SELA_RECT } from '../../src/data/selaAnim';
import type { ArmorId, WeaponId } from '../../src/types';
const A = 'prueba/menus/', img = (f: string) => { const i = new Image(); i.src = A + f + '.png'; return i; };
export const W = 140, H = 180; const DX = 82, DY = 5; // recorte del lienzo de 304x216
type Pt = [number, number]; interface Ancla { izq: Pt; pies: [Pt, Pt]; pecho: Pt | null; cinto: Pt; cab: number }
// donde va cada cosa segun hacia donde mira, en pixeles del lienzo del muneco (reposo). Para el combate habria que exportarlas por cuadro, como SELA_PUNTOS
const ANCLAS: Record<string, Ancla> = {
  S: { izq: [171, 129], pies: [[142, 158], [163, 158]], pecho: [152, 98], cinto: [164, 119], cab: 62 },
  N: { izq: [133, 129], pies: [[142, 158], [162, 158]], pecho: null, cinto: [141, 119], cab: 62 },
  '': { izq: [171, 126], pies: [[131, 160], [167, 160]], pecho: [158, 101], cinto: [142, 122], cab: 67 },
  D: { izq: [170, 128], pies: [[138, 158], [166, 158]], pecho: [155, 99], cinto: [145, 121], cab: 63 },
  U: { izq: [168, 127], pies: [[138, 158], [164, 158]], pecho: null, cinto: [158, 120], cab: 63 },
};
const V: [number, number][] = [[0, 1], [.8, .8], [1, 0], [.8, -.8], [0, -1], [-.8, -.8], [-1, 0], [-.8, .8]]; // ocho rumbos
const LUZ: Record<string, string> = { ember_ring: '255,138,38', miner_lamp: '255,190,90', amber_heart: '255,150,40', summit_bell: '190,235,255', salt_shell: '120,235,220', swift_boots: '200,240,255' };
interface Mota { x: number; y: number; vx: number; vy: number; t: number; d: number; c: string }
export class Muneco {
  readonly lienzo = document.createElement('canvas'); private g = this.lienzo.getContext('2d')!; readonly rig = new SelaRig();
  private esc = img('sela_escena'); private aro = img('sela_aro'); private ac: Record<string, HTMLImageElement> = {}; private motas: Mota[] = []; private t = 0; private rumbo = 0; private brillo = 0; private cb = '255,227,154'; acc = 'none'; aura = '';
  constructor() { this.lienzo.width = W; this.lienzo.height = H; for (const k of Object.keys(LUZ)) this.ac[k] = img('a_' + k); this.rig.face(0, 1); }
  viste(armor: string, arma: string, acc: string) { this.aura = ''; this.acc = acc.slice(4); void this.rig.equip(armor as ArmorId, arma as WeaponId); }
  gira(d: number) { this.rumbo = (this.rumbo + d + 8) % 8; const [x, z] = V[this.rumbo]; this.rig.face(x, z); this.rig.face(x, z); }
  frente() { this.rumbo = 0; this.rig.face(0, 1); this.rig.face(0, 1); }
  gesto(a: SelaAction, color = '255,227,154') { this.rig.face(1, .1); this.rig.play(a); this.cb = color; this.brillo = 1; for (let i = 0; i < 26; i++) { const an = Math.random() * 6.28; this.motas.push({ x: 70 + Math.cos(an) * 34, y: 156 + Math.sin(an) * 6, vx: Math.cos(an) * 5, vy: -22 - Math.random() * 34, t: 0, d: .7 + Math.random() * .7, c: color }); } }
  private halo(x: number, y: number, r: number, c: string, a: number) { const g = this.g, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(.45, `rgba(${c},${a * .35})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  private chispa(x: number, y: number, c: string, a: number) { const g = this.g; x |= 0; y |= 0; g.fillStyle = `rgba(${c},${a * .45})`; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x, y, 1, 1); }
  tic(dt: number) {
    this.t += dt; const g = this.g, t = this.t, r = this.rig as unknown as { frame: number; view: string; side: number; armor: string }; if (!this.rig.update(dt, 0, false)) { /* mismo cuadro */ }
    if (!this.rig.busy && this.brillo > 0 && this.brillo < .5) { const [x, z] = V[this.rumbo]; this.rig.face(x, z); this.rig.face(x, z); }
    this.brillo = Math.max(0, this.brillo - dt * .8); g.clearRect(0, 0, W, H); g.drawImage(this.esc, 0, 0);
    g.globalCompositeOperation = 'lighter'; const f = Math.sin(t * 9) * .5 + Math.sin(t * 13.7) * .5; this.halo(10, 148, 26, '255,150,60', .3 + f * .06); this.halo(130, 148, 26, '255,150,60', .3 - f * .06); this.halo(70, 66, 52, '90,190,230', .1 + Math.sin(t * 1.3) * .05);
    if (this.aura) { this.halo(70, 154, 46, this.aura, .5 + Math.sin(t * 3) * .12); this.halo(70, 96, 58, this.aura, .3); if (Math.random() < dt * 12) this.motas.push({ x: 44 + Math.random() * 52, y: 157, vx: 0, vy: -16 - Math.random() * 22, t: 0, d: 1.6, c: this.aura }); }
    if (this.brillo) this.halo(70, 120, 66, this.cb, this.brillo * .6); g.globalAlpha = .3 + Math.sin(t * 2) * .14 + this.brillo * .5; g.drawImage(this.aro, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    const quieto = !this.rig.busy, v = ANCLAS[quieto ? r.view : ''] ?? ANCLAS.S, esp = r.side < 0 && r.view !== 'S' && r.view !== 'N', q = (p: Pt, dy = 0): Pt => [(esp ? 304 - p[0] : p[0]) - DX, p[1] + dy - DY];
    const top = SELA_RECT[`cuerpo_${r.armor}_a`]?.[r.frame * 6 + 5] ?? v.cab, res = quieto ? Math.max(-3, Math.min(3, top - v.cab)) : 0, detras = r.view === 'N' || r.view === 'U'; void SELA_PUNTOS;
    const a = this.acc, c = LUZ[a];
    const pon = () => { if (!c || !quieto) return; const im = this.ac[a], pl = (p: Pt, giro = 0, esps = false) => { g.save(); g.translate(Math.round(p[0]), Math.round(p[1])); g.rotate(giro); if (esps) g.scale(-1, 1); g.drawImage(im, -(im.width >> 1), 0); g.restore(); };
      if (a === 'ember_ring') { const p = q(v.izq, res); g.globalCompositeOperation = 'lighter'; this.halo(p[0], p[1], 13 + f, c, .75 + f * .12); g.globalCompositeOperation = 'source-over'; pl([p[0], p[1] - 2]); if (Math.random() < dt * 7) this.motas.push({ x: p[0], y: p[1], vx: (Math.random() - .5) * 5, vy: -10 - Math.random() * 9, t: 0, d: .9, c }); }
      else if (a === 'swift_boots') { const al = Math.sin(t * 7) > 0 ? 0 : 1; g.globalCompositeOperation = 'lighter'; for (const p of v.pies) { const k = q(p); this.halo(k[0], k[1] + 3, 11, c, .34); } g.globalCompositeOperation = 'source-over'; const [i, d] = v.pies.map((p) => q(p)).sort((m, n) => m[0] - n[0]); if (r.view === '' || r.view === 'D' || r.view === 'U') { for (const p of [i, d]) pl([p[0] + (esp ? 4 : -4), p[1] - 5 - al], 0, esp); } else { pl([i[0] - 6, i[1] - 5 - al]); pl([d[0] + 6, d[1] - 5 - al], 0, true); } if (Math.random() < dt * 4) this.motas.push({ x: 60 + Math.random() * 22, y: 158, vx: 0, vy: -6, t: 0, d: .8, c }); }
      else if (a === 'miner_lamp') { const p = q(v.cinto, res), gi = Math.sin(t * 1.9) * .09; g.globalCompositeOperation = 'lighter'; this.halo(p[0], p[1] + 8, 26 + f, c, .5 + f * .05); this.halo(p[0], 160, 30, c, .16); g.globalCompositeOperation = 'source-over'; pl(p, gi); }
      else if (a === 'summit_bell') { const p = q(v.cinto, res); pl(p, Math.sin(t * 3.1) * .16 * (Math.sin(t * .7) > 0 ? 1 : .25)); if (Math.random() < dt * 9) this.motas.push({ x: 38 + Math.random() * 64, y: 54, vx: (Math.random() - .5) * 5, vy: 13 + Math.random() * 6, t: 0, d: 5, c }); }
      else if (a === 'salt_shell') { const p = q(v.cinto, res); g.globalCompositeOperation = 'lighter'; this.halo(p[0], p[1] + 5, 14 + Math.sin(t * 1.6) * 3, c, .4); g.globalCompositeOperation = 'source-over'; pl(p, Math.sin(t * 1.5) * .06); }
      else if (a === 'amber_heart' && v.pecho) { const p = q(v.pecho, res), k = Math.max(0, Math.sin(t * 5.2)) ** 6; g.globalCompositeOperation = 'lighter'; this.halo(p[0], p[1] + 6, 15 + k * 7, c, .4 + k * .4); g.globalCompositeOperation = 'source-over'; pl(p); } };
    if (detras) pon(); g.fillStyle = 'rgba(4,6,12,.5)'; g.beginPath(); g.ellipse(70, 160, 21, 4, 0, 0, 7); g.fill();
    g.drawImage(this.rig.canvas, DX, DY, W, H - 1, 0, 0, W, H - 1); if (!detras) pon();
    if (this.brillo > .5) { g.globalCompositeOperation = 'lighter'; this.halo(70, 112, 44, this.cb, (this.brillo - .5) * .9); g.globalCompositeOperation = 'source-over'; }
    if (Math.random() < dt * 1.6) this.motas.push({ x: 32 + Math.random() * 76, y: 150, vx: (Math.random() - .5) * 3, vy: -7 - Math.random() * 5, t: 0, d: 5, c: '120,220,245' });
    g.globalCompositeOperation = 'lighter'; this.motas = this.motas.filter((m) => { m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt; const k = m.t / m.d; if (k >= 1 || m.y > 160) return false; this.chispa(m.x, m.y, m.c, Math.min(1, k * 6, (1 - k) * 2) * .85); return true; }); g.globalCompositeOperation = 'source-over';
  }
}
