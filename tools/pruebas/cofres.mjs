// Cofres sueltos y refuerzos en las trece zonas: se llega andando a cada cofre y a cada rival, y los cofres dan su premio una sola vez.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/cofres.mjs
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
  const E = { vado_ceniza: '0,4', prados_ceniza: '0,16.5', sendero_molino: '-16.5,0', vega_cuarzo: '0,16.5', sima_cuarzo: '0,16', alto_sello: '0,16', cripta_ceniza: '16.5,0', capilla_escarcha: '0,-16.2', claustro_juicio: '-16.5,0', minas_cuarzo: '1,17', marisma_sal: '15,0', cumbres_heladas: '0,17', bosque_petrificado: '0,-17' };
  const T = {};
  for (const zona of Object.keys(E)) {
    const r = JSON.parse(await ev(`(()=>{const g=game.interno;g.loadZone('${zona}',${E[zona]});const Z=g.currentZone,b=Z.bounds,m=Z.mazmorra,P=0.4,k=(x,z)=>Math.round(x/P)+','+Math.round(z/P);
      // reja, puerta y barrera cuentan como abiertas: aqui se mira que nada nuevo tape el paso
      const duras=new Set((m?.piezas??[]).filter(p=>!'DSWABVXxbhkit^o'.includes(p.tipo)).flatMap(p=>p.celdas.map(q=>q.join())));
      const libre=(x,z,e)=>{if(x<b.minX||x>b.maxX||z<b.minZ||z>b.maxZ)return false;if(m){const c=Math.floor(x/2+11),f=Math.floor(z/2+11);if(c<0||f<0||c>21||f>21||m.plano.mapa[f][c]==='#'||m.plano.mapa[f][c]==='p'||m.plano.mapa[f][c]==='s'||duras.has(c+','+f))return false;return Z.interactables.every(i=>!i.id.startsWith('suelto')||Math.hypot(i.x-x,i.z-z)>=0.75+e);}return Z.colliders.every(c=>Math.hypot(c.x-x,c.z-z)>=c.r+e);};
      const p0=g.playerGroup.position,q=[[Math.round(p0.x/P)*P,Math.round(p0.z/P)*P]],v=new Set([k(...q[0])]);while(q.length){const [x,z]=q.pop();for(const [a,c] of [[P,0],[-P,0],[0,P],[0,-P]]){const s=k(x+a,z+c);if(!v.has(s)&&libre(x+a,z+c,.42)){v.add(s);q.push([x+a,z+c]);}}}
      const cerca=(x,z,d)=>{for(const s of v){const [a,c]=s.split(',').map(i=>i*P);if(Math.hypot(a-x,c-z)<=d)return true}return false};
      const cof=Z.interactables.filter(i=>i.id.startsWith('suelto')),rivales=g.enemies.length,niv=[...new Set(g.enemies.map(e=>e.nivel))],malos=cof.filter(i=>!cerca(i.x,i.z,1.7)).map(i=>i.id),presos=g.enemies.filter(e=>!e.arch.isBoss&&!cerca(e.x,e.z,.9)).map(e=>e.id),dentro=g.enemies.filter(e=>!e.arch.isBoss&&!libre(e.x,e.z,.2)).map(e=>e.id);
      const base=Z.enemySpawns.filter(s=>!/centinela|maren|rey/.test(s.kind)).length;
      const premios=cof.map(v=>{g.loadZone('${zona}',v.x,v.z+1.4);const i=g.currentZone.interactables.find(i=>i.id===v.id);for(let n=0;n<5&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();g.screen='playing';g.paused=false;const a={...g.progress.inventory},q=i.cofre;g.playerInvuln=99;const mon=g.progress.coins;game.sim(1/60);const lab=g.nearestInteractLabel;g.nearestInteractAction?.();const d=(g.progress.inventory[q.item]??0)-(a[q.item]??0),dm=g.progress.coins-mon;const otra=(()=>{const n=g.progress.inventory[q.item];g.nearestInteractAction?.();return g.progress.inventory[q.item]===n})();return d===q.cantidad&&dm===q.monedas&&otra&&!g.nearestInteractAction?.x?1:{lab,d,dm,q:q.cantidad,m:q.monedas,otra}});
      return JSON.stringify({cofres:cof.length,malos,premios,rivales,base,presos,dentro,niv})})()`));
    T[zona] = r;
    ve(r.cofres >= 2 && !r.malos.length && r.premios.every((x) => x === 1), `${zona}: ${r.cofres} cofres, alcanzables y con su premio`, r.premios.every((x) => x === 1) ? r.malos : r);
    ve(!r.presos.length && !r.dentro.length && (!r.base || r.rivales >= r.base * 1.7), `${zona}: ${r.base} rivales del plano -> ${r.rivales}`, [r.presos, r.dentro, r.niv]);
    await ev(`(()=>{const g=game.interno;g.closeMenu?.(false);for(let n=0;n<5&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();g.screen='playing';g.paused=false})()`);
    if (['prados_ceniza', 'cumbres_heladas', 'sima_cuarzo'].includes(zona)) { await w(700); await foto('cofres_' + zona); }
  }
  await ev(`game.interno.loadZone('prados_ceniza',0,16.5)`);
  ve(await ev(`game.interno.currentZone.interactables.filter(i=>i.id.startsWith('suelto')).every(i=>i.label==='Cofre vacío')`), 'al volver siguen abiertos');
  // cuantos mas jefes, mas rivales y de mas nivel
  const mas = JSON.parse(await ev(`(()=>{const g=game.interno,p=g.progress;game.nivel(40);g.loadZone('prados_ceniza',0,16.5);const a=g.enemies.length,na=g.enemies[0].nivel,va=g.enemies[0].arch.speed;p.bossesDefeated.centinela=p.bossesDefeated.maren=true;p.subjefesVencidos.garza=p.subjefesVencidos.mastin=true;game.nivel(50);g.loadZone('prados_ceniza',0,16.5);const r={a,na,va,b:g.enemies.length,nb:g.enemies[0].nivel,vb:g.enemies[0].arch.speed};return JSON.stringify(r)})()`));
  ve(mas.b > mas.a && mas.nb > mas.na && mas.vb > mas.va, 'tras dos custodios y dos subjefes vuelven mas, mas altos y mas rapidos', mas);
} catch (e) { roto = e.stack; } finally {
  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
  ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(roto || mal || logs.length ? 1 : 0);
}
