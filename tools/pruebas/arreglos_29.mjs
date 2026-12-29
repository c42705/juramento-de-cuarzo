// Prueba de regresión de los 7 fallos técnicos del encargo 77 (A1-A3, B4-B7).
// Cada caso debe fallar con el código anterior y pasar tras los arreglos.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/arreglos_29.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import path from 'path';

const R = path.resolve(import.meta.dirname, '../..');
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 8900 + (process.pid % 180);
const PD = PW + 300;
const perfil = crearPerfil();

const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', [
  '--headless=new',
  `--remote-debugging-port=${PD}`,
  `--user-data-dir=${perfil}`,
  '--window-size=1280,720',
  '--mute-audio',
  '--no-first-run',
  '--ignore-gpu-blocklist',
  '--use-angle=gl',
  'about:blank',
], { stdio: 'ignore' });
registrarNavegador(ch);

let id = 0;
let fallos = 0;
const pend = {};
const logs = [];
const ok = (titulo, bien, detalle) => {
  if (!bien) fallos++;
  console.log(`[${bien ? ' ok ' : 'FALLO'}] ${titulo} -> ${typeof detalle === 'string' ? detalle : JSON.stringify(detalle)}`);
};

try {
  let t;
  for (let i = 0; i < 80 && !t; i++) {
    await w(200);
    try {
      t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type === 'page');
    } catch {}
  }
  if (!t) throw new Error('Chrome CDP no respondió');
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => {
    pend[++id] = r;
    ws.send(JSON.stringify({ id, method, params }));
  });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) pend[d.id]?.(d);
    else if (d.method === 'Runtime.exceptionThrown') {
      logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260));
    }
  };
  const ev = async (e) => {
    const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) {
      throw new Error('EXC: ' + r.result.exceptionDetails.exception?.description?.slice(0, 300));
    }
    return r.result.result?.value;
  };
  const carga = async (selector = '#btn-start') => {
    await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
    for (let i = 0; i < 120; i++) {
      await w(200);
      if (await ev(`!!window.game&&!!document.querySelector('${selector}')?.offsetParent`)) break;
    }
    await ev(`document.querySelector('${selector}').click()`);
    for (let i = 0; i < 60 && (await ev('game.state.screen')) === 'title'; i++) await w(200);
    await w(500);
    await ev(`(()=>{const g=game.interno;if(g.screen==='dialogue')g.closeDialogue(false);g.screen='playing';return true;})()`);
  };

  await c('Runtime.enable');
  await c('Page.enable');
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await c('Page.addScriptToEvaluateOnNewDocument', {
    source: `navigator.getGamepads=()=>[];try{localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}`,
  });

  await carga('#btn-start');

  // A1: Partida vieja con discoveredRecipes ya creado y los 6 cofres nuevos abiertos recibe sus 6 recetas.
  const cofresA1 = await ev(`(()=>{
    const g = game.interno;
    const objetivos = [
      ['bosque_petrificado', 0],
      ['bosque_petrificado', 1],
      ['minas_cuarzo', 0],
      ['minas_cuarzo', 1],
      ['minas_cuarzo', 2],
      ['cumbres_heladas', 1],
    ];
    const claves = [];
    for (const [zona, idx] of objetivos) {
      g.loadZone(zona, 0, 0);
      const cs = g.currentZone.mazmorra.piezas.filter(p => p.tipo === 'c' || p.tipo === 'h').sort((a, b) => (a.celdas[0][1] - b.celdas[0][1]) || (a.celdas[0][0] - b.celdas[0][0]));
      if (cs[idx]) claves.push(zona + ':' + cs[idx].id);
    }
    const base = JSON.parse(JSON.stringify(g.snapshotProgress()));
    base.zone = 'vado_ceniza';
    base.playerX = 0; base.playerZ = 5.5;
    base.mazmorras = claves;
    base.discoveredRecipes = ['craft_potion_major_t1'];
    g.screen = 'title';
    localStorage.setItem('juramento_cuarzo_save_v1', JSON.stringify(base));
    return claves;
  })()`);
  await carga('#btn-continue');
  const esperadasA1 = ['craft_gray_resin_blade', 'craft_dull_amber_seal', 'craft_deep_vein_saber', 'craft_gallery_plates', 'craft_geode_lens', 'craft_bell_mail'];
  const a1Res = await ev(`(()=>{
    const r = game.interno.progress.discoveredRecipes;
    const exp = ${JSON.stringify(esperadasA1)};
    return { faltan: exp.filter(id => !r.includes(id)), total: r.length };
  })()`);
  ok('A1: partidas viejas que ya abrieron cofres reciben las 6 recetas nuevas', cofresA1.length === 6 && a1Res.faltan.length === 0, { cofresA1, ...a1Res });

  // Helper de lectura del minimapa (tras la recarga de A1)
  await ev(`(()=>{
    window._mmSample = (wx, wz, r = 6) => {
      const g = game.interno, z = g.currentZone, cv = document.querySelector('#minimapa canvas');
      if (!cv || !z) return { cofres: 0, jefes: 0, suelo: 0 };
      const ctx = cv.getContext('2d');
      const rect = cv.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(80, Math.round(rect.width || 164));
      const h = Math.max(56, Math.round(rect.height || 104));
      const b = z.bounds, pad = 10;
      const esc = Math.min((w - pad * 2) / Math.max(1, b.maxX - b.minX), (h - pad * 2) / Math.max(1, b.maxZ - b.minZ));
      const ox = w * 0.5 - ((b.minX + b.maxX) * 0.5) * esc;
      const oz = h * 0.5 - ((b.minZ + b.maxZ) * 0.5) * esc;
      const cx = Math.round((ox + wx * esc) * dpr);
      const cz = Math.round((oz + wz * esc) * dpr);
      const R = Math.max(2, Math.round(r * dpr));
      const x0 = Math.max(0, cx - R), y0 = Math.max(0, cz - R);
      const x1 = Math.min(cv.width, cx + R), y1 = Math.min(cv.height, cz + R);
      const d = ctx.getImageData(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)).data;
      let cofres = 0, jefes = 0, suelo = 0;
      for (let i = 0; i < d.length; i += 4) {
        const Rr = d[i], G = d[i+1], B = d[i+2], A = d[i+3];
        if (A > 180 && ((Rr > 190 && G > 140 && B < 120) || (Rr > 235 && G > 220 && B > 165))) cofres++;
        if (A > 180 && Rr > 185 && G < 125 && B < 115) jefes++;
        if (A > 20 && Rr > 150 && G > 140 && B > 110 && A < 120) suelo++;
      }
      return { cofres, jefes, suelo };
    };
  })()`);

  // A2: Minimapa oculta jefes lejanos (no pasivos) y salas/cofres secretos tras x/X/V/h hasta descubrirse.
  const a2Jefe = await ev(`(()=>{
    const g = game.interno;
    g.progress.bossesDefeated.maren = false;
    g.progress.jefesVistos = [];
    // Lejos de Maren y fuera de su aggroRange (19.5)
    g.loadZone('sima_cuarzo', 16, 16);
    g.screen = 'playing';
    g.stepSimulation(0.016);
    const lejosVisto = (g.progress.jefesVistos || []).includes('maren');
    const jefe = g.enemies.find(e => e.arch.kind === 'maren');
    const lejosPx = jefe ? _mmSample(jefe.x, jefe.z, 7).jefes : -1;
    // Ahora se acerca a la vista de Maren
    if (jefe) { g.playerGroup.position.set(jefe.x + 6, 0, jefe.z); g.stepSimulation(0.016); }
    const cercaVisto = (g.progress.jefesVistos || []).includes('maren');
    return { lejosVisto, lejosPx, cercaVisto, dist: jefe ? Math.round(Math.hypot(jefe.x - 16, jefe.z - 16)) : -1 };
  })()`);
  await w(260);
  await ev(`game.interno.stepSimulation(0.016)`);
  const a2Sub = await ev(`(()=>{
    const g = game.interno;
    g.progress.subjefesVencidos.garza = false;
    g.progress.jefesVistos = [];
    g.loadZone('balsa_hundida', 0, 16);
    g.screen = 'playing';
    g.stepSimulation(0.016);
    const lejosVisto = (g.progress.jefesVistos || []).includes('garza_blanca');
    const sub = g.enemies.find(e => e.esSubjefe);
    if (sub) { g.playerGroup.position.set(sub.x, 0, sub.z + 6); g.stepSimulation(0.016); }
    const cercaVisto = (g.progress.jefesVistos || []).includes('garza_blanca');
    return { lejosVisto, cercaVisto, dist: sub ? Math.round(Math.hypot(sub.x, sub.z - 16)) : -1 };
  })()`);
  await w(260);
  await ev(`game.interno.stepSimulation(0.016)`);
  const a2Cent = await ev(`(()=>{
    const g = game.interno;
    g.progress.bossesDefeated.centinela = false;
    g.progress.barreraVegaAbierta = false;
    g.progress.centinelaEnfurecido = false;
    g.progress.jefesVistos = [];
    g.loadZone('vega_cuarzo', 0, -16.5);
    g.screen = 'playing';
    g.stepSimulation(0.016);
    return { vistoDesdeNorte: (g.progress.jefesVistos || []).includes('centinela') };
  })()`);
  const a2Minas = await ev(`(()=>{
    const g = game.interno;
    g.progress.mazmorras = [];
    g.mazSesion.rotos.clear();
    g.loadZone('minas_cuarzo', 0, 18);
    g.screen = 'playing';
    const piezas = g.currentZone.mazmorra.piezas;
    const tapon = piezas.find(p => p.tipo === 'X');
    const roca = piezas.find(p => p.tipo === 'V');
    const cofreTapon = piezas.find(p => p.tipo === 'c' && p.celdas[0][0] === 1 && p.celdas[0][1] === 12);
    const cofreRoca = piezas.find(p => p.tipo === 'c' && p.celdas[0][0] === 17 && p.celdas[0][1] === 19);
    g.stepSimulation(0.016);
    const antes = {
      tapon: _mmSample(cofreTapon.x, cofreTapon.z, 6).cofres,
      roca: _mmSample(cofreRoca.x, cofreRoca.z, 6).cofres,
    };
    tapon.hecha = true; roca.hecha = true;
    g.progress.mazmorras.push('minas_cuarzo:' + tapon.id, 'minas_cuarzo:' + roca.id);
    return { antes, ids: [tapon.id, roca.id], cX: [cofreTapon.x, cofreTapon.z], cV: [cofreRoca.x, cofreRoca.z] };
  })()`);
  await w(260);
  await ev(`game.interno.stepSimulation(0.016)`);
  const a2MinasDesp = await ev(`({
    tapon: _mmSample(${a2Minas.cX[0]}, ${a2Minas.cX[1]}, 6).cofres,
    roca: _mmSample(${a2Minas.cV[0]}, ${a2Minas.cV[1]}, 6).cofres,
  })`);
  const a2Hielo = await ev(`(()=>{
    const g = game.interno;
    g.progress.mazmorras = [];
    g.loadZone('cumbres_heladas', 0, 18);
    g.screen = 'playing';
    const hielo = g.currentZone.mazmorra.piezas.find(p => p.tipo === 'h');
    g.stepSimulation(0.016);
    const antes = _mmSample(hielo.x, hielo.z, 6).cofres;
    hielo.tipo = 'c';
    return { antes, x: hielo.x, z: hielo.z };
  })()`);
  await w(260);
  await ev(`game.interno.stepSimulation(0.016)`);
  const a2HieloDesp = await ev(`_mmSample(${a2Hielo.x}, ${a2Hielo.z}, 6).cofres`);
  const a2Cripta = await ev(`(()=>{
    const g = game.interno;
    g.progress.mazmorras = [];
    g.mazSesion.rotos.clear();
    g.loadZone('cripta_ceniza', 0, 8);
    g.screen = 'playing';
    const muro = g.currentZone.mazmorra.piezas.find(p => p.tipo === 'x' && p.celdas[0][0] === 18);
    const cofreSec = g.currentZone.mazmorra.piezas.find(p => p.tipo === 'c' && p.celdas[0][0] === 17 && p.celdas[0][1] === 3);
    g.stepSimulation(0.016);
    const antes = _mmSample(cofreSec.x, cofreSec.z, 6).cofres;
    muro.hecha = true;
    return { antes, x: cofreSec.x, z: cofreSec.z };
  })()`);
  await w(260);
  await ev(`game.interno.stepSimulation(0.016)`);
  const a2CriptaDesp = await ev(`_mmSample(${a2Cripta.x}, ${a2Cripta.z}, 6).cofres`);
  ok(
    'A2: minimapa oculta jefes lejanos y cofres secretos tras x/X/V/h hasta descubrirlos',
    !a2Jefe.lejosVisto &&
      a2Jefe.lejosPx === 0 &&
      a2Jefe.cercaVisto &&
      !a2Sub.lejosVisto &&
      a2Sub.cercaVisto &&
      !a2Cent.vistoDesdeNorte &&
      a2Minas.antes.tapon === 0 &&
      a2Minas.antes.roca === 0 &&
      a2MinasDesp.tapon > 0 &&
      a2MinasDesp.roca > 0 &&
      a2Hielo.antes === 0 &&
      a2HieloDesp > 0 &&
      a2Cripta.antes === 0 &&
      a2CriptaDesp > 0,
    { a2Jefe, a2Sub, a2Cent, minasAntes: a2Minas.antes, minasDesp: a2MinasDesp, hielo: [a2Hielo.antes, a2HieloDesp], cripta: [a2Cripta.antes, a2CriptaDesp] }
  );

  // A3: Abrir menú/diálogo/tienda o pulsar teclas durante oscurecimiento no viaja por detrás.
  const a3Res = await ev(`(async () => {
    const g = game.interno;
    g.loadZone('vado_ceniza', 0, -17);
    g.screen = 'playing';
    for (let i = 0; i < 40 && document.getElementById('fundido-zona')?.dataset?.fase !== 'reposo'; i++) {
      await new Promise(r => setTimeout(r, 25));
    }
    const portal = g.currentZone.portals.find(p => p.targetZone === 'prados_ceniza');
    g.playerGroup.position.set(portal.x, 0, portal.z);
    g.updateProximityPrompts();
    g.nearestInteractAction?.();
    await new Promise(r => setTimeout(r, 50));
    const fase = document.getElementById('fundido-zona')?.dataset?.fase;
    // Intentar abrir menú con teclado durante oscurecimiento
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM', bubbles: true }));
    const screenTrasTecla = g.screen;
    // Intentar abrir tienda/diálogo/menú por llamada directa también
    g.openMenu?.();
    const screenTrasMenu = g.screen;
    g.openShop?.('shop_vado');
    const screenTrasShop = g.screen;
    g.openDialogue?.('vado_elder');
    const screenTrasDlg = g.screen;
    // Simular que la pantalla igual pasó a 'menu' (defensa en sigue())
    g.screen = 'menu';
    await new Promise(r => setTimeout(r, 520));
    const zonaTrasMenu = g.currentZone.id;
    g.screen = 'playing';
    return { fase, screenTrasTecla, screenTrasMenu, screenTrasShop, screenTrasDlg, zonaTrasMenu };
  })()`);
  ok(
    'A3: bloquea entrada durante oscurecimiento y no viaja con menú abierto',
    a3Res.fase === 'salir' &&
      a3Res.screenTrasTecla === 'playing' &&
      a3Res.screenTrasMenu === 'playing' &&
      a3Res.screenTrasShop === 'playing' &&
      a3Res.screenTrasDlg === 'playing' &&
      a3Res.zonaTrasMenu === 'vado_ceniza',
    a3Res
  );

  // B4: Tras Final I (marca:rito_pagado) y Continuar, el altar no vuelve a cobrar 5.000.
  const b4Res = await ev(`(()=>{
    const g = game.interno, p = g.progress;
    p.millToll = 'paid';
    p.coins = 6000;
    p.worldTimeHours = 22;
    p.pozoForzado = false;
    p.barreraVegaAbierta = true;
    p.subjefesVencidos = { garza: true, mastin: true, confesor: true, viejo: true, perforador: true, juez: true };
    p.bossesDefeated = { centinela: true, maren: true, rey_ciego: true };
    p.unlockedWeapons = ['weapon.sun_edge', 'weapon.frost_fang', 'weapon.night_verdict'];
    p.marcas = ['pagina_leida', 'rito_pagado'];
    p.endingReached = 'ending_shatter';
    if (g.activeDialogueId) g.closeDialogue(false);
    g.screen = 'playing';
    g.openDialogue('altar_ready');
    const vis = [...g.hud.dlgVisibleChoices];
    const tieneCobro = vis.includes(0);
    g.handleDialogueChoice(1);
    const res = { tieneCobro, vis, coins: p.coins, ending: p.endingReached };
    g.hud.showEnding(null, p.score);
    g.screen = 'playing';
    return res;
  })()`);
  ok('B4: con rito_pagado el altar no ofrece volver a pagar 5.000 y conserva Final I', !b4Res.tieneCobro && b4Res.coins === 6000 && b4Res.ending === 'ending_shatter', b4Res);

  // B5: La Abadesa no dice que ya tienes la mitad de Maren si sigue en el suelo.
  const b5Res = await ev(`(()=>{
    const g = game.interno, p = g.progress;
    p.bossesDefeated = { centinela: true, maren: true, rey_ciego: false };
    p.pendingBossDrops = [{ id: 'drop_maren', custodian: 'maren', zone: 'sima_cuarzo', x: 0, z: 0, label: 'x', colorHex: 0, itemIds: ['shard_half_maren'] }];
    p.inventory.shard_half_maren = 0;
    p.inventory.shard_half_abadesa = 0;
    p.inventory.crystal_shard_main = 0;
    p.marcas = ['abadesa_conocida', 'velas_pedidas', 'vela_oeste', 'vela_este', 'vela_sur', 'velas_todas'];
    p.misionesHechas = (p.misionesHechas || []).filter(m => m !== 'sq_velas');
    g.loadZone('vega_cuarzo', 3, -15);
    g.screen = 'playing';
    const aba1 = g.currentZone.interactables.find(i => i.id === 'abadesa_vega');
    g.openDialogue(aba1.dialogueId);
    const enEntrega = g.activeDialogueId;
    const visEntrega = [...g.hud.dlgVisibleChoices];
    // Recibe su mitad (no tiene shard_half_maren porque sigue en el suelo)
    const idxRecibir = visEntrega.find(i => (g.hud.dlgChoices?.children?.length ?? 0) > 0 && i <= 1);
    g.handleDialogueChoice(idxRecibir ?? 0);
    const trasRecibir = g.activeDialogueId;
    g.handleDialogueChoice(0);
    const trasPistas = g.activeDialogueId;
    g.closeDialogue(false);
    // Volver a hablar con la Abadesa (velas_hechas + abadesa_esquirla + vencido:maren sin shard_half_maren)
    g.refreshQuestMarkers?.();
    const aba2 = g.currentZone.interactables.find(i => i.id === 'abadesa_vega');
    const volverHablar = aba2.dialogueId;
    return { enEntrega, trasRecibir, trasPistas, volverHablar };
  })()`);
  ok(
    'B5: la Abadesa no dice que tienes la mitad de Maren si sigue en el suelo',
    b5Res.trasRecibir === 'abadesa_reliquia' && b5Res.trasPistas === 'abadesa_pistas_maren' && b5Res.volverHablar === 'abadesa_pistas_maren',
    b5Res
  );

  // B6: mq_rey_ciego no se activa sin la Esquirla del Sello.
  const b6Res = await ev(`(()=>{
    const g = game.interno, p = g.progress;
    p.bossesDefeated = { centinela: true, maren: true, rey_ciego: false };
    p.inventory.crystal_shard_main = 0;
    p.inventory.shard_half_maren = 0;
    p.inventory.shard_half_abadesa = 0;
    p.discoveredRooms = ['vado_ceniza', 'vega_cuarzo', 'sima_cuarzo'];
    p.marcas = ['puesta_bosque', 'puesta_minas', 'puesta_cumbres'];
    p.misionPasos = {};
    p.misionesHechas = [];
    p.activeMainQuestId = null;
    p.prioritizedQuestId = null;
    g.loadZone('vega_cuarzo', 0, 12);
    g.screen = 'playing';
    g.refreshQuestMarkers?.();
    const sinEsquirla = g.progress.activeMainQuestId;
    const estaEnListaSin = [...document.querySelectorAll('#menu-list .rpg-item')].length >= 0;
    g.openMenu('journal');
    const sinEnMenu = g.hud.menuEntries.some(e => e.id === 'quest_mq_rey_ciego');
    g.closeMenu(false);
    p.inventory.crystal_shard_main = 1;
    g.refreshQuestMarkers?.();
    g.openMenu('journal');
    const conEnMenu = g.hud.menuEntries.some(e => e.id === 'quest_mq_rey_ciego');
    g.closeMenu(false);
    return { sinEsquirla, sinEnMenu, conEnMenu };
  })()`);
  ok('B6: mq_rey_ciego solo se activa con crystal_shard_main', !b6Res.sinEnMenu && b6Res.conEnMenu, b6Res);

  // B7: El Ascua en el Altar Helado revive ahí mismo y conserva braseros y oleada.
  const b7Res = await ev(`(async () => {
    const g = game.interno, p = g.progress;
    p.unlockedWeapons = p.unlockedWeapons.filter(w => w !== 'weapon.frost_fang');
    p.mazmorras = p.mazmorras.filter(m => !m.startsWith('altar_helado'));
    g.loadZone('altar_helado', 0, 17);
    g.screen = 'playing';
    // Encender todos los braseros del puzle con fuego para iniciar la oleada 1
    const puzle = g.currentZone.mazmorra.piezas.filter(q => q.tipo === 'i' && !q.parte?.userData?.entrada);
    g.altar.llama = 6;
    for (const q of puzle) {
      g.playerGroup.position.set(q.x, 0, q.z);
      g.updateProximityPrompts();
      g.nearestInteractAction?.();
      g.altar.llama = 6;
    }
    const oleadaAntes = g.altar.oleada;
    const encAntes = g.altar.encendidos;
    const enemAntes = g.enemies.filter(e => !e.dead && e.id.startsWith('altar_oleada_')).length;
    // Llevar a Sela a una posición distinta de la entrada y matarla con 1 Ascua
    g.playerGroup.position.set(3.5, 0, -2.5);
    p.inventory.resurrection_ember = 1;
    p.hp = 10;
    g.invulnTimer = 0; g.parryWindowTimer = 0; g.blockActive = false; g.caidaMuerte = 0;
    g.damagePlayer(99999, undefined, 0, 0, undefined, true);
    game.sim(2.2);
    const oleadaEnCaida = g.altar.oleada;
    const encEnCaida = g.altar.encendidos;
    // showOpciones ignora clics los primeros 500 ms para no consumir el golpe de la muerte
    await new Promise(r => setTimeout(r, 600));
    const btns = [...document.querySelectorAll('#ending-body button')].filter(b => /ascua|ember/i.test(b.textContent || ''));
    btns[0]?.click();
    game.sim(3.2);
    const pos = [g.playerGroup.position.x, g.playerGroup.position.z];
    return {
      oleadaAntes, encAntes, enemAntes,
      oleadaEnCaida, encEnCaida,
      oleadaDesp: g.altar.oleada,
      encDesp: g.altar.encendidos,
      enemDesp: g.enemies.filter(e => !e.dead && e.id.startsWith('altar_oleada_')).length,
      pos,
      distEntrada: Math.round(Math.hypot(pos[0], pos[1] - 17) * 10) / 10,
      distMuerte: Math.round(Math.hypot(pos[0] - 3.5, pos[1] + 2.5) * 10) / 10,
      ascuaBtn: btns.length,
      screen: g.screen,
      embersLeft: p.inventory.resurrection_ember,
    };
  })()`);
  ok(
    'B7: el Ascua en el Altar Helado revive ahí mismo y conserva braseros y oleada',
    b7Res.oleadaAntes === 1 &&
      b7Res.encAntes >= 4 &&
      b7Res.oleadaDesp === b7Res.oleadaAntes &&
      b7Res.encDesp === b7Res.encAntes &&
      b7Res.enemDesp === b7Res.enemAntes &&
      b7Res.distMuerte < 2 &&
      b7Res.distEntrada > 10 &&
      b7Res.screen === 'playing' &&
      b7Res.embersLeft === 0,
    b7Res
  );

  console.log('errores del juego:', JSON.stringify(logs));
  console.log('RESULTADO arreglos_29:', fallos, 'fallos');
} catch (e) {
  fallos++;
  console.log('ERROR', e.message);
} finally {
  ch.kill();
  srv.kill();
  await w(300);
  try { limpiarPerfil(); } catch {}
  process.exit(fallos ? 1 : 0);
}
