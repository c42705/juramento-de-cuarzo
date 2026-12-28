// El Altar Helado: entrada, frio, antidoto, llama, braseros, oleadas, premio, muerte, carga y partida vieja.
// Uso: PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/altar.mjs
// Capturas: .pruebas/altar/{entrada,braseros,oleada,premio}.png
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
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
          puzle: puzle.map((p) => ({ x: p.x, z: p.z, hecha: p.hecha, id: p.id })),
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
            flama: !!(g.altarSesion.flamaSela && g.altarSesion.flamaSela.visible),
          },
          statuses: g.playerStatuses.map((s) => s.type),
          hp: g.progress.hp, maxHp: g.progress.maxHp,
          enemigos: g.enemies.filter((e) => !e.dead).map((e) => ({ id: e.id, kind: e.arch.kind })),
          reja: !!al?.reja?.visible, hielo: !!al?.hielo?.visible, trozos: !!al?.trozos?.visible,
          haz: !!al?.haz?.visible, espada: !!al?.espada?.visible,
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
    };
  })()`;
  await c('Page.addScriptToEvaluateOnNewDocument', { source: AYUDA });
  await carga('#btn-start');
  await ev(AYUDA);

  // 1. Entrar desde el extremo este del Sendero del Molino
  const entrada = await ev(`(()=>{const g=game.interno;game.teleport('sendero_molino',0,0);
    const p=g.currentZone.portals.find(p=>p.targetZone==='altar_helado');
    if(!p) return JSON.stringify({error:'sin portal al altar'});
    g.enemies=[];g.playerGroup.position.set(p.x,0,p.z);g.updateProximityPrompts();
    const label=g.nearestInteractLabel;g.triggerInteract();
    return JSON.stringify({label,zone:g.currentZone.id,pos:[g.playerGroup.position.x,g.playerGroup.position.z],portal:{x:p.x,z:p.z},altar:{...g.altar}});})()`);
  const oE = JSON.parse(entrada);
  ve(oE.zone === 'altar_helado' && /Entrar al Altar Helado/.test(oE.label || '') && oE.pos[0] === 0 && oE.pos[1] === 17, 'se entra al Altar Helado desde el este del Sendero del Molino', entrada);
  await w(700); await foto('entrada');

  const l0 = JSON.parse(await ev('JSON.stringify(AT.lights())'));
  const s0 = await est();
  ve(l0.ent && l0.ent.hecha && l0.puzle.length === 4 && l0.puzle.every((p) => !p.hecha), 'brasero de la entrada encendido y cuatro apagados', l0);
  ve(oE.altar.frio === 0 && oE.altar.llama === 0 && oE.altar.encendidos === 0 && oE.altar.oleada === 0 && oE.altar.resuelto === false, 'estado inicial del altar expuesto en g.altar', oE.altar);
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

  // 5. La llama: se coge con E, dura 9 s, no deja subir el frio, se pierde al expirar, por golpe y por esquiva
  const llama = JSON.parse(await ev(`(()=>{const g=game.interno;AT.clearFrio();g.altar.llama=0;const e=AT.lights().ent;
    const l=AT.usar(e.x,e.z);const trasCoger={label:l,llama:g.altar.llama,flama:!!(g.altarSesion.flamaSela&&g.altarSesion.flamaSela.visible),padre:g.altarSesion.flamaSela?.parent===g.playerGroup};
    g.playerGroup.position.set(6,0,-2);game.sim(4);const lejos={frio:g.altar.frio,llama:g.altar.llama};
    AT.usar(e.x,e.z);g.playerGroup.position.set(6,0,-2);let t=0;while(t<12&&g.altar.llama>0){game.sim(1/60);t+=1/60;}
    const finSinFrio={t,llama:g.altar.llama,flama:!!(g.altarSesion.flamaSela&&g.altarSesion.flamaSela.visible),frio:g.altar.frio};
    game.sim(.6);const fin={t,llama:g.altar.llama,flama:!!(g.altarSesion.flamaSela&&g.altarSesion.flamaSela.visible),frio:g.altar.frio};
    AT.usar(e.x,e.z);g.invulnTimer=0;g.parryWindowTimer=0;g.blockActive=false;g.damagePlayer(5);const golpe={llama:g.altar.llama,flama:!!(g.altarSesion.flamaSela&&g.altarSesion.flamaSela.visible)};
    AT.usar(e.x,e.z);g.dodgeCooldown=0;g.dodgeTimer=0;g.staggerBlock=0;g.stoneTimer=0;g.performDodge();const esq={llama:g.altar.llama,flama:!!(g.altarSesion.flamaSela&&g.altarSesion.flamaSela.visible)};
    return JSON.stringify({trasCoger,lejos,fin,golpe,esq});})()`));
  ve(/Coger la llama/.test(llama.trasCoger.label || '') && llama.trasCoger.llama === 9 && llama.trasCoger.flama && llama.trasCoger.padre, 'con E se coge la llama y se ve sobre Sela', llama.trasCoger);
  ve(llama.lejos.frio === 0 && llama.lejos.llama > 4, 'llevando la llama el frio no sube', llama.lejos);
  ve(llama.fin.t > 8.85 && llama.fin.t < 9.25 && llama.fin.llama === 0 && !llama.fin.flama && llama.fin.frio > 0, 'la llama se pierde a los 9 s y el frio vuelve a subir', llama.fin);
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
  ve(dos.tras0.hecha && /Encender/.test(dos.tras0.label || '') && dos.tras0.llama > 7.5, 'con E junto a un brasero apagado se enciende sin gastar la llama', dos.tras0);
  ve(dos.enc === 2 && dos.llama > 5 && dos.flama, 'dos braseros del puzle encendidos y Sela con la llama', dos);
  await w(700); await foto('braseros');
  await ev(`game.setCameraDistance(100)`);
  const magia = JSON.parse(await ev(`(()=>{const g=game.interno;g.altar.llama=0;const p=AT.lights().puzle.find(q=>!q.hecha);const enc0=g.altar.encendidos;
    AT.golpeMagia(p.x,p.z,'ice');const conHielo=AT.lights().puzle.find(q=>q.x===p.x&&q.z===p.z).hecha;
    AT.golpeMagia(p.x,p.z,'fire');const conFuego=AT.lights().puzle.find(q=>q.x===p.x&&q.z===p.z).hecha;
    return JSON.stringify({conHielo,conFuego,enc0,enc1:g.altar.encendidos,llama:g.altar.llama});})()`));
  ve(!magia.conHielo && magia.conFuego && magia.enc1 === magia.enc0 + 1 && magia.llama === 0, 'un hechizo de fuego enciende un brasero y otro elemento no', magia);

  // 7. Cambiar de zona y volver no deja medidor, llama ni enemigos
  const salirVolver = JSON.parse(await ev(`(()=>{const g=game.interno;const e=AT.lights().ent;
    AT.clearFrio();g.altar.frio=0.55;AT.usar(e.x,e.z);
    const p=g.currentZone.portals.find(p=>p.targetZone==='sendero_molino');
    g.playerGroup.position.set(p.x,0,p.z);g.updateProximityPrompts();const lab=g.nearestInteractLabel;g.triggerInteract();
    const fuera={zone:g.currentZone.id,altar:{...g.altar},flama:!!g.altarSesion.flamaSela,enemigos:g.enemies.filter(q=>!q.dead&&q.id.startsWith('altar_oleada_')).length,lab};
    const v=g.currentZone.portals.find(p=>p.targetZone==='altar_helado');g.enemies=[];g.playerGroup.position.set(v.x,0,v.z);g.updateProximityPrompts();g.triggerInteract();
    const vuelta={zone:g.currentZone.id,altar:{...g.altar},flama:!!(g.altarSesion.flamaSela&&g.altarSesion.flamaSela.visible),enemigos:g.enemies.filter(q=>!q.dead&&q.id.startsWith('altar_oleada_')).length,lights:AT.lights()};
    return JSON.stringify({fuera,vuelta});})()`));
  ve(salirVolver.fuera.zone === 'sendero_molino' && /Volver/.test(salirVolver.fuera.lab || '') && salirVolver.fuera.altar.frio === 0 && salirVolver.fuera.altar.llama === 0 && salirVolver.fuera.altar.encendidos === 0 && salirVolver.fuera.altar.oleada === 0 && !salirVolver.fuera.flama && salirVolver.fuera.enemigos === 0, 'al salir de la zona se limpia medidor, llama y enemigos', salirVolver.fuera);
  ve(salirVolver.vuelta.zone === 'altar_helado' && salirVolver.vuelta.altar.frio === 0 && salirVolver.vuelta.altar.llama === 0 && salirVolver.vuelta.altar.encendidos === 0 && salirVolver.vuelta.altar.oleada === 0 && !salirVolver.vuelta.flama && salirVolver.vuelta.enemigos === 0 && salirVolver.vuelta.lights.puzle.every((p) => !p.hecha) && salirVolver.vuelta.lights.ent.hecha, 'al volver la sala arranca limpia y sin enemigos', salirVolver.vuelta);

  // 8. Antes de vencer, el altar no da el Colmillo
  const relicia = JSON.parse(await ev(`(()=>{const g=game.interno;const i=g.currentZone.interactables.find(i=>i.id==='shrine_frost_fang');
    g.playerGroup.position.set(i.x,0,i.z+1.8);g.updateProximityPrompts();const lab=g.nearestInteractLabel;g.triggerInteract();
    return JSON.stringify({lab,toast:document.querySelector('#toast-banner')?.textContent||'',arma:g.progress.unlockedWeapons.includes('weapon.frost_fang')});})()`));
  ve(/Altar Helado/.test(relicia.lab || '') && /hielo/i.test(relicia.toast) && !relicia.arma, 'el altar con hielo no da el Colmillo', relicia);

  // 9. Cuatro braseros abren las tres oleadas; cada tanda apaga uno que se puede volver a encender
  const ola1 = JSON.parse(await ev(`(()=>{const g=game.interno;AT.fresh();AT.clearFrio();const L=AT.lights();const e=L.ent;const ps=L.puzle;
    const enc=[];let llamaTrasEncender=0;
    for(let i=0;i<4;i++){AT.usar(e.x,e.z);const l=AT.usar(ps[i].x,ps[i].z);enc.push({label:l,hecha:AT.lights().puzle[i].hecha,enc:g.altar.encendidos,oleada:g.altar.oleada});if(i===3)llamaTrasEncender=g.altar.llama;}
    game.sim(.15);const st=AT.state();
    return JSON.stringify({enc,llamaTrasEncender,altar:st.altar,enemigos:st.enemigos,reja:st.reja,lights:AT.lights()});})()`));
  ve(ola1.enc.slice(0,3).every((x) => x.hecha && x.oleada === 0) && ola1.enc[2].enc === 3 && ola1.enc[3].oleada === 1, 'cuatro braseros: los tres primeros no abren oleada y el cuarto inicia la 1', ola1.enc);
  const en1 = ola1.enemigos.filter((e) => e.id.startsWith('altar_oleada_1_'));
  ve(ola1.altar.oleada === 1 && en1.length === 3 && en1.every((e) => e.kind === 'sabueso_tormenta'), 'oleada 1: 3 sabuesos', en1);
  ve(ola1.reja && ola1.altar.encendidos === 3 && ola1.lights.puzle.filter((p) => p.hecha).length === 3, 'al empezar la oleada se apaga un brasero y la reja cierra la salida', { reja: ola1.reja, enc: ola1.altar.encendidos, lights: ola1.lights.puzle });
  const portalCerrado = JSON.parse(await ev(`(()=>{const g=game.interno;const p=g.currentZone.portals.find(p=>p.targetZone==='sendero_molino');
    g.playerGroup.position.set(p.x,0,p.z);g.updateProximityPrompts();const lab=g.nearestInteractLabel;g.triggerInteract();
    return JSON.stringify({lab,zone:g.currentZone.id});})()`));
  ve(portalCerrado.zone === 'altar_helado' && /cierra durante las oleadas/i.test(portalCerrado.lab || ''), 'durante la oleada la salida esta cerrada', portalCerrado);
  // Captura de la oleada: Sela frente a los enemigos
  await ev(`(()=>{const g=game.interno;g.playerGroup.position.set(0,0,1);g.progress.hp=g.progress.maxHp;})()`);
  await w(650); await foto('oleada');
  const reencender = JSON.parse(await ev(`(()=>{const g=game.interno;const apag=AT.lights().puzle.find(p=>!p.hecha),e=AT.lights().ent;
    AT.usar(e.x,e.z);const l=AT.usar(apag.x,apag.z);return JSON.stringify({l,hecha:AT.lights().puzle.find(p=>p.x===apag.x&&p.z===apag.z).hecha,enc:g.altar.encendidos,oleada:g.altar.oleada});})()`));
  ve(reencender.hecha && reencender.enc === 4 && reencender.oleada === 1, 'durante la oleada se puede volver a encender el brasero apagado', reencender);

  const ola2 = JSON.parse(await ev(`(()=>{const g=game.interno;const n=AT.matarOleada(1);game.sim(.9);const st=AT.state();return JSON.stringify({n,altar:st.altar,enemigos:st.enemigos,lights:AT.lights()});})()`));
  const en2 = ola2.enemigos.filter((e) => e.id.startsWith('altar_oleada_2_'));
  ve(ola2.altar.oleada === 2 && en2.length === 3 && en2.filter((e) => e.kind === 'sabueso_tormenta').length === 2 && en2.filter((e) => e.kind === 'vigia_escarcha').length === 1, 'oleada 2: 2 sabuesos y 1 Vigía Glacial', en2);
  ve(ola2.altar.encendidos === 3, 'al empezar la oleada 2 se apaga otro brasero', ola2.altar);
  const ola3 = JSON.parse(await ev(`(()=>{const g=game.interno;const n=AT.matarOleada(2);game.sim(.9);const st=AT.state();return JSON.stringify({n,altar:st.altar,enemigos:st.enemigos});})()`));
  const en3 = ola3.enemigos.filter((e) => e.id.startsWith('altar_oleada_3_'));
  ve(ola3.altar.oleada === 3 && en3.length === 3 && en3.filter((e) => e.kind === 'guardian').length === 2 && en3.filter((e) => e.kind === 'vigia_escarcha').length === 1, 'oleada 3: 2 Guardianes Congelados y 1 Vigía', en3);

  // 10. Premio una sola vez y sala resuelta
  const premio = JSON.parse(await ev(`(()=>{const g=game.interno;g.playerGroup.position.set(0,0,17);const n=AT.matarOleada(3);game.sim(1.0);
    const st=AT.state(),rec=AT.recompensa(),toast=document.querySelector('#toast-banner')?.textContent||'';
    const notaNueva=g.progress.journalNotes.filter(x=>/Colmillo|escarcha/i.test(x)).length;
    return JSON.stringify({n,altar:st.altar,reja:st.reja,hielo:st.hielo,trozos:st.trozos,haz:st.haz,espada:st.espada,rec,toast,notaNueva,enemigos:st.enemigos});})()`));
  ve(premio.altar.resuelto && premio.altar.oleada === 3 && premio.hielo === false && premio.trozos && premio.haz && premio.espada && !premio.reja, 'al vencer se rompe el hielo, aparece el haz y flota la espada', premio);
  ve(premio.rec.tieneArma && premio.rec.armas === 1 && premio.rec.recetas && premio.rec.notas > 0 && premio.rec.mazmorras === 1, 'el premio da el Colmillo, la nota y su receta una vez', premio.rec);
  await ev(`(()=>{const g=game.interno;AT.dismiss();g.altar.frio=0;g.playerGroup.position.set(0,0,-11);})()`);
  await w(700); await foto('premio');
  const premioUna = JSON.parse(await ev(`(()=>{const g=game.interno;const antes=AT.recompensa();const i=g.currentZone.interactables.find(i=>i.id==='shrine_frost_fang');
    g.playerGroup.position.set(i.x,0,i.z+1.8);g.updateProximityPrompts();const lab=g.nearestInteractLabel;g.triggerInteract();
    const despues=AT.recompensa();const toast=document.querySelector('#toast-banner')?.textContent||'';
    return JSON.stringify({lab,toast,antes,despues});})()`));
  ve(/ya recogido/i.test(premioUna.lab || '') && /ya llevas/i.test(premioUna.toast) && JSON.stringify(premioUna.antes) === JSON.stringify(premioUna.despues), 'el Colmillo y su receta no se repiten', premioUna);
  // Al salir y volver, la sala sigue resuelta y sin enemigos
  const resueltaVuelta = JSON.parse(await ev(`(()=>{const g=game.interno;const p=g.currentZone.portals.find(p=>p.targetZone==='sendero_molino');
    g.playerGroup.position.set(p.x,0,p.z);g.updateProximityPrompts();const lab=g.nearestInteractLabel;g.triggerInteract();
    const z1=g.currentZone.id;const v=g.currentZone.portals.find(p=>p.targetZone==='altar_helado');g.enemies=[];g.playerGroup.position.set(v.x,0,v.z);g.updateProximityPrompts();g.triggerInteract();
    const st=AT.state();return JSON.stringify({lab,z1,zone:g.currentZone.id,altar:st.altar,hielo:st.hielo,trozos:st.trozos,haz:st.haz,reja:st.reja,enemigos:st.enemigos});})()`));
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
  ve(vieja.zone === 'altar_helado' && vieja.altar.resuelto && vieja.altar.oleada === 3 && vieja.altar.encendidos === 4 && !vieja.hielo && vieja.trozos && vieja.haz && !vieja.reja && vieja.enemigos.length === 0 && vieja.receta, 'partida vieja con el Colmillo: la sala sale resuelta y con su receta', vieja);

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
  const cargada = JSON.parse(await ev(`(()=>{const g=game.interno;const st=AT.state();
    const portal=g.currentZone.portals.find(q=>q.targetZone==='sendero_molino');g.playerGroup.position.set(portal.x,0,portal.z);g.updateProximityPrompts();const lab=g.nearestInteractLabel;g.triggerInteract();
    return JSON.stringify({zoneAntes:st.zone,altar:st.altar,hielo:st.hielo,reja:st.reja,enemigos:st.enemigos,lab,zoneDespues:g.currentZone.id});})()`));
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
