// Escribe src/contenido/indice.ts con los archivos que haya en contenido/historia/ (en orden de nombre). Lo llama npm run contenido y la compilacion.
import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..');
export function indice() {
  const L = fs.readdirSync(R + '/contenido/historia').filter((f) => /^[a-z0-9_]+\.json$/.test(f)).sort(), F = R + '/src/contenido/indice.ts';
  const t = `// Generado por tools/contenido/indice.mjs: no editar a mano\nimport type { ArchivoHistoria } from './tipos';\n${L.map((f, i) => `import a${i} from '../../contenido/historia/${f}';`).join('\n')}\n\nexport const ARCHIVOS = [\n${L.map((f, i) => `  ['${f}', a${i}],`).join('\n')}\n] as unknown as Array<[string, ArchivoHistoria]>;\n`;
  if (!fs.existsSync(F) || fs.readFileSync(F, 'utf8') !== t) fs.writeFileSync(F, t);
  return L;
}
if (process.argv[1] === import.meta.filename) console.log(indice().length, 'archivos de historia');
