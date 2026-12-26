// Monta prueba/menus.html: borrador de los menus nuevos, abrible con doble clic.   node tools/menus/menus.mjs
// Antes, si cambia el arte: python3 -I tools/menus/arte.py · si cambian los datos: node tools/menus/datos.mjs · las fotos de «Hoy» estan en prueba/menus/hoy
import * as esbuild from 'esbuild'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), P = R + '/prueba', F = R + '/tools/menus';
await esbuild.build({ entryPoints: [F + '/menus.ts'], bundle: true, format: 'iife', target: 'es2022', minify: true, outfile: P + '/menus.js', logLevel: 'warning', legalComments: 'none' });
const b64 = (f) => fs.readFileSync(`${R}/assets/fonts/${f}`).toString('base64'), letra = (f, w) => `@font-face{font-family:Spectral;font-weight:${w};src:url(data:font/ttf;base64,${b64(f)})}\n`;
fs.writeFileSync(P + '/menus/menus.css', letra('Spectral-Regular.ttf', 400) + letra('Spectral-Bold.ttf', 700) + fs.readFileSync(F + '/menus.css', 'utf8'));
fs.copyFileSync(F + '/menus.html', P + '/menus.html');
console.log('prueba/menus.html lista,', (fs.statSync(P + '/menus.js').size / 1e3).toFixed(0), 'KB de codigo');
