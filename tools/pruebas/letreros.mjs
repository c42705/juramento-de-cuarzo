// Con rivales cerca manda la batalla: el letrero se apaga y el boton de usar ataca. Sin ellos, el letrero se lee.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/letreros.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 8700 + process.pid % 200, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, fallos = 0; const pend = {}, logs = [];
const ok = (titulo, bien, detalle) => { if (!bien) fallos++; console.log(`[${bien ? ' ok ' : 'FALLO'}] ${titulo} -> ${detalle}`); };
try {
  let t; for (let i = 0; i < 60 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result.exceptionDetails ? 'EXC: ' + r.result.exceptionDetails.exception?.description?.slice(0, 300) : r.result.result?.value; };
  await c('Runtime.enable'); await c('Page.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}` });
  for (let i = 0; i < 80; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 40 && await ev('game.state.screen') == 'title'; i++) await w(200);
  await w(600);
  let total = 0;
  for (const z of ['prados_ceniza', 'sendero_molino', 'marisma_sal', 'minas_cuarzo', 'cumbres_heladas', 'bosque_petrificado', 'cripta_ceniza', 'vado_ceniza']) {
    const l = JSON.parse(await ev(`JSON.stringify((()=>{const g=game.interno;if(g.screen==='dialogue')g.closeDialogue(true);game.teleport('${z}');g.screen='playing';window.TODOS=g.enemies.slice();
      return g.currentZone.interactables.filter(i=>i.dialogueId&&!i.cofre&&!i.chestWeapon&&!i.isArenaNpc).map(i=>{
        const o=g.playerGroup.position;o.x=i.x;o.z=i.z+Math.min(.6,i.radius*.5);g.enemies=[];g.updateProximityPrompts();const solo=g.nearestInteractLabel;
        const e=TODOS.find(e=>!e.arch.isBoss);if(!e)return {id:i.id,solo};
        const v=[e.x,e.z,e.dead,e.pasiva];e.dead=false;e.pasiva=false;e.x=o.x+3;e.z=o.z;g.enemies=[e];g.updateProximityPrompts();const pelea=g.nearestInteractLabel;g.comboResetTimer=.5;g.updateProximityPrompts();const golpes=g.nearestInteractLabel;g.comboResetTimer=0;
        e.x=o.x+12;g.updateProximityPrompts();const lejos=g.nearestInteractLabel;[e.x,e.z,e.dead,e.pasiva]=v;g.enemies=TODOS;return {id:i.id,solo,pelea,golpes,lejos,l:i.label}})})())`));
    for (const x of l) { if (x.pelea === undefined) { ok(`${z} ${x.id}: en paz se lee`, Boolean(x.solo), x.solo); continue; } total++; const cartel = /^(Leer|Mirar) /.test(x.l); ok(`${z} ${x.id}${cartel ? '' : ' (personaje: sigue hablando si no se ataca)'}`, x.solo === x.l && (x.pelea !== x.l) === cartel && x.golpes !== x.l && x.lejos === x.l, `solo «${x.solo}» · rival a 3 m «${x.pelea}» · a 12 m «${x.lejos}»`); }
  }
  ok('se han probado letreros con rivales', total > 2, total);
  console.log('errores del juego:', JSON.stringify(logs)); console.log('RESULTADO letreros:', fallos, 'fallos');
} catch (e) { console.log('ERROR', e.message); process.exitCode = 1; }
finally { ch.kill(); srv.kill(); await w(300); try { limpiarPerfil(); } catch {} }
