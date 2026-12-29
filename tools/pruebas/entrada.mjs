// Medida: segundos hasta el titulo y peor cuadro al entrar por primera vez a las cuatro zonas pesadas.
// Uso: node --experimental-websocket tools/pruebas/entrada.mjs [carpeta del proyecto]   (con el equipo libre; no es prueba de paso)
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import path from 'path';
const R = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '../..')), w = (ms) => new Promise((r) => setTimeout(r, ms));
const pw = 8300 + (process.pid % 190), pd = pw + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', String(pw), '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${pd}`, `--user-data-dir=${perfil}`, '--window-size=1600,987', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
try {
  let t; for (let i = 0; i < 100 && !t; i++) { await w(150); try { t = (await (await fetch(`http://127.0.0.1:${pd}/json`)).json()).find((x) => x.type === 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = {};
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
  await c('Page.enable'); const t0 = Date.now(); await c('Page.navigate', { url: `http://127.0.0.1:${pw}/.pruebas/lead.html` });
  while (!(await ev(`globalThis.game?.state?.screen==='title'`).catch(() => false))) { if (Date.now() - t0 > 60000) throw new Error('sin titulo'); await w(25); }
  const titulo = Date.now() - t0;
  await w(3000); await ev(`document.querySelector('#btn-start').click()`); await w(1000); await ev(`(()=>{document.querySelector('#apertura')?.remove();const g=game.interno;if(g.activeDialogueId)g.closeDialogue();g.screen='playing'})()`); await w(12000);
  const r = {};
  for (const z of ['bosque_petrificado', 'marisma_sal', 'minas_cuarzo', 'cumbres_heladas']) {
    r[z] = await ev(`new Promise(ok=>{let u=performance.now(),p=0;const f=()=>{const n=performance.now();p=Math.max(p,n-u);u=n;n-i<1500?requestAnimationFrame(f):ok(Math.round(p))};const i=u;requestAnimationFrame(()=>{u=performance.now();game.teleport('${z}');requestAnimationFrame(f)})})`);
    await w(1500);
  }
  console.log(JSON.stringify({ titulo, ...r }));
} catch (e) { console.log('ERROR', e.message); process.exitCode = 1; } finally { ch.kill(); srv.kill(); await w(300); limpiarPerfil(); process.exit(); }
