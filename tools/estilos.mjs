// Monta prueba/estilos.html: comparador A/B/C del estilo del mundo, abrible con doble clic.   node tools/estilos.mjs
import * as esbuild from 'esbuild'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '..'), P = R + '/prueba', anda = (d) => fs.readdirSync(R + '/' + d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? anda(d + '/' + e.name) : [d + '/' + e.name]));
await esbuild.build({ entryPoints: [R + '/tools/prueba/estilos.ts'], bundle: true, format: 'iife', target: 'es2022', minify: true, outfile: P + '/estilos.js', logLevel: 'warning', legalComments: 'none' });
const l = [...anda('assets/world'), 'assets/textures/tex_sima.png', 'assets/textures/tex_pine_bark.png', 'assets/jefes/centinela_f1.webp', 'assets/sela/cuerpo_ash_vest_a.png', 'assets/sela/cuerpo_ash_vest_b.png', 'assets/sela/arma_cracked_sword.png'];
fs.writeFileSync(P + '/estilos-recursos.js', 'window.RECURSOS={};\n' + l.map((f) => `RECURSOS[${JSON.stringify(f)}]="${fs.readFileSync(`${R}/${f}`).toString('base64')}";\n`).join(''));
for (const f of ['estilos.html', 'archivo.js']) fs.copyFileSync(`${R}/tools/prueba/${f}`, `${P}/${f}`);
console.log('prueba/estilos.html lista:', l.length, 'recursos,', (fs.statSync(P + '/estilos-recursos.js').size / 1e6).toFixed(1), 'MB');
