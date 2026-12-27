// Armas de los subjefes 1 a 3 (forja, pasivas, hoja en la mano) y cinematica de apertura:
//   node --experimental-websocket tools/pruebas/armas.mjs
// Usa un Chrome propio y deja capturas en .pruebas/dia/oc/.
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', D = O + '/dia/oc', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(D, { recursive: true });
const PW = 9100 + (process.pid % 200), PD = PW + 300, perfil = `${O}/perfil${process.pid}`; fs.mkdirSync(perfil, { recursive: true });
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1600,960', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });

let id = 0, fallos = 0; const pend = {}, logs = [];
try {
  let t; for (let i = 0; i < 80 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && d.params.type == 'error') logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 100) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 250)); return r.result.result?.value; };
  const J = async (e) => { const r = await ev(e); try { return JSON.parse(r); } catch { return r; } };
  const ok = (titulo, bien, detalle = '') => { if (!bien) fallos++; console.log(`[${bien ? ' bien ' : ' FALLO'}] ${titulo}${detalle !== '' ? ' -> ' + (typeof detalle === 'string' ? detalle : JSON.stringify(detalle)) : ''}`); };
  const pagina = process.env.PAGINA ?? '.pruebas/fija.html';
  const nav = async (btn = '#btn-start') => {
    await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${pagina}` });
    for (let i = 0; i < 100; i++) { await w(100); if (await ev(`!!window.game&&!!document.querySelector('${btn}')?.offsetParent`)) break; }
    if (btn) { await ev(`document.querySelector('${btn}').click()`); for (let i = 0; i < 60 && await ev('game.state.screen') == 'title'; i++) await w(100); await w(500); }
    await ev(`(()=>{const g=game.interno;if(g.screen!=='playing'){try{g.closeDialogue?.(true)}catch{};g.screen='playing'}g.paused=false;g.progress.hp=g.progress.maxHp;g.loadZone('vado_ceniza',0,5.5);for(const e of g.enemies){e.cooldown=99;e.specialCooldown=99}return true})()`);
  };
  const tecla = async (code, key, vk) => { await c('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: vk }); await w(25); await c('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk }); await w(25); };
  const foto = async (n) => { await w(300); fs.writeFileSync(`${D}/${n}.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };

  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });

  // 1. Apertura: sale en partida nueva, no arranca el juego hasta que acaba o se salta, y se salta con teclado
  const abre = async () => { await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${pagina}?apertura` }); for (let i = 0; i < 150; i++) { await w(100); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; } await ev(`document.querySelector('#btn-start').click()`); };
  await abre(); await w(1500);
  const a1 = await J(`JSON.stringify({capa:!!document.querySelector('#apertura'),t:document.querySelector('#apertura video')?.currentTime,p:game.state.screen})`);
  ok('la apertura se ve antes de jugar', a1.capa && a1.t > 0.2 && a1.p === 'title', a1); await foto('apertura');
  await tecla('Enter', 'Enter', 13); await w(2500);
  const a2 = await J(`JSON.stringify({capa:!!document.querySelector('#apertura'),p:game.state.screen})`); ok('una tecla la salta y empieza la partida', !a2.capa && a2.p !== 'title', a2);
  await abre(); let seg = 0; for (; seg < 110 && await ev(`!!document.querySelector('#apertura')`); seg++) await w(100); await w(1500);
  const a3 = await ev('game.state.screen'); ok('si no se salta, acaba sola y empieza la partida', seg > 25 && seg < 110 && a3 !== 'title', { decimas: seg, a3 });

  await nav('#btn-start');
  // 2. Forja: cada arma se forja con su receta y se puede llevar
  for (const [arma, rec] of [['weapon.salt_saber', 'craft_salt_saber_t2'], ['weapon.ash_greatsword', 'craft_ash_greatsword_t2'], ['weapon.quartz_estoc', 'craft_quartz_estoc_t3']]) {
    const r = await J(`(()=>{const g=game.interno,p=g.progress;for(let i=0;i<40&&p.coins<300;i++){p.inventory.vein_core=(p.inventory.vein_core||0)+1;g.sellInShop('vein_core','item')}const c0=p.coins;Object.assign(p.inventory,{quartz_dust:20,elemental_catalyst:9,cracked_bolt:9,vein_core:3});const oculta=g.craftRecipe('${rec}');p.discoveredRecipes.push('${rec}');const hecha=g.craftRecipe('${rec}');game.equipa('${arma}');g.closeMenu?.(false);g.screen='playing';return JSON.stringify({oculta,hecha,tiene:p.unlockedWeapons.includes('${arma}'),lleva:p.equippedWeapon,gasto:c0-p.coins})})()`);
    ok(`${arma}: oculta no se forja, descubierta si, y se equipa`, !r.oculta && r.hecha !== false && r.tiene && r.lleva === arma && r.gasto >= 90, r);
    await w(500); await foto('arma_' + arma.slice(7));
  }
  await ev(`(()=>{const g=game.interno;g.loadZone('prados_ceniza',0,6);g.paused=true;return g.enemies.length})()`);
  // 3. Pasivas, comparadas con la Espada Mellada sobre el mismo enemigo
  const golpe = (arma, op, n = 1) => J(`(()=>{const g=game.interno,p=g.progress;g.screen='playing';game.equipa('${arma}');g.closeMenu?.(false);g.screen='playing';const e=g.enemies.find(x=>!x.dead&&!x.arch.isBoss);e.hp=e.maxHp=99999;e.statuses=[];e.staggerGauge=0;g.ecoEstoque=0;p.atb=0;const M=Math.random;Math.random=()=>.99;try{for(let i=0;i<${n};i++)g.damageEnemy(e,10,'physical',undefined,false,${op})}finally{Math.random=M}return JSON.stringify({atb:+p.atb.toFixed(3),post:+e.staggerGauge.toFixed(2)})})()`);
  const B = 'weapon.cracked_sword', d0 = await golpe(B, '{carga:10}'), d1 = await golpe('weapon.salt_saber', '{carga:10}'), f1 = await golpe('weapon.salt_saber', '{carga:24}');
  ok('Sable: el golpe debil carga 15 % mas y el fuerte no', Math.abs(d1.atb / d0.atb - 1.15) < 0.01 && f1.atb === d0.atb, { d0, d1, f1 });
  const m1 = await golpe('weapon.ash_greatsword', '{carga:10}'); ok('Mandoble: 35 % mas de rotura', Math.abs(m1.post / d0.post - 1.35) < 0.01, { d0, m1 });
  const e1 = await golpe('weapon.quartz_estoc', '{carga:24,remate:1}'), e2 = await golpe('weapon.quartz_estoc', '{carga:24,remate:1}', 3), e0 = await golpe(B, '{carga:24,remate:1}');
  ok('Estoque: el remate devuelve 0,4 una sola vez aunque alcance a tres', Math.abs(e1.atb - e0.atb - 0.4) < 0.01 && Math.abs(e2.atb - 3 * e0.atb - 0.4) < 0.01, { e0, e1, e2 });

  console.log(`RESUMEN armas: ${fallos} fallos · errores consola:`, JSON.stringify([...new Set(logs)].slice(0, 6)));
} catch (e) { fallos++; console.log('ERROR', e.message); } finally { ch.kill(); srv.kill(); await w(400); fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); process.exit(fallos || logs.length ? 1 : 0); }
