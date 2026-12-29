// Prueba de los tres subjefes del primer tramo: aparicion, ataques y zonas, trucos, muerte, fragmento,
// memoria del atlas y capturas reales de la pelea.
// Uso: node tools/pruebas/fija.mjs && PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/subjefes.mjs
// Capturas: .pruebas/dia/salas/pelea_{garza,mastin,confesor}_{aviso,golpe,aturdido}.png
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', SAL = O + '/dia/salas', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(SAL, { recursive: true });
const PW = 9750 + process.pid % 150, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, bien = 0, mal = 0, roto = ''; const pend = {}, logs = [];
const ve = (ok, que, dato = '') => { ok ? bien++ : mal++; console.log(ok ? ' bien ' : ' FALLO', que, typeof dato == 'string' ? dato : JSON.stringify(dato)); };
const ATLAS = 'assets/jefes/subjefes.webp';
try {
  let t; for (let i = 0; i < 300 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value).join(' ').slice(0, 300)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + r.result.exceptionDetails.exception?.description); return r.result.result?.value; };
  const J = async (e) => JSON.parse(await ev(e));
  const foto = async (n) => { await w(100); fs.writeFileSync(`${SAL}/${n}.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
  const url = `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}`;
  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await c('Page.navigate', { url });
  for (let i = 0; i < 120; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 60 && await ev('game.state.screen') == 'title'; i++) await w(200);
  await w(250);
  await ev(`(()=>{const g=game.interno;while(g.screen==='dialogue'){g.hud.handleDialogueAccept?.();g.closeDialogue?.();game.sim(.1)}if(g.screen!=='playing'){g.closeDialogue?.();g.screen='playing';g.updateTouchControls?.();}return g.screen})()`);
  // La simulacion de la prueba se hace a mano, con el juego en pausa, para que el reloj real no desfase los avisos
  await ev(`(()=>{const g=game.interno; game.pause(); game.sim=function(seconds){const self=game.interno; const was=self.paused; self.paused=false; const steps=Math.max(1,Math.round(seconds*60)); try{for(let i=0;i<steps;i++) self.stepSimulation(1/60);}finally{self.paused=was;} }; return 1})()`);

  const atlasAntes = await J(`(()=>{const g=game.interno;return JSON.stringify({hay:g.spriteTexCache.has('${ATLAS}'),bgm:g.audio.currentBgm,zona:g.currentZone.id})})()`);
  ve(atlasAntes.hay === false && atlasAntes.zona === 'vado_ceniza', 'el atlas de subjefes no se carga al arrancar', atlasAntes);

  await ev(`(()=>{const g=game.interno; window.SON=[]; const au=g.audio, o=au.suena.bind(au); au.suena=function(id,...r){window.SON.push(id);return o(id,...r)};
    window.SJ={g,A:Math.random,e:null,
      entra(zona){const g=this.g,p=g.progress; p.subjefesVencidos={garza:false,mastin:false,confesor:false}; p.fragmentos={garza:false,mastin:false,confesor:false}; p.discoveredRecipes=[]; p.mazmorras=p.mazmorras.filter(k=>!k.startsWith(zona+':')); p.hp=p.maxHp; p.atb=3; p.quickItems=['potion_minor','antidote','crystal_splinter','resurrection_ember']; g.hitComboCount=0; g.hitComboTimer=0; g.cadena=''; g.audio.stopCustodianPhaseVoice?.(); g.loadZone(zona,0,17); const e=this.e=g.enemies.find(e=>e.esSubjefe)||null; if(e){this.limpia();} return e;},
      limpia(){const g=this.g; for(const o of [...g.enemies]) if(!o.esSubjefe){o.dead=true; o.statusParticles?.dispose(); g.scene.remove(o.group);} g.enemies=g.enemies.filter(e=>e.esSubjefe&&!e.dead);},
      pon(e,x,z){e.x=x;e.z=z;e.group.position.set(x,0,z);e.antesX=x;e.antesZ=z;e.kbVx=e.kbVz=0;e.statuses=[];e.telegraph=0;e.ataque=undefined;e.hp=e.maxHp;e.staggerGauge=0;e.cooldown=99;e.specialCooldown=99;e.parryCooldown=99;e.parryStanceTimer=0;e.unblockableTelegraph=false;e.sinQuemadura=0;e.musicaSubjefe=false;e.bicho?.rig.cancelar();e.bicho?.rig.update(1/60,{metros:0,dirX:e.bicho.rig.mira}); if(e.telegraphRing)(e.telegraphRing.material).opacity=0; g.turnoBicho=0;},
      player(x,z){const g=this.g; g.playerGroup.position.set(x,0,z); g.velSela.set(0,0); g.mazSesion.ult.set('sela',[x,z]); g.playerStatuses=[]; g.progress.hp=g.progress.maxHp; g.invulnTimer=0; g.playerKbVx=0; g.playerKbVz=0; g.parryWindowTimer=0;},
      fija(x,z){const g=this.g; g.playerGroup.position.set(x,0,z); g.velSela.set(0,0); g.mazSesion.ult.set('sela',[x,z]); g.progress.hp=g.progress.maxHp; g.invulnTimer=0; g.playerKbVx=0; g.playerKbVz=0;},
      pide(e,id,px,pz,rnd,cooldown=0){const g=this.g; this.player(px,pz); e.hp=e.maxHp;e.statuses=[];e.cooldown=cooldown;e.specialCooldown=0;e.parryCooldown=99;e.parryStanceTimer=0;e.telegraph=0;e.ataque=undefined;g.turnoBicho=0;const A=Math.random;Math.random=()=>rnd;try{for(let i=0;i<6&&!e.ataque;i++)game.sim(1/60);}finally{Math.random=A;} return e.ataque?.id??'nada';},
      corre(e,px,pz,opts={}){const g=this.g,A=this.A; const dur=e.ataque?.dur??e.telegraph; let hits=[],t=0,minY=9,sons=[]; const orig=g.damagePlayer; g.damagePlayer=function(...a){ if(a[4]===e){hits.push({t:+t.toFixed(3),d:a[0],unb:Boolean(a[5]),st:a[1]??null}); sons.push(window.SON.slice()); } return orig.apply(this,a); }; let y=9; try{ while(t<dur+0.25){ const [x,z]=opts.moverA&&t>=opts.desde?opts.moverA:[px,pz]; this.fija(x,z); g.parryWindowTimer=0; game.sim(1/60); t+=1/60; for(const f of e.bicho.rig.v.pies){const fy=e.bicho.rig.punto(f[0]).y; if(fy<y) y=fy;} } } finally { g.damagePlayer=orig; } return {id:e.ultimoAtaque??'',dur:+dur.toFixed(3),hits,sons,sonidos:window.SON.slice(),minY:+y.toFixed(3),t:+t.toFixed(2)};},
      paso(e,px,pz){const g=this.g; this.pon(e,e.x,e.z); this.player(px,pz); e.cooldown=99;e.specialCooldown=99;e.parryCooldown=99; window.SON.length=0; let t=0; while(t<0.9){this.fija(px,pz); g.parryWindowTimer=0; game.sim(1/60); t+=1/60;} return window.SON.slice();},
      mideSuelo(e,seg){const g=this.g; let t=0,y=9; while(t<seg){this.fija(-5,0); g.parryWindowTimer=0; game.sim(1/60); t+=1/60; for(const f of e.bicho.rig.v.pies){const fy=e.bicho.rig.punto(f[0]).y; if(fy<y) y=fy;}} return +y.toFixed(3);},
    }; return 1})()`);

  const salas = [
    { zona: 'balsa_hundida', padre: 'marisma_sal', kind: 'garza_blanca', nombre: 'Garza Blanca del Salar', frag: 'garza', nivel: 14, hp: 8186, atk: 15, escala: 3.6, bgm: 'marisma', prefijo: 'gblanca', ataques: ['picotazo', 'aletazo', 'picado'], avisos: { picotazo: 0.55, aletazo: 0.75, picado: 1.05 }, impares: ['embestida', 'golpe_suelo'], slug: 'garza' },
    { zona: 'camara_horno', padre: 'cripta_ceniza', kind: 'mastin_brasas', nombre: 'Mastín de Brasas', frag: 'mastin', nivel: 20, hp: 11782, atk: 17, escala: 3.1, bgm: 'cripta', prefijo: 'mastin', ataques: ['mordisco', 'embestida', 'aullido'], avisos: { mordisco: 0.5, embestida: 0.85, aullido: 1.1 }, impares: ['embestida', 'golpe_suelo'], slug: 'mastin' },
    { zona: 'abside_coro', padre: 'capilla_escarcha', kind: 'confesor_pendulo', nombre: 'Confesor del Péndulo', frag: 'confesor', nivel: 25, hp: 16074, atk: 19, escala: 3.3, bgm: 'capilla', prefijo: 'confesor', ataques: ['pendulo', 'barrido', 'golpe_suelo'], avisos: { pendulo: 0.65, barrido: 1, golpe_suelo: 0.8 }, impares: ['embestida', 'golpe_suelo'], slug: 'confesor' },
  ];
  // objetivos (posicion del jugador al lanzar) para forzar cada ataque y prueba de zona
  const plan = {
    garza_blanca: {
      picotazo: { bx: 0, bz: 0, px: 2.2, pz: 0, rnd: 0, out: [-2.5, 0], mover: true },
      aletazo: { bx: 0, bz: 0, px: 2.2, pz: 0, rnd: 0.999, out: [-2.5, 0], mover: true },
      picado: { bx: 0, bz: 0, px: 3.6, pz: 0, rnd: 0, out: [0, 3.2], mover: true },
    },
    mastin_brasas: {
      mordisco: { bx: 0, bz: 0, px: 1.2, pz: 0, rnd: 0, out: [-2, 0], mover: true },
      embestida: { bx: 0, bz: 0, px: 3.5, pz: 0, rnd: 0, hit: [1.3, 0], out: [0, 3], mover: true },
      aullido: { bx: 0, bz: 0, px: 3.5, pz: 0, rnd: 0.9999, out: null, mover: false },
    },
    confesor_pendulo: {
      pendulo: { bx: 0, bz: 0, px: 2.2, pz: 0, rnd: 0, out: [-2.5, 0], mover: true },
      barrido: { bx: 0, bz: 0, px: 3.5, pz: 0, rnd: 0.999, out: [1.5, 0], mover: true },
      golpe_suelo: { bx: 0, bz: 0, px: 3.2, pz: 0, rnd: 0, out: [0, 3], mover: true },
    },
  };
  const sonidoGolpe = {
    garza_blanca: { picotazo: 'gblanca_pico', aletazo: 'gblanca_ala', picado: 'gblanca_clavada' },
    mastin_brasas: { mordisco: 'mastin_mordisco', embestida: 'mastin_embestida', aullido: 'mastin_aullido' },
    confesor_pendulo: { pendulo: 'confesor_voleo', barrido: 'confesor_voleo', golpe_suelo: 'confesor_suelo' },
  };

  for (const s of salas) {
    const antes = await J(`(()=>{const g=game.interno;return JSON.stringify({atlas:g.spriteTexCache.has('${ATLAS}'),bgm:g.audio.currentBgm})})()`);
    const r = await J(`(()=>{const g=game.interno; const e=SJ.entra('${s.zona}'); game.sim(1/60); return JSON.stringify({hay:Boolean(e),kind:e?.arch.kind,nombre:e?.arch.name,hp:e?.maxHp,atk:e?.scaledAtk,nivel:e?.nivel,escala:e?.arch.scale,talla:+e?.talla?.toFixed(3),rig:Boolean(e?.bicho?.rig),sub:Boolean(e?.esSubjefe),atlas:g.spriteTexCache.has('${ATLAS}'),bgm:g.audio.currentBgm,hud:document.getElementById('boss-hud').classList.contains('visible'),hudName:document.getElementById('boss-hud-name').textContent});})()`);
    ve(!antes.atlas && r.hay && r.sub && r.kind === s.kind && r.nombre === s.nombre && r.hp === s.hp && r.atk === s.atk && r.nivel === s.nivel && r.escala === s.escala && r.rig && r.atlas && r.bgm === 'boss' && r.hud && r.hudName === s.nombre, `${s.nombre}: aparece con su vida, ataque, nivel, escala, barra y musica de zona`, r);

    // HUD visible con su nombre y musica de jefe al entrar en combate
    await ev(`(()=>{const g=game.interno,e=SJ.e; SJ.pon(e,0,0); SJ.player(2.2,0); game.sim(.12); return 1})()`);
    const hud = await J(`(()=>{const g=game.interno;return JSON.stringify({visible:document.getElementById('boss-hud').classList.contains('visible'),name:document.getElementById('boss-hud-name').textContent,bgm:g.audio.currentBgm})})()`);
    ve(hud.visible && hud.name === s.nombre && hud.bgm === 'boss', `${s.nombre}: barra de vida con nombre y musica de jefes en la pelea`, hud);

    // Sonido de paso al andar
    const pasos = await J(`(()=>{const g=game.interno,e=SJ.e; SJ.pon(e,0,0); SJ.player(8,0); e.cooldown=99;e.specialCooldown=99; window.SON.length=0; let t=0; while(t<0.9){SJ.fija(8,0); g.parryWindowTimer=0; game.sim(1/60); t+=1/60;} return JSON.stringify(window.SON.slice());})()`);
    ve(pasos.includes(`${s.prefijo}_paso`), `${s.nombre}: suena su paso al caminar`, pasos.filter((x) => x.startsWith(s.prefijo)));

    // Los tres ataques: aviso, un solo golpe en su zona, ninguno fuera, sonido del golpe y suelo
    let sueloMin = 9;
    for (const atk of s.ataques) {
      const q = plan[s.kind][atk];
      const ini = await J(`(()=>{const g=game.interno,e=SJ.e; SJ.limpia(); SJ.pon(e,${q.bx},${q.bz}); const id=SJ.pide(e,'${atk}',${q.px},${q.pz},${q.rnd},${atk === 'picado' || atk === 'embestida' || atk === 'aullido' || atk === 'golpe_suelo' ? 0.2 : 0}); return JSON.stringify({id,dur:e.ataque?.dur??0,telegraph:+e.telegraph.toFixed(3),son:window.SON.slice(),e:{x:e.x,z:e.z}});})()`);
      const aviOk = ini.id === atk && Math.abs(ini.dur - s.avisos[atk]) < 1e-6 && ini.son.includes(`${s.prefijo}_aviso`);
      const dentro = await J(`(()=>{const e=SJ.e; window.SON.length=0; return JSON.stringify(SJ.corre(e,${q.px},${q.pz}${q.hit ? `,{moverA:[${q.hit[0]},${q.hit[1]}],desde:0.02}` : ''}));})()`);
      const hit = dentro.hits[0];
      const sonOk = dentro.sonidos.includes(sonidoGolpe[s.kind][atk]) || dentro.sons.some((arr) => arr.includes(sonidoGolpe[s.kind][atk]));
      if (atk === 'aullido') {
        const sabs = await J(`(()=>{const g=game.interno; return JSON.stringify(g.enemies.filter(o=>o.arch.kind==='sabueso'&&!o.esSubjefe).map(o=>({hp:o.hp,max:o.maxHp,haste:o.statuses.some(x=>x.type==='haste')})));})()`);
        ve(aviOk && dentro.hits.length === 0 && sonOk && sabs.length >= 2 && sabs.slice(-2).every((o) => o.hp === 48 && o.max === 48), `${s.nombre} ${atk}: aviso ${s.avisos[atk]}s, sin dano y llama 2 sabuesos de 48 PV`, { ini, hits: dentro.hits.length, son: sonOk, sabs });
      } else {
        const unimp = s.impares.includes(atk);
        const zonaOk = dentro.hits.length === 1 && hit && hit.d > 0 && Math.abs(hit.t - ini.dur) <= 0.06 && Boolean(hit.unb) === unimp;
        ve(aviOk && zonaOk && sonOk, `${s.nombre} ${atk}: aviso ${s.avisos[atk]}s, un golpe a los ${hit?.t ?? '-'}s${unimp ? ' imparable' : ''}`, { ini, hit, hits: dentro.hits.length, son: sonOk, minY: dentro.minY });
        if (q.out) {
          // repetir el ataque apartando a Sela de la zona en cuanto arranca
          const fuera = await J(`(()=>{const g=game.interno,e=SJ.e; SJ.limpia(); SJ.pon(e,${q.bx},${q.bz}); const id=SJ.pide(e,'${atk}',${q.px},${q.pz},${q.rnd},${atk === 'picado' || atk === 'embestida' || atk === 'aullido' || atk === 'golpe_suelo' ? 0.2 : 0}); const r=SJ.corre(e,${q.px},${q.pz},{moverA:[${q.out[0]},${q.out[1]}],desde:0.02}); return JSON.stringify({id,...r});})()`);
          ve(fuera.id === atk && fuera.hits.length === 0, `${s.nombre} ${atk}: fuera de su zona no dana`, { id: fuera.id, hits: fuera.hits.length });
          sueloMin = Math.min(sueloMin, fuera.minY);
        }
      }
      sueloMin = Math.min(sueloMin, dentro.minY);
    }
    ve(sueloMin >= -0.015, `${s.nombre}: los pies quedan sobre el suelo durante los ataques`, sueloMin);

    // Capturas reales: aviso y golpe del primer ataque
    {
      const q = plan[s.kind][s.ataques[0]];
      await ev(`(()=>{const g=game.interno,e=SJ.e; SJ.limpia(); SJ.pon(e,${q.bx},${q.bz}); SJ.player(${q.px},${q.pz}); e.cooldown=99;e.specialCooldown=99; game.sim(.3); SJ.pon(e,${q.bx},${q.bz}); SJ.player(${q.px},${q.pz}); const id=SJ.pide(e,'${s.ataques[0]}',${q.px},${q.pz},${q.rnd},0); if(id!=='${s.ataques[0]}') throw Error('ataque'); const dur=e.ataque.dur; let t=0; while(t<dur*0.55){SJ.fija(${q.px},${q.pz}); g.parryWindowTimer=0; game.sim(1/60); t+=1/60;} game.pause(); return 1})()`);
      await foto(`pelea_${s.slug}_aviso`);
      await ev(`(()=>{const g=game.interno,e=SJ.e; let t=0; const dur=e.ataque?.dur??0; while(e.ataque && t<dur+0.2){SJ.fija(${q.px},${q.pz}); g.parryWindowTimer=0; game.sim(1/60); t+=1/60;} game.pause(); return 1})()`);
      await foto(`pelea_${s.slug}_golpe`);
      
    }

    // Trucos
    if (s.kind === 'garza_blanca') {
      const tr = await J(`(()=>{const g=game.interno,e=SJ.e,m=g.currentZone.mazmorra; SJ.limpia(); const q=m.piezas.find(p=>p.tipo==='q'); const bx=q.x+(q.x<0?3:-3), bz=q.z; SJ.pon(e,bx,bz); SJ.player(q.x,q.z); e.cooldown=.2; e.specialCooldown=0; const A=Math.random; Math.random=()=>0; let id=''; try{game.sim(1/60); id=e.ataque?.id??'';} finally{Math.random=A;} if(id!=='picado') return JSON.stringify({id}); const dur=e.ataque.dur; let t=0; for(;t<dur+0.08;t+=1/60){SJ.fija(-5,0); g.parryWindowTimer=0; game.sim(1/60);} const st=e.statuses.find(s=>s.type==='stagger'); return JSON.stringify({id,pos:[+e.x.toFixed(2),+e.z.toFixed(2)],crust:[q.x,q.z],golpes:q.golpes,visible:q.g.visible,st:+st?.remaining??0,sg:e.staggerGauge,suelo:SJ.mideSuelo(e,.35),son:window.SON.includes('gblanca_clavada')});})()`);
      ve(tr.id === 'picado' && tr.st > 2.75 && tr.st <= 3.01 && tr.sg >= 99 && tr.golpes === 2 && !tr.visible && tr.suelo >= -0.015 && tr.son, 'Garza Blanca: su picado en costra fragil la deja clavada y aturdida 3 s', tr);
      // captura aturdida
      await ev(`(()=>{const g=game.interno,e=SJ.e; const px=e.x+(e.x<0?2:-2), pz=e.z; SJ.fija(px,pz); game.sim(.22); game.pause(); return 1})()`);
      await foto(`pelea_${s.slug}_aturdido`);
      
    } else if (s.kind === 'mastin_brasas') {
      const tr1 = await J(`(()=>{const g=game.interno,e=SJ.e; SJ.limpia(); SJ.pon(e,0,0); SJ.player(3.5,0); e.cooldown=0; e.specialCooldown=0; e.parryCooldown=99; const A=Math.random; Math.random=()=>0.9999; let id=''; try{game.sim(1/60); id=e.ataque?.id??'';} finally{Math.random=A;} if(id!=='aullido') return JSON.stringify({id}); let t=0; const dur=e.ataque.dur; while(t<dur+0.08){SJ.fija(3.5,0); g.parryWindowTimer=0; game.sim(1/60); t+=1/60;} const ds=g.enemies.filter(o=>o.arch.kind==='sabueso'&&!o.esSubjefe); return JSON.stringify({id,sabs:ds.map(o=>({hp:o.hp,max:o.maxHp,haste:o.statuses.some(x=>x.type==='haste')})),bossHaste:e.statuses.some(x=>x.type==='haste'),son:window.SON.includes('mastin_aullido')});})()`);
      ve(tr1.id === 'aullido' && tr1.sabs.length >= 2 && tr1.sabs.every((o) => o.hp === 48 && o.max === 48) && tr1.bossHaste && tr1.son, 'Mastín de Brasas: el aullido entero llama 2 sabuesos débiles de 48 PV y se da Prisa', tr1);
      const tr2 = await J(`(()=>{const g=game.interno,e=SJ.e; SJ.limpia(); SJ.pon(e,0,0); SJ.player(3.5,0); e.cooldown=0; e.specialCooldown=0; const A=Math.random; Math.random=()=>0.9999; let id=''; try{game.sim(1/60); id=e.ataque?.id??'';} finally{Math.random=A;} if(id!=='aullido') return JSON.stringify({id}); game.sim(.2); g.damageEnemy(e,10,'physical',undefined,false,{breaksParry:true}); game.sim(.12); const st=e.statuses.find(s=>s.type==='stagger'); return JSON.stringify({id,ataque:e.ataque?.id??null,tele:+e.telegraph.toFixed(2),st:+st?.remaining??0,sabs:g.enemies.filter(o=>o.arch.kind==='sabueso'&&!o.esSubjefe).length});})()`);
      ve(tr2.id === 'aullido' && tr2.ataque === null && tr2.tele === 0 && tr2.st > 2 && tr2.sabs === 0, 'Mastín de Brasas: un golpe fuerte le corta el aullido y lo tambalea sin llamar sabuesos', tr2);
      // captura aturdida del mastin (aullido cortado + tambaleo)
      await ev(`(()=>{const g=game.interno,e=SJ.e; SJ.limpia(); SJ.pon(e,-1,0); SJ.player(1.4,0); e.cooldown=0;e.specialCooldown=0; const A=Math.random; Math.random=()=>0.9999; try{game.sim(1/60);}finally{Math.random=A;} g.damageEnemy(e,10,'physical',undefined,false,{breaksParry:true}); SJ.fija(1.4,0); game.sim(.25); game.pause(); return 1})()`);
      await foto(`pelea_${s.slug}_aturdido`);
      
      const tr3 = await J(`(()=>{const g=game.interno,e=SJ.e; SJ.pon(e,0,0); SJ.player(3.5,0); e.statuses=[{type:'burn',remaining:4,tickTimer:1}]; g.damageEnemy(e,10,'frost','chill'); const s1=e.statuses.map(s=>s.type); g.damageEnemy(e,10,'fire','burn'); const s2=e.statuses.map(s=>s.type); return JSON.stringify({s1,s2,sin:+e.sinQuemadura.toFixed(2),st:+((e.statuses.find(s=>s.type==='chill')?.remaining)??0).toFixed(2)});})()`);
      ve(!tr3.s1.includes('burn') && !tr3.s2.includes('burn') && tr3.sin > 5.5 && tr3.sin <= 6.01, 'Mastín de Brasas: la escarcha le apaga la quemadura 6 s', tr3);
    } else if (s.kind === 'confesor_pendulo') {
      const tr = await J(`(()=>{const g=game.interno,e=SJ.e; SJ.limpia(); SJ.pon(e,0,0); SJ.player(2.2,0); e.cooldown=0;e.specialCooldown=0; const A=Math.random; Math.random=()=>0; let id=''; try{game.sim(1/60); id=e.ataque?.id??'';} finally{Math.random=A;} if(id!=='pendulo') return JSON.stringify({id}); window.SON.length=0; const dur=e.ataque.dur; let t=0,par=null; for(;t<dur+0.18;t+=1/60){ if(t>dur-0.14)g.parryWindowTimer=.2; SJ.fija(2.2,0); game.sim(1/60); if(e.statuses.some(s=>s.type==='stagger')){ par={t:+t.toFixed(3),hp:g.progress.hp,max:g.progress.maxHp,sg:e.staggerGauge,st:+e.statuses.find(s=>s.type==='stagger').remaining.toFixed(2),son:window.SON.filter(x=>x.startsWith('confesor'))}; break; } } return JSON.stringify({id,par});})()`);
      ve(tr.id === 'pendulo' && tr.par && tr.par.hp === tr.par.max && tr.par.sg >= 99 && tr.par.st > 2.7 && tr.par.son.includes('confesor_rebote'), 'Confesor del Péndulo: parar el péndulo le quiebra la postura', tr);
      await ev(`(()=>{const g=game.interno,e=SJ.e; SJ.fija(2.2,0); game.sim(.22); game.pause(); return 1})()`);
      await foto(`pelea_${s.slug}_aturdido`);
      
    }

    // Muerte una vez, sonido propio, suelta fragmento, no vuelve, memoria del atlas liberada
    const final = await J(`(async()=>{const g=game.interno,p=g.progress,e=SJ.e; SJ.limpia(); SJ.pon(e,0,0); e.hp=e.maxHp; window.SON.length=0; let kills=0; const ok=g.killEnemy; g.killEnemy=function(en){if(en===e)kills++; return ok.apply(this,arguments);}; try{ e.hp=1;g.damageEnemy(e,e.hp+99999,'physical'); g.damageEnemy(e,e.hp+99999,'physical'); } finally { g.killEnemy=ok; } const muere=window.SON.includes('${s.prefijo}_muere'); game.sim(.45); const hudOculta=!document.getElementById('boss-hud').classList.contains('visible'); const bgm=g.audio.currentBgm; const ch=g.currentZone.mazmorra.piezas.find(p=>p.tipo==='c'); g.playerGroup.position.set(ch.x,0,ch.z+1.5); g.mazSesion.ult.set('sela',[ch.x,ch.z+1.5]); g.updateProximityPrompts(); const label=g.nearestInteractLabel; g.triggerInteract(); let n=0; while(g.hud.isAcquisitionPopupOpen()&&n++<8) g.hud.dismissAcquisitionPopup(); const tex=g.spriteTexCache.get('${ATLAS}'); window.__DISP=0; if(tex) tex.addEventListener('dispose',()=>{window.__DISP++;}); g.loadZone('${s.padre}',0,0); const atlasSale=!g.spriteTexCache.has('${ATLAS}')&&window.__DISP>0; g.loadZone('${s.zona}',0,17); const e2=Boolean(g.enemies.find(e=>e.esSubjefe)); const ch2=g.currentZone.mazmorra.piezas.find(p=>p.tipo==='c').hecha; g.loadZone('${s.padre}',0,0); return JSON.stringify({muerto:Boolean(e.dead),kills,muere,hudOculta,bgm,ven:p.subjefesVencidos.${s.frag},frag:p.fragmentos.${s.frag},label,abierto:Boolean(ch.hecha),atlasSale,atlasFuera:!g.spriteTexCache.has('${ATLAS}') ,e2,ch2});})()`);
    ve(final.muerto && final.kills === 1 && final.muere && final.hudOculta && final.bgm === s.bgm && final.ven && final.frag && /Abrir el cofre/i.test(final.label) && final.abierto && final.atlasSale && !final.e2 && final.ch2 && final.atlasFuera, `${s.nombre}: muere una vez, vuelve la musica de zona, suelta el fragmento, no vuelve y libera el atlas`, final);
    await ev(`(()=>{const g=game.interno; g.loadZone('vado_ceniza',0,5.5); return 1})()`);
  }

  // Robot: mide la duracion de una buena pelea al nivel recomendado (sin huir, curandose y pegando sin parar)
  const medir = await J(`(()=>{const g=game.interno,p=g.progress; const medir=(zona,lvl,arma)=>{p.subjefesVencidos={garza:false,mastin:false,confesor:false};p.fragmentos={garza:false,mastin:false,confesor:false};g.loadZone(zona,0,17);game.nivel(lvl);p.equippedWeapon=arma;p.hp=p.maxHp;p.atb=3;g.hitComboCount=0;g.hitComboTimer=0;g.cadena='';const e=g.enemies.find(e=>e.esSubjefe);g.playerGroup.position.set(e.x+2.5,0,e.z);g.velSela.set(0,0);g.mazSesion.ult.set('sela',[e.x+2.5,e.z]);let t=0,att=0,cd=0;const dt=1/60;while(!e.dead&&t<400){p.hp=p.maxHp;p.invulnTimer=0;const dx=e.x-g.playerGroup.position.x,dz=e.z-g.playerGroup.position.z,d=Math.hypot(dx,dz)||1;if(d>1.45){const k=Math.min(d-1.45,2.8*dt);g.playerGroup.position.x+=dx/d*k;g.playerGroup.position.z+=dz/d*k;g.mazSesion.ult.set('sela',[g.playerGroup.position.x,g.playerGroup.position.z]);}if(cd<=0){if(att%5===4)g.performChargedAttack();else g.performMeleeCombo();att++;cd=.26;}cd-=dt;game.sim(dt);t+=dt;}return {seg:+t.toFixed(1),att};}; const res={}; for(const [z,l] of [['balsa_hundida',14],['camara_horno',20],['abside_coro',25]]) res[z]=[medir(z,l,'weapon.cracked_sword')]; return JSON.stringify(res);})()`);
  for (const [zona, runs] of Object.entries(medir)) for (const [i, r] of runs.entries()) {
    const arma = i ? 'vado' : 'mellada';
    ve(r.seg >= 30 && r.seg <= 50, `robot ${zona} (${arma}): dura ${r.seg} s (~${(r.seg * 3 / 60).toFixed(1)} min de una persona)`, r);
  }

  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO SUBJEFES: ${bien} bien, ${mal} fallos`);
} catch (e) { roto = e.stack; console.log('ERROR', e.message); } finally {
  if (roto) console.log(roto.split('\n').slice(0, 4).join('\n'));
  ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(roto || mal || logs.length ? 1 : 0);
}