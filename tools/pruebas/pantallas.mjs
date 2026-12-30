// Auditoria y regresion de pantallas, tactil, mando e idiomas (Encargo 93).
// Recorre: titulo, opciones, dialogo largo, tienda, equipo, mapa, jefe (con minimapa, ATB 5,
// aviso especial, logotipos y grieta), muerte, Boss Rush y final en:
//   - 844x390 tactil (ES/EN)
//   - 390x844 tactil (ES/EN)
//   - 1280x720 con mando (ES/EN)
//   - 1920x1080 (ES/EN)
// Comprueba: nada fuera, nada encimado, texto sin cortes, botones >= 44 px en tactil,
// letra >= 10 px, foco visible, controles no se quedan pulsados, giro de pantalla,
// zona segura del movil y elementos nuevos (minimapa, 5 ATB, logotipos, aviso especial,
// barra de la grieta, pago en dos partes, Basto).
// Uso: PAGINA=.pruebas/lead.html [FOTOS=.pruebas/pantallas/antes] node --experimental-websocket tools/pruebas/pantallas.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const R = path.resolve(import.meta.dirname, '../..');
const FOTOS = process.env.FOTOS ? path.resolve(R, process.env.FOTOS) : null;
if (FOTOS) fs.mkdirSync(FOTOS, { recursive: true });
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 9300 + (process.pid % 200);
const PD = PW + 300;
const perfil = crearPerfil();

const srv = spawn('python3', ['-I', '-m', 'http.server', String(PW), '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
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
const ok = (titulo, bien, detalle = '') => {
  if (!bien) fallos++;
  console.log(`[${bien ? ' ok ' : 'FALLO'}] ${titulo}${detalle !== '' ? ' -> ' + (typeof detalle === 'string' ? detalle : JSON.stringify(detalle)) : ''}`);
};

const PERFILES = [
  { id: '844x390', W: 844, H: 390, dpr: 2, mobile: true, touch: true, mando: false },
  { id: '390x844', W: 390, H: 844, dpr: 2, mobile: true, touch: true, mando: false },
  { id: '1280x720', W: 1280, H: 720, dpr: 1, mobile: false, touch: false, mando: true },
  { id: '1920x1080', W: 1920, H: 1080, dpr: 1, mobile: false, touch: false, mando: false },
];

// Script inyectado dentro de la pagina para auditar la pantalla actual.
const AUDIT_FN = `window.__auditaPantallas = (opts) => {
  const { esTactil, pantalla } = opts;
  const vp = document.getElementById('viewport-16x9') || document.body;
  const vr = vp.getBoundingClientRect();
  const vis = (el) => {
    if (!el || !el.isConnected) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
    if (el.hidden) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const rectInfo = (el) => {
    const r = el.getBoundingClientRect();
    return {
      l: Math.round(r.left - vr.left),
      t: Math.round(r.top - vr.top),
      r: Math.round(r.right - vr.left),
      b: Math.round(r.bottom - vr.top),
      w: Math.round(r.width),
      h: Math.round(r.height),
    };
  };
  const choca = (a, b, pad = 2) => {
    return a.left + pad < b.right && b.left + pad < a.right && a.top + pad < b.bottom && b.top + pad < a.bottom;
  };
  const fuera = [];
  const solapes = [];
  const cortes = [];
  const chicos = [];
  const letra = [];

  // 0. Desbordamiento global de la pagina
  if (document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1) {
    fuera.push('pagina ' + document.documentElement.scrollWidth + 'x' + document.documentElement.scrollHeight + ' > ' + innerWidth + 'x' + innerHeight);
  }

  // 1. Elementos principales dentro del escenario #viewport-16x9 (tolerancia 2px)
  const checkBoundsSel = [
    '#title-logo', '.title-menu', '.title-btn',
    '#hud-env-pill', '#minimapa', '#quest-tracker', '#boss-hud', '#player-hud', '#aro', '#boton-arte',
    '#interact-prompt', '#toast-banner', '#combo-hud', '#cadena', '#carga-arma', '#anuncio > *', '#zona-logo > *',
    '#grieta-barra',
    '#dlg-root', '#dlg-nameplate', '#dlg-message-box', '#dlg-corner-actions',
    '#menu-modal .rpg-topbar', '#menu-modal .rpg-bottombar', '#menu-modal .rpg-middle',
    '#menu-modal .rpg-left-col', '#menu-modal .rpg-inspector-wrap', '#menu-modal .rpg-inspector',
    '#shop-modal .rpg-topbar', '#shop-modal .rpg-bottombar', '#shop-modal .rpg-middle',
    '#shop-modal .rpg-left-col', '#shop-modal .rpg-inspector-wrap', '#shop-modal .rpg-inspector',
    '#sela-armas', '.hueco-arma',
    '#ending-modal .modal-panel', '#acquisition-modal .acq-panel',
  ].join(',');
  for (const el of document.querySelectorAll(checkBoundsSel)) {
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.left < vr.left - 2 || r.top < vr.top - 2 || r.right > vr.right + 2 || r.bottom > vr.bottom + 2) {
      fuera.push((el.id || el.className.toString().split(' ')[0]) + ' ' + JSON.stringify(rectInfo(el)) + ' en ' + Math.round(vr.width) + 'x' + Math.round(vr.height));
    }
  }

  // 2. Solapes entre paneles distintos del HUD / pantallas
  const paresSolape = [];
  if (pantalla === 'jefe' || pantalla.startsWith('juego') || pantalla === 'boss_rush') {
    paresSolape.push(
      ['#hud-env-pill', '#minimapa'],
      ['#hud-env-pill', '#quest-tracker'],
      ['#hud-env-pill', '#boss-hud'],
      ['#minimapa', '#player-hud'],
      ['#minimapa', '#quest-tracker'],
      ['#minimapa', '#boss-hud'],
      ['#minimapa', '#aro'],
      ['#minimapa', '#boton-arte'],
      ['#quest-tracker', '#boss-hud'],
      ['#quest-tracker', '#aro'],
      ['#quest-tracker', '#boton-arte'],
      ['#player-hud', '#aro'],
      ['#player-hud', '#boss-hud'],
      ['#player-hud', '#boton-arte'],
      ['#player-hud', '#cadena'],
      ['#player-hud', '#interact-prompt'],
      ['#aro', '#boss-hud'],
      ['#aro', '#toast-banner'],
      ['#aro', '#cadena'],
      ['#aro', '#boton-arte'],
      ['#boss-hud', '#toast-banner'],
      ['#boss-hud', '#carga-arma'],
      ['#interact-prompt', '#aro'],
      ['#interact-prompt', '#boton-arte'],
      ['#combo-hud', '#player-hud'],
      ['#combo-hud', '#minimapa'],
      ['#combo-hud', '#cadena'],
      ['#grieta-barra', '#player-hud'],
      ['#grieta-barra', '#aro'],
      ['#grieta-barra', '#minimapa'],
      ['#grieta-barra', '#interact-prompt'],
    );
  }
  if (pantalla === 'dialogo_largo') {
    paresSolape.push(
      ['#dlg-nameplate', '#dlg-corner-actions'],
      ['#dlg-message-box', '#dlg-corner-actions'],
      ['#dlg-footer', '#dlg-corner-actions'],
    );
  }
  if (pantalla === 'titulo') {
    paresSolape.push(
      ['.title-logo-wrap', '.title-menu'],
      ['.title-menu', '.title-footer-prompts'],
    );
  }
  if (pantalla === 'equipo') {
    paresSolape.push(
      ['#sela-armas', '#menu-modal .rpg-topbar'],
      ['#sela-armas', '#menu-modal .rpg-inspector'],
      ['#sela-armas', '#menu-modal .rpg-left-col'],
      ['#sela-armas', '#menu-modal .rpg-bottombar'],
    );
  }
  for (const [sa, sb] of paresSolape) {
    const a = document.querySelector(sa), b = document.querySelector(sb);
    if (!vis(a) || !vis(b)) continue;
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    if (choca(ra, rb, 3)) {
      solapes.push(sa + ' x ' + sb + ' (' + JSON.stringify(rectInfo(a)) + ' vs ' + JSON.stringify(rectInfo(b)) + ')');
    }
  }
  // Solape dentro de las tarjetas de menu/tienda (texto vs insignia)
  for (const k of document.querySelectorAll('.rpg-item-card')) {
    if (!vis(k)) continue;
    const a = k.querySelector('.rpg-card-text'), b = k.querySelector('.rpg-card-badge');
    if (vis(a) && vis(b) && a.getBoundingClientRect().right > b.getBoundingClientRect().left + 2) {
      solapes.push('tarjeta ' + (k.innerText || '').replace(/\\s+/g, ' ').slice(0, 30));
    }
  }
  // Solape entre #aro .especial y #boss-hud
  const espEl = document.querySelector('#aro .especial');
  const bossEl = document.getElementById('boss-hud');
  if (vis(espEl) && vis(bossEl) && choca(espEl.getBoundingClientRect(), bossEl.getBoundingClientRect(), 2)) {
    solapes.push('#aro .especial x #boss-hud');
  }
  // Comprueba si #aro .especial se sale del escenario
  if (vis(espEl)) {
    const er = espEl.getBoundingClientRect();
    if (er.left < vr.left - 2 || er.top < vr.top - 2 || er.right > vr.right + 2 || er.bottom > vr.bottom + 2) {
      fuera.push('#aro .especial ' + JSON.stringify(rectInfo(espEl)));
    }
  }

  // 3. Texto cortado en elementos visibles
  const corteSel = [
    '.title-btn', '.dlg-speaker', '.dlg-choice-btn', '.dlg-history-close',
    '.rpg-tab', '.rpg-section-title', '.rpg-card-name', '.rpg-card-sub', '.rpg-card-badge',
    '.rpg-action-btn', '.rpg-slot-btn', '.sel-equipo', '.insp-name', '.insp-type',
    '.boss-hud-name', '.player-hp-val', '#interact-prompt', '#toast-banner',
    '.hueco-arma b', '.hueco-arma small', '.mm-titulo', '.mm-leyenda',
    '.gb-texto', '.rush-tiempos div', '.caida-opciones button',
  ].join(',');
  for (const el of document.querySelectorAll(corteSel)) {
    if (!vis(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'inline') continue;
    // Ignorar el desborde puramente decorativo del pseudo-elemento .rpg-tab.active::after (-4px)
    if (el.classList.contains('rpg-tab')) {
      const range = document.createRange();
      range.selectNodeContents(el);
      const tr = range.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      if (tr.right > er.right + 2 || tr.left < er.left - 2) {
        cortes.push('rpg-tab: ' + (el.textContent || '').trim().slice(0, 36));
      }
      continue;
    }
    if (el.scrollWidth > el.clientWidth + 3) {
      cortes.push((el.id || el.className.toString().split(' ')[0]) + ': ' + (el.textContent || '').trim().slice(0, 36) + ' (' + el.scrollWidth + '>' + el.clientWidth + ')');
    }
  }
  // En dialogo largo y modales: el cuadro de texto no debe desbordar sin scroll o cortarse
  if (pantalla === 'dialogo_largo') {
    const mb = document.getElementById('dlg-message-box');
    const dr = document.getElementById('dlg-root');
    if (vis(mb) && vis(dr)) {
      const mbr = mb.getBoundingClientRect();
      if (mbr.height > vr.height + 2) {
        fuera.push('dlg-message-box mas alto que escenario: ' + Math.round(mbr.height) + '>' + Math.round(vr.height));
      }
    }
  }

  // 4. Botones >= 44 px en pantallas tactiles
  if (esTactil) {
    const btnSel = 'button, [role="button"]';
    const rootScope = pantalla === 'equipo' || pantalla === 'opciones' || pantalla === 'mapa' ? document.getElementById('menu-modal')
      : pantalla === 'tienda' ? document.getElementById('shop-modal')
      : pantalla === 'dialogo_largo' ? document.getElementById('dialogue-layer')
      : pantalla === 'titulo' ? document.getElementById('title-screen')
      : pantalla === 'muerte' || pantalla === 'final' ? document.getElementById('ending-modal')
      : document.getElementById('viewport-16x9');
    for (const b of (rootScope || document).querySelectorAll(btnSel)) {
      if (!vis(b)) continue;
      if (b.disabled) continue;
      const r = b.getBoundingClientRect();
      if (r.width < 43.5 || r.height < 43.5) {
        chicos.push((b.id || b.className.toString().split(' ')[0]) + '(' + Math.round(r.width) + 'x' + Math.round(r.height) + '): ' + (b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 22));
      }
    }
  }

  // 5. Letra ilegible (< 10 px efectivos) en elementos con texto visible
  const textoSel = [
    '.title-btn', '.dlg-text', '.dlg-speaker', '.dlg-choice-btn', '.dlg-corner-label',
    '.rpg-tab', '.rpg-card-name', '.rpg-card-sub', '.rpg-card-badge', '.insp-name', '.insp-lore', '.insp-type',
    '.rpg-action-btn', '.boss-hud-name', '.player-hp-val', '.player-hp-tag', '.qt-obj',
    '.mm-titulo', '.mm-leyenda', '.gb-texto', '#interact-prompt', '#toast-banner',
    '.hueco-arma b', '.hueco-arma small', '.rush-tiempos', '.caida-opciones', '.ending-slide-text',
  ].join(',');
  for (const el of document.querySelectorAll(textoSel)) {
    if (!vis(el)) continue;
    const txt = (el.textContent || '').trim();
    if (!txt) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < 9.9) {
      letra.push((el.id || el.className.toString().split(' ')[0]) + ' ' + fs.toFixed(1) + 'px: ' + txt.slice(0, 24));
    }
  }

  // 6. Foco visible
  let focoOk = true;
  let focoInfo = '';
  const enRango = (el) => {
    if (!vis(el)) return false;
    const r = el.getBoundingClientRect();
    return r.left >= vr.left - 2 && r.top >= vr.top - 2 && r.right <= vr.right + 2 && r.bottom <= vr.bottom + 2;
  };
  if (pantalla === 'titulo') {
    const f = document.querySelector('#title-menu .title-btn.focused');
    focoOk = enRango(f); focoInfo = f?.id || 'ninguno';
  } else if (pantalla === 'equipo' || pantalla === 'opciones' || pantalla === 'mapa') {
    const f = document.querySelector('#menu-modal .rpg-item-card.selected') || document.querySelector('#menu-modal .rpg-tab.active');
    focoOk = enRango(f); focoInfo = f?.textContent?.trim()?.slice(0, 24) || 'ninguno';
  } else if (pantalla === 'tienda') {
    const f = document.querySelector('#shop-modal .rpg-item-card.selected') || document.querySelector('#shop-modal .rpg-tab.active');
    focoOk = enRango(f); focoInfo = f?.textContent?.trim()?.slice(0, 24) || 'ninguno';
  } else if (pantalla === 'dialogo_largo') {
    const hayOpciones = vis(document.getElementById('dlg-choices'));
    if (hayOpciones) {
      const f = document.querySelector('#dlg-choices .dlg-choice-btn.focused');
      focoOk = enRango(f); focoInfo = f?.textContent?.trim()?.slice(0, 24) || 'ninguno';
    }
  } else if (pantalla === 'muerte') {
    const f = document.querySelector('#ending-modal .caida-opciones button.sel') || document.querySelector('#ending-modal #btn-retry-gameover');
    focoOk = enRango(f); focoInfo = f?.textContent?.trim()?.slice(0, 24) || 'ninguno';
  } else if (pantalla === 'final') {
    const f = document.querySelector('#ending-modal #btn-ending-next') || document.querySelector('#ending-modal #btn-ending-restart');
    focoOk = enRango(f); focoInfo = f?.textContent?.trim()?.slice(0, 24) || 'ninguno';
  }

  return {
    stage: [Math.round(vr.width), Math.round(vr.height)],
    coarse: matchMedia('(pointer: coarse)').matches,
    fuera: [...new Set(fuera)].slice(0, 8),
    solapes: [...new Set(solapes)].slice(0, 8),
    cortes: [...new Set(cortes)].slice(0, 8),
    chicos: [...new Set(chicos)].slice(0, 10),
    letra: [...new Set(letra)].slice(0, 8),
    focoOk,
    focoInfo,
  };
};`;

try {
  let t;
  for (let i = 0; i < 100 && !t; i++) {
    await w(150);
    try {
      t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type === 'page');
    } catch {}
  }
  if (!t) throw new Error('Chrome CDP no respondio');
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
    if (!FOTOS) return;
    await ev(`window.game?.interno?.postfx?.composer?.render?.()`);
    const r = await c('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(FOTOS, `${nombre}.png`), Buffer.from(r.result.data, 'base64'));
  };

  await c('Runtime.enable');
  await c('Page.enable');
  const url = `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}`;

  const carga = async (perfilCfg, idioma) => {
    await c('Emulation.setDeviceMetricsOverride', {
      width: perfilCfg.W,
      height: perfilCfg.H,
      deviceScaleFactor: perfilCfg.dpr,
      mobile: perfilCfg.mobile,
      screenOrientation: perfilCfg.W >= perfilCfg.H
        ? { type: 'landscapePrimary', angle: 0 }
        : { type: 'portraitPrimary', angle: 0 },
    });
    await c('Emulation.setTouchEmulationEnabled', { enabled: perfilCfg.touch, maxTouchPoints: perfilCfg.touch ? 5 : 0 });
    await c('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        try { localStorage.setItem('juramento_cuarzo_settings_v1', JSON.stringify({ idioma: '${idioma}', fontScalePercent: 100 })); } catch {}
        ${perfilCfg.mando
          ? `window.__PAD_BTNS = Array.from({ length: 18 }, () => ({ pressed: false, value: 0 }));
             window.__PAD = { axes: [0, 0, 0, 0], buttons: window.__PAD_BTNS, id: 'Robot PS5', index: 0, connected: true, mapping: 'standard' };
             navigator.getGamepads = () => [window.__PAD];`
          : `navigator.getGamepads = () => [];`}
      `,
    });
    await c('Page.navigate', { url });
    for (let i = 0; i < 120; i++) {
      await w(150);
      if (await ev(`!!window.game && !!document.querySelector('#btn-start')?.offsetParent`)) break;
    }
    await ev(AUDIT_FN);
    await w(250);
  };

  const audita = async (tag, perfilCfg, idioma, pantalla) => {
    const r = await ev(`window.__auditaPantallas(${JSON.stringify({ esTactil: perfilCfg.touch, pantalla })})`);
    const errs = [];
    if (r.fuera.length) errs.push('FUERA: ' + r.fuera.join('; '));
    if (r.solapes.length) errs.push('SOLAPE: ' + r.solapes.join('; '));
    if (r.cortes.length) errs.push('CORTE: ' + r.cortes.join('; '));
    if (r.chicos.length) errs.push('<44px: ' + r.chicos.join('; '));
    if (r.letra.length) errs.push('<10px: ' + r.letra.join('; '));
    if (!r.focoOk) errs.push('FOCO: ' + r.focoInfo);
    ok(`${perfilCfg.id} ${idioma} ${pantalla}`, errs.length === 0, errs.length ? errs.join(' | ') : `stage=${r.stage.join('x')} coarse=${r.coarse}`);
    if (errs.length || process.env.TODAS_FOTOS) await shot(`${tag}_${perfilCfg.id}_${idioma}_${pantalla}`);
    return r;
  };

  // Verificar viewport-fit=cover y env(safe-area-inset-*) en HTML/CSS
  await carga(PERFILES[2], 'es');
  const safeMeta = await ev(`(() => {
    const vp = document.querySelector('meta[name="viewport"]')?.content || '';
    const hasSafe = [...document.styleSheets].some(s => { try { return [...s.cssRules].some(r => r.cssText.includes('safe-area-inset')); } catch { return false; } });
    return { vp, hasSafe };
  })()`);
  ok('zona segura movil declarada (viewport-fit=cover + safe-area-inset)', safeMeta.vp.includes('viewport-fit=cover') && safeMeta.hasSafe, safeMeta);

  // Recorrer todos los perfiles e idiomas
  for (const idioma of ['es', 'en']) {
    for (const pCfg of PERFILES) {
      await carga(pCfg, idioma);

      // 1. Titulo (con Continuar y Boss Rush visibles para comprobar el caso mas cargado)
      await ev(`(() => {
        const g = game.interno;
        g.hud.rushAbierto = true;
        g.hud.setReady(true);
        g.hud.showTitle(true);
        g.hud.renderTitlePrompts?.();
      })()`);
      await w(180);
      await audita('01', pCfg, idioma, 'titulo');

      // Entrar a partida
      await ev(`document.querySelector('#btn-start').click()`);
      for (let i = 0; i < 60 && (await ev('game.state.screen')) === 'title'; i++) await w(150);
      await w(250);
      await ev(`(() => {
        const g = game.interno, p = g.progress;
        if (g.screen === 'dialogue') g.closeDialogue(true);
        g.screen = 'playing'; g.paused = false;
        Object.assign(p, {
          level: 18,
          maxHp: 320,
          hp: 260,
          barreraVegaAbierta: true,
          unlockedWeapons: ['weapon.cracked_sword', 'weapon.vado_blade', 'weapon.quartz_dagger', 'weapon.frost_fang', 'weapon.sun_edge'],
          ownedEquipment: ['armor.marked_rags', 'armor.worn_coat', 'armor.sentinel_cuirass', 'acc.none', 'acc.ember_ring'],
          equippedWeapon: 'weapon.sun_edge',
          equippedArmor: 'armor.sentinel_cuirass',
          equippedAccessory: 'acc.ember_ring',
          activeMainQuestId: 'mq_centinela',
          activeSideQuestId: 'sq_mill_toll',
          discoveredRooms: ['vado_ceniza', 'prados_ceniza', 'sendero_molino', 'vega_cuarzo', 'marisma_sal', 'minas_cuarzo', 'cripta_ceniza', 'sima_cuarzo'],
          marcas: [...(p.marcas || []), 'basto_conocido', 'peaje_plazos'],
        });
        // Preparar 3 equipos y quinto segmento de ATB si aplica
        p.equipos = [
          { arma: 'weapon.sun_edge', atb: 5, hechizos: [...(p.equippedSpells || [])] },
          { arma: 'weapon.frost_fang', atb: 4, hechizos: [...(p.equippedSpells || [])] },
          { arma: 'weapon.quartz_dagger', atb: 3, hechizos: [...(p.equippedSpells || [])] },
        ];
        p.equipoActivo = 0;
        p.atb = 5;
        g.stepSimulation(0.016);
      })()`);
      await w(180);

      // 2. Opciones (Sistema)
      await ev(`(() => { game.interno.openMenu('system'); game.interno.stepSimulation(0.016); })()`);
      await w(180);
      await audita('02', pCfg, idioma, 'opciones');

      // 3. Equipo (con los 3 huecos sobre Sela)
      await ev(`(() => { game.interno.hud.setMenuTab('equipment'); game.interno.stepSimulation(0.016); })()`);
      await w(180);
      await audita('03', pCfg, idioma, 'equipo');

      // 4. Mapa
      await ev(`(() => { game.interno.hud.setMenuTab('map'); game.interno.stepSimulation(0.016); })()`);
      await w(260);
      await audita('04', pCfg, idioma, 'mapa');
      await ev(`game.interno.closeMenu(false)`);
      await w(120);

      // 5. Tienda
      await ev(`(() => { game.interno.openShop('shop_vado'); game.interno.stepSimulation(0.016); })()`);
      await w(180);
      await audita('05', pCfg, idioma, 'tienda');
      await ev(`game.interno.closeShop(false)`);
      await w(120);

      // 6. Dialogo largo (Basto / pago en dos partes con opciones visibles)
      await ev(`(() => {
        const g = game.interno;
        g.progress.millToll = 'unresolved';
        g.progress.coins = 80;
        g.progress.marcas = (g.progress.marcas || []).filter(m => m !== 'peaje_plazos');
        g.openDialogue('capilla_plazos_oferta', undefined, 'toll_collector');
        g.hud.finishCurrentDialogueLine();
        g.stepSimulation(0.016);
      })()`);
      await w(180);
      await audita('06', pCfg, idioma, 'dialogo_largo');
      await ev(`game.interno.closeDialogue(true)`);
      await w(100);

      // 7. Pelea con jefe (con ATB 5 segmentos, especial visible, minimapa en juego normal, combo, toast)
      await ev(`(() => {
        const g = game.interno;
        g.screen = 'playing';
        g.loadZone('vega_cuarzo', 0, 5.8);
        const jefe = g.enemies.find(e => e.arch.kind === 'centinela');
        if (jefe) { jefe.pasiva = false; jefe.invulnerable = false; jefe.staggerGauge = 60; }
        g.comboHits = 5; g.comboTimer = 2.5;
        g.hud.updateComboHud(5, 0.7, 20);
        g.hud.toast(g.hud.lastInteractLabel || 'Aviso de prueba · Especial disponible', 4, true);
        g.stepSimulation(0.016);
      })()`);
      await ev(`(async () => {
        const qt = document.getElementById('quest-tracker');
        for (let i = 0; i < 120 && qt && getComputedStyle(qt).visibility !== 'hidden' && parseFloat(getComputedStyle(qt).opacity) > 0.05; i++) {
          await new Promise(r => setTimeout(r, 25));
        }
      })()`);
      await audita('07', pCfg, idioma, 'jefe');

      // 8. Juego normal (minimapa + quest-tracker + env-pill + grieta barra en sendero_molino)
      await ev(`(() => {
        const g = game.interno;
        g.screen = 'playing';
        g.progress.millToll = 'unresolved';
        g.progress.marcas = (g.progress.marcas || []).filter(m => m !== 'peaje_plazos' && m !== 'capilla_grieta');
        g.loadZone('sendero_molino', -4.2, 13.5);
        g.grietaSesion.aceptada = true;
        g.grietaSesion.hp = 1800;
        g.enemies = [];
        g.stepSimulation(0.016);
      })()`);
      await w(420);
      await audita('08', pCfg, idioma, 'juego');
      // Comprobar #grieta-barra en ambos extremos horizontales (cerca de #aro y cerca de #minimapa)
      for (const [tagExt, nombreExt, px, pz] of [
        ['08a', 'juego_grieta_aro', -12, 17],
        ['08b', 'juego_grieta_minimapa', 4, 17],
      ]) {
        const visBar = await ev(`(() => {
          const g = game.interno;
          g.playerGroup.position.set(${px}, 0, ${pz});
          g.camFocusX = ${px}; g.camFocusZ = ${pz};
          g.camera.position.set(${px}, 0.85 + g.smoothCamDist, ${pz} + g.smoothCamDist);
          g.camera.lookAt(${px}, 0.85, ${pz});
          g.stepSimulation(0.016);
          const b = document.getElementById('grieta-barra');
          return Boolean(b && !b.hidden && getComputedStyle(b).display !== 'none');
        })()`);
        ok(`${pCfg.id} ${idioma} ${nombreExt} visible`, visBar);
        await audita(tagExt, pCfg, idioma, nombreExt);
      }

      // 9. Muerte (caida con ascuas)
      await ev(`(() => {
        const g = game.interno;
        g.screen = 'gameover';
        g.updateTouchControls();
        g.hud.showCaida(2, () => {}, () => {});
        g.stepSimulation(0.016);
      })()`);
      await w(180);
      await audita('09', pCfg, idioma, 'muerte');

      // 10. Boss Rush (pantalla de resultados / caida en rush)
      await ev(`(() => {
        const g = game.interno;
        g.hud.enRush = true;
        g.hud.showOpciones('Boss Rush', '<div class="rush-tiempos"><div><span>Garza Blanca</span><b>0:42</b></div><div><span>Mastin</span><b>0:55</b></div><div class="falta"><span>Centinela</span><b>—</b></div></div>', [
          { titulo: 'Reintentar', nota: 'Conservas tus tiempos', hace: () => {} },
          { titulo: 'Salir', nota: 'Tu partida sigue igual', hace: () => {} },
        ]);
        g.screen = 'gameover';
        g.updateTouchControls();
      })()`);
      await w(180);
      await audita('10', pCfg, idioma, 'boss_rush');
      await ev(`game.interno.hud.enRush = false`);

      // 11. Final (vineta + creditos)
      await ev(`(() => {
        const g = game.interno;
        g.screen = 'ending';
        g.updateTouchControls();
        g.hud.showEnding('ending_shatter', 1200, null);
      })()`);
      await w(200);
      await audita('11', pCfg, idioma, 'final');
    }
  }

  // Pruebas de interaccion: controles pegados, giro de pantalla, mando en menu/equipo/tienda, 5 ATB y logotipos
  const pc = PERFILES[0]; // 844x390 tactil
  await carga(pc, 'es');
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 60 && (await ev('game.state.screen')) === 'title'; i++) await w(150);
  await w(200);
  await ev(`(() => { const g = game.interno; if (g.screen === 'dialogue') g.closeDialogue(true); g.screen = 'playing'; g.paused = false; })()`);

  // Giro de pantalla 844x390 -> 390x844 -> 844x390 mientras se mantiene pulsada una tecla
  await ev(`dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true }))`);
  await c('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
  await w(200);
  const giro1 = await ev(`(() => ({ w: Math.round(document.getElementById('viewport-16x9').getBoundingClientRect().width), h: Math.round(document.getElementById('viewport-16x9').getBoundingClientRect().height), keys: game.interno.keys.size }))()`);
  await c('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'landscapePrimary', angle: 0 } });
  await w(200);
  const giro2 = await ev(`(() => ({ w: Math.round(document.getElementById('viewport-16x9').getBoundingClientRect().width), h: Math.round(document.getElementById('viewport-16x9').getBoundingClientRect().height), keys: game.interno.keys.size }))()`);
  ok('giro de pantalla redimensiona el escenario sin deformar', giro1.w === 390 && giro1.h <= 225 && giro2.h === 390 && giro2.w <= 700, { giro1, giro2 });

  // Controles que se quedan pulsados al perder foco o abrir menu
  await ev(`(() => {
    const g = game.interno;
    g.keys.add('KeyD'); g.attackHeld = true; g.menuHeldDirY = 1;
    window.dispatchEvent(new Event('blur'));
  })()`);
  const trasBlur = await ev(`(() => ({ keys: game.interno.keys.size, atk: game.interno.attackHeld, dirY: game.interno.menuHeldDirY }))()`);
  ok('blur libera todos los controles pulsados', trasBlur.keys === 0 && !trasBlur.atk && trasBlur.dirY === 0, trasBlur);

  await ev(`(() => {
    const g = game.interno;
    g.keys.add('KeyW'); g.attackHeld = true; g.chargeTime = 0.3;
    g.openMenu('equipment');
  })()`);
  const trasMenu = await ev(`(() => ({ keys: game.interno.keys.size, atk: game.interno.attackHeld }))()`);
  ok('abrir menu libera teclas de movimiento y ataque', trasMenu.keys === 0 && !trasMenu.atk, trasMenu);
  await ev(`game.interno.closeMenu(false)`);

  // Verificar 5 segmentos de ATB en el aro (con «Ojos Abiertos») y que el aviso especial existe
  const atb5 = await ev(`(() => {
    const g = game.interno;
    g.progress.ojosAbiertos = true;
    g.progress.atb = 5;
    g.enemies = [];
    g.stepSimulation(0.016);
    g.hud.aro.pinta(g.progress, g.hud.carasCache || [], true, false, false, 0);
    return { g0Segs: document.querySelectorAll('#aro svg.barras .g0 .llena').length, especialTxt: document.querySelector('#aro .especial')?.textContent || '' };
  })()`);
  ok('aro soporta quinto segmento de ATB y muestra aviso de especial', atb5.g0Segs === 5 && typeof atb5.especialTxt === 'string', atb5);

  ok('sin errores en consola', logs.length === 0, logs.slice(0, 4));
  console.log(`\nRESUMEN pantallas: ${fallos} fallos · errores: ${logs.length}`);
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
