// Tutorial de armas: la ventana sale sola al tener la segunda, y la practica se supera con teclado y con mando de verdad.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/tutorial.mjs   (fotos en .pruebas/dia/oc/tuto_*.png)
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
  const url = `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}?tutorial`;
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
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await carga('#btn-start');

  const N = { vado_ceniza: 2, prados_ceniza: 3, sendero_molino: 3, vega_cuarzo: 3, sima_cuarzo: 3, alto_sello: 2, cripta_ceniza: 2, capilla_escarcha: 2, claustro_juicio: 2, minas_cuarzo: 2, marisma_sal: 2, cumbres_heladas: 2, bosque_petrificado: 2 };
  const E = { vado_ceniza: '0,4', prados_ceniza: '0,16.5', sendero_molino: '-16.5,0', vega_cuarzo: '0,16.5', sima_cuarzo: '0,16', alto_sello: '0,16', cripta_ceniza: '16.5,0', capilla_escarcha: '0,-16.2', claustro_juicio: '-16.5,0', minas_cuarzo: '1,17', marisma_sal: '15,0', cumbres_heladas: '0,17', bosque_petrificado: '0,-17' };
  const S = (x) => ev(`(()=>{const g=game.interno,p=g.progress;return ${x}})()`), espera = async (x, ms = 6000) => { for (let i = 0; i < ms / 100; i++) { if (await S(x)) return true; await w(100); } return false; };
  const nueva = `for(let n=0;n<5&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();g.screen='playing';p.hp=p.maxHp;`;
  // 1. con una sola arma no sale nada; al coger la segunda, y solo con calma, se abre
  await ev(`(()=>{const g=game.interno,p=g.progress;${nueva}p.tutorialArmas=false;p.unlockedWeapons=['weapon.cracked_sword'];g.loadZone('prados_ceniza',0,16.5);})()`); await w(1800);
  ve(await S(`!document.querySelector('#tutorial')&&p.equipos.length===1`), 'con una sola arma no hay tutorial ni segundo equipo');
  await ev(`(()=>{const g=game.interno,p=g.progress;p.unlockedWeapons.push('weapon.frost_fang');const e=g.enemies[0];window.E0=e;window.N0=g.enemies.length;for(const q of g.enemies){q.cooldown=99;q.specialCooldown=99;q.arch={...q.arch,speed:0}}e.x=g.playerGroup.position.x+4;e.z=g.playerGroup.position.z-1;})()`); await w(2200);
  ve(await S(`!document.querySelector('#tutorial')&&p.equipos.length===2`), 'la segunda arma abre el segundo equipo, y con un rival cerca el tutorial espera', await S(`JSON.stringify([!!document.querySelector('#tutorial'),p.equipos.length])`));
  await ev(`(()=>{E0.x=-15;E0.z=-15;window.HP0=game.interno.progress.hp;window.LVL0=game.interno.progress.level})()`);
  ve(await espera(`!!document.querySelector('#tutorial')`), 'en calma se abre la ventana');
  await w(300); await tecla('Enter', 'Enter', 13); await w(150);
  ve(await S(`!!document.querySelector('#tutorial')`), 'un boton pulsado sin querer nada mas abrirse no la cierra');
  await w(1500);
  const v = JSON.parse(await S(`JSON.stringify((()=>{const v=document.querySelector('#tutorial video'),r=document.querySelector('#tutorial .marco').getBoundingClientRect();return {t:v.currentTime,w:v.videoWidth,err:v.error?.code??0,dentro:r.top>=0&&r.bottom<=innerHeight,alto:r.height,on:document.querySelectorAll('#tutorial .paso.on').length,txt:document.querySelector('#tutorial').innerText.replace(/\\s+/g,' ')}})())`));
  ve(v.t > 0.3 && v.w > 600 && !v.err && v.dentro && v.on === 1, 'el video corre, la ventana cabe y se ilumina un paso', v); await foto('tuto_teclado');
  const px0 = await S(`g.playerGroup.position.x`); await c('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyD', key: 'd', windowsVirtualKeyCode: 68 }); await w(300); await c('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyD', key: 'd', windowsVirtualKeyCode: 68 });
  ve(await S(`g.playerGroup.position.x`) === px0, 'con la ventana abierta el juego esta parado');
  // 2. practica con teclado
  await tecla('Enter', 'Enter', 13); ve(await espera(`!!g.practica`), 'Practicar monta el muneco'); await w(500);
  const m = JSON.parse(await S(`JSON.stringify({n:g.enemies.length,ap:g.practica.apartados.length,d:Math.hypot(g.practica.muneco.x-g.playerGroup.position.x,g.practica.muneco.z-g.playerGroup.position.z),paso:g.practica.paso})`));
  ve(m.n === 1 && m.ap === (await S(`N0`)) && m.d > 1 && m.d < 4 && m.paso === 0, 'solo queda el muneco, a mano', m); await foto('tuto_practica');
  await tecla('Digit1', '1', 49); await w(200); ve(await S(`g.practica.paso`) === 0, 'lanzar antes de cambiar no salta el primer paso');
  await tecla('KeyQ', 'q', 81); await w(200); ve(await S(`g.practica.paso`) === 1, 'Q cumple «Cambia de arma»');
  await w(700); await tecla('Digit1', '1', 49); ve(await espera(`g.practica.paso===2`, 2500), '1 cumple «Lanza una habilidad»', await S(`JSON.stringify([p.equippedWeapon,p.equippedSpells,p.atb])`));
  await w(900); await tecla('Digit1', '1', 49); await w(300); ve(await S(`g.practica.paso`) === 2, 'repetir con la misma arma no cuenta como encadenar');
  await tecla('KeyQ', 'q', 81); await w(250); await tecla('Digit1', '1', 49);
  ve(await espera(`g.practica?.paso===3`, 2500), 'cambiar y lanzar seguido pasa al especial');
  ve(await S(`p.atb>=g.maxAtb-0.001&&p.equipos.every(e=>e.atb>=4-0.001)`), 'el ATB esta lleno para el paso del especial');
  await foto('tuto_paso3'); await tecla('KeyL', 'l', 76);
  ve(await espera(`g.practica===null&&p.tutorialArmas`, 4000), 'lanzar el especial supera la practica');
  ve(await S(`g.enemies.length===N0&&g.enemies.filter(e=>!e.dead).every(e=>e.group.visible)&&!document.querySelector('#practica')&&(p.hp===HP0||(p.level>LVL0&&p.hp>=HP0))`), 'vuelven los rivales, se va el panel y Sela no ha perdido vida', await S(`JSON.stringify({n:g.enemies.length,N0,g:g.enemies.filter(e=>!e.dead).every(e=>e.group.visible),pan:!!document.querySelector('#practica'),hp:p.hp,HP0,lvl:p.level,LVL0,max:p.maxHp})`));
  await w(1800); ve(await S(`!document.querySelector('#tutorial')`), 'no vuelve a salir');
  // 3. repetir desde Sistema con mando de verdad
  await ev(`(()=>{const b=Array.from({length:18},()=>({pressed:false,value:0}));window.B=b;const pad={axes:[0,0,0,0],buttons:b,id:'prueba',index:0,connected:true,mapping:'standard'};navigator.getGamepads=()=>[pad]})()`);
  // el mando se lee una vez por cuadro: se espera por cuadros y no por tiempo, que con el equipo cargado se pierden pulsaciones
  const cuadros = async (n) => { await ev(`(async()=>{for(let i=0;i<${n};i++)await new Promise(r=>requestAnimationFrame(r));return 1})()`); await w(60); };
  const boton = async (i) => { await ev(`B[${i}].pressed=true`); await cuadros(4); await ev(`B[${i}].pressed=false`); await cuadros(4); };
  await ev(`(()=>{const g=game.interno;g.openMenu('system')})()`); await w(400);
  ve(await S(`g.hud.menuEntries.some(e=>e.id==='sys_tutorial_armas')`), 'Sistema trae «Tutorial de armas»');
  await ev(`(()=>{const h=game.interno.hud;h.menuEntries.find(e=>e.id==='sys_tutorial_armas').onPrimary()})()`);
  ve(await espera(`!!document.querySelector('#tutorial')`), 'y vuelve a abrir la ventana'); await boton(12); await w(1200); await foto('tuto_mando');
  ve(await espera(`!!document.querySelector('#tutorial .ps-glyph-dpad')&&!document.querySelector('#tutorial kbd')`), 'con el mando los iconos son los suyos');
  await boton(0); await espera(`!!g.practica`); await w(400); await boton(15); await w(300);
  const lanza = async () => { await ev(`B[4].pressed=true`); await cuadros(4); await boton(1); await ev(`B[4].pressed=false`); await cuadros(4); await w(150); };
  await lanza(); await w(300); await foto('tuto_practica_mando'); await boton(14); await w(150); await lanza();
  ve(await espera(`g.practica?.paso===3`, 2500), 'con el mando la practica llega al especial');
  await boton(7);
  ve(await espera(`g.practica===null`, 4000), 'con el mando tambien se supera'); await ev(`navigator.getGamepads=()=>[]`);
  // 4. cambiar de zona a media practica no la da por hecha ni pierde rivales
  await ev(`(()=>{const g=game.interno,p=g.progress;p.tutorialArmas=false;g.enemies.length&&0})()`); await espera(`!!document.querySelector('#tutorial')`); await w(1000); await tecla('Enter', 'Enter', 13); await espera(`!!g.practica`);
  await ev(`game.interno.loadZone('sendero_molino',-16.5,0)`); await w(300);
  ve(await S(`g.practica===null&&!p.tutorialArmas&&!document.querySelector('#practica')&&g.enemies.length>=6`), 'salir de la zona la deja pendiente');
  // 5. en cada zona el muneco cae en suelo libre y a la vista
  for (const [z, pos] of Object.entries(E)) {
    await ev(`(()=>{const g=game.interno,p=g.progress;p.tutorialArmas=false;window.SIN_TUTORIAL=true;g.loadZone('${z}',${pos});g.enemies=g.enemies.filter(e=>!e.arch.isBoss||(g.scene.remove(e.group),false));for(const e of g.enemies){e.x=e.x;e.cooldown=99}window.SIN_TUTORIAL=false;g.calmaTutorial=9;})()`);
    if (await S(`!g.hasActiveBoss()`)) await ev(`(()=>{const g=game.interno;g.enemies.forEach(e=>{e.dead=true;e.group.visible=false})})()`);
    const abre = await espera(`!!document.querySelector('#tutorial')`, 4000); await w(950); await tecla('Enter', 'Enter', 13); await espera(`!!g.practica`, 2000); await w(120);
    const r = JSON.parse(await S(`JSON.stringify(g.practica?(()=>{const m=g.practica.muneco,o=g.playerGroup.position,M=g.currentZone.mazmorra;return {d:+Math.hypot(m.x-o.x,m.z-o.z).toFixed(2),muro:M?M.solido[Math.floor(m.z/2+11)*22+Math.floor(m.x/2+11)]:0,choca:g.currentZone.colliders.some(c=>Math.hypot(c.x-m.x,c.z-m.z)<c.r+.5)}})():null)`));
    ve(abre && r && r.d >= 1.5 && r.d <= 3.4 && !r.muro && !r.choca, `${z}: muneco bien puesto`, r ?? 'sin practica');
  }
} catch (e) { roto = e.stack; } finally {
  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
  ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(roto || mal || logs.length ? 1 : 0);
}
