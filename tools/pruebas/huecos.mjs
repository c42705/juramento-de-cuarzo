// Los tres huecos de arma del menu de equipo: arma -> hueco, hueco -> arma, intercambios, raton y huecos cerrados.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/huecos.mjs   (fotos en .pruebas/huecos_*.jpg)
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
  const foto = async (n) => { await w(250); const r = await c('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); fs.writeFileSync(`${O}/huecos_${n}.jpg`, Buffer.from(r.result.data, 'base64')); };
  const teclas = async (...l) => { for (const k of l) { await ev(`(()=>{for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:'${k}',bubbles:true}));return 1})()`); await w(60); } };
  const est = async () => JSON.parse(await ev(`JSON.stringify((()=>{const g=game.interno,p=g.progress,h=g.hud,q=(s)=>[...document.querySelectorAll('#sela-armas '+s)];return {a:p.equipos.map(e=>e.arma.replace('weapon.','')),mano:p.equippedWeapon.replace('weapon.',''),act:p.equipoActivo,foco:h.huecoFoco,dest:h.huecoDestino,pend:h.armaPendiente,mira:(h.menuEntries[h.menuSelectedIdx]||{}).id,screen:g.screen,n:q('[data-hueco]').length,cerr:q('.cerrado').length,col:q('[data-hueco]').map(b=>b.style.cssText),visto:!document.getElementById('sela-armas').hidden}})())`));
  const mira = (arma) => ev(`(()=>{const h=game.interno.hud;h.menuSelectedIdx=h.menuEntries.findIndex(e=>e.id==='weapon.${arma}');h.renderMenuSelection();return h.menuSelectedIdx})()`);
  const prepara = (n) => ev(`(()=>{const g=game.interno,p=g.progress;if(g.screen==='menu')g.closeMenu();if(g.screen==='dialogue')g.closeDialogue(true);g.screen='playing';p.unlockedWeapons=['weapon.cracked_sword','weapon.vado_blade','weapon.salt_saber','weapon.sun_edge','weapon.quartz_estoc'];p.equippedWeapon='weapon.cracked_sword';p.equipoActivo=0;p.equipos=[];p.bossesDefeated.centinela=${n > 1};p.bossesDefeated.maren=${n > 2};p.equipos=['cracked_sword','vado_blade','salt_saber'].slice(0,${n}).map(a=>({arma:'weapon.'+a,habilidades:[],atb:4}));g.openMenu('equipment');return 1})()`);
  let e;
  await prepara(1); await w(400); e = await est(); await foto('1_uno');
  ok('con un hueco: uno puesto y dos cerrados', e.visto && e.n === 1 && e.cerr === 2, JSON.stringify(e));
  await mira('sun_edge'); await teclas('Enter'); e = await est(); ok('con un hueco equipa directo', e.a[0] === 'sun_edge' && e.mano === 'sun_edge' && e.foco === -1, e.a);
  await prepara(3); await w(300); await foto('2_tres'); e = await est(); ok('tres huecos con color de rareza', e.n === 3 && e.col.every((x) => x.includes('--rareza')), e.col.join(' | '));
  await mira('sun_edge'); await teclas('Enter'); e = await est(); await foto('3_donde'); ok('arma -> el cursor sube a los huecos', e.foco === 0 && e.pend === 'weapon.sun_edge' && e.a[0] === 'cracked_sword', JSON.stringify(e));
  await teclas('ArrowRight', 'ArrowRight', 'Enter'); e = await est(); ok('la pone en el hueco III', e.a.join() === 'cracked_sword,vado_blade,sun_edge' && e.mano === 'cracked_sword' && e.foco === -1, e.a);
  await mira('cracked_sword'); await teclas('KeyF'); e = await est(); ok('triangulo: elegir hueco', e.foco === 0 && !e.pend, e.foco);
  await teclas('ArrowRight', 'Enter'); e = await est(); await foto('4_elige'); ok('hueco -> vuelve a la lista esperando arma', e.dest === 1 && e.foco === -1, JSON.stringify(e));
  await mira('quartz_estoc'); await teclas('Enter'); e = await est(); ok('la siguiente arma va a ese hueco', e.a.join() === 'cracked_sword,quartz_estoc,sun_edge' && e.dest === -1, e.a);
  await mira('sun_edge'); await teclas('Enter', 'Enter'); e = await est(); ok('un arma ya puesta se intercambia (mano)', e.a.join() === 'sun_edge,quartz_estoc,cracked_sword' && e.mano === 'sun_edge', e.a);
  await mira('cracked_sword'); await teclas('Enter', 'ArrowRight', 'Enter'); e = await est(); ok('intercambio entre dos de reserva', e.a.join() === 'sun_edge,cracked_sword,quartz_estoc', e.a);
  await mira('sun_edge'); await teclas('Enter', 'Enter'); e = await est(); ok('la de la mano a reserva', e.a.join() === 'cracked_sword,sun_edge,quartz_estoc' && e.mano === 'cracked_sword', e.a);
  await mira('vado_blade'); await teclas('Enter', 'Escape'); e = await est(); ok('volver cancela sin cerrar el menu', e.screen === 'menu' && e.foco === -1 && e.a[0] === 'cracked_sword', JSON.stringify(e.a));
  await ev(`(()=>{const h=game.interno.hud;h.menuSelectedIdx=0;h.renderMenuSelection();return 1})()`); await teclas('ArrowUp'); e = await est(); ok('arriba desde la primera arma sube a los huecos', e.foco === 0, e.foco); await teclas('ArrowDown'); e = await est(); ok('abajo vuelve a la lista', e.foco === -1, e.foco);
  const clic = async (sel) => { const p = JSON.parse(await ev(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return JSON.stringify([r.x+r.width/2,r.y+r.height/2])})()`)); for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await w(120); };
  await clic('[data-hueco="2"]'); e = await est(); ok('raton: el hueco se puede pulsar', e.dest === 2, e.dest);
  await mira('salt_saber'); await clic('#menu-inspector [data-insp-primary]'); e = await est(); ok('raton: y el boton Equipar lo llena', e.a[2] === 'salt_saber', e.a);
  await teclas('BracketRight'); e = await est(); await foto('5_armadura'); ok('en Armadura siguen a la vista', e.visto && e.n === 3, e.n);
  const rep = await ev(`new Set(game.interno.progress.equipos.map(e=>e.arma)).size`); ok('ningun arma repetida', rep === 3, rep);
  await teclas('Escape'); e = await est(); ok('cerrar sale del menu', e.screen === 'playing', e.screen);
  console.log('errores del juego:', JSON.stringify(logs)); console.log('RESULTADO huecos:', fallos, 'fallos');
} catch (e) { console.log('ERROR', e.message); process.exitCode = 1; }
finally { ch.kill(); srv.kill(); await w(300); try { fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
