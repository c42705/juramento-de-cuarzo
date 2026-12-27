// Lo que de verdad llega al altavoz: registra cada archivo que arranca. Temas por zona, variedad por arma y por enemigo.
// Uso: node tools/pruebas/fija.mjs && PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/altavoz.mjs [ataques]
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
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];(()=>{const T=new Map(),B=new WeakMap();window.OIDO=[];const f=window.fetch;window.fetch=async(...a)=>{const r=await f(...a),u=String(a[0]?.url??a[0]);if(u.includes('audio/')){const b=r.arrayBuffer.bind(r);r.arrayBuffer=async()=>{const x=await b();T.set(x.byteLength,u.split('/').pop());return x}}return r};const d=BaseAudioContext.prototype.decodeAudioData;BaseAudioContext.prototype.decodeAudioData=async function(x,...r){const n=T.get(x.byteLength),b=await d.call(this,x,...r);B.set(b,n);return b};const g=GainNode.prototype.connect,s=AudioBufferSourceNode.prototype.start;const G=new WeakMap(),k=AudioNode.prototype.connect;AudioNode.prototype.connect=function(o,...r){if(this instanceof AudioBufferSourceNode)G.set(this,o);return k.call(this,o,...r)};AudioBufferSourceNode.prototype.start=function(...a){const q=G.get(this);OIDO.push({t:Math.round(performance.now()),a:B.get(this.buffer)??'?',v:+(q?.gain?.value??0).toFixed(3),r:+this.playbackRate.value.toFixed(2),b:this.loop});return s.apply(this,a)}})()` });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}` });
  for (let i = 0; i < 80; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  { const [x, y] = JSON.parse(await ev(`(()=>{const r=document.querySelector('#btn-start').getBoundingClientRect();return JSON.stringify([r.x+r.width/2,r.y+r.height/2])})()`)); for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); } // clic de verdad: sin gesto Chrome no deja sonar nada
  for (let i = 0; i < 40 && await ev('game.state.screen') == 'title'; i++) await w(200);
  await w(600);
  // intro + dejamos el juego en playing para las pruebas
  await ev(`(()=>{const g=game.interno; while(g.screen==='dialogue'){ g.hud.handleDialogueAccept(); game.sim(.1); } if(g.screen!=='playing'){ g.screen='playing'; g.hud.showTitle(false); } })()`);
  const oye = async () => { const r = JSON.parse(await ev('JSON.stringify(OIDO.splice(0))')); return r; };
  if (process.argv[2] === 'ataques') { // cada rival comun, solo con Sela y al lado, hasta que ataque: suena lo suyo
    const SUYO = { sabueso: /sabueso|aullido|bestia/, errante: /errante|raices|cristales/, acolito: /acolito/, minero: /minero/, capataz: /minero/, guardian: /guardian/, lenador: /lenador|raices/, talador: /lenador|raices/, garza: /garza|bestia/, garza_vieja: /garza|bestia/ }, visto = {};
    for (const z of ['prados_ceniza', 'sendero_molino', 'cripta_ceniza', 'capilla_escarcha', 'claustro_juicio', 'bosque_petrificado', 'marisma_sal', 'minas_cuarzo', 'cumbres_heladas']) {
      await ev(`(()=>{game.teleport('${z}');return 1})()`); await w(200);
      for (const k of JSON.parse(await ev(`JSON.stringify([...new Set(game.interno.enemies.filter(e=>!e.dead&&e.bicho&&!e.esSubjefe).map(e=>e.arch.kind))])`))) {
        const f = Object.keys(SUYO).sort((a, b) => b.length - a.length).find((q) => k.startsWith(q)); if (!f || visto[f]) continue; visto[f] = 1; await ev(`(()=>{game.teleport('${z}');return 1})()`); await w(200); await oye();
        const son = new Map(); await ev(`(()=>{const g=game.interno,e=g.enemies.find(e=>!e.dead&&e.arch.kind==='${k}');window.UNO=e;g.enemies=g.enemies.filter(q=>q===e||(g.scene.remove(q.group),false));e.hp=e.maxHp=99999;const p=g.playerGroup.position;p.x=e.x+1.4;p.z=e.z+.3;return 1})()`);
        for (let n = 0; n < 11; n++) { await ev(`(()=>{const g=game.interno;game.restoreHealth();g.invulnTimer=0;const p=g.playerGroup.position;p.x=UNO.x+${n > 6 ? 4.2 : 1.4};p.z=UNO.z+.3;UNO.attackCooldown=Math.min(UNO.attackCooldown??0,.2);return 1})()`); await w(450); for (const x of await oye()) if (SUYO[f].test(x.a)) son.set(x.a.replace(/^sfx_|\.wav$/g, ''), x.v); }
        ok(`${k}: se le oye atacar`, son.size > 0, [...son].map(([a, v]) => a + ' v' + v).join(' ') || 'NADA');
      }
    }
  } else {
  await w(1500); console.log('audio:', await ev('game.interno.audio.audio.context?.state')); console.log('al empezar:', (await oye()).filter((x) => x.a.startsWith('bgm')).map((x) => x.a).join());
  const ZONAS = { prados_ceniza: 'prados', vega_cuarzo: 'vega', sendero_molino: 'molino', cripta_ceniza: 'cripta', capilla_escarcha: 'capilla', claustro_juicio: 'claustro', bosque_petrificado: 'bosque', marisma_sal: 'marisma', cumbres_heladas: 'cumbres', minas_cuarzo: 'minas', vado_ceniza: 'pueblo' };
  for (const [z, m] of Object.entries(ZONAS)) {
    const t0 = await ev(`(()=>{OIDO.length=0;const t=performance.now();game.teleport('${z}');game.restoreHealth();return t})()`); let r = null;
    for (let i = 0; i < 40 && !r; i++) { await w(100); r = JSON.parse(await ev(`JSON.stringify(OIDO.find(x=>x.a.startsWith('bgm'))??null)`)); }
    ok(`${z}: suena su tema`, r?.a === `bgm_${m}.mp3`, r ? `${r.a} a los ${Math.round(r.t - t0)} ms` : 'SILENCIO'); await w(150);
  }
  // cada arma: tres combos ligeros y un cargado, sin enemigos
  const huella = {};
  await ev(`(()=>{const g=game.interno;for(const e of g.enemies)e.dead=true})()`);
  for (const arma of JSON.parse(await ev(`JSON.stringify(Object.keys(game.interno.weaponIds?.()??{}).length?game.interno.weaponIds():['weapon.cracked_sword','weapon.vado_blade','weapon.quartz_dagger','weapon.salt_saber','weapon.ash_greatsword','weapon.quartz_estoc','weapon.sun_edge','weapon.frost_fang','weapon.night_verdict'])`))) {
    await ev(`(()=>{const g=game.interno;g.progress.unlockedWeapons.includes('${arma}')||g.progress.unlockedWeapons.push('${arma}');g.progress.equippedWeapon='${arma}';OIDO.length=0})()`);
    await ev(`(async()=>{const g=game.interno;for(const p of 'dddfddd'){g.attackCooldown=0;g.golpea(p);await new Promise(r=>setTimeout(r,330))}})()`);
    const r = (await oye()).filter((x) => /espada|tajo|arma_/.test(x.a)); { const rr = [...new Set(r.map((x) => x.a.replace(/^sfx_|_\d\.wav$/g, '')))].sort(); huella[arma] = rr.join(' ') + ' tono ' + (r.reduce((q, x) => q + x.r, 0) / r.length).toFixed(1); } console.log(' ', arma.slice(7).padEnd(16), r.length, 'sonidos ·', new Set(r.map((x) => x.a)).size, 'archivos ·', huella[arma], '· vol', Math.max(...r.map((x) => x.v)));
  }
  const pares = Object.keys(huella).filter((a, i, l) => l.some((b, j) => j < i && huella[a] === huella[b])); ok('cada arma suena a lo suyo', !pares.length, pares.length ? 'iguales a otra: ' + pares.join(' ') : 'todas distintas');
  // rivales: cada uno pega, se queja y muere; se anota archivo y tono
  const voz = {};
  for (const z of ['prados_ceniza', 'sendero_molino', 'cripta_ceniza', 'capilla_escarcha', 'claustro_juicio', 'bosque_petrificado', 'marisma_sal', 'minas_cuarzo']) {
    await ev(`(()=>{game.teleport('${z}');game.restoreHealth();return 1})()`); await w(250);
    for (const k of JSON.parse(await ev(`JSON.stringify([...new Set(game.interno.enemies.filter(e=>!e.dead&&e.bicho&&!e.esSubjefe).map(e=>e.arch.kind))])`))) {
      if (voz[k]) continue; await oye();
      await ev(`(()=>{const g=game.interno,e=g.enemies.find(e=>!e.dead&&e.arch.kind==='${k}');e.hp=9999;g.damageEnemy(e,5);return 1})()`); await w(140); const dolor = (await oye()).find((x) => /rival_dolor/.test(x.a));
      await ev(`(()=>{const g=game.interno,e=g.enemies.find(e=>!e.dead&&e.arch.kind==='${k}');e.hp=1;g.damageEnemy(e,50);return 1})()`); await w(140); const muere = (await oye()).find((x) => /muerte|muere/.test(x.a));
      voz[k] = 1; ok(`${k}: se queja y muere`, dolor && muere, `${dolor?.a} x${dolor?.r} v${dolor?.v} · ${muere?.a} x${muere?.r} v${muere?.v}`);
    }
  }
  }
} catch (e) { console.log('ERROR', e.message); process.exitCode = 1; }
finally { ch.kill(); srv.kill(); await w(300); try { fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
