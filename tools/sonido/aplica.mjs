// Pasa al juego lo decidido en el tablero (arte/sonido/decisiones.json).
//   node tools/sonido/aplica.mjs               ensayo sobre una copia: .pruebas/sonido/copia/ (no toca el juego)
//   node tools/sonido/aplica.mjs --al-juego    cambia assets/audio, guardando antes los de ahora en arte/sonido/antes/<fecha>/
// Lo que ya tiene archivo se cambia sin tocar codigo. Lo que hoy es mudo o prestado deja su archivo nuevo y una linea por anadir en plan.json.
import { cpSync, copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { RAIZ, ARTE, leeJson, escribeJson, opciones, mide } from './motor.mjs';

const REAL = process.argv.includes('--al-juego'), corre = promisify(execFile), COPIA = path.join(RAIZ, '.pruebas/sonido/copia');
const JUEGO = path.join(RAIZ, 'assets/audio'), DEST = REAL ? JUEGO : path.join(COPIA, 'audio'), ANTES = path.join(ARTE, 'antes'), HECHO = REAL ? path.join(ARTE, 'aplicado.json') : path.join(COPIA, 'aplicado.json');
const D = leeJson(path.join(ARTE, 'decisiones.json'), { sonidos: {} }).sonidos, I = leeJson(path.join(ARTE, 'sonidos.json')), S = I.sonidos;
if (!REAL) { rmSync(COPIA, { recursive: true, force: true }); mkdirSync(COPIA, { recursive: true }); cpSync(JUEGO, DEST, { recursive: true }); }
const hecho = leeJson(HECHO, {}), plan = { fecha: new Date().toISOString(), destino: DEST, cambiados: [], nuevos: [], silenciados: [], codigo: [], noSePuede: [] };
const dec = (s) => D[s.id]?.decision ?? null, firma = (s) => `${dec(s)}:${D[s.id]?.opcion ?? ''}`, nombre = (s) => path.basename(s.hoy.ruta), donde = (s) => s.cuando.map((c) => c.donde).filter(Boolean);
const prestan = (s) => S.filter((q) => q.hoy?.prestado && q.hoy.ruta === s.hoy.ruta);
const medio = (l) => l.sort((a, b) => a - b)[l.length >> 1];
/** Un sonido nuevo suena como lo que sustituye, o como los de su categoria si antes no habia nada */
const volumenDe = (s) => s.hoy?.volumen ?? medio(S.filter((q) => q.hoy && !q.hoy.prestado && q.tipo === s.tipo && (q.categoria === s.categoria || s.categoria === 'mundo')).map((q) => q.hoy.volumen)) ?? -20;

let copia = null;
function guardaAntes(archivo) {
  if (!REAL || !existsSync(path.join(JUEGO, archivo))) return;
  copia ??= path.join(ANTES, plan.fecha.replace(/[:.]/g, '-')); mkdirSync(copia, { recursive: true }); copyFileSync(path.join(JUEGO, archivo), path.join(copia, archivo));
}
/** El archivo tal como era antes de la primera vez que se cambio */
function original(archivo) {
  for (const d of existsSync(ANTES) ? readdirSync(ANTES).sort() : []) if (existsSync(path.join(ANTES, d, archivo))) return path.join(ANTES, d, archivo);
  return path.join(JUEGO, archivo);
}
async function pon(origen, archivo, s, o) {
  const modo = s.tipo === 'efecto' && !s.pedido.bucle ? 'corto' : 'largo', sube = Math.min(volumenDe(s) - o.volumen, -1 - o.pico), sal = path.join(DEST, archivo);
  guardaAntes(archivo);
  const formato = archivo.endsWith('.mp3') ? (s.tipo === 'musica' ? ['-ar', '48000', '-ac', '2', '-b:a', '128k'] : ['-ar', '44100', '-ac', '1', '-b:a', '96k']) : ['-ar', '44100', ...(s.pedido.bucle ? [] : ['-ac', '1']), '-c:a', 'pcm_s16le']; // los ambientes se quedan en estéreo
  await corre('ffmpeg', ['-v', 'error', '-y', '-i', origen, '-map_metadata', '-1', '-af', `volume=${sube.toFixed(2)}dB`, ...formato, sal]);
  const m = await mide(sal, modo);
  if (!(m.duracion > 0.03) || !(m.volumen > -60)) throw new Error(`${archivo} ha salido mudo`);
  return { archivo, duracion: m.duracion, volumen: m.volumen, pedido: Math.round(volumenDe(s) * 10) / 10, ...(Math.abs(m.volumen - volumenDe(s)) > 1.5 ? { aviso: 'más bajo de lo previsto para no saturar; sube el volumen en audio.ts' } : {}) };
}

for (const s of S) {
  const d = dec(s), propio = s.hoy && !s.hoy.prestado && s.hoy.ruta.startsWith('assets/audio/');
  if (!['usar', 'se-va'].includes(d) || hecho[s.id] === firma(s)) continue;
  const pega = (porque) => plan.noSePuede.push({ id: s.id, nombre: s.nombre, porque });
  if (s.estado === 'reparto') { if (d === 'usar') pega('Es una prueba de voces: sirve para elegir a quién encargar las frases, no va al juego'); continue; }
  if (s.estado === 'cine') { pega('Va en el video de los finales, en el proyecto juramento-cinematicas'); continue; }
  // quien lo tenia prestado y se quiere quedar con el de siempre se lleva su propia copia
  if (propio && d === 'usar') for (const q of prestan(s).filter((x) => dec(x) === 'se-queda')) {
    const a = `sfx_${q.id}.wav`; if (existsSync(path.join(DEST, a))) continue;
    copyFileSync(original(nombre(s)), path.join(DEST, a)); plan.nuevos.push({ id: q.id, archivo: a, porque: `conserva el sonido de antes de «${s.nombre}»` });
    plan.codigo.push({ id: q.id, archivo: a, que: `cargar ${a} en src/systems/audio.ts y tocarlo aquí en lugar del prestado`, donde: donde(q) });
  }
  if (d === 'se-va') {
    const usan = propio ? prestan(s).filter((q) => !['usar', 'se-va'].includes(dec(q))) : [];
    if (propio && !usan.length) {
      const a = nombre(s); guardaAntes(a);
      await corre('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', '0.05', path.join(DEST, a)]); plan.silenciados.push({ id: s.id, archivo: a });
    } else plan.codigo.push({ id: s.id, que: propio ? `quitar la llamada; el archivo sigue porque lo usan: ${usan.map((q) => q.nombre).join(', ')}` : 'quitar la llamada', donde: donde(s) });
    hecho[s.id] = firma(s); continue;
  }
  const o = opciones(s.id).find((x) => x.n === D[s.id].opcion);
  if (!o) { pega('No encuentro la opción elegida'); continue; }
  if (o.cuenta !== 'pago') { pega(`Se hizo con la cuenta gratuita, que no da permiso para usarla en el juego. Repetirla con la de pago: unos ${s.pedido.texto?.length ?? s.coste} créditos`); continue; }
  if (s.tipo === 'musica') { pega('Es un boceto corto para elegir el aire: falta encargar la pieza entera'); continue; }
  const a = propio ? nombre(s) : `sfx_${s.id}.wav`, r = await pon(path.join(ARTE, 'opciones', s.id, o.archivo), a, s, o);
  (propio ? plan.cambiados : plan.nuevos).push({ id: s.id, opcion: o.n, ...r });
  if (!propio) plan.codigo.push({ id: s.id, archivo: a, que: `cargar ${a} en src/systems/audio.ts y tocarlo aquí${s.hoy?.prestado ? ' en lugar del prestado' : ''}${s.pedido.bucle ? ' en bucle' : ''}`, donde: donde(s) });
  hecho[s.id] = firma(s);
}
const PLAN = path.join(REAL ? ARTE : COPIA, 'plan.json');
escribeJson(PLAN, plan); escribeJson(HECHO, hecho);
console.log(`${REAL ? 'APLICADO AL JUEGO' : 'Ensayo sobre una copia'}: ${DEST}\ncambiados ${plan.cambiados.length}, nuevos ${plan.nuevos.length}, en silencio ${plan.silenciados.length}, por tocar en el código ${plan.codigo.length}, no se puede ${plan.noSePuede.length}\nDetalle: ${PLAN}`);
if (copia) console.log(`Los de antes: ${copia}`);
if (REAL) console.log('Vuelve a medir el inventario: node tools/sonido/inventario.mjs');
