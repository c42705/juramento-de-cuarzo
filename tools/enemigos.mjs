// Monta prueba/enemigos.html: borrador de los enemigos comunes con huesos, abrible con doble clic.   node tools/enemigos.mjs
import * as esbuild from 'esbuild'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '..'), P = R + '/prueba', anda = (d) => fs.readdirSync(R + '/' + d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? anda(d + '/' + e.name) : [d + '/' + e.name]));
await esbuild.build({ entryPoints: [R + '/tools/prueba/enemigos.ts'], bundle: true, format: 'iife', target: 'es2022', minify: true, outfile: P + '/enemigos.js', logLevel: 'warning', legalComments: 'none' });
const l = [...anda('assets/world').filter((f) => !/pieles\/(a|c)\b/.test(f)), 'assets/textures/tex_sima.png', 'assets/textures/tex_pine_bark.png', 'assets/jefes/bichos.webp', ...['sabueso', 'errante', 'acolito'].map((k) => `assets/sprites/enemy_${k}.png`), 'assets/sela/cuerpo_ash_vest_a.png', 'assets/sela/cuerpo_ash_vest_b.png', 'assets/sela/arma_cracked_sword.png'];
fs.writeFileSync(P + '/enemigos-recursos.js', 'window.RECURSOS={};\n' + l.map((f) => `RECURSOS[${JSON.stringify(f)}]="${fs.readFileSync(`${R}/${f}`).toString('base64')}";\n`).join(''));
for (const f of ['enemigos.html', 'archivo.js']) fs.copyFileSync(`${R}/tools/prueba/${f}`, `${P}/${f}`);
console.log('prueba/enemigos.html lista:', l.length, 'recursos,', (fs.statSync(P + '/enemigos-recursos.js').size / 1e6).toFixed(1), 'MB');
