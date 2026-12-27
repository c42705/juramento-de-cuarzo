import { ENDINGS } from '../../data/narrative';
import type { EndingId } from '../../types';
import { uiIcon } from '../glyphs';
import { inputProfile } from '../../systems/inputProfile';
import type { GameHUD } from '../hud';

/** Finales y derrota de Sela */

/* =========================================================================
   ENDING (INTERACTIVE COMIC / SLIDESHOW VIEWER) & GAME OVER
   ========================================================================= */
export function showEnding(this: GameHUD, endingId: EndingId | null, score: number): void {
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
    ? `${end.title} · Créditos`
    : `${end.title} (${this.endingSlideIdx + 1}/${totalStorySlides})`;

  if (isCreditsSlide) {
    this.endingBody.innerHTML = `
        <div class="ending-slideshow">
          <div class="ending-credits-card">
            <span class="ending-voice-pill">${uiIcon('seal', '15px')} Epílogo completado</span>
            <h3 class="ending-credits-title">JURAMENTO DE CUARZO</h3>
            <p class="ending-credits-sub">${end.title} · ${end.subtitle}</p>
            <div class="ending-credits-list">
              <div><strong>Final alcanzado</strong><br>${end.title}</div>
              <div><strong>Puntuación final</strong><br>${this.endingScore}</div>
              <div><strong>Crónica de la Cuarta</strong><br>Vado Ceniza · La Sima · Alto Sello</div>
              <div><strong>Gracias por jugar</strong><br>El sello aguarda tu próxima vigilia</div>
            </div>
            <div class="ending-actions-row" style="justify-content:center;margin-top:6px;">
              <button id="btn-ending-replay-slides" class="rpg-action-btn" type="button">Ver epílogo de nuevo</button>
              <button id="btn-ending-title" class="rpg-action-btn" type="button">${inputProfile.get_glyph_for_action('menu_cancel')} Menú Principal</button>
              <button id="btn-ending-restart" class="rpg-action-btn" type="button">${inputProfile.get_glyph_for_action('menu_confirm')} Nueva Vigilia</button>
            </div>
          </div>
        </div>
      `;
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
        `<button class="ending-dot ${idx === this.endingSlideIdx ? 'active' : ''}" data-slide-idx="${idx}" type="button" aria-label="Viñeta ${idx + 1}"></button>`
    )
    .join('');

  this.endingBody.innerHTML = `
      <div class="ending-slideshow">
        <div class="ending-slide-stage" id="ending-slide-stage" role="button" tabindex="0" title="Haz clic para avanzar">
          <img class="ending-slide-img" src="${slide.imagePath}" alt="${slide.captionTitle}">
          <div class="ending-slide-caption">
            <span class="ending-slide-kicker">${slide.captionTitle} · ${end.subtitle}</span>
            ${slide.quote ? `<p class="ending-slide-quote">${slide.quote}</p>` : ''}
            <p class="ending-slide-text">${slide.text}</p>
          </div>
        </div>
        <div class="ending-progress-track">
          <div id="ending-progress-fill" class="ending-progress-fill" style="width:0%"></div>
        </div>
        <div class="ending-slide-footer">
          <div class="ending-dots">
            ${dotsHtml}
            <span class="ending-voice-pill" style="margin-left:6px;">${uiIcon('resonance', '14px')} Narración · Avance automático (6 s)</span>
          </div>
          <div class="ending-actions-row" style="margin-top:0;">
            <button id="btn-ending-replay-voice" class="rpg-action-btn" type="button">Repetir voz</button>
            ${
            this.endingSlideIdx > 0
              ? `<button id="btn-ending-prev" class="rpg-action-btn" type="button">Anterior</button>`
              : ''
          }
            <button id="btn-ending-next" class="rpg-action-btn" type="button">
              ${inputProfile.get_glyph_for_action('menu_confirm')} ${
              this.endingSlideIdx >= totalStorySlides - 1 ? 'Ver Créditos' : 'Siguiente'
            }
            </button>
          </div>
        </div>
      </div>
    `;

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
  this.endingTitle.textContent = 'La vigilia se extingue';
  this.endingBody.innerHTML = `
      <p>El cuarzo reclama a Sela antes de cerrar su inventario. La deuda permanece abierta en Vado Ceniza.</p>
      <div style="margin-top:14px;display:flex;justify-content:flex-end">
        <button id="btn-retry-gameover" class="rpg-action-btn" type="button">${inputProfile.get_glyph_for_action('menu_confirm')} Volver a Vado Ceniza</button>
      </div>
    `;
  const runRetry = () => {
    this.endingModal.classList.remove('visible');
    onRetry();
  };
  this.endingActionCb = runRetry;
  document.getElementById('btn-retry-gameover')?.addEventListener('click', runRetry);
}

/** Sela ha caido y lleva ascuas: el jugador elige gastar una o aceptar la muerte. */
export function showCaida(this: GameHUD, ascuas: number, alRenacer: () => void, alMorir: () => void): void {
  this.showOpciones('Sela ha muerto', '', [
    { titulo: 'Usar Ascua de resurrección', nota: `Te quedan ${ascuas}. Vuelves aquí mismo con el 30 % de la vida.`, icono: 'assets/icons/item_resurrection_ember.png', hace: alRenacer },
    { titulo: 'Aceptar el destino y morir', nota: this.enRush ? 'Acaba este combate.' : 'Despiertas en Vado Ceniza.', hace: alMorir },
  ]);
}

/** Ventana con dos salidas: la caida de Sela y los resultados del Boss Rush */
export function showOpciones(this: GameHUD, titulo: string, cuerpo: string, opciones: Array<{ titulo: string; nota: string; icono?: string; hace: () => void }>): void {
  this.endingModal.classList.add('visible');
  this.endingCurrentId = null;
  this.endingTitle.textContent = titulo;
  this.endingBody.innerHTML = `${cuerpo}
      <div class="caida-opciones">${opciones.map((o, i) => `
        <button class="rpg-action-btn${i ? '' : ' sel'}" type="button">${o.icono ? `<img src="${o.icono}" alt="">` : ''}<span><b>${o.titulo}</b><small>${o.nota}</small></span></button>`).join('')}
      </div>
      <div class="caida-pie">${inputProfile.get_glyph_for_action('menu_confirm')} Elegir</div>`;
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
