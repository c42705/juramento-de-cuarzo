import type { PersistentProgress, SubjefeClave, ZoneId } from '../types';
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
  fragmento: SubjefeClave;
  /** marca de la llave que suelta (llave_bosque, llave_minas, llave_cumbres); solo los tres de la puerta de Alto Sello */
  llave?: 'llave_bosque' | 'llave_minas' | 'llave_cumbres';
  /** id de CRAFT_RECIPES; null si la receta aun no existe en el juego */
  receta: string | null;
}

export const SUBJEFES: SubjefeDef[] = datos.subjefes as unknown as SubjefeDef[];

/** Los tres del primer tramo: sus fragmentos abren la barrera de Vega. Los de las llaves no cuentan para ella. */
export const SUBJEFES_SELLO = SUBJEFES.filter((s) => !s.llave) as Array<SubjefeDef & { fragmento: 'garza' | 'mastin' | 'confesor' }>;

export const subjefeDeZona = (zona: ZoneId): SubjefeDef | undefined => SUBJEFES.find((s) => s.zona === zona);
export const subjefeDeFragmento = (f: SubjefeDef['fragmento']): SubjefeDef => SUBJEFES.find((s) => s.fragmento === f)!;

/** Horas del mundo (24 son 5 minutos de juego) que tarda en volver un subjefe vencido */
export const HORAS_REGRESO = datos.horasRegreso;
/** ¿Espera en su sala la version especial? Solo de noche, y pasado un dia desde la ultima vez que cayo. */
export const nocheEspecial = (p: PersistentProgress, s: SubjefeDef): boolean =>
  !s.llave && p.subjefesVencidos[s.fragmento] && (p.worldTimeHours >= 20 || p.worldTimeHours < 5) && p.horasMundo - p.subjefeCayo[s.fragmento] >= HORAS_REGRESO;
