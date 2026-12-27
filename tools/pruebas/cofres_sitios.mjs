// Propone sitios para los cofres sueltos: suelo al que se llega andando, lejos de caminos, puertas, letreros y rivales.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/cofres_sitios.mjs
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
  const E = { vado_ceniza: '0,4', prados_ceniza: '0,16.5', sendero_molino: '-16.5,0', vega_cuarzo: '0,16.5', sima_cuarzo: '0,16', alto_sello: '0,16', cripta_ceniza: '16.5,0', capilla_escarcha: '0,-16.2', claustro_juicio: '-16.5,0', minas_cuarzo: '1,17', marisma_sal: '15,0', cumbres_heladas: '0,17', bosque_petrificado: '0,-17' };
  for (const [zona, n] of Object.entries(N)) {
    const r = await ev(`(()=>{const g=game.interno;g.loadZone('${zona}',${E[zona]});const Z=g.currentZone,b=Z.bounds,m=Z.mazmorra,cand=[],p0=g.playerGroup.position;
      const cosas=[...Z.interactables.map(i=>[i.x,i.z,3.5]),...Z.portals.map(i=>[i.x,i.z,5]),...Z.enemySpawns.map(i=>[i.x,i.z,1.8]),...(Z.npcSpawns??Z.npcs??[]).map(i=>[i.x,i.z,3]),...(m?.piezas??[]).map(i=>[i.x,i.z,2.1]),[p0.x,p0.z,5]];
      const lejos=(x,z)=>cosas.every(([a,c,d])=>Math.hypot(a-x,c-z)>=d);
      if(m){const L=22,sol=(c,r)=>c<0||r<0||c>=L||r>=L||m.solido[r*L+c]||m.plano.mapa[r][c]==='#';
        for(let r=1;r<L-1;r++)for(let c=1;c<L-1;c++){if(m.plano.mapa[r][c]!=='.'||sol(c,r))continue;const x=(c-10.5)*2,z=(r-10.5)*2;if(!lejos(x,z))continue;
          const A=[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]].map(([a,q])=>!sol(c+a,r+q)&&!m.piezas.some(p=>p.celdas.some(k=>k[0]===c+a&&k[1]===r+q)));
          let tramos=0;for(let i=0;i<8;i++)if(A[i]&&!A[(i+7)%8])tramos++; if(tramos!==1||A.filter(Boolean).length>5)continue; // rincon que no corta el paso
          if(sol(c,r+1))continue; cand.push([x,z,Math.hypot(x-p0.x,z-p0.z)]);}
      } else {const P=0.5,k=(x,z)=>Math.round(x/P)+','+Math.round(z/P),libre=(x,z,e)=>x>b.minX+1&&x<b.maxX-1&&z>b.minZ+1&&z<b.maxZ-1&&Z.colliders.every(c=>Math.hypot(c.x-x,c.z-z)>=c.r+e);
        const q=[[Math.round(p0.x/P)*P,Math.round(p0.z/P)*P]],v=new Set([k(...q[0])]);while(q.length){const [x,z]=q.pop();for(const [a,c] of [[P,0],[-P,0],[0,P],[0,-P]]){const s=k(x+a,z+c);if(!v.has(s)&&libre(x+a,z+c,.5)){v.add(s);q.push([x+a,z+c]);}}}
        for(const s of v){const [x,z]=s.split(',').map(i=>i*P);if(!lejos(x,z)||!libre(x,z,1.9)||Math.min(Math.abs(x),Math.abs(z))<4)continue;if(Z.colliders.some(c=>c.r>.5&&c.z>z&&c.z-z<4&&Math.abs(c.x-x)<1.6))continue;cand.push([x,z,Math.min(Math.abs(x),Math.abs(z))+Math.hypot(x-p0.x,z-p0.z)*.35]);}}
      const sale=[];cand.sort((a,c)=>c[2]-a[2]);for(const c of cand){if(sale.length>=${n})break;if(sale.every(s=>Math.hypot(s[0]-c[0],s[1]-c[1])>8))sale.push(c);}
      return JSON.stringify({n:cand.length,sale:sale.map(c=>[+c[0].toFixed(1),+c[1].toFixed(1)])})})()`);
    console.log(zona, r);
    await w(250);
  }
} catch (e) { roto = e.stack; } finally {
  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
  ch.kill(); srv.kill(); await w(400); fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); process.exit(roto || mal || logs.length ? 1 : 0);
}
