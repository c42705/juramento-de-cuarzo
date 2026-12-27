// Tamaños de ventana (el HUD no se sale del marco ni se pisa) y pérdida de la gráfica.
// Uso: PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/ventana.mjs [carpeta de fotos]
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms)), F = process.argv[2];
const PW = 8600 + process.pid % 200, PD = PW + 300, perfil = crearPerfil(); if (F) fs.mkdirSync(F, { recursive: true });
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, fallos = 0; const pend = {}, logs = [];
try {
  let t; for (let i = 0; i < 60 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260)); };
  const ev = async (e) => (await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result.result?.value;
  const foto = async (n) => F && fs.writeFileSync(`${F}/${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64'));
  const ok = (q, bien, d) => { if (!bien) fallos++; console.log(bien ? '  bien ' : '  FALLO', q, d); };
  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}` });
  for (let i = 0; i < 80; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`); for (let i = 0; i < 40 && await ev('game.state.screen') == 'title'; i++) await w(200); await w(800);
  const brillo = `(()=>{const c=document.querySelector('#game-canvas'),o=new OffscreenCanvas(32,18),x=o.getContext('2d');return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>{game.interno.postfx.composer.render();x.drawImage(c,0,0,32,18);const d=x.getImageData(0,0,32,18).data;let s=0,v=0;for(let i=0;i<d.length;i+=4)s+=d[i]+d[i+1]+d[i+2];s/=1728;for(let i=0;i<d.length;i+=4)v+=Math.abs((d[i]+d[i+1]+d[i+2])/3-s);r([+s.toFixed(1),+(v/576).toFixed(1)])})))})()`;
  for (const [W, H] of [[1920, 1080], [1280, 720], [960, 900], [700, 900], [1600, 500], [960, 540]]) {
    await c('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false }); await w(500);
    await ev(`dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ',key:'j',bubbles:true}));setTimeout(()=>dispatchEvent(new KeyboardEvent('keyup',{code:'KeyJ',key:'j',bubbles:true})),60)`); await w(260);
    const r = await ev(`(()=>{const m=document.querySelector('#viewport-16x9').getBoundingClientRect(),c=(s)=>document.querySelector(s)?.getBoundingClientRect(),a=c('#cadena'),b=c('#player-hud'),f=(q)=>q&&[q.left-m.left,q.top-m.top,q.right-m.left,q.bottom-m.top].map(Math.round);
      return {visto:document.querySelector('#cadena').className,marco:[m.width,m.height].map(Math.round),cadena:f(a),vida:f(b),dentro:a.left>=m.left&&a.top>=m.top&&a.right<=m.right&&a.bottom<=m.bottom,pisa:a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom}})()`);
    ok(`${W}x${H}`, r.dentro && !r.pisa, JSON.stringify(r)); await foto(`v_${W}x${H}`);
  }
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }); await w(500);
  const antes = await ev(brillo); await foto('g_antes');
  await ev(`window.__x=game.interno.renderer.getContext().getExtension('WEBGL_lose_context');__x.loseContext()`); await w(700); await foto('g_perdida');
  await ev(`__x.restoreContext()`); await w(2500); const luego = await ev(brillo); await foto('g_vuelta');
  ok('vuelve sola', Math.abs(antes[0] - luego[0]) < 12 && luego[1] > antes[1] * 0.7, JSON.stringify({ antes, luego }));
  if (process.env.RECARGA) {
    await ev(`window.__viva=1;game.interno.renderer.getContext().getExtension('WEBGL_lose_context').loseContext()`);
    let r; for (let i = 0; i < 60; i++) { await w(400); r = await ev(`JSON.stringify([window.__viva??0,window.game?.state?.screen,game?.interno?.currentZone?.id])`); if (r && r.startsWith('[0,"playing"')) break; }
    await w(1200); ok('si no vuelve, recarga y sigue la partida', !!r?.startsWith('[0,"playing"'), r); await foto('g_recarga');
  }
  console.log('RESUMEN ventana fallos', fallos, 'errores', JSON.stringify(logs)); ws.close();
} finally { ch.kill(); srv.kill(); limpiarPerfil(); }
process.exit(fallos ? 1 : 0);
