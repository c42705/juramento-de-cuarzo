import * as THREE from 'three';
import { t as _t } from '../i18n/index';
import { hasStatus, type EnemyKind } from '../systems/combat';
import { saveProgress } from '../systems/storage';
import { ordenArma } from '../systems/equipos';
import { buildWeaponAcquisitionPayload } from '../data/items';
import { RECETA_ALTAR_HELADO } from '../data/recipes';
import { descubreReceta } from './recetas';
import { revisaMisiones } from './historia';
import { disposeObject } from '../world/scenery';
import type { Mazmorra, PiezaMaz } from '../world/zonas/plano';
import type { ZonePortal } from '../world/zonas/comun';
import type { JuramentoGame } from '../main';

/** Reglas del Altar Helado: frio continuo, llama que se lleva de brasero en brasero, oleadas de hielo y premio */

/** Segundos que dura encendido un brasero del puzle */
export const DURA_BRASERO = 24;
/** Segundos que dura la llama que lleva Sela */
export const DURA_LLAMA = 6;
/** Metros de alcance para interactuar con un brasero */
export const ALCANCE = 1.7;
/** Segundos en total de deshielo con los dos braseros del altar encendidos */
export const DESHIELO_S = 40;
/** Por debajo de este tiempo restante se puede avivar un brasero */
export const AVIVAR_BAJO = 20;
/** Segundos finales en que la llama del brasero se encoge y parpadea */
export const AVISO_BRASERO = 6;

export interface EstadoAltar {
  frio: number;
  llama: number;
  encendidos: number;
  oleada: number;
  resuelto: boolean;
  /** 0 a 1: avance del deshielo mientras los dos braseros del altar estan encendidos */
  deshielo: number;
}

export interface SesionAltar {
  /** segundos hasta poder volver a congelar */
  congeladoCd: number;
  /** mientras dura el congelado el medidor se queda quieto a la mitad */
  congeladoRestante: number;
  /** el antidoto para la subida del frio durante 20 s */
  frioPausa: number;
  chillDeFrio: boolean;
  fase: 'ninguna' | 'lucha' | 'descanso' | 'hielo' | 'resuelto';
  espera: number;
  /** ids de los seis braseros del puzle que estan encendidos */
  encendidas: string[];
  /** segundos que le quedan encendido a cada brasero del puzle */
  braseros: Record<string, number>;
  flamaSela: THREE.Group | null;
}

export const estadoAltarInicial = (): EstadoAltar => ({ frio: 0, llama: 0, encendidos: 0, oleada: 0, resuelto: false, deshielo: 0 });
export const sesionAltarVacia = (): SesionAltar => ({
  congeladoCd: 0, congeladoRestante: 0, frioPausa: 0, chillDeFrio: false,
  fase: 'ninguna', espera: 0, encendidas: [], braseros: {}, flamaSela: null,
});

export interface AltarSnapshot { estado: EstadoAltar; sesion: SesionAltar; enemigos?: Array<{ id: string; kind: EnemyKind; x: number; z: number; hp: number }> }

const OLEADAS: Array<Array<{ kind: EnemyKind; x: number; z: number }>> = [
  [
    { kind: 'sabueso_tormenta', x: -8, z: -6 },
    { kind: 'sabueso_tormenta', x: 8, z: -6 },
    { kind: 'sabueso_tormenta', x: 0, z: -9 },
  ],
  [
    { kind: 'sabueso_tormenta', x: -8, z: -5 },
    { kind: 'sabueso_tormenta', x: 8, z: -5 },
    { kind: 'vigia_escarcha', x: 0, z: -9 },
  ],
  [
    { kind: 'guardian', x: -9, z: -7 },
    { kind: 'guardian', x: 9, z: -7 },
    { kind: 'vigia_escarcha', x: 0, z: -9 },
  ],
];

const esEntrada = (p: PiezaMaz): boolean => Boolean(p.parte?.userData.entrada);
/** Los dos braseros nuevos que flanquean el altar */
const esDelAltar = (p: PiezaMaz): boolean => Math.abs(Math.abs(p.x) - 5) < 0.01 && Math.abs(p.z + 15) < 0.01;
const braseros = (m: Mazmorra): PiezaMaz[] => m.piezas.filter((p) => p.tipo === 'i');
const puzle = (m: Mazmorra): PiezaMaz[] => m.piezas.filter((p) => p.tipo === 'i' && !esEntrada(p));
const enAltar = (g: JuramentoGame): boolean => g.currentZone?.id === 'altar_helado' && Boolean(g.currentZone.mazmorra);
const estaResuelto = (g: JuramentoGame): boolean =>
  g.progress.unlockedWeapons.includes('weapon.frost_fang') || g.progress.mazmorras.includes('altar_helado:resuelto');

function quitaFlamaSela(g: JuramentoGame): void {
  const f = g.altarSesion.flamaSela;
  if (!f) return;
  f.parent?.remove(f);
  f.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  g.altarSesion.flamaSela = null;
}

function aseguraFlamaSela(g: JuramentoGame): THREE.Group {
  const s = g.altarSesion;
  if (s.flamaSela) return s.flamaSela;
  const mat = g.textures.scenery.mats.luz;
  const grp = new THREE.Group();
  const geo = new THREE.ConeGeometry(0.16, 0.52, 6);
  geo.translate(0, 0.26, 0);
  const geo2 = new THREE.ConeGeometry(0.09, 0.32, 5);
  geo2.translate(0, 0.16, 0);
  const m1 = new THREE.Mesh(geo, mat), m2 = new THREE.Mesh(geo2, mat);
  m2.position.set(0.06, 0, 0.04);
  m1.castShadow = m2.castShadow = false;
  grp.add(m1, m2);
  grp.position.set(0.32, 1.15, 0.18);
  grp.visible = false;
  g.playerGroup.add(grp);
  s.flamaSela = grp;
  return grp;
}

function actualizaInteractableAltar(g: JuramentoGame): void {
  const inter = g.currentZone?.interactables.find((i) => i.id === 'shrine_frost_fang');
  if (!inter) return;
  inter.label = g.altar.resuelto || g.progress.unlockedWeapons.includes('weapon.frost_fang')
    ? _t('mundo.senderoMolino.altar_helado_colmillo_ya_recogido')
    : _t('mundo.altarHelado.altar_helado');
}

function aplicaDeshielo(g: JuramentoGame): void {
  const a = g.currentZone?.mazmorra?.altar;
  if (!a) return;
  const k = Math.max(0, Math.min(1, g.altar.deshielo));
  // encoge hasta el 45 % y se aclara sin desaparecer del todo antes de romperse
  a.hielo.scale.setScalar(1 - 0.55 * k);
  const mat = a.hielo.material as THREE.MeshStandardMaterial;
  if (mat) mat.opacity = 0.5 * (1 - 0.72 * k);
}

function aplicaVisualResuelto(g: JuramentoGame): void {
  const m = g.currentZone?.mazmorra;
  const a = m?.altar;
  if (!a) return;
  const res = g.altar.resuelto;
  a.hielo.visible = !res;
  if (!res) aplicaDeshielo(g);
  a.trozos.visible = res;
  a.haz.visible = res;
  // al volver, la espada ya la lleva Sela: solo flota en la visita en que se gana
  a.espada.visible = !res;
  a.espada.position.y = a.yEspada;
  a.espada.rotation.y = 0;
  a.reja.visible = !res && g.altar.oleada > 0 && g.altarSesion.fase !== 'hielo';
}

export function capturaAltar(g: JuramentoGame): AltarSnapshot | null {
  if (!enAltar(g) || g.altar.resuelto) return null;
  const enemigos = g.altar.oleada > 0
    ? g.enemies
        .filter((e) => !e.dead && e.id.startsWith(`altar_oleada_${g.altar.oleada}_`))
        .map((e) => ({ id: e.id, kind: e.arch.kind, x: e.x, z: e.z, hp: e.hp }))
    : undefined;
  return {
    estado: { ...g.altar },
    sesion: {
      ...g.altarSesion,
      encendidas: [...g.altarSesion.encendidas],
      braseros: { ...g.altarSesion.braseros },
      flamaSela: g.altarSesion.flamaSela,
    },
    enemigos,
  };
}

/** Deja la sala en su estado inicial: braseros apagados salvo el de la entrada, sin oleada ni frio ni llama */
export function entraAltar(g: JuramentoGame, prev?: AltarSnapshot | null): void {
  if (!enAltar(g)) return;
  const m = g.currentZone!.mazmorra!;
  const res = estaResuelto(g);
  if (prev && !res) {
    g.altar = { ...prev.estado, deshielo: prev.estado.deshielo ?? 0, resuelto: false };
    g.altarSesion = {
      ...prev.sesion,
      encendidas: [...prev.sesion.encendidas],
      braseros: { ...(prev.sesion.braseros ?? {}) },
      flamaSela: prev.sesion.flamaSela,
    };
    if (prev.enemigos?.length) {
      for (const q of prev.enemigos) {
        g.spawnEnemy(q.id, q.kind, q.x, q.z);
        const en = g.enemies.find((e) => e.id === q.id);
        if (en) en.hp = Math.min(en.maxHp, q.hp);
      }
    }
  } else {
    const flama = g.altarSesion.flamaSela;
    if (flama) { flama.parent?.remove(flama); flama.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); }
    g.altar = { frio: 0, llama: 0, encendidos: res ? puzle(m).length : 0, oleada: res ? 3 : 0, resuelto: res, deshielo: res ? 1 : 0 };
    g.altarSesion = sesionAltarVacia();
  }
  if (res) {
    g.altar.resuelto = true;
    g.altar.oleada = 3;
    g.altar.deshielo = 1;
    g.altar.encendidos = puzle(m).length;
    g.altarSesion.encendidas = puzle(m).map((p) => p.id);
    g.altarSesion.fase = 'resuelto';
    if (!g.progress.mazmorras.includes('altar_helado:resuelto')) g.progress.mazmorras.push('altar_helado:resuelto');
  }
  const enc = new Set(g.altar.resuelto ? puzle(m).map((p) => p.id) : g.altarSesion.encendidas);
  for (const p of braseros(m)) {
    p.hecha = esEntrada(p) || enc.has(p.id);
    if (p.parte) p.parte.visible = p.hecha;
  }
  g.altar.encendidos = puzle(m).filter((p) => p.hecha).length;
  g.altarSesion.encendidas = puzle(m).filter((p) => p.hecha).map((p) => p.id);
  if (!g.altar.resuelto) for (const p of puzle(m)) if (p.hecha && !(p.id in g.altarSesion.braseros)) g.altarSesion.braseros[p.id] = DURA_BRASERO;
  if (g.altar.llama > 0 || prev) {
    const f = aseguraFlamaSela(g);
    f.visible = g.altar.llama > 0;
  }
  aplicaVisualResuelto(g);
  actualizaInteractableAltar(g);
}

/** Limpia todo lo pasajero del Altar Helado (al salir de la zona, morir o volver al titulo) */
export function vaciaAltar(g: JuramentoGame): void {
  quitaFlamaSela(g);
  const s = g.altarSesion;
  if (s.chillDeFrio) {
    g.playerStatuses = g.playerStatuses.filter((st) => st.type !== 'chill' && st.type !== 'frozen');
    g.playerStatusParticles?.syncStatuses(g.playerStatuses);
  }
  g.altar.frio = 0;
  g.altar.llama = 0;
  g.altar.encendidos = 0;
  g.altar.oleada = 0;
  g.altar.deshielo = 0;
  g.altar.resuelto = estaResuelto(g);
  g.altarSesion = sesionAltarVacia();
  const m = g.currentZone?.id === 'altar_helado' ? g.currentZone.mazmorra : undefined;
  if (m?.altar) m.altar.reja.visible = false;
}

function quitaEnemigosOleada(g: JuramentoGame): void {
  for (const e of g.enemies) {
    if (!e.id.startsWith('altar_oleada_')) continue;
    e.dead = true;
    e.statusParticles?.dispose();
    g.scene.remove(e.group);
    e.bicho?.rig.dispose();
    disposeObject(e.group);
  }
  g.enemies = g.enemies.filter((e) => !e.id.startsWith('altar_oleada_'));
}

/** La sala vuelve al principio (muerte o reinicio) y la salida queda abierta */
export function reiniciaSalaAltar(g: JuramentoGame, moverEntrada = false, quitar = true): void {
  if (!enAltar(g)) return;
  const m = g.currentZone!.mazmorra!;
  vaciaAltar(g);
  const res = g.altar.resuelto;
  for (const p of braseros(m)) {
    p.hecha = esEntrada(p) || res;
    if (p.parte) p.parte.visible = p.hecha;
  }
  g.altar.encendidos = res ? puzle(m).length : 0;
  g.altarSesion.encendidas = res ? puzle(m).map((p) => p.id) : [];
  stopCongelado(g);
  if (quitar) quitaEnemigosOleada(g);
  if (moverEntrada) {
    g.playerGroup.position.set(0, 0, 17);
    g.camFocusX = 0;
    g.camFocusZ = 17;
  }
  aplicaVisualResuelto(g);
  actualizaInteractableAltar(g);
}

function stopCongelado(g: JuramentoGame): void {
  g.altarSesion.congeladoRestante = 0;
}

export function alMorirAltar(g: JuramentoGame): void {
  if (!enAltar(g)) return;
  reiniciaSalaAltar(g, false, false);
}

export function alReiniciarAltar(g: JuramentoGame, moverEntrada = true): void {
  if (!enAltar(g)) return;
  reiniciaSalaAltar(g, moverEntrada);
}

export function alVolverAlTitulo(g: JuramentoGame): void {
  vaciaAltar(g);
}

function actualizaEncendidos(g: JuramentoGame): void {
  const m = g.currentZone?.mazmorra;
  if (!m) return;
  const lit = puzle(m).filter((p) => p.hecha);
  g.altar.encendidos = lit.length;
  g.altarSesion.encendidas = lit.map((p) => p.id);
}

function cogeLlamaAltar(g: JuramentoGame): void {
  g.altar.llama = DURA_LLAMA;
  const f = aseguraFlamaSela(g);
  f.visible = true;
  g.audio.suena('cristal_enciende', { volume: 0.5, rate: 0.8, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('heal', { volume: 0.5, rate: 0.85 }));
}

function avivaBraseroAltar(g: JuramentoGame, p: PiezaMaz): void {
  if (!p.hecha || esEntrada(p)) return;
  g.altarSesion.braseros[p.id] = DURA_BRASERO;
  if (p.parte) p.parte.children.forEach((c) => c.scale.set(1, 1, 1));
  g.impactVfx.ring(p.x, p.z, 1.8, 0xffb648);
  g.vfxParticles.burst(p.x, 1.35, p.z, 0xffb648, 10, { speed: 1.8, upward: 2.2, gravity: 2, life: 0.55, spread: 0.25 });
  g.audio.suena('cristal_enciende', { volume: 0.55, rate: 1.05, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('heal', { volume: 0.55, rate: 1 }));
}

function enciendeBraseroAltar(g: JuramentoGame, p: PiezaMaz): void {
  if (p.hecha) return;
  p.hecha = true;
  if (p.parte) {
    p.parte.visible = true;
    p.parte.children.forEach((c) => c.scale.set(1, 1, 1));
  }
  if (!esEntrada(p)) g.altarSesion.braseros[p.id] = DURA_BRASERO;
  actualizaEncendidos(g);
  g.impactVfx.ring(p.x, p.z, 2.6, 0xff9a40);
  g.vfxParticles.burst(p.x, 1.3, p.z, 0xffb648, 18, { speed: 2.2, upward: 2.6, gravity: 2, life: 0.7, spread: 0.3 });
  g.vfxParticles.flash(p.x, 1.5, p.z, 0xffb648, 20, 0.22);
  g.audio.suena('cristal_enciende', { volume: 0.72, rate: 1.15, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('heal', { volume: 0.72, rate: 1.1 }));
  const m = g.currentZone?.mazmorra;
  if (m && g.altar.encendidos >= puzle(m).length && g.altar.oleada === 0 && !g.altar.resuelto) iniciaOleadaAltar(g, 1);
}

function apagaBraseroAltar(g: JuramentoGame, p: PiezaMaz): void {
  if (!p.hecha) return;
  p.hecha = false;
  delete g.altarSesion.braseros[p.id];
  if (p.parte) {
    p.parte.visible = false;
    p.parte.children.forEach((c) => c.scale.set(1, 1, 1));
  }
  actualizaEncendidos(g);
  g.vfxParticles.burst(p.x, 1.25, p.z, 0x8a8f9c, 12, { speed: 0.9, upward: 1.4, gravity: -0.4, life: 0.9, spread: 0.2 });
}

export function pierdeLlamaAltar(g: JuramentoGame, aviso = false): void {
  if (!enAltar(g) || g.altar.llama <= 0) return;
  g.altar.llama = 0;
  if (g.altarSesion.flamaSela) g.altarSesion.flamaSela.visible = false;
  if (aviso) g.hud.toast(_t('mundo.altarHelado.llama_se_apaga'), 1.6);
}

export function pierdeLlamaPorGolpe(g: JuramentoGame): void {
  pierdeLlamaAltar(g, true);
}

export function pierdeLlamaPorEsquiva(g: JuramentoGame): void {
  pierdeLlamaAltar(g, true);
}

export function antidotoAltar(g: JuramentoGame): void {
  if (!enAltar(g)) return;
  g.altar.frio = 0;
  g.altarSesion.frioPausa = 20;
  g.altarSesion.chillDeFrio = false;
  g.altarSesion.congeladoRestante = 0;
  if (g.altarSesion.flamaSela) g.altarSesion.flamaSela.visible = g.altar.llama > 0;
}

export function portalCerradoAltar(g: JuramentoGame, portal: ZonePortal): boolean {
  return enAltar(g) && portal.targetZone === 'sendero_molino' && g.altar.oleada > 0 && !g.altar.resuelto && g.altarSesion.fase !== 'hielo';
}

export function premiaAltar(g: JuramentoGame): void {
  const p = g.progress;
  if (!p.unlockedWeapons.includes('weapon.frost_fang')) {
    ordenArma(p, 'weapon.frost_fang');
    p.unlockedWeapons.push('weapon.frost_fang');
    p.score += 300;
    p.journalNotes.push(_t('juego.misiones.colmillo_de_escarcha_obtenido_reliquia'));
    g.audio.suena('cofre', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('heal'));
    g.hud.toast(_t('juego.misiones.obtienes_colmillo_de_escarcha'), 2.6);
    g.hud.enqueueAcquisitionPopup(buildWeaponAcquisitionPayload('weapon.frost_fang'));
  }
  if (!p.mazmorras.includes('altar_helado:resuelto')) p.mazmorras.push('altar_helado:resuelto');
  g.refreshQuestMarkers();
  revisaMisiones(g);
  if (!p.discoveredRecipes.includes(RECETA_ALTAR_HELADO)) descubreReceta(g, RECETA_ALTAR_HELADO);
  actualizaInteractableAltar(g);
  void saveProgress(g.snapshotProgress());
}

function resuelveAltar(g: JuramentoGame): void {
  const a = g.altar, m = g.currentZone?.mazmorra;
  if (!m) return;
  a.resuelto = true;
  a.oleada = 3;
  a.deshielo = 1;
  for (const p of puzle(m)) { p.hecha = true; if (p.parte) p.parte.visible = true; }
  actualizaEncendidos(g);
  g.altarSesion.fase = 'resuelto';
  g.altarSesion.espera = 0;
  aplicaVisualResuelto(g);
  if (m.altar) m.altar.espada.visible = true;
  g.impactVfx.shatter(0, 2.0, -16, 0, 0, 26, 0xc8ecff);
  g.impactVfx.ring(0, -15.4, 4.4, 0x72e0ee);
  g.vfxParticles.burst(0, 2.2, -15.8, 0xbfe9ff, 30, { speed: 2.4, upward: 2.8, gravity: 1.5, life: 1.2, spread: 0.8 });
  g.audio.suena('critico', { volume: 0.9, rate: 0.8, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('crit', { volume: 0.9, rate: 0.8 }));
  g.hud.toast(_t('mundo.altarHelado.oleada_superada'), 3.2);
  premiaAltar(g);
}

function iniciaOleadaAltar(g: JuramentoGame, n: number): void {
  if (g.altar.resuelto) return;
  g.altar.oleada = n;
  g.altarSesion.fase = 'lucha';
  g.altarSesion.espera = 0;
  const m = g.currentZone?.mazmorra;
  if (m) {
    const lit = puzle(m).filter((p) => p.hecha);
    // en la primera oleada nunca se apaga uno de los dos del altar
    const candidatos = n === 1 ? lit.filter((p) => !esDelAltar(p)) : lit;
    if (candidatos.length) apagaBraseroAltar(g, candidatos[(n - 1) % candidatos.length]);
  }
  const wave = OLEADAS[n - 1] ?? [];
  for (let i = 0; i < wave.length; i++) {
    const q = wave[i];
    g.spawnEnemy(`altar_oleada_${n}_${i}`, q.kind, q.x, q.z);
  }
  g.audio.sfx('block', { volume: 0.6, rate: 0.75 });
  g.hud.toast(_t('mundo.altarHelado.oleada_comienza', { p0: n }), 2.2);
}

function actualizaFrio(g: JuramentoGame, m: Mazmorra, dt: number): void {
  const a = g.altar, s = g.altarSesion, pos = g.playerGroup.position;
  if (hasStatus(g.playerStatuses, 'frozen') || s.congeladoRestante > 0) {
    if (s.congeladoRestante > 0) s.congeladoRestante = Math.max(0, s.congeladoRestante - dt);
  } else {
    const cerca = braseros(m).some((p) => p.hecha && Math.hypot(pos.x - p.x, pos.z - p.z) < 3);
    if (cerca) a.frio = Math.max(0, a.frio - dt / 3);
    else if (a.llama > 0 || s.frioPausa > 0) { /* la llama o el antidoto impiden que suba */ }
    else a.frio = Math.min(1, a.frio + dt / 14);
    if (a.frio >= 0.5) {
      const chill = g.playerStatuses.find((st) => st.type === 'chill');
      if (chill) chill.remaining = Math.max(chill.remaining, 0.5);
      else if (!hasStatus(g.playerStatuses, 'frozen')) {
        if (g.aplicaEstadoSela('chill', 5)) s.chillDeFrio = true;
      }
    } else if (a.frio < 0.5 && s.chillDeFrio) {
      g.playerStatuses = g.playerStatuses.filter((st) => st.type !== 'chill');
      g.playerStatusParticles?.syncStatuses(g.playerStatuses);
      s.chillDeFrio = false;
    }
    if (a.frio >= 1) {
      if (s.congeladoCd <= 0) {
        g.playerStatuses = g.playerStatuses.filter((st) => st.type !== 'chill');
        if (g.aplicaEstadoSela('frozen', 1.5)) {
          s.chillDeFrio = true;
          a.frio = 0.5;
          s.congeladoRestante = 1.5;
          s.congeladoCd = 5;
        } else a.frio = 1;
      } else a.frio = 1;
    }
  }
  s.congeladoCd = Math.max(0, s.congeladoCd - dt);
  s.frioPausa = Math.max(0, s.frioPausa - dt);
}

export function updateAltar(this: JuramentoGame, dt: number): void {
  if (!enAltar(this)) return;
  const m = this.currentZone!.mazmorra!;
  const a = this.altar, s = this.altarSesion;
  const t = this.mazSesion.reloj;
  actualizaFrio(this, m, dt);
  if (a.llama > 0) {
    a.llama = Math.max(0, a.llama - dt);
    if (a.llama <= 0) {
      a.llama = 0;
      if (s.flamaSela) s.flamaSela.visible = false;
      this.hud.toast(_t('mundo.altarHelado.llama_se_apaga'), 1.6);
    }
  }
  if (a.llama > 0) {
    const f = aseguraFlamaSela(this);
    f.visible = true;
    f.scale.set(1, 0.86 + 0.22 * Math.sin(t * 18) + 0.1 * Math.sin(t * 27), 1);
    f.rotation.z = Math.sin(t * 9) * 0.1;
  } else if (s.flamaSela) s.flamaSela.visible = false;

  const pos = this.playerGroup.position;
  for (const p of braseros(m)) {
    if (!a.resuelto && !esEntrada(p) && p.hecha) {
      const rest = Math.max(0, (s.braseros[p.id] ?? DURA_BRASERO) - dt);
      if (rest <= 0) apagaBraseroAltar(this, p);
      else s.braseros[p.id] = rest;
    }
    if (!p.hecha) { if (p.parte) p.parte.visible = false; continue; }
    if (!p.parte) continue;
    p.parte.visible = true;
    const restante = a.resuelto || esEntrada(p) ? Infinity : (s.braseros[p.id] ?? DURA_BRASERO);
    const aviso = restante <= AVISO_BRASERO;
    const k = Math.max(0, restante / AVISO_BRASERO);
    p.parte.children.forEach((c, i) => {
      const base = 0.84 + 0.26 * Math.sin(t * (9 + i * 2.3) + i * 2) + 0.12 * Math.sin(t * 23 + i);
      if (aviso) {
        const parpadeo = Math.sin(t * 38 + p.x * 0.9 + p.z * 0.3) > 0 ? 1 : 0.45;
        const encoge = (0.2 + 0.45 * k) * parpadeo;
        const sxz = (0.55 + 0.25 * k) * parpadeo;
        c.scale.set(sxz, base * encoge, sxz);
      } else {
        c.scale.set(1, base, 1);
      }
      c.rotation.z = Math.sin(t * 6 + i) * 0.12;
    });
    if (Math.hypot(p.x - pos.x, p.z - pos.z) < 16 && Math.random() < dt * 4) {
      this.vfxParticles.burst(p.x, 1.85, p.z, 0xffa040, 1, { speed: 0.5, upward: 1.7, gravity: -0.8, life: 0.9, spread: 0.2 });
    }
  }

  if (!a.resuelto) {
    const dos = puzle(m).filter(esDelAltar);
    if (dos.length === 2 && dos.every((p) => p.hecha) && a.deshielo < 1) {
      a.deshielo = Math.min(1, a.deshielo + dt / DESHIELO_S);
    }
    if (a.deshielo > 0 && a.deshielo < 1 && Math.random() < dt * 4) {
      this.vfxParticles.burst((Math.random() - 0.5) * 1.2, 1.7, -16 + (Math.random() - 0.5) * 0.5, 0x9fdcff, 1, { speed: 0.15, upward: -0.5, gravity: 3.5, life: 0.8, spread: 0.3 });
    }
    if (m.altar) aplicaDeshielo(this);
  }

  const alt = m.altar;
  if (alt) {
    alt.reja.visible = !a.resuelto && a.oleada > 0 && s.fase !== 'hielo';
    if (a.resuelto) {
      alt.espada.position.y = alt.yEspada + 0.12 + Math.sin(t * 2.1) * 0.12;
      alt.espada.rotation.y = Math.sin(t * 0.9) * 0.35;
    } else {
      alt.espada.position.y = alt.yEspada;
      alt.espada.rotation.y = 0;
    }
  }

  if (!a.resuelto && a.oleada > 0) {
    if (s.fase === 'lucha') {
      const vivos = this.enemies.some((e) => !e.dead && e.id.startsWith(`altar_oleada_${a.oleada}_`));
      if (!vivos) {
        if (a.oleada >= 3 && a.deshielo < 1) {
          s.fase = 'hielo';
          s.espera = 0;
          this.hud.toast(_t('mundo.altarHelado.hielo_cede'), 3.2);
        } else {
          s.fase = 'descanso';
          s.espera = 0.4;
        }
      }
    } else if (s.fase === 'descanso') {
      s.espera -= dt;
      if (s.espera <= 0) {
        if (a.oleada < 3) iniciaOleadaAltar(this, a.oleada + 1);
        else if (a.deshielo >= 1) resuelveAltar(this);
        else s.fase = 'hielo';
      }
    } else if (s.fase === 'hielo' && a.deshielo >= 1) {
      resuelveAltar(this);
    }
  }
}

export function interactuaAltar(this: JuramentoGame, x: number, z: number): boolean {
  if (!enAltar(this)) return false;
  const m = this.currentZone!.mazmorra!;
  let p: PiezaMaz | undefined, best = ALCANCE;
  for (const q of braseros(m)) {
    const d = Math.hypot(x - q.x, z - q.z);
    if (d <= ALCANCE && (!p || d < best)) { best = d; p = q; }
  }
  if (!p) return false;
  const q = p;
  const di = (rotulo: string, f: () => void): boolean => {
    this.nearestInteractLabel = rotulo;
    this.nearestInteractAction = f;
    return true;
  };
  if (!q.hecha) {
    if (this.altar.llama > 0) {
      return di(_t('mazmorra.encender_el', { p0: _t('mundo.altarHelado.brasero') }), () => enciendeBraseroAltar(this, q));
    }
    return di(_t('mundo.altarHelado.brasero_apagado'), () => {
      this.audio.uiSfx('cancel', 1.0, 'puerta_cerrada');
      this.hud.toast(_t('mundo.altarHelado.falta_llama'), 2.2);
    });
  }
  if (this.altar.llama > 0 && !esEntrada(q) && (this.altarSesion.braseros[q.id] ?? DURA_BRASERO) < AVIVAR_BAJO) {
    return di(_t('mundo.altarHelado.avivar_brasero'), () => avivaBraseroAltar(this, q));
  }
  return di(_t('mundo.altarHelado.coger_llama'), () => cogeLlamaAltar(this));
}

const MARCA_PISTA_ALTAR = 'altar_helado_pista_vista';

export function interactuaReliquiaAltar(g: JuramentoGame): void {
  if (g.altar.resuelto || g.progress.unlockedWeapons.includes('weapon.frost_fang')) {
    g.audio.uiSfx('cancel', 1.0, 'puerta_cerrada');
    g.hud.toast(_t('juego.misiones.ya_llevas_colmillo_de_escarcha'), 1.8);
    return;
  }
  g.audio.uiSfx('cancel', 1.0, 'puerta_cerrada');
  g.hud.toast(_t('mundo.altarHelado.falta_hielo'), 2.8);
  const marcas = (g.progress.marcas ??= []);
  const enOleada = g.altar.oleada > 0 || (g.altarSesion.fase !== 'ninguna' && g.altarSesion.fase !== 'resuelto');
  const rivales = g.enemies.some((e) => !e.dead && e.id.startsWith('altar_oleada_'));
  const braserosActivos = g.altar.encendidos > 0 || g.altar.llama > 0;
  if (!enOleada && !rivales && !braserosActivos && !marcas.includes(MARCA_PISTA_ALTAR)) {
    marcas.push(MARCA_PISTA_ALTAR);
    g.openDialogue('altar_helado_pista', undefined, 'shrine_frost_fang');
  }
}

export function golpeaAltar(g: JuramentoGame, v: { mesh: THREE.Object3D; radius: number; element: string; hitIds: Set<string> }): boolean {
  if (!enAltar(g)) return false;
  if (v.element !== 'fire') return false;
  const m = g.currentZone!.mazmorra!;
  const x = v.mesh.position.x, z = v.mesh.position.z;
  for (const p of m.piezas) {
    if (p.tipo !== 'i' || p.hecha) continue;
    if (Math.hypot(x - p.x, z - p.z) > Math.max(1.0, v.radius * 0.9)) continue;
    if (v.hitIds.has(p.id)) continue;
    v.hitIds.add(p.id);
    enciendeBraseroAltar(g, p);
    return true;
  }
  return false;
}

