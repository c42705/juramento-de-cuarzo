// Genera dist/web listo para hosting estatico SIN tocar assets/ ni arte/.
// Uso: node tools/publica.mjs
// - Solo copia lo que el juego carga de verdad (lista los no usados sin borrarlos)
// - PNG -> WebP sin perdida (pixel art/sprites/atlas/iconos/texturas) o calidad 90 con alfa sin perdida (pinturas)
// - WAV -> MP3 V2 si decodeAudioData conserva duracion/inicio (<=30 ms); loops o fallos quedan en WAV; MP3 existentes intactos
// - esbuild minificado (sin sourcemap, drop debugger), CSS minificado, nombres con huella y tabla inyectada en rutaAsset()
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { indice } from './contenido/indice.mjs';

const R = path.resolve(import.meta.dirname, '..');
const ASSETS = path.join(R, 'assets');
const WEB = path.join(R, 'dist', 'web');
const TMP = path.join(R, '.pruebas', '_publica_tmp');
const rel = (p) => path.relative(R, p).split(path.sep).join('/');
const hash8 = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const relAssets = (p) => path.relative(R, p).split(path.sep).join('/');
const sumSize = (list) => list.reduce((a, p) => a + (fs.statSync(p).isFile() ? fs.statSync(p).size : 0), 0);

indice();
const t0 = Date.now();
const allAssets = walk(ASSETS).map(relAssets).sort();
const exist = new Set(allAssets);

// ---------------------------------------------------------------------------
// 1. Que assets carga de verdad el juego
// ---------------------------------------------------------------------------
const texts = [];
for (const base of ['src', 'estilos', 'contenido']) {
  for (const f of walk(path.join(R, base))) {
    if (/\.(ts|css|json|html)$/.test(f)) texts.push(fs.readFileSync(f, 'utf8'));
  }
}
texts.push(fs.readFileSync(path.join(R, 'index.html'), 'utf8'));
const allText = texts.join('\n');
const used = new Set();
const missingRefs = new Set();
const add = (p) => { if (exist.has(p)) used.add(p); else if (p.startsWith('assets/')) missingRefs.add(p); };
for (const m of allText.matchAll(/assets\/[A-Za-z0-9_./-]+\.(?:png|webp|jpe?g|wav|mp3|mp4|ttf|txt|json|bin|gif|ogg)/g)) add(m[0]);
for (const m of allText.matchAll(/["'`]([A-Za-z0-9_-]+\.(?:wav|mp3))["'`]/g)) add('assets/audio/' + m[1]);

// Familias con ruta armada en tiempo de ejecucion: ante la duda, se incluye la familia entera.
const FAMILIAS = [
  /^assets\/sela\//,                          // cuerpo_${armor}_a/b y arma_${weapon}
  /^assets\/jefes\//,                         // ${kind}_f${forma}.webp, bichos y subjefes
  /^assets\/ui\/logos\//,                     // BASE + logos de zona/dano/anuncios
  /^assets\/ui\/atb\/icon_[^/]+\.png$/,       // icon_${sid}.png
  /^assets\/ui\/estilos\//,                   // ${e.id}.webp
  /^assets\/ui\/estados\//,                   // iconos de estado
  /^assets\/ui\/menus\/zonas\/[^/]+\.jpg$/,   // ${targetZone}.jpg
  /^assets\/ui\/menus\/talla\//,              // titulos/elementos de menus
  /^assets\/ui\/menus\/[^/]+\.png$/,          // a_${accesorio}.png y mercader.png
  /^assets\/ui\/moneda(?:_grande|_monton)?\.png$/,
  /^assets\/audio\/vo_ending_[^/]+\.mp3$/,    // vo_${endingId}.mp3
];
for (const p of allAssets) {
  if (used.has(p)) continue;
  if (FAMILIAS.some((re) => re.test(p))) used.add(p);
}
// Mundo: las rutas de Scenery se arman desde estas tablas reales (COLOR_MAPS/NORMAL_MAPS/biomas.json/pieles.json)
{
  const COLOR_MAPS = ['adoquin', 'tierra', 'hierba', 'losa', 'hojarasca', 'teja', 'muro', 'madera', 'yeso', 'roca', 'piedra', 'barril', 'caja', 'farol', 'helecho', 'pino', 'hoja', 'mata'];
  const NORMAL_MAPS = ['adoquin', 'tierra', 'hierba', 'losa', 'hojarasca', 'teja', 'muro', 'madera', 'roca', 'piedra', 'barril', 'caja', 'farol'];
  for (const n of COLOR_MAPS) add(`assets/world/${n}.webp`);
  for (const n of NORMAL_MAPS) add(`assets/world/${n}_n.webp`);
  for (const f of ['interior.png', 'interior_luz.png', 'modelos.json', 'modelos.bin', 'biomas/biomas.json', 'pieles/pieles.json']) add(`assets/world/${f}`);
  const tb = JSON.parse(fs.readFileSync(path.join(R, 'assets/world/biomas/biomas.json'), 'utf8'));
  for (const id of ['a', 'b', 'c']) for (const n of Object.keys(tb)) add(`assets/world/biomas/${id}/${n}.png`);
  const pp = JSON.parse(fs.readFileSync(path.join(R, 'assets/world/pieles/pieles.json'), 'utf8'));
  for (const [id, v] of Object.entries(pp)) {
    const names = COLOR_MAPS.filter((n) => !(v.sprites && (n === 'pino' || n === 'hoja')));
    if (v.sprites) names.push(...Object.keys(v.sprites)); else names.push(...NORMAL_MAPS.map((n) => n + '_n'));
    names.push('sima', 'corteza');
    for (const n of names) add(`assets/world/pieles/${id}/${n}.png`);
  }
}
// licencia de fuentes: se conserva aunque no la pide ninguna etiqueta
if (exist.has('assets/fonts/OFL.txt')) used.add('assets/fonts/OFL.txt');

// Sprites heredados que siguen nombrados en contenido/enemigos.json (spritePath) o SPRITE_BOTTOM_PAD (comun.ts), pero ningun enemigo dibuja (todos usan creaRig o creaBicho).
for (const p of [
  'assets/sprites/boss_centinela.png',
  'assets/sprites/boss_centinela_awakened.png',
  'assets/sprites/boss_maren.png',
  'assets/sprites/boss_maren_awakened.png',
  'assets/sprites/boss_rey_ciego.png',
  'assets/sprites/boss_rey_ciego_awakened.png',
  'assets/sprites/enemy_acolito.png',
  'assets/sprites/enemy_errante.png',
  'assets/sprites/enemy_sabueso.png',
]) {
  used.delete(p);
}

// Datos de los bancos de sonido (bucles y capas con sincronia fina)
const bancosTxt = fs.readFileSync(path.join(R, 'src/data/bancosSonido.ts'), 'utf8');
const bancos = [];
for (const m of bancosTxt.matchAll(/(\w+): (\{[^\n]+\})/g)) {
  try { bancos.push([m[1], JSON.parse(m[2])]); } catch { /* linea no JSON */ }
}
const enBucle = new Set(), enCapas = new Set();
for (const [id, b] of bancos) {
  for (const a of b.archivos ?? []) {
    const p = a.startsWith('assets/') ? a : 'assets/audio/' + a;
    if (b.bucle) enBucle.add(p);
    if (b.modo === 'capas') enCapas.add(p);
  }
}
for (const p of used) if (/^assets\/audio\/(?:amb_|lluvia_|tormenta_)/.test(p)) enBucle.add(p);

const unused = allAssets.filter((p) => !used.has(p));
const usedList = [...used].sort();

// ---------------------------------------------------------------------------
// 2/3/4. Conversion y copia con huella
// ---------------------------------------------------------------------------
fs.rmSync(WEB, { recursive: true, force: true });
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(WEB, { recursive: true });
fs.mkdirSync(TMP, { recursive: true });
const mapa = new Map();          // ruta original -> ruta publicada con huella
const escrito = new Map();       // ruta publicada -> bytes (para no reescribir)
const nombreConHuella = (relPath, huella, extForzada) => {
  const ext = extForzada ?? path.extname(relPath).slice(1);
  const base = relPath.slice(0, relPath.length - path.extname(relPath).length);
  return `${base}.${huella}.${ext}`;
};
const guardar = (relPath, buf) => {
  const abs = path.join(WEB, relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, buf);
  escrito.set(relPath, buf.length);
};

const informe = {
  fecha: new Date().toISOString(),
  assetsOriginales: { archivos: allAssets.length, bytes: sumSize(allAssets.map((p) => path.join(R, p))) },
  usados: { archivos: usedList.length, bytes: sumSize(usedList.map((p) => path.join(R, p))) },
  noUsados: unused.map((p) => ({ ruta: p, bytes: fs.statSync(path.join(R, p)).size })),
  referenciasAusentes: [...missingRefs].sort(),
  imagenes: { sinPerdida: 0, pinturas: 0, conservaPng: [], fallos: [], bytesAntes: 0, bytesDespues: 0 },
  audio: { mp3Copiados: 0, mp3Bytes: 0, wavConvertidos: 0, wavBytesAntes: 0, wavBytesDespues: 0, wavConservados: [], maxDurMs: 0, maxInicioMs: 0, detalleFallos: [] },
  codigo: {}, css: {}, rutas: {},
};

// --- Imagenes PNG en un solo lote Python/PIL (varios procesos en paralelo) ---
const PY_CONV = String.raw`
import sys, os, json
from PIL import Image
jobs = json.load(sys.stdin)
res = []
for j in jobs:
    i, src, tmp, mode = j['i'], j['src'], j['tmp'], j['mode']
    crop_div = j.get('cropTopDiv')
    try:
        im = Image.open(src)
        n = getattr(im, 'n_frames', 1)
        if n > 1:
            res.append({'i': i, 'ok': True, 'keep': True, 'reason': 'animado'})
            continue
        im.load()
        has_alpha = ('A' in im.getbands()) or ('transparency' in im.info)
        img = im.convert('RGBA') if has_alpha else im.convert('RGB')
        if crop_div:
            img = img.crop((0, 0, img.width, img.height // crop_div))
        if mode == 'll':
            img.save(tmp, 'WEBP', lossless=True, exact=True, method=4)
        else:
            kw = dict(quality=90, method=6)
            if has_alpha:
                kw['alpha_quality'] = 100
            img.save(tmp, 'WEBP', **kw)
        if os.path.getsize(tmp) >= os.path.getsize(src):
            os.remove(tmp)
            res.append({'i': i, 'ok': True, 'keep': True, 'reason': 'webp mayor'})
            continue
        if mode == 'll':
            out = Image.open(tmp)
            out.load()
            if out.size != img.size or out.convert(img.mode).tobytes() != img.tobytes():
                os.remove(tmp)
                res.append({'i': i, 'ok': True, 'keep': True, 'reason': 'no identico'})
                continue
        res.append({'i': i, 'ok': True, 'keep': False, 'size': os.path.getsize(tmp)})
    except Exception as e:
        try: os.remove(tmp)
        except Exception: pass
        res.append({'i': i, 'ok': False, 'keep': True, 'error': str(e)[:180]})
print(json.dumps(res))
`;
// Hojas de Sela usadas unicamente por .insp-sela-sprite (vista previa del menu de equipo):
// la animacion CSS solo muestra la fila superior (4 cuadros, 1/8 de la altura).
const SOLO_FILA_SUPERIOR = new Set([
  'assets/sprites/sela_walk.png',
  'assets/sprites/sela_rags.png',
  'assets/sprites/sela_sentinel.png',
  'assets/sprites/sela_frost.png',
  'assets/sprites/sela_royal.png',
]);
// Pinturas grandes (retratos, fondos, finales, titulo y logotipos/emblemas pintados): q90 con alfa sin perdida.
// El resto (pixel art, sprites, atlas, iconos y texturas) va sin perdida y se verifica pixel a pixel.
const esPintura = (p) => /^assets\/ui\/logos\//.test(p) || /(?:^|\/)(?:portrait_[^/]+|sela_portrait|ending_[^/]+|title_[^/]+|logo_sin_fondo)\.png$/i.test(p);
const pngList = usedList.filter((p) => /\.png$/i.test(p));
const pngJobs = pngList.map((p, i) => ({
  i, src: path.join(R, p), tmp: path.join(TMP, `png_${i}.webp`),
  mode: esPintura(p) ? 'q90' : 'll',
  ...(SOLO_FILA_SUPERIOR.has(p) ? { cropTopDiv: 8 } : {}),
}));
const lanzaPy = (jobs) => new Promise((resolve, reject) => {
  const ch = spawn('python3', ['-I', '-c', PY_CONV], { stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '', err = '';
  ch.stdout.on('data', (d) => (out += d));
  ch.stderr.on('data', (d) => (err += d));
  ch.on('error', reject);
  ch.on('close', (code) => {
    if (code !== 0) reject(new Error('python PIL fallo: ' + err.slice(0, 300)));
    else { try { resolve(JSON.parse(out)); } catch (e) { reject(new Error('salida PIL invalida: ' + out.slice(0, 200))); } }
  });
  ch.stdin.end(JSON.stringify(jobs));
});
const N_PY = Math.min(4, Math.max(1, (await import('node:os')).cpus().length - 1));
const pngRes = new Array(pngJobs.length);
if (pngJobs.length) {
  const chunks = Array.from({ length: N_PY }, () => []);
  pngJobs.forEach((j, k) => chunks[k % N_PY].push(j));
  const resultados = await Promise.all(chunks.filter((c) => c.length).map((c) => lanzaPy(c)));
  for (const arr of resultados) for (const r of arr) pngRes[r.i] = r;
}
for (const [i, p] of pngList.entries()) {
  const r = pngRes[i];
  const srcAbs = path.join(R, p);
  const origSize = fs.statSync(srcAbs).size;
  informe.imagenes.bytesAntes += origSize;
  const pintura = esPintura(p);
  let nuevo;
  if (!r || !r.ok) {
    informe.imagenes.fallos.push({ ruta: p, error: r?.error ?? 'sin resultado' });
    const buf = fs.readFileSync(srcAbs);
    nuevo = nombreConHuella(p, hash8(buf), 'png');
    guardar(nuevo, buf);
  } else if (r.keep) {
    informe.imagenes.conservaPng.push({ ruta: p, motivo: r.reason, bytes: origSize });
    const buf = fs.readFileSync(srcAbs);
    nuevo = nombreConHuella(p, hash8(buf), 'png');
    guardar(nuevo, buf);
  } else {
    const tmp = pngJobs[i].tmp;
    const buf = fs.readFileSync(tmp);
    nuevo = nombreConHuella(p, hash8(buf), 'webp');
    guardar(nuevo, buf);
    fs.rmSync(tmp, { force: true });
    if (pintura) informe.imagenes.pinturas++;
    else informe.imagenes.sinPerdida++;
  }
  informe.imagenes.bytesDespues += escrito.get(nuevo);
  mapa.set(p, nuevo);
}

// --- Audio: WAV -> MP3 V2 verificado (decodeAudioData), sin tocar los MP3 existentes ---
function datosWav(abs) {
  const b = fs.readFileSync(abs);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') return null;
  let off = 12, fmt = null, dataOff = 0, dataLen = 0;
  while (off + 8 <= b.length) {
    const id = b.toString('ascii', off, off + 4), len = b.readUInt32LE(off + 4);
    if (id === 'fmt ') fmt = { format: b.readUInt16LE(off + 8), ch: b.readUInt16LE(off + 10), sr: b.readUInt32LE(off + 12), bits: b.readUInt16LE(off + 22) };
    if (id === 'data') { dataOff = off + 8; dataLen = Math.min(len, b.length - dataOff); break; }
    off += 8 + len + (len & 1);
  }
  if (!fmt || !dataLen || fmt.format !== 1 || fmt.bits !== 16) return null;
  const dur = dataLen / (fmt.ch * 2 * fmt.sr);
  let pico = 0;
  for (let i = 0; i < dataLen; i += 2) { const v = Math.abs(b.readInt16LE(dataOff + i)); if (v > pico) pico = v; }
  let inicio = 0;
  const umbral = Math.max(16, pico * 0.02);
  for (let i = 0; i < dataLen; i += 2) if (Math.abs(b.readInt16LE(dataOff + i)) > umbral) { inicio = i / (fmt.ch * 2 * fmt.sr); break; }
  return { dur, sr: fmt.sr, inicio, bytes: b.length };
}
const ejecuta = (cmd, args) => new Promise((resolve) => {
  const ch = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  const out = []; let err = '';
  ch.stdout.on('data', (d) => out.push(d));
  ch.stderr.on('data', (d) => (err += d));
  ch.on('close', (code) => resolve({ code, out: Buffer.concat(out), err }));
  ch.on('error', (e) => resolve({ code: -1, out: Buffer.alloc(0), err: String(e) }));
});
const medirMp3 = async (absMp3, wav) => {
  const r = await ejecuta('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', absMp3, '-f', 's16le', '-ac', '1', '-ar', String(wav.sr), '-']);
  if (r.code !== 0) return null;
  const pcm = r.out, dur = pcm.length / 2 / wav.sr;
  let pico = 0;
  for (let i = 0; i + 1 < pcm.length; i += 2) { const v = Math.abs(pcm.readInt16LE(i)); if (v > pico) pico = v; }
  const umbral = Math.max(16, pico * 0.02);
  let inicio = 0;
  for (let i = 0; i + 1 < pcm.length; i += 2) if (Math.abs(pcm.readInt16LE(i)) > umbral) { inicio = i / 2 / wav.sr; break; }
  return { dur, inicio };
};
const audioList = usedList.filter((p) => /^assets\/audio\//.test(p));
const wavList = audioList.filter((p) => /\.wav$/i.test(p));
const mp3List = audioList.filter((p) => /\.mp3$/i.test(p));
for (const p of mp3List) {
  const buf = fs.readFileSync(path.join(R, p));
  const nuevo = nombreConHuella(p, hash8(buf), 'mp3');
  guardar(nuevo, buf);
  mapa.set(p, nuevo);
  informe.audio.mp3Copiados++;
  informe.audio.mp3Bytes += buf.length;
}
let idxWav = 0;
const procesoWav = async () => {
  while (idxWav < wavList.length) {
    const p = wavList[idxWav++];
    const srcAbs = path.join(R, p);
    const wav = datosWav(srcAbs);
    const origSize = fs.statSync(srcAbs).size;
    const tmpMp3 = path.join(TMP, `a_${p.replace(/[^a-z0-9]/gi, '_')}.mp3`);
    let usarMp3 = false, motivo = '', durDif = 0, iniDif = 0;
    if (!wav) motivo = 'wav no PCM16';
    else if (enBucle.has(p)) motivo = 'bucle';
    else {
      const enc = await ejecuta('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', srcAbs, '-map_metadata', '-1', '-map_chapters', '-1', '-c:a', 'libmp3lame', '-q:a', '2', tmpMp3]);
      if (enc.code !== 0 || !fs.existsSync(tmpMp3)) motivo = 'ffmpeg';
      else {
        const m = await medirMp3(tmpMp3, wav);
        if (!m) motivo = 'decode';
        else {
          durDif = Math.abs(m.dur - wav.dur) * 1000;
          iniDif = Math.abs(m.inicio - wav.inicio) * 1000;
          if (durDif > 30 || iniDif > 30) motivo = `diferencia ${durDif.toFixed(1)}/${iniDif.toFixed(1)} ms`;
          else if (fs.statSync(tmpMp3).size >= origSize) motivo = 'mp3 mayor';
          else { usarMp3 = true; informe.audio.maxDurMs = Math.max(informe.audio.maxDurMs, durDif); informe.audio.maxInicioMs = Math.max(informe.audio.maxInicioMs, iniDif); }
        }
      }
    }
    let nuevo;
    if (usarMp3) {
      const buf = fs.readFileSync(tmpMp3);
      nuevo = nombreConHuella(p, hash8(buf), 'mp3');
      guardar(nuevo, buf);
      fs.rmSync(tmpMp3, { force: true });
      informe.audio.wavConvertidos++;
      informe.audio.wavBytesAntes += origSize;
      informe.audio.wavBytesDespues += buf.length;
    } else {
      if (fs.existsSync(tmpMp3)) fs.rmSync(tmpMp3, { force: true });
      const buf = fs.readFileSync(srcAbs);
      nuevo = nombreConHuella(p, hash8(buf), 'wav');
      guardar(nuevo, buf);
      informe.audio.wavConservados.push({ ruta: p, motivo, bytes: origSize });
      informe.audio.wavBytesAntes += origSize;
      informe.audio.wavBytesDespues += buf.length;
    }
    mapa.set(p, nuevo);
  }
};
await Promise.all(Array.from({ length: Math.min(8, Math.max(1, wavList.length)) }, procesoWav));

// --- Resto de assets (jpeg, webp, mp4, ttf, bin, txt) y JSON con rutas reescritas ---
const reemplazaRutas = (texto, mapaActual = mapa) => {
  const pares = [...mapaActual.entries()].sort((a, b) => b[0].length - a[0].length);
  let s = texto;
  for (const [a, b] of pares) if (s.includes(a)) s = s.split(a).join(b);
  return s;
};
const reescribeJson = (obj, mapaActual) => {
  if (typeof obj === 'string') return mapaActual.get(obj) ?? reemplazaRutas(obj, mapaActual);
  if (Array.isArray(obj)) return obj.map((v) => reescribeJson(v, mapaActual));
  if (obj && typeof obj === 'object') {
    const o = {};
    for (const [k, v] of Object.entries(obj)) o[k] = reescribeJson(v, mapaActual);
    return o;
  }
  return obj;
};
const otros = usedList.filter((p) => !/\.(png|wav|mp3|json)$/i.test(p));
for (const p of otros) {
  const buf = fs.readFileSync(path.join(R, p));
  const nuevo = nombreConHuella(p, hash8(buf));
  guardar(nuevo, buf);
  mapa.set(p, nuevo);
}
const jsons = usedList.filter((p) => /\.json$/i.test(p));
for (const p of jsons) {
  const original = fs.readFileSync(path.join(R, p), 'utf8');
  let texto = original;
  try { texto = JSON.stringify(reescribeJson(JSON.parse(original), mapa)); } catch { texto = reemplazaRutas(original); }
  const buf = Buffer.from(texto, 'utf8');
  const nuevo = nombreConHuella(p, hash8(buf));
  guardar(nuevo, buf);
  mapa.set(p, nuevo);
}

// ---------------------------------------------------------------------------
// 4. Codigo: esbuild minificado, sourcemap fuera, drop debugger, metafile
// ---------------------------------------------------------------------------
const pluginRutas = {
  name: 'rutas-assets',
  setup(build) {
    build.onLoad({ filter: /\.(ts|json)$/ }, (args) => {
      const abs = path.resolve(args.path);
      if (!abs.startsWith(path.join(R, 'src') + path.sep) && !abs.startsWith(path.join(R, 'contenido') + path.sep)) return null;
      const ext = path.extname(abs).slice(1);
      const texto = reemplazaRutas(fs.readFileSync(abs, 'utf8'));
      return { contents: texto, loader: ext === 'json' ? 'json' : 'ts' };
    });
  },
};
const build = await esbuild.build({
  entryPoints: [path.join(R, 'src/main.ts')],
  bundle: true, format: 'esm', target: 'es2022', outfile: path.join(WEB, 'dist/bundle.js'),
  write: false, minify: true, sourcemap: false, drop: ['debugger'], legalComments: 'none',
  define: { __RUTAS_ASSETS__: JSON.stringify(Object.fromEntries(mapa)) },
  metafile: true, treeShaking: true, logLevel: 'silent', plugins: [pluginRutas],
});
const jsBuf = build.outputFiles[0].contents;
const jsHash = hash8(jsBuf);
const jsRel = `dist/bundle.${jsHash}.js`;
guardar(jsRel, Buffer.from(jsBuf));
const salidaMeta = Object.values(build.metafile.outputs)[0];
const modulos = Object.entries(salidaMeta.inputs)
  .map(([m, v]) => ({ modulo: rel(path.resolve(R, m)), bytes: v.bytesInOutput }))
  .sort((a, b) => b.bytes - a.bytes);
informe.codigo = {
  js: jsRel, bytes: jsBuf.length,
  bundleAnteriorBytes: fs.existsSync(path.join(R, 'dist/bundle.js')) ? fs.statSync(path.join(R, 'dist/bundle.js')).size : null,
  modulos,
  modulosTop: modulos.slice(0, 15),
  division: 'un solo chunk ESM: no hay import() dinamico; three queda incluido y tree-shaken por esbuild',
};

// ---------------------------------------------------------------------------
// 5/6. CSS minificado y HTML con rutas nuevas + huella
// ---------------------------------------------------------------------------
const htmlOriginal = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
const cssLinks = [...htmlOriginal.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].map((m) => m[1]);
let html = htmlOriginal;
let cssBytesAntes = 0, cssBytesDespues = 0;
const cssSalida = [];
for (const href of cssLinks) {
  const abs = path.join(R, href);
  const original = fs.readFileSync(abs, 'utf8');
  cssBytesAntes += Buffer.byteLength(original);
  const conRutas = original.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g, (todo, q, val) => {
    const v = val.trim();
    let nuevo = null;
    if (v.startsWith('../assets/')) {
      const m = mapa.get(v.slice(3));
      if (m) nuevo = `../${m}`;
    } else if (v.startsWith('assets/')) {
      nuevo = mapa.get(v) ?? null;
    }
    return nuevo ? `url(${q}${nuevo}${q})` : todo;
  });
  let cssParaMin = conRutas;
  if (href === 'estilos/menu.css') {
    const reSprite = /(\.insp-sela-sprite\s*\{[^}]*?)background-size:\s*400%\s+800%;/;
    if (!reSprite.test(cssParaMin)) throw new Error('no se encontro background-size: 400% 800% en .insp-sela-sprite');
    cssParaMin = cssParaMin.replace(reSprite, '$1background-size: 400% 100%;');
  }
  const min = await esbuild.transform(cssParaMin, { loader: 'css', minify: true, legalComments: 'none' });
  const buf = Buffer.from(min.code);
  cssBytesDespues += buf.length;
  const dir = path.dirname(href), base = path.basename(href, '.css');
  const relCss = `${dir}/${base}.${hash8(buf)}.css`;
  guardar(relCss, buf);
  html = html.split(`href="${href}"`).join(`href="${relCss}"`);
  cssSalida.push({ original: href, salida: relCss, bytesAntes: Buffer.byteLength(original), bytesDespues: buf.length });
}
informe.css = { archivos: cssSalida, bytesAntes: cssBytesAntes, bytesDespues: cssBytesDespues };
html = html.replace(/(<script\s+type="module"\s+src=")([^"]+)"/, `$1${jsRel}"`);
html = reemplazaRutas(html);
if (!/<link[^>]+rel=["']icon["']/.test(html)) html = html.replace('</head>', '  <link rel="icon" href="data:,">\n</head>');
guardar('index.html', Buffer.from(html));
fs.copyFileSync(path.join(R, 'LICENSES.txt'), path.join(WEB, 'LICENSES.txt'));

// Comprobacion: todas las rutas del mapa existen en dist/web
const faltanSalida = [...mapa.values()].filter((v) => !fs.existsSync(path.join(WEB, v)));
if (faltanSalida.length) throw new Error('faltan en dist/web: ' + faltanSalida.slice(0, 5).join(', '));

// ---------------------------------------------------------------------------
// Informe
// ---------------------------------------------------------------------------
const totalWebBytes = sumSize(walk(WEB));
informe.totalWeb = { archivos: walk(WEB).length, bytes: totalWebBytes };
informe.rutas = {
  tablaEntradas: mapa.size,
  ejemplo: [...mapa.entries()].slice(0, 5).map(([a, b]) => `${a} -> ${b}`),
  css: cssLinks.length, htmlReescrito: true, jsonReescritos: jsons.length,
  rutasDinamicas: 'rutaAsset() en src/systems/rutas.ts con __RUTAS_ASSETS__ inyectado por build',
};
fs.mkdirSync(path.join(R, 'dist'), { recursive: true });
fs.writeFileSync(path.join(R, 'dist/publica-informe.json'), JSON.stringify(informe, null, 2));
fs.rmSync(TMP, { recursive: true, force: true });

const mb = (n) => (n / 1e6).toFixed(2) + ' MB';
console.log(`dist/web: ${informe.totalWeb.archivos} archivos, ${mb(totalWebBytes)} · antes assets ${mb(informe.assetsOriginales.bytes)} (${allAssets.length} archivos)`);
console.log(`usados: ${usedList.length} (${mb(informe.usados.bytes)}) · no usados: ${unused.length} (${mb(sumSize(unused.map((p) => path.join(R, p))))})`);
console.log(`imagenes: ${informe.imagenes.sinPerdida} WebP sin perdida (identicas), ${informe.imagenes.pinturas} pinturas q90, ${informe.imagenes.conservaPng.length} PNG conservados · ${mb(informe.imagenes.bytesAntes)} -> ${mb(informe.imagenes.bytesDespues)}`);
console.log(`audio: ${informe.audio.mp3Copiados} MP3 intactos (${mb(informe.audio.mp3Bytes)}), ${informe.audio.wavConvertidos} WAV->MP3 V2 (${mb(informe.audio.wavBytesAntes)} -> ${mb(informe.audio.wavBytesDespues)}), ${informe.audio.wavConservados.length} WAV conservados · max dur/ini ${informe.audio.maxDurMs.toFixed(1)}/${informe.audio.maxInicioMs.toFixed(1)} ms`);
console.log(`codigo: ${jsRel} ${mb(jsBuf.length)} (antes ${informe.codigo.bundleAnteriorBytes ? mb(informe.codigo.bundleAnteriorBytes) : '?'}) · CSS ${mb(cssBytesAntes)} -> ${mb(cssBytesDespues)}`);
console.log('no usados:'); for (const u of informe.noUsados) console.log(`  - ${u.ruta} (${u.bytes} B)`);
if (missingRefs.size) console.log('referencias ausentes (ya faltaban):', [...missingRefs].join(', '));
if (informe.imagenes.fallos.length) console.log('fallos de imagen:', JSON.stringify(informe.imagenes.fallos.slice(0, 5)));
if (informe.imagenes.conservaPng.length) console.log('PNG conservados:', informe.imagenes.conservaPng.map((x) => `${x.ruta} (${x.motivo})`).slice(0, 8).join(', '));
if (informe.audio.wavConservados.length) console.log('WAV conservados:', informe.audio.wavConservados.slice(0, 8).map((x) => `${x.ruta} (${x.motivo})`).join(', '));
console.log('modulos top (bytes en bundle):'); for (const m of informe.codigo.modulosTop) console.log(`  ${String(m.bytes).padStart(8)}  ${m.modulo}`);
console.log(`informe completo: dist/publica-informe.json · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
