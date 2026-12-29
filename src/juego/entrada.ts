import { anotaAparato, tutorialAbierto } from '../ui/tutorial';
import { aperturaActiva } from '../ui/apertura';
import { inputProfile } from '../systems/inputProfile';
import { estadoFundido } from '../ui/fundido';
import { escenaPuertaActiva, saltaEscenaPuerta } from './puertaAltoSello';
import type { JuramentoGame } from '../main';

/** Teclado, raton, mando y vibracion */

export function triggerHaptic(this: JuramentoGame, strong = 0.45, durationMs = 70): void {
  const pads = navigator.getGamepads?.();
  if (!pads) return;
  for (const p of pads) {
    if (!p) continue;
    const act = (p as Gamepad & { vibrationActuator?: { playEffect?: (t: string, o: Record<string, number>) => Promise<unknown> } }).vibrationActuator;
    if (act?.playEffect) {
      void act.playEffect('dual-rumble', {
        duration: durationMs,
        strongMagnitude: strong,
        weakMagnitude: strong * 0.6,
      }).catch(() => {});
    }
  }
  if (navigator.vibrate) {
    navigator.vibrate(Math.min(40, Math.round(durationMs * 0.5)));
  }
}

export function bindInputs(this: JuramentoGame): void {
  const unlockTitleAudio = (): void => {
    this.audio.unlock();
    void this.audio.init().then(() => {
      if (this.screen === 'title') {
        this.audio.playBgm('title');
      }
    });
  };
  window.addEventListener('pointerdown', unlockTitleAudio, { once: true });
  window.addEventListener('keydown', unlockTitleAudio, { once: true });

  window.addEventListener('keydown', (e) => {
    anotaAparato('teclado');
    // Acquisition popup modal takes priority over all screens
    if (this.hud.isAcquisitionPopupOpen()) {
      if (
        (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') &&
        !e.repeat
      ) {
        e.preventDefault();
        if (e.code === 'Escape') this.hud.dismissAcquisitionPopup();
        else this.hud.confirmaAviso();
      } else if (/^(Arrow(Left|Right)|Key[AD]|Tab)$/.test(e.code)) {
        e.preventDefault();
        if (!e.repeat) this.hud.mueveAviso();
      }
      return;
    }

    // Ficha de material: el mando/teclado navega materiales y zonas, cancela con Esc/M/Circulo
    if (this.hud.isFichaOpen()) {
      if (e.repeat) return;
      if (e.code === 'Escape' || e.code === 'KeyM' || e.code === 'Backspace') {
        e.preventDefault();
        this.hud.cierraFicha();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        this.hud.mueveFichaMaterial(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        this.hud.mueveFichaMaterial(1);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this.hud.mueveFichaZona(-1);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.hud.mueveFichaZona(1);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.hud.confirmFicha();
      }
      return;
    }

    // Title screen navigation (350ms repeat delay on held keys)
    if (this.screen === 'title') {
      if (e.repeat) return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this.menuHeldDirY = -1;
        this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
        this.audio.uiSfx('move');
        this.hud.navigateTitle(-1);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.menuHeldDirY = 1;
        this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
        this.audio.uiSfx('move');
        this.hud.navigateTitle(1);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.hud.confirmTitle();
      }
      return;
    }

    // Menu navigation (350ms repeat delay on held directional keys)
    if (this.screen === 'menu') {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (!e.repeat && !this.hud.handleMenuCancel()) {
          this.closeMenu();
        }
      } else if (e.code === 'KeyM' || e.code === 'Tab') {
        e.preventDefault();
        if (!e.repeat) {
          if (e.code === 'KeyM' && this.hud.activeMenuTab === 'craft' && !this.menuOpenedFromTitle) {
            this.hud.abreFichaSeleccionada();
          } else {
            this.closeMenu();
          }
        }
      } else if (e.code === 'KeyG') {
        e.preventDefault();
        if (!e.repeat && !this.menuOpenedFromTitle) {
          if (this.hud.isMapTabActive()) this.closeMenu();
          else {
            this.audio.uiSfx('move');
            this.hud.setMenuTab('map');
          }
        }
      } else if (e.code === 'KeyQ' && !e.repeat) {
        if (!this.menuOpenedFromTitle) {
          this.audio.uiSfx('move');
          this.hud.cycleMenuTab(-1);
        }
      } else if (e.code === 'KeyE' && !e.repeat) {
        if (!this.menuOpenedFromTitle) {
          this.audio.uiSfx('move');
          this.hud.cycleMenuTab(1);
        }
      } else if (e.code === 'BracketLeft' && !e.repeat) {
        this.hud.cycleMenuSubCat(-1);
      } else if (e.code === 'BracketRight' && !e.repeat) {
        this.hud.cycleMenuSubCat(1);
      } else if ((e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) {
        e.preventDefault();
        this.menuHeldDirY = -1;
        this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
        this.hud.navigateMenu(-1);
      } else if ((e.code === 'ArrowDown' || e.code === 'KeyS') && !e.repeat) {
        e.preventDefault();
        this.menuHeldDirY = 1;
        this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
        this.hud.navigateMenu(1);
      } else if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && !e.repeat) {
        e.preventDefault();
        this.menuHeldDirX = -1;
        this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
        this.hud.adjustMenuHorizontal(-1);
      } else if ((e.code === 'ArrowRight' || e.code === 'KeyD') && !e.repeat) {
        e.preventDefault();
        this.menuHeldDirX = 1;
        this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
        this.hud.adjustMenuHorizontal(1);
      } else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
        e.preventDefault();
        this.hud.confirmMenuPrimary();
      } else if (/^Digit[123]$/.test(e.code) && !e.repeat) {
        if (!this.menuOpenedFromTitle && (this.hud.activeMenuTab === 'equipment' || this.hud.activeMenuTab === 'skills')) {
          this.eligeEquipo(Number(e.code[5]) - 1);
        }
      } else if (e.code === 'KeyR' && !e.repeat) {
        this.hud.triggerMenuSort();
      } else if (e.code === 'KeyF' && !e.repeat) {
        this.hud.triggerMenuTriangle();
      }
      return;
    }

    // Shop navigation
    if (this.screen === 'shop') {
      if (e.repeat) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        this.closeShop();
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        const d = e.code === 'ArrowLeft' ? -1 : 1;
        if (!this.hud.cambiaCantidadShop(d)) {
          this.audio.uiSfx('move');
          this.hud.cycleShopTab(d);
        }
      } else if (e.code === 'KeyQ' || e.code === 'KeyE') {
        e.preventDefault();
        this.audio.uiSfx('move');
        this.hud.cycleShopTab(e.code === 'KeyQ' ? -1 : 1);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this.menuHeldDirY = -1;
        this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
        this.hud.navigateShop(-1);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.menuHeldDirY = 1;
        this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
        this.hud.navigateShop(1);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.hud.confirmShopPrimary();
      } else if (e.code === 'KeyR') {
        this.hud.triggerShopSort();
      } else if (e.code === 'KeyM' && this.hud.shopTab === 'craft') {
        e.preventDefault();
        this.hud.abreFichaSeleccionada();
      }
      return;
    }

    // Dialogue navigation
    if (this.screen === 'dialogue') {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (this.hud.isDialogueHistoryOpen()) {
          this.hud.closeDialogueHistory();
        } else {
          this.closeDialogue(true);
        }
      } else if (e.code === 'KeyH' && !e.repeat) {
        e.preventDefault();
        this.hud.toggleDialogueHistory();
      } else if ((e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) {
        e.preventDefault();
        this.menuHeldDirY = -1;
        this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
        this.hud.navigateDialogue(-1);
      } else if ((e.code === 'ArrowDown' || e.code === 'KeyS') && !e.repeat) {
        e.preventDefault();
        this.menuHeldDirY = 1;
        this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
        this.hud.navigateDialogue(1);
      } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
        e.preventDefault();
        if (!e.repeat) this.hud.handleDialogueAccept();
      }
      return;
    }

    // Ending / Game Over
    if (this.screen === 'ending' || this.screen === 'gameover') {
      if (e.repeat) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (this.caidaMuerte > 0) this.derrotaPedida = true;
        else this.hud.confirmEndingAction();
      } else if (this.screen === 'gameover' && /^(Arrow|Key[WASD]$|Tab)/.test(e.code)) {
        e.preventDefault();
        this.hud.mueveCaida();
      } else if (this.screen === 'ending') {
        if (e.code === 'Escape') {
          e.preventDefault();
          this.hud.cb.onReturnToTitleFromEnding?.();
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          this.hud.prevEndingSlide();
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          this.hud.advanceEndingSlide();
        }
      }
      return;
    }

    // Escena de colocacion de llaves: se puede saltar con la tecla de siempre
    if (this.screen === 'playing' && escenaPuertaActiva()) {
      if (!e.repeat && (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE')) {
        e.preventDefault();
        saltaEscenaPuerta(this);
      }
      return;
    }

    // Durante el oscurecimiento entre zonas se bloquea abrir menús o interactuar
    if (this.screen === 'playing' && estadoFundido() === 'salir') {
      if (e.code === 'KeyG' || e.code === 'KeyM' || e.code === 'Tab' || e.code === 'Escape' || e.code === 'KeyE' || e.code === 'Space') {
        e.preventDefault();
      }
      return;
    }

    // Gameplay inputs (including configurable Map shortcut KeyG and Menu shortcut KeyM/Tab/Esc)
    if (e.code === 'KeyG' && !e.repeat) {
      e.preventDefault();
      this.audio.uiSfx('confirm', 1.0, 'menu_abrir');
      this.openMenu('map');
      return;
    }
    if (e.code === 'KeyM' || e.code === 'Tab' || e.code === 'Escape') {
      e.preventDefault();
      this.audio.uiSfx('confirm', 1.0, 'menu_abrir');
      this.openMenu();
      return;
    }
    if (this.screen !== 'playing') return;

    this.keys.add(e.code);
    if (e.code === 'KeyJ' && !e.repeat) {
      this.attackHeld = true;
      this.chargeTime = 0;
    } else if (e.code === 'KeyK' && !e.repeat) {
      this.performChargedAttack();
    } else if (e.code === 'KeyL' && !e.repeat) {
      this.arteLegendario();
    } else if ((e.code === 'Space' || e.code === 'ShiftLeft') && !e.repeat) {
      this.performDodge();
    } else if (e.code === 'KeyF' && !e.repeat) {
      this.triggerBlockParry();
    } else if (e.code === 'KeyE' && !e.repeat) {
      this.triggerInteract();
    } else if (e.code === 'KeyQ' && !e.repeat) {
      this.cambiaDeEquipo(1);
    } else if (e.code === 'Digit1') this.castSpellSlot(0);
    else if (e.code === 'Digit2') this.castSpellSlot(1);
    else if (e.code === 'Digit3') this.castSpellSlot(2);
    else if (e.code === 'Digit4') this.castSpellSlot(3);
    else if (e.code === 'Digit5') this.useQuickItemSlot(0);
    else if (e.code === 'Digit6') this.useQuickItemSlot(1);
    else if (e.code === 'Digit7') this.useQuickItemSlot(2);
    else if (e.code === 'Digit8') this.useQuickItemSlot(3);
  });

  window.addEventListener('keyup', (e) => {
    this.keys.delete(e.code);
    if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'ArrowDown' || e.code === 'KeyS') {
      this.menuHeldDirY = 0;
    }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD') {
      this.menuHeldDirX = 0;
    }
    if (e.code === 'KeyJ' && this.attackHeld) {
      this.attackHeld = false;
      if (this.screen === 'playing' && !this.hud.isAcquisitionPopupOpen() && estadoFundido() !== 'salir') {
        if (this.chargeTime >= 0.45) this.performChargedAttack();
        else this.performMeleeCombo();
      }
      this.chargeTime = 0;
    }
  });

  this.canvas.addEventListener('pointerdown', (e) => {
    if (this.screen !== 'playing' || this.hud.isAcquisitionPopupOpen() || estadoFundido() === 'salir') return;
    this.audio.unlock();
    if (e.button === 2) {
      this.performDodge();
      return;
    }
    if (e.button === 0 && e.pointerType === 'mouse') {
      this.attackHeld = true;
      this.chargeTime = 0;
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (e.button === 0 && this.attackHeld) {
      this.attackHeld = false;
      if (this.screen === 'playing' && !this.hud.isAcquisitionPopupOpen() && estadoFundido() !== 'salir') {
        if (this.chargeTime >= 0.45) this.performChargedAttack();
        else this.performMeleeCombo();
      }
      this.chargeTime = 0;
    }
  });

  const releaseInputs = (): void => {
    this.keys.clear();
    this.attackHeld = false;
    this.chargeTime = 0;
    this.menuHeldDirX = 0;
    this.menuHeldDirY = 0;
    this.kbNavCooldown = 0;
  };
  window.addEventListener('blur', releaseInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseInputs();
  });

  this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function tickKeyboardMenuRepeat(this: JuramentoGame, dt: number): void {
  if (this.menuHeldDirX === 0 && this.menuHeldDirY === 0) {
    this.kbNavCooldown = 0;
    return;
  }
  this.kbNavCooldown -= dt;
  if (this.kbNavCooldown > 0) return;
  this.kbNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;

  if (this.screen === 'title' && this.menuHeldDirY !== 0) {
    this.audio.uiSfx('move');
    this.hud.navigateTitle(this.menuHeldDirY);
  } else if (this.screen === 'menu') {
    if (this.menuHeldDirY !== 0) this.hud.navigateMenu(this.menuHeldDirY);
    if (this.menuHeldDirX !== 0) this.hud.adjustMenuHorizontal(this.menuHeldDirX);
  } else if (this.screen === 'shop' && this.menuHeldDirY !== 0) {
    this.hud.navigateShop(this.menuHeldDirY);
  } else if (this.screen === 'dialogue' && this.menuHeldDirY !== 0) {
    this.hud.navigateDialogue(this.menuHeldDirY);
  }
}

export function pollGamepad(this: JuramentoGame, dt: number): { gx: number; gz: number } {
  let gx = 0;
  let gz = 0;
  this.gamepadModifier = 'none';
  if (this.gpNavCooldown > 0) this.gpNavCooldown = Math.max(0, this.gpNavCooldown - dt);

  const pads = navigator.getGamepads?.();
  if (!pads) return { gx, gz };
  const pad = pads.find((p) => p !== null);
  if (!pad) return { gx, gz };
  if (pad.buttons.some((b) => b.pressed)) anotaAparato('mando');
  if (aperturaActiva() || tutorialAbierto()) { this.prevGamepadButtons = pad.buttons.map((b) => b.pressed); return { gx, gz }; }

  const ax = pad.axes[0] ?? 0;
  const ay = pad.axes[1] ?? 0;
  if (Math.abs(ax) > 0.22) gx = ax;
  if (Math.abs(ay) > 0.22) gz = ay;

  const pressed = (idx: number): boolean => Boolean(pad.buttons[idx]?.pressed);
  const justPressed = (idx: number): boolean => pressed(idx) && !this.prevGamepadButtons[idx];

  const stickDirY = ay < -0.55 ? -1 : ay > 0.55 ? 1 : 0;
  const stickDirX = ax < -0.55 ? -1 : ax > 0.55 ? 1 : 0;
  const stickJustY = stickDirY !== 0 && stickDirY !== this.prevStickDirY ? stickDirY : 0;
  const stickJustX = stickDirX !== 0 && stickDirX !== this.prevStickDirX ? stickDirX : 0;
  this.prevStickDirX = stickDirX;
  this.prevStickDirY = stickDirY;

  const upHeld = pressed(12) || stickDirY < 0;
  const downHeld = pressed(13) || stickDirY > 0;
  const leftHeld = pressed(14) || stickDirX < 0;
  const rightHeld = pressed(15) || stickDirX > 0;

  // Immediate first jump on press, then strict 350 ms repeat delay while held!
  const immediateY = justPressed(12) ? -1 : justPressed(13) ? 1 : stickJustY;
  const immediateX = justPressed(14) ? -1 : justPressed(15) ? 1 : stickJustX;
  const repeatY = this.gpNavCooldown <= 0 ? (upHeld ? -1 : downHeld ? 1 : 0) : 0;
  const repeatX = this.gpNavCooldown <= 0 ? (leftHeld ? -1 : rightHeld ? 1 : 0) : 0;
  const navY = immediateY !== 0 ? immediateY : repeatY;
  const navX = immediateX !== 0 ? immediateX : repeatX;
  if (navY !== 0 || navX !== 0) {
    this.gpNavCooldown = inputProfile.menu_repeat_delay_ms / 1000;
  } else if (!upHeld && !downHeld && !leftHeld && !rightHeld) {
    this.gpNavCooldown = 0;
  }

  if (this.hud.isFichaOpen()) {
    if (justPressed(1)) this.hud.cierraFicha();
    else if (justPressed(14)) this.hud.mueveFichaMaterial(-1);
    else if (justPressed(15)) this.hud.mueveFichaMaterial(1);
    else if (justPressed(12)) this.hud.mueveFichaZona(-1);
    else if (justPressed(13)) this.hud.mueveFichaZona(1);
    else if (justPressed(0)) this.hud.confirmFicha();
    this.prevGamepadButtons = pad.buttons.map((b) => b.pressed);
    return { gx, gz };
  }

  if (this.hud.isAcquisitionPopupOpen()) {
    if (justPressed(0)) this.hud.confirmaAviso();
    else if (justPressed(1)) this.hud.dismissAcquisitionPopup();
    else if (justPressed(3)) this.hud.equipaDesdeAviso();
    else if (justPressed(14) || justPressed(15)) this.hud.mueveAviso();
  } else if (this.screen === 'title') {
    if (navY !== 0) {
      this.audio.uiSfx('move');
      this.hud.navigateTitle(navY);
    }
    if (justPressed(0)) this.hud.confirmTitle(); // Locked Cross
  } else if (this.screen === 'menu') {
    // Allow direct gamepad button capture when remapping in the Controller Diagram
    if (this.hud.isControlsDiagramActive()) {
      for (let bi = 0; bi < pad.buttons.length; bi++) {
        if (justPressed(bi)) {
          const btnId = inputProfile.getButtonIdFromGamepadIndex(bi);
          if (btnId && this.hud.handleControlsGamepadButton(btnId)) {
            this.prevGamepadButtons = pad.buttons.map((b) => b.pressed);
            return { gx, gz };
          }
        }
      }
    }

    if (this.hud.isMapTabActive() && (Math.abs(gx) > 0.25 || Math.abs(gz) > 0.25)) {
      // Free analog cursor movement on the 2.5D tilted map plane
      this.hud.moveMapCursorAnalog(gx, gz, dt);
    } else {
      if (navY !== 0) this.hud.navigateMenu(navY);
      if (navX !== 0) this.hud.adjustMenuHorizontal(navX);
    }

    const mapBtnIdx = inputProfile.getGamepadIndexForAction('open_map');
    const menuBtnIdx = inputProfile.getGamepadIndexForAction('open_menu');
    const mapBtnPressed = !this.menuOpenedFromTitle && (justPressed(mapBtnIdx) || (mapBtnIdx === 17 && (justPressed(8) || justPressed(16))));
    const menuBtnPressed = justPressed(menuBtnIdx);
    if (mapBtnPressed) {
      if (this.hud.isMapTabActive()) this.closeMenu();
      else {
        this.audio.uiSfx('move');
        this.hud.setMenuTab('map');
      }
    } else if (menuBtnPressed) {
      this.closeMenu();
    } else if (justPressed(1)) {
      // Locked Circle: exit sub-mode first, else close menu
      if (!this.hud.handleMenuCancel()) {
        this.closeMenu();
      }
    } else {
      if (!this.menuOpenedFromTitle) {
        if (justPressed(4)) { this.audio.uiSfx('move'); this.hud.cycleMenuTab(-1); } // L1
        if (justPressed(5)) { this.audio.uiSfx('move'); this.hud.cycleMenuTab(1); } // R1
        if (justPressed(11) && (this.hud.activeMenuTab === 'equipment' || this.hud.activeMenuTab === 'skills')) {
          this.eligeEquipo((this.progress.equipoActivo + 1) % Math.max(1, this.progress.equipos.length)); // R3
        }
      }
      if (justPressed(6)) this.hud.cycleMenuSubCat(-1); // L2
      if (justPressed(7)) this.hud.cycleMenuSubCat(1); // R2
      if (justPressed(0)) this.hud.confirmMenuPrimary(); // Locked Cross
      if (justPressed(2)) this.hud.triggerMenuSort(); // Square
      if (justPressed(3)) this.hud.triggerMenuTriangle(); // Triangle
    }
  } else if (this.screen === 'shop') {
    if (justPressed(4) || justPressed(5)) {
      this.audio.uiSfx('move');
      this.hud.cycleShopTab(justPressed(4) ? -1 : 1);
    } else if (navX !== 0) {
      const d = navX < 0 ? -1 : 1;
      if (!this.hud.cambiaCantidadShop(d)) {
        this.audio.uiSfx('move');
        this.hud.cycleShopTab(d);
      }
    }
    if (navY !== 0) this.hud.navigateShop(navY);
    if (justPressed(0)) this.hud.confirmShopPrimary(); // Locked Cross
    if (justPressed(2)) this.hud.triggerShopSort(); // Square
    if (justPressed(3)) this.hud.triggerShopTriangle(); // Triangle
    if (justPressed(1) || justPressed(9)) this.closeShop(); // Locked Circle / Options
  } else if (this.screen === 'dialogue') {
    if (navY !== 0) this.hud.navigateDialogue(navY);
    if (justPressed(0)) this.hud.handleDialogueAccept(); // Locked Cross
    if (justPressed(2)) this.hud.toggleDialogueHistory(); // Square
    if (justPressed(3)) this.hud.toggleDialogueAuto(); // Triangle
    if (justPressed(1)) {
      // Locked Circle
      if (this.hud.isDialogueHistoryOpen()) {
        this.hud.closeDialogueHistory();
      } else {
        this.closeDialogue(true);
      }
    }
  } else if (this.screen === 'ending' || this.screen === 'gameover') {
    if (justPressed(0)) { if (this.caidaMuerte > 0) this.derrotaPedida = true; else this.hud.confirmEndingAction(); } // Locked Cross
    else if (this.screen === 'gameover' && (navX !== 0 || navY !== 0)) this.hud.mueveCaida();
    else if (this.screen === 'ending') {
      if (justPressed(1)) this.hud.cb.onReturnToTitleFromEnding?.(); // Circle -> Menu Principal
      else if (navX < 0) this.hud.prevEndingSlide();
      else if (navX > 0) this.hud.advanceEndingSlide();
      else if (justPressed(3) && this.hud.endingCurrentId) this.hud.cb.onReplayEndingVoice(this.hud.endingCurrentId);
      else if (justPressed(2) && this.hud.endingCurrentId) {
        this.hud.endingSlideIdx = 0;
        this.hud.endingSlideTimer = 0;
        this.hud.cb.onReplayEndingVoice(this.hud.endingCurrentId);
        this.hud.renderEndingSlide();
      }
    }
  } else if (this.screen === 'playing' && escenaPuertaActiva()) {
    // la escena de la puerta tambien se salta con el mando, y mientras dura no se ataca
    if (justPressed(0) || justPressed(1) || justPressed(2) || justPressed(9)) saltaEscenaPuerta(this);
  } else if (this.screen === 'playing' && estadoFundido() === 'salir') {
    this.prevGamepadButtons = pad.buttons.map((b) => b.pressed);
    return { gx: 0, gz: 0 };
  } else if (this.screen === 'playing') {
    // con mas de un equipo la cruceta cambia de equipo; con uno solo, sigue moviendo a Sela
    if (this.progress.equipos.length > 1) {
      if (justPressed(14)) this.cambiaDeEquipo(-1);
      if (justPressed(15)) this.cambiaDeEquipo(1);
    } else if (gx === 0 && gz === 0) {
      if (pressed(12)) gz = -1;
      if (pressed(13)) gz = 1;
      if (pressed(14)) gx = -1;
      if (pressed(15)) gx = 1;
    }

    const skillsIdx = inputProfile.getGamepadIndexForAction('skills_modifier');
    const itemsIdx = inputProfile.getGamepadIndexForAction('items_modifier');
    const attackIdx = inputProfile.getGamepadIndexForAction('attack');
    const dodgeIdx = inputProfile.getGamepadIndexForAction('dodge');
    const interactIdx = inputProfile.getGamepadIndexForAction('interact');
    const chargedIdx = inputProfile.getGamepadIndexForAction('charged_attack');
    const artIdx = inputProfile.getGamepadIndexForAction('weapon_art');
    const blockIdx = inputProfile.getGamepadIndexForAction('block_parry');
    const mapIdx = inputProfile.getGamepadIndexForAction('open_map');
    const menuIdx = inputProfile.getGamepadIndexForAction('open_menu');

    const skillsHeld = pressed(skillsIdx);
    const itemsHeld = pressed(itemsIdx);

    if (itemsHeld) {
      this.gamepadModifier = 'items';
      if (justPressed(1)) this.useQuickItemSlot(0);
      if (justPressed(3)) this.useQuickItemSlot(1);
      if (justPressed(2)) this.useQuickItemSlot(2);
      if (justPressed(0)) this.useQuickItemSlot(3);
    } else if (skillsHeld) {
      this.gamepadModifier = 'skills';
      if (justPressed(1)) this.castSpellSlot(0);
      if (justPressed(3)) this.castSpellSlot(1);
      if (justPressed(2)) this.castSpellSlot(2);
      if (justPressed(0)) this.castSpellSlot(3);
    } else {
      if (justPressed(interactIdx)) {
        if (this.nearestInteractAction) this.triggerInteract();
        else this.performMeleeCombo();
      }
      if (justPressed(attackIdx)) this.performMeleeCombo();
      if (justPressed(chargedIdx)) this.performChargedAttack();
      if (justPressed(dodgeIdx)) this.performDodge();
    }

    const modConflict = (idx: number): boolean =>
      ((skillsHeld || itemsHeld) && idx >= 0 && idx <= 3) ||
      (skillsHeld && idx === skillsIdx) ||
      (itemsHeld && idx === itemsIdx);

    if (!modConflict(artIdx) && justPressed(artIdx)) this.arteLegendario();
    if (!modConflict(blockIdx) && justPressed(blockIdx)) {
      this.triggerBlockParry();
    }
    const mapTriggered = !modConflict(mapIdx) && (justPressed(mapIdx) || (mapIdx === 17 && (justPressed(8) || justPressed(16))));
    if (mapTriggered) {
      this.audio.uiSfx('confirm', 1.0, 'menu_abrir');
      this.openMenu('map');
    } else if (!modConflict(menuIdx) && justPressed(menuIdx)) {
      this.audio.uiSfx('confirm', 1.0, 'menu_abrir');
      this.openMenu();
    }
  }

  this.prevGamepadButtons = pad.buttons.map((b) => b.pressed);
  return { gx, gz };
}
