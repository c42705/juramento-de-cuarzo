// Partículas lisas, una por elemento y configurables:
//   PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/particulas.mjs
// Capturas en .pruebas/particulas/juego/ (1920x1080).
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path'; import { build } from 'esbuild';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', D = O + '/particulas/juego', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(D, { recursive: true });
const PW = 9200 + process.pid % 200, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1920,1223', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, bien = 0, mal = 0, roto = ''; const pend = {}, logs = [];
const ok = (titulo, cond, detalle = '') => { if (cond) bien++; else mal++; console.log(`[${cond ? ' ok ' : 'FALLO'}] ${titulo}${detalle !== '' ? ' -> ' + (typeof detalle === 'string' ? detalle : JSON.stringify(detalle)) : ''}`); };
try {
  let t; for (let i = 0; i < 80 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 400)); else if (d.method == 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 400)); else if (d.method == 'Network.responseReceived' && d.params.response.status >= 400 && !/favicon/.test(d.params.response.url)) logs.push(d.params.response.status + ' ' + d.params.response.url); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + (r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)); return r.result.result?.value; };
  const J = async (e) => { const r = await ev(`JSON.stringify((()=>{const g=game.interno,p=g.progress;${e}})())`); try { let x = JSON.parse(r); if (typeof x === 'string') x = JSON.parse(x); return x; } catch { return r; } };
  const url = `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}`;
  const carga = async (pagina = process.env.PAGINA ?? '.pruebas/fija.html', btn = '#btn-start') => {
    const ruta = '/' + pagina.replace(/^\.\//, '');
    await c('Page.navigate', { url: `http://127.0.0.1:${PW}${ruta}` });
    await w(400);
    for (let i = 0; i < 200; i++) { await w(150); if (await ev(`location.pathname === ${JSON.stringify(ruta)} && document.readyState !== 'loading' && !!window.game && !!document.querySelector('${btn}')?.offsetParent`)) break; }
    await ev(`document.querySelector('${btn}').click()`);
    for (let i = 0; i < 80 && await ev('game.state.screen') == 'title'; i++) await w(150);
    await w(500);
    await ev(`(()=>{const g=game.interno;if(g.screen==='dialogue')g.closeDialogue?.(true);g.screen='playing';g.paused=false;g.updateTouchControls?.();return g.screen})()`);
  };
  const foto = async (n) => { await w(120); fs.writeFileSync(`${D}/${n}.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };

  await c('Runtime.enable'); await c('Page.enable'); await c('Network.enable'); await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await carga();

  // 1. Atributos y formas de cada elemento en el sistema de particulas
  const res = await J(`
    g.paused = true;
    const v = g.vfxParticles;
    for (const q of v.particles) q.active = false;
    for (const q of v.blood) q.active = false;
    const attrs = Object.fromEntries(['position','color','aForma','aVida','aDatos','aGiro','aVel','aVfx'].map(k => [k, !!v.geo.getAttribute(k)]));
    const casos = [
      ['fuego', 'brasa', 0xff6a14, 104],
      ['hielo', 'copo', 0x8fdcff, 103],
      ['cuarzo', 'esquirla', 0x5ef0e2, 103],
      ['noche', 'luna', 0xa46cff, 104],
      ['oro', 'chispa', 0xffd060, 102],
      ['curacion', 'cruz', 0x62ec96, 101],
      ['ceniza', 'ceniza', 0x79736f, 2],
      ['pluma', 'pluma', 0xfff6e2, 5],
      ['hoja', 'hoja', 0x86c86a, 7],
      ['gota', 'gota', 0xb02030, 3],
    ];
    const salida = {};
    for (const [el, forma, color, esperado] of casos) {
      for (const q of v.particles) q.active = false;
      v.burst(0, 1, 0, color, 4, { forma, speed: 0.1, upward: 0, gravity: 0, life: 2 });
      const cods = [...new Set(Array.from(v.formas).filter(x => x > 0))];
      const activos = v.particles.filter(q => q.active).length;
      const vida = Array.from(v.vidas).slice(0, activos);
      salida[el] = { cods, esperado, activos, vida, okVida: v.geo.getAttribute('aVida').count === v.maxParticles, datos: Array.from(v.datos).slice(0, 4) };
    }
    // estela: orientada en pantalla via aVel
    for (const q of v.particles) q.active = false;
    v.burst(0, 1, 0, 0xffd060, 1, { forma: 'chispa', speed: 1, upward: 1, life: 2 });
    const estela = { cod: v.formas.find(x => x > 0), vel: Array.from(v.vels).slice(0,3) };
    // magia legendaria: cada elemento con su forma
    const magiaPorEl = {};
    for (const [el, esp] of [['fuego',104],['escarcha',103],['noche',104],['cuarzo',103],['acero',102]]) {
      for (const m of g.magia.motas) m.vida = 0;
      for (let i = 0; i < 760; i++) { g.magia.dato[i*4]=0; g.magia.dato[i*4+1] = 1; }
      g.magia.soltar(el, 0, 1, 0, 2, 0, 1, 1, 0.2); g.magia.update(0.01);
      const cs = [...new Set(Array.from(g.magia.dato).filter((_,i)=>i%4===0).map((x,i)=>x).filter(x=>x>0))];
      magiaPorEl[el] = { cs, esp };
    }
    const magiaAttrs = { vel: !!g.magia.geo.getAttribute('aVel'), extra: !!g.magia.geo.getAttribute('aExtra'), geo: g.magia.geo.getAttribute('aDato').count };
    return JSON.stringify({ attrs, salida, estela, magiaPorEl, magiaAttrs, puntosMax: v.maxParticles, bloodMax: v.maxBlood, motas: 760 });
  `);
  ok('vfx tiene aForma, aVida, aDatos, aGiro, aVel y aVfx sin cambiar sus maximos', Object.values(res.attrs).every(Boolean) && res.puntosMax === 380 && res.bloodMax === 160, res.attrs);
  for (const [el, r] of Object.entries(res.salida)) {
    const mixto = el === 'hielo' || el === 'cuarzo';
    const valido = mixto
      ? r.cods.length > 0 && r.cods.every((x) => x === 103 || x === 105) && r.cods.includes(103) && r.cods.includes(105)
      : r.cods.length > 0 && r.cods.every((x) => x === r.esperado);
    ok(mixto ? `${el} mezcla cristal (103) y destellos (105)` : `${el} sale con forma ${r.esperado}`, valido && r.activos > 0 && r.okVida, r);
  }
  ok('la estela recibe su velocidad para orientarse en pantalla', res.estela.cod === 102 && res.estela.vel.some((x) => Math.abs(x) > 0.001), res.estela);
  ok('legendVfx tiene aVel y aExtra y cada elemento sale con su forma', res.magiaAttrs.vel && res.magiaAttrs.extra && Object.entries(res.magiaPorEl).every(([el, r]) => {
    if (el === 'escarcha' || el === 'cuarzo') return r.cs.length > 0 && r.cs.every((x) => x === 103 || x === 105);
    return r.cs.length > 0 && r.cs.every((x) => x === r.esp);
  }), res.magiaPorEl);

  // 2. Estados: llama/chispa lisas segun elemento
  const est = await J(`
    const rig = g.playerStatusParticles;
    const probar = (tipo) => {
      rig.emitting = false; rig.update(2);
      g.playerStatuses = [{ type: tipo, remaining: 5 }];
      rig.syncStatuses(g.playerStatuses);
      for (let i = 0; i < 30; i++) rig.update(0.05);
      const b = [...new Set(Array.from(rig.baseLayer.formas).filter(x => x > 0))];
      const s = [...new Set(Array.from(rig.sparkLayer.formas).filter(x => x > 0))];
      return { b, s };
    };
    return JSON.stringify({
      burn: probar('burn'), chill: probar('chill'), marked: probar('marked'), bleed: probar('bleed'),
      baseFrag: rig.baseLayer.mat.fragmentShader.includes('formaLisa') && !rig.baseLayer.mat.fragmentShader.includes('NearestFilter'),
      sparkFrag: rig.sparkLayer.mat.fragmentShader.includes('formaLisa') && !rig.sparkLayer.mat.fragmentShader.includes('NearestFilter'),
      baseTex: !!rig.baseLayer.mat.uniforms.uFormas,
    });
  `);
  ok('estados: burn=voluta(104), chill=cristal(103), marked=voluta(104), bleed=silueta(3)', est.burn.b.includes(104) && est.burn.s.includes(104) && est.chill.b.includes(103) && est.chill.s.includes(103) && est.marked.b.includes(104) && est.bleed.b.includes(3) && est.baseFrag && est.sparkFrag && est.baseTex, est);

  // 3. Shaders sin rejilla ni pixelado y texturas de silueta lineales
  const fuentes = ['src/systems/formas.ts','src/systems/impactVfx.ts','src/systems/legendVfx.ts','src/systems/proyectiles.ts','src/systems/statusParticles.ts'].map((f) => [f, fs.readFileSync(path.join(R, f), 'utf8')]);
  const malos = fuentes.flatMap(([f, s]) => {
    const m = [];
    if (/NearestFilter/.test(s)) m.push(f + ':NearestFilter');
    if (/floor\(vUv\s*\*\s*uPix\)/.test(s)) m.push(f + ':rejilla vUv*uPix');
    if (/floor\(gl_PointCoord\s*\*/.test(s)) m.push(f + ':rejilla gl_PointCoord');
    if (/floor\(q\s*\*\s*12/.test(s)) m.push(f + ':rejilla q*12');
    if (/floor\(uT\s*\*\s*14/.test(s)) m.push(f + ':14fps');
    return m;
  });
  ok('sin NearestFilter, rejillas floor(vUv*uPix), gl_PointCoord*n, q*12 ni 14 fps', malos.length === 0, malos);

  // 4. Cambiar el JSON cambia la forma y los multiplicadores
  const JPath = path.join(R, 'contenido/particulas.json'), original = fs.readFileSync(JPath, 'utf8');
  let alt = null;
  try {
    const cfg = JSON.parse(original);
    cfg.fuego = { forma: 'destello', tamano: 2, brillo: 1.5, duracion: 2, cantidad: 2, giro: 0.5 };
    fs.writeFileSync(JPath, JSON.stringify(cfg, null, 2));
    await build({ entryPoints: [path.join(R, 'src/main.ts')], bundle: true, outfile: path.join(O, 'particulas_alt.js'), format: 'esm', logLevel: 'error' });
    const h = fs.readFileSync(path.join(R, '.pruebas/fija.html'), 'utf8').replace(/fija\.js/g, 'particulas_alt.js');
    fs.writeFileSync(path.join(O, 'particulas_alt.html'), h);
  } finally {
    fs.writeFileSync(JPath, original);
  }

  // Real: la alternativa se carga en otra pagina para comprobar de verdad
  try {
    await carga('.pruebas/particulas_alt.html');
    const p2 = await J(`
      g.paused = true; const v = g.vfxParticles;
      for (const q of v.particles) q.active = false;
      v.burst(0, 1, 0, 0xff6a14, 5, { forma: 'brasa', speed: 0.1, upward: 0, gravity: 0, life: 2 });
      const act = v.particles.filter(q => q.active); const i0 = v.particles.indexOf(act[0] || v.particles[0]);
      return JSON.stringify({ cod: v.formas[i0], n: act.length, tam: v.datos[i0*4+2], brillo: v.datos[i0*4+3], giro: v.giros[i0], vida: act[0]?.maxLife ?? 0 });
    `);
    ok('con el JSON cambiado (fuego destello x2 cantidad x2) salen 10 motas con forma 105 y multiplicadores aplicados', p2.cod === 105 && p2.n === 10 && p2.tam === 2 && p2.brillo === 1.5 && p2.giro === 0.5 && p2.vida > 0.9, p2);
  } finally {
    // vuelve a la pagina normal para las capturas
    await carga();
  }

  // 4b. Hielo y cuarzo: colores y mezcla del JSON, movimiento y mezcla normal/aditiva
  const duo = await J(`
    const TAM_HIELO = ${JSON.parse(fs.readFileSync(path.join(R, 'contenido/particulas.json'), 'utf8')).hielo.tamano};
    g.paused = true; const v = g.vfxParticles;
    for (const q of v.particles) q.active = false;
    v.burst(0, 1, 0, 0x123456, 100, { forma: 'copo', speed: 0.1, upward: 0, gravity: 0, life: 2 });
    const activos = [];
    for (let i = 0; i < v.particles.length; i++) if (v.particles[i].active) activos.push(i);
    const lin = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
    let dest = 0, cris = 0, colOk = true, tamOk = true;
    for (const i of activos) {
      const q = v.particles[i], c = v.formas[i];
      if (c === 105) { dest++; if (Math.abs(q.r - lin(150)) > 1e-4 || Math.abs(q.g - lin(190)) > 1e-4 || Math.abs(q.b - lin(255)) > 1e-4) colOk = false; }
      else if (c === 103) { cris++; if (Math.abs(q.r - lin(112)) > 1e-4 || Math.abs(q.g - lin(156)) > 1e-4 || Math.abs(q.b - lin(240)) > 1e-4) colOk = false; }
      else colOk = false;
      if (!(v.datos[i*4+2] > 0.2 * TAM_HIELO && v.datos[i*4+2] <= 1.21 * TAM_HIELO)) tamOk = false; // en proporcion al tamano del JSON
    }
    const halo = Array.from({ length: v.maxParticles }, (_, i) => v.avfx[i*2+1]).filter((x, i) => v.particles[i].active && v.formas[i] === 105 && x > 0.5).length;
    const mezclaHielo = { n: activos.length, dest, cris, colOk, tamOk, halo, add: v.points.material.blending === 2, norm: v.crystalPoints.material.blending === 1, dur: 1.3 };

    for (const q of v.particles) q.active = false;
    v.burst(0, 1.0, 0, 0x8fdcff, 60, { forma: 'copo', speed: 0.1, upward: 0, gravity: 0, life: 2 });
    const hielo = v.particles.filter(q => q.active);
    const yNace = hielo.reduce((a, q) => a + q.y, 0) / hielo.length;
    const vidaHielo = hielo.reduce((a, q) => a + q.maxLife, 0) / hielo.length;
    for (let k = 0; k < 20; k++) v.update(0.05);
    const activosH = v.particles.filter(q => q.active);
    const yAlto = activosH.reduce((a, q) => a + q.y, 0) / activosH.length;
    const todosSuben = activosH.length > 0 && activosH.every(q => q.y > 1.0);
    const hieloMov = { n: activosH.length, yNace: +yNace.toFixed(3), yAlto: +yAlto.toFixed(3), todosSuben, vidaHielo: +vidaHielo.toFixed(3) };

    for (const q of v.particles) q.active = false;
    v.burst(0, 1.4, 0, 0x5ef0e2, 60, { forma: 'esquirla', speed: 0.1, upward: 0, gravity: 0, life: 2 });
    const idsC = [];
    for (let i = 0; i < v.particles.length; i++) if (v.particles[i].active) idsC.push(i);
    let cColOk = true, cCris = 0, cDest = 0;
    for (const i of idsC) {
      const q = v.particles[i], c = v.formas[i];
      if (c === 105) { cDest++; if (Math.abs(q.r - lin(88)) > 1e-4 || Math.abs(q.g - lin(242)) > 1e-4 || Math.abs(q.b - lin(196)) > 1e-4) cColOk = false; }
      else if (c === 103) { cCris++; if (Math.abs(q.r - lin(84)) > 1e-4 || Math.abs(q.g - lin(240)) > 1e-4 || Math.abs(q.b - lin(216)) > 1e-4) cColOk = false; }
      else cColOk = false;
    }
    const A = new Array(v.maxParticles), B = new Array(v.maxParticles);
    for (let paso = 0; paso < 260; paso++) {
      for (const i of idsC) {
        const q = v.particles[i];
        if (!q.active) continue;
        if (q.life <= 0.25 && !A[i]) A[i] = { x: q.x, y: q.y, z: q.z, rot: v.avfx[i*2] };
        if (q.life <= 0.05 && !B[i]) B[i] = { x: q.x, y: q.y, z: q.z, rot: v.avfx[i*2], vx: q.vx, vy: q.vy, vz: q.vz };
      }
      v.update(0.02);
    }
    let suelo = true, quieto = true, sinGiro = true;
    for (const i of idsC) {
      if (!A[i] || !B[i]) { suelo = false; quieto = false; sinGiro = false; continue; }
      if (Math.abs(B[i].y - 0.05) > 0.002) suelo = false;
      if (Math.abs(A[i].x - B[i].x) > 1e-4 || Math.abs(A[i].y - B[i].y) > 1e-4 || Math.abs(A[i].z - B[i].z) > 1e-4 || Math.abs(B[i].vx) + Math.abs(B[i].vy) + Math.abs(B[i].vz) > 1e-5) quieto = false;
      if (Math.abs(A[i].rot - B[i].rot) > 1e-5) sinGiro = false;
    }
    const cuarzo = { n: idsC.length, cris: cCris, dest: cDest, colOk: cColOk, suelo, quieto, sinGiro };
    return JSON.stringify({ mezclaHielo, hieloMov, cuarzo });
  `);
  ok('hielo y cuarzo toman colores y mezcla del JSON (0,7 destellos, halo de nieve en hielo)', duo.mezclaHielo.n >= 90 && duo.mezclaHielo.dest / duo.mezclaHielo.n >= 0.6 && duo.mezclaHielo.dest / duo.mezclaHielo.n <= 0.8 && duo.mezclaHielo.cris > 0 && duo.mezclaHielo.colOk && duo.mezclaHielo.tamOk && duo.mezclaHielo.halo > 0, duo.mezclaHielo);
  ok('cristales con mezcla normal y destellos aditivos (una llamada extra)', duo.mezclaHielo.add && duo.mezclaHielo.norm, duo.mezclaHielo);
  ok('hielo sube: acaba mas alto que donde nace (vida x1,3)', duo.mezclaHielo.dur === 1.3 && duo.hieloMov.todosSuben && duo.hieloMov.yAlto > duo.hieloMov.yNace, duo.hieloMov);
  ok('cuarzo cae: acaba en el suelo, quieto y sin girar', duo.cuarzo.colOk && duo.cuarzo.suelo && duo.cuarzo.quieto && duo.cuarzo.sinGiro && duo.cuarzo.cris > 0 && duo.cuarzo.dest > 0, duo.cuarzo);

  // 5. Capturas 1920x1080: golpe de cada elemento, proyectil, tajo, cura y clima
  const viz = await ev(`(()=>{const g=game.interno;g.loadZone('prados_ceniza',0,2);g.paused=false;g.enemies.forEach(e=>{e.dead=true;try{g.scene.remove(e.group)}catch{}});g.enemies=[];g.weather='despejado';g.stormClock=0;g.progress.hp=g.progress.maxHp;document.getElementById('zona-logo')?.replaceChildren();return true})()`);
  await w(3800);
  await ev(`(()=>{document.getElementById('zona-logo')?.replaceChildren();const g=game.interno;g.paused=true;return true})()`);
  const ancho = await ev(`JSON.stringify([innerWidth,innerHeight,document.getElementById('game-canvas').width,document.getElementById('game-canvas').height])`);
  ok('viewport y capturas a 1920x1080', ancho === JSON.stringify([1920,1080,1920,1080]), ancho);
  const casosGolpe = [
    ['fuego', 'brasa', 0xff7a2e, 'fuego'],
    ['hielo', 'copo', 0x8fdcff, 'escarcha'],
    ['cuarzo', 'esquirla', 0x5ef0e2, 'cuarzo'],
    ['noche', 'luna', 0xa46cff, 'noche'],
    ['oro', 'chispa', 0xffd060, null],
    ['curacion', 'cruz', 0x62ec96, null],
  ];
  for (const [el, forma, color, leg] of casosGolpe) {
    await ev(`(()=>{const g=game.interno,p=g.playerGroup.position;const px=p.x,pz=p.z;
      g.vfxParticles.update(5); g.impactVfx.update(5); g.magia.update(5);
      g.progress.hp=g.progress.maxHp;
      if('${el}'==='curacion'){g.progress.hp=g.progress.maxHp-30;g.progress.inventory.potion_minor=1;g.applyConsumableEffect('potion_minor');}
      g.vfxParticles.burst(px,1.15,pz+0.25,${color},34,{forma:'${forma}',speed:2.4,upward:1.9,gravity:-0.4,life:1.6,spread:0.55});
      g.vfxParticles.burst(px,1.05,pz-0.1,${color},16,{forma:'${forma}',speed:1.5,upward:1.3,gravity:-0.2,life:1.4,spread:0.35});
      g.vfxParticles.update(0.18);
      g.impactVfx.burst(px,1.1,pz+0.3,1.4,${color}); g.impactVfx.update(0.05);
      ${leg ? `g.magia.soltar('${leg}',px,1.0,pz+0.2,40,0,0.8,2.2,0.8); g.magia.update(0.06);` : ''}
      return 1})()`);
    await w(90); await foto(`golpe_${el}`);
  }
  for (const [el, forma, color] of [['hielo', 'copo', 0x8fdcff], ['cuarzo', 'esquirla', 0x5ef0e2]]) {
    await ev(`(()=>{const g=game.interno,p=g.playerGroup.position;g.vfxParticles.update(5);g.impactVfx.update(5);g.magia.update(5);
      g.vfxParticles.burst(p.x,0.06,p.z+0.35,${color},72,{forma:'${forma}',speed:0.1,upward:0,gravity:0,life:2,spread:0.55});
      g.vfxParticles.update(0.8);
      return 1})()`);
    await w(90); await foto(`${el}_nuevo`);
  }
  // proyectil (a media trayectoria, quieto)
  await ev(`(()=>{const g=game.interno,o=g.playerGroup.position;g.vfxParticles.update(5);g.impactVfx.update(5);g.magia.update(5);g.vfxList.forEach(v=>{try{g.vfxGroup.remove(v.mesh)}catch{}});g.vfxList=[];
    g.spawnProjectileVfx(o.x+0.3,o.z-0.2,5.2,0,1.4,1,0,'fire',undefined,0xff6820,false,false,false,'llama');
    const v=g.vfxList.at(-1); v.mesh.position.x+=v.vx*0.13; v.mesh.position.z+=v.vz*0.13; v.mesh.material.uniforms.uT.value+=0.13;
    g.vfxParticles.update(0.12); return 1})()`);
  await w(90); await foto('proyectil');
  // tajo
  await ev(`(()=>{const g=game.interno,o=g.playerGroup.position;g.impactVfx.update(5);g.vfxParticles.update(5);
    g.impactVfx.crescent(o.x+0.4,1.15,o.z+0.1,1,1.9,2.75,-0.62,0xffd873); g.impactVfx.update(0.10); return 1})()`);
  await w(90); await foto('tajo');
  // curacion limpia
  await ev(`(()=>{const g=game.interno;g.vfxParticles.update(5);g.impactVfx.update(5);g.magia.update(5);
    g.progress.hp=g.progress.maxHp-40;g.progress.inventory.potion_minor=1;g.applyConsumableEffect('potion_minor');g.vfxParticles.update(0.14);return 1})()`);
  await w(90); await foto('curacion');
  // clima: tormenta de cuarzo viva
  await ev(`(()=>{const g=game.interno;g.paused=false;g.stormClock=50;g.weather='tormenta';g.stormActive=true;for(const e of g.enemies){e.dead=true;try{g.scene.remove(e.group)}catch{}}g.enemies=[];return 1})()`);
  await w(700); await ev(`(()=>{const g=game.interno;g.stormClock=50;g.weather='tormenta';g.stormActive=true;for(const e of g.enemies){e.dead=true;try{g.scene.remove(e.group)}catch{}}g.enemies=[];return 1})()`);
  await w(200); await foto('clima');
  await ev(`(()=>{const g=game.interno;g.paused=true;return 1})()`);

  // 6. Compila y dibuja tambien columnas, runas, cortes, marcas, todos los proyectiles y estados
  await ev(`(()=>{const g=game.interno,o=g.playerGroup.position;g.paused=true;
    g.magia.columna(o.x,o.z+2,3); g.magia.runas(o.x+2,o.z,2.2,'cuarzo'); g.magia.corte(o.x-1,1.2,o.z,3,0.4,'noche'); g.magia.marca(o.x,o.z,2,'fuego'); g.magia.update(0.12);
    g.impactVfx.crescent(o.x,1.1,o.z+1,1,1.6,2.6,-0.6,0xffffff); g.impactVfx.lance(o.x,1,o.z+1,1,0,2.8,0xffffff); g.impactVfx.ring(o.x,o.z+1,2,0xffffff); g.impactVfx.burst(o.x,1,o.z+1,1.5,0xffffff); g.impactVfx.dust(o.x,o.z+1,1,3); g.impactVfx.update(0.06);
    [['ola','physical',0xe8e2d0],['llama','fire',0xff6820],['carambano','frost',0x9ee4ff],['rayo','lightning',0xffe27a],['noche','night',0x9a5cff],['esquirla','crystal',0x72e8ff]].forEach(([f,el,c],i)=>g.spawnProjectileVfx(o.x-4+i*1.5,o.z+2,0.1,0,2,1,0,el,undefined,c,false,false,false,f));
    g.playerStatuses=[{type:'burn',remaining:5},{type:'chill',remaining:5}]; g.playerStatusParticles.emitting=false; g.playerStatusParticles.update(2); g.playerStatusParticles.syncStatuses(g.playerStatuses);
    for(let i=0;i<20;i++) g.playerStatusParticles.update(0.05);
    return 1})()`);
  await w(400);

  console.log('errores consola/sombreador:', JSON.stringify([...new Set(logs)].slice(0, 8)));
  ok('0 errores de consola o de sombreador', logs.length === 0, logs.slice(0, 4));
} catch (e) { roto = e.stack || e.message; } finally {
  console.log(`RESULTADO particulas: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
  ch.kill(); srv.kill(); await w(400); try { limpiarPerfil(); } catch {}
  process.exit(roto || mal || logs.length ? 1 : 0);
}
