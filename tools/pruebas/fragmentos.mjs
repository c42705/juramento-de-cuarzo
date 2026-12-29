// Fragmentos del sello: seis órdenes de obtención, ventana con 1/2/3, bolsa, misión, barrera,
// partida vieja y partida ya abierta. Capturas en .pruebas/fragmentos/.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/fragmentos.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', SAL = O + '/fragmentos', w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(SAL, { recursive: true });
const PW = 9700 + process.pid % 150, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, bien = 0, mal = 0, roto = ''; const pend = {}, logs = [];
const ve = (ok, que, dato = '') => { ok ? bien++ : mal++; console.log(ok ? ' bien ' : ' FALLO', que, typeof dato == 'string' ? dato : JSON.stringify(dato)); };
const CLAVES = ['garza', 'mastin', 'confesor'];
const ZONA = { garza: 'balsa_hundida', mastin: 'camara_horno', confesor: 'abside_coro' };
const PISTA = {
  garza: 'la Garza Blanca anida en la Balsa Hundida, dentro de la Marisma, al oeste de Vado Ceniza.',
  mastin: 'el Mastín de Brasas guarda la Cámara del Horno, dentro de la Cripta, al oeste de Prados de Ceniza.',
  confesor: 'el Confesor del Péndulo vela en el Ábside del Coro, dentro de la Capilla de la Escarcha, a la que se llega por el Sendero del Molino.',
};
const may = (s) => s[0].toUpperCase() + s.slice(1);
const DESC = 'Una de las tres piezas que abren la barrera de cristal de Vega de Cuarzo. Detrás espera el Centinela, el primer custodio.';
const TRES = 'Ya tienes los tres. Ve a Vega de Cuarzo, al norte de Prados de Ceniza, y toca la barrera de cristal para abrirla.';
const esperado = (hechos) => {
  const faltan = CLAVES.filter((k) => !hechos.includes(k));
  if (!faltan.length) return TRES;
  if (faltan.length === 1) return `Llevas 2 de 3. Te falta uno: ${PISTA[faltan[0]]}`;
  return `Llevas 1 de 3. Te faltan dos: ${PISTA[faltan[0]]} ${may(PISTA[faltan[1]])}`;
};
// las seis permutaciones de los tres fragmentos
const ORDENES = [['garza', 'mastin', 'confesor'], ['garza', 'confesor', 'mastin'], ['mastin', 'garza', 'confesor'], ['mastin', 'confesor', 'garza'], ['confesor', 'garza', 'mastin'], ['confesor', 'mastin', 'garza']];

try {
  let t; for (let i = 0; i < 300 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value).join(' ').slice(0, 300)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 140) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 300)); return r.result.result?.value; };
  const J = async (e) => JSON.parse(await ev(e));
  const foto = async (n) => { await w(250); fs.writeFileSync(`${SAL}/${n}.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
  const talla = async (W, H) => { await c('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false }); await w(200); };
  const url = `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}`;
  const carga = async (btn = '#btn-start') => {
    await c('Page.navigate', { url });
    for (let i = 0; i < 120; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('${btn}')?.offsetParent`)) break; }
    await ev(`document.querySelector('${btn}').click()`);
    for (let i = 0; i < 80 && await ev('game.state.screen') == 'title'; i++) await w(200);
    await w(450);
    await ev(`(()=>{const g=game.interno;if(g.screen!=='playing'){g.closeDialogue?.(false);g.screen='playing';g.updateTouchControls?.();}while(g.hud.isAcquisitionPopupOpen())g.hud.dismissAcquisitionPopup();return g.screen})()`);
  };
  await c('Runtime.enable'); await c('Page.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{const s=JSON.parse(localStorage.getItem('juramento_cuarzo_settings_v1')||'{}');s.idioma='es';localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify(s))}catch{}` });
  await talla(1280, 720);
  await carga('#btn-start');

  await ev(`(()=>{const g=game.interno; window.FR={
    limpia(){ for(let i=0;i<12&&g.hud.isAcquisitionPopupOpen();i++) g.hud.dismissAcquisitionPopup(); g.hud.toastEl.classList.remove('visible'); g.hud.toastTimer=0; },
    pon(f){ const p=g.progress; g.closeMenu?.(false); g.closeDialogue?.(false); g.screen='playing'; FR.limpia();
      p.fragmentos={garza:!!f.garza,mastin:!!f.mastin,confesor:!!f.confesor}; p.barreraVegaAbierta=false;
      p.bossesDefeated={centinela:false,maren:false,rey_ciego:false}; p.centinelaEnfurecido=false; p.pendingBossDrops=[];
      p.subjefesVencidos={garza:false,mastin:false,confesor:false,viejo:false,perforador:false,juez:false};
      p.mazmorras=p.mazmorras.filter(k=>!/^(balsa_hundida|camara_horno|abside_coro):/.test(k));
      p.discoveredRecipes=p.discoveredRecipes.filter(r=>!/^craft_(salt_saber|ash_greatsword|quartz_estoc)/.test(r));
      delete p.inventory.fragmento_sello; g.comboResetTimer=0; g.screen='playing'; g.updateTouchControls?.(); },
    abre(zona, vencido=true){ const p=g.progress; if(vencido) p.subjefesVencidos[zona==='balsa_hundida'?'garza':zona==='camara_horno'?'mastin':'confesor']=true;
      g.loadZone(zona,0,17); g.closeDialogue?.(false); g.screen='playing'; p.hp=p.maxHp; g.comboResetTimer=0;
      const ch=g.currentZone.mazmorra.piezas.find(q=>q.tipo==='c'); g.playerGroup.position.set(ch.x,0,ch.z-1.3); g.mazSesion.ult.set('sela',[ch.x,ch.z-1.3]);
      g.updateProximityPrompts(); const label=g.nearestInteractLabel; g.triggerInteract(); return label; },
    popup(){ const q=id=>document.getElementById(id), el=q('acq-panel'), r=el.getBoundingClientRect(); return {
      abierto:q('acquisition-modal').classList.contains('visible'), id:g.hud.acqActive?.id??'', batch:g.hud.acqBatchTotal,
      nombre:q('acq-item-name').textContent, cat:q('acq-category-badge').textContent, stats:q('acq-stats-row').textContent,
      desc:q('acq-description').textContent, next:q('acq-next-text').textContent, nextHtml:q('acq-next-text').innerHTML,
      icon:q('acq-icon-img').getAttribute('src'), kind:el.dataset.kind, top:+r.top.toFixed(1), bottom:+r.bottom.toFixed(1),
      left:+r.left.toFixed(1), right:+r.right.toFixed(1), vw:innerWidth, vh:innerHeight, scroll:el.scrollHeight, client:el.clientHeight }; },
    meta(zona){ g.loadZone(zona,0,17); g.closeDialogue?.(false); g.screen='playing'; const e=g.enemies.find(e=>e.esSubjefe); const nombre=e.arch.name; e.hp=1; g.damageEnemy(e,999999,'crystal'); return {nombre,toast:g.hud.toastEl.textContent,timer:+g.hud.toastTimer.toFixed(2),ven:Boolean(g.progress.subjefesVencidos[zona==='balsa_hundida'?'garza':zona==='camara_horno'?'mastin':'confesor'])}; },
  }; return 1})()`);

  // 1. Aviso al vencer al subjefe: fragmento pendiente (3,5 s) y fragmento ya conseguido (como hoy)
  const mata = await J(`(()=>{const g=game.interno; game.nivel(99); FR.pon({garza:false,mastin:false,confesor:false}); const r=FR.meta('balsa_hundida'); g.progress.fragmentos.garza=true; FR.pon({garza:true,mastin:false,confesor:false}); g.progress.fragmentos.garza=true; g.loadZone('balsa_hundida',0,17); g.screen='playing'; const e=g.enemies.find(e=>e.esSubjefe); const n=e.arch.name; e.hp=1; g.damageEnemy(e,999999,'crystal'); const r2={nombre:n,toast:g.hud.toastEl.textContent,timer:+g.hud.toastTimer.toFixed(2)}; FR.limpia(); return JSON.stringify({r,r2});})()`);
  ve(mata.r.toast === 'Garza Blanca del Salar derrotado. La reja del cofre se ha abierto.' && Math.abs(mata.r.timer - 3.5) < 0.05 && mata.r.ven, 'al vencer con fragmento pendiente avisa de la reja del cofre, 3,5 s', mata.r);
  ve(mata.r2.toast === 'Garza Blanca del Salar derrotado' && Math.abs(mata.r2.timer - 2.4) < 0.05, 'al vencer con fragmento ya conseguido conserva el aviso de siempre', mata.r2);

  // 2. Los seis órdenes posibles y el texto exacto de la ventana con 1, 2 y 3
  for (const orden of ORDENES) {
    let ok = true, detalle = [];
    for (let i = 0; i < 3; i++) {
      const clave = orden[i], hechos = orden.slice(0, i + 1);
      const previo = Object.fromEntries(orden.slice(0, i).map((k) => [k, true]));
      await ev(`(()=>{const g=game.interno;FR.pon(${JSON.stringify(previo)});const label=FR.abre('${ZONA[clave]}');return label})()`);
      const p = await J(`JSON.stringify(FR.popup())`);
      const esp = esperado(hechos);
      const bienEsta = p.abierto && p.id === 'fragmento_sello' && p.batch >= 2 && p.nombre === 'Fragmento del sello' && p.cat === 'Objeto clave' && p.desc === DESC && p.next === esp && p.icon.includes('item_seal_fragment.png') && p.kind === 'key' && p.stats.includes('Legendario') && p.nextHtml.includes('hl-main');
      if (!bienEsta) { ok = false; detalle.push({ i, clave, next: p.next, esp, id: p.id, batch: p.batch, nombre: p.nombre, cat: p.cat, stats: p.stats, icon: p.icon, kind: p.kind }); }
      await ev(`FR.limpia()`);
    }
    ve(ok, `orden ${orden.join(' → ')}: ventana exacta al llevar 1, 2 y 3 fragmentos`, ok ? '' : detalle);
  }
  // La primera ventana del cofre es la del fragmento; después llega el objeto del cofre
  const primero = await J(`(()=>{const g=game.interno;FR.pon({garza:false,mastin:false,confesor:false});FR.abre('balsa_hundida');const a={id:g.hud.acqActive?.id,batch:g.hud.acqBatchTotal};g.hud.dismissAcquisitionPopup();const b={id:g.hud.acqActive?.id,abierto:g.hud.isAcquisitionPopupOpen()};FR.limpia();return JSON.stringify({a,b});})()`);
  ve(primero.a.id === 'fragmento_sello' && primero.b.id === 'potion_minor', 'la ventana del fragmento es la primera del cofre, antes que el objeto', primero);

  // 3. Ventana a 1280x720 y 1600x900, en español y en inglés, y capturas uno/dos/tres
  const metas = [['es', [], 'garza', 'uno'], ['es', ['garza'], 'mastin', 'dos'], ['es', ['garza', 'mastin'], 'confesor', 'tres']];
  for (const lang of ['es', 'en']) {
    for (const [, previos, clave, slug] of metas) {
      await talla(1280, 720);
      await ev(`(()=>{const g=game.interno;g.setIdioma('${lang}');const prev=${JSON.stringify(Object.fromEntries(previos.map((k) => [k, true])))};FR.pon(prev);FR.abre('${ZONA[clave]}');return 1})()`);
      await w(320);
      for (const [W, H] of [[1280, 720], [1600, 900]]) {
        await talla(W, H);
        const p = await J(`JSON.stringify(FR.popup())`);
        ve(p.abierto && p.top >= 0 && p.bottom <= p.vh + 0.5 && p.left >= 0 && p.right <= p.vw + 0.5 && p.scroll <= p.client + 1, `ventana ${lang} ${slug} cabe entera a ${W}x${H}`, { top: p.top, bottom: p.bottom, vh: p.vh, scroll: p.scroll, client: p.client });
        if (lang === 'es' && W === 1280) await foto(slug);
      }
      await talla(1280, 720);
      await ev(`FR.limpia()`);
    }
  }
  await ev(`game.interno.setIdioma('es')`);

  // 4. Bolsa: 1/3, 2/3 y 3/3; descripción y siguiente paso; no está en inventory ni se vende; desaparece al abrir la barrera
  const bolsaEstados = [];
  for (const frags of [{ garza: true, mastin: false, confesor: false }, { garza: true, mastin: true, confesor: false }, { garza: true, mastin: true, confesor: true }]) {
    const r = await J(`(()=>{const g=game.interno,h=g.hud;FR.pon(${JSON.stringify(frags)});g.openMenu('inventory');h.invSubCat='key';h.refreshMenuView();const i=h.menuEntries.findIndex(e=>e.id==='fragmento_sello');h.menuSelectedIdx=i;h.renderMenuSelection();const card=document.querySelector('#menu-list .rpg-item-card.selected');const entry=h.menuEntries[i];const insp=document.querySelector('#menu-inspector');return JSON.stringify({i,nombre:entry?.name,sub:entry?.sub,badge:card?.querySelector('.rpg-card-badge')?.textContent,desc:entry?.renderInspector().includes(${JSON.stringify(DESC)}),txt:insp?.innerText||'',inventario:'fragmento_sello' in g.progress.inventory});})()`);
    bolsaEstados.push(r);
    if (frags.mastin && !frags.confesor) { await talla(1280, 720); await w(150); await foto('bolsa'); }
    await ev(`game.interno.closeMenu(false)`);
  }
  const nFrags = [1, 2, 3];
  bolsaEstados.forEach((r, i) => {
    const esp = esperado(CLAVES.slice(0, i + 1));
    ve(r.i >= 0 && r.nombre === 'Fragmento del sello' && r.badge === `${nFrags[i]}/3` && r.desc && r.txt.includes(DESC) && r.txt.includes(esp) && !r.inventario && r.sub.includes('Objeto clave'), `bolsa con ${nFrags[i]}/3: nombre, cantidad, descripción y siguiente paso`, r);
  });
  const venta = await J(`(()=>{const g=game.interno;FR.pon({garza:true,mastin:false,confesor:false});g.openShop('shop_vado');const h=g.hud;h.shopTab='sell';h.refreshShopView();const hay=h.shopEntries.some(e=>e.id==='fragmento_sello');const ids=h.shopEntries.map(e=>e.id);g.closeShop(false);g.progress.barreraVegaAbierta=true;g.openMenu('inventory');h.invSubCat='key';h.refreshMenuView();const tras=h.menuEntries.some(e=>e.id==='fragmento_sello');g.closeMenu(false);return JSON.stringify({hay,ids,tras});})()`);
  ve(!venta.hay && !venta.tras, 'el fragmento no se vende y desaparece de la bolsa cuando la barrera ya está abierta', venta);

  // 5. Misión «Primer Custodio» en el rastreador y en la bitácora
  const mision = await J(`(()=>{const g=game.interno,p=g.progress,h=g.hud;FR.pon({garza:true,mastin:false,confesor:false});p.activeMainQuestId='mq_centinela';p.prioritizedQuestId='mq_centinela';p.zone='vado_ceniza';g.loadZone('vado_ceniza',0,5.5);g.screen='playing';game.sim(.15);const tr=document.querySelector('#quest-tracker');const lis=[...tr.querySelectorAll('.pistas-fragmentos li')].map(li=>({t:li.textContent,s:li.getAttribute('style')||'',f:li.dataset.fragmento}));const txtT=tr.innerText;const res={txtT,lis,visible:tr.classList.contains('visible')};
    g.openMenu('journal');const i=h.menuEntries.findIndex(e=>e.id==='quest_mq_centinela');h.menuSelectedIdx=i;h.renderMenuSelection();const insp=document.querySelector('#menu-inspector');res.i=i;res.txtI=insp?.innerText||'';res.lisI=[...insp.querySelectorAll('.pistas-fragmentos li')].map(li=>({t:li.textContent,s:li.getAttribute('style')||''}));return JSON.stringify(res);})()`);
  await talla(1280, 720); await w(150); await foto('mision');
  await ev(`game.interno.closeMenu(false)`);
  const labels = ['Fragmento de la Garza Blanca · Marisma', 'Fragmento del Mastín de Brasas · Cripta', 'Fragmento del Confesor · Capilla de la Escarcha'];
  const lisOk = (l) => l.length === 3 && labels.every((x, i) => l[i].t.includes(x)) && l[0].s.includes('line-through') && !l[1].s.includes('line-through') && !l[2].s.includes('line-through') && l[0].t.includes('✓') && l[1].t.includes('○') && l[2].t.includes('○');
  ve(mision.visible && lisOk(mision.lis) && mision.txtT.includes('Pozo Sellado'), 'rastreador: lista de los tres, tachado el conseguido y camino del Pozo', mision.lis);
  ve(mision.i >= 0 && lisOk(mision.lisI) && mision.txtI.includes('Pozo Sellado'), 'bitácora: Primer Custodio con la lista y tachados', mision.lisI);
  const mision3 = await J(`(()=>{const g=game.interno,p=g.progress,h=g.hud;FR.pon({garza:true,mastin:true,confesor:true});p.activeMainQuestId='mq_centinela';p.prioritizedQuestId='mq_centinela';p.zone='vado_ceniza';g.loadZone('vado_ceniza',0,5.5);g.screen='playing';game.sim(.15);const txtT=document.querySelector('#quest-tracker').innerText;g.openMenu('journal');const i=h.menuEntries.findIndex(e=>e.id==='quest_mq_centinela');h.menuSelectedIdx=i;h.renderMenuSelection();const txtI=document.querySelector('#menu-inspector').innerText;g.closeMenu(false);return JSON.stringify({txtT,txtI});})()`);
  const paso3 = 'Abre la barrera de cristal en Vega de Cuarzo con los tres fragmentos.';
  ve(mision3.txtT.includes(paso3) && mision3.txtT.includes('Pozo Sellado') && mision3.txtI.includes(paso3) && mision3.txtI.includes('Pozo Sellado'), 'con los tres el paso pide abrir la barrera y sigue mencionando el Pozo', [mision3.txtT.slice(0, 160), mision3.txtI.slice(0, 160)]);

  // 6. Barrera: aviso de 6 s, cuántos lleva y solo los que faltan con su lugar
  await talla(1280, 720);
  const avisos = [];
  for (const frags of [{}, { garza: true }, { garza: true, mastin: true }]) {
    const r = await J(`(()=>{const g=game.interno,p=g.progress;FR.pon(${JSON.stringify(frags)});p.bossesDefeated.centinela=false;p.barreraVegaAbierta=false;g.loadZone('vega_cuarzo',0,12);g.screen='playing';const i=g.currentZone.interactables.find(i=>i.accion==='barrera_vega');g.playerGroup.position.set(i.x,0,i.z);g.updateProximityPrompts();g.triggerInteract();return JSON.stringify({toast:g.hud.toastEl.textContent,html:g.hud.toastEl.innerHTML,timer:g.hud.toastTimer,visible:g.hud.toastEl.classList.contains('visible'),htmlSvg:document.getElementById('toast-banner').innerHTML});})()`);
    avisos.push(r);
  }
  const no = (t, x) => !t.includes(x);
  ve(avisos[0].toast.startsWith('Llevas 0 de 3. Faltan 3:') && avisos[0].toast.includes('Garza Blanca') && avisos[0].toast.includes('Mastín de Brasas') && avisos[0].toast.includes('Confesor del Péndulo') && Math.abs(avisos[0].timer - 6) < 0.05 && avisos[0].visible, 'barrera con 0: dice cuántos lleva, los tres sitios y dura 6 s', avisos[0]);
  ve(avisos[1].toast.startsWith('Llevas 1 de 3. Faltan 2:') && no(avisos[1].toast, 'Garza Blanca') && avisos[1].toast.includes('la Cámara del Horno') && avisos[1].toast.includes('Cámara del Horno') && avisos[1].toast.includes('Ábside del Coro') && avisos[1].toast.includes('Capilla de la Escarcha') && avisos[1].toast.includes('Sendero del Molino') && Math.abs(avisos[1].timer - 6) < 0.05, 'barrera con 1: nombra solo los dos que faltan con su lugar', avisos[1].toast);
  ve(avisos[2].toast.startsWith('Llevas 2 de 3. Faltan 1:') && no(avisos[2].toast, 'Garza Blanca') && no(avisos[2].toast, 'Mastín de Brasas') && avisos[2].toast.includes('Confesor del Péndulo') && avisos[2].toast.includes('Ábside del Coro') && avisos[2].html.includes('hl-main') && Math.abs(avisos[2].timer - 6) < 0.05, 'barrera con 2: nombra solo el que falta y su sitio', avisos[2].toast);
  // captura de la barrera con 1 fragmento (los dos que faltan)
  await ev(`(()=>{const g=game.interno,p=g.progress;FR.pon({garza:true,mastin:false,confesor:false});p.bossesDefeated.centinela=false;p.barreraVegaAbierta=false;g.loadZone('vega_cuarzo',0,12);g.screen='playing';const i=g.currentZone.interactables.find(i=>i.accion==='barrera_vega');g.playerGroup.position.set(i.x,0,i.z);g.updateProximityPrompts();g.triggerInteract();return 1})()`);
  await w(250); await foto('barrera');

  // 7. Partida vieja guardada: ve fragmento en bolsa y misión, sin ventanas atrasadas
  await ev(`(()=>{const g=game.interno,p=g.progress;FR.pon({garza:true,mastin:false,confesor:false});p.subjefesVencidos.garza=true;p.activeMainQuestId='mq_centinela';p.prioritizedQuestId='mq_centinela';p.zone='vado_ceniza';p.playerX=0;p.playerZ=5.5;p.discoveredRooms=['vado_ceniza','marisma_sal','balsa_hundida'];const s=g.snapshotProgress();localStorage.setItem('juramento_cuarzo_save_v1',JSON.stringify(s));const st=JSON.parse(localStorage.getItem('juramento_cuarzo_settings_v1')||'{}');st.idioma='es';localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify(st));})()`);
  await c('Page.navigate', { url }); await w(700);
  for (let i = 0; i < 120; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-continue')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-continue').click()`);
  for (let i = 0; i < 80 && await ev('game.state.screen') == 'title'; i++) await w(200);
  await w(500);
  await ev(`(()=>{const g=game.interno;if(g.screen!=='playing'){g.closeDialogue?.(false);g.screen='playing';g.updateTouchControls?.();}return 1})()`);
  await ev(`(()=>{const g=game.interno; window.FR2={ popup(g){return {abierto:g.hud.isAcquisitionPopupOpen(),queue:g.hud.acqQueue?.length??0,activo:g.hud.acqActive??null};} }; return 1})()`);
  const vieja = await J(`(()=>{const g=game.interno,p=g.progress,h=g.hud;const pop=FR2.popup(g);game.sim(.15);const tr=document.querySelector('#quest-tracker');const txtT=tr.innerText;const lis=[...tr.querySelectorAll('.pistas-fragmentos li')].map(li=>({t:li.textContent,s:li.getAttribute('style')||''}));g.openMenu('inventory');h.invSubCat='key';h.refreshMenuView();const i=h.menuEntries.findIndex(e=>e.id==='fragmento_sello');h.menuSelectedIdx=i;h.renderMenuSelection();const card=document.querySelector('#menu-list .rpg-item-card.selected');const insp=document.querySelector('#menu-inspector');const bolsa={i,nombre:h.menuEntries[i]?.name,badge:card?.querySelector('.rpg-card-badge')?.textContent,txt:insp?.innerText||''};g.closeMenu(false);return JSON.stringify({pop,lis,txtT,bolsa,frag:p.fragmentos});})()`);
  ve(!vieja.pop.abierto && vieja.pop.queue === 0 && vieja.pop.activo === null, 'partida vieja: al cargar no salen ventanas atrasadas', vieja.pop);
  ve(vieja.frag.garza && vieja.bolsa.i >= 0 && vieja.bolsa.nombre === 'Fragmento del sello' && vieja.bolsa.badge === '1/3' && vieja.bolsa.txt.includes(DESC) && vieja.bolsa.txt.includes(esperado(['garza'])), 'partida vieja: el fragmento sale en la bolsa con su texto', vieja.bolsa);
  ve(lisOk(vieja.lis) && vieja.txtT.includes('Pozo Sellado'), 'partida vieja: la misión muestra la lista con el conseguido tachado', vieja.lis);

  // 8. Partida con la barrera ya abierta: sin fragmento en bolsa ni lista en la misión
  await ev(`(()=>{const g=game.interno,p=g.progress;p.fragmentos={garza:true,mastin:true,confesor:true};p.barreraVegaAbierta=true;p.bossesDefeated.centinela=false;p.zone='vado_ceniza';const s=g.snapshotProgress();localStorage.setItem('juramento_cuarzo_save_v1',JSON.stringify(s));})()`);
  await c('Page.navigate', { url }); await w(700);
  for (let i = 0; i < 120; i++) { await w(200); if (await ev(`!!window.game&&!!document.querySelector('#btn-continue')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-continue').click()`);
  for (let i = 0; i < 80 && await ev('game.state.screen') == 'title'; i++) await w(200);
  await w(450);
  const abierta = await J(`(()=>{const g=game.interno,p=g.progress,h=g.hud;if(g.screen!=='playing'){g.closeDialogue?.(false);g.screen='playing';g.updateTouchControls?.();}const pop={abierto:h.isAcquisitionPopupOpen(),activo:h.acqActive??null};g.openMenu('inventory');h.invSubCat='key';h.refreshMenuView();const key=h.menuEntries.some(e=>e.id==='fragmento_sello');h.invSubCat='all';h.refreshMenuView();const all=h.menuEntries.some(e=>e.id==='fragmento_sello');g.closeMenu(false);p.activeMainQuestId='mq_centinela';g.openMenu('journal');h.journalSubCat='pending';h.refreshMenuView();const iq=h.menuEntries.findIndex(e=>e.id==='quest_mq_centinela');if(iq>=0){h.menuSelectedIdx=iq;h.renderMenuSelection();}const txtJ=document.querySelector('#menu-inspector')?.innerText||'';const hayLista=document.querySelectorAll('#menu-inspector .pistas-fragmentos li').length;g.closeMenu(false);return JSON.stringify({pop,key,all,hayLista,txtJ,iq,abierta:p.barreraVegaAbierta});})()`);
  ve(!abierta.pop.abierto && !abierta.key && !abierta.all && abierta.abierta && abierta.hayLista === 0 && !abierta.txtJ.includes('Fragmento de la Garza Blanca'), 'partida ya abierta: sin ventana atrasada, sin fragmento en la bolsa y sin lista en la misión', abierta);

  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO FRAGMENTOS: ${bien} bien, ${mal} fallos${roto ? ', FALLO DEL PROBADOR: ' + roto : ''}`);
} catch (e) { roto = e.stack; console.log('ERROR', e.message); } finally {
  if (roto) console.log(roto.split('\n').slice(0, 4).join('\n'));
  ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(roto || mal || logs.length ? 1 : 0);
}
