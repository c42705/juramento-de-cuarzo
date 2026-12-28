import { rutaAsset } from '../../systems/rutas';
import { dibujaFlotante, muestraAnuncio } from './logos';
import { ITEMS } from '../../data/items';
import { huecosDe } from '../../data/hechizosArma';
import { getTrackedQuests } from '../../data/quests';
import { SPELLS } from '../../data/spells';
import { statusDisplayName } from '../../systems/combat';
import type { PersistentProgress, SpellId, StatusInstance, StatusType } from '../../types';
import type { Cara } from '../aro';
import { romboElemento, envPhaseIcon, envWeatherIcon, psGlyph, statusIcon, type StatusIconType } from '../glyphs';
import { imagenEstado } from '../iconosEstado';
import { colorRareza, rotuloRecoger } from '../objetos';
import { inputProfile } from '../../systems/inputProfile';
import type { EnvHudInfo, BossHudInfo } from './comun';
import type { GameHUD } from '../hud';

/** Barras, combo, hechizos y numeros durante el combate */

export function pulsePlayerStatus(this: GameHUD, type: StatusType): void {
  const el = this.statusesEl.querySelector<HTMLElement>(`[data-status-type="${type}"]`);
  if (!el) return;
  el.classList.remove('tick-pulse');
  void el.offsetWidth;
  el.classList.add('tick-pulse');
}

export function pulseBossStatus(this: GameHUD, type: StatusType): void {
  const el = this.bossStatusesEl.querySelector<HTMLElement>(`[data-status-type="${type}"]`);
  if (!el) return;
  el.classList.remove('tick-pulse');
  void el.offsetWidth;
  el.classList.add('tick-pulse');
}

export function flashBattleCommand(this: GameHUD,
  cmd:
    | 'attack'
    | 'charged'
    | 'dodge'
    | 'block'
    | 'spell0'
    | 'spell1'
    | 'spell2'
    | 'spell3'
    | 'item0'
    | 'item1'
    | 'item2'
    | 'item3'
): void {
  if (cmd.startsWith('spell') || cmd.startsWith('item')) this.aro.usa(Number(cmd.slice(-1)));
}

export function getSpellCardTheme(this: GameHUD, sid: SpellId): {
  frame: string;
  accent: string;
  glow: string;
  costCol: string;
  icon: string;
} {
  const icon = rutaAsset(`assets/ui/atb/icon_${sid}.png`);
  switch (sid) {
    case 'frost_ring':
    case 'ice_wall':
    case 'whirl':
      return {
        frame: 'assets/ui/atb/card_frame_frost.png',
        accent: '#9ee4ff',
        glow: 'rgba(138, 224, 255, 0.48)',
        costCol: '#D0E8F5',
        icon,
      };
    case 'night_veil':
    case 'abyssal_eclipse':
      return {
        frame: 'assets/ui/atb/card_frame_frost.png',
        accent: '#b894ff',
        glow: 'rgba(176, 130, 255, 0.45)',
        costCol: '#dfd2ff',
        icon,
      };
    case 'mend':
      return {
        frame: 'assets/ui/atb/card_frame_heal.png',
        accent: '#72e8a0',
        glow: 'rgba(104, 230, 152, 0.46)',
        costCol: '#baf7d0',
        icon,
      };
    case 'ember':
    case 'inferno_wave':
    case 'storm_lash':
    case 'shock_burst':
    case 'guard_break':
    case 'crystal_judgment':
    default:
      return {
        frame: 'assets/ui/atb/card_frame_amber.png',
        accent: '#f5b35c',
        glow: 'rgba(245, 170, 76, 0.48)',
        costCol: '#ffe2ad',
        icon,
      };
  }
}

let ultimoDestello = -1e9;

/** Pantalla en blanco un instante. Como mucho una cada segundo y medio, para no parpadear en grupos. */
export function destelloBlanco(this: GameHUD): void {
  const el = document.getElementById('destello'), ahora = performance.now();
  if (!el || ahora - ultimoDestello < 1500) return;
  ultimoDestello = ahora;
  el.classList.remove('activo');
  void el.offsetWidth;
  el.classList.add('activo');
}

/** Sitio que ocupa en pantalla cada numero vivo, para apilar el siguiente encima */
const numerosVivos: { x: number; y: number; w: number; h: number }[] = [];
const MAX_PILA = 7;

/** Sube el numero hasta el primer hueco libre: los golpes seguidos se apilan hacia arriba y no se tapan */
function apila(x: number, y: number, w: number, h: number): { x: number; y: number; w: number; h: number } {
  let alto = y;
  for (let i = 0; i < MAX_PILA; i++) {
    const choca = numerosVivos.find((n) => Math.abs(n.x - x) < (n.w + w) / 2 && Math.abs(n.y - alto) < (n.h + h) / 2 - 1);
    if (!choca) break;
    alto = choca.y - (choca.h + h) / 2;
  }
  const sitio = { x, y: alto, w, h };
  numerosVivos.push(sitio);
  return sitio;
}

export function spawnFloatingNumber(this: GameHUD,
  screenX: number,
  screenY: number,
  text: string,
  kind: 'normal' | 'crit' | 'weak' | 'player-hit' | 'parry' | 'guard-break' | 'block' | 'cura' | 'moneda' = 'normal'
): void {
  const layer = this.floatingLayerEl ?? document.getElementById('floating-damage-layer');
  if (!layer) return;
  if (layer.childElementCount > 28) {
    layer.firstElementChild?.remove();
  }
  if (kind !== 'moneda' && muestraAnuncio(text)) return;
  const el = document.createElement('div');
  el.className = kind === 'normal' ? 'dmg-float' : `dmg-float ${kind}`;
  if (kind === 'moneda') el.innerHTML = text;
  else if (!dibujaFlotante(el, text, kind)) el.textContent = text;
  const esNumero = el.classList.contains('numero');
  let x = screenX + (esNumero ? 0 : (Math.random() - 0.5) * 26);
  let y = screenY + (esNumero ? 0 : (Math.random() - 0.5) * 14);
  layer.appendChild(el);
  let sitio: (typeof numerosVivos)[number] | null = null;
  if (esNumero) {
    // bajo un anuncio, el numero empieza por debajo para no taparlo
    const anuncio = document.querySelector('#anuncio > *')?.getBoundingClientRect();
    if (anuncio && x > anuncio.left && x < anuncio.right) y = Math.max(y, anuncio.bottom + el.offsetHeight / 2);
    sitio = apila(x, y, el.offsetWidth, el.offsetHeight * 0.88);
    x = sitio.x;
    y = sitio.y;
  }
  el.style.left = `${Math.round(x)}px`;
  el.style.top = `${Math.round(y)}px`;
  window.setTimeout(() => {
    el.remove();
    if (sitio) numerosVivos.splice(numerosVivos.indexOf(sitio), 1);
  }, esNumero ? 700 : kind === 'crit' ? 1050 : 900);
}

export function updateComboHud(this: GameHUD, hits: number, timerFrac: number, bonusPct: number): void {
  if (!this.comboHudEl) return;
  const visible = hits >= 2 && timerFrac > 0;
  this.comboHudEl.classList.toggle('visible', visible);
  if (!visible) return;
  if (this.comboNumEl) this.comboNumEl.textContent = `×${hits}`;
  if (this.comboBonusEl) this.comboBonusEl.textContent = `+${Math.round(bonusPct)}% DAÑO`;
  if (this.comboBarFillEl) {
    this.comboBarFillEl.style.width = `${Math.max(0, Math.min(100, timerFrac * 100))}%`;
  }
}

export function updateShieldSkillHud(this: GameHUD,
  activeTimer: number,
  maxDuration: number,
  cooldownTimer: number,
  maxCooldown: number,
  poise: number
): void {
  const isActive = activeTimer > 0;
  const onCd = !isActive && cooldownTimer > 0;
  if (this.crystalRingsEl) {
    this.crystalRingsEl.classList.toggle('shield-active', isActive);
    this.crystalRingsEl.classList.toggle('shield-cooldown', onCd);
  }
  if (this.crystalShieldRingEl) {
    const shieldFrac = isActive
      ? activeTimer / Math.max(0.1, maxDuration)
      : onCd
      ? (maxCooldown - cooldownTimer) / Math.max(0.1, maxCooldown)
      : 1;
    const clamped = Math.max(0, Math.min(1, shieldFrac));
    const circumInner = 235.619;
    this.crystalShieldRingEl.style.strokeDashoffset = (circumInner * (1 - clamped)).toFixed(2);
  }
  if (this.crystalPoiseRingEl) {
    const poiseFrac = Math.max(0, Math.min(1, poise / 100));
    const circumOuter = 282.743;
    this.crystalPoiseRingEl.style.strokeDashoffset = (circumOuter * (1 - poiseFrac)).toFixed(2);
  }
}

export function updateHud(this: GameHUD,
  p: PersistentProgress,
  playerStatuses: StatusInstance[],
  stormActive: boolean,
  frostDiscountRemaining: number,
  interactLabel: string | null,
  inBattle: boolean,
  activeBoss: BossHudInfo | null,
  envInfo: EnvHudInfo,
  activeModifier: 'none' | 'skills' | 'items' = 'none'
): void {
  const hpPct = Math.max(0, Math.min(100, (p.hp / Math.max(1, p.maxHp)) * 100));
  const isCritical = hpPct <= 25 && p.hp > 0;
  const isResonant =
    p.atb >= 1.0 ||
    frostDiscountRemaining > 0 ||
    playerStatuses.some((s) => s.type === 'haste' && s.remaining > 0);
  this.hpFillEl.style.width = `${hpPct}%`;
  this.hpLagEl.style.width = `${hpPct}%`;
  this.hpNumEl.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
  this.hpFrameEl.setAttribute('aria-valuenow', String(Math.ceil(p.hp)));
  this.hpFrameEl.setAttribute('aria-valuemax', String(p.maxHp));
  this.playerHudEl.classList.toggle('critical', isCritical);
  this.playerHudEl.classList.toggle('resonant', isResonant && !isCritical);

  // Compact Clock + Day/Night Icon + Weather Icon pill
  const envKey = `${envInfo.timeText}|${envInfo.isNight}|${envInfo.weather}`;
  if (envKey !== this.lastEnvKey) {
    this.lastEnvKey = envKey;
    const envTitle = `${envInfo.timeText} · ${envInfo.phaseLabel} · ${envInfo.weatherLabel}`;
    this.envPillEl.title = envTitle;
    this.envPillEl.setAttribute('aria-label', envTitle);
    this.envPillEl.innerHTML =
      `${envPhaseIcon(envInfo.isNight, '13px')}` +
      `<span class="hud-env-time">${envInfo.timeText}</span>` +
      `${envWeatherIcon(envInfo.weather, '13px')}`;
    this.envPillEl.classList.toggle('night', envInfo.isNight);
    this.envPillEl.classList.toggle('storm', envInfo.weather === 'tormenta');
    this.envPillEl.classList.toggle('rain', envInfo.weather === 'lluvia');
  }

  // Active Quest Tracker (max 1 Main in Yellow + 1 Side in Blue, action-only without titles)
  const tracked = this.enRush ? [] : getTrackedQuests(p);
  const qKey = tracked.map((q) => `${q.id}:${q.nextStep(p)}`).join('|') || 'none';
  if (qKey !== this.lastQuestKey) {
    this.lastQuestKey = qKey;
    if (tracked.length > 0) {
      this.questTrackerEl.classList.add('visible');
      this.questTrackerEl.innerHTML = tracked
        .map((q) => {
          const isSide = q.type === 'side';
          return `<div class="qt-slot${isSide ? ' side' : ''}" title="${q.title}"><span class="qt-obj">${q.nextStep(p)}</span></div>`;
        })
        .join('');
    } else {
      this.questTrackerEl.classList.remove('visible');
      this.questTrackerEl.innerHTML = '';
    }
  }

  // 1. Boss Health, Posture/Stagger & Statuses (Top-Center when a Custodian is active)
  if (activeBoss) {
    this.bossHudEl.classList.add('visible');
    this.bossHudEl.classList.toggle('staggered', activeBoss.staggered);
    this.bossHudEl.classList.toggle('recargando', activeBoss.recarga !== undefined);
    if (activeBoss.recarga !== undefined) this.bossHudEl.style.setProperty('--recarga', `#${activeBoss.recarga.toString(16).padStart(6, '0')}`);
    this.bossNameEl.textContent = activeBoss.name;
    this.bossPhaseEl.textContent = activeBoss.recarga !== undefined ? activeBoss.phaseName : this.enRush ? this.rotuloRush : '';
    if (this.bossWeakEl.title !== `Débil: ${activeBoss.weaknessLabel}`) {
      this.bossWeakEl.title = `Débil: ${activeBoss.weaknessLabel}`;
      this.bossWeakEl.setAttribute('aria-label', this.bossWeakEl.title);
      this.bossWeakEl.innerHTML = activeBoss.weaknessLabel.split(' / ').map(romboElemento).join('');
    }
    const bhpPct = Math.max(0, Math.min(100, (activeBoss.hp / Math.max(1, activeBoss.maxHp)) * 100));
    this.bossHpFillEl.style.width = `${bhpPct}%`;
    this.bossHpLagEl.style.width = `${bhpPct}%`;
    this.bossStaggerFillEl.style.width = `${Math.max(0, Math.min(100, activeBoss.staggerPct))}%`;
    this.bossTitleEl.textContent = activeBoss.custodianTitle;
    const ovPct = Math.max(0, Math.min(100, (activeBoss.overloadTimer / Math.max(1, activeBoss.maxOverloadTime)) * 100));
    this.bossOverloadFillEl.style.width = `${ovPct}%`;
    const apura = activeBoss.overloadTimer <= 15 && activeBoss.recarga === undefined;
    this.bossHudEl.classList.toggle('apura', apura);
    this.bossOverloadSecEl.textContent = apura ? String(Math.ceil(activeBoss.overloadTimer)) : '';

    const bossStatusKey = activeBoss.statuses
      .filter((s) => s.remaining > 0)
      .map((s) => `${s.type}:${Math.ceil(s.remaining)}:${s.charges ?? 0}`)
      .join('|');
    if (bossStatusKey !== this.lastBossStatusKey) {
      this.lastBossStatusKey = bossStatusKey;
      this.bossStatusesEl.innerHTML = activeBoss.statuses
        .filter((s) => s.remaining > 0)
        .map((s) => {
          const secs = Math.ceil(s.remaining);
          const charges = s.type === 'petrify' ? Math.max(1, s.charges ?? 1) : undefined;
          const label = charges
            ? `${statusDisplayName(s.type)} (${charges} ${charges === 1 ? 'carga' : 'cargas'}, ${secs}s)`
            : `${statusDisplayName(s.type)} (${secs}s)`;
          const imgSrc = imagenEstado(s.type);
          const iconMarkup = imgSrc
            ? `<img class="boss-status-icon-img estado-icon" src="${imgSrc}" alt="">`
            : `<span class="boss-status-icon-svg">${statusIcon(s.type, '16px')}</span>`;
          return (
            `<div class="boss-status-slot status-${s.type}" data-status-type="${s.type}" title="${label}" aria-label="${label}">` +
            iconMarkup +
            (imgSrc ? '' : `<img class="boss-status-frame-img" src="assets/ui/boss/status_slot.png" alt="" aria-hidden="true">`) +
            (charges ? `<span class="boss-status-charges">×${charges}</span>` : '') +
            `<span class="boss-status-timer">${secs}</span>` +
            `</div>`
          );
        })
        .join('');
    }
  } else {
    this.bossHudEl.classList.remove('visible');
    this.bossHudEl.classList.remove('staggered');
  }

  // 3. Aro de combate: arma, cargas y los cuatro iconos de habilidades u objetos
  if (--this.esperaMando < 0) {
    this.esperaMando = 40;
    this.conMando = [...(navigator.getGamepads?.() ?? [])].some(Boolean);
  }
  const objetos = activeModifier === 'items' || (activeModifier === 'none' && this.aro.bolsa);
  const rebaja = frostDiscountRemaining > 0 ? 1 : 0;
  const silenciado = playerStatuses.some((s) => s.type === 'silence' && s.remaining > 0);
  const cerrados = huecosDe(p.equippedWeapon, p.level).filter((h) => !h.abierto);
  let ci = 0;
  const caras: Cara[] = objetos
    ? p.quickItems.map((id) => ({ icono: ITEMS[id]?.icon || 'assets/icons/item_potion_minor.png', nombre: ITEMS[id]?.name ?? 'Ranura vacía', quedan: p.inventory[id] ?? 0, borde: ITEMS[id] ? colorRareza(ITEMS[id].rarity) : '' }))
    : Array.from({ length: 4 }, (_, i) => {
        const sid = p.equippedSpells[i];
        if (sid && SPELLS[sid]) return { icono: this.getSpellCardTheme(sid).icon, nombre: SPELLS[sid].name, coste: Math.max(0.5, SPELLS[sid].atbCost - rebaja), apagado: silenciado };
        const h = cerrados[ci++];
        return h ? { icono: '', nombre: SPELLS[h.hechizo].name, nivel: h.nivel, bloqueado: true } : { icono: '', nombre: 'Ranura vacía', nivel: 0, bloqueado: true };
      });
  this.aro.pinta(p, caras, inBattle, activeBoss?.staggered ?? false, this.conMando);

  // Build PlayerHUD PNG Status Icon Slots (Crystal Mark, Shield, Timed Buffs & Debuffs / Critical Alert)
  const slots: Array<{
    key: string;
    positive: boolean;
    label: string;
    statusType?: StatusType;
    pngSrc?: string;
    propio?: boolean;
    fallbackType?: StatusIconType;
    secs?: number;
    charges?: number;
  }> = [];

  // Active timed negative ailments first when present
  for (const s of playerStatuses) {
    if (s.type !== 'haste' && s.remaining > 0) {
      const secs = Math.ceil(s.remaining);
      const charges = s.type === 'petrify' ? Math.max(1, s.charges ?? 1) : undefined;
      const pngSrc = imagenEstado(s.type) ?? undefined;
      const label = charges
        ? `${statusDisplayName(s.type)} (${charges} ${charges === 1 ? 'carga' : 'cargas'}, ${secs}s)`
        : `${statusDisplayName(s.type)} (${secs}s)`;
      slots.push({
        key: `neg-${s.type}-${secs}-${charges ?? ''}`,
        positive: false,
        label,
        statusType: s.type,
        pngSrc,
        propio: Boolean(pngSrc),
        fallbackType: s.type,
        secs,
        charges,
      });
    }
  }

  if (stormActive) {
    slots.push({
      key: 'neg-storm',
      positive: false,
      label: 'Tormenta de cuarzo',
      pngSrc: 'assets/ui/player/status_chill_alert.png',
    });
  } else if (isCritical && slots.length === 0) {
    slots.push({
      key: 'neg-critical',
      positive: false,
      label: 'Peligro crítico (PV ≤ 25%)',
      pngSrc: 'assets/ui/player/status_chill_alert.png',
    });
  }

  // Active timed positive buffs
  for (const s of playerStatuses) {
    if (s.type === 'haste' && s.remaining > 0) {
      const secs = Math.ceil(s.remaining);
      const pngSrc = imagenEstado('haste') ?? undefined;
      slots.push({
        key: `pos-haste-${secs}`,
        positive: true,
        label: `${statusDisplayName(s.type)} (${secs}s)`,
        statusType: s.type,
        pngSrc,
        propio: Boolean(pngSrc),
        fallbackType: s.type,
        secs,
      });
    }
  }
  if (frostDiscountRemaining > 0) {
    const secs = Math.ceil(frostDiscountRemaining);
    slots.push({
      key: `pos-frost-${secs}`,
      positive: true,
      label: `Ventaja elemental · -1 ATB (${secs}s)`,
      pngSrc: 'assets/ui/player/status_crystal_mark.png',
      secs,
    });
  }

  // Baseline ornamental Crystal Mark & Guard slots matching the PlayerHUD reference
  const hasMarkSlot = slots.some((s) => s.pngSrc === 'assets/ui/player/status_crystal_mark.png');
  if (!hasMarkSlot && !isCritical) {
    slots.unshift({
      key: isResonant ? 'base-mark-on' : 'base-mark-ready',
      positive: true,
      label: isResonant ? 'Marca de Cristal en resonancia' : 'Marca de Cristal',
      pngSrc: 'assets/ui/player/status_crystal_mark.png',
    });
  }
  slots.push({
    key: isCritical ? 'base-shield-dim' : 'base-shield-on',
    positive: !isCritical,
    label: isCritical ? 'Guardia debilitada' : 'Guardia lista',
    pngSrc: isCritical ? 'assets/ui/player/status_shield_dim.png' : 'assets/ui/player/status_shield.png',
  });

  const renderKey = `${isCritical ? 'C' : 'N'}|` + slots.map((s) => s.key).join('|');
  if (renderKey !== this.lastStatusKey) {
    this.lastStatusKey = renderKey;
    this.statusesEl.innerHTML = slots
      .map((s) => {
        const frameSrc =
          !s.positive || isCritical
            ? 'assets/ui/player/status_slot_critical.png'
            : 'assets/ui/player/status_slot_normal.png';
        const iconMarkup = s.pngSrc
          ? `<img class="player-status-icon-img${s.propio ? ' estado-icon' : ''}" src="${s.pngSrc}" alt="">`
          : `<span class="player-status-icon-svg">${statusIcon(s.fallbackType ?? 'haste', '16px')}</span>`;
        const frameMarkup = s.propio
          ? ''
          : `<img class="player-status-frame-img" src="${frameSrc}" alt="" aria-hidden="true">`;
        const chargesMarkup = s.charges ? `<span class="player-status-charges">×${s.charges}</span>` : '';
        const statusAttr = s.statusType ? ` data-status-type="${s.statusType}"` : '';
        return (
          `<div class="player-status-slot ${s.positive ? 'positive' : 'negative'}"${statusAttr} title="${s.label}" aria-label="${s.label}">` +
          iconMarkup +
          frameMarkup +
          chargesMarkup +
          `${s.secs !== undefined ? `<span class="player-status-timer">${s.secs}s</span>` : ''}` +
          `</div>`
        );
      })
      .join('');
  }

  this.lastInteractLabel = interactLabel;
  if (interactLabel) {
    this.interactBtn.innerHTML = `${inputProfile.get_glyph_for_action('interact')} <span class="battle-key">E</span> <span>${rotuloRecoger(interactLabel)}</span>`;
    this.interactBtn.classList.add('visible');
  } else {
    this.interactBtn.classList.remove('visible');
  }
}
