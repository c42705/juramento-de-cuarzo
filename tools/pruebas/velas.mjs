// Prueba de la Abadesa, las tres velas de la vigilia, la página del Libro del Sello y la Esquirla en dos mitades.
// Capturas en .pruebas/abadesa/: velas apagadas, velas encendidas y diálogo con retrato.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/velas.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas/abadesa', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(O, { recursive: true });
const PW = 8900 + process.pid % 200, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);

let id = 0, bien = 0, mal = 0; const pend = {}, logs = [];
const ok = (titulo, pass, detalle = '') => { pass ? bien++ : mal++; console.log(`[${pass ? ' ok ' : 'FALLO'}] ${titulo} -> ${typeof detalle === 'string' ? detalle : JSON.stringify(detalle)}`); };

try {
  let t; for (let i = 0; i < 80 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) pend[d.id]?.(d);
    else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260));
    else if (d.method == 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200));
  };
  const ev = async (e) => {
    const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(e.slice(0, 90) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 260));
    return r.result.result?.value;
  };
  const foto = async (nombre) => { await w(350); fs.writeFileSync(`${O}/${nombre}`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };

  await c('Runtime.enable'); await c('Page.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', {
    source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}`
  });

  const carga = async () => {
    await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
    for (let i = 0; i < 120; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  };
  const empezar = async (btn = '#btn-start') => {
    await carga();
    await ev(`document.querySelector('${btn}').click()`);
    for (let i = 0; i < 60 && await ev('game.state.screen') == 'title'; i++) await w(200);
    await w(800);
    await ev(`(()=>{
      const g=game.interno;
      if(g.screen==='dialogue') g.closeDialogue(false);
      window.AV={
        g,
        limpia(){const z=g.currentZone;g.enemies=[];g.progress.bossesDefeated.centinela=true;g.progress.barreraVegaAbierta=true;},
        limpiaAvisos(){let n=0;while(g.hud.isAcquisitionPopupOpen()&&n++<10){g.hud.dismissAcquisitionPopup?.();if(g.hud.isAcquisitionPopupOpen())window.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',bubbles:true}));game.sim(0.1);} },
        irVega(opts={}){
          g.closeDialogue(false);g.closeMenu?.(false);
          const p=g.progress;
          p.marcas=[];p.misionesHechas=[];p.misionPasos={};p.journalNotes=[];
          p.coins=50;p.bossesDefeated={centinela:true,maren:false,rey_ciego:false};
          p.barreraVegaAbierta=true;
          p.inventory={...p.inventory,crystal_shard_main:0,shard_half_abadesa:0,shard_half_maren:0,pagina_libro_sello:0};
          Object.assign(p,opts);
          if(opts.inventory) p.inventory={...p.inventory,...opts.inventory};
          g.loadZone('vega_cuarzo',0,-16.2);g.enemies=[];g.screen='playing';
          game.sim(0.3);
        },
        usaEn(x,z){g.playerGroup.position.set(x,0,z);g.updateProximityPrompts();const l=g.nearestInteractLabel;g.triggerInteract();game.sim(0.15);return l;},
        habla(...opciones){
          const vistos=[];
          for(let n=0;n<60&&g.screen==='dialogue';n++){
            if(vistos.at(-1)!==g.activeDialogueId) vistos.push(g.activeDialogueId);
            const h=g.hud;
            if(h.dlgTyping||h.dlgLineIdx<h.dlgLines.length-1){h.handleDialogueAccept();game.sim(0.1);continue;}
            const bs=[...document.querySelectorAll('.dlg-choice-btn')].filter(b=>b.offsetParent);
            let idx=0;
            if(opciones.length){
              const i=bs.findIndex(b=>opciones.some(o=>b.innerText.includes(o)));
              if(i>=0) idx=i;
            }
            if(bs[idx]){ const prev=g.hud.dlgLockoutTimer; g.hud.dlgLockoutTimer=0; bs[idx].click(); g.hud.dlgLockoutTimer=prev; }
            else g.handleDialogueChoice(idx);
            game.sim(0.15);this.limpiaAvisos();
          }
          return vistos;
        },
        vela(id){
          const v=g.currentZone.interactables.find(i=>i.id==='vela_'+id);
          if(!v) return 'ya';
          return this.usaEn(v.x,v.z+0.8);
        },
        pagina(){
          const pg=g.currentZone.interactables.find(i=>i.id==='pagina_libro_sello');
          if(!pg) return null;
          return this.usaEn(pg.x,pg.z+0.6);
        },
        abadesa(id='abadesa_vega'){
          const a=g.currentZone.interactables.find(i=>i.id===id);
          if(!a) return 'sin '+id;
          return this.usaEn(a.x,a.z+1.0);
        }
      };
    })()`);
  };

  await empezar('#btn-start');

  // 1. Abadesa con velas apagadas + captura + diálogo con retrato
  await ev(`AV.irVega()`);
  await w(3800);
  await ev(`(()=>{for(let i=0;i<12;i++)AV.g.hud.tickToast(1);})()`);
  await w(300);
  await foto('01_velas_apagadas.png');
  const posCheck = await ev(`JSON.stringify((()=>{const z=AV.g.currentZone,a=z.interactables.find(i=>i.id==='abadesa_vega'),vs=z.interactables.filter(i=>i.accion==='vela_vigilia'),puerta=z.portals.find(p=>p.targetZone==='alto_sello');return {abadesa:[a?.x,a?.z],velas:vs.map(v=>[v.id,v.x,v.z]),puerta:[puerta?.x,puerta?.z],hayMarenRevel:JSON.stringify(AV.g.progress.marcas)}})())`);
  const parsedPos = JSON.parse(posCheck);
  ok('Abadesa y 3 velas delante del muro sin tapar la puerta', Boolean(parsedPos.abadesa[0] && parsedPos.velas.length === 3 && parsedPos.velas.every(([, x, z]) => z > -19.5 && Math.hypot(x - parsedPos.abadesa[0], z - parsedPos.abadesa[1]) < 12)), posCheck);
  const sinVelasPuerta = await ev(`(()=>{const g=AV.g;for(let i=0;i<10;i++)g.hud.tickToast(1);g.hud.toastQueue&&(g.hud.toastQueue.length=0);g.playerGroup.position.set(0,0,-18.8);g.updateProximityPrompts();const orig=g.hud.toast.bind(g.hud);let last='';g.hud.toast=(m,...r)=>{last=m;return orig(m,...r);};g.nearestInteractAction?.();g.hud.toast=orig;return last;})()`);
  ok('Puerta cerrada sin mitades ni llaves', /sigue cerrado.*Esquirla del Sello y 3 llaves/i.test(sinVelasPuerta), sinVelasPuerta);

  await ev(`AV.abadesa()`);
  await ev(`(()=>{const h=AV.g.hud;while(h.dlgTyping||h.dlgLineIdx<h.dlgLines.length-1){h.handleDialogueAccept();game.sim(0.05);}})()`);
  await w(400);
  await foto('02_dialogo_retrato.png');
  const portraitSrc = await ev(`document.querySelector('#dlg-portrait-right-img')?.getAttribute('src')||''`);
  ok('Diálogo muestra retrato de la Abadesa', portraitSrc.includes('portrait_abadesa.png'), portraitSrc);
  const antesEncargo = await ev(`JSON.stringify(AV.habla('¿Necesitas algo?','Las enciendo'))`);
  ok('Saludo lleva a pedir velas sin revelar a Maren ni el pozo', !antesEncargo.includes('abadesa_revelacion') && (await ev(`AV.g.progress.marcas.includes('velas_pedidas')`)), antesEncargo);

  // 2. Caso LEER la página + orden Abadesa ANTES que Maren
  await ev(`AV.vela('este');`);
  ok('1ª vela encendida, aún no cae la página', !(await ev(`AV.g.progress.marcas.includes('pagina_aparecio')`)));
  await ev(`AV.vela('sur');`);
  ok('2ª vela encendida (cualquier orden): aparece la página', await ev(`AV.g.progress.marcas.includes('pagina_aparecio') && AV.g.currentZone.interactables.some(i=>i.id==='pagina_libro_sello')`));
  await ev(`AV.pagina();`);
  const nodosLeer = await ev(`JSON.stringify(AV.habla('Leerla','Guardarla'))`);
  ok('Leerla: conserva página y la anota literal en bitácora', await ev(`AV.g.progress.inventory.pagina_libro_sello===1 && AV.g.progress.marcas.includes('pagina_leida') && AV.g.progress.journalNotes.some(n=>n.includes('Año 1421')&&n.includes('colateral de pago')&&n.includes('Cuenta cerrada'))`), nodosLeer);

  await ev(`AV.vela('oeste');`);
  await w(500);
  await foto('03_velas_encendidas.png');
  ok('3ª vela encendida: marca velas_todas', await ev(`AV.g.progress.marcas.includes('velas_todas')`));
  await ev(`AV.abadesa();`);
  const nodosMitad = await ev(`JSON.stringify(AV.habla('Recibir su mitad','Escuchar las pistas','Marcharse'))`);
  ok('Entrega mitad de la Abadesa y da pistas (sin pedir página ya leída)', await ev(`AV.g.progress.inventory.shard_half_abadesa===1 && AV.g.progress.misionesHechas.includes('sq_velas') && AV.g.progress.marcas.includes('abadesa_pistas')`) && !nodosMitad.includes('abadesa_pagina_opcion') && nodosMitad.includes('abadesa_pistas_maren'), nodosMitad);

  // Con las 3 llaves colocadas en la puerta, el portal dice exactamente que falta la mitad de Maren
  await ev(`(()=>{const g=AV.g;g.progress.marcas.push('llave_bosque','llave_minas','llave_cumbres');g.playerGroup.position.set(0,0,-17.8);g.updateProximityPrompts();g.nearestInteractAction?.();game.sim(0.5);window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));game.sim(0.2);})()`);
  const faltaMarenTxt = await ev(`(()=>{const g=AV.g;g.playerGroup.position.set(0,0,-19.6);g.updateProximityPrompts();const orig=g.hud.toast.bind(g.hud);let last='';g.hud.toast=(m,...r)=>{last=m;return orig(m,...r);};g.nearestInteractAction?.();g.hud.toast=orig;return last;})()`);
  ok('Puerta cerrada dice literalmente que falta la mitad de Maren', faltaMarenTxt === 'El sello de Alto Sello rechaza tu paso. Te falta la mitad de la Esquirla que guarda Maren en el fondo de la Sima.', faltaMarenTxt);

  // Conseguir mitad de Maren tras la de la Abadesa -> se unen solas
  await ev(`(()=>{const g=AV.g;g.spawnBossDropMesh({id:'drop_maren_t',custodian:'maren',zone:'vega_cuarzo',x:0,z:-15,label:'maren',colorHex:0x72e8ff,itemIds:['shard_half_maren']});g.progress.pendingBossDrops.push(g.liveBossDrops[0].drop);g.collectBossDrop(g.liveBossDrops[0].drop);AV.limpiaAvisos();})()`);
  ok('Orden Abadesa -> Maren: se unen solas en crystal_shard_main', await ev(`AV.g.progress.inventory.crystal_shard_main===1 && AV.g.progress.inventory.shard_half_maren===0 && AV.g.progress.inventory.shard_half_abadesa===0`));

  // Bitácora con las 4 pistas y tachado
  const pistasCheck = await ev(`(()=>{const p=AV.g.progress;p.marcas.push('llave_bosque');AV.g.openMenu('journal');const h=AV.g.hud;const i=h.menuEntries.findIndex(e=>e.id==='abadesa_pistas_lista');if(i<0)return {ok:false};h.menuSelectedIdx=i;h.renderMenuSelection();const html=document.querySelector('#menu-inspector')?.innerHTML||'';AV.g.closeMenu(false);return {ok:true,html};})()`);
  ok('Bitácora muestra las 4 pistas y tacha las obtenidas', pistasCheck.ok && ['Mitad de Maren', 'Pieza del Bosque', 'Pieza de las Minas', 'Pieza de las Cumbres'].every((t) => pistasCheck.html.includes(t)) && pistasCheck.html.includes('line-through'), pistasCheck.html.slice(0, 180));

  // 3. Caso GUARDAR SIN LEER -> DEVOLVER (120 monedas) + orden Maren ANTES que Abadesa
  await ev(`AV.irVega({coins:10,bossesDefeated:{centinela:true,maren:true,rey_ciego:false},inventory:{shard_half_maren:1,crystal_shard_main:0,shard_half_abadesa:0,pagina_libro_sello:0}})`);
  // Con las 3 llaves colocadas en la puerta, el portal dice exactamente que falta la mitad de la Abadesa
  await ev(`(()=>{const g=AV.g;g.progress.marcas.push('llave_bosque','llave_minas','llave_cumbres');g.playerGroup.position.set(0,0,-17.8);g.updateProximityPrompts();g.nearestInteractAction?.();game.sim(0.5);window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));game.sim(0.2);})()`);
  const faltaAbadesaTxt = await ev(`(()=>{const g=AV.g;g.playerGroup.position.set(0,0,-19.6);g.updateProximityPrompts();const orig=g.hud.toast.bind(g.hud);let last='';g.hud.toast=(m,...r)=>{last=m;return orig(m,...r);};g.nearestInteractAction?.();g.hud.toast=orig;return last;})()`);
  ok('Puerta cerrada dice literalmente que falta la mitad de la Abadesa', faltaAbadesaTxt === 'El sello de Alto Sello rechaza tu paso. Te falta la mitad de la Esquirla que guarda la Abadesa en Vega de Cuarzo.', faltaAbadesaTxt);

  await ev(`AV.vela('oeste');AV.vela('este');AV.pagina();AV.habla('Guardarla sin leer');AV.vela('sur');AV.abadesa();`);
  const nodosDevolver = await ev(`JSON.stringify(AV.habla('Devolver la página','Entregarla sin leer','Continuar','Recibir su mitad','Escuchar las pistas','Marcharse'))`);
  ok('Devolver página: quita hoja y da +120 monedas', await ev(`AV.g.progress.coins===130 && AV.g.progress.inventory.pagina_libro_sello===0 && AV.g.progress.marcas.includes('pagina_entregada')`), nodosDevolver);
  ok('La Abadesa avisa antes de recibir la hoja sin leer', nodosDevolver.includes('abadesa_pagina_aviso') && (await ev(`!AV.g.progress.marcas.includes('pagina_leida')`)), nodosDevolver);
  ok('Orden Maren -> Abadesa: variante pistas_unir y Esquirla unida', nodosDevolver.includes('abadesa_pistas_unir') && (await ev(`AV.g.progress.inventory.crystal_shard_main===1`)), nodosDevolver);

  // 3b. Tras el aviso, leerla primero: conserva la hoja y el Final I sigue abierto
  await ev(`AV.irVega({coins:10})`);
  await ev(`AV.vela('sur');AV.vela('oeste');AV.pagina();AV.habla('Guardarla sin leer');AV.vela('este');AV.abadesa();`);
  const nodosAviso = await ev(`JSON.stringify(AV.habla('Devolver la página','Leerla primero','Marcharse'))`);
  ok('Tras el aviso, «Leerla primero» conserva la hoja y la da por leída', nodosAviso.includes('abadesa_pagina_quedarse') && (await ev(`AV.g.progress.coins===10 && AV.g.progress.inventory.pagina_libro_sello===1 && AV.g.progress.marcas.includes('pagina_leida') && !AV.g.progress.marcas.includes('pagina_entregada')`)), nodosAviso);

  // 4. Caso GUARDAR SIN LEER -> QUEDÁRTELA
  await ev(`AV.irVega({coins:0})`);
  await ev(`AV.vela('sur');AV.vela('oeste');AV.pagina();AV.habla('Guardarla sin leer');AV.vela('este');AV.abadesa();`);
  const nodosQuedarse = await ev(`JSON.stringify(AV.habla('Quedártela','Continuar','Recibir su mitad','Escuchar las pistas','Marcharse'))`);
  ok('Quedártela: mantiene página y la anota literal en bitácora', await ev(`AV.g.progress.coins===0 && AV.g.progress.inventory.pagina_libro_sello===1 && AV.g.progress.marcas.includes('pagina_leida') && AV.g.progress.journalNotes.some(n=>n.includes('Año 1421'))`), nodosQuedarse);

  // 5. Caso NO RECOGER la página -> misión termina igual
  await ev(`AV.irVega()`);
  await ev(`AV.vela('oeste');AV.vela('sur');AV.vela('este');AV.abadesa();AV.habla('Recibir su mitad','Escuchar las pistas','Marcharse');`);
  ok('Sin recoger la página, la misión termina igual y entrega su mitad', await ev(`AV.g.progress.inventory.shard_half_abadesa===1 && AV.g.progress.misionesHechas.includes('sq_velas')`));

  // 6. Caso RECHAZAR la mitad y volver a por ella
  await ev(`AV.irVega()`);
  await ev(`AV.vela('oeste');AV.vela('sur');AV.vela('este');AV.abadesa();`);
  const nodosRechazo = await ev(`JSON.stringify(AV.habla('¿Qué es la Esquirla?','Dejarla en la abadía','Marcharse'))`);
  ok('Rechazar la mitad deja la marca y no entrega la Esquirla', nodosRechazo.includes('abadesa_rechazo') && (await ev(`AV.g.progress.marcas.includes('abadesa_rechazada') && AV.g.progress.inventory.shard_half_abadesa===0`)), nodosRechazo);
  await ev(`AV.abadesa();AV.habla('Recibir su mitad','Escuchar las pistas','Marcharse');`);
  ok('Volver tras rechazar permite recibir su mitad', await ev(`AV.g.progress.inventory.shard_half_abadesa===1 && AV.g.progress.misionesHechas.includes('sq_velas')`));

  // 7. Partida vieja con crystal_shard_main: la conserva, no ofrece mitad, sí velas/página/pistas
  await ev(`AV.irVega({inventory:{crystal_shard_main:1,shard_half_abadesa:0,shard_half_maren:0}})`);
  await ev(`AV.vela('oeste');AV.vela('este');AV.vela('sur');AV.abadesa();`);
  const nodosVieja = await ev(`JSON.stringify(AV.habla('Marcharse'))`);
  ok('Partida vieja conserva crystal_shard_main y recibe pistas sin otra mitad', nodosVieja.includes('abadesa_pistas_vieja') && (await ev(`AV.g.progress.inventory.crystal_shard_main===1 && AV.g.progress.inventory.shard_half_abadesa===0 && AV.g.progress.misionesHechas.includes('sq_velas')`)), nodosVieja);

  // 8. Tras caer el Rey Ciego: Abadesa desaparece de Vega y sale en Alto Sello (-6, 15) con revelación fila 8
  await ev(`(()=>{const p=AV.g.progress;p.bossesDefeated.rey_ciego=true;AV.g.loadZone('vega_cuarzo',0,-16);})()`);
  const enVegaDespues = await ev(`AV.g.currentZone.interactables.some(i=>i.id==='abadesa_vega')`);
  await ev(`AV.g.loadZone('alto_sello',0,15)`);
  const enAlto = await ev(`JSON.stringify(AV.g.currentZone.interactables.find(i=>i.id==='abadesa'))`);
  const lineaRow8 = await ev(`(()=>{const g=AV.g;g.playerGroup.position.set(-6.4,0,15.0);g.updateProximityPrompts();g.triggerInteract();game.sim(0.15);return AV.g.hud.dlgLines.map(l=>l.text).join(' ');})()`);
  ok('Tras el Rey Ciego, Abadesa pasa a Alto Sello (-6,15) con revelación (fila 8)', !enVegaDespues && JSON.parse(enAlto).x === -6 && JSON.parse(enAlto).z === 15 && lineaRow8.includes('arrancarle su mitad'), [enVegaDespues, enAlto, lineaRow8.slice(0, 120)]);

  // 9. Guardar a medias (2 velas encendidas, página en el suelo) y recargar
  await ev(`AV.irVega();AV.vela('oeste');AV.vela('este');game.sim(0.3);`);
  await ev(`(()=>{const p=AV.g.snapshotProgress();localStorage.setItem('juramento_cuarzo_save_v1',JSON.stringify(p));})()`);
  await w(300);
  await empezar('#btn-continue');
  const trasRecarga = await ev(`JSON.stringify({marcas:AV.g.progress.marcas,pagina:AV.g.currentZone.interactables.some(i=>i.id==='pagina_libro_sello'),velasApagadas:AV.g.currentZone.interactables.filter(i=>i.accion==='vela_vigilia').map(i=>i.id)})`);
  const pr = JSON.parse(trasRecarga);
  ok('Guardar a medias (2 velas): conserva velas encendidas y página en el suelo', pr.marcas.includes('vela_oeste') && pr.marcas.includes('vela_este') && pr.pagina && pr.velasApagadas.length === 1 && pr.velasApagadas[0] === 'vela_sur', trasRecarga);

  // 10. Migración: partida con Maren vencida sin Esquirla ni reliquia en suelo -> recibe shard_half_maren al cargar
  await ev(`(()=>{const p=AV.g.snapshotProgress();p.bossesDefeated.maren=true;p.pendingBossDrops=[];p.inventory.crystal_shard_main=0;p.inventory.shard_half_maren=0;p.inventory.shard_half_abadesa=0;localStorage.setItem('juramento_cuarzo_save_v1',JSON.stringify(p));})()`);
  await w(200);
  await empezar('#btn-continue');
  ok('Migración: Maren vencida sin Esquirla recibe shard_half_maren al cargar', await ev(`AV.g.progress.inventory.shard_half_maren===1`));

  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO velas: ${bien} bien, ${mal} fallos`);
} catch (e) {
  mal++;
  console.log('ERROR', e.message);
} finally {
  ch.kill(); srv.kill(); await w(400); limpiarPerfil();
  process.exit(mal || logs.length ? 1 : 0);
}
