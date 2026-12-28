import { playerEconomy } from '../systems/economy';
import { precio } from './objetos';

/**
 * Reusable CoinDisplay UI component.
 * Mounts into a bottom-bar container (Pause Menu, Shop, etc.), subscribes to
 * `playerEconomy`'s `coins_changed` signal, and stays synced automatically.
 */
export class CoinDisplay {
  private readonly host: HTMLElement;
  private readonly rootEl: HTMLElement;
  private pulseTimer: number | null = null;
  private ultimo = 0;
  private readonly onCoinsChanged: (newBalance: number) => void;

  constructor(host: HTMLElement) {
    this.host = host;
    this.host.innerHTML = '';

    this.rootEl = document.createElement('div');
    this.rootEl.className = 'coin-display';
    this.rootEl.setAttribute('role', 'status');
    this.host.appendChild(this.rootEl);

    this.onCoinsChanged = (newBalance: number) => {
      this.updateDisplay(newBalance, true);
    };

    playerEconomy.on('coins_changed', this.onCoinsChanged);
    this.updateDisplay(playerEconomy.coins, false);
  }

  updateDisplay(amount: number, animate = false): void {
    this.ultimo = amount;
    this.rootEl.innerHTML = precio(amount, { grande: true });
    if (animate) {
      this.rootEl.classList.remove('coin-pulse');
      // Force reflow so rapid coin changes replay the pulse cleanly
      void this.rootEl.offsetWidth;
      this.rootEl.classList.add('coin-pulse');
      if (this.pulseTimer !== null) {
        window.clearTimeout(this.pulseTimer);
      }
      this.pulseTimer = window.setTimeout(() => {
        this.rootEl.classList.remove('coin-pulse');
        this.pulseTimer = null;
      }, 360);
    }
  }

  refresh(): void { this.updateDisplay(this.ultimo, false); }

  dispose(): void {
    playerEconomy.off('coins_changed', this.onCoinsChanged);
    if (this.pulseTimer !== null) {
      window.clearTimeout(this.pulseTimer);
      this.pulseTimer = null;
    }
  }
}
