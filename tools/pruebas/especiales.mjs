// Especiales propios de las seis armas, golpe distinto en d/f, mejoras por nivel, Salitre, pasiva de Vado y capturas.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/especiales.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), D = R + '/.pruebas/especiales', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(D, { recursive: true });
const PW = 9400 + (process.pid % 200), PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1600,960', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, fallos = 0; const pend = {}, logs = [];
const ok = (titulo, bien, detalle = '') => { if (!bien) fallos++; console.log(`[${bien ? ' bien ' : ' FALLO'}] ${titulo}${detalle !== '' ? ' -> ' + (typeof detalle === 'string' ? detalle : JSON.stringify(detalle)) : ''}`); };
try {
  let t; for (let i = 0; i < 300 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value).join(' ').slice(0, 300)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 300)); return r.result.result?.value; };
  const J = async (e) => { const r = await ev(`JSON.stringify((()=>{const g=game.interno,p=g.progress;{${e}}})())`); try { return JSON.parse(r); } catch { return r; } };
  const url = `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}`;
  await c('Runtime.enable'); await c('Page.enable'); await c('Network.enable'); await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Page.navigate', { url });
  for (let i = 0; i < 160; i++) { await w(150); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 80 && await ev('game.state.screen') == 'title'; i++) await w(150);
  await w(450);
  await ev(`(()=>{const g=game.interno,p=g.progress;if(g.screen==='dialogue')g.closeDialogue?.(true);g.screen='playing';g.paused=false;g.updateTouchControls?.();g.loadZone('vado_ceniza',0,6);return true})()`);

  // Helpers que viven en la pagina
  await ev(`
    window.ESP = (() => {
      const G = () => game.interno, P = () => G().progress;
      const limpiar = () => {
        const g = G();
        g.closeMenu?.(false); g.closeShop?.(false); if (g.screen === 'dialogue') g.closeDialogue?.(true);
        g.screen = 'playing'; g.paused = false;
        for (const e of g.enemies) { e.dead = true; try { g.scene.remove(e.group); } catch {} }
        g.enemies = []; g.vfxList.forEach((v) => { try { g.vfxGroup.remove(v.mesh); } catch {} }); g.vfxList = []; g.diferidos = []; g.marcas = [];
        g.playerStatuses = []; g.statusProtection = {}; g.stoneTimer = 0; g.staggerBlock = 0; g.staggerImmune = 0;
        g.invulnTimer = 0; g.attackCooldown = 0; g.arteCd = 0; g.dodgeTimer = 0; g.dodgeCooldown = 0; g.playerRecoilTimer = 0;
        g.hitstopTimer = 0; g.hitComboCount = 0; g.hitComboTimer = 0; g.contraTimer = 0; g.caidaMuerte = 0; g.derrotaPedida = false;
        g.vadoRitmo = 0; g.vadoRitmoTimer = 0; g.rig.cancel?.(); g.keys.clear();
        g.playerGroup.position.set(0, 0, 6); g.velSela.set(0, 0); g.playerKbVx = 0; g.playerKbVz = 0; g.playerFacing.set(1, 0); g.rig.side = 1;
        g.cadena = ''; g.comboResetTimer = 0; g.ecoEstoque = 0;
        g.blockActive = false; g.shieldActiveTimer = 0; g.shieldCooldownTimer = 0; g.shieldPoise = 100;
        g.hud?.updateShieldSkillHud?.(0, g.shieldMaxDuration, 0, g.shieldMaxCooldown, 100);
      };
      let seq = 0;
      const dummy = (x, z, extra = {}) => {
        const g = G(); g.spawnEnemy('test_esp_' + (++seq), 'sabueso', x, z); const e = g.enemies.at(-1);
        e.arch = { ...e.arch, element: extra.el ?? 'physical', weakness: extra.weak ?? 'fire', isBoss: false, speed: 0, aggroRange: 0, attackRange: 0 };
        e.esSubjefe = Boolean(extra.sub); e.maxHp = extra.hp ?? 1e7; e.hp = e.maxHp; e.nivel = 1;
        e.statuses = []; e.staggerGauge = 0; e.parryStanceTimer = 0; e.parryCooldown = 99; e.invulnerable = false;
        e.kbVx = 0; e.kbVz = 0; e.cooldown = 999; e.specialCooldown = 999; e.telegraph = 0; e.dead = false;
        return e;
      };
      const preparar = (arma, nivel) => {
        const g = G(), p = P();
        limpiar();
        if (!p.unlockedWeapons.includes(arma)) p.unlockedWeapons.push(arma);
        game.nivel(nivel ?? 1); game.equipa(arma); g.screen = 'playing'; p.paused = false;
        return g;
      };
      const medir = (arma, cfg = {}) => {
        const g = G(), p = P();
        const nivel = cfg.nivel ?? 1;
        preparar(arma, nivel);
        p.hp = cfg.hpFrac !== undefined ? Math.max(1, Math.floor(p.maxHp * cfg.hpFrac)) : p.maxHp;
        p.atb = cfg.atb ?? 2.5;
        g.playerGroup.position.set(cfg.px ?? 0, 0, cfg.pz ?? 6); g.playerFacing.set(cfg.fx ?? 1, cfg.fz ?? 0);
        const enemigos = (cfg.enemigos ?? [[2.5, 6]]).map(([x, z, ex]) => dummy(x, z, ex || {}));
        const hp0 = enemigos.map((e) => e.hp);
        const origUpd = g.updateEnemies; g.updateEnemies = () => {};
        const origRand = Math.random; Math.random = () => 0.5;
        const base = [], opts = [];
        const od = g.damageEnemy;
        g.damageEnemy = function (e, dmg, el, st, isDot, o) {
          if (!isDot) { base.push(dmg); opts.push(o || {}); }
          return od.apply(this, arguments);
        };
        const slashes = [], proys = [], arcos = [], cruces = [], grietas = [], lineas = [];
        const os = g.spawnSlashVfx, op = g.spawnProjectileVfx;
        g.spawnSlashVfx = function (...a) { slashes.push({ x: a[0], z: a[1], r: a[2], dmg: a[3], element: a[4], status: a[5], opts: a[7] }); return os.apply(this, a); };
        g.spawnProjectileVfx = function (...a) { proys.push({ x: a[0], z: a[1], vx: a[2], vz: a[3], life: a[4], r: a[5], dmg: a[6], element: a[7], status: a[8], forma: a[13], extra: a[14] }); return op.apply(this, a); };
        const og = g.magia.golpeEspecial;
        g.magia.golpeEspecial = function (tipo, x, z, fx, fz, c1, c2, c3, p = {}) {
          if (tipo === 'ultimoFilo') arcos.push({ kind: 5, r: p.radio ?? 0, x, z });
          else if (tipo === 'corriente') arcos.push({ kind: 6, r: p.radio ?? 0, x, z });
          else if (tipo === 'facetas') { for (let i = 0; i < (p.lineas ?? 8); i++) cruces.push({ size: p.tamano ?? 0 }); }
          else if (tipo === 'marea') arcos.push({ kind: 8, r: p.radio ?? 0, x, z });
          else if (tipo === 'derrumbe') grietas.push({ len: p.largo ?? 0, width: p.ancho ?? 0 });
          else if (tipo === 'aguja') lineas.push({ len: p.largo ?? 0, kind: 10 });
          return og.apply(this, arguments);
        };
        const st = g.getStats(); const D = Math.round(st.atk * 1.7 + st.mag);
        let error = null;
        try {
          g.arteLegendario();
          game.sim(cfg.tiempo ?? 2.4);
        } catch (e) { error = String(e); }
        g.damageEnemy = od; g.spawnSlashVfx = os; g.spawnProjectileVfx = op;
        g.magia.golpeEspecial = og;
        g.updateEnemies = origUpd; Math.random = origRand;
        return {
          error, D, baseSum: base.reduce((s, x) => s + x, 0), base, opts,
          hpLoss: enemigos.map((e, i) => +(hp0[i] - e.hp).toFixed(2)),
          status: enemigos.map((e) => e.statuses.map((s) => ({ t: s.type, r: +s.remaining.toFixed(2) }))),
          atb: +p.atb.toFixed(2), level: p.level, potencia: Math.pow(17, (p.level - 1) / 69),
          player: { x: +g.playerGroup.position.x.toFixed(2), z: +g.playerGroup.position.z.toFixed(2) },
          deferidos: g.diferidos.length, slashes, proys, arcos, cruces, grietas, lineas,
        };
      };
      const facetasMuro = () => {
        const g = G(), p = P();
        preparar('weapon.quartz_dagger', 1);
        const b = g.currentZone.bounds;
        const px = b.maxX - 2.2, pz = (b.minZ + b.maxZ) / 2;
        g.playerGroup.position.set(px, 0, pz); g.playerFacing.set(1, 0);
        dummy(b.maxX - 0.7, pz);
        p.atb = 2;
        const origUpd = g.updateEnemies; g.updateEnemies = () => {};
        let n = 0; const os = g.spawnSlashVfx; g.spawnSlashVfx = function (...a) { n++; return os.apply(this, a); };
        g.arteLegendario(); game.sim(2.2);
        g.spawnSlashVfx = os; g.updateEnemies = origUpd;
        const [rx, rz] = [g.playerGroup.position.x, g.playerGroup.position.z];
        const dentro = rx >= b.minX - 0.001 && rx <= b.maxX + 0.001 && rz >= b.minZ - 0.001 && rz <= b.maxZ + 0.001;
        return { px: +px.toFixed(2), rx: +rx.toFixed(2), rz: +rz.toFixed(2), igual: Math.abs(rx - px) < 0.25, dentro, n };
      };
      const sinRival = () => {
        const g = G(), p = P(); preparar('weapon.quartz_dagger', 1); p.atb = 2;
        const origUpd = g.updateEnemies; g.updateEnemies = () => {};
        const xs = []; const os = g.spawnSlashVfx; g.spawnSlashVfx = function (...a) { xs.push(+a[0].toFixed(2)); return os.apply(this, a); };
        g.arteLegendario(); game.sim(2.2);
        g.spawnSlashVfx = os; g.updateEnemies = origUpd;
        return { n: xs.length, xs, x: +g.playerGroup.position.x.toFixed(2) };
      };
      const salitre = () => {
        const g = G(), p = P();
        const out = {};
        // comun: aplica Marea Blanca, 1 % por segundo, sin acumularse y puede matar
        preparar('weapon.salt_saber', 1);
        const e = dummy(3, 6, { hp: 10000 }); p.atb = 4; p.hp = p.maxHp;
        const origRand = Math.random; Math.random = () => 0.5;
        const origUpd = g.updateEnemies; g.updateEnemies = () => {};
        g.arteLegendario(); game.sim(1.2);
        g.updateEnemies = origUpd;
        const st0 = e.statuses.map((s) => ({ t: s.type, r: +s.remaining.toFixed(2) }));
        const hp1 = e.hp;
        g.shieldCooldownTimer = 0; g.arteLegendario(); game.sim(1.2); // segunda marea: no acumula (anillo lleno a proposito)
        const cuantas = e.statuses.filter((s) => s.type === 'brine').length;
        const remMax = Math.max(...e.statuses.filter((s) => s.type === 'brine').map((s) => s.remaining), 0);
        const hp2 = e.hp;
        // ticks reales de Salitre
        for (let i = 0; i < 62; i++) g.updateEnemies(1 / 60);
        const hp3 = e.hp;
        Math.random = origRand;
        out.comun = { st0, cuantas, remMax: +remMax.toFixed(2), pct: +((hp2 - hp3) / e.maxHp * 100).toFixed(3) };
        // subjefe: 0,15 %
        preparar('weapon.salt_saber', 1);
        const s = dummy(3, 6, { hp: 10000, sub: true }); p.atb = 4;
        g.arteLegendario(); game.sim(1.2);
        const hs0 = s.hp;
        for (let i = 0; i < 62; i++) g.updateEnemies(1 / 60);
        out.sub = { pct: +((hs0 - s.hp) / s.maxHp * 100).toFixed(3), hp: s.hp };
        // comun con poca vida: puede matar
        preparar('weapon.salt_saber', 1);
        const m = dummy(3, 6, { hp: 100 }); p.atb = 4;
        g.arteLegendario(); game.sim(1.2);
        m.hp = 1;
        const od = g.killEnemy; let muerto = false; g.killEnemy = function (x) { if (x === m) muerto = true; return od.apply(this, arguments); };
        for (let i = 0; i < 62; i++) g.updateEnemies(1 / 60);
        g.killEnemy = od;
        out.mata = { dead: m.dead, muerto, hp: m.hp };
        return out;
      };
      const pasivaVado = () => {
        const g = G(), p = P(); preparar('weapon.vado_blade', 1);
        const cds = [], rit = [];
        for (let i = 0; i < 6; i++) {
          g.attackCooldown = 0; g.playerRecoilTimer = 0; g.dodgeTimer = 0; g.contraTimer = 0; g.rig.cancel?.();
          g.cadena = ''; g.golpea('d'); cds.push(+g.attackCooldown.toFixed(4)); rit.push(g.vadoRitmo);
          g.rig.cancel?.();
        }
        const origUpd = g.updateEnemies; g.updateEnemies = () => {};
        // 1,4 s sin golpear todavia conserva; a 1,6 s se pierde
        for (let i = 0; i < 84; i++) g.updateArma(1 / 60, 1 / 60);
        const a14 = g.vadoRitmo;
        for (let i = 0; i < 16; i++) g.updateArma(1 / 60, 1 / 60);
        const a16 = g.vadoRitmo;
        g.updateEnemies = origUpd;
        g.attackCooldown = 0; g.rig.cancel?.(); g.cadena = ''; g.golpea('d'); const cdReset = +g.attackCooldown.toFixed(4);
        preparar('weapon.cracked_sword', 1); g.rig.cancel?.(); g.cadena = ''; g.golpea('d'); const cdOtra = +g.attackCooldown.toFixed(4);
        preparar('weapon.vado_blade', 1); g.rig.cancel?.(); g.attackCooldown = 0; g.cadena = ''; g.golpea('d'); const cd1 = +g.attackCooldown.toFixed(4);
        return { cds, rit, a14, a16, cdReset, cdOtra, cd1 };
      };
      const subirNivel = () => {
        const g = G(), p = P(); preparar('weapon.cracked_sword', 54);
        p.xp = 0; p.equippedWeapon = 'weapon.cracked_sword'; game.equipa('weapon.cracked_sword');
        // experiencia justa para pasar de 54 a 55
        const sub = g.ganaExperiencia(999999999);
        const toast = g.hud.toastEl.textContent;
        return { level: p.level, sub, toast };
      };
      const uiEspecial = (arma, nivel) => {
        const g = G(), p = P(); preparar(arma, nivel);
        g.openMenu('equipment'); const h = g.hud; h.equipSubCat = 'weapons';
        if (h.refreshMenuEntries) h.refreshMenuEntries(); else if (h.renderMenuList) h.renderMenuList();
        const i = h.menuEntries.findIndex((e) => e.id === arma);
        if (i >= 0) { h.menuSelectedIdx = i; h.renderMenuSelection?.(); }
        const txt = h.menuInspector.textContent || '';
        const html = h.menuInspector.innerHTML || '';
        g.closeMenu?.(false); g.screen = 'playing';
        return { i, txt, html };
      };
      return { limpiar, dummy, preparar, medir, facetasMuro, sinRival, salitre, pasivaVado, subirNivel, uiEspecial };
    })();
  `);

  // Láminas cuadro a cuadro de Corriente, Marea y Derrumbe: recuento, volteo, dibujo y fin
  await ev(`(() => {
    window.HOJAS = {
      correr(arma, cfg = {}) {
        const g = game.interno, p = g.progress;
        ESP.preparar(arma, 1);
        p.atb = 4; p.hp = p.maxHp;
        const tipo = cfg.tipo;
        const cod = { corriente: 5, marea: 7, derrumbe: 8 }[tipo];
        const fx = cfg.fx ?? 1, fz = cfg.fz ?? 0;
        g.playerGroup.position.set(0, 0, 6); g.playerFacing.set(fx, fz); g.rig.side = 1; g.rig.face?.(fx, fz);
        ESP.dummy(cfg.ex ?? 4 * fx, cfg.ez ?? 6 + 4 * fz, { hp: 1e9 });
        const origUpd = g.updateEnemies; g.updateEnemies = () => {};
        const rr = Math.random; Math.random = () => 0.9;
        g.paused = false; g.hitstopTimer = 0; g.zoomGolpe = 0; g.shakeTimer = 0;
        g.arteLegendario();
        let maxAct = 0, maxVis = 0, maxDib = 0, maxDibTotal = 0, maxResplandor = false, maxLuz = false, maxShake = 0;
        let seVolteo = false, noVolteo = false;
        const n = Math.round((cfg.t ?? 3.5) * 60);
        for (let i = 0; i < n; i++) {
          g.hitstopTimer = 0; g.zoomGolpe = 0;
          g.stepSimulation(1 / 60);
          // sacudida real de la camara: desplazamiento extra sobre el foco (sx, sz)
          const sxCam = Math.abs(g.camera.position.x - g.camFocusX);
          const cerca3 = g.camera.position.y - 0.85 - g.camAlza;
          const szCam = Math.abs(g.camera.position.z - g.camFocusZ - cerca3);
          if (sxCam + szCam > maxShake) maxShake = sxCam + szCam;
          const e = g.magia.hojas.estado(tipo);
          if (e.activas > maxAct) maxAct = e.activas;
          if (e.visibles > maxVis) maxVis = e.visibles;
          if (e.dibujos > maxDib) maxDib = e.dibujos;
          if (e.resplandor) maxResplandor = true;
          if (e.luz) maxLuz = true;
          let avisos = 0;
          for (const q of g.magia.piezas) if (q.m.visible && q.m.material.uniforms.uTipo.value === cod) avisos++;
          if (e.dibujos + avisos > maxDibTotal) maxDibTotal = e.dibujos + avisos;
          if (e.enPantalla > 0) { if (e.volteoH[0]) seVolteo = true; else noVolteo = true; }
        }
        const fin = g.magia.hojas.estado(tipo);
        let viejasFin = 0;
        for (const q of g.magia.piezas) if (q.m.visible && q.m.material.uniforms.uTipo.value === cod) viejasFin++;
        let hojasVisiblesFin = 0;
        g.magia.hojas.group.traverse((o) => { if (o.isMesh && o.visible && (o.count === undefined || o.count > 0)) hojasVisiblesFin++; });
        g.updateEnemies = origUpd; Math.random = rr; g.paused = true;
        return { tipo, maxAct, maxVis, maxDib, maxDibTotal, maxResplandor, maxLuz, maxShake: +maxShake.toFixed(3), seVolteo, noVolteo, fin, viejasFin, hojasVisiblesFin };
      },
    };
    return true;
  })()`);

  // 10b. Láminas de efectos: texturas, recuento, volteo, dibujo y fin
  const texHojas = await J(`return game.interno.magia.hojas.infoTexturas()`);
  ok('láminas de especiales: tres texturas 1536x768 cargadas, sRGB, filtro lineal y mipmaps',
    ['corriente', 'marea', 'derrumbe'].every((k) => { const t = texHojas[k]; return t.listo && t.ancho === 1536 && t.alto === 768 && t.colorSpace === 'srgb' && t.magFilter === 1006 && t.minFilter === 1008 && t.mipmaps; }), texHojas);
  const hVado = await J(`return HOJAS.correr('weapon.vado_blade', { tipo: 'corriente' })`);
  const hMarea = await J(`return HOJAS.correr('weapon.salt_saber', { tipo: 'marea' })`);
  const hDerrumbe = await J(`return HOJAS.correr('weapon.ash_greatsword', { tipo: 'derrumbe' })`);
  ok('número de láminas por especial: Marea 1, Corriente 5, Derrumbe 5', hMarea.maxAct === 1 && hVado.maxAct === 5 && hDerrumbe.maxAct === 5, { marea: hMarea.maxAct, corriente: hVado.maxAct, derrumbe: hDerrumbe.maxAct });
  ok('máximo 12 llamadas de dibujo por especial (hojas + avisos)', [hVado, hMarea, hDerrumbe].every((x) => x.maxDibTotal <= 12), { corriente: hVado.maxDibTotal, marea: hMarea.maxDibTotal, derrumbe: hDerrumbe.maxDibTotal });
  ok('al acabar no queda ninguna lámina ni aviso visible', [hVado, hMarea, hDerrumbe].every((x) => x.fin.activas === 0 && x.fin.visibles === 0 && x.fin.dibujos === 0 && x.viejasFin === 0 && x.hojasVisiblesFin === 0), { corriente: hVado.fin, marea: hMarea.fin, derrumbe: hDerrumbe.fin });
  ok('hay resplandor y luz en el suelo con el efecto; la sacudida es leve', [hVado, hMarea, hDerrumbe].every((x) => x.maxResplandor && x.maxLuz) && [hVado, hMarea, hDerrumbe].every((x) => x.maxShake > 0 && x.maxShake <= 0.4), { vado: [hVado.maxResplandor, hVado.maxLuz, hVado.maxShake], marea: [hMarea.maxResplandor, hMarea.maxLuz, hMarea.maxShake], derrumbe: [hDerrumbe.maxResplandor, hDerrumbe.maxLuz, hDerrumbe.maxShake] });
  const hIzq = {};
  for (const [arma, tipo] of [['weapon.vado_blade', 'corriente'], ['weapon.salt_saber', 'marea'], ['weapon.ash_greatsword', 'derrumbe']]) hIzq[tipo] = await J(`return HOJAS.correr('${arma}', { tipo: '${tipo}', fx: -1, fz: 0, ex: -4, ez: 6, t: 1.6 })`);
  const hDer = {};
  for (const [arma, tipo] of [['weapon.vado_blade', 'corriente'], ['weapon.salt_saber', 'marea'], ['weapon.ash_greatsword', 'derrumbe']]) hDer[tipo] = await J(`return HOJAS.correr('${arma}', { tipo: '${tipo}', fx: 1, fz: 0, ex: 4, ez: 6, t: 1.6 })`);
  ok('se voltean en horizontal al golpear a la izquierda de la pantalla (y no a la derecha)',
    ['corriente', 'marea', 'derrumbe'].every((t) => hIzq[t].seVolteo && !hIzq[t].noVolteo && !hDer[t].seVolteo && hDer[t].noVolteo),
    { izq: Object.fromEntries(Object.entries(hIzq).map(([k, v]) => [k, [v.seVolteo, v.noVolteo]])), der: Object.fromEntries(Object.entries(hDer).map(([k, v]) => [k, [v.seVolteo, v.noVolteo]])) });
  await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const hRed = await J(`return HOJAS.correr('weapon.salt_saber', { tipo: 'marea', t: 1.6 })`);
  await c('Emulation.setEmulatedMedia', { features: [] });
  ok('con efectos reducidos sale la lámina pero sin resplandor, luz ni sacudida', hRed.maxAct === 1 && !hRed.maxResplandor && !hRed.maxLuz && hRed.maxDib <= 2 && hRed.maxShake === 0, hRed);


  // 1. Las nueve armas lanzan SU especial (coste y nombre)
  const NOMBRES = {
    'weapon.cracked_sword': ['Último Filo', 1, 0.8],
    'weapon.vado_blade': ['Corriente del Vado', 1, 1],
    'weapon.quartz_dagger': ['Mil Facetas', 1, 1.1],
    'weapon.salt_saber': ['Marea Blanca', 1, 0.8],
    'weapon.ash_greatsword': ['Derrumbe', 1, 0.9],
    'weapon.quartz_estoc': ['Aguja del Cuarzo', 1, 1],
    'weapon.sun_edge': ['Amanecer', 2, null],
    'weapon.frost_fang': ['Invierno de la Sima', 2, null],
    'weapon.night_verdict': ['Juicio Nocturno', 2, null],
  };
  const ARMAS = Object.keys(NOMBRES);
  const lanzado = [];
  for (const arma of ARMAS) {
    const r = await J(`const g=ESP.preparar('${arma}',1);g.progress.atb=0;g.arteLegendario();const t=g.hud.toastEl.textContent;
      const falta=!g.rig.busy||g.progress.atb===0;g.progress.atb=4;g.attackCooldown=0;g.arteCd=0;g.rig.cancel?.();
      const antes=g.progress.atb;g.arteLegendario();const desp=g.progress.atb;
      return {t,falta,coste:+(antes-desp).toFixed(2),nombre:${JSON.stringify(NOMBRES[arma][0])},busy:g.rig.busy||''}`);
    lanzado.push({ arma, ...r });
  }
  ok('las nueve armas lanzan su propio especial (nombre, coste y animación)', lanzado.every((x) => x.t.includes(x.nombre) && !/Filo de Cuarzo/.test(x.t) && x.falta && Math.abs(x.coste - NOMBRES[x.arma][1]) < 0.01 && x.busy === 'arte'), lanzado);

  // 2. Daño total de las seis tablas a ±10 % de D
  const TABLA = { 'weapon.cracked_sword': 0.8, 'weapon.vado_blade': 1, 'weapon.quartz_dagger': 1.1, 'weapon.salt_saber': 0.8, 'weapon.ash_greatsword': 0.9, 'weapon.quartz_estoc': 1 };
  const damos = [];
  for (const arma of Object.keys(TABLA)) {
    const cfg = arma === 'weapon.quartz_estoc' ? { enemigos: [[2.5, 6], [5, 6]] } : { enemigos: [[3, 6]] };
    const r = await J(`return ESP.medir('${arma}', ${JSON.stringify(cfg)})`);
    const esperado = r.D * TABLA[arma], nEnem = r.hpLoss.length;
    const baseOk = Math.abs(r.baseSum - esperado * nEnem) <= esperado * nEnem * 0.1;
    const hpOk = r.hpLoss.every((h) => Math.abs(h / r.potencia - esperado) <= esperado * 0.1);
    damos.push({ arma, D: r.D, esperado: +esperado.toFixed(1), baseSum: r.baseSum, hpLoss: r.hpLoss, baseOk, hpOk, error: r.error });
  }
  ok('daño total de cada especial queda a ±10 % de la tabla (D × multiplicador)', damos.every((x) => x.baseOk && x.hpOk && !x.error), damos);
  // Último Filo al 10 % de vida: x1,6
  const ult10 = await J(`return ESP.medir('weapon.cracked_sword',{hpFrac:0.1,enemigos:[[3,6]]})`);
  ok('Último Filo pega x1,6 con la vida al 10 %', Math.abs(ult10.baseSum - ult10.D * 1.6) <= ult10.D * 1.6 * 0.1, { base: ult10.baseSum, esperado: ult10.D * 1.6 });

  // 3. Efecto propio de cada una
  const efectos = {};
  for (const [arma, cfg] of [
    ['weapon.cracked_sword', { enemigos: [[3, 6]] }],
    ['weapon.vado_blade', { enemigos: [[3, 6]] }],
    ['weapon.quartz_dagger', { enemigos: [[3, 6]] }],
    ['weapon.salt_saber', { enemigos: [[3, 6]] }],
    ['weapon.ash_greatsword', { enemigos: [[3, 6]], tiempo: 1.0 }],
    ['weapon.quartz_estoc', { enemigos: [[2.5, 6], [5, 6]] }],
  ]) efectos[arma] = await J(`return ESP.medir('${arma}', ${JSON.stringify(cfg)})`);
  ok('Último Filo: un solo tajo enorme al frente', efectos['weapon.cracked_sword'].arcos.some((a) => a.kind === 5) && efectos['weapon.cracked_sword'].slashes.length === 1 && efectos['weapon.cracked_sword'].hpLoss[0] > 0, efectos['weapon.cracked_sword'].arcos);
  ok('Corriente del Vado: cinco tajos avanzando 5 m en total', efectos['weapon.vado_blade'].slashes.length === 5 && efectos['weapon.vado_blade'].arcos.every((a) => a.kind === 6) && Math.abs(efectos['weapon.vado_blade'].player.x - 5) < 0.35, { n: efectos['weapon.vado_blade'].slashes.length, x: efectos['weapon.vado_blade'].player.x });
  ok('Mil Facetas: aparece tras el rival y da ocho puñaladas', efectos['weapon.quartz_dagger'].player.x > 3.5 && efectos['weapon.quartz_dagger'].slashes.length === 8 && efectos['weapon.quartz_dagger'].cruces.length === 8, { x: efectos['weapon.quartz_dagger'].player.x, n: efectos['weapon.quartz_dagger'].slashes.length });
  ok('Marea Blanca: ola ancha de 8 m que deja Salitre 6 s', efectos['weapon.salt_saber'].proys.length === 1 && efectos['weapon.salt_saber'].proys[0].status === 'brine' && Math.abs(efectos['weapon.salt_saber'].proys[0].life * Math.abs(efectos['weapon.salt_saber'].proys[0].vx) - 8) < 0.2 && efectos['weapon.salt_saber'].status[0].some((s) => s.t === 'brine' && Math.abs(s.r - 6) < 0.3) && efectos['weapon.salt_saber'].arcos.some((a) => a.kind === 8), { proy: efectos['weapon.salt_saber'].proys[0], st: efectos['weapon.salt_saber'].status });
  ok('Derrumbe: grieta recta de 7 m y triple postura', efectos['weapon.ash_greatsword'].grietas.some((x) => Math.abs(x.len - 7) < 0.2) && efectos['weapon.ash_greatsword'].opts.some((o) => o.poiseMult === 3) && efectos['weapon.ash_greatsword'].hpLoss[0] > 0, { g: efectos['weapon.ash_greatsword'].grietas, opt: efectos['weapon.ash_greatsword'].opts });
  ok('Aguja del Cuarzo: atraviesa a todos en línea de 9 m', efectos['weapon.quartz_estoc'].proys.length === 1 && efectos['weapon.quartz_estoc'].lineas.some((l) => Math.abs(l.len - 9) < 0.2) && efectos['weapon.quartz_estoc'].hpLoss.every((h) => h > 0), { hp: efectos['weapon.quartz_estoc'].hpLoss, lineas: efectos['weapon.quartz_estoc'].lineas });
  // triple postura respecto al mismo golpe sin triple
  const postura = await J(`const g=ESP.preparar('weapon.ash_greatsword',1);const p=g.progress;p.atb=2.5;
    const e=ESP.dummy(3,6);const orig=g.updateEnemies;g.updateEnemies=()=>{};const rr=Math.random;Math.random=()=>0.5;
    g.arteLegendario();game.sim(2.0);
    const a=e.staggerGauge;
    const e2=ESP.dummy(4,6);
    g.damageEnemy(e2,a/3,'physical',undefined,false,{breaksParry:true,carga:0,noCombo:true,poiseMult:1});
    const b=e2.staggerGauge;g.updateEnemies=orig;Math.random=rr;return {a:+a.toFixed(2),b:+b.toFixed(2),ratio:+(a/b).toFixed(2)}`);
  ok('Derrumbe triplica el daño de postura', Math.abs(postura.ratio - 3) < 0.15, postura);

  // 4. Mil Facetas: junto a un muro y sin rival
  const muro = await J(`return ESP.facetasMuro()`);
  ok('Mil Facetas no saca a Sela del mapa junto a un muro', muro.igual && muro.dentro && muro.n === 8, muro);
  const libre = await J(`return ESP.sinRival()`);
  ok('Mil Facetas sin rival a 6 m: ocho puñaladas al frente', libre.n === 8 && libre.x === 0 && libre.xs.every((x) => x > 0), libre);

  // 5. Salitre en enemigos
  const sal = await J(`return ESP.salitre()`);
  ok('Salitre en común: 1 % de su vida máxima por segundo, sin acumularse', sal.comun.cuantas === 1 && sal.comun.remMax <= 6.05 && Math.abs(sal.comun.pct - 1) < 0.25, sal.comun);
  ok('Salitre en subjefes: 0,15 % por segundo', Math.abs(sal.sub.pct - 0.15) < 0.08 && sal.sub.hp < 10000, sal.sub);
  ok('Salitre puede matar a comunes', sal.mata.dead && sal.mata.muerto, sal.mata);

  // 6. Mejoras por nivel de Sela 54/55/65/75/82/88 en las nueve armas
  const med = {};
  for (const arma of ARMAS) {
    med[arma] = {};
    for (const lv of [54, 55, 65, 75, 82, 88]) {
      const cfg = arma === 'weapon.quartz_estoc' ? { nivel: lv, atb: 2.5, enemigos: [[2.5, 6], [5, 6]] } : { nivel: lv, atb: 2.5, enemigos: [[3, 6]] };
      med[arma][lv] = await J(`return ESP.medir('${arma}', ${JSON.stringify(cfg)})`);
    }
  }
  const fallosMejora = [];
  for (const arma of ARMAS) {
    const m = med[arma];
    const dmg = (lv) => m[lv].baseSum / m[lv].D;
    const r55 = dmg(55) / dmg(54), r75 = dmg(75) / dmg(54), r88 = dmg(88) / dmg(54);
    if (Math.abs(r55 - 1.1) > 0.035) fallosMejora.push(`${arma} 55=${r55.toFixed(3)}`);
    if (Math.abs(dmg(65) / dmg(55) - 1) > 0.02) fallosMejora.push(`${arma} 65 daño=${(dmg(65) / dmg(55)).toFixed(3)}`);
    if (Math.abs(r75 - 1.2) > 0.04) fallosMejora.push(`${arma} 75=${r75.toFixed(3)}`);
    if (Math.abs(r88 - 1.3) > 0.045) fallosMejora.push(`${arma} 88=${r88.toFixed(3)}`);
    // tamaño 65 / 54 = 1,15 (según el arma: radio, largo, ancho)
    const tam = (lv) => {
      const x = m[lv];
      const s = x.slashes.length ? x.slashes[x.slashes.length - 1].r : 0;
      const pr = x.proys.length ? Math.max(...x.proys.map((p) => p.r)) : 0;
      const gr = x.grietas.length ? x.grietas[0].len : 0;
      const li = x.lineas.length ? x.lineas[0].len : 0;
      const ar = x.arcos.length ? x.arcos[x.arcos.length - 1].r : 0;
      return s || pr || gr || li || ar;
    };
    const t65 = tam(65) / tam(54);
    if (Math.abs(t65 - 1.15) > 0.035) fallosMejora.push(`${arma} tamaño65=${t65.toFixed(3)}`);
    // 82 devuelve 0,5 de ATB si acierta: mismo numero de aciertos que 75, +0,5
    if (Math.abs((m[82].atb - m[75].atb) - 0.5) > 0.08) fallosMejora.push(`${arma} atb82-75=${(m[82].atb - m[75].atb).toFixed(2)}`);
    // 88 el golpe final sale más grande
    const big = (lv) => {
      const x = m[lv];
      if (x.slashes.length) return Math.max(...x.slashes.map((s) => s.r));
      if (x.proys.length) return Math.max(...x.proys.map((p) => p.r));
      if (x.grietas.length) return x.grietas[0].len;
      if (x.lineas.length) return x.lineas[0].len;
      if (x.arcos.length) return Math.max(...x.arcos.map((a) => a.r));
      return 0;
    };
    const crece = big(88) / big(82);
    if (crece < 1.2) fallosMejora.push(`${arma} final88=${crece.toFixed(3)}`);
  }
  ok('mejoras 54/55/65/75/82/88 en las nueve armas (daño, alcance/anchura, ATB y final grande)', fallosMejora.length === 0, fallosMejora);

  // aviso al subir de nivel y texto en el inspector
  const aviso = await J(`return ESP.subirNivel()`);
  ok('al cruzar el nivel 55 avisa de la mejora del especial como con los hechizos', aviso.level >= 55 && /Último Filo/.test(aviso.toast) && /10 %/.test(aviso.toast), aviso);
  const insp = await J(`return ESP.uiEspecial('weapon.cracked_sword',54)`);
  const insp55 = await J(`return ESP.uiEspecial('weapon.cracked_sword',55)`);
  ok('el especial y sus mejoras se muestran donde se explica (Equipo y Filos)', insp.txt.includes('Último Filo') && insp.txt.includes('Nv. 55') && insp.txt.includes('+10 % de daño del especial') && insp.txt.includes('Nv. 88') && !/activa/.test((insp.html.match(/Nv\. 55[^<]*/) || [''])[0]) && /activa/.test((insp55.html.match(/Nv\. 55[^<]*/) || [''])[0]), { antes: insp.txt.slice(0, 180), desp: (insp55.html.match(/Nv\. 55[^<]*/) || [''])[0] });

  // 7. Pasiva Hoja de Vado
  const vado = await J(`return ESP.pasivaVado()`);
  const ratios = vado.cds.slice(0, 5).map((x) => x / vado.cds[0]);
  ok('Hoja de Vado: cada golpe seguido acelera el siguiente 4 %, hasta 16 %', ratios.every((r, i) => Math.abs(r - 1 / (1 + 0.04 * i)) < 0.005) && vado.rit.join() === '1,2,3,4,4,4', { ratios, rit: vado.rit });
  ok('Hoja de Vado: se pierde a los 1,5 s sin golpear', vado.a14 === 4 && vado.a16 === 0 && Math.abs(vado.cdReset - vado.cd1) < 0.002 && vado.cdOtra > 0, vado);

  // 8. Golpe distinto en d y f: formas propias y sin chispas naranjas en Mandoble
  const golpes = await J(`const g=0; const out={};
    const G=game.interno;
    for(const [id,arma] of [['mellada','weapon.cracked_sword'],['vado','weapon.vado_blade'],['daga','weapon.quartz_dagger'],['salino','weapon.salt_saber'],['ceniza','weapon.ash_greatsword'],['estoque','weapon.quartz_estoc']]){
      ESP.preparar(arma,1); G.attackCooldown=0; G.rig.cancel?.();
      const vistos=[];
      const oc=G.impactVfx.configArma; G.impactVfx.configArma=function(k,c1,c2){ if(k) vistos.push(k); return oc.apply(this,arguments); };
      G.golpeVfx('tajoBaja', {nombre:'d',accion:'atk1',carga:14,impactos:[]});
      G.golpeVfx('mazazo', {nombre:'f',accion:'heavy',carga:26,impactos:[]});
      G.impactVfx.configArma=oc;
      out[id]={f1:vistos[0]||0,f2:vistos[1]||0,todos:vistos};
    }
    return out`);
  const formas = Object.values(golpes).map((x) => x.f1);
  ok('cada arma tiene su propia forma de estela en d y f', new Set(formas).size === 6 && formas.every((x) => x >= 5 && x <= 10) && Object.values(golpes).every((x) => x.f2 === x.f1), golpes);
  const ashProf = await J(`const g=game.interno; const o=ESP.preparar('weapon.ash_greatsword',1); const e=ESP.dummy(3,6); const p=g.progress; const orig=g.updateEnemies; g.updateEnemies=()=>{}; const rr=Math.random; Math.random=()=>0.5;
    const colores=[]; const burstOrig=g.vfxParticles.burst; g.vfxParticles.burst=function(x,y,z,c,n,o){colores.push(c);return burstOrig.apply(this,arguments)};
    g.progress.atb=4; g.arteLegendario(); game.sim(1.0);
    g.vfxParticles.burst=burstOrig;g.updateEnemies=orig;Math.random=rr;
    const naranja=colores.filter(c=>((c>>16)&255)>180 && ((c>>8)&255)<140 && (c&255)<90);
    return {colores:[...new Set(colores)], naranja, gris:colores.filter(c=>c===0x8a8580||c===0xe8e2dc).length}`);
  ok('Mandoble de Ceniza: sin chispas naranjas, gris ceniza', ashProf.naranja.length === 0 && ashProf.gris > 0, ashProf);

  // 9. Capturas del especial de las seis: una tira de 6 fotogramas por arma
  await ev(`(()=>{
    const g = game.interno;
    g.npcMeshes.forEach((n) => { n.visible = false; });
    for (const id of ['ui-root','toast-banner','interact-prompt','perfect-dodge-banner']) {
      const el = document.getElementById(id); if (el) { el.dataset.verAntes = el.style.display || ''; el.style.display = 'none'; }
    }
    window.CAP = {
      foco: { x: 0, z: 6 },
      arranca(arma, cfg = {}) {
        const g = ESP.preparar(arma, 1), p = g.progress;
        for (const q of g.magia.piezas) { q.vida = 0; q.espera = 0; q.m.visible = false; q.mov = undefined; }
        for (let i = 0; i < g.magia.motas.length; i++) { g.magia.motas[i].vida = 0; g.magia.dato[i * 4 + 1] = 1; }
        g.magia.motasSucias = true; g.impactVfx.update(5); g.vfxParticles.update(5);
        g.weather = 'despejado'; if (g.rainLines) { g.rainLines.visible = false; g.rainLines.material.opacity = 0; }
        p.atb = 4; p.hp = p.maxHp; p.xp = 0;
        if (!p.unlockedWeapons.includes(arma)) p.unlockedWeapons.push(arma);
        game.equipa(arma);
        const dx = cfg.dx ?? 1, dz = cfg.dz ?? 0, px = cfg.px ?? 0, pz = cfg.pz ?? 6, cx = cfg.cx ?? 0, cz = cfg.cz ?? 6;
        CAP.foco = { x: cx, z: cz };
        g.playerGroup.position.set(px, 0, pz); g.playerFacing.set(dx, dz); g.rig.side = 1; g.rig.face?.(dx, dz);
        g.velSela.set(0, 0); g.playerKbVx = 0; g.playerKbVz = 0;
        ESP.dummy(cfg.ex ?? px + 4 * dx, cfg.ez ?? pz + 4 * dz, { hp: 1e9 });
        g.updateEnemies = () => {};
        g.cameraDistancePercent = 140; g.smoothCamDist = 11.8 * 1.4; g.camFocusX = cx; g.camFocusZ = cz; g.camAlza = 0;
        g.zoomGolpe = 0; g.shakeTimer = 0; g.hitstopTimer = 0;
        g.camera.position.set(cx, 0.85 + 11.8 * 1.4, cz + 11.8 * 1.4); g.camera.lookAt(cx, 0.85, cz);
        g.paused = false;
        for (let i = 0; i < 10; i++) { g.zoomGolpe = 0; g.shakeTimer = 0; g.stepSimulation(1 / 60); }
        g.playerGroup.position.set(px, 0, pz); g.playerFacing.set(dx, dz); g.rig.face?.(dx, dz);
        g.camera.position.set(cx, 0.85 + 11.8 * 1.4, cz + 11.8 * 1.4); g.camera.lookAt(cx, 0.85, cz);
        g.paused = true; g.hitstopTimer = 0; g.zoomGolpe = 0; g.shakeTimer = 0;
        g.arteLegendario();
        return true;
      },
      paso(n) {
        const g = game.interno, cx = CAP.foco.x, cz = CAP.foco.z;
        for (let i = 0; i < n; i++) {
          g.paused = false; g.hitstopTimer = 0; g.zoomGolpe = 0; g.shakeTimer = 0;
          g.stepSimulation(1 / 60);
          g.paused = true;
        }
        g.hitstopTimer = 0; g.zoomGolpe = 0; g.shakeTimer = 0;
        g.weather = 'despejado'; if (g.rainLines) { g.rainLines.visible = false; g.rainLines.material.opacity = 0; }
        g.camera.position.set(cx, 0.85 + 11.8 * 1.4, cz + 11.8 * 1.4); g.camera.lookAt(cx, 0.85, cz);
        g.postfx.composer.render();
        return true;
      },
    };
    return true;
  })()`);
  const fotos = [
    ['weapon.cracked_sword', 'espada_mellada', [8, 19, 31, 42, 63, 93]],
    ['weapon.vado_blade', 'hoja_de_vado', [8, 27, 33, 41, 51, 64]],
    ['weapon.quartz_dagger', 'daga_de_cuarzo', [8, 19, 37, 57, 65, 76]],
    ['weapon.salt_saber', 'sable_salino', [8, 28, 38, 46, 58, 66]],
    ['weapon.ash_greatsword', 'mandoble_de_ceniza', [8, 26, 35, 45, 55, 68]],
    ['weapon.quartz_estoc', 'estoque_de_cuarzo', [8, 19, 31, 39, 70, 99]],
  ];
  const rect = await ev(`(()=>{const r=document.getElementById('game-canvas').getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};})()`);
  const clip = { x: Math.round(rect.x + rect.w / 2 - 90), y: Math.round(rect.y + rect.h / 2 - 250), width: 640, height: 400, scale: 1 };
  const foto = async (n) => { const s = await c('Page.captureScreenshot', { format: 'png', clip }); fs.writeFileSync(`${D}/${n}.png`, Buffer.from(s.result.data, 'base64')); };
  const clipCentrado = { x: Math.round(rect.x + rect.w / 2 - 320), y: Math.round(rect.y + rect.h / 2 - 250), width: 640, height: 400, scale: 1 };
  const tira = async (arma, cfg, tomas, nombre, recorte = clip, suelta = false) => {
    await ev(`CAP.arranca('${arma}', ${JSON.stringify(cfg)})`);
    const trozos = [];
    let previo = 0;
    for (let i = 0; i < tomas.length; i++) {
      await ev(`CAP.paso(${tomas[i] - previo})`);
      previo = tomas[i];
      await w(70);
      const s = await c('Page.captureScreenshot', { format: 'png', clip: recorte });
      const buf = Buffer.from(s.result.data, 'base64');
      trozos.push(buf);
      if (suelta && i === 2) fs.writeFileSync(`${D}/${nombre}.png`, buf);
    }
    const urls = trozos.map((b) => 'data:image/png;base64,' + b.toString('base64'));
    const dataUrl = await ev(`new Promise(async (res) => {
      const cv = document.createElement('canvas'); cv.width = ${trozos.length * 640}; cv.height = 400;
      const ctx = cv.getContext('2d'); const srcs = ${JSON.stringify(urls)};
      for (let i = 0; i < srcs.length; i++) { const img = new Image(); img.src = srcs[i]; await img.decode(); ctx.drawImage(img, i * 640, 0); }
      res(cv.toDataURL('image/png'));
    })`);
    const salida = `${D}/tira_${nombre}.png`;
    fs.writeFileSync(salida, Buffer.from(dataUrl.split(',')[1], 'base64'));
    return salida;
  };
  const tiras = [];
  for (const [arma, nombre, tomas] of fotos) tiras.push(await tira(arma, {}, tomas, nombre, clip, true));
  const fotosBien = fotos.filter(([, n]) => fs.existsSync(`${D}/${n}.png`) && fs.statSync(`${D}/${n}.png`).size > 10000);
  ok('capturas de los seis especiales en .pruebas/especiales/', fotosBien.length === 6, fotosBien.map(([, n]) => n));
  ok('tiras de seis fotogramas (aviso, golpe y resto) por arma', tiras.length === 6 && tiras.every((f) => fs.existsSync(f) && fs.statSync(f).size > 10000), tiras.map((f) => path.basename(f)));
  // Marea hacia la izquierda de la pantalla y hacia arriba: misma lámina, colocada a lo largo del camino
  const tirasMarea = [];
  tirasMarea.push(await tira('weapon.salt_saber', { px: 4, pz: 6, dx: -1, dz: 0, ex: 0, ez: 6, cx: 0, cz: 6 }, [8, 28, 38, 46, 58, 66], 'marea_izquierda', clipCentrado));
  tirasMarea.push(await tira('weapon.salt_saber', { px: 2.83, pz: 8.83, dx: -Math.SQRT1_2, dz: -Math.SQRT1_2, ex: 0, ez: 6, cx: 0, cz: 6 }, [8, 28, 38, 46, 58, 66], 'marea_arriba', clipCentrado));
  ok('tiras de Marea hacia la izquierda y hacia arriba', tirasMarea.every((f) => fs.existsSync(f) && fs.statSync(f).size > 10000), tirasMarea.map((f) => path.basename(f)));

  // 10. Alfa 0 en el 8 % exterior de la malla de los seis especiales (4..9), en las tres fases
  const borde = await ev(`(() => {
    const mat = game.interno.magia.piezas.map((q) => q.m.material).find((m) => m && m.fragmentShader && m.uniforms && m.uniforms.uN);
    if (!mat) return { error: 'sin material' };
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) return { error: 'sin webgl' };
    gl.getExtension('OES_standard_derivatives');
    const vs = 'attribute vec2 p; varying vec2 vUv; void main(){vUv=p*0.5+0.5;gl_Position=vec4(p,0.0,1.0);}';
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return [x, gl.getShaderParameter(x, gl.COMPILE_STATUS), gl.getShaderInfoLog(x)]; };
    const [fv, okf, logf] = sh(gl.FRAGMENT_SHADER, 'precision highp float;\\n#extension GL_OES_standard_derivatives : enable\\n' + mat.fragmentShader);
    const [vv, okv, logv] = sh(gl.VERTEX_SHADER, vs);
    if (!okf || !okv) return { error: String(logf || logv).slice(0, 200) };
    const pr = gl.createProgram(); gl.attachShader(pr, fv); gl.attachShader(pr, vv); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return { error: 'link' };
    gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const lp = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(pr, n);
    const N = new Uint8Array(64 * 64 * 4); for (let i = 0; i < N.length; i++) N[i] = (i * 73 + 41) % 256;
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, N);
    gl.uniform1i(U('uN'), 0); gl.disable(gl.BLEND);
    const S = 64, pts = [];
    for (let iy = 0; iy < S; iy += 2) for (let ix = 0; ix < S; ix += 2) {
      const u = (ix + 0.5) / S, v = (iy + 0.5) / S;
      if (u <= 0.08 || u >= 0.92 || v <= 0.08 || v >= 0.92) pts.push([ix, iy]);
    }
    const ups = { 4: [0, 0, 0, 0], 5: [6.4, 3.4, 0, 0], 6: [0, 0, 0, 0], 7: [8, 5.2, 0, 0], 8: [7, 2.2, 1, 0], 9: [9, 1, 6, 0] };
    const out = {};
    for (let tipo = 4; tipo <= 9; tipo++) {
      let max = 0, fallosBorde = 0;
      for (const fase of [0, 1, 2]) for (const ut of [0.08, 0.25, 0.5, 0.75, 0.95]) {
        gl.viewport(0, 0, S, S); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(U('uT'), ut); gl.uniform1f(U('uTipo'), tipo); gl.uniform1f(U('uFase'), fase); gl.uniform1f(U('uSem'), 7.3);
        gl.uniform3f(U('uA'), 0.8, 0.7, 0.5); gl.uniform3f(U('uB'), 1, 1, 1); gl.uniform3f(U('uC'), 0.9, 0.8, 0.6);
        gl.uniform4f(U('uP'), ...ups[tipo]);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        const px = new Uint8Array(S * S * 4); gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, px);
        for (const [ix, iy] of pts) { const a = px[(iy * S + ix) * 4 + 3]; if (a > 0) { fallosBorde++; if (a > max) max = a; } }
      }
      out[tipo] = { max, fallosBorde };
    }
    return { out };
  })()`);
  const bordeOk = borde && borde.out && [4, 5, 6, 7, 8, 9].every((t) => borde.out[t] && borde.out[t].max === 0);
  ok('alfa 0 en el 8 % exterior de las mallas de los seis especiales (avisos, golpes y restos)', bordeOk, borde.error ?? (borde.out ? Object.fromEntries(Object.entries(borde.out).map(([k, v]) => [k, v.max])) : borde));

  // 10c. Láminas: volteo vertical solo en los tajos, tajos aéreos, UV de un solo cuadro, resplandor y luz sutiles, partículas
  await ev(`(() => {
    window.HT = {
      paso(n) { const g = game.interno; for (let i = 0; i < n; i++) { g.paused = false; g.hitstopTimer = 0; g.zoomGolpe = 0; g.shakeTimer = 0; g.stepSimulation(1 / 60); } g.paused = true; },
      corre(arma, tipo) {
        const g = game.interno;
        const lucesAntes = g.scene.children.filter((o) => o.isPointLight).length;
        CAP.arranca(arma, {});
        const out = { tipo, maxAct: 0, maxLuz: 0, maxLuzAlpha: 0, maxGlow: 0, luzOk: 0, luzTotal: 0, malCuadro: 0, malEscala: 0, minY: 99, flips: [0, 0], frames: 0 };
        let vistos = 0;
        for (let f = 0; f < 140; f++) {
          this.paso(1);
          out.frames++;
          const h = g.magia.hojas;
          const ins = h.inspeccion(tipo);
          if (ins.length) vistos = 1; else if (vistos && f > 20) break;
          if (ins.length > out.maxAct) out.maxAct = ins.length;
          const mg = h.sistemas[tipo].matGlow.uniforms.uIntensidad.value;
          if (mg > out.maxGlow) out.maxGlow = mg;
          for (const q of ins) {
            if (q.scaleY <= 0) out.malEscala++;
            if (q.flipV) out.flips[0]++; else out.flips[1]++;
            if (Math.floor(q.cuadro) !== q.cuadro) out.malCuadro++;
            if (q.minY < out.minY) out.minY = q.minY;
            const cell = (1 - Math.floor(q.cuadro / 4)) * 4 + (Math.floor(q.cuadro + 0.5) % 4);
            for (const uv of q.uvs) {
              const cc = Math.floor(uv[1] * 2) * 4 + Math.floor(uv[0] * 4);
              if (cc !== cell) out.malCuadro++;
            }
          }
          if (h.luzMesh.visible) {
            if (h.luzMesh.count > out.maxLuz) out.maxLuz = h.luzMesh.count;
            const cols = h.luzColor.array;
            for (let k = 0; k < h.luzMesh.count; k++) { const a = cols[k * 4 + 3]; if (a > out.maxLuzAlpha) out.maxLuzAlpha = a; }
            if (ins.length) {
              const m = h.luzMesh.instanceMatrix.array;
              let match = 0;
              for (let k = 0; k < h.luzMesh.count; k++) {
                for (const q of ins) if (Math.abs(m[k * 16 + 12] - q.x) < 0.06 && Math.abs(m[k * 16 + 14] - q.z) < 0.06) { match++; break; }
              }
              out.luzOk += match; out.luzTotal += ins.length;
            }
          }
        }
        out.lucesDespues = g.scene.children.filter((o) => o.isPointLight).length;
        out.lucesAntes = lucesAntes;
        return out;
      },
      particulas(arma, tipo) {
        const g = game.interno;
        ESP.preparar(arma, 1);
        const p = g.progress; p.atb = 4; p.hp = p.maxHp;
        g.playerGroup.position.set(0, 0, 6); g.playerFacing.set(1, 0); g.rig.side = 1; g.rig.face?.(1, 0);
        ESP.dummy(4, 6, { hp: 1e9 });
        const origUpd = g.updateEnemies; g.updateEnemies = () => {};
        g.paused = false; g.hitstopTimer = 0; g.zoomGolpe = 0; g.shakeTimer = 0;
        const v = g.vfxParticles;
        for (const q of v.particles) q.active = false;
        v.update(0.02);
        const orig = v.burst;
        let total = 0; const xs = [], ys = [], zs = []; const cods = new Set();
        v.burst = function () {
          const opts = arguments[5];
          if (!opts || opts.factorReducido !== 1) return orig.apply(v, arguments);
          const antes = v.particles.map((q) => q.active);
          orig.apply(v, arguments);
          for (let i = 0; i < v.maxParticles; i++) if (v.particles[i].active && !antes[i]) {
            total++; xs.push(v.particles[i].x); ys.push(v.particles[i].y); zs.push(v.particles[i].z); cods.add(v.formas[i]);
          }
        };
        g.arteLegendario();
        for (let i = 0; i < Math.round(3.5 * 60); i++) { g.hitstopTimer = 0; g.zoomGolpe = 0; g.stepSimulation(1 / 60); }
        v.burst = orig; g.updateEnemies = origUpd; g.paused = true;
        const rango = (a) => a.length ? [+Math.min(...a).toFixed(2), +Math.max(...a).toFixed(2)] : [0, 0];
        return { tipo, total, x: rango(xs), y: rango(ys), z: rango(zs), cods: [...cods].sort((a, b) => a - b) };
      },
    };
    return true;
  })()`);
  const hVadoT = await J(`return HT.corre('weapon.vado_blade', 'corriente')`);
  const hMareaT = await J(`return HT.corre('weapon.salt_saber', 'marea')`);
  const hDerrumbeT = await J(`return HT.corre('weapon.ash_greatsword', 'derrumbe')`);
  ok('derrumbe: las 5 columnas salen con escala Y positiva y sin volteo vertical (base en el suelo, punta arriba)',
    hDerrumbeT.maxAct === 5 && hDerrumbeT.malEscala === 0 && hDerrumbeT.flips[0] === 0 && hDerrumbeT.minY > -0.25, hDerrumbeT);
  ok('corriente: los tajos van a 1,3 m o más de altura y su borde inferior queda por encima del suelo en los dos volteos',
    hVadoT.maxAct === 5 && hVadoT.minY > 0.01 && hVadoT.flips[0] > 0 && hVadoT.flips[1] > 0, { maxAct: hVadoT.maxAct, minY: hVadoT.minY, flips: hVadoT.flips });
  ok('marea: la lámina se apoya en el suelo (borde inferior por encima)',
    hMareaT.maxAct === 1 && hMareaT.minY >= 0 && hMareaT.malEscala === 0, hMareaT);
  ok('las UV de las 4 esquinas de cada lámina caen en un solo cuadro entero (sin rayas)',
    [hVadoT, hMareaT, hDerrumbeT].every((x) => x.malCuadro === 0), { vado: hVadoT.malCuadro, marea: hMareaT.malCuadro, derrumbe: hDerrumbeT.malCuadro });
  const shaderOk = await ev(`(() => {
    const g = game.interno, h = g.magia.hojas;
    return ['corriente', 'marea', 'derrumbe'].every((t) => {
      const m = h.sistemas[t].matNormal;
      return m.vertexShader.includes('floor(aHoja.x + 0.5)') && !m.fragmentShader.includes('floor(') && !m.fragmentShader.includes('mod(');
    });
  })()`);
  ok('el cuadro se redondea en el vértice y la UV de atlas se pasa al fragmento (el fragmento no hace floor/mod)', shaderOk);
  ok('resplandor máximo 0,25; luz del suelo máxima 0,35 y sigue a la ola, a cada tajo y a cada columna',
    [hVadoT, hMareaT, hDerrumbeT].every((x) => x.maxGlow <= 0.25 + 1e-6 && x.maxLuzAlpha <= 0.35 + 1e-6 && x.maxLuzAlpha > 0.2 && x.luzOk > 0 && x.luzOk >= x.luzTotal * 0.85),
    { vado: [hVadoT.maxGlow, hVadoT.maxLuzAlpha, hVadoT.luzOk, hVadoT.luzTotal, hVadoT.maxLuz], marea: [hMareaT.maxGlow, hMareaT.maxLuzAlpha, hMareaT.luzOk, hMareaT.luzTotal, hMareaT.maxLuz], derrumbe: [hDerrumbeT.maxGlow, hDerrumbeT.maxLuzAlpha, hDerrumbeT.luzOk, hDerrumbeT.luzTotal, hDerrumbeT.maxLuz] });
  ok('no se crean luces nuevas: la luz puntual de los especiales es la reutilizable del sistema',
    [hVadoT, hMareaT, hDerrumbeT].every((x) => x.lucesAntes === x.lucesDespues),
    { vado: [hVadoT.lucesAntes, hVadoT.lucesDespues], marea: [hMareaT.lucesAntes, hMareaT.lucesDespues], derrumbe: [hDerrumbeT.lucesAntes, hDerrumbeT.lucesDespues] });

  // Partículas 3D de los especiales: pocas (<=60), con volumen delante y detrás, forma lisa y 1/3 con efectos reducidos
  const partFull = {};
  for (const [arma, tipo] of [['weapon.vado_blade', 'corriente'], ['weapon.salt_saber', 'marea'], ['weapon.ash_greatsword', 'derrumbe']]) partFull[tipo] = await J(`return HT.particulas('${arma}', '${tipo}')`);
  ok('partículas de los tres especiales: máximo 60, en volumen (delante y detrás del dibujo), formas lisas del sistema',
    Object.values(partFull).every((r) => r.total > 0 && r.total <= 60 && r.cods.length > 0 && r.cods.every((c) => c >= 101 && c <= 105) && r.z[1] - r.z[0] > 0.4 && r.z[0] < 6 - 0.15 && r.z[1] > 6 + 0.15 && r.y[1] - r.y[0] > 0.3),
    partFull);
  await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const partRed = {};
  for (const [arma, tipo] of [['weapon.vado_blade', 'corriente'], ['weapon.salt_saber', 'marea'], ['weapon.ash_greatsword', 'derrumbe']]) partRed[tipo] = await J(`return HT.particulas('${arma}', '${tipo}')`);
  await c('Emulation.setEmulatedMedia', { features: [] });
  ok('con efectos reducidos sale un tercio de las partículas',
    ['corriente', 'marea', 'derrumbe'].every((t) => Math.abs(partRed[t].total - Math.round(partFull[t].total / 3)) <= 1),
    { full: Object.fromEntries(Object.entries(partFull).map(([k, v]) => [k, v.total])), red: Object.fromEntries(Object.entries(partRed).map(([k, v]) => [k, v.total])) });

  // 10d. Captura del cuadro 4 de Marea contra el PNG compuesto sobre el mismo fondo, y suelo visible a través
  const capPrep = await ev(`(() => {
    const g = game.interno;
    ESP.limpiar();
    g.screen = 'playing'; g.paused = true; g.weather = 'despejado';
    if (g.rainLines) g.rainLines.visible = false;
    g.npcMeshes.forEach((n) => { n.visible = false; });
    for (const id of ['ui-root','toast-banner','interact-prompt','perfect-dodge-banner']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
    const h = g.magia.hojas;
    h.reset(); h.vfx = undefined;
    h.lanzarMarea(0, 6, 1, 0, 8, 5.2, 0.79, 0xdfe6ea, 0xffffff, 0xf2c9d2);
    h.update(0.3);
    h.sal.activa = false; h.sal.mesh.visible = false;
    const arr = h.sistemas.marea.normal.instanceMatrix.array;
    const e = arr.subarray(0, 16);
    const centro = [e[12] + e[4] * 0.5, e[13] + e[5] * 0.5, e[14] + e[6] * 0.5];
    const nrm = [e[8], e[9], e[10]];
    const cam = g.camera;
    cam.position.set(centro[0] + nrm[0] * 17.5, centro[1] + nrm[1] * 17.5, centro[2] + nrm[2] * 17.5);
    cam.up.set(e[4], e[5], e[6]);
    cam.lookAt(centro[0], centro[1], centro[2]);
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const r = document.getElementById('game-canvas').getBoundingClientRect();
    const proj = (wx, wy, wz) => { const v = cam.position.clone().set(wx, wy, wz); v.project(cam); return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (1 - (v.y * 0.5 + 0.5)) * r.height }; };
    const cs = [[-0.5,0],[0.5,0],[-0.5,1],[0.5,1]].map(([lx,ly]) => proj(e[0]*lx + e[4]*ly + e[12], e[1]*lx + e[5]*ly + e[13], e[2]*lx + e[6]*ly + e[14]));
    const bbox = { x0: Math.min(...cs.map(c => c.x)), y0: Math.min(...cs.map(c => c.y)), x1: Math.max(...cs.map(c => c.x)), y1: Math.max(...cs.map(c => c.y)) };
    g.postfx.composer.render();
    return { rect: { x: r.left, y: r.top, w: r.width, h: r.height }, bbox };
  })()`);
  const clipP = { x: Math.round(capPrep.rect.x + capPrep.rect.w / 2 - 320), y: Math.round(capPrep.rect.y + capPrep.rect.h / 2 - 200), width: 640, height: 400, scale: 1 };
  await w(80);
  const capFx = await c('Page.captureScreenshot', { format: 'png', clip: clipP });
  const fxUrl = 'data:image/png;base64,' + Buffer.from(capFx.result.data, 'base64').toString('base64');
  await ev(`game.interno.magia.hojas.reset(); game.interno.postfx.composer.render();`);
  await w(80);
  const capBg = await c('Page.captureScreenshot', { format: 'png', clip: clipP });
  const bgUrl = 'data:image/png;base64,' + Buffer.from(capBg.result.data, 'base64').toString('base64');
  const comp = await ev(`(async () => {
    const load = async (u) => { const im = new Image(); im.src = u; await im.decode(); return im; };
    const [imgFx, imgBg, atlas] = await Promise.all([load(${JSON.stringify(fxUrl)}), load(${JSON.stringify(bgUrl)}), load('assets/efectos/marea.png')]);
    const r = ${JSON.stringify(capPrep.bbox)}, clip = ${JSON.stringify(clipP)};
    const rx = r.x0 - clip.x, ry = r.y0 - clip.y, rw = r.x1 - r.x0, rh = r.y1 - r.y0;
    const pix = (im) => { const cv = document.createElement('canvas'); cv.width = 640; cv.height = 400; const x = cv.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, 640, 400).data; };
    const bgD = pix(imgBg), fxD = pix(imgFx);
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 400; const x = cv.getContext('2d');
    x.drawImage(imgBg, 0, 0); x.drawImage(atlas, 3 * 384, 0, 384, 384, rx, ry, rw, rh);
    const expD = x.getImageData(0, 0, 640, 400).data;
    const cta = document.createElement('canvas'); cta.width = 640; cta.height = 400; const xa = cta.getContext('2d'); xa.drawImage(atlas, 3 * 384, 0, 384, 384, rx, ry, rw, rh);
    const atD = xa.getImageData(0, 0, 640, 400).data;
    const x0 = Math.max(0, Math.floor(rx)), y0 = Math.max(0, Math.floor(ry)), x1 = Math.min(640, Math.ceil(rx + rw)), y1 = Math.min(400, Math.ceil(ry + rh));
    let diff = 0, n = 0, aSum = 0, aN = 0;
    for (let y = y0; y < y1; y++) for (let xx = x0; xx < x1; xx++) {
      const i = (y * 640 + xx) * 4;
      diff += (Math.abs(fxD[i] - expD[i]) + Math.abs(fxD[i+1] - expD[i+1]) + Math.abs(fxD[i+2] - expD[i+2])) / (3 * 255);
      n++;
      if (atD[i+3] > 20) { aSum += atD[i+3] / 255; aN++; }
    }
    const meanDiff = diff / Math.max(1, n);
    // Zona del cuerpo de la ola (rectángulo de la lámina proyectada): regresión del color con efecto
    // sobre el color sin efecto = fracción de color que aporta el suelo.
    const gs = [], cs = [];
    for (let y = y0; y < y1; y++) for (let xx = x0; xx < x1; xx++) {
      const i = (y * 640 + xx) * 4;
      gs.push(0.299 * bgD[i] + 0.587 * bgD[i+1] + 0.114 * bgD[i+2]);
      cs.push(0.299 * fxD[i] + 0.587 * fxD[i+1] + 0.114 * fxD[i+2]);
    }
    const mg = gs.reduce((a, b) => a + b, 0) / gs.length, mc = cs.reduce((a, b) => a + b, 0) / cs.length;
    let num = 0, den = 0;
    for (let k = 0; k < gs.length; k++) { num += (gs[k] - mg) * (cs[k] - mc); den += (gs[k] - mg) * (gs[k] - mg); }
    return { meanDiff: +meanDiff.toFixed(4), slope: +(den > 1e-6 ? num / den : 0).toFixed(3), alphaMedio: +(aN ? aSum / aN : 0).toFixed(3), region: [x0, y0, x1, y1], bbox: [Math.round(rx), Math.round(ry), Math.round(rw), Math.round(rh)] };
  })()`);
  ok('captura del cuadro 4 de Marea casi igual al PNG compuesto sobre el mismo fondo (diferencia media < 0,12)', comp.meanDiff < 0.12, comp);
  ok('durante el cuadro 4 el suelo aporta al menos el 40 % del color en el cuerpo de la ola (se ve a través)', comp.slope >= 0.4, comp);

  console.log(`RESUMEN especiales: ${fallos} fallos · errores consola:`, JSON.stringify([...new Set(logs)].slice(0, 6)));
  ok('0 errores de consola', logs.length === 0, [...new Set(logs)].slice(0, 4));
} catch (e) { fallos++; console.log('ERROR', e.message); } finally { ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(fallos || logs.length ? 1 : 0); }
