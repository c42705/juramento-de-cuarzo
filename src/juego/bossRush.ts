import { t as _t } from '../i18n/index';
import { EQUIPMENT } from '../data/items';
import { SUBJEFES } from '../data/subjefes';
import type { JuramentoGame } from '../main';
import { playerEconomy } from '../systems/economy';
import { vidaMaxima } from '../systems/progression';
import { multVidaAscenso } from './ascenso';
import { cargaHeroina, cargaMarca, guardaHeroina, guardaMarca, pausaGuardado } from '../systems/storage';
import type { PersistentProgress, ZoneId } from '../types';
import type { LiveEnemy } from '../systems/combat';
import { disposeObject } from '../world/scenery';
import { musicaDeZona } from './escena';
import { alVolverAlTitulo } from './altarHelado';
import { muestraLogoDerrota } from '../ui/hud/logos';

/**
 * Boss Rush: los seis jefes seguidos, de menor a mayor nivel. Se abre al ver un final.
 * Pelea una copia de Sela: mientras dura no se guarda nada, y al salir vuelve la partida tal como estaba.
 */
interface Paso { kind: string; nombre: string; zona: ZoneId; x: number; z: number }
const sala = (id: string): Paso => { const s = SUBJEFES.find((q) => q.id === id)!; return { kind: id, nombre: s.nombre, zona: s.zona, x: 0, z: 7 }; };
export const RUTA: Paso[] = [
  sala('garza_blanca'), sala('mastin_brasas'), sala('confesor_pendulo'),
  { kind: 'centinela', get nombre() { return _t('boss_rush.centinela_de_cuarzo'); }, zona: 'vega_cuarzo', x: 0, z: 5.2 },
  sala('viejo_ambar'),
  { kind: 'maren', get nombre() { return _t('boss_rush.maren_nodriza_de_la_sima'); }, zona: 'sima_cuarzo', x: 4, z: 3 },
  sala('perforador_geoda'), sala('juez_campana'),
  { kind: 'rey_ciego', get nombre() { return _t('boss_rush.el_rey_ciego'); }, zona: 'alto_sello', x: 0, z: 7 },
];
/** Respiro tras cada victoria: los custodios tardan mas en deshacerse */
const RESPIRO = { subjefe: 4.5, custodio: 7.5 };

export interface Rush {
  i: number;
  /** segundos de pelea en total y de cada jefe; los respiros no cuentan */
  t: number;
  tiempos: number[];
  /** segundos hasta el siguiente jefe; 0 mientras se pelea */
  respiro: number;
  /** la partida de verdad, intacta */
  partida: PersistentProgress;
  /** bolsa con la que empezo cada combate: lo gastado no vuelve hasta salir del modo */
  bolsas: PersistentProgress['inventory'][];
  hayPartida: boolean;
}

export const reloj = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Al ver un final se guarda aparte a la Sela que llego a el: el modo sigue abierto aunque se empiece otra partida */
export function abreRush(g: JuramentoGame): void {
  g.hud.rushAbierto = true;
  void guardaHeroina(g.snapshotProgress());
}

export async function compruebaRush(g: JuramentoGame): Promise<void> {
  if (g.progress.endingReached) abreRush(g);
  else g.hud.rushAbierto = Boolean(await cargaHeroina());
}

export async function empiezaRush(g: JuramentoGame, hayPartida: boolean): Promise<void> {
  if (g.rush || g.startingGame) return;
  g.startingGame = true;
  try {
    const sela = g.progress.endingReached ? structuredClone(g.progress) : await cargaHeroina();
    if (!sela) return;
    g.audio.unlock();
    void g.audio.init().then(() => g.audio.uiSfx('confirm'));
    pausaGuardado(true);
    sela.tutorialArmas = true;
    sela.centinelaEnfurecido = false;
    sela.barreraVegaAbierta = true;
    sela.pendingBossDrops = [];
    g.rush = { i: 0, t: 0, tiempos: [], respiro: 0, partida: g.progress, bolsas: [{ ...sela.inventory }], hayPartida };
    g.hud.enRush = true;
    g.hud.showTitle(false);
    entra(g, sela);
  } finally {
    g.startingGame = false;
  }
}

/** Entra en la sala del jefe que toca, con la vida y las barras llenas */
function entra(g: JuramentoGame, sela = g.progress): void {
  const r = g.rush!, paso = RUTA[r.i], p = structuredClone(sela); // lo que se haya cambiado de equipo se conserva
  for (const s of SUBJEFES) p.subjefesVencidos[s.fragmento] = s.id !== paso.kind;
  p.bossesDefeated = { centinela: paso.kind !== 'centinela', maren: paso.kind !== 'maren', rey_ciego: paso.kind !== 'rey_ciego' };
  p.maxHp = vidaMaxima(p.level, EQUIPMENT[p.equippedArmor]?.hpBonus ?? 0, EQUIPMENT[p.equippedAccessory]?.hpBonus ?? 0, multVidaAscenso(p.equippedAccessory));
  p.hp = p.maxHp;
  p.atb = g.maxAtb;
  p.inventory = { ...r.bolsas[r.i] };
  for (const e of p.equipos) e.atb = g.maxAtb;
  g.progress = p;
  playerEconomy.syncFromProgress(p);
  g.applyEquippedArmorSprite();
  g.resetCombatState(true);
  g.caidaMuerte = 0;
  g.derrotaPedida = false;
  g.rig.cancel();
  g.rig.update(0, 0, false);
  r.respiro = 0;
  r.tiempos.length = r.i;
  r.t = r.tiempos.reduce((a, b) => a + b, 0);
  g.screen = 'playing';
  g.loadZone(paso.zona, paso.x, paso.z);
  // solo el jefe: ni guardias, ni bichos de la zona
  for (const e of g.enemies) if (e.arch.kind !== paso.kind) { e.statusParticles?.dispose(); e.rig?.dispose(); e.bicho?.rig.dispose(); g.scene.remove(e.group); disposeObject(e.group); }
  g.enemies = g.enemies.filter((e) => e.arch.kind === paso.kind);
  for (const e of g.enemies) e.arch = { ...e.arch, aggroRange: 40 }; // aqui nadie espera a que se acerquen
  g.updateTouchControls();
  g.audio.playBossPhaseBgm(1);
  g.hud.toast(_t('boss_rush.combate_de', { p0: r.i + 1, p1: RUTA.length, p2: paso.nombre }), 3.2);
}

export function llevaRush(g: JuramentoGame, dt: number): void {
  const r = g.rush;
  if (!r) return;
  g.hud.rotuloRush = rotuloRush(r);
  if (r.respiro <= 0) { r.t += dt; return; }
  r.respiro -= dt;
  if (r.respiro > 0) return;
  r.bolsas[++r.i] = { ...g.progress.inventory };
  if (r.i < RUTA.length) entra(g);
  else void acaba(g);
}

/** Aqui no hay botin, experiencia ni misiones: solo el siguiente combate */
export function caeEnRush(g: JuramentoGame, e: LiveEnemy): void {
  const r = g.rush!;
  if (e.arch.kind !== RUTA[r.i].kind || r.respiro > 0) return;
  muestraLogoDerrota();
  if (e.arch.isBoss) g.audio.playCustodianVoice(e.arch.kind as 'centinela' | 'maren' | 'rey_ciego', 'death', e.phase);
  g.audio.playBgm(musicaDeZona(RUTA[r.i].zona), 1600);
  r.tiempos.push(r.t - r.tiempos.reduce((a, b) => a + b, 0));
  r.respiro = e.arch.isBoss ? RESPIRO.custodio : RESPIRO.subjefe;
  // los que hubiera llamado se van con el
  for (const o of g.enemies) if (o !== e && !o.dead) { o.dead = true; if (o.bicho) g.mataBicho(o, 1); }
  g.hud.toast(`${RUTA[r.i].nombre} · ${reloj(r.tiempos[r.i])}`, 3);
}

export const rotuloRush = (r: Rush): string => _t('boss_rush.boss_rush_de', { p0: Math.min(r.i + 1, RUTA.length), p1: RUTA.length, p2: reloj(r.t) });

const tabla = (r: Rush): string => `<div class="rush-tiempos">${RUTA.map((p, i) => `<div${r.tiempos[i] === undefined ? ' class="falta"' : ''}><span>${p.nombre}</span><b>${r.tiempos[i] === undefined ? '—' : reloj(r.tiempos[i])}</b></div>`).join('')}</div>`;

export function caidaRush(g: JuramentoGame): void {
  const r = g.rush!;
  g.hud.showOpciones(_t('boss_rush.caiste_ante', { p0: RUTA[r.i].nombre }), tabla(r), [
    { get titulo() { return _t('boss_rush.reintentar_este_combate'); }, get nota() { return _t('boss_rush.conservas_los_tiempos_y_los'); }, hace: () => entra(g) },
    { get titulo() { return _t('boss_rush.volver_al_menu_principal'); }, get nota() { return _t('boss_rush.tu_partida_sigue_como_la'); }, hace: () => sale(g) },
  ]);
}

async function acaba(g: JuramentoGame): Promise<void> {
  const r = g.rush!;
  g.screen = 'gameover';
  g.updateTouchControls();
  g.audio.playBgm('title', 1400);
  const antes = await cargaMarca();
  const mejor = antes === null || r.t < antes;
  if (mejor) await guardaMarca(r.t);
  if (g.rush !== r) return;
  g.hud.showOpciones(_t('boss_rush.los_seis_han_caido'), _t('boss_rush.p_class_rush_total_total', { p0: tabla(r), p1: reloj(r.t), p2: mejor ? _t('boss_rush.tu_mejor_tiempo') : _t('boss_rush.tu_mejor_tiempo_es', { p0: reloj(antes!) }) }), [
    { get titulo() { return _t('boss_rush.volver_al_menu_principal'); }, get nota() { return _t('boss_rush.tu_partida_sigue_como_la'); }, hace: () => sale(g) },
    { get titulo() { return _t('boss_rush.empezar_de_nuevo'); }, get nota() { return _t('boss_rush.desde_el_primer_combate'); }, hace: () => { r.i = 0; r.tiempos = []; entra(g); } },
  ]);
}

/** Devuelve la partida de verdad y vuelve al titulo */
export function sale(g: JuramentoGame): void {
  const r = g.rush;
  if (!r) return;
  g.rush = null;
  g.hud.enRush = false;
  g.resetCombatState(true);
  g.rig.cancel();
  g.rig.update(0, 0, false);
  g.progress = r.partida;
  playerEconomy.syncFromProgress(g.progress);
  g.applyEquippedArmorSprite();
  alVolverAlTitulo(g);
  g.screen = 'title';
  g.loadZone(g.progress.zone, g.progress.playerX, g.progress.playerZ);
  pausaGuardado(false);
  g.updateTouchControls();
  g.audio.ambiente(null);
  g.audio.playBgm('title', 1200);
  g.hud.setReady(r.hayPartida);
  g.hud.showTitle(true);
}
