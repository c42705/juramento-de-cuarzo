// Pasada de orden caotico con semilla fija (al menos 5 semillas, 10 min simulados = 600 s cada una).
// Vigila excepciones, avisos de consola, NaN, posicion fuera del mapa, controles bloqueados >10 s y enemigos encajados.
// Uso: PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/caos.mjs [semillas=101,202,303,404,505] [segundos=600]
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
const semillas = (process.argv[2] || '101,202,303,404,505').split(',').map(Number);
const DUR = +(process.argv[3] || 600);
const PW = 8500 + process.pid % 200, PD = PW + 300, perfil = `${O}/perfil${process.pid}`; fs.mkdirSync(perfil, { recursive: true });
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });

function correCaos(seed, durSeg) {
  // PRNG determinista mulberry32
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const g = game.interno, P = () => g.playerGroup.position;
  const tk = (t, code) => window.dispatchEvent(new KeyboardEvent(t, { code, bubbles: true }));
  const sueltaMov = () => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) if (g.keys.has(k)) tk('keyup', k); };
  const pulsa = (code) => { tk('keydown', code); game.sim(1 / 60); tk('keyup', code); };

  // Prepara estado inicial limpio y variado por semilla para recorrer distintas zonas y equipos
  const zonasInicio = ['vado_ceniza', 'prados_ceniza', 'sendero_molino', 'vega_cuarzo', 'sima_cuarzo', 'alto_sello', 'cripta_ceniza', 'capilla_escarcha', 'claustro_juicio', 'minas_cuarzo', 'cumbres_heladas', 'bosque_petrificado', 'marisma_sal'];
  const p = g.progress;
  p.wellOpened = seed % 2 === 0;
  p.bossesDefeated = { centinela: seed >= 202, maren: seed >= 303, rey_ciego: false };
  p.inventory.quartz_key = seed >= 202 ? 1 : 0;
  p.inventory.crystal_shard_main = seed >= 303 ? 1 : 0;
  p.inventory.seal_pass = seed >= 202 ? 1 : 0;
  p.inventory.potion_minor = 8;
  p.inventory.antidote = 4;
  p.inventory.resurrection_ember = seed % 2; // algunas semillas mueren de verdad
  p.unlockedWeapons = seed >= 303
    ? ['weapon.cracked_sword', 'weapon.vado_blade', 'weapon.sun_edge', 'weapon.frost_fang', 'weapon.night_verdict']
    : seed >= 202
    ? ['weapon.cracked_sword', 'weapon.vado_blade', 'weapon.sun_edge']
    : ['weapon.cracked_sword', 'weapon.vado_blade'];
  p.equipos = [];
  p.equipoActivo = 0;
  p.discoveredRooms = [...zonasInicio];
  p.hp = p.maxHp;
  g.resetCombatState?.(true);
  g.screen = 'playing';
  g.hud.showTitle(false);
  g.hud.showEnding(null, 0);
  g.hud.showMenu(false, p, false);
  g.hud.showShop(null, p);
  g.hud.showDialogue(null, p);
  g.loadZone(zonasInicio[seed % zonasInicio.length], 0, 5.5);

  const fallos = [];
  const anota = (tipo, detalle, t) => {
    if (fallos.length < 15 && !fallos.some((f) => f.tipo === tipo && f.zona === g.currentZone?.id)) {
      fallos.push({ seed, t: +t.toFixed(1), zona: g.currentZone?.id, tipo, detalle });
    }
  };

  let t = 0, nextDirT = 0, nextActT = 0, nextZoneT = 45;
  let tiempoFueraJuego = 0, tiempoPausa = 0, rigBusySeg = 0, ultimoBusy = null;
  let muertes = 0, cambiosZona = 0, menusAbiertos = 0, acciones = 0;
  const zonasVistas = new Set([g.currentZone?.id]);
  const encaje = new Map(); // enemyId -> { x, z, tQuieto }
  const PASO = 0.1; // 6 fotogramas por paso de decision (6000 decisiones = 36000 fotogramas = 10 min)

  while (t < durSeg) {
    // 1. Decision caotica
    if (g.hud.isAcquisitionPopupOpen()) {
      pulsa('Enter');
    } else if (g.screen === 'gameover') {
      muertes++;
      sueltaMov();
      pulsa('Enter');
    } else if (g.screen === 'ending') {
      sueltaMov();
      pulsa(rnd() < 0.5 ? 'Escape' : 'Enter');
    } else if (g.screen === 'dialogue') {
      sueltaMov();
      const r = rnd();
      if (r < 0.15) pulsa('ArrowDown');
      else if (r < 0.25) pulsa('Escape');
      else pulsa('Enter');
    } else if (g.screen === 'menu' || g.screen === 'shop') {
      sueltaMov();
      const r = rnd();
      if (r < 0.28) pulsa('Escape');
      else if (r < 0.45) pulsa(pick(['KeyQ', 'KeyE']));
      else if (r < 0.72) pulsa(pick(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']));
      else if (r < 0.88) pulsa('Enter');
      else pulsa('KeyR');
    } else if (g.screen === 'playing') {
      // Direccion aleatoria sostenida
      if (t >= nextDirT) {
        sueltaMov();
        const k1 = pick(['KeyW', 'KeyA', 'KeyS', 'KeyD', '']);
        const k2 = rnd() < 0.4 ? pick(['KeyW', 'KeyA', 'KeyS', 'KeyD', '']) : '';
        if (k1) tk('keydown', k1);
        if (k2 && k2 !== k1) tk('keydown', k2);
        nextDirT = t + 0.4 + rnd() * 1.4;
      }
      // Accion aleatoria
      if (t >= nextActT) {
        acciones++;
        const r = rnd();
        if (r < 0.24) pulsa('KeyJ');
        else if (r < 0.36) pulsa('KeyK');
        else if (r < 0.42) pulsa('KeyL');
        else if (r < 0.52) pulsa('Space');
        else if (r < 0.59) pulsa('KeyF');
        else if (r < 0.70) pulsa(pick(['Digit1', 'Digit2', 'Digit3', 'Digit4']));
        else if (r < 0.76) pulsa(pick(['Digit5', 'Digit6', 'Digit7', 'Digit8']));
        else if (r < 0.82) pulsa('KeyQ');
        else if (r < 0.90) pulsa('KeyE');
        else if (r < 0.95) { menusAbiertos++; pulsa('KeyM'); }
        else { menusAbiertos++; pulsa('KeyG'); }
        nextActT = t + 0.15 + rnd() * 0.45;
      }
      // Cambiar de zona periodicamente por un portal real (o teletransporte a zona aleatoria si no hay portal cerca) para cubrir todo el mapa
      if (t >= nextZoneT) {
        nextZoneT = t + 38 + rnd() * 25;
        const portals = g.currentZone?.portals ?? [];
        const zp = portals.length ? pick(portals) : null;
        if (zp && rnd() < 0.7) {
          g.loadZone(zp.targetZone, zp.targetX, zp.targetZ);
        } else {
          const zNext = pick(zonasInicio);
          g.loadZone(zNext, 0, 5.5);
        }
        cambiosZona++;
        zonasVistas.add(g.currentZone?.id);
        encaje.clear();
      }
    } else if (g.screen === 'title') {
      // Si salimos al titulo (por Escape en ending), volver a jugar
      pulsa('Enter');
    }

    // 2. Avanza 6 fotogramas reales (0.1 s)
    const zonaAntes = g.currentZone?.id;
    for (let i = 0; i < 6; i++) game.sim(1 / 60);
    t += PASO;
    if (g.currentZone?.id !== zonaAntes) {
      cambiosZona++;
      zonasVistas.add(g.currentZone?.id);
      encaje.clear();
    }

    // 3. Vigilancia de invariantes
    const pos = P();
    const nums = [pos.x, pos.y, pos.z, g.velSela.x, g.velSela.y, g.playerKbVx, g.playerKbVz, p.hp, p.maxHp, p.atb, p.coins, p.score];
    if (nums.some((n) => !Number.isFinite(n))) {
      anota('NAN_JUGADOR', JSON.stringify(nums), t);
      break;
    }

    const z = g.currentZone;
    if (z) {
      const b = z.bounds;
      if (pos.x < b.minX - 0.6 || pos.x > b.maxX + 0.6 || pos.z < b.minZ - 0.6 || pos.z > b.maxZ + 0.6) {
        anota('FUERA_DE_MAPA_SELA', `pos=(${pos.x.toFixed(2)},${pos.z.toFixed(2)}) bounds=${JSON.stringify(b)}`, t);
      }
      for (const c of z.colliders) {
        const d = Math.hypot(pos.x - c.x, pos.z - c.z);
        if (d < c.r - 0.15) {
          anota('SELA_EN_COLISIONADOR', `pos=(${pos.x.toFixed(2)},${pos.z.toFixed(2)}) col=(${c.x},${c.z},r=${c.r}) d=${d.toFixed(2)}`, t);
        }
      }
      if (z.mazmorra) {
        const cx = Math.floor(pos.x / 2 + 11), cz = Math.floor(pos.z / 2 + 11);
        if (cx >= 0 && cz >= 0 && cx < 22 && cz < 22 && z.mazmorra.solido[cz * 22 + cx] === 1) {
          anota('SELA_EN_MURO_MAZMORRA', `pos=(${pos.x.toFixed(2)},${pos.z.toFixed(2)}) celda=(${cx},${cz})`, t);
        }
      }
    }

    // Controles bloqueados > 10 s
    if (g.paused) {
      tiempoPausa += PASO;
      if (tiempoPausa > 10) anota('PAUSA_BLOQUEADA', `paused > 10s en screen=${g.screen}`, t);
    } else tiempoPausa = 0;

    if (g.screen !== 'playing' || g.hud.isAcquisitionPopupOpen()) {
      tiempoFueraJuego += PASO;
      if (tiempoFueraJuego > 10) {
        anota('CONTROLES_BLOQUEADOS', `screen=${g.screen} popup=${g.hud.isAcquisitionPopupOpen()} >10s`, t);
        tiempoFueraJuego = 0;
      }
    } else {
      tiempoFueraJuego = 0;
      if (g.rig.busy && g.rig.busy === ultimoBusy) {
        rigBusySeg += PASO;
        if (rigBusySeg > 10) anota('RIG_BLOQUEADO', `rig.busy=${g.rig.busy} >10s`, t);
      } else {
        ultimoBusy = g.rig.busy;
        rigBusySeg = 0;
      }
    }

    // Enemigos: NaN, fuera de mapa o encajados
    for (const e of g.enemies) {
      if (e.dead) continue;
      if (!Number.isFinite(e.x) || !Number.isFinite(e.z) || !Number.isFinite(e.hp)) {
        anota('NAN_ENEMIGO', `${e.arch.kind} x=${e.x} z=${e.z} hp=${e.hp}`, t);
        continue;
      }
      if (z) {
        const b = z.bounds;
        if (e.x < b.minX - 0.6 || e.x > b.maxX + 0.6 || e.z < b.minZ - 0.6 || e.z > b.maxZ + 0.6) {
          anota('FUERA_DE_MAPA_ENEMIGO', `${e.arch.kind} (${e.x.toFixed(2)},${e.z.toFixed(2)})`, t);
        }
        // Enemigo encajado persiguiendo (usando la distancia real de camino en mazmorra, igual que enemigos.ts)
        const dist = Math.hypot(e.x - pos.x, e.z - pos.z);
        const rumbo = z.mazmorra ? g.rumboMazmorra(e) : null;
        const distEfectiva = rumbo ? rumbo.dist : dist;
        const durmiendoAntesala = e.arch.kind === 'rey_ciego' && z.id === 'alto_sello' && pos.z > 11.0;
        const quietoPorEstado = e.telegraph > 0 || e.phaseTransitionState === 'kneeling_voice' || e.phaseTransitionState === 'kneeling_wait' || e.statuses.some((s) => s.type === 'frozen' || s.type === 'stagger');
        if (g.screen === 'playing' && !durmiendoAntesala && !quietoPorEstado && distEfectiva <= e.arch.aggroRange && distEfectiva > e.arch.attackRange + 2.6) {
          const prev = encaje.get(e.id);
          if (prev && Math.hypot(e.x - prev.x, e.z - prev.z) < 0.08) {
            prev.tQuieto += PASO;
            if (prev.tQuieto > 10) {
              anota('ENEMIGO_ENCAJADO', `${e.arch.kind} (${e.x.toFixed(2)},${e.z.toFixed(2)}) dist=${dist.toFixed(1)}`, t);
              prev.tQuieto = 0;
            }
          } else {
            encaje.set(e.id, { x: e.x, z: e.z, tQuieto: 0 });
          }
        } else {
          encaje.delete(e.id);
        }
      }
    }
  }
  sueltaMov();
  return { seed, seg: Math.round(t), acciones, muertes, cambiosZona, menusAbiertos, zonas: zonasVistas.size, fallos };
}

let id = 0, totalFallos = 0; const pend = {}, logs = [], t0 = Date.now();
try {
  let t; for (let i = 0; i < 60 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) pend[d.id]?.(d);
    else if (d.method == 'Runtime.exceptionThrown') logs.push('EXC: ' + d.params.exceptionDetails.exception?.description?.slice(0, 260));
    else if (d.method == 'Runtime.consoleAPICalled' && (d.params.type == 'error' || d.params.type == 'warning')) {
      const msg = d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 220);
      if (!/AudioContext|autoplay|THREE\.WebGLRenderer/i.test(msg)) logs.push(d.params.type + ': ' + msg);
    }
  };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result.exceptionDetails ? { exc: r.result.exceptionDetails.exception?.description?.slice(0, 240) } : r.result.result?.value; };
  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}` });
  for (let i = 0; i < 80; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 40 && await ev('game.state.screen') == 'title'; i++) await w(200);
  await w(600);

  for (const seed of semillas) {
    const logAntes = logs.length;
    const res = await ev(`(${correCaos})(${seed}, ${DUR})`);
    if (res?.exc) {
      totalFallos++;
      console.log(`FALLO semilla ${seed}: excepcion ${res.exc}`);
      continue;
    }
    const nuevosLogs = logs.slice(logAntes);
    const mal = res.fallos.length + nuevosLogs.length;
    totalFallos += mal;
    console.log(mal ? 'FALLO' : '  ok ', `semilla ${seed} (${res.seg} s sim): acciones=${res.acciones} zonas=${res.zonas} cambios=${res.cambiosZona} menus=${res.menusAbiertos} muertes=${res.muertes} fallos=${res.fallos.length} logs=${nuevosLogs.length}`);
    for (const f of res.fallos) console.log('      ->', JSON.stringify(f));
    for (const l of nuevosLogs) console.log('      [consola]', l);
  }
  console.log(`RESUMEN caos (${semillas.length} semillas x ${DUR} s): ${totalFallos} fallos en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} catch (e) { totalFallos++; console.log('ERROR', e.message); } finally { ch.kill(); srv.kill(); await w(400); fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); process.exit(totalFallos ? 1 : 0); }
