import type { EnemyKind } from '../systems/combat';
import type { ZoneId } from '../types';

/** Subjefes del primer tramo. Sustitutos provisionales hasta que llegue su animacion. */
export interface SubjefeDef {
  id: string;
  nombre: string;
  zona: ZoneId;
  nivel: number;
  vida: number;
  ataque: number;
  sustituto: EnemyKind;
  fragmento: 'garza' | 'mastin' | 'confesor';
  /** id de CRAFT_RECIPES; null si la receta aun no existe en el juego */
  receta: string | null;
}

export const SUBJEFES: SubjefeDef[] = [
  {
    id: 'garza_blanca',
    nombre: 'Garza Blanca del Salar',
    zona: 'balsa_hundida',
    nivel: 6,
    vida: 320,
    ataque: 15,
    sustituto: 'garza_vieja',
    fragmento: 'garza',
    receta: 'craft_crystal_splinter_t2',
  },
  {
    id: 'mastin_brasas',
    nombre: 'Mastín de Brasas',
    zona: 'camara_horno',
    nivel: 8,
    vida: 420,
    ataque: 17,
    sustituto: 'sabueso',
    fragmento: 'mastin',
    receta: 'craft_ash_vest_t2',
  },
  {
    id: 'confesor_pendulo',
    nombre: 'Confesor del Péndulo',
    zona: 'abside_coro',
    nivel: 10,
    vida: 520,
    ataque: 19,
    sustituto: 'acolito_inquisidor',
    fragmento: 'confesor',
    receta: 'craft_ember_ring_t3',
  },
];

export const subjefeDeZona = (zona: ZoneId): SubjefeDef | undefined => SUBJEFES.find((s) => s.zona === zona);
export const subjefeDeFragmento = (f: SubjefeDef['fragmento']): SubjefeDef => SUBJEFES.find((s) => s.fragmento === f)!;
