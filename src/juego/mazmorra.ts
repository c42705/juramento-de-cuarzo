import { t as _t } from '../i18n/index';
import * as THREE from 'three';
import { LADO, type Premio } from '../data/mazmorras';
import { buildEquipmentAcquisitionPayload, buildItemAcquisitionPayload } from '../data/items';
import { recetaDeCofre } from '../data/recipes';
import { descubreReceta } from './recetas';
import { playerEconomy } from '../systems/economy';
import { EXP, NIVEL_ZONA } from '../systems/nivel';
import { precio } from '../ui/objetos';
import type { LiveEnemy } from '../systems/combat';
import { saveProgress } from '../systems/storage';
import { APAGADO, casilla, centro, COLOR_BARRERA, type Mazmorra, type PiezaMaz } from '../world/zonas/plano';
import type { ActiveVfx } from './comun';
import { golpeaBioma, interactuaBioma, updateBioma } from './biomas';
import { golpeaHielo, updateClima } from './clima';
import { despierta, updateTierras } from './tierras';
import { golpeaAltar, interactuaAltar, updateAltar } from './altarHelado';
import { subjefeDeZona } from '../data/subjefes';
import { fichaFragmento, type ClaveFragmento } from './fragmentos';
import { claveDeItemLlave, fichaLlave } from './llaves';
import { revisaMisiones } from './historia';
import { rivalCerca } from './misiones';
import type { JuramentoGame } from '../main';

/** Reglas de las mazmorras: choques, puertas, llaves, cristales, bloques que se rompen y trampas */

/** Lo que solo dura mientras se esta en la zona; llaves, puertas y cofres van en progress.mazmorras */
export interface SesionMaz {
  rotos: Set<string>;
  alterna: boolean;
  reloj: number;
  ult: Map<string, [number, number]>;
  /** pasos hasta Sela por casilla, para que los enemigos rodeen los muros */
  pasos: Int16Array;
  desde: number;
  /** segundos seguidos sobre tierra rota */
  pisa?: number;
}
export const sesionMaz = (): SesionMaz => ({ rotos: new Set(), alterna: false, reloj: 0, ult: new Map(), pasos: new Int16Array(LADO * LADO), desde: -1 });

const COLOR_POLVO = 0xb7a78f;
/** braseros y compuertas llevan su propio aspecto: no son cristales */
const propia = (p: PiezaMaz): boolean => Boolean(p.parte?.userData.llama || p.parte?.userData.volante);
const LADOS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const medio = (s: number): number => (s === 1 ? 1 : 0.5);
const hacia = (p: PiezaMaz, x: number, z: number): number => Math.min(...p.celdas.map(([c, r]) => Math.hypot(Math.max(0, Math.abs(x - centro(c)) - 1), Math.max(0, Math.abs(z - centro(r)) - 1))));

/** Saca un circulo de las casillas ocupadas */
function empuja(m: Mazmorra, x: number, z: number, radio: number): [number, number] {
  for (let v = 0; v < 2; v++) for (let r = casilla(z) - 1; r <= casilla(z) + 1; r++) for (let c = casilla(x) - 1; c <= casilla(x) + 1; c++) {
    const s = r < 0 || c < 0 || r >= LADO || c >= LADO ? 1 : m.solido[r * LADO + c];
    if (!s) continue;
    const h = medio(s), dx = x - centro(c), dz = z - centro(r), qx = dx - Math.max(-h, Math.min(h, dx)), qz = dz - Math.max(-h, Math.min(h, dz)), d = Math.hypot(qx, qz);
    if (d > 0.0001) {
      if (d < radio) { x += (qx / d) * (radio - d); z += (qz / d) * (radio - d); }
      continue;
    }
    // el centro quedo dentro (una barrera que se alza): sale por la cara libre mas cercana
    let mejor = 99, sx = 0, sz = 0;
    for (const [a, b] of LADOS) {
      const lejos = h - (a ? dx * a : dz * b), libre = s === 2 || m.solido[(r + b) * LADO + c + a] === 0;
      if (libre && lejos < mejor) { mejor = lejos; sx = a; sz = b; }
    }
    if (mejor < 99) { x += sx * (mejor + radio); z += sz * (mejor + radio); }
  }
  return [x, z];
}
/** Va de un punto a otro a pasos cortos, resbalando por los muros: ni la esquiva ni un salto los atraviesan */
function marcha(m: Mazmorra, x: number, z: number, x1: number, z1: number, radio: number): [number, number] {
  const dx = x1 - x, dz = z1 - z, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.3));
  for (let i = 0; i < n; i++) [x, z] = empuja(m, x + dx / n, z + dz / n, radio);
  return [x, z];
}

/** Hay linea despejada entre dos puntos; con todo = true tambien cuentan pilares y barriles */
export function lineaLibre(this: JuramentoGame, x0: number, z0: number, x1: number, z1: number, todo = false, menos?: PiezaMaz): boolean {
  const m = this.currentZone?.mazmorra;
  if (!m) return true;
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.25);
  for (let i = 0; i <= n; i++) {
    const c = casilla(x0 + ((x1 - x0) * i) / Math.max(1, n)), r = casilla(z0 + ((z1 - z0) * i) / Math.max(1, n)), s = m.solido[r * LADO + c];
    if ((s === 1 || (todo && s)) && !menos?.celdas.some((k) => k[0] === c && k[1] === r)) return false;
  }
  return true;
}

/** Rumbo de un enemigo que no ve a Sela: hacia la casilla vecina mas cercana a ella. La distancia es la del camino */
export function rumboMazmorra(this: JuramentoGame, e: LiveEnemy): { dx: number; dz: number; dist: number } | null {
  const m = this.currentZone?.mazmorra;
  if (!m) return null;
  const p = this.playerGroup.position, S = this.mazSesion;
  if (this.lineaLibre(e.x, e.z, p.x, p.z, true)) return null;
  const ini = casilla(p.z) * LADO + casilla(p.x);
  if (S.desde !== ini) {
    S.desde = ini;
    S.pasos.fill(-1);
    S.pasos[ini] = 0;
    const q = [ini];
    for (let i = 0; i < q.length; i++) for (const [a, b] of LADOS) {
      const k = q[i] + a + b * LADO;
      if (S.pasos[k] < 0 && !m.solido[k]) { S.pasos[k] = S.pasos[q[i]] + 1; q.push(k); }
    }
  }
  const c = casilla(e.x), r = casilla(e.z);
  let mejor = S.pasos[r * LADO + c] < 0 ? 999 : S.pasos[r * LADO + c], tx = e.x, tz = e.z;
  for (const [a, b] of LADOS) {
    const v = S.pasos[(r + b) * LADO + c + a];
    if (v >= 0 && v < mejor) { mejor = v; tx = centro(c + a); tz = centro(r + b); }
  }
  const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz), dist = mejor === 999 || d < 0.01 ? 99 : mejor * 2 + d;
  return { dx: (dx / Math.max(0.01, d)) * dist, dz: (dz / Math.max(0.01, d)) * dist, dist };
}

const clave = (m: Mazmorra, p: PiezaMaz): string => `${m.zona}:${p.id}`;
function ocupa(m: Mazmorra, p: PiezaMaz): void {
  const s = '^kq'.includes(p.tipo) ? 0 : 'citlofe'.includes(p.tipo) ? 2 : p.hecha ? 0 : p.tipo === 'b' || p.tipo === 'v' ? 2 : 1;
  for (const [c, r] of p.celdas) m.solido[r * LADO + c] = s;
}
const llaves = (g: JuramentoGame, m: Mazmorra): number => m.piezas.reduce((n, p) => n + (p.hecha ? (p.tipo === 'k' ? 1 : p.tipo === 'D' ? -1 : 0) : 0), 0);

export function marca(g: JuramentoGame, m: Mazmorra, p: PiezaMaz): void {
  p.hecha = true;
  ocupa(m, p);
  g.mazSesion.desde = -1;
  if (p.tipo === 'x' || p.tipo === 'b' || p.tipo === 'v') g.mazSesion.rotos.add(p.id);
  else if (!g.progress.mazmorras.includes(clave(m, p))) {
    g.progress.mazmorras.push(clave(m, p));
    revisaMisiones(g);
    void saveProgress(g.snapshotProgress());
  }
}
function pintaAlterno(g: JuramentoGame, m: Mazmorra): void {
  for (const p of m.piezas) {
    if (p.tipo === 'A' || p.tipo === 'B') { p.hecha = (p.tipo === 'B') !== g.mazSesion.alterna; ocupa(m, p); }
    if (p.tipo === 't') (p.parte as THREE.Mesh).material = g.textures.scenery.crystalMaterial(g.mazSesion.alterna ? COLOR_BARRERA.B : COLOR_BARRERA.A);
  }
  g.mazSesion.desde = -1;
}

/** Tras montar el decorado: deja cada pieza como la habia dejado Sela */
export function empiezaMazmorra(this: JuramentoGame): void {
  const m = this.currentZone?.mazmorra;
  if (!m) return;
  for (const p of m.piezas) {
    if (p.tipo !== 'A' && p.tipo !== 'B') p.hecha = this.progress.mazmorras.includes(clave(m, p)) || this.mazSesion.rotos.has(p.id);
    ocupa(m, p);
  }
  // la vagoneta solo falta si ya reviento el tapon: si se quedo a medio camino, vuelve a su sitio
  const tapon = Boolean(m.piezas.find((p) => p.tipo === 'X')?.hecha);
  for (const p of m.piezas) if (p.tipo === 'v') { p.hecha = tapon; ocupa(m, p); }
  for (const w of m.vias) if (w.tipo === 'empuje' && tapon) { w.fase = 'fin'; w.carro.visible = false; }
  const padre = Boolean(m.piezas.find((p) => p.tipo === 'S')?.hecha);
  for (const p of m.piezas) if (p.tipo === 'o') p.hecha = padre;
  pintaAlterno(this, m);
  for (const p of m.piezas) {
    p.anim = p.hecha ? 1 : 0;
    if (p.hecha && 'xbkVXv'.includes(p.tipo)) p.g.visible = false;
    if (p.hecha && p.tipo === 'l') p.parte!.visible = false;
    if (p.hecha && p.tipo === 'h') { p.tipo = 'c'; p.hielo!.visible = false; }
    if (p.hecha && p.tipo === 'i' && !propia(p)) (p.parte as THREE.Mesh).material = this.textures.scenery.crystalMaterial(m.color);
  }
}
/** Coloca a Sela al llegar; una partida guardada antes de estos muros podria caer dentro de uno */
export function entraMazmorra(this: JuramentoGame, x: number, z: number): [number, number] {
  const m = this.currentZone?.mazmorra;
  if (m && m.solido[casilla(z) * LADO + casilla(x)]) [x, z] = m.entrada;
  this.mazSesion.ult.set('sela', [x, z]);
  return [x, z];
}
/** Punto de suelo libre mas cercano (para lo que aparece al azar) */
export function sueloLibre(this: JuramentoGame, x: number, z: number): [number, number] {
  const m = this.currentZone?.mazmorra;
  if (!m || !m.solido[casilla(z) * LADO + casilla(x)]) return [x, z];
  const p = this.playerGroup.position;
  return marcha(m, p.x, p.z, x, z, 0.45);
}

/** El cofre principal es el de la reliquia; si no hay, el del nucleo de veta o, en su defecto, el ultimo */
function esCofrePrincipal(m: Mazmorra, p: PiezaMaz): boolean {
  const cofres = m.plano.cofres;
  let principal = cofres.findIndex((c) => Boolean(c.accesorio));
  if (principal < 0) principal = cofres.findIndex((c) => c.item === 'vein_core');
  if (principal < 0) principal = cofres.length - 1;
  return principal === (p.premio ?? 0);
}

function abreCofre(g: JuramentoGame, m: Mazmorra, p: PiezaMaz): void {
  if (p.hecha) return;
  marca(g, m, p);
  const q: Premio = m.plano.cofres[p.premio ?? 0] ?? {};
  let monedas = q.monedas ?? 0;
  const sub = subjefeDeZona(m.zona);
  // El fragmento del sello es la primera ventana del cofre, antes de la receta y de los objetos
  if (sub && !sub.llave) {
    const clave = sub.fragmento as ClaveFragmento;
    if (!g.progress.fragmentos[clave]) {
      g.progress.fragmentos[clave] = true;
      g.hud.enqueueAcquisitionPopup(fichaFragmento(g.progress, clave));
    }
  }
  if (q.accesorio) {
    if (g.progress.ownedEquipment.includes(q.accesorio)) monedas += 120;
    else {
      g.progress.ownedEquipment.push(q.accesorio);
      g.hud.enqueueAcquisitionPopup(buildEquipmentAcquisitionPayload(q.accesorio));
    }
  }
  if (q.item) {
    g.progress.inventory[q.item] = (g.progress.inventory[q.item] ?? 0) + (q.cantidad ?? 1);
    const claveLlave = claveDeItemLlave(q.item);
    g.hud.enqueueAcquisitionPopup(claveLlave ? fichaLlave(g.progress, claveLlave) : buildItemAcquisitionPayload(q.item));
    if (q.item.startsWith('verdict_part_')) descubreReceta(g, 'craft_night_verdict');
  }
  if (q.extraItems) {
    for (const ex of q.extraItems) {
      g.progress.inventory[ex.item] = (g.progress.inventory[ex.item] ?? 0) + (ex.cantidad ?? 1);
      g.hud.enqueueAcquisitionPopup(buildItemAcquisitionPayload(ex.item));
      if (ex.item.startsWith('verdict_part_')) descubreReceta(g, 'craft_night_verdict');
    }
  }
  if (monedas) {
    playerEconomy.addCoins(monedas);
    g.hud.toast(_t('mazmorra.cofre', { p0: precio(monedas, { signo: '+' }) }), 2, true);
  }
  g.progress.score += 120;
  g.audio.suena('cofre', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('heal'));
  g.impactVfx.ring(p.x, p.z, 2.6, 0xffd46a);
  g.vfxParticles.burst(p.x, 0.8, p.z, 0xffd46a, 22, { speed: 2.4, upward: 3.2, gravity: 5, life: 0.8, spread: 0.4 });
  if (esCofrePrincipal(m, p)) g.ganaExperiencia(EXP.cofre(NIVEL_ZONA[m.zona][0]));
  const recetaCofre = recetaDeCofre(m.zona, p.premio ?? 0);
  if (recetaCofre) descubreReceta(g, recetaCofre);
  if (sub) {
    if (sub.llave) {
      if (!(g.progress.marcas ??= []).includes(sub.llave)) g.progress.marcas.push(sub.llave);
    }
    if (sub.receta) descubreReceta(g, sub.receta);
  }
  void saveProgress(g.snapshotProgress());
}
function enciende(g: JuramentoGame, m: Mazmorra, p: PiezaMaz): void {
  if (p.espera > 0) return;
  p.espera = 1.1;
  g.impactVfx.ring(p.x, p.z, 3, m.color);
  g.vfxParticles.ringBurst(p.x, 1.2, p.z, 1.4, m.color, 16);
  g.audio.playSwordSfx('crystal', { volume: 0.8, rate: 1.2 }, 'cristal_enciende');
  if (p.tipo === 't') {
    g.mazSesion.alterna = !g.mazSesion.alterna;
    pintaAlterno(g, m);
    g.shakeTimer = Math.max(g.shakeTimer, 0.12);
    return;
  }
  marca(g, m, p);
  if (!propia(p)) (p.parte as THREE.Mesh).material = g.textures.scenery.crystalMaterial(m.color);
  else g.audio.suena('cristal_enciende', { volume: 0.5, rate: 0.6, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('heal', { volume: 0.5, rate: 0.6 }));
  const T = m.plano.textos, faltan = m.piezas.filter((q) => q.tipo === 'i' && !q.hecha).length;
  if (faltan) g.hud.toast(m.plano.tema === 'sal' ? _t('mazmorra.el_agua_empieza_a_moverse') : faltan === 1 ? _t('mazmorra.falta_un_por_encender', { p0: T?.luz ?? 'cristal' }) : _t('mazmorra.faltan_por_encender', { p0: faltan, p1: T?.luces ?? 'cristales' }), 2.2);
}
function abre(g: JuramentoGame, m: Mazmorra, p: PiezaMaz, aviso: string): void {
  marca(g, m, p);
  g.audio.suena('puerta_piedra', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('block'));
  g.shakeTimer = Math.max(g.shakeTimer, 0.3);
  for (const [c, r] of p.celdas) g.impactVfx.dust(centro(c), centro(r), c % 2 ? 1 : -1, 5);
  g.hud.toast(aviso, 2.4);
}

/** Un golpe o proyectil de Sela contra bloques y cristales */
export function golpeaMazmorra(this: JuramentoGame, v: ActiveVfx): void {
  const m = this.currentZone?.mazmorra;
  if (!m) return;
  if (this.currentZone?.id === 'altar_helado') { golpeaAltar(this, v); return; }
  if (golpeaAltar(this, v)) return;
  const x = v.mesh.position.x, z = v.mesh.position.z, s = this.playerGroup.position;
  for (const p of m.piezas) {
    if (!'xbitlvho'.includes(p.tipo) || (p.hecha && p.tipo !== 't') || v.hitIds.has(p.id)) continue;
    const h = p.tipo === 'x' ? 1 : 0.5, d = Math.hypot(Math.max(0, Math.abs(x - p.x) - h), Math.max(0, Math.abs(z - p.z) - h));
    if (d > v.radius * 0.8) continue;
    // el tajo puede nacer ya dentro del bloque: entonces manda la vista desde Sela
    if (!this.lineaLibre(...(v.vx || v.vz ? ([x, z] as const) : ([s.x, s.z] as const)), p.x, p.z, false, p)) continue;
    v.hitIds.add(p.id);
    if (p.tipo === 'i' || p.tipo === 't') { enciende(this, m, p); continue; }
    if (p.tipo === 'o') { despierta(this, m, p); continue; }
    if (p.tipo === 'h') { golpeaHielo(this, p, v.element); continue; }
    if (golpeaBioma(this, m, p)) continue;
    const lado = p.x >= s.x ? 1 : -1;
    p.golpes += v.remate || (v.carga ?? 0) >= 20 ? 2 : 1;
    if (p.tipo === 'x' && p.golpes < 2) {
      p.espera = 0.25;
      this.impactVfx.shatter(p.x, 0.8, p.z, lado, 0, 7, m.color);
      this.impactVfx.dust(p.x, p.z + 0.8, lado, 3);
      this.audio.suena('bloque_roto', { volume: 0.7, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('block', { volume: 0.7 }));
      continue;
    }
    marca(this, m, p);
    p.g.visible = false;
    this.impactVfx.dust(p.x, p.z, lado, 7);
    this.impactVfx.dust(p.x, p.z, -lado, 4);
    const volRot = p.tipo === 'x' ? 0.9 : 0.6;
    this.audio.suena('bloque_roto', { volume: volRot, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('crit', { volume: volRot }));
    if (p.tipo === 'x') {
      this.impactVfx.shatter(p.x, 0.7, p.z, lado, 0, 16, COLOR_POLVO);
      this.impactVfx.shatter(p.x, 0.9, p.z, lado, 0, 10, m.color);
      this.shakeTimer = Math.max(this.shakeTimer, 0.22);
    } else {
      this.impactVfx.shatter(p.x, 0.5, p.z, lado, 0, 12, 0x9a6a3c);
      if (Math.random() < 0.45) this.spawnCoinDropCluster(p.x, p.z, 2 + Math.floor(Math.random() * 4));
    }
  }
}
/** Los proyectiles mueren al tocar un muro */
export function paraMazmorra(this: JuramentoGame, v: ActiveVfx): boolean {
  const m = this.currentZone?.mazmorra;
  if (!m || v.expand || (!v.vx && !v.vz) || m.solido[casilla(v.mesh.position.z) * LADO + casilla(v.mesh.position.x)] !== 1) return false;
  this.vfxParticles.burst(v.mesh.position.x, 0.9, v.mesh.position.z, v.colorHex ?? m.color, 10, { speed: 2.6, upward: 1.4, gravity: 4, life: 0.35, spread: 0.2 });
  return true;
}

/** Cofres, puertas y cristales al alcance de la tecla de interactuar */
export function interactuaMazmorra(this: JuramentoGame, x: number, z: number): boolean {
  const m = this.currentZone?.mazmorra;
  if (!m) return false;
  if (interactuaAltar.call(this, x, z)) return true;
  let p: PiezaMaz | undefined, best = 1.5;
  for (const q of m.piezas) {
    if (this.currentZone?.id === 'altar_helado' && q.tipo === 'i') continue;
    if (!'cDSWitlvXho'.includes(q.tipo) || (q.hecha && q.tipo !== 't')) continue;
    const d = hacia(q, x, z);
    if (d < best) { best = d; p = q; }
  }
  if (!p) return false;
  if (p.tipo === 'c' && this.comboResetTimer > 0 && rivalCerca(this, 3.5)) return false; // atacando no se abre un cofre
  const q = p;
  const di = (rotulo: string, f: () => void): boolean => { this.nearestInteractLabel = rotulo; this.nearestInteractAction = f; return true; };
  const bioma = interactuaBioma(this, m, q);
  if (bioma) return di(...bioma);
  const no = (t: string) => (): void => { this.audio.uiSfx('cancel', 1, 'puerta_cerrada'); this.hud.toast(t, 2.4); };
  switch (q.tipo) {
    case 'c': {
      const sub = subjefeDeZona(m.zona);
      if (sub && !this.progress.subjefesVencidos[sub.fragmento]) return di(_t('mazmorra.cofre_sellado'), no(_t('mazmorra.el_cofre_solo_se_abre')));
      return di(_t('mazmorra.abrir_el_cofre'), () => abreCofre(this, m, q));
    }
    case 'o': return di(_t('mazmorra.despertar_el_tocon_anillos', { p0: q.anos }), () => despierta(this, m, q));
    case 'h': return di(_t('mazmorra.cofre_preso_en_el_hielo'), no(_t('mazmorra.el_hielo_es_demasiado_grueso')));
    case 'i': return di(m.plano.tema === 'sal' ? _t('mazmorra.girar_la_compuerta') : _t('mazmorra.encender_el', { p0: m.plano.textos?.luz ?? 'cristal' }), () => enciende(this, m, q));
    case 't': return di(_t('mazmorra.golpear_el_cristal_cambia_las'), () => enciende(this, m, q));
    case 'D': return llaves(this, m) > 0 ? di(_t('mazmorra.abrir_con_la_llave'), () => abre(this, m, q, _t('mazmorra.la_puerta_se_hunde_en'))) : di(_t('mazmorra.puerta_cerrada_falta_la_llave'), no(_t('mazmorra.hace_falta_una_llave_tiene')));
    case 'S': return di(m.plano.textos?.reja ?? _t('mazmorra.reja_sellada_enciende_los_cristales'), no(m.plano.textos?.pista ?? _t('mazmorra.la_reja_responde_a_los')));
    default: return di(_t('mazmorra.reja_de_los_guardianes'), no(_t('mazmorra.se_abrira_cuando_caigan_los')));
  }
}

/** Un cuadro de mazmorra: choques, puertas que se mueven, trampas y luces */
export function updateMazmorra(this: JuramentoGame, dt: number): void {
  const m = this.currentZone?.mazmorra, S = this.mazSesion, pos = this.playerGroup.position;
  if (!m) return;
  S.reloj += dt;
  let u = S.ult.get('sela');
  const [sx, sz] = marcha(m, u ? u[0] : pos.x, u ? u[1] : pos.z, pos.x, pos.z, 0.42);
  pos.x = sx;
  pos.z = sz;
  if (u) { u[0] = sx; u[1] = sz; } else S.ult.set('sela', [sx, sz]);
  for (const e of this.enemies) {
    if (e.dead) continue;
    const a = S.ult.get(e.id);
    const [x, z] = marcha(m, a ? a[0] : e.x, a ? a[1] : e.z, e.x, e.z, 0.42);
    if (x !== e.x || z !== e.z) {
      e.x = x;
      e.z = z;
      e.group.position.set(x, e.group.position.y, z);
    }
    if (a) { a[0] = x; a[1] = z; } else S.ult.set(e.id, [x, z]);
  }

  let cristales = 0, encendidos = 0;
  for (const p of m.piezas) if (p.tipo === 'i' || p.tipo === 'o') { cristales++; if (p.hecha) encendidos++; }
  for (const p of m.piezas) {
    p.espera = Math.max(0, p.espera - dt);
    const cerca = Math.abs(p.x - sx) < 15 && Math.abs(p.z - sz) < 13;
    switch (p.tipo) {
      case 'x':
        p.g.position.x = p.x + (p.espera > 0 ? Math.sin(p.espera * 90) * 0.05 : 0);
        break;
      case 'D': case 'S': case 'W': case 'A': case 'B': {
        const f = p.hecha ? 1 : 0, alterna = p.tipo === 'A' || p.tipo === 'B', vel = alterna ? 5 : 1.1;
        p.anim += Math.max(-dt * vel, Math.min(dt * vel, f - p.anim));
        const k = p.anim * p.anim * (3 - 2 * p.anim);
        p.g.position.y = -k * (alterna ? 1.08 : 2.7); // las barreras bajadas dejan asomar la punta
        p.g.visible = alterna || p.anim < 0.999;
        if (p.anim > 0 && p.anim < 1 && vel < 2) p.g.position.x = p.x + Math.sin(S.reloj * 60) * 0.02;
        if (p.tipo === 'S' && !p.hecha && cristales && encendidos === cristales) abre(this, m, p, m.plano.textos?.abre ?? _t('mazmorra.los_cristales_responden_la_reja'));
        if (p.tipo === 'W' && !p.hecha && this.mazGuardas && !this.enemies.some((e) => !e.dead && m.guardas.has(e.id))) abre(this, m, p, _t('mazmorra.los_guardianes_han_caido_la'));
        break;
      }
      case 'k':
        if (p.hecha) break;
        p.parte!.position.y = 1 + Math.sin(S.reloj * 2.4) * 0.12;
        p.parte!.rotation.y = S.reloj * 1.8;
        if (Math.hypot(p.x - sx, p.z - sz) < 1.1) {
          marca(this, m, p);
          p.g.visible = false;
          this.audio.suena('llave', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('atb_full'));
          this.impactVfx.ring(p.x, p.z, 3, 0xffd46a);
          this.vfxParticles.burst(p.x, 1, p.z, 0xffd46a, 20, { speed: 2.6, upward: 2.4, gravity: 4, life: 0.7, spread: 0.3 });
          this.hud.toast(_t('mazmorra.llave_de_la_mazmorra_abre'), 2.8);
        }
        break;
      case 'c':
        p.anim += Math.max(0, Math.min(dt * 2.6, (p.hecha ? 1 : 0) - p.anim));
        p.parte!.rotation.x = -1.9 * (1 - (1 - p.anim) ** 3);
        break;
      case 'i': case 't':
        if (p.parte!.userData.volante) { p.anim += ((p.hecha ? 1 : 0) - p.anim) * Math.min(1, dt * 1.4); p.parte!.rotation.z = p.anim * 7; }
        if (propia(p)) break;
        p.parte!.position.y = 1.45 + Math.sin(S.reloj * 2 + p.x) * 0.07;
        p.parte!.rotation.y = S.reloj * (p.tipo === 't' || p.hecha ? 1.4 : 0.25) + (p.espera > 0 ? p.espera * 9 : 0);
        break;
      case '^': {
        // aviso, brote y descanso; las casillas vecinas van a destiempo y siempre queda un hueco
        const C = m.plano.trampa.ciclo, [c, r] = p.celdas[0], t = (S.reloj + (((c + r * 2) % 3) * C) / 3) % C, aviso = C - 1.15, brota = C - 0.5;
        p.brillo!.opacity = t > brota ? 0.95 : t > aviso ? 0.25 + ((t - aviso) / 0.65) * 0.5 * (0.7 + 0.3 * Math.sin(S.reloj * 26)) : 0.08;
        if (t < brota) { p.golpes = 0; break; }
        if (!p.golpes) {
          p.golpes = 1;
          if (cerca) {
            this.audio.suena('trampa');
            if (m.plano.tema === 'brasa') this.magia.columna(p.x, p.z, 2.3, 0, false);
            else for (const [a, b] of [[-0.45, 0.25], [0.45, 0.3], [0, -0.35]]) this.magia.pico(p.x + a, p.z + b, 1.15, a, 'escarcha cumbre'.includes(m.plano.tema) ? 'escarcha' : 'noche', 0, 0.55);
          }
          for (const e of this.enemies) if (!e.dead && Math.abs(e.x - p.x) < 1 && Math.abs(e.z - p.z) < 1) this.damageEnemy(e, 16, m.plano.tema === 'brasa' ? 'fire' : 'escarcha cumbre'.includes(m.plano.tema) ? 'frost' : 'night');
        }
        if (p.golpes === 1 && t < brota + 0.35 && Math.abs(sx - p.x) < 0.95 && Math.abs(sz - p.z) < 0.95) {
          p.golpes = 2;
          this.damagePlayer(Math.max(9, Math.round(this.progress.maxHp * 0.09)), m.plano.trampa.estado, p.x, p.z, undefined, false, undefined, m.plano.trampa.nuevo);
        }
        break;
      }
    }
  }
  updateBioma(this, m, dt, sx, sz);
  updateClima(this, m, dt, sx, sz);
  updateTierras(this, m, dt, sx, sz);
  updateAltar.call(this, dt);
  this.mazGuardas ||= this.enemies.some((e) => !e.dead && m.guardas.has(e.id));

  // las tres luces siguen a los faroles mas cercanos: se apagan, se mudan y vuelven a encender
  const lights = this.pooledLights, nl = lights.length;
  let f0: (typeof m.faroles)[number] | null = null, f1: (typeof m.faroles)[number] | null = null, f2: (typeof m.faroles)[number] | null = null;
  let d0 = Infinity, d1 = Infinity, d2 = Infinity;
  for (let j = 0; j < m.faroles.length; j++) {
    const f = m.faroles[j];
    if (f.de?.hecha || (f.con && !f.con.hecha)) continue;
    const dx = f.x - sx, dz = f.z - sz, d = dx * dx + dz * dz;
    if (d < d0) { f2 = f1; d2 = d1; f1 = f0; d1 = d0; f0 = f; d0 = d; }
    else if (nl > 1 && d < d1) { f2 = f1; d2 = d1; f1 = f; d1 = d; }
    else if (nl > 2 && d < d2) { f2 = f; d2 = d; }
  }
  const b = this.baseLightIntensities;
  for (let i = 0; i < nl; i++) {
    const l = lights[i], lx = l.position.x, lz = l.position.z;
    const mia = f0 && f0.x === lx && f0.z === lz ? f0 : f1 && f1.x === lx && f1.z === lz ? f1 : f2 && f2.x === lx && f2.z === lz ? f2 : null;
    b[i] = mia ? Math.min(m.luz * (mia.k ?? 1), (b[i] ?? 0) + dt * 40) : Math.max(0, (b[i] ?? 0) - dt * 40);
    if (mia || b[i] > 0) continue;
    let pick: (typeof m.faroles)[number] | null = null;
    for (let k = 0; k < 3; k++) {
      const q = k === 0 ? f0 : k === 1 ? f1 : f2;
      if (!q) continue;
      let usada = false;
      for (let o = 0; o < nl; o++) {
        if (lights[o].position.x === q.x && lights[o].position.z === q.z) { usada = true; break; }
      }
      if (!usada) { pick = q; break; }
    }
    if (pick) { l.position.set(pick.x, 2.6, pick.z); l.color.setHex(pick.color ?? m.color); }
  }
}
