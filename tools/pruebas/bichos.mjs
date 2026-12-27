// Hoja de contacto de los enemigos comunes: node tools/pruebas/bichos.mjs [sabueso:salto,errante:picazo...] [celda] -> .pruebas/bichos/hoja.png
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { buildSync } from 'esbuild'; import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const [filtro = 'sabueso,errante,acolito', cel = '200'] = process.argv.slice(2), P = process.cwd() + '/.pruebas/bichos'; mkdirSync(P, { recursive: true });
const T = { sabueso: ['quieto', 'anda', 'mordisco', 'salto', 'aullido', 'cae'], errante: ['quieto', 'anda', 'picazo', 'barrido', 'brote', 'cae'], acolito: ['quieto', 'anda', 'mazazo', 'reves', 'conjuro', 'cae'] };
const F = filtro.split(',').flatMap((q) => { const [k, c] = q.split(':'); return c ? [[k, c]] : T[k].map((c) => [k, c]); });
const js = buildSync({ entryPoints: ['tools/pruebas/bichos.ts'], bundle: true, write: false, format: 'iife' }).outputFiles[0].text, n = process.pid, perfil = crearPerfil();
writeFileSync(`${P}/${n}.html`, `<body style="margin:0;background:#000"><script>var HOJA="data:image/webp;base64,${readFileSync('assets/jefes/bichos.webp').toString('base64')}",CEL=${cel},FILAS=${JSON.stringify(F)}</script><script>${js.replaceAll('</script', '<\\/script')}</script>`);
const sal = `${P}/hoja_${filtro.replace(/[^a-z]+/g, '_')}.png`;
execFileSync('timeout', ['50', 'google-chrome', '--headless=new', '--no-first-run', `--user-data-dir=${perfil}`, '--ignore-gpu-blocklist', '--use-angle=gl', `--window-size=${9 * cel + 10},${F.length * Math.round(cel * 0.8) + 90}`, '--virtual-time-budget=4000', `--screenshot=${sal}`, `file://${P}/${n}.html`], { stdio: 'ignore' });
limpiarPerfil(); rmSync(`${P}/${n}.html`); console.log(sal);
