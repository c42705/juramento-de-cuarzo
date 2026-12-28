import { t as _t } from '../../i18n/index';
import { rutaAsset } from '../../systems/rutas';
import type { EstiloMundo } from '../../data/estilos';
import { EQUIPMENT, ITEMS, WEAPONS } from '../../data/items';
import type { MenuTabId, PersistentProgress, SpellId } from '../../types';
import { psGlyph, uiIcon } from '../glyphs';
import { TITULOS, titulo as tituloIcono } from '../menuIconos';
import { W as MW, H as MH } from '../muneco';
import { progresoDelHueco } from './huecos';
import { adorna, comparaEquipo, ROM } from './capa';
import { colorRareza } from '../objetos';
import { inputProfile, type PsButtonId } from '../../systems/inputProfile';
import { MENU_TAB_ORDER, MENU_TAB_TITLES, type EquipSubCat, type InvSubCat, type JournalSubCat, type SortMode, type ListEntry } from './comun';
import type { GameHUD } from '../hud';

/** Menu: navegacion, lista, inspector y botones */

/* =========================================================================
   DARK-FANTASY FULL-SCREEN MENU (matching pantalla_de_inventario.jpeg)
   ========================================================================= */

export function bindInspectorEvents(this: GameHUD, entry: ListEntry, ops: { refreshMenuView: () => void; renderMenuSelection: () => void }): void {
  if (entry.id === 'sys_controls') {
    this.controllerDiagram.bindDomEvents(this.menuInspector, () => {
      this.controlsDiagramFocused = true;
      this.renderMenuSelection();
    });
  }

  const primaryBtn = this.menuInspector.querySelector<HTMLButtonElement>('[data-insp-primary]');
  if (primaryBtn && entry.onPrimary) {
    primaryBtn.addEventListener('click', () => entry.onPrimary!());
  }

  // Spell quick-slot buttons (L1 + Face)
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-assign-slot]').forEach((b) => {
    b.addEventListener('click', () => {
      const slot = Number(b.dataset.assignSlot);
      if (Number.isFinite(slot)) {
        this.skillAssignSlot = slot;
        this.cb.onAssignSpell(entry.id as SpellId, slot);
      }
    });
  });

  // Consumable quick-item slot buttons (R1 + Face)
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-assign-quick-item]').forEach((b) => {
    b.addEventListener('click', () => {
      const slot = Number(b.dataset.assignQuickItem);
      if (Number.isFinite(slot)) {
        this.cb.onAssignQuickItem(entry.id, slot);
      }
    });
  });

  // Time scale presets
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-timescale-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const sc = Number(b.dataset.timescalePreset);
      if (Number.isFinite(sc)) {
        this.cb.onTimeScaleChange(sc);
        this.refreshMenuView();
      }
    });
  });

  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-estilo]').forEach((b) => {
    b.addEventListener('click', () => {
      this.cb.onWorldStyleChange(b.dataset.estilo as EstiloMundo);
      this.refreshMenuView();
    });
  });

  // DOF intensity slider & presets
  const dofSlider = this.menuInspector.querySelector<HTMLInputElement>('#dof-slider');
  if (dofSlider) {
    dofSlider.addEventListener('input', () => {
      const val = Number(dofSlider.value);
      this.cb.onDofIntensityChange(val);
      const readout = this.menuInspector.querySelector('#dof-readout');
      if (readout) readout.textContent = `${val}%`;
      const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
      if (badge) badge.textContent = `${val}%`;
    });
  }
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-dof-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.dofPreset);
      if (Number.isFinite(pct)) {
        this.cb.onDofIntensityChange(pct);
        this.refreshMenuView();
      }
    });
  });

  // Camera distance slider & presets
  const camSlider = this.menuInspector.querySelector<HTMLInputElement>('#cam-dist-slider');
  if (camSlider) {
    camSlider.addEventListener('input', () => {
      const val = Number(camSlider.value);
      this.cb.onCameraDistanceChange(val);
      const readout = this.menuInspector.querySelector('#cam-dist-readout');
      if (readout) readout.textContent = `${val}%`;
      const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
      if (badge) badge.textContent = `${val}%`;
    });
  }
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-cam-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.camPreset);
      if (Number.isFinite(pct)) {
        this.cb.onCameraDistanceChange(pct);
        this.refreshMenuView();
      }
    });
  });

  // Font scale slider & presets
  const slider = this.menuInspector.querySelector<HTMLInputElement>('#font-scale-slider');
  if (slider) {
    slider.addEventListener('input', () => {
      const val = Number(slider.value);
      this.cb.onFontScaleChange(val);
      const readout = this.menuInspector.querySelector('#font-scale-readout');
      if (readout) readout.textContent = `${val}%`;
      const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
      if (badge) badge.textContent = `${val}%`;
    });
  }
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-font-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.fontPreset);
      if (Number.isFinite(pct)) {
        this.cb.onFontScaleChange(pct);
        this.cb.onUiSfx('confirm');
        this.refreshMenuView();
      }
    });
  });

  // Reset audio mix button (Mezcla de Audio)
  const resetMixBtn = this.menuInspector.querySelector<HTMLButtonElement>('[data-reset-audio-mix]');
  if (resetMixBtn) {
    resetMixBtn.addEventListener('click', () => {
      this.cb.onResetAudioMix?.();
      this.cb.onUiSfx('confirm');
      this.refreshMenuView();
    });
  }

  // Music volume slider & presets
  const musicSlider = this.menuInspector.querySelector<HTMLInputElement>('#music-vol-slider');
  if (musicSlider) {
    musicSlider.addEventListener('input', () => {
      const val = Number(musicSlider.value);
      this.cb.onMusicVolumeChange(val);
      const readout = this.menuInspector.querySelector('#music-vol-readout');
      if (readout) readout.textContent = `${val}%`;
      const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
      if (badge) badge.textContent = `${val}%`;
    });
  }
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-music-vol-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.musicVolPreset);
      if (Number.isFinite(pct)) {
        this.cb.onMusicVolumeChange(pct);
        this.cb.onUiSfx('confirm');
        this.refreshMenuView();
      }
    });
  });

  // Voice & dialogue volume slider & presets
  const voiceSlider = this.menuInspector.querySelector<HTMLInputElement>('#voice-vol-slider');
  if (voiceSlider) {
    voiceSlider.addEventListener('input', () => {
      const val = Number(voiceSlider.value);
      this.cb.onVoiceVolumeChange(val);
      const readout = this.menuInspector.querySelector('#voice-vol-readout');
      if (readout) readout.textContent = `${val}%`;
      const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
      if (badge) badge.textContent = `${val}%`;
      if (val > 0) this.cb.onPreviewVoice?.();
    });
  }
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-voice-vol-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.voiceVolPreset);
      if (Number.isFinite(pct)) {
        this.cb.onVoiceVolumeChange(pct);
        if (pct > 0) this.cb.onPreviewVoice?.();
        this.refreshMenuView();
      }
    });
  });

  // UI SFX volume slider & presets
  const uiSfxSlider = this.menuInspector.querySelector<HTMLInputElement>('#ui-sfx-slider');
  if (uiSfxSlider) {
    uiSfxSlider.addEventListener('input', () => {
      const val = Number(uiSfxSlider.value);
      if (!this.uiSfxEnabled && val > 0) this.cb.onUiSfxEnabledChange(true);
      this.cb.onUiSfxVolumeChange(val);
      const readout = this.menuInspector.querySelector('#ui-sfx-readout');
      if (readout) readout.textContent = `${val}%`;
      const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
      if (badge) badge.textContent = this.uiSfxEnabled ? `${val}%` : 'Desactivado';
      this.cb.onUiSfx('move');
    });
  }
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-ui-sfx-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.uiSfxPreset);
      if (Number.isFinite(pct)) {
        if (!this.uiSfxEnabled && pct > 0) this.cb.onUiSfxEnabledChange(true);
        this.cb.onUiSfxVolumeChange(pct);
        this.cb.onUiSfx('confirm');
        this.refreshMenuView();
      }
    });
  });

  // SFX volume slider & presets
  const sfxSlider = this.menuInspector.querySelector<HTMLInputElement>('#sfx-vol-slider');
  if (sfxSlider) {
    sfxSlider.addEventListener('input', () => {
      const val = Number(sfxSlider.value);
      this.cb.onSfxVolumeChange(val);
      const readout = this.menuInspector.querySelector('#sfx-vol-readout');
      if (readout) readout.textContent = `${val}%`;
      const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
      if (badge) badge.textContent = `${val}%`;
      if (val > 0) this.cb.onPreviewSfx?.();
    });
  }
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-sfx-vol-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.sfxVolPreset);
      if (Number.isFinite(pct)) {
        this.cb.onSfxVolumeChange(pct);
        if (pct > 0) this.cb.onPreviewSfx?.();
        this.refreshMenuView();
      }
    });
  });
}
