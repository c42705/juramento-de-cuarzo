// Prueba de la Capilla de la Escarcha: grieta lateral (3000 HP, diálogo con advertencia, protecciones,
// etapas visuales, rotura y persistencia) y pago del peaje en dos partes (50 + 100).
// Capturas en .pruebas/capilla/: entera.png, dialogo.png, media.png, rota.png y hoja.jpg.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/capilla.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn, spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const R = path.resolve(import.meta.dirname, '../..');
const O = R + '/.pruebas/capilla';
const w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(O, { recursive: true });

const PW = 8900 + process.pid % 200;
const PD = PW + 300;
const perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', [
  '--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`,
  '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank',
], { stdio: 'ignore' });
registrarNavegador(ch);

let id = 0, bien = 0, mal = 0;
const pend = {}, logs = [];
const ok = (titulo, pass, detalle = '') => {
  pass ? bien++ : mal++;
  console.log(`[${pass ? ' ok ' : 'FALLO'}] ${titulo} -> ${typeof detalle === 'string' ? detalle : JSON.stringify(detalle)}`);
};

try {
  let t;
  for (let i = 0; i < 80 && !t; i++) {
    await w(200);
    try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type === 'page'); } catch {}
  }
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) pend[d.id]?.(d);
    else if (d.method === 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260));
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200));
  };
  const ev = async (e) => {
    const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(e.slice(0, 90) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 260));
    return r.result.result?.value;
  };
  const foto = async (nombre) => {
    await w(350);
    fs.writeFileSync(`${O}/${nombre}`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
  };

  await c('Runtime.enable');
  await c('Page.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', {
    source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}`
  });

  const carga = async () => {
    await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
    for (let i = 0; i < 120; i++) {
      await w(200);
      if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break;
    }
  };

  const empezar = async (btn = '#btn-start') => {
    await carga();
    await ev(`document.querySelector('${btn}').click()`);
    for (let i = 0; i < 60 && await ev('game.state.screen') === 'title'; i++) await w(200);
    await w(700);
    await ev(`(()=>{
      const g = game.interno;
      if (g.screen === 'dialogue') g.closeDialogue(false);
      window.CAP = {
        g,
        gx: -4.2,
        gz: 15.8,
        limpiaAvisos() {
          let n = 0;
          while (g.hud.isAcquisitionPopupOpen() && n++ < 10) {
            g.hud.dismissAcquisitionPopup?.();
            if (g.hud.isAcquisitionPopupOpen()) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }));
            game.sim(0.1);
          }
        },
        resetMolino(opts = {}) {
          g.closeDialogue(false);
          g.closeMenu?.(false);
          g.closeShop?.(false);
          const p = g.progress;
          p.marcas = [...(opts.marcas ?? [])];
          p.misionesHechas = [...(opts.misionesHechas ?? [])];
          p.misionPasos = {};
          p.journalNotes = [];
          p.millToll = opts.millToll ?? 'unresolved';
          p.pozoForzado = false;
          p.bossesDefeated = { centinela: false, maren: false, rey_ciego: false, ...(opts.bossesDefeated ?? {}) };
          p.fragmentos = { garza: false, mastin: false, confesor: false, ...(opts.fragmentos ?? {}) };
          p.subjefesVencidos = { garza: false, mastin: false, confesor: false, viejo: false, perforador: false, juez: false, ...(opts.subjefesVencidos ?? {}) };
          p.barreraVegaAbierta = false;
          p.inventory = { ...p.inventory, seal_pass: opts.seal_pass ?? 0 };
          p.coins = opts.coins ?? 0;
          p.level = opts.level ?? 1;
          p.equippedWeapon = opts.weapon ?? 'weapon.cracked_sword';
          p.unlockedWeapons = [...new Set(['weapon.cracked_sword', p.equippedWeapon])];
          p.atb = 3;
          g.shieldCooldownTimer = 0;
          g.loadZone('sendero_molino', opts.x ?? -4.2, opts.z ?? 18.2);
          g.enemies = opts.conEnemigos ? g.enemies : [];
          g.screen = 'playing';
          game.sim(0.35);
          this.limpiaAvisos();
        },
        acercaGrieta() {
          g.playerGroup.position.set(this.gx, 0, this.gz + 1.55);
          g.playerFacing.set(0, -1);
          g.rig.side = -1;
          g.updateProximityPrompts();
          game.sim(0.15);
        },
        golpeBasico(dmg) {
          g.attackCooldown = 0;
          g.playerRecoilTimer = 0;
          g.spawnSlashVfx(this.gx, this.gz, 1.8, dmg ?? g.getStats().atk, 'physical', undefined, 0xffffff, {
            particleCount: 4, sourceComboStep: 1, esBasico: true,
          });
          game.sim(0.25);
        },
        golpeEspecial(dmg = 400) {
          g.spawnSlashVfx(this.gx, this.gz, 2.2, dmg, 'fire', undefined, 0xff7820, {
            particleCount: 4, breaksParry: true, noCombo: true, sinAtb: true,
          });
          game.sim(0.25);
        },
        golpeHechizo(dmg = 250) {
          g.spawnProjectileVfx(this.gx, this.gz + 1.2, 0, -10, 0.4, 1.4, dmg, 'fire', undefined, 0xff7820, false, false);
          game.sim(0.3);
        },
        leeDialogo() {
          const h = g.hud;
          const lineas = [];
          for (let i = 0; i < 12 && g.screen === 'dialogue'; i++) {
            if (h.dlgTyping) h.finishCurrentDialogueLine();
            lineas.push(h.dlgText.textContent || '');
            if (h.dlgLineIdx < h.dlgLines.length - 1) {
              h.showDialogueLine(h.dlgLineIdx + 1);
              if (h.dlgTyping) h.finishCurrentDialogueLine();
            } else break;
          }
          const opciones = [...document.querySelectorAll('.dlg-choice-btn')].filter((b) => b.offsetParent).map((b) => b.innerText.trim());
          return { id: g.activeDialogueId, lineas: [...new Set(lineas)], opciones };
        },
        eligeOpcion(texto) {
          const h = g.hud;
          while (g.screen === 'dialogue' && (h.dlgTyping || h.dlgLineIdx < h.dlgLines.length - 1)) {
            if (h.dlgTyping) h.finishCurrentDialogueLine();
            else { h.showDialogueLine(h.dlgLineIdx + 1); if (h.dlgTyping) h.finishCurrentDialogueLine(); }
          }
          const bs = [...document.querySelectorAll('.dlg-choice-btn')].filter((b) => b.offsetParent);
          const idx = bs.findIndex((b) => b.innerText.includes(texto));
          if (idx < 0) return { ok: false, opciones: bs.map((b) => b.innerText.trim()) };
          h.dlgLockoutTimer = 0;
          bs[idx].click();
          game.sim(0.25);
          this.limpiaAvisos();
          return { ok: true, screen: g.screen, dlg: g.activeDialogueId, toast: h.toastEl.textContent };
        },
        hablaCon(npcId, ...opciones) {
          const inter = g.currentZone.interactables.find((i) => i.id === npcId);
          if (!inter) return { ok: false, err: 'sin npc ' + npcId };
          g.playerGroup.position.set(inter.x, 0, inter.z + 1.2);
          g.updateProximityPrompts();
          g.triggerInteract();
          game.sim(0.2);
          const vistos = [];
          for (let n = 0; n < 40 && g.screen === 'dialogue'; n++) {
            if (vistos.at(-1) !== g.activeDialogueId) vistos.push(g.activeDialogueId);
            const h = g.hud;
            if (h.dlgTyping) { h.finishCurrentDialogueLine(); continue; }
            if (h.dlgLineIdx < h.dlgLines.length - 1) { h.showDialogueLine(h.dlgLineIdx + 1); continue; }
            const bs = [...document.querySelectorAll('.dlg-choice-btn')].filter((b) => b.offsetParent);
            let idx = -1;
            for (const o of opciones) {
              const i = bs.findIndex((b) => b.innerText.includes(o));
              if (i >= 0) { idx = i; break; }
            }
            if (idx < 0) return { ok: true, screen: g.screen, dlg: g.activeDialogueId, vistos, opciones: bs.map((b) => b.innerText.trim()), toast: h.toastEl.textContent };
            h.dlgLockoutTimer = 0;
            bs[idx].click();
            game.sim(0.2);
            this.limpiaAvisos();
          }
          return { ok: true, screen: g.screen, dlg: g.activeDialogueId, vistos, toast: g.hud.toastEl.textContent };
        },
        estado() {
          const p = g.progress;
          const b = document.getElementById('grieta-barra');
          return {
            screen: g.screen,
            zone: g.currentZone?.id,
            coins: p.coins,
            millToll: p.millToll,
            seal_pass: p.inventory.seal_pass ?? 0,
            marcas: [...(p.marcas ?? [])],
            misionesHechas: [...(p.misionesHechas ?? [])],
            hp: g.grietaSesion.hp,
            maxHp: g.grietaSesion.maxHp,
            aceptada: g.grietaSesion.aceptada,
            etapa: g.grietaSesion.etapa,
            grietaVisible: Boolean(g.currentZone?.grieta?.grupo.visible),
            portalVisible: Boolean(g.currentZone?.grieta?.portalVisual.visible),
            barraVisible: Boolean(b && !b.hidden),
            barraTexto: b ? b.textContent : '',
            colliderGrieta: Boolean(g.currentZone?.colliders.some((c) => c.id === 'grieta_capilla')),
            portalesCapilla: (g.currentZone?.portals ?? []).filter((po) => po.targetZone === 'capilla_escarcha').map((po) => ({ x: po.x, z: po.z, label: po.label, gateId: po.gateId })),
            minimapHidden: Boolean(document.getElementById('minimapa')?.hidden),
            rivalCerca: g.enemies.some((e) => !e.dead && Math.hypot(e.x - g.playerGroup.position.x, e.z - g.playerGroup.position.z) <= 7.5),
          };
        }
      };
    })()`);
  };

  await empezar();

  // 1. Grieta entera y visible en sendero_molino sin tapar pasos ni al Recaudador
  const ini = await ev(`(()=>{
    CAP.resetMolino({ coins: 0 });
    const g = CAP.g;
    const z = g.currentZone;
    const rec = z.interactables.find(i => i.id === 'toll_collector');
    const mainPortal = z.portals.find(p => p.targetZone === 'capilla_escarcha');
    const distRec = Math.hypot(rec.x - CAP.gx, rec.z - CAP.gz);
    const distRoad = Math.abs(CAP.gx - 0);
    const distMain = mainPortal ? Math.hypot(mainPortal.x - CAP.gx, mainPortal.z - CAP.gz) : 0;
    g.playerGroup.position.set(-2.4, 0, 18.8);
    game.sim(0.5);
    return {
      est: CAP.estado(),
      distRec: +distRec.toFixed(2),
      distRoad: +distRoad.toFixed(2),
      distMain: +distMain.toFixed(2),
      tieneHueco: Boolean(z.grieta?.hueco),
      tieneHalo: Boolean(z.grieta?.halo),
      tieneBloques: Boolean(z.grieta?.grupo.children.length >= 2),
      bloqueoInicial: (() => { g.playerGroup.position.set(0,0,19.5); g.updateProximityPrompts(); return g.nearestInteractLabel; })(),
    };
  })()`);
  await ev(`CAP.g.playerGroup.position.set(-2.2, 0, 18.8); document.getElementById('zona-logo')?.replaceChildren(); document.getElementById('fundido-zona')?.classList.remove('activo'); game.sim(0.5);`);
  await w(400);
  await foto('entera.png');
  ok('grieta visible en sendero_molino sin tapar paso ni Recaudador',
    ini.est.grietaVisible && ini.est.colliderGrieta && !ini.est.portalVisible && ini.tieneHueco && ini.tieneHalo && ini.distRec > 10 && ini.distRoad >= 3.5 && ini.distMain > 4,
    { distRec: ini.distRec, distRoad: ini.distRoad, distMain: ini.distMain, bloqueada: ini.bloqueoInicial });
  ok('minimapa activo en sendero_molino', !ini.est.minimapHidden, { minimapHidden: ini.est.minimapHidden });

  // 2. Primer golpe NO quita vida, abre diálogo con 2 opciones y sin números de final
  await ev(`CAP.acercaGrieta(); CAP.golpeBasico(250);`);
  const dlg = await ev(`CAP.leeDialogo()`);
  await foto('dialogo.png');
  const estDlg = await ev(`CAP.estado()`);
  const textoDlg = dlg.lineas.join(' ');
  ok('primer golpe abre diálogo sin quitar vida',
    estDlg.screen === 'dialogue' && dlg.id === 'capilla_grieta_examinar' && estDlg.hp === 3000 && !estDlg.aceptada && dlg.opciones.length === 2,
    { hp: estDlg.hp, dlgId: dlg.id, opciones: dlg.opciones });
  ok('advertencia menciona consecuencias sin números de final',
    /consecuenc/i.test(textoDlg) && !/final\s*(i+|1|2|3)/i.test(textoDlg),
    textoDlg);

  // 3. Elegir "Dejarla en paz" no hace nada; un golpe posterior vuelve a preguntar
  const deja = await ev(`CAP.eligeOpcion('Dejarla en paz')`);
  const estDeja = await ev(`CAP.estado()`);
  await ev(`CAP.acercaGrieta(); CAP.golpeBasico(200);`);
  const dlg2 = await ev(`CAP.leeDialogo()`);
  ok('dejarla en paz no cambia nada y el siguiente golpe vuelve a preguntar',
    deja.ok && estDeja.screen === 'playing' && estDeja.hp === 3000 && !estDeja.aceptada && !estDeja.marcas.includes('capilla_grieta') && dlg2.id === 'capilla_grieta_examinar',
    { hp: estDeja.hp, dlg2: dlg2.id });
  await ev(`CAP.eligeOpcion('Dejarla en paz')`);

  // 4. Especial, hechizo y golpe en pelea NO la dañan ni abren diálogo sin aceptar
  const prot = await ev(`(()=>{
    CAP.acercaGrieta();
    CAP.golpeEspecial(900);
    const trasEsp = CAP.estado();
    CAP.golpeHechizo(600);
    const trasHec = CAP.estado();
    CAP.g.spawnEnemy('test_aco', 'acolito', CAP.gx + 2.2, CAP.gz + 1.5);
    CAP.acercaGrieta();
    CAP.golpeBasico(300);
    const trasPelea = CAP.estado();
    CAP.g.enemies = [];
    return { trasEsp, trasHec, trasPelea };
  })()`);
  ok('especial no daña ni abre diálogo antes de aceptar',
    prot.trasEsp.hp === 3000 && prot.trasEsp.screen === 'playing' && !prot.trasEsp.aceptada,
    { hp: prot.trasEsp.hp, screen: prot.trasEsp.screen });
  ok('hechizo no daña ni abre diálogo antes de aceptar',
    prot.trasHec.hp === 3000 && prot.trasHec.screen === 'playing' && !prot.trasHec.aceptada,
    { hp: prot.trasHec.hp, screen: prot.trasHec.screen });
  ok('golpe en pelea con enemigos cerca no daña ni abre diálogo',
    prot.trasPelea.rivalCerca && prot.trasPelea.hp === 3000 && prot.trasPelea.screen === 'playing' && !prot.trasPelea.aceptada,
    { rivalCerca: prot.trasPelea.rivalCerca, hp: prot.trasPelea.hp, screen: prot.trasPelea.screen });

  // 5. Aceptar, dañar a ~1500 HP, ver barra y grietas crecientes, conservar daño en la zona
  await ev(`CAP.acercaGrieta(); CAP.golpeBasico(50); CAP.eligeOpcion('Seguir golpeando');`);
  await ev(`CAP.acercaGrieta(); CAP.golpeBasico(1500); CAP.g.playerGroup.position.set(-2.2, 0, 18.4); game.sim(0.6);`);
  const media = await ev(`CAP.estado()`);
  const etapasMedia = await ev(`({ etapa0: CAP.g.currentZone.grieta.etapas[0].visible, g0: CAP.g.currentZone.grieta.grietas[0].visible, g1: CAP.g.currentZone.grieta.grietas[1].visible, scaleY: +CAP.g.currentZone.grieta.grupo.scale.y.toFixed(2) })`);
  await foto('media.png');
  ok('a medio romper conserva daño en la zona y muestra barra y grietas',
    media.aceptada && media.hp === 1500 && media.barraVisible && media.barraTexto.includes('1500 / 3000') && !etapasMedia.etapa0 && etapasMedia.g0 && etapasMedia.g1,
    { hp: media.hp, barra: media.barraTexto, etapasMedia });

  // Salir y volver antes de romperla reinicia el daño (solo se conserva sin salir de la zona)
  const reinicio = await ev(`(()=>{
    CAP.g.loadZone('prados_ceniza', 16.2, 0);
    game.sim(0.2);
    CAP.g.loadZone('sendero_molino', -4.2, 18.2);
    game.sim(0.2);
    return CAP.estado();
  })()`);
  ok('salir de la zona antes de romperla reinicia HP', reinicio.hp === 3000 && !reinicio.aceptada && reinicio.grietaVisible, { hp: reinicio.hp, aceptada: reinicio.aceptada });

  // 6. Romperla hasta 0 HP -> marcas, guardado, recarga, abierta para siempre, millToll unresolved
  await ev(`CAP.acercaGrieta(); CAP.golpeBasico(20); CAP.eligeOpcion('Seguir golpeando');`);
  await ev(`CAP.acercaGrieta(); CAP.golpeBasico(1500); CAP.golpeEspecial(1500); CAP.g.playerGroup.position.set(-2.2, 0, 18.4); document.getElementById('zona-logo')?.replaceChildren(); document.getElementById('fundido-zona')?.classList.remove('activo'); game.sim(0.6);`);
  const rota = await ev(`CAP.estado()`);
  await w(500);
  await foto('rota.png');
  ok('al romperse pone marcas, oculta muro y abre el boquete sin resolver el peaje',
    rota.hp === 0 && rota.marcas.includes('capilla_grieta') && rota.marcas.includes('capilla_abierta') &&
    rota.millToll === 'unresolved' && !rota.grietaVisible && rota.portalVisible && !rota.colliderGrieta &&
    !rota.barraVisible && rota.portalesCapilla.length >= 2,
    { marcas: rota.marcas, millToll: rota.millToll, portales: rota.portalesCapilla.length });

  // Guardar y recargar -> sigue abierta para siempre
  await w(200);
  await empezar('#btn-continue');
  const trasRecarga = await ev(`CAP.estado()`);
  ok('tras guardar y cargar sigue abierta para siempre',
    trasRecarga.marcas.includes('capilla_grieta') && trasRecarga.marcas.includes('capilla_abierta') &&
    !trasRecarga.grietaVisible && trasRecarga.portalVisible && !trasRecarga.colliderGrieta,
    { zone: trasRecarga.zone, marcas: trasRecarga.marcas, portalVisible: trasRecarga.portalVisible });

  // Entrar a Capilla por el boquete, volver a sendero_molino, y probar fragmento del Confesor + barrera de Vega sin Pozo forzado
  const viaje = await ev(`(()=>{
    const pBoq = CAP.g.currentZone.portals.find(po => po.targetZone === 'capilla_escarcha' && Math.hypot(po.x - CAP.gx, po.z - (CAP.gz - 0.35)) < 1.5);
    if (!pBoq) return { err: 'sin portal boquete' };
    CAP.g.playerGroup.position.set(pBoq.x, 0, pBoq.z);
    CAP.g.updateProximityPrompts();
    const lEntra = CAP.g.nearestInteractLabel;
    CAP.g.loadZone('capilla_escarcha', 0, -16.2);
    game.sim(0.2);
    const vuelta = CAP.g.currentZone.portals.find(po => po.targetZone === 'sendero_molino');
    CAP.g.loadZone('sendero_molino', vuelta.targetX, vuelta.targetZ);
    game.sim(0.2);
    const vuelve = { x: CAP.g.playerGroup.position.x, z: CAP.g.playerGroup.position.z, enMolino: CAP.g.currentZone.id === 'sendero_molino' };
    // Reunir fragmento del Confesor y abrir barrera de Vega con el peaje ignorado
    CAP.g.progress.fragmentos = { garza: true, mastin: true, confesor: true };
    CAP.g.loadZone('vega_cuarzo', 0, 12.5);
    CAP.g.abreBarreraVega();
    return {
      lEntra,
      vuelve,
      barreraAbierta: CAP.g.progress.barreraVegaAbierta,
      pozoForzado: CAP.g.progress.pozoForzado,
      millToll: CAP.g.progress.millToll,
    };
  })()`);
  ok('viaje por boquete y vuelta desde Capilla + barrera de Vega sin Pozo forzado',
    Boolean(viaje.lEntra) && viaje.vuelve.enMolino && viaje.barreraAbierta && !viaje.pozoForzado && viaje.millToll === 'unresolved',
    viaje);

  // Pagar después de romper la grieta sigue siendo posible
  const pagoDesp = await ev(`(()=>{
    CAP.resetMolino({ marcas: ['capilla_grieta', 'capilla_abierta'], coins: 200 });
    return CAP.hablaCon('toll_collector', 'Pagar 150');
  })()`);
  const estPagoDesp = await ev(`CAP.estado()`);
  ok('pagar después de romper la grieta sigue funcionando',
    pagoDesp.ok && estPagoDesp.millToll === 'paid' && estPagoDesp.seal_pass > 0 && estPagoDesp.coins === 50,
    { millToll: estPagoDesp.millToll, seal_pass: estPagoDesp.seal_pass, coins: estPagoDesp.coins });

  // 7. Líneas breves si el peaje ya se pagó o rechazó
  const pagado = await ev(`(()=>{
    CAP.resetMolino({ millToll: 'paid', seal_pass: 1 });
    CAP.acercaGrieta();
    const label = CAP.g.nearestInteractLabel;
    CAP.golpeBasico(500);
    const trasGolpe = CAP.estado();
    const res = CAP.hablaCon('capilla_grieta');
    return { label, trasGolpe, res };
  })()`);
  ok('peaje pagado: grieta no se daña y muestra línea breve',
    pagado.trasGolpe.hp === 3000 && pagado.trasGolpe.screen === 'playing' && pagado.res.vistos.includes('capilla_grieta_pagado'),
    { label: pagado.label, vistos: pagado.res.vistos });

  const rechazado = await ev(`(()=>{
    CAP.resetMolino({ millToll: 'refused' });
    CAP.acercaGrieta();
    const label = CAP.g.nearestInteractLabel;
    CAP.golpeBasico(500);
    const trasGolpe = CAP.estado();
    const res = CAP.hablaCon('capilla_grieta');
    return { label, trasGolpe, res };
  })()`);
  ok('peaje rechazado: grieta no se daña y muestra línea breve',
    rechazado.trasGolpe.hp === 3000 && rechazado.trasGolpe.screen === 'playing' && rechazado.res.vistos.includes('capilla_grieta_rechazado'),
    { label: rechazado.label, vistos: rechazado.res.vistos });

  // 8. Pago en dos partes: 50 abren la reja (peaje_plazos), 100 saldan (peaje_pagado + seal_pass)
  const sin50 = await ev(`(()=>{
    CAP.resetMolino({ coins: 20 });
    return CAP.hablaCon('toll_collector', 'dos partes', 'Pagar 50 monedas');
  })()`);
  const estSin50 = await ev(`CAP.estado()`);
  ok('plazos con 20 monedas avisa y no abre la reja',
    /20\/50/.test(sin50.toast || '') && !estSin50.marcas.includes('peaje_plazos') && estSin50.coins === 20,
    { toast: sin50.toast, coins: estSin50.coins, marcas: estSin50.marcas });

  const con50 = await ev(`(()=>{
    CAP.resetMolino({ coins: 60 });
    const res = CAP.hablaCon('toll_collector', 'dos partes', 'Pagar 50 monedas', 'Marcharse');
    CAP.acercaGrieta();
    const gr = CAP.hablaCon('capilla_grieta');
    // Verificar puerta abierta, misión aún no terminada y descuento del Clérigo aún en 1.0
    const g = CAP.g;
    g.playerGroup.position.set(0, 0, 19.5);
    g.updateProximityPrompts();
    const labelPortal = g.nearestInteractLabel;
    const descClerigo = g.hud.getShopDiscount?.(g.progress) ?? (g.progress.millToll === 'paid' ? 0.85 : g.progress.millToll === 'refused' ? 1.2 : 1.0);
    // Final I no disponible mientras no se salde
    g.progress.coins = 5000;
    g.progress.worldTimeHours = 22;
    g.progress.barreraVegaAbierta = true;
    g.progress.subjefesVencidos = { garza: true, mastin: true, confesor: true, viejo: true, perforador: true, juez: true };
    g.progress.unlockedWeapons.push('weapon.sun_edge', 'weapon.frost_fang', 'weapon.night_verdict');
    g.progress.marcas.push('pagina_leida');
    g.openDialogue('altar_ready');
    const opsAltar = CAP.leeDialogo().opciones;
    g.closeDialogue(false);
    g.progress.coins = 10;
    return { res, gr: gr.vistos, est: CAP.estado(), labelPortal, descClerigo, opsAltar };
  })()`);
  ok('50 monedas abren la reja con peaje_plazos pero sin seal_pass ni Final I',
    con50.est.coins === 10 && con50.est.marcas.includes('peaje_plazos') && con50.est.millToll === 'unresolved' &&
    con50.est.seal_pass === 0 && !con50.est.misionesHechas.includes('sq_mill_toll') &&
    !/Sellado/i.test(con50.labelPortal || '') && con50.descClerigo === 1.0 &&
    !con50.opsAltar.some((o) => /cinco mil/i.test(o)) && con50.gr.includes('capilla_grieta_plazos'),
    { coins: con50.est.coins, portal: con50.labelPortal, gr: con50.gr, opsAltar: con50.opsAltar });

  const sin100 = await ev(`(()=>{
    CAP.g.progress.coins = 40;
    return CAP.hablaCon('toll_collector', 'Pagar las 100');
  })()`);
  const estSin100 = await ev(`CAP.estado()`);
  ok('saldar con 40 monedas avisa y mantiene peaje_plazos',
    /40\/100/.test(sin100.toast || '') && estSin100.marcas.includes('peaje_plazos') && estSin100.millToll === 'unresolved',
    { toast: sin100.toast, marcas: estSin100.marcas });

  const con100 = await ev(`(()=>{
    CAP.g.progress.coins = 120;
    const res = CAP.hablaCon('toll_collector', 'Pagar las 100', 'Marcharse');
    return { res, est: CAP.estado() };
  })()`);
  ok('100 monedas saldan la deuda, quitan peaje_plazos y dan salvoconducto',
    con100.est.coins === 20 && !con100.est.marcas.includes('peaje_plazos') && con100.est.millToll === 'paid' &&
    con100.est.seal_pass > 0 && con100.est.misionesHechas.includes('sq_mill_toll'),
    { coins: con100.est.coins, millToll: con100.est.millToll, seal_pass: con100.est.seal_pass, hechas: con100.est.misionesHechas });

  // 8b. Si el peaje se resuelve tras aceptar golpear la grieta, no sigue recibiendo daño ni se oculta la barra en avisos
  const grietaResuelta = await ev(`(()=>{
    CAP.resetMolino({ coins: 200 });
    CAP.acercaGrieta();
    CAP.golpeBasico(50);
    CAP.eligeOpcion('Seguir golpeando');
    CAP.golpeBasico(400);
    const hpAntes = CAP.estado().hp;
    const visAntes = CAP.estado().barraVisible;
    // Simular aviso de adquisición abierto: debe ocultar #grieta-barra
    CAP.g.hud.enqueueAcquisitionPopup({ id: 'potion_minor', kind: 'key', categoryLabel: 'Prueba', rarity: 'COMMON', icon: '', name: 'Prueba', statsText: '', description: '' });
    game.sim(0.05);
    const visConPopup = CAP.estado().barraVisible;
    while (CAP.g.hud.isAcquisitionPopupOpen()) CAP.g.hud.dismissAcquisitionPopup();
    game.sim(0.05);
    const visTrasPopup = CAP.estado().barraVisible;
    // Resolver peaje (pagado) y volver a golpear la grieta
    CAP.g.progress.millToll = 'paid';
    game.sim(0.05);
    const estTrasPeaje = CAP.estado();
    CAP.golpeBasico(9999);
    const estTrasGolpe = CAP.estado();
    return { hpAntes, visAntes, visConPopup, visTrasPopup, estTrasPeaje, estTrasGolpe };
  })()`);
  ok('barra de grieta se oculta durante aviso de adquisición y reaparece al cerrarlo',
    grietaResuelta.visAntes && !grietaResuelta.visConPopup && grietaResuelta.visTrasPopup,
    { antes: grietaResuelta.visAntes, conPopup: grietaResuelta.visConPopup, tras: grietaResuelta.visTrasPopup });
  ok('resolver el peaje tras aceptar la grieta cancela el daño y no registra capilla_grieta',
    !grietaResuelta.estTrasPeaje.aceptada && !grietaResuelta.estTrasPeaje.barraVisible &&
    grietaResuelta.estTrasGolpe.hp === grietaResuelta.hpAntes &&
    !grietaResuelta.estTrasGolpe.marcas.includes('capilla_grieta') &&
    !grietaResuelta.estTrasGolpe.barraVisible,
    { hpAntes: grietaResuelta.hpAntes, hpDespues: grietaResuelta.estTrasGolpe.hp, aceptada: grietaResuelta.estTrasPeaje.aceptada, marcas: grietaResuelta.estTrasGolpe.marcas });

  // 9. Comprobación rápida de textos en inglés
  const en = await ev(`(()=>{
    CAP.g.setIdioma('en');
    CAP.resetMolino({ coins: 60 });
    CAP.acercaGrieta();
    CAP.golpeBasico(50);
    const dGrieta = CAP.leeDialogo();
    CAP.g.closeDialogue(false);
    CAP.g.setIdioma('es');
    return dGrieta;
  })()`);
  ok('diálogo de la grieta traducido al inglés',
    /consequences/i.test(en.lineas.join(' ')) && en.opciones.some((o) => /Leave it alone/i.test(o)),
    en);

  // Construir hoja.jpg 2x2 con las 4 capturas
  const py = `
from PIL import Image, ImageDraw
import os
O = ${JSON.stringify(O)}
items = [
    ("entera.png", "1. Grieta entera"),
    ("dialogo.png", "2. Dialogo de advertencia"),
    ("media.png", "3. A medio romper (~1500/3000)"),
    ("rota.png", "4. Grieta rota (boquete abierto)"),
]
tw, th = 640, 404
sheet = Image.new("RGB", (tw * 2, th * 2), (10, 12, 18))
d = ImageDraw.Draw(sheet)
for i, (fn, label) in enumerate(items):
    im = Image.open(os.path.join(O, fn)).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
    x = (i % 2) * tw
    y = (i // 2) * th
    sheet.paste(im, (x, y))
    d.rectangle((x + 8, y + 8, x + 290, y + 32), fill=(10, 12, 18))
    d.text((x + 14, y + 14), label, fill=(243, 225, 190))
sheet.save(os.path.join(O, "hoja.jpg"), quality=90)
print("OK hoja.jpg", os.path.getsize(os.path.join(O, "hoja.jpg")))
`;
  const rPy = spawnSync('python3', ['-I', '-c', py], { encoding: 'utf8' });
  ok('hoja.jpg generada', rPy.status === 0 && fs.existsSync(`${O}/hoja.jpg`), (rPy.stdout || rPy.stderr).trim());

  ok('sin errores en consola', logs.length === 0, logs);
  console.log(`\nRESUMEN capilla.mjs: ${bien} ok, ${mal} fallos`);
  if (mal > 0) process.exitCode = 1;
} finally {
  try { ch.kill(); } catch {}
  try { srv.kill(); } catch {}
  limpiarPerfil(perfil);
}
