import { NIVEL, NIVEL_TEMA } from '../data/nivelesSonido';
import { createAudio } from '@pillowfort/web-kit/audio';
import { BANCOS } from '../data/bancosSonido';
import type { EndingId } from '../types';
import { rutaAsset } from './rutas';

export type BgmTrack = 'pueblo' | 'title' | 'vado' | 'boss' | 'custodian' | 'custodian_p3' | 'rey_ciego_final' | MusicaZona;
/** Se cargan al sonar por primera vez, no al arrancar */
export type MusicaZona = 'prados' | 'vega' | 'molino' | 'sima' | 'cripta' | 'capilla' | 'claustro' | 'bosque' | 'marisma' | 'cumbres' | 'minas';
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
/** Las narraciones estan grabadas a -22,7 LUFS: suben 6 dB (pico justo por debajo de 0) y la musica baja 9 dB mientras hablan */
const VOZ_FINAL = 2;
const MUSICA_BAJO_VOZ = 0.35;
const SFX_MAX_GAIN = 0.85; // 80% default -> 0.68

type Canal = 'efectos' | 'interfaz' | 'voces';
type Banco = { archivos: string[]; modo: 'uno' | 'azar' | 'capas'; volumen: number; bucle?: boolean; /** velocidad con la que hoy se toca el prestado: la toma nueva ya suena a su paso natural */ base?: number };
export interface SuenaOpciones {
  volume?: number;
  rate?: number;
  jitter?: number;
  minGapMs?: number;
  canal?: Canal;
  bucle?: boolean;
}
interface LoopActivo {
  id: string;
  banco: Banco;
  modo: 'uno' | 'azar' | 'capas';
  nodos: Set<AudioBufferSourceNode>;
  ganancias: Set<GainNode>;
  master: GainNode;
  temporizadores: number[];
  vivo: boolean;
  ultimo: number;
  buffers: AudioBuffer[];
}
const CURVA_ENTRA = Float32Array.from({ length: 33 }, (_, i) => Math.sin((i / 32) * Math.PI / 2)), CURVA_SALE = Float32Array.from(CURVA_ENTRA).reverse();
const VOCES_IDS = new Set(['sela_dolor_1', 'sela_dolor_2', 'sela_esfuerzo', 'dialogo']);
const INTERFAZ_IDS = new Set(['menu_mover', 'menu_aceptar', 'menu_cancelar', 'menu_abrir', 'partida_nueva', 'objeto_nuevo', 'comprar', 'equipar', 'forjar', 'viaje']);
const BASE_CANAL: Record<Canal, number> = { efectos: 0.82, interfaz: 0.76, voces: 0.82 };
const rutaBanco = (archivo: string): string => rutaAsset(/^(?:https?:|\/|assets\/)/.test(archivo) ? archivo : `assets/audio/${archivo}`);
const canalDe = (id: string): Canal => (id.startsWith('vo_') || VOCES_IDS.has(id) ? 'voces' : INTERFAZ_IDS.has(id) ? 'interfaz' : 'efectos');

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
  /** Narracion del final: va por el mezclador para poder subirla por encima de su volumen de archivo */
  private vozFinal: { src: AudioBufferSourceNode; gan: GainNode } | null = null;
  private vozFinalGen = 0;
  private enFinal = false;
  private bajaMusica = 1;
  private custodianPhaseVoiceEl: HTMLAudioElement | null = null;
  private custodianPhaseFallbackTimer: number | null = null;
  private majorCustodianVoiceUntil = 0;

  // Independent channel volumes in [0, 1]
  private musicVolume = 0.75;
  private voiceVolume = 0.9;
  private uiSfxEnabled = true;
  private uiSfxVolume = 0.85;
  private sfxVolume = 0.8;

  // Bancos y ambientes
  private ultimoAzar = new Map<string, number>();
  private ultimoSuena = new Map<string, number>();
  private buffers = new Map<string, AudioBuffer | null>();
  private cargando = new Map<string, Promise<AudioBuffer | null>>();
  private ambienteDeseado: string | null = null;
  private ambienteLoop: LoopActivo | null = null;
  private ambienteGen = 0;
  private loopsExtraDeseados = new Set<string>();
  private loopsExtra = new Map<string, LoopActivo>();
  private ventanaActiva = true;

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

  private getEffectiveUiGain(): number {
    return this.uiSfxEnabled ? this.uiSfxVolume : 0;
  }

  private getEffectiveSfxGain(): number {
    return this.sfxVolume * SFX_MAX_GAIN;
  }

  async init(): Promise<void> {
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

  // =========================================================================
  // BANCOS DE SONIDO (suena / ambiente)
  // =========================================================================

  /** Toca la toma o tomas del banco de un suceso, o el sonido de siempre si no hay banco. */
  suena(id: string, opts?: SuenaOpciones, siNo?: () => void): void {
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
    const gap = opts?.minGapMs ?? 40;
    const t = performance.now();
    const prev = this.ultimoSuena.get(id);
    if (gap > 0 && prev !== undefined && t - prev < gap) return;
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

  private eligeAzar(id: string, n: number): number {
    const ultimo = this.ultimoAzar.get(id);
    let i = Math.floor(Math.random() * (ultimo !== undefined && n > 1 ? n - 1 : n));
    if (ultimo !== undefined && n > 1 && i >= ultimo) i++;
    this.ultimoAzar.set(id, i);
    return i;
  }

  private puedeAmbiente(): boolean {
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

  private async cargaBuffer(url: string): Promise<AudioBuffer | null> {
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

  private async arrancaLoop(id: string, banco: Banco, fadeIn: number): Promise<LoopActivo | null> {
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

  private lanzaFuenteFija(loop: LoopActivo, buf: AudioBuffer, ctx: AudioContext, cuando: number): void {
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

  private lanzaAzar(loop: LoopActivo, bufs: AudioBuffer[], ctx: AudioContext): void {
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

  private paraLoop(loop: LoopActivo, fade = 0.8): void {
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

  private limpiaLoop(loop: LoopActivo): void {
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

  private aplicaGananciaLoop(loop: LoopActivo): void {
    const ctx = this.audio.context as AudioContext | null;
    if (!ctx) return;
    const objetivo = Math.max(0, Math.min(1, this.getEffectiveSfxGain() * loop.banco.volumen * (loop.modo === 'capas' ? 1 / Math.sqrt(loop.buffers.length) : 1)));
    const ahora = ctx.currentTime;
    const g = loop.master.gain;
    g.cancelScheduledValues(ahora);
    g.setValueAtTime(Math.max(0.0001, g.value), ahora);
    g.linearRampToValueAtTime(objetivo, ahora + 0.15);
  }

  /** Ambiente de la zona: un id o null. En azar encadena tomas con fundido; en capas suenan juntas. */
  ambiente(id: string | null): void {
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

  private activaLoopExtra(id: string, b: Banco): void {
    if (this.loopsExtra.has(id)) return;
    this.loopsExtraDeseados.add(id);
    this.cargaExtra(id, b);
  }

  private cargaExtra(id: string, b: Banco): void {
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

  private paraLoopExtra(id: string): void {
    this.loopsExtraDeseados.delete(id);
    const loop = this.loopsExtra.get(id);
    if (loop) {
      this.loopsExtra.delete(id);
      this.paraLoop(loop, 0.8);
    }
  }

  private paraAmbientes(fade = 0.15): void {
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

  private reanudaAmbientes(): void {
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

  unlock(): void {
    void this.audio.unlock();
  }

  // =========================================================================
  // INDEPENDENT CHANNEL VOLUME CONTROLS (0..100%)
  // =========================================================================

  setMusicVolume(percent: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    this.musicVolume = clamped / 100;
    this.audio.setBgmVolume(this.musicVolume * BGM_MAX_GAIN * this.bajaMusica);
  }

  /** Aparta la musica (1 = normal) con una rampa, sin tocar el ajuste del jugador. */
  private apartaMusica(factor: number, seg: number): void {
    this.bajaMusica = factor;
    const ctx = this.audio.context as AudioContext | null, g = this.audio.bgmGain?.gain, antes = g?.value ?? 0;
    const meta = this.musicVolume * BGM_MAX_GAIN * factor;
    this.audio.setBgmVolume(meta);
    if (!ctx || !g) return;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(antes, ctx.currentTime);
    g.linearRampToValueAtTime(meta, ctx.currentTime + seg);
  }

  getMusicVolumePercent(): number {
    return Math.round(this.musicVolume * 100);
  }

  setVoiceVolume(percent: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    this.voiceVolume = clamped / 100;
    if (this.vozFinal) this.vozFinal.gan.gain.value = VOZ_FINAL * this.voiceVolume;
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
    if (this.sfxVolume <= 0) this.paraAmbientes(0.15);
    else {
      if (this.ambienteLoop) this.aplicaGananciaLoop(this.ambienteLoop);
      for (const l of this.loopsExtra.values()) this.aplicaGananciaLoop(l);
      this.reanudaAmbientes();
    }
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

  playBossPhaseBgm(phase: 1 | 2 | 3, jefe?: string): void {
    if (phase === 3) {
      this.playBgm(jefe === 'rey_ciego' ? 'rey_ciego_final' : 'custodian_p3', 1450);
    } else if (phase === 2) {
      this.playBgm('custodian', 1450);
    } else {
      this.playBgm('boss', 1100);
    }
  }

  // =========================================================================
  // VOICES & DIALOGUE CHANNEL
  // =========================================================================

  /** Al empezar un final callan el ambiente, la lluvia y las voces de jefe: solo quedan la musica y la narracion. */
  entraFinal(): void {
    this.enFinal = true;
    this.ambienteDeseado = null;
    this.loopsExtraDeseados.clear();
    this.paraAmbientes(0.4);
    this.rainActive = false;
    this.syncRainGain(0.4);
    this.custodianPhaseVoiceEl?.pause();
  }

  saleFinal(): void {
    this.stopEndingVoice();
    this.enFinal = false;
  }

  playEndingVoice(endingId: EndingId): void {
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

  stopEndingVoice(vuelveMusica = 0.6): void {
    this.vozFinalGen++;
    const v = this.vozFinal;
    this.vozFinal = null;
    if (v) {
      try { v.src.stop(); } catch { /* ya habia terminado */ }
      v.gan.disconnect();
    }
    if (this.bajaMusica !== 1) this.apartaMusica(1, vuelveMusica);
  }

  playSelaHurt(): void {
    if (!this.loaded || this.audio.isMuted() || this.voiceVolume <= 0) return;
    const n = Math.random() < 0.5 ? 1 : 2;
    const variant = `sela_hurt_${n}`;
    const rate = 0.95 + Math.random() * 0.12;
    const toca = () => this.audio.playSfx(variant, { volume: Math.min(1, 0.78 * this.voiceVolume), rate, jitter: 0.04, minGapMs: 180 });
    this.suena(`sela_dolor_${n}`, { canal: 'voces', volume: 0.78, rate, jitter: 0.04, minGapMs: 180 }, toca);
  }

  playCustodianVoice(kind: CustodianKind, cue: CustodianVoiceCue, phase: 1 | 2 | 3 = 1): void {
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
    const rate = 0.96 + Math.random() * 0.1;
    const toca = () => this.audio.playSfx('dialogue_tick', { volume: Math.min(0.6, 0.38 * this.voiceVolume), rate, jitter: 0.04, minGapMs: 55 });
    this.suena('dialogo', { canal: 'voces', volume: 0.38, rate, jitter: 0.04, minGapMs: 55 }, toca);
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
    const toca = () => this.audio.playSfx('new_game_start', { volume: Math.min(1, 0.88 * uiGain), rate: 1.0, jitter: 0, minGapMs: 200 });
    this.suena('partida_nueva', { canal: 'interfaz', volume: 0.88, rate: 1.0, jitter: 0, minGapMs: 200 }, toca);
  }

  uiSfx(kind: 'move' | 'confirm' | 'cancel', volumeMult = 1.0, id?: string): void {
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

  playUiPopupChime(): void {
    const uiGain = this.getEffectiveUiGain();
    if (!this.loaded || this.audio.isMuted() || uiGain <= 0) return;
    const toca = () => this.audio.playSfx('ui_confirm', { volume: Math.min(1, 0.68 * uiGain), rate: 1.12, jitter: 0.01, minGapMs: 120 });
    this.suena('objeto_nuevo', { canal: 'interfaz', volume: 0.68, rate: 1.12, jitter: 0.01, minGapMs: 120 }, toca);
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

  playDropChime(id: 'botin' | 'monedas' = 'botin'): void {
    const sfxGain = this.getEffectiveSfxGain();
    if (!this.loaded || this.audio.isMuted() || sfxGain <= 0) return;
    const rate = 0.96 + Math.random() * 0.1;
    const toca = () => this.audio.playSfx('drop_chime', { volume: Math.min(1, 0.62 * sfxGain), rate, jitter: 0.03, minGapMs: 900 });
    this.suena(id, { volume: 0.62, rate, jitter: 0.03, minGapMs: 900 }, toca);
  }

  playEnemyParry(isTell = false): void {
    const sfxGain = this.getEffectiveSfxGain();
    if (!this.loaded || this.audio.isMuted() || sfxGain <= 0) return;
    const base = isTell ? 0.68 : 0.96, rate = isTell ? 1.24 : 0.92;
    const toca = () => this.audio.playSfx('enemy_parry', { volume: Math.min(1, base * sfxGain), rate, jitter: 0.04, minGapMs: 120 });
    this.suena('parada_enemiga', { volume: base, rate, jitter: 0.04, minGapMs: 120 }, toca);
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
      this.paraAmbientes(0.15);
    } else {
      if (this.custodianPhaseVoiceEl) {
        this.custodianPhaseVoiceEl.volume = Math.min(1, 1.0 * this.voiceVolume);
      }
      this.reanudaAmbientes();
    }
    return muted;
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }
}
