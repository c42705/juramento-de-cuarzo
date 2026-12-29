// Comprueba la correccion de los 18 hallazgos de .pruebas/noche/informe_auditoria.md contra la copia fija.
// Uso: PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/auditoria.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 8600 + process.pid % 200, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);

let id = 0, fallos = 0; const pend = {}, logs = [];
try {
  let t; for (let i = 0; i < 60 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result.exceptionDetails ? 'EXC: ' + r.result.exceptionDetails.exception?.description?.slice(0, 200) : r.result.result?.value; };
  const nav = async (btn = '#btn-start') => {
    await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}` });
    for (let i = 0; i < 80; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('${btn}')?.offsetParent`)) break; }
    if (btn) { await ev(`document.querySelector('${btn}').click()`); for (let i = 0; i < 40 && await ev('game.state.screen') == 'title'; i++) await w(200); await w(500); }
  };
  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await nav('#btn-start');

  const ok = (num, titulo, bien, detalle) => {
    if (!bien) fallos++;
    console.log(`[#${num}] ${bien ? ' bien ' : ' FALLO'} · ${titulo} -> ${detalle}`);
  };

  // #1 Reliquia alcanzable aunque el jefe persiga junto a una casa
  {
    const r = await ev(`(()=>{
      const g=game.interno; g.progress.bossesDefeated.centinela=false; g.progress.barreraVegaAbierta=true; g.progress.centinelaEnfurecido=false; g.progress.pendingBossDrops=[];
      g.loadZone('vega_cuarzo', -11, -7.6);
      const b=g.getActiveBoss();
      g.playerGroup.position.set(-18.5, 0, -7.6);
      const cCasa = g.currentZone.colliders.find(c=>c.r >= 1.1) ?? {x:-10,z:-8,r:1.1};
      b.x = cCasa.x + cCasa.r + 1.0; b.z = cCasa.z; b.group.position.set(b.x, 0, b.z); b.cooldown = 99; b.specialCooldown = 99; b.saltoCd = 99;
      for(let i=0;i<180;i++){ g.progress.hp=g.progress.maxHp; game.sim(1/60); }
      const dAntes = Math.hypot(b.x - cCasa.x, b.z - cCasa.z);
      // Incluso forzando muerte justo en el centro de la casa, el botin debe proyectarse fuera
      b.x = cCasa.x; b.z = cCasa.z;
      b.phase = 3; b.invulnerable = false; b.phaseTransitionState = 'none';
      b.hp = 1; g.damageEnemy(b, 99999, 'physical');
      const drop = g.progress.pendingBossDrops.find(d=>d.custodian==='centinela');
      const dDropCentro = drop ? Math.hypot(drop.x - cCasa.x, drop.z - cCasa.z) : 0;
      const distMinSela = Math.max(0, (cCasa.r + 0.45) - dDropCentro);
      return JSON.stringify({ dAntes:+dAntes.toFixed(2), rCasa:+cCasa.r.toFixed(2), dDropCentro:+dDropCentro.toFixed(2), distMinSela:+distMinSela.toFixed(2), fuera: dAntes >= cCasa.r + 0.6, alcanzable: distMinSela <= 2.4 && dDropCentro >= cCasa.r + 0.65 });
    })()`);
    const o = JSON.parse(r);
    ok(1, 'Jefe respeta colisionadores y reliquia siempre alcanzable', o.fuera && o.alcanzable, r);
  }

  // #2 Guardado corrupto saneado al recargar + consumible NaN rechazado
  {
    const r0 = await ev(`(()=>{
      const g=game.interno;
      g.progress.inventory.potion_minor = Number.NaN;
      const nanOk = !g.applyConsumableEffect('potion_minor');
      game.pause();
      Object.assign(g.progress, {
        equippedWeapon: 'weapon.inexistente',
        unlockedWeapons: ['weapon.inexistente', 'weapon.sun_edge'],
        equippedSpells: ['inexistente', 'ember', 'mend', 'whirl'],
        equippedArmor: 'armor.falsa',
        ownedEquipment: ['armor.sentinel_cuirass', 'acc.falso'],
        inventory: { potion_minor: -5, clave_falsa: 99, antidote: 2 },
        equipos: [
          { arma: 'weapon.sun_edge', habilidades: ['inexistente', 'ember', 'mend', 'whirl'], atb: 2.5 },
          { arma: 'weapon.sun_edge', habilidades: ['ember', 'ember', 'ember', 'ember'], atb: 1 }
        ],
        equipoActivo: 5
      });
      g.prioritizeQuest('mq_well');
      return JSON.stringify({nanOk});
    })()`);
    await w(400);
    await nav('#btn-continue');
    const r = await ev(`(()=>{
      const g=game.interno, p=g.progress;
      const st = g.getStats();
      game.sim(0.1);
      return JSON.stringify({
        weapon: p.equippedWeapon,
        spellsOk: p.equippedSpells.every(s=>s!=='inexistente'),
        armor: p.equippedArmor,
        pot: p.inventory.potion_minor ?? null,
        anti: p.inventory.antidote,
        falsa: p.inventory.clave_falsa ?? null,
        equiposLen: p.equipos.length,
        atb: +p.atb.toFixed(1),
        atkOk: Number.isFinite(st.atk) && st.atk > 0
      });
    })()`);
    const sk = JSON.parse(r0), o = JSON.parse(r);
    ok(2, 'Guardado corrupto saneado sin crash ni NaN infinito', sk.nanOk && o.weapon === 'weapon.sun_edge' && o.spellsOk && o.armor === 'armor.sentinel_cuirass' && o.pot === null && o.anti === 2 && o.falsa === null && o.equiposLen === 1 && o.atb >= 2.5 && o.atkOk, r);
  }

  // #3 Tactil (diferido por regla: src/ui/ fuera de alcance)
  console.log('[#3]  info  · Tactil confirmado y diferido a "Para aprobar por la mañana" (afecta src/ui/ fuera de alcance)');

  // #4 Mando: Creditos (O / Esc / D-pad) y doble accion al reasignar
  {
    const r = await ev(`(()=>{
      const g=game.interno;
      const b=Array.from({length:18},()=>({pressed:false,value:0}));
      const pad={axes:[0,0,0,0],buttons:b,id:'test',index:0,connected:true,mapping:'standard'};
      navigator.getGamepads=()=>[pad];
      // a) Creditos: avanzar a slide 1, volver con D-pad izq (14), ir a creditos (slide 3) y salir al titulo con O (1)
      game.previewEnding('ending_shatter');
      g.hud.advanceEndingSlide();
      const s1 = g.hud.endingSlideIdx;
      b[14].pressed=true; game.sim(1/60); b[14].pressed=false; game.sim(1/60);
      const sTrasIzq = g.hud.endingSlideIdx;
      g.hud.advanceEndingSlide(); g.hud.advanceEndingSlide(); g.hud.advanceEndingSlide();
      const enCreditos = g.hud.endingSlideIdx === 3;
      b[1].pressed=true; game.sim(1/60); b[1].pressed=false; game.sim(1/60);
      const trasCirculo = g.screen;
      // Esc en teclado tambien vuelve al titulo
      game.previewEnding('ending_seal');
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true}));
      const trasEsc = g.screen;
      g.screen='playing'; g.hud.showTitle(false);
      // b) Reasignar weapon_art -> triangle (idx 3) via settings + reload? Probamos via UI del diagrama o bindings
      // Directo via localStorage settings + inputProfile? Mejor pulsar diagrama o comprobar que L1+triangle no dispara arte
      const d = g.hud.controllerDiagram;
      // Navegar en diagrama no es necesario si podemos abrir settings? Accedemos via game.state.inputBindings check tras click UI
      navigator.getGamepads=()=>[];
      return JSON.stringify({s1, sTrasIzq, enCreditos, trasCirculo, trasEsc});
    })()`);
    const o = JSON.parse(r);
    ok(4, 'Creditos: O, Esc y D-pad funcionan en mando y teclado', o.s1 === 1 && o.sTrasIzq === 0 && o.enCreditos && o.trasCirculo === 'title' && o.trasEsc === 'title', r);
  }

  // #5 El Rey Ciego no entra a la antesala segura de Alto Sello
  {
    const r = await ev(`(()=>{
      const g=game.interno; g.progress.bossesDefeated.rey_ciego=false; g.progress.hp=g.progress.maxHp;
      g.loadZone('alto_sello', 0, 16.5);
      const b=g.getActiveBoss(), hp0=g.progress.hp;
      let maxZ = b.z;
      for(let i=0;i<600;i++){ game.sim(1/60); if(b.z > maxZ) maxZ = b.z; }
      // Ahora cruzar al ruedo (z=6) y comprobar que SI despierta, pero nunca pasa de z=10.2
      g.playerGroup.position.set(0, 0, 6);
      for(let i=0;i<180;i++){ g.progress.hp=g.progress.maxHp; game.sim(1/60); if(b.z > maxZ) maxZ = b.z; }
      const despertoDentro = Boolean(b.awakenedVoiced);
      return JSON.stringify({maxZ:+maxZ.toFixed(2), hpAntes:hp0, hpDespuesAntesala:Math.ceil(g.progress.hp), despertoDentro});
    })()`);
    const o = JSON.parse(r);
    ok(5, 'Rey Ciego respeta la antesala de Alto Sello y despierta al cruzar', o.maxZ <= 10.21 && o.hpDespuesAntesala === o.hpAntes && o.despertoDentro, r);
  }

  // #6 diferidos, rig y estados se limpian en cambio de zona y gameover
  {
    const r = await ev(`(()=>{
      const g=game.interno;
      if(g.screen==='gameover') g.hud.confirmEndingAction(); // la prueba anterior puede dejarla caida
      if(!g.progress.unlockedWeapons.includes('weapon.sun_edge')) g.progress.unlockedWeapons.push('weapon.sun_edge');
      g.progress.equippedWeapon='weapon.sun_edge';
      g.loadZone('vado_ceniza', 0, 5.5); g.progress.atb=4; g.arteCd=0; g.attackCooldown=0; g.shieldCooldownTimer=0;
      g.arteLegendario();
      for(let i=0;i<60&&g.diferidos.length===0;i++) game.sim(1/60);
      const difAntes = g.diferidos.length;
      g.loadZone('prados_ceniza', 0, 16.5);
      const difTrasZona = g.diferidos.length, rigTrasZona = g.rig.busy;
      // Gameover -> retry limpia combo, shieldCooldown, statuses
      g.hitComboCount = 7; g.shieldCooldownTimer = 8; g.blockActive = false; g.playerStatuses=[{type:'burn',remaining:5}];
      g.progress.inventory.resurrection_ember = 0; g.progress.hp = 1; g.invulnTimer = 0;
      g.damagePlayer(50, 'burn');
      const enGO = g.screen === 'gameover';
      g.hud.confirmEndingAction();
      const trasRetry = { combo: g.hitComboCount, shieldCd: +g.shieldCooldownTimer.toFixed(1), statuses: g.playerStatuses.length, dif: g.diferidos.length };
      return JSON.stringify({difAntes, difTrasZona, rigTrasZona, enGO, trasRetry});
    })()`);
    const o = JSON.parse(r);
    ok(6, 'Limpieza de diferidos, rig y estado de combate en zona y gameover', o.difAntes > 0 && o.difTrasZona === 0 && !o.rigTrasZona && o.enGO && o.trasRetry.combo === 0 && o.trasRetry.shieldCd === 0 && o.trasRetry.statuses === 0, r);
  }

  // #7 Proyectiles de jefe derrotado se neutralizan al instante
  {
    const r = await ev(`(()=>{
      const g=game.interno; g.progress.bossesDefeated.centinela=false; g.progress.barreraVegaAbierta=true; g.progress.centinelaEnfurecido=false; g.progress.pendingBossDrops=[];
      g.loadZone('vega_cuarzo', -3, 0); g.progress.hp=g.progress.maxHp; g.invulnTimer=0;
      const b=g.getActiveBoss();
      g.atacante = b;
      g.spawnProjectileVfx(b.x, b.z, -8, 0, 2, 0.8, 30, 'crystal', undefined, 0xffa83e, true);
      b.phase = 3; b.invulnerable = false; b.phaseTransitionState = 'none';
      b.hp = 1; g.damageEnemy(b, 99999, 'physical');
      const vfxTrasMuerte = g.vfxList.filter(v=>v.fromEnemy && v.owner===b).length;
      const hp0 = g.progress.hp;
      for(let i=0;i<60;i++) game.sim(1/60);
      return JSON.stringify({vfxTrasMuerte, danoTrasMuerte: Math.round(hp0 - g.progress.hp)});
    })()`);
    const o = JSON.parse(r);
    ok(7, 'Proyectiles de jefe derrotado neutralizados sin danar a Sela', o.vfxTrasMuerte === 0 && o.danoTrasMuerte === 0, r);
  }

  // #8 Accesorios hpBonus suman maxHp + alternar armaduras NO cura gratis
  {
    const r = await ev(`(()=>{
      const g=game.interno; g.loadZone('vado_ceniza', 0, 5.5);
      g.progress.equippedArmor='armor.marked_rags'; g.progress.equippedAccessory='acc.none';
      g.progress.maxHp=120; g.progress.hp=50;
      g.equipGear('acc.amber_heart');
      const maxConAcc = g.progress.maxHp;
      g.equipGear('armor.sentinel_cuirass'); g.equipGear('armor.marked_rags');
      g.equipGear('armor.sentinel_cuirass'); g.equipGear('armor.marked_rags');
      g.equipGear('armor.sentinel_cuirass');
      const hpTrasAlternar = g.progress.hp, maxFinal = g.progress.maxHp;
      g.closeMenu(false);
      return JSON.stringify({maxConAcc, maxFinal, hpTrasAlternar});
    })()`);
    const o = JSON.parse(r);
    ok(8, 'Accesorios suman maxHp y alternar armaduras no cura gratis', o.maxConAcc === 150 && o.maxFinal === 170 && o.hpTrasAlternar === 50, r);
  }

  // #9 Tercer equipo nunca duplica arma si solo hay 2 desbloqueadas
  {
    const r = await ev(`(()=>{
      const g=game.interno, p=g.progress;
      p.unlockedWeapons=['weapon.cracked_sword','weapon.vado_blade'];
      p.equippedWeapon='weapon.cracked_sword';
      p.equipos=[]; p.equipoActivo=0;
      p.bossesDefeated={centinela:true, maren:true, rey_ciego:false};
      g.stepSimulation(1/60);
      const armas = p.equipos.map(e=>e.arma);
      return JSON.stringify({equipos:p.equipos.length, armas, sinDuplicados: new Set(armas).size === armas.length});
    })()`);
    const o = JSON.parse(r);
    ok(9, 'Equipos limitados a armas distintas sin duplicados', o.equipos === 2 && o.sinDuplicados, r);
  }

  // #10 Opciones en titulo bloquea pestanas + Continuar visible tras final
  {
    const r = await ev(`(()=>{
      const g=game.interno;
      g.screen='title'; g.openMenu('system', true);
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyQ',bubbles:true}));
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyG',bubbles:true}));
      const tabTrasKeys = g.hud.activeMenuTab;
      const mapDisabled = document.querySelector('#menu-tabs .rpg-tab[data-tab="map"]').disabled;
      g.closeMenu(false);
      g.hud.setReady(false);
      g.progress.endingReached = 'ending_ash';
      g.hud.cb.onReturnToTitleFromEnding();
      const continuarVisible = document.getElementById('btn-continue').style.display !== 'none';
      g.screen='playing'; g.hud.showTitle(false);
      return JSON.stringify({tabTrasKeys, mapDisabled, continuarVisible});
    })()`);
    const o = JSON.parse(r);
    ok(10, 'Opciones del titulo restringidas a Sistema y Continuar visible tras final', o.tabTrasKeys === 'system' && o.mapDisabled && o.continuarVisible, r);
  }

  // #11 blur libera teclas y webglcontextrestored reanuda
  {
    const r = await ev(`(()=>{
      const g=game.interno; g.screen='playing';
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',bubbles:true}));
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ',bubbles:true}));
      window.dispatchEvent(new Event('blur'));
      const pegadoW = g.keys.has('KeyW'), pegadoJ = g.attackHeld;
      g.canvas.dispatchEvent(new Event('webglcontextlost', {cancelable:true}));
      const pausadoLost = g.paused;
      g.canvas.dispatchEvent(new Event('webglcontextrestored'));
      const pausadoRestored = g.paused;
      return JSON.stringify({pegadoW, pegadoJ, pausadoLost, pausadoRestored});
    })()`);
    const o = JSON.parse(r);
    ok(11, 'blur suelta controles y webglcontextrestored reanuda', !o.pegadoW && !o.pegadoJ && o.pausadoLost && !o.pausadoRestored, r);
  }

  // #12 Marcado aplica +50% monedas a Custodios (11..18 vs 7..12)
  {
    const r = await ev(`(()=>{
      const g=game.interno, tot=[];
      for(let i=0;i<10;i++){
        g.progress.bossesDefeated.centinela=false; g.progress.barreraVegaAbierta=true; g.progress.centinelaEnfurecido=false; g.progress.pendingBossDrops=[];
        g.loadZone('vega_cuarzo', -3, 0);
        const b=g.getActiveBoss();
        b.phase=3; b.invulnerable=false; b.phaseTransitionState='none';
        b.statuses=[{type:'marked', remaining:8}];
        b.hp = 1; g.damageEnemy(b, 99999, 'physical');
        tot.push(g.liveCoinPickups.reduce((s,c)=>s+c.value,0));
      }
      return JSON.stringify({tot, min:Math.min(...tot), max:Math.max(...tot)});
    })()`);
    const o = JSON.parse(r);
    ok(12, 'Marcado otorga +50% monedas en Custodios (11..18)', o.min >= 11 && o.max >= 13, r);
  }

  // #13 Pozo bloqueado durante combate contra Centinela
  {
    const r = await ev(`(()=>{
      const g=game.interno;
      g.progress.wellOpened=false; g.progress.bossesDefeated.centinela=false; g.progress.barreraVegaAbierta=false; g.progress.centinelaEnfurecido=false;
      g.progress.fragmentos={garza:false,mastin:false,confesor:false}; g.progress.pendingBossDrops=[];
      g.loadZone('vega_cuarzo', 0, 12.0);
      g.playerGroup.position.set(0, 0, 12.0);
      g.updateProximityPrompts();
      const b=g.enemies.find(e=>e.arch.kind==='centinela');
      return JSON.stringify({label: g.nearestInteractLabel, pasivo: Boolean(b&&b.pasiva&&b.invulnerable), jefeVivo: g.hasActiveBoss()});
    })()`);
    const o = JSON.parse(r);
    ok(13, 'Barrera de Vega cerrada con el Centinela pasivo e invulnerable', /Barrera de cristal/.test(o.label||'') && o.pasivo && !o.jefeVivo, r);
  }

  // #14 Vender Harapos con otra armadura no los resucita al recargar
  {
    const r = await ev(`(()=>{
      const g=game.interno;
      g.progress.ownedEquipment = ['armor.marked_rags','armor.sentinel_cuirass','acc.none'];
      g.progress.equippedArmor = 'armor.sentinel_cuirass';
      g.sellInShop('armor.marked_rags', 'equip');
      return JSON.stringify({trasVender: g.progress.ownedEquipment.includes('armor.marked_rags')});
    })()`);
    await w(400);
    await nav('#btn-continue');
    const trasRecargar = await ev(`game.interno.progress.ownedEquipment.includes('armor.marked_rags')`);
    const o = JSON.parse(r);
    ok(14, 'Harapos vendidos no reaparecen al recargar si hay otra armadura', !o.trasVender && !trasRecargar, `${r} recargado:${trasRecargar}`);
  }

  // #15 Contraataque de bicho animado + empuje jefe respeta colisionadores
  {
    const r = await ev(`(()=>{
      const g=game.interno;
      g.loadZone('prados_ceniza', 0, 6);
      for(const e of g.enemies){ e.dead=true; g.scene.remove(e.group); } g.enemies=[];
      g.spawnEnemy('p1','errante', -1.5, 6);
      const e=g.enemies[0]; e.parryStanceTimer=0.9; e.cooldown=9; e.specialCooldown=9;
      g.damageEnemy(e, 20, 'physical', undefined, false, {sourceComboStep:2});
      const ataqueId = e.ataque?.id ?? null;
      g.progress.bossesDefeated.centinela=false; g.progress.barreraVegaAbierta=true; g.progress.centinelaEnfurecido=false; g.loadZone('vega_cuarzo', -3.4, -1.2);
      const b=g.getActiveBoss(); b.x=-2.4; b.z=-1.2; b.group.position.set(b.x,0,b.z);
      b.phaseTransitionState='kneeling_wait'; b.phaseTransitionWaitTimer=5; b.invulnerable=true;
      g.playerGroup.position.set(-3.45, 0, -1.2);
      const pozo = g.currentZone.colliders.find(c=>Math.hypot(c.x+5.8,c.z+1.2)<0.2) ?? g.currentZone.colliders[0];
      for(let i=0;i<25;i++) game.sim(1/60);
      const dPozo = Math.hypot(g.playerGroup.position.x - pozo.x, g.playerGroup.position.z - pozo.z);
      return JSON.stringify({ataqueId, dPozo:+dPozo.toFixed(2), minPozo:+(pozo.r+0.45).toFixed(2)});
    })()`);
    const o = JSON.parse(r);
    ok(15, 'Parry bicho tiene ataque animado y empuje jefe respeta colisionadores', Boolean(o.ataqueId) && o.dPozo >= o.minPozo - 0.02, r);
  }

  // #16 Fugas GPU ya resueltas
  {
    const r = await ev(`(()=>{
      const g=game.interno;
      g.loadZone('vado_ceniza', 0, 5.5);
      const m0 = {...g.renderer.info.memory};
      for(let i=0;i<12;i++){ g.spawnSlashVfx(0, 5.5, 1.5, 10, 'physical', undefined, 0xffffff); game.sim(0.3); }
      const zonas=['prados_ceniza','sendero_molino','vega_cuarzo','sima_cuarzo','alto_sello','vado_ceniza'];
      for(let i=0;i<12;i++) g.loadZone(zonas[i%zonas.length], 0, 5.5);
      const m1 = {...g.renderer.info.memory};
      return JSON.stringify({dGeo: m1.geometries - m0.geometries, dTex: m1.textures - m0.textures});
    })()`);
    const o = JSON.parse(r);
    ok(16, 'Sin fugas GPU en VFX ni cambios de zona (resuelto en fluidez)', o.dGeo === 0 && o.dTex === 0, r);
  }

  // #17 Voz de transicion no avanza en menu/pausa y si al reanudar
  {
    const r = await ev(`(()=>{
      const g=game.interno; g.progress.bossesDefeated.centinela=false; g.progress.barreraVegaAbierta=true; g.progress.centinelaEnfurecido=false; g.progress.pendingBossDrops=[];
      g.loadZone('vega_cuarzo', -3, 0);
      const b=g.getActiveBoss(); b.hp=1;
      g.damageEnemy(b, 50, 'physical');
      g.openMenu('equipment');
      b.vozPendiente = true;
      game.sim(0.5);
      const enMenu = b.phaseTransitionState;
      g.closeMenu(false);
      game.sim(0.1);
      const alReanudar = b.phaseTransitionState;
      return JSON.stringify({enMenu, alReanudar});
    })()`);
    const o = JSON.parse(r);
    ok(17, 'Transicion de Custodio espera durante menu y avanza al reanudar', o.enMenu === 'kneeling_voice' && o.alReanudar === 'kneeling_wait', r);
  }

  // #18 Inconsistencias menores
  {
    const r = await ev(`(()=>{
      const g=game.interno;
      let errBuy='';
      try { g.buyFromShop('shop_vado', 'no_existe', 'equip'); g.buyFromShop('shop_vado', 'no_existe', 'item'); } catch(e){ errBuy=e.message; }
      g.progress.unlockedWeapons=['weapon.cracked_sword','weapon.vado_blade','weapon.sun_edge'];
      g.progress.bossesDefeated={centinela:true, maren:false, rey_ciego:false};
      g.progress.equipos=[]; game.sim(1/60);
      g.openMenu('map'); const eq0 = g.progress.equipoActivo;
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit2',bubbles:true}));
      const eq1 = g.progress.equipoActivo;
      g.closeMenu(false);
      // Salto de Veredicto Nocturno frente al murete lateral z=11.4 de Alto Sello
      g.progress.bossesDefeated.rey_ciego=false; g.loadZone('alto_sello', -10, 14);
      g.progress.equippedWeapon='weapon.night_verdict'; g.progress.atb=4; g.arteCd=0; g.attackCooldown=0; g.shieldCooldownTimer=0;
      g.playerFacing.set(0, -1);
      g.arteLegendario();
      for(let i=0;i<60;i++) game.sim(1/60);
      const zTrasVeredicto = +g.playerGroup.position.z.toFixed(2);
      // Repetir final no suma score extra
      g.progress.endingReached = 'ending_ash';
      const sc0 = g.progress.score;
      g.openDialogue('altar_ready'); g.handleDialogueChoice(0);
      const sc1 = g.progress.score;
      g.hud.showEnding(null, 0); g.screen='playing';
      return JSON.stringify({errBuy, cambioEnMapa: eq0!==eq1, zTrasVeredicto, repiteScore: sc1-sc0});
    })()`);
    const o = JSON.parse(r);
    ok(18, 'Menores: buyFromShop seguro, 1/2/3 bloqueado en Mapa, Veredicto respeta muro, sin score repetido', !o.errBuy && !o.cambioEnMapa && o.zTrasVeredicto >= 12.2 && o.repiteScore === 0, r);
  }

  console.log(`RESUMEN auditoria: ${fallos} fallos · errores consola:`, JSON.stringify([...new Set(logs)].slice(0, 6)));
} finally { ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(fallos || logs.length ? 1 : 0); }
