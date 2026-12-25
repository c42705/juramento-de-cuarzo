// Graba prueba/enemigos.html cuadro a cuadro.  node --experimental-websocket tools/pruebas/enemigos.mjs <sabueso|errante|acolito> [hoja|video|botones]  -> .pruebas/bichos/<quien>.(jpg|mp4)
import { spawn, execFileSync } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), [quien = 'sabueso', modo = 'hoja'] = process.argv.slice(2), O = `${R}/.pruebas/bichos/f_${quien}`, w = (ms) => new Promise((r) => setTimeout(r, ms)), PD = 9400 + process.pid % 300, perfil = `${R}/.pruebas/perfil${process.pid}`, V = modo === 'video';
fs.rmSync(O, { recursive: true, force: true }); fs.mkdirSync(O, { recursive: true }); fs.mkdirSync(perfil, { recursive: true });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, `--window-size=${V ? '1280,807' : '640,447'}`, '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
let id = 0; const pend = {}, logs = [];
try {
  let t; for (let i = 0; i < 50 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Log.entryAdded' && d.params.entry.level == 'error') logs.push(d.params.entry.text.slice(0, 200)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result.result?.value ?? r.result.exceptionDetails?.exception?.description; };
  await c('Runtime.enable'); await c('Page.enable'); await c('Log.enable'); await c('Page.navigate', { url: `file://${R}/prueba/enemigos.html${modo === 'botones' ? '' : '#video'}` });
  let ok; for (let i = 0; i < 160 && !ok; i++) { await w(250); ok = await ev('!!window.BORRADOR'); } if (!ok) throw Error('no cargo');
  if (modo === 'botones') { // la pagina tal cual: pulsa todo y mide la fluidez
    const foto = async (n) => fs.writeFileSync(`${O}/${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).result.data, 'base64')); await c('Emulation.setDeviceMetricsOverride', { width: 1500, height: 900, deviceScaleFactor: 1, mobile: false });
    await ev(`document.querySelector('[data-k=${quien}]').click()`); await w(500); console.log('fps', await ev('new Promise(r=>{let n=0,a=performance.now();const f=()=>{n++;performance.now()-a>4000?r((n/4).toFixed(1)):requestAnimationFrame(f)};f()})')); await foto('pagina');
    for (const q of JSON.parse(await ev(`JSON.stringify([...document.querySelectorAll('[data-ac]')].map(b=>b.dataset.ac))`))) { await ev(`document.querySelector('[data-ac=${q}]').click()`); await w(700); const a = await ev('BORRADOR.ac'); if (a !== q) logs.push(`boton ${q} dio ${a}`); }
    for (const o of ['hoy', 'variante', 'lento']) { await ev(`document.querySelector('[data-o=${o}]').click()`); await w(500); await foto(o); if (o === 'hoy') await ev(`document.querySelector('[data-o=hoy]').click()`); }
    console.log(quien, 'botones', 'errores', JSON.stringify(logs)); throw 0;
  }
  await ev(`BORRADOR.elige('${quien}');BORRADOR.pinta()`); await w(300);
  const cada = V ? 1 / 30 : 0.12; let n = 0, prev = '', filas = [];
  for (; n < 560; n++) {
    const e = await ev(`(()=>{const p=BORRADOR,q=p.ac;for(let i=0;i<${Math.round(cada * 60)};i++)p.paso(${cada / Math.round(cada * 60)});p.pinta();return q+'|'+p.ac})()`), [a, b] = e.split('|'); if (a !== prev) { filas.push([a, n]); prev = a; }
    fs.writeFileSync(`${O}/${String(n).padStart(4, '0')}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: V ? 92 : 80 })).result.data, 'base64')); if (a === 'cae' && b === 'anda') break;
  }
  fs.writeFileSync(`${O}/filas.json`, JSON.stringify(filas)); console.log(quien, n, JSON.stringify(filas), 'errores', JSON.stringify(logs));
  if (V) execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', '30', '-i', `${O}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-vf', 'crop=trunc(iw/2)*2:trunc(ih/2)*2', `${R}/.pruebas/bichos/${quien}.mp4`]);
} catch (e) { if (e !== 0) { console.log(e); process.exitCode = 1; } } finally { ch.kill(); await w(500); fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); }
process.exit();
