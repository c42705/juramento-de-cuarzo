// Monta prueba/menus3.html: el juego real con la capa encima y la partida en memoria (no toca la guardada)
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../../..'), O = { bundle: true, format: 'esm', logLevel: 'error' };
await Promise.all([build({ ...O, entryPoints: [R + '/src/main.ts'], outfile: R + '/prueba/menus3_juego.js' }), build({ ...O, entryPoints: [import.meta.dirname + '/capa.ts'], outfile: R + '/prueba/menus3_capa.js' })]);
const mem = `<script>(()=>{const m=new Map(),p=Storage.prototype;p.getItem=k=>m.has(k)?m.get(k):null;p.setItem=(k,v)=>{m.set(k,String(v))};p.removeItem=k=>{m.delete(k)};p.clear=()=>m.clear()})()</script>`;
let h = fs.readFileSync(R + '/index.html', 'utf8'); const n = h.length;
h = h.replace(/(\.?\/)?dist\/bundle\.js/g, '/prueba/menus3_juego.js').replace(/<head>/i, '<head><base href="/">' + mem).replace('</head>', `<style>${fs.readFileSync(import.meta.dirname + '/capa.css', 'utf8')}</style></head>`).replace('</body>', '<div id="tapa">Preparando la prueba…</div><script type="module" src="/prueba/menus3_capa.js"></script></body>');
if (h.length === n || !h.includes('menus3_juego')) throw new Error('index.html cambio'); fs.writeFileSync(R + '/prueba/menus3.html', h); console.log('lista http://127.0.0.1:8000/prueba/menus3.html');
