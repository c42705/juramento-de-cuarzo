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
    label: 'Atacar',
    shortLabel: 'Atacar',
    keyHint: 'J',
    description: 'Combo de 3 golpes cuerpo a cuerpo con el filo equipado.',
  },
  charged_attack: {
    id: 'charged_attack',
    label: 'Ataque Cargado',
    shortLabel: 'Cargado',
    keyHint: 'K',
    description: 'Golpe pesado elemental capaz de quebrar la postura enemiga.',
  },
  weapon_art: {
    id: 'weapon_art',
    label: 'Arte del Arma',
    shortLabel: 'Arte',
    keyHint: 'L',
    description: 'Habilidad propia del arma equipada. Gasta 2 tramos de ATB con las legendarias y 1 con las demás.',
  },
  dodge: {
    id: 'dodge',
    label: 'Esquivar / Dash',
    shortLabel: 'Dash',
    keyHint: 'Esp',
    description: 'Desplazamiento evasivo; en el instante justo activa Esquiva Perfecta.',
  },
  interact: {
    id: 'interact',
    label: 'Interactuar',
    shortLabel: 'Usar',
    keyHint: 'E',
    description: 'Hablar con habitantes, examinar altares, abrir cofres o cruzar portales.',
  },
  block_parry: {
    id: 'block_parry',
    label: 'Habilidad · Escudo de Cuarzo',
    shortLabel: 'Escudo',
    keyHint: 'F',
    description:
      'Habilidad defensiva (8 s máx. · 10 s enfriamiento). Bloquea daño con barra de postura y ejecuta Parry Perfecto al inicio. No detiene ataques rojos imparables.',
  },
  skills_modifier: {
    id: 'skills_modifier',
    label: 'Paleta de Habilidades',
    shortLabel: 'Habilidades',
    keyHint: '1–4',
    description: 'Mantén pulsado junto a los botones frontales para lanzar conjuros ATB.',
  },
  items_modifier: {
    id: 'items_modifier',
    label: 'Paleta de Objetos',
    shortLabel: 'Objetos',
    keyHint: '5–8',
    description: 'Mantén pulsado junto a los botones frontales para usar consumibles rápidos.',
  },
  open_map: {
    id: 'open_map',
    label: 'Abrir Mapa 2.5D',
    shortLabel: 'Mapa',
    keyHint: 'G',
    description: 'Abre directamente el mapa inclinado 2.5D con niebla de guerra y viaje rápido.',
  },
  open_menu: {
    id: 'open_menu',
    label: 'Menú de Pausa',
    shortLabel: 'Menú',
    keyHint: 'M',
    description: 'Abre o cierra el menú principal de pausa y gestión de Sela.',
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
  ps_cross: { label: 'Equis (×)', glyph: 'cross', gamepadIndex: 0, menuLockedRole: 'Confirmar en menús' },
  ps_circle: { label: 'Círculo (○)', glyph: 'circle', gamepadIndex: 1, menuLockedRole: 'Cancelar / Volver en menús' },
  ps_square: { label: 'Cuadrado (□)', glyph: 'square', gamepadIndex: 2 },
  ps_triangle: { label: 'Triángulo (△)', glyph: 'triangle', gamepadIndex: 3 },
  ps_l1: { label: 'L1', glyph: 'l1', gamepadIndex: 4 },
  ps_r1: { label: 'R1', glyph: 'r1', gamepadIndex: 5 },
  ps_l2: { label: 'L2', glyph: 'l2', gamepadIndex: 6 },
  ps_r2: { label: 'R2', glyph: 'r2', gamepadIndex: 7 },
  ps_options: { label: 'Options', glyph: 'options', gamepadIndex: 9 },
  ps_l3: { label: 'L3', glyph: 'l3', gamepadIndex: 10 },
  ps_r3: { label: 'R3', glyph: 'r3', gamepadIndex: 11 },
  ps_touchpad: { label: 'Panel táctil', glyph: 'touchpad', gamepadIndex: 17 },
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
      ? `${PS_BUTTON_META[targetButton].label} sigue bloqueado para ${PS_BUTTON_META[targetButton].menuLockedRole} en menús.`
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
