// Prueba de fugas de recursos: 6 vueltas de cambios de zona (8 zonas por vuelta, volviendo a Vado Ceniza).
// Comprueba que geometrías, texturas y programas de GPU no crezcan más de un 5 % desde la segunda vuelta,
// y muestra memoria JS, materiales de escena y escuchas de eventos.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/fugas.mjs [--vueltas=6] [--salida=...]
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), w = (ms) => new Promise((r) => setTimeout(r, ms));
const args = {};
for (const a of process.argv.slice(2)) if (a.startsWith('--')) { const eq = a.indexOf('='); if (eq === -1) args[a.slice(2)] = true; else args[a.slice(2, eq)] = a.slice(eq + 1); }
const VUELTAS = Math.max(2, Number(args.vueltas ?? 6));
const PAGINA = args.pagina ?? process.env.PAGINA ?? '.pruebas/lead.html';
const RUTA = [
  ['prados_ceniza', 0, 6], ['vega_cuarzo', 0, 8], ['minas_cuarzo', 0.5, 14.5], ['cumbres_heladas', 0.5, 14.5],
  ['bosque_petrificado', 0, -13], ['marisma_sal', 13, 0], ['cripta_ceniza', 4, 3], ['vado_ceniza', 0, 5.5],
];
const pw = 8700 + (process.pid % 190), pd = pw + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', String(pw), '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${pd}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let fallos = 0;
try {
  let t; for (let i = 0; i < 100 && !t; i++) { await w(150); try { t = (await (await fetch(`http://127.0.0.1:${pd}/json`)).json()).find((x) => x.type === 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = {};
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
  await c('Runtime.enable'); await c('Page.enable'); await c('Network.enable'); await c('Network.setCacheDisabled', { cacheDisabled: true });
  // Cuenta escuchas activas desde antes de cargar la pagina
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `
    navigator.getGamepads = () => [];
    try { if (!localStorage.getItem('juramento_cuarzo_settings_v1')) localStorage.setItem('juramento_cuarzo_settings_v1', JSON.stringify({ idioma: 'es' })); } catch {}
    (() => {
      const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
      const mapa = new WeakMap();
      const clave = (t, o) => t + '|' + (typeof o === 'boolean' ? o : Boolean(o && o.capture));
      const cuenta = (obj, tipo, fn, cap, delta) => {
        let m = mapa.get(obj); if (!m) { if (delta < 0) return; mapa.set(obj, m = new Map()); }
        let s = m.get(fn); if (!s) { if (delta < 0) return; m.set(fn, s = new Map()); }
        const k = clave(tipo, cap); const n = (s.get(k) || 0) + delta;
        if (n <= 0) s.delete(k); else s.set(k, n);
      };
      window.__escuchas = {
        add(tipo, fn, opt) { if (fn == null) return; cuenta(this, tipo, fn, opt, 1); },
        rem(tipo, fn, opt) { if (fn == null) return; cuenta(this, tipo, fn, opt, -1); },
        total() { return [...document.querySelectorAll('*')].length ? undefined : undefined; },
      };
      EventTarget.prototype.addEventListener = function(tipo, fn, opt) { window.__escuchas.add.call(this, tipo, fn, opt); return add.call(this, tipo, fn, opt); };
      EventTarget.prototype.removeEventListener = function(tipo, fn, opt) { window.__escuchas.rem.call(this, tipo, fn, opt); return rem.call(this, tipo, fn, opt); };
      window.__cuentaEscuchas = (obj) => { let n = 0; const m = mapa.get(obj); if (m) for (const s of m.values()) for (const v of s.values()) n += v; return n; };
    })();
  ` });
  await c('Page.navigate', { url: `http://127.0.0.1:${pw}/${PAGINA}` });
  for (let i = 0; i < 100; i++) { await w(200); if (await ev(`!!window.game&&[...document.querySelectorAll('button')].some(b=>b.offsetParent&&/nuev|comenz|empez|inici|jugar/i.test(b.innerText))`)) break; }
  await ev(`[...document.querySelectorAll('button')].filter(b=>b.offsetParent).find(b=>/nuev|comenz|empez|inici|jugar/i.test(b.innerText))?.click()`);
  for (let i = 0; i < 80; i++) { await w(150); if (await ev(`window.game?.state?.screen==='playing'`)) break; }
  await c('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 }); await w(40);
  await c('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 }); await w(1200);
  await c('HeapProfiler.enable');
  const foto = async (vuelta) => {
    await c('HeapProfiler.collectGarbage'); await w(120);
    return await ev(`(() => {
      const g = window.game.interno, info = g.renderer.info;
      const mats = new Set(), geos = new Set();
      g.scene.traverse((o) => {
        const m = o.material; if (m) for (const x of Array.isArray(m) ? m : [m]) mats.add(x);
        if (o.geometry) geos.add(o.geometry);
      });
      return {
        vuelta: ${vuelta},
        geometries: info.memory.geometries, textures: info.memory.textures,
        programs: info.programs ? info.programs.length : 0,
        jsHeapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(2) : 0,
        materialesEscena: mats.size, geometriasEscena: geos.size,
        escuchasTotal: window.__cuentaEscuchas(window) + window.__cuentaEscuchas(document),
        escuchasWindow: window.__cuentaEscuchas(window), escuchasDocument: window.__cuentaEscuchas(document),
        drawCalls: info.render.calls,
      };
    })()`);
  };
  const hitos = [];
  // la preparación de materiales sigue un rato con el título en pantalla: se espera para no contarla como fuga
  for (let i = 0; i < 120 && !(await ev('game.interno.todoPrecalentado')); i++) await w(250);
  if (!(await ev('game.interno.todoPrecalentado'))) { fallos++; console.log('FALLO: la preparación de materiales no termina en 30 s'); }
  for (let v = 1; v <= VUELTAS; v++) {
    for (const [z, x, zz] of RUTA) {
      await ev(`(() => { const g = window.game.interno; g.progress.hp = g.progress.maxHp; g.timeScale = 1; window.game.teleport('${z}', ${x}, ${zz}); g.hud.dismissAcquisitionPopup?.(); })()`);
      await w(260);
    }
    hitos.push(await foto(v));
  }
  const base = hitos[1]; // segunda vuelta
  const fila = (h) => {
    const pct = (a, b) => b > 0 ? ((a / b - 1) * 100) : 0;
    return {
      vuelta: h.vuelta, geo: h.geometries, tex: h.textures, prog: h.programs,
      dGeo: +(pct(h.geometries, base.geometries)).toFixed(1), dTex: +(pct(h.textures, base.textures)).toFixed(1), dProg: +(pct(h.programs, base.programs)).toFixed(1),
      heapMB: h.jsHeapMB, mats: h.materialesEscena, geosEsc: h.geometriasEscena,
      escuchasWin: h.escuchasWindow, escuchasDoc: h.escuchasDocument, escuchasTotal: h.escuchasTotal, calls: h.drawCalls,
    };
  };
  console.log(`=== FUGAS: ${VUELTAS} vueltas de ${RUTA.length} cambios de zona ===`);
  console.log('VUELTA  GEO  dGEO%   TEX  dTEX%  PROG dPROG%   MB  MATS GEOS  WIN DOC  TOTAL  CALLS');
  for (const h of hitos) {
    const f = fila(h);
    console.log(String(f.vuelta).padStart(5), String(f.geo).padStart(5), String(f.dGeo).padStart(6), String(f.tex).padStart(5), String(f.dTex).padStart(6), String(f.prog).padStart(5), String(f.dProg).padStart(6), String(f.heapMB).padStart(5), String(f.mats).padStart(5), String(f.geosEsc).padStart(4), String(f.escuchasWin).padStart(5), String(f.escuchasDoc).padStart(3), String(f.escuchasTotal).padStart(6), String(f.calls).padStart(6));
  }
  for (const h of hitos.slice(1)) {
    const f = fila(h);
    for (const [k, d] of [['geometrías', f.dGeo], ['texturas', f.dTex], ['programas', f.dProg]]) {
      if (d > 5) { fallos++; console.log(`FALLO vuelta ${h.vuelta}: ${k} crecen ${d}% (>5%) desde la segunda vuelta`); }
    }
  }
  const ult = hitos[hitos.length - 1], prim = hitos[0];
  console.log(`Delta vuelta 1 -> ${VUELTAS}: geo ${ult.geometries - prim.geometries}, tex ${ult.textures - prim.textures}, prog ${ult.programs - prim.programs}, heap ${(ult.jsHeapMB - prim.jsHeapMB).toFixed(2)} MB, escuchas win/doc ${ult.escuchasWindow - prim.escuchasWindow}/${ult.escuchasDocument - prim.escuchasDocument}`);
  if (args.salida) { const p = path.resolve(R, String(args.salida)); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify({ meta: { vueltas: VUELTAS, ruta: RUTA.map((r) => r[0]), fecha: new Date().toISOString() }, hitos }, null, 2)); console.log('Guardado en', p); }
  // Volver a una zona la monta igual que la primera vez: una pieza en caché que alguien mueve saldría desplazada
  const ZONAS = ['bosque_petrificado', 'cumbres_heladas', 'marisma_sal', 'minas_cuarzo', 'balsa_hundida', 'claustro_juicio', 'sima_cuarzo', 'prados_ceniza', 'vega_cuarzo', 'vado_ceniza'];
  const planta = (z) => ev(`(()=>{game.teleport('${z}');const L=[];game.interno.scene.traverse((o)=>{const g=o.geometry;if(!o.isMesh||!o.userData.own||!g?.attributes.position)return;g.computeBoundingBox();const b=g.boundingBox;L.push([...b.min.toArray(),...b.max.toArray(),...o.position.toArray()].map(v=>v.toFixed(2)).join(',')+'#'+g.attributes.position.count)});return L.sort().join('|')})()`);
  const primera = {};
  for (const z of ZONAS) primera[z] = await planta(z);
  for (const vuelta of [2, 3]) for (const z of ZONAS) {
    const q = await planta(z);
    if (q === primera[z]) continue;
    const A = primera[z].split('|'), B = q.split('|');
    fallos++; console.log(`FALLO ${z}, visita ${vuelta}: ${B.filter((x) => !A.includes(x)).length} de ${A.length} piezas cambian de sitio o de forma`);
  }
  console.log(`Montaje repetido: ${ZONAS.length} zonas, ${ZONAS.map((z) => primera[z].split('|').length).join('/')} piezas`);
  console.log(fallos === 0 ? 'RESULTADO: BIEN' : `RESULTADO: ${fallos} FALLO(S)`);
  if (fallos) process.exitCode = 1;
} finally { try { ws?.close(); } catch {} try { ch.kill('SIGKILL'); } catch {} try { srv.kill('SIGKILL'); } catch {} await w(150); limpiarPerfil(); }
