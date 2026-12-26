import * as THREE from 'three';
import type { SpawnsPorZona } from '../data/fuentesMaterial';
import type { PersistentProgress, ZoneId } from '../types';
import type { Obra } from '../world/zonas/comun';
import { pradosCeniza } from '../world/zonas/pradosCeniza';
import { senderoMolino } from '../world/zonas/senderoMolino';
import { vegaCuarzo } from '../world/zonas/vegaCuarzo';
import { simaCuarzo } from '../world/zonas/simaCuarzo';

/** Monstruos exteriores leidos de las propias funciones que crean cada zona (enemySpawns), sin copiarlos */
let cache: SpawnsPorZona | null = null;
export function spawnsExteriores(): SpawnsPorZona {
  if (cache) return cache;
  const out: SpawnsPorZona = {};
  const noop = (): undefined => undefined;
  const deco = new Proxy({}, { get: () => noop }) as unknown as Obra['deco'];
  const progress = {
    bossesDefeated: { centinela: true, maren: true, rey_ciego: true },
    pendingBossDrops: [],
    unlockedWeapons: [],
    millToll: 'unresolved',
  } as unknown as PersistentProgress;
  const scen = {
    crystalGeometry: () => new THREE.BufferGeometry(),
    crystalMaterial: () => new THREE.MeshBasicMaterial(),
  };
  const zonas: Array<[ZoneId, (o: Obra) => void]> = [
    ['prados_ceniza', pradosCeniza],
    ['sendero_molino', senderoMolino],
    ['vega_cuarzo', vegaCuarzo],
    ['sima_cuarzo', simaCuarzo],
  ];
  for (const [id, fn] of zonas) {
    const enemySpawns: Obra['enemySpawns'] = [];
    const o = {
      zoneId: id,
      textures: { scenery: scen },
      progress,
      group: new THREE.Group(),
      bounds: { minX: 0, maxX: 0, minZ: 0, maxZ: 0 },
      portals: [],
      interactables: [],
      enemySpawns,
      colliders: [],
      lanternPositions: [],
      animatedObjects: [],
      deco,
      esc: scen,
      lado: () => 1,
      wallMat: new THREE.MeshStandardMaterial(),
      quartzDust: undefined,
      grassCount: 0,
      grassLook: {},
      fogColor: 0,
      fogDensity: 0,
      ambientSky: 0,
      ambientGround: 0,
      ambientIntensity: 0,
      sunColor: 0,
      sunIntensity: 0,
    } as unknown as Obra;
    try {
      fn(o);
    } catch {
      // si una zona pide mas piezas, se conserva lo ya anotado en enemySpawns
    }
    const tipos = new Set<string>();
    for (const s of enemySpawns) if (!s.isBoss) tipos.add(s.kind);
    if (tipos.size > 0) out[id] = [...tipos];
  }
  cache = out;
  return out;
}
