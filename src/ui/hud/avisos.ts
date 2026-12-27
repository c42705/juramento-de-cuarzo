import { EQUIPMENT, WEAPONS } from '../../data/items';
import { formatRichText } from '../../data/quests';
import type { AcquisitionPopupPayload } from '../../types';
import { psGlyph, uiIcon } from '../glyphs';
import { colorRareza, rareza } from '../objetos';
import type { GameHUD } from '../hud';

/** Objetos conseguidos, avisos cortos y pantalla de titulo */

/* =========================================================================
   ITEM / WEAPON / RELIC ACQUISITION POPUP (QUEUED)
   ========================================================================= */
export function isAcquisitionPopupOpen(this: GameHUD): boolean {
  return this.acqActive !== null;
}

export function enqueueAcquisitionPopup(this: GameHUD, payload: AcquisitionPopupPayload | null): void {
  if (!payload) return;
  if (this.acqActive === null) {
    this.acqBatchTotal = 1;
    this.acqBatchShown = 1;
    this.showAcquisitionPayload(payload);
    this.cb.onAcquisitionPopupStateChange?.(true);
  } else {
    this.acqQueue.push(payload);
    this.acqBatchTotal += 1;
    this.updateAcquisitionQueueBadge();
  }
}

/** Cierra el ultimo aviso y abre el menu de equipo; no equipa nada por su cuenta */
export function equipaDesdeAviso(this: GameHUD): void {
  const id = this.acqEquipable;
  if (!this.acqActive || this.acqQueue.length || !id) return;
  this.dismissAcquisitionPopup();
  this.cb.onEquiparDesdeAviso?.(id);
}

/** Pasa la seleccion entre Equipar y Aceptar */
export function mueveAviso(this: GameHUD): void {
  if (this.btnAcqEquip.style.display === 'none') return;
  this.cb.onUiSfx('move');
  (document.activeElement === this.btnAcqEquip ? this.btnAcqAccept : this.btnAcqEquip).focus({ preventScroll: true });
}

export function confirmaAviso(this: GameHUD): void {
  if (document.activeElement === this.btnAcqEquip) this.equipaDesdeAviso();
  else this.dismissAcquisitionPopup();
}

export function dismissAcquisitionPopup(this: GameHUD): void {
  if (!this.acqActive) return;
  this.cb.onUiSfx('confirm');
  const next = this.acqQueue.shift() ?? null;
  if (next) {
    this.acqBatchShown += 1;
    this.showAcquisitionPayload(next);
  } else {
    this.acqActive = null;
    this.acqEquipable = null;
    this.acqBatchTotal = 0;
    this.acqBatchShown = 0;
    this.acqModal.classList.remove('visible');
    this.cb.onAcquisitionPopupStateChange?.(false);
  }
}

export function showAcquisitionPayload(this: GameHUD, payload: AcquisitionPopupPayload): void {
  this.acqActive = payload;
  if (payload.id in WEAPONS || payload.id in EQUIPMENT) this.acqEquipable = payload.id;
  this.acqPanel.dataset.kind = payload.kind;
  this.acqPanel.style.cssText = colorRareza(payload.rarity);
  this.cb.onUiPopupChime?.();

  const eyebrowText =
    payload.kind === 'key'
      ? 'Objeto clave obtenido'
      : payload.kind === 'legendary_weapon'
      ? 'Arma legendaria obtenida'
      : payload.kind === 'weapon'
      ? 'Nuevo filo adquirido'
      : 'Reliquia obtenida';
  this.acqEyebrow.innerHTML = `${uiIcon('eye', '16px')} ${eyebrowText}`;
  this.acqCategoryBadge.textContent = payload.categoryLabel;
  this.acqIconImg.src = payload.icon;
  this.acqIconImg.alt = payload.name;
  this.acqItemName.textContent = payload.name;

  this.acqStatsRow.innerHTML = [rareza(payload.rarity), payload.nivel ? `Nivel ${payload.nivel}` : '', payload.statsText].filter(Boolean).join(' · ');
  this.acqStatsRow.style.display = 'inline-block';

  this.acqDescription.textContent = payload.description;

  if (payload.passiveText) {
    this.acqPassive.textContent = payload.passiveText;
    this.acqPassive.style.display = 'block';
  } else {
    this.acqPassive.style.display = 'none';
  }

  if (payload.nextAction) {
    const qType = payload.nextActionQuestType ?? 'main';
    this.acqNextAction.dataset.questType = qType;
    this.acqNextLabel.innerHTML = `${uiIcon('resonance', '14px')} Siguiente acción`;
    this.acqNextText.innerHTML = formatRichText(payload.nextAction);
    this.acqNextAction.style.display = 'flex';
  } else {
    this.acqNextAction.style.display = 'none';
  }

  const isCoarse = window.matchMedia?.('(pointer: coarse)').matches;
  this.acqHint.textContent = isCoarse
    ? 'Toca Aceptar para continuar'
    : 'Pulsa E, Enter o Espacio para continuar';

  this.updateAcquisitionQueueBadge();

  // Restart entrance animation cleanly for queued items
  this.acqPanel.style.animation = 'none';
  void this.acqPanel.offsetWidth;
  this.acqPanel.style.animation = '';

  this.acqModal.classList.add('visible');
  this.btnAcqAccept.focus({ preventScroll: true });
}

export function updateAcquisitionQueueBadge(this: GameHUD): void {
  const remaining = this.acqQueue.length;
  if (this.acqBatchTotal > 1) {
    this.acqQueuePill.textContent = `${this.acqBatchShown} / ${this.acqBatchTotal}`;
    this.acqQueuePill.style.display = 'inline-flex';
  } else {
    this.acqQueuePill.style.display = 'none';
  }
  // solo al terminar la tanda, para no saltarse los avisos que faltan
  this.btnAcqEquip.style.display = !remaining && this.acqEquipable ? '' : 'none';
  this.btnAcqEquip.innerHTML = `${psGlyph('triangle')} Equipar`;
  this.btnAcqAccept.innerHTML =
    remaining > 0
      ? `${psGlyph('cross')} Siguiente (${remaining})`
      : `${psGlyph('cross')} Aceptar`;
}

export function setReady(this: GameHUD, hasSave: boolean): void {
  this.titleEl.setAttribute('data-gate', 'ready');
  this.btnContinue.style.display = hasSave ? 'inline-flex' : 'none';
  this.btnRush.style.display = this.rushAbierto ? 'inline-flex' : 'none';
  // con partida guardada el foco empieza en Continuar: un toque distraido no debe borrarla
  this.titleFocusIdx = hasSave ? 1 : 0;
  this.syncTitleFocus();
}

export function showTitle(this: GameHUD, visible: boolean, showHud = !visible): void {
  this.titleEl.classList.toggle('hidden', !visible);
  this.hudEl.classList.toggle('visible', showHud);
  if (visible) {
    this.syncTitleFocus();
  }
}

export function tickTitleParallax(this: GameHUD, dt: number): void {
  if (this.titleEl.classList.contains('hidden')) return;
  this.titleParallaxTime += dt;
  const smooth = 1 - Math.exp(-Math.min(0.1, dt) * 4.2);
  this.titlePointerSmoothX += (this.titlePointerTargetX - this.titlePointerSmoothX) * smooth;
  this.titlePointerSmoothY += (this.titlePointerTargetY - this.titlePointerSmoothY) * smooth;

  // Combine gentle continuous horizontal drift with interactive pointer offset
  const driftX = Math.sin(this.titleParallaxTime * 0.44) * 0.55;
  const driftY = Math.cos(this.titleParallaxTime * 0.32) * 0.25;
  const px = Math.max(-1, Math.min(1, this.titlePointerSmoothX * 0.65 + driftX));
  const py = Math.max(-1, Math.min(1, this.titlePointerSmoothY * 0.4 + driftY));

  // Scale horizontal shift gently with viewport width so mobile landscape & desktop stay framed
  const maxShift = Math.min(44, Math.max(18, window.innerWidth * 0.032));
  const maxShiftY = Math.min(7, Math.max(3, window.innerHeight * 0.009));

  if (this.titleLayerSky) {
    this.titleLayerSky.style.transform = `translate3d(${(-px * maxShift * 0.16).toFixed(2)}px, ${(-py * maxShiftY * 0.2).toFixed(2)}px, 0)`;
  }
  if (this.titleLayerVado) {
    this.titleLayerVado.style.transform = `translate3d(${(-px * maxShift * 0.44).toFixed(2)}px, ${(-py * maxShiftY * 0.45).toFixed(2)}px, 0)`;
  }
  if (this.titleLayerMid) {
    this.titleLayerMid.style.transform = `translate3d(${(-px * maxShift * 0.78).toFixed(2)}px, ${(-py * maxShiftY * 0.7).toFixed(2)}px, 0)`;
  }
  if (this.titleLayerSela) {
    const breatheY = Math.sin(this.titleParallaxTime * 1.05) * 2.2;
    this.titleLayerSela.style.transform = `translate3d(${(-px * maxShift * 1.18).toFixed(2)}px, ${(-py * maxShiftY * 0.9 + breatheY).toFixed(2)}px, 0)`;
  }
}

export function getVisibleTitleButtons(this: GameHUD): HTMLButtonElement[] {
  return [this.btnStart, this.btnContinue, this.btnRush, this.btnTitleOptions].filter(
    (b) => b.style.display !== 'none'
  );
}

export function syncTitleFocus(this: GameHUD): void {
  const btns = this.getVisibleTitleButtons();
  if (btns.length === 0) return;
  this.titleFocusIdx = ((this.titleFocusIdx % btns.length) + btns.length) % btns.length;
  btns.forEach((b, idx) => b.classList.toggle('focused', idx === this.titleFocusIdx));
}

export function navigateTitle(this: GameHUD, delta: number): void {
  this.titleFocusIdx += delta;
  this.syncTitleFocus();
}

export function confirmTitle(this: GameHUD): void {
  const btns = this.getVisibleTitleButtons();
  btns[this.titleFocusIdx]?.click();
}

/** rico: el mensaje trae marcas propias (moneda dibujada, nombre en el color de su rareza) */
export function toast(this: GameHUD, msg: string, duration = 2.8, rico = false): void {
  if (rico) this.toastEl.innerHTML = msg;
  else this.toastEl.textContent = msg;
  this.toastEl.classList.add('visible');
  this.toastTimer = duration;
}

export function showPerfectDodgeBanner(this: GameHUD, subtitle: string, accentColor = '#72e0ee', duration = 1.65): void {
  this.perfectDodgeSubEl.textContent = subtitle;
  this.perfectDodgeBannerEl.style.setProperty('--pd-accent', accentColor);
  this.perfectDodgeBannerEl.classList.remove('visible');
  void this.perfectDodgeBannerEl.offsetWidth;
  this.perfectDodgeBannerEl.classList.add('visible');
  this.perfectDodgeBannerTimer = duration;
}

export function tickToast(this: GameHUD, dt: number): void {
  this.tickTitleParallax(dt);
  if (this.toastTimer > 0) {
    this.toastTimer -= dt;
    if (this.toastTimer <= 0) {
      this.toastEl.classList.remove('visible');
    }
  }
  if (this.perfectDodgeBannerTimer > 0) {
    this.perfectDodgeBannerTimer -= dt;
    if (this.perfectDodgeBannerTimer <= 0) {
      this.perfectDodgeBannerEl.classList.remove('visible');
    }
  }
}
