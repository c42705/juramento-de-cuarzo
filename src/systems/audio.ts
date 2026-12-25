import { createAudio } from '@pillowfort/web-kit/audio';
import type { EndingId } from '../types';

export type BgmTrack = 'title' | 'vado' | 'boss' | 'custodian' | 'custodian_p3';
export type CustodianKind = 'centinela' | 'maren' | 'rey_ciego';
export type CustodianVoiceCue = 'awake' | 'phase2' | 'phase3' | 'attack' | 'hurt' | 'death';

export function isCustodianKind(kind: string): kind is CustodianKind {
  return kind === 'centinela' || kind === 'maren' || kind === 'rey_ciego';
}

export interface AudioMixSnapshot {
  muted: boolean;
  music: number;
  voices: number;
  ui: number;
  uiEnabled: boolean;
  sfx: number;
}

const BGM_MAX_GAIN = 0.56; // 75% default -> 0.42
const SFX_MAX_GAIN = 0.85; // 80% default -> 0.68

export class GameAudio {
  // Keep internal sfxGain at 1.0 so Voices, UI, and SFX remain strictly independent channels.
  private audio = createAudio({
    bgmVolume: 0.75 * BGM_MAX_GAIN,
    sfxVolume: 1.0,
    muteStorageKey: 'juramento_cuarzo_muted',
    defaultSfxMinGapMs: 40,
  });
  private loaded = false;
  private currentBgm: BgmTrack | null = null;
  private voiceEl: HTMLAudioElement | null = null;
  private custodianPhaseVoiceEl: HTMLAudioElement | null = null;
  private custodianPhaseFallbackTimer: number | null = null;
  private majorCustodianVoiceUntil = 0;

  // Independent channel volumes in [0, 1]
  private musicVolume = 0.75;
  private voiceVolume = 0.9;
  private uiSfxEnabled = true;
  private uiSfxVolume = 0.85;
  private sfxVolume = 0.8;

  private getEffectiveUiGain(): number {
    return this.uiSfxEnabled ? this.uiSfxVolume : 0;
  }

  private getEffectiveSfxGain(): number {
    return this.sfxVolume * SFX_MAX_GAIN;
  }

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.audio.load({
      bgm_title: 'assets/audio/bgm_title.mp3',
      bgm_vado: 'assets/audio/bgm_vado.mp3',
      bgm_boss: 'assets/audio/bgm_boss.mp3',
      bgm_custodian: 'assets/audio/bgm_custodian_epic.mp3',
      bgm_custodian_p3: 'assets/audio/bgm_custodian_phase3.mp3',
      slash: 'assets/audio/sfx_slash.wav',
      hit: 'assets/audio/sfx_hit.wav',
      crit: 'assets/audio/sfx_crit.wav',
      dodge: 'assets/audio/sfx_dodge.wav',
      spell: 'assets/audio/sfx_spell.wav',
      heal: 'assets/audio/sfx_heal.wav',
      step: 'assets/audio/sfx_step.wav',
      ui: 'assets/audio/sfx_ui.wav',
      ui_move: 'assets/audio/sfx_ui_move.wav',
      ui_confirm: 'assets/audio/sfx_ui_confirm.wav',
      ui_cancel: 'assets/audio/sfx_ui_cancel.wav',
      new_game_start: 'assets/audio/sfx_new_game_start.wav',
      dialogue_tick: 'assets/audio/sfx_dialogue_tick.wav',
      boss_phase: 'assets/audio/sfx_boss_phase.wav',
      aullido: 'assets/audio/sfx_aullido.wav',
      atb_full: 'assets/audio/sfx_atb_full.wav',
      block: 'assets/audio/sfx_block.wav',
      sela_hurt_1: 'assets/audio/sfx_sela_hurt_1.wav',
      sela_hurt_2: 'assets/audio/sfx_sela_hurt_2.wav',
      // Custodian spoken phase / awakening / defeat voices
      vo_centinela_awake: 'assets/audio/vo_centinela_awake.mp3',
      vo_centinela_phase2: 'assets/audio/vo_centinela_phase2.mp3',
      vo_centinela_phase3: 'assets/audio/vo_centinela_phase3.mp3',
      vo_centinela_death: 'assets/audio/vo_centinela_death.mp3',
      vo_maren_awake: 'assets/audio/vo_maren_awake.mp3',
      vo_maren_phase2: 'assets/audio/vo_maren_phase2.mp3',
      vo_maren_phase3: 'assets/audio/vo_maren_phase3.mp3',
      vo_maren_death: 'assets/audio/vo_maren_death.mp3',
      vo_rey_ciego_awake: 'assets/audio/vo_rey_ciego_awake.mp3',
      vo_rey_ciego_phase2: 'assets/audio/vo_rey_ciego_phase2.mp3',
      vo_rey_ciego_phase3: 'assets/audio/vo_rey_ciego_phase3.mp3',
      vo_rey_ciego_death: 'assets/audio/vo_rey_ciego_death.mp3',
      // Custodian combat roars, shrieks, and stagger groans
      sfx_centinela_attack: 'assets/audio/sfx_centinela_attack.wav',
      sfx_centinela_hurt: 'assets/audio/sfx_centinela_hurt.wav',
      sfx_maren_attack: 'assets/audio/sfx_maren_attack.wav',
      sfx_maren_hurt: 'assets/audio/sfx_maren_hurt.wav',
      sfx_rey_ciego_attack: 'assets/audio/sfx_rey_ciego_attack.wav',
      sfx_rey_ciego_hurt: 'assets/audio/sfx_rey_ciego_hurt.wav',
      // Varied sword SFX bank (swish, swoosh, blam, bloom, elemental cuts), drop chime & enemy parry
      sword_swish_1: 'assets/audio/sfx_sword_swish_1.wav',
      sword_swish_2: 'assets/audio/sfx_sword_swish_2.wav',
      sword_swoosh_1: 'assets/audio/sfx_sword_swoosh_1.wav',
      sword_swoosh_2: 'assets/audio/sfx_sword_swoosh_2.wav',
      sword_blam: 'assets/audio/sfx_sword_blam.wav',
      sword_bloom: 'assets/audio/sfx_sword_bloom.wav',
      slash_fire: 'assets/audio/sfx_slash_fire.wav',
      slash_frost: 'assets/audio/sfx_slash_frost.wav',
      slash_night: 'assets/audio/sfx_slash_night.wav',
      drop_chime: 'assets/audio/sfx_drop_chime.wav',
      enemy_parry: 'assets/audio/sfx_enemy_parry.wav',
    });
  }

  unlock(): void {
    void this.audio.unlock();
  }

  // =========================================================================
  // INDEPENDENT CHANNEL VOLUME CONTROLS (0..100%)
  // =========================================================================

  setMusicVolume(percent: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    this.musicVolume = clamped / 100;
    this.audio.setBgmVolume(this.musicVolume * BGM_MAX_GAIN);
  }

  getMusicVolumePercent(): number {
    return Math.round(this.musicVolume * 100);
  }

  setVoiceVolume(percent: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    this.voiceVolume = clamped / 100;
    if (this.voiceEl) {
      this.voiceEl.volume = this.audio.isMuted() ? 0 : Math.min(1, 0.94 * this.voiceVolume);
    }
    if (this.custodianPhaseVoiceEl) {
      this.custodianPhaseVoiceEl.volume = this.audio.isMuted() ? 0 : Math.min(1, 1.0 * this.voiceVolume);
    }
  }

  getVoiceVolumePercent(): number {
    return Math.round(this.voiceVolume * 100);
  }

  setUiSfxEnabled(enabled: boolean): void {
    this.uiSfxEnabled = Boolean(enabled);
  }

  isUiSfxEnabled(): boolean {
    return this.uiSfxEnabled;
  }

  setUiSfxVolume(percent: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    this.uiSfxVolume = clamped / 100;
  }

  getUiSfxVolumePercent(): number {
    return Math.round(this.uiSfxVolume * 100);
  }

  setSfxVolume(percent: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    this.sfxVolume = clamped / 100;
    this.syncRainGain(0.12);
  }

  getSfxVolumePercent(): number {
    return Math.round(this.sfxVolume * 100);
  }

  getMixSnapshot(): AudioMixSnapshot {
    return {
      muted: this.audio.isMuted(),
      music: this.getMusicVolumePercent(),
      voices: this.getVoiceVolumePercent(),
      ui: this.getUiSfxVolumePercent(),
      uiEnabled: this.uiSfxEnabled,
      sfx: this.getSfxVolumePercent(),
    };
  }

  // =========================================================================
  // MUSIC CHANNEL (BGM)
  // =========================================================================

  playBgm(track: BgmTrack, fadeMs = 750): void {
    if (this.currentBgm === track) return;
    this.currentBgm = track;
    const key =
      track === 'title'
        ? 'bgm_title'
        : track === 'custodian_p3'
        ? 'bgm_custodian_p3'
        : track === 'custodian'
        ? 'bgm_custodian'
        : track === 'boss'
        ? 'bgm_boss'
        : 'bgm_vado';
    this.audio.playBgm(key, {
      loop: true,
      fadeMs,
    });
  }

  playBossPhaseBgm(phase: 1 | 2 | 3): void {
    if (phase === 3) {
      this.playBgm('custodian_p3', 1450);
    } else if (phase === 2) {
      this.playBgm('custodian', 1450);
    } else {
      this.playBgm('boss', 1100);
    }
  }

  // =========================================================================
  // VOICES & DIALOGUE CHANNEL
  // =========================================================================

  playEndingVoice(endingId: EndingId): void {
    this.stopEndingVoice();
    if (this.audio.isMuted() || this.voiceVolume <= 0) return;
    const src =
      endingId === 'ending_shatter'
        ? 'assets/audio/vo_ending_shatter.mp3'
        : endingId === 'ending_seal'
        ? 'assets/audio/vo_ending_seal.mp3'
        : 'assets/audio/vo_ending_ash.mp3';
    try {
      const el = new Audio(src);
      el.volume = Math.min(1, 0.94 * this.voiceVolume);
      this.voiceEl = el;
      void el.play().catch(() => {});
    } catch {
      // Ignore autoplay errors
    }
  }

  stopEndingVoice(): void {
    if (this.voiceEl) {
      this.voiceEl.pause();
      this.voiceEl.currentTime = 0;
      this.voiceEl = null;
    }
  }

  playSelaHurt(): void {
    if (!this.loaded || this.audio.isMuted() || this.voiceVolume <= 0) return;
    const variant = Math.random() < 0.5 ? 'sela_hurt_1' : 'sela_hurt_2';
    this.audio.playSfx(variant, {
      volume: Math.min(1, 0.78 * this.voiceVolume),
      rate: 0.95 + Math.random() * 0.12,
      jitter: 0.04,
      minGapMs: 180,
    });
  }

  playCustodianVoice(kind: CustodianKind, cue: CustodianVoiceCue, phase: 1 | 2 | 3 = 1): void {
    if (!this.loaded || this.audio.isMuted() || this.voiceVolume <= 0) return;
    const now = performance.now();
    const isMajor = cue === 'awake' || cue === 'phase2' || cue === 'phase3' || cue === 'death';

    // Avoid talking over a major awakening / phase transition / defeat line with minor grunts
    if (!isMajor && now < this.majorCustodianVoiceUntil) return;

    if (isMajor) {
      this.majorCustodianVoiceUntil = now + (cue === 'death' ? 4200 : 3200);
      this.audio.playSfx(`vo_${kind}_${cue}`, {
        volume: Math.min(1, 0.92 * this.voiceVolume),
        rate: 1.0,
        jitter: 0.015,
        minGapMs: 350,
      });
      return;
    }

    // Combat roars, shrieks & stagger cries subtly intensify across phases
    const phaseRateShift = phase === 3 ? (kind === 'maren' ? 1.08 : 0.94) : phase === 2 ? (kind === 'maren' ? 1.04 : 0.97) : 1.0;
    const base = cue === 'attack' ? 0.78 : 0.82;
    this.audio.playSfx(`sfx_${kind}_${cue}`, {
      volume: Math.min(1, base * this.voiceVolume),
      rate: phaseRateShift,
      jitter: 0.07,
      minGapMs: cue === 'attack' ? 1100 : 850,
    });
  }

  /**
   * Plays a Custodian's phase-transition spoken line and invokes onFinished once the voice finishes
   * (with a safe fallback timer when muted, voice volume is 0%, or in headless/autoplay-restricted browsers).
   */
  playCustodianPhaseVoice(
    kind: CustodianKind,
    cue: 'phase2' | 'phase3',
    onFinished: () => void
  ): void {
    this.stopCustodianPhaseVoice();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      if (this.custodianPhaseFallbackTimer !== null) {
        window.clearTimeout(this.custodianPhaseFallbackTimer);
        this.custodianPhaseFallbackTimer = null;
      }
      this.custodianPhaseVoiceEl = null;
      onFinished();
    };

    this.majorCustodianVoiceUntil = performance.now() + 5200;

    if (this.audio.isMuted() || this.voiceVolume <= 0) {
      this.custodianPhaseFallbackTimer = window.setTimeout(finish, 900);
      return;
    }

    const src = `assets/audio/vo_${kind}_${cue}.mp3`;
    try {
      const el = new Audio(src);
      el.volume = Math.min(1, 1.0 * this.voiceVolume);
      this.custodianPhaseVoiceEl = el;
      el.addEventListener('ended', finish, { once: true });
      el.addEventListener('error', finish, { once: true });
      el.addEventListener(
        'loadedmetadata',
        () => {
          if (done) return;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            if (this.custodianPhaseFallbackTimer !== null) {
              window.clearTimeout(this.custodianPhaseFallbackTimer);
            }
            this.custodianPhaseFallbackTimer = window.setTimeout(
              finish,
              Math.ceil(el.duration * 1000) + 350
            );
          }
        },
        { once: true }
      );
      // Initial fallback in case metadata never resolves
      this.custodianPhaseFallbackTimer = window.setTimeout(finish, 5500);
      void el.play().catch(() => {
        if (!done) {
          if (this.custodianPhaseFallbackTimer !== null) {
            window.clearTimeout(this.custodianPhaseFallbackTimer);
          }
          this.custodianPhaseFallbackTimer = window.setTimeout(finish, 1200);
        }
      });
    } catch {
      this.custodianPhaseFallbackTimer = window.setTimeout(finish, 1000);
    }
  }

  stopCustodianPhaseVoice(): void {
    if (this.custodianPhaseFallbackTimer !== null) {
      window.clearTimeout(this.custodianPhaseFallbackTimer);
      this.custodianPhaseFallbackTimer = null;
    }
    if (this.custodianPhaseVoiceEl) {
      this.custodianPhaseVoiceEl.pause();
      this.custodianPhaseVoiceEl.currentTime = 0;
      this.custodianPhaseVoiceEl = null;
    }
  }

  playDialogueTick(): void {
    if (!this.loaded || this.audio.isMuted() || this.voiceVolume <= 0) return;
    this.audio.playSfx('dialogue_tick', {
      volume: Math.min(0.6, 0.38 * this.voiceVolume),
      rate: 0.96 + Math.random() * 0.1,
      jitter: 0.04,
      minGapMs: 55,
    });
  }

  playVoicePreview(): void {
    if (!this.loaded || this.audio.isMuted() || this.voiceVolume <= 0) return;
    this.audio.playSfx('dialogue_tick', {
      volume: Math.min(0.7, 0.48 * this.voiceVolume),
      rate: 1.0,
      jitter: 0.03,
      minGapMs: 90,
    });
  }

  // =========================================================================
  // UI SOUNDS CHANNEL
  // =========================================================================

  playNewGameStart(): void {
    const uiGain = this.getEffectiveUiGain();
    if (!this.loaded || this.audio.isMuted() || uiGain <= 0) return;
    this.audio.playSfx('new_game_start', {
      volume: Math.min(1, 0.88 * uiGain),
      rate: 1.0,
      jitter: 0,
      minGapMs: 200,
    });
  }

  uiSfx(kind: 'move' | 'confirm' | 'cancel', volumeMult = 1.0): void {
    const uiGain = this.getEffectiveUiGain();
    if (!this.loaded || this.audio.isMuted() || uiGain <= 0) return;
    const key = kind === 'move' ? 'ui_move' : kind === 'cancel' ? 'ui_cancel' : 'ui_confirm';
    const base = kind === 'move' ? 0.56 : kind === 'cancel' ? 0.68 : 0.76;
    this.audio.playSfx(key, {
      volume: Math.min(1, base * uiGain * volumeMult),
      rate: 1.0,
      jitter: kind === 'move' ? 0.025 : 0.015,
      minGapMs: kind === 'move' ? 35 : 55,
    });
  }

  playUiPopupChime(): void {
    const uiGain = this.getEffectiveUiGain();
    if (!this.loaded || this.audio.isMuted() || uiGain <= 0) return;
    this.audio.playSfx('ui_confirm', {
      volume: Math.min(1, 0.68 * uiGain),
      rate: 1.12,
      jitter: 0.01,
      minGapMs: 120,
    });
  }

  // =========================================================================
  // EFFECTS (SFX) CHANNEL — Combat, Spells, Weather/Rain, Pickups
  // =========================================================================

  playSfxPreview(): void {
    const sfxGain = this.getEffectiveSfxGain();
    if (!this.loaded || this.audio.isMuted() || sfxGain <= 0) return;
    this.audio.playSfx('sword_swish_1', {
      volume: Math.min(1, 0.72 * sfxGain),
      rate: 1.04,
      jitter: 0.04,
      minGapMs: 120,
    });
  }

  sfx(
    name:
      | 'slash'
      | 'hit'
      | 'crit'
      | 'dodge'
      | 'spell'
      | 'heal'
      | 'step'
      | 'ui'
      | 'boss_phase'
      | 'aullido'
      | 'atb_full'
      | 'block',
    opts?: { volume?: number; rate?: number; jitter?: number }
  ): void {
    if (!this.loaded) return;
    if (name === 'ui') {
      this.uiSfx('confirm', opts?.volume ? opts.volume / 0.82 : 1.0);
      return;
    }
    const sfxGain = this.getEffectiveSfxGain();
    if (this.audio.isMuted() || sfxGain <= 0) return;
    this.audio.playSfx(name, {
      volume: Math.min(1, (opts?.volume ?? 0.82) * sfxGain),
      rate: opts?.rate ?? 1,
      jitter: opts?.jitter ?? 0.06,
    });
  }

  /**
   * Varied sword audio bank: swish, swoosh, blam, bloom, and elemental cuts (fire, frost, night, crystal)
   * with randomized bank selection and pitch variation.
   */
  playSwordSfx(
    kind: 'swish' | 'swoosh' | 'blam' | 'bloom' | 'fire' | 'frost' | 'night' | 'crystal',
    opts?: { volume?: number; rate?: number; comboStep?: number }
  ): void {
    const sfxGain = this.getEffectiveSfxGain();
    if (!this.loaded || this.audio.isMuted() || sfxGain <= 0) return;
    const stepShift = opts?.comboStep ? (opts.comboStep - 1) * 0.07 : 0;
    const baseRate = (opts?.rate ?? 1.0) + stepShift;
    let key = 'sword_swish_1';
    let vol = opts?.volume ?? 0.86;
    if (kind === 'swish') {
      key = Math.random() < 0.5 ? 'sword_swish_1' : 'sword_swish_2';
    } else if (kind === 'swoosh') {
      key = Math.random() < 0.5 ? 'sword_swoosh_1' : 'sword_swoosh_2';
      vol = opts?.volume ?? 0.9;
    } else if (kind === 'blam') {
      key = 'sword_blam';
      vol = opts?.volume ?? 0.94;
    } else if (kind === 'bloom') {
      key = 'sword_bloom';
      vol = opts?.volume ?? 0.88;
    } else if (kind === 'fire') {
      key = 'slash_fire';
      vol = opts?.volume ?? 0.9;
    } else if (kind === 'frost') {
      key = 'slash_frost';
      vol = opts?.volume ?? 0.88;
    } else if (kind === 'night') {
      key = 'slash_night';
      vol = opts?.volume ?? 0.9;
    } else {
      key = Math.random() < 0.5 ? 'sword_bloom' : 'sword_swish_2';
      vol = opts?.volume ?? 0.86;
    }
    this.audio.playSfx(key, {
      volume: Math.min(1, vol * sfxGain),
      rate: Math.max(0.68, Math.min(1.42, baseRate)),
      jitter: 0.08,
      minGapMs: 45,
    });
  }

  playDropChime(): void {
    const sfxGain = this.getEffectiveSfxGain();
    if (!this.loaded || this.audio.isMuted() || sfxGain <= 0) return;
    this.audio.playSfx('drop_chime', {
      volume: Math.min(1, 0.62 * sfxGain),
      rate: 0.96 + Math.random() * 0.1,
      jitter: 0.03,
      minGapMs: 900,
    });
  }

  playEnemyParry(isTell = false): void {
    const sfxGain = this.getEffectiveSfxGain();
    if (!this.loaded || this.audio.isMuted() || sfxGain <= 0) return;
    this.audio.playSfx('enemy_parry', {
      volume: Math.min(1, (isTell ? 0.68 : 0.96) * sfxGain),
      rate: isTell ? 1.24 : 0.92,
      jitter: 0.04,
      minGapMs: 120,
    });
  }

  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainActive = false;

  private syncRainGain(rampSec: number): void {
    const ctx = this.audio.context;
    if (!ctx || !this.rainGain) return;
    const now = ctx.currentTime;
    const target = this.rainActive && this.sfxVolume > 0 ? Math.max(0.0001, 0.14 * this.sfxVolume) : 0.0001;
    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setValueAtTime(Math.max(0.0001, this.rainGain.gain.value), now);
    this.rainGain.gain.exponentialRampToValueAtTime(target, now + rampSec);
  }

  setRainAmbience(active: boolean): void {
    this.rainActive = active;
    const ctx = this.audio.context;
    // Route weather/rain ambience to the SFX channel (not Music!)
    const bus = this.audio.sfxGain;
    if (!ctx || !bus) return;

    if (active && !this.rainSource) {
      const sampleRate = ctx.sampleRate || 44100;
      const len = Math.floor(sampleRate * 2.5);
      const buf = ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      // Soft pink-filtered rain noise texture with gentle droplet variation
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.045) * 0.6;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1150;
      band.Q.value = 0.55;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 2800;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);

      src.connect(band);
      band.connect(lowpass);
      lowpass.connect(gain);
      gain.connect(bus);
      src.start();

      this.rainSource = src;
      this.rainGain = gain;
    }

    this.syncRainGain(active ? 1.1 : 0.9);
  }

  toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    if (muted) {
      this.stopEndingVoice();
      if (this.custodianPhaseVoiceEl) this.custodianPhaseVoiceEl.volume = 0;
    } else {
      if (this.custodianPhaseVoiceEl) {
        this.custodianPhaseVoiceEl.volume = Math.min(1, 1.0 * this.voiceVolume);
      }
    }
    return muted;
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }
}
