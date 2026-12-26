// Escribe arte/sonido/sonidos.json desde catalogo.mjs: mide cada archivo y busca en el codigo la linea de cada suceso
//   node tools/sonido/inventario.mjs
import { readFileSync, existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { SONIDOS, CATEGORIAS, PERSONAJES } from './catalogo.mjs';
import { RAIZ, CINE, ARTE, mide, escribeJson, COSTE, VERSIONES } from './motor.mjs';

const texto = {}, fallos = [], lineas = (f) => (texto[f] ??= readFileSync(path.join(RAIZ, f), 'utf8').split('\n'));
function donde(id, [cuando, archivo, trozo, cual = 0]) {
  if (!archivo) return { cuando, donde: null };
  const n = lineas(archivo).flatMap((l, i) => (l.includes(trozo) ? [i + 1] : []));
  if (!n[cual]) { fallos.push(`${id}: no encuentro «${trozo}» (${cual}) en ${archivo}`); return { cuando, donde: null }; }
  return { cuando, donde: `${archivo}:${n[cual]}` };
}

/** La lluvia de hoy, con la misma cuenta que src/systems/audio.ts (ruido, paso banda 1150 Hz y paso bajo 2800 Hz) */
function lluviaDeHoy(destino) {
  const hz = 44100, n = Math.floor(hz * 2.5), a = new Float64Array(n * 2);
  let b0 = 0, b1 = 0, b2 = 0, s = 7;
  const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < n; i++) { const w = azar(); b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048; a[i] = a[i + n] = (b0 + b1 + b2 + w * 0.045) * 0.6; }
  const filtro = (f, q, banda) => {
    const w = (2 * Math.PI * f) / hz, al = Math.sin(w) / (2 * q), c = Math.cos(w), k = 1 + al, b = banda ? [al / k, 0, -al / k] : [(1 - c) / 2 / k, (1 - c) / k, (1 - c) / 2 / k];
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < a.length; i++) { const x = a[i], y = b[0] * x + b[1] * x1 + b[2] * x2 + (2 * c * y1) / k - ((1 - al) * y2) / k; x2 = x1; x1 = x; y2 = y1; y1 = y; a[i] = y; }
  };
  filtro(1150, 0.55, true); filtro(2800, 10 ** (1 / 20), false);
  const v = a.subarray(n), pico = v.reduce((m, x) => Math.max(m, Math.abs(x)), 0), b = Buffer.alloc(44 + n * 2); // la segunda vuelta: el filtro ya esta asentado y el bucle casa
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(hz, 24); b.writeUInt32LE(hz * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  v.forEach((x, i) => b.writeInt16LE(Math.round((x / pico) * 16000), 44 + i * 2));
  writeFileSync(destino, b);
}
mkdirSync(path.join(ARTE, 'muestras'), { recursive: true });
lluviaDeHoy(path.join(ARTE, 'muestras/lluvia_hoy.wav'));

const J = 'assets/audio/', medidas = {}, usados = new Set(), sonidos = [];
const medida = async (ruta, clase) => (medidas[ruta + clase] ??= await mide(ruta, clase));
for (const [categoria] of CATEGORIAS) for (const c of SONIDOS[categoria]) {
  const tipo = c.tipo ?? 'efecto', clase = tipo === 'efecto' && !c.l ? 'corto' : 'largo';
  const juego = c.f ? J + c.f : c.pr ? J + c.pr[0] : null;
  const ruta = c.id === 'lluvia' ? 'arte/sonido/muestras/lluvia_hoy.wav' : juego ?? (c.cine ? 'cine:' + c.cine : null);
  const fichero = ruta && (ruta.startsWith('cine:') ? path.join(CINE, 'voz', ruta.slice(5)) : path.join(RAIZ, ruta));
  if (fichero && !existsSync(fichero)) { fallos.push(`${c.id}: falta ${ruta}`); continue; }
  if (c.f) usados.add(c.f);
  const cuando = c.q.map((q) => donde(c.id, q));
  const s = {
    id: c.id, nombre: c.n, categoria, estado: c.e, tipo, urgencia: c.u,
    hoy: fichero && { ruta, velocidad: c.pr?.[1] ?? 1, prestado: Boolean(c.pr), ...(await medida(fichero, clase)) },
    cuando, critica: c.x ? { nota: c.x[0], texto: c.x[1] } : null,
    pedido: tipo === 'voz' ? { texto: c.t, personaje: c.v, tono: PERSONAJES[c.v].tono } : { descripcion: c.p, segundos: c.s, bucle: Boolean(c.l), ...(c.i ? { influencia: c.i } : {}), ...(c.tope ? { tope: c.tope } : {}) },
  };
  if (c.otra) s.otra = { ruta: 'cine:' + c.otra, nombre: 'Otra voz provisional', ...(await medida(path.join(CINE, 'voz', c.otra), clase)) };
  if (tipo === 'efecto' && c.p.length > 450) fallos.push(`${c.id}: descripcion de ${c.p.length} letras (tope 450)`);
  s.coste = tipo === 'voz' ? VERSIONES * (c.t.length + PERSONAJES[c.v].tono.length + 1) : Math.ceil(VERSIONES * c.s * COSTE[tipo]);
  sonidos.push(s);
}
// quien comparte archivo con quien
for (const s of sonidos) {
  const o = s.hoy && sonidos.filter((q) => q !== s && q.hoy?.ruta === s.hoy.ruta && q.categoria !== 'voces').map((q) => q.nombre);
  s.comparte = o?.length ? o : [];
  s.sucesos = s.cuando.length;
}
const huerfanos = readdirSync(path.join(RAIZ, J)).filter((f) => !usados.has(f));
if (huerfanos.length) fallos.push('sin ficha: ' + huerfanos.join(', '));
const n = (e) => sonidos.filter((s) => s.estado === e).length;
const total = { fichas: sonidos.length, archivos: usados.size, enElJuego: n('juego'), sintetizados: n('sintetico'), sinUso: n('sinuso'), prestados: n('prestado'), mudos: n('mudo'), porVenir: n('porvenir'), cinematicas: n('cine'), reparto: n('reparto') };
escribeJson(path.join(ARTE, 'sonidos.json'), { hecho: new Date().toISOString(), total, categorias: CATEGORIAS.map(([id, nombre]) => ({ id, nombre })), personajes: PERSONAJES, sonidos });
console.log(total);
if (fallos.length) { console.log('PROBLEMAS\n ' + fallos.join('\n ')); process.exitCode = 1; }
