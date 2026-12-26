// Aligera los modelos de assets/world/modelos.bin sin perder silueta ni dibujo (error cuadratico con normales y textura).
// uso: node tools/mundo/ligeros.mjs [entrada.bin entrada.json]   (sin argumentos parte del propio archivo; ejecutar tras exportar.py)
import fs from 'fs';
import path from 'path';
import { MeshoptSimplifier as S } from 'meshoptimizer';
const W = path.resolve(import.meta.dirname, '../../assets/world'), [bi = W + '/modelos.bin', ji = W + '/modelos.json'] = process.argv.slice(2);
const META = { farol: 5000, barril: 2200, roca: 1500, piedra: 1000 }; // triangulos
await S.ready;
const raw = fs.readFileSync(bi), bin = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), ind = JSON.parse(fs.readFileSync(ji)), sal = {}, blob = [];
let o = 0;
for (const [n, e] of Object.entries(ind)) {
  let a = e.o; const corta = (T, k) => { const r = new T(bin, a, k); a += r.byteLength + ((4 - (r.byteLength % 4)) % 4); return r; };
  const p = corta(Float32Array, e.v * 3), nn = corta(Int8Array, e.v * 3), u = corta(Float32Array, e.v * 2); let i = Uint32Array.from(corta(e.u32 ? Uint32Array : Uint16Array, e.i)), err = 0;
  const meta = META[n.replace(/\d+$/, '')];
  if (meta && i.length / 3 > meta) {
    const at = new Float32Array(e.v * 5);
    for (let k = 0; k < e.v; k++) { for (let c = 0; c < 3; c++) at[k * 5 + c] = nn[k * 3 + c] / 127; at[k * 5 + 3] = u[k * 2]; at[k * 5 + 4] = u[k * 2 + 1]; }
    [i, err] = S.simplifyWithAttributes(i, p, 3, at, 5, [0.35, 0.35, 0.35, 1.2, 1.2], null, meta * 3, 0.08, ['Permissive']);
  }
  const nuevo = new Int32Array(e.v).fill(-1), usa = []; const ix = i.map((v) => (nuevo[v] < 0 && (nuevo[v] = usa.push(v) - 1), nuevo[v]));
  const toma = (src, k, T) => T.from(usa.flatMap((v) => Array.from(src.subarray(v * k, v * k + k))));
  sal[n] = { v: usa.length, i: ix.length, o, t: e.t, u32: false };
  for (const x of [toma(p, 3, Float32Array), toma(nn, 3, Int8Array), toma(u, 2, Float32Array), Uint16Array.from(ix)]) { const b = Buffer.from(x.buffer), q = Buffer.alloc((4 - (b.length % 4)) % 4); blob.push(b, q); o += b.length + q.length; }
  console.log(n.padEnd(10), e.i / 3, '->', ix.length / 3, 'triangulos', meta ? `error ${(err * 100).toFixed(2)} %` : '');
}
fs.writeFileSync(W + '/modelos.bin', Buffer.concat(blob)); fs.writeFileSync(W + '/modelos.json', JSON.stringify(sal)); console.log(raw.length >> 10, 'KB ->', o >> 10, 'KB');
