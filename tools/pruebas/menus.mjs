// Menus: teclado, mando y raton; tienda y menu completos; textos y foco a 1920x1080, 1280x720, 960x540 y letra al 130 %
// Uso: node --experimental-websocket tools/pruebas/menus.mjs
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 9200 + process.pid % 200, PD = PW + 300, perfil = `${O}/perfil${process.pid}`; fs.mkdirSync(perfil, { recursive: true });
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1920,1167', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
let id = 0, fallos = 0; const pend = {}, logs = [];
const ve = (ok, q, x = '') => { if (!ok) fallos++; console.log(ok ? ' bien ' : ' FALLO', q, typeof x === 'string' ? x : JSON.stringify(x)); };
try {
  let t; for (let i = 0; i < 100 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 100) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 250)); return r.result.result?.value; };
  const K = async (code, key = code, v = 0) => { for (const type of ['keyDown', 'keyUp']) await c('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: v }); await w(120); };
  const pulsa = async (sel) => { const p = await ev(`(()=>{const b=[...document.querySelectorAll(${JSON.stringify(sel)})].find(b=>b.offsetParent);if(!b)return null;b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); if (!p) return false; for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await w(140); return true; };
  const tallaP = async (W, H) => { await c('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false }); await w(250); };

  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await tallaP(1920, 1080);
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}` });
  for (let i = 0; i < 120; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`); await w(2300);
  await ev(`(()=>{const g=game.interno,p=g.progress;if(g.screen!=='playing'){g.closeDialogue?.(true);g.screen='playing';g.updateTouchControls?.()}
    Object.assign(p,{unlockedWeapons:['weapon.sun_edge','weapon.frost_fang','weapon.quartz_dagger','weapon.vado_blade','weapon.cracked_sword'],ownedEquipment:['armor.sentinel_cuirass','armor.frost_mantle','armor.ash_vest','armor.worn_coat','armor.marked_rags','acc.miner_lamp','acc.ember_ring','acc.swift_boots','acc.none'],equippedWeapon:'weapon.quartz_dagger',equippedArmor:'armor.sentinel_cuirass',equippedAccessory:'acc.ember_ring',discoveredRooms:['vado_ceniza','prados_ceniza','sendero_molino','vega_cuarzo','cripta_ceniza','sima_cuarzo'],inventory:{...p.inventory,potion_minor:6,potion_major:2,antidote:3,crystal_splinter:4,resurrection_ember:1,quartz_dust:14,cracked_bolt:7,vein_core:4}});
    p.bossesDefeated.centinela=p.bossesDefeated.maren=true;game.sim(0.1);g.sellInShop('vein_core','item');g.hud.menuCoinDisplay?.updateDisplay(p.coins);return p.coins})()`);
  await w(300);
  const H = 'game.interno.hud', G = 'game.interno', S = 'game.interno.progress';
  const est = () => ev(`[${H}.activeMenuTab,${H}.menuSelectedIdx,document.body.classList.contains('capa')].join()`);
  const foco = (raiz = '#menu-modal') => ev(`(()=>{const s=document.querySelector('${raiz} .rpg-item-card.selected')||document.querySelector('${raiz} .sel-equipo.active')||document.querySelector('${raiz} .rpg-tab.active');if(!s)return false;const r=s.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1})()`);

  // ---- Teclado: abrir, cuadricula, pestanas, subcategorias y cambios
  await K('KeyM', 'm', 77);
  ve(await ev(`${G}.screen==='menu'&&${H}.menuModal.classList.contains('visible')`), 'M abre el menu');
  await ev(`${H}.setMenuTab('inventory')`); await w(120);
  ve(await ev(`${H}.activeMenuTab`) === 'inventory' && await ev(`document.querySelector('#menu-list').classList.contains('rejilla')`), 'la bolsa se pinta en cuadricula');
  await K('ArrowRight', 'ArrowRight', 39); await K('ArrowDown', 'ArrowDown', 40);
  ve(await ev(`${H}.menuSelectedIdx`) === 6, 'la cuadricula se recorre en las dos direcciones (0 -> 1 -> 6)', await est());
  ve(await foco('#menu-modal'), 'el foco de la bolsa sigue visible');
  await K('ArrowDown', 'ArrowDown', 40);
  ve(await ev(`${H}.menuSelectedIdx`) === 6, 'no se sale por abajo de la bolsa', await est());
  await K('BracketRight', ']', 221); ve(await ev(`${H}.invSubCat`) === 'consumable', 'R2 cambia de tipo de objeto con el teclado');
  await K('BracketLeft', '[', 219);
  await K('KeyE', 'e', 69); ve(await ev(`${H}.activeMenuTab`) === 'attributes', 'E pasa de pestana', await ev(`${H}.activeMenuTab`));
  await K('KeyQ', 'q', 81); ve(await ev(`${H}.activeMenuTab`) === 'inventory', 'Q vuelve atras', await ev(`${H}.activeMenuTab`));
  // habilidades: cambiar boton con flechas y colocar con Intro
  await ev(`${H}.setMenuTab('skills')`); await w(120);
  const sk0 = await ev(`${H}.skillAssignSlot`);
  await K('ArrowRight', 'ArrowRight', 39);
  const sk1 = await ev(`${H}.skillAssignSlot`);
  ve(sk1 === (sk0 + 1) % 4, 'en Habilidades las flechas cambian de boton', `${sk0}->${sk1}`);
  const asignado = await ev(`(()=>{const h=${H},g=${G},p=${S};h.menuSelectedIdx=h.menuEntries.findIndex(e=>!e.primaryDisabled);h.renderMenuSelection();const e=h.menuEntries[h.menuSelectedIdx];const antes=[...p.equippedSpells];document.querySelector('#menu-modal [data-insp-primary]')?.click();return {antes,despues:[...p.equippedSpells],slot:h.skillAssignSlot,nombre:e?.name}})()`);
  ve(asignado.antes.join() !== asignado.despues.join() || asignado.antes.includes(asignado.despues[asignado.slot]), 'poner una habilidad en el boton elegido', asignado);
  // equipo: cambiar arma con Intro
  await ev(`${H}.setMenuTab('equipment')`); await w(100);
  const eqCambio = await ev(`(()=>{const h=${H},p=${S};const i=h.menuEntries.findIndex(e=>e.id==='weapon.frost_fang');h.menuSelectedIdx=i;h.renderMenuSelection();return i})()`);
  await K('Enter', 'Enter', 13); await w(150);
  if (await ev(`${H}.huecoFoco`) >= 0) await K('Enter', 'Enter', 13); // con varios huecos, el segundo Intro confirma el de la mano
  await w(250);
  ve(await ev(`${S}.equippedWeapon`) === 'weapon.frost_fang', 'Intro equipa el arma elegida', await ev(`${S}.equippedWeapon`));
  // forja: M abre la ficha y Escape la cierra devolviendo foco
  await ev(`${H}.setMenuTab('craft')`); await w(100);
  await ev(`(()=>{const h=${H};h.menuSelectedIdx=h.menuEntries.findIndex(e=>e.id==='craft_potion_major_t1');h.renderMenuSelection()})()`);
  await K('KeyM', 'm', 77); await w(150);
  ve(await ev(`${H}.isFichaOpen()`), 'M abre la Ficha de material');
  await K('Escape', 'Escape', 27); await w(150);
  ve(!(await ev(`${H}.isFichaOpen()`)) && await ev(`document.activeElement?.closest('.rpg-item-card')!==null`), 'Escape cierra la ficha y devuelve el foco a la receta');
  // volver a la pestana de equipo con procesos rapidos antes de la tienda
  await ev(`${H}.setMenuTab('equipment')`); await w(100);

  // ---- Raton: pestanas, tarjetas, subcategorias y boton principal
  ve(await pulsa('#menu-tabs .rpg-tab[data-tab="inventory"]'), 'raton: pestana Objetos');
  ve(await ev(`${H}.activeMenuTab`) === 'inventory', 'raton cambia de pestana');
  ve(await pulsa('#menu-subbar .rpg-slot-btn[data-cat="material"]') && await ev(`${H}.invSubCat`) === 'material', 'raton: subcategoria de la bolsa');
  ve(await pulsa('#menu-list .rpg-item-card:nth-of-type(2)') && await ev(`${H}.menuSelectedIdx`) === 1, 'raton: elige una tarjeta');
  ve(await foco('#menu-modal'), 'foco visible tras el raton');
  await ev(`${H}.setMenuTab('equipment')`); await w(100);
  await ev(`(()=>{const h=${H};h.menuSelectedIdx=h.menuEntries.findIndex(e=>e.id==='weapon.vado_blade');h.renderMenuSelection()})()`);
  ve(await pulsa('#menu-inspector [data-insp-primary]') && (await ev(`${H}.huecoFoco`) < 0 || await pulsa(`[data-hueco="${await ev(`${S}.equipoActivo`)}"]`)) && await ev(`${S}.equippedWeapon`) === 'weapon.vado_blade', 'raton: equipar desde la ficha');
  await K('Escape', 'Escape', 27); await w(150);
  ve(await ev(`${G}.screen`) === 'playing', 'Escape cierra el menu');

  // ---- Tienda: teclado, raton y mando
  await ev(`${G}.openShop('shop_vado')`); await w(200);
  await ev(`(()=>{const h=${H};h.shopTab='buy';const i=h.shopEntries.findIndex(e=>e.id==='potion_minor');h.shopSelectedIdx=Math.max(0,i);h.refreshShopView()})()`);
  const q0 = await ev(`${S}.inventory.potion_minor`), m0 = await ev(`${S}.coins`);
  await K('ArrowRight', 'ArrowRight', 39); await K('ArrowRight', 'ArrowRight', 39);
  ve(await ev(`document.querySelector('#shop-inspector .cant span')?.textContent`) === '3', 'tienda teclado: flechas cambian la cantidad a 3');
  await K('Enter', 'Enter', 13); await w(200);
  const q1 = await ev(`${S}.inventory.potion_minor`), m1 = await ev(`${S}.coins`);
  ve(q1 === q0 + 3 && m1 === m0 - 75, 'tienda teclado: compra tres pociones y cobra tres', [q0, q1, m0, m1]);
  await K('KeyE', 'e', 69);
  ve(await ev(`${H}.shopTab`) === 'sell', 'tienda teclado: E pasa a Vender');
  await ev(`(()=>{const h=${H};h.shopSelectedIdx=h.shopEntries.findIndex(e=>e.id==='potion_minor');h.renderShopSelection()})()`);
  await K('ArrowRight', 'ArrowRight', 39); await w(100);
  ve(await ev(`document.querySelector('#shop-inspector .cant span')?.textContent`) === '2', 'tienda teclado: vender permite bajar cantidad');
  await K('Enter', 'Enter', 13); await w(200);
  ve(await ev(`${S}.inventory.potion_minor`) === q1 - 2, 'tienda teclado: vende dos', await ev(`${S}.inventory.potion_minor`));
  // raton en tienda
  ve(await pulsa('#shop-tabs .rpg-tab[data-shop-tab="buy"]') && await ev(`${H}.shopTab`) === 'buy', 'tienda raton: pestana Comprar');
  await ev(`(()=>{const h=${H};h.shopSelectedIdx=h.shopEntries.findIndex(e=>e.id==='potion_minor');h.refreshShopView()})()`);
  await pulsa('#shop-list .rpg-item-card.selected');
  await pulsa('#shop-inspector [data-q="1"]');
  ve(await ev(`document.querySelector('#shop-inspector .cant span')?.textContent`) === '2', 'tienda raton: boton de cantidad');
  const qA = await ev(`${S}.inventory.potion_minor`);
  await pulsa('#shop-inspector [data-shop-primary]'); await w(200);
  ve(await ev(`${S}.inventory.potion_minor`) === qA + 2, 'tienda raton: comprar dos', await ev(`${S}.inventory.potion_minor`));
  // mando en tienda
  await ev(`(()=>{const b=Array.from({length:18},()=>({pressed:false,value:0}));const pad={axes:[0,0,0,0],buttons:b,id:'Robot PS5',index:0,connected:true,mapping:'standard'};window.__PAD={pad,b};navigator.getGamepads=()=>[pad];const g=${G};g.prevGamepadButtons=[];g.prevStickDirX=0;g.prevStickDirY=0;g.gpNavCooldown=0;return 1})()`);
  const pad = async (i) => { await ev(`(()=>{const {b}=window.__PAD;b[${i}].pressed=true;b[${i}].value=1;game.sim(0.07);b[${i}].pressed=false;b[${i}].value=0;game.sim(0.07)})()`); await w(80); };
  await ev(`(()=>{const h=${H};h.shopSelectedIdx=h.shopEntries.findIndex(e=>e.id==='potion_minor');h.refreshShopView()})()`);
  await pad(15);
  ve(await ev(`document.querySelector('#shop-inspector .cant span')?.textContent`) === '2', 'tienda mando: derecha sube la cantidad');
  await pad(5); ve(await ev(`${H}.shopTab`) === 'sell', 'tienda mando: R1 cambia de pestana');
  await pad(4); ve(await ev(`${H}.shopTab`) === 'buy', 'tienda mando: L1 vuelve');
  await pad(13); ve(await ev(`${H}.shopSelectedIdx`) > 0, 'tienda mando: cruceta recorre la lista');
  await ev(`(()=>{const h=${H};h.shopSelectedIdx=h.shopEntries.findIndex(e=>e.id==='potion_minor');h.shopCantidad=1;h.renderShopSelection()})()`);
  const qm = await ev(`${S}.inventory.potion_minor`);
  await pad(0); await w(150);
  ve(await ev(`${S}.inventory.potion_minor`) === qm + 1 && await ev(`${S}.coins`) >= 0, 'tienda mando: Equis compra');
  await pad(1); await w(150);
  ve(await ev(`${G}.screen`) === 'playing', 'tienda mando: Circulo cierra');

  // ---- Mando en menu: recorrer, pestana, ficha con triangulo y cerrar
  await ev(`${G}.openMenu('equipment')`); await w(150);
  await ev(`(()=>{const b=window.__PAD.b;for(const q of b){q.pressed=false;q.value=0}const g=${G};g.prevGamepadButtons=[];g.gpNavCooldown=0;return 1})()`);
  const i0 = await ev(`${H}.menuSelectedIdx`);
  await pad(13); const i1 = await ev(`${H}.menuSelectedIdx`);
  ve(i1 !== i0, 'menu mando: cruceta recorre la lista', `${i0}->${i1}`);
  await pad(5); ve(await ev(`${H}.activeMenuTab`) === 'skills', 'menu mando: R1 cambia de pestana');
  await ev(`${H}.setMenuTab('craft')`); await w(100);
  await ev(`(()=>{const h=${H};h.menuSelectedIdx=h.menuEntries.findIndex(e=>e.id==='craft_potion_major_t1');h.renderMenuSelection()})()`);
  await pad(3); await w(100);
  ve(await ev(`${H}.isFichaOpen()`), 'menu mando: triangulo abre la ficha');
  await pad(1); await w(100);
  ve(!(await ev(`${H}.isFichaOpen()`)), 'menu mando: circulo cierra la ficha');
  await pad(1); await w(150);
  ve(await ev(`${G}.screen`) === 'playing', 'menu mando: circulo cierra el menu');
  await ev(`navigator.getGamepads=()=>[]`);

  // ---- Aspecto: resoluciones y letra al 130 %
  const revisa = async (raiz) => ev(`(()=>{const r=raiz=(()=>{const e=document.querySelector('${raiz}');return e})();const mal=[];const R=(e)=>e.getBoundingClientRect();
    const sel=':is(.rpg-item-card,.rpg-card-text,.rpg-card-name,.rpg-card-sub,.rpg-card-badge,.insp-title-block,.insp-type,.insp-name,.insp-lore,.insp-stats-row,.insp-actions,.rpg-action-btn,.rpg-prompts,.rpg-prompt-btn,.rpg-subbar-label,.coin-display,.precio,.rpg-section-title,.rpg-slot-btn,.sel-equipo,.botones button,.nivel,.cuenta div,.dice,.rpg-stat-block,.rpg-stat-value,.cuenta .glosa,.cuenta .duelo)';
    for(const e of r.querySelectorAll(sel))if(e.offsetParent&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline')mal.push('corta '+e.className+': '+e.innerText.slice(0,35));
    for(const k of r.querySelectorAll('.rpg-item-card')){const a=k.querySelector('.rpg-card-text')?.getBoundingClientRect(),b=k.querySelector('.rpg-card-badge')?.getBoundingClientRect();if(a&&b&&a.right>b.left+1)mal.push('solape '+k.innerText.slice(0,30));}
    for(const e of r.querySelectorAll('.rpg-topbar,.rpg-bottombar,.rpg-middle,.rpg-left-col,.rpg-stage-col,.rpg-inspector-wrap,.rpg-inspector,.rpg-section-head,.rpg-subbar,.rpg-card-list,.rpg-tabs-strip,.sela-stage-figure,.rpg-stats-strip,.rpg-prompts')){if(!e.offsetParent)continue;const q=R(e);if(q.width&&q.height&&(q.left<-1||q.top<-1||q.right>innerWidth+1||q.bottom>innerHeight+1))mal.push('fuera '+e.className+' '+[q.left,q.top,q.right,q.bottom].map(Math.round).join(','));}
    if(document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1)mal.push('pagina mas grande que la ventana');
    const s=r.querySelector('.rpg-item-card.selected')||r.querySelector('.sel-equipo.active')||r.querySelector('.rpg-tab.active');if(s){const q=R(s);if(!(q.width>0&&q.height>0&&q.left>=-1&&q.top>=-1&&q.right<=innerWidth+1&&q.bottom<=innerHeight+1))mal.push('foco fuera de pantalla');}
    return [...new Set(mal)].slice(0,6)})()`);
  const tabsMenu = ['map', 'journal', 'inventory', 'attributes', 'equipment', 'skills', 'craft', 'system'];
  const casos = [[1920, 1080, 100], [1280, 720, 100], [960, 540, 100], [1280, 720, 130], [960, 540, 130]];
  for (const [WW, HH, esc] of casos) {
    await tallaP(WW, HH); await ev(`${H}.applyFontScale(${esc})`); await w(180);
    await ev(`${G}.openMenu('inventory')`); await w(120);
    let malM = [], malT = [];
    for (const tab of tabsMenu) {
      await ev(`${H}.setMenuTab('${tab}')`); await w(80);
      if (tab === 'map') await w(200);
      const m = await revisa('#menu-modal');
      if (m.length) malM.push(tab + ': ' + m.join(' | '));
    }
    await ev(`${G}.closeMenu(false)`); await ev(`${G}.openShop('shop_vado')`); await w(120);
    for (const tab of ['buy', 'sell', 'craft']) {
      await ev(`(()=>{const h=${H};h.shopTab='${tab}';h.shopSelectedIdx=0;h.refreshShopView()})()`); await w(80);
      const m = await revisa('#shop-modal');
      if (m.length) malT.push(tab + ': ' + m.join(' | '));
    }
    await ev(`${G}.closeShop(false)`);
    ve(!malM.length, `${WW}x${HH} letra ${esc} %: menu sin cortes, sin nada fuera y con foco visible`, malM.slice(0, 3));
    ve(!malT.length, `${WW}x${HH} letra ${esc} %: tienda sin cortes, sin nada fuera y con foco visible`, malT.slice(0, 3));
  }
  ve(!logs.length, 'sin errores de consola', [...new Set(logs)].slice(0, 4));
  console.log(`RESUMEN menus: ${fallos} fallos · errores consola:`, JSON.stringify([...new Set(logs)].slice(0, 4)));
} catch (e) { fallos++; console.log('ERROR', e.message); } finally { ch.kill(); srv.kill(); await w(400); fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); process.exit(fallos || logs.length ? 1 : 0); }
