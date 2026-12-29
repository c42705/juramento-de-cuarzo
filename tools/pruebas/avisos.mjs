// Prueba: el aviso rojo de cada ataque (enemigos comunes y subjefes) mide lo mismo que el alcance del ataque,
// y las Minas preparadas en segundo plano tienen las mismas piezas que las Minas construidas al entrar.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/avisos.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import path from 'path';
const TIPOS = ['errante_ceniza', 'sabueso_tormenta', 'acolito_inquisidor', 'minero', 'guardian', 'lenador', 'garza_blanca', 'mastin_brasas', 'confesor_pendulo', 'viejo_ambar', 'perforador_geoda', 'juez_campana'];
const R = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '../..')), w = (ms) => new Promise((r) => setTimeout(r, ms));
const pw = 8300 + (process.pid % 190), pd = pw + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', String(pw), '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${pd}`, `--user-data-dir=${perfil}`, '--window-size=1600,987', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
try {
  let t; for (let i = 0; i < 100 && !t; i++) { await w(150); try { t = (await (await fetch(`http://127.0.0.1:${pd}/json`)).json()).find((x) => x.type === 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = {};
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
  await c('Page.enable'); const t0 = Date.now(); await c('Page.navigate', { url: `http://127.0.0.1:${pw}/.pruebas/lead.html` });
  while (!(await ev(`globalThis.game?.state?.screen==='title'`).catch(() => false))) { if (Date.now() - t0 > 60000) throw new Error('sin titulo'); await w(25); }
  const titulo = Date.now() - t0;
  let mal = 0; const ve = (ok, q, d) => { if (!ok) mal++; console.log(ok ? ' bien ' : ' FALLO', q, JSON.stringify(d)); };
  await w(500); await ev(`document.querySelector('#btn-start').click()`); await w(1000);
  await ev(`(()=>{document.querySelector('#apertura')?.remove();const g=game.interno;if(g.activeDialogueId)g.closeDialogue();g.screen='playing'})()`);
  const r = JSON.parse(await ev(`(()=>{const g=game.interno,sal={};g.loadZone('bosque_petrificado',0,-8);
    for(const k of ${JSON.stringify(TIPOS)}){for(let v=0;v<14;v++){
      for(const e of [...g.enemies]){g.scene.remove(e.group);g.enemyGroup?.remove?.(e.group)}g.enemies.length=0;
      const R0=2+v*.55;const e=g.spawnEnemy('av'+k+v,k,g.playerGroup.position.x+R0,g.playerGroup.position.z)??g.enemies.at(-1);if(!e?.bicho)break;
      for(let i=0;i<60;i++){g.progress.hp=9999;e.cooldown=0;e.specialCooldown=0;g.turnoBicho=0;game.sim(.05);if(e.ataque&&e.telegraph>0){game.sim(.02);if(!e.ataque)break;const s=e.telegraphRing,n=s.geometry.parameters?.radius??1;(sal[k]??={})[e.ataque.id]={x:+(s.scale.x*n).toFixed(2),z:+(s.scale.z*n).toFixed(2),R:e.arch.attackRange,ve:s.visible};break}}
    }}return JSON.stringify(sal)})()`));
  for (const [k, at] of Object.entries(r)) for (const [id, d] of Object.entries(at)) {
    // ningun aviso puede medir menos que el cuerpo del golpe: 0,8 del alcance en circulos y 0,4 m de medio ancho en franjas
    const franja = Math.abs(d.x - d.z) > 0.05;
    ve(d.ve && (franja ? Math.min(d.x, d.z) >= 0.4 && Math.max(d.x, d.z) >= 1 : d.x >= Math.min(1.1, d.R * 0.79)), k + ' ' + id, d);
  }
  ve(Object.keys(r).length === TIPOS.length, 'tipos medidos', Object.keys(r));
  const b = r.confesor_pendulo?.barrido; if (b) ve(Math.abs(b.x - 6) < 0.05, 'barrido del Confesor mide 6 m', b.x);
  const cuenta = `(()=>{let t=0,m=0;const fuera=new Set(game.interno.enemies.map(e=>e.group));const anda=(o)=>{if(fuera.has(o))return;ve(o);for(const h of o.children)anda(h)};const ve=(o=>{if(o.isMesh&&o.geometry?.attributes?.position){m++;t+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)}});anda(game.interno.currentZone.group??game.interno.scene);return JSON.stringify({m,t})})()`;
  const minas = async (espera) => { await c('Page.reload'); await w(1500); while (!(await ev(`globalThis.game?.state?.screen==='title'`).catch(() => false))) await w(50);
    await ev(`document.querySelector('#btn-start').click()`); await w(500); await ev(`(()=>{document.querySelector('#apertura')?.remove();const g=game.interno;if(g.activeDialogueId)g.closeDialogue();g.screen='playing'})()`);
    if (espera) for (const z of ['vega_cuarzo', 'sima_cuarzo']) { await ev(`game.interno.loadZone('${z}',0,4)`); await w(espera); } await ev(`game.interno.loadZone('minas_cuarzo',0,10)`); await w(300); return JSON.parse(await ev(cuenta)); };
  const directo = await minas(0), preparado = await minas(12000);
  ve(directo.m === preparado.m && directo.t === preparado.t, 'Minas iguales al entrar directo y tras prepararse', { directo, preparado });
  console.log('fallos', mal); if (mal) process.exitCode = 1;
} catch (e) { console.log('ERROR', e.message); process.exitCode = 1; } finally { ch.kill(); srv.kill(); await w(300); limpiarPerfil(); process.exit(); }
