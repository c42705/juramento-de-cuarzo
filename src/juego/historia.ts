import { t as _t } from '../i18n/index';
import { MISIONES, PERSONAJES, DIALOGOS, FINALES } from '../contenido/carga';
import { rutaDibujo } from '../contenido/dibujos';
import { aplica, cierra, completada, cumple, rellena, segun, sucede, textosFinal, type Senal, type Suceso } from '../contenido/motor';
import type { Efecto } from '../contenido/tipos';
import { buildEquipmentAcquisitionPayload, buildItemAcquisitionPayload, buildWeaponAcquisitionPayload, EQUIPMENT, WEAPONS } from '../data/items';
import { activateQuestInSlot } from '../data/quests';
import { playerEconomy } from '../systems/economy';
import { NIVEL_CUSTODIO } from '../systems/nivel';
import { saveProgress } from '../systems/storage';
import type { AccessoryId, ArmorId, EndingId, WeaponId } from '../types';
import type { ZoneInteractable } from '../world/zonas/comun';
import type { JuramentoGame } from '../main';
import { abreRush } from './bossRush';
import { descubreReceta } from './recetas';
import { sincronizaAbadesa } from './abadesa';
import { transicionZona } from '../ui/fundido';

/** Une las reglas de contenido/ (src/contenido/motor.ts) con la pantalla, el sonido y las zonas */

/** Enseña lo que han hecho los efectos: avisos, tienda, viaje, objetos.. */
function ensena(g: JuramentoGame, S: Senal[]): void {
  const p = g.progress;
  if (S.some((s) => s.que === 'monedas')) playerEconomy.syncFromProgress(p);
  for (const s of S) if (s.que === 'aviso') g.hud.toast(rellena(p, s.texto), 3);
  for (const s of S) if (s.que === 'empieza') { activateQuestInSlot(p, s.id); g.refreshQuestMarkers(); }
  const viaje = S.find((s) => s.que === 'viaje');
  if (viaje?.que === 'viaje') transicionZona(() => g.loadZone(viaje.zona, viaje.x, viaje.z), () => g.screen !== 'gameover' && g.screen !== 'title' && g.screen !== 'ending');
  else if (S.some((s) => s.que === 'recarga') && g.currentZone) g.loadZone(g.currentZone.id, g.playerGroup.position.x, g.playerGroup.position.z);
  for (const s of S) {
    if (s.que === 'objeto') {
      const ficha = s.id in WEAPONS ? buildWeaponAcquisitionPayload(s.id as WeaponId)
        : s.id in EQUIPMENT ? buildEquipmentAcquisitionPayload(s.id as ArmorId | AccessoryId) : buildItemAcquisitionPayload(s.id);
      if (ficha) g.hud.enqueueAcquisitionPopup(ficha);
    } else if (s.que === 'receta') descubreReceta(g, s.id);
    else if (s.que === 'exp') g.ganaExperiencia(s.cantidad);
    else if (s.que === 'tienda') g.openShop(s.id as 'shop_vado');
  }
  if (S.some((s) => s.que === 'final')) terminaJuego(g);
}

/** Aplica los efectos de una opcion de dialogo o de una recompensa y mira si con eso se cumple alguna mision */
export function hazEfectos(g: JuramentoGame, efectos: Efecto[] | undefined): void {
  if (!efectos?.length) return;
  ensena(g, aplica(g.progress, efectos));
  sincronizaAbadesa(g);
  revisaMisiones(g);
}

/** Cierra y premia las misiones cumplidas; cada una, una sola vez */
export function revisaMisiones(g: JuramentoGame, s: Suceso = { que: 'mira' }): void {
  if (g.rush || g.practica) return;
  const p = g.progress, { avanzan } = sucede(p, MISIONES, s);
  let cambia = avanzan.length > 0;
  for (const id in MISIONES) {
    const m = MISIONES[id];
    if (p.misionesHechas.includes(id) || !completada(p, id, m) && !(m.objetivos && (p.misionPasos[id]?.paso ?? 0) >= m.objetivos.length)) continue;
    const S = cierra(p, id, m);
    if (m.objetivos) S.unshift({ que: 'aviso', get texto() { return _t('juego.historia.mision_cumplida', { p0: m.titulo }); } });
    ensena(g, S);
    cambia = true;
  }
  if (!cambia) return;
  g.refreshQuestMarkers();
  refrescaPersonajes(g);
  void saveProgress(g.snapshotProgress());
}

/** Terminar de hablar con alguien puede cumplir un objetivo «hablar» */
export function terminaCharla(g: JuramentoGame, id: string | null): void {
  if (id) revisaMisiones(g, { que: 'habla', id });
}

/** Aviso de nivel recomendado que lleva escrito el dialogo */
export const nivelDeDialogo = (id: string): number | undefined => {
  const k = DIALOGOS[id]?.avisaNivel;
  return k ? NIVEL_CUSTODIO[k] : undefined;
};

function terminaJuego(g: JuramentoGame): void {
  const p = g.progress, primeraVez = !p.endingReached;
  const ending = (Object.keys(FINALES) as EndingId[]).find((k) => cumple(p, FINALES[k].si)) ?? 'ending_ash';
  p.endingReached = ending;
  if (primeraVez) p.score += 1000;
  abreRush(g);
  g.screen = 'ending';
  g.updateTouchControls();
  g.audio.playBgm('title', 1400);
  g.audio.playEndingVoice(ending);
  g.hud.showEnding(ending, p.score, textosFinal(p, FINALES[ending]));
  void saveProgress(g.snapshotProgress());
}

// ---------- personajes y letreros de la zona abierta ----------
/** Lo que dice y como se llama cada uno sigue a la historia sin tener que salir de la zona */
export function refrescaPersonajes(g: JuramentoGame): void {
  for (const i of g.currentZone?.interactables ?? []) if (i.ficha) ponAlDia(g, i);
}
export function ponAlDia(g: JuramentoGame, i: ZoneInteractable): void {
  if (!i.ficha) return;
  i.label = segun(g.progress, i.ficha.etiqueta);
  i.dialogueId = segun(g.progress, i.ficha.dialogo);
}
/** Dibujos de personaje que hay que cargar al empezar */
export const imagenesDePersonajes = (): string[] => [...new Set(Object.values(PERSONAJES).flatMap((d) => (d.imagen ? [rutaDibujo(d.imagen, 'personaje')!] : [])))];
