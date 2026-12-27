// Musica de la ultima fase: el Rey Ciego tiene la suya y los otros dos custodios comparten la de siempre. Pasa por el cambio de fase real.
// Uso: node tools/pruebas/fija.mjs && PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/musica.mjs
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 8700 + process.pid % 200, PD = PW + 300, perfil = `${O}/perfil${process.pid}`; fs.mkdirSync(perfil, { recursive: true });
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
let id = 0, fallos = 0; const pend = {}, logs = [];
const ok = (titulo, bien, detalle) => { if (!bien) fallos++; console.log(`[${bien ? ' ok ' : 'FALLO'}] ${titulo} -> ${detalle}`); };
try {
  let t; for (let i = 0; i < 60 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result.exceptionDetails ? 'EXC: ' + r.result.exceptionDetails.exception?.description?.slice(0, 300) : r.result.result?.value; };
  await c('Runtime.enable'); await c('Page.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}` });
  for (let i = 0; i < 80; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 40 && await ev('game.state.screen') == 'title'; i++) await w(200);
  await w(600);
  // intro + dejamos el juego en playing para las pruebas
  await ev(`(()=>{const g=game.interno; while(g.screen==='dialogue'){ g.hud.handleDialogueAccept(); game.sim(.1); } if(g.screen!=='playing'){ g.screen='playing'; g.hud.showTitle(false); } })()`);
  for (const [zona, pos, espera] of [['alto_sello', '-2.4,3', 'rey_ciego_final'], ['vega_cuarzo', '-2,3', 'custodian_p3']]) {
    await ev(`game.teleport('${zona}',${pos})`); await w(500);
    // el Centinela esta encerrado: se le reunen los tres fragmentos y se abre su barrera, como haria el jugador
    if (zona === 'vega_cuarzo') { await ev(`(()=>{const g=game.interno; g.progress.fragmentos={garza:true,mastin:true,confesor:true}; g.abreBarreraVega(); })()`); await w(300); }
    await ev('game.debugBoss(2)'); await ev("game.debugBoss(0,'arrodillado')");
    let m = '';
    for (let i = 0; i < 80; i++) { await ev('game.restoreHealth()'); await ev('game.sim(.25)'); m = await ev('game.interno.audio.currentBgm'); if (m === espera) break; }
    ok(`${zona}: musica de la ultima fase`, m === espera, m);
    await w(1500);
  }
  // Salas de los subjefes: tema de jefe mientras vive y, al vencerlo, el de la zona
  for (const [zona, espera] of [['camara_horno', 'cripta'], ['balsa_hundida', 'marisma'], ['abside_coro', 'capilla']]) {
    await ev(`game.teleport('${zona}')`); await w(400); const viva = await ev('game.interno.audio.currentBgm');
    await ev(`(()=>{const g=game.interno;for(const e of [...g.enemies])if(!e.dead)e.hp=1,g.damageEnemy(e,99999,'physical')})()`);
    let m = ''; for (let i = 0; i < 40 && m !== espera; i++) { await ev('game.restoreHealth()'); await ev('game.sim(.25)'); m = await ev('game.interno.audio.currentBgm'); }
    ok(`${zona}: tema de jefe en la pelea y el suyo al vencer`, viva === 'boss' && m === espera, viva + ' -> ' + m);
  }
  for (const [zona, espera] of [['prados_ceniza', 'prados'], ['cripta_ceniza', 'cripta'], ['cumbres_heladas', 'cumbres'], ['vado_ceniza', 'pueblo']]) {
    await ev(`game.teleport('${zona}')`); await w(400);
    const m = await ev('game.interno.audio.currentBgm'), hay = espera === 'pueblo' || await ev(`fetch(new URL('/assets/audio/bgm_${espera}.mp3', location.href), { method: 'HEAD' }).then((r) => r.ok)`);
    ok(`${zona}: su musica`, m === espera && hay, m);
  }
  const d = await ev(`fetch(new URL('/assets/audio/bgm_rey_ciego_final.mp3', location.href)).then((r) => r.arrayBuffer()).then((b) => new OfflineAudioContext(2, 44100, 44100).decodeAudioData(b)).then((a) => a.duration)`);
  ok('el tema se carga y dura lo previsto', Math.abs(d - 114.5) < 0.2, d);
  ok('sin errores', !logs.length, logs.join(' | ') || 0);
  console.log(`RESUMEN musica: ${fallos} fallos`); process.exitCode = fallos ? 1 : 0;
} catch (e) { console.log('ERROR', e.message); process.exitCode = 1; }
finally { ch.kill(); srv.kill(); await w(300); try { fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
