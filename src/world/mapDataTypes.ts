import type { GateId, ZoneId } from '../types';


export interface MapVec2 {
  x: number;
  y: number;
}

export interface MapDoorData {
  door_id: string;
  local_pos: MapVec2;
  target_room_id: ZoneId;
  target_door_id: string;
  is_locked: boolean;
  gateId?: GateId;
  requiresKeyItem?: string;
  lockedReason?: string;
}

export interface MapFastTravelPoint {
  poi_id: string;
  local_pos: MapVec2;
  spawnX: number;
  spawnZ: number;
  title: string;
  description: string;
  unlocked: boolean;
}

export interface MapRoomData {
  id: ZoneId;
  name: string;
  subtitle: string;
  lore: string;
  polygon_points: MapVec2[];
  center: MapVec2;
  doors: MapDoorData[];
  fast_travel_points: MapFastTravelPoint[];
  hasQuartzStorm?: boolean;
  accentColor: string;
}

export type FogState = 'undiscovered' | 'adjacent_hint' | 'discovered' | 'current';

export interface MapConnector {
  id: string;
  fromRoomId: ZoneId;
  fromDoorId: string;
  toRoomId: ZoneId;
  toDoorId: string;
  fromPos: MapVec2;
  toPos: MapVec2;
  isLocked: boolean;
  lockedReason?: string;
}

/**
 * Irregular room layout in 2D map-space coordinates (approx. x in [-300, 300], y in [-230, 230]).
 * The 2.5D map renderer projects these polygons and door anchors onto a tilted plane,
 * and computes cursor hit-testing and snap in this exact un-tilted map space.
 */
