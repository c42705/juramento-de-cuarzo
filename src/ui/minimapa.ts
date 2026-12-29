import { ZONE_META } from '../data/narrative';
import { CASILLA, LADO } from '../data/mazmorras';
import { getTrackedQuests } from '../data/quests';
import type { LiveEnemy } from '../systems/combat';
import { evaluateGateUnlocked, MAP_ROOMS } from '../world/mapData';
import { casilla, centro, type Mazmorra } from '../world/zonas/plano';
import type { ZonePortal } from '../world/zones';
import type { JuramentoGame } from '../main';
import { tutorialAbierto } from './tutorial';
import { aseguraEstiloInterfaz, textoInterfaz } from './borrador';

const INTERVALO_MS = 200; // máximo 5 redibujos por segundo

const COLOR_MISION_PRINCIPAL = '#ffd700';
const COLOR_MISION_SECUNDARIA = '#4da6ff';
const COLOR_NPC = '#6ed6a8';
const COLOR_COFRE_CERRADO = '#e6bd6b';
const COLOR_COFRE_ABIERTO = '#8b7756';

const SVG_COFRE_CERRADO =
  `<svg class="mm-ico-svg" viewBox="0 0 12 10" aria-hidden="true">` +
  `<path d="M1.5 4.2C1.5 2 3.2 1.2 6 1.2s4.5.8 4.5 3v4.4a.6.6 0 0 1-.6.6H2.1a.6.6 0 0 1-.6-.6Z" fill="#c89444" stroke="#0c0e14" stroke-width="1"/>` +
  `<path d="M1.5 4.4h9" stroke="#0c0e14" stroke-width="1"/>` +
  `<path d="M2 3.8C2 2.4 3.4 1.8 6 1.8s4 .6 4 2" fill="#e6bd6b"/>` +
  `<rect x="5" y="3.6" width="2" height="2.2" rx=".4" fill="#fff0bd"/>` +
  `</svg>`;

const SVG_COFRE_ABIERTO =
  `<svg class="mm-ico-svg" viewBox="0 0 12 10" aria-hidden="true">` +
  `<path d="M1.5 3.6L2.4 1.4h7.2l.9 2.2Z" fill="#96805f" stroke="#0c0e14" stroke-width=".9"/>` +
  `<rect x="1.7" y="3.8" width="8.6" height="5" rx=".6" fill="#7c674a" stroke="#0c0e14" stroke-width="1"/>` +
  `<rect x="2.6" y="4.3" width="6.8" height="2" fill="#171310"/>` +
  `</svg>`;

const SVG_NPC =
  `<svg class="mm-ico-svg" viewBox="0 0 10 10" aria-hidden="true">` +
  `<circle cx="5" cy="3" r="2" fill="${COLOR_NPC}" stroke="#0c0e14" stroke-width=".9"/>` +
  `<path d="M1.6 8.8c0-2 1.5-3.2 3.4-3.2s3.4 1.2 3.4 3.2Z" fill="${COLOR_NPC}" stroke="#0c0e14" stroke-width=".9"/>` +
  `</svg>`;

let caja: HTMLElement | null = null;
let tituloEl: HTMLElement | null = null;
let lienzo: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let leyendaEl: HTMLElement | null = null;
let ultimoDibujo = -Infinity;
let ultimaZona = '';
let redibujos = 0;
let ultimoIdioma = '';

function aseguraDom(): boolean {
  if (typeof document === 'undefined') return false;
  aseguraEstiloInterfaz();
  if (caja && caja.isConnected && tituloEl && lienzo && ctx && leyendaEl) return true;
  const existente = document.getElementById('minimapa');
  if (existente) {
    caja = existente;
    tituloEl = existente.querySelector('.mm-titulo');
    lienzo = existente.querySelector('canvas');
    ctx = lienzo?.getContext('2d') ?? null;
    leyendaEl = existente.querySelector('.mm-leyenda');
    return Boolean(tituloEl && lienzo && ctx && leyendaEl);
  }
  const hud = document.getElementById('hud');
  if (!hud) return false;
  const el = document.createElement('aside');
  el.id = 'minimapa';
  el.hidden = true;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML =
    `<div class="mm-titulo"></div>` +
    `<canvas class="mm-lienzo" width="328" height="208"></canvas>` +
    `<div class="mm-leyenda"></div>`;
  hud.appendChild(el);
  caja = el;
  tituloEl = el.querySelector('.mm-titulo');
  lienzo = el.querySelector('canvas');
  ctx = lienzo?.getContext('2d') ?? null;
  leyendaEl = el.querySelector('.mm-leyenda');
  actualizaLeyenda();
  return Boolean(tituloEl && lienzo && ctx && leyendaEl);
}

function actualizaLeyenda(): void {
  if (!leyendaEl) return;
  const sal = textoInterfaz('interfaz.minimapa_salida');
  const pri = textoInterfaz('interfaz.minimapa_principal');
  const sec = textoInterfaz('interfaz.minimapa_secundaria');
  const cof = textoInterfaz('interfaz.minimapa_cofre');
  const abi = textoInterfaz('interfaz.minimapa_abierto');
  const npc = textoInterfaz('interfaz.minimapa_npc');
  const jef = textoInterfaz('interfaz.minimapa_jefe');
  const firma = `${sal}|${pri}|${sec}|${cof}|${abi}|${npc}|${jef}`;
  if (firma === ultimoIdioma) return;
  ultimoIdioma = firma;
  leyendaEl.innerHTML =
    `<span><i class="mm-ico salida"></i>${sal}</span>` +
    `<span><i class="mm-ico principal"></i>${pri}</span>` +
    `<span><i class="mm-ico secundaria"></i>${sec}</span>` +
    `<span>${SVG_COFRE_CERRADO}${cof}</span>` +
    `<span>${SVG_COFRE_ABIERTO}${abi}</span>` +
    `<span>${SVG_NPC}${npc}</span>` +
    `<span><i class="mm-ico jefe"></i>${jef}</span>`;
}

function dibujaCofre(c: CanvasRenderingContext2D, x: number, z: number, abierto: boolean): void {
  c.save();
  c.translate(x, z);
  if (abierto) {
    // Tapa levantada y hueca: se distingue de un vistazo del cerrado
    c.fillStyle = '#96805f';
    c.strokeStyle = '#0c0e14';
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(-4.0, -1.6);
    c.lineTo(-3.2, -4.1);
    c.lineTo(3.2, -4.1);
    c.lineTo(4.0, -1.6);
    c.closePath();
    c.fill();
    c.stroke();

    c.fillStyle = COLOR_COFRE_ABIERTO;
    c.fillRect(-3.8, -1.2, 7.6, 4.6);
    c.strokeRect(-3.8, -1.2, 7.6, 4.6);

    c.fillStyle = '#171310';
    c.fillRect(-2.8, -0.7, 5.6, 1.9);
  } else {
    // Cofre cerrado: tapa abombada y cierre dorado brillante
    c.fillStyle = '#c89444';
    c.strokeStyle = '#0c0e14';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-4.2, -0.8);
    c.quadraticCurveTo(-4.2, -3.6, 0, -3.6);
    c.quadraticCurveTo(4.2, -3.6, 4.2, -0.8);
    c.lineTo(4.2, 3.2);
    c.lineTo(-4.2, 3.2);
    c.closePath();
    c.fill();
    c.stroke();

    c.fillStyle = COLOR_COFRE_CERRADO;
    c.beginPath();
    c.moveTo(-3.6, -0.8);
    c.quadraticCurveTo(-3.6, -3.0, 0, -3.0);
    c.quadraticCurveTo(3.6, -3.0, 3.6, -0.8);
    c.closePath();
    c.fill();

    c.strokeStyle = '#0c0e14';
    c.lineWidth = 0.85;
    c.beginPath();
    c.moveTo(-4.2, -0.6);
    c.lineTo(4.2, -0.6);
    c.stroke();

    c.fillStyle = '#fff0bd';
    c.fillRect(-1.0, -1.5, 2.0, 2.1);
  }
  c.restore();
}

function dibujaNpc(c: CanvasRenderingContext2D, x: number, z: number, colorMision?: 'main' | 'side'): void {
  c.save();
  c.translate(x, z);
  if (colorMision) {
    c.strokeStyle = colorMision === 'main' ? COLOR_MISION_PRINCIPAL : COLOR_MISION_SECUNDARIA;
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(0, 0.2, 5.4, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = COLOR_NPC;
  c.strokeStyle = '#0c0e14';
  c.lineWidth = 0.9;
  c.beginPath();
  c.arc(0, -1.9, 2.0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.beginPath();
  c.arc(0, 3.1, 3.3, Math.PI, 0, false);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}

export function ocultaMinimapa(): void {
  if (caja && !caja.hidden) caja.hidden = true;
}

const DIST_JEFE_VISTA = 11;

function jefeEnCombate(e: LiveEnemy): boolean {
  return !e.pasiva && Boolean(e.awakenedVoiced || e.musicaSubjefe || e.hp < e.maxHp || e.phase > 1 || e.telegraph > 0 || e.ataque);
}

/** Casillas alcanzables sin atravesar muros agrietados (x), tapones (X) ni rocas selladas (V) aún sin abrir. */
function casillasVisiblesMaz(m: Mazmorra, px: number, pz: number): Uint8Array {
  const mapa = m.plano.mapa;
  const tapado = new Uint8Array(LADO * LADO);
  for (const p of m.piezas) {
    if (!p.hecha && (p.tipo === 'x' || p.tipo === 'X' || p.tipo === 'V')) {
      for (const [c, r] of p.celdas) tapado[r * LADO + c] = 1;
    }
  }
  const vis = new Uint8Array(LADO * LADO);
  const cola: number[] = [];
  const empuja = (c: number, r: number): void => {
    if (c < 0 || r < 0 || c >= LADO || r >= LADO) return;
    const ch = mapa[r]?.[c];
    if (!ch || ch === '#' || ch === ' ') return;
    const k = r * LADO + c;
    if (vis[k] || tapado[k]) return;
    vis[k] = 1;
    cola.push(k);
  };
  empuja(casilla(m.entrada[0]), casilla(m.entrada[1]));
  empuja(casilla(px), casilla(pz));
  for (let i = 0; i < cola.length; i++) {
    const k = cola[i], c = k % LADO, r = (k / LADO) | 0;
    empuja(c + 1, r);
    empuja(c - 1, r);
    empuja(c, r + 1);
    empuja(c, r - 1);
  }
  return vis;
}

/** Registra custodios y subjefes vistos en escena (sin romper partidas viejas). */
function apuntaJefesVistos(g: JuramentoGame): void {
  const px = g.playerGroup.position.x;
  const pz = g.playerGroup.position.z;
  const esMaz = Boolean(g.currentZone?.mazmorra);
  for (const e of g.enemies) {
    if (e.dead || (!e.arch.isBoss && !e.esSubjefe)) continue;
    const cercaYVisible = Math.hypot(e.x - px, e.z - pz) <= DIST_JEFE_VISTA && (!esMaz || g.lineaLibre(px, pz, e.x, e.z));
    if (!cercaYVisible && !jefeEnCombate(e)) continue;
    const lista = g.progress.jefesVistos ?? (g.progress.jefesVistos = []);
    if (!lista.includes(e.arch.kind)) lista.push(e.arch.kind);
  }
}

export function actualizaMinimapa(g: JuramentoGame, forzar = false): void {
  if (g.screen !== 'playing' || g.hud.isAcquisitionPopupOpen() || tutorialAbierto() || !g.currentZone) {
    ocultaMinimapa();
    return;
  }
  if (!aseguraDom() || !caja || !tituloEl || !lienzo || !ctx) return;

  apuntaJefesVistos(g);
  actualizaLeyenda();

  const zona = g.currentZone;
  const estabaOculto = caja.hidden;
  caja.hidden = false;

  const ahora = performance.now();
  const cambioZona = ultimaZona !== zona.id;
  if (!forzar && !estabaOculto && !cambioZona && ahora - ultimoDibujo < INTERVALO_MS) return;

  ultimoDibujo = ahora;
  ultimaZona = zona.id;
  redibujos++;
  caja.dataset.redibujos = String(redibujos);

  const nombreZona = ZONE_META[zona.id]?.name ?? zona.id;
  if (tituloEl.textContent !== nombreZona) tituloEl.textContent = nombreZona;
  caja.setAttribute('aria-label', textoInterfaz('interfaz.minimapa_aria', { p0: nombreZona }));

  const rect = lienzo.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(80, Math.round(rect.width || 164));
  const h = Math.max(56, Math.round(rect.height || 104));
  const pw = Math.round(w * dpr);
  const ph = Math.round(h * dpr);
  if (lienzo.width !== pw || lienzo.height !== ph) {
    lienzo.width = pw;
    lienzo.height = ph;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const b = zona.bounds;
  const pad = 10;
  const spanX = Math.max(1, b.maxX - b.minX);
  const spanZ = Math.max(1, b.maxZ - b.minZ);
  const esc = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
  const ox = w * 0.5 - ((b.minX + b.maxX) * 0.5) * esc;
  const oz = h * 0.5 - ((b.minZ + b.maxZ) * 0.5) * esc;
  const sx = (x: number) => ox + x * esc;
  const sz = (z: number) => oz + z * esc;

  // Área de la zona: en mazmorra dibuja las casillas visibles (sin secretos tras x/X/V); en exterior, su perímetro
  const visMaz = zona.mazmorra ? casillasVisiblesMaz(zona.mazmorra, g.playerGroup.position.x, g.playerGroup.position.z) : null;
  if (zona.mazmorra && visMaz) {
    const mapa = zona.mazmorra.plano.mapa;
    const tam = Math.max(1.5, CASILLA * esc + 0.35);
    ctx.fillStyle = 'rgba(205, 190, 158, 0.16)';
    for (let r = 0; r < mapa.length; r++) {
      const fila = mapa[r];
      for (let c = 0; c < fila.length; c++) {
        if (!visMaz[r * LADO + c]) continue;
        const tx = centro(c) - CASILLA * 0.5;
        const tz = centro(r) - CASILLA * 0.5;
        ctx.fillRect(sx(tx), sz(tz), tam, tam);
      }
    }
  } else {
    const x0 = sx(b.minX), z0 = sz(b.minZ);
    const rw = spanX * esc, rh = spanZ * esc;
    ctx.fillStyle = 'rgba(205, 190, 158, 0.08)';
    ctx.fillRect(x0, z0, rw, rh);
    ctx.strokeStyle = 'rgba(181, 147, 83, 0.34)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 + 0.5, z0 + 0.5, Math.max(1, rw - 1), Math.max(1, rh - 1));
  }

  // Obstáculos principales discretos (casas, pilares grandes)
  ctx.fillStyle = 'rgba(181, 147, 83, 0.16)';
  for (const col of zona.colliders) {
    if (col.r < 0.85) continue;
    if (visMaz && !visMaz[casilla(col.z) * LADO + casilla(col.x)]) continue;
    ctx.beginPath();
    ctx.arc(sx(col.x), sz(col.z), Math.max(1.5, col.r * esc), 0, Math.PI * 2);
    ctx.fill();
  }

  // Cofres visibles (los ocultos por la historia, tras x/X/V o helados sin derretir no se dibujan)
  if (zona.mazmorra && visMaz) {
    for (const p of zona.mazmorra.piezas) {
      if (p.tipo !== 'c') continue;
      if (!p.celdas.some(([c, r]) => visMaz[r * LADO + c])) continue;
      dibujaCofre(ctx, sx(p.x), sz(p.z), p.hecha);
    }
  }
  for (const inter of zona.interactables) {
    if (inter.esCofre) {
      dibujaCofre(ctx, sx(inter.x), sz(inter.z), Boolean(inter.cofreAbierto));
    } else if (inter.chestWeapon) {
      dibujaCofre(ctx, sx(inter.x), sz(inter.z), g.progress.unlockedWeapons.includes(inter.chestWeapon));
    }
  }

  // Misiones activas (colores del juego: dorada principal, azul secundaria)
  const tracked = g.rush ? [] : getTrackedQuests(g.progress);
  const portalMision = new Map<ZonePortal, 'main' | 'side'>();
  const npcMision = new Map<string, 'main' | 'side'>();
  const puntosMision: Array<{ x: number; z: number; tipo: 'main' | 'side' }> = [];

  for (const q of tracked) {
    const t = q.target(g.progress);
    const tipo = q.type === 'side' ? 'side' : 'main';
    if (t.zone === zona.id) {
      if (t.interactable) {
        const inter = zona.interactables.find((i) => i.id === t.interactable || i.dialogueId === t.interactable);
        if (inter) {
          if (inter.spritePath) {
            if (!npcMision.has(inter.id) || tipo === 'main') npcMision.set(inter.id, tipo);
          } else {
            puntosMision.push({ x: inter.x, z: inter.z, tipo });
          }
          continue;
        }
      }
      if (q.targetBossKind) {
        const jefe = g.enemies.find((e) => !e.dead && e.arch.kind === q.targetBossKind);
        if (jefe && (g.progress.jefesVistos ?? []).includes(jefe.arch.kind)) {
          puntosMision.push({ x: jefe.x, z: jefe.z, tipo });
          continue;
        }
      }
    } else {
      const directo = zona.portals.find((p) => p.targetZone === t.zone);
      if (directo) {
        if (!portalMision.has(directo) || tipo === 'main') portalMision.set(directo, tipo);
      } else {
        const origenSala = MAP_ROOMS[zona.id];
        const destinoSala = MAP_ROOMS[t.zone];
        if (origenSala && destinoSala && zona.portals.length > 0) {
          const dx = destinoSala.center.x - origenSala.center.x;
          const dy = destinoSala.center.y - origenSala.center.y;
          const len = Math.hypot(dx, dy) || 1;
          let mejor = zona.portals[0];
          let mejorPunto = -Infinity;
          for (const p of zona.portals) {
            const pLen = Math.hypot(p.x, p.z) || 1;
            const dot = (p.x * dx + p.z * dy) / (pLen * len);
            if (dot > mejorPunto) {
              mejorPunto = dot;
              mejor = p;
            }
          }
          if (!portalMision.has(mejor) || tipo === 'main') portalMision.set(mejor, tipo);
        }
      }
    }
  }

  // Salidas (portales)
  for (const p of zona.portals) {
    const abierto = p.gateId
      ? evaluateGateUnlocked(p.gateId, g.progress)
      : !p.requiresKeyItem || (g.progress.inventory[p.requiresKeyItem] ?? 0) > 0;
    const x = sx(p.x);
    const z = sz(p.z);
    const marca = portalMision.get(p);
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = marca === 'main' ? COLOR_MISION_PRINCIPAL : marca === 'side' ? COLOR_MISION_SECUNDARIA : abierto ? 'rgba(217, 192, 138, 0.35)' : 'rgba(130, 118, 108, 0.25)';
    ctx.strokeStyle = marca === 'main' ? '#fff6cf' : marca === 'side' ? '#d4ebff' : abierto ? '#e2c992' : '#7c7066';
    ctx.lineWidth = marca ? 1.4 : 1;
    const s = marca ? 3.8 : 3.0;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.strokeRect(-s, -s, s * 2, s * 2);
    ctx.restore();
  }

  // Personajes visibles en la zona (ocultando los de ruedo durante pelea de jefe)
  const bossActivo = g.hasActiveBoss();
  for (const inter of zona.interactables) {
    if (!inter.spritePath) continue;
    if (bossActivo && inter.isArenaNpc) continue;
    dibujaNpc(ctx, sx(inter.x), sz(inter.z), npcMision.get(inter.id));
  }

  // Marcadores de misión dentro de la zona (altares, jefes, objetos visibles)
  for (const m of puntosMision) {
    const x = sx(m.x);
    const z = sz(m.z);
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = m.tipo === 'main' ? COLOR_MISION_PRINCIPAL : COLOR_MISION_SECUNDARIA;
    ctx.strokeStyle = '#0c0e14';
    ctx.lineWidth = 1;
    ctx.fillRect(-3.6, -3.6, 7.2, 7.2);
    ctx.strokeRect(-3.6, -3.6, 7.2, 7.2);
    ctx.restore();
  }

  // Jefes y subjefes ya vistos (activos y vivos en esta zona)
  const vistos = new Set(g.progress.jefesVistos ?? []);
  for (const e of g.enemies) {
    if (e.dead || (!e.arch.isBoss && !e.esSubjefe)) continue;
    if (!vistos.has(e.arch.kind)) continue;
    const x = sx(e.x);
    const z = sz(e.z);
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#d95d52';
    ctx.strokeStyle = '#f0cfa0';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-4.1, -4.1, 8.2, 8.2);
    ctx.strokeRect(-4.1, -4.1, 8.2, 8.2);
    ctx.restore();
  }

  // Sela: flecha pequeña y clara hacia donde mira
  const px = sx(g.playerGroup.position.x);
  const pz = sz(g.playerGroup.position.z);
  const ang = Math.atan2(g.playerFacing.y, g.playerFacing.x);
  ctx.save();
  ctx.translate(px, pz);
  ctx.rotate(ang);
  ctx.fillStyle = '#f7f3e8';
  ctx.strokeStyle = '#0a0c12';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(5.2, 0);
  ctx.lineTo(-3.6, -3.4);
  ctx.lineTo(-1.8, 0);
  ctx.lineTo(-3.6, 3.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
