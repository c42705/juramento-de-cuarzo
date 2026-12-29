// Prueba del Anciano (confesión y variantes), molinero Basto y correcciones de contradicciones (B_atascos 8 y 9).
// Verifica cada variante, que el cofre no se menciona antes de la confesión, español e inglés y que todo cabe en el cuadro.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/anciano_basto.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const R = path.resolve(import.meta.dirname, '../..');
const O = R + '/.pruebas/anciano_basto';
const w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(O, { recursive: true });

const PW = 9100 + (process.pid % 150);
const PD = PW + 300;
const perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', [
  '--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`,
  '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank',
], { stdio: 'ignore' });
registrarNavegador(ch);

let id = 0, bien = 0, mal = 0;
const pend = {}, logs = [];
const ok = (titulo, pass, detalle = '') => {
  pass ? bien++ : mal++;
  console.log(`[${pass ? ' ok ' : 'FALLO'}] ${titulo} -> ${typeof detalle === 'string' ? detalle : JSON.stringify(detalle)}`);
};

try {
  let t;
  for (let i = 0; i < 80 && !t; i++) {
    await w(200);
    try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type === 'page'); } catch {}
  }
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) pend[d.id]?.(d);
    else if (d.method === 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260));
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200));
  };
  const ev = async (e) => {
    const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(e.slice(0, 90) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 260));
    return r.result.result?.value;
  };
  const foto = async (nombre) => {
    await w(220);
    fs.writeFileSync(`${O}/${nombre}`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
  };

  await c('Runtime.enable');
  await c('Page.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', {
    source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}`
  });

  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
  for (let i = 0; i < 120; i++) {
    await w(200);
    if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break;
  }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 60 && await ev('game.state.screen') === 'title'; i++) await w(200);
  await w(700);

  await ev(`(()=>{
    const g = game.interno;
    if (g.screen === 'dialogue') g.closeDialogue(false);
    window.AB = {
      g,
      reset(zona = 'vado_ceniza', opts = {}) {
        g.closeDialogue(false);
        const p = g.progress;
        p.marcas = [...(opts.marcas ?? [])];
        p.misionesHechas = [];
        p.misionPasos = {};
        p.millToll = opts.millToll ?? 'unresolved';
        p.wellOpened = Boolean(opts.wellOpened);
        p.pozoForzado = Boolean(opts.pozoForzado);
        p.bossesDefeated = { centinela: false, maren: false, rey_ciego: false, ...(opts.bossesDefeated ?? {}) };
        p.pendingBossDrops = opts.pendingBossDrops ? [...opts.pendingBossDrops] : [];
        p.inventory = { ...p.inventory, quartz_key: opts.quartz_key ?? 0, blind_king_crown: opts.blind_king_crown ?? 0 };
        g.loadZone(zona, 0, 2);
        g.enemies = [];
        g.screen = 'playing';
        game.sim(0.2);
      },
      mideCuadro() {
        const box = document.getElementById('dlg-message-box');
        const root = document.getElementById('dlg-root');
        const txt = document.getElementById('dlg-text');
        const choices = document.getElementById('dlg-choices');
        if (!box || !root || !txt) return { ok: false, motivo: 'faltan nodos DOM' };
        const rb = box.getBoundingClientRect();
        const rr = root.getBoundingClientRect();
        const rt = txt.getBoundingClientRect();
        const rc = choices && !choices.classList.contains('hidden') ? choices.getBoundingClientRect() : null;
        const overflowTxt = txt.scrollHeight > txt.clientHeight + 2 || txt.scrollWidth > txt.clientWidth + 2;
        const overflowBox = box.scrollHeight > box.clientHeight + 2 || box.scrollWidth > box.clientWidth + 2;
        const fuera = rr.left < 0 || rr.right > window.innerWidth + 1 || rr.top < 0 || rr.bottom > window.innerHeight + 1;
        const txtFuera = rt.right > rb.right + 1 || rt.bottom > rb.bottom + 1;
        const opFuera = rc ? (rc.right > rb.right + 1 || rc.bottom > rb.bottom + 1) : false;
        const btnMal = [...document.querySelectorAll('.dlg-choice-btn')].filter((b) => b.offsetParent).some((b) => {
          const r = b.getBoundingClientRect();
          return b.scrollHeight > b.clientHeight + 2 || b.scrollWidth > b.clientWidth + 2 || r.right > rb.right + 1;
        });
        const retrato = document.getElementById('dlg-portrait-right-img');
        return {
          ok: !overflowTxt && !overflowBox && !fuera && !txtFuera && !opFuera && !btnMal,
          overflowTxt, overflowBox, fuera, txtFuera, opFuera, btnMal,
          retratoSrc: retrato ? retrato.getAttribute('src') : '',
          top: Math.round(rr.top), bottom: Math.round(rr.bottom), h: Math.round(rb.height),
        };
      },
      abreNpc(npcId) {
        if (g.screen === 'dialogue') g.closeDialogue(false);
        const inter = g.currentZone.interactables.find((i) => i.id === npcId);
        if (!inter) return { ok: false, err: 'sin npc ' + npcId };
        g.playerGroup.position.set(inter.x, 0, inter.z + 1.0);
        g.updateProximityPrompts();
        g.triggerInteract();
        game.sim(0.15);
        return { ok: g.screen === 'dialogue', id: g.activeDialogueId, label: inter.label, spritePath: inter.spritePath, x: inter.x, z: inter.z };
      },
      leeTodo() {
        const h = g.hud;
        const lineas = [];
        const medidas = [];
        for (let i = 0; i < h.dlgLines.length; i++) {
          h.showDialogueLine(i);
          if (h.dlgTyping) h.finishCurrentDialogueLine();
          lineas.push((h.dlgText.textContent || '').replace(/◆$/, '').trim());
          medidas.push(this.mideCuadro());
        }
        const opciones = [...document.querySelectorAll('.dlg-choice-btn')].filter((b) => b.offsetParent).map((b) => b.innerText.trim());
        return { id: g.activeDialogueId, lineas, opciones, medidas, todoCabe: medidas.every((m) => m.ok) };
      },
      elige(texto) {
        const h = g.hud;
        h.showDialogueLine(h.dlgLines.length - 1);
        if (h.dlgTyping) h.finishCurrentDialogueLine();
        const bs = [...document.querySelectorAll('.dlg-choice-btn')].filter((b) => b.offsetParent);
        const idx = bs.findIndex((b) => b.innerText.includes(texto));
        if (idx < 0) return { ok: false, opciones: bs.map((b) => b.innerText.trim()) };
        h.dlgLockoutTimer = 0;
        bs[idx].click();
        game.sim(0.15);
        return { ok: true, id: g.activeDialogueId, screen: g.screen };
      }
    };
  })()`);

  // === 1. ANCIANO: CONFESIÓN Y MARCA AL FINAL ===
  const conf = await ev(`(()=>{
    AB.reset('vado_ceniza');
    const a = AB.abreNpc('vado_elder');
    const start = AB.leeTodo();
    const sel = AB.elige('Cristal Madre');
    const marcaAntes = AB.g.progress.marcas.includes('llave_confesada');
    const h = AB.g.hud;
    const lineas = [];
    const medidas = [];
    const marcasMientras = [];
    for (let i = 0; i < h.dlgLines.length; i++) {
      h.showDialogueLine(i);
      if (h.dlgTyping) h.finishCurrentDialogueLine();
      lineas.push((h.dlgText.textContent || '').replace(/◆$/, '').trim());
      medidas.push(AB.mideCuadro());
      marcasMientras.push(AB.g.progress.marcas.includes('llave_confesada'));
    }
    const opciones = [...document.querySelectorAll('.dlg-choice-btn')].filter((b) => b.offsetParent).map((b) => b.innerText.trim());
    return { a, start, sel, marcaAntes, marcasMientras, lineas, opciones, todoCabe: medidas.every((m) => m.ok) };
  })()`);
  await foto('anciano_confesion_es.png');
  const confFin = await ev(`(()=>{ const r = AB.elige('Iré al molino'); return { r, marcaDespues: AB.g.progress.marcas.includes('llave_confesada') }; })()`);

  ok('Anciano abre vado_elder_start al inicio y no pone llave_confesada antes',
    conf.a.id === 'vado_elder_start' && conf.sel.id === 'vado_elder_oath' && !conf.marcaAntes && conf.marcasMientras.every((x) => !x),
    { start: conf.a.id, sel: conf.sel.id, marcaAntes: conf.marcaAntes, marcasMientras: conf.marcasMientras });
  ok('Confesión del Anciano tiene 6 líneas exactas, sin Maren, y cabe en el cuadro',
    conf.lineas.length === 6 &&
    conf.lineas[0] === 'Yo estaba aquí cuando los prelados de Alto Sello trajeron el Libro. Hace veinte años, y todavía los oigo llamar a la puerta.' &&
    conf.lineas[1] === 'Ellos no vienen sin cobrar. Dime qué firmaste, viejo.' &&
    conf.lineas[2] === 'El pueblo debía trescientas monedas y dos cosechas. La niña quedó como garantía. Su madre bajó al pozo a pagar lo que faltaba, para recuperarla. Nunca volvió.' &&
    conf.lineas[3] === 'Y la Iglesia se quedó con la niña.' &&
    conf.lineas[4] === 'Se la llevaron antes del amanecer. Yo firmé. Después escondí la llave de cuarzo en el cofre del molino. No quería tener en casa la prueba de mi cobardía.' &&
    conf.lineas[5] === 'No es una llave. Es una deuda que cambia de mano.' &&
    !/maren/i.test(conf.lineas.join(' ')) &&
    conf.opciones.length === 1 && conf.opciones[0].includes('Iré al molino.') &&
    conf.todoCabe && conf.start.todoCabe,
    { n: conf.lineas.length, ops: conf.opciones, todoCabe: conf.todoCabe });
  ok('llave_confesada se activa al pulsar «Iré al molino.»', confFin.r.ok && confFin.marcaDespues, confFin);

  // === 2. ANCIANO: VARIANTES DESPUÉS Y PROGRESO (B_atascos #9) ===
  const ancVars = [
    ['tras_llave', { quartz_key: 1, marcas: ['llave_confesada'] }, 'vado_elder_tras_llave', 'Ya tienes la llave. No te diré si haces bien en bajar. Solo recuerda que la deuda sube contigo.'],
    ['pozo_forzado', { pozoForzado: true, wellOpened: true }, 'vado_elder_pozo_forzado', 'Sentí el temblor desde aquí. Rompiste el sello sin la llave, y el altar no lo va a olvidar.'],
    ['pagina_leida', { marcas: ['pagina_leida'] }, 'vado_elder_pagina', 'Entonces ya leíste la hoja. Trescientas monedas, dos cosechas y un nombre tachado. La firma de abajo es la mía.'],
    ['centinela', { bossesDefeated: { centinela: true } }, 'vado_elder_centinela', 'El Centinela ya cayó.'],
    ['dos_custodios', { bossesDefeated: { centinela: true, maren: true } }, 'vado_elder_dos', 'El Centinela y Maren han caído.'],
    ['todos_custodios', { bossesDefeated: { centinela: true, maren: true, rey_ciego: true } }, 'vado_elder_todos', 'Los tres custodios han caído.'],
  ];
  for (const [nombre, opts, espId, espTxt] of ancVars) {
    const r = await ev(`(()=>{ AB.reset('vado_ceniza', ${JSON.stringify(opts)}); const a = AB.abreNpc('vado_elder'); const l = AB.leeTodo(); const tieneRumor = l.opciones.some(o => /rumor sobre reliquias/i.test(o)); return { a, l, tieneRumor }; })()`);
    ok(`Anciano variante ${nombre} -> ${espId}`,
      r.a.id === espId && r.l.lineas.join(' ').includes(espTxt) && r.l.todoCabe && r.tieneRumor &&
      !/reúne los tres fragmentos|Me ocuparé del Centinela/i.test(r.l.lineas.concat(r.l.opciones).join(' ')),
      { id: r.a.id, txt: r.l.lineas[0], cabe: r.l.todoCabe, tieneRumor: r.tieneRumor });
  }
  // Prioridad de progreso y variantes de una sola vez (revisión 29-12 #6)
  const ancPrio = await ev(`(()=>{
    // Con pagina_leida + llave + pozo_forzado + custodios vencidos, debe ganar el progreso
    AB.reset('vado_ceniza', { quartz_key: 1, pozoForzado: true, wellOpened: true, marcas: ['pagina_leida'], bossesDefeated: { centinela: true } });
    const p1 = AB.abreNpc('vado_elder').id;
    AB.reset('vado_ceniza', { quartz_key: 1, pozoForzado: true, wellOpened: true, marcas: ['pagina_leida'], bossesDefeated: { centinela: true, maren: true } });
    const p2 = AB.abreNpc('vado_elder').id;
    AB.reset('vado_ceniza', { quartz_key: 1, pozoForzado: true, wellOpened: true, marcas: ['pagina_leida'], bossesDefeated: { centinela: true, maren: true, rey_ciego: true } });
    const p3 = AB.abreNpc('vado_elder').id;
    // Cada variante única (llave, pozo, página) sale una sola vez
    const unaVez = (opts, esp, opcCierre) => {
      AB.reset('vado_ceniza', opts);
      const a = AB.abreNpc('vado_elder').id;
      AB.leeTodo();
      AB.elige(opcCierre);
      const b = AB.abreNpc('vado_elder').id;
      return a === esp && b !== esp;
    };
    const uLlave = unaVez({ quartz_key: 1, marcas: ['llave_confesada'] }, 'vado_elder_tras_llave', 'Ya lo sé');
    const uPozo = unaVez({ pozoForzado: true, wellOpened: true }, 'vado_elder_pozo_forzado', 'No te pedí permiso');
    const uPag = unaVez({ marcas: ['pagina_leida'] }, 'vado_elder_pagina', 'La tinta no se borra');
    // El rumor se puede abrir desde una variante de progreso
    AB.reset('vado_ceniza', { bossesDefeated: { centinela: true } });
    AB.abreNpc('vado_elder'); AB.leeTodo();
    const rum = AB.elige('rumor sobre reliquias');
    return { p1, p2, p3, uLlave, uPozo, uPag, rumId: rum.id };
  })()`);
  ok('Anciano prioriza progreso sobre llave/pozo/página, repite cada una solo una vez y siempre ofrece el rumor',
    ancPrio.p1 === 'vado_elder_centinela' && ancPrio.p2 === 'vado_elder_dos' && ancPrio.p3 === 'vado_elder_todos' &&
    ancPrio.uLlave && ancPrio.uPozo && ancPrio.uPag && ancPrio.rumId === 'vado_elder_rumor',
    ancPrio);

  // === 3. B_ATASCOS #8 Y #9: POZO, ALTAR DE VADO, ILE, CLÉRIGO, MISIONES ===
  const pozoForz = await ev(`(()=>{
    AB.reset('vado_ceniza', { pozoForzado: true, wellOpened: true });
    const w1 = AB.abreNpc('vado_well'); const lw1 = AB.leeTodo();
    const i1 = AB.abreNpc('ile'); const li1 = AB.leeTodo();
    AB.reset('vado_ceniza', { pozoForzado: true, wellOpened: true, quartz_key: 1 });
    const i2 = AB.abreNpc('ile'); const li2 = AB.leeTodo();
    const showKey = li2.opciones.some(o => /llave de cuarzo/i.test(o));
    let idLlave = '';
    if (showKey) { idLlave = AB.elige('llave de cuarzo').id; }
    AB.reset('vado_ceniza', { pozoForzado: true, wellOpened: true, bossesDefeated: { centinela: true } });
    const w2 = AB.abreNpc('vado_well'); const lw2 = AB.leeTodo();
    return { w1, lw1, i1, li1, i2, li2, showKey, idLlave, w2, lw2 };
  })()`);
  ok('Pozo forzado (vivo Centinela) no se rotula Sellado y dice sello roto',
    pozoForz.w1.label === 'Examinar el Pozo forzado' && pozoForz.w1.id === 'vado_well_forzado' &&
    pozoForz.lw1.lineas.join(' ').includes('sello ya está roto') && pozoForz.lw1.todoCabe,
    { label: pozoForz.w1.label, id: pozoForz.w1.id });
  ok('Pozo forzado (Centinela caído, sin llave) no dice «sigue en su sitio»',
    pozoForz.w2.id === 'vado_well_forzado' && !/sigue en su sitio/i.test(pozoForz.lw2.lineas.join(' ')),
    { id: pozoForz.w2.id, txt: pozoForz.lw2.lineas[0] });
  ok('Ile tras forzar el Pozo habla de Vega y permite mostrar la llave después',
    pozoForz.i1.id === 'ile_tras_forzar' && !/lo que baje por la Sima/i.test(pozoForz.li1.lineas.join(' ')) &&
    pozoForz.i2.id === 'ile_tras_forzar' && pozoForz.showKey && pozoForz.idLlave === 'ile_llave' &&
    pozoForz.li1.todoCabe && pozoForz.li2.todoCabe,
    { i1: pozoForz.i1.id, showKey: pozoForz.showKey, idLlave: pozoForz.idLlave });

  const altarCler = await ev(`(()=>{
    AB.reset('vado_ceniza', { bossesDefeated: { centinela: true, maren: true } });
    const a2 = AB.abreNpc('vado_altar_custodian'); const la2 = AB.leeTodo();
    AB.reset('vado_ceniza', { bossesDefeated: { centinela: true, maren: true, rey_ciego: true } });
    const a3 = AB.abreNpc('vado_altar_custodian'); const la3 = AB.leeTodo();
    AB.reset('alto_sello', { bossesDefeated: { centinela: true, maren: true, rey_ciego: true }, millToll: 'paid' });
    const cl = AB.abreNpc('alto_cleric'); const lcl = AB.leeTodo();
    const selStore = AB.elige('almacén');
    AB.reset('alto_sello', { bossesDefeated: { centinela: true, maren: true, rey_ciego: true }, pendingBossDrops: [{ custodian: 'rey_ciego', x: 0, z: 0 }] });
    AB.g.openMenu('journal');
    const h = AB.g.hud;
    h.journalSubCat = 'all';
    h.refreshMenuView();
    const entries = h.menuEntries ?? [];
    const mMaren = entries.find(e => e.id.endsWith('mq_maren'));
    const mAltar = entries.find(e => e.id.endsWith('mq_altar'));
    const marenTxt = mMaren?.renderInspector ? mMaren.renderInspector() : '';
    const altarTxt = mAltar?.renderInspector ? mAltar.renderInspector() : '';
    AB.g.closeMenu(false);
    return { a2, la2, a3, la3, cl, lcl, selStore, marenTxt, altarTxt };
  })()`);
  ok('Altar de Vado actualiza texto con 2 y 3 custodios caídos',
    altarCler.a2.id === 'vado_altar_dos' && !/La Sima de Cuarzo/i.test(altarCler.la2.lineas.join(' ')) &&
    altarCler.a3.id === 'vado_altar_todos' && /tres custodios han caído/i.test(altarCler.la3.lineas.join(' ')),
    { a2: altarCler.a2.id, a3: altarCler.a3.id });
  ok('Clérigo tras Rey Ciego reconoce su caída y conserva tienda con descuento',
    altarCler.cl.id === 'alto_cleric_tras_rey' && /Rey Ciego cayó/i.test(altarCler.lcl.lineas.join(' ')) &&
    !/tras las columnas heladas aguarda/i.test(altarCler.lcl.lineas.join(' ')) &&
    altarCler.selStore.id === 'alto_cleric_pagado' && altarCler.lcl.todoCabe,
    { cl: altarCler.cl.id, selStore: altarCler.selStore.id });
  ok('Misiones mq_maren (mitad) y mq_altar (Corona pendiente) corregidas',
    /mitad/i.test(altarCler.marenTxt) && /Corona del Rey Ciego/i.test(altarCler.altarTxt),
    { marenHasMitad: /mitad/i.test(altarCler.marenTxt), altarHasCorona: /Corona del Rey Ciego/i.test(altarCler.altarTxt) });

  // === 4. BASTO EN sendero_molino (x -7, z 0), SIN COFRE ANTES DE CONFESIÓN ===
  const bastoSin = await ev(`(()=>{
    AB.reset('sendero_molino', {});
    const b = AB.abreNpc('basto');
    const lSaludo = AB.leeTodo();
    const selOrdo = AB.elige('Ordo');
    const lOrdo = AB.leeTodo();
    const selQue = AB.elige('Qué más');
    const lQue = AB.leeTodo();
    const selAcepto = AB.elige('Lo arreglo');
    const lAcepto = AB.leeTodo();
    const tieneMarca = AB.g.progress.marcas.includes('basto_acepto');
    const bEsp = AB.abreNpc('basto');
    const lEsp = AB.leeTodo();
    return { b, lSaludo, selOrdo, lOrdo, selQue, lQue, selAcepto, lAcepto, tieneMarca, bEsp, lEsp };
  })()`);
  await foto('basto_es.png');
  ok('Basto está en sendero_molino (-7, 0) con sprite y retrato propios',
    bastoSin.b.ok && bastoSin.b.x === -7 && bastoSin.b.z === 0 &&
    /npc_basto\.png$/.test(bastoSin.b.spritePath || '') &&
    /portrait_basto\.png$/.test(bastoSin.lSaludo.medidas[0]?.retratoSrc || ''),
    { x: bastoSin.b.x, z: bastoSin.b.z, sprite: bastoSin.b.spritePath, retrato: bastoSin.lSaludo.medidas[0]?.retratoSrc });
  ok('Basto saludo / Ordo / qué más / acepto / espera exactos y sin mencionar cofre',
    bastoSin.lSaludo.lineas[0] === 'El molino gira mientras haya grano. Hoy el saco está a medias y el recaudador ya me miró la puerta dos veces.' &&
    bastoSin.lOrdo.lineas[0] === 'Quiere ciento cincuenta monedas que no tengo. Si nadie paga, se lleva el molino. Y este molino debe algo más que el molino.' &&
    bastoSin.lQue.lineas[0] === 'Una deuda vieja. Hace veinte años cerraron la cuenta del pueblo, y desde entonces falta una niña. Pregúntale al Anciano. Yo solo muelo.' &&
    bastoSin.lAcepto.lineas[0] === 'Ordo está en el puente. Habla con él. Yo solo puedo darte harina y las gracias.' &&
    bastoSin.lEsp.lineas[0] === 'Habla con Ordo. Si no pagas tú, nadie lo hará por mí.' &&
    bastoSin.tieneMarca &&
    !/cofre/i.test([bastoSin.lSaludo, bastoSin.lOrdo, bastoSin.lQue, bastoSin.lAcepto, bastoSin.lEsp].flatMap(x => x.lineas.concat(x.opciones)).join(' ')) &&
    [bastoSin.lSaludo, bastoSin.lOrdo, bastoSin.lQue, bastoSin.lAcepto, bastoSin.lEsp].every(x => x.todoCabe),
    { espera: bastoSin.lEsp.lineas[0], marca: bastoSin.tieneMarca });

  const bastoReac = [
    ['pago', { millToll: 'paid' }, 'basto_tras_pago', 'No has pagado mi deuda: has comprado tu entrada. Yo conservo el molino, pero ahora tu nombre está en el Libro.'],
    ['rechazo', { millToll: 'refused' }, 'basto_tras_rechazo', 'Ordo se fue con las manos vacías y el molino sigue aquí. Gracias. Pero la Iglesia también apunta a quien no paga.'],
    ['plazos', { marcas: ['peaje_plazos'] }, 'basto_tras_plazos', 'Pagaste solo una parte. Mientras falte el resto, tu nombre está debajo del mío.'],
    ['grieta', { marcas: ['capilla_grieta'] }, 'basto_tras_grieta', 'Oí romperse la piedra de la Capilla. No me cuentes cómo entraste. Si Ordo lo descubre, también me cobrará el muro.'],
  ];
  for (const [nombre, opts, espId, espTxt] of bastoReac) {
    const rSin = await ev(`(()=>{ AB.reset('sendero_molino', ${JSON.stringify(opts)}); const b = AB.abreNpc('basto'); const l = AB.leeTodo(); return { b, l }; })()`);
    ok(`Basto (${nombre}) sin confesión -> ${espId}, sin cofre y cabe`,
      rSin.b.id === espId && rSin.l.lineas[0] === espTxt &&
      !/cofre/i.test(rSin.l.lineas.concat(rSin.l.opciones).join(' ')) && rSin.l.todoCabe,
      { id: rSin.b.id, ops: rSin.l.opciones, cabe: rSin.l.todoCabe });

    const marcasCon = [...(opts.marcas ?? []), 'llave_confesada'];
    const rCon = await ev(`(()=>{ AB.reset('sendero_molino', ${JSON.stringify({ ...opts, marcas: marcasCon })}); const b = AB.abreNpc('basto'); const l = AB.leeTodo(); const sel = AB.elige('cofre viejo'); const lc = AB.leeTodo(); return { b, l, sel, lc }; })()`);
    ok(`Basto (${nombre}) tras confesión ofrece cofre y lleva a basto_cofre_despues`,
      rCon.b.id === espId && rCon.sel.id === 'basto_cofre_despues' &&
      rCon.lc.lineas[0] === 'Si te lo contó el Anciano, ya lo sabes. El cofre está detrás del molino. Yo nunca lo abrí.' &&
      rCon.lc.todoCabe,
      { id: rCon.b.id, sel: rCon.sel.id, cabe: rCon.lc.todoCabe });
  }

  // === 5. INGLÉS: VARIANTES, SIN «CHEST» ANTES DE CONFESIÓN, CABE EN EL CUADRO ===
  const enCheck = await ev(`(()=>{
    AB.g.setIdioma('en');
    AB.reset('vado_ceniza', {});
    AB.abreNpc('vado_elder'); AB.leeTodo();
    AB.elige('Mother Crystal');
    const ancEn = AB.leeTodo();
    AB.elige('mill');

    AB.reset('vado_ceniza', { quartz_key: 1, marcas: ['llave_confesada'] });
    AB.abreNpc('vado_elder'); const ancLlaveEn = AB.leeTodo();
    AB.reset('vado_ceniza', { pozoForzado: true, wellOpened: true });
    AB.abreNpc('vado_elder'); const ancForzEn = AB.leeTodo();
    const wForzEn = AB.abreNpc('vado_well'); const lwForzEn = AB.leeTodo();
    const iForzEn = AB.abreNpc('ile'); const liForzEn = AB.leeTodo();
    AB.reset('vado_ceniza', { marcas: ['pagina_leida'] });
    AB.abreNpc('vado_elder'); const ancPagEn = AB.leeTodo();

    AB.reset('sendero_molino', {});
    AB.abreNpc('basto'); const bSalEn = AB.leeTodo();
    AB.elige('Ordo'); const bOrdoEn = AB.leeTodo();
    AB.elige('else'); const bQueEn = AB.leeTodo();
    AB.reset('sendero_molino', { marcas: ['llave_confesada'] });
    AB.abreNpc('basto'); AB.leeTodo();
    AB.elige('old chest'); const bCofreEn = AB.leeTodo();

    AB.reset('sendero_molino', { millToll: 'paid' });
    AB.abreNpc('basto'); const bPagoEn = AB.leeTodo();
    AB.reset('sendero_molino', { millToll: 'refused' });
    AB.abreNpc('basto'); const bRechEn = AB.leeTodo();
    AB.reset('sendero_molino', { marcas: ['peaje_plazos'] });
    AB.abreNpc('basto'); const bPlazEn = AB.leeTodo();
    AB.reset('sendero_molino', { marcas: ['capilla_grieta'] });
    AB.abreNpc('basto'); const bGriEn = AB.leeTodo();

    AB.reset('alto_sello', { bossesDefeated: { centinela: true, maren: true, rey_ciego: true } });
    AB.abreNpc('alto_cleric'); const clEn = AB.leeTodo();

    return { ancEn, ancLlaveEn, ancForzEn, wForzEn, lwForzEn, iForzEn, liForzEn, ancPagEn, bSalEn, bOrdoEn, bQueEn, bCofreEn, bPagoEn, bRechEn, bPlazEn, bGriEn, clEn };
  })()`);
  await foto('basto_en.png');
  await ev(`AB.g.setIdioma('es');`);

  const allEn = [enCheck.ancEn, enCheck.ancLlaveEn, enCheck.ancForzEn, enCheck.lwForzEn, enCheck.liForzEn, enCheck.ancPagEn, enCheck.bSalEn, enCheck.bOrdoEn, enCheck.bQueEn, enCheck.bCofreEn, enCheck.bPagoEn, enCheck.bRechEn, enCheck.bPlazEn, enCheck.bGriEn, enCheck.clEn];
  const hayChestAntes = /chest/i.test([enCheck.bSalEn, enCheck.bOrdoEn, enCheck.bQueEn, enCheck.bPagoEn, enCheck.bRechEn, enCheck.bPlazEn, enCheck.bGriEn].flatMap(x => x.lineas.concat(x.opciones)).join(' '));
  const todosEnCabe = allEn.every((x) => x.todoCabe);
  const enSinTildes = !/[áéíóúñ¿¡]/i.test(allEn.flatMap((x) => x.lineas.concat(x.opciones)).join(' '));

  ok('Inglés: confesión y variantes de Anciano/Basto/Pozo/Ile/Clérigo traducidas',
    /prelates of Alto Sello/i.test(enCheck.ancEn.lineas[0]) &&
    /collateral/i.test(enCheck.ancEn.lineas[2]) &&
    /mill chest/i.test(enCheck.ancEn.lineas[4]) &&
    /debt climbs back up/i.test(enCheck.ancLlaveEn.lineas[0]) &&
    /altar won't forget/i.test(enCheck.ancForzEn.lineas[0]) &&
    /crossed-out name/i.test(enCheck.ancPagEn.lineas[0]) &&
    /behind the mill/i.test(enCheck.bCofreEn.lineas[0]) &&
    /Blind King fell/i.test(enCheck.clEn.lineas[0]) &&
    enSinTildes,
    { enSinTildes, anc0: enCheck.ancEn.lineas[0], bCofre: enCheck.bCofreEn.lineas[0] });
  ok('Inglés: no menciona «chest» antes de la confesión y todo cabe en el cuadro',
    !hayChestAntes && todosEnCabe,
    { hayChestAntes, todosEnCabe });

  ok('sin errores en consola', logs.length === 0, logs);
  console.log(`\nRESUMEN anciano_basto.mjs: ${bien} ok, ${mal} fallos`);
  if (mal > 0) process.exitCode = 1;
} finally {
  try { ch.kill(); } catch {}
  try { srv.kill(); } catch {}
  limpiarPerfil(perfil);
}
