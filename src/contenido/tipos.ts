import type { DialogueExpression, EndingId, GateId, ZoneId } from '../types';

/**
 * Forma de los archivos de contenido/ (historia, misiones, personajes). La explicacion para quien escribe esta en
 * contenido/INSTRUCCIONES.md; lo que significa cada condicion y cada efecto, en motor.ts.
 */

/** 'vencido:maren', 'no tiene:quartz_key', 'visitada:a o visitada:b'. En una lista tienen que cumplirse todas. */
export type Cond = string | string[];
/** 'dar:potion_minor:2', 'marca:algo'... o un grupo que solo se hace si se cumple su condicion */
export type Efecto = string | { si: Cond; haz: Efecto[] };
/** Lista que se lee de arriba abajo: vale la primera entrada cuyo 'si' se cumple */
export type Segun = string | Array<{ si?: Cond; pon: string }>;

export interface VozDatos { nombre: string; retrato?: string }
export interface LineaDatos { quien: string; gesto?: DialogueExpression; texto: string }
export interface OpcionDatos {
  texto: string;
  /** dialogo que sigue; sin el, la conversacion termina */
  va?: string;
  /** la opcion solo se ve si se cumple */
  si?: Cond;
  /** se ve siempre, pero si no se cumple solo sale el aviso */
  exige?: { cond: Cond; aviso: string };
  haz?: Efecto[];
  /** terminar por aqui no cumple el objetivo «hablar» */
  aplaza?: boolean;
}
export interface DialogoDatos { lineas: LineaDatos[]; opciones: OpcionDatos[]; avisaNivel?: 'centinela' | 'maren' | 'rey_ciego' }

export interface ObjetivoDatos {
  texto: string;
  derrotar?: string; hablar?: string; reunir?: string; llegar?: ZoneId; cumplir?: Cond;
  cantidad?: number;
  zona?: ZoneId;
}
export interface PasoDatos { si?: Cond; texto: string; cuenta?: string[] }
export interface MisionDatos {
  tipo: 'principal' | 'secundaria';
  titulo: string;
  resumen: string;
  descripcion: string;
  zona: ZoneId;
  /** personaje o sitio que lleva la señal flotante */
  senala?: string;
  tambienSenala?: string;
  jefe?: 'centinela' | 'maren' | 'rey_ciego';
  /** cuando aparece en el diario; sin esto, solo con el efecto 'empieza:<mision>' */
  disponible?: Cond;
  /** misiones de objetivos: se cumplen en orden */
  objetivos?: ObjetivoDatos[];
  /** misiones que solo miran el estado de la partida: terminan al cumplirse 'completa' */
  completa?: Cond;
  pasos?: PasoDatos[];
  alCompletar?: Efecto[];
}

export interface PersonajeDatos {
  zona: ZoneId;
  x: number;
  z: number;
  /** metros a los que se puede hablar */
  radio?: number;
  etiqueta: Segun;
  dialogo: Segun;
  /** dibujo del personaje; sin el es un letrero o un objeto */
  imagen?: string;
  tamano?: number;
  /** se aparta mientras dura el combate contra el jefe de la zona */
  enRuedo?: boolean;
  /** cuando esta en la zona; se mira al entrar */
  aparece?: Cond;
  /** solo letreros nuevos: que objeto se dibuja */
  soporte?: 'tablon';
}

export interface RivalDatos { zona: ZoneId; tipo: string; x: number; z: number; aparece?: Cond }
export interface CofreDatos {
  zona: ZoneId; x: number; z: number;
  objeto: string; cantidad?: number; monedas?: number;
  radio?: number;
  etiqueta?: string;
  /** radianes que se gira el cofre */
  giro?: number;
  aparece?: Cond;
  /** ademas de cuando se abre, sale ya vacio si se cumple */
  vacio?: Cond;
  /** mientras no se cumpla, el cofre se ve pero no tiene boton */
  abre?: Cond;
  /** nombre con el que lo recuerdan las partidas guardadas; sin el, su id */
  clave?: string;
}
export interface SalidaDatos {
  zona: ZoneId; x: number; z: number; radio?: number;
  /** zona a la que lleva y sitio donde se aparece */
  a: ZoneId; llegaX: number; llegaZ: number;
  etiqueta: string;
  /** color de la columna de luz: '#72e0ee' */
  luz?: string;
  /** puerta del juego que la cierra (src/world/mapData.ts) u objeto clave que pide */
  puerta?: GateId; pide?: Segun;
  /** lo que se lee si esta cerrada */
  cerrado?: Segun;
  aparece?: Cond;
}

export interface ArchivoHistoria {
  rivales?: Record<string, RivalDatos>;
  cofres?: Record<string, CofreDatos>;
  salidas?: Record<string, SalidaDatos>;
  voces?: Record<string, VozDatos>;
  personajes?: Record<string, PersonajeDatos>;
  dialogos?: Record<string, DialogoDatos>;
  misiones?: Record<string, MisionDatos>;
  /** añade cosas a lo que ya existe sin tocar su archivo */
  amplia?: {
    /** respuestas nuevas de un personaje: van delante de las que tenia */
    personajes?: Record<string, Array<{ si: Cond; pon: string }>>;
    /** opciones nuevas de un dialogo: van antes de la ultima, que suele ser la de irse */
    dialogos?: Record<string, OpcionDatos[]>;
  };
}

export interface ZonaDatos { nombre: string; subtitulo: string; pueblo: boolean; noche: boolean; tormenta: boolean }
export interface FinalDatos {
  /** el primero cuyo 'si' se cumple es el que toca */
  si?: Cond;
  titulo: string; subtitulo: string; imagen: string; frase: string; parrafos: string[];
  paginas: Array<{ imagen: string; titulo: string; frase?: string; texto: string; /** otro texto para la misma pagina si se cumple la condicion */ variante?: { si: Cond; texto: string } }>;
}
export type Finales = Record<EndingId, FinalDatos>;
