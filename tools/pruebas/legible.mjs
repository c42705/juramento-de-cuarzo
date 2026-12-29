// Prueba permanente de legibilidad de poderes (Encargo 61).
// Comprueba:
//   1. Ningun shader de proyectiles falla al compilar.
//   2. Los 12 hechizos de src/data/spells.ts cumplen minimos de pantalla y contraste sobre:
//      - fondo claro de dia (vado_ceniza 12:00)
//      - fondo oscuro de noche (vado_ceniza 00:00)
//      - fondo nieve de dia (altar_helado 12:00)
//      - 1 enemigo calidad normal y 22 enemigos calidad automatica baja (calidad=0.72, calidadVfx=0.5)
//   3. Bajo 22 enemigos + calidad baja, Sela no pierde particulas por presupuesto compartido.
//   4. Dos hechizos distintos no se confunden (color medio y silueta distintos).
// Uso: PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/legible.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import path from 'path';

// --- UMBRALES CENTRALIZADOS ---
// Origen: medicion exacta (mismo cuadro con vs sin capas VFX, 640x360, diff max RGB > 12)
// sobre la mejor version anterior (prueba-27-dic, antes del error GLSL de a34b580 y del
// recorte de particulas de 44ba5e6). Falla si se aplica el estado de prueba-6.
const UMBRALES = {
  diffRgb: 12,
  // Minimo de pixeles cambiados (~50-60 % del pico de prueba-27-dic; storm_lash cadena
  // usa el piso de actual arreglado porque prueba-28-dic cambio oro a estela fina).
  minPx: {
    guard_break: 450,      // prueba-27-dic: 828..970 | prueba-6: 5..61
    ember: 1200,           // prueba-27-dic: 2714..3098 | prueba-6: 5..64
    inferno_wave: 4000,    // prueba-27-dic: 9761..10787 | prueba-6: 6..189
    shock_burst: 1500,     // prueba-27-dic: 4575..4886 | prueba-6: 2..49
    storm_lash: 35,        // prueba-27-dic: 308..958 | actual: 56..207 | prueba-6 (22 enem.): 13..25
    whirl: 18000,          // prueba-27-dic: 39727..47610
    mend: 6000,            // prueba-27-dic: 12765..13456
    frost_ring: 20000,     // prueba-27-dic: 48286..51686
    ice_wall: 22000,       // prueba-27-dic: 55530..59768
    crystal_judgment: 15000, // prueba-27-dic: 36271..39103
    night_veil: 6000,      // prueba-27-dic: 12586..13131
    abyssal_eclipse: 80000,  // prueba-27-dic: 157577..168288
  },
  // Minimo de ancho y alto del dibujo (% de pantalla) derivado de prueba-27-dic
  minW: {
    guard_break: 6, ember: 9, inferno_wave: 15, shock_burst: 10, storm_lash: 5,
    whirl: 35, mend: 20, frost_ring: 38, ice_wall: 40, crystal_judgment: 34, night_veil: 20, abyssal_eclipse: 85,
  },
  minH: {
    guard_break: 10, ember: 12, inferno_wave: 25, shock_burst: 12, storm_lash: 6,
    whirl: 45, mend: 25, frost_ring: 48, ice_wall: 52, crystal_judgment: 44, night_veil: 25, abyssal_eclipse: 85,
  },
  // Contraste medio minimo |ΔL| (0..255) derivado de prueba-27-dic (fondo claro, oscuro y nieve)
  minContraste: 9,
  // Particulas minimas emitidas por Sela con 22 enemigos y calidad baja (sin recorte).
  // Origen: valores completos de 1_normal en prueba-6/actual (prueba-6 bajaba a 1, 3, 4 con 22 enemigos).
  minParticulas22: {
    guard_break: 8, ember: 8, shock_burst: 8, inferno_wave: 24, storm_lash: 18,
    whirl: 26, mend: 26, frost_ring: 26, ice_wall: 26, crystal_judgment: 26, night_veil: 26, abyssal_eclipse: 26,
  },
  // Separacion minima entre dos hechizos distintos: o bien color medio (distancia RGB)
  // o bien silueta (1 - IoU en rejilla 32x18) deben superar el umbral.
  minDistColor: 20,
  minDistSilueta: 0.22,
  // Par preexistente desde prueba-27-dic (ambos son anillos cian de hielo:
  // frost_ring #72e0ee r=4.2 vs ice_wall #6ce4ff r=4.5). No se inventan colores nuevos.
  paresIgualesConocidos: ['frost_ring/ice_wall'],
};

const SPELL_WEAPON = {
  guard_break: 'weapon.cracked_sword',
  ember: 'weapon.cracked_sword',
  whirl: 'weapon.cracked_sword',
  mend: 'weapon.cracked_sword',
  storm_lash: 'weapon.vado_blade',
  shock_burst: 'weapon.quartz_dagger',
  crystal_judgment: 'weapon.quartz_dagger',
  inferno_wave: 'weapon.ash_greatsword',
  frost_ring: 'weapon.quartz_estoc',
  ice_wall: 'weapon.frost_fang',
  night_veil: 'weapon.night_verdict',
  abyssal_eclipse: 'weapon.night_verdict',
};
const SPELLS = Object.keys(SPELL_WEAPON);
// Instantes representativos de pico por tipo de hechizo (mantener < 60 s en total)
const SAMPLE_T = {
  guard_break: 0.15,
  ember: 0.30,
  inferno_wave: 0.22,
  shock_burst: 0.15,
  storm_lash: 0.10,
  whirl: 0.22,
  mend: 0.22,
  frost_ring: 0.22,
  ice_wall: 0.22,
  crystal_judgment: 0.22,
  night_veil: 0.22,
  abyssal_eclipse: 0.22,
};
const ESCENARIOS = [
  { id: 'claro_dia_1',    zone: 'vado_ceniza',  hora: 12, weather: 'clear', n: 1,  baja: false, x: 0, z: 5.5 },
  { id: 'oscuro_noche_1', zone: 'vado_ceniza',  hora: 0,  weather: 'clear', n: 1,  baja: false, x: 0, z: 5.5 },
  { id: 'nieve_dia_1',    zone: 'altar_helado', hora: 12, weather: 'snow',  n: 1,  baja: false, x: 0, z: 5.5 },
  { id: 'claro_dia_22b',  zone: 'vado_ceniza',  hora: 12, weather: 'clear', n: 22, baja: true,  x: 0, z: 5.5 },
];

const R = path.resolve(import.meta.dirname, '../..');
const rootDir = path.resolve(process.env.DIR_PRUEBA || R);
const pagina = process.env.PAGINA ?? '.pruebas/fija.html';
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 8850 + (process.pid % 120), PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', String(PW), '--bind', '127.0.0.1', '--directory', rootDir], { stdio: 'ignore' });
const ch = spawn('google-chrome', [
  '--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`,
  '--window-size=1280,720', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist',
  '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank',
], { stdio: 'ignore' });
registrarNavegador(ch);

const t0 = Date.now();
let id = 0, fallos = 0; const pend = {}, logs = [];
const ok = (titulo, bien, detalle = '') => {
  if (!bien) fallos++;
  console.log(`[${bien ? ' ok ' : 'FALLO'}] ${titulo}${detalle !== '' ? ' -> ' + detalle : ''}`);
};

try {
  let t; for (let i = 0; i < 100 && !t; i++) { await w(150); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type === 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (m, p = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method: m, params: p })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method === 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 220)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text)); return r.result.result?.value; };

  await c('Runtime.enable'); await c('Page.enable');
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await c('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      navigator.getGamepads = () => [];
      window.__STOP_LOOP = false;
      const _raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => (window.__STOP_LOOP ? 0 : _raf(cb));
      let _seed = 424242;
      window.__setSeed = (s) => { _seed = s >>> 0; };
      Math.random = () => {
        _seed = (_seed + 0x6D2B79F5) >>> 0;
        let x = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
        x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
        return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
      };
    `,
  });

  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${pagina}` });
  for (let i = 0; i < 150; i++) { await w(150); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 80 && await ev('game.state.screen') === 'title'; i++) await w(120);
  await w(250);

  // 1) Compilacion GLSL de proyectiles
  const shaderInfo = await ev(`(() => {
    window.__STOP_LOOP = true;
    const g = game.interno;
    g.renderer.debug.checkShaderErrors = true;
    const gl = g.renderer.getContext();
    g.screen = 'playing'; g.paused = false; g.closeMenu?.(false);
    g.hud.showTitle?.(false);
    for (const el of document.querySelectorAll('#hud,.hud,#anuncio,#zona-logo,#toast,.toast,#combo-guia,#boton-arte')) if (el) el.style.visibility = 'hidden';
    g.hud.toast = () => {}; g.spawnWorldFloatingText = () => {}; g.damageEnemy = () => {}; g.triggerHaptic = () => {};
    if (g.audio) { g.audio.suena = () => {}; g.audio.sfx = () => {}; }
    g.vfxParticles.emitAmbient = () => {}; g.vfxParticles.flash = () => {};
    if (g.vfxParticles.flashLight) g.vfxParticles.flashLight.intensity = 0;
    g.setNpcPatrullan?.(false);
    g.postfx?.setFilmGrain?.(0);

    // Forzar compilacion del shader de proyectiles y del relampago (A/B/C)
    g.spawnProjectileVfx(0, 0, 10, 0, 1, 2, 10, 'fire', undefined, 0xf27838, false, false);
    if (g.relampago) {
      const prevVar = g.relampago.variante;
      g.relampago.setVariante('A');
      g.relampago.lanzar(0, 0, [{ x: 3, z: 0 }, { x: 1, z: 2 }], 0xe8dc6b, g.camera, g.getStageSize().h);
      g.postfx.composer.render();
      g.relampago.setVariante('C');
      g.relampago.lanzar(0, 0, [{ x: 3, z: 0 }, { x: 1, z: 2 }], 0xe8dc6b, g.camera, g.getStageSize().h);
      g.postfx.composer.render();
      g.relampago.reset();
      g.relampago.setVariante(prevVar);
    } else {
      g.postfx.composer.render();
    }
    const progs = g.renderer.info.programs || [];
    const projFail = [];
    for (const p of progs) {
      if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) {
        const fl = p.fragmentShader ? (gl.getShaderInfoLog(p.fragmentShader) || '') : '';
        const src = p.fragmentShader ? (gl.getShaderSource(p.fragmentShader) || '') : '';
        if (/uForma|uTope|aDatos|aGiro/.test(src) || /'max'\s*:|'min'\s*:/.test(fl)) projFail.push(fl.trim().slice(0, 180));
      }
    }
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360;
    window.__MCV = cv; window.__MCTX = cv.getContext('2d', { willReadFrequently: true });
    window.__BASE_PR = g.renderer.getPixelRatio();
    window.__grab = () => { g.postfx.composer.render(); window.__MCTX.drawImage(g.renderer.domElement, 0, 0, 640, 360); return window.__MCTX.getImageData(0, 0, 640, 360).data; };
    return JSON.stringify({ projFail });
  })()`);
  const parsedShader = JSON.parse(shaderInfo);
  ok('shader de proyectiles compila sin errores GLSL', parsedShader.projFail.length === 0, parsedShader.projFail.join(' | '));

  // 2) Medicion por escenario y hechizo
  const firmas = {}; // en claro_dia_1 para comprobar que no se confunden
  for (const esc of ESCENARIOS) {
    await ev(`(() => {
      const g = game.interno;
      g.loadZone('${esc.zone}', ${esc.x}, ${esc.z});
      g.progress.hp = g.progress.maxHp;
      g.progress.worldTimeHours = ${esc.hora};
      g.weather = '${esc.weather}';
      g.stormActive = false;
      g.cameraDistancePercent = 100; g.smoothCamDist = 11.8;
      g.camFocusX = ${esc.x}; g.camFocusZ = ${esc.z}; g.camAlza = 0; g.camFachadaT = 0; g.camFachada = 0;
      g.updateQuartzStorm?.(0.016);
      g.stepSimulation(1/60);
      return true;
    })()`);

    let escFallos = [];
    for (const sp of SPELLS) {
      const wid = SPELL_WEAPON[sp];
      const tt = SAMPLE_T[sp];
      const res = JSON.parse(await ev(`(() => {
        const g = game.interno, vp = g.vfxParticles;
        const W = 640, H = 360, TH = ${UMBRALES.diffRgb};
        const clearVfx = () => {
          while (g.vfxList.length) { const v = g.vfxList.pop(); try { g.vfxGroup.remove(v.mesh); } catch {} }
          for (const p of vp.particles) { p.active = false; p.life = 0; if ('protegido' in p) p.protegido = false; }
          for (let i = 1; i < vp.positions.length; i += 3) vp.positions[i] = -99;
          if (vp.crystalPositions) for (let i = 1; i < vp.crystalPositions.length; i += 3) vp.crystalPositions[i] = -99;
          vp.geo.attributes.position.needsUpdate = true;
          if (vp.crystalGeo) vp.crystalGeo.attributes.position.needsUpdate = true;
          if ('aliveCount' in vp) vp.aliveCount = 0;
          vp.update(0);
          g.impactVfx?.reset?.();
        };
        window.__setSeed(424242);
        clearVfx();
        game.nivel(99);
        if (!g.progress.unlockedWeapons.includes('${wid}')) g.progress.unlockedWeapons.push('${wid}');
        game.equipa('${wid}');
        g.progress.atb = 4; g.progress.hp = g.progress.maxHp;
        g.playerGroup.position.set(${esc.x}, 0, ${esc.z});
        g.playerFacing.set(1, 0); g.rig.face(1, 0); g.rig.cancel?.();
        for (const e of [...g.enemies]) { try { (e.group || e.mesh)?.parent?.remove(e.group || e.mesh); } catch {} try { e.telegraphRing?.parent?.remove(e.telegraphRing); } catch {} e.dead = true; }
        g.enemies.length = 0;
        const N = ${esc.n};
        for (let i = 0; i < N; i++) {
          const ex = N === 1 ? ${sp === 'storm_lash' ? esc.x + 3.5 : esc.x - 4.2} : ${esc.x} + Math.cos((i / N) * Math.PI * 2) * (i < 6 ? 4.2 : 6.0);
          const ez = N === 1 ? ${esc.z} : ${esc.z} + Math.sin((i / N) * Math.PI * 2) * (i < 6 ? 4.2 : 6.0);
          g.spawnEnemy('lg_' + i, 'sabueso', ex, ez);
        }
        for (const e of g.enemies) { e.cooldown = 999; e.specialCooldown = 999; e.moveTimer = 999; }

        if (${esc.baja}) {
          g.calidad = 0.72; g.postfx.composer.setPixelRatio(window.__BASE_PR * 0.72);
          if (typeof g.ajustaCalidad === 'function') {
            vp.burst(2, 1, 9, 0x555555, 180, { speed: 0.01, upward: 0.01, gravity: 0.01, life: 4, spread: 0.4 });
            vp.burst(-2, 1, 9, 0x555555, 160, { speed: 0.01, upward: 0.01, gravity: 0.01, life: 4, spread: 0.4 });
            for (let k = 0; k < 6; k++) { g.calidadEspera = -1; g.msMedio = 28; g.ajustaCalidad(0.05); }
            g.calidad = 0.72; g.postfx.composer.setPixelRatio(window.__BASE_PR * 0.72);
            clearVfx();
          }
          vp.burst(2.5, 1, 10.5, 0x555555, 180, { speed: 0.01, upward: 0.01, gravity: 0.01, life: 4, spread: 0.4 });
          vp.burst(-2.5, 1, 10.5, 0x555555, 160, { speed: 0.01, upward: 0.01, gravity: 0.01, life: 4, spread: 0.4 });
        } else {
          g.calidad = 1.0; g.postfx.composer.setPixelRatio(window.__BASE_PR);
          if (typeof g.ajustaCalidad === 'function') {
            for (let k = 0; k < 6; k++) { g.calidadEspera = -99; g.msMedio = 10; g.ajustaCalidad(0.05); }
          }
        }
        const enemyMask = vp.particles.map((p) => p.active);
        g.stepSimulation(1/60);
        g.playerFacing.set(1, 0); g.rig.face(1, 0);
        const slot = g.progress.equippedSpells.indexOf('${sp}');
        const vivasPre = 'aliveCount' in vp ? vp.aliveCount : -1;
        g.castSpellSlot(slot);
        const vivasPost = 'aliveCount' in vp ? vp.aliveCount : -1;
        const steps = Math.round(${tt} * 60);
        for (let k = 0; k < steps; k++) g.stepSimulation(1/60);

        const withFx = new Uint8ClampedArray(window.__grab());
        const oldVg = g.vfxGroup.visible; g.vfxGroup.visible = false;
        const saved = [];
        for (let i = 0; i < vp.particles.length; i++) {
          if (!enemyMask[i] && vp.particles[i].active) {
            saved.push([i, vp.positions[i*3+1], vp.crystalPositions ? vp.crystalPositions[i*3+1] : -99]);
            vp.positions[i*3+1] = -99; if (vp.crystalPositions) vp.crystalPositions[i*3+1] = -99;
          }
        }
        if (saved.length) { vp.geo.attributes.position.needsUpdate = true; if (vp.crystalGeo) vp.crystalGeo.attributes.position.needsUpdate = true; }
        const withoutFx = window.__grab();
        g.vfxGroup.visible = oldVg;
        for (const [i, py, cpy] of saved) { vp.positions[i*3+1] = py; if (vp.crystalPositions) vp.crystalPositions[i*3+1] = cpy; }
        if (saved.length) { vp.geo.attributes.position.needsUpdate = true; if (vp.crystalGeo) vp.crystalGeo.attributes.position.needsUpdate = true; }

        let ch = 0, minX = W, maxX = -1, minY = H, maxY = -1, sumDL = 0, sR = 0, sG = 0, sB = 0;
        const grid = new Uint8Array(32 * 18);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          const md = Math.max(Math.abs(withFx[i]-withoutFx[i]), Math.abs(withFx[i+1]-withoutFx[i+1]), Math.abs(withFx[i+2]-withoutFx[i+2]));
          if (md > TH) {
            ch++;
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
            const l1 = 0.2126*withoutFx[i]+0.7152*withoutFx[i+1]+0.0722*withoutFx[i+2];
            const l2 = 0.2126*withFx[i]+0.7152*withFx[i+1]+0.0722*withFx[i+2];
            sumDL += Math.abs(l2 - l1);
            sR += withFx[i]; sG += withFx[i+1]; sB += withFx[i+2];
            grid[(y * 18 / H | 0) * 32 + (x * 32 / W | 0)] = 1;
          }
        }
        return JSON.stringify({
          px: ch,
          w: ch ? +((maxX-minX+1)/W*100).toFixed(1) : 0,
          h: ch ? +((maxY-minY+1)/H*100).toFixed(1) : 0,
          c: ch ? +(sumDL/ch).toFixed(1) : 0,
          rgb: ch ? [Math.round(sR/ch), Math.round(sG/ch), Math.round(sB/ch)] : [0,0,0],
          grid: Array.from(grid),
          vivasDelta: vivasPre >= 0 ? vivasPost - vivasPre : -1,
        });
      })()`));

      if (res.px < UMBRALES.minPx[sp]) escFallos.push(`${sp}: px=${res.px}<${UMBRALES.minPx[sp]}`);
      if (res.w < UMBRALES.minW[sp]) escFallos.push(`${sp}: w=${res.w}%<${UMBRALES.minW[sp]}%`);
      if (res.h < UMBRALES.minH[sp]) escFallos.push(`${sp}: h=${res.h}%<${UMBRALES.minH[sp]}%`);
      if (res.c < UMBRALES.minContraste) escFallos.push(`${sp}: c=${res.c}<${UMBRALES.minContraste}`);
      if (esc.n === 22 && res.vivasDelta >= 0 && res.vivasDelta < UMBRALES.minParticulas22[sp]) {
        escFallos.push(`${sp}: part=${res.vivasDelta}<${UMBRALES.minParticulas22[sp]}`);
      }
      if (esc.id === 'claro_dia_1') firmas[sp] = { rgb: res.rgb, grid: res.grid };
    }
    ok(`${esc.id} (${esc.zone}, h=${esc.hora}, n=${esc.n}${esc.baja ? ', calidad baja' : ''}): 12 hechizos legibles`, escFallos.length === 0, escFallos.slice(0, 6).join('; '));
  }

  // 3) No confusion entre pares de hechizos distintos (color medio o silueta distintos)
  const confusos = [];
  for (let i = 0; i < SPELLS.length; i++) {
    for (let j = i + 1; j < SPELLS.length; j++) {
      const a = SPELLS[i], b = SPELLS[j], fa = firmas[a], fb = firmas[b];
      if (!fa || !fb) continue;
      const dCol = Math.hypot(fa.rgb[0] - fb.rgb[0], fa.rgb[1] - fb.rgb[1], fa.rgb[2] - fb.rgb[2]);
      let inter = 0, uni = 0;
      for (let k = 0; k < fa.grid.length; k++) {
        if (fa.grid[k] && fb.grid[k]) inter++;
        if (fa.grid[k] || fb.grid[k]) uni++;
      }
      const dSil = uni ? 1 - inter / uni : 0;
      const par = `${a}/${b}`;
      if (UMBRALES.paresIgualesConocidos.includes(par)) continue;
      if (dCol < UMBRALES.minDistColor && dSil < UMBRALES.minDistSilueta) {
        confusos.push(`${par} (dCol=${dCol.toFixed(1)}, dSil=${dSil.toFixed(2)})`);
      }
    }
  }
  ok('pares de hechizos distinguibles (color medio o silueta)', confusos.length === 0, confusos.join('; '));

  // 4) Variantes de storm_lash (?relampago=A|B|C) medidas con el minimo de los otros poderes
  const OTROS = SPELLS.filter((s) => s !== 'storm_lash');
  const minOtros = {
    px: Math.min(...OTROS.map((s) => UMBRALES.minPx[s])),
    w: Math.min(...OTROS.map((s) => UMBRALES.minW[s])),
    h: Math.min(...OTROS.map((s) => UMBRALES.minH[s])),
    c: UMBRALES.minContraste,
    part: Math.min(...OTROS.map((s) => UMBRALES.minParticulas22[s])),
  };
  const VARIANTES = ['A', 'B', 'C'];
  const sampleT = { A: 0.12, B: 0.14, C: 0.14 };
  for (const v of VARIANTES) {
    const varFallos = [];
    const detalle = [];
    for (const esc of ESCENARIOS) {
      await ev(`(() => {
        const g = game.interno;
        g.loadZone('${esc.zone}', ${esc.x}, ${esc.z});
        g.progress.hp = g.progress.maxHp;
        g.progress.worldTimeHours = ${esc.hora};
        g.weather = '${esc.weather}';
        g.stormActive = false;
        g.cameraDistancePercent = 100; g.smoothCamDist = 11.8;
        g.camFocusX = ${esc.x}; g.camFocusZ = ${esc.z}; g.camAlza = 0; g.camFachadaT = 0; g.camFachada = 0;
        g.updateQuartzStorm?.(0.016);
        g.stepSimulation(1/60);
        return true;
      })()`);
      const res = JSON.parse(await ev(`(() => {
        const g = game.interno, vp = g.vfxParticles;
        const W = 640, H = 360, TH = ${UMBRALES.diffRgb};
        const clearVfx = () => {
          while (g.vfxList.length) { const x = g.vfxList.pop(); try { g.vfxGroup.remove(x.mesh); } catch {} }
          g.relampago?.reset?.();
          for (const p of vp.particles) { p.active = false; p.life = 0; if ('protegido' in p) p.protegido = false; }
          for (let i = 1; i < vp.positions.length; i += 3) vp.positions[i] = -99;
          if (vp.crystalPositions) for (let i = 1; i < vp.crystalPositions.length; i += 3) vp.crystalPositions[i] = -99;
          vp.geo.attributes.position.needsUpdate = true;
          if (vp.crystalGeo) vp.crystalGeo.attributes.position.needsUpdate = true;
          if ('aliveCount' in vp) vp.aliveCount = 0;
          vp.update(0);
          g.impactVfx?.reset?.();
        };
        window.__setSeed(424242);
        clearVfx();
        game.nivel(99);
        if (!g.progress.unlockedWeapons.includes('weapon.vado_blade')) g.progress.unlockedWeapons.push('weapon.vado_blade');
        game.equipa('weapon.vado_blade');
        g.progress.atb = 4; g.progress.hp = g.progress.maxHp;
        g.playerGroup.position.set(${esc.x}, 0, ${esc.z});
        g.playerFacing.set(1, 0); g.rig.face(1, 0); g.rig.cancel?.();
        for (const e of [...g.enemies]) { try { (e.group || e.mesh)?.parent?.remove(e.group || e.mesh); } catch {} try { e.telegraphRing?.parent?.remove(e.telegraphRing); } catch {} e.dead = true; }
        g.enemies.length = 0;
        const N = ${esc.n};
        for (let i = 0; i < N; i++) {
          const ex = N === 1 ? ${esc.x + 3.5} : ${esc.x} + Math.cos((i / N) * Math.PI * 2) * (i < 6 ? 4.2 : 6.0);
          const ez = N === 1 ? ${esc.z} : ${esc.z} + Math.sin((i / N) * Math.PI * 2) * (i < 6 ? 4.2 : 6.0);
          g.spawnEnemy('lgr_' + i, 'sabueso', ex, ez);
        }
        for (const e of g.enemies) { e.cooldown = 999; e.specialCooldown = 999; e.moveTimer = 999; }
        if (${esc.baja}) {
          g.calidad = 0.72; g.postfx.composer.setPixelRatio(window.__BASE_PR * 0.72);
          vp.burst(2.5, 1, 10.5, 0x555555, 180, { speed: 0.01, upward: 0.01, gravity: 0.01, life: 4, spread: 0.4 });
          vp.burst(-2.5, 1, 10.5, 0x555555, 160, { speed: 0.01, upward: 0.01, gravity: 0.01, life: 4, spread: 0.4 });
        } else {
          g.calidad = 1.0; g.postfx.composer.setPixelRatio(window.__BASE_PR);
        }
        const enemyMask = vp.particles.map((p) => p.active);
        g.stepSimulation(1/60);
        g.playerFacing.set(1, 0); g.rig.face(1, 0);
        g.relampago.setVariante('${v}');
        const slot = g.progress.equippedSpells.indexOf('storm_lash');
        const vivasPre = 'aliveCount' in vp ? vp.aliveCount : -1;
        g.castSpellSlot(slot);
        const vivasPost = 'aliveCount' in vp ? vp.aliveCount : -1;
        const steps = Math.round(${sampleT[v]} * 60);
        for (let k = 0; k < steps; k++) g.stepSimulation(1/60);
        const withFx = new Uint8ClampedArray(window.__grab());
        const oldVg = g.vfxGroup.visible; g.vfxGroup.visible = false;
        const saved = [];
        for (let i = 0; i < vp.particles.length; i++) {
          if (!enemyMask[i] && vp.particles[i].active) {
            saved.push([i, vp.positions[i*3+1], vp.crystalPositions ? vp.crystalPositions[i*3+1] : -99]);
            vp.positions[i*3+1] = -99; if (vp.crystalPositions) vp.crystalPositions[i*3+1] = -99;
          }
        }
        if (saved.length) { vp.geo.attributes.position.needsUpdate = true; if (vp.crystalGeo) vp.crystalGeo.attributes.position.needsUpdate = true; }
        const withoutFx = window.__grab();
        g.vfxGroup.visible = oldVg;
        for (const [i, py, cpy] of saved) { vp.positions[i*3+1] = py; if (vp.crystalPositions) vp.crystalPositions[i*3+1] = cpy; }
        if (saved.length) { vp.geo.attributes.position.needsUpdate = true; if (vp.crystalGeo) vp.crystalGeo.attributes.position.needsUpdate = true; }
        g.relampago.reset();
        g.relampago.setVariante(null);
        let ch = 0, minX = W, maxX = -1, minY = H, maxY = -1, sumDL = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          const md = Math.max(Math.abs(withFx[i]-withoutFx[i]), Math.abs(withFx[i+1]-withoutFx[i+1]), Math.abs(withFx[i+2]-withoutFx[i+2]));
          if (md > TH) {
            ch++;
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
            const l1 = 0.2126*withoutFx[i]+0.7152*withoutFx[i+1]+0.0722*withoutFx[i+2];
            const l2 = 0.2126*withFx[i]+0.7152*withFx[i+1]+0.0722*withFx[i+2];
            sumDL += Math.abs(l2 - l1);
          }
        }
        return JSON.stringify({
          px: ch,
          w: ch ? +((maxX-minX+1)/W*100).toFixed(1) : 0,
          h: ch ? +((maxY-minY+1)/H*100).toFixed(1) : 0,
          c: ch ? +(sumDL/ch).toFixed(1) : 0,
          part: vivasPre >= 0 ? vivasPost - vivasPre : -1,
        });
      })()`));
      detalle.push(`${esc.id}:${res.px}px/${res.w}x${res.h}%/c${res.c}/+${res.part}`);
      if (res.px < minOtros.px) varFallos.push(`${esc.id}: px=${res.px}<${minOtros.px}`);
      if (res.w < minOtros.w) varFallos.push(`${esc.id}: w=${res.w}%<${minOtros.w}%`);
      if (res.h < minOtros.h) varFallos.push(`${esc.id}: h=${res.h}%<${minOtros.h}%`);
      if (res.c < minOtros.c) varFallos.push(`${esc.id}: c=${res.c}<${minOtros.c}`);
      if (esc.n === 22 && res.part >= 0 && res.part < minOtros.part) varFallos.push(`${esc.id}: part=${res.part}<${minOtros.part}`);
    }
    ok(`storm_lash variante ${v} >= minimo otros poderes (${minOtros.px}px, ${minOtros.w}x${minOtros.h}%, c>=${minOtros.c}, part>=${minOtros.part})`, varFallos.length === 0, varFallos.length ? varFallos.join('; ') : detalle.join(' | '));
  }

  const seg = ((Date.now() - t0) / 1000).toFixed(1);
  ok(`duracion de la prueba < 60 s`, Number(seg) < 60, `${seg} s`);
  ok('sin errores en consola', logs.length === 0, logs.slice(0, 3).join(' | '));
  console.log(`\nRESUMEN legible: ${fallos === 0 ? 'TODO BIEN' : fallos + ' FALLOS'} (${seg} s)`);
} finally {
  srv.kill(); ch.kill(); limpiarPerfil(perfil);
  process.exitCode = fallos ? 1 : 0;
}
