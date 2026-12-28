// Foto de personajes, letreros y altares de cada zona en muchos momentos.  MODO=guarda|compara NOMBRE=antes PAGINA=.pruebas/lead.html node --experimental-websocket tools/contenido/lugares.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from '../pruebas/perfil.mjs';
import { carga as cargaTs, momentos } from './foto.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', OC = O + '/dia/oc', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OC, { recursive: true });
const PW = 9500 + process.pid % 200, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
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

  const N = { vado_ceniza: 2, prados_ceniza: 3, sendero_molino: 3, vega_cuarzo: 3, sima_cuarzo: 3, alto_sello: 2, cripta_ceniza: 2, capilla_escarcha: 2, claustro_juicio: 2, minas_cuarzo: 2, marisma_sal: 2, cumbres_heladas: 2, bosque_petrificado: 2 };
  const m = await cargaTs(`export { createDefaultProgress } from './src/systems/storage';`), E = momentos(m.createDefaultProgress(), 24), F = `${O}/contenido/lugares_${process.env.NOMBRE ?? 'antes'}.json`, lugares = {};
  const TODAS = ['vado_ceniza', 'prados_ceniza', 'sendero_molino', 'vega_cuarzo', 'sima_cuarzo', 'alto_sello', 'cripta_ceniza', 'capilla_escarcha', 'claustro_juicio', 'minas_cuarzo', 'marisma_sal', 'cumbres_heladas', 'bosque_petrificado', 'balsa_hundida', 'camara_horno', 'abside_coro', 'altar_helado'];
  E.forEach((p, i) => { for (const z of TODAS) for (const k of ['suelto_0', 'suelto_1', 'suelto_2', 'cofre_perno', 'cofre_llave']) if ((i + k.length + z.length) % 3 === 0) p.mazmorras.push(`${z}:${k}`); });
  for (const z of TODAS)
    lugares[z] = JSON.parse(await ev(`(()=>{const g=game.interno,D=${JSON.stringify(E)},F=v=>+(+v).toFixed(3),ord=l=>l.sort((a,b)=>JSON.stringify(a)<JSON.stringify(b)?-1:1);return JSON.stringify(D.slice(0,${['vado_ceniza', 'alto_sello', 'sendero_molino', 'vega_cuarzo', 'sima_cuarzo'].includes(z) ? 24 : 5}).map(d=>{g.progress=JSON.parse(JSON.stringify(d));g.loadZone('${z}',0,16);for(let n=0;n<5&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();const Z=g.currentZone;
      return {gente:ord(Z.interactables.map(i=>[i.id,F(i.x),F(i.z),i.radius,i.label,i.dialogueId??null,i.spritePath??null,i.spriteScale??null,!!i.isArenaNpc,i.accion??null,i.cofre?[i.cofre.item,i.cofre.cantidad,i.cofre.monedas??0,i.cofre.clave]:null,g.npcPatrols.some(n=>n.id===i.id)])),
        salidas:ord(Z.portals.map(p=>[p.targetZone,F(p.x),F(p.z),p.radius,F(p.targetX),F(p.targetZ),p.label,p.gateId??null,p.requiresKeyItem??null,p.lockedReason??null])),rivales:Z.enemySpawns.map(e=>[e.id,e.kind,F(e.x),F(e.z),!!e.isBoss]),choques:ord(Z.colliders.map(c=>[F(c.x),F(c.z),F(c.r)])),piezas:Z.group.children.length}}))})()`));
  if (process.env.MODO === 'guarda') { fs.writeFileSync(F, JSON.stringify(lugares)); ve(true, 'guardada ' + F); }
  else { const a = JSON.parse(fs.readFileSync(F, 'utf8')); for (const z in a) { const i = a[z].findIndex((x, k) => JSON.stringify(x) !== JSON.stringify(lugares[z][k])); const K = i < 0 ? '' : Object.keys(a[z][i]).find((k) => JSON.stringify(a[z][i][k]) !== JSON.stringify(lugares[z][i][k])); const dif = (x, y) => (Array.isArray(x) ? x.filter((q) => !y.some((t) => JSON.stringify(t) === JSON.stringify(q))) : x); ve(i < 0, z + ' igual que antes', i < 0 ? '' : { K, antes: dif(a[z][i][K], lugares[z][i][K]), ahora: dif(lugares[z][i][K], a[z][i][K]) }); } }
} catch (e) { roto = e.stack; } finally {
  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
  ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(roto || mal || logs.length ? 1 : 0);
}
