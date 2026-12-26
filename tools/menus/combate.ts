// HUD de combate de la propuesta: la barra ATB en cuatro cargas (el juego guarda hasta 4), en fila encima de las habilidades
import D from './datos.json'; import { A, bot, ic, medidas } from './comun';
const CEL = [20, 50, 80, 110], CW = 27, CH = 10, Y0 = 7, SK = 5, AW = 157, AH = 24, RECARGA = .24, MAXI = 4; // RECARGA: la del juego (simulacion.ts)
const im = (n: string) => { const i = new Image(); i.src = A + n + '.png'; return i; };
type Est = { ranuras: string[]; bolsa: Record<string, number> }; const PAL = ['potion_minor', 'potion_major', 'antidote', 'crystal_splinter'];
const COL: Record<string, string> = { fire: '#ff8a26', frost: '#8fe8ff', lightning: '#a9b8ff', night: '#a45cf0', crystal: '#7dffb0', physical: '#fff0c8' }, ic2 = (id: string) => (id === 'guard_break' || id === 'whirl' ? 'icon_' + id : 'icon_' + id);
const corto: Record<string, string> = { potion_minor: 'Poción menor', potion_major: 'Poción mayor', antidote: 'Antídoto', crystal_splinter: 'Astilla' };
export class Combate {
  atb = 3; pv = 120; jefe = false; pal: 'hab' | 'obj' = 'hab'; mira = -1; private falta = 0; private e: HTMLElement | null = null; private E!: Est; private g!: CanvasRenderingContext2D; private t = 0; private flash = [0, 0, 0, 0]; private I: Record<string, HTMLImageElement> = {}; private vivo = false; private pjefe = 1; private est = 3; private quieto = 0; private esc = 1; private quema = 0;
  constructor() { for (const n of ['atb_marco', 'atb_marco_on', 'atb_vacio', 'atb_carga', 'atb_llena', 'atb_gasto', 'atb_falta']) this.I[n] = im(n); }
  foto() { return this.jefe ? '75_combate_jefe' : this.pv < 40 ? '73_combate_critico' : this.pal === 'obj' ? '74_combate_objetos' : this.est >= 3 ? '70_combate_lleno' : this.est >= 1 ? '71_combate_medio' : '72_combate_vacio'; }
  botones() { const b = (k: string, t: string, on = false) => `<button data-cb="${k}" class="${on ? 'on' : ''}">${t}</button>`; return b('0', 'ATB vacía') + b('1.5', 'A medias') + b('4', 'Llena') + b('golpe', 'Recibir golpe') + b('jefe', 'Jefe', this.jefe); }
  boton(k: string) { if (k === 'golpe') { this.pv = this.pv < 20 ? 120 : Math.max(16, this.pv - 34); this.quema = this.pv < 120 ? 5 : 0; this.vida(); } else if (k === 'jefe') { this.jefe = !this.jefe; this.pjefe = .62; const e = this.e; if (e && this.vivo) this.monta(e, e.dataset.v!, this.E); } else { this.atb = this.est = +k; this.quieto = 1.2; this.fila(); } }
  para() { this.vivo = false; }
  monta(e: HTMLElement, v: string, E: Est) {
    this.e = e; this.E = E; this.vivo = true; e.dataset.v = v; const p = medidas.p;
    e.innerHTML = `<img class="foto" src="${A}${this.jefe ? 'f_jefe' : 'f_prados'}.jpg" alt=""><div class="hud"><div data-crit></div>${this.jefe ? `<div class="jefe"><b>Centinela de Cuarzo</b><div class="tubo"><i class="fan" style="transform:scaleX(${this.pjefe})"></i><i class="f" style="transform:scaleX(${this.pjefe})"></i><img class="m px" src="${A}jefe_marco.png" alt=""></div><span class="debil">Débil a ${ic('i_tormenta', '', 16, '--b')}Tormenta ${ic('i_escarcha', '', 16, '--b')}Escarcha</span></div>` : ''}
<div class="vida" data-vida><div class="retrato mk"><img class="px" src="assets/ui/player/sela_mini_portrait.png" alt="Sela"></div><div class="tubo"><i class="fan"></i><i class="f"></i><img class="m px" src="${A}vida_marco.png" alt=""><span class="pvn"></span><span class="estados"></span></div></div>
<div class="atb${v === 'B' ? ' rombo' : ''}"><div class="modos"></div>${v === 'B' ? '<div class="habs"></div>' : ''}<canvas width="${AW}" height="${AH}" style="width:${AW * p}px;height:${AH * p}px"></canvas>${v === 'B' ? '' : '<div class="habs"></div>'}</div></div>`;
    this.g = e.querySelector('canvas')!.getContext('2d')!; this.ult = ''; this.fila(); this.vida(); this.tic(0);
  }
  private coste(i: number) { return this.pal === 'obj' ? 0 : D.hechizos.find((h) => h.id === this.E.ranuras[i])!.atbCost; }
  private vida() { const v = this.e?.querySelector<HTMLElement>('[data-vida]'); if (!v || !this.vivo) return; const k = this.pv / 120; v.classList.toggle('crit', k < .3); v.querySelector<HTMLElement>('.f')!.style.transform = v.querySelector<HTMLElement>('.fan')!.style.transform = `scaleX(${k})`; v.querySelector('.pvn')!.innerHTML = `${this.pv} <small>/ 120</small>`; this.estados(); this.e!.querySelector('[data-crit]')!.className = k < .3 ? 'rojo' : ''; }
  /** solo estados de verdad, con sus segundos, y el escudo con su recarga (10 s en el juego) */
  private estados() { const n = this.e?.querySelector('.estados'); if (!n || !this.vivo) return; const h = `${this.quema > 0 ? `<span class="estado peor">${ic('i_fuego', '', 16, '--b')}${Math.ceil(this.quema)}</span>` : ''}<span class="estado esc${this.esc < 1 ? ' no' : ''}">${bot('esc')}<span class="escudo">${ic('i_def', '', 16, '--b')}<i style="height:${Math.round((1 - this.esc) * 8) * 12.5}%"></i></span></span>`; if (n.innerHTML !== h && this.ult !== h) { n.innerHTML = this.ult = h; } }
  private ult = '';
  private fila() {
    const c = this.e?.querySelector('.habs'); if (!c || !this.vivo) return; const o = this.pal === 'obj'; this.e!.querySelector('.modos')!.innerHTML = `<span class="modo${o ? '' : ' on'}">${bot('habs')}Habilidades</span><span class="modo${o ? ' on' : ''}">${bot('objs')}Objetos</span>`;
    c.innerHTML = [0, 1, 2, 3].map((i) => { const id = o ? PAL[i] : this.E.ranuras[i], h = D.hechizos.find((x) => x.id === id), n = o ? this.E.bolsa[id] ?? 0 : 0, k = this.coste(i), si = o ? n > 0 : this.atb >= k - .02, nom = o ? corto[id] : h!.name; return `<button class="hab${si ? '' : ' no'}${i === this.mira ? ' mira' : ''}" data-hab="${i + 1 + (o ? 4 : 0)}" data-n="${i}" tabindex="-1"><span class="fh${si ? ' lista_' : ''}">${ic(o ? `o_item_${id}_24` : `o_${ic2(id)}_24`, '', 24, '--p')}${o ? `<span class="can">${n}</span>` : ''}</span><span class="bt">${bot('c' + (i + 1 + (o ? 4 : 0)))}</span>${o ? '' : `<span class="rombos">${Array.from({ length: Math.round(k) }, (_, j) => ic(j < Math.floor(this.atb + .02) ? 'coste_lleno' : 'coste_vacio', '', 11, '--k2')).join('')}</span>`}<span class="nm">${nom}</span></button>`; }).join('');
    c.querySelectorAll<HTMLElement>('.hab').forEach((n) => { n.onpointerenter = () => { this.mira = +n.dataset.n!; c.querySelectorAll('.hab').forEach((m) => m.classList.toggle('mira', m === n)); }; n.onpointerleave = () => { this.mira = -1; n.classList.remove('mira'); }; }); this.nivel = Math.floor(this.atb + .02);
  }
  private nivel = -1;
  manda(o: string) {
    if (o === 'esc') { if (this.esc >= 1) { this.esc = 0; this.luz('#9beef8'); } return true; }
    if (o === 'sub-' || o === 'sub+') { this.pal = this.pal === 'hab' ? 'obj' : 'hab'; this.fila(); return true; } if (['arr', 'aba', 'ok', 'no'].includes(o)) return true; if (o === 'izq' || o === 'der') { this.mira = (this.mira + (o === 'der' ? 1 : -1) + 4) % 4; this.fila(); return true; }
    const n = o[0] === 'h' ? +o.slice(1) : 0; if (!n) return false; const pal = n > 4 ? 'obj' : 'hab', i = (n - 1) % 4; if (pal !== this.pal) this.pal = pal; const k = this.coste(i);
    if (pal === 'hab') { if (this.atb < k - .02) { this.falta = .7; this.mira = i; this.fila(); setTimeout(() => { this.mira = -1; this.fila(); }, 700); return true; } this.atb = Math.max(0, this.atb - k); const h = D.hechizos.find((x) => x.id === this.E.ranuras[i])!; this.luz(COL[h.element]); if (h.id === 'mend') { this.pv = Math.min(120, this.pv + 63); this.vida(); } }
    else { const id = PAL[i]; if (!(this.E.bolsa[id] > 0)) return true; this.E.bolsa[id]--; if (id === 'potion_minor') this.pv = Math.min(120, this.pv + 40); if (id === 'potion_major') this.pv = 120; if (id === 'crystal_splinter') this.atb = Math.min(MAXI, this.atb + 1); this.luz('#7dffb0'); this.vida(); }
    this.fila(); this.e!.querySelector(`[data-n="${i}"]`)?.classList.add('lanza'); return true;
  }
  private luz(c: string) { const n = document.createElement('div'); n.className = 'destello'; n.style.setProperty('--c', c); this.e!.querySelector('.foto')!.after(n); setTimeout(() => n.remove(), 600); }
  tic(dt: number) {
    if (!this.vivo || !this.g) return; this.t += dt; this.esc = Math.min(1, this.esc + dt / 10); this.quema = Math.max(0, this.quema - dt); this.estados(); this.falta = Math.max(0, this.falta - dt); const a = Math.floor(this.atb + .001); if (this.quieto > 0) this.quieto -= dt; else this.atb = Math.min(MAXI, this.atb + RECARGA * dt); if (Math.floor(this.atb + .001) > a) this.flash[a] = 1; if (Math.floor(this.atb + .02) !== this.nivel) this.fila();
    const g = this.g, I = this.I, k = this.mira >= 0 && this.pal === 'hab' ? this.coste(this.mira) : 0, puede = this.atb >= k - .02; g.clearRect(0, 0, AW, AH);
    CEL.forEach((x, i) => { const f = Math.max(0, Math.min(1, this.atb - i)); g.drawImage(I.atb_vacio, x, Y0);
      const tapa = (img: HTMLImageElement, d: number, h: number) => { for (let y = 0; y < CH; y++) { const o = Math.round(SK * (1 - y / (CH - 1))), u = CW - SK, s = Math.round(o + u * d), q = Math.round(o + u * h) - s; if (q > 0) g.drawImage(img, s, y, q, 1, x + s, Y0 + y, q, 1); } };
      const queda = k && puede ? Math.max(0, Math.min(1, this.atb - k - i)) : f; if (queda < f) { if (queda > 0) tapa(I.atb_llena, 0, queda); } else if (f >= .995) g.drawImage(I.atb_llena, x, Y0); else if (f > 0) { tapa(I.atb_carga, 0, f); g.fillStyle = '#d9fbff'; for (let y = 0; y < CH; y++) { const o = Math.round(SK * (1 - y / (CH - 1))) + Math.round((CW - SK) * f); g.fillRect(x + o - 2, Y0 + y, 2, 1); } }
      if (k) { const d = Math.max(0, Math.min(1, this.atb - k - i)), h = f; g.globalAlpha = .68 + Math.sin(this.t * 8) * .32; if (puede) { if (h > d) tapa(I.atb_gasto, d, h); } else if (i < Math.round(k) && f < .995) tapa(I.atb_falta, f, 1); g.globalAlpha = 1; }
      if (this.flash[i] > 0) { this.flash[i] -= dt * 2.6; g.globalAlpha = Math.max(0, this.flash[i]); g.fillStyle = '#fff'; for (let y = 0; y < CH; y++) { const o = Math.round(SK * (1 - y / (CH - 1))); g.fillRect(x + o, Y0 + y, CW - SK, 1); } g.globalAlpha = 1; } });
    g.drawImage(this.atb >= MAXI - .01 ? I.atb_marco_on : I.atb_marco, 0, 0); if (this.falta > 0 && Math.sin(this.t * 40) > 0) { g.fillStyle = '#ff5d5566'; g.fillRect(16, 5, 126, 14); }
  }
}
