// Vuelca a JSON ordenado todo lo exportado por los modulos de datos de enemigos y objetos.
// Uso: node tools/contenido/cifras.mjs .pruebas/cifras_antes.json
import fs from 'fs';
import path from 'path';
import { carga } from './foto.mjs';

const R = path.resolve(import.meta.dirname, '../..');
const destino = process.argv[2] ? path.resolve(process.cwd(), process.argv[2]) : null;

const m = await carga(`
  export * as items from './src/data/items';
  export * as subjefes from './src/data/subjefes';
  export * as combat from './src/systems/combat';
`);

const ordena = (v) => {
  if (Array.isArray(v)) return v.map(ordena);
  if (v && typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v).sort()) o[k] = ordena(v[k]);
    return o;
  }
  return v;
};

const volcado = {};
for (const modulo of ['items', 'subjefes', 'combat']) {
  volcado[modulo] = {};
  for (const nombre of Object.keys(m[modulo]).sort()) {
    const v = m[modulo][nombre];
    volcado[modulo][nombre] = typeof v === 'function' ? { funcion: nombre } : ordena(v);
  }
}

const texto = JSON.stringify(volcado, null, 2) + '\n';
if (destino) {
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, texto);
  console.log('guardado', path.relative(R, destino));
} else {
  process.stdout.write(texto);
}
