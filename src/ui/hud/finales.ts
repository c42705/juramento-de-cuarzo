import { t as _t } from '../../i18n/index';
import { ENDINGS } from '../../data/narrative';
import type { EndingId } from '../../types';
import { uiIcon } from '../glyphs';
import { inputProfile } from '../../systems/inputProfile';
import type { GameHUD } from '../hud';

/** Finales y derrota de Sela */

/* =========================================================================
   ENDING (INTERACTIVE COMIC / SLIDESHOW VIEWER) & GAME OVER
   ========================================================================= */
export function showEnding(this: GameHUD, endingId: EndingId | null, score: number, textos: string[] | null = null): void {
  this.endingTextos = textos;
  this.endingModal.classList.toggle('visible', endingId !== null);
  this.endingActionCb = null;
  this.endingCurrentId = endingId;
  this.endingScore = score;
  this.endingSlideIdx = 0;
  this.endingSlideTimer = 0;
  if (!endingId) return;
  this.renderEndingSlide();
}

export function renderEndingSlide(this: GameHUD): void {
  const endingId = this.endingCurrentId;
  if (!endingId) return;
  const end = ENDINGS[endingId];
  const totalStorySlides = end.slides.length;
  const isCreditsSlide = this.endingSlideIdx >= totalStorySlides;

  this.endingTitle.textContent = isCreditsSlide
    ? _t('finales.creditos', { p0: end.title })
    : `${end.title} (${this.endingSlideIdx + 1}/${totalStorySlides})`;

  if (isCreditsSlide) {
    this.endingBody.innerHTML = _t('finales.div_class_ending_slideshow_div', { p0: uiIcon('seal', '15px'), p1: end.title, p2: end.subtitle, p3: end.title, p4: this.endingScore, p5: inputProfile.get_glyph_for_action('menu_cancel'), p6: inputProfile.get_glyph_for_action('menu_confirm') });
    this.endingActionCb = () => this.cb.onRestartFromEnding();
    document.getElementById('btn-ending-replay-slides')?.addEventListener('click', () => {
      this.endingSlideIdx = 0;
      this.endingSlideTimer = 0;
      this.cb.onReplayEndingVoice(endingId);
      this.renderEndingSlide();
    });
    document.getElementById('btn-ending-title')?.addEventListener('click', () => {
      if (this.cb.onReturnToTitleFromEnding) {
        this.cb.onReturnToTitleFromEnding();
      } else {
        this.cb.onRestartFromEnding();
      }
    });
    document.getElementById('btn-ending-restart')?.addEventListener('click', () => this.cb.onRestartFromEnding());
    return;
  }

  const slide = end.slides[this.endingSlideIdx];
  const dotsHtml = end.slides
    .map(
      (_s, idx) =>
        `<button class="ending-dot ${idx === this.endingSlideIdx ? 'active' : ''}" data-slide-idx="${idx}" type="button" aria-label="${_t('finales.vineta', { p0: idx + 1 })}"></button>`
    )
    .join('');

  this.endingBody.innerHTML = _t('finales.div_class_ending_slideshow_div__2', { p0: slide.imagePath, p1: slide.captionTitle, p2: slide.captionTitle, p3: end.subtitle, p4: slide.quote ? `<p class="ending-slide-quote">${slide.quote}</p>` : '', p5: (this.endingTextos?.[this.endingSlideIdx] ?? slide.text), p6: dotsHtml, p7: uiIcon('resonance', '14px'), p8: this.endingSlideIdx > 0
              ? _t('finales.button_id_btn_ending_prev')
              : '', p9: inputProfile.get_glyph_for_action('menu_confirm'), p10: this.endingSlideIdx >= totalStorySlides - 1 ? _t('finales.ver_creditos') : _t('finales.siguiente') });

  this.endingActionCb = () => this.advanceEndingSlide();
  document.getElementById('ending-slide-stage')?.addEventListener('click', () => this.advanceEndingSlide());
  document.getElementById('btn-ending-next')?.addEventListener('click', () => this.advanceEndingSlide());
  document.getElementById('btn-ending-prev')?.addEventListener('click', () => this.prevEndingSlide());
  document.getElementById('btn-ending-replay-voice')?.addEventListener('click', () => this.cb.onReplayEndingVoice(endingId));
  this.endingBody.querySelectorAll<HTMLButtonElement>('[data-slide-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.slideIdx);
      if (Number.isFinite(idx) && idx !== this.endingSlideIdx) {
        this.endingSlideIdx = idx;
        this.endingSlideTimer = 0;
        this.cb.onUiSfx('move');
        this.renderEndingSlide();
      }
    });
  });
}

export function advanceEndingSlide(this: GameHUD): void {
  if (!this.endingCurrentId) return;
  const end = ENDINGS[this.endingCurrentId];
  if (this.endingSlideIdx < end.slides.length) {
    this.endingSlideIdx += 1;
    this.endingSlideTimer = 0;
    this.cb.onUiSfx('confirm');
    this.renderEndingSlide();
  } else {
    this.cb.onRestartFromEnding();
  }
}

export function prevEndingSlide(this: GameHUD): void {
  if (!this.endingCurrentId || this.endingSlideIdx <= 0) return;
  this.endingSlideIdx -= 1;
  this.endingSlideTimer = 0;
  this.cb.onUiSfx('move');
  this.renderEndingSlide();
}

export function tickEnding(this: GameHUD, dt: number): void {
  if (!this.endingCurrentId) return;
  const end = ENDINGS[this.endingCurrentId];
  if (this.endingSlideIdx >= end.slides.length) return; // Credits slide does not auto-advance
  this.endingSlideTimer += dt;
  const pct = Math.min(100, (this.endingSlideTimer / this.endingSlideDuration) * 100);
  const fill = document.getElementById('ending-progress-fill');
  if (fill) fill.style.width = `${pct.toFixed(1)}%`;
  if (this.endingSlideTimer >= this.endingSlideDuration) {
    this.endingSlideIdx += 1;
    this.endingSlideTimer = 0;
    this.renderEndingSlide();
  }
}

export function showGameOver(this: GameHUD, visible: boolean, onRetry: () => void): void {
  this.endingModal.classList.toggle('visible', visible);
  this.endingActionCb = null;
  this.endingCurrentId = null;
  if (!visible) return;
  this.endingTitle.textContent = _t('finales.la_vigilia_se_extingue');
  this.endingBody.innerHTML = _t('finales.gameover_bloque', { p0: inputProfile.get_glyph_for_action('menu_confirm') });
  const runRetry = () => {
    this.endingModal.classList.remove('visible');
    onRetry();
  };
  this.endingActionCb = runRetry;
  document.getElementById('btn-retry-gameover')?.addEventListener('click', runRetry);
}

/** Sela ha caido y lleva ascuas: el jugador elige gastar una o aceptar la muerte. */
export function showCaida(this: GameHUD, ascuas: number, alRenacer: () => void, alMorir: () => void): void {
  this.showOpciones(_t('finales.sela_ha_muerto'), '', [
    { get titulo() { return _t('finales.usar_ascua_de_resurreccion'); }, get nota() { return _t('finales.te_quedan_vuelves_aqui_mismo', { p0: ascuas }); }, icono: 'assets/icons/item_resurrection_ember.png', hace: alRenacer },
    { get titulo() { return _t('finales.aceptar_el_destino_y_morir'); }, nota: this.enRush ? _t('finales.acaba_este_combate') : _t('finales.despiertas_en_vado_ceniza'), hace: alMorir },
  ]);
}

/** Ventana con dos salidas: la caida de Sela y los resultados del Boss Rush */
export function showOpciones(this: GameHUD, titulo: string, cuerpo: string, opciones: Array<{ titulo: string; nota: string; icono?: string; hace: () => void }>): void {
  this.endingModal.classList.add('visible');
  this.endingCurrentId = null;
  this.endingTitle.textContent = titulo;
  this.endingBody.innerHTML = _t('finales.div_class_caida_opciones_div', { p0: cuerpo, p1: opciones.map((o, i) => `
        <button class="rpg-action-btn${i ? '' : ' sel'}" type="button">${o.icono ? `<img src="${o.icono}" alt="">` : ''}<span><b>${o.titulo}</b><small>${o.nota}</small></span></button>`).join(''), p2: inputProfile.get_glyph_for_action('menu_confirm') });
  const abierta = performance.now(), b = [...this.endingBody.querySelectorAll('button')];
  const elige = (i: number): void => {
    // un golpe que aun se estaba pulsando al caer no decide por el jugador
    if (performance.now() - abierta < 500) return;
    this.endingActionCb = null;
    this.endingModal.classList.remove('visible');
    opciones[i].hace();
  };
  b.forEach((x, i) => {
    x.addEventListener('click', () => elige(i));
    x.addEventListener('pointerenter', () => b.forEach((q) => q.classList.toggle('sel', q === x)));
  });
  this.endingActionCb = () => elige(b.findIndex((x) => x.classList.contains('sel')));
}

/** Cambia entre las dos opciones de la caida */
export function mueveCaida(this: GameHUD): void {
  const b = this.endingBody.querySelectorAll('.caida-opciones button');
  if (!b.length || !this.endingModal.classList.contains('visible')) return;
  b.forEach((x) => x.classList.toggle('sel'));
  this.cb.onUiSfx('move');
}

export function confirmEndingAction(this: GameHUD): void {
  this.endingActionCb?.();
}
