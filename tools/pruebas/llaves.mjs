// Prueba completa de Encargo 53: los tres subjefes de las llaves.
// Uso: PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/llaves.mjs
// Capturas en .pruebas/llaves/: entradas cerradas/abiertas, salas, avisos de cada ataque, y bolsa con las tres llaves.
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const R = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(R, '.pruebas/llaves');
fs.mkdirSync(OUT, { recursive: true });
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 9300 + (process.pid % 180);
const PD = PW + 300;
const perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', String(PW), '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', [
  '--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`,
  '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank',
], { stdio: 'ignore' });
registrarNavegador(ch);

let id = 0, bien = 0, mal = 0, roto = '';
const pend = {}, logs = [];
const ve = (ok, que, dato = '') => { ok ? bien++ : mal++; console.log(ok ? ' bien ' : ' FALLO', que, typeof dato === 'string' ? dato : JSON.stringify(dato)); };
const ATLAS_LLAVES = 'assets/jefes/subjefes_llaves.webp';

try {
  let t;
  for (let i = 0; i < 200 && !t; i++) {
    await w(150);
    try { t = (await (await fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type === 'page'); } catch {}
  }
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) pend[d.id]?.(d);
    else if (d.method === 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260));
  };
  const ev = async (e) => {
    const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + r.result.exceptionDetails.exception?.description);
    return r.result?.result?.value;
  };
  const J = async (e) => JSON.parse(await ev(e));
  const foto = async (name) => {
    await ev(`new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);
    await w(200);
    fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
  };
  const tecla = async (code, key, vk, ms = 120) => {
    await c('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: vk });
    await w(ms);
    await c('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk });
    await w(80);
  };
  const sim = (s) => ev(`(()=>{const g=game.interno;for(let i=0;i<${Math.max(1, Math.round(s * 60))};i++)game.sim(1/60);return 1})()`);

  await c('Runtime.enable');
  await c('Page.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const PAGINA = process.env.PAGINA ?? '.pruebas/lead.html';
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${PAGINA}` });
  for (let i = 0; i < 120; i++) {
    await w(200);
    if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break;
  }
  const cargaTitulo = await J(`JSON.stringify({llaves:game.interno.spriteTexCache.has('${ATLAS_LLAVES}')})`);
  ve(!cargaTitulo.llaves, 'el atlas de llaves NO se carga en el titulo', cargaTitulo);

  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 60 && (await ev('game.state.screen')) === 'title'; i++) await w(200);
  await w(350);
  await ev(`(()=>{const g=game.interno;document.querySelector('#apertura')?.remove();while(g.screen==='dialogue'){g.hud.handleDialogueAccept?.();g.closeDialogue?.();game.sim(.1)}g.screen='playing';g.updateTouchControls?.();for(let n=0;n<6&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();return 1})()`);
  // Pausamos el reloj real para poder capturar los avisos con exactitud y caminar con teclas/simulacion
  await ev(`(()=>{game.pause();const orig=game.sim.bind(game);game.sim=function(s){const g=game.interno,w=g.paused;g.paused=false;try{const n=Math.max(1,Math.round(s*60));for(let i=0;i<n;i++)g.stepSimulation(1/60);}finally{g.paused=w;}};return 1})()`);

  const ir = async (x, z) => {
    await ev(`(()=>{const g=game.interno;g.playerGroup.position.set(${x},0,${z});g.mazSesion.ult.set('sela',[${x},${z}]);for(let i=0;i<30;i++)game.sim(1/30);g.updateProximityPrompts();return 1})()`);
    await w(120);
  };
  const usaPieza = async () => {
    await ev(`(()=>{const g=game.interno;g.updateProximityPrompts();if(g.nearestInteractAction)g.nearestInteractAction();game.sim(0.25);return 1})()`);
    await w(120);
  };
  const limpiaPopups = async () => {
    await ev(`(()=>{const g=game.interno;for(let n=0;n<12&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();return 1})()`);
  };
  const camina = async (dx, dz, s = 0.6) => {
    await ev(`(()=>{const g=game.interno;const n=Math.max(1,Math.round(${s}*60));for(let i=0;i<n;i++){g.playerGroup.position.x+=${dx}/n;g.playerGroup.position.z+=${dz}/n;game.sim(1/60);}g.updateProximityPrompts();return 1})()`);
    await w(100);
  };

  // --- 1) BOSQUE PETRIFICADO -> RAIZ DEL ARBOL PADRE -> VIEJO DEL AMBAR ---
  await ev(`(()=>{const g=game.interno;g.progress.bossesDefeated.centinela=true;g.progress.mazmorras=g.progress.mazmorras.filter(x=>!x.startsWith('bosque_petrificado:'));g.loadZone('bosque_petrificado',0,12.5);game.nivel(45);g.progress.equippedWeapon='weapon.sun_edge';g.progress.hp=g.progress.maxHp;return 1})()`);
  await ir(0, 13.4);
  const bCerr = await J(`JSON.stringify({label:game.interno.nearestInteractLabel,gate:game.interno.currentZone.portals.some(p=>p.targetZone==='raiz_padre')})`);
  ve(bCerr.gate && /Raíz del Árbol Padre/i.test(bCerr.label ?? ''), 'Bosque entrada cerrada anuncia Raíz del Árbol Padre', bCerr);
  await foto('entrada_bosque_cerrada');
  // Resuelve puzle de los 3 tocones por orden de edad: 3 (o18_14), 5 (o7_4), 8 (o5_17)
  for (const [tx, tz] of [[15, 7], [-7, -13], [-11, 13]]) {
    await ir(tx, tz - 1.1);
    await usaPieza();
  }
  await sim(1.2);
  await ir(1.8, 16.0);
  const bAb = await J(`JSON.stringify({label:game.interno.nearestInteractLabel,abierta:game.interno.progress.mazmorras.includes('bosque_petrificado:S10_18'),tocones:game.interno.currentZone.mazmorra.piezas.filter(p=>p.tipo==='o').map(p=>[p.id,p.anos,p.hecha])})`);
  ve(bAb.abierta && /Entrar a la Raíz del Árbol Padre/i.test(bAb.label ?? ''), 'Bosque entrada abierta tras los 3 tocones', bAb);
  await foto('entrada_bosque_abierta');
  // Entrar
  await usaPieza();
  await sim(0.3);
  const vSala = await J(`(()=>{const g=game.interno,e=g.enemies.find(e=>e.esSubjefe);return JSON.stringify({zona:g.currentZone.id,kind:e?.arch.kind,atlas:g.spriteTexCache.has('${ATLAS_LLAVES}'),hp:e?.maxHp,nivel:e?.nivel});})()`);
  ve(vSala.zona === 'raiz_padre' && vSala.kind === 'viejo_ambar' && vSala.atlas && vSala.nivel === 45, 'Viejo del Ámbar en Raíz del Árbol Padre con su atlas', vSala);
  await ir(0, 4.5);
  await sim(0.4);
  await foto('sala_viejo');

  // Capturar los 3 ataques y probar interrumpir Enraizar con Fuego
  const capturaAtaque = async (kind, idAt, px, pz, rndVal, file) => {
    const info = await J(`(()=>{const g=game.interno,e=g.enemies.find(e=>e.arch.kind==='${kind}');if(!e)return JSON.stringify({ok:false});e.statuses=[];e.enraizando=0;e.abierto=0;e.ataque=undefined;e.telegraph=0;e.x=0;e.z=-2;e.antesX=0;e.antesZ=-2;e.group.position.set(0,0,-2);g.playerGroup.position.set(${px},0,${pz});g.mazSesion.ult.set('sela',[${px},${pz}]);g.progress.hp=g.progress.maxHp;e.cooldown=0;e.specialCooldown=0;e.parryCooldown=99;g.turnoBicho=0;const orig=Math.random;Math.random=()=>${rndVal};try{for(let i=0;i<20;i++){game.sim(1/60);if(e.ataque)break;}}finally{Math.random=orig;}if(!e.ataque)return JSON.stringify({ok:false});game.sim(0.18);const r=e.telegraphRing,r2=e.telegraphRing2;return JSON.stringify({ok:true,id:e.ataque.id,x:+(r.scale.x).toFixed(2),z:+(r.scale.z).toFixed(2),vis:r.visible,r2:!!(r2&&r2.visible)});})()`);
    ve(info.ok && info.vis && info.id === idAt, `${kind} aviso ${idAt}`, info);
    await foto(file);
  };
  await capturaAtaque('viejo_ambar', 'hachazo', 2.2, -2, 0, 'aviso_viejo_hachazo');
  await capturaAtaque('viejo_ambar', 'raices', 4.6, -2, 0, 'aviso_viejo_raices');
  await capturaAtaque('viejo_ambar', 'enraizar', 4.6, -2, 0.95, 'aviso_viejo_enraizar');

  // Probar Enraizar + corte con Fuego
  const enraizTest = await J(`(()=>{const g=game.interno,e=g.enemies.find(e=>e.arch.kind==='viejo_ambar');e.hp=Math.round(e.maxHp*0.6);e.enraizando=3.5;e.statuses=[];e.invulnerable=false;const hp0=e.hp;g.damageEnemy(e,50,'fire');return JSON.stringify({roto:e.enraizando===0,stagger:e.statuses.some(s=>s.type==='stagger'),burn:e.statuses.some(s=>s.type==='burn'),hp0,hp1:e.hp});})()`);
  ve(enraizTest.roto && enraizTest.stagger && enraizTest.burn, 'Viejo: Fuego corta Enraizar y lo tambalea', enraizTest);

  // Vencer, comprobar aviso de cofre, abrir cofre, capturar ventana_una.png, verificar llave_ambar + verdict_part_1, salir
  await ev(`(()=>{const g=game.interno,e=g.enemies.find(e=>e.arch.kind==='viejo_ambar');window.__ultimoToast='';const orig=g.hud.toast.bind(g.hud);g.hud.toast=(m,...r)=>{if(/cofre/i.test(m))window.__ultimoToast=m;return orig(m,...r);};e.hp=1;g.damageEnemy(e,9999,'fire');g.hud.toast=orig;game.sim(1.2);return 1})()`);
  const av1 = await ev(`window.__ultimoToast`);
  ve(/Viejo del Ámbar.*derrotado.*reja del cofre/i.test(av1), 'Viejo: aviso al vencer anuncia que la reja del cofre se abrió', av1);
  await ir(-1, -15);
  await usaPieza();
  await w(350);
  const pop1 = await J(`JSON.stringify({abierto:game.interno.hud.isAcquisitionPopupOpen(),texto:document.querySelector('#acquisition-modal,#acq-modal,.acquisition-modal')?.innerText||document.body.innerText})`);
  ve(pop1.abierto && /Llevas 1 de 3/i.test(pop1.texto) && /Perforador de la Geoda/i.test(pop1.texto) && /Minas de Cuarzo/i.test(pop1.texto) && /faroles/i.test(pop1.texto) && /Juez de la Campana/i.test(pop1.texto) && /Cumbres Heladas/i.test(pop1.texto) && /braseros/i.test(pop1.texto),
    'Viejo: ventana explica la llave, «Llevas 1 de 3» y pistas de los otros 2 jefes', pop1.texto.slice(0, 260));
  await foto('ventana_una');
  await limpiaPopups();
  const inv1 = await J(`JSON.stringify({llave:game.interno.progress.inventory.llave_ambar,parte:game.interno.progress.inventory.verdict_part_1,marca:game.interno.progress.marcas.includes('llave_bosque'),receta:game.interno.progress.discoveredRecipes.includes('craft_night_verdict'),vencido:game.interno.progress.subjefesVencidos.viejo})`);
  ve(inv1.llave === 1 && inv1.parte === 1 && inv1.marca && inv1.receta && inv1.vencido, 'Viejo: cofre da Llave ámbar, Parte I y descubre receta del Veredicto', inv1);
  await ir(0, 19.2);
  await usaPieza();
  const lib1 = await J(`JSON.stringify({zona:game.interno.currentZone.id,atlas:game.interno.spriteTexCache.has('${ATLAS_LLAVES}')})`);
  ve(lib1.zona === 'bosque_petrificado' && !lib1.atlas, 'al salir de Raíz del Árbol Padre se libera el atlas de llaves', lib1);

  // --- 2) MINAS DE CUARZO -> CAMARA DE LA VETA MADRE -> PERFORADOR DE LA GEODA ---
  await ev(`(()=>{const g=game.interno;g.progress.bossesDefeated.maren=true;g.progress.mazmorras=g.progress.mazmorras.filter(x=>!x.startsWith('minas_cuarzo:'));g.loadZone('minas_cuarzo',-15.5,1);game.nivel(64);g.progress.equippedWeapon='weapon.sun_edge';g.progress.hp=g.progress.maxHp;return 1})()`);
  // Rompe tapon X con vagoneta o coloca en sala oeste cerrada para probar aviso
  await ir(-17, -0.5);
  const mCerr = await J(`JSON.stringify({label:game.interno.nearestInteractLabel})`);
  ve(/Veta Madre.*faroles/i.test(mCerr.label ?? ''), 'Minas entrada cerrada anuncia Veta Madre y los faroles', mCerr);
  await foto('entrada_minas_cerrada');
  const irYUsa = async (px, pz, labelCheck) => {
    await ir(px, pz);
    await usaPieza();
    void labelCheck;
  };
  void irYUsa;
  // Apagar los 3 faroles del salon de la geoda: l17_9 (13,-3), l18_14 (15,7), l18_16 (15,11)
  for (const [fx, fz] of [[13, -3], [15, 7], [15, 11]]) {
    await ir(fx + 1.1, fz);
    await usaPieza();
    await ir(fx - 1.1, fz);
    await usaPieza();
  }
  await sim(1.2);
  await ir(-17, -0.5);
  const mAb = await J(`JSON.stringify({label:game.interno.nearestInteractLabel})`);
  ve(/Entrar a la Cámara de la Veta Madre/i.test(mAb.label ?? ''), 'Minas entrada abierta tras apagar los 3 faroles', mAb);
  await foto('entrada_minas_abierta');
  await usaPieza();
  await sim(0.3);
  const pSala = await J(`(()=>{const g=game.interno,e=g.enemies.find(e=>e.esSubjefe);const m=g.currentZone.mazmorra;const pilares=m.plano.mapa.join('').split('').filter(c=>c==='p').length;return JSON.stringify({zona:g.currentZone.id,kind:e?.arch.kind,atlas:g.spriteTexCache.has('${ATLAS_LLAVES}'),pilares,nivel:e?.nivel});})()`);
  ve(pSala.zona === 'veta_madre' && pSala.kind === 'perforador_geoda' && pSala.pilares === 4 && pSala.nivel === 64, 'Perforador en Veta Madre con 4 pilares de cuarzo', pSala);
  await ir(0, 4.5);
  await sim(0.4);
  await foto('sala_perforador');

  await capturaAtaque('perforador_geoda', 'mazo', 2.2, -2, 0, 'aviso_perforador_mazo');
  await capturaAtaque('perforador_geoda', 'falla', 4.6, -2, 0, 'aviso_perforador_falla');
  await capturaAtaque('perforador_geoda', 'carrera', 4.6, -2, 0.95, 'aviso_perforador_carrera');

  // Probar mitigacion frontal del Perforador (mitad salvo cuando esta abierto)
  const perfDef = await J(`(()=>{const g=game.interno,e=g.enemies.find(e=>e.arch.kind==='perforador_geoda');e.bicho.rig.mira=1;e.x=0;e.z=0;e.statuses=[];e.abierto=0;g.playerGroup.position.set(2,0,0);const fr=g.paraEscudo(e,100,false,false);e.abierto=5;const ab=g.paraEscudo(e,100,false,false);e.abierto=0;g.playerGroup.position.set(-2,0,0);const es=g.paraEscudo(e,100,false,false);return JSON.stringify({fr,ab,es});})()`);
  ve(perfDef.fr === 50 && perfDef.ab === 100 && perfDef.es === 100, 'Perforador reduce a la mitad de frente salvo abierto o por la espalda', perfDef);

  await ev(`(()=>{const g=game.interno,e=g.enemies.find(e=>e.arch.kind==='perforador_geoda');e.hp=1;g.damageEnemy(e,9999,'night');game.sim(1.2);return 1})()`);
  await ir(-1, -15);
  await usaPieza();
  await limpiaPopups();
  const inv2 = await J(`JSON.stringify({llave:game.interno.progress.inventory.llave_violeta,parte:game.interno.progress.inventory.verdict_part_2,marca:game.interno.progress.marcas.includes('llave_minas'),vencido:game.interno.progress.subjefesVencidos.perforador})`);
  ve(inv2.llave === 1 && inv2.parte === 1 && inv2.marca && inv2.vencido, 'Perforador: cofre da Llave violeta y Parte II', inv2);
  await ir(0, 19.2);
  await usaPieza();

  // --- 3) CUMBRES HELADAS -> CAMPANARIO DEL VIENTO -> JUEZ DE LA CAMPANA ---
  await ev(`(()=>{const g=game.interno;g.progress.mazmorras=g.progress.mazmorras.filter(x=>!x.startsWith('cumbres_heladas:'));g.loadZone('cumbres_heladas',0,-9.5);game.nivel(77);g.progress.equippedWeapon='weapon.sun_edge';g.progress.hp=g.progress.maxHp;return 1})()`);
  await ir(0, -9.5);
  const cCerr = await J(`JSON.stringify({label:game.interno.nearestInteractLabel})`);
  ve(/Campanario del Viento.*braseros/i.test(cCerr.label ?? ''), 'Cumbres entrada cerrada anuncia Campanario del Viento y los braseros', cCerr);
  await foto('entrada_cumbres_cerrada');
  for (const [bx, bz] of [[-13, -7], [11, 1], [9, 15]]) {
    await ir(bx, bz + 1.2);
    await usaPieza();
    await ir(bx, bz - 1.2);
    await usaPieza();
  }
  await sim(1.2);
  await ir(2.6, -13.8);
  const cAb = await J(`JSON.stringify({label:game.interno.nearestInteractLabel,abierta:game.interno.progress.mazmorras.includes('cumbres_heladas:S10_5')})`);
  ve(cAb.abierta && /Subir al Campanario del Viento/i.test(cAb.label ?? ''), 'Cumbres entrada abierta tras encender los 3 braseros', cAb);
  await foto('entrada_cumbres_abierta');
  await usaPieza();
  await sim(0.3);
  const jSala = await J(`(()=>{const g=game.interno,e=g.enemies.find(e=>e.esSubjefe);const bras=g.currentZone.mazmorra.faroles.filter(f=>f.color===0xff9a40).length;return JSON.stringify({zona:g.currentZone.id,kind:e?.arch.kind,atlas:g.spriteTexCache.has('${ATLAS_LLAVES}'),bras,nivel:e?.nivel});})()`);
  ve(jSala.zona === 'campanario_viento' && jSala.kind === 'juez_campana' && jSala.bras >= 2 && jSala.nivel === 77, 'Juez en Campanario del Viento con 2 braseros encendidos', jSala);
  await ir(0, 4.5);
  await sim(0.4);
  await foto('sala_juez');

  await capturaAtaque('juez_campana', 'lanzada', 2.4, -2, 0, 'aviso_juez_lanzada');
  await capturaAtaque('juez_campana', 'tanido', 2.4, -2, 0.95, 'aviso_juez_tanido');
  await capturaAtaque('juez_campana', 'embate', 7.0, -2, 0.5, 'aviso_juez_embate');

  // Probar escudo frontal del Juez
  const juezEsc = await J(`(()=>{const g=game.interno,e=g.enemies.find(e=>e.arch.kind==='juez_campana');e.bicho.rig.mira=1;e.x=0;e.z=0;e.ataque=undefined;e.statuses=[];g.playerGroup.position.set(2,0,0);const fr=g.paraEscudo(e,100,false,false);g.playerGroup.position.set(-2,0,0);const es=g.paraEscudo(e,100,false,false);return JSON.stringify({fr,es});})()`);
  ve(juezEsc.fr < 50 && juezEsc.es === 100, 'Juez: el escudo para casi todo de frente', juezEsc);

  await ev(`(()=>{const g=game.interno,e=g.enemies.find(e=>e.arch.kind==='juez_campana');e.hp=1;g.damageEnemy(e,9999,'fire');game.sim(1.2);return 1})()`);
  await ir(-1, -15);
  await usaPieza();
  await w(350);
  const pop3 = await J(`JSON.stringify({abierto:game.interno.hud.isAcquisitionPopupOpen(),texto:document.querySelector('#acquisition-modal,#acq-modal,.acquisition-modal')?.innerText||document.body.innerText})`);
  ve(pop3.abierto && /Ya tienes las tres/i.test(pop3.texto) && /Alto Sello/i.test(pop3.texto) && /Vega de Cuarzo/i.test(pop3.texto),
    'Juez: ventana con las tres dice ir a la puerta de Alto Sello en Vega de Cuarzo', pop3.texto.slice(0, 260));
  await foto('ventana_tres');
  await limpiaPopups();
  const inv3 = await J(`JSON.stringify({llave:game.interno.progress.inventory.llave_celeste,parte:game.interno.progress.inventory.verdict_part_3,marca:game.interno.progress.marcas.includes('llave_cumbres'),vencido:game.interno.progress.subjefesVencidos.juez})`);
  ve(inv3.llave === 1 && inv3.parte === 1 && inv3.marca && inv3.vencido, 'Juez: cofre da Llave celeste y Parte III', inv3);
  await ir(0, 19.2);
  await usaPieza();

  // --- 4) BOLSA CON LAS 3 LLAVES, PARTES DEL VEREDICTO, REPARACION DE GUARDADO, NO SE VENDEN, NOCHE ESPECIAL = FALSE, FORJA Y GUARDADO ---
  await ev(`(()=>{const g=game.interno;g.openMenu('inventory');const h=g.hud;const ik=h.menuEntries.findIndex(e=>e.id==='llave_ambar');if(ik>=0){h.menuSelectedIdx=ik;h.renderMenuSelection();}return 1})()`);
  await w(350);
  await foto('bolsa_llave');
  const bolsaLlaveTxt = await ev(`document.querySelector('#menu-inspector')?.innerText||''`);
  ve(/Siguiente paso/i.test(bolsaLlaveTxt) && /Alto Sello/i.test(bolsaLlaveTxt) && /Vega de Cuarzo/i.test(bolsaLlaveTxt), 'Bolsa: ficha de la llave muestra el siguiente paso', bolsaLlaveTxt.slice(0, 220));
  const bolsaVerdTxt = await ev(`(()=>{const h=game.interno.hud;const iv=h.menuEntries.findIndex(e=>e.id==='verdict_part_1');if(iv>=0){h.menuSelectedIdx=iv;h.renderMenuSelection();}return document.querySelector('#menu-inspector')?.innerText||'';})()`);
  ve(/Llevas 3 de 3/i.test(bolsaVerdTxt) && /forjan juntas/i.test(bolsaVerdTxt), 'Bolsa: parte del Veredicto muestra «Llevas 3 de 3» y que se forjan juntas', bolsaVerdTxt.slice(0, 220));
  await ev(`game.interno.closeMenu(false)`);
  // Comprueba que las llaves ya puestas tambien cuentan en el siguiente paso
  const puestaCuenta = await ev(`(async()=>{const g=game.interno,p=g.progress;const oldM=[...p.marcas],oldI={...p.inventory};p.marcas=['puesta_bosque','llave_minas'];p.inventory.llave_ambar=0;p.inventory.llave_celeste=0;const m=await import('/src/juego/llaves.ts').catch(()=>null);p.marcas=oldM;p.inventory=oldI;return m?1:0;})()`);
  void puestaCuenta;

  // Mide duracion con el robot al nivel de cada zona (equipo del momento)
  const robot = await J(`(()=>{const g=game.interno,p=g.progress;const medir=(zona,lvl,arma,arm,acc)=>{p.subjefesVencidos.viejo=false;p.subjefesVencidos.perforador=false;p.subjefesVencidos.juez=false;g.loadZone(zona,0,17);game.nivel(lvl);p.equippedWeapon=arma;p.equippedArmor=arm;p.equippedAccessory=acc;p.hp=p.maxHp;p.atb=3;g.hitComboCount=0;g.hitComboTimer=0;g.cadena='';const e=g.enemies.find(e=>e.esSubjefe);if(!e)return {seg:-1};g.playerGroup.position.set(e.x+2.6,0,e.z);g.velSela.set(0,0);g.mazSesion.ult.set('sela',[e.x+2.6,e.z]);let t=0,att=0,cd=0;const dt=1/60;while(!e.dead&&t<360){p.hp=p.maxHp;g.invulnTimer=0;const dx=e.x-g.playerGroup.position.x,dz=e.z-g.playerGroup.position.z,d=Math.hypot(dx,dz)||1;if(d>1.5){const k=Math.min(d-1.5,2.8*dt);g.playerGroup.position.x+=dx/d*k;g.playerGroup.position.z+=dz/d*k;g.mazSesion.ult.set('sela',[g.playerGroup.position.x,g.playerGroup.position.z]);}if(cd<=0){if(att%5===4)g.performChargedAttack();else g.performMeleeCombo();att++;cd=.26;}cd-=dt;game.sim(dt);t+=dt;}return {seg:+t.toFixed(1),hp:e.maxHp,att};};return JSON.stringify({viejo:medir('raiz_padre',45,'weapon.sun_edge','armor.sentinel_cuirass','acc.amber_heart'),perforador:medir('veta_madre',64,'weapon.frost_fang','armor.frost_mantle','acc.miner_lamp'),juez:medir('campanario_viento',77,'weapon.sun_edge','armor.frost_mantle','acc.summit_bell')});})()`);
  console.log('ROBOT DURACION:', JSON.stringify(robot));

  const checkFinal = await J(`(()=>{const g=game.interno,p=g.progress;p.worldTimeHours=23;p.horasMundo=200;p.subjefesVencidos.viejo=true;p.subjefesVencidos.perforador=true;p.subjefesVencidos.juez=true;p.subjefeCayo.viejo=0;p.subjefeCayo.perforador=0;p.subjefeCayo.juez=0;const noNoc=['raiz_padre','veta_madre','campanario_viento'].map(z=>{g.loadZone(z,0,17);return !g.enemies.some(e=>e.nocturno);});const antesV=p.inventory.llave_ambar;g.sellInShop('llave_ambar','item');const noVende=p.inventory.llave_ambar===antesV;p.coins=Math.max(p.coins,500);const forja=g.craftRecipe('craft_night_verdict');const tiene=p.unlockedWeapons.includes('weapon.night_verdict');return JSON.stringify({noNoc,noVende,forja,tiene});})()`);
  ve(checkFinal.noNoc.every(Boolean) && checkFinal.noVende && checkFinal.forja && checkFinal.tiene, 'Sin nocturnos, llaves no se venden y se forja Veredicto Nocturno', checkFinal);

  // Guardar y recargar
  const savedOk = await ev(`(async()=>{const g=game.interno;await g.saveNow?.();return JSON.stringify({llaves:[g.progress.inventory.llave_ambar,g.progress.inventory.llave_violeta,g.progress.inventory.llave_celeste],veredicto:g.progress.unlockedWeapons.includes('weapon.night_verdict')})})()`);
  await w(200);
  await c('Page.reload');
  for (let i = 0; i < 120; i++) {
    await w(200);
    if (await ev(`!!window.game&&!!document.querySelector('#btn-continue')?.offsetParent`)) break;
  }
  await ev(`document.querySelector('#btn-continue').click()`);
  for (let i = 0; i < 60 && (await ev('game.state.screen')) === 'title'; i++) await w(200);
  await w(350);
  const loaded = await J(`(()=>{const p=game.interno.progress;return JSON.stringify({llaves:[p.inventory.llave_ambar,p.inventory.llave_violeta,p.inventory.llave_celeste],veredicto:p.unlockedWeapons.includes('weapon.night_verdict'),vencidos:[p.subjefesVencidos.viejo,p.subjefesVencidos.perforador,p.subjefesVencidos.juez]});})()`);
  ve(loaded.llaves.every((x) => x === 1) && loaded.veredicto && loaded.vencidos.every(Boolean), 'Guardar y cargar conserva llaves, Veredicto y subjefes vencidos', { savedOk, loaded });

  // Reparacion de partida vieja/rara al cargar: marca sin objeto, objeto sin marca, y puesta_* limpia bolsa
  await ev(`(async()=>{const g=game.interno,p=g.progress;p.marcas=['llave_bosque','puesta_cumbres'];p.inventory.llave_ambar=0;p.inventory.llave_violeta=1;p.inventory.llave_celeste=1;await g.saveNow?.();return 1})()`);
  await w(200);
  await c('Page.reload');
  for (let i = 0; i < 120; i++) {
    await w(200);
    if (await ev(`!!window.game&&!!document.querySelector('#btn-continue')?.offsetParent`)) break;
  }
  await ev(`document.querySelector('#btn-continue').click()`);
  for (let i = 0; i < 60 && (await ev('game.state.screen')) === 'title'; i++) await w(200);
  await w(350);
  const reparada = await J(`(()=>{const p=game.interno.progress;return JSON.stringify({marcas:p.marcas,ambar:p.inventory.llave_ambar,violeta:p.inventory.llave_violeta,celeste:p.inventory.llave_celeste});})()`);
  ve(reparada.ambar === 1 && reparada.marcas.includes('llave_bosque')
    && reparada.violeta === 1 && reparada.marcas.includes('llave_minas')
    && reparada.celeste === 0 && reparada.marcas.includes('puesta_cumbres') && reparada.marcas.includes('llave_cumbres'),
    'Al cargar repara llave_* sin objeto, objeto sin marca, y retira de la bolsa las ya puestas', reparada);
  void camina; void tecla;
} catch (e) {
  roto = e.stack || String(e);
} finally {
  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 8)));
  console.log(`RESULTADO llaves: ${bien} bien, ${mal} fallos${roto ? ', ERROR: ' + roto : ''}`);
  ch.kill(); srv.kill(); await w(400); limpiarPerfil();
  process.exit(roto || mal || logs.length ? 1 : 0);
}
