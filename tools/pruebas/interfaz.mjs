// Prueba integral de la interfaz aprobada (encargo 73):
// - Fundido, minimapa y rotura activos sin ?borrador=
// - Minimapa: cofre cerrado y abierto, cofre oculto (molino), personaje (PNJ), misión principal (dorada) y secundaria (azul)
// - Minimapa oculto en diálogo y menú, leyenda ES/EN y tope de 5 redibujos/s
// - Fundido: morir o cargar mientras oscurece no teletransporta
// - Rotura: número de postura, debilidad oculta -> descubierta y persistencia al recargar
// - Capturas en .pruebas/interfaz/hoja.jpg
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/interfaz.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn, spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const R = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(R, '.pruebas/interfaz');
fs.mkdirSync(OUT, { recursive: true });
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 8800 + (process.pid % 180);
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
  const shot = async (nombre) => {
    await ev(`(async () => { for (let i = 0; i < 40 && document.getElementById('fundido-zona')?.dataset?.fase !== 'reposo' && document.getElementById('fundido-zona'); i++) await new Promise(r => setTimeout(r, 25)); const g = game.interno; g.postfx?.composer?.render?.(); })()`);
    const r = await c('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, nombre), Buffer.from(r.result.data, 'base64'));
  };

  await c('Runtime.enable');
  await c('Page.enable');
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await c('Page.addScriptToEvaluateOnNewDocument', {
    source: `navigator.getGamepads=()=>[];try{localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}`,
  });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
  for (let i = 0; i < 120; i++) {
    await w(200);
    if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break;
  }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 60 && (await ev('game.state.screen')) === 'title'; i++) await w(200);
  await w(600);

  // Cerrar diálogo inicial si se abre
  await ev(`(() => { const g = game.interno; if (g.screen === 'dialogue') g.closeDialogue(true); g.screen = 'playing'; g.paused = false; g.stepSimulation(0.016); })()`);
  await w(250);

  // 1. Minimapa activo sin ?borrador= y leyenda en español
  const mmInit = await ev(`(() => {
    const el = document.getElementById('minimapa');
    const ley = el?.querySelector('.mm-leyenda')?.textContent ?? '';
    return { existe: !!el, oculto: el?.hidden ?? true, ley, url: location.search };
  })()`);
  ok('Minimapa activo sin ?borrador=', mmInit.existe && !mmInit.oculto && !mmInit.url.includes('borrador'), mmInit);
  const esOk = ['Salida', 'Principal', 'Secund.', 'Cofre', 'Abierto', 'PNJ', 'Jefe'].every((k) => mmInit.ley.includes(k));
  ok('Leyenda minimapa en español', esOk, mmInit.ley);

  // Helper de proyección de coordenadas de mundo -> lienzo minimapa
  await ev(`(() => {
    window.mmSample = (wx, wz, radio = 8) => {
      const g = game.interno, z = g.currentZone, cv = document.querySelector('#minimapa canvas');
      if (!cv || !z) return null;
      const dpr = cv.width / Math.max(1, cv.getBoundingClientRect().width || 164);
      const w = cv.width / dpr, h = cv.height / dpr;
      const b = z.bounds, pad = 10;
      const spanX = Math.max(1, b.maxX - b.minX), spanZ = Math.max(1, b.maxZ - b.minZ);
      const esc = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
      const ox = w * 0.5 - ((b.minX + b.maxX) * 0.5) * esc;
      const oz = h * 0.5 - ((b.minZ + b.maxZ) * 0.5) * esc;
      const cx = Math.round((ox + wx * esc) * dpr);
      const cz = Math.round((oz + wz * esc) * dpr);
      const r = Math.max(2, Math.round(radio * dpr));
      const ctx = cv.getContext('2d');
      const d = ctx.getImageData(Math.max(0, cx - r), Math.max(0, cz - r), r * 2, r * 2).data;
      const arr = [];
      let sum = 0, dorados = 0, azules = 0, npcs = 0, cofresCerrados = 0;
      for (let i = 0; i < d.length; i += 4) {
        const R = d[i], G = d[i+1], B = d[i+2], A = d[i+3];
        sum += R + G + B + A;
        arr.push(R, G, B, A);
        if (A > 150 && R > 215 && G > 175 && B < 75) dorados++;
        if (A > 150 && R < 115 && G > 135 && B > 205) azules++;
        if (A > 150 && R > 75 && R < 150 && G > 180 && B > 135 && B < 200) npcs++;
        if (A > 150 && R > 210 && G > 165 && G < 215 && B > 85 && B < 140) cofresCerrados++;
      }
      return { cx, cz, sum, dorados, azules, npcs, cofresCerrados, sig: arr.join(',') };
    };
    window.mmFull = () => {
      const cv = document.querySelector('#minimapa canvas');
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      let dorados = 0, azules = 0, npcs = 0;
      for (let i = 0; i < d.length; i += 4) {
        const R = d[i], G = d[i+1], B = d[i+2], A = d[i+3];
        if (A > 150 && R > 220 && G > 180 && B < 70) dorados++;
        if (A > 150 && R < 110 && G > 140 && B > 210) azules++;
        if (A > 150 && R > 80 && R < 145 && G > 185 && B > 135 && B < 195) npcs++;
      }
      return { dorados, azules, npcs };
    };
  })()`);

  // 2. En Vado Ceniza: cofre cerrado y abierto, PNJ, misión principal (dorada) y secundaria (azul)
  const vadoInfo = await ev(`(() => {
    const g = game.interno;
    g.progress.activeMainQuestId = 'mq_well';
    g.progress.activeSideQuestId = null;
    g.loadZone('vado_ceniza', 0, 2);
    g.screen = 'playing';
    const npc = g.currentZone.interactables.find(i => i.spritePath);
    const cofre = g.currentZone.interactables.find(i => i.esCofre && !i.cofreAbierto);
    g.refreshQuestMarkers?.();
    g.stepSimulation(0.016);
    return {
      npc: npc ? { id: npc.id, x: npc.x, z: npc.z } : null,
      cofre: cofre ? { id: cofre.id, x: cofre.x, z: cofre.z } : null,
    };
  })()`);
  await w(260);
  await ev(`game.interno.stepSimulation(0.016)`);
  const vadoAntes = await ev(`(() => {
    const c = ${JSON.stringify(vadoInfo.cofre)};
    const n = ${JSON.stringify(vadoInfo.npc)};
    return {
      cofre: c ? mmSample(c.x, c.z, 7) : null,
      npc: n ? mmSample(n.x, n.z, 7) : null,
      full: mmFull(),
    };
  })()`);
  ok('Minimapa muestra PNJ visible', Boolean(vadoInfo.npc && vadoAntes.npc.npcs > 0), { npc: vadoInfo.npc, px: vadoAntes.npc?.npcs });
  ok('Minimapa muestra cofre cerrado', Boolean(vadoInfo.cofre && vadoAntes.cofre.cofresCerrados > 0), { cofre: vadoInfo.cofre, px: vadoAntes.cofre?.cofresCerrados });
  ok('Minimapa marca misión principal en dorado', vadoAntes.full.dorados > 0, vadoAntes.full);

  // Activar una misión secundaria real en Vado Ceniza (sq_vado_merchant -> vado_merchant) para comprobar el color azul
  const sideReal = await ev(`(() => {
    const g = game.interno;
    g.progress.activeSideQuestId = 'sq_vado_merchant';
    g.refreshQuestMarkers?.();
    g.stepSimulation(0.016);
    const merc = g.currentZone.interactables.find(i => i.id === 'vado_merchant');
    return { activeSideQuestId: g.progress.activeSideQuestId, merc: merc ? { x: merc.x, z: merc.z } : null };
  })()`);
  await w(260);
  await ev(`game.interno.stepSimulation(0.016)`);
  const sideFull = await ev(`(() => {
    const m = ${JSON.stringify(sideReal.merc)};
    return { full: mmFull(), merc: m ? mmSample(m.x, m.z, 8) : null };
  })()`);
  ok('Minimapa marca misión secundaria en azul', Boolean(sideFull.full.azules > 0 && sideFull.merc && sideFull.merc.azules > 0), { sideFull: sideFull.full, mercAzules: sideFull.merc?.azules });
  await shot('01_vado_1280.png');

  // Abrir el cofre de Vado Ceniza y comprobar que cambia visualmente a abierto
  await ev(`(() => {
    const g = game.interno;
    const c = g.currentZone.interactables.find(i => i.esCofre && !i.cofreAbierto);
    if (c) { c.cofreAbierto = true; if (c.cofre) g.progress.mazmorras.push(c.cofre.clave); }
    g.stepSimulation(0.016);
  })()`);
  await w(260);
  await ev(`game.interno.stepSimulation(0.016)`);
  const vadoDespues = await ev(`(() => {
    const c = ${JSON.stringify(vadoInfo.cofre)};
    return c ? mmSample(c.x, c.z, 7) : null;
  })()`);
  ok('Cofre abierto se distingue del cerrado en minimapa', Boolean(vadoDespues && vadoAntes.cofre.sig !== vadoDespues.sig && vadoDespues.cofresCerrados < vadoAntes.cofre.cofresCerrados), { antes: vadoAntes.cofre?.cofresCerrados, despues: vadoDespues?.cofresCerrados });

  // 3. Cofre oculto del Molino (cofre_llave en -10.5, -9.6)
  const molinoOculto = await ev(`(() => {
    const g = game.interno;
    g.progress.marcas = (g.progress.marcas || []).filter(m => m !== 'llave_confesada');
    delete g.progress.inventory.quartz_key;
    g.progress.mazmorras = (g.progress.mazmorras || []).filter(k => !k.includes('cofre_llave'));
    g.loadZone('sendero_molino', 0, 2);
    g.screen = 'playing';
    g.stepSimulation(0.016);
    const existe = g.currentZone.interactables.some(i => i.id === 'cofre_llave');
    return { existe, px: mmSample(-10.5, -9.6, 7) };
  })()`);
  await w(260);
  await ev(`game.interno.stepSimulation(0.016)`);
  const molinoOculto2 = await ev(`mmSample(-10.5, -9.6, 7)`);
  ok('Cofre oculto del molino NO se marca antes de confesar', !molinoOculto.existe && molinoOculto2.cofresCerrados === 0, { existe: molinoOculto.existe, doradosCofre: molinoOculto2.cofresCerrados });
  await shot('02_molino_oculto.png');

  await ev(`(() => {
    const g = game.interno;
    if (!g.progress.marcas.includes('llave_confesada')) g.progress.marcas.push('llave_confesada');
    g.loadZone('sendero_molino', 0, 2);
    g.screen = 'playing';
    g.stepSimulation(0.016);
  })()`);
  await w(260);
  await ev(`game.interno.stepSimulation(0.016)`);
  const molinoVisible = await ev(`({ existe: game.interno.currentZone.interactables.some(i => i.id === 'cofre_llave'), px: mmSample(-10.5, -9.6, 7) })`);
  ok('Cofre del molino SÍ aparece tras confesar', molinoVisible.existe && molinoVisible.px.cofresCerrados > 0 && molinoVisible.px.sig !== molinoOculto2.sig, { existe: molinoVisible.existe, px: molinoVisible.px.cofresCerrados });
  await shot('03_molino_visible.png');

  // 4. Minimapa oculto en diálogo y menú
  const ocultoCheck = await ev(`(() => {
    const g = game.interno;
    const mm = document.getElementById('minimapa');
    const enJuego = !mm.hidden;
    g.screen = 'dialogue'; g.stepSimulation(0.016);
    const enDialogo = mm.hidden;
    g.screen = 'playing'; g.stepSimulation(0.016);
    g.openMenu?.();
    g.screen = 'menu'; g.stepSimulation(0.016);
    const enMenu = mm.hidden;
    g.closeMenu?.(false);
    g.screen = 'playing'; g.stepSimulation(0.016);
    return { enJuego, enDialogo, enMenu };
  })()`);
  ok('Minimapa oculto en diálogo y menú', ocultoCheck.enJuego && ocultoCheck.enDialogo && ocultoCheck.enMenu, ocultoCheck);

  // 5. Máximo 5 redibujos por segundo
  const rateCheck = await ev(`(async () => {
    const g = game.interno, mm = document.getElementById('minimapa');
    g.screen = 'playing'; g.stepSimulation(0.016);
    const n0 = Number(mm.dataset.redibujos || 0);
    const t0 = performance.now();
    while (performance.now() - t0 < 1100) {
      g.stepSimulation(0.016);
      await new Promise(r => setTimeout(r, 16));
    }
    const n1 = Number(mm.dataset.redibujos || 0);
    return { delta: n1 - n0, ms: Math.round(performance.now() - t0) };
  })()`);
  ok('Minimapa limitado a <= 5 redibujos/s', rateCheck.delta >= 3 && rateCheck.delta <= 6, rateCheck);

  // 6. Fundido: morir o cargar mientras oscurece no teletransporta
  const fundidoMorir = await ev(`(async () => {
    const g = game.interno;
    g.loadZone('vado_ceniza', 0, -17);
    g.screen = 'playing';
    for (let i = 0; i < 80 && document.getElementById('fundido-zona')?.dataset?.fase !== 'reposo'; i++) {
      await new Promise(r => setTimeout(r, 25));
    }
    const portal = g.currentZone.portals.find(p => p.targetZone === 'prados_ceniza');
    g.playerGroup.position.set(portal.x, 0, portal.z);
    g.updateProximityPrompts();
    g.nearestInteractAction?.();
    await new Promise(r => setTimeout(r, 60));
    const fase = document.getElementById('fundido-zona')?.dataset?.fase;
    // Muere mientras oscurece
    g.screen = 'gameover';
    const t0 = performance.now();
    while (performance.now() - t0 < 2000 && document.getElementById('fundido-zona')?.dataset?.fase !== 'reposo') {
      await new Promise(r => setTimeout(r, 25));
    }
    const msEspera = Math.round(performance.now() - t0);
    return { fase, zonaTrasMuerte: g.currentZone.id, faseFinal: document.getElementById('fundido-zona')?.dataset?.fase, msEspera };
  })()`);
  ok('Fundido: morir mientras oscurece no teletransporta', fundidoMorir.fase === 'salir' && fundidoMorir.zonaTrasMuerte === 'vado_ceniza' && fundidoMorir.faseFinal === 'reposo', fundidoMorir);

  const fundidoCargar = await ev(`(async () => {
    const g = game.interno;
    g.loadZone('vado_ceniza', 0, -17);
    g.screen = 'playing';
    for (let i = 0; i < 80 && document.getElementById('fundido-zona')?.dataset?.fase !== 'reposo'; i++) {
      await new Promise(r => setTimeout(r, 25));
    }
    const portal = g.currentZone.portals.find(p => p.targetZone === 'prados_ceniza');
    g.playerGroup.position.set(portal.x, 0, portal.z);
    g.updateProximityPrompts();
    g.nearestInteractAction?.();
    await new Promise(r => setTimeout(r, 60));
    const fase = document.getElementById('fundido-zona')?.dataset?.fase;
    // Carga otra partida / zona mientras oscurece
    g.loadZone('vega_cuarzo', 0, 12);
    const t0 = performance.now();
    while (performance.now() - t0 < 2000 && document.getElementById('fundido-zona')?.dataset?.fase !== 'reposo') {
      await new Promise(r => setTimeout(r, 25));
    }
    const msEspera = Math.round(performance.now() - t0);
    return { fase, zonaTrasCarga: g.currentZone.id, faseFinal: document.getElementById('fundido-zona')?.dataset?.fase, msEspera };
  })()`);
  ok('Fundido: cargar mientras oscurece no teletransporta', fundidoCargar.fase === 'salir' && fundidoCargar.zonaTrasCarga === 'vega_cuarzo' && fundidoCargar.faseFinal === 'reposo', fundidoCargar);

  const fundidoEntradas = await ev(`(async () => {
    const g = game.interno;
    g.loadZone('vado_ceniza', 0, -17);
    g.screen = 'playing';
    for (let i = 0; i < 80 && document.getElementById('fundido-zona')?.dataset?.fase !== 'reposo'; i++) {
      await new Promise(r => setTimeout(r, 25));
    }
    const portal = g.currentZone.portals.find(p => p.targetZone === 'prados_ceniza');
    g.playerGroup.position.set(portal.x, 0, portal.z);
    g.updateProximityPrompts();
    let ataques = 0, esquivas = 0, menus = 0, artes = 0;
    const origAtq = g.performMeleeCombo.bind(g), origEsq = g.performDodge.bind(g), origMenu = g.openMenu.bind(g), origArte = g.arteLegendario.bind(g);
    g.performMeleeCombo = (...a) => { ataques++; return origAtq(...a); };
    g.performDodge = (...a) => { esquivas++; return origEsq(...a); };
    g.openMenu = (...a) => { menus++; return origMenu(...a); };
    g.arteLegendario = (...a) => { artes++; return origArte(...a); };
    const atbAntes = g.progress.atb;
    g.nearestInteractAction?.();
    await new Promise(r => setTimeout(r, 40));
    const fase = document.getElementById('fundido-zona')?.dataset?.fase;
    // Ratón, teclado (soltar J), botón Arte táctil, táctil/HUD, doble pulsación y menú durante 'salir'
    g.attackHeld = true; g.chargeTime = 0;
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ', bubbles: true }));
    document.getElementById('boton-arte')?.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }));
    g.canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerType: 'mouse', bubbles: true }));
    window.dispatchEvent(new PointerEvent('pointerup', { button: 0, pointerType: 'mouse', bubbles: true }));
    g.canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 2, pointerType: 'mouse', bubbles: true }));
    g.hud.cb.onAttack?.();
    g.hud.cb.onDodge?.();
    g.hud.cb.onOpenMenu?.('inventory');
    g.nearestInteractAction?.();
    const zonaAntes = g.currentZone.id;
    const guardadoDurante = g.snapshotProgress().zone;
    const atbDurante = g.progress.atb;
    const t0 = performance.now();
    while (performance.now() - t0 < 2000 && (g.currentZone.id !== 'prados_ceniza' || document.getElementById('fundido-zona')?.dataset?.fase !== 'reposo')) {
      await new Promise(r => setTimeout(r, 25));
    }
    const msEspera = Math.round(performance.now() - t0);
    g.performMeleeCombo = origAtq;
    g.performDodge = origEsq;
    g.openMenu = origMenu;
    g.arteLegendario = origArte;
    return { fase, ataques, esquivas, menus, artes, atbAntes, atbDurante, zonaAntes, guardadoDurante, zonaDespues: g.currentZone.id, faseFinal: document.getElementById('fundido-zona')?.dataset?.fase, msEspera };
  })()`);
  ok('Fundido: ratón, soltar J, botón Arte, táctil, menú y doble pulsación bloqueados al salir; guardado conserva zona previa', fundidoEntradas.fase === 'salir' && fundidoEntradas.ataques === 0 && fundidoEntradas.esquivas === 0 && fundidoEntradas.menus === 0 && fundidoEntradas.artes === 0 && fundidoEntradas.atbDurante >= fundidoEntradas.atbAntes && fundidoEntradas.zonaAntes === 'vado_ceniza' && fundidoEntradas.guardadoDurante === 'vado_ceniza' && fundidoEntradas.zonaDespues === 'prados_ceniza' && fundidoEntradas.faseFinal === 'reposo', fundidoEntradas);

  const fundidoTrasCarga = await ev(`(async () => {
    const g = game.interno;
    g.screen = 'playing';
    g.loadZone('vado_ceniza', 0, -17);
    const faseTrasLoad = document.getElementById('fundido-zona')?.dataset?.fase;
    // Viajar en el mismo frame justo después de destapaFundido() no debe descartarse
    const portal = g.currentZone.portals.find(p => p.targetZone === 'prados_ceniza');
    g.playerGroup.position.set(portal.x, 0, portal.z);
    g.updateProximityPrompts();
    g.nearestInteractAction?.();
    for (let i = 0; i < 60 && (g.currentZone.id !== 'prados_ceniza' || document.getElementById('fundido-zona')?.dataset?.fase !== 'reposo'); i++) {
      await new Promise(r => setTimeout(r, 25));
    }
    return { faseTrasLoad, zonaFinal: g.currentZone.id, faseFinal: document.getElementById('fundido-zona')?.dataset?.fase };
  })()`);
  ok('Fundido: viajar justo tras loadZone/destapaFundido no se descarta', fundidoTrasCarga.faseTrasLoad === 'carga' && fundidoTrasCarga.zonaFinal === 'prados_ceniza' && fundidoTrasCarga.faseFinal === 'reposo', fundidoTrasCarga);

  // 7. Rotura: debilidad oculta, descubierta y persistencia al recargar
  const roturaOculta = await ev(`(() => {
    const g = game.interno;
    g.progress.barreraVegaAbierta = true;
    delete g.progress.debilidadesVistas;
    g.loadZone('vega_cuarzo', 0, 6);
    g.screen = 'playing';
    const jefe = g.enemies.find(e => e.arch.kind === 'centinela');
    if (jefe) { jefe.pasiva = false; jefe.invulnerable = false; jefe.staggerGauge = 42; }
    g.stepSimulation(0.016);
    const num = document.getElementById('boss-stagger-num')?.textContent ?? '';
    const title = document.getElementById('boss-hud-weak')?.getAttribute('aria-label') ?? '';
    const ocultos = document.querySelectorAll('#boss-hud-weak .rombo-oculto').length;
    return { num, title, ocultos, tieneJefe: !!jefe };
  })()`);
  ok('Rotura muestra número de postura y debilidades ocultas', roturaOculta.tieneJefe && roturaOculta.num === '42%' && roturaOculta.ocultos >= 1 && roturaOculta.title.includes('?'), roturaOculta);
  await shot('04_rotura_oculta.png');

  const roturaVista = await ev(`(async () => {
    const g = game.interno;
    const jefe = g.enemies.find(e => e.arch.kind === 'centinela');
    const el = jefe.arch.weakness;
    g.damageEnemy(jefe, 100, el, undefined, false);
    g.stepSimulation(0.016);
    // el letrero se dibuja en el siguiente cuadro: se mide cuanto tarda, con tope de 500 ms
    const t0 = performance.now(), ocultosAntes = ${roturaOculta.ocultos};
    while (document.querySelectorAll('#boss-hud-weak .rombo-oculto').length >= ocultosAntes && performance.now() - t0 < 500) await new Promise(r => requestAnimationFrame(r));
    const ms = Math.round(performance.now() - t0);
    const ocultosDespues = document.querySelectorAll('#boss-hud-weak .rombo-oculto').length;
    const vistas = g.progress.debilidadesVistas?.centinela ?? [];
    const title = document.getElementById('boss-hud-weak')?.getAttribute('aria-label') ?? '';
    return { el, ms, ocultosDespues, vistas, title };
  })()`);
  ok('Rotura descubre debilidad al golpearla', roturaVista.vistas.includes(roturaVista.el) && roturaVista.ocultosDespues < roturaOculta.ocultos, roturaVista);
  await shot('05_rotura_descubierta.png');

  // Recargar la página y comprobar que persiste la debilidad descubierta
  await w(300);
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
  for (let i = 0; i < 120; i++) {
    await w(200);
    if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break;
  }
  await ev(`(document.querySelector('#btn-continue') || document.querySelector('#btn-start')).click()`);
  for (let i = 0; i < 60 && (await ev('game.state.screen')) === 'title'; i++) await w(200);
  await w(600);
  const roturaReload = await ev(`(() => {
    const g = game.interno;
    if (g.screen === 'dialogue') g.closeDialogue(true);
    g.screen = 'playing';
    g.progress.barreraVegaAbierta = true;
    g.loadZone('vega_cuarzo', 0, 6);
    const jefe = g.enemies.find(e => e.arch.kind === 'centinela');
    if (jefe) { jefe.pasiva = false; jefe.invulnerable = false; }
    g.stepSimulation(0.016);
    return {
      vistas: g.progress.debilidadesVistas?.centinela ?? [],
      ocultos: document.querySelectorAll('#boss-hud-weak .rombo-oculto').length,
      title: document.getElementById('boss-hud-weak')?.getAttribute('aria-label') ?? '',
    };
  })()`);
  ok('Rotura conserva debilidad descubierta tras recargar', roturaReload.vistas.includes(roturaVista.el) && roturaReload.ocultos < roturaOculta.ocultos, roturaReload);

  // 8. Leyenda en inglés + vista táctil
  await c('Page.addScriptToEvaluateOnNewDocument', {
    source: `navigator.getGamepads=()=>[];try{localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'en'}))}catch{}`,
  });
  await c('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
  for (let i = 0; i < 120; i++) {
    await w(200);
    if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break;
  }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 60 && (await ev('game.state.screen')) === 'title'; i++) await w(200);
  await w(600);
  const enInfo = await ev(`(() => {
    const g = game.interno;
    if (g.screen === 'dialogue') g.closeDialogue(true);
    g.screen = 'playing';
    g.loadZone('vado_ceniza', 0, 2);
    g.stepSimulation(0.016);
    const el = document.getElementById('minimapa');
    const r = el.getBoundingClientRect();
    return { ley: el.querySelector('.mm-leyenda')?.textContent ?? '', w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top) };
  })()`);
  const enOk = ['Exit', 'Main', 'Side', 'Chest', 'Open', 'NPC', 'Boss'].every((k) => enInfo.ley.includes(k));
  ok('Leyenda minimapa en inglés y cabe en táctil', enOk && enInfo.w > 80 && enInfo.x + enInfo.w < 844, enInfo);
  await shot('06_tactil_en.png');

  // Componer hoja.jpg con Python Pillow
  const py = `
from PIL import Image, ImageDraw
import os
out = ${JSON.stringify(OUT)}
names = [
  ('01_vado_1280.png', 'Vado 1280x720 (cofre, PNJ, misiones)'),
  ('02_molino_oculto.png', 'Molino antes de confesar (sin cofre)'),
  ('03_molino_visible.png', 'Molino tras confesar (cofre visible)'),
  ('04_rotura_oculta.png', 'Rotura: debilidades ocultas (?)'),
  ('05_rotura_descubierta.png', 'Rotura: debilidad descubierta'),
  ('06_tactil_en.png', 'Tactil 844x390 (leyenda EN)'),
]
tw, th = 640, 360
sheet = Image.new('RGB', (tw * 2, (th + 28) * 3), (12, 14, 20))
draw = ImageDraw.Draw(sheet)
for idx, (fn, label) in enumerate(names):
  p = os.path.join(out, fn)
  if not os.path.exists(p): continue
  im = Image.open(p).convert('RGB')
  im.thumbnail((tw, th))
  x = (idx % 2) * tw
  y = (idx // 2) * (th + 28)
  sheet.paste(im, (x + (tw - im.width) // 2, y + 24))
  draw.text((x + 12, y + 6), label, fill=(243, 225, 190))
sheet.save(os.path.join(out, 'hoja.jpg'), quality=90)
`;
  const rPy = spawnSync('python3', ['-I', '-c', py], { encoding: 'utf8' });
  ok('Hoja de capturas .pruebas/interfaz/hoja.jpg creada', rPy.status === 0 && fs.existsSync(path.join(OUT, 'hoja.jpg')), rPy.stderr || 'ok');

  console.log('errores del juego:', JSON.stringify(logs));
  console.log('RESULTADO interfaz:', fallos, 'fallos');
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
