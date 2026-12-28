import type { PersistentProgress, ZoneId } from '../types';
import datos from '../../contenido/enemigos.json';
import '../i18n/contenido';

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

export const SUBJEFES: SubjefeDef[] = datos.subjefes as unknown as SubjefeDef[];

export const subjefeDeZona = (zona: ZoneId): SubjefeDef | undefined => SUBJEFES.find((s) => s.zona === zona);
export const subjefeDeFragmento = (f: SubjefeDef['fragmento']): SubjefeDef => SUBJEFES.find((s) => s.fragmento === f)!;

/** Horas del mundo (24 son 5 minutos de juego) que tarda en volver un subjefe vencido */
export const HORAS_REGRESO = datos.horasRegreso;
/** ¿Espera en su sala la version especial? Solo de noche, y pasado un dia desde la ultima vez que cayo. */
export const nocheEspecial = (p: PersistentProgress, s: SubjefeDef): boolean =>
  p.subjefesVencidos[s.fragmento] && (p.worldTimeHours >= 20 || p.worldTimeHours < 5) && p.horasMundo - p.subjefeCayo[s.fragmento] >= HORAS_REGRESO;
