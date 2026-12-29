// Prueba del accesorio «Ascenso» (fusión de las tres llaves en la puerta de Alto Sello).
// Cubre todas las reglas: obtención única, migración de partidas viejas, daño +40 %, cobro 100 m + 1 polvo,
// -15 % PV máx., una vez por pelea, reintento, equipar a mitad de pelea, Boss Rush, práctica, no cura, no deja en 0,
// tope DANO_MAX, ficha ES/EN y sin venta en tienda.
// Uso: PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/ascenso.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import path from 'path';

const R = path.resolve(import.meta.dirname, '../..');
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 9300 + (process.pid % 200), PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', [
  '--headless=new',
  `--remote-debugging-port=${PD}`,
  `--user-data-dir=${perfil}`,
  '--window-size=1280,807',
  '--mute-audio',
  '--no-first-run',
  '--ignore-gpu-blocklist',
  '--use-angle=gl',
  '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1',
  'about:blank',
], { stdio: 'ignore' });
registrarNavegador(ch);

let id = 0, fallos = 0;
const pend = {}, logs = [];
const ok = (titulo, bien, detalle = '') => {
  if (!bien) fallos++;
  console.log(`[${bien ? ' bien ' : ' FALLO'}] ${titulo}${detalle !== '' ? ' -> ' + (typeof detalle === 'string' ? detalle : JSON.stringify(detalle)) : ''}`);
};

try {
  let t;
  for (let i = 0; i < 300 && !t; i++) {
    await w(200);
    try {
      t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type === 'page');
    } catch {}
  }
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) pend[d.id]?.(d);
    else if (d.method === 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300));
    else if (d.method === 'Runtime.consoleAPICalled' && /error/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value).join(' ').slice(0, 300));
  };
  const ev = async (e) => {
    const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 300));
    return r.result.result?.value;
  };
  const J = async (e) => JSON.parse(await ev(`JSON.stringify((()=>{const g=game.interno,p=g.progress;${e}})())`));
  const pagina = process.env.PAGINA ?? '.pruebas/lead.html';
  const nav = async (btn = '#btn-start') => {
    await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${pagina}` });
    for (let i = 0; i < 160; i++) {
      await w(150);
      if (await ev(`!!window.game&&!!document.querySelector('${btn}')?.offsetParent`)) break;
    }
    await ev(`document.querySelector('${btn}').click()`);
    for (let i = 0; i < 80 && (await ev('game.state.screen')) === 'title'; i++) await w(150);
    await w(500);
    await ev(`(()=>{const g=game.interno;if(g.screen==='dialogue')g.closeDialogue?.(true);g.screen='playing';g.paused=false;window.SIN_TUTORIAL=true;g.progress.tutorialArmas=true;for(let n=0;n<6&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();return 1})()`);
  };

  await c('Runtime.enable');
  await c('Page.enable');
  await c('Network.enable');
  await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('Page.addScriptToEvaluateOnNewDocument', {
    source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}`,
  });
  await nav('#btn-start');

  // 1. Obtención al colocar las tres llaves en la puerta de Alto Sello (una sola vez)
  {
    const r = await J(`
      p.marcas = ['llave_bosque', 'llave_minas', 'llave_cumbres'];
      p.inventory.llave_ambar = 1;
      p.inventory.llave_violeta = 1;
      p.inventory.llave_celeste = 1;
      p.inventory.crystal_shard_main = 1;
      p.bossesDefeated.centinela = true;
      p.ownedEquipment = p.ownedEquipment.filter((x) => x !== 'acc.ascenso');
      g.loadZone('vega_cuarzo', 0, -17.8);
      for (let i = 0; i < 10 && g.hud.isAcquisitionPopupOpen(); i++) g.hud.dismissAcquisitionPopup();
      return {
        antesOwned: p.ownedEquipment.includes('acc.ascenso'),
        antesMarca: p.marcas.includes('ascenso_dado'),
        label: g.nearestInteractLabel,
      };
    `);
    ok('con 3 llaves sin colocar no se entrega Ascenso antes de abrir', !r.antesOwned && !r.antesMarca, r);

    await ev(`(()=>{const g=game.interno;g.nearestInteractAction?.();return 1})()`);
    await w(450);
    // Avanzar la escena de puerta hasta terminar (con Space para saltar o stepSimulation)
    for (let i = 0; i < 40; i++) {
      await ev(`(()=>{game.interno.stepSimulation(0.05);return 1})()`);
    }
    for (const type of ['keyDown', 'keyUp']) {
      await c('Input.dispatchKeyEvent', { type, code: 'Space', key: ' ', windowsVirtualKeyCode: 32 });
    }
    await w(300);
    const tras = await J(`
      const countOwned = p.ownedEquipment.filter((x) => x === 'acc.ascenso').length;
      const popupOpen = g.hud.isAcquisitionPopupOpen();
      const popupName = popupOpen ? document.querySelector('#acq-item-name')?.textContent ?? '' : '';
      const popupPassive = popupOpen ? document.querySelector('#acq-passive')?.textContent ?? '' : '';
      const popupStats = popupOpen ? document.querySelector('#acq-stats-row')?.textContent ?? '' : '';
      for (let i = 0; i < 6 && g.hud.isAcquisitionPopupOpen(); i++) g.hud.dismissAcquisitionPopup();
      return {
        puestas: ['puesta_bosque', 'puesta_minas', 'puesta_cumbres'].every((k) => p.marcas.includes(k)),
        marcaDado: p.marcas.includes('ascenso_dado'),
        countOwned,
        popupOpen,
        popupName,
        popupPassive,
        popupStats,
      };
    `);
    ok('al fundir las 3 llaves en la puerta entrega acc.ascenso una sola vez con aviso', tras.puestas && tras.marcaDado && tras.countOwned === 1 && tras.popupOpen && /Tercera Deuda/i.test(tras.popupName) && /40/.test(tras.popupPassive) && /15/.test(tras.popupPassive), tras);
  }

  // 2. Migración de partida vieja: con 3 llaves puestas sin ascenso_dado -> entrega una vez y no repite
  {
    const vieja = {
      schemaVersion: 1,
      escala: 99,
      level: 80,
      zone: 'vega_cuarzo',
      hp: 500,
      coins: 500,
      ownedEquipment: ['armor.marked_rags', 'acc.none'],
      equippedAccessory: 'acc.none',
      marcas: ['llave_bosque', 'llave_minas', 'llave_cumbres', 'puesta_bosque', 'puesta_minas', 'puesta_cumbres'],
      inventory: { quartz_dust: 5 },
      bossesDefeated: { centinela: true, maren: true, rey_ciego: false },
    };
    await ev(`(()=>{game.interno.screen='title';localStorage.setItem('juramento_cuarzo_save_v1',${JSON.stringify(JSON.stringify(vieja))});return 1})()`);
    await nav('#btn-continue');
    const r1 = await J(`return { count: p.ownedEquipment.filter((x) => x === 'acc.ascenso').length, marca: p.marcas.includes('ascenso_dado') };`);
    // Recargar de nuevo quitando acc.ascenso pero conservando ascenso_dado -> NO debe reentregarlo
    const sinObj = await J(`p.ownedEquipment = p.ownedEquipment.filter((x) => x !== 'acc.ascenso'); return JSON.parse(JSON.stringify(p));`);
    await ev(`(()=>{game.interno.screen='title';localStorage.setItem('juramento_cuarzo_save_v1',${JSON.stringify(JSON.stringify(sinObj))});return 1})()`);
    await nav('#btn-continue');
    const r2 = await J(`return { count: p.ownedEquipment.filter((x) => x === 'acc.ascenso').length, marca: p.marcas.includes('ascenso_dado') };`);
    ok('partida vieja con puerta abierta recibe Ascenso una sola vez', r1.count === 1 && r1.marca && r2.count === 0 && r2.marca, { r1, r2 });
  }

  // 3. Ficha en Equipo (ES e EN) y no se puede vender en tienda
  {
    const es = await J(`
      if (!p.ownedEquipment.includes('acc.ascenso')) p.ownedEquipment.push('acc.ascenso');
      p.equippedAccessory = 'acc.none';
      g.hud.equipSubCat = 'accessory';
      g.openMenu('equipment');
      const idx = g.hud.menuEntries.findIndex((e) => e.id === 'acc.ascenso');
      g.hud.menuSelectedIdx = idx;
      g.hud.renderMenuSelection();
      const card = document.querySelectorAll('#menu-list .rpg-item-card')[idx]?.innerText ?? '';
      const insp = document.querySelector('#menu-inspector')?.innerText ?? '';
      g.closeMenu(false);
      // Intentar vender en tienda
      const c0 = p.coins;
      g.sellInShop('acc.ascenso', 'equip');
      const sigueAhi = p.ownedEquipment.includes('acc.ascenso') && p.coins === c0;
      return { idx, card, insp, sigueAhi };
    `);
    ok('ficha en ES muestra Diezmo, +40 % y −15 % y no se vende', es.idx >= 0 && /Tercera Deuda/i.test(es.card) && !/borrador/i.test(es.card) && /40/.test(es.insp) && /15/.test(es.insp) && es.sigueAhi, es);

    // Comprobar EN
    await ev(`(()=>{localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'en'}));return 1})()`);
    const en = await J(`
      if (!p.ownedEquipment.includes('acc.ascenso')) p.ownedEquipment.push('acc.ascenso');
      return { hasOwned: p.ownedEquipment.includes('acc.ascenso') };
    `);
    // Recargar con idioma inglés
    const snap = await J(`return JSON.parse(JSON.stringify(p));`);
    await ev(`(()=>{game.interno.screen='title';localStorage.setItem('juramento_cuarzo_save_v1',${JSON.stringify(JSON.stringify(snap))});return 1})()`);
    await nav('#btn-continue');
    const enUi = await J(`
      g.hud.equipSubCat = 'accessory';
      g.openMenu('equipment');
      const idx = g.hud.menuEntries.findIndex((e) => e.id === 'acc.ascenso');
      g.hud.menuSelectedIdx = idx;
      g.hud.renderMenuSelection();
      const insp = document.querySelector('#menu-inspector')?.innerText ?? '';
      const card = document.querySelectorAll('#menu-list .rpg-item-card')[idx]?.innerText ?? '';
      g.closeMenu(false);
      return { idx, card, insp };
    `);
    ok('ficha en EN muestra Tithe, +40% y −15%', en.hasOwned && enUi.idx >= 0 && /Third Debt/i.test(enUi.card) && !/draft/i.test(enUi.card) && /40%/.test(enUi.insp) && /15%/.test(enUi.insp), enUi);
    // Volver a ES
    await ev(`(()=>{localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}));return 1})()`);
    await nav('#btn-continue');
  }

  // 4. Reglas de vida máxima (-15 %, no cura al quitar, nunca deja en 0)
  {
    const r = await J(`
      p.equippedArmor = 'armor.marked_rags';
      p.equippedAccessory = 'acc.none';
      if (!p.ownedEquipment.includes('acc.ascenso')) p.ownedEquipment.push('acc.ascenso');
      game.nivel(1);
      p.hp = 120;
      const base = { maxHp: p.maxHp, hp: p.hp };
      g.equipGear('acc.ascenso');
      const con = { maxHp: p.maxHp, hp: p.hp };
      p.hp = 40;
      g.equipGear('acc.none');
      const quitado = { maxHp: p.maxHp, hp: p.hp };
      // Ponerlo con 1 PV nunca deja a Sela en 0
      p.hp = 1;
      g.equipGear('acc.ascenso');
      const conUno = { maxHp: p.maxHp, hp: p.hp };
      // Caso extremo: maxHp=1, hp=1
      p.maxHp = 1; p.hp = 1;
      g.equipGear('acc.none');
      g.equipGear('acc.ascenso');
      const extremo = { maxHp: p.maxHp, hp: p.hp };
      g.closeMenu(false);
      return { base, con, quitado, conUno, extremo };
    `);
    ok('vida máxima baja 15 % al equipar, no cura al quitar, nunca deja en 0',
      r.base.maxHp === 120 &&
      r.con.maxHp === 102 && r.con.hp === 102 &&
      r.quitado.maxHp === 120 && r.quitado.hp === 40 &&
      r.conUno.maxHp === 102 && r.conUno.hp === 1 &&
      r.extremo.maxHp >= 1 && r.extremo.hp === 1,
      r);
  }

  // 5. Cobro y daño +40 % contra custodio, subjefe y enemigo común (con Math.random fijo para no tener crits aleatorios)
  {
    const r = await J(`
      if (!p.ownedEquipment.includes('acc.ascenso')) p.ownedEquipment.push('acc.ascenso');
      const origRnd = Math.random;
      Math.random = () => 0.99;
      try {
        const prepara = (zone, kind, acc, coins, dust, lv = 45) => {
          g.loadZone(zone, 0, 5.5);
          for (const e of g.enemies) e.dead = true;
          g.enemies = [];
          g.rush = null; g.practica = null;
          p.equippedWeapon = 'weapon.cracked_sword';
          p.equippedArmor = 'armor.marked_rags';
          p.equippedAccessory = acc;
          game.nivel(lv);
          p.hp = p.maxHp;
          game.monedas(coins);
          p.inventory.quartz_dust = dust;
          g.hitComboCount = 0; g.hitComboTimer = 0;
          g.spawnEnemy('test_' + kind + '_' + Math.random(), kind, 0, 7);
          const e = g.enemies[g.enemies.length - 1];
          e.pasiva = false; e.invulnerable = false; e.cooldown = 99; e.specialCooldown = 99;
          return e;
        };
        const mide = (e) => {
          const h0 = e.hp;
          g.hitComboCount = 0; g.hitComboTimer = 0;
          g.damageEnemy(e, 10, 'physical', undefined, false, { noCombo: true });
          return h0 - e.hp;
        };

        // Custodio: sin vs con (pagando)
        const cSin = prepara('vado_ceniza', 'centinela', 'acc.none', 250, 3, 28);
        const dCSin = mide(cSin);
        const cCon = prepara('vado_ceniza', 'centinela', 'acc.ascenso', 250, 3, 28);
        const dCCon = mide(cCon);
        const trasC = { coins: p.coins, dust: p.inventory.quartz_dust, maxHp: p.maxHp, ascenso: cCon.ascenso };
        // Segundo golpe, cambio de fase y quitar/poner -> NO vuelve a cobrar
        const dC2 = mide(cCon);
        cCon.phase = 2; cCon.hp = cCon.maxHp;
        g.cambiaDeEquipo?.(1);
        g.paused = true; g.paused = false;
        g.equipGear('acc.none');
        const dCSinMid = mide(cCon);
        const hpSinMid = p.hp;
        const maxSinMid = p.maxHp;
        g.equipGear('acc.ascenso');
        const dCReMid = mide(cCon);
        const trasReMid = { coins: p.coins, dust: p.inventory.quartz_dust, maxHp: p.maxHp, hp: p.hp };

        // Subjefe: garza_blanca
        const sSin = prepara('balsa_hundida', 'garza_blanca', 'acc.none', 250, 3, 14);
        const dSSin = mide(sSin);
        const sCon = prepara('balsa_hundida', 'garza_blanca', 'acc.ascenso', 250, 3, 14);
        const dSCon = mide(sCon);
        const trasS = { coins: p.coins, dust: p.inventory.quartz_dust, ascenso: sCon.ascenso };

        // Enemigo común: no cobra y no da daño extra
        const eSin = prepara('vado_ceniza', 'errante', 'acc.none', 250, 3, 10);
        const dESin = mide(eSin);
        const eCon = prepara('vado_ceniza', 'errante', 'acc.ascenso', 250, 3, 10);
        const dECon = mide(eCon);
        const trasE = { coins: p.coins, dust: p.inventory.quartz_dust, ascenso: eCon.ascenso ?? null };

        // Sin monedas (99) -> no gasta nada, sin daño extra, SÍ baja PV máx
        const pMon = prepara('vado_ceniza', 'maren', 'acc.ascenso', 99, 5, 50);
        const dMon = mide(pMon);
        const trasMon = { coins: p.coins, dust: p.inventory.quartz_dust, maxHp: p.maxHp, baseMaxHp: 120 + 49 * 7, ascenso: pMon.ascenso };
        const pMonRef = prepara('vado_ceniza', 'maren', 'acc.none', 99, 5, 50);
        const dMonRef = mide(pMonRef);

        // Sin polvo (0) -> no gasta nada, sin daño extra, SÍ baja PV máx
        const pPol = prepara('vado_ceniza', 'maren', 'acc.ascenso', 500, 0, 50);
        const dPol = mide(pPol);
        const trasPol = { coins: p.coins, dust: p.inventory.quartz_dust, maxHp: p.maxHp, ascenso: pPol.ascenso };

        // Equipar a mitad de pelea (empezó sin él) -> no cobra ni da daño hasta la siguiente
        const mid = prepara('vado_ceniza', 'centinela', 'acc.none', 300, 3, 28);
        const dMid0 = mide(mid);
        g.equipGear('acc.ascenso');
        const dMid1 = mide(mid);
        const trasMid = { coins: p.coins, dust: p.inventory.quartz_dust, maxHp: p.maxHp, ascenso: mid.ascenso };
        // Siguiente pelea -> cobra una vez y da daño extra
        const sig = prepara('vado_ceniza', 'centinela', 'acc.ascenso', 300, 3, 28);
        const dSig = mide(sig);
        const trasSig = { coins: p.coins, dust: p.inventory.quartz_dust, ascenso: sig.ascenso };

        // Tope DANO_MAX (9999)
        const top = prepara('vado_ceniza', 'rey_ciego', 'acc.ascenso', 300, 3, 85);
        const hTop0 = top.hp;
        g.damageEnemy(top, 8000, 'crystal', undefined, false, { noCombo: true });
        const dTop = hTop0 - top.hp;

        // Antesala segura del Rey Ciego (pz > 11 en alto_sello) -> no cobra
        g.loadZone('alto_sello', 0, 15);
        p.equippedAccessory = 'acc.ascenso';
        game.monedas(300);
        p.inventory.quartz_dust = 3;
        const reyAnt = g.enemies.find((e) => e.arch.kind === 'rey_ciego');
        if (reyAnt) g.updateEnemies(0.05);
        const trasAnt = { hayRey: Boolean(reyAnt), coins: p.coins, dust: p.inventory.quartz_dust, ascenso: reyAnt?.ascenso ?? null };

        // Reintentar tras caer es otra pelea y cobra de nuevo
        const r1 = prepara('vado_ceniza', 'centinela', 'acc.ascenso', 300, 3, 28);
        mide(r1);
        const trasR1 = { coins: p.coins, dust: p.inventory.quartz_dust };
        // Simula reintento tras caer (misma secuencia de reintentoDerrota -> loadZone y nuevo combate)
        const r2 = prepara('vado_ceniza', 'centinela', 'acc.ascenso', p.coins, p.inventory.quartz_dust, 28);
        mide(r2);
        const trasR2 = { coins: p.coins, dust: p.inventory.quartz_dust, ascenso: r2.ascenso };

        g.closeMenu(false);
        return {
          dCSin, dCCon, trasC, dC2, dCSinMid, dCReMid, trasReMid, hpSinMid, maxSinMid,
          dSSin, dSCon, trasS,
          dESin, dECon, trasE,
          dMon, dMonRef, trasMon,
          dPol, trasPol,
          dMid0, dMid1, trasMid, dSig, trasSig,
          dTop, trasAnt, trasR1, trasR2,
        };
      } finally {
        Math.random = origRnd;
      }
    `);

    const cerca = (a, b, tol = 2) => Math.abs(a - b) <= tol;
    ok('custodio: cobra 100 m y 1 polvo, +40 % daño', r.trasC.coins === 150 && r.trasC.dust === 2 && r.trasC.ascenso === 'pagado' && cerca(r.dCCon / r.dCSin, 1.4, 0.05), { dCSin: r.dCSin, dCCon: r.dCCon, ratio: +(r.dCCon / r.dCSin).toFixed(3), trasC: r.trasC });
    ok('una vez por pelea (fase, equipo, pausa, quitar y poner)', r.trasReMid.coins === 150 && r.trasReMid.dust === 2 && r.dCSinMid === r.dCSin && r.dCReMid === r.dCCon && r.dC2 === r.dCCon && r.hpSinMid <= r.maxSinMid, { dC2: r.dC2, dCSinMid: r.dCSinMid, dCReMid: r.dCReMid, trasReMid: r.trasReMid });
    ok('subjefe: cobra 100 m y 1 polvo, +40 % daño', r.trasS.coins === 150 && r.trasS.dust === 2 && r.trasS.ascenso === 'pagado' && cerca(r.dSCon / r.dSSin, 1.4, 0.05), { dSSin: r.dSSin, dSCon: r.dSCon, ratio: +(r.dSCon / r.dSSin).toFixed(3), trasS: r.trasS });
    ok('enemigo común: no cobra ni da daño extra', r.trasE.coins === 250 && r.trasE.dust === 3 && r.trasE.ascenso === null && r.dESin === r.dECon, { dESin: r.dESin, dECon: r.dECon, trasE: r.trasE });
    ok('sin monedas suficientes: no gasta nada, sin daño extra, sí baja PV máx.', r.trasMon.coins === 99 && r.trasMon.dust === 5 && r.trasMon.ascenso === 'sin_pago' && r.dMon === r.dMonRef && r.trasMon.maxHp === Math.round(r.trasMon.baseMaxHp * 0.85), { dMon: r.dMon, dMonRef: r.dMonRef, trasMon: r.trasMon });
    ok('sin polvo de cuarzo: no gasta nada, sin daño extra, sí baja PV máx.', r.trasPol.coins === 500 && r.trasPol.dust === 0 && r.trasPol.ascenso === 'sin_pago' && r.dPol === r.dMonRef && r.trasPol.maxHp === Math.round(r.trasMon.baseMaxHp * 0.85), { dPol: r.dPol, dMonRef: r.dMonRef, trasPol: r.trasPol });
    ok('ponerlo a mitad de pelea no cobra ni da daño hasta la siguiente', r.dMid0 === r.dMid1 && r.trasMid.coins === 300 && r.trasMid.dust === 3 && r.trasMid.ascenso === 'omitido' && r.trasSig.coins === 200 && r.trasSig.dust === 2 && cerca(r.dSig / r.dMid0, 1.4, 0.05), { dMid0: r.dMid0, dMid1: r.dMid1, trasMid: r.trasMid, dSig: r.dSig, trasSig: r.trasSig });
    ok('respeta tope DANO_MAX (9999)', r.dTop === 9999, { dTop: r.dTop });
    ok('antesala segura del Rey Ciego no cobra antes de entrar en combate', r.trasAnt.coins === 300 && r.trasAnt.dust === 3 && r.trasAnt.ascenso === null, r.trasAnt);
    ok('reintentar tras caer cobra de nuevo (otra pelea)', r.trasR1.coins === 200 && r.trasR1.dust === 2 && r.trasR2.coins === 100 && r.trasR2.dust === 1 && r.trasR2.ascenso === 'pagado', { trasR1: r.trasR1, trasR2: r.trasR2 });
  }

  // 6. Boss Rush: NO cobra, pero SÍ aplica +40 % daño y -15 % PV máx.
  {
    const r = await J(`
      const origRnd = Math.random;
      Math.random = () => 0.99;
      try {
        if (!p.ownedEquipment.includes('acc.ascenso')) p.ownedEquipment.push('acc.ascenso');
        p.equippedAccessory = 'acc.ascenso';
        p.equippedArmor = 'armor.marked_rags';
        p.equippedWeapon = 'weapon.cracked_sword';
        game.nivel(40);
        game.monedas(150);
        p.inventory.quartz_dust = 2;
        p.endingReached = 'ending_ash';
        p.maxHp = 120 + 39 * 7;
        const baseMax = p.maxHp;
        // Simula entrada a Rush con daño con y sin accesorio
        g.rush = { i: 0, t: 0, tiempos: [], respiro: 0, partida: p, bolsas: [{ ...p.inventory }], hayPartida: true };
        g.loadZone('vado_ceniza', 0, 5.5);
        for (const e of g.enemies) e.dead = true;
        g.enemies = [];
        g.spawnEnemy('rush_boss', 'centinela', 0, 7);
        const b = g.enemies[0]; b.pasiva = false; b.invulnerable = false; b.cooldown = 99;
        p.equippedAccessory = 'acc.none';
        const h0 = b.hp; g.damageEnemy(b, 10, 'physical', undefined, false, { noCombo: true }); const dSin = h0 - b.hp;
        g.equipGear('acc.ascenso');
        const h1 = b.hp; g.damageEnemy(b, 10, 'physical', undefined, false, { noCombo: true }); const dCon = h1 - b.hp;
        const res = { dSin, dCon, coins: p.coins, dust: p.inventory.quartz_dust, maxHp: p.maxHp, esperadoMax: Math.round(baseMax * 0.85), ascenso: b.ascenso ?? null };
        g.rush = null;
        g.closeMenu(false);
        return res;
      } finally {
        Math.random = origRnd;
      }
    `);
    ok('Boss Rush: no cobra pero aplica +40 % daño y −15 % PV máx.',
      r.coins === 150 && r.dust === 2 && r.ascenso === null && Math.abs(r.dCon / r.dSin - 1.4) <= 0.05 && r.maxHp === r.esperadoMax,
      r);
  }

  // 7. Sala de práctica: NO cobra, pero SÍ aplica +40 % daño y -15 % PV máx.
  {
    const r = await J(`
      const origRnd = Math.random;
      Math.random = () => 0.99;
      try {
        if (!p.ownedEquipment.includes('acc.ascenso')) p.ownedEquipment.push('acc.ascenso');
        p.equippedAccessory = 'acc.none';
        p.equippedArmor = 'armor.marked_rags';
        p.equippedWeapon = 'weapon.cracked_sword';
        game.nivel(40);
        const baseMax = p.maxHp;
        game.monedas(150);
        p.inventory.quartz_dust = 2;
        g.loadZone('vado_ceniza', 0, 5.5);
        for (const e of g.enemies) e.dead = true;
        g.enemies = [];
        g.spawnEnemy('muneco_practica', 'errante', 2, 5.5);
        const m = g.enemies[0]; m.pasiva = true; m.hp = m.maxHp = 1e9;
        g.practica = { paso: 0, muneco: m, cuerpo: m.group, apartados: [], ocultos: [], panel: document.createElement('div'), reloj: 0, lanzo: -99, arma: '', golpe: 0, aparato: '', fin: 0 };
        const h0 = m.hp; g.damageEnemy(m, 10, 'physical', undefined, false, { noCombo: true }); const dSin = h0 - m.hp;
        g.equipGear('acc.ascenso');
        const h1 = m.hp; g.damageEnemy(m, 10, 'physical', undefined, false, { noCombo: true }); const dCon = h1 - m.hp;
        const res = { dSin, dCon, coins: p.coins, dust: p.inventory.quartz_dust, maxHp: p.maxHp, esperadoMax: Math.round(baseMax * 0.85), ascenso: m.ascenso ?? null };
        g.practica = null;
        g.closeMenu(false);
        return res;
      } finally {
        Math.random = origRnd;
      }
    `);
    ok('práctica: no cobra pero aplica +40 % daño y −15 % PV máx.',
      r.coins === 150 && r.dust === 2 && r.ascenso === null && Math.abs(r.dCon / r.dSin - 1.4) <= 0.05 && r.maxHp === r.esperadoMax,
      r);
  }

  // 8. Desync de monedas: p.coins >= 100 pero playerEconomy.coins < 100 no debe cobrar polvo ni activar pagado
  {
    const r = await J(`
      const origRnd = Math.random;
      Math.random = () => 0.99;
      try {
        if (!p.ownedEquipment.includes('acc.ascenso')) p.ownedEquipment.push('acc.ascenso');
        p.equippedAccessory = 'acc.ascenso';
        p.equippedArmor = 'armor.marked_rags';
        p.equippedWeapon = 'weapon.cracked_sword';
        game.nivel(40);
        game.monedas(50);
        // Desincronizar solo p.coins sin actualizar playerEconomy
        p.coins = 150;
        p.inventory.quartz_dust = 2;
        g.rush = null;
        g.practica = null;
        g.loadZone('vega_cuarzo', 0, 5.5);
        for (const e of g.enemies) e.dead = true;
        g.enemies = [];
        g.spawnEnemy('desync_boss', 'centinela', 0, 7);
        const b = g.enemies[0]; b.pasiva = false; b.invulnerable = false; b.cooldown = 99;
        g.damageEnemy(b, 10, 'physical', undefined, false, { noCombo: true });
        return { ascenso: b.ascenso ?? null, dust: p.inventory.quartz_dust, coins: p.coins };
      } finally {
        Math.random = origRnd;
      }
    `);
    ok('Ascenso: si removeCoins falla por desincronización, no cobra polvo ni marca pagado',
      r.ascenso === 'sin_pago' && r.dust === 2 && r.coins === 150,
      r);
  }

  // 9. Sable de Veta Honda (weapon.deep_vein_saber) se trata como elemento 'noche'
  {
    const r = await J(`
      const origRnd = Math.random;
      Math.random = () => 0.99;
      try {
        p.equippedAccessory = 'acc.none';
        p.equippedArmor = 'armor.marked_rags';
        if (!p.unlockedWeapons.includes('weapon.deep_vein_saber')) p.unlockedWeapons.push('weapon.deep_vein_saber');
        p.equippedWeapon = 'weapon.cracked_sword';
        g.loadZone('vega_cuarzo', 0, 5.5);
        for (const e of g.enemies) e.dead = true;
        g.enemies = [];
        g.spawnEnemy('saber_boss', 'centinela', 0, 7);
        const b = g.enemies[0]; b.pasiva = false; b.invulnerable = false; b.cooldown = 99; b.phase = 3; b.hp = b.maxHp = 1e6;
        g.stepSimulation(0.016);
        const h0 = b.hp; g.damageEnemy(b, 100, 'physical', undefined, false, { noCombo: true }); const dAcero = h0 - b.hp;
        p.equippedWeapon = 'weapon.deep_vein_saber';
        g.hitstopTimer = 0;
        g.stepSimulation(0.016);
        const colorSable = getComputedStyle(document.getElementById('aro')).getPropertyValue('--c').trim();
        const h1 = b.hp; g.damageEnemy(b, 100, 'physical', undefined, false, { noCombo: true }); const dSable = h1 - b.hp;
        return { dAcero, dSable, ratio: +(dSable / Math.max(1, dAcero)).toFixed(3), colorSable };
      } finally {
        Math.random = origRnd;
      }
    `);
    ok('weapon.deep_vein_saber usa elemento noche (color #a968ff y 0.6x en fase III)',
      r.dSable < r.dAcero && Math.abs(r.ratio - 0.667) <= 0.08 && r.colorSable.toLowerCase() === '#a968ff',
      r);
  }

  ok('sin errores de consola', !logs.length, [...new Set(logs)].slice(0, 5));
  console.log(`RESULTADO ascenso: ${fallos} fallos`);
} catch (e) {
  fallos++;
  console.log('ERROR', e.stack || e.message);
} finally {
  try { ch.kill(); srv.kill(); await w(350); limpiarPerfil(); } catch {}
  process.exit(fallos || logs.length ? 1 : 0);
}
