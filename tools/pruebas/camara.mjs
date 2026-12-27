// Con un jefe en la sala, Sela no se sale de la pantalla: se la coloca por toda la sala, en las tres fases, y se mide donde cae.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/camara.mjs   (fotos en .pruebas/camara_*.jpg)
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
  await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}` });
  for (let i = 0; i < 80; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 40 && await ev('game.state.screen') == 'title'; i++) await w(200);
  await w(600);
  for (const [z, k] of [['alto_sello', 'rey_ciego'], ['balsa_hundida', null], ['sima_cuarzo', 'maren']]) {
    await ev(`(()=>{const g=game.interno;if(g.screen==='dialogue')g.closeDialogue(true);g.progress.level=30;game.teleport('${z}');return 1})()`); await w(500);
    const r = JSON.parse(await ev(`JSON.stringify((()=>{const g=game.interno;if(g.screen==='dialogue')g.closeDialogue(true);g.screen='playing';
      const V=g.playerGroup.position.constructor,b=g.enemies.find(e=>${k ? `e.arch.kind==='${k}'` : 'e.esSubjefe'});if(!b)return {no:g.enemies.map(e=>e.arch.kind)};
      const lim=g.currentZone.bounds,o=g.playerGroup.position,mal=[],T0=b.talla;let n=0,mx=0,my=0,peor='';const upd=g.updateEnemies;g.updateEnemies=()=>{};b.awakenedVoiced=true;b.pasiva=false;
      for(const talla of [1,1.35,1.7]){b.talla=T0*talla;for(const [bx,bz] of [[0,0],[-6,-4],[6,5]])for(let x=lim.minX+1;x<lim.maxX;x+=3)for(let z=lim.minZ+1;z<lim.maxZ;z+=3){
        const cx=(lim.minX+lim.maxX)/2,cz=(lim.minZ+lim.maxZ)/2;b.x=cx+bx;b.z=cz+bz;
        for(let i=0;i<50;i++){o.x=x;o.z=z;g.invulnTimer=9;g.screen='playing';g.stepSimulation(1/15)}
        g.camera.updateMatrixWorld();const pies=new V(o.x,0,o.z).project(g.camera),cab=new V(o.x,1.7,o.z).project(g.camera),ax=Math.max(Math.abs(pies.x),Math.abs(cab.x)),ay=Math.max(-pies.y,cab.y);n++;
        if(ax>mx)mx=ax;if(ay>my){my=ay;peor=[talla,bx,bz,x,z].join()}if(ax>.86||pies.y<-.8||cab.y>.8)mal.push(1);}}
      b.talla=T0;g.updateEnemies=upd;return {n,fuera:mal.length,maxX:+mx.toFixed(2),maxY:+my.toFixed(2),peor}})())`));
    ok(`${z}: Sela siempre dentro (borde = 1)`, r.fuera === 0, JSON.stringify(r));
  }
  await ev(`(()=>{const g=game.interno;game.teleport('alto_sello');return 1})()`); await w(600);
  for (const [n, dx, dz] of [['lejos', -11, 9], ['medio', 6, 7], ['cerca', -3, 2], ['jefe_abajo', 2, -8]]) {
    await ev(`(()=>{const g=game.interno;if(g.screen==='dialogue')g.closeDialogue(true);g.screen='playing';window.B_=g.enemies.find(e=>e.arch.kind==='rey_ciego');g.updateEnemies=()=>{};B_.awakenedVoiced=true;const o=g.playerGroup.position;o.x=B_.x+${dx};o.z=B_.z+${dz};g.invulnTimer=99;return 1})()`); await w(1600);
    const r = await c('Page.captureScreenshot', { format: 'jpeg', quality: 84 }); fs.writeFileSync(`${O}/camara_${n}.jpg`, Buffer.from(r.result.data, 'base64'));
  }
  console.log('errores del juego:', JSON.stringify(logs)); console.log('RESULTADO camara:', fallos, 'fallos');
} catch (e) { console.log('ERROR', e.message); process.exitCode = 1; }
finally { ch.kill(); srv.kill(); await w(300); try { fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
