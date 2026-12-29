// Prueba de enjambre: muchos enemigos y efectos simultaneos en Bosque y Cumbres.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/enjambre.mjs
// Opciones:
//   --zonas=bosque_petrificado,cumbres_heladas
//   --cantidades=1,6,12,22
//   --ms=12000
//   --res=1600x900
//   --salida=.pruebas/enjambre_antes.json
//   --fotos=antes|despues     (guarda {fotos}_3.png y {fotos}_22.png en .pruebas/enjambre/)
//   --perfil=bosque_petrificado:22  (guarda y muestra top funciones CDP Profiler)
//   --sin-fallo               (no devuelve exit 1 al incumplir metas; util para medir ANTES)
//   --solo-cpu                (solo mide zonas/cantidades indicadas)
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const R = path.resolve(import.meta.dirname, '../..');
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const args = {};
for (const a of process.argv.slice(2)) {
  if (a.startsWith('--')) {
    const eq = a.indexOf('=');
    if (eq === -1) args[a.slice(2)] = true;
    else args[a.slice(2, eq)] = a.slice(eq + 1);
  }
}

const [VW, VH] = String(args.res || '1600x900').split('x').map(Number);
const MS = Math.max(2000, Number(args.ms ?? 12000));
const PAGINA = args.pagina ?? process.env.PAGINA ?? '.pruebas/lead.html';
const ZONAS = String(args.zonas || 'bosque_petrificado,cumbres_heladas').split(',').filter(Boolean);
const CANTIDADES = String(args.cantidades || '1,6,12,22').split(',').map(Number).filter((n) => n > 0);
const FOTOS = args.fotos ? String(args.fotos) : '';
const PERFIL_SPEC = args.perfil ? String(args.perfil) : '';
const SIN_FALLO = Boolean(args['sin-fallo']);
const FOTO_DIR = path.join(R, '.pruebas', 'enjambre');

const pw = 9050 + (process.pid % 150);
const pd = pw + 300;
const perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', String(pw), '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', [
  '--headless=new',
  `--remote-debugging-port=${pd}`,
  `--user-data-dir=${perfil}`,
  `--window-size=${VW},${VH + 143}`,
  '--mute-audio',
  '--no-first-run',
  '--ignore-gpu-blocklist',
  '--use-angle=gl',
  '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1',
  'about:blank',
], { stdio: 'ignore' });
registrarNavegador(ch);

const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const pct = (s, p) => (s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0);

function resumePerfil(profile) {
  const nodes = new Map();
  for (const n of profile.nodes || []) nodes.set(n.id, n);
  const selfHits = new Map();
  let total = 0;
  for (const id of profile.samples || []) {
    const n = nodes.get(id);
    if (!n) continue;
    total++;
    const cf = n.callFrame || {};
    const name = cf.functionName || '(anon)';
    const file = cf.url ? cf.url.split('/').pop() : '';
    const key = file ? `${name} (${file}:${(cf.lineNumber ?? 0) + 1})` : name;
    selfHits.set(key, (selfHits.get(key) || 0) + 1);
  }
  const top = [...selfHits.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([fn, hits]) => ({ fn, hits, pct: total ? r1((hits / total) * 100) : 0 }));
  return { totalSamples: total, top };
}

const resultados = [];
const perfiles = {};
let errores = [];
let ws;

try {
  let t;
  for (let i = 0; i < 100 && !t; i++) {
    await w(150);
    try {
      t = (await (await fetch(`http://127.0.0.1:${pd}/json`)).json()).find((x) => x.type === 'page');
    } catch {}
  }
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const pend = {};
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) pend[d.id]?.(d);
    else if (d.method === 'Runtime.exceptionThrown') {
      errores.push(d.params.exceptionDetails.exception?.description?.slice(0, 300) || d.params.exceptionDetails.text);
    }
  };
  const ev = async (e) => {
    const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) {
      throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
    }
    return r.result?.result?.value;
  };

  await c('Runtime.enable');
  await c('Page.enable');
  await c('Network.enable');
  await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Page.navigate', { url: `http://127.0.0.1:${pw}/${PAGINA}` });
  try {
    const [iw, ih] = await ev('[window.innerWidth, window.innerHeight]');
    if (iw !== VW || ih !== VH) {
      const win = await c('Browser.getWindowForTarget');
      const wid = win?.result?.windowId;
      const b = win?.result?.bounds;
      if (wid && b) {
        await c('Browser.setWindowBounds', {
          windowId: wid,
          bounds: { width: b.width + (VW - iw), height: b.height + (VH - ih) },
        });
        await w(150);
      }
    }
  } catch {}

  for (let i = 0; i < 100; i++) {
    await w(200);
    if (await ev(`!!window.game&&[...document.querySelectorAll('button')].some(b=>b.offsetParent&&/nuev|comenz|empez|inici|jugar/i.test(b.innerText))`)) break;
  }
  await ev(`[...document.querySelectorAll('button')].filter(b=>b.offsetParent).find(b=>/nuev|comenz|empez|inici|jugar/i.test(b.innerText))?.click()`);
  for (let i = 0; i < 80; i++) {
    await w(150);
    if (await ev(`window.game?.state?.screen==='playing'`)) break;
  }
  await c('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 });
  await w(40);
  await c('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 });
  await w(2000);

  // Espera a que termine calientaPorPartes (todoPrecalentado) para medir sin ruido de arranque
  for (let i = 0; i < 80; i++) {
    if (await ev(`!!window.game.interno.todoPrecalentado`)) break;
    await w(250);
  }

  // Instrumentacion sin alterar el juego
  await ev(`(() => {
    const g = window.game.interno;
    g.ajustaCalidad = () => {};
    g.calidad = 1;
    // Garantizar armas desbloqueadas y nivel alto para usar especiales/magia
    const armas = ['weapon.cracked_sword','weapon.vado_blade','weapon.quartz_dagger','weapon.salt_saber','weapon.ash_greatsword','weapon.quartz_estoc','weapon.sun_edge','weapon.frost_fang','weapon.night_verdict'];
    for (const w of armas) if (!g.progress.unlockedWeapons.includes(w)) g.progress.unlockedWeapons.push(w);
    g.progress.level = Math.max(g.progress.level, 18);
    g.progress.maxHp = Math.max(g.progress.maxHp, 99999);
    g.progress.hp = g.progress.maxHp;

    const M = window.__ENJ = {
      rec: false,
      frameTimes: [],
      cpuTimes: [],
      lastT: 0,
      maxVfx: 0,
      maxBlood: 0,
      maxMagia: 0,
      maxShards: 0,
      maxStatus: 0,
      maxTotalPart: 0,
      maxMallasVfx: 0,
      maxCalls: 0,
      maxTris: 0,
      maxLuces: 0,
      geoStart: 0, texStart: 0, progStart: 0,
      geoMax: 0, texMax: 0, progMax: 0,
      geoEnd: 0, texEnd: 0, progEnd: 0,
      sonidosFrame: 0,
      sonidosMax: 0,
      sonidosTotal: 0,
      sfxPlayFrame: 0,
      sfxPlayMax: 0,
      objsCreados: 0,
      golpes: 0,
      cuadros: 0,
      vfxMeshAdds: 0,
      progNames: [],
      countAlive(arr) { let n = 0; if (!arr) return 0; for (let i = 0; i < arr.length; i++) if (arr[i].active) n++; return n; },
      countMagia(arr) { let n = 0; if (!arr) return 0; for (let i = 0; i < arr.length; i++) if (arr[i].vida > 0) n++; return n; },
      countShards(arr) { let n = 0; if (!arr) return 0; for (let i = 0; i < arr.length; i++) if (arr[i].life > 0) n++; return n; },
      countStatusRig(rig) {
        if (!rig) return 0;
        let n = 0;
        const b = rig.baseParticles, s = rig.sparkParticles;
        if (b) for (let i = 0; i < b.length; i++) if (b[i].active) n++;
        if (s) for (let i = 0; i < s.length; i++) if (s[i].active) n++;
        return n;
      },
      snapshotMem() {
        const info = g.renderer.info;
        return {
          geo: info.memory.geometries,
          tex: info.memory.textures,
          prog: info.programs ? info.programs.length : 0,
        };
      },
      countLights() {
        let n = 0;
        g.scene.traverse((o) => { if (o.isLight && o.visible && (o.intensity ?? 1) > 0) n++; });
        return n;
      },
      countMallasVfx() {
        let n = g.vfxGroup.children.length;
        if (g.impactVfx) {
          const glow = g.impactVfx.glow || [];
          const dusts = g.impactVfx.dusts || [];
          for (const f of glow) if (f.mesh?.visible) n++;
          for (const f of dusts) if (f.mesh?.visible) n++;
          if (g.impactVfx.shardMesh?.visible) n++;
        }
        if (g.magia && g.magia.piezas) {
          for (const p of g.magia.piezas) if (p.m?.visible) n++;
        }
        for (const e of g.enemies) {
          if (e.statusParticles?.group?.visible) n += 2;
        }
        if (g.playerStatusParticles?.group?.visible) n += 2;
        return n;
      },
      start() {
        const mem = this.snapshotMem();
        this.frameTimes = []; this.cpuTimes = []; this.lastT = 0;
        this.maxVfx = this.maxBlood = this.maxMagia = this.maxShards = this.maxStatus = this.maxTotalPart = 0;
        this.maxMallasVfx = this.maxCalls = this.maxTris = this.maxLuces = 0;
        this.geoStart = this.geoMax = this.geoEnd = mem.geo;
        this.texStart = this.texMax = this.texEnd = mem.tex;
        this.progStart = this.progMax = this.progEnd = mem.prog;
        this.sonidosFrame = this.sonidosMax = this.sonidosTotal = 0;
        this.sfxPlayFrame = this.sfxPlayMax = 0;
        this.objsCreados = this.golpes = this.cuadros = this.vfxMeshAdds = 0;
        this.rec = true;
      },
      stop() {
        this.rec = false;
        const mem = this.snapshotMem();
        this.geoEnd = mem.geo; this.texEnd = mem.tex; this.progEnd = mem.prog;
      },
    };

    // Audio counters (suena/sfx = llamadas pedidas; playSfx = realmente disparados tras el tope)
    const origSuena = g.audio.suena.bind(g.audio);
    g.audio.suena = function(...a) { if (M.rec) { M.sonidosFrame++; M.sonidosTotal++; } return origSuena(...a); };
    const origSfx = g.audio.sfx.bind(g.audio);
    g.audio.sfx = function(...a) { if (M.rec) { M.sonidosFrame++; M.sonidosTotal++; } return origSfx(...a); };
    const origPlaySfx = g.audio.audio?.playSfx?.bind(g.audio.audio);
    if (origPlaySfx) {
      g.audio.audio.playSfx = function(...a) { if (M.rec) { M.sfxPlayFrame++; } return origPlaySfx(...a); };
    }

    // Track object allocations in vfxGroup.add and hit calls
    const origAdd = g.vfxGroup.add.bind(g.vfxGroup);
    g.vfxGroup.add = function(...objs) {
      if (M.rec) {
        M.vfxMeshAdds += objs.length;
        for (const o of objs) {
          if (o && (o.isMesh || o.isSprite || o.isPoints)) M.objsCreados++;
        }
      }
      return origAdd(...objs);
    };
    const origSlash = g.spawnSlashVfx.bind(g);
    g.spawnSlashVfx = function(...a) { if (M.rec) M.golpes++; return origSlash(...a); };
    const origRing = g.spawnRingVfx.bind(g);
    g.spawnRingVfx = function(...a) { if (M.rec) M.golpes++; return origRing(...a); };
    const origDmgE = g.damageEnemy.bind(g);
    g.damageEnemy = function(...a) { if (M.rec && !a[3]) M.golpes++; return origDmgE(...a); };

    // Measure stepSimulation + composer.render CPU time and renderer counters
    let cpuStart = 0;
    const origStep = g.stepSimulation.bind(g);
    g.stepSimulation = function(dt) {
      if (M.rec) { cpuStart = performance.now(); M.sonidosFrame = 0; M.sfxPlayFrame = 0; }
      const res = origStep(dt);
      return res;
    };

    const origRender = g.postfx.composer.render.bind(g.postfx.composer);
    g.postfx.composer.render = function(...a) {
      const now = performance.now();
      if (M.rec) {
        if (M.lastT > 0) M.frameTimes.push(now - M.lastT);
        M.lastT = now;
        g.renderer.info.autoReset = false;
        g.renderer.info.reset();
      }
      origRender(...a);
      if (M.rec) {
        const cpuEnd = performance.now();
        if (cpuStart > 0) M.cpuTimes.push(cpuEnd - cpuStart);
        cpuStart = 0;
        M.cuadros++;
        const calls = g.renderer.info.render.calls;
        const tris = g.renderer.info.render.triangles;
        const mem = M.snapshotMem();
        if (calls > M.maxCalls) M.maxCalls = calls;
        if (tris > M.maxTris) M.maxTris = tris;
        if (mem.geo > M.geoMax) M.geoMax = mem.geo;
        if (mem.tex > M.texMax) M.texMax = mem.tex;
        if (mem.prog > M.progMax) M.progMax = mem.prog;
        const luces = M.countLights();
        if (luces > M.maxLuces) M.maxLuces = luces;
        if (M.sonidosFrame > M.sonidosMax) M.sonidosMax = M.sonidosFrame;
        if (M.sfxPlayFrame > M.sfxPlayMax) M.sfxPlayMax = M.sfxPlayFrame;

        const vfxN = M.countAlive(g.vfxParticles?.particles);
        const bloodN = M.countAlive(g.vfxParticles?.blood);
        const magiaN = M.countMagia(g.magia?.motas);
        const shardsN = M.countShards(g.impactVfx?.shards);
        let stN = M.countStatusRig(g.playerStatusParticles);
        for (const e of g.enemies) stN += M.countStatusRig(e.statusParticles);
        const tot = vfxN + bloodN + magiaN + shardsN + stN;
        if (vfxN > M.maxVfx) M.maxVfx = vfxN;
        if (bloodN > M.maxBlood) M.maxBlood = bloodN;
        if (magiaN > M.maxMagia) M.maxMagia = magiaN;
        if (shardsN > M.maxShards) M.maxShards = shardsN;
        if (stN > M.maxStatus) M.maxStatus = stN;
        if (tot > M.maxTotalPart) M.maxTotalPart = tot;
        const mallas = M.countMallasVfx();
        if (mallas > M.maxMallasVfx) M.maxMallasVfx = mallas;
        g.renderer.info.autoReset = true;
      }
    };
  })()`);

  // Helper para poblar y calentar una escena
  const preparaEscena = async (zona, count) => {
    await ev(`(() => {
      const g = window.game.interno;
      const sx = 0, sz = ${zona === 'cumbres_heladas' ? '6' : '6'};
      window.game.teleport('${zona}', sx, sz);
      g.progress.worldTimeHours = 11.5;
      g.stormClock = 0; g.weather = 'despejado'; g.updateQuartzStorm?.(0.016);
      g.hud.dismissAcquisitionPopup?.();
      g.closeMenu?.(false); g.closeShop?.(false);
      if (g.screen === 'dialogue') g.closeDialogue?.(true);
      g.screen = 'playing'; g.paused = false;
      g.progress.hp = g.progress.maxHp;
      g.progress.atb = g.maxAtb;
      g.timeScale = 1;
      g.invulnTimer = 999;

      // Limpiar enemigos previos
      for (const e of g.enemies) {
        e.statusParticles?.dispose();
        e.bicho?.rig?.dispose();
        g.scene.remove(e.group);
      }
      g.enemies = [];

      const kinds = ['sabueso', 'errante', 'acolito'];
      const statuses = ['burn', 'chill', 'bleed', 'brine', 'marked'];
      window.__enjSpawn = (n, baseIdx = 0) => {
        for (let i = 0; i < n; i++) {
          const idx = baseIdx + i;
          const ring = idx < 6 ? 2.6 : idx < 14 ? 4.4 : 6.4;
          const ang = (idx / Math.max(1, n)) * Math.PI * 2 + (idx % 3) * 0.21;
          const ex = sx + Math.cos(ang) * ring;
          const ez = sz + Math.sin(ang) * ring;
          const kind = kinds[idx % kinds.length];
          g.spawnEnemy('enj_' + idx + '_' + Math.floor(performance.now()), kind, ex, ez);
          const e = g.enemies.at(-1);
          e.arch = { ...e.arch, speed: 0, aggroRange: 0, attackRange: 0 };
          e.hp = e.maxHp = 50000;
          e.cooldown = 999; e.specialCooldown = 999; e.telegraph = 0; e.dead = false;
          // Estados alterados variados en todos
          const st1 = statuses[idx % statuses.length];
          const st2 = statuses[(idx + 1) % statuses.length];
          e.statuses = [
            { type: st1, remaining: 18, tickTimer: 0.25 + (idx % 5) * 0.14 },
            { type: st2, remaining: 18, tickTimer: 0.4 + (idx % 4) * 0.18 },
          ];
          e.statusParticles?.syncStatuses(e.statuses);
        }
      };
      window.__enjSpawn(${count}, 0);
      g.playerGroup.position.set(sx, 0, sz);
      g.playerFacing.set(1, 0);
      g.rig.cancel?.();
      g.playerStatuses = [
        { type: 'burn', remaining: 18, tickTimer: 0.5 },
        { type: 'chill', remaining: 18, tickTimer: 0.5 },
      ];
      g.playerStatusParticles?.syncStatuses(g.playerStatuses);
    })()`);
    // Calentamiento breve: 1 golpe en area + 1 especial + 1 magia + 1 render para subir geometrias iniciales antes de medir
    await ev(`(() => {
      const g = window.game.interno;
      const p = g.playerGroup.position;
      g.spawnRingVfx(p.x, p.z, 5.5, 1, 'fire', 'burn', 0xff6a28, false, true);
      g.spawnSlashVfx(p.x + 1.2, p.z, 3.8, 1, 'frost', 'chill', 0x72e0ee, { particleCount: 12, breaksParry: true });
      g.spawnProjectileVfx(p.x, p.z, 7, 0, 0.5, 0.8, 1, 'crystal', undefined, 0x8ef4ff, false);
      g.castSpellSlot?.(0);
      g.progress.atb = g.maxAtb; g.arteCd = 0; g.attackCooldown = 0; g.shieldCooldownTimer = 0;
      g.arteLegendario();
    })()`);
    await w(950);
    // Limpiar restos del calentamiento antes de empezar la medicion
    await ev(`(() => {
      const g = window.game.interno;
      for (const e of g.enemies) { e.hp = e.maxHp = 50000; e.dead = false; }
      g.progress.hp = g.progress.maxHp;
      g.invulnTimer = 999;
      g.hitstopTimer = 0;
      g.perfectDodgeSlowMo = 0;
      return new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res())));
    })()`);
  };

  // Fotos antes/despues opcionales (3 y 22 enemigos en Bosque)
  if (FOTOS) {
    fs.mkdirSync(FOTO_DIR, { recursive: true });
    for (const n of [3, 22]) {
      await preparaEscena('bosque_petrificado', n);
      await ev(`(() => {
        const g = window.game.interno, p = g.playerGroup.position;
        g.progress.atb = g.maxAtb; g.attackCooldown = 0; g.arteCd = 0; g.shieldCooldownTimer = 0;
        g.spawnRingVfx(p.x, p.z, 6.5, 180, 'fire', 'burn', 0xff6a28, false, true);
        g.spawnSlashVfx(p.x + 1.0, p.z, 5.2, 160, 'frost', 'chill', 0x72e0ee, { particleCount: 16, breaksParry: true });
        g.arteLegendario();
        for (const e of g.enemies) {
          e.statusParticles?.triggerTickBurst('burn', 6);
          e.statusParticles?.syncStatuses(e.statuses);
        }
      })()`);
      await w(260);
      const shot = await c('Page.captureScreenshot', { format: 'png' });
      const outPath = path.join(FOTO_DIR, `${FOTOS}_${n}.png`);
      fs.writeFileSync(outPath, Buffer.from(shot.result.data, 'base64'));
      console.log(`Foto guardada: ${outPath}`);
    }
  }

  for (const zona of ZONAS) {
    for (const count of CANTIDADES) {
      const esPerfil = PERFIL_SPEC && (PERFIL_SPEC === 'true' || PERFIL_SPEC === `${zona}:${count}`);
      await preparaEscena(zona, count);
      if (esPerfil) {
        await c('Profiler.enable');
        await c('Profiler.setSamplingInterval', { interval: 250 });
        await c('Profiler.start');
      }
      await ev(`window.__ENJ.start()`);

      const inicio = Date.now();
      let ciclo = 0;
      const armas = ['weapon.sun_edge', 'weapon.frost_fang', 'weapon.night_verdict', 'weapon.ash_greatsword', 'weapon.quartz_estoc', 'weapon.salt_saber'];
      while (Date.now() - inicio < MS) {
        const elapsed = Date.now() - inicio;
        ciclo++;
        await ev(`(() => {
          const g = window.game.interno, p = g.playerGroup.position;
          g.progress.hp = g.progress.maxHp;
          g.progress.atb = g.maxAtb;
          g.invulnTimer = 999;
          g.screen = 'playing'; g.paused = false;

          // Refrescar estados en todos los vivos
          const statuses = ['burn', 'chill', 'bleed', 'brine', 'marked'];
          for (let i = 0; i < g.enemies.length; i++) {
            const e = g.enemies[i];
            if (e.dead) continue;
            if (e.statuses.length < 2) {
              e.statuses = [
                { type: statuses[(i + ${ciclo}) % statuses.length], remaining: 10, tickTimer: 0.2 },
                { type: statuses[(i + ${ciclo} + 1) % statuses.length], remaining: 10, tickTimer: 0.45 },
              ];
            }
          }

          // Golpe en area continuo que toca a muchos a la vez
          const mod = ${ciclo} % 5;
          if (mod === 0) {
            g.spawnRingVfx(p.x, p.z, 7.2, 120, 'fire', 'burn', 0xff6a28, false, true);
          } else if (mod === 1) {
            g.spawnSlashVfx(p.x + 1.0, p.z, 6.8, 120, 'frost', 'chill', 0x72e0ee, { particleCount: 16, breaksParry: true });
          } else if (mod === 2) {
            // Magia (hechizo equipado)
            g.castSpellSlot?.(0);
            g.castSpellSlot?.(1);
            g.spawnRingVfx(p.x, p.z, 6.4, 90, 'crystal', 'brine', 0x72e8ff, false, true);
          } else if (mod === 3) {
            // Especial de arma
            const armas = ${JSON.stringify(armas)};
            const wid = armas[(${ciclo} >> 1) % armas.length];
            window.game.equipa?.(wid);
            g.attackCooldown = 0; g.arteCd = 0; g.progress.atb = g.maxAtb; g.shieldCooldownTimer = 0;
            g.arteLegendario();
          } else {
            // Rafaga de tajos + proyectiles
            g.spawnSlashVfx(p.x, p.z, 6.8, 140, 'night', 'marked', 0xa46cff, { particleCount: 14, breaksParry: true });
            g.spawnProjectileVfx(p.x, p.z, 8, 0, 0.7, 0.9, 80, 'fire', 'burn', 0xff7a28, false);
            g.spawnProjectileVfx(p.x, p.z, -8, 0, 0.7, 0.9, 80, 'frost', 'chill', 0x8fdcff, false);
          }

          // Varias muertes a la vez cada ~2.4 s y reposicion inmediata para sostener la carga
          if (${elapsed} > 1800 && ${ciclo} % 4 === 0) {
            const vivos = g.enemies.filter((e) => !e.dead);
            const matar = Math.min(vivos.length, ${count === 1 ? 1 : count <= 6 ? 2 : 4});
            for (let k = 0; k < matar; k++) {
              const victim = vivos[k];
              victim.hp = 1;
              g.damageEnemy(victim, 9999, 'crystal', undefined, false, { breaksParry: true });
            }
            // Limpiar cadaveres para no acumular memoria de prueba y reponer el enjambre
            for (let i = g.enemies.length - 1; i >= 0; i--) {
              const e = g.enemies[i];
              if (e.dead) {
                e.statusParticles?.dispose?.();
                e.bicho?.rig?.dispose?.();
                g.scene.remove(e.group);
                g.enemies.splice(i, 1);
              }
            }
            const faltan = ${count} - g.enemies.length;
            if (faltan > 0) window.__enjSpawn(faltan, ${ciclo} * 10);
          }
        })()`);
        await w(520);
      }

      await ev(`window.__ENJ.stop()`);
      if (esPerfil) {
        const stopped = await c('Profiler.stop');
        await c('Profiler.disable');
        const resumen = resumePerfil(stopped.result.profile);
        perfiles[`${zona}:${count}`] = resumen;
        console.log(`\n=== PERFIL CDP ${zona} (${count} enemigos) === (${resumen.totalSamples} muestras)`);
        for (const row of resumen.top) {
          console.log(`  ${String(row.pct).padStart(5)}%  ${String(row.hits).padStart(4)}  ${row.fn}`);
        }
      }

      const raw = await ev(`(() => {
        const M = window.__ENJ;
        const ft = [...M.frameTimes].sort((a, b) => a - b);
        const ct = [...M.cpuTimes].sort((a, b) => a - b);
        const meanF = ft.reduce((s, v) => s + v, 0) / Math.max(1, ft.length);
        const pct = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : 0;
        return {
          cuadros: M.cuadros,
          fps: meanF > 0 ? 1000 / meanF : 0,
          frameP50: pct(ft, 0.5),
          frameP99: pct(ft, 0.99),
          frameMax: ft[ft.length - 1] ?? 0,
          cpuMed: pct(ct, 0.5),
          cpuP99: pct(ct, 0.99),
          cpuMax: ct[ct.length - 1] ?? 0,
          maxVfx: M.maxVfx,
          maxBlood: M.maxBlood,
          maxMagia: M.maxMagia,
          maxShards: M.maxShards,
          maxStatus: M.maxStatus,
          maxTotalPart: M.maxTotalPart,
          maxMallasVfx: M.maxMallasVfx,
          maxCalls: M.maxCalls,
          maxTris: M.maxTris,
          maxLuces: M.maxLuces,
          geoDelta: Math.max(0, M.geoMax - M.geoStart),
          texDelta: Math.max(0, M.texMax - M.texStart),
          progDelta: Math.max(0, M.progMax - M.progStart),
          geoStart: M.geoStart, geoEnd: M.geoEnd,
          texStart: M.texStart, texEnd: M.texEnd,
          progStart: M.progStart, progEnd: M.progEnd,
          objsPorGolpe: M.golpes > 0 ? M.objsCreados / M.golpes : 0,
          vfxMeshAdds: M.vfxMeshAdds,
          golpes: M.golpes,
          sonidosMax: M.sonidosMax,
          sfxPlayMax: M.sfxPlayMax,
          sonidosTotal: M.sonidosTotal,
        };
      })()`);

      const row = {
        zona,
        enemigos: count,
        particulasVivasMax: raw.maxTotalPart,
        desglosePart: {
          vfx: raw.maxVfx,
          blood: raw.maxBlood,
          magia: raw.maxMagia,
          shards: raw.maxShards,
          status: raw.maxStatus,
        },
        mallasVfxMax: raw.maxMallasVfx,
        callsMax: raw.maxCalls,
        trisMax: raw.maxTris,
        lucesMax: raw.maxLuces,
        geoDelta: raw.geoDelta,
        texDelta: raw.texDelta,
        progDelta: raw.progDelta,
        objsPorGolpe: r2(raw.objsPorGolpe),
        sonidosPorCuadroMax: raw.sfxPlayMax,
        sonidosPedidosMax: raw.sonidosMax,
        cpuMed: r2(raw.cpuMed),
        cpuP99: r2(raw.cpuP99),
        cpuMax: r2(raw.cpuMax),
        fps: r1(raw.fps),
        frameP50: r2(raw.frameP50),
        frameP99: r2(raw.frameP99),
        frameMax: r2(raw.frameMax),
        cuadros: raw.cuadros,
        memStart: { geo: raw.geoStart, tex: raw.texStart, prog: raw.progStart },
        memEnd: { geo: raw.geoEnd, tex: raw.texEnd, prog: raw.progEnd },
      };
      resultados.push(row);

      const picos = row.frameMax > 50 || row.geoDelta > 0 || row.texDelta > 0 || row.progDelta > 0 ? ' [CONGELON/RECURSOS]' : '';
      console.log(
        `${zona.padEnd(19)} n=${String(count).padStart(2)} | part=${String(row.particulasVivasMax).padStart(4)} (v=${raw.maxVfx} b=${raw.maxBlood} m=${raw.maxMagia} sh=${raw.maxShards} st=${raw.maxStatus})` +
        ` mallas=${String(row.mallasVfxMax).padStart(3)} calls=${String(row.callsMax).padStart(3)} tris=${String(row.trisMax).padStart(6)} luces=${row.lucesMax}` +
        ` | +g=${row.geoDelta} +t=${row.texDelta} +p=${row.progDelta} obj/g=${row.objsPorGolpe} sfx/f=${row.sonidosPorCuadroMax}` +
        ` | cpu=${row.cpuMed}/${row.cpuP99}/${row.cpuMax}ms fps=${row.fps} fmax=${row.frameMax}ms${picos}`
      );
    }
  }

  // Comprobaciones de metas (solo recuentos, NO fps)
  const fallos = [];
  for (const zona of ZONAS) {
    const r6 = resultados.find((x) => x.zona === zona && x.enemigos === 6);
    const r12 = resultados.find((x) => x.zona === zona && x.enemigos === 12);
    const r22 = resultados.find((x) => x.zona === zona && x.enemigos === 22);
    if (r6 && r22) {
      const ratio = r6.particulasVivasMax > 0 ? r22.particulasVivasMax / r6.particulasVivasMax : 0;
      console.log(`[RATIO] ${zona}: 22/6 = ${r2(ratio)}x (${r22.particulasVivasMax} / ${r6.particulasVivasMax}) meta <= 1.6x`);
      if (ratio > 1.6) fallos.push(`${zona}: particulas 22/6 = ${r2(ratio)}x (> 1.6x)`);
    }
    for (const r of [r12, r22]) {
      if (!r) continue;
      if (r.geoDelta > 0) fallos.push(`${zona} n=${r.enemigos}: +${r.geoDelta} geometrias durante la pelea`);
      if (r.texDelta > 0) fallos.push(`${zona} n=${r.enemigos}: +${r.texDelta} texturas durante la pelea`);
      if (r.progDelta > 0) fallos.push(`${zona} n=${r.enemigos}: +${r.progDelta} programas durante la pelea`);
    }
  }

  if (args.salida) {
    const p = path.resolve(R, String(args.salida));
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify({
      meta: { res: `${VW}x${VH}`, ms: MS, fecha: new Date().toISOString(), zonas: ZONAS, cantidades: CANTIDADES },
      resultados,
      perfiles,
      fallos,
      errores,
    }, null, 2));
    console.log('Guardado en', p);
  }

  if (errores.length) console.log('Errores de pagina:', errores.slice(0, 5));
  if (fallos.length) {
    console.log('\nFALLOS DE RECUENTO:');
    for (const f of fallos) console.log('  -', f);
    if (!SIN_FALLO) process.exitCode = 1;
  } else {
    console.log('\nBIEN: todos los topes de recuento cumplidos.');
  }
} finally {
  try { ws?.close(); } catch {}
  try { ch.kill('SIGKILL'); } catch {}
  try { srv.kill('SIGKILL'); } catch {}
  await w(150);
  limpiarPerfil();
}
