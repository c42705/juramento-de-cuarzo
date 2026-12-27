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

igual([N.NIVEL_MAX, N.NIVEL_RIVAL_MAX, N.DANO_MAX], [99, 120, 9999], 'topes 99, 120 y 9999');
igual([1, 2, 5, 28, 46, 70, 98].map(N.expParaSubir), [45, 55, 84, 304, 477, 707, 975], 'expParaSubir crece sin saltos');

// ganaExp: sumas, subidas multiples, tope 99 y entradas raras
let e = { level: 1, xp: 0 };
igual(N.ganaExp(e, 45), 1, 'cruza el umbral exacto de 45');
igual(e, { level: 2, xp: 0 }, 'estado tras subir a 2');
igual(N.ganaExp(e, 0), 0, 'exp 0 no sube');
igual(e, { level: 2, xp: 0 }, 'exp 0 deja el estado igual');
igual(N.ganaExp(e, -50), 0, 'exp negativa no sube ni resta');
igual(e, { level: 2, xp: 0 }, 'exp negativa deja el estado igual');
igual(N.ganaExp(e, NaN), 0, 'exp NaN no sube ni envenena');
igual(e, { level: 2, xp: 0 }, 'exp NaN deja el estado igual');
igual(N.ganaExp(e, 54), 0, 'un punto antes del umbral de nivel 2 no sube');
igual(e, { level: 2, xp: 54 }, 'xp acumulada sin subir');
igual(N.ganaExp(e, 1), 1, 'un punto mas si sube');
igual(e, { level: 3, xp: 0 }, 'vuelve a 0 al cruzar');
e = { level: 1, xp: 0 };
igual(N.ganaExp(e, 45 + 55 + 64 + 10), 3, 'sube varios niveles de golpe y guarda sobrante');
igual(e, { level: 4, xp: 10 }, 'estado tras subida multiple');
e = { level: 1, xp: 0 };
igual(N.ganaExp(e, 1e9), 98, 'experiencia enorme sube hasta 98 veces desde nivel 1');
igual(e, { level: 99, xp: 0 }, 'en nivel 99 xp queda en 0');
igual(N.ganaExp(e, 99999), 0, 'en nivel 99 ya no sube mas');
igual(e, { level: 99, xp: 0 }, 'en nivel 99 ignora exp');

// crecimiento: sumas sobre la base de nivel 1
igual(N.crecimiento(1), { hp: 0, atk: 0, mag: 0, def: 0 }, 'nivel 1');
igual(N.crecimiento(28), { hp: 189, atk: 10, mag: 10, def: 5 }, 'nivel 28');
igual(N.crecimiento(46), { hp: 315, atk: 17, mag: 17, def: 8 }, 'nivel 46');
igual(N.crecimiento(70), { hp: 483, atk: 26, mag: 26, def: 13 }, 'nivel 70');
igual(N.crecimiento(99), { hp: 686, atk: 37, mag: 37, def: 18 }, 'nivel 99');

// potencia: x1 a nivel 1, x17 a nivel 70, sin saltos; aguante: x2 a nivel 70
const red = (v) => +v.toFixed(3);
igual([1, 28, 70, 99].map((n) => red(N.potencia(n))), [1, 3.03, 17, 55.923], 'potencia de 1, 28, 70 y 99');
igual([1, 28, 70].map((n) => red(N.aguante(n))), [1, 1.616, 1.997], 'aguante de 1, 28 y 70');
igual(Array.from({ length: 119 }, (_, i) => N.potencia(i + 2) > N.potencia(i + 1)).every(Boolean), true, 'potencia siempre sube, hasta 120');

// golpeRival: igual nivel solo el aguante; +4,5 % por nivel desde 6 de diferencia, tope +60 %
igual(red(N.golpeRival(28, 28) / N.aguante(28)), 1, 'mismo nivel sin castigo');
igual(red(N.golpeRival(33, 28) / N.aguante(33)), 1, 'diferencia 5 sin castigo');
igual(red(N.golpeRival(34, 28) / N.aguante(34)), 1.045, 'diferencia 6: +4,5 %');
igual(red(N.golpeRival(28, 1) / N.aguante(28)), 1.6, 'diferencia 27: tope +60 %');
igual(red(N.golpeRival(10, 40) / N.aguante(10)), 1, 'rival debil sin castigo');

// avisoNivel
igual([28, 24, 23, 19, 18, 1].map((n) => N.avisoNivel(28, n)), ['listo', 'listo', 'ambar', 'ambar', 'rojo', 'rojo'], 'aviso: ambar desde 5, rojo desde 10');

// niveles de la escala antigua
igual([1, 11, 18, 27, 30].map(N.deEscalaVieja), [1, 28, 46, 70, 78], 'una partida vieja conserva su sitio');

// rivales comunes: suben con custodios y subjefes
igual([N.nivelDeZona('prados_ceniza'), N.nivelDeZona('prados_ceniza', 1, 3), N.nivelDeZona('prados_ceniza', 2, 3), N.nivelDeZona('alto_sello', 1)], [9, 28, 44, 73], 'suelo de nivel de los rivales');

// EXP y custodios
igual(N.EXP, { T1: 20, T2: 40, T3: 75, custodios: { centinela: 500, maren: 900, rey_ciego: 1400 } }, 'EXP de T1/T2/T3 y custodios');
igual(N.NIVEL_CUSTODIO, { centinela: 28, maren: 46, rey_ciego: 70 }, 'NIVEL_CUSTODIO 28/46/70');

// nivelInicial
igual(N.nivelInicial(), 1, 'partida vieja sin custodios: 1');
igual(N.nivelInicial({}), 1, 'objeto vacio: 1');
igual(N.nivelInicial({ centinela: false, maren: false, rey_ciego: false }), 1, 'todos falsos: 1');
igual(N.nivelInicial({ centinela: true }), 28, 'solo Centinela: 28');
igual(N.nivelInicial({ centinela: true, maren: true }), 46, 'Centinela y Maren: 46');
igual(N.nivelInicial({ centinela: true, maren: true, rey_ciego: true }), 70, 'los tres: 70');
igual(N.nivelInicial({ centinela: true, rey_ciego: true }), 70, 'toma el custodio mayor');

// zonas reales: extraidas de src/types.ts y con rango de 5.3
const tipos = readFileSync('src/types.ts', 'utf8');
const union = tipos.match(/export type ZoneId =([\s\S]*?);/)[1];
const zonas = [...union.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
igual(zonas.length, 16, 'ZoneId real tiene 16 zonas');
for (const z of zonas) {
  const r = N.NIVEL_ZONA[z];
  igual(Array.isArray(r) && r.length === 2 && r[0] >= 1 && r[0] <= r[1] && r[1] <= 99, true, `zona real ${z} tiene nivel valido ${JSON.stringify(r)}`);
}
igual(Object.keys(N.NIVEL_ZONA).sort(), [...zonas].sort(), 'NIVEL_ZONA no inventa ni olvida zonas');
igual(N.NIVEL_ZONA.vado_ceniza, [1, 1], 'Vado Ceniza 1-1');
igual(N.NIVEL_ZONA.marisma_sal, [12, 14], 'Marisma de Sal 12-14');
igual(N.NIVEL_ZONA.capilla_escarcha, [22, 25], 'Capilla de la Escarcha 22-25');
igual(N.NIVEL_ZONA.vega_cuarzo, [30, 33], 'Vega de Cuarzo 30-33');
igual(N.NIVEL_ZONA.sima_cuarzo, [41, 46], 'Sima de Cuarzo 41-46');
igual(N.NIVEL_ZONA.alto_sello, [67, 73], 'Alto Sello 67-73');

console.log(fallos === 0 ? 'OK: todas las comprobaciones pasan' : `FALLOS: ${fallos}`);
process.exit(fallos ? 1 : 0);
