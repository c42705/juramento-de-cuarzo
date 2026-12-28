import { t as _t } from '../i18n/index';
/** Cinematica de apertura: sale al empezar una partida nueva y se salta con cualquier tecla, clic o boton. Para cambiarla basta sustituir el archivo. */
const VIDEO = 'assets/video/apertura.mp4';
/** Si en este tiempo no ha empezado a verse, se entra al juego sin ella */
const ESPERA_MS = 3000;
let activa = false;
export const aperturaActiva = (): boolean => activa;

export function reproduceApertura(): Promise<void> {
  if (activa || (window as { SIN_APERTURA?: boolean }).SIN_APERTURA) return Promise.resolve();
  activa = true;
  return new Promise((listo) => {
    const capa = document.createElement('div'), v = document.createElement('video'), nota = document.createElement('div');
    capa.id = 'apertura';
    capa.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000;cursor:pointer';
    v.style.cssText = 'width:100%;height:100%;object-fit:contain';
    v.src = VIDEO; v.playsInline = true;
    nota.textContent = _t('ui.apertura.pulsa_cualquier_boton_para_saltar');
    nota.style.cssText = 'position:absolute;right:2.5vw;bottom:3vh;color:#e9e2cf;opacity:.7;font:600 clamp(12px,1.1vw,18px) inherit;font-family:inherit;text-shadow:0 1px 3px #000';
    capa.append(v, nota); document.body.append(capa);
    let fin = false, cuadro = 0, antes = true; // los botones que ya venian pulsados no cuentan
    const acaba = () => {
      if (fin) return; fin = true;
      cancelAnimationFrame(cuadro); clearTimeout(tope);
      window.removeEventListener('keydown', tecla, true);
      v.pause(); v.removeAttribute('src'); v.load(); capa.remove();
      // un respiro para que el boton de saltar no accione nada en el juego
      setTimeout(() => { activa = false; }, 250);
      listo();
    };
    const tecla = (e: KeyboardEvent) => { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) acaba(); };
    const mando = () => {
      const ahora = [...(navigator.getGamepads?.() ?? [])].some((p) => p?.buttons.some((b) => b.pressed));
      if (ahora && !antes) { acaba(); return; }
      antes = ahora; cuadro = requestAnimationFrame(mando);
    };
    const tope = setTimeout(() => { if (v.currentTime === 0) acaba(); }, ESPERA_MS);
    window.addEventListener('keydown', tecla, true);
    capa.addEventListener('click', acaba); v.addEventListener('ended', acaba); v.addEventListener('error', acaba);
    cuadro = requestAnimationFrame(mando);
    v.play().catch(() => { v.muted = true; v.play().catch(acaba); });
  });
}
