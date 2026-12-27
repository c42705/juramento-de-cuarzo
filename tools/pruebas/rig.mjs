// Hoja de contacto de un custodio: node tools/pruebas/rig.mjs [custodio] [filtro] [celda: 188 o 312] -> .pruebas/rig.png
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { buildSync } from 'esbuild'; import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const [kind = 'centinela', filtro = '', cel = '188'] = process.argv.slice(2), P = process.cwd() + '/.pruebas', perfil = crearPerfil(); mkdirSync(P, { recursive: true });
let F = [['quieto', 'quieto|i', 1], ['frente', 'quieto|f', 2], ['andar', 'andar|i', 1], ['andar frente', 'andar|f', 2], ['andar espalda', 'andar|a', 3], ['gira', 'gira|i', 1], ['guardia', 'guardia', 1], ['tajo', 'tajo', 2], ['reves', 'reves', 3], ['estocada', 'estocada', 2], ['giro', 'giro', 3], ['salto', 'salto', 2], ['conjuro', 'conjuro', 3], ['nova', 'nova', 3], ['rugido', 'rugido', 3], ['aturdido', 'aturdido', 1], ['golpe', 'golpe', 2], ['caer', 'caer', 3]];
if (filtro.includes('@')) F = filtro.split(',').map((q) => [q.split('@')[0], q.split('@')[0], +q.split('@')[1]]);  // ataque@fase
else if (filtro) F = F.filter((f) => filtro.split(',').includes(f[0]));
const js = buildSync({ entryPoints: ['tools/pruebas/rig.ts'], bundle: true, write: false, format: 'iife' }).outputFiles[0].text;
const h = [1, 2, 3, 4].map((i) => `assets/jefes/${kind}_f${i}.webp`).filter(existsSync).map((r) => 'data:image/webp;base64,' + readFileSync(r).toString('base64'));
writeFileSync(`${P}/rig${process.pid}.html`, `<body style="margin:0;background:#000"><script>var HOJAS=${JSON.stringify(h)},KIND='${kind}',CEL=${cel},FILAS=${JSON.stringify(F)}</script><script>${js.replaceAll('</script', '<\\/script')}</script>`);
execFileSync('timeout', ['50', 'google-chrome', '--headless=new', '--no-first-run', `--user-data-dir=${perfil}`, '--ignore-gpu-blocklist', '--use-angle=gl', `--window-size=1900,${F.length * Math.round(cel * 0.915) + 90}`, '--virtual-time-budget=4000', `--screenshot=${P}/rig_${kind}_${(filtro || 'todo').split(/[,|@]/)[0]}.png`, `file://${P}/rig${process.pid}.html`], { stdio: 'ignore' });
limpiarPerfil(); rmSync(`${P}/rig${process.pid}.html`);
