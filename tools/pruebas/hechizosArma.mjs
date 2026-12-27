// Prueba de hechizos por arma y nivel: node tools/pruebas/hechizosArma.mjs
import { buildSync } from 'esbuild';

const js = buildSync({ entryPoints: ['src/data/hechizosArma.ts'], bundle: true, write: false, format: 'esm' }).outputFiles[0].text;
const mod = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const { HECHIZOS_ARMA, CURA_COMUN, huecosDe, abiertosDe, ordenValido } = mod;

let mal = 0;
const dice = (b, q, x = '') => { if (!b) mal++; console.log(b ? ' bien ' : ' FALLO', q, x); };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const ARMAS = Object.keys(HECHIZOS_ARMA);
dice(ARMAS.length === 9, 'hay nueve armas en la tabla', ARMAS.length);
dice(CURA_COMUN === 'mend', 'la cura comun es Costura de Luz', CURA_COMUN);
dice(ARMAS.every((w) => HECHIZOS_ARMA[w].some((h) => h.nivel === 0)), 'cada arma enseña algo al conseguirla (nivel 0)');

let malAjeno = 0, malFalta = 0, malRep = 0, malEstable = 0, malCura = 0, malHuecos = 0, malAbierto = 0;
for (const arma of ARMAS) {
  const propios = HECHIZOS_ARMA[arma].map((h) => h.hechizo);
  const permitidos = new Set([CURA_COMUN, ...propios]);
  for (let nivel = 1; nivel <= 99; nivel++) {
    const h = huecosDe(arma, nivel);
    if (h.length !== 4 || new Set(h.map((x) => x.hechizo)).size !== 4 || h.some((x) => !permitidos.has(x.hechizo))) malHuecos++;
    const ab = abiertosDe(arma, nivel);
    const esperados = [CURA_COMUN, ...HECHIZOS_ARMA[arma].filter((x) => x.nivel <= nivel).map((x) => x.hechizo)];
    if (new Set(ab).size !== ab.length || ab.some((s) => !permitidos.has(s))) malAjeno++;
    if (esperados.length !== ab.length || esperados.some((s) => !ab.includes(s))) malAbierto++;
    if (h.some((x) => x.abierto !== (x.hechizo === CURA_COMUN || HECHIZOS_ARMA[arma].find((y) => y.hechizo === x.hechizo).nivel <= nivel))) malAbierto++;

    const nuevo = ordenValido(arma, nivel, []);
    const llenos = nuevo.filter((s) => s !== null);
    if (llenos.some((s) => !ab.includes(s))) malAjeno++;
    if (ab.some((s) => !llenos.includes(s))) malFalta++;
    if (new Set(llenos).size !== llenos.length || nuevo.length !== 4) malRep++;
    if (nuevo[2] !== CURA_COMUN) malCura++;
    if (!igual(ordenValido(arma, nivel, nuevo), nuevo)) malEstable++;

    const raro = ordenValido(arma, nivel, [null, 'no.existe', arma, 'mend', 'sobra', 'ember']);
    if (raro.length !== 4 || new Set(raro.filter(Boolean)).size !== raro.filter(Boolean).length || ab.some((s) => !raro.includes(s))) malRep++;
    if (!igual(ordenValido(arma, nivel, raro), raro)) malEstable++;

    const corto = ordenValido(arma, nivel, [ab[ab.length - 1]]);
    if (corto.length !== 4 || corto[2] !== CURA_COMUN || ab.some((s) => !corto.includes(s))) malRep++;
    if (!igual(ordenValido(arma, nivel, corto), corto)) malEstable++;
  }
}
dice(malHuecos === 0, 'huecosDe da 4 huecos distintos y solo del arma (niveles 1..99)');
dice(malAjeno === 0, 'nunca aparece un hechizo ajeno');
dice(malAbierto === 0, 'abiertosDe coincide con la tabla de niveles');
dice(malFalta === 0, 'nunca falta un hechizo abierto');
dice(malRep === 0, 'nunca hay repetidos ni huecos de mas o de menos');
dice(malEstable === 0, 'ordenValido es estable al aplicarla dos veces');
dice(malCura === 0, 'en orden nuevo la cura va en la posicion 2');

// orden elegido por el jugador: se conserva y los que falten llenan los huecos libres
const arm = 'weapon.cracked_sword';
const propio = ordenValido(arm, 6, ['ember', null, 'mend', null]);
dice(igual(propio, ['ember', 'guard_break', 'mend', null]), 'conserva el orden y rellena el hueco libre', JSON.stringify(propio));
const cambio = ordenValido(arm, 22, [null, 'whirl', null, 'ember']);
dice(igual(cambio, ['guard_break', 'whirl', 'mend', 'ember']), 'conserva posiciones validas y coloca la cura en el tercer hueco', JSON.stringify(cambio));
const filtrado = ordenValido(arm, 1, ['ember', 'whirl', 'mend', 'ember']);
dice(igual(filtrado, ['guard_break', null, 'mend', null]), 'quita cerrados y repetidos', JSON.stringify(filtrado));
const vacio = ordenValido(arm, 1, []);
dice(igual(vacio, ['guard_break', null, 'mend', null]), 'orden vacio se completa con lo abierto', JSON.stringify(vacio));
const largo = ordenValido(arm, 22, ['ember', 'whirl', 'mend', 'guard_break', 'ember', 'whirl']);
dice(largo.length === 4 && igual(largo, ['ember', 'whirl', 'mend', 'guard_break']), 'longitud distinta de 4 se recorta a 4', JSON.stringify(largo));
const basura = ordenValido(arm, 22, /** @type {any} */ ([123, {}, 'mentira', undefined]));
dice(basura.length === 4 && basura[2] === CURA_COMUN && basura.includes('guard_break') && basura.includes('ember') && basura.includes('whirl'), 'ids inexistentes o basura se descartan', JSON.stringify(basura));
const noArray = ordenValido(arm, 6, /** @type {any} */ (null));
dice(noArray.length === 4 && noArray[2] === CURA_COMUN && noArray.includes('ember') && noArray.includes('guard_break'), 'orden no-array se trata como vacio', JSON.stringify(noArray));

console.log(mal === 0 ? '\nTODO BIEN' : `\n${mal} FALLOS`);
process.exit(mal === 0 ? 0 : 1);
