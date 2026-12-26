import * as THREE from 'three';
import type { PersistentProgress, ZoneId } from '../types';
import { type ZonePortal, type ZoneInteractable, type EnemySpawn, type ColliderCircle, type BuiltZone, type SharedTextures, makeTiledTex, type Obra } from './zonas/comun';
import { vadoCeniza } from './zonas/vadoCeniza';
import { pradosCeniza } from './zonas/pradosCeniza';
import { senderoMolino } from './zonas/senderoMolino';
import { vegaCuarzo } from './zonas/vegaCuarzo';
import { simaCuarzo } from './zonas/simaCuarzo';
import { altoSello } from './zonas/altoSello';
import { criptaCeniza } from './zonas/criptaCeniza';
import { capillaEscarcha } from './zonas/capillaEscarcha';
import { claustroJuicio } from './zonas/claustroJuicio';
import { minasCuarzo } from './zonas/minasCuarzo';
import { cumbresHeladas } from './zonas/cumbresHeladas';
import { bosquePetrificado } from './zonas/bosquePetrificado';
import { marismaSal } from './zonas/marismaSal';
export type { ZonePortal, ZoneInteractable, EnemySpawn, ColliderCircle, ZoneQuartzDust, BuiltZone, SharedTextures } from './zonas/comun';

/** Cada zona vive en su archivo de zonas/ */
export const ZONAS: Record<ZoneId, (o: Obra) => void> = {
  vado_ceniza: vadoCeniza,
  prados_ceniza: pradosCeniza,
  sendero_molino: senderoMolino,
  vega_cuarzo: vegaCuarzo,
  sima_cuarzo: simaCuarzo,
  alto_sello: altoSello,
  cripta_ceniza: criptaCeniza,
  capilla_escarcha: capillaEscarcha,
  claustro_juicio: claustroJuicio,
  minas_cuarzo: minasCuarzo,
  cumbres_heladas: cumbresHeladas,
  bosque_petrificado: bosquePetrificado,
  marisma_sal: marismaSal,
};

export function buildZone(
  zoneId: ZoneId,
  textures: SharedTextures,
  progress: PersistentProgress
): BuiltZone {
  const group = new THREE.Group();
  const portals: ZonePortal[] = [];
  const interactables: ZoneInteractable[] = [];
  const enemySpawns: EnemySpawn[] = [];
  const colliders: ColliderCircle[] = [];
  const lanternPositions: BuiltZone['lanternPositions'] = [];
  const animatedObjects: BuiltZone['animatedObjects'] = [];

  const deco = textures.scenery.begin(group);

  const esc = textures.scenery, piel = esc.piel;
  /** en los estilos de pixel la textura va a escala real: metros que ocupa un lado */
  const lado = (n: string): number => (piel ? piel.tam[n] * piel.px : 1);
  const wallMat = new THREE.MeshStandardMaterial({
    map: piel ? makeTiledTex(esc.map.muro, 1, 1) : makeTiledTex(textures.stoneWall, 2, 2),
    roughness: 0.88,
  });

  // Expanded map bounds (~60% larger in each axis = ~2.5x playable area!)
  const bounds = { minX: -22, maxX: 22, minZ: -22, maxZ: 22 };

  const o: Obra = {
    zoneId, textures, progress, group, portals, interactables, enemySpawns, colliders, lanternPositions, animatedObjects, deco, esc, piel, lado, wallMat, bounds,
    quartzDust: undefined,
    grassCount: 0,
    grassLook: {},
    fogColor: 0x161b22,
    fogDensity: 0.014,
    ambientSky: 0x6f849c,
    ambientGround: 0x2c2926,
    ambientIntensity: 1.35,
    sunColor: 0xffd7a8,
    sunIntensity: 2.3,
  };
  ZONAS[zoneId](o);


  deco.finish(o.grassCount, o.grassLook);
  if (piel) group.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.geometry instanceof THREE.BoxGeometry)) return;
    const m = o.material as THREE.MeshStandardMaterial, n = m === wallMat ? lado('muro') : m.map?.source === esc.map.madera.source ? lado('madera') : 0;
    if (!n) return;
    // caras en orden x, x, y, y, z, z: cuatro vertices cada una
    const { width: w, height: h, depth: d } = o.geometry.parameters, uv = o.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) { const c = i >> 3; uv.setXY(i, (uv.getX(i) * (c === 0 ? d : w)) / n, (uv.getY(i) * (c === 1 ? d : h)) / n); }
  });

  return {
    id: zoneId,
    group,
    bounds,
    portals,
    interactables,
    enemySpawns,
    colliders,
    lanternPositions,
    animatedObjects,
    quartzDust: o.quartzDust,
    mazmorra: o.mazmorra,
    fogColor: o.fogColor,
    fogDensity: o.fogDensity,
    ambientSky: o.ambientSky,
    ambientGround: o.ambientGround,
    ambientIntensity: o.ambientIntensity,
    sunColor: o.sunColor,
    sunIntensity: o.sunIntensity,
  };
}
