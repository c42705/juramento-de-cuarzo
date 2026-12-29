import * as THREE from 'three';
import type { PersistentProgress, ZoneId } from '../../types';
import { MAP_ROOMS } from '../mapData';
import type { Deco } from '../scenery';
import { bosquePetrificado } from './bosquePetrificado';
import type { Obra, SharedTextures } from './comun';
import { cumbresHeladas } from './cumbresHeladas';
import { marismaSal } from './marismaSal';
import { minasCuarzo } from './minasCuarzo';
import { geosCacheadas, tieneGeoFija } from './piezas';

/** Zonas con geometria pesada que conviene preparar en ratos libres antes de su primera visita. */
const PESADAS: Partial<Record<ZoneId, { fn: (o: Obra) => void; pref: string }>> = {
  bosque_petrificado: { fn: bosquePetrificado, pref: 'bp' },
  marisma_sal: { fn: marismaSal, pref: 'marisma_sal' },
  minas_cuarzo: { fn: minasCuarzo, pref: 'mq' },
  cumbres_heladas: { fn: cumbresHeladas, pref: 'ch' },
};
const ORDEN_PESADAS: ZoneId[] = ['bosque_petrificado', 'marisma_sal', 'minas_cuarzo', 'cumbres_heladas'];
const PRESUPUESTO_MS = 6;

const hechas = new Set<string>();
const subidas = new WeakSet<THREE.BufferGeometry>();
let token = 0;
let handle: number | null = null;
let usaIdle = false;
let enCurso: { actual: ZoneId; pielId: string } | null = null;
let finSubida: ((completo: boolean) => void) | null = null;

export interface SubidorGeo {
  geo(g: THREE.BufferGeometry): void;
  fin(completo: boolean): void;
}

const dummyDeco = {
  ground() {},
  sombra() {},
  bloque() {},
  finish() {},
  pieza: () => new THREE.Group(),
} as unknown as Deco;

function creaObraPrep(zoneId: ZoneId, textures: SharedTextures, progress: PersistentProgress, recoge: Array<() => void>): Obra {
  const esc = textures.scenery;
  const piel = esc.piel;
  const lado = (n: string): number => (piel ? piel.tam[n] * piel.px : 1);
  return {
    zoneId, textures, progress,
    group: new THREE.Group(),
    portals: [], interactables: [], enemySpawns: [], colliders: [], lanternPositions: [], animatedObjects: [],
    deco: dummyDeco, esc, piel, lado,
    wallMat: esc.mats.muro as THREE.MeshStandardMaterial,
    bounds: { minX: -22, maxX: 22, minZ: -22, maxZ: 22 },
    quartzDust: undefined, grassCount: 0, grassLook: {},
    fogColor: 0x161b22, fogDensity: 0.014,
    ambientSky: 0x6f849c, ambientGround: 0x2c2926, ambientIntensity: 1.35,
    sunColor: 0xffd7a8, sunIntensity: 2.3,
    recoge,
  };
}

function limpiaHandle(): void {
  if (handle === null) return;
  if (usaIdle && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(handle);
  else window.clearTimeout(handle);
  handle = null;
}

function agenda(cb: () => void): void {
  if (typeof window.requestIdleCallback === 'function') {
    usaIdle = true;
    handle = window.requestIdleCallback(cb, { timeout: 40 });
  } else {
    usaIdle = false;
    handle = window.setTimeout(cb, 16);
  }
}

export function cancelaPreparacion(): void {
  token++;
  enCurso = null;
  limpiaHandle();
  if (finSubida) {
    const f = finSubida;
    finSubida = null;
    f(false);
  }
}

export function marcaZonaPreparada(zoneId: ZoneId, pielId: string): void {
  if (PESADAS[zoneId]) hechas.add(`${zoneId}:${pielId}`);
}

/**
 * Prepara en ratos libres (trozos <= 6 ms) las geometrias pesadas de las zonas vecinas a la actual
 * (y luego el resto de zonas pesadas) sin tocar la escena ni el orden de azar real.
 * Si se pasa `subidor`, tambien calcula boundingBox/boundingSphere y sube cada geometria a la GPU en ratos libres.
 * Si el jugador cambia de zona a mitad, se cancela limpio con token.
 */
export function programaPreparacion(actual: ZoneId, textures: SharedTextures, progress: PersistentProgress, subidor?: SubidorGeo): void {
  const pielId = textures.scenery.piel?.id ?? '';
  if (enCurso && enCurso.actual === actual && enCurso.pielId === pielId && handle !== null) return;
  cancelaPreparacion();
  const miToken = token;

  const vecinos = (MAP_ROOMS[actual]?.doors ?? [])
    .map((d) => d.target_room_id)
    .filter((z): z is ZoneId => Boolean(PESADAS[z]));
  const cola: ZoneId[] = [];
  const visto = new Set<ZoneId>([actual]);
  for (const z of [...vecinos, ...ORDEN_PESADAS]) {
    if (visto.has(z) || !PESADAS[z] || hechas.has(`${z}:${pielId}`)) continue;
    visto.add(z);
    cola.push(z);
  }
  if (!cola.length) {
    subidor?.fin(true);
    return;
  }

  let zonaIdx = 0;
  let fase: 'macizo' | 'piezas' | 'subir' = 'macizo';
  let tareas: Array<() => void> = [];
  let tIdx = 0;
  let geosSubir: THREE.BufferGeometry[] = [];
  let gIdx = 0;

  const siguienteZona = (): boolean => {
    while (zonaIdx < cola.length) {
      const z = cola[zonaIdx];
      const clave = `${z}:${pielId}`;
      if (hechas.has(clave)) { zonaIdx++; continue; }
      const spec = PESADAS[z]!;
      const macKey = `${spec.pref}_${pielId}_mac`;
      tareas = [];
      tIdx = 0;
      if (fase === 'subir') {
        geosSubir = subidor ? geosCacheadas(`${spec.pref}_${pielId}_`).filter((g) => !subidas.has(g)) : [];
        gIdx = 0;
        if (geosSubir.length) return true;
        hechas.add(clave);
        zonaIdx++;
        fase = 'macizo';
        continue;
      }
      if (fase === 'macizo' && !tieneGeoFija(macKey)) {
        spec.fn(creaObraPrep(z, textures, progress, tareas));
        return true;
      }
      fase = 'piezas';
      spec.fn(creaObraPrep(z, textures, progress, tareas));
      return true;
    }
    return false;
  };

  if (!siguienteZona()) {
    subidor?.fin(true);
    return;
  }
  enCurso = { actual, pielId };
  finSubida = subidor ? (completo) => subidor.fin(completo) : null;

  const paso = (): void => {
    handle = null;
    if (miToken !== token) return;
    const t0 = performance.now();
    while (performance.now() - t0 < PRESUPUESTO_MS) {
      if (miToken !== token) return;
      if (fase === 'subir') {
        if (gIdx < geosSubir.length) {
          const g = geosSubir[gIdx++];
          if (!subidas.has(g)) {
            if (!g.boundingBox) g.computeBoundingBox();
            if (!g.boundingSphere) g.computeBoundingSphere();
            subidor?.geo(g);
            subidas.add(g);
          }
          // Una geometria por turno para no acumular subidas grandes en el mismo cuadro
          break;
        }
        hechas.add(`${cola[zonaIdx]}:${pielId}`);
        zonaIdx++;
        fase = 'macizo';
        if (!siguienteZona()) { enCurso = null; if (finSubida) { const f = finSubida; finSubida = null; f(true); } return; }
        break;
      }
      if (tIdx < tareas.length) {
        tareas[tIdx++]!();
        continue;
      }
      if (fase === 'macizo') {
        fase = 'piezas';
      } else {
        fase = 'subir';
      }
      if (!siguienteZona()) { enCurso = null; if (finSubida) { const f = finSubida; finSubida = null; f(true); } return; }
      break;
    }
    if (miToken === token) agenda(paso);
  };

  agenda(paso);
}
