// Guion de calculo para Encargo 65: inventario actual, propuesta de equipo Nv 34-99,
// simulacion de duracion de jefes con las formulas reales de src/, y curva de EXP
// incluyendo las tres salas nuevas (raiz_padre, veta_madre, campanario_viento).
// No modifica src/ ni contenido/.
// Uso: node tools/equilibrio_equipo.mjs
import { build } from 'esbuild';
import path from 'path';

const R = path.resolve(import.meta.dirname, '..');
const bundled = await build({
  stdin: {
    contents: `
      export * from './src/systems/nivel';
      export {
        poderArma, poderEquipo, nivelArma, nivelEquipo, nivelObjeto,
        vidaMaxima, getElementalMultiplier, calculateAbilityEffect,
        ProgressionTier, getCraftBaseMaterialQty, getCraftCatalystQty,
        getCraftCoreQty, getCraftCoinCost
      } from './src/systems/progression';
      export { getStats } from './src/juego/combateSelaBase';
      export { refuerza } from './src/juego/refuerzos';
      export { PLANOS } from './src/data/mazmorras';
      export { ENEMY_ARCHETYPES } from './src/systems/combat';
      export { SUBJEFES } from './src/data/subjefes';
      export { RIVALES, MISIONES } from './src/contenido/carga';
      export { cumple, cierra } from './src/contenido/motor';
      export { createDefaultProgress } from './src/systems/storage';
      export { WEAPONS, EQUIPMENT, ITEMS, SHOPS } from './src/data/items';
      export { CRAFT_RECIPES } from './src/data/recipes';
      export { COMBOS, LEGENDARIAS, elementoDe } from './src/data/combos';
      export { ESPECIALES, danoBaseEspecial, multDanoEspecial } from './src/data/especiales';
      export { ZONE_META } from './src/data/narrative';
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

const M = await import(
  'data:text/javascript;base64,' + Buffer.from(bundled.outputFiles[0].text).toString('base64')
);

const {
  FACTOR_EXP, EXP, EXP_MULT, NIVEL_ZONA, NIVEL_CUSTODIO, NIVEL_MAX, DANO_MAX,
  VIDA_CUSTODIO, ATK_CUSTODIO,
  nivelDeZona, nivelCustodio, aguante, escalaNivel, potencia, crecimiento,
  golpeRival, expBase, expParaSubir, ganaExp, vidaComun, vidaMaxima,
  poderArma, poderEquipo, nivelArma, nivelEquipo,
  getElementalMultiplier, getStats, refuerza,
  PLANOS, ENEMY_ARCHETYPES, SUBJEFES, RIVALES, MISIONES, cumple, cierra,
  createDefaultProgress, WEAPONS, EQUIPMENT, SHOPS, CRAFT_RECIPES,
  LEGENDARIAS, elementoDe, ESPECIALES, danoBaseEspecial, multDanoEspecial,
  ZONE_META,
} = M;

const fmtMin = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

function expAcumulada(nivelObjetivo) {
  let sum = 0;
  for (let n = 1; n < nivelObjetivo; n++) sum += expParaSubir(n);
  return sum;
}

// ============================================================================
// 1. INVENTARIO ACTUAL DE EQUIPO Y FUENTES
// ============================================================================
console.log('=== 1. INVENTARIO ACTUAL ===');

function fuenteArma(id) {
  const fuentes = [];
  if (id === 'weapon.cracked_sword') fuentes.push('Inicio');
  if (id === 'weapon.sun_edge') fuentes.push('Custodio: Centinela');
  if (id === 'weapon.frost_fang') fuentes.push('Puzle: Altar Helado');
  if (id === 'weapon.night_verdict') fuentes.push('Forja (3 partes Veredicto)');
  for (const s of Object.values(SHOPS)) if (s.weapons.includes(id)) fuentes.push(`Tienda: ${s.id}`);
  for (const rec of CRAFT_RECIPES) if (rec.resultId === id) fuentes.push(`Forja: ${rec.id} (${rec.coinCost} m)`);
  return fuentes.join(' | ') || 'Ninguna';
}

function fuenteEquipo(id) {
  const fuentes = [];
  if (id === 'armor.marked_rags' || id === 'acc.none') fuentes.push('Inicio');
  if (id === 'armor.sentinel_cuirass') fuentes.push('Custodio: Centinela');
  if (id === 'armor.frost_mantle') fuentes.push('Custodio: Maren');
  if (id === 'armor.eternal_regalia') fuentes.push('Custodio: Rey Ciego');
  for (const s of Object.values(SHOPS)) if (s.equipment.includes(id)) fuentes.push(`Tienda: ${s.id}`);
  for (const rec of CRAFT_RECIPES) if (rec.resultId === id) fuentes.push(`Forja: ${rec.id} (${rec.coinCost} m)`);
  for (const [z, p] of Object.entries(PLANOS)) {
    p.cofres.forEach((c, idx) => {
      if (c.accesorio === id) fuentes.push(`Cofre: ${z}#${idx}`);
    });
  }
  return fuentes.join(' | ') || 'HUERFANA (sin fuente)';
}

console.log('\n-- ARMAS --');
for (const w of Object.values(WEAPONS).sort((a, b) => nivelArma(a) - nivelArma(b))) {
  console.log(
    `${w.id.padEnd(22)} | ${w.name.padEnd(24)} | NvObj ${String(nivelArma(w)).padStart(2)} (IP ${String(poderArma(w)).padStart(2)}) | T${w.tier} ${w.rarity.padEnd(9)} | ATK ${String(w.atk).padStart(2)} MAG ${String(w.mag).padStart(2)} VEL ${String(w.spd).padStart(3)} | ${w.element.padEnd(8)} | ${String(w.price ?? 0).padStart(3)}m | ${fuenteArma(w.id)}`
  );
}

console.log('\n-- ARMADURAS --');
for (const g of Object.values(EQUIPMENT).filter((x) => x.slot === 'armor').sort((a, b) => nivelEquipo(a) - nivelEquipo(b))) {
  console.log(
    `${g.id.padEnd(22)} | ${g.name.padEnd(26)} | NvObj ${String(nivelEquipo(g)).padStart(2)} (IP ${String(poderEquipo(g)).padStart(2)}) | T${g.tier} ${g.rarity.padEnd(9)} | DEF ${String(g.def).padStart(2)} PV ${String(g.hpBonus).padStart(2)} MAG ${String(g.mag).padStart(2)} VEL ${String(g.spd).padStart(3)} | ${String(g.price).padStart(3)}m | ${fuenteEquipo(g.id)}`
  );
}

console.log('\n-- RELIQUIAS --');
for (const g of Object.values(EQUIPMENT).filter((x) => x.slot === 'accessory').sort((a, b) => nivelEquipo(a) - nivelEquipo(b))) {
  console.log(
    `${g.id.padEnd(22)} | ${g.name.padEnd(24)} | NvObj ${String(nivelEquipo(g)).padStart(2)} (IP ${String(poderEquipo(g)).padStart(2)}) | T${g.tier} ${g.rarity.padEnd(9)} | DEF ${String(g.def).padStart(2)} PV ${String(g.hpBonus).padStart(2)} MAG ${String(g.mag).padStart(2)} VEL ${String(g.spd).padStart(3)} | ${String(g.price).padStart(3)}m | ${fuenteEquipo(g.id)}`
  );
}

// ============================================================================
// 2. EQUIPO PROPUESTO (BORRADOR) — ESCALON CADA 10-12 NIVELES (34-99)
// ============================================================================
// Decisiones respetadas:
// - Veredicto Nocturno sigue siendo el mejor arma del tramo final (75-99; +20% ATK en Alto Sello/noche + pasiva Veredicto).
// - Regalia del Sello Eterno (DEF 16, PV 45, MAG 8, VEL 2 -> IP 63, NvObj 50) sigue siendo la mejor armadura del juego.
// - Las tres llaves de Alto Sello se funden en una reliquia que potencia al Veredicto (DECISIONES.md:217-220).
// - Colmillo de Escarcha se queda en Altar Helado; Rey Ciego no suelta arma.
// - Solo materiales ya existentes: quartz_dust, cracked_bolt, elemental_catalyst, vein_core.
const PROPUESTO_ARMAS = [
  {
    id: 'prop.w_t4_bosque',
    tramo: '40-45',
    tier: 4,
    rarity: 'RARE',
    atk: 16,
    mag: 3,
    spd: 1,
    element: 'physical',
    price: 320,
    mats: '10 polvo, 3 catalizadores, 1 nucleo',
  },
  {
    id: 'prop.w_t4_minas',
    tramo: '52-64',
    tier: 4,
    rarity: 'EPIC',
    atk: 17,
    mag: 4,
    spd: 1.5,
    element: 'night',
    price: 480,
    mats: '14 polvo, 4 catalizadores, 2 nucleos',
  },
  {
    id: 'prop.w_t5_cumbres',
    tramo: '65-75',
    tier: 5,
    rarity: 'EPIC',
    atk: 18,
    mag: 5,
    spd: 1.5,
    element: 'physical',
    price: 680,
    mats: '16 polvo, 5 catalizadores, 2 nucleos',
  },
];

const PROPUESTO_ARMADURAS = [
  {
    id: 'prop.a_t4_claustro',
    tramo: '36-45',
    tier: 3,
    rarity: 'RARE',
    def: 10,
    hpBonus: 26,
    mag: 3,
    spd: 0.5,
    price: 260,
    mats: 'Tienda Alto Sello / Cofre Claustro',
  },
  {
    id: 'prop.a_t4_minas',
    tramo: '52-64',
    tier: 4,
    rarity: 'EPIC',
    def: 13,
    hpBonus: 36,
    mag: 6,
    spd: 1,
    price: 460,
    mats: '12 polvo, 4 catalizadores, 2 nucleos',
  },
  {
    id: 'prop.a_t5_cumbres',
    tramo: '65-77',
    tier: 5,
    rarity: 'EPIC',
    def: 15,
    hpBonus: 42,
    mag: 7,
    spd: 1.5,
    price: 680,
    mats: '18 polvo, 5 catalizadores, 3 nucleos',
  },
];

const PROPUESTO_RELIQUIAS = [
  {
    id: 'prop.r_t4_bosque',
    tramo: '40-45',
    tier: 4,
    rarity: 'RARE',
    def: 3,
    hpBonus: 30,
    mag: 4,
    spd: 0.5,
    price: 280,
    mats: '10 polvo, 3 catalizadores, 1 nucleo',
  },
  {
    id: 'prop.r_t4_minas',
    tramo: '52-64',
    tier: 4,
    rarity: 'EPIC',
    def: 5,
    hpBonus: 35,
    mag: 5,
    spd: 1,
    price: 420,
    mats: '12 polvo, 4 catalizadores, 2 nucleos',
  },
  {
    id: 'prop.r_t5_cumbres',
    tramo: '65-75',
    tier: 5,
    rarity: 'EPIC',
    def: 6,
    hpBonus: 40,
    mag: 6,
    spd: 1.5,
    price: 620,
    mats: '16 polvo, 5 catalizadores, 2 nucleos',
  },
  {
    id: 'prop.r_t5_llaves',
    tramo: '77-99',
    tier: 5,
    rarity: 'LEGENDARY',
    def: 6,
    hpBonus: 40,
    mag: 6,
    spd: 2,
    price: 0,
    mats: 'Fusion de las 3 llaves en puerta de Alto Sello (DECISIONES.md)',
  },
];

console.log('\n=== 2. PROPUESTA BORRADOR (IP y NvObj con progression.ts) ===');
console.log('-- ARMAS PROPUESTAS --');
for (const w of PROPUESTO_ARMAS) {
  console.log(
    `${w.id.padEnd(20)} | Tramo ${w.tramo.padEnd(5)} | NvObj ${String(nivelArma(w)).padStart(2)} (IP ${String(poderArma(w)).padStart(2)}) | T${w.tier} ${w.rarity.padEnd(9)} | ATK ${String(w.atk).padStart(2)} MAG ${String(w.mag).padStart(2)} VEL ${String(w.spd).padStart(3)} | ${w.element.padEnd(8)} | ${String(w.price).padStart(3)}m`
  );
}
console.log(`Ref: weapon.night_verdict -> NvObj ${nivelArma(WEAPONS['weapon.night_verdict'])} (IP ${poderArma(WEAPONS['weapon.night_verdict'])}) | ATK 12 (+20% noche = +11 ATK en Alto Sello Nv 85) MAG 0 VEL 3 | Marcado+Veredicto`);

console.log('\n-- ARMADURAS PROPUESTAS --');
for (const g of PROPUESTO_ARMADURAS) {
  console.log(
    `${g.id.padEnd(20)} | Tramo ${g.tramo.padEnd(5)} | NvObj ${String(nivelEquipo(g)).padStart(2)} (IP ${String(poderEquipo(g)).padStart(2)}) | T${g.tier} ${g.rarity.padEnd(9)} | DEF ${String(g.def).padStart(2)} PV ${String(g.hpBonus).padStart(2)} MAG ${String(g.mag).padStart(2)} VEL ${String(g.spd).padStart(3)} | ${String(g.price).padStart(3)}m`
  );
}
console.log(`Ref: armor.eternal_regalia -> NvObj ${nivelEquipo(EQUIPMENT['armor.eternal_regalia'])} (IP ${poderEquipo(EQUIPMENT['armor.eternal_regalia'])}) | DEF 16 PV 45 MAG 8 VEL 2`);

console.log('\n-- RELIQUIAS PROPUESTAS --');
for (const g of PROPUESTO_RELIQUIAS) {
  console.log(
    `${g.id.padEnd(20)} | Tramo ${g.tramo.padEnd(5)} | NvObj ${String(nivelEquipo(g)).padStart(2)} (IP ${String(poderEquipo(g)).padStart(2)}) | T${g.tier} ${g.rarity.padEnd(9)} | DEF ${String(g.def).padStart(2)} PV ${String(g.hpBonus).padStart(2)} MAG ${String(g.mag).padStart(2)} VEL ${String(g.spd).padStart(3)} | ${String(g.price).padStart(3)}m`
  );
}

// ============================================================================
// 3. SIMULACION DE DURACION DE JEFES (FORMULAS REALES DE src/)
// ============================================================================
const ALL_WEAPONS = { ...WEAPONS };
for (const w of PROPUESTO_ARMAS) ALL_WEAPONS[w.id] = w;
const ALL_GEAR = { ...EQUIPMENT };
for (const g of [...PROPUESTO_ARMADURAS, ...PROPUESTO_RELIQUIAS]) ALL_GEAR[g.id] = g;

function statsReales(nivel, wid, aid, rid, zone = 'alto_sello', isNight = false) {
  const cr = crecimiento(nivel);
  const w = ALL_WEAPONS[wid];
  const a = ALL_GEAR[aid];
  const r = ALL_GEAR[rid];
  if (WEAPONS[wid] && EQUIPMENT[aid] && EQUIPMENT[rid]) {
    const pseudo = {
      progress: { level: nivel, equippedWeapon: wid, equippedArmor: aid, equippedAccessory: rid, zone },
      isNightTime: () => isNight,
      iceWallDefTimer: 0,
    };
    const st = getStats.call(pseudo);
    return { ...st, maxHp: vidaMaxima(nivel, a.hpBonus, r.hpBonus), weapon: w, armor: a, acc: r };
  }
  const nightEffective = isNight || Boolean(ZONE_META[zone]?.isNight);
  let atk = 12 + cr.atk + w.atk;
  if (wid === 'weapon.night_verdict' && nightEffective) atk = Math.round(atk * 1.2);
  return {
    atk,
    mag: 6 + cr.mag + w.mag + a.mag + r.mag,
    def: cr.def + a.def + r.def,
    spd: 5.4 + (w.spd + a.spd + r.spd) * 0.42,
    maxHp: vidaMaxima(nivel, a.hpBonus, r.hpBonus),
    weapon: w,
    armor: a,
    acc: r,
  };
}

function elementoLogico(wid) {
  if (WEAPONS[wid]) return elementoDe(wid);
  const w = ALL_WEAPONS[wid];
  if (w.element === 'fire') return 'fuego';
  if (w.element === 'frost') return 'escarcha';
  if (w.element === 'night') return 'noche';
  if (w.element === 'crystal') return 'cuarzo';
  return 'acero';
}

function multElementalJefe(wElem, boss) {
  let elemMult = getElementalMultiplier(wElem, boss.element);
  if (boss.esSubjefe && boss.weakness === wElem) elemMult = Math.max(elemMult, 1.5);
  if (boss.weakness2 === wElem) elemMult = Math.max(elemMult, 1.5);
  if (elemMult === 1.0 && (boss.weakness === wElem || (boss.kind === 'rey_ciego' && wElem === 'crystal'))) {
    elemMult = 1.5;
  }
  return elemMult;
}

// Supuestos explicitos del modelo humano (calibrado contra Maren 2:30-9:00 y nivel.ts:201-202: 80s robot ≈ 4 min humanos):
// - golpesPorSeg = 1.56 (1.72 con Hoja de Vado por pasiva +4..16% vel)
// - multGolpeMedio = 1.22 (cadena ddd / ddddf / fff en src/data/combos.ts)
// - comboMult = 1.20 (media de +20%, tope +40% en src/juego/danoEnemigo.ts:184)
// - ampUptime = 0.18 (0.34 con Veredicto por Marcado) -> x1.25 durante estado (src/systems/progression.ts:183-186)
// - critFactor = 1.25 si isWeak, 1.04 si no (16% aleatorio, src/juego/danoEnemigo.ts:188-189)
// - fase III custodios: x0.9 acero, x0.6 resto (src/juego/danoEnemigo.ts:192-193)
// - corte fase II -> III al 30% PV (src/juego/danoEnemigo.ts:346) -> PV reales custodio = 1X + 1.4X + 2X = 4.4X
// - especial (L/R2): 1 uso cada 10 s reales (shieldMaxCooldown en src/main.ts:182), sin devolver ATB
// - uptimeHumano = 0.333 en custodios (+14.2 s transiciones voz/recarga), 0.38 en subjefes sin transiciones
// - mecanicas subjefe (src/juego/bichos.ts:796-816): Perforador 0.78, Juez 0.84 (fuego) / 0.74 (resto), Viejo 1.05 (fuego) / 0.94 (resto)
function simularJefe({
  boss,
  nivelSela,
  wid,
  aid,
  rid,
  isNight = false,
  uptimeHumano = boss.isBoss ? 0.333 : 0.38,
  relLlavesVeredicto = false,
  vidaBaseOverride = null,
}) {
  const st = statsReales(nivelSela, wid, aid, rid, boss.zona, isNight);
  const wElem = st.weapon.element;
  const elLog = elementoLogico(wid);
  const elemMult = multElementalJefe(wElem, boss);
  const isWeak = elemMult > 1.05;
  const critFactor = isWeak ? 1.25 : 1 + 0.16 * 0.25;
  const esLeg = Boolean(LEGENDARIAS[wid]);
  const comboMult = 1.20;
  const ampMult = 1 + (wid === 'weapon.night_verdict' ? 0.34 : 0.18) * 0.25;

  let mecanicaMult = 1.0;
  if (boss.kind === 'perforador_geoda') mecanicaMult = 0.78;
  if (boss.kind === 'juez_campana') mecanicaMult = wElem === 'fire' ? 0.84 : 0.74;
  if (boss.kind === 'viejo_ambar') mecanicaMult = wElem === 'fire' ? 1.05 : 0.94;

  const golpesPorSeg = wid === 'weapon.vado_blade' ? 1.72 : 1.56;
  const multGolpeMedio = 1.22;
  const pot = potencia(nivelSela);

  function dpsDeFase(fase) {
    const duro = boss.isBoss && fase === 3 ? (elLog === 'acero' ? 0.9 : 0.6) : 1.0;
    const baseHit = st.atk * multGolpeMedio;
    const dmgHit = Math.min(
      DANO_MAX,
      Math.max(4, Math.round(baseHit * elemMult * critFactor * comboMult * ampMult * mecanicaMult * duro * pot))
    );
    let dps = dmgHit * golpesPorSeg;

    if (esLeg) {
      const multVer = wid === 'weapon.night_verdict' && relLlavesVeredicto ? 1.15 : 1.0;
      const dmgExtra = Math.min(
        DANO_MAX,
        Math.round(st.atk * 2.7 * 0.75 * multVer * elemMult * critFactor * mecanicaMult * duro * pot)
      );
      dps += dmgExtra / 3.8;
    }

    if (wElem === 'fire') {
      const burnTick = Math.min(DANO_MAX, Math.round(0.35 * st.atk * elemMult * duro * pot));
      dps += burnTick * 0.65;
    }

    const espDef = ESPECIALES[wid];
    let espBase;
    if (esLeg) {
      const sumaLeg = wid === 'weapon.sun_edge' ? 6 * 1.15 : wid === 'weapon.frost_fang' ? 5 * 0.8 + 1.6 : 5 * 0.7 + 2.0;
      espBase = (st.atk + st.mag * 0.6) * sumaLeg * multDanoEspecial(nivelSela);
    } else {
      espBase = danoBaseEspecial(st.atk, st.mag) * (espDef?.mult ?? 1.0) * multDanoEspecial(nivelSela);
    }
    const golpesEsp = esLeg ? 6 : (espDef?.golpes ?? 1);
    const dmgEspTotal = golpesEsp > 1
      ? golpesEsp * Math.min(DANO_MAX, Math.round((espBase / golpesEsp) * elemMult * critFactor * mecanicaMult * duro * pot))
      : Math.min(DANO_MAX, Math.round(espBase * elemMult * critFactor * mecanicaMult * duro * pot));
    dps += dmgEspTotal / 10.0;

    return { dpsTotal: dps, dmgHit, duro };
  }

  const vidaBase = vidaBaseOverride ?? boss.vidaBase;
  const hpFase1 = Math.round(vidaBase * potencia(boss.nivel));
  const f1 = dpsDeFase(1);
  let segContinuo = 0;
  let segHumano = 0;
  let hpTotal = 0;

  if (boss.isBoss) {
    const hpF1 = hpFase1;
    const hpF2 = Math.round(hpFase1 * 2 * 0.7); // corte fase III al 30% PV
    const hpF3 = hpFase1 * 2;
    hpTotal = hpF1 + hpF2 + hpF3; // 4.4X reales
    const f2 = dpsDeFase(2);
    const f3 = dpsDeFase(3);
    segContinuo = hpF1 / f1.dpsTotal + hpF2 / f2.dpsTotal + hpF3 / f3.dpsTotal;
    segHumano = segContinuo / uptimeHumano + 14.2;
  } else {
    hpTotal = hpFase1;
    segContinuo = hpTotal / f1.dpsTotal;
    segHumano = segContinuo / uptimeHumano;
  }

  const golpeMult = golpeRival(boss.nivel, nivelSela);
  const dmgRecibidoF1 = Math.max(4, Math.round(boss.ataque * golpeMult - st.def * 0.65 * aguante(nivelSela)));
  const dmgRecibidoF3 = boss.isBoss
    ? Math.max(4, Math.round(boss.ataque * 1.28 * golpeMult - st.def * 0.65 * aguante(nivelSela)))
    : dmgRecibidoF1;

  return {
    hpTotal,
    atkSela: st.atk,
    defSela: st.def,
    maxHpSela: st.maxHp,
    elemMult,
    dmgHitF1: f1.dmgHit,
    dpsF1: Math.round(f1.dpsTotal),
    segContinuo: Math.round(segContinuo),
    segHumano: Math.round(segHumano),
    dmgRecibidoF1,
    dmgRecibidoF3,
    golpesAguantaF1: Math.ceil(st.maxHp / dmgRecibidoF1),
    golpesAguantaF3: Math.ceil(st.maxHp / dmgRecibidoF3),
  };
}

function creaBoss(kind, nivelOverride) {
  const arch = ENEMY_ARCHETYPES[kind];
  const sub = SUBJEFES.find((s) => s.id === kind);
  if (arch.isBoss) {
    const zona = kind === 'centinela' ? 'vega_cuarzo' : kind === 'maren' ? 'sima_cuarzo' : 'alto_sello';
    return {
      kind, name: arch.name, isBoss: true, esSubjefe: false, zona,
      nivel: nivelOverride ?? NIVEL_CUSTODIO[kind],
      vidaBase: VIDA_CUSTODIO[kind], ataque: ATK_CUSTODIO[kind],
      element: arch.element, weakness: arch.weakness, weakness2: arch.weakness2,
    };
  }
  return {
    kind, name: arch.name, isBoss: false, esSubjefe: true, zona: sub.zona,
    nivel: sub.nivel, vidaBase: sub.vida, ataque: sub.ataque,
    element: arch.element, weakness: arch.weakness, weakness2: arch.weakness2,
  };
}

console.log('\n=== 3A. MAREN (Nv 50, Sela Nv 47): TODAS LAS ARMAS ACTUALES ===');
const maren = creaBoss('maren');
for (const wid of Object.keys(WEAPONS)) {
  const r = simularJefe({ boss: maren, nivelSela: 47, wid, aid: 'armor.sentinel_cuirass', rid: 'acc.amber_heart', isNight: false });
  console.log(
    `${wid.padEnd(22)} | elem ${String(r.elemMult).padEnd(3)} | hitF1 ${String(r.dmgHitF1).padStart(4)} | DPS1 ${String(r.dpsF1).padStart(5)} | Cont ${fmtMin(r.segContinuo)} (${String(r.segContinuo).padStart(3)}s) | Hum ${fmtMin(r.segHumano)} (${String(r.segHumano).padStart(3)}s)`
  );
}

console.log('\n=== 3B. CINCO JEFES: EQUIPO DE HOY vs PROPUESTO ===');
const ESCENARIOS = [
  {
    etiqueta: 'Viejo del Ambar 45 (Sela Nv 45)',
    boss: creaBoss('viejo_ambar'),
    nivelSela: 45,
    hoy: { wid: 'weapon.sun_edge', aid: 'armor.sentinel_cuirass', rid: 'acc.amber_heart', night: false },
    hoyAlt: { wid: 'weapon.ash_greatsword', aid: 'armor.sentinel_cuirass', rid: 'acc.amber_heart', night: false },
    prop: { wid: 'prop.w_t4_bosque', aid: 'prop.a_t4_claustro', rid: 'prop.r_t4_bosque', night: false },
  },
  {
    etiqueta: 'Maren 50 (Sela Nv 47)',
    boss: creaBoss('maren'),
    nivelSela: 47,
    hoy: { wid: 'weapon.sun_edge', aid: 'armor.sentinel_cuirass', rid: 'acc.amber_heart', night: false },
    hoyAlt: { wid: 'weapon.frost_fang', aid: 'armor.sentinel_cuirass', rid: 'acc.amber_heart', night: false },
    prop: { wid: 'prop.w_t4_bosque', aid: 'prop.a_t4_claustro', rid: 'prop.r_t4_bosque', night: false },
  },
  {
    etiqueta: 'Perforador 64 (Sela Nv 64)',
    boss: creaBoss('perforador_geoda'),
    nivelSela: 64,
    hoy: { wid: 'weapon.frost_fang', aid: 'armor.frost_mantle', rid: 'acc.miner_lamp', night: false },
    hoyAlt: { wid: 'weapon.sun_edge', aid: 'armor.frost_mantle', rid: 'acc.miner_lamp', night: false },
    prop: { wid: 'prop.w_t4_minas', aid: 'prop.a_t4_minas', rid: 'prop.r_t4_minas', night: false },
  },
  {
    etiqueta: 'Juez 77 (Sela Nv 77)',
    boss: creaBoss('juez_campana'),
    nivelSela: 77,
    hoy: { wid: 'weapon.sun_edge', aid: 'armor.frost_mantle', rid: 'acc.summit_bell', night: false },
    hoyAlt: { wid: 'weapon.frost_fang', aid: 'armor.frost_mantle', rid: 'acc.summit_bell', night: false },
    prop: { wid: 'prop.w_t5_cumbres', aid: 'prop.a_t5_cumbres', rid: 'prop.r_t5_cumbres', night: false },
  },
  {
    etiqueta: 'Rey Ciego 85 (Sela Nv 85; Alto Sello siempre noche)',
    boss: creaBoss('rey_ciego', 85),
    nivelSela: 85,
    hoy: { wid: 'weapon.night_verdict', aid: 'armor.frost_mantle', rid: 'acc.summit_bell', night: true },
    hoyAlt: { wid: 'weapon.frost_fang', aid: 'armor.frost_mantle', rid: 'acc.summit_bell', night: true },
    prop: { wid: 'weapon.night_verdict', aid: 'prop.a_t5_cumbres', rid: 'prop.r_t5_llaves', night: true, relLlavesVeredicto: true },
    propAlt: { wid: 'prop.w_t5_cumbres', aid: 'prop.a_t5_cumbres', rid: 'prop.r_t5_cumbres', night: true },
  },
];

for (const sc of ESCENARIOS) {
  const hp0 = simularJefe({ boss: sc.boss, nivelSela: sc.nivelSela, ...sc.hoy, isNight: sc.hoy.night }).hpTotal;
  console.log(`\n-- ${sc.etiqueta} (HP total jefe: ${hp0}, base: ${sc.boss.vidaBase}) --`);
  for (const [k, cfg] of [['Hoy (opt)', sc.hoy], ['Hoy (alt)', sc.hoyAlt], ['Propuesto', sc.prop], ...(sc.propAlt ? [['Prop (no-leg)', sc.propAlt]] : [])]) {
    const r = simularJefe({ boss: sc.boss, nivelSela: sc.nivelSela, wid: cfg.wid, aid: cfg.aid, rid: cfg.rid, isNight: cfg.night, relLlavesVeredicto: Boolean(cfg.relLlavesVeredicto) });
    console.log(
      `  ${k.padEnd(13)} | ${cfg.wid.padEnd(20)} | elem ${String(r.elemMult).padEnd(3)} | ATK ${String(r.atkSela).padStart(2)} DEF ${String(r.defSela).padStart(2)} PV ${String(r.maxHpSela).padStart(3)} | hitF1 ${String(r.dmgHitF1).padStart(4)} | DPS1 ${String(r.dpsF1).padStart(5)} | Cont ${fmtMin(r.segContinuo)} | Hum ${fmtMin(r.segHumano)} (${String(r.segHumano).padStart(3)}s) | DmgRec ${String(r.dmgRecibidoF1).padStart(3)}/${String(r.dmgRecibidoF3).padStart(3)} (${r.golpesAguantaF1}/${r.golpesAguantaF3}g)`
    );
  }
  // Vida base recomendada para ~4:00 humanos con el equipo propuesto
  if (!sc.boss.isBoss) {
    const rp = simularJefe({ boss: sc.boss, nivelSela: sc.nivelSela, wid: sc.prop.wid, aid: sc.prop.aid, rid: sc.prop.rid, isNight: sc.prop.night });
    const vida4min = Math.round(sc.boss.vidaBase * (240 / rp.segHumano) / 500) * 500;
    const r4 = simularJefe({ boss: sc.boss, nivelSela: sc.nivelSela, wid: sc.prop.wid, aid: sc.prop.aid, rid: sc.prop.rid, isNight: sc.prop.night, vidaBaseOverride: vida4min });
    console.log(`  -> Ref vida base para ~4:00 con equipo propuesto: ${vida4min} (hoy ${sc.boss.vidaBase}) => Hum ${fmtMin(r4.segHumano)} (${r4.segHumano}s), HP ${r4.hpTotal}`);
  }
}

console.log('\n=== 3C. VEREDICTO NOCTURNO vs PROPUESTAS (Sela Nv 85 en Alto Sello, siempre noche) ===');
const rey85 = creaBoss('rey_ciego', 85);
for (const [wid, aid, rid, rel] of [
  ['prop.w_t4_bosque', 'prop.a_t5_cumbres', 'prop.r_t5_cumbres', false],
  ['prop.w_t4_minas', 'prop.a_t5_cumbres', 'prop.r_t5_cumbres', false],
  ['prop.w_t5_cumbres', 'prop.a_t5_cumbres', 'prop.r_t5_cumbres', false],
  ['weapon.night_verdict', 'prop.a_t5_cumbres', 'prop.r_t5_cumbres', false],
  ['weapon.night_verdict', 'prop.a_t5_cumbres', 'prop.r_t5_llaves', true],
]) {
  const r = simularJefe({ boss: rey85, nivelSela: 85, wid, aid, rid, isNight: true, relLlavesVeredicto: rel });
  console.log(`  ${wid.padEnd(22)} (${rid.padEnd(18)}) | ATK ${r.atkSela} | hitF1 ${String(r.dmgHitF1).padStart(4)} | DPS1 ${String(r.dpsF1).padStart(5)} | Hum ${fmtMin(r.segHumano)}`);
}

// ============================================================================
// 4. CURVA DE EXP: HOY (sin 3 salas) vs REAL CON 3 SALAS + SALTO 77 + 2 AJUSTES
// ============================================================================
const ORDEN_ACTUAL = [
  'vado_ceniza', 'prados_ceniza', 'sendero_molino', 'marisma_sal', 'balsa_hundida',
  'cripta_ceniza', 'camara_horno', 'capilla_escarcha', 'abside_coro', 'vega_cuarzo',
  'claustro_juicio', 'bosque_petrificado', 'sima_cuarzo', 'minas_cuarzo', 'cumbres_heladas', 'alto_sello',
];
const ORDEN_CON_3_SALAS = [
  'vado_ceniza', 'prados_ceniza', 'sendero_molino', 'marisma_sal', 'balsa_hundida',
  'cripta_ceniza', 'camara_horno', 'capilla_escarcha', 'abside_coro', 'vega_cuarzo',
  'claustro_juicio', 'bosque_petrificado', 'raiz_padre', 'sima_cuarzo',
  'minas_cuarzo', 'veta_madre', 'cumbres_heladas', 'campanario_viento', 'alto_sello',
];
const JEFES_ZONA = { vega_cuarzo: 'centinela', sima_cuarzo: 'maren', alto_sello: 'rey_ciego' };
const SUB_KINDS = new Set(SUBJEFES.map((s) => s.id));

function comunasDeZona(zona, progress) {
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
  const jefe = JEFES_ZONA[zona];
  if (jefe) {
    const [x, z] = pos();
    lista.push({ id: `boss_${jefe}`, kind: jefe, x, z, isBoss: true });
  }
  const mock = { id: zona, enemySpawns: lista, colliders: [], bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 } };
  const todos = refuerza(mock, progress, [0, 0], (s) => Boolean(ENEMY_ARCHETYPES[s.kind].isBoss));
  return todos.filter((s) => !ENEMY_ARCHETYPES[s.kind].isBoss && !SUB_KINDS.has(s.kind)).map((s) => s.kind);
}

function simulaCurva(orden, { factorExp = FACTOR_EXP, multSubjefe = EXP_MULT.subjefe, multCustodio = EXP_MULT.custodio, multMision = EXP_MULT.mision, multCofre = EXP_MULT.cofre, expFn = null, ganaFn = ganaExp }) {
  const progress = createDefaultProgress();
  const totalExp = { comun: 0, subjefe: 0, custodio: 0, mision: 0, cofre: 0 };
  const checkpoints = {};
  const filas = [];
  const dar = (tipo, cant) => {
    totalExp[tipo] += cant;
    ganaFn(progress, cant);
  };
  const expDe = (tipo, nivel) => {
    if (expFn) return expFn(tipo, nivel);
    const mult = tipo === 'comun' ? 1 : tipo === 'subjefe' ? multSubjefe : tipo === 'custodio' ? multCustodio : tipo === 'mision' ? multMision : multCofre;
    return Math.round(expBase(nivel) * mult * factorExp);
  };

  for (const zona of orden) {
    const entrada = progress.level;
    progress.zone = zona;
    if (!progress.discoveredRooms.includes(zona)) progress.discoveredRooms.push(zona);
    const nivelComun = nivelDeZona(zona, entrada);
    const tipos = comunasDeZona(zona, progress);
    for (const _ of tipos) dar('comun', expDe('comun', nivelComun));
    for (const [id, m] of Object.entries(MISIONES)) {
      if (m.tipo !== 'secundaria' || m.zona !== zona) continue;
      if (m.disponible !== undefined && !cumple(progress, m.disponible)) continue;
      const S = cierra(progress, id, m);
      for (const s of S) {
        if (s.que === 'exp') {
          const cant = expFn
            ? Math.round(s.cantidad * (expFn('mision', Math.max(1, nivelComun)) / Math.max(1, EXP.mision(Math.max(1, nivelComun)))))
            : Math.round(s.cantidad * (factorExp / FACTOR_EXP) * (multMision / EXP_MULT.mision));
          dar('mision', cant);
        }
      }
    }
    if (PLANOS[zona]) dar('cofre', expDe('cofre', NIVEL_ZONA[zona][0]));
    const sub = SUBJEFES.find((s) => s.zona === zona);
    if (sub) {
      dar('subjefe', expDe('subjefe', sub.nivel));
      progress.subjefesVencidos[sub.fragmento] = true;
    }
    const jefe = JEFES_ZONA[zona];
    if (jefe) {
      const nivelJefe = nivelCustodio(jefe, entrada);
      checkpoints[jefe] = { nivel: entrada, nivelJefe };
      dar('custodio', expDe('custodio', nivelJefe));
      progress.bossesDefeated[jefe] = true;
    }
    if (jefe && (zona === 'vega_cuarzo' || zona === 'sima_cuarzo')) {
      const nivelPost = nivelDeZona(zona, progress.level);
      const post = comunasDeZona(zona, progress);
      for (const _ of post) dar('comun', expDe('comun', nivelPost));
    }
    filas.push({ zona, entrada, salida: progress.level });
  }
  return { filas, checkpoints, totalExp, final: progress.level };
}

console.log('\n=== 4A. SALTO DESDE NV 77 (INDIVIDUAL Y COMBINADO) ===');
const eViejo = EXP.subjefe(45), ePerf = EXP.subjefe(64), eJuez = EXP.subjefe(77);
for (const [nombre, xp] of [
  ['Solo Viejo 45', eViejo],
  ['Solo Perforador 64', ePerf],
  ['Solo Juez 77', eJuez],
  ['Los 3 nuevos juntos', eViejo + ePerf + eJuez],
]) {
  const st = { level: 77, xp: 0 };
  const s = ganaExp(st, xp);
  console.log(`  ${nombre.padEnd(22)} | +${String(xp).padStart(5)} EXP | Nv 77 -> Nv ${st.level} (+${s} nv)`);
}

// Ajuste A (minimo y local: separa EXP_MULT.subjefeLlave = 2 para Viejo/Perforador/Juez y reduce FACTOR_EXP a 0.72 desde Nv 30)
const expFnA = (tipo, nivel) => {
  if (tipo === 'subjefe') {
    const mult = nivel > 30 ? 2 : EXP_MULT.subjefe; // Garza/Mastin/Confesor siguen x8; los 3 nuevos x2
    return Math.round(expBase(nivel) * mult * FACTOR_EXP);
  }
  const f = nivel > 30 ? 0.65 : FACTOR_EXP;
  if (tipo === 'comun') return Math.round(expBase(nivel) * f);
  if (tipo === 'custodio') return Math.round(expBase(nivel) * EXP_MULT.custodio * f);
  if (tipo === 'mision') return Math.round(expBase(nivel) * EXP_MULT.mision * f);
  return Math.round(expBase(nivel) * (nivel > 30 ? 0.5 : EXP_MULT.cofre) * f);
};
// Ajuste B (curva de subida mas exigente desde Nv 29 + los 3 nuevos subjefes a x4 en vez de x8)
const expParaSubirB = (n) => Math.round(expParaSubir(n) * (n <= 28 ? 1 : 1 + 0.014 * (n - 28)));
const ganaExpB = (estado, cantidad) => {
  estado.xp += cantidad;
  let subidos = 0;
  while (estado.level < NIVEL_MAX && estado.xp >= expParaSubirB(estado.level)) {
    estado.xp -= expParaSubirB(estado.level);
    estado.level++;
    subidos++;
  }
  if (estado.level >= NIVEL_MAX) estado.xp = 0;
  return subidos;
};
const expFnB = (tipo, nivel) => {
  const mult = tipo === 'subjefe' ? (nivel > 30 ? 4 : EXP_MULT.subjefe)
    : tipo === 'custodio' ? EXP_MULT.custodio
    : tipo === 'mision' ? EXP_MULT.mision
    : tipo === 'cofre' ? EXP_MULT.cofre : 1;
  return Math.round(expBase(nivel) * mult * FACTOR_EXP);
};

console.log('\n=== 4B. CURVAS DE EXP COMPLETAS ===');
const cSin3 = simulaCurva(ORDEN_ACTUAL, {});
const cCon3 = simulaCurva(ORDEN_CON_3_SALAS, {});
const cA = simulaCurva(ORDEN_CON_3_SALAS, { expFn: expFnA });
const cB = simulaCurva(ORDEN_CON_3_SALAS, { expFn: expFnB, ganaFn: ganaExpB });

for (const [nombre, c] of [
  ['Hoy SIN 3 salas (progresion.mjs)', cSin3],
  ['Hoy CON 3 salas (estado real)', cCon3],
  ['Ajuste A (subjefes llave x2 + f=0.65 >Nv30)', cA],
  ['Ajuste B (subjefes llave x4 + expParaSubir +1.4%/nv >28)', cB],
]) {
  const tot = Object.values(c.totalExp).reduce((a, b) => a + b, 0);
  console.log(`\n-- ${nombre} --`);
  console.log(
    `  Centinela: Sela Nv ${c.checkpoints.centinela.nivel} (meta 25-31) | Maren: Sela Nv ${c.checkpoints.maren.nivel} (meta 46-54) | Rey Ciego: Sela Nv ${c.checkpoints.rey_ciego.nivel} (meta 80-88) | Final: Nv ${c.final}`
  );
  console.log(`  EXP total: ${tot} (${JSON.stringify(c.totalExp)})`);
  const clave = c.filas.filter((f) => ['vega_cuarzo', 'bosque_petrificado', 'raiz_padre', 'sima_cuarzo', 'minas_cuarzo', 'veta_madre', 'cumbres_heladas', 'campanario_viento', 'alto_sello'].includes(f.zona));
  console.log('  Tramos 34-99: ' + clave.map((f) => `${f.zona}:${f.entrada}->${f.salida}`).join(' | '));
}

console.log('\nSalto desde Nv 77 al matar los 3 nuevos jefes:');
for (const [nombre, xp, fn] of [
  ['Hoy', eViejo + ePerf + eJuez, ganaExp],
  ['Ajuste A', expFnA('subjefe', 45) + expFnA('subjefe', 64) + expFnA('subjefe', 77), ganaExp],
  ['Ajuste B', expFnB('subjefe', 45) + expFnB('subjefe', 64) + expFnB('subjefe', 77), ganaExpB],
]) {
  const st = { level: 77, xp: 0 };
  const s = fn(st, xp);
  console.log(`  ${nombre.padEnd(10)} | +${String(xp).padStart(5)} EXP | Nv 77 -> Nv ${st.level} (+${s} nv)`);
}

console.log('\n=== 4C. TABLA DE REFERENCIA expParaSubir ===');
for (const nv of [1, 14, 28, 34, 45, 50, 64, 70, 77, 80, 85, 89, 90, 98, 99]) {
  console.log(`  Nv ${String(nv).padStart(2)} -> req sig: ${String(expParaSubir(nv)).padStart(4)} | acum: ${String(expAcumulada(nv)).padStart(5)}`);
}
