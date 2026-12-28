import { t as _t } from '../i18n/index';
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
    get name() { return _t('mapa.vado_ceniza'); },
    get subtitle() { return _t('mapa.asentamiento_endeudado'); },
    get lore() { return _t('mapa.plaza_empedrada_rodeada_de_pinos'); },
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
        get title() { return _t('mapa.plaza_del_pozo_sellado'); },
        get description() { return _t('mapa.punto_seguro_junto_a_los'); },
        unlocked: true,
      },
    ],
  },

  prados_ceniza: {
    id: 'prados_ceniza',
    get name() { return _t('mapa.prados_de_ceniza'); },
    get subtitle() { return _t('mapa.cruce_del_camino_del_norte'); },
    get lore() { return _t('mapa.pradera_brumosa_barrida_por_tormentas'); },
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
        get lockedReason() { return _t('mapa.la_reja_de_la_cripta'); },
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_prados_cruce',
        local_pos: { x: 4, y: 44 },
        spawnX: 0,
        spawnZ: 8.0,
        get title() { return _t('mapa.cruce_de_faroles'); },
        get description() { return _t('mapa.encrucijada_empedrada_entre_vado_ceniza'); },
        unlocked: false,
      },
    ],
  },

  sendero_molino: {
    id: 'sendero_molino',
    get name() { return _t('mapa.sendero_del_molino'); },
    get subtitle() { return _t('mapa.peaje_de_la_iglesia'); },
    get lore() { return _t('mapa.calzada_vigilada_por_el_recaudador'); },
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
        get lockedReason() { return _t('mapa.sellado_gate_frost_chapel_paga'); },
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_molino_peaje',
        local_pos: { x: 178, y: 42 },
        spawnX: -8.5,
        spawnZ: 0,
        get title() { return _t('mapa.posta_del_peaje'); },
        get description() { return _t('mapa.puesto_de_cobro_de_la'); },
        unlocked: false,
      },
    ],
  },

  vega_cuarzo: {
    id: 'vega_cuarzo',
    get name() { return _t('mapa.vega_de_cuarzo'); },
    get subtitle() { return _t('mapa.ruinas_de_la_vigilia'); },
    get lore() { return _t('mapa.anfiteatro_de_piedra_antigua_erizado'); },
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
        get lockedReason() { return _t('mapa.se_abre_desde_dentro_baja'); },
      },
      {
        door_id: 'vega_este',
        local_pos: { x: 76, y: -74 },
        target_room_id: 'claustro_juicio',
        target_door_id: 'claustro_oeste',
        is_locked: true,
        gateId: 'gate.judgment_cloister',
        get lockedReason() { return _t('mapa.sellado_vence_al_centinela_de'); },
      },
      {
        door_id: 'vega_norte',
        local_pos: { x: 0, y: -124 },
        target_room_id: 'alto_sello',
        target_door_id: 'alto_sur',
        is_locked: true,
        gateId: 'gate.alto_sello_ascent',
        requiresKeyItem: 'crystal_shard_main',
        get lockedReason() { return _t('mapa.sellado_gate_alto_sello_ascent'); },
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_vega_ruinas',
        local_pos: { x: 0, y: -72 },
        spawnX: 0,
        spawnZ: 12.0,
        get title() { return _t('mapa.anfiteatro_de_la_vigilia'); },
        get description() { return _t('mapa.circulo_de_piedra_donde_aguardo'); },
        unlocked: false,
      },
    ],
  },

  sima_cuarzo: {
    id: 'sima_cuarzo',
    get name() { return _t('mapa.la_sima_de_cuarzo'); },
    get subtitle() { return _t('mapa.mazmorra_veta_profunda'); },
    get lore() { return _t('mapa.caverna_subterranea_de_cristal_azulado'); },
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
        get lockedReason() { return _t('mapa.el_latido_de_maren_sella'); },
      },
    ],
    fast_travel_points: [
      {
        poi_id: 'poi_sima_veta',
        local_pos: { x: -186, y: -74 },
        spawnX: 12.5,
        spawnZ: 0,
        get title() { return _t('mapa.umbral_de_la_veta_profunda'); },
        get description() { return _t('mapa.entrada_cristalina_de_la_caverna'); },
        unlocked: false,
      },
    ],
  },

  alto_sello: {
    id: 'alto_sello',
    get name() { return _t('mapa.alto_sello'); },
    get subtitle() { return _t('mapa.sede_de_la_iglesia_altar'); },
    get lore() { return _t('mapa.santuario_carmesi_donde_late_el'); },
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
        get title() { return _t('mapa.atrio_del_cristal_madre'); },
        get description() { return _t('mapa.escalinata_principal_frente_al_altar'); },
        unlocked: false,
      },
    ],
  },

  cripta_ceniza: {
    id: 'cripta_ceniza',
    get name() { return _t('mapa.cripta_de_la_ceniza'); },
    get subtitle() { return _t('mapa.catacumba_brasas_y_tambaleo'); },
    get lore() { return _t('mapa.osario_subterraneo_bajo_los_prados'); },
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
        get title() { return _t('mapa.boveda_de_brasas'); },
        get description() { return _t('mapa.entrada_de_la_catacumba_de'); },
        unlocked: false,
      },
    ],
  },

  capilla_escarcha: {
    id: 'capilla_escarcha',
    get name() { return _t('mapa.capilla_de_la_escarcha'); },
    get subtitle() { return _t('mapa.nave_helada_frio_y_celeridad'); },
    get lore() { return _t('mapa.antigua_nave_eclesiastica_sepultada_en'); },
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
        get title() { return _t('mapa.nave_de_escarcha'); },
        get description() { return _t('mapa.capilla_sellada_por_la_iglesia'); },
        unlocked: false,
      },
    ],
  },

  claustro_juicio: {
    id: 'claustro_juicio',
    get name() { return _t('mapa.claustro_del_juicio'); },
    get subtitle() { return _t('mapa.patio_inquisitorial_marca_y_tormenta'); },
    get lore() { return _t('mapa.patio_de_los_inquisidores_del'); },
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
        get title() { return _t('mapa.atrio_inquisitorial'); },
        get description() { return _t('mapa.claustro_de_elite_al_este'); },
        unlocked: false,
      },
    ],
  },

  bosque_petrificado: {
    id: 'bosque_petrificado',
    get name() { return _t('mapa.bosque_petrificado'); },
    get subtitle() { return _t('mapa.arboleda_de_piedra_ceniza_y'); },
    get lore() { return _t('mapa.la_resonancia_seco_los_arboles'); },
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
        get title() { return _t('mapa.claro_del_norte'); },
        get description() { return _t('mapa.entrada_al_bosque_de_piedra'); },
        unlocked: false,
      },
    ],
  },

  marisma_sal: {
    id: 'marisma_sal',
    get name() { return _t('mapa.marisma_de_sal'); },
    get subtitle() { return _t('mapa.salinas_viejas_costra_y_marea'); },
    get lore() { return _t('mapa.cuando_el_rio_dejo_de'); },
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
        get title() { return _t('mapa.muelle_del_salinero'); },
        get description() { return _t('mapa.orilla_de_la_marisma_al'); },
        unlocked: false,
      },
    ],
  },

  balsa_hundida: {
    id: 'balsa_hundida',
    get name() { return _t('mapa.balsa_hundida'); },
    get subtitle() { return _t('mapa.sala_de_subjefe_marisma_de'); },
    get lore() { return _t('mapa.el_fondo_de_la_balsa'); },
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
    get name() { return _t('mapa.camara_del_horno'); },
    get subtitle() { return _t('mapa.sala_de_subjefe_cripta_de'); },
    get lore() { return _t('mapa.tras_la_reja_oeste_de'); },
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
    get name() { return _t('mapa.abside_del_coro'); },
    get subtitle() { return _t('mapa.sala_de_subjefe_capilla_de'); },
    get lore() { return _t('mapa.al_sur_de_la_nave'); },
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
    get name() { return _t('mapa.cumbres_heladas'); },
    get subtitle() { return _t('mapa.santuario_alto_hielo_y_ventisca'); },
    get lore() { return _t('mapa.el_santuario_mas_alto_de'); },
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
        get title() { return _t('mapa.senda_del_peregrino'); },
        get description() { return _t('mapa.subida_al_santuario_al_norte'); },
        unlocked: false,
      },
    ],
  },

  minas_cuarzo: {
    id: 'minas_cuarzo',
    get name() { return _t('mapa.minas_de_cuarzo'); },
    get subtitle() { return _t('mapa.galerias_vias_y_vetas_vivas'); },
    get lore() { return _t('mapa.de_aqui_salio_el_cuarzo'); },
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
        get title() { return _t('mapa.bocamina'); },
        get description() { return _t('mapa.entrada_de_las_galerias_al'); },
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
