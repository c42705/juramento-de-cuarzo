// Prueba del nivel general de Sela: experiencia, crecimiento, guardado y migracion.
// Uso: PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/progreso.mjs
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 8900 + process.pid % 200, PD = PW + 250, perfil = `${O}/perfil${process.pid}`; fs.mkdirSync(perfil, { recursive: true });
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });

let id = 0, fallos = 0; const pend = {}, logs = [];
try {
  let t; for (let i = 0; i < 60 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result.exceptionDetails ? 'EXC: ' + r.result.exceptionDetails.exception?.description?.slice(0, 200) : r.result.result?.value; };
  const pagina = process.env.PAGINA ?? '.pruebas/fija.html';
  const nav = async (btn = '#btn-start') => {
    await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${pagina}` });
    for (let i = 0; i < 100; i++) { await w(100); if (await ev(`!!window.game&&!!document.querySelector('${btn}')?.offsetParent`)) break; }
    if (btn) { await ev(`document.querySelector('${btn}').click()`); for (let i = 0; i < 50 && await ev('game.state.screen') == 'title'; i++) await w(100); await w(900); }
  };
  const ok = (titulo, bien, detalle) => { if (!bien) fallos++; console.log(`[${bien ? ' bien ' : ' FALLO'}] ${titulo} -> ${detalle}`); };
  const J = async (e) => { const r = await ev(e); try { return JSON.parse(r); } catch { return r; } };

  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await nav('#btn-start');

  // 1. Partida nueva: nivel 1, experiencia 0, vida base 120
  {
    const r = await J(`(()=>{const g=game.interno,p=g.progress;return JSON.stringify({level:p.level,xp:p.xp,nivel:game.state.nivel,xpState:game.state.xp,maxHp:p.maxHp,hp:p.hp,screen:g.screen})})()`);
    ok('partida nueva nivel 1', r.level === 1 && r.xp === 0 && r.nivel === 1 && r.xpState === 0 && r.maxHp === 120 && r.hp === 120, JSON.stringify(r));
  }

  // 2. Matar un enemigo suma la EXP de su escalon una sola vez (T1/T2/T3)
  {
    const r = await J(`(()=>{const g=game.interno,p=g.progress;
      g.loadZone('vado_ceniza',0,5.5); for(const e of g.enemies) e.dead=true; g.enemies=[];
      const mata=(kind)=>{game.nivel(1);p.equippedArmor='armor.marked_rags';p.equippedAccessory='acc.none';p.equippedWeapon='weapon.cracked_sword';game.nivel(1);
        g.spawnEnemy('xp_'+kind,kind,g.playerGroup.position.x-2,g.playerGroup.position.z);const e=g.enemies.at(-1);e.cooldown=99;e.specialCooldown=99;
        g.damageEnemy(e,9999,'physical');const tras={level:p.level,xp:p.xp,dead:e.dead};g.damageEnemy(e,9999,'physical');g.killEnemy(e);g.damageEnemy(e,9999,'physical');
        const dbl={level:p.level,xp:p.xp};g.scene.remove(e.group);g.enemies.pop();return {tras,dbl};};
      return JSON.stringify({t1:mata('errante'),t2:mata('acolito'),t3:mata('errante_ceniza')});
    })()`);
    const justo = (x, xp) => x.tras.xp === xp && x.tras.level === 1 && x.tras.dead && x.dbl.xp === xp && x.dbl.level === 1;
    ok('matar T1 suma 20 una vez', justo(r.t1, 20), JSON.stringify(r.t1));
    ok('matar T2 suma 40 una vez', justo(r.t2, 40), JSON.stringify(r.t2));
    ok('matar T3 suma 75 una vez', justo(r.t3, 75), JSON.stringify(r.t3));
  }

  // 3. Subir varios niveles de golpe: xp sobrante, vida maxima y actual, aviso y sonido de recompensa
  {
    const r = await J(`(()=>{const g=game.interno,p=g.progress;
      g.loadZone('vado_ceniza',0,5.5); for(const e of g.enemies) e.dead=true; g.enemies=[];
      p.equippedArmor='armor.marked_rags';p.equippedAccessory='acc.none';p.equippedWeapon='weapon.cracked_sword';
      game.nivel(1);p.hp=p.maxHp;
      const antes={level:p.level,xp:p.xp,maxHp:p.maxHp,hp:p.hp};
      const orig=g.audio.sfx;const sfx=[];g.audio.sfx=function(k,...a){sfx.push(k);return orig.call(this,k,...a)};
      const suena=g.audio.suena;g.audio.suena=function(k,...a){sfx.push(k);return suena.call(this,k,...a)};
      const subidos=g.ganaExperiencia(80+125+170+10);
      g.audio.sfx=orig;g.audio.suena=suena;
      return JSON.stringify({antes,subidos,level:p.level,xp:p.xp,maxHp:p.maxHp,hp:p.hp,toast:g.hud.toastEl.textContent,toastVisible:g.hud.toastEl.classList.contains('visible'),sfx});
    })()`);
    ok('subida multiple de 3 niveles', r.subidos === 3 && r.level === 4 && r.xp === 10, JSON.stringify({ subidos: r.subidos, level: r.level, xp: r.xp }));
    ok('subir nivel sube vida maxima y actual igual', r.maxHp === 141 && r.hp === 141 && r.hp - r.antes.hp === r.maxHp - r.antes.maxHp, JSON.stringify({ antes: r.antes, maxHp: r.maxHp, hp: r.hp }));
    ok('aviso exacto Nivel N · hechizo y su sonido', r.toast === 'Nivel 4 · Chispa' && r.toastVisible && r.sfx.some((k) => ['heal', 'curacion', 'nivel'].includes(k)), JSON.stringify({ toast: r.toast, sfx: r.sfx }));
  }

  // 4. Vida maxima, ATK, MAG y DEF exactos a nivel 1, 11 y 26 con y sin armadura
  {
    const r = await J(`(()=>{const g=game.interno,p=g.progress;
      p.equippedWeapon='weapon.cracked_sword';p.equippedAccessory='acc.none';
      const mide=(arm,lv)=>{p.equippedArmor=arm;game.nivel(lv);const s=g.getStats();return {maxHp:p.maxHp,atk:s.atk,mag:s.mag,def:s.def,stateMaxHp:game.state.maxHp};};
      const sin={};for(const lv of [1,11,26])sin[lv]=mide(null,lv);
      const con={};for(const lv of [1,11,26])con[lv]=mide('armor.sentinel_cuirass',lv);
      return JSON.stringify({sin,con});
    })()`);
    const espSin = { 1: { maxHp: 120, atk: 20, mag: 6, def: 0 }, 11: { maxHp: 190, atk: 30, mag: 16, def: 5 }, 26: { maxHp: 295, atk: 45, mag: 31, def: 12 } };
    const espCon = { 1: { maxHp: 140, atk: 20, mag: 8, def: 8 }, 11: { maxHp: 210, atk: 30, mag: 18, def: 13 }, 26: { maxHp: 315, atk: 45, mag: 33, def: 20 } };
    for (const lv of [1, 11, 26]) {
      const a = r.sin[lv], b = r.con[lv], e1 = espSin[lv], e2 = espCon[lv];
      ok(`stats sin armadura nivel ${lv}`, a.maxHp === e1.maxHp && a.atk === e1.atk && a.mag === e1.mag && a.def === e1.def && a.stateMaxHp === e1.maxHp, JSON.stringify(a));
      ok(`stats con armadura nivel ${lv}`, b.maxHp === e2.maxHp && b.atk === e2.atk && b.mag === e2.mag && b.def === e2.def && b.stateMaxHp === e2.maxHp, JSON.stringify(b));
    }
  }

  // 5. Cambiar de armadura recalcula desde cero y no duplica bonus
  {
    const r = await J(`(()=>{const g=game.interno,p=g.progress;
      p.equippedWeapon='weapon.cracked_sword';p.equippedAccessory='acc.none';p.equippedArmor='armor.marked_rags';game.nivel(11);p.hp=50;
      const m0=p.maxHp,d0=g.getStats().def;
      g.equipGear('armor.sentinel_cuirass');const s1={maxHp:p.maxHp,def:g.getStats().def,hp:p.hp};
      g.equipGear('armor.marked_rags');const m1={maxHp:p.maxHp,def:g.getStats().def,hp:p.hp};
      g.equipGear('armor.sentinel_cuirass');const s2={maxHp:p.maxHp,def:g.getStats().def,hp:p.hp};
      g.equipGear('armor.marked_rags');const m2={maxHp:p.maxHp,def:g.getStats().def,hp:p.hp};
      g.closeMenu(false);
      return JSON.stringify({m0,d0,s1,m1,s2,m2});
    })()`);
    ok('cambiar armadura no duplica ni cura', r.m0 === 190 && r.d0 === 6 && r.s1.maxHp === 210 && r.s1.def === 13 && r.m1.maxHp === 190 && r.m1.def === 6 && r.s2.maxHp === 210 && r.s2.def === 13 && r.m2.maxHp === 190 && r.m2.def === 6 && r.s1.hp === 50 && r.m1.hp === 50 && r.s2.hp === 50 && r.m2.hp === 50, JSON.stringify(r));
  }

  // 6. Guardar y recargar conserva nivel, xp y estadisticas; pestana Atributos lo enseña
  {
    const antes = await J(`(()=>{const g=game.interno,p=g.progress;
      p.equippedWeapon='weapon.cracked_sword';p.equippedAccessory='acc.none';p.equippedArmor='armor.marked_rags';
      game.nivel(1);p.hp=p.maxHp;
      const subidos=g.ganaExperiencia(80+125+17);
      return JSON.stringify({subidos,level:p.level,xp:p.xp,maxHp:p.maxHp,atk:g.getStats().atk,mag:g.getStats().mag,def:g.getStats().def});
    })()`);
    await w(150);
    await nav('#btn-continue');
    const despues = await J(`(()=>{const g=game.interno,p=g.progress;
      game.openMenuTab('attributes');
      const insp=document.querySelector('#menu-inspector');
      const sub=document.querySelector('#menu-subbar');
      const bar=sub.querySelector('.hilo');
      const salida={level:p.level,xp:p.xp,maxHp:p.maxHp,atk:g.getStats().atk,mag:g.getStats().mag,def:g.getStats().def,nivelState:game.state.nivel,xpState:game.state.xp,
        texto:sub.innerText, barra:bar?{now:String(p.xp),max:String(80+(p.level-1)*45),ancho:bar.firstElementChild?.style.width}:null};
      g.closeMenu(false);
      return JSON.stringify(salida);
    })()`);
    ok('guardar y recargar conserva', antes.level === 3 && antes.xp === 17 && despues.level === 3 && despues.xp === 17 && despues.nivelState === 3 && despues.xpState === 17 && despues.maxHp === antes.maxHp && despues.atk === antes.atk && despues.mag === antes.mag && despues.def === antes.def, JSON.stringify({ antes, despues: { ...despues, texto: undefined } }));
    ok('Atributos muestra Nivel N y barra de experiencia', /Nivel 3/.test(despues.texto) && despues.barra && despues.barra.now === '17' && despues.barra.max === '170' && parseFloat(despues.barra.ancho) === 10, JSON.stringify({ texto: despues.texto?.match(/Nivel \d+/)?.[0], barra: despues.barra }));
  }

  // 7. Partida vieja sin level con Centinela vencido = nivel 11; se conserva lo guardado
  {
    const guarda = { bossesDefeated: { centinela: true, maren: false, rey_ciego: false }, coins: 42, score: 777 };
    await ev(`(()=>{if(window.game?.interno) window.game.interno.screen='title';localStorage.setItem('juramento_cuarzo_save_v1',${JSON.stringify(JSON.stringify(guarda))});return true})()`);
    await nav('#btn-continue');
    const r = await J(`(()=>{const p=game.interno.progress;return JSON.stringify({level:p.level,xp:p.xp,maxHp:p.maxHp,hp:p.hp,coins:p.coins,score:p.score,centinela:p.bossesDefeated.centinela,nivelState:game.state.nivel})})()`);
    ok('partida vieja sin level con Centinela = 11', r.level === 11 && r.xp === 0 && r.maxHp === 190 && r.hp === 190 && r.coins === 42 && r.score === 777 && r.centinela && r.nivelState === 11, JSON.stringify(r));
  }

  // 8. Valores rotos saneados al leer
  const leeRoto = async (obj) => {
    await ev(`(()=>{if(window.game?.interno) window.game.interno.screen='title';localStorage.setItem('juramento_cuarzo_save_v1',${JSON.stringify(JSON.stringify(obj))});return true})()`);
    await nav('#btn-continue');
    return J(`(()=>{const p=game.interno.progress;return JSON.stringify({level:p.level,xp:p.xp,maxHp:p.maxHp})})()`);
  };
  {
    const bajo = await leeRoto({ level: -4, xp: -99 });
    ok('nivel/xp negativos se sanean a 1/0', bajo.level === 1 && bajo.xp === 0 && bajo.maxHp === 120, JSON.stringify(bajo));
    const texto = await leeRoto({ level: 'roto', xp: 'roto' });
    ok('nivel/xp no numericos se sanean a 1/0', texto.level === 1 && texto.xp === 0 && texto.maxHp === 120, JSON.stringify(texto));
    const alto = await leeRoto({ level: 999, xp: 99999 });
    ok('nivel alto se sanea a 30 y xp 0 en el tope', alto.level === 30 && alto.xp === 0 && alto.maxHp === 323, JSON.stringify(alto));
    const medio = await leeRoto({ level: 5, xp: 99999 });
    ok('xp excesiva se sanea al tope del nivel', medio.level === 5 && medio.xp === 260 && medio.maxHp === 148, JSON.stringify(medio));
  }

  console.log(`RESUMEN progreso: ${fallos} fallos · errores consola:`, JSON.stringify([...new Set(logs)].slice(0, 6)));
} finally { ch.kill(); srv.kill(); await w(400); fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); process.exit(fallos || logs.length ? 1 : 0); }
