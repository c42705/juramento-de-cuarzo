// Foto de la historia en muchos momentos distintos, para comprobar que un cambio de estructura no altera nada.
//   node tools/contenido/foto.mjs guarda antes      node tools/contenido/foto.mjs compara antes
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), [modo = 'compara', nombre = 'antes'] = process.argv.slice(2), F = `${R}/.pruebas/contenido/${nombre}.json`;
export async function carga(codigo) {
  const r = await build({ stdin: { contents: codigo, resolveDir: R, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error', loader: { '.png': 'text' } });
  return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
}
/** momentos de la historia: siempre los mismos, con todo lo que miran misiones y dialogos */
export function momentos(base, n = 600) {
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), si = (p = 0.5) => r() < p, de = (l) => l[Math.floor(r() * l.length)];
  const zonas = ['vado_ceniza', 'prados_ceniza', 'vega_cuarzo', 'sendero_molino', 'sima_cuarzo', 'alto_sello', 'claustro_juicio', 'bosque_petrificado', 'marisma_sal', 'cumbres_heladas', 'minas_cuarzo'];
  const piezas = ['bosque_petrificado:S10_18', 'bosque_petrificado:c10_20', 'marisma_sal:i4_3', 'marisma_sal:i14_19', 'marisma_sal:c9_18', 'cumbres_heladas:i4_7', 'cumbres_heladas:i16_11', 'cumbres_heladas:i15_18', 'cumbres_heladas:c10_2', 'minas_cuarzo:l17_9', 'minas_cuarzo:l18_14', 'minas_cuarzo:l18_16', 'minas_cuarzo:c17_19'];
  return Array.from({ length: n }, () => {
    const p = structuredClone(base), t = r();
    p.zone = de(zonas); p.coins = de([0, 20, 149, 150, 151, 900]); p.inventory = { quartz_key: si(0.4) ? 1 : 0, crystal_splinter: de([0, 2, 3, 5]), blind_king_crown: si(0.2) ? 1 : 0 };
    p.wellOpened = si(0.3); p.millToll = de(['unresolved', 'paid', 'refused']); p.bossesDefeated = { centinela: si(t), maren: si(t), rey_ciego: si(t * 0.8) };
    p.barreraVegaAbierta = si(0.4); p.centinelaEnfurecido = si(0.2); p.endingReached = si(0.2) ? 'ending_ash' : null;
    p.discoveredRooms = zonas.filter(() => si(0.5)); p.mazmorras = piezas.filter(() => si(0.45));
    p.unlockedWeapons = ['weapon.cracked_sword', ...['weapon.frost_fang', 'weapon.quartz_dagger'].filter(() => si(0.4))]; p.ownedEquipment = ['armor.marked_rags', ...['armor.ash_vest', 'acc.swift_boots'].filter(() => si(0.3))];
    p.pendingBossDrops = p.bossesDefeated.rey_ciego && si(0.5) ? [{ id: 'drop_rey_ciego', custodian: 'rey_ciego' }] : [];
    p.activeSideQuestId = de([null, 'sq_marsh', 'sq_mill_toll', 'sq_peaks']);
    return p;
  });
}
if (process.argv[1] === import.meta.filename) {
  const m = await carga(`export * from './src/data/quests'; export * from './src/data/narrative'; export { createDefaultProgress } from './src/systems/storage';`);
  const E = momentos(m.createDefaultProgress()), LIN = (n) => (n.lines?.length ? n.lines : [{ speaker: n.speaker, side: n.side ?? (n.portrait?.includes('sela') ? 'left' : 'right'), portrait: n.portrait, expression: n.expression, text: n.text }]);
  const foto = {
    misiones: m.QUESTS.map((q) => ({ id: q.id, type: q.type, title: q.title, short: q.shortObjective, desc: q.description, zona: q.targetZone, inter: q.targetInteractableId ?? null, jefe: q.targetBossKind ?? null })),
    pasos: E.map((p) => m.QUESTS.map((q) => [q.isAvailable(p), q.isCompleted(p), q.nextStep(p)])),
    activas: E.map((p) => m.getTrackedQuests(p).map((q) => q.id)),
    dialogos: Object.fromEntries(Object.entries(m.DIALOGUES).map(([k, n]) => [k, { lineas: LIN(n), habla: n.speaker, retrato: n.npcPortrait ?? LIN(n).find((l) => l.side === 'right' && l.portrait)?.portrait ?? null, opciones: n.choices.map((c) => [c.label, c.nextNode ?? null, E.slice(0, 120).map((p) => +(!c.condition || Boolean(c.condition(p)))).join('')]) }])),
    finales: m.ENDINGS, zonas: m.ZONE_META,
  };
  if (modo === 'guarda') { fs.writeFileSync(F, JSON.stringify(foto)); console.log('guardada', F, foto.misiones.length, 'misiones', Object.keys(foto.dialogos).length, 'dialogos'); } else {
    const a = JSON.parse(fs.readFileSync(F, 'utf8')); delete a.objetivo; const b = JSON.parse(JSON.stringify(foto)); let mal = 0;
    const ve = (x, y, ruta) => { if (mal > 25) return; if (x && y && typeof x === 'object' && typeof y === 'object') { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) ve(x[k], y[k], ruta + '.' + k); } else if (x !== y) { mal++; console.log('DISTINTO', ruta, '\n   antes', JSON.stringify(x)?.slice(0, 200), '\n   ahora', JSON.stringify(y)?.slice(0, 200)); } };
    ve(a, b, ''); console.log(mal ? `${mal} diferencias` : 'IDENTICO: misiones, dialogos, finales y zonas en 600 momentos'); process.exit(mal ? 1 : 0);
  }
}
