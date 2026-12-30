// Decisiones del 28-12: idioma del navegador, salidas de las salas de subjefes, confesión de la llave, Clérigo, Ile y barrido del Confesor.
// Uso: PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/respuestas.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { esperaCambioZona } from './fundido.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), w = (m) => new Promise((r) => setTimeout(r, m)), PW = 8600 + process.pid % 90, PD = PW + 300;
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${crearPerfil()}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' }); registrarNavegador(ch);
let fallos = 0, id = 0; const pend = {}, ve = (b, q, d = '') => { if (!b) fallos++; console.log(b ? '  ok ' : 'FALLO', q, b ? '' : JSON.stringify(d)); };
try {
  let t; for (let i = 0; i < 60 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); ws.onmessage = (m) => { const d = JSON.parse(m.data); pend[d.id]?.(d); };
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 90) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 260)); return r.result.result?.value; };
  await c('Page.enable'); await c('Runtime.enable');
  const abre = async (nav) => { await ev('try{localStorage.clear()}catch{}'); await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}?nav=${nav}` }); await w(400); for (let i = 0; i < 100 && !(await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)); i++) await w(150); return ev('document.documentElement.lang'); };
  for (const [nav, id] of [['en-US', 'en'], ['fr-FR', 'en'], ['es-MX', 'es']]) { const l = await abre(nav); ve(l === id, `navegador ${nav}: el juego arranca en ${id}`, l); }
  await ev(`document.querySelector('#btn-start').click()`); await w(1500);
  await ev(`(()=>{document.querySelector('#apertura')?.remove();const g=game.interno;for(let i=0;i<40&&g.screen==='dialogue';i++){g.closeDialogue?.();game.sim(.1)}g.screen='playing';window.T=(id)=>{g.screen='playing';g.openDialogue(id);const o=document.querySelector('#dialogue-box,#dialogue,.dialogue-box');return id}})()`);
  for (const [sala, padre] of [['balsa_hundida', 'marisma_sal'], ['camara_horno', 'cripta_ceniza'], ['abside_coro', 'capilla_escarcha']]) {
    const r = JSON.parse(await ev(`(()=>{const g=game.interno;if(!g.progress.mazmorras.includes('marisma_sal:S6_15'))g.progress.mazmorras.push('marisma_sal:S6_15');/* a la Balsa solo se llega con la balsa vaciada, y eso queda guardado */g.loadZone('${padre}',0,0);const q=g.currentZone.portals.find(p=>p.targetZone==='${sala}');g.loadZone('${sala}',0,10);const s=g.currentZone.portals.find(p=>p.targetZone==='${padre}');g.loadZone('${padre}',s.targetX??s.spawnX??s.llegaX,s.targetZ??s.spawnZ??s.llegaZ);g.screen='playing';const P=g.playerGroup.position,a=[P.x,P.z];game.sim(.3);const S=g.currentZone.mazmorra?.solido,k=S?S[Math.floor(P.z/2+11)*22+Math.floor(P.x/2+11)]:0;const col=g.currentZone.colliders.some(c=>Math.hypot(P.x-c.x,P.z-c.z)<c.r+.3);return JSON.stringify({d:+Math.hypot(a[0]-q.x,a[1]-q.z).toFixed(2),mueve:+Math.hypot(P.x-a[0],P.z-a[1]).toFixed(2),muro:k,col,zona:g.currentZone.id,radio:q.radius,s:Object.keys(s)})})()`));
    ve(r.zona === padre && r.d < 4.5 && r.d > r.radio && !r.muro && !r.col && r.mueve < 0.3, `salir de ${sala} deja a Sela frente a su puerta, sin chocar`, r);
    if (process.env.FOTOS) { await w(900); fs.writeFileSync(`${process.env.FOTOS}/salida_${padre}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).result.data, 'base64')); }
  }
  // Diálogos: se leen en pantalla y se elige con el mismo camino que el jugador
  await ev(`(()=>{const g=game.interno;window.D={abre:(id)=>{g.screen='playing';g.openDialogue(id);return D.lee()},lee:()=>{let t='';for(let i=0;i<14&&g.screen==='dialogue';i++){t+=' '+document.body.innerText;game.sim(1.5);const n=g.hud;if(D.ops().length)break;window.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',bubbles:true}));game.sim(.05);window.dispatchEvent(new KeyboardEvent('keyup',{code:'Enter',bubbles:true}));game.sim(.4)}return t+' '+document.body.innerText},ops:()=>[...document.querySelectorAll('[class*=dialogue] button,[class*=choice]')].filter(b=>b.offsetParent&&b.innerText.trim()&&!b.innerText.trim().includes('\\n')).map(b=>b.innerText.trim())}})()`);
  const llave = 'Averigua en Vado Ceniza dónde está la Llave de cuarzo', mision = () => ev(`(()=>{const g=game.interno;g.screen='playing';g.loadZone('vado_ceniza',0,4);game.sim(.5);return document.body.innerText})()`);
  await ev(`(()=>{const p=game.interno.progress;p.marcas=[];p.inventory.quartz_key=0;p.bossesDefeated.centinela=false})()`);
  const m1 = await mision(); ve(m1.includes(llave) && !m1.includes('cofre del molino'), 'antes de la confesión la misión no nombra el cofre', m1.slice(0, 300));
  const pozo = await ev(`D.abre('vado_well_open')`); ve(pozo.includes('Alguien en Vado tiene que saber') && !pozo.includes('cofre del molino'), 'Sela ante el pozo no sabe dónde está la llave', pozo.slice(-300));
  const cofre = () => ev(`(()=>{const g=game.interno;if(g.activeDialogueId)g.closeDialogue();g.screen='playing';g.progress.mazmorras=g.progress.mazmorras.filter(c=>c!=='sendero_molino:cofre_llave');g.loadZone('sendero_molino',-10,-6);const r=g.currentZone.interactables.some(i=>i.id==='cofre_llave');g.loadZone('vado_ceniza',0,4);return r})()`);
  ve(!(await cofre()), 'antes de la confesión el cofre del molino no tiene botón');
  await ev(`(()=>{const g=game.interno;if(g.activeDialogueId)g.closeDialogue();D.abre('vado_elder_start')})()`);
  const n = await ev(`(()=>{const g=game.interno;const L=[...'abcdefgh'].map((_,i)=>i);for(const i of L){g.screen='playing';g.openDialogue('vado_elder_start');g.handleDialogueChoice(i);if(g.activeDialogueId==='vado_elder_oath')return i;if(g.activeDialogueId)g.closeDialogue()}return -1})()`);
  const antesConf = await ev(`game.interno.progress.marcas.includes('llave_confesada')`);
  const finConf = await ev(`(()=>{const g=game.interno;const caja=document.getElementById('dlg-choices');const lista=()=>caja.classList.contains('hidden')?[]:[...caja.children].map(b=>b.innerText.replace(/\\s+/g,' ').trim());for(let i=0;i<30&&!lista().some(o=>o.includes('Iré al molino'));i++){game.sim(1.5);if(lista().length)continue;window.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',bubbles:true}));game.sim(.05);window.dispatchEvent(new KeyboardEvent('keyup',{code:'Enter',bubbles:true}));game.sim(.4)}const t=document.body.innerText;const ops=lista();const idx=ops.findIndex(o=>o.includes('Iré al molino'));if(idx>=0){g.hud.dlgLockoutTimer=0;g.handleDialogueChoice(idx);}return {ops,idx,despues:g.progress.marcas.includes('llave_confesada'),id:g.activeDialogueId,t:t.slice(-120)}})()`);
  ve(n >= 0 && !antesConf && finConf.idx >= 0 && finConf.despues, 'la confesión del Anciano pone llave_confesada al terminar («Iré al molino.»), no antes', { n, antesConf, finConf });
  await ev(`game.interno.closeDialogue()`); const m2 = await mision(); ve(m2.includes('cofre del molino') && !m2.includes(llave), 'tras la confesión la misión nombra el cofre', m2.slice(0, 300));
  for (const [peaje, frase] of [['paid', 'aquí el Sello te cobra menos'], ['refused', 'pagarás más que los inscritos'], ['unresolved', null]]) {
    // las respuestas aparecen de una en una: se cuentan cuando ya salieron todas
    await ev(`(()=>{game.interno.progress.millToll='${peaje}';D.abre('alto_cleric')})()`); for (let i = 0; i < 40 && await ev(`D.ops().length`) < 3; i++) { await ev(`(()=>{if(!D.ops().length)D.lee()})()`); await w(100); }
    const r = JSON.parse(await ev(`(()=>{const g=game.interno;const n=D.ops().length;const l=[];for(let i=0;i<3;i++){g.screen='playing';g.openDialogue('alto_cleric');g.handleDialogueChoice(i);l.push(g.activeDialogueId||g.screen);if(g.activeDialogueId)g.closeDialogue();g.screen='playing'}return JSON.stringify({l,n})})()`));
    const t = frase ? await ev(`D.abre('alto_cleric_${peaje === 'paid' ? 'pagado' : 'rechazado'}')`) : '';
    ve(frase ? t.includes(frase) : r.l[2] === 'menu' || r.l[2] === 'shop', `Clérigo con el peaje ${peaje}`, { r, t: t.slice(-260) });
    ve(r.n === 3, `el Clérigo enseña tres respuestas con el peaje ${peaje}`, r);
    await ev(`(()=>{const g=game.interno;if(g.activeDialogueId)g.closeDialogue();g.screen='playing'})()`);
  }
  ve(await cofre(), 'tras la confesión el cofre del molino se puede abrir');
  const conLlave = JSON.parse(await ev(`(()=>{const g=game.interno;g.progress.inventory.quartz_key=1;g.screen='playing';g.openDialogue('ile_espera');g.handleDialogueChoice(0);const id=g.activeDialogueId;const t=D.lee();g.handleDialogueChoice(0);if(g.activeDialogueId)g.closeDialogue();g.screen='playing';return JSON.stringify({id,t,zona:g.currentZone.id})})()`));
  ve(conLlave.id === 'ile_llave' && conLlave.t.includes('Con ella el Pozo te dejará bajar') && conLlave.zona === 'vado_ceniza', 'Ile avisa y no baja a Sela a la Sima', conLlave);
  // Altar Helado: cambiar el estilo a mitad del puzle no apaga nada, y con oleada no hay viaje rápido
  await ev(`(()=>{const g=game.interno;g.progress.unlockedWeapons=g.progress.unlockedWeapons.filter(a=>a!=='weapon.frost_fang');g.progress.mazmorras=g.progress.mazmorras.filter(c=>c!=='altar_helado:resuelto');g.loadZone('altar_helado',0,14);const L=g.currentZone.mazmorra.piezas.filter(p=>p.tipo==='i'&&!p.parte?.userData.entrada);window.BR=()=>g.currentZone.mazmorra.piezas.filter(p=>p.hecha).map(p=>p.id).sort().join();for(const p of L.slice(0,3)){p.hecha=true;if(!g.altarSesion.encendidas.includes(p.id))g.altarSesion.encendidas.push(p.id);g.altarSesion.braseros[p.id]=20}g.altar.encendidos=g.altarSesion.encendidas.length})()`);
  const antes = await ev('BR()'), est = await ev('game.interno.estilo');
  await ev(`game.interno.cambiaEstilo('${est === 'hoy' ? 'a' : 'hoy'}').then(()=>true)`);
  const luego = await ev('BR()'); ve(antes.length > 0 && antes === luego && (await ev('game.interno.estilo')) !== est, 'cambiar el estilo conserva los braseros encendidos', { antes, luego });
  const viaje1 = await ev(`(()=>{const g=game.interno;g.altar.oleada=1;g.altarSesion.fase='lucha';g.hud.cb.onFastTravel('vado_ceniza');const z=g.currentZone.id;g.altar.oleada=0;g.altarSesion.fase='ninguna';g.hud.cb.onFastTravel('vado_ceniza');return z})()`);
  await esperaCambioZona(ev, 'vado_ceniza');
  const viaje = viaje1 + '>' + await ev(`game.interno.currentZone.id`);
  ve(viaje === 'altar_helado>vado_ceniza', 'no hay viaje rápido durante una oleada del Altar', viaje);
  const ile = await ev(`D.abre('ile_espera')`); ve(ile.includes('te diré cómo usarla para que puedas bajar'), 'Ile explica la llave', ile.slice(-300));
} catch (e) { fallos++; console.log('ERROR', e.message); } finally { console.log(`RESUMEN respuestas: ${fallos} fallos`); ch.kill(); srv.kill(); await w(300); limpiarPerfil(); process.exit(fallos ? 1 : 0); }
