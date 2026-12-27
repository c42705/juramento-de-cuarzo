import type { PersistentProgress, ZoneId } from '../types';

/** Subjefes del primer tramo. Vida ajustada con el robot para que la pelea dure 1,5-2,5 minutos; al aparecer se multiplica por la potencia de su nivel. */
export interface SubjefeDef {
  id: string;
  nombre: string;
  zona: ZoneId;
  nivel: number;
  vida: number;
  ataque: number;
  escala: number;
  fragmento: 'garza' | 'mastin' | 'confesor';
  /** id de CRAFT_RECIPES; null si la receta aun no existe en el juego */
  receta: string | null;
}

export const SUBJEFES: SubjefeDef[] = [
  {
    id: 'garza_blanca',
    nombre: 'Garza Blanca del Salar',
    zona: 'balsa_hundida',
    nivel: 14,
    vida: 4800,
    ataque: 15,
    escala: 3.6,
    fragmento: 'garza',
    receta: 'craft_salt_saber_t2',
  },
  {
    id: 'mastin_brasas',
    nombre: 'Mastín de Brasas',
    zona: 'camara_horno',
    nivel: 20,
    vida: 5400,
    ataque: 17,
    escala: 3.1,
    fragmento: 'mastin',
    receta: 'craft_ash_greatsword_t2',
  },
  {
    id: 'confesor_pendulo',
    nombre: 'Confesor del Péndulo',
    zona: 'abside_coro',
    nivel: 25,
    vida: 6000,
    ataque: 19,
    escala: 3.3,
    fragmento: 'confesor',
    receta: 'craft_quartz_estoc_t3',
  },
];

export const subjefeDeZona = (zona: ZoneId): SubjefeDef | undefined => SUBJEFES.find((s) => s.zona === zona);
export const subjefeDeFragmento = (f: SubjefeDef['fragmento']): SubjefeDef => SUBJEFES.find((s) => s.fragmento === f)!;

/** Horas del mundo (24 son 5 minutos de juego) que tarda en volver un subjefe vencido */
export const HORAS_REGRESO = 24;
/** ¿Espera en su sala la version especial? Solo de noche, y pasado un dia desde la ultima vez que cayo. */
export const nocheEspecial = (p: PersistentProgress, s: SubjefeDef): boolean =>
  p.subjefesVencidos[s.fragmento] && (p.worldTimeHours >= 20 || p.worldTimeHours < 5) && p.horasMundo - p.subjefeCayo[s.fragmento] >= HORAS_REGRESO;
