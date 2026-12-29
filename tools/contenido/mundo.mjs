// Apunta que hay en cada zona (rivales, puertas, personajes) y donde cabe alguien de pie. Lo usan npm run contenido y el vocabulario.
// Repetir si cambia el decorado de una zona:  PAGINA=.pruebas/lead.html node --experimental-websocket tools/contenido/mundo.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from '../pruebas/perfil.mjs';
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

  const M = {};
  for (const zona of ['vado_ceniza','prados_ceniza','sendero_molino','vega_cuarzo','sima_cuarzo','alto_sello','cripta_ceniza','capilla_escarcha','claustro_juicio','minas_cuarzo','marisma_sal','cumbres_heladas','bosque_petrificado','balsa_hundida','camara_horno','abside_coro','altar_helado','raiz_padre','veta_madre','campanario_viento']) {
    const E = { marisma_sal: '15,0', minas_cuarzo: '1,17', bosque_petrificado: '0,-17', cripta_ceniza: '16.5,0', capilla_escarcha: '0,-16.2', claustro_juicio: '-16.5,0', sendero_molino: '-16.5,0', vado_ceniza: '0,4', altar_helado: '0,17' };
    M[zona] = JSON.parse(await ev(`(()=>{const g=game.interno;g.loadZone('${zona}',${E[zona] ?? '0,16.5'});for(let n=0;n<5&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();
      const Z=g.currentZone,b=Z.bounds,m=Z.mazmorra,p0=g.playerGroup.position,F=v=>+v.toFixed(1),L=22,libres=[];
      if(m){const sol=(c,r)=>c<0||r<0||c>=L||r>=L||m.solido[r*L+c]||m.plano.mapa[r][c]==='#';for(let r=1;r<L-1;r++)for(let c=1;c<L-1;c++){if(m.plano.mapa[r][c]!=='.'||sol(c,r)||m.piezas.some(p=>p.celdas.some(k=>k[0]===c&&k[1]===r)))continue;const A=[[0,-1],[1,0],[0,1],[-1,0]].filter(([a,q])=>!sol(c+a,r+q)).length;if(A>=2)libres.push([(c-10.5)*2,(r-10.5)*2]);}}
      else{const P=0.5,k=(x,z)=>Math.round(x/P)+','+Math.round(z/P),li=(x,z,e)=>x>b.minX+1&&x<b.maxX-1&&z>b.minZ+1&&z<b.maxZ-1&&Z.colliders.every(c=>Math.hypot(c.x-x,c.z-z)>=c.r+e),q=[[Math.round(p0.x/P)*P,Math.round(p0.z/P)*P]],v=new Set([k(...q[0])]);
        while(q.length){const [x,z]=q.pop();for(const [a,c] of [[P,0],[-P,0],[0,P],[0,-P]]){const s=k(x+a,z+c);if(!v.has(s)&&li(x+a,z+c,.5)){v.add(s);q.push([x+a,z+c]);}}}
        for(const s of v){const [x,z]=s.split(',').map(i=>i*P);if(x%1||z%1||!li(x,z,.9))continue;libres.push([x,z]);}}
      const rivales={};for(const e of Z.enemySpawns)rivales[e.kind]=(rivales[e.kind]??0)+1; if(!Z.enemySpawns.length)for(const e of g.enemies)rivales[e.arch.kind]=(rivales[e.arch.kind]??0)+1;
      return JSON.stringify({entra:[F(p0.x),F(p0.z)],rivales,puertas:Z.portals.map(p=>[p.targetZone,F(p.x),F(p.z)]),cosas:Z.interactables.filter(i=>!i.ficha).map(i=>[i.id,F(i.x),F(i.z)]),guardia:Z.enemySpawns.map(e=>[F(e.x),F(e.z)]),piezas:m?m.piezas.map(p=>[p.id??p.clave??p.tipo??'',F(p.x),F(p.z)]):[],libres:libres.sort((a,c)=>a[1]-c[1]||a[0]-c[0]).map(c=>[F(c[0]),F(c[1])])})})()`));
    ve(M[zona].libres.length > 5, zona, `${M[zona].libres.length} sitios · ${JSON.stringify(M[zona].rivales)}`); await w(120);
  }
  fs.writeFileSync(R + '/tools/contenido/mundo.json', '{\n' + Object.entries(M).map(([k, z]) => `"${k}": ${JSON.stringify(z)}`).join(',\n') + '\n}\n');
} catch (e) { roto = e.stack; } finally {
  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
  ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(roto || mal || logs.length ? 1 : 0);
}
