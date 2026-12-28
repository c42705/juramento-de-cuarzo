// Idiomas: con el idioma de mentira (zz) recorre título, menús, tienda, tutorial, HUD, diálogos y finales,
// y lista los textos que no se sacaron (debe haber cero en español). Con español compara las capturas de los menús.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/idiomas.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 9600 + process.pid % 200, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1600,987', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, fallos = 0; const pend = {}, logs = [];
const ve = (ok, que, det = '') => { if (!ok) fallos++; console.log(ok ? ' bien ' : ' FALLO', que, typeof det === 'string' ? det : JSON.stringify(det)); };
const BASE_IMG = O + '/idiomas_base';
const MALOS_TOTAL = [];
try {
  let t; for (let i = 0; i < 100 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 300)); return r.result.result?.value; };
  const K = async (code, key = code, v = 0) => { for (const type of ['keyDown', 'keyUp']) await c('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: v }); await w(140); };
  const pulsa = async (sel) => { const p = await ev(`(()=>{const b=[...document.querySelectorAll(${JSON.stringify(sel)})].find(b=>b.offsetParent);if(!b)return null;b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); if (!p) return false; for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await w(180); return true; };
  const foto = async (n, dest) => { await w(250); fs.writeFileSync(`${dest}/${n}`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 90 })).result.data, 'base64')); };

  const scan = async (etiqueta, raiz = 'body') => {
    const malos = await ev(`(()=>{const raiz=document.querySelector('${raiz}');if(!raiz)return ['sin raiz'];
      const permitido=/^(PS\\d?|HP|ATK|DEF|MAG|VEL|PV|ATB|SFX|Nv\\.?|L\\d|R\\d|PAD|OPT|Sela|COMBO|Auto|BOSS RUSH|\\d+[×%]?|[×+\\-–—·.,:()\\/¡!?¿'"«»]|I{1,3}|[A-Z])$/;
      const limpio=(s)=>{let x=String(s).trim(); while(true){const y=x.replace(/\\[\\[[^\\[\\]]*\\]\\]/g,'').replace(/\\[\\[[\\s\\S]*$/g,''); if(y===x)break; x=y;} x=x.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g,' ').trim(); if(!x)return true; return x.split(/\\s+/).every((w)=>permitido.test(w));};
      const visible=(el)=>{if(!el)return false;let e=el;while(e&&e!==document.body){const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden'||Number(cs.opacity)===0)return false;if(e.getAttribute('aria-hidden')==='true')return false;e=e.parentElement}const r=el.getBoundingClientRect();return r.width>0&&r.height>0};
      const out=[];
      const tw=document.createTreeWalker(raiz,NodeFilter.SHOW_TEXT);let n;
      while(n=tw.nextNode()){const s=n.nodeValue.trim();if(!/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2}/.test(s))continue;const el=n.parentElement;if(!el||!visible(el)||el.closest('script,style'))continue;if(limpio(s)||limpio(el.textContent))continue;const cont=el.closest('.insp-lore,.insp-passive,.insp-type,.insp-desc,.rpg-card-sub,.rpg-card-name,.dlg-text,.acq-description,.ending-slide-text');if(cont&&limpio(cont.textContent))continue;out.push('TXT: '+s.slice(0,120));}
      for(const el of raiz.querySelectorAll('[aria-label],[title],[alt],[placeholder]')){if(!visible(el))continue;for(const a of ['aria-label','title','alt','placeholder']){const v=el.getAttribute(a);if(v&&/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2}/.test(v)&&!limpio(v))out.push(a.toUpperCase()+': '+v.slice(0,100));}}
      return [...new Set(out)]})()`);
    if (malos.length) { console.log('  sin sacar en', etiqueta, malos.length); for (const m of malos.slice(0, 10)) console.log('    ', m); MALOS_TOTAL.push(...malos.map((m) => etiqueta + ' › ' + m)); }
    return malos.length;
  };

  await c('Runtime.enable'); await c('Page.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await c('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  const carga = async () => {
    await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}` });
    for (let i = 0; i < 120; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  };
  await carga();
  ve(await ev(`document.documentElement.lang`) === 'es', 'con español el html lleva lang="es"');

  // ---------------- 1. Idioma de mentira: recorrido de pantallas ----------------
  await ev(`game.interno.setIdioma('zz')`); await w(250);
  await scan('título', '#title-screen');
  await ev(`document.querySelector('#btn-title-options').click()`); await w(250);
  await scan('menú Sistema (título)', '#menu-modal');

  await ev(`(()=>{const g=game.interno,p=g.progress;if(g.screen!=='playing'){g.closeDialogue?.(true);g.screen='playing';g.updateTouchControls?.()}
    Object.assign(p,{coins:347,unlockedWeapons:['weapon.sun_edge','weapon.frost_fang','weapon.quartz_dagger','weapon.vado_blade','weapon.cracked_sword'],ownedEquipment:['armor.sentinel_cuirass','armor.frost_mantle','armor.ash_vest','armor.worn_coat','armor.marked_rags','acc.miner_lamp','acc.ember_ring','acc.swift_boots','acc.none'],equippedWeapon:'weapon.quartz_dagger',equippedArmor:'armor.sentinel_cuirass',equippedAccessory:'acc.ember_ring',discoveredRooms:['vado_ceniza','prados_ceniza','sendero_molino','vega_cuarzo','cripta_ceniza','sima_cuarzo'],inventory:{...p.inventory,potion_minor:6,potion_major:2,antidote:3,crystal_splinter:4,resurrection_ember:1,quartz_dust:14,cracked_bolt:7,vein_core:4}});
    p.bossesDefeated.centinela=p.bossesDefeated.maren=true;game.sim(0.1);})()`); await w(200);
  for (const tab of ['map', 'journal', 'inventory', 'attributes', 'equipment', 'skills', 'craft', 'system']) {
    await ev(`(()=>{const g=game.interno;if(g.screen==='menu')g.closeMenu(false);g.openMenu('${tab}');})()`); await w(tab === 'map' ? 250 : 100);
    await scan('menú › ' + tab, '#menu-modal');
    if (tab === 'equipment') for (const sub of ['armor', 'accessory']) { await ev(`(()=>{const h=game.interno.hud;h.equipSubCat='${sub}';h.menuSelectedIdx=0;h.refreshMenuView();})()`); await w(80); await scan('menú › equipo › ' + sub, '#menu-modal'); }
    if (tab === 'inventory') { await ev(`(()=>{const h=game.interno.hud;h.invSubCat='material';h.menuSelectedIdx=0;h.refreshMenuView();})()`); await w(80); await scan('menú › objetos › material', '#menu-modal'); }
    if (tab === 'craft') { await ev(`(()=>{const h=game.interno.hud;h.abreFicha('craft_potion_major_t1');})()`); await w(120); await scan('menú › ficha de material', '#ficha-modal'); await ev(`(()=>{game.interno.hud.cierraFicha(false);})()`); }
  }
  await ev(`(()=>{const g=game.interno;if(g.screen==='menu')g.closeMenu(false);g.openShop('shop_vado');})()`); await w(200);
  for (const tab of ['buy', 'sell', 'craft']) { await ev(`(()=>{const h=game.interno.hud;h.shopTab='${tab}';const i=h.shopEntries.findIndex(e=>e.id==='antidote');h.shopSelectedIdx=Math.max(0,i);h.refreshShopView();})()`); await w(100); await scan('tienda › ' + tab, '#shop-modal'); }
  await ev(`(()=>{const g=game.interno;if(g.screen==='shop')g.closeShop(false);})()`); await w(100);

  // Diálogo con opciones y registro
  await ev(`(()=>{const g=game.interno;if(g.screen!=='playing')g.screen='playing';g.openDialogue('vado_elder_start');})()`); await w(150);
  await ev(`(()=>{const h=game.interno.hud;for(let i=0;i<4;i++){if(h.dlgTyping)h.handleDialogueAccept();if(h.dlgChoices.classList.contains('hidden')&&h.dlgLineIdx<h.dlgLines.length-1)h.handleDialogueAccept();}})()`); await w(150);
  await scan('diálogo y opciones', '#dialogue-layer');
  await ev(`(()=>{game.interno.hud.toggleDialogueHistory();})()`); await w(100); await scan('diálogo › registro', '#dlg-history-modal');
  await ev(`(()=>{const h=game.interno.hud;h.toggleDialogueHistory();game.interno.closeDialogue(true);})()`); await w(100);

  // HUD: custodio, estados, combo y aro
  await ev(`(()=>{const g=game.interno;g.screen='playing';g.spawnEnemy('calienta','centinela',g.playerGroup.position.x+3,g.playerGroup.position.z);g.playerStatuses.length=0;g.playerStatuses.push({type:'burn',remaining:5},{type:'chill',remaining:4},{type:'petrify',remaining:3,charges:2},{type:'haste',remaining:5});g.hitComboCount=4;g.hitComboTimer=3;game.sim(0.1);})()`); await w(250);
  await scan('HUD', '#ui-root');

  // Tutorial de armas y práctica
  await ev(`(()=>{const g=game.interno;g.openMenu('system');})()`); await w(120);
  const hayTut = await ev(`(()=>{const h=game.interno.hud;const e=h.menuEntries.find(e=>e.id==='sys_tutorial_armas');if(e)e.onPrimary();return !!e})()`);
  if (hayTut) {
    await w(350); await scan('tutorial de armas', '#tutorial');
    const btn = await pulsa('#tutorial button'); await w(600);
    if (await ev(`!!document.querySelector('#practica')`)) await scan('tutorial › práctica', '#practica');
  }

  // Finales y derrota
  await ev(`(()=>{const g=game.interno,h=g.hud;if(document.querySelector('#tutorial'))document.querySelector('#tutorial button').click();g.closeDialogue?.(true);h.showEnding('ending_shatter',123);})()`); await w(150);
  await scan('epílogo', '#ending-modal');
  await ev(`(()=>{const h=game.interno.hud;for(let i=0;i<8;i++)h.advanceEndingSlide();})()`); await w(120); await scan('epílogo › créditos', '#ending-modal');
  await ev(`(()=>{const h=game.interno.hud;h.showEnding(null,0);h.showGameOver(true,()=>{});})()`); await w(120); await scan('derrota', '#ending-modal');
  await ev(`(()=>{const h=game.interno.hud;h.showEnding(null,0);h.showCaida(2,()=>{},()=>{});})()`); await w(120); await scan('caída con ascua', '#ending-modal');
  await ev(`(()=>{const h=game.interno.hud;h.showEnding(null,0);})()`); await w(80);
  ve(MALOS_TOTAL.length === 0, 'idioma de mentira: cero textos sin sacar', MALOS_TOTAL.length ? MALOS_TOTAL.slice(0, 14) : '0');

  // ---------------- 2. Selector en Sistema: ratón, teclado, mando y persistencia ----------------
  await ev(`game.interno.setIdioma('es');game.interno.openMenu('system');`); await w(150);
  const selSys = `(()=>{const h=game.interno.hud;h.setMenuTab('system');const i=h.menuEntries.findIndex(e=>e.id==='sys_idioma');h.menuSelectedIdx=i;h.renderMenuSelection();return i})()`;
  const idxIdioma = await ev(selSys);
  ve(idxIdioma >= 0 && await ev(`game.interno.hud.menuEntries[${idxIdioma}].name`) === 'Idioma', 'Sistema tiene el selector Idioma');
  ve(await ev(`document.querySelector('#menu-inspector [data-idioma="es"]')?.textContent==='Español'&&document.querySelector('#menu-inspector [data-idioma="en"]')?.textContent==='English'`), 'el selector enseña «Idioma: Español / English»');
  ve(await ev(`document.querySelector('#menu-inspector').innerText.includes('Idioma: Español / English')`), 'texto del selector visible en la ficha');
  // ratón
  ve(await pulsa('#menu-inspector [data-idioma="en"]') && await ev(`document.documentElement.lang`) === 'en', 'ratón: cambia a English y pone lang="en"');
  ve(await ev(`JSON.parse(localStorage.getItem('juramento_cuarzo_settings_v1')).idioma`) === 'en', 'el idioma se guarda en los ajustes');
  ve(await ev(`document.querySelector('#menu-inspector [data-idioma="en"]')?.classList.contains('active')`), 'el botón activo sigue al idioma');
  // teclado
  await ev(selSys); await w(80);
  await K('ArrowRight', 'ArrowRight', 39);
  ve(await ev(`document.documentElement.lang`) === 'es', 'teclado: flecha derecha cambia a Español');
  await K('ArrowLeft', 'ArrowLeft', 37);
  ve(await ev(`document.documentElement.lang`) === 'en', 'teclado: flecha izquierda cambia a English');
  await K('ArrowLeft', 'ArrowLeft', 37);
  ve(await ev(`document.documentElement.lang`) === 'es', 'teclado: vuelve a Español');
  // mando
  await ev(`(()=>{const b=Array.from({length:18},()=>({pressed:false,value:0}));window.__PAD={pad:{axes:[0,0,0,0],buttons:b,id:'Robot PS5',index:0,connected:true,mapping:'standard'},b};navigator.getGamepads=()=>[window.__PAD.pad];const g=game.interno;g.prevGamepadButtons=[];g.prevStickDirX=0;g.prevStickDirY=0;g.gpNavCooldown=0;})()`);
  const pad = async (i) => { await ev(`(()=>{const {b}=window.__PAD;b[${i}].pressed=true;b[${i}].value=1;game.sim(0.07);b[${i}].pressed=false;b[${i}].value=0;game.sim(0.07)})()`); await w(80); };
  await ev(selSys); await w(80);
  await pad(15);
  ve(await ev(`document.documentElement.lang`) === 'en', 'mando: cruceta derecha cambia a English');
  await pad(14);
  ve(await ev(`document.documentElement.lang`) === 'es', 'mando: cruceta izquierda vuelve a Español');
  await ev(`navigator.getGamepads=()=>[]`);
  // persistencia al recargar
  await ev(`(()=>{const g=game.interno;if(g.screen!=='menu')g.openMenu('system');const h=g.hud;h.setMenuTab('system');const i=h.menuEntries.findIndex(e=>e.id==='sys_idioma');h.menuSelectedIdx=i;h.renderMenuSelection();})()`); await w(120);
  ve(await pulsa('#menu-inspector [data-idioma="en"]') && await ev(`document.documentElement.lang`) === 'en', 'ratón (2): vuelve a English antes de recargar');
  await carga();
  ve(await ev(`document.documentElement.lang`) === 'en' && await ev(`!!document.querySelector('#btn-title-options')`), 'al recargar se conserva el inglés');
  ve(await ev(`document.querySelector('#btn-title-options').textContent.length>0`), 'la pantalla de título tiene sus textos al recargar');
  ve(await ev(`JSON.parse(localStorage.getItem('juramento_cuarzo_settings_v1')).idioma`) === 'en', 'idioma inglés persistido en ajustes');
  // los rótulos dibujados se encuentran también con el texto en inglés
  for (const [txt, img] of [['CRITICAL!', 'critical'], ['GUARD BROKEN!', 'break'], ['PERFECT PARRY!', 'perfect_parry']]) {
    await ev(`document.getElementById('anuncio').replaceChildren();game.interno.hud.spawnFloatingNumber(300, 300, '${txt}', 'normal')`);
    ve(await ev(`(document.querySelector('#anuncio img')?.src ?? '').includes('${img}')`), `inglés: ${txt} sale con su logotipo`);
  }
  // volver a español para las capturas
  await ev(`(()=>{try{const s=JSON.parse(localStorage.getItem('juramento_cuarzo_settings_v1'));s.idioma='es';localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify(s))}catch{};game.interno.setIdioma('es');})()`);
  ve(await ev(`document.documentElement.lang`) === 'es', 'lang vuelve a es');

  // ---------------- 3. Español: capturas de los menús iguales a las de antes ----------------
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await carga();
  await ev(`document.querySelector('#btn-start').click()`); for (let i = 0; i < 60; i++) { await w(150); if (await ev(`game.state.screen==='playing'`)) break; } await w(600);
  await ev(`(()=>{const g=game.interno,p=g.progress;if(g.screen!=='playing'){g.closeDialogue?.(true);g.screen='playing';g.updateTouchControls?.()}Object.assign(p,{coins:347,unlockedWeapons:['weapon.sun_edge','weapon.frost_fang','weapon.quartz_dagger','weapon.vado_blade','weapon.cracked_sword'],ownedEquipment:['armor.sentinel_cuirass','armor.frost_mantle','armor.ash_vest','armor.worn_coat','armor.marked_rags','acc.miner_lamp','acc.ember_ring','acc.swift_boots','acc.none'],equippedWeapon:'weapon.quartz_dagger',equippedArmor:'armor.sentinel_cuirass',equippedAccessory:'acc.ember_ring',discoveredRooms:['vado_ceniza','prados_ceniza','sendero_molino','vega_cuarzo','cripta_ceniza','sima_cuarzo'],inventory:{...p.inventory,potion_minor:6,potion_major:2,antidote:3,crystal_splinter:4,resurrection_ember:1,quartz_dust:14,cracked_bolt:7}});p.bossesDefeated.centinela=p.bossesDefeated.maren=true;p.equipos.length=0;game.sim(0.1);})()`); await w(250);
  await ev(`(()=>{const st=document.createElement('style');st.textContent='*{animation:none!important;transition:none!important} #game-canvas,.sela-viva{visibility:hidden!important}';document.head.appendChild(st);document.getElementById('game-canvas')?.style.setProperty('visibility','hidden','important');document.querySelectorAll('.sela-viva').forEach(c=>c.style.setProperty('visibility','hidden','important'));})()`); await w(120);
  const DIR = O + '/idiomas_es'; fs.mkdirSync(DIR, { recursive: true });
  await ev(`(()=>{const g=game.interno;g.openMenu('equipment');const h=g.hud;h.menuSelectedIdx=1;h.refreshMenuView();})()`); await w(100); await foto('equipment_1__talla_1600.jpg', DIR);
  await ev(`(()=>{const g=game.interno,h=g.hud;h.setMenuTab('inventory');const i=h.menuEntries.findIndex(e=>e.id==='resurrection_ember');h.menuSelectedIdx=Math.max(0,i);h.refreshMenuView();})()`); await foto('inventory_3__talla_1600.jpg', DIR);
  await ev(`(()=>{const g=game.interno,h=g.hud;h.setMenuTab('skills');const i=h.menuEntries.findIndex(e=>e.id==='storm_lash');h.menuSelectedIdx=i>=0?i:Math.min(5,Math.max(0,h.menuEntries.length-1));h.refreshMenuView();})()`); await foto('skills_5__talla_1600.jpg', DIR);
  await ev(`(()=>{const g=game.interno,h=g.hud;h.setMenuTab('craft');h.menuSelectedIdx=Math.min(2,Math.max(0,h.menuEntries.length-1));h.refreshMenuView();})()`); await foto('craft_2__talla_1600.jpg', DIR);
  await ev(`(()=>{const g=game.interno;g.closeMenu(false);g.openShop('shop_vado');const h=g.hud;h.shopTab='buy';const i=h.shopEntries.findIndex(e=>e.id==='antidote');h.shopSelectedIdx=Math.max(0,i);h.refreshShopView();})()`); await foto('tienda_1_buy_talla_1600.jpg', DIR);

  if (fs.existsSync(BASE_IMG)) {
    const py = `import sys,os,json
from PIL import Image
import numpy as np
base, nuevo = sys.argv[1], sys.argv[2]
res=[]
for f in sorted(os.listdir(base)):
    if not f.endswith('.jpg'): continue
    a=np.asarray(Image.open(os.path.join(base,f)).convert('RGB')).astype(int)
    b=np.asarray(Image.open(os.path.join(nuevo,f)).convert('RGB')).astype(int)
    if a.shape!=b.shape: res.append([f,1.0]); continue
    d=(np.abs(a-b).max(axis=2)>12).mean()
    res.append([f,float(d)])
print(json.dumps(res))`;
    const r = await new Promise((resolve) => { const p = spawn('python3', ['-c', py, BASE_IMG, DIR]); let o = ''; p.stdout.on('data', (d) => (o += d)); p.on('close', () => resolve(o)); });
    const res = JSON.parse(r || '[]');
    const peor = res.reduce((m, x) => Math.max(m, x[1]), 0);
    ve(res.length >= 5 && peor < 0.004, 'español: capturas de los menús iguales a las de antes', res.map((x) => `${x[0].replace('__talla_1600.jpg', '')} ${(x[1] * 100).toFixed(2)}%`).join(' · '));
  } else ve(false, 'faltan las capturas de referencia', BASE_IMG);

  ve(!logs.length, 'sin errores de consola', [...new Set(logs)].slice(0, 4));
  console.log(`RESUMEN idiomas: ${fallos} fallos · textos sin sacar: ${MALOS_TOTAL.length} · errores consola: ${[...new Set(logs)].length}`);
} catch (e) { fallos++; console.log('ERROR', e.message); } finally { ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(fallos || logs.length ? 1 : 0); }
