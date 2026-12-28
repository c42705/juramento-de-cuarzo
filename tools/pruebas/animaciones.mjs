// Animaciones: anclas de Sela, zancada ligada a la distancia real, golpes que no se saltan con dt grande,
// histeresis de direccion en diagonales, preparaciones que no se reinician, y los GIF antes/despues.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/animaciones.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 9700 + (process.pid % 120), PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, fallos = 0; const pend = {}, logs = [];
const ok = (titulo, bien, detalle = '') => { if (!bien) fallos++; console.log(`[${bien ? ' bien ' : ' FALLO'}] ${titulo}${detalle !== '' ? ' -> ' + (typeof detalle === 'string' ? detalle : JSON.stringify(detalle)) : ''}`); };
try {
  let t; for (let i = 0; i < 200 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  if (!t) throw new Error('no arranco Chrome');
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value).join(' ').slice(0, 300)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 400)); return r.result.result?.value; };
  const J = async (e) => JSON.parse(await ev(`JSON.stringify((()=>{const g=game.interno;${e}})())`));
  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
  for (let i = 0; i < 120; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 80 && await ev('game.state.screen') == 'title'; i++) await w(150);
  await w(400);
  await J(`if(g.screen==='dialogue')g.closeDialogue?.(true);g.screen='playing';g.paused=false;g.updateTouchControls?.();return true`);

  // 1. Anclas de Sela: el centro de los pies y la linea de suelo coinciden en reposo, andar y correr
  const anclas = await J(`
    g.loadZone('vado_ceniza',0,6); for(const e of g.enemies){e.dead=true;try{g.scene.remove(e.group)}catch{}} g.enemies=[]; g.keys.clear();
    const rig=g.rig; rig.cancel(); rig.guardia=false; rig.side=1; rig.face(1,0); rig.update(0,0,false);
    const fuente=document.createElement('canvas'); fuente.width=rig.canvas.width; fuente.height=rig.canvas.height; const fx=fuente.getContext('2d');
    const medir=()=>{ fx.clearRect(0,0,fuente.width,fuente.height); fx.drawImage(rig.canvas,0,0); const im=fx.getImageData(0,0,fuente.width,fuente.height).data;
      let ymax=-1; for(let y=0;y<fuente.height;y++) for(let x=0;x<fuente.width;x++) if(im[(y*fuente.width+x)*4+3]>20){ymax=y;break;}
      let x0=1e9,x1=-1; for(let y=Math.max(0,ymax-11);y<=ymax;y++) for(let x=0;x<fuente.width;x++) if(im[(y*fuente.width+x)*4+3]>20){ if(x<x0)x0=x; if(x>x1)x1=x; }
      return {cx:(x0+x1+1)/2, base:ymax};
    };
    const idle=medir(); const vals={idle};
    const medirCiclo=(walking)=>{ let xs=[],bs=[]; const n= walking?0.905/12:2.35/12; for(let i=0;i<12;i++){ rig.update(1/60,n,walking); const q=medir(); xs.push(q.cx); bs.push(q.base); } return {cx:xs.reduce((a,b)=>a+b,0)/12, base:bs.reduce((a,b)=>a+b,0)/12}; };
    rig.update(1/60,0,false); vals.walk=medirCiclo(true);
    rig.update(1/60,0,false); vals.run=medirCiclo(false);
    rig.update(1/60,0,36/60); // deja un cuadro de ataque suelto
    rig.cancel(); rig.update(0,0,false);
    return vals;`);
  const cerca = (v, ref, tol) => Math.abs(v - ref) <= tol;
  ok('Sela: pies centrados en el ancla (152, 168) en reposo, andar y correr',
    cerca(anclas.idle.cx, 152, 3) && cerca(anclas.walk.cx, 152, 3.5) && cerca(anclas.run.cx, 152, 3.5) && cerca(anclas.idle.base, 168, 2) && cerca(anclas.walk.base, 168, 3) && cerca(anclas.run.base, 168, 3),
    anclas);
  ok('Sela: el ancla de andar y correr no salta respecto a reposo',
    cerca(anclas.walk.cx - anclas.idle.cx, 0, 3) && cerca(anclas.run.cx - anclas.idle.cx, 0, 3) && cerca(anclas.walk.base - anclas.idle.base, 0, 3) && cerca(anclas.run.base - anclas.idle.base, 0, 3),
    { dxAndar: +(anclas.walk.cx - anclas.idle.cx).toFixed(2), dxCorrer: +(anclas.run.cx - anclas.idle.cx).toFixed(2) });

  // 2. Ritmo del paso proporcional a la distancia real y sin correr contra la pared
  const paso = await J(`
    g.loadZone('vado_ceniza',0,6); for(const e of g.enemies){e.dead=true;try{g.scene.remove(e.group)}catch{}} g.enemies=[]; g.keys.clear();
    const rig=g.rig; rig.cancel(); g.playerGroup.position.set(0,6); g.screen='playing'; g.invulnTimer=99;
    g.keys.add('KeyD'); let prevX=g.playerGroup.position.x, prevPhase=rig.phase, dist=0, ciclos=0;
    for(let i=0;i<120;i++){ game.sim(1/60); const x=g.playerGroup.position.x; dist+=x-prevX; prevX=x; const ph=rig.phase; let d=ph-prevPhase; if(d<0)d+=1; ciclos+=d; prevPhase=ph; }
    g.keys.delete('KeyD');
    const zancada=dist/ciclos;
    // contra el limite del mapa: se deja que choque y luego no debe reproducir carrera ni gastar ciclo
    const b=g.currentZone.bounds; g.playerGroup.position.set(b.minX+2,6); g.velSela.set(0,0); rig.cancel(); rig.update(0,0,0); g.keys.add('KeyA');
    for(let i=0;i<45;i++) game.sim(1/60);
    const xFija=g.playerGroup.position.x, phase0=rig.phase; for(let i=0;i<45;i++) game.sim(1/60); g.keys.delete('KeyA');
    const frameAnim=rig.frameAnim, movido=Math.abs(g.playerGroup.position.x-xFija);
    return {zancada, ciclos, dist, movido, phaseDelta:rig.phase-phase0, frameAnim};`);
  ok('Sela: un ciclo de carrera mide 2,35 m (ritmo aprobado) y la fase sigue la distancia real',
    cerca(paso.zancada, 2.35, 0.05) && paso.ciclos > 1, { zancada: +paso.zancada.toFixed(3), ciclos: +paso.ciclos.toFixed(2), dist: +paso.dist.toFixed(2) });
  ok('Sela: contra la pared no corre en el sitio ni avanza el ciclo',
    paso.movido < 0.15 && Math.abs(paso.phaseDelta) < 0.03 && !/^(walk|run)/.test(paso.frameAnim), paso);

  // 3. Tiempo de animacion independiente de los fps; golpes no se saltan con dt grande
  const acciones = await J(`
    const rig=g.rig; rig.cancel(); rig.guardia=false; rig.face(1,0); rig.update(0,0,false);
    const res={};
    // mismo tiempo en pasos de 1/120, 1/60 y 1/20: mismo cuadro de reposo y de accion
    for(const hz of [120,60,20]){
      rig.cancel(); rig.idleTime=0; rig.phase=0; rig.update(0,0,false); for(let i=0;i<Math.round(hz*0.5);i++) rig.update(1/hz,0,false);
      const idleFrame=rig.frame;
      rig.cancel(); rig.face(1,0); rig.update(0,0,false); let hits=0; rig.play('atk2',()=>hits++);
      for(let i=0;i<Math.round(hz*0.16);i++) rig.update(1/hz,0,false);
      res[hz]={idleFrame, atkFrame:rig.frame, step:rig.step, hits};
    }
    // dt grande: rafaga tiene 5 impactos; un dt de 0.35 s no puede saltarse los 4 primeros
    rig.cancel(); rig.face(1,0); rig.update(0,0,false); let h2=0; rig.play('rafaga',()=>h2++);
    rig.update(0.35,0,false); const big={hits:h2, busy:rig.busy, step:rig.step};
    // la accion dura su tiempo entero y no se corta antes del ultimo cuadro
    rig.cancel(); rig.update(0,0,false); rig.play('atk1'); const dur=rig.total('atk1');
    for(let i=0;i<Math.floor(dur*60)-1;i++) rig.update(1/60,0,false);
    const antesFin={busy:rig.busy, frame:rig.frame, esperado:rig.height};
    rig.cancel(); rig.update(0,0,0);
    return {res,big,dur,antesFin};`);
  const r120 = acciones.res[120], r60 = acciones.res[60], r20 = acciones.res[20];
  ok('Sela: el tiempo de animacion va con el reloj (mismo cuadro a 120, 60 y 20 fps)',
    r120.idleFrame === r60.idleFrame && r60.idleFrame === r20.idleFrame && r120.atkFrame === r60.atkFrame && r60.atkFrame === r20.atkFrame && r120.hits === r60.hits && r60.hits === r20.hits && r120.hits === 1,
    { r120, r60, r20 });
  ok('Sela: un dt grande no se salta impactos intermedios de rafaga', acciones.big.hits === 4, acciones.big);
  ok('Sela: la accion sigue viva justo antes de su duracion total (no corta un cuadro antes)', acciones.antesFin.busy === 'atk1', acciones.antesFin);

  // 4. Histeresis de direccion en diagonales (Sela, rivales y fila de 8 direcciones del jugador)
  const his = await J(`
    const rig=g.rig; rig.cancel(); rig.side=1; rig.face(1,0); rig.update(0,0,false);
    rig.face(-0.15,0); const trasIzq=rig.side;           // histeresis: aun no cambia de lado
    rig.face(0.3,0); const trasDer=rig.side;
    // vista diagonal estable alrededor del umbral
    rig.face(0,1); const vistas=[]; for(let i=0;i<8;i++){ rig.face(0.40+ (i%2?0.03:-0.03),1); vistas.push(rig.view); }
    // fila de direcciones: temblor alrededor de la frontera E/SE
    g.updateDirectionRow(1,0); const fila0=g.playerDirRow; const filas=[];
    for(let i=0;i<12;i++){ const a=Math.PI/8 + (i%2?0.025:-0.025); g.updateDirectionRow(Math.cos(a),Math.sin(a)); filas.push(g.playerDirRow); }
    g.updateDirectionRow(Math.cos(Math.PI/4+0.12),Math.sin(Math.PI/4+0.12)); const filaFin=g.playerDirRow;
    // rival: mirar al otro lado exige mas de 0.18
    g.loadZone('vado_ceniza',0,6); for(const e of g.enemies){e.dead=true;try{g.scene.remove(e.group)}catch{}} g.enemies=[];
    g.spawnEnemy('anim_rival','errante',3,6); const b=g.enemies[g.enemies.length-1], br=b.bicho.rig;
    for(let i=0;i<20;i++) br.update(1/60,{metros:0,dirX:0.3}); const miraDer=br.mira;
    const miras=[]; for(let i=0;i<20;i++){ br.update(1/60,{metros:0,dirX:i%2?-0.15:0.15}); miras.push(br.mira); }
    br.update(1/60,{metros:0,dirX:-0.3}); const miraIzq=br.mira;
    // preparar dos veces la misma orden no reinicia el reloj
    br.preparar('picazo',0.6); br.update(1/60,{metros:0,dirX:0}); br.update(1/60,{metros:0,dirX:0});
    const relojAntes=br.reloj; br.preparar('picazo',0.6); const relojDespues=br.reloj;
    return {trasIzq,trasDer,vistas,fila0,filas,filaFin,miraDer,miras,miraIzq,relojAntes,relojDespues};`);
  ok('Sela no parpadea de lado con dx temblando (histeresis)', his.trasIzq === 1 && his.trasDer === 1, { trasIzq: his.trasIzq, trasDer: his.trasDer });
  ok('Sela mantiene la vista en diagonal cerca del umbral', his.vistas.every((v) => v === his.vistas[0]), his.vistas);
  ok('Fila de 8 direcciones con histeresis en la frontera E/SE', his.fila0 === 6 && his.filas.every((f) => f === 6) && his.filaFin === 7, { fila0: his.fila0, filas: his.filas, filaFin: his.filaFin });
  ok('Rival: no parpadea al mirar a Sela en diagonal y preparar no reinicia', his.miraDer === 1 && his.miras.every((m) => m === 1) && his.miraIzq === -1 && his.relojDespues >= his.relojAntes, { miraDer: his.miraDer, miras: his.miras, miraIzq: his.miraIzq, relojAntes: his.relojAntes, relojDespues: his.relojDespues });

  // 5. Custodios: preparar no reinicia, cambios de vista no saltan el suelo y el tiempo de fase va con la simulacion
  const jefes = await J(`
    g.loadZone('vado_ceniza',0,6); for(const e of g.enemies){e.dead=true;try{g.scene.remove(e.group)}catch{}} g.enemies=[];
    const out={};
    for(const kind of ['centinela','maren','rey_ciego']){
      g.spawnEnemy('anim_'+kind, kind, 3, 6);
      const e=g.enemies[g.enemies.length-1], rig=e.rig;
      for(let i=0;i<60;i++) rig.update(1/60,{metros:0,dirX:1,talla:2.6,fase:1,estado:'reposo'});
      const gh=()=>{ const p=rig.geometry.attributes.position.array; let minY=1e9,maxY=-1e9; for(let i=1;i<p.length;i+=3){ if(p[i]<minY)minY=p[i]; if(p[i]>maxY)maxY=p[i]; } return {minY,maxY,h:maxY-minY}; };
      const base=gh();
      rig.preparar('tajo',0.6); for(let i=0;i<6;i++) rig.update(1/60,{metros:0,dirX:1,talla:2.6,fase:1,estado:'reposo'});
      const r0=rig.reloj; rig.preparar('tajo',0.6); const r1=rig.reloj;
      rig.soltar(); let frames=0; while(rig.atacando && frames<300){ rig.update(1/60,{metros:0,dirX:1,talla:2.6,fase:1,estado:'reposo'}); frames++; }
      for(let i=0;i<30;i++) rig.update(1/60,{metros:0,dirX:1,talla:2.6,fase:1,estado:'reposo'});
      const fin=gh();
      out[kind]={baseMinY:+base.minY.toFixed(3), finMinY:+fin.minY.toFixed(3), hBase:+base.h.toFixed(2), hFin:+fin.h.toFixed(2), relojNoReinicia:r1>=r0, frames};
    }
    return out;`);
  for (const [kind, x] of Object.entries(jefes)) {
    ok(`${kind}: preparar no reinicia y el pie vuelve al suelo tras el ataque`, x.relojNoReinicia && Math.abs(x.finMinY) < 0.16 && Math.abs(x.baseMinY) < 0.16, x);
  }

  // 6. Los GIF antes/despues estan en .pruebas/animaciones y pesan menos de 6 MB
  for (const n of ['caminar', 'correr', 'girar', 'atacar']) {
    const f = path.join(O, 'animaciones', n + '.gif');
    const existe = fs.existsSync(f), mb = existe ? fs.statSync(f).size / 1048576 : 0;
    ok(`GIF ${n}.gif existe y pesa menos de 6 MB`, existe && mb < 6, existe ? `${mb.toFixed(2)} MB` : 'falta');
  }

  console.log(`RESUMEN animaciones: ${fallos} fallos · errores consola:`, JSON.stringify([...new Set(logs)].slice(0, 6)));
} catch (e) { fallos++; console.log('ERROR', e.message); } finally { ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(fallos || logs.length ? 1 : 0); }
