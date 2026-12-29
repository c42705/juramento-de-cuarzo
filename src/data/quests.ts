import { MISIONES, PERSONAJES } from '../contenido/carga';
import { completada, cumple, disponible, llevas, objetivoDe, rellena } from '../contenido/motor';
import type { MisionDatos } from '../contenido/tipos';
import { t as _t } from '../i18n/index';
import { faltanFragmentos, listaPistasFragmentosHtml } from '../juego/fragmentos';
import type { PersistentProgress, ZoneId } from '../types';

export type QuestType = 'main' | 'side';

export interface QuestDef {
  id: string;
  type: QuestType;
  title: string;
  shortObjective: string;
  nextStep: (p: PersistentProgress) => string;
  description: string; // Uses [[q:<questId>:...]] for selective active-quest highlighting
  targetZone: ZoneId;
  targetInteractableId?: string;
  /** otro sitio que tambien se señala */
  alsoMark?: string;
  targetBossKind?: 'centinela' | 'maren' | 'rey_ciego';
  /** a donde hay que ir ahora (cambia con los objetivos) */
  target: (p: PersistentProgress) => QuestTarget;
  isCompleted: (p: PersistentProgress) => boolean;
  isAvailable: (p: PersistentProgress) => boolean;
}

/** Personaje o sitio que lleva la señal flotante segun por donde vaya la mision */
export interface QuestTarget { zone: ZoneId; interactable?: string }

function pasoSegunContenido(p: PersistentProgress, id: string, m: MisionDatos): string {
  const o = objetivoDe(p, id, m);
  if (o) return rellena(p, o.texto, { llevas: llevas(p, id, o), cantidad: o.cantidad ?? 1 });
  const x = (m.pasos ?? []).find((q) => cumple(p, q.si));
  return x ? rellena(p, x.texto, { hechas: (x.cuenta ?? []).filter((c) => cumple(p, c)).length }) : m.resumen;
}

function siguientePaso(p: PersistentProgress, id: string, m: MisionDatos): string {
  if (id === 'mq_centinela' && !p.barreraVegaAbierta) {
    const pozo = `<div class="mision-pozo" style="margin-top:6px;opacity:0.9;">${pasoSegunContenido(p, id, m)}</div>`;
    // La lista de los tres sustituye al paso mientras falten; el camino del Pozo sigue debajo
    if (faltanFragmentos(p).length === 0) return _t('fragmentos.mision_paso_tres') + pozo;
    return listaPistasFragmentosHtml(p) + pozo;
  }
  return pasoSegunContenido(p, id, m);
}

/** Escritas en contenido/historia/: aqui solo toman la forma que usan el diario y las señales */
export const QUESTS: QuestDef[] = Object.entries(MISIONES)
  .map(([id, m]): QuestDef => ({
    id,
    type: m.tipo === 'principal' ? 'main' : 'side',
    get title() { return m.titulo; },
    get shortObjective() { return m.resumen; },
    get description() { return m.descripcion; },
    targetZone: m.zona,
    targetInteractableId: m.senala,
    alsoMark: m.tambienSenala,
    targetBossKind: m.jefe,
    nextStep: (p) => siguientePaso(p, id, m),
    target: (p) => {
      const o = objetivoDe(p, id, m);
      if (!o) return { zone: m.zona, interactable: m.senala };
      return { zone: o.zona ?? o.llegar ?? (o.hablar ? PERSONAJES[o.hablar]?.zona : undefined) ?? m.zona, interactable: o.hablar };
    },
    isAvailable: (p) => disponible(p, id, m),
    isCompleted: (p) => completada(p, id, m),
  }))
  .sort((a, b) => (a.type === b.type ? 0 : a.type === 'main' ? -1 : 1));

export function getAvailableQuests(p: PersistentProgress): QuestDef[] {
  return QUESTS.filter((q) => q.isAvailable(p) && !q.isCompleted(p));
}

/**
 * Returns the single active Main quest (at most 1). Automatically advances to the next
 * available main quest if the stored one was completed.
 */
export function getActiveMainQuest(p: PersistentProgress): QuestDef | null {
  const availMain = getAvailableQuests(p).filter((q) => q.type === 'main');
  if (availMain.length === 0) return null;
  if (p.activeMainQuestId) {
    const found = availMain.find((q) => q.id === p.activeMainQuestId);
    if (found) return found;
  }
  return availMain[0];
}

/**
 * Returns the single active Side quest (at most 1), or null if none is active.
 */
export function getActiveSideQuest(p: PersistentProgress): QuestDef | null {
  const availSide = getAvailableQuests(p).filter((q) => q.type === 'side');
  if (availSide.length === 0) return null;
  if (p.activeSideQuestId) {
    const found = availSide.find((q) => q.id === p.activeSideQuestId);
    if (found) return found;
  }
  return null;
}

/**
 * Returns the currently tracked active quests (maximum 1 main + 1 side).
 */
export function getTrackedQuests(p: PersistentProgress): QuestDef[] {
  const result: QuestDef[] = [];
  const main = getActiveMainQuest(p);
  const side = getActiveSideQuest(p);
  if (main) result.push(main);
  if (side) result.push(side);
  return result;
}

export function getActiveQuests(p: PersistentProgress): QuestDef[] {
  return getAvailableQuests(p);
}

export function getCompletedQuests(p: PersistentProgress): QuestDef[] {
  return QUESTS.filter((q) => q.isCompleted(p));
}

export function getPrioritizedQuest(p: PersistentProgress): QuestDef | null {
  const main = getActiveMainQuest(p);
  const side = getActiveSideQuest(p);
  if (p.prioritizedQuestId === side?.id && side) return side;
  return main ?? side ?? null;
}

/**
 * Activates a quest in its category slot (max 1 main + 1 side).
 * Activating another quest of the same category replaces the previous one.
 */
export function activateQuestInSlot(
  p: PersistentProgress,
  questId: string
): { quest: QuestDef; replacedTitle?: string } | null {
  const q = getAvailableQuests(p).find((item) => item.id === questId);
  if (!q) return null;
  let replacedTitle: string | undefined;
  if (q.type === 'main') {
    const prev = getActiveMainQuest(p);
    if (prev && prev.id !== q.id) replacedTitle = prev.title;
    p.activeMainQuestId = q.id;
  } else {
    const prev = getActiveSideQuest(p);
    if (prev && prev.id !== q.id) replacedTitle = prev.title;
    p.activeSideQuestId = q.id;
  }
  p.prioritizedQuestId = q.id;
  return { quest: q, replacedTitle };
}

/**
 * Selective rich-text formatter:
 * Highlights ONLY terms belonging to the currently active Main quest (gold)
 * or currently active Side quest (blue). Inactive/completed quest terms render as plain text.
 */
export function formatRichText(text: string, p?: PersistentProgress): string {
  const activeMainId = p ? getActiveMainQuest(p)?.id ?? null : null;
  const activeSideId = p ? getActiveSideQuest(p)?.id ?? null : null;

  let out = text.replace(/\[\[q:([^:\]]+):(.*?)\]\]/g, (_match, qid: string, label: string) => {
    if (!p) {
      const q = QUESTS.find((item) => item.id === qid);
      if (!q) return label;
      return q.type === 'main'
        ? `<span class="hl-main">${label}</span>`
        : `<span class="hl-side">${label}</span>`;
    }
    if (qid === activeMainId) {
      return `<span class="hl-main">${label}</span>`;
    }
    if (qid === activeSideId) {
      return `<span class="hl-side">${label}</span>`;
    }
    return label;
  });

  // Explicit gold/blue highlight tags & BBCode compatibility
  out = out
    .replace(/\[\[gold:(.*?)\]\]/g, '<span class="hl-main">$1</span>')
    .replace(/\[\[blue:(.*?)\]\]/g, '<span class="hl-side">$1</span>')
    .replace(/\[color=#(?:ffd700|FFD700)\](.*?)\[\/color\]/g, '<span class="hl-main">$1</span>')
    .replace(/\[color=#(?:4da6ff|4DA6FF)\](.*?)\[\/color\]/g, '<span class="hl-side">$1</span>')
    .replace(/\[b\](.*?)\[\/b\]/g, '<strong>$1</strong>');
  return out;
}
