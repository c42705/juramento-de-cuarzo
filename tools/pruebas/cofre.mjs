// Cofre suelto de Prados con el primer Perno agrietado.
// Uso: PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/cofre.mjs
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', OC = O + '/dia/oc', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OC, { recursive: true });
const PW = 9500 + process.pid % 200, PD = PW + 300, perfil = `${O}/perfil${process.pid}`; fs.mkdirSync(perfil, { recursive: true });
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
let id = 0, bien = 0, mal = 0, roto = ''; const pend = {}, logs = [];
const ve = (ok, que, dato = '') => { ok ? bien++ : mal++; console.log(ok ? ' bien ' : ' FALLO', que, typeof dato == 'string' ? dato : JSON.stringify(dato)); };
try {
  let t; for (let i = 0; i < 300 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value).join(' ').slice(0, 300)); else if (d.method == 'Network.responseReceived' && d.params.response.status >= 400 && !/favicon/.test(d.params.response.url)) logs.push(d.params.response.status + ' ' + d.params.response.url); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 100) + ' -> ' + r.result.exceptionDetails.exception?.description); return r.result.result?.value; };
  const tecla = async (code, k, vk, ms = 40) => { await c('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k, windowsVirtualKeyCode: vk }); await w(ms); await c('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k, windowsVirtualKeyCode: vk }); await w(100); };
  const pulsa = async (sel) => { const p = await ev(`(()=>{const b=[...document.querySelectorAll(${JSON.stringify(sel)})].find(b=>b.offsetParent);if(!b)return null;b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); if (!p) return false; for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await w(150); return true; };
  const foto = async (n) => { await w(250); fs.writeFileSync(`${OC}/${n}.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
  const url = `http://127.0.0.1:${PW}/${process.env.PAGINA ?? 'index.html'}`;
  const carga = async (btn = '#btn-start') => {
    await c('Page.navigate', { url });
    for (let i = 0; i < 120; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('${btn}')?.offsetParent`)) break; }
    await ev(`document.querySelector('${btn}').click()`);
    for (let i = 0; i < 60 && await ev('game.state.screen') == 'title'; i++) await w(200);
    await w(500);
    await ev(`(()=>{const g=game.interno;if(g.screen!=='playing'){g.closeDialogue?.();g.screen='playing';g.updateTouchControls?.();}return g.screen})()`);
    await w(150);
  };
  await c('Runtime.enable'); await c('Page.enable'); await c('Network.enable'); await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await carga('#btn-start');

  // El primer Perno: cofre fijo de Prados, una sola vez, y se recuerda al volver y al recargar
  const pernos = () => ev(`game.interno.progress.inventory.cracked_bolt??0`), tapa = () => ev(`game.interno.currentZone.interactables.find(i=>i.id==='cofre_perno').cofre.tapa.rotation.x`);
  const n0 = await pernos();
  await ev(`(()=>{const g=game.interno;g.loadZone('prados_ceniza',-16.2,8.6);})()`); await w(1500);
  await ev(`(()=>{const g=game.interno;for(const e of g.enemies)e.group&&(e.group.position.x+=0);g.playerInvuln=99;})()`);
  ve(await ev(`game.interno.nearestInteractLabel`) === 'Abrir el cofre', 'junto al cofre sale «Abrir el cofre»', await ev(`game.interno.nearestInteractLabel`));
  await foto('cofre_cerrado');
  await ev(`game.interno.nearestInteractAction()`); await w(900);
  ve(await pernos() === n0 + 1, 'da 1 Perno agrietado', `${n0} -> ${await pernos()}`);
  ve(Math.abs(await tapa() + 1.9) < 0.01, 'la tapa queda abierta', await tapa());
  await ev(`(()=>{const g=game.interno;g.closeMenu?.();[...document.querySelectorAll('button')].find(b=>b.offsetParent&&/aceptar/i.test(b.textContent))?.click()})()`); await w(300);
  await ev(`game.interno.nearestInteractAction?.()`); await w(200);
  ve(await pernos() === n0 + 1, 'no se repite'); await foto('cofre_abierto');
  await ev(`game.interno.loadZone('vado_ceniza',0,0)`); await w(1200); await ev(`game.interno.loadZone('prados_ceniza',-13,8)`); await w(1200);
  ve(await ev(`(()=>{const i=game.interno.currentZone.interactables.find(i=>i.id==='cofre_perno');return i.label==='Cofre vacío'&&!i.cofre})()`), 'al volver a la zona sigue abierto'); await foto('cofre_desde_entrada');
  ve(await ev(`(()=>{const g=game.interno,c=g.currentZone.colliders,i=g.currentZone.interactables.find(i=>i.id==='cofre_perno');return c.filter(q=>Math.hypot(q.x-i.x,q.z-i.z)<q.r+0.75&&q.r!==0.75).length})()`) === 0, 'nada lo tapa');
} catch (e) { roto = e.stack; } finally {
  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
  ch.kill(); srv.kill(); await w(400); fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); process.exit(roto || mal || logs.length ? 1 : 0);
}
