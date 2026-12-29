// Barrera de Vega, atajo del Pozo, Centinela normal/enfurecido y las tres salas de subjefe.
// Uso: PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/centinela.mjs
// Capturas: .pruebas/dia/salas/{vega_barrera,balsa_hundida,camara_horno,abside_coro}.png
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { esperaCambioZona, esperaFundido } from './fundido.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', SAL = O + '/dia/salas', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(SAL, { recursive: true });
const PW = 9750 + process.pid % 150, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, bien = 0, mal = 0, roto = ''; const pend = {}, logs = [];
const ve = (ok, que, dato = '') => { ok ? bien++ : mal++; console.log(ok ? ' bien ' : ' FALLO', que, typeof dato == 'string' ? dato : JSON.stringify(dato)); };
try {
  let t; for (let i = 0; i < 300 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value).join(' ').slice(0, 300)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + r.result.exceptionDetails.exception?.description); return r.result.result?.value; };
  const J = async (e) => JSON.parse(await ev(e));
  const foto = async (n) => { await w(350); fs.writeFileSync(`${SAL}/${n}.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
  const url = `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}`;
  const carga = async (btn = '#btn-start') => {
    await c('Page.navigate', { url });
    for (let i = 0; i < 120; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('${btn}')?.offsetParent`)) break; }
    await ev(`document.querySelector('${btn}').click()`);
    for (let i = 0; i < 60 && await ev('game.state.screen') == 'title'; i++) await w(200);
    await w(450);
    await ev(`(()=>{const g=game.interno;if(g.screen!=='playing'){g.closeDialogue?.();g.screen='playing';g.updateTouchControls?.();}return g.screen})()`);
  };
  const guarda = async () => { await ev(`window.dispatchEvent(new Event('pagehide'))`); await w(450); };
  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await carga('#btn-start');

  // --- Barrera de Vega: 0, 1 y 2 fragmentos ---
  const barrera = async (frags, falta) => {
    const r = await J(`(()=>{const g=game.interno,p=g.progress;
      p.bossesDefeated.centinela=false; p.barreraVegaAbierta=false; p.centinelaEnfurecido=false;
      p.fragmentos={garza:${frags.includes('garza')},mastin:${frags.includes('mastin')},confesor:${frags.includes('confesor')}};
      p.pendingBossDrops=[];
      g.loadZone('vega_cuarzo',0,12);
      const b=g.enemies.find(e=>e.arch.kind==='centinela');
      const cols=g.currentZone.colliders.filter(c=>c.id==='barrera_vega').length;
      const inters=g.currentZone.interactables.filter(i=>i.accion==='barrera_vega');
      const i=inters[0]; g.playerGroup.position.set(i.x,0,i.z); g.updateProximityPrompts();
      const label=g.nearestInteractLabel; g.triggerInteract();
      const toast=document.querySelector('#toast-banner').textContent;
      return JSON.stringify({b:Boolean(b),pasiva:Boolean(b?.pasiva),inv:Boolean(b?.invulnerable),activo:Boolean(g.getActiveBoss()),cols,inter:inters.length,label,toast});
    })()`);
    ve(r.b && r.pasiva && r.inv && !r.activo && r.cols > 20 && r.inter === 3, `barrera cerrada con ${frags.length} fragmento(s)`, { cols: r.cols, inter: r.inter });
    ve(r.toast.includes(`Faltan ${falta}`) && r.toast.includes('Balsa Hundida') === false ? true : r.toast.includes(`Faltan ${falta}`), `cartel dice cuántos faltan (${falta})`, r.toast);
    if (falta === 3) { await ev(`game.interno.loadZone('vega_cuarzo',0,12)`); await w(500); await foto('vega_barrera'); }
    return r;
  };
  await barrera([], 3);
  // Sela no puede cruzar la barrera
  const choque = await J(`(()=>{const g=game.interno;g.playerGroup.position.set(0,0,11.5);g.keys.add('KeyW');for(let i=0;i<90;i++)game.sim(1/60);g.keys.delete('KeyW');return JSON.stringify({z:+g.playerGroup.position.z.toFixed(2)});})()`);
  ve(choque.z > 9.5, 'la barrera frena a Sela', choque);
  // guardar/recargar con 0 fragmentos
  await guarda(); await carga('#btn-continue');
  const tras0 = await J(`(()=>{const g=game.interno,p=g.progress;g.loadZone('vega_cuarzo',0,12);return JSON.stringify({f:p.fragmentos,abierta:p.barreraVegaAbierta,b:!!g.enemies.find(e=>e.arch.kind==='centinela')});})()`);
  ve(!tras0.f.garza && !tras0.f.mastin && !tras0.f.confesor && !tras0.abierta && tras0.b, 'guardar y recargar conserva barrera cerrada', tras0);

  const r1 = await barrera(['garza'], 2);
  ve(r1.toast.includes('Cámara del Horno') && r1.toast.includes('Ábside del Coro'), 'faltan 2 e indica sus zonas', r1.toast);
  const r2 = await barrera(['garza', 'mastin'], 1);
  ve(r2.toast.includes('Confesor del Péndulo') && r2.toast.includes('Ábside del Coro'), 'falta 1 e indica la zona', r2.toast);

  // --- 3 fragmentos: se abre y sale normal ---
  const abre = await J(`(()=>{const g=game.interno,p=g.progress;
    p.fragmentos={garza:true,mastin:true,confesor:true};
    g.loadZone('vega_cuarzo',0,12);
    const i=g.currentZone.interactables.find(i=>i.accion==='barrera_vega');
    g.playerGroup.position.set(i.x,0,i.z); g.updateProximityPrompts(); const label=g.nearestInteractLabel; g.triggerInteract();
    const b=g.enemies.find(e=>e.arch.kind==='centinela'), a=g.getActiveBoss();
    return JSON.stringify({label,abierta:p.barreraVegaAbierta,cols:g.currentZone.colliders.filter(c=>c.id==='barrera_vega').length,inter:g.currentZone.interactables.filter(i=>i.accion==='barrera_vega').length,pasiva:Boolean(b?.pasiva),inv:Boolean(b?.invulnerable),activo:Boolean(a),hp:b?.maxHp,atk:b?.scaledAtk});
  })()`);
  ve(abre.abierta && abre.cols === 0 && abre.inter === 0 && !abre.pasiva && !abre.inv && abre.activo && abre.hp === 5757 && abre.atk === 26, 'con 3 fragmentos se abre y el Centinela sale normal', abre);
  await guarda(); await carga('#btn-continue');
  const trasAbierta = await J(`(()=>{const g=game.interno,p=g.progress;g.loadZone('vega_cuarzo',0,12);const b=g.enemies.find(e=>e.arch.kind==='centinela');return JSON.stringify({abierta:p.barreraVegaAbierta,cols:g.currentZone.colliders.filter(c=>c.id==='barrera_vega').length,activo:Boolean(g.getActiveBoss()),hp:b?.maxHp,atk:b?.scaledAtk});})()`);
  ve(trasAbierta.abierta && trasAbierta.cols === 0 && trasAbierta.activo && trasAbierta.hp === 5757 && trasAbierta.atk === 26, 'guardar y recargar conserva barrera abierta', trasAbierta);

  // --- Pozo: sin astillas y con astillas ---
  const sinAst = await J(`(()=>{const g=game.interno,p=g.progress;
    p.bossesDefeated.centinela=false; p.barreraVegaAbierta=false; p.centinelaEnfurecido=false; p.wellOpened=false;
    p.inventory.crystal_splinter=2;
    g.loadZone('vado_ceniza',-5.8,1.0);
    g.openDialogue('vado_well_sealed'); g.handleDialogueChoice(0); g.handleDialogueChoice(0);
    return JSON.stringify({astro:p.inventory.crystal_splinter,zona:g.currentZone.id,enf:p.centinelaEnfurecido,toast:document.querySelector('#toast-banner').textContent});
  })()`);
  ve(sinAst.astro === 2 && sinAst.zona === 'vado_ceniza' && !sinAst.enf && /Faltan Astillas/.test(sinAst.toast), 'pozo sin astillas avisa y no gasta', sinAst);
  await guarda(); await carga('#btn-continue');
  const trasSin = await J(`(()=>{const p=game.interno.progress;return JSON.stringify({astro:p.inventory.crystal_splinter,zona:p.zone,enf:p.centinelaEnfurecido});})()`);
  ve(trasSin.astro === 2 && trasSin.zona === 'vado_ceniza' && !trasSin.enf, 'guardar y recargar conserva astillas sin gastar', trasSin);

  await J(`(()=>{const g=game.interno,p=g.progress;
    p.inventory.crystal_splinter=3; p.bossesDefeated.centinela=false; p.barreraVegaAbierta=false; p.centinelaEnfurecido=false;
    g.loadZone('vado_ceniza',-5.8,1.0);
    g.openDialogue('vado_well_sealed'); g.handleDialogueChoice(0); g.handleDialogueChoice(0);
    return JSON.stringify({ok:true});
  })()`);
  await esperaCambioZona(ev, 'vega_cuarzo');
  const conAst = await J(`(()=>{const g=game.interno,p=g.progress;
    const b=g.enemies.find(e=>e.arch.kind==='centinela');
    return JSON.stringify({astro:p.inventory.crystal_splinter,zona:g.currentZone.id,enf:p.centinelaEnfurecido,well:p.wellOpened,dist:+Math.hypot(g.playerGroup.position.x,g.playerGroup.position.z).toFixed(2),hp:b?.maxHp,atk:b?.scaledAtk,pasiva:Boolean(b?.pasiva),activo:Boolean(g.getActiveBoss())});
  })()`);
  ve(conAst.astro === 0 && conAst.zona === 'vega_cuarzo' && conAst.enf && conAst.well && conAst.dist < 9 && conAst.hp === 8060 && conAst.atk === 30 && !conAst.pasiva && conAst.activo, 'pozo con astillas gasta 3 y lleva al ruedo con Centinela enfurecido', conAst);
  await guarda(); await carga('#btn-continue');
  const trasCon = await J(`(()=>{const g=game.interno,p=g.progress;const b=g.enemies.find(e=>e.arch.kind==='centinela');return JSON.stringify({astro:p.inventory.crystal_splinter,zona:g.currentZone.id,enf:p.centinelaEnfurecido,hp:b?.maxHp,atk:b?.scaledAtk,activo:Boolean(g.getActiveBoss())});})()`);
  ve(trasCon.astro === 0 && trasCon.zona === 'vega_cuarzo' && trasCon.enf && trasCon.hp === 8060 && trasCon.atk === 30 && trasCon.activo, 'guardar y recargar conserva Centinela enfurecido', trasCon);

  // --- El Pozo tiene dos usos: la llave baja a la Sima y no cuenta como forzarlo ---
  const forz = await J(`(()=>{const p=game.interno.progress;return JSON.stringify({f:p.pozoForzado});})()`);
  ve(forz.f === true, 'forzar el Pozo queda anotado y se guarda', forz);
  const previo = await J(`(()=>{const g=game.interno;window.PREVIO=JSON.stringify(g.snapshotProgress());return JSON.stringify({ok:PREVIO.length>100});})()`);
  ve(previo.ok, 'copia de la partida antes de probar la llave', previo);
  const llavePre = await J(`(()=>{const g=game.interno,p=g.progress;
    p.bossesDefeated.centinela=false; p.bossesDefeated.maren=false; p.centinelaEnfurecido=false; p.barreraVegaAbierta=false; p.wellOpened=false; p.pozoForzado=false;
    p.inventory.quartz_key=0; if(!p.marcas.includes('llave_confesada'))p.marcas.push('llave_confesada'); p.inventory.crystal_splinter=5; p.discoveredRooms=(p.discoveredRooms??[]).filter(r=>r!=='sima_cuarzo'); p.mazmorras=p.mazmorras.filter(c=>c!=='sendero_molino:cofre_llave');
    const usa=(id)=>{const i=g.currentZone.interactables.find(i=>i.id===id);g.playerGroup.position.set(i.x,0,i.z);g.updateProximityPrompts();const l=g.nearestInteractLabel;g.triggerInteract();return l;};
    const cruza=(z)=>{const q=g.currentZone.portals.find(q=>q.targetZone===z);g.playerGroup.position.set(q.x,0,q.z);g.updateProximityPrompts();return g.nearestInteractLabel;};
    g.loadZone('vega_cuarzo',0,12); const vegaAntes=cruza('sima_cuarzo'), claustro=cruza('claustro_juicio');
    g.loadZone('sendero_molino',-10,-6); const cofre=usa('cofre_llave'), key=p.inventory.quartz_key; const otra=usa('cofre_llave'), key2=p.inventory.quartz_key;
    g.screen='playing'; g.loadZone('vega_cuarzo',0,12); const claustroLlave=cruza('claustro_juicio');
    g.loadZone('vado_ceniza',-5.8,1); const pozo=usa('vado_well'), nodo=g.activeDialogueId; g.handleDialogueChoice(0);
    return JSON.stringify({vegaAntes,claustro,cofre,key,otra,key2,claustroLlave,pozo,nodo});})()`);
  await esperaCambioZona(ev, 'sima_cuarzo');
  const llave = await J(`(()=>{const g=game.interno,p=g.progress;
    const cruza=(z)=>{const q=g.currentZone.portals.find(q=>q.targetZone===z);g.playerGroup.position.set(q.x,0,q.z);g.updateProximityPrompts();return g.nearestInteractLabel;};
    const zona=g.currentZone.id, maren=!!g.enemies.find(e=>e.arch.kind==='maren'), sube=cruza('vado_ceniza');
    const r={...${JSON.stringify(llavePre)},zona,maren,sube,ast:p.inventory.crystal_splinter,f:p.pozoForzado,enf:p.centinelaEnfurecido,well:p.wellOpened};
    g.screen='playing'; g.loadZone('vega_cuarzo',0,12); r.vegaDespues=cruza('sima_cuarzo');
    p.inventory.crystal_shard_main=1; g.loadZone('vega_cuarzo',0,12); r.altoSinCentinela=cruza('alto_sello'); p.inventory.crystal_shard_main=0;
    return JSON.stringify(r);})()`);
  await esperaFundido(ev);
  ve(/^Sellado/.test(llave.vegaAntes) && /^Sellado/.test(llave.claustro), 'sin bajar antes, Sima y Claustro cerrados desde Vega', llave);
  ve(/cofre/.test(llave.cofre) && llave.key === 1 && llave.key2 === 1 && llave.otra === 'Cofre vacío', 'el cofre del molino da la llave una sola vez', llave);
  ve(/^Sellado/.test(llave.claustroLlave) && (/^Sellado/.test(llave.altoSinCentinela) || llave.altoSinCentinela === 'Mirar la puerta'), 'la llave no salta el Claustro ni la Esquirla salta al Centinela', llave);
  ve(llave.nodo === 'vado_well_key' && llave.zona === 'sima_cuarzo' && llave.maren && llave.ast === 5 && !llave.f && !llave.enf && llave.well, 'con la llave se baja hasta Maren sin gastar astillas ni forzar', llave);
  ve(/Subir por el Pozo/.test(llave.sube) && /Descender/.test(llave.vegaDespues), 'se puede volver por el Pozo y el portón de Vega queda abierto', llave);
  await J(`(()=>{const g=game.interno;Object.assign(g.progress,JSON.parse(PREVIO));g.screen='playing';g.loadZone('vega_cuarzo',0,5.2);return JSON.stringify({})})()`);
  await guarda(); await carga('#btn-continue'); // cierra el aviso de la llave, que pausa el juego

  // --- Muerte y vuelta a empezar ---
  const muerte = await J(`(()=>{const g=game.interno,p=g.progress;
    p.inventory.resurrection_ember=0; p.hp=1; g.invulnTimer=0;
    g.damagePlayer(99999,'burn');
    const go=g.screen; g.hud.confirmEndingAction();
    const tras={zona:g.currentZone.id,enf:p.centinelaEnfurecido,astro:p.inventory.crystal_splinter,hp:p.hp,screen:g.screen};
    g.loadZone('vega_cuarzo',0,12);
    const b=g.enemies.find(e=>e.arch.kind==='centinela');
    return JSON.stringify({go,tras,normal:{hp:b?.maxHp,atk:b?.scaledAtk,pasiva:Boolean(b?.pasiva),activo:Boolean(g.getActiveBoss())}});
  })()`);
  ve(muerte.go === 'gameover' && muerte.tras.zona === 'vado_ceniza' && !muerte.tras.enf && muerte.tras.astro === 0 && muerte.normal.hp === 5757 && muerte.normal.atk === 26 && muerte.normal.pasiva && !muerte.normal.activo, 'al morir el Centinela vuelve a la barrera y las astillas no se devuelven', muerte);

  // --- Tres salas de subjefe ---
  const salas = [
    { zona: 'balsa_hundida', padre: 'marisma_sal', frag: 'garza', nombre: 'Garza Blanca del Salar', hp: 8186, atk: 15, exp: 378, nivelTras: 6, xpTras: 56, foto: 'balsa_hundida', pieza: 'q' },
    { zona: 'camara_horno', padre: 'cripta_ceniza', frag: 'mastin', nombre: 'Mastín de Brasas', hp: 11782, atk: 17, exp: 704, nivelTras: 9, xpTras: 74, foto: 'camara_horno', pieza: 'c' },
    { zona: 'abside_coro', padre: 'capilla_escarcha', frag: 'confesor', nombre: 'Confesor del Péndulo', hp: 16074, atk: 19, exp: 1062, nivelTras: 12, xpTras: 38, foto: 'abside_coro', pieza: 'p' },
  ];
  for (const s of salas) {
    const ent = await J(`(()=>{const g=game.interno,p=g.progress;
      p.fragmentos={garza:false,mastin:false,confesor:false}; p.subjefesVencidos={garza:false,mastin:false,confesor:false};
      p.discoveredRecipes=[]; p.mazmorras=p.mazmorras.filter(k=>!k.startsWith('${s.zona}:'));
      const abrePadre={'marisma_sal':['i4_3','i14_19','S6_15'],'cripta_ceniza':['W6_17'],'capilla_escarcha':['S10_14']}['${s.padre}']; for(const k of abrePadre) if(!p.mazmorras.includes('${s.padre}:'+k)) p.mazmorras.push('${s.padre}:'+k);
      g.loadZone('${s.zona}',0,17);
      const e=g.enemies.find(e=>e.esSubjefe);
      const m=g.currentZone.mazmorra;
      const salida=g.currentZone.portals.find(p=>p.targetZone==='${s.padre}');
      const W=m.piezas.find(p=>p.tipo==='W');
      const cuantas = s => [...m.plano.mapa.join('')].filter(ch=>ch===s).length;
      return JSON.stringify({kind:e?.arch.kind,nombre:e?.arch.name,hp:e?.maxHp,atk:e?.scaledAtk,sub:Boolean(e?.esSubjefe),q:cuantas('q'),trap:cuantas('^'),p:cuantas('p'),w:Boolean(W&&!W.hecha),salida:Boolean(salida&&salida.gateId),zona:g.currentZone.id});
    })()`);
    ve(ent.sub && ent.nombre === s.nombre && ent.hp === s.hp && ent.atk === s.atk && ent.w && ent.salida, `${s.nombre}: entra, vida ${s.hp}, ataque ${s.atk}, reja y salida cerradas`, ent);
    if (s.zona === 'balsa_hundida') ve(ent.q === 4, 'Balsa Hundida tiene 4 costras frágiles', ent.q);
    if (s.zona === 'camara_horno') ve(ent.trap === 4, 'Cámara del Horno tiene fuego en las esquinas', ent.trap);
    if (s.zona === 'abside_coro') ve(ent.p >= 4, 'Ábside del Coro tiene columnas para cubrirse', ent.p);
    await w(450); await foto(s.foto);

    const vence = await J(`(()=>{const g=game.interno,p=g.progress;
      game.nivel(1); p.xp=0;
      const m=g.currentZone.mazmorra, e=g.enemies.find(e=>e.esSubjefe);
      e.hp=1;g.damageEnemy(e,99999,'crystal'); for(let i=0;i<40;i++)game.sim(1/60);
      const W=m.piezas.find(p=>p.tipo==='W');
      return JSON.stringify({muerto:Boolean(e.dead),ven:p.subjefesVencidos.${s.frag},nivel:p.level,xp:p.xp,W:Boolean(W&&W.hecha)});
    })()`);
    ve(vence.muerto && vence.ven && vence.nivel === s.nivelTras && vence.xp === s.xpTras && vence.W, `${s.nombre}: vence, da ${s.exp} EXP y abre la reja`, vence);
    await w(200);

    const cofre = await J(`(()=>{const g=game.interno,p=g.progress,m=g.currentZone.mazmorra;
      const ch=m.piezas.find(p=>p.tipo==='c');
      g.playerGroup.position.set(ch.x,0,ch.z+1.5); g.updateProximityPrompts();
      const label=g.nearestInteractLabel; g.triggerInteract();
      while(g.hud.isAcquisitionPopupOpen()) g.hud.dismissAcquisitionPopup();
      return JSON.stringify({label,frag:p.fragmentos.${s.frag},rec:p.discoveredRecipes.length,abierto:Boolean(ch.hecha)});
    })()`);
    ve(cofre.abierto && cofre.frag && cofre.rec > 0, `${s.nombre}: cofre da fragmento y receta`, cofre);

    const salLbl = await ev(`(()=>{const g=game.interno;
      const sal=g.currentZone.portals.find(p=>p.targetZone==='${s.padre}');
      g.playerGroup.position.set(sal.x,0,sal.z); g.updateProximityPrompts();
      const label=g.nearestInteractLabel; g.triggerInteract(); return label;})()`);
    await esperaCambioZona(ev, s.padre);
    const vueltaInfo = await J(`(()=>{const g=game.interno;
      const padre=g.currentZone.id;
      const vuelta=g.currentZone.portals.find(p=>p.targetZone==='${s.zona}');
      g.playerGroup.position.set(vuelta.x,0,vuelta.z); g.updateProximityPrompts();
      if(/cofre/i.test(g.nearestInteractLabel||'')){ g.triggerInteract(); while(g.hud.isAcquisitionPopupOpen()) g.hud.dismissAcquisitionPopup(); g.updateProximityPrompts(); }
      const label2=g.nearestInteractLabel, scr=g.screen;
      g.triggerInteract();
      return JSON.stringify({padre,label2,scr});})()`);
    await esperaCambioZona(ev, s.zona);
    const salir = await J(`(()=>{const g=game.interno;
      const alVolver=g.currentZone.id, e2=g.enemies.find(e=>e.esSubjefe);
      const ch=g.currentZone.mazmorra.piezas.find(p=>p.tipo==='c');
      return JSON.stringify({label:${JSON.stringify(salLbl)},label2:${JSON.stringify(vueltaInfo.label2)},scr:${JSON.stringify(vueltaInfo.scr)},padre:${JSON.stringify(vueltaInfo.padre)},alVolver,enemigo:Boolean(e2),cofreAbierto:Boolean(ch&&ch.hecha)});
    })()`);
    ve(salir.padre === s.padre && salir.alVolver === s.zona && !salir.enemigo && salir.cofreAbierto, `${s.nombre}: sale y al volver no reaparece`, salir);
    await guarda(); await carga('#btn-continue');
    const tras = await J(`(()=>{const g=game.interno,p=g.progress;return JSON.stringify({ven:p.subjefesVencidos.${s.frag},frag:p.fragmentos.${s.frag},zona:p.zone,rec:p.discoveredRecipes.length});})()`);
    ve(tras.ven && tras.frag && tras.zona === s.zona && tras.rec > 0, `${s.nombre}: guardar y recargar conserva sala vencida`, tras);
  }
  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
} catch (e) { roto = e.stack; console.log('ERROR', e.message); } finally {
  if (roto) console.log(roto.split('\n').slice(0, 4).join('\n'));
  ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(roto || mal || logs.length ? 1 : 0);
}
