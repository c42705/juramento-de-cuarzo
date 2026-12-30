// Estados nuevos de Sela, sus objetos, recetas, proteccion y guardado.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/estados.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 9300 + process.pid % 200, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, fallos = 0; const pend = {}, logs = [];
const ok = (titulo, bien, detalle = '') => { if (!bien) fallos++; console.log(`[${bien ? ' ok ' : 'FALLO'}] ${titulo}${detalle !== '' ? ' -> ' + (typeof detalle === 'string' ? detalle : JSON.stringify(detalle)) : ''}`); };
try {
  let t; for (let i = 0; i < 300 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value).join(' ').slice(0, 300)); else if (d.method == 'Network.responseReceived' && d.params.response.status >= 400 && !/favicon/.test(d.params.response.url)) logs.push(d.params.response.status + ' ' + d.params.response.url); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 100) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 300)); return r.result.result?.value; };
  const J = async (e) => { const r = await ev(`JSON.stringify((()=>{const g=game.interno,p=g.progress;${e}})())`); try { return JSON.parse(r); } catch { return r; } };
  const url = `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}`;
  const carga = async (btn = '#btn-start') => {
    await c('Page.navigate', { url });
    for (let i = 0; i < 160; i++) { await w(150); if (await ev(`!!window.game&&!!document.querySelector('${btn}')?.offsetParent`)) break; }
    await ev(`document.querySelector('${btn}').click()`);
    for (let i = 0; i < 80 && await ev('game.state.screen') == 'title'; i++) await w(150);
    await w(450);
    await ev(`(()=>{const g=game.interno;if(g.screen==='dialogue')g.closeDialogue?.(true);g.screen='playing';g.paused=false;g.updateTouchControls?.();return g.screen})()`);
  };
  const base = async () => {
    await ev(`(()=>{const g=game.interno,p=g.progress;
      g.closeMenu?.(false);g.closeShop?.(false);if(g.screen==='dialogue')g.closeDialogue?.(true);g.screen='playing';g.paused=false;g.updateTouchControls?.();
      for(const e of g.enemies){e.dead=true;try{g.scene.remove(e.group)}catch{}}
      g.enemies=[];g.vfxList.forEach(v=>{try{g.vfxGroup.remove(v.mesh)}catch{}});g.vfxList=[];g.marcas=[];
      g.playerStatuses=[];g.statusProtection={};g.stoneTimer=0;g.staggerBlock=0;g.staggerImmune=0;
      g.invulnTimer=0;g.attackCooldown=0;g.dodgeCooldown=0;g.dodgeTimer=0;g.hitstopTimer=0;g.caidaMuerte=0;g.derrotaPedida=false;g.rig.cancel?.();
      g.playerGroup.position.set(0,0,6);g.velSela.set(0,0);g.playerKbVx=0;g.playerKbVz=0;g.keys.clear();
      p.hp=p.maxHp;return true})()`);
  };
  const estadoLista = async () => J(`return g.playerStatuses.map(s=>({t:s.type,r:+s.remaining.toFixed(2),c:s.charges||0}));`);
  const tiene = async (type) => (await estadoLista()).some((s) => s.t === type);
  const foto = async () => {};

  await c('Runtime.enable'); await c('Page.enable'); await c('Network.enable'); await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await carga('#btn-start');
  await ev(`(()=>{const g=game.interno;g.closeDialogue?.(true);g.screen='playing';g.updateTouchControls?.();g.loadZone('vado_ceniza',0,6);for(const e of g.enemies){e.dead=true;try{g.scene.remove(e.group)}catch{}}g.enemies=[];return true})()`);

  // ---- 1. Recetas, tiendas y objetos nuevos
  const recetas = await J(`return p.discoveredRecipes.slice().sort()`);
  const nuevasRec = ['craft_balsamo_sal', 'craft_resina_templada', 'craft_diapason_cuarzo', 'craft_venda_ceniza'];
  ok('partida nueva con las 4 recetas baratas de estados', nuevasRec.every((r) => recetas.includes(r)), recetas);

  const tiendas = await J(`const out={};
    const ids=['balsamo_sal','resina_templada','diapason_cuarzo','venda_ceniza'];
    const num=(h)=>{const d=document.createElement('div');d.innerHTML=String(h);const s=d.textContent||'';return Number([...s].filter(c=>c>='0'&&c<='9').join('')||0);};
    for(const sid of ['shop_vado','shop_alto_sello']){
      g.openShop(sid);const h=g.hud;h.shopTab='buy';h.shopSelectedIdx=0;h.refreshShopView();
      out[sid]=h.shopEntries.filter(e=>ids.includes(e.id)).map(e=>({id:e.id,name:e.name,price:num(e.badge),icon:e.icon}));
    }
    g.closeShop(false);
    return out`);
  for (const sid of ['shop_vado', 'shop_alto_sello']) {
    const es = tiendas[sid] || [];
    ok(`${sid} vende los 4 objetos de estado a 30-45 monedas`, es.length === 4 && es.every((e) => e.name && e.icon && e.price >= 30 && e.price <= 45), es);
  }

  // forja barata: gasta polvo de cuarzo y perno agrietado
  const forja = await J(`const r={};
    for(const [id,receta,item] of [['balsamo_sal','craft_balsamo_sal','balsamo_sal'],['resina_templada','craft_resina_templada','resina_templada'],['diapason_cuarzo','craft_diapason_cuarzo','diapason_cuarzo'],['venda_ceniza','craft_venda_ceniza','venda_ceniza']]){
      p.inventory.quartz_dust=10;p.inventory.cracked_bolt=10;p.inventory[item]=0;game.monedas(100);
      const antes={d:p.inventory.quartz_dust,b:p.inventory.cracked_bolt,c:p.coins};
      const ok=g.craftRecipe(receta);
      r[id]={ok,d:antes.d-p.inventory.quartz_dust,b:antes.b-p.inventory.cracked_bolt,c:antes.c-p.coins,item:p.inventory[item]};
    }
    return r`);
  ok('las 4 recetas gastan Polvo de cuarzo y Perno agrietado y son baratas', Object.values(forja).every((x) => x.ok && x.d > 0 && x.b > 0 && x.c <= 20 && x.item >= 1), forja);

  const iconos = await ev(`(async()=>{const rutas=['assets/icons/item_balsamo_sal.png','assets/icons/item_resina_templada.png','assets/icons/item_diapason_cuarzo.png','assets/icons/item_venda_ceniza.png'];
    return await Promise.all(rutas.map(src=>new Promise(res=>{const i=new Image();i.onload=()=>res(i.naturalWidth>0);i.onerror=()=>res(false);i.src=src;})))})()`);
  ok('los 4 iconos nuevos cargan', iconos.every(Boolean), iconos);

  // ---- 2. Como se causan: enemigos y trampas
  await base();
  const causas = [['garza', 'brine', 0.25, 0.35], ['garza_vieja', 'brine', 0.25, 0.35], ['lenador', 'petrify', 0.25, 0.35], ['talador', 'petrify', 0.25, 0.35], ['acolito_inquisidor', 'silence', 0.25, 0.35], ['minero', 'bleed', 0.25, 0.35], ['capataz', 'bleed', 0.25, 0.35]];
  const resCausa = [];
  for (const [kind, st, minP, maxP] of causas) {
    const r = await J(`g.playerStatuses=[];g.statusProtection={};p.hp=p.maxHp;g.spawnEnemy('est_${kind}','${kind}',2,6);const e=g.enemies[g.enemies.length-1];e.cooldown=99;e.specialCooldown=99;e.telegraph=0;
      g.invulnTimer=0;let orig=Math.random;Math.random=()=>${minP - 0.01};g.damagePlayer(1,undefined,e.x,e.z,e);Math.random=orig;
      const baja=${minP - 0.01} && g.playerStatuses.some(s=>s.type==='${st}');
      g.playerStatuses=[];g.staggerBlock=0;g.staggerImmune=0;g.stoneTimer=0;g.invulnTimer=0;p.hp=p.maxHp;
      orig=Math.random;Math.random=()=>${maxP + 0.01};g.damagePlayer(1,undefined,e.x,e.z,e);Math.random=orig;
      const alta=g.playerStatuses.some(s=>s.type==='${st}');
      g.playerStatuses=[];g.staggerBlock=0;g.staggerImmune=0;g.stoneTimer=0;
      return {baja,alta}`);
    resCausa.push({ kind, st, ...r });
  }
  ok('cada comun causa su estado nuevo con 25-35 % por golpe', resCausa.every((x) => x.baja && !x.alta), resCausa);

  const subj = [];
  for (const [kind, st] of [['garza_blanca', 'brine'], ['confesor_pendulo', 'silence']]) {
    const r = await J(`g.playerStatuses=[];g.statusProtection={};p.hp=p.maxHp;g.spawnEnemy('est_${kind}','${kind}',2,6);const e=g.enemies[g.enemies.length-1];e.cooldown=99;e.specialCooldown=99;e.telegraph=0;
      g.invulnTimer=0;const orig=Math.random;Math.random=()=>0.99;g.damagePlayer(1,undefined,e.x,e.z,e);Math.random=orig;
      return g.playerStatuses.some(s=>s.type==='${st}')`);
    subj.push({ kind, st, bien: r });
  }
  ok('Garza Blanca causa Salitre y Confesor del Péndulo Silencio', subj.every((x) => x.bien), subj);

  const trampas = await J(`const out={};const botin={};const extra={};const antesScreen=g.screen;g.screen='menu';
    for(const [z,esperado,item] of [['marisma_sal','brine','balsamo_sal'],['bosque_petrificado','petrify','resina_templada'],['claustro_juicio','silence','diapason_cuarzo'],['minas_cuarzo','bleed','venda_ceniza']]){
      g.loadZone(z,0,0);
      const tr=g.currentZone.mazmorra&&g.currentZone.mazmorra.plano&&g.currentZone.mazmorra.plano.trampa||null;
      out[z]=tr;
      if(tr){
        g.screen='playing';g.playerStatuses=[];g.statusProtection={};g.stoneTimer=0;g.staggerBlock=0;g.staggerImmune=0;g.invulnTimer=0;p.hp=p.maxHp;
        g.damagePlayer(1,tr.estado,0,0,undefined,false,undefined,tr.nuevo);
        extra[z]=g.playerStatuses.some(s=>s.type===esperado);g.screen='menu';
      }
      const en=g.enemies.find(e=>!e.dead);
      p.pendingBossDrops=[];
      if(en){const orig=Math.random;Math.random=()=>0;g.killEnemy(en);Math.random=orig;botin[z]=(p.pendingBossDrops||[]).some(d=>d.itemIds&&d.itemIds.includes(item));}
      g.enemies.forEach(e=>{e.dead=true;try{g.scene.remove(e.group)}catch{}});g.enemies=[];p.pendingBossDrops=[];
    }
    g.loadZone('vado_ceniza',0,6);for(const e of g.enemies){e.dead=true;try{g.scene.remove(e.group)}catch{}}g.enemies=[];p.pendingBossDrops=[];g.screen=antesScreen;
    return {out,extra,botin}`);
  const tBien = ['marisma_sal', 'bosque_petrificado', 'claustro_juicio', 'minas_cuarzo'].every((z) => trampas.out[z] && trampas.out[z].nuevo === { marisma_sal: 'brine', bosque_petrificado: 'petrify', claustro_juicio: 'silence', minas_cuarzo: 'bleed' }[z]);
  ok('las trampas de esas zonas llevan su estado nuevo', tBien, trampas.out);
  ok('la trampa aplica su estado nuevo', ['marisma_sal', 'bosque_petrificado', 'claustro_juicio', 'minas_cuarzo'].every((z) => trampas.extra[z]), trampas.extra);
  ok('el botín de esas zonas puede soltar su objeto', ['marisma_sal', 'bosque_petrificado', 'claustro_juicio', 'minas_cuarzo'].every((z) => trampas.botin[z]), trampas.botin);

  // ---- 3. Cada estado se aplica, hace lo que dice, dura lo que dice y no mata
  await base();
  let r = await J(`g.aplicaEstadoSela('brine');const ini=g.playerStatuses.find(s=>s.type==='brine')?.remaining||0;p.hp=p.maxHp;
    const hp0=p.hp;game.sim(1.05);const dano=hp0-p.hp;const hp1=p.hp;game.sim(0.5);const quieto=hp1-p.hp;game.sim(6.6);
    const queda=g.playerStatuses.some(s=>s.type==='brine');return {ini:+ini.toFixed(2),dano:+(dano/p.maxHp).toFixed(4),max:p.maxHp,queda}`);
  ok('Salitre: 1 % de la vida máxima por segundo y dura 8 s', Math.abs(r.ini - 8) < 0.05 && r.dano >= 0.009 && r.dano <= 0.012 && !r.queda, r);
  r = await J(`p.hp=1;g.playerStatuses=[];g.aplicaEstadoSela('brine');game.sim(9);return {hp:p.hp,queda:g.playerStatuses.length}`);
  ok('Salitre no mata (deja 1 de vida)', r.hp === 1 && r.queda === 0, r);
  r = await J(`p.inventory.potion_minor=2;p.hp=10;g.playerStatuses=[];g.applyConsumableEffect('potion_minor');const sano=p.hp-10;
    p.hp=10;g.aplicaEstadoSela('brine');g.applyConsumableEffect('potion_minor');const salado=p.hp-10;return {sano,salado,ratio:+(salado/sano).toFixed(3)}`);
  ok('Salitre hace que las curas valgan la mitad', r.ratio >= 0.45 && r.ratio <= 0.55, r);

  await base();
  r = await J(`g.playerStatuses=[];g.statusProtection={};p.hp=p.maxHp;
    const mover=()=>{g.velSela.set(0,0);g.playerGroup.position.set(0,0,6);const x0=g.playerGroup.position.x,z0=g.playerGroup.position.z;g.keys.add('KeyW');game.sim(0.65);g.keys.delete('KeyW');const d=Math.hypot(g.playerGroup.position.x-x0,g.playerGroup.position.z-z0);g.velSela.set(0,0);return d};
    const base= mover();
    g.playerGroup.position.set(0,0,6);g.aplicaEstadoSela('petrify');const ini1=g.playerStatuses.find(s=>s.type==='petrify');const c1=ini1?.charges,r1=ini1?.remaining,d1=mover();
    g.playerGroup.position.set(0,0,6);g.aplicaEstadoSela('petrify');const ini2=g.playerStatuses.find(s=>s.type==='petrify');const c2=ini2?.charges,r2=ini2?.remaining,d2=mover();
    g.playerGroup.position.set(0,0,6);const ok3=g.aplicaEstadoSela('petrify');const st3=g.playerStatuses.some(s=>s.type==='petrify');const piedra=g.stoneTimer;const xp=g.playerGroup.position.x,zp=g.playerGroup.position.z;g.keys.add('KeyW');game.sim(0.4);g.keys.delete('KeyW');const movPiedra=Math.hypot(g.playerGroup.position.x-xp,g.playerGroup.position.z-zp);
    game.sim(0.9);const tras=mover();
    return {base:+base.toFixed(2),c1,r1:+r1.toFixed(2),q1:+(d1/base).toFixed(2),c2,r2:+r2.toFixed(2),q2:+(d2/base).toFixed(2),ok3,st3,piedra:+piedra.toFixed(2),movPiedra:+movPiedra.toFixed(2),tras:+tras.toFixed(2)}`);
  ok('Petrificación: 1.ª y 2.ª carga frenan ×0,85 y ×0,7; la 3.ª deja de piedra 1,2 s y se va', r.c1 === 1 && r.c2 === 2 && Math.abs(r.r1 - 8) < 0.1 && Math.abs(r.r2 - 16) < 0.2 && r.q1 >= 0.83 && r.q1 <= 0.87 && r.q2 >= 0.68 && r.q2 <= 0.72 && r.ok3 && !r.st3 && r.piedra > 1.0 && r.movPiedra < 0.02 && r.tras > 0.5, r);
  r = await J(`p.hp=p.maxHp;g.playerStatuses=[];g.stoneTimer=0;g.aplicaEstadoSela('petrify');game.sim(8.1);const queda=g.playerStatuses.some(s=>s.type==='petrify');p.hp=1;g.aplicaEstadoSela('petrify');game.sim(8.2);return {queda,hp:p.hp}`);
  ok('Petrificación dura 8 s por carga y no mata', !r.queda && r.hp === 1, r);

  await base();
  r = await J(`g.playerStatuses=[];g.statusProtection={};g.stoneTimer=0;g.staggerBlock=0;g.staggerImmune=0;game.nivel(99);game.equipa('weapon.cracked_sword');g.screen='playing';g.closeMenu?.(false);p.atb=4;g.attackCooldown=0;g.rig.cancel?.();
    g.aplicaEstadoSela('silence');const ini=g.playerStatuses.find(s=>s.type==='silence')?.remaining||0;
    g.castSpellSlot(0);const atbCast=p.atb;g.attackCooldown=0;g.performMeleeCombo();const ataco=g.attackCooldown>0||Boolean(g.rig.busy);
    p.hp=1;game.sim(5.1);const queda=g.playerStatuses.some(s=>s.type==='silence');const hp=p.hp;g.castSpellSlot(1);const atbDespues=p.atb;
    return {ini:+ini.toFixed(2),atbCast,ataco,queda,hp,atbDespues}`);
  ok('Silencio: 5 s sin lanzar hechizos pero el arma sí, y no mata', Math.abs(r.ini - 5) < 0.05 && r.atbCast === 4 && r.ataco && !r.queda && r.hp === 1 && r.atbDespues < 4, r);
  r = await J(`g.playerStatuses=[];g.statusProtection={};g.screen='playing';game.nivel(99);game.equipa('weapon.cracked_sword');p.atb=4;g.spawnEnemy('aro_est','sabueso',5,6);const e=g.enemies[g.enemies.length-1];e.cooldown=99;e.specialCooldown=99;
    g.aplicaEstadoSela('silence');g.hud.aro.bolsa=false;g.gamepadModifier='none';game.sim(0.05);
    const antes=document.querySelectorAll('#aro .b[aria-label*="silenciado"]').length;
    game.sim(5.1);const despues=document.querySelectorAll('#aro .b[aria-label*="silenciado"]').length;
    return {antes,despues}`);
  ok('Silencio apaga el botón de hechizos en pantalla', r.antes >= 1 && r.despues === 0, r);

  await base();
  r = await J(`g.aplicaEstadoSela('bleed');const ini=g.playerStatuses.find(s=>s.type==='bleed')?.remaining||0;p.hp=p.maxHp;const x0=g.playerGroup.position.x,z0=g.playerGroup.position.z;g.keys.add('KeyW');game.sim(1.0);g.keys.delete('KeyW');g.velSela.set(0,0);
    const dist=Math.hypot(g.playerGroup.position.x-x0,g.playerGroup.position.z-z0);const hpCorre=p.hp;game.sim(1.0);const hpQuieta=p.hp;
    g.playerGroup.position.set(0,0,6);g.velSela.set(0,0);g.dodgeCooldown=0;g.dodgeTimer=0;const antesD=p.hp;g.performDodge();const danoDodge=antesD-p.hp;
    game.sim(7);const queda=g.playerStatuses.some(s=>s.type==='bleed');
    return {ini:+ini.toFixed(2),dist:+dist.toFixed(2),caida:+(((p.maxHp-hpCorre)/p.maxHp)/Math.max(0.01,dist)).toFixed(4),quieta:hpQuieta!==hpCorre,dodge:+(danoDodge/p.maxHp).toFixed(4),queda}`);
  ok('Sangrado: 0,5 % por metro corrido y 2 % por esquiva; quieta no hace nada; dura 8 s', Math.abs(r.ini - 8) < 0.05 && Math.abs(r.caida - 0.005) < 0.0012 && !r.quieta && Math.abs(r.dodge - 0.02) < 0.004 && !r.queda, r);
  r = await J(`p.hp=1;g.playerStatuses=[];g.aplicaEstadoSela('bleed');g.keys.add('KeyW');game.sim(1);g.keys.delete('KeyW');g.dodgeCooldown=0;g.dodgeTimer=0;g.performDodge();const hp=p.hp;game.sim(8);return {hp,queda:g.playerStatuses.length}`);
  ok('Sangrado no mata (deja 1 de vida)', r.hp === 1 && r.queda === 0, r);

  await base();
  r = await J(`p.hp=p.maxHp;g.invulnTimer=0;g.damagePlayer(30);const sin=p.hp;const d0=p.maxHp-sin;p.hp=p.maxHp;g.invulnTimer=0;g.aplicaEstadoSela('marked');g.damagePlayer(30);const con=p.hp;const d1=p.maxHp-con;
    g.playerStatuses=[];g.invulnTimer=0;p.hp=p.maxHp;g.damagePlayer(1,'marked',undefined,undefined);const dur=g.playerStatuses.find(s=>s.type==='marked')?.remaining||0;game.sim(4.9);const sigue=g.playerStatuses.some(s=>s.type==='marked');game.sim(0.2);const queda=g.playerStatuses.some(s=>s.type==='marked');return {d0,d1,ratio:+(d1/d0).toFixed(3),dur:+dur.toFixed(2),sigue,queda}`);
  ok('Marcado: recibe +20 % de daño y dura 5 s (igual que hoy)', Math.abs(r.ratio - 1.2) < 0.06 && Math.abs(r.dur - 5) < 0.05 && r.sigue && !r.queda, r);

  await base();
  r = await J(`g.aplicaEstadoSela('stagger',2);const ini=g.playerStatuses.find(s=>s.type==='stagger')?.remaining||0;const bloqueo=g.staggerBlock;
    const x0=g.playerGroup.position.x,z0=g.playerGroup.position.z;g.keys.add('KeyW');game.sim(0.3);g.keys.delete('KeyW');const movBloq=Math.hypot(g.playerGroup.position.x-x0,g.playerGroup.position.z-z0);
    g.attackCooldown=0;g.rig.cancel?.();g.golpea('d');const atacoBloq=g.attackCooldown>0||Boolean(g.rig.busy);
    const antes=g.playerStatuses.find(s=>s.type==='stagger')?.remaining||0;const re=g.aplicaEstadoSela('stagger',2);const trasRe=g.playerStatuses.find(s=>s.type==='stagger')?.remaining||0;
    game.sim(0.25);const x1=g.playerGroup.position.x,z1=g.playerGroup.position.z;g.keys.add('KeyW');game.sim(0.4);g.keys.delete('KeyW');const movLibre=Math.hypot(g.playerGroup.position.x-x1,g.playerGroup.position.z-z1);
    game.sim(3.0);g.playerStatuses=[];g.staggerBlock=0;const despues=g.aplicaEstadoSela('stagger',2);return {ini:+ini.toFixed(2),bloqueo:+bloqueo.toFixed(2),movBloq:+movBloq.toFixed(2),atacoBloq,re,igual:Math.abs(trasRe-antes)<0.05,movLibre:+movLibre.toFixed(2),despues,immune:g.staggerImmune}`);
  ok('Tambaleo: 0,5 s sin moverse ni atacar y 3 s inmune después', Math.abs(r.ini - 2) < 0.05 && Math.abs(r.bloqueo - 0.5) < 0.02 && r.movBloq < 0.05 && !r.atacoBloq && !r.re && r.igual && r.movLibre > 0.3 && r.despues, r);

  // ---- 4. Objetos: quitan su estado y protegen 20 s; antídoto quita tambien Tambaleo; pociones
  await base();
  const objetos = [['balsamo_sal', 'brine'], ['resina_templada', 'petrify'], ['diapason_cuarzo', 'silence'], ['venda_ceniza', 'bleed']];
  for (const [item, st] of objetos) {
    const q = await J(`g.playerStatuses=[];g.statusProtection={};g.stoneTimer=0;g.staggerBlock=0;g.staggerImmune=0;p.inventory['${item}']=1;g.screen='playing';
      g.aplicaEstadoSela('${st}');const tenia=g.playerStatuses.some(s=>s.type==='${st}');const usado=g.applyConsumableEffect('${item}');
      const quito=!g.playerStatuses.some(s=>s.type==='${st}');const prot=+(g.statusProtection['${st}']??0).toFixed(2);const quedaQty=p.inventory['${item}'];
      const bloqueado=g.aplicaEstadoSela('${st}');const sigueFuera=!g.playerStatuses.some(s=>s.type==='${st}');
      game.sim(20.1);const caducada=!(g.statusProtection['${st}']>0);const aplica=g.aplicaEstadoSela('${st}');const vuelve=g.playerStatuses.some(s=>s.type==='${st}');
      return {tenia,usado,quito,prot,quedaQty,bloqueado,sigueFuera,caducada,aplica,vuelve}`);
    ok(`${item}: quita ${st}, protege 20 s y luego vuelve a aplicarse`, q.tenia && q.usado && q.quito && Math.abs(q.prot - 20) < 0.05 && q.quedaQty === 0 && !q.bloqueado && q.sigueFuera && q.caducada && q.aplica && q.vuelve, q);
  }
  r = await J(`g.playerStatuses=[];g.statusProtection={};g.stoneTimer=0;g.staggerBlock=0;g.staggerImmune=0;p.inventory.antidote=1;g.aplicaEstadoSela('burn',5);g.aplicaEstadoSela('chill',5);g.aplicaEstadoSela('stagger',2);const usado=g.applyConsumableEffect('antidote');
    return {usado,burn:g.playerStatuses.some(s=>s.type==='burn'),chill:g.playerStatuses.some(s=>s.type==='chill'),stagger:g.playerStatuses.some(s=>s.type==='stagger'),bloqueo:g.staggerBlock}`);
  ok('Antídoto quita Quemadura, Frío y también Tambaleo', r.usado && !r.burn && !r.chill && !r.stagger && r.bloqueo === 0, r);

  await base();
  r = await J(`game.nivel(99);p.hp=1;g.playerStatuses=[];g.statusProtection={};p.inventory.potion_minor=1;p.inventory.potion_major=1;
    g.applyConsumableEffect('potion_minor');const menor=p.hp-1;p.hp=1;g.applyConsumableEffect('potion_major');const mayor=p.hp-1;return {max:p.maxHp,menor,mayor,m15:+(menor/p.maxHp).toFixed(3),m40:+(mayor/p.maxHp).toFixed(3)}`);
  ok('Poción menor cura al menos 15 % de la vida máxima y Mayor el 40 %', r.m15 >= 0.15 && r.m40 >= 0.40, r);

  // ---- 5. Pantalla: Estados en el menu y simbolos
  await base();
  r = await J(`g.openMenu('attributes');const h=g.hud;const i=h.menuEntries.findIndex(e=>e.id==='attr_estados');if(i>=0){h.menuSelectedIdx=i;h.renderMenuSelection();}
    const txt=document.querySelector('#menu-inspector')?.innerText||document.querySelector('#menu-modal')?.innerText||'';
    g.closeMenu(false);
    const tipos=['brine','petrify','silence','bleed'];
    return {i,txt:txt.slice(0,0),ok:['Salitre','Petrificación','Silencio','Sangrado'].every(n=>txt.includes(n)) && /1 % de la vida/.test(txt) && /Tres cargas/.test(txt) && /No puede lanzar hechizos/.test(txt) && /0,5 % de la vida/.test(txt)}`);
  ok('menú Estados muestra nombre y explicación de los cuatro', r.i >= 0 && r.ok, r);
  // comprobar que los cuatro iconos se dibujan en el HUD del jugador
  r = await J(`g.playerStatuses=[];g.statusProtection={};p.hp=p.maxHp;g.enemies=[];for(const t of ['brine','petrify','silence','bleed'])g.playerStatuses.push({type:t,remaining:10});
    g.screen='playing';game.sim(0.05);const sels=['brine','petrify','silence','bleed'].map(t=>document.querySelector('#player-hud [data-status-type="'+t+'"]')?true:false);
    return {sels}`);
  ok('los 4 estados nuevos salen con su icono en el HUD', r.sels.every(Boolean), r.sels);

  // ---- 5b. Iconos nuevos de estado: 128x128, medidas, seis a la vez y capturas
  r = await ev(`(async()=>{const ids=['burn','chill','frozen','marked','stagger','haste','brine','petrify','silence','bleed'];
    return await Promise.all(ids.map(id=>new Promise(res=>{const i=new Image();const ok=()=>res(i.naturalWidth===128&&i.naturalHeight===128);i.onload=ok;i.onerror=()=>res(false);i.src='assets/ui/estados/'+id+'.png';})))})()`);
  ok('los 10 dibujos de estado cargan a 128x128', r.length === 10 && r.every(Boolean), r);

  const geometria = () => ev(`(()=>{
    const out=[];
    for(const slot of document.querySelectorAll('.player-status-slot,.boss-status-slot')){
      const s=slot.getBoundingClientRect(), tag=(slot.dataset.statusType||slot.className.split(' ')[0]);
      const cerca=(r)=>Math.abs(r.left-s.left)<=1&&Math.abs(r.top-s.top)<=1&&Math.abs(r.width-s.width)<=1&&Math.abs(r.height-s.height)<=1;
      const dentro=(r)=>r.left>=s.left-1&&r.top>=s.top-1&&r.right<=s.right+1&&r.bottom<=s.bottom+1;
      for(const f of slot.querySelectorAll('.player-status-frame-img,.boss-status-frame-img')){const r=f.getBoundingClientRect();out.push({que:tag,tipo:'marco',ok:cerca(r),d:[+r.left.toFixed(1),+r.top.toFixed(1),+r.width.toFixed(1),+r.height.toFixed(1),+s.width.toFixed(1),+s.height.toFixed(1)]});}
      for(const i of slot.querySelectorAll('img.estado-icon')){const r=i.getBoundingClientRect();out.push({que:tag,tipo:'icono',ok:cerca(r)&&dentro(r),d:[+r.left.toFixed(1),+r.top.toFixed(1),+r.width.toFixed(1),+r.height.toFixed(1),+s.width.toFixed(1),+s.height.toFixed(1)]});}
      for(const i of slot.querySelectorAll('img')){const r=i.getBoundingClientRect();if(!dentro(r))out.push({que:tag,tipo:'fuera',ok:false,d:[r.left,r.top,r.right,r.bottom,s.left,s.top,s.right,s.bottom]});}
    }
    const fila=(sel,extras)=>{const row=document.querySelector(sel);if(!row)return null;const rr=row.getBoundingClientRect();const slots=[...row.querySelectorAll('.player-status-slot,.boss-status-slot')].map(x=>x.getBoundingClientRect());
      const dentro=rr.left>=-1&&rr.top>=-1&&rr.right<=innerWidth+1&&rr.bottom<=innerHeight+1&&slots.every(x=>x.left>=rr.left-1&&x.right<=rr.right+1&&x.top>=rr.top-1&&x.bottom<=rr.bottom+1);
      const desborde=row.scrollWidth>row.clientWidth+1||row.scrollHeight>row.clientHeight+1;
      const choca=extras.some(sel2=>{const o=document.querySelector(sel2);if(!o)return false;const r=o.getBoundingClientRect();if(!r.width||!r.height)return false;return !(rr.right<=r.left||rr.left>=r.right||rr.bottom<=r.top||rr.top>=r.bottom);});
      return {n:slots.length,dentro,desborde,choca,rect:[+rr.left.toFixed(1),+rr.top.toFixed(1),+rr.width.toFixed(1),+rr.height.toFixed(1)]};};
    const player=fila('#hud-statuses',['#aro','.player-bar-stage']);
    const boss=fila('#boss-hud-statuses',['#boss-hud-name']);
    const fs=document.querySelector('#hud-statuses .player-status-slot')?.getBoundingClientRect();
    const iguales=fs?[...document.querySelectorAll('#hud-statuses .player-status-slot')].every(x=>{const r=x.getBoundingClientRect();return Math.abs(r.width-fs.width)<=1&&Math.abs(r.height-fs.height)<=1;}):false;
    return {malos:out.filter(x=>!x.ok),revisados:out.length,player,boss,iguales};
  })()`);

  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await w(200);
  await J(`g.loadZone('vado_ceniza',0,6);for(const e of g.enemies){e.dead=true;try{g.scene.remove(e.group)}catch{}}g.enemies=[];g.closeMenu?.(false);g.closeShop?.(false);if(g.screen==='dialogue')g.closeDialogue?.(true);g.screen='playing';g.paused=false;
    g.playerStatuses=[{type:'brine',remaining:60},{type:'petrify',remaining:60,charges:2},{type:'silence',remaining:60},{type:'bleed',remaining:60},{type:'burn',remaining:60},{type:'chill',remaining:60}];
    g.statusProtection={};p.hp=p.maxHp;game.sim(0.05);return true`);
  // jefe con seis estados para medir su fila
  r = await J(`p.barreraVegaAbierta=true;g.loadZone('vega_cuarzo',-2,0);if(g.screen==='dialogue')g.closeDialogue?.(true);g.screen='playing';g.paused=false;const b=g.getActiveBoss();
    if(!b)return {boss:false};
    b.statuses=[{type:'burn',remaining:60},{type:'chill',remaining:60},{type:'frozen',remaining:60},{type:'marked',remaining:60},{type:'stagger',remaining:60},{type:'brine',remaining:60}];
    g.playerStatuses=[{type:'brine',remaining:60},{type:'petrify',remaining:60,charges:2},{type:'silence',remaining:60},{type:'bleed',remaining:60},{type:'burn',remaining:60},{type:'chill',remaining:60}];
    g.statusProtection={};p.hp=p.maxHp;game.sim(0.05);return {boss:true,rows:document.querySelectorAll('#boss-hud-statuses .boss-status-slot').length}`);
  ok('jefe con seis estados y Sela con seis para medir las filas', r.boss && r.rows === 6, r);
  const pid = ['burn','chill','frozen','marked','stagger','haste','brine','petrify','silence','bleed'];
  for (const [W, H] of [[1280, 720], [1920, 1080]]) {
    await c('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await w(200);
    // reafirmar los seis estados de Sela y del jefe tras cambiar el tamaño
    await J(`g.playerStatuses=[{type:'brine',remaining:60},{type:'petrify',remaining:60,charges:2},{type:'silence',remaining:60},{type:'bleed',remaining:60},{type:'burn',remaining:60},{type:'chill',remaining:60}];g.statusProtection={};p.hp=p.maxHp;const b=g.getActiveBoss();if(b)b.statuses=[{type:'burn',remaining:60},{type:'chill',remaining:60},{type:'frozen',remaining:60},{type:'marked',remaining:60},{type:'stagger',remaining:60},{type:'brine',remaining:60}];game.sim(0.05);return true`);
    const g = await geometria();
    ok(`${W}x${H}: marcos e iconos de estado miden lo mismo que su hueco y no se salen`, g.revisados > 0 && g.malos.length === 0, { revisados: g.revisados, malos: g.malos.slice(0, 4) });
    ok(`${W}x${H}: la fila de Sela con seis estados cabe y no tapa el aro ni la barra`, g.player && g.player.n === 8 && g.player.dentro && !g.player.desborde && !g.player.choca, g.player);
    ok(`${W}x${H}: la fila del jefe con seis estados cabe y no tapa el nombre`, g.boss && g.boss.n === 6 && g.boss.dentro && !g.boss.desborde && !g.boss.choca, g.boss);
    ok(`${W}x${H}: escudo y marca miden igual que los iconos nuevos`, g.iguales, null);
  }
  // Detalles del slot: imagen nueva, sin marco viejo encima, tiempo, cargas, título y lector
  r = await J(`const q=document.querySelector('#player-hud [data-status-type="petrify"]');const b=document.querySelector('#player-hud [data-status-type="brine"]');const h=document.querySelector('#player-hud [data-status-type="haste"]');
    return {img:q?.querySelector('img.estado-icon')?.getAttribute('src'),sinMarco:!q?.querySelector('.player-status-frame-img'),srcB:b?.querySelector('img.estado-icon')?.getAttribute('src'),cargas:q?.querySelector('.player-status-charges')?.textContent,timer:q?.querySelector('.player-status-timer')?.textContent,title:q?.getAttribute('title'),aria:q?.getAttribute('aria-label')}`);
  ok('Petrificación conserva tiempo, cargas, título y lector; Salitre usa su dibujo y sin marco viejo', r.img === 'assets/ui/estados/petrify.png' && r.sinMarco && r.srcB === 'assets/ui/estados/brine.png' && r.cargas === '×2' && /^\d+s$/.test(r.timer || '') && /2 cargas/.test(r.title || '') && r.title === r.aria, r);
  // todos los ids usan su imagen en HUD (jugador y jefe)
  r = await J(`g.playerStatuses=['burn','chill','frozen','marked','stagger','haste','brine','petrify','silence','bleed'].map((t,i)=>({type:t,remaining:60,charges:t==='petrify'?2:undefined}));
    g.statusProtection={};p.hp=p.maxHp;game.sim(0.05);
    return [...document.querySelectorAll('#player-hud .player-status-slot[data-status-type]')].map(x=>[x.dataset.statusType,x.querySelector('img.estado-icon')?.getAttribute('src')||''])`);
  ok('los 10 estados del jugador usan assets/ui/estados/ID.png', pid.every((id) => r.some(([t, s]) => t === id && s === `assets/ui/estados/${id}.png`)), r);

  // Captura real: Sela con Salitre, Petrificación, Silencio y Sangrado
  await c('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await w(200);
  await J(`g.loadZone('vado_ceniza',0,6);for(const e of g.enemies){e.dead=true;try{g.scene.remove(e.group)}catch{}}g.enemies=[];g.closeMenu?.(false);g.closeShop?.(false);if(g.screen==='dialogue')g.closeDialogue?.(true);g.screen='playing';g.paused=false;
    g.playerStatuses=[{type:'brine',remaining:30},{type:'petrify',remaining:30,charges:2},{type:'silence',remaining:30},{type:'bleed',remaining:30}];g.statusProtection={};p.hp=p.maxHp;game.sim(0.05);return true`);
  await w(700);
  fs.mkdirSync(`${R}/.pruebas/estados`, { recursive: true });
  fs.writeFileSync(`${R}/.pruebas/estados/juego.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));

  // Menú donde se explican los estados + captura
  await J(`g.openMenu('attributes');const h=g.hud;const i=h.menuEntries.findIndex(e=>e.id==='attr_estados');if(i>=0){h.menuSelectedIdx=i;h.renderMenuSelection();}return i`);
  await w(300);
  for (let k = 0; k < 30; k++) { await w(120); if (await ev(`(()=>{const im=[...document.querySelectorAll('#menu-inspector .est-icono')];return im.length>=10&&im.every(i=>i.complete&&i.naturalWidth===128)})()`)) break; }
  fs.writeFileSync(`${R}/.pruebas/estados/juego_menu.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
  r = await J(`const h=g.hud;const im=[...document.querySelectorAll('#menu-inspector .est-icono')];
    const okEst=im.length===10&&im.every(i=>/assets\\/ui\\/estados\\/[a-z]+\\.png/.test(i.getAttribute('src')||'')&&i.naturalWidth===128&&i.naturalHeight===128);
    h.setMenuTab('craft');const j=h.menuEntries.findIndex(e=>e.id==='craft_balsamo_sal');if(j>=0){h.menuSelectedIdx=j;h.renderMenuSelection();}
    const ayuda=[...document.querySelectorAll('#menu-inspector .insp-lore .est-icono')].map(i=>i.getAttribute('src'));
    g.closeMenu(false);return {okEst,n:im.length,ayuda}`);
  ok('el menú de Estados y la ayuda de recetas usan los dibujos nuevos', r.okEst && r.ayuda.includes('assets/ui/estados/brine.png'), r);

  // Llaves de todas las hojas de estilos/
  const hojas = fs.readdirSync(path.join(R, 'estilos')).filter((f) => f.endsWith('.css'));
  const malas = hojas.filter((f) => {
    const s = fs.readFileSync(path.join(R, 'estilos', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
    let d = 0; for (const ch of s) { if (ch === '{') d++; else if (ch === '}') { d--; if (d < 0) return true; } } return d !== 0;
  });
  ok('las llaves de todas las hojas de estilos/ cuadran', hojas.length > 0 && malas.length === 0, malas);
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  // ---- 6. Guardar y cargar, incluida partida vieja
  await base();
  await J(`p.inventory.balsamo_sal=2;p.inventory.venda_ceniza=1;if(!p.discoveredRecipes.includes('craft_balsamo_sal'))p.discoveredRecipes.push('craft_balsamo_sal');return true`);
  await ev(`window.dispatchEvent(new Event('pagehide'))`); await w(450);
  await carga('#btn-continue');
  r = await J(`return {b:p.inventory.balsamo_sal,v:p.inventory.venda_ceniza,rec:p.discoveredRecipes.includes('craft_balsamo_sal'),nuevas:['craft_balsamo_sal','craft_resina_templada','craft_diapason_cuarzo','craft_venda_ceniza'].filter(x=>p.discoveredRecipes.includes(x)).length}`);
  ok('guardar y cargar conserva objetos y recetas nuevas', r.b === 2 && r.v === 1 && r.rec && r.nuevas === 4, r);
  await ev(`(()=>{const g=game.interno;const s=JSON.parse(JSON.stringify(g.snapshotProgress()));delete s.discoveredRecipes;for(const k of ['balsamo_sal','resina_templada','diapason_cuarzo','venda_ceniza'])delete s.inventory[k];s.level=1;s.xp=0;s.bossesDefeated={centinela:false,maren:false,rey_ciego:false};s.pendingBossDrops=[];localStorage.setItem('juramento_cuarzo_save_v1',JSON.stringify(s));return true})()`);
  await carga('#btn-continue');
  r = await J(`return {zona:g.currentZone.id,rec:p.discoveredRecipes.includes('craft_balsamo_sal')&&p.discoveredRecipes.includes('craft_venda_ceniza'),inventario:Object.keys(p.inventory).length}`);
  ok('partida vieja sin los objetos nuevos carga y recibe las recetas iniciales nuevas', r.zona && r.rec, r);

  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log('RESULTADO estados:', fallos, 'fallos');
} catch (e) { console.log('ERROR', e.stack || e.message); process.exitCode = 1; }
finally { ch.kill(); srv.kill(); await w(300); try { limpiarPerfil(); } catch {} }
