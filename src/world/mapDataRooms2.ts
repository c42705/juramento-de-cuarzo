import { t as _t } from '../i18n/index';
import type { ZoneId } from '../types';
import type { MapRoomData } from './mapDataTypes';

export const MAP_ROOMS_B: Partial<Record<ZoneId, MapRoomData>> = {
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

  altar_helado: {
    id: 'altar_helado',
    get name() { return _t('mapa.altar_helado'); },
    get subtitle() { return _t('mapa.sala_helada_frio_y_fuego'); },
    get lore() { return _t('mapa.en_el_extremo_este_del_sendero'); },
    center: { x: 282, y: 42 },
    accentColor: '#6ee8ff',
    polygon_points: [
      { x: 266, y: 26 }, { x: 298, y: 26 }, { x: 298, y: 58 }, { x: 266, y: 58 },
    ],
    doors: [
      { door_id: 'altar_oeste', local_pos: { x: 266, y: 42 }, target_room_id: 'sendero_molino', target_door_id: 'molino_este', is_locked: false },
    ],
    fast_travel_points: [],
    // Entrada desde el extremo este del Sendero del Molino: spawnX: 0, spawnZ: 17
  },
};
