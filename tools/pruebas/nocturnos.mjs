// Subjefes de noche: cuando vuelven, que cambia, que su ataque nuevo se puede esquivar andando y que premio dan.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/nocturnos.mjs   (fotos en .pruebas/dia/oc/noche_*.png)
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

  const N = { vado_ceniza: 2, prados_ceniza: 3, sendero_molino: 3, vega_cuarzo: 3, sima_cuarzo: 3, alto_sello: 2, cripta_ceniza: 2, capilla_escarcha: 2, claustro_juicio: 2, minas_cuarzo: 2, marisma_sal: 2, cumbres_heladas: 2, bosque_petrificado: 2 };
  const S = async (x) => { const r = await ev(`(()=>{const g=game.interno,p=g.progress;${x}})()`); return typeof r === 'string' && /^[[{]/.test(r) ? JSON.parse(r) : r; };
  const SALAS = [['balsa_hundida', 'garza', 'garza_blanca'], ['camara_horno', 'mastin', 'mastin_brasas'], ['abside_coro', 'confesor', 'confesor_pendulo']];
  const entra = `for(let n=0;n<5&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();g.screen='playing';`;
  for (const [zona, f, kind] of SALAS) {
    await S(`${entra}game.nivel(40);p.worldTimeHours=12;p.horasMundo=100;p.subjefesVencidos.${f}=false;g.loadZone('${zona}',0,17)`);
    const dia = await S(`const e=g.enemies.find(e=>e.esSubjefe);return JSON.stringify({n:e.nivel,hp:e.maxHp,atk:e.scaledAtk,noc:!!e.nocturno})`);
    const hay = (h, cayo) => S(`${entra}p.subjefesVencidos.${f}=true;p.worldTimeHours=${h};p.subjefeCayo.${f}=${cayo};g.loadZone('${zona}',0,17);return g.enemies.filter(e=>e.esSubjefe).length`);
    ve(!dia.noc && await hay(12, 0) === 0 && await hay(23, 90) === 0 && await hay(23, 76) === 1 && await hay(3, 0) === 1, `${zona}: vuelve solo de noche y un dia despues de caer`);
    const noc = await S(`const e=g.enemies.find(e=>e.esSubjefe);return JSON.stringify({n:e.nivel,hp:e.maxHp,atk:e.scaledAtk,noc:!!e.nocturno,nombre:e.arch.name,vel:e.arch.speed})`);
    ve(noc.noc && noc.n >= dia.n + 8 && noc.hp > dia.hp * 1.3 && noc.atk > dia.atk, `${zona}: mas nivel, vida y ataque`, [dia, noc]);
    // quieta le da; andando no
    const prueba = (anda) => S(`${entra}const e=g.enemies.find(e=>e.esSubjefe);g.marcas.length=0;e.x=0;e.z=-2;e.cooldown=99;e.specialCooldown=99;e.arch={...e.arch,speed:0};e.telegraph=0;e.nocturno.espera=0;e.lluvia=undefined;p.maxHp=p.hp=99999;let x=${kind === 'confesor_pendulo' ? '3.5' : '4'},z=2,t=0,max=0,hp=p.hp;const Z=g.mazSesion?.ult;const pon=()=>{g.playerGroup.position.set(x,0,z);Z?.set('sela',[x,z])};pon();
      for(let i=0;i<60*4;i++){g.invulnTimer=0;g.playerStatuses=[];pon();e.nocturno.espera=i<2?0:99;game.sim(1/60);max=Math.max(max,g.marcas.length);if(${anda}){const cerca=g.marcas.filter(m=>m.t>-0.2&&Math.hypot(m.x-x,m.z-z)<m.r+.75);if(cerca.length){let mejor=[0,0,-1];for(let a=0;a<16;a++){const nx=x+Math.cos(a*.3927)*3.4/60,nz=z+Math.sin(a*.3927)*3.4/60,lx=x+Math.cos(a*.3927)*1.2,lz=z+Math.sin(a*.3927)*1.2,d=Math.min(...g.marcas.map(m=>Math.hypot(m.x-lx,m.z-lz)-m.r));if(Math.abs(nx)<7&&nz>-6&&nz<8&&d>mejor[2])mejor=[nx-x,nz-z,d]}x+=mejor[0];z+=mejor[1]}}}
      return JSON.stringify({max,quita:hp-p.hp,vida:+(100*(hp-p.hp)/(120+39*7)).toFixed(0)})`);
    const quieta = await prueba(false), anda = await prueba(true);
    ve(quieta.max >= 1 && quieta.quita > 0 && anda.quita < quieta.quita * 0.5, `${zona}: el ataque nuevo da a quien se queda quieta y se esquiva andando`, [quieta, anda]);
    await S(`${entra}game.nivel(40);p.hp=p.maxHp;g.loadZone('${zona}',0,17);const e=g.enemies.find(e=>e.esSubjefe);e.x=1.8;e.z=2;e.cooldown=99;e.specialCooldown=99;e.arch={...e.arch,speed:0};g.playerGroup.position.set(-1.5,0,3);g.mazSesion?.ult?.set('sela',[-1.5,3]);e.nocturno.espera=.3;window.E=e`); await w(1150); await foto('noche_' + f);
    const fin = await S(`${entra}const e=E,v=p.inventory.vein_core??0;p.level=10;p.xp=0;e.hp=1;g.damageEnemy(e,99999,'crystal');const r={muerto:e.dead,nucleo:(p.inventory.vein_core??0)-v,cayo:p.subjefeCayo.${f}===p.horasMundo,mon:g.liveCoinPickups.reduce((a,c)=>a+c.value,0)};game.sim(.2);${entra}p.worldTimeHours=23;g.loadZone('${zona}',0,17);r.otra=g.enemies.filter(e=>e.esSubjefe).length;r.marcas=g.marcas.length;return JSON.stringify(r)`);
    ve(fin.muerto && fin.nucleo === 1 && fin.cayo && fin.mon >= 120 && fin.otra === 0 && fin.marcas === 0, `${zona}: al vencerlo da su premio y no vuelve hasta el dia siguiente`, fin);
  }
  const reloj = await S(`${entra}g.loadZone('vado_ceniza',0,5.5);const a=p.horasMundo,b=p.worldTimeHours;game.sim(1);return JSON.stringify([p.horasMundo-a,p.worldTimeHours-b])`);
  ve(Math.abs(reloj[0] - 0.08) < 0.01, 'el reloj del mundo cuenta las horas', reloj);
} catch (e) { roto = e.stack; } finally {
  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
  ch.kill(); srv.kill(); await w(400); fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); process.exit(roto || mal || logs.length ? 1 : 0);
}
