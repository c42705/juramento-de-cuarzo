import { ITEMS } from '../../data/items';
import { getTrackedQuests } from '../../data/quests';
import { SPELLS } from '../../data/spells';
import { statusDisplayName } from '../../systems/combat';
import type { PersistentProgress, SpellId, StatusInstance, StatusType } from '../../types';
import { envPhaseIcon, envWeatherIcon, psGlyph, statusIcon, type StatusIconType } from '../glyphs';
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

export function pulseAtbSegment(this: GameHUD, segIdx: number): void {
  const el = this.atbSegs[segIdx];
  if (!el) return;
  el.classList.remove('pulse');
  void el.offsetWidth;
  el.classList.add('pulse');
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
  const el = this.atbSkillsHudEl.querySelector<HTMLElement>(`[data-bcmd="${cmd}"]`);
  if (!el) return;
  el.classList.add('active-flash');
  window.setTimeout(() => el.classList.remove('active-flash'), 180);
}

export function getSpellCardTheme(this: GameHUD, sid: SpellId): {
  frame: string;
  accent: string;
  glow: string;
  costCol: string;
  icon: string;
} {
  const iconFileMap: Partial<Record<SpellId, string>> = {
    inferno_wave: 'ember',
    ice_wall: 'frost_ring',
    shock_burst: 'storm_lash',
    abyssal_eclipse: 'night_veil',
  };
  const icon = `assets/ui/atb/icon_${iconFileMap[sid] ?? sid}.png`;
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

export function spawnFloatingNumber(this: GameHUD,
  screenX: number,
  screenY: number,
  text: string,
  kind: 'normal' | 'crit' | 'weak' | 'player-hit' | 'parry' | 'guard-break' | 'block' | 'moneda' = 'normal'
): void {
  const layer = this.floatingLayerEl ?? document.getElementById('floating-damage-layer');
  if (!layer) return;
  if (layer.childElementCount > 28) {
    layer.firstElementChild?.remove();
  }
  const el = document.createElement('div');
  el.className = kind === 'normal' ? 'dmg-float' : `dmg-float ${kind}`;
  if (kind === 'moneda') el.innerHTML = text;
  else el.textContent = text;
  const jitterX = (Math.random() - 0.5) * 26;
  const jitterY = (Math.random() - 0.5) * 14;
  el.style.left = `${Math.round(screenX + jitterX)}px`;
  el.style.top = `${Math.round(screenY + jitterY)}px`;
  layer.appendChild(el);
  window.setTimeout(() => {
    el.remove();
  }, kind === 'crit' ? 1050 : 900);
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

  // 3-Segment Slanted Vertical Crystalline ATB Bar (#D0E8F5)
  for (let i = 0; i < 3; i++) {
    const segVal = Math.max(0, Math.min(1, p.atb - i));
    this.atbFills[i].style.height = `${segVal * 100}%`;
    this.atbSegs[i].classList.toggle('full', segVal >= 0.999);
    this.atbSegs[i].classList.toggle('charging', segVal > 0.005 && segVal < 0.999);
  }

  // Active Quest Tracker (max 1 Main in Yellow + 1 Side in Blue, action-only without titles)
  const tracked = getTrackedQuests(p);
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
    this.bossPhaseEl.textContent = activeBoss.phaseName;
    this.bossWeakEl.textContent = `Débil: ${activeBoss.weaknessLabel}`;
    const bhpPct = Math.max(0, Math.min(100, (activeBoss.hp / Math.max(1, activeBoss.maxHp)) * 100));
    this.bossHpFillEl.style.width = `${bhpPct}%`;
    this.bossHpLagEl.style.width = `${bhpPct}%`;
    this.bossHpTextEl.textContent = `${Math.ceil(activeBoss.hp)} / ${activeBoss.maxHp} PV`;
    this.bossStaggerFillEl.style.width = `${Math.max(0, Math.min(100, activeBoss.staggerPct))}%`;
    this.bossTitleEl.textContent = activeBoss.custodianTitle;
    const ovPct = Math.max(0, Math.min(100, (activeBoss.overloadTimer / Math.max(1, activeBoss.maxOverloadTime)) * 100));
    this.bossOverloadFillEl.style.width = `${ovPct}%`;
    this.bossOverloadSecEl.textContent = `Sobrecarga ${Math.ceil(activeBoss.overloadTimer)}s`;

    const bossStatusKey = activeBoss.statuses
      .filter((s) => s.remaining > 0)
      .map((s) => `${s.type}:${Math.ceil(s.remaining)}`)
      .join('|');
    if (bossStatusKey !== this.lastBossStatusKey) {
      this.lastBossStatusKey = bossStatusKey;
      this.bossStatusesEl.innerHTML = activeBoss.statuses
        .filter((s) => s.remaining > 0)
        .map((s) => {
          const secs = Math.ceil(s.remaining);
          const label = `${statusDisplayName(s.type)} (${secs}s)`;
          const pngSrc =
            s.type === 'burn'
              ? 'assets/ui/boss/status_fire.png'
              : s.type === 'chill' || s.type === 'frozen'
              ? 'assets/ui/boss/status_ice.png'
              : s.type === 'marked' || s.type === 'stagger'
              ? 'assets/ui/boss/status_fracture.png'
              : null;
          const iconMarkup = pngSrc
            ? `<img class="boss-status-icon-img" src="${pngSrc}" alt="">`
            : `<span class="boss-status-icon-svg">${statusIcon(s.type, '16px')}</span>`;
          return (
            `<div class="boss-status-slot status-${s.type}" data-status-type="${s.type}" title="${label}" aria-label="${label}">` +
            iconMarkup +
            `<img class="boss-status-frame-img" src="assets/ui/boss/status_slot.png" alt="" aria-hidden="true">` +
            `<span class="boss-status-timer">${secs}s</span>` +
            `</div>`
          );
        })
        .join('');
    }
  } else {
    this.bossHudEl.classList.remove('visible');
    this.bossHudEl.classList.remove('staggered');
  }

  // 3. FFXIII-Style Ornate PNG Skill / Quick-Item Stack (Visible ONLY during battle)
  const paletteOpen = inBattle;
  this.atbSkillsHudEl.classList.toggle('in-battle', inBattle);
  this.atbSkillsHudEl.classList.toggle('palette-open', paletteOpen);
  if (paletteOpen) {
    const faceGlyphs: Array<'circle' | 'triangle' | 'square' | 'cross'> = ['circle', 'triangle', 'square', 'cross'];
    const mode: 'skills' | 'items' =
      activeModifier === 'items'
        ? 'items'
        : activeModifier === 'skills'
        ? 'skills'
        : this.manualPaletteMode;
    const discount = frostDiscountRemaining > 0 ? 1.0 : 0;
    const quickIds = p.quickItems && p.quickItems.length === 4
      ? p.quickItems
      : ['potion_minor', 'antidote', 'crystal_splinter', 'resurrection_ember'];
    const paletteKey =
      mode === 'skills'
        ? `S|${activeModifier}|` +
          p.equippedSpells
            .map((sid) => {
              const sp = SPELLS[sid];
              const cost = Math.max(0.5, sp.atbCost - discount);
              return `${sid}:${p.atb >= cost ? 1 : 0}:${cost.toFixed(1)}`;
            })
            .join('|')
        : `I|${activeModifier}|` +
          quickIds.map((id) => `${id}:${p.inventory[id] ?? 0}`).join('|');

    if (paletteKey !== this.lastBattleSpellsKey) {
      this.lastBattleSpellsKey = paletteKey;
      const tabsHtml = `
          <div class="atb-palette-tabs" role="tablist" aria-label="Paleta de combate">
            <button class="atb-palette-tab skills-tab ${mode === 'skills' ? 'active' : ''}" data-palette-mode="skills" type="button">
              ${inputProfile.get_glyph_for_action('skills_modifier')} Habilidades
            </button>
            <button class="atb-palette-tab items-tab ${mode === 'items' ? 'active' : ''}" data-palette-mode="items" type="button">
              ${inputProfile.get_glyph_for_action('items_modifier')} Objetos
            </button>
          </div>
        `;
      const cardsHtml =
        mode === 'skills'
          ? p.equippedSpells
              .map((sid, idx) => {
                const sp = SPELLS[sid];
                const cost = Math.max(0.5, sp.atbCost - discount);
                const ready = p.atb >= cost;
                const costLabel = Number.isInteger(cost) ? `${cost} ATB` : `${cost.toFixed(1)} ATB`;
                const theme = this.getSpellCardTheme(sid);
                const frameSrc = ready ? theme.frame : 'assets/ui/atb/card_frame_locked.png';
                const lockHtml = ready
                  ? ''
                  : `<img class="atb-card-lock-img" src="assets/ui/atb/lock_badge.png" alt="Bloqueado" aria-hidden="true">`;
                return (
                  `<div class="atb-card-row slot-${idx} ${ready ? 'is-ready' : 'is-locked'}" style="--card-accent:${theme.accent};--card-glow:${theme.glow};--card-cost-col:${theme.costCol};">` +
                    `<span class="atb-connector" aria-hidden="true"></span>` +
                    `<button class="atb-skill-card ${ready ? 'spell-ready' : 'spell-locked'}" data-bcmd="spell${idx}" data-spell-slot="${idx}" type="button" title="${sp.name} (${costLabel})" aria-label="${sp.name} (${costLabel})">` +
                      `<img class="atb-card-frame-img" src="${frameSrc}" alt="" aria-hidden="true">` +
                      `<span class="atb-card-icon-wrap">` +
                        `<img class="atb-card-icon-img" src="${theme.icon}" alt="">` +
                        lockHtml +
                      `</span>` +
                      `<span class="atb-card-body">` +
                        `<span class="atb-skill-name">${sp.name}</span>` +
                        `<span class="atb-card-glyph-badge">${psGlyph(faceGlyphs[idx])}<span class="battle-key">${idx + 1}</span></span>` +
                      `</span>` +
                    `</button>` +
                  `</div>`
                );
              })
              .join('')
          : quickIds
              .map((itemId, idx) => {
                const def = ITEMS[itemId];
                const qty = p.inventory[itemId] ?? 0;
                const ready = Boolean(def) && qty > 0;
                const name = def ? def.name : 'Ranura vacía';
                const iconSrc = def?.icon || 'assets/icons/item_potion_minor.png';
                const frameSrc = ready
                  ? 'assets/ui/atb/card_frame_amber.png'
                  : 'assets/ui/atb/card_frame_locked.png';
                const lockHtml = ready
                  ? ''
                  : `<img class="atb-card-lock-img" src="assets/ui/atb/lock_badge.png" alt="Agotado" aria-hidden="true">`;
                return (
                  `<div class="atb-card-row slot-${idx} ${ready ? 'is-ready' : 'is-locked'}" style="--card-accent:#e6b85c;--card-glow:rgba(230,184,92,0.45);--card-cost-col:#ffe2ad;">` +
                    `<span class="atb-connector" aria-hidden="true"></span>` +
                    `<button class="atb-skill-card ${ready ? 'spell-ready' : 'spell-locked'}" data-bcmd="item${idx}" data-item-slot="${idx}" type="button" aria-label="${name} (×${qty})">` +
                      `<img class="atb-card-frame-img" src="${frameSrc}" alt="" aria-hidden="true">` +
                      `<span class="atb-card-icon-wrap">` +
                        `<img class="atb-card-icon-img" src="${iconSrc}" alt="">` +
                        lockHtml +
                      `</span>` +
                      `<span class="atb-card-body">` +
                        `<span class="atb-skill-name"${ready ? ` style="${colorRareza(def.rarity)};color:var(--rareza)"` : ''}>${name}</span>` +
                        `<span class="atb-card-glyph-badge">${psGlyph(faceGlyphs[idx])}<span class="battle-key">${idx + 5}</span><span class="atb-skill-cost">×${qty}</span></span>` +
                      `</span>` +
                    `</button>` +
                  `</div>`
                );
              })
              .join('');

      this.battleSpellsRow.innerHTML = tabsHtml + cardsHtml;
      this.battleSpellsRow.querySelectorAll<HTMLButtonElement>('[data-palette-mode]').forEach((b) => {
        b.addEventListener('click', () => {
          const nextMode = b.dataset.paletteMode as 'skills' | 'items';
          if (nextMode === 'skills' || nextMode === 'items') {
            this.manualPaletteMode = nextMode;
            this.lastBattleSpellsKey = '';
            this.cb.onUiSfx('move');
          }
        });
      });
      this.battleSpellsRow.querySelectorAll<HTMLButtonElement>('[data-spell-slot]').forEach((b) => {
        b.addEventListener('click', () => {
          const s = Number(b.dataset.spellSlot);
          if (Number.isFinite(s)) this.cb.onCastSpell(s);
        });
      });
      this.battleSpellsRow.querySelectorAll<HTMLButtonElement>('[data-item-slot]').forEach((b) => {
        b.addEventListener('click', () => {
          const s = Number(b.dataset.itemSlot);
          if (Number.isFinite(s)) this.cb.onUseQuickItem(s);
        });
      });
    }
  }

  // Build PlayerHUD PNG Status Icon Slots (Crystal Mark, Shield, Timed Buffs & Debuffs / Critical Alert)
  const slots: Array<{
    key: string;
    positive: boolean;
    label: string;
    statusType?: StatusType;
    pngSrc?: string;
    fallbackType?: StatusIconType;
    secs?: number;
  }> = [];

  // Active timed negative ailments first when present
  for (const s of playerStatuses) {
    if (s.type !== 'haste' && s.remaining > 0) {
      const secs = Math.ceil(s.remaining);
      const pngSrc =
        s.type === 'chill' || s.type === 'frozen'
          ? 'assets/ui/player/status_chill_alert.png'
          : s.type === 'burn'
          ? 'assets/ui/boss/status_fire.png'
          : s.type === 'marked' || s.type === 'stagger'
          ? 'assets/ui/boss/status_fracture.png'
          : undefined;
      slots.push({
        key: `neg-${s.type}-${secs}`,
        positive: false,
        label: `${statusDisplayName(s.type)} (${secs}s)`,
        statusType: s.type,
        pngSrc,
        fallbackType: s.type,
        secs,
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
      slots.push({
        key: `pos-haste-${secs}`,
        positive: true,
        label: `${statusDisplayName(s.type)} (${secs}s)`,
        statusType: s.type,
        pngSrc: 'assets/ui/player/status_crystal_mark.png',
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
          ? `<img class="player-status-icon-img" src="${s.pngSrc}" alt="">`
          : `<span class="player-status-icon-svg">${statusIcon(s.fallbackType ?? 'haste', '16px')}</span>`;
        const statusAttr = s.statusType ? ` data-status-type="${s.statusType}"` : '';
        return (
          `<div class="player-status-slot ${s.positive ? 'positive' : 'negative'}"${statusAttr} title="${s.label}" aria-label="${s.label}">` +
          iconMarkup +
          `<img class="player-status-frame-img" src="${frameSrc}" alt="" aria-hidden="true">` +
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
