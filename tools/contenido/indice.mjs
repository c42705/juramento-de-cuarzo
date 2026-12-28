// Escribe src/contenido/indice.ts con los archivos que haya en contenido/historia/ (en orden de nombre). Lo llama npm run contenido y la compilacion.
import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..');
export function indice() {
  const L = fs.readdirSync(R + '/contenido/historia').filter((f) => /^[a-z0-9_]+\.json$/.test(f)).sort(), F = R + '/src/contenido/indice.ts';
  const t = `// Generado por tools/contenido/indice.mjs: no editar a mano\nimport type { ArchivoHistoria } from './tipos';\n${L.map((f, i) => `import a${i} from '../../contenido/historia/${f}';`).join('\n')}\n\nexport const ARCHIVOS = [\n${L.map((f, i) => `  ['${f}', a${i}],`).join('\n')}\n] as unknown as Array<[string, ArchivoHistoria]>;\n`;
  if (!fs.existsSync(F) || fs.readFileSync(F, 'utf8') !== t) fs.writeFileSync(F, t);
  const D = R + '/contenido/idiomas/en';
  const E = fs.existsSync(D) ? fs.readdirSync(D).filter((f) => f.endsWith('.json') && f !== 'interfaz.json').sort() : [];
  const T = R + '/src/i18n/indiceEn.ts';
  if (fs.existsSync(R + '/src/i18n')) {
    const te = `// Generado por tools/contenido/indice.mjs: no editar a mano\n${E.map((f, i) => `import a${i} from '../../contenido/idiomas/en/${f}';`).join('\n')}\n\nexport default {\n${E.map((f, i) => `  '${f}': a${i},`).join('\n')}\n} as Record<string, Record<string, string>>;\n`;
    if (!fs.existsSync(T) || fs.readFileSync(T, 'utf8') !== te) fs.writeFileSync(T, te);
  }
  return L;
}
if (process.argv[1] === import.meta.filename) console.log(indice().length, 'archivos de historia');
