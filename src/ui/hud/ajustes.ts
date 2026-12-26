import { ESTILOS, type EstiloMundo } from '../../data/estilos';
import { POSTFX_NIVELES } from '../../systems/postfx';
import { clampCameraDistance, clampDofIntensity, clampFontScale, clampMusicVolume, clampPostFxLevel, clampSfxVolume, clampTimeScale, clampUiSfxVolume, clampVoiceVolume } from '../../systems/storage';
import type { PostFxLevel } from '../../types';
import type { GameHUD } from '../hud';

declare module '../hud' {
  interface GameHUD {
    filmGrainLevel?: PostFxLevel;
    chromaticAberrationLevel?: PostFxLevel;
  }
}

/** Valores de los ajustes y su lectura en pantalla */

export function applyFontScale(this: GameHUD, percent: number): void {
  this.fontScalePercent = clampFontScale(percent);
  document.documentElement.style.setProperty('--ui-font-scale', (this.fontScalePercent / 100).toFixed(2));
  const readout = document.getElementById('font-scale-readout');
  if (readout) readout.textContent = `${this.fontScalePercent}%`;
  const slider = document.getElementById('font-scale-slider') as HTMLInputElement | null;
  if (slider) slider.value = String(this.fontScalePercent);
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-font-preset]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.fontPreset) === this.fontScalePercent);
  });
}

export function getFontScale(this: GameHUD): number {
  return this.fontScalePercent;
}

export function applyCameraDistance(this: GameHUD, percent: number): void {
  this.cameraDistancePercent = clampCameraDistance(percent);
  const readout = document.getElementById('cam-dist-readout');
  if (readout) readout.textContent = `${this.cameraDistancePercent}%`;
  const slider = document.getElementById('cam-dist-slider') as HTMLInputElement | null;
  if (slider) slider.value = String(this.cameraDistancePercent);
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-cam-preset]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.camPreset) === this.cameraDistancePercent);
  });
}

export function getCameraDistance(this: GameHUD): number {
  return this.cameraDistancePercent;
}
export function applyWorldStyle(this: GameHUD, estilo: EstiloMundo): void {
  this.estilo = estilo;
}

export function applyDofIntensity(this: GameHUD, percent: number): void {
  this.dofIntensityPercent = clampDofIntensity(percent);
  const readout = document.getElementById('dof-readout');
  if (readout) readout.textContent = `${this.dofIntensityPercent}%`;
  const slider = document.getElementById('dof-slider') as HTMLInputElement | null;
  if (slider) slider.value = String(this.dofIntensityPercent);
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-dof-preset]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.dofPreset) === this.dofIntensityPercent);
  });
}

export function saltaEstilo(this: GameHUD, d: number): void {
  const i = ESTILOS.findIndex((e) => e.id === this.estilo);
  this.cb.onWorldStyleChange(ESTILOS[(i + d + ESTILOS.length) % ESTILOS.length].id);
  this.refreshMenuView();
}

export function getDofIntensity(this: GameHUD): number {
  return this.dofIntensityPercent;
}

export function applyFilmGrain(this: GameHUD, level: PostFxLevel): void {
  const clamped = clampPostFxLevel(level);
  this.filmGrainLevel = clamped;
  const readout = document.getElementById('grain-readout');
  if (readout) readout.textContent = POSTFX_NIVELES[clamped];
  const slider = document.getElementById('grain-slider') as HTMLInputElement | null;
  if (slider) slider.value = String(clamped);
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-grain-preset]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.grainPreset) === clamped);
  });
}

export function getFilmGrain(this: GameHUD): PostFxLevel {
  return this.filmGrainLevel ?? 0;
}

export function applyChromaticAberration(this: GameHUD, level: PostFxLevel): void {
  const clamped = clampPostFxLevel(level);
  this.chromaticAberrationLevel = clamped;
  const readout = document.getElementById('chroma-readout');
  if (readout) readout.textContent = POSTFX_NIVELES[clamped];
  const slider = document.getElementById('chroma-slider') as HTMLInputElement | null;
  if (slider) slider.value = String(clamped);
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-chroma-preset]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.chromaPreset) === clamped);
  });
}

export function getChromaticAberration(this: GameHUD): PostFxLevel {
  return this.chromaticAberrationLevel ?? 0;
}

export function applyTimeScale(this: GameHUD, scale: number): void {
  this.timeScale = clampTimeScale(scale);
  const readout = document.getElementById('timescale-readout');
  if (readout) readout.textContent = `${this.timeScale}×`;
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-timescale-preset]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.timescalePreset) === this.timeScale);
  });
}

export function getTimeScale(this: GameHUD): number {
  return this.timeScale;
}

export function applyMusicVolume(this: GameHUD, percent: number): void {
  this.musicVolumePercent = clampMusicVolume(percent);
  const readout = document.getElementById('music-vol-readout');
  if (readout) readout.textContent = `${this.musicVolumePercent}%`;
  const slider = document.getElementById('music-vol-slider') as HTMLInputElement | null;
  if (slider) slider.value = String(this.musicVolumePercent);
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-music-vol-preset]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.musicVolPreset) === this.musicVolumePercent);
  });
}

export function getMusicVolume(this: GameHUD): number {
  return this.musicVolumePercent;
}

export function applyVoiceVolume(this: GameHUD, percent: number): void {
  this.voiceVolumePercent = clampVoiceVolume(percent);
  const readout = document.getElementById('voice-vol-readout');
  if (readout) readout.textContent = `${this.voiceVolumePercent}%`;
  const slider = document.getElementById('voice-vol-slider') as HTMLInputElement | null;
  if (slider) slider.value = String(this.voiceVolumePercent);
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-voice-vol-preset]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.voiceVolPreset) === this.voiceVolumePercent);
  });
}

export function getVoiceVolume(this: GameHUD): number {
  return this.voiceVolumePercent;
}

export function applyUiSfxEnabled(this: GameHUD, enabled: boolean): void {
  this.uiSfxEnabled = Boolean(enabled);
}

export function isUiSfxEnabled(this: GameHUD): boolean {
  return this.uiSfxEnabled;
}

export function applyUiSfxVolume(this: GameHUD, percent: number): void {
  this.uiSfxVolumePercent = clampUiSfxVolume(percent);
  const readout = document.getElementById('ui-sfx-readout');
  if (readout) readout.textContent = `${this.uiSfxVolumePercent}%`;
  const slider = document.getElementById('ui-sfx-slider') as HTMLInputElement | null;
  if (slider) slider.value = String(this.uiSfxVolumePercent);
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-ui-sfx-preset]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.uiSfxPreset) === this.uiSfxVolumePercent);
  });
}

export function getUiSfxVolume(this: GameHUD): number {
  return this.uiSfxVolumePercent;
}

export function applySfxVolume(this: GameHUD, percent: number): void {
  this.sfxVolumePercent = clampSfxVolume(percent);
  const readout = document.getElementById('sfx-vol-readout');
  if (readout) readout.textContent = `${this.sfxVolumePercent}%`;
  const slider = document.getElementById('sfx-vol-slider') as HTMLInputElement | null;
  if (slider) slider.value = String(this.sfxVolumePercent);
  this.menuInspector.querySelectorAll<HTMLButtonElement>('[data-sfx-vol-preset]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.sfxVolPreset) === this.sfxVolumePercent);
  });
}

export function getSfxVolume(this: GameHUD): number {
  return this.sfxVolumePercent;
}
