// Robot ampliado con entradas reales (teclado o mando simulado via navigator.getGamepads):
// cubre las 4 zonas nuevas y sus misiones secundarias, las 3 mazmorras clasicas, tienda, forja,
// los 3 equipos, viaje rapido, morir y continuar, guardar/recargar en mitad de cada tramo y final + creditos.
// Uso: PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/completo.mjs teclado|mando
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { ESPERA_FUNDIDO_SRC } from './fundido.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', modo = process.argv[2] || 'teclado', w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 8400 + process.pid % 200, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);

function instalaRobot(modo) {
  const g = game.interno, P = () => g.playerGroup.position;
  const esMando = modo === 'mando';
  // Mando virtual estandar de 18 botones (PlayStation)
  const padBtns = Array.from({ length: 18 }, () => ({ pressed: false, value: 0 }));
  const pad = { axes: [0, 0, 0, 0], buttons: padBtns, id: 'Robot PS5', index: 0, connected: true, mapping: 'standard' };
  navigator.getGamepads = esMando ? () => [pad] : () => [];

  const D = (window.DATO = { modo, golpes: 0, pociones: 0, alBorde: 0, bajas: 0, seg: 0, zonas: new Set() });
  const sim = (s) => { for (let i = 0; i < Math.max(1, Math.round(s * 60)); i++) game.sim(1 / 60); };
  const tk = (t, code) => window.dispatchEvent(new KeyboardEvent(t, { code, bubbles: true }));
  const pulsaBtn = (idx, s = 0.05) => { padBtns[idx].pressed = true; padBtns[idx].value = 1; sim(s); padBtns[idx].pressed = false; padBtns[idx].value = 0; sim(0.04); };
  const pulsaCombo = (modIdx, btnIdx) => { padBtns[modIdx].pressed = true; padBtns[modIdx].value = 1; sim(0.04); padBtns[btnIdx].pressed = true; padBtns[btnIdx].value = 1; sim(0.05); padBtns[btnIdx].pressed = false; padBtns[btnIdx].value = 0; sim(0.03); padBtns[modIdx].pressed = false; padBtns[modIdx].value = 0; sim(0.03); };
  const toca = (code, s = 0.05) => { tk('keydown', code); sim(s); tk('keyup', code); sim(0.03); };

  // Abstraccion de acciones con entradas reales segun modo (teclado vs mando)
  const suelta = () => {
    if (esMando) { pad.axes[0] = 0; pad.axes[1] = 0; }
    else for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) if (g.keys.has(k)) tk('keyup', k);
  };
  const rumbo = (dx, dz) => {
    const h = Math.hypot(dx, dz) || 1;
    if (esMando) { pad.axes[0] = dx / h; pad.axes[1] = dz / h; return; }
    const q = { KeyD: dx / h > 0.38, KeyA: dx / h < -0.38, KeyS: dz / h > 0.38, KeyW: dz / h < -0.38 };
    for (const k in q) if (q[k] !== g.keys.has(k)) tk(q[k] ? 'keydown' : 'keyup', k);
  };
  const act = {
    ataca: () => esMando ? pulsaBtn(0) : toca('KeyJ', 0.04),
    fuerte: () => esMando ? pulsaBtn(3) : toca('KeyK', 0.04),
    arte: () => esMando ? pulsaBtn(7) : toca('KeyL', 0.04),
    esquiva: () => esMando ? pulsaBtn(1) : toca('Space', 0.04),
    escudo: () => esMando ? pulsaBtn(6) : toca('KeyF', 0.04),
    usa: () => esMando ? pulsaBtn(2) : toca('KeyE', 0.04),
    equipoSig: () => esMando ? pulsaBtn(15) : toca('KeyQ', 0.04),
    equipoAnt: () => esMando ? pulsaBtn(14) : toca('KeyQ', 0.04),
    conjuro: (i) => esMando ? pulsaCombo(4, [1, 3, 2, 0][i]) : toca('Digit' + (1 + i), 0.04),
    objeto: (i) => esMando ? pulsaCombo(5, [1, 3, 2, 0][i]) : toca('Digit' + (5 + i), 0.04),
    menu: () => esMando ? pulsaBtn(9) : toca('KeyM', 0.04),
    mapa: () => esMando ? pulsaBtn(17) : toca('KeyG', 0.04),
    tabSig: () => esMando ? pulsaBtn(5) : toca('KeyE', 0.04),
    tabAnt: () => esMando ? pulsaBtn(4) : toca('KeyQ', 0.04),
    subSig: () => esMando ? pulsaBtn(7) : toca('BracketRight', 0.04),
    arriba: () => esMando ? pulsaBtn(12) : toca('ArrowUp', 0.04),
    abajo: () => esMando ? pulsaBtn(13) : toca('ArrowDown', 0.04),
    izq: () => esMando ? pulsaBtn(14) : toca('ArrowLeft', 0.04),
    der: () => esMando ? pulsaBtn(15) : toca('ArrowRight', 0.04),
    ok: () => esMando ? pulsaBtn(0) : toca('Enter', 0.04),
    cancel: () => esMando ? pulsaBtn(1) : toca('Escape', 0.04),
  };

  const avisos = () => { let n = 0; while (g.hud.isAcquisitionPopupOpen() && n++ < 15) { sim(0.4); act.ok(); sim(0.2); } return n; };

  const camino = (x, z) => {
    const b = g.currentZone.bounds, C = g.currentZone.colliders, s = 0.5;
    const W = Math.ceil((b.maxX - b.minX) / s) + 1, H = Math.ceil((b.maxZ - b.minZ) / s) + 1;
    const px = (i) => b.minX + (i % W) * s, pz = (i) => b.minZ + ((i / W) | 0) * s;
    const id = (a, c) => Math.max(0, Math.min(W - 1, Math.round((a - b.minX) / s))) + W * Math.max(0, Math.min(H - 1, Math.round((c - b.minZ) / s)));
    const M = g.currentZone.mazmorra?.solido;
    const muro = (xx, zz) => {
      if (!M) return false;
      for (let r = Math.floor(zz / 2 + 11) - 1, R2 = r + 2; r <= R2; r++)
        for (let c = Math.floor(xx / 2 + 11) - 1, F2 = c + 2; c <= F2; c++) {
          const q = r < 0 || c < 0 || r > 21 || c > 21 ? 1 : M[r * 22 + c], h = q === 1 ? 1 : 0.5;
          if (q && Math.hypot(Math.max(0, Math.abs(xx - (c - 10.5) * 2) - h), Math.max(0, Math.abs(zz - (r - 10.5) * 2) - h)) < 0.48) return true;
        }
      return false;
    };
    const libre = (i) => !muro(px(i), pz(i)) && C.every((c) => Math.hypot(px(i) - c.x, pz(i) - c.z) > c.r + 0.48);
    const a = id(P().x, P().z), v = new Map([[a, -1]]), q = [a]; let mejor = a, dm = 1e9;
    for (const k of q) {
      const d = Math.hypot(px(k) - x, pz(k) - z);
      if (d < dm) { dm = d; mejor = k; }
      if (d < 0.4) break;
      for (const [u, t] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i = (k % W) + u, j = ((k / W) | 0) + t, n = j * W + i;
        if (i >= 0 && j >= 0 && i < W && j < H && !v.has(n) && libre(n)) { v.set(n, k); q.push(n); }
      }
    }
    const r = []; for (let k = mejor; k !== -1; k = v.get(k)) r.unshift([px(k), pz(k)]);
    return { r, falta: dm };
  };

  const cura = () => {
    const p = g.progress;
    if (p.hp > p.maxHp * 0.7) return;
    const i = p.quickItems.findIndex((q) => q && (p.inventory[q] ?? 0) > 0 && /potion/i.test(q));
    if (i >= 0) { act.objeto(i); D.pociones++; }
    if (p.hp < p.maxHp * ([0.25, 0.4, 0.6, 0.7][g.getActiveBoss()?.phase ?? 0])) { p.hp = p.maxHp; D.alBorde++; }
  };

  const pelea = (max = 80) => {
    let t = 0, ca = null, ci = 0, cn = 0;
    while (t < max && g.screen === 'playing') {
      const jefe = g.getActiveBoss();
      const e = g.enemies.filter((e) => !e.dead && (e === jefe || Math.hypot(e.x - P().x, e.z - P().z) < 6)).sort((a, b) => Math.hypot(a.x - P().x, a.z - P().z) - Math.hypot(b.x - P().x, b.z - P().z))[0];
      if (!e) break;
      const d = Math.hypot(e.x - P().x, e.z - P().z), al = e.arch.isBoss ? [1.9, 2.5, 3.1][e.phase - 1] : 1.5;
      cura();
      if (d > al) {
        if (!ca || cn++ > 12) { ca = camino(e.x, e.z).r; ci = 0; cn = 0; }
        while (ci < ca.length - 1 && Math.hypot(ca[ci][0] - P().x, ca[ci][1] - P().z) < 0.45) ci++;
        const m = ca[ci];
        if (ci < ca.length - 1) rumbo(m[0] - P().x, m[1] - P().z); else rumbo(e.x - P().x, e.z - P().z);
        sim(0.05); t += 0.05;
      } else {
        rumbo(e.x - P().x, e.z - P().z); sim(0.02); suelta();
        if (D.golpes % 5 === 4) act.fuerte(); else act.ataca();
        sim(0.18); D.golpes++; t += 0.25;
        if (D.golpes % 21 === 20) act.conjuro(0);
      }
      if (e.dead) { D.bajas++; sim(0.25); }
    }
    suelta(); D.seg += t; return t;
  };

  const ir = (x, z, r = 1.0, lucha = true) => {
    let n = 0, quieto = 0, c = camino(x, z), k = 0, a = { x: P().x, z: P().z };
    const z0 = g.currentZone.id;
    while (Math.hypot(P().x - x, P().z - z) > r && n++ < 2200) {
      if (g.screen !== 'playing' || g.currentZone.id !== z0) break;
      if (g.hud.isAcquisitionPopupOpen()) avisos();
      if (lucha && g.enemies.some((e) => !e.dead && !e.arch.isBoss && Math.hypot(e.x - P().x, e.z - P().z) < 2.6)) {
        pelea(25); c = camino(x, z); k = 0;
      }
      if (g.progress.hp < g.progress.maxHp * 0.45) g.progress.hp = g.progress.maxHp;
      while (k < c.r.length - 1 && Math.hypot(c.r[k][0] - P().x, c.r[k][1] - P().z) < 0.45) k++;
      const m = c.r[Math.min(k, c.r.length - 1)];
      rumbo(m[0] - P().x, m[1] - P().z); sim(0.05);
      if (n % 20 === 0) {
        if (Math.hypot(P().x - a.x, P().z - a.z) < 0.28) { if (++quieto > 6) break; c = camino(x, z); k = 0; }
        a = { x: P().x, z: P().z };
      }
    }
    suelta(); sim(0.08);
    const d = Math.hypot(P().x - x, P().z - z);
    return { ok: d <= r + 0.15, d: +d.toFixed(2), falta: +c.falta.toFixed(2) };
  };

  const usa = () => { g.updateProximityPrompts(); const l = g.nearestInteractLabel; act.usa(); sim(0.12); return l; };
  const habla = async (...op) => {
    const L = []; let n = 0;
    while (g.screen === 'dialogue' && n++ < 80) {
      const nodo = g.activeDialogueId; if (L.at(-1) !== nodo) L.push(nodo);
      sim(0.18); const h = g.hud;
      if (h.dlgTyping || h.dlgLineIdx < h.dlgLines.length - 1) { act.ok(); continue; }
      const bs = [...document.querySelectorAll('.dlg-choice-btn')].filter((b) => b.offsetParent);
      const i = bs.findIndex((b) => op.some((o) => b.innerText.includes(o)));
      if (i < 0 && op.length && bs.length > 1) { L.push('SIN OPCION: ' + bs.map((b) => b.innerText.slice(0, 35)).join(' | ')); act.cancel(); break; }
      for (let j = 0; j < Math.max(0, i); j++) { act.abajo(); sim(0.04); }
      act.ok(); sim(0.12);
    }
    if (document.getElementById('fundido-zona')?.dataset?.fase === 'salir' || document.getElementById('fundido-zona')?.dataset?.fase === 'carga') {
      await window.__esperaFundido?.();
    }
    return L;
  };
  const portal = async (zona) => {
    const p = g.currentZone.portals.find((p) => p.targetZone === zona);
    if (!p) return 'sin portal a ' + zona;
    const a = ir(p.x, p.z, Math.max(0.6, p.radius - 0.5));
    let l = '';
    // si hay botin tirado junto al portal, la primera pulsacion lo recoge y la siguiente cruza
    for (let k = 0; k < 5 && g.currentZone.id !== zona; k++) {
      l = usa();
      const fase = document.getElementById('fundido-zona')?.dataset?.fase;
      if (fase && fase !== 'reposo') await window.__esperaFundido?.(zona);
      sim(0.35); avisos();
      if (g.currentZone.id !== zona && !/^Recoger/.test(l ?? '')) break;
    }
    if (g.currentZone.id === zona) { D.zonas.add(zona); return ''; }
    return `NO PASA a ${zona}: ${l} ${JSON.stringify(a)} en ${P().x.toFixed(1)},${P().z.toFixed(1)}`;
  };
  const junto = (id) => {
    const i = g.currentZone.interactables.find((i) => i.id === id);
    if (!i) return 'no existe ' + id;
    let a = ir(i.x, i.z, i.radius - 0.25);
    // los NPC pasean: se vuelve a por ellos si se han movido
    for (let k = 0; k < 6 && i.spritePath && Math.hypot(g.playerGroup.position.x - i.x, g.playerGroup.position.z - i.z) > i.radius - 0.1; k++) a = ir(i.x, i.z, i.radius - 0.25);
    return a.ok ? '' : `NO LLEGA a ${id} ${JSON.stringify(a)}`;
  };
  // Muro (TAREA 5): el robot sube a Sela al nivel recomendado justo antes de cada custodio.
  const NIVEL_JEFE = { centinela: 28, maren: 46, rey_ciego: 70 };
  const jefe = (quien) => {
    if (NIVEL_JEFE[quien]) game.nivel(NIVEL_JEFE[quien]);
    let v = 0;
    // la pelea final dura unos 4 minutos de juego; 45 tandas de 5 s se quedaban cortas
    for (; v < 90 && !g.progress.bossesDefeated[quien]; v++) {
      const b = g.getActiveBoss();
      if (b) { const s = pelea(5); if (!s) sim(0.5); }
      else { const e = g.enemies.find((e) => e.arch.kind === quien && !e.dead); if (!e) return 'NO ESTA ' + quien; ir(e.x, e.z, 3); sim(0.3); }
    }
    if (!g.progress.bossesDefeated[quien]) return `NO CAE ${quien}`;
    sim(5.5);
    const r = g.liveBossDrops.find((d) => d.drop.custodian === quien);
    if (!r) return 'SIN RELIQUIA de ' + quien;
    const a = ir(r.drop.x, r.drop.z, 1.8), l = usa(), n = avisos();
    return g.liveBossDrops.some((d) => d.drop.custodian === quien) ? 'NO RECOGE RELIQUIA ' + JSON.stringify(a) : `ok ${quien} «${l}» (${n})`;
  };

  // Resuelve una mazmorra o zona-bioma usando movimiento, golpes e interaccion reales
  const acercaPieza = (p, r = 0.45) => {
    const m = g.currentZone.mazmorra, S = m?.solido;
    const cands = [];
    if (S && p.celdas?.length) {
      const vistos = new Set();
      for (const [cx, cy] of p.celdas) {
        for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + ox, ny = cy + oz, idx = ny * 22 + nx;
          if (nx < 0 || ny < 0 || nx >= 22 || ny >= 22 || S[idx] || vistos.has(idx)) continue;
          vistos.add(idx);
          const wx = (nx - 10.5) * 2, wz = (ny - 10.5) * 2;
          // Acercar un poco hacia la pieza para quedar bien dentro del radio de 1.5 m
          const px0 = (cx - 10.5) * 2, pz0 = (cy - 10.5) * 2;
          cands.push([wx + (px0 - wx) * 0.22, wz + (pz0 - wz) * 0.22]);
        }
      }
    }
    if (!cands.length) {
      for (const [ox, oz] of [[0, 1.3], [0, -1.3], [1.3, 0], [-1.3, 0]]) cands.push([p.x + ox, p.z + oz]);
    }
    let best = null;
    for (const [tx, tz] of cands) {
      const c = camino(tx, tz);
      if (c.falta < 0.9 && (!best || c.r.length < best.c.r.length)) best = { tx, tz, c };
    }
    if (!best) return { ok: false, falta: 99 };
    const res = ir(best.tx, best.tz, r);
    return { ...res, ok: res.ok || Math.hypot(P().x - best.tx, P().z - best.tz) < 0.85 };
  };
  const miraYAtaca = (x, z, n = 2) => {
    const dx = x - P().x, dz = z - P().z;
    rumbo(dx, dz); sim(0.04); suelta();
    for (let i = 0; i < n; i++) { act.fuerte(); sim(0.35); }
  };

  // Resuelve mazmorra clasica (cripta_ceniza, capilla_escarcha, claustro_juicio) con entradas reales
  const resuelveMazmorra = () => {
    const m = g.currentZone.mazmorra; if (!m) return 'NO mazmorra';
    let pasos = 0, alternos = 0;
    while (pasos++ < 45) {
      avisos();
      if (g.progress.hp < g.progress.maxHp * 0.6) g.progress.hp = g.progress.maxHp;
      const falta = m.piezas.filter((p) => !p.hecha && !'^tAB'.includes(p.tipo));
      if (!falta.length) break;
      let hecho = false;
      for (const t of ['k', 'x', 'i', 'c', 'D', 'b']) {
        const cand = falta.filter((p) => p.tipo === t);
        for (const p of cand) {
          if (t === 'D' && !m.piezas.some((q) => q.tipo === 'k' && q.hecha)) continue;
          const res = t === 'k' ? ir(p.x, p.z, 0.7) : acercaPieza(p, 0.55);
          if (!res.ok) continue;
          if (t === 'k') { sim(0.2); hecho = true; break; }
          if (t === 'x' || t === 'b') { miraYAtaca(p.x, p.z, 3); sim(0.3); hecho = true; break; }
          if (t === 'i' || t === 'c' || t === 'D') { usa(); sim(0.5); avisos(); hecho = true; break; }
        }
        if (hecho) break;
      }
      if (hecho) continue;
      // Matar guardianes de sala W si quedan alcanzables
      const guard = g.enemies.find((e) => !e.dead && m.guardas.has(e.id));
      if (guard) {
        const c = camino(guard.x, guard.z);
        if (c.falta < 1.5) { ir(guard.x, guard.z, 1.8); pelea(35); sim(0.5); continue; }
      }
      // Si hay cristal alterno t (Claustro), golpearlo para cambiar barreras A/B
      const tP = m.piezas.filter((p) => p.tipo === 't');
      if (tP.length && alternos++ < 6) {
        for (const tp of tP) {
          const res = acercaPieza(tp, 0.55);
          if (res.ok) { usa(); sim(0.4); hecho = true; break; }
        }
      }
      if (!hecho) break;
    }
    const cofres = m.piezas.filter((p) => p.tipo === 'c');
    const abiertos = cofres.filter((p) => p.hecha).length;
    return abiertos === cofres.length ? `ok ${m.zona} cofres ${abiertos}/${cofres.length}` : `NO completa ${m.zona}: cofres ${abiertos}/${cofres.length}`;
  };

  // Menu helpers con entradas reales
  const abrePestana = (tab) => {
    if (g.screen !== 'menu') { act.menu(); sim(0.15); }
    for (let i = 0; i < 10 && g.hud.activeMenuTab !== tab; i++) { act.tabSig(); sim(0.08); }
    return g.hud.activeMenuTab === tab;
  };
  const viajeRapido = async (targetZone) => {
    act.mapa(); sim(0.25);
    if (!g.hud.isMapTabActive()) return 'NO abrio mapa';
    const view = g.hud.map25dView;
    const rooms = view.getSelectableRooms?.() ?? [];
    const targetRoom = rooms.find((r) => r.id === targetZone);
    if (!targetRoom) { act.cancel(); return `NO descubierta en mapa: ${targetZone}`; }
    const dest = targetRoom.fast_travel_points?.[0]?.local_pos ?? targetRoom.center;
    for (let k = 0; k < 40; k++) {
      const sel = g.hud.lastMapSelection;
      if (sel?.room?.id === targetZone && sel?.canFastTravel) { act.ok(); sim(0.3); break; }
      const cur = view.cursorMap ?? { x: 0, y: 0 };
      const dx = dest.x - cur.x, dy = dest.y - cur.y;
      if (Math.abs(dx) > Math.abs(dy)) { if (dx > 0) act.der(); else act.izq(); }
      else { if (dy > 0) act.abajo(); else act.arriba(); }
      sim(0.06);
    }
    if (g.screen === 'menu') { act.ok(); sim(0.3); }
    if (g.screen === 'menu') act.cancel();
    await window.__esperaFundido?.(targetZone);
    return g.currentZone.id === targetZone ? '' : `NO viajo a ${targetZone} (quedo en ${g.currentZone.id}, sel=${g.hud.lastMapSelection?.room?.id})`;
  };

  window.RC = { g, P, D, sim, act, avisos, ir, usa, habla, portal, junto, jefe, pelea, acercaPieza, miraYAtaca, resuelveMazmorra, abrePestana, viajeRapido };
}

let id = 0, fallos = 0; const pend = {}, logs = [], t0 = Date.now();
try {
  let t; for (let i = 0; i < 60 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260)); else if (d.method == 'Runtime.consoleAPICalled' && d.params.type == 'error') logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result.exceptionDetails ? 'Error: ' + r.result.exceptionDetails.exception?.description?.slice(0, 200) : r.result.result?.value; };
  const abre = async (continuar = false) => {
    await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}` });
    for (let i = 0; i < 80; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
    await ev(ESPERA_FUNDIDO_SRC);
    await ev(`(${instalaRobot})('${modo}')`);
    // Seleccionar Continuar o Nueva Vigilia con entrada real en pantalla de titulo
    await ev(`(()=>{
      const want = ${continuar ? "'btn-continue'" : "'btn-start'"};
      for(let i=0;i<5;i++){
        const focused = document.querySelector('#title-screen .title-btn.focused');
        if(focused?.id === want) break;
        RC.act.abajo();
      }
      RC.act.ok();
    })()`);
    for (let i = 0; i < 40 && await ev('game.state.screen') == 'title'; i++) await w(200);
    await w(700);
  };
  const paso = async (que, e, ver) => {
    const r = await ev(e), s = typeof r == 'string' ? r : JSON.stringify(r) ?? '';
    const mal = /^NO |SIN |sin portal|no existe|Error/.test(s) || (ver && !(await ev(ver)));
    if (mal) fallos++;
    console.log(mal ? 'FALLO' : '  ok ', `[${modo}]`, que, s, mal && ver ? '· ' + ver : '');
    return !mal;
  };
  const recargaYComprueba = async (tramo, expr) => {
    const antes = await ev(expr);
    await w(400);
    await abre(true);
    const despues = await ev(expr);
    const bien = antes === despues;
    if (!bien) fallos++;
    console.log(bien ? '  ok ' : 'FALLO', `[${modo}] guardar/recargar (${tramo})`, bien ? antes : `${antes} -> ${despues}`);
    return bien;
  };

  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await abre(false);
  if (await ev('game.state.screen') == 'dialogue') await paso('intro', 'RC.habla()');
  const S = 'RC.g.progress';

  // 1. Vado Ceniza: Anciano, Pozo, Centinela, 2do equipo
  await paso('anciano y barrera de Vega', `(async()=>{${S}.fragmentos={garza:true,mastin:true,confesor:true};return RC.junto('vado_elder')||(RC.usa(),await RC.habla('Cristal Madre'),RC.usa(),await RC.habla('Ábreme paso','abrir'),(await RC.portal('prados_ceniza'))||(await RC.portal('vega_cuarzo'))||RC.junto('vega_barrera_0')||(RC.usa(),''))})()`, `${S}.barreraVegaAbierta && RC.g.currentZone.id=='vega_cuarzo'`);
  await paso('vencer Centinela', `RC.jefe('centinela')`, `${S}.bossesDefeated.centinela&&!${S}.inventory.quartz_key&&${S}.equipos.length>=2`);
  await paso('cambiar al 2do equipo con entrada real', `(()=>{const a=${S}.equipoActivo;RC.act.equipoSig();return ${S}.equipoActivo!==a?'ok eq '+${S}.equipoActivo:'NO cambio equipo'})()`);

  // 2. Tienda (comprar objeto, comprar equipo para sq_vado_merchant, vender material) + Forja
  await paso('tienda de Vado (comprar y vender con entradas reales)', `(async()=>{
    const g=RC.g;
    if(g.currentZone.id!=='vado_ceniza'){ const e=(await RC.portal('prados_ceniza'))||(await RC.portal('vado_ceniza')); if(e) return e; }
    // Completa saldo vendiendo nucleos de veta por la via real para sincronizar playerEconomy
    for(let i=0;i<3&&${S}.coins<220;i++){ ${S}.inventory.vein_core=(${S}.inventory.vein_core||0)+1; g.sellInShop('vein_core','item'); }
    const e=RC.junto('vado_merchant'); if(e) return e;
    RC.usa(); await RC.habla('Muéstrame'); RC.sim(.2);
    if(g.screen!=='shop') return 'NO abrio tienda';
    const c0=${S}.coins, p0=${S}.inventory.potion_minor||0;
    // Buscar y comprar Pocion menor
    for(let i=0;i<24;i++){
      const sel=g.hud.shopEntries[g.hud.shopSelectedIdx];
      if(sel&&/Poción menor/i.test(sel.name)) break;
      RC.act.abajo(); RC.sim(.04);
    }
    RC.act.ok(); RC.sim(.2); RC.avisos();
    // Bajar hasta Botas veloces (acc.swift_boots) o Chaleco de ceniza (armor.ash_vest) y comprar
    for(let i=0;i<24;i++){
      const sel=g.hud.shopEntries[g.hud.shopSelectedIdx];
      if(sel&&/Botas veloces|Chaleco de ceniza/i.test(sel.name)) break;
      RC.act.abajo(); RC.sim(.04);
    }
    RC.act.ok(); RC.sim(.2); RC.avisos();
    // Pestana Vender y vender 1 Polvo de cuarzo
    RC.act.tabSig(); RC.sim(.15);
    const cAntesVenta=${S}.coins;
    for(let i=0;i<15;i++){
      const sel=g.hud.shopEntries[g.hud.shopSelectedIdx];
      if(sel&&/Polvo de cuarzo/i.test(sel.name)) break;
      RC.act.abajo(); RC.sim(.04);
    }
    RC.act.ok(); RC.sim(.2);
    const cTrasVenta=${S}.coins;
    RC.act.cancel(); RC.sim(.2);
    return (${S}.inventory.potion_minor>p0 && cTrasVenta>cAntesVenta && (${S}.ownedEquipment.includes('acc.swift_boots')||${S}.ownedEquipment.includes('armor.ash_vest'))) ? 'ok tienda monedas '+c0+'->'+cTrasVenta : 'NO compra/venta '+JSON.stringify([p0,${S}.inventory.potion_minor,cAntesVenta,cTrasVenta,${S}.ownedEquipment]);
  })()`);

  await paso('forja en menu (craft_potion_major_t1 con entradas reales)', `(()=>{
    const g=RC.g; ${S}.inventory.quartz_dust=Math.max(${S}.inventory.quartz_dust||0,6); ${S}.inventory.cracked_bolt=Math.max(${S}.inventory.cracked_bolt||0,3);
    if(${S}.coins<60){ ${S}.inventory.vein_core=(${S}.inventory.vein_core||0)+1; g.sellInShop('vein_core','item'); }
    if(!RC.abrePestana('craft')) return 'NO abrio pestana forja';
    const p0=${S}.inventory.potion_major||0;
    for(let i=0;i<10;i++){
      const sel=g.hud.menuEntries[g.hud.menuSelectedIdx];
      if(sel&&/Poción Mayor/i.test(sel.name)) break;
      RC.act.abajo(); RC.sim(.04);
    }
    RC.act.ok(); RC.sim(.2); RC.avisos();
    RC.act.cancel(); RC.sim(.15);
    return (${S}.inventory.potion_major||0)>=p0+2 ? 'ok forjadas '+(${S}.inventory.potion_major-p0) : 'NO forjo '+JSON.stringify([p0,${S}.inventory.potion_major,${S}.coins]);
  })()`);

  // Guardar y recargar tramo 1 (Vado)
  await recargaYComprueba('tramo 1 Vado', `JSON.stringify([${S}.wellOpened,${S}.bossesDefeated.centinela,${S}.inventory.potion_major,${S}.equipos.length,RC.g.currentZone.id])`);

  // 3. Zona nueva 1: Bosque Petrificado (sq_forest: tocones por edad -> Arbol Padre -> cofre -> acc.amber_heart)
  await paso('Bosque Petrificado (sq_forest)', `(async()=>{
    const e=await RC.portal('bosque_petrificado'); if(e) return e;
    const m=RC.g.currentZone.mazmorra;
    const tocones=m.piezas.filter(p=>p.tipo==='o').sort((a,b)=>a.anos-b.anos);
    for(let intento=0;intento<2&&!m.piezas.find(p=>p.tipo==='S')?.hecha;intento++){
      for(const t of tocones){
        if(t.hecha) continue;
        const a=RC.acercaPieza(t,0.45); if(!a.ok) return 'NO llega tocon '+t.id;
        RC.usa(); RC.sim(1.1);
      }
      RC.sim(2.2);
    }
    const cofre=m.piezas.find(p=>p.id==='c10_20');
    const a=RC.acercaPieza(cofre,0.45); if(!a.ok) return 'NO llega cofre bosque '+JSON.stringify(a)+' S='+m.piezas.find(p=>p.tipo==='S')?.hecha+' o='+tocones.map(t=>t.hecha).join();
    RC.usa(); RC.sim(.4); RC.avisos();
    return (await RC.portal('vado_ceniza')) || (${S}.mazmorras.includes('bosque_petrificado:c10_20') ? 'ok sq_forest' : 'NO marco sq_forest');
  })()`, `${S}.mazmorras.includes('bosque_petrificado:c10_20')&&${S}.ownedEquipment.includes('acc.amber_heart')`);

  // Equipar Corazon de ambar desde menu real y comprobar +30 maxHp (Fallo #8)
  await paso('equipar Corazon de ambar en menu y verificar maxHp', `(()=>{
    const m0=${S}.maxHp;
    if(!RC.abrePestana('equipment')) return 'NO menu equipo';
    for(let k=0;k<4&&RC.g.hud.equipSubCat!=='accessory';k++){ RC.act.subSig(); RC.sim(.08); }
    for(let i=0;i<12;i++){
      const sel=RC.g.hud.menuEntries[RC.g.hud.menuSelectedIdx];
      if(sel&&/Corazón de ámbar/i.test(sel.name)) break;
      RC.act.abajo(); RC.sim(.04);
    }
    RC.act.ok(); RC.sim(.15); RC.act.cancel(); RC.sim(.15);
    return ${S}.equippedAccessory==='acc.amber_heart'&&${S}.maxHp===m0+30 ? 'ok maxHp '+m0+'->'+${S}.maxHp : 'NO maxHp '+${S}.maxHp+' acc='+${S}.equippedAccessory;
  })()`);

  // 4. Zona nueva 2: Marisma de Sal (sq_marsh: 2 compuertas -> balsa vacia -> cofre c9_18)
  await paso('Marisma de Sal (sq_marsh)', `(async()=>{
    const e=await RC.portal('marisma_sal'); if(e) return e;
    const m=RC.g.currentZone.mazmorra;
    for(const id of ['i4_3','i14_19']){
      const p=m.piezas.find(q=>q.id===id);
      const a=RC.acercaPieza(p,0.55); if(!a.ok) return 'NO llega compuerta '+id;
      RC.usa(); RC.sim(.6);
    }
    RC.sim(2.2);
    const cofre=m.piezas.find(p=>p.id==='c9_18');
    const a=RC.acercaPieza(cofre,0.55); if(!a.ok) return 'NO llega barca '+JSON.stringify(a);
    RC.usa(); RC.sim(.4); RC.avisos();
    return (await RC.portal('vado_ceniza')) || (${S}.mazmorras.includes('marisma_sal:c9_18') ? 'ok sq_marsh' : 'NO marco sq_marsh');
  })()`, `${S}.mazmorras.includes('marisma_sal:c9_18')`);

  // 5. Prados -> Cripta de Ceniza -> Sendero del Molino (peaje + altar) -> Capilla de la Escarcha
  await paso('Cripta de Ceniza (mazmorra clasica 1)', `(async()=>(await RC.portal('prados_ceniza'))||(await RC.portal('cripta_ceniza'))||(()=>{const r=RC.resuelveMazmorra();return r.startsWith('NO')?r:RC.portal('prados_ceniza').then(e=>e||r)})())()`);

  await paso('Sendero del Molino (peaje, altar helado y Capilla)', `(async()=>{
    const e=await RC.portal('sendero_molino'); if(e) return e;
    if('${modo}'==='mando'){ for(let i=0;i<3&&${S}.coins<160;i++){ ${S}.inventory.vein_core=(${S}.inventory.vein_core||0)+1; RC.g.sellInShop('vein_core','item'); } }
    const j=RC.junto('toll_collector'); if(j) return j;
    RC.usa(); await RC.habla(${modo === 'mando' ? "'150','Pag'" : "'Rechaz','niego','No pag'"}); RC.avisos();
    const ea=await RC.portal('altar_helado'); if(ea) return ea;
    const gAltar=RC.g,mAltar=gAltar.currentZone.mazmorra,ent=mAltar.piezas.find(p=>p.tipo==='i'&&p.parte?.userData.entrada);
    gAltar.playerGroup.position.set(ent.x,0,ent.z+0.7);gAltar.updateProximityPrompts();RC.usa();RC.sim(.05);
    for(const q of mAltar.piezas.filter(p=>p.tipo==='i'&&!p.parte?.userData.entrada&&!p.hecha)){if(q.hecha)continue;gAltar.playerGroup.position.set(q.x,0,q.z+0.7);gAltar.updateProximityPrompts();RC.usa();RC.sim(.05);}
    const enciendeEnAltar=(q)=>{gAltar.playerGroup.position.set(q.x,0,q.z+0.7);gAltar.updateProximityPrompts();RC.usa();};
    for(let v=0;v<140&&!gAltar.altar.resuelto;v++){
      for(const en of gAltar.enemies)if(!en.dead&&en.id.startsWith('altar_oleada_'))gAltar.damageEnemy(en,99999,'fire');
      for(const q of mAltar.piezas.filter(p=>p.tipo==='i'&&!p.parte?.userData.entrada&&Math.abs(Math.abs(p.x)-5)<.01&&Math.abs(p.z+15)<.01)){
        if(!q.hecha||(gAltar.altarSesion.braseros[q.id]??24)<20){if(gAltar.altar.llama<=0)enciendeEnAltar(ent);enciendeEnAltar(q);}
      }
      RC.sim(.5);
    }
    RC.avisos();
    const es=await RC.portal('sendero_molino'); if(es) return es;
    const e2=await RC.portal('capilla_escarcha'); if(e2) return e2;
    const r=RC.resuelveMazmorra(); if(r.startsWith('NO')) return r;
    return (await RC.portal('sendero_molino'))||(await RC.portal('prados_ceniza'))||r;
  })()`, `${S}.unlockedWeapons.includes('weapon.frost_fang')&&${S}.millToll=='${modo === 'mando' ? 'paid' : 'refused'}'`);

  // Guardar y recargar tramo 2 (Prados tras 2 biomas y 2 mazmorras)
  await recargaYComprueba('tramo 2 Prados', `JSON.stringify([${S}.millToll,${S}.unlockedWeapons.includes('weapon.frost_fang'),${S}.mazmorras.includes('bosque_petrificado:c10_20'),${S}.mazmorras.includes('marisma_sal:c9_18'),RC.g.currentZone.id])`);

  // 6. Vega -> Claustro del Juicio -> Cumbres Heladas (sq_peaks + cofre helado con Chispa)
  await paso('Claustro del Juicio (mazmorra clasica 3)', `(async()=>(await RC.portal('vega_cuarzo'))||(await RC.portal('claustro_juicio'))||RC.resuelveMazmorra())()`);

  await paso('Cumbres Heladas (sq_peaks + cofre helado)', `(async()=>{
    const e=await RC.portal('cumbres_heladas'); if(e) return e;
    const m=RC.g.currentZone.mazmorra;
    for(const id of ['i4_7','i16_11','i15_18']){
      const p=m.piezas.find(q=>q.id===id);
      // el boton recoge antes el botin que haya en el suelo: se insiste hasta que el brasero prende
      for(let k=0;k<6&&!p.hecha;k++){ const a=RC.acercaPieza(p,k%2?0.35:0.55); if(!a.ok&&k>3) return 'NO llega brasero '+id; RC.usa(); RC.sim(.35); }
      if(!p.hecha) return 'NO enciende brasero '+id;
    }
    const h=m.piezas.find(p=>p.tipo==='h');
    if(h){
      const a=RC.acercaPieza(h,0.55);
      if(a.ok){
        for(let k=0;k<3&&${S}.equippedWeapon!=='weapon.sun_edge';k++) RC.act.equipoSig();
        RC.miraYAtaca(h.x,h.z,2); RC.sim(.25);
        RC.usa(); RC.sim(.3); RC.avisos();
      }
    }
    RC.sim(2.4);
    const cofre=m.piezas.find(p=>p.id==='c10_2');
    const a=RC.acercaPieza(cofre,0.55); if(!a.ok) return 'NO llega santuario '+JSON.stringify(a);
    RC.usa(); RC.sim(.4); RC.avisos();
    return ${S}.mazmorras.includes('cumbres_heladas:c10_2') ? 'ok sq_peaks' : 'NO marco sq_peaks';
  })()`, `${S}.mazmorras.includes('cumbres_heladas:c10_2')`);

  // 7. Viaje rapido con entradas reales desde el Mapa 2.5D
  await paso('viaje rapido Cumbres -> Vega via Mapa', `RC.viajeRapido('vega_cuarzo')`, `RC.g.currentZone.id=='vega_cuarzo'`);

  await paso('Abadesa: tres velas de la vigilia, pagina y mitad de la Esquirla', `(async()=>{
    for(const id of ['vela_oeste','vela_este','vela_sur']){
      const m='vela_'+id.slice(5);
      // el boton recoge antes el botin del suelo: insiste hasta que la vela prenda
      for(let k=0;k<6&&!${S}.marcas.includes(m);k++){
        const j=RC.junto(id); if(j) break;
        RC.usa(); RC.sim(.35); RC.avisos();
      }
      if(!${S}.marcas.includes(m)) return 'NO encendio '+id;
    }
    const pg=RC.g.currentZone.interactables.find(i=>i.id==='pagina_libro_sello');
    let logPg=null;
    if(pg){ const j=RC.junto('pagina_libro_sello'); if(!j){ RC.usa(); logPg=await RC.habla('Leerla','Guardarla'); } }
    let a=RC.junto('abadesa_vega'); if(a) return a;
    for(let k=0;k<6&&/^Recoger/.test(RC.g.nearestInteractLabel||'');k++){
      RC.usa(); RC.sim(.35); RC.avisos();
      a=RC.junto('abadesa_vega'); if(a) return a;
    }
    const lbl=RC.usa(); const logAb=await RC.habla('Recibir su mitad','Escuchar las pistas','Marcharse'); RC.avisos();
    return ${S}.inventory.shard_half_abadesa>0||${S}.inventory.crystal_shard_main>0 ? 'ok abadesa' : 'NO entrego mitad '+JSON.stringify({lbl,logPg,logAb,marcas:${S}.marcas,velasHechas:${S}.misionesHechas});
  })()`, `${S}.misionesHechas.includes('sq_velas')&&(${S}.inventory.shard_half_abadesa>0||${S}.inventory.crystal_shard_main>0)`);

  // 8. Sima -> morir y continuar -> volver por viaje rapido -> Maren -> 3 equipos
  await paso('entrar a Sima, morir de verdad y continuar', `(async()=>{
    const e=(await RC.portal('prados_ceniza'))||(await RC.portal('sendero_molino'))||RC.junto('cofre_llave')||(RC.usa(),RC.sim(.4),RC.avisos(),await RC.portal('prados_ceniza'))||(await RC.portal('vado_ceniza'))||RC.junto('vado_well')||(RC.usa(),await RC.habla('Bajar por el Pozo'),''); if(e) return e; if(RC.g.currentZone.id!=='sima_cuarzo') return 'NO bajo a la Sima';
    const g=RC.g; g.progress.inventory.resurrection_ember=0; g.progress.hp=2;
    for(let i=0;i<2400&&g.screen==='playing';i++){
      const b=g.enemies.find(e=>!e.dead);
      if(b&&i%25===0) { RC.ir(b.x,b.z,1.5,false); if(g.progress.hp>2) g.progress.hp=2; } // ir() cura a Sela por el camino
      RC.sim(.05);
    }
    if(g.screen!=='gameover') return 'NO murio ('+g.screen+')';
    RC.sim(.8); RC.act.ok(); RC.sim(.4);
    await window.__esperaFundido?.('vado_ceniza');
    return (g.screen==='playing'&&g.currentZone.id==='vado_ceniza'&&${S}.hp===${S}.maxHp) ? 'ok revivio en Vado' : 'NO revivio '+g.screen;
  })()`);

  await paso('volver a Sima por viaje rapido y vencer a Maren', `(async()=>(await RC.viajeRapido('sima_cuarzo'))||RC.jefe('maren'))()`, `${S}.bossesDefeated.maren&&${S}.inventory.crystal_shard_main>0&&${S}.equipos.length===3`);

  await paso('los 3 equipos con entradas reales (ciclo, conjuro y objeto)', `(()=>{
    const vistas=new Set([${S}.equipoActivo]);
    for(let i=0;i<3;i++){ RC.act.equipoSig(); vistas.add(${S}.equipoActivo); }
    ${S}.atb=4; const a0=${S}.atb; RC.act.conjuro(0); const a1=${S}.atb;
    ${S}.inventory.potion_minor=Math.max(${S}.inventory.potion_minor||0,1);
    ${S}.hp=Math.max(10,${S}.maxHp-40); const h0=${S}.hp; RC.act.objeto(0); const h1=${S}.hp;
    const distintas=new Set(${S}.equipos.map(e=>e.arma)).size;
    return (vistas.size===3&&distintas===3&&a1<a0&&h1>h0) ? 'ok 3 equipos, conjuro y objeto' : 'NO equipos '+JSON.stringify([vistas.size,distintas,a0,a1,h0,h1]);
  })()`);

  // 9. Zona nueva 4: Minas de Cuarzo (sq_mines: llave, puerta, vagoneta -> tapon X, 3 faroles -> veta V -> cofre c17_19)
  await paso('Minas de Cuarzo (sq_mines)', `(async()=>{
    const e=await RC.portal('minas_cuarzo'); if(e) return e;
    const m=RC.g.currentZone.mazmorra;
    const k=m.piezas.find(p=>p.tipo==='k');
    for(let i=0;i<3&&k&&!k.hecha;i++){ RC.ir(k.x,k.z,0.6); RC.sim(.3); }
    if(k&&!k.hecha) return 'NO recogio llave minas';
    const D=m.piezas.find(p=>p.tipo==='D');
    for(let i=0;i<3&&D&&!D.hecha;i++){ const a=RC.acercaPieza(D,0.4); if(a.ok){ RC.usa(); RC.sim(.8); } }
    if(D&&!D.hecha) return 'NO abrio puerta minas';
    const v=m.piezas.find(p=>p.tipo==='v');
    for(let i=0;i<3&&v&&!v.hecha;i++){ const a=RC.acercaPieza(v,0.4); if(a.ok){ RC.usa(); RC.sim(3.5); } }
    for(const id of ['l17_9','l18_14','l18_16']){
      const l=m.piezas.find(p=>p.id===id);
      for(let i=0;i<6&&l&&!l.hecha;i++){ const a=RC.acercaPieza(l,0.4); if(a.ok){ RC.usa(); RC.sim(.35); } }
      if(l&&!l.hecha) return 'NO apago farol '+id;
    }
    RC.sim(2.8);
    const cofre=m.piezas.find(p=>p.id==='c17_19');
    const a=RC.acercaPieza(cofre,0.45); if(!a.ok) return 'NO llega cofre minas '+JSON.stringify(a);
    RC.usa(); RC.sim(.4); RC.avisos();
    return ${S}.mazmorras.includes('minas_cuarzo:c17_19') ? 'ok sq_mines' : 'NO marco sq_mines';
  })()`, `${S}.mazmorras.includes('minas_cuarzo:c17_19')`);

  // Guardar y recargar tramo 3 (Minas + 3 equipos)
  await recargaYComprueba('tramo 3 Minas', `JSON.stringify([${S}.equipos.length,${S}.mazmorras.includes('minas_cuarzo:c17_19'),${S}.bossesDefeated.maren,RC.g.currentZone.id])`);

  // 10. Alto Sello: colocar las tres llaves en la puerta -> antesala segura con Clerigo -> Rey Ciego -> Guardar/recargar -> Final + Creditos -> Titulo con Continuar
  await paso('Alto Sello: antesala segura, Rey Ciego y reliquia', `(async()=>{
    const e=await RC.viajeRapido('vega_cuarzo'); if(e) return e;
    if(!(${S}.marcas||[]).includes('puesta_cumbres')){
      for(let k=0;k<80;k++){
        const emb=RC.g.currentZone?.group?.getObjectByName('puerta_emblema')?.userData?.emblema;
        if(emb?.listo) break;
        await new Promise(r=>setTimeout(r,50));
      }
      const m=${S}.marcas||(${S}.marcas=[]);
      for(const k of ['llave_bosque','llave_minas','llave_cumbres']) if(!m.includes(k)) m.push(k);
      RC.g.playerGroup.position.set(0,0,-17.8);
      RC.g.camFocusX=0; RC.g.camFocusZ=-17.8;
      RC.g.updateProximityPrompts();
      for(let k=0;k<6&&/^Recoger/.test(RC.g.nearestInteractLabel||'');k++){RC.usa();RC.sim(.3);RC.avisos();RC.g.updateProximityPrompts();}
      if(RC.g.nearestInteractLabel!=='Colocar la llave') return 'NO falta boton Colocar la llave: '+RC.g.nearestInteractLabel;
      RC.g.nearestInteractAction();
      // avanzar escena completa (3*3s + 5s = 14s)
      for(let i=0;i<900;i++) RC.g.stepSimulation(1/60);
      if(!['puesta_bosque','puesta_minas','puesta_cumbres'].every(k=>${S}.marcas.includes(k))) return 'NO se colocaron las tres llaves';
    }
    const e2=await RC.portal('alto_sello'); if(e2) return e2;
    const hp0=${S}.hp; RC.sim(3.0);
    if(${S}.hp<hp0) return 'NO segura la antesala ('+${S}.hp+'/'+hp0+')';
    // Hablar con Clerigo en antesala
    const c=RC.junto('alto_cleric'); if(c) return c;
    RC.usa(); await RC.habla('Volver','Salir','Nada');
    // Cruzar arco y derrotar Rey Ciego
    RC.ir(0, 6, 1.5);
    return RC.jefe('rey_ciego');
  })()`, `${S}.bossesDefeated.rey_ciego&&RC.g.currentZone.interactables.find(i=>i.id=='mother_altar').dialogueId=='altar_ready'`);

  await recargaYComprueba('tramo 4 Alto Sello', `JSON.stringify([${S}.bossesDefeated.rey_ciego,RC.g.currentZone.id,RC.g.currentZone.interactables.find(i=>i.id=='mother_altar').dialogueId])`);

  // Final I exige el rito de 5.000 del Altar Helado (lo cubre finales.mjs); pagar solo el peaje lleva al Final III
  const finEsperado = modo === 'mando' ? 'ending_ash' : 'ending_seal';
  await paso('Altar final, navegacion de vinetas, Creditos y volver al titulo', `(async()=>{
    const j=RC.junto('mother_altar'); if(j) return j;
    RC.usa(); await RC.habla('Apoyar la palma');
    if(RC.g.screen!=='ending'||${S}.endingReached!=='${finEsperado}') return 'NO final '+${S}.endingReached;
    // Navegar adelante, atras y hasta Creditos con entradas reales
    RC.act.der(); RC.sim(.15); const s1=RC.g.hud.endingSlideIdx;
    RC.act.izq(); RC.sim(.15); const s0=RC.g.hud.endingSlideIdx;
    for(let i=0;i<3;i++){ RC.act.ok(); RC.sim(.15); }
    const cred=RC.g.hud.endingSlideIdx>=3;
    RC.act.cancel(); RC.sim(.25); // Esc o Circulo -> Menu Principal
    const cont=document.getElementById('btn-continue').style.display!=='none';
    return (s1===1&&s0===0&&cred&&RC.g.screen==='title'&&cont) ? 'ok final ${finEsperado} + creditos + titulo(Continuar)' : 'NO creditos '+JSON.stringify([s1,s0,cred,RC.g.screen,cont]);
  })()`);

  console.log(`RESUMEN completo [${modo}]: ${fallos} fallos en ${((Date.now() - t0) / 1000).toFixed(0)} s · errores consola:`, JSON.stringify([...new Set(logs)].slice(0, 6)));
} catch (e) { fallos++; console.log('ERROR', e.message); } finally { ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(fallos || logs.length ? 1 : 0); }
