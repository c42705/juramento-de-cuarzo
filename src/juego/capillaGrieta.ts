import { t as _t } from '../i18n/index';
import { saveProgress } from '../systems/storage';
import type { PersistentProgress } from '../types';
import { GRIETA_CAPILLA_X, GRIETA_CAPILLA_Z } from '../world/zonas/senderoMolino';
import type { ActiveVfx } from './comun';
import { refrescaPersonajes, revisaMisiones } from './historia';
import { rivalCerca } from './misiones';
import type { JuramentoGame } from '../main';

export const GRIETA_HP_MAX = 3000;
export const GRIETA_MARCA = 'capilla_grieta';
export const CAPILLA_ABIERTA_MARCA = 'capilla_abierta';
export const PEAJE_PLAZOS_MARCA = 'peaje_plazos';
export const GRIETA_DIALOGO_EXAMINAR = 'capilla_grieta_examinar';
const COLOR_POLVO = 0xb7a78f;
const COLOR_ESCARCHA = 0x6ee8ff;

export interface GrietaSesion {
  hp: number;
  maxHp: number;
  aceptada: boolean;
  espera: number;
  etapa: number;
}

export const grietaSesionVacia = (): GrietaSesion => ({
  hp: GRIETA_HP_MAX,
  maxHp: GRIETA_HP_MAX,
  aceptada: false,
  espera: 0,
  etapa: 0,
});

export const grietaRota = (p: PersistentProgress): boolean =>
  (p.marcas ?? []).includes(GRIETA_MARCA);

export const peajeYaResuelto = (p: PersistentProgress): boolean =>
  p.millToll === 'paid' || p.millToll === 'refused' || (p.marcas ?? []).includes(PEAJE_PLAZOS_MARCA);

let barraEl: HTMLElement | null = null;
let barraFillEl: HTMLElement | null = null;
let barraTextoEl: HTMLElement | null = null;
let relojPulso = 0;

function aseguraBarraDom(): boolean {
  if (typeof document === 'undefined') return false;
  if (barraEl && barraEl.isConnected && barraFillEl && barraTextoEl) return true;
  if (!document.getElementById('grieta-css')) {
    const st = document.createElement('style');
    st.id = 'grieta-css';
    st.textContent = `
      #grieta-barra {
        position: fixed;
        z-index: 16;
        width: 126px;
        transform: translate(-50%, -100%);
        pointer-events: none;
        padding: 3px 5px 4px;
        background: rgba(11, 13, 20, 0.86);
        border: 1px solid rgba(110, 232, 255, 0.52);
        border-radius: 3px;
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.65);
        font-family: var(--font-display, 'Spectral', Georgia, serif);
      }
      #grieta-barra[hidden] { display: none !important; }
      #grieta-barra .gb-texto {
        font-size: 11px;
        line-height: 1.15;
        text-align: center;
        color: #dff6ff;
        font-variant-numeric: tabular-nums;
        margin-bottom: 2px;
        white-space: nowrap;
      }
      #grieta-barra .gb-pista {
        width: 100%;
        height: 5px;
        background: rgba(255, 255, 255, 0.14);
        border-radius: 2px;
        overflow: hidden;
      }
      #grieta-barra .gb-fill {
        height: 100%;
        width: 100%;
        background: linear-gradient(90deg, #48b8dc, #9ef4ff);
        transition: width 0.08s linear;
      }
      @container stage (max-height: 260px) {
        #grieta-barra { width: 96px; padding: 2px 4px; }
        #grieta-barra .gb-texto { font-size: 10px; }
      }
    `;
    document.head.appendChild(st);
  }
  const hud = document.getElementById('hud') ?? document.body;
  const el = document.createElement('div');
  el.id = 'grieta-barra';
  el.hidden = true;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="gb-texto"></div><div class="gb-pista"><div class="gb-fill"></div></div>`;
  hud.appendChild(el);
  barraEl = el;
  barraTextoEl = el.querySelector('.gb-texto');
  barraFillEl = el.querySelector('.gb-fill');
  return Boolean(barraEl && barraTextoEl && barraFillEl);
}

export function ocultaBarraGrieta(): void {
  if (barraEl && !barraEl.hidden) barraEl.hidden = true;
}

export function reiniciaGrieta(g: JuramentoGame): void {
  g.grietaSesion = grietaSesionVacia();
  ocultaBarraGrieta();
}

export function aceptaGrieta(g: JuramentoGame): void {
  if (grietaRota(g.progress) || peajeYaResuelto(g.progress)) return;
  g.grietaSesion.aceptada = true;
  g.hud.toast(_t('grieta.aceptada_aviso'), 2.4);
  actualizaBarraGrieta(g);
}

function aplicaEtapaVisual(g: JuramentoGame): void {
  const vis = g.currentZone?.grieta;
  if (!vis) return;
  const s = g.grietaSesion;
  const frac = Math.max(0, Math.min(1, s.hp / s.maxHp));
  const etapa = frac <= 0 ? 4 : frac <= 0.25 ? 3 : frac <= 0.5 ? 2 : frac <= 0.75 ? 1 : 0;
  s.etapa = etapa;
  // Conforme avanza el daño caen piezas superiores, se encoge algo el bloque y crecen las grietas heladas
  if (vis.etapas[0]) vis.etapas[0].visible = etapa < 1;
  if (vis.etapas[1]) vis.etapas[1].visible = etapa < 2;
  vis.grupo.scale.y = etapa >= 3 ? 0.76 : etapa === 2 ? 0.86 : etapa === 1 ? 0.94 : 1;
  for (let i = 0; i < vis.grietas.length; i++) vis.grietas[i].visible = i === 0 || etapa >= i;
  vis.brillo.opacity = Math.min(0.45, 0.24 + (1 - frac) * 0.2);
}

function rompeGrieta(g: JuramentoGame): void {
  const vis = g.currentZone?.grieta;
  const p = g.progress;
  const marcas = (p.marcas ??= []);
  if (!marcas.includes(GRIETA_MARCA)) marcas.push(GRIETA_MARCA);
  if (!marcas.includes(CAPILLA_ABIERTA_MARCA)) marcas.push(CAPILLA_ABIERTA_MARCA);
  // El peaje sigue sin resolver (si nunca se salda, Final III). Pagar después sigue siendo posible.
  const nota = _t('grieta.nota_rota');
  if (!p.journalNotes.includes(nota)) p.journalNotes.push(nota);

  g.grietaSesion.hp = 0;
  g.grietaSesion.etapa = 4;
  ocultaBarraGrieta();

  if (g.currentZone) {
    g.currentZone.colliders = g.currentZone.colliders.filter((c) => c.id !== 'grieta_capilla');
    g.currentZone.interactables = g.currentZone.interactables.filter((i) => i.id !== 'capilla_grieta');
    if (!g.currentZone.portals.some((po) => po.targetZone === 'capilla_escarcha' && Math.hypot(po.x - GRIETA_CAPILLA_X, po.z - (GRIETA_CAPILLA_Z - 0.35)) < 1.5)) {
      g.currentZone.portals.push({
        x: GRIETA_CAPILLA_X,
        z: GRIETA_CAPILLA_Z - 0.35,
        radius: 2.1,
        targetZone: 'capilla_escarcha',
        targetX: 0,
        targetZ: -16.2,
        label: _t('mundo.senderoMolino.entrar_boquete_capilla'),
      });
    }
  }
  if (vis) {
    vis.grupo.visible = false;
    vis.portalVisual.visible = true;
    vis.brillo.opacity = 0.34;
  }

  const lado = GRIETA_CAPILLA_X >= g.playerGroup.position.x ? 1 : -1;
  g.impactVfx.dust(GRIETA_CAPILLA_X, GRIETA_CAPILLA_Z, lado, 7);
  g.impactVfx.dust(GRIETA_CAPILLA_X, GRIETA_CAPILLA_Z, -lado, 5);
  g.impactVfx.shatter(GRIETA_CAPILLA_X, 0.75, GRIETA_CAPILLA_Z, lado, 0, 16, COLOR_POLVO);
  g.impactVfx.shatter(GRIETA_CAPILLA_X, 0.95, GRIETA_CAPILLA_Z, lado, 0, 10, COLOR_ESCARCHA);
  g.audio.suena('bloque_roto', { volume: 0.9, rate: 1, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('crit', { volume: 0.9 }));
  g.shakeTimer = Math.max(g.shakeTimer, 0.28);
  g.hud.toast(_t('grieta.aviso_rota'), 3.4, true);

  revisaMisiones(g);
  refrescaPersonajes(g);
  void saveProgress(g.snapshotProgress());
}

/** Comprueba si un ataque de Sela toca la grieta lateral de la Capilla. */
export function golpeaGrieta(g: JuramentoGame, v: ActiveVfx): boolean {
  const vis = g.currentZone?.grieta;
  if (!vis || g.currentZone?.id !== 'sendero_molino' || grietaRota(g.progress)) return false;
  if (v.fromEnemy || v.damage <= 0 || v.hitIds.has('capilla_grieta')) return false;

  const x = v.mesh.position.x;
  const z = v.mesh.position.z;
  const d = Math.hypot(
    Math.max(0, Math.abs(x - vis.x) - 1.05),
    Math.max(0, Math.abs(z - vis.z) - 0.75)
  );
  if (d > v.radius * 0.8) return false;
  v.hitIds.add('capilla_grieta');

  const s = g.grietaSesion;
  if (peajeYaResuelto(g.progress)) {
    s.aceptada = false;
    ocultaBarraGrieta();
    return false;
  }
  const lado = vis.x >= g.playerGroup.position.x ? 1 : -1;

  // Sin haber aceptado: nunca recibe daño.
  // Tampoco abre diálogo por especiales, hechizos ni en plena pelea con enemigos cercanos.
  if (!s.aceptada) {
    if (rivalCerca(g, 7.5)) return false;
    if (!v.esBasico) return false;
    s.espera = 0.2;
    g.impactVfx.dust(vis.x, vis.z - 0.65, lado, 3);
    g.audio.suena('bloque_roto', { volume: 0.52, rate: 1.08, jitter: 0.05, minGapMs: 60 }, () => g.audio.sfx('block', { volume: 0.52 }));
    g.openDialogue(GRIETA_DIALOGO_EXAMINAR, undefined, 'capilla_grieta');
    return true;
  }

  // Aceptada: recibe daño real hasta llegar a 0
  const dmg = Math.max(1, Math.round(v.damage));
  s.hp = Math.max(0, s.hp - dmg);
  s.espera = 0.24;
  g.spawnWorldFloatingText(vis.x, 1.9, vis.z - 0.35, String(dmg), 'normal');
  aplicaEtapaVisual(g);

  if (s.hp <= 0) {
    rompeGrieta(g);
  } else {
    g.impactVfx.shatter(vis.x, 0.85, vis.z - 0.5, lado, 0, 7, COLOR_ESCARCHA);
    g.impactVfx.dust(vis.x, vis.z - 0.7, lado, 3);
    g.audio.suena('bloque_roto', { volume: 0.7, rate: 1, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('block', { volume: 0.7 }));
    actualizaBarraGrieta(g);
  }
  return true;
}

function rectVisibleEnEscenario(el: HTMLElement | null, vr: DOMRect): { l: number; t: number; r: number; b: number } | null {
  if (!el || !el.isConnected || el.hidden) return null;
  const cs = getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return null;
  const r = el.getBoundingClientRect();
  if (r.width <= 1 || r.height <= 1) return null;
  return { l: r.left - vr.left, t: r.top - vr.top, r: r.right - vr.left, b: r.bottom - vr.top };
}

function actualizaBarraGrieta(g: JuramentoGame): void {
  const vis = g.currentZone?.grieta;
  const s = g.grietaSesion;
  const mostrar =
    g.screen === 'playing' &&
    g.currentZone?.id === 'sendero_molino' &&
    Boolean(vis) &&
    !grietaRota(g.progress) &&
    s.aceptada &&
    s.hp > 0;
  if (!mostrar) {
    ocultaBarraGrieta();
    return;
  }
  const pt = g.projectToScreen(vis!.x, 2.55, vis!.z);
  if (!pt || !aseguraBarraDom() || !barraEl || !barraFillEl || !barraTextoEl) {
    ocultaBarraGrieta();
    return;
  }
  barraEl.hidden = false;
  const pct = Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100));
  barraFillEl.style.width = `${pct.toFixed(1)}%`;
  barraTextoEl.textContent = `${s.hp} / ${s.maxHp}`;

  const vp = document.getElementById('viewport-16x9');
  let sx = pt.sx;
  let sy = pt.sy;
  if (vp) {
    const vr = vp.getBoundingClientRect();
    const w = barraEl.offsetWidth || 96;
    const h = barraEl.offsetHeight || 25;
    const pad = 4;
    const gap = 4;
    const mm = rectVisibleEnEscenario(document.getElementById('minimapa'), vr);
    const aro = rectVisibleEnEscenario(document.getElementById('aro'), vr);
    let minL = pad;
    let maxR = vr.width - pad;
    if (mm && aro) {
      const libreIzq = mm.r + gap;
      const libreDer = aro.l - gap;
      if (libreDer - libreIzq >= w) {
        minL = Math.max(minL, libreIzq);
        maxR = Math.min(maxR, libreDer);
      } else if (aro.l - mm.r >= w) {
        const medio = (mm.r + aro.l) * 0.5;
        minL = medio - w * 0.5;
        maxR = medio + w * 0.5;
      }
    } else if (mm && maxR - (mm.r + gap) >= w) {
      minL = Math.max(minL, mm.r + gap);
    } else if (aro && (aro.l - gap) - minL >= w) {
      maxR = Math.min(maxR, aro.l - gap);
    }
    const minCx = Math.ceil(minL + w * 0.5);
    const maxCx = Math.floor(maxR - w * 0.5);
    sx = minCx <= maxCx ? Math.max(minCx, Math.min(maxCx, sx)) : Math.round((minL + maxR) * 0.5);
    const minCy = Math.ceil(pad + h);
    const maxCy = Math.floor(vr.height - pad);
    sy = minCy <= maxCy ? Math.max(minCy, Math.min(maxCy, sy)) : Math.round((pad + h + vr.height - pad) * 0.5);
  }
  barraEl.style.left = `${Math.round(sx)}px`;
  barraEl.style.top = `${Math.round(sy)}px`;
}

export function updateGrieta(g: JuramentoGame, dt: number): void {
  const vis = g.currentZone?.grieta;
  if (!vis || g.currentZone?.id !== 'sendero_molino') {
    ocultaBarraGrieta();
    return;
  }
  relojPulso += dt;
  const s = g.grietaSesion;
  if (peajeYaResuelto(g.progress) && !grietaRota(g.progress)) {
    s.aceptada = false;
    ocultaBarraGrieta();
    return;
  }
  s.espera = Math.max(0, s.espera - dt);
  if (!grietaRota(g.progress)) {
    vis.grupo.position.x = vis.x + (s.espera > 0 ? Math.sin(s.espera * 90) * 0.055 : 0);
    const frac = Math.max(0, Math.min(1, s.hp / s.maxHp));
    vis.brillo.opacity = Math.min(0.48, 0.2 + (1 - frac) * 0.2 + Math.sin(relojPulso * 2.6) * 0.04);
  } else {
    vis.brillo.opacity = 0.32 + Math.sin(relojPulso * 2.2) * 0.05;
  }
  actualizaBarraGrieta(g);
}
