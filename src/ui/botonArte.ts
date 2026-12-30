import { t as _t } from '../i18n/index';
/** Boton tactil del arte del arma: el mando en pantalla solo admite cuatro botones y ya estan ocupados. */
const CSS = `
#boton-arte{position:fixed;right:max(26px,env(safe-area-inset-right,26px));bottom:calc(env(safe-area-inset-bottom,0px) + 332px);width:62px;height:62px;border-radius:50%;display:none;place-items:center;z-index:40;border:2px solid #f0c258;background:rgba(18,16,24,.62);color:#ffe9b8;font:700 14px 'Spectral',Georgia,serif;opacity:.45;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
#boton-arte.listo{opacity:.95;box-shadow:0 0 14px rgba(240,194,88,.5)}
#boton-arte:active{transform:scale(.92)}
@media (pointer:coarse){#boton-arte.ver{display:grid}}
@container stage (max-height:460px){#boton-arte{right:max(172px,calc(env(safe-area-inset-right,0px) + 172px));bottom:max(108px,calc(env(safe-area-inset-bottom,0px) + 108px));width:48px;height:48px;font-size:12px}}
@container stage (max-height:260px){#boton-arte{right:158px;bottom:8px;width:44px;height:44px;font-size:11px}}
@container stage (min-width:1400px){#boton-arte{bottom:calc(env(safe-area-inset-bottom,0px) + 444px)}}
`;
export class BotonArte {
  private readonly el = document.createElement('button');
  private listo = false;

  constructor(usar: () => void) {
    const s = document.createElement('style');
    s.textContent = CSS;
    document.head.append(s);
    this.el.id = 'boton-arte';
    this.el.type = 'button';
    this.el.textContent = _t('ui.botonArte.arte');
    this.el.setAttribute('aria-label', 'Arte del arma');
    this.el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      usar();
    });
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    (document.getElementById('viewport-16x9') ?? document.body).append(this.el);
  }
  ver(si: boolean): void {
    this.el.classList.toggle('ver', si);
  }
  /** se enciende cuando hay ATB para usarlo */
  carga(si: boolean): void {
    if (si !== this.listo) this.el.classList.toggle('listo', (this.listo = si));
  }
}
