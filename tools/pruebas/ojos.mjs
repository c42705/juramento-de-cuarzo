// Prueba de «Ojos Abiertos» (premio del Rey Ciego), 5.º segmento de ATB y VALID_ZONES en todas las zonas.
// Uso: PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/ojos.mjs
// Capturas del aro con 4 y 5 segmentos en .pruebas/ojos/
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { buildSync } from 'esbuild';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const R = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(R, '.pruebas/ojos');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 9100 + (process.pid % 200);
const PD = PW + 300;
const perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn(
  'google-chrome',
  [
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
  ],
  { stdio: 'ignore' }
);
registrarNavegador(ch);

let id = 0;
let bien = 0;
let mal = 0;
let roto = '';
const pend = {};
const logs = [];
const ok = (cond, que, dato = '') => {
  cond ? bien++ : mal++;
  console.log(cond ? ' bien ' : ' FALLO', que, dato === '' ? '' : typeof dato === 'string' ? dato : JSON.stringify(dato));
};

const ZONAS_REAL = Object.keys(JSON.parse(fs.readFileSync(path.join(R, 'contenido/zonas.json'), 'utf8')));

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
  const c = (method, params = {}) =>
    new Promise((r) => {
      pend[++id] = r;
      ws.send(JSON.stringify({ id, method, params }));
    });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) pend[d.id]?.(d);
    else if (d.method === 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260));
  };
  const ev = async (e) => {
    const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) {
      throw new Error(`${e.slice(0, 120)} -> ${r.result.exceptionDetails.exception?.description?.slice(0, 300)}`);
    }
    return r.result.result?.value;
  };
  const J = async (e) => JSON.parse(await ev(`(async () => JSON.stringify(await (${e})))()`));

  await c('Runtime.enable');
  await c('Page.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', {
    source: `navigator.getGamepads=()=>[];try{localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}`,
  });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  const pagina = process.env.PAGINA ?? '.pruebas/lead.html';
  const abrir = async (btn = '#btn-start') => {
    await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${pagina}` });
    for (let i = 0; i < 160; i++) {
      await w(150);
      if (await ev(`!!window.game&&!!document.querySelector('${btn}')?.offsetParent`)) break;
    }
    await ev(`document.querySelector('${btn}').click()`);
    for (let i = 0; i < 80 && (await ev('game.state.screen')) === 'title'; i++) await w(150);
    await w(300);
    await ev(`(()=>{const g=game.interno;if(g.screen!=='playing'){g.closeDialogue?.(true);g.closeMenu?.(false);g.screen='playing';g.updateTouchControls?.();}})()`);
    await w(150);
  };

  const captura = async (nombre, clip) => {
    await ev(`(()=>{const g=game.interno;g.loop=()=>{};while(g.hud.isAcquisitionPopupOpen())g.hud.dismissAcquisitionPopup();g.postfx.composer.render();})()`);
    await w(350);
    const params = { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) };
    const data = (await c('Page.captureScreenshot', params)).result.data;
    fs.writeFileSync(path.join(OUT, nombre), Buffer.from(data, 'base64'));
  };

  await abrir('#btn-start');

  // 1a. Prueba directa de loadProgress() para TODAS las zonas de contenido/zonas.json
  const storageJs = buildSync({ entryPoints: ['src/systems/storage.ts'], bundle: true, write: false, format: 'esm' }).outputFiles[0].text;
  const mockMem = new Map();
  globalThis.localStorage = {
    getItem: (k) => mockMem.get(k) ?? null,
    setItem: (k, v) => mockMem.set(k, String(v)),
    removeItem: (k) => mockMem.delete(k),
    clear: () => mockMem.clear(),
  };
  const ST = await import('data:text/javascript;base64,' + Buffer.from(storageJs).toString('base64'));
  const zonasMalas = [];
  for (const z of ZONAS_REAL) {
    mockMem.set('juramento_cuarzo_save_v1', JSON.stringify({ zone: z, discoveredRooms: [z], escala: 99 }));
    const res = await ST.loadProgress();
    if (!res.hasSave || res.data.zone !== z || !res.data.discoveredRooms.includes(z)) zonasMalas.push([z, res.data.zone]);
  }
  ok(
    ['raiz_padre', 'veta_madre', 'campanario_viento'].every((z) => ZONAS_REAL.includes(z)) &&
      ZONAS_REAL.length === ST.VALID_ZONES.length &&
      zonasMalas.length === 0,
    `VALID_ZONES derivado de zonas.json conserva las ${ZONAS_REAL.length} zonas al cargar`,
    { total: ZONAS_REAL.length, validLen: ST.VALID_ZONES.length, zonasMalas }
  );

  // 1b. Prueba en navegador real (recargando la pagina) para las tres salas nuevas
  const nuevasMalas = [];
  for (const z of ['raiz_padre', 'veta_madre', 'campanario_viento']) {
    await ev(`(()=>{const g=game.interno;const s={...g.snapshotProgress(),zone:'${z}',discoveredRooms:['vado_ceniza','${z}']};g.screen='title';localStorage.setItem('juramento_cuarzo_save_v1',JSON.stringify(s));})()`);
    await abrir('#btn-continue');
    const quedo = await ev('game.interno.progress.zone');
    if (quedo !== z) nuevasMalas.push([z, quedo]);
  }
  ok(nuevasMalas.length === 0, 'en navegador real, recargar en raiz_padre, veta_madre y campanario_viento conserva la sala', nuevasMalas);

  // Reinicia a una partida limpia en alto_sello con 3 equipos para probar todo el flujo
  await ev(`(async () => {
    localStorage.removeItem('juramento_cuarzo_save_v1');
    const g = game.interno;
    g.loop = () => {};
    await g.startGame(true);
    g.closeDialogue?.(true);
    g.closeMenu?.(false);
    g.screen = 'playing';
    const p = g.progress;
    p.tutorialArmas = true;
    p.unlockedWeapons = ['weapon.sun_edge', 'weapon.frost_fang', 'weapon.night_verdict'];
    p.bossesDefeated = { centinela: true, maren: true, rey_ciego: false };
    p.equipos = [
      { arma: 'weapon.sun_edge', habilidades: ['ember', 'inferno_wave', 'mend', 'guard_break'], atb: 3.5 },
      { arma: 'weapon.frost_fang', habilidades: ['frost_ring', 'ice_wall', 'mend', 'shock_burst'], atb: 3.6 },
      { arma: 'weapon.night_verdict', habilidades: ['night_veil', 'abyssal_eclipse', 'mend', 'crystal_judgment'], atb: 4.0 },
    ];
    p.equipoActivo = 0;
    p.equippedWeapon = 'weapon.sun_edge';
    p.equippedSpells = [...p.equipos[0].habilidades];
    p.atb = 3.5;
    game.nivel(80);
    p.xp = 10;
    p.ojosAbiertos = false;
    p.ojosAbiertosNiveles = false;
    g.loadZone('alto_sello', 0, 12);
    g.enemies.forEach((e) => { e.dead = true; e.group.visible = false; });
    g.enemies.length = 0;
    g.spawnEnemy('ojos_dummy', 'errante', 0, 8);
    g.enemies[0].cooldown = 99;
    g.enemies[0].specialCooldown = 99;
    g.hud.updateHud(p, [], false, 0, null, true, null, { timeText: '12:00', phaseLabel: 'Día', weatherLabel: 'Despejado', isNight: false, weather: 'despejado' }, 'none', 0, 0);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  })()`);

  // 2. Sin premio: 4 segmentos en el aro, maxAtb === 4, sin entrada en Atributos
  const sinPremio = await J(`(() => {
    const g = game.interno, p = g.progress;
    g.openMenu('attributes');
    const enAtributos = g.hud.menuEntries.some((e) => e.id === 'attr_ojos_abiertos');
    g.closeMenu(false);
    g.screen = 'playing';
    g.hud.updateHud(p, [], false, 0, null, true, null, { timeText: '12:00', phaseLabel: 'Día', weatherLabel: 'Despejado', isNight: false, weather: 'despejado' }, 'none', 0, 0);
    const svg = document.querySelector('#aro svg.barras');
    return {
      ojos: Boolean(p.ojosAbiertos),
      maxAtb: g.maxAtb,
      stateMaxAtb: game.state.maxAtb,
      huecos: svg.querySelectorAll('.g0 .hueco').length,
      llenas: [0, 1, 2].map((k) => svg.querySelectorAll('.g' + k + ' .llena').length),
      enAtributos,
    };
  })()`);
  ok(
    !sinPremio.ojos &&
      sinPremio.maxAtb === 4 &&
      sinPremio.stateMaxAtb === 4 &&
      sinPremio.huecos === 4 &&
      sinPremio.llenas.every((n) => n === 4) &&
      !sinPremio.enAtributos,
    'sin premio: maxAtb=4, aro con 4 arcos en los 3 anillos y sin entrada en Atributos',
    sinPremio
  );

  // Captura con 4 segmentos (pantalla y recorte del aro)
  await ev(`(() => {
    const g = game.interno, p = g.progress;
    p.atb = 4; p.equipos[0].atb = 4; p.equipos[1].atb = 3.2; p.equipos[2].atb = 2.4;
    g.hud.updateHud(p, [], false, 0, null, true, null, { timeText: '12:00', phaseLabel: 'Día', weatherLabel: 'Despejado', isNight: false, weather: 'despejado' }, 'none', 0, 0);
  })()`);
  await w(150);
  const clipAro = await J(`(() => { const r = document.getElementById('aro').getBoundingClientRect(); return { x: Math.max(0, Math.floor(r.left - 12)), y: Math.max(0, Math.floor(r.top - 12)), width: Math.ceil(r.width + 24), height: Math.ceil(r.height + 24) }; })()`);
  await captura('aro_4.png', clipAro);
  await captura('pantalla_4.png');

  // 3. Curva slow-mo SIN premio (esquiva normal 0.68s @ 0.24, parry 0.56s, remate 0.55s)
  const slowNormal = await J(`(() => {
    const g = game.interno;
    const mide = (fn) => {
      g.resetCombatState(true);
      fn();
      const dur = g.slowMoDur, init = g.perfectDodgeSlowMo, min = g.slowMoMin;
      let sMin = 1, sMax = 0, pasos = 0;
      const origDt = g.stepSimulation;
      let lastScale = 1;
      for (let i = 0; i < Math.ceil(dur * 60) + 10; i++) {
        const prev = g.perfectDodgeSlowMo;
        if (prev > 0) {
          const d = Math.max(0.001, g.slowMoDur), m = g.slowMoMin, mes = d * g.slowMoMesetaFrac;
          const el = Math.max(0, d - prev);
          lastScale = el < mes ? m : m + (1 - m) * (1 - (1 - Math.min(1, (el - mes) / Math.max(0.001, d - mes))) ** 2);
          sMin = Math.min(sMin, lastScale);
          sMax = Math.max(sMax, lastScale);
          pasos++;
        }
        g.stepSimulation(1 / 60);
      }
      return { init: +init.toFixed(3), dur: +dur.toFixed(3), min: +min.toFixed(3), sMin: +sMin.toFixed(3), sMax: +sMax.toFixed(3), quedo: +g.perfectDodgeSlowMo.toFixed(4), pasos };
    };
    return {
      esquiva: mide(() => g.triggerPerfectDodge()),
      parry: mide(() => g.fijaSlowMo(0.56)),
      remate: mide(() => g.fijaSlowMo(0.55)),
      muerte: mide(() => g.fijaSlowMo(0.68)),
    };
  })()`);
  ok(
    slowNormal.esquiva.init === 0.68 &&
      slowNormal.esquiva.sMin >= 0.24 &&
      slowNormal.esquiva.sMin <= 0.241 &&
      slowNormal.esquiva.sMax <= 1 &&
      slowNormal.esquiva.quedo === 0 &&
      slowNormal.parry.init === 0.56 && slowNormal.parry.dur === 0.68 && slowNormal.remate.dur === 0.68 && // entran a media curva, como en la Prueba 7
      slowNormal.parry.sMin >= 0.24 &&
      slowNormal.parry.sMax <= 1 &&
      slowNormal.remate.sMin >= 0.24 &&
      slowNormal.remate.sMax <= 1 &&
      slowNormal.muerte.sMin >= 0.24 &&
      slowNormal.muerte.sMax <= 1,
    'curvas slow-mo sin premio (esquiva 0.68@0.24, parry, remate, muerte) en rango',
    slowNormal
  );

  // 4. Recoger drop_rey_ciego otorga Ojos Abiertos + niveles + ATB +1 una sola vez
  const dropRes = await J(`(() => {
    const g = game.interno, p = g.progress;
    p.atb = 3.5; p.equipos[0].atb = 3.5; p.equipos[1].atb = 3.6; p.equipos[2].atb = 4.0;
    const hpAntes = p.maxHp, lvAntes = p.level;
    const drop = {
      id: 'drop_rey_ciego', custodian: 'rey_ciego', zone: 'alto_sello', x: 0, z: 12,
      label: 'Corona', colorHex: 0xd896ff, itemIds: ['blind_king_crown'], armorId: 'armor.eternal_regalia',
    };
    p.pendingBossDrops = [drop];
    g.collectBossDrop(drop);
    const tras1 = {
      ojos: p.ojosAbiertos, ojosLv: p.ojosAbiertosNiveles, lv: p.level, deltaLv: p.level - lvAntes,
      maxAtb: g.maxAtb, atb: +p.atb.toFixed(2), eqAtb: p.equipos.map((e) => +e.atb.toFixed(2)),
      hpSubio: p.maxHp > hpAntes, corona: p.inventory.blind_king_crown,
      regalia: p.ownedEquipment.includes('armor.eternal_regalia'),
      toast: g.hud.toastEl.textContent,
      altar: g.currentZone.interactables.find((i) => i.id === 'mother_altar')?.dialogueId,
    };
    // Repetir el cobro no debe volver a dar niveles ni ATB
    g.collectBossDrop(drop);
    const tras2 = { lv: p.level, atb: +p.atb.toFixed(2) };
    // Tope NIVEL_MAX = 99
    p.ojosAbiertosNiveles = false;
    game.nivel(97);
    g.collectBossDrop(drop);
    const tras99 = { lv: p.level, xp: p.xp };
    // Dejar en 85 para el resto de pruebas y cerrar avisos de botin para que avance la simulacion
    while (g.hud.isAcquisitionPopupOpen()) g.hud.dismissAcquisitionPopup();
    g.screen = 'playing';
    game.nivel(85); p.ojosAbiertos = true; p.ojosAbiertosNiveles = true;
    return { tras1, tras2, tras99 };
  })()`);
  ok(
    dropRes.tras1.ojos === true &&
      dropRes.tras1.ojosLv === true &&
      dropRes.tras1.deltaLv === 5 &&
      dropRes.tras1.maxAtb === 5 &&
      dropRes.tras1.atb === 4.5 &&
      JSON.stringify(dropRes.tras1.eqAtb) === '[4.5,4.6,5]' &&
      dropRes.tras1.hpSubio &&
      dropRes.tras1.corona >= 1 &&
      dropRes.tras1.regalia &&
      /Ojos Abiertos/.test(dropRes.tras1.toast) &&
      dropRes.tras1.altar === 'altar_ready' &&
      dropRes.tras2.lv === dropRes.tras1.lv &&
      dropRes.tras2.atb === dropRes.tras1.atb &&
      dropRes.tras99.lv === 99 &&
      dropRes.tras99.xp === 0,
    'drop_rey_ciego da Ojos Abiertos (+NIVELES_OJOS=5, idempotente, tope 99, ATB +1, maxAtb=5)',
    dropRes
  );

  // 5. Aro con 5 segmentos, reservas hasta 5, Atributos y captura
  const conPremio = await J(`(() => {
    const g = game.interno, p = g.progress;
    p.atb = 3.5; p.equipos[0].atb = 3.5; p.equipos[1].atb = 4.2; p.equipos[2].atb = 4.6;
    while (g.hud.isAcquisitionPopupOpen()) g.hud.dismissAcquisitionPopup();
    g.screen = 'playing';
    g.hud.updateHud(p, [], false, 0, null, true, null, { timeText: '12:00', phaseLabel: 'Día', weatherLabel: 'Despejado', isNight: false, weather: 'despejado' }, 'none', 0, 0);
    g.stepSimulation(10); // recarga activa y reserva deben llegar a 5 y no pasarse
    const lleno = { atb: +p.atb.toFixed(2), eq: p.equipos.map((e) => +e.atb.toFixed(2)) };
    g.cambiaDeEquipo(1);
    const trasCambio = { atb: +p.atb.toFixed(2), eq: p.equipos.map((e) => +e.atb.toFixed(2)) };
    g.cambiaDeEquipo(-1);
    g.openMenu('attributes');
    const enAtributos = g.hud.menuEntries.find((e) => e.id === 'attr_ojos_abiertos');
    const attrTxt = enAtributos ? enAtributos.name + ' | ' + enAtributos.sub : null;
    g.closeMenu(false);
    g.screen = 'playing';
    g.hud.updateHud(p, [], false, 0, null, true, null, { timeText: '12:00', phaseLabel: 'Día', weatherLabel: 'Despejado', isNight: false, weather: 'despejado' }, 'none', 0, 0);
    const svg = document.querySelector('#aro svg.barras');
    return {
      lleno,
      trasCambio,
      attrTxt,
      huecos: svg.querySelectorAll('.g0 .hueco').length,
      llenas: [0, 1, 2].map((k) => svg.querySelectorAll('.g' + k + ' .llena').length),
    };
  })()`);
  ok(
    conPremio.lleno.atb === 5 &&
      JSON.stringify(conPremio.lleno.eq) === '[5,5,5]' &&
      conPremio.trasCambio.atb === 5 &&
      conPremio.huecos === 5 &&
      conPremio.llenas.every((n) => n === 5) &&
      conPremio.attrTxt &&
      /5/.test(conPremio.attrTxt),
    'con premio: reservas y activa llegan a 5, cambio conserva 5, aro dibuja 5 arcos y sale en Atributos',
    conPremio
  );

  // Captura con 5 segmentos (con el 5.º segmento visiblemente lleno y reservas parciales)
  await ev(`(() => {
    const g = game.interno, p = g.progress;
    p.atb = 5; p.equipos[0].atb = 5; p.equipos[1].atb = 4.5; p.equipos[2].atb = 3.2;
    g.hud.updateHud(p, [], false, 0, null, true, null, { timeText: '12:00', phaseLabel: 'Día', weatherLabel: 'Despejado', isNight: false, weather: 'despejado' }, 'none', 0, 0);
  })()`);
  await w(150);
  await captura('aro_5.png', clipAro);
  await captura('pantalla_5.png');

  // 6. Slow-mo CON Ojos Abiertos: 1.05s @ 0.16, y un remate no lo recorta
  const slowOjos = await J(`(() => {
    const g = game.interno;
    g.resetCombatState(true);
    g.triggerPerfectDodge();
    const init = g.perfectDodgeSlowMo, dur = g.slowMoDur, min = g.slowMoMin;
    // Un remate mas corto no debe acortar la esquiva de Ojos Abiertos
    g.fijaSlowMo(0.55);
    const trasRemate = { rem: +g.perfectDodgeSlowMo.toFixed(3), dur: +g.slowMoDur.toFixed(3), min: +g.slowMoMin.toFixed(3) };
    let sMin = 1, sMax = 0;
    for (let i = 0; i < Math.ceil(1.05 * 60) + 10; i++) {
      const prev = g.perfectDodgeSlowMo;
      if (prev > 0) {
        const d = Math.max(0.001, g.slowMoDur), m = g.slowMoMin, mes = d * g.slowMoMesetaFrac;
        const el = Math.max(0, d - prev);
        const sc = el < mes ? m : m + (1 - m) * (1 - (1 - Math.min(1, (el - mes) / Math.max(0.001, d - mes))) ** 2);
        sMin = Math.min(sMin, sc);
        sMax = Math.max(sMax, sc);
      }
      g.stepSimulation(1 / 60);
    }
    return { init: +init.toFixed(3), dur: +dur.toFixed(3), min: +min.toFixed(3), trasRemate, sMin: +sMin.toFixed(3), sMax: +sMax.toFixed(3), quedo: +g.perfectDodgeSlowMo.toFixed(4) };
  })()`);
  ok(
    slowOjos.init === 1.05 &&
      slowOjos.dur === 1.05 &&
      slowOjos.min === 0.16 &&
      slowOjos.trasRemate.rem === 1.05 &&
      slowOjos.trasRemate.min === 0.16 &&
      slowOjos.sMin >= 0.16 &&
      slowOjos.sMin <= 0.161 &&
      slowOjos.sMax <= 1 &&
      slowOjos.quedo === 0,
    'esquiva perfecta con Ojos Abiertos: 1.05s a escala 0.16 y un remate no la recorta',
    slowOjos
  );

  // 7. Guardado y recarga REAL conserva 5 segmentos y bandera Ojos Abiertos
  await ev(`(()=>{const g=game.interno,p=g.progress;p.atb=5;p.equipos.forEach(e=>e.atb=5);p.zone='alto_sello';const s=g.snapshotProgress();g.screen='title';localStorage.setItem('juramento_cuarzo_save_v1',JSON.stringify(s));})()`);
  await abrir('#btn-continue');
  const guardaRes = await J(`(() => {
    const g = game.interno;
    return {
      ojos: g.progress.ojosAbiertos,
      ojosLv: g.progress.ojosAbiertosNiveles,
      maxAtb: g.maxAtb,
      atb: g.progress.atb,
      eqAtb: g.progress.equipos.map((e) => e.atb),
    };
  })()`);
  ok(
    guardaRes.ojos === true &&
      guardaRes.ojosLv === true &&
      guardaRes.maxAtb === 5 &&
      guardaRes.atb === 5 &&
      JSON.stringify(guardaRes.eqAtb) === '[5,5,5]',
    'guardar y recargar conserva ojosAbiertos, ojosAbiertosNiveles y los 5 segmentos en los 3 equipos',
    guardaRes
  );

  // 8. Migración de partidas viejas (Rey vencido sin drop pendiente -> poder y 5.º segmento, NO niveles)
  await ev(`(()=>{const g=game.interno;const base=JSON.parse(JSON.stringify(g.snapshotProgress()));delete base.ojosAbiertos;delete base.ojosAbiertosNiveles;const vieja={...base,level:80,escala:99,bossesDefeated:{centinela:true,maren:true,rey_ciego:true},pendingBossDrops:[],atb:4};g.screen='title';localStorage.setItem('juramento_cuarzo_save_v1',JSON.stringify(vieja));})()`);
  await abrir('#btn-continue');
  const sinDrop = await J(`(() => ({ ojos: game.interno.progress.ojosAbiertos, ojosLv: game.interno.progress.ojosAbiertosNiveles, maxAtb: game.interno.maxAtb, lv: game.interno.progress.level }))()`);

  await ev(`(()=>{const g=game.interno;const base=JSON.parse(JSON.stringify(g.snapshotProgress()));delete base.ojosAbiertos;delete base.ojosAbiertosNiveles;const conDrop={...base,level:80,escala:99,bossesDefeated:{centinela:true,maren:true,rey_ciego:true},pendingBossDrops:[{id:'drop_rey_ciego',custodian:'rey_ciego',zone:'alto_sello',x:0,z:0,label:'x',colorHex:0}],atb:4};g.screen='title';localStorage.setItem('juramento_cuarzo_save_v1',JSON.stringify(conDrop));})()`);
  await abrir('#btn-continue');
  const pendDrop = await J(`(() => ({ ojos: game.interno.progress.ojosAbiertos, ojosLv: game.interno.progress.ojosAbiertosNiveles, maxAtb: game.interno.maxAtb, lv: game.interno.progress.level }))()`);
  const migraRes = { sinDrop, pendDrop };
  ok(
    migraRes.sinDrop.ojos === true &&
      migraRes.sinDrop.ojosLv === true &&
      migraRes.sinDrop.maxAtb === 5 &&
      migraRes.sinDrop.lv === 80 &&
      migraRes.pendDrop.ojos === false &&
      migraRes.pendDrop.ojosLv === false &&
      migraRes.pendDrop.maxAtb === 4,
    'partida vieja con Rey vencido: recibe poder y 5.º segmento sin niveles (y espera si el botin sigue pendiente)',
    migraRes
  );

  // 9. Simulación Partida nueva +: conserva poder y 5.º segmento y no repite niveles al volver a vencer al Rey
  const ngpRes = await J(`(() => {
    const g = game.interno, p = g.progress;
    p.ojosAbiertos = true; p.ojosAbiertosNiveles = true; p.bossesDefeated.rey_ciego = false;
    game.nivel(80); p.atb = 5; p.equipos.forEach((e) => (e.atb = 5));
    g.collectBossDrop({ id: 'drop_rey_ciego', custodian: 'rey_ciego', zone: 'alto_sello', x: 0, z: 12, label: 'x', colorHex: 0, itemIds: ['blind_king_crown'], armorId: 'armor.eternal_regalia' });
    return { ojos: p.ojosAbiertos, maxAtb: g.maxAtb, lv: p.level };
  })()`);
  ok(ngpRes.ojos === true && ngpRes.maxAtb === 5 && ngpRes.lv === 80, 'NG+: conserva poder y 5.º segmento sin repetir salto de niveles', ngpRes);

  // 10. Boss Rush respeta maxAtb === 5
  const rushRes = await J(`(async () => {
    const g = game.interno, p = g.progress;
    p.endingReached = 'ending_ash';
    p.ojosAbiertos = true; p.ojosAbiertosNiveles = true;
    p.bossesDefeated = { centinela: true, maren: true, rey_ciego: true };
    p.atb = 2; p.equipos.forEach((e) => (e.atb = 2));
    await g.hud.btnRush?.click?.();
    // Llamamos directamente por startRush si el boton no esta visible
    if (!g.rush) {
      g.hud.showTitle(false);
      await game.rush.recuerda();
      g.hud.rushAbierto = true;
      g.hud.setReady(true);
      document.getElementById('btn-rush')?.click();
    }
    for (let i = 0; i < 30 && !g.rush; i++) await new Promise((r) => setTimeout(r, 50));
    const r = g.rush ? { maxAtb: g.maxAtb, atb: g.progress.atb, eqAtb: g.progress.equipos.map((e) => e.atb) } : null;
    if (g.rush) g.hud.cb.onSaleRush();
    return r;
  })()`);
  ok(
    rushRes && rushRes.maxAtb === 5 && rushRes.atb === 5 && JSON.stringify(rushRes.eqAtb) === '[5,5,5]',
    'Boss Rush inicia con 5 cargas de ATB en el equipo activo y reservas',
    rushRes
  );

  // 11. i18n en español e inglés (sin claves crudas)
  const i18nRes = await J(`(() => {
    const g = game.interno;
    g.hud.showTitle(false);
    g.screen = 'playing';
    g.progress.ojosAbiertos = true;
    const lee = (lang) => {
      g.setIdioma(lang);
      g.openMenu('attributes');
      const e = g.hud.menuEntries.find((x) => x.id === 'attr_ojos_abiertos');
      const out = e ? { name: e.name, sub: e.sub, badge: e.badge } : null;
      g.closeMenu(false);
      return out;
    };
    const es = lee('es');
    const en = lee('en');
    g.setIdioma('es');
    return { es, en };
  })()`);
  ok(
    i18nRes.es &&
      i18nRes.en &&
      i18nRes.es.name === 'Ojos Abiertos' &&
      i18nRes.en.name === 'Open Eyes' &&
      !/menu\.ojos_abiertos/.test(i18nRes.es.sub + i18nRes.en.sub),
    'textos de Ojos Abiertos presentes en español e inglés',
    i18nRes
  );
} catch (e) {
  roto = e.stack;
} finally {
  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO ojos: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
  ch.kill();
  srv.kill();
  await w(400);
  limpiarPerfil();
  process.exit(roto || mal || logs.length ? 1 : 0);
}
