import { t as _t } from '../i18n/index';
import { potencia } from '../systems/nivel';
import * as THREE from 'three';
import { applyStatus, hasStatus, type LiveEnemy } from '../systems/combat';
import { BichoRig, esSubjefeBicho, figuraBicho, vistaBicho } from '../systems/bichoRig';
import { cenizaDe } from '../systems/jefeRig';
import { getStatusDurationDefault } from '../systems/progression';
import { consumeCupoImpacto, escalaCantidad } from '../systems/presupuestoVfx';
import { LADO } from '../data/mazmorras';
import { casilla } from '../world/zonas/plano';
import type { StatusType } from '../types';
import type { Elemento } from '../data/combos';
import { disposeObject } from '../world/scenery';
import type { JuramentoGame } from '../main';
import { resuelveInicioAscenso } from './ascenso';

/** Enemigos comunes con huesos: que ataque eligen, como lo avisan y que hace al caer. Poses en data/bichosLibreto.ts */

interface Ataque {
  /** distancias a las que lo usa, contadas desde su alcance normal */
  min: number; max: number;
  /** aviso en segundos hasta el impacto, o multiplo del suyo si es un golpe de cerca */
  aviso: number;
  dano: number;
  /** radio del golpe a distancia, donde cae */
  radio?: number;
  /** segundos antes de repetir otro ataque especial */
  espera?: number;
  peso?: number;
}
const CERCA: Record<string, Record<string, Ataque>> = {
  sabueso: { mordisco: { min: 0, max: 0, aviso: 1, dano: 1 } },
  errante: { picazo: { min: 0, max: 0, aviso: 1.1, dano: 1.1, peso: 0.6 }, barrido: { min: 0, max: 0.25, aviso: 1, dano: 0.9, peso: 0.4 } },
  acolito: { mazazo: { min: 0, max: 0, aviso: 1.05, dano: 1.05, peso: 0.55 }, reves: { min: 0, max: 0.25, aviso: 0.9, dano: 0.9, peso: 0.45 } },
  minero: { mazo: { min: 0, max: 0.1, aviso: 1.1, dano: 1.2, peso: 0.6 }, gancho: { min: 0, max: 0, aviso: 0.85, dano: 0.9, peso: 0.4 } },
  guardian: { estocada: { min: 0, max: 0.45, aviso: 0.95, dano: 1, peso: 0.55 }, tajo: { min: 0, max: 0.1, aviso: 1.1, dano: 1.15, peso: 0.45 } },
  lenador: { hachazo: { min: 0, max: 0.05, aviso: 1.1, dano: 1.15, peso: 0.55 }, siega: { min: 0, max: 0.3, aviso: 0.95, dano: 0.9, peso: 0.45 } },
  garza: { picotazo: { min: 0, max: 0.3, aviso: 1, dano: 1, peso: 0.65 }, aletazo: { min: 0, max: 0, aviso: 1.1, dano: 0.7, peso: 0.35 } },
};
const LEJOS: Record<string, Record<string, Ataque>> = {
  minero: { brote: { min: 0.7, max: 4.4, aviso: 1.2, dano: 1.2, radio: 0.85, espera: 8 } },
  guardian: { embate: { min: 1, max: 4.6, aviso: 0.95, dano: 1.1, radio: 1.15, espera: 7 } },
  lenador: { brote: { min: 0.7, max: 5, aviso: 1.05, dano: 1.1, radio: 0.75, espera: 7.5 } },
  garza: { salto: { min: 0.8, max: 4.8, aviso: 1.05, dano: 1.15, radio: 1.15, espera: 5.5 } },
  sabueso: { salto: { min: 0.9, max: 4.4, aviso: 1, dano: 1.15, radio: 1.2, espera: 6 }, aullido: { min: 1.2, max: 8, aviso: 0.8, dano: 0, espera: 11 } },
  errante: { brote: { min: 0.8, max: 4.6, aviso: 0.95, dano: 1.1, radio: 0.7, espera: 7.5 } },
  acolito: { conjuro: { min: 0.8, max: 5.6, aviso: 1.1, dano: 1.15, radio: 1.25, espera: 7 } },
};
for (const [v, c] of [['capataz', 'minero'], ['talador', 'lenador'], ['garza_vieja', 'garza']]) { CERCA[v] = CERCA[c]; LEJOS[v] = LEJOS[c]; } // el veterano pelea como el corriente
const CORO = 9; // hasta donde se oye el aullido

/** Ataques de los subjefes: aviso y zona de dano del documento, con los clips aprobados */
type ZonaSub = 'cono' | 'semicirculo' | 'circulo' | 'anillo' | 'franja' | 'falla_v' | 'aullido';
interface AtaqueSub {
  cerca?: boolean; lejos?: boolean; min: number; max: number;
  aviso: number; dano: number; zona: ZonaSub;
  radio?: number; radioMin?: number; angulo?: number; ancho?: number; largo?: number;
  espera?: number; peso?: number; imparable?: boolean; empuja?: number;
}
const ANG_FALLA = 0.48; // ~27.5 deg por pata de la V
interface FormaFranja { cx: number; cz: number; ang: number; largo: number; ancho: number; }
/** Forma unica (elipse) de franja y de cada pata de falla_v: la usan el aviso y el dano */
function formaFranja(x0: number, z0: number, x1: number, z1: number, ancho: number): FormaFranja {
  const dx = x1 - x0, dz = z1 - z0;
  return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, ang: Math.atan2(dz, dx), largo: Math.max(0.01, Math.hypot(dx, dz)), ancho };
}
/** Franja de un ataque de subjefe. El Mastin frena 0,85 m antes de Sela, pero su aviso y su golpe pasan por ella */
const PASA_EMBESTIDA = 1.45;
function franjaDe(q: { id: string; x0: number; z0: number; tx: number; tz: number; dirX?: number; dirZ?: number }, ancho: number): FormaFranja {
  const s = q.id === 'embestida' ? PASA_EMBESTIDA : 0;
  return formaFranja(q.x0, q.z0, q.tx + (q.dirX ?? 0) * s, q.tz + (q.dirZ ?? 0) * s, ancho);
}
function enFormaFranja(f: FormaFranja, x: number, z: number, margen: number): boolean {
  const dx = x - f.cx, dz = z - f.cz, c = Math.cos(f.ang), s = Math.sin(f.ang);
  const u = dx * c + dz * s, v = -dx * s + dz * c, a = f.largo / 2 + margen, b = f.ancho + margen;
  return (u * u) / (a * a) + (v * v) / (b * b) <= 1;
}
function colocaFormaFranja(m: THREE.Mesh, f: FormaFranja, baseX: number, baseZ: number): void {
  m.position.set(f.cx - baseX, 0.06, f.cz - baseZ);
  m.rotation.y = -f.ang;
  m.scale.set(f.largo / 2, 1, f.ancho);
}
/** Ultimo punto libre del tramo [x0,z0]->[x1,z1] en casillas solidas; comprueba todo el recorrido */
function paraEnTramo(solido: Uint8Array, x0: number, z0: number, x1: number, z1: number, faroles: Array<{ x: number; z: number; color?: number }> | null): { x: number; z: number; tipo: 'solido' | 'brasero' | null; farol?: { x: number; z: number; color?: number } } {
  const sol = (x: number, z: number): boolean => solido[casilla(z) * LADO + casilla(x)] !== 0;
  const dx = x1 - x0, dz = z1 - z0, dist = Math.hypot(dx, dz);
  let tSol = Infinity;
  if (dist > 1e-6) {
    if (sol(x0, z0)) return { x: x0, z: z0, tipo: 'solido' };
    const n = Math.max(1, Math.ceil(dist / 0.05));
    let prev = 0;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (sol(x0 + dx * t, z0 + dz * t)) {
        let lo = prev, hi = t;
        for (let k = 0; k < 20; k++) { const mid = (lo + hi) / 2; if (sol(x0 + dx * mid, z0 + dz * mid)) hi = mid; else lo = mid; }
        tSol = lo;
        break;
      }
      prev = t;
    }
  } else if (sol(x0, z0)) return { x: x0, z: z0, tipo: 'solido' };
  let tBraz = Infinity, hit: { x: number; z: number; color?: number } | undefined;
  if (faroles) {
    const RADIO = 1.55, a = dx * dx + dz * dz;
    for (const f of faroles) {
      if (f.color !== 0xff9a40) continue;
      const fx = x0 - f.x, fz = z0 - (f.z - 0.5), c = fx * fx + fz * fz - RADIO * RADIO;
      if (c <= 0) { if (tBraz > 0) { tBraz = 0; hit = f; } continue; }
      if (a < 1e-9) continue;
      const b = 2 * (fx * dx + fz * dz), disc = b * b - 4 * a * c;
      if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      if (t >= 0 && t <= 1 && t < tBraz) { tBraz = t; hit = f; }
    }
  }
  if (tBraz < tSol) return { x: x0 + dx * tBraz, z: z0 + dz * tBraz, tipo: 'brasero', farol: hit };
  if (tSol < Infinity) return { x: x0 + dx * tSol, z: z0 + dz * tSol, tipo: 'solido' };
  return { x: x1, z: z1, tipo: null };
}
const SUB_ATAQUES: Record<string, Record<string, AtaqueSub>> = {
  garza_blanca: {
    picotazo: { cerca: true, min: 0, max: 0.3, aviso: 0.55, dano: 1, zona: 'cono', radio: 3.6, angulo: Math.PI / 5, peso: 0.65 },
    aletazo: { cerca: true, min: 0, max: 0, aviso: 0.75, dano: 1, zona: 'semicirculo', radio: 3.6, empuja: 8, peso: 0.35 },
    picado: { lejos: true, min: -2.8, max: 5, aviso: 1.05, dano: 1, zona: 'circulo', radio: 1.15, espera: 5.5 },
  },
  mastin_brasas: {
    mordisco: { cerca: true, min: 0, max: 0.1, aviso: 0.5, dano: 1, zona: 'cono', radio: 2.45, angulo: Math.PI / 3, peso: 1 },
    embestida: { lejos: true, min: -1.65, max: 4.5, aviso: 0.85, dano: 1, zona: 'franja', ancho: 1.15, imparable: true, espera: 7, peso: 0.55 },
    aullido: { lejos: true, min: 0, max: 9, aviso: 1.1, dano: 0, zona: 'aullido', espera: 11, peso: 0.45 },
  },
  confesor_pendulo: {
    pendulo: { cerca: true, min: 0, max: 0.4, aviso: 0.65, dano: 1, zona: 'semicirculo', radio: 4.2, peso: 0.55 },
    barrido: { cerca: true, min: 0, max: 3.5, aviso: 1.0, dano: 1, zona: 'anillo', radio: 6, radioMin: 2.5, peso: 0.45 },
    golpe_suelo: { lejos: true, min: -2.55, max: 4.5, aviso: 0.8, dano: 1, zona: 'franja', ancho: 1.15, imparable: true, espera: 6 },
  },
  viejo_ambar: {
    hachazo: { cerca: true, min: 0, max: 0.4, aviso: 0.78, dano: 1.0, zona: 'franja', ancho: 0.9, largo: 3.6, peso: 1 },
    raices: { lejos: true, min: -2.2, max: 5.5, aviso: 1.05, dano: 1.0, zona: 'franja', ancho: 0.95, largo: 6.6, espera: 6.5, peso: 0.6 },
    enraizar: { lejos: true, min: -3.0, max: 12.0, aviso: 1.1, dano: 0, zona: 'aullido', radio: 2.8, espera: 11.0, peso: 0.4 },
  },
  perforador_geoda: {
    mazo: { cerca: true, min: 0, max: 0.45, aviso: 0.85, dano: 1.0, zona: 'circulo', radio: 2.4, peso: 1 },
    falla: { lejos: true, min: -2.0, max: 5.5, aviso: 1.1, dano: 1.0, zona: 'falla_v', ancho: 0.85, largo: 6.2, espera: 6.0, peso: 0.52 },
    carrera: { lejos: true, min: -2.0, max: 7.5, aviso: 0.95, dano: 1.2, zona: 'franja', ancho: 1.15, largo: 8.5, imparable: true, espera: 7.5, peso: 0.48 },
  },
  juez_campana: {
    lanzada: { cerca: true, min: 0, max: 0.8, aviso: 0.65, dano: 1.0, zona: 'franja', ancho: 0.72, largo: 4.4, peso: 0.55 },
    tanido: { cerca: true, min: 0, max: 1.8, aviso: 1.05, dano: 0.9, zona: 'circulo', radio: 4.8, empuja: 10, peso: 0.45 },
    embate: { lejos: true, min: -2.0, max: 6.5, aviso: 0.95, dano: 1.1, zona: 'franja', ancho: 1.05, largo: 7.2, espera: 6.8 },
  },
};
const SUB_SON: Record<string, { aviso: string; paso: string; golpe: Record<string, string>; muere: string }> = {
  garza_blanca: { aviso: 'gblanca_aviso', paso: 'gblanca_paso', golpe: { picotazo: 'gblanca_pico', aletazo: 'gblanca_ala', picado: 'gblanca_clavada' }, muere: 'gblanca_muere' },
  mastin_brasas: { aviso: 'mastin_aviso', paso: 'mastin_paso', golpe: { mordisco: 'mastin_mordisco', embestida: 'mastin_embestida', aullido: 'mastin_aullido' }, muere: 'mastin_muere' },
  confesor_pendulo: { aviso: 'confesor_aviso', paso: 'confesor_paso', golpe: { pendulo: 'confesor_voleo', barrido: 'confesor_voleo', golpe_suelo: 'confesor_suelo' }, muere: 'confesor_muere' },
  viejo_ambar: { aviso: 'viejo_aviso', paso: 'viejo_paso', golpe: { hachazo: 'viejo_hacha', raices: 'viejo_raices', enraizar: 'viejo_enraizar' }, muere: 'viejo_muere' },
  perforador_geoda: { aviso: 'perforador_aviso', paso: 'perforador_paso', golpe: { mazo: 'perforador_maza', falla: 'perforador_falla', carrera: 'perforador_choque' }, muere: 'perforador_muere' },
  juez_campana: { aviso: 'juez_aviso', paso: 'juez_paso', golpe: { lanzada: 'juez_embate', embate: 'juez_embate', tanido: 'juez_tanido' }, muere: 'juez_muere' },
};
/** luz propia para que se lean sobre el suelo: los oscuros llevan mas */
export const LUZ_BICHO: Record<string, number> = { errante: 0.24, sabueso: 0.42, acolito: 0.42, minero: 0.34, capataz: 0.34, guardian: 0.26, lenador: 0.24, talador: 0.24, garza: 0.2, garza_vieja: 0.2, garza_blanca: 0.2, mastin_brasas: 0.42, confesor_pendulo: 0.42, viejo_ambar: 0.26, perforador_geoda: 0.34, juez_campana: 0.28 };
/** farol y magia de cada orden de acolitos */
const ORDEN: Record<string, { el: Elemento; luz: number }> = { vigia_escarcha: { el: 'escarcha', luz: 0x6fc8ff }, acolito_inquisidor: { el: 'noche', luz: 0xb070ff } };
const ordenDe = (kind: string): { el: Elemento; luz: number } => ORDEN[kind] ?? { el: 'fuego', luz: 0xff5a3a };
/** Color principal del sprite por variante para el borde al deshacerse y las cenizas */
const TONO: Record<string, number> = {
  errante: 0x7ff0e6, errante_ceniza: 0xff9a52,
  sabueso: 0xff8c42, sabueso_tormenta: 0x5cc4ff,
  acolito: 0xff5a3a, vigia_escarcha: 0x6fc8ff, acolito_inquisidor: 0xb070ff,
  minero: 0x9a8cff, capataz: 0x9a8cff,
  guardian: 0x9fe8ff,
  lenador: 0xffa04a, talador: 0xffa04a,
  garza: 0xffa8cc, garza_vieja: 0xffa8cc,
  garza_blanca: 0xffa8cc, mastin_brasas: 0xff8c42, confesor_pendulo: 0x6fc8ff,
  viejo_ambar: 0xffa04a, perforador_geoda: 0xb078ff, juez_campana: 0x8ae0ff,
};
/** lo que brota del suelo: cuarzo, cuarzo morado de las minas, raices del bosque o sal */
const PUA: Record<string, number> = { minero: 0x7a68ff, capataz: 0x7a68ff, lenador: 0x7a5232, talador: 0x7a5232, garza: 0xff9cc4, garza_vieja: 0xff9cc4, garza_blanca: 0xff9cc4, viejo_ambar: 0xff9a30, perforador_geoda: 0xa778ff, juez_campana: 0x8ad8ff };
let brillo: THREE.Texture | null = null;
const HALO_GEO = new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2);
HALO_GEO.userData.shared = true;
const HALO_MATS = new Map<number, THREE.MeshBasicMaterial>();
function aseguraBrillo(): THREE.Texture {
  if (!brillo) {
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = c.height = 64;
    const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.4, 'rgba(255,255,255,.35)'); d.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = d; g.fillRect(0, 0, 64, 64);
    brillo = new THREE.CanvasTexture(c);
    brillo.userData.shared = true;
  }
  return brillo;
}
function matHalo(color: number): THREE.MeshBasicMaterial {
  let mat = HALO_MATS.get(color);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ map: aseguraBrillo(), color, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending });
    mat.userData.shared = true;
    HALO_MATS.set(color, mat);
  }
  return mat;
}
export function precalientaHaloBicho(): { tex: THREE.Texture; mat: THREE.MeshBasicMaterial } {
  return { tex: aseguraBrillo(), mat: matHalo(0xffffff) };
}
function halo(color: number): THREE.Mesh {
  const m = new THREE.Mesh(HALO_GEO, matHalo(color));
  m.renderOrder = 9;
  return m;
}

export function creaBicho(kind: string, escala: number, grupo: THREE.Group): { rig: BichoRig; talla: number; luz?: THREE.Mesh } | null {
  const f = figuraBicho(kind);
  if (!f) return null;
  const luz = f === 'acolito' ? halo(ordenDe(kind).luz) : undefined; // el farol alumbra el suelo sin costar una luz de verdad
  if (luz) grupo.add(luz);
  return { rig: new BichoRig(kind), talla: (escala * vistaBicho(f).alto) / 256, luz };
}

/** Tono de la voz de cada rival: las bestias pequeñas, agudas; los grandes, graves */
const TONO_RIVAL: Record<string, number> = { sabueso: 1.24, garza: 1.36, garza_vieja: 1.16, errante: 0.96, acolito: 1.07, minero: 0.88, capataz: 0.78, guardian: 0.72, lenador: 0.84, talador: 0.78 };
export const tonoRival = (kind: string): number => TONO_RIVAL[figuraBicho(kind) ?? ''] ?? 1;

/** Id del sonido propio de cada rival comun al soltar su golpe */
function idAtaque(f: string, qid: string): string {
  if (f === 'sabueso') return 'sabueso_mordisco';
  if (f === 'errante') return 'errante_golpe';
  if (f === 'acolito') return 'acolito_farol';
  if (f === 'minero' || f === 'capataz') return 'minero_mazo';
  if (f === 'guardian') return 'guardian_lanza';
  if (f === 'lenador' || f === 'talador') return 'lenador_hacha';
  if (f === 'garza' || f === 'garza_vieja') return qid === 'aletazo' ? 'garza_alas' : 'garza_pico';
  return 'espada_barrido_1';
}

/** Empieza un ataque si le toca. Devuelve true si ya esta avisando. */
export function eligeAtaqueBicho(this: JuramentoGame, e: LiveEnemy, dist: number, tapado: boolean): boolean {
  const b = e.bicho;
  if (!b || dist > e.arch.aggroRange) return false;
  if (esSubjefeBicho(e.arch.kind)) return eligeAtaqueSubjefe.call(this, e, dist, tapado);
  const f = figuraBicho(e.arch.kind)!, alcance = e.arch.attackRange, px = this.playerGroup.position.x, pz = this.playerGroup.position.z;
  let id = '', a: Ataque | undefined;
  if (dist <= alcance + 0.25 && e.cooldown <= 0) {
    const l = Object.entries(CERCA[f]).filter(([, q]) => dist <= alcance + q.max);
    let r = Math.random() * l.reduce((s, [, q]) => s + (q.peso ?? 1), 0);
    for (const [k, q] of l) if (!a && (r -= q.peso ?? 1) <= 0) { id = k; a = q; }
  } else if (!tapado && e.specialCooldown <= 0 && e.cooldown <= 0.5 && this.turnoBicho <= 0) {
    const l = Object.entries(LEJOS[f]).filter(([k, q]) => dist >= alcance + q.min && dist <= alcance + q.max && (k !== 'aullido' || this.enemies.some((o) => o !== e && !o.dead && !o.arch.isBoss && Math.hypot(o.x - e.x, o.z - e.z) < CORO && !hasStatus(o.statuses, 'haste'))));
    if (l.length) [id, a] = l[Math.floor(Math.random() * l.length)];
  }
  if (!a) return false;
  const lejos = id in LEJOS[f], mat = e.telegraphRing.material as THREE.MeshBasicMaterial;
  e.telegraphType = 'melee';
  // los de elite cargan a veces un golpe rojo que no se puede parar con el escudo
  e.unblockableTelegraph = Boolean(!lejos && e.arch.isElite && Math.random() < 0.25);
  e.telegraph = lejos ? a.aviso : e.arch.telegraphTime * a.aviso;
  const dx = px - e.x, dz = pz - e.z, d = Math.max(0.001, Math.hypot(dx, dz)), corto = id === 'salto' ? 0.75 : id === 'embate' ? 0.85 : 0;
  e.ataque = { id, dur: e.telegraph, x0: e.x, z0: e.z, tx: px - (dx / d) * corto, tz: pz - (dz / d) * corto, soltado: false };
  this.audio.suena('aviso_ataque');
  if (e.unblockableTelegraph) this.audio.suena('aviso_rojo');
  if (id === 'brote') { const l = Math.min(alcance + a.max + 1, d + 1.2); e.ataque.tx = e.x + (dx / d) * l; e.ataque.tz = e.z + (dz / d) * l; }
  if (lejos) {
    e.specialCooldown = a.espera! * e.cadenceMult * (0.85 + Math.random() * 0.4);
    this.turnoBicho = 0.75; // nunca dos a la vez
    if (id === 'conjuro') { this.magia.runas(px, pz, a.radio! * 2.15, ordenDe(e.arch.kind).el, a.aviso + 0.25); this.audio.suena('acolito_runas'); }
    if (id === 'aullido') this.audio.sfx('dodge', { volume: 0.3, rate: 0.6 });
  }
  mat.color.setHex(e.unblockableTelegraph ? 0xff1e2d : id === 'aullido' ? 0x7fe8e0 : lejos ? 0xff7a3c : 0xd94a4a);
  b.rig.preparar(id, Math.max(0.15, e.telegraph - b.rig.lib.clips[id].pega));
  return true;
}

function eligeAtaqueSubjefe(this: JuramentoGame, e: LiveEnemy, dist: number, tapado: boolean): boolean {
  const b = e.bicho!, kind = e.arch.kind, Q = SUB_ATAQUES[kind], son = SUB_SON[kind], f = figuraBicho(kind)!, alcance = e.arch.attackRange;
  if (!b || !Q || !son || dist > e.arch.aggroRange) return false;
  const px = this.playerGroup.position.x, pz = this.playerGroup.position.z;
  let id = '', a: AtaqueSub | undefined;
  const escoge = (l: [string, AtaqueSub][]): void => {
    if (!l.length) return;
    let r = Math.random() * l.reduce((n, [, q]) => n + (q.peso ?? 1), 0);
    for (const [k, q] of l) if (!a && (r -= q.peso ?? 1) <= 0) { id = k; a = q; }
    if (!a) { [id, a] = l[l.length - 1]; }
  };
  const cerca = Object.entries(Q).filter(([, q]) => q.cerca && dist <= alcance + q.max);
  if (e.cooldown <= 0 && cerca.length) escoge(cerca);
  else if (!tapado && e.specialCooldown <= 0 && e.cooldown <= 0.5 && this.turnoBicho <= 0) escoge(Object.entries(Q).filter(([, q]) => q.lejos && dist >= alcance + q.min && dist <= alcance + q.max));
  if (!a) return false;
  const lejos = Boolean(a.lejos), dx = px - e.x, dz = pz - e.z, d = Math.max(0.001, Math.hypot(dx, dz)), dirX = dx / d, dirZ = dz / d;
  e.telegraphType = 'melee';
  e.unblockableTelegraph = Boolean(a.imparable);
  e.telegraph = a.aviso;
  let tx = px, tz = pz;
  if (id === 'embestida') { tx = px - dirX * 0.85; tz = pz - dirZ * 0.85; }
  else if (id === 'golpe_suelo') { tx = e.x + dirX * (alcance + 1); tz = e.z + dirZ * (alcance + 1); }
  else if (a.largo) { tx = e.x + dirX * a.largo; tz = e.z + dirZ * a.largo; }
  e.ataque = { id, dur: e.telegraph, x0: e.x, z0: e.z, tx, tz, soltado: false, dirX, dirZ };
  if (!e.musicaSubjefe) { e.musicaSubjefe = true; this.audio.playBossPhaseBgm(1); }
  resuelveInicioAscenso(this, e);
  this.audio.suena(son.aviso, { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 });
  if (lejos) { e.specialCooldown = (a.espera ?? 6) * e.cadenceMult * (0.85 + Math.random() * 0.4); this.turnoBicho = 1.1; }
  const mat = e.telegraphRing.material as THREE.MeshBasicMaterial;
  mat.color.setHex(e.unblockableTelegraph ? 0xff1e2d : id === 'enraizar' ? 0xffb030 : a.zona === 'aullido' ? 0x7fe8e0 : 0xd94a4a);
  b.rig.preparar(id, Math.max(0.15, e.telegraph - b.rig.lib.clips[id].pega));
  return true;
}

/** Contraataque animado tras un parry de un enemigo comun */
export function contraataqueBicho(this: JuramentoGame, e: LiveEnemy): void {
  const b = e.bicho;
  if (!b) return;
  const f = figuraBicho(e.arch.kind);
  const id = esSubjefeBicho(e.arch.kind) ? Object.entries(SUB_ATAQUES[e.arch.kind] ?? {}).find(([, q]) => q.cerca)?.[0] ?? '' : f ? Object.keys(CERCA[f] ?? {})[0] : '';
  if (!id) return;
  const dx = this.playerGroup.position.x - e.x, dz = this.playerGroup.position.z - e.z, d = Math.max(0.001, Math.hypot(dx, dz));
  e.telegraph = 0.62;
  e.telegraphType = 'melee';
  e.unblockableTelegraph = false;
  if (esSubjefeBicho(e.arch.kind)) e.ultimoAtaque = id;
  e.ataque = { id, dur: 0.62, x0: e.x, z0: e.z, tx: this.playerGroup.position.x, tz: this.playerGroup.position.z, soltado: false, dirX: dx / d, dirZ: dz / d };
  (e.telegraphRing.material as THREE.MeshBasicMaterial).color.setHex(0xffb84c);
  b.rig.preparar(id, Math.max(0.15, 0.62 - b.rig.lib.clips[id].pega));
}

/** Marca en el suelo y movimiento mientras avisa. El aviso se cierra justo en el impacto. */
export function avisaBicho(this: JuramentoGame, e: LiveEnemy, dt: number): void {
  if (esSubjefeBicho(e.arch.kind)) { avisaSubjefe.call(this, e, dt); return; }
  const b = e.bicho!, q = e.ataque!, f = figuraBicho(e.arch.kind)!, a = LEJOS[f][q.id] ?? CERCA[f][q.id], pega = b.rig.lib.clips[q.id].pega, anillo = e.telegraphRing, R = e.arch.attackRange;
  if (!q.soltado && e.telegraph <= pega) {
    q.soltado = true;
    b.rig.soltar(q.id === 'salto' ? 0 : undefined);
    const rateGolpe = f === 'sabueso' || f.startsWith('garza') ? 1.35 : f === 'acolito' ? 0.95 : 0.78;
    if (q.id === 'aullido') this.audio.playSwordSfx('swoosh', { volume: 0, rate: rateGolpe });
    else this.audio.suena(idAtaque(f, q.id), { volume: 0.5, rate: Math.max(0.68, Math.min(1.42, rateGolpe)), jitter: 0.08, minGapMs: 45 }, () => this.audio.playSwordSfx('swoosh', { volume: 0.5, rate: rateGolpe }));
    if (q.id === 'salto' || q.id === 'embate') this.impactVfx.dust(e.x, e.z, q.tx >= e.x ? -1 : 1, 6);
    if (q.id === 'aullido') this.audio.suena('aullido', { volume: 0.8, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('aullido', { volume: 0.8 }));
  }
  if (q.id === 'salto' || q.id === 'embate') {
    if (q.id === 'embate' && q.soltado && Math.random() < dt * 40) this.impactVfx.dust(e.x, e.z, q.tx >= e.x ? -1 : 1, 1);
    if (q.soltado) {
      const k = Math.min(1, 1 - Math.max(0, e.telegraph) / pega);
      e.x = q.x0 + (q.tx - q.x0) * k;
      e.z = q.z0 + (q.tz - q.z0) * k;
      e.group.position.set(e.x, 0, e.z);
    } else { q.x0 = e.x; q.z0 = e.z; }
  }
  if (q.id === 'brote' || q.id === 'embate') { // la franja por donde correran los cristales o el escudo
    const l = Math.hypot(q.tx - e.x, q.tz - e.z);
    anillo.position.set((q.tx - e.x) / 2, 0.06, (q.tz - e.z) / 2);
    anillo.rotation.y = -Math.atan2(q.tz - e.z, q.tx - e.x);
    anillo.scale.set(l / 2, 1, a.radio!);
    if (q.id === 'brote' && Math.random() < dt * 30) { const u = Math.random(); this.magia.soltar('cuarzo', e.x + (q.tx - e.x) * u, 0.12, e.z + (q.tz - e.z) * u, 1, 0, 0.5, 0.4); }
  } else if (a.radio) {
    anillo.position.set(q.tx - e.x, 0.06, q.tz - e.z);
    anillo.scale.setScalar(a.radio);
  } else anillo.scale.setScalar(q.id === 'aullido' ? 0.8 * R : R + a.max);
  if (q.id === 'conjuro' && Math.random() < dt * 34) { const p = b.rig.punto('farol'); this.magia.acude(e.x + p.x * e.talla, p.y * e.talla, e.z, 1.1, ordenDe(e.arch.kind).luz, 'centinela'); }
}

function avisaSubjefe(this: JuramentoGame, e: LiveEnemy, dt: number): void {
  const b = e.bicho!, q = e.ataque!, Q = SUB_ATAQUES[e.arch.kind], a = Q[q.id], pega = b.rig.lib.clips[q.id].pega, anillo = e.telegraphRing, R = e.arch.attackRange;
  if (!a) return;
  const esCarga = q.id === 'picado' || q.id === 'embestida' || q.id === 'carrera' || q.id === 'embate';
  if (!q.soltado && e.telegraph <= pega) {
    q.soltado = true;
    b.rig.soltar(esCarga ? 0 : undefined);
    if (esCarga) this.impactVfx.dust(e.x, e.z, q.tx >= e.x ? -1 : 1, 6);
  }
  if (esCarga) {
    if (q.soltado) {
      const k = Math.min(1, 1 - Math.max(0, e.telegraph) / pega);
      const nx = q.x0 + (q.tx - q.x0) * k, nz = q.z0 + (q.tz - q.z0) * k;
      // Carrera y embate: el tramo entre cuadros no puede cruzar ni acabar en casilla solida
      const mz = this.currentZone?.mazmorra;
      if (mz && (q.id === 'carrera' || q.id === 'embate')) {
        const faroles = q.id === 'embate' && this.currentZone?.id === 'campanario_viento' ? mz.faroles : null;
        const parada = paraEnTramo(mz.solido, e.x, e.z, nx, nz, faroles);
        if (parada.tipo) {
          e.x = parada.x; e.z = parada.z; e.group.position.set(e.x, 0, e.z);
          if (parada.tipo === 'brasero') {
            const hitBraz = parada.farol!;
            applyStatus(e.statuses, 'stagger', 3.5);
            e.staggerGauge = 100;
            e.telegraph = 0;
            this.audio.suena('juez_escudo', { volume: 0.9, rate: 0.85, jitter: 0.05, minGapMs: 40 });
            this.shakeTimer = Math.max(this.shakeTimer, 0.26);
            const cupo = consumeCupoImpacto(e.x, e.z);
            if (cupo > 0.1) {
              this.impactVfx.ring(hitBraz.x, hitBraz.z - 0.5, 2.6, 0xff9a40);
              this.magia.soltar('fuego', hitBraz.x, 1.0, hitBraz.z - 0.5, escalaCantidad(14, cupo, 4), 0, 1.4, 1.5, 0.5);
            }
            this.spawnWorldFloatingText(e.x, 2.9, e.z, _t('combate.escarcha_fundida'), 'weak');
            b.rig.cancelar();
            recoge(e);
            e.cooldown = 1.2;
            return;
          }
          if (q.id === 'carrera') {
            e.abierto = 5.0;
            applyStatus(e.statuses, 'stagger', 5.0);
            e.staggerGauge = 100;
            e.telegraph = 0;
            this.audio.suena('perforador_choque', { volume: 0.9, rate: 1, jitter: 0.05, minGapMs: 40 });
            this.shakeTimer = Math.max(this.shakeTimer, 0.28);
            const cupo = consumeCupoImpacto(e.x, e.z);
            if (cupo > 0.1) this.impactVfx.shatter(e.x, 0.9, e.z, q.dirX ?? 1, 0, escalaCantidad(14, cupo, 4), 0xb078ff);
            this.spawnWorldFloatingText(e.x, 2.8, e.z, _t('combate.abierto'), 'weak');
            b.rig.cancelar();
            recoge(e);
            e.cooldown = 1.2;
            return;
          }
          // embate contra muro o pilar: se para en el ultimo punto libre y queda aturdido
          applyStatus(e.statuses, 'stagger', 3.5);
          e.staggerGauge = 100;
          e.telegraph = 0;
          this.audio.suena('juez_escudo', { volume: 0.9, rate: 0.85, jitter: 0.05, minGapMs: 40 });
          this.shakeTimer = Math.max(this.shakeTimer, 0.26);
          b.rig.cancelar();
          recoge(e);
          e.cooldown = 1.2;
          return;
        }
        e.x = nx; e.z = nz; e.group.position.set(e.x, 0, e.z);
      } else {
        e.x = nx;
        e.z = nz;
        e.group.position.set(e.x, 0, e.z);
      }
      if ((q.id === 'embestida' || q.id === 'carrera' || q.id === 'embate') && Math.random() < dt * 32) this.impactVfx.dust(e.x, e.z, q.tx >= e.x ? -1 : 1, 1);
    } else {
      q.x0 = e.x; q.z0 = e.z;
      if (a.largo && q.dirX !== undefined && q.dirZ !== undefined) {
        q.tx = e.x + q.dirX * a.largo;
        q.tz = e.z + q.dirZ * a.largo;
      }
    }
  }
  if (q.id === 'picado') {
    anillo.position.set(q.tx - e.x, 0.06, q.tz - e.z);
    anillo.rotation.y = 0;
    anillo.scale.setScalar(a.radio ?? 1.15);
    if (e.telegraphRing2) e.telegraphRing2.visible = false;
  } else if (a.zona === 'falla_v') {
    const L = a.largo ?? 6.2, ang0 = Math.atan2(q.dirZ ?? 0, q.dirX ?? 1), w = a.ancho ?? 0.85;
    const a1 = ang0 - ANG_FALLA, a2 = ang0 + ANG_FALLA;
    colocaFormaFranja(anillo, formaFranja(q.x0, q.z0, q.x0 + Math.cos(a1) * L, q.z0 + Math.sin(a1) * L, w), e.x, e.z);
    let r2 = e.telegraphRing2;
    if (!r2) {
      r2 = new THREE.Mesh(anillo.geometry, anillo.material);
      r2.renderOrder = anillo.renderOrder;
      e.group.add(r2);
      e.telegraphRing2 = r2;
    }
    r2.visible = anillo.visible;
    colocaFormaFranja(r2, formaFranja(q.x0, q.z0, q.x0 + Math.cos(a2) * L, q.z0 + Math.sin(a2) * L, w), e.x, e.z);
  } else if (a.zona === 'franja') {
    colocaFormaFranja(anillo, franjaDe(q, a.ancho ?? 1.15), e.x, e.z);
    if (e.telegraphRing2) e.telegraphRing2.visible = false;
  } else if (a.zona === 'aullido') {
    anillo.position.set(0, 0.06, 0);
    anillo.rotation.y = 0;
    anillo.scale.setScalar(a.radio ?? 0.8 * R);
    if (e.telegraphRing2) e.telegraphRing2.visible = false;
  } else {
    anillo.position.set(0, 0.06, 0);
    anillo.rotation.y = 0;
    anillo.scale.setScalar(a.radio ?? R);
    if (a.radioMin) marcaHueco(anillo, a.radioMin / (a.radio ?? R));
    if (e.telegraphRing2) e.telegraphRing2.visible = false;
  }
}
/** Segundo círculo dentro del aviso: hasta ahí llega el hueco donde el golpe no alcanza */
function marcaHueco(anillo: THREE.Mesh, k: number): void {
  let h = anillo.children[0] as THREE.Mesh | undefined;
  if (!h) { h = new THREE.Mesh(anillo.geometry, anillo.material); h.renderOrder = anillo.renderOrder; anillo.add(h); }
  h.visible = true;
  h.scale.setScalar(k);
}

function recoge(e: LiveEnemy): void {
  e.ataque = undefined;
  e.telegraphRing.position.set(0, 0.06, 0);
  e.telegraphRing.rotation.y = 0;
  e.telegraphRing.scale.setScalar(e.arch.attackRange);
  if (e.telegraphRing.children[0]) e.telegraphRing.children[0].visible = false;
  if (e.telegraphRing2) e.telegraphRing2.visible = false;
}
function golpeaSubjefe(this: JuramentoGame, e: LiveEnemy, dist: number, estado: StatusType | undefined): void {
  const b = e.bicho!, q = e.ataque!, kind = e.arch.kind, Q = SUB_ATAQUES[kind], a = Q?.[q.id], son = SUB_SON[kind];
  if (!b || !q || !a || !son) return;
  const V = this.impactVfx, m = this.magia, pp = this.playerGroup.position, R = Math.random, lado = b.rig.mira, z = e.z + 0.15;
  const x0 = q.x0, z0 = q.z0, dirX = q.dirX ?? (lado >= 0 ? 1 : -1), dirZ = q.dirZ ?? 0;
  const px = pp.x, pz = pp.z;
  const empuja = (v: number): void => { const d = Math.max(0.2, Math.hypot(pp.x - e.x, pp.z - e.z)); if (this.playerRecoilTimer > 0 || this.invulnTimer > 0) { this.playerKbVx += ((pp.x - e.x) / d) * v; this.playerKbVz += ((pp.z - e.z) / d) * v; } };
  const enZona = (): boolean => {
    if (a.zona === 'aullido') return false;
    if (a.zona === 'circulo') {
      const cx = q.id === 'picado' ? q.tx : e.x, cz = q.id === 'picado' ? q.tz : e.z;
      return Math.hypot(px - cx, pz - cz) <= (a.radio ?? 1.15) + 0.25;
    }
    if (a.zona === 'anillo') { const d = Math.hypot(px - e.x, pz - e.z); return d >= (a.radioMin ?? 0) - 0.25 && d <= (a.radio ?? 1) + 0.25; }
    if (a.zona === 'franja') return enFormaFranja(franjaDe(q, a.ancho ?? 1.15), px, pz, 0.25);
    if (a.zona === 'falla_v') {
      const L = a.largo ?? 6.2, ang0 = Math.atan2(dirZ, dirX), w = a.ancho ?? 0.85;
      for (const sgn of [-1, 1]) {
        const ang = ang0 + sgn * ANG_FALLA;
        if (enFormaFranja(formaFranja(x0, z0, x0 + Math.cos(ang) * L, z0 + Math.sin(ang) * L, w), px, pz, 0.25)) return true;
      }
      return false;
    }
    const dx = px - x0, dz = pz - z0, d = Math.hypot(dx, dz), radio = (a.radio ?? e.arch.attackRange) + 0.25;
    if (d > radio) return false;
    if (d < 1e-3) return true;
    if (a.zona === 'semicirculo') return (dx * dirX + dz * dirZ) / d >= 0;
    return (dx * dirX + dz * dirZ) / d >= Math.cos(a.angulo ?? Math.PI / 4);
  };
  const pega = (): void => this.damagePlayer(e.scaledAtk * a.dano, estado, e.x, e.z, e, Boolean(a.imparable));
  const id = q.id;
  e.ultimoAtaque = id;
  e.unblockableTelegraph = false;
  e.cooldown = e.arch.attackCooldown * e.cadenceMult * (hasStatus(e.statuses, 'haste') ? 0.78 : 1);
  const golpeSon = son.golpe[id];
  if (golpeSon) this.audio.suena(golpeSon, { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 });
  recoge(e);
  if (id === 'picado' || id === 'embestida') {
    e.x = q.tx; e.z = q.tz; e.antesX = e.x; e.antesZ = e.z; e.group.position.set(e.x, 0, e.z);
  } else if (id === 'carrera' || id === 'embate') {
    // Al rematar se queda en el ultimo punto libre; nunca se teletransporta dentro de una casilla solida
    const mz = this.currentZone?.mazmorra;
    if (mz && mz.solido[casilla(e.z) * LADO + casilla(e.x)] !== 0) {
      const p = paraEnTramo(mz.solido, q.x0, q.z0, e.x, e.z, null);
      e.x = p.x; e.z = p.z;
    }
    e.antesX = e.x; e.antesZ = e.z; e.group.position.set(e.x, 0, e.z);
  }
  const cupo = consumeCupoImpacto(e.x, e.z);
  const p = b.rig.punto(kind === 'mastin_brasas' ? 'boca' : 'punta'), qx = e.x + p.x * e.talla, qy = 0.04 + p.y * e.talla;
  if (id === 'picado') {
    const col = PUA[kind] ?? 0x9ff0e6;
    V.ring(e.x, e.z, (a.radio ?? 1.15) * 2.1, col);
    for (const s of [-1, 1]) V.dust(e.x, e.z, s, 6);
    m.soltar('cuarzo', e.x, 0.3, z, 14, 0, 1.6, 1.7, 0.5);
    for (let i = 0; i < 4; i++) { const g = R() * 6.283; m.pico(e.x + Math.cos(g) * 0.6, e.z + Math.sin(g) * 0.45, 0.45 + R() * 0.35, Math.cos(g), 'cuarzo', 0.02 * i, 0.6, col); }
    this.shakeTimer = Math.max(this.shakeTimer, 0.16);
    const mz = this.currentZone?.mazmorra;
    const crust = mz?.piezas.find((pz2) => pz2.tipo === 'q' && Math.abs(pz2.x - e.x) < 1 && Math.abs(pz2.z - e.z) < 1);
    if (crust) {
      crust.golpes = 2; crust.g.visible = false; crust.espera = 0;
      V.shatter(e.x, 0.2, e.z, lado, 0.3, 12, 0xf0e2dc);
      applyStatus(e.statuses, 'stagger', 3.0);
      e.staggerGauge = 100;
      b.rig.cancelar();
    }
    if (enZona()) pega();
  } else if (id === 'aletazo') {
    V.crescent(e.x + lado * 0.4, 1, z, lado, 1.6, -1.2, 1.2, 0xe6eef4, 0.4);
    for (const s of [-0.5, 0, 0.5]) V.dust(e.x + lado * 0.8, e.z + s, lado, 5);
    if (enZona()) { pega(); empuja(a.empuja ?? 8); }
  } else if (id === 'picotazo') {
    V.crescent(qx - lado * 0.35, qy, z, lado, 0.7, -0.5, 0.5, 0xffd8e6, 0.3);
    V.shatter(qx, qy, z, lado * 0.6, 0.2, 5, 0xffb6d2);
    if (enZona()) pega();
  } else if (id === 'mordisco') {
    V.crescent(qx + lado * 0.1, qy, z, lado, 0.7, -1.1, 1.1, 0xbff6ff);
    m.soltar('cuarzo', qx, qy, z, 6, lado * 0.6, 0.6);
    if (enZona()) pega();
  } else if (id === 'embestida') {
    V.ring(e.x + lado * 0.6, e.z, 2.4, 0xffa64a);
    V.crescent(e.x + lado * 0.5, 1, z, lado, 1.2, -0.9, 0.9, 0xd8f4ff);
    m.soltar('fuego', e.x + lado * 0.8, 1, z, 16, lado * 0.8, 0.8, 1.5, 0.4);
    for (const s of [-1, 1]) V.dust(e.x + lado * 0.4, e.z, s, 5);
    this.shakeTimer = Math.max(this.shakeTimer, 0.14);
    if (enZona()) { pega(); empuja(7); }
  } else if (id === 'aullido') {
    e.aulla = 0;
    // nunca mas de cuatro sabuesos vivos a la vez
    const vivos = this.enemies.filter((o) => !o.dead && o.arch.kind === 'sabueso').length;
    for (let i = 0; i < Math.min(2, 4 - vivos); i++) {
      const [fx, fz] = this.sueloLibre(e.x + (i === 0 ? -1.8 : 1.8), e.z + (i === 0 ? 0.8 : -0.8));
      this.spawnEnemy(`aullido_${e.id}_${i}_${Math.floor(R() * 1e6)}`, 'sabueso', fx, fz);
      const o = this.enemies[this.enemies.length - 1];
      if (o) { o.hp = o.maxHp = Math.round(25 * potencia(o.nivel)); o.cooldown = 0.6; }
    }
    applyStatus(e.statuses, 'haste', 5);
    for (const o of this.enemies) if (!o.dead && !o.arch.isBoss && Math.hypot(o.x - e.x, o.z - e.z) < CORO) applyStatus(o.statuses, 'haste', 5);
  } else if (id === 'pendulo') {
    V.crescent(e.x + lado * 0.5, 1.2, z, lado, 1.8, -1.3, 1.3, 0x9ee8ff, 0.4);
    for (const s of [-0.6, 0, 0.6]) V.dust(e.x + lado * 0.8, e.z + s, lado, 4);
    m.soltar('escarcha', qx, 0.6, z, 18, lado * 0.8, 1.4, 1.8, 0.5);
    if (enZona()) pega();
  } else if (id === 'barrido') {
    V.crescent(e.x + lado * 0.15, 0.95, z, lado, 1.8, -2.2, 1.5, 0xbfefff, 0.45);
    for (const s of [-0.9, 0, 0.9]) V.dust(e.x + s, e.z, lado, 4);
    m.soltar('escarcha', qx, 0.25, z, 14, lado * 0.4, 0.4, 1.2, 0.5);
    if (enZona()) pega();
  } else if (id === 'golpe_suelo') {
    const cx = e.x + dirX * (e.arch.attackRange + 1) * 0.55, cz = e.z + dirZ * (e.arch.attackRange + 1) * 0.55;
    V.crescent(cx, 1.1, z, lado, 1.6, 1.4, -0.75, 0x9ee8ff);
    V.ring(cx, cz, 2.2, 0x9ee8ff);
    V.shatter(cx, 0.2, cz, lado, 0, 12, 0xbfefff);
    for (const s of [-0.8, 0, 0.8]) m.pico(cx + s * 0.6, cz, 1.35 + R() * 0.4, dirX, 'escarcha', 0.02 * (s + 1), 0.6, 0xbfefff);
    m.soltar('escarcha', cx, 0.4, cz, 18, dirX * 0.4, 1.4, 1.8, 0.5);
    for (const s of [-1, 1]) V.dust(cx, cz, s, 5);
    this.shakeTimer = Math.max(this.shakeTimer, 0.18);
    if (enZona()) pega();
  } else if (id === 'hachazo') {
    V.crescent(e.x + dirX * 1.4, 1.15, z, lado, 1.7, 1.4, -0.75, 0xffdcae);
    if (cupo > 0.1) {
      V.dust(qx, e.z, lado, escalaCantidad(6, cupo, 2));
      V.shatter(qx, 0.2, z, dirX * 0.4, 0.25, escalaCantidad(10, cupo, 3), 0x8a6a48);
    }
    this.shakeTimer = Math.max(this.shakeTimer, 0.16);
    if (enZona()) pega();
  } else if (id === 'raices') {
    const L = a.largo ?? 6.6;
    if (cupo > 0.1) {
      for (let i = 0; i < escalaCantidad(8, cupo, 3); i++) {
        const u = 0.16 + (0.84 * i) / 7;
        m.pico(x0 + dirX * L * u, z0 + dirZ * L * u, 0.8 + u * 0.7, dirX, 'cuarzo', i * 0.03, 0.85, 0x7a5232, 0.48);
      }
      V.dust(x0 + dirX * 1.8, z0 + dirZ * 1.8, lado, escalaCantidad(6, cupo, 2));
    }
    this.shakeTimer = Math.max(this.shakeTimer, 0.16);
    if (enZona()) pega();
  } else if (id === 'enraizar') {
    e.enraizando = 4.0;
    e.enraizarTick = 0;
    V.ring(e.x, e.z, 3.2, 0xffb030);
    if (cupo > 0.1) m.soltar('fuego', e.x, 0.6, z, escalaCantidad(14, cupo, 4), 0, 1.4, 1.4, 0.5);
  } else if (id === 'mazo') {
    V.ring(e.x, e.z, (a.radio ?? 2.4) * 2.0, 0xa778ff);
    if (cupo > 0.1) {
      for (let i = 0; i < escalaCantidad(5, cupo, 2); i++) {
        const g = (i / 5) * 6.283;
        m.pico(e.x + Math.cos(g) * 1.2, e.z + Math.sin(g) * 1.2, 0.7 + R() * 0.35, Math.cos(g), 'cuarzo', 0.02 * i, 0.7, 0xa778ff);
      }
      for (const s of [-1, 1]) V.dust(e.x, e.z, s, escalaCantidad(5, cupo, 2));
    }
    this.shakeTimer = Math.max(this.shakeTimer, 0.2);
    if (enZona()) pega();
  } else if (id === 'falla') {
    const L = a.largo ?? 6.2, ang0 = Math.atan2(dirZ, dirX);
    if (cupo > 0.1) {
      for (const sgn of [-1, 1]) {
        const ang = ang0 + sgn * ANG_FALLA, sx = Math.cos(ang), sz = Math.sin(ang);
        for (let i = 0; i < escalaCantidad(6, cupo, 2); i++) {
          const u = 0.2 + (0.8 * i) / 5;
          m.pico(x0 + sx * L * u, z0 + sz * L * u, 0.65 + u * 0.75, sx, 'cuarzo', i * 0.03, 0.85, 0xa778ff);
        }
      }
    }
    this.shakeTimer = Math.max(this.shakeTimer, 0.18);
    if (enZona()) pega();
  } else if (id === 'carrera') {
    V.ring(e.x, e.z, 2.8, 0xb078ff);
    if (cupo > 0.1) {
      V.shatter(e.x, 0.9, z, dirX * 0.6, 0.2, escalaCantidad(12, cupo, 4), 0xb078ff);
      for (const s of [-1, 1]) V.dust(e.x, e.z, s, escalaCantidad(5, cupo, 2));
    }
    this.shakeTimer = Math.max(this.shakeTimer, 0.2);
    if (enZona()) { pega(); empuja(9); }
  } else if (id === 'lanzada') {
    V.crescent(e.x + dirX * 1.9, 1.15, z, lado, 1.1, -0.45, 0.45, 0xd8f4ff, 0.35);
    if (cupo > 0.1) m.soltar('escarcha', qx, qy, z, escalaCantidad(10, cupo, 3), dirX * 0.8, 0.4);
    if (enZona()) pega();
  } else if (id === 'embate') {
    V.ring(e.x + dirX * 0.5, e.z + dirZ * 0.5, 2.5, 0x8ad8ff);
    if (cupo > 0.1) {
      m.soltar('escarcha', e.x + dirX * 0.7, 1.0, z, escalaCantidad(14, cupo, 4), dirX * 0.7, 0.8, 1.4, 0.4);
      for (const s of [-1, 1]) V.dust(e.x, e.z, s, escalaCantidad(4, cupo, 2));
    }
    this.shakeTimer = Math.max(this.shakeTimer, 0.16);
    if (enZona()) { pega(); empuja(8); }
  } else if (id === 'tanido') {
    // Dos ondas expansivas que empujan y aplican Silencio
    V.ring(e.x, e.z, (a.radio ?? 4.8) * 1.1, 0x8ad8ff);
    V.ring(e.x, e.z, (a.radio ?? 4.8) * 2.0, 0xc8ecff);
    if (cupo > 0.1) m.soltar('escarcha', e.x, 1.0, z, escalaCantidad(18, cupo, 5), 0, 1.3, 1.9, 0.6);
    this.shakeTimer = Math.max(this.shakeTimer, 0.22);
    if (enZona()) { pega(); empuja(a.empuja ?? 10); }
  }
}

/** El impacto */
export function golpeaBicho(this: JuramentoGame, e: LiveEnemy, dist: number, estado: StatusType | undefined): void {
  if (esSubjefeBicho(e.arch.kind)) { golpeaSubjefe.call(this, e, dist, estado); return; }
  const b = e.bicho!, q = e.ataque!, f = figuraBicho(e.arch.kind)!, a = LEJOS[f][q.id] ?? CERCA[f][q.id], rojo = e.unblockableTelegraph, V = this.impactVfx, m = this.magia;
  const lado = b.rig.mira, z = e.z + 0.15, p = b.rig.punto(f === 'sabueso' ? 'boca' : 'punta'), qx = e.x + p.x * e.talla, qy = 0.04 + p.y * e.talla, pp = this.playerGroup.position, R = Math.random, { el, luz } = ordenDe(e.arch.kind);
  const empuja = (v: number): void => { const d = Math.max(0.2, Math.hypot(pp.x - e.x, pp.z - e.z)); if (this.playerRecoilTimer > 0 || this.invulnTimer > 0) { this.playerKbVx += ((pp.x - e.x) / d) * v; this.playerKbVz += ((pp.z - e.z) / d) * v; } };
  const pega = (): void => this.damagePlayer(e.scaledAtk * a.dano, estado, e.x, e.z, e, rojo);
  e.unblockableTelegraph = false;
  e.cooldown = e.arch.attackCooldown * e.cadenceMult * (hasStatus(e.statuses, 'haste') ? 0.78 : 1);
  recoge(e);
  if (q.id === 'embate') {
    e.x = q.tx; e.z = q.tz;
    e.antesX = e.x; e.antesZ = e.z;
    e.group.position.set(e.x, 0, e.z);
    V.ring(e.x + lado * 0.6, e.z, 2.2, 0xbfeaff);
    V.crescent(e.x + lado * 0.5, 1, z, lado, 1.1, -0.9, 0.9, 0xd8f4ff);
    m.soltar('escarcha', e.x + lado * 0.8, 1, z, 16, lado * 0.8, 0.8, 1.5, 0.4);
    for (const s of [-1, 1]) V.dust(e.x + lado * 0.4, e.z, s, 5);
    this.shakeTimer = Math.max(this.shakeTimer, 0.14);
    this.audio.suena('guardian_embate', { volume: 0.7, rate: 0.6, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('block', { volume: 0.7, rate: 0.6 }));
    if (Math.hypot(pp.x - e.x, pp.z - e.z) < a.radio! + 0.25) { pega(); empuja(7); }
  } else if (q.id === 'salto') {
    e.x = q.tx; e.z = q.tz;
    e.antesX = e.x; e.antesZ = e.z;
    e.group.position.set(e.x, 0, e.z);
    V.ring(e.x, e.z, a.radio! * 2.1, PUA[f] ?? 0x9ff0e6);
    for (const s of [-1, 1]) V.dust(e.x, e.z, s, 6);
    m.soltar(PUA[f] ? 'acero' : 'cuarzo', e.x, 0.3, z, 14, 0, 1.6, 1.7, 0.5);
    for (let i = 0; i < 4; i++) { const g = R() * 6.283; m.pico(e.x + Math.cos(g) * 0.6, e.z + Math.sin(g) * 0.45, 0.45 + R() * 0.35, Math.cos(g), 'cuarzo', 0.02 * i, 0.6, PUA[f]); }
    this.audio.suena('bestia_caida', { volume: 0.6, rate: 0.7, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('hit', { volume: 0.6, rate: 0.7 }));
    if (Math.hypot(pp.x - e.x, pp.z - e.z) < a.radio! + 0.25) pega();
  } else if (q.id === 'aullido') {
    e.aulla = 0;
    for (const o of this.enemies) if (!o.dead && !o.arch.isBoss && Math.hypot(o.x - e.x, o.z - e.z) < CORO) { applyStatus(o.statuses, 'haste', 5); if (o !== e) m.soltar('cuarzo', o.x, 1, o.z + 0.2, 8, 0, 1.4, 1, 0.5); }
  } else if (q.id === 'brote') {
    e.brote = { x0: e.x, z0: e.z, tx: q.tx, tz: q.tz, t: 0, n: 0, dado: false };
    V.dust(qx, e.z, lado, 7);
    this.shakeTimer = Math.max(this.shakeTimer, 0.12);
    const idSuelo = RAIZ.has(f) ? 'raices_suelo' : 'cristales_suelo';
    this.audio.suena(idSuelo, { volume: 0.7, rate: 0.6, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('hit', { volume: 0.7, rate: 0.6 }));
  } else if (q.id === 'conjuro') {
    if (el === 'fuego') {
      m.columna(q.tx, q.tz + 0.05, 2.9);
      for (const s of [-0.8, 0.8]) m.columna(q.tx + s, q.tz - 0.15, 1.9, 0.08, false);
      m.soltar('fuego', q.tx, 0.5, q.tz, 26, 0, 2.2, 2, 0.8);
    } else m.remate(el, q.tx, q.tz, lado, 0);
    this.audio.suena('acolito_conjuro', { volume: 0.82, rate: 0.8, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('spell', { rate: 0.8 }));
    if (Math.hypot(pp.x - q.tx, pp.z - q.tz) < a.radio! + 0.2) pega();
  } else {
    if (q.id === 'mordisco') { V.crescent(qx + lado * 0.1, qy, z, lado, 0.6, -1.1, 1.1, 0xbff6ff); m.soltar('cuarzo', qx, qy, z, 6, lado * 0.6, 0.6); }
    else if (q.id === 'picazo') { V.crescent(e.x + lado * 0.6, 1.2, z, lado, 1.45, 1.3, -0.75, rojo ? 0xff5a4a : 0xe8dcc0); V.dust(qx, e.z, lado, 6); V.shatter(qx, 0.2, z, lado * 0.4, 0.2, 7, 0x8a8178); }
    else if (q.id === 'barrido') { V.crescent(e.x + lado * 0.15, 0.95, z, lado, 1.7, -1.7, 1.2, 0xe8dcc0, 0.45); V.dust(e.x + lado * 0.9, e.z, lado, 6); }
    else if (q.id === 'mazazo') { V.crescent(e.x + lado * 0.5, 1.2, z, lado, 1.6, 1.5, -0.6, luz); m.soltar(el, qx, 0.4, z, 22, lado * 0.5, 1.6, 1.9, 0.35); m.marca(qx, e.z, 2, el); V.ring(qx, e.z, 2, luz); }
    else if (q.id === 'mazo') {
      V.crescent(e.x + lado * 0.55, 1.2, z, lado, 1.7, 1.5, -0.7, rojo ? 0xff5a4a : 0xb4a6ff);
      for (const s of [-1, 1]) V.dust(qx, e.z, s, 5);
      for (let i = 0; i < 5; i++) { const g = R() * 6.283; m.pico(qx + Math.cos(g) * 0.5, e.z + Math.sin(g) * 0.4, 0.4 + R() * 0.45, Math.cos(g), 'cuarzo', 0.02 * i, 0.7, PUA[f]); }
      this.shakeTimer = Math.max(this.shakeTimer, 0.14);
    } else if (q.id === 'gancho') { V.crescent(e.x + lado * 0.5, 0.95, z, lado, 1.5, -1.4, 0.8, 0xb4a6ff); V.shatter(qx, qy, z, lado * 0.5, 0.6, 8, 0x9a8cff); }
    else if (q.id === 'estocada') { V.crescent(qx - lado * 0.5, qy, z, lado, 0.85, -0.45, 0.45, rojo ? 0xff5a4a : 0xe4f6ff, 0.35); m.soltar('escarcha', qx, qy, z, 10, lado * 0.9, 0.3); }
    else if (q.id === 'tajo') { V.crescent(e.x + lado * 0.6, 1.2, z, lado, 1.7, 1.4, -0.75, rojo ? 0xff5a4a : 0xc8ecff); V.dust(qx, e.z, lado, 6); m.soltar('escarcha', qx, 0.3, z, 14, lado * 0.4, 1.2, 1.5, 0.35); m.marca(qx, e.z, 1.7, 'escarcha'); }
    else if (q.id === 'hachazo') { V.crescent(e.x + lado * 0.6, 1.2, z, lado, 1.6, 1.4, -0.75, rojo ? 0xff5a4a : 0xffdcae); V.dust(qx, e.z, lado, 7); V.shatter(qx, 0.2, z, lado * 0.4, 0.3, 10, 0x8a6a48); this.shakeTimer = Math.max(this.shakeTimer, 0.1); }
    else if (q.id === 'siega') { V.crescent(e.x + lado * 0.2, 0.95, z, lado, 1.8, -1.7, 1.2, rojo ? 0xff5a4a : 0xffe2bc, 0.45); V.dust(e.x + lado * 0.9, e.z, lado, 5); }
    else if (q.id === 'picotazo') { V.crescent(qx - lado * 0.35, qy, z, lado, 0.6, -0.5, 0.5, rojo ? 0xff5a4a : 0xffd8e6, 0.3); V.shatter(qx, qy, z, lado * 0.6, 0.2, 5, 0xffb6d2); }
    else if (q.id === 'aletazo') { V.crescent(e.x + lado * 0.4, 1, z, lado, 1.5, -1.2, 1.2, 0xe6eef4, 0.4); for (const s of [-0.5, 0, 0.5]) V.dust(e.x + lado * 0.8, e.z + s, lado, 5); }
    else { V.crescent(e.x + lado * 0.55, 0.95, z, lado, 1.35, -1.3, 0.75, luz); m.soltar(el, qx, qy, z, 16, lado * 0.8, 1.4, 1.6, 0.35); }
    if (dist <= e.arch.attackRange + a.max + 0.8) { pega(); if (q.id === 'aletazo') empuja(8); }
  }
}

/** Golpear al que aulla le corta la llamada; al Mastin, si es un golpe fuerte, lo tambalea */
export function cortaAullido(this: JuramentoGame, e: LiveEnemy, fuerte = false): void {
  if (e.ataque?.id !== 'aullido' || e.telegraph <= 0) return;
  e.telegraph = 0;
  e.cooldown = Math.max(e.cooldown, 0.9);
  (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
  if (e.arch.kind === 'mastin_brasas') {
    e.ataque = undefined;
    e.telegraphRing.position.set(0, 0.06, 0);
    e.telegraphRing.rotation.y = 0;
    e.telegraphRing.scale.setScalar(e.arch.attackRange);
    e.bicho?.rig.cancelar();
    if (fuerte) {
      applyStatus(e.statuses, 'stagger', getStatusDurationDefault('stagger'));
      e.staggerGauge = 100;
    }
  }
}

/** Los cristales corren por el suelo y golpean cuando llegan a Sela, no antes */
const RAIZ = new Set(['lenador', 'talador']);
function corre(j: JuramentoGame, e: LiveEnemy, dt: number): void {
  const w = e.brote!, N = 11, f = figuraBicho(e.arch.kind)!, a = LEJOS[f].brote, DURA = f in PUA ? 0.62 : 0.5;
  w.t += dt;
  const dx = w.tx - w.x0, dz = w.tz - w.z0, l = Math.max(0.01, Math.hypot(dx, dz)), k = w.t / DURA, R = Math.random;
  while (w.n < N && w.n / N <= k) {
    const u = 0.16 + (0.84 * w.n) / (N - 1);
    j.magia.pico(w.x0 + dx * u + (R() - 0.5) * 0.3, w.z0 + dz * u + (R() - 0.5) * 0.4, 0.6 + u * 0.75 + R() * 0.25, dx / l, 'cuarzo', 0, 0.85, PUA[f], RAIZ.has(f) ? 0.5 : 1);
    if (RAIZ.has(f)) for (let i = 0; i < 2; i++) j.magia.pico(w.x0 + dx * u + (R() - 0.5) * 0.7, w.z0 + dz * u + (R() - 0.5) * 0.6, 0.9 + u * 0.6 + R() * 0.5, (R() - 0.5) * 3, 'cuarzo', R() * 0.05, 0.9, i ? 0x5e4028 : 0x8f6a44, 0.42);
    if (f in PUA) j.impactVfx.dust(w.x0 + dx * u, w.z0 + dz * u, R() < 0.5 ? -1 : 1, 1);
    w.n++;
  }
  const p = j.playerGroup.position, s = ((p.x - w.x0) * dx + (p.z - w.z0) * dz) / l, fuera = Math.abs((p.x - w.x0) * dz - (p.z - w.z0) * dx) / l, frente = l * k;
  if (!w.dado && s > 0.3 && s < l + 0.3 && fuera < a.radio! + 0.2 && frente >= s - 0.3 && frente <= s + 1.3) {
    w.dado = true;
    if (!e.dead) j.damagePlayer(e.scaledAtk * a.dano, e.arch.inflictsStatus, w.x0, w.z0, e);
    j.magia.soltar('cuarzo', p.x, 0.6, p.z, 14, (dx / l) * 0.4, 1.8, 1.6, 0.4);
  }
  if (w.t > DURA + 0.2) e.brote = undefined;
}

/** El Guardian y el Juez de la Campana van tapados con su escudo mientras no atacan ni estan aturdidos */
const cubierto = (e: LiveEnemy, dist = 0): boolean => (figuraBicho(e.arch.kind) === 'guardian' || e.arch.kind === 'juez_campana') && !e.dead && !e.ataque && dist < (e.arch.kind === 'juez_campana' ? 9 : 5) && !hasStatus(e.statuses, 'stagger') && !hasStatus(e.statuses, 'frozen');

/** El escudo del Guardian/Juez para los golpes de frente; el Perforador reduce a la mitad de frente salvo cuando esta abierto. Devuelve el dano que pasa. */
export function paraEscudo(this: JuramentoGame, e: LiveEnemy, dano: number, fuego: boolean, rompe: boolean): number {
  if (!e.bicho) return dano;
  const deFrente = (this.playerGroup.position.x - e.x) * e.bicho.rig.mira >= -0.3;
  if (e.arch.kind === 'perforador_geoda') {
    if (!deFrente || (e.abierto ?? 0) > 0 || hasStatus(e.statuses, 'stagger') || hasStatus(e.statuses, 'frozen')) return dano;
    const x = e.x + e.bicho.rig.mira * 0.65;
    this.impactVfx.shatter(x, 1.1, e.z + 0.2, e.bicho.rig.mira * 0.5, 0.4, 4, 0xa778ff);
    return Math.round(dano * 0.5);
  }
  if (!cubierto(e) || !deFrente) return dano;
  const esJuez = e.arch.kind === 'juez_campana';
  if (rompe) { e.staggerGauge = Math.min(99, e.staggerGauge + 30); this.audio.suena(esJuez ? 'juez_escudo' : 'guardian_guardia_rota'); return dano; }
  const x = e.x + e.bicho.rig.mira * 0.55;
  e.staggerGauge = Math.min(99, e.staggerGauge + (fuego ? 16 : 9));
  this.audio.suena(esJuez ? 'juez_escudo' : 'guardian_escudo', { volume: 0.6, rate: 0.95, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('block', { volume: 0.6, rate: 0.95 }));
  this.impactVfx.shatter(x, 1.1, e.z + 0.2, e.bicho.rig.mira * 0.5, 0.4, 5, 0xbfeaff);
  this.spawnWorldFloatingText(x, 2.4, e.z, 'ESCUDO', 'block');
  if (!this.avisoEscudo) { this.avisoEscudo = true; this.hud.toast(_t('juego.bichos.el_escudo_para_casi_todo'), 4); }
  return Math.round(dano * (fuego ? 0.6 : 0.35));
}

export function mataBicho(this: JuramentoGame, e: LiveEnemy, haciaX: number): void {
  const son = SUB_SON[e.arch.kind]?.muere;
  if (son) this.audio.suena(son, { volume: 0.85, rate: 1, jitter: 0.06, minGapMs: 40 });
  else this.audio.suena('rival_muerte', { rate: tonoRival(e.arch.kind), jitter: 0.09 });
  const b = e.bicho!;
  e.agonia = 0;
  recoge(e);
  b.rig.herir(haciaX, 1.4);
  b.rig.caer();
  for (const m of [e.telegraphRing, e.telegraphRing2, e.parryTellRing]) if (m) m.visible = false;
  e.statusParticles?.dispose();
  e.statusParticles = undefined;
}

/** Se desploma y el viento se lo lleva, mas deprisa que a un custodio */
function agonizaBicho(j: JuramentoGame, e: LiveEnemy, dt: number): void {
  const b = e.bicho!, antes = e.agonia!, t = (e.agonia = antes + dt), k = Math.max(0, Math.min(1, (t - 0.95) / 1.25)), mat = e.spriteMesh.material as THREE.MeshStandardMaterial, cz = cenizaDe(mat), f = figuraBicho(e.arch.kind)!, tono = TONO[e.arch.kind] ?? TONO[f];
  if (antes === 0) { cz.viento.value = e.x >= j.playerGroup.position.x ? 1 : -1; cz.color.value.setHex(tono); }
  cz.t.value = k;
  // el empujon del ultimo golpe
  if (Math.abs(e.kbVx) + Math.abs(e.kbVz) > 0.05) {
    const q = Math.exp(-7 * dt), z = j.currentZone?.bounds;
    e.x += e.kbVx * dt; e.z += e.kbVz * dt; e.kbVx *= q; e.kbVz *= q;
    if (z) { e.x = Math.max(z.minX, Math.min(z.maxX, e.x)); e.z = Math.max(z.minZ, Math.min(z.maxZ, e.z)); }
    e.group.position.set(e.x, 0, e.z);
  }
  mat.emissive.setHex(e.arch.tintHex ?? 0xffffff);
  mat.emissiveIntensity = LUZ_BICHO[f] + Math.max(0, 0.9 - t * 5);
  b.rig.update(dt, { metros: 0, dirX: 0 });
  for (const m of [e.spriteMesh, e.silhouetteMesh]) if (m) m.scale.set(e.talla, e.talla, 1);
  if (e.silhouetteMesh && t > 0.5) e.silhouetteMesh.visible = false;
  if (antes < 0.62 && t >= 0.62) for (const s of [-1, 1]) j.impactVfx.dust(e.x, e.z + 0.1, s, 4);
  if (k > 0.4) e.spriteMesh.castShadow = false;
  if (k > 0 && k < 0.85) {
    e.brasas = Math.min(4, (e.brasas ?? 0) + dt * 55);
    const l = f === 'sabueso' || f === 'mastin_brasas' ? ['lomo', 'cabeza', 'raiz', 'musloA'] : ['torso', 'cabeza', 'raiz', 'musloA'];
    while (e.brasas > 1) { e.brasas--; const p = b.rig.punto(l[Math.floor(Math.random() * 4)]); j.magia.ceniza(e.x + p.x * e.talla, 0.08 + (p.y + Math.random() * 0.15) * e.talla, e.z + 0.1, cz.viento.value, tono, 'centinela'); }
  }
  if (e.shadowMesh) e.shadowMesh.scale.setScalar(Math.max(0.01, 1 - k));
  if (b.luz) (b.luz.material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - k);
  if (k >= 1 && !e.brote) {
    j.scene.remove(e.group);
    b.rig.dispose();
    disposeObject(e.group);
    e.agonia = undefined;
  }
}

export function updateBichos(this: JuramentoGame, dt: number): void {
  this.turnoBicho = Math.max(0, this.turnoBicho - dt);
  const pp = this.playerGroup.position;
  for (const e of this.enemies) {
    const b = e.bicho;
    if (!b) continue;
    if (e.brote) corre(this, e, dt);
    if (e.dead) { if (e.agonia !== undefined) agonizaBicho(this, e, dt); continue; }
    if (e.specialCooldown > 0) e.specialCooldown -= dt;
    if (e.abierto && e.abierto > 0) e.abierto = Math.max(0, e.abierto - dt);
    if (e.enraizando && e.enraizando > 0) {
      e.enraizando = Math.max(0, e.enraizando - dt);
      e.enraizarTick = (e.enraizarTick ?? 0) + dt;
      if (e.enraizarTick >= 0.5) {
        e.enraizarTick -= 0.5;
        const cura = Math.round(e.maxHp * 0.02); // 4 % por segundo
        if (e.hp < e.maxHp) {
          e.hp = Math.min(e.maxHp, e.hp + cura);
          this.spawnWorldFloatingText(e.x, 2.7, e.z, `+${cura}`, 'cura');
        }
        const cupo = consumeCupoImpacto(e.x, e.z);
        if (cupo > 0.1) this.magia.soltar('fuego', e.x, 0.6, e.z, escalaCantidad(4, cupo, 1), 0, 1.0, 0.9, 0.35);
      }
    }
    if (e.ataque && e.telegraph <= 0) { recoge(e); b.rig.cancelar(); } // lo han interrumpido
    const metros = Math.hypot(e.x - e.antesX, e.z - e.antesZ), dx = pp.x - e.x, d = Math.hypot(dx, pp.z - e.z), helado = hasStatus(e.statuses, 'frozen');
    e.antesX = e.x;
    e.antesZ = e.z;
    const sonSub = SUB_SON[e.arch.kind];
    if (sonSub && !helado && !hasStatus(e.statuses, 'stagger') && !e.ataque && metros > 0) {
      e.pasoAcum = (e.pasoAcum ?? 0) + metros;
      const paso = b.rig.lib.zancada / 2;
      if (e.pasoAcum >= paso) { e.pasoAcum -= paso; this.audio.suena(sonSub.paso, { volume: 0.55, rate: 1, jitter: 0.06, minGapMs: 40 }); }
    }
    if (e.aulla !== undefined) {
      const n = Math.floor(e.aulla / 0.2);
      e.aulla += dt;
      if (Math.floor(e.aulla / 0.2) !== n) { this.impactVfx.ring(e.x, e.z, 2.4 + n * 1.5, 0x8ff0e8); this.magia.soltar('cuarzo', e.x, 1.1, e.z, 5, 0, 1.4, 1, 0.5); }
      if (e.aulla > 0.85) e.aulla = undefined;
    }
    if (d > 24) continue; // fuera de camara no hace falta moverle los huesos
    const mira = e.ataque ? e.ataque.tx - e.x : d <= e.arch.aggroRange ? dx : 0;
    b.rig.update(helado ? 0 : dt, { metros: e.ataque || Math.abs(e.kbVx) + Math.abs(e.kbVz) > 0.6 ? 0 : Math.min(metros, 0.3), dirX: Math.abs(mira) > 0.3 ? mira : 0, aturdido: hasStatus(e.statuses, 'stagger'), guardia: e.parryStanceTimer > 0 || cubierto(e, d) });
    if (b.luz) {
      const p = b.rig.punto('farol');
      b.luz.position.set(p.x * e.talla, 0.05, 0.25);
      (b.luz.material as THREE.MeshBasicMaterial).opacity = (e.ataque?.id === 'conjuro' ? 0.7 : 0.38) + Math.sin(this.relojJefe.value * 13 + e.antesX) * 0.04;
    }
    // el farol y las garras dejan estela al golpear
    if (e.ataque?.soltado && figuraBicho(e.arch.kind) === 'acolito' && e.ataque.id !== 'conjuro') { const p = b.rig.punto('punta'); this.magia.soltar(ordenDe(e.arch.kind).el, e.x + p.x * e.talla, 0.04 + p.y * e.talla, e.z + 0.1, 1, 0, 0, 0.35, 0.12); }
  }
  // Retira enemigos comunes muertos cuya agonia ya termino para no retener objetos en memoria entre oleadas
  let write = 0;
  for (let i = 0; i < this.enemies.length; i++) {
    const e = this.enemies[i];
    if (e.bicho && e.dead && !e.arch.isBoss && !e.esSubjefe && !e.brote && e.agonia === undefined) continue;
    this.enemies[write++] = e;
  }
  this.enemies.length = write;
}
