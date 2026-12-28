export type PsGlyphType =
  | 'cross'
  | 'circle'
  | 'square'
  | 'triangle'
  | 'l1'
  | 'r1'
  | 'l2'
  | 'r2'
  | 'l3'
  | 'r3'
  | 'dpad'
  | 'touchpad'
  | 'options';

export type UiIconType =
  | 'eye'
  | 'seal'
  | 'sword'
  | 'dagger'
  | 'belt'
  | 'amulet'
  | 'ring'
  | 'potion'
  | 'heart'
  | 'shield'
  | 'resonance'
  | 'speed'
  | 'coins';

export function psGlyph(type: PsGlyphType, extraClass = ''): string {
  const cls = `ps-glyph ps-glyph-${type}${extraClass ? ` ${extraClass}` : ''}`;
  switch (type) {
    case 'cross':
      return `<span class="${cls}" aria-label="Equis"><svg viewBox="0 0 24 24" width="1em" height="1em"><circle cx="12" cy="12" r="10.5" fill="#181c24" stroke="#8fb8e8" stroke-width="1.5"/><path d="M7.8 7.8L16.2 16.2M16.2 7.8L7.8 16.2" stroke="#7ec4ff" stroke-width="2.2" stroke-linecap="round"/></svg></span>`;
    case 'circle':
      return `<span class="${cls}" aria-label="Círculo"><svg viewBox="0 0 24 24" width="1em" height="1em"><circle cx="12" cy="12" r="10.5" fill="#181c24" stroke="#e28c8c" stroke-width="1.5"/><circle cx="12" cy="12" r="4.8" fill="none" stroke="#ff7c7c" stroke-width="2.1"/></svg></span>`;
    case 'square':
      return `<span class="${cls}" aria-label="Cuadro"><svg viewBox="0 0 24 24" width="1em" height="1em"><circle cx="12" cy="12" r="10.5" fill="#181c24" stroke="#d99cd9" stroke-width="1.5"/><rect x="7.6" y="7.6" width="8.8" height="8.8" rx="1" fill="none" stroke="#eb99eb" stroke-width="2"/></svg></span>`;
    case 'triangle':
      return `<span class="${cls}" aria-label="Triángulo"><svg viewBox="0 0 24 24" width="1em" height="1em"><circle cx="12" cy="12" r="10.5" fill="#181c24" stroke="#7fd8b8" stroke-width="1.5"/><polygon points="12,6.8 17.2,16.1 6.8,16.1" fill="none" stroke="#6ee6b8" stroke-width="2" stroke-linejoin="round"/></svg></span>`;
    case 'l1':
      return `<span class="ps-shoulder ${extraClass}" aria-label="L1">L1</span>`;
    case 'r1':
      return `<span class="ps-shoulder ${extraClass}" aria-label="R1">R1</span>`;
    case 'l2':
      return `<span class="ps-shoulder ${extraClass}" aria-label="L2">L2</span>`;
    case 'r2':
      return `<span class="ps-shoulder ${extraClass}" aria-label="R2">R2</span>`;
    case 'l3':
      return `<span class="ps-shoulder ${extraClass}" aria-label="L3">L3</span>`;
    case 'r3':
      return `<span class="ps-shoulder ${extraClass}" aria-label="R3">R3</span>`;
    case 'touchpad':
      return `<span class="ps-shoulder ps-touchpad ${extraClass}" aria-label="Panel táctil">PAD</span>`;
    case 'options':
      return `<span class="ps-shoulder ps-options ${extraClass}" aria-label="Options">OPT</span>`;
    case 'dpad':
      return `<span class="${cls}" aria-label="Cruceta"><svg viewBox="0 0 24 24" width="1.1em" height="1.1em"><path d="M9.5 3.5h5v6h6v5h-6v6h-5v-6h-6v-5h6z" fill="#1a1e26" stroke="#c8b48c" stroke-width="1.5" stroke-linejoin="round"/></svg></span>`;
  }
}

export function uiIcon(type: UiIconType, size = '1em'): string {
  switch (type) {
    case 'eye':
      return `<svg class="ui-svg" viewBox="0 0 48 48" width="${size}" height="${size}"><path d="M24 3L27 11L24 14L21 11Z" fill="#a8e8f8"/><path d="M24 45L27 37L24 34L21 37Z" fill="#a8e8f8"/><path d="M5 24C11 14 37 14 43 24C37 34 11 34 5 24Z" fill="none" stroke="#B59353" stroke-width="2.2"/><circle cx="24" cy="24" r="7.5" fill="rgba(114,224,238,0.16)" stroke="#B59353" stroke-width="1.8"/><polygon points="24,17.5 27.5,24 24,30.5 20.5,24" fill="#b4f0ff"/></svg>`;
    case 'seal':
      return `<svg class="ui-svg" viewBox="0 0 80 80" width="${size}" height="${size}"><circle cx="40" cy="40" r="30" fill="none" stroke="#B59353" stroke-width="1.5" stroke-dasharray="3 3"/><circle cx="40" cy="40" r="22" fill="none" stroke="#B59353" stroke-width="1.4"/><path d="M40 6L43 16L40 20L37 16Z M40 74L43 64L40 60L37 64Z M6 40L16 37L20 40L16 43Z M74 40L64 37L60 40L64 43Z" fill="#B59353"/><path d="M20 40C27 30 53 30 60 40C53 50 27 50 20 40Z" fill="none" stroke="#B59353" stroke-width="1.8"/><polygon points="40,33 44,40 40,47 36,40" fill="#B59353"/></svg>`;
    case 'sword':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M19.5 4.5L13 11M19.5 4.5L18 9.5L11 16.5L7.5 13L14.5 6L19.5 4.5Z" fill="currentColor" opacity="0.9"/><path d="M6 12L12 18M7.5 16.5L4.5 19.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
    case 'dagger':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M18.5 5.5L12 14L10 12L18.5 5.5Z" fill="currentColor"/><path d="M8.5 11.5L12.5 15.5M9.5 14.5L5.5 18.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
    case 'belt':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}"><rect x="3" y="9" width="18" height="6" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="9.5" y="8" width="5" height="8" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;
    case 'amulet':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M7 5C7 9.5 9.5 12 12 12C14.5 12 17 9.5 17 5" fill="none" stroke="currentColor" stroke-width="1.7"/><polygon points="12,12 16,16 12,20 8,16" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;
    case 'ring':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}"><circle cx="12" cy="14" r="6" fill="none" stroke="currentColor" stroke-width="1.9"/><polygon points="12,4.5 15,7.5 12,10 9,7.5" fill="currentColor"/></svg>`;
    case 'potion':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M9.5 4h5v3.5l4 5.5a5 5 0 0 1-4 8h-5a5 5 0 0 1-4-8l4-5.5V4z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 14h7" stroke="currentColor" stroke-width="1.6"/></svg>`;
    case 'heart':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M12 20s-7-4.5-7-9.5A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7 3.1C19 15.5 12 20 12 20z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;
    case 'shield':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M12 3L19 6v5.5c0 4.6-3 7.8-7 9.5-4-1.7-7-4.9-7-9.5V6l7-3z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;
    case 'resonance':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}"><polygon points="12,3 17.5,12 12,21 6.5,12" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>`;
    case 'speed':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M4 14h9l-2 5 9-9h-7l2-5-11 9z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
    case 'coins':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}"><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>`;
  }
}

export type StatusIconType =
  | 'haste'
  | 'frost_discount'
  | 'burn'
  | 'chill'
  | 'frozen'
  | 'marked'
  | 'stagger'
  | 'storm'
  | 'brine'
  | 'petrify'
  | 'silence'
  | 'bleed';

export function statusIcon(type: StatusIconType, size = '18px'): string {
  switch (type) {
    case 'haste':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none"><path d="M13.5 3L5.5 13h6l-1 8 8-10h-6l1-8z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
    case 'frost_discount':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none"><polygon points="12,2.5 18.5,12 12,21.5 5.5,12" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.22"/><polygon points="12,7 15,12 12,17 9,12" fill="currentColor"/></svg>`;
    case 'burn':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none"><path d="M12.3 2.8c.5 3.1-1.9 4.7-2.6 6.8-.5 1.4.2 2.9 1.5 3.4-.4-1.2.2-2.4 1.3-3.1.2 1.8 2.2 2.9 2.2 5.1 0 2.5-1.9 4.6-4.5 4.9 3.9.9 8.1-1.9 8.1-6.4 0-3.6-2.5-6.6-6-10.7z" fill="currentColor"/><path d="M10.2 19.9c-2.8-.6-4.7-3-4.7-5.8 0-2.5 1.5-4.7 3.4-6.3-.3 1.7.3 3.2 1.3 4.2-.8 1.5-.9 3.6.7 4.7-.9.7-1.1 2-.7 3.2z" fill="currentColor" opacity="0.85"/></svg>`;
    case 'chill':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M9.5 5.5L12 8l2.5-2.5M9.5 18.5L12 16l2.5 2.5M5.5 10.5L8.2 10 7.2 7.2M18.5 13.5L15.8 14l1 2.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case 'frozen':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none"><polygon points="12,2.5 19.5,7 19.5,17 12,21.5 4.5,17 4.5,7" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 2.5v19M4.5 7l15 10M19.5 7l-15 10" stroke="currentColor" stroke-width="1.2" opacity="0.75"/></svg>`;
    case 'marked':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none"><path d="M2.8 12C5.6 7.5 18.4 7.5 21.2 12C18.4 16.5 5.6 16.5 2.8 12Z" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 3v3M12 18v3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`;
    case 'stagger':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none"><polygon points="12,2.5 14.6,8.2 21,7.5 16.4,12 20,17.5 13.8,15.8 12,21.5 10.2,15.8 4,17.5 7.6,12 3,7.5 9.4,8.2" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
    case 'storm':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none"><path d="M3 9h12.5a2.5 2.5 0 1 0-2.5-2.5M3 13.5h15a2.5 2.5 0 1 1-2.5 2.5M5 18h7.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><polygon points="19,4 20.5,6.5 19,9 17.5,6.5" fill="currentColor"/></svg>`;
    case 'brine':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none"><path d="M12 2.8C12 2.8 5.6 9.8 5.6 14.6a6.4 6.4 0 0 0 12.8 0C18.4 9.8 12 2.8 12 2.8Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.16"/><path d="M8.2 15.2c.7 1.7 2.1 2.7 3.8 2.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="9.4" cy="12.6" r="0.9" fill="currentColor"/><circle cx="14.6" cy="11.6" r="0.8" fill="currentColor"/><circle cx="12.3" cy="8.9" r="0.7" fill="currentColor"/></svg>`;
    case 'petrify':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none"><path d="M12 2.6 19.2 6.2 20.4 13.4 15.2 20 8.8 21 4 16.8 3.6 9.2Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 2.6 10.6 9.4 12.9 13.2 9.8 18.2M10.6 9.4 4.2 9.4M12.9 13.2 19.5 12.4M9.8 18.2 15.2 20" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case 'silence':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none"><path d="M4 9.4h3.2L11 6v12l-3.8-3.4H4Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M14.6 9.1a4.2 4.2 0 0 1 0 5.8M17.2 6.8a7.6 7.6 0 0 1 0 10.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M4.2 4.2 19.8 19.8" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>`;
    case 'bleed':
      return `<svg class="ui-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none"><path d="M7.2 13.4c0-3 4.6-8.6 4.6-8.6s4.6 5.6 4.6 8.6a4.6 4.6 0 0 1-9.2 0Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M16.8 3.6 5.2 20.4M17.2 16.2c0-1.3 1.8-3.4 1.8-3.4s1.8 2.1 1.8 3.4a1.8 1.8 0 0 1-3.6 0Z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M10.1 14.1c.5 1.2 1.4 1.8 2.5 1.9" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`;
  }
}

export function envPhaseIcon(isNight: boolean, size = '13px'): string {
  if (isNight) {
    // Crescent moon + tiny star
    return `<svg class="ui-svg hud-env-icon hud-env-moon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" aria-hidden="true"><path d="M19.2 14.8A7.6 7.6 0 0 1 9.2 4.8a7.8 7.8 0 1 0 10 10z" fill="#cfc4ff" stroke="#efe9ff" stroke-width="1.4" stroke-linejoin="round"/><circle cx="17.5" cy="6.5" r="1.2" fill="#efe9ff"/></svg>`;
  }
  // Radiant sun
  return `<svg class="ui-svg hud-env-icon hud-env-sun" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="4.6" fill="#f7cf6a" stroke="#fff0b8" stroke-width="1.4"/><path d="M12 2.4v2.6M12 19v2.6M2.4 12H5M19 12h2.6M5.2 5.2l1.9 1.9M16.9 16.9l1.9 1.9M18.8 5.2l-1.9 1.9M7.1 16.9l-1.9 1.9" stroke="#f7cf6a" stroke-width="1.7" stroke-linecap="round"/></svg>`;
}

export function envWeatherIcon(weather: 'despejado' | 'ceniza' | 'lluvia' | 'tormenta', size = '13px'): string {
  switch (weather) {
    case 'lluvia':
      // Cloud with raindrops
      return `<svg class="ui-svg hud-env-icon hud-env-rain" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" aria-hidden="true"><path d="M7 15h10.2a3.6 3.6 0 0 0 .4-7.18A5.2 5.2 0 0 0 7.6 6.4 3.9 3.9 0 0 0 7 15z" fill="#9bc7ec" fill-opacity="0.28" stroke="#b9deff" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.5 18l-1 3M12.5 18l-1 3M16.5 18l-1 3" stroke="#78c8ff" stroke-width="1.8" stroke-linecap="round"/></svg>`;
    case 'ceniza':
      // Fog / ash mist waves
      return `<svg class="ui-svg hud-env-icon hud-env-fog" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" aria-hidden="true"><path d="M4 8.5c2.2-1.4 4.8-1.4 7 0s4.8 1.4 7 0" stroke="#c8ced6" stroke-width="1.8" stroke-linecap="round"/><path d="M3 13c2.5-1.4 5.5-1.4 8 0s5.5 1.4 8 0" stroke="#aeb7c2" stroke-width="1.8" stroke-linecap="round"/><path d="M5.5 17.5c2-1.2 4.5-1.2 6.5 0s4.5 1.2 6.5 0" stroke="#96a0ac" stroke-width="1.7" stroke-linecap="round"/></svg>`;
    case 'tormenta':
      // Storm cloud with quartz bolt
      return `<svg class="ui-svg hud-env-icon hud-env-storm" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" aria-hidden="true"><path d="M6.8 14.5h10.4a3.5 3.5 0 0 0 .4-6.98A5.1 5.1 0 0 0 7.5 6.2a3.8 3.8 0 0 0-.7 8.3z" fill="#64cde6" fill-opacity="0.28" stroke="#9beeff" stroke-width="1.6" stroke-linejoin="round"/><path d="M13 13.5l-2.6 4.2h2.3l-1.5 3.8 4.4-5.2h-2.3l1.4-2.8z" fill="#8df4ff"/></svg>`;
    case 'despejado':
    default:
      // Soft clouds
      return `<svg class="ui-svg hud-env-icon hud-env-clouds" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" aria-hidden="true"><path d="M6.8 16.5h10.4a3.7 3.7 0 0 0 .4-7.38A5.2 5.2 0 0 0 7.6 7.8a4 4 0 0 0-.8 8.7z" fill="#d8e3ee" fill-opacity="0.22" stroke="#dce6f0" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  }
}

/** Rombo con el dibujo de un elemento, para las debilidades: se reconoce sin leer */
const ELEMENTO: Record<string, [string, string, boolean]> = {
  Fuego: ['#ff8a3c', 'M18 4c2 6 9 9 9 17a9 9 0 0 1-18 0c0-4 2-6 4-8 0 3 1 4 3 5 1-5-1-9 2-14Z', true],
  Escarcha: ['#66d4ff', 'M18 5v26M6.7 11.500l22.6 13M29.3 11.500l-22.6 13M14 7l4 4 4-4M14 29l4-4 4 4', false],
  Tormenta: ['#8fb4ff', 'M20.5 5 10 20h6.400L13 31 26 15.600h-6.800L23 5Z', true],
  Sombra: ['#b07cff', 'M23 6a13 13 0 1 0 7 19A11 11 0 0 1 23 6Z', true],
  Cuarzo: ['#4fe0c0', 'M18 4l8 10-8 18-8-18ZM10 14h16M18 4v28', false],
  Alba: ['#ffd873', 'M18 12a6 6 0 1 0 .01 0ZM18 3v4M18 29v4M3 18h4M29 18h4M7.5 7.500l3 3M25.5 25.500l3 3M28.5 7.500l-3 3M10.5 25.500l-3 3', false],
};
export function romboElemento(nombre: string): string {
  const [c, d, macizo] = ELEMENTO[nombre] ?? ELEMENTO.Cuarzo;
  return `<svg class="rombo-elemento" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 .8 35.2 18 18 35.2 .8 18Z" fill="color-mix(in srgb,${c} 32%,#0b0f18)" stroke="#d3a565" stroke-width="1.5"/><path transform="translate(18 18) scale(.58) translate(-18 -18)" d="${d}" ${macizo ? 'fill="#fbf7ee"' : 'fill="none" stroke="#fbf7ee" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"'}/></svg>`;
}
