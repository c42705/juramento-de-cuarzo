// Mide los seis especiales de arma a 1920x1080 (fps medio, p95, p99, tirones >33 ms, draw calls, triangulos, texturas y heap)
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/especiales_fps.mjs [--res=1920x1080] [--ms=2400] [--salida=...]
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), w = (ms) => new Promise((r) => setTimeout(r, ms));
const args = {};
for (const a of process.argv.slice(2)) if (a.startsWith('--')) { const eq = a.indexOf('='); if (eq === -1) args[a.slice(2)] = true; else args[a.slice(2, eq)] = a.slice(eq + 1); }
const [VW, VH] = String(args.res || '1920x1080').split('x').map(Number);
const MS = Math.max(800, Number(args.ms ?? 2400));
const PAGINA = args.pagina ?? process.env.PAGINA ?? '.pruebas/lead.html';
const ARMAS = [
  ['weapon.cracked_sword', 'Último Filo'],
  ['weapon.vado_blade', 'Corriente del Vado'],
  ['weapon.quartz_dagger', 'Mil Facetas'],
  ['weapon.salt_saber', 'Marea Blanca'],
  ['weapon.ash_greatsword', 'Derrumbe'],
  ['weapon.quartz_estoc', 'Aguja del Cuarzo'],
];
const pw = 8900 + (process.pid % 150), pd = pw + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', String(pw), '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${pd}`, `--user-data-dir=${perfil}`, `--window-size=${VW},${VH + 143}`, '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
const pct = (s, p) => s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0;
const r1 = (n) => Math.round(n * 10) / 10, r2 = (n) => Math.round(n * 100) / 100;
try {
  let t; for (let i = 0; i < 100 && !t; i++) { await w(150); try { t = (await (await fetch(`http://127.0.0.1:${pd}/json`)).json()).find((x) => x.type === 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = {};
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
  await c('Runtime.enable'); await c('Page.enable'); await c('Network.enable'); await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Page.navigate', { url: `http://127.0.0.1:${pw}/${PAGINA}` });
  try {
    const [iw, ih] = await ev('[window.innerWidth, window.innerHeight]');
    if (iw !== VW || ih !== VH) {
      const win = await c('Browser.getWindowForTarget'); const wid = win?.result?.windowId, b = win?.result?.bounds;
      if (wid && b) { await c('Browser.setWindowBounds', { windowId: wid, bounds: { width: b.width + (VW - iw), height: b.height + (VH - ih) } }); await w(150); }
    }
  } catch {}
  for (let i = 0; i < 80; i++) { await w(200); if (await ev(`!!window.game&&[...document.querySelectorAll('button')].some(b=>b.offsetParent&&/nuev|comenz|empez|inici|jugar/i.test(b.innerText))`)) break; }
  await ev(`[...document.querySelectorAll('button')].filter(b=>b.offsetParent).find(b=>/nuev|comenz|empez|inici|jugar/i.test(b.innerText))?.click()`);
  for (let i = 0; i < 60; i++) { await w(150); if (await ev(`window.game?.state?.screen==='playing'`)) break; }
  await c('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 }); await w(40);
  await c('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 }); await w(1500);
  await ev(`(() => {
    const g = window.game.interno;
    g.ajustaCalidad = () => {}; g.calidad = 1;
    const F = window.__F = { rec: false, frames: [], lastT: 0, calls: 0, tris: 0, programs: 0, textures: 0 };
    const origRender = g.postfx.composer.render.bind(g.postfx.composer);
    g.postfx.composer.render = function(...a) {
      const now = performance.now();
      if (F.rec) {
        if (F.lastT > 0) F.frames.push(now - F.lastT);
        F.lastT = now;
        g.renderer.info.autoReset = false; g.renderer.info.reset();
      }
      origRender(...a);
      if (F.rec) {
        F.calls = g.renderer.info.render.calls; F.tris = g.renderer.info.render.triangles;
        F.programs = g.renderer.info.programs ? g.renderer.info.programs.length : 0;
        F.textures = g.renderer.info.memory.textures;
        g.renderer.info.autoReset = true;
      }
    };
  })()`);
  const out = {};
  for (const [arma, nombre] of ARMAS) {
    await ev(`(() => {
      const g = window.game.interno, p = g.progress;
      g.progress.hp = g.progress.maxHp; g.timeScale = 1;
      window.game.teleport('prados_ceniza', 0, 6);
      g.progress.worldTimeHours = 11.5; g.stormClock = 0; g.weather = 'despejado'; g.updateQuartzStorm(0.016);
      g.hud.dismissAcquisitionPopup?.();
      for (const e of g.enemies) { e.statusParticles?.dispose(); e.bicho?.rig.dispose(); g.scene.remove(e.group); }
      g.enemies = [];
      g.closeMenu?.(false); g.closeShop?.(false); if (g.screen === 'dialogue') g.closeDialogue?.(true);
      g.screen = 'playing'; g.paused = false;
      if (!p.unlockedWeapons.includes('${arma}')) p.unlockedWeapons.push('${arma}');
      window.game.equipa('${arma}');
      g.progress.atb = 4; g.attackCooldown = 0; g.arteCd = 0;
      g.playerGroup.position.set(0, 0, 6); g.playerFacing.set(1, 0); g.rig.cancel?.();
      g.spawnEnemy('esp_dummy', 'sabueso', 3, 6);
      const e = g.enemies.at(-1);
      e.arch = { ...e.arch, speed: 0, aggroRange: 0, attackRange: 0 };
      e.hp = e.maxHp = 1e9; e.cooldown = 999; e.specialCooldown = 999; e.telegraph = 0; e.dead = false;
    })()`);
    await w(700);
    await ev(`(() => { __F.frames = []; __F.lastT = 0; __F.rec = true; const g = window.game.interno; g.progress.atb = 4; g.attackCooldown = 0; g.arteCd = 0; g.shieldCooldownTimer = 0; g.progress.hp = g.progress.maxHp; g.arteLegendario(); })()`);
    await w(MS);
    const raw = await ev(`(() => { __F.rec = false; const f = [...__F.frames].sort((a,b)=>a-b); const mean = f.reduce((s,v)=>s+v,0)/Math.max(1,f.length); return { n: f.length, fps: mean>0?1000/mean:0, avgMs: mean, p95Ms: (f[Math.floor(f.length*0.95)]??0), p99Ms: (f[Math.floor(f.length*0.99)]??0), maxMs: (f[f.length-1]??0), over33: f.filter(x=>x>33).length, calls: __F.calls, tris: __F.tris, programs: __F.programs, textures: __F.textures, jsHeapMB: performance.memory ? performance.memory.usedJSHeapSize/1048576 : 0 }; })()`);
    out[nombre] = { arma, fps: r1(raw.fps), avgMs: r2(raw.avgMs), p95Ms: r2(raw.p95Ms), p99Ms: r2(raw.p99Ms), maxMs: r2(raw.maxMs), over33: raw.over33, calls: Math.round(raw.calls), tris: Math.round(raw.tris), programs: Math.round(raw.programs), textures: Math.round(raw.textures), jsHeapMB: r2(raw.jsHeapMB) };
    console.log(nombre.padEnd(20), `fps=${out[nombre].fps} p95=${out[nombre].p95Ms} p99=${out[nombre].p99Ms} max=${out[nombre].maxMs} >33=${out[nombre].over33} calls=${out[nombre].calls} tris=${out[nombre].tris} tex=${out[nombre].textures} MB=${out[nombre].jsHeapMB}`);
  }
  if (args.salida) { const p = path.resolve(R, String(args.salida)); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify({ meta: { res: `${VW}x${VH}`, ms: MS, fecha: new Date().toISOString() }, especiales: out }, null, 2)); console.log('Guardado en', p); }
} finally { try { ws?.close(); } catch {} try { ch.kill('SIGKILL'); } catch {} try { srv.kill('SIGKILL'); } catch {} await w(150); limpiarPerfil(); }
