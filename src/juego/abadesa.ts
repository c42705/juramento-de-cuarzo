import { t as _t } from '../i18n/index';
import { buildItemAcquisitionPayload, ITEMS } from '../data/items';
import { saveProgress } from '../systems/storage';
import type { PersistentProgress } from '../types';
import { disposeObject } from '../world/scenery';
import { creaMallaPagina, PAGINA_ID, PAGINA_MESH, VELAS_VIGILIA, type VelaVigilia } from '../world/zonas/velasVigilia';
import { revisaMisiones } from './historia';
import type { JuramentoGame } from '../main';

export { VELAS_VIGILIA, PAGINA_ID };

/** Cuántas velas de la vigilia lleva encendidas el jugador. */
export function cuentaVelas(p: PersistentProgress): number {
  const m = p.marcas ?? [];
  return VELAS_VIGILIA.filter((v) => m.includes(v.marca)).length;
}

function agregaMarca(p: PersistentProgress, marca: string): boolean {
  const m = (p.marcas ??= []);
  if (m.includes(marca)) return false;
  m.push(marca);
  return true;
}

/** Une las dos mitades de la Esquirla del Sello automáticamente cuando Sela tiene ambas. */
export function uneEsquirla(g: JuramentoGame, silencioso = false): boolean {
  const p = g.progress;
  const tieneMaren = (p.inventory.shard_half_maren ?? 0) > 0;
  const tieneAbadesa = (p.inventory.shard_half_abadesa ?? 0) > 0;
  if (!tieneMaren || !tieneAbadesa || (p.inventory.crystal_shard_main ?? 0) > 0) return false;

  p.inventory.crystal_shard_main = 1;
  p.inventory.shard_half_maren = 0;
  p.inventory.shard_half_abadesa = 0;
  const nota = _t('abadesa.esquirla_unida_nota');
  if (!p.journalNotes.includes(nota)) p.journalNotes.push(nota);
  if (!silencioso) {
    g.hud.toast(_t('abadesa.esquirla_unida'), 3.6, true);
    g.audio.suena('reliquia', { volume: 0.78, rate: 1, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('atb_full', { volume: 0.78 }));
    const ficha = buildItemAcquisitionPayload('crystal_shard_main');
    if (ficha) g.hud.enqueueAcquisitionPopup(ficha);
  }
  g.refreshQuestMarkers();
  void saveProgress(g.snapshotProgress());
  return true;
}

/** Enciende una vela de la vigilia en Vega de Cuarzo y deja caer la página junto a la segunda. */
export function enciendeVela(g: JuramentoGame, interId: string): void {
  const z = g.currentZone;
  if (!z || z.id !== 'vega_cuarzo') return;
  const vela = VELAS_VIGILIA.find((v) => `vela_${v.id}` === interId);
  if (!vela) return;

  const p = g.progress;
  if (!agregaMarca(p, vela.marca)) return;

  const malla = z.group.getObjectByName(`vela_vigilia_${vela.id}`);
  malla?.userData?.vela?.ponEncendida?.(true);
  z.interactables = z.interactables.filter((i) => i.id !== interId);

  g.audio.suena('fuego', { volume: 0.72, rate: 1, jitter: 0.08, minGapMs: 40 }, () => g.audio.sfx('spell'));
  g.vfxParticles.burst(vela.x, 1.45, vela.z, 0xffaa3b, 18, { speed: 1.8, upward: 2.2, life: 0.65, spread: 0.35 });

  const hechas = cuentaVelas(p);
  g.hud.toast(_t('abadesa.vela_encendida', { p0: hechas }), 2.2);

  if (hechas === 2 && agregaMarca(p, 'pagina_aparecio')) {
    agregaMarca(p, vela.segunda);
    colocaPaginaEnSuelo(g, vela);
    g.hud.toast(_t('abadesa.pagina_aparecio'), 3.4, true);
  }
  if (hechas >= VELAS_VIGILIA.length) {
    agregaMarca(p, 'velas_todas');
    g.hud.toast(_t('abadesa.velas_todas_aviso'), 3.2, true);
  }

  revisaMisiones(g);
  void saveProgress(g.snapshotProgress());
}

function colocaPaginaEnSuelo(g: JuramentoGame, v: VelaVigilia): void {
  const z = g.currentZone;
  if (!z || z.id !== 'vega_cuarzo') return;
  if (z.interactables.some((i) => i.id === PAGINA_ID)) return;
  const px = v.x + v.paginaDx;
  const pz = v.z + v.paginaDz;
  z.group.add(creaMallaPagina(px, pz));
  z.interactables.push({
    id: PAGINA_ID,
    x: px,
    z: pz,
    radius: 1.9,
    label: _t('abadesa.recoger_pagina'),
    accion: 'pagina_libro_sello',
  });
}

export function quitaPaginaSuelo(g: JuramentoGame): void {
  const z = g.currentZone;
  if (!z) return;
  z.interactables = z.interactables.filter((i) => i.id !== PAGINA_ID);
  const malla = z.group.getObjectByName(PAGINA_MESH);
  if (malla) {
    z.group.remove(malla);
    disposeObject(malla);
  }
}

export function abrePagina(g: JuramentoGame): void {
  g.openDialogue('abadesa_pagina_encontrada', undefined, PAGINA_ID);
}

/** Tras cualquier efecto de diálogo: retira la página del suelo, anota su lectura en la bitácora y une mitades. */
export function sincronizaAbadesa(g: JuramentoGame): void {
  const p = g.progress;
  const m = p.marcas ?? [];
  if (m.includes('pagina_leida') || m.includes('pagina_sin_leer') || m.includes('pagina_entregada')) {
    quitaPaginaSuelo(g);
  }
  if (m.includes('pagina_leida')) {
    const texto = ITEMS.pagina_libro_sello?.description;
    if (texto && !p.journalNotes.includes(texto)) {
      p.journalNotes.push(texto);
    }
  }
  uneEsquirla(g);
}

/** Texto literal de puerta cerrada en la subida a Alto Sello según qué mitad falte. */
export function razonPuertaAltoSello(p: PersistentProgress): string {
  if ((p.inventory.shard_half_abadesa ?? 0) > 0) return _t('abadesa.puerta_falta_maren');
  if ((p.inventory.shard_half_maren ?? 0) > 0) return _t('abadesa.puerta_falta_abadesa');
  return _t('abadesa.puerta_faltan_dos');
}

/** Lista de pistas para la bitácora (tachadas al conseguirlas). */
export function pistasAbadesa(p: PersistentProgress): Array<{ label: string; hecha: boolean }> {
  const m = p.marcas ?? [];
  return [
    { label: _t('abadesa.pista_maren'), hecha: (p.inventory.shard_half_maren ?? 0) > 0 || (p.inventory.crystal_shard_main ?? 0) > 0 },
    { label: _t('abadesa.pista_bosque'), hecha: m.includes('llave_bosque') },
    { label: _t('abadesa.pista_minas'), hecha: m.includes('llave_minas') },
    { label: _t('abadesa.pista_cumbres'), hecha: m.includes('llave_cumbres') },
  ];
}
