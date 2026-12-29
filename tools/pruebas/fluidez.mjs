// Sonda de fluidez y perfilado para Juramento de Cuarzo
// Uso:
//   node --experimental-websocket tools/pruebas/fluidez.mjs [opciones]
// Opciones:
//   --res=1600x900|1920x1080   Resolucion del viewport (por defecto 1600x900)
//   --libre                    Sin tope de FPS (--disable-frame-rate-limit --disable-gpu-vsync)
//   --reps=3                   Repeticiones por escena (mediana, por defecto 3)
//   --ms=2000                  Duracion de cada muestra en ms (por defecto 2000)
//   --escenas=todas            Grupos o escenas: todas,zonas,grupo,jefes,clima,cambio,fuga,primero o nombres concretos
//   --pagina=.pruebas/fija.html  Pagina a cargar (por defecto .pruebas/fija.html si existe)
//   --salida=.pruebas/noche/base.json  Guarda resultado JSON
//   --calidad-dinamica         No bloquea ajustaCalidad (por defecto se mide a calidad=1.0)
//   --fotos=dir                Captura vistas fijas deterministas en dir
//   --compara=dirA,dirB        Compara PNGs de dirA y dirB pixel a pixel
//   --perfil=escena            Perfila CPU (CDP Profiler) en una escena concreta
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const R = path.resolve(import.meta.dirname, '../..');
const O = path.join(R, '.pruebas');
const w = (ms) => new Promise((r) => setTimeout(r, ms));

// Parseo de argumentos
const args = {};
for (const a of process.argv.slice(2)) {
  if (a.startsWith('--')) {
    const eq = a.indexOf('=');
    if (eq === -1) args[a.slice(2)] = true;
    else args[a.slice(2, eq)] = a.slice(eq + 1);
  }
}

const [VW, VH] = String(args.res || '1600x900').split('x').map(Number);
const LIBRE = Boolean(args.libre || process.env.LIBRE);
const REPS = Math.max(1, Number(args.reps ?? 3));
const MUESTRA_MS = Math.max(400, Number(args.ms ?? 2000));
const CALIDAD_DIN = Boolean(args['calidad-dinamica']);
const PAGINA = args.pagina ?? process.env.PAGINA ?? (fs.existsSync(path.join(O, 'fija.html')) ? '.pruebas/fija.html' : 'index.html');

// Todas las zonas y sus coordenadas seguras de entrada
const ZONAS = [
  ['vado_ceniza', 0, 5.5],
  ['prados_ceniza', 0, 6],
  ['sendero_molino', -4, 2],
  ['vega_cuarzo', 0, 8],
  ['sima_cuarzo', 6, 4],
  ['alto_sello', 0, 4],
  ['cripta_ceniza', 4, 3],
  ['capilla_escarcha', 0, 4],
  ['claustro_juicio', 0, 4],
  ['minas_cuarzo', 0.5, 14.5],
  ['cumbres_heladas', 0.5, 14.5],
  ['bosque_petrificado', 0, -13],
  ['marisma_sal', 13, 0],
];

const JEFES = [
  ['vega_cuarzo', -2, 1.5, 'weapon.sun_edge'],
  ['sima_cuarzo', -7, 2.5, 'weapon.frost_fang'],
  ['alto_sello', -2.4, 2.0, 'weapon.night_verdict'],
];

const VISTAS_FIJAS = [
  ['vado_ceniza', 0, 5.5, 11.5, 'despejado'],
  ['prados_ceniza', 0, 6, 11.5, 'despejado'],
  ['vega_cuarzo', 0, 8, 11.5, 'despejado'],
  ['sima_cuarzo', 6, 4, 11.5, 'despejado'],
  ['alto_sello', 0, 4, 11.5, 'despejado'],
  ['cripta_ceniza', 4, 3, 11.5, 'despejado'],
  ['minas_cuarzo', 0.5, 14.5, 11.5, 'despejado'],
  ['cumbres_heladas', 0.5, 14.5, 11.5, 'despejado'],
  ['bosque_petrificado', 0, -13, 11.5, 'despejado'],
  ['marisma_sal', 13, 0, 11.5, 'despejado'],
];

// Estadisticas
function pct(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * p));
  return sorted[idx];
}
function med(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function r2(n) { return Math.round(n * 100) / 100; }
function r1(n) { return Math.round(n * 10) / 10; }

function resumeMuestra(raw) {
  const f = [...raw.frames].sort((a, b) => a - b);
  const sim = [...raw.sim].sort((a, b) => a - b);
  const draw = [...raw.draw].sort((a, b) => a - b);
  const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  const avgMs = mean(f);
  const over25 = f.filter((x) => x > 25).length;
  return {
    n: f.length,
    fps: avgMs > 0 ? r1(1000 / avgMs) : 0,
    avgMs: r2(avgMs),
    p95Ms: r2(pct(f, 0.95)),
    p99Ms: r2(pct(f, 0.99)),
    maxMs: r2(f[f.length - 1] ?? 0),
    over25,
    over25Pct: f.length ? r1((over25 / f.length) * 100) : 0,
    simAvgMs: r2(mean(sim)),
    simP95Ms: r2(pct(sim, 0.95)),
    simMaxMs: r2(sim[sim.length - 1] ?? 0),
    drawAvgMs: r2(mean(draw)),
    drawP95Ms: r2(pct(draw, 0.95)),
    drawMaxMs: r2(draw[draw.length - 1] ?? 0),
    calls: Math.round(raw.calls ?? 0),
    sceneCalls: Math.round(raw.sceneCalls ?? 0),
    triangles: Math.round(raw.triangles ?? 0),
    sceneTriangles: Math.round(raw.sceneTriangles ?? 0),
    programs: Math.round(raw.programs ?? 0),
    textures: Math.round(raw.textures ?? 0),
    geometries: Math.round(raw.geometries ?? 0),
    jsHeapMB: r2(raw.jsHeapMB ?? 0),
    calidad: r2(raw.calidad ?? 1),
  };
}

function medianaMuestras(lista) {
  if (lista.length === 1) return lista[0];
  const keys = Object.keys(lista[0]);
  const out = {};
  for (const k of keys) {
    if (typeof lista[0][k] === 'number') {
      const m = med(lista.map((x) => x[k]));
      out[k] = Number.isInteger(lista[0][k]) && ['n', 'over25', 'calls', 'sceneCalls', 'triangles', 'sceneTriangles', 'programs', 'textures', 'geometries'].includes(k)
        ? Math.round(m)
        : r2(m);
    } else {
      out[k] = lista[0][k];
    }
  }
  out.reps = lista.length;
  return out;
}

// Decodificador PNG minimo (RGB/RGBA 8-bit sin entrelazar) para comparar capturas sin dependencias
function leePng(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('No es PNG: ' + filePath);
  let pos = 8, width = 0, height = 0, bitDepth = 0, colorType = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    pos += 12 + len;
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') break;
  }
  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`PNG no soportado (${bitDepth}b tipo ${colorType}): ${filePath}`);
  }
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const out = Buffer.alloc(height * stride);
  const paeth = (a, b, c) => {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const v = raw[src + x];
      const a = x >= bpp ? out[dst + x - bpp] : 0;
      const b = y > 0 ? out[dst - stride + x] : 0;
      const c = x >= bpp && y > 0 ? out[dst - stride + x - bpp] : 0;
      let r = v;
      if (f === 1) r = (v + a) & 255;
      else if (f === 2) r = (v + b) & 255;
      else if (f === 3) r = (v + ((a + b) >> 1)) & 255;
      else if (f === 4) r = (v + paeth(a, b, c)) & 255;
      out[dst + x] = r;
    }
  }
  return { width, height, bpp, data: out };
}

function comparaDirs(dirA, dirB) {
  const files = fs.readdirSync(dirA).filter((f) => f.endsWith('.png')).sort();
  const res = [];
  for (const f of files) {
    const pA = path.join(dirA, f), pB = path.join(dirB, f);
    if (!fs.existsSync(pB)) { console.log('FALTA', f); continue; }
    const a = leePng(pA), b = leePng(pB);
    if (a.width !== b.width || a.height !== b.height) {
      console.log('TAMANO DISTINTO', f, `${a.width}x${a.height}`, `${b.width}x${b.height}`);
      continue;
    }
    const nPix = a.width * a.height;
    let diffPix = 0, diffStrong = 0, sumAbs = 0, maxDiff = 0;
    for (let i = 0; i < nPix; i++) {
      const ia = i * a.bpp, ib = i * b.bpp;
      const dr = Math.abs(a.data[ia] - b.data[ib]);
      const dg = Math.abs(a.data[ia + 1] - b.data[ib + 1]);
      const db = Math.abs(a.data[ia + 2] - b.data[ib + 2]);
      const m = Math.max(dr, dg, db);
      sumAbs += (dr + dg + db) / 3;
      if (m > maxDiff) maxDiff = m;
      if (m > 2) diffPix++;
      if (m > 12) diffStrong++;
    }
    const row = {
      vista: f.replace(/\.png$/, ''),
      mae: r2(sumAbs / nPix),
      maxDiff,
      pctDiffGt2: r2((diffPix / nPix) * 100),
      pctDiffGt12: r2((diffStrong / nPix) * 100),
    };
    res.push(row);
    console.log(
      row.vista.padEnd(22),
      `MAE=${String(row.mae).padStart(5)}`,
      `max=${String(row.maxDiff).padStart(3)}`,
      `>2=${String(row.pctDiffGt2).padStart(6)}%`,
      `>12=${String(row.pctDiffGt12).padStart(6)}%`
    );
  }
  return res;
}

if (args.compara) {
  const [dA, dB] = String(args.compara).split(',');
  comparaDirs(path.resolve(R, dA), path.resolve(R, dB));
  process.exit(0);
}

// Lanza servidor HTTP local y un unico Chrome por sesion
async function conSesion(fn, opts = {}) {
  const pw = 8750 + ((process.pid + Math.floor(Math.random() * 150)) % 180);
  const pd = pw + 300;
  const perfil = crearPerfil();
  const srv = spawn('python3', ['-I', '-m', 'http.server', String(pw), '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
  const chromeArgs = [
    '--headless=new',
    `--remote-debugging-port=${pd}`,
    `--user-data-dir=${perfil}`,
    `--window-size=${VW},${VH + 143}`,
    '--mute-audio',
    '--no-first-run',
    '--ignore-gpu-blocklist',
    '--use-angle=gl',
    '--enable-precise-memory-info',
    ...(opts.libre ?? LIBRE ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1',
    'about:blank',
  ];
  const ch = spawn('google-chrome', chromeArgs, { stdio: 'ignore' });
registrarNavegador(ch);
  let id = 0;
  const pend = {};
  const errores = [];
  let ws;
  try {
    let t;
    for (let i = 0; i < 100 && !t; i++) {
      await w(150);
      try {
        t = (await (await fetch(`http://127.0.0.1:${pd}/json`)).json()).find((x) => x.type === 'page');
      } catch {}
    }
    if (!t) throw new Error('Chrome CDP no respondio');
    ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    const c = (method, params = {}) => new Promise((r) => {
      pend[++id] = r;
      ws.send(JSON.stringify({ id, method, params }));
    });
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id) pend[d.id]?.(d);
      else if (d.method === 'Runtime.exceptionThrown') {
        errores.push(d.params.exceptionDetails.exception?.description?.slice(0, 240));
      }
    };
    const ev = async (expression) => {
      const r = await c('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails) {
        throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
      }
      return r.result?.result?.value;
    };
    await c('Runtime.enable');
    await c('Page.enable');
    await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
    await c('Network.enable');
    await c('Network.setCacheDisabled', { cacheDisabled: true });
    await c('Page.navigate', { url: `http://127.0.0.1:${pw}/${PAGINA}` });

    // Ajusta el tamano real de la ventana para que el viewport sea exactamente VW x VH sin usar Emulation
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

    for (let i = 0; i < 80; i++) {
      await w(200);
      if (await ev(`!!window.game&&[...document.querySelectorAll('button')].some(b=>b.offsetParent&&/nuev|comenz|empez|inici|jugar/i.test(b.innerText))`)) break;
    }
    await ev(`[...document.querySelectorAll('button')].filter(b=>b.offsetParent).find(b=>/nuev|comenz|empez|inici|jugar/i.test(b.innerText))?.click()`);
    for (let i = 0; i < 60; i++) {
      await w(150);
      if (await ev(`window.game?.state?.screen==='playing'`)) break;
    }
    // Cierra posible dialogo inicial con Enter si lo hay
    await c('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 });
    await w(40);
    await c('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 });
    await w(300);

    // Instala instrumentacion de tiempos y renderer.info
    await ev(`(() => {
      const g = window.game.interno;
      if (${!CALIDAD_DIN}) {
        g.ajustaCalidad = () => {};
        g.calidad = 1;
        g.postfx.composer.setPixelRatio(g.renderer.getPixelRatio());
      }
      const F = window.__FLUID = {
        rec: false,
        lastT: 0,
        frames: [],
        sim: [],
        draw: [],
        calls: 0,
        sceneCalls: 0,
        triangles: 0,
        sceneTriangles: 0,
        programs: 0,
        textures: 0,
        geometries: 0,
        start() {
          this.frames = []; this.sim = []; this.draw = [];
          this.lastT = 0; this.rec = true;
        },
        stop() {
          this.rec = false;
          const mem = performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0;
          return {
            frames: this.frames,
            sim: this.sim,
            draw: this.draw,
            calls: this.calls,
            sceneCalls: this.sceneCalls,
            triangles: this.triangles,
            sceneTriangles: this.sceneTriangles,
            programs: this.programs,
            textures: this.textures,
            geometries: this.geometries,
            jsHeapMB: mem,
            calidad: g.calidad,
          };
        },
        info() {
          const r = g.renderer.info;
          const gl = g.renderer.getContext();
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const mem = performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0;
          return {
            calls: this.calls,
            sceneCalls: this.sceneCalls,
            triangles: this.triangles,
            sceneTriangles: this.sceneTriangles,
            programs: r.programs ? r.programs.length : 0,
            textures: r.memory.textures,
            geometries: r.memory.geometries,
            jsHeapMB: mem,
            calidad: g.calidad,
            w: g.renderer.domElement.width,
            h: g.renderer.domElement.height,
            iw: window.innerWidth,
            ih: window.innerHeight,
            gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
          };
        },
      };
      const origStep = g.stepSimulation.bind(g);
      g.stepSimulation = function(dt) {
        const t0 = performance.now();
        origStep(dt);
        const ms = performance.now() - t0;
        if (F.rec) F.sim.push(ms);
      };
      const renderPass = g.postfx.composer.passes[0];
      const origRP = renderPass.render.bind(renderPass);
      renderPass.render = function(...a) {
        origRP(...a);
        if (F.rec) {
          F.sceneCalls = g.renderer.info.render.calls;
          F.sceneTriangles = g.renderer.info.render.triangles;
        }
      };
      const origRender = g.postfx.composer.render.bind(g.postfx.composer);
      g.postfx.composer.render = function(...a) {
        const now = performance.now();
        if (F.rec) {
          if (F.lastT > 0) F.frames.push(now - F.lastT);
          F.lastT = now;
          g.renderer.info.autoReset = false;
          g.renderer.info.reset();
        }
        const t0 = performance.now();
        origRender(...a);
        const ms = performance.now() - t0;
        if (F.rec) {
          F.draw.push(ms);
          F.calls = g.renderer.info.render.calls;
          F.triangles = g.renderer.info.render.triangles;
          F.programs = g.renderer.info.programs ? g.renderer.info.programs.length : 0;
          F.textures = g.renderer.info.memory.textures;
          F.geometries = g.renderer.info.memory.geometries;
          g.renderer.info.autoReset = true;
        }
      };
      return 1;
    })()`);

    return await fn({ c, ev, errores });
  } finally {
    try { ws?.close(); } catch {}
    try { ch.kill('SIGKILL'); } catch {}
    try { srv.kill('SIGKILL'); } catch {}
    await w(150);
    limpiarPerfil();
  }
}

async function mideVentana(ev, ms = MUESTRA_MS, settleMs = 700) {
  if (settleMs > 0) await w(settleMs);
  await ev(`new Promise(r => { let n = 0; const f = () => (++n >= 8 ? r(1) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
  await ev('__FLUID.start()');
  await w(ms);
  const raw = await ev('__FLUID.stop()');
  return resumeMuestra(raw);
}

// Preparadores de escenas dentro de una sesion
async function preparaZona(ev, z, x, zz, opts = {}) {
  await ev(`(() => {
    const g = window.game.interno;
    g.progress.hp = g.progress.maxHp;
    g.timeScale = 1;
    window.game.teleport('${z}', ${x}, ${zz});
    g.progress.worldTimeHours = ${opts.hora ?? 11.5};
    g.stormClock = ${opts.stormClock ?? 0};
    g.weather = '${opts.weather ?? 'despejado'}';
    g.updateQuartzStorm(0.016);
    g.hud.dismissAcquisitionPopup?.();
  })()`);
}

async function preparaGrupo6(ev) {
  await ev(`(() => {
    const g = window.game.interno;
    window.game.teleport('prados_ceniza', 0, 6);
    for (const e of g.enemies) { e.statusParticles?.dispose(); e.bicho?.rig.dispose(); g.scene.remove(e.group); }
    g.enemies = [];
    g.progress.hp = g.progress.maxHp;
    g.progress.worldTimeHours = 11.5;
    g.weather = 'despejado';
    g.stormClock = 0;
    const kinds = ['sabueso', 'errante', 'acolito', 'sabueso', 'errante', 'acolito'];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.spawnEnemy('g6_' + i, kinds[i], Math.cos(a) * 2.8, 6 + Math.sin(a) * 2.4);
      const e = g.enemies[g.enemies.length - 1];
      e.hp = e.maxHp = 99999;
      e.cooldown = 0.2 * (i % 3);
    }
    clearInterval(window.__G6INT);
    window.__G6INT = setInterval(() => {
      g.progress.hp = g.progress.maxHp;
      g.weather = 'despejado';
      g.stormClock = 0;
      if (g.attackCooldown <= 0) g.golpea(Math.random() < 0.7 ? 'd' : 'f');
    }, 180);
  })()`);
}

async function limpiaIntervalos(ev) {
  await ev(`clearInterval(window.__G6INT); clearInterval(window.__JINT);`);
}

async function preparaJefe(ev, zone, x, z, weapon, fase) {
  await ev(`(() => {
    const g = window.game.interno;
    clearInterval(window.__JINT);
    window.game.combate('${zone}', ${x}, ${z});
    window.game.equipa('${weapon}');
    window.game.debugBoss(${fase});
    g.progress.hp = g.progress.maxHp;
    g.progress.atb = 4;
    g.arteCd = 0;
    const b = g.getActiveBoss();
    if (b) { b.hp = b.maxHp = 999999; }
    // Sela mirando al jefe y lanzando arte legendario + golpes
    if (b) {
      const dx = b.x - g.playerGroup.position.x, dz = b.z - g.playerGroup.position.z;
      const d = Math.hypot(dx, dz) || 1;
      g.playerFacing.set(dx / d, dz / d);
    }
    let paso = 0;
    window.__JINT = setInterval(() => {
      g.progress.hp = g.progress.maxHp;
      g.progress.atb = 4;
      const b = g.getActiveBoss();
      if (b) {
        b.hp = b.maxHp;
        const dx = b.x - g.playerGroup.position.x, dz = b.z - g.playerGroup.position.z;
        const d = Math.hypot(dx, dz) || 1;
        g.playerFacing.set(dx / d, dz / d);
      }
      if (paso === 0) { g.arteCd = 0; g.shieldCooldownTimer = 0; g.arteLegendario(); }
      else if (g.attackCooldown <= 0) g.golpea(paso % 3 === 0 ? 'f' : 'd');
      paso++;
    }, 240);
  })()`);
}

// Modo --fotos: vistas fijas deterministas con tiempo congelado
if (args.fotos) {
  const dir = path.resolve(R, String(args.fotos));
  fs.mkdirSync(dir, { recursive: true });
  await conSesion(async ({ c, ev }) => {
    for (const [z, x, zz, hora, clima] of VISTAS_FIJAS) {
      await ev(`(() => {
        const g = window.game.interno;
        g.paused = true;
        g.progress.mazmorras = [];
        g.progress.bossesDefeated = { centinela: false, maren: false, rey_ciego: false };
        window.game.teleport('${z}', ${x}, ${zz});
        g.progress.worldTimeHours = ${hora};
        g.stormClock = 0;
        g.weather = '${clima}';
        g.timeScale = 0;
        for (const e of g.enemies) { e.arch = { ...e.arch, aggroRange: 0 }; }
        g.updateQuartzStorm(0);
        g.hud.dismissAcquisitionPopup?.();
        const tb = document.getElementById('toast-banner');
        if (tb) tb.style.display = 'none';
        g.postfx.composer.render();
      })()`);
      await w(250);
      await ev(`window.game.interno.postfx.composer.render()`);
      await w(80);
      const shot = await c('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(dir, `${z}.png`), Buffer.from(shot.result.data, 'base64'));
      console.log('foto', z, 'guardada');
    }
  }, { libre: false });
  process.exit(0);
}

// Modo --perfil=escena: perfilado CPU con CDP Profiler
if (args.perfil) {
  const esc = String(args.perfil);
  await conSesion(async ({ c, ev }) => {
    if (esc === 'grupo6') await preparaGrupo6(ev);
    else if (esc.startsWith('jefe_')) {
      const [, zKey, fStr] = esc.split('_');
      const j = JEFES.find((q) => q[0].startsWith(zKey)) || JEFES[0];
      await preparaJefe(ev, j[0], j[1], j[2], j[3], Number(fStr || 3));
    } else {
      const z = ZONAS.find((q) => q[0] === esc) || ['prados_ceniza', 0, 6];
      await preparaZona(ev, z[0], z[1], z[2]);
    }
    await w(700);
    await c('Profiler.enable');
    await c('Profiler.setSamplingInterval', { interval: 200 });
    await c('Profiler.start');
    await ev('__FLUID.start()');
    await w(3000);
    const raw = await ev('__FLUID.stop()');
    const prof = (await c('Profiler.stop')).result.profile;
    await limpiaIntervalos(ev);
    const m = resumeMuestra(raw);
    console.log('PERFIL', esc, `${VW}x${VH}`, LIBRE ? 'LIBRE' : 'TOPE', JSON.stringify(m));

    // Agrega tiempo propio (self) por funcion
    const nodes = new Map(prof.nodes.map((n) => [n.id, n]));
    const selfHits = new Map();
    let totalHits = 0;
    for (const id of prof.samples || []) {
      totalHits++;
      selfHits.set(id, (selfHits.get(id) || 0) + 1);
    }
    const byFn = new Map();
    for (const [id, hits] of selfHits) {
      const cf = nodes.get(id)?.callFrame;
      if (!cf) continue;
      const name = `${cf.functionName || '(anon)'} @ ${(cf.url || '').split('/').pop()}:${cf.lineNumber + 1}`;
      byFn.set(name, (byFn.get(name) || 0) + hits);
    }
    const top = [...byFn.entries()].sort((a, b) => b[1] - a[1]).slice(0, 28);
    console.log('\nTop funciones CPU (self samples):');
    for (const [name, hits] of top) {
      console.log(`  ${((hits / Math.max(1, totalHits)) * 100).toFixed(2).padStart(6)}%  (${String(hits).padStart(5)})  ${name}`);
    }
  });
  process.exit(0);
}

// Seleccion de escenas
const filtro = String(args.escenas || 'todas').split(',').map((s) => s.trim()).filter(Boolean);
const quiere = (grupo, nombre) => filtro.includes('todas') || filtro.includes(grupo) || (nombre && filtro.includes(nombre));

// Lista de escenas regulares (se ejecutan en rondas intercaladas)
const plan = [];
for (const [z, x, zz] of ZONAS) {
  if (quiere('zonas', z)) plan.push({ key: z, tipo: 'zona', z, x, zz });
}
if (quiere('grupo', 'grupo6')) plan.push({ key: 'grupo6', tipo: 'grupo6' });
for (const [z, x, zz, arma] of JEFES) {
  for (const fase of [1, 2, 3]) {
    const key = `jefe_${z.split('_')[0]}_f${fase}`;
    if (quiere('jefes', key)) plan.push({ key, tipo: 'jefe', z, x, zz, arma, fase });
  }
}
const CLIMAS = [
  ['prados_lluvia', 'prados_ceniza', 0, 6, { hora: 11.5, weather: 'lluvia', stormClock: 35 }],
  ['prados_tormenta', 'prados_ceniza', 0, 6, { hora: 11.5, weather: 'tormenta', stormClock: 50 }],
  ['prados_noche', 'prados_ceniza', 0, 6, { hora: 23.0, weather: 'despejado', stormClock: 0 }],
  ['vado_lluvia_noche', 'vado_ceniza', 0, 5.5, { hora: 23.0, weather: 'lluvia', stormClock: 26 }],
];
for (const [key, z, x, zz, opts] of CLIMAS) {
  if (quiere('clima', key)) plan.push({ key, tipo: 'clima', z, x, zz, opts });
}

const resultado = {
  meta: {
    fecha: new Date().toISOString(),
    res: `${VW}x${VH}`,
    modo: LIBRE ? 'sin_tope' : 'con_tope',
    reps: REPS,
    muestraMs: MUESTRA_MS,
    pagina: PAGINA,
    calidadDinamica: CALIDAD_DIN,
  },
  escenas: {},
  eventos: {},
  cambioZona: null,
  fuga20: null,
};

// 1. Escenas regulares + cambio de zona + fuga20 en una sesion
if (plan.length || quiere('cambio', 'cambio_zona') || quiere('fuga', 'fuga20')) {
  const muestras = Object.fromEntries(plan.map((p) => [p.key, []]));
  const cambios = [];

  await conSesion(async ({ c, ev }) => {
    const info0 = await ev('__FLUID.info()');
    resultado.meta.canvas = `${info0.w}x${info0.h}`;
    resultado.meta.viewport = `${info0.iw}x${info0.ih}`;
    resultado.meta.gpu = info0.gpu;

    // Repeticiones intercaladas: ronda 0..REPS-1 recorre todas las escenas
    for (let rep = 0; rep < REPS; rep++) {
      for (const item of plan) {
        if (item.tipo === 'zona') {
          await preparaZona(ev, item.z, item.x, item.zz);
        } else if (item.tipo === 'clima') {
          await preparaZona(ev, item.z, item.x, item.zz, item.opts);
        } else if (item.tipo === 'grupo6') {
          await preparaGrupo6(ev);
        } else if (item.tipo === 'jefe') {
          await preparaJefe(ev, item.z, item.x, item.zz, item.arma, item.fase);
        }
        const m = await mideVentana(ev, MUESTRA_MS, 550);
        if (item.tipo === 'grupo6' || item.tipo === 'jefe') await limpiaIntervalos(ev);
        muestras[item.key].push(m);
      }

      if (quiere('cambio', 'cambio_zona')) {
        const ruta = [
          ['vado_ceniza', 0, 5.5],
          ['prados_ceniza', 0, 6],
          ['vega_cuarzo', 0, 8],
          ['minas_cuarzo', 0.5, 14.5],
          ['cumbres_heladas', 0.5, 14.5],
          ['bosque_petrificado', 0, -13],
          ['marisma_sal', 13, 0],
          ['cripta_ceniza', 4, 3],
        ];
        const picos = [];
        for (const [z, x, zz] of ruta) {
          await ev('__FLUID.start()');
          const loadMs = await ev(`(() => { const t0 = performance.now(); window.game.teleport('${z}', ${x}, ${zz}); return performance.now() - t0; })()`);
          await w(450);
          const raw = await ev('__FLUID.stop()');
          const m = resumeMuestra(raw);
          picos.push({ zona: z, loadMs: r2(loadMs), maxMs: m.maxMs, drawMaxMs: m.drawMaxMs, simMaxMs: m.simMaxMs });
        }
        cambios.push(picos);
      }
    }

    // 20 cambios de zona seguidos para detectar fugas
    if (quiere('fuga', 'fuga20')) {
      const secuencia = [
        'vado_ceniza', 'prados_ceniza', 'sendero_molino', 'vega_cuarzo', 'sima_cuarzo',
        'alto_sello', 'cripta_ceniza', 'capilla_escarcha', 'claustro_juicio', 'minas_cuarzo',
        'cumbres_heladas', 'bosque_petrificado', 'marisma_sal', 'vado_ceniza', 'prados_ceniza',
        'vega_cuarzo', 'minas_cuarzo', 'cumbres_heladas', 'bosque_petrificado', 'marisma_sal',
      ];
      // Calentamiento inicial en vado_ceniza
      await c('HeapProfiler.enable');
      await preparaZona(ev, 'vado_ceniza', 0, 5.5);
      await w(350);
      await c('HeapProfiler.collectGarbage');
      await w(100);
      const hitos = [];
      const snap = async (paso, zona) => {
        await c('HeapProfiler.collectGarbage');
        await w(80);
        const i = await ev('__FLUID.info()');
        hitos.push({ paso, zona, geometries: i.geometries, textures: i.textures, programs: i.programs, jsHeapMB: r2(i.jsHeapMB) });
      };
      await snap(0, 'vado_ceniza');
      for (let i = 0; i < secuencia.length; i++) {
        const z = secuencia[i];
        const [, x, zz] = ZONAS.find((q) => q[0] === z);
        await preparaZona(ev, z, x, zz);
        await w(260);
        if ((i + 1) % 5 === 0) await snap(i + 1, z);
      }
      // Vuelve al origen para comparar exactamente la misma zona antes y despues de 20 cambios
      await preparaZona(ev, 'vado_ceniza', 0, 5.5);
      await w(350);
      await snap(21, 'vado_ceniza_fin');
      await c('HeapProfiler.disable');
      const ini = hitos[0], fin = hitos[hitos.length - 1];
      resultado.fuga20 = {
        hitos,
        delta: {
          geometries: fin.geometries - ini.geometries,
          textures: fin.textures - ini.textures,
          programs: fin.programs - ini.programs,
          jsHeapMB: r2(fin.jsHeapMB - ini.jsHeapMB),
        },
      };
    }
  });

  for (const item of plan) {
    resultado.escenas[item.key] = medianaMuestras(muestras[item.key]);
  }
  if (cambios.length) {
    const porZona = {};
    for (const r of cambios[0]) porZona[r.zona] = { loadMs: [], maxMs: [], drawMaxMs: [], simMaxMs: [] };
    for (const rep of cambios) {
      for (const r of rep) {
        porZona[r.zona].loadMs.push(r.loadMs);
        porZona[r.zona].maxMs.push(r.maxMs);
        porZona[r.zona].drawMaxMs.push(r.drawMaxMs);
        porZona[r.zona].simMaxMs.push(r.simMaxMs);
      }
    }
    const resumen = {};
    for (const [z, d] of Object.entries(porZona)) {
      resumen[z] = { loadMs: r2(med(d.loadMs)), maxMs: r2(med(d.maxMs)), drawMaxMs: r2(med(d.drawMaxMs)), simMaxMs: r2(med(d.simMaxMs)) };
    }
    resultado.cambioZona = resumen;
  }
}

// 2. Primer golpe, primer conjuro y primera derrota en sesiones frescas (sin shaders precompilados)
if (quiere('primero', 'primer_golpe') || quiere('primero', 'primer_conjuro') || quiere('primero', 'primera_derrota')) {
  const evs = { primer_golpe: [], primer_conjuro: [], primera_derrota: [] };
  for (let rep = 0; rep < REPS; rep++) {
    await conSesion(async ({ ev }) => {
      // Prepara un enemigo en la zona inicial sin golpear ni lanzar conjuros aun
      await ev(`(() => {
        const g = window.game.interno;
        g.progress.hp = g.progress.maxHp;
        g.progress.atb = 4;
        g.spawnEnemy('prim_1', 'errante', g.playerGroup.position.x + 1.3, g.playerGroup.position.z);
        const e = g.enemies[g.enemies.length - 1];
        e.hp = e.maxHp = 500;
        e.cooldown = 99; e.specialCooldown = 99;
        g.playerFacing.set(1, 0);
      })()`);
      await w(500);

      // Primer golpe de la sesion
      await ev('__FLUID.start()');
      await ev(`window.game.interno.golpea('d')`);
      await w(600);
      evs.primer_golpe.push(resumeMuestra(await ev('__FLUID.stop()')));

      // Primer conjuro de la sesion (proyectil Ascua + Anillo de Escarcha)
      await ev(`(() => { const g = window.game.interno; g.progress.atb = 4; g.attackCooldown = 0; })()`);
      await w(200);
      await ev('__FLUID.start()');
      await ev(`window.game.interno.castSpellSlot(0)`);
      await w(260);
      await ev(`(() => { const g = window.game.interno; g.progress.atb = 4; g.attackCooldown = 0; g.castSpellSlot(1); })()`);
      await w(500);
      evs.primer_conjuro.push(resumeMuestra(await ev('__FLUID.stop()')));

      // Primera derrota de la sesion
      await w(200);
      await ev('__FLUID.start()');
      await ev(`(() => { const g = window.game.interno; const e = g.enemies.find(x => !x.dead); if (e) g.damageEnemy(e, 9999, 'physical'); })()`);
      await w(900);
      evs.primera_derrota.push(resumeMuestra(await ev('__FLUID.stop()')));
    });
  }
  for (const [k, l] of Object.entries(evs)) resultado.eventos[k] = medianaMuestras(l);
}

// Imprime resumen en tabla legible
console.log(`\n=== FLUIDEZ ${resultado.meta.res} (${resultado.meta.modo}, reps=${REPS}, canvas=${resultado.meta.canvas ?? '?'}) ===`);
console.log('ESCENA'.padEnd(22), 'FPS'.padStart(6), 'avg'.padStart(6), 'p95'.padStart(6), 'p99'.padStart(6), 'max'.padStart(7), '>25'.padStart(4), 'sim'.padStart(6), 'draw'.padStart(6), 'calls'.padStart(6), 'sCall'.padStart(6), 'tris'.padStart(7), 'prog'.padStart(5), 'tex'.padStart(4), 'geo'.padStart(4), 'MB'.padStart(6));
for (const [k, m] of Object.entries(resultado.escenas)) {
  console.log(
    k.padEnd(22),
    String(m.fps).padStart(6),
    String(m.avgMs).padStart(6),
    String(m.p95Ms).padStart(6),
    String(m.p99Ms).padStart(6),
    String(m.maxMs).padStart(7),
    String(m.over25).padStart(4),
    String(m.simAvgMs).padStart(6),
    String(m.drawAvgMs).padStart(6),
    String(m.calls).padStart(6),
    String(m.sceneCalls).padStart(6),
    String(m.triangles).padStart(7),
    String(m.programs).padStart(5),
    String(m.textures).padStart(4),
    String(m.geometries).padStart(4),
    String(m.jsHeapMB).padStart(6)
  );
}
if (Object.keys(resultado.eventos).length) {
  console.log('\n--- PRIMEROS EVENTOS DE SESION ---');
  for (const [k, m] of Object.entries(resultado.eventos)) {
    console.log(k.padEnd(22), `max=${m.maxMs}ms`, `simMax=${m.simMaxMs}ms`, `drawMax=${m.drawMaxMs}ms`, `>25=${m.over25}`, `prog=${m.programs}`);
  }
}
if (resultado.cambioZona) {
  console.log('\n--- CAMBIO DE ZONA ---');
  for (const [z, d] of Object.entries(resultado.cambioZona)) {
    console.log(z.padEnd(22), `load=${d.loadMs}ms`, `max=${d.maxMs}ms`, `drawMax=${d.drawMaxMs}ms`, `simMax=${d.simMaxMs}ms`);
  }
}
if (resultado.fuga20) {
  console.log('\n--- FUGA (20 CAMBIOS DE ZONA) ---');
  for (const h of resultado.fuga20.hitos) {
    console.log(`  paso ${String(h.paso).padStart(2)} (${h.zona.padEnd(18)}) geo=${h.geometries} tex=${h.textures} prog=${h.programs} heap=${h.jsHeapMB}MB`);
  }
  console.log('  DELTA:', JSON.stringify(resultado.fuga20.delta));
}

if (args.salida) {
  const p = path.resolve(R, String(args.salida));
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(resultado, null, 2));
  console.log('\nGuardado en', p);
}
