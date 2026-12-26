'use strict';
const $ = (q, r = document) => r.querySelector(q), num = (n) => Math.round(n).toLocaleString('es').replace(/^(\d)(\d{3})$/, '$1.$2'), seg = (s) => (s < 9.95 ? s.toFixed(1).replace('.', ',') : Math.round(s)) + ' s';
const E = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const guardado = (k, si) => { try { return JSON.parse(localStorage.getItem('sonidos_' + k)) ?? si; } catch { return si; } }, guarda = (k, v) => { try { localStorage.setItem('sonidos_' + k, JSON.stringify(v)); } catch {} };
const VER = { pendiente: 'Por decidir', nuevas: 'Con opciones por oír', faltan: 'Los que le faltan al juego', cambia: 'Cambian por uno nuevo', queda: 'Se quedan', va: 'Se van', todo: 'Todos' };
const OIR = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4 2l12 7-12 7z"/></svg>', PARA = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4 3h3.5v12H4zM10.500 3H14v12h-3.500z"/></svg>';
let datos, porId = new Map(), cuentas, cat = guardado('cat', 'todas'), ver = guardado('ver', 'pendiente'), sel = guardado('sel', null), version = 'hoy', fuente = guardado('fuente', 'libres'), deshacer = null, precio = null;

// ---------- servidor ----------
async function manda(ruta, cuerpo) {
  let r, j;
  try { r = await fetch(ruta, { method: 'POST', headers: { 'content-type': 'application/json', 'x-tablero': '1' }, body: JSON.stringify(cuerpo) }); j = await r.json(); }
  catch { avisa('El tablero no responde. Vuelve a arrancarlo: lo ya decidido está guardado.', true); return null; }
  if (!r.ok) { avisa(j.error, true); return null; }
  porId.get(cuerpo.id).vivo = j.vivo;
  return j;
}
function escucha() {
  const f = new EventSource('/api/eventos'); let cayo = false;
  f.onmessage = (m) => {
    const j = JSON.parse(m.data);
    if (j.cuentas) { cuentas = j.cuentas; pintaCuentas(); }
    if (!j.id) return;
    const s = porId.get(j.id), antes = s.vivo; s.vivo = j.vivo;
    const eran = ocupado(antes), son = ocupado(j.vivo);
    if (eran && !son && j.id !== sel) avisa(j.vivo.trabajo?.error ? `${s.nombre}: ${j.vivo.trabajo.error}` : `Ya puedes oír lo nuevo de «${s.nombre}»`, Boolean(j.vivo.trabajo?.error), ['Ir', () => elige(j.id, true)]);
    pintaLista();
    if (j.id !== sel) return;
    const nueva = eran && !son && j.vivo.opciones.find((o) => !antes.opciones.some((a) => a.n === o.n));
    const llego = j.vivo.opciones.find((o) => o.tanda === Math.max(...j.vivo.opciones.map((q) => q.tanda)));
    if (eran && !son && !j.vivo.trabajo?.error && llego) version = String((nueva || llego).n);
    pintaFicha();
    if (eran && !son && !j.vivo.trabajo?.error) { $('.version.sel')?.scrollIntoView({ block: 'nearest' }); pidePrecio(); }
  };
  f.onerror = () => { cayo = true; };
  f.onopen = () => { if (cayo) { cayo = false; carga(); } };
}
async function carga() {
  datos = await (await fetch('/api/estado')).json();
  porId = new Map(datos.sonidos.map((s) => [s.id, s])); cuentas = datos.cuentas;
  if (!porId.has(sel)) sel = null;
  pintaFiltros(); pintaCuentas();
  if (!sel || !lista().some((s) => s.id === sel)) sel = lista().find((s) => s.vivo.opciones.length)?.id ?? lista()[0]?.id ?? null;
  if (sel) version = versionInicial(porId.get(sel));
  pintaLista(true); pintaFicha(); pidePrecio();
}

// ---------- estado de cada sonido ----------
const ocupado = (v) => ['espera', 'generando'].includes(v.trabajo?.estado);
function estado(s) {
  const d = s.vivo.decision?.decision;
  if (ocupado(s.vivo)) return 'generando';
  if (s.vivo.trabajo?.error) return 'error';
  if (mezcla(s)) return 'cambia';
  return { 'se-queda': 'queda', 'se-va': 'va', usar: 'cambia' }[d] ?? (s.vivo.opciones.length ? 'nuevas' : 'pendiente');
}
const mezcla = (s) => (s.vivo.decision?.mezcla?.v.length > 1 ? s.vivo.decision.mezcla : null), corta = (v) => (v === 'hoy' ? 'hoy' : letra(Number(v)));
const decidido = (s) => ['queda', 'va', 'cambia'].includes(estado(s)), falta = (s) => ['prestado', 'mudo', 'porvenir'].includes(s.estado);
const pasa = { todo: () => true, pendiente: (s) => !decidido(s), nuevas: (s) => estado(s) === 'nuevas', faltan: falta, queda: (s) => estado(s) === 'queda', va: (s) => estado(s) === 'va', cambia: (s) => estado(s) === 'cambia' };
/** Primero lo que ya tiene algo nuevo que oir, luego lo mas urgente */
function lista() {
  const peso = (s) => (s.vivo.opciones.length ? 0 : 10) + s.urgencia;
  return datos.categorias.flatMap((c) => (cat === 'todas' || cat === c.id ? datos.sonidos.filter((s) => s.categoria === c.id && (pasa[ver](s) || s.id === sel)).sort((a, b) => peso(a) - peso(b)) : []));
}
function resumen(s) {
  if (s.estado === 'mudo') return 'Hoy no suena nada';
  if (s.estado === 'porvenir') return 'Mejora que viene';
  if (s.estado === 'prestado') return `Hoy usa: ${prestador(s)}`;
  if (s.estado === 'sinuso') return 'No se usa en el juego';
  if (s.estado === 'cine') return 'Solo en el video de los finales';
  if (s.estado === 'reparto') return 'Prueba de voces';
  return s.hoy ? seg(s.hoy.duracion / s.hoy.velocidad) + (s.estado === 'sintetico' ? ', fabricado por código' : '') : '';
}
const prestador = (s) => datos.sonidos.find((q) => q.hoy && !q.hoy.prestado && q.hoy.ruta === s.hoy?.ruta)?.nombre ?? 'otro sonido';
const letra = (n) => (n <= 26 ? String.fromCharCode(64 + n) : 'A' + (n - 26));
function versiones(s) {
  const l = [];
  if (s.hoy) l.push({ v: 'hoy', nombre: s.hoy.prestado ? 'Prestado' : 'El de hoy', nota: s.hoy.prestado ? prestador(s) : s.estado === 'cine' || s.id === 'reparto_sela' ? 'Voz provisional' : '', ...s.hoy });
  if (s.otra) l.push({ v: 'otra', nombre: s.otra.nombre, nota: '', velocidad: 1, ...s.otra });
  for (const o of s.vivo.opciones) l.push({ v: String(o.n), n: o.n, nombre: 'Opción ' + letra(o.n), ...o, nota: [o.voz ? `${o.voz.nombre}, ${o.voz.rasgo}` : o.oida?.texto, o.nota && `con tu nota: ${o.nota}`].filter(Boolean).join('. '), velocidad: 1 });
  return l;
}
const versionInicial = (s) => { const d = s.vivo.decision; return d?.decision === 'usar' ? String(d.opcion) : s.hoy ? 'hoy' : String(s.vivo.opciones[0]?.n ?? 'hoy'); };

// ---------- sonido ----------
let ctx, salida, sonando = null; const cache = new Map();
function audio() {
  if (!ctx) { ctx = new AudioContext(); salida = ctx.createGain(); salida.connect(ctx.destination); ponVolumen(); }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
const ponVolumen = () => { if (salida) salida.gain.value = (Number($('#volumen').value) / 100) ** 2; };
const urlDe = (s, v) => `/audio?id=${encodeURIComponent(s.id)}&v=${v.v}&d=${v.duracion}`;
function trae(s, v) {
  const u = urlDe(s, v);
  if (!cache.has(u)) {
    if (cache.size > 80) cache.delete(cache.keys().next().value);
    const p = fetch(u).then((r) => { if (!r.ok) throw new Error('no esta'); return r.arrayBuffer(); }).then((b) => (ctx ?? new OfflineAudioContext(1, 1, 44100)).decodeAudioData(b)).then((b) => ({ b, onda: onda(b) }));
    p.catch(() => cache.delete(u)); cache.set(u, p);
  }
  return cache.get(u);
}
function onda(b) {
  const N = 900, o = new Float32Array(N), paso = b.length / N;
  for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); for (let i = 0; i < N; i++) { let m = 0; for (let j = Math.floor(i * paso); j < (i + 1) * paso; j++) { const a = Math.abs(x[j] ?? 0); if (a > m) m = a; } if (m > o[i]) o[i] = m; } }
  const top = Math.max(...o, 0.001);
  return o.map((x) => x / top);
}
/** Todas las versiones de un sonido se oyen igual de fuertes: el mayor volumen comun que no satura ninguna */
function ganancia(s, v) {
  const comun = Math.min(-15, ...versiones(s).map((q) => q.volumen - q.pico - 1));
  return 10 ** ((comun - v.volumen) / 20);
}
function calla() { paraMezcla(); if (!sonando) return; const q = sonando; sonando = null; q.sigue?.(false); try { q.nodo.onended = null; q.nodo.stop(); } catch {} pintaSuena(); }
async function toca(v, desde = 0, tope = 0) {
  const s = porId.get(sel); calla(); audio();
  const pase = (toca.pase = (toca.pase ?? 0) + 1); let q;
  try { q = await trae(s, v); } catch { avisa('No encuentro el archivo de ese sonido', true); return false; }
  if (pase !== toca.pase || s.id !== sel) return false;
  const n = ctx.createBufferSource(), g = ctx.createGain();
  n.buffer = q.b; n.playbackRate.value = v.velocidad; n.loop = Boolean(s.pedido.bucle) && !v.prestado; g.gain.value = ganancia(s, v); n.connect(g).connect(salida);
  return new Promise((sigue) => {
    sonando = { nodo: n, v: v.v, inicio: ctx.currentTime - desde / v.velocidad, dur: q.b.duration, vel: v.velocidad, bucle: n.loop, sigue };
    n.onended = () => { if (sonando?.nodo === n) { sonando = null; pintaSuena(); } sigue(true); };
    n.start(0, desde); if (tope) n.stop(ctx.currentTime + tope);
    pintaSuena();
  });
}
const actual = () => versiones(porId.get(sel) ?? { vivo: { opciones: [] } }).find((v) => v.v === version);
const oye = (desde) => { const v = actual(); if (v) toca(v, desde); };
async function compara() {
  const s = porId.get(sel);
  for (const v of versiones(s)) {
    if (sel !== s.id) return;
    version = v.v; marcaVersion();
    if (!(await toca(v, 0, s.tipo === 'musica' ? 8 : s.pedido.bucle ? 4 : 0))) return;
    await new Promise((r) => setTimeout(r, 350));
    if (sonando || sel !== s.id || version !== v.v) return;
  }
}

// ---------- pintar ----------
function pintaCuentas() {
  const c = cuentas.saldo, f = (q) => (!q ? '<b>mirando…</b>' : q.error ? `<b title="${E(q.error)}">sin conexión</b>` : `<b>${num(q.quedan)}</b> créditos`);
  $('#saldos').innerHTML = `<span title="Con esta cuenta se hacen los sonidos que van al juego${c?.pago?.renueva ? `. Se renueva el ${new Date(c.pago.renueva).toLocaleDateString('es', { day: 'numeric', month: 'long' })}` : ''}">Cuenta de pago<br>${f(c?.pago)}</span><span title="Con esta cuenta se prueban voces. Lo que sale de ella no puede ir al juego">Cuenta gratuita<br>${f(c?.gratis)}</span><span title="Lo que has gastado hoy con este tablero, y el tope diario">Gastado hoy<br><b>${num(cuentas.gastadoHoy)}</b> de ${num(cuentas.topes.dia)}</span>`;
}
function pintaFiltros() {
  $('#categoria').innerHTML = `<option value="todas">Todos</option>` + datos.categorias.map((c) => `<option value="${c.id}">${E(c.nombre)}</option>`).join('');
  if (cat !== 'todas' && !datos.categorias.some((c) => c.id === cat)) cat = 'todas';
  $('#categoria').value = cat;
  if (!VER[ver]) ver = 'pendiente';
}
function pintaLista(centra) {
  const n = datos.sonidos.filter(decidido).length, caja = $('#lista'), y = caja.scrollTop, enCat = datos.sonidos.filter((s) => cat === 'todas' || s.categoria === cat);
  $('#barra').style.width = (100 * n) / datos.sonidos.length + '%'; $('#cuenta').textContent = `${n} de ${datos.sonidos.length} decididos`;
  $('#ver').innerHTML = Object.entries(VER).map(([k, t]) => `<option value="${k}">${t} (${enCat.filter(pasa[k]).length})</option>`).join(''); $('#ver').value = ver;
  const l = lista(); let c0 = '', h = '';
  for (const s of l) {
    if (s.categoria !== c0) { c0 = s.categoria; h += `<h2>${E(datos.categorias.find((c) => c.id === c0).nombre)}</h2>`; }
    const e = estado(s), o = s.vivo.opciones.length;
    const txt = { generando: 'generando…', error: 'falló', nuevas: o === 1 ? '1 opción' : `${o} opciones`, queda: 'se queda', va: 'se va', cambia: mezcla(s) ? mezcla(s).v.map(corta).join(' + ') : 'opción ' + letra(s.vivo.decision?.opcion ?? 1) }[e] ?? '';
    h += `<button class="fila" type="button" data-id="${s.id}" aria-current="${s.id === sel}"><i class="marca ${e}"></i><span><b>${E(s.nombre)}</b><small>${E(resumen(s))}</small></span><em>${txt}</em></button>`;
  }
  caja.innerHTML = h || `<p class="vacio">Aquí no queda nada. Cambia «Ver» a «Todos» para repasar lo decidido.</p>`;
  caja.scrollTop = y;
  if (centra) caja.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' });
}
function textoCuando(s) {
  const l = s.cuando.map((c) => c.cuando); let h = `<p>${E(l[0])}${/[.!?»]$/.test(l[0]) ? '' : '.'}</p>`;
  if (l.length > 1) h += `<p class="suave">También: ${l.slice(1).map((t) => E(t[0].toLowerCase() + t.slice(1))).join('; ')}.</p>`;
  if (!s.hoy?.prestado && s.comparte.length) h += `<p class="suave">Este mismo archivo se usa prestado en ${s.comparte.length === 1 ? 'otro suceso' : `otros ${s.comparte.length} sucesos`}: ${E(s.comparte.slice(0, 4).join(', '))}${s.comparte.length > 4 ? '…' : ''}.</p>`;
  if (s.tipo === 'voz') h += `<p>«${E(s.pedido.texto)}»</p>`;
  if (s.tipo === 'musica') h += `<p class="suave">Cada opción es un boceto de ${s.pedido.segundos} segundos para elegir el aire. La pieza entera se encarga después.</p>`;
  if (s.estado === 'reparto') h += '<p class="suave">Aquí eliges quién pone la voz. Las frases definitivas se graban cuando cierres los guiones.</p>';
  const cod = s.cuando.filter((c) => c.donde);
  if (cod.length || s.critica || s.pedido.descripcion) h += `<details><summary>Más detalles</summary><ul>${s.critica ? `<li>Al oído de Gemini, el de hoy: ${s.critica.nota} de 10, ${E(s.critica.texto)}</li>` : ''}${cod.map((c) => `<li>${E(c.cuando)}: ${E(c.donde)}</li>`).join('')}${s.pedido.descripcion ? `<li>Lo que se pide a ElevenLabs: <span lang="en">${E(s.pedido.descripcion)}</span></li>` : ''}</ul></details>`;
  return h;
}
function pintaFicha() {
  const f = $('#ficha'), s = porId.get(sel);
  if (!s) { f.innerHTML = '<div class="cabeza"><h2>No hay sonidos que enseñar</h2><p>Cambia los filtros de la izquierda.</p></div>'; return; }
  const l = versiones(s), d = s.vivo.decision, t = s.vivo.trabajo, gen = ocupado(s.vivo), mudo = !s.hoy, foco = document.activeElement?.id === 'nota' ? [$('#nota').value, $('#nota').selectionStart] : null, abierto = $('.cabeza details')?.open && f.dataset.id === s.id, y = f.dataset.id === s.id ? $('.versiones')?.scrollTop : 0;
  if (!l.some((v) => v.v === version)) version = l[0]?.v ?? 'hoy';
  f.dataset.id = s.id;
  const filas = l.map((v) => {
    const puesta = v.v === 'hoy' ? d?.decision === 'se-queda' : d?.decision === 'usar' && String(d.opcion) === v.v;
    const boton = v.v === 'hoy' || v.v === 'otra' ? '' : `<button class="boton ${puesta ? 'puesto' : ''}" type="button" data-usar="${v.v}" aria-pressed="${puesta}">${puesta ? 'Elegida' : 'Usar esta'}</button>`;
    const m = mezcla(s)?.v.includes(v.v) ?? false, une = l.length < 2 || v.v === 'otra' || ['musica', 'voz'].includes(s.tipo) ? '' : `<button class="boton une ${m ? 'puesto' : ''}" type="button" data-une="${v.v}" aria-pressed="${m}">${m ? 'En la mezcla' : '+ Combinar'}</button>`;
    return `<div class="version ${v.v === version ? 'sel' : ''} ${puesta ? 'puesta' : ''}" data-v="${v.v}"><button class="oir" type="button" aria-label="Oír ${E(v.nombre)}">${OIR}</button><div class="quien"><b>${E(v.nombre)}</b><small>${seg(v.duracion / v.velocidad)}${v.sugerida ? ', <span title="La mejor al oído de Gemini">sugerida</span>' : ''}${v.cuenta === 'gratis' ? ', de prueba' : ''}</small>${v.nota ? `<small>${E(v.nota[0].toUpperCase() + v.nota.slice(1))}</small>` : ''}</div><canvas aria-hidden="true"></canvas><div class="botones">${boton}${une}</div></div>`;
  }).join('');
  const nueva = l.some((v) => v.n) , queda = s.estado === 'prestado' ? ['Se queda prestado', 'Sigue sonando el de otro suceso'] : mudo ? ['Se queda en silencio', 'No hace falta un sonido aquí'] : s.tipo === 'voz' ? ['Se queda', 'La voz de hoy está bien'] : ['Se queda', 'El de hoy está bien'];
  f.innerHTML = `<div class="cabeza"><h2>${E(s.nombre)}</h2>${textoCuando(s)}</div>
  <div class="versiones"><div class="sobre"><span class="suave">${mudo && !nueva && !gen ? (s.estado === 'porvenir' ? 'Aún no hay sonido.' : 'Hoy no suena nada en este momento del juego.') : l.length > 1 ? 'Todas suenan igual de fuertes, para que compares el sonido y no el volumen.' : ''}</span>${l.length > 1 ? '<button class="boton" type="button" id="comparar">Oír todas seguidas</button>' : ''}</div>
  ${filas}
  ${pintaMezcla(s)}
  ${gen ? `<p class="suave" role="status">${t.estado === 'espera' ? 'En cola. Empieza en cuanto acabe la anterior.' : `Generando ${t.de} versiones nuevas: ${t.hechas} listas. Puedes seguir con otros sonidos.`}</p><div class="esperando">${'<div></div>'.repeat(Math.max(1, t.de - t.hechas))}</div>` : ''}
  ${t?.error ? `<p class="fallo" role="alert">${t.llegaron ? 'Alguna versión no llegó' : 'No se pudieron generar opciones'}. ${E(t.error)}. Pulsa «Quiero más opciones» para intentarlo otra vez.</p>` : ''}</div>
  <div class="decide"><div class="notas"><label>Nota, si quieres afinar<input type="text" id="nota" maxlength="300" autocomplete="off" placeholder="${s.tipo === 'voz' ? 'más grave, susurrada, más lenta, enfadada…' : 'más grave, menos metálico, más corto…'}"></label>${s.tipo === 'voz' ? `<label class="voces">Voces nuevas de<select id="fuente" ${s.vivo.voz ? 'disabled' : ''}><option value="libres">ElevenLabs, cuenta gratuita</option><option value="hispanas">Actores hispanos, cuenta de pago</option></select></label>` : ''}</div>
  <div class="tres"><button type="button" class="queda ${d?.decision === 'se-queda' ? 'puesto' : ''}" data-d="se-queda" aria-pressed="${d?.decision === 'se-queda'}"><kbd>1</kbd><span><b>${queda[0]}</b><small>${queda[1]}</small></span></button>
  <button type="button" class="va ${d?.decision === 'se-va' ? 'puesto' : ''}" data-d="se-va" aria-pressed="${d?.decision === 'se-va'}" ${mudo ? 'disabled' : ''}><kbd>2</kbd><span><b>Se va</b><small>${mudo ? 'No hay nada que quitar' : s.tipo === 'voz' ? 'La voz de hoy no me vale' : 'Mejor silencio que esto'}</small></span></button>
  <button type="button" class="mas" data-d="mas" ${gen ? 'disabled' : ''}><kbd>3</kbd><span><b>Quiero más opciones</b><small id="precio"></small></span></button></div></div>`;
  const nota = $('#nota'); nota.value = foco ? foco[0] : d?.nota ?? '';
  if (foco) { nota.focus(); nota.setSelectionRange(foco[1], foco[1]); }
  if ($('#fuente')) $('#fuente').value = s.vivo.voz?.fuente ?? fuente;
  if (abierto) $('.cabeza details').open = true;
  $('.versiones').scrollTop = y ?? 0;
  pintaPrecio(); ondas(); pintaSuena();
}
function marcaVersion() { for (const v of document.querySelectorAll('.version')) v.classList.toggle('sel', v.dataset.v === version); $('.version.sel')?.scrollIntoView({ block: 'nearest' }); }
async function pidePrecio() {
  const s = porId.get(sel); if (!s) return; precio = null; pintaPrecio();
  const q = await fetch(`/api/precio?id=${s.id}&fuente=${s.vivo.voz?.fuente ?? fuente}&nota=${encodeURIComponent($('#nota')?.value ?? '')}`).then((r) => r.json()).catch(() => null);
  if (s.id === sel) { precio = q; pintaPrecio(); }
}
function pintaPrecio() {
  const p = $('#precio'), s = porId.get(sel); if (!p || !s) return;
  if (ocupado(s.vivo)) { p.textContent = 'Generando…'; return; }
  if (!precio?.creditos) { p.textContent = 'Tres versiones nuevas'; return; }
  const c = `${num(precio.creditos)} créditos de la cuenta ${precio.cuenta === 'pago' ? 'de pago' : 'gratuita'}`, v = precio.voces;
  p.textContent = v ? (new Set(v.map((x) => x.id)).size === 1 ? `Tres tomas con la voz de ${v[0].nombre}: ${c}` : `Prueba con ${v.map((x) => x.nombre).join(', ').replace(/, ([^,]*)$/, ' y $1')}: ${c}`) : `Tres versiones${s.tipo === 'musica' ? ` de ${precio.segundos} segundos` : ''} nuevas: ${c}`;
}
// La onda es una veta de bronce que se llena de cuarzo al sonar. Todas van a la misma escala de tiempo
async function ondas() {
  const s = porId.get(sel), l = versiones(s), largo = Math.max(...l.map((v) => v.duracion / v.velocidad), 0.3);
  await Promise.all(l.map(async (v) => { try { const { onda: o } = await trae(s, v); const c = $(`.version[data-v="${v.v}"] canvas`); if (!c || s.id !== sel) return; c.onda = o; c.parte = v.duracion / v.velocidad / largo; dibuja(c, 0); } catch {} }));
}
function dibuja(c, p) {
  const e = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight; if (!w || !c.onda) return;
  if (c.width !== Math.round(w * e)) c.width = Math.round(w * e); if (c.height !== Math.round(h * e)) c.height = Math.round(h * e);
  const g = c.getContext('2d'), n = Math.max(6, Math.round((w * c.parte) / 4)), N = c.onda.length; g.setTransform(e, 0, 0, e, 0, 0); g.clearRect(0, 0, w, h);
  g.fillStyle = '#343b49'; g.fillRect(0, h / 2 - 0.5, w, 1);
  for (let i = 0; i < n; i++) {
    let m = 0; for (let j = Math.floor((i * N) / n); j < ((i + 1) * N) / n; j++) m = Math.max(m, c.onda[j]);
    const a = Math.max(1.5, m ** 0.7 * (h - 4)); g.fillStyle = i / n < p ? '#8fdcea' : '#b59353'; g.fillRect(i * 4, (h - a) / 2, 2.5, a);
  }
}
let cuadro = 0;
function pintaSuena() {
  cancelAnimationFrame(cuadro);
  for (const v of document.querySelectorAll('.version')) {
    const si = sonando?.v === v.dataset.v, b = $('.oir', v);
    if (v.classList.contains('suena') !== si) { v.classList.toggle('suena', si); b.innerHTML = si ? PARA : OIR; if (!si) dibuja($('canvas', v), 0); }
    if (si) { let t = (ctx.currentTime - sonando.inicio) * sonando.vel; if (sonando.bucle) t %= sonando.dur; dibuja($('canvas', v), t / sonando.dur); }
  }
  if (sonando) cuadro = requestAnimationFrame(pintaSuena);
}
let reloj; function avisa(t, mal = false, boton) {
  const a = $('#aviso'); a.textContent = t; a.classList.toggle('mal', mal); a.classList.add('sale'); clearTimeout(reloj); reloj = setTimeout(() => a.classList.remove('sale'), mal ? 7000 : boton ? 6000 : 2200);
  if (boton) { const b = document.createElement('button'); b.className = 'boton'; b.type = 'button'; b.textContent = boton[0]; b.onclick = () => { a.classList.remove('sale'); boton[1](); }; a.append(b); }
}

// ---------- combinar varias versiones ----------
let ensayando = null;
function pintaMezcla(s) {
  const m = mezcla(s); if (!m) return '';
  const b = s.pedido.bucle, op = [['azar', b ? 'Encadenadas' : 'Al azar', b ? 'pasa de una a otra fundiéndose' : 'una distinta cada vez, sin repetir la última'], ['capas', 'A la vez', 'todas juntas, como un muro de sonido']];
  return `<div class="mezcla"><b>Mezcla: ${m.v.map(corta).join(' + ')}</b>${op.map(([k, t, n]) => `<label><input type="radio" name="modo" value="${k}" ${m.modo === k ? 'checked' : ''}> ${t} <small>${n}</small></label>`).join('')}<button class="boton" type="button" id="oirmezcla">Oír la mezcla</button></div>`;
}
async function ponMezcla(m) { const s = porId.get(sel); if (!s || ocupado(s.vivo)) return; if (await manda('/api/decision', { id: s.id, mezcla: m })) { pintaLista(); if (s.id === sel) pintaFicha(); } }
async function une(v) {
  const s = porId.get(sel), d = s.vivo.decision, m = mezcla(s); calla();
  const base = m ? m.v : d?.decision === 'usar' ? [String(d.opcion)] : d?.decision === 'se-queda' && s.hoy ? ['hoy'] : [];
  const n = base.includes(v) && m ? base.filter((x) => x !== v) : [...new Set([...base, v])];
  if (n.length < 2 && !m) return avisa('Primero elige una versión y luego combina las otras');
  await ponMezcla(n.length > 1 ? { v: n, modo: m?.modo ?? 'azar' } : null);
}
function paraMezcla() { if (!ensayando) return; const e = ensayando; ensayando = null; clearTimeout(e.reloj); for (const n of e.nodos) try { n.stop(); } catch {} const b = $('#oirmezcla'); if (b) b.textContent = 'Oír la mezcla'; }
/** Ensayo de como sonara en el juego: seis golpes seguidos, o los ambientes fundiendose cada seis segundos */
async function oyeMezcla() {
  const s = porId.get(sel), m = mezcla(s); if (!m) return; calla(); audio();
  const l = versiones(s).filter((v) => m.v.includes(v.v)), e = (ensayando = { nodos: [], reloj: 0 }); $('#oirmezcla').textContent = 'Parar';
  let q; try { q = await Promise.all(l.map((v) => trae(s, v))); } catch { paraMezcla(); return avisa('No encuentro el archivo de ese sonido', true); }
  if (ensayando !== e) return;
  const b = Boolean(s.pedido.bucle), F = 2; let ultima = -1, veces = 0;
  const lanza = (i, f, dura) => { const n = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime, a = ganancia(s, l[i]) * f; n.buffer = q[i].b; n.playbackRate.value = l[i].velocidad; n.loop = b; n.connect(g).connect(salida); n.start(); if (dura) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + F); g.gain.setValueAtTime(a, t + dura - F); g.gain.linearRampToValueAtTime(0, t + dura); n.stop(t + dura); } else g.gain.value = a; e.nodos.push(n); return q[i].b.duration / l[i].velocidad; };
  const pasoM = () => {
    if (ensayando !== e) return;
    if (m.modo === 'capas') { const d = Math.max(...l.map((_, i) => lanza(i, 1 / Math.sqrt(l.length)))); if (!b && ++veces < 3) e.reloj = setTimeout(pasoM, d * 1000 + 300); else e.reloj = setTimeout(paraMezcla, b ? 15000 : d * 1000); return; }
    let i; do i = Math.floor(Math.random() * l.length); while (i === ultima); ultima = i; veces++;
    if (b) { lanza(i, 1, 8); e.reloj = veces < 5 ? setTimeout(pasoM, 6000) : setTimeout(paraMezcla, 8000); }
    else { const d = lanza(i, 1); e.reloj = setTimeout(veces < 6 ? pasoM : paraMezcla, Math.min(d, 1.6) * 1000 + 120); }
  };
  pasoM();
}

// ---------- acciones ----------
function elige(id, suena = false) {
  if (!id) return; calla(); guardaNota(); sel = id; guarda('sel', id); version = versionInicial(porId.get(id));
  if (!lista().some((s) => s.id === id)) { ver = 'todo'; cat = 'todas'; $('#categoria').value = cat; }
  pintaLista(); $('#lista [aria-current=true]')?.scrollIntoView({ block: 'nearest' }); $('.cabeza details')?.removeAttribute('open'); pintaFicha(); pidePrecio();
  if (suena && $('#sonar').checked) oye();
}
function vecino(n) { const l = lista(), i = l.findIndex((s) => s.id === sel); return l[i + n]?.id; }
let relojNota; function guardaNota() { // la nota se guarda sola, aunque aun no haya decision
  clearTimeout(relojNota); const s = porId.get(sel), n = $('#nota')?.value; if (!s || n === undefined || $('#ficha').dataset.id !== sel || n === (s.vivo.decision?.nota ?? '')) return;
  return manda('/api/decision', { id: sel, nota: n });
}
async function decide(decision, opcion = null) {
  const s = porId.get(sel), a = s.vivo.decision; if (!s || ocupado(s.vivo)) return;
  if (decision === 'se-va' && !s.hoy) return;
  clearTimeout(relojNota);
  const igual = a?.decision === decision && (a.opcion ?? null) === opcion, sig = vecino(1) ?? vecino(-1);
  deshacer = { id: s.id, decision: ['se-queda', 'se-va', 'usar'].includes(a?.decision) ? a.decision : null, opcion: a?.opcion ?? null };
  if (!(await manda('/api/decision', { id: s.id, decision: igual ? null : decision, opcion, nota: $('#nota').value }))) return;
  pintaLista(); if (s.id === sel) pintaFicha();
  avisa(igual ? 'Decisión quitada' : decision === 'usar' ? `${s.nombre}: se usará la opción ${letra(opcion)}` : `${s.nombre}: ${decision === 'se-va' ? 'se va' : 'se queda'}`);
  if (!igual && $('#pasar').checked && sig) setTimeout(() => { if (sel === s.id) elige(sig, true); }, 450);
}
async function mas() {
  const s = porId.get(sel); if (!s || ocupado(s.vivo)) return; clearTimeout(relojNota);
  if (await manda('/api/mas', { id: s.id, nota: $('#nota').value, fuente })) { pintaLista(); if (s.id === sel) { pintaFicha(); $('.esperando')?.scrollIntoView({ block: 'nearest' }); } }
}
async function deshaz() { const q = deshacer; if (!q) return avisa('No hay nada que deshacer'); deshacer = null; if (await manda('/api/decision', q)) { elige(q.id); avisa('Deshecho'); } }
function mueveVersion(n) { const l = versiones(porId.get(sel)), i = l.findIndex((v) => v.v === version), q = l[Math.max(0, Math.min(l.length - 1, i + n))]; if (!q) return; version = q.v; marcaVersion(); toca(q); }
const usaVersion = (v) => (v === 'hoy' ? decide('se-queda') : v === 'otra' ? avisa('Esa voz es provisional. Pide más opciones para tener una que se pueda elegir.') : decide('usar', Number(v)));

$('#lista').addEventListener('click', (e) => { const b = e.target.closest('.fila'); if (b) elige(b.dataset.id, true); });
$('#ficha').addEventListener('click', (e) => {
  const v = e.target.closest('.version'), d = e.target.closest('[data-d]'), u = e.target.closest('[data-usar]');
  if (d) return d.dataset.d === 'mas' ? mas() : decide(d.dataset.d);
  if (u) { version = u.dataset.usar; marcaVersion(); return usaVersion(version); }
  if (e.target.closest('#oirmezcla')) return ensayando ? paraMezcla() : oyeMezcla();
  if (e.target.closest('#comparar')) return sonando ? calla() : compara();
  if (!v) return;
  if (e.target.closest('[data-une]')) return une(e.target.closest('[data-une]').dataset.une);
  const era = sonando?.v === v.dataset.v; version = v.dataset.v; marcaVersion();
  if (e.target.tagName === 'CANVAS') { const r = e.target.getBoundingClientRect(), q = actual(), p = (e.clientX - r.left) / r.width / e.target.parte; return p < 1 && q.duracion > 1.5 ? oye(p * q.duracion) : oye(); }
  if (e.target.closest('.oir')) era ? calla() : oye();
});
$('#ficha').addEventListener('input', (e) => { if (e.target.id === 'nota') { clearTimeout(relojNota); relojNota = setTimeout(() => { guardaNota(); pidePrecio(); }, 600); } });
$('#ficha').addEventListener('change', (e) => { if (e.target.name === 'modo') { paraMezcla(); return void ponMezcla({ ...mezcla(porId.get(sel)), modo: e.target.value }); } if (e.target.id === 'fuente') { fuente = e.target.value; guarda('fuente', fuente); pidePrecio(); } if (e.target.id === 'nota') guardaNota(); });
$('#categoria').onchange = (e) => { cat = e.target.value; guarda('cat', cat); refiltra(); };
$('#ver').onchange = (e) => { ver = e.target.value; guarda('ver', ver); refiltra(); };
function refiltra() { calla(); guardaNota(); sel = null; sel = lista()[0]?.id ?? null; if (sel) version = versionInicial(porId.get(sel)); guarda('sel', sel); pintaLista(); $('#lista').scrollTop = 0; pintaFicha(); pidePrecio(); document.activeElement?.blur(); }
$('#volumen').value = guardado('volumen', 80); $('#volumen').oninput = (e) => { ponVolumen(); guarda('volumen', Number(e.target.value)); };
for (const k of ['sonar', 'pasar']) { $('#' + k).checked = guardado(k, true); $('#' + k).onchange = (e) => guarda(k, e.target.checked); }
document.addEventListener('pointerup', () => setTimeout(() => { if (document.activeElement?.matches('button, input[type=checkbox], input[type=range]')) document.activeElement.blur(); })); // tras un clic mandan otra vez los atajos
addEventListener('resize', () => { if (sel) ondas(); });
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || !datos) return;
  const enNota = e.target.id === 'nota', k = e.key;
  if (enNota) { if (k === 'Escape' || k === 'Enter') { e.preventDefault(); e.target.blur(); } return; }
  if (e.target.matches?.('select, input[type=range], input[type=checkbox]')) return;
  if ((k === ' ' || k === 'Enter') && e.target.matches?.('button, summary')) return; // con el tabulador, el boton enfocado hace lo suyo
  const f = { ' ': () => (sonando ? calla() : oye()), ArrowDown: () => elige(vecino(1), true), ArrowUp: () => elige(vecino(-1), true), ArrowRight: () => mueveVersion(1), ArrowLeft: () => mueveVersion(-1), Enter: () => actual() && usaVersion(version), 1: () => decide('se-queda'), 2: () => decide('se-va'), 3: mas, c: () => (sonando ? calla() : compara()), n: () => $('#nota')?.focus(), z: deshaz }[k.length === 1 ? k.toLowerCase() : k];
  if (!f || (e.repeat && !k.startsWith('Arrow'))) return;
  e.preventDefault(); f();
});
carga().then(escucha, () => { $('#ficha').innerHTML = '<div class="cabeza"><h2>El tablero no responde</h2><p>Arráncalo otra vez y recarga la página. Lo ya decidido está guardado.</p></div>'; });
