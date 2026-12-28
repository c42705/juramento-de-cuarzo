import { POSTFX_NIVELES } from '../../systems/postfx';
import type { PostFxLevel } from '../../types';
import type { GameHUD } from '../hud';

export function bindSistemaInspector(hud: GameHUD): void {
  if (!hud.menuInspector.dataset.postfxBound) {
    hud.menuInspector.dataset.postfxBound = '1';
    hud.menuInspector.addEventListener('click', (e) => {
      const t = e.target as HTMLElement | null;
      const gb = t?.closest<HTMLButtonElement>('[data-grain-preset]');
      if (gb) {
        const lv = Number(gb.dataset.grainPreset) as PostFxLevel;
        if (Number.isFinite(lv)) {
          hud.cb.onFilmGrainChange(lv);
          hud.refreshMenuView();
        }
        return;
      }
      const ib = t?.closest<HTMLButtonElement>('[data-idioma]');
      if (ib) {
        const lang = ib.dataset.idioma;
        if (lang === 'es' || lang === 'en') {
          hud.cb.onIdiomaChange(lang);
          hud.refreshMenuView();
        }
        return;
      }
      const cb = t?.closest<HTMLButtonElement>('[data-chroma-preset]');
      if (cb) {
        const lv = Number(cb.dataset.chromaPreset) as PostFxLevel;
        if (Number.isFinite(lv)) {
          hud.cb.onChromaticAberrationChange(lv);
          hud.refreshMenuView();
        }
      }
    });
    hud.menuInspector.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement | null;
      if (t?.id === 'grain-slider') {
        const lv = Number(t.value) as PostFxLevel;
        hud.cb.onFilmGrainChange(lv);
        const badge = hud.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
        if (badge) badge.textContent = POSTFX_NIVELES[lv];
      } else if (t?.id === 'chroma-slider') {
        const lv = Number(t.value) as PostFxLevel;
        hud.cb.onChromaticAberrationChange(lv);
        const badge = hud.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
        if (badge) badge.textContent = POSTFX_NIVELES[lv];
      }
    });
  }
}
