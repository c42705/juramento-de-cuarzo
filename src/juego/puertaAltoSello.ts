import * as THREE from 'three';
import { t as _t } from '../i18n/index';
import { efectosReducidos } from '../systems/legendVfx';
import { factorGlobalVfx } from '../systems/presupuestoVfx';
import { saveProgress } from '../systems/storage';
import type { PersistentProgress } from '../types';
import { evaluateGateUnlocked } from '../world/mapData';
import { disposeObject, warningTexture } from '../world/scenery';
import {
  ALTO,
  ANCHO,
  cargaEmblema,
  creaRecorteHueco,
  HUECOS,
  LADO,
  posMundoHueco,
  SEPARACION_MAX,
  SEPARACION_SEG,
  type EstadoPuertaEmblema,
} from '../world/zonas/puertaEmblema';
import { revisaMisiones } from './historia';
import { otorgaAscenso } from './ascenso';
import { claveDeMarcaLlave, INFO_LLAVE } from './llaves';
import type { JuramentoGame } from '../main';

const DUR_LLAVE = 3.0;
const DUR_ALZAR = 0.55;
const DUR_VUELO = 1.0; // 0.55 -> 1.55
const T_ENCAJE = DUR_ALZAR + DUR_VUELO;
const DUR_RUNAS = 1.2; // 1.55 -> 2.75
const DUR_FINAL = 5.0;
const T_OJO_INI = 0.55;
const T_OJO_FIN = 2.35;
const T_HOJAS_INI = 2.35;
const T_HOJAS_FIN = T_HOJAS_INI + SEPARACION_SEG;
const GRACIA_SALTO = 0.25;

const NOMBRES_LUGAR = [
  'mapa.bosque_petrificado',
  'mapa.minas_de_cuarzo',
  'mapa.cumbres_heladas',
] as const;

const suave = (t: number): number => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

export function llavesPorColocar(p: PersistentProgress): number[] {
  const m = p.marcas ?? [];
  const res: number[] = [];
  for (let i = 0; i < HUECOS.length; i++) {
    if (m.includes(HUECOS[i].llave) && !m.includes(HUECOS[i].id)) res.push(i);
  }
  return res;
}

export function llavesFaltanColocar(p: PersistentProgress): number[] {
  const m = p.marcas ?? [];
  const res: number[] = [];
  for (let i = 0; i < HUECOS.length; i++) {
    if (!m.includes(HUECOS[i].id)) res.push(i);
  }
  return res;
}

export function puertaCompleta(p: PersistentProgress): boolean {
  const m = p.marcas ?? [];
  return HUECOS.every((h) => m.includes(h.id));
}

function agregaPuesta(p: PersistentProgress, idx: number): boolean {
  const m = (p.marcas ??= []);
  const h = HUECOS[idx];
  const id = h.id;
  if (m.includes(id)) return false;
  m.push(id);
  const clave = claveDeMarcaLlave(h.llave);
  if (clave) {
    const item = INFO_LLAVE[clave].item;
    if ((p.inventory[item] ?? 0) > 0) p.inventory[item] = 0;
  }
  return true;
}

function nombresLugares(indices: number[]): string {
  return indices.map((i) => _t(NOMBRES_LUGAR[i])).join(', ');
}

/** Frase breve al pulsar «Mirar la puerta». */
export function textoMirarPuerta(p: PersistentProgress): string {
  const faltan = llavesFaltanColocar(p);
  if (faltan.length === 0) return _t('puerta.mirar_completa');
  const lugares = nombresLugares(faltan);
  if (faltan.length === 1) return _t('puerta.mirar_una', { p0: lugares });
  return _t('puerta.mirar_varias', { p0: faltan.length, p1: lugares });
}

/** Motivo real del bloqueo de la subida a Alto Sello: Esquirla, llaves, o ambas. */
export function razonPuertaAltoSello(p: PersistentProgress): string {
  const tieneEsquirla = (p.inventory.crystal_shard_main ?? 0) > 0;
  const faltanLlaves = llavesFaltanColocar(p);
  const faltanEsquirla = !tieneEsquirla;

  if (faltanEsquirla && faltanLlaves.length > 0) {
    const lugares = nombresLugares(faltanLlaves);
    if ((p.inventory.shard_half_abadesa ?? 0) > 0) {
      return _t('puerta.falta_maren_y_llaves', { p0: faltanLlaves.length, p1: lugares });
    }
    if ((p.inventory.shard_half_maren ?? 0) > 0) {
      return _t('puerta.falta_abadesa_y_llaves', { p0: faltanLlaves.length, p1: lugares });
    }
    return _t('puerta.falta_esquirla_y_llaves', { p0: faltanLlaves.length, p1: lugares });
  }
  if (faltanEsquirla) {
    if ((p.inventory.shard_half_abadesa ?? 0) > 0) return _t('abadesa.puerta_falta_maren');
    if ((p.inventory.shard_half_maren ?? 0) > 0) return _t('abadesa.puerta_falta_abadesa');
    return _t('abadesa.puerta_faltan_dos');
  }
  if (faltanLlaves.length > 0) {
    const lugares = nombresLugares(faltanLlaves);
    if (faltanLlaves.length === 1) return _t('puerta.falta_una_llave', { p0: lugares });
    return _t('puerta.faltan_llaves', { p0: faltanLlaves.length, p1: lugares });
  }
  return _t('mapa.sellado_gate_alto_sello_ascent');
}

interface RigEscena {
  grupo: THREE.Group;
  cristales: THREE.Mesh[];
  halos: THREE.Mesh[];
  destello: THREE.Mesh;
  aro: THREE.Mesh;
  aroMat: THREE.MeshBasicMaterial;
  destelloMat: THREE.MeshBasicMaterial;
  zona: object;
}

interface EstadoEscena {
  activa: boolean;
  cola: number[];
  indiceCola: number;
  tLocal: number;
  tTotal: number;
  fase: 'llave' | 'final';
  encajadoActual: boolean;
  ojoSonado: boolean;
  hojasSonadas: boolean;
  estelaAcc: number;
  mascaraBase: number;
  camT: number; // 0..1 suavizado de la camara de escena
  rig: RigEscena | null;
}

const escena: EstadoEscena = {
  activa: false,
  cola: [],
  indiceCola: 0,
  tLocal: 0,
  tTotal: 0,
  fase: 'llave',
  encajadoActual: false,
  ojoSonado: false,
  hojasSonadas: false,
  estelaAcc: 0,
  mascaraBase: 0,
  camT: 0,
  rig: null,
};

export function escenaPuertaActiva(): boolean {
  return escena.activa;
}

export function estadoEscenaPuerta(): {
  activa: boolean;
  fase: 'llave' | 'final';
  tTotal: number;
  tLocal: number;
  indiceCola: number;
  cola: number[];
  camT: number;
} {
  return {
    activa: escena.activa,
    fase: escena.fase,
    tTotal: +escena.tTotal.toFixed(3),
    tLocal: +escena.tLocal.toFixed(3),
    indiceCola: escena.indiceCola,
    cola: [...escena.cola],
    camT: +escena.camT.toFixed(3),
  };
}

function getEmblema(g: JuramentoGame): EstadoPuertaEmblema | null {
  const r = g.currentZone?.group?.getObjectByName('puerta_emblema');
  return (r?.userData?.emblema as EstadoPuertaEmblema | undefined) ?? null;
}

function getFachada(g: JuramentoGame): { pulsoLuz: number } | null {
  const r = g.currentZone?.group?.getObjectByName('fachada_catedral');
  return (r?.userData?.fachada as { pulsoLuz: number } | undefined) ?? null;
}

function aseguraRig(g: JuramentoGame): RigEscena | null {
  const z = g.currentZone;
  if (!z || z.id !== 'vega_cuarzo') return null;
  if (escena.rig && escena.rig.zona === z) {
    // Si el conjunto se creo al montar la zona antes de cargar las imagenes, aplica los recortes al estar listos
    for (let i = 0; i < HUECOS.length; i++) {
      const m = escena.rig.cristales[i]?.material as THREE.MeshBasicMaterial | undefined;
      const tex = creaRecorteHueco(HUECOS[i]);
      if (m && tex && m.map !== tex) {
        m.map = tex;
        m.color.setHex(0xffffff);
        m.needsUpdate = true;
      }
    }
    return escena.rig;
  }

  const grupo = new THREE.Group();
  grupo.name = 'puerta_escena_rig';
  grupo.renderOrder = 22;
  grupo.visible = false;
  const texGlow = warningTexture();

  const cristales: THREE.Mesh[] = [];
  const halos: THREE.Mesh[] = [];

  for (let i = 0; i < HUECOS.length; i++) {
    const h = HUECOS[i];
    const tex = creaRecorteHueco(h);
    const mw = (h.w / LADO) * ANCHO * 0.68;
    const mh = (h.h / LADO) * ALTO * 0.68;
    const mat = new THREE.MeshBasicMaterial({
      map: tex ?? texGlow,
      color: tex ? 0xffffff : h.color,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mat);
    m.name = `puerta_escena_cristal_${i}`;
    m.renderOrder = 24;
    m.visible = false;
    m.userData.own = true;
    grupo.add(m);
    cristales.push(m);

    const haloMat = new THREE.MeshBasicMaterial({
      map: texGlow,
      color: h.color,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(mw * 2.2, mh * 1.9), haloMat);
    halo.renderOrder = 23;
    halo.visible = false;
    halo.userData.own = true;
    grupo.add(halo);
    halos.push(halo);
  }

  const destelloMat = new THREE.MeshBasicMaterial({
    map: texGlow,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const destello = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), destelloMat);
  destello.renderOrder = 25;
  destello.visible = false;
  destello.userData.own = true;
  grupo.add(destello);

  const aroMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const aro = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.58, 32), aroMat);
  aro.renderOrder = 25;
  aro.visible = false;
  aro.userData.own = true;
  grupo.add(aro);

  z.group.add(grupo);
  escena.rig = { grupo, cristales, halos, destello, aro, aroMat, destelloMat, zona: z };
  return escena.rig;
}

function ocultaRig(): void {
  const rig = escena.rig;
  if (!rig) return;
  rig.grupo.visible = false;
  for (const c of rig.cristales) c.visible = false;
  for (const h of rig.halos) h.visible = false;
  rig.destello.visible = false;
  rig.aro.visible = false;
}

/** Crea oculto el conjunto de la escena al montar Vega si Sela lleva llaves por colocar */
export function preparaEscenaPuerta(g: JuramentoGame): void {
  if (g.currentZone?.id !== 'vega_cuarzo') return;
  if (llavesPorColocar(g.progress).length === 0) return;
  const rig = aseguraRig(g);
  if (!rig) return;
  ocultaRig();
  rig.grupo.visible = false;
}

function juntoAPuerta(g: JuramentoGame): boolean {
  if (g.screen !== 'playing' || g.currentZone?.id !== 'vega_cuarzo') return false;
  const p = g.playerGroup.position;
  return Math.hypot(p.x, p.z + 19.2) <= 2.7;
}

/** Coloca todas las llaves pendientes sin escena (si la imagen del emblema no carga) */
function colocaLlavesSinEscena(g: JuramentoGame): void {
  const cola = llavesPorColocar(g.progress);
  if (cola.length === 0) return;
  let nuevas = 0;
  for (const idx of cola) if (agregaPuesta(g.progress, idx)) nuevas++;
  const emb = getEmblema(g);
  const todas = puertaCompleta(g.progress);
  if (emb) {
    emb.limpiaEscena();
    if (todas && evaluateGateUnlocked('gate.alto_sello_ascent', g.progress)) emb.fijaSeparacion(SEPARACION_MAX);
    emb.repinta();
  }
  if (todas) otorgaAscenso(g);
  g.refreshQuestMarkers();
  revisaMisiones(g);
  void saveProgress(g.snapshotProgress());
  if (todas) {
    g.hud.toast(
      evaluateGateUnlocked('gate.alto_sello_ascent', g.progress)
        ? _t('puerta.abierta')
        : _t('puerta.todas_faltan_esquirla'),
      3.2,
      true
    );
  } else if (nuevas > 0) {
    g.hud.toast(_t('puerta.colocadas', { p0: nuevas }), 2.4);
  }
}

function mascaraActual(p: PersistentProgress): number {
  let m = 0;
  const marcas = p.marcas ?? [];
  for (let i = 0; i < HUECOS.length; i++) if (marcas.includes(HUECOS[i].id)) m |= 1 << i;
  return m;
}

/** Inicia la escena de colocacion de todas las llaves que Sela lleve sin colocar. */
export function iniciaEscenaPuerta(g: JuramentoGame): boolean {
  if (escena.activa) return false;
  if (g.currentZone?.id !== 'vega_cuarzo') return false;
  const cola = llavesPorColocar(g.progress);
  if (cola.length === 0) return false;

  const emb = getEmblema(g);
  if (emb && !emb.listo) {
    // Asegura imagenes cargadas para el recorte antes de arrancar; si fallan, coloca las llaves sin escena
    void cargaEmblema()
      .then(() => {
        if (escena.activa || !juntoAPuerta(g)) return;
        iniciaEscenaPuerta(g);
      })
      .catch(() => {
        if (!juntoAPuerta(g)) return;
        colocaLlavesSinEscena(g);
      });
    return false;
  }

  escena.activa = true;
  escena.cola = cola;
  escena.indiceCola = 0;
  escena.tLocal = 0;
  escena.tTotal = 0;
  escena.fase = 'llave';
  escena.encajadoActual = false;
  escena.ojoSonado = false;
  escena.hojasSonadas = false;
  escena.estelaAcc = 0;
  escena.mascaraBase = mascaraActual(g.progress);
  escena.camT = 0;

  // Sela se detiene y mira a la puerta
  g.velSela.set(0, 0);
  g.playerFacing.set(0, -1);
  g.attackHeld = false;
  g.keys.clear();

  if (emb) {
    emb.enEscena = true;
    emb.hojasBloqueadas = true;
    emb.mascaraOverride = escena.mascaraBase;
    emb.ojo = 0;
    emb.repinta();
  }

  const rig = aseguraRig(g);
  if (rig) rig.grupo.visible = true;
  g.audio.suena('llave', { volume: 0.72, rate: 1, jitter: 0.04, minGapMs: 40 }, () => g.audio.sfx('ui'));
  return true;
}

function cierraEscena(g: JuramentoGame, completaConSalto: boolean): void {
  const estabaActiva = escena.activa;
  escena.activa = false;
  escena.cola = [];
  escena.indiceCola = 0;
  escena.tLocal = 0;
  escena.tTotal = 0;
  escena.camT = 0;
  ocultaRig();

  const fac = getFachada(g);
  if (fac) fac.pulsoLuz = 0;

  const emb = getEmblema(g);
  if (emb) {
    emb.limpiaEscena();
    if (completaConSalto && evaluateGateUnlocked('gate.alto_sello_ascent', g.progress)) {
      emb.fijaSeparacion(SEPARACION_MAX);
    }
  }

  if (estabaActiva) {
    if (puertaCompleta(g.progress)) otorgaAscenso(g);
    g.refreshQuestMarkers();
    revisaMisiones(g);
    void saveProgress(g.snapshotProgress());
  }
}

/** Cancela la escena sin perder llaves (cambio de zona, muerte, recarga). */
export function cancelaEscenaPuerta(g: JuramentoGame): void {
  if (!escena.activa && !escena.rig) return;
  escena.activa = false;
  escena.cola = [];
  escena.indiceCola = 0;
  escena.tLocal = 0;
  escena.tTotal = 0;
  escena.camT = 0;
  ocultaRig();
  const fac = getFachada(g);
  if (fac) fac.pulsoLuz = 0;
  const emb = getEmblema(g);
  if (emb) emb.limpiaEscena();
  const rig = escena.rig;
  escena.rig = null;
  if (rig) {
    rig.grupo.parent?.remove(rig.grupo);
    disposeObject(rig.grupo);
  }
}

/** Salta la escena con la tecla de siempre; el resultado es identico. */
export function saltaEscenaPuerta(g: JuramentoGame): boolean {
  if (!escena.activa || escena.tTotal < GRACIA_SALTO) return false;
  const colocadas = [...escena.cola];
  let nuevas = 0;
  for (const idx of colocadas) {
    if (agregaPuesta(g.progress, idx)) nuevas++;
  }
  const todas = puertaCompleta(g.progress);
  cierraEscena(g, true);
  if (todas) {
    g.hud.toast(
      evaluateGateUnlocked('gate.alto_sello_ascent', g.progress)
        ? _t('puerta.abierta')
        : _t('puerta.todas_faltan_esquirla'),
      3.2,
      true
    );
  } else if (nuevas > 0) {
    g.hud.toast(_t('puerta.colocadas', { p0: nuevas }), 2.4);
  }
  return true;
}

const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _pt = new THREE.Vector3();

function evalBezier(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, t: number, out: THREE.Vector3): void {
  const u = 1 - t;
  out.set(
    u * u * a.x + 2 * u * t * b.x + t * t * c.x,
    u * u * a.y + 2 * u * t * b.y + t * t * c.y,
    u * u * a.z + 2 * u * t * b.z + t * t * c.z
  );
}

/** Parametros de camara suaves durante la escena (leidos por simulacionCamara.ts). */
export function camaraEscenaPuerta(): { activo: boolean; t: number; focusX: number; focusZ: number; dist: number; alza: number } {
  return {
    activo: escena.activa,
    t: escena.camT,
    focusX: 0,
    focusZ: -19.2,
    dist: 12.2,
    alza: 3.1,
  };
}

/** Avanza la escena un cuadro. */
export function avanzaEscenaPuerta(g: JuramentoGame, rawDt: number): void {
  if (!escena.activa) return;
  if (g.currentZone?.id !== 'vega_cuarzo') {
    cancelaEscenaPuerta(g);
    return;
  }

  const emb = getEmblema(g);
  const fac = getFachada(g);
  const rig = aseguraRig(g);
  if (!emb || !rig) {
    cancelaEscenaPuerta(g);
    return;
  }

  const dt = Math.min(0.05, Math.max(0, rawDt));
  escena.tLocal += dt;
  escena.tTotal += dt;
  escena.camT = Math.min(1, escena.camT + dt / 0.55);

  // Sela se queda quieta mirando hacia la puerta
  g.velSela.set(0, 0);
  g.playerFacing.set(0, -1);

  if (escena.fase === 'llave') {
    const idx = escena.cola[escena.indiceCola];
    const h = HUECOS[idx];
    const dest = posMundoHueco(h);
    const cristal = rig.cristales[idx];
    const halo = rig.halos[idx];

    for (let i = 0; i < rig.cristales.length; i++) {
      rig.cristales[i].visible = false;
      rig.halos[i].visible = false;
    }

    const px = g.playerGroup.position.x;
    const pz = g.playerGroup.position.z;

    if (escena.tLocal < DUR_ALZAR) {
      // Sube flotando desde la mano de Sela
      const k = suave(escena.tLocal / DUR_ALZAR);
      cristal.position.set(px, 1.0 + k * 1.45, pz - 0.25 - k * 0.3);
      cristal.scale.setScalar(0.55 + k * 0.45);
      cristal.rotation.z = Math.sin(k * Math.PI) * 0.14;
      cristal.visible = true;
      cristal.lookAt(g.camera.position);

      halo.position.copy(cristal.position);
      halo.position.z -= 0.04;
      (halo.material as THREE.MeshBasicMaterial).opacity = k * 0.38;
      halo.scale.setScalar(0.7 + k * 0.35);
      halo.visible = true;
      halo.lookAt(g.camera.position);
    } else if (escena.tLocal < T_ENCAJE) {
      // Vuela en curva suave hasta su hueco dejando estela discreta
      const k = suave((escena.tLocal - DUR_ALZAR) / DUR_VUELO);
      _p0.set(px, 2.45, pz - 0.55);
      const arcoX = (dest.x - px) * 0.35 + (idx === 0 ? 0 : idx === 1 ? -1.4 : 1.4);
      _p1.set(px + arcoX, Math.max(3.8, dest.y + 1.15), (pz + dest.z) * 0.5 + 0.6);
      _p2.set(dest.x, dest.y, dest.z + 0.12);
      evalBezier(_p0, _p1, _p2, k, _pt);

      cristal.position.copy(_pt);
      cristal.scale.setScalar(1.0 + Math.sin(k * Math.PI) * 0.12);
      cristal.visible = true;
      cristal.lookAt(g.camera.position);

      halo.position.copy(_pt);
      halo.position.z -= 0.04;
      (halo.material as THREE.MeshBasicMaterial).opacity = 0.36 + 0.14 * Math.sin(k * Math.PI);
      halo.scale.setScalar(1.0 + Math.sin(k * Math.PI) * 0.25);
      halo.visible = true;
      halo.lookAt(g.camera.position);

      // Estela suave controlada por presupuestoVfx
      escena.estelaAcc += dt;
      if (!efectosReducidos() && escena.estelaAcc >= 0.045) {
        escena.estelaAcc = 0;
        const f = factorGlobalVfx(_pt.x, _pt.y, _pt.z);
        const n = Math.round(2 * f);
        if (n > 0) {
          g.vfxParticles.burst(_pt.x, _pt.y, _pt.z, h.color, n, {
            speed: 0.45,
            upward: 0.35,
            gravity: 0.2,
            life: 0.42,
            spread: 0.18,
          });
        }
      }
    } else {
      // Encaja en su hueco: destello corto, anillo de luz y runas encendiendose
      if (!escena.encajadoActual) {
        escena.encajadoActual = true;
        agregaPuesta(g.progress, idx);
        escena.mascaraBase |= 1 << idx;
        emb.mascaraOverride = escena.mascaraBase;
        emb.repinta();
        g.audio.suena('cristal_enciende', { volume: 0.85, rate: 1, jitter: 0.04, minGapMs: 40 }, () => g.audio.sfx('atb_full'));
        if (!efectosReducidos()) {
          const f = factorGlobalVfx(dest.x, dest.y, dest.z);
          const n = Math.round(12 * f);
          if (n > 0) {
            g.vfxParticles.burst(dest.x, dest.y, dest.z + 0.1, h.color, n, {
              speed: 1.9,
              upward: 0.8,
              gravity: 1.4,
              life: 0.55,
              spread: 0.32,
            });
          }
        }
        void saveProgress(g.snapshotProgress());
      }

      const te = escena.tLocal - T_ENCAJE;
      // Destello corto (0..0.42 s)
      if (te < 0.42) {
        const kd = te / 0.42;
        rig.destello.position.set(dest.x, dest.y, dest.z + 0.16);
        rig.destelloMat.color.setHex(h.color);
        rig.destelloMat.opacity = (1 - kd) * 0.62;
        rig.destello.scale.setScalar(0.5 + kd * 1.15);
        rig.destello.visible = true;
      } else {
        rig.destello.visible = false;
      }
      // Anillo de luz (0..0.68 s)
      if (te < 0.68) {
        const ka = te / 0.68;
        const ke = 1 - (1 - ka) * (1 - ka);
        rig.aro.position.set(dest.x, dest.y, dest.z + 0.15);
        rig.aroMat.color.setHex(h.color);
        rig.aroMat.opacity = (1 - ka) * 0.6;
        rig.aro.scale.setScalar(0.35 + ke * 2.5);
        rig.aro.visible = true;
      } else {
        rig.aro.visible = false;
      }
      // Runas de ese lado se encienden poco a poco y se quedan encendidas
      const kr = suave(Math.min(1, te / DUR_RUNAS));
      const pulsoRuna = te < DUR_RUNAS ? 0.55 + Math.sin(kr * Math.PI) * 0.45 : 0.55;
      emb.runas[idx] = Math.min(1, kr * pulsoRuna);
    }

    if (escena.tLocal >= DUR_LLAVE) {
      escena.tLocal = 0;
      escena.encajadoActual = false;
      rig.destello.visible = false;
      rig.aro.visible = false;
      emb.runas[idx] = 0.55;

      if (escena.indiceCola + 1 < escena.cola.length) {
        escena.indiceCola++;
        g.audio.suena('llave', { volume: 0.68, rate: 1.04, jitter: 0.04, minGapMs: 40 }, () => g.audio.sfx('ui'));
      } else if (puertaCompleta(g.progress)) {
        // Era la tercera llave: pasamos a la apertura del ojo y las hojas
        escena.fase = 'final';
        escena.ojoSonado = false;
        escena.hojasSonadas = false;
      } else {
        const total = escena.cola.length;
        cierraEscena(g, false);
        g.hud.toast(_t('puerta.colocadas', { p0: total }), 2.4);
      }
    }
    return;
  }

  // Fase final tras la tercera llave (~5 s)
  const tf = escena.tLocal;
  const permitida = evaluateGateUnlocked('gate.alto_sello_ascent', g.progress);

  if (tf >= T_OJO_INI && tf <= T_OJO_FIN) {
    if (!escena.ojoSonado) {
      escena.ojoSonado = true;
      g.audio.suena('reliquia', { volume: 0.78, rate: 1, jitter: 0.03, minGapMs: 40 }, () => g.audio.sfx('atb_full'));
    }
    const ko = suave((tf - T_OJO_INI) / (T_OJO_FIN - T_OJO_INI));
    emb.ojo = ko;
    emb.repinta();
    if (fac) fac.pulsoLuz = Math.sin(ko * Math.PI);
  } else if (tf > T_OJO_FIN) {
    if (emb.ojo < 1) {
      emb.ojo = 1;
      emb.repinta();
    }
    if (fac) {
      const fade = Math.max(0, 1 - (tf - T_OJO_FIN) / 0.7);
      fac.pulsoLuz = Math.min(fac.pulsoLuz, fade * 0.4);
    }
  }

  if (permitida && tf >= T_HOJAS_INI) {
    if (!escena.hojasSonadas) {
      escena.hojasSonadas = true;
      g.audio.suena('puerta_piedra', { volume: 0.85, rate: 1, jitter: 0.04, minGapMs: 40 }, () => g.audio.sfx('ui'));
    }
    const kh = Math.min(1, (tf - T_HOJAS_INI) / SEPARACION_SEG);
    emb.fijaSeparacion(SEPARACION_MAX * suave(kh));
  }

  if (tf >= T_HOJAS_FIN) {
    escena.camT = Math.max(0, 1 - (tf - T_HOJAS_FIN) / (DUR_FINAL - T_HOJAS_FIN));
  }

  if (tf >= DUR_FINAL) {
    cierraEscena(g, false);
    g.hud.toast(
      permitida ? _t('puerta.abierta') : _t('puerta.todas_faltan_esquirla'),
      3.2,
      true
    );
  }
}
