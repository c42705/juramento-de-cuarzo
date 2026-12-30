import { t as _t } from '../i18n/index';
import { WEAPONS } from '../data/items';
import { ESPECIALES } from '../data/especiales';
import { LEGENDARIAS } from '../data/combos';
import { CARGA_MAX, cargaMaxDe, colorArma } from '../systems/equipos';
import type { PersistentProgress } from '../types';
import { psGlyph } from './glyphs';
import { botonEspecial } from './tutorial';

/** El aro de combate: el arma en el centro, su carga alrededor (y dentro, las de reserva) y cuatro iconos en la posicion de los botones. Sin letra. */

/** una cara del rombo, ya resuelta por la interfaz: habilidad con su coste u objeto con lo que queda */
export interface Cara { icono: string; nombre: string; coste?: number; quedan?: number; /** estilo con --rareza, para el borde de los objetos */ borde?: string; /** hueco aun cerrado: nivel en que se abre */ nivel?: number; bloqueado?: boolean; /** silenciado: se ve apagado y no lanza */ apagado?: boolean }

const BOTON = ['circle', 'triangle', 'square', 'cross'] as const;
const RADIO = [46, 37.8, 32.6], GRUESO = [7.5, 3.2, 3.2];
/** segmento de aro numero i entre `segs` partes, dejando un hueco igual de ancho en todos los radios */
const arco = (r: number, i: number, segs: number): string => {
  const paso = (2 * Math.PI) / segs;
  const h = 7.8 / r / 2, a = -Math.PI / 2 + i * paso + h, b = a + paso - 2 * h, q = (t: number) => `${(50 + r * Math.cos(t)).toFixed(2)} ${(50 + r * Math.sin(t)).toFixed(2)}`;
  return `M${q(a)}A${r} ${r} 0 0 1 ${q(b)}`;
};
const CSS = `
#aro{--u:max(.74px,calc(min(100vw,177.78dvh)/1920));position:fixed;right:max(calc(4*var(--u)),env(safe-area-inset-right));bottom:max(calc(4*var(--u)),env(safe-area-inset-bottom));width:calc(400*var(--u));height:calc(366*var(--u));z-index:14;pointer-events:none;opacity:0;visibility:hidden;will-change:opacity;transition:opacity .2s,visibility .2s}
#aro.ver{opacity:1;visibility:visible}#aro:not(.ver) *{pointer-events:none!important}
#aro::before{content:'';position:absolute;inset:0;background:radial-gradient(closest-side,rgba(5,6,10,.5),rgba(5,6,10,0))}
#aro>*{position:absolute}
#aro svg.barras{left:calc(118*var(--u));top:calc(98*var(--u));width:calc(164*var(--u));height:calc(164*var(--u));overflow:visible}
#aro svg.barras g{transform-origin:50px 50px}
#aro .filo{fill:none;stroke:#c39a5e}#aro .hueco{fill:none;stroke:#10131b}
#aro .llena{fill:none;stroke:var(--c);stroke-dasharray:0 300;opacity:.55}#aro .llena.si{opacity:1}
#aro .g0 .llena.si{stroke-width:7.4}#aro .hueco.falta{stroke:#a8362a}
#aro .arma{left:calc(141*var(--u));top:calc(121*var(--u));width:calc(118*var(--u));height:calc(118*var(--u));padding:0;border:0;border-radius:50%;display:grid;place-items:center;pointer-events:auto;background:radial-gradient(circle at 46% 44%,color-mix(in srgb,var(--c) 40%,#5a5f6b),color-mix(in srgb,var(--c) 22%,#171a23) 52%,#0a0c12 82%)}
#aro .arma img{width:66%;height:66%;object-fit:contain;filter:drop-shadow(0 0 1px #fff8) drop-shadow(0 2px 3px #000) brightness(1.3)}
#aro .b{width:calc(68*var(--u));height:calc(68*var(--u));padding:0;border:0;background:none;pointer-events:auto;color:#fff3d6;font-family:inherit}
#aro .b0{left:calc(290*var(--u));top:calc(146*var(--u))}#aro .b1{left:calc(166*var(--u));top:calc(22*var(--u))}#aro .b2{left:calc(42*var(--u));top:calc(146*var(--u))}#aro .b3{left:calc(166*var(--u));top:calc(270*var(--u))}
#aro .cara{display:block;width:100%;height:100%;border-radius:50%;overflow:hidden;background:radial-gradient(circle at 45% 38%,#4a4334,#14131a 78%);box-shadow:0 0 0 calc(1.6*var(--u)) var(--rareza,#c39a5e),0 0 0 calc(3.2*var(--u)) #0a0b10b0,0 calc(3*var(--u)) calc(8*var(--u)) #000a}
#aro .cara img{width:100%;height:100%;display:block;transform:scale(1.18)}#aro .objeto .cara img{transform:scale(.8);object-fit:contain}
#aro .bt{position:absolute;right:calc(-9*var(--u));bottom:calc(-7*var(--u));font-size:calc(30*var(--u));line-height:1;display:grid;place-items:center}#aro .b2 .bt{right:auto;left:calc(-9*var(--u))}
#aro .bt svg{width:1em;height:1em;display:block}#aro .bt .ps-glyph{margin:0;display:block}
#aro .bt kbd{min-width:calc(25*var(--u));height:calc(25*var(--u));padding:0 calc(4*var(--u));display:grid;place-items:center;font:700 calc(16*var(--u))/1 'Spectral',Georgia,serif;color:#241a0c;background:linear-gradient(#f4e7c8,#cdb687);border-radius:calc(4*var(--u));box-shadow:0 1px 0 #6f5a34,0 0 0 1px #0009}
#aro .coste{position:absolute;left:0;right:0;top:calc(77*var(--u));display:flex;justify-content:center;gap:calc(6*var(--u))}#aro .b1 .coste{top:calc(-17*var(--u))}
#aro .coste i{width:calc(10*var(--u));height:calc(10*var(--u));transform:rotate(45deg);background:var(--c);box-shadow:0 0 0 1px #000b,0 0 calc(6*var(--u)) var(--c)}#aro .coste i.medio{clip-path:polygon(0 0,100% 0,0 100%)}
#aro .quedan{position:absolute;right:calc(-9*var(--u));top:calc(-8*var(--u));min-width:calc(27*var(--u));padding:0 calc(5*var(--u));text-align:center;font-weight:700;font-size:calc(18*var(--u));line-height:calc(24*var(--u));background:#0d0f16;border:1px solid #c39a5e;border-radius:calc(13*var(--u))}#aro .b2 .quedan{right:auto;left:calc(-9*var(--u))}
#aro .b.no{opacity:.5;filter:saturate(.15)}#aro .nv{position:absolute;inset:0;display:grid;place-items:center;font-size:calc(15*var(--u));font-weight:700;color:#cfc7b4;text-shadow:0 1px 2px #000;pointer-events:none}
#aro .especial{left:0;right:calc(4*var(--u));bottom:calc(100% + calc(2*var(--u)));display:flex;align-items:center;justify-content:flex-end;gap:calc(4*var(--u));white-space:nowrap;padding:calc(4*var(--u)) calc(7*var(--u)) calc(4*var(--u)) calc(20*var(--u));font-size:calc(17*var(--u));line-height:1;color:#f0e4cc;background:linear-gradient(90deg,rgba(8,10,15,0),rgba(8,10,15,.66));text-shadow:0 1px 3px #000,0 0 5px #000c;opacity:.55;transition:opacity .25s,color .25s,text-shadow .25s}
#aro .especial.lista{opacity:1;color:#ffe7b0;text-shadow:0 1px 3px #000,0 0 calc(8*var(--u)) rgba(255,207,115,.55)}
#aro .especial.brilla{animation:aro-especial .65s ease-out}
@keyframes aro-especial{0%{filter:brightness(2);transform:scale(1.07)}100%{filter:none;transform:none}}
#aro .especial kbd{min-width:calc(20*var(--u));height:calc(20*var(--u));padding:0 calc(4*var(--u));display:inline-grid;place-items:center;font:700 calc(13*var(--u))/1 'Spectral',Georgia,serif;color:#241a0c;background:linear-gradient(#f4e7c8,#cdb687);border-radius:calc(3*var(--u));box-shadow:0 1px 0 #6f5a34,0 0 0 1px #0009}
#aro .especial .ps-shoulder{font-size:calc(12*var(--u))}
#aro.rota .b:not(.no) .cara{animation:aro-late .7s ease-in-out infinite alternate}@keyframes aro-late{to{filter:brightness(1.35);box-shadow:0 0 0 calc(1.6*var(--u)) #ffd98a,0 0 calc(16*var(--u)) #ffce73}}
#aro .b.usa{opacity:1;filter:none;animation:aro-usa .32s ease-out}@keyframes aro-usa{0%{filter:brightness(2.6);transform:scale(1.28)}}
#aro .b.pide{animation:aro-no .3s}#aro svg.nega{animation:aro-no .3s}@keyframes aro-no{25%{translate:calc(-6*var(--u))}60%{translate:calc(5*var(--u))}}
#aro .flecha{width:0;height:0;border:calc(9*var(--u)) solid transparent;top:calc(171*var(--u));filter:drop-shadow(0 1px 1px #000)}
#aro .izq{left:calc(-2*var(--u));border-right:calc(13*var(--u)) solid var(--c)}#aro .der{right:calc(-2*var(--u));border-left:calc(13*var(--u)) solid var(--c)}
#aro .bolsa{display:none;left:calc(26*var(--u));bottom:calc(22*var(--u));width:calc(66*var(--u));height:calc(66*var(--u));border-radius:50%;border:1.5px solid #c39a5e;background:#12141cd0;pointer-events:auto;place-items:center;padding:0}#aro .bolsa img{width:62%;height:62%;object-fit:contain}
#aro.cambia .g0{animation:aro-sale .26s cubic-bezier(.2,.9,.3,1)}@keyframes aro-sale{0%{transform:scale(.72);opacity:.4}}
#aro.cambia .g1,#aro.cambia .g2{animation:aro-entra .3s cubic-bezier(.2,.9,.3,1)}@keyframes aro-entra{0%{transform:scale(1.25);opacity:0}}
#aro.cambia .arma img{animation:aro-gira .36s cubic-bezier(.2,1.3,.4,1)}@keyframes aro-gira{0%{transform:scale(.3) rotate(calc(var(--g)*-150deg));filter:brightness(3)}}
#aro.cambia .cara{animation:aro-vuelta .28s var(--d,0ms) cubic-bezier(.2,.8,.3,1) backwards}@keyframes aro-vuelta{0%{transform:perspective(300px) rotateY(calc(var(--g)*88deg));filter:brightness(2.2)}}
#aro .b1{--d:0ms}#aro .b0{--d:40ms}#aro .b2{--d:40ms}#aro .b3{--d:80ms}
@media (pointer:coarse){#aro{--u:max(.56px,calc(min(100cqw,177.78cqh)/2100));bottom:max(96px,calc(env(safe-area-inset-bottom) + 86px))}#aro .bolsa{display:grid}#aro .bt,#aro .especial{display:none}}
@container stage (max-height:460px){
  #aro{width:158px;height:154px;right:max(6px,env(safe-area-inset-right));bottom:max(106px,calc(env(safe-area-inset-bottom) + 96px))}
  #aro svg.barras{left:42px;top:40px;width:74px;height:74px}
  #aro .arma{left:53px;top:51px;width:52px;height:52px}
  #aro .b{width:44px;height:44px}
  #aro .b0{left:112px;top:55px}#aro .b1{left:57px;top:2px}#aro .b2{left:2px;top:55px}#aro .b3{left:57px;top:108px}
  #aro .bolsa{left:2px;top:108px;bottom:auto;width:44px;height:44px}
  #aro .coste{top:46px;gap:3px}#aro .b1 .coste{top:-8px}#aro .coste i{width:6px;height:6px}
  #aro .quedan{right:-4px;top:-4px;min-width:18px;font-size:11px;line-height:16px;padding:0 3px}#aro .b2 .quedan{left:-4px}
  #aro .nv{font-size:10px}
  #aro .flecha{display:none}
}
@container stage (max-height:260px){
  #aro{width:148px;height:144px;right:4px;bottom:6px}
  #aro svg.barras{left:37px;top:35px;width:74px;height:74px}
  #aro .arma{left:48px;top:46px;width:52px;height:52px}
  #aro .b{width:44px;height:44px}
  #aro .b0{left:102px;top:50px}#aro .b1{left:52px;top:0}#aro .b2{left:2px;top:50px}#aro .b3{left:52px;top:100px}
  #aro .bolsa{left:2px;top:100px;bottom:auto;width:44px;height:44px}
  #aro .flecha{display:none}
}
@media (prefers-reduced-motion:reduce){#aro *{animation-duration:.01s!important}}
`;

export class Aro {
  /** en pantallas tactiles no hay R1: un boton alterna habilidades y objetos */
  bolsa = false;
  private readonly el = document.getElementById('aro')!;
  private readonly svg: SVGSVGElement;
  private segs = 0;
  private grupos: SVGGElement[] = [];
  private llenas: SVGPathElement[][] = [];
  private huecos: SVGPathElement[] = [];
  private readonly arma: HTMLButtonElement;
  private readonly botones: HTMLButtonElement[];
  private readonly flechas: HTMLElement[];
  private readonly especialEl: HTMLElement;
  private readonly claves = ['', '', '', '', ''];
  private valores: number[] = [];
  private activo = -1;
  private verClase: boolean | null = null;
  private rotaClase: boolean | null = null;
  private especialClave = '';
  private especialTexto = '';
  private especialListo: boolean | null = null;
  private readonly noClases: Array<boolean | undefined> = [];

  constructor(avisa: { habilidad(i: number): void; objeto(i: number): void; cambia(): void }) {
    const s = document.createElement('style');
    s.textContent = CSS;
    document.head.append(s);
    this.el.innerHTML = _t('ui.aro.button_class_arma_type_button', { p0: '', p1: BOTON.map((_, i) => `<button class="b b${i}" type="button"></button>`).join('') });
    this.especialEl = document.createElement('div');
    this.especialEl.className = 'especial apagada';
    this.el.append(this.especialEl);
    this.svg = this.el.querySelector('svg.barras')!;
    this.armaArcos(CARGA_MAX);
    this.arma = this.el.querySelector('.arma')!;
    this.botones = [...this.el.querySelectorAll<HTMLButtonElement>('.b')];
    this.flechas = [...this.el.querySelectorAll<HTMLElement>('.flecha')];
    this.botones.forEach((b, i) => b.addEventListener('click', () => (b.classList.contains('objeto') ? avisa.objeto(i) : avisa.habilidad(i))));
    this.arma.addEventListener('click', () => avisa.cambia());
    this.el.querySelector('.bolsa')!.addEventListener('click', () => (this.bolsa = !this.bolsa));
  }

  private armaArcos(segs: number): void {
    this.segs = segs;
    this.svg.innerHTML = RADIO.map(
      (r, k) =>
        `<g class="g${k}">${Array.from(
          { length: segs },
          (_, i) =>
            `${k ? '' : `<path class="filo" d="${arco(r, i, segs)}" stroke-width="${GRUESO[0] + 2.4}"/>`}<path class="hueco" d="${arco(r, i, segs)}" stroke-width="${GRUESO[k]}"/><path class="llena" pathLength="100" d="${arco(r, i, segs)}" stroke-width="${GRUESO[k] - (k ? 0 : 1)}"/>`
        ).join('')}</g>`
    ).join('');
    this.grupos = [...this.svg.querySelectorAll('g')];
    this.llenas = this.grupos.map((x) => [...x.querySelectorAll<SVGPathElement>('.llena')]);
    this.huecos = [...this.grupos[0].querySelectorAll<SVGPathElement>('.hueco')];
    this.valores = Array.from({ length: 3 * segs }, () => -1);
    this.claves[4] = '';
  }

  /** cambiaron los botones del mando: vuelve a dibujar las caras */
  refresca(): void {
    this.claves.fill('');
  }

  /** Pre-llena y rasteriza #aro una vez en segundo plano para evitar el tiron de capa al entrar al primer combate. */
  calienta(p: PersistentProgress, caras: Cara[], mando: boolean): void {
    this.dibuja(p, caras, false, mando, 0, false);
    if (this.el.classList.contains('ver')) return;
    const st = this.el.style;
    st.transition = 'none';
    st.opacity = '0.001';
    st.visibility = 'visible';
    requestAnimationFrame(() => requestAnimationFrame(() => this.finCalienta()));
  }

  private finCalienta(): void {
    const st = this.el.style;
    st.transition = '';
    st.opacity = '';
    st.visibility = '';
  }

  pinta(p: PersistentProgress, caras: Cara[], pelea: boolean, rota: boolean, mando: boolean, shieldCooldown = 0): void {
    if (this.verClase !== pelea) { if (pelea) this.finCalienta(); this.el.classList.toggle('ver', pelea); this.verClase = pelea; }
    if (!pelea) return;
    this.dibuja(p, caras, rota, mando, shieldCooldown, true);
  }

  private dibuja(p: PersistentProgress, caras: Cara[], rota: boolean, mando: boolean, shieldCooldown: number, animar: boolean): void {
    if (this.rotaClase !== rota) { this.el.classList.toggle('rota', rota); this.rotaClase = rota; }
    const segs = cargaMaxDe(p);
    if (segs !== this.segs) this.armaArcos(segs);
    const n = p.equipos.length, a = p.equipoActivo, sig = (a + 1) % n, ant = (a + n - 1) % n;
    const clave = `${a}|${p.equipos.map((e) => e.arma).join()}|${p.equippedWeapon}`;
    if (clave !== this.claves[4]) {
      this.claves[4] = clave;
      const c = colorArma(p.equippedWeapon), w = WEAPONS[p.equippedWeapon];
      this.el.style.setProperty('--c', c);
      this.arma.querySelector('img')!.src = w.icon;
      this.arma.setAttribute('aria-label', n > 1 ? _t('ui.aro.cambiar_equipo', { p0: w.name }) : w.name);
      [sig, ant].forEach((j, k) => {
        const hay = k === 0 ? n > 1 : n > 2;
        this.grupos[k + 1].style.display = hay ? '' : 'none';
        if (hay) this.grupos[k + 1].style.setProperty('--c', colorArma(p.equipos[j].arma));
        this.flechas[1 - k].style.display = hay ? '' : 'none';
        if (hay) this.flechas[1 - k].style.setProperty('--c', colorArma(p.equipos[j].arma));
      });
      if (animar && this.activo >= 0 && this.activo !== a) {
        this.el.style.setProperty('--g', a === (this.activo + 1) % n ? '1' : '-1');
        this.anima(this.el, 'cambia', 420);
      }
      this.activo = a;
    }
    const wid = p.equippedWeapon, esp = ESPECIALES[wid];
    if (esp) {
      const seg = shieldCooldown > 0 ? Math.ceil(shieldCooldown) : 0;
      const k = `${wid}|${mando}|${seg}`;
      const texto = seg > 0
        ? _t('ui.aro.especial_espera', { p0: botonEspecial(mando), p1: esp.nombre, p2: seg })
        : _t('ui.aro.especial', { p0: botonEspecial(mando), p1: esp.nombre });
      if (k !== this.especialClave || texto !== this.especialTexto) {
        this.especialClave = k;
        this.especialTexto = texto;
        this.especialEl.innerHTML = texto;
        this.especialListo = null;
      }
      const coste = LEGENDARIAS[wid] ? 2 : 1, listo = p.atb >= coste && shieldCooldown <= 0;
      const antesListo = this.especialListo === true;
      if (this.especialListo !== listo) {
        this.especialListo = listo;
        this.especialEl.classList.toggle('lista', listo);
        this.especialEl.classList.toggle('apagada', !listo);
        if (animar && listo && !antesListo) this.anima(this.especialEl, 'brilla', 650);
      }
    } else {
      this.especialEl.style.display = 'none';
    }
    const cargas = [p.atb, n > 1 ? p.equipos[sig].atb : 0, n > 2 ? p.equipos[ant].atb : 0];
    cargas.forEach((v, k) => {
      for (let i = 0; i < segs; i++) {
        const f = Math.round(Math.max(0, Math.min(1, v - i)) * 200) / 2, q = k * segs + i;
        if (this.valores[q] === f) continue;
        this.valores[q] = f;
        this.llenas[k][i].style.strokeDasharray = `${f} 300`;
        this.llenas[k][i].classList.toggle('si', f >= 100);
      }
    });
    caras.forEach((x, i) => {
      const b = this.botones[i], k = `${x.icono}|${x.nombre}|${x.coste}|${x.quedan}|${x.nivel}|${x.bloqueado}|${x.apagado}|${mando}`;
      if (k !== this.claves[i]) {
        this.claves[i] = k;
        const pie = x.bloqueado
          ? _t('ui.aro.span_class_nv_nv_span', { p0: x.nivel })
          : x.coste !== undefined
          ? `<span class="coste">${Array.from({ length: Math.ceil(x.coste) }, (_, j) => `<i${j + 1 > x.coste! ? ' class="medio"' : ''}></i>`).join('')}</span>`
          : `<span class="quedan">${x.quedan}</span>`;
        b.innerHTML = x.bloqueado
          ? `<span class="cara"></span>${pie}<span class="bt">${mando ? psGlyph(BOTON[i]) : `<kbd>${i + 1}</kbd>`}</span>`
          : `<span class="cara"><img src="${x.icono}" alt=""></span>${pie}<span class="bt">${mando ? psGlyph(BOTON[i]) : `<kbd>${i + (x.coste !== undefined ? 1 : 5)}</kbd>`}</span>`;
        b.style.cssText = x.borde ?? '';
        b.classList.toggle('objeto', !x.bloqueado && x.quedan !== undefined);
        b.setAttribute(
          'aria-label',
          x.bloqueado
            ? _t('ui.aro.nv_aria', { p0: x.nombre, p1: x.nivel })
            : x.coste !== undefined
              ? _t('ui.aro.carga_aria', { p0: x.nombre, p1: x.coste, p2: x.apagado ? _t('ui.aro.silenciado_aria') : '' })
              : _t('ui.aro.quedan_aria', { p0: x.nombre, p1: x.quedan }),
        );
      }
      const no = x.bloqueado ? true : x.coste !== undefined ? p.atb < x.coste || Boolean(x.apagado) : !x.quedan;
      if (this.noClases[i] !== no) { b.classList.toggle('no', no); this.noClases[i] = no; }
    });
  }

  /** se uso: destello del icono */
  usa(i: number): void {
    this.anima(this.botones[i], 'usa', 320);
  }
  /** no alcanza la carga: el icono niega y los cuartos que faltan se ponen rojos */
  falta(i: number, coste: number, tiene: number): void {
    this.anima(this.botones[i], 'pide', 300);
    this.anima(this.svg, 'nega', 300);
    this.huecos.forEach((h, j) => h.classList.toggle('falta', j < Math.ceil(coste) && tiene < j + 1));
    window.setTimeout(() => this.huecos.forEach((h) => h.classList.remove('falta')), 550);
  }
  private anima(el: Element, clase: string, ms: number): void {
    el.classList.remove(clase);
    void (el as HTMLElement).getBoundingClientRect();
    el.classList.add(clase);
    window.setTimeout(() => el.classList.remove(clase), ms);
  }
}
