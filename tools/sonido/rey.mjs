// Tema de la ultima fase del Rey Ciego: sube la musica del titulo a ElevenLabs y compone encima (gasta creditos; tope en TOPE)
//   node tools/sonido/rey.mjs 1,2,3        SECO=1 delante: solo dice lo que costaria
import path from 'node:path';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { RAIZ, ARTE, clave, apunta, limpia, mide, opciones, guardaOpciones, leeJson, escribeJson, MODELO } from './motor.mjs';
const ID = 'mus_rey_final', TITULO = path.join(RAIZ, 'assets/audio/bgm_title.mp3'), DIR = path.join(ARTE, 'opciones', ID), SUBIDA = path.join(DIR, 'titulo.json'), API = 'https://api.elevenlabs.io';
const BASE = ['epic final boss battle music', 'cinematic orchestral rock', 'soaring virtuosic violins', 'distorted electric rock guitars', 'gregorian chant male choir in latin', 'live acoustic rock drums', 'grand piano', 'tragic and heroic', 'melancholic european art rock', 'same key and melody as the reference theme', 'great production quality'];
const NO = ['synthwave', 'dubstep', 'electronic beats', 'pop vocals', 'spoken word', 'happy', 'fade out'];
const V = {
  1: { nombre: 'Fiel al título', fuerza: ['xhigh', 'xhigh', 'xhigh'], bpm: '110 bpm', mas: ['solo cello and violin carry the title melody', 'orchestra leads, guitars support'] },
  2: { nombre: 'Más rock', fuerza: ['medium', 'high', 'high'], bpm: '138 bpm, driving double-time', mas: ['heavy palm-muted guitar riffs in front', 'expressive lead guitar solo doubling the violins', 'aggressive drums'] },
  3: { nombre: 'Más coro', fuerza: ['high', 'high', 'xhigh'], bpm: '124 bpm', mas: ['massive gregorian choir in front', 'tolling cathedral bells', 'pipe organ', 'guitars as a wall of sound behind the choir'] },
};
// Dies irae: secuencia latina del siglo XIII, de dominio publico. «El mundo se deshara en ceniza»
const parte = (t, s, st, r) => ({ text: t, duration_ms: s * 1000, positive_styles: st, negative_styles: NO, ...(r ? { conditioning_ref: { song_id: r[0], range: { start_ms: r[1], end_ms: r[2] } }, condition_strength: r[3] } : {}) });
const plan = (v, id, fin) => ({ chunks: [
  parte('[Intro]\nDies irae, dies illa\nSolvet saeclum in favilla', 14, [...BASE, v.bpm, ...v.mas, 'immediate tension from the first second', 'dark minor key'], [id, 0, fin, v.fuerza[0]]),
  parte('[Battle Theme]\n{violins and electric guitars trade the main riff}\nQuantus tremor est futurus\nQuando judex est venturus', 32, [...v.mas, v.bpm, 'full band and orchestra', 'relentless energy', 'fast violin ostinato', 'rock guitar riff', 'latin choir stabs']),
  parte('[Instrumental Bridge]\n{solo violin and piano play the title melody, then the band grows underneath}', 20, ['sudden intimate moment', 'solo violin', 'grand piano', 'title theme melody clearly stated', 'long crescendo'], [id, 0, fin, v.fuerza[1]]),
  parte('[Climax]\n{very loud}Dies irae, dies illa\nSolvet saeclum in favilla\nLacrimosa dies illa\nQua resurget ex favilla', 34, [...v.mas, v.bpm, 'title theme melody at full power', 'full gregorian choir', 'soaring violins above distorted guitars', 'triumphant and tragic', 'major key lift'], [id, 0, fin, v.fuerza[2]]),
  parte('[Battle Theme Return]\n{the main riff comes back at full energy, no ending}\nDies irae, dies illa', 20, [...v.mas, v.bpm, 'same energy as the battle theme', 'keeps driving so it can loop', 'no ending', 'no fade out']),
] });
// Las versiones 2 y 3 cantan versos propios. ElevenLabs las rechazo (derechos de autor) con el Dies irae y tambien con estos: solo existe la 1
const PROPIO = [['Dies irae, dies illa\nSolvet saeclum in favilla', 'Rex sine oculis vigilat\nCinis coronam velat'], ['Quantus tremor est futurus\nQuando judex est venturus', 'Frangitur sigillum quartzi\nCadit nox in regnum fractum'], ['Lacrimosa dies illa\nQua resurget ex favilla', 'Surge, filia iuramenti\nLux in cinere manebit'], ['Dies irae, dies illa', 'Rex sine oculis vigilat']];
const canta = (p, k) => (k === '1' ? p : { chunks: p.chunks.map((c) => ({ ...c, text: PROPIO.reduce((t, [a, b]) => t.replaceAll(a, b), c.text) })) });
const pide = async (ruta, o) => { const r = await fetch(API + ruta, { method: 'POST', signal: AbortSignal.timeout(420000), ...o, headers: { 'xi-api-key': clave('pago'), ...o.headers } }); if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 400)}`); return r; };
const cuales = (process.argv[2] ?? '1,2,3').split(','), SEG = 120, TOPE = Number(process.env.TOPE ?? 15500), prevision = cuales.length * SEG * 37.5 + (existsSync(SUBIDA) ? 0 : 1100);
console.log('coste previsto', prevision, 'tope', TOPE);
if (prevision > TOPE) throw new Error('pasa del tope');
if (!process.env.SECO) {
  mkdirSync(DIR, { recursive: true });
  let s = leeJson(SUBIDA);
  if (!s) {
    const f = new FormData(); f.append('file', new Blob([readFileSync(TITULO)], { type: 'audio/mpeg' }), 'titulo.mp3');
    const r = await pide('/v1/music/upload', { body: f }), c = Number(r.headers.get('character-cost') ?? 1092), m = await mide(TITULO, 'largo');
    s = { song_id: (await r.json()).song_id, ms: Math.floor(m.duracion * 1000) - 50 };
    escribeJson(SUBIDA, s); apunta('pago', c, 'rey', ID, 'subir la música del título'); console.log('titulo subido', c);
  }
  await Promise.all(cuales.map(async (k) => { try {
    const v = V[k], p = canta(plan(v, s.song_id, s.ms), k), r = await pide('/v1/music?output_format=mp3_44100_128', { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ composition_plan: p, model_id: MODELO.musica }) });
    const c = Number(r.headers.get('character-cost') ?? SEG * 37.5), n = +k, crudo = path.join(DIR, `${n}_crudo.mp3`), archivo = `${n}.mp3`;
    writeFileSync(crudo, Buffer.from(await r.arrayBuffer())); apunta('pago', c, 'rey', ID, `musica, ${SEG} s`);
    await limpia(crudo, path.join(DIR, archivo), { musica: true });
    const m = await mide(path.join(DIR, archivo), 'largo');
    guardaOpciones(ID, [...opciones(ID).filter((o) => o.n !== n), { n, archivo, tanda: 1, fecha: new Date().toISOString(), nota: v.nombre, descripcion: `${v.nombre}: ${v.mas.join(', ')}`, cuenta: 'pago', creditos: c, modelo: MODELO.musica, ...m }].sort((a, b) => a.n - b.n));
    console.log(v.nombre, m.duracion, m.volumen, c);
  } catch (e) { console.log('FALLO', k, e.message); process.exitCode = 1; } }));
}
