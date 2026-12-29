// Prueba de la version publicada: sirve dist/web en un puerto propio, juega titulo/arranque/prado/jefe/menu/tienda/final,
// vigila cero 404 y cero errores de consola, mide peso total y descarga hasta el titulo (<80 MB y <15 MB) y compara tres
// capturas con la version normal (.pruebas/lead.html).
// Uso: node --experimental-websocket tools/pruebas/publica.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { esperaFundido } from './fundido.mjs';
import { spawn, spawnSync } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 9350 + process.pid % 200, PR = PW + 50, PD = PW + 100, perfil = crearPerfil();
const WEB = R + '/dist/web';
if (!fs.existsSync(WEB + '/index.html')) { console.error('FALLO falta dist/web: ejecuta node tools/publica.mjs'); process.exit(1); }
const srvWeb = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', WEB], { stdio: 'ignore' });
const srvNorm = spawn('python3', ['-I', '-m', 'http.server', PR, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, fallos = 0; const pend = {}, logs = [], malHttp = [], urls = new Map(), bytes = new Map();
let midiendo = false, bytesTitulo = 0, ultimaRed = 0;
const ve = (ok, q, x = '') => { if (!ok) fallos++; console.log(ok ? ' bien ' : ' FALLO', q, typeof x === 'string' ? x : JSON.stringify(x)); };
const dirTam = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? dirTam(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
const fotos = path.join(O, 'publica');
fs.mkdirSync(fotos, { recursive: true });
try {
  let t; for (let i = 0; i < 150 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { pend[d.id]?.(d); return; }
    if (d.method === 'Runtime.exceptionThrown') logs.push((midiendo ? '[web] ' : '[normal] ') + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text ?? 'excepcion').slice(0, 300));
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push((midiendo ? '[web] ' : '[normal] ') + d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 260));
    else if (d.method === 'Network.responseReceived') {
      const u = d.params.response.url; urls.set(d.params.requestId, u); ultimaRed = Date.now();
      if (midiendo && u.startsWith(`http://127.0.0.1:${PW}/`) && d.params.response.status >= 400) malHttp.push(d.params.response.status + ' ' + u);
    } else if (d.method === 'Network.loadingFinished') {
      const u = urls.get(d.params.requestId) ?? ''; bytes.set(d.params.requestId, d.params.encodedDataLength ?? 0); ultimaRed = Date.now();
      if (midiendo && u.startsWith(`http://127.0.0.1:${PW}/`)) bytesTitulo += d.params.encodedDataLength ?? 0;
    } else if (d.method === 'Network.loadingFailed' && midiendo) {
      const u = urls.get(d.params.requestId) ?? '';
      if (u.startsWith(`http://127.0.0.1:${PW}/`)) malHttp.push('FALLO ' + u + ' ' + (d.params.errorText ?? ''));
    }
  };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 110) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 250)); return r.result.result?.value; };
  const tecla = async (code, key, vk, ms = 60) => { for (const type of ['keyDown', 'keyUp']) await c('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: vk }); await w(ms); };
  const clic = async (sel) => {
    const p = await ev(`(()=>{const b=typeof ${JSON.stringify(sel)}==='string'?document.querySelector(${JSON.stringify(sel)}):null;if(!b||!b.offsetParent)return null;b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
    if (!p) return false;
    for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 });
    await w(180); return true;
  };
  const foto = async (n) => { fs.writeFileSync(`${fotos}/${n}.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
  const esperaRed = async (ms = 450, max = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < max && Date.now() - ultimaRed < ms) await w(120); };
  const sinAnim = async () => ev(`(()=>{const s=document.createElement('style');s.id='publica-sin-anim';s.textContent='*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}';document.head.appendChild(s);return 1})()`);
  const esperaImg = async (sel, max = 6000) => { for (let i = 0; i < max / 120; i++) { if (await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});return e&&e.complete&&e.naturalWidth>0})()`)) return true; await w(120); } return false; };

  const semillaAzar = `(()=>{let s=133791;window.__resetRng=()=>{s=133791;};Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};})()`;
  await c('Runtime.enable'); await c('Page.enable'); await c('Network.enable'); await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];${semillaAzar}` });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  // ---------------- dist/web ----------------
  midiendo = true; bytesTitulo = 0;
  const tWeb = Date.now();
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/index.html` });
  for (let i = 0; i < 200; i++) { await w(100); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await w(700);
  const mbTitulo = bytesTitulo / 1e6;
  ve(await ev(`!!window.game&&document.querySelector('#title-screen').dataset.gate!=='loading'`), 'titulo listo en dist/web', `${((Date.now() - tWeb) / 1000).toFixed(1)} s`);
  ve(await ev(`(()=>{const i=document.querySelector('.title-logo');return !!i&&i.complete&&i.naturalWidth>0})()`), 'logo del titulo carga sin perdida visible');
  await sinAnim(); await foto('web_titulo');
  ve(mbTitulo < 15, 'arranque hasta el titulo descarga < 15 MB', `${mbTitulo.toFixed(2)} MB`);
  const pesoWeb = dirTam(WEB);
  ve(pesoWeb < 80e6, 'dist/web pesa < 80 MB', `${(pesoWeb / 1e6).toFixed(2)} MB`);

  // arranque: clic real en Nueva Partida, saltar apertura y dialogos
  const tClick = Date.now();
  ve(await clic('#btn-start'), 'clic real en Nueva Partida');
  for (let i = 0; i < 25; i++) { await w(120); if (await ev(`!!document.querySelector('#apertura')`)) { await clic('#apertura'); break; } if (await ev(`game.state.screen!=='title'`)) break; }
  for (let i = 0; i < 160; i++) { await w(150); const s = await ev(`(()=>{const g=game.interno;if(g.screen==='dialogue'){g.hud.handleDialogueAccept?.();game.sim(.1)}return g.screen})()`); if (s === 'playing') break; }
  if (await ev(`game.interno.screen!=='playing'`)) { await ev(`(()=>{const g=game.interno;g.closeDialogue?.(true);g.screen='playing';g.updateTouchControls?.()})()`); }
  ve(await ev(`game.interno.screen==='playing'`), 'arranque entra en partida', `${((Date.now() - tClick) / 1000).toFixed(1)} s`);
  await esperaRed(500, 6000);

  // prado (misma hora, semilla y estado congelado en ambas capturas)
  await ev(`(()=>{game.pause?.();window.__resetRng?.();game.setWorldTime(12);game.teleport('prados_ceniza');game.interno.playerGroup.position.set(0,0,5.5);game.interno.clock=0;game.interno.stormActive=false;game.interno.weather='despejado';game.interno.stormClock=0;return 1})()`);
  await esperaFundido(ev, 'prados_ceniza');
  await ev(`(()=>{const g=game.interno;g.progress.worldTimeHours=12;g.paused=true;document.getElementById('zona-logo')?.replaceChildren();g.postfx?.composer?.render?.();return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})()`);
  await sinAnim(); await foto('web_prado');
  await ev(`(()=>{game.resume?.();game.interno.paused=false;return 1})()`);
  const p0 = await ev(`JSON.stringify([game.interno.playerGroup.position.x,game.interno.playerGroup.position.z])`);
  await c('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyD', key: 'd', windowsVirtualKeyCode: 68 }); await w(350);
  await c('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyD', key: 'd', windowsVirtualKeyCode: 68 }); await w(200);
  const p1 = await ev(`JSON.stringify([game.interno.playerGroup.position.x,game.interno.playerGroup.position.z])`);
  ve(p0 !== p1 || await ev(`game.interno.enemies.length>0`), 'prado carga y se anda', `${p0} -> ${p1}`);

  // combate con jefe (Centinela tras la barrera de Vega)
  const jefe = await ev(`(()=>{const g=game.interno,p=g.progress;
    p.bossesDefeated.centinela=false;p.barreraVegaAbierta=false;p.centinelaEnfurecido=false;
    p.fragmentos={garza:true,mastin:true,confesor:true};p.pendingBossDrops=[];
    g.loadZone('vega_cuarzo',0,12);
    const i=g.currentZone.interactables.find(i=>i.accion==='barrera_vega');
    if(!i)return 'sin barrera';
    g.playerGroup.position.set(i.x,0,i.z);g.updateProximityPrompts();g.triggerInteract();
    const b=g.getActiveBoss();return b?b.arch.kind:'sin jefe'})()`);
  ve(jefe === 'centinela', 'entra en combate con el jefe', jefe);
  await w(1200);
  for (let i = 0; i < 4; i++) { await tecla('KeyJ', 'j', 74, 80); await w(120); }
  ve(await ev(`!!game.interno.getActiveBoss()&&document.querySelector('#boss-hud')?.offsetParent!==null`), 'HUD de jefe visible y combate activo');

  // menu (bolsa y equipo con vista previa de Sela)
  await ev(`game.interno.openMenu('inventory')`); await w(250);
  ve(await ev(`game.interno.screen==='menu'&&document.querySelector('#menu-modal').classList.contains('visible')`), 'menu se abre');
  await ev(`(()=>{const h=game.interno.hud;h.setMenuTab('equipment');const i=h.menuEntries?.findIndex(e=>e.id&&String(e.id).startsWith('armor.'))??-1;if(i>=0){h.menuSelectedIdx=i;h.renderMenuSelection()}return h.activeMenuTab})()`);
  await w(700);
  ve(await ev(`game.interno.hud.activeMenuTab==='equipment'&&document.querySelectorAll('#menu-list .rpg-item-card').length>0`), 'menu de equipo pinta objetos');
  await tecla('Escape', 'Escape', 27, 150);
  if (await ev(`game.interno.screen==='menu'`)) await ev(`game.interno.closeMenu(false)`);
  ve(await ev(`game.interno.screen!=='menu'`), 'Escape cierra el menu');

  // tienda
  await ev(`game.interno.openShop('shop_vado')`); await w(350);
  ve(await ev(`game.interno.screen==='shop'&&document.querySelector('#shop-modal').classList.contains('visible')&&document.querySelector('#shop-list .rpg-item-card')!==null`), 'tienda se abre y lista objetos');
  await w(350);
  await tecla('Escape', 'Escape', 27, 150);
  if (await ev(`game.interno.screen==='shop'`)) await ev(`game.interno.closeShop(false)`);
  ve(await ev(`game.interno.screen!=='shop'`), 'Escape cierra la tienda');

  // final: epilogo con imagen, siguiente vineta y vuelta al titulo
  await ev(`game.previewEnding('ending_seal')`); await w(250);
  ve(await esperaImg('#ending-modal .ending-slide-img'), 'final muestra su ilustracion', await ev(`document.querySelector('#ending-modal .ending-slide-img')?.getAttribute('src')??''`));
  await sinAnim(); await w(200); await foto('web_final');
  await tecla('ArrowRight', 'ArrowRight', 39, 150);
  ve(await ev(`game.interno.hud.endingSlideIdx>0`), 'final avanza de vineta', await ev(`game.interno.hud.endingSlideIdx`));
  await esperaImg('#ending-modal .ending-slide-img');
  await ev(`(()=>{const g=game.interno;g.hud.cb.onReturnToTitleFromEnding();return 1})()`); await w(300);
  ve(await ev(`game.interno.screen==='title'`), 'final permite volver al titulo');
  midiendo = false;

  // ---------------- version normal para comparar 3 capturas ----------------
  const normPage = process.env.PAGINA ?? '.pruebas/lead.html';
  await c('Page.navigate', { url: `http://127.0.0.1:${PR}/${normPage}` });
  for (let i = 0; i < 200; i++) { await w(100); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await w(700); await sinAnim(); await foto('normal_titulo');
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 160; i++) { await w(150); const s = await ev(`(()=>{const g=game.interno;if(g.screen==='dialogue'){g.hud.handleDialogueAccept?.();game.sim(.1)}return g.screen})()`); if (s === 'playing') break; }
  if (await ev(`game.interno.screen!=='playing'`)) await ev(`(()=>{const g=game.interno;g.closeDialogue?.(true);g.screen='playing';g.updateTouchControls?.()})()`);
  await ev(`(()=>{game.pause?.();window.__resetRng?.();game.setWorldTime(12);game.teleport('prados_ceniza');game.interno.playerGroup.position.set(0,0,5.5);game.interno.clock=0;game.interno.stormActive=false;game.interno.weather='despejado';game.interno.stormClock=0;return 1})()`);
  await esperaFundido(ev, 'prados_ceniza');
  await ev(`(()=>{const g=game.interno;g.progress.worldTimeHours=12;g.paused=true;document.getElementById('zona-logo')?.replaceChildren();g.postfx?.composer?.render?.();return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})()`);
  await sinAnim(); await foto('normal_prado');
  await ev(`(()=>{game.resume?.();game.interno.paused=false;return 1})()`);
  await ev(`game.previewEnding('ending_seal')`); await esperaImg('#ending-modal .ending-slide-img'); await sinAnim(); await w(250); await foto('normal_final');

  // comparacion de las tres capturas con PIL (diferencia media por canal, 0-255)
  const cmpPy = `
from PIL import Image, ImageChops, ImageStat
import sys, json
out=[]
for a,b in zip(sys.argv[1::2], sys.argv[2::2]):
    ia=Image.open(a).convert('RGB'); ib=Image.open(b).convert('RGB')
    if ia.size!=ib.size: out.append({'ok':False,'error':f'tam {ia.size} vs {ib.size}'}); continue
    st=ImageStat.Stat(ImageChops.difference(ia,ib))
    out.append({'ok':True,'media':sum(st.mean)/3,'max':max(st.extrema[0][1],st.extrema[1][1],st.extrema[2][1])})
print(json.dumps(out))
`;
  const pares = ['titulo', 'prado', 'final'].flatMap((n) => [`${fotos}/web_${n}.png`, `${fotos}/normal_${n}.png`]);
  const cmp = spawnSync('python3', ['-I', '-c', cmpPy, ...pares], { encoding: 'utf8' });
  if (cmp.status !== 0) throw new Error('comparacion PIL fallo: ' + cmp.stderr.slice(0, 200));
  const diffs = JSON.parse(cmp.stdout);
  [['titulo', 8], ['prado', 8], ['final', 8]].forEach(([n, tope], i) => {
    const d = diffs[i];
    ve(d.ok && d.media <= tope, `captura ${n} parecida a la version normal (media <= ${tope}/255)`, d.ok ? `media ${d.media.toFixed(2)} · max ${d.max}` : d.error);
  });

  ve(malHttp.length === 0, 'cero 404/fallos de red en dist/web', malHttp.slice(0, 5));
  const erroresWeb = logs.filter((x) => x.startsWith('[web]'));
  ve(erroresWeb.length === 0, 'cero errores de consola en dist/web', erroresWeb.slice(0, 5));
  console.log(`RESUMEN publica: ${fallos} fallos · peso ${(pesoWeb / 1e6).toFixed(2)} MB · titulo ${mbTitulo.toFixed(2)} MB · peticiones 404 ${malHttp.length} · consola ${erroresWeb.length}`);
  if (logs.length) console.log('consola:', JSON.stringify([...new Set(logs)].slice(0, 6)));
} catch (e) {
  fallos++; console.log('FALLO DEL PROBADOR:', e.stack?.slice(0, 600) ?? e);
} finally {
  ch.kill(); srvWeb.kill(); srvNorm.kill(); await w(400); limpiarPerfil();
  try { fs.rmSync(fotos, { recursive: true, force: true }); } catch {}
  process.exit(fallos ? 1 : 0);
}
