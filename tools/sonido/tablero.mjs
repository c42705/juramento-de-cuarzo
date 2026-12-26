// Tablero para oir los sonidos del juego y decidir: http://127.0.0.1:8020
//   setsid nohup node tools/sonido/tablero.mjs > .pruebas/sonido/tablero.log 2>&1 < /dev/null &
// Solo escucha en este equipo y rechaza peticiones de otras paginas, porque el boton «Quiero mas opciones» gasta creditos.
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { RAIZ, CINE, ARTE, leeJson, escribeJson, opciones, genera, plan, saldo, gasto, gastadoHoy, COSTE, VERSIONES } from './motor.mjs';

const PUERTO = Number(process.env.PUERTO ?? 8020), TOPES = { pulsacion: Number(process.env.TOPE_PULSACION ?? 2500), dia: Number(process.env.TOPE_DIA ?? 6000) };
const PAGINA = path.join(import.meta.dirname, 'pagina'), DECISIONES = path.join(ARTE, 'decisiones.json'), HOSTS = new Set([`127.0.0.1:${PUERTO}`, `localhost:${PUERTO}`]);
const inventario = () => leeJson(path.join(ARTE, 'sonidos.json'));
let I = inventario(), saldos = null;
const D = leeJson(DECISIONES, { nota: 'Lo que decide el usuario en el tablero de sonidos (tools/sonido/tablero.mjs)', sonidos: {} });
const trabajos = new Map(), cola = [], oyentes = new Set(); let activos = 0;

const sonido = (id) => I.sonidos.find((s) => s.id === id);
/** La voz que el usuario eligio para un personaje en su ficha de reparto */
function elegida(s) {
  if (s.tipo !== 'voz') return null;
  const r = I.personajes[s.pedido.personaje].reparto, d = D.sonidos[r];
  return d?.decision === 'usar' ? opciones(r).find((o) => o.n === d.opcion)?.voz ?? null : null;
}
const presupuesto = (s, nota, fuente) => plan(s, { nota, fuente, personajes: I.personajes, elegida: elegida(s) });
function vivo(id) {
  const s = sonido(id), l = opciones(id), d = D.sonidos[id] ?? null; let t = trabajos.get(id) ?? null;
  if (!t && d?.decision === 'mas-opciones' && !l.some((o) => o.fecha > d.fecha)) t = { estado: 'error', error: 'La generación se cortó al cerrar el tablero' };
  const v = s.tipo === 'voz' ? { voz: elegida(s) } : {};
  return { opciones: l.map(({ descripcion, modelo, pico, ...o }) => ({ ...o, pico })), decision: d, trabajo: t, ...v };
}
const cuentas = () => ({ saldo: saldos, topes: TOPES, gastadoHoy: gastadoHoy('tablero'), gastadoTotal: gasto().total });
function avisa(id) { const m = `data: ${JSON.stringify({ id, vivo: vivo(id), cuentas: cuentas() })}\n\n`; for (const r of oyentes) r.write(m); }
async function miraSaldo() { saldos = await saldo(); for (const r of oyentes) r.write(`data: ${JSON.stringify({ cuentas: cuentas() })}\n\n`); }

/** Varias tomas para el mismo suceso: se turnan al azar sin repetir la ultima, o suenan todas a la vez */
function mezclaValida(s, m) {
  if (m === null) return null;
  const v = [...new Set((Array.isArray(m?.v) ? m.v : []).map(String))];
  if (!['azar', 'capas'].includes(m?.modo) || v.length < 2) throw new Error('Para combinar hacen falta al menos dos versiones');
  if (v.some((x) => (x === 'hoy' ? !s.hoy : !opciones(s.id).some((o) => String(o.n) === x)))) throw new Error('Esa versión no existe');
  return { v, modo: m.modo };
}
function decide({ id, decision, opcion = null, nota, mezcla }) {
  const s = sonido(id);
  if (!s) throw new Error('Ese sonido no existe');
  if (decision !== undefined && ![null, 'se-queda', 'se-va', 'usar'].includes(decision)) throw new Error('Decisión desconocida');
  if (decision === 'usar' && !opciones(id).some((o) => o.n === opcion)) throw new Error('Esa opción no existe');
  guarda(id, { ...(decision === undefined ? {} : { decision, opcion: decision === 'usar' ? opcion : null, mezcla: null }), ...(nota === undefined ? {} : { nota: String(nota).slice(0, 300) }), ...(mezcla === undefined ? {} : { mezcla: mezclaValida(s, mezcla) }) });
}
function guarda(id, cambio) {
  const a = D.sonidos[id] ?? { decision: null, opcion: null, nota: '', historial: [] }, n = { ...a, ...cambio, fecha: 'decision' in cambio ? new Date().toISOString() : a.fecha };
  if ('decision' in cambio) n.historial = [...a.historial, { fecha: n.fecha, decision: n.decision, opcion: n.opcion, nota: n.nota }].slice(-40);
  D.sonidos[id] = n; D.actualizado = new Date().toISOString();
  escribeJson(DECISIONES, D);
  if (id.startsWith('reparto_')) for (const s of I.sonidos) if (s.tipo === 'voz' && s.id !== id) avisa(s.id);
  avisa(id);
}

function masOpciones({ id, nota = '', fuente = 'libres' }) {
  const s = sonido(id);
  if (!s) throw new Error('Ese sonido no existe');
  if (!['libres', 'hispanas'].includes(fuente)) throw new Error('No conozco ese grupo de voces');
  if (['espera', 'generando'].includes(trabajos.get(id)?.estado)) throw new Error('Ya se están generando opciones para este sonido');
  nota = String(nota).slice(0, 300);
  const q = presupuesto(s, nota, fuente), pendiente = [...trabajos.values()].filter((t) => t.estado === 'espera' || t.estado === 'generando').reduce((a, t) => a + t.creditos, 0);
  if (q.creditos > TOPES.pulsacion) throw new Error(`Cuesta ${q.creditos} créditos y el tope por pulsación es ${TOPES.pulsacion}`);
  if (gastadoHoy('tablero') + pendiente + q.creditos > TOPES.dia) throw new Error(`Con esto pasarías el tope de hoy (${TOPES.dia} créditos). Mañana se pone a cero`);
  const queda = saldos?.[q.cuenta]?.quedan;
  if (queda !== undefined && q.creditos > queda) throw new Error(`Cuesta ${q.creditos} créditos y en la cuenta ${q.cuenta === 'pago' ? 'de pago' : 'gratuita'} quedan ${queda}`);
  trabajos.set(id, { estado: 'espera', creditos: q.creditos, hechas: 0, de: q.piezas.length });
  guarda(id, { decision: 'mas-opciones', opcion: null, nota });
  cola.push({ s, nota, fuente });
  sigue();
}
async function sigue() {
  while (activos < 2 && cola.length) {
    const { s, nota, fuente } = cola.shift(), t = trabajos.get(s.id);
    activos++; t.estado = 'generando'; avisa(s.id);
    genera(s, { quien: 'tablero', nota, fuente, personajes: I.personajes, elegida: elegida(s), avisa: (n) => { t.hechas = n; avisa(s.id); } })
      .then(({ nuevas, errores }) => (errores.length ? trabajos.set(s.id, { estado: 'error', error: errores.join('. '), llegaron: nuevas.length }) : trabajos.delete(s.id)))
      .catch((e) => { console.error(s.id, e.message); trabajos.set(s.id, { estado: 'error', error: 'Algo falló al preparar los sonidos' }); })
      .finally(() => { activos--; avisa(s.id); miraSaldo(); sigue(); });
  }
}

const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
const SUELTOS = { '/': path.join(PAGINA, 'index.html'), '/tablero.css': path.join(PAGINA, 'tablero.css'), '/tablero.js': path.join(PAGINA, 'tablero.js'), '/Spectral-Regular.ttf': path.join(RAIZ, 'assets/fonts/Spectral-Regular.ttf'), '/Spectral-Bold.ttf': path.join(RAIZ, 'assets/fonts/Spectral-Bold.ttf') };
/** El audio se pide por ficha y version, nunca por ruta: no hay forma de leer otro archivo */
function audio(q) {
  const s = sonido(q.get('id')), v = q.get('v');
  if (!s) return null;
  const r = v === 'hoy' ? s.hoy?.ruta : v === 'otra' ? s.otra?.ruta : null;
  if (r) return r.startsWith('cine:') ? path.join(CINE, 'voz', r.slice(5)) : path.join(RAIZ, r);
  const o = opciones(s.id).find((x) => String(x.n) === v);
  return o ? path.join(ARTE, 'opciones', s.id, o.archivo) : null;
}
function cuerpo(req) {
  return new Promise((si, no) => { let t = ''; req.setEncoding('utf8'); req.on('data', (c) => { t += c; if (t.length > 5000) { no(new Error('Petición demasiado grande')); req.destroy(); } }); req.on('end', () => { try { si(JSON.parse(t)); } catch { no(new Error('Petición mal escrita')); } }); req.on('error', no); });
}
http.createServer(async (req, res) => {
  const cab = { 'x-content-type-options': 'nosniff', 'cache-control': 'no-store', 'cross-origin-resource-policy': 'same-origin', 'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" };
  const da = (n, c, t = 'application/json; charset=utf-8') => { res.writeHead(n, { ...cab, 'content-type': t }); res.end(typeof c === 'string' || Buffer.isBuffer(c) ? c : JSON.stringify(c)); };
  const { host, origin } = req.headers, sitio = req.headers['sec-fetch-site'];
  if (!HOSTS.has(host) || (origin && !HOSTS.has(origin.replace(/^http:\/\//, ''))) || (sitio && !['same-origin', 'none'].includes(sitio))) return da(403, { error: 'Este tablero solo responde a su propia página' });
  const u = new URL(req.url, `http://${host}`);
  try {
    if (req.method === 'GET') {
      if (SUELTOS[u.pathname]) return da(200, readFileSync(SUELTOS[u.pathname]), TIPOS[path.extname(SUELTOS[u.pathname])]);
      if (u.pathname === '/audio') { const f = audio(u.searchParams); return f && existsSync(f) ? da(200, readFileSync(f), TIPOS[path.extname(f)]) : da(404, { error: 'No encuentro ese audio' }); }
      if (u.pathname === '/api/estado') { I = inventario(); return da(200, { total: I.total, categorias: I.categorias, coste: COSTE, versiones: VERSIONES, sonidos: I.sonidos.map((s) => ({ ...s, vivo: vivo(s.id) })), cuentas: cuentas() }); }
      if (u.pathname === '/api/precio') { const s = sonido(u.searchParams.get('id')); if (!s) return da(404, { error: 'Ese sonido no existe' }); const q = presupuesto(s, u.searchParams.get('nota') ?? '', u.searchParams.get('fuente') ?? 'libres'); return da(200, { creditos: q.creditos, cuenta: q.cuenta, segundos: q.seg, voces: s.tipo === 'voz' ? q.piezas.map((p) => p.voz) : null }); }
      if (u.pathname === '/api/eventos') { res.writeHead(200, { ...cab, 'content-type': 'text/event-stream' }); res.write('retry: 2000\n\n'); oyentes.add(res); req.on('close', () => oyentes.delete(res)); return; }
    } else if (req.method === 'POST') {
      // un formulario o una imagen de otra web no pueden mandar esta cabecera sin permiso
      if (req.headers['x-tablero'] !== '1' || !origin || !/^application\/json/.test(req.headers['content-type'] ?? '')) return da(403, { error: 'Petición rechazada' });
      const c = await cuerpo(req);
      if (u.pathname === '/api/decision') { decide(c); return da(200, { vivo: vivo(c.id) }); }
      if (u.pathname === '/api/mas') { masOpciones(c); return da(202, { vivo: vivo(c.id) }); }
    }
    da(404, { error: 'No existe' });
  } catch (e) { da(400, { error: e.message }); }
}).listen(PUERTO, '127.0.0.1', () => { console.log(`Tablero de sonidos en http://127.0.0.1:${PUERTO}`); miraSaldo(); });
setInterval(() => { for (const r of oyentes) r.write(': sigo aqui\n\n'); }, 25000).unref();
setInterval(miraSaldo, 600000).unref();
