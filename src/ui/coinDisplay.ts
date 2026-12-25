import { playerEconomy } from '../systems/economy';

/**
 * Bronze & ecclesiastical wax coin icon SVG for Juramento de Cuarzo.
 */
export function bronzeWaxCoinIcon(size = '20px'): string {
  return `<svg class="coin-display-svg" viewBox="0 0 28 28" width="${size}" height="${size}" aria-hidden="true">
    <defs>
      <radialGradient id="coinBronzeGrad" cx="38%" cy="32%" r="68%">
        <stop offset="0%" stop-color="#f7df9c"/>
        <stop offset="52%" stop-color="#c89448"/>
        <stop offset="100%" stop-color="#7c5222"/>
      </radialGradient>
    </defs>
    <circle cx="14" cy="14" r="11.5" fill="url(#coinBronzeGrad)" stroke="#f2cf7e" stroke-width="1.4"/>
    <circle cx="14" cy="14" r="8.4" fill="none" stroke="#5b3915" stroke-width="1.2" stroke-dasharray="2.2 1.6"/>
    <polygon points="14,7.4 17.8,14 14,20.6 10.2,14" fill="#9a2e2e" stroke="#f5d98e" stroke-width="1"/>
    <circle cx="14" cy="14" r="1.5" fill="#fff0c2"/>
  </svg>`;
}

/**
 * Reusable CoinDisplay UI component.
 * Mounts into a bottom-bar container (Pause Menu, Shop, etc.), subscribes to
 * `playerEconomy`'s `coins_changed` signal, and stays synced automatically.
 */
export class CoinDisplay {
  private readonly host: HTMLElement;
  private readonly amountEl: HTMLElement;
  private readonly rootEl: HTMLElement;
  private pulseTimer: number | null = null;
  private readonly onCoinsChanged: (newBalance: number) => void;

  constructor(host: HTMLElement, label = 'Monedas') {
    this.host = host;
    this.host.innerHTML = '';

    this.rootEl = document.createElement('div');
    this.rootEl.className = 'coin-display';
    this.rootEl.setAttribute('role', 'status');
    this.rootEl.setAttribute('aria-label', label);
    this.rootEl.innerHTML = `
      <span class="coin-display-icon">${bronzeWaxCoinIcon('22px')}</span>
      <span class="coin-display-label">${label}</span>
      <span class="coin-display-amount">0</span>
    `;

    this.amountEl = this.rootEl.querySelector('.coin-display-amount') as HTMLElement;
    this.host.appendChild(this.rootEl);

    this.onCoinsChanged = (newBalance: number) => {
      this.updateDisplay(newBalance, true);
    };

    playerEconomy.on('coins_changed', this.onCoinsChanged);
    this.updateDisplay(playerEconomy.coins, false);
  }

  updateDisplay(amount: number, animate = false): void {
    const safeAmount = Math.max(0, Math.floor(amount));
    this.amountEl.textContent = String(safeAmount);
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

  dispose(): void {
    playerEconomy.off('coins_changed', this.onCoinsChanged);
    if (this.pulseTimer !== null) {
      window.clearTimeout(this.pulseTimer);
      this.pulseTimer = null;
    }
  }
}
