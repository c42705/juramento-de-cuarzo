import * as audioMedio from './audioMedio';
import * as audioExtra from './audioExtra';
import { createAudio } from '@pillowfort/web-kit/audio';
import { BGM_MAX_GAIN, rutaBanco } from './audioTipos';
import type { BgmTrack, CustodianKind, CustodianVoiceCue, AudioMixSnapshot, SuenaOpciones, LoopActivo, Canal, Banco, MusicaZona } from './audioTipos';
export { isCustodianKind } from './audioTipos';
export type { BgmTrack, MusicaZona, CustodianKind, CustodianVoiceCue, AudioMixSnapshot, SuenaOpciones } from './audioTipos';
export { BANCOS } from '../data/bancosSonido';

export class GameAudio {
audio = createAudio({
    bgmVolume: 0.75 * BGM_MAX_GAIN,
    sfxVolume: 1.0,
    muteStorageKey: 'juramento_cuarzo_muted',
    defaultSfxMinGapMs: 40,
  });
loaded = false;
currentBgm: BgmTrack | null = null;
vozFinal: { src: AudioBufferSourceNode; gan: GainNode } | null = null;
vozFinalGen = 0;
enFinal = false;
bajaMusica = 1;
custodianPhaseVoiceEl: HTMLAudioElement | null = null;
custodianPhaseFallbackTimer: number | null = null;
majorCustodianVoiceUntil = 0;
musicVolume = 0.75;
voiceVolume = 0.9;
uiSfxEnabled = true;
uiSfxVolume = 0.85;
sfxVolume = 0.8;
ultimoAzar = new Map<string, number>();
ultimoSuena = new Map<string, number>();
buffers = new Map<string, AudioBuffer | null>();
cargando = new Map<string, Promise<AudioBuffer | null>>();
ambienteDeseado: string | null = null;
ambienteLoop: LoopActivo | null = null;
ambienteGen = 0;
loopsExtraDeseados = new Set<string>();
loopsExtra = new Map<string, LoopActivo>();
ventanaActiva = true;
rainSource: AudioBufferSourceNode | null = null;
rainGain: GainNode | null = null;
rainActive = false;

constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('blur', () => {
        this.ventanaActiva = false;
        this.paraAmbientes(0.15);
      });
      window.addEventListener('focus', () => {
        this.ventanaActiva = true;
        this.reanudaAmbientes();
      });
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) {
            this.ventanaActiva = false;
            this.paraAmbientes(0.15);
          } else {
            this.ventanaActiva = true;
            this.reanudaAmbientes();
          }
        });
      }
    }
  }

  getEffectiveUiGain = audioMedio.getEffectiveUiGain;
  getEffectiveSfxGain = audioMedio.getEffectiveSfxGain;
  init = audioMedio.init;
  suena = audioMedio.suena;
  eligeAzar = audioMedio.eligeAzar;
  puedeAmbiente = audioMedio.puedeAmbiente;
  cargaBuffer = audioMedio.cargaBuffer;
  arrancaLoop = audioMedio.arrancaLoop;
  lanzaFuenteFija = audioMedio.lanzaFuenteFija;
  lanzaAzar = audioMedio.lanzaAzar;
  paraLoop = audioMedio.paraLoop;
  limpiaLoop = audioMedio.limpiaLoop;
  aplicaGananciaLoop = audioMedio.aplicaGananciaLoop;
  ambiente = audioMedio.ambiente;
  activaLoopExtra = audioMedio.activaLoopExtra;
  cargaExtra = audioMedio.cargaExtra;
  paraLoopExtra = audioMedio.paraLoopExtra;
  paraAmbientes = audioMedio.paraAmbientes;
  reanudaAmbientes = audioMedio.reanudaAmbientes;
  unlock = audioMedio.unlock;
  setMusicVolume = audioMedio.setMusicVolume;
  apartaMusica = audioMedio.apartaMusica;
  getMusicVolumePercent = audioMedio.getMusicVolumePercent;
  setVoiceVolume = audioMedio.setVoiceVolume;
  getVoiceVolumePercent = audioMedio.getVoiceVolumePercent;
  setUiSfxEnabled = audioMedio.setUiSfxEnabled;
  isUiSfxEnabled = audioMedio.isUiSfxEnabled;
  setUiSfxVolume = audioMedio.setUiSfxVolume;
  getUiSfxVolumePercent = audioMedio.getUiSfxVolumePercent;
  setSfxVolume = audioMedio.setSfxVolume;
  getSfxVolumePercent = audioMedio.getSfxVolumePercent;
  getMixSnapshot = audioMedio.getMixSnapshot;
  playBgm = audioExtra.playBgm;
  playBossPhaseBgm = audioExtra.playBossPhaseBgm;
  entraFinal = audioExtra.entraFinal;
  saleFinal = audioExtra.saleFinal;
  playEndingVoice = audioExtra.playEndingVoice;
  stopEndingVoice = audioExtra.stopEndingVoice;
  playSelaHurt = audioExtra.playSelaHurt;
  playCustodianVoice = audioExtra.playCustodianVoice;
  playCustodianPhaseVoice = audioExtra.playCustodianPhaseVoice;
  stopCustodianPhaseVoice = audioExtra.stopCustodianPhaseVoice;
  playDialogueTick = audioExtra.playDialogueTick;
  playVoicePreview = audioExtra.playVoicePreview;
  playNewGameStart = audioExtra.playNewGameStart;
  uiSfx = audioExtra.uiSfx;
  playUiPopupChime = audioExtra.playUiPopupChime;
  playSfxPreview = audioExtra.playSfxPreview;
  sfx = audioExtra.sfx;
  playSwordSfx = audioExtra.playSwordSfx;
  playDropChime = audioExtra.playDropChime;
  playEnemyParry = audioExtra.playEnemyParry;
  syncRainGain = audioExtra.syncRainGain;
  setRainAmbience = audioExtra.setRainAmbience;
  toggleMute = audioExtra.toggleMute;
  isMuted = audioExtra.isMuted;
}
