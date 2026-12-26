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
 *   ~  suelo del lugar: hielo que resbala en las cumbres
 *   h  cofre metido en hielo: solo lo libera el fuego
 *   l  farol que se apaga  V  roca que se abre con todos los faroles l apagados
 *   s  mueble del lugar, estorba: sarcofago en la cripta, banco en la capilla, atril en el claustro
 * Tras tocar un plano: node tools/pruebas/mazmorras.mjs comprueba que se puede terminar y que nadie queda encerrado.
 */
export const LADO = 22;
export const CASILLA = 2;
export type Tema = 'brasa' | 'escarcha' | 'cuarzo' | 'mina' | 'cumbre';
export interface Premio { item?: string; cantidad?: number; accesorio?: AccessoryId; monedas?: number }
export interface Plano {
  tema: Tema;
  mapa: string[];
  enemigos: Record<string, { kind: EnemyKind; guarda?: boolean }>;
  /** en orden de lectura del plano: de arriba abajo y de izquierda a derecha */
  cofres: Premio[];
  trampa: { estado: StatusType; ciclo: number };
  /** como se llama lo que se enciende (i) y que dice la reja (S), si no son cristales */
  textos?: { luz: string; luces: string; reja: string; pista: string; abre: string };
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
    trampa: { estado: 'marked', ciclo: 3.0 },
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
    enemigos: { 1: { kind: 'vigia_escarcha' }, 2: { kind: 'acolito' }, 3: { kind: 'errante' } },
    cofres: [{ accesorio: 'acc.summit_bell', monedas: 60 }, { item: 'potion_major', cantidad: 1, monedas: 40 }, { item: 'elemental_catalyst', cantidad: 2, monedas: 80 }, { item: 'resurrection_ember', cantidad: 1 }],
    trampa: { estado: 'chill', ciclo: 3.2 },
    textos: { luz: 'brasero', luces: 'braseros', reja: 'Puerta helada · faltan fuegos', pista: 'El hielo no cede. La losa del camino hablaba de tres fuegos.', abre: 'Los tres fuegos arden: el hielo de la puerta se deshace' },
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
    enemigos: { 1: { kind: 'acolito' }, 2: { kind: 'errante' }, 3: { kind: 'errante_ceniza' }, 4: { kind: 'errante' }, 5: { kind: 'vigia_escarcha' } },
    cofres: [{ item: 'potion_major', cantidad: 1, monedas: 35 }, { item: 'crystal_splinter', cantidad: 3, monedas: 40 }, { item: 'vein_core', cantidad: 1, monedas: 60 }, { accesorio: 'acc.miner_lamp', monedas: 40 }],
    trampa: { estado: 'marked', ciclo: 3.6 },
  },
};
