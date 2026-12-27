// Juega de verdad, en el navegador, las misiones de objetivos de un archivo de historia (sin meterlo en el juego si es un ejemplo).
//   node --experimental-websocket tools/contenido/juega.mjs contenido/PLANTILLA.json
import { crearPerfil, registrarNavegador, limpiarPerfil } from '../pruebas/perfil.mjs';
import { build } from 'esbuild';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', OC = O + '/dia/oc', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OC, { recursive: true });
const PW = 9500 + process.pid % 200, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, bien = 0, mal = 0, roto = ''; const pend = {}, logs = [];
const ve = (ok, que, dato = '') => { ok ? bien++ : mal++; console.log(ok ? ' bien ' : ' FALLO', que, typeof dato == 'string' ? dato : JSON.stringify(dato)); };
const ARCH = path.resolve(R, process.argv[2] ?? 'contenido/PLANTILLA.json');
const extra = { name: 'extra', setup(b) { b.onLoad({ filter: /contenido\/indice\.ts$/ }, () => { const t = fs.readFileSync(R + '/src/contenido/indice.ts', 'utf8'); return { loader: 'ts', resolveDir: R + '/src/contenido', contents: ARCH.includes('/contenido/historia/') ? t : `import extra from '${ARCH}';\n` + t.replace('export const ARCHIVOS = [', "export const ARCHIVOS = [\n  ['extra', extra],") }; }); } };
await build({ entryPoints: [R + '/src/main.ts'], bundle: true, outfile: `${O}/juega${process.pid}.js`, format: 'esm', logLevel: 'error', plugins: [extra] });
const nodo = await build({ stdin: { contents: `export * from './src/contenido/carga';`, resolveDir: R, loader: 'ts' }, bundle: true, format: 'esm', write: false, logLevel: 'error', plugins: [extra] }), m = await import('data:text/javascript;base64,' + Buffer.from(nodo.outputFiles[0].text).toString('base64'));
fs.writeFileSync(`${O}/juega${process.pid}.html`, fs.readFileSync(O + '/fija.html', 'utf8').replace(/fija\.js/g, `juega${process.pid}.js`)); process.env.PAGINA = `.pruebas/juega${process.pid}.html`;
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
  await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await carga('#btn-start');

  const N = { vado_ceniza: 2, prados_ceniza: 3, sendero_molino: 3, vega_cuarzo: 3, sima_cuarzo: 3, alto_sello: 2, cripta_ceniza: 2, capilla_escarcha: 2, claustro_juicio: 2, minas_cuarzo: 2, marisma_sal: 2, cumbres_heladas: 2, bosque_petrificado: 2 };

  const datos = JSON.parse(fs.readFileSync(ARCH, 'utf8')), ids = Object.keys(datos.misiones ?? {}).filter((k) => datos.misiones[k].objetivos);
  const G = 'game.interno', espera = async (e, n = 60) => { for (let i = 0; i < n; i++) { if (await ev(e)) return true; await w(100); } return false; };
  const listo = () => ev(`(()=>{const g=${G};for(let n=0;n<8&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();if(g.screen!=='dialogue')g.screen='playing';g.progress.hp=g.progress.maxHp;g.progress.tutorialArmas=true;})()`);
  const zona = async (z, x, y) => { await ev(`(()=>{const g=${G};if(!g.progress.zonasPresentadas.includes('${z}'))g.progress.zonasPresentadas.push('${z}');g.loadZone('${z}',${x},${y});})()`); await w(250); await listo(); };
  /** se acerca, pulsa y contesta: evita las opciones que aplazan y no repite dialogo */
  const habla = async (id, prefiere) => {
    const p = m.PERSONAJES[id]; await zona(p.zona, p.x, p.z + 1.2);
    await ev(`(()=>{const g=${G};for(const e of g.enemies)if(!e.dead)e.pasiva=true;const i=g.currentZone.interactables.find(i=>i.id==='${id}');if(i)g.playerGroup.position.set(i.x,0,i.z+1);})()`);
    if (!await espera(`${G}.nearestInteractLabel===${G}.currentZone.interactables.find(i=>i.id==='${id}')?.label`)) return 'no se puede hablar con ' + id + ': ' + await ev(`JSON.stringify([${G}.nearestInteractLabel,${G}.screen,${G}.currentZone.interactables.map(i=>i.id)])`);
    await ev(`${G}.triggerInteract()`); const ruta = [];
    for (let k = 0; k < 8; k++) {
      const n = await ev(`${G}.screen==='dialogue'?${G}.activeDialogueId:null`); if (!n) break; ruta.push(n);
      const V = JSON.parse(await ev(`JSON.stringify(${G}.hud.dlgVisibleChoices)`)), O = m.DIALOGOS[n].opciones, val = (i) => { const o = O[i], t = JSON.stringify(o.haz ?? []); return (prefiere && t.includes(prefiere) ? 100 : 0) + (o.va && !ruta.includes(o.va) && JSON.stringify(m.DIALOGOS[o.va]).includes(prefiere ?? '\0') ? 50 : 0) + (o.haz ? 5 : 0) - (o.aplaza ? 20 : 0) - (o.va && ruta.includes(o.va) ? 10 : 0); };
      await ev(`${G}.handleDialogueChoice(${V.sort((a, b) => val(b) - val(a))[0]})`); await w(120); await listo();
    }
    return ruta.join(' > ');
  };
  for (const id of ids) {
    const x = datos.misiones[id], paso = () => ev(`${G}.progress.misionesHechas.includes('${id}')?99:${G}.progress.misionPasos['${id}']?.paso??-1`);
    await ev(`(()=>{const p=${G}.progress;p.discoveredRooms=${JSON.stringify(Object.keys(m.ZONAS_DATOS))};p.inventory.quartz_dust=0;p.level=60;p.maxHp=p.hp=4000;})()`);
    if (x.disponible === undefined) { const quien = Object.keys({ ...datos.personajes, ...m.PERSONAJES }).find((k) => { const c = m.PERSONAJES[k], v = new Set(), va = (n) => { if (v.has(n)) return false; v.add(n); return m.DIALOGOS[n].opciones.some((o) => (o.haz ?? []).includes('empieza:' + id) || (o.va && va(o.va))); }; return (typeof c.dialogo === 'string' ? [c.dialogo] : c.dialogo.map((y) => y.pon)).some(va); }); ve(true, `${id}: habla con ${quien}`, await habla(quien, 'empieza:' + id)); }
    for (let k = 0; k < 40 && await paso() < 0; k++) await w(150); ve(await paso() === 0, `${id}: en marcha y activa`, await ev(`JSON.stringify([${G}.progress.activeSideQuestId,document.querySelector('.qt-slot.side .qt-obj')?.textContent])`));
    for (let i = 0; i < x.objetivos.length; i++) {
      const o = x.objetivos[i]; let r = '';
      if (await paso() > i) { ve(true, `objetivo ${i + 1} ya cumplido`); continue; }
      if (o.derrotar) { const z = o.zona ?? x.zona; for (let v = 0; v < 12 && await paso() === i; v++) { await zona(z, m.PERSONAJES[x.senala]?.x ?? 0, (m.PERSONAJES[x.senala]?.z ?? 0) + 1.5); r = await ev(`(()=>{const g=${G};let n=0;for(const e of [...g.enemies])if(!e.dead${o.derrotar === 'cualquiera' ? '' : `&&e.arch.kind==='${o.derrotar}'`}){g.killEnemy(e);n++;}return n+' caidos '+JSON.stringify(g.progress.misionPasos['${id}'])})()`); await w(100); } }
      else if (o.reunir) { await ev(`${G}.progress.inventory['${o.reunir}']=${o.cantidad ?? 1}`); await w(900); }
      else if (o.llegar) await zona(o.llegar, 0, 4), await w(800);
      else if (o.hablar) r = await habla(o.hablar);
      else { const q = [].concat(o.cumplir)[0], quien = Object.keys(m.PERSONAJES).filter((k) => JSON.stringify(m.PERSONAJES[k].dialogo) && [].concat(m.PERSONAJES[k].dialogo).length).find((k) => { const c = m.PERSONAJES[k], v = new Set(), va = (n) => { if (v.has(n)) return false; v.add(n); return m.DIALOGOS[n].opciones.some((y) => (y.haz ?? []).includes(q) || (y.va && va(y.va))); }; return (typeof c.dialogo === 'string' ? [c.dialogo] : c.dialogo.map((y) => y.pon)).some(va); }); r = quien ? `${quien}: ${await habla(quien, q)}` : 'nadie pone ' + q; await w(700); }
      const ya = await paso(); ve(ya > i, `objetivo ${i + 1} (${Object.keys(o).find((k) => !['texto', 'zona', 'cantidad'].includes(k))})`, r);
      if (i === 0) { await ev(`(async()=>{await ${G}.guardaYa?.()})()`); await w(500); const a = await paso(); await carga('#btn-continue').catch(() => {}); ve(await paso() === a, 'sigue igual tras guardar y volver a entrar', `objetivo ${a + 1}`); await listo(); }
      if (ya <= i) break;
    }
    ve(await paso() === 99, `${id}: terminada y premiada`, await ev(`JSON.stringify({monedas:${G}.progress.coins,marcas:${G}.progress.marcas,avisos:[...document.querySelectorAll('.toast')].map(t=>t.textContent)})`));
  }
} catch (e) { roto = e.stack; } finally {
  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
  ch.kill(); srv.kill(); for (const x of ['js', 'html']) fs.rmSync(`${O}/juega${process.pid}.${x}`, { force: true }); await w(400); limpiarPerfil(); process.exit(roto || mal || logs.length ? 1 : 0);
}
