import { t as _t } from '../../i18n/index';
import { ITEMS } from '../../data/items';
import { CRAFT_RECIPES, nombreResultado } from '../../data/recipes';
import { fuentesDe } from '../../data/fuentesMaterial';
import { spawnsExteriores } from '../../juego/fuentesExternas';
import { inputProfile } from '../../systems/inputProfile';
import { MAP_ROOMS, MAP_ROOM_IDS, getRoomFogState } from '../../world/mapData';
import type { MapFastTravelPoint } from '../../world/mapData';
import type { PersistentProgress, ZoneId } from '../../types';
import { psGlyph } from '../glyphs';
import type { GameHUD } from '../hud';

/** Ficha de material de una receta de la Forja: fuentes reales y viaje rapido a zonas descubiertas */

interface FilaZona {
  id: ZoneId;
  nombre: string;
  monstruos: string[];
  cofres: number;
  descubierta: boolean;
  fog: ReturnType<typeof getRoomFogState>;
  poi: MapFastTravelPoint | null;
  poiUnlocked: boolean;
  canTravel: boolean;
  motivo: string | null;
}

export function creaFichaDom(this: GameHUD): void {
  if (this.fichaModal) return;
  const el = document.createElement('div');
  el.id = 'ficha-modal';
  el.className = 'modal-backdrop';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'ficha-titulo');
  el.innerHTML = _t('hud.div_class_modal_panel_ficha');
  el.addEventListener('click', (e) => {
    if (e.target === el) this.cierraFicha();
  });
  el.querySelector('[data-ficha-cancel]')?.addEventListener('click', () => this.cierraFicha());
  document.body.appendChild(el);
  this.fichaModal = el;
}

export function isFichaOpen(this: GameHUD): boolean {
  return this.fichaAbierta;
}

export function abreFicha(this: GameHUD, recipeId: string): boolean {
  const p = this.lastProgress;
  const rec = CRAFT_RECIPES.find((r) => r.id === recipeId);
  if (!p || !rec) return false;
  if (!Array.isArray(p.discoveredRecipes) || !p.discoveredRecipes.includes(recipeId)) return false;
  this.creaFichaDom();
  this.fichaAbierta = true;
  this.fichaRecipeId = recipeId;
  this.fichaMatIdx = 0;
  this.fichaZonaIdx = 0;
  this.fichaModal!.classList.add('visible');
  this.cb.onUiSfx('confirm');
  this.renderFicha();
  return true;
}

/** Abre la ficha de la receta seleccionada ahora mismo en la Forja (menu o tienda) */
export function abreFichaSeleccionada(this: GameHUD): boolean {
  let entryId: string | undefined;
  if (this.shopModal.classList.contains('visible') && this.shopTab === 'craft') {
    entryId = this.shopEntries[this.shopSelectedIdx]?.id;
  } else if (this.menuModal.classList.contains('visible') && this.activeMenuTab === 'craft') {
    entryId = this.menuEntries[this.menuSelectedIdx]?.id;
  }
  if (!entryId) return false;
  return this.abreFicha(entryId);
}

export function cierraFicha(this: GameHUD, devolverFoco = true): boolean {
  if (!this.fichaAbierta) return false;
  const recId = this.fichaRecipeId;
  this.fichaAbierta = false;
  this.fichaRecipeId = null;
  this.fichaModal?.classList.remove('visible');
  if (devolverFoco) this.cb.onUiSfx('cancel');
  if (!devolverFoco || !recId) return true;
  if (this.shopModal.classList.contains('visible') && this.shopTab === 'craft') {
    const idx = this.shopEntries.findIndex((e) => e.id === recId);
    if (idx >= 0) {
      this.shopSelectedIdx = idx;
      this.renderShopSelection();
      this.shopList.querySelectorAll<HTMLButtonElement>('.rpg-item-card')[idx]?.focus();
    }
  } else if (this.menuModal.classList.contains('visible') && this.activeMenuTab === 'craft') {
    const idx = this.menuEntries.findIndex((e) => e.id === recId);
    if (idx >= 0) {
      this.menuSelectedIdx = idx;
      this.renderMenuSelection();
      this.menuList.querySelectorAll<HTMLButtonElement>('.rpg-item-card')[idx]?.focus();
    }
  }
  return true;
}

function filasZona(hud: GameHUD, p: PersistentProgress, matId: string): FilaZona[] {
  const f = fuentesDe(matId, spawnsExteriores());
  const mapa = new Map<ZoneId, { monstruos: string[]; cofres: number }>();
  const anade = (id: ZoneId): { monstruos: string[]; cofres: number } => {
    let v = mapa.get(id);
    if (!v) {
      v = { monstruos: [], cofres: 0 };
      mapa.set(id, v);
    }
    return v;
  };
  for (const z of f.zonas) anade(z.id).monstruos.push(...z.monstruos);
  for (const c of f.cofres) anade(c.zona).cofres++;
  const descubiertas = p.discoveredRooms ?? ['vado_ceniza'];
  const unlockedSet = new Set(p.unlockedFastTravelPois ?? ['poi_vado_plaza']);
  const filas: FilaZona[] = [];
  for (const id of MAP_ROOM_IDS) {
    const datos = mapa.get(id);
    if (!datos) continue;
    const room = MAP_ROOMS[id];
    const descubierta = descubiertas.includes(id);
    const fog = getRoomFogState(id, p);
    const poi = room?.fast_travel_points[0] ?? null;
    const poiUnlocked = Boolean(
      poi && (poi.unlocked || unlockedSet.has(poi.poi_id) || fog === 'current' || fog === 'discovered')
    );
    let canTravel = false;
    let motivo: string | null = null;
    if (descubierta) {
      if (fog === 'current') {
        motivo = _t('hud.te_encuentras_actualmente_en_esta');
      } else if (hud.lastCustodianCombat) {
        motivo = _t('hud.viaje_rapido_bloqueado_durante_combate');
      } else if (!poi || !poiUnlocked) {
        motivo = _t('hud.punto_de_viaje_rapido_aun');
      } else {
        canTravel = true;
      }
    }
    filas.push({
      id,
      nombre: room?.name ?? id,
      monstruos: [...new Set(datos.monstruos)],
      cofres: datos.cofres,
      descubierta,
      fog,
      poi,
      poiUnlocked,
      canTravel,
      motivo,
    });
  }
  return filas;
}

export function renderFicha(this: GameHUD): void {
  if (!this.fichaAbierta || !this.fichaModal) return;
  const p = this.lastProgress;
  const rec = CRAFT_RECIPES.find((r) => r.id === this.fichaRecipeId);
  if (!p || !rec) return;
  const mats = Object.entries(rec.requiredMaterials);
  if (this.fichaMatIdx >= mats.length) this.fichaMatIdx = Math.max(0, mats.length - 1);
  const [matId, needed] = mats[this.fichaMatIdx] ?? ['', 0];
  const item = ITEMS[matId];
  const owned = p.inventory[matId] ?? 0;
  const fuentes = fuentesDe(matId, spawnsExteriores());
  const filas = filasZona(this, p, matId);

  if (this.fichaZonaIdx >= filas.length) this.fichaZonaIdx = Math.max(0, filas.length - 1);

  const matsHtml = mats
    .map(([id, qty], i) => {
      const def = ITEMS[id];
      const tengo = p.inventory[id] ?? 0;
      return _t('hud.button_class_rpg_item_card', { p0: i === this.fichaMatIdx ? ' selected' : '', p1: i, p2: def?.icon ? `<div class="rpg-card-icon"><img src="${def.icon}" alt=""></div>` : '', p3: def?.name ?? id, p4: tengo, p5: qty, p6: tengo >= qty ? ' gold' : '', p7: tengo, p8: qty });
    })
    .join('');

  const monstruosHtml = fuentes.monstruos.length
    ? fuentes.monstruos
        .map(
          (m) =>
            `<span class="insp-stat">${m.nombre}${
              m.probabilidad === undefined ? '' : ` (${Math.round(m.probabilidad * 100)} %)`
            }</span>`
        )
        .join(' · ')
    : '—';

  const zonasHtml = filas.length
    ? filas
        .map((z, i) => {
          const nombre = z.descubierta ? z.nombre : '???';
          const monstruos = z.monstruos.length ? z.monstruos.join(', ') : '';
          const cofres = z.cofres > 0 ? ` · ${z.cofres} cofre${z.cofres > 1 ? 's' : ''}` : '';
          const boton = z.descubierta
            ? `<button class="rpg-action-btn" data-ficha-travel="${z.id}" type="button" ${z.canTravel ? '' : 'disabled'}>${inputProfile.get_glyph_for_action('menu_confirm')} ${
                z.fog === 'current' ? _t('hud.estas_aqui') : _t('hud.viajar')
              }</button>`
            : '';
          const aviso = z.motivo ? `<span class="insp-nota">${z.motivo}</span>` : '';
          return `<div class="ficha-fila${i === this.fichaZonaIdx ? ' selected' : ''}" data-ficha-zona="${i}">
              <div class="ficha-zona-texto">
                <strong>${nombre}</strong>${monstruos}${cofres}
                ${aviso}
              </div>
              ${boton}
            </div>`;
        })
        .join('')
    : '<div class="insp-nota">—</div>';

  const cofresHtml = fuentes.cofres.length
    ? fuentes.cofres
        .map((c) => {
          const descubierta = (p.discoveredRooms ?? ['vado_ceniza']).includes(c.zona);
          return `<span class="insp-stat">${descubierta ? c.nombre : '???'}</span>`;
        })
        .join(' · ')
    : '—';

  const body = this.fichaModal.querySelector<HTMLElement>('#ficha-body');
  if (!body) return;
  body.innerHTML = _t('hud.div_class_insp_header_div', { p0: rec.icon ? `<div class="insp-icon-box"><img src="${rec.icon}" alt="${rec.name}"></div>` : '', p1: rec.name, p2: nombreResultado(rec), p3: matsHtml, p4: item?.name ?? matId, p5: owned, p6: needed, p7: monstruosHtml, p8: zonasHtml, p9: cofresHtml, p10: fuentes.tienda ? _t('hud.div_class_insp_passive_strong') : '' });

  body.querySelectorAll<HTMLButtonElement>('[data-ficha-mat]').forEach((b) => {
    b.addEventListener('click', () => {
      const i = Number(b.dataset.fichaMat);
      if (!Number.isFinite(i) || i === this.fichaMatIdx) return;
      this.fichaMatIdx = i;
      this.fichaZonaIdx = 0;
      this.cb.onUiSfx('move');
      this.renderFicha();
    });
  });
  body.querySelectorAll<HTMLButtonElement>('[data-ficha-travel]').forEach((b) => {
    b.addEventListener('click', () => {
      const z = b.dataset.fichaTravel as ZoneId;
      if (z) this.viajaDesdeFicha(z);
    });
  });
  body.querySelector<HTMLElement>('[data-ficha-mat].selected')?.focus({ preventScroll: true });

  const prompts = this.fichaModal.querySelector<HTMLElement>('#ficha-prompts');
  if (prompts) {
    prompts.innerHTML = _t('hud.span_class_rpg_prompt_btn', { p0: psGlyph('dpad'), p1: inputProfile.get_glyph_for_action('menu_confirm'), p2: inputProfile.get_glyph_for_action('menu_cancel') });
    prompts.querySelector('[data-ficha-confirm]')?.addEventListener('click', () => this.confirmFicha());
    prompts.querySelector('[data-ficha-closeprompt]')?.addEventListener('click', () => this.cierraFicha());
  }
}

export function mueveFichaMaterial(this: GameHUD, delta: number): void {
  if (!this.fichaAbierta) return;
  const rec = CRAFT_RECIPES.find((r) => r.id === this.fichaRecipeId);
  if (!rec) return;
  const n = Object.keys(rec.requiredMaterials).length;
  if (n <= 0) return;
  this.fichaMatIdx = ((this.fichaMatIdx + delta) % n + n) % n;
  this.fichaZonaIdx = 0;
  this.cb.onUiSfx('move');
  this.renderFicha();
}

export function mueveFichaZona(this: GameHUD, delta: number): void {
  if (!this.fichaAbierta || !this.lastProgress) return;
  const rec = CRAFT_RECIPES.find((r) => r.id === this.fichaRecipeId);
  if (!rec) return;
  const matId = Object.keys(rec.requiredMaterials)[this.fichaMatIdx];
  if (!matId) return;
  const n = filasZona(this, this.lastProgress, matId).length;
  if (n <= 0) return;
  this.fichaZonaIdx = ((this.fichaZonaIdx + delta) % n + n) % n;
  this.cb.onUiSfx('move');
  this.renderFicha();
}

export function confirmFicha(this: GameHUD): void {
  if (!this.fichaAbierta || !this.lastProgress) return;
  const rec = CRAFT_RECIPES.find((r) => r.id === this.fichaRecipeId);
  if (!rec) return;
  const matId = Object.keys(rec.requiredMaterials)[this.fichaMatIdx];
  if (!matId) return;
  const filas = filasZona(this, this.lastProgress, matId);
  const fila = filas[this.fichaZonaIdx];
  if (fila) this.viajaDesdeFicha(fila.id);
}

/** Mismo viaje y mismas condiciones que el viaje rapido del Mapa (no en combate contra Custodio) */
export function viajaDesdeFicha(this: GameHUD, zone: ZoneId): boolean {
  const p = this.lastProgress;
  if (!p) return false;
  const rec = CRAFT_RECIPES.find((r) => r.id === this.fichaRecipeId);
  const matId = rec ? Object.keys(rec.requiredMaterials)[this.fichaMatIdx] : undefined;
  if (!matId) return false;
  const fila = filasZona(this, p, matId).find((f) => f.id === zone);
  if (!fila || !fila.descubierta) {
    this.cb.onUiSfx('cancel');
    return false;
  }
  if (!fila.canTravel || !fila.poi) {
    this.cb.onUiSfx('cancel');
    if (fila.motivo) this.toast(fila.motivo, 2.6);
    return false;
  }
  const poi = fila.poi;
  this.cb.onUiSfx('confirm');
  this.cierraFicha(false);
  this.cb.onFastTravel(zone, poi.spawnX, poi.spawnZ, poi.title);
  return true;
}
