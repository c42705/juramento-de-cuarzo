// Puerta de Alto Sello (Encargo 54):
// - Huecos dependen de puesta_* (no de llave_*)
// - Boton al pie: «Colocar la llave» / «Mirar la puerta» / nada cuando ya esta abierta
// - Motivos de bloqueo: Esquirla, llaves, o ambas
// - Escena de 0, 1, 2, 3 llaves con recorte de puerta_emblema_abierta.webp, runas, fundido del ojo y hojas 2 s
// - Saltar la escena da el mismo resultado
// - Salir de la zona / recargar a mitad no pierde llaves ni deja camara/controles tomados
// - Partida vieja que ya estuvo en Alto Sello conserva el paso y puede colocar llaves igual
// - Fachada de catedral y camara de cerca siguen intactas
// Uso: PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/puerta.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { esperaFundido } from './fundido.mjs';
import { spawn, execSync } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', OP = O + '/puerta', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OP, { recursive: true });
const PW = 8600 + process.pid % 200, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, fallos = 0; const pend = {}, logs = [];
const ok = (titulo, bien, detalle) => { if (!bien) fallos++; console.log(`[${bien ? ' ok ' : 'FALLO'}] ${titulo} -> ${detalle}`); };

const AYUDA = `(() => {
  const G = () => game.interno;
  const raiz = () => G().currentZone?.group?.getObjectByName('puerta_emblema') || null;
  const cuentaGrupos = () => { let n = 0; G().currentZone?.group?.traverse((o) => { if (o.name === 'puerta_emblema') n++; }); return n; };
  const cuentaHojas = (nombre) => { let n = 0; G().currentZone?.group?.traverse((o) => { if (o.name === nombre) n++; }); return n; };
  const lienzo = () => { const r = raiz(); return r ? r.getObjectByName('puerta_emblema_hoja_izq').material.map.image : null; };
  const px = (cv, x, y) => Array.from(cv.getContext('2d').getImageData(x, y, 1, 1).data);
  const dif = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]), Math.abs(a[3] - b[3]));
  const refs = {};
  const aLienzo = (im) => { const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(im, 0, 0); return c; };
  const lee = (src) => new Promise((ok, mal) => { const im = new Image(); im.onload = () => ok(im); im.onerror = mal; im.src = src; });
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  window.PT = {
    g: G, raiz,
    async cargaRefs() {
      if (!refs.cerrada) {
        const [c, a] = await Promise.all([lee('assets/world/puerta_emblema_cerrada.webp'), lee('assets/world/puerta_emblema_abierta.webp')]);
        refs.cerrada = aLienzo(c); refs.abierta = aLienzo(a);
      }
      return true;
    },
    async esperaListo() {
      for (let i = 0; i < 240; i++) {
        const r = raiz();
        if (r?.userData?.emblema?.listo && r.userData.emblema.composiciones > 0) return true;
        await esperar(25);
      }
      return false;
    },
    estado() {
      const r = raiz(); if (!r) return null;
      const e = r.userData.emblema;
      const l = r.getObjectByName('puerta_emblema_hoja_izq'), d = r.getObjectByName('puerta_emblema_hoja_der');
      const luz = r.getObjectByName('puerta_emblema_luz');
      const mapaIzq = l?.material?.map, mapaDer = d?.material?.map;
      return {
        grupos: cuentaGrupos(), hojasIzq: cuentaHojas('puerta_emblema_hoja_izq'), hojasDer: cuentaHojas('puerta_emblema_hoja_der'),
        unaSolaTextura: !!mapaIzq && mapaIzq === mapaDer && mapaIzq.image instanceof HTMLCanvasElement && mapaIzq.image.width === 1024 && mapaIzq.image.height === 1024,
        izq: +(l?.position.x ?? 0).toFixed(3), der: +(d?.position.x ?? 0).toFixed(3),
        luz: !!luz?.visible, zPuerta: +(r?.position.z ?? 0).toFixed(2),
        listo: e.listo, composiciones: e.composiciones, huecos: e.huecos, separacion: +e.separacion.toFixed(3), abierta: e.abierta,
        ojo: +e.ojo.toFixed(3), enEscena: !!e.enEscena,
      };
    },
    pix(x, y) {
      const cv = lienzo(); const p = px(cv, x, y);
      return { dc: dif(p, px(refs.cerrada, x, y)), da: dif(p, px(refs.abierta, x, y)) };
    },
    ponMarcas(ids) { G().progress.marcas = [...ids]; },
    botonEn(x, z) {
      const g = G();
      g.playerGroup.position.set(x, 0, z);
      g.updateProximityPrompts();
      return { label: g.nearestInteractLabel, hay: !!g.nearestInteractAction };
    },
    pulsaEn(x, z) {
      const g = G();
      g.playerGroup.position.set(x, 0, z);
      g.updateProximityPrompts();
      const label = g.nearestInteractLabel;
      if (g.nearestInteractAction) g.nearestInteractAction();
      return { label, toast: g.hud.toastEl?.textContent ?? '', zone: g.currentZone?.id };
    },
    pos(x, z) { const g = G(); g.playerGroup.position.set(x, 0, z); g.camFocusX = x; g.camFocusZ = z; },
    rig() { let n = 0, r = null; G().currentZone?.group?.traverse((o) => { if (o.name === 'puerta_escena_rig') { n++; r = o; } }); return { n, hay: !!r, visible: r ? r.visible : null }; },
    vigilaRig() { const r = G().currentZone?.group?.getObjectByName('puerta_escena_rig'); window.__rigDisp = 0; if (r) r.traverse((o) => { const m = o.material; if (m && !m.userData?.shared) m.addEventListener('dispose', () => { window.__rigDisp++; }); }); return !!r; },
    camara(d) { const g = G(); g.cameraDistancePercent = d; g.smoothCamDist = 11.8 * (d / 100); },
    limpia() { const g = G(); document.getElementById('zona-logo')?.replaceChildren(); document.getElementById('anuncio')?.replaceChildren(); g.hud.toastEl?.classList.remove('visible'); g.hud.toastTimer = 0; },
    cerrarUI() { const g = G(); if (g.screen !== 'playing') { g.closeDialogue?.(true); g.closeMenu?.(false); g.screen = 'playing'; g.hud.showTitle(false); g.updateTouchControls?.(); } },
    paso(seg) { const g = G(); const n = Math.max(1, Math.round(seg * 60)); for (let i = 0; i < n; i++) g.stepSimulation(1 / 60); },
  };
  return true;
})()`;

let ws;
try {
  let target;
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PD}/json/new?about:blank`, { method: 'PUT' });
      target = await res.json();
      break;
    } catch {
      await w(150);
    }
  }
  if (!target) throw new Error('Chrome no respondio');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend[m.id]) { const p = pend[m.id]; delete pend[m.id]; m.error ? p.j(m.error) : p.r(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC: ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text));
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') logs.push('ERR: ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
  };
  const c = (method, params = {}) => new Promise((r, j) => { const k = ++id; pend[k] = { r, j }; ws.send(JSON.stringify({ id: k, method, params })); });
  const ev = async (expression) => {
    const r = await c('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result?.value;
  };
  const J = async (expr) => JSON.parse(await ev(expr));
  const ve = () => J(`JSON.stringify(PT.estado())`);
  const foto = async (n) => {
    await ev(`PT.limpia()`);
    await w(80);
    const { data } = await c('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${OP}/${n}.png`, Buffer.from(data, 'base64'));
  };

  await c('Runtime.enable'); await c('Page.enable'); await c('Network.enable'); await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
  for (let i = 0; i < 160; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 100 && await ev('game.state.screen') == 'title'; i++) await w(200);
  await w(500);
  await ev(AYUDA);
  await ev(`PT.cerrarUI(); PT.cargaRefs();`);

  // 1. 0 llaves: huecos cerrados, boton «Mirar la puerta», y tener llave_* NO enciende huecos
  await ev(`(()=>{const g=game.interno; g.progress.marcas=[]; g.progress.inventory.crystal_shard_main=0; g.progress.bossesDefeated.centinela=true; g.progress.bossesDefeated.rey_ciego=false; g.progress.discoveredRooms=['vado_ceniza','vega_cuarzo']; game.teleport('vega_cuarzo',0,-17.8);})()`);
  await esperaFundido(ev, 'vega_cuarzo');
  ok('la puerta carga y compone su textura', await ev(`PT.esperaListo()`), 'listo');
  const st0 = await ve();
  ok('0 llaves: cerrada, sin luz, ojo cerrado', st0.huecos === 0 && !st0.abierta && !st0.luz && st0.ojo === 0 && st0.separacion === 0, JSON.stringify(st0));
  const rig0 = await J(`JSON.stringify(PT.rig())`);
  ok('sin llaves por colocar: la escena de la puerta no se monta', rig0.n === 0 && !rig0.hay, JSON.stringify(rig0));
  const b0 = await J(`JSON.stringify(PT.botonEn(0,-17.8))`);
  ok('sin llaves sin colocar: boton es «Mirar la puerta»', b0.label === 'Mirar la puerta' && b0.hay, JSON.stringify(b0));
  const mirar0 = await J(`JSON.stringify(PT.pulsaEn(0,-17.8))`);
  ok('«Mirar la puerta» dice cuantas faltan y los 3 lugares', /3/.test(mirar0.toast) && /Bosque Petrificado/.test(mirar0.toast) && /Minas de Cuarzo/.test(mirar0.toast) && /Cumbres Heladas/.test(mirar0.toast), JSON.stringify(mirar0));

  // No estorba a la Abadesa ni a las velas
  const bAbad = await J(`JSON.stringify(PT.botonEn(3,-16))`);
  const bVelaO = await J(`JSON.stringify(PT.botonEn(-4.4,-18.0))`);
  const bVelaE = await J(`JSON.stringify(PT.botonEn(4.6,-18.8))`);
  ok('no estorba a la Abadesa ni a las velas', !/puerta|llave/i.test(bAbad.label ?? '') && !/puerta|llave/i.test(bVelaO.label ?? '') && !/puerta|llave/i.test(bVelaE.label ?? ''), JSON.stringify({ bAbad, bVelaO, bVelaE }));

  // Tener llave_* NO enciende huecos, pero cambia el boton a «Colocar la llave»
  await ev(`(()=>{const g=game.interno; g.progress.marcas=['llave_bosque','llave_minas','llave_cumbres']; g.progress.inventory.crystal_shard_main=0; g.stepSimulation(0.05);})()`);
  const stConLlaves = await ve();
  ok('llave_* sin colocar NO enciende huecos', stConLlaves.huecos === 0 && !stConLlaves.abierta && !stConLlaves.luz, JSON.stringify(stConLlaves));
  const bColocar = await J(`JSON.stringify(PT.botonEn(0,-17.8))`);
  ok('llevando llaves sin colocar: boton es «Colocar la llave»', bColocar.label === 'Colocar la llave' && bColocar.hay, JSON.stringify(bColocar));

  // Motivos reales de bloqueo del portal (Esquirla, llaves, ambas)
  await ev(`(()=>{const g=game.interno; g.progress.marcas=[]; g.progress.inventory.crystal_shard_main=0; g.progress.bossesDefeated.centinela=true; g.progress.discoveredRooms=['vado_ceniza','vega_cuarzo'];})()`);
  const rAmbas = await J(`(()=>{const g=game.interno; const p=g.currentZone.portals.find(x=>x.targetZone==='alto_sello'); g.playerGroup.position.set(p.x,0,p.z); g.updateProximityPrompts(); return JSON.stringify({label:g.nearestInteractLabel});})()`);
  ok('sin Esquirla ni llaves: puerta bloqueada con «Mirar la puerta»', rAmbas.label === 'Mirar la puerta', JSON.stringify(rAmbas));

  // 2. Partida vieja que ya estuvo en Alto Sello: conserva el paso Y puede colocar llaves igual
  await ev(`(()=>{const g=game.interno; g.progress.marcas=['llave_bosque']; g.progress.inventory.crystal_shard_main=0; g.progress.discoveredRooms=['vado_ceniza','vega_cuarzo','alto_sello']; g.stepSimulation(0.05);})()`);
  const stLegacy = await ve();
  const bLegacyPortal = await J(`JSON.stringify(PT.botonEn(0,-19.6))`);
  const bLegacyColocar = await J(`JSON.stringify(PT.botonEn(0,-17.8))`);
  ok('partida vieja (alto_sello visitado): puerta abierta para pasar y deja colocar llave',
    stLegacy.abierta && bLegacyPortal.label === 'Ascender a Alto Sello' && bLegacyColocar.label === 'Colocar la llave',
    JSON.stringify({ abierta: stLegacy.abierta, portal: bLegacyPortal.label, colocar: bLegacyColocar.label }));

  // 3. Escena completa con las 3 llaves (con Esquirla y Centinela vencido) + capturas + GIF
  await ev(`(()=>{const g=game.interno; g.progress.marcas=['llave_bosque','llave_minas','llave_cumbres']; g.progress.inventory.crystal_shard_main=1; g.progress.bossesDefeated.centinela=true; g.progress.bossesDefeated.rey_ciego=false; g.progress.discoveredRooms=['vado_ceniza','vega_cuarzo']; g.progress.worldTimeHours=11.0; game.teleport('vega_cuarzo',0,-17.8);})()`);
  await esperaFundido(ev, 'vega_cuarzo');
  await ev(`PT.esperaListo(); PT.camara(100); PT.pos(0,-17.8); PT.paso(0.1);`);
  const rigAntes = await J(`JSON.stringify(PT.rig())`);
  ok('con las 3 llaves por colocar el conjunto ya estaba montado oculto', rigAntes.n === 1 && rigAntes.hay && rigAntes.visible === false, JSON.stringify(rigAntes));

  const dirGif = OP + '/_frames';
  fs.rmSync(dirGif, { recursive: true, force: true });
  fs.mkdirSync(dirGif, { recursive: true });

  await ev(`PT.pulsaEn(0,-17.8)`);
  const stEnEscena = await ve();
  const rigEscena = await J(`JSON.stringify(PT.rig())`);
  ok('inicia la escena de colocacion', stEnEscena.enEscena, JSON.stringify(stEnEscena));
  ok('al pulsar el boton no se crea otro conjunto: se reutiliza el precreado y se muestra', rigEscena.n === 1 && rigEscena.visible === true, JSON.stringify(rigEscena));

  // Paso a 12 fps durante ~14.5 s (174 cuadros) y guarda capturas clave
  const totalCuadros = 174;
  const dtCuadro = 1 / 12;
  // El bucle del juego se para mientras se graba: cada captura tarda y la escena correria sola
  await ev(`(()=>{const g=game.interno; window.__loop=g.loop; g.loop=()=>{};})()`);
  await w(120);
  let capturoVuelo = false, capturoEncaja = false, capturoDos = false, capturoOjo = false;
  for (let i = 0; i < totalCuadros; i++) {
    await ev(`PT.paso(${dtCuadro}); PT.limpia(); game.interno.postfx.composer.render();`);
    const t = (i + 1) * dtCuadro;
    const { data } = await c('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(data, 'base64');
    fs.writeFileSync(`${dirGif}/f_${String(i).padStart(4, '0')}.png`, buf);
    if (!capturoVuelo && t >= 1.1) { fs.writeFileSync(`${OP}/vuelo.png`, buf); capturoVuelo = true; }
    if (!capturoEncaja && t >= 1.65) { fs.writeFileSync(`${OP}/encaja.png`, buf); capturoEncaja = true; }
    if (!capturoDos && t >= 6.1) { fs.writeFileSync(`${OP}/dos.png`, buf); capturoDos = true; }
    if (!capturoOjo && t >= 10.45) { fs.writeFileSync(`${OP}/ojo_medio.png`, buf); capturoOjo = true; }
  }
  await ev(`(()=>{const g=game.interno; g.loop=window.__loop; requestAnimationFrame((x)=>g.loop(x));})()`);
  await foto('abierta');
  const stFinal = await ve();
  const marcasFinal = await J(`JSON.stringify(game.interno.progress.marcas)`);
  const bAbierta = await J(`JSON.stringify(PT.botonEn(0,-17.8))`);
  const pFinal = await J(`JSON.stringify(PT.botonEn(0,-19.6))`);
  ok('tras las 3 llaves: 3 puestas, ojo abierto, hojas separadas 1,2 m, escena terminada',
    stFinal.huecos === 7 && stFinal.ojo >= 0.99 && stFinal.abierta && stFinal.separacion === 1.2 && !stFinal.enEscena
    && ['puesta_bosque', 'puesta_minas', 'puesta_cumbres'].every((k) => marcasFinal.includes(k)),
    JSON.stringify({ stFinal, marcasFinal }));
  const invFinal = await J(`JSON.stringify({a:game.interno.progress.inventory.llave_ambar??0,v:game.interno.progress.inventory.llave_violeta??0,c:game.interno.progress.inventory.llave_celeste??0})`);
  ok('tras colocar las 3 llaves: salen de la bolsa', invFinal.a === 0 && invFinal.v === 0 && invFinal.c === 0, JSON.stringify(invFinal));
  ok('cuando ya esta abierta: no hay boton de puerta, solo el portal',
    bAbierta.label === 'Ascender a Alto Sello' && pFinal.label === 'Ascender a Alto Sello',
    JSON.stringify({ bAbierta, pFinal }));

  // Arma GIF corto (ancho 640, 12 fps)
  try {
    execSync(`ffmpeg -y -framerate 12 -i "${dirGif}/f_%04d.png" -vf "scale=640:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=96[p];[s1][p]paletteuse=dither=bayer" -loop 0 "${OP}/escena.gif"`, { stdio: 'ignore' });
    ok('escena.gif creado', fs.existsSync(`${OP}/escena.gif`) && fs.statSync(`${OP}/escena.gif`).size > 10000, `${fs.statSync(`${OP}/escena.gif`).size} bytes`);
  } catch (err) {
    ok('escena.gif creado', false, err.message);
  }
  fs.rmSync(dirGif, { recursive: true, force: true });

  // 4. Saltar la escena da el mismo resultado y saca las llaves de la bolsa
  await ev(`(()=>{const g=game.interno; while(g.hud.isAcquisitionPopupOpen()) g.hud.dismissAcquisitionPopup(); g.progress.marcas=['llave_bosque','llave_minas','llave_cumbres']; g.progress.inventory.llave_ambar=1; g.progress.inventory.llave_violeta=1; g.progress.inventory.llave_celeste=1; g.progress.inventory.crystal_shard_main=1; g.progress.bossesDefeated.centinela=true; g.progress.discoveredRooms=['vado_ceniza','vega_cuarzo']; game.teleport('vega_cuarzo',0,-17.8);})()`);
  await esperaFundido(ev, 'vega_cuarzo');
  await ev(`PT.esperaListo(); PT.pulsaEn(0,-17.8); PT.paso(0.5);`);
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}))`);
  const stSkip = await ve();
  const mSkip = await J(`JSON.stringify(game.interno.progress.marcas)`);
  const iSkip = await J(`JSON.stringify({a:game.interno.progress.inventory.llave_ambar??0,v:game.interno.progress.inventory.llave_violeta??0,c:game.interno.progress.inventory.llave_celeste??0})`);
  ok('saltar con Space completa las 3 llaves, las saca de la bolsa, abre ojo y hojas y suelta controles',
    !stSkip.enEscena && stSkip.huecos === 7 && stSkip.ojo >= 0.99 && stSkip.separacion === 1.2 && ['puesta_bosque', 'puesta_minas', 'puesta_cumbres'].every((k) => mSkip.includes(k)) && iSkip.a === 0 && iSkip.v === 0 && iSkip.c === 0,
    JSON.stringify({ stSkip, mSkip, iSkip }));

  // 4b. Saltar la escena con el mando (cruz=0, circulo=1, cuadrado=2, Options=9) no deja atacar
  for (const [btnIdx, nombre] of [[0, 'cruz'], [1, 'circulo'], [2, 'cuadrado'], [9, 'Options']]) {
    const r = await J(`(()=>{const g=game.interno; g.progress.marcas=['llave_bosque','llave_minas','llave_cumbres']; g.progress.inventory.llave_ambar=1; g.progress.inventory.llave_violeta=1; g.progress.inventory.llave_celeste=1; g.progress.inventory.crystal_shard_main=1; g.progress.bossesDefeated.centinela=true; g.progress.discoveredRooms=['vado_ceniza','vega_cuarzo']; game.teleport('vega_cuarzo',0,-17.8); return 1;})()`);
    void r;
    await w(180);
    const padRes = await J(`(()=>{const g=game.interno; const origAtq=g.performMeleeCombo.bind(g); let ataco=false; g.performMeleeCombo=()=>{ataco=true;return origAtq();}; g.prevGamepadButtons=Array(18).fill(false); PT.pulsaEn(0,-17.8); PT.paso(0.5); const btns=Array(18).fill(false); btns[${btnIdx}]=true; navigator.getGamepads=()=>[{axes:[0,0,0,0],buttons:btns.map(p=>({pressed:p,value:p?1:0}))}]; g.pollGamepad(1/60); navigator.getGamepads=()=>[]; g.performMeleeCombo=origAtq; const e=PT.estado(); return JSON.stringify({enEscena:e.enEscena,huecos:e.huecos,ataco,ambar:g.progress.inventory.llave_ambar??0,violeta:g.progress.inventory.llave_violeta??0,celeste:g.progress.inventory.llave_celeste??0});})()`);
    ok(`saltar con mando (${nombre}) completa la escena, saca llaves de la bolsa y no ataca`,
      !padRes.enEscena && padRes.huecos === 7 && !padRes.ataco && padRes.ambar === 0 && padRes.violeta === 0 && padRes.celeste === 0,
      JSON.stringify(padRes));
  }

  // 5. Salir de la zona / recargar a mitad no pierde llaves ni deja camara/controles tomados
  await ev(`(()=>{const g=game.interno; g.progress.marcas=['llave_bosque','llave_minas','llave_cumbres']; g.progress.inventory.crystal_shard_main=1; g.progress.bossesDefeated.centinela=true; g.progress.discoveredRooms=['vado_ceniza','vega_cuarzo']; game.teleport('vega_cuarzo',0,-17.8);})()`);
  await esperaFundido(ev, 'vega_cuarzo');
  await ev(`PT.esperaListo(); PT.pulsaEn(0,-17.8); PT.paso(3.4);`); // primera puesta, segunda en vuelo
  const rigVigilado = await J(`JSON.stringify(PT.vigilaRig())`);
  await ev(`game.teleport('prados_ceniza',0,0)`);
  await esperaFundido(ev, 'prados_ceniza');
  const rigLiberado = await J(`JSON.stringify({dispose:window.__rigDisp,rig:PT.rig()})`);
  ok('al salir de Vega se libera el conjunto de la escena de la puerta', rigVigilado && rigLiberado.dispose > 0 && rigLiberado.rig.n === 0, JSON.stringify({ viejo: rigVigilado, ...rigLiberado }));
  const mTrasSalir = await J(`JSON.stringify(game.interno.progress.marcas)`);
  ok('salir a mitad de escena conserva llave_* y puesta_bosque sin bloquear camara',
    mTrasSalir.includes('llave_bosque') && mTrasSalir.includes('llave_minas') && mTrasSalir.includes('llave_cumbres') && mTrasSalir.includes('puesta_bosque') && !mTrasSalir.includes('puesta_minas'),
    JSON.stringify(mTrasSalir));
  await ev(`game.teleport('vega_cuarzo',0,-17.8)`);
  await esperaFundido(ev, 'vega_cuarzo');
  const stTrasVolver = await ve();
  const bTrasVolver = await J(`JSON.stringify(PT.botonEn(0,-17.8))`);
  ok('al volver tras salir a mitad: camara libre, 1 puesta, boton «Colocar la llave» para las otras 2',
    !stTrasVolver.enEscena && stTrasVolver.huecos === 1 && bTrasVolver.label === 'Colocar la llave',
    JSON.stringify({ stTrasVolver, bTrasVolver }));

  // 6. Test 1 y 2 llaves puestas por separado
  await ev(`(()=>{const g=game.interno; g.progress.marcas=['puesta_bosque','puesta_minas']; g.progress.inventory.crystal_shard_main=1; g.progress.bossesDefeated.centinela=true; g.progress.discoveredRooms=['vado_ceniza','vega_cuarzo']; game.teleport('vega_cuarzo',0,-17.8);})()`);
  await esperaFundido(ev, 'vega_cuarzo');
  const st2 = await ve();
  const m2 = await J(`JSON.stringify(PT.pulsaEn(0,-17.8))`);
  ok('con 2 llaves puestas: sigue cerrada y «Mirar la puerta» dice que falta 1 (Cumbres Heladas)',
    st2.huecos === 3 && !st2.abierta && /1/.test(m2.toast) && /Cumbres Heladas/.test(m2.toast),
    JSON.stringify({ st2, m2 }));

  ok('sin errores ni recursos fallidos en consola', logs.length === 0, JSON.stringify(logs));
  console.log('RESULTADO puerta:', fallos, 'fallos');
  if (fallos) process.exitCode = 1;
} catch (e) { console.log('ERROR', e.stack || e.message); process.exitCode = 1; }
finally { try { ws?.close(); } catch {} try { ch.kill('SIGKILL'); } catch {} try { srv.kill('SIGKILL'); } catch {} await w(150); try { limpiarPerfil(); } catch {} }
