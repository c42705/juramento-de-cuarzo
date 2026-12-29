// Todos los dibujos programados (GLSL) compilan. El juego lleva checkShaderErrors = false para no parar la carga,
// asi que un error no sale en consola: el efecto simplemente no se ve. Paso con los proyectiles y la Marea Blanca (Pruebas 5 y 6).
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/sombreadores.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 9000 + (process.pid % 200), PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=640,440', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
const ESPIA = `(() => { const P = WebGL2RenderingContext.prototype, l = P.linkProgram; window.PROG = new Map();
  P.linkProgram = function (p) { PROG.set(p, { gl: this, sh: this.getAttachedShaders(p), donde: window.DONDE }); return l.call(this, p); };
  const d = P.deleteProgram; P.deleteProgram = function (p) { revisa(p); PROG.delete(p); return d.call(this, p); };
  window.MALOS = new Map(); window.TOTAL = 0;
  const revisa = (p) => { const r = PROG.get(p); if (!r || r.visto) return; r.visto = true; TOTAL++;
    if (r.gl.getProgramParameter(p, r.gl.LINK_STATUS)) return;
    const log = r.sh.map((s) => r.gl.getShaderInfoLog(s) || '').join(' ').trim() || r.gl.getProgramInfoLog(p);
    const nombre = r.sh.map((s) => /#define SHADER_NAME (\\S+)/.exec(r.gl.getShaderSource(s) || '')?.[1]).find(Boolean) || '';
    MALOS.set(nombre + ' ' + log.slice(0, 220), MALOS.get(nombre + ' ' + log.slice(0, 220)) || r.donde); };
  window.revisaTodo = () => { for (const p of [...PROG.keys()]) revisa(p); return JSON.stringify({ total: TOTAL, malos: [...MALOS] }); };
  window.DONDE = 'titulo'; navigator.getGamepads = () => []; })()`;
let id = 0, mal = 0; const pend = {}, logs = [];
try {
  let t; for (let i = 0; i < 300 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 200)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 100) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 300)); return r.result.result.value; };
  await c('Runtime.enable'); await c('Page.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', { source: ESPIA });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
  for (let i = 0; i < 160; i++) { await w(150); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 80 && await ev('game.state.screen') == 'title'; i++) await w(150);
  await w(300);
  await ev(`(() => { const g = game.interno, p = g.progress; window.G = g; g.loop = () => {};
    window.libre = () => { if (g.screen === 'dialogue') g.closeDialogue?.(true); g.closeMenu?.(false); g.screen = 'playing'; g.paused = false; p.hp = p.maxHp; p.atb = 4; g.arteCd = 0; g.attackCooldown = 0; g.shieldCooldownTimer = 0; g.blockActive = false; g.dodgeTimer = 0; g.playerRecoilTimer = 0; g.staggerBlock = 0; g.stoneTimer = 0; g.playerStatuses = []; };
    window.anda = (n) => { for (let i = 0; i < n; i++) { p.hp = p.maxHp; g.stepSimulation(1 / 30); if (i % 3 === 0) g.postfx.composer.render(); } };
    window.muneco = (kind, x, z) => { g.spawnEnemy('sh_' + kind + Math.random(), kind, x, z); const e = g.enemies.at(-1); e.maxHp = e.hp = 1e8; return e; }; })()`);
  const zonas = JSON.parse(await ev(`JSON.stringify(window.G.zonasDePrueba ?? [])`));
  const lista = zonas.length ? zonas : (await import('fs')).readFileSync(R + '/contenido/zonas.json', 'utf8').match(/^\s{2,4}"([a-z_]+)":\s*\{/gm).map((x) => x.match(/"(.+)"/)[1]);
  let vistas = 0;
  for (const z of lista) {
    try { await ev(`(() => { DONDE = 'zona ${z}'; libre(); G.loadZone('${z}', 0, 6); libre(); anda(9); })()`); if (await ev('G.currentZone.id') === z) vistas++; } catch (e) { if (!/zona|zone|undefined/i.test(e.message)) throw e; }
  }
  await ev(`(() => { libre(); G.loadZone('vado_ceniza', 0, 6); libre(); game.nivel(99); })()`);
  const armas = ['cracked_sword', 'vado_blade', 'quartz_dagger', 'salt_saber', 'ash_greatsword', 'quartz_estoc', 'sun_edge', 'frost_fang', 'night_verdict'];
  for (const a of armas) {
    await ev(`(() => { DONDE = 'arma ${a}'; const p = G.progress; if (!p.unlockedWeapons.includes('weapon.${a}')) p.unlockedWeapons.push('weapon.${a}'); libre(); game.equipa('weapon.${a}'); G.enemies.length || muneco('sabueso', G.playerGroup.position.x + 2.5, G.playerGroup.position.z);
      for (let k = 0; k < 3; k++) { libre(); G.performMeleeCombo(); anda(9); } libre(); G.performChargedAttack(); anda(12); })()`);
    await ev(`(() => { DONDE = 'especial ${a}'; libre(); G.arteLegendario(); anda(48); })()`);
    for (let h = 0; h < 4; h++) await ev(`(() => { DONDE = 'hechizo ${h} de ${a}'; libre(); G.castSpellSlot(${h}); anda(12); })()`);
  }
  await ev(`(() => { DONDE = 'escudo y esquiva'; libre(); G.triggerBlockParry(); anda(9); libre(); G.performDodge(); anda(9); })()`);
  await ev(`(() => { DONDE = 'proyectil enemigo'; for (const el of ['physical','fire','frost','lightning','crystal','night']) { libre(); G.spawnProjectileVfx(0, 2, 3, 0, 0.6, 1, 1, el, undefined, 0xffffff, true); anda(6); } })()`);
  const tipos = JSON.parse(await ev(`JSON.stringify([...new Set(${JSON.stringify(Object.keys((JSON.parse((await import('fs')).readFileSync(R + '/contenido/enemigos.json', 'utf8')).arquetipos)))})])`));
  for (const k of tipos) await ev(`(() => { DONDE = 'rival ${k}'; libre(); for (const e of G.enemies) { e.dead = true; G.scene.remove(e.group); } G.enemies.length = 0; try { muneco('${k}', G.playerGroup.position.x + 2, G.playerGroup.position.z); } catch { return; } anda(30); })()`);
  await w(200);
  const r = JSON.parse(await ev('revisaTodo()'));
  for (const [m, donde] of r.malos) { mal++; console.log('FALLO', donde, '->', m); }
  if (vistas < 15 || tipos.length < 10 || r.total < 40) { mal++; console.log('FALLO recorrido corto', { vistas, rivales: tipos.length, total: r.total }); }
  if (logs.length) console.log('avisos', [...new Set(logs)].slice(0, 3));
  console.log(`RESULTADO sombreadores: ${r.total} programas, ${vistas} zonas, ${tipos.length} rivales, ${mal} fallos`);
} catch (e) { mal++; console.log('ERROR', e.message); } finally { ch.kill(); srv.kill(); await w(300); limpiarPerfil(); process.exit(mal ? 1 : 0); }
