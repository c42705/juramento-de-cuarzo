// Ascua de resurreccion: elegir al caer, escena de la luz, 30 % de vida, barras de los tres equipos llenas y campo de fuerza de 5 s.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/ascua.mjs [video]   (fotos en .pruebas/ascua_*.jpg)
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
  const J = async (e) => JSON.parse(await ev(`JSON.stringify((()=>{const g=game.interno,p=g.progress;${e}})())`));
  const foto = async (n) => { const r = await c('Page.captureScreenshot', { format: 'jpeg', quality: 86 }); fs.writeFileSync(`${O}/ascua_${n}.jpg`, Buffer.from(r.result.data, 'base64')); };
  const tecla = (code) => ev(`(()=>{for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:'${code}',bubbles:true}));return 1})()`);
  await ev(`(()=>{const g=game.interno; while(g.screen==='dialogue'){ g.hud.handleDialogueAccept(); game.sim(.1); } game.teleport('prados_ceniza'); g.screen='playing'; return 1})()`); for (let i = 0; i < 60 && await ev(`game.interno.currentZone?.id`) !== 'prados_ceniza'; i++) await w(100); await w(3500);
  const cae = async (ascuas) => { await ev(`(()=>{const g=game.interno,p=g.progress;if(g.screen==='dialogue')g.closeDialogue?.(true);g.screen='playing';g.playerStatuses=[];p.inventory.resurrection_ember=${ascuas};p.hp=1;p.atb=0;p.equipos.forEach(e=>e.atb=0);g.invulnTimer=0;const o=g.playerGroup.position;for(const [i,e] of g.enemies.filter(e=>!e.dead).slice(0,3).entries()){e.x=o.x+[1.2,-1.3,.4][i];e.z=o.z+[.3,.5,-1][i];}g.damagePlayer(500,undefined,o.x+1,o.z);return 1})()`); };
  const EST = `const m=g.hud.endingModal;return {screen:g.screen,modal:m.classList.contains('visible'),t:g.hud.endingTitle.textContent,op:[...m.querySelectorAll('.caida-opciones b')].map(b=>b.textContent),sel:[...m.querySelectorAll('.caida-opciones button')].findIndex(b=>b.classList.contains('sel')),asc:p.inventory.resurrection_ember,hp:p.hp,max:p.maxHp,atb:p.atb,eq:p.equipos.map(e=>e.atb),campo:+g.campoAscua.toFixed(2),renacer:+g.renacer.toFixed(2),zona:g.currentZone.id}`;
  const caido = async () => { for (let i = 0; i < 80 && !(await ev(`game.interno.hud.endingModal.classList.contains('visible')`)); i++) await w(100); await w(600); };
  let e;
  if (process.argv[2] === 'video') { // cuadro a cuadro, a 20 por segundo de juego
    const D = O + '/ascua_v'; fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D);
    await cae(2); await caido(); await ev(`(()=>{const g=game.interno;window.PASO=g.stepSimulation.bind(g);g.stepSimulation=()=>{};return 1})()`);
    let n = 0; const cuadro = async () => { const r = await c('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); fs.writeFileSync(`${D}/${String(n++).padStart(4, '0')}.jpg`, Buffer.from(r.result.data, 'base64')); };
    for (let i = 0; i < 16; i++) await cuadro();
    await tecla('Enter');
    for (let i = 0; i < 172; i++) { await ev(`(()=>{for(let i=0;i<3;i++)PASO(1/60);return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))})()`); await cuadro(); }
    console.log('cuadros', n);
  } else {
    await cae(2); await caido(); e = await J(EST); await foto('1_eleccion');
    ok('al caer avisa y da a elegir', e.modal && e.op.length === 2 && e.sel === 0 && e.asc === 2 && e.screen === 'gameover', JSON.stringify(e));
    await tecla('ArrowDown'); e = await J(EST); ok('la flecha pasa a aceptar la muerte', e.sel === 1, e.sel); await tecla('ArrowUp');
    await tecla('Enter'); for (let i = 0; i < 60 && !((e = await J(EST)).renacer > 0 && e.renacer < 1.5); i++) await w(60); await foto('2_luz');
    ok('acepta: gasta una, 30 % de vida, barras llenas', !e.modal && e.asc === 1 && e.hp === Math.round(e.max * 0.3) && e.atb === 4 && e.eq.every((x) => x === 4), JSON.stringify(e));
    for (let i = 0; i < 20 && (await J(EST)).screen !== 'playing'; i++) await w(150);
    await w(500); await foto('3_campo');
    e = await J(`const o=g.playerGroup.position,h=p.hp;g.damagePlayer(999,undefined,o.x,o.z);return {vivos:g.enemies.filter(e=>!e.dead).length,min:+Math.min(...g.enemies.filter(e=>!e.dead).map(e=>Math.hypot(e.x-o.x,e.z-o.z))).toFixed(2),hp:p.hp===h,campo:g.campoAscua,screen:g.screen}`);
    ok('campo de fuerza: nadie dentro y sin daño', e.screen === 'playing' && e.min >= 2.5 && e.hp && e.campo > 3.5, JSON.stringify(e));
    await ev(`(()=>{const g=game.interno,o=g.playerGroup.position,e=window.UNO=g.enemies.find(e=>!e.dead);e.x=o.x+.6;e.z=o.z+.2;return 1})()`); await w(120); await foto('4_dentro'); await w(600); e = await J(`const o=g.playerGroup.position;return +Math.hypot(UNO.x-o.x,UNO.z-o.z).toFixed(2)`); ok('expulsa al que estaba dentro', e >= 2.6, e);
    const t0 = Date.now(); while ((await J(EST)).campo > 0 && Date.now() - t0 < 9000) await w(100);
    ok('el campo dura unos 5 s y se va', Date.now() - t0 < 6500, `${((Date.now() - t0) / 1000 + 1.3).toFixed(1)} s`);
    await w(900); e = await J(`g.invulnTimer=0;const h=p.hp;g.damagePlayer(3);return {baja:p.hp<h,ve:g.ascua.group.visible}`); ok('despues vuelve a recibir daño', e.baja && !e.ve, JSON.stringify(e));
    await cae(1); await caido(); await tecla('ArrowDown'); await tecla('Enter'); await w(900); e = await J(EST);
    ok('aceptar el destino: a Vado sin gastar el ascua', e.screen === 'playing' && e.zona === 'vado_ceniza' && e.asc === 1 && e.hp === e.max, JSON.stringify(e));
    await cae(0); await caido(); e = await J(EST); ok('sin ascuas: la pantalla de derrota de siempre', e.modal && e.op.length === 0 && e.screen === 'gameover', JSON.stringify(e));
    console.log('errores del juego:', JSON.stringify(logs)); console.log('RESULTADO ascua:', fallos, 'fallos');
  }
} catch (e) { console.log('ERROR', e.message); process.exitCode = 1; }
finally { ch.kill(); srv.kill(); await w(300); try { fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
