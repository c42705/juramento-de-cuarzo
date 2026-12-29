import { t as _t } from '../i18n/index';
import type { StatusType, WeaponId } from '../types';

/**
 * TODAS las cifras del encargo «un especial y un golpe propios para seis armas» (27-12-2026):
 * especiales de las nueve armas, mejoras por nivel de Sela, Salitre en enemigos y pasiva de la Hoja de Vado.
 * Ningun otro fichero debe repetir estos numeros: aqui quedan juntos y comentados.
 *
 * D = dano base que hacia «Filo de Cuarzo» a un solo rival: Math.round(ATK * 1.7 + MAG).
 * Los multiplicadores de dano de cada especial se aplican sobre D.
 */

/** Formula de D (la que usaba el antiguo Filo de Cuarzo). */
export const D_ATK = 1.7;
export const danoBaseEspecial = (atk: number, mag: number): number => Math.round(atk * D_ATK + mag);

export type TipoEspecial = 'legendario' | 'ultimoFilo' | 'corriente' | 'facetas' | 'marea' | 'derrumbe' | 'aguja';

export interface EspecialDef {
  nombre: string;
  /** Frase seca de lo que hace (se muestra al explicar el especial). */
  texto: string;
  tipo: TipoEspecial;
  /** Danos totales sobre un rival, en multiplos de D. En Ultimo Filo es el minimo a vida llena. */
  mult: number;
  /** Solo Ultimo Filo: maximo multiplicador con la vida de Sela al 10 % o menos. */
  multMax?: number;
  /** Solo Ultimo Filo: fraccion de vida a partir de la cual se alcanza multMax. */
  vidaMinima?: number;
  /** Alcance maximo en metros (Ultimo Filo, Marea Blanca, Derrumbe, Aguja del Cuarzo). */
  alcance?: number;
  /** Radio de cada tajo (Ultimo Filo, Corriente del Vado, Mil Facetas). */
  radio?: number;
  /** Anchura de la linea/corredor (Derrumbe, Aguja del Cuarzo). */
  anchura?: number;
  /** Numero de golpes (Corriente del Vado, Mil Facetas). */
  golpes?: number;
  /** Metros que avanza Sela (Corriente del Vado). */
  avance?: number;
  /** Radio en metros para buscar rival (Mil Facetas). */
  buscaRival?: number;
  /** Separacion tras el rival (Mil Facetas). */
  trasRival?: number;
  /** Velocidad del proyectil en m/s (Marea Blanca). */
  velocidad?: number;
  /** Estado que deja y duracion (Marea Blanca: Salitre 6 s). */
  estado?: { id: StatusType; duracion: number };
  /** Multiplicador de dano de postura (Derrumbe: triple). */
  posturaMult?: number;
  /** Desplazamiento del centro del golpe respecto a Sela (Ultimo Filo). */
  centro?: number;
}

export const ESPECIALES: Record<WeaponId, EspecialDef> = {
  'weapon.cracked_sword': {
    get nombre() { return _t('especiales.ultimo_filo'); },
    get texto() { return _t('especiales.un_solo_tajo_enorme_al'); },
    tipo: 'ultimoFilo', mult: 0.8, multMax: 1.6, vidaMinima: 0.1, alcance: 4.6, radio: 2.2, centro: 2.4,
  },
  'weapon.vado_blade': {
    get nombre() { return _t('especiales.corriente_del_vado'); },
    get texto() { return _t('especiales.cinco_tajos_seguidos_avanzando_cinco'); },
    tipo: 'corriente', mult: 1, golpes: 5, avance: 5, radio: 2.8,
  },
  'weapon.quartz_dagger': {
    get nombre() { return _t('especiales.mil_facetas'); },
    get texto() { return _t('especiales.aparece_tras_el_rival_mas'); },
    tipo: 'facetas', mult: 1.1, golpes: 8, buscaRival: 6, radio: 1.5, trasRival: 0.75,
  },
  'weapon.salt_saber': {
    get nombre() { return _t('especiales.marea_blanca'); },
    get texto() { return _t('especiales.una_ola_ancha_avanza_ocho'); },
    tipo: 'marea', mult: 0.8, alcance: 8, radio: 2.6, velocidad: 10, estado: { id: 'brine', duracion: 6 },
  },
  'weapon.ash_greatsword': {
    get nombre() { return _t('especiales.derrumbe'); },
    get texto() { return _t('especiales.una_grieta_recta_de_siete'); },
    tipo: 'derrumbe', mult: 0.9, alcance: 7, anchura: 1.1, posturaMult: 3,
  },
  'weapon.quartz_estoc': {
    get nombre() { return _t('especiales.aguja_del_cuarzo'); },
    get texto() { return _t('especiales.una_estocada_que_atraviesa_a'); },
    tipo: 'aguja', mult: 1, alcance: 9, anchura: 0.9, velocidad: 18,
  },
  'weapon.gray_resin_blade': {
    get nombre() { return _t('especiales.ultimo_filo'); },
    get texto() { return _t('especiales.un_solo_tajo_enorme_al'); },
    tipo: 'ultimoFilo', mult: 0.9, multMax: 1.6, vidaMinima: 0.1, alcance: 4.8, radio: 2.3, centro: 2.4,
  },
  'weapon.deep_vein_saber': {
    get nombre() { return _t('especiales.corriente_del_vado'); },
    get texto() { return _t('especiales.cinco_tajos_seguidos_avanzando_cinco'); },
    tipo: 'corriente', mult: 1.05, golpes: 5, avance: 5, radio: 2.8,
  },
  'weapon.high_watch_blade': {
    get nombre() { return _t('especiales.aguja_del_cuarzo'); },
    get texto() { return _t('especiales.una_estocada_que_atraviesa_a'); },
    tipo: 'aguja', mult: 1.05, alcance: 9, anchura: 0.95, velocidad: 18,
  },
  'weapon.sun_edge': {
    get nombre() { return _t('especiales.amanecer'); },
    get texto() { return _t('especiales.columnas_de_fuego_avanzan_hacia'); },
    tipo: 'legendario', mult: 1,
  },
  'weapon.frost_fang': {
    get nombre() { return _t('especiales.invierno_de_la_sima'); },
    get texto() { return _t('especiales.un_bosque_de_hielo_congela'); },
    tipo: 'legendario', mult: 1,
  },
  'weapon.night_verdict': {
    get nombre() { return _t('especiales.juicio_nocturno'); },
    get texto() { return _t('especiales.cruza_al_rival_y_seis'); },
    tipo: 'legendario', mult: 1,
  },
};

/** Marca en progress.marcas que recuerda que ya se explico el especial de esa arma. */
export const marcaEspecialVisto = (id: WeaponId): string => `especial_visto_${id}`;

/** Salitre en enemigos: 1 % de su vida maxima por segundo; 0,15 % en jefes y subjefes. No se acumula. */
export const SALITRE_ENEMIGO = { comun: 0.01, jefe: 0.0015 } as const;
export const esJefeOSubjefe = (e: { arch: { isBoss: boolean }; esSubjefe?: boolean }): boolean => Boolean(e.arch.isBoss || e.esSubjefe);

/** Mejoras por nivel de Sela, iguales para las nueve armas (se suman al llegar al nivel). */
export const MEJORAS_ESPECIAL = [
  { nivel: 55, dano: 0.1, get texto() { return _t('especiales.10_de_dano_del_especial'); } },
  { nivel: 65, alcance: 0.15, get texto() { return _t('especiales.15_de_alcance_o_anchura'); } },
  { nivel: 75, dano: 0.1, get texto() { return _t('especiales.otro_10_de_dano'); } },
  { nivel: 82, recarga: 0.5, get texto() { return _t('especiales.devuelve_0_5_de_atb'); } },
  { nivel: 88, dano: 0.1, grande: 1.35, get texto() { return _t('especiales.10_de_dano_y_el'); } },
] as const;

/** Escala visual/area del golpe final al nivel 88. */
export const ESCALA_FINAL_88 = 1.35;
/** Recarga de ATB al 82 si el especial acierta al menos una vez. */
export const RECARGA_ATB_82 = 0.5;
/** Alcance/anchura al nivel 65. */
export const ALCANCE_65 = 1.15;

/** Multiplicador de dano del especial segun el nivel de Sela (54: x1; 55: x1,1; 75: x1,2; 88: x1,3). */
export function multDanoEspecial(nivel: number): number {
  let m = 1;
  for (const x of MEJORAS_ESPECIAL) if (nivel >= x.nivel && 'dano' in x) m += x.dano;
  return m;
}
/** Multiplicador de alcance/anchura segun el nivel de Sela (65: x1,15). */
export const multAlcanceEspecial = (nivel: number): number => (nivel >= 65 ? ALCANCE_65 : 1);
/** Recarga de ATB si acierta (82: 0,5). */
export const recargaEspecial = (nivel: number): number => (nivel >= 82 ? RECARGA_ATB_82 : 0);
/** Escala del golpe final al 88 (x1,35). */
export const escalaFinalEspecial = (nivel: number): number => (nivel >= 88 ? ESCALA_FINAL_88 : 1);

/** Mejoras ya desbloqueadas a ese nivel, listas para mostrar donde se explica el especial. */
export function mejorasEspecial(nivel: number): { nivel: number; texto: string; hecha: boolean }[] {
  return MEJORAS_ESPECIAL.map((x) => ({ nivel: x.nivel, texto: x.texto, hecha: nivel >= x.nivel }));
}

/** Mejoras que se abren al pasar de un nivel a otro (aviso al subir, como con los hechizos). */
export function mejorasNuevasDeEspecial(arma: WeaponId, antes: number, ahora: number): string[] {
  const nombre = ESPECIALES[arma]?.nombre ?? _t('especiales.especial');
  return MEJORAS_ESPECIAL.filter((x) => antes < x.nivel && ahora >= x.nivel).map((x) => `${nombre} · ${x.texto}`);
}

/** Pasiva de la Hoja de Vado: cada golpe seguido acelera el siguiente un 4 %, hasta 16 % (4 golpes); se pierde a los 1,5 s sin golpear. */
export const PASIVA_VADO = { paso: 0.04, max: 0.16, ventana: 1.5, acumulable: 4 } as const;

/** Mejora del multiplicador de dano de Ultimo Filo segun la vida de Sela: x0,8 llena -> x1,6 al 10 %. */
export function multUltimoFilo(hp: number, maxHp: number, def: EspecialDef): number {
  const min = def.mult, max = def.multMax ?? def.mult, piso = def.vidaMinima ?? 0.1;
  const frac = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 1;
  const t = Math.max(0, Math.min(1, (1 - frac) / (1 - piso)));
  return min + (max - min) * t;
}

/** Reparte un dano total entero en n golpes con el resto en los ultimos, para que la suma sea exacta. */
export function reparteDano(total: number, n: number): number[] {
  const base = Math.floor(total / n), resto = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i >= n - resto ? 1 : 0));
}
