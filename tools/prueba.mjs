// Monta prueba/index.html: el combate real del juego, abrible con doble clic (file://, sin servidor).
//   node tools/prueba.mjs          usa tools/prueba/lista.json (solo lo que la prueba necesita)
//   node tools/prueba.mjs todo     incrusta todo assets/; sirve para rehacer la lista (window.RECURSOS_USADOS)
import * as esbuild from 'esbuild'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '..'), P = R + '/prueba', L = R + '/tools/prueba/lista.json', todo = process.argv[2] === 'todo';
await esbuild.build({ entryPoints: [R + '/src/main.ts'], bundle: true, format: 'iife', target: 'es2022', minify: true, outfile: P + '/juego.js', logLevel: 'warning', legalComments: 'none' });
// file:// no deja leer imagenes desde WebGL ni usar fetch: lo que pasa por ahi viaja dentro de recursos.js
const anda = (d) => fs.readdirSync(R + '/' + d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? anda(d + '/' + e.name) : [d + '/' + e.name]));
const lista = [...new Set(todo ? anda('assets').filter((f) => !/ending_|\/fonts\//.test(f)) : [...JSON.parse(fs.readFileSync(L, 'utf8')), ...anda('assets/world'), ...anda('assets/jefes'), ...anda('assets/icons')])]; // mundo, enemigos e iconos entran enteros: con la lista a mano se quedaban fuera los nuevos
const out = fs.createWriteStream(P + '/recursos.js'); out.write('window.RECURSOS={};\n');
for (const f of lista) if (fs.existsSync(`${R}/${f}`)) out.write(`RECURSOS[${JSON.stringify(f)}]="${fs.readFileSync(`${R}/${f}`).toString('base64')}";\n`);
await new Promise((r) => out.end(r));
let h = fs.readFileSync(R + '/index.html', 'utf8').replace(/<link rel="stylesheet" href="(estilos\/\w+\.css)">/g, (_, f) => `<style>\n${fs.readFileSync(`${R}/${f}`, 'utf8').replaceAll('../assets/', 'assets/')}</style>`);
h = h.replace(/ crossorigin(="[^"]*")?(?=[^<]*>)/g, '').replace(/<script src="https:[^>]*><\/script>/, '').replace(/ *(-webkit-)?mask-image: url\('assets\/ui\/logo_sin_fondo\.png'\);\n/g, '').replace('<head>', '<head>\n  <base href="../">').replace(/<title>.*?<\/title>/, '<title>Prueba de batalla · Juramento de Cuarzo</title>')
  .replace('<script type="module" src="dist/bundle.js"></script>', '<link rel="stylesheet" href="prueba/panel.css">\n  <script src="prueba/recursos.js"></script>\n  <script src="prueba/archivo.js"></script>\n  <script src="prueba/juego.js"></script>\n  <script src="prueba/panel.js"></script>');
fs.writeFileSync(P + '/index.html', h);
for (const f of ['archivo.js', 'panel.js', 'panel.css']) fs.copyFileSync(`${R}/tools/prueba/${f}`, `${P}/${f}`);
console.log('prueba/index.html lista:', lista.length, 'recursos,', (fs.statSync(P + '/recursos.js').size / 1e6).toFixed(1), 'MB');
