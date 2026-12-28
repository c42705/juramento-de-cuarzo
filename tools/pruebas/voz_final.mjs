// En los finales se oye la narracion: sin ambiente ni lluvia, la musica se aparta mientras habla y vuelve despues; al salir todo queda normal.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/voz_final.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 8700 + process.pid % 200, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, fallos = 0; const pend = {}, logs = [];
const ok = (titulo, bien, detalle) => { if (!bien) fallos++; console.log(`[${bien ? ' ok ' : 'FALLO'}] ${titulo} -> ${detalle}`); };
try {
  let t; for (let i = 0; i < 60 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result.exceptionDetails ? 'EXC: ' + r.result.exceptionDetails.exception?.description?.slice(0, 300) : r.result.result?.value; };
  await c('Runtime.enable'); await c('Page.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}` });
  for (let i = 0; i < 80; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 40 && await ev('game.state.screen') == 'title'; i++) await w(200);
  await w(600);
  const hasta = async (e, ms) => { for (let i = 0; i < ms / 150; i++) { if (await ev(e) === true) return true; await w(150); } return false; };
  await ev(`(()=>{const g=game.interno,a=window.A_=g.audio;if(g.screen==='dialogue')g.closeDialogue(true);a.unlock();a.ventanaActiva=true;game.teleport('alto_sello');if(g.screen==='dialogue')g.closeDialogue(true);g.screen='playing';return 1})()`);
  await ev(`(()=>{const g=game.interno;if(g.screen==='dialogue')g.closeDialogue(true);game.teleport('prados_ceniza');if(g.screen==='dialogue')g.closeDialogue(true);g.screen='playing';A_.suena('lluvia',{bucle:true},()=>A_.setRainAmbience(true));return 1})()`);
  ok('antes del final suena el ambiente', await hasta('!!A_.ambienteLoop', 12000), await ev('A_.ambienteDeseado'));
  const normal = await ev('A_.audio.bgmGain.gain.value');
  for (const [peaje, f] of [['paid', 'ending_shatter'], ['refused', 'ending_seal'], ['pending', 'ending_ash']]) {
    await ev(`(()=>{const g=game.interno;g.screen='playing';g.progress.millToll='${peaje}';return 1})()`);
    await ev(`game.previewEnding('${f}')`);
    const habla = await hasta('!!A_.vozFinal', 9000); await w(900);
    const r = JSON.parse(await ev(`JSON.stringify({pantalla:game.interno.screen,voz:A_.vozFinal?.gan.gain.value,musica:A_.audio.bgmGain.gain.value,ambiente:!!A_.ambienteLoop,extra:A_.loopsExtra.size,lluvia:A_.rainActive})`));
    ok(`${f}: habla, sin ambiente y con la musica apartada`, habla && r.voz > 1.5 && r.musica < normal * .4 && !r.ambiente && !r.extra && !r.lluvia, JSON.stringify(r));
  }
  ok('al acabar la voz vuelve la musica', await hasta(`!A_.vozFinal&&Math.abs(A_.audio.bgmGain.gain.value-${normal})<.01`, 20000), `${await ev('A_.audio.bgmGain.gain.value')} de ${normal}`);
  await ev(`game.previewEnding('ending_ash')`); await hasta('!!A_.vozFinal', 5000); await ev(`game.interno.hud.cb.onReturnToTitleFromEnding()`); await w(900);
  ok('al salir a mitad se corta la voz y vuelve la musica', await ev(`!A_.vozFinal&&!A_.enFinal&&Math.abs(A_.audio.bgmGain.gain.value-${normal})<.01`) === true, 'titulo');
  await ev(`(()=>{const g=game.interno;g.hud.showTitle(false);g.screen='playing';game.teleport('sendero_molino');return 1})()`);
  ok('de vuelta al juego vuelve el ambiente', await hasta('!!A_.ambienteLoop', 12000), await ev('A_.ambienteDeseado'));
  console.log('errores del juego:', JSON.stringify(logs)); console.log('RESULTADO voz_final:', fallos, 'fallos');
} catch (e) { console.log('ERROR', e.message); process.exitCode = 1; }
finally { ch.kill(); srv.kill(); await w(300); try { limpiarPerfil(); } catch {} }
