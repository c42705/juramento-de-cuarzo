// Abre prueba/estilos.html sin ventana y guarda fotos en .pruebas/estilos/   node --experimental-websocket tools/pruebas/estilos.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas/estilos', w = (m) => new Promise((r) => setTimeout(r, m)), PD = 9500 + process.pid % 300; fs.mkdirSync(O, { recursive: true });
async function prueba() {
const perfil = crearPerfil();
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1600,1000', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' }); let id = 0; const pend = {}, logs = [];
registrarNavegador(ch);
try {
  let t; for (let i = 0; i < 50 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 400)); else if (d.method == 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 500)); };
  const ev = async (e) => (await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result.result?.value, foto = async (n, todo) => fs.writeFileSync(`${O}/${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 88, captureBeyondViewport: !!todo })).result.data, 'base64'));
  await c('Runtime.enable'); await c('Page.enable'); await c('Page.navigate', { url: 'file://' + R + '/prueba/estilos.html' }); const t0 = Date.now(); let ok; for (let i = 0; i < 140 && !ok; i++) { await w(400); ok = await ev('!!window.ESTILOS?.listo'); } console.log('lista', ok, ((Date.now() - t0) / 1000).toFixed(1) + ' s', await ev("document.querySelector('#carga').textContent"));
  if (process.argv[2] == 'hornea') { // base con volumen de cada arbol, para tools/mundo/pieles.py
    fs.mkdirSync(R + '/tools/mundo/arboles', { recursive: true }); for (const n of ['pino0', 'pino1', 'pino2', 'arbol0', 'arbol1', 'arbusto0', 'arbusto1']) fs.writeFileSync(`${R}/tools/mundo/arboles/${n}.png`, Buffer.from((await ev(`ESTILOS.hornea('${n}')`)).split(',')[1], 'base64')); return;
  }
  await w(1500); await foto('juntas'); for (const m of ['hoy', 'a', 'b', 'c']) { await ev(`document.querySelector('[data-modo=${m}]').click()`); await w(700); await foto(m); } await ev("document.querySelector('#noche').click()"); await ev("document.querySelector('[data-modo=b]').click()"); await w(600); await foto('b_noche');
  console.log('fps', await ev('new Promise(r=>{let n=0,t=performance.now();(function k(){n++;performance.now()-t<2000?requestAnimationFrame(k):r(n/2)})()})'), 'ancho sobra', await ev('document.documentElement.scrollWidth-innerWidth'));
  for (const [i, y] of [1, 2, 3].entries()) { await ev(`document.querySelectorAll('.cab')[${i == 2 ? 1 : 0}].scrollIntoView();scrollBy(0,${i == 1 ? 1000 : 0})`); await w(500); await foto('tabla' + y); }
} finally { console.log('errores', JSON.stringify([...new Set(logs)].slice(0, 6), null, 1)); ch.kill(); limpiarPerfil(); }
}
await prueba();
