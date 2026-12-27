import type { GateId, PersistentProgress, ZoneId } from '../types';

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

export function evaluateGateUnlocked(gateId: GateId, progress: PersistentProgress): boolean {
  switch (gateId) {
    case 'gate.ash_crypt':
      return true;
    case 'gate.frost_chapel':
      return (
        (progress.inventory.seal_pass ?? 0) > 0 ||
        progress.millToll === 'paid' ||
        progress.millToll === 'refused' ||
        progress.bossesDefeated.centinela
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
    case 'gate.alto_sello_ascent':
      return (progress.inventory.crystal_shard_main ?? 0) > 0 && progress.bossesDefeated.centinela;
    case 'gate.sala_balsa':
      return Boolean(progress.subjefesVencidos?.garza);
    case 'gate.sala_horno':
      return Boolean(progress.subjefesVencidos?.mastin);
    case 'gate.sala_abside':
      return Boolean(progress.subjefesVencidos?.confesor);
  }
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
export const MAP_ROOMS: Record<ZoneId, MapRoomData> = {
  vado_ceniza: {
    id: 'vado_ceniza',
    name: 'Vado Ceniza',
    subtitle: 'Asentamiento endeudado',
    lore: 'Plaza empedrada rodeada de pinos y ceniza. Aquí reposan el Pozo Sellado y el puesto del mercader; el Centinela aguarda en Vega de Cuarzo.',
    center: { x: 0, y: 155 },
    accentColor: '#72e0ee',
    polygon_points: [
      { x: -62, y: 120 },
      { x: -16, y: 112 },
      { x: 18, y: 112 },
      { x: 68, y: 126 },
      { x: 76, y: 174 },
      { x: 34, y: 198 },
      { x: -46, y: 196 },
      { x: -74, y: 162 },
    ],
    doors: [
      {
        door_id: 'vado_norte',
        local_pos: { x: 0, y: 112 },
        target_room_id: 'prados_ceniza',
        target_door_id: 'prados_sur',
        is_locked: false,
      },
      {
        door_id: 'vado_oeste',
        local_pos: { x: -74, y: 160 },
        target_room_id: 'marisma_sal',
        target_door_id: 'marisma_este',
        is_locked: false,
      },
      {
        door_id: 'vado_sur',
        local_pos: { x: 0, y: 198 },
        target_room_id: 'bosque_petrificado',
        target_door_id: 'bosque_norte',
        is_locked: true,
        gateId: 'gate.petrified_forest',
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_vado_plaza',
        local_pos: { x: -8, y: 158 },
        spawnX: 0,
        spawnZ: 5.5,
        title: 'Plaza del Pozo Sellado',
        description: 'Punto seguro junto a los faroles cálidos de Vado Ceniza y el puesto del mercader.',
        unlocked: true,
      },
    ],
  },

  prados_ceniza: {
    id: 'prados_ceniza',
    name: 'Prados de Ceniza',
    subtitle: 'Cruce del Camino del Norte',
    lore: 'Pradera brumosa barrida por tormentas de cuarzo. Su calzada bifurca hacia el peaje oriental y las ruinas de la Vigilia.',
    center: { x: 0, y: 42 },
    accentColor: '#98c4a6',
    hasQuartzStorm: true,
    polygon_points: [
      { x: -58, y: 6 },
      { x: 0, y: -4 },
      { x: 56, y: 10 },
      { x: 78, y: 42 },
      { x: 54, y: 80 },
      { x: 0, y: 86 },
      { x: -64, y: 74 },
      { x: -72, y: 38 },
    ],
    doors: [
      {
        door_id: 'prados_sur',
        local_pos: { x: 0, y: 86 },
        target_room_id: 'vado_ceniza',
        target_door_id: 'vado_norte',
        is_locked: false,
      },
      {
        door_id: 'prados_norte',
        local_pos: { x: 0, y: -4 },
        target_room_id: 'vega_cuarzo',
        target_door_id: 'vega_sur',
        is_locked: false,
      },
      {
        door_id: 'prados_este',
        local_pos: { x: 78, y: 42 },
        target_room_id: 'sendero_molino',
        target_door_id: 'molino_oeste',
        is_locked: false,
      },
      {
        door_id: 'prados_oeste',
        local_pos: { x: -72, y: 42 },
        target_room_id: 'cripta_ceniza',
        target_door_id: 'cripta_este',
        is_locked: true,
        gateId: 'gate.ash_crypt',
        lockedReason: 'La reja de la Cripta de la Ceniza se abre desde los Prados.',
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_prados_cruce',
        local_pos: { x: 4, y: 44 },
        spawnX: 0,
        spawnZ: 8.0,
        title: 'Cruce de Faroles',
        description: 'Encrucijada empedrada entre Vado Ceniza, Vega de Cuarzo, Cripta de la Ceniza y el Sendero del Molino.',
        unlocked: false,
      },
    ],
  },

  sendero_molino: {
    id: 'sendero_molino',
    name: 'Sendero del Molino',
    subtitle: 'Peaje de la Iglesia',
    lore: 'Calzada vigilada por el Recaudador del Sello. En su recodo oriental reposa un altar helado y al sur se abre la Capilla de la Escarcha.',
    center: { x: 184, y: 42 },
    accentColor: '#d6b67c',
    hasQuartzStorm: true,
    polygon_points: [
      { x: 114, y: 18 },
      { x: 196, y: 6 },
      { x: 256, y: 26 },
      { x: 262, y: 58 },
      { x: 212, y: 78 },
      { x: 122, y: 68 },
      { x: 108, y: 42 },
    ],
    doors: [
      {
        door_id: 'molino_oeste',
        local_pos: { x: 108, y: 42 },
        target_room_id: 'prados_ceniza',
        target_door_id: 'prados_este',
        is_locked: false,
      },
      {
        door_id: 'molino_sur',
        local_pos: { x: 184, y: 76 },
        target_room_id: 'capilla_escarcha',
        target_door_id: 'capilla_norte',
        is_locked: true,
        gateId: 'gate.frost_chapel',
        requiresKeyItem: 'seal_pass',
        lockedReason: 'Sellado (gate.frost_chapel): paga el Peaje del Molino o recházalo.',
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_molino_peaje',
        local_pos: { x: 178, y: 42 },
        spawnX: -8.5,
        spawnZ: 0,
        title: 'Posta del Peaje',
        description: 'Puesto de cobro de la Iglesia en el camino hacia el recodo helado.',
        unlocked: false,
      },
    ],
  },

  vega_cuarzo: {
    id: 'vega_cuarzo',
    name: 'Vega de Cuarzo',
    subtitle: 'Ruinas de la Vigilia',
    lore: 'Anfiteatro de piedra antigua erizado de vetas ámbar. El Centinela de Cuarzo espera tras una barrera de cristal; desde aquí se baja a La Sima, se cruza al Claustro o se asciende a Alto Sello.',
    center: { x: 0, y: -74 },
    accentColor: '#f2a444',
    hasQuartzStorm: true,
    polygon_points: [
      { x: -46, y: -116 },
      { x: 0, y: -124 },
      { x: 48, y: -114 },
      { x: 76, y: -74 },
      { x: 52, y: -34 },
      { x: 0, y: -28 },
      { x: -54, y: -36 },
      { x: -78, y: -74 },
    ],
    doors: [
      {
        door_id: 'vega_sur',
        local_pos: { x: 0, y: -28 },
        target_room_id: 'prados_ceniza',
        target_door_id: 'prados_norte',
        is_locked: false,
      },
      {
        door_id: 'vega_oeste',
        local_pos: { x: -78, y: -74 },
        target_room_id: 'sima_cuarzo',
        target_door_id: 'sima_este',
        is_locked: true,
        gateId: 'gate.sima_descent',
        lockedReason: 'Se abre desde dentro: baja antes por el Pozo de Vado Ceniza.',
      },
      {
        door_id: 'vega_este',
        local_pos: { x: 76, y: -74 },
        target_room_id: 'claustro_juicio',
        target_door_id: 'claustro_oeste',
        is_locked: true,
        gateId: 'gate.judgment_cloister',
        lockedReason: 'Sellado: vence al Centinela de Cuarzo o trae la Esquirla del Sello.',
      },
      {
        door_id: 'vega_norte',
        local_pos: { x: 0, y: -124 },
        target_room_id: 'alto_sello',
        target_door_id: 'alto_sur',
        is_locked: true,
        gateId: 'gate.alto_sello_ascent',
        requiresKeyItem: 'crystal_shard_main',
        lockedReason: 'Sellado (gate.alto_sello_ascent): requiere Esquirla del Sello de La Sima.',
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_vega_ruinas',
        local_pos: { x: 0, y: -72 },
        spawnX: 0,
        spawnZ: 12.0,
        title: 'Anfiteatro de la Vigilia',
        description: 'Círculo de piedra donde aguardó el Centinela de Cuarzo.',
        unlocked: false,
      },
    ],
  },

  sima_cuarzo: {
    id: 'sima_cuarzo',
    name: 'La Sima de Cuarzo',
    subtitle: 'Mazmorra · Veta Profunda',
    lore: 'Caverna subterránea de cristal azulado y escarcha perpetua. En su núcleo duerme Maren, Nodriza de la Sima.',
    center: { x: -186, y: -74 },
    accentColor: '#62d9f2',
    polygon_points: [
      { x: -248, y: -102 },
      { x: -194, y: -126 },
      { x: -134, y: -106 },
      { x: -112, y: -74 },
      { x: -136, y: -42 },
      { x: -196, y: -26 },
      { x: -254, y: -50 },
      { x: -264, y: -78 },
    ],
    doors: [
      {
        door_id: 'sima_este',
        local_pos: { x: -112, y: -74 },
        target_room_id: 'vega_cuarzo',
        target_door_id: 'vega_oeste',
        is_locked: false,
      },
      {
        door_id: 'sima_norte',
        local_pos: { x: -190, y: -126 },
        target_room_id: 'minas_cuarzo',
        target_door_id: 'minas_sur',
        is_locked: false,
        gateId: 'gate.quartz_mines',
        lockedReason: 'El latido de Maren sella el derrumbe. Vence a la Nodriza para abrir las Minas.',
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_sima_veta',
        local_pos: { x: -186, y: -74 },
        spawnX: 12.5,
        spawnZ: 0,
        title: 'Umbral de la Veta Profunda',
        description: 'Entrada cristalina de la caverna subterránea bajo Vega de Cuarzo.',
        unlocked: false,
      },
    ],
  },

  alto_sello: {
    id: 'alto_sello',
    name: 'Alto Sello',
    subtitle: 'Sede de la Iglesia · Altar Madre',
    lore: 'Santuario carmesí donde late el Cristal Madre y aguarda el juicio del Rey Ciego.',
    center: { x: 0, y: -188 },
    accentColor: '#ff5a62',
    polygon_points: [
      { x: -42, y: -222 },
      { x: 0, y: -236 },
      { x: 42, y: -222 },
      { x: 64, y: -186 },
      { x: 38, y: -150 },
      { x: 0, y: -146 },
      { x: -38, y: -150 },
      { x: -64, y: -186 },
    ],
    doors: [
      {
        door_id: 'alto_sur',
        local_pos: { x: 0, y: -146 },
        target_room_id: 'vega_cuarzo',
        target_door_id: 'vega_norte',
        is_locked: false,
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_alto_atrio',
        local_pos: { x: 0, y: -184 },
        spawnX: 0,
        spawnZ: 12.5,
        title: 'Atrio del Cristal Madre',
        description: 'Escalinata principal frente al altar carmesí y el almacén del Clérigo.',
        unlocked: false,
      },
    ],
  },

  cripta_ceniza: {
    id: 'cripta_ceniza',
    name: 'Cripta de la Ceniza',
    subtitle: 'Catacumba · Brasas y Tambaleo',
    lore: 'Osario subterráneo bajo los prados donde moran Errantes de Brasa y Sabuesos ardientes que infligen Quemadura y Tambaleo.',
    center: { x: -184, y: 42 },
    accentColor: '#ff7a38',
    polygon_points: [
      { x: -248, y: 12 },
      { x: -184, y: 2 },
      { x: -124, y: 18 },
      { x: -108, y: 42 },
      { x: -126, y: 68 },
      { x: -188, y: 80 },
      { x: -252, y: 62 },
      { x: -260, y: 36 },
    ],
    doors: [
      {
        door_id: 'cripta_este',
        local_pos: { x: -108, y: 42 },
        target_room_id: 'prados_ceniza',
        target_door_id: 'prados_oeste',
        is_locked: false,
      },
      {
        door_id: 'cripta_horno',
        local_pos: { x: -240, y: 42 },
        target_room_id: 'camara_horno',
        target_door_id: 'horno_salida',
        is_locked: false,
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_cripta_ceniza',
        local_pos: { x: -184, y: 42 },
        spawnX: 12.0,
        spawnZ: 0,
        title: 'Bóveda de Brasas',
        description: 'Entrada de la catacumba de ceniza al oeste de los Prados.',
        unlocked: false,
      },
    ],
  },

  capilla_escarcha: {
    id: 'capilla_escarcha',
    name: 'Capilla de la Escarcha',
    subtitle: 'Nave Helada · Frío y Celeridad',
    lore: 'Antigua nave eclesiástica sepultada en escarcha. Sus vigías glaciales y sabuesos de tormenta dominan Frío, Congelado y Celeridad.',
    center: { x: 184, y: 155 },
    accentColor: '#6ee8ff',
    hasQuartzStorm: true,
    polygon_points: [
      { x: 128, y: 122 },
      { x: 184, y: 112 },
      { x: 242, y: 126 },
      { x: 256, y: 162 },
      { x: 226, y: 196 },
      { x: 146, y: 194 },
      { x: 118, y: 160 },
    ],
    doors: [
      {
        door_id: 'capilla_norte',
        local_pos: { x: 184, y: 112 },
        target_room_id: 'sendero_molino',
        target_door_id: 'molino_sur',
        is_locked: false,
      },
      {
        door_id: 'capilla_abside',
        local_pos: { x: 184, y: 200 },
        target_room_id: 'abside_coro',
        target_door_id: 'abside_salida',
        is_locked: false,
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_capilla_escarcha',
        local_pos: { x: 184, y: 155 },
        spawnX: 0,
        spawnZ: -12.0,
        title: 'Nave de Escarcha',
        description: 'Capilla sellada por la Iglesia al sur del Sendero del Molino.',
        unlocked: false,
      },
    ],
  },

  claustro_juicio: {
    id: 'claustro_juicio',
    name: 'Claustro del Juicio',
    subtitle: 'Patio Inquisitorial · Marca y Tormenta',
    lore: 'Patio de los inquisidores del Sello. Sus guardianes de élite combinan Marcado, Celeridad, Quemadura y Tambaleo.',
    center: { x: 184, y: -74 },
    accentColor: '#c87aff',
    hasQuartzStorm: true,
    polygon_points: [
      { x: 122, y: -104 },
      { x: 184, y: -122 },
      { x: 246, y: -104 },
      { x: 262, y: -74 },
      { x: 244, y: -40 },
      { x: 184, y: -28 },
      { x: 124, y: -42 },
      { x: 110, y: -74 },
    ],
    doors: [
      {
        door_id: 'claustro_oeste',
        local_pos: { x: 110, y: -74 },
        target_room_id: 'vega_cuarzo',
        target_door_id: 'vega_este',
        is_locked: false,
      },
      {
        door_id: 'claustro_norte',
        local_pos: { x: 172, y: -119 },
        target_room_id: 'cumbres_heladas',
        target_door_id: 'cumbres_sur',
        is_locked: false,
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_claustro_juicio',
        local_pos: { x: 184, y: -74 },
        spawnX: -12.0,
        spawnZ: 0,
        title: 'Atrio Inquisitorial',
        description: 'Claustro de élite al este de Vega de Cuarzo.',
        unlocked: false,
      },
    ],
  },

  bosque_petrificado: {
    id: 'bosque_petrificado',
    name: 'Bosque Petrificado',
    subtitle: 'Arboleda de Piedra · Ceniza y Ámbar',
    lore: 'La resonancia secó los árboles en una sola noche. Por dentro, la savia sigue encendida.',
    center: { x: 0, y: 250 },
    accentColor: '#ffb060',
    polygon_points: [
      { x: -74, y: 226 },
      { x: -30, y: 213 },
      { x: 34, y: 212 },
      { x: 78, y: 230 },
      { x: 84, y: 256 },
      { x: 52, y: 280 },
      { x: -14, y: 286 },
      { x: -66, y: 272 },
    ],
    doors: [
      {
        door_id: 'bosque_norte',
        local_pos: { x: 2, y: 212 },
        target_room_id: 'vado_ceniza',
        target_door_id: 'vado_sur',
        is_locked: false,
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_bosque_claro',
        local_pos: { x: 0, y: 250 },
        spawnX: 0,
        spawnZ: -15,
        title: 'Claro del Norte',
        description: 'Entrada al bosque de piedra, al sur de Vado Ceniza.',
        unlocked: false,
      },
    ],
  },

  marisma_sal: {
    id: 'marisma_sal',
    name: 'Marisma de Sal',
    subtitle: 'Salinas Viejas · Costra y Marea',
    lore: 'Cuando el río dejó de llegar al mar, la sal se quedó con todo: los muelles, las barcas y los nombres.',
    center: { x: -186, y: 160 },
    accentColor: '#ffb8c8',
    polygon_points: [
      { x: -258, y: 146 },
      { x: -222, y: 120 },
      { x: -160, y: 116 },
      { x: -122, y: 134 },
      { x: -112, y: 162 },
      { x: -136, y: 192 },
      { x: -200, y: 204 },
      { x: -250, y: 186 },
    ],
    doors: [
      {
        door_id: 'marisma_este',
        local_pos: { x: -112, y: 161 },
        target_room_id: 'vado_ceniza',
        target_door_id: 'vado_oeste',
        is_locked: false,
      },
      {
        door_id: 'marisma_balsa',
        local_pos: { x: -186, y: 186 },
        target_room_id: 'balsa_hundida',
        target_door_id: 'balsa_salida',
        is_locked: false,
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_marisma_muelle',
        local_pos: { x: -186, y: 160 },
        spawnX: 15,
        spawnZ: 0,
        title: 'Muelle del Salinero',
        description: 'Orilla de la marisma, al oeste de Vado Ceniza.',
        unlocked: false,
      },
    ],
  },

  balsa_hundida: {
    id: 'balsa_hundida',
    name: 'Balsa Hundida',
    subtitle: 'Sala de subjefe · Marisma de Sal',
    lore: 'El fondo de la balsa seca guarda la guarida de la Garza Blanca.',
    center: { x: -186, y: 214 },
    accentColor: '#ffb8c8',
    polygon_points: [
      { x: -206, y: 206 }, { x: -166, y: 206 }, { x: -166, y: 222 }, { x: -206, y: 222 },
    ],
    doors: [
      { door_id: 'balsa_salida', local_pos: { x: -186, y: 222 }, target_room_id: 'marisma_sal', target_door_id: 'marisma_balsa', is_locked: false },
    ],
    fast_travel_points: [],
  },
  camara_horno: {
    id: 'camara_horno',
    name: 'Cámara del Horno',
    subtitle: 'Sala de subjefe · Cripta de la Ceniza',
    lore: 'Tras la reja oeste de la cripta arde la cámara del Mastín de Brasas.',
    center: { x: -246, y: 42 },
    accentColor: '#ff7a38',
    polygon_points: [
      { x: -266, y: 28 }, { x: -226, y: 28 }, { x: -226, y: 56 }, { x: -266, y: 56 },
    ],
    doors: [
      { door_id: 'horno_salida', local_pos: { x: -226, y: 42 }, target_room_id: 'cripta_ceniza', target_door_id: 'cripta_horno', is_locked: false },
    ],
    fast_travel_points: [],
  },
  abside_coro: {
    id: 'abside_coro',
    name: 'Ábside del Coro',
    subtitle: 'Sala de subjefe · Capilla de la Escarcha',
    lore: 'Al sur de la nave, tras la reja, el Confesor del Péndulo aguarda en el ábside.',
    center: { x: 184, y: 214 },
    accentColor: '#6ee8ff',
    polygon_points: [
      { x: 164, y: 204 }, { x: 204, y: 204 }, { x: 204, y: 224 }, { x: 164, y: 224 },
    ],
    doors: [
      { door_id: 'abside_salida', local_pos: { x: 184, y: 204 }, target_room_id: 'capilla_escarcha', target_door_id: 'capilla_abside', is_locked: false },
    ],
    fast_travel_points: [],
  },
  cumbres_heladas: {
    id: 'cumbres_heladas',
    name: 'Cumbres Heladas',
    subtitle: 'Santuario Alto · Hielo y Ventisca',
    lore: 'El santuario más alto de la comarca. Los pendones siguen en pie; los monjes, no.',
    center: { x: 186, y: -188 },
    accentColor: '#a8dcff',
    polygon_points: [
      { x: 118, y: -200 },
      { x: 150, y: -230 },
      { x: 206, y: -236 },
      { x: 252, y: -210 },
      { x: 258, y: -178 },
      { x: 222, y: -154 },
      { x: 170, y: -148 },
      { x: 126, y: -166 },
    ],
    doors: [
      {
        door_id: 'cumbres_sur',
        local_pos: { x: 176, y: -149 },
        target_room_id: 'claustro_juicio',
        target_door_id: 'claustro_norte',
        is_locked: false,
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_cumbres_senda',
        local_pos: { x: 186, y: -186 },
        spawnX: 0.5,
        spawnZ: 14.5,
        title: 'Senda del Peregrino',
        description: 'Subida al santuario, al norte del Claustro del Juicio.',
        unlocked: false,
      },
    ],
  },

  minas_cuarzo: {
    id: 'minas_cuarzo',
    name: 'Minas de Cuarzo',
    subtitle: 'Galerías · Vías y Vetas Vivas',
    lore: 'De aquí salió el cuarzo del Sello. Las vagonetas siguen pasando sin nadie que las empuje.',
    center: { x: -186, y: -188 },
    accentColor: '#58c8f0',
    polygon_points: [
      { x: -250, y: -206 },
      { x: -214, y: -232 },
      { x: -150, y: -228 },
      { x: -118, y: -200 },
      { x: -128, y: -164 },
      { x: -172, y: -148 },
      { x: -226, y: -154 },
      { x: -258, y: -178 },
    ],
    doors: [
      {
        door_id: 'minas_sur',
        local_pos: { x: -186, y: -149 },
        target_room_id: 'sima_cuarzo',
        target_door_id: 'sima_norte',
        is_locked: false,
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_minas_bocamina',
        local_pos: { x: -186, y: -186 },
        spawnX: 0.5,
        spawnZ: 14.5,
        title: 'Bocamina',
        description: 'Entrada de las galerías, al norte de la Sima de Cuarzo.',
        unlocked: false,
      },
    ],
  },
};

export const MAP_ROOM_IDS: ZoneId[] = [
  'vado_ceniza',
  'prados_ceniza',
  'sendero_molino',
  'vega_cuarzo',
  'sima_cuarzo',
  'alto_sello',
  'cripta_ceniza',
  'capilla_escarcha',
  'claustro_juicio',
  'minas_cuarzo',
  'cumbres_heladas',
  'bosque_petrificado',
  'marisma_sal',
];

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
