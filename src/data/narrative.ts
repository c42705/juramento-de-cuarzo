import { DIALOGOS, FINALES, VOCES, ZONAS_DATOS } from '../contenido/carga';
import { rutaDibujo } from '../contenido/dibujos';
import { cumple } from '../contenido/motor';
import type { DialogueNode, EndingId, ZoneId } from '../types';

/** Los textos viven en contenido/ (ver contenido/INSTRUCCIONES.md); aqui solo toman la forma que usa el juego */

export interface ZoneMeta {
  id: ZoneId;
  name: string;
  subtitle: string;
  isSettlement: boolean;
  isNight: boolean;
  hasQuartzStorm: boolean;
}

export const ZONE_META = Object.fromEntries(Object.entries(ZONAS_DATOS).map(([id, z]) => [id, {
  id, get name() { return z.nombre; }, get subtitle() { return z.subtitulo; }, isSettlement: z.pueblo, isNight: z.noche, hasQuartzStorm: z.tormenta,
}])) as Record<ZoneId, ZoneMeta>;

const lado = (voz: string): 'left' | 'right' => (voz === 'sela' ? 'left' : 'right');

export const DIALOGUES: Record<string, DialogueNode> = Object.fromEntries(Object.entries(DIALOGOS).map(([id, d]) => {
  const lines = d.lineas.map((l) => ({ get speaker() { return VOCES[l.quien]?.nombre ?? l.quien; }, side: lado(l.quien), portrait: rutaDibujo(VOCES[l.quien]?.retrato, 'retrato'), expression: l.gesto, get text() { return l.texto; } }));
  const otra = lines.find((l) => l.side === 'right') ?? lines[0];
  return [id, {
    id, get speaker() { return otra.speaker; }, side: otra.side, portrait: otra.portrait, npcPortrait: otra.side === 'right' ? otra.portrait : undefined, expression: otra.expression,
    get text() { return lines[0].text; }, lines,
    choices: d.opciones.map((o) => ({ get label() { return o.texto; }, nextNode: o.va, condition: o.si === undefined ? undefined : (p) => cumple(p, o.si) })),
  } satisfies DialogueNode];
}));

export interface EndingSlide {
  imagePath: string;
  captionTitle: string;
  text: string;
  quote?: string;
}

export interface EndingText {
  id: EndingId;
  title: string;
  subtitle: string;
  imagePath: string;
  quote: string;
  paragraphs: string[];
  slides: EndingSlide[];
}

export const ENDINGS = Object.fromEntries(Object.entries(FINALES).map(([id, f]) => [id, {
  id, get title() { return f.titulo; }, get subtitle() { return f.subtitulo; }, imagePath: f.imagen, get quote() { return f.frase; }, get paragraphs() { return f.parrafos; },
  get slides() { return f.paginas.map((d) => ({ imagePath: d.imagen, get captionTitle() { return d.titulo; }, get quote() { return d.frase; }, get text() { return d.texto; } })); },
}])) as Record<EndingId, EndingText>;
