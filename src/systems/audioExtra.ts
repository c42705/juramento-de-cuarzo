import { BGM_MAX_GAIN, VOZ_FINAL, MUSICA_BAJO_VOZ, SFX_MAX_GAIN, CURVA_ENTRA, CURVA_SALE, VOCES_IDS, INTERFAZ_IDS, BASE_CANAL, rutaBanco, canalDe } from './audioTipos';
import type { BgmTrack, MusicaZona, CustodianKind, CustodianVoiceCue, AudioMixSnapshot, SuenaOpciones, Canal, Banco, LoopActivo } from './audioTipos';
import type { EndingId } from '../types';
import { BANCOS } from '../data/bancosSonido';
import { NIVEL, NIVEL_TEMA } from '../data/nivelesSonido';
import { rutaAsset } from './rutas';
import type { GameAudio } from './audio';
export function playBgm(this: GameAudio, track: BgmTrack, fadeMs = 750): void {
    if (this.currentBgm === track) return;
    this.currentBgm = track;
    const key =
      track === 'title'
        ? 'bgm_title'
        : track === 'rey_ciego_final'
        ? rutaAsset('assets/audio/bgm_rey_ciego_final.mp3')
        : track === 'custodian_p3'
        ? 'bgm_custodian_p3'
        : track === 'custodian'
        ? 'bgm_custodian'
        : track === 'boss'
        ? 'bgm_boss'
        : track === 'pueblo'
        ? 'bgm_pueblo'
        : track === 'vado'
        ? 'bgm_vado'
        : rutaAsset(`assets/audio/bgm_${track}.mp3`);
    const archivo = track === 'custodian_p3' ? 'bgm_custodian_phase3' : track === 'custodian' ? 'bgm_custodian_epic' : track === 'rey_ciego_final' ? 'bgm_rey_ciego_final' : `bgm_${track}`;
    this.audio.playBgm(key, {
      loop: true,
      volume: NIVEL_TEMA[`${archivo}.mp3`] ?? 1,
      fadeMs,
    });
  }

export function playBossPhaseBgm(this: GameAudio, phase: 1 | 2 | 3, jefe?: string): void {
    if (phase === 3) {
      this.playBgm(jefe === 'rey_ciego' ? 'rey_ciego_final' : 'custodian_p3', 1450);
    } else if (phase === 2) {
      this.playBgm('custodian', 1450);
    } else {
      this.playBgm('boss', 1100);
    }
  }

export function entraFinal(this: GameAudio): void {
    this.enFinal = true;
    this.ambienteDeseado = null;
    this.loopsExtraDeseados.clear();
    this.paraAmbientes(0.4);
    this.rainActive = false;
    this.syncRainGain(0.4);
    this.custodianPhaseVoiceEl?.pause();
  }

export function saleFinal(this: GameAudio): void {
    this.stopEndingVoice();
    this.enFinal = false;
  }

export function playEndingVoice(this: GameAudio, endingId: EndingId): void {
    this.stopEndingVoice();
    this.entraFinal();
    const ctx = this.audio.context as AudioContext | null, bus = this.audio.sfxGain;
    if (!ctx || !bus || this.audio.isMuted() || this.voiceVolume <= 0) return;
    const gen = this.vozFinalGen;
    this.apartaMusica(MUSICA_BAJO_VOZ, 0.5);
    void this.cargaBuffer(rutaAsset(`assets/audio/vo_${endingId}.mp3`)).then((buf) => {
      if (gen !== this.vozFinalGen) return;
      if (!buf) { this.apartaMusica(1, 0.5); return; }
      const src = ctx.createBufferSource(), gan = ctx.createGain();
      src.buffer = buf;
      gan.gain.value = VOZ_FINAL * this.voiceVolume;
      src.connect(gan);
      gan.connect(bus);
      src.onended = () => { if (gen === this.vozFinalGen) this.stopEndingVoice(1.8); };
      src.start();
      this.vozFinal = { src, gan };
    });
  }

export function stopEndingVoice(this: GameAudio, vuelveMusica = 0.6): void {
    this.vozFinalGen++;
    const v = this.vozFinal;
    this.vozFinal = null;
    if (v) {
      try { v.src.stop(); } catch { /* ya habia terminado */ }
      v.gan.disconnect();
    }
    if (this.bajaMusica !== 1) this.apartaMusica(1, vuelveMusica);
  }

export function playSelaHurt(this: GameAudio): void {
    if (!this.loaded || this.audio.isMuted() || this.voiceVolume <= 0) return;
    const n = Math.random() < 0.5 ? 1 : 2;
    const variant = `sela_hurt_${n}`;
    const rate = 0.95 + Math.random() * 0.12;
    const toca = () => this.audio.playSfx(variant, { volume: Math.min(1, 0.78 * this.voiceVolume), rate, jitter: 0.04, minGapMs: 180 });
    this.suena(`sela_dolor_${n}`, { canal: 'voces', volume: 0.78, rate, jitter: 0.04, minGapMs: 180 }, toca);
  }

export function playCustodianVoice(this: GameAudio, kind: CustodianKind, cue: CustodianVoiceCue, phase: 1 | 2 | 3 = 1): void {
    if (!this.loaded || this.audio.isMuted() || this.voiceVolume <= 0) return;
    const now = performance.now();
    const isMajor = cue === 'awake' || cue === 'phase2' || cue === 'phase3' || cue === 'death';

    // Avoid talking over a major awakening / phase transition / defeat line with minor grunts
    if (!isMajor && now < this.majorCustodianVoiceUntil) return;

    const pref = kind === 'rey_ciego' ? 'rey' : kind;
    if (isMajor) {
      this.majorCustodianVoiceUntil = now + (cue === 'death' ? 4200 : 3200);
      const id = cue === 'awake' ? null : cue === 'death' ? `vo_${pref}_fin` : cue === 'phase3' ? `vo_${pref}_3` : cue === 'phase2' ? `vo_${pref}_2` : null;
      const toca = () => this.audio.playSfx(`vo_${kind}_${cue}`, { volume: Math.min(1, 0.92 * this.voiceVolume), rate: 1.0, jitter: 0.015, minGapMs: 350 });
      if (id) this.suena(id, { canal: 'voces', volume: 0.92, rate: 1.0, jitter: 0.015, minGapMs: 350 }, toca);
      else toca();
      return;
    }

    // Combat roars, shrieks & stagger cries subtly intensify across phases
    const phaseRateShift = phase === 3 ? (kind === 'maren' ? 1.08 : 0.94) : phase === 2 ? (kind === 'maren' ? 1.04 : 0.97) : 1.0;
    const base = cue === 'attack' ? 0.78 : 0.82;
    const id = `${pref}_${cue === 'attack' ? 'ataque' : 'dolor'}`;
    const minGapMs = cue === 'attack' ? 1100 : 850;
    const toca = () => this.audio.playSfx(`sfx_${kind}_${cue}`, { volume: Math.min(1, base * this.voiceVolume), rate: phaseRateShift, jitter: 0.07, minGapMs });
    this.suena(id, { canal: 'voces', volume: base, rate: phaseRateShift, jitter: 0.07, minGapMs }, toca);
  }

export function playCustodianPhaseVoice(this: GameAudio, 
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

    const pref = kind === 'rey_ciego' ? 'rey' : kind;
    const id = `vo_${pref}_${cue === 'phase2' ? '2' : '3'}`;
    if (BANCOS[id]) {
      this.suena(id, { canal: 'voces', volume: 1.0 }, () => {});
      this.custodianPhaseFallbackTimer = window.setTimeout(finish, 5500);
      return;
    }
    const src = rutaAsset(`assets/audio/vo_${kind}_${cue}.mp3`);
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

export function stopCustodianPhaseVoice(this: GameAudio): void {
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

export function playDialogueTick(this: GameAudio): void {
    if (!this.loaded || this.audio.isMuted() || this.voiceVolume <= 0) return;
    const rate = 0.96 + Math.random() * 0.1;
    const toca = () => this.audio.playSfx('dialogue_tick', { volume: Math.min(0.6, 0.38 * this.voiceVolume), rate, jitter: 0.04, minGapMs: 55 });
    this.suena('dialogo', { canal: 'voces', volume: 0.38, rate, jitter: 0.04, minGapMs: 55 }, toca);
  }

export function playVoicePreview(this: GameAudio): void {
    if (!this.loaded || this.audio.isMuted() || this.voiceVolume <= 0) return;
    this.audio.playSfx('dialogue_tick', {
      volume: Math.min(0.7, 0.48 * this.voiceVolume),
      rate: 1.0,
      jitter: 0.03,
      minGapMs: 90,
    });
  }

export function playNewGameStart(this: GameAudio): void {
    const uiGain = this.getEffectiveUiGain();
    if (!this.loaded || this.audio.isMuted() || uiGain <= 0) return;
    const toca = () => this.audio.playSfx('new_game_start', { volume: Math.min(1, 0.88 * uiGain), rate: 1.0, jitter: 0, minGapMs: 200 });
    this.suena('partida_nueva', { canal: 'interfaz', volume: 0.88, rate: 1.0, jitter: 0, minGapMs: 200 }, toca);
  }

export function uiSfx(this: GameAudio, kind: 'move' | 'confirm' | 'cancel', volumeMult = 1.0, id?: string): void {
    const uiGain = this.getEffectiveUiGain();
    if (!this.loaded || this.audio.isMuted() || uiGain <= 0) return;
    const key = kind === 'move' ? 'ui_move' : kind === 'cancel' ? 'ui_cancel' : 'ui_confirm';
    const base = kind === 'move' ? 0.56 : kind === 'cancel' ? 0.68 : 0.76;
    const jitter = kind === 'move' ? 0.025 : 0.015;
    const minGapMs = kind === 'move' ? 35 : 55;
    const idFinal = id ?? (kind === 'move' ? 'menu_mover' : kind === 'cancel' ? 'menu_cancelar' : 'menu_aceptar');
    const toca = () => this.audio.playSfx(key, { volume: Math.min(1, base * uiGain * volumeMult), rate: 1.0, jitter, minGapMs });
    this.suena(idFinal, { canal: 'interfaz', volume: base * volumeMult, rate: 1.0, jitter, minGapMs }, toca);
  }

export function playUiPopupChime(this: GameAudio): void {
    const uiGain = this.getEffectiveUiGain();
    if (!this.loaded || this.audio.isMuted() || uiGain <= 0) return;
    const toca = () => this.audio.playSfx('ui_confirm', { volume: Math.min(1, 0.68 * uiGain), rate: 1.12, jitter: 0.01, minGapMs: 120 });
    this.suena('objeto_nuevo', { canal: 'interfaz', volume: 0.68, rate: 1.12, jitter: 0.01, minGapMs: 120 }, toca);
  }

export function playSfxPreview(this: GameAudio): void {
    const sfxGain = this.getEffectiveSfxGain();
    if (!this.loaded || this.audio.isMuted() || sfxGain <= 0) return;
    this.audio.playSfx('sword_swish_1', {
      volume: Math.min(1, 0.72 * sfxGain),
      rate: 1.04,
      jitter: 0.04,
      minGapMs: 120,
    });
  }

export function sfx(this: GameAudio, 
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

export function playSwordSfx(this: GameAudio, 
    kind: 'swish' | 'swoosh' | 'blam' | 'bloom' | 'fire' | 'frost' | 'night' | 'crystal',
    opts?: { volume?: number; rate?: number; comboStep?: number },
    idForzado?: string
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
    const rate = Math.max(0.68, Math.min(1.42, baseRate));
    const id =
      idForzado ??
      (key === 'sword_swish_1' ? 'espada_silbido_1'
        : key === 'sword_swish_2' ? 'espada_silbido_2'
        : key === 'sword_swoosh_1' ? 'espada_barrido_1'
        : key === 'sword_swoosh_2' ? 'espada_barrido_2'
        : key === 'sword_blam' ? 'espada_mazazo'
        : key === 'sword_bloom' ? 'espada_flor'
        : key === 'slash_fire' ? 'tajo_fuego'
        : key === 'slash_frost' ? 'tajo_hielo'
        : key === 'slash_night' ? 'tajo_noche'
        : 'espada_flor');
    const toca = () => this.audio.playSfx(key, { volume: Math.min(1, vol * sfxGain), rate, jitter: 0.08, minGapMs: 45 });
    this.suena(id, { volume: vol, rate, jitter: 0.08, minGapMs: 45 }, toca);
  }

export function playDropChime(this: GameAudio, id: 'botin' | 'monedas' = 'botin'): void {
    const sfxGain = this.getEffectiveSfxGain();
    if (!this.loaded || this.audio.isMuted() || sfxGain <= 0) return;
    const rate = 0.96 + Math.random() * 0.1;
    const toca = () => this.audio.playSfx('drop_chime', { volume: Math.min(1, 0.62 * sfxGain), rate, jitter: 0.03, minGapMs: 900 });
    this.suena(id, { volume: 0.62, rate, jitter: 0.03, minGapMs: 900 }, toca);
  }

export function playEnemyParry(this: GameAudio, isTell = false): void {
    const sfxGain = this.getEffectiveSfxGain();
    if (!this.loaded || this.audio.isMuted() || sfxGain <= 0) return;
    const base = isTell ? 0.68 : 0.96, rate = isTell ? 1.24 : 0.92;
    const toca = () => this.audio.playSfx('enemy_parry', { volume: Math.min(1, base * sfxGain), rate, jitter: 0.04, minGapMs: 120 });
    this.suena('parada_enemiga', { volume: base, rate, jitter: 0.04, minGapMs: 120 }, toca);
  }

export function syncRainGain(this: GameAudio, rampSec: number): void {
    const ctx = this.audio.context;
    if (!ctx || !this.rainGain) return;
    const now = ctx.currentTime;
    const target = this.rainActive && this.sfxVolume > 0 ? Math.max(0.0001, 0.14 * this.sfxVolume) : 0.0001;
    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setValueAtTime(Math.max(0.0001, this.rainGain.gain.value), now);
    this.rainGain.gain.exponentialRampToValueAtTime(target, now + rampSec);
  }

export function setRainAmbience(this: GameAudio, active: boolean): void {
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

export function toggleMute(this: GameAudio): boolean {
    const muted = this.audio.toggleMute();
    if (muted) {
      this.stopEndingVoice();
      if (this.custodianPhaseVoiceEl) this.custodianPhaseVoiceEl.volume = 0;
      this.paraAmbientes(0.15);
    } else {
      if (this.custodianPhaseVoiceEl) {
        this.custodianPhaseVoiceEl.volume = Math.min(1, 1.0 * this.voiceVolume);
      }
      this.reanudaAmbientes();
    }
    return muted;
  }

export function isMuted(this: GameAudio): boolean {
    return this.audio.isMuted();
  }
