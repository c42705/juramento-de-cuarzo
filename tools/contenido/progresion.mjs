// Simula sin graficos una partida normal (cada zona una vez, sus misiones y cofres) con las funciones reales del juego.
// Imprime por zona: nivel al entrar y al salir, tajos para vencer a un comun y golpes que aguanta Sela.
// Ajusta FACTOR_EXP / EXP_MULT en src/systems/nivel.ts hasta que Sela llegue en rango al Centinela, Maren y Rey Ciego.
// Uso: node tools/contenido/progresion.mjs
import { build } from 'esbuild';
import path from 'path';

const R = path.resolve(import.meta.dirname, '../..');
const r = await build({
  stdin: {
    contents: `
      export * from './src/systems/nivel';
      export { vidaMaxima } from './src/systems/progression';
      export { getStats } from './src/juego/combateSela';
      export { refuerza } from './src/juego/refuerzos';
      export { PLANOS } from './src/data/mazmorras';
      export { ENEMY_ARCHETYPES } from './src/systems/combat';
      export { SUBJEFES } from './src/data/subjefes';
      export { RIVALES, MISIONES } from './src/contenido/carga';
      export { cumple, cierra, EXP_MISION } from './src/contenido/motor';
      export { createDefaultProgress } from './src/systems/storage';
      export { WEAPONS, EQUIPMENT } from './src/data/items';
    `,
    resolveDir: R,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
  loader: { '.png': 'text' },
});
const M = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
const {
  FACTOR_EXP, NIVEL_CORTE_EXP, FACTOR_EXP_ALTO, EXP_MULT_LLAVE, NIVELES_OJOS,
  EXP, NIVEL_ZONA, NIVEL_CUSTODIO, nivelDeZona, nivelCustodio, aguante, escalaNivel, potencia,
  crecimiento, expComun, vidaComun, vidaMaxima, topeDanoComun, ganaExp, getStats, refuerza,
  PLANOS, ENEMY_ARCHETYPES, SUBJEFES, RIVALES, MISIONES, cumple, cierra, createDefaultProgress,
} = M;

const ORDEN = [
  'vado_ceniza', 'prados_ceniza', 'sendero_molino', 'marisma_sal', 'balsa_hundida', 'altar_helado',
  'cripta_ceniza', 'camara_horno', 'capilla_escarcha', 'abside_coro', 'vega_cuarzo',
  'claustro_juicio', 'bosque_petrificado', 'raiz_padre', 'sima_cuarzo',
  'minas_cuarzo', 'veta_madre', 'cumbres_heladas', 'campanario_viento', 'alto_sello',
];
const JEFES = { vega_cuarzo: 'centinela', sima_cuarzo: 'maren', alto_sello: 'rey_ciego' };
const SUB_KINDS = new Set(SUBJEFES.map((s) => s.id));
const NOMBRE = {
  vado_ceniza: 'Vado Ceniza', prados_ceniza: 'Prados', sendero_molino: 'Sendero', marisma_sal: 'Marisma',
  balsa_hundida: 'Balsa', altar_helado: 'Altar Helado', cripta_ceniza: 'Cripta', camara_horno: 'Camara',
  capilla_escarcha: 'Capilla', abside_coro: 'Abside', vega_cuarzo: 'Vega', claustro_juicio: 'Claustro',
  bosque_petrificado: 'Bosque', raiz_padre: 'Raiz Padre', sima_cuarzo: 'Sima', minas_cuarzo: 'Minas',
  veta_madre: 'Veta Madre', cumbres_heladas: 'Cumbres', campanario_viento: 'Campanario', alto_sello: 'Alto Sello',
};

// Equipo normal de cada tramo (mismo criterio que la tabla del informe, apartado 2)
function equipoDe(nivel) {
  if (nivel < 10) return { weapon: 'weapon.cracked_sword', armor: 'armor.marked_rags', acc: 'acc.none' };
  if (nivel < 30) return { weapon: 'weapon.ash_greatsword', armor: 'armor.ash_vest', acc: 'acc.salt_shell' };
  if (nivel < 50) return { weapon: 'weapon.sun_edge', armor: 'armor.sentinel_cuirass', acc: 'acc.amber_heart' };
  if (nivel < 70) return { weapon: 'weapon.night_verdict', armor: 'armor.frost_mantle', acc: 'acc.miner_lamp' };
  return { weapon: 'weapon.night_verdict', armor: 'armor.eternal_regalia', acc: 'acc.summit_bell' };
}

function statsDe(progress, nivel = progress.level) {
  const eq = equipoDe(nivel);
  const arm = M.EQUIPMENT[eq.armor], acc = M.EQUIPMENT[eq.acc];
  const pseudo = { progress: { ...progress, level: nivel, equippedWeapon: eq.weapon, equippedArmor: eq.armor, equippedAccessory: eq.acc }, isNightTime: () => false, iceWallDefTimer: 0 };
  const st = getStats.call(pseudo);
  st.maxHp = vidaMaxima(nivel, arm.hpBonus, acc.hpBonus);
  return { ...st, eq };
}

function tajoNormal(atk, nivel) {
  return Math.min(9999, Math.max(4, Math.round(atk * 1 * potencia(nivel))));
}

function danoRecibido(arch, nivelEnemigo, nivelSela, st) {
  const esc = escalaNivel(nivelEnemigo);
  const atk = Math.round(arch.atk * 1.15 * esc.dmgMult); // enfurece() de un comun
  const golpe = M.golpeRival(nivelEnemigo, nivelSela);
  let d = Math.max(4, Math.round(atk * golpe - st.def * 0.65 * aguante(nivelSela)));
  if (nivelEnemigo <= nivelSela + 1) d = Math.min(d, topeDanoComun(st.maxHp));
  return d;
}

function baseSpawns(zona, progress) {
  const lista = [];
  let i = 0;
  const pos = () => [50 + (i % 8) * 4, 50 + (i++ % 4) * 3];
  const p = PLANOS[zona];
  if (p) for (const e of Object.values(p.enemigos)) {
    const [x, z] = pos();
    lista.push({ id: `${zona}_${e.kind}_${i}`, kind: e.kind, x, z });
  }
  for (const [id, rv] of Object.entries(RIVALES)) {
    if (rv.zona !== zona || !cumple(progress, rv.aparece)) continue;
    const [x, z] = pos();
    lista.push({ id, kind: rv.tipo, x, z });
  }
  const jefe = JEFES[zona];
  if (jefe) {
    const [x, z] = pos();
    lista.push({ id: `boss_${jefe}`, kind: jefe, x, z, isBoss: true });
  }
  return lista;
}

function comunasDeZona(zona, progress) {
  const spawns = baseSpawns(zona, progress);
  const mock = {
    id: zona, enemySpawns: spawns, colliders: [],
    bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
  };
  const todos = refuerza(mock, progress, [0, 0], (s) => Boolean(ENEMY_ARCHETYPES[s.kind].isBoss));
  return todos.filter((s) => !ENEMY_ARCHETYPES[s.kind].isBoss && !SUB_KINDS.has(s.kind)).map((s) => s.kind);
}

const progress = createDefaultProgress();
const filas = [];
const checkpoints = {};
const totalExp = { comun: 0, subjefe: 0, custodio: 0, mision: 0, cofre: 0 };
const darExp = (tipo, cantidad) => { totalExp[tipo] += cantidad; ganaExp(progress, cantidad); };

for (const zona of ORDEN) {
  const entrada = progress.level;
  progress.zone = zona;
  if (!progress.discoveredRooms.includes(zona)) progress.discoveredRooms.push(zona);
  const nivelComun = nivelDeZona(zona, entrada);
  const tipos = comunasDeZona(zona, progress);
  let nComunes = tipos.length;
  const combates = [...new Set(tipos)].map((kind) => ({ kind, nivelEnemigo: nivelComun, nivelSela: entrada }));
  // Primero los comunes de la zona (con nivel congelado al entrar) y luego lo demas, como en una pasada normal
  for (const _ of tipos) darExp('comun', EXP.comun(nivelComun));

  // Misiones secundarias de la zona
  for (const [id, m] of Object.entries(MISIONES)) {
    if (m.tipo !== 'secundaria' || m.zona !== zona) continue;
    if (m.disponible !== undefined && !cumple(progress, m.disponible)) continue;
    const S = cierra(progress, id, m);
    for (const s of S) if (s.que === 'exp') darExp('mision', s.cantidad);
  }
  // Cofre principal de cada mazmorra (solo si el plano tiene cofres) segun el nivel de su zona
  if (PLANOS[zona]?.cofres?.length) darExp('cofre', EXP.cofre(NIVEL_ZONA[zona][0]));
  // Subjefe de la sala
  const sub = SUBJEFES.find((s) => s.zona === zona);
  if (sub) {
    darExp('subjefe', EXP.subjefe(sub.nivel, Boolean(sub.llave)));
    progress.subjefesVencidos[sub.fragmento] = true;
  }
  // Custodio
  const jefe = JEFES[zona];
  if (jefe) {
    checkpoints[jefe] = { nivel: entrada, nivelComun };
    const nivelJefe = nivelCustodio(jefe, entrada);
    checkpoints[jefe].nivelJefe = nivelJefe;
    darExp('custodio', EXP.custodio(nivelJefe));
    progress.bossesDefeated[jefe] = true;
  }
  // Rivales que aparecen tras vencer al custodio de la zona (Vega y Sima): se limpian al volver a cruzar
  if (jefe && (zona === 'vega_cuarzo' || zona === 'sima_cuarzo')) {
    const nivelPost = nivelDeZona(zona, progress.level);
    const post = comunasDeZona(zona, progress);
    nComunes += post.length;
    for (const kind of new Set(post)) combates.push({ kind, nivelEnemigo: nivelPost, nivelSela: progress.level });
    for (const _ of post) darExp('comun', EXP.comun(nivelPost));
  }

  let tajosMin = null, tajosMax = null, golpesMin = null, golpesMax = null;
  for (const c of combates) {
    const st = statsDe(progress, c.nivelSela);
    const arch = ENEMY_ARCHETYPES[c.kind];
    const hp = vidaComun(arch.maxHp, c.nivelEnemigo);
    const tajos = Math.ceil(hp / tajoNormal(st.atk, c.nivelSela));
    const dmg = danoRecibido(arch, c.nivelEnemigo, c.nivelSela, st);
    const golpes = Math.ceil(st.maxHp / dmg);
    tajosMin = tajosMin === null ? tajos : Math.min(tajosMin, tajos);
    tajosMax = tajosMax === null ? tajos : Math.max(tajosMax, tajos);
    golpesMin = golpesMin === null ? golpes : Math.min(golpesMin, golpes);
    golpesMax = golpesMax === null ? golpes : Math.max(golpesMax, golpes);
  }
  filas.push({
    zona: NOMBRE[zona] ?? zona, entrada, salida: progress.level, nivelComun,
    n: nComunes, tajos: tajosMin === null ? '-' : (tajosMin === tajosMax ? `${tajosMin}` : `${tajosMin}-${tajosMax}`),
    golpes: golpesMin === null ? '-' : (golpesMin === golpesMax ? `${golpesMin}` : `${golpesMin}-${golpesMax}`),
  });
}

// Comprobacion aparte: cada tipo comun en su zona, a su mismo nivel y con el equipo del tramo,
// aguanta entre 3 y 6 tajos normales y Sela aguanta >= 6 de sus golpes
let peorTajos = [99, 0], peorGolpes = [999, 0], malos = [];
const tiposZona = {};
for (const [zona, p] of Object.entries(PLANOS)) for (const e of Object.values(p.enemigos)) if (!SUB_KINDS.has(e.kind)) (tiposZona[zona] ??= new Set()).add(e.kind);
for (const rv of Object.values(RIVALES)) (tiposZona[rv.zona] ??= new Set()).add(rv.tipo);
for (const [zona, kinds] of Object.entries(tiposZona)) {
  const nivel = NIVEL_ZONA[zona][0];
  const st = statsDe(progress, nivel);
  const tajo = tajoNormal(st.atk, nivel);
  for (const kind of kinds) {
    const arch = ENEMY_ARCHETYPES[kind];
    const hp = vidaComun(arch.maxHp, nivel);
    const tajos = Math.ceil(hp / tajo);
    const dmg = danoRecibido(arch, nivel, nivel, st);
    const golpes = Math.ceil(st.maxHp / dmg);
    peorTajos = [Math.min(peorTajos[0], tajos), Math.max(peorTajos[1], tajos)];
    peorGolpes = [Math.min(peorGolpes[0], golpes), Math.max(peorGolpes[1], golpes)];
    if (tajos < 3 || tajos > 6 || golpes < 6) malos.push(`${kind}@${zona}(${nivel}): ${tajos} tajos, ${golpes} golpes`);
  }
}

console.log(`FACTOR_EXP=${FACTOR_EXP}  NIVEL_CORTE_EXP=${NIVEL_CORTE_EXP}  FACTOR_EXP_ALTO=${FACTOR_EXP_ALTO}  EXP_MULT=${JSON.stringify(EXP.MULT ?? M.EXP_MULT)}  EXP_MULT_LLAVE=${EXP_MULT_LLAVE}`);
console.log('Zona          | Nv entra | Nv sale | Nv comun | Comunes | Tajos | Golpes Sela');
console.log('--------------|----------|---------|----------|---------|-------|------------');
for (const f of filas) {
  console.log(`${f.zona.padEnd(13)} | ${String(f.entrada).padStart(8)} | ${String(f.salida).padStart(7)} | ${String(f.nivelComun).padStart(8)} | ${String(f.n).padStart(7)} | ${f.tajos.padStart(5)} | ${f.golpes.padStart(11)}`);
}
const c = checkpoints.centinela, ma = checkpoints.maren, rey = checkpoints.rey_ciego;
const finalOjos = Math.min(99, progress.level + NIVELES_OJOS);
console.log(`Centinela (Nv ${c.nivelJefe}): Sela Nv ${c.nivel} (pedido 28+-3)`);
console.log(`Maren (Nv ${ma.nivelJefe}): Sela Nv ${ma.nivel} (pedido 50+-4)`);
console.log(`Rey Ciego (Nv ${rey.nivelJefe}): Sela Nv ${rey.nivel} (pedido 80-88)`);
console.log(`EXP total: ${JSON.stringify(totalExp)}; tras Rey Ciego Nv ${progress.level} (xp ${progress.xp}); final con Ojos Abiertos (+${NIVELES_OJOS}) Nv ${finalOjos}`);
console.log(`Comunes a su mismo nivel (por zona): tajos ${peorTajos[0]}-${peorTajos[1]} (pedido 3-6), golpes que aguanta Sela ${peorGolpes[0]}-${peorGolpes[1]} (minimo 6)`);
const ok = c.nivel >= 25 && c.nivel <= 31 && ma.nivel >= 46 && ma.nivel <= 54 && rey.nivel >= 80 && rey.nivel <= 88 && !malos.length;
if (malos.length) console.log('Fuera de rango:', malos.slice(0, 8).join(' | '));
console.log(ok ? 'RESULTADO: BIEN' : 'RESULTADO: ajustar FACTOR_EXP / EXP_MULT');
process.exit(ok ? 0 : 1);
