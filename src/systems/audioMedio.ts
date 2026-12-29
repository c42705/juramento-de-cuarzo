import { BGM_MAX_GAIN, VOZ_FINAL, MUSICA_BAJO_VOZ, SFX_MAX_GAIN, CURVA_ENTRA, CURVA_SALE, VOCES_IDS, INTERFAZ_IDS, BASE_CANAL, rutaBanco, canalDe } from './audioTipos';
import type { BgmTrack, MusicaZona, CustodianKind, CustodianVoiceCue, AudioMixSnapshot, SuenaOpciones, Canal, Banco, LoopActivo } from './audioTipos';
import type { EndingId } from '../types';
import { BANCOS } from '../data/bancosSonido';
import { NIVEL, NIVEL_TEMA } from '../data/nivelesSonido';
import { rutaAsset } from './rutas';
import type { GameAudio } from './audio';

// Tope de efectos iguales/simultaneos en una ventana de 25 ms (evita saturacion con muchos enemigos)
let sfxVentanaT = 0;
let sfxEnVentana = 0;
const MAX_SFX_POR_VENTANA = 6;
export function getEffectiveUiGain(this: GameAudio): number {
    return this.uiSfxEnabled ? this.uiSfxVolume : 0;
  }

export function getEffectiveSfxGain(this: GameAudio): number {
    return this.sfxVolume * SFX_MAX_GAIN;
  }

export async function init(this: GameAudio): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    const pistas: Record<string, string> = {
      bgm_title: 'assets/audio/bgm_title.mp3',
      bgm_vado: 'assets/audio/bgm_vado.mp3',
      bgm_pueblo: 'assets/audio/bgm_pueblo.mp3',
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
    };
    // Los efectos, interfaz y voces del banco se cargan al empezar; los ambientes solo cuando se piden.
    for (const [id, b] of Object.entries(BANCOS)) {
      if (id.startsWith('amb_') || b.bucle) continue;
      for (const a of b.archivos) {
        const u = rutaBanco(a);
        pistas[u] = u;
      }
    }
    await this.audio.load(pistas);
  }

export function suena(this: GameAudio, id: string, opts?: SuenaOpciones, siNo?: () => void): void {
    const b = BANCOS[id];
    if (!b) {
      siNo?.();
      return;
    }
    if (b.bucle || opts?.bucle !== undefined) {
      if (opts?.bucle === false) {
        this.paraLoopExtra(id);
        return;
      }
      if (b.bucle) {
        this.activaLoopExtra(id, b);
        return;
      }
    }
    if (!this.loaded || this.audio.isMuted()) return;
    const canal = opts?.canal ?? canalDe(id);
    const gan = canal === 'efectos' ? this.getEffectiveSfxGain() : canal === 'interfaz' ? this.getEffectiveUiGain() : this.voiceVolume;
    const base = opts?.volume ?? BASE_CANAL[canal];
    if (!(b.volumen > 0) || !b.archivos.length || !(gan > 0)) return;
    const vol = Math.min(3.5, base * b.volumen * gan * (NIVEL[id] ?? 1));
    if (!(vol > 0)) return;
    const gap = Math.max(opts?.minGapMs ?? 40, canal === 'efectos' ? 45 : 0);
    const t = performance.now();
    const prev = this.ultimoSuena.get(id);
    if (gap > 0 && prev !== undefined && t - prev < gap) return;
    // los avisos de ataque nunca se callan: el jugador los necesita para esquivar
    if (canal === 'efectos' && !id.startsWith('aviso_')) {
      if (t - sfxVentanaT > 25) {
        sfxVentanaT = t;
        sfxEnVentana = 0;
      }
      if (sfxEnVentana >= MAX_SFX_POR_VENTANA) return;
      sfxEnVentana++;
    }
    this.ultimoSuena.set(id, t);
    const n = b.archivos.length;
    const indices: number[] = [];
    // los tajos en capas dejan fuera una toma distinta cada vez: siguen sonando llenos, pero nunca dos veces igual
    const variada = b.modo === 'capas' && n > 2 && /^(espada|tajo)_/.test(id), fuera = variada ? this.eligeAzar(id, n) : -1;
    if (b.modo === 'capas') { for (let i = 0; i < n; i++) if (i !== fuera) indices.push(i); }
    else if (b.modo === 'azar' && n > 1) indices.push(this.eligeAzar(id, n));
    else indices.push(0);
    const factor = b.modo === 'capas' ? 1 / Math.sqrt(indices.length) : 1;
    const rate = (opts?.rate ?? 1) / (b.base ?? 1);
    const jitter = opts?.jitter ?? 0.06;
    for (const i of indices) {
      const a = b.archivos[i];
      if (!a) continue;
      this.audio.playSfx(rutaBanco(a), { volume: vol * factor * (variada ? 0.85 + Math.random() * 0.3 : 1), rate, jitter, minGapMs: 0 });
    }
  }

export function eligeAzar(this: GameAudio, id: string, n: number): number {
    const ultimo = this.ultimoAzar.get(id);
    let i = Math.floor(Math.random() * (ultimo !== undefined && n > 1 ? n - 1 : n));
    if (ultimo !== undefined && n > 1 && i >= ultimo) i++;
    this.ultimoAzar.set(id, i);
    return i;
  }

export function puedeAmbiente(this: GameAudio): boolean {
    return (
      this.loaded &&
      !this.enFinal &&
      !this.audio.isMuted() &&
      this.ventanaActiva &&
      this.sfxVolume > 0 &&
      Boolean(this.audio.context) &&
      Boolean(this.audio.sfxGain)
    );
  }

export async function cargaBuffer(this: GameAudio, url: string): Promise<AudioBuffer | null> {
    if (this.buffers.has(url)) return this.buffers.get(url) ?? null;
    const pend = this.cargando.get(url);
    if (pend) return pend;
    const tarea = (async () => {
      try {
        const ctx = this.audio.context as AudioContext | null;
        if (!ctx) return null;
        const r = await fetch(url);
        if (!r.ok) return null;
        const bytes = await r.arrayBuffer();
        return await ctx.decodeAudioData(bytes.slice(0));
      } catch {
        return null;
      }
    })();
    this.cargando.set(url, tarea);
    const buf = await tarea;
    this.cargando.delete(url);
    this.buffers.set(url, buf);
    return buf;
  }

export async function arrancaLoop(this: GameAudio, id: string, banco: Banco, fadeIn: number): Promise<LoopActivo | null> {
    const ctx = this.audio.context as AudioContext | null;
    const bus = this.audio.sfxGain;
    if (!ctx || !bus || !(banco.volumen > 0)) return null;
    const urls = banco.archivos.map(rutaBanco);
    const bufs = (await Promise.all(urls.map((u) => this.cargaBuffer(u)))).filter((x): x is AudioBuffer => Boolean(x));
    if (!bufs.length) return null;
    const master = ctx.createGain();
    const objetivo = Math.max(0, Math.min(1, this.getEffectiveSfxGain() * banco.volumen * (NIVEL[id] ?? 1) * (banco.modo === 'capas' ? 1 / Math.sqrt(bufs.length) : 1)));
    if (!(objetivo > 0)) {
      try { master.disconnect(); } catch { /* nada */ }
      return null;
    }
    const ahora = ctx.currentTime;
    master.gain.setValueAtTime(0, ahora);
    if (fadeIn > 0) master.gain.linearRampToValueAtTime(objetivo, ahora + fadeIn);
    else master.gain.value = objetivo;
    master.connect(bus);
    const loop: LoopActivo = { id, banco, modo: banco.modo, nodos: new Set(), ganancias: new Set(), master, temporizadores: [], vivo: true, ultimo: -1, buffers: bufs };
    if (banco.modo === 'azar' && bufs.length > 1) this.lanzaAzar(loop, bufs, ctx);
    else {
      const usar = banco.modo === 'capas' ? bufs : [bufs[0]];
      for (const buf of usar) this.lanzaFuenteFija(loop, buf, ctx, ahora);
    }
    return loop;
  }

export function lanzaFuenteFija(this: GameAudio, loop: LoopActivo, buf: AudioBuffer, ctx: AudioContext, cuando: number): void {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(loop.master);
    const limpia = () => {
      try { src.disconnect(); } catch { /* nada */ }
      loop.nodos.delete(src);
    };
    src.onended = limpia;
    try {
      src.start(cuando);
    } catch {
      limpia();
      return;
    }
    loop.nodos.add(src);
  }

export function lanzaAzar(this: GameAudio, loop: LoopActivo, bufs: AudioBuffer[], ctx: AudioContext): void {
    const elige = (): number => {
      let i = Math.floor(Math.random() * (bufs.length - 1));
      if (i >= loop.ultimo) i++;
      loop.ultimo = i;
      return i;
    };
    const arranca = (buf: AudioBuffer, primera: boolean): void => {
      if (!loop.vivo) return;
      const ahora = ctx.currentTime;
      const dur = Math.max(0.05, buf.duration);
      // fundido largo de potencia constante: las tomas se entrelazan sin bache de volumen
      const salida = Math.min(4, dur * 0.4);
      const fadeInToma = primera ? 0 : salida;
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = buf;
      if (fadeInToma > 0) g.gain.setValueCurveAtTime(CURVA_ENTRA, ahora, fadeInToma);
      else g.gain.value = 1;
      src.connect(g);
      g.connect(loop.master);
      const limpia = () => {
        try { src.disconnect(); } catch { /* nada */ }
        try { g.disconnect(); } catch { /* nada */ }
        loop.nodos.delete(src);
        loop.ganancias.delete(g);
      };
      src.onended = limpia;
      try {
        src.start(ahora);
        src.stop(ahora + dur + 0.05);
      } catch {
        limpia();
        return;
      }
      loop.nodos.add(src);
      loop.ganancias.add(g);
      const espera = Math.max(0.01, dur - salida);
      const timer = window.setTimeout(() => {
        if (!loop.vivo) return;
        const t = ctx.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setValueCurveAtTime(CURVA_SALE, t, salida);
        arranca(bufs[elige()], false);
      }, espera * 1000);
      loop.temporizadores.push(timer);
    };
    arranca(bufs[elige()], true);
  }

export function paraLoop(this: GameAudio, loop: LoopActivo, fade = 0.8): void {
    if (!loop.vivo) return;
    loop.vivo = false;
    for (const t of loop.temporizadores) window.clearTimeout(t);
    loop.temporizadores = [];
    const ctx = this.audio.context as AudioContext | null;
    if (!ctx) {
      this.limpiaLoop(loop);
      return;
    }
    const ahora = ctx.currentTime;
    const f = Math.max(0.01, fade);
    const g = loop.master.gain;
    g.cancelScheduledValues(ahora);
    g.setValueAtTime(Math.max(0.0001, g.value), ahora);
    g.linearRampToValueAtTime(0, ahora + f);
    for (const src of loop.nodos) {
      try { src.stop(ahora + f); } catch { /* ya parado */ }
    }
    const limpieza = window.setTimeout(() => this.limpiaLoop(loop), (f + 0.2) * 1000);
    loop.temporizadores.push(limpieza);
  }

export function limpiaLoop(this: GameAudio, loop: LoopActivo): void {
    for (const t of loop.temporizadores) window.clearTimeout(t);
    loop.temporizadores = [];
    for (const src of [...loop.nodos]) {
      try { src.stop(); } catch { /* ya parado */ }
      try { src.disconnect(); } catch { /* nada */ }
    }
    for (const g of [...loop.ganancias]) {
      try { g.disconnect(); } catch { /* nada */ }
    }
    loop.nodos.clear();
    loop.ganancias.clear();
    // 14 s en estereo ocupan unos 5 MB ya abiertos: se sueltan al dejar la zona
    const enUso = new Set([this.ambienteLoop, ...this.loopsExtra.values()].flatMap((l) => (l && l !== loop ? l.banco.archivos : [])));
    if (this.ambienteDeseado) for (const f of BANCOS[this.ambienteDeseado]?.archivos ?? []) enUso.add(f);
    for (const f of loop.banco.archivos) if (!enUso.has(f)) this.buffers.delete(rutaBanco(f));
    loop.buffers = [];
    try { loop.master.disconnect(); } catch { /* nada */ }
  }

export function aplicaGananciaLoop(this: GameAudio, loop: LoopActivo): void {
    const ctx = this.audio.context as AudioContext | null;
    if (!ctx) return;
    const objetivo = Math.max(0, Math.min(1, this.getEffectiveSfxGain() * loop.banco.volumen * (loop.modo === 'capas' ? 1 / Math.sqrt(loop.buffers.length) : 1)));
    const ahora = ctx.currentTime;
    const g = loop.master.gain;
    g.cancelScheduledValues(ahora);
    g.setValueAtTime(Math.max(0.0001, g.value), ahora);
    g.linearRampToValueAtTime(objetivo, ahora + 0.15);
  }

export function ambiente(this: GameAudio, id: string | null): void {
    if (id === this.ambienteDeseado && (id === null || this.ambienteLoop)) return;
    this.ambienteDeseado = id;
    const gen = ++this.ambienteGen;
    if (this.ambienteLoop) {
      const viejo = this.ambienteLoop;
      this.ambienteLoop = null;
      this.paraLoop(viejo, 0.9);
    }
    if (!id) return;
    const b = BANCOS[id];
    if (!b || !b.archivos.length || !(this.puedeAmbiente())) return;
    void this.arrancaLoop(id, b, 1.2).then((loop) => {
      if (!loop) return;
      if (gen !== this.ambienteGen || this.ambienteDeseado !== id || !this.puedeAmbiente()) {
        this.paraLoop(loop, 0.02);
        return;
      }
      if (this.ambienteLoop) {
        const viejo = this.ambienteLoop;
        this.ambienteLoop = loop;
        this.paraLoop(viejo, 0.3);
      } else this.ambienteLoop = loop;
    });
  }

export function activaLoopExtra(this: GameAudio, id: string, b: Banco): void {
    if (this.loopsExtra.has(id)) return;
    this.loopsExtraDeseados.add(id);
    this.cargaExtra(id, b);
  }

export function cargaExtra(this: GameAudio, id: string, b: Banco): void {
    if (!this.puedeAmbiente()) return;
    void this.arrancaLoop(id, b, 0.8).then((loop) => {
      if (!loop) return;
      if (!this.loopsExtraDeseados.has(id) || !this.puedeAmbiente()) {
        this.paraLoop(loop, 0.02);
        return;
      }
      this.loopsExtra.set(id, loop);
    });
  }

export function paraLoopExtra(this: GameAudio, id: string): void {
    this.loopsExtraDeseados.delete(id);
    const loop = this.loopsExtra.get(id);
    if (loop) {
      this.loopsExtra.delete(id);
      this.paraLoop(loop, 0.8);
    }
  }

export function paraAmbientes(this: GameAudio, fade = 0.15): void {
    this.ambienteGen++;
    if (this.ambienteLoop) {
      const loop = this.ambienteLoop;
      this.ambienteLoop = null;
      this.paraLoop(loop, fade);
    }
    for (const [id, loop] of this.loopsExtra) {
      this.loopsExtra.delete(id);
      this.paraLoop(loop, fade);
    }
  }

export function reanudaAmbientes(this: GameAudio): void {
    if (!this.puedeAmbiente()) return;
    const id = this.ambienteDeseado;
    if (id && !this.ambienteLoop) {
      const b = BANCOS[id];
      if (b && b.archivos.length) {
        const gen = ++this.ambienteGen;
        void this.arrancaLoop(id, b, 0.6).then((loop) => {
          if (!loop) return;
          if (gen !== this.ambienteGen || this.ambienteDeseado !== id || !this.puedeAmbiente() || this.ambienteLoop) {
            this.paraLoop(loop, 0.02);
            return;
          }
          this.ambienteLoop = loop;
        });
      }
    }
    for (const extra of [...this.loopsExtraDeseados]) {
      if (this.loopsExtra.has(extra)) continue;
      const b = BANCOS[extra];
      if (b && b.archivos.length) this.cargaExtra(extra, b);
    }
  }

export function unlock(this: GameAudio): void {
    void this.audio.unlock();
  }

export function setMusicVolume(this: GameAudio, percent: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    this.musicVolume = clamped / 100;
    this.audio.setBgmVolume(this.musicVolume * BGM_MAX_GAIN * this.bajaMusica);
  }

export function apartaMusica(this: GameAudio, factor: number, seg: number): void {
    this.bajaMusica = factor;
    const ctx = this.audio.context as AudioContext | null, g = this.audio.bgmGain?.gain, antes = g?.value ?? 0;
    const meta = this.musicVolume * BGM_MAX_GAIN * factor;
    this.audio.setBgmVolume(meta);
    if (!ctx || !g) return;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(antes, ctx.currentTime);
    g.linearRampToValueAtTime(meta, ctx.currentTime + seg);
  }

export function getMusicVolumePercent(this: GameAudio): number {
    return Math.round(this.musicVolume * 100);
  }

export function setVoiceVolume(this: GameAudio, percent: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    this.voiceVolume = clamped / 100;
    if (this.vozFinal) this.vozFinal.gan.gain.value = VOZ_FINAL * this.voiceVolume;
    if (this.custodianPhaseVoiceEl) {
      this.custodianPhaseVoiceEl.volume = this.audio.isMuted() ? 0 : Math.min(1, 1.0 * this.voiceVolume);
    }
  }

export function getVoiceVolumePercent(this: GameAudio): number {
    return Math.round(this.voiceVolume * 100);
  }

export function setUiSfxEnabled(this: GameAudio, enabled: boolean): void {
    this.uiSfxEnabled = Boolean(enabled);
  }

export function isUiSfxEnabled(this: GameAudio): boolean {
    return this.uiSfxEnabled;
  }

export function setUiSfxVolume(this: GameAudio, percent: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    this.uiSfxVolume = clamped / 100;
  }

export function getUiSfxVolumePercent(this: GameAudio): number {
    return Math.round(this.uiSfxVolume * 100);
  }

export function setSfxVolume(this: GameAudio, percent: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    this.sfxVolume = clamped / 100;
    this.syncRainGain(0.12);
    if (this.sfxVolume <= 0) this.paraAmbientes(0.15);
    else {
      if (this.ambienteLoop) this.aplicaGananciaLoop(this.ambienteLoop);
      for (const l of this.loopsExtra.values()) this.aplicaGananciaLoop(l);
      this.reanudaAmbientes();
    }
  }

export function getSfxVolumePercent(this: GameAudio): number {
    return Math.round(this.sfxVolume * 100);
  }

export function getMixSnapshot(this: GameAudio): AudioMixSnapshot {
    return {
      muted: this.audio.isMuted(),
      music: this.getMusicVolumePercent(),
      voices: this.getVoiceVolumePercent(),
      ui: this.getUiSfxVolumePercent(),
      uiEnabled: this.uiSfxEnabled,
      sfx: this.getSfxVolumePercent(),
    };
  }
