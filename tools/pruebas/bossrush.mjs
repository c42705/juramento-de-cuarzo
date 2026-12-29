// Boss Rush: cuando se abre, los seis en orden, que no toca la partida, caida, reintento, resultados y salida.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/bossrush.mjs   (fotos en .pruebas/dia/oc/rush_*.png)
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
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
  const S = async (x) => { const r = await ev(`(()=>{const g=game.interno,p=g.progress;${x}})()`); return typeof r === 'string' && /^[[{]/.test(r) ? JSON.parse(r) : r; };
  const hasta = async (x, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await S(`return !!(${x})`)) return true; await w(120); } return false; };
  const sim = (s) => S(`for(let i=0;i<${s}*20;i++)game.sim(.05)`);
  const visible = () => S(`g.hud.setReady(true);return getComputedStyle(document.getElementById('btn-rush')).display!=='none'`);
  await S(`for(let n=0;n<5&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();g.hud.rushAbierto=false`);
  ve(!(await visible()), 'sin haber visto un final el modo no aparece');
  // una partida terminada, en el Vado, con poca vida
  await S(`game.nivel(72);p.endingReached='ending_ash';p.bossesDefeated={centinela:true,maren:true,rey_ciego:true};for(const k in p.subjefesVencidos)p.subjefesVencidos[k]=true;p.inventory.potion_minor=5;p.inventory.resurrection_ember=0;p.coins=321;g.loadZone('vado_ceniza',2,6);p.hp=111;g.screen='title';g.hud.showTitle(true);g.hud.rushAbierto=true;g.hud.setReady(true);window.P0=p;window.F0=JSON.stringify({...p,horasMundo:0,worldTimeHours:0})`);
  await w(300); await foto('rush_titulo');
  ve(await S(`return g.hud.getVisibleTitleButtons().map(b=>b.textContent).join('|')`) === 'Nueva Partida|Continuar|Boss Rush|Opciones', 'el boton sale en el menu, entre Continuar y Opciones');
  await S(`document.getElementById('btn-rush').click()`);
  ve(await hasta(`g.rush&&g.screen==='playing'&&g.enemies.length===1`), 'empieza con un solo rival');
  const orden = ['garza_blanca', 'mastin_brasas', 'confesor_pendulo', 'centinela', 'viejo_ambar', 'maren', 'perforador_geoda', 'juez_campana', 'rey_ciego'];
  for (let i = 0; i < orden.length; i++) {
    const e = await S(`const e=g.enemies.filter(e=>!e.dead);return JSON.stringify({n:e.length,kind:e[0]?.arch.kind,nivel:e[0]?.nivel,pasiva:!!e[0]?.pasiva,noc:!!e[0]?.nocturno,llena:p.hp===p.maxHp&&p.atb===4,zona:p.zone,d:+Math.hypot(e[0]?.x-g.playerGroup.position.x,e[0]?.z-g.playerGroup.position.z).toFixed(1),poc:p.inventory.potion_minor,sigue:${i}===0||p.score===777})`);
    ve(e.n === 1 && e.kind === orden[i] && e.nivel >= 72 && !e.pasiva && !e.noc && e.llena && e.d < 14 && e.poc === (i ? 4 : 5) && e.sigue, `combate ${i + 1}: ${orden[i]}, a la altura de Sela y ella entera`, e);
    await S(`p.hp=p.maxHp=99999`); await sim(3); await w(500); await foto('rush_' + i);
    const pelea = await S(`const e=g.enemies.find(e=>!e.dead),o=g.playerGroup.position;return JSON.stringify({d:+Math.hypot(e.x-o.x,e.z-o.z).toFixed(1),t:+g.rush.t.toFixed(1),rot:g.hud.bossPhaseEl.textContent})`);
    ve(pelea.d < e.d || pelea.d < 4, `combate ${i + 1}: el jefe va a por ella`, pelea);
    if (i === 0) {
      ve(await S(`g.nearestInteractAction=null;g.loadZone;g.playerGroup.position.set(0,0,19);g.updateInteractions?.();game.sim(.02);return g.nearestInteractAction===null`), 'no se puede salir por las puertas');
      await S(`p.inventory.potion_minor=4;p.equippedAccessory='acc.none';p.score=777`);
    }
    if (i === 1) { // cae y reintenta
      await S(`p.hp=1;g.invulnTimer=0;const e=g.enemies.find(e=>!e.dead);g.damagePlayer(9999,undefined,e.x,e.z,e,true)`);
      ve(await hasta(`g.hud.endingModal.classList.contains('visible')&&g.caidaMuerte<=0`), 'al caer ofrece reintentar o salir', await S(`return g.hud.endingTitle.textContent`));
      await w(600); await foto('rush_caida');
      await S(`g.hud.confirmEndingAction()`);
      ve(await hasta(`g.screen==='playing'&&g.rush.i===1&&g.rush.tiempos.length===1&&p.hp===p.maxHp`), 'reintentar vuelve al mismo combate');
    }
    const m0 = await S(`return JSON.stringify([p.coins,p.xp,p.pendingBossDrops.length,g.liveCoinPickups.length])`);
    await S(`const e=g.enemies.find(e=>!e.dead&&e.arch.kind==='${orden[i]}');e.invulnerable=false;e.phase=3;e.phaseTransitionState='none';e.hp=1;g.damageEnemy(e,9999,'crystal')`);
    const m1 = await S(`return JSON.stringify([p.coins,p.xp,p.pendingBossDrops.length,g.liveCoinPickups.length])`);
    ve(JSON.stringify(m0) === JSON.stringify(m1), `combate ${i + 1}: sin botin ni experiencia`, m1);
    if (i < orden.length - 1) ve(await hasta(`(()=>{for(let i=0;i<10&&g.rush.i===${i};i++)game.sim(.05);return g.rush.i===${i + 1}})()`), `combate ${i + 1}: tras un respiro pasa al siguiente`);
  }
  ve(await hasta(`(()=>{for(let i=0;i<10&&g.screen==='playing';i++)game.sim(.05);return g.hud.endingModal.classList.contains('visible')})()`), 'al caer el sexto salen los resultados', await S(`return g.hud.endingBody.innerText.replace(/\\s+/g,' ').slice(0,260)`));
  await w(600); await foto('rush_fin');
  await S(`g.hud.confirmEndingAction()`);
  const v = await S(`return JSON.stringify({mismo:g.progress===P0,igual:JSON.stringify({...P0,horasMundo:0,worldTimeHours:0})===F0,screen:g.screen,rush:g.rush,zona:g.currentZone.id})`);
  ve(v.mismo && v.igual && v.screen === 'title' && !v.rush && v.zona === 'vado_ceniza', 'al salir la partida esta intacta y se vuelve al menu', v);
  await S(`g.hud.btnContinue.click()`);
  ve(await hasta(`g.screen==='playing'&&p.zone==='vado_ceniza'&&p.hp===111`), 'Continuar sigue la partida de siempre');
  // con una partida nueva empezada encima, sigue abierto y pelea la Sela que llego al final
  await S(`g.hud.cb.onReturnToTitleFromEnding();return 0`);
  await ev(`(async()=>{const g=game.interno;await game.rush.recuerda();await g.startGame(true)})()`);
  await S(`game.nivel(1);g.screen='title';g.hud.rushAbierto=false;return 0`);
  await ev(`(async()=>{const g=game.interno;await game.rush.comprueba();g.hud.setReady(true);g.hud.btnRush.click()})()`);
  ve(await hasta(`g.rush&&g.screen==='playing'&&g.progress.level===72&&g.enemies.length===1`), 'con una partida nueva empezada sigue abierto, con la Sela que llego al final', await S(`return [g.progress.level,g.enemies.length].join()`));
  await S(`g.hud.cb.onSaleRush()`);
  ve(await S(`return g.screen==='title'&&!g.rush&&p.level===1`), 'y abandonar desde Sistema devuelve la partida nueva');
} catch (e) { roto = e.stack; } finally {
  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
  ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(roto || mal || logs.length ? 1 : 0);
}
