import { t as _t } from '../../i18n/index';
import { rellena } from '../../contenido/motor';
import { DIALOGUES } from '../../data/narrative';
import { formatRichText } from '../../data/quests';
import type { DialogueSide, PersistentProgress } from '../../types';
import { psGlyph } from '../glyphs';
import type { GameHUD } from '../hud';

/** Dialogos: texto a maquina, opciones e historial */

/* =========================================================================
   DIALOGUE LAYER (Two-Portrait Active Focus, Frosted Glass, Typewriter,
   0.12s Lockout, Mineral Click SFX, Auto-Advance & History Log)
   ========================================================================= */
export function setDialogueMode(this: GameHUD, active: boolean): void {
  this.hudEl.classList.toggle('dialogue-active', active);
}

export function isDialogueHistoryOpen(this: GameHUD): boolean {
  return this.dlgHistoryOpen;
}

export function showDialogue(this: GameHUD, nodeId: string | null, progress: PersistentProgress): void {
  if (!nodeId || !DIALOGUES[nodeId]) {
    this.dlgActive = false;
    this.dlgTyping = false;
    this.dlgLines = [];
    this.dlgLineIdx = 0;
    this.dlgAutoTimer = 0;
    this.dlgLockoutTimer = 0;
    this.closeDialogueHistory(false);
    this.dlgLayer.classList.remove('visible');
    this.setDialogueMode(false);
    return;
  }

  const wasActive = this.dlgActive;
  const node = DIALOGUES[nodeId];
  this.dlgActive = true;
  this.dlgProgress = progress;
  this.closeDialogueHistory(false);
  this.setDialogueMode(true);

  // Block accidental advance for the first 0.12s after opening the dialogue box
  this.dlgLockoutTimer = wasActive ? 0.08 : 0.12;

  // Normalize lines array (supports multi-line exchanges or legacy single-text nodes)
  const defaultSide: DialogueSide = node.side ?? (node.portrait?.includes('sela') ? 'left' : 'right');
  this.dlgLines =
    node.lines && node.lines.length > 0
      ? node.lines
      : [
          {
            speaker: node.speaker,
            side: defaultSide,
            portrait: node.portrait,
            expression: node.expression,
            text: node.text,
          },
        ];

  // Configure overlapping busts: Sela on the left, NPC on the right (if present)
  const npcPortrait =
    node.npcPortrait ??
    this.dlgLines.find((l) => l.side === 'right' && l.portrait)?.portrait ??
    (defaultSide === 'right' ? node.portrait : undefined);

  this.dlgPortraitLeftImg.src = 'assets/ui/portrait_sela.png';
  this.dlgPortraitLeftImg.alt = _t('dialogo.sela');
  this.dlgPortraitLeft.classList.remove('hidden');

  if (npcPortrait && !npcPortrait.includes('sela')) {
    this.dlgPortraitRightImg.src = npcPortrait;
    this.dlgPortraitRightImg.alt = node.speaker;
    this.dlgPortraitRight.classList.remove('hidden');
  } else {
    this.dlgPortraitRight.classList.add('hidden');
    this.dlgPortraitRight.classList.remove('speaking', 'listening');
  }

  // Populate choices (kept hidden until the final line finishes typing)
  this.dlgChoices.innerHTML = '';
  this.dlgChoices.classList.add('hidden');
  this.dlgVisibleChoices = [];
  this.dlgFocusIdx = 0;

  node.choices.forEach((choice, idx) => {
    if (choice.condition && !choice.condition(progress)) return;
    const visIdx = this.dlgVisibleChoices.length;
    this.dlgVisibleChoices.push(idx);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `dlg-choice-btn${visIdx === 0 ? ' focused' : ''}`;
    btn.innerHTML = `${psGlyph('cross')} <span>${choice.label}</span>`;
    btn.addEventListener('mouseenter', () => {
      this.dlgFocusIdx = visIdx;
      this.syncDialogueFocus();
    });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.dlgLockoutTimer > 0) return;
      this.cb.onDialogueChoice(idx);
    });
    this.dlgChoices.appendChild(btn);
  });

  this.dlgLayer.classList.add('visible');
  this.showDialogueLine(0);
}

export function showDialogueLine(this: GameHUD, index: number): void {
  const line = this.dlgLines[index];
  if (!line || !this.dlgProgress) return;
  this.dlgLineIdx = index;

  const exprLabels: Record<string, string> = {
    get solemne() { return _t('dialogo.solemne'); },
    get serio() { return _t('dialogo.serio'); },
    get cauteloso() { return _t('dialogo.cauteloso'); },
    get inquieto() { return _t('dialogo.inquieto'); },
    get severo() { return _t('dialogo.severo'); },
    get reverente() { return _t('dialogo.reverente'); },
  };

  this.dlgSpeaker.textContent = line.speaker;
  this.dlgNamePlate.setAttribute('data-side', line.side);
  const expr = line.expression ?? 'solemne';
  this.dlgExprBadge.textContent = exprLabels[expr] ?? _t('dialogo.solemne');

  // Update portrait textures if a line specifies a custom portrait
  if (line.side === 'left' && line.portrait) {
    this.dlgPortraitLeftImg.src = line.portrait;
  } else if (line.side === 'right' && line.portrait) {
    this.dlgPortraitRightImg.src = line.portrait;
    this.dlgPortraitRight.classList.remove('hidden');
  }

  // Active speaker focus: active rises & brightens (Color.WHITE); inactive dims & lowers
  const hasRight = !this.dlgPortraitRight.classList.contains('hidden');
  if (line.side === 'left') {
    this.dlgPortraitLeft.classList.add('speaking');
    this.dlgPortraitLeft.classList.remove('listening');
    if (hasRight) {
      this.dlgPortraitRight.classList.add('listening');
      this.dlgPortraitRight.classList.remove('speaking');
    }
  } else {
    this.dlgPortraitLeft.classList.add('listening');
    this.dlgPortraitLeft.classList.remove('speaking');
    if (hasRight) {
      this.dlgPortraitRight.classList.add('speaking');
      this.dlgPortraitRight.classList.remove('listening');
    }
  }

  // Format rich text preserving gold/blue quest highlights
  this.dlgFormattedHtml = formatRichText(rellena(this.dlgProgress, line.text), this.dlgProgress);
  this.dlgTotalChars = this.countPlainChars(this.dlgFormattedHtml);
  this.dlgRevealedChars = 0;
  this.dlgTypeAccum = 0;
  this.dlgCharsSinceTick = 0;
  this.dlgTyping = this.dlgTotalChars > 0;
  this.dlgAutoTimer = 0;

  // Record in session dialogue history
  this.dlgHistory.push({
    speaker: line.speaker,
    side: line.side,
    html: this.dlgFormattedHtml,
  });
  if (this.dlgHistory.length > 40) {
    this.dlgHistory.shift();
  }

  // Hide choices until final line finishes typing
  this.dlgChoices.classList.add('hidden');
  this.renderTypewriterText(this.dlgFormattedHtml, 0, false);

  if (this.dlgLines.length > 1) {
    this.dlgFooterProgress.textContent = _t('dialogo.linea', { p0: index + 1, p1: this.dlgLines.length });
  } else {
    this.dlgFooterProgress.textContent = '';
  }
  this.syncDialogueFooterPrompts();

  if (!this.dlgTyping) {
    this.finishCurrentDialogueLine();
  }
}

export function countPlainChars(this: GameHUD, html: string): number {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  return (tpl.content.textContent ?? '').length;
}

export function getPlainCharAt(this: GameHUD, html: string, idx: number): string {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const text = tpl.content.textContent ?? '';
  return text[idx] ?? '';
}

export function renderTypewriterText(this: GameHUD, formattedHtml: string, revealCount: number, showCaret: boolean): void {
  const tpl = document.createElement('template');
  tpl.innerHTML = formattedHtml;
  let remaining = Math.max(0, revealCount);

  const walk = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      const val = node.nodeValue ?? '';
      if (remaining >= val.length) {
        remaining -= val.length;
        return;
      }
      const vis = val.slice(0, remaining);
      const hid = val.slice(remaining);
      remaining = 0;
      const frag = document.createDocumentFragment();
      if (vis) frag.appendChild(document.createTextNode(vis));
      if (hid) {
        const span = document.createElement('span');
        span.className = 'tw-hid';
        span.textContent = hid;
        frag.appendChild(span);
      }
      node.parentNode?.replaceChild(frag, node);
      return;
    }
    const children = Array.from(node.childNodes);
    for (const child of children) {
      walk(child);
    }
  };

  walk(tpl.content);
  this.dlgText.innerHTML = '';
  this.dlgText.appendChild(tpl.content);

  if (showCaret) {
    const caret = document.createElement('span');
    caret.className = 'dlg-continue-caret';
    caret.setAttribute('aria-hidden', 'true');
    caret.textContent = '◆';
    this.dlgText.appendChild(caret);
  }
}

export function finishCurrentDialogueLine(this: GameHUD): void {
  this.dlgTyping = false;
  this.dlgRevealedChars = this.dlgTotalChars;
  const isLastLine = this.dlgLineIdx >= this.dlgLines.length - 1;
  const showChoices = isLastLine && this.dlgVisibleChoices.length > 0;

  this.renderTypewriterText(this.dlgFormattedHtml, this.dlgTotalChars, !showChoices);

  if (showChoices) {
    this.dlgChoices.classList.remove('hidden');
    this.syncDialogueFocus();
  } else if (this.dlgAutoAdvance && !isLastLine) {
    // Scale auto-advance pause gently by line length (1.1s..2.1s)
    this.dlgAutoTimer = Math.max(1.1, Math.min(2.1, 0.75 + this.dlgTotalChars * 0.014));
  }

  this.syncDialogueFooterPrompts();
}

export function tickDialogue(this: GameHUD, dt: number): void {
  if (!this.dlgActive) return;

  if (this.dlgLockoutTimer > 0) {
    this.dlgLockoutTimer = Math.max(0, this.dlgLockoutTimer - dt);
  }

  if (this.dlgHistoryOpen) return;

  if (this.dlgTyping) {
    const charsPerSec = 52;
    this.dlgTypeAccum += dt * charsPerSec;
    const step = Math.floor(this.dlgTypeAccum);
    if (step > 0) {
      this.dlgTypeAccum -= step;
      const prev = this.dlgRevealedChars;
      this.dlgRevealedChars = Math.min(this.dlgTotalChars, this.dlgRevealedChars + step);

      // Subtle dry/mineral click every 3 non-whitespace characters (avoiding per-letter spam)
      for (let i = prev; i < this.dlgRevealedChars; i++) {
        const ch = this.getPlainCharAt(this.dlgFormattedHtml, i);
        if (ch && !/\s/.test(ch)) {
          this.dlgCharsSinceTick += 1;
          if (this.dlgCharsSinceTick >= 3) {
            this.dlgCharsSinceTick = 0;
            this.cb.onDialogueTick?.();
          }
        }
      }

      if (this.dlgRevealedChars >= this.dlgTotalChars) {
        this.finishCurrentDialogueLine();
      } else {
        this.renderTypewriterText(this.dlgFormattedHtml, this.dlgRevealedChars, false);
      }
    }
    return;
  }

  // Auto-advance on completed non-final lines
  if (this.dlgAutoAdvance && this.dlgLineIdx < this.dlgLines.length - 1) {
    this.dlgAutoTimer -= dt;
    if (this.dlgAutoTimer <= 0) {
      this.showDialogueLine(this.dlgLineIdx + 1);
    }
  }
}

export function syncDialogueFooterPrompts(this: GameHUD): void {
  const isCoarse = window.matchMedia?.('(pointer: coarse)').matches;
  const isLastLine = this.dlgLineIdx >= this.dlgLines.length - 1;
  const choicesVisible = !this.dlgTyping && isLastLine && this.dlgVisibleChoices.length > 0;

  if (this.dlgTyping) {
    this.dlgFooterPrompts.innerHTML = isCoarse
      ? _t('dialogo.span_class_prompt_item_toca__3')
      : _t('dialogo.span_class_prompt_item_e__2', { p0: psGlyph('cross'), p1: psGlyph('circle') });
  } else if (choicesVisible) {
    this.dlgFooterPrompts.innerHTML = isCoarse
      ? _t('dialogo.span_class_prompt_item_toca')
      : _t('dialogo.span_class_prompt_item_elegir', { p0: psGlyph('dpad'), p1: psGlyph('cross'), p2: psGlyph('circle') });
  } else {
    this.dlgFooterPrompts.innerHTML = isCoarse
      ? _t('dialogo.span_class_prompt_item_toca__2')
      : _t('dialogo.span_class_prompt_item_e', { p0: psGlyph('cross'), p1: psGlyph('circle') });
  }
}

export function syncDialogueFocus(this: GameHUD): void {
  const btns = Array.from(this.dlgChoices.querySelectorAll<HTMLButtonElement>('.dlg-choice-btn'));
  if (btns.length === 0) return;
  this.dlgFocusIdx = ((this.dlgFocusIdx % btns.length) + btns.length) % btns.length;
  btns.forEach((b, i) => b.classList.toggle('focused', i === this.dlgFocusIdx));
}

export function navigateDialogue(this: GameHUD, delta: number): void {
  if (!this.dlgActive || this.dlgHistoryOpen) return;
  if (this.dlgTyping || this.dlgChoices.classList.contains('hidden')) return;
  this.dlgFocusIdx += delta;
  this.cb.onUiSfx('move');
  this.syncDialogueFocus();
}

export function handleDialogueAccept(this: GameHUD): void {
  if (!this.dlgActive) return;
  if (this.dlgHistoryOpen) {
    this.closeDialogueHistory();
    return;
  }
  // Block accidental advance for the first 0.12s after opening
  if (this.dlgLockoutTimer > 0) return;

  // If typewriter is running -> complete line immediately
  if (this.dlgTyping) {
    this.finishCurrentDialogueLine();
    return;
  }

  // If more lines remain in this node -> advance to next line
  if (this.dlgLineIdx < this.dlgLines.length - 1) {
    this.cb.onUiSfx('move');
    this.showDialogueLine(this.dlgLineIdx + 1);
    return;
  }

  // Otherwise confirm the focused choice or close dialogue
  const choiceIdx = this.dlgVisibleChoices[this.dlgFocusIdx];
  if (choiceIdx !== undefined) {
    this.cb.onDialogueChoice(choiceIdx);
  } else {
    this.cb.onCloseDialogue();
  }
}

export function confirmDialogue(this: GameHUD): void {
  this.handleDialogueAccept();
}

export function toggleDialogueAuto(this: GameHUD): void {
  this.dlgAutoAdvance = !this.dlgAutoAdvance;
  this.dlgBtnAuto.classList.toggle('active', this.dlgAutoAdvance);
  this.dlgBtnAuto.setAttribute('aria-pressed', String(this.dlgAutoAdvance));
  this.cb.onUiSfx('move');
  if (this.dlgAutoAdvance && !this.dlgTyping && this.dlgLineIdx < this.dlgLines.length - 1) {
    this.dlgAutoTimer = 0.85;
  }
}

export function toggleDialogueHistory(this: GameHUD): void {
  if (this.dlgHistoryOpen) {
    this.closeDialogueHistory();
  } else {
    this.openDialogueHistory();
  }
}

export function openDialogueHistory(this: GameHUD): void {
  this.dlgHistoryOpen = true;
  this.dlgBtnLog.classList.add('active');
  this.cb.onUiSfx('move');
  if (this.dlgHistory.length === 0) {
    this.dlgHistoryList.innerHTML = _t('dialogo.p_class_dlg_history_text');
  } else {
    this.dlgHistoryList.innerHTML = this.dlgHistory
      .map(
        (entry) => `
            <div class="dlg-history-entry">
              <div class="dlg-history-speaker${entry.side === 'left' ? ' is-sela' : ''}">${entry.speaker}</div>
              <p class="dlg-history-text">${entry.html}</p>
            </div>
          `
      )
      .join('');
  }
  this.dlgHistoryModal.classList.add('visible');
  this.dlgHistoryList.scrollTop = this.dlgHistoryList.scrollHeight;
}

export function closeDialogueHistory(this: GameHUD, playSfx = true): void {
  if (!this.dlgHistoryOpen) return;
  this.dlgHistoryOpen = false;
  this.dlgBtnLog.classList.remove('active');
  this.dlgHistoryModal.classList.remove('visible');
  if (playSfx) this.cb.onUiSfx('cancel');
}
