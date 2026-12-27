// Los tres equipos en una pelea de verdad, cuadro a cuadro: reglas comprobadas y video corto.
//   node tools/pruebas/fija.mjs && node --experimental-websocket tools/pruebas/equipos.mjs [cuadros/s=20]   ->  prueba/equipos.mp4 y prueba/equipos_cerca.mp4
//   SOLO=6.2,9 delante: solo una foto en cada uno de esos segundos; REGLAS=1: solo las comprobaciones
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn, execFileSync } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), D = R + (process.env.REGLAS ? '/.pruebas/reglas' : '/.pruebas/equipos'), Q = +(process.argv[2] ?? 20), w = (ms) => new Promise((r) => setTimeout(r, ms)), SOLO = process.env.SOLO?.split(',').map(Number);
const PW = 8700 + process.pid % 200, PD = PW + 300, perfil = crearPerfil(); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D);
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1600,987', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
// t = segundo; j = lo que se pulsa; r = rotulo de debajo, que no es parte del juego
const G = [
  { t: 0, r: 'Arma de fuego: su aro está lleno, cuatro cargas' }, { t: 0.9, j: 'golpe("d")' }, { t: 1.35, j: 'golpe("d")' }, { t: 1.8, j: 'golpe("f")' },
  { t: 2.9, j: 'lanza(1)', r: 'Triángulo · Oleada de Ascuas gasta 2 cargas' }, { t: 4.5, j: 'lanza(1)', r: 'Otra vez: no alcanza, y el aro marca en rojo lo que falta' },
  { t: 5.9, j: 'cambia(1)', r: 'Cruceta ▶ · cambia de arma, de habilidades y de carga' }, { t: 7.1, j: 'lanza(1)', r: 'Arma de escarcha, con su propia carga' }, { t: 8.4, j: 'lanza(0)' }, { t: 9.4, j: 'golpe("d")' }, { t: 9.8, j: 'golpe("d")' },
  { t: 10.5, j: 'ataca()', r: 'Las otras dos armas recargan por dentro, y más deprisa' }, { t: 10.82, j: 'guardia()' },
  { t: 12.5, j: 'cambia(1)', r: 'Arma de noche' }, { t: 13.5, j: 'lanza(1)' }, { t: 15.0, j: 'rompe(1)', r: 'El custodio queda aturdido…' },
  { t: 16.3, j: 'cambia(1)', r: '…y se cambia al arma que ya está llena' }, { t: 17.4, j: 'lanza(1)' }, { t: 18.6, j: 'golpe("d")' }, { t: 19.0, j: 'golpe("d")' }, { t: 19.45, j: 'golpe("f")' },
  { t: 20.8, j: 'bolsa(1)', r: 'Con R1 apretado, los iconos son los objetos' }, { t: 21.7, j: 'objeto(0)' }, { t: 23.0, j: 'bolsa(0)', r: '' }];
const FIN = 24; let id = 0; const pend = {}, logs = [];
try {
  let t; for (let i = 0; i < 100 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) logs.push(e.slice(0, 80) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 200)); return r.result.result?.value; };
  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' }); await c('Emulation.setDeviceMetricsOverride', { width: 1600, height: 960, deviceScaleFactor: 1, mobile: false });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/.pruebas/fija.html` }); const bot = `[...document.querySelectorAll('button')].filter(b=>b.offsetParent).find(b=>/nuev|comenz|empez|inici|jugar/i.test(b.innerText))`;
  for (let i = 0; i < 60; i++) { await w(250); if (await ev(`!!window.game&&!!${bot}`)) break; }
  await ev(`${bot}?.click()`); await w(3000); for (const type of ['keyDown', 'keyUp']) await c('Input.dispatchKeyEvent', { type, code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 }); await w(500);
  await ev(`game.teleport('vega_cuarzo',-3.1,-1.1)`); await w(1500);
  // --- reglas
  let mal = 0; const dice = (b, q, x = '') => { if (!b) mal++; console.log(b ? ' bien ' : ' FALLO', q, x); };
  const R1 = JSON.parse(await ev(`(()=>{const g=game.interno,p=g.progress,o={};g.enemies.forEach(e=>e.cooldown=99);game.sim(.05);o.uno=[p.equipos.length,g.cambiaDeEquipo(1),p.equipoActivo];
    const B=p.bossesDefeated;p.unlockedWeapons=['weapon.cracked_sword','weapon.vado_blade','weapon.sun_edge'];B.centinela=true;game.sim(.05);o.dos=[p.equipos.length,p.equipos[1].arma,p.equipos[1].atb];B.maren=true;game.sim(.05);o.tres=[p.equipos.length,new Set(p.equipos.map(e=>e.arma)).size];
    p.atb=1;const a0=p.equippedWeapon,h0=[...p.equippedSpells];g.cambiaDeEquipo(1);o.cambio=[p.equippedWeapon!==a0,p.atb,p.equipos[0].atb,p.equippedSpells.join()!==h0.join()];game.sim(2);o.recarga=[p.equipos[0].atb,p.atb];
    g.cambiaDeEquipo(-1);o.vuelta=[p.equippedWeapon===a0,p.equippedSpells.join()===h0.join(),+p.atb.toFixed(2)];const otra=p.equipos[1].arma;g.equipWeapon(otra);o.trueque=[p.equippedWeapon===otra,p.equipos[1].arma===a0,new Set(p.equipos.map(e=>e.arma)).size];g.closeMenu();
    p.atb=.4;const i=p.equippedSpells.findIndex(s=>!!s),antes=p.atb;g.castSpellSlot(i);o.sin=i>=0&&p.atb===antes;return JSON.stringify(o)})()`));
  dice(R1.uno[0] === 1 && R1.uno[2] === 0, 'se empieza con un equipo y el cambio no hace nada', R1.uno[0]); dice(R1.dos[0] === 2 && R1.dos[1] === 'weapon.sun_edge' && R1.dos[2] === 4, 'vencer al Centinela abre el segundo, lleno y con la mejor arma libre', R1.dos.join()); dice(R1.tres[0] === 3 && R1.tres[1] === 3, 'vencer a Maren abre el tercero, sin repetir arma', R1.tres.join());
  dice(R1.cambio[0] && R1.cambio[1] === 4 && R1.cambio[2] === 1 && R1.cambio[3], 'cambiar lleva arma, habilidades y carga', R1.cambio.join()); dice(Math.abs(R1.recarga[0] - 1.72) < 0.03 && R1.recarga[1] === 4, 'la reserva recarga 0,36 por segundo', R1.recarga.join()); dice(R1.vuelta[0] && R1.vuelta[1], 'al volver sigue todo como estaba', R1.vuelta.join()); dice(R1.trueque[0] && R1.trueque[1] && R1.trueque[2] === 3, 'equipar un arma de otro equipo las intercambia', R1.trueque.join()); dice(R1.sin, 'sin carga no se lanza ni se gasta');
  if (process.env.FPS) { // fluidez con y sin el aro
    console.log(await ev(`(async()=>{const g=game.interno,m=async()=>{const t=[];let u=performance.now();const f=u+6000;while(performance.now()<f){await new Promise(requestAnimationFrame);const n=performance.now();t.push(n-u);u=n}t.sort((a,b)=>a-b);return {fps:+(1000*t.length/t.reduce((a,b)=>a+b)).toFixed(1),p95:+t[Math.floor(t.length*.95)].toFixed(1)}};g.closeMenu();const mueve=setInterval(()=>{g.progress.hp=120;g.cambiaDeEquipo(1)},1500);await m();const con=await m();document.getElementById('aro').style.display='none';const sin=await m();clearInterval(mueve);return JSON.stringify({con,sin})})()`)); throw 0;
  }
  if (process.env.REGLAS) { // ademas, guardado, menus y las tres presentaciones: teclado, un solo equipo y tactil
    const foto = async (n) => { await w(450); fs.writeFileSync(`${D}/${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 90 })).result.data, 'base64')); };
    await ev(`(()=>{const g=game.interno,p=g.progress;p.equipos[1].atb=2.5;p.equipos[2].atb=1.2;g.cambiaDeEquipo(1);g.openMenu('skills')})()`); await foto('menu_habilidades'); dice(await ev(`document.querySelectorAll('.sel-equipo').length`) === 3, 'el menu deja elegir el equipo');
    const antes = await ev('game.interno.progress.equipoActivo'); await ev(`document.querySelectorAll('.sel-equipo')[2].click()`); dice(await ev('game.interno.progress.equipoActivo') === 2, 'y al pulsarlo cambia', antes); await ev(`game.interno.hud.setMenuTab('equipment')`); await foto('menu_equipo'); await ev('game.interno.closeMenu()');
    for (const [code, key, vk] of [['KeyQ', 'q', 81]]) for (const type of ['keyDown', 'keyUp']) await c('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: vk }); dice(await ev('game.interno.progress.equipoActivo') === 0, 'la tecla Q pasa al siguiente');
    await ev(`(()=>{const g=game.interno;g.spawnEnemy('q1','sabueso',g.playerGroup.position.x-4,g.playerGroup.position.z);g.enemies.at(-1).cooldown=99})()`); await foto('teclado');
    const G2 = await ev(`(async()=>{const g=game.interno,b=Array.from({length:18},()=>({pressed:false,value:0})),pad={axes:[0,0,0,0],buttons:b,id:'prueba',index:0,connected:true,mapping:'standard'};navigator.getGamepads=()=>[pad];const a=g.progress.equipoActivo;game.sim(.05);b[14].pressed=true;game.sim(.05);const l=g.progress.equipoActivo;b[14].pressed=false;game.sim(.05);b[15].pressed=true;game.sim(.05);const r=g.progress.equipoActivo;b[15].pressed=false;b[5].pressed=true;game.sim(.8);const o=document.querySelectorAll('#aro .b.objeto').length;b[5].pressed=false;game.sim(.05);const h=document.querySelectorAll('#aro .b.objeto').length;navigator.getGamepads=()=>[];return JSON.stringify([a,l,r,o,h])})()`);
    dice(G2 === '[0,2,0,4,0]', 'con mando: cruceta izquierda y derecha, y R1 enseña los objetos mientras se aprieta', G2);
    const guarda = JSON.parse(await ev(`(async()=>{const g=game.interno;const m=g.progress;m.atb=3.1;game.sim(.02);const j=JSON.parse(JSON.stringify(m));return JSON.stringify([j.equipos.length,j.equipoActivo,+j.equipos[0].atb.toFixed(1),j.equipos.every(e=>e.habilidades.length===4)])})()`)); dice(guarda[0] === 3 && guarda[2] === 3.1 && guarda[3], 'lo que se guarda lleva los tres equipos al dia', guarda.join());
    await ev(`(()=>{const p=game.interno.progress;p.equipos.length=1;p.bossesDefeated={centinela:false,maren:false,rey_ciego:false};p.equipoActivo=0})()`); await foto('uno'); await c('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await c('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true }); await w(400); await foto('tactil');
    console.log(mal, 'fallos'); throw 0;
  }
  await ev(`game.interno.progress.bossesDefeated={centinela:false,maren:false,rey_ciego:false};game.teleport('vega_cuarzo',-3.1,-1.1)`); await w(1500);
  console.log(await ev(`(async()=>{const g=game.interno,p=g.progress,A=['weapon.sun_edge','weapon.frost_fang','weapon.night_verdict'];g.ajustaCalidad=()=>{};g.calidad=1;g.camera.zoom=1.22;g.camera.updateProjectionMatrix();g.weather='despejado';game.setWorldTime?.(11);p.unlockedWeapons=A;p.equippedArmor='armor.worn_coat';
    p.level=99;const H=[[A[0],['ember','inferno_wave','mend','guard_break']],[A[1],['frost_ring','ice_wall','mend','shock_burst']],[A[2],['night_veil','abyssal_eclipse','mend','crystal_judgment']]];
    p.equipos=H.map(([arma,habilidades])=>({arma,habilidades:[...habilidades],atb:4}));p.ordenHechizos=Object.fromEntries(H.map(([arma,habilidades])=>[arma,[...habilidades]]));p.equipoActivo=0;p.equippedWeapon=A[0];p.equippedSpells=[...p.equipos[0].habilidades];p.atb=4;p.inventory={...p.inventory,potion_minor:6,antidote:3,crystal_splinter:4,resurrection_ember:0};
    for(const a of A){await g.rig.equip(p.equippedArmor,a)}g.applyEquippedArmorSprite();g.hud.conMando=true;g.hud.esperaMando=1e9;
    const S=document.createElement('style');S.textContent='#rotulo{position:fixed;left:0;right:0;bottom:0;height:60px;background:#0b0e15;border-top:1px solid #2b3140;display:grid;place-items:center;font:600 25px Spectral,Georgia,serif;color:#efe2c0;z-index:99999}#viewport-16x9{transform:translateY(-30px)!important}';document.head.append(S);const r=document.createElement('div');r.id='rotulo';document.body.append(r);
    const st=g.stepSimulation;let vivo=false,T=[];g.stepSimulation=function(d){if(vivo)return st.call(this,d)};window.setTimeout=(f,ms=0)=>{T.push([ms/1000,f]);return 0};const jefe=()=>g.enemies.find(e=>e.arch.isBoss),mira=()=>{const e=jefe(),q=g.playerGroup.position,x=e.x-q.x,z=e.z-q.z,l=Math.hypot(x,z)||1;g.playerFacing.set(x/l,z/l);g.rig.face(x/l,z/l)};
    jefe().maxHp=1500;jefe().hp=1440;
    window.V={golpe(k){g.attackCooldown=0;mira();g.golpea(k)},lanza(i){mira();g.castSpellSlot(i)},cambia(d){g.cambiaDeEquipo(d);mira()},ataca(){game.debugBoss(1,'weapon_slash')},guardia(){for(const t of['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:'KeyF',key:'f',bubbles:true}))},rompe(i){jefe().staggerGauge=99.5;V.lanza(i)},bolsa(si){si?g.keys.add('KeyR'):g.keys.delete('KeyR')},objeto(i){p.hp=70;g.useQuickItemSlot(i)},
      paso(d){const e=jefe();if(p.hp<60)p.hp=96;g.weather='despejado';if(e){e.hp=Math.max(e.hp,300);if(!e.ataque)e.cooldown=e.specialCooldown=9}vivo=true;try{st.call(g,d/2);st.call(g,d/2)}finally{vivo=false}
        const R=T;T=[];for(const q of R){q[0]-=d;q[0]<=0?q[1]():T.push(q)}void document.body.offsetWidth;for(const a of document.getAnimations()){a.pause();const f=a.effect.getComputedTiming().endTime,t=(a.currentTime??0)+d*1000;if(t>=f)a.finish();else a.currentTime=t}
        return new Promise(s=>requestAnimationFrame(()=>requestAnimationFrame(()=>s(1))))}};
    for(let i=0;i<20;i++)await V.paso(.05);return 'jefe '+!!jefe()})()`));
  let k = 0, n = 0; const N = FIN * Q, foto = async (a) => fs.writeFileSync(a, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64')); const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    while (k < G.length && G[k].t <= i / Q + 1e-6) { const e = G[k++]; if (e.r !== undefined) await ev(`document.querySelector('#rotulo').textContent=${JSON.stringify(e.r)}`); if (e.j) await ev(`V.${e.j}`); }
    await ev(`V.paso(${1 / Q})`); if (!SOLO) await foto(`${D}/${String(n++).padStart(4, '0')}.jpg`); else if (SOLO.some((s) => Math.abs(s - i / Q) < 0.5 / Q)) await foto(`${D}/s_${(i / Q).toFixed(2)}.jpg`);
  }
  console.log('cuadros', n, 'segundos', (Date.now() - t0) / 1000);
} catch (e) { if (e) throw e; } finally { console.log('avisos', [...new Set(logs)]); ch.kill(); srv.kill(); await w(500); limpiarPerfil(); }
if (!SOLO && !process.env.REGLAS) {
  const v = (filtro, crf, sale) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(Q), '-i', `${D}/%04d.jpg`, '-filter_complex', filtro, '-map', '[o]', '-c:v', 'libx264', '-crf', String(crf), '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${R}/prueba/${sale}`]);
  v('[0]scale=1000:600:flags=lanczos[o]', 27, 'equipos.mp4');
  v('[0]crop=480:440:1120:460,scale=720:-2:flags=lanczos[o]', 26, 'equipos_cerca.mp4');
}
