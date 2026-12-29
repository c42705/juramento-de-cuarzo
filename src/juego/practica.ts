import { t as _t } from '../i18n/index';
import * as THREE from 'three';
import { LADO } from '../data/mazmorras';
import { CARGA_MAX } from '../systems/equipos';
import type { LiveEnemy } from '../systems/combat';
import { saveProgress } from '../systems/storage';
import { abreTutorial, aparatoActual, botonEspecial, botonesArma, botonesHabilidad, tutorialAbierto } from '../ui/tutorial';
import { Deco, disposeObject } from '../world/scenery';
import { casilla } from '../world/zonas/plano';
import type { JuramentoGame } from '../main';
import { empujarDeColisionadores } from './comun';
import { rivalCerca } from './misiones';

/**
 * Tutorial de armas: al tener la segunda, en cuanto hay calma se abre la ventana con el video y despues una practica con un muneco.
 * Mientras dura, los demas rivales se apartan, nada hace dano a Sela y no se sale de la zona. Acaba al cumplir los tres pasos.
 */
export interface Practica {
  /** 0 cambiar de arma, 1 lanzar una habilidad, 2 cambiar y lanzar otra seguida, 3 lanzar el especial, 4 superada */
  paso: number;
  muneco: LiveEnemy;
  cuerpo: THREE.Group;
  apartados: LiveEnemy[];
  ocultos: LiveEnemy[];
  panel: HTMLElement;
  reloj: number;
  /** ultima habilidad: cuando y con que arma */
  lanzo: number;
  arma: string;
  golpe: number;
  aparato: string;
  fin: number;
}

/** Segundos para que la segunda habilidad cuente como seguida */
const VENTANA_CADENA = 6;
const VIDA = 1e9;

/** Llamar en cada paso de juego. Vigila la calma y lleva la practica. */
export function llevaPractica(g: JuramentoGame, dt: number): void {
  if (g.practica) { sigue(g, g.practica, dt); return; }
  if (g.progress.tutorialArmas || g.progress.equipos.length < 2 || (window as { SIN_TUTORIAL?: boolean }).SIN_TUTORIAL || tutorialAbierto()) return;
  const calma = !g.hasActiveBoss() && !g.getActiveSubjefe() && !rivalCerca(g, 9) && !g.liveBossDrops.length && !g.liveCoinPickups.length && g.caidaMuerte <= 0;
  g.calmaTutorial = calma ? g.calmaTutorial + dt : 0;
  if (g.calmaTutorial > 1.2) empiezaTutorial(g);
}

/** Abre la ventana y, al cerrarla, la practica. Tambien se llama desde Sistema para repetirlo. */
export function empiezaTutorial(g: JuramentoGame): void {
  if (tutorialAbierto() || g.practica || g.progress.equipos.length < 2) return;
  g.calmaTutorial = 0;
  g.keys.clear();
  g.attackHeld = false;
  void abreTutorial().then(() => { if (g.screen === 'playing' && !g.practica) monta(g); });
}

function sitio(g: JuramentoGame): [number, number] {
  const p = g.playerGroup.position, m = g.currentZone?.mazmorra;
  for (const r of [2.6, 2.1, 3.2]) for (const a of [0, Math.PI, 0.6, Math.PI - 0.6, -0.6, Math.PI + 0.6, -Math.PI / 2, Math.PI / 2]) {
    const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, [fx, fz] = empujarDeColisionadores(g.currentZone, x, z, 0.8, 1.2);
    if (Math.hypot(fx - x, fz - z) > 0.05) continue;
    if (m && [0.35, 0.7, 1, 1.2].some((k) => m.solido[casilla(p.z + (z - p.z) * k) * LADO + casilla(p.x + (x - p.x) * k)])) continue;
    return [x, z];
  }
  return [p.x + 1.6, p.z];
}

function monta(g: JuramentoGame): void {
  const apartados = g.enemies, ocultos = apartados.filter((e) => e.group.visible), [x, z] = sitio(g);
  for (const e of ocultos) e.group.visible = false;
  g.enemies = [];
  g.spawnEnemy('muneco_practica', 'errante', x, z);
  const muneco = g.enemies[0];
  muneco.pasiva = true;
  muneco.arch = { ...muneco.arch, get name() { return _t('juego.practica.muneco_de_practica'); } };
  muneco.hp = muneco.maxHp = VIDA;
  muneco.spriteMesh.visible = false;
  if (muneco.silhouetteMesh) muneco.silhouetteMesh.visible = false;
  // muneco de madera hecho con las mismas piezas que los cofres; provisional hasta que se elija su dibujo
  const raiz = new THREE.Group(), deco = new Deco(g.textures!.scenery, raiz);
  const cuerpo = deco.pieza(0, 0, (d) => {
    d.bloque('madera', 0.95, 0.12, 0.2, 0, 0.06, 0);
    d.bloque('madera', 0.2, 0.12, 0.95, 0, 0.06, 0);
    d.bloque('madera', 0.16, 0.7, 0.16, 0, 0.4, 0);
    d.bloque('madera', 0.56, 0.72, 0.36, 0, 1.0, 0);
    for (const y of [0.82, 1.18]) d.bloque('hierro', 0.6, 0.06, 0.4, 0, y, 0);
    d.bloque('madera', 1.5, 0.13, 0.13, 0, 1.24, 0, 0.05);
    d.bloque('madera', 0.36, 0.36, 0.32, 0, 1.6, 0, 0, 0.12);
  });
  muneco.group.add(raiz);
  const panel = document.createElement('div');
  panel.id = 'practica';
  (document.querySelector('#ui-root') ?? document.body).append(panel);
  g.practica = { paso: 0, muneco, cuerpo, apartados, ocultos, panel, reloj: 0, lanzo: -99, arma: '', golpe: 0, aparato: '', fin: 0 };
  g.vfxParticles.burst(x, 0.6, z, 0xc9b48a, 18, { speed: 2.2, upward: 1.6, life: 0.5 });
  pinta(g.practica);
}

function pinta(p: Practica): void {
  p.aparato = aparatoActual();
  const pasos: Array<[string, string]> = [
    [_t('juego.practica.cambia_de_arma'), botonesArma()],
    [_t('juego.practica.lanza_una_habilidad'), botonesHabilidad(true)],
    [_t('juego.practica.cambia_y_lanza_otra_seguida'), botonesArma()],
    [_t('juego.practica.lanza_el_especial'), botonEspecial()],
  ];
  p.panel.innerHTML = `<h3>${p.paso > 3 ? _t('juego.practica.practica_superada') : _t('juego.practica.practica')}</h3>` + pasos.map(([t, b], i) => `<div class="${i < p.paso ? 'ok' : i === p.paso ? 'ya' : ''}"><i></i>${t}<span class="t">${b}</span></div>`).join('');
}

function sigue(g: JuramentoGame, p: Practica, dt: number): void {
  p.reloj += dt;
  // carga de sobra: aqui se aprende el gesto, no a administrarla
  for (const e of g.progress.equipos) e.atb = Math.min(CARGA_MAX, e.atb + dt * 2.5);
  g.progress.atb = Math.min(g.maxAtb, g.progress.atb + dt * 2.5);
  if (p.paso === 3) {
    // aqui se aprende el especial, no a ahorrar carga: el ATB y el anillo del escudo estan listos para ese paso
    g.progress.atb = g.maxAtb;
    for (const e of g.progress.equipos) e.atb = CARGA_MAX;
    g.shieldCooldownTimer = 0;
  }
  if (p.muneco.hp < VIDA) { p.muneco.hp = VIDA; p.golpe = 0.35; }
  p.muneco.statuses = [];
  p.golpe = Math.max(0, p.golpe - dt);
  p.cuerpo.rotation.z = Math.sin(p.golpe * 34) * p.golpe * 0.5;
  if (aparatoActual() !== p.aparato) pinta(p);
  if (p.paso > 3 && (p.fin += dt) > 1.6) {
    g.progress.tutorialArmas = true;
    g.vfxParticles.burst(p.muneco.x, 1, p.muneco.z, 0xc9b48a, 26, { speed: 2.6, upward: 2.2, life: 0.7 });
    desmonta(g);
    void saveProgress(g.snapshotProgress());
  }
}

/** Devuelve los rivales a su sitio y quita muneco y panel. Cambiar de zona a media practica pasa por aqui sin darla por hecha. */
export function desmonta(g: JuramentoGame): void {
  const p = g.practica;
  if (!p) return;
  g.practica = null;
  p.panel.remove();
  p.muneco.statusParticles?.dispose();
  p.muneco.rig?.dispose();
  p.muneco.bicho?.rig.dispose();
  g.scene.remove(p.muneco.group);
  disposeObject(p.muneco.group);
  for (const e of p.ocultos) e.group.visible = true;
  g.enemies = p.apartados;
}

export function alCambiarArma(g: JuramentoGame): void {
  const p = g.practica;
  if (p?.paso === 0) avanza(g, p);
}

export function alLanzar(g: JuramentoGame): void {
  const p = g.practica;
  if (!p) return;
  const arma = g.progress.equippedWeapon, seguida = p.arma !== '' && p.arma !== arma && p.reloj - p.lanzo < VENTANA_CADENA;
  p.lanzo = p.reloj;
  p.arma = arma;
  if (p.paso === 1 || (p.paso === 2 && seguida)) avanza(g, p);
}

export function alLanzarEspecial(g: JuramentoGame): void {
  const p = g.practica;
  if (p?.paso === 3) avanza(g, p);
}

function avanza(g: JuramentoGame, p: Practica): void {
  p.paso++;
  if (p.paso === 3) {
    g.progress.atb = g.maxAtb;
    for (const e of g.progress.equipos) e.atb = CARGA_MAX;
    g.shieldCooldownTimer = 0;
  }
  g.audio.uiSfx('confirm');
  pinta(p);
}
