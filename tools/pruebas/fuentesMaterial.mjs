// Comprueba la ficha de materiales con las tablas reales, sin abrir el juego.
//   node tools/pruebas/fuentesMaterial.mjs
import * as esbuild from 'esbuild'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..');
const carga = async (entry) => {
  const { outputFiles: [o] } = await esbuild.build({ entryPoints: [R + '/' + entry], bundle: true, format: 'esm', write: false });
  return import('data:text/javascript;base64,' + Buffer.from(o.text).toString('base64'));
};
const { fuentesDe } = await carga('src/data/fuentesMaterial.ts');
const { CRAFT_RECIPES } = await carga('src/data/recipes.ts');
const { ITEMS } = await carga('src/data/items.ts');

// los enemigos de zonas exteriores no se exportan como dato: se leen de los enemySpawns.push de src/world/zonas
const zonasTs = fs.readFileSync(R + '/src/world/zones.ts', 'utf8');
const ini = zonasTs.indexOf('export const ZONAS');
const bloque = zonasTs.slice(ini, zonasTs.indexOf('};', ini));
const fnAZona = Object.fromEntries([...bloque.matchAll(/([a-z_]+):\s*([A-Za-z0-9_]+),/g)].map((m) => [m[2], m[1]]));
const dir = R + '/src/world/zonas', externos = {};
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.ts')) continue;
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  const fn = /export function ([A-Za-z0-9_]+)/.exec(src)?.[1];
  const zona = fn && fnAZona[fn];
  if (!zona) continue;
  const tipos = new Set();
  for (const push of src.matchAll(/enemySpawns\.push\(([\s\S]*?)\);/g)) {
    for (const k of push[1].matchAll(/kind:\s*'([^']+)'/g)) tipos.add(k[1]);
  }
  if (tipos.size) externos[zona] = [...tipos];
}

const deRecetas = new Set();
for (const r of CRAFT_RECIPES) for (const m of Object.keys(r.requiredMaterials)) deRecetas.add(m);
const materiales = [...new Set([
  ...deRecetas,
  ...Object.values(ITEMS).filter((i) => i.category === 'material').map((i) => i.id),
])];

let mal = 0;
const dice = (ok, que, detalle = '') => { if (!ok) mal++; console.log(ok ? ' bien ' : ' FALLO', que, detalle); };
for (const id of materiales) {
  const f = fuentesDe(id, externos);
  const item = ITEMS[id];
  console.log(`\n=== ${item?.name ?? id} (${id}) ===`);
  console.log(`  monstruos (${f.monstruos.length}):`, f.monstruos.length
    ? f.monstruos.map((m) => `${m.nombre} [${m.tipo}] ${m.probabilidad === undefined ? '' : (m.probabilidad * 100).toFixed(2) + '%'}`).join(' · ')
    : '—');
  console.log(`  zonas (${f.zonas.length}):`, f.zonas.length
    ? f.zonas.map((z) => `${z.nombre} [${z.id}]: ${z.monstruos.join(', ')}`).join(' · ')
    : '—');
  console.log(`  cofres (${f.cofres.length}):`, f.cofres.length
    ? f.cofres.map((c) => `${c.nombre} [${c.zona}]`).join(' · ')
    : '—');
  console.log(`  tienda: ${f.tienda ? 'sí' : 'no'}`);
  const fuentes = f.monstruos.length + f.zonas.length + f.cofres.length + (f.tienda ? 1 : 0);
  if (deRecetas.has(id)) dice(fuentes > 0, `material de receta ${id} tiene al menos una fuente`, fuentes);
}
const sinFuente = [...deRecetas].filter((id) => {
  const f = fuentesDe(id, externos);
  return f.monstruos.length + f.zonas.length + f.cofres.length + (f.tienda ? 1 : 0) === 0;
});
console.log(`\nmateriales de recetas: ${[...deRecetas].join(', ') || 'ninguno'}`);
console.log(`materiales en ITEMS: ${Object.values(ITEMS).filter((i) => i.category === 'material').map((i) => i.id).join(', ')}`);
console.log(`zonas exteriores leidas de src/world/zonas: ${Object.entries(externos).map(([z, t]) => `${z}=${t.join(',')}`).join(' | ')}`);
if (sinFuente.length) console.log(`SIN FUENTE (${sinFuente.length}): ${sinFuente.join(', ')}`);
console.log(mal ? `${mal} fallos` : 'todos los materiales de receta tienen fuente');
process.exit(mal ? 1 : 0);
