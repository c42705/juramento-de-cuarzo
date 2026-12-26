// Pasa al juego lo decidido en el tablero (arte/sonido/decisiones.json).
//   node tools/sonido/aplica.mjs               ensayo sobre una copia: .pruebas/sonido/copia/ (no toca el juego)
//   node tools/sonido/aplica.mjs --al-juego    cambia assets/audio, guardando antes los de ahora en arte/sonido/antes/<fecha>/
// Las decisiones «usar» y las mezclas {v:[...], modo} se convierten en bancos en src/data/bancosSonido.ts; el resto de sonidos sigue como siempre.
import { cpSync, copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { RAIZ, ARTE, leeJson, escribeJson, opciones, mide } from './motor.mjs';

const REAL = process.argv.includes('--al-juego'), corre = promisify(execFile), COPIA = path.join(RAIZ, '.pruebas/sonido/copia');
const JUEGO = path.join(RAIZ, 'assets/audio'), DEST = REAL ? JUEGO : path.join(COPIA, 'audio'), ANTES = path.join(ARTE, 'antes'), HECHO = REAL ? path.join(ARTE, 'aplicado.json') : path.join(COPIA, 'aplicado.json');
const BANCOS_TS = REAL ? path.join(RAIZ, 'src/data/bancosSonido.ts') : path.join(COPIA, 'bancosSonido.ts');
const D = leeJson(path.join(ARTE, 'decisiones.json'), { sonidos: {} }).sonidos, I = leeJson(path.join(ARTE, 'sonidos.json')), S = I.sonidos;
if (!REAL) { rmSync(COPIA, { recursive: true, force: true }); mkdirSync(COPIA, { recursive: true }); cpSync(JUEGO, DEST, { recursive: true }); }
const hecho = leeJson(HECHO, {}), plan = { fecha: new Date().toISOString(), destino: DEST, cambiados: [], nuevos: [], silenciados: [], codigo: [], noSePuede: [], bancos: [] };
const dec = (s) => D[s.id]?.decision ?? null, mezcla = (s) => D[s.id]?.mezcla ?? null;
const firma = (s) => `${dec(s)}:${D[s.id]?.opcion ?? ''}:${mezcla(s) ? JSON.stringify(mezcla(s)) : ''}`;
const nombre = (s) => path.basename(s.hoy.ruta), donde = (s) => s.cuando.map((c) => c.donde).filter(Boolean);
const prestan = (s) => S.filter((q) => q.hoy?.prestado && q.hoy.ruta === s.hoy.ruta);
const medio = (l) => l.sort((a, b) => a - b)[l.length >> 1];
/** Un sonido nuevo suena como lo que sustituye, o como los de su categoria si antes no habia nada */
const volumenDe = (s) => s.hoy?.volumen ?? medio(S.filter((q) => q.hoy && !q.hoy.prestado && q.tipo === s.tipo && (q.categoria === s.categoria || s.categoria === 'mundo')).map((q) => q.hoy.volumen)) ?? -20;
/** Ganancia para que la toma nueva quede igual de fuerte que el sonido de referencia */
const gananciaDe = (objetivo, volumenes) => {
  const media = volumenes.length ? volumenes.reduce((a, b) => a + b, 0) / volumenes.length : objetivo;
  const g = 10 ** ((objetivo - media) / 20);
  return Number.isFinite(g) && g > 0 ? Math.round(g * 100) / 100 : 1;
};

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
function rutaHoy(s) {
  const r = s.hoy.ruta;
  if (r.startsWith('assets/audio/')) return original(path.basename(r));
  if (r.startsWith('arte/sonido/')) return path.join(ARTE, r.slice('arte/sonido/'.length));
  return path.resolve(RAIZ, r);
}
async function pon(origen, archivo, s, o) {
  const modo = s.tipo === 'efecto' && !s.pedido.bucle ? 'corto' : 'largo', sube = Math.min(volumenDe(s) - o.volumen, -1 - o.pico), sal = path.join(DEST, archivo);
  guardaAntes(archivo);
  const formato = archivo.endsWith('.mp3') ? (s.tipo === 'musica' ? ['-ar', '48000', '-ac', '2', '-b:a', '128k'] : ['-ar', '44100', '-ac', '1', '-b:a', '96k']) : ['-ar', '44100', ...(s.pedido.bucle ? [] : ['-ac', '1']), '-c:a', 'pcm_s16le']; // los ambientes se quedan en estéreo
  await corre('ffmpeg', ['-v', 'error', '-y', '-i', origen, '-map_metadata', '-1', '-af', `${(o.velocidad ?? 1) !== 1 ? `aresample=44100,asetrate=${Math.round(44100 * o.velocidad)},aresample=44100,` : ''}volume=${sube.toFixed(2)}dB`, ...formato, sal]);
  const m = await mide(sal, modo);
  if (!(m.duracion > 0.03) || !(m.volumen > -60)) throw new Error(`${archivo} ha salido mudo`);
  return { archivo, duracion: m.duracion, volumen: m.volumen, pedido: Math.round(volumenDe(s) * 10) / 10, ...(Math.abs(m.volumen - volumenDe(s)) > 1.5 ? { aviso: 'más bajo de lo previsto para no saturar; sube el volumen en audio.ts' } : {}) };
}
async function volumenDeArchivos(s, archivos) {
  const modo = s.tipo === 'efecto' && !s.pedido.bucle ? 'corto' : 'largo', vols = [];
  for (const a of archivos) {
    const p = path.join(DEST, a);
    if (existsSync(p)) vols.push((await mide(p, modo)).volumen);
  }
  return gananciaDe(volumenDe(s), vols);
}
const esBucle = (s) => s.pedido.bucle ? { bucle: true } : {};
/** Las tomas elegidas se oyeron a su velocidad natural: el juego divide por la que usa hoy con el sonido de siempre */
const conBase = (s) => ({ ...esBucle(s), ...((s.hoy?.velocidad ?? 1) !== 1 ? { base: s.hoy.velocidad } : {}) });

const bancos = {};
/** Ambientes: el usuario aprobo todas las tomas y las quiere entrelazadas. Cada una se alarga a 14 s (es un bucle sin costura) y el juego las encadena con fundido largo */
const ALARGA = 14, PRESTA = { amb_alto_sello: ['amb_vado', 'amb_cumbres'], amb_claustro: ['amb_capilla', 'amb_cripta'] };
const esAmbiente = (id) => id.startsWith('amb_') || id === 'lluvia' || id === 'tormenta';
async function ponAmbiente(s) {
  const archivos = [];
  for (const o of opciones(s.id).filter((q) => q.cuenta === 'pago')) {
    const a = `${s.id}_${o.n}.mp3`, sal = path.join(DEST, a), sube = Math.min(volumenDe(s) - o.volumen, -1 - o.pico);
    if (!existsSync(sal)) {
      await corre('ffmpeg', ['-v', 'error', '-y', '-stream_loop', '3', '-i', path.join(ARTE, 'opciones', s.id, o.archivo), '-map_metadata', '-1', '-t', String(ALARGA), '-af', `volume=${sube.toFixed(2)}dB`, '-ar', '44100', '-ac', '2', '-b:a', '128k', sal]);
      plan.nuevos.push({ id: s.id, version: o.n, archivo: a });
    }
    archivos.push(a);
  }
  if (!archivos.length) return;
  bancos[s.id] = { archivos, modo: archivos.length > 1 ? 'azar' : 'uno', volumen: await volumenDeArchivos(s, archivos), bucle: true };
  plan.bancos.push(s.id);
}
/** Musica de los pueblos: las tomas de exploracion en una sola pista, con la elegida primero y el final fundido con el principio */
async function ponPueblo(s) {
  const l = opciones(s.id).filter((q) => q.cuenta === 'pago'), sal = path.join(DEST, 'bgm_pueblo.mp3'), F = 3;
  if (existsSync(sal) || l.length < 2) return;
  l.sort((a, b) => (b.n === D[s.id]?.opcion) - (a.n === D[s.id]?.opcion) || a.n - b.n);
  const e = [...l, l[0]], ent = e.flatMap((o) => ['-i', path.join(ARTE, 'opciones', s.id, o.archivo)]), nivel = e.map((o, i) => `[${i}]aresample=48000,volume=${Math.min(volumenDe(s) - o.volumen, -1 - o.pico).toFixed(2)}dB[t${i}]`);
  let ant = 't0'; const cruces = e.slice(1).map((_, i) => { const q = `[${ant}][t${i + 1}]acrossfade=d=${F}:c1=qsin:c2=qsin[x${i}]`; ant = `x${i}`; return q; });
  const largo = l.reduce((t, o) => t + o.duracion - F, 0);
  await corre('ffmpeg', ['-v', 'error', '-y', ...ent, '-filter_complex', [...nivel, ...cruces, `[${ant}]atrim=${F}:${(largo + F).toFixed(3)},asetpts=N/SR/TB[f]`].join(';'), '-map', '[f]', '-map_metadata', '-1', '-ac', '2', '-b:a', '160k', sal]);
  plan.nuevos.push({ id: s.id, archivo: 'bgm_pueblo.mp3', porque: 'música de los pueblos' });
}
for (const s of S) {
  if (esAmbiente(s.id)) { await ponAmbiente(s); continue; }
  if (s.id === 'mus_mundo') { await ponPueblo(s); continue; }
  const reg = D[s.id] ?? {}, mz = mezcla(s), d = mz ? 'mezcla' : dec(s), propio = s.hoy && !s.hoy.prestado && s.hoy.ruta.startsWith('assets/audio/');
  if (!['usar', 'se-va', 'mezcla'].includes(d)) continue;
  const ya = hecho[s.id] === firma(s);
  const pega = (porque) => plan.noSePuede.push({ id: s.id, nombre: s.nombre, porque });
  if (s.estado === 'reparto') { if (!ya && (d === 'usar' || d === 'mezcla')) pega('Es una prueba de voces: sirve para elegir a quién encargar las frases, no va al juego'); continue; }
  if (s.estado === 'cine') { if (!ya) pega('Va en el video de los finales, en el proyecto juramento-cinematicas'); continue; }
  if (s.tipo === 'musica') { if (!ya) pega('Es un boceto corto para elegir el aire: falta encargar la pieza entera'); continue; }
  // quien lo tenia prestado y se quiere quedar con el de siempre se lleva su propia copia
  if (propio && d === 'usar') for (const q of prestan(s).filter((x) => dec(x) === 'se-queda')) {
    const a = `sfx_${q.id}.wav`, ruta = path.join(DEST, a);
    if (!ya && !existsSync(ruta)) {
      copyFileSync(original(nombre(s)), ruta);
      plan.nuevos.push({ id: q.id, archivo: a, porque: `conserva el sonido de antes de «${s.nombre}»` });
    }
    if (existsSync(ruta) && !bancos[q.id]) {
      bancos[q.id] = { archivos: [a], modo: 'uno', volumen: 1, ...esBucle(q) };
      plan.bancos.push(q.id);
    }
  }
  if (d === 'se-va') {
    if (ya) continue;
    const usan = propio ? prestan(s).filter((q) => !['usar', 'se-va'].includes(dec(q))) : [];
    if (propio && !usan.length) {
      const a = nombre(s); guardaAntes(a);
      await corre('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', '0.05', path.join(DEST, a)]); plan.silenciados.push({ id: s.id, archivo: a });
    } else plan.codigo.push({ id: s.id, que: propio ? `quitar la llamada; el archivo sigue porque lo usan: ${usan.map((q) => q.nombre).join(', ')}` : 'quitar la llamada', donde: donde(s) });
    hecho[s.id] = firma(s); continue;
  }
  if (d === 'mezcla') {
    const v = Array.isArray(mz?.v) ? [...new Set(mz.v.map(String))] : [];
    if (!['azar', 'capas'].includes(mz?.modo) || v.length < 2) { if (!ya) pega('La mezcla necesita al menos dos versiones y modo azar o capas'); continue; }
    const archivos = v.map((_, i) => `sfx_${s.id}_${i + 1}.wav`);
    if (ya) {
      if (archivos.every((a) => existsSync(path.join(DEST, a)))) {
        bancos[s.id] = { archivos, modo: mz.modo, volumen: await volumenDeArchivos(s, archivos), ...conBase(s) };
        plan.bancos.push(s.id);
      }
      continue;
    }
    let fallo = false;
    const tomas = [];
    for (let i = 0; i < v.length; i++) {
      const x = v[i];
      if (x === 'hoy') {
        if (!s.hoy) { pega('No hay sonido de hoy para esa versión'); fallo = true; break; }
        tomas.push({ x, origen: rutaHoy(s), o: { volumen: s.hoy.volumen, pico: s.hoy.pico, velocidad: s.hoy.velocidad } });
      } else {
        const o = opciones(s.id).find((q) => String(q.n) === x);
        if (!o) { pega(`No encuentro la versión ${x}`); fallo = true; break; }
        if (o.cuenta !== 'pago') { pega(`Se hizo con la cuenta gratuita, que no da permiso para usarla en el juego. Repetirla con la de pago: unos ${s.pedido.texto?.length ?? s.coste} créditos`); fallo = true; break; }
        tomas.push({ x, origen: path.join(ARTE, 'opciones', s.id, o.archivo), o });
      }
    }
    if (fallo) continue;
    const rs = [];
    for (let i = 0; i < tomas.length; i++) {
      const t = tomas[i], a = archivos[i];
      try {
        const r = await pon(t.origen, a, s, t.o);
        rs.push(r);
        plan.nuevos.push({ id: s.id, version: t.x, ...r });
      } catch (e) {
        pega(`No se pudo convertir la versión ${t.x}: ${e.message}`);
        fallo = true;
        break;
      }
    }
    if (fallo || rs.length !== archivos.length) {
      for (const a of archivos) rmSync(path.join(DEST, a), { force: true });
      continue;
    }
    bancos[s.id] = { archivos, modo: mz.modo, volumen: gananciaDe(volumenDe(s), rs.map((r) => r.volumen)), ...conBase(s) };
    plan.bancos.push(s.id);
    hecho[s.id] = firma(s);
    continue;
  }
  // decision «usar»: un solo archivo, modo 'uno'
  const o = opciones(s.id).find((x) => x.n === reg.opcion);
  if (!o) { if (!ya) pega('No encuentro la opción elegida'); continue; }
  if (o.cuenta !== 'pago') { if (!ya) pega(`Se hizo con la cuenta gratuita, que no da permiso para usarla en el juego. Repetirla con la de pago: unos ${s.pedido.texto?.length ?? s.coste} créditos`); continue; }
  const a = propio ? nombre(s) : `sfx_${s.id}.wav`;
  if (ya) {
    if (existsSync(path.join(DEST, a))) {
      bancos[s.id] = { archivos: [a], modo: 'uno', volumen: await volumenDeArchivos(s, [a]), ...conBase(s) };
      plan.bancos.push(s.id);
    }
    continue;
  }
  const r = await pon(path.join(ARTE, 'opciones', s.id, o.archivo), a, s, o);
  (propio ? plan.cambiados : plan.nuevos).push({ id: s.id, opcion: o.n, ...r });
  bancos[s.id] = { archivos: [a], modo: 'uno', volumen: gananciaDe(volumenDe(s), [r.volumen]), ...conBase(s) };
  plan.bancos.push(s.id);
  hecho[s.id] = firma(s);
}

for (const [id, de] of Object.entries(PRESTA)) if (!bancos[id]) {
  const l = de.map((x) => bancos[x]).filter(Boolean);
  if (l.length) { bancos[id] = { archivos: l.flatMap((b) => b.archivos), modo: 'azar', volumen: Math.round(l.reduce((t, b) => t + b.volumen, 0) / l.length * 100) / 100, bucle: true }; plan.bancos.push(id); }
}
// El banco que lee el juego: en ensayo dentro de la copia; en el juego, guardando el anterior.
mkdirSync(path.dirname(BANCOS_TS), { recursive: true });
if (REAL && existsSync(BANCOS_TS)) {
  copia ??= path.join(ANTES, plan.fecha.replace(/[:.]/g, '-')); mkdirSync(copia, { recursive: true });
  copyFileSync(BANCOS_TS, path.join(copia, 'bancosSonido.ts'));
}
const lineas = Object.entries(bancos).map(([id, b]) => `  ${id}: ${JSON.stringify(b)}`);
writeFileSync(BANCOS_TS, `// Generado por tools/sonido/aplica.mjs desde decisiones.json. No editar a mano.\nexport const BANCOS: Record<string,{archivos:string[]; modo:'uno'|'azar'|'capas'; volumen:number; bucle?:boolean; base?:number}> = {\n${lineas.join(',\n')}${lineas.length ? '\n' : ''}};\n`);

const PLAN = path.join(REAL ? ARTE : COPIA, 'plan.json');
escribeJson(PLAN, plan); escribeJson(HECHO, hecho);
console.log(`${REAL ? 'APLICADO AL JUEGO' : 'Ensayo sobre una copia'}: ${DEST}\ncambiados ${plan.cambiados.length}, nuevos ${plan.nuevos.length}, en silencio ${plan.silenciados.length}, banco ${Object.keys(bancos).length}, por tocar en el código ${plan.codigo.length}, no se puede ${plan.noSePuede.length}\nDetalle: ${PLAN}\nBanco: ${BANCOS_TS}`);
if (copia) console.log(`Los de antes: ${copia}`);
if (REAL) console.log('Vuelve a medir el inventario: node tools/sonido/inventario.mjs');
