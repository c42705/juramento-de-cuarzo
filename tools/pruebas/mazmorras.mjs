// Comprueba los planos de src/data/mazmorras.ts sin abrir el juego: medidas, que todo se alcanza y que nadie queda encerrado.
//   node tools/pruebas/mazmorras.mjs
import * as esbuild from 'esbuild'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..');
const { outputFiles: [o] } = await esbuild.build({ entryPoints: [R + '/src/data/mazmorras.ts'], bundle: true, format: 'esm', write: false });
const { PLANOS, LADO } = await import('data:text/javascript;base64,' + Buffer.from(o.text).toString('base64'));
const celda = (x, z) => [Math.floor((x + 22) / 2), Math.floor((z + 22) / 2)], fuentes = fs.readdirSync(R + '/src/world/zonas').map((f) => fs.readFileSync(`${R}/src/world/zonas/${f}`, 'utf8')).join('\n'), mapa = ['mapData.ts', 'mapDataRooms.ts', 'mapDataRooms2.ts'].map((f) => fs.readFileSync(R + '/src/world/' + f, 'utf8')).join('\n');
let mal = 0; const fallo = (z, t) => { mal++; console.log('  FALLO', z, t); };
for (const [zona, p] of Object.entries(PLANOS)) {
  const M = p.mapa, en = (c, r) => M[r]?.[c] ?? '#', sitios = (s) => M.flatMap((f, r) => [...f].flatMap((q, c) => (s.includes(q) ? [[c, r]] : [])));
  if (M.length !== LADO) fallo(zona, 'filas ' + M.length); M.forEach((f, r) => { if (f.length !== LADO) fallo(zona, `fila ${r}: ${f.length} casillas`); });
  for (let i = 0; i < LADO; i++) for (const [c, r] of [[i, 0], [i, LADO - 1], [0, i], [LADO - 1, i]]) if (en(c, r) !== '#') fallo(zona, `borde abierto ${c},${r}`);
  if (sitios('ch').length !== p.cofres.length) fallo(zona, `${sitios('c').length} cofres y ${p.cofres.length} premios`);
  for (const [, , q] of M.flatMap((f, r) => [...f].map((q, c) => [c, r, q]))) if (/[1-9]/.test(q) && !p.enemigos[q]) fallo(zona, 'enemigo sin definir ' + q);
  // por donde se entra: portales que llevan aqui y viaje rapido
  const ent = [...fuentes.matchAll(new RegExp(`targetZone: '${zona}',\\s*targetX: ([-\\d.]+),\\s*targetZ: ([-\\d.]+)`, 'g'))].map((m) => celda(+m[1] || 0.01, +m[2] || 0.01));
  const tro = mapa.slice(mapa.indexOf(`\n  ${zona}: {`)); const f = /spawnX: ([-\d.]+),\s*spawnZ: ([-\d.]+)/.exec(tro); ent.push(celda(+f[1] || 0.01, +f[2] || 0.01));
  for (const [c, r] of ent) if (en(c, r) !== '.') fallo(zona, `entrada sobre ${en(c, r)} en ${c},${r}`);
  const id = (c, r) => r * LADO + c, hecho = new Set(), puertas = []; // puertas D contiguas cuentan como una
  { const v = new Set(); for (const [c, r] of sitios('D')) if (!v.has(id(c, r))) { const g = []; const q = [[c, r]]; while (q.length) { const [a, b] = q.pop(); if (en(a, b) !== 'D' || v.has(id(a, b))) continue; v.add(id(a, b)); g.push(id(a, b)); q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); } puertas.push(g); } }
  if (sitios('k').length < puertas.length) fallo(zona, 'faltan llaves');
  const pasa = (c, r, alt, H = hecho) => { const q = en(c, r); if ('.^=~%q'.includes(q) || /[1-9]/.test(q)) return true; if ('kxbDSWVXv'.includes(q)) return H.has(id(c, r)); if (q === 'A') return alt; if (q === 'B') return !alt; return false; };
  const V = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const recorre = (ini, H = hecho) => { const vis = new Set(), q = ini.map(([c, r, a]) => [c, r, a]); while (q.length) { const [c, r, a] = q.pop(), k = id(c, r) * 2 + a; if (vis.has(k) || !pasa(c, r, a, H)) continue; vis.add(k); for (const [x, y] of V) { q.push([c + x, r + y, a]); if (en(c + x, r + y) === 't') q.push([c, r, 1 - a]); } } return vis; };
  const inicio = [[...ent[0], 0]]; let pasos = 0, vis; const orden = [];
  for (;;) {
    vis = recorre(inicio); pasos++;
    // desde cualquier punto alcanzado se debe poder volver a la entrada con lo que ya se tiene
    for (const k of vis) { const c = (k >> 1) % LADO, r = Math.floor((k >> 1) / LADO), v = recorre([[c, r, k & 1]]); if (!v.has(id(...ent[0]) * 2) && !v.has(id(...ent[0]) * 2 + 1)) { fallo(zona, `encerrado en ${c},${r} con ${orden.join(' ') || 'nada'}`); break; } }
    const toca = (c, r) => V.some(([x, y]) => vis.has(id(c + x, r + y) * 2) || vis.has(id(c + x, r + y) * 2 + 1)), nuevo = [];
    for (const [c, r] of sitios('kxbiclvho')) if (!hecho.has(id(c, r)) && toca(c, r)) { nuevo.push(id(c, r)); if (en(c, r) !== 'b') orden.push(`${en(c, r)}${c},${r}`); }
    if (!nuevo.length) { // solo entonces se abren puertas, de una en una
      const llaves = sitios('k').filter(([c, r]) => hecho.has(id(c, r))).length - puertas.filter((g) => hecho.has(g[0])).length, d = puertas.find((g) => !hecho.has(g[0]) && g.some((k) => toca(k % LADO, Math.floor(k / LADO))));
      if (llaves > 0 && d) { nuevo.push(...d); orden.push('PUERTA'); }
      const S = sitios('S'), W = sitios('W'), an = (c, r) => vis.has(id(c, r) * 2) || vis.has(id(c, r) * 2 + 1);
      if (S.length && !hecho.has(id(...S[0])) && sitios('io').every(([c, r]) => hecho.has(id(c, r)))) { S.forEach((s) => nuevo.push(id(...s))); orden.push('REJA'); }
      const L = sitios('l'), V2 = sitios('V'), X = sitios('X'), car = sitios('v'); if (V2.length && !hecho.has(id(...V2[0])) && L.every(([c, r]) => hecho.has(id(c, r)))) { V2.forEach((s) => nuevo.push(id(...s))); orden.push('VETA'); }
      if (X.length && !hecho.has(id(...X[0])) && car.some(([c, r]) => hecho.has(id(c, r)))) { X.forEach((s) => nuevo.push(id(...s))); orden.push('TAPON'); }
      const guar = Object.keys(p.enemigos).filter((n) => p.enemigos[n].guarda).join(''); if (W.length && !hecho.has(id(...W[0])) && guar && sitios(guar).every(([c, r]) => an(c, r))) { W.forEach((s) => nuevo.push(id(...s))); orden.push('GUARDIANES'); }
    }
    if (!nuevo.length) break; nuevo.forEach((k) => hecho.add(k));
  }
  for (const [c, r] of sitios('kxbicDSWlvVXho')) if (!hecho.has(id(c, r))) fallo(zona, `${en(c, r)} inalcanzable en ${c},${r}`);
  for (const [c, r] of sitios('.^=~%q123456789')) if (![0, 1].some((a) => vis.has(id(c, r) * 2 + a))) fallo(zona, `suelo aislado en ${c},${r}`);
  // al recargar la partida vuelven los bloques y las barreras a su sitio: tampoco se puede quedar encerrado (los bloques se rompen desde dentro)
  for (const k of vis) { const c = (k >> 1) % LADO, r = Math.floor((k >> 1) / LADO); if ('xb'.includes(en(c, r)) || en(c, r) === 'A') continue; const v = recorre([[c, r, 0]]); if (v.size && !v.has(id(...ent[0]) * 2) && !v.has(id(...ent[0]) * 2 + 1)) { fallo(zona, `encerrado al recargar en ${c},${r}`); break; } }
  for (const e of ent) if (!vis.has(id(...e) * 2)) fallo(zona, 'entrada aislada ' + e);
  console.log(zona, 'orden:', orden.join(' > '), '| etapas', pasos);
}
console.log(mal ? `${mal} fallos` : 'planos correctos'); process.exit(mal ? 1 : 0);
