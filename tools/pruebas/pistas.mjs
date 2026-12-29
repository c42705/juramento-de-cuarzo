// Prueba de las 8 pistas del Final I: cada una sale una sola vez en su sitio, en español e inglés, y cabe en el cuadro de diálogo (escritorio y táctil).
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/pistas.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const R = path.resolve(import.meta.dirname, '../..');
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 9300 + (process.pid % 200);
const PD = PW + 300;
const perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', String(PW), '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', [
  '--headless=new',
  `--remote-debugging-port=${PD}`,
  `--user-data-dir=${perfil}`,
  '--window-size=1280,807',
  '--mute-audio',
  '--no-first-run',
  '--ignore-gpu-blocklist',
  '--use-angle=gl',
  'about:blank',
], { stdio: 'ignore' });
registrarNavegador(ch);

const PISTAS = [
  {
    mision: 'sq_mill_toll',
    zona: 'sendero_molino',
    inter: 'toll_collector',
    dialogo: 'mill_toll_start',
    es: 'Aquí se pagan ciento cincuenta. El altar de arriba cobra mucho más.',
    en: 'Here you pay a hundred and fifty. The altar above charges much more.',
  },
  {
    mision: 'sq_vado_merchant',
    zona: 'vado_ceniza',
    inter: 'vado_merchant',
    opcion: { es: 'rumorea', en: 'whispered' },
    dialogo: 'vado_merchant_rumor',
    es: 'Guarda tus monedas si piensas subir. Dicen que el altar pide cinco mil.',
    en: 'Save your coins if you plan to climb. They say the altar asks for five thousand.',
  },
  {
    mision: 'sq_marsh',
    zona: 'marisma_sal',
    inter: 'marisma_compuertas',
    dialogo: 'marisma_compuertas',
    es: 'No fuerces el Pozo. El altar recuerda a quien entra sin llave.',
    en: 'Do not force the Well. The altar remembers those who enter without a key.',
  },
  {
    mision: 'sq_mines',
    zona: 'minas_cuarzo',
    inter: 'minas_pizarra',
    dialogo: 'minas_pizarra',
    es: 'Con tres fragmentos se abre la barrera. No hace falta romper el Pozo.',
    en: 'Three fragments open the barrier. There is no need to break the Well.',
  },
  {
    mision: 'sq_velas',
    zona: 'vega_cuarzo',
    inter: 'pagina_libro_sello',
    dialogo: 'abadesa_pagina_encontrada',
    pre: 'velas',
    es: 'Falta una hoja en el Libro. Léela antes de subir.',
    en: 'A page is missing from the Book. Read it before you climb.',
  },
  {
    mision: 'sq_peaks',
    zona: 'cumbres_heladas',
    inter: 'cumbres_losa',
    dialogo: 'cumbres_losa',
    es: 'Sube de noche. De día, la Madre no escucha.',
    en: 'Climb at night. By day, the Mother does not listen.',
  },
  {
    mision: 'sq_forest',
    zona: 'bosque_petrificado',
    inter: 'bosque_anillos',
    dialogo: 'bosque_anillos',
    es: 'Seis guardianes cuidan el camino. Mientras quede uno, la cuenta sigue abierta.',
    en: 'Six guardians watch the path. While one remains, the count stays open.',
  },
  {
    mision: 'sq_frost_fang',
    zona: 'altar_helado',
    inter: 'shrine_frost_fang',
    dialogo: 'altar_helado_pista',
    es: 'Tres armas nacieron del Juramento: alba, escarcha y noche. Llévalas juntas al altar.',
    en: 'Three weapons were born of the Oath: dawn, frost, and night. Bring them together to the altar.',
  },
];

const VISTAS = [
  { nombre: 'escritorio', width: 1280, height: 807, mobile: false },
  { nombre: 'tactil_horizontal', width: 844, height: 390, mobile: true },
  { nombre: 'tactil_vertical', width: 390, height: 844, mobile: true },
];

let id = 0;
let bien = 0;
let mal = 0;
const pend = {};
const logs = [];
const ok = (titulo, pass, detalle = '') => {
  if (pass) bien++;
  else mal++;
  console.log(`[${pass ? ' ok ' : 'FALLO'}] ${titulo} -> ${typeof detalle === 'string' ? detalle : JSON.stringify(detalle)}`);
};

try {
  // Comprobar que cada pista aparece exactamente una vez en los archivos de historia (ES) y en sus traducciones (EN)
  const dirH = path.join(R, 'contenido/historia');
  const dirEn = path.join(R, 'contenido/idiomas/en');
  const todosEs = fs.readdirSync(dirH).filter((f) => f.endsWith('.json')).map((f) => fs.readFileSync(path.join(dirH, f), 'utf8')).join('\n');
  const todosEn = fs.readdirSync(dirEn).filter((f) => f.endsWith('.json') && f !== 'interfaz.json').map((f) => fs.readFileSync(path.join(dirEn, f), 'utf8')).join('\n');
  const cuenta = (hay, needle) => hay.split(needle).length - 1;
  for (const p of PISTAS) {
    const ces = cuenta(todosEs, p.es);
    const cen = cuenta(todosEn, p.en);
    ok(`única en archivos (${p.mision})`, ces === 1 && cen === 1, { es: ces, en: cen });
  }

  let t;
  for (let i = 0; i < 80 && !t; i++) {
    await w(200);
    try {
      t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type === 'page');
    } catch {}
  }
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => {
    pend[++id] = r;
    ws.send(JSON.stringify({ id, method, params }));
  });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) pend[d.id]?.(d);
    else if (d.method === 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260));
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') {
      logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200));
    }
  };
  const ev = async (e) => {
    const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) {
      throw new Error(`${e.slice(0, 90)} -> ${r.result.exceptionDetails.exception?.description?.slice(0, 260)}`);
    }
    return r.result.result?.value;
  };

  await c('Runtime.enable');
  await c('Page.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', {
    source: `navigator.getGamepads=()=>[];try{localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}`,
  });

  const carga = async () => {
    await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
    for (let i = 0; i < 120; i++) {
      await w(200);
      if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break;
    }
    await ev(`document.querySelector('#btn-start').click()`);
    for (let i = 0; i < 60 && (await ev('game.state.screen')) === 'title'; i++) await w(200);
    await w(500);
  };

  await carga();

  const encajaEnCuadro = async () => {
    return JSON.parse(await ev(`JSON.stringify((()=>{
      const root=document.querySelector('#dlg-root');
      const box=document.querySelector('#dlg-message-box');
      const txt=document.querySelector('#dlg-text');
      const rr=root.getBoundingClientRect();
      const br=box.getBoundingClientRect();
      const tr=txt.getBoundingClientRect();
      const vw=window.innerWidth, vh=window.innerHeight;
      const texto=txt.textContent?.replace(/◆/g,'').trim()||'';
      return {
        vw, vh,
        rootOk: rr.left>=-1 && rr.right<=vw+1 && rr.top>=-1 && rr.bottom<=vh+1,
        boxOk: br.left>=rr.left-1 && br.right<=rr.right+1 && br.top>=rr.top-1 && br.bottom<=rr.bottom+1,
        txtOk: tr.left>=br.left-1 && tr.right<=br.right+1 && tr.top>=br.top-1 && tr.bottom<=br.bottom+1 && txt.scrollWidth<=txt.clientWidth+1,
        rr: [Math.round(rr.left),Math.round(rr.top),Math.round(rr.right),Math.round(rr.bottom)],
        br: [Math.round(br.left),Math.round(br.top),Math.round(br.right),Math.round(br.bottom)],
        tr: [Math.round(tr.left),Math.round(tr.top),Math.round(tr.right),Math.round(tr.bottom)],
        scroll: [txt.scrollWidth, txt.clientWidth, box.scrollHeight, box.clientHeight],
        texto,
      };
    })())`));
  };

  for (const lang of ['es', 'en']) {
    await ev(`game.interno.setIdioma('${lang}')`);
    await w(120);
    for (const p of PISTAS) {
      const esperado = p[lang];
      const prep = JSON.parse(await ev(`JSON.stringify((()=>{
        const g=game.interno;
        if(g.screen==='dialogue') g.closeDialogue(false);
        g.screen='playing';
        const pr=g.progress;
        pr.marcas=[];
        pr.millToll='unresolved';
        pr.bossesDefeated={centinela:true,maren:true,rey_ciego:false};
        pr.barreraVegaAbierta=true;
        pr.inventory={...pr.inventory,pagina_libro_sello:0};
        g.loadZone(${JSON.stringify(p.zona)}, 0, 0);
        g.enemies=[];
        if(${JSON.stringify(p.pre ?? '')}==='velas'){
          for(const vid of ['vela_oeste','vela_este']){
            const v=g.currentZone.interactables.find(i=>i.id===vid);
            if(v){g.playerGroup.position.set(v.x,0,v.z+0.5);g.updateProximityPrompts();g.triggerInteract();}
          }
        }
        const inter=g.currentZone.interactables.find(i=>i.id===${JSON.stringify(p.inter)});
        if(!inter) return {ok:false,razon:'sin interactable '+${JSON.stringify(p.inter)}};
        g.playerGroup.position.set(inter.x,0,inter.z+Math.min(0.6,inter.radius*0.4));
        g.updateProximityPrompts();
        const label=g.nearestInteractLabel;
        g.triggerInteract();
        const h=g.hud;
        const avanza=()=>{while(h.dlgTyping||h.dlgLineIdx<h.dlgLines.length-1){h.handleDialogueAccept();game.sim(0.05);}};
        if(${JSON.stringify(p.opcion?.[lang] ?? '')}){
          avanza();
          const bs=[...document.querySelectorAll('.dlg-choice-btn')].filter(b=>b.offsetParent);
          const idx=bs.findIndex(b=>b.innerText.includes(${JSON.stringify(p.opcion?.[lang] ?? '')}));
          if(idx<0) return {ok:false,razon:'sin opcion rumor',opciones:bs.map(b=>b.innerText)};
          const prev=h.dlgLockoutTimer; h.dlgLockoutTimer=0; bs[idx].click(); h.dlgLockoutTimer=prev;
          game.sim(0.05);
        }
        const lines=h.dlgLines.map(l=>l.text);
        const targetIdx=lines.findIndex(t=>t.includes(${JSON.stringify(esperado)}));
        const hits=lines.filter(t=>t.includes(${JSON.stringify(esperado)})).length;
        if(targetIdx>=0){
          h.showDialogueLine(targetIdx);
          h.finishCurrentDialogueLine();
        }
        return {
          ok:true,
          label,
          dialogo:g.activeDialogueId,
          hits,
          targetIdx,
          total:lines.length,
          textos:lines,
        };
      })())`));
      ok(
        `${lang.toUpperCase()} ${p.mision}: sale en ${p.inter} (${p.dialogo})`,
        prep.ok && prep.dialogo === p.dialogo && prep.hits === 1,
        prep.ok ? { label: prep.label, dialogo: prep.dialogo, hits: prep.hits, total: prep.total } : prep
      );

      if (prep.ok && prep.targetIdx >= 0) {
        for (const v of VISTAS) {
          await c('Emulation.setDeviceMetricsOverride', {
            width: v.width,
            height: v.height,
            deviceScaleFactor: 1,
            mobile: v.mobile,
          });
          await w(80);
          const m = await encajaEnCuadro();
          const cabe = m.rootOk && m.boxOk && m.txtOk && m.texto.includes(esperado);
          ok(
            `${lang.toUpperCase()} ${p.mision} cabe en ${v.nombre} (${v.width}x${v.height})`,
            cabe,
            cabe ? `root=${m.rr.join(',')} box=${m.br.join(',')}` : m
          );
        }
        await c('Emulation.clearDeviceMetricsOverride');
      }
      await ev(`game.interno.closeDialogue(false)`);
    }
  }

  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 6)));
  console.log(`RESULTADO pistas: ${bien} bien, ${mal} fallos`);
} catch (e) {
  mal++;
  console.log('ERROR', e.message);
} finally {
  ch.kill();
  srv.kill();
  await w(350);
  try { limpiarPerfil(); } catch {}
  process.exit(mal || logs.length ? 1 : 0);
}
