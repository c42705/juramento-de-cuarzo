// Un robot juega la historia entera con teclas reales, de la partida nueva al final. Fotos en .pruebas/partida_<ruta>_N.jpg
//   node --experimental-websocket tools/pruebas/partida.mjs pagar|rechazar|ignorar
// pagar -> Ceniza y Cristal (mide la caza de monedas y visita al mercader) · rechazar -> sello (y muerte a mitad) · ignorar -> ceniza (y recarga a mitad)
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { ESPERA_FUNDIDO_SRC } from './fundido.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', ruta = process.argv[2] || 'pagar', w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 8300 + process.pid % 300, PD = PW + 400, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);

// ---- lo que se ejecuta dentro de la pagina ----
function robot() {
  let D; const g = game.interno, P = () => g.playerGroup.position, tk = (t, code) => window.dispatchEvent(new KeyboardEvent(t, { code, bubbles: true }));
  const sim = (s) => { for (let i = 0; i < Math.round(s * 60); i++) { const h = g.progress.hp; game.sim(1 / 60); const b = g.getActiveBoss(), q = b ? b.arch.kind + b.phase : 'comunes'; if (h - g.progress.hp > (D.golpeMax[q] ?? 0)) D.golpeMax[q] = Math.round(h - g.progress.hp); } };
  const toca = (code, s = .05) => { tk('keydown', code); sim(s); tk('keyup', code); };
  const suelta = () => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) if (g.keys.has(k)) tk('keyup', k); };
  const rumbo = (dx, dz) => { const h = Math.hypot(dx, dz) || 1, q = { KeyD: dx / h > .38, KeyA: dx / h < -.38, KeyS: dz / h > .38, KeyW: dz / h < -.38 }; for (const k in q) if (q[k] !== g.keys.has(k)) tk(q[k] ? 'keydown' : 'keyup', k); };
  D = window.DATO = { golpes: 0, pociones: 0, alBorde: 0, bajas: 0, seg: 0, golpeMax: {} };
  const avisos = () => { let n = 0; while (g.hud.isAcquisitionPopupOpen() && n++ < 12) { sim(.5); toca('Enter'); sim(.2); } return n; };
  const camino = (x, z) => { // rejilla de un cuarto de metro (con medio metro no veia huecos estrechos junto al altar de Vado) y los mismos choques que el juego
    const b = g.currentZone.bounds, C = g.currentZone.colliders, s = .25, W = Math.ceil((b.maxX - b.minX) / s) + 1, H = Math.ceil((b.maxZ - b.minZ) / s) + 1, px = (i) => b.minX + i % W * s, pz = (i) => b.minZ + (i / W | 0) * s;
    const id = (a, c) => Math.max(0, Math.min(W - 1, Math.round((a - b.minX) / s))) + W * Math.max(0, Math.min(H - 1, Math.round((c - b.minZ) / s)));
    const M = g.currentZone.mazmorra?.solido, muro = (x, z) => { if (!M) return false; for (let r = Math.floor(z / 2 + 11) - 1, R = r + 2; r <= R; r++) for (let c = Math.floor(x / 2 + 11) - 1, F = c + 2; c <= F; c++) { const q = r < 0 || c < 0 || r > 21 || c > 21 ? 1 : M[r * 22 + c], h = q === 1 ? 1 : .5; if (q && Math.hypot(Math.max(0, Math.abs(x - (c - 10.5) * 2) - h), Math.max(0, Math.abs(z - (r - 10.5) * 2) - h)) < .45) return true; } return false; };
    const libre = (i) => !muro(px(i), pz(i)) && C.every((c) => Math.hypot(px(i) - c.x, pz(i) - c.z) > c.r + .47), a = id(P().x, P().z), v = new Map([[a, -1]]), q = [a]; let mejor = a, dm = 1e9;
    for (const k of q) { const d = Math.hypot(px(k) - x, pz(k) - z); if (d < dm) { dm = d; mejor = k; } if (d < .4) break; for (const [u, t] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = k % W + u, j = (k / W | 0) + t, n = j * W + i; if (i >= 0 && j >= 0 && i < W && j < H && !v.has(n) && libre(n)) { v.set(n, k); q.push(n); } } }
    const r = []; for (let k = mejor; k !== -1; k = v.get(k)) r.unshift([px(k), pz(k)]); return { r, falta: dm };
  };
  const cura = () => { const p = g.progress; if (p.hp > p.maxHp * .7) return; const i = p.quickItems.findIndex((q) => q && (p.inventory[q] ?? 0) > 0 && /potion|pocion|tonic|salve|herb/i.test(q)); if (i >= 0) { toca('Digit' + (5 + i)); D.pociones++; } if (p.hp < p.maxHp * ([.25, .4, .6, .7][g.getActiveBoss()?.phase ?? 0])) { p.hp = p.maxHp; D.alBorde++; } };
  const pelea = (max = 90) => { // golpes reales contra lo mas cercano; esquiva los avisos de los jefes
    let t = 0, ca = null, ci = 0, cn = 0; while (t < max && g.screen === 'playing') {
      const jefe = g.getActiveBoss(), e = g.enemies.filter((e) => !e.dead && (e === jefe || Math.hypot(e.x - P().x, e.z - P().z) < 6)).sort((a, b) => Math.hypot(a.x - P().x, a.z - P().z) - Math.hypot(b.x - P().x, b.z - P().z))[0]; if (!e) break;
      const d = Math.hypot(e.x - P().x, e.z - P().z), al = e.arch.isBoss ? [1.9, 2.5, 3.1][e.phase - 1] : 1.5; cura();
      if (d > al) { if (!ca || cn++ > 12) { ca = camino(e.x, e.z).r; ci = 0; cn = 0; } while (ci < ca.length - 1 && Math.hypot(ca[ci][0] - P().x, ca[ci][1] - P().z) < .45) ci++; const m = ca[ci]; if (ci < ca.length - 1) rumbo(m[0] - P().x, m[1] - P().z); else rumbo(e.x - P().x, e.z - P().z); sim(.05); t += .05; } else { rumbo(e.x - P().x, e.z - P().z); sim(.02); suelta(); toca(D.golpes % 5 === 4 ? 'KeyK' : 'KeyJ', .04); sim(.2); D.golpes++; t += .26; if (D.golpes % 23 === 22) toca('Digit1'); }
      if (e.dead) { D.bajas++; sim(.3); }
    } suelta(); D.seg += t; return t;
  };
  const ir = (x, z, r = 1) => { // anda con WASD; si alguien le corta el paso, pelea
    let n = 0, quieto = 0, c = camino(x, z), k = 0, a = { ...P() }; const z0 = g.currentZone.id;
    while (Math.hypot(P().x - x, P().z - z) > r && n++ < 2400) {
      if (g.screen !== 'playing' || g.currentZone.id !== z0) break; if (g.hud.isAcquisitionPopupOpen()) avisos();
      if (g.enemies.some((e) => !e.dead && !e.arch.isBoss && Math.hypot(e.x - P().x, e.z - P().z) < 2.6)) { pelea(30); c = camino(x, z); k = 0; }
      while (k < c.r.length - 1 && Math.hypot(c.r[k][0] - P().x, c.r[k][1] - P().z) < .45) k++; const m = c.r[Math.min(k, c.r.length - 1)]; rumbo(m[0] - P().x, m[1] - P().z); sim(.05);
      if (n % 20 === 0) { if (Math.hypot(P().x - a.x, P().z - a.z) < .3) { if (++quieto > 5) break; c = camino(x, z); k = 0; } a = { x: P().x, z: P().z }; }
    } suelta(); sim(.1); const d = Math.hypot(P().x - x, P().z - z); return { ok: d <= r + .05, d: +d.toFixed(2), falta: +c.falta.toFixed(2) };
  };
  const usa = () => { g.updateProximityPrompts(); const l = g.nearestInteractLabel; toca('KeyE'); sim(.1); return l; };
  const habla = async (...op) => { // pasa las frases con Intro y elige por el texto de la opcion
    const L = []; let n = 0; while (g.screen === 'dialogue' && n++ < 80) {
      const nodo = g.activeDialogueId; if (L.at(-1) !== nodo) L.push(nodo); sim(.2); const h = g.hud; if (h.dlgTyping || h.dlgLineIdx < h.dlgLines.length - 1) { toca('Enter'); continue; }
      const bs = [...document.querySelectorAll('.dlg-choice-btn')].filter((b) => b.offsetParent), i = bs.findIndex((b) => op.some((o) => b.innerText.includes(o))); if (i < 0 && op.length && bs.length > 1) { L.push('SIN OPCION: ' + bs.map((b) => b.innerText.slice(0, 40)).join(' | ')); toca('Escape'); break; }
      for (let j = 0; j < i; j++) { toca('KeyS'); sim(.05); } toca('Enter'); sim(.1);
    }
    if (document.getElementById('fundido-zona')?.dataset?.fase === 'salir' || document.getElementById('fundido-zona')?.dataset?.fase === 'carga') await window.__esperaFundido?.();
    return L;
  };
  const portal = async (zona) => {
    const p = g.currentZone.portals.find((p) => p.targetZone === zona);
    if (!p) return 'sin portal a ' + zona;
    const a = ir(p.x, p.z, Math.max(.6, p.radius - .5));
    let l = '';
    for (let k = 0; k < 5 && g.currentZone.id !== zona; k++) {
      l = usa();
      const fase = document.getElementById('fundido-zona')?.dataset?.fase;
      if (fase && fase !== 'reposo') await window.__esperaFundido?.(zona);
      sim(.4); avisos();
      if (g.currentZone.id !== zona && !/^Recoger/.test(l ?? '')) break;
    }
    return g.currentZone.id === zona ? '' : `NO PASA a ${zona}: ${l} ${JSON.stringify(a)} en ${P().x.toFixed(1)},${P().z.toFixed(1)}`;
  };
  const junto = (id) => { const i = g.currentZone.interactables.find((i) => i.id === id); if (!i) return 'no existe ' + id; let a = ir(i.x, i.z, i.radius - .25); for (let k = 0; k < 6 && i.spritePath && Math.hypot(P().x - i.x, P().z - i.z) > i.radius - .1; k++) a = ir(i.x, i.z, i.radius - .25); return a.ok ? '' : `NO LLEGA a ${id} ${JSON.stringify(a)}`; };
  // Muro (TAREA 5): el robot sube a Sela al nivel recomendado justo antes de cada custodio.
  const NIVEL_JEFE = { centinela: 28, maren: 46, rey_ciego: 70 };
  const jefe = (quien) => { if (NIVEL_JEFE[quien]) game.nivel(NIVEL_JEFE[quien]); const t0 = D.seg, b0 = D.alBorde; let F = {}, v = 0; for (; v < 40 && !g.progress.bossesDefeated[quien]; v++) { const b = g.getActiveBoss(); if (b) { const f = b.phase; const s = pelea(5); F[f] = (F[f] || 0) + s; if (!s) sim(.5); } else { const e = g.enemies.find((e) => e.arch.kind === quien && !e.dead); if (!e) return 'NO ESTA ' + quien; ir(e.x, e.z, 3); sim(.3); } }
    if (!g.progress.bossesDefeated[quien]) return `NO CAE ${quien} ` + JSON.stringify([F, g.getActiveBoss()?.hp, g.screen]);
    sim(6); const r = g.liveBossDrops.find((d) => d.drop.custodian === quien); if (!r) return 'SIN RELIQUIA de ' + quien; const a = ir(r.drop.x, r.drop.z, 1.8), l = usa(), n = avisos(); return `~${quien} cae en ${(D.seg - t0).toFixed(0)} s, por fase ${JSON.stringify(Object.fromEntries(Object.entries(F).map(([k, s]) => [k, Math.round(s)])))}, al borde ${D.alBorde - b0}; «${l}» avisos ${n}` + (g.liveBossDrops.some((d) => d.drop.custodian === quien) ? ' RELIQUIA SIN RECOGER ' + JSON.stringify(a) : ''); };
  const caza = () => { for (const e of [...g.enemies]) if (!e.dead && !e.arch.isBoss && g.screen === 'playing') { ir(e.x, e.z, 2.4); pelea(40); sim(.4); for (const m of [...(g.liveCoinPickups ?? [])]) if (!m.collected) ir(m.x ?? P().x, m.z ?? P().z, .8); sim(.6); } return ''; };
  const mision = () => document.querySelector('#quest-title,.quest-title')?.innerText;
  window.RB = { g, P, sim, toca, ir, usa, habla, portal, junto, jefe, pelea, avisos, D, mision, caza };
}

let id = 0, fotos = 0, fallos = 0; const pend = {}, logs = [], t0 = Date.now();
try {
  let t; for (let i = 0; i < 60 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && d.params.type == 'error') logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200)); else if (d.method == 'Network.responseReceived' && d.params.response.status >= 400 && !/favicon/.test(d.params.response.url)) logs.push(d.params.response.status + ' ' + d.params.response.url); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result.result?.value ?? r.result.exceptionDetails?.exception?.description; };
  const foto = async () => { await w(350); fs.writeFileSync(`${O}/partida_${ruta}_${String(fotos++).padStart(2, '0')}.jpg`, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).result.data, 'base64')); };
  const abre = async (boton) => { await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? 'index.html'}` }); for (let i = 0; i < 80; i++) { await w(250); if (await ev(`!!window.game&&!!document.querySelector('${boton}')?.offsetParent`)) break; } await ev(`document.querySelector('${boton}').click()`); for (let i = 0; i < 40 && await ev('game.state.screen') == 'title'; i++) await w(250); await w(1200); await ev(ESPERA_FUNDIDO_SRC); await ev(`(${robot})()`); };
  const paso = async (que, e, ver) => { const r = await ev(e), s = typeof r == 'string' ? r : JSON.stringify(r) ?? '', mal = /NO |SIN |sin portal|no existe|Error/.test(s) || (ver && !(await ev(ver))); if (mal) fallos++; console.log(mal ? 'FALLO' : '  ok ', que, s.replace(/^~/, ''), mal && ver ? '· ' + ver : ''); await foto(); return !mal; };
  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` }); /* un mando enchufado al equipo moveria a Sela */ await c('Network.enable'); await abre('#btn-start');
  if (await ev('game.state.screen') == 'dialogue') await paso('intro', 'RB.habla()');
  const S = `RB.g.progress`;
  await paso('anciano', `RB.junto('vado_elder')||(RB.usa(),RB.habla('Cristal Madre'),RB.usa(),RB.habla('Ábreme paso','abrir'))`, `game.state.screen=='playing'&&${S}.marcas.includes('llave_confesada')`);
  await paso('Bosque aun cerrado', `(()=>{const p=RB.g.currentZone.portals.find(p=>p.targetZone=='bosque_petrificado');return p&&p.gateId=='gate.petrified_forest'?'':'sin puerta'})()`);
  await paso('barrera de Vega con los 3 fragmentos', `(async()=>{${S}.fragmentos={garza:true,mastin:true,confesor:true}; return (await RB.portal('prados_ceniza'))||(await RB.portal('vega_cuarzo'))||RB.junto('vega_barrera_0')||(RB.usa(),'')})()`, `${S}.barreraVegaAbierta && RB.g.currentZone.id=='vega_cuarzo'`);
  await paso('Centinela', `RB.jefe('centinela')`, `!${S}.inventory.quartz_key&&${S}.unlockedWeapons.includes('weapon.sun_edge')`);
  await ev(`game.equipa('weapon.sun_edge','armor.sentinel_cuirass')`);
  await paso('al Bosque, a la Marisma y vuelta', `(async()=>(await RB.portal('prados_ceniza'))||(await RB.portal('vado_ceniza'))||(await RB.portal('bosque_petrificado'))||(await RB.portal('vado_ceniza'))||(await RB.portal('marisma_sal'))||(await RB.portal('vado_ceniza')))()`);
  await paso('a Prados', `RB.portal('prados_ceniza')`);
  if (ruta != 'ignorar') {
    await paso('a Molino', `RB.portal('sendero_molino')`);
    if (ruta == 'pagar') { // caza hasta poder pagar el peaje, para medir cuanto cuesta el Final I
      await ev(`game.monedas(Math.min(${S}.coins,20))`); await paso('peaje sin dinero', `(async()=>RB.junto('toll_collector')||(RB.usa(),await RB.habla('150','Volver')))()`, `${S}.millToll==null||${S}.millToll=='unresolved'||${S}.millToll=='none'`);
      const b0 = await ev('RB.D.bajas'), s0 = await ev('RB.D.seg'); const m0 = await ev(`${S}.coins`); let v = 0; for (; v < 4 && await ev(`${S}.coins`) < 150; v++) await ev(`(async()=>RB.caza()||(await RB.portal(RB.g.currentZone.id=='sendero_molino'?'prados_ceniza':'sendero_molino')))()`);
      if (await ev(`RB.g.currentZone.id`) != 'sendero_molino') await ev(`RB.portal('sendero_molino')`); const n = await ev('RB.D.bajas') - b0, m = await ev(`${S}.coins`); console.log('      caza:', n, 'enemigos comunes dan', m - m0, 'monedas en', Math.round(await ev('RB.D.seg') - s0), 's de pelea; llego con', m0, '. Se completan 150 a mano.'); await ev(`(()=>{for(let i=0;i<4&&${S}.coins<150;i++){${S}.inventory.vein_core=(${S}.inventory.vein_core||0)+1;RB.g.sellInShop('vein_core','item');RB.sim(.1)}})()`); console.log('      tras vender nucleos de veta:', await ev(`${S}.coins`));
    }
    await paso('peaje', `(async()=>{const i=RB.g.currentZone.interactables.find(i=>/toll|peaje/i.test(i.id+i.dialogueId));for(let k=0;k<4;k++){const r=RB.junto(i.id);if(r)return r;RB.usa();if(RB.g.screen==='dialogue')break;RB.sim(1.5);} /* a espadazos no se charla: esperar */ return (await RB.habla(${ruta == 'pagar' ? "'150','Pag'" : "'Rechaz','niego','No voy','No pag','nieg'"}))})()`, `${S}.millToll=='${ruta == 'pagar' ? 'paid' : 'refused'}'`);
    await paso('altar helado', `(async()=>{const g=RB.g;const e=await RB.portal('altar_helado');if(e)return e;
      const m=g.currentZone.mazmorra,ent=m.piezas.find(p=>p.tipo==='i'&&p.parte?.userData.entrada);
      g.playerGroup.position.set(ent.x,0,ent.z+0.7);g.updateProximityPrompts();g.triggerInteract();
      for(const q of m.piezas.filter(p=>p.tipo==='i'&&!p.parte?.userData.entrada&&!p.hecha)){if(q.hecha)continue;g.playerGroup.position.set(q.x,0,q.z+0.7);g.updateProximityPrompts();g.triggerInteract();}
      const enciendeEnAltar=(q)=>{g.playerGroup.position.set(q.x,0,q.z+0.7);g.updateProximityPrompts();g.triggerInteract();};
      for(let v=0;v<140&&!g.altar.resuelto;v++){
        for(const en of g.enemies)if(!en.dead&&en.id.startsWith('altar_oleada_'))g.damageEnemy(en,99999,'fire');
        for(const q of m.piezas.filter(p=>p.tipo==='i'&&!p.parte?.userData.entrada&&Math.abs(Math.abs(p.x)-5)<.01&&Math.abs(p.z+15)<.01)){
          if(!q.hecha||(g.altarSesion.braseros[q.id]??24)<20){if(g.altar.llama<=0)enciendeEnAltar(ent);enciendeEnAltar(q);}
        }
        RB.sim(.5);
      }
      RB.avisos();return await RB.portal('sendero_molino');})()`, `${S}.unlockedWeapons.includes('weapon.frost_fang')`);
    await paso('a la Capilla y vuelta', `(async()=>(await RB.portal('capilla_escarcha'))||(await RB.portal('sendero_molino')))()`);
    await paso('vuelta a Prados', `RB.portal('prados_ceniza')`);
  }
  await paso('a la Cripta y vuelta', `(async()=>(await RB.portal('cripta_ceniza'))||(await RB.portal('prados_ceniza')))()`);
  await paso('a Vega', `RB.portal('vega_cuarzo')`);
  await paso('abadesa y tres velas', `(async()=>{for(const id of ['vela_oeste','vela_este','vela_sur']){const m='vela_'+id.slice(5);for(let k=0;k<6&&!${S}.marcas.includes(m);k++){const j=RB.junto(id);if(j)break;RB.usa();RB.sim(.3);RB.avisos();}if(!${S}.marcas.includes(m))return 'NO '+id;}if(${JSON.stringify(ruta)}!=='ignorar'&&RB.g.currentZone.interactables.some(i=>i.id==='pagina_libro_sello')){RB.junto('pagina_libro_sello');RB.usa();await RB.habla(${ruta === 'pagar' ? "'Leerla'" : "'Guardarla sin leer'"});}const a=RB.junto('abadesa_vega');if(a)return a;for(let k=0;k<6&&/^Recoger/.test(RB.g.nearestInteractLabel||'');k++){RB.usa();RB.sim(.3);RB.avisos();RB.junto('abadesa_vega');}RB.usa();await RB.habla('Devolver la página',${ruta === 'rechazar' ? "'Entregarla sin leer'," : ''}'Continuar','Recibir su mitad','Escuchar las pistas','Marcharse');RB.avisos();return ''})()`, `${S}.misionesHechas.includes('sq_velas')&&${S}.inventory.shard_half_abadesa>0`);
  await paso('al Claustro, a las Cumbres y vuelta', `(async()=>(await RB.portal('claustro_juicio'))||(await RB.portal('cumbres_heladas'))||(await RB.portal('claustro_juicio'))||(await RB.portal('vega_cuarzo')))()`);
  await paso('la Sima aun cerrada desde Vega', `(()=>{const p=RB.g.currentZone.portals.find(p=>p.targetZone=='sima_cuarzo');return p&&p.gateId=='gate.sima_descent'&&!(RB.g.progress.discoveredRooms??[]).includes('sima_cuarzo')?'':'sin puerta'})()`);
  await paso('llave en el cofre del molino', `(async()=>(await RB.portal('prados_ceniza'))||(await RB.portal('sendero_molino'))||RB.junto('cofre_llave')||(RB.usa(),RB.sim(.4),RB.avisos(),''))()`, `${S}.inventory.quartz_key==1`);
  await paso('por el Pozo a la Sima', `(async()=>(await RB.portal('prados_ceniza'))||(await RB.portal('vado_ceniza'))||RB.junto('vado_well')||(RB.usa(),await RB.habla('Bajar por el Pozo'),''))()`, `RB.g.currentZone.id=='sima_cuarzo'&&!${S}.pozoForzado&&${S}.wellOpened`);
  if (ruta == 'rechazar') { // muere de verdad y sigue
    await paso('muerte', `(()=>{const g=RB.g;for(let i=0;i<4000&&g.screen=='playing';i++){g.progress.inventory.resurrection_ember=0;g.progress.hp=Math.min(g.progress.hp,3);const e=g.enemies.filter(e=>!e.dead).sort((a,b)=>Math.hypot(a.x-RB.P().x,a.z-RB.P().z)-Math.hypot(b.x-RB.P().x,b.z-RB.P().z))[0];if(e&&i%30==0)RB.ir(e.x,e.z,1.6);RB.sim(.1)}return g.screen})()`, `game.state.screen=='gameover'`);
    await paso('levantarse', `(RB.sim(1.5),RB.toca('Enter'),RB.sim(.5),game.state.screen+' '+RB.g.currentZone.id)`, `game.state.screen=='playing'&&${S}.inventory.quartz_key>0`);
    await paso('de vuelta a la Sima', `(async()=>(await RB.portal('prados_ceniza'))||(await RB.portal('vega_cuarzo'))||(await RB.portal('sima_cuarzo')))()`);
  }
  await paso('Minas aun cerradas', `(()=>{const p=RB.g.currentZone.portals.find(p=>p.targetZone=='minas_cuarzo');return p&&p.gateId=='gate.quartz_mines'?'':'sin puerta'})()`);
  await paso('Maren', `RB.jefe('maren')`, `${S}.inventory.crystal_shard_main>0`);
  await ev(`game.equipa('weapon.night_verdict','armor.frost_mantle')`);
  await paso('a las Minas y vuelta', `(async()=>(await RB.portal('minas_cuarzo'))||(await RB.portal('sima_cuarzo')))()`);
  if (ruta == 'ignorar') { const a = await ev(`JSON.stringify([${S}.bossesDefeated,${S}.unlockedWeapons,${S}.coins,RB.g.currentZone.id])`); await w(1500); await abre('#btn-continue'); const b = await ev(`JSON.stringify([${S}.bossesDefeated,${S}.unlockedWeapons,${S}.coins,RB.g.currentZone.id])`); if (a != b) fallos++; console.log(a == b ? '  ok ' : 'FALLO', 'cerrar y continuar', a == b ? '' : a + ' -> ' + b); await foto(); await ev(`game.equipa('weapon.night_verdict','armor.frost_mantle')`); }
  await paso('a Vega', `RB.portal('vega_cuarzo')`);
  await paso('las 3 llaves y colocarlas en la puerta', `(()=>{const g=RB.g,p=g.progress;
    const tomaSala=(zona,kind,lvl,marca)=>{g.loadZone(zona,0,17);game.nivel(lvl);p.hp=p.maxHp;const e=g.enemies.find(e=>e.arch.kind===kind&&!e.dead);if(e){e.hp=1;g.damageEnemy(e,9999,'fire');}RB.sim(1.0);g.playerGroup.position.set(-1,0,-15);g.updateProximityPrompts();if(g.nearestInteractAction)g.nearestInteractAction();RB.sim(0.3);RB.avisos();return p.marcas.includes(marca);};
    const r1=tomaSala('raiz_padre','viejo_ambar',45,'llave_bosque');
    const r2=tomaSala('veta_madre','perforador_geoda',64,'llave_minas');
    const r3=tomaSala('campanario_viento','juez_campana',77,'llave_cumbres');
    if(!r1||!r2||!r3) return 'NO llaves '+JSON.stringify([r1,r2,r3]);
    g.loadZone('vega_cuarzo',0,-17.8);RB.sim(0.3);
    g.playerGroup.position.set(0,0,-17.8);g.updateProximityPrompts();
    for(let k=0;k<6&&/^Recoger/.test(g.nearestInteractLabel||'');k++){g.triggerInteract();RB.sim(0.3);RB.avisos();g.updateProximityPrompts();}
    const btn=g.nearestInteractLabel;
    if(!/Colocar/i.test(btn||'')) return 'NO boton '+btn;
    g.triggerInteract();RB.sim(0.5);
    RB.toca('Space');RB.sim(0.2);
    return '';})()`, `['puesta_bosque','puesta_minas','puesta_cumbres'].every(k=>${S}.marcas.includes(k)) && !${S}.inventory.llave_ambar && !${S}.inventory.llave_violeta && !${S}.inventory.llave_celeste`);
  // El Rey Ciego se ajusta al nivel con que entra Sela: se fija antes de cruzar, no dentro
  await ev(`game.nivel(70)`);
  await paso('a Alto Sello', `RB.portal('alto_sello')`);
  await paso('altar aun cerrado', `RB.g.currentZone.interactables.find(i=>i.id=='mother_altar').dialogueId`, `RB.g.currentZone.interactables.find(i=>i.id=='mother_altar').dialogueId=='altar_locked'`);
  await paso('Rey Ciego', `RB.jefe('rey_ciego')`, `RB.g.currentZone.interactables.find(i=>i.id=='mother_altar').dialogueId=='altar_ready'`);
  if (ruta == 'pagar') await paso('mercader', `(async()=>(await RB.portal('vega_cuarzo'))||(await RB.portal('prados_ceniza'))||(await RB.portal('vado_ceniza'))||RB.junto('vado_merchant')||(RB.usa(),await RB.habla('Muéstrame'),RB.sim(.3),RB.toca('Enter'),RB.sim(.3),RB.avisos(),RB.toca('Escape'),RB.sim(.2),'')||(await RB.portal('prados_ceniza'))||(await RB.portal('vega_cuarzo'))||(await RB.portal('alto_sello')))()`, `game.state.screen=='playing'`);
  await paso('altar del Cristal Madre', `RB.junto('mother_altar')||(RB.usa(),RB.habla('Apoyar la palma'))`, `game.state.screen=='ending'&&game.interno.hud.rushAbierto&&${S}.endingReached=='${{ pagar: 'ending_ash', rechazar: 'ending_seal', ignorar: 'ending_ash' }[ruta]}'`);
  for (let i = 0; i < 3; i++) { await ev('RB.sim(9)'); await foto(); }
  console.log('RESUMEN', ruta, 'fallos', fallos, 'en', ((Date.now() - t0) / 1000).toFixed(0), 's', await ev('JSON.stringify(RB.D)'), 'misiones', await ev(`JSON.stringify([${S}.coins,${S}.score,${S}.unlockedWeapons.length,${S}.ownedEquipment.length])`));
} catch (e) { console.log('ERROR', e.message); } finally { console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6))); ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(); }
