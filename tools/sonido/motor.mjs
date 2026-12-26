// Lo comun de las herramientas de sonido: rutas, medir y recortar con ffmpeg, pedir a ElevenLabs y apuntar el gasto.
// Las claves se leen de ~/.config/juramento/elevenlabs.env y solo viajan a api.elevenlabs.io. Nunca salen en un mensaje ni en un archivo.
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync, openSync, fsyncSync, closeSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const corre = promisify(execFile);
export const RAIZ = process.env.SONIDO_RAIZ ?? path.resolve(import.meta.dirname, '../..');
export const CINE = path.resolve(import.meta.dirname, '../../../juramento-cinematicas');
export const ARTE = process.env.SONIDO_ARTE ?? path.join(RAIZ, 'arte/sonido');
export const VERSIONES = 3;
/** Creditos por segundo (por letra en las voces), medidos en la cabecera character-cost. La documentacion oficial dice 40 por segundo de efecto */
export const COSTE = { efecto: 10, musica: 37.5, voz: 1 };
export const MODELO = { efecto: 'eleven_text_to_sound_v3', voz: 'eleven_v4', musica: 'music_v2_5' };
const API = 'https://api.elevenlabs.io', CLAVES = path.join(os.homedir(), '.config/juramento/elevenlabs.env'), NOMBRE = { pago: 'ELEVENLABS_PAGO', gratis: 'ELEVENLABS_GRATIS' };

export const leeJson = (f, si = null) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : si);
/** Escritura atomica: o queda el archivo viejo o el nuevo, nunca medio */
export function escribeJson(f, dato) {
  mkdirSync(path.dirname(f), { recursive: true });
  const t = `${f}.${process.pid}.tmp`, d = openSync(t, 'w');
  try { writeFileSync(d, JSON.stringify(dato, null, 1) + '\n'); fsyncSync(d); } finally { closeSync(d); }
  renameSync(t, f);
}

// ---------- medir y recortar ----------
const ff = (...a) => corre('ffmpeg', ['-hide_banner', '-nostats', '-y', ...a], { maxBuffer: 64e6 });
/** duracion (s), volumen percibido (LUFS) y pico (dB). «corto»: el momento mas fuerte, contando que un sonido breve se percibe mas flojo. «largo»: la media */
export async function mide(archivo, clase = 'corto') {
  const { stderr } = await ff('-i', archivo, '-af', 'adelay=400:all=1,apad=pad_dur=0.5,ebur128=peak=true:framelog=info', '-f', 'null', '-');
  const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(stderr), { stdout } = await corre('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', archivo]);
  const M = [...stderr.matchAll(/ M:\s*(-?[\d.]+)/g)].map((m) => +m[1]), I = +(/\n\s+I:\s+(-?[\d.]+) LUFS/.exec(stderr)?.[1] ?? -70), pico = /Peak:\s+(-?[\d.]+|-inf)/.exec(stderr)?.[1];
  const volumen = clase === 'largo' && I > -69 ? I : Math.max(-120, ...M);
  return { duracion: +(+stdout || (d ? d[1] * 3600 + d[2] * 60 + +d[3] : 0)).toFixed(3), volumen: +volumen.toFixed(1), pico: pico === '-inf' || pico === undefined ? -120 : +pico };
}
/** Deja un crudo listo: quita silencios, sube el pico a -1,5 dB y suaviza los bordes. Un bucle se cose por los extremos para que no se note la vuelta */
export async function limpia(crudo, limpio, { bucle, voz, musica, tope }) {
  const p = await mide(crudo);
  if (p.pico < -50) throw new Error('ElevenLabs devolvió silencio');
  const v = `volume=${Math.min(40, -1.5 - p.pico).toFixed(2)}dB`, corta = (db, aire) => `silenceremove=start_periods=1:start_threshold=${db}dB:start_silence=${aire}`, wav = ['-c:a', 'pcm_s16le', '-ar', '44100'];
  if (musica) return void (await ff('-i', crudo, '-af', v, '-ar', '44100', '-b:a', '160k', limpio));
  if (tope) { // un tic: solo el instante mas fuerte
    const { stdout: d } = await corre('ffmpeg', ['-v', 'error', '-i', crudo, '-af', v, '-ac', '1', '-ar', '44100', '-f', 's16le', '-'], { encoding: 'buffer', maxBuffer: 64e6 }), x = new Int16Array(d.buffer, d.byteOffset, d.length >> 1);
    let m = 0; for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > Math.abs(x[m])) m = i;
    const de = Math.max(0, m / 44100 - 0.008);
    return void (await ff('-i', crudo, '-ac', '1', '-af', `${v},atrim=${de.toFixed(4)}:${(de + tope).toFixed(4)},asetpts=PTS-STARTPTS,afade=t=in:d=0.002,afade=t=out:st=${(tope * 0.35).toFixed(3)}:d=${(tope * 0.65).toFixed(3)}`, ...wav, limpio));
  }
  if (bucle) {
    const { stdout: d } = await corre('ffmpeg', ['-v', 'error', '-i', crudo, '-af', v, '-ac', '2', '-ar', '44100', '-f', 's16le', '-'], { encoding: 'buffer', maxBuffer: 256e6 });
    return coseBucle(new Int16Array(d.buffer, d.byteOffset, d.length >> 1), limpio);
  }
  await ff('-i', crudo, '-ac', '1', '-af', `${v},${corta(voz ? -48 : -40, 0.004)},areverse,${corta(voz ? -54 : -52, voz ? 0.12 : 0.04)},afade=t=in:d=${p.duracion > 0.75 ? 0.12 : 0.05},areverse,afade=t=in:d=0.002`, ...(voz ? ['-ar', '44100', '-b:a', '128k'] : wav), limpio);
}

/** Los ultimos instantes se funden con el principio: al repetir, el final sigue justo donde empieza */
function coseBucle(x, limpio) {
  const N = x.length >> 1, b = 2205, c = Math.min(44100, N / 5 | 0), n = N - 2 * b - c, w = Buffer.alloc(44 + n * 4);
  w.write('RIFF', 0); w.writeUInt32LE(36 + n * 4, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(2, 22); w.writeUInt32LE(44100, 24); w.writeUInt32LE(176400, 28); w.writeUInt16LE(4, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) for (const k of [0, 1]) {
    const a = x[(b + i) * 2 + k], u = i / c;
    w.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(u < 1 ? a * Math.sin((u * Math.PI) / 2) + x[(b + n + i) * 2 + k] * Math.cos((u * Math.PI) / 2) : a))), 44 + i * 4 + k * 2);
  }
  writeFileSync(limpio, w);
}

// ---------- gasto ----------
const DIARIO = path.join(ARTE, 'gasto.json');
export const gasto = () => leeJson(DIARIO, { nota: 'Créditos de ElevenLabs. quien: tanda (generado por el asistente), prueba (comprobaciones) o tablero (botón del usuario)', total: { pago: 0, gratis: 0 }, apuntes: [] });
export function apunta(cuenta, creditos, quien, id, que) {
  const g = gasto();
  g.apuntes.push({ fecha: new Date().toISOString(), cuenta, creditos, quien, id, que });
  g.total[cuenta] += creditos;
  escribeJson(DIARIO, g);
}
const hoy = () => new Date().toLocaleDateString('sv');
export const gastado = (filtro) => gasto().apuntes.filter(filtro).reduce((s, a) => s + a.creditos, 0);
export const gastadoHoy = (quien) => gastado((a) => a.quien === quien && new Date(a.fecha).toLocaleDateString('sv') === hoy());

// ---------- ElevenLabs ----------
export function clave(cuenta) {
  const l = existsSync(CLAVES) ? readFileSync(CLAVES, 'utf8').split('\n').find((q) => q.startsWith(NOMBRE[cuenta] + '=')) : '';
  const k = l?.slice(NOMBRE[cuenta].length + 1).trim().replace(/^["']|["']$/g, '');
  if (!k) throw new Error(`Falta la clave de la cuenta ${cuenta === 'pago' ? 'de pago' : 'gratuita'} en ~/.config/juramento/elevenlabs.env`);
  return k;
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function motivo(estado, cuerpo, cuenta) {
  let d = {}; try { d = JSON.parse(cuerpo).detail ?? {}; } catch {}
  const c = d.code ?? d.status ?? '', q = cuenta === 'pago' ? 'de pago' : 'gratuita';
  if (/quota|credit/.test(c)) return `No quedan créditos en la cuenta ${q}`;
  if (/paid_plan|payment/.test(c)) return 'La cuenta gratuita no deja usar esta voz: hace falta la de pago';
  if (estado === 401 || estado === 403) return `ElevenLabs no acepta la clave de la cuenta ${q}`;
  if (estado === 429) return 'ElevenLabs está ocupado. Prueba otra vez en un minuto';
  if (estado >= 500) return 'ElevenLabs tiene un problema ahora mismo. Prueba más tarde';
  return `ElevenLabs respondió ${estado}: ${String(d.message ?? (typeof d === 'string' ? d : '')).slice(0, 160)}`;
}
async function pide(cuenta, ruta, cuerpo) {
  for (let intento = 1; ; intento++) {
    let r;
    try { r = await fetch(API + ruta, { method: cuerpo ? 'POST' : 'GET', headers: { 'xi-api-key': clave(cuenta), ...(cuerpo ? { 'content-type': 'application/json' } : {}) }, body: cuerpo && JSON.stringify(cuerpo), signal: AbortSignal.timeout(150000) }); }
    catch (e) { if (/clave/.test(e.message)) throw e; throw new Error(e.name === 'TimeoutError' ? 'ElevenLabs tardó demasiado en responder' : 'No hay conexión con ElevenLabs'); }
    if (r.ok) return r;
    const t = await r.text();
    if ((r.status === 429 || r.status >= 500) && intento < 4) { await espera(1500 * 2 ** intento); continue; }
    throw new Error(motivo(r.status, t, cuenta));
  }
}
export async function saldo() {
  const s = {};
  for (const c of ['pago', 'gratis']) try {
    const j = await (await pide(c, '/v1/user/subscription')).json();
    // ElevenLabs tarda unos minutos en descontar: si el diario va por delante, manda el diario
    const fin = j.next_character_count_reset_unix * 1000, usados = Math.max(j.character_count, gastado((a) => a.cuenta === c && Date.parse(a.fecha) > fin - 30 * 864e5));
    s[c] = { plan: j.tier, usados, limite: j.character_limit, quedan: Math.max(0, j.character_limit - usados), renueva: new Date(fin).toISOString() };
  } catch (e) { s[c] = { error: e.message }; }
  return { ...s, mirado: new Date().toISOString() };
}

// ---------- la nota del usuario ----------
const PALABRAS = [[/grave|profund|hond[oa]/, 'deep and low-pitched', 'deep low-pitched voice'], [/agud/, 'high-pitched', 'higher-pitched voice'], [/met[aá]lic/, 'metallic'], [/fuert|poten|contund|pesad|golpe/, 'heavy and powerful', 'powerful'], [/suave|flojo|discret|sutil|delicad/, 'soft and subtle', 'soft'], [/sec[oa]\b/, 'dry'], [/\beco|reverb|cavern/, 'cavernous and reverberant'],
  [/oscur|sombr|siniestr|tenebros/, 'dark and sinister', 'dark, sinister'], [/brillant|alegre/, 'bright'], [/natural|realista|org[aá]nic|\breal\b/, 'natural and realistic', 'natural'], [/artificial|electr[oó]nic|sint[eé]tic|digital/, 'electronic and synthetic'], [/r[aá]pid/, 'fast', 'faster'], [/lent[oa]|despaci/, 'slow', 'slow'], [/piedra|roca/, 'stony'], [/madera/, 'wooden'], [/hielo|helad|escarcha/, 'icy'], [/bronce|campana/, 'bronze-like'], [/cristal|cuarzo|vidrio/, 'crystalline'], [/agua/, 'watery'], [/viento|aire/, 'windy and airy'], [/fuego|llama/, 'fiery'], [/tela|cuero/, 'cloth and leather textured'], [/animal|bestia|monstru/, 'beast-like', 'monstrous'],
  [/susurr/, 'whispered', 'whispering'], [/enfad|rabia|furi/, 'angry', 'angry'], [/trist|melanc/, 'sad', 'sad'], [/cansad|agotad/, 'weary', 'tired'], [/solemn/, 'solemn', 'solemn'], [/viej|ancian/, 'old', 'old, aged voice'], [/joven/, 'young', 'young'], [/fr[ií][oa]/, 'cold', 'cold'], [/c[aá]lid/, 'warm', 'warm'], [/emoci|dram[aá]tic/, 'dramatic', 'dramatic'], [/grit/, 'shouted', 'shouting']];
/** Traduce lo que entiende de la nota: que cambia y si pide mas corto o mas largo */
export function lee(nota) {
  const t = (nota ?? '').toLowerCase(), si = [], no = [], voz = []; let dura = 1;
  const negado = (i) => /(menos|no tan|sin|nada de|no suene|demasiad[oa]|quita\w*( el| la)?)\s*(tan |tanto |un |una )?$/.test(t.slice(Math.max(0, i - 18), i));
  for (const [r, en, tono] of PALABRAS) { const m = r.exec(t); if (!m) continue; const n = negado(m.index); (n ? no : si).push(en); if (tono) voz.push((n ? 'not ' : '') + tono); }
  for (const [r, f] of [[/cort[oa]|breve/, 0.6], [/larg[oa]|dure m[aá]s/, 1.6]]) { const m = r.exec(t); if (m) dura = negado(m.index) ? 1 / f : f; }
  return { si, no, voz, dura };
}
const VARIA = [[0.45, ''], [0.6, ' Alternative take with a different texture.'], [0.3, ' Another take, simpler and more contained.']];
export function descripcion(base, nota, i) {
  const q = lee(nota), n = nota ? ` Adjust: ${[...q.si.map((x) => 'more ' + x), ...q.no.map((x) => 'less ' + x), ...(q.dura < 1 ? ['shorter'] : q.dura > 1 ? ['longer'] : [])].join(', ') || nota.slice(0, 90)}.` : '';
  const cola = (n + VARIA[i % 3][1]).slice(0, 200);
  return (base.length + cola.length > 450 ? base.slice(0, 450 - cola.length).replace(/\s\S*$/, '') : base) + cola;
}

const FICHA = (id) => path.join(ARTE, 'opciones', id, 'opciones.json');
export const opciones = (id) => leeJson(FICHA(id), { id, opciones: [] }).opciones;
export const guardaOpciones = (id, l) => escribeJson(FICHA(id), { id, opciones: l });
export const segundos = (s, nota) => (s.tipo === 'voz' ? 0 : Math.round(Math.max(0.5, Math.min(s.tipo === 'musica' ? 90 : 30, s.pedido.segundos * lee(nota).dura)) * 10) / 10);

/** Que se va a pedir, con que voz, cuenta y precio. fuente: libres | hispanas (solo voces); la voz ya elegida en el reparto manda */
export function plan(s, { nota = '', fuente = 'libres', personajes, elegida, cuantas = s.tipo === 'musica' && segundos(s, nota) > 20 ? 1 : VERSIONES } = {}) {
  if (s.tipo !== 'voz') { const seg = segundos(s, nota); return { cuenta: 'pago', seg, creditos: Math.ceil(cuantas * seg * COSTE[s.tipo]), piezas: Array.from({ length: cuantas }, (_, i) => ({ i })) }; }
  const p = personajes[s.pedido.personaje], ya = opciones(s.id).filter((o) => o.voz && (o.voz.fuente ?? 'libres') === fuente).length, usa = elegida && !s.id.startsWith('reparto_') ? elegida : null;
  const tono = lee(nota).voz.length ? `[${[...lee(nota).voz].join(', ')}]` : p.tono, texto = `${tono} ${s.pedido.texto}`, f = usa?.fuente ?? fuente, lista = p[f];
  return { cuenta: f === 'hispanas' ? 'pago' : 'gratis', texto, creditos: cuantas * texto.length * COSTE.voz, piezas: Array.from({ length: cuantas }, (_, i) => { const v = lista[(ya + i) % lista.length]; return { i, voz: usa ?? { id: v[0], nombre: v[1], rasgo: v[2], fuente: f } }; }) };
}

/** Genera y deja listas las opciones de un sonido. Devuelve las nuevas; si alguna falla, sigue con las demas y lo cuenta en errores */
export async function genera(s, { quien, nota = '', avisa = () => {}, ...mas }) {
  const q = plan(s, { nota, ...mas }), dir = path.join(ARTE, 'opciones', s.id), errores = [], nuevas = [];
  mkdirSync(dir, { recursive: true });
  const n0 = opciones(s.id).reduce((m, o) => Math.max(m, o.n), 0), tanda = opciones(s.id).reduce((m, o) => Math.max(m, o.tanda), 0) + 1;
  await Promise.all(q.piezas.map(async ({ i, voz }) => {
    const n = n0 + i + 1, crudo = path.join(dir, `${n}_crudo.mp3`), archivo = `${n}.${s.tipo === 'efecto' ? 'wav' : 'mp3'}`, d = s.tipo === 'voz' ? null : descripcion(s.pedido.descripcion, nota, i);
    try {
      for (let vez = 1; ; vez++) {
        const r = s.tipo === 'voz' ? await pide(q.cuenta, `/v1/text-to-speech/${voz.id}?output_format=mp3_44100_128`, { text: q.texto, model_id: MODELO.voz, language_code: 'es', voice_settings: { stability: [0.4, 0.55, 0.3][i % 3], similarity_boost: 0.75 } })
          : s.tipo === 'musica' ? await pide(q.cuenta, '/v1/music?output_format=mp3_44100_128', { prompt: d, music_length_ms: Math.round(q.seg * 1000), model_id: MODELO.musica, force_instrumental: true })
          : await pide(q.cuenta, '/v1/sound-generation?output_format=mp3_44100_128', { text: d, duration_seconds: q.seg, prompt_influence: s.pedido.influencia ?? VARIA[i % 3][0], loop: s.pedido.bucle, model_id: MODELO.efecto });
        const creditos = Number(r.headers.get('character-cost') ?? NaN), real = Number.isFinite(creditos) ? creditos : Math.ceil(q.creditos / q.piezas.length);
        writeFileSync(crudo, Buffer.from(await r.arrayBuffer()));
        apunta(q.cuenta, real, quien, s.id, s.tipo === 'voz' ? `voz de ${voz.nombre}` : `${s.tipo}, ${q.seg} s`);
        try {
          await limpia(crudo, path.join(dir, archivo), { bucle: s.pedido.bucle, tope: s.pedido.tope, voz: s.tipo === 'voz', musica: s.tipo === 'musica' });
          const m = await mide(path.join(dir, archivo), s.tipo === 'efecto' && !s.pedido.bucle ? 'corto' : 'largo');
          if (m.duracion < 0.04) throw new Error('ElevenLabs devolvió silencio');
          nuevas.push({ n, archivo, tanda, fecha: new Date().toISOString(), nota, descripcion: d ?? q.texto, voz, cuenta: q.cuenta, creditos: real, modelo: MODELO[s.tipo], ...m });
          break;
        } catch (e) { if (vez > 1 || !/silencio/.test(e.message)) throw e; }
      }
      avisa(nuevas.length, q.piezas.length);
    } catch (e) { errores.push(e.message); rmSync(crudo, { force: true }); rmSync(path.join(dir, archivo), { force: true }); }
  }));
  nuevas.sort((a, b) => a.n - b.n);
  if (nuevas.length) guardaOpciones(s.id, [...opciones(s.id), ...nuevas]);
  return { nuevas, errores: [...new Set(errores)] };
}
