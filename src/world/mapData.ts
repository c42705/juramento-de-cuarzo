import type { GateId, PersistentProgress, ZoneId } from '../types';
import { MAP_ROOMS, MAP_ROOM_IDS } from './mapDataRooms';
import type { MapVec2, MapDoorData, FogState, MapConnector } from './mapDataTypes';

export type { MapVec2, MapDoorData, MapRoomData, MapFastTravelPoint, FogState, MapConnector } from './mapDataTypes';
export { MAP_ROOMS, MAP_ROOM_IDS } from './mapDataRooms';

export function evaluateGateUnlocked(gateId: GateId, progress: PersistentProgress): boolean {
  switch (gateId) {
    case 'gate.ash_crypt':
      return true;
    case 'gate.frost_chapel':
      return (
        (progress.inventory.seal_pass ?? 0) > 0 ||
        progress.millToll === 'paid' ||
        progress.millToll === 'refused' ||
        progress.bossesDefeated.centinela ||
        (progress.marcas ?? []).includes('peaje_plazos') ||
        (progress.marcas ?? []).includes('capilla_abierta') ||
        (progress.marcas ?? []).includes('capilla_grieta')
      );
    case 'gate.judgment_cloister':
      return (
        progress.bossesDefeated.centinela ||
        (progress.inventory.crystal_shard_main ?? 0) > 0
      );
    case 'gate.sima_descent':
      // el porton de Vega se abre desde dentro, tras bajar por el Pozo
      return progress.bossesDefeated.maren || (progress.discoveredRooms ?? []).includes('sima_cuarzo');
    case 'gate.petrified_forest':
      return progress.bossesDefeated.centinela;
    case 'gate.quartz_mines':
      return progress.bossesDefeated.maren;
    case 'gate.alto_sello_ascent': {
      // Quien ya visito Alto Sello o vencio al Rey Ciego conserva el paso (pero puede colocar las llaves igual)
      if ((progress.discoveredRooms ?? []).includes('alto_sello') || progress.bossesDefeated.rey_ciego) {
        return true;
      }
      const marcas = progress.marcas ?? [];
      const todasPuestas =
        marcas.includes('puesta_bosque') &&
        marcas.includes('puesta_minas') &&
        marcas.includes('puesta_cumbres');
      return (progress.inventory.crystal_shard_main ?? 0) > 0 && progress.bossesDefeated.centinela && todasPuestas;
    }
    case 'gate.sala_balsa':
      return Boolean(progress.subjefesVencidos?.garza);
    case 'gate.sala_horno':
      return Boolean(progress.subjefesVencidos?.mastin);
    case 'gate.sala_abside':
      return Boolean(progress.subjefesVencidos?.confesor);
    case 'gate.raiz_padre':
      return progress.mazmorras.includes('bosque_petrificado:S10_18') ||
        (progress.mazmorras.includes('bosque_petrificado:o7_4') &&
         progress.mazmorras.includes('bosque_petrificado:o18_14') &&
         progress.mazmorras.includes('bosque_petrificado:o5_17'));
    case 'gate.veta_madre':
      return progress.mazmorras.includes('minas_cuarzo:V19_17') ||
        (progress.mazmorras.includes('minas_cuarzo:l17_9') &&
         progress.mazmorras.includes('minas_cuarzo:l18_14') &&
         progress.mazmorras.includes('minas_cuarzo:l18_16'));
    case 'gate.campanario_viento':
      return progress.mazmorras.includes('cumbres_heladas:S10_5') ||
        (progress.mazmorras.includes('cumbres_heladas:i4_7') &&
         progress.mazmorras.includes('cumbres_heladas:i16_11') &&
         progress.mazmorras.includes('cumbres_heladas:i15_18'));
    case 'gate.sala_raiz':
      return Boolean(progress.subjefesVencidos?.viejo);
    case 'gate.sala_veta':
      return Boolean(progress.subjefesVencidos?.perforador);
    case 'gate.sala_campanario':
      return Boolean(progress.subjefesVencidos?.juez);
  }
}

export function isDoorLocked(door: MapDoorData, progress: PersistentProgress): boolean {
  if (door.gateId) return !evaluateGateUnlocked(door.gateId, progress);
  if (!door.requiresKeyItem) return door.is_locked;
  return (progress.inventory[door.requiresKeyItem] ?? 0) <= 0;
}

/**
 * Computes the Fog of War state for a room based on current zone and discovered rooms.
 */
export function getRoomFogState(roomId: ZoneId, progress: PersistentProgress): FogState {
  if (progress.zone === roomId) return 'current';
  const discovered = progress.discoveredRooms ?? ['vado_ceniza'];
  if (discovered.includes(roomId)) return 'discovered';

  // Check if any discovered or current room has a door pointing to this room
  const revealedSet = new Set<ZoneId>([...discovered, progress.zone]);
  for (const revId of revealedSet) {
    const revRoom = MAP_ROOMS[revId];
    if (!revRoom) continue;
    if (revRoom.doors.some((d) => d.target_room_id === roomId)) {
      return 'adjacent_hint';
    }
  }
  return 'undiscovered';
}

/**
 * Dynamically generates unique undirected connectors directly from room door anchors
 * (never hardcoded in a background sprite).
 */
export function buildDynamicConnectors(progress: PersistentProgress): MapConnector[] {
  const connectors: MapConnector[] = [];
  const seen = new Set<string>();

  for (const roomId of MAP_ROOM_IDS) {
    const room = MAP_ROOMS[roomId];
    for (const door of room.doors) {
      const targetRoom = MAP_ROOMS[door.target_room_id];
      if (!targetRoom) continue;
      const targetDoor = targetRoom.doors.find((d) => d.door_id === door.target_door_id);
      if (!targetDoor) continue;

      const pairKey = [
        `${roomId}:${door.door_id}`,
        `${door.target_room_id}:${door.target_door_id}`,
      ]
        .sort()
        .join('<>');
      if (seen.has(pairKey)) continue;
      seen.add(pairKey);

      const locked = isDoorLocked(door, progress) || isDoorLocked(targetDoor, progress);
      connectors.push({
        id: pairKey,
        fromRoomId: roomId,
        fromDoorId: door.door_id,
        toRoomId: door.target_room_id,
        toDoorId: door.target_door_id,
        fromPos: door.local_pos,
        toPos: targetDoor.local_pos,
        isLocked: locked,
        lockedReason: door.lockedReason ?? targetDoor.lockedReason,
      });
    }
  }

  return connectors;
}

/** Point-in-polygon ray-casting test in un-tilted 2D map space. */
export function pointInPolygon(pt: MapVec2, poly: MapVec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
