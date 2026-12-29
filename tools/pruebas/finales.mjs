// Final I (rito del altar), las dos aperturas del Final III y Final I después de haber visto otro.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/finales.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { carga } from '../contenido/foto.mjs';
import { spawn } from 'child_process'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), w = (m) => new Promise((r) => setTimeout(r, m)), PW = 8700 + process.pid % 90, PD = PW + 300;
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${crearPerfil()}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--use-angle=gl', 'about:blank'], { stdio: 'ignore' }); registrarNavegador(ch);
let fallos = 0, id = 0; const pend = {}, ve = (b, q, d = '') => { if (!b) fallos++; console.log(b ? '  ok ' : 'FALLO', q, b ? '' : JSON.stringify(d)); };
const NUEVA = 'Pagaste el peaje y creíste que bastaba. Tienes una línea en el Libro del Sello, pero ningún pacto en la Sima. Sela, que vino a cobrar, no tiene casa a la que volver.';
const VIEJA = 'Libre de todo registro y ajena a la ambición de los custodios, Sela apoya su astilla sobre el altar no para reclamarlo, sino para extinguir su eco.';
try {
  // Datos del epílogo: se resuelve con el mismo motor que usa el juego.
  const M = await carga(`export * from './src/contenido/motor'; export { FINALES } from './src/contenido/carga'; export { createDefaultProgress } from './src/systems/storage';`);
  const pPaid = M.createDefaultProgress(); pPaid.millToll = 'paid'; pPaid.marcas = [];
  const pNone = M.createDefaultProgress(); pNone.millToll = 'unresolved'; pNone.marcas = [];
  const ashPaid = M.textosFinal(pPaid, M.FINALES.ending_ash), ashNone = M.textosFinal(pNone, M.FINALES.ending_ash);
  ve(ashPaid[0] === NUEVA, 'Final III pagado sin rito abre con la apertura nueva', ashPaid);
  ve(ashNone[0] === VIEJA, 'Final III sin decidir abre con la apertura de siempre', ashNone);
  ve(ashPaid.length === 3 && ashPaid.slice(1).join() === ashNone.slice(1).join(), 'el resto del Final III queda igual', ashPaid);
  ve(M.FINALES.ending_shatter.si === 'marca:rito_pagado' && M.FINALES.ending_seal.si === 'marca:peaje_rechazado', 'condiciones de Final I y Final II', { shatter: M.FINALES.ending_shatter.si, seal: M.FINALES.ending_seal.si });

  let t; for (let i = 0; i < 60 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); ws.onmessage = (m) => { const d = JSON.parse(m.data); pend[d.id]?.(d); };
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 90) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 260)); return r.result.result?.value; };
  await c('Page.enable'); await c('Runtime.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await ev('try{localStorage.clear()}catch{}');
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}?nav=es-ES` });
  for (let i = 0; i < 100 && !(await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)); i++) await w(150);
  await ev(`document.querySelector('#btn-start').click()`); await w(1500);
  await ev(`(()=>{
    document.querySelector('#apertura')?.remove();
    const g=game.interno;
    for(let i=0;i<40&&g.screen==='dialogue';i++){g.closeDialogue?.();game.sim(.1)}
    g.screen='playing';
    const TODAS=['mq_well','mq_centinela','mq_maren','mq_rey_ciego','mq_altar','sq_mill_toll','sq_frost_fang','sq_vado_merchant','sq_forest','sq_marsh','sq_peaks','sq_mines','sq_velas'];
    window.F={
      reset(over={}){
        if(g.activeDialogueId) g.closeDialogue();
        g.audio.saleFinal?.();
        g.hud.showEnding(null, g.progress.score);
        g.screen='playing';
        const p=g.progress;
        p.endingReached=null;
        p.millToll='paid';
        p.coins=5000;
        p.worldTimeHours=22;
        p.pozoForzado=false;
        p.barreraVegaAbierta=true;
        p.subjefesVencidos={garza:true,mastin:true,confesor:true,viejo:true,perforador:true,juez:true};
        p.bossesDefeated={centinela:true,maren:true,rey_ciego:true};
        p.unlockedWeapons=['weapon.sun_edge','weapon.frost_fang','weapon.night_verdict'];
        p.inventory={...(p.inventory||{}), pagina_libro_sello:0};
        p.marcas=['pagina_leida'];
        p.misionesHechas=[...TODAS];
        p.misionPasos={};
        if(over.millToll!==undefined) p.millToll=over.millToll;
        if(over.coins!==undefined) p.coins=over.coins;
        if(over.worldTimeHours!==undefined) p.worldTimeHours=over.worldTimeHours;
        if(over.pozoForzado!==undefined) p.pozoForzado=over.pozoForzado;
        if(over.barreraVegaAbierta!==undefined) p.barreraVegaAbierta=over.barreraVegaAbierta;
        if(over.subjefes) Object.assign(p.subjefesVencidos, over.subjefes);
        if(over.weapons) p.unlockedWeapons=[...over.weapons];
        if(over.marcas) p.marcas=[...over.marcas];
        if(over.paginaItem!==undefined) p.inventory.pagina_libro_sello=over.paginaItem?1:0;
        if(over.endingReached!==undefined) p.endingReached=over.endingReached;
        return true;
      },
      visible(){
        if(g.activeDialogueId) g.closeDialogue();
        g.screen='playing';
        g.openDialogue('altar_ready');
        return { idxs:[...g.hud.dlgVisibleChoices], texts:[...document.querySelectorAll('.dlg-choice-btn')].map(b=>b.innerText.trim()) };
      },
      choose(i){
        if(g.activeDialogueId) g.closeDialogue();
        g.screen='playing';
        g.openDialogue('altar_ready');
        const vis=[...g.hud.dlgVisibleChoices];
        if(!vis.includes(i)) return { error:'opcion no visible', vis };
        g.handleDialogueChoice(i);
        return { ending:g.progress.endingReached, coins:g.progress.coins, rito:g.progress.marcas.includes('rito_pagado'), screen:g.screen, vis };
      }
    };
    return true;
  })()`);

  // Con todo cumplido: sale la opción, cobra 5000 exactas y da Final I.
  await ev(`F.reset()`);
  const vTodo = await ev(`F.visible()`);
  ve(vTodo.idxs.includes(0) && vTodo.idxs.length === 3 && vTodo.texts.some((x) => x.includes('Dejar cinco mil monedas sobre la piedra y firmar en el Libro del Sello.')), 'con todo cumplido sale la opción del rito', vTodo);
  const rTodo = await ev(`F.choose(0)`);
  ve(rTodo.ending === 'ending_shatter' && rTodo.coins === 0 && rTodo.rito && rTodo.screen === 'ending', 'el rito cobra 5000 exactas y da Final I', rTodo);
  await ev(`F.reset({coins:5001})`);
  const rSobra = await ev(`F.choose(0)`);
  ve(rSobra.ending === 'ending_shatter' && rSobra.coins === 1, 'el rito resta 5000 y no todo el dinero', rSobra);

  // Con 4999 monedas no sale.
  await ev(`F.reset({coins:4999})`);
  const v4999 = await ev(`F.visible()`);
  ve(!v4999.idxs.includes(0), 'con 4999 monedas no sale la opción del rito', v4999);

  // Quitando cada requisito por separado, la opción no sale.
  const requisitos = [
    ['peaje pagado', { millToll: 'unresolved' }],
    ['noche', { worldTimeHours: 12 }],
    ['pozo no forzado', { pozoForzado: true }],
    ['barrera abierta', { barreraVegaAbierta: false }],
    ['garza', { subjefes: { garza: false } }],
    ['mastin', { subjefes: { mastin: false } }],
    ['confesor', { subjefes: { confesor: false } }],
    ['viejo', { subjefes: { viejo: false } }],
    ['perforador', { subjefes: { perforador: false } }],
    ['juez', { subjefes: { juez: false } }],
    ['Filo del Alba', { weapons: ['weapon.frost_fang', 'weapon.night_verdict'] }],
    ['Colmillo de Escarcha', { weapons: ['weapon.sun_edge', 'weapon.night_verdict'] }],
    ['Veredicto Nocturno', { weapons: ['weapon.sun_edge', 'weapon.frost_fang'] }],
    ['página leída o en la bolsa', { marcas: [], paginaItem: false }],
  ];
  for (const [nombre, over] of requisitos) {
    await ev(`F.reset(${JSON.stringify(over)})`);
    const v = await ev(`F.visible()`);
    ve(!v.idxs.includes(0), `sin ${nombre} no sale la opción del rito`, v);
  }
  await ev(`F.reset({ marcas: ['pagina_leida'], paginaItem: false })`);
  ve((await ev(`F.visible()`)).idxs.includes(0), 'basta la marca pagina_leida para el rito', await ev(`F.visible()`));
  await ev(`F.reset({ marcas: [], paginaItem: true })`);
  ve((await ev(`F.visible()`)).idxs.includes(0), 'basta llevar pagina_libro_sello para el rito', await ev(`F.visible()`));

  // Finales III y II.
  await ev(`F.reset({ millToll: 'paid', coins: 200, weapons: ['weapon.sun_edge'], marcas: [], paginaItem: false })`);
  const rAshPagado = await ev(`F.choose(1)`);
  const enPantalla = () => ev(`game.interno.hud.endingBody.innerText`);
  ve((await enPantalla()).includes('Pagaste el peaje y creíste que bastaba'), 'en pantalla: quien pagó sin rito lee la apertura nueva', await enPantalla());
  ve(rAshPagado.ending === 'ending_ash' && rAshPagado.screen === 'ending', 'pagar el molino sin rito da Final III', rAshPagado);
  await ev(`F.reset({ millToll: 'unresolved', coins: 200, weapons: ['weapon.sun_edge'], marcas: [], paginaItem: false })`);
  const rAshSin = await ev(`F.choose(1)`);
  ve((await enPantalla()).includes('Libre de todo registro'), 'en pantalla: sin decidir lee la de siempre', await enPantalla());
  ve(rAshSin.ending === 'ending_ash' && rAshSin.screen === 'ending', 'sin decidir da Final III', rAshSin);
  await ev(`F.reset({ millToll: 'refused', coins: 200, weapons: ['weapon.sun_edge'], marcas: [], paginaItem: false })`);
  const rSello = await ev(`F.choose(1)`);
  ve(rSello.ending === 'ending_seal' && rSello.screen === 'ending', 'rechazar el peaje da Final II', rSello);

  // Ver un final no cierra los demas: quien vio el III y luego cumple el rito ve el I.
  await ev(`F.reset({ endingReached: 'ending_ash' })`);
  const rDespues = await ev(`F.choose(0)`);
  ve(rDespues.ending === 'ending_shatter' && rDespues.coins === 0, 'tras ver el Final III, el rito da el Final I', rDespues);
} catch (e) { fallos++; console.log('ERROR', e.message); } finally { console.log(`RESUMEN finales: ${fallos} fallos`); ch.kill(); srv.kill(); await w(300); limpiarPerfil(); process.exit(fallos ? 1 : 0); }
