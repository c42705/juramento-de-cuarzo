import { t as _t } from '../../i18n/index';
import { rutaAsset } from '../../systems/rutas';
import { alCambiarAnuncio, dibujaFlotante, muestraAnuncio } from './logos';
import { ITEMS } from '../../data/items';
import { huecosDe } from '../../data/hechizosArma';
import { getTrackedQuests } from '../../data/quests';
import { SPELLS } from '../../data/spells';
import { statusDisplayName } from '../../systems/combat';
import type { PersistentProgress, SpellId, StatusInstance, StatusType } from '../../types';
import type { Cara } from '../aro';
import { romboElemento, elementoDeRombo, romboOculto, envPhaseIcon, envWeatherIcon, psGlyph, statusIcon, type StatusIconType } from '../glyphs';
import { aseguraEstiloInterfaz } from '../borrador';
import { imagenEstado } from '../iconosEstado';
import { colorRareza, rotuloRecoger } from '../objetos';
import { inputProfile } from '../../systems/inputProfile';
import type { EnvHudInfo, BossHudInfo } from './comun';
import type { GameHUD } from '../hud';

/** Barras, combo, hechizos y numeros durante el combate */

function armaCarasAro(hud: GameHUD, p: PersistentProgress, objetos: boolean, rebaja: number, silenciado: boolean): Cara[] {
  const cerrados = huecosDe(p.equippedWeapon, p.level).filter((h) => !h.abierto);
  let ci = 0;
  return objetos
    ? p.quickItems.map((id) => ({ icono: ITEMS[id]?.icon || 'assets/icons/item_potion_minor.png', nombre: ITEMS[id]?.name ?? _t('hud.ranura_vacia'), quedan: p.inventory[id] ?? 0, borde: ITEMS[id] ? colorRareza(ITEMS[id].rarity) : '' }))
    : Array.from({ length: 4 }, (_, i) => {
        const sid = p.equippedSpells[i];
        if (sid && SPELLS[sid]) return { icono: hud.getSpellCardTheme(sid).icon, nombre: SPELLS[sid].name, coste: Math.max(0.5, SPELLS[sid].atbCost - rebaja), apagado: silenciado };
        const h = cerrados[ci++];
        return h ? { icono: '', nombre: SPELLS[h.hechizo].name, nivel: h.nivel, bloqueado: true } : { icono: '', get nombre() { return _t('hud.ranura_vacia'); }, nivel: 0, bloqueado: true };
      });
}

/** Pre-llena y rasteriza el aro una vez con el titulo en pantalla para evitar el tiron al entrar al primer combate. */
export function precalientaAro(this: GameHUD, p: PersistentProgress): void {
  const caras = armaCarasAro(this, p, false, 0, false);
  this.aro.calienta(p, caras, this.conMando);
}

let bossHudCalentado = false;
/** Decodifica las imagenes y rasteriza #boss-hud una vez a opacidad casi nula para evitar el tiron GPU en el primer jefe. */
export function precalientaBossHud(this: GameHUD): void {
  if (bossHudCalentado) return;
  const el = this.bossHudEl;
  if (!el || el.classList.contains('visible')) return;
  bossHudCalentado = true;
  const imgs = [...el.querySelectorAll<HTMLImageElement>('img')];
  void Promise.all(imgs.map((im) => im.decode?.().catch(() => {}) ?? Promise.resolve())).then(() => {
    if (el.classList.contains('visible')) return;
    const st = el.style;
    const prevTransition = st.transition;
    const prevDisplay = st.display;
    const prevOpacity = st.opacity;
    const prevVisibility = st.visibility;
    const prevWillChange = st.willChange;
    st.transition = 'none';
    st.willChange = 'opacity';
    st.display = 'flex';
    st.opacity = '0.001';
    st.visibility = 'visible';
    const restaura = (): void => {
      st.transition = prevTransition;
      st.willChange = prevWillChange;
      st.display = prevDisplay;
      st.opacity = prevOpacity;
      st.visibility = prevVisibility;
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => requestAnimationFrame(restaura));
    } else {
      window.setTimeout(restaura, 34);
    }
  });
}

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

/** Cache de rectangulo de anuncio y medidas por clase/longitud para evitar recalcular layout en cada golpe */
let anuncioRectCache: DOMRect | null = null;
let anuncioRectValido = false;
const medidasFlotantes = new Map<string, { w: number; h: number }>();
alCambiarAnuncio(() => { anuncioRectValido = false; });

function leeAnuncioRect(): DOMRect | null {
  if (!anuncioRectValido) {
    anuncioRectValido = true;
    const node = document.querySelector('#anuncio > *');
    anuncioRectCache = node ? node.getBoundingClientRect() : null;
  }
  return anuncioRectCache;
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
    const key = `${el.className}|${text.length}|${el.childElementCount}`;
    let dim = medidasFlotantes.get(key);
    if (!dim) {
      const ow = el.offsetWidth;
      const oh = el.offsetHeight;
      if (ow > 0 && oh > 0) {
        dim = { w: ow, h: oh };
        medidasFlotantes.set(key, dim);
      } else {
        dim = { w: text.length * 24, h: 38 };
      }
    }
    // bajo un anuncio, el numero empieza por debajo para no taparlo
    const anuncio = leeAnuncioRect();
    if (anuncio && x > anuncio.left && x < anuncio.right) y = Math.max(y, anuncio.bottom + dim.h / 2);
    sitio = apila(x, y, dim.w, dim.h * 0.88);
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
  if (this.lastComboVisible !== visible) { this.comboHudEl.classList.toggle('visible', visible); this.lastComboVisible = visible; }
  if (!visible) return;
  const num = `×${hits}`;
  if (this.comboNumEl && this.lastComboNum !== num) { this.comboNumEl.textContent = num; this.lastComboNum = num; }
  const bonus = _t('hud.dano', { p0: Math.round(bonusPct) });
  if (this.comboBonusEl && this.lastComboBonus !== bonus) { this.comboBonusEl.textContent = bonus; this.lastComboBonus = bonus; }
  if (this.comboBarFillEl) {
    const bar = `${Math.max(0, Math.min(100, timerFrac * 100))}%`;
    if (this.lastComboBar !== bar) { this.comboBarFillEl.style.width = bar; this.lastComboBar = bar; }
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
  const cls = `${isActive ? 1 : 0}|${onCd ? 1 : 0}`;
  if (this.crystalRingsEl && this.lastShieldCls !== cls) {
    this.crystalRingsEl.classList.toggle('shield-active', isActive);
    this.crystalRingsEl.classList.toggle('shield-cooldown', onCd);
    this.lastShieldCls = cls;
  }
  if (this.crystalShieldRingEl) {
    const shieldFrac = isActive
      ? activeTimer / Math.max(0.1, maxDuration)
      : onCd
      ? (maxCooldown - cooldownTimer) / Math.max(0.1, maxCooldown)
      : 1;
    const clamped = Math.max(0, Math.min(1, shieldFrac));
    const inner = (235.619 * (1 - clamped)).toFixed(2);
    if (this.lastShieldInner !== inner) { this.crystalShieldRingEl.style.strokeDashoffset = inner; this.lastShieldInner = inner; }
  }
  if (this.crystalPoiseRingEl) {
    const poiseFrac = Math.max(0, Math.min(1, poise / 100));
    const outer = (282.743 * (1 - poiseFrac)).toFixed(2);
    if (this.lastPoiseOuter !== outer) { this.crystalPoiseRingEl.style.strokeDashoffset = outer; this.lastPoiseOuter = outer; }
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
  activeModifier: 'none' | 'skills' | 'items' = 'none',
  altarFrio = 0,
  shieldCooldown = 0
): void {
  const hpPct = Math.max(0, Math.min(100, (p.hp / Math.max(1, p.maxHp)) * 100));
  const isCritical = hpPct <= 25 && p.hp > 0;
  const isResonant =
    p.atb >= 1.0 ||
    frostDiscountRemaining > 0 ||
    playerStatuses.some((s) => s.type === 'haste' && s.remaining > 0);
  const hpWidth = `${hpPct}%`;
  if (this.lastHpWidth !== hpWidth) { this.lastHpWidth = hpWidth; this.hpFillEl.style.width = hpWidth; this.hpLagEl.style.width = hpWidth; }
  const hpNum = `${Math.ceil(p.hp)} / ${p.maxHp}`;
  if (this.lastHpNum !== hpNum) { this.lastHpNum = hpNum; this.hpNumEl.textContent = hpNum; }
  const ariaNow = String(Math.ceil(p.hp)), ariaMax = String(p.maxHp);
  if (this.lastHpAriaNow !== ariaNow) { this.lastHpAriaNow = ariaNow; this.hpFrameEl.setAttribute('aria-valuenow', ariaNow); }
  if (this.lastHpAriaMax !== ariaMax) { this.lastHpAriaMax = ariaMax; this.hpFrameEl.setAttribute('aria-valuemax', ariaMax); }
  const hudCls = `${isCritical ? 'C' : ''}${isResonant && !isCritical ? 'R' : ''}`;
  if (this.lastHudCls !== hudCls) {
    this.lastHudCls = hudCls;
    this.playerHudEl.classList.toggle('critical', isCritical);
    this.playerHudEl.classList.toggle('resonant', isResonant && !isCritical);
  }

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
          return `<div class="qt-slot${isSide ? ' side' : ''}" title="${q.title}"><div class="qt-obj">${q.nextStep(p)}</div></div>`;
        })
        .join('');
    } else {
      this.questTrackerEl.classList.remove('visible');
      this.questTrackerEl.innerHTML = '';
    }
  }

  // 1. Boss Health, Posture/Stagger & Statuses (Top-Center when a Custodian is active)
  if (activeBoss) {
    if (!this.lastBossVisible) { this.bossHudEl.classList.add('visible'); this.lastBossVisible = true; }
    const apura = activeBoss.overloadTimer <= 15 && activeBoss.recarga === undefined;
    const bCls = `${activeBoss.staggered ? 1 : 0}|${activeBoss.recarga !== undefined ? 1 : 0}|${apura ? 1 : 0}`;
    if (this.lastBossCls !== bCls) {
      this.lastBossCls = bCls;
      this.bossHudEl.classList.toggle('staggered', activeBoss.staggered);
      this.bossHudEl.classList.toggle('recargando', activeBoss.recarga !== undefined);
      this.bossHudEl.classList.toggle('apura', apura);
    }
    const recarga = activeBoss.recarga !== undefined ? `#${activeBoss.recarga.toString(16).padStart(6, '0')}` : '';
    if (this.lastBossRecarga !== recarga) {
      this.lastBossRecarga = recarga;
      if (recarga) this.bossHudEl.style.setProperty('--recarga', recarga);
      else this.bossHudEl.style.removeProperty('--recarga');
    }
    if (this.lastBossName !== activeBoss.name) { this.lastBossName = activeBoss.name; this.bossNameEl.textContent = activeBoss.name; }
    const fase = activeBoss.recarga !== undefined ? activeBoss.phaseName : this.enRush ? this.rotuloRush : '';
    if (this.lastBossPhase !== fase) { this.lastBossPhase = fase; this.bossPhaseEl.textContent = fase; }
    const vistas = activeBoss.debilidadesVistas ?? [];
    const partesDebil = activeBoss.weaknessLabel.split(' / ');
    const etiquetaDebil = partesDebil.map((n) => {
      const el = elementoDeRombo(n);
      return el && vistas.includes(el) ? n : '?';
    }).join(' / ');
    const debil = _t('hud.debil', { p0: etiquetaDebil });
    const weakKey = `${debil}|${vistas.join(',')}|${activeBoss.kind ?? ''}`;
    if (this.lastBossWeakTitle !== weakKey) {
      this.lastBossWeakTitle = weakKey;
      this.bossWeakEl.title = debil;
      this.bossWeakEl.setAttribute('aria-label', debil);
      this.bossWeakEl.innerHTML = partesDebil.map((n) => {
        const el = elementoDeRombo(n);
        return el && vistas.includes(el) ? romboElemento(n) : romboOculto();
      }).join('');
    }
    const bhpPct = Math.max(0, Math.min(100, (activeBoss.hp / Math.max(1, activeBoss.maxHp)) * 100));
    const bhpWidth = `${bhpPct}%`;
    if (this.lastBossHpWidth !== bhpWidth) { this.lastBossHpWidth = bhpWidth; this.bossHpFillEl.style.width = bhpWidth; this.bossHpLagEl.style.width = bhpWidth; }
    const stagPctNum = Math.max(0, Math.min(100, activeBoss.staggerPct));
    const stagWidth = `${stagPctNum}%`;
    if (this.lastBossStaggerWidth !== stagWidth) { this.lastBossStaggerWidth = stagWidth; this.bossStaggerFillEl.style.width = stagWidth; }
    if (!this.bossStaggerNumEl || !this.bossStaggerNumEl.isConnected) {
      aseguraEstiloInterfaz();
      const stage = this.bossHudEl.querySelector('.boss-bar-stage');
      if (stage) {
        const sp = document.createElement('span');
        sp.id = 'boss-stagger-num';
        sp.className = 'rotura-num';
        stage.appendChild(sp);
        this.bossStaggerNumEl = sp;
      }
    }
    if (this.bossStaggerNumEl) {
      const stagText = `${Math.round(stagPctNum)}%`;
      if (this.lastBossStaggerNum !== stagText) {
        this.lastBossStaggerNum = stagText;
        this.bossStaggerNumEl.textContent = stagText;
        this.bossStaggerNumEl.setAttribute('aria-label', _t('interfaz.postura_aria', { p0: Math.round(stagPctNum) }));
      }
    }
    if (this.lastBossTitle !== activeBoss.custodianTitle) { this.lastBossTitle = activeBoss.custodianTitle; this.bossTitleEl.textContent = activeBoss.custodianTitle; }
    const ovPct = Math.max(0, Math.min(100, (activeBoss.overloadTimer / Math.max(1, activeBoss.maxOverloadTime)) * 100));
    const ovWidth = `${ovPct}%`;
    if (this.lastBossOvWidth !== ovWidth) { this.lastBossOvWidth = ovWidth; this.bossOverloadFillEl.style.width = ovWidth; }
    const ovSec = apura ? String(Math.ceil(activeBoss.overloadTimer)) : '';
    if (this.lastBossOvSec !== ovSec) { this.lastBossOvSec = ovSec; this.bossOverloadSecEl.textContent = ovSec; }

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
            ? `${statusDisplayName(s.type)} (${charges} ${charges === 1 ? _t('hud.carga') : _t('hud.cargas')}, ${secs}s)`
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
  } else if (this.lastBossVisible) {
    this.bossHudEl.classList.remove('visible');
    this.bossHudEl.classList.remove('staggered');
    this.lastBossVisible = false;
    this.lastBossCls = '';
    this.lastBossStatusKey = '';
  }

  // 3. Aro de combate: arma, cargas y los cuatro iconos de habilidades u objetos
  if (--this.esperaMando < 0) {
    this.esperaMando = 40;
    this.conMando = [...(navigator.getGamepads?.() ?? [])].some(Boolean);
  }
  const objetos = activeModifier === 'items' || (activeModifier === 'none' && this.aro.bolsa);
  const rebaja = frostDiscountRemaining > 0 ? 1 : 0;
  const silenciado = playerStatuses.some((s) => s.type === 'silence' && s.remaining > 0);
  const carasKey = `${objetos ? 1 : 0}|${rebaja}|${silenciado ? 1 : 0}|${p.equippedWeapon}|${p.level}|${(p.equippedSpells ?? []).join(',')}|${objetos ? p.quickItems.map((id) => `${id}:${p.inventory[id] ?? 0}`).join(',') : ''}`;
  if (carasKey !== this.lastAroKey) {
    this.lastAroKey = carasKey;
    this.carasCache = armaCarasAro(this, p, objetos, rebaja, silenciado);
  }
  this.aro.pinta(p, this.carasCache, inBattle, activeBoss?.staggered ?? false, this.conMando, shieldCooldown);

  // Clave barata de los iconos de estado: solo se reconstruye el DOM cuando cambia algo
  let statusKey = `${isCritical ? 'C' : 'N'}|`;
  let negCount = 0;
  for (const s of playerStatuses) {
    if (s.type !== 'haste' && s.remaining > 0) {
      const secs = Math.ceil(s.remaining);
      const charges = s.type === 'petrify' ? Math.max(1, s.charges ?? 1) : undefined;
      statusKey += `neg-${s.type}-${secs}-${charges ?? ''}|`;
      negCount++;
    }
  }
  if (stormActive) statusKey += 'neg-storm|';
  else if (isCritical && negCount === 0) statusKey += 'neg-critical|';
  const tieneFrio = playerStatuses.some((s) => (s.type === 'chill' || s.type === 'frozen') && s.remaining > 0);
  if (altarFrio > 0.01 && !tieneFrio) statusKey += `altar-frio-${Math.ceil(altarFrio * 20)}|`;
  for (const s of playerStatuses) if (s.type === 'haste' && s.remaining > 0) statusKey += `pos-haste-${Math.ceil(s.remaining)}|`;
  if (frostDiscountRemaining > 0) statusKey += `pos-frost-${Math.ceil(frostDiscountRemaining)}|`;
  if (!(frostDiscountRemaining > 0) && !isCritical) statusKey += isResonant ? 'base-mark-on|' : 'base-mark-ready|';
  statusKey += isCritical ? 'base-shield-dim' : 'base-shield-on';

  if (statusKey !== this.lastStatusKey) {
    this.lastStatusKey = statusKey;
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
    for (const s of playerStatuses) {
      if (s.type !== 'haste' && s.remaining > 0) {
        const secs = Math.ceil(s.remaining);
        const charges = s.type === 'petrify' ? Math.max(1, s.charges ?? 1) : undefined;
        const pngSrc = imagenEstado(s.type) ?? undefined;
        const label = charges
          ? `${statusDisplayName(s.type)} (${charges} ${charges === 1 ? _t('hud.carga') : _t('hud.cargas')}, ${secs}s)`
          : `${statusDisplayName(s.type)} (${secs}s)`;
        slots.push({ key: `neg-${s.type}-${secs}-${charges ?? ''}`, positive: false, label, statusType: s.type, pngSrc, propio: Boolean(pngSrc), fallbackType: s.type, secs, charges });
      }
    }
    if (stormActive) {
      slots.push({ key: 'neg-storm', positive: false, get label() { return _t('hud.tormenta_de_cuarzo'); }, pngSrc: 'assets/ui/player/status_chill_alert.png' });
    } else if (isCritical && slots.length === 0) {
      slots.push({ key: 'neg-critical', positive: false, get label() { return _t('hud.peligro_critico_pv_25'); }, pngSrc: 'assets/ui/player/status_chill_alert.png' });
    }
    if (altarFrio > 0.01 && !tieneFrio) {
      const pct = Math.round(altarFrio * 100);
      const pngSrc = imagenEstado('chill') ?? undefined;
      slots.push({
        key: `altar-frio-${Math.ceil(altarFrio * 20)}`,
        positive: false,
        label: `${statusDisplayName('chill')} (${pct}%)`,
        statusType: 'chill',
        pngSrc,
        propio: Boolean(pngSrc),
        fallbackType: 'chill',
        secs: Math.max(1, Math.ceil((1 - altarFrio) * 14)),
      });
    }
    for (const s of playerStatuses) {
      if (s.type === 'haste' && s.remaining > 0) {
        const secs = Math.ceil(s.remaining);
        const pngSrc = imagenEstado('haste') ?? undefined;
        slots.push({ key: `pos-haste-${secs}`, positive: true, label: `${statusDisplayName(s.type)} (${secs}s)`, statusType: s.type, pngSrc, propio: Boolean(pngSrc), fallbackType: s.type, secs });
      }
    }
    if (frostDiscountRemaining > 0) {
      const secs = Math.ceil(frostDiscountRemaining);
      slots.push({ key: `pos-frost-${secs}`, positive: true, get label() { return _t('hud.ventaja_elemental_1_atb_s', { p0: secs }); }, pngSrc: 'assets/ui/player/status_crystal_mark.png', secs });
    }
    const hasMarkSlot = frostDiscountRemaining > 0;
    if (!hasMarkSlot && !isCritical) {
      slots.unshift({
        key: isResonant ? 'base-mark-on' : 'base-mark-ready',
        positive: true,
        label: isResonant ? _t('hud.marca_de_cristal_en_resonancia') : _t('hud.marca_de_cristal'),
        pngSrc: 'assets/ui/player/status_crystal_mark.png',
      });
    }
    slots.push({
      key: isCritical ? 'base-shield-dim' : 'base-shield-on',
      positive: !isCritical,
      label: isCritical ? _t('hud.guardia_debilitada') : _t('hud.guardia_lista'),
      pngSrc: isCritical ? 'assets/ui/player/status_shield_dim.png' : 'assets/ui/player/status_shield.png',
    });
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
    const key = rotuloRecoger(interactLabel);
    if (this.lastInteractKey !== key) {
      this.lastInteractKey = key;
      this.interactBtn.innerHTML = `${inputProfile.get_glyph_for_action('interact')} <span class="battle-key">E</span> <span>${key}</span>`;
    }
    if (!this.lastInteractVisible) { this.interactBtn.classList.add('visible'); this.lastInteractVisible = true; }
  } else if (this.lastInteractVisible) {
    this.interactBtn.classList.remove('visible');
    this.lastInteractVisible = false;
    this.lastInteractKey = '';
  }
}
