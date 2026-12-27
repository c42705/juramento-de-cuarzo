// Empaqueta src/main.ts en dist/bundle.js (three.js incluido: funciona sin internet). --serve abre http://localhost:8000
import * as esbuild from 'esbuild';
import { indice } from './contenido/indice.mjs';
indice(); // archivos de contenido/historia/
const opts = { entryPoints: ['src/main.ts'], bundle: true, format: 'esm', target: 'es2022', outfile: 'dist/bundle.js', logLevel: 'info', legalComments: 'none' };
if (process.argv.includes('--serve')) {
  const ctx = await esbuild.context(opts);
  await ctx.watch();
  await ctx.serve({ servedir: '.', host: '127.0.0.1', port: 8000 });
  console.log('Juego en http://localhost:8000');
} else await esbuild.build(opts);
