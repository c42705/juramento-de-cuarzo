// El Altar Helado: entrada, frio, antidoto, llama, braseros, oleadas, premio, muerte, carga y partida vieja.
// Uso: PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/altar.mjs
// Capturas: .pruebas/altar/{entrada,braseros,seis,deshielo_medio,altar_cerca,oleada,premio}.png
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { esperaCambioZona } from './fundido.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', OA = O + '/altar', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OA, { recursive: true });
const PW = 9500 + process.pid % 200, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, bien = 0, mal = 0, roto = ''; const pend = {}, logs = [];
const ve = (ok, que, dato = '') => { ok ? bien++ : mal++; console.log(ok ? ' bien ' : ' FALLO', que, typeof dato == 'string' ? dato : JSON.stringify(dato)); };
try {
  // La mision sq_frost_fang apunta a la sala nueva (comprobacion estatica del contenido)
  const hist = JSON.parse(fs.readFileSync(R + '/contenido/historia/02_sendero_molino.json', 'utf8'));
  const mision = hist.misiones?.sq_frost_fang;
  ve(mision?.zona === 'altar_helado' && mision?.senala === 'shrine_frost_fang' && mision?.pasos?.[0]?.si === 'en:altar_helado', 'sq_frost_fang apunta a altar_helado', JSON.stringify({ zona: mision?.zona, senala: mision?.senala, paso: mision?.pasos?.[0]?.si }));

  let t; for (let i = 0; i < 300 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value).join(' ').slice(0, 300)); else if (d.method == 'Network.responseReceived' && d.params.response.status >= 400 && !/favicon/.test(d.params.response.url)) logs.push(d.params.response.status + ' ' + d.params.response.url); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + r.result.exceptionDetails.exception?.description); return r.result.result?.value; };
  const foto = async (n) => { await w(300); fs.writeFileSync(`${OA}/${n}.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
  const url = `http://127.0.0.1:${PW}/${process.env.PAGINA ?? 'index.html'}`;
  const carga = async (btn = '#btn-start') => {
    await c('Page.navigate', { url });
    for (let i = 0; i < 160; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('${btn}')?.offsetParent`)) break; }
    await ev(`document.querySelector('${btn}').click()`);
    for (let i = 0; i < 100 && await ev('game.state.screen') == 'title'; i++) await w(200);
    await w(500);
    await ev(`(()=>{const g=game.interno;if(g.screen!=='playing'){g.closeDialogue?.(true);g.closeMenu?.(false);g.screen='playing';g.updateTouchControls?.();}return g.screen})()`);
    await w(150);
  };
  const est = async () => JSON.parse(await ev('JSON.stringify(AT.state())'));
  await c('Runtime.enable'); await c('Page.enable'); await c('Network.enable'); await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const AYUDA = `(() => {
    const G = () => game.interno;
    window.AT = {
      g: G,
      lights() {
        const g = G(), m = g.currentZone.mazmorra, a = m.piezas.filter((p) => p.tipo === 'i');
        const ent = a.find((p) => p.parte && p.parte.userData.entrada);
        const puzle = a.filter((p) => p !== ent);
        return {
          ent: ent ? { x: ent.x, z: ent.z, hecha: ent.hecha } : null,
          puzle: puzle.map((p) => ({ x: p.x, z: p.z, hecha: p.hecha, id: p.id,
            altar: Math.abs(Math.abs(p.x) - 5) < 0.01 && Math.abs(p.z + 15) < 0.01,
            restante: p.hecha ? (g.altarSesion.braseros[p.id] ?? null) : null })),
        };
      },
      state() {
        const g = G(), al = g.currentZone?.mazmorra?.altar;
        return {
          zone: g.currentZone?.id, screen: game.state.screen,
          altar: { ...g.altar },
          sesion: {
            congeladoCd: g.altarSesion.congeladoCd, congeladoRestante: g.altarSesion.congeladoRestante,
            frioPausa: g.altarSesion.frioPausa, fase: g.altarSesion.fase,
            encendidas: [...g.altarSesion.encendidas],
            braseros: { ...g.altarSesion.braseros },
            flama: !!(g.altarSesion.flamaSela && g.altarSesion.flamaSela.visible),
          },
          statuses: g.playerStatuses.map((s) => s.type),
          hp: g.progress.hp, maxHp: g.progress.maxHp,
          enemigos: g.enemies.filter((e) => !e.dead).map((e) => ({ id: e.id, kind: e.arch.kind })),
          reja: !!al?.reja?.visible, hielo: !!al?.hielo?.visible, trozos: !!al?.trozos?.visible,
          haz: !!al?.haz?.visible, espada: !!al?.espada?.visible,
          hieloEscala: al?.hielo ? al.hielo.scale.x : 1,
          hieloOpacidad: al?.hielo?.material ? al.hielo.material.opacity : 0,
          etiqueta: g.nearestInteractLabel,
          pos: [g.playerGroup.position.x, g.playerGroup.position.z],
        };
      },
      summon(a) { G().playerGroup.position.set(a[0], 0, a[1]); },
      clearFrio() {
        const g = G();
        g.altar.frio = 0; g.altarSesion.congeladoCd = 0; g.altarSesion.congeladoRestante = 0; g.altarSesion.frioPausa = 0;
        g.playerStatuses = g.playerStatuses.filter((s) => s.type !== 'chill' && s.type !== 'frozen');
        g.playerStatusParticles?.syncStatuses(g.playerStatuses);
      },
      nea(x, z, dx = 0, dz = 0.7) { const g = G(); g.playerGroup.position.set(x + dx, 0, z + dz); g.updateProximityPrompts(); return g.nearestInteractLabel; },
      interactua(x, z) { const g = G(); const l = g.nearestInteractLabel; g.triggerInteract(); return l; },
      usar(x, z) { const g = G(); g.playerGroup.position.set(x, 0, z + 0.7); g.updateProximityPrompts(); const l = g.nearestInteractLabel; g.triggerInteract(); return l; },
      golpeMagia(x, z, elemento = 'fire') {
        const g = G();
        g.golpeaMazmorra({ mesh: { position: { x, y: 1, z } }, radius: 1.6, element: elemento, hitIds: new Set() });
      },
      matarOleada(n) {
        const g = G(); let q = 0;
        for (const e of [...g.enemies]) if (!e.dead && e.id.startsWith('altar_oleada_' + n + '_')) { g.damageEnemy(e, 99999, 'fire'); q++; }
        return q;
      },
      fresh() { const g = G(); g.loadZone('sendero_molino', 0, 0); g.loadZone('altar_helado', 0, 17); },
      recompensa() { const p = G().progress; return { score: p.score, armas: p.unlockedWeapons.filter((x) => x === 'weapon.frost_fang').length, tieneArma: p.unlockedWeapons.includes('weapon.frost_fang'), recetas: p.discoveredRecipes.includes('craft_ash_vest_t2'), notas: p.journalNotes.length, mazmorras: p.mazmorras.filter((x) => x.startsWith('altar_helado')).length }; },
      dismiss() { const h = G().hud; let n = 0; while (h.isAcquisitionPopupOpen() && n++ < 20) h.dismissAcquisitionPopup(); return n; },
      vuelta() {
        const g = G(), P = () => g.playerGroup.position;
        const tk = (t, code) => window.dispatchEvent(new KeyboardEvent(t, { code, bubbles: true }));
        const suelta = () => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) if (g.keys.has(k)) tk('keyup', k); };
        const rumbo = (dx, dz) => {
          const h = Math.hypot(dx, dz) || 1, q = { KeyD: dx / h > 0.38, KeyA: dx / h < -0.38, KeyS: dz / h > 0.38, KeyW: dz / h < -0.38 };
          for (const k in q) if (q[k] !== g.keys.has(k)) tk(q[k] ? 'keydown' : 'keyup', k);
        };
        let t = 0;
        const paso = (sec) => { const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) { game.sim(1 / 60); t += 1 / 60; } };
        const camino = (x, z) => {
          const b = g.currentZone.bounds, C = g.currentZone.colliders, cs = 0.25;
          const W = Math.ceil((b.maxX - b.minX) / cs) + 1, H = Math.ceil((b.maxZ - b.minZ) / cs) + 1;
          const px = (i) => b.minX + (i % W) * cs, pz = (i) => b.minZ + ((i / W) | 0) * cs;
          const id = (ax, az) => Math.max(0, Math.min(W - 1, Math.round((ax - b.minX) / cs))) + W * Math.max(0, Math.min(H - 1, Math.round((az - b.minZ) / cs)));
          const M = g.currentZone.mazmorra.solido;
          const muro = (xx, zz) => {
            for (let r = Math.floor(zz / 2 + 11) - 1, R = r + 2; r <= R; r++) for (let c = Math.floor(xx / 2 + 11) - 1, F = c + 2; c <= F; c++) {
              const q = r < 0 || c < 0 || r > 21 || c > 21 ? 1 : M[r * 22 + c], h = q === 1 ? 1 : 0.5;
              if (q && Math.hypot(Math.max(0, Math.abs(xx - (c - 10.5) * 2) - h), Math.max(0, Math.abs(zz - (r - 10.5) * 2) - h)) < 0.47) return true;
            }
            return false;
          };
          const libre = (i) => !muro(px(i), pz(i)) && C.every((c) => Math.hypot(px(i) - c.x, pz(i) - c.z) > c.r + 0.47);
          const a = id(P().x, P().z), v = new Map([[a, -1]]), q = [a]; let mejor = a, dm = 1e9;
          for (let k = 0; k < q.length; k++) {
            const u = q[k], d = Math.hypot(px(u) - x, pz(u) - z);
            if (d < dm) { dm = d; mejor = u; }
            if (d < 0.35) break;
            for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const i = u % W + ux, j = ((u / W) | 0) + uz, nn = j * W + i;
              if (i >= 0 && j >= 0 && i < W && j < H && !v.has(nn) && libre(nn)) { v.set(nn, u); q.push(nn); }
            }
          }
          const r = []; for (let k = mejor; k !== -1; k = v.get(k)) r.unshift([px(k), pz(k)]);
          return { r, falta: dm };
        };
        const avisos = () => { if (g.hud.isAcquisitionPopupOpen()) { suelta(); while (g.hud.isAcquisitionPopupOpen()) g.hud.dismissAcquisitionPopup(); } };
        const ir = (x, z, r = 0.45) => {
          let n = 0, quieto = 0, c = camino(x, z), k = 0, a = { x: P().x, z: P().z };
          while (Math.hypot(P().x - x, P().z - z) > r && n++ < 1800) {
            avisos();
            while (k < c.r.length - 1 && Math.hypot(c.r[k][0] - P().x, c.r[k][1] - P().z) < 0.3) k++;
            const m = c.r[Math.min(k, c.r.length - 1)];
            rumbo(m[0] - P().x, m[1] - P().z); paso(1 / 60);
            if (n % 25 === 0) {
              if (Math.hypot(P().x - a.x, P().z - a.z) < 0.15) { if (++quieto > 6) break; c = camino(x, z); k = 0; }
              a = { x: P().x, z: P().z };
            }
          }
          suelta(); paso(0.03);
          return Math.hypot(P().x - x, P().z - z);
        };
        const pulsaE = () => {
          g.updateProximityPrompts(); const l = g.nearestInteractLabel;
          tk('keydown', 'KeyE'); paso(0.03); tk('keyup', 'KeyE'); paso(0.03);
          return l;
        };
        const acerca = (p) => {
          const cands = [[p.x + 1.1, p.z], [p.x - 1.1, p.z], [p.x, p.z + 1.1], [p.x, p.z - 1.1], [p.x + 0.85, p.z + 0.85], [p.x - 0.85, p.z + 0.85], [p.x + 0.85, p.z - 0.85], [p.x - 0.85, p.z - 0.85]];
          let best = null;
          for (const [x, z] of cands) { const c = camino(x, z); if (c.falta < 0.9 && (!best || c.r.length < best.c.r.length)) best = { x, z, c }; }
          if (!best) return -1;
          ir(best.x, best.z, 0.3);
          return Math.hypot(P().x - p.x, P().z - p.z);
        };
        AT.fresh(); AT.clearFrio(); suelta();
        const e = AT.lights().ent;
        acerca(e);
        pulsaE();
        const llamaInicial = Math.round(g.altar.llama + 4 / 60);
        let duraBrasero = 0, maxLeg = 0;
        const orden = [[-9, 7], [-9, -5], [-5, -15], [5, -15], [9, -11], [9, 1]];
        const tiempos = [], labels = [], dists = [];
        let tAntes = t;
        for (const [ox, oz] of orden) {
          const p = AT.lights().puzle.find((q) => Math.abs(q.x - ox) < 0.01 && Math.abs(q.z - oz) < 0.01);
          const d = acerca(p);
          const l = pulsaE();
          const rest = g.altarSesion.braseros[p.id];
          if (!duraBrasero && typeof rest === 'number') duraBrasero = Math.round(rest + 4 / 60);
          const dtLeg = t - tAntes;
          if (dtLeg > maxLeg) maxLeg = dtLeg;
          const hecha = AT.lights().puzle.find((q) => q.id === p.id).hecha;
          tiempos.push({ x: p.x, z: p.z, dt: +dtLeg.toFixed(2), hecha, rest: +((g.altarSesion.braseros[p.id] ?? 0).toFixed(2)) });
          labels.push(l); dists.push(+d.toFixed(2));
          if (g.altar.llama > 0) pulsaE();
          tAntes = t;
        }
        const estado = AT.state();
        suelta();
        return JSON.stringify({ t: +t.toFixed(2), llamaInicial, duraBrasero, labels, dists, tiempos,
          maxTramo: +maxLeg.toFixed(2), altar: estado.altar, enemigos: estado.enemigos, lights: AT.lights() });
      },
    };
  })()`;
  await c('Page.addScriptToEvaluateOnNewDocument', { source: AYUDA });
  await carga('#btn-start');
  await ev(AYUDA);

  // 1. Entrar desde el extremo este del Sendero del Molino
  const ePre = JSON.parse(await ev(`(()=>{const g=game.interno;game.teleport('sendero_molino',0,0);
    const p=g.currentZone.portals.find(p=>p.targetZone==='altar_helado');
    if(!p) return JSON.stringify({error:'sin portal al altar'});
    g.enemies=[];g.playerGroup.position.set(p.x,0,p.z);g.updateProximityPrompts();
    const label=g.nearestInteractLabel;g.paused=true;g.triggerInteract();
    return JSON.stringify({label,portal:{x:p.x,z:p.z}});})()`));
  await esperaCambioZona(ev, 'altar_helado');
  const entrada = await ev(`(()=>{const g=game.interno;const res=JSON.stringify({label:${JSON.stringify(ePre.label)},zone:g.currentZone.id,pos:[g.playerGroup.position.x,g.playerGroup.position.z],portal:${JSON.stringify(ePre.portal)},altar:{...g.altar}});g.paused=false;return res;})()`);
  const oE = JSON.parse(entrada);
  ve(oE.zone === 'altar_helado' && /Entrar al Altar Helado/.test(oE.label || '') && oE.pos[0] === 0 && oE.pos[1] === 17, 'se entra al Altar Helado desde el este del Sendero del Molino', entrada);
  await w(700); await foto('entrada');

  const l0 = JSON.parse(await ev('JSON.stringify(AT.lights())'));
  const s0 = await est();
  ve(l0.ent && l0.ent.hecha && l0.puzle.length === 6 && l0.puzle.every((p) => !p.hecha) && l0.puzle.filter((p) => p.altar).length === 2, 'brasero de la entrada encendido y seis apagados, dos junto al altar', l0);
  ve(oE.altar.frio === 0 && oE.altar.llama === 0 && oE.altar.encendidos === 0 && oE.altar.oleada === 0 && oE.altar.resuelto === false && oE.altar.deshielo === 0, 'estado inicial del altar expuesto en g.altar', oE.altar);
  ve(s0.hielo && !s0.trozos && !s0.haz && !s0.reja, 'hielo entero y salida abierta al entrar', s0);

  // 2. El frio sube en 14 s, Frío a mitad, Congelado 1,5 s y vuelve a la mitad; no quita vida
  await ev(`(()=>{AT.clearFrio();const g=game.interno;g.altar.llama=0;g.playerGroup.position.set(6,0,-2);})()`);
  const frioMitad = await ev(`(()=>{const g=game.interno;game.sim(7.2);return JSON.stringify({frio:g.altar.frio,status:g.playerStatuses.map(s=>s.type),hud:document.querySelector('.player-status-slot[data-status-type="chill"]')?.getAttribute('aria-label')||''});})()`);
  const oFM = JSON.parse(frioMitad);
  ve(oFM.frio > 0.48 && oFM.frio < 0.56 && oFM.status.includes('chill'), 'el frio sube solo y a la mitad aplica Frío', frioMitad);
  ve(/Fr[ií]o/i.test(oFM.hud), 'el medidor de frio se ve con el símbolo de Frío que ya existe', oFM.hud);
  const congelacion = JSON.parse(await ev(`(()=>{const g=game.interno;AT.clearFrio();g.altar.llama=0;g.playerGroup.position.set(6,0,-2);
    const hp0=g.progress.hp;let t=0, visto=-1, frioAntes=0, frioAlCongelar=0;
    while(t<16&&visto<0){frioAntes=g.altar.frio;game.sim(1/60);t+=1/60;if(g.playerStatuses.some(s=>s.type==='frozen')&&visto<0){visto=t;frioAlCongelar=g.altar.frio;}}
    let tf=0;while(tf<3&&g.playerStatuses.some(s=>s.type==='frozen')){game.sim(1/60);tf+=1/60;}
    const frioTras=g.altar.frio;const hp1=g.progress.hp;
    g.altar.frio=0.999;const cd=g.altarSesion.congeladoCd;game.sim(.5);const repetido=g.playerStatuses.some(s=>s.type==='frozen');
    return JSON.stringify({visto,frioAntes,frioAlCongelar,tf,frioTras,hp0,hp1,cd,repetido});})()`));
  ve(congelacion.visto > 13.7 && congelacion.visto < 14.6 && congelacion.frioAlCongelar === 0.5, 'a los 14 s el frio llena y Congelado devuelve el medidor a la mitad', congelacion);
  ve(congelacion.tf > 1.4 && congelacion.tf < 1.7 && Math.abs(congelacion.frioTras - 0.5) < 0.06, 'Congelado dura 1,5 s y el medidor queda a la mitad', congelacion);
  ve(congelacion.cd > 0 && !congelacion.repetido, 'Congelado no se repite antes de 5 s', congelacion);
  ve(congelacion.hp0 === congelacion.hp1, 'el frio no quita vida', [congelacion.hp0, congelacion.hp1]);
  // Baja junto a un brasero encendido en 3 s
  const baja = JSON.parse(await ev(`(()=>{const g=game.interno;AT.clearFrio();const e=AT.lights().ent;g.altar.frio=1;g.playerGroup.position.set(e.x+1,0,e.z);game.sim(3.05);return JSON.stringify({frio:g.altar.frio,status:g.playerStatuses.map(s=>s.type)});})()`));
  ve(baja.frio <= 0.01 && !baja.status.includes('chill') && !baja.status.includes('frozen'), 'junto a un brasero encendido el frio baja a cero en 3 s', baja);

  // 3. Antidoto: vacia y pausa la subida 20 s
  const anti = JSON.parse(await ev(`(()=>{const g=game.interno;AT.clearFrio();g.altar.llama=0;g.altar.frio=0.4;g.progress.inventory.antidote=1;g.playerGroup.position.set(6,0,-2);
    g.applyConsumableEffect('antidote');const tras=g.altar.frio,pausa=g.altarSesion.frioPausa,resto=g.progress.inventory.antidote;
    game.sim(9.8);const f1=g.altar.frio;game.sim(10.4);const f2=g.altar.frio,pausa2=g.altarSesion.frioPausa;
    return JSON.stringify({tras,pausa,resto,f1,f2,pausa2});})()`));
  ve(anti.tras === 0 && anti.pausa > 19.5 && anti.resto === 0, 'el Antídoto vacia el frio y gasta una unidad', anti);
  ve(anti.f1 === 0 && anti.f2 > 0 && anti.pausa2 === 0, 'el Antídoto frena la subida 20 s y luego el frio vuelve a subir', anti);

  // 4. En los menus el frio no sube
  const menu = JSON.parse(await ev(`(()=>{const g=game.interno;AT.clearFrio();g.altar.llama=0;g.altar.frio=0.2;g.playerGroup.position.set(6,0,-2);
    g.openMenu('system');game.sim(3);const enMenu={screen:g.screen,frio:g.altar.frio};
    g.closeMenu(false);game.sim(1);return JSON.stringify({enMenu,fuera:g.altar.frio});})()`));
  ve(menu.enMenu.screen === 'menu' && menu.enMenu.frio === 0.2 && menu.fuera > 0.2, 'con el menu abierto el frio no sube', menu);

  // 5. La llama: se coge con E, dura 6 s, no deja subir el frio, se pierde al expirar, por golpe y por esquiva
  const llama = JSON.parse(await ev(`(()=>{const g=game.interno;AT.clearFrio();g.altar.llama=0;const e=AT.lights().ent;
    const l=AT.usar(e.x,e.z);const trasCoger={label:l,llama:g.altar.llama,flama:!!(g.altarSesion.flamaSela&&g.altarSesion.flamaSela.visible),padre:g.altarSesion.flamaSela?.parent===g.playerGroup};
    g.playerGroup.position.set(6,0,-2);game.sim(4);const lejos={frio:g.altar.frio,llama:g.altar.llama};
    AT.usar(e.x,e.z);g.playerGroup.position.set(6,0,-2);let t=0;while(t<12&&g.altar.llama>0){game.sim(1/60);t+=1/60;}
    const finSinFrio={t,llama:g.altar.llama,flama:!!(g.altarSesion.flamaSela&&g.altarSesion.flamaSela.visible),frio:g.altar.frio};
    game.sim(.6);const fin={t,llama:g.altar.llama,flama:!!(g.altarSesion.flamaSela&&g.altarSesion.flamaSela.visible),frio:g.altar.frio};
    AT.usar(e.x,e.z);g.invulnTimer=0;g.parryWindowTimer=0;g.blockActive=false;g.damagePlayer(5);const golpe={llama:g.altar.llama,flama:!!(g.altarSesion.flamaSela&&g.altarSesion.flamaSela.visible)};
    AT.usar(e.x,e.z);g.dodgeCooldown=0;g.dodgeTimer=0;g.staggerBlock=0;g.stoneTimer=0;g.performDodge();const esq={llama:g.altar.llama,flama:!!(g.altarSesion.flamaSela&&g.altarSesion.flamaSela.visible)};
    return JSON.stringify({trasCoger,lejos,fin,golpe,esq});})()`));
  ve(/Coger la llama/.test(llama.trasCoger.label || '') && llama.trasCoger.llama === 6 && llama.trasCoger.flama && llama.trasCoger.padre, 'con E se coge la llama (dura 6 s) y se ve sobre Sela', llama.trasCoger);
  ve(llama.lejos.frio === 0 && llama.lejos.llama > 1.5, 'llevando la llama el frio no sube', llama.lejos);
  ve(llama.fin.t > 5.85 && llama.fin.t < 6.25 && llama.fin.llama === 0 && !llama.fin.flama && llama.fin.frio > 0, 'la llama se pierde a los 6 s y el frio vuelve a subir', llama.fin);
  ve(llama.golpe.llama === 0 && !llama.golpe.flama, 'la llama se pierde al recibir un golpe', llama.golpe);
  ve(llama.esq.llama === 0 && !llama.esq.flama, 'la llama se pierde al esquivar', llama.esq);

  // 6. Braseros: encender con llama sin gastarla, dos encendidos + Sela con la llama (captura), y hechizo de fuego
  const dos = JSON.parse(await ev(`(()=>{const g=game.interno;AT.fresh();AT.clearFrio();
    const L=AT.lights();const e=L.ent;const puz=L.puzle.slice().sort((a,b)=>Math.hypot(a.x-e.x,a.z-e.z)-Math.hypot(b.x-e.x,b.z-e.z));
    const p0=puz[0],p1=puz.find(p=>p!==p0&&Math.abs(p.x-p0.x)<.01);
    AT.usar(e.x,e.z);const antes=AT.usar(p0.x,p0.z);const tras0={label:antes,hecha:AT.lights().puzle.find(p=>p.x===p0.x&&p.z===p0.z).hecha,llama:g.altar.llama,enc:g.altar.encendidos};
    AT.usar(e.x,e.z);const l1=AT.usar(p1.x,p1.z);
    game.setCameraDistance(130);g.playerGroup.position.set((p0.x+p1.x)/2,0,(p0.z+p1.z)/2);g.updateProximityPrompts();
    return JSON.stringify({p0,p1,tras0,l1,enc:g.altar.encendidos,llama:g.altar.llama,flama:!!(g.altarSesion.flamaSela&&g.altarSesion.flamaSela.visible)});})()`));
  ve(dos.tras0.hecha && /Encender/.test(dos.tras0.label || '') && dos.tras0.llama > 5.5, 'con E junto a un brasero apagado se enciende sin gastar la llama', dos.tras0);
  ve(dos.enc === 2 && dos.llama > 5 && dos.flama, 'dos braseros del puzle encendidos y Sela con la llama', dos);
  await w(700); await foto('braseros');
  await ev(`game.setCameraDistance(100)`);
  const magia = JSON.parse(await ev(`(()=>{const g=game.interno;g.altar.llama=0;const p=AT.lights().puzle.find(q=>!q.hecha);const enc0=g.altar.encendidos;
    AT.golpeMagia(p.x,p.z,'ice');const conHielo=AT.lights().puzle.find(q=>q.x===p.x&&q.z===p.z).hecha;
    AT.golpeMagia(p.x,p.z,'fire');const conFuego=AT.lights().puzle.find(q=>q.x===p.x&&q.z===p.z).hecha;
    return JSON.stringify({conHielo,conFuego,enc0,enc1:g.altar.encendidos,llama:g.altar.llama});})()`));
  ve(!magia.conHielo && magia.conFuego && magia.enc1 === magia.enc0 + 1 && magia.llama === 0, 'un hechizo de fuego enciende un brasero y otro elemento no', magia);

  // 7. Cambiar de zona y volver no deja medidor, llama ni enemigos
  const svLab = await ev(`(()=>{const g=game.interno;const e=AT.lights().ent;
    AT.clearFrio();g.altar.frio=0.55;g.altar.deshielo=0.35;AT.usar(e.x,e.z);
    const p=g.currentZone.portals.find(p=>p.targetZone==='sendero_molino');
    g.playerGroup.position.set(p.x,0,p.z);g.updateProximityPrompts();const lab=g.nearestInteractLabel;g.triggerInteract();
    return lab;})()`);
  await esperaCambioZona(ev, 'sendero_molino');
  const fueraSV = JSON.parse(await ev(`(()=>{const g=game.interno;
    const fuera={zone:g.currentZone.id,altar:{...g.altar},flama:!!g.altarSesion.flamaSela,braseros:Object.keys(g.altarSesion.braseros).length,enemigos:g.enemies.filter(q=>!q.dead&&q.id.startsWith('altar_oleada_')).length,lab:${JSON.stringify(svLab)}};
    const v=g.currentZone.portals.find(p=>p.targetZone==='altar_helado');g.enemies=[];g.playerGroup.position.set(v.x,0,v.z);g.updateProximityPrompts();g.paused=true;g.triggerInteract();
    return JSON.stringify(fuera);})()`));
  await esperaCambioZona(ev, 'altar_helado');
  const vueltaSV = JSON.parse(await ev(`(()=>{const g=game.interno;
    const res=JSON.stringify({zone:g.currentZone.id,altar:{...g.altar},flama:!!(g.altarSesion.flamaSela&&g.altarSesion.flamaSela.visible),braseros:Object.keys(g.altarSesion.braseros).length,enemigos:g.enemies.filter(q=>!q.dead&&q.id.startsWith('altar_oleada_')).length,lights:AT.lights()});g.paused=false;return res;})()`));
  const salirVolver = { fuera: fueraSV, vuelta: vueltaSV };
  ve(salirVolver.fuera.zone === 'sendero_molino' && /Volver/.test(salirVolver.fuera.lab || '') && salirVolver.fuera.altar.frio === 0 && salirVolver.fuera.altar.llama === 0 && salirVolver.fuera.altar.encendidos === 0 && salirVolver.fuera.altar.oleada === 0 && salirVolver.fuera.altar.deshielo === 0 && salirVolver.fuera.braseros === 0 && !salirVolver.fuera.flama && salirVolver.fuera.enemigos === 0, 'al salir de la zona se limpian medidor, llama, deshielo, tiempos y enemigos', salirVolver.fuera);
  ve(salirVolver.vuelta.zone === 'altar_helado' && salirVolver.vuelta.altar.frio === 0 && salirVolver.vuelta.altar.llama === 0 && salirVolver.vuelta.altar.encendidos === 0 && salirVolver.vuelta.altar.oleada === 0 && salirVolver.vuelta.altar.deshielo === 0 && salirVolver.vuelta.braseros === 0 && !salirVolver.vuelta.flama && salirVolver.vuelta.enemigos === 0 && salirVolver.vuelta.lights.puzle.every((p) => !p.hecha) && salirVolver.vuelta.lights.ent.hecha, 'al volver la sala arranca limpia y sin enemigos', salirVolver.vuelta);

  // 8. Antes de vencer, el altar no da el Colmillo y la pista sale una sola vez y fuera de pelea
  const relicia = JSON.parse(await ev(`(()=>{const g=game.interno;const i=g.currentZone.interactables.find(i=>i.id==='shrine_frost_fang');
    g.progress.marcas=(g.progress.marcas||[]).filter(m=>m!=='altar_helado_pista_vista');
    g.playerGroup.position.set(i.x,0,i.z+1.8);g.updateProximityPrompts();const lab=g.nearestInteractLabel;g.triggerInteract();
    const dlg1=g.activeDialogueId, screen1=g.screen;
    if(g.screen==='dialogue'){g.hud.dlgLockoutTimer=0;g.handleDialogueChoice(0);}
    const trasCerrar=g.screen;
    g.triggerInteract();
    const dlg2=g.activeDialogueId, screen2=g.screen;
    return JSON.stringify({lab,toast:document.querySelector('#toast-banner')?.textContent||'',arma:g.progress.unlockedWeapons.includes('weapon.frost_fang'),dlg1,screen1,trasCerrar,dlg2,screen2});})()`));
  ve(/Altar Helado/.test(relicia.lab || '') && /hielo/i.test(relicia.toast) && !relicia.arma, 'el altar con hielo no da el Colmillo', relicia);
  ve(relicia.dlg1 === 'altar_helado_pista' && relicia.screen1 === 'dialogue' && relicia.trasCerrar === 'playing' && !relicia.dlg2 && relicia.screen2 === 'playing', 'la pista del Altar Helado sale una sola vez y no reaparece al volver a tocarlo', relicia);

  // 8a. Con braseros encendidos o en oleada, la pista no corta la pelea ni congela los braseros
  const pistaPelea = JSON.parse(await ev(`(()=>{const g=game.interno;AT.fresh();AT.clearFrio();g.altarSesion.frioPausa=120;
    g.progress.marcas=(g.progress.marcas||[]).filter(m=>m!=='altar_helado_pista_vista');
    const L=AT.lights();AT.usar(L.ent.x,L.ent.z);AT.usar(L.puzle[0].x,L.puzle[0].z);
    const tAntes=g.altarSesion.braseros[L.puzle[0].id];
    const i=g.currentZone.interactables.find(i=>i.id==='shrine_frost_fang');
    g.playerGroup.position.set(i.x,0,i.z+1.8);g.updateProximityPrompts();g.triggerInteract();
    const screenBras=g.screen, dlgBras=g.activeDialogueId;
    game.sim(1.0);
    const tDesp=g.altarSesion.braseros[L.puzle[0].id];
    // Forzar oleada activa y volver a tocar el altar
    g.altar.oleada=1;g.altarSesion.fase='lucha';
    g.triggerInteract();
    const screenOl=g.screen, dlgOl=g.activeDialogueId;
    const marcaSinSalir=(g.progress.marcas||[]).includes('altar_helado_pista_vista');
    g.altar.oleada=0;g.altarSesion.fase='ninguna';
    return JSON.stringify({screenBras,dlgBras,tAntes,tDesp,screenOl,dlgOl,marcaSinSalir});})()`));
  ve(pistaPelea.screenBras === 'playing' && !pistaPelea.dlgBras && pistaPelea.tDesp < pistaPelea.tAntes - 0.5 && pistaPelea.screenOl === 'playing' && !pistaPelea.dlgOl && !pistaPelea.marcaSinSalir, 'la pista no corta oleadas ni congela los braseros encendidos', pistaPelea);

  // 8b. Un brasero encendido se consume y se apaga a su hora; el de la entrada no se consume
  const consumo = JSON.parse(await ev(`(()=>{const g=game.interno;AT.fresh();AT.clearFrio();g.altarSesion.frioPausa=120;
    const L=AT.lights();const e=L.ent;const p=L.puzle[0];
    AT.usar(e.x,e.z);const lab=AT.usar(p.x,p.z);
    g.playerGroup.position.set(e.x+1,0,e.z);g.updateProximityPrompts();
    game.sim(23.4);const pieza=g.currentZone.mazmorra.piezas.find(q=>q.id===p.id);
    const casi={hecha:pieza.hecha,rest:g.altarSesion.braseros[p.id],enc:g.altar.encendidos};
    game.sim(0.9);const fin=AT.lights();
    const apag={hecha:fin.puzle.find(q=>q.id===p.id).hecha,visible:pieza.parte.visible,enc:g.altar.encendidos,rest:g.altarSesion.braseros[p.id]??null};
    game.sim(30);const ent=AT.lights().ent.hecha;
    return JSON.stringify({lab,casi,apag,ent});})()`));
  ve(/Encender/.test(consumo.lab||'') && consumo.casi.hecha && consumo.casi.rest > 0.35 && consumo.casi.rest < 0.85 && consumo.casi.enc === 1, 'el brasero encendido sigue vivo justo antes de cumplir 24 s', consumo.casi);
  ve(!consumo.apag.hecha && !consumo.apag.visible && consumo.apag.enc === 0 && consumo.apag.rest === null, 'el brasero encendido se consume y se apaga a su hora', consumo.apag);
  ve(consumo.ent === true, 'el brasero de la entrada no se consume', consumo.ent);

  // 8c. En los ultimos 6 s la llama del brasero se encoge y parpadea
  const aviso = JSON.parse(await ev(`(()=>{const g=game.interno;AT.fresh();AT.clearFrio();g.altarSesion.frioPausa=120;
    const L=AT.lights();const e=L.ent;const p=L.puzle[0];
    AT.usar(e.x,e.z);AT.usar(p.x,p.z);
    const pieza=g.currentZone.mazmorra.piezas.find(q=>q.id===p.id);
    game.sim(17.4);const restAntes=pieza.parte.children.map(c=>c.scale.x);const resta=g.altarSesion.braseros[p.id];
    game.sim(1.2);const restB=g.altarSesion.braseros[p.id];const xs=[];
    for(let i=0;i<24;i++){game.sim(1/60);xs.push(Math.max(...pieza.parte.children.map(c=>c.scale.x)));}
    return JSON.stringify({resta,restB,normal:Math.max(...restAntes),min:Math.min(...xs),max:Math.max(...xs),hecha:pieza.hecha});})()`));
  ve(aviso.resta > 6 && aviso.normal === 1 && aviso.restB < 6 && aviso.max < 0.9 && aviso.max - aviso.min > 0.15 && aviso.hecha, 'en los ultimos 6 s la llama del brasero se encoge y parpadea', aviso);

  // 8d. Avivar con la llama en la mano; sin llama se coge, como antes
  const avivar = JSON.parse(await ev(`(()=>{const g=game.interno;AT.fresh();AT.clearFrio();g.altarSesion.frioPausa=120;
    const L=AT.lights();const e=L.ent;const p=L.puzle[0];
    AT.usar(e.x,e.z);AT.usar(p.x,p.z);
    game.sim(5);const restBajo=g.altarSesion.braseros[p.id];
    AT.usar(e.x,e.z);const lab=AT.usar(p.x,p.z);
    const tras={label:lab,rest:g.altarSesion.braseros[p.id],llama:g.altar.llama,hecha:AT.lights().puzle.find(q=>q.id===p.id).hecha};
    g.altar.llama=0;const sinLlama=AT.usar(p.x,p.z);const trasSin={label:sinLlama,llama:g.altar.llama};
    const conLlama=AT.usar(p.x,p.z);const trasCon={label:conLlama,llama:g.altar.llama,rest:g.altarSesion.braseros[p.id]};
    return JSON.stringify({restBajo,tras,trasSin,trasCon});})()`));
  ve(avivar.restBajo < 20 && avivar.restBajo > 18, 'el brasero baja de 20 s antes de poder avivarse', avivar.restBajo);
  ve(/Avivar el brasero/.test(avivar.tras.label||'') && avivar.tras.rest > 23.8 && avivar.tras.llama > 5.5 && avivar.tras.hecha, 'con llama, E aviva el brasero y lo devuelve a su duracion', avivar.tras);
  ve(/Coger la llama/.test(avivar.trasSin.label||'') && avivar.trasSin.llama === 6, 'sin llama, E sobre un brasero encendido coge la llama', avivar.trasSin);
  ve(/Coger la llama/.test(avivar.trasCon.label||'') && !/Avivar/.test(avivar.trasCon.label||''), 'con llama y mas de 20 s no aparece Avivar', avivar.trasCon);

  // 8e. Alcance 1,7 m y siempre el brasero mas cercano
  const alcance = JSON.parse(await ev(`(()=>{const g=game.interno;AT.fresh();AT.clearFrio();g.altarSesion.frioPausa=120;
    const p=AT.lights().puzle.find(q=>Math.abs(q.x-9)<.01&&Math.abs(q.z-1)<.01);
    g.altar.llama=0;
    const lejos=AT.nea(p.x,p.z,1.72,0);
    const cerca=AT.nea(p.x,p.z,1.65,0);
    const m=g.currentZone.mazmorra;const ps=AT.lights().puzle;
    const a=m.piezas.find(q=>q.id===ps[2].id), b=m.piezas.find(q=>q.id===ps[5].id);
    const orig={ax:a.x,az:a.z,agx:a.g.position.x,agz:a.g.position.z,bx:b.x,bz:b.z,bgx:b.g.position.x,bgz:b.g.position.z};
    a.x=0;a.z=-8;a.g.position.set(0,0,-8);b.x=.9;b.z=-8;b.g.position.set(.9,0,-8);
    const e=AT.lights().ent;AT.usar(e.x,e.z);g.playerGroup.position.set(0,0,-7.3);g.updateProximityPrompts();g.triggerInteract();
    g.altar.llama=0;
    g.playerGroup.position.set(0,0,-7.3);g.updateProximityPrompts();const labCercaA=g.nearestInteractLabel;
    g.playerGroup.position.set(.9,0,-7.3);g.updateProximityPrompts();const labCercaB=g.nearestInteractLabel;
    a.x=orig.ax;a.z=orig.az;a.g.position.set(orig.agx,0,orig.agz);b.x=orig.bx;b.z=orig.bz;b.g.position.set(orig.bgx,0,orig.bgz);
    return JSON.stringify({lejos,cerca,labCercaA,labCercaB});})()`));
  ve(!/Brasero apagado|Encender/.test(alcance.lejos||'') && /Brasero apagado/.test(alcance.cerca||''), 'a 1,72 m no se interactua y a 1,65 m si', alcance);
  ve(/Coger la llama/.test(alcance.labCercaA||'') && /Brasero apagado/.test(alcance.labCercaB||''), 'entre dos braseros en alcance elige siempre el mas cercano', alcance);

  // 8f. Se llega a los siete braseros con 1,7 m con el choque del brasero activo
  const llega = JSON.parse(await ev(`(()=>{const g=game.interno;AT.fresh();AT.clearFrio();g.altarSesion.frioPausa=120;
    const tk=(t,code)=>window.dispatchEvent(new KeyboardEvent(t,{code,bubbles:true}));
    const m=g.currentZone.mazmorra;const todas=m.piezas.filter(p=>p.tipo==='i');
    const res=[];
    for(const p of todas){
      let mejor=null;
      for(const [dx,dz,key] of [[1,0,'KeyA'],[-1,0,'KeyD'],[0,1,'KeyW'],[0,-1,'KeyS']]){
        g.playerGroup.position.set(p.x+dx*1.5,0,p.z+dz*1.5);
        g.velSela.set(0,0);g.mazSesion.ult.delete('sela');
        game.sim(1/60);
        tk('keydown',key);for(let i=0;i<70;i++)game.sim(1/60);tk('keyup',key);game.sim(2/60);
        const d=Math.hypot(g.playerGroup.position.x-p.x,g.playerGroup.position.z-p.z);
        g.updateProximityPrompts();const lab=g.nearestInteractLabel;
        if(lab&&(!mejor||d<mejor.d))mejor={d:+d.toFixed(2),lab,key};
      }
      res.push({id:p.id,x:p.x,z:p.z,mejor});
    }
    for(const k of ['KeyW','KeyA','KeyS','KeyD'])if(g.keys.has(k))tk('keyup',k);
    return JSON.stringify({res});})()`));
  ve(llega.res.length===7 && llega.res.every((r)=>r.mejor && r.mejor.d<=1.7 && r.mejor.lab), 'se llega a los siete braseros con 1,7 m incluso con su choque', llega.res);

  // 8g. Deshielo: solo sube con los dos braseros del altar y se para si falta uno
  const deshielo = JSON.parse(await ev(`(()=>{const g=game.interno;AT.fresh();AT.clearFrio();g.altarSesion.frioPausa=120;
    const L=AT.lights();const e=L.ent;const altar=L.puzle.filter(p=>p.altar);
    const coords=altar.map(p=>[p.x,p.z]);
    AT.usar(e.x,e.z);AT.usar(altar[0].x,altar[0].z);game.sim(3);
    const unSolo=g.altar.deshielo;
    AT.usar(e.x,e.z);AT.usar(altar[1].x,altar[1].z);game.sim(2);
    const st=AT.state();
    const dos={deshielo:g.altar.deshielo,escala:st.hieloEscala,opacidad:st.hieloOpacidad};
    const off=g.currentZone.mazmorra.piezas.find(q=>q.id===altar[1].id);g.altarSesion.braseros[off.id]=0.01;game.sim(0.2);
    const d1=g.altar.deshielo;game.sim(2);const d2=g.altar.deshielo;
    return JSON.stringify({coords,unSolo,dos,d1,d2,offHecha:off.hecha});})()`));
  ve(deshielo.coords.length === 2 && deshielo.coords.every((c) => Math.abs(c[0]) === 5 && c[1] === -15) && deshielo.coords[0][0] !== deshielo.coords[1][0], 'dos braseros flanquean el altar en x +-5, z -15', deshielo.coords);
  ve(deshielo.unSolo === 0, 'con un solo brasero del altar el deshielo no sube', deshielo.unSolo);
  ve(deshielo.dos.deshielo > 0.04 && deshielo.dos.deshielo < 0.06 && deshielo.dos.escala < 1 && deshielo.dos.opacidad < 0.5, 'con los dos braseros del altar el deshielo sube', deshielo.dos);
  ve(!deshielo.offHecha && Math.abs(deshielo.d2 - deshielo.d1) < 1e-6 && deshielo.d2 > 0, 'si falta uno de los dos el deshielo se para y no retrocede', deshielo);

  // 8h. Foto del deshielo a la mitad, con el bloque encogido, aclarado y goteando
  const medio = JSON.parse(await ev(`(()=>{const g=game.interno;AT.fresh();AT.clearFrio();g.altarSesion.frioPausa=300;
    const L=AT.lights();const e=L.ent;const altar=L.puzle.filter(p=>p.altar);
    AT.usar(e.x,e.z);for(const a of altar){AT.usar(a.x,a.z);}
    let gotas=0;const orig=g.vfxParticles.burst.bind(g.vfxParticles);
    g.vfxParticles.burst=(...args)=>{if(args[3]===0x9fdcff)gotas++;return orig(...args);};
    game.sim(20);
    g.vfxParticles.burst=orig;
    const st=AT.state();
    return JSON.stringify({deshielo:g.altar.deshielo,escala:st.hieloEscala,opacidad:st.hieloOpacidad,gotas,espada:st.espada,hielo:st.hielo,enc:st.altar.encendidos,rest:Object.values(g.altarSesion.braseros)});})()`));
  ve(medio.deshielo > 0.48 && medio.deshielo < 0.52 && medio.enc === 2 && medio.rest.every((v)=>v>3.0), 'a los 20 s con los dos del altar el deshielo va por la mitad', medio);
  ve(medio.escala > 0.70 && medio.escala < 0.75 && medio.opacidad > 0.25 && medio.opacidad < 0.4 && medio.hielo && medio.espada, 'el bloque de hielo encoge y se aclara sin destapar la espada', medio);
  ve(medio.gotas > 0, 'el hielo que se derrite gotea con particulas', medio.gotas);
  await ev(`(()=>{const g=game.interno;g.altarSesion.frioPausa=300;g.altar.frio=0;g.playerGroup.position.set(0,0,-11.2);g.camFocusX=0;g.camFocusZ=-11.2;game.setCameraDistance(100);return 1;})()`);
  await w(450); await foto('deshielo_medio');
  await ev(`(()=>{const g=game.interno;AT.fresh();AT.clearFrio();g.altarSesion.frioPausa=300;const L=AT.lights();const e=L.ent;
    AT.usar(e.x,e.z);for(const a of L.puzle.filter(p=>p.altar)){AT.usar(a.x,a.z);}
    g.playerGroup.position.set(0,0,-12.3);g.camFocusX=0;g.camFocusZ=-12.3;game.setCameraDistance(75);return 1;})()`);
  await w(500); await foto('altar_cerca');
  await ev(`game.setCameraDistance(100)`);

  // 8i. Justeza: robot con entradas reales enciende los seis sin rivales
  const vuelta = JSON.parse(await ev('AT.vuelta()'));
  const ratio = vuelta.t / vuelta.duraBrasero;
  ve(vuelta.altar.oleada === 1 && vuelta.labels.length === 6 && vuelta.labels.every((l)=>/Encender/.test(l||'')), 'el robot enciende los seis con E real y abre la primera oleada', {t:vuelta.t,labels:vuelta.labels,dists:vuelta.dists});
  ve(Math.abs(vuelta.llamaInicial-6)<0.1 && vuelta.duraBrasero>0, 'la llama dura 6 s y el brasero marca su duracion', {llama:vuelta.llamaInicial,dura:vuelta.duraBrasero});
  ve(ratio>=0.55 && ratio<=0.75, 'la vuelta completa ocupa entre el 55 % y el 75 % de DURA_BRASERO', {t:vuelta.t,dura:vuelta.duraBrasero,ratio:+ratio.toFixed(3)});
  ve(vuelta.maxTramo <= 0.75*vuelta.llamaInicial, 'ningun tramo entre braseros vecinos gasta mas del 75 % de la llama', {max:vuelta.maxTramo,limite:+(0.75*vuelta.llamaInicial).toFixed(2),tiempos:vuelta.tiempos});

  // 9. Seis braseros abren las tres oleadas; cada tanda apaga uno que se puede volver a encender
  const ola1 = JSON.parse(await ev(`(()=>{const g=game.interno;AT.fresh();AT.clearFrio();g.altarSesion.frioPausa=200;const L=AT.lights();const e=L.ent;const ps=L.puzle;
    const enc=[];let llamaTrasEncender=0;
    for(let i=0;i<ps.length;i++){AT.usar(e.x,e.z);const l=AT.usar(ps[i].x,ps[i].z);const q=AT.lights().puzle.find(z=>z.id===ps[i].id);enc.push({label:l,hecha:q.hecha,enc:g.altar.encendidos,oleada:g.altar.oleada,altar:ps[i].altar});if(i===ps.length-1)llamaTrasEncender=g.altar.llama;}
    game.sim(.15);const st=AT.state();
    return JSON.stringify({enc,llamaTrasEncender,altar:st.altar,enemigos:st.enemigos,reja:st.reja,lights:AT.lights()});})()`));
  ve(ola1.enc.slice(0,-1).every((x) => x.oleada === 0) && ola1.enc.at(-2).enc === 5 && ola1.enc.at(-1).oleada === 1, 'seis braseros: los cinco primeros no abren oleada y el sexto inicia la 1', ola1.enc);
  const en1 = ola1.enemigos.filter((e) => e.id.startsWith('altar_oleada_1_'));
  ve(ola1.altar.oleada === 1 && en1.length === 3 && en1.every((e) => e.kind === 'sabueso_tormenta'), 'oleada 1: 3 sabuesos', en1);
  ve(ola1.reja && ola1.altar.encendidos === 5 && ola1.lights.puzle.filter((p) => p.hecha).length === 5, 'al empezar la oleada se apaga un brasero y la reja cierra la salida', { reja: ola1.reja, enc: ola1.altar.encendidos, lights: ola1.lights.puzle });
  ve(ola1.lights.puzle.filter((p) => p.altar).every((p) => p.hecha), 'la primera oleada no apaga ninguno de los dos braseros del altar', ola1.lights.puzle.filter((p) => p.altar));
  const portalCerrado = JSON.parse(await ev(`(()=>{const g=game.interno;const p=g.currentZone.portals.find(p=>p.targetZone==='sendero_molino');
    g.playerGroup.position.set(p.x,0,p.z);g.updateProximityPrompts();const lab=g.nearestInteractLabel;g.triggerInteract();
    return JSON.stringify({lab,zone:g.currentZone.id});})()`));
  ve(portalCerrado.zone === 'altar_helado' && /cierra durante las oleadas/i.test(portalCerrado.lab || ''), 'durante la oleada la salida esta cerrada', portalCerrado);
  // Captura de la oleada: Sela frente a los enemigos
  await ev(`(()=>{const g=game.interno;g.playerGroup.position.set(0,0,1);g.progress.hp=g.progress.maxHp;})()`);
  await w(650); await foto('oleada');
  const reencender = JSON.parse(await ev(`(()=>{const g=game.interno;const apag=AT.lights().puzle.find(p=>!p.hecha),e=AT.lights().ent;
    AT.usar(e.x,e.z);const l=AT.usar(apag.x,apag.z);return JSON.stringify({l,hecha:AT.lights().puzle.find(p=>p.id===apag.id).hecha,enc:g.altar.encendidos,oleada:g.altar.oleada});})()`));
  ve(reencender.hecha && reencender.enc === 6 && reencender.oleada === 1, 'durante la oleada se puede volver a encender el brasero apagado', reencender);
  // Foto de los seis braseros encendidos a la vez durante la oleada 1
  await ev(`(()=>{const g=game.interno;g.playerGroup.position.set(0,0,-2);g.camFocusX=0;g.camFocusZ=-2;g.altarSesion.frioPausa=200;
    g.cameraDistancePercent=215;g.smoothCamDist=11.8*2.15;
    for(const s of ['#ui-root','#interact-prompt','#toast-banner']){const h=document.querySelector(s);if(h)h.style.visibility='hidden';}
    return 1;})()`);
  await w(500); await foto('seis');
  await ev(`(()=>{for(const s of ['#ui-root','#interact-prompt','#toast-banner']){const h=document.querySelector(s);if(h)h.style.visibility='';}
    game.interno.cameraDistancePercent=100;game.interno.smoothCamDist=11.8;game.setCameraDistance(100);return 1;})()`);

  const ola2 = JSON.parse(await ev(`(()=>{const g=game.interno;const n=AT.matarOleada(1);game.sim(.9);const st=AT.state();return JSON.stringify({n,altar:st.altar,enemigos:st.enemigos,lights:AT.lights()});})()`));
  const en2 = ola2.enemigos.filter((e) => e.id.startsWith('altar_oleada_2_'));
  ve(ola2.altar.oleada === 2 && en2.length === 3 && en2.filter((e) => e.kind === 'sabueso_tormenta').length === 2 && en2.filter((e) => e.kind === 'vigia_escarcha').length === 1, 'oleada 2: 2 sabuesos y 1 Vigía Glacial', en2);
  ve(ola2.altar.encendidos === 5, 'al empezar la oleada 2 se apaga otro brasero', ola2.altar);
  const ola3 = JSON.parse(await ev(`(()=>{const g=game.interno;const n=AT.matarOleada(2);game.sim(.9);const st=AT.state();return JSON.stringify({n,altar:st.altar,enemigos:st.enemigos});})()`));
  const en3 = ola3.enemigos.filter((e) => e.id.startsWith('altar_oleada_3_'));
  ve(ola3.altar.oleada === 3 && en3.length === 3 && en3.filter((e) => e.kind === 'guardian').length === 2 && en3.filter((e) => e.kind === 'vigia_escarcha').length === 1, 'oleada 3: 2 Guardianes Congelados y 1 Vigía', en3);

  // 10. Tercera oleada con deshielo a medias: avisa una vez, abre la salida, y luego se completa el deshielo
  const parcial = JSON.parse(await ev(`(()=>{const g=game.interno;AT.clearFrio();g.altarSesion.frioPausa=200;
    g.altar.deshielo=0.4;
    const L=AT.lights();const e=L.ent;const altar=L.puzle.filter(p=>p.altar);
    for(const a of altar){const q=g.currentZone.mazmorra.piezas.find(p=>p.id===a.id);if(!q.hecha){AT.usar(e.x,e.z);AT.usar(a.x,a.z);}if(g.altarSesion.braseros[q.id]!=null)g.altarSesion.braseros[q.id]=24;}
    const orig=g.hud.toast;const aviso={n:0,txt:''};
    g.hud.toast=function(txt,dur,...rest){if(/El hielo cede/.test(String(txt))){aviso.n++;aviso.txt=String(txt);}return orig.call(g.hud,txt,dur,...rest);};
    const n=AT.matarOleada(3);game.sim(1.0);
    const st=AT.state(),rec=AT.recompensa();
    game.sim(1.0);
    const portal=g.currentZone.portals.find(q=>q.targetZone==='sendero_molino');
    g.playerGroup.position.set(portal.x,0,portal.z);g.updateProximityPrompts();const labPortal=g.nearestInteractLabel;
    return JSON.stringify({n,altar:st.altar,sesionFase:st.sesion.fase,reja:st.reja,hielo:st.hielo,trozos:st.trozos,haz:st.haz,espada:st.espada,rec,aviso,labPortal,enemigos:st.enemigos});})()`));
  ve(parcial.n === 3 && parcial.altar.oleada === 3 && parcial.altar.resuelto === false && parcial.sesionFase === 'hielo' && parcial.enemigos.length === 0, 'tercera oleada vencida con el deshielo a medias: no resuelve ni salen mas rivales', parcial);
  ve(parcial.reja === false && /Volver/.test(parcial.labPortal || '') && parcial.aviso.n === 1 && /El hielo cede\. Mantén encendidos los dos braseros del altar\./.test(parcial.aviso.txt) && parcial.rec.tieneArma === false, 'al vencer la tercera con deshielo a medias avisa una vez y abre la salida', {aviso:parcial.aviso,reja:parcial.reja,lab:parcial.labPortal,rec:parcial.rec});
  const completoP = JSON.parse(await ev(`(()=>{const g=game.interno;const L=AT.lights();const e=L.ent;const altar=L.puzle.filter(p=>p.altar);
    for(const a of altar){const q=g.currentZone.mazmorra.piezas.find(p=>p.id===a.id);if(!q.hecha){AT.usar(e.x,e.z);AT.usar(a.x,a.z);}if(g.altarSesion.braseros[q.id]!=null)g.altarSesion.braseros[q.id]=24;}
    let t=0;while(t<30&&!g.altar.resuelto){game.sim(.5);t+=.5;if(!g.altar.resuelto){for(const a of altar){const q=g.currentZone.mazmorra.piezas.find(p=>p.id===a.id);if(!q.hecha||(g.altarSesion.braseros[q.id]??0)<2){if(g.altar.llama<=0)AT.usar(e.x,e.z);AT.usar(a.x,a.z);}}}}
    const st=AT.state(),rec=AT.recompensa();
    const toast=document.querySelector('#toast-banner')?.textContent||'';
    const notaNueva=g.progress.journalNotes.filter(x=>/Colmillo|escarcha/i.test(x)).length;
    return JSON.stringify({t,altar:st.altar,reja:st.reja,hielo:st.hielo,trozos:st.trozos,haz:st.haz,espada:st.espada,rec,toast,notaNueva,enemigos:st.enemigos});})()`));
  ve(completoP.altar.resuelto && completoP.altar.oleada === 3 && completoP.altar.deshielo === 1 && completoP.hielo === false && completoP.trozos && completoP.haz && completoP.espada && !completoP.reja, 'al completar el deshielo se rompe el hielo, aparece el haz y flota la espada', completoP);
  ve(completoP.rec.tieneArma && completoP.rec.armas === 1 && completoP.rec.recetas && completoP.rec.notas > 0 && completoP.rec.mazmorras === 1, 'el premio da el Colmillo, la nota y su receta una vez', completoP.rec);
  await ev(`(()=>{const g=game.interno;AT.dismiss();g.altar.frio=0;g.playerGroup.position.set(0,0,-11);})()`);
  await w(700); await foto('premio');
  const premioUna = JSON.parse(await ev(`(()=>{const g=game.interno;const antes=AT.recompensa();const i=g.currentZone.interactables.find(i=>i.id==='shrine_frost_fang');
    g.playerGroup.position.set(i.x,0,i.z+1.8);g.updateProximityPrompts();const lab=g.nearestInteractLabel;g.triggerInteract();
    const despues=AT.recompensa();const toast=document.querySelector('#toast-banner')?.textContent||'';
    return JSON.stringify({lab,toast,antes,despues,screen:g.screen,dlg:g.activeDialogueId});})()`));
  ve(/ya recogido/i.test(premioUna.lab || '') && /ya llevas/i.test(premioUna.toast) && JSON.stringify(premioUna.antes) === JSON.stringify(premioUna.despues) && premioUna.screen === 'playing' && !premioUna.dlg, 'el Colmillo y su receta no se repiten ni reabren la pista', premioUna);
  // Al salir y volver, la sala sigue resuelta y sin enemigos
  const rvLab = await ev(`(()=>{const g=game.interno;const p=g.currentZone.portals.find(p=>p.targetZone==='sendero_molino');
    g.playerGroup.position.set(p.x,0,p.z);g.updateProximityPrompts();const lab=g.nearestInteractLabel;g.triggerInteract();
    return lab;})()`);
  await esperaCambioZona(ev, 'sendero_molino');
  const rvZ1 = await ev(`(()=>{const g=game.interno;const z1=g.currentZone.id;const v=g.currentZone.portals.find(p=>p.targetZone==='altar_helado');g.enemies=[];g.playerGroup.position.set(v.x,0,v.z);g.updateProximityPrompts();g.triggerInteract();return z1;})()`);
  await esperaCambioZona(ev, 'altar_helado');
  const resueltaVuelta = JSON.parse(await ev(`(()=>{const g=game.interno;const st=AT.state();return JSON.stringify({lab:${JSON.stringify(rvLab)},z1:${JSON.stringify(rvZ1)},zone:g.currentZone.id,altar:st.altar,hielo:st.hielo,trozos:st.trozos,haz:st.haz,reja:st.reja,enemigos:st.enemigos});})()`));
  ve(resueltaVuelta.z1 === 'sendero_molino' && /Volver/.test(resueltaVuelta.lab || '') && resueltaVuelta.zone === 'altar_helado' && resueltaVuelta.altar.resuelto && resueltaVuelta.altar.oleada === 3 && !resueltaVuelta.hielo && resueltaVuelta.trozos && resueltaVuelta.haz && !resueltaVuelta.reja && resueltaVuelta.enemigos.length === 0, 'al salir con el premio la salida se abre y al volver sigue resuelta sin enemigos', resueltaVuelta);

  // 11. Partida vieja con el Colmillo: la sala sale ya resuelta
  await ev(`(()=>{const g=game.interno;const s=JSON.parse(JSON.stringify(g.progress));g.unsubAutoSave?.();
    s.zone='altar_helado';s.playerX=0;s.playerZ=17;
    s.unlockedWeapons=['weapon.cracked_sword','weapon.frost_fang'];s.equippedWeapon='weapon.cracked_sword';
    s.mazmorras=[];s.discoveredRooms=['vado_ceniza','sendero_molino'];delete s.discoveredRecipes;
    s.bossesDefeated={centinela:false,maren:false,rey_ciego:false};s.pendingBossDrops=[];s.equipos=[];
    s.ownedEquipment=['armor.marked_rags','acc.none'];s.equippedArmor='armor.marked_rags';s.equippedAccessory='acc.none';
    s.inventory={potion_minor:3,antidote:2,crystal_splinter:1,resurrection_ember:1,quartz_dust:4,cracked_bolt:2};
    s.coins=0;s.level=1;s.xp=0;
    localStorage.setItem('juramento_cuarzo_save_v1',JSON.stringify(s));})()`);
  await carga('#btn-continue');
  const vieja = JSON.parse(await ev(`(()=>{const st=AT.state();const p=game.interno.progress;return JSON.stringify({zone:st.zone,altar:st.altar,hielo:st.hielo,trozos:st.trozos,haz:st.haz,espada:st.espada,reja:st.reja,enemigos:st.enemigos,receta:p.discoveredRecipes.includes('craft_ash_vest_t2'),arma:p.unlockedWeapons.filter(w=>w==='weapon.frost_fang').length});})()`));
  ve(vieja.zone === 'altar_helado' && vieja.altar.resuelto && vieja.altar.oleada === 3 && vieja.altar.encendidos === 6 && !vieja.hielo && vieja.trozos && vieja.haz && !vieja.reja && vieja.enemigos.length === 0 && vieja.receta, 'partida vieja con el Colmillo: la sala sale resuelta y con su receta', vieja);

  // 12. Morir en la oleada no encierra; reintentar deja la sala al principio
  const muerte = JSON.parse(await ev(`(()=>{const g=game.interno;
    const p=g.progress;p.unlockedWeapons=p.unlockedWeapons.filter(w=>w!=='weapon.frost_fang');p.mazmorras=p.mazmorras.filter(m=>!m.startsWith('altar_helado'));
    AT.fresh();AT.clearFrio();
    for(const q of AT.lights().puzle) AT.golpeMagia(q.x,q.z,'fire');
    const ola=g.altar.oleada, enem0=g.enemies.filter(e=>!e.dead&&e.id.startsWith('altar_oleada_')).length;
    p.inventory.resurrection_ember=0;p.hp=Math.min(p.hp,12);g.invulnTimer=0;g.parryWindowTimer=0;g.blockActive=false;g.caidaMuerte=0;
    g.damagePlayer(99999,undefined,0,0,undefined,true);
    const st=AT.state();
    const portal=g.currentZone.portals.find(q=>q.targetZone==='sendero_molino');g.playerGroup.position.set(portal.x,0,portal.z);g.updateProximityPrompts();const labTrasMuerte=g.nearestInteractLabel;
    return JSON.stringify({ola,enem0,screen:st.screen,altar:st.altar,reja:st.reja,labTrasMuerte,enem:st.enemigos.length});})()`));
  ve(muerte.ola === 1 && muerte.enem0 === 3 && muerte.screen === 'gameover' && muerte.altar.oleada === 0 && !muerte.reja && /Volver/.test(muerte.labTrasMuerte || ''), 'morir en la oleada abre la salida y limpia el encierro', muerte);
  const reintento = JSON.parse(await ev(`(()=>{const g=game.interno;game.sim(2.2);const screenGo=g.screen;const cb=!!g.hud.endingActionCb;g.hud.confirmEndingAction();const st=AT.state();
    return JSON.stringify({screenGo,cb,screen:st.screen,zone:st.zone,altar:st.altar,reja:st.reja,enemigos:st.enemigos,pos:st.pos});})()`));
  ve(reintento.screenGo === 'gameover' && reintento.cb && reintento.screen === 'playing' && reintento.zone === 'altar_helado' && reintento.altar.oleada === 0 && !reintento.reja && reintento.enemigos.length === 0 && Math.hypot(reintento.pos[0], reintento.pos[1] - 17) < 1, 'reintentar tras morir devuelve a la entrada, sin oleada ni enemigos', reintento);

  // 13. Guardar y recargar en mitad de una oleada tampoco encierra
  const antesGuardar = JSON.parse(await ev(`(()=>{const g=game.interno;AT.fresh();AT.clearFrio();
    for(const q of AT.lights().puzle) AT.golpeMagia(q.x,q.z,'fire');
    game.sim(.15);const st=AT.state();g.progress.hp=g.progress.maxHp;
    return JSON.stringify({zone:st.zone,oleada:st.altar.oleada,enemigos:st.enemigos.length,reja:st.reja,hp:g.progress.hp,screen:g.screen});})()`));
  ve(antesGuardar.oleada === 1 && antesGuardar.enemigos === 3 && antesGuardar.reja, 'oleada en marcha antes de guardar', antesGuardar);
  await ev(`window.dispatchEvent(new Event('pagehide'))`); await w(600);
  await carga('#btn-continue');
  const cargadaPre = JSON.parse(await ev(`(()=>{const g=game.interno;const st=AT.state();
    const portal=g.currentZone.portals.find(q=>q.targetZone==='sendero_molino');g.playerGroup.position.set(portal.x,0,portal.z);g.updateProximityPrompts();const lab=g.nearestInteractLabel;g.triggerInteract();
    return JSON.stringify({zoneAntes:st.zone,altar:st.altar,hielo:st.hielo,reja:st.reja,enemigos:st.enemigos,lab});})()`));
  await esperaCambioZona(ev, 'sendero_molino');
  const cargada = { ...cargadaPre, zoneDespues: await ev(`game.interno.currentZone.id`) };
  ve(cargada.zoneAntes === 'altar_helado' && cargada.altar.oleada === 0 && cargada.altar.resuelto === false && cargada.hielo && !cargada.reja && cargada.enemigos.filter((e) => e.id.startsWith('altar_oleada_')).length === 0, 'recargar en mitad de la oleada deja la sala sin oleada, sin reja y sin enemigos', cargada);
  ve(/Volver/.test(cargada.lab || '') && cargada.zoneDespues === 'sendero_molino', 'tras recargar en mitad de la oleada se puede salir por la entrada', cargada);

  // 14. Salir a mitad de una oleada (forzado) limpia medidor, llama y enemigos
  const salirOleada = JSON.parse(await ev(`(()=>{const g=game.interno;g.loadZone('altar_helado',0,17);AT.clearFrio();
    const e=AT.lights().ent;AT.usar(e.x,e.z);for(const q of AT.lights().puzle) AT.golpeMagia(q.x,q.z,'fire');
    g.altar.frio=0.6;const enem0=g.enemies.filter(q=>!q.dead&&q.id.startsWith('altar_oleada_')).length,ola=g.altar.oleada;
    g.loadZone('sendero_molino',16.4,0);const fuera={zone:g.currentZone.id,altar:{...g.altar},enemigos:g.enemies.filter(q=>!q.dead&&q.id.startsWith('altar_oleada_')).length,flama:!!g.altarSesion.flamaSela};
    g.loadZone('altar_helado',0,17);const st=AT.state();
    return JSON.stringify({enem0,ola,fuera,vuelta:{zone:st.zone,altar:st.altar,enemigos:st.enemigos.filter(q=>q.id.startsWith('altar_oleada_')).length,reja:st.reja,lights:AT.lights()}});})()`));
  ve(salirOleada.enem0 === 3 && salirOleada.ola === 1 && salirOleada.fuera.zone === 'sendero_molino' && salirOleada.fuera.altar.frio === 0 && salirOleada.fuera.altar.llama === 0 && salirOleada.fuera.altar.oleada === 0 && salirOleada.fuera.enemigos === 0 && !salirOleada.fuera.flama, 'al cambiar de zona en oleada se limpian medidor, llama y enemigos', salirOleada.fuera);
  ve(salirOleada.vuelta.zone === 'altar_helado' && salirOleada.vuelta.altar.oleada === 0 && salirOleada.vuelta.enemigos === 0 && !salirOleada.vuelta.reja && salirOleada.vuelta.lights.puzle.every((p) => !p.hecha), 'al volver tras salir en oleada no quedan enemigos ni braseros encendidos', salirOleada.vuelta);
} catch (e) { roto = e.stack; } finally {
  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
  ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(roto || mal || logs.length ? 1 : 0);
}
