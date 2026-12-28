import { t as _t } from '../i18n/index';
import EventEmitter from 'eventemitter3';
import { psGlyph, type PsGlyphType } from '../ui/glyphs';

export type PsButtonId =
  | 'ps_cross'
  | 'ps_circle'
  | 'ps_square'
  | 'ps_triangle'
  | 'ps_l1'
  | 'ps_r1'
  | 'ps_l2'
  | 'ps_r2'
  | 'ps_l3'
  | 'ps_r3'
  | 'ps_touchpad'
  | 'ps_options';

export type RemappableActionId =
  | 'attack'
  | 'dodge'
  | 'interact'
  | 'charged_attack'
  | 'weapon_art'
  | 'block_parry'
  | 'skills_modifier'
  | 'items_modifier'
  | 'open_map'
  | 'open_menu';

export type GameActionId = RemappableActionId | 'menu_confirm' | 'menu_cancel';

export interface InputProfileData {
  bindings: Record<RemappableActionId, PsButtonId>;
  locked_menu_buttons: PsButtonId[];
  menu_repeat_delay_ms: number;
}

export interface ActionMeta {
  id: RemappableActionId;
  label: string;
  shortLabel: string;
  keyHint: string;
  description: string;
}

export const ACTION_META: Record<RemappableActionId, ActionMeta> = {
  attack: {
    id: 'attack',
    get label() { return _t('controles.atacar'); },
    get shortLabel() { return _t('controles.atacar'); },
    keyHint: 'J',
    get description() { return _t('controles.combo_de_3_golpes_cuerpo'); },
  },
  charged_attack: {
    id: 'charged_attack',
    get label() { return _t('controles.ataque_cargado'); },
    get shortLabel() { return _t('controles.cargado'); },
    keyHint: 'K',
    get description() { return _t('controles.golpe_pesado_elemental_capaz_de'); },
  },
  weapon_art: {
    id: 'weapon_art',
    get label() { return _t('controles.arte_del_arma'); },
    get shortLabel() { return _t('controles.arte'); },
    keyHint: 'L',
    get description() { return _t('controles.habilidad_propia_del_arma_equipada'); },
  },
  dodge: {
    id: 'dodge',
    get label() { return _t('controles.esquivar_dash'); },
    get shortLabel() { return _t('controles.dash'); },
    get keyHint() { return _t('controles.esp'); },
    get description() { return _t('controles.esquivar_descripcion'); },
  },
  interact: {
    id: 'interact',
    get label() { return _t('controles.interactuar'); },
    get shortLabel() { return _t('controles.usar'); },
    keyHint: 'E',
    get description() { return _t('controles.hablar_con_habitantes_examinar_altares'); },
  },
  block_parry: {
    id: 'block_parry',
    get label() { return _t('controles.habilidad_escudo_de_cuarzo'); },
    get shortLabel() { return _t('controles.escudo'); },
    keyHint: 'F',
    get description() { return _t('controles.habilidad_defensiva_8_s_max'); },
  },
  skills_modifier: {
    id: 'skills_modifier',
    get label() { return _t('controles.paleta_de_habilidades'); },
    get shortLabel() { return _t('controles.habilidades'); },
    keyHint: '1–4',
    get description() { return _t('controles.manten_pulsado_junto_a_los'); },
  },
  items_modifier: {
    id: 'items_modifier',
    get label() { return _t('controles.paleta_de_objetos'); },
    get shortLabel() { return _t('controles.objetos'); },
    keyHint: '5–8',
    get description() { return _t('controles.manten_pulsado_junto_a_los__2'); },
  },
  open_map: {
    id: 'open_map',
    get label() { return _t('controles.abrir_mapa_2_5d'); },
    get shortLabel() { return _t('controles.mapa'); },
    keyHint: 'G',
    get description() { return _t('controles.abre_directamente_el_mapa_inclinado'); },
  },
  open_menu: {
    id: 'open_menu',
    get label() { return _t('controles.menu_de_pausa'); },
    get shortLabel() { return _t('controles.menu'); },
    keyHint: 'M',
    get description() { return _t('controles.abre_o_cierra_el_menu'); },
  },
};

export const REMAPPABLE_ACTIONS: RemappableActionId[] = [
  'attack',
  'charged_attack',
  'weapon_art',
  'dodge',
  'interact',
  'block_parry',
  'skills_modifier',
  'items_modifier',
  'open_map',
  'open_menu',
];

export const PS_BUTTON_META: Record<
  PsButtonId,
  { label: string; glyph: PsGlyphType; gamepadIndex: number; menuLockedRole?: string }
> = {
  ps_cross: { get label() { return _t('controles.equis'); }, glyph: 'cross', gamepadIndex: 0, get menuLockedRole() { return _t('controles.confirmar_en_menus'); } },
  ps_circle: { get label() { return _t('controles.circulo'); }, glyph: 'circle', gamepadIndex: 1, get menuLockedRole() { return _t('controles.cancelar_volver_en_menus'); } },
  ps_square: { get label() { return _t('controles.cuadrado'); }, glyph: 'square', gamepadIndex: 2 },
  ps_triangle: { get label() { return _t('controles.triangulo'); }, glyph: 'triangle', gamepadIndex: 3 },
  ps_l1: { label: 'L1', glyph: 'l1', gamepadIndex: 4 },
  ps_r1: { label: 'R1', glyph: 'r1', gamepadIndex: 5 },
  ps_l2: { label: 'L2', glyph: 'l2', gamepadIndex: 6 },
  ps_r2: { label: 'R2', glyph: 'r2', gamepadIndex: 7 },
  ps_options: { get label() { return _t('controles.options'); }, glyph: 'options', gamepadIndex: 9 },
  ps_l3: { label: 'L3', glyph: 'l3', gamepadIndex: 10 },
  ps_r3: { label: 'R3', glyph: 'r3', gamepadIndex: 11 },
  ps_touchpad: { get label() { return _t('controles.panel_tactil'); }, glyph: 'touchpad', gamepadIndex: 17 },
};

export const ALL_PS_BUTTONS: PsButtonId[] = [
  'ps_l2',
  'ps_l1',
  'ps_touchpad',
  'ps_options',
  'ps_r1',
  'ps_r2',
  'ps_triangle',
  'ps_square',
  'ps_circle',
  'ps_cross',
  'ps_l3',
  'ps_r3',
];

export const DEFAULT_INPUT_BINDINGS: Record<RemappableActionId, PsButtonId> = {
  attack: 'ps_cross',
  dodge: 'ps_circle',
  interact: 'ps_square',
  charged_attack: 'ps_triangle',
  weapon_art: 'ps_r2',
  block_parry: 'ps_l2',
  skills_modifier: 'ps_l1',
  items_modifier: 'ps_r1',
  open_map: 'ps_touchpad',
  open_menu: 'ps_options',
};

export const LOCKED_MENU_BUTTONS: PsButtonId[] = ['ps_cross', 'ps_circle'];
export const MENU_REPEAT_DELAY_MS = 350;

export interface RebindResult {
  action: RemappableActionId;
  newButton: PsButtonId;
  previousButton: PsButtonId;
  swappedAction: RemappableActionId | null;
  menuLockNotice: string | null;
}

interface InputProfileEvents {
  bindings_changed: (profile: InputProfileData) => void;
}

/**
 * Single source of truth (autoload/singleton) for PlayStation input bindings,
 * menu repeat delay (350 ms), swap conflict resolution, and live dynamic glyphs.
 */
class InputProfileSingleton extends EventEmitter<InputProfileEvents> {
  public readonly locked_menu_buttons: PsButtonId[] = [...LOCKED_MENU_BUTTONS];
  public readonly menu_repeat_delay_ms: number = MENU_REPEAT_DELAY_MS;

  private committed: Record<RemappableActionId, PsButtonId> = { ...DEFAULT_INPUT_BINDINGS };
  private draft: Record<RemappableActionId, PsButtonId> | null = null;

  /** Hydrate saved bindings from persistent settings. */
  loadBindings(raw?: Partial<Record<string, string>> | null): void {
    const next: Record<RemappableActionId, PsButtonId> = { ...DEFAULT_INPUT_BINDINGS };
    if (raw && typeof raw === 'object') {
      const used = new Set<PsButtonId>();
      const validSet = new Set<string>(ALL_PS_BUTTONS);
      // First pass: apply valid unique bindings
      for (const action of REMAPPABLE_ACTIONS) {
        const candidate = raw[action];
        if (typeof candidate === 'string' && validSet.has(candidate) && !used.has(candidate as PsButtonId)) {
          next[action] = candidate as PsButtonId;
          used.add(candidate as PsButtonId);
        }
      }
      // Ensure every action has a unique button even if partial save conflicted
      for (const action of REMAPPABLE_ACTIONS) {
        if (!used.has(next[action])) {
          used.add(next[action]);
        } else {
          // Check if duplicate exists
          const dupOwner = REMAPPABLE_ACTIONS.find((a) => a !== action && next[a] === next[action]);
          if (dupOwner) {
            const free = ALL_PS_BUTTONS.find((b) => !used.has(b));
            if (free) {
              next[action] = free;
              used.add(free);
            }
          }
        }
      }
    }
    this.committed = next;
    this.draft = null;
    this.emit('bindings_changed', this.getProfileSnapshot());
  }

  getProfileSnapshot(): InputProfileData {
    return {
      bindings: { ...this.committed },
      locked_menu_buttons: [...this.locked_menu_buttons],
      menu_repeat_delay_ms: this.menu_repeat_delay_ms,
    };
  }

  getActiveMap(useDraft = false): Record<RemappableActionId, PsButtonId> {
    return useDraft && this.draft ? this.draft : this.committed;
  }

  beginDraft(): void {
    if (!this.draft) {
      this.draft = { ...this.committed };
    }
  }

  hasPendingChanges(): boolean {
    if (!this.draft) return false;
    for (const action of REMAPPABLE_ACTIONS) {
      if (this.draft[action] !== this.committed[action]) return true;
    }
    return false;
  }

  /**
   * Assigns `targetButton` to `action` in the active draft (or directly if `commitImmediately`).
   * Automatically swaps if `targetButton` is already bound to another remappable action.
   */
  assignActionToButton(
    action: RemappableActionId,
    targetButton: PsButtonId,
    commitImmediately = false
  ): RebindResult {
    if (!this.draft) {
      this.draft = { ...this.committed };
    }
    const prevButton = this.draft[action];
    let swappedAction: RemappableActionId | null = null;

    if (prevButton !== targetButton) {
      const existingOwner = REMAPPABLE_ACTIONS.find(
        (a) => a !== action && this.draft![a] === targetButton
      );
      if (existingOwner) {
        this.draft[existingOwner] = prevButton;
        swappedAction = existingOwner;
      }
      this.draft[action] = targetButton;
    }

    const menuLockNotice = this.isMenuLockedButton(targetButton)
      ? _t('controles.sigue_bloqueado_para_en_menus', { p0: PS_BUTTON_META[targetButton].label, p1: PS_BUTTON_META[targetButton].menuLockedRole })
      : null;

    if (commitImmediately) {
      this.commitDraft();
    }

    return {
      action,
      newButton: targetButton,
      previousButton: prevButton,
      swappedAction,
      menuLockNotice,
    };
  }

  commitDraft(): boolean {
    if (!this.draft) return false;
    const changed = this.hasPendingChanges();
    this.committed = { ...this.draft };
    this.draft = null;
    if (changed) {
      this.emit('bindings_changed', this.getProfileSnapshot());
    }
    return changed;
  }

  discardDraft(): void {
    this.draft = null;
  }

  restoreDefaults(commitImmediately = true): void {
    if (commitImmediately) {
      this.committed = { ...DEFAULT_INPUT_BINDINGS };
      this.draft = null;
      this.emit('bindings_changed', this.getProfileSnapshot());
    } else {
      this.draft = { ...DEFAULT_INPUT_BINDINGS };
    }
  }

  isMenuLockedButton(buttonId: PsButtonId): boolean {
    return this.locked_menu_buttons.includes(buttonId);
  }

  /** Returns the PlayStation button ID currently bound to an action. */
  getButtonForAction(actionName: GameActionId, useDraft = false): PsButtonId {
    if (actionName === 'menu_confirm') return 'ps_cross';
    if (actionName === 'menu_cancel') return 'ps_circle';
    return this.getActiveMap(useDraft)[actionName] ?? DEFAULT_INPUT_BINDINGS[actionName];
  }

  /**
   * Single source of truth for dynamic UI glyphs.
   * Mirrors `get_glyph_for_action(action_name)` from the specification.
   */
  get_glyph_for_action(actionName: GameActionId, extraClass = '', useDraft = false): string {
    const btn = this.getButtonForAction(actionName, useDraft);
    return psGlyph(PS_BUTTON_META[btn].glyph, extraClass);
  }

  /**
   * Returns the gameplay action currently bound to a PlayStation button (for painting the controller diagram).
   * Mirrors `get_action_for_button(button_id)` from the specification.
   */
  get_action_for_button(buttonId: PsButtonId, useDraft = false): RemappableActionId | null {
    const map = this.getActiveMap(useDraft);
    for (const action of REMAPPABLE_ACTIONS) {
      if (map[action] === buttonId) return action;
    }
    return null;
  }

  /** Returns the standard Gamepad API button index for an action. */
  getGamepadIndexForAction(actionName: GameActionId): number {
    const btn = this.getButtonForAction(actionName, false);
    return PS_BUTTON_META[btn].gamepadIndex;
  }

  /** Maps a raw Gamepad API button index back to a PsButtonId (if supported). */
  getButtonIdFromGamepadIndex(index: number): PsButtonId | null {
    for (const btn of ALL_PS_BUTTONS) {
      if (PS_BUTTON_META[btn].gamepadIndex === index) return btn;
    }
    // Some DualSense browsers map Share/Touchpad to button 8 or 16
    if (index === 8 || index === 16) return 'ps_touchpad';
    return null;
  }
}

export const inputProfile = new InputProfileSingleton();
