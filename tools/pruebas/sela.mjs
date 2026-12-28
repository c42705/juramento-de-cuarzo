// Hoja de contacto de Sela: node tools/pruebas/sela.mjs [filtro] [celda] -> .pruebas/sela/hoja_<filtro>.png
// Filtros: todo (por defecto: resumen), quieta, andar, correr, combos, combosS, combosN, armas, acciones, o pares accion[:dir[:arma[:armadura]]]
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { buildSync } from 'esbuild';
import { mkdirSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';

const [filtro = 'resumen', cel = '200'] = process.argv.slice(2);
const R = process.cwd(), P = R + '/.pruebas/sela';
mkdirSync(P, { recursive: true });

const DIRS = [
  ['E', 1, 0], ['SE', 1, 1], ['S', 0, 1], ['SO', -1, 1],
  ['O', -1, 0], ['NO', -1, -1], ['N', 0, -1], ['NE', 1, -1],
];
const COMBOS = ['atk1', 'atk2', 'atk3', 'heavy', 'cruz', 'reves', 'alza', 'rafaga', 'molinete', 'martillo', 'clavar', 'arte'];
const ARMAS = ['cracked_sword', 'vado_blade', 'quartz_dagger', 'sun_edge', 'frost_fang', 'night_verdict'];

const G = {
  quieta: DIRS.map(([d]) => ['quieta', d, 'cracked_sword', 'worn_coat']),
  andar: DIRS.map(([d]) => ['andar', d, 'cracked_sword', 'worn_coat']),
  correr: DIRS.map(([d]) => ['correr', d, 'cracked_sword', 'worn_coat']),
  combos: COMBOS.map((a) => [a, 'E', 'cracked_sword', 'worn_coat']),
  combosS: COMBOS.map((a) => [a, 'S', 'cracked_sword', 'worn_coat']),
  combosN: COMBOS.map((a) => [a, 'N', 'cracked_sword', 'worn_coat']),
  armas: ARMAS.flatMap((w) => [['atk1', 'E', w, 'worn_coat'], ['heavy', 'E', w, 'worn_coat'], ['arte', 'E', w, 'worn_coat']]),
  acciones: [
    ['cast', 'E', 'cracked_sword', 'worn_coat'],
    ['cast', 'S', 'cracked_sword', 'worn_coat'],
    ['cast', 'N', 'cracked_sword', 'worn_coat'],
    ['dash', 'E', 'cracked_sword', 'worn_coat'],
    ['dash', 'S', 'cracked_sword', 'worn_coat'],
    ['dash', 'N', 'cracked_sword', 'worn_coat'],
    ['escudo', 'E', 'cracked_sword', 'worn_coat'],
    ['escudo', 'S', 'cracked_sword', 'worn_coat'],
    ['escudo', 'N', 'cracked_sword', 'worn_coat'],
    ['parry', 'E', 'cracked_sword', 'worn_coat'],
    ['riposte', 'E', 'cracked_sword', 'worn_coat'],
    ['encaja', 'E', 'cracked_sword', 'worn_coat'],
    ['hurt', 'E', 'cracked_sword', 'worn_coat'],
    ['hurt', 'S', 'cracked_sword', 'worn_coat'],
    ['hurt', 'N', 'cracked_sword', 'worn_coat'],
    ['caida', 'E', 'cracked_sword', 'worn_coat'],
  ],
};
G.resumen = [...G.quieta.slice(0, 4), ...G.andar.slice(0, 4), ...G.correr.slice(0, 4), ...G.combos.slice(0, 6), ...G.acciones.slice(0, 10)];
G.todo = [...G.quieta, ...G.andar, ...G.correr, ...G.combos, ...G.acciones];

const FILAS = filtro.split(',').flatMap((q) => {
  if (q in G) return G[q];
  const [a, d = 'E', w = 'cracked_sword', ar = 'worn_coat'] = q.split(':');
  return [[a, d, w, ar]];
});

const cliente = `
import { SelaRig, RIG_W, RIG_H, RIG_M_POR_PX, SELA_ZANCADA_CAMINAR, SELA_ZANCADA_CORRER } from './src/systems/selaRig';
import { SELA_CELDA } from './src/data/selaAnim';
declare const FILAS: [string, string, string, string][], CEL: number, PUNTOS: boolean;
const N = 9, A = CEL, B = Math.round(CEL * 0.85), W = N * A + 10, H = FILAS.length * B;
const DIRS: Record<string, [number, number]> = {
  E: [1, 0], SE: [0.7, 0.7], S: [0, 1], SO: [-0.7, 0.7],
  O: [-1, 0], NO: [-0.7, -0.7], N: [0, -1], NE: [0.7, -0.7],
};
(async () => {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  cv.style.display = 'block';
  document.body.append(cv);
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#6d7686';
  ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;
  const rig = new SelaRig();
  const baseY = SELA_CELDA.oy;
  for (let fi = 0; fi < FILAS.length; fi++) {
    const [que, dir, arma, armadura] = FILAS[fi];
    await rig.equip(('armor.' + armadura) as never, ('weapon.' + arma) as never);
    rig.cancel();
    rig.guardia = false;
    rig.side = 1;
    const [dx, dz] = DIRS[dir] ?? [1, 0];
    rig.face(dx, dz);
    rig.apunta(dx, dz);
    rig.update(0.016, 0, false);
    const esMov = que === 'quieta' || que === 'andar' || que === 'correr' || que === 'escudo';
    if (que === 'escudo') { rig.guardia = true; rig.update(0.016, 0, false); }
    const accion = que === 'caida' ? 'hurt' : que;
    let dur = 0.8;
    if (!esMov) {
      dur = rig.total(accion as never);
      rig.play(accion as never);
    }
    const esc = Math.min((A - 8) / RIG_W, (B - 14) / RIG_H) * 1.18;
    const dw = RIG_W * esc, dh = RIG_H * esc;
    const sueloY = fi * B + Math.round(B * 0.86);
    for (let k = 0; k < N; k++) {
      if (esMov) {
        if (que === 'andar') rig.update(0.08, SELA_ZANCADA_CAMINAR / N, true);
        else if (que === 'correr') rig.update(0.06, SELA_ZANCADA_CORRER / N, false);
        else rig.update(1 / 7, 0, false);
      } else {
        const dt = k === 0 ? 0.001 : (dur / (N - 1));
        const pasos = Math.max(1, Math.ceil(dt / 0.008));
        for (let s = 0; s < pasos; s++) rig.update(dt / pasos, 0, false);
      }
      const cx = k * A + A / 2;
      ctx.save();
      ctx.beginPath(); ctx.rect(k * A, fi * B, A, B); ctx.clip();
      ctx.fillStyle = '#333';
      ctx.fillRect(k * A, sueloY, A, 2);
      const saltoPx = (rig.altura / RIG_M_POR_PX) * esc;
      ctx.drawImage(rig.canvas, cx - dw / 2, sueloY - baseY * esc - saltoPx, dw, dh);
      if (PUNTOS) {
        const m = rig.weaponPoint(0), p = rig.weaponPoint(1);
        ctx.fillStyle = '#0ff'; ctx.fillRect(cx + (m.x / RIG_M_POR_PX) * esc - 2, sueloY - (m.y / RIG_M_POR_PX) * esc - 2, 4, 4);
        ctx.fillStyle = '#ff0'; ctx.fillRect(cx + (p.x / RIG_M_POR_PX) * esc - 2, sueloY - (p.y / RIG_M_POR_PX) * esc - 2, 4, 4);
      }
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const txt = \`\${que} \${dir}\${arma !== 'cracked_sword' ? ' ' + arma : ''}\${que === 'caida' ? ' (sin clip propio: usa hurt)' : ''}\`;
    ctx.font = 'bold 12px sans-serif';
    const tw = ctx.measureText(txt).width + 8;
    ctx.fillRect(2, fi * B + 2, tw, 16);
    ctx.fillStyle = '#fff';
    ctx.fillText(txt, 6, fi * B + 14);
  }
  (window as any).__LISTO = true;
})();
`;

const js = buildSync({
  stdin: { contents: cliente, resolveDir: R, loader: 'ts' },
  bundle: true, write: false, format: 'iife',
}).outputFiles[0].text;

const html = `<!doctype html><body style="margin:0;background:#6d7686"><script>navigator.getGamepads=()=>[];var CEL=${+cel},FILAS=${JSON.stringify(FILAS)},PUNTOS=${process.env.PUNTOS ? 'true' : 'false'};</script><script>${js.replaceAll('</script', '<\\/script')}</script></body>`;

const srv = http.createServer((req, res) => {
  const u = (req.url || '/').split('?')[0];
  if (u === '/' || u === '/sela.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }
  const f = path.join(R, u.replace(/^\/+/, ''));
  if (!f.startsWith(R) || !existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': f.endsWith('.png') ? 'image/png' : 'application/octet-stream' });
  res.end(readFileSync(f));
});

await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const { port } = srv.address();
const n = process.pid, perfil = crearPerfil();
const sal = `${P}/hoja_${filtro.replace(/[^a-zA-Z0-9]+/g, '_')}.png`;
const W = 9 * (+cel) + 10, H = FILAS.length * Math.round((+cel) * 0.85) + 90;
try {
  await new Promise((ok, mal) => {
    const ch = spawn('timeout', [
      '50', 'google-chrome', '--headless=new', '--no-first-run',
      `--user-data-dir=${perfil}`, '--ignore-gpu-blocklist', '--use-angle=gl',
      `--window-size=${W},${H}`, '--virtual-time-budget=6000',
      `--screenshot=${sal}`, `http://127.0.0.1:${port}/sela.html`,
    ], { stdio: 'ignore' });
    registrarNavegador(ch);
    ch.on('exit', (c) => (c === 0 ? ok() : mal(new Error(`chrome salio con ${c}`))));
    ch.on('error', mal);
  });
} finally {
  srv.close();
  limpiarPerfil();
}
console.log(sal);
