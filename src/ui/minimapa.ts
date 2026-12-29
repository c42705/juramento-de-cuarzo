import { ZONE_META } from '../data/narrative';
import { CASILLA } from '../data/mazmorras';
import { getTrackedQuests } from '../data/quests';
import { evaluateGateUnlocked, MAP_ROOMS } from '../world/mapData';
import { centro } from '../world/zonas/plano';
import type { ZonePortal } from '../world/zones';
import type { JuramentoGame } from '../main';
import { tutorialAbierto } from './tutorial';
import { aseguraEstiloBorrador, borradorActivo, textoBorrador } from './borrador';

const INTERVALO_MS = 200; // máximo 5 redibujos por segundo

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
  aseguraEstiloBorrador();
  if (caja && caja.isConnected && tituloEl && lienzo && ctx && leyendaEl) return true;
  const existente = document.getElementById('borrador-minimapa');
  if (existente) {
    caja = existente;
    tituloEl = existente.querySelector('.bm-titulo');
    lienzo = existente.querySelector('canvas');
    ctx = lienzo?.getContext('2d') ?? null;
    leyendaEl = existente.querySelector('.bm-leyenda');
    return Boolean(tituloEl && lienzo && ctx && leyendaEl);
  }
  const hud = document.getElementById('hud');
  if (!hud) return false;
  const el = document.createElement('aside');
  el.id = 'borrador-minimapa';
  el.hidden = true;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML =
    `<div class="bm-titulo"></div>` +
    `<canvas class="bm-lienzo" width="288" height="196"></canvas>` +
    `<div class="bm-leyenda"></div>`;
  hud.appendChild(el);
  caja = el;
  tituloEl = el.querySelector('.bm-titulo');
  lienzo = el.querySelector('canvas');
  ctx = lienzo?.getContext('2d') ?? null;
  leyendaEl = el.querySelector('.bm-leyenda');
  actualizaLeyenda();
  return Boolean(tituloEl && lienzo && ctx && leyendaEl);
}

function actualizaLeyenda(): void {
  if (!leyendaEl) return;
  const sal = textoBorrador('borrador.minimapa_salida');
  const mis = textoBorrador('borrador.minimapa_mision');
  const jef = textoBorrador('borrador.minimapa_jefe');
  const firma = `${sal}|${mis}|${jef}`;
  if (firma === ultimoIdioma) return;
  ultimoIdioma = firma;
  leyendaEl.innerHTML =
    `<span><i class="bm-ico salida"></i>${sal}</span>` +
    `<span><i class="bm-ico mision"></i>${mis}</span>` +
    `<span><i class="bm-ico jefe"></i>${jef}</span>`;
}

export function ocultaMinimapa(): void {
  if (!borradorActivo('minimapa')) return;
  if (caja && !caja.hidden) caja.hidden = true;
}

/** Registra custodios y subjefes vistos en escena (sin romper partidas viejas). */
function apuntaJefesVistos(g: JuramentoGame): void {
  const px = g.playerGroup.position.x;
  const pz = g.playerGroup.position.z;
  for (const e of g.enemies) {
    if (e.dead || (!e.arch.isBoss && !e.esSubjefe)) continue;
    if (Math.hypot(e.x - px, e.z - pz) > 20 && e.pasiva) continue;
    const lista = g.progress.jefesVistos ?? (g.progress.jefesVistos = []);
    if (!lista.includes(e.arch.kind)) lista.push(e.arch.kind);
  }
}

export function actualizaMinimapa(g: JuramentoGame, forzar = false): void {
  if (!borradorActivo('minimapa')) return;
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
  caja.setAttribute('aria-label', textoBorrador('borrador.minimapa_aria', { p0: nombreZona }));

  const rect = lienzo.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(80, Math.round(rect.width || 144));
  const h = Math.max(56, Math.round(rect.height || 98));
  const pw = Math.round(w * dpr);
  const ph = Math.round(h * dpr);
  if (lienzo.width !== pw || lienzo.height !== ph) {
    lienzo.width = pw;
    lienzo.height = ph;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const b = zona.bounds;
  const pad = 9;
  const spanX = Math.max(1, b.maxX - b.minX);
  const spanZ = Math.max(1, b.maxZ - b.minZ);
  const esc = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
  const ox = w * 0.5 - ((b.minX + b.maxX) * 0.5) * esc;
  const oz = h * 0.5 - ((b.minZ + b.maxZ) * 0.5) * esc;
  const sx = (x: number) => ox + x * esc;
  const sz = (z: number) => oz + z * esc;

  // Área de la zona: en mazmorra dibuja las casillas transitables; en exterior, su perímetro
  if (zona.mazmorra) {
    const mapa = zona.mazmorra.plano.mapa;
    const tam = Math.max(1.5, CASILLA * esc + 0.35);
    ctx.fillStyle = 'rgba(205, 190, 158, 0.16)';
    for (let r = 0; r < mapa.length; r++) {
      const fila = mapa[r];
      for (let c = 0; c < fila.length; c++) {
        const ch = fila[c];
        if (ch === '#' || ch === ' ') continue;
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
    ctx.beginPath();
    ctx.arc(sx(col.x), sz(col.z), Math.max(1.5, col.r * esc), 0, Math.PI * 2);
    ctx.fill();
  }

  // Salidas (portales)
  const tracked = g.rush ? [] : getTrackedQuests(g.progress);
  const portalMision = new Map<ZonePortal, 'main' | 'side'>();
  const puntosMision: Array<{ x: number; z: number; tipo: 'main' | 'side' }> = [];

  for (const q of tracked) {
    const t = q.target(g.progress);
    const tipo = q.type === 'side' ? 'side' : 'main';
    if (t.zone === zona.id) {
      if (t.interactable) {
        const inter = zona.interactables.find((i) => i.id === t.interactable || i.dialogueId === t.interactable);
        if (inter) {
          puntosMision.push({ x: inter.x, z: inter.z, tipo });
          continue;
        }
      }
      if (q.targetBossKind) {
        const jefe = g.enemies.find((e) => !e.dead && e.arch.kind === q.targetBossKind);
        if (jefe) {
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
    ctx.fillStyle = marca === 'main' ? '#ecca86' : marca === 'side' ? '#86b8e0' : abierto ? 'rgba(217, 192, 138, 0.35)' : 'rgba(130, 118, 108, 0.25)';
    ctx.strokeStyle = marca === 'main' ? '#fff3cf' : marca === 'side' ? '#c8e4ff' : abierto ? '#e2c992' : '#7c7066';
    ctx.lineWidth = marca ? 1.5 : 1;
    const s = marca ? 3.8 : 3.0;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.strokeRect(-s, -s, s * 2, s * 2);
    ctx.restore();
  }

  // Marcadores de misión dentro de la zona
  for (const m of puntosMision) {
    const x = sx(m.x);
    const z = sz(m.z);
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = m.tipo === 'main' ? '#ecca86' : '#86b8e0';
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
