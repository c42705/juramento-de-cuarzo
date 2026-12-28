// Copia fija del juego para probar mientras alguien edita src/: crea .pruebas/fija.html y .pruebas/fija.js.
// Uso: node tools/pruebas/fija.mjs && PAGINA=.pruebas/fija.html node tools/pruebas/juego.mjs <modo>
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { indice } from '../contenido/indice.mjs'; indice();
const R = path.resolve(import.meta.dirname, '../..'); fs.mkdirSync(R + '/.pruebas', { recursive: true });
await build({ entryPoints: [R + '/src/main.ts'], bundle: true, outfile: R + '/.pruebas/fija.js', format: 'esm', logLevel: 'error' });
const h = fs.readFileSync(R + '/index.html', 'utf8'), n = h.replace(/(\.?\/)?dist\/bundle\.js/g, '/.pruebas/fija.js').replace(/<head>/i, '<head><base href="/"><script>Object.defineProperty(navigator,"language",{get:()=>new URLSearchParams(location.search).get("nav")||"es-ES"});window.SIN_APERTURA=!location.search.includes("apertura");window.SIN_TUTORIAL=!location.search.includes("tutorial")</script>');
if (n === h || !n.includes('fija.js')) throw new Error('index.html ya no carga dist/bundle.js'); fs.writeFileSync(R + '/.pruebas/fija.html', n); console.log('lista .pruebas/fija.html');
