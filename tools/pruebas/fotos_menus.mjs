// Fotos de los menús del juego a 1600x900, mismo estado que prueba/menus4
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), OUT = R + '/.pruebas/dia/menus', O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });
const PW = 9400 + process.pid % 200, PD = PW + 300, perfil = `${O}/perfil${process.pid}`; fs.mkdirSync(perfil, { recursive: true });
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1600,987', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
let id = 0; const pend = {}, logs = [];
try {
  let t; for (let i = 0; i < 100 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) logs.push(e.slice(0, 80) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 250)); return r.result.result?.value; };
  const foto = async (n) => { await w(500); for (let k = 0; k < 20 && !(await ev(`[...document.querySelectorAll('.rpg-overlay.visible img')].every(i=>i.complete&&i.naturalWidth)`)); k++) await w(150); await w(150); fs.writeFileSync(`${OUT}/${n}`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 90 })).result.data, 'base64')); };
  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/.pruebas/fija.html` });
  for (let i = 0; i < 120; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`); await w(2500);
  await ev(`(()=>{const g=game.interno,p=g.progress;if(g.screen!=='playing'){g.closeDialogue?.(true);g.screen='playing';g.updateTouchControls?.()}Object.assign(p,{coins:347,unlockedWeapons:['weapon.sun_edge','weapon.frost_fang','weapon.quartz_dagger','weapon.vado_blade','weapon.cracked_sword'],ownedEquipment:['armor.sentinel_cuirass','armor.frost_mantle','armor.ash_vest','armor.worn_coat','armor.marked_rags','acc.miner_lamp','acc.ember_ring','acc.swift_boots','acc.none'],equippedWeapon:'weapon.quartz_dagger',equippedArmor:'armor.sentinel_cuirass',equippedAccessory:'acc.ember_ring',discoveredRooms:['vado_ceniza','prados_ceniza','sendero_molino','vega_cuarzo','cripta_ceniza','sima_cuarzo'],inventory:{...p.inventory,potion_minor:6,potion_major:2,antidote:3,crystal_splinter:4,resurrection_ember:1,quartz_dust:14,cracked_bolt:7}});
    p.bossesDefeated.centinela=p.bossesDefeated.maren=true;p.equipos.length=0;g.hud.menuCoinDisplay?.updateDisplay(p.coins);g.hud.shopCoinDisplay?.updateDisplay(p.coins);
    game.sim(0.1);return g.screen})()`);
  await w(400);
  // Equipo, fila 1
  await ev(`(()=>{const g=game.interno;g.openMenu('equipment');const h=g.hud;h.menuSelectedIdx=1;h.refreshMenuView();return 1})()`);
  await foto('equipment_1__talla_1600.jpg');
  // Objetos, fila 3
  await ev(`(()=>{const g=game.interno,h=g.hud;h.setMenuTab('inventory');const i=h.menuEntries.findIndex(e=>e.id==='resurrection_ember');h.menuSelectedIdx=Math.max(0,i);h.refreshMenuView();return 1})()`);
  await foto('inventory_3__talla_1600.jpg');
  // Habilidades, fila 5: en el juego nuevo la lista tiene solo los hechizos del arma; se elige uno abierto
  await ev(`(()=>{const g=game.interno,h=g.hud;h.setMenuTab('skills');const i=h.menuEntries.findIndex(e=>e.id==='storm_lash');h.menuSelectedIdx=i>=0?i:Math.min(5,Math.max(0,h.menuEntries.length-1));h.refreshMenuView();return 1})()`);
  await foto('skills_5__talla_1600.jpg');
  // Forja, fila 2
  await ev(`(()=>{const g=game.interno,h=g.hud;h.setMenuTab('craft');h.menuSelectedIdx=Math.min(2,Math.max(0,h.menuEntries.length-1));h.refreshMenuView();return 1})()`);
  await foto('craft_2__talla_1600.jpg');
  // Tienda, comprar antídoto
  await ev(`(()=>{const g=game.interno;g.closeMenu(false);g.openShop('shop_vado');const h=g.hud;h.shopTab='buy';const i=h.shopEntries.findIndex(e=>e.id==='antidote');h.shopSelectedIdx=Math.max(0,i);h.refreshShopView();return 1})()`);
  await foto('tienda_1_buy_talla_1600.jpg');
  console.log('avisos', JSON.stringify([...new Set(logs)].slice(0, 8)));
} finally { ch.kill(); srv.kill(); await w(400); fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); }
