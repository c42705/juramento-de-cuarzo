// El especial del arma se ve junto al aro, se avisa una vez por arma, sale en la ventana de obtencion y se aprende en la practica.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/especial_visible.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), D = R + '/.pruebas/especial', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(D, { recursive: true });
const OBJ = JSON.parse(fs.readFileSync(R + '/contenido/objetos.json', 'utf8'));
const nombreArma = (id) => OBJ.armas[id]?.name ?? id;
const ARMAS = [
  ['weapon.cracked_sword', 'Último Filo', 1],
  ['weapon.vado_blade', 'Corriente del Vado', 1],
  ['weapon.quartz_dagger', 'Mil Facetas', 1],
  ['weapon.salt_saber', 'Marea Blanca', 1],
  ['weapon.ash_greatsword', 'Derrumbe', 1],
  ['weapon.quartz_estoc', 'Aguja del Cuarzo', 1],
  ['weapon.sun_edge', 'Amanecer', 2],
  ['weapon.frost_fang', 'Invierno de la Sima', 2],
  ['weapon.night_verdict', 'Juicio Nocturno', 2],
];
const TODAS = ARMAS.map(([id]) => id), MARCAS = TODAS.map((id) => `especial_visto_${id}`);
const PW = 9700 + (process.pid % 200), PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, fallos = 0; const pend = {}, logs = [];
const ok = (titulo, bien, detalle = '') => { if (!bien) fallos++; console.log(`[${bien ? ' bien ' : ' FALLO'}] ${titulo}${detalle !== '' ? ' -> ' + (typeof detalle === 'string' ? detalle : JSON.stringify(detalle)) : ''}`); };
try {
  let t; for (let i = 0; i < 300 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value).join(' ').slice(0, 300)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 300)); return r.result.result?.value; };
  const J = async (e) => JSON.parse(await ev(`JSON.stringify((()=>{const g=game.interno,p=g.progress;${e}})())`));
  const tecla = async (code, k, vk) => { await c('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k, windowsVirtualKeyCode: vk }); await w(35); await c('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k, windowsVirtualKeyCode: vk }); await w(160); };
  const pulsaL = () => tecla('KeyL', 'l', 76);
  const foto = async (n) => { await w(200); fs.writeFileSync(`${D}/${n}.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
  const vista = async (W, H, mobile = false) => { await c('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile }); await w(250); };
  const espera = async (expr, ms = 6000) => { for (let i = 0; i < ms / 100; i++) { if (await ev(expr)) return true; await w(100); } return false; };
  await c('Runtime.enable'); await c('Page.enable'); await c('Network.enable'); await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await vista(1280, 720);
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
  for (let i = 0; i < 160; i++) { await w(150); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 80 && await ev('game.state.screen') == 'title'; i++) await w(150);
  await w(600);
  await ev(`(()=>{const g=game.interno;if(g.screen==='dialogue')g.closeDialogue?.(true);g.screen='playing';g.paused=false;g.updateTouchControls?.();return 1})()`);
  await w(1600);

  await ev(`(() => {
    window.EP = (() => {
      const G = () => game.interno, P = () => G().progress;
      const limpia = () => {
        const g = G();
        while (g.hud?.isAcquisitionPopupOpen?.()) g.hud.dismissAcquisitionPopup();
        g.closeMenu?.(false); g.closeShop?.(false); if (g.screen === 'dialogue') g.closeDialogue?.(true);
        g.screen = 'playing'; g.paused = false;
        for (const e of g.enemies) { e.dead = true; try { g.scene.remove(e.group); } catch {} }
        g.enemies = [];
        g.playerStatuses = []; g.statusProtection = {}; g.stoneTimer = 0; g.staggerBlock = 0; g.invulnTimer = 0;
        g.attackCooldown = 0; g.arteCd = 0; g.playerRecoilTimer = 0; g.dodgeTimer = 0; g.hitstopTimer = 0; g.caidaMuerte = 0;
        g.rig.cancel?.(); g.keys.clear();
        g.hud.toastTimer = 0; g.hud.toastEl.classList.remove('visible');
        g.playerGroup.position.set(0, 0, 6); g.playerFacing.set(1, 0); g.rig.side = 1;
        g.blockActive = false; g.shieldActiveTimer = 0; g.shieldCooldownTimer = 0; g.shieldPoise = 100;
        g.hud?.updateShieldSkillHud?.(0, g.shieldMaxDuration, 0, g.shieldMaxCooldown, 100);
      };
      const arma = (id) => {
        const g = G(), p = P();
        if (!p.unlockedWeapons.includes(id)) p.unlockedWeapons.push(id);
        game.equipa(id);
        g.attackCooldown = 0; g.arteCd = 0; g.playerRecoilTimer = 0; g.rig.cancel?.();
        return g;
      };
      const enemigo = () => {
        const g = G();
        g.spawnEnemy('esp_visible_dummy', 'sabueso', g.playerGroup.position.x + 3, g.playerGroup.position.z);
        const e = g.enemies.at(-1);
        e.arch = { ...e.arch, element: 'physical', weakness: 'fire', isBoss: false, speed: 0, aggroRange: 0, attackRange: 0 };
        e.maxHp = e.hp = 1e7; e.cooldown = 999; e.specialCooldown = 999; e.telegraph = 0; e.dead = false;
        return e;
      };
      return { limpia, arma, enemigo };
    })();
    window.BRILLA = 0;
    new MutationObserver((ms) => { for (const m of ms) if (m.target.classList?.contains('brilla')) window.BRILLA++; }).observe(document.getElementById('aro'), { subtree: true, attributes: true, attributeFilter: ['class'] });
    return true;
  })()`);

  // 0. Todas las marcas puestas para las pruebas de la linea (sin avisos que estorben)
  await ev(`(()=>{const g=game.interno,p=g.progress;p.marcas=[...new Set([...(p.marcas??[]),...${JSON.stringify(MARCAS)}])];g.avisosEspecialPendientes=[];return 1})()`);

  // 1. Linea junto al aro: nombre, apagada/encendida, brillo, cambio de arma y pulsaciones reales de L
  const nombresVistos = new Set(), estados = [];
  for (const [wid, nombre, coste] of ARMAS) {
    await ev(`(()=>{const g=game.interno,p=g.progress;EP.limpia();EP.arma('${wid}');p.atb=0;EP.enemigo();window.BRILLA=0;return 1})()`);
    await espera(`getComputedStyle(document.getElementById('aro')).visibility==='visible'&&document.querySelector('#aro .especial')?.textContent.trim()===${JSON.stringify(`L · ${nombre}`)}&&document.querySelector('#aro .especial')?.classList.contains('apagada')`, 3000);
    const apagada = await J(`const el=document.querySelector('#aro .especial');const r=el.getBoundingClientRect();return {txt:el.textContent.trim(),apagada:el.classList.contains('apagada'),lista:el.classList.contains('lista'),aro:getComputedStyle(document.getElementById('aro')).visibility,rect:[r.left,r.top,r.right,r.bottom]}`);
    ok(`linea apagada con ${wid}`, apagada.txt === `L · ${nombre}` && apagada.apagada && !apagada.lista && apagada.aro === 'visible', apagada);
    nombresVistos.add(apagada.txt);
    if (wid === 'weapon.vado_blade') await foto('apagado');
    await ev(`(()=>{const p=game.interno.progress;p.atb=${coste};return 1})()`);
    await espera(`document.querySelector('#aro .especial').classList.contains('lista')`, 2000);
    await espera(`window.BRILLA>0`, 1000);
    const listo = await J(`const el=document.querySelector('#aro .especial');return {txt:el.textContent.trim(),apagada:el.classList.contains('apagada'),lista:el.classList.contains('lista'),brilla:window.BRILLA}`);
    ok(`linea encendida con ${wid} (${coste} tramo${coste === 1 ? '' : 's'}) y brillo al llegar`, listo.txt === `L · ${nombre}` && listo.lista && !listo.apagada && listo.brilla > 0, listo);
    if (wid === 'weapon.vado_blade') await foto('listo');
    // justo por debajo del coste sigue apagada
    await ev(`(()=>{const g=game.interno,p=g.progress;p.atb=${coste - 0.1};return 1})()`); await espera(`document.querySelector('#aro .especial').classList.contains('apagada')`, 2000);
    const casi = await J(`const el=document.querySelector('#aro .especial');return {txt:el.textContent.trim(),lista:el.classList.contains('lista'),apagada:el.classList.contains('apagada')}`);
    ok(`con ${coste - 0.1} de ATB no basta para ${wid}`, casi.txt === `L · ${nombre}` && casi.apagada && !casi.lista, casi);
    await ev(`(()=>{const g=game.interno,p=g.progress;p.atb=${coste};g.attackCooldown=0;g.arteCd=0;g.playerRecoilTimer=0;return 1})()`); await espera(`document.querySelector('#aro .especial').classList.contains('lista')`, 2000);
    const antes = await ev('game.interno.progress.atb');
    await pulsaL();
    await espera(`game.interno.progress.atb<0.35&&document.querySelector('#aro .especial').classList.contains('apagada')&&game.interno.arteCd>0`, 2500);
    const tras = await J(`const el=document.querySelector('#aro .especial');return {atb:+p.atb.toFixed(2),arteCd:+g.arteCd.toFixed(2),apagada:el.classList.contains('apagada'),lista:el.classList.contains('lista'),rig:g.rig.busy||g.rig.vista||''}`);
    const trasCompleto = await J(`const el=document.querySelector('#aro .especial');return {cd:+g.shieldCooldownTimer.toFixed(2),txt:el.textContent.trim(),act:+g.shieldActiveTimer.toFixed(2)}`);
    ok(`L lanza el especial de ${wid}, gasta ${coste} de ATB, gasta el anillo y apaga la linea`, Math.abs((antes - tras.atb) - coste) < 0.25 && tras.atb < 0.35 && tras.arteCd > 0.3 && tras.apagada && !tras.lista && trasCompleto.act === 0 && trasCompleto.cd > 9 && /^L · .+ · \d+ s$/.test(trasCompleto.txt), { antes, ...tras, ...trasCompleto });
    estados.push(tras.apagada);
  }
  ok('la linea cambia de nombre con las nueve armas', nombresVistos.size === 9 && [...nombresVistos].every((x) => x.startsWith('L · ')), [...nombresVistos]);

  // 1b. Sin anillo no hay especial ni escudo; aviso con segundos y sonido de cancelar; escudo alzado se baja; giro/respawn llenan el anillo
  await ev(`(()=>{const g=game.interno,p=g.progress;EP.limpia();EP.arma('weapon.vado_blade');p.atb=4;g.shieldCooldownTimer=5.8;EP.enemigo();return 1})()`); await w(250);
  const lineaEspera = await J(`const el=document.querySelector('#aro .especial');return {txt:el.textContent.trim(),apagada:el.classList.contains('apagada'),lista:el.classList.contains('lista')}`);
  ok('si falta el anillo la linea muestra los segundos y sigue apagada', /^L · Corriente del Vado · \d+ s$/.test(lineaEspera.txt) && lineaEspera.apagada && !lineaEspera.lista, lineaEspera);
  await ev(`(()=>{const g=game.interno;g.audio.uiSfx=((o)=>(k,...a)=>{window.ULTIMO_SONIDO=k;return o.call(g.audio,k,...a)})(g.audio.uiSfx);return 1})()`);
  const cdAntes = await ev(`game.interno.shieldCooldownTimer`);
  await pulsaL();
  const bloqueado = await J(`const el=document.querySelector('#aro .especial');return {atb:+p.atb.toFixed(2),cd:+g.shieldCooldownTimer.toFixed(2),arteCd:+g.arteCd.toFixed(2),txt:el.textContent.trim(),toast:g.hud.toastEl.textContent.trim(),son:window.ULTIMO_SONIDO||''}`);
  ok('con el anillo enfriando, L avisa «Especial listo en N s» con sonido de cancelar y no gasta ATB', bloqueado.atb === 4 && bloqueado.arteCd === 0 && Math.abs(bloqueado.cd - cdAntes) < 0.5 && /^Especial listo en \d+ s$/.test(bloqueado.toast) && bloqueado.son === 'cancel' && /^L · Corriente del Vado · \d+ s$/.test(bloqueado.txt), bloqueado);
  await ev(`(()=>{const g=game.interno,p=g.progress;g.hud.toastTimer=0;g.hud.toastEl.classList.remove('visible');g.shieldCooldownTimer=0;p.atb=1;g.blockActive=true;g.shieldActiveTimer=8;g.escudo.levantar?.();g.attackCooldown=0;g.arteCd=0;g.arteLegendario();return 1})()`);
  const alzado = await J(`return {atb:+p.atb.toFixed(2),block:g.blockActive,act:+g.shieldActiveTimer.toFixed(2),cd:+g.shieldCooldownTimer.toFixed(2)}`);
  ok('lanzar el especial con el escudo alzado lo baja y gasta igual el anillo', Math.abs(alzado.atb - 0) < 0.05 && !alzado.block && alzado.act === 0 && alzado.cd > 9.5, alzado);
  await ev(`(()=>{const g=game.interno;g.shieldCooldownTimer=6;g.blockActive=true;g.shieldActiveTimer=4;g.resetCombatState(true);return 1})()`);
  const trasReset = await J(`return {cd:g.shieldCooldownTimer,act:g.shieldActiveTimer,block:g.blockActive,cls:g.hud.crystalRingsEl?.className||''}`);
  ok('partida nueva o reaparecer: el anillo empieza lleno y sin enfriamiento', trasReset.cd === 0 && trasReset.act === 0 && !trasReset.block && !/shield-cooldown|shield-active/.test(trasReset.cls), trasReset);

  // 2. No tapa nada a 1280x720, 1600x900 ni en tactil
  const choques = () => ev(`(()=>{const el=document.querySelector('#aro .especial');const r=el.getBoundingClientRect();const mal=[];
    if(getComputedStyle(el).display==='none')return {oculto:true,mal};
    if(r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1)mal.push('fuera');
    for(const s of ['#aro .b','#player-hud','#quest-tracker','#hud-env-pill','#boss-hud.visible','#toast-banner.visible','#boton-arte.ver','#practica'])for(const o of document.querySelectorAll(s)){const q=o.getBoundingClientRect();if(q.width&&q.height&&!(r.right<=q.left||r.left>=q.right||r.bottom<=q.top||r.top>=q.bottom))mal.push(s)}
    return {oculto:false,mal,rect:[Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)]}})()`);
  for (const [WW, HH] of [[1280, 720], [1600, 900]]) {
    await vista(WW, HH); await ev(`(()=>{const g=game.interno,p=g.progress;EP.limpia();EP.arma('weapon.vado_blade');p.atb=1;EP.enemigo();return 1})()`); await w(250);
    const ch = await choques(); ok(`la linea cabe y no tapa nada a ${WW}x${HH}`, !ch.oculto && !ch.mal.length, ch);
  }
  await c('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }] });
  await c('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await vista(844, 390, true);
  const chT = await choques(); ok('en tactil la linea no tapa nada', chT.oculto || !chT.mal.length, chT);
  await c('Emulation.setEmulatedMedia', { features: [] });
  await c('Emulation.setTouchEmulationEnabled', { enabled: false });
  await vista(1280, 720);

  // 3. Aviso de la primera vez por arma: espera fuera de combate, espera a la ventana de obtencion, dura 4 s y sale una sola vez
  const ponMarca = async (id) => ev(`(()=>{const p=game.interno.progress;p.marcas=[...new Set([...(p.marcas??[]).filter(m=>!m.startsWith('especial_visto_')),...${JSON.stringify(MARCAS)}.filter(m=>m!=='especial_visto_${id}')])];game.interno.avisosEspecialPendientes=[];return p.marcas.filter(m=>m.startsWith('especial_visto_')).length})()`);
  const aviso = () => J(`const el=g.hud.toastEl;return {visible:el.classList.contains('visible'),txt:el.textContent.trim(),timer:+g.hud.toastTimer.toFixed(2),marcas:[...(p.marcas??[])]}`);
  // 3a. en combate espera; al quedar en calma sale y dura 4 s
  const [w1, n1] = ARMAS[1];
  await ponMarca(w1); await ev(`(()=>{EP.limpia();EP.arma('${w1}');game.interno.progress.atb=1;EP.enemigo();return 1})()`);
  await w(300);
  const enPelea = await aviso();
  ok('en combate el aviso espera su turno sin marcar el arma', !enPelea.visible && !enPelea.txt.includes('Especial de') && !enPelea.marcas.includes(`especial_visto_${w1}`), enPelea);
  await ev(`(()=>{const g=game.interno;g.enemies=[];return 1})()`);
  ok('al quedar fuera de combate sale el aviso', await espera(`game.interno.hud.toastEl.classList.contains('visible')&&game.interno.hud.toastEl.textContent.includes('Especial de')`, 2000));
  const av1 = await aviso();
  ok('texto del aviso, tramos y duracion de 4 s', av1.txt === `Especial de ${nombreArma(w1)}: ${n1}. Pulsa L cuando tengas 1 tramo de ATB y el escudo listo: gasta el escudo.` && av1.timer > 3.5 && av1.timer <= 4 && av1.marcas.includes(`especial_visto_${w1}`), av1);
  await foto('aviso');
  await ev(`(()=>{const g=game.interno;g.hud.toastTimer=0;g.hud.toastEl.classList.remove('visible');return 1})()`); await w(80);

  // 3b. la ventana de obtencion muestra su linea y el aviso espera a que se cierre
  const [w2, n2] = ARMAS[2];
  await ponMarca(w2);
  const arma2 = OBJ.armas[w2];
  await ev(`(()=>{const g=game.interno,p=g.progress;EP.limpia();EP.arma('${w2}');p.atb=1;EP.enemigo();g.enemies=[];g.hud.enqueueAcquisitionPopup({id:${JSON.stringify(w2)},name:${JSON.stringify(arma2.name)},rarity:${JSON.stringify(arma2.rarity)},categoryLabel:'Arma',kind:'weapon',icon:${JSON.stringify(arma2.icon)},description:${JSON.stringify(arma2.description)},statsText:'ATK +${arma2.atk} · MAG +${arma2.mag} · VEL +${arma2.spd} · Cuarzo',passiveText:${JSON.stringify(arma2.passive)}});return 1})()`);
  await w(350);
  const ob = await J(`const el=document.getElementById('acq-especial');const r=el.getBoundingClientRect(),pan=document.getElementById('acq-panel').getBoundingClientRect();return {abierto:g.hud.isAcquisitionPopupOpen(),txt:el.textContent.trim(),visible:el.offsetParent!==null,dentro:r.left>=pan.left-1&&r.right<=pan.right+1&&r.top>=pan.top-1&&r.bottom<=pan.bottom+1,timer:g.hud.toastTimer}`);
  ok('ventana de obtencion de arma: linea «Especial: ... (L)»', ob.abierto && ob.visible && ob.txt === `Especial: ${n2} (L)` && ob.dentro && ob.timer === 0, ob);
  await foto('obtencion');
  // equipar mientras la ventana sigue abierta no la tapa
  await ev(`(()=>{const p=game.interno.progress;p.atb=1;return 1})()`); await w(250);
  const tapada = await aviso();
  ok('el aviso no tapa la ventana de obtencion: espera abierta', !tapada.visible && !tapada.marcas.includes(`especial_visto_${w2}`), tapada);
  await ev(`(()=>{const g=game.interno;g.hud.dismissAcquisitionPopup();return 1})()`);
  ok('al cerrar la ventana de obtencion sale su aviso', await espera(`game.interno.hud.toastEl.classList.contains('visible')&&game.interno.hud.toastEl.textContent.includes('Especial de')`, 2000));
  const av2 = await aviso();
  ok('el aviso de la segunda arma nombra la suya', av2.txt === `Especial de ${nombreArma(w2)}: ${n2}. Pulsa L cuando tengas 1 tramo de ATB y el escudo listo: gasta el escudo.` && av2.marcas.includes(`especial_visto_${w2}`), av2);
  await ev(`(()=>{const g=game.interno;g.hud.toastTimer=0;g.hud.toastEl.classList.remove('visible');return 1})()`); await w(80);

  // 3c. las nueve armas: aviso una vez cada una (1 tramo o 2 en legendarias)
  const avisosDados = [];
  for (const [wid, nombre, coste] of ARMAS) {
    if (wid === w1 || wid === w2) { avisosDados.push(wid); continue; }
    await ponMarca(wid);
    await ev(`(()=>{const g=game.interno,p=g.progress;EP.limpia();EP.arma('${wid}');p.atb=0;return 1})()`);
    const salio = await espera(`game.interno.hud.toastEl.classList.contains('visible')&&game.interno.hud.toastEl.textContent.includes('Especial de')`, 2000);
    const a = await aviso();
    const esperado = `Especial de ${nombreArma(wid)}: ${nombre}. Pulsa L cuando tengas ${coste} tramo${coste === 1 ? '' : 's'} de ATB y el escudo listo: gasta el escudo.`;
    ok(`aviso de ${wid} (${coste} tramo${coste === 1 ? '' : 's'})`, salio && a.txt === esperado && a.timer > 3.5 && a.timer <= 4 && a.marcas.filter((m) => m === `especial_visto_${wid}`).length === 1, { txt: a.txt, timer: a.timer, esperado });
    avisosDados.push(wid);
    await ev(`(()=>{const g=game.interno;g.hud.toastTimer=0;g.hud.toastEl.classList.remove('visible');return 1})()`); await w(60);
  }
  ok('el aviso sale para las nueve armas', avisosDados.length === 9, avisosDados.length);

  // volver a equiparlas no repite aviso
  let repetidos = 0;
  for (const [wid] of ARMAS) {
    await ev(`(()=>{const g=game.interno,p=g.progress;EP.limpia();EP.arma('${wid}');p.atb=0;g.hud.toastTimer=0;g.hud.toastEl.classList.remove('visible');return 1})()`);
    await w(140);
    const a = await aviso();
    if (a.visible) repetidos++;
  }
  ok('el aviso no se repite al volver a equipar cada arma', repetidos === 0, repetidos);

  // 4. Practica: paso final del especial con el ATB lleno, pulsando L de verdad
  await ev(`(()=>{const g=game.interno,p=g.progress;EP.limpia();
    p.marcas=[...new Set([...(p.marcas??[]),...${JSON.stringify(MARCAS)}])];g.avisosEspecialPendientes=[];
    window.SIN_TUTORIAL=false; p.tutorialArmas=false; p.level=10; game.nivel(10);
    p.unlockedWeapons=['weapon.cracked_sword','weapon.vado_blade'];
    p.equipos=[]; p.equipoActivo=0; game.equipa('weapon.cracked_sword');
    p.atb=4; g.enemies=[]; g.screen='playing'; g.calmaTutorial=9; g.hud.toastTimer=0; g.hud.toastEl.classList.remove('visible');
    return 1})()`);
  ok('se abre la ventana del tutorial', await espera(`!!document.querySelector('#tutorial')`, 4000));
  await w(1050); await tecla('Enter', 'Enter', 13);
  ok('la practica monta el muneco', await espera(`!!game.interno.practica`, 3000)); await w(400);
  await tecla('KeyQ', 'q', 81); await w(600);
  ok('paso 1: cambia de arma', await ev('game.interno.practica.paso') === 1);
  await tecla('Digit1', '1', 49); await w(300); await w(700);
  ok('paso 2: lanza una habilidad', await espera(`game.interno.practica?.paso===2`, 2500));
  await tecla('KeyQ', 'q', 81); await w(200); await tecla('Digit1', '1', 49);
  ok('paso 3: cambia y lanza otra seguida', await espera(`game.interno.practica?.paso===3`, 3000));
  const pasoTut = await J(`const pan=document.getElementById('practica');return {paso:g.practica.paso,atb:+p.atb.toFixed(3),max:g.maxAtb,tramos:pan.querySelectorAll('div').length,filas:[...pan.querySelectorAll('div')].map(d=>({txt:d.textContent.trim(),ok:d.classList.contains('ok'),ya:d.classList.contains('ya'),kbd:d.querySelector('kbd')?.textContent||''}))}`);
  ok('paso final del especial con ATB y anillo llenos y el glifo L en el panel', pasoTut.paso === 3 && pasoTut.atb >= pasoTut.max - 0.001 && pasoTut.tramos === 4 && pasoTut.filas[3].ya && pasoTut.filas[3].txt.includes('Lanza el especial') && pasoTut.filas[3].txt.includes('escudo') && pasoTut.filas[3].kbd === 'L', pasoTut);
  await foto('tutorial');
  await pulsaL();
  ok('lanzar el especial con L supera la practica', await espera(`game.interno.practica===null&&game.interno.progress.tutorialArmas`, 5000));
  await ev(`window.SIN_TUTORIAL=true`);

  // capturas pedidas
  for (const n of ['apagado', 'listo', 'aviso', 'obtencion', 'tutorial']) {
    const f = `${D}/${n}.png`; ok(`captura .pruebas/especial/${n}.png`, fs.existsSync(f) && fs.statSync(f).size > 8000, fs.existsSync(f) ? fs.statSync(f).size : 'no existe');
  }
  ok('sin errores de consola', !logs.length, [...new Set(logs)].slice(0, 4));
  console.log(`RESULTADO especial_visible: ${fallos} fallos`);
} catch (e) {
  fallos++; console.log('ERROR', e.stack || e.message);
} finally {
  try { ch.kill(); srv.kill(); await w(350); limpiarPerfil(); } catch {}
  process.exit(fallos || logs.length ? 1 : 0);
}
