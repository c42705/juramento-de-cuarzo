// La puerta final con el emblema en la subida norte de Vega de Cuarzo:
// partida sin nada, cada una de las tres marcas por separado, las tres sin la Esquirla,
// la Esquirla + Centinela vencido sin llaves (las hojas se separan en 2 s y deja subir),
// y volver a la zona no duplica nada.
// Uso: PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/puerta.mjs
// Capturas: .pruebas/puerta/{cerrada,una_llave,tres_llaves,subida_permitida}.png
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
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
      };
    },
    pix(x, y) {
      const cv = lienzo(); const p = px(cv, x, y);
      return { dc: dif(p, px(refs.cerrada, x, y)), da: dif(p, px(refs.abierta, x, y)) };
    },
    pixCerca(x, y) {
      const cv = lienzo(); const p = px(cv, x, y);
      const c = px(refs.cerrada, x, y), a = px(refs.abierta, x, y);
      return { p, c, a, dc: dif(p, c), da: dif(p, a), dca: dif(c, a) };
    },
    ponMarca(id) { const g = G(); g.progress.marcas = id ? [id] : []; },
    ponMarcas(ids) { G().progress.marcas = [...ids]; },
    async portal() {
      const g = G(); const p = g.currentZone.portals.find((p) => p.targetZone === 'alto_sello');
      g.playerGroup.position.set(p.x, 0, p.z);
      g.updateProximityPrompts();
      const label = g.nearestInteractLabel, hay = !!g.nearestInteractAction;
      if (g.nearestInteractAction) g.nearestInteractAction();
      return { label, hay, zone: g.currentZone?.id, pide: p.gateId ?? null };
    },
    pos(x, z) { const g = G(); g.playerGroup.position.set(x, 0, z); g.camFocusX = x; g.camFocusZ = z; },
    camara(d) { const g = G(); g.cameraDistancePercent = d; g.smoothCamDist = 11.8 * (d / 100); },
    limpia() { const g = G(); document.getElementById('zona-logo')?.replaceChildren(); document.getElementById('anuncio')?.replaceChildren(); g.hud.toastEl?.classList.remove('visible'); g.hud.toastTimer = 0; },
    cerrarUI() { const g = G(); if (g.screen !== 'playing') { g.closeDialogue?.(true); g.closeMenu?.(false); g.screen = 'playing'; g.hud.showTitle(false); g.updateTouchControls?.(); } },
    recuerda() { const inf = G().renderer.info.memory; return { geo: inf.geometries, tex: inf.textures }; },
    fachada() {
      const r = G().currentZone?.group?.getObjectByName('fachada_catedral');
      if (!r) return null;
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, mallas = 0, luces = 0;
      r.traverse((o) => {
        if (o.isPointLight) luces++;
        if (!o.isMesh) return;
        mallas++;
        o.geometry.computeBoundingBox();
        const b = o.geometry.boundingBox;
        minX = Math.min(minX, b.min.x); maxX = Math.max(maxX, b.max.x);
        minY = Math.min(minY, b.min.y); maxY = Math.max(maxY, b.max.y);
      });
      const tramo = r.getObjectByName('fachada_tramos'), centro = r.getObjectByName('fachada_centro');
      const manchas = r.getObjectByName('fachada_manchas'), piedra = r.getObjectByName('fachada_piedra');
      const f = r.userData.fachada ?? {};
      return {
        minX: +minX.toFixed(2), maxX: +maxX.toFixed(2), minY: +minY.toFixed(2), maxY: +maxY.toFixed(2),
        mallas, tramos: f.tramos, contrafuertes: f.contrafuertes, manchas: f.manchas,
        unaMallaTramos: !!tramo && tramo.name === 'fachada_tramos',
        mapasCompartidos: !!tramo?.material?.map?.userData?.shared && !!centro?.material?.map?.userData?.shared && !!piedra,
        emisivos: !!tramo?.material?.emissiveMap && !!centro?.material?.emissiveMap && tramo?.material?.emissive?.getHex?.() === 0xffffff,
        opacidadManchas: +(manchas?.material?.opacity ?? 0).toFixed(3),
        manchasAditivas: manchas?.material?.blending === 2 && manchas?.material?.depthWrite === false,
        puntoLuz: luces,
      };
    },
    lucesEscena() { let n = 0; G().scene.traverse((o) => { if (o.isPointLight) n++; }); return n; },
    proyecta(x, y, z) {
      const g = G(); g.camera.updateMatrixWorld();
      const V = g.camera.position.constructor;
      const v = new V(x, y, z).project(g.camera);
      return { x: +v.x.toFixed(3), y: +v.y.toFixed(3), z: +v.z.toFixed(3) };
    },
    camaraFachada() {
      const g = G();
      return {
        dist: +g.smoothCamDist.toFixed(2), alza: +g.camAlza.toFixed(2), f: +g.camFachada.toFixed(3),
        dirY: +(g.camera.position.y - (0.85 + g.camAlza)).toFixed(2),
        dirZ: +(g.camera.position.z - g.camFocusZ).toFixed(2),
      };
    },
  };
  return true;
})()`;

try {
  let t; for (let i = 0; i < 80 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && d.params.type == 'error') logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 250)); else if (d.method == 'Network.responseReceived' && d.params.response.status >= 400 && !/favicon/.test(d.params.response.url)) logs.push(d.params.response.status + ' ' + d.params.response.url); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 300)); return r.result.result?.value; };
  const J = async (e) => { const r = await ev(e); try { return JSON.parse(r); } catch { return r; } };
  const foto = async (n) => { await ev(`PT.limpia()`); await w(450); await ev(`PT.limpia()`); fs.writeFileSync(`${OP}/${n}.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
  const ve = async () => J(`JSON.stringify(PT.estado())`);

  await c('Runtime.enable'); await c('Page.enable'); await c('Network.enable'); await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
  for (let i = 0; i < 160; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 100 && await ev('game.state.screen') == 'title'; i++) await w(200);
  await w(600);
  await ev(AYUDA);
  await ev(`PT.cerrarUI()`);
  await ev(`PT.cargaRefs()`);

  // 1. Partida nueva sin nada: puerta cerrada, no deja subir
  await ev(`(()=>{PT.cerrarUI();game.teleport('vega_cuarzo',0,-16.8);})()`);
  await w(250);
  ok('la puerta carga y compone su textura', await ev(`PT.esperaListo()`), 'listo');
  const inicial = await ve();
  const marcasIniciales = await ev(`JSON.stringify(game.interno.progress.marcas.filter((m)=>['llave_bosque','llave_minas','llave_cumbres'].includes(m)))`);
  ok('partida nueva sin las tres marcas', marcasIniciales === '[]', marcasIniciales);
  ok('puerta cerrada: dos hojas juntas, una sola textura 1024 y luz apagada',
    inicial.grupos === 1 && inicial.hojasIzq === 1 && inicial.hojasDer === 1 && inicial.unaSolaTextura && inicial.izq === -1.6 && inicial.der === 1.6 && !inicial.luz && !inicial.abierta && inicial.huecos === 0,
    JSON.stringify(inicial));
  const c0 = await J(`JSON.stringify({top:PT.pix(512,150),left:PT.pix(150,820),right:PT.pix(870,820),eye:PT.pix(512,512)})`);
  ok('textura cerrada: los tres huecos y el ojo son los de la imagen cerrada',
    c0.top.dc === 0 && c0.left.dc === 0 && c0.right.dc === 0 && c0.eye.dc === 0, JSON.stringify(c0));
  const p0 = await J(`(async()=>JSON.stringify(await PT.portal()))()`);
  ok('sin nada el portal de Alto Sello sigue cerrado', p0.zone === 'vega_cuarzo' && /Sellado/.test(p0.label ?? ''), JSON.stringify(p0));
  // dejar a Sela frente a la puerta, con la camara algo retirada, para la captura
  await ev(`PT.camara(150); PT.pos(0,-16.8); game.sim(0.05);`);
  await foto('cerrada');

  // 2. Cada marca por separado: enciende su hueco y solo ese; sigue sin abrir
  const HUECOS = [
    ['llave_bosque', 512, 150, 431, 439],
    ['llave_minas', 150, 820, 31, 39],
    ['llave_cumbres', 870, 820, 745, 753],
  ];
  for (const [marca, cx, cy, ex, mx] of HUECOS) {
    const st = await J(`(()=>{const antes=PT.estado().composiciones; PT.ponMarca('${marca}'); game.sim(0.05); const st=PT.estado(); return JSON.stringify({antes, ...st});})()`);
    ok(`marca ${marca}: se rehace la textura una vez al cambiarla`,
      st.composiciones === st.antes + 1 && st.huecos === (1 << HUECOS.findIndex((h) => h[0] === marca)), JSON.stringify({ antes: st.antes, ahora: st.composiciones, huecos: st.huecos }));
    // punto interior de cada hueco: el suyo abierto; los otros dos cerrados; ojo cerrado
    const pix = await J(`JSON.stringify({top:PT.pix(512,150),left:PT.pix(150,820),right:PT.pix(870,820),eye:PT.pix(512,512)})`);
    const clave = { llave_bosque: 'top', llave_minas: 'left', llave_cumbres: 'right' }[marca];
    const otros = Object.keys({ top: 1, left: 1, right: 1 }).filter((k) => k !== clave);
    const bien = pix[clave].da <= 1 && otros.every((k) => pix[k].dc <= 1) && pix.eye.dc <= 1;
    ok(`marca ${marca}: su hueco sale de la imagen abierta y solo ese`, bien, JSON.stringify(pix));
    // borde suave: a 1 px del borde casi cerrado; a mitad del difuminado mezcla (ni cerrado ni abierto)
    const borde = await J(`JSON.stringify(PT.pixCerca(${ex},${cy}))`);
    const medio = await J(`JSON.stringify(PT.pixCerca(${mx},${cy}))`);
    ok(`marca ${marca}: borde suave del hueco`,
      borde.dc < borde.dca * 0.35 && borde.da > borde.dca * 0.5 && medio.dc > 2 && medio.da > 2,
      JSON.stringify({ borde, medio }));
    ok(`marca ${marca}: sigue cerrada y sin luz`, st.izq === -1.6 && st.der === 1.6 && st.separacion === 0 && !st.luz && !st.abierta, JSON.stringify(st));
    const p = await J(`(async()=>JSON.stringify(await PT.portal()))()`);
    ok(`marca ${marca}: no deja subir a Alto Sello`, p.zone === 'vega_cuarzo' && /Sellado/.test(p.label ?? ''), JSON.stringify(p));
    await ev(`game.teleport('vega_cuarzo',0,-16.8)`); await w(120); await ev(`PT.esperaListo()`); await ev(`PT.pos(0,-16.8)`);
  }

  // Una llave para la captura
  await ev(`PT.ponMarca('llave_bosque')`); await ev(`game.sim(0.05)`); await ev(`PT.pos(0,-16.8)`);
  await foto('una_llave');

  // 3. Las tres marcas pero sin la Esquirla: emblema abierto entero y luz, pero no deja subir
  await ev(`(()=>{const p=game.interno.progress;PT.ponMarcas(['llave_bosque','llave_minas','llave_cumbres']);p.bossesDefeated.centinela=true;p.inventory.crystal_shard_main=0;})()`);
  await ev(`game.teleport('vega_cuarzo',0,-16.8)`); await w(120); await ev(`PT.esperaListo()`); await ev(`PT.pos(0,-16.8)`);
  const st3 = await ve();
  ok('tres marcas: emblema abierto entero (ocular pies y centro) y luz encendida', st3.luz && st3.huecos === 7 && st3.composiciones === 1, JSON.stringify(st3));
  const p3 = await J(`JSON.stringify({top:PT.pix(512,150),left:PT.pix(150,820),right:PT.pix(870,820),eye:PT.pix(512,512),brick:PT.pix(200,500)})`);
  ok('tres marcas: todos los puntos salen de la imagen abierta',
    Object.values(p3).every((q) => q.da <= 1), JSON.stringify(p3));
  ok('tres marcas sin Esquirla: hojas juntas', st3.izq === -1.6 && st3.der === 1.6 && !st3.abierta, JSON.stringify(st3));
  const p3p = await J(`(async()=>JSON.stringify(await PT.portal()))()`);
  ok('tres marcas sin Esquirla: no deja subir a Alto Sello', p3p.zone === 'vega_cuarzo' && /Sellado/.test(p3p.label ?? ''), JSON.stringify(p3p));
  await ev(`game.teleport('vega_cuarzo',0,-16.8)`); await w(120); await ev(`PT.esperaListo()`); await ev(`PT.pos(0,-16.8)`);
  await foto('tres_llaves');

  // 4. Esquirla + Centinela vencido y NINGUNA llave: hojas separadas 1,2 m en 2 s y deja subir
  await ev(`(()=>{const p=game.interno.progress;PT.ponMarcas([]);p.bossesDefeated.centinela=true;p.inventory.crystal_shard_main=0;})()`);
  await ev(`PT.ponMarcas([]); game.sim(0.05)`);
  const antesG = await ve();
  ok('antes de permitirse: hojas juntas, emblema cerrado y sin luz', antesG.izq === -1.6 && antesG.der === 1.6 && !antesG.abierta && !antesG.luz && antesG.huecos === 0, JSON.stringify(antesG));
  await ev(`game.interno.progress.inventory.crystal_shard_main=1`);
  await ev(`game.sim(1.0)`);
  const stMedio = await ve();
  ok('al permitirse estando en la zona: a mitad (1 s) las hojas van por 0,6 m',
    Math.abs(stMedio.separacion - 0.6) < 0.12 && stMedio.abierta, JSON.stringify(stMedio));
  await ev(`game.sim(0.5)`);
  const stCasi = await ve();
  // el bucle del juego sigue corriendo entre las dos medidas: se admite algo mas
  ok('a 1,5 s van por 0,9 m', Math.abs(stCasi.separacion - 0.9) < 0.12, JSON.stringify(stCasi));
  await ev(`game.sim(0.5)`);
  const stFin = await ve();
  ok('en 2 s exactos: hojas separadas 1,2 m a cada lado (hundidas en los pilares)',
    stFin.separacion === 1.2 && stFin.izq === -2.8 && stFin.der === 2.8 && stFin.abierta, JSON.stringify(stFin));
  const pFin = await J(`JSON.stringify({top:PT.pix(512,150),left:PT.pix(150,820),right:PT.pix(870,820),eye:PT.pix(512,512)})`);
  ok('sin llaves el emblema siguen cerrado y sin luz', !stFin.luz && Object.values(pFin).every((q) => q.dc <= 1), JSON.stringify({ luz: stFin.luz, pFin }));
  await ev(`PT.pos(0,-16.8)`); await ev(`game.sim(0.05)`);
  await foto('subida_permitida');
  const p4 = await J(`(async()=>JSON.stringify(await PT.portal()))()`);
  ok('con Esquirla y Centinela vencido se sube a Alto Sello sin ninguna llave',
    p4.zone === 'alto_sello' && p4.label === 'Ascender a Alto Sello', JSON.stringify(p4));

  // 5. Volver a la zona no duplica nada
  await ev(`(()=>{game.teleport('vega_cuarzo',0,-16.8);})()`); await w(150);
  await ev(`PT.esperaListo()`); await ev(`game.sim(0.05)`);
  const v1 = await ve(); const mem1 = await J(`JSON.stringify(PT.recuerda())`);
  ok('al volver a Vega hay una sola puerta, dos hojas y una luz', v1.grupos === 1 && v1.hojasIzq === 1 && v1.hojasDer === 1 && v1.unaSolaTextura && v1.luz === false, JSON.stringify(v1));
  ok('al volver ya permitida: hojas separadas de entrada y textura compuesta una vez',
    v1.abierta && v1.separacion === 1.2 && v1.izq === -2.8 && v1.der === 2.8 && v1.composiciones === 1, JSON.stringify(v1));
  await ev(`game.teleport('alto_sello',0,16.5)`); await w(100);
  await ev(`game.teleport('vega_cuarzo',0,-16.8)`); await w(150); await ev(`PT.esperaListo()`); await ev(`game.sim(0.05)`);
  const v2 = await ve(); const mem2 = await J(`JSON.stringify(PT.recuerda())`);
  ok('segunda vuelta: sigue habiendo una sola puerta, dos hojas y una luz',
    v2.grupos === 1 && v2.hojasIzq === 1 && v2.hojasDer === 1 && v2.unaSolaTextura && v2.luz === false, JSON.stringify(v2));
  ok('segunda vuelta no crece la memoria de la zona',
    mem2.geo <= mem1.geo && mem2.tex <= mem1.tex + 2, JSON.stringify({ mem1, mem2 }));

  // 6. Fachada de catedral: cubre todo el ancho, relieve, vidrios y manchas; choque en los lados
  const fach = await J(`JSON.stringify(PT.fachada())`);
  ok('el muro de catedral existe con centro, 12 tramos en una malla por material y relieve de piedra',
    !!fach && fach.unaMallaTramos && fach.tramos === 12 && fach.contrafuertes >= 12 && fach.mallas === 4 && fach.mapasCompartidos && fach.emisivos,
    JSON.stringify(fach));
  ok('el muro cubre de punta a punta los limites de la zona y tiene remate arriba',
    !!fach && fach.minX <= -22 && fach.maxX >= 22 && fach.maxY >= 16.1 && Math.abs(fach.minY) < 0.01,
    JSON.stringify(fach ?? {}));
  ok('manchas de vidrio aditivas y muy tenues (opacidad <= 0.18), sin PointLight en la fachada',
    !!fach && fach.manchasAditivas && fach.opacidadManchas > 0 && fach.opacidadManchas <= 0.18 && fach.puntoLuz === 0 && (await ev('PT.lucesEscena()')) <= 4,
    JSON.stringify({ fach, luces: await ev('PT.lucesEscena()') }));
  const empujes = [];
  for (const x of [-20, -12, -6, 6, 12, 20]) {
    const r = await J(`(()=>{const g=game.interno; PT.cerrarUI(); g.screen='playing'; g.playerGroup.position.set(${x},0,-17); g.camFocusX=${x}; g.camFocusZ=-17; g.invulnTimer=99;
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',bubbles:true}));
      for(let i=0;i<180;i++) g.stepSimulation(1/60);
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',bubbles:true}));
      return JSON.stringify({x:${x}, z:+g.playerGroup.position.z.toFixed(2), px:+g.playerGroup.position.x.toFixed(2)});})()`);
    empujes.push(r);
  }
  ok('empujando contra el muro en x = -20, -12, -6, 6, 12, 20 Sela no pasa',
    empujes.every((r) => r.z > -20.0 && r.z < -18.6 && Math.abs(r.px - r.x) < 0.6), JSON.stringify(empujes));

  // Camara: de cerca encuadra puerta y roseton con Sela abajo; al alejarse vuelve
  const camCerca = await J(`(()=>{const g=game.interno; PT.cerrarUI(); g.screen='playing'; PT.camara(100); g.enemies.forEach((e)=>{e.pasiva=true;}); g.invulnTimer=99;
    g.playerGroup.position.set(0,0,-17); g.camFocusX=0; g.camFocusZ=-17; g.worldTimeHours=10.5;
    for(let i=0;i<180;i++) g.stepSimulation(1/60);
    return JSON.stringify({cam:PT.camaraFachada(), pies:PT.proyecta(0,0,-17), cabeza:PT.proyecta(0,1.7,-17), roseton:PT.proyecta(0,11.76,-20.6), puertaAbajo:PT.proyecta(0,0,-20.6), puertaArriba:PT.proyecta(0,6.4,-20.6)});})()`);
  const camOK = camCerca.cam.dist > 12 && camCerca.cam.f > 0.99 && Math.abs(camCerca.cam.dirY - camCerca.cam.dirZ) < 0.05
    && Math.abs(camCerca.roseton.x) <= 1 && Math.abs(camCerca.roseton.y) <= 1 && camCerca.roseton.z < 1
    && camCerca.puertaAbajo.y > -1 && camCerca.puertaArriba.y < 1
    && camCerca.pies.y < -0.33 && camCerca.cabeza.y < -0.33 && camCerca.pies.y > -1 && Math.abs(camCerca.pies.x) <= 1;
  ok('cerca de la puerta la camara se aleja a 45 grados, muestra roseton y puerta con Sela abajo',
    camOK, JSON.stringify(camCerca));
  const camLejos = await J(`(()=>{const g=game.interno; g.playerGroup.position.set(0,0,4); g.camFocusX=0; g.camFocusZ=4;
    for(let i=0;i<180;i++) g.stepSimulation(1/60);
    return JSON.stringify({cam:PT.camaraFachada(), pref:g.cameraDistancePercent});})()`);
  ok('al alejarse vuelve la camara normal sin tocar la preferencia de distancia',
    camLejos.cam.dist <= 11.95 && Math.abs(camLejos.cam.alza) < 0.15 && camLejos.cam.f === 0 && Math.abs(camLejos.cam.dirY - camLejos.cam.dirZ) < 0.05 && camLejos.pref === 100,
    JSON.stringify(camLejos));

  // Fotos de la fachada
  const OF = O + '/fachada';
  fs.mkdirSync(OF, { recursive: true });
  const fotoF = async (n) => { await ev(`PT.limpia()`); await w(450); await ev(`PT.limpia()`); fs.writeFileSync(`${OF}/${n}.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
  const pon = async (x, z, horas = 12) => {
    await ev(`(()=>{const g=game.interno; PT.cerrarUI(); g.screen='playing'; PT.camara(100); g.invulnTimer=999; g.progress.worldTimeHours=${horas}; g.playerGroup.position.set(${x},0,${z}); g.camFocusX=${x}; g.camFocusZ=${z}; game.sim(2.5); return 1;})()`);
    await w(200);
  };
  await ev(`(()=>{const g=game.interno; g.progress.marcas=[]; g.progress.inventory.crystal_shard_main=0; game.sim(2.2); return 1;})()`);
  await pon(0, -8, 10.5); await fotoF('lejos');
  await pon(0, -17, 10.5); await fotoF('cerca');
  await pon(-14, -17, 10.5); await fotoF('lado_izq');
  await pon(14, -17, 10.5); await fotoF('lado_der');
  await pon(0, -17, 22.5); await fotoF('noche');
  await ev(`(()=>{const g=game.interno; g.progress.marcas=['llave_bosque','llave_minas','llave_cumbres']; g.progress.bossesDefeated.centinela=true; g.progress.inventory.crystal_shard_main=1; game.sim(2.2); return 1;})()`);
  await pon(0, -17, 10.5); await fotoF('abierta');

  // El portal sigue cruzando tras el muro nuevo
  const pFin2 = await J(`(async()=>JSON.stringify(await PT.portal()))()`);
  ok('tras el muro el portal de Alto Sello sigue cruzando', pFin2.zone === 'alto_sello' && pFin2.label === 'Ascender a Alto Sello', JSON.stringify(pFin2));

  ok('sin errores ni recursos fallidos en consola', logs.length === 0, JSON.stringify(logs));
  console.log('RESULTADO puerta:', fallos, 'fallos');
  if (fallos) process.exitCode = 1;
} catch (e) { console.log('ERROR', e.stack || e.message); process.exitCode = 1; }
finally { try { ws?.close(); } catch {} try { ch.kill('SIGKILL'); } catch {} try { srv.kill('SIGKILL'); } catch {} await w(150); try { limpiarPerfil(); } catch {} }
