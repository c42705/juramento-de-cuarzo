// Forja por recetas descubiertas, tienda de recetas, altar/cofres, guardado, partida vieja y ficha de material.
// Uso: PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/recetas.mjs
// Capturas: .pruebas/dia/oc/forja.png y .pruebas/dia/oc/ficha.png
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
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await carga('#btn-start');

  // 1. Partida nueva: 7 recetas iniciales (las 3 de siempre y las 4 baratas de estados)
  const iniciales = await ev(`JSON.stringify(game.interno.progress.discoveredRecipes)`);
  ve(JSON.stringify(JSON.parse(iniciales).slice().sort()) === JSON.stringify(['craft_antidote_t1', 'craft_balsamo_sal', 'craft_diapason_cuarzo', 'craft_potion_major_t1', 'craft_resina_templada', 'craft_vado_blade_t1', 'craft_venda_ceniza']), 'partida nueva con 7 recetas iniciales', iniciales);

  // 2. Receta oculta: no se forja ni muestra sus datos
  const oculta = await ev(`(()=>{
    const g=game.interno,p=g.progress;
    p.inventory.quartz_dust=30; p.inventory.cracked_bolt=6; p.inventory.elemental_catalyst=12; p.inventory.vein_core=4;
    for(let i=0;i<20&&p.coins<300;i++){p.inventory.vein_core=(p.inventory.vein_core||0)+1;g.sellInShop('vein_core','item');}
    const c0=p.coins; p.inventory.quartz_dust=10; p.inventory.elemental_catalyst=4;
    const antes=JSON.stringify([p.coins,p.inventory.quartz_dust,p.inventory.elemental_catalyst]);
    const r=g.craftRecipe('craft_crystal_splinter_t2');
    const igual=JSON.stringify([p.coins,p.inventory.quartz_dust,p.inventory.elemental_catalyst])===antes;
    g.openMenu('craft'); const h=g.hud;
    const i=h.menuEntries.findIndex(e=>e.id==='craft_crystal_splinter_t2');
    const e=h.menuEntries[i];
    const oculta=e&&e.name==='???'&&e.primaryDisabled===true&&!e.onPrimary&&!e.onTriangle;
    h.menuSelectedIdx=i; h.renderMenuSelection();
    return JSON.stringify({r,igual,oculta,desc:p.discoveredRecipes.includes('craft_crystal_splinter_t2'),coins:c0});
  })()`);
  const oOc = JSON.parse(oculta);
  ve(oOc.r === false && oOc.igual && !oOc.desc, 'no se puede forjar una receta oculta por codigo', oculta);
  ve(oOc.oculta, 'la receta oculta es una fila apagada ??? sin boton de forjar', oculta);
  await tecla('Enter', 'Enter', 13);
  ve(await ev(`(()=>{const p=game.interno.progress;return p.inventory.quartz_dust===10&&p.inventory.elemental_catalyst===4})()`), 'Intro sobre la receta oculta no forja');
  await ev(`game.interno.closeMenu(false)`);

  // 3. Comprar receta en tienda: precio = coinCost, cobra una vez y la descubre
  const tienda = await ev(`(()=>{
    const g=game.interno,p=g.progress;
    g.openShop('shop_vado');
    const h=g.hud; h.shopTab='buy'; h.shopSelectedIdx=0; h.refreshShopView();
    const nombres=()=>h.shopEntries.map(e=>e.name);
    const vado=nombres();
    g.openShop('shop_alto_sello'); h.shopTab='buy'; h.shopSelectedIdx=0; h.refreshShopView();
    const alto=nombres();
    g.openShop('shop_vado'); h.shopTab='buy'; h.shopSelectedIdx=0; h.refreshShopView();
    const i=h.shopEntries.findIndex(e=>e.id==='craft_crystal_splinter_t2');
    h.shopSelectedIdx=i; h.renderShopSelection();
    return JSON.stringify({vado,alto,i,coins:p.coins});
  })()`);
  const oT = JSON.parse(tienda);
  ve(oT.vado.some((n) => /Receta: Astilla de cristal/.test(n)) && oT.vado.some((n) => /Receta: Daga de Cuarzo/.test(n)) && !oT.vado.some((n) => /^Receta: .*Ascua/.test(n)), 'tienda de Vado vende Astilla de cristal y Daga de Cuarzo, no Ascua', oT.vado);
  ve(oT.alto.some((n) => /Receta: Ascua de resurrección/.test(n)), 'tienda de Alto Sello vende Ascua de Resurrección', oT.alto);
  const c0 = oT.coins;
  await tecla('Enter', 'Enter', 13);
  const trasCompra = await ev(`(()=>{const g=game.interno,p=g.progress;return JSON.stringify({coins:p.coins,desc:p.discoveredRecipes.includes('craft_crystal_splinter_t2'),toast:document.querySelector('#toast-banner').textContent,splinter:p.inventory.crystal_splinter})})()`);
  const oC = JSON.parse(trasCompra);
  ve(oC.coins === c0 - 80 && oC.desc, 'comprar receta cuesta 80 (coinCost) y la descubre', [c0, oC.coins]);
  ve(oC.toast === 'Receta: Astilla de cristal', 'aviso de receta descubierta con nombre real', oC.toast);
  await tecla('Enter', 'Enter', 13);
  ve(await ev(`game.interno.progress.coins`) === c0 - 80, 'comprar dos veces la misma receta no vuelve a cobrar');
  await ev(`game.interno.closeShop(false)`);

  // 4. Altar Helado (entrada al este del Sendero del Molino): braseros, oleadas y premio
  await ev(`game.teleport('altar_helado',0,17)`); await w(250);
  const altar = await ev(`(()=>{const g=game.interno,m=g.currentZone.mazmorra,ent=m.piezas.find(p=>p.tipo==='i'&&p.parte?.userData.entrada);
    g.playerGroup.position.set(ent.x,0,ent.z+0.7);g.updateProximityPrompts();g.triggerInteract();
    const pulsa=(x,z)=>{g.playerGroup.position.set(x,0,z+0.7);g.updateProximityPrompts();g.triggerInteract();};
    /* la llama se recoge en la entrada; las oleadas apagan braseros y hay que volver a encenderlos */
    const enciende=()=>{for(const q of m.piezas.filter(p=>p.tipo==='i'&&!p.parte?.userData.entrada&&!p.hecha)){pulsa(ent.x,ent.z);pulsa(q.x,q.z);}};enciende();
    /* tres oleadas y 40 s de deshielo; que los braseros duren o se apaguen lo comprueba altar.mjs */for(let v=0;v<400&&!g.altar.resuelto&&g.altar.deshielo<1;v++){g.progress.hp=9999;for(const k in g.altarSesion.braseros)g.altarSesion.braseros[k]=24;if(g.altarSesion.fase==='hielo')enciende();for(const e of g.enemies)if(!e.dead&&e.id.startsWith('altar_oleada_'))g.damageEnemy(e,99999,'fire');game.sim(.3);}
    const p=g.progress,sa=g.currentZone.interactables.find(i=>i.id==='shrine_frost_fang'),label=sa?.label;if(!g.altar.resuelto&&sa){g.playerGroup.position.set(sa.x??sa.position?.x,0,(sa.z??sa.position?.z)+1);g.updateProximityPrompts();g.triggerInteract();}const toast=document.querySelector('#toast-banner').textContent;while(g.hud.isAcquisitionPopupOpen())g.hud.dismissAcquisitionPopup();return JSON.stringify({altar:g.altar,fase:g.altarSesion.fase,label,arma:p.unlockedWeapons.includes('weapon.frost_fang'),receta:p.discoveredRecipes.includes('craft_ash_vest_t2'),toast})})()`);
  const oA = JSON.parse(altar);
  ve(oA.arma && oA.receta && oA.toast === 'Receta: Chaleco de ceniza', 'Altar Helado da Colmillo de Escarcha y receta Chaleco de ceniza', altar);

  // 5. Cofres de mazmorra de su tramo (sin quitar lo que ya daban)
  const casos = [
    ['cripta_ceniza', 'c3_10', 'craft_ember_ring_t3', 'Anillo de ascua'],
    ['capilla_escarcha', 'c11_18', 'craft_swift_boots_t3', 'Botas veloces'],
    ['claustro_juicio', 'c20_10', 'craft_vein_elixir_pack_t4', 'Poción mayor'],
    ['cumbres_heladas', 'c7_18', 'craft_mother_relic_t5', 'Ascua de resurrección'],
  ];
  for (const [zona, pieza, receta, nombre] of casos) {
    const r = await ev(`(async()=>{
      const g=game.interno,p=g.progress;
      g.loadZone('${zona}',0,0); await new Promise(r=>setTimeout(r,120));
      if(g.screen!=='playing'){g.closeMenu?.(false);g.closeShop?.(false);g.closeDialogue?.();g.screen='playing';}
      const m=g.currentZone.mazmorra; const pz=m&&m.piezas.find(q=>q.id==='${pieza}');
      if(!pz) return JSON.stringify({error:'sin pieza ${pieza}'});
      g.playerGroup.position.set(pz.x,0,pz.z);
      const antes={coins:p.coins,score:p.score,vein:p.inventory.vein_core||0,ember:p.inventory.resurrection_ember||0,eq:[...p.ownedEquipment]};
      g.updateProximityPrompts();
      const label=g.nearestInteractLabel;
      g.triggerInteract();
      const toast=document.querySelector('#toast-banner').textContent;
      while(g.hud.isAcquisitionPopupOpen()) g.hud.dismissAcquisitionPopup();
      const p2=g.progress;
      const conserva = p2.coins>=antes.coins && p2.score>antes.score && (p2.inventory.vein_core||0)>=antes.vein && (p2.inventory.resurrection_ember||0)>=antes.ember && ('${zona}'==='cripta_ceniza'?p2.ownedEquipment.includes('acc.ember_ring'):true) && ('${zona}'==='capilla_escarcha'?p2.ownedEquipment.includes('acc.swift_boots'):true);
      return JSON.stringify({label,abierto:p2.mazmorras.includes('${zona}:${pieza}'),receta:p2.discoveredRecipes.includes('${receta}'),toast,conserva});
    })()`);
    const o = JSON.parse(r);
    ve(o.abierto && o.receta && o.toast === `Receta: ${nombre}` && o.conserva, `cofre ${zona} (${pieza}) da su recompensa y la receta ${receta}`, r);
  }

  // 6. Guardar y recargar
  const antesGuardar = await ev(`(()=>{const g=game.interno;if(g.screen!=='playing'){g.screen='playing';}return JSON.stringify({desc:[...g.progress.discoveredRecipes].sort(),maz:[...g.progress.mazmorras].sort()})})()`);
  await ev(`window.dispatchEvent(new Event('pagehide'))`); await w(400);
  await carga('#btn-continue');
  const despuesGuardar = await ev(`(()=>{const g=game.interno;return JSON.stringify({desc:[...g.progress.discoveredRecipes].sort(),maz:[...g.progress.mazmorras].sort()})})()`);
  ve(antesGuardar === despuesGuardar, 'guardar y recargar conserva recetas descubiertas y cofres', despuesGuardar);

  // 7. Partida vieja sin discoveredRecipes: iniciales + posesiones + cofres abiertos + altar usado
  await ev(`(()=>{
    const g=game.interno, s=JSON.parse(JSON.stringify(g.progress));
    g.unsubAutoSave?.();
    delete s.discoveredRecipes;
    s.zone='vado_ceniza'; s.playerX=0; s.playerZ=5.5;
    s.unlockedWeapons=['weapon.cracked_sword','weapon.quartz_dagger','weapon.frost_fang'];
    s.equippedWeapon='weapon.cracked_sword'; s.equipos=[];
    s.ownedEquipment=['armor.marked_rags','acc.none']; s.equippedArmor='armor.marked_rags'; s.equippedAccessory='acc.none';
    s.bossesDefeated={centinela:false,maren:false,rey_ciego:false}; s.pendingBossDrops=[];
    s.mazmorras=['cripta_ceniza:c3_10'];
    s.discoveredRooms=['vado_ceniza']; s.unlockedFastTravelPois=['poi_vado_plaza'];
    s.inventory={potion_minor:3,antidote:2,crystal_splinter:1,resurrection_ember:1,quartz_dust:4,cracked_bolt:2};
    s.coins=0; s.level=1; s.xp=0;
    localStorage.setItem('juramento_cuarzo_save_v1', JSON.stringify(s));
  })()`);
  await carga('#btn-continue');
  const vieja = await ev(`JSON.stringify([...game.interno.progress.discoveredRecipes].sort())`);
  const esperadoVieja = ['craft_antidote_t1', 'craft_ash_vest_t2', 'craft_balsamo_sal', 'craft_diapason_cuarzo', 'craft_ember_ring_t3', 'craft_potion_major_t1', 'craft_quartz_dagger_t2', 'craft_resina_templada', 'craft_vado_blade_t1', 'craft_venda_ceniza'];
  ve(JSON.stringify(JSON.parse(vieja)) === JSON.stringify(esperadoVieja), 'partida vieja migra iniciales (tambien las nuevas) + arma poseida + altar + cofre abierto', vieja);

  // 8. Ficha con teclado (M), foco, capturas y materiales reales
  await ev(`(()=>{const g=game.interno,p=g.progress;
    p.discoveredRooms=['vado_ceniza','prados_ceniza'];
    p.unlockedFastTravelPois=['poi_vado_plaza'];
    g.loadZone('vado_ceniza',0,6);
    g.openMenu('craft');
    const h=g.hud; const i=h.menuEntries.findIndex(e=>e.id==='craft_potion_major_t1');
    h.menuSelectedIdx=i; h.renderMenuSelection();
  })()`);
  await w(200); await foto('forja');
  await tecla('KeyM', 'm', 77);
  const fichaK = await ev(`(()=>{const g=game.interno,h=g.hud,e=document.querySelector('#ficha-modal');
    const txt=e?e.innerText:'';
    return JSON.stringify({abierta:h.isFichaOpen(),visible:!!e&&e.classList.contains('visible'),mat:h.fichaMatIdx,
      monstruos:/Monstruos:/.test(txt),zonas:/Zonas:/.test(txt),cofres:/Cofres:/.test(txt),
      prados:txt.includes('Prados de Ceniza'),oculta:txt.includes('???'),cripta:txt.includes('Cripta de la Ceniza'),
      tiene:/Tienes \\d+/.test(txt),necesita:/Necesitas \\d+/.test(txt)})})()`);
  const oFK = JSON.parse(fichaK);
  ve(oFK.abierta && oFK.visible && oFK.monstruos && oFK.zonas && oFK.cofres && oFK.tiene && oFK.necesita, 'M abre la ficha con materiales, monstruos, zonas y cofres', fichaK);
  ve(oFK.prados && oFK.oculta && !oFK.cripta, 'ficha muestra zona descubierta y oculta las no descubiertas como ???', fichaK);
  await foto('ficha');
  await tecla('ArrowRight', 'ArrowRight', 39);
  ve(await ev(`game.interno.hud.fichaMatIdx`) === 1, 'ficha cambia de material con flecha');
  await tecla('Escape', 'Escape', 27);
  const foco = await ev(`(()=>{const g=game.interno,h=g.hud;const sel=document.querySelector('#menu-list .selected');return JSON.stringify({abierta:h.isFichaOpen(),visible:document.querySelector('#ficha-modal')?.classList.contains('visible'),id:h.menuEntries[h.menuSelectedIdx]?.id,sel:sel?.innerText||'',activo:document.activeElement?.closest('.rpg-item-card')?.innerText||''})})()`);
  const oFoco = JSON.parse(foco);
  ve(!oFoco.abierta && !oFoco.visible && oFoco.id === 'craft_potion_major_t1' && /Poción Mayor/.test(oFoco.activo), 'cancelar cierra la ficha y devuelve el foco a la receta', foco);

  // 9. Ficha con mando (tria ngulo abre, circulo cierra)
  await ev(`(()=>{
    const pad={axes:[0,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0})),id:'Robot PS5',index:0,connected:true,mapping:'standard'};
    window.__pad=pad; navigator.getGamepads=()=>[pad];
    window.__pulsaPad=(i)=>{const b=pad.buttons[i];b.pressed=true;b.value=1;game.sim(0.06);b.pressed=false;b.value=0;game.sim(0.06);};
  })()`);
  await ev(`window.__pulsaPad(3)`); await w(100);
  ve(await ev(`game.interno.hud.isFichaOpen()`), 'triangulo del mando abre la ficha en la Forja');
  await ev(`window.__pulsaPad(15)`); await w(80);
  const matMando = await ev(`game.interno.hud.fichaMatIdx`);
  await ev(`window.__pulsaPad(1)`); await w(100);
  const cierreMando = await ev(`(()=>{const h=game.interno.hud;return JSON.stringify({abierta:h.isFichaOpen(),id:h.menuEntries[h.menuSelectedIdx]?.id})})()`);
  ve(matMando === 1 && JSON.parse(cierreMando).abierta === false && JSON.parse(cierreMando).id === 'craft_potion_major_t1', 'mando navega y circulo cierra la ficha devolviendo el foco', cierreMando);
  await ev(`navigator.getGamepads=()=>[]`);

  // 10. Viajar desde la ficha a zona descubierta
  await tecla('KeyM', 'm', 77); await w(120);
  await ev(`game.interno.hud.fichaMatIdx=0; game.interno.hud.fichaZonaIdx=0; game.interno.hud.renderFicha()`);
  const botonViaje = await ev(`(()=>{const b=document.querySelector('#ficha-modal [data-ficha-travel="prados_ceniza"]');return b?JSON.stringify({disabled:b.disabled,txt:b.innerText}):''})()`);
  ve(botonViaje && !JSON.parse(botonViaje).disabled, 'ficha ofrece Viajar a la zona descubierta', botonViaje);
  await pulsa('#ficha-modal [data-ficha-travel="prados_ceniza"]'); await w(400);
  const trasViaje = await ev(`(()=>{const g=game.interno;return JSON.stringify({zona:g.currentZone.id,abierta:g.hud.isFichaOpen(),menu:g.hud.menuModal.classList.contains('visible'),screen:game.state.screen})})()`);
  const oV = JSON.parse(trasViaje);
  ve(oV.zona === 'prados_ceniza' && !oV.abierta && !oV.menu, 'Viajar desde la ficha lleva a Prados de Ceniza como el Mapa', trasViaje);

  // 11. Viaje negado en combate contra Custodio
  await ev(`(()=>{const g=game.interno;
    g.progress.discoveredRooms=['vado_ceniza','prados_ceniza','sendero_molino'];
    g.spawnEnemy('boss_prueba_ficha','centinela',g.playerGroup.position.x+2,g.playerGroup.position.z);
    g.openMenu('craft');
    const h=g.hud; h.menuSelectedIdx=h.menuEntries.findIndex(e=>e.id==='craft_potion_major_t1'); h.renderMenuSelection();
  })()`);
  await tecla('KeyM', 'm', 77); await w(120);
  const combate = await ev(`(()=>{const g=game.interno,h=g.hud;
    h.fichaMatIdx=0;
    const filas=[...document.querySelectorAll('#ficha-modal [data-ficha-zona]')];
    const idx=filas.findIndex(f=>(f.textContent||'').includes('Sendero del Molino'));
    h.fichaZonaIdx=idx; h.renderFicha();
    const btn=document.querySelector('#ficha-modal [data-ficha-travel="sendero_molino"]');
    const motivo=(document.querySelector('#ficha-modal #ficha-body')?.innerText||'').includes('Viaje rápido bloqueado durante combate contra un Custodio.');
    h.confirmFicha();
    return JSON.stringify({idx,disabled:btn?btn.disabled:null,motivo,zona:g.currentZone.id,toast:document.querySelector('#toast-banner').textContent});
  })()`);
  const oCmb = JSON.parse(combate);
  ve(oCmb.idx >= 0 && oCmb.disabled === true && oCmb.motivo && oCmb.zona === 'prados_ceniza' && /Viaje rápido bloqueado/.test(oCmb.toast), 'ficha niega el viaje en combate contra Custodio', combate);
  await tecla('Escape', 'Escape', 27); await ev(`(()=>{const g=game.interno;g.closeMenu(false);g.enemies=[];})()`); await w(100);

  // 12. Zona sin descubrir: se ve ??? y no deja viajar
  const sinDesc = await ev(`(()=>{
    const g=game.interno,p=g.progress;
    p.discoveredRooms=['vado_ceniza','prados_ceniza'];
    g.openMenu('craft');
    const h=g.hud; h.menuSelectedIdx=h.menuEntries.findIndex(e=>e.id==='craft_potion_major_t1'); h.renderMenuSelection();
    h.abreFicha('craft_potion_major_t1'); h.fichaMatIdx=0; h.renderFicha();
    const txt=document.querySelector('#ficha-modal').innerText;
    const boton=document.querySelector('#ficha-modal [data-ficha-travel="sendero_molino"]');
    const r=h.viajaDesdeFicha('sendero_molino');
    return JSON.stringify({r,boton:!!boton,oculta:txt.includes('???'),sendero:txt.includes('Sendero del Molino'),zona:g.currentZone.id});
  })()`);
  const oS = JSON.parse(sinDesc);
  ve(oS.r === false && !oS.boton && oS.oculta && !oS.sendero && oS.zona === 'prados_ceniza', 'zona sin descubrir se muestra ??? y no deja viajar', sinDesc);
  await ev(`(()=>{const g=game.interno;if(g.hud.isFichaOpen())g.hud.cierraFicha();g.closeMenu(false);})()`);
} catch (e) { roto = e.stack; } finally {
  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
  ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(roto || mal || logs.length ? 1 : 0);
}
