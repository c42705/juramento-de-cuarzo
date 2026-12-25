// Generado por tools/mundo/interiores.py: no editar a mano
/** x, y, ancho y alto en pixeles del atlas */
export const ATLAS_INTERIOR = { w: 512, h: 256, px: 0.0348 };
export const PIEZAS_INTERIOR = {
  alfombra: [110, 0, 76, 64],
  alfombra_azul: [188, 0, 76, 64],
  alfombra_azul_fleco: [114, 155, 76, 7],
  alfombra_fleco: [36, 155, 76, 7],
  alfombra_morada: [266, 0, 76, 64],
  alfombra_morada_fleco: [192, 155, 76, 7],
  antorcha: [189, 110, 16, 28],
  cadena: [94, 110, 9, 40],
  carambanos: [287, 110, 60, 20],
  cascote: [0, 155, 34, 13],
  estante: [32, 110, 60, 43],
  huesos: [437, 110, 36, 14],
  libros: [409, 110, 26, 15],
  nicho: [141, 110, 46, 33],
  nicho_urna: [105, 110, 34, 36],
  nieve: [349, 110, 58, 20],
  nieve_chica: [475, 110, 30, 13],
  pendon: [424, 0, 30, 43],
  pendon_azul: [0, 110, 30, 43],
  pendon_rojo: [456, 0, 30, 43],
  sello: [0, 0, 108, 108],
  tela: [229, 110, 28, 24],
  urna: [207, 110, 20, 27],
  velas: [259, 110, 26, 21],
  vidriera: [344, 0, 38, 43],
  vidriera_rota: [384, 0, 38, 43],
} as const satisfies Record<string, readonly [number, number, number, number]>;
export type PiezaInterior = keyof typeof PIEZAS_INTERIOR;
