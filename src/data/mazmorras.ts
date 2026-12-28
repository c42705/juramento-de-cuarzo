import { t as _t } from '../i18n/index';
import type { EnemyKind } from '../systems/combat';
import type { AccessoryId, StatusType, ZoneId } from '../types';

/**
 * Planos de las mazmorras. Rejilla de 22x22 casillas de 2 m; arriba es el norte (fondo de la pantalla).
 *   #  muro          .  suelo            p  pilar con farol
 *   x  muro agrietado (se rompe a golpes) b  barril o caja (se rompe, a veces da monedas)
 *   k  llave         D  puerta de llave   c  cofre
 *   i  cristal que se enciende al golpearlo; S  reja que se abre con todos encendidos
 *   W  reja que se abre al vencer a los guardianes marcados con guarda
 *   t  cristal alterno: cambia que barreras estan alzadas; A alzadas al entrar, B bajadas
 *   ^  trampa que brota a ratos            1-9  enemigos
 *   =  via (solo dibujo)  v  vagoneta que se empuja  X  tapon que solo rompe la vagoneta
 *   ~  suelo del lugar: hielo que resbala en las cumbres, agua que frena en la marisma
 *   %  tierra rota del bosque: las raices brotan donde se para Sela
 *   q  costra de sal: aguanta un paso
 *   o  tocon: se despiertan por edad (anillos)
 *   h  cofre metido en hielo: solo lo libera el fuego
 *   l  farol que se apaga  V  roca que se abre con todos los faroles l apagados
 *   s  mueble del lugar, estorba: sarcofago en la cripta, banco en la capilla, atril en el claustro
 * Tras tocar un plano: node tools/pruebas/mazmorras.mjs comprueba que se puede terminar y que nadie queda encerrado.
 */
export const LADO = 22;
export const CASILLA = 2;
export type Tema = 'brasa' | 'escarcha' | 'cuarzo' | 'mina' | 'cumbre' | 'bosque' | 'sal';
export interface Premio { item?: string; cantidad?: number; accesorio?: AccessoryId; monedas?: number }
export interface Plano {
  tema: Tema;
  mapa: string[];
  enemigos: Record<string, { kind: EnemyKind; guarda?: boolean }>;
  /** en orden de lectura del plano: de arriba abajo y de izquierda a derecha */
  cofres: Premio[];
  trampa: { estado: StatusType; ciclo: number; nuevo?: StatusType };
  /** como se llama lo que se enciende (i) y que dice la reja (S), si no son cristales */
  textos?: { luz: string; luces: string; reja: string; pista: string; abre: string };
  /** anillos de cada tocon (o), en el orden en que se leen */
  anillos?: number[];
  /** rafagas que empujan: segundos entre una y otra */
  viento?: number;
}

export const PLANOS: Partial<Record<ZoneId, Plano>> = {
  // Llave al norte tras un muro agrietado; guardianes al sur; santuario cerrado al oeste
  cripta_ceniza: {
    tema: 'brasa',
    mapa: [
      '######################',
      '######################',
      '########s....s########',
      '########p.k..p##bc.b##',
      '########.1..2.##....##',
      '########......##.bb.##',
      '##########xx######x###',
      '##s..s##......##....##',
      '##p..p##.p..p.##b.s.##',
      '##....##..^^..##....##',
      '##.c..DD.^..^........#',
      '##....DD.^..^........#',
      '##.3.3##..^^..##....##',
      '##p..p##.p..p.##.bs.##',
      '##....##......##....##',
      '##########..##########',
      '##bb..##s....s########',
      '##.c..WW.4..5.########',
      '##....WW......########',
      '##b..b##b.^^.b########',
      '######################',
      '######################',
    ],
    enemigos: {
      1: { kind: 'errante_ceniza' }, 2: { kind: 'acolito' }, 3: { kind: 'errante_ceniza' },
      4: { kind: 'sabueso', guarda: true }, 5: { kind: 'errante_ceniza', guarda: true },
    },
    cofres: [{ item: 'potion_major', cantidad: 1 }, { accesorio: 'acc.ember_ring' }, { item: 'elemental_catalyst', cantidad: 1, monedas: 60 }],
    trampa: { estado: 'burn', ciclo: 3.4 },
  },
  // Dos cristales por encender, uno en cada ala, abren la nave del sur
  capilla_escarcha: {
    tema: 'escarcha',
    mapa: [
      '######################',
      '#########....#########',
      '#########....#########',
      '#########....#########',
      '##########..##########',
      '######..........######',
      '######.p..b..p..######',
      '##...#..........#...##',
      '##.i.#....11....#.i.##',
      '##...#.ss....ss.#...##',
      '##...^...p..p...x...##',
      '##.b.^.ss....ss.x.b.##',
      '##...#..........#.2.##',
      '##..##..........##..##',
      '##xx######SS##########',
      '##..######SS##########',
      '##..#............#####',
      '##c.#.p...33...p.#####',
      '##bb#......c.....#####',
      '#####.b..^^....b.#####',
      '######################',
      '######################',
    ],
    enemigos: { 1: { kind: 'vigia_escarcha' }, 2: { kind: 'sabueso_tormenta' }, 3: { kind: 'vigia_escarcha' } },
    cofres: [{ item: 'resurrection_ember', cantidad: 1 }, { accesorio: 'acc.swift_boots' }],
    trampa: { estado: 'chill', ciclo: 3.2 },
  },
  // Claustro en anillo: el cristal alterno abre el patio y cierra el paso del sur
  claustro_juicio: {
    tema: 'cuarzo',
    mapa: [
      '######################',
      '#####..###############',
      '####......A.......####',
      '####.p....A......p####',
      '####b.....A....b..####',
      '####...########...####',
      '####...#s....s#...####',
      '####.t.#.1..1.#...####',
      '####...#......#.2.#..#',
      '####...#.p..p.#...#..#',
      '#......#..k...A...D.c#',
      '#......#..t...A...D..#',
      '####...#.p..p.#...#33#',
      '####...#......#...#..#',
      '####...#......#.t.####',
      '####...#s....s#...#b.#',
      '####BBB########^^^#.c#',
      '####.......^......x..#',
      '####.p..2..^....bp#..#',
      '####b......^......####',
      '######################',
      '######################',
    ],
    enemigos: { 1: { kind: 'acolito_inquisidor' }, 2: { kind: 'sabueso_tormenta' }, 3: { kind: 'errante_ceniza' } },
    cofres: [{ item: 'vein_core', cantidad: 1, monedas: 80 }, { item: 'potion_major', cantidad: 2 }],
    trampa: { estado: 'marked', ciclo: 3.0, nuevo: 'silence' },
  },
  // Tres tocones por orden de edad abren el tronco del Arbol Padre, al sur. En medio, tierra rota donde brotan raices
  bosque_petrificado: {
    tema: 'bosque',
    mapa: [
      '######################',
      '##########..##########',
      '########......########',
      '######....1.....######',
      '#####..o.........#####',
      '#####...###..##...####',
      '####...####..###...###',
      '###...####....###..c##',
      '##..2..##..p...##...##',
      '##.....b.%%%%...#..%%#',
      '##.......%%%%%..x..%%#',
      '###...##.%%c%%..###.##',
      '####.###..%%%..####..#',
      '####..###....####..3.#',
      '#####..###..###...o.##',
      '##c.%%..##..##....####',
      '##..%%%..#..#..s...###',
      '###..o.............###',
      '######...#SS#...######',
      '#########....#########',
      '#########.c..#########',
      '######################',
    ],
    enemigos: { 1: { kind: 'lenador' }, 2: { kind: 'talador' }, 3: { kind: 'lenador' } },
    cofres: [{ item: 'potion_major', cantidad: 1, monedas: 40 }, { item: 'elemental_catalyst', cantidad: 1, monedas: 60 }, { monedas: 90 }, { accesorio: 'acc.amber_heart', monedas: 50 }],
    trampa: { estado: 'stagger', ciclo: 3, nuevo: 'petrify' },
    anillos: [5, 3, 8],
    textos: { get luz() { return _t('mazmorras.tocon'); }, luces: 'tocones', get reja() { return _t('mazmorras.raices_del_arbol_padre'); }, get pista() { return _t('mazmorras.las_raices_no_ceden_hay'); }, get abre() { return _t('mazmorras.el_arbol_padre_reconoce_a'); } },
  },
  // Dos compuertas vacian la balsa donde se hundio la barca. La costra fina solo aguanta un paso
  marisma_sal: {
    tema: 'sal',
    mapa: [
      '######################',
      '######################',
      '###...####....########',
      '###.i..##..c...####..#',
      '###....qqq....####.c.#',
      '####..####~~..###..~~#',
      '#####.###~~~~..##.~~~#',
      '###...##~~~~~...1.~~##',
      '##..2..=====~.......##',
      '##..s..~~~~~~..p.....#',
      '##.....~~~~~.........#',
      '###....####..........#',
      '###.p..###..3...s....#',
      '####...##..##.....####',
      '#####.###.####qq######',
      '####..SSSSS###qq######',
      '####..SSSSSSS#qq.#####',
      '####..SSSSSSSS...#####',
      '#####.SSScSSSS..######',
      '######SSSSSS..i..#####',
      '#########....#########',
      '######################',
    ],
    enemigos: { 1: { kind: 'garza' }, 2: { kind: 'garza_vieja' }, 3: { kind: 'garza' } },
    cofres: [{ monedas: 45 }, { item: 'potion_minor', cantidad: 2, monedas: 25 }, { accesorio: 'acc.salt_shell', monedas: 40 }],
    trampa: { estado: 'burn', ciclo: 3, nuevo: 'brine' },
    textos: { luz: 'compuerta', luces: 'compuertas', get reja() { return _t('mazmorras.balsa_honda'); }, get pista() { return _t('mazmorras.demasiado_honda_si_las_dos'); }, get abre() { return _t('mazmorras.la_balsa_se_vacia_asoma'); } },
  },
  // Tres braseros abren el santuario del norte: uno en la cornisa del oeste, otro en medio del lago helado y otro en el mirador del sureste
  cumbres_heladas: {
    tema: 'cumbre',
    mapa: [
      '######################',
      '######################',
      '########..c...########',
      '########......########',
      '########......########',
      '##########SS##########',
      '###.b.####..####.c.###',
      '##s.i..#......#.....##',
      '##............~~~~..##',
      '##..1..#..p..~~~~~~.##',
      '###...##.....~~~~~~^##',
      '####..##..2..~~~i~~.##',
      '####..##.....~~h~~~^##',
      '####^.###....~~~~~..##',
      '####.^####....~~~..###',
      '####..####.....3.s####',
      '####...........#######',
      '#####s..##..##...#####',
      '#####b.c##..##.i.#####',
      '##########..##########',
      '##########..##########',
      '######################',
    ],
    enemigos: { 1: { kind: 'guardian' }, 2: { kind: 'vigia_escarcha' }, 3: { kind: 'guardian' } },
    cofres: [{ accesorio: 'acc.summit_bell', monedas: 60 }, { item: 'potion_major', cantidad: 1, monedas: 40 }, { item: 'elemental_catalyst', cantidad: 2, monedas: 80 }, { item: 'resurrection_ember', cantidad: 1 }],
    trampa: { estado: 'chill', ciclo: 3.2 },
    textos: { luz: 'brasero', luces: 'braseros', get reja() { return _t('mazmorras.puerta_helada_faltan_fuegos'); }, get pista() { return _t('mazmorras.el_hielo_no_cede_la'); }, get abre() { return _t('mazmorras.los_tres_fuegos_arden_el'); } },
    viento: 9,
  },
  // Llave al fondo de la galeria por donde pasan las vagonetas; al este, el salon de la geoda; al oeste, la camara tras el tapon
  minas_cuarzo: {
    tema: 'mina',
    mapa: [
      '######################',
      '######################',
      '####b...#####...b#####',
      '###.k....###....1..###',
      '##=================###',
      '##..s..2...s..2.s..###',
      '####..######..########',
      '####c.######..########',
      '#######b....3..##b...#',
      '##b.#....p......#l..5#',
      '#...#...........#...c#',
      '#...X=========v=D....#',
      '#c..#....4......D..s.#',
      '#####...........#^..^#',
      '######b...p....##.l.5#',
      '########......###....#',
      '#########....####bl..#',
      '##########..#######V##',
      '##########..#####...s#',
      '##########..#####c...#',
      '##########..##########',
      '######################',
    ],
    enemigos: { 1: { kind: 'minero' }, 2: { kind: 'errante' }, 3: { kind: 'capataz' }, 4: { kind: 'minero' }, 5: { kind: 'errante' } },
    cofres: [{ item: 'potion_major', cantidad: 1, monedas: 35 }, { item: 'crystal_splinter', cantidad: 3, monedas: 40 }, { item: 'vein_core', cantidad: 1, monedas: 60 }, { accesorio: 'acc.miner_lamp', monedas: 40 }],
    trampa: { estado: 'marked', ciclo: 3.6, nuevo: 'bleed' },
  },
  // Tres salas de subjefe del primer tramo: ruedo limpio, cofre al fondo tras la reja W
  balsa_hundida: {
    tema: 'sal',
    mapa: [
      '######################',
      '######################',
      '#########....#########',
      '#########.c..#########',
      '#########.WW.#########',
      '###..............#####',
      '##................####',
      '##................####',
      '##................####',
      '##.......1........####',
      '##................####',
      '##...q.........q..####',
      '##................####',
      '##................####',
      '##..q..........q..####',
      '###..............#####',
      '#######......#########',
      '#######......#########',
      '#######......#########',
      '#######......#########',
      '######################',
      '######################',
    ],
    enemigos: { 1: { kind: 'garza_blanca', guarda: true } },
    cofres: [{ item: 'potion_minor', cantidad: 2, monedas: 30 }],
    trampa: { estado: 'burn', ciclo: 3 },
  },
  camara_horno: {
    tema: 'brasa',
    mapa: [
      '######################',
      '######################',
      '#########....#########',
      '#########.c..#########',
      '#########.WW.#########',
      '###..............#####',
      '##................####',
      '##..^............^####',
      '##................####',
      '##.......1........####',
      '##................####',
      '##................####',
      '##................####',
      '##................####',
      '##..^............^####',
      '###..............#####',
      '#######......#########',
      '#######......#########',
      '#######......#########',
      '#######......#########',
      '######################',
      '######################',
    ],
    enemigos: { 1: { kind: 'mastin_brasas', guarda: true } },
    cofres: [{ item: 'elemental_catalyst', cantidad: 1, monedas: 40 }],
    trampa: { estado: 'burn', ciclo: 3.4 },
  },
  abside_coro: {
    tema: 'escarcha',
    mapa: [
      '######################',
      '######################',
      '#########....#########',
      '#########.c..#########',
      '#########.WW.#########',
      '###..............#####',
      '##................####',
      '##..p............p####',
      '##................####',
      '##.......1........####',
      '##................####',
      '##................####',
      '##................####',
      '##................####',
      '##..p............p####',
      '###..............#####',
      '#######......#########',
      '#######......#########',
      '#######......#########',
      '#######......#########',
      '######################',
      '######################',
    ],
    enemigos: { 1: { kind: 'confesor_pendulo', guarda: true } },
    cofres: [{ item: 'potion_major', cantidad: 1, monedas: 40 }],
    trampa: { estado: 'chill', ciclo: 3.2 },
  },
};
