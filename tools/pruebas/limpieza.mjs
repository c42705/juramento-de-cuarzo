// Comprueba los arreglos de limpieza:
// 1. Al cambiar de zona a mitad de un especial se limpian HojasEspeciales, LegendVfx e ImpactVfx sin destruir pools reutilizables.
// 2. Al cambiar de zona antes de que terminen de cargar las imagenes de fachada/puerta no hay errores ni escrituras en materiales liberados.
// 3. Montar y desmontar el muneco de practica tres veces no crece geometrias ni texturas.
// 4. Pasar por salas de Boss Rush (incluyendo reintento de Centinela, que quita enemigos comunes) no crece geometrias ni texturas.
// Uso: PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/limpieza.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import path from 'path';

const R = path.resolve(import.meta.dirname, '../..');
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGINA = process.env.PAGINA ?? '.pruebas/lead.html';
const PW = 8800 + (process.pid % 180);
const PD = PW + 300;
const perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', String(PW), '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', [
  '--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`,
  '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl',
  '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank',
], { stdio: 'ignore' });
registrarNavegador(ch);

let id = 0;
let fallos = 0;
let ws;
const pend = {};
const logs = [];
const ok = (titulo, bien, detalle = '') => {
  if (!bien) fallos++;
  console.log(`[${bien ? ' ok ' : 'FALLO'}] ${titulo}${detalle ? ' -> ' + detalle : ''}`);
};

try {
  let t;
  for (let i = 0; i < 100 && !t; i++) {
    await w(150);
    try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type === 'page'); } catch {}
  }
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });

  // Retiene las peticiones de fachada y puerta_emblema para comprobar el cambio de zona antes de su carga
  const retenidas = [];
  let retener = true;
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { pend[d.id]?.(d); return; }
    if (d.method === 'Fetch.requestPaused') {
      const { requestId, request } = d.params;
      if (retener && /assets\/world\/(fachada_|puerta_emblema_)/.test(request.url)) {
        retenidas.push({ requestId, url: request.url });
      } else {
        void c('Fetch.continueRequest', { requestId });
      }
      return;
    }
    if (d.method === 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300));
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 250));
    else if (d.method === 'Network.responseReceived' && d.params.response.status >= 400 && !/favicon/.test(d.params.response.url)) logs.push(d.params.response.status + ' ' + d.params.response.url);
  };

  const ev = async (e) => {
    const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + (r.result.exceptionDetails.exception?.description?.slice(0, 300) ?? 'error'));
    return r.result?.result?.value;
  };
  const J = async (e) => JSON.parse(await ev(`JSON.stringify(${e})`));
  const tecla = async (code, k, vk, ms = 40) => {
    await c('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k, windowsVirtualKeyCode: vk });
    await w(ms);
    await c('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k, windowsVirtualKeyCode: vk });
    await w(100);
  };
  const gc = async () => { await c('HeapProfiler.collectGarbage'); await w(120); };
  const mem = async () => { await gc(); return J(`(()=>{const m=game.interno.renderer.info.memory;return {geo:m.geometries,tex:m.textures};})()`); };

  await c('Runtime.enable');
  await c('Page.enable');
  await c('Network.enable');
  await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('HeapProfiler.enable');
  await c('Fetch.enable', { patterns: [{ urlPattern: '*fachada_*' }, { urlPattern: '*puerta_emblema_*' }] });
  await c('Page.addScriptToEvaluateOnNewDocument', {
    source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}`,
  });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${PAGINA}?tutorial` });

  for (let i = 0; i < 160; i++) {
    await w(200);
    if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break;
  }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 100 && (await ev('game.state.screen')) === 'title'; i++) await w(200);
  for (let i = 0; i < 120 && !(await ev('game.interno.todoPrecalentado')); i++) await w(250);
  ok('precalentado terminado', await ev('game.interno.todoPrecalentado'));
  await ev(`(()=>{const g=game.interno;if(g.screen!=='playing'){g.closeDialogue?.();g.screen='playing';g.updateTouchControls?.();}for(let n=0;n<5&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();})()`);

  // 1. Cambio de zona antes de cargar la fachada y la puerta
  await ev(`(()=>{const g=game.interno;g.loadZone('vega_cuarzo',0,-16.8);window.__fachadaMat=g.currentZone.group.getObjectByName('fachada_tramos')?.material??null;window.__puertaEstado=g.currentZone.group.getObjectByName('puerta_emblema')?.userData?.emblema??null;})()`);
  await w(150);
  const retenidasN = retenidas.length;
  await ev(`game.interno.loadZone('prados_ceniza',0,14)`);
  await w(100);
  retener = false;
  for (const r of retenidas) await c('Fetch.continueRequest', { requestId: r.requestId });
  await c('Fetch.disable');
  await w(400);
  await ev(`game.sim(0.2)`);
  const postFach = await J(`({fachadaTieneMap:!!window.__fachadaMat?.map,puertaListo:!!window.__puertaEstado?.listo,zona:game.interno.currentZone?.id})`);
  ok('cambio de zona antes de cargar fachada/puerta no aplica texturas en zona liberada ni da errores',
    retenidasN > 0 && !postFach.fachadaTieneMap && !postFach.puertaListo && postFach.zona === 'prados_ceniza' && logs.length === 0,
    JSON.stringify({ retenidas: retenidasN, ...postFach, logs }));

  // 2. Cambio de zona a mitad de un especial: limpia HojasEspeciales, LegendVfx e ImpactVfx sin destruir lo reutilizable
  const estadoVfx = `(()=>{const g=game.interno,m=g.magia,h=m.hojas,iv=g.impactVfx;
    let motasVivas=0;for(let i=0;i<m.motas.length;i++)if(m.motas[i].vida>0||m.dato[i*4+1]<1)motasVivas++;
    let piezasVis=0;for(const p of m.piezas)if(p.m.visible||p.vida>0)piezasVis++;
    let picosVivos=0;for(const p of m.picos)if(p.vida>0)picosVivos++;
    let glowVis=0;for(const f of iv.glow)if(f.mesh.visible||f.life>0)glowVis++;
    let dustVis=0;for(const f of iv.dusts)if(f.mesh.visible||f.life>0)dustVis++;
    let shardsVivos=0;for(const s of iv.shards)if(s.life>0)shardsVivos++;
    return {
      hojas:h.activas('marea')+h.activas('corriente')+h.activas('derrumbe'),
      hojasVis:h.sistemas.marea.normal.visible||h.sistemas.corriente.normal.visible||h.sistemas.derrumbe.normal.visible||h.sal.mesh.visible||h.luzMesh.visible,
      motasVivas,piezasVis,picosVivos,glowVis,dustVis,shardsVivos,
      reutilizable:m.group.parent===g.scene&&iv.group.parent===g.scene&&!!h.sistemas.marea.normal.geometry&&!!iv.shardMesh.geometry,
    };})()`;
  await ev(`(()=>{const g=game.interno,p=g.playerGroup.position;
    g.magia.hojas.lanzarMarea(p.x,p.z,1,0,8,5,0.8,0x72e0ee,0xffffff,0x3ca0cc);
    g.magia.hojas.lanzarCorriente(p.x,p.z,1,0,0x72e0ee,0,5);
    g.magia.hojas.lanzarDerrumbe(p.x,p.z,1,0,7,0xff9944);
    g.magia.columna(p.x,p.z,2.5,0,true);
    g.magia.pico(p.x+1,p.z,1.5,0.5,'escarcha',0,1.2);
    g.magia.soltar('fuego',p.x,1,p.z,12);
    g.impactVfx.impact(p.x,1,p.z,1,0,0xffcc66,1);
    game.sim(0.08);
  })()`);
  const vAntes = await J(estadoVfx);
  ok('antes de cambiar de zona hay efectos activos en los tres sistemas',
    vAntes.hojas > 0 && vAntes.hojasVis && vAntes.motasVivas > 0 && vAntes.piezasVis > 0 && vAntes.picosVivos > 0 && (vAntes.glowVis > 0 || vAntes.dustVis > 0) && vAntes.shardsVivos > 0,
    JSON.stringify(vAntes));
  await ev(`game.interno.loadZone('vado_ceniza',0,5.5)`);
  const vDespues = await J(estadoVfx);
  await ev(`game.sim(0.05)`);
  const vTrasSim = await J(estadoVfx);
  ok('tras loadZone se limpian HojasEspeciales, LegendVfx e ImpactVfx sin destruir lo reutilizable',
    vDespues.hojas === 0 && !vDespues.hojasVis && vDespues.motasVivas === 0 && vDespues.piezasVis === 0 && vDespues.picosVivos === 0 && vDespues.glowVis === 0 && vDespues.dustVis === 0 && vDespues.shardsVivos === 0 && vDespues.reutilizable
    && vTrasSim.hojas === 0 && !vTrasSim.hojasVis && vTrasSim.motasVivas === 0 && vTrasSim.piezasVis === 0 && vTrasSim.picosVivos === 0 && vTrasSim.glowVis === 0 && vTrasSim.dustVis === 0 && vTrasSim.shardsVivos === 0,
    JSON.stringify({ vDespues, vTrasSim }));

  // 3. Montar y desmontar el muneco de practica tres veces sin crecimiento de geometrias/texturas
  await ev(`(()=>{const g=game.interno,p=g.progress;
    for(let n=0;n<5&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();
    g.screen='playing';p.hp=p.maxHp;p.tutorialArmas=false;p.unlockedWeapons=['weapon.cracked_sword','weapon.frost_fang'];
    g.loadZone('prados_ceniza',0,16.5);
    g.enemies.forEach(e=>{e.dead=true;e.group.visible=false;});
  })()`);
  const memMuneco = [];
  const geoIds = async () => J(`(()=>{const s=[];game.interno.scene.traverse(o=>{if(o.geometry)s.push(o.geometry.uuid+'#'+(o.name||o.type)+'#'+(o.parent?.name||o.parent?.type));});return s;})()`);
  await ev(`game.sim(1)`);
  const gBase = await mem();
  const ids0 = new Set(await geoIds());
  for (let i = 0; i < 3; i++) {
    await ev(`(()=>{const g=game.interno;g.progress.tutorialArmas=false;g.screen='playing';g.calmaTutorial=9;})()`);
    let abrio = false;
    for (let k = 0; k < 40; k++) {
      await w(100);
      if (await ev(`!!document.querySelector('#tutorial')`)) { abrio = true; break; }
    }
    if (!abrio) throw new Error(`no abrio el tutorial en intento ${i + 1}`);
    await w(950);
    await tecla('Enter', 'Enter', 13);
    let montado = false;
    for (let k = 0; k < 30; k++) {
      await w(80);
      if (await ev(`!!game.interno.practica`)) { montado = true; break; }
    }
    if (!montado) throw new Error(`no monto el muneco en intento ${i + 1}`);
    await ev(`(()=>{const g=game.interno;if(g.practica){g.practica.paso=4;g.practica.fin=2;game.sim(0.05);}})()`);
    const desmontado = await ev(`game.interno.practica===null&&!document.querySelector('#practica')`);
    if (!desmontado) throw new Error(`no desmonto el muneco en intento ${i + 1}`);
    await ev(`game.sim(1)`);
    memMuneco.push(await mem());
  }
  const ids3 = await geoIds();
  const extras = ids3.filter((x) => !ids0.has(x));
  ok('muneco montado y desmontado 3 veces sin crecer geometrias ni texturas',
    memMuneco[0].geo <= gBase.geo && memMuneco[1].geo <= gBase.geo && memMuneco[2].geo <= gBase.geo
    && memMuneco[0].tex <= gBase.tex && memMuneco[1].tex <= gBase.tex && memMuneco[2].tex <= gBase.tex,
    JSON.stringify({ gBase, memMuneco, extras }));

  // 4. Dos salas de Boss Rush (y reintento de Centinela, que quita enemigos comunes) sin crecimiento de geometrias/texturas
  await ev(`(()=>{const g=game.interno,p=g.progress;
    for(let n=0;n<5&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();
    game.nivel(72);p.endingReached='ending_ash';p.bossesDefeated={centinela:true,maren:true,rey_ciego:true};
    for(const k in p.subjefesVencidos)p.subjefesVencidos[k]=true;
    g.loadZone('vado_ceniza',0,5.5);g.screen='title';g.hud.showTitle(true);g.hud.rushAbierto=true;g.hud.setReady(true);
    g.hud.btnRush.click();
  })()`);
  for (let k = 0; k < 60 && !(await ev(`!!game.interno.rush&&game.interno.rush.i===0`)); k++) await w(100);
  const pasarSala = async (idx, kind) => {
    await ev(`(()=>{const g=game.interno,e=g.enemies.find(e=>!e.dead&&e.arch.kind==='${kind}');e.invulnerable=false;e.phase=3;e.phaseTransitionState='none';e.hp=1;g.damageEnemy(e,9999,'crystal');})()`);
    for (let k = 0; k < 30 && (await ev(`game.interno.rush.i`)) === idx; k++) {
      await ev(`game.sim(0.4)`);
      await w(40);
    }
  };
  await pasarSala(0, 'garza_blanca');
  await pasarSala(1, 'mastin_brasas');
  const rushSala2 = await ev(`game.interno.rush.i`);
  // Ahora pasamos a Centinela (sala 3, vega_cuarzo), donde entra() quita enemigos comunes
  await pasarSala(2, 'confesor_pendulo');
  const mCent1 = await mem();
  await ev(`(()=>{const g=game.interno;g.rush.i=3;g.rush.tiempos.length=3;g.progress.hp=1;g.invulnTimer=0;const e=g.enemies.find(e=>!e.dead);g.damagePlayer(9999,undefined,e.x,e.z,e,true);})()`);
  for (let k = 0; k < 40 && !(await ev(`game.interno.hud.endingModal.classList.contains('visible')`)); k++) { await ev(`game.sim(0.2)`); await w(40); }
  await ev(`game.interno.hud.confirmEndingAction()`);
  await w(200);
  const mCent2 = await mem();
  await ev(`(()=>{const g=game.interno;g.rush.i=3;g.rush.tiempos.length=3;g.progress.hp=1;g.invulnTimer=0;const e=g.enemies.find(e=>!e.dead);g.damagePlayer(9999,undefined,e.x,e.z,e,true);})()`);
  for (let k = 0; k < 40 && !(await ev(`game.interno.hud.endingModal.classList.contains('visible')`)); k++) { await ev(`game.sim(0.2)`); await w(40); }
  await ev(`game.interno.hud.confirmEndingAction()`);
  await w(200);
  const mCent3 = await mem();
  await ev(`game.interno.hud.cb.onSaleRush()`);
  ok('bossRush pasa dos salas y repite Centinela sin crecer geometrias ni texturas',
    rushSala2 === 2 && mCent3.geo <= mCent1.geo && mCent3.tex <= mCent1.tex,
    JSON.stringify({ rushSala2, mCent1, mCent2, mCent3 }));

  ok('sin errores en consola ni fallos de red', logs.length === 0, JSON.stringify(logs));
  console.log(`RESULTADO limpieza: ${fallos} fallos`);
  if (fallos) process.exitCode = 1;
} catch (e) {
  console.log('ERROR', e.stack || e.message);
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch {}
  try { ch.kill('SIGKILL'); } catch {}
  try { srv.kill('SIGKILL'); } catch {}
  await w(150);
  limpiarPerfil();
}
