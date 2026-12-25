// Prueba el juego en Chrome sin ventana. Salida en .pruebas/ (se puede borrar)
//   node --experimental-websocket tools/pruebas/juego.mjs zonas [zona:x:z,...]   capturas y fps (HORA=1 delante: a esa hora)
//   node --experimental-websocket tools/pruebas/juego.mjs jefes [zona,...]       cada custodio x fase x ataque, en anticipacion y golpe
//   node --experimental-websocket tools/pruebas/juego.mjs ritmo [zona,...]       ataques y danio por jefe y fase
//   node --experimental-websocket tools/pruebas/juego.mjs sela                  diagonales, guardia, bloqueo y parry
//   node --experimental-websocket tools/pruebas/juego.mjs pelea [zona:x:z:tecla] graba un combate en .pruebas/<zona>/ con golpes, fuerte y esquiva
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', [modo = 'zonas', arg] = process.argv.slice(2), w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 8700 + process.pid % 200, PD = PW + 300, perfil = `${O}/perfil${process.pid}`; fs.mkdirSync(perfil, { recursive: true });
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1600,987', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
let id = 0, onFrame; const pend = {}, logs = [];
try {
  let t; for (let i = 0; i < 50 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Page.screencastFrame') { onFrame?.(d.params); c('Page.screencastFrameAck', { sessionId: d.params.sessionId }); } else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value).join(' ').slice(0, 400)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result.result?.value ?? r.result.exceptionDetails?.exception?.description; };
  const tecla = async (code, k, vk, ms = 40) => { await c('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k, windowsVirtualKeyCode: vk }); await w(ms); await c('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k, windowsVirtualKeyCode: vk }); };
  const fps = () => ev(`new Promise(r=>{let n=0,a=performance.now();const f=()=>{n++;performance.now()-a>2500?r((n/2.5).toFixed(1)):requestAnimationFrame(f)};f()})`);
  await c('Runtime.enable'); await c('Page.enable'); await c('Network.enable'); await c('Network.setCacheDisabled', { cacheDisabled: true }); await c('Page.navigate', { url: `http://127.0.0.1:${PW}/index.html` });
  for (let i = 0; i < 60; i++) { await w(250); if (await ev(`!!window.game&&[...document.querySelectorAll('button')].some(b=>b.offsetParent&&/nuev|comenz|empez|inici|jugar/i.test(b.innerText))`)) break; }
  await ev(`[...document.querySelectorAll('button')].filter(b=>b.offsetParent).find(b=>/nuev|comenz|empez|inici|jugar/i.test(b.innerText))?.click()`); await w(3000); await tecla('Enter', 'Enter', 13); await w(400);
  console.log('estado', await ev('game.state.screen'));
  if (modo == 'zonas') for (const q of (arg || 'vado_ceniza:-9:-3,prados_ceniza:0:6,sendero_molino:-4:2,vega_cuarzo:0:8,sima_cuarzo:6:4,alto_sello:0:4,cripta_ceniza:4:3,capilla_escarcha:0:4,claustro_juicio:0:4').split(',')) {
    const [z, x, zz] = q.split(':'); await ev('game.restoreHealth()'); await ev(`game.teleport('${z}',${x},${zz})`); if (process.env.HORA) await ev(`game.setWorldTime(${process.env.HORA})`); await w(900); fs.writeFileSync(`${O}/${z}.png`, Buffer.from((await c('Page.captureScreenshot')).result.data, 'base64')); console.log(z, await fps());
  } else if (modo == 'mazmorras') { // un robot recorre cada mazmorra entera con las reglas reales: golpea bloques, junta llaves, abre todo y vuelve a la salida
    const foto = async (n) => fs.writeFileSync(`${O}/maz_${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64'));
    const E = { cripta_ceniza: [16.5, 0], capilla_escarcha: [0, -16.2], claustro_juicio: [-16.5, 0] };
    for (const z of (arg || Object.keys(E).join()).split(',')) {
      await ev(`(()=>{const g=game.interno;g.progress.mazmorras=[];game.teleport('${z}',${E[z]});})()`); await w(1300); await foto(z + '_0'); console.log(z, 'fps', await fps());
      await ev(`window.ROBOT=(max)=>{const g=game.interno,m=g.currentZone.mazmorra,S=m.solido,P=g.playerGroup.position,cs=(v)=>Math.floor(v/2+11),ce=(i)=>(i-10.5)*2;
        const vec=[[1,0],[-1,0],[0,1],[0,-1]],camino=(ok)=>{const a=cs(P.z)*22+cs(P.x),d=new Map([[a,-1]]),q=[a];for(const k of q){if(ok(k)){const r=[];let x=k;while(x!==-1){r.unshift(x);x=d.get(x)}return r}for(const[u,v]of vec){const n=k+u+v*22;if(!S[n]&&!d.has(n)){d.set(n,k);q.push(n)}}}return null};
        const junto=(p)=>(k)=>p.celdas.some(([c,r])=>vec.some(([u,v])=>(r+v)*22+c+u===k)),en=(p)=>(k)=>p.celdas.some(([c,r])=>r*22+c===k);const R=ROBOT.log??=[];ROBOT.fin=false;
        for(let i=0;i<max;i++){ if(R.length>3&&R.slice(-3).every(x=>x===R.at(-1))){ROBOT.fin='atascado en '+R.at(-1);break} g.progress.hp=g.progress.maxHp;g.playerStatuses.length=0;
          const falta=m.piezas.filter(p=>!p.hecha&&!'^tAB'.includes(p.tipo)||(p.tipo==='B'||p.tipo==='A')&&0);let obj=null,ruta=null;
          for(const t of ['k','x','i','c','b','D']){for(const p of falta.filter(p=>p.tipo===t)){if(t==='D'&&!m.piezas.some(q=>q.tipo==='k'&&q.hecha))continue;const r=camino(t==='k'?en(p):junto(p));if(r&&(!ruta||r.length<ruta.length)){obj=p;ruta=r}}if(obj)break}
          const vivo=g.enemies.filter(e=>!e.dead&&m.guardas.has(e.id))[0];
          if(!obj&&vivo){const k=cs(vivo.z)*22+cs(vivo.x);ruta=camino(q=>q===k);if(ruta)obj={tipo:'e',e:vivo,x:vivo.x,z:vivo.z,id:vivo.id}}
          if(!obj&&falta.length){const t=m.piezas.filter(p=>p.tipo==='t').map(p=>[p,camino(junto(p))]).filter(q=>q[1])[0];if(t){obj=t[0];ruta=t[1]}}
          if(!obj){ROBOT.fin=falta.length?'faltan '+falta.map(p=>p.id):'completa';break}
          const meta=ruta[1]??ruta[0],ult=ruta.length<=1,dx=ce(meta%22)-P.x,dz=ce(Math.floor(meta/22))-P.z,d=Math.hypot(dx,dz);
          if(!ult||d>.25&&!(ROBOT.q>90&&(ROBOT.q=0,1))){const q=Math.min(d,.1);P.x+=dx/(d||1)*q;P.z+=dz/(d||1)*q;ROBOT.q=ult?(ROBOT.q||0)+1:0;game.sim(1/60);}
          else{const h=Math.hypot(obj.x-P.x,obj.z-P.z)||1;for(const e of g.enemies)if(obj.tipo!=='e'&&!e.dead&&Math.hypot(e.x-P.x,e.z-P.z)<4)g.damageEnemy(e,40,'physical');
            if('cD'.includes(obj.tipo)){g.updateProximityPrompts();R.push(obj.id+' «'+g.nearestInteractLabel+'»');g.nearestInteractAction?.();for(let j=0;j<70;j++)game.sim(1/60);g.hud.dismissAcquisitionPopup?.();}
            else{g.playerFacing.set((obj.x-P.x)/h,(obj.z-P.z)/h);g.performMeleeCombo();for(let j=0;j<34;j++)game.sim(1/60);if(obj.tipo==='e'&&!obj.e.dead)g.damageEnemy(obj.e,30,'physical');if(obj.hecha||obj.tipo==='t'||obj.e?.dead)R.push(obj.id)}}
        }
        return JSON.stringify({fin:ROBOT.fin,log:R.splice(0),x:P.x.toFixed(1),z:P.z.toFixed(1),maz:g.progress.mazmorras.length})}`);
      for (let k = 1; k < 30; k++) { const r = JSON.parse(await ev('ROBOT(260)')); await w(120); await foto(`${z}_${k}`); if (r.log.length || r.fin) console.log(' ', k, r.log.join(' '), r.fin || '', `(${r.x}, ${r.z})`); if (r.fin) break; }
    }
  } else if (modo == 'vistas') { // arg = zona:x:z,... fotos sin enemigos; con :t se cambia antes el cristal alterno, con :k se dan llaves
    for (const [i, q] of arg.split(',').entries()) { const [z, x, zz, extra] = q.split(':'); await ev(`(()=>{const g=game.interno;g.progress.mazmorras=[];g.loadZone('${z}',${x},${zz});for(const e of g.enemies){e.arch={...e.arch,aggroRange:0}}if('${extra}'==='t'){const p=g.currentZone.mazmorra.piezas.find(p=>p.tipo==='t');g.golpeaMazmorra({mesh:{position:{x:p.x+.8,z:p.z}},radius:1,hitIds:new Set(),vx:1,vz:0,damage:1})}})()`); await w(1500); fs.writeFileSync(`${O}/vista_${i}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64')); console.log(q, await fps(), await ev('game.interno.nearestInteractLabel')); }
  } else if (modo == 'jefes') {
    const foto = async (n) => fs.writeFileSync(`${O}/${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).result.data, 'base64'));
    for (const z of (arg || 'vega_cuarzo,sima_cuarzo,alto_sello').split(',')) for (const f of [1, 2, 3]) {
      await ev(`game.teleport('${z}',${{ vega_cuarzo: '-2,0', sima_cuarzo: '-7,1.5', alto_sello: '-2.4,.6' }[z]})`); await ev(`game.debugBoss(${f})`); await ev('game.sim(.35)'); await foto(`${z}_${f}_0`);
      let k = 1; for (const [a, t1, t2] of f == 1 ? [['weapon_slash', .68, .15], ['shards', .68, .2], ['arrodillado', 1.2, 0]] : [['weapon_slash', .68, .15], ['giro', .68, .22], ['salto', .5, .33], ['nova', .68, .2]]) {
        await ev('game.restoreHealth()'); await ev(`game.debugBoss(${f},'${a}')`); await ev(`game.sim(${t1})`); await foto(`${z}_${f}_${k++}`); if (t2) { await ev(`game.sim(${t2})`); await foto(`${z}_${f}_${k++}`); } await ev('game.sim(.5)');
      }
    }
  } else if (modo == 'ritmo') {
    // 20 s por jefe y fase con Sela quieta: ataques elegidos, danio recibido y hueco medio entre avisos
    for (const z of (arg || 'vega_cuarzo,sima_cuarzo,alto_sello').split(',')) for (const f of [1, 2, 3]) {
      await ev(`game.teleport('${z}',${{ vega_cuarzo: '-2,0', sima_cuarzo: '-7,1.5', alto_sello: '-2.4,.6' }[z]})`);
      console.log(z, f, await ev(`(() => { game.debugBoss(${f}); const n = {}; let a = 0, d = 0, g = 0, libre = 0, vis = 0, cad = 0; for (let i = 0; i < 400; i++) { game.restoreHealth(); const h = game.state.hp; game.sim(.05); const b = game.debugBoss(0); if (!b) break; if (b.aviso > a + .01) { n[b.tipo] = (n[b.tipo] || 0) + 1; if (b.cadena) cad++; } if (b.aviso <= 0) libre++; a = b.aviso; if (game.state.hp < h) { d += h - game.state.hp; g++; } vis = b.talla; } return JSON.stringify({ ...n, encadenados: cad, golpes: g, danio: d, libre: +(libre / 400).toFixed(2), talla: vis }); })()`));
    }
  } else if (modo == 'crecer') {
    // transicion real I -> II en tiempo real, con fps y fotos del crecimiento
    const z = arg || 'vega_cuarzo'; const foto = async (n) => fs.writeFileSync(`${O}/crecer_${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).result.data, 'base64'));
    await ev(`game.teleport('${z}',${{ vega_cuarzo: '-2,3', sima_cuarzo: '-7,4', alto_sello: '-2.4,3' }[z]})`); await ev("game.debugBoss(1,'arrodillado')");
    await ev('window.__f=0;(function k(){window.__f++;requestAnimationFrame(k)})()'); let f0 = 0, t0 = Date.now(), n = 0, visto = 0;
    while (Date.now() - t0 < 34000) { await new Promise((r) => setTimeout(r, 500)); await ev('game.restoreHealth()'); const b = JSON.parse(await ev('JSON.stringify(game.debugBoss(0))')); if (!b) break; if (b.fase == 2 && n < 6) { await foto(n++); if (!visto) { visto = Date.now(); console.log('fase 2 a los', (visto - t0) / 1000, 's'); } } if (n == 6 && b.talla > 3.8) { console.log('adulto', JSON.stringify(b)); break; } }
    await ev('game.debugBoss(3)'); f0 = await ev('window.__f'); t0 = Date.now(); await new Promise((r) => setTimeout(r, 6000)); console.log('fps fase 3', (((await ev('window.__f')) - f0) / (Date.now() - t0) * 1000).toFixed(1)); await foto('fase3');
  } else if (modo == 'fps') {
    const z = arg || 'vega_cuarzo'; await ev(`game.teleport('${z}',${{ vega_cuarzo: '-2,3', sima_cuarzo: '-7,4', alto_sello: '-2.4,3' }[z]})`); await ev('window.__f=0;(function k(){window.__f++;requestAnimationFrame(k)})()');
    for (const f of [1, 3, 1, 3]) { await ev(`game.debugBoss(${f})`); await ev(`game.teleport('${z}',${{ vega_cuarzo: '-2,3', sima_cuarzo: '-7,4', alto_sello: '-2.4,3' }[z]})`); await ev(`game.debugBoss(${f})`); await new Promise((r) => setTimeout(r, 1200)); const a = await ev('window.__f'), t = Date.now(); for (let i = 0; i < 10; i++) { await new Promise((r) => setTimeout(r, 500)); await ev('game.restoreHealth()'); } console.log('fase', f, 'fps', (((await ev('window.__f')) - a) / (Date.now() - t) * 1000).toFixed(1)); }
  } else if (modo == 'sela') {
    const foto = async (n) => fs.writeFileSync(`${O}/sela_${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64'));
    const pon = (k, t) => c('Input.dispatchKeyEvent', { type: t ? 'keyDown' : 'keyUp', code: 'Key' + k, key: k.toLowerCase(), windowsVirtualKeyCode: k.charCodeAt(0) });
    let n = 0; for (const ks of ['D', 'DS', 'S', 'SA', 'A', 'AW', 'W', 'WD']) { await ev("game.teleport('prados_ceniza',-4,6)"); for (const k of ks) await pon(k, 1); await ev('game.sim(.45)'); await foto(`dir${n++}_${ks}`); for (const k of ks) await pon(k, 0); }
    await ev("game.teleport('vega_cuarzo',-2,-1.6)"); await ev('game.sim(.4)');
    const golpe = async (t) => { await ev("game.debugBoss(1,'weapon_slash')"); await ev(`game.sim(${t})`); };
    await tecla('KeyF', 'f', 70, 20); await ev('game.sim(.08)'); await foto('guardia1'); await ev('game.sim(.4)'); await foto('guardia2');
    await golpe(.79); await foto('bloqueo1'); await ev('game.sim(.1)'); await foto('bloqueo2'); console.log('tras bloqueo', await ev('JSON.stringify([game.state.hp, game.state.shieldPoise])'));
    await ev("game.teleport('vado_ceniza',0,6)"); await tecla('KeyF', 'f', 70, 20); await ev('game.sim(12)'); await ev('game.restoreHealth()'); await ev("game.teleport('vega_cuarzo',-2,-1.6)"); await ev('game.sim(.3)'); await golpe(.6); await tecla('KeyF', 'f', 70, 5); for (let i = 1; i < 7; i++) { await ev('game.sim(.07)'); await foto(`parry${i}`); } console.log('jefe tras parry', await ev('JSON.stringify(game.debugBoss(0))')); console.log('tras parry', await ev('JSON.stringify([game.state.hp, game.state.shieldCooldownTimer])'));
  } else {
    const [Z, X, ZZ, D] = (arg || 'prados_ceniza:-6.6:-2.4:d').split(':'), dir = `${O}/${Z}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir); let n = 0, mx = 0; const T = [];
    onFrame = (p) => { T.push(p.metadata.timestamp); fs.writeFileSync(`${dir}/${String(n++).padStart(4, '0')}.jpg`, Buffer.from(p.data, 'base64')); };
    await ev(`game.teleport('${Z}',${X},${ZZ})`); await w(500); await tecla('Key' + D.toUpperCase(), D, D.toUpperCase().charCodeAt(0), 60); const j0 = await ev('game.state.activeBoss?.hp');
    await c('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 1600, maxHeight: 900, everyNthFrame: 1 });
    for (let k = 0; k < 18; k++) { if (k == 11) { await tecla('KeyK', 'k', 75, 60); await w(500); } else { await tecla('KeyJ', 'j', 74, 30); await w(215); } mx = Math.max(mx, await ev('game.state.comboHits')); await ev('game.restoreHealth()'); }
    await tecla('Space', ' ', 32); await w(350); await tecla('Digit1', '1', 49); await w(500); await c('Page.stopScreencast');
    console.log(Z, 'fotogramas', n, 'segundos', (T.at(-1) - T[0]).toFixed(1), 'combo', mx, 'vida jefe', j0, '->', await ev('game.state.activeBoss?.hp'));
    fs.writeFileSync(`${dir}/lista.txt`, T.map((t, i) => `file '${String(i).padStart(4, '0')}.jpg'\nduration ${((T[i + 1] ?? t + 0.03) - t).toFixed(4)}`).join('\n'));
  }
} catch (e) { console.log('ERROR', e.message); } finally { console.log('errores del juego:', JSON.stringify(logs.slice(0, 4))); ch.kill(); srv.kill(); await w(400); fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); process.exit(); }
