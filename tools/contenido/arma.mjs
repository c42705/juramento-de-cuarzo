// Propone las cifras de un arma nueva a partir de las que ya existen.
// Uso: node tools/contenido/arma.mjs NOMBRE --tipo TIPO --nivel N [--legendaria] [--escribe] [--archivo RUTA] [--sin ID]
//
// Los datos de un arma (contenido/objetos.json › armas) son:
//   id, name, tier, atk, mag, spd, price, icon, element, color, rarity, description, passive
// y opcionalmente nextAction / nextActionQuestType.
//
// Tipos (familias por nombre/forma; el JSON no trae un campo "tipo"):
//   espada: Espada Mellada, Filo del Alba, Colmillo de Escarcha, Veredicto Nocturno
//   sable: Hoja de Vado, Sable Salino
//   daga: Daga de Cuarzo
//   mandoble: Mandoble de Ceniza
//   estoque: Estoque de Cuarzo Puro
//
// Los datos tampoco traen "nivel": se deduce de dónde se obtiene el arma:
//   - arma inicial -> nivel de Vado Ceniza (1)
//   - tienda o receta de tienda/inicial -> nivel de entrada de esa zona
//   - receta de subjefe (contenido/enemigos.json › subjefes[].nivel) -> nivel del subjefe
//   - botín de custodio (src/juego/dano.ts › weaponId) -> NIVEL_CUSTODIO
//   - cofre (src/world/zonas/*.ts › chestWeapon) -> extremo alto del rango de su zona (NIVEL_ZONA)
//
// Interpolación: se prefiere mismo tipo y categoría (legendaria o normal), luego todo el tipo,
// luego todas las de la categoría y luego todas; se elige el grupo más específico que cubra el nivel
// pedido y, si ninguno lo cubre, se extrapola con el grupo más amplio.
// Cada cifra (tier, atk, mag, spd, price) se interpola linealmente por nivel entre las medias
// de los dos niveles que rodean al pedido. Fuera del rango se extrapola y se avisa.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { carga } from './foto.mjs';

const R = path.resolve(import.meta.dirname, '../..');

export const TIPOS = {
  espada: ['weapon.cracked_sword', 'weapon.sun_edge', 'weapon.frost_fang', 'weapon.night_verdict'],
  sable: ['weapon.vado_blade', 'weapon.salt_saber'],
  daga: ['weapon.quartz_dagger'],
  mandoble: ['weapon.ash_greatsword'],
  estoque: ['weapon.quartz_estoc'],
};

const RAREZA_POR_TIER = { 1: 'COMMON', 2: 'UNCOMMON', 3: 'RARE', 4: 'EPIC', 5: 'EPIC' };

const sinAcentos = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const normaliza = (s) => sinAcentos(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

const formatea = (n) => (Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2))));

export function tipoDe(id, w = {}) {
  if (w.tipo && TIPOS[w.tipo]) return w.tipo;
  for (const [t, ids] of Object.entries(TIPOS)) if (ids.includes(id)) return t;
  const texto = normaliza(`${id.replace(/^weapon\./, '')} ${w.name ?? ''}`);
  if (/dagger|daga|punal/.test(texto)) return 'daga';
  if (/estoc|estoque|aguja/.test(texto)) return 'estoque';
  if (/greatsword|mandoble|montante/.test(texto)) return 'mandoble';
  if (/saber|sable|blade|hoja/.test(texto)) return 'sable';
  if (/sword|espada|edge|fang|verdict|filo|colmillo|veredicto/.test(texto)) return 'espada';
  return null;
}

const anadeOrigen = (origenes, id, nivel, de) => {
  if (!Number.isFinite(nivel)) return;
  (origenes[id] ??= []).push({ nivel, de });
};

/** Deduce el nivel de cada arma existente a partir de tiendas, recetas, subjefes, custodios y cofres. */
export async function cargaContexto(datos, enemigos) {
  const m = await carga(`
    export { NIVEL_CUSTODIO, NIVEL_ZONA } from './src/systems/nivel';
    export { CRAFT_RECIPES, RECETAS_INICIALES, RECETAS_TIENDA, RECETAS_COFRE } from './src/data/recipes';
  `);
  const origenes = {};

  // 1. Arma inicial
  const storage = fs.readFileSync(R + '/src/systems/storage.ts', 'utf8');
  const ini = /equippedWeapon:\s*'(weapon\.[a-z0-9_]+)'/.exec(storage)?.[1];
  if (ini) anadeOrigen(origenes, ini, m.NIVEL_ZONA.vado_ceniza[0], 'arma inicial en Vado Ceniza (nv 1)');

  // 2. Tiendas: nivel de entrada de la zona de la tienda
  const zonaTienda = { shop_vado: 'vado_ceniza', shop_alto_sello: 'alto_sello' };
  for (const [sid, tienda] of Object.entries(datos.tiendas ?? {})) {
    const zona = zonaTienda[sid];
    for (const wid of tienda.weapons ?? []) {
      const rango = m.NIVEL_ZONA[zona];
      anadeOrigen(origenes, wid, rango[0], `tienda ${sid} (${zona}, nv ${rango[0]}-${rango[1]})`);
    }
  }

  // 3. Recetas
  const recetas = m.CRAFT_RECIPES ?? [];
  const porId = new Map(recetas.map((r) => [r.id, r]));
  const recetaTienda = new Map();
  for (const [sid, lista] of Object.entries(m.RECETAS_TIENDA ?? {})) for (const rid of lista) recetaTienda.set(rid, sid);
  const recetaCofre = new Map(Object.entries(m.RECETAS_COFRE ?? {}));
  for (const rec of recetas) {
    if (rec.resultKind !== 'weapon') continue;
    const wid = rec.resultId;
    if ((m.RECETAS_INICIALES ?? []).includes(rec.id)) {
      anadeOrigen(origenes, wid, m.NIVEL_ZONA.vado_ceniza[0], `receta inicial ${rec.id} (nv 1)`);
    }
    const sid = recetaTienda.get(rec.id);
    if (sid) {
      const zona = zonaTienda[sid], rango = m.NIVEL_ZONA[zona];
      anadeOrigen(origenes, wid, rango[0], `receta ${rec.id} en tienda ${sid} (${zona}, nv ${rango[0]}-${rango[1]})`);
    }
    for (const [clave, rid] of recetaCofre) {
      if (rid !== rec.id) continue;
      const zona = clave.split(':')[0], rango = m.NIVEL_ZONA[zona];
      if (rango) anadeOrigen(origenes, wid, rango[0], `receta ${rec.id} en cofre de ${zona} (nv ${rango[0]}-${rango[1]})`);
    }
  }

  // 4. Recetas de subjefes
  for (const sub of enemigos.subjefes ?? []) {
    const rec = porId.get(sub.receta);
    if (rec?.resultKind === 'weapon') {
      anadeOrigen(origenes, rec.resultId, sub.nivel, `receta de ${sub.nombre} (subjefe nv ${sub.nivel})`);
    }
  }

  // 5. Botín de custodios (src/juego/dano.ts)
  const dano = fs.readFileSync(R + '/src/juego/dano.ts', 'utf8');
  for (const bloque of dano.split('const drop: PendingBossDrop = {').slice(1)) {
    const cuerpo = bloque.split('};')[0];
    const cust = /custodian:\s*'([^']+)'/.exec(cuerpo)?.[1];
    const wid = /weaponId:\s*'(weapon\.[^']+)'/.exec(cuerpo)?.[1];
    if (cust && wid) {
      const nv = m.NIVEL_CUSTODIO[cust];
      anadeOrigen(origenes, wid, nv, `botín de ${cust} (custodio nv ${nv})`);
    }
  }

  // 6. Cofres con arma (src/world/zonas/*.ts)
  const zonaPorArchivo = { 'senderoMolino.ts': 'sendero_molino' };
  for (const f of fs.readdirSync(R + '/src/world/zonas')) {
    if (!f.endsWith('.ts')) continue;
    const texto = fs.readFileSync(R + '/src/world/zonas/' + f, 'utf8');
    const re = /chestWeapon:\s*'(weapon\.[^']+)'/g;
    for (const mch of texto.matchAll(re)) {
      const zona = zonaPorArchivo[f];
      const rango = zona ? m.NIVEL_ZONA[zona] : null;
      if (rango) anadeOrigen(origenes, mch[1], rango[1], `cofre en ${zona} (zona nv ${rango[0]}-${rango[1]}, se toma ${rango[1]})`);
    }
  }

  // 7. Campo explícito "nivel" en armas nuevas
  const niv = {};
  for (const [id, w] of Object.entries(datos.armas ?? {})) {
    if (Number.isFinite(w.nivel)) {
      niv[id] = { nivel: w.nivel, de: 'campo "nivel" del arma', origenes: [{ nivel: w.nivel, de: 'campo "nivel" del arma' }] };
      continue;
    }
    const lista = origenes[id];
    if (!lista?.length) continue;
    const mejor = [...lista].sort((a, b) => a.nivel - b.nivel)[0];
    niv[id] = { nivel: mejor.nivel, de: mejor.de, origenes: lista };
  }
  return { niv, nivelCustodio: m.NIVEL_CUSTODIO, nivelZona: m.NIVEL_ZONA };
}

function mediaGrupo(g) {
  return g.valores.reduce((a, b) => a + b, 0) / g.valores.length;
}

function grupoTexto(g, campo) {
  const piezas = g.armas.map((a) => `${a.w.name} (nv ${a.nivel}, ${campo} ${formatea(a.w[campo])})`);
  if (piezas.length === 1) return piezas[0];
  return `media de ${piezas.join(', ')} = ${formatea(g.media)}`;
}

function interpolaStat(grupo, campo, N) {
  const porNv = new Map();
  for (const x of grupo) {
    if (!Number.isFinite(x.nivel) || !Number.isFinite(x.w?.[campo])) continue;
    const g = porNv.get(x.nivel) ?? { nv: x.nivel, valores: [], armas: [] };
    g.valores.push(x.w[campo]);
    g.armas.push(x);
    porNv.set(x.nivel, g);
  }
  const niveles = [...porNv.values()].map((g) => ({ ...g, media: mediaGrupo(g) })).sort((a, b) => a.nv - b.nv);
  if (!niveles.length) return { bruto: 0, valor: 0, texto: 'sin datos: 0', extrapola: false, exacto: true };

  const exacto = niveles.find((g) => g.nv === N);
  if (exacto) {
    return {
      bruto: exacto.media, valor: exacto.media, exacto: true, extrapola: false,
      texto: `nv ${N} exacto: ${grupoTexto(exacto, campo)}`,
      niveles: [exacto],
    };
  }
  let a, b, extrapola = false;
  if (N < niveles[0].nv) {
    extrapola = true;
    a = niveles[0]; b = niveles[1] ?? niveles[0];
  } else if (N > niveles.at(-1).nv) {
    extrapola = true;
    a = niveles.at(-2) ?? niveles.at(-1); b = niveles.at(-1);
  } else {
    let i = 0;
    while (i < niveles.length - 1 && niveles[i + 1].nv < N) i++;
    a = niveles[i]; b = niveles[i + 1];
  }
  const t = b.nv === a.nv ? 0 : (N - a.nv) / (b.nv - a.nv);
  const bruto = a.media + (b.media - a.media) * t;
  const rango = `${niveles[0].nv}..${niveles.at(-1).nv}`;
  const prefijo = extrapola ? `EXTRAPOLACIÓN (nv ${N} fuera de ${rango}): ` : '';
  const formula = b.nv === a.nv
    ? `${grupoTexto(a, campo)}`
    : `${grupoTexto(a, campo)} y ${grupoTexto(b, campo)} → ${formatea(a.media)} + (${formatea(b.media)} - ${formatea(a.media)}) × (${N} - ${a.nv})/(${b.nv} - ${a.nv}) = ${formatea(bruto)}`;
  return { bruto, valor: bruto, exacto: false, extrapola, texto: prefijo + formula, niveles: [a, b] };
}

const redondeaStat = (campo, bruto, legendaria) => {
  if (campo === 'tier') return Math.max(1, Math.min(5, Math.round(bruto)));
  if (campo === 'price') return legendaria ? 0 : Math.max(0, Math.round(bruto / 5) * 5);
  if (campo === 'atk') return Math.max(1, Math.round(bruto));
  return Math.max(0, Math.round(bruto));
};

function eligeGrupo(todas, tipo, legendaria, nivel) {
  const mismaCat = todas.filter((x) => x.legendaria === legendaria);
  const mismoTipo = todas.filter((x) => x.tipo === tipo);
  const cat = legendaria ? 'legendaria' : 'normal';
  const candidatos = [
    { grupo: mismaCat.filter((x) => x.tipo === tipo), criterio: `mismo tipo "${tipo}" y categoría ${cat}` },
    { grupo: mismoTipo, criterio: `en "${tipo}" hay menos de 2 de categoría ${cat}: todo el tipo "${tipo}"` },
    { grupo: mismaCat, criterio: `en "${tipo}" hay menos de 2 armas: todas las de categoría ${cat}` },
    { grupo: todas, criterio: 'no hay suficientes armas de esa categoría: todas las armas' },
  ].filter((c) => c.grupo.length >= 2);
  const cubre = (c) => {
    const ns = c.grupo.map((x) => x.nivel);
    return nivel >= Math.min(...ns) && nivel <= Math.max(...ns);
  };
  // Prefiere el grupo más específico que cubra el nivel pedido; si ninguno lo cubre, extrapola con el más amplio.
  const elegido = candidatos.find(cubre) ?? candidatos.at(-1);
  if (!elegido) return { grupo: todas, criterio: 'todas las armas (no hay 2 de esta categoría)' };
  return elegido;
}

/** Comprueba duplicados por clave (id) o por nombre visible normalizado. */
export function duplicado(armas, nombre) {
  const slug = normaliza(nombre);
  if (!slug) return { error: 'el NOMBRE no vale: debe tener letras o números' };
  const id = 'weapon.' + slug;
  for (const [k, w] of Object.entries(armas ?? {})) {
    const clave = normaliza(k.replace(/^weapon\./, ''));
    const nombreGuardado = normaliza(w?.name ?? '');
    if (k.toLowerCase() === id || clave === slug || (nombreGuardado && nombreGuardado === slug)) {
      return { error: `ya existe un arma con ese nombre o clave: "${w?.name ?? k}" (${k}). No se pisa.` };
    }
  }
  return { id, slug };
}

/** Calcula la propuesta completa sin tocar archivos. */
export function propone({ nombre, tipo, nivel, legendaria = false, armas, contexto }) {
  const dup = duplicado(armas, nombre);
  if (dup.error) return { error: dup.error };
  if (!TIPOS[tipo]) return { error: `tipo desconocido "${tipo}". Tipos: ${Object.keys(TIPOS).join(', ')}` };
  if (!Number.isInteger(nivel) || nivel < 1 || nivel > 99) return { error: 'el nivel tiene que ser un entero de 1 a 99' };

  const todas = Object.entries(armas)
    .map(([id, w]) => {
      const nv = contexto.niv[id];
      return {
        id, w,
        nivel: nv?.nivel,
        de: nv?.de ?? 'sin deducir (se queda fuera de la curva)',
        tipo: tipoDe(id, w),
        legendaria: w.rarity === 'LEGENDARY',
      };
    })
    .filter((x) => Number.isFinite(x.nivel));

  const { grupo, criterio } = eligeGrupo(todas, tipo, legendaria, nivel);
  const campos = ['tier', 'atk', 'mag', 'spd', 'price'];
  const cifras = {};
  const explicaciones = [];
  for (const campo of campos) {
    if (campo === 'price' && legendaria) {
      cifras.price = 0;
      explicaciones.push({ campo, valor: 0, bruto: 0, texto: 'price = 0 (fijado: las legendarias actuales no se venden y tienen price 0; no se interpola)', extrapola: false });
      continue;
    }
    const it = interpolaStat(grupo, campo, nivel);
    const valor = redondeaStat(campo, it.bruto, legendaria);
    cifras[campo] = valor;
    let texto = `${campo} = ${formatea(valor)} ← ${it.texto}`;
    if (it.extrapola) texto = `AVISO ${texto}`;
    if (campo === 'price') texto += ` (redondeado a múltiplo de 5; ${it.valor === valor ? 'sin cambio' : `bruto ${formatea(it.bruto)}`})`;
    else if (Math.abs(valor - it.bruto) > 1e-9) texto += ` → redondeado de ${formatea(it.bruto)} a ${valor}`;
    if (campo === 'tier' && (it.bruto < 1 || it.bruto > 5)) texto += ' (acotado a 1..5)';
    explicaciones.push({ campo, valor, bruto: it.bruto, texto, extrapola: it.extrapola });
  }

  const rarity = legendaria ? 'LEGENDARY' : RAREZA_POR_TIER[cifras.tier] ?? 'EPIC';
  explicaciones.push({
    campo: 'rarity', valor: rarity,
    texto: `rarity = ${rarity} ← ${legendaria ? 'fijada LEGENDARY por --legendaria' : `derivada del tier ${cifras.tier} (1 COMMON, 2 UNCOMMON, 3 RARE, 4 EPIC)`}`,
    extrapola: false,
  });
  const nuevo = {
    id: dup.id,
    name: 'PENDIENTE',
    tipo,
    nivel,
    tier: cifras.tier,
    atk: cifras.atk,
    mag: cifras.mag,
    spd: cifras.spd,
    price: cifras.price,
    icon: 'PENDIENTE',
    element: 'physical',
    color: 'PENDIENTE',
    rarity,
    description: 'PENDIENTE',
    passive: 'PENDIENTE',
  };

  // Vecinas: las dos armas del grupo que rodean al nivel pedido en la tabla ordenada por nivel.
  const orden = [...grupo].sort((a, b) => a.nivel - b.nivel || a.id.localeCompare(b.id));
  let pos = -1;
  for (let i = 0; i < orden.length; i++) if (orden[i].nivel <= nivel) pos = i;
  const anterior = pos >= 0 ? orden[pos] : null;
  const siguiente = orden[pos + 1] ?? null;

  // Avisos de la curva actual (solo mención, no se toca nada)
  const avisos = [];
  const conPrecio = todas.filter((x) => Number.isFinite(x.w.price) && x.w.price > 0).length;
  avisos.push(`el precio solo es > 0 en ${conPrecio} de ${todas.length} armas; el resto vale 0 (no se venden)`);
  const porNv = [...new Set(todas.map((x) => x.nivel))].sort((a, b) => a - b).map((nv) => {
    const xs = todas.filter((x) => x.nivel === nv);
    return { nv, atk: xs.reduce((s, x) => s + x.w.atk, 0) / xs.length, armas: xs };
  });
  for (let i = 1; i < porNv.length - 1; i++) {
    const a = porNv[i - 1], b = porNv[i], c = porNv[i + 1];
    if (c.nv === a.nv) continue;
    const esperado = a.atk + (c.atk - a.atk) * ((b.nv - a.nv) / (c.nv - a.nv));
    const dif = b.atk - esperado;
    if (Math.abs(dif) >= 2.5) {
      const nombres = b.armas.length === 1 ? b.armas[0].w.name : `media de ${b.armas.map((x) => x.w.name).join(', ')}`;
      avisos.push(`${nombres} (nv ${b.nv}) se aparta de la recta de ATK: real ${formatea(b.atk)} vs ${formatea(Math.round(esperado * 100) / 100)} (${dif > 0 ? '+' : ''}${formatea(Math.round(dif * 100) / 100)})`);
    }
  }

  return {
    ok: true, nombre, id: dup.id, tipo, nivel, legendaria, rarity,
    nuevo, cifras, explicaciones, criterio, grupo, anterior, siguiente, avisos,
    niveles: Object.fromEntries(Object.entries(contexto.niv).map(([id, x]) => [id, { nivel: x.nivel, de: x.de }])),
  };
}

const USO = `Propone cifras para un arma nueva interpolando las que ya existen.

Uso:
  node tools/contenido/arma.mjs NOMBRE --tipo TIPO --nivel N [--legendaria] [--escribe] [--archivo RUTA] [--sin ID]

  NOMBRE        clave de trabajo: se usa para crear "weapon.<slug>"; el nombre visible queda PENDIENTE
  --tipo        ${Object.keys(TIPOS).join(' | ')}
  --nivel       nivel de Sela 1..99 (los datos no traen nivel: se deduce de tienda/receta/cofre/subjefe/custodio)
  --legendaria  rareza LEGENDARY y price 0; compara con las legendarias
  --escribe     añade el arma al archivo (por defecto contenido/objetos.json); nunca pisa una existente
  --archivo     otro objetos.json (p. ej. una copia en .pruebas/)
  --sin ID      ignora un arma del cálculo en memoria (para medir parecido; no sirve con --escribe)

Campos de un arma: id, name, tier, atk, mag, spd, price, icon, element, color, rarity, description, passive.
Sin --escribe no se toca ningún archivo.`;

async function main(argv) {
  if (argv.includes('-h') || argv.includes('--ayuda') || argv.includes('--help')) { console.log(USO); return; }
  let nombre = null, tipo = null, nivel = null, legendaria = false, escribe = false, archivo = null, sin = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => {
      if (a.includes('=')) return a.slice(a.indexOf('=') + 1);
      return argv[++i];
    };
    if (a === '--tipo' || a.startsWith('--tipo=')) tipo = valor();
    else if (a === '--nivel' || a.startsWith('--nivel=')) nivel = Number(valor());
    else if (a === '--legendaria') legendaria = true;
    else if (a === '--escribe') escribe = true;
    else if (a === '--archivo' || a.startsWith('--archivo=')) archivo = valor();
    else if (a === '--sin' || a.startsWith('--sin=')) sin = valor();
    else if (a.startsWith('--')) { console.error(`ERROR: opción desconocida ${a}`); process.exitCode = 2; return; }
    else if (nombre === null) nombre = a;
    else { console.error(`ERROR: sobra el argumento ${a}`); process.exitCode = 2; return; }
  }
  if (!nombre || !tipo || !nivel) { console.error('ERROR: faltan datos.\n\n' + USO); process.exitCode = 2; return; }
  if (!Number.isInteger(nivel) || nivel < 1 || nivel > 99) { console.error('ERROR: --nivel tiene que ser un entero de 1 a 99'); process.exitCode = 2; return; }
  if (!TIPOS[tipo]) { console.error(`ERROR: tipo desconocido "${tipo}". Tipos: ${Object.keys(TIPOS).join(', ')}`); process.exitCode = 2; return; }
  if (sin && escribe) { console.error('ERROR: --sin es solo para probar sin escribir; no lo combines con --escribe'); process.exitCode = 2; return; }

  const ruta = archivo ? path.resolve(process.cwd(), archivo) : path.join(R, 'contenido/objetos.json');
  if (!fs.existsSync(ruta)) { console.error(`ERROR: no existe ${ruta}`); process.exitCode = 1; return; }
  let datos;
  try { datos = JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch (e) { console.error(`ERROR: ${ruta} no es JSON válido (${e.message})`); process.exitCode = 1; return; }
  if (!datos.armas || typeof datos.armas !== 'object') { console.error(`ERROR: ${ruta} no tiene "armas"`); process.exitCode = 1; return; }
  const enemigos = JSON.parse(fs.readFileSync(R + '/contenido/enemigos.json', 'utf8'));

  const armasCalculo = { ...datos.armas };
  if (sin) {
    const clave = Object.keys(armasCalculo).find((k) => k === sin || k === 'weapon.' + sin || normaliza(k.replace(/^weapon\./, '')) === normaliza(sin));
    if (!clave) { console.error(`ERROR: --sin no encuentra el arma "${sin}"`); process.exitCode = 1; return; }
    delete armasCalculo[clave];
  }

  const contexto = await cargaContexto(datos, enemigos);
  const r = propone({ nombre, tipo, nivel, legendaria, armas: armasCalculo, contexto });
  if (r.error) { console.error('ERROR: ' + r.error); process.exitCode = 1; return; }

  const L = [];
  L.push(`Propuesta: ${nombre} (clave ${r.id}) · tipo ${tipo} · nivel ${nivel} · ${legendaria ? 'legendaria' : 'normal'}`);
  L.push('');
  L.push('Nivel deducido (los datos no traen "nivel"): inicial/tienda/receta → zona; receta de subjefe → nivel del subjefe; botín de custodio → NIVEL_CUSTODIO; cofre → extremo alto de su zona.');
  const lineaNiveles = Object.entries(r.niveles).map(([id, x]) => `${armasCalculo[id]?.name ?? id} ${x.nivel} [${x.de}]`).join('; ');
  L.push('  ' + lineaNiveles);
  L.push('');
  L.push(`Comparables: ${r.criterio} (${r.grupo.length} armas).`);
  const cab = ['Arma', 'Nv', 'Tipo', 'Rareza', 'Tier', 'ATK', 'MAG', 'VEL', 'Precio', 'Nivel deducido de'];
  const filas = [];
  const filaDe = (x) => [x.w.name, String(x.nivel), x.tipo ?? '?', x.w.rarity, String(x.w.tier), String(x.w.atk), String(x.w.mag), String(x.w.spd), String(x.w.price), x.de];
  if (r.anterior) filas.push(filaDe(r.anterior));
  filas.push([`→ ${nombre} (${r.id})`, String(nivel), tipo, `${r.rarity}*`, `${r.cifras.tier}*`, `${r.cifras.atk}*`, `${r.cifras.mag}*`, `${r.cifras.spd}*`, `${r.cifras.price}*`, 'nueva propuesta']);
  if (r.siguiente) filas.push(filaDe(r.siguiente));
  const anchos = cab.map((h, i) => Math.max(h.length, ...filas.map((f) => (f[i] ?? '').length)));
  const linea = (f) => '  ' + f.map((v, i) => String(v ?? '').padEnd(anchos[i])).join('  ');
  L.push('  ' + linea(cab));
  L.push('  ' + anchos.map((n) => '─'.repeat(n)).join('  '));
  for (const f of filas) L.push('  ' + linea(f));
  L.push('  (* cifras propuestas; rareza derivada del tier salvo --legendaria)');
  L.push('');
  L.push('Cifras propuestas (una línea por cifra):');
  for (const e of r.explicaciones) L.push('  - ' + e.texto);
  if (r.explicaciones.some((e) => e.extrapola)) L.push('  OJO: hay al menos una cifra extrapolada porque el nivel pedido cae fuera de los niveles de las armas comparadas.');
  L.push('');
  L.push('Avisos de la curva actual (no se reequilibra nada): ' + r.avisos.join('; ') + '.');
  L.push('');
  L.push('Por decidir (el usuario): nombre visible ("name"), descripción, icono, color, elemento (provisional: physical) y efecto especial ("passive").');

  if (escribe) {
    if (datos.armas[r.id]) { console.error(`ERROR: ya existe ${r.id}. No se pisa.`); process.exitCode = 1; return; }
    datos.armas[r.id] = r.nuevo;
    const texto = JSON.stringify(datos, null, 2) + '\n';
    const tmp = ruta + '.tmp';
    fs.writeFileSync(tmp, texto, 'utf8');
    fs.renameSync(tmp, ruta);
    const rel = path.relative(R, ruta);
    L.push('');
    L.push(`Escrito: añadida ${r.id} al final de "armas" en ${rel.startsWith('..') ? ruta : rel}.`);
    L.push('Ficha añadida: ' + JSON.stringify(r.nuevo));
  } else {
    L.push('');
    L.push('Sin --escribe: no se ha tocado ningún archivo.');
  }
  console.log(L.join('\n'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  await main(process.argv.slice(2));
}
