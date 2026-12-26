// Video del borrador de combate sobre una pelea de verdad: el juego sin su interfaz debajo, el borrador encima, y los dos avanzan al mismo paso.
//   node tools/pruebas/fija.mjs && node --experimental-websocket tools/menus/combate2/graba.mjs [cuadros/s=20]   ->  .pruebas/equipos/*.jpg  y  prueba/combate_equipos.mp4, combate_detalle.mp4
//   SOLO=6.2,9 delante: solo una foto en cada uno de esos segundos
import { spawn, execFileSync } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../../..'), D = R + '/.pruebas/equipos', Q = +(process.argv[2] ?? 20), w = (ms) => new Promise((r) => setTimeout(r, ms)), SOLO = process.env.SOLO?.split(',').map(Number);
const PW = 8700 + process.pid % 200, PD = PW + 300, perfil = `${R}/.pruebas/perfil${process.pid}`; fs.mkdirSync(perfil, { recursive: true }); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D);
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1600,987', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
// t = segundo; j = lo que hace el juego; h = lo que hace el borrador; r = rotulo de debajo, que no es parte del juego
const G = [
  { t: 0, h: 'E.jef=.96;E.rot=.2;E.est={}', r: 'Equipo 1 · Filo del Alba. Barra llena: cuatro cargas' },
  { t: 1.0, j: 'golpe("d")' }, { t: 1.45, j: 'golpe("d")' }, { t: 1.9, j: 'golpe("f")' },
  { t: 3.0, j: 'hechizo("crystal_judgment")', h: 'usa(0)', r: 'Sentencia cuesta 3 cargas: el botón se enciende y la barra baja' },
  { t: 4.9, h: 'usa(0)', r: 'Ya no alcanza: el botón se apaga y la barra marca en rojo lo que falta' },
  { t: 6.4, j: 'equipa(1)', h: 'cambia(1)', r: 'Cruceta ▶ · cambia de arma, de habilidades y de barra, sin parar la pelea' },
  { t: 7.7, j: 'hechizo("frost_ring")', h: 'usa(0)', r: 'Equipo 2 · Colmillo de Escarcha, con su propia barra llena' },
  { t: 9.0, j: 'hechizo("whirl")', h: 'usa(2)' }, { t: 10.1, j: 'golpe("d")' }, { t: 10.5, j: 'golpe("d")' },
  { t: 11.3, j: 'ataca()', r: 'Mientras tanto, las barras en reserva cargan más deprisa' }, { t: 11.62, j: 'guardia()' }, { t: 11.98, h: "rotulo('BLOQUEO','#8fd0ff')" },
  { t: 13.4, j: 'equipa(2)', h: 'cambia(1)', r: 'Equipo 3 · Veredicto Nocturno' },
  { t: 14.4, j: 'hechizo("storm_lash")', h: 'usa(0)', r: 'Tormenta es su debilidad: el icono da un golpe de luz y sube la rotura' },
  { t: 16.0, j: 'rompe("storm_lash")', h: 'E.rot=.8;usa(0)', r: 'ROTURA: la barra dorada se vacía, y eso es lo que dura la ventana' },
  { t: 17.5, j: 'equipa(0)', h: 'cambia(1)', r: 'Cambio al Filo del Alba: ya se había recargado, y sus botones laten' },
  { t: 18.7, j: 'hechizo("crystal_judgment")', h: 'usa(0)' }, { t: 19.6, j: 'golpe("d")', r: 'Los golpes con el arma también cargan la barra' }, { t: 20.0, j: 'golpe("d")' }, { t: 20.45, j: 'golpe("f")' },
  { t: 21.9, h: 'E.obj=true;arma()', r: 'Con R1 apretado, los mismos botones son los objetos' }, { t: 22.7, j: 'hechizo("mend")', h: 'usa(2)' }, { t: 23.9, h: 'E.obj=false;arma()', r: '' }];
const FIN = 24.6; let id = 0; const pend = {}, logs = [];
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
  console.log(await ev(`(async()=>{const g=game.interno,A=['weapon.sun_edge','weapon.frost_fang','weapon.night_verdict'],COL=[0xffae3d,0x5cc8ff,0xb98cff];g.ajustaCalidad=()=>{};g.calidad=1;g.camera.zoom=1.22;g.camera.updateProjectionMatrix();g.weather='despejado';game.setWorldTime?.(11);g.progress.unlockedWeapons=A;g.progress.equippedArmor='armor.worn_coat';g.applyEquippedArmorSprite();
    const st=g.stepSimulation;let vivo=false;g.stepSimulation=function(d){if(vivo)return st.call(this,d)};const jefe=()=>g.enemies.find(e=>e.arch.isBoss);
    const S=document.createElement('style');S.textContent='#hud,#hud>*,#cadena,#carga-arma,#toast-banner{visibility:hidden!important}#floating-damage-layer,#floating-damage-layer *{visibility:visible!important}#viewport-16x9{transform:translateY(-30px)!important}#rotulo{position:fixed;left:0;right:0;bottom:0;height:60px;background:#0b0e15;border-top:1px solid #2b3140;display:grid;place-items:center;font:600 25px Spectral,Georgia,serif;color:#efe2c0;z-index:99999}#capa{position:fixed;left:0;top:0;width:1600px;height:900px;border:0;z-index:9999;background:none}';document.head.append(S);
    const r=document.createElement('div');r.id='rotulo';const f=document.createElement('iframe');f.id='capa';f.src='/prueba/combate.html?sobre';document.body.append(f,r);await new Promise(s=>f.onload=s);await f.contentWindow.document.fonts.ready;
    const golpe=k=>{g.attackCooldown=0;mira();g.golpea(k);f.contentWindow.eval('luego(()=>{E.atb[E.eq]=Math.min(4,E.atb[E.eq]+.18);E.jef=Math.max(.04,E.jef-.012);E.carga=Math.min(1,E.carga+.12)},120)')},mira=()=>{const e=jefe(),p=g.playerGroup.position,x=e.x-p.x,z=e.z-p.z,l=Math.hypot(x,z)||1;g.playerFacing.set(x/l,z/l);g.rig.face(x/l,z/l)};
    window.V={g,jefe,golpe,mira,hechizo(s){mira();g.progress.equippedSpells[0]=s;g.progress.atb=4;g.castSpellSlot(0)},equipa(i){g.progress.equippedWeapon=A[i];g.applyEquippedArmorSprite();const p=g.playerGroup.position;g.vfxParticles.ringBurst(p.x,.6,p.z,1.8,COL[i],26);g.vfxParticles.flash(p.x,1.3,p.z,COL[i],30,.3);mira()},
      ataca(){game.debugBoss(1,'weapon_slash')},guardia(){for(const t of['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:'KeyF',key:'f',bubbles:true}))},rompe(s){const e=jefe();e.staggerGauge=99.5;V.hechizo(s);g.vfxParticles.ringBurst(e.x,1.2,e.z,3,0xffc860,40);g.vfxParticles.flash(e.x,1.6,e.z,0xffe0a0,46,.4)},
      paso(d){const e=jefe();g.progress.hp=g.progress.maxHp;g.progress.maxAtb=4;g.weather='despejado';if(e){e.hp=e.maxHp=99999;if(!e.ataque)e.cooldown=e.specialCooldown=9}vivo=true;try{st.call(g,d/2);st.call(g,d/2)}finally{vivo=false}f.contentWindow.paso(d);return new Promise(s=>requestAnimationFrame(()=>requestAnimationFrame(()=>s(1))))},h(x){f.contentWindow.eval(x)}};
    for(let i=0;i<20;i++)await V.paso(.05);return JSON.stringify({jefe:!!jefe(),x:jefe()?.x,z:jefe()?.z})})()`));
  let k = 0, n = 0; const N = FIN * Q, foto = async (a) => fs.writeFileSync(a, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64')); const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    while (k < G.length && G[k].t <= i / Q + 1e-6) { const e = G[k++]; if (e.r !== undefined) await ev(`document.querySelector('#rotulo').textContent=${JSON.stringify(e.r)}`); if (e.j) await ev(`V.${e.j}`); if (e.h) await ev(`V.h(${JSON.stringify(e.h)})`); }
    await ev(`V.paso(${1 / Q})`); if (!SOLO) await foto(`${D}/${String(n++).padStart(4, '0')}.jpg`); else if (SOLO.some((s) => Math.abs(s - i / Q) < 0.5 / Q)) await foto(`${D}/s_${(i / Q).toFixed(2)}.jpg`);
  }
  console.log('cuadros', n, 'segundos', (Date.now() - t0) / 1000);
} finally { console.log('avisos', [...new Set(logs)]); ch.kill(); srv.kill(); await w(500); fs.rmSync(perfil, { recursive: true, force: true }); }
if (!SOLO) {
  const v = (filtro, crf, sale) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(Q), '-i', `${D}/%04d.jpg`, '-filter_complex', filtro, '-map', '[o]', '-c:v', 'libx264', '-crf', String(crf), '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${R}/prueba/${sale}`]);
  v('[0]scale=1000:600:flags=lanczos[o]', 27, 'combate_equipos.mp4');
  v('[0]split=4[a][b][c][d];[a]crop=800:470:400:150,scale=720:-2[a1];[b]crop=440:210:0:690,scale=720:-2[b1];[c]crop=560:250:1040:650,scale=720:-2[c1];[d]crop=1600:60:0:900,scale=720:-2,pad=720:28[d1];[a1][b1][c1][d1]vstack=4[o]', 26, 'combate_detalle.mp4');
}
