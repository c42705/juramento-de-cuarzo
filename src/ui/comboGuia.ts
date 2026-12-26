import { COMBOS, type Golpe } from '../data/combos';

/** Cadena en curso (rombo hueco = debil, macizo = fuerte), nombre del golpe, siguientes eslabones y carga del arma legendaria. */
const CSS = `
#cadena{position:fixed;left:max(18px,env(safe-area-inset-left,18px));top:calc(43% + 58px);width:230px;padding:9px 12px;border-left:3px solid var(--cad,#f0c258);background:linear-gradient(90deg,rgba(16,18,26,.86),rgba(16,18,26,.2));font-family:'Spectral',Georgia,serif;color:#e6dac2;pointer-events:none;z-index:24;opacity:0;transition:opacity .16s}
@media (max-width:860px),(pointer:coarse){#cadena{top:auto;bottom:max(208px,calc(env(safe-area-inset-bottom) + 194px))}}
#cadena.ver{opacity:1}
#cadena .pasos{display:flex;gap:9px;align-items:center;height:16px;padding-left:3px}
#cadena i{width:10px;height:10px;transform:rotate(45deg);border:2px solid var(--cad,#f0c258);box-sizing:border-box}
#cadena i.f{background:var(--cad,#f0c258);width:12px;height:12px}
#cadena b{display:block;margin-top:5px;font-size:17px;line-height:1.15;color:#fff3d2;text-shadow:0 2px 4px #000}
#cadena.remate b{color:var(--cad);font-size:20px}
#cadena .sig{margin-top:3px;font-size:13px;line-height:1.35;color:#cfc3a8}
#cadena kbd{font:700 12px 'Spectral',Georgia,serif;border:1px solid rgba(240,194,88,.55);border-radius:3px;padding:0 5px;margin-right:5px;color:#ffe29a}
#carga-arma{position:fixed;left:50%;transform:translateX(-50%);top:122px;display:none;align-items:center;gap:8px;font:700 12px 'Spectral',Georgia,serif;letter-spacing:.06em;color:var(--cad);text-shadow:0 1px 3px #000;pointer-events:none;z-index:24}
#carga-arma.ver{display:flex}
body:has(#menu-modal.visible,#shop-modal.visible) :is(#carga-arma,#cadena){display:none}
#carga-arma span{width:120px;height:5px;background:rgba(0,0,0,.6);outline:1px solid rgba(255,255,255,.22)}
#carga-arma em{display:block;height:100%;width:0;background:var(--cad)}
`;
export class ComboGuia {
  private readonly el = document.createElement('div');
  private readonly carga = document.createElement('div');
  private t = 0;
  private ultima = '';

  constructor() {
    const s = document.createElement('style');
    s.textContent = CSS;
    document.head.append(s);
    this.el.id = 'cadena';
    this.carga.id = 'carga-arma';
    (document.getElementById('viewport-16x9') ?? document.body).append(this.el, this.carga);
  }
  color(hex: number): void {
    const c = `#${hex.toString(16).padStart(6, '0')}`;
    this.el.style.setProperty('--cad', c);
    this.carga.style.setProperty('--cad', c);
  }
  golpe(cadena: string, g: Golpe, dura: number): void {
    const sig = g.remate ? '' : (['d', 'f'] as const).filter((p) => cadena && COMBOS[cadena + p]).map((p) => `<div><kbd>${p === 'd' ? 'J' : 'K'}</kbd>${COMBOS[cadena + p].nombre}</div>`).join('');
    this.el.innerHTML = `<div class="pasos">${[...cadena].map((c) => `<i class="${c}"></i>`).join('')}</div><b>${g.nombre}</b><div class="sig">${sig}</div>`;
    this.el.className = g.remate ? 'ver remate' : 'ver';
    this.t = dura;
  }
  /** pct < 0 la oculta */
  medidor(nombre: string, pct: number): void {
    const v = Math.round(pct), clave = `${nombre}|${v}`;
    if (clave === this.ultima) return;
    this.ultima = clave;
    this.carga.classList.toggle('ver', v >= 0);
    if (v >= 0) this.carga.innerHTML = `${nombre}<span><em style="width:${Math.min(100, v)}%"></em></span>`;
  }
  update(dt: number): void {
    if (this.t > 0 && (this.t -= dt) <= 0) this.el.classList.remove('ver', 'remate');
  }
}
