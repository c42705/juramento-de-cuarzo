// Caidas de Sela (normal -> caida, golpe pesado de custodio -> caidaAtras) y desplome de los custodios antes de la ceniza.
// Uso: node tools/pruebas/fija.mjs && PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/caidas.mjs
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 8700 + process.pid % 200, PD = PW + 300, perfil = `${O}/perfil${process.pid}`; fs.mkdirSync(perfil, { recursive: true });
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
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
      const ESP={centinela:{itemIds:['quartz_key'],weaponId:'weapon.sun_edge',armorId:'armor.sentinel_cuirass'},maren:{itemIds:['crystal_shard_main'],weaponId:'weapon.night_verdict',armorId:'armor.frost_mantle'},rey_ciego:{itemIds:['blind_king_crown'],weaponId:undefined,armorId:'armor.eternal_regalia'}};
      const res={};
      for(const kind of ['centinela','maren','rey_ciego']){
        __caidasPrep();
        g.progress.bossesDefeated[kind]=false; g.progress.pendingBossDrops=[];
        g.spawnEnemy('t_'+kind, kind, g.playerGroup.position.x+2, g.playerGroup.position.z);
        const e=g.enemies[g.enemies.length-1];
        e.phase=3; e.invulnerable=false; e.phaseTransitionState='none'; e.hp=1; e.statuses=[];
        for(let i=0;i<24;i++) game.sim(1/60);
        g.damageEnemy(e, 99999, 'crystal');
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
  console.log(`RESUMEN caidas: ${fallos} fallos · errores consola:`, JSON.stringify([...new Set(logs)].slice(0, 6)));
  process.exitCode = fallos || logs.length ? 1 : 0;
} catch (e) { console.log('ERROR', e.message); process.exitCode = 1; }
finally { ch.kill(); srv.kill(); await w(300); try { fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
