// Caidas de Sela (normal -> caida, golpe pesado de custodio -> caidaAtras) y desplome de los custodios antes de la ceniza.
// Uso: node tools/pruebas/fija.mjs && PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/caidas.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 8700 + process.pid % 200, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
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
  await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}` });
  for (let i = 0; i < 80; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 40 && await ev('game.state.screen') == 'title'; i++) await w(200);
  await w(600);
  // intro + dejamos el juego en playing para las pruebas
  await ev(`(()=>{const g=game.interno; while(g.screen==='dialogue'){ g.hud.handleDialogueAccept(); game.sim(.1); } if(g.screen!=='playing'){ g.screen='playing'; g.hud.showTitle(false); } })()`);
  await ev(`(()=>{
    const g=game.interno;
    window.__caidasPrep = () => {
      if (g.screen === 'gameover' && g.hud.endingActionCb) g.hud.confirmEndingAction();
      g.hud.showGameOver(false, () => {});
      g.progress.inventory.resurrection_ember = 0;
      g.progress.hp = g.progress.maxHp;
      g.invulnTimer = 0;
      g.hitstopTimer = 0;
      g.screen = 'playing';
      g.loadZone('vado_ceniza', 0, 5.5);
      g.screen = 'playing';
      g.progress.hp = g.progress.maxHp;
      g.invulnTimer = 0;
    };
    window.__idleFrames = (f) => (f >= 0 && f < 8) || (f >= 157 && f < 165) || (f >= 189 && f < 197);
    return true;
  })()`);

  // 1) Muerte por golpe normal -> caida; la derrota espera; no se mueve/ataca/recibe daño; reiniciar la deja de pie
  {
    const r = await ev(`(()=>{
      const g=game.interno; __caidasPrep();
      g.progress.inventory.resurrection_ember = 0; g.progress.hp = 1; g.invulnTimer = 0;
      const p0={x:g.playerGroup.position.x,z:g.playerGroup.position.z};
      g.damagePlayer(50, undefined, p0.x, p0.z, undefined, false);
      const inmediato={screen:g.screen,busy:g.rig.busy,caida:+g.caidaMuerte.toFixed(2),modal:g.hud.endingModal.classList.contains('visible')};
      g.progress.inventory.resurrection_ember=1; g.damagePlayer(999); const emberTras=g.progress.inventory.resurrection_ember; g.progress.inventory.resurrection_ember=0;
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyD',bubbles:true})); window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ',bubbles:true}));
      game.sim(.5);
      const medio={screen:g.screen,busy:g.rig.busy,modal:g.hud.endingModal.classList.contains('visible'),dx:+(g.playerGroup.position.x-p0.x).toFixed(2),dz:+(g.playerGroup.position.z-p0.z).toFixed(2)};
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyD',bubbles:true})); window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyJ',bubbles:true}));
      game.sim(.7);
      const fin={screen:g.screen,modal:g.hud.endingModal.classList.contains('visible')};
      const cb=g.hud.endingActionCb; g.hud.confirmEndingAction();
      const tras={screen:g.screen,hp:g.progress.hp,maxHp:g.progress.maxHp,zone:g.currentZone.id,busy:g.rig.busy,frame:g.rig.frame,idle:window.__idleFrames(g.rig.frame)};
      return JSON.stringify({inmediato,emberTras,medio,fin,tras});
    })()`);
    const o = JSON.parse(r);
    ok('Sela muere por golpe normal -> caida y derrota diferida', o.inmediato.screen === 'gameover' && o.inmediato.busy === 'caida' && o.inmediato.caida > 0 && o.inmediato.caida <= 1.1 && !o.inmediato.modal && o.emberTras === 1 && o.medio.busy === 'caida' && !o.medio.modal && o.medio.dx === 0 && o.medio.dz === 0 && o.fin.screen === 'gameover' && o.fin.modal, r);
    ok('Reiniciar deja a Sela de pie en Vado Ceniza', o.tras.screen === 'playing' && o.tras.hp === o.tras.maxHp && o.tras.zone === 'vado_ceniza' && o.tras.busy === null && o.tras.idle, r);
  }

  // 2) Golpe normal de custodio -> caida; golpe pesado de custodio -> caidaAtras
  {
    const r = await ev(`(()=>{
      const g=game.interno;
      const probar=(pesado)=>{
        __caidasPrep();
        g.progress.bossesDefeated.centinela=false; g.progress.pendingBossDrops=[];
        g.spawnEnemy('t_centinela','centinela', g.playerGroup.position.x+2, g.playerGroup.position.z);
        const b=g.enemies[g.enemies.length-1];
        b.phase=3; b.invulnerable=false; b.phaseTransitionState='none';
        for(let i=0;i<12;i++) game.sim(1/60);
        g.progress.inventory.resurrection_ember=0; g.progress.hp=1; g.invulnTimer=0;
        const mult=1.28;
        const raw=pesado ? b.scaledAtk*1.4*mult : b.scaledAtk*mult;
        g.damagePlayer(raw, undefined, b.x, b.z, b, pesado);
        const r0={busy:g.rig.busy,caida:+g.caidaMuerte.toFixed(2),modal:g.hud.endingModal.classList.contains('visible')};
        const cb=g.hud.endingActionCb; g.hud.confirmEndingAction();
        return r0;
      };
      const normalC=probar(false), pesadoC=probar(true);
      return JSON.stringify({normalC,pesadoC});
    })()`);
    const o = JSON.parse(r);
    ok('Golpe normal de custodio -> caida', o.normalC.busy === 'caida' && !o.normalC.modal && o.normalC.caida <= 1.1, r);
    ok('Golpe pesado de custodio -> caidaAtras y derrota diferida', o.pesadoC.busy === 'caidaAtras' && o.pesadoC.caida > 0 && o.pesadoC.caida <= 1.1 && !o.pesadoC.modal, r);
  }

  // 2b) Con reduccion de movimiento emulada, igual
  {
    await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const r = await ev(`(()=>{
      const g=game.interno; __caidasPrep();
      g.progress.inventory.resurrection_ember=0; g.progress.hp=1; g.invulnTimer=0;
      g.damagePlayer(50);
      const r0={busy:g.rig.busy,modal:g.hud.endingModal.classList.contains('visible')};
      game.sim(.5); const medio={busy:g.rig.busy,modal:g.hud.endingModal.classList.contains('visible')};
      game.sim(.7); const fin={modal:g.hud.endingModal.classList.contains('visible')};
      g.hud.confirmEndingAction();
      return JSON.stringify({r0,medio,fin});
    })()`);
    await c('Emulation.setEmulatedMedia', { features: [] });
    const o = JSON.parse(r);
    ok('Con prefers-reduced-motion la caida y la espera son iguales', o.r0.busy === 'caida' && !o.r0.modal && o.medio.busy === 'caida' && !o.medio.modal && o.fin.modal, r);
  }

  // 3) Cada custodio pasa por el desplome antes de la ceniza y suelta el mismo botin
  {
    const r = await ev(`(()=>{
      const g=game.interno;
      const ESP={centinela:{itemIds:[],weaponId:'weapon.sun_edge',armorId:'armor.sentinel_cuirass'},maren:{itemIds:['crystal_shard_main'],weaponId:'weapon.night_verdict',armorId:'armor.frost_mantle'},rey_ciego:{itemIds:['blind_king_crown'],weaponId:undefined,armorId:'armor.eternal_regalia'}};
      const res={};
      for(const kind of ['centinela','maren','rey_ciego']){
        __caidasPrep();
        g.progress.bossesDefeated[kind]=false; g.progress.pendingBossDrops=[];
        g.spawnEnemy('t_'+kind, kind, g.playerGroup.position.x+2, g.playerGroup.position.z);
        const e=g.enemies[g.enemies.length-1];
        e.phase=3; e.invulnerable=false; e.phaseTransitionState='none'; e.hp=1; e.statuses=[];
        for(let i=0;i<24;i++) game.sim(1/60);
        e.hp = 1; g.damageEnemy(e, 99999, 'crystal');
        const drop=g.progress.pendingBossDrops.find(d=>d.custodian===kind);
        const esp=ESP[kind];
        const botin=drop ? {itemIds:JSON.stringify(drop.itemIds),weaponId:drop.weaponId??'__',armorId:drop.armorId??'__',live:g.liveBossDrops.some(x=>x.drop.id===drop.id),derrotado:!!g.progress.bossesDefeated[kind]} : null;
        const esperado={itemIds:JSON.stringify(esp.itemIds),weaponId:esp.weaponId??'__',armorId:esp.armorId??'__'};
        let tDer=null,tCen=null,perfil=false,rodilla=false,cenizaAntes='';
        for(let i=0;i<700&&e.agonia!==undefined&&e.agonia<2.6;i++){
          game.sim(1/60);
          const v=e.rig?.vistaActual;
          if(v==='perfil'&&e.agonia>0&&e.agonia<0.8) perfil=true;
          if(v==='rodilla'){ if(tDer===null) tDer=+e.agonia.toFixed(2); rodilla=true; }
          if(e.rig && e.rig.ceniza>0 && tCen===null){ tCen=+e.agonia.toFixed(2); cenizaAntes=v; }
        }
        const sigue=g.progress.pendingBossDrops.some(d=>d.custodian===kind)&&g.liveBossDrops.some(x=>x.drop.custodian===kind);
        res[kind]={botin,esperado,perfil,rodilla,tDer,tCen,cenizaAntes,sigue};
      }
      return JSON.stringify(res);
    })()`);
    const o = JSON.parse(r);
    for (const kind of ['centinela', 'maren', 'rey_ciego']) {
      const x = o[kind] || {};
      const b = x.botin || {};
      const botinOk = b.itemIds === x.esperado.itemIds && b.weaponId === x.esperado.weaponId && b.armorId === x.esperado.armorId && b.live && b.derrotado;
      const desplomeOk = x.perfil && x.rodilla && x.tDer !== null && x.tDer > 0.35 && x.tDer < 0.8 && x.tCen !== null && x.tCen >= 1.7 && x.tCen > x.tDer && x.sigue;
      ok(`${kind}: desplome antes de ceniza y botin igual`, botinOk && desplomeOk, JSON.stringify(x));
    }
  }
  // 4) El arma y lo que cuelga de ella se apoyan rigidos: largo/ancho constante, nada baja de -0.01 y la mano la toca
  {
    const r = await ev(`(()=>{
      const g=game.interno, casos=[];
      const poli=(pos,q)=>{const v=[];for(let j=q.v0;j<q.v0+q.n;j++)v.push([pos[j*3],pos[j*3+1]]);return v;};
      const distPol=(A,B)=>{
        const dentro=(p,P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const xi=P[i][0],yi=P[i][1],xj=P[j][0],yj=P[j][1];if(((yi>p[1])!==(yj>p[1]))&&(p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi))c=!c;}return c;};
        const cruza=(a,b,c,d)=>{const r=[b[0]-a[0],b[1]-a[1]],s=[d[0]-c[0],d[1]-c[1]],den=r[0]*s[1]-r[1]*s[0];if(Math.abs(den)>1e-12){const t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/den,u=((c[0]-a[0])*r[1]-(c[1]-a[1])*r[0])/den;if(t>=0&&t<=1&&u>=0&&u<=1)return true;}return false;};
        if(A.some(p=>dentro(p,B))||B.some(p=>dentro(p,A)))return 0;
        for(let i=0;i<A.length;i++)for(let j=0;j<B.length;j++)if(cruza(A[i],A[(i+1)%A.length],B[j],B[(j+1)%B.length]))return 0;
        let md=9;for(const p of A)for(const q of B)md=Math.min(md,Math.hypot(p[0]-q[0],p[1]-q[1]));return md;
      };
      const prueba=(kind,fase,furia)=>{
        __caidasPrep();
        g.progress.bossesDefeated[kind]=false; g.progress.pendingBossDrops=[];
        g.spawnEnemy('t_'+kind,kind,g.playerGroup.position.x+2,g.playerGroup.position.z);
        const e=g.enemies[g.enemies.length-1], rig=e.rig; rig.furia=!!furia;
        const o=(est,dx,m=0)=>({metros:m,dirX:dx,dirZ:0,talla:3.0,fase,estado:est});
        for(let q=0;q<60;q++) rig.update(1/60,o('reposo',-3,2/60));
        for(let q=0;q<18;q++) rig.update(1/60,o('reposo',-3,2/60));
        rig.herir(1,0.9); rig.caer();
        let maxVar=0,minAll=9,minArma=9,minMano=9; const ref={};
        for(let f=0;f<180;f++){
          rig.update(1/60,o('arrodillado',-3,0));
          const m=rig.m,H=m.nombres,pos=m.pos.array;
          for(let j=0;j<pos.length/3;j++) minAll=Math.min(minAll,pos[j*3+1]);
          const armas=m.piezas.filter(q=>q.arma), wps=armas.filter(q=>H[q.hueso]==='arma');
          for(const q of wps){
            const V=poli(pos,q); let d=0;
            for(let i=0;i<V.length;i++)for(let j=i+1;j<V.length;j++)d=Math.max(d,Math.hypot(V[i][0]-V[j][0],V[i][1]-V[j][1]));
            if(ref[q.v0]===undefined)ref[q.v0]=d; else maxVar=Math.max(maxVar,Math.abs(d-ref[q.v0])/ref[q.v0]);
            for(const p of V)minArma=Math.min(minArma,p[1]);
          }
          const manos=m.piezas.filter(q=>/^(mano|puno)/.test(H[q.hueso]));
          for(const hq of manos)for(const aq of wps)minMano=Math.min(minMano,distPol(poli(pos,hq),poli(pos,aq)));
        }
        return {kind,fase,furia:!!furia,maxVar:maxVar*100,minAll,minArma,minMano};
      };
      for(const f of [1,2,3])casos.push(prueba('centinela',f,false));
      for(const f of [1,2,3])casos.push(prueba('maren',f,false));
      casos.push(prueba('maren',3,true));
      for(const f of [1,2,3])casos.push(prueba('rey_ciego',f,false));
      return JSON.stringify(casos);
    })()`);
    const o = JSON.parse(r);
    for (const x of o) {
      const bien = x.maxVar < 1 && x.minAll >= -0.010001 && x.minArma >= -0.010001 && x.minMano <= 0.001;
      ok(`${x.kind} ${x.furia ? 'f4 (furia)' : 'f' + x.fase}: arma rigida, sin atravesar el suelo y mano tocandola`, bien,
        JSON.stringify({ maxVarPct: +x.maxVar.toFixed(4), minAll: +x.minAll.toFixed(4), minArma: +x.minArma.toFixed(4), minMano: +x.minMano.toFixed(4) }));
    }
  }
  // 4) Segunda debilidad de los custodios: Escarcha x1,5 al Centinela y Fuego x1,5 al Rey Ciego; otro elemento sigue igual
  {
    const r = await ev(`(()=>{
      const g=game.interno, p=g.progress, A=Math.random;
      __caidasPrep();
      g.screen='playing'; g.loadZone('vado_ceniza',0,5.5);
      for(const e of g.enemies){ e.dead=true; try{g.scene.remove(e.group)}catch{} } g.enemies=[];
      const medir=(kind,el)=>{
        g.spawnEnemy('weak_'+kind+'_'+el, kind, 2, 6);
        const e=g.enemies[g.enemies.length-1];
        e.maxHp=e.hp=999999; e.nivel=28; e.phase=1; e.invulnerable=false; e.phaseTransitionState='none';
        e.statuses=[]; e.staggerGauge=0; e.parryStanceTimer=0; e.flashTimer=0;
        g.progress.level=1; g.hitComboCount=0; g.hitComboTimer=0;
        Math.random=()=>0.99;
        const h0=e.hp; g.damageEnemy(e, 20, el, undefined, true);
        const dmg=h0-e.hp;
        e.dead=true; try{g.scene.remove(e.group)}catch{};
        return dmg;
      };
      try {
        const baseC=medir('centinela','physical'), baseR=medir('rey_ciego','physical');
        const r={
          centFisico:baseC, centEscarcha:medir('centinela','frost'), centSombra:medir('centinela','night'),
          reyFisico:baseR, reyFuego:medir('rey_ciego','fire'), reyEscarcha:medir('rey_ciego','frost')
        };
        g.enemies=g.enemies.filter(e=>!e.id.startsWith('weak_'));
        return JSON.stringify(r);
      } finally { Math.random=A; }
    })()`);
    const o = JSON.parse(r);
    ok('Escarcha contra el Centinela hace x1,5 y Sombra no cambia', o.centEscarcha === Math.round(o.centFisico * 1.5) && o.centSombra === o.centFisico, JSON.stringify(o));
    ok('Fuego contra el Rey Ciego hace x1,5 y Escarcha no cambia', o.reyFuego === Math.round(o.reyFisico * 1.5) && o.reyEscarcha === o.reyFisico, JSON.stringify(o));
  }
  console.log(`RESUMEN caidas: ${fallos} fallos · errores consola:`, JSON.stringify([...new Set(logs)].slice(0, 6)));
  process.exitCode = fallos || logs.length ? 1 : 0;
} catch (e) { console.log('ERROR', e.message); process.exitCode = 1; }
finally { ch.kill(); srv.kill(); await w(300); try { limpiarPerfil(); } catch {} }
