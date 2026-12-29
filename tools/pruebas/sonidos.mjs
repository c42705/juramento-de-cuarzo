// Prueba de bancos de sonido: banco vacio = igual que antes; banco inyectado = azar/capas/mudo/ambiente/archivo que falta;
// y aplica.mjs en ensayo con una copia de decisiones que tiene mezclas. Un Chrome propio con --mute-audio, menos de un minuto.
//   node tools/pruebas/fija.mjs && PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/sonidos.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn, execFileSync } from 'child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
let fallos = 0;
const dice = (b, q, x = '') => { if (!b) fallos++; console.log(b ? ' bien ' : ' FALLO', q, x); };

// ---------- 1) aplica.mjs en ensayo con mezclas ----------
function pruebaAplica() {
  const TMP = path.join(O, 'sonido_aplica_' + process.pid), RAIZ_T = path.join(TMP, 'juego'), ARTE_T = path.join(TMP, 'arte');
  try {
    rmSync(TMP, { recursive: true, force: true });
    mkdirSync(path.join(RAIZ_T, 'assets/audio'), { recursive: true });
    for (const f of ['sfx_step.wav', 'sfx_sela_hurt_1.wav', 'sfx_sela_hurt_2.wav']) cpSync(path.join(R, 'assets/audio', f), path.join(RAIZ_T, 'assets/audio', f));
    for (const id of ['paso', 'sela_dolor_1', 'sela_dolor_2']) {
      mkdirSync(path.join(ARTE_T, 'opciones', id), { recursive: true });
      cpSync(path.join(R, 'arte/sonido/opciones', id), path.join(ARTE_T, 'opciones', id), { recursive: true });
    }
    const todos = JSON.parse(readFileSync(path.join(R, 'arte/sonido/sonidos.json'), 'utf8'));
    const ids = ['paso', 'sela_dolor_1', 'sela_dolor_2'];
    writeFileSync(path.join(ARTE_T, 'sonidos.json'), JSON.stringify({ ...todos, sonidos: todos.sonidos.filter((s) => ids.includes(s.id)) }, null, 1));
    // mezcla manda sobre decision/opcion: sela_dolor_1 tiene opcion 3 pero la mezcla usa 1 y 2
    writeFileSync(path.join(ARTE_T, 'decisiones.json'), JSON.stringify({ sonidos: {
      paso: { decision: 'usar', opcion: 1, mezcla: { v: ['hoy', '2'], modo: 'azar' } },
      sela_dolor_1: { decision: 'usar', opcion: 3, mezcla: { v: ['1', '2'], modo: 'capas' } },
      sela_dolor_2: { decision: 'usar', opcion: 1, mezcla: null },
    } }, null, 1));
    const salida = execFileSync(process.execPath, [path.join(R, 'tools/sonido/aplica.mjs')], { env: { ...process.env, SONIDO_RAIZ: RAIZ_T, SONIDO_ARTE: ARTE_T }, encoding: 'utf8' });
    const copia = path.join(RAIZ_T, '.pruebas/sonido/copia'), banco = readFileSync(path.join(copia, 'bancosSonido.ts'), 'utf8');
    const plan = JSON.parse(readFileSync(path.join(copia, 'plan.json'), 'utf8'));
    dice(banco.includes('paso: {"archivos":["sfx_paso_1.wav","sfx_paso_2.wav"],"modo":"azar"'), 'aplica: mezcla azar con hoy y opcion 2 -> dos tomas', banco.match(/paso: \{[^\n]*/)?.[0] ?? 'sin paso');
    dice(banco.includes('sela_dolor_1: {"archivos":["sfx_sela_dolor_1_1.wav","sfx_sela_dolor_1_2.wav"],"modo":"capas"'), 'aplica: mezcla capas manda sobre opcion 3', banco.match(/sela_dolor_1: \{[^\n]*/)?.[0] ?? 'sin sela_dolor_1');
    dice(banco.includes('sela_dolor_2: {"archivos":["sfx_sela_hurt_2.wav"],"modo":"uno"'), 'aplica: usar queda como modo uno', banco.match(/sela_dolor_2: \{[^\n]*/)?.[0] ?? 'sin sela_dolor_2');
    const vols = [...banco.matchAll(/"volumen":([\d.]+)/g)].map((m) => +m[1]);
    dice(vols.length === 3 && vols.every((v) => v > 0.5 && v < 2), 'aplica: volumen de referencia en el banco', vols.join(','));
    const archivos = ['sfx_paso_1.wav', 'sfx_paso_2.wav', 'sfx_sela_dolor_1_1.wav', 'sfx_sela_dolor_1_2.wav', 'sfx_sela_hurt_2.wav'];
    dice(archivos.every((a) => existsSync(path.join(copia, 'audio', a))), 'aplica: convierte todas las tomas en la copia', salida.split('\n')[0]);
    dice(plan.codigo.length === 0 && plan.noSePuede.length === 0, 'aplica: sin lista de codigo pendiente', `codigo ${plan.codigo.length}, noSePuede ${plan.noSePuede.length}`);
  } finally { rmSync(TMP, { recursive: true, force: true }); }
}

// ---------- 2) juego en Chrome propio con --mute-audio ----------
const PW = 8700 + process.pid % 150, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0; const pend = {}, logs = [];
try {
  let t; for (let i = 0; i < 80 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) logs.push(e.slice(0, 80) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 200)); return r.result.result?.value; };
  await c('Runtime.enable'); await c('Page.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}` });
  for (let i = 0; i < 80; i++) { await w(250); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  const arranque = await ev(`(async()=>{ document.querySelector('#btn-start')?.click(); for(let i=0;i<80 && game.state.screen==='title';i++) await new Promise(r=>setTimeout(r,100)); const a=game.interno.audio; await a.audio.unlock(); await a.init(); await a.audio.unlock(); if(a.audio.context?.state==='suspended') await a.audio.context.resume(); const mod=await import(new URL('./fija.js', location.href).href); window.__BANCOS=mod.BANCOS; return JSON.stringify({screen:game.state.screen, ctx:a.audio.context?.state??'sin', bancos:Object.keys(window.__BANCOS).length}); })()`);
  const A = JSON.parse(arranque);
  dice(A.screen === 'playing' && A.ctx === 'running' && A.bancos > 100, 'arranca con el banco del juego y el audio despierto', arranque);
  const real = await ev(`(async()=>{ const B=window.__BANCOS, malos=[]; for (const [id,b] of Object.entries(B)) for (const f of b.archivos) { const r=await fetch('assets/audio/'+f,{method:'HEAD'}); if(!r.ok) malos.push(id+':'+f); } const cortos=Object.entries(B).filter(([id,b])=>id.startsWith('amb_')&&b.archivos.length<2).map(([id])=>id); const zonas=Object.keys(B).filter(id=>id.startsWith('amb_')).length; window.__REAL={...B}; for (const k of Object.keys(B)) delete B[k]; return JSON.stringify({malos,cortos,zonas}); })()`);
  const Rr = JSON.parse(real); dice(!Rr.malos.length && !Rr.cortos.length && Rr.zonas === 13, 'todos los archivos del banco existen y las 13 zonas tienen al menos dos tomas de ambiente', real);

  // banco vacio: cada llamada de siempre sigue sonando igual
  const vacio = await ev(`(()=>{ const a=game.interno.audio, raw=a.audio, calls=[]; const orig=raw.playSfx.bind(raw); window.__origPlaySfx=orig; window.__calls=calls; raw.playSfx=(k,o)=>{calls.push({k,o});}; window.__espia=raw.playSfx; const fallos=[]; const espera=(nombre,fn,key)=>{const n=calls.length;fn();const c=calls[n];if(!c||!String(c.k).startsWith(key))fallos.push(nombre+':'+(c?.k??'nada'));};
    espera('sfx',()=>a.sfx('block',{volume:.5}),'block'); espera('uiSfx',()=>a.uiSfx('move'),'ui_move'); espera('playSwordSfx',()=>a.playSwordSfx('blam'),'sword_blam');
    espera('playDropChime',()=>a.playDropChime('monedas'),'drop_chime'); espera('playEnemyParry',()=>a.playEnemyParry(true),'enemy_parry');
    espera('playSelaHurt',()=>a.playSelaHurt(),'sela_hurt_'); espera('playDialogueTick',()=>a.playDialogueTick(),'dialogue_tick');
    espera('playNewGameStart',()=>a.playNewGameStart(),'new_game_start'); espera('playUiPopupChime',()=>a.playUiPopupChime(),'ui_confirm');
    espera('custAttack',()=>a.playCustodianVoice('centinela','attack',1),'sfx_centinela_attack');
    a.majorCustodianVoiceUntil=0; espera('custDeath',()=>a.playCustodianVoice('centinela','death',1),'vo_centinela_death');
    let siNo=false; a.suena('sela_dolor_1',undefined,()=>{siNo=true;}); if(!siNo) fallos.push('suena sin banco no ejecuta siNo');
    return JSON.stringify({fallos, llamadas:calls.length}); })()`);
  const V = JSON.parse(vacio);
  dice(V.fallos.length === 0, 'banco vacio: efectos, interfaz, voces y suena() llaman a lo de antes', V.fallos.join(' | ') || V.llamadas + ' llamadas');

  // banco inyectado: azar, capas, mudo, volumen 0
  const banco = await ev(`(()=>{ const a=game.interno.audio, B=window.__BANCOS, calls=window.__calls, fallos=[];
    B.prueba_azar={archivos:['sfx_step.wav','sfx_hit.wav','sfx_crit.wav'],modo:'azar',volumen:1};
    const ahora=performance.now.bind(performance); let salto=0; performance.now=()=>ahora()+salto; /* cada tirada, 60 ms despues: hay un tope de sonidos por instante */
    calls.length=0; for(let i=0;i<200;i++) {salto+=60; a.suena('prueba_azar',{minGapMs:0},()=>{throw new Error('no');});} salto+=60;
    const seq=calls.map(c=>String(c.k)); const usados=new Set(seq);
    if(seq.length!==200) fallos.push('azar tiradas '+seq.length);
    for(let i=1;i<seq.length;i++) if(seq[i]===seq[i-1]){fallos.push('azar repite en '+i);break;}
    if(usados.size!==3) fallos.push('azar usa '+usados.size);
    B.prueba_capas={archivos:['sfx_step.wav','sfx_hit.wav','sfx_crit.wav','sfx_dodge.wav'],modo:'capas',volumen:1};
    calls.length=0; a.suena('prueba_capas',{volume:.82,minGapMs:0},()=>{});
    if(calls.length!==4) fallos.push('capas lanza '+calls.length);
    const esperado=.82*a.getEffectiveSfxGain()/2;
    if(!calls.every(c=>Math.abs(c.o.volume-esperado)<0.002)) fallos.push('capas ganancia '+calls.map(c=>c.o.volume).join(','));
    a.toggleMute(); calls.length=0; let fb=0; a.suena('prueba_azar',{minGapMs:0},()=>{fb++;});
    if(calls.length!==0||fb!==0) fallos.push('mudo suena');
    a.toggleMute(); a.setSfxVolume(0); calls.length=0; a.suena('prueba_azar',{minGapMs:0},()=>{fb++;});
    if(calls.length!==0) fallos.push('volumen 0 suena');
    a.setSfxVolume(80); B.prueba_cero={archivos:['sfx_step.wav'],modo:'uno',volumen:0};
    calls.length=0; a.suena('prueba_cero',{minGapMs:0},()=>{fb++;});
    if(calls.length!==0) fallos.push('banco volumen 0 suena');
    delete performance.now; return JSON.stringify({fallos, usados:usados.size, mute:a.isMuted(), vol:a.getSfxVolumePercent()}); })()`);
  const Bn = JSON.parse(banco);
  dice(Bn.fallos.length === 0 && !Bn.mute && Bn.vol === 80, 'banco inyectado: azar no repite en 200 y usa todas, capas lanza todas con 1/raiz(n), mudo y volumen 0 callan', Bn.fallos.join(' | ') || `azar ${Bn.usados} tomas`);

  // archivo que falta no rompe nada
  const falta = await ev(`(async()=>{ const a=game.interno.audio, raw=a.audio, B=window.__BANCOS, calls=window.__calls; const fallos=[]; let exc=null;
    try { raw.playSfx=window.__origPlaySfx; B.prueba_falta={archivos:['no_existe_xyz.wav'],modo:'uno',volumen:1};
      calls.length=0; a.suena('prueba_falta',{minGapMs:0},()=>{}); await new Promise(r=>setTimeout(r,250));
      B.amb_falta={archivos:['no_existe_amb.wav'],modo:'uno',volumen:1,bucle:true}; a.ambiente('amb_falta'); await new Promise(r=>setTimeout(r,400));
      if(a.ambienteLoop) fallos.push('ambiente con archivo que falta dejo loop');
      raw.playSfx=window.__espia; a.ambiente(null);
    } catch(e){ exc=String(e); }
    return JSON.stringify({fallos, exc}); })()`);
  const F = JSON.parse(falta);
  dice(F.fallos.length === 0 && !F.exc, 'archivo que falta (efecto y ambiente) no rompe nada', F.exc ?? '');

  // ambiente: encadena en azar, cambia a capas, se limpia, obedece foco y silencio
  const amb = await ev(`(async()=>{ const a=game.interno.audio, B=window.__BANCOS, ctx=a.audio.context; const fallos=[]; const w=s=>new Promise(r=>setTimeout(r,s));
    if(!ctx) return JSON.stringify({fallos:['sin AudioContext']}); if(ctx.state==='suspended') await ctx.resume();
    const proto=AudioContext.prototype, origBS=proto.createBufferSource; let creados=0, parados=0; window.__nodos={creados:0,parados:0};
    proto.createBufferSource=function(){ const s=origBS.call(this); creados++; window.__nodos.creados=creados; const st=s.stop.bind(s); let p=false; s.stop=(...args)=>{ if(!p){p=true;parados++;window.__nodos.parados=parados;} return st(...args); }; return s; };
    try {
      B.amb_prueba_a={archivos:['sfx_aullido.wav','sfx_boss_phase.wav'],modo:'azar',volumen:1,bucle:true};
      B.amb_prueba_b={archivos:['sfx_drop_chime.wav','sfx_heal.wav'],modo:'capas',volumen:1,bucle:true};
      a.ambiente('amb_prueba_a'); let t=0; while(t<4000 && (!a.ambienteLoop || creados<2)){ await w(100); t+=100; }
      if(!a.ambienteLoop) fallos.push('ambiente a no arranca');
      if(creados<2) fallos.push('azar no encadena ('+creados+')');
      const loopA=a.ambienteLoop;
      a.ambiente('amb_prueba_b'); t=0; while(t<4000 && (!a.ambienteLoop || a.ambienteLoop.id!=='amb_prueba_b')){ await w(100); t+=100; }
      if(!a.ambienteLoop || a.ambienteLoop.id!=='amb_prueba_b') fallos.push('ambiente b no arranca');
      if(a.ambienteLoop && a.ambienteLoop.nodos.size!==2) fallos.push('capas nodos '+a.ambienteLoop.nodos.size);
      await w(1400); if(loopA.vivo || loopA.nodos.size!==0) fallos.push('loop a no se limpia ('+loopA.vivo+','+loopA.nodos.size+')');
      for(let i=0;i<3;i++){ a.ambiente('amb_prueba_a'); await w(120); a.ambiente('amb_prueba_b'); await w(120); }
      await w(1600); const activos=(a.ambienteLoop?.nodos.size)||0;
      if(activos>2) fallos.push('nodos activos '+activos);
      if(a.ambienteLoop && a.ambienteLoop.id!=='amb_prueba_b') fallos.push('zona final '+a.ambienteLoop.id);
      const loopFin=a.ambienteLoop; a.ambiente(null); await w(1400);
      if(a.ambienteLoop!==null) fallos.push('null no apaga');
      if(loopFin && (loopFin.vivo||loopFin.nodos.size!==0)) fallos.push('loop final sucio');
      a.ambiente('amb_prueba_b'); await w(900); if(!a.ambienteLoop) fallos.push('no arranca tras null');
      const antesBlur=a.ambienteLoop; window.dispatchEvent(new Event('blur')); await w(350);
      if(a.ambienteLoop!==null) fallos.push('blur no para'); await w(900);
      if(antesBlur && antesBlur.nodos.size!==0) fallos.push('blur deja nodos');
      window.dispatchEvent(new Event('focus')); await w(900); if(!a.ambienteLoop) fallos.push('focus no reanuda');
      const antesMute=a.ambienteLoop; a.toggleMute(); await w(350);
      if(a.ambienteLoop!==null) fallos.push('mudo no para ambiente'); a.toggleMute(); await w(900);
      if(!a.ambienteLoop) fallos.push('desmudo no reanuda ambiente');
      a.ambiente(null); await w(1400);
      return JSON.stringify({fallos, creados, parados});
    } finally { proto.createBufferSource=origBS; a.ambiente(null); } })()`);
  const Am = JSON.parse(amb);
  dice(Am.fallos.length === 0, 'ambiente: azar encadena, capas junta, cambia de zona sin acumular nodos, foco y silencio lo paran', Am.fallos.join(' | ') || `${Am.creados} fuentes, ${Am.parados} paradas`);

  // fuera del navegador comprobamos que no hubo excepciones raras
  dice(logs.filter((l) => !/no_existe/.test(l)).length === 0, 'sin excepciones en consola', logs.slice(0, 2).join(' | '));

  pruebaAplica();
} finally {
  ch.kill(); srv.kill(); await w(500);
  limpiarPerfil();
}
console.log(fallos ? `${fallos} fallos` : 'sonidos correctos');
process.exit(fallos ? 1 : 0);
