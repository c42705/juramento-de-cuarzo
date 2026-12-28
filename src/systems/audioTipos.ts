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

export const BGM_MAX_GAIN = 0.56; // 75% default -> 0.42
/** Las narraciones estan grabadas a -22,7 LUFS: suben 6 dB (pico justo por debajo de 0) y la musica baja 9 dB mientras hablan */
export const VOZ_FINAL = 2;
export const MUSICA_BAJO_VOZ = 0.35;
export const SFX_MAX_GAIN = 0.85; // 80% default -> 0.68

export type Canal = 'efectos' | 'interfaz' | 'voces';
export type Banco = { archivos: string[]; modo: 'uno' | 'azar' | 'capas'; volumen: number; bucle?: boolean; /** velocidad con la que hoy se toca el prestado: la toma nueva ya suena a su paso natural */ base?: number };
export interface SuenaOpciones {
  volume?: number;
  rate?: number;
  jitter?: number;
  minGapMs?: number;
  canal?: Canal;
  bucle?: boolean;
}
export interface LoopActivo {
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
export const CURVA_ENTRA = Float32Array.from({ length: 33 }, (_, i) => Math.sin((i / 32) * Math.PI / 2)), CURVA_SALE = Float32Array.from(CURVA_ENTRA).reverse();
export const VOCES_IDS = new Set(['sela_dolor_1', 'sela_dolor_2', 'sela_esfuerzo', 'dialogo']);
export const INTERFAZ_IDS = new Set(['menu_mover', 'menu_aceptar', 'menu_cancelar', 'menu_abrir', 'partida_nueva', 'objeto_nuevo', 'comprar', 'equipar', 'forjar', 'viaje']);
export const BASE_CANAL: Record<Canal, number> = { efectos: 0.82, interfaz: 0.76, voces: 0.82 };
export const rutaBanco = (archivo: string): string => rutaAsset(/^(?:https?:|\/|assets\/)/.test(archivo) ? archivo : `assets/audio/${archivo}`);
export const canalDe = (id: string): Canal => (id.startsWith('vo_') || VOCES_IDS.has(id) ? 'voces' : INTERFAZ_IDS.has(id) ? 'interfaz' : 'efectos');

