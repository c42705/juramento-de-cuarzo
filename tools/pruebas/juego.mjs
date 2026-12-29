// Prueba el juego en Chrome sin ventana. Salida en .pruebas/ (se puede borrar)
//   node --experimental-websocket tools/pruebas/juego.mjs zonas [zona:x:z,...]   capturas y fps (HORA=1 delante: a esa hora; ESTILO=hoy|a|b|c: con ese decorado)
//   node --experimental-websocket tools/pruebas/juego.mjs jefes [zona,...]       cada custodio x fase x ataque, en anticipacion y golpe
//   node --experimental-websocket tools/pruebas/juego.mjs quema                la quemadura cierra una fase de jefe sin romper el juego
//   node --experimental-websocket tools/pruebas/juego.mjs ritmo [zona,...]       ataques y danio por jefe y fase
//   node --experimental-websocket tools/pruebas/juego.mjs comunes [clase,...]   cada enemigo corriente x ataque: pega, se esquiva, se para; muerte y ceniza
//   node --experimental-websocket tools/pruebas/juego.mjs grupo                fluidez con 0 y con 6 enemigos corrientes peleando a la vez
//   node --experimental-websocket tools/pruebas/juego.mjs negros [seg]          busca cuadros negros durante la pelea con los enemigos corrientes
//   node --experimental-websocket tools/pruebas/juego.mjs sela                  diagonales, guardia, bloqueo y parry
//   node --experimental-websocket tools/pruebas/juego.mjs golpes [d,dd,f,arte] cada golpe hacia ROSA=S,N,...; rosa: clip en ocho direcciones; mando: R2 y boton tactil; proyectiles: formas
//   node --experimental-websocket tools/pruebas/juego.mjs pelea [zona:x:z:tecla] graba un combate en .pruebas/<zona>/ con golpes, fuerte y esquiva
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', [modo = 'zonas', arg] = process.argv.slice(2), w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 8700 + process.pid % 200, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1600,987', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', ...(process.env.LIBRE ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []), '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, onFrame; const pend = {}, logs = [];
// recuento: un probador roto no puede parecer un aprobado
let bien = 0, mal = 0, roto = ''; const dice = console.log; console.log = (...a) => { if (a[0] === ' bien ') bien++; else if (a[0] === ' FALLO') mal++; dice(...a); };
try {
  let t; for (let i = 0; i < 100 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Page.screencastFrame') { onFrame?.(d.params); c('Page.screencastFrameAck', { sessionId: d.params.sessionId }); } else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value).join(' ').slice(0, 400)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result.result?.value ?? r.result.exceptionDetails?.exception?.description; };
  const tecla = async (code, k, vk, ms = 40) => { await c('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k, windowsVirtualKeyCode: vk }); await w(ms); await c('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k, windowsVirtualKeyCode: vk }); };
  const fps = () => ev(`new Promise(r=>{let n=0,a=performance.now();const f=()=>{n++;performance.now()-a>2500?r((n/2.5).toFixed(1)):requestAnimationFrame(f)};f()})`);
  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' }); /* un mando enchufado al equipo moveria a Sela */ await c('Network.enable'); await c('Network.setCacheDisabled', { cacheDisabled: true }); await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? 'index.html'}` });
  for (let i = 0; i < 60; i++) { await w(250); if (await ev(`!!window.game&&[...document.querySelectorAll('button')].some(b=>b.offsetParent&&/nuev|comenz|empez|inici|jugar/i.test(b.innerText))`)) break; }
  await ev(`[...document.querySelectorAll('button')].filter(b=>b.offsetParent).find(b=>/nuev|comenz|empez|inici|jugar/i.test(b.innerText))?.click()`); await w(3000); await tecla('Enter', 'Enter', 13); await w(400);
  if (!await ev('!!window.game')) throw new Error('el juego no arranco: ¿se estaba recompilando? Usa una copia fija: node tools/pruebas/fija.mjs y PAGINA=.pruebas/fija.html');
  console.log('estado', await ev('game.state.screen'));
  if (process.env.ESTILO) { await ev(`game.interno.cambiaEstilo('${process.env.ESTILO}')`); await w(1500); }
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
  } else if (modo == 'quema') { // la quemadura acaba una fase con otro estado encima
    for (const [z, x, zz] of [['vega_cuarzo', -2, 0], ['sima_cuarzo', -7, 1.5], ['alto_sello', -2.4, .6]]) { await ev(`game.teleport('${z}',${x},${zz})`); console.log(z, await ev(`(()=>{try{game.debugBoss(1);const g=game.interno,b=g.getActiveBoss();b.hp=1;b.statuses=[{type:'chill',remaining:5},{type:'burn',remaining:5,tickTimer:.01},{type:'marked',remaining:5}];game.sim(.3);return 'bien: fase '+b.phase+' '+(b.phaseTransitionState||'')+' estados '+b.statuses.length}catch(e){return 'FALLO '+e.message}})()`)); }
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
  } else if (modo == 'logos') { // numeros en cascada, palabras dibujadas y emblema de zona: grande la primera vez, chico al volver
    const foto = async (n) => fs.writeFileSync(`${O}/logos_${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64'));
    const ve = (b, q, d = '') => console.log(b ? ' bien ' : ' FALLO', q, d);
    const J = async (e) => JSON.parse(await ev(`JSON.stringify(${e})`)), Z = `(()=>{const i=document.querySelector('#zona-logo img');return i?{c:i.className,s:i.getAttribute('src'),ok:i.naturalWidth>0}:null})()`;
    const va = (z, x = 0, y = 6) => ev(`(()=>{const g=game.interno;g.screen='playing';g.loadZone('${z}',${x},${y});return 1})()`);
    await ev(`(()=>{const g=game.interno;g.progress.discoveredRooms=['vado_ceniza'];g.progress.zonasPresentadas=[];return 1})()`);
    await va('marisma_sal'); await w(1100); let q = await J(Z); ve(q?.c === 'grande' && q.ok, 'primera visita: grande', JSON.stringify(q)); await foto('primera');
    await va('vado_ceniza', 0, 5); await w(300); await va('marisma_sal'); await w(900); q = await J(Z); ve(q?.c === 'chico' && q.ok, 'al volver: chico', JSON.stringify(q)); await foto('vuelta');
    await w(1900); ve(await J(Z) === null, 'el emblema se quita solo'); await va('marisma_sal'); await w(200); ve(await J(Z) === null, 'recargar la misma zona no lo repite');
    await va('vado_ceniza', -5.8, 4); await w(2600);
    const F = `[...document.querySelectorAll('#floating-damage-layer .numero')].map(e=>{const r=e.getBoundingClientRect();return{a:Math.round(r.top),b:Math.round(r.bottom),d:[...e.querySelectorAll('.cifra')].map(c=>c.style.animationDelay).join(),v:[...e.querySelectorAll('.cifra')].map(c=>+getComputedStyle(c).opacity>.5?1:0).join('')}})`;
    const H = (l, k) => ev(`(async()=>{const h=game.interno.hud;for(const n of ${JSON.stringify(l)}){h.spawnFloatingNumber(800,470,n,'${k}');await new Promise(r=>setTimeout(r,60))}return 1})()`);
    // el orden se mide dentro de la pagina, cuadro a cuadro
    const orden = await ev(`new Promise(res=>{const h=game.interno.hud,t0=performance.now(),v=new Set();h.spawnFloatingNumber(800,470,'1350','normal');const e=[...document.querySelectorAll('.numero .cifra')];const f=()=>{v.add(e.map(c=>+getComputedStyle(c).opacity>.3?1:0).join(''));const t=performance.now()-t0;e[0].isConnected?requestAnimationFrame(f):res({v:[...v],ms:Math.round(t)})};f()})`);
    ve(orden.v.includes('1111') && orden.v.every((x) => /^1*0*$/.test(x)) && orden.ms < 900, '1350 sale 1, 3, 5, 0 en orden y dura menos de un segundo', JSON.stringify(orden));
    await H(['18', '74', '1350', '388', '96'], 'normal'); q = await J(F); await w(60); await foto('cascada');
    ve(q.length >= 4 && q.every((x, i) => !i || x.b <= q[i - 1].a + 9), 'golpes seguidos: uno encima de otro sin taparse', JSON.stringify(q.map((x) => [x.a, x.b])));
    await w(900); ve((await J(F)).length === 0, 'no queda ningun numero');
    // colores: natural sin teñir, critico amarillo con ! y fuego, rojo negativo para Sela, cura con + y ceniza, 5000 rojo gigante, 8000 arde
    const V = [['412', 'normal'], ['412', 'crit'], ['-64', 'player-hit'], ['+40', 'cura'], ['5200', 'normal'], ['8640', 'normal'], ['4999', 'normal'], ['BLOQUEO -12', 'block']];
    const col = await ev(`(()=>{const h=game.interno.hud;return ${JSON.stringify(V)}.map(([t,k],i)=>{h.spawnFloatingNumber(200+(i%4)*370,i<4?250:560,t,k);const e=[...document.querySelectorAll('.dmg-float.numero')].pop(),c=e.querySelector('.cifras');return c.className.split(' ')[1]+' '+(c.querySelector('.cifras-fondo')?.className.split(' ')[1]??'-')+' '+e.querySelectorAll('.cifra').length+(parseInt(c.style.getPropertyValue('--alto'))>=80?' G':'')})})()`);
    await w(330); await foto('colores'); ve(JSON.stringify(col) === JSON.stringify(['natural - 3', 'critico fuego 4', 'rojo - 3', 'cura ceniza_verde 3', 'rojo - 4 G', 'rojo fuego_rojo 4 G', 'natural - 4', 'rojo - 3']), 'colores del daño', JSON.stringify(col)); await w(900);
    const A = `(()=>{const i=document.querySelector('#anuncio>*');if(!i)return null;const r=document.querySelector('#anuncio').getBoundingClientRect();return{n:document.querySelectorAll('#anuncio>*').length,c:i.className,a:Math.round(r.top),b:Math.round(r.bottom),s:(i.getAttribute('src')??i.textContent)}})()`;
    await ev(`game.nivel(60)`); // con Maren en 46, una Sela de nivel 1 cae antes de poder medir nada
    await ev(`game.teleport('sima_cuarzo',-7,1.5)`); await w(2700); await ev(`game.debugBoss(1)`); await w(600); await ev('game.restoreHealth()'); await H(['¡GUARDIA ROTA!'], 'guard-break'); await w(250); q = await J(A); const barra = await ev(`Math.round(document.querySelector('.boss-bar-stage').getBoundingClientRect().bottom)`); ve(barra > 0 && q?.n === 1 && q.a >= barra - 4 && q.b < 987 * .5, 'BREAK: bajo la barra del custodio y por encima de Sela', JSON.stringify([barra, q])); await foto('break');
    await H(['¡PARRY PERFECTO!'], 'parry'); await w(250); const mio = await J(A); await foto('parry_mio'); await w(1000); await H(['¡PARRY ENEMIGO!'], 'parry'); await w(250); const suyo = await J(A); await foto('parry_suyo'); ve(mio?.c === 'propio' && suyo?.c === 'enemigo' && mio.s !== suyo.s && suyo.n === 1, 'parry propio y del enemigo: distinto dibujo y entrada', JSON.stringify([mio, suyo]));
    // rotura de verdad: se llena el aturdimiento con un golpe y se mide cuadro a cuadro cuanto se para el mundo
    await w(1700); const rot = await ev(`new Promise(res=>{const g=game.interno,b=g.getActiveBoss();b.statuses=[];b.staggerGauge=99;b.parryStanceTimer=0;b.invulnerable=false;const t0=performance.now(),o={max:0,para:0,logo:''};g.damageEnemy(b,20);const x=setInterval(()=>{const t=performance.now()-t0;o.max=Math.max(o.max,+getComputedStyle(document.querySelector('#destello')).opacity);o.logo||=document.querySelector('#anuncio>*')?.getAttribute('src')??'';const h=g.hitstopTimer>0;(o.tramos??=[]);if(h!==o.h){o.tramos.push([h?1:0,Math.round(t),+g.hitstopTimer.toFixed(3)]);o.h=h}if(h&&o.tramos.length===1)o.para=Math.round(t);if(t>900){clearInterval(x);o.pantalla=g.screen;o.hp=g.progress.hp;res(o)}},8)})`);
    ve(rot.max > .6 && rot.para > 250 && rot.para < 700 && rot.logo.endsWith('break.png'), 'guardia rota: BREAK, destello blanco y el mundo parado', JSON.stringify(rot));
    await w(1200); await H(['412'], 'crit'); const poco = await J(A); await H(['6400'], 'crit'); await w(220); q = await J(A); await foto('critico'); ve(poco === null && q?.s.endsWith('critical.png'), 'CRITICAL: solo en criticos de 5000 o mas', JSON.stringify([poco, q]));
    // peso y silencio: RESIST sale una vez aunque se repita; un anuncio menor no quita a uno mayor; subir de nivel espera a DEFEATED
    await w(1300); const res = await ev(`(()=>{const h=game.interno.hud;let n=0;for(let i=0;i<6;i++){h.spawnFloatingNumber(700,560,'30 RES','normal');n+=[...document.querySelectorAll('.dmg-float.numero')].pop().querySelectorAll('.logo-palabra').length}return n})()`); ve(res === 1, 'RESIST: una vez en seis golpes', res);
    await H(['¡PARRY PERFECTO!', '¡PARRY ENEMIGO!', '¡DERRETIDO!'], 'parry'); q = await J(A); ve(q?.s.endsWith('perfect_parry.png') && q.n === 1, 'nada menor tapa un PERFECT PARRY', q?.s); await w(1300);
    await H(['¡DERRETIDO!', '¡GUARDIA ROTA!'], 'parry'); q = await J(A); ve(q?.s.endsWith('break.png'), 'BREAK si quita a uno menor', q?.s); await w(1300);
    await va('vado_ceniza', -5.8, 4);
    await w(1100); await ev(`game.interno.openMenu('map')`); await w(1400); await foto('mapa'); ve(await ev(`(document.querySelector('.insp-icon-box.emblema img')?.naturalWidth??0)>0`), 'emblema en la ficha del mapa');
    console.log('errores del juego:', JSON.stringify(logs.slice(0, 4)));
  } else if (modo == 'fps') {
    const z = arg || 'vega_cuarzo'; await ev(`game.teleport('${z}',${{ vega_cuarzo: '-2,3', sima_cuarzo: '-7,4', alto_sello: '-2.4,3' }[z]})`); await ev('window.__f=0;(function k(){window.__f++;requestAnimationFrame(k)})()');
    for (const f of [1, 3, 1, 3]) { await ev(`game.debugBoss(${f})`); await ev(`game.teleport('${z}',${{ vega_cuarzo: '-2,3', sima_cuarzo: '-7,4', alto_sello: '-2.4,3' }[z]})`); await ev(`game.debugBoss(${f})`); await new Promise((r) => setTimeout(r, 1200)); const a = await ev('window.__f'), t = Date.now(); for (let i = 0; i < 10; i++) { await new Promise((r) => setTimeout(r, 500)); await ev('game.restoreHealth()'); } console.log('fase', f, 'fps', (((await ev('window.__f')) - a) / (Date.now() - t) * 1000).toFixed(1)); }
  } else if (modo == 'comunes') {
    const T = { errante: ['picazo', 'barrido', 'brote'], sabueso: ['mordisco', 'salto', 'aullido'], acolito: ['mazazo', 'reves', 'conjuro'], errante_ceniza: ['picazo', 'brote'], vigia_escarcha: ['mazazo', 'conjuro'], sabueso_tormenta: ['mordisco', 'salto'], acolito_inquisidor: ['reves', 'conjuro'],
      minero: ['mazo', 'gancho', 'brote'], capataz: ['mazo', 'brote'], guardian: ['estocada', 'tajo', 'embate'], lenador: ['hachazo', 'siega', 'brote'], talador: ['hachazo', 'siega', 'brote'], garza: ['picotazo', 'aletazo', 'salto'], garza_vieja: ['picotazo', 'aletazo', 'salto'] }, C = arg ? arg.split(',') : Object.keys(T); let mal = 0;
    const foto = async (n) => fs.writeFileSync(`${O}/comunes/${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).result.data, 'base64')); fs.mkdirSync(`${O}/comunes`, { recursive: true });
    await ev("game.teleport('prados_ceniza',0,6)"); await w(500);
    await ev(`(()=>{const g=game.interno,A=Math.random;window.CO={g,
      limpia(){for(const e of g.enemies){e.statusParticles?.dispose();g.scene.remove(e.group)}g.enemies=[];g.playerGroup.position.set(0,0,6);g.progress.hp=g.progress.maxHp;g.invulnTimer=0;g.parryWindowTimer=0;g.turnoBicho=0;g.playerStatuses=[];g.weather='${process.env.CLIMA || 'despejado'}'},
      pon(k,id){const f=/sabueso/.test(k)?'sabueso':/errante/.test(k)?'errante':'acolito',lejos={salto:/garza/.test(k)?4.4:3.4,aullido:4,brote:4.4,conjuro:4.6,embate:4.4}[id];this.limpia();g.spawnEnemy('t1',k,-(lejos??1.5),6);const e=g.enemies[0];e.cooldown=0;e.specialCooldown=0;e.parryCooldown=99;e.selfHasteCooldown=99;if(id=='aullido')g.spawnEnemy('t2','errante',-7,6);if(g.enemies[1]){g.enemies[1].cooldown=99;g.enemies[1].specialCooldown=99;g.enemies[1].parryCooldown=99}
        const alto=['barrido','reves','aullido','gancho','tajo','siega','aletazo'].includes(id);for(let i=0;i<60&&!e.ataque;i++){Math.random=()=>alto?.93:.3;try{game.sim(1/60)}finally{Math.random=A}}this.e=e;return e.ataque?.id??'nada'},
      corre(que){const e=this.e,h0=g.progress.hp,dur=e.telegraph;let t=0,golpe=null,movido=false;for(;t<dur+.9;t+=1/60){if(que=='esquiva'&&!movido&&t>dur*.45){g.playerGroup.position.z+=4.2;movido=true}if(que=='para'&&g.progress.hp==h0)g.parryWindowTimer=.2;game.sim(1/60);if(golpe===null&&g.progress.hp<h0)golpe=t}
        return {dur:+dur.toFixed(2),golpe:golpe===null?null:+golpe.toFixed(2),dano:Math.round(h0-g.progress.hp),aturdido:e.statuses.some(s=>s.type=='stagger'),prisa:g.enemies.slice(1).some(o=>o.statuses.some(s=>s.type=='haste'))}}};return 1})()`);
    for (const k of C) for (const id of T[k]) {
      const r = {}; for (const q of ['pega', 'esquiva', 'para']) { const o = await ev(`CO.pon('${k}','${id}')`); if (o !== id) { r[q] = { fallo: o }; continue; } r[q] = await ev(`CO.corre('${q}')`); }
      const bien = id === 'aullido' ? r.pega.prisa && !r.pega.dano : r.pega.dano > 0 && r.pega.golpe >= r.pega.dur - .05 && r.esquiva.dano === 0 && r.para.dano === 0 && r.para.aturdido; if (!bien) mal++;
      console.log(bien ? ' bien ' : ' FALLO', k, id, 'aviso', r.pega.dur, 'golpe', r.pega.golpe, 'dano', r.pega.dano, bien ? '' : JSON.stringify(r));
      await ev(`CO.pon('${k}','${id}')`); const d = await ev('CO.e.telegraph'); let n = 0; for (const s of [d * .5, d * .42, d * .12, .1, .25]) { await ev(`game.sim(${s})`); await foto(`${k}_${id}_${n++}`); }
    }
    if (C.includes('sabueso')) { const q = await ev(`(()=>{CO.pon('sabueso','aullido');const e=CO.e;game.sim(.3);CO.g.damageEnemy(e,5,'physical');game.sim(1);return JSON.stringify([e.ataque??null,CO.g.enemies.some(o=>o.statuses.some(s=>s.type=='haste'))])})()`); if (q !== '[null,false]') mal++; console.log('aullido cortado', q); }
    for (const k of C) { const id = T[k][0]; await ev(`CO.pon('${k}','${id}');CO.g.damageEnemy(CO.e,9999,'physical')`); for (const [n, s] of [[0, .35], [1, .5], [2, .7], [3, .4]]) { await ev(`game.sim(${s})`); await foto(`${k}_muere_${n}`); } await ev('game.sim(1.2)'); const q = await ev('JSON.stringify([CO.e.dead,CO.e.group.parent===null,CO.e.agonia??null])'); if (q !== '[true,true,null]') mal++; console.log('muerte', k, q); }
    console.log('fallos', mal);
  } else if (modo == 'rivales') { // cada rival en su bioma, de cerca: anda, se cubre, sus golpes y su derrota, a CUADROS por segundo (12)
    const D = { minero: ['minas_cuarzo', 1, 1, ['mazo', 'gancho', 'brote']], capataz: ['minas_cuarzo', 1, 1, ['mazo', 'brote']], guardian: ['cumbres_heladas', 5, 1, ['estocada', 'tajo', 'embate']], lenador: ['bosque_petrificado', 5, -1, ['hachazo', 'siega', 'brote']], talador: ['bosque_petrificado', 5, -1, ['hachazo', 'brote']], garza: ['marisma_sal', 5, -5, ['picotazo', 'aletazo', 'salto']], garza_vieja: ['marisma_sal', 5, -5, ['picotazo', 'salto']] };
    for (const k of arg.split(',')) {
      const [z, x, y, G] = D[k], dir = `${O}/rivales_video/${k}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); let n = 0; const marcas = [];
      await ev(`game.teleport('${z}',${x},${y})`); await w(1500);
      await ev(`(()=>{const g=game.interno,A=Math.random;for(const e of g.enemies){e.statusParticles?.dispose();g.scene.remove(e.group)}g.enemies=[];g.camera.zoom=${process.env.ZOOM ?? 1.75};g.camera.updateProjectionMatrix();g.weather='despejado';const st=g.stepSimulation;g.stepSimulation=function(d){if(RV.vivo)return st.call(this,d)};window.RV={g,vivo:false,e:null,sim(d){this.vivo=true;try{game.sim(d)}finally{this.vivo=false}},
        pon(d){g.playerGroup.position.set(${x},0,${y});g.playerFacing.set(-1,0);g.spawnEnemy('rv','${k}',${x}-d,${y}+.05);const e=this.e=g.enemies.at(-1);e.arch={...e.arch,isElite:false};e.parryCooldown=99;e.selfHasteCooldown=99;e.cooldown=99;e.specialCooldown=99;e.hp=e.maxHp=9999},
        pide(id,d){const e=this.e;g.playerStatuses=[];e.x=${x}-d;e.z=${y}+.05;g.playerGroup.position.set(${x},0,${y});e.cooldown=e.specialCooldown=0;g.turnoBicho=0;const lejos=['brote','embate','salto'].includes(id);for(let i=0;i<90&&!e.ataque;i++){Math.random=()=>['gancho','tajo','siega','aletazo'].includes(id)?.93:.3;if(lejos)e.cooldown=.4;try{this.sim(1/60)}finally{Math.random=A}}e.cooldown=Math.max(e.cooldown,9);e.specialCooldown=99;return e.ataque?.id??'nada'}};
        RV.pon(4.6);return 1})()`);
      const [W, H] = await ev('[innerWidth,innerHeight]'), Q = +(process.env.CUADROS ?? 12), clip = { x: W * 0.17 | 0, y: H * 0.2 | 0, width: (W * 0.5 | 0) & ~1, height: (H * 0.56 | 0) & ~1, scale: 1 };
      const graba = async (s, m) => { marcas.push([m, n]); for (let i = 0; i < s * Q; i++) { await ev(`RV.g.progress.hp=RV.g.progress.maxHp;RV.g.weather="despejado";RV.sim(1/${Q})`); fs.writeFileSync(`${dir}/${String(n++).padStart(4, '0')}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 86, clip })).result.data, 'base64')); } };
      await graba(1.6, 'anda');
      for (const id of G) { const o = await ev(`RV.pide('${id}',${{ brote: 4.2, embate: 4.2, salto: 4.3 }[id] ?? 1.75})`); console.log(o === id ? ' bien ' : ' FALLO', k, id, o); await graba({ brote: 2.4, embate: 1.9, salto: 2 }[id] ?? 1.5, id); }
      if (k === 'guardian') { await ev("RV.e.cooldown=9;RV.g.damageEnemy(RV.e,30,'physical')"); const d = await ev('9999-RV.e.hp'); await graba(0.5, 'escudo'); await ev("RV.g.damageEnemy(RV.e,30,'physical',undefined,false,{breaksParry:true})"); await graba(0.4, 'rompe'); console.log(d < 25 ? ' bien ' : ' FALLO', 'el escudo deja pasar', d, 'de 30'); }
      await ev("RV.e.hp=1;RV.g.damageEnemy(RV.e,50,'physical')"); await graba(2.2, 'cae'); fs.writeFileSync(`${dir}/marcas.json`, JSON.stringify(marcas)); console.log(k, n, 'cuadros');
    }
  } else if (modo == 'js') { console.log(JSON.stringify(await ev(arg)));
  } else if (modo == 'huecos') { // sitios a los que Sela puede llegar de un empujon y de los que andando no sale (rejilla de 25 cm, mismos choques que el juego)
    for (const z of (arg || 'vado_ceniza,prados_ceniza,sendero_molino,vega_cuarzo,sima_cuarzo,alto_sello').split(',')) {
      await ev(`game.teleport('${z}',0,6)`); await w(700);
      const r = await ev(`(()=>{const q=game.interno.currentZone,b=q.bounds,p=.25,W=Math.round((b.maxX-b.minX)/p)+1,H=Math.round((b.maxZ-b.minZ)/p)+1,m=new Int32Array(W*H);
        const X=i=>b.minX+i%W*p,Z=i=>b.minZ+(i/W|0)*p;for(let i=0;i<m.length;i++)m[i]=q.colliders.some(c=>Math.hypot(X(i)-c.x,Z(i)-c.z)<c.r+.43)?-1:0;
        const G=[];for(let s=0;s<m.length;s++)if(!m[s]){const k=G.length+1,l=[s];m[s]=k;for(let j=0;j<l.length;j++){const i=l[j],x=i%W;for(const [d,ok] of [[-1,x>0],[1,x<W-1],[-W,i>=W],[W,i<m.length-W]])if(ok&&m[i+d]===0){m[i+d]=k;l.push(i+d)}}G.push(l)}
        G.sort((a,b)=>b.length-a.length);const M=G[0];return G.slice(1).map(l=>{let d=9,c=0;for(const i of l)for(const j of M){const e=Math.hypot(X(i)-X(j),Z(i)-Z(j));if(e<d){d=e;c=i}}return{m2:+(l.length*p*p).toFixed(2),x:X(c),z:Z(c),salto:+d.toFixed(2)}}).filter(h=>h.salto<2.5)})()`);
      console.log(Array.isArray(r) && !r.length ? ' bien ' : ' FALLO', z, 'huecos sin salida:', r?.length, JSON.stringify(r).slice(0, 700));
    }
  } else if (modo == 'grupo') {
    await ev("game.teleport('prados_ceniza',0,6)"); await ev(`(()=>{const g=game.interno;setInterval(()=>{g.progress.hp=g.progress.maxHp;g.weather='despejado'},50);window.LIM=()=>{for(const e of g.enemies)g.scene.remove(e.group);g.enemies=[]};
      const u=g.updateBichos??(()=>{});if(${+!!process.env.LIBRE})g.ajustaCalidad=()=>{};window.MS=[0,0];g.updateBichos=function(d){const a=performance.now();u.call(this,d);MS[0]+=performance.now()-a;MS[1]++};LIM()})()`); await w(6000);
    for (const n of [0, 6, 0, 6, 0, 6]) { await ev(`LIM();MS[0]=MS[1]=0;for(let i=0;i<${n};i++)game.interno.spawnEnemy('q'+i,['sabueso','errante','acolito'][i%3],-4+i*1.6,3.4+i%2*4)`); if (process.env.QUITA) await ev(process.env.QUITA); await w(1200); console.log(n, 'enemigos', await fps(), 'fps; huesos', await ev('(MS[0]/MS[1]).toFixed(3)'), 'ms; calidad', await ev('game.interno.calidad.toFixed(2)')); }
  } else if (modo == 'negros') {
    await ev("game.teleport('prados_ceniza',0,6)"); await w(600);
    console.log(await ev(`new Promise(fin=>{const g=game.interno,gl=g.renderer.getContext(),r=g.postfx.composer.render.bind(g.postfx.composer),K=['sabueso_tormenta','sabueso','errante','acolito','acolito_inquisidor','vigia_escarcha'],px=new Uint8Array(4);let n=0,neg=[],perd=0,t=performance.now(),q=-1;
      g.renderer.domElement.addEventListener('webglcontextlost',()=>perd++);
      g.postfx.composer.render=(...a)=>{r(...a);n++;const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;let s=0;for(const[x,y]of[[.3,.4],[.5,.35],[.7,.45],[.4,.6],[.6,.55]]){gl.readPixels(W*x|0,H*y|0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);s+=px[0]+px[1]+px[2]}
        if(s<30&&neg.length<12)neg.push([n,g.rig.action+g.rig.vista,g.cadena,g.progress.equippedWeapon,g.weather,g.enemies.map(e=>e.arch.kind+':'+(e.ataque?.id??'')+':'+(e.dead?'muerto':e.telegraph.toFixed(2))).join(','),g.calidad.toFixed(2),g.hitstopTimer.toFixed(2)]);
        const k=Math.floor((performance.now()-t)/900);g.progress.hp=g.progress.maxHp;if(k!==q){q=k;g.weather=k%2?'tormenta':'despejado';for(const e of g.enemies){if(!e.dead)g.damageEnemy(e,9999,'physical')}if(g.enemies.length>8)g.enemies=g.enemies.filter(e=>!e.dead||e.agonia!==undefined);{const A=k*2.4,R=k%3?1.5:3.6;g.spawnEnemy('n'+k,K[k%6],g.playerGroup.position.x-Math.cos(A)*R,g.playerGroup.position.z+Math.sin(A)*R)};const e=g.enemies.at(-1);e.cooldown=0;e.specialCooldown=0}
        if(${+!!process.env.GOLPES}){const W=['weapon.sun_edge','weapon.frost_fang','weapon.night_verdict','weapon.cracked_sword'];if(g.attackCooldown<=0&&g.progress.atb!==-1){g.progress.atb=3;const A=Math.random()*6.283;g.enemies.length?0:g.playerFacing.set(Math.cos(A),Math.sin(A));if(Math.random()<.06)g.progress.equippedWeapon=W[Math.random()*4|0];Math.random()<.12?(g.shieldCooldownTimer=0,g.arteLegendario()):g.golpea(Math.random()<.5?'d':'f')}}
        if(performance.now()-t>${(+arg || 40) * 1000})fin(JSON.stringify({cuadros:n,negros:neg.length,contextoPerdido:perd,neg}))}})`));
  } else if (modo == 'rosa') { // video: Sela encadena golpes hacia las ocho direcciones contra enemigos que la rodean
    const dir = `${O}/rosa`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir); let n = 0; const T = [];
    onFrame = (p) => { T.push(p.metadata.timestamp); fs.writeFileSync(`${dir}/${String(n++).padStart(4, '0')}.jpg`, Buffer.from(p.data, 'base64')); };
    await ev(`(()=>{const g=game.interno;g.progress.equippedWeapon='${process.env.ARMA ?? 'weapon.sun_edge'}';if('${process.env.ROPA ?? ''}')g.progress.equippedArmor='${process.env.ROPA ?? ''}';game.teleport('prados_ceniza',0,0);for(const e of g.enemies){e.dead=true;e.group.visible=false}g.enemies=[];})()`); await w(1500);
    if (!process.env.SOLO) await c('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1600, maxHeight: 900, everyNthFrame: 1 });
    console.log(await ev(`new Promise(fin=>{const g=game.interno,K='${process.env.RIVAL ?? 'acolito'}',L=[[0,1,'ddd'],[0,-1,'dddd'],[1,1,'ffd'],[-1,-1,'ddf'],[1,-1,'dddd'],[-1,1,'ff'],[0,1,'fff'],[0,-1,'ddff'],[0,1,'A']];let i=-1,k='',n=0,t=performance.now(),e;const v=[];let u=t;
      const c=()=>{const q=performance.now();v.push(q-u);u=q;n++;g.progress.hp=g.progress.maxHp;g.progress.atb=3;
        if(!k&&g.attackCooldown<=0&&!g.rig.action){if(++i>=L.length){v.sort((a,b)=>a-b);return fin(JSON.stringify({fps:+(n/(q-t)*1000).toFixed(1),p95ms:+v[v.length*.95|0].toFixed(1),calidad:g.calidad}))}
          const[x,z,s]=L[i],l=Math.hypot(x,z),p=g.playerGroup.position;if(!e){g.spawnEnemy('r',K,p.x+x/l*1.8,p.z+z/l*1.8);e=g.enemies.at(-1)}e.x=p.x+x/l*1.8;e.z=p.z+z/l*1.8;e.hp=e.maxHp=99999;e.cooldown=e.specialCooldown=99;g.playerFacing.set(x/l,z/l);g.cadena='';k=s}
        else if(k&&g.attackCooldown<=0){e.x=g.playerGroup.position.x+L[i][0]*1.5;e.z=g.playerGroup.position.z+L[i][1]*1.5;if(k==='A'){g.arteCd=0;g.shieldCooldownTimer=0;g.arteLegendario();k=''}else{g.golpea(k[0]);k=k.slice(1)}}
        requestAnimationFrame(c)};requestAnimationFrame(c)})`)); await w(900);
    if (!process.env.SOLO) { await c('Page.stopScreencast'); fs.writeFileSync(`${dir}/lista.txt`, T.map((t, i) => `file '${String(i).padStart(4, '0')}.jpg'\nduration ${((T[i + 1] ?? t + 0.03) - t).toFixed(4)}`).join('\n')); console.log('fotogramas', n); }
  } else if (modo == 'proyectiles') { // cada elemento hacia cuatro lados, de Sela y de enemigo
    await ev("game.teleport('prados_ceniza',0,0)"); await w(700);
    await ev(`(()=>{const g=game.interno;for(const e of g.enemies){e.dead=true;e.group.visible=false}g.enemies=[];const st=g.stepSimulation;[['fire',0xff6820],['frost',0x9ee4ff],['lightning',0xffe27a],['night',0x9a5cff],['crystal',0x72e8ff],['physical',0xe8e2d0]].forEach(([el,c],i)=>[[1,0],[0,1],[-1,-1]].forEach(([x,z],k)=>g.spawnProjectileVfx(-6.2+i*2.5,-3+k*2.6,x*.6,z*.6,5,1,0,el,undefined,c,k===2)));g.spawnProjectileVfx(-3,4.6,.6,0,5,1,0,'fire',undefined,0xff6820,false,false,false,'ola');g.spawnProjectileVfx(2,4.6,0,.6,5,1,0,'fire',undefined,0xff6820,false,false,false,'ola');game.sim(.2)})()`); await w(200);
    fs.writeFileSync(`${O}/proyectiles.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 90 })).result.data, 'base64'));
  } else if (modo == 'biomas') { // borrador de tools/biomas (necesita PAGINA=.pruebas/biomas/index.html, ver tools/biomas/fotos.sh)
    await ev("game.interno.cambiaEstilo('b')"); await w(1200); await ev("document.head.insertAdjacentHTML('beforeend','<style>#hud-layer,#game-hud,.hud,#hud{display:none!important}</style>')");
    const H = { petrificado: 13, marisma: 8, minas: 12, cumbres: 11 };
    for (const n of (arg || 'petrificado,marisma,minas,cumbres').split(',')) { console.log(n, await ev(`ponBioma('${n}').then(()=>{const g=game.interno;game.teleport('vado_ceniza',0,6);game.teleport('prados_ceniza',0,1.2);game.setWorldTime(${process.env.HORA ?? H[n]});for(const e of g.enemies){e.dead=true;e.group.visible=false}g.enemies=[];return 'puesto'})`)); await w(1500); console.log(' fps', await fps()); fs.mkdirSync(`${O}/biomas`, { recursive: true }); fs.writeFileSync(`${O}/biomas/${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 92 })).result.data, 'base64')); }
  } else if (modo == 'minas') { // vagonetas, tapon, faroles y veta de las Minas de Cuarzo
    const foto = async (n) => fs.writeFileSync(`${O}/minas_${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64'));
    const J = (s) => ev(`(()=>{const g=game.interno,m=g.currentZone.mazmorra,P=g.playerGroup.position,q=(t)=>m.piezas.filter(p=>p.tipo===t);${s}})()`), ok = (n, v) => console.log(v && typeof v !== 'string' ? ' bien ' : ' FALLO', n, v === true ? '' : JSON.stringify(v));
    await ev("game.teleport('minas_cuarzo',-8,-13);game.interno.enemies.forEach(e=>{e.arch={...e.arch,aggroRange:0,atk:0}})");
    // la que pasa sola: hiere a Sela en la via, no a quien se aparta
    ok('avisa y pasa', await J("const w=m.vias[0];P.set(-8,0,-10.6);const h=g.progress.hp;let v=0;for(let i=0;i<400&&w.fase!=='rueda';i++)g.stepSimulation(1/60);const f=w.fase;for(let i=0;i<300&&w.fase==='rueda';i++){g.stepSimulation(1/60);P.set(-8,0,-10.6);v=Math.max(v,w.v)}return f==='rueda'&&w.fase==='espera'&&v>9&&g.progress.hp===h"));
    ok('atropella a Sela', await J("const w=m.vias[0];g.invulnTimer=0;const h=g.progress.hp;for(let i=0;i<900&&g.progress.hp===h;i++){P.set(-8,0,-13);g.mazSesion.ult.set('sela',[-8,-13]);g.stepSimulation(1/60)}return g.progress.hp<h&&{pierde:h-g.progress.hp}"));
    await J("const w=m.vias[0];P.set(-8,0,-10.6);g.mazSesion.ult.set('sela',[-8,-10.6]);for(let i=0;i<900&&!(w.fase==='rueda'&&Math.abs(w.carro.position.x+5)<3);i++)g.stepSimulation(1/60)"); await foto('paso');
    // la que se empuja
    await J("P.set(9,0,3);g.mazSesion.ult.set('sela',[9,3]);const e=g.enemies.find(e=>!e.dead&&e.arch.kind==='errante');e.x=-6;e.z=1;e.group.position.set(-6,0,1);g.mazSesion.ult.set(e.id,[-6,1]);window.__e=e;g.stepSimulation(1/60)");
    ok('se ofrece empujarla', await J("P.set(7,0,2.7);g.mazSesion.ult.set('sela',[7,2.7]);g.stepSimulation(1/60);return g.nearestInteractLabel==='Empujar la vagoneta'||g.nearestInteractLabel"));
    await J("g.nearestInteractAction();for(let i=0;i<55;i++)g.stepSimulation(1/60);P.set(-4,0,3.4);g.mazSesion.ult.set('sela',[-4,3.4]);g.camFocusX=-6"); await w(200); await foto('empuje');
    ok('revienta el tapon', await J("const h=__e.hp;for(let i=0;i<200;i++)g.stepSimulation(1/60);return q('X')[0].hecha&&m.solido[11*22+4]===0&&(__e.dead||__e.hp<__e.maxHp-60)"));
    await J("P.set(-9,0,2);g.mazSesion.ult.set('sela',[-9,2]);for(let i=0;i<40;i++)g.stepSimulation(1/60)"); await w(300); await foto('tapon');
    ok('cambiar de estilo a media carrera no la pierde', await J("g.progress.mazmorras=g.progress.mazmorras.filter(k=>!k.includes(':X'));g.loadZone('minas_cuarzo',1,16.5);const n=g.currentZone.mazmorra;g.enemies.forEach(e=>{e.arch={...e.arch,aggroRange:0,atk:0}});g.golpeaMazmorra({mesh:{position:{x:7,z:1.4}},radius:1.2,hitIds:new Set(),vx:0,vz:0,damage:9});P.set(7,0,2.7);g.mazSesion.ult.set('sela',[7,2.7]);g.golpeaMazmorra({mesh:{position:{x:7,z:1.4}},radius:1.2,hitIds:new Set(),vx:0,vz:0,damage:9});for(let i=0;i<20;i++)g.stepSimulation(1/60);const f=n.vias[1].fase;g.montaDecorado('minas_cuarzo');const k=g.currentZone.mazmorra,v=k.piezas.find(p=>p.tipo==='v');const r=f==='rueda'&&!v.hecha&&k.vias[1].carro.visible&&k.vias[1].fase==='espera';g.golpeaMazmorra({mesh:{position:{x:7,z:1.4}},radius:1.2,hitIds:new Set(),vx:0,vz:0,damage:9});for(let i=0;i<220;i++)g.stepSimulation(1/60);return r&&k.piezas.find(p=>p.tipo==='X').hecha||('fase '+f+' v '+v.hecha)"));
    // faroles y veta
    await J("P.set(15,0,8);g.mazSesion.ult.set('sela',[15,8]);for(let i=0;i<40;i++)g.stepSimulation(1/60)"); await w(300); await foto('luces');
    ok('la veta espera', await J("return !q('V')[0].hecha&&q('l').length===3"));
    ok('apaga los tres', await J("for(const l of q('l')){P.set(l.x+1.4,0,l.z);g.mazSesion.ult.set('sela',[l.x+1.4,l.z]);g.stepSimulation(1/60);if(g.nearestInteractLabel!=='Apagar el farol')return g.nearestInteractLabel;g.nearestInteractAction()}for(let i=0;i<50;i++)g.stepSimulation(1/60);return q('V')[0].hecha"));
    await J("P.set(16,0,10.4);g.mazSesion.ult.set('sela',[16,10.4]);for(let i=0;i<20;i++)g.stepSimulation(1/60)"); await w(300); await foto('veta');
    ok('se abre el paso', await J("for(let i=0;i<120;i++)g.stepSimulation(1/60);return m.solido[17*22+19]===0&&!q('V')[0].g.visible"));
    await J("P.set(15.4,0,15.4);g.mazSesion.ult.set('sela',[15.4,15.4]);for(let i=0;i<40;i++)g.stepSimulation(1/60)"); await w(300); await foto('camara');
    ok('se conserva al volver', await J("g.loadZone('sima_cuarzo',0,-15);g.loadZone('minas_cuarzo',1,16.5);const n=g.currentZone.mazmorra;const t=(k)=>n.piezas.filter(p=>p.tipo===k);return t('X')[0].hecha&&t('V')[0].hecha&&t('l').every(p=>p.hecha&&!p.parte.visible)&&t('v')[0].hecha&&(!n.vias[1].carro.visible||'el carro sigue ahi')"));
  } else if (modo == 'cumbres') { // hielo, viento, fuegos y cofre helado
    const J = (x) => ev(`(()=>{const g=game.interno,m=g.currentZone.mazmorra,P=g.playerGroup.position,pon=(x,z)=>{P.set(x,0,z);g.velSela.set(0,0);g.mazSesion.ult.set('sela',[x,z])},sim=(t)=>{for(let i=0;i<t*60;i++)g.stepSimulation(1/60)},golpe=(x,z,element='steel')=>g.golpeaMazmorra({mesh:{position:{x,z}},radius:1.2,hitIds:new Set(),vx:0,vz:0,damage:9,element});return (()=>{${x}})()})()`), ok = (n, v) => console.log(v && typeof v !== 'string' ? ' bien ' : ' FALLO', n, v === true ? '' : JSON.stringify(v));
    const foto = async (n) => { await w(260); fs.writeFileSync(`${O}/cumbres_${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 90 })).result.data, 'base64')); };
    await ev("(()=>{const g=game.interno;g.progress.maxHp=g.progress.hp=120;g.loadZone('cumbres_heladas',0,14);g.enemies.forEach(e=>{e.arch={...e.arch,aggroRange:0,atk:0}})})()"); await w(900);
    const frena = (x, z) => J(`m.viento.reloj=-99;m.viento.fase='calma';m.viento.f=0;pon(${x},${z});g.keys.add('KeyA');sim(.5);g.keys.delete('KeyA');const a=P.x;sim(1.2);return +(a-P.x).toFixed(2)`);
    const nieve = await frena(0, -4), hielo = await frena(9, -1); ok('el hielo resbala y la nieve no', hielo > nieve * 3 && hielo > .5 && { nieve, hielo });
    ok('no se atraviesa la roca resbalando', await J("pon(15,-1);g.velSela.set(12,0);sim(1.5);return P.x<17.7&&m.solido[Math.floor(P.z/2+11)*22+Math.floor(P.x/2+11)]===0||('x '+P.x)"));
    const racha = (x, z, d) => J(`pon(${x},${z});m.viento.fase='sopla';m.viento.dir=${d};m.viento.reloj=0;m.viento.f=1;sim(1.2);const r=+(P.x-(${x})).toFixed(2);m.viento.fase='calma';m.viento.reloj=-99;m.viento.f=0;return r`);
    const abierto = await racha(-3, -4, 1), pegada = await racha(-16.9, -5, 1); ok('el viento empuja, y junto a la roca no', abierto > 1.5 && Math.abs(pegada) < .1 ? { abierto, pegada } : `${abierto} ${pegada}`);
    await J("pon(2,-4);m.viento.fase='aviso';m.viento.dir=1;m.viento.reloj=1.3;return 1"); await w(1300); await foto('viento'); await J("m.viento.fase='calma';m.viento.reloj=-99;return 1");
    ok('el acero no abre el cofre helado', await J("const p=m.piezas.find(p=>p.id.startsWith('h'));pon(p.x,p.z+1.6);golpe(p.x,p.z);sim(.1);return p.tipo==='h'&&!p.hecha"));
    ok('el fuego si', await J("const p=m.piezas.find(p=>p.id.startsWith('h'));golpe(p.x,p.z,'fire');sim(.1);const a=p.tipo==='c'&&!p.hielo.visible;g.updateProximityPrompts();const l=g.nearestInteractLabel;g.nearestInteractAction();return a&&l==='Abrir el cofre'&&p.hecha")); await w(200); for (let i = 0; i < 6 && await ev('game.interno.hud.isAcquisitionPopupOpen()'); i++) { await tecla('Enter', 'Enter', 13, 40); await w(350); }
    ok('la puerta helada cierra el paso', await J("pon(0,-9);g.keys.add('KeyW');sim(1.5);g.keys.delete('KeyW');return P.z>-10.2||('z '+P.z)"));
    ok('encender los tres', await J("for(const p of m.piezas.filter(p=>p.tipo==='i')){pon(p.x,p.z+1.5);g.updateProximityPrompts();if(!/brasero/.test(g.nearestInteractLabel))return g.nearestInteractLabel;g.nearestInteractAction();sim(.2)}sim(1.6);return m.piezas.filter(p=>p.tipo==='i'&&p.hecha&&p.parte.visible).length===3")); await J("pon(9,2.6);return 1"); await w(900); await foto('fuego');
    ok('el hielo de la puerta se deshace', await J("pon(0,-8.4);sim(.3);return m.piezas.find(p=>p.tipo==='S').hecha")); await J("pon(0,-7.6);return 1"); await w(500); await foto('puerta');
    ok('se entra al santuario', await J("pon(0,-9);sim(1.5);g.keys.add('KeyW');sim(1.4);g.keys.delete('KeyW');return P.z<-12||('z '+P.z)")); await J("pon(0.6,-14.6);return 1"); await w(700); await foto('santuario');
    ok('se conserva al volver', await J("g.loadZone('cumbres_heladas',0,14);const n=g.currentZone.mazmorra;for(let i=0;i<30;i++)g.stepSimulation(1/60);return n.piezas.filter(p=>p.tipo==='i'&&p.hecha&&p.parte.visible).length===3&&n.piezas.find(p=>p.tipo==='S').hecha&&n.piezas.find(p=>p.id.startsWith('h')).tipo==='c'"));
  } else if (modo == 'bosque') { // raices y tocones por edad
    const J = (x) => ev(`(()=>{const g=game.interno,m=g.currentZone.mazmorra,P=g.playerGroup.position,q=(t)=>m.piezas.filter(p=>p.tipo===t),pon=(x,z)=>{P.set(x,0,z);g.velSela.set(0,0);g.mazSesion.ult.set('sela',[x,z])},sim=(t)=>{for(let i=0;i<t*60;i++)g.stepSimulation(1/60)},usa=()=>{g.updateProximityPrompts();const l=g.nearestInteractLabel;g.nearestInteractAction?.();return l};return (()=>{${x}})()})()`), ok = (n, v) => console.log(v && typeof v !== 'string' ? ' bien ' : ' FALLO', n, v === true ? '' : JSON.stringify(v));
    const foto = async (n) => { await w(260); fs.writeFileSync(`${O}/${modo}_${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 90 })).result.data, 'base64')); };
    await ev("(()=>{const g=game.interno;g.progress.maxHp=g.progress.hp=120;g.loadZone('bosque_petrificado',0,-15);g.enemies.forEach(e=>{e.arch={...e.arch,aggroRange:0,atk:0}})})()"); await w(900); await foto('entrada');
    ok('parada en tierra rota, brota y duele', await J("pon(-1,-3);const h=g.progress.hp;sim(2.6);const d=h-g.progress.hp;g.progress.hp=120;return d>8&&{pierde:d}"));
    ok('sin pararse, no la alcanza', await J("sim(3);g.invulnTimer=0;g.progress.hp=120;let peor=0;for(let v=0;v<3;v++){pon(-3.4,-1);g.keys.add('KeyD');sim(2);g.keys.delete('KeyD');pon(7.4,-1);sim(1.2)}return g.progress.hp===120||('pierde '+(120-g.progress.hp))"));
    await J("pon(1,-2.6);sim(1.3);return 1"); await J("sim(.95);return 1"); await foto('raices');
    ok('fuera de orden, se duermen', await J("sim(2);const [a,b,c]=q('o');pon(b.x-1.4,b.z);usa();sim(1);const uno=b.hecha;pon(c.x+1.5,c.z);usa();sim(.2);return uno&&!b.hecha&&!c.hecha&&[a.anos,b.anos,c.anos]"));
    ok('por edad, se abre el Arbol Padre', await J("sim(1.5);for(const p of q('o').sort((x,y)=>x.anos-y.anos)){pon(p.x+(p.x>0?-1.5:1.5),p.z);const l=usa();if(!/anillos/.test(l))return 'rotulo '+l;sim(1.1)}sim(1.5);return q('S')[0].hecha&&q('o').every(p=>p.hecha)")); await J("pon(-8.6,13);return 1"); await w(700); await foto('tocon');
    await J("pon(0,12.6);return 1"); await w(700); await foto('padre');
    ok('se entra en el tronco', await J("g.keys.add('KeyS');sim(1.1);g.keys.delete('KeyS');return P.z>16||('z '+P.z)")); await J("pon(1.4,17.4);return 1"); await w(700); await foto('dentro');
    ok('se conserva al volver', await J("g.loadZone('bosque_petrificado',0,-15);const n=g.currentZone.mazmorra;return n.piezas.filter(p=>p.tipo==='o'&&p.hecha).length===3&&n.piezas.find(p=>p.tipo==='S').hecha")); await J("pon(-10,-5);return 1"); await w(900); await foto('campamento');
  } else if (modo == 'marisma') { // agua, costra y balsa
    const J = (x) => ev(`(()=>{const g=game.interno,m=g.currentZone.mazmorra,P=g.playerGroup.position,q=(t)=>m.piezas.filter(p=>p.tipo===t),pon=(x,z)=>{P.set(x,0,z);g.velSela.set(0,0);g.mazSesion.ult.set('sela',[x,z])},sim=(t)=>{for(let i=0;i<t*60;i++)g.stepSimulation(1/60)},usa=()=>{g.updateProximityPrompts();const l=g.nearestInteractLabel;g.nearestInteractAction?.();return l};return (()=>{${x}})()})()`), ok = (n, v) => console.log(v && typeof v !== 'string' ? ' bien ' : ' FALLO', n, v === true ? '' : JSON.stringify(v));
    const foto = async (n) => { await w(260); fs.writeFileSync(`${O}/${modo}_${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 90 })).result.data, 'base64')); };
    await ev("(()=>{const g=game.interno;g.progress.maxHp=g.progress.hp=120;g.loadZone('marisma_sal',15.5,0);g.enemies.forEach(e=>{e.arch={...e.arch,aggroRange:0,atk:0}})})()"); await w(900); await foto('entrada');
    const anda = (x, z) => J(`pon(${x},${z});sim(.1);const a=P.x;g.keys.add('KeyA');sim(.8);g.keys.delete('KeyA');return +(a-P.x).toFixed(2)`);
    const seco = await anda(14, 0), agua = await anda(2, -1), tabla = await anda(2, -5); ok('el agua frena y la pasarela no', agua < seco * .75 && tabla > seco * .9 && { seco, agua, tabla }); await J("pon(-1,-3.2);return 1"); await w(700); await foto('muelle');
    ok('la costra aguanta de paso', await J("const h=g.progress.hp;pon(7,6.6);g.keys.add('KeyS');sim(1.5);g.keys.delete('KeyS');return g.progress.hp===h&&P.z>12||('z '+P.z+' hp '+g.progress.hp)"));
    ok('parada, se rompe y quema', await J("sim(7);const h=g.progress.hp;pon(7,9);sim(1.7);const r=q('q').filter(p=>p.golpes===2).length,d=h-g.progress.hp;g.progress.hp=120;return r===1&&d>3&&{pierde:d}")); await foto('costra');
    ok('y se rehace', await J("pon(8,14);sim(6.5);return q('q').every(p=>p.golpes===0&&p.g.visible)"));
    ok('la balsa cierra el paso', await J("pon(6.6,13);g.keys.add('KeyA');sim(1.2);g.keys.delete('KeyA');return P.x>4||('x '+P.x)")); await J("pon(6,13.6);return 1"); await w(700); await foto('balsa');
    ok('se giran las compuertas', await J("for(const p of q('i')){pon(p.x,p.z+(p.z<0?1.6:-1.6));const l=usa();if(l!=='Girar la compuerta')return 'rotulo '+l;sim(.5)}sim(1.8);return q('S')[0].hecha")); await J("pon(1,13);return 1"); await w(800); await foto('vacia');
    ok('se llega a la barca', await J("const p=q('c').at(-1);pon(4,13);g.keys.add('KeyA');sim(1);g.keys.delete('KeyA');pon(p.x+.2,p.z+1.7);return usa()==='Abrir el cofre'&&p.hecha")); 
    ok('se conserva al volver', await J("g.loadZone('marisma_sal',15.5,0);const n=g.currentZone.mazmorra;return n.piezas.find(p=>p.tipo==='S').hecha&&n.piezas.filter(p=>p.tipo==='i'&&p.hecha).length===2"));
  } else if (modo == 'mapa') { // el mapa con todas las regiones descubiertas
    await ev(`(()=>{const g=game.interno;g.progress.bossesDefeated.maren=true;g.progress.inventory.crystal_shard_main=1;g.progress.discoveredRooms=['${(arg || 'vado_ceniza,prados_ceniza,sendero_molino,vega_cuarzo,sima_cuarzo,alto_sello,cripta_ceniza,capilla_escarcha,claustro_juicio,minas_cuarzo,cumbres_heladas,bosque_petrificado,marisma_sal').replaceAll(',', "','")}'];g.loadZone('sima_cuarzo',0,-14)})()`); await tecla('KeyM', 'm', 77, 40); await w(900); await ev("document.querySelector('[data-tab=map]')?.click()"); await w(1500);
    fs.writeFileSync(`${O}/mapa.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 90 })).result.data, 'base64'));
  } else if (modo == 'mando') { // arte del arma con R2 (mando simulado) y con el boton tactil
    const est = () => ev(`(()=>{const g=game.interno;return JSON.stringify({accion:g.rig.action,atb:+g.progress.atb.toFixed(2)})})()`), pon = () => ev("(()=>{const g=game.interno;g.attackCooldown=g.arteCd=0;g.rig.cancel?.();g.progress.atb=3})()");
    await ev(`(()=>{window.BT=Array.from({length:18},()=>({pressed:false,value:0,touched:false}));const p={id:'prueba',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:BT,timestamp:0};navigator.getGamepads=()=>[p];dispatchEvent(new Event('gamepadconnected'))})()`);
    await w(400); await pon(); console.log('antes', await est()); await ev('BT[7].pressed=true;BT[7].value=1'); await w(140); console.log('R2', await est()); await ev('BT[7].pressed=false;BT[7].value=0'); await w(1600);
    await ev('BT[2].pressed=true'); await w(120); console.log('cuadrado', await est()); await ev('BT[2].pressed=false'); await w(900);
    await c('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }] }); await c('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await w(500);
    const caja = JSON.parse(await ev(`JSON.stringify((()=>{const b=document.getElementById('boton-arte'),r=b.getBoundingClientRect();return{ver:getComputedStyle(b).display,coarse:matchMedia('(pointer:coarse)').matches,x:r.x+r.width/2,y:r.y+r.height/2,encima:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.id}})())`)); console.log('boton', caja);
    await pon(); await w(100); fs.writeFileSync(`${O}/tactil.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).result.data, 'base64'));
    await c('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: caja.x, y: caja.y }] }); await w(120); console.log('tactil', await est()); await c('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else if (modo == 'golpes') { // arg = cadenas (d,dd,f,...) o 'arte'; ROSA=S,N,E,... direcciones: dos fotos recortadas de cada golpe justo tras el impacto, con un enemigo delante
    const R = { E: [1, 0], SE: [1, 1], S: [0, 1], SO: [-1, 1], O: [-1, 0], NO: [-1, -1], N: [0, -1], NE: [1, -1] }, dir = `${O}/golpes`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
    if (process.env.ARMA) await ev(`game.interno.progress.equippedWeapon='${process.env.ARMA}'`);
    await ev(`(()=>{const g=game.interno,u=g.golpeVfx,st=g.stepSimulation,si=game.sim;window.QUIETO=1;g.stepSimulation=function(...x){if(!QUIETO)st.apply(this,x)};game.sim=(t)=>{QUIETO=0;si(t);QUIETO=1};g.golpeVfx=function(...x){window.DADO=1;return u.apply(this,x)};
      window.X0=${process.env.SITIO?.split(',')[0] ?? 0};window.Z0=${process.env.SITIO?.split(',')[1] ?? 0};window.PEGA=(k,x,z)=>{game.teleport('prados_ceniza',X0,Z0);game.restoreHealth();for(const e of g.enemies)e.dead=true;g.enemies=[];const l=Math.hypot(x,z);g.spawnEnemy('p','acolito',X0+x/l*1.7,Z0+z/l*1.7);const e=g.enemies.at(-1);e.hp=e.maxHp=99999;e.cooldown=e.specialCooldown=99;
        g.playerFacing.set(x/l,z/l);g.rig.cancel?.();g.attackCooldown=g.arteCd=0;g.hitstopTimer=0;g.progress.atb=3;window.DADO=0;game.sim(.05);
        if(k==='arte'){g.shieldCooldownTimer=0;g.arteLegendario();game.sim(.62);return g.rig.vista}g.cadena=k.slice(0,-1);g.golpea(k.at(-1));let n=0;while(!DADO&&n++<120)game.sim(1/60);return g.rig.vista+' '+n}})()`);
    const foto = async (n) => fs.writeFileSync(`${dir}/${n}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 88, clip: { x: 610, y: 240, width: 380, height: 360, scale: 1 } })).result.data, 'base64'));
    let i = 0; for (const k of (arg || 'd,dd,ddd,dddd,f,ff,df,dfd,fff,ddff,arte').split(',')) for (const q of (process.env.ROSA || 'S,N').split(',')) { const v = await ev(`PEGA('${k}',${R[q]})`), n = String(i++).padStart(3, '0') + `_${k}_${q}`; await ev('game.sim(.034)'); await w(60); await foto(n + '_0'); await ev('game.sim(.07)'); await w(60); await foto(n + '_1'); console.log(n, v); }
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
} catch (e) { roto = e.message; } finally { console.log = dice; console.log('errores del juego:', JSON.stringify(logs.slice(0, 4))); console.log(`RESULTADO ${modo}: ${bien} bien, ${mal} fallos${roto ? `, FALLO DEL PROBADOR: ${roto}` : ''}`); ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(roto || mal || logs.length ? 1 : 0); }
