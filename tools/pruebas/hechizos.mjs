// Prueba de hechizos por arma y nivel dentro del juego:
//   node --experimental-websocket tools/pruebas/hechizos.mjs
// Usa un Chrome propio y deja capturas en .pruebas/dia/oc/.
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', D = O + '/dia/oc', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(D, { recursive: true });
const PW = 9100 + (process.pid % 200), PD = PW + 300, perfil = `${O}/perfil${process.pid}`; fs.mkdirSync(perfil, { recursive: true });
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1600,960', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });

// Tabla de docs/habilidades_por_arma.md (la cura es comun a todas)
const TABLA = {
  'weapon.cracked_sword': [['guard_break', 0], ['ember', 6], ['whirl', 22]],
  'weapon.vado_blade': [['whirl', 0], ['storm_lash', 17], ['guard_break', 30]],
  'weapon.salt_saber': [['storm_lash', 0], ['whirl', 22], ['shock_burst', 38]],
  'weapon.ash_greatsword': [['guard_break', 0], ['inferno_wave', 28], ['whirl', 38]],
  'weapon.quartz_estoc': [['shock_burst', 0], ['frost_ring', 33], ['crystal_judgment', 46]],
  'weapon.quartz_dagger': [['storm_lash', 0], ['shock_burst', 33], ['crystal_judgment', 51]],
  'weapon.sun_edge': [['ember', 0], ['inferno_wave', 36], ['guard_break', 51]],
  'weapon.frost_fang': [['frost_ring', 0], ['ice_wall', 51], ['shock_burst', 62]],
  'weapon.night_verdict': [['night_veil', 0], ['abyssal_eclipse', 73], ['crystal_judgment', 78]],
};
const ARMAS = Object.keys(TABLA), todo = ['ember', 'frost_ring', 'mend', 'storm_lash', 'night_veil', 'inferno_wave', 'ice_wall', 'shock_burst', 'crystal_judgment', 'abyssal_eclipse', 'guard_break', 'whirl'];

let id = 0, fallos = 0; const pend = {}, logs = [];
try {
  let t; for (let i = 0; i < 80 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && d.params.type == 'error') logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 100) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 250)); return r.result.result?.value; };
  const J = async (e) => { const r = await ev(e); try { return JSON.parse(r); } catch { return r; } };
  const ok = (titulo, bien, detalle = '') => { if (!bien) fallos++; console.log(`[${bien ? ' bien ' : ' FALLO'}] ${titulo}${detalle !== '' ? ' -> ' + (typeof detalle === 'string' ? detalle : JSON.stringify(detalle)) : ''}`); };
  const pagina = process.env.PAGINA ?? '.pruebas/fija.html';
  const nav = async (btn = '#btn-start') => {
    await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${pagina}` });
    for (let i = 0; i < 100; i++) { await w(100); if (await ev(`!!window.game&&!!document.querySelector('${btn}')?.offsetParent`)) break; }
    if (btn) { await ev(`document.querySelector('${btn}').click()`); for (let i = 0; i < 60 && await ev('game.state.screen') == 'title'; i++) await w(100); await w(500); }
    await ev(`(()=>{const g=game.interno;if(g.screen!=='playing'){try{g.closeDialogue?.(true)}catch{};g.screen='playing'}g.paused=false;g.progress.hp=g.progress.maxHp;g.loadZone('vado_ceniza',0,5.5);for(const e of g.enemies){e.cooldown=99;e.specialCooldown=99}return true})()`);
  };
  const tecla = async (code, key, vk) => { await c('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: vk }); await w(25); await c('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk }); await w(25); };
  const foto = async (n) => { await w(300); fs.writeFileSync(`${D}/${n}.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };

  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await nav('#btn-start');

  // 1. Cada arma a niveles 1, 28, 51 y 99 lleva exactamente los hechizos de la tabla
  for (const arma of ARMAS) for (const lv of [1, 28, 51, 99]) {
    const abiertos = ['mend', ...TABLA[arma].filter((h) => lv >= h[1]).map((h) => h[0])];
    const permitidos = ['mend', ...TABLA[arma].map((h) => h[0])];
    const r = await J(`(()=>{const g=game.interno,p=g.progress;g.screen='playing';g.closeMenu?.(false);
      if(!p.unlockedWeapons.includes('${arma}'))p.unlockedWeapons.push('${arma}');
      game.nivel(${lv});game.equipa('${arma}');
      const eq=p.equipos[p.equipoActivo];
      return JSON.stringify({arma:p.equippedWeapon,sp:p.equippedSpells,ord:p.ordenHechizos['${arma}'],eqArma:eq?.arma,eqH:eq?.habilidades})})()`);
    const llenos = r.sp.filter(Boolean), distintos = new Set(llenos);
    const mismoConjunto = llenos.length === abiertos.length && abiertos.every((s) => distintos.has(s));
    ok(`${arma} nivel ${lv}: solo sus hechizos abiertos`, r.arma === arma && r.sp.length === 4 && distintos.size === llenos.length && llenos.every((s) => permitidos.includes(s)) && mismoConjunto && JSON.stringify(r.sp) === JSON.stringify(r.ord) && r.eqArma === arma && JSON.stringify(r.eqH) === JSON.stringify(r.sp), { sp: r.sp, esperado: abiertos });
  }

  // 2. El orden elegido se conserva al cambiar de arma y volver
  {
    const r = await J(`(()=>{const g=game.interno,p=g.progress;g.screen='playing';g.closeMenu?.(false);
      game.nivel(22);game.equipa('weapon.cracked_sword');
      const inicial=[...p.equippedSpells];
      g.assignSpell('mend',0);g.assignSpell('whirl',1);g.closeMenu(false);g.screen='playing';
      const elegido=[...p.equippedSpells], orden=[...p.ordenHechizos['weapon.cracked_sword']];
      game.equipa('weapon.sun_edge');const otra=[...p.equippedSpells];
      game.equipa('weapon.cracked_sword');const vuelta=[...p.equippedSpells];
      return JSON.stringify({inicial,elegido,orden,otra,vuelta,arma:p.equippedWeapon})})()`);
    ok('al cambiar de arma cambian los hechizos en el acto', r.otra.join() !== r.elegido.join() && r.otra.every((s) => s === null || ['ember', 'inferno_wave', 'mend', 'guard_break'].includes(s)), r.otra);
    ok('el orden elegido se conserva al cambiar de arma y volver', r.arma === 'weapon.cracked_sword' && r.elegido.join() !== r.inicial.join() && JSON.stringify(r.vuelta) === JSON.stringify(r.elegido) && JSON.stringify(r.orden) === JSON.stringify(r.elegido), { inicial: r.inicial, elegido: r.elegido, vuelta: r.vuelta });
  }

  // 3. Hueco vacio: no lanza ni gasta carga, con teclado real
  {
    const r = await J(`(()=>{const g=game.interno,p=g.progress;game.nivel(1);game.equipa('weapon.cracked_sword');g.closeMenu?.(false);g.screen='playing';
      const i=p.equippedSpells.indexOf(null);p.atb=4;g.attackCooldown=0;g.rig.cancel?.();
      window.__HNU={i,antes:p.atb,accion:g.rig.action||'',hechizo:p.equippedSpells[i]};
      return JSON.stringify(window.__HNU)})()`);
    ok('a nivel 1 la Espada Mellada tiene huecos vacios', r.i >= 0 && r.hechizo === null, r);
    if (r.i >= 0) {
      await tecla('Digit' + (r.i + 1), String(r.i + 1), 48 + r.i + 1);
      const desp = await J(`(()=>{const g=game.interno,p=g.progress;return JSON.stringify({atb:p.atb,accion:g.rig.action||'',busy:g.rig.busy||''})})()`);
      ok('un hueco vacio no lanza ni gasta carga', desp.atb === r.antes && desp.accion === r.accion, { antes: r.antes, despues: desp });
    }
  }

  // 4. Con teclado real y con mando se lanza cada hechizo abierto de las 6 armas (nivel 99)
  {
    let kbFallos = [], padFallos = [];
    for (const arma of ARMAS) {
      await ev(`(()=>{const g=game.interno,p=g.progress;g.closeMenu?.(false);g.screen='playing';g.paused=false;game.nivel(99);game.equipa('${arma}');p.atb=4;g.progress.hp=g.progress.maxHp;g.hud.aro.bolsa=false;g.gamepadModifier='none';return true})()`);
      const slots = await J(`(()=>{const p=game.interno.progress;return JSON.stringify(p.equippedSpells.map((s,i)=>({i,s})))})()`);
      for (const { i, s } of slots) {
        if (!s) continue;
        await ev(`(()=>{const g=game.interno,p=g.progress;g.closeMenu?.(false);g.screen='playing';p.atb=4;g.progress.hp=g.progress.maxHp;return p.atb})()`);
        await tecla('Digit' + (i + 1), String(i + 1), 49 + i);
        const atb = await ev('game.interno.progress.atb');
        if (!(atb < 3.5)) kbFallos.push(`${arma}:${s}@${i}->${atb}`);
      }
    }
    ok('teclado real 1-4 lanza los 24 hechizos abiertos de las 6 armas a nivel 99', kbFallos.length === 0, kbFallos);
    await ev(`(()=>{const b=Array.from({length:18},()=>({pressed:false,value:0}));window.__HPAD={pad:{axes:[0,0,0,0],buttons:b,id:'hechizos',index:0,connected:true,mapping:'standard'},b};navigator.getGamepads=()=>[window.__HPAD.pad];const g=game.interno;g.prevGamepadButtons=[];return true})()`);
    for (const arma of ARMAS) {
      await ev(`(()=>{const g=game.interno,p=g.progress;g.closeMenu?.(false);g.screen='playing';g.paused=false;game.nivel(99);game.equipa('${arma}');p.atb=4;g.progress.hp=g.progress.maxHp;g.hud.aro.bolsa=false;for(const q of window.__HPAD.b){q.pressed=false;q.value=0}g.prevGamepadButtons=[];game.sim(1/60);return true})()`);
      const slots = await J(`(()=>{const p=game.interno.progress;return JSON.stringify(p.equippedSpells.map((s,i)=>({i,s})))})()`);
      for (const { i, s } of slots) {
        if (!s) continue;
        const res = await J(`(()=>{const g=game.interno,p=g.progress,b=window.__HPAD.b,face=[1,3,2,0][${i}];g.closeMenu?.(false);g.screen='playing';p.atb=4;const antes=p.atb;
          b[4].pressed=true;b[4].value=1;b[face].pressed=true;b[face].value=1;game.sim(1/60);
          b[4].pressed=false;b[4].value=0;b[face].pressed=false;b[face].value=0;game.sim(1/60);
          return JSON.stringify({antes,despues:p.atb})})()`);
        if (!(res.despues < 3.5)) padFallos.push(`${arma}:${s}@${i}->${res.despues}`);
      }
    }
    ok('mando real (L1 + botones) lanza los 24 hechizos abiertos de las 6 armas a nivel 99', padFallos.length === 0, padFallos);
    await ev(`(()=>{navigator.getGamepads=()=>[];game.interno.prevGamepadButtons=[];return true})()`);
  }

  // 5. Guardar y recargar conserva nivel, orden por arma y hechizos activos
  {
    const antes = await J(`(()=>{const g=game.interno,p=g.progress;g.screen='playing';g.closeMenu?.(false);
      game.nivel(22);game.equipa('weapon.cracked_sword');
      g.assignSpell('mend',0);g.assignSpell('whirl',1);g.closeMenu(false);g.screen='playing';
      game.equipa('weapon.sun_edge');game.nivel(51);
      g.assignSpell('guard_break',0);g.assignSpell('mend',1);g.closeMenu(false);g.screen='playing';
      game.equipa('weapon.cracked_sword');
      g.assignSpell(p.equippedSpells[0],0);g.closeMenu(false);g.screen='playing';
      return JSON.stringify({level:p.level,arma:p.equippedWeapon,sp:p.equippedSpells,orden:p.ordenHechizos})})()`);
    await w(350);
    await nav('#btn-continue');
    const desp = await J(`(()=>{const g=game.interno,p=g.progress;const activo={level:p.level,arma:p.equippedWeapon,sp:p.equippedSpells,orden:p.ordenHechizos};
      game.equipa('weapon.sun_edge');const sun=[...p.equippedSpells];game.equipa('weapon.cracked_sword');
      return JSON.stringify({activo,sun,vuelta:p.equippedSpells})})()`);
    ok('guardar y recargar conserva el orden de cada arma y los hechizos activos', desp.activo.level === antes.level && desp.activo.arma === antes.arma && JSON.stringify(desp.activo.sp) === JSON.stringify(antes.sp) && JSON.stringify(desp.activo.orden['weapon.cracked_sword']) === JSON.stringify(antes.orden['weapon.cracked_sword']) && JSON.stringify(desp.activo.orden['weapon.sun_edge']) === JSON.stringify(antes.orden['weapon.sun_edge']) && JSON.stringify(desp.sun) === JSON.stringify(antes.orden['weapon.sun_edge']) && JSON.stringify(desp.vuelta) === JSON.stringify(antes.sp), { antes: antes.sp, despues: desp.activo.sp });
  }

  // 6. Partida vieja con los 12 hechizos libres: se quitan los ajenos y entran los suyos
  {
    const vieja = { level: 51, escala: 99, xp: 0, equippedWeapon: 'weapon.quartz_dagger', unlockedWeapons: ['weapon.cracked_sword', 'weapon.quartz_dagger'],
      bossesDefeated: { centinela: true, maren: true, rey_ciego: false }, coins: 77,
      equippedSpells: todo,
      equipos: [{ arma: 'weapon.quartz_dagger', habilidades: [...todo].reverse(), atb: 2.5 }, { arma: 'weapon.falsisima', habilidades: todo, atb: 1 }], equipoActivo: 0 };
    await ev(`(()=>{if(window.game?.interno)window.game.interno.screen='title';localStorage.setItem('juramento_cuarzo_save_v1',${JSON.stringify(JSON.stringify(vieja))});return true})()`);
    await nav('#btn-continue');
    const r = await J(`(()=>{const g=game.interno,p=g.progress;const propio=['mend','storm_lash','shock_burst','crystal_judgment'];
      const eq=p.equipos[p.equipoActivo];
      return JSON.stringify({level:p.level,arma:p.equippedWeapon,sp:p.equippedSpells,ord:p.ordenHechizos['weapon.quartz_dagger'],eqArma:eq?.arma,eqH:eq?.habilidades,coins:p.coins,
        okSp:p.equippedSpells.length===4&&p.equippedSpells.every(s=>s&&propio.includes(s))&&propio.every(s=>p.equippedSpells.includes(s)),
        okEq:eq&&eq.arma==='weapon.quartz_dagger'&&Array.isArray(eq.habilidades)&&eq.habilidades.length===4&&eq.habilidades.every(s=>s&&propio.includes(s))&&propio.every(s=>eq.habilidades.includes(s)),
        okOrd:Array.isArray(p.ordenHechizos['weapon.quartz_dagger'])&&JSON.stringify(p.ordenHechizos['weapon.quartz_dagger'])===JSON.stringify(p.equippedSpells)})})()`);
    ok('partida vieja con 12 hechizos libres carga sin error y solo deja los de su arma', r.level === 51 && r.arma === 'weapon.quartz_dagger' && r.coins === 77 && r.okSp && r.okEq && r.okOrd, r);
  }

  // 7. Subir de nivel rellena el hueco recien abierto y el aviso dice Nivel N · hechizo
  {
    const antes = await J(`(()=>{const g=game.interno,p=g.progress;g.closeMenu?.(false);g.screen='playing';g.paused=false;
      p.level=1;p.xp=0;p.equippedWeapon='weapon.cracked_sword';p.equippedSpells=[];p.ordenHechizos={};p.equipos=[];p.equipoActivo=0;
      p.unlockedWeapons=['weapon.cracked_sword'];p.bossesDefeated={centinela:false,maren:false,rey_ciego:false};p.hp=p.maxHp;
      game.sim(1/60);
      return JSON.stringify({level:p.level,sp:p.equippedSpells})})()`);
    ok('nivel 1 recien empezado deja los huecos cerrados vacios', antes.level === 1 && antes.sp.length === 4 && antes.sp.includes(null) && !antes.sp.includes('ember'), antes);
    const r = await J(`(()=>{const g=game.interno,p=g.progress;const orig=g.audio.sfx;const sfx=[];g.audio.sfx=function(k,...a){sfx.push(k);return orig.call(this,k,...a)};const suena=g.audio.suena;g.audio.suena=function(k,...a){sfx.push(k);return suena.call(this,k,...a)};
      const subidos=g.ganaExperiencia(45+55+64+74+84);g.audio.sfx=orig;g.audio.suena=suena;
      return JSON.stringify({subidos,level:p.level,sp:p.equippedSpells,ord:p.ordenHechizos['weapon.cracked_sword'],toast:g.hud.toastEl.textContent,visible:g.hud.toastEl.classList.contains('visible'),sfx})})()`);
    ok('subir a nivel 6 abre Chispa, rellena el hueco y avisa "Nivel 6 · Chispa"', r.subidos === 5 && r.level === 6 && r.sp.includes('ember') && r.sp.filter(Boolean).length === 3 && r.sp.length === 4 && JSON.stringify(r.sp) === JSON.stringify(r.ord) && r.toast === 'Nivel 6 · Chispa' && r.visible && r.sfx.some((k) => ['heal', 'curacion', 'nivel'].includes(k)), r);
  }

  // 8. Capturas: aro a nivel 1 con la Espada Mellada y pestana Habilidades en el mismo caso
  {
    await ev(`(()=>{const g=game.interno,p=g.progress;g.closeMenu?.(false);g.screen='playing';g.paused=false;
      game.nivel(1);p.ordenHechizos['weapon.cracked_sword']=['guard_break',null,'mend',null];p.equippedSpells=['guard_break',null,'mend',null];game.equipa('weapon.cracked_sword');
      g.loadZone('vado_ceniza',0,5.5);for(const e of g.enemies){e.dead=true;g.scene.remove(e.group)}g.enemies=[];
      g.spawnEnemy('foto_aro','sabueso',-4,5.5);const e=g.enemies.at(-1);e.cooldown=99;e.specialCooldown=99;
      p.hp=p.maxHp;p.atb=4;g.hud.aro.bolsa=false;g.gamepadModifier='none';game.sim(0.1);return true})()`);
    await w(350);
    const aro = await J(`(()=>{const g=game.interno;const nv=[...document.querySelectorAll('#aro .nv')].map(e=>e.textContent);
      return JSON.stringify({ver:document.querySelector('#aro').classList.contains('ver'),nv,no:document.querySelectorAll('#aro .b.no').length,bolsa:document.querySelectorAll('#aro .b.objeto').length})})()`);
    ok('el aro a nivel 1 con la Espada Mellada ensena huecos vacios Nv. 6 y Nv. 22 apagados', aro.ver && JSON.stringify(aro.nv) === JSON.stringify(['Nv. 6', 'Nv. 22']) && aro.no === 2 && aro.bolsa === 0, aro);
    await foto('aro');
    await ev(`(()=>{const g=game.interno;g.openMenu('skills');return true})()`);
    await w(350);
    const hab = await J(`(()=>{const cards=[...document.querySelectorAll('#menu-list .rpg-item-card')];const nombres=cards.map(c=>c.querySelector('.rpg-card-name')?.textContent);
      const apagadas=cards.filter(c=>c.classList.contains('apagada')).map(c=>c.querySelector('.rpg-card-badge')?.textContent);
      const texto=document.querySelector('#menu-list').innerText;
      return JSON.stringify({nombres,apagadas,ajenos:['Anillo de Escarcha','Látigo de Tormenta','Velo Nocturno'].filter(n=>texto.includes(n))})})()`);
    ok('Habilidades lista solo los hechizos de la Espada Mellada y los cerrados salen apagados con Nv. N', hab.nombres.length === 4 && hab.apagadas.includes('Nv. 6') && hab.apagadas.includes('Nv. 22') && hab.ajenos.length === 0, hab);
    await foto('habilidades');
  }

  console.log(`RESUMEN hechizos: ${fallos} fallos · errores consola:`, JSON.stringify([...new Set(logs)].slice(0, 6)));
} catch (e) { fallos++; console.log('ERROR', e.message); } finally { ch.kill(); srv.kill(); await w(400); fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); process.exit(fallos || logs.length ? 1 : 0); }
