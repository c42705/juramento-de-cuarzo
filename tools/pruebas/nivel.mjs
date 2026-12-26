// Pruebas de src/systems/nivel.ts sin navegador: node tools/pruebas/nivel.mjs
import { buildSync } from 'esbuild';
import { readFileSync } from 'node:fs';

const js = buildSync({ entryPoints: ['src/systems/nivel.ts'], bundle: true, write: false, format: 'esm' }).outputFiles[0].text;
const N = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

let fallos = 0;
const igual = (a, b, msg) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  if (!ok) fallos++;
  console.log((ok ? ' bien  ' : ' FALLO ') + msg + (ok ? '' : ` (esperado ${JSON.stringify(b)}, recibido ${JSON.stringify(a)})`));
};

igual(N.NIVEL_MAX, 30, 'NIVEL_MAX = 30');
igual([1, 2, 5, 10, 20, 30].map(N.expParaSubir), [80, 125, 260, 485, 935, 1385], 'expParaSubir 80 + (nivel-1)*45');

// ganaExp: sumas, subidas multiples, tope 30 y entradas raras
let e = { level: 1, xp: 0 };
igual(N.ganaExp(e, 80), 1, 'cruza el umbral exacto de 80');
igual(e, { level: 2, xp: 0 }, 'estado tras subir a 2');
igual(N.ganaExp(e, 0), 0, 'exp 0 no sube');
igual(e, { level: 2, xp: 0 }, 'exp 0 deja el estado igual');
igual(N.ganaExp(e, -50), 0, 'exp negativa no sube ni resta');
igual(e, { level: 2, xp: 0 }, 'exp negativa deja el estado igual');
igual(N.ganaExp(e, NaN), 0, 'exp NaN no sube ni envenena');
igual(e, { level: 2, xp: 0 }, 'exp NaN deja el estado igual');
igual(N.ganaExp(e, 124), 0, 'un punto antes del umbral de nivel 2 no sube');
igual(e, { level: 2, xp: 124 }, 'xp acumulada sin subir');
igual(N.ganaExp(e, 1), 1, 'un punto mas si sube');
igual(e, { level: 3, xp: 0 }, 'vuelve a 0 al cruzar');
e = { level: 1, xp: 0 };
igual(N.ganaExp(e, 80 + 125 + 170 + 10), 3, 'sube varios niveles de golpe y guarda sobrante');
igual(e, { level: 4, xp: 10 }, 'estado tras subida multiple');
e = { level: 1, xp: 0 };
igual(N.ganaExp(e, 1e9), 29, 'experiencia enorme sube hasta 29 veces desde nivel 1');
igual(e, { level: 30, xp: 0 }, 'en nivel 30 xp queda en 0');
igual(N.ganaExp(e, 99999), 0, 'en nivel 30 ya no sube mas');
igual(e, { level: 30, xp: 0 }, 'en nivel 30 ignora exp');

// crecimiento: sumas sobre la base de nivel 1
igual(N.crecimiento(1), { hp: 0, atk: 0, mag: 0, def: 0 }, 'nivel 1 sin bonos');
igual(N.crecimiento(11), { hp: 70, atk: 10, mag: 10, def: 5 }, 'nivel 11: +70 PV, +10 ATK/MAG, +5 DEF');
igual(N.crecimiento(20), { hp: 133, atk: 19, mag: 19, def: 9 }, 'nivel 20: +133 PV, +19 ATK/MAG, +9 DEF');
igual(N.crecimiento(26), { hp: 175, atk: 25, mag: 25, def: 12 }, 'nivel 26: +175 PV, +25 ATK/MAG, +12 DEF');
igual(N.crecimiento(26).hp + 120, 295, 'nivel 26 con base 120 da 295 PV');

// castigoNivel
igual(N.castigoNivel(11, 11), { hecho: 1, recibido: 1 }, 'mismo nivel sin castigo');
igual(N.castigoNivel(13, 11), { hecho: 1, recibido: 1 }, 'diferencia 2 sin castigo');
igual(N.castigoNivel(14, 11), { hecho: 0.88, recibido: 1.12 }, 'diferencia 3: -12%/+12%');
igual(N.castigoNivel(15, 11), { hecho: 0.76, recibido: 1.24 }, 'diferencia 4: -24%/+24%');
igual(N.castigoNivel(18, 11), { hecho: 0.4, recibido: 1.6 }, 'diferencia 7: tope -60%/+60%');
igual(N.castigoNivel(30, 11), { hecho: 0.4, recibido: 1.6 }, 'diferencia enorme: tope -60%/+60%');
igual(N.castigoNivel(5, 11), { hecho: 1, recibido: 1 }, 'enemigo debil sin castigo');

// avisoNivel
igual(N.avisoNivel(11, 11), 'listo', 'al mismo nivel listo');
igual(N.avisoNivel(11, 10), 'listo', 'falta 1 listo');
igual(N.avisoNivel(11, 9), 'ambar', 'faltan 2 ambar');
igual(N.avisoNivel(11, 8), 'ambar', 'faltan 3 ambar');
igual(N.avisoNivel(11, 7), 'rojo', 'faltan 4 rojo');
igual(N.avisoNivel(11, 1), 'rojo', 'faltan 10 rojo');

// EXP y custodios
igual(N.EXP, { T1: 20, T2: 40, T3: 75, custodios: { centinela: 500, maren: 900, rey_ciego: 1400 } }, 'EXP de T1/T2/T3 y custodios');
igual(N.NIVEL_CUSTODIO, { centinela: 11, maren: 18, rey_ciego: 27 }, 'NIVEL_CUSTODIO 11/18/27');

// nivelInicial
igual(N.nivelInicial(), 1, 'partida vieja sin custodios: 1');
igual(N.nivelInicial({}), 1, 'objeto vacio: 1');
igual(N.nivelInicial({ centinela: false, maren: false, rey_ciego: false }), 1, 'todos falsos: 1');
igual(N.nivelInicial({ centinela: true }), 11, 'solo Centinela: 11');
igual(N.nivelInicial({ centinela: true, maren: true }), 18, 'Centinela y Maren: 18');
igual(N.nivelInicial({ centinela: true, maren: true, rey_ciego: true }), 27, 'los tres: 27');
igual(N.nivelInicial({ centinela: true, rey_ciego: true }), 27, 'toma el custodio mayor');

// zonas reales: extraidas de src/types.ts y con rango de 5.3
const tipos = readFileSync('src/types.ts', 'utf8');
const union = tipos.match(/export type ZoneId =([\s\S]*?);/)[1];
const zonas = [...union.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
igual(zonas.length, 13, 'ZoneId real tiene 13 zonas');
for (const z of zonas) {
  const r = N.NIVEL_ZONA[z];
  igual(Array.isArray(r) && r.length === 2 && r[0] >= 1 && r[0] <= r[1] && r[1] <= 30, true, `zona real ${z} tiene nivel valido ${JSON.stringify(r)}`);
}
igual(Object.keys(N.NIVEL_ZONA).sort(), [...zonas].sort(), 'NIVEL_ZONA no inventa ni olvida zonas');
igual(N.NIVEL_ZONA.vado_ceniza, [1, 1], 'Vado Ceniza 1');
igual(N.NIVEL_ZONA.marisma_sal, [5, 6], 'Marisma de Sal 5-6');
igual(N.NIVEL_ZONA.capilla_escarcha, [9, 10], 'Capilla de la Escarcha 9-10');
igual(N.NIVEL_ZONA.vega_cuarzo, [12, 13], 'Vega de Cuarzo 12-13');
igual(N.NIVEL_ZONA.sima_cuarzo, [16, 18], 'Sima de Cuarzo 16-18');
igual(N.NIVEL_ZONA.alto_sello, [26, 28], 'Alto Sello 26-28');

console.log(fallos === 0 ? 'OK: todas las comprobaciones pasan' : `FALLOS: ${fallos}`);
process.exit(fallos ? 1 : 0);
