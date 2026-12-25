import {
  ACTION_META,
  ALL_PS_BUTTONS,
  inputProfile,
  PS_BUTTON_META,
  REMAPPABLE_ACTIONS,
  type PsButtonId,
  type RemappableActionId,
} from '../systems/inputProfile';
import { psGlyph } from './glyphs';

interface HotspotLayout {
  buttonId: PsButtonId;
  x: number; // 0..420 viewBox coordinates
  y: number; // 0..250 viewBox coordinates
  labelSide: 'left' | 'right' | 'top' | 'bottom';
}

const CONTROLLER_HOTSPOTS: HotspotLayout[] = [
  { buttonId: 'ps_l2', x: 96, y: 26, labelSide: 'left' },
  { buttonId: 'ps_l1', x: 98, y: 58, labelSide: 'left' },
  { buttonId: 'ps_touchpad', x: 210, y: 78, labelSide: 'top' },
  { buttonId: 'ps_options', x: 266, y: 66, labelSide: 'top' },
  { buttonId: 'ps_r1', x: 322, y: 58, labelSide: 'right' },
  { buttonId: 'ps_r2', x: 324, y: 26, labelSide: 'right' },
  { buttonId: 'ps_triangle', x: 326, y: 96, labelSide: 'right' },
  { buttonId: 'ps_square', x: 300, y: 120, labelSide: 'left' },
  { buttonId: 'ps_circle', x: 352, y: 120, labelSide: 'right' },
  { buttonId: 'ps_cross', x: 326, y: 144, labelSide: 'bottom' },
  { buttonId: 'ps_l3', x: 158, y: 152, labelSide: 'bottom' },
  { buttonId: 'ps_r3', x: 262, y: 152, labelSide: 'bottom' },
];

export interface ControllerDiagramCallbacks {
  onUiSfx: (kind: 'move' | 'confirm' | 'cancel') => void;
  onBindingsSaved: () => void;
  onStatusToast: (msg: string) => void;
  onExitDiagram?: () => void;
}

/**
 * Interactive PlayStation DualSense visual diagram for Settings -> Sistema.
 * Fully navigable by D-Pad / Stick / Arrow keys (no mouse needed), supports
 * automatic swap conflict resolution, locked X/O menu badges, and explicit
 * Save / Discard / Restore Defaults actions.
 */
export class ControllerDiagramWidget {
  private focusedIdx = 0;
  private pickingActionForButton: PsButtonId | null = null;
  private actionPickerIdx = 0;
  private statusBanner = 'Usa D-Pad / Flechas para elegir botón · Pulsa X para reasignar (intercambio automático).';
  private cb: ControllerDiagramCallbacks;

  constructor(cb: ControllerDiagramCallbacks) {
    this.cb = cb;
  }

  enterEditMode(): void {
    inputProfile.beginDraft();
    this.pickingActionForButton = null;
  }

  isPickingAction(): boolean {
    return this.pickingActionForButton !== null;
  }

  getFocusedButton(): PsButtonId {
    return CONTROLLER_HOTSPOTS[this.focusedIdx]?.buttonId ?? 'ps_cross';
  }

  navigate(dx: number, dy: number): void {
    if (this.pickingActionForButton) {
      const step = dy !== 0 ? dy : dx;
      if (step !== 0) {
        this.actionPickerIdx =
          ((this.actionPickerIdx + step) % REMAPPABLE_ACTIONS.length + REMAPPABLE_ACTIONS.length) %
          REMAPPABLE_ACTIONS.length;
        this.cb.onUiSfx('move');
      }
      return;
    }

    if (dx === 0 && dy === 0) return;

    // Spatial nearest-neighbor navigation across the controller silhouette!
    const cur = CONTROLLER_HOTSPOTS[this.focusedIdx];
    let bestIdx = -1;
    let bestScore = Infinity;
    const len = Math.hypot(dx, dy) || 1;
    const ndx = dx / len;
    const ndy = dy / len;

    for (let i = 0; i < CONTROLLER_HOTSPOTS.length; i++) {
      if (i === this.focusedIdx) continue;
      const cand = CONTROLLER_HOTSPOTS[i];
      const vx = cand.x - cur.x;
      const vy = cand.y - cur.y;
      const dist = Math.hypot(vx, vy);
      if (dist < 1) continue;
      const dot = (vx * ndx + vy * ndy) / dist;
      if (dot > 0.35) {
        const score = dist * (1.75 - dot);
        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
    }

    if (bestIdx >= 0) {
      this.focusedIdx = bestIdx;
    } else {
      const linearStep = dx !== 0 ? dx : dy;
      this.focusedIdx =
        ((this.focusedIdx + linearStep) % CONTROLLER_HOTSPOTS.length + CONTROLLER_HOTSPOTS.length) %
        CONTROLLER_HOTSPOTS.length;
    }
    this.cb.onUiSfx('move');
  }

  confirm(): void {
    inputProfile.beginDraft();
    if (!this.pickingActionForButton) {
      const btn = this.getFocusedButton();
      this.pickingActionForButton = btn;
      const currentAct = inputProfile.get_action_for_button(btn, true);
      this.actionPickerIdx = currentAct ? Math.max(0, REMAPPABLE_ACTIONS.indexOf(currentAct)) : 0;
      this.cb.onUiSfx('confirm');
      return;
    }

    const targetButton = this.pickingActionForButton;
    const chosenAction = REMAPPABLE_ACTIONS[this.actionPickerIdx];
    this.applyAssignment(chosenAction, targetButton);
  }

  /** Allows pressing a real gamepad button while picking to assign/swap instantaneously. */
  handleDirectGamepadButton(btnId: PsButtonId): boolean {
    if (!this.pickingActionForButton) return false;
    // Ignore locked menu cancel/confirm while picking so user can navigate the picker cleanly
    if (btnId === 'ps_cross' || btnId === 'ps_circle') return false;
    const chosenAction = REMAPPABLE_ACTIONS[this.actionPickerIdx];
    this.applyAssignment(chosenAction, btnId);
    return true;
  }

  cancel(): boolean {
    if (this.pickingActionForButton) {
      this.pickingActionForButton = null;
      this.cb.onUiSfx('cancel');
      return true; // consumed
    }
    return false;
  }

  applyAssignment(action: RemappableActionId, targetButton: PsButtonId): void {
    const res = inputProfile.assignActionToButton(action, targetButton, false);
    this.pickingActionForButton = null;
    this.cb.onUiSfx('confirm');

    const actLabel = ACTION_META[action].label;
    const btnLabel = PS_BUTTON_META[targetButton].label;
    if (res.swappedAction) {
      const swappedLabel = ACTION_META[res.swappedAction].label;
      const prevBtnLabel = PS_BUTTON_META[res.previousButton].label;
      this.statusBanner = `Intercambio automático: ${actLabel} → ${btnLabel} · ${swappedLabel} → ${prevBtnLabel}.`;
    } else {
      this.statusBanner = `${actLabel} asignado a ${btnLabel}. Pulsa Guardar para aplicar.`;
    }
    if (res.menuLockNotice) {
      this.statusBanner += ` (${res.menuLockNotice})`;
    }
  }

  saveChanges(): void {
    const changed = inputProfile.commitDraft();
    this.pickingActionForButton = null;
    this.cb.onUiSfx('confirm');
    this.statusBanner = changed
      ? 'Configuración guardada. Todos los glifos de PlayStation se actualizaron al instante.'
      : 'No había cambios pendientes por guardar.';
    this.cb.onBindingsSaved();
    if (changed) {
      this.cb.onStatusToast('Controles guardados · Glifos actualizados');
    }
  }

  discardChanges(): void {
    const had = inputProfile.hasPendingChanges();
    inputProfile.discardDraft();
    this.pickingActionForButton = null;
    this.cb.onUiSfx('cancel');
    this.statusBanner = had
      ? 'Cambios descartados. Se restauró la configuración guardada.'
      : 'Sin cambios pendientes por descartar.';
    if (had) {
      this.cb.onStatusToast('Cambios de control descartados');
    }
  }

  restoreDefaults(): void {
    inputProfile.restoreDefaults(true);
    this.pickingActionForButton = null;
    this.cb.onUiSfx('confirm');
    this.statusBanner = 'Esquema PlayStation restaurado a los valores predeterminados.';
    this.cb.onBindingsSaved();
    this.cb.onStatusToast('Controles predeterminados restaurados');
  }

  selectButtonById(btnId: PsButtonId): void {
    const idx = CONTROLLER_HOTSPOTS.findIndex((h) => h.buttonId === btnId);
    if (idx >= 0) {
      this.focusedIdx = idx;
      this.cb.onUiSfx('move');
    }
  }

  renderHtml(isDiagramActive: boolean): string {
    const focusedBtn = this.getFocusedButton();
    const focusedMeta = PS_BUTTON_META[focusedBtn];
    const focusedAction = inputProfile.get_action_for_button(focusedBtn, true);
    const pending = inputProfile.hasPendingChanges();

    const hotspotsSvg = CONTROLLER_HOTSPOTS.map((h, idx) => {
      const isFocused = idx === this.focusedIdx;
      const act = inputProfile.get_action_for_button(h.buttonId, true);
      const isLockedMenu = inputProfile.isMenuLockedButton(h.buttonId);
      const meta = PS_BUTTON_META[h.buttonId];
      const shortTag = act ? ACTION_META[act].shortLabel : 'Libre';
      const fill = isFocused
        ? '#72e0ee'
        : isLockedMenu
        ? 'rgba(255, 198, 108, 0.25)'
        : act
        ? 'rgba(42, 62, 82, 0.92)'
        : 'rgba(22, 26, 34, 0.85)';
      const stroke = isFocused ? '#ffffff' : isLockedMenu ? '#f2c16b' : '#b59353';
      const r = h.buttonId === 'ps_touchpad' ? 16 : 13;

      const badgeText =
        h.buttonId === 'ps_cross'
          ? '×'
          : h.buttonId === 'ps_circle'
          ? '○'
          : h.buttonId === 'ps_square'
          ? '□'
          : h.buttonId === 'ps_triangle'
          ? '△'
          : h.buttonId === 'ps_touchpad'
          ? 'PAD'
          : h.buttonId === 'ps_options'
          ? 'OPT'
          : meta.label;

      return `
        <g class="ctrl-hotspot ${isFocused ? 'focused' : ''} ${isLockedMenu ? 'menu-locked' : ''}" data-ctrl-btn="${h.buttonId}" style="cursor:pointer;">
          ${isFocused ? `<circle cx="${h.x}" cy="${h.y}" r="${r + 5}" fill="none" stroke="#72e0ee" stroke-width="2" stroke-dasharray="4 3"/>` : ''}
          <circle cx="${h.x}" cy="${h.y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${isFocused ? 2.2 : 1.5}"/>
          <text x="${h.x}" y="${h.y + 4}" text-anchor="middle" font-size="${badgeText.length > 2 ? '8.5' : '11'}" font-weight="700" fill="${isFocused ? '#0e131b' : '#f4efe2'}">${badgeText}</text>
          ${isLockedMenu ? `<circle cx="${h.x + r - 1}" cy="${h.y - r + 1}" r="4.2" fill="#f2c16b" stroke="#11151d" stroke-width="1"/><text x="${h.x + r - 1}" y="${h.y - r + 3.5}" text-anchor="middle" font-size="6.5" font-weight="800" fill="#11151d">M</text>` : ''}
          <title>${meta.label}: ${shortTag}${isLockedMenu ? ' (Bloqueado en menús)' : ''}</title>
        </g>
      `;
    }).join('');

    const pickerHtml = this.pickingActionForButton
      ? `
        <div class="ctrl-picker-box">
          <div class="ctrl-picker-head">
            Asignar acción a ${psGlyph(PS_BUTTON_META[this.pickingActionForButton].glyph)} <strong>${PS_BUTTON_META[this.pickingActionForButton].label}</strong>
            <span class="ctrl-picker-hint">(Intercambio automático si está ocupada)</span>
          </div>
          <div class="ctrl-picker-grid">
            ${REMAPPABLE_ACTIONS.map((act, idx) => {
              const curBtn = inputProfile.getButtonForAction(act, true);
              const isSel = idx === this.actionPickerIdx;
              return `
                <button class="ctrl-picker-opt ${isSel ? 'selected' : ''}" data-pick-action="${act}" type="button">
                  <span>${ACTION_META[act].label}</span>
                  <span class="ctrl-picker-cur">${psGlyph(PS_BUTTON_META[curBtn].glyph)}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `
      : '';

    return `
      <div class="ctrl-diagram-wrap ${isDiagramActive ? 'active-mode' : ''}">
        <div class="ctrl-diagram-header">
          <span class="ctrl-diagram-badge">${isDiagramActive ? 'Navegación de mando activa (350 ms)' : 'Esquema PlayStation DualSense'}</span>
          ${pending ? '<span class="ctrl-pending-pill">Cambios sin guardar</span>' : ''}
        </div>

        <svg class="ctrl-svg" viewBox="0 0 420 220" role="img" aria-label="Esquema interactivo del mando PlayStation">
          <!-- DualSense Silhouette -->
          <path d="M110 48 C135 42 175 44 210 44 C245 44 285 42 310 48 C345 56 368 85 376 135 C382 170 364 202 338 202 C315 202 298 175 280 156 L140 156 C122 175 105 202 82 202 C56 202 38 170 44 135 C52 85 75 56 110 48 Z"
            fill="rgba(18, 23, 32, 0.92)" stroke="#b59353" stroke-width="2"/>
          <!-- Touchpad outline -->
          <rect x="166" y="54" width="88" height="46" rx="7" fill="rgba(12, 16, 24, 0.85)" stroke="rgba(181,147,83,0.45)" stroke-width="1.4"/>
          <!-- D-Pad silhouette (menu navigation) -->
          <path d="M84 96 h16 v16 h16 v16 h-16 v16 h-16 v-16 h-16 v-16 h16 z" fill="rgba(26, 32, 44, 0.9)" stroke="rgba(181,147,83,0.5)" stroke-width="1.3"/>
          <!-- Analog stick rings -->
          <circle cx="158" cy="152" r="20" fill="rgba(14, 18, 26, 0.9)" stroke="rgba(181,147,83,0.4)" stroke-width="1.3"/>
          <circle cx="262" cy="152" r="20" fill="rgba(14, 18, 26, 0.9)" stroke="rgba(181,147,83,0.4)" stroke-width="1.3"/>
          <!-- Interactive Hotspots -->
          ${hotspotsSvg}
        </svg>

        <div class="ctrl-focus-card">
          <div class="ctrl-focus-main">
            ${psGlyph(focusedMeta.glyph)}
            <div class="ctrl-focus-info">
              <strong>${focusedMeta.label}</strong>
              <span>Acción en combate/mundo: <b>${focusedAction ? ACTION_META[focusedAction].label : 'Sin asignar'}</b></span>
              ${
                focusedMeta.menuLockedRole
                  ? `<span class="ctrl-lock-note">🔒 Bloqueado en menús: ${focusedMeta.menuLockedRole}</span>`
                  : ''
              }
            </div>
          </div>
          <button class="rpg-action-btn" data-ctrl-rebind-focused type="button">
            ${psGlyph('cross')} Reasignar
          </button>
        </div>

        ${pickerHtml}

        <div class="ctrl-status-line">${this.statusBanner}</div>

        <div class="ctrl-footer-actions">
          <button class="rpg-action-btn" data-ctrl-save type="button" ${pending ? '' : 'disabled'}>
            Guardar cambios
          </button>
          <button class="rpg-action-btn" data-ctrl-discard type="button" ${pending ? '' : 'disabled'}>
            Cancelar / Descartar
          </button>
          <button class="rpg-action-btn" data-ctrl-defaults type="button">
            Restaurar predeterminados
          </button>
        </div>
      </div>
    `;
  }

  bindDomEvents(container: HTMLElement, onRefresh: () => void): void {
    container.querySelectorAll<SVGGElement>('[data-ctrl-btn]').forEach((g) => {
      g.addEventListener('click', () => {
        const btnId = g.dataset.ctrlBtn as PsButtonId;
        if (!ALL_PS_BUTTONS.includes(btnId)) return;
        const alreadyFocused = this.getFocusedButton() === btnId;
        this.selectButtonById(btnId);
        if (alreadyFocused) {
          this.confirm();
        }
        onRefresh();
      });
    });

    container.querySelector('[data-ctrl-rebind-focused]')?.addEventListener('click', () => {
      this.confirm();
      onRefresh();
    });

    container.querySelectorAll<HTMLButtonElement>('[data-pick-action]').forEach((b) => {
      b.addEventListener('click', () => {
        const act = b.dataset.pickAction as RemappableActionId;
        if (this.pickingActionForButton && ACTION_META[act]) {
          this.applyAssignment(act, this.pickingActionForButton);
          onRefresh();
        }
      });
    });

    container.querySelector('[data-ctrl-save]')?.addEventListener('click', () => {
      this.saveChanges();
      onRefresh();
    });
    container.querySelector('[data-ctrl-discard]')?.addEventListener('click', () => {
      this.discardChanges();
      onRefresh();
    });
    container.querySelector('[data-ctrl-defaults]')?.addEventListener('click', () => {
      this.restoreDefaults();
      onRefresh();
    });
  }
}
